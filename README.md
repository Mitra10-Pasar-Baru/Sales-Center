# Digital Sales Center · Mitra10 Pasar Baru

Portal web tim toko: Sales Center, Inventory, Promotion, Absensi (termasuk Pemakaian HP), ODOL.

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
Repo itu privat, jadi workflow `Build aplikasi absensi` tidak bisa membacanya tanpa token. Tanpa token: jalankan build di komputer/sesi yang punya akses ke repo itu
(tiga variabel di `.github/workflows/build-absensi.yml`), salin `dist/` ke `absensi/`, lalu buat PR. `absensi-build.json` tidak perlu diubah.

Aplikasi tersambung ke database Supabase toko. Data karyawan **hanya** ada di Supabase dan hanya bisa dibaca setelah login
(NIK + kata sandi). Situs ini publik, jadi **jangan pernah** menaruh data karyawan di repo ini.

## Lihat sebagai karyawan (mode POV, `pov.js`)
Hanya untuk akun yang terdaftar di tabel `pov_pemilik` (dicek fungsi `pov_boleh`). Karyawan yang dipilih disimpan di memori halaman portal
(`window.SC_POV`); `jembatan.js` menambahkan header `x-pov` ke semua permintaan `/rest/`, lalu database (`pov_pre`) menjawab sebagai karyawan itu
dan menolak semua perubahan. Tulis ke penyimpanan file ditolak di `jembatan.js`. Halaman baru yang membaca data wajib memuat `jembatan.js`.

## Menu SALES CENTER (folder `aplikasi-sales/`)
- **Aplikasi Sales** (`aplikasi-sales/`): target harian per salesperson, stok & pareto item, nota outstanding yang perlu di-follow up.
- Sub menu lain (Dashboard Sales Person, Target, Achievement, dll.) membuka `aplikasi-sales/laporan.html#<halaman>`. Baris rekap bisa diketuk untuk melihat rincian.
- **Data tidak ada di repo ini.** Halaman membaca data dari database toko (Supabase yang sama dengan Aplikasi Absensi) lewat fungsi
  `sales_access`, `sales_get`, `sales_upload` (`aplikasi-sales/sb.js`), setelah login Aplikasi Absensi.
- **Hak akses** (dijaga di database, fungsi `sales_scope_`): Manager, Store Manager, HR dan TL Sales tanpa zona melihat semua;
  Team Leader Sales dengan ZONA 1–5 hanya melihat zonanya; bagian lain tidak bisa membuka.
- **Staff Sales** (cakupan `self`, migrasi `0093_batas_sales`) hanya menerima penjualan dan notanya sendiri, brand yang dipegang, serta angka total kategori dan zonanya (baris kategori `k: "*"` = jumlah zona).
  Salesperson Private Brand menerima item Private Brand di kategorinya. Peringkat dikirim sebagai `urut: [peringkat, jumlah orang]` tanpa nama rekan; penjual lain di rincian invoice menjadi "Salesperson lain". Inventory tidak dibatasi.
  Akun dicocokkan ke data target lewat NIK, lalu nama lengkap dan zona (`sales_saya_`). Tampilan pribadinya ada di bagian "tampilan salesperson" di `laporan.html`; sub menu bertanda `untuk` di `links.js` hanya tampil bagi jenis salesperson itu.
- **Update data**: tombol "Update" di bawah tiap sub menu (atau `aplikasi-sales/laporan.html#update`), khusus Team Leader, Manager dan Store Manager.
  File Excel dibaca di browser (`aplikasi-sales/olah.js` + SheetJS) lalu disimpan ke database bersama nama file sumbernya:
  KPI New Concept (target, harian, laporan), Sales Detail Report (riwayat penjualan item 3 bulan), Report Outstanding Nota Penjualan (nota),
  serta tabel bebas untuk Skema Incentive.
- **Item Fokus** dibuat otomatis oleh `fokus_get()` (migrasi `0076_item_fokus`), tanpa file: item bermargin 25% teratas di kategorinya, lalu 10 stok terbanyak per kategori, brand, atau zona.
  Hasilnya dihitung saat upload stok atau penjualan item dan disimpan di `fokus_simpan` (`fokus_hitung_()`, migrasi `0086_stabil_status`); bila simpanan tidak cocok dengan data terbaru, `fokus_get()` menghitung sendiri.
  Margin dan nilai stok hanya dikirim ke HR, Manager dan Store Manager. Item yang tidak terjual 3 bulan tidak ikut karena harga jualnya tidak diketahui.
