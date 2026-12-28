-- Migrasi 0092_odol_kunjungan: tugas kunjungan proyek
-- Team Leader menugaskan lokasi (batas tanggal + pesan) -> staff mendapat notif, datang, cek in GPS, foto ulang, mengisi data customer.
-- Sudah / belum dikunjungi tidak disimpan sebagai status: dihitung dari ada tidaknya baris di odol_kunjungan, jadi tidak bisa berbeda dengan datanya.

alter table public.odol_lokasi
  add column tugas_at timestamptz,                               -- kapan ditugaskan
  add column tugas_oleh uuid references public.employees(id),
  add column batas date,                                         -- paling lambat dikunjungi
  add column pesan text,
  add column dibaca_at timestamptz;                              -- kapan yang ditugaskan membuka tugasnya
create index odol_lokasi_pic on public.odol_lokasi (pic_id) where pic_id is not null;
update public.odol_lokasi set tugas_at = coalesce(updated_at, created_at), tugas_oleh = updated_by where pic_id is not null;

create table public.odol_kunjungan (
  lokasi_id bigint primary key references public.odol_lokasi(id),  -- satu lokasi satu kunjungan
  client_id uuid not null unique,                                  -- dibuat di HP: kirim ulang tidak menggandakan data
  emp_id uuid not null references public.employees(id),
  foto text not null unique,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  akurasi integer,
  jarak integer not null,                                          -- meter dari titik foto awal, dihitung di sini
  cekin_at timestamptz not null,
  nama text not null, alamat text not null, telp text not null,
  tim uuid[] not null,                                             -- salper team: yang ditugaskan + teman yang ikut
  bayar text not null check (bayar in ('Instore','Transfer')),
  created_at timestamptz not null default now()
);
alter table public.odol_kunjungan enable row level security;
revoke all on public.odol_kunjungan from anon, authenticated;      -- hanya lewat fungsi di bawah

create function public.odol_jarak_(a1 double precision, b1 double precision, a2 double precision, b2 double precision) returns integer language sql immutable set search_path to 'public' as $$
  select round(12742000 * asin(least(1, sqrt(power(sin(radians(a2 - a1) / 2), 2) + cos(radians(a1)) * cos(radians(a2)) * power(sin(radians(b2 - b1) / 2), 2)))))::integer
$$;
-- jarak cek in terjauh: 200 m; bila titik foto awal sendiri kurang teliti (> 100 m), ditambah ketidaktelitiannya
create function public.odol_radius_(p_akurasi integer) returns integer language sql immutable set search_path to 'public' as $$
  select 200 + case when p_akurasi > 100 then least(p_akurasi, 2000) else 0 end
$$;

-- satu lokasi lengkap dengan tugas dan kunjungannya (dipakai semua daftar)
create function public.odol_baris_(o public.odol_lokasi) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', o.id, 'foto', o.foto, 'lat', o.lat, 'lng', o.lng, 'akurasi', o.akurasi, 'area', o.area, 'jenis', o.jenis,
      'at', o.taken_at, 'status', case when k.lokasi_id is not null and o.status in ('Baru','Ditugaskan') then 'Sudah dikunjungi' else o.status end,
      'pic', o.pic_id, 'pic_nama', p.name, 'pemilik', o.pemilik, 'kontak', o.kontak, 'kebutuhan', o.kebutuhan, 'catatan', o.catatan,
      'oleh', e.name, 'zona', coalesce(nullif(btrim(e.zone), ''), 'MOBILE'), 'ubah_oleh', u.name, 'ubah_at', o.updated_at,
      'tugas_at', o.tugas_at, 'tugas_oleh', t.name, 'batas', o.batas, 'pesan', o.pesan, 'dibaca', o.dibaca_at, 'radius', odol_radius_(o.akurasi),
      'kunj', case when k.lokasi_id is not null then jsonb_build_object('foto', k.foto, 'at', k.cekin_at, 'lat', k.lat, 'lng', k.lng, 'akurasi', k.akurasi, 'jarak', k.jarak,
        'oleh', ke.name, 'nama', k.nama, 'alamat', k.alamat, 'telp', k.telp, 'bayar', k.bayar,
        'tim', (select jsonb_agg(jsonb_build_object('nama', x.name, 'zona', coalesce(nullif(btrim(x.zone), ''), 'MOBILE')) order by n.i) from unnest(k.tim) with ordinality n(id, i) join employees x on x.id = n.id)) end)
  from employees e left join employees p on p.id = o.pic_id left join employees u on u.id = o.updated_by left join employees t on t.id = o.tugas_oleh
    left join odol_kunjungan k on k.lokasi_id = o.id left join employees ke on ke.id = k.emp_id
  where e.id = o.emp_id
