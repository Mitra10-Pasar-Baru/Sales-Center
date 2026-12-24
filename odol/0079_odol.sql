-- Migrasi 0079_odol: menu ODOL (One Day One Location)
-- Staff hanya mengirim foto + jenis bangunan dan melihat kirimannya sendiri.
-- Daftar, peta, follow up dan rekap hanya Team Leader Sales, Manager, Store Manager dan HR (dijaga di sini, bukan di layar).

create table public.odol_lokasi (
  id bigint generated always as identity primary key,
  client_id uuid not null unique,                       -- dibuat di HP: kirim ulang tidak menggandakan data
  emp_id uuid not null references public.employees(id),
  foto text not null unique,                            -- bucket "odol"; gambar kecil = nama sama berakhiran _k.jpg
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  akurasi integer,
  area text,
  jenis text not null check (jenis in ('Rumah tinggal','Ruko','Gedung bertingkat','Gudang / pabrik','Kos / apartemen','Fasilitas umum','Renovasi','Lainnya')),
  taken_at timestamptz not null,
  created_at timestamptz not null default now(),
  status text not null default 'Baru' check (status in ('Baru','Ditugaskan','Sudah dihubungi','Deal','Tidak lanjut')),
  pic_id uuid references public.employees(id),
  pemilik text, kontak text, kebutuhan text, catatan text,
  updated_by uuid references public.employees(id),
  updated_at timestamptz
);
create index odol_lokasi_waktu on public.odol_lokasi (taken_at desc);
create index odol_lokasi_emp on public.odol_lokasi (emp_id, taken_at desc);
alter table public.odol_lokasi enable row level security;
revoke all on public.odol_lokasi from anon, authenticated;   -- hanya lewat fungsi di bawah

-- siapa saya di ODOL: pengguna sama dengan Sales Center; tl = Team Leader ke atas
create function public.odol_scope_() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('emp', e.id, 'name', e.name, 'zone', coalesce(nullif(btrim(e.zone), ''), 'MOBILE'), 'role_label', role_label(e.role), 'tl', e.role <> 'staff')
  from employees e where e.user_id = auth.uid() and e.active and (e.role in ('manager','store_manager','hr') or e.department = 'Sales')
$$;
create function public.odol_tl() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((odol_scope_()->>'tl')::boolean, false)
$$;
create function public.odol_emp() returns text language sql stable security definer set search_path to 'public' as $$
  select odol_scope_()->>'emp'
$$;

create function public.odol_akses() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s jsonb := odol_scope_();
begin
  if s is null then
    return jsonb_build_object('ok', false, 'login', my_emp_id() is null, 'msg', case when my_emp_id() is null
      then 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.' else 'Menu ODOL hanya untuk tim sales, Team Leader Sales, Manager, Store Manager dan HR.' end);
  end if;
  return s || jsonb_build_object('ok', true, 'today', local_today(),
    'hari_ini', (select count(*) from odol_lokasi where emp_id = (s->>'emp')::uuid and (taken_at at time zone 'Asia/Jakarta')::date = local_today()),
    'kiriman', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'jenis', o.jenis, 'area', o.area, 'at', o.taken_at, 'status', o.status) order by o.taken_at desc)
      from (select * from odol_lokasi where emp_id = (s->>'emp')::uuid order by taken_at desc limit 10) o), '[]'::jsonb));
end $$;