- **Salper MTD** (`Sales Detail Report By Salesperson`, .csv/.xlsx, tanggal 1 s.d. hari ini): memperbarui penjualan harian dan MTD
  per salesperson dan kategori di atas KPI bulan yang sama (RPC `sales_salper`). Penjualan hari ini ikut dihitung sebanyak yang ada di file. Konsepnya: file KPI
  adalah data dasar (target bulan, bobot budget harian di sheet INPUT DATA SDS, LY per tanggal di sheet LY BI), Salper MTD memperbarui aktual.
  Budget MTD dan LY dihitung di browser (`applyS2`) sampai tanggal aktual terakhir. LY tidak memakai kolom LY sheet SALES karena tanggalnya
  bisa bergeser (pivot TY dan LY di sheet Refresh Invoice tidak sebaris). Brand, IPD/UPT, basket size,
  invoice dan MIPRO juga dihitung dari Salper MTD dengan rumus KPI (disimpan di kolom berakhiran 2, tanda `s2.ext`).
  Insentif MIPRO: salesperson dan kasir 10/15/20% (`MIPRO_INS`), SM/DSM 3/6% dari total toko dibagi rata ke penerima di `MIPRO_SM_DAPAT` (`MIPRO_SM`, hanya dikirim ke akun SM/DSM).
- **Rincian invoice** (migrasi `0077_struk_rincian`): unggahan Salper MTD juga menyimpan baris struk (`struk_simpan`; tabel `struk_baris`, `struk_item`, `struk_bulan`, 4 bulan terakhir, tanpa nomor member).
  Isinya nomor invoice, item per salesperson, serta penjualan harian per brand, PB dan MIPRO. `struk_get(bulan)` mengikuti hak akses: Team Leader ber-zona mendapat barang kategori zonanya dan penjualan timnya, staff mendapat penjualannya sendiri dan brand yang dipegang, akun Project tidak.
  Di `laporan.html`, `rinB(cakupan, saring, hari)` menyisipkan kartunya dan `xSheet` membuka panel `x:`. Data diambil sekali saat panel pertama dibuka, lalu disimpan di HP.
- **Analisa Sales 3 Bulan** (`aplikasi-sales/analisa-sales.html`, migrasi `0109_analisa_sales`): performance tiap salesperson dari baris struk dan target KPI, memakai 3 bulan lengkap terakhir (bulan berjalan ikut setelah lengkap).
  `analisa_sales()` mengirim ringkasan dan nilai tengah kelompok, `analisa_sales_rinci(id)` baris struk satu orang. Manager, Store Manager, HR melihat semua, Team Leader zonanya, salesperson dirinya sendiri tanpa nama rekan; akun Project dan tamu tidak.
  Target dari `laporan`/`harian`; bulan yang KPI-nya tidak diunggah memakai tabel `analisa_target` (Oktober 2026). Bulan struk yang belum ada dilengkapi lewat unggah .csv di halaman itu (Team Leader ke atas), bulan yang sudah ada tidak diubah.
- File JSON contoh di folder ini (`data.json`, `stok.json`, `os.json`, `laporan.json`) di-gitignore dan tidak dipakai situs.

## Simulasi Kasir (folder `simulasi/`)
Perkiraan total belanja seperti di POS: cari barang, isi qty, pilih metode bayar dan bank. Hasilnya estimasi, harga final di kasir.
- **Hak akses**: masa uji, hanya Team Leader ke atas (dijaga di `harga_boleh_`, tanpa akun tamu). Go live untuk staff: hapus syarat itu lewat migrasi baru dan tanda `atas`/`karyawan` di `links.js`.
- **Harga**: file `Report Net Sales Price` (satu file per kategori, Item dikosongkan), diunggah di bagian "Data harga" halaman itu oleh Team Leader, Manager atau Store Manager. Disimpan di tabel `harga_data`, dibaca lewat `harga_get` (daftar kategori) dan `harga_isi` (satu kategori per permintaan, supaya tidak melewati batas 8 detik), tidak ada di repo ini. Migrasi: `0097_harga_simulasi`, `0098_harga_per_kategori`. Barcode diambil dari Report Stock Warehouse By Location.
- **Promo bank**: `simulasi/promo-bayar.js`, diisi ulang setiap bulan dari booklet (termasuk daftar `bulan`). Dihitung dari total setelah diskon barang.
- **Selisih**: report membulatkan diskon ke 2 desimal, jadi total bisa beda sampai 0,005% harga normal; batasnya ditampilkan. Item dengan dua harga memakai yang lebih tinggi dan diberi tanda. Harga hanya untuk member.
- **Promo bersyarat**: Multi Buy dihitung menurut qty (kolom NB Promo). Mix & Max dan Total Discount Offer syaratnya tidak ada di report, jadi dihitung tanpa promo sampai pengguna memilih "syarat terpenuhi".
- **Uji**: `node simulasi/uji.js [file report]`, termasuk contoh struk POS 29 Des 2026.