$$;

create or replace function public.odol_daftar(p_dari date, p_sampai date) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform odol_wajib_lihat_();
  return coalesce((select jsonb_agg(odol_baris_(o) order by o.taken_at desc) from odol_lokasi o
    where (o.taken_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai), '[]'::jsonb);
end $$;

-- tab Kunjungan: semua tugas yang belum dikunjungi, dan yang sudah dikunjungi 90 hari terakhir
create function public.odol_tugas_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform odol_wajib_lihat_();
  return coalesce((select jsonb_agg(odol_baris_(o) order by coalesce(k.cekin_at, o.tugas_at) desc) from odol_lokasi o left join odol_kunjungan k on k.lokasi_id = o.id
    where case when k.lokasi_id is null then o.pic_id is not null and o.status not in ('Deal','Tidak lanjut') else k.cekin_at > now() - interval '90 days' end), '[]'::jsonb);
end $$;

create or replace function public.odol_akses() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s jsonb := odol_scope_(); v_emp uuid; v_tugas jsonb;
begin
  if s is null then
    if odol_tamu_() is not null then
      return jsonb_build_object('ok', true, 'tamu', true, 'tl', false, 'emp', null, 'name', odol_tamu_(), 'zone', 'TAMU', 'role_label', 'Tamu',
        'today', local_today(), 'hari_ini', 0, 'kiriman', '[]'::jsonb, 'tugas', '[]'::jsonb, 'tim', '[]'::jsonb, 'notif', true);
    end if;
    return jsonb_build_object('ok', false, 'login', my_emp_id() is null, 'msg', case when my_emp_id() is null
      then 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.' else 'Menu ODOL hanya untuk tim sales, Team Leader Sales, Manager, Store Manager dan HR.' end);
  end if;
  v_emp := (s->>'emp')::uuid;
  -- tugas saya: yang belum dikunjungi, dan 20 kunjungan terakhir yang saya kirim
  v_tugas := coalesce((select jsonb_agg(odol_baris_(o) order by o.tugas_at desc) from odol_lokasi o
      where o.pic_id = v_emp and o.status not in ('Deal','Tidak lanjut') and not exists (select 1 from odol_kunjungan k where k.lokasi_id = o.id)), '[]'::jsonb)
    || coalesce((select jsonb_agg(odol_baris_(o) order by k.cekin_at desc) from (select * from odol_kunjungan where emp_id = v_emp order by cekin_at desc limit 20) k join odol_lokasi o on o.id = k.lokasi_id), '[]'::jsonb);
  return s || jsonb_build_object('ok', true, 'today', local_today(),
    'hari_ini', (select count(*) from odol_lokasi where emp_id = v_emp and (taken_at at time zone 'Asia/Jakarta')::date = local_today()),
    'kiriman', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'jenis', o.jenis, 'area', o.area, 'at', o.taken_at, 'status', odol_baris_(o)->>'status') order by o.taken_at desc)
      from (select * from odol_lokasi where emp_id = v_emp order by taken_at desc limit 10) o), '[]'::jsonb),
    'tugas', v_tugas,
    'notif', exists (select 1 from push_subscriptions where employee_id = v_emp),
    -- pilihan teman untuk salper team, hanya untuk yang punya tugas; ikut tersimpan di HP supaya bisa diisi tanpa sinyal
    'tim', case when v_tugas = '[]'::jsonb then '[]'::jsonb else (select jsonb_agg(jsonb_build_object('id', id, 'nama', name, 'zona', coalesce(nullif(btrim(zone), ''), 'MOBILE')) order by coalesce(nullif(btrim(zone), ''), 'MOBILE'), name)
      from employees where active and department = 'Sales') end);
end $$;

