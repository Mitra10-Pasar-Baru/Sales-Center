# Digital Sales Center · Mitra10 Pasar Baru

Portal web tim toko: Sales Center, Inventory, Promotion, Absensi, Pemakaian HP.

Alamat: https://mitra10-pasar-baru.github.io/Sales-Center/

## Mengisi / mengubah link
Semua menu dan link ada di **`links.js`**. Edit langsung di GitHub (ikon pensil), isi `url`, lalu *Commit changes*. Situs ter-update dalam 1–2 menit.

```js
{ title: "Target", subtitle: "Target sales toko & per orang", url: "https://docs.google.com/spreadsheets/d/xxxx/edit", embed: true },
```

- `embed: true`: ditampilkan di dalam halaman. Link Google Sheet, Docs, Slides, Form, Drive file/folder, dan Looker Studio otomatis diubah ke versi embed.
- `embed: false`: hanya tombol "Buka di tab baru".
- `url: ""`: kartu tampil "Segera hadir".

File Google harus dibagikan minimal **"Siapa saja yang memiliki link dapat melihat"** (atau ke akun tim) supaya bisa tampil.

Menambah menu/sub-menu: salin satu baris `{ title: ..., subtitle: ..., url: ..., embed: ... }` ke daftar `items` menu yang diinginkan.

## Aplikasi Absensi (folder `absensi/`)
Menu **ABSENSI › Aplikasi Absensi** membuka aplikasi absensi QR dari folder `absensi/`.
Isi folder ini adalah hasil build dari repo `Absensi-Mitra10-Pasar-Baru-2027`
(`npm run build` dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`), jangan diedit manual.

Aplikasi tersambung ke database Supabase toko. Data karyawan **hanya** ada di Supabase dan hanya bisa dibaca setelah login
(NIK + kata sandi). Situs ini publik, jadi **jangan pernah** menaruh data karyawan di repo ini.

## Aplikasi Sales (folder `aplikasi-sales/`) · prototipe uji
Menu **SALES CENTER › Aplikasi Sales**: target harian per salesperson, stok & pareto item, dan nota outstanding yang perlu di-follow up.
Halaman membaca tiga file data di folder yang sama: `data.json` (target & penjualan harian per salesperson), `stok.json` (stok & pareto) dan `os.json` (nota outstanding).
Sub menu Sales Center lainnya (Dashboard Sales Person, Target, Achievement, dll.) membuka `aplikasi-sales/laporan.html#<halaman>`, yang membaca `laporan.json` (ringkasan KPI New Concept) dan `os.json`.
File data ini berisi nama karyawan dan pelanggan, jadi **tidak** di-commit (lihat `aplikasi-sales/.gitignore`). Tanpa data, halaman menampilkan "Data aplikasi sales belum tersedia".