## Price Tag & POP (folder `pricetag/`)
Menu di PROMOTION, pengganti aplikasi Sampling PHJ yang memakai PIN: foto price tag yang berubah (PHJ), pasang/copot POP, sampling, rekap, dan laporan PDF.
- **Hak akses** (dijaga di `phj_saya`, database): Team Leader Sales (`TL`, awalnya zonanya sendiri), semua Manager (`MOD`, tanpa syarat scan masuk), Store Manager (`SM`), HR hanya melihat rekap. Staff, tamu, dan Team Leader bagian lain tidak bisa membuka.
- **Data** di tabel `phj_*` (migrasi `pricetag/0100_price_tag.sql`), tidak ada di repo ini. Peran dan nama petugas diambil dari akun, bukan dari halaman. Hasil minggu lalu terkunci.
- **Tanpa stok otomatis**: `phj_isi_stok_` membaca data stok menu Inventory, hanya bila stoknya bertanggal hari ini dan kategorinya ada di file stok. Item itu tidak disampling.
- **Sampling**: MOD per hari, SM per minggu, acak per kategori (`phj_sampel_buat`). Persen dan batas jam di tab Data, khusus Store Manager.
- **File**: Tarikan PHJ (CSV) dan Report Promosi Discount (CSV/Excel), dibaca di browser oleh `baca.js`. POP pasang = promo baru atau harganya berubah dibanding file promosi sebelumnya (`phj_promo`, 3 terakhir disimpan) dan ada stok. File yang isinya kurang dari separuh tidak dipakai sebagai pembanding; tanpa pembanding, hanya promo yang mulai 2 hari terakhir (`0102_pop_update_hari_ini.sql`).
- **Google**: baca harga dari foto, arsip foto, dan PDF lewat Apps Script yang sama dengan aplikasi lama (`pricetag/Kode.gs`, fungsi `sc*`). Token akun diperiksa ke database, tanpa PIN.
  Memasang `Kode.gs`: tempel di editor Apps Script, jalankan `ujiSalesCenter` sekali, lalu Kelola deployment > Edit > Versi baru. Bila belum dipasang, item tetap bisa ditandai tanpa foto.
- Foto yang belum selesai disimpan di HP (IndexedDB) dan dilanjutkan saat halaman dibuka lagi. Laporan hari sebelumnya diarsip ke Drive (akhiran `_SC`) saat ada yang membuka halaman.
- **Uji**: `node pricetag/uji.js`.

## Menu INVENTORY (folder `inventory/`)
- **Stock Terupdate**, **Lokasi WMS**, **Outstanding** (transfer dari DC). Ketuk satu item untuk melihat stok, lokasi, dan transfernya sekaligus.
- **Data tidak ada di repo ini.** Disimpan di tabel `inv_data` (Supabase) dan dibaca lewat fungsi `inv_access`, `inv_get`, `inv_upload` setelah login Aplikasi Absensi.
- **Hak akses** (dijaga di database): semua karyawan aktif bisa melihat; nilai stok (harga modal) hanya HR, Manager, Store Manager; update data hanya Team Leader, Manager dan Store Manager (HR tidak).
- **Update data**: tombol "Update data", lalu pilih file `Stock Qty and Value`, `Report Stock Warehouse By Location`, dan/atau
  `Transfer Request Status Detail`. Jenis file dikenali otomatis (`inventory/olah-inv.js`).
