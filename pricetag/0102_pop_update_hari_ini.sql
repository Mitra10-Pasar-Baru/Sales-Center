-- Daftar POP hanya memuat promo yang update hari itu dan ada stoknya. Diminta 30 Des 2026.
-- Sebab: file promosi 29 Des hanya berisi 1.054 promo, file 30 Des 43.297, sehingga promo lama terhitung baru (5.258 item).

/* Pasang = promo baru atau harganya berubah dibanding file sebelumnya yang lengkap. Tanpa pembanding lengkap: hanya promo yang mulai 2 hari terakhir.
   Copot = item di file sebelumnya yang sekarang tidak ada promonya; bila file ini hanya sebagian, hanya yang promonya memang sudah berakhir. */
create or replace function public.phj_unggah_promo(p_tgl date, p_keys text[], p_rows jsonb, p_files text[]) returns jsonb
language plpgsql security definer set search_path to 'public' set statement_timeout to '50s' as $$
declare a jsonb := phj_masuk_(); l phj_promo; np int; nc int; utuh boolean; sebagian boolean;
begin
  perform phj_tgl_(p_tgl);
  if coalesce(cardinality(p_keys), 0) = 0 or cardinality(p_keys) > 100000 or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Isi file promosi tidak dikenali'; end if;
  perform pg_advisory_xact_lock(hashtext('phj_promo'));
  perform pg_advisory_xact_lock(hashtext('phj_pop' || p_tgl));
  -- pembanding: file terakhir yang isinya minimal separuh file ini. Kalau tidak ada, file terakhir hanya dipakai untuk mencari copot.
  select * into l from phj_promo where tgl < p_tgl order by (cardinality(keys) * 2 >= cardinality(p_keys)) desc, tgl desc limit 1;
  utuh := l.tgl is not null and cardinality(l.keys) * 2 >= cardinality(p_keys);
  sebagian := l.tgl is not null and cardinality(p_keys) * 2 < cardinality(l.keys);
  insert into phj_hari (jenis, tgl, files, oleh, at) values ('pop', p_tgl, coalesce(p_files, '{}'), (a->>'emp')::uuid, clock_timestamp())
    on conflict (jenis, tgl) do update set files = excluded.files, oleh = excluded.oleh, at = excluded.at, stok_h = null, arsip_at = null, arsip_url = null;
  delete from phj_item where jenis = 'pop' and tgl = p_tgl;
  with b as materialized (select x from jsonb_array_elements(p_rows) x), lk as materialized (select unnest(l.keys) k)
  insert into phj_item (jenis, tgl, kode, kat, nama, mb, lama, disc, baru, mulai, akhir, promo, uom, stok, tugas)
    select distinct on (x->>0) 'pop', p_tgl, x->>0, coalesce(x->>1, ''), left(coalesce(x->>2, ''), 200), coalesce(x->>3, ''), coalesce((x->>4)::numeric, 0), coalesce(x->>5, ''), coalesce((x->>6)::numeric, 0),
      coalesce(x->>7, ''), coalesce(x->>8, ''), coalesce(x->>9, ''), left(coalesce(x->>10, ''), 200), (x->>11)::numeric, 'pasang'
    from b where x->>0 ~ '^[0-9A-Za-z.-]{4,20}$' and case when utuh then x->>12 not in (select k from lk) else x->>7 between (p_tgl - 2)::text and p_tgl::text end
    order by x->>0;
  get diagnostics np = row_count;
  with kini as materialized (select distinct split_part(k, '|', 1) kode from unnest(p_keys) k)
  insert into phj_item (jenis, tgl, kode, kat, nama, mb, lama, disc, baru, mulai, akhir, promo, uom, stok, tugas)
    select distinct on (x->>0) 'pop', p_tgl, x->>0, coalesce(x->>1, ''), left(coalesce(x->>2, ''), 200), coalesce(x->>3, ''), coalesce((x->>4)::numeric, 0), coalesce(x->>5, ''), coalesce((x->>6)::numeric, 0),
      coalesce(x->>7, ''), coalesce(x->>8, ''), coalesce(x->>9, ''), left(coalesce(x->>10, ''), 200), (x->>11)::numeric, 'copot'
    from jsonb_array_elements(coalesce(l.rows, '[]'::jsonb)) x where x->>0 ~ '^[0-9A-Za-z.-]{4,20}$' and x->>0 not in (select kode from kini)
      and (not sebagian or (x->>8 <> '' and x->>8 < p_tgl::text))
    order by x->>0 on conflict do nothing;
  get diagnostics nc = row_count;
  insert into phj_promo (tgl, keys, rows) values (p_tgl, p_keys, p_rows) on conflict (tgl) do update set keys = excluded.keys, rows = excluded.rows, at = now();
  delete from phj_promo where tgl not in (select tgl from phj_promo order by tgl desc limit 3);
  update phj_hari set n = np + nc, meta = jsonb_build_object('total', cardinality(p_keys), 'pasang', np, 'copot', nc, 'banding', case when utuh then l.tgl end) where jenis = 'pop' and tgl = p_tgl;
  perform phj_isi_stok_('pop', p_tgl);
  perform phj_rapikan_();
  perform audit('Upload promosi POP', jsonb_build_object('tanggal', p_tgl, 'pasang', np, 'copot', nc, 'file', to_jsonb(p_files)));
  return jsonb_build_object('tgl', p_tgl, 'n', np + nc, 'pasang', np, 'copot', nc, 'banding', case when utuh then l.tgl end);
end $$;

-- item tanpa stok menurut data stok hari itu tidak perlu dicek; sekarang juga untuk POP pasang (copot tetap dikerjakan)
create or replace function public.phj_nol_(i phj_item) returns boolean language sql immutable set search_path to 'public' as $$ select i.tugas <> 'copot' and i.q is not null and i.q <= 0 $$;

-- Rapikan daftar 30 Des yang terlanjur besar: promo lama dibuang, item yang sudah dicek petugas tetap ada. Sampel SM dibuat ulang dari halaman.
delete from phj_item i where i.jenis = 'pop' and i.tgl = '2026-12-30' and i.mulai < '2026-12-28'
  and exists (select 1 from phj_hari h where h.jenis = 'pop' and h.tgl = i.tgl and h.meta->>'banding' = '2026-12-29')
  and not exists (select 1 from phj_cek c where c.jenis = i.jenis and c.tgl = i.tgl and c.kode = i.kode);
update phj_hari h set n = x.n, meta = h.meta || jsonb_build_object('pasang', x.n, 'banding', null), at = clock_timestamp()
  from (select count(*)::int n from phj_item where jenis = 'pop' and tgl = '2026-12-30') x
  where h.jenis = 'pop' and h.tgl = '2026-12-30' and h.meta->>'banding' = '2026-12-29';
delete from phj_sampel s where s.jenis = 'pop' and s.peran = 'SM' and s.tgl = '2026-12-28' and s.dates = '{2026-12-30}'
  and not exists (select 1 from phj_cek c where c.jenis = 'pop' and c.peran = 'SM' and c.tgl = '2026-12-30');
