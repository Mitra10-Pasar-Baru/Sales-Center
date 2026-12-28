-- Batas akses salesperson (disetujui 28 Des 2026).
-- Karyawan sales (role staff) hanya menerima data miliknya: penjualan dan nota sendiri, brand yang dipegang
-- (salesperson Private Brand: item Private Brand di kategorinya), serta angka TOTAL kategori dan zonanya.
-- Nama dan angka rekan, brand lain, kategori lain dan zona lain tidak dikirim. Team Leader ke atas, HR dan tamu tidak berubah.
-- Inventory (stok, lokasi, transfer) tidak dibatasi.

-- Salesperson di data target milik seorang karyawan: NIK dulu; bila NIK berbeda, nama lengkap (minimal dua kata) dan zona harus sama dan cuma satu.
create or replace function public.sales_saya_(e employees) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare sp jsonb; x jsonb; v_nm text; n int;
begin
  select data->'sp' into sp from sales_data where kind = 'laporan' order by key desc limit 1;
  if jsonb_typeof(sp) = 'array' then
    select t into x from jsonb_array_elements(sp) t where t->>'id' = e.nik limit 1;
    if x is null and btrim(e.name) ~ '\s' then
      v_nm := upper(regexp_replace(e.name, '[^A-Za-z]', '', 'g'));
      select count(*), (jsonb_agg(t))->0 into n, x from jsonb_array_elements(sp) t
        where upper(regexp_replace(t->>'n', '[^A-Za-z]', '', 'g')) = v_nm and t->>'z' = e.zone;
      if n <> 1 then x := null; end if;
    end if;
  end if;
  if x is null then
    return jsonb_build_object('sid', e.nik, 'zone', case when e.zone ~ '^ZONA [1-5]$' then e.zone end);
  end if;
  return jsonb_build_object('sid', x->>'id', 'zone', x->>'z', 'k', x->>'k', 'br', upper(btrim(x->>'br')), 't', x->>'t');
end $$;

create or replace function public.sales_scope_() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare e employees; v_scope text; v_zone text;
begin
  e := pembaca_();
  if e.id is null then return null; end if;
  if e.role in ('manager','store_manager','hr') then v_scope := 'all';
  elsif e.department = 'Sales' then
    if e.role = 'staff' then v_scope := 'self';
    elsif coalesce(e.zone,'') ~ '^ZONA [1-5]$' then v_scope := 'zone'; v_zone := e.zone;
    elsif e.role = 'team_leader' and upper(btrim(coalesce(e.zone,''))) = 'PROJECT' then v_scope := 'project';
    elsif e.role = 'team_leader' then v_scope := 'all';
    else v_scope := 'self'; end if;
  else return null; end if;
  return jsonb_build_object('emp', e.id, 'name', e.name, 'role', e.role, 'role_label', role_label(e.role), 'zone', v_zone,
    'scope', v_scope, 'lock', e.role = 'staff', 'upload', can_upload_(e.role))
    || case when v_scope = 'self' then sales_saya_(e) else '{}'::jsonb end
    || case when tamu_() is null then '{}'::jsonb else '{"tamu": true, "emp": null, "role_label": "Tamu"}'::jsonb end;
end $$;

-- baris milik cakupan: diri sendiri dicocokkan lewat id salesperson, bukan nama
create or replace function public.sales_filter_(arr jsonb, s jsonb) returns jsonb language sql immutable set search_path to 'public' as $$
  select case when arr is null or jsonb_typeof(arr) <> 'array' or s->>'scope' = 'all' then arr
    else coalesce((select jsonb_agg(x) from jsonb_array_elements(arr) x
      where (s->>'scope' = 'zone' and x->>'z' = s->>'zone')
         or (s->>'scope' = 'self' and x->>'id' = s->>'sid')), '[]'::jsonb) end
$$;
create or replace function public.sales_tfilter_(arr jsonb, s jsonb) returns jsonb language sql immutable set search_path to 'public' as $$
  select case when arr is null or s->>'scope' = 'all' then arr
    when jsonb_typeof(arr) <> 'array' then '[]'::jsonb
    else coalesce((select jsonb_agg(x) from jsonb_array_elements(arr) x
      where (s->>'scope' = 'project' and not x ? 'z' and not x ? 'n') or (s->>'scope' = 'zone' and (not x ? 'z' or x->>'z' = s->>'zone'))
         or (s->>'scope' = 'self' and case when x ? 'n' then upper(regexp_replace(x->>'n', '[^A-Za-z]', '', 'g')) = upper(regexp_replace(s->>'name', '[^A-Za-z]', '', 'g'))
             else not x ? 'z' or x->>'z' = s->>'zone' end)), '[]'::jsonb) end
$$;