- **Replenishment** (`inventory/#replenishment`, `inventory/replen.js`): pareto stockout, perlu diorder, stok berlebih dan vendor dari file `Replenishment Calculation by Date`
  (Category ALL, satu tanggal). Pareto = item penyumbang 80% penjualan 3 bulan (`item_jual`) di antara item file itu, dihitung `inv_replen_` saat dibaca.
  Nilai kelebihan dan penjualan (rupiah) hanya untuk HR, Manager dan Store Manager. Kolom *Over Stock Value* dari ERP dikalikan total nilai stok, bukan harga per unit,
  jadi dikoreksi saat diunggah (`inv_replen_nilai_`); bila ERP sudah benar, nilainya dipakai apa adanya. Migrasi: `0072_replenishment`.
- **New Item** (`inventory/#new-item`, `inventory/newitem.js`): new item yang sudah/belum terdisplay atau stoknya kosong. Penanda New Item dari file `ABCD Class` (.csv pemisah `|`, key `newitem`), stok dan lokasi dari dua file di atas.
  Sudah display = ada qty di lokasi WMS berawalan `D`. Qty terjual tidak dikirim ke staff. File itu tidak memuat tanggal laporan dan hanya berisi item yang sudah pernah masuk toko. Migrasi: `0095_new_item`.
- **Analisa dan unduh data** (Team Leader ke atas dan HR; staff dan tamu tidak): sub menu `inventory/#analisa`, serta tombol Daftar | Analisa dan "Unduh data" (Excel/CSV) di semua sub menu, termasuk Analisa Pareto Stok.
  Mesin umum `inventory/analisa.js`, isi per sub menu `inventory/analisa-isi.js` (di `pareto.html` isinya ada di halaman itu). Sub menu baru: tambahkan satu isi di sana. Data tambahan dari `inv_get('jual')` (dihitung saat dibaca, bukan baris `inv_data`);
  Di `links.js`, `inv: true` = sub menu hanya tampil bila `inv_access.atas` (juga Team Leader di luar Sales).
  `inv_access` mengirim `atas` dan `zona` (zona awal Team Leader, zona lain boleh dibuka). Kelas A = 80% penjualan toko 3 bulan. Stok cukup = stok dibagi rata-rata terjual per hari. Migrasi: `0096_analisa`.

## Menu ODOL (folder `odol/`)
One Day One Location: tim sales memotret bangunan yang sedang dibangun, titik GPS dan waktunya tercatat otomatis, lalu Team Leader menindaklanjuti.
- **Hak akses** (dijaga di database, `odol_scope_`): pengguna sama dengan Sales Center. Staff hanya mengirim foto + jenis bangunan dan melihat kirimannya sendiri.
  Daftar, peta, follow up dan rekap (`odol_daftar`, `odol_ubah`, `odol_rekap`) hanya Team Leader Sales, Manager, Store Manager dan HR.
- **Akun tamu** (migrasi `0080_odol_tamu`, tabel `odol_tamu`): melihat daftar, peta, foto dan rekap seperti Team Leader, tanpa bisa mengirim, menugaskan atau mengubah (`odol_lihat` untuk membaca, `odol_wajib_tl_` untuk mengubah).
  Tamu bukan karyawan (tidak ada di `employees`), jadi tidak masuk absensi dan rekap, dan ditolak menu lain yang perlu login. Masuk lewat "Masuk sebagai tamu" di halaman ODOL; sesinya disimpan terpisah (`odol-tamu`).
  Kata sandi tidak boleh ditulis di repo ini. Menutup akses: `odol_tamu.aktif = false`.
- **Data**: tabel `odol_lokasi`, foto di bucket tertutup `odol` (folder per orang, ± 100 KB per foto, plus gambar kecil `_k.jpg`). Migrasi: `0079_odol` (`odol/0079_odol.sql`).
- Foto disimpan dulu di HP (IndexedDB `odol-antre`) dan dikirim ulang otomatis bila sinyal putus; `client_id` mencegah data ganda. Unggah foto tidak lewat jembatan WiFi kantor.
- Nama wilayah dan peta memakai OpenStreetMap (gratis, tanpa kunci); tombol "Buka Google Maps" memakai titik koordinat. Leaflet 1.9.4 ada di `odol/leaflet/`.
- **Tugas kunjungan** (migrasi `0092_odol_kunjungan`): Team Leader menugaskan lokasi dengan batas tanggal dan pesan (`odol_ubah`), staff mendapat notif lewat antrean push Aplikasi Absensi (`push_enqueue`, hanya HP yang notifnya aktif) dan melihatnya di tab *Tugas kunjungan*.
  Di lokasi: cek in GPS, foto ulang, lalu nama customer, alamat, no. telp, salper team dan payment terms (`odol_kunjung`, tabel `odol_kunjungan`). Jarak cek in paling jauh 200 m dari titik foto awal, ditambah ketidaktelitian titik awal bila lebih dari 100 m (`odol_radius_`), diperiksa di layar dan di database.
  Status "Sudah dikunjungi" dihitung dari ada tidaknya data kunjungan, tidak disimpan. Tab *Kunjungan* (`odol_tugas_daftar`) untuk Team Leader ke atas dan tamu.
  Notif ODOL dibuka oleh `absensi/push-sw.js` ke `#/odol/tugas-<id>` (sumbernya `public/push-sw.js` di repo absensi).
