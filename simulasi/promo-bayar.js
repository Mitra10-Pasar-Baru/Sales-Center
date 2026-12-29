/* PROMO PEMBAYARAN untuk Simulasi Kasir. Ganti isi daftar ini setiap bulan, sesuai booklet di menu PROMOTION.
   Sumber sekarang: promo/2026-12/02-hore-promo-bank.jpg (HORE, 1-31 Desember 2026).
   jenis  : "kredit" atau "debit"
   hari   : 0 Minggu, 1 Senin, 2 Selasa, 3 Rabu, 4 Kamis, 5 Jumat, 6 Sabtu. Tidak ditulis = setiap hari dalam periode.
   tgl    : hanya tanggal-tanggal ini (menggantikan dari, sampai, hari)
   min    : minimal belanja, maks : potongan paling besar, persen : besar diskon
   bayar  : "cicilan" = wajib cicilan, "penuh" = full payment, "bebas" = tidak wajib cicilan */
(function (root) {
  const PROMO = [
    { bank: 'BNI', kartu: 'Affinity Mitra10', jenis: 'kredit', tgl: ['2026-12-05', '2026-12-19', '2026-12-26'], min: 5e6, maks: 1e6, persen: 5, bayar: 'bebas' },
    { bank: 'BNI', kartu: 'Affinity Mitra10', jenis: 'kredit', tgl: ['2026-12-12'], min: 5e6, maks: 1.2e6, persen: 5, bayar: 'bebas' },
    { bank: 'BNI', kartu: 'Reguler', jenis: 'kredit', dari: '2026-12-04', sampai: '2026-12-27', hari: [5, 6, 0], min: 3e6, maks: 150e3, persen: 3, bayar: 'cicilan' },
    { bank: 'BNI', kartu: 'Affinity CSA', jenis: 'kredit', dari: '2026-12-04', sampai: '2026-12-27', hari: [5, 6, 0], min: 3e6, maks: 150e3, persen: 3, bayar: 'cicilan' },
    { bank: 'Bank Mega', jenis: 'kredit', dari: '2026-12-12', sampai: '2026-12-13', hari: [6, 0], min: 2e6, maks: 120e3, persen: 6, bayar: 'penuh' },
    { bank: 'Bank Mega', jenis: 'kredit', dari: '2026-12-04', sampai: '2026-12-27', hari: [5, 6, 0], min: 2e6, maks: 100e3, persen: 5, bayar: 'penuh' },
    { bank: 'CIMB Niaga', jenis: 'kredit', dari: '2026-12-25', sampai: '2026-12-31', min: 2e6, maks: 700e3, persen: 5, bayar: 'cicilan' },
    { bank: 'CIMB Niaga', jenis: 'kredit', dari: '2026-12-05', sampai: '2026-12-20', hari: [6, 0], min: 2e6, maks: 300e3, persen: 5, bayar: 'cicilan' },
    { bank: 'BSI', jenis: 'kredit', dari: '2026-12-05', sampai: '2026-12-27', hari: [6, 0], min: 4e6, maks: 300e3, persen: 5, bayar: 'cicilan' },
    { bank: 'Panin', jenis: 'kredit', dari: '2026-12-03', sampai: '2026-12-26', hari: [4, 5, 6], min: 5e6, maks: 300e3, persen: 5, bayar: 'cicilan' },
    { bank: 'Maybank', jenis: 'kredit', dari: '2026-12-04', sampai: '2026-12-27', hari: [5, 6, 0], min: 5e6, maks: 250e3, persen: 5, bayar: 'cicilan' },
    { bank: 'BCA', jenis: 'kredit', dari: '2026-12-12', sampai: '2026-12-27', hari: [6, 0], min: 5e6, maks: 250e3, persen: 5, bayar: 'cicilan', catatan: 'hanya 1.000 transaksi pertama' },
    { bank: 'Permata', jenis: 'kredit', dari: '2026-12-05', sampai: '2026-12-26', hari: [6], min: 2e6, maks: 100e3, persen: 5, bayar: 'cicilan' },
    { bank: 'OCBC', jenis: 'kredit', dari: '2026-12-24', sampai: '2026-12-31', min: 5e6, maks: 250e3, persen: 5, bayar: 'penuh' },
    { bank: 'DBS', jenis: 'kredit', dari: '2026-12-01', sampai: '2026-12-31', hari: [2, 4], min: 6e6, maks: 500e3, persen: 5, bayar: 'cicilan' },
    { bank: 'BRI', jenis: 'kredit', dari: '2026-12-05', sampai: '2026-12-27', hari: [6, 0], min: 15e6, maks: 1e6, persen: 5, bayar: 'bebas' },
    { bank: 'UOB', jenis: 'kredit', dari: '2026-12-05', sampai: '2026-12-27', hari: [6, 0], min: 5e6, maks: 100e3, persen: 2, bayar: 'cicilan' },
    { bank: 'BTN', kartu: 'Prioritas', jenis: 'debit', dari: '2026-12-02', sampai: '2026-12-30', hari: [3, 5], min: 1e6, maks: 200e3, persen: 20, bayar: 'penuh' },
    { bank: 'BTN', kartu: 'Private', jenis: 'debit', dari: '2026-12-02', sampai: '2026-12-30', hari: [3, 5], min: 1e6, maks: 300e3, persen: 20, bayar: 'penuh' },
    { bank: 'BTN', kartu: 'Reguler', jenis: 'debit', dari: '2026-12-09', sampai: '2026-12-11', min: 2e6, maks: 350e3, persen: 18, bayar: 'penuh' },
    { bank: 'BNI', jenis: 'debit', dari: '2026-12-04', sampai: '2026-12-26', hari: [5, 6], min: 5e6, maks: 200e3, persen: 2, bayar: 'penuh' }
  ];
  // Pilihan bank di layar POS. Bank tanpa promo tetap ada supaya jelas potongannya nol.
  const BANK = {
    debit: ['BCA', 'Mandiri', 'BNI', 'CIMB Niaga', 'BRI', 'BTN', 'Permata'],
    kredit: ['BCA', 'Mandiri', 'BNI', 'CIMB Niaga', 'BRI', 'Bank Mega', 'BSI', 'Panin', 'Maybank', 'Permata', 'OCBC', 'DBS', 'UOB']
  };
  root.PROMO_BAYAR = { PROMO, BANK, bulan: ['2026-12'] };
  if (typeof module === 'object' && module.exports) module.exports = root.PROMO_BAYAR;
})(typeof window !== 'undefined' ? window : globalThis);
