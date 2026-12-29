-- Menu Price Tag & POP (PROMOTION): cek price tag PHJ dan POP, pengganti aplikasi Sampling PHJ yang memakai PIN. Disetujui 29 Des 2026.
-- Hanya menambah tabel dan fungsi baru; tabel dan fungsi yang sudah dipakai tidak diubah. Foto dan PDF tetap di Google Drive (lihat Kode.gs).
-- jenis: phj | pop. peran: TL (Team Leader Sales), MOD (semua Manager), SM (Store Manager). HR hanya melihat. Staff dan tamu tidak bisa membuka.
create table public.phj_hari (
  jenis text not null check (jenis in ('phj', 'pop')),
  tgl date not null,
  n int not null default 0,
  meta jsonb not null default '{}'::jsonb,          -- phj: site; pop: total, pasang, copot, banding
  files text[] not null default '{}',
  oleh uuid references public.employees(id) on delete set null,
  at timestamptz not null default now(),
  stok_h text,                                      -- sidik data stok & lokasi yang dipakai mengisi q/lok
  stok_t text,                                      -- jam data stok itu
  arsip_at timestamptz,
  arsip_url text,
  primary key (jenis, tgl)
);
create table public.phj_item (
  jenis text not null, tgl date not null, kode text not null,
  bc text not null default '', kat text not null default '', nama text not null default '', uom text not null default '',  -- pop: uom = nama promo
  lama numeric not null default 0, baru numeric not null default 0, akhir text not null default '', mb text not null default '',
  disc text not null default '', mulai text not null default '', stok numeric, tugas text not null default '' check (tugas in ('', 'pasang', 'copot')), promo text not null default '',
  q numeric,                                        -- stok menurut menu Inventory di hari itu; null = tidak diketahui
  lok text,                                         -- lokasi WMS, display (D) didahulukan
  primary key (jenis, tgl, kode),
  foreign key (jenis, tgl) references public.phj_hari(jenis, tgl) on delete cascade
);
create table public.phj_cek (
  jenis text not null, tgl date not null, peran text not null check (peran in ('TL', 'MOD', 'SM')), kode text not null,
  r text not null check (r in ('S', 'T', 'N')),     -- sesuai, tidak sesuai, tidak ada stok
  harga numeric[] not null default '{}', foto text not null default '', lama boolean not null default false, catatan text not null default '',
  oleh uuid references public.employees(id) on delete set null, nama text not null, at timestamptz not null default now(),
  primary key (jenis, tgl, peran, kode)
);
create table public.phj_sampel (
  jenis text not null, peran text not null check (peran in ('MOD', 'SM')), tgl date not null,   -- SM: tanggal Senin
  keys text[] not null default '{}', dates date[] not null default '{}', pct int not null, nama text not null, at timestamptz not null default now(),
  primary key (jenis, peran, tgl)
);
create table public.phj_promo (tgl date primary key, keys text[] not null, rows jsonb not null, at timestamptz not null default now());
create table public.phj_set (id int primary key default 1 check (id = 1), jam text not null default '08:00', mod int not null default 10, sm int not null default 50);
insert into public.phj_set default values;

alter table public.phj_hari enable row level security;
alter table public.phj_item enable row level security;
alter table public.phj_cek enable row level security;
alter table public.phj_sampel enable row level security;
alter table public.phj_promo enable row level security;
alter table public.phj_set enable row level security;
revoke all on table public.phj_hari, public.phj_item, public.phj_cek, public.phj_sampel, public.phj_promo, public.phj_set from public, anon, authenticated;

