-- Analisa Sales 3 Bulan (aplikasi-sales/analisa-sales.html): performance tiap salesperson dalam 3 bulan lengkap terakhir.
-- Sumber: baris struk dari Salper MTD (struk_baris), target dan daftar sales dari KPI New Concept (sales_data harian/laporan).
-- Hak lihat mengikuti sales_scope_: Manager, Store Manager, HR dan TL tanpa zona = semua; Team Leader = zonanya; salesperson = dirinya sendiri, tanpa nama rekan.
-- Akun Project dan akun tamu tidak mendapat data.

-- target bulan yang file KPI-nya tidak diunggah ke Sales Center (bulan lain memakai laporan/harian)
create table if not exists public.analisa_target (ym text primary key check (ym ~ '^\d{4}-\d{2}$'), p jsonb not null, sumber text, updated_at timestamptz not null default now());
alter table public.analisa_target enable row level security;
revoke all on public.analisa_target from anon, authenticated;

-- Isinya data toko, jadi tidak ditulis di repo ini: diisi langsung di database (ym, {"<id sales>": target}).

-- tiga bulan yang dianalisa: bulan lengkap terakhir dan dua bulan sebelumnya. Bulan berjalan belum ikut, supaya tidak tampak turun.
create or replace function public.analisa_bulan_() returns text[] language sql stable security definer set search_path to 'public' as $$
  select array(select to_char(to_date(m, 'YYYY-MM') - make_interval(months => i), 'YYYY-MM') from generate_series(2, 0, -1) i)
  from (select max(b.ym) m from struk_bulan b where b.upto >= extract(day from to_date(b.ym, 'YYYY-MM') + interval '1 month' - interval '1 day')
    or exists (select 1 from struk_bulan c where c.ym > b.ym)) q where m is not null
$$;

-- daftar salesperson satu bulan dari KPI (laporan, atau harian bila laporannya tidak ada). Yang resign tidak ikut.
create or replace function public.analisa_daftar_(p_ym text) returns table (id text, n text, z text, k text, t text, br text) language sql stable security definer set search_path to 'public' as $$
  select x->>'id', x->>'n', x->>'z', x->>'k', case when x->>'t' in ('PB', 'Private Brand') then 'PB' else 'SPP' end, coalesce(x->>'br', x->>'b')
  from jsonb_array_elements(sales_aktif_(coalesce((select data->'sp' from sales_data where key = 'laporan:' || p_ym), (select data from sales_data where key = 'harian:' || p_ym)))) x
  where x->>'z' ~ '^ZONA [1-5]$'
$$;