create function public.odol_kirim(p_client uuid, p_foto text, p_lat double precision, p_lng double precision, p_akurasi integer, p_jenis text, p_area text, p_at timestamptz)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare s jsonb := odol_scope_(); v_emp uuid; v_at timestamptz;
begin
  if s is null then raise exception 'Menu ODOL hanya untuk tim sales, Team Leader Sales, Manager, Store Manager dan HR.'; end if;
  v_emp := (s->>'emp')::uuid;
  if exists (select 1 from odol_lokasi where client_id = p_client and emp_id = v_emp) then return odol_akses(); end if;
  if p_foto is null or p_foto !~ ('^' || v_emp || '/\d{4}-\d{2}/' || p_client || '\.jpg$') then raise exception 'Lokasi file foto tidak sesuai'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'odol' and name = p_foto) then raise exception 'Foto belum terunggah'; end if;
  -- jam HP dipakai untuk kiriman yang tertunda sinyal (paling lama 3 hari), selain itu jam server
  v_at := case when p_at between now() - interval '3 days' and now() + interval '2 minutes' then least(p_at, now()) else now() end;
  insert into odol_lokasi (client_id, emp_id, foto, lat, lng, akurasi, jenis, area, taken_at)
  values (p_client, v_emp, p_foto, p_lat, p_lng, p_akurasi, p_jenis, nullif(left(btrim(coalesce(p_area, '')), 80), ''), v_at)
  on conflict (client_id) do nothing;
  return odol_akses();
end $$;

create function public.odol_wajib_tl_() returns void language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not odol_tl() then raise exception 'Daftar lokasi, follow up dan rekap ODOL hanya untuk Team Leader ke atas'; end if;
end $$;

create function public.odol_daftar(p_dari date, p_sampai date) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform odol_wajib_tl_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'foto', o.foto, 'lat', o.lat, 'lng', o.lng, 'akurasi', o.akurasi, 'area', o.area, 'jenis', o.jenis,
      'at', o.taken_at, 'status', o.status, 'pic', o.pic_id, 'pic_nama', p.name, 'pemilik', o.pemilik, 'kontak', o.kontak, 'kebutuhan', o.kebutuhan, 'catatan', o.catatan,
      'oleh', e.name, 'zona', coalesce(nullif(btrim(e.zone), ''), 'MOBILE'), 'ubah_oleh', u.name, 'ubah_at', o.updated_at) order by o.taken_at desc)
    from odol_lokasi o join employees e on e.id = o.emp_id left join employees p on p.id = o.pic_id left join employees u on u.id = o.updated_by
    where (o.taken_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai), '[]'::jsonb);
end $$;

-- orang yang bisa ditugaskan
create function public.odol_tim() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform odol_wajib_tl_();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nama', name, 'zona', coalesce(nullif(btrim(zone), ''), 'MOBILE'), 'tl', role = 'team_leader') order by coalesce(nullif(btrim(zone), ''), 'MOBILE'), role desc, name)
    from employees where active and department = 'Sales'), '[]'::jsonb);
end $$;

