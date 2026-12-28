-- Notifikasi sales tanpa penjualan (disetujui 28 Des 2026).
-- 30 menit sebelum jam pulang tiap shift, Team Leader (zonanya) dan semua Manager menerima satu notifikasi berisi
-- sales yang hari itu belum ada penjualan. Penjualan dibaca dari rincian struk Salper MTD yang diunggah manual;
-- bila data hari itu belum ada atau lebih lama dari 2 jam, yang dikirim pengingat unggah dan daftarnya menyusul setelah data masuk.
-- Saklar: insert into settings(key, value) values ('nol_jual_on', '0') mematikan notifikasi.

create table public.nol_jual_kirim (
  work_date date not null,
  t_end timestamptz not null,
  jenis text not null check (jenis in ('ingat', 'daftar')),
  recipient uuid not null references public.employees(id) on delete cascade,
  n int not null,
  at timestamptz not null default now(),
  primary key (work_date, t_end, jenis, recipient)
);
alter table public.nol_jual_kirim enable row level security;
revoke all on public.nol_jual_kirim from anon, authenticated;

-- Hari kerja yang sedang berjalan: sampai pukul 03.00 masih dihitung hari sebelumnya (malam LNS).
create function public.nol_jual_hari_(p_now timestamptz) returns date language sql immutable set search_path to 'public' as $$
  select ((p_now - interval '3 hours') at time zone 'Asia/Jakarta')::date
$$;