-- p = salesperson di KPI bulan terakhir (yang resign tidak ikut). m per bulan = [sales, nota, hari ada nota, sales PB, jenis item di nota, retur], g = target per bulan.
-- kel = nilai tengah kelompok bulan terakhir tanpa orang itu sendiri: kategori yang sama di zonanya bila ada 4 orang lain atau lebih, selain itu satu zona.
-- Hanya orang dengan data penuh yang dibandingkan dan diberi peringkat: 12 hari jualan atau lebih dan punya target di tiga bulan.
create or replace function public.analisa_sales_hitung_(b text[]) returns table (id text, z text, j jsonb)
language sql stable security definer set search_path to 'public' set jit to off as $$
  with bl as (select ym, i::int from unnest(b) with ordinality t(ym, i)),
    ro as materialized (select * from analisa_daftar_(b[3])),
    tl as materialized (select substr(s.key, 9) ym, x->>'id' id, (x->>'bm')::numeric g from sales_data s, jsonb_array_elements(s.data->'sp') x where s.kind = 'laporan' and substr(s.key, 9) = any(b)),
    th as materialized (select substr(s.key, 8) ym, x->>'id' id, (x->>'g')::numeric * 1000 g from sales_data s, jsonb_array_elements(s.data) x where s.kind = 'harian' and substr(s.key, 8) = any(b)),
    s as materialized (select ym, sid, round(sum(v)) a, count(distinct no) filter (where no like 'MK%') n, count(distinct d) filter (where no like 'MK%') h,
        coalesce(round(sum(v) filter (where fl & 1 = 1)), 0) pb, count(distinct no || '|' || item) filter (where no like 'MK%') l, coalesce(round(-sum(v) filter (where no like 'R0%')), 0) r
      from struk_baris where ym = any(b) group by ym, sid),
    c as materialized (select ro.id, bl.i, coalesce(s.a, 0) a, coalesce(s.n, 0) n, coalesce(s.h, 0) h, coalesce(s.pb, 0) pb, coalesce(s.l, 0) l, coalesce(s.r, 0) r,
        nullif(round(coalesce((select (q.p->>ro.id)::numeric from analisa_target q where q.ym = bl.ym), tl.g, th.g)), 0) g
      from ro cross join bl left join s on s.ym = bl.ym and s.sid = ro.id left join tl on tl.ym = bl.ym and tl.id = ro.id left join th on th.ym = bl.ym and th.id = ro.id),
    o as materialized (select ro.*, q.* from ro join lateral (select bool_and(c.h >= 12 and c.g is not null) penuh, jsonb_agg(jsonb_build_array(c.a, c.n, c.h, c.pb, c.l, c.r) order by c.i) m, jsonb_agg(c.g order by c.i) g,
        max(c.n / nullif(c.h, 0)::numeric) filter (where c.i = 3) nh, max(c.a / nullif(c.n, 0)) filter (where c.i = 3) nn, max(c.h) filter (where c.i = 3) hr,
        max(c.l / nullif(c.n, 0)::numeric) filter (where c.i = 3) ip, max(c.pb / nullif(c.a, 0)) filter (where c.i = 3 and c.a > 0) pbp from c where c.id = ro.id) q on true),
    u as materialized (select c.id, jsonb_agg(c.u order by c.i) u, max(c.tot) tot from (select c.id, c.i, rank() over (partition by o.z, c.i order by c.a desc) u, count(*) over (partition by o.z, c.i) tot
        from c join o on o.id = c.id where o.penuh) c group by c.id),
    w as (select o.*, (select count(*) from o x where x.penuh and x.z = o.z and x.k = o.k and x.id <> o.id) >= 4 kat from o)
  select w.id, w.z, jsonb_build_object('id', w.id, 'n', w.n, 'z', right(w.z, 1)::int, 'k', w.k, 't', w.t, 'b', w.br, 'm', w.m, 'g', w.g,
      'urut', case when u.id is not null then u.u || to_jsonb(u.tot) end,
      'kel', (select jsonb_build_object('kat', w.kat, 'n', count(*), 'nh', percentile_cont(.5) within group (order by x.nh), 'nn', percentile_cont(.5) within group (order by x.nn),
          'hr', percentile_cont(.5) within group (order by x.hr), 'ip', percentile_cont(.5) within group (order by x.ip), 'pb', percentile_cont(.5) within group (order by x.pbp),
          'pbn', count(*) filter (where x.t = 'PB'), -- kurang dari 3 orang tidak dikirim, supaya angka satu rekan tidak terbaca
          'pbm', case when count(*) filter (where x.t = 'PB') >= 3 then percentile_cont(.5) within group (order by x.pbp) filter (where x.t = 'PB') end)
        from o x where x.penuh and x.z = w.z and x.id <> w.id and (not w.kat or x.k = w.k)))
  from w left join u on u.id = w.id
$$;