-- kategori untuk diri sendiri: baris kategorinya, dan satu baris k='*' berisi jumlah zonanya
create or replace function public.sales_cat_saya_(arr jsonb, s jsonb) returns jsonb language sql immutable set search_path to 'public' as $$
  with z as (select x from jsonb_array_elements(case when jsonb_typeof(arr) = 'array' then arr else '[]'::jsonb end) x where x->>'z' = s->>'zone' and s ? 'k'),
    f as materialized (select key, value, jsonb_typeof(value) t from z, jsonb_each(z.x)),
    n as (select key, to_jsonb(sum(case when t = 'number' then value::text::numeric end)) v from f where t = 'number' group by key
      union all
      select key, jsonb_agg(v order by i) from (select key, i, sum(q::numeric) v from f, jsonb_array_elements_text(case when t = 'array' then value else '[]'::jsonb end) with ordinality a(q, i) group by key, i) y group by key)
  select coalesce((select jsonb_agg(x) from z where x->>'k' = s->>'k'), '[]'::jsonb)
    || case when exists (select 1 from z) then jsonb_build_array((select jsonb_object_agg(key, v) from n) || jsonb_build_object('k', '*', 'z', s->>'zone')) else '[]'::jsonb end
$$;

-- [peringkat, jumlah orang] pencapaian di zonanya, tanpa nama dan angka rekan. arr = data harian (d, g) atau laporan (sp)
create or replace function public.sales_urut_(arr jsonb, s jsonb, p_bobot boolean default false) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with t as (select x->>'id' id, case when x ? 'd' then (select sum(v::numeric) from jsonb_array_elements_text(x->'d') v) / nullif((x->>'g')::numeric, 0)
        else coalesce((x->>'a2')::numeric, (x->>'a')::numeric, 0) / nullif(case when p_bobot then (x->>'bm')::numeric else coalesce((x->>'bmtd2')::numeric, (x->>'bmtd')::numeric) end, 0) end r
      from jsonb_array_elements(case when jsonb_typeof(arr) = 'array' then arr else '[]'::jsonb end) x
      where x->>'z' = s->>'zone' and not exists (select 1 from sales_resign q where q.id = x->>'id'))
  select jsonb_build_array((select count(*) + 1 from t where t.r > m.r), (select count(*) from t where t.r is not null)) from t m where m.id = s->>'sid' and m.r is not null limit 1
$$;

-- item milik salesperson: brand-nya, atau Private Brand di kategorinya
create or replace function public.item_saya_(s jsonb) returns text[] language sql stable security definer set search_path to 'public' as $$
  select coalesce(array_agg(m.no), '{}') from item_master m
   where case when s->>'t' = 'PB' then m.cat = s->>'k' and (m.ty = 1 or (m.ty = -1 and m.mb in (select mb from item_master where ty = 1)))
     else upper(btrim(m.mb)) = nullif(s->>'br', '') end
$$;
-- data Stok (sales_data 'stok') hanya item miliknya
create or replace function public.sales_stok_saya_(d jsonb, s jsonb) returns jsonb language sql immutable set search_path to 'public' as $$
  with b as (select (select i - 1 from jsonb_array_elements_text(d->'m') with ordinality t(v, i) where upper(btrim(v)) = nullif(s->>'br', '') limit 1)::int mi,
      (select i - 1 from jsonb_array_elements_text(d->'c') with ordinality t(v, i) where v = s->>'k' limit 1)::int ci)
  select jsonb_set(d, '{r}', coalesce((select jsonb_agg(x order by o) from b, jsonb_array_elements(d->'r') with ordinality t(x, o)
    where case when s->>'t' = 'PB' then (x->>0)::int = b.ci and ((x->>12)::int = 1 or ((x->>12)::int = -1 and d->'pb' @> (x->3)))
      else (x->>2)::int = b.mi or (x->>3)::int = b.mi end), '[]'::jsonb))
$$;
revoke all on function public.sales_saya_(employees), public.sales_cat_saya_(jsonb, jsonb), public.sales_urut_(jsonb, jsonb, boolean), public.item_saya_(jsonb), public.sales_stok_saya_(jsonb, jsonb) from public, anon, authenticated;