create or replace function public.odol_ubah(p_id bigint, p_isi jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare o odol_lokasi; v_pic uuid; v_status text; v_batas date; k text; v_kunj boolean; v_me uuid := my_emp_id();
begin
  perform odol_wajib_tl_();
  select * into o from odol_lokasi where id = p_id for update;
  if o.id is null then raise exception 'Lokasi tidak ditemukan'; end if;
  for k in select jsonb_object_keys(p_isi) loop
    if k not in ('status','pic','batas','pesan','pemilik','kontak','kebutuhan','catatan') then raise exception 'Kolom % tidak bisa diubah', k; end if;
  end loop;
  v_kunj := exists (select 1 from odol_kunjungan where lokasi_id = p_id);
  v_status := coalesce(p_isi->>'status', o.status);
  v_pic := case when p_isi ? 'pic' then nullif(p_isi->>'pic', '')::uuid else o.pic_id end;
  v_batas := case when p_isi ? 'batas' then nullif(p_isi->>'batas', '')::date else o.batas end;
  if v_kunj and (v_pic is distinct from o.pic_id or v_batas is distinct from o.batas) then raise exception 'Lokasi ini sudah dikunjungi, penugasannya tidak bisa diubah'; end if;
  if v_pic is distinct from o.pic_id and v_pic is not null and not exists (select 1 from employees where id = v_pic and active and department = 'Sales') then
    raise exception 'Orang yang ditugaskan tidak ditemukan'; end if;
  if v_batas is distinct from o.batas and v_batas < local_today() then raise exception 'Batas kunjungan sudah lewat, pilih tanggal hari ini atau sesudahnya'; end if;
  -- memilih orang untuk lokasi yang masih Baru otomatis menjadi Ditugaskan
  if v_pic is not null and v_pic is distinct from o.pic_id and o.status = 'Baru' and not p_isi ? 'status' then v_status := 'Ditugaskan'; end if;
  if v_pic is null then v_batas := null; if o.pic_id is not null and v_status = 'Ditugaskan' then v_status := 'Baru'; end if; end if;
  update odol_lokasi set status = v_status, pic_id = v_pic, batas = v_batas,
    pesan = case when v_pic is null then null when p_isi ? 'pesan' then nullif(left(btrim(p_isi->>'pesan'), 300), '') else pesan end,
    tugas_at = case when v_pic is not distinct from o.pic_id then tugas_at when v_pic is null then null else now() end,
    tugas_oleh = case when v_pic is not distinct from o.pic_id then tugas_oleh when v_pic is null then null else v_me end,
    dibaca_at = case when v_pic is not distinct from o.pic_id then dibaca_at end,
    pemilik = case when p_isi ? 'pemilik' then nullif(left(btrim(p_isi->>'pemilik'), 200), '') else pemilik end,
    kontak = case when p_isi ? 'kontak' then nullif(left(btrim(p_isi->>'kontak'), 200), '') else kontak end,
    kebutuhan = case when p_isi ? 'kebutuhan' then nullif(left(btrim(p_isi->>'kebutuhan'), 500), '') else kebutuhan end,
    catatan = case when p_isi ? 'catatan' then nullif(left(btrim(p_isi->>'catatan'), 1000), '') else catatan end,
    updated_by = v_me, updated_at = now() where id = p_id;
  if v_status <> o.status or v_pic is distinct from o.pic_id then
    perform audit('ODOL follow up', jsonb_build_object('id', p_id, 'dari', o.status, 'ke', v_status, 'pic', v_pic));
  end if;
  if v_pic is distinct from o.pic_id and v_pic is distinct from v_me then
    perform push_enqueue(v_pic, 'odol', 'Tugas kunjungan proyek',
      o.jenis || coalesce(', ' || o.area, '') || coalesce('. Paling lambat ' || to_char(v_batas, 'DD/MM/YYYY'), '') || '. Dari ' || (select name from employees where id = v_me) || '.', '#/odol/tugas-' || p_id);
  end if;
  return (select odol_baris_(x) from odol_lokasi x where x.id = p_id);
end $$;

create function public.odol_dibaca(p_id bigint) returns void language sql security definer set search_path to 'public' as $$
  update odol_lokasi set dibaca_at = now() where id = p_id and pic_id = my_emp_id() and dibaca_at is null
$$;

create function public.odol_kunjung(p_id bigint, p_client uuid, p_foto text, p_lat double precision, p_lng double precision, p_akurasi integer, p_at timestamptz,
  p_nama text, p_alamat text, p_telp text, p_tim uuid[], p_bayar text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare s jsonb := odol_scope_(); v_emp uuid; o odol_lokasi; v_at timestamptz; v_jarak int; v_tim uuid[];
begin
  if s is null then raise exception 'Menu ODOL hanya untuk tim sales, Team Leader Sales, Manager, Store Manager dan HR.'; end if;
  v_emp := (s->>'emp')::uuid;
  if exists (select 1 from odol_kunjungan where client_id = p_client and emp_id = v_emp) then return odol_akses(); end if;
  select * into o from odol_lokasi where id = p_id for update;
  if o.id is null then raise exception 'Lokasi tidak ditemukan'; end if;
  if exists (select 1 from odol_kunjungan where lokasi_id = p_id) then raise exception 'Lokasi ini sudah dikunjungi'; end if;
  if o.pic_id is distinct from v_emp then raise exception 'Tugas ini sudah dialihkan ke orang lain'; end if;
  if p_foto is null or p_foto !~ ('^' || v_emp || '/\d{4}-\d{2}/' || p_client || '\.jpg$') then raise exception 'Lokasi file foto tidak sesuai'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'odol' and name = p_foto) then raise exception 'Foto belum terunggah'; end if;
  v_jarak := odol_jarak_(o.lat, o.lng, p_lat, p_lng);
  if v_jarak is null or v_jarak > odol_radius_(o.akurasi) + 5 then raise exception 'Cek in terlalu jauh dari lokasi (% meter)', v_jarak; end if;   -- 5 m: selisih pembulatan di HP
  if length(btrim(coalesce(p_nama, ''))) < 2 then raise exception 'Nama customer belum diisi'; end if;
  if length(btrim(coalesce(p_alamat, ''))) < 5 then raise exception 'Alamat belum diisi'; end if;
  if length(regexp_replace(coalesce(p_telp, ''), '\D', '', 'g')) not between 9 and 15 then raise exception 'No. telp belum benar'; end if;
  if p_bayar is null or p_bayar not in ('Instore','Transfer') then raise exception 'Pilih payment terms'; end if;
  -- yang bertugas selalu ikut dan ditulis pertama
  v_tim := array[v_emp] || coalesce((select array_agg(id order by name) from employees where id = any (p_tim) and id <> v_emp and active and department = 'Sales'), '{}');
  if cardinality(v_tim) > 10 then raise exception 'Salper team paling banyak 10 orang'; end if;
  -- jam HP dipakai untuk kiriman yang tertunda sinyal (paling lama 3 hari), selain itu jam server
  v_at := case when p_at between now() - interval '3 days' and now() + interval '2 minutes' then least(p_at, now()) else now() end;
  insert into odol_kunjungan (lokasi_id, client_id, emp_id, foto, lat, lng, akurasi, jarak, cekin_at, nama, alamat, telp, tim, bayar)
  values (p_id, p_client, v_emp, p_foto, p_lat, p_lng, p_akurasi, v_jarak, v_at, left(btrim(p_nama), 100), left(btrim(p_alamat), 300), left(btrim(p_telp), 20), v_tim, p_bayar);
  update odol_lokasi set pemilik = coalesce(pemilik, left(btrim(p_nama), 100)), kontak = coalesce(kontak, left(btrim(p_telp), 20)), dibaca_at = coalesce(dibaca_at, now()) where id = p_id;
  perform audit('ODOL kunjungan', jsonb_build_object('id', p_id, 'jarak', v_jarak));
  if o.tugas_oleh is distinct from v_emp then
    perform push_enqueue(o.tugas_oleh, 'odol', 'Lokasi sudah dikunjungi', o.jenis || coalesce(', ' || o.area, '') || '. Oleh ' || (s->>'name') || '.', '#/odol/tugas-' || p_id);
  end if;
  return odol_akses();
end $$;

-- foto awal milik orang lain boleh dilihat oleh yang ditugaskan
create function public.odol_foto_tugas(p_nama text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from odol_lokasi where foto = replace(p_nama, '_k.jpg', '.jpg') and pic_id = my_emp_id())
$$;
alter policy odol_baca on storage.objects using (bucket_id = 'odol' and ((storage.foldername(name))[1] = public.odol_emp() or public.odol_lihat() or public.odol_foto_tugas(name)));

revoke all on function public.odol_jarak_(double precision, double precision, double precision, double precision), public.odol_radius_(integer), public.odol_baris_(public.odol_lokasi),
  public.odol_tugas_daftar(), public.odol_dibaca(bigint), public.odol_foto_tugas(text),
  public.odol_kunjung(bigint, uuid, text, double precision, double precision, integer, timestamptz, text, text, text, uuid[], text) from public, anon, authenticated;
grant execute on function public.odol_tugas_daftar(), public.odol_dibaca(bigint), public.odol_foto_tugas(text),
  public.odol_kunjung(bigint, uuid, text, double precision, double precision, integer, timestamptz, text, text, text, uuid[], text) to authenticated;
