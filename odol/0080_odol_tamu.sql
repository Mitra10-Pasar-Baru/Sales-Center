-- Migrasi 0080_odol_tamu: akun tamu (guest) pemantau ODOL
-- Tamu melihat daftar, peta, foto dan rekap seperti Team Leader, tetapi tidak bisa mengirim, menugaskan atau mengubah apa pun.
-- Tamu sengaja TIDAK ada di tabel employees: tidak ikut absensi dan rekap, dan semua menu lain yang memeriksa karyawan menolaknya.

create table public.odol_tamu (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nama text not null check (length(btrim(nama)) between 2 and 80),
  aktif boolean not null default true,                  -- false = akses langsung tertutup
  created_at timestamptz not null default now()
);
alter table public.odol_tamu enable row level security;
revoke all on public.odol_tamu from anon, authenticated;     -- hanya lewat fungsi di bawah

create function public.odol_tamu_() returns text language sql stable security definer set search_path to 'public' as $$
  select nama from odol_tamu where user_id = auth.uid() and aktif
$$;
-- boleh melihat: Team Leader ke atas atau tamu. Mengubah tetap odol_wajib_tl_ (odol_ubah, odol_tim).
create function public.odol_lihat() returns boolean language sql stable security definer set search_path to 'public' as $$
  select odol_tl() or odol_tamu_() is not null
$$;
create function public.odol_wajib_lihat_() returns void language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not odol_lihat() then raise exception 'Daftar lokasi dan rekap ODOL hanya untuk Team Leader ke atas'; end if;
end $$;

create or replace function public.odol_akses() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare s jsonb := odol_scope_();
begin
  if s is null then
    if odol_tamu_() is not null then
      return jsonb_build_object('ok', true, 'tamu', true, 'tl', false, 'emp', null, 'name', odol_tamu_(), 'zone', 'TAMU', 'role_label', 'Tamu',
        'today', local_today(), 'hari_ini', 0, 'kiriman', '[]'::jsonb);
    end if;
    return jsonb_build_object('ok', false, 'login', my_emp_id() is null, 'msg', case when my_emp_id() is null
      then 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.' else 'Menu ODOL hanya untuk tim sales, Team Leader Sales, Manager, Store Manager dan HR.' end);
  end if;
  return s || jsonb_build_object('ok', true, 'today', local_today(),
    'hari_ini', (select count(*) from odol_lokasi where emp_id = (s->>'emp')::uuid and (taken_at at time zone 'Asia/Jakarta')::date = local_today()),
    'kiriman', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'jenis', o.jenis, 'area', o.area, 'at', o.taken_at, 'status', o.status) order by o.taken_at desc)
      from (select * from odol_lokasi where emp_id = (s->>'emp')::uuid order by taken_at desc limit 10) o), '[]'::jsonb));
end $$;

-- daftar dan rekap: isi fungsi tetap, hanya pemeriksaannya diganti
do $$
declare f text; d text;
begin
  foreach f in array array['public.odol_daftar(date,date)', 'public.odol_rekap(date)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('perform odol_wajib_tl_();' in d) = 0 then raise exception '% berubah: sesuaikan manual', f; end if;
    execute replace(d, 'perform odol_wajib_tl_();', 'perform odol_wajib_lihat_();');
  end loop;
end $$;

revoke all on function public.odol_tamu_(), public.odol_lihat(), public.odol_wajib_lihat_() from public, anon, authenticated;
grant execute on function public.odol_lihat() to authenticated;

alter policy odol_baca on storage.objects using (bucket_id = 'odol' and ((storage.foldername(name))[1] = public.odol_emp() or public.odol_lihat()));

-- Akun dibuat terpisah (kata sandi tidak boleh ada di repo ini):
--   1. daftarkan email <nama>@tamu.mitra10pb.app di Supabase Auth
--   2. insert into odol_tamu (user_id, nama) select id, 'Tamu ODOL' from auth.users where email = '<nama>@tamu.mitra10pb.app';
-- Menutup akses: update odol_tamu set aktif = false where user_id = ...;