-- isi fungsi baca tetap, hanya bagian yang disebut diganti; berhenti bila fungsinya sudah berubah
do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('sales_get(text)', $a$'p', sales_aktif_(sales_filter_(q.data, s))) order by q.key)$a$,
      $b$'p', sales_aktif_(sales_filter_(q.data, s))) || case when s->>'scope' = 'self' then jsonb_build_object('urut', sales_urut_(q.data, s)) else '{}'::jsonb end order by q.key)$b$),
    ('sales_get(text)', $a$'cat', sales_filter_(r.data->'cat', s)$a$,
      $b$'cat', case when s->>'scope' = 'self' then sales_cat_saya_(r.data->'cat', s) else sales_filter_(r.data->'cat', s) end$b$),
    ('sales_get(text)', $a$sales_brand_ringkas_(sales_filter_(r.data->'brand', s),$a$,
      $b$sales_brand_ringkas_(case when s->>'scope' = 'self' then coalesce((select jsonb_agg(y) from jsonb_array_elements(r.data->'brand') y where s->>'t' <> 'PB' and upper(btrim(y->>'b')) = s->>'br'), '[]'::jsonb) else sales_filter_(r.data->'brand', s) end,$b$),
    ('sales_get(text)', $a$      || case when s->>'scope' = 'all' then jsonb_build_object('mk',$a$,
      $b$      || case when s->>'scope' = 'self' then jsonb_build_object('urut', sales_urut_(r.data->'sp', s, jsonb_typeof(r.meta->'w') = 'array' and jsonb_typeof(r.data->'s2') = 'object')) else '{}'::jsonb end
      || case when s->>'scope' = 'all' then jsonb_build_object('mk',$b$),
    ('sales_get(text)', $a$return (case when (s->>'upload')::boolean then r.data - 'mo' else r.data - 'sc' - 'mo' end) ||$a$,
      $b$return (case when (s->>'upload')::boolean then r.data - 'mo' when s->>'scope' = 'self' then sales_stok_saya_(r.data - 'sc' - 'mo', s) else r.data - 'sc' - 'mo' end) ||$b$),
    ('sales_get(text)', $a$    elsif s->>'scope' = 'project' then$a$,
      $b$    elsif s->>'scope' = 'self' then select coalesce(jsonb_agg(o), '[]'::jsonb) into v from jsonb_array_elements(r.data->'n') o where o->>'sid' = s->>'sid';
    elsif s->>'scope' = 'project' then$b$),

    -- salinan lama di HP (berisi satu zona) tidak boleh dianggap sama: penanda waktunya dibuat berbeda untuk salesperson
    ('struk_get(text,timestamptz)', $a$if p_at = b.updated_at then$a$,
      $b$if s->>'scope' = 'self' then b.updated_at := b.updated_at + interval '1 microsecond'; end if;
  if p_at = b.updated_at then$b$),
    -- penjualan brand miliknya oleh orang lain ikut, tanpa nama dan nomor nota
    ('struk_get(text,timestamptz)', $a$(select t.*, i.nm, i.cat, i.mb from struk_baris t join struk_item i on i.no = t.item where t.ym = p_ym and (z or t.sid = any(ids) or i.cat = any(kat)))$a$,
      $b$(select t.d, t.no, t.item, t.q, t.v, t.fl, t.jam, i.nm, i.cat, i.mb, case when s->>'scope' <> 'self' or t.sid = s->>'sid' then t.sid else 'lain' end sid, case when s->>'scope' <> 'self' or t.sid = s->>'sid' then t.np end np
      from struk_baris t join struk_item i on i.no = t.item where t.ym = p_ym and (z or t.sid = any(ids) or i.cat = any(kat)
        or (s->>'scope' = 'self' and (t.sid = s->>'sid' or case when s->>'t' = 'PB' then i.cat = s->>'k' and t.fl & 1 = 1 else upper(btrim(i.mb)) = nullif(s->>'br', '') end))))$b$),
    ('struk_get(text,timestamptz)', $a$jsonb_build_array(sid, b.sales->>sid)$a$, $b$jsonb_build_array(sid, case when sid = 'lain' then 'Salesperson lain' else b.sales->>sid end)$b$),

    ('pareto_get(text,text,text,text)', $a$sm text; info jsonb;$a$, $b$sm text; ks text[]; info jsonb;$b$),
    ('pareto_get(text,text,text,text)', $a$sl := s is not null and s->>'scope' <> 'project';$a$,
      $b$sl := s is not null and s->>'scope' <> 'project' and not (p_src = 'inv' and s->>'scope' = 'self');   -- salesperson: stok boleh, qty terjual item lain tidak$b$),
    ('pareto_get(text,text,text,text)', $a$    if s->>'scope' <> 'all' then$a$,
      $b$    if s->>'scope' = 'self' then
      if not s ? 'k' then raise exception 'Nama Anda belum ada di data target sales bulan ini. Hubungi Team Leader Anda.'; end if;
      ks := item_saya_(s); zk := coalesce(s->>'zone', '-'); z := null;
    elsif s->>'scope' <> 'all' then$b$),
    ('pareto_get(text,text,text,text)', $a$(z is null or item_zona_(m.cat) = z) and case$a$, $b$(z is null or item_zona_(m.cat) = z) and (ks is null or m.no = any(ks)) and case$b$),

    ('fokus_get()', $a$nilai boolean; d jsonb;$a$, $b$nilai boolean; d jsonb; ks text[];$b$),
    ('fokus_get()', $a$  nilai := role_level(e.role) >= 3;$a$, $b$  if s->>'scope' = 'self' then ks := item_saya_(s); end if;
  nilai := role_level(e.role) >= 3;$b$),
    ('fokus_get()', $a$(select coalesce(sum(value::int), 0) from jsonb_each_text(d->'tanpa') where z is null or key = z)$a$,
      $b$case when ks is null then (select coalesce(sum(value::int), 0) from jsonb_each_text(d->'tanpa') where z is null or key = z) end$b$),
    ('fokus_get()', $a$where z is null or x->>5 = z), '[]'$a$, $b$where (z is null or x->>5 = z) and (ks is null or x->>0 = any(ks))), '[]'$b$)
  ) v(f, lama, baru) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.lama, ''))) <> length(r.lama) then raise exception '% berubah, sesuaikan manual: %', r.f, r.lama; end if;
    execute replace(d, r.lama, r.baru);
  end loop;
end $do$;
