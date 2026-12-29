-- Simulasi Kasir: harga jual dari Report Net Sales Price, satu baris per kategori.
-- Hanya menambah tabel dan dua fungsi baru; tabel dan fungsi yang sudah dipakai tidak diubah.
create table public.harga_data (
  kat text primary key,
  meta jsonb not null default '{}'::jsonb,
  data jsonb not null,
  files text[] not null default '{}',
  updated_by uuid references public.employees(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.harga_data enable row level security;
revoke all on table public.harga_data from public, anon, authenticated;

-- p_punya = {kategori: at} yang sudah tersimpan di HP; isi kategori yang sama tidak dikirim ulang. Kunci "*bc" = daftar barcode.
create function public.harga_get(p_punya jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare e employees; l timestamptz;
begin
  e := pembaca_();
  if e.id is null then return jsonb_build_object('ok', false, 'msg', 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.'); end if;
  -- masa uji: hanya Team Leader ke atas, tanpa akun tamu. Saat go live untuk staff, hapus baris ini dan tanda atas/karyawan di links.js.
  if role_level(e.role) < 2 or tamu_() is not null then return jsonb_build_object('ok', false, 'msg', 'Simulasi Kasir masih tahap uji, sementara hanya untuk Team Leader ke atas.'); end if;
  select updated_at into l from inv_data where key = 'lokasi';
  return jsonb_build_object('ok', true, 'upload', can_upload_(e.role),
    'kat', coalesce((select jsonb_object_agg(h.kat, jsonb_build_object('at', h.updated_at, 'meta', h.meta, 'files', h.files,
      'by', (select name from employees where id = h.updated_by))) from harga_data h), '{}'::jsonb),
    'isi', coalesce((select jsonb_object_agg(h.kat, h.data) from harga_data h where to_jsonb(h.updated_at) is distinct from p_punya->h.kat), '{}'::jsonb),
    'bcat', l,
    -- barcode dari Report Stock Warehouse By Location (menu Inventory)
    'bc', case when l is not null and to_jsonb(l) is distinct from p_punya->'*bc' then
      (select jsonb_object_agg(x->>0, x->>4) from inv_data i, jsonb_array_elements(i.data->'r') x where i.key = 'lokasi' and coalesce(x->>4, '') <> '') end);
end $function$;

create function public.harga_upload(p_kat text, p_meta jsonb, p_data jsonb, p_files text[]) returns jsonb
language plpgsql security definer set search_path to 'public' set statement_timeout to '50s' as $function$
declare e employees; lama date; d date;
begin
  select * into e from employees where user_id = auth.uid() and active;
  if e.id is null or not can_upload_(e.role) then raise exception 'Update data hanya untuk Team Leader, Manager dan Store Manager'; end if;
  if coalesce(p_kat, '') !~ '^[A-Z][A-Z0-9 &/-]{2,60}$' then raise exception 'Kategori tidak dikenal'; end if;
  if jsonb_typeof(p_data->'r') is distinct from 'array' or jsonb_array_length(p_data->'r') = 0 then raise exception 'Data kosong'; end if;
  d := (p_meta->>'d')::date;
  if d is null then raise exception 'Tanggal laporan tidak ada'; end if;
  select (meta->>'d')::date into lama from harga_data where kat = p_kat;
  if d < lama then raise exception 'Harga % yang tersimpan lebih baru (%)', p_kat, to_char(lama, 'DD-MM-YYYY'); end if;
  insert into harga_data (kat, meta, data, files, updated_by, updated_at)
    values (p_kat, p_meta, p_data, coalesce(p_files, '{}'), e.id, now())
    on conflict (kat) do update set meta = excluded.meta, data = excluded.data, files = excluded.files, updated_by = excluded.updated_by, updated_at = now();
  perform audit('Update harga simulasi kasir', jsonb_build_object('kategori', p_kat, 'file', to_jsonb(p_files)));
  return jsonb_build_object('ok', true, 'kat', p_kat);
end $function$;

revoke all on function public.harga_get(jsonb), public.harga_upload(text, jsonb, jsonb, text[]) from public, anon;
grant execute on function public.harga_get(jsonb), public.harga_upload(text, jsonb, jsonb, text[]) to authenticated;
