/* Hitungan Simulasi Kasir dan pembaca Report Net Sales Price. Dipakai di browser dan bisa diuji di Node (simulasi/uji.js). */
(function (root) {
  const SITE = '10006', X = () => root.XLSX;
  const EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const pad = n => String(n).padStart(2, '0');
  const str = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
  const num = v => typeof v === 'number' && isFinite(v) ? v : (+String(v == null ? 0 : v).replace(/,/g, '') || 0);
  const r2 = v => Math.round(num(v) * 100) / 100;
  function iso(v) {
    if (typeof v === 'number') { const d = X().SSF.parse_date_code(v); return d ? d.y + '-' + pad(d.m) + '-' + pad(d.d) : null; }
    const m = str(v).match(/^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{2,4})/), b = m ? EN.indexOf(m[2].toLowerCase()) : -1;
    return b < 0 ? null : (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad(b + 1) + '-' + pad(m[1]);
  }
  const L = () => { const a = [], ix = new Map(); return { a, i: (k, v) => { if (!ix.has(k)) { ix.set(k, a.length); a.push(v === undefined ? k : v); } return ix.get(k); } }; };

  /* Report Net Sales Price -> satu kiriman per kategori. Isi: s sub kategori, b brand, p promo [nama, mulai, akhir],
     r = [kode, nama, indeks s, indeks b, harga normal, diskon %, harga net, indeks p, stok, jenis, tingkat]
     jenis 0 = diskon biasa; 1 = Multi Buy, tingkat = [[minimal qty, harga net, 1 bila persennya dipotong report]];
     2 = Mix & Max (harga net hanya bila syarat kombinasi terpenuhi, 100% = gratis); 3 = Total Discount Offer (diskon dari total belanja);
     4 = Discount Amount yang nilainya kosong di report.
     Baris ber-Member ALL berlaku untuk semua pelanggan, jadi ikut dipakai. */
  function olah(wb) {
    const R = X().utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null, blankrows: true });
    const h = R.findIndex((r, i) => i < 20 && r && r.some(c => str(c) === 'Item No') && r.some(c => str(c) === 'Unit Price Including VAT'));
    if (h < 0) throw new Error('File ini bukan Report Net Sales Price.');
    const jd = R.slice(0, h).flat().map(str).join(' '), H = R[h].map(c => str(c).toLowerCase());
    const it = jd.match(/Item: ?(.*?) ?End Date:/); if (it && it[1]) throw new Error('Laporan ini hanya untuk item ' + it[1] + '. Cetak ulang dengan Item dikosongkan.');
    const ed = jd.match(/End Date: ?(\S+)/), d = ed && iso(ed[1]); if (!d) throw new Error('End Date tidak terbaca di judul laporan.');
    const C = {}, K = { st: 'Store', pn: 'Promo Name', ps: 'Starting Date', pe: 'Ending Date', c: 'Category Name', s: 'Sub Category Name', b: 'Brand Name', jp: 'No Promo', nb: 'NB Promo', no: 'Item No', nm: 'Description', mb: 'Member', h: 'Unit Price Including VAT', a: 'Amount', q: 'Quantity Stock' };
    for (const k in K) if ((C[k] = H.indexOf(K[k].toLowerCase())) < 0) throw new Error('Kolom "' + K[k] + '" tidak ditemukan.');
    const by = new Map(); let lain = 0;
    for (const x of R.slice(h + 1)) {
      const no = str(x && x[C.no]); if (!no) continue;
      if (str(x[C.st]) !== SITE) throw new Error('Data ini untuk toko ' + (str(x[C.st]) || '?') + ', bukan ' + SITE + ' Mitra10 Pasar Baru.');
      if (str(x[C.mb]).toUpperCase() !== 'MEMBER' && str(x[C.mb]).toUpperCase() !== 'ALL') { lain++; continue; }
      const kat = str(x[C.c]).toUpperCase(); let o = by.get(kat); if (!o) by.set(kat, o = { s: L(), b: L(), p: L(), r: [], ada: new Set() });
      const hrg = r2(x[C.h]), net = r2(x[C.a]), k = no + '|' + hrg + '|' + net; if (o.ada.has(k)) continue; o.ada.add(k);
      if (!(hrg > 0) || !(net >= 0) || net > hrg) throw new Error('Harga item ' + no + ' tidak wajar (' + hrg + ' / ' + net + ').');
      const p = [str(x[C.pn]), iso(x[C.ps]), iso(x[C.pe])], jp = str(x[C.jp]).toLowerCase(), nb = str(x[C.nb]);
      const j = nb || jp.startsWith('multi buy') ? 1 : /^mix/.test(jp) ? 2 : jp.startsWith('total discount') ? 3 : jp === 'discount amount' && net === hrg ? 4 : 0;
      o.r.push([no, str(x[C.nm]), o.s.i(str(x[C.s])), o.b.i(str(x[C.b])), hrg, r2(100 * (1 - net / hrg)), net, o.p.i(p.join('|'), p), r2(x[C.q]), j, ...(j === 1 ? [tingkat(nb, hrg, net, no)] : [])]);
    }
    if (!by.size) throw new Error('Tidak ada baris harga member yang terbaca.');
    return [...by].map(([kat, o]) => ({ kat, meta: { d, n: new Set(o.r.map(x => x[0])).size, lain }, data: { s: o.s.a, b: o.b.a, p: o.p.a, r: o.r } }));
  }

  // "MultiBuy Promo :Buy 1 = Disc 12 %,Buy 3 = Disc 15 %" (persen) atau "Buy 3 = Disc 117900" (harga per unit)
  function tingkat(nb, hrg, net, no) {
    const T = [...nb.matchAll(/Buy (\d+) = Disc ([\d.]+)( ?%)?/g)].map(m => [+m[1], m[3] ? hrg * (1 - m[2] / 100) : +m[2], !!m[3], +m[2]]);
    if (!T.length || T.length !== (nb.match(/Buy \d/g) || []).length) throw new Error('Promo Multi Buy item ' + no + ' tidak terbaca: ' + nb);
    // persen di teks dipotong ke bilangan bulat; tingkat pertama memakai harga persis dari kolom Amount
    const pecahan = T[0][2] && Math.abs(100 * (1 - net / hrg) - T[0][3]) > 0.02;
    return T.map((t, i) => [t[0], i ? r2(t[1]) : net, i && t[2] && pecahan ? 1 : 0]);
  }
  /* Harga satu unit untuk qty tertentu. x = baris data harga; syarat = true bila syarat promo kombinasi / total belanja terpenuhi. */
  function harga(x, qty, syarat) {
    const h = x[4], biasa = { net: h, disc: 0, ragu: 0 }, d = n => Math.round(1e4 * (1 - n / h)) / 100;
    if (x[9] === 1) { const t = x[10].filter(t => t[0] <= qty).pop(); return t ? { net: t[1], disc: d(t[1]), ragu: t[2] } : biasa; }
    if (x[9] > 1 && !syarat) return biasa;
    return { net: x[6], disc: x[5], ragu: 0 };
  }

  /* POS membulatkan jumlah per baris ke rupiah. Report membulatkan diskon ke 2 desimal, jadi untuk diskon pecahan
     harga net bisa meleset sampai 0,005% dari harga normal: nilainya dikembalikan sebagai "beda". */
  function baris(h, disc, net, qty, ragu) {
    return { normal: Math.round(h * qty), net: Math.round(net * qty), beda: ragu ? Math.ceil(h * qty * 0.01) : Number.isInteger(disc) ? 0 : Math.ceil(h * qty * 0.00005) };
  }
  function total(B) { return B.reduce((t, b) => ({ normal: t.normal + b.normal, net: t.net + b.net, beda: t.beda + b.beda }), { normal: 0, net: 0, beda: 0 }); }

  const hariKe = t => new Date(t + 'T00:00:00Z').getUTCDay();
  const berlaku = (p, t) => p.tgl ? p.tgl.includes(t) : t >= p.dari && t <= p.sampai && (!p.hari || p.hari.includes(hariKe(t)));
  // tanggal berlaku berikutnya setelah t (paling jauh 62 hari), null bila sudah habis
  function berikut(p, t) { let x = Date.parse(t + 'T00:00:00Z'); for (let i = 0; i < 62; i++) { x += 864e5; const s = new Date(x).toISOString().slice(0, 10); if (berlaku(p, s)) return s; } return null; }
  /* Potongan promo bank dihitung dari total setelah diskon barang (urutan di SKB 3X Untung: harga normal - diskon produk - diskon bank).
     cara = "cicilan" | "penuh". Hasil: { pot, sebab } ; sebab kosong bila promo kena. */
  function potongan(p, net, t, cara) {
    if (!berlaku(p, t)) return { pot: 0, sebab: 'tanggal' };
    if (cara && p.bayar !== 'bebas' && p.bayar !== cara) return { pot: 0, sebab: 'cara' };
    if (net < p.min) return { pot: 0, sebab: 'min', kurang: p.min - net };
    return { pot: Math.min(p.maks, Math.round(net * p.persen / 100)), sebab: '' };
  }
  root.KASIR = { olah, harga, baris, total, berlaku, berikut, potongan };
  if (typeof module === 'object' && module.exports) module.exports = root.KASIR;
})(typeof window !== 'undefined' ? window : globalThis);
