-- Progres per Team Leader di tab Rekap: phj_get ikut mengirim nama dan zona Team Leader Sales yang aktif. Diminta 30 Des 2026.
-- Hanya menambah kunci 'tl'; isi lain fungsi sama dengan 0100_price_tag.sql.
create or replace function public.phj_get(p_jenis text, p_tgl date default null, p_h text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare a jsonb := phj_saya(); d date; w date; h phj_hari; sm phj_sampel; md phj_sampel; v text; s jsonb;
begin
  if not (a->>'ok')::boolean then return a; end if;
  if p_jenis not in ('phj', 'pop') then raise exception 'Jenis laporan tidak dikenal'; end if;
  select max(tgl) into d from phj_hari where jenis = p_jenis and (p_tgl is null or tgl = p_tgl);
  if d is null then select max(tgl) into d from phj_hari where jenis = p_jenis; end if;
  s := jsonb_build_object('ok', true, 'saya', a - 'ok', 'jenis', p_jenis, 'hari', local_today(), 'tgl', d,
    'set', (select to_jsonb(x) - 'id' from phj_set x),
    -- Team Leader Sales yang aktif dan zonanya, untuk progres per TL di tab Rekap
    'tl', coalesce((select jsonb_agg(jsonb_build_array(e.name, right(e.zone, 1)::int) order by e.zone, e.name) from employees e
      where e.role = 'team_leader' and e.department = 'Sales' and e.active and e.zone ~ '^ZONA [1-5]$'), '[]'::jsonb),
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
