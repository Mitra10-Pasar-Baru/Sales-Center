-- Migrasi 0081_skill_materi: materi (foto, video, dokumen, link) untuk empat sub menu UPGRADE SKILL
-- Melihat: semua karyawan aktif yang sudah masuk. Unggah dan hapus: Team Leader, Manager, Store Manager (can_upload_, HR hanya melihat).
-- Proyek Supabase ini paket gratis (penyimpanan 1 GB, unduhan 5 GB per bulan, dipakai bersama absensi):
-- karena itu 25 MB per file dan total 500 MB. Video panjang memakai link (YouTube / Google Drive).

create table public.skill_files (
  id bigint generated always as identity primary key,
  menu text not null check (menu in ('basic-selling-step', 'product-knowledge', 'video-training', 'quiz-evaluasi')),
  kind text not null check (kind in ('gambar', 'video', 'dokumen', 'tautan')),
  title text not null check (length(title) between 1 and 120),
  path text unique,
  url text check (url ~* '^https://[^\s]+$' and length(url) <= 1000),
  mime text,
  size_kb int,
  created_by uuid references public.employees(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.employees(id),
  check ((kind = 'tautan') = (url is not null) and (kind = 'tautan') = (path is null))
);
create index skill_files_menu on public.skill_files (menu, created_at desc) where deleted_at is null;
alter table public.skill_files enable row level security;
revoke all on public.skill_files from anon, authenticated;     -- hanya lewat fungsi di bawah

create function public.skill_lihat() returns boolean language sql stable security definer set search_path to 'public' as $$
  select my_emp_id() is not null
$$;
create function public.skill_boleh_unggah() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(can_upload_(my_role()), false)
$$;
-- sisa ruang dalam KB (dihitung dari file yang benar-benar tersimpan)
create function public.skill_sisa_() returns int language sql stable security definer set search_path to 'public' as $$
  select (512000 - coalesce(sum((metadata->>'size')::bigint), 0) / 1024)::int from storage.objects where bucket_id = 'skill'
$$;
create function public.skill_boleh_simpan() returns boolean language sql stable security definer set search_path to 'public' as $$
  select skill_boleh_unggah() and skill_sisa_() > 0
$$;

create function public.skill_list() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not skill_lihat() then
    return jsonb_build_object('ok', false, 'msg', 'Masuk dulu di Aplikasi Absensi dengan NIK dan kata sandi untuk melihat materi.');
  end if;
  return jsonb_build_object('ok', true, 'upload', skill_boleh_unggah(), 'sisa_kb', skill_sisa_(),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'menu', f.menu, 'kind', f.kind, 'title', f.title, 'path', f.path, 'url', f.url,
        'mime', f.mime, 'size_kb', f.size_kb, 'at', f.created_at, 'by', e.name) order by f.created_at desc, f.id desc)
      from skill_files f left join employees e on e.id = f.created_by where f.deleted_at is null), '[]'::jsonb));
end $$;

-- p_path untuk file yang sudah diunggah ke bucket, p_url untuk link; jenis dan ukuran file dibaca dari penyimpanan, bukan dari kiriman HP
create function public.skill_add(p_menu text, p_title text, p_path text default null, p_url text default null) returns bigint
language plpgsql security definer set search_path to 'public' as $$
declare v_id bigint; o jsonb; v_mime text;
begin
  if not skill_boleh_unggah() then raise exception 'Upload materi hanya untuk Team Leader, Manager dan Store Manager'; end if;
  if p_url is not null then
    if p_url !~* '^https://[^\s]+$' then raise exception 'Link harus diawali https://'; end if;
    insert into skill_files (menu, kind, title, url, created_by) values (p_menu, 'tautan', btrim(p_title), p_url, my_emp_id()) returning id into v_id;
  else
    if p_path is null or split_part(p_path, '/', 1) <> p_menu then raise exception 'Lokasi file tidak sesuai menu'; end if;
    select metadata into o from storage.objects where bucket_id = 'skill' and name = p_path;
    if o is null then raise exception 'File belum terunggah, coba lagi'; end if;
    v_mime := o->>'mimetype';
    insert into skill_files (menu, kind, title, path, mime, size_kb, created_by)
    values (p_menu, case when v_mime like 'image/%' then 'gambar' when v_mime like 'video/%' then 'video' else 'dokumen' end,
      btrim(p_title), p_path, v_mime, ceil((o->>'size')::numeric / 1024)::int, my_emp_id()) returning id into v_id;
  end if;
  perform audit('Upload materi Upgrade Skill', jsonb_build_object('menu', p_menu, 'judul', p_title, 'file', coalesce(p_path, p_url)));
  return v_id;
end $$;

create function public.skill_delete(p_id bigint) returns text language plpgsql security definer set search_path to 'public' as $$
declare v skill_files;
begin
  if not skill_boleh_unggah() then raise exception 'Hapus materi hanya untuk Team Leader, Manager dan Store Manager'; end if;
  update skill_files set deleted_at = now(), deleted_by = my_emp_id() where id = p_id and deleted_at is null returning * into v;
  if v.id is null then raise exception 'Materi tidak ditemukan'; end if;
  perform audit('Hapus materi Upgrade Skill', jsonb_build_object('menu', v.menu, 'judul', v.title, 'file', coalesce(v.path, v.url)));
  return v.path;
end $$;

revoke all on function public.skill_lihat(), public.skill_boleh_unggah(), public.skill_sisa_(), public.skill_boleh_simpan(), public.skill_list(),
  public.skill_add(text, text, text, text), public.skill_delete(bigint) from public, anon, authenticated;
grant execute on function public.skill_lihat(), public.skill_boleh_unggah(), public.skill_boleh_simpan(), public.skill_list(),
  public.skill_add(text, text, text, text), public.skill_delete(bigint) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('skill', 'skill', false, 26214400, array[
  'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm', 'application/pdf',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create policy skill_unggah on storage.objects for insert to authenticated with check (bucket_id = 'skill' and public.skill_boleh_simpan());
create policy skill_baca on storage.objects for select to authenticated using (bucket_id = 'skill' and public.skill_lihat());
create policy skill_hapus on storage.objects for delete to authenticated using (bucket_id = 'skill' and public.skill_boleh_unggah());