create or replace function public.analisa_sales() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s jsonb := sales_scope_(); b text[] := analisa_bulan_(); p jsonb;
begin
  if s is null then return jsonb_build_object('ok', false, 'login', my_emp_id() is null, 'msg', case when my_emp_id() is null then 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.' else 'Analisa ini hanya untuk tim sales, Manager, Store Manager dan HR.' end); end if;
  if s ? 'tamu' or s->>'scope' not in ('all', 'zone', 'self') then return jsonb_build_object('ok', false, 'login', false, 'msg', 'Analisa per sales tidak tersedia untuk akun ini.'); end if;
  if b is null then return jsonb_build_object('ok', true, 'kosong', true, 'scope', s->>'scope', 'upload', s->'upload'); end if;
  select jsonb_agg(h.j order by h.z, h.j->>'n') into p from analisa_sales_hitung_(b) h
    where s->>'scope' = 'all' or (s->>'scope' = 'zone' and h.z = s->>'zone') or (s->>'scope' = 'self' and h.id = s->>'sid');
  return jsonb_build_object('ok', true, 'scope', s->>'scope', 'zone', s->>'zone', 'upload', s->'upload', 'bulan', to_jsonb(b),
    'ada', (select jsonb_agg(exists (select 1 from struk_bulan x where x.ym = m) order by i) from unnest(b) with ordinality t(m, i)),
    'at', (select max(updated_at) from struk_bulan where ym = any(b)), 'p', coalesce(p, '[]'::jsonb));
end $$;

-- baris struk satu salesperson: r = [urutan bulan (0-2), tanggal, urutan nota, urutan item, qty, nilai, 1 bila Private Brand]
create or replace function public.analisa_sales_rinci(p_id text) returns jsonb language plpgsql stable security definer set search_path to 'public' set jit to off as $$
declare s jsonb := sales_scope_(); b text[] := analisa_bulan_(); vz text; res jsonb;
begin
  if s is null or s ? 'tamu' or s->>'scope' not in ('all', 'zone', 'self') then raise exception 'Tidak punya akses ke data ini'; end if;
  select d.z into vz from analisa_daftar_(b[3]) d where d.id = p_id;
  if vz is null or (s->>'scope' = 'zone' and vz is distinct from s->>'zone') or (s->>'scope' = 'self' and p_id is distinct from s->>'sid') then raise exception 'Tidak punya akses ke data ini'; end if;
  with r as materialized (select array_position(b, t.ym) - 1 bi, t.* from struk_baris t where t.ym = any(b) and t.sid = p_id),
    it as materialized (select item, row_number() over (order by item) - 1 k from r group by item),
    nt as materialized (select no, row_number() over (order by no) - 1 k from r group by no)
  select jsonb_build_object('item', coalesce((select jsonb_agg(jsonb_build_array(i.nm, i.cat, i.mb) order by it.k) from it left join struk_item i on i.no = it.item), '[]'::jsonb),
    'nota', coalesce((select jsonb_agg(no order by k) from nt), '[]'::jsonb),
    'r', coalesce((select jsonb_agg(jsonb_build_array(r.bi, r.d, nt.k, it.k, r.q, round(r.v), r.fl & 1) order by r.ym, r.d, r.jam, r.no) from r join it using (item) join nt using (no)), '[]'::jsonb)) into res;
  return res;
end $$;

revoke all on function public.analisa_bulan_(), public.analisa_daftar_(text), public.analisa_sales_hitung_(text[]), public.analisa_sales(), public.analisa_sales_rinci(text) from public, anon, authenticated;
grant execute on function public.analisa_sales(), public.analisa_sales_rinci(text) to authenticated;

-- struk_simpan: isi sama dengan 0077/0086, hanya riwayat struk menjadi 4 bulan (3 bulan lengkap + bulan berjalan)
do $do$
declare d text := pg_get_functiondef('public.struk_simpan(text,integer,jsonb,jsonb,jsonb,text[])'::regprocedure); n text;
begin
  if position('interval ''3 months''' in d) > 0 then return; end if;
  n := replace(replace(d, 'interval ''2 months''', 'interval ''3 months'''), '-- simpan 3 bulan terakhir', '-- simpan 4 bulan terakhir: 3 bulan lengkap untuk Analisa Sales + bulan berjalan');
  if n = d then raise exception 'struk_simpan berubah, periksa batas riwayatnya'; end if;
  execute n;
end $do$;
