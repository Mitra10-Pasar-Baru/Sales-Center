-- Menu New Item di INVENTORY (disetujui 28 Des 2026): data 'newitem' dari file ABCD Class.
-- Fungsi yang ada diubah di tempat; migrasi berhenti bila isinya tidak seperti yang diharapkan.
alter table public.inv_data drop constraint inv_data_key_check;
alter table public.inv_data add constraint inv_data_key_check check (key in ('stok', 'lokasi', 'transfer', 'replen', 'newitem'));

do $m$
declare s text; b text;
begin
  -- unggahan: jenis data baru
  s := pg_get_functiondef('public.inv_upload(text,jsonb,jsonb,text[])'::regprocedure);
  b := replace(s, $a$('stok','lokasi','transfer','replen')$a$, $a$('stok','lokasi','transfer','replen','newitem')$a$);
  if b = s then raise exception 'inv_upload tidak cocok'; end if; execute b;

  -- baca: qty terjual (j) hanya untuk Team Leader ke atas
  s := pg_get_functiondef('public.inv_get(text)'::regprocedure);
  b := replace(s, $a$inv_replen_(r.data, n) when n$a$, $a$inv_replen_(r.data, n) when p_key = 'newitem' then case when role_level((pembaca_()).role) >= 2 then r.data else r.data - 'j' end when n$a$);
  if b = s then raise exception 'inv_get tidak cocok'; end if; execute b;

  -- halaman Status Data: ABCD Class dianggap terlambat setelah 7 hari
  s := pg_get_functiondef('public.status_get()'::regprocedure);
  b := replace(replace(s, $a$'Replenishment Calculation by Date')) x$a$, $a$'Replenishment Calculation by Date'), (5, 'newitem', 'ABCD Class')) x$a$),
    $a$'t', r.t, 'maks', 1,$a$, $a$'t', r.t, 'maks', case when r.k = 'newitem' then 7 else 1 end,$a$);
  if b not like '%(5, ''newitem''%' or b not like '%then 7 else 1 end%' then raise exception 'status_get tidak cocok'; end if; execute b;
end $m$;