- Rekap harian menghitung semua tim Sales aktif; yang jadwalnya libur hari itu tidak dihitung belum setor.

## Akun tamu (guest)
Tabel `tamu` (migrasi `aplikasi-sales/0087_tamu.sql`): akun yang membaca semua laporan Sales Center, Inventory, ODOL, Status Data, materi Upgrade Skill dan rekap absensi bulanan, tanpa bisa mengunggah, menandai follow up, mengajukan atau menyetujui.
- Masuk lewat `#/tamu` atau link "Masuk sebagai tamu". Nama pengguna `<nama>` = email `<nama>@tamu.mitra10pb.app` di Supabase Auth. Sesinya memakai tempat yang sama dengan login karyawan.
- **Dijaga di database**: fungsi baca memakai `pembaca_()`, yang menyamakan tamu dengan HR (termasuk nilai stok dan margin). Jangan memakai `pembaca_()` di fungsi yang mengubah data. Nomor telepon pelanggan di nota outstanding tidak dikirim ke tamu.
- Tamu bukan karyawan (tidak ada di `employees`): semua fungsi pengajuan, persetujuan dan absensi menolaknya. Menu Absensi untuk tamu hanya berisi `aplikasi-sales/rekap-absensi.html`
  (sub menu bertanda `tamu: true` di `links.js`), dari `report_month` tanpa NIK. Jam scan, foto dan jadwal harian tidak bisa dibaca tamu.
- Kata sandi tidak boleh ditulis di repo ini. Menutup akses: `tamu.aktif = false`.

## Menu UPGRADE SKILL
Keempat sub menu (Basic Selling Step, Product Knowledge, Video Training, Quiz & Evaluasi) berisi materi yang diunggah langsung dari aplikasi.
- **Hak akses** (dijaga di database): semua karyawan aktif bisa melihat setelah login; upload dan hapus hanya Team Leader, Manager dan Store Manager (`can_upload_`).
- **Jenis**: foto (diperkecil otomatis), video MP4/MOV/WebM, PDF, PowerPoint, Word, Excel, atau link https (YouTube, Google Drive, Google Form).
- **Batas**: 25 MB per file dan total 500 MB, karena paket gratis Supabase (penyimpanan 1 GB, unduhan 5 GB per bulan) dipakai bersama absensi. Video panjang pakai link YouTube.
- **Data**: tabel `skill_files`, bucket tertutup `skill`, fungsi `skill_list`, `skill_add`, `skill_delete`. Migrasi: `upgrade-skill/0081_skill_materi.sql`. File dibuka dengan alamat bertanda tangan 7 hari yang disimpan di HP supaya tidak diunduh ulang.
- Isi file tidak lewat jembatan WiFi kantor; daftarnya tetap tampil.

## Jadwal update data
Daftar semua file beserta tanggal terakhirnya tampil di `aplikasi-sales/laporan.html#update` (`upList`); file Inventory diunggah di `inventory/#update`.

| File | Menu | Kapan |
|---|---|---|
| KPI New Concept | Sales Center | sekali sebulan |
| Salper MTD | Sales Center | rutin, satu-satunya file untuk update penjualan |
| Stock Qty and Value, Stock Warehouse By Location | Inventory | rutin |
| Transfer Request Status Detail | Inventory | rutin, untuk memantau barang indent di nota outstanding (`SALES.TRF`, nota MS dari kolom catatan) |
| Replenishment Calculation by Date | Inventory | rutin, untuk menu Replenishment |
| Skema Incentive | Sales Center | sekali sebulan atau saat berubah |

