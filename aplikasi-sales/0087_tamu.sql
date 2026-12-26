-- Migrasi 0087_tamu: akun tamu (guest) Sales Center, membaca semua laporan tanpa bisa mengubah apa pun
-- Tamu membaca seperti HR (HR memang tidak bisa upload), tetapi TIDAK ada di tabel employees:
-- tidak ikut absensi, dan semua fungsi pengajuan dan persetujuan menolaknya. Dari absensi, tamu hanya membaca
-- rekap bulanan per karyawan (report_month) tanpa NIK; jam scan, foto dan jadwal harian tetap tertutup.
-- Akun tamu ODOL (odol_tamu) tetap hanya untuk menu ODOL.

create table public.tamu (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nama text not null check (length(btrim(nama)) between 2 and 80),
  aktif boolean not null default true,                  -- false = akses langsung tertutup
  created_at timestamptz not null default now()
);
alter table public.tamu enable row level security;
revoke all on public.tamu from anon, authenticated;          -- hanya lewat fungsi di bawah

-- nama tamu yang sedang masuk; kosong untuk karyawan dan akun lain
create function public.tamu_() returns text language sql stable security definer set search_path to 'public' as $$
  select nama from tamu where user_id = auth.uid() and aktif and not exists (select 1 from employees where user_id = auth.uid())
$$;
-- pembaca laporan: karyawan aktif, atau tamu yang disamakan dengan HR. HANYA untuk fungsi yang membaca.
create function public.pembaca_() returns employees language plpgsql stable security definer set search_path to 'public' as $$
declare e employees;
begin
  select * into e from employees where user_id = auth.uid() and active;
  if e.id is null and tamu_() is not null then
    e.id := auth.uid(); e.name := tamu_(); e.role := 'hr'; e.active := true;
  end if;
  return e;
end $$;
revoke all on function public.tamu_(), public.pembaca_() from public, anon, authenticated;

-- isi fungsi tetap, hanya bagian yang disebut diganti; berhenti bila fungsinya sudah berubah
do $$
declare r record; d text;
begin
  for r in select * from (values
    ('sales_scope_()', 'select * into e from employees where user_id = auth.uid() and active;', 'e := pembaca_();'),
    ('sales_scope_()', '''upload'', can_upload_(e.role));', '''upload'', can_upload_(e.role)) || case when tamu_() is null then ''{}''::jsonb else ''{"tamu": true, "emp": null, "role_label": "Tamu"}''::jsonb end;'),
    ('inv_access()', 'select * into e from employees where user_id = auth.uid() and active;', 'e := pembaca_();'),
    ('aksi_get(text)', 'select * into e from employees where user_id = auth.uid() and active;', 'e := pembaca_();'),
    ('fokus_get()', 'select * into e from employees where user_id = auth.uid() and active;', 'e := pembaca_();'),
    ('pareto_get(text,text,text,text)', 'select * into e from employees where user_id = auth.uid() and active;', 'e := pembaca_();'),
    ('status_get()', 'select * into e from employees where user_id = auth.uid() and active;', 'e := pembaca_();'),
    ('sales_fu_mark(text,boolean)', 'if s is null then raise exception ''Tidak punya akses ke data Sales Center''; end if;',
      'if s is null then raise exception ''Tidak punya akses ke data Sales Center''; end if;
  if s ? ''tamu'' then raise exception ''Akun tamu hanya bisa melihat''; end if;')
    ,('sales_get(text)', 'if s->>''scope'' = ''all'' then v := r.data->''n'';',
      'if s ? ''tamu'' then select coalesce(jsonb_agg(o - ''ph''), ''[]''::jsonb) into v from jsonb_array_elements(r.data->''n'') o;   -- tamu tidak menerima nomor telepon pelanggan
    elsif s->>''scope'' = ''all'' then v := r.data->''n'';')
    ,('report_month(date)', 'e.id in (select visible_emp_ids()) and e.active',
      '(e.id in (select visible_emp_ids()) or (tamu_() is not null and not e.lp_pintu and coalesce(e.department, '''') <> ''TEST'')) and e.active')
    ,('report_month(date)', 'select e.id, e.nik, e.name', 'select e.id, case when tamu_() is null then e.nik end, e.name')
  ) v(f, lama, baru) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.lama, ''))) <> length(r.lama) then raise exception '% berubah: sesuaikan manual', r.f; end if;
    execute replace(d, r.lama, r.baru);
  end loop;
end $$;

-- ODOL: tamu Sales Center melihat seperti tamu ODOL. Materi Upgrade Skill: tamu boleh melihat.
create or replace function public.odol_tamu_() returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select nama from odol_tamu where user_id = auth.uid() and aktif), tamu_())
$$;
create or replace function public.skill_lihat() returns boolean language sql stable security definer set search_path to 'public' as $$
  select my_emp_id() is not null or tamu_() is not null
$$;

-- Akun dibuat terpisah (kata sandi tidak boleh ada di repo ini):
--   1. daftarkan email <nama>@tamu.mitra10pb.app di Supabase Auth
--   2. insert into tamu (user_id, nama) select id, 'Tamu' from auth.users where email = '<nama>@tamu.mitra10pb.app';
-- Menutup akses: update tamu set aktif = false where user_id = ...;
