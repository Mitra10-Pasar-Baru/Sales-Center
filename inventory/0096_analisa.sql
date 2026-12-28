-- Analisa dan unduh data INVENTORY untuk Team Leader ke atas (disetujui 28 Des 2026).
-- inv_access: atas = Team Leader ke atas dan HR (akun tamu tidak), zona = nomor zona Team Leader (awal filter saja, zona lain boleh dibuka).
-- inv_get('jual'): kelas penjualan dan qty 3 bulan, stok per tanggal, dan barang jalan item replenishment. Kosong untuk staff dan tamu, rupiah hanya bila p_nilai.
create or replace function public.inv_jual_(p_nilai boolean) returns jsonb language sql stable security definer set search_path to 'public' set enable_nestloop to 'off' as $$
  with b as (select item_bulan3_() m),
    s as (select (meta->>'d')::date d, data from inv_data where key = 'stok'),
    t as (select ym, row_number() over (order by ym) i from item_bulan, b where src = 'stok' and left(ym, 7) = any(b.m) and ym < (select to_char(d, 'YYYY-MM-DD') from s)),
    ada as (select x->>3 no from s, jsonb_array_elements(s.data->'r') x),
    j as (select k.no, sum(k.v) v, sum(k.q) q from item_jual k join item_master m on m.no = k.no, b where k.ym = any(b.m) and item_zona_(m.cat) is not null group by k.no),
    w as (select j.*, sum(greatest(v, 0)) over () tp, sum(greatest(v, 0)) over (order by v desc, no rows unbounded preceding) cp from j),
    c as (select no, v, q, case when v <= 0 then '-' when cp - v < tp * .8 then 'A' when cp - v < tp * .95 then 'B' else 'C' end k from w),
    h as (select no, jsonb_object_agg(ym, q) o from item_stok where ym in (select ym from t) group by no),
    g as (select coalesce(c.no, h.no) no, c.k, c.v, c.q, h.o from c full join h on h.no = c.no),
    l as (select coalesce(jsonb_agg(ym order by i), '[]'::jsonb) a, array_agg(ym order by i) y from t),
    -- item tanpa penjualan yang sudah tidak ada di file stok tidak dikirim
    r as (select jsonb_agg(jsonb_build_array(g.no, coalesce(g.k, '-'), coalesce(round(g.q, 2), 0))
        || coalesce((select jsonb_agg(coalesce((g.o->>y)::numeric, 0) order by i) from unnest(l.y) with ordinality u(y, i)), '[]'::jsonb)
        || to_jsonb(case when p_nilai then coalesce(round(g.v), 0) else 0 end)
        || case when a.no is null then jsonb_build_array(m.nm, coalesce(nullif(m.mb, ''), ''), m.cat, m.u) else '[]'::jsonb end) x
      from g cross join l left join ada a on a.no = g.no left join item_master m on m.no = g.no where a.no is not null or g.k is not null),
    p as (select jsonb_object_agg(x->>3, jsonb_build_array(x->11, (x->>12)::numeric + (x->>13)::numeric, x->2)) o from inv_data, jsonb_array_elements(data->'r') x where key = 'replen')
  select jsonb_build_object('f', (select min(f) from item_bulan, b where src = 'jual' and ym = any(b.m)), 'l', (select max(l) from item_bulan, b where src = 'jual' and ym = any(b.m)),
      'tgl', l.a, 'r', coalesce(r.x, '[]'::jsonb), 'p', coalesce(p.o, '{}'::jsonb),
      'vd', coalesce((select jsonb_agg(v->0 order by i) from inv_data, jsonb_array_elements(data->'vd') with ordinality e(v, i) where key = 'replen'), '[]'::jsonb))
    || case when p_nilai then jsonb_build_object('nilai', coalesce((select jsonb_object_agg(ym, o) from (select ym, jsonb_object_agg(cat, v) o from
        (select k.ym, coalesce(m.cat, '') cat, round(sum(k.v)) v from item_stok k left join item_master m on m.no = k.no where k.ym in (select ym from t) group by 1, 2) y group by ym) z), '{}'::jsonb)) else '{}'::jsonb end
  from l, r, p
$$;
revoke all on function public.inv_jual_(boolean) from public, anon, authenticated;

do $m$
declare s text; b text;
begin
  s := pg_get_functiondef('public.inv_at_(text,timestamp with time zone)'::regprocedure);
  b := replace(s, $a$else p_at end$a$, $a$when p_key = 'jual' then greatest((select max(updated_at) from item_bulan), (select max(updated_at) from inv_data where key in ('stok', 'replen'))) else p_at end$a$);
  if b = s then raise exception 'inv_at_ tidak cocok'; end if; execute b;

  s := pg_get_functiondef('public.inv_access()'::regprocedure);
  b := replace(s, $a$'upload', can_upload_(e.role),$a$, $a$'upload', can_upload_(e.role), 'atas', role_level(e.role) >= 2 and tamu_() is null,
    'zona', case when e.role = 'team_leader' then coalesce(substring(e.zone from '^ZONA ([1-5])$'), '') else '' end,$a$);
  b := replace(b, $a$from inv_data d), '{}'::jsonb));$a$, $a$from inv_data d), '{}'::jsonb)
      || case when role_level(e.role) >= 2 and tamu_() is null and exists (select 1 from item_bulan where src = 'jual') and exists (select 1 from inv_data where key = 'stok')
        then jsonb_build_object('jual', jsonb_build_object('meta', '{}'::jsonb, 'files', '[]'::jsonb, 'at', inv_at_('jual', null))) else '{}'::jsonb end);$a$);
  if b not like '%''atas''%' or b not like '%inv_at_(''jual''%' then raise exception 'inv_access tidak cocok'; end if; execute b;

  s := pg_get_functiondef('public.inv_get(text)'::regprocedure);
  b := replace(s, $a$  select * into r from inv_data where key = p_key;$a$, $a$  if p_key = 'jual' then
    if not (a->>'atas')::boolean then return null; end if;
    return inv_jual_((a->>'nilai')::boolean) || jsonb_build_object('at', inv_at_('jual', null));
  end if;
  select * into r from inv_data where key = p_key;$a$);
  if b = s then raise exception 'inv_get tidak cocok'; end if; execute b;
end $m$;