## Analisa Pareto (`aplikasi-sales/pareto.html#sales` dan `#inventory`)
- Server menyimpan 3 bulan terakhir per item: `item_jual` (dari Salper MTD / Sales Detail Report) dan `item_stok` (stok awal dan terakhir tiap bulan menurut *Stock Date* di Stock Qty and Value).
  Bulan yang lebih lama dihapus otomatis (`item_pangkas_`). File stok dengan *Stock Date* lebih lama dari stok terkini hanya masuk riwayat.
- `pareto_get(src, dim, key, zona)` menghitung kelas per brand (master brand), kategori atau zona: A = item teratas sampai 80% nilai kelompok, B sampai 95%, C sisanya.
  Sales memakai nilai jual 3 bulan tanpa PPN, inventory memakai nilai stok (harga modal) terakhir. Kategori Miscellaneous tidak ikut.
- Akses: pareto sales mengikuti hak akses Sales Center (Team Leader ber-zona hanya zonanya, staff hanya item miliknya). Pareto stok untuk semua karyawan, nilai rupiahnya hanya HR, Manager dan Store Manager.
- Data menu Stok Aplikasi Sales (`sales_data` key `stok`) disusun server (`item_susun_stok_`) setiap kali stok atau penjualan item diunggah. Migrasi: `0071_pareto_item_bulanan`, `0073_stok_per_tanggal`.
- **Unduh action plan** (`aplikasi-sales/aksi.js`, migrasi `0075_aksi_zona`): Excel per zona berisi item kelas A yang stoknya kosong dan item tidak laku, dengan saran aksi dan kolom PIC, Status, Catatan.
  `aksi_get(zona)` hanya untuk Team Leader ber-zona (zonanya sendiri), Manager, Store Manager dan HR. Nilai stok rupiah hanya ada di file semua zona, supaya file zona aman dibagikan ke Team Leader. Kelas A dihitung se-toko per brand, jadi jumlahnya bisa sedikit beda dari layar akun ber-zona.
- Kartu rekap (angka di atas halaman) selalu bisa diklik untuk menampilkan datanya. Halaman baru: beri isi ke-4 pada `stats([...])`, yaitu fungsi panel di `laporan.html` atau atribut tombol di `pareto.html` dan `inventory/`. `pareto_get` dengan `p_key = "*"` mengirim semua item (migrasi `0074`).
- Setiap angka bisa diklik sampai rincian terdalam yang tersimpan. Di `laporan.html`: `kv([[judul, angka, kunci panel atau fungsi]])` untuk kartu, `cal([...])` untuk hitungan di ujung rincian, `DET` untuk rincian per toko/zona/kategori, `d:` untuk satu tanggal, `it:`/`i:` untuk item (dari `pareto_get`). Di `aplikasi-sales/index.html`: `data-msg` + `detSheet`. Di `inventory/`: `kartu([[judul, angka, rincian]])`; alamat `inventory/#stok/<kode item>` membuka satu item.

## Beranda Manager
Akun SM dan DSM yang membuka menu Sales Center melihat ringkasan toko (`aplikasi-sales/laporan.html#beranda`), Team Leader dengan zona melihat ringkasan zonanya saja (data disaring `sales_get`), akun lain tetap melihat daftar sub menu.
Setiap kartu membuka panel detil (`h:<kartu>`), dan barisnya bisa diketuk lagi sampai ke kategori, brand dan salesperson. Angka dihitung di `hm()`, daftar kendala di `kendala()`.
Penjualan harian per kategori (`d2`) berasal dari Salper MTD.

### TL Project (zona `PROJECT`)
Akun Team Leader Sales dengan zona `PROJECT` mendapat scope `project`: `sales_get` hanya mengirim data `proyek` (transaksi Salper dengan Source Type "Sales Project")
dan nota outstanding yang struknya ada di transaksi itu. Data disimpan RPC `sales_proyek` (key `proyek:YYYY-MM`): bagian `kpi` (LY harian Project dari LY BI, target kontribusi
dari RECAP KPI, bobot harian) saat KPI diunggah, bagian `ty` saat Salper MTD diunggah. Halamannya `pjHome()`/`pjSheet()` di `laporan.html`. Migrasi: `0064_sales_scope_project`.
Di beranda Manager, kartu terakhir adalah Sales Project (`pjCard()`, panel `pj:all`); daftar kendala Manager ada di panel prioritas masalah.

Salesperson yang resign dicatat di tabel `sales_resign` (kode salesperson); `sales_get` tidak mengirimkannya walau masih ada di file KPI. Migrasi: `0065_sales_resign`.