-- Staff sales yang terjadwal kerja dan sudah scan masuk pada tanggal itu.
create function public.nol_jual_staf_(p_date date) returns table(emp_id uuid, name text, zone text, shift_name text, t_end timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select e.id, e.name, coalesce(nullif(btrim(e.zone), ''), 'MOBILE'), w.shift_name, w.t_end
    from attendance a join employees e on e.id = a.employee_id and e.active and e.role = 'staff' and e.department = 'Sales'
    cross join lateral shift_window(e.id, p_date) w
   where a.work_date = p_date and a.check_in is not null and w.is_work and w.t_end is not null
$$;

-- Struk terakhir hari itu yang sudah ada di server (kosong bila data hari itu belum diunggah).
create function public.nol_jual_sampai_(p_date date) returns timestamptz language sql stable security definer set search_path to 'public' as $$
  select at_local(p_date, max(b.jam)::time) from struk_baris b
   where b.ym = to_char(p_date, 'YYYY-MM') and b.d = extract(day from p_date)::int and b.jam ~ '^([01]\d|2[0-3]):[0-5]\d'
$$;

-- Team Leader penerima: TL Sales di zona yang sama; bila tidak ada (mis. MOBILE), atasan langsungnya.
create function public.nol_jual_tl_(p_emp uuid) returns setof uuid language sql stable security definer set search_path to 'public' as $$
  with e as (select * from employees where id = p_emp),
  tl as (select t.id from employees t, e where t.active and t.role = 'team_leader' and t.department = 'Sales' and t.zone = e.zone)
  select id from tl
  union all
  select s.id from e join employees s on s.id = e.supervisor_id and s.active and s.role = 'team_leader' where not exists (select 1 from tl)
$$;

-- Sales yang masuk pada tanggal itu tanpa struk penjualan. terhubung = false: belum pernah tercatat menjual, kodenya mungkin belum cocok.
create function public.nol_jual_(p_date date, p_end timestamptz default null)
returns table(emp_id uuid, name text, zone text, shift_name text, t_end timestamptz, sid text, terhubung boolean)
language sql stable security definer set search_path to 'public' as $$
  with s as materialized (select t.*, sales_saya_(e)->>'sid' sid from nol_jual_staf_(p_date) t join employees e on e.id = t.emp_id
                           where p_end is null or t.t_end = p_end),
  hari as materialized (select distinct b.sid from struk_baris b where b.ym = to_char(p_date, 'YYYY-MM') and b.d = extract(day from p_date)::int and b.v > 0),
  pernah as materialized (select distinct b.sid from struk_baris b where b.v > 0)
  select s.emp_id, s.name, s.zone, s.shift_name, s.t_end, s.sid, exists (select 1 from pernah p where p.sid = s.sid)
    from s where not exists (select 1 from hari h where h.sid = s.sid)
$$;

create function public.nol_jual_check(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_day date := nol_jual_hari_(p_now); v_sampai timestamptz; g record; r record; n int := 0; v_jam text; v_zona text;
begin
  if setting_int('nol_jual_on', 1) <> 1 then return 0; end if;
  v_sampai := nol_jual_sampai_(v_day);
  for g in select s.t_end, string_agg(distinct s.shift_name, ', ') sh from nol_jual_staf_(v_day) s
            where p_now >= s.t_end - interval '30 minutes' and p_now < s.t_end + interval '2 hours' group by 1 order by 1
  loop
    v_jam := case when (g.t_end at time zone 'Asia/Jakarta')::date > v_day then '24.00' else to_char(g.t_end at time zone 'Asia/Jakarta', 'HH24.MI') end;
    if v_sampai >= g.t_end - interval '150 minutes' then
      for r in
        with x as materialized (select * from nol_jual_(v_day, g.t_end) where terhubung),
        k as (select t.rc, x.*, false mgr from x cross join lateral nol_jual_tl_(x.emp_id) t(rc)
              union all select m.id, x.*, true from x join employees m on m.active and m.role = 'manager')
        select rc, mgr, count(*)::int c, array_agg(initcap(name) order by name) nm, count(distinct zone) nz, min(zone) z,
               (select string_agg(initcap(y.zone) || ': ' || y.c, ', ' order by y.zone) from (select zone, count(*) c from x group by 1) y) per
          from k group by rc, mgr
      loop
        insert into nol_jual_kirim(work_date, t_end, jenis, recipient, n) values (v_day, g.t_end, 'daftar', r.rc, r.c) on conflict do nothing;
        if found then
          v_zona := case when not r.mgr and r.nz = 1 and r.z ~ '^ZONA' then initcap(r.z) || ' ' else '' end;
          perform push_enqueue(r.rc, 'nol_jual', r.c || ' sales ' || v_zona || 'belum ada penjualan',
            'Shift ' || g.sh || ', pulang ' || v_jam || '. ' || case when r.mgr then r.per else names_short_(r.nm) end
              || '. Data sampai ' || to_char(v_sampai at time zone 'Asia/Jakarta', 'HH24.MI') || '.',
            '#/sales-center/belum-ada-penjualan');
          n := n + 1;
        end if;
      end loop;
    elsif p_now < g.t_end then
      for r in
        with s as (select emp_id from nol_jual_staf_(v_day) where t_end = g.t_end)
        select q.rc, count(*)::int c from (select t.rc from s cross join lateral nol_jual_tl_(s.emp_id) t(rc)
          union all select m.id from s join employees m on m.active and m.role = 'manager') q group by 1
      loop
        insert into nol_jual_kirim(work_date, t_end, jenis, recipient, n) values (v_day, g.t_end, 'ingat', r.rc, r.c) on conflict do nothing;
        if found then
          perform push_enqueue(r.rc, 'nol_jual', 'Penjualan hari ini belum bisa dicek',
            case when v_sampai is null then 'Data hari ini belum ada.' else 'Data baru sampai pukul ' || to_char(v_sampai at time zone 'Asia/Jakarta', 'HH24.MI') || '.' end
              || ' Unggah Salper MTD supaya daftar sales tanpa penjualan (shift ' || g.sh || ', pulang ' || v_jam || ') bisa dikirim.',
            '#/sales-center/belum-ada-penjualan');
          n := n + 1;
        end if;
      end loop;
    end if;
  end loop;
  delete from nol_jual_kirim where work_date < v_day - 30;
  return n;
end $$;

-- Isi halaman "Belum Ada Penjualan": Team Leader Sales melihat timnya, Manager, Store Manager dan HR melihat semua zona.
create function public.nol_jual_get() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare e employees; v_all boolean;
begin
  select * into e from employees where user_id = auth.uid() and active;
  if e.id is null then return jsonb_build_object('ok', false, 'login', true, 'msg', 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi.'); end if;
  v_all := e.role in ('manager', 'store_manager', 'hr');
  if not v_all and not (e.role = 'team_leader' and e.department = 'Sales') then
    return jsonb_build_object('ok', false, 'msg', 'Halaman ini untuk Team Leader Sales, Manager, Store Manager dan HR.');
  end if;
  return nol_jual_isi_(e.id, v_all, can_upload_(e.role), now());
end $$;

create function public.nol_jual_isi_(p_emp uuid, p_all boolean, p_upload boolean, p_now timestamptz) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with v as (select nol_jual_hari_(p_now) d),
  sp as (select nol_jual_sampai_((select d from v)) s),
  st as materialized (select * from nol_jual_staf_((select d from v)) t where p_all or p_emp in (select nol_jual_tl_(t.emp_id))),
  o as materialized (select x.* from nol_jual_((select d from v)) x join st using (emp_id)),
  g as (select t_end, string_agg(distinct shift_name, ', ') sh, count(*) hadir, p_now >= t_end - interval '30 minutes' siap,
          coalesce((select s from sp) >= t_end - interval '150 minutes', false) segar from st group by 1),
  tgl as (select generate_series((select d from v) - 6, (select d from v) - 1, interval '1 day')::date d),
  jual as materialized (select b.sid, to_date(b.ym, 'YYYY-MM') + (b.d - 1) d, sum(b.v) v, bool_or(b.v > 0) ada from struk_baris b
           where b.sid in (select sid from o) group by 1, 2)
  select jsonb_build_object('ok', true, 'hari', (select d from v), 'now', p_now, 'semua', p_all, 'upload', p_upload,
    'sampai', (select s from sp),
    'data', (select jsonb_build_object('ym', b.ym, 'upto', b.upto, 'at', b.updated_at) from struk_bulan b order by b.ym desc limit 1),
    'shift', coalesce((select jsonb_agg(jsonb_build_object('end', g.t_end, 'cek', g.t_end - interval '30 minutes', 'nama', g.sh, 'hadir', g.hadir, 'siap', g.siap, 'segar', g.segar,
      'lepas', case when g.siap and g.segar then (select coalesce(jsonb_agg(o.name order by o.name), '[]'::jsonb) from o where o.t_end = g.t_end and not o.terhubung) end,
      'orang', case when g.siap and g.segar then (select coalesce(jsonb_agg(jsonb_build_object('n', o.name, 'z', o.zone,
          'akhir', (select max(j.d) from jual j where j.sid = o.sid and j.ada and j.d < (select d from v)),
          'h', (select jsonb_agg(jsonb_build_object('d', t.d, 'v', coalesce(j.v, 0),
                 'libur', j.v is null and not exists (select 1 from schedules c join shifts s on s.code = c.shift_code and s.is_work where c.employee_id = o.emp_id and c.work_date = t.d)) order by t.d)
                from tgl t left join jual j on j.sid = o.sid and j.d = t.d)) order by o.zone, o.name), '[]'::jsonb) from o where o.t_end = g.t_end and o.terhubung) end) order by g.t_end)
      from g), '[]'::jsonb))
$$;

revoke all on function public.nol_jual_hari_(timestamptz), public.nol_jual_staf_(date), public.nol_jual_sampai_(date), public.nol_jual_tl_(uuid), public.nol_jual_(date, timestamptz),
  public.nol_jual_check(timestamptz), public.nol_jual_isi_(uuid, boolean, boolean, timestamptz), public.nol_jual_get() from public, anon, authenticated;
grant execute on function public.nol_jual_get() to authenticated;

do $$ begin
  perform cron.schedule('sales-nol-jual', '*/5 * * * *', 'select public.nol_jual_check()');
exception when others then raise notice 'pg_cron tidak tersedia: %', sqlerrm;
end $$;
