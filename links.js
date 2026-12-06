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
      subtitle: "Dashboard, target & achievement sales",
      color: "blue",
      icon: "chart",
      items: [
        { title: "Dashboard Sales Person", subtitle: "Actual sales per sales person", url: "", embed: true },
        { title: "Target", subtitle: "Target sales toko & per orang", url: "", embed: true },
        { title: "Item Fokus", subtitle: "Daftar item fokus bulan berjalan", url: "", embed: true },
        { title: "Target Master Brand", subtitle: "Target per master brand", url: "", embed: true },
        { title: "Growth Master Brand", subtitle: "Pertumbuhan per master brand", url: "", embed: true },
        { title: "Target PB", subtitle: "Target private brand", url: "", embed: true },
        { title: "Growth PB", subtitle: "Pertumbuhan private brand", url: "", embed: true },
        { title: "Achievement", subtitle: "Pencapaian vs target", url: "", embed: true },
        { title: "Outstanding Sales by Sales Person", subtitle: "Order outstanding per sales person", url: "", embed: true },
        { title: "Rekap MIPRO", subtitle: "Rekap penjualan MIPRO", url: "", embed: true },
        { title: "Skema Incentive Sales", subtitle: "Skema & ketentuan insentif", url: "", embed: true }
      ]
    },
    {
      id: "inventory",
      title: "INVENTORY",
      subtitle: "Stok, lokasi WMS & outstanding",
      color: "red",
      icon: "box",
      items: [
        { title: "Stock Terupdate", subtitle: "Posisi stok terbaru", url: "", embed: true },
        { title: "Lokasi WMS", subtitle: "Cari lokasi barang di WMS", url: "", embed: true },
        { title: "Outstanding", subtitle: "PO / transfer / order outstanding", url: "", embed: true }
      ]
    },
    {
      id: "promotion",
      title: "PROMOTION",
      subtitle: "Booklet & informasi promo",
      color: "yellow",
      icon: "tag",
      items: [
        { title: "Monthly Promotion Booklet", subtitle: "Booklet promosi bulanan", url: "", embed: true },
        { title: "Annual Promotion Booklet", subtitle: "Booklet promosi tahunan", url: "", embed: true }
      ]
    },
    {
      id: "absensi",
      title: "ABSENSI",
      subtitle: "Jadwal, istirahat & dinas luar",
      color: "blue",
      icon: "calendar",
      items: [
        { title: "Schedule", subtitle: "Jadwal kerja karyawan", url: "", embed: true },
        { title: "Perubahan Jadwal", subtitle: "Form tukar / ubah jadwal", url: "", embed: true },
        { title: "Istirahat", subtitle: "Pencatatan jam istirahat", url: "", embed: true },
        { title: "Dinas Luar", subtitle: "Form izin dinas luar", url: "", embed: true }
      ]
    },
    {
      id: "pemakaian-hp",
      title: "PEMAKAIAN HP",
      subtitle: "Pencatatan penggunaan HP",
      color: "red",
      icon: "phone",
      items: [
        { title: "Form Pemakaian HP", subtitle: "Input pemakaian HP", url: "", embed: true },
        { title: "Rekap Pemakaian HP", subtitle: "Rekap per karyawan", url: "", embed: true }
      ]
    },
    {
      id: "upgrade-skill",
      title: "UPGRADE SKILL",
      subtitle: "Materi training & pengembangan tim",
      color: "yellow",
      icon: "skill",
      items: [
        { title: "Basic Selling Step", subtitle: "Materi langkah dasar menjual", url: "", embed: true },
        { title: "Product Knowledge", subtitle: "Materi pengetahuan produk", url: "", embed: true },
        { title: "Video Training", subtitle: "Kumpulan video pelatihan", url: "", embed: true },
        { title: "Quiz & Evaluasi", subtitle: "Tes pemahaman materi", url: "", embed: true }
      ]
    }
  ]
};
