-- Sales aktif yang punya penjualan di Salper MTD tetapi belum ada di file KPI bulan itu (misalnya sales baru)
-- ikut masuk data laporan dan harian dengan tanda nt (belum ada target). Sebelumnya penjualannya hanya masuk total kategori,
-- sehingga namanya hilang dari semua laporan per sales dan dari hak akses Team Leader zonanya.
-- Baris nt disusun ulang setiap Salper MTD diunggah; begitu namanya ada di file KPI, baris KPI yang dipakai.
-- Yang tidak ikut: kode yang bukan karyawan Sales aktif, sales yang tercatat resign, dan kasir.

-- p_kpi = daftar sales dari KPI, p_sp = penjualan per kode sales, p_brand dan p_cat = penjualan per brand dan daftar kategori KPI.
-- Zona dari data karyawan. Karyawan tanpa zona 1-5 (sales mobile) memakai zona tempat brand-nya paling banyak terjual, lalu zona penjualannya sendiri.
-- Kategori = kategori brand yang dipegang di zona itu, lalu kategori brand yang paling banyak dijualnya, lalu kategori terbesar zona itu.
create or replace function public.sales_tanpa_target_(p_kpi jsonb, p_sp jsonb, p_brand jsonb, p_cat jsonb) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with e as (select e.nik id, initcap(regexp_replace(btrim(e.name), '\s+', ' ', 'g')) n, upper(btrim(coalesce(e.brand, ''))) br, s.value s,
               case when e.zone ~ '^ZONA [1-5]$' then e.zone end ez
             from jsonb_each(p_sp) s join employees e on e.nik = s.key
             where e.active and e.department = 'Sales' and e.role = 'staff' and coalesce((s.value->>'a')::numeric, 0) <> 0
               and not exists (select 1 from sales_resign r where r.id = e.nik)
               and not exists (select 1 from jsonb_array_elements(p_kpi) x where x->>'id' = e.nik)),
    b as materialized (select b->>'k' k, b->>'z' z, upper(btrim(b->>'b')) b, sum((b->>'a')::numeric) a
             from jsonb_array_elements(case when jsonb_typeof(p_brand) = 'array' then p_brand else '[]'::jsonb end) b where b->>'z' ~ '^ZONA [1-5]$' group by 1, 2, 3),
    z as (select e.*, coalesce(e.ez,
               (select b.z from b where b.b = e.br group by b.z order by sum(b.a) desc, b.z limit 1),
               (select q.key from jsonb_each_text(case when jsonb_typeof(e.s->'z') = 'object' then e.s->'z' else '{}'::jsonb end) q where q.key ~ '^ZONA [1-5]$' order by q.value::numeric desc, q.key limit 1)) z from e),
    k as (select z.*, coalesce(
               (select b.k from b where b.b = z.br and b.z = z.z order by b.a desc, b.k limit 1),
               (select b.k from jsonb_each_text(case when jsonb_typeof(z.s->'b') = 'object' then z.s->'b' else '{}'::jsonb end) q
                  join b on b.z || '|' || b.b = q.key where b.z = z.z order by q.value::numeric desc, b.a desc, b.k limit 1),
               (select c->>'k' from jsonb_array_elements(p_cat) c where c->>'z' = z.z order by coalesce((c->>'bm')::numeric, (c->>'b')::numeric, 0) desc, c->>'k' limit 1)) k from z)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'n', n, 't', case when br = 'PRIVATE BRAND' then 'PB' else 'SPP' end, 'br', br, 'k', k, 'z', z,
      'a', 0, 'bm', 0, 'bmtd', 0, 'nt', true)
      || case when br = 'PRIVATE BRAND' then jsonb_build_object('pba', coalesce((s->'pz'->>z)::numeric, 0)) else '{}'::jsonb end order by z, n), '[]'::jsonb) from k where z is not null and k is not null
