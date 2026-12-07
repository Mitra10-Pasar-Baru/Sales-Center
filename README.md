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
Isi folder ini adalah hasil build dari repo `Absensi-Mitra10-Pasar-Baru-2027` (`npm run build:publik`), jangan diedit manual.

Saat ini aplikasi berjalan dalam **mode simulasi**: data contoh (nama karangan) tersimpan di browser masing-masing, tidak ada server.
Situs ini publik, jadi **jangan pernah** menaruh data karyawan asli di folder ini. Kata sandi semua akun contoh: `rahasia1`.
