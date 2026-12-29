-- Simulasi Kasir: 12 kategori sekaligus (7 MB) melewati batas waktu 8 detik. harga_get kini hanya mengirim daftar kategori,
-- isinya diambil satu per satu lewat harga_isi. Akses tetap hanya Team Leader ke atas, tanpa akun tamu (harga_boleh_).
create function public.harga_boleh_() returns text
language plpgsql stable security definer set search_path to 'public' as $function$
declare e employees := pembaca_();
begin
  if e.id is null then return 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.'; end if;
  -- masa uji: saat go live untuk staff, hapus baris ini dan tanda atas/karyawan di links.js.
  if role_level(e.role) < 2 or tamu_() is not null then return 'Simulasi Kasir masih tahap uji, sementara hanya untuk Team Leader ke atas.'; end if;
  return null;
end $function$;

create or replace function public.harga_get(p_punya jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare m text := harga_boleh_();
begin
  if m is not null then return jsonb_build_object('ok', false, 'msg', m); end if;
  return jsonb_build_object('ok', true, 'upload', can_upload_((pembaca_()).role),
    'kat', coalesce((select jsonb_object_agg(h.kat, jsonb_build_object('at', h.updated_at, 'meta', h.meta, 'files', h.files,
      'by', (select name from employees where id = h.updated_by))) from harga_data h), '{}'::jsonb),
    'bcat', (select updated_at from inv_data where key = 'lokasi'));
end $function$;

-- isi satu kategori; p_kat = '*bc' untuk daftar barcode dari Report Stock Warehouse By Location (menu Inventory)
create function public.harga_isi(p_kat text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare m text := harga_boleh_();
begin
  if m is not null then raise exception '%', m; end if;
  if p_kat = '*bc' then
    return (select jsonb_build_object('at', i.updated_at, 'd', (select jsonb_object_agg(x->>0, x->>4) from jsonb_array_elements(i.data->'r') x where coalesce(x->>4, '') <> ''))
      from inv_data i where i.key = 'lokasi');
  end if;
  return (select jsonb_build_object('at', updated_at, 'd', data) from harga_data where kat = p_kat);
end $function$;

revoke all on function public.harga_boleh_(), public.harga_isi(text) from public, anon, authenticated;
grant execute on function public.harga_isi(text) to authenticated;