### Sales yang belum ada di file KPI
Daftar sales di laporan berasal dari file KPI. Karyawan Sales aktif yang punya penjualan di Salper MTD tetapi belum ada di KPI (misalnya sales baru) ditambahkan database saat Salper diunggah
(`sales_tanpa_target_`, dipanggil `sales_salper`) dengan tanda `nt: true` dan target 0. Halaman menampilkannya sebagai "Belum ada target" dan tidak mengikutkannya di achievement dan peringkat.
Baris ini disusun ulang setiap Salper diunggah dan digantikan baris KPI begitu namanya ada di file KPI. Kode yang bukan karyawan Sales aktif tetap hanya masuk total kategori. Migrasi: `aplikasi-sales/0099_sales_tanpa_target.sql`.

### Kecepatan dan sinyal putus
`laporan.html` menampilkan data terakhir yang tersimpan di HP (IndexedDB per akun, dihapus saat keluar akun), lalu mengambil semua data sekaligus (`boot()`, `pull()`). Bila gagal, data lama tetap tampil dengan
keterangan jamnya (`barH()`). Data yang tertinggal (Salper, nota outstanding, KPI bulan baru) diberi tanda oleh `basi()`. Portal mengingat hasil cek akses terakhir (`sc-akses`), isi data tetap dibatasi database.
LY harian per brand tidak dikirim, diganti jumlah `ly2`. Migrasi: `0066_sales_brand_ringkas`.
Pembacaan `sales_get`, `sales_access`, `inv_get` dan `inv_access` lewat `muat()` di `sb.js`: permintaan yang datang bersamaan digabung ke RPC `data_muat`, dan data yang belum berubah tidak dikirim ulang
(sidik `h` di HP dicocokkan server). Data besar (stok, lokasi, replen) dikirim sendiri. Bila `data_muat` tidak ada di database, halaman memakai cara lama. Inventory juga tampil dulu dari data di HP. Migrasi: `0085_data_muat`.
Service worker (`sw.js`): halaman diambil dari internet dulu; bila lebih dari 1,5 detik (berkas pendukung 3 detik) atau offline, salinan terakhir di HP ditampilkan dan versi baru diunduh di belakang layar.
Upload lewat `SALES.simpanUp()`: bila server sibuk atau koneksi putus dicoba ulang sendiri sampai 3 kali; batas waktu fungsi upload di database 50 detik (batas umum 8 detik). Migrasi: `0086_stabil_status`.

### Status Data
`aplikasi-sales/status.html` (RPC `status_get`, Team Leader ke atas dan HR): tanggal isi tiap data dan pengunggahnya, backup terakhir, upload yang gagal 30 hari terakhir (`upload_catat`, tabel `upload_log`), dan ruang database serta file.
Sub menu dengan `atas: true` di `links.js` hanya ditampilkan untuk Team Leader ke atas dan HR. Migrasi: `0086_stabil_status`.

### Urutkan tabel lewat judul kolom
`aplikasi-sales/urut.js` (dimuat di aplikasi-sales, inventory dan odol) membuat semua `<table>` yang punya `<thead>` bisa diurutkan dengan mengetuk judul kolomnya; tabel baru tidak perlu kode tambahan.
Tabel yang dipotong ("Tampilkan semua") digambar lewat `URUT.baris(data, batas, fungsiBaris)` supaya seluruh data ikut diurutkan. `data-v` pada `<td>` = nilai untuk urutan, `data-tetap` pada `<th>` = tabel tidak bisa diurutkan (tabel hitungan).

### Pembaca Excel
SheetJS 0.20.3 disimpan di `pustaka/` (diambil dari situs resmi cdn.sheetjs.com). Jangan memakai versi npm atau cdnjs: di sana berhenti di 0.18.5 yang punya celah keamanan CVE-2023-30533 dan CVE-2024-22363.
Memperbarui: unduh `xlsx.full.min.js` versi baru ke `pustaka/` dengan nama berisi versinya, lalu ganti `XLSX_URL` di `aplikasi-sales/laporan.html` dan `inventory/index.html`.

### WiFi kantor
`jembatan.js` (dimuat paling awal di portal, aplikasi-sales dan inventory) memindahkan permintaan /auth dan /rest ke jembatan Google Apps Script (`jembatan.json`, sama dengan Aplikasi Absensi) bila server data tidak terjangkau langsung. Unggah file promo (storage) tidak lewat jembatan.