$$;
revoke all on function public.sales_tanpa_target_(jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;

-- Isi sama dengan 0063 (Salper MTD), hanya ditambah bagian "sales aktif di luar KPI".
create or replace function public.sales_salper(p_key text, p_upto integer, p_upd text, p_files text[], p_sp jsonb, p_cat jsonb, p_brand jsonb default null::jsonb, p_mipro jsonb default null::jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public' set statement_timeout to '50s' as $function$
declare s jsonb := sales_scope_(); h sales_data; l sales_data; u0 int; dd int; kf text[]; sp2 jsonb; cat2 jsonb; br2 jsonb; mk jsonb; hd jsonb; ext boolean; tb jsonb;
begin
  if s is null or not coalesce((s->>'upload')::boolean, false) then raise exception 'Update data hanya untuk Team Leader ke atas'; end if;
  if p_key !~ '^\d{4}-\d{2}$' then raise exception 'Bulan tidak sesuai'; end if;
  select * into h from sales_data where key = 'harian:' || p_key;
  select * into l from sales_data where key = 'laporan:' || p_key;
  if h.key is null or l.key is null then raise exception 'Data KPI bulan % belum ada. Unggah file KPI New Concept bulan itu dulu.', p_key; end if;
  u0 := (l.meta->>'upto')::int; dd := (l.meta->>'days')::int;
  if p_upto is null or p_upto < 1 or p_upto > dd then raise exception 'Tanggal data tidak sesuai'; end if;
  if jsonb_typeof(p_sp) <> 'object' or jsonb_typeof(p_cat) <> 'object' then raise exception 'Data kosong'; end if;
  -- rincian brand/IPD/MIPRO hanya dipakai bila data dasar KPI sudah memuat LY harian per brand
  ext := jsonb_typeof(p_brand) = 'array' and exists (select 1 from jsonb_array_elements(coalesce(l.data->'brand', '[]'::jsonb)) x where x ? 'lyd');
  ext := coalesce(ext, false);

  -- sales aktif di luar KPI (nt = belum ada target): baris nt lama dibuang, lalu disusun ulang dari file ini
  h.data := coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(h.data) with ordinality t(x, o) where not x ? 'nt'), '[]'::jsonb);
  l.data := jsonb_set(l.data, '{sp}', coalesce((select jsonb_agg(x order by o) from jsonb_array_elements(l.data->'sp') with ordinality t(x, o) where not x ? 'nt'), '[]'::jsonb));
  tb := sales_tanpa_target_(l.data->'sp', p_sp, p_brand, l.data->'cat');
  l.data := jsonb_set(l.data, '{sp}', (l.data->'sp') || tb);
  h.data := h.data || coalesce((select jsonb_agg(jsonb_build_object('id', x->>'id', 'n', x->>'n', 't', case when x->>'t' = 'PB' then 'Private Brand' else 'SPP' end,
      'b', x->>'br', 'k', x->>'k', 'z', x->>'z', 'g', 0, 'nt', true, 'd', '[]'::jsonb) order by o) from jsonb_array_elements(tb) with ordinality t(x, o)
      where not exists (select 1 from jsonb_array_elements(h.data) y where y->>'id' = x->>'id')), '[]'::jsonb);

  -- penjualan harian (ribu rupiah per hari) untuk salesperson di daftar KPI
  select jsonb_agg(jsonb_set(x, '{d}', coalesce(p_sp->(x->>'id')->'d', (select jsonb_agg(0) from generate_series(1, p_upto)))) order by o)
    into hd from jsonb_array_elements(h.data) with ordinality t(x, o);
  kf := coalesce((select array_agg(v) from jsonb_array_elements_text(h.meta->'kfiles') v), h.files);
  update sales_data set data = hd, meta = meta || jsonb_build_object('upto', p_upto, 'kfiles', to_jsonb(kf)),
    files = kf || p_files, updated_by = my_emp_id(), updated_at = now() where key = h.key;

  -- laporan: aktual & budget MTD baru per salesperson dan kategori
  select jsonb_agg(x || jsonb_build_object(
      'a2', coalesce((p_sp->(x->>'id')->>'a')::numeric, 0),
      'bmtd2', round(sales_ext_((x->>'bmtd')::numeric, (x->>'bm')::numeric, p_upto, u0, dd)),
      'pba2', case when x->>'pbm' is not null then coalesce((case when p_sp->(x->>'id') ? 'pz' then p_sp->(x->>'id')->'pz'->>(x->>'z') else p_sp->(x->>'id')->>'pb' end)::numeric, 0) end,
      'pbmtd2', round(sales_ext_((x->>'pbmtd')::numeric, (x->>'pbm')::numeric, p_upto, u0, dd))) order by o)
    into sp2 from jsonb_array_elements(l.data->'sp') with ordinality t(x, o);
  with zm as (select x->>'z' z, sum((x->>'bm')::numeric) m from jsonb_array_elements(l.data->'sp') x group by 1),
       zb as (select x->>'z' z, sum((x->>'b')::numeric) b from jsonb_array_elements(l.data->'cat') x group by 1)
  select jsonb_agg(x || jsonb_build_object(
      'a2', coalesce((p_cat->(x->>'k')->>'a')::numeric, 0), 'd2', p_cat->(x->>'k')->'d',
      'pa2', coalesce((p_cat->(x->>'k')->>'pa')::numeric, 0),
      'b2', round(sales_ext_((x->>'b')::numeric, (x->>'b')::numeric * zm.m / nullif(zb.b, 0), p_upto, u0, dd)),
      'pb2', round(sales_ext_((x->>'pb')::numeric, (x->>'pb')::numeric * zm.m / nullif(zb.b, 0), p_upto, u0, dd))) order by o)
    into cat2 from jsonb_array_elements(l.data->'cat') with ordinality t(x, o)
    left join zm on zm.z = x->>'z' left join zb on zb.z = x->>'z';
  br2 := l.data->'brand';

  if ext then
    -- kasir: tidak ada di KPI, diperlakukan sama dengan salesperson untuk MIPRO (target 30 premi)
    select coalesce(jsonb_agg(jsonb_build_object('id', e.key, 'n', e.value->>'n', 'z', 'KASIR', 'pri', coalesce((e.value->>'mi')::numeric, 0),
        'prv', round(coalesce((e.value->>'mv')::numeric, 0)), 'prb', 30) order by e.value->>'n'), '[]'::jsonb) into mk
      from jsonb_each(p_sp) e where e.value ? 'n' and not exists (select 1 from jsonb_array_elements(l.data->'sp') x where x->>'id' = e.key);
    -- brand: penjualan baru + brand yang belum ada di KPI
    with n as (select b->>'k' k, upper(btrim(b->>'b')) u, min(btrim(b->>'b')) b, min(b->>'z') z, sum((b->>'a')::numeric) a from jsonb_array_elements(p_brand) b group by 1, 2),
         o as (select x, i, x->>'k' k, upper(btrim(x->>'b')) u, row_number() over (partition by x->>'k', upper(btrim(x->>'b')) order by i) rn
               from jsonb_array_elements(l.data->'brand') with ordinality t(x, i)),
         g as (select o.x || jsonb_build_object('ty2', case when o.rn = 1 then coalesce(n.a, 0) else 0 end) x, o.i from o left join n on n.k = o.k and n.u = o.u
               union all
               select jsonb_build_object('k', n.k, 'z', n.z, 'b', n.b, 'ty', 0, 'ly', 0, 'ty2', n.a), 1000000 + row_number() over (order by n.k, n.b)
               from n where n.b <> '' and not exists (select 1 from o where o.k = n.k and o.u = n.u))
    select jsonb_agg(x order by i) into br2 from g;

    -- salesperson: invoice/hari, basket size, item/invoice, UPT, MIPRO, brand yang dipegang
    with bz as (select x->>'z' z, upper(btrim(x->>'b')) u, sum((x->>'ty2')::numeric) ty,
                  sum((select sum(v::numeric) from jsonb_array_elements_text(x->'lyd') with ordinality q(v, i) where i <= p_upto)) ly
                from jsonb_array_elements(br2) x group by 1, 2),
         p as (select x, o, coalesce(p_sp->(x->>'id'), '{}'::jsonb) n, x->>'z' z, upper(btrim(x->>'br')) u from jsonb_array_elements(sp2) with ordinality t(x, o)),
         c as (select p.*, coalesce((n->'z'->>z)::numeric, 0) az, coalesce((n->>'i')::numeric, 0) inv, coalesce((n->>'r')::numeric, 0) r,
                 coalesce((n->>'l')::numeric, 0) li, coalesce((n->>'q')::numeric, 0) q, coalesce((n->>'mi')::numeric, 0) mi, coalesce((n->>'mv')::numeric, 0) mv from p)
    select jsonb_agg(c.x || jsonb_build_object(
        'ipd2', round(c.inv / p_upto, 4), 'bs2', round(c.az / nullif(c.inv, 0)), 'ipi2', round(c.li / nullif(c.r, 0), 4), 'upt2', round(c.az / nullif(c.q, 0)),
        'pri2', c.mi, 'prv2', round(c.mv),
        -- insentif MIPRO dihitung di halaman (skema per premi)
        'bty2', round(coalesce(bz.ty, 0)), 'bly2', round(coalesce(bz.ly, 0)), 'bsal2', round(coalesce((c.n->'b'->>(c.z || '|' || c.u))::numeric, 0))) order by c.o)
      into sp2 from c left join bz on bz.z = c.z and bz.u = c.u;

    -- kategori: invoice, MIPRO (per kategori salesperson, sama dengan sheet SALES)
    select jsonb_agg(x || jsonb_build_object('inv2', coalesce((p_cat->(x->>'k')->>'i')::numeric, 0), 'pinv2', coalesce(m.i, 0), 'pval2', coalesce(m.v, 0)) order by o)
      into cat2 from jsonb_array_elements(cat2) with ordinality t(x, o)
      left join (select y->>'k' k, sum((y->>'pri2')::numeric) i, sum((y->>'prv2')::numeric) v from jsonb_array_elements(sp2) y group by 1) m on m.k = x->>'k';
  end if;

  kf := coalesce((select array_agg(v) from jsonb_array_elements_text(l.meta->'kfiles') v), l.files);
  update sales_data set data = data || jsonb_build_object('sp', sp2, 'cat', cat2, 'brand', br2, 'mk', mk, 'mt', case when ext then p_mipro end,
      's2', jsonb_build_object('upto', p_upto, 'upd', p_upd, 'files', to_jsonb(p_files), 'at', now(), 'by', s->>'name', 'ext', ext)),
    meta = meta || jsonb_build_object('kfiles', to_jsonb(kf)), files = kf || p_files, updated_by = my_emp_id(), updated_at = now()
    where key = l.key;
  perform audit('Update data sales', jsonb_build_object('data', 'salper:' || p_key, 'upto', p_upto, 'file', to_jsonb(p_files)));
  return jsonb_build_object('ok', true, 'key', p_key, 'upto', p_upto, 'kpi_upto', u0, 'lengkap', ext, 'tanpa_target', jsonb_array_length(tb));
end $function$;
