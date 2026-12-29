/* Uji hitungan Simulasi Kasir: node simulasi/uji.js [Report Net Sales Price.xlsx] */
const assert = require('assert'), fs = require('fs');
globalThis.XLSX = require('../pustaka/xlsx-0.20.3.full.min.js');
const K = require('./hitung.js'), { PROMO } = require('./promo-bayar.js');
const cari = (b, k, j) => PROMO.filter(p => p.bank === b && (!k || p.kartu === k) && p.jenis === (j || 'kredit'));

// contoh POS 29 Des 2026: Sikawall 2 pcs 48,18%, blender 12,21%, vacuum 80%
const B = [K.baris(214000, 48.18, 110894.8, 2), K.baris(1239000, 12.21, 1087718.1, 1), K.baris(2999000, 80, 599800, 1)], T = K.total(B);
assert.deepEqual(B.map(b => b.net), [221790, 1087718, 599800]);
assert.equal(T.normal, 4666000);
assert(Math.abs(1087755 - B[1].net) <= B[1].beda, 'selisih blender di dalam batas');
assert(Math.abs(1909345 - T.net) <= T.beda, 'total POS di dalam batas');

// promo bank
const cimb = cari('CIMB Niaga')[0], t = '2026-12-29';
assert.deepEqual(K.potongan(cimb, 1909345, t, 'cicilan'), { pot: 0, sebab: 'min', kurang: 90655 });
assert.equal(K.potongan(cimb, 2e6, t, 'cicilan').pot, 100000);
assert.equal(K.potongan(cimb, 20e6, t, 'cicilan').pot, 700000);
assert.equal(K.potongan(cimb, 20e6, t, 'penuh').sebab, 'cara');
assert.equal(K.potongan(cari('BNI', 'Affinity Mitra10')[1], 30e6, '2026-12-12', 'penuh').pot, 1200000);
assert.equal(K.potongan(cari('BTN', 'Prioritas', 'debit')[0], 2e6, t).sebab, 'tanggal');       // Selasa
assert.equal(K.berikut(cari('BTN', 'Prioritas', 'debit')[0], t), '2026-12-30');                  // Rabu
assert.equal(K.berikut(cari('BCA')[0], t), null);
// hari pada booklet cocok dengan kalender: tanggal awal dan akhir periode memang hari promo
for (const p of PROMO) for (const d of p.tgl || [p.dari, p.sampai]) assert(K.berlaku(p, d) || p.bank === 'DBS' || p.bank === 'Bank Mega', p.bank + ' ' + d);

if (process.argv[2]) {
  const O = K.olah(XLSX.read(fs.readFileSync(process.argv[2])));
  for (const o of O) console.log(o.kat, o.meta, 'baris', o.data.r.length, 'KB', Math.round(JSON.stringify(o.data).length / 1024));
  const r = no => O.flatMap(o => o.data.r).filter(x => x[0] === no);
  console.log(r('1100007498'), r('1100006871'), r('1100008992'), O[0].data.p[r('1100007498')[0][7]]);
}
console.log('Semua uji lolos');
