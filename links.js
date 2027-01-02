/*
  ============================================================
  DAFTAR MENU & LINK — DIGITAL SALES CENTER MITRA10 PASAR BARU
  ============================================================
  Cara mengisi link:
  - Salin link Google Sheet / Looker Studio / Form / Drive ke "url".
  - embed: true  -> isi ditampilkan langsung di dalam halaman
           false -> tombol membuka link di tab baru
    (Google Form, Sheet "publish to web", Looker Studio "embed",
     dan Drive "preview" bisa di-embed. Link biasa: pakai false.)
  - url kosong ""  -> kartu tampil dengan label "Segera hadir".
  ============================================================
*/
window.SITE = {
  store: "MITRA10 PASAR BARU",
  title: "DIGITAL SALES CENTER",
  updated: "Desember 2026",

  menus: [
    {
      id: "sales-center",
      title: "SALES CENTER",
      subtitle: "Dashboard, target & achievement sales · khusus tim sales",
      color: "blue",
      icon: "chart",
      access: "sales",
      items: [
        /* Aplikasi tim sales (folder aplikasi-sales/) dan laporan sub menu (aplikasi-sales/laporan.html#<halaman>).
           Data TIDAK disimpan di situs ini: dibaca dari database toko setelah login Aplikasi Absensi,
           dibatasi menurut peran & zona. Update data (upload Excel) lewat tombol di tiap sub menu, khusus TL, Manager dan Store Manager.
           access: "sales" = menu hanya bisa dibuka tim sales, Manager, Store Manager dan HR.
           color = warna ikon sub menu (sama dengan warna halaman laporannya). */
        { title: "Aplikasi Sales", subtitle: "Target harian, stok & pareto, follow up transaksi", url: "aplikasi-sales/", embed: true, color: "#1c2230" },
        /* Harga dari Report Net Sales Price (diunggah di halamannya), promo bank dari simulasi/promo-bayar.js: ganti setiap bulan.
           Masa uji: atas + karyawan = hanya Team Leader ke atas, dijaga juga di database (harga_boleh_). */
        { title: "Simulasi Kasir", subtitle: "Perkiraan harga member & promo bank sebelum ke kasir", url: "simulasi/", embed: true, atas: true, karyawan: true, color: "#0b4ea2" },
        { title: "Analisa Pareto Sales", subtitle: "Item penyumbang 80% penjualan per brand, kategori & zona", url: "aplikasi-sales/pareto.html#sales", embed: true, color: "#0369a1" },
        { title: "Dashboard Sales Person", subtitle: "Actual sales per sales person", url: "aplikasi-sales/laporan.html#dashboard-sales-person", embed: true, color: "#1f6feb" },
        /* Performance tiap salesperson dalam 3 bulan lengkap terakhir. Salesperson hanya melihat dirinya sendiri; dijaga database (analisa_sales). */
        { title: "Analisa Sales 3 Bulan", subtitle: "Tren, target, penyebab naik turun & bahan bicara per sales", url: "aplikasi-sales/analisa-sales.html", embed: true, karyawan: true, color: "#1f6feb" },
        { title: "Target", subtitle: "Target sales toko & per orang", url: "aplikasi-sales/laporan.html#target", embed: true, color: "#6a3fd1" },
        { title: "Item Fokus", subtitle: "Stok terbanyak dengan margin tinggi per kategori, brand & zona", url: "aplikasi-sales/laporan.html#item-fokus", embed: true, color: "#d97706" },
        { title: "Target Master Brand", subtitle: "Target per master brand", url: "aplikasi-sales/laporan.html#target-master-brand", embed: true, untuk: "brand", color: "#0f766e" },
        { title: "Growth Master Brand", subtitle: "Pertumbuhan per master brand", url: "aplikasi-sales/laporan.html#growth-master-brand", embed: true, untuk: "brand", color: "#1a7f37" },
        { title: "Target PB", subtitle: "Target private brand", url: "aplikasi-sales/laporan.html#target-pb", embed: true, untuk: "pb", color: "#be185d" },
        { title: "Growth PB", subtitle: "Pertumbuhan private brand", url: "aplikasi-sales/laporan.html#growth-pb", embed: true, untuk: "pb", color: "#0891b2" },
        { title: "Achievement", subtitle: "Pencapaian vs target", url: "aplikasi-sales/laporan.html#achievement", embed: true, color: "#ea580c" },
        { title: "Outstanding Sales by Sales Person", subtitle: "Order outstanding per sales person", url: "aplikasi-sales/laporan.html#outstanding-sales-by-sales-person", embed: true, color: "#c62828" },
        { title: "Rekap MIPRO", subtitle: "Rekap penjualan MIPRO", url: "aplikasi-sales/laporan.html#rekap-mipro", embed: true, color: "#4338ca" },
        { title: "Skema Incentive Sales", subtitle: "Skema & ketentuan insentif", url: "aplikasi-sales/laporan.html#skema-incentive-sales", embed: true, color: "#854d0e" },
        /* atas: true = hanya tampil untuk Team Leader ke atas dan HR; karyawan: true = tidak tampil untuk akun tamu */
        { title: "Belum Ada Penjualan", subtitle: "Sales yang hari ini belum menjual, dicek 30 menit sebelum pulang", url: "aplikasi-sales/nol-jual.html", embed: true, atas: true, karyawan: true, color: "#1f6feb" },
        { title: "Status Data", subtitle: "Pembaruan data, backup, upload gagal & ruang", url: "aplikasi-sales/status.html", embed: true, atas: true, color: "#475569" }
      ]
    },
    {
      id: "inventory",
      title: "INVENTORY",
      subtitle: "Stok, lokasi WMS & outstanding",
      color: "red",
      icon: "box",
      items: [
        /* inv: true = hanya tampil untuk Team Leader ke atas dari semua bagian dan HR (dicek lewat inv_access), tidak untuk akun tamu. */
        /* Halaman di folder inventory/. Data dibaca dari database toko setelah login Aplikasi Absensi,
           diperbarui lewat tombol "Update data" di halamannya (Team Leader, Manager, Store Manager). */
        { title: "Analisa Inventory", subtitle: "Item yang perlu ditindak, peta stok & unduh data", url: "inventory/#analisa", embed: true, inv: true },
        { title: "Stock Terupdate", subtitle: "Posisi stok terbaru", url: "inventory/#stok", embed: true },
        { title: "Lokasi WMS", subtitle: "Cari lokasi barang di WMS", url: "inventory/#lokasi", embed: true },
        { title: "New Item", subtitle: "Sudah ada stok? Sudah terdisplay?", url: "inventory/#new-item", embed: true },
        { title: "Outstanding", subtitle: "Transfer stock dari DC yang belum dikirim", url: "inventory/#outstanding", embed: true },
        { title: "Replenishment", subtitle: "Pareto stockout, perlu diorder & stok berlebih", url: "inventory/#replenishment", embed: true },
        { title: "Analisa Pareto Stok", subtitle: "Item penyumbang 80% nilai stok per brand, kategori & zona", url: "aplikasi-sales/pareto.html#inventory", embed: true }
      ]
    },
    {
      id: "promotion",
      title: "PROMOTION",
      subtitle: "Booklet & informasi promo",
      color: "yellow",
      icon: "tag",
      items: [
        {
          title: "Monthly Promotion Booklet", subtitle: "Promo & program Desember 2026",
          /* GALERI: ganti isi daftar ini setiap bulan.
             Simpan gambar di folder promo/<tahun-bulan>/ lalu tulis path-nya di "src". */
          gallery: {
            heading: "Promo & Program Desember 2026",
            note: "Mitra10 Pasar Baru · Periode 1–31 Desember 2026",
            images: [
              { src: "promo/2026-12/00-rekap-promo-desember.jpg", title: "Rekap Promo & Program Desember", period: "1–31 Des 2026" },
              { src: "promo/2026-12/01-hore-hemat-obral-rame-rame.jpg", title: "HORE – Hemat Obral Rame-rame", period: "1–31 Des 2026" },
              { src: "promo/2026-12/02-hore-promo-bank.jpg", title: "HORE – Promo Bank & Cicilan 0%", period: "1–31 Des 2026" },
              { src: "promo/2026-12/03-3x-untung.jpg", title: "3X Untung – Voucher Rp1 Juta", period: "1–11 Des 2026" },
              { src: "promo/2026-12/04-bispro.jpg", title: "Program Bisnis & Profesional (BISPRO)", period: "1 Jan–31 Des 2026" },
              { src: "promo/2026-12/05-e-waste-trade-in.jpg", title: "E-Waste / Trade In – Voucher s.d Rp500rb", period: "s.d 31 Des 2026" },
              { src: "promo/2026-12/06-promo-aplikasi-mitra10.jpg", title: "Promo Aplikasi Mitra10 – Potongan Rp29rb", period: "Syarat & ketentuan" },
              { src: "promo/2026-12/07-ongkos-kirim.jpg", title: "Kebijakan Ongkos Kirim", period: "Berlaku nasional" }
            ],
            /* DOKUMEN S&K (PDF): "pages" = gambar tiap halaman, "pdf" = file asli untuk diunduh */
            docsHeading: "Dokumen S&K / SKB Promo",
            docs: [
              { title: "SKB Promo HORE (Hebat Obral Rame-rame)", period: "1–31 Des 2026", pdf: "promo/2026-12/skb/skb-hore.pdf", pages: ["promo/2026-12/skb/skb-hore-p-1.jpg"] },
              { title: "SKB Promo Shopvaganza 2026", period: "1 Okt–31 Des 2026", pdf: "promo/2026-12/skb/skb-shopvaganza.pdf", pages: ["promo/2026-12/skb/skb-shopvaganza-p-1.jpg", "promo/2026-12/skb/skb-shopvaganza-p-2.jpg", "promo/2026-12/skb/skb-shopvaganza-p-3.jpg", "promo/2026-12/skb/skb-shopvaganza-p-4.jpg", "promo/2026-12/skb/skb-shopvaganza-p-5.jpg"] },
              { title: "SKB Promo 3X Untung – Gratis Voucher 1 Juta", period: "1–11 Des 2026", pdf: "promo/2026-12/skb/skb-3x-untung.pdf", pages: ["promo/2026-12/skb/skb-3x-untung-p-1.jpg", "promo/2026-12/skb/skb-3x-untung-p-2.jpg", "promo/2026-12/skb/skb-3x-untung-p-3.jpg", "promo/2026-12/skb/skb-3x-untung-p-4.jpg"] },
              { title: "S&K Promo Belanja dengan Aplikasi Mitra10", period: "Cara klaim & flow kasir", pdf: "promo/2026-12/skb/skb-promo-aplikasi.pdf", pages: ["promo/2026-12/skb/skb-promo-aplikasi-p-1.jpg", "promo/2026-12/skb/skb-promo-aplikasi-p-2.jpg", "promo/2026-12/skb/skb-promo-aplikasi-p-3.jpg", "promo/2026-12/skb/skb-promo-aplikasi-p-4.jpg"] }
            ]
          }
        },
        { title: "Annual Promotion Booklet", subtitle: "Booklet promosi tahunan", url: "", embed: true },
        /* Folder pricetag/. Untuk Team Leader Sales, Manager (MOD), Store Manager, dan HR (hanya melihat); dijaga juga di database (phj_saya). */
        { title: "Price Tag & POP", subtitle: "Foto PHJ dan POP, sampling, rekap harian", url: "pricetag/", embed: true, atas: true, karyawan: true, color: "#8a5200" }
      ]
    },
    {
      id: "absensi",
      title: "ABSENSI",
      subtitle: "Jadwal, istirahat, dinas luar & pemakaian HP",
      color: "blue",
      icon: "calendar",
      items: [
        /* Aplikasi absensi QR (folder absensi/), tersambung ke database Supabase toko.
           Login: NIK + kata sandi (aktivasi dengan kode dari HR). */
        { title: "Aplikasi Absensi", subtitle: "Scan QR, jadwal, pengajuan & approval", url: "absensi/", embed: true },
        { title: "Schedule", subtitle: "Jadwal kerja saya", url: "absensi/#/jadwal", embed: true },
        { title: "Perubahan Jadwal", subtitle: "Form tukar / ubah jadwal", url: "absensi/#/pengajuan/baru?type=tukar_jadwal", embed: true },
        { title: "Istirahat", subtitle: "Rekap istirahat & keluar hari ini (LP-PK, atasan)", url: "absensi/#/lp?tab=istirahat", embed: true },
        { title: "Dinas Luar", subtitle: "Form izin dinas luar", url: "absensi/#/pengajuan/baru?type=dinas_luar", embed: true },
        { title: "Form Pemakaian HP", subtitle: "Ajukan izin pakai HP", url: "absensi/#/pengajuan/baru?type=pakai_hp", embed: true },
        /* tamu: true = hanya tampil untuk akun tamu, dan menjadi satu-satunya isi menu ABSENSI mereka */
        { title: "Rekap Absensi Bulanan", subtitle: "Kehadiran, terlambat, cuti & sakit per karyawan", url: "aplikasi-sales/rekap-absensi.html", embed: true, tamu: true },
        { title: "Rekap Pemakaian HP", subtitle: "Rekap izin pakai HP hari ini (LP-PK, atasan)", url: "absensi/#/lp?tab=hp", embed: true }
      ]
    },
    {
      id: "odol",
      title: "ODOL",
      subtitle: "Foto & lokasi proyek, One Day One Location",
      color: "red",
      icon: "pin",
      direct: true, // langsung membuka aplikasinya, tanpa daftar sub menu
      items: [
        /* Aplikasi di folder odol/. Staff hanya foto + jenis bangunan; daftar, follow up dan rekap untuk Team Leader ke atas (dijaga database). */
        { title: "Foto Lokasi", subtitle: "Foto bangunan, titik Google Maps tercatat otomatis (ODOL)", url: "odol/", embed: true }
      ]
    },
    {
      id: "upgrade-skill",
      title: "UPGRADE SKILL",
      subtitle: "Materi training & pengembangan tim",
      color: "yellow",
      icon: "skill",
      items: [
        /* materi: isi dikelola dari aplikasi lewat tombol "Upload materi" (Team Leader, Manager, Store Manager), bukan dari file ini.
           Nilainya kode menu di database (upgrade-skill/0081_skill_materi.sql), jangan diubah. */
        { title: "Basic Selling Step", subtitle: "Materi langkah dasar menjual", materi: "basic-selling-step" },
        { title: "Product Knowledge", subtitle: "Materi pengetahuan produk", materi: "product-knowledge" },
        { title: "Video Training", subtitle: "Kumpulan video pelatihan", materi: "video-training" },
        { title: "Quiz & Evaluasi", subtitle: "Tes pemahaman materi", materi: "quiz-evaluasi" }
      ]
    }
  ]
};