-- siapa yang membuka. Dipakai juga oleh Kode.gs untuk memeriksa akun sebelum menyentuh foto.
create function public.phj_saya() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare e employees; p text;
begin
  e := pembaca_();
  if e.id is null then return jsonb_build_object('ok', false, 'login', true, 'msg', 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.'); end if;
  p := case when e.role = 'store_manager' then 'SM' when e.role = 'manager' then 'MOD' when e.role = 'team_leader' and e.department = 'Sales' then 'TL' when e.role = 'hr' then '' end;
  if p is null or tamu_() is not null then return jsonb_build_object('ok', false, 'msg', 'Menu ini untuk Team Leader Sales, Manager, Store Manager dan HR.'); end if;
  return jsonb_build_object('ok', true, 'emp', e.id, 'nama', e.name, 'peran', p, 'zona', case when p = 'TL' then coalesce(substring(e.zone from '^ZONA ([1-5])$'), '') else '' end);
end $$;

create function public.phj_masuk_() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare a jsonb := phj_saya();
begin
  if not (a->>'ok')::boolean then raise exception '%', a->>'msg'; end if;
  if a->>'peran' = '' then raise exception 'Akun ini hanya bisa melihat'; end if;
  return a;
end $$;

-- sidik data stok + lokasi yang tersimpan, hanya bila stoknya bertanggal hari ini
create function public.phj_stok_h_() returns text language sql stable security definer set search_path to 'public' as $$
  select s.updated_at::text || '|' || coalesce((select updated_at::text from inv_data where key = 'lokasi'), '')
  from inv_data s where s.key = 'stok' and coalesce(nullif(s.meta->>'d', ''), left(s.meta->>'t', 10)) = local_today()::text
$$;

-- isi q (stok) dan lok (lokasi) untuk item hari ini. Kategori yang tidak ada di file stok dibiarkan kosong supaya tidak dianggap tanpa stok.
create function public.phj_isi_stok_(p_jenis text, p_tgl date) returns void language plpgsql security definer set search_path to 'public' as $$
declare h text := phj_stok_h_();
begin
  if p_tgl <> local_today() or h is null then return; end if;
  if (select stok_h from phj_hari where jenis = p_jenis and tgl = p_tgl) is not distinct from h then return; end if;
  with d as materialized (select data from inv_data where key = 'stok'),
    s as materialized (select x->>3 no, sum((x->>5)::numeric) q from d, jsonb_array_elements(d.data->'r') x group by 1),
    k as materialized (select distinct upper(c) c from d, jsonb_array_elements_text(d.data->'c') c),
    ld as materialized (select data from inv_data where key = 'lokasi'),
    ln as materialized (select l, i - 1 i from ld, jsonb_array_elements_text(ld.data->'l') with ordinality t(l, i)),
    lr as materialized (select x->>0 no, x->5 a from ld, jsonb_array_elements(ld.data->'r') x where x->>0 in (select kode from phj_item where jenis = p_jenis and tgl = p_tgl)),
    lk as materialized (select distinct on (lr.no) lr.no, ln.l from lr, jsonb_array_elements(lr.a) y join ln on ln.i = (y->>0)::int where (y->>2)::numeric > 0
      order by lr.no, (ln.l like 'D%') desc, (y->>2)::numeric desc, ln.l)
  update phj_item i set q = case when s.no is not null then s.q when upper(i.kat) in (select c from k) then 0 end, lok = lk.l
    from phj_item j left join s on s.no = j.kode left join lk on lk.no = j.kode
    where i.jenis = p_jenis and i.tgl = p_tgl and j.jenis = i.jenis and j.tgl = i.tgl and j.kode = i.kode;
  update phj_hari set stok_h = h, stok_t = (select meta->>'t' from inv_data where key = 'stok') where jenis = p_jenis and tgl = p_tgl;
end $$;

-- item yang tidak perlu dicek karena stoknya kosong menurut data stok (hanya PHJ; POP copot tetap dikerjakan, POP pasang sudah disaring stoknya)
create function public.phj_nol_(i phj_item) returns boolean language sql immutable set search_path to 'public' as $$ select i.jenis = 'phj' and i.q is not null and i.q <= 0 $$;

/* Semua isi halaman untuk satu tanggal. Item = item tanggal itu ditambah item sampel mingguan SM.
   p_h = sidik isi yang sudah ada di HP: bila sama, daftar item tidak dikirim ulang (hanya hasil cek). */
create function public.phj_get(p_jenis text, p_tgl date default null, p_h text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare a jsonb := phj_saya(); d date; w date; h phj_hari; sm phj_sampel; md phj_sampel; v text; s jsonb;
begin
  if not (a->>'ok')::boolean then return a; end if;
  if p_jenis not in ('phj', 'pop') then raise exception 'Jenis laporan tidak dikenal'; end if;
  select max(tgl) into d from phj_hari where jenis = p_jenis and (p_tgl is null or tgl = p_tgl);
  if d is null then select max(tgl) into d from phj_hari where jenis = p_jenis; end if;
  s := jsonb_build_object('ok', true, 'saya', a - 'ok', 'jenis', p_jenis, 'hari', local_today(), 'tgl', d,
    'set', (select to_jsonb(x) - 'id' from phj_set x),
    'stok', (select jsonb_build_object('t', meta->>'t', 'kini', phj_stok_h_() is not null) from inv_data where key = 'stok'),
    'lain', (select jsonb_build_object('tgl', x.tgl, 'n', x.n) from phj_hari x where x.jenis <> p_jenis order by x.tgl desc limit 1),
    'daftar', coalesce((select jsonb_agg(jsonb_build_object('tgl', x.tgl, 'n', x.n, 'meta', x.meta, 'oleh', (select name from employees where id = x.oleh), 'at', x.at, 'arsip', x.arsip_at, 'url', x.arsip_url) order by x.tgl desc)
      from (select * from phj_hari where jenis = p_jenis order by tgl desc limit 21) x), '[]'::jsonb));
  if d is null then return s; end if;
  w := date_trunc('week', d)::date;
  select * into h from phj_hari where jenis = p_jenis and tgl = d;
  select * into sm from phj_sampel where jenis = p_jenis and peran = 'SM' and tgl = w;
  select * into md from phj_sampel where jenis = p_jenis and peran = 'MOD' and tgl = d;
  v := md5(concat_ws('|', d, h.at, h.stok_h, sm.at, (select max(at) from phj_hari where jenis = p_jenis and tgl between w and w + 6)));
  s := s || jsonb_build_object('minggu', w, 'h', v, 'stok_t', h.stok_t, 'perlu_stok', d = local_today() and h.n > 0 and phj_stok_h_() is not null and h.stok_h is distinct from phj_stok_h_(),
    'mod', case when md.jenis is not null then jsonb_build_object('k', md.keys, 'nama', md.nama, 'at', md.at) end,
    'sm', case when sm.jenis is not null then jsonb_build_object('k', sm.keys, 'd', sm.dates, 'nama', sm.nama, 'at', sm.at) end,
    -- jumlah item minggu itu yang bisa disampling (ada stok, bukan copot) dan tanggal yang belum masuk sampel SM
    'nm', (select count(*) from phj_item i where i.jenis = p_jenis and i.tgl between w and w + 6 and i.tugas <> 'copot' and not phj_nol_(i)
      and not exists (select 1 from phj_cek c where c.jenis = i.jenis and c.tgl = i.tgl and c.kode = i.kode and c.r = 'N')),
    'baru', coalesce((select jsonb_agg(x.tgl order by x.tgl) from phj_hari x where x.jenis = p_jenis and x.n > 0 and x.tgl between w and w + 6 and x.tgl <> all (coalesce(sm.dates, '{}'))), '[]'::jsonb),
    'cek', coalesce((select jsonb_agg(jsonb_build_array(c.tgl, c.kode, c.peran, c.r, to_jsonb(c.harga), c.foto, c.lama, c.catatan, c.nama, to_char(c.at at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS')))
      from phj_cek c where c.jenis = p_jenis and (c.tgl = d or (c.tgl between w and w + 6 and c.tgl || '|' || c.kode = any (coalesce(sm.keys, '{}'))))), '[]'::jsonb));
  if v is distinct from p_h then
    s := s || jsonb_build_object('item', coalesce((select jsonb_agg(jsonb_build_array(i.tgl, i.kode, i.bc, i.kat, i.nama, i.uom, i.lama, i.baru, i.akhir, i.mb, i.disc, i.mulai, i.stok, i.tugas, i.promo, i.q, i.lok))
      from phj_item i where i.jenis = p_jenis and (i.tgl = d or (i.tgl between w and w + 6 and i.tgl || '|' || i.kode = any (coalesce(sm.keys, '{}'))))), '[]'::jsonb));
  end if;
  return s;
end $$;

-- dipanggil halaman bila data stok hari ini lebih baru dari yang dipakai daftar
create function public.phj_stok(p_jenis text, p_tgl date) returns boolean language plpgsql security definer set search_path to 'public' set statement_timeout to '30s' as $$
begin
  perform phj_masuk_();
  perform pg_advisory_xact_lock(hashtext('phj_' || p_jenis || p_tgl));
  perform phj_isi_stok_(p_jenis, p_tgl);
  return true;
end $$;

create function public.phj_tgl_(p_tgl date) returns void language plpgsql stable set search_path to 'public' as $$
begin
  if p_tgl is null or p_tgl > local_today() + 1 or p_tgl < local_today() - 30 then raise exception 'Tanggal file (%) tidak wajar. Pastikan memilih file hari ini.', coalesce(to_char(p_tgl, 'DD-MM-YYYY'), 'kosong'); end if;
end $$;

-- hasil lebih dari 60 hari dihapus setelah laporannya diarsip di Drive
create function public.phj_rapikan_() returns void language sql security definer set search_path to 'public' as $$
  with h as (delete from phj_hari where tgl < local_today() - 60 and (arsip_at is not null or n = 0 or tgl < local_today() - 120) returning jenis, tgl)
  delete from phj_cek c using h where c.jenis = h.jenis and c.tgl = h.tgl;
  delete from phj_sampel where tgl < local_today() - 130;
$$;

/* Tarikan PHJ. p_rows = [[kode, barcode, kategori, nama, uom, harga lama, harga baru, berakhir, master brand], ...]; kosong = tidak ada PHJ hari itu.
   Mengganti tarikan tanggal yang sama tidak menghapus hasil cek. */
create function public.phj_unggah(p_tgl date, p_rows jsonb, p_site text, p_files text[]) returns jsonb
language plpgsql security definer set search_path to 'public' set statement_timeout to '50s' as $$
declare a jsonb := phj_masuk_(); v_n int; ada int;
begin
  perform phj_tgl_(p_tgl);
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 20000 then raise exception 'Isi file tidak dikenali'; end if;
  perform pg_advisory_xact_lock(hashtext('phj_phj' || p_tgl));
  select h.n into ada from phj_hari h where jenis = 'phj' and tgl = p_tgl;
  if jsonb_array_length(p_rows) = 0 and coalesce(ada, 0) > 0 then raise exception 'PHJ tanggal ini sudah ada (% item), jadi tidak bisa ditandai kosong', ada; end if;
  insert into phj_hari (jenis, tgl, meta, files, oleh, at) values ('phj', p_tgl, jsonb_build_object('site', left(coalesce(p_site, ''), 20)), coalesce(p_files, '{}'), (a->>'emp')::uuid, clock_timestamp())
    on conflict (jenis, tgl) do update set meta = excluded.meta, files = excluded.files, oleh = excluded.oleh, at = excluded.at, stok_h = null, arsip_at = null, arsip_url = null;
  delete from phj_item where jenis = 'phj' and tgl = p_tgl;
  insert into phj_item (jenis, tgl, kode, bc, kat, nama, uom, lama, baru, akhir, mb)
    select distinct on (x->>0) 'phj', p_tgl, x->>0, coalesce(x->>1, ''), coalesce(x->>2, ''), left(coalesce(x->>3, ''), 200), coalesce(x->>4, ''), coalesce((x->>5)::numeric, 0), coalesce((x->>6)::numeric, 0), coalesce(x->>7, ''), coalesce(x->>8, '')
    from jsonb_array_elements(p_rows) with ordinality t(x, i) where x->>0 ~ '^[0-9A-Za-z.-]{4,20}$' order by x->>0, i desc;
  get diagnostics v_n = row_count;
  if v_n = 0 and jsonb_array_length(p_rows) > 0 then raise exception 'Tidak ada item yang terbaca di file'; end if;
  update phj_hari set n = v_n where jenis = 'phj' and tgl = p_tgl;
  perform phj_isi_stok_('phj', p_tgl);
  perform phj_rapikan_();
  perform audit('Upload tarikan PHJ', jsonb_build_object('tanggal', p_tgl, 'item', v_n, 'file', to_jsonb(p_files)));
  return jsonb_build_object('tgl', p_tgl, 'n', v_n);
end $$;

/* Report Promosi Discount. p_keys = semua promo aktif ("kode|no promo|harga net"), p_rows = item ada stok:
   [kode, kategori, nama, master brand, harga normal, diskon, harga promo, mulai, berakhir, no promo, nama promo, stok, key].
   Pasang = promo yang tidak ada di file sebelumnya; copot = item di file sebelumnya yang hari ini tidak ada promonya. */
create function public.phj_unggah_promo(p_tgl date, p_keys text[], p_rows jsonb, p_files text[]) returns jsonb
language plpgsql security definer set search_path to 'public' set statement_timeout to '50s' as $$
declare a jsonb := phj_masuk_(); l phj_promo; np int; nc int;
begin
  perform phj_tgl_(p_tgl);
  if coalesce(cardinality(p_keys), 0) = 0 or cardinality(p_keys) > 100000 or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Isi file promosi tidak dikenali'; end if;
  perform pg_advisory_xact_lock(hashtext('phj_promo'));
  perform pg_advisory_xact_lock(hashtext('phj_pop' || p_tgl));
  select * into l from phj_promo where tgl < p_tgl order by tgl desc limit 1;
  insert into phj_hari (jenis, tgl, files, oleh, at) values ('pop', p_tgl, coalesce(p_files, '{}'), (a->>'emp')::uuid, clock_timestamp())
    on conflict (jenis, tgl) do update set files = excluded.files, oleh = excluded.oleh, at = excluded.at, stok_h = null, arsip_at = null, arsip_url = null;
  delete from phj_item where jenis = 'pop' and tgl = p_tgl;
  with b as materialized (select x from jsonb_array_elements(p_rows) x), lk as materialized (select unnest(l.keys) k)
  insert into phj_item (jenis, tgl, kode, kat, nama, mb, lama, disc, baru, mulai, akhir, promo, uom, stok, tugas)
    select distinct on (x->>0) 'pop', p_tgl, x->>0, coalesce(x->>1, ''), left(coalesce(x->>2, ''), 200), coalesce(x->>3, ''), coalesce((x->>4)::numeric, 0), coalesce(x->>5, ''), coalesce((x->>6)::numeric, 0),
      coalesce(x->>7, ''), coalesce(x->>8, ''), coalesce(x->>9, ''), left(coalesce(x->>10, ''), 200), (x->>11)::numeric, 'pasang'
    from b where x->>0 ~ '^[0-9A-Za-z.-]{4,20}$' and case when l.tgl is null then x->>7 between (p_tgl - 2)::text and p_tgl::text else x->>12 not in (select k from lk) end
    order by x->>0;
  get diagnostics np = row_count;
  with kini as materialized (select distinct split_part(k, '|', 1) kode from unnest(p_keys) k)
  insert into phj_item (jenis, tgl, kode, kat, nama, mb, lama, disc, baru, mulai, akhir, promo, uom, stok, tugas)
    select distinct on (x->>0) 'pop', p_tgl, x->>0, coalesce(x->>1, ''), left(coalesce(x->>2, ''), 200), coalesce(x->>3, ''), coalesce((x->>4)::numeric, 0), coalesce(x->>5, ''), coalesce((x->>6)::numeric, 0),
      coalesce(x->>7, ''), coalesce(x->>8, ''), coalesce(x->>9, ''), left(coalesce(x->>10, ''), 200), (x->>11)::numeric, 'copot'
    from jsonb_array_elements(coalesce(l.rows, '[]'::jsonb)) x where x->>0 ~ '^[0-9A-Za-z.-]{4,20}$' and x->>0 not in (select kode from kini)
    order by x->>0 on conflict do nothing;
  get diagnostics nc = row_count;
  insert into phj_promo (tgl, keys, rows) values (p_tgl, p_keys, p_rows) on conflict (tgl) do update set keys = excluded.keys, rows = excluded.rows, at = now();
  delete from phj_promo where tgl not in (select tgl from phj_promo order by tgl desc limit 3);
  update phj_hari set n = np + nc, meta = jsonb_build_object('total', cardinality(p_keys), 'pasang', np, 'copot', nc, 'banding', l.tgl) where jenis = 'pop' and tgl = p_tgl;
  perform phj_isi_stok_('pop', p_tgl);
  perform phj_rapikan_();
  perform audit('Upload promosi POP', jsonb_build_object('tanggal', p_tgl, 'pasang', np, 'copot', nc, 'file', to_jsonb(p_files)));
  return jsonb_build_object('tgl', p_tgl, 'n', np + nc, 'pasang', np, 'copot', nc, 'banding', l.tgl);
end $$;

-- Simpan satu hasil cek. Peran selalu dari akun, bukan dari halaman. r = 'X' menghapus tanda milik peran sendiri.
create function public.phj_simpan(p_jenis text, p_tgl date, p_kode text, p_r text, p_harga numeric[] default '{}', p_foto text default '', p_catatan text default '', p_lama boolean default false) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare a jsonb := phj_masuk_(); p text := a->>'peran'; c phj_cek;
begin
  if p_r is null or p_r not in ('S', 'T', 'N', 'X') then raise exception 'Hasil cek tidak dikenal'; end if;
  if coalesce(p_foto, '') !~ '^[A-Za-z0-9_-]{0,80}$' then raise exception 'Foto tidak dikenal'; end if;
  if p_tgl < date_trunc('week', local_today())::date then raise exception 'Minggu ini sudah ditutup, hasil tanggal % tidak bisa diubah lagi', to_char(p_tgl, 'DD-MM-YYYY'); end if;
  if not exists (select 1 from phj_item where jenis = p_jenis and tgl = p_tgl and kode = p_kode) then raise exception 'Item tidak ada di daftar tanggal ini'; end if;
  if p <> 'TL' and not exists (select 1 from phj_sampel where jenis = p_jenis and peran = p and tgl = case p when 'MOD' then p_tgl else date_trunc('week', p_tgl)::date end and p_tgl || '|' || p_kode = any (keys)) then
    raise exception 'Item ini tidak ada di daftar sampling'; end if;
  if p_r = 'X' then delete from phj_cek where jenis = p_jenis and tgl = p_tgl and peran = p and kode = p_kode; return jsonb_build_object('hapus', true, 'peran', p); end if;
  insert into phj_cek (jenis, tgl, peran, kode, r, harga, foto, lama, catatan, oleh, nama)
    values (p_jenis, p_tgl, p, p_kode, p_r, coalesce(p_harga[1:6], '{}'), coalesce(p_foto, ''), coalesce(p_lama, false), left(coalesce(p_catatan, ''), 200), (a->>'emp')::uuid, a->>'nama')
    on conflict (jenis, tgl, peran, kode) do update set r = excluded.r, harga = excluded.harga, foto = excluded.foto, lama = excluded.lama, catatan = excluded.catatan, oleh = excluded.oleh, nama = excluded.nama, at = now()
    returning * into c;
  return jsonb_build_object('peran', p, 'cek', jsonb_build_array(c.tgl, c.kode, c.peran, c.r, to_jsonb(c.harga), c.foto, c.lama, c.catatan, c.nama, to_char(c.at at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS')));
end $$;

/* Daftar sampling. MOD: sekali per tanggal, dipakai bersama semua Manager. SM: per minggu, tarikan baru di minggu itu ditambahkan.
   Dipilih acak sekian persen per kategori, minimal 1. Item tanpa stok dan POP copot tidak ikut. */
create function public.phj_sampel_buat(p_jenis text, p_tgl date) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare a jsonb := phj_masuk_(); p text := a->>'peran'; t date; s phj_sampel; dd date[]; k text[]; v_pct int;
begin
  if p not in ('MOD', 'SM') then raise exception 'Sampling hanya untuk Manager dan Store Manager'; end if;
  t := case p when 'MOD' then p_tgl else date_trunc('week', p_tgl)::date end;
  if t < date_trunc('week', local_today())::date then raise exception 'Minggu ini sudah ditutup'; end if;
  perform pg_advisory_xact_lock(hashtext('phj_sampel_' || p_jenis || p || t));
  select * into s from phj_sampel where jenis = p_jenis and peran = p and tgl = t;
  if p = 'MOD' and s.jenis is not null then return jsonb_build_object('n', cardinality(s.keys), 'tambah', 0); end if;
  select case p when 'MOD' then mod else sm end into v_pct from phj_set;
  select array_agg(tgl order by tgl) into dd from phj_hari where jenis = p_jenis and n > 0 and case p when 'MOD' then tgl = t else tgl between t and t + 6 and tgl <> all (coalesce(s.dates, '{}')) end;
  if p_tgl = local_today() then perform phj_isi_stok_(p_jenis, p_tgl); end if;
  with i as (select x.tgl, x.kode, x.kat, row_number() over (partition by x.kat order by random()) u, count(*) over (partition by x.kat) c from phj_item x
      where x.jenis = p_jenis and x.tgl = any (dd) and x.tugas <> 'copot' and not phj_nol_(x)
        and not exists (select 1 from phj_cek c where c.jenis = x.jenis and c.tgl = x.tgl and c.kode = x.kode and c.r = 'N'))
  select array_agg(tgl || '|' || kode) into k from i where u <= greatest(1, ceil(c * v_pct / 100.0));
  if k is null and s.jenis is null then raise exception 'Belum ada item yang bisa disampling'; end if;
  insert into phj_sampel (jenis, peran, tgl, keys, dates, pct, nama, at) values (p_jenis, p, t, k, dd, v_pct, a->>'nama', clock_timestamp())
    on conflict (jenis, peran, tgl) do update set keys = phj_sampel.keys || coalesce(k, '{}'), dates = phj_sampel.dates || coalesce(dd, '{}'), pct = excluded.pct, at = excluded.at;
  return jsonb_build_object('n', coalesce(cardinality(s.keys), 0) + coalesce(cardinality(k), 0), 'tambah', coalesce(cardinality(k), 0));
end $$;

create function public.phj_atur(p_jam text, p_mod int, p_sm int) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if phj_masuk_()->>'peran' <> 'SM' then raise exception 'Pengaturan hanya untuk Store Manager'; end if;
  if coalesce(p_jam, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or p_mod is null or p_sm is null or p_mod not between 1 and 100 or p_sm not between 1 and 100 then raise exception 'Isi jam (contoh 08:00) dan persen 1 sampai 100'; end if;
  update phj_set set jam = p_jam, mod = p_mod, sm = p_sm where id = 1;
  perform audit('Ubah pengaturan Price Tag & POP', jsonb_build_object('jam', p_jam, 'mod', p_mod, 'sm', p_sm));
  return (select to_jsonb(x) - 'id' from phj_set x);
end $$;

-- dicatat setelah laporan PDF tersimpan di Drive
create function public.phj_arsip(p_jenis text, p_tgl date, p_url text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform phj_masuk_();
  if coalesce(p_url, '') !~ '^https://drive\.google\.com/[A-Za-z0-9/_?=&.-]+$' then raise exception 'Alamat arsip tidak dikenal'; end if;
  update phj_hari set arsip_at = now(), arsip_url = p_url where jenis = p_jenis and tgl = p_tgl;
end $$;

revoke all on function public.phj_saya(), public.phj_masuk_(), public.phj_stok_h_(), public.phj_isi_stok_(text, date), public.phj_nol_(phj_item), public.phj_get(text, date, text), public.phj_stok(text, date), public.phj_tgl_(date), public.phj_rapikan_(),
  public.phj_unggah(date, jsonb, text, text[]), public.phj_unggah_promo(date, text[], jsonb, text[]), public.phj_simpan(text, date, text, text, numeric[], text, text, boolean), public.phj_sampel_buat(text, date), public.phj_atur(text, int, int), public.phj_arsip(text, date, text) from public, anon, authenticated;
grant execute on function public.phj_saya(), public.phj_get(text, date, text), public.phj_stok(text, date), public.phj_unggah(date, jsonb, text, text[]), public.phj_unggah_promo(date, text[], jsonb, text[]),
  public.phj_simpan(text, date, text, text, numeric[], text, text, boolean), public.phj_sampel_buat(text, date), public.phj_atur(text, int, int), public.phj_arsip(text, date, text) to authenticated;