create function public.odol_ubah(p_id bigint, p_isi jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare o odol_lokasi; v_pic uuid; v_status text; k text;
begin
  perform odol_wajib_tl_();
  select * into o from odol_lokasi where id = p_id for update;
  if o.id is null then raise exception 'Lokasi tidak ditemukan'; end if;
  for k in select jsonb_object_keys(p_isi) loop
    if k not in ('status','pic','pemilik','kontak','kebutuhan','catatan') then raise exception 'Kolom % tidak bisa diubah', k; end if;
  end loop;
  v_status := coalesce(p_isi->>'status', o.status);
  v_pic := case when p_isi ? 'pic' then nullif(p_isi->>'pic', '')::uuid else o.pic_id end;
  if v_pic is distinct from o.pic_id and v_pic is not null and not exists (select 1 from employees where id = v_pic and active and department = 'Sales') then
    raise exception 'Orang yang ditugaskan tidak ditemukan'; end if;
  -- memilih orang untuk lokasi yang masih Baru otomatis menjadi Ditugaskan
  if v_pic is not null and v_pic is distinct from o.pic_id and o.status = 'Baru' and not p_isi ? 'status' then v_status := 'Ditugaskan'; end if;
  update odol_lokasi set status = v_status, pic_id = v_pic,
    pemilik = case when p_isi ? 'pemilik' then nullif(left(btrim(p_isi->>'pemilik'), 200), '') else pemilik end,
    kontak = case when p_isi ? 'kontak' then nullif(left(btrim(p_isi->>'kontak'), 200), '') else kontak end,
    kebutuhan = case when p_isi ? 'kebutuhan' then nullif(left(btrim(p_isi->>'kebutuhan'), 500), '') else kebutuhan end,
    catatan = case when p_isi ? 'catatan' then nullif(left(btrim(p_isi->>'catatan'), 1000), '') else catatan end,
    updated_by = my_emp_id(), updated_at = now() where id = p_id;
  if v_status <> o.status or v_pic is distinct from o.pic_id then
    perform audit('ODOL follow up', jsonb_build_object('id', p_id, 'dari', o.status, 'ke', v_status, 'pic', v_pic));
  end if;
  return (select x from jsonb_array_elements(odol_daftar((o.taken_at at time zone 'Asia/Jakarta')::date, (o.taken_at at time zone 'Asia/Jakarta')::date)) x where (x->>'id')::bigint = p_id);
end $$;

-- rekap satu hari: semua tim Sales aktif; libur = jadwal hari itu bukan hari kerja; hari = jumlah kiriman 7 hari terakhir (paling lama dulu)
create function public.odol_rekap(p_tanggal date default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare d date := coalesce(p_tanggal, local_today());
begin
  perform odol_wajib_tl_();
  return jsonb_build_object('tanggal', d, 'orang', coalesce((
    with j as (select emp_id, (taken_at at time zone 'Asia/Jakarta')::date tgl, count(*) n from odol_lokasi
                where (taken_at at time zone 'Asia/Jakarta')::date between d - 6 and d group by 1, 2)
    select jsonb_agg(jsonb_build_object('nama', e.name, 'zona', coalesce(nullif(btrim(e.zone), ''), 'MOBILE'), 'tl', e.role <> 'staff',
        'n', coalesce((select n from j where j.emp_id = e.id and j.tgl = d), 0),
        'libur', coalesce((select not s.is_work from schedules sc join shifts s on s.code = sc.shift_code where sc.employee_id = e.id and sc.work_date = d), false),
        'hari', (select jsonb_agg(coalesce((select n from j where j.emp_id = e.id and j.tgl = g::date), 0) order by g) from generate_series(d - 6, d, interval '1 day') g))
      order by coalesce(nullif(btrim(e.zone), ''), 'MOBILE'), e.name)
    from employees e where e.active and e.department = 'Sales'), '[]'::jsonb));
end $$;

revoke all on function public.odol_scope_(), public.odol_wajib_tl_(), public.odol_tl(), public.odol_emp(), public.odol_akses(), public.odol_kirim(uuid, text, double precision, double precision, integer, text, text, timestamptz),
  public.odol_daftar(date, date), public.odol_tim(), public.odol_ubah(bigint, jsonb), public.odol_rekap(date) from public, anon, authenticated;
grant execute on function public.odol_tl(), public.odol_emp(), public.odol_akses(), public.odol_kirim(uuid, text, double precision, double precision, integer, text, text, timestamptz),
  public.odol_daftar(date, date), public.odol_tim(), public.odol_ubah(bigint, jsonb), public.odol_rekap(date) to authenticated;

-- foto: bucket tertutup, folder per orang; staff hanya folder miliknya, Team Leader ke atas semuanya
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('odol', 'odol', false, 1048576, array['image/jpeg']);
create policy odol_unggah on storage.objects for insert to authenticated with check (bucket_id = 'odol' and (storage.foldername(name))[1] = public.odol_emp());
create policy odol_baca on storage.objects for select to authenticated using (bucket_id = 'odol' and ((storage.foldername(name))[1] = public.odol_emp() or public.odol_tl()));

-- ikut cadangan mingguan
do $$
declare d text := pg_get_functiondef('public.backup_export(text)'::regprocedure);
begin
  if position('"lp_laporan": []' in d) = 0 then raise exception 'backup_export berubah: tambahkan odol_lokasi manual'; end if;
  execute replace(d, '"lp_laporan": []', '"lp_laporan": [], "odol_lokasi": []');
end $$;
