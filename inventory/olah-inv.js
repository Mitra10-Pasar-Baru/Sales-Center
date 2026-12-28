/* Pengolah file Excel untuk menu INVENTORY (Stock Terupdate, Lokasi WMS, Outstanding, Replenishment, New Item).
   Dipakai di browser (window.XLSX dari SheetJS) dan bisa diuji di Node (require('xlsx')).
   Workbook dibaca TANPA cellDates: tanggal berupa angka Excel supaya tidak bergeser karena zona waktu. */
(function (root) {
  const SITE = '10006';
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const X = () => root.XLSX || (typeof require === 'function' ? require('xlsx') : null);
  const pad = n => String(n).padStart(2, '0');
  const str = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
  const num = v => typeof v === 'number' && isFinite(v) ? v : (+String(v == null ? 0 : v).replace(/,/g, '') || 0);
  const r2 = v => Math.round(num(v) * 100) / 100;
  // tanggal Excel -> 'YYYY-MM-DD'
  function iso(v) {
    if (typeof v === 'number') { const d = X().SSF.parse_date_code(v); return d ? d.y + '-' + pad(d.m) + '-' + pad(d.d) : null; }
    const m = str(v).match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
    const n = str(v).match(/^(\d{1,2})[-\/ ]([A-Za-z]{3})\w*[-\/ ](\d{4})/); if (n) return n[3] + '-' + pad(EN.indexOf(n[2].toLowerCase()) + 1) + '-' + pad(n[1]);
    return null;
  }
  // waktu cetak laporan dari baris judul, mis. "22 December 2026 08:16:04 AM" / "22-Dec-2026 08:17:02" -> '2026-12-22 08:16'
  function cetak(R, h) {
    for (const r of R.slice(0, h)) for (const c of r || []) {
      const m = str(c).match(/(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4}) (\d{1,2}):(\d{2})(?::\d{2})?(?: ?(AM|PM))?/i);
      if (m && EN.includes(m[2].toLowerCase())) {
        let j = +m[4]; if (/pm/i.test(m[6] || '') && j < 12) j += 12; if (/am/i.test(m[6] || '') && j === 12) j = 0;
        return m[3] + '-' + pad(EN.indexOf(m[2].toLowerCase()) + 1) + '-' + pad(m[1]) + ' ' + pad(j) + ':' + m[5];
      }
    }
    return null;
  }
  const L = () => { const a = [], ix = new Map(); return { a, i: v => { v = str(v); if (!ix.has(v)) { ix.set(v, a.length); a.push(v); } return ix.get(v); } }; };
  function baca(wb) {
    const R = X().utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null, blankrows: true });
    const h = R.findIndex((r, i) => i < 20 && r && r.some(c => str(c) === 'Item No'));
    return { R, h, H: h < 0 ? [] : R[h].map(c => str(c).toLowerCase()) };
  }
  const kol = (H, map) => { const o = {}; for (const k in map) { o[k] = H.indexOf(map[k].toLowerCase()); if (o[k] < 0) throw new Error('Kolom "' + map[k] + '" tidak ditemukan.'); } return o; };
  const cekSite = (v, f) => { if (str(v) !== SITE) throw new Error(f + ': data ini untuk site ' + (str(v) || '?') + ', bukan ' + SITE + ' Mitra10 Pasar Baru.'); };

  /* Stock Qty and Value: satu baris per item. Nilai (harga modal) dipisah di "v" supaya database bisa menahannya. */
  function stok(b) {
    const C = kol(b.H, { st: 'Store Code', c: 'Category Name', s: 'Sub Category Name', b: 'Brand Name', m: 'Master Brand Name', no: 'Item No', nm: 'Item Name', q: 'Quantity', bl: 'Blocked', u: 'UoM', v: 'Value (Cost Amount Actual + Cost Amount Expected)', k: 'Item Class By Value' });
    const lc = L(), ls = L(), lb = L(), lm = L(), lu = L(), r = [], v = []; let q = 0, tv = 0;
    for (const x of b.R.slice(b.h + 1)) { const no = str(x && x[C.no]); if (!no) continue; cekSite(x[C.st], 'Stock Qty and Value');
      r.push([lc.i(x[C.c]), ls.i(x[C.s]), lb.i(x[C.b]), no, str(x[C.nm]), r2(x[C.q]), lu.i(x[C.u]), /yes/i.test(str(x[C.bl])) ? 1 : 0, str(x[C.k]), lm.i(x[C.m])]);
      v.push(Math.round(num(x[C.v]))); q += num(x[C.q]); tv += num(x[C.v]); }
    if (!r.length) throw new Error('Tidak ada baris stok yang terbaca.');
    // d = Stock Date di laporan: laporan tanggal lama (mis. akhir bulan lalu) hanya masuk riwayat pareto
    const t = cetak(b.R, b.h), sd = b.R.slice(0, b.h).flat().map(str).join(' ').match(/Stock Date: (\d{1,2} [A-Za-z]{3}\w* \d{4})/), d = sd ? iso(sd[1]) : t ? t.slice(0, 10) : null;
    if (!d) throw new Error('Tanggal stok (Stock Date) tidak ditemukan di judul laporan.');
    return { key: 'stok', meta: { t, d, n: r.length, q: r2(q) }, data: { t, c: lc.a, s: ls.a, b: lb.a, m: lm.a, u: lu.a, r, v }, info: { n: r.length, q: r2(q), v: tv } };
  }
  /* Stock Warehouse By Location: digabung per item, lalu per lokasi (beberapa lot di lokasi yang sama dijumlah, tanggal terima paling lama). */
  function lokasi(b) {
    const C = kol(b.H, { st: 'Location Id', l: 'Storage Location Id', z: 'Zone Id', c: 'Item Category Description', no: 'Item No', bc: 'Barcode No', nm: 'Item Description', u: 'Base UOM', rd: 'Received Date', ed: 'Expired Date', q: 'Stock On Hand Qty', a: 'Available Qty' });
    const lc = L(), lz = L(), ll = L(), lu = L(), by = new Map(); let n = 0, q = 0, a = 0;
    for (const x of b.R.slice(b.h + 1)) { const no = str(x && x[C.no]); if (!no) continue; cekSite(x[C.st], 'Stock Warehouse By Location');
      let o = by.get(no); if (!o) by.set(no, o = { h: [no, str(x[C.nm]), lc.i(x[C.c]), lu.i(x[C.u]), str(x[C.bc])], l: new Map() });
      const li = ll.i(x[C.l]), zi = lz.i(x[C.z]), k = li + '|' + zi, rd = iso(x[C.rd]), ed = iso(x[C.ed]);
      const e = o.l.get(k); n++; q += num(x[C.q]); a += num(x[C.a]);
      if (!e) o.l.set(k, [li, zi, r2(x[C.q]), r2(x[C.a]), rd, ed]);
      else { e[2] = r2(e[2] + num(x[C.q])); e[3] = r2(e[3] + num(x[C.a])); if (rd && (!e[4] || rd < e[4])) e[4] = rd; if (ed && (!e[5] || ed < e[5])) e[5] = ed; } }
    if (!by.size) throw new Error('Tidak ada baris lokasi yang terbaca.');
    const r = [...by.values()].map(o => [...o.h, [...o.l.values()].sort((x, y) => y[2] - x[2]).map(e => e[5] ? e : e.slice(0, 5))]);
    const t = cetak(b.R, b.h);
    return { key: 'lokasi', meta: { t, n: r.length, q: r2(q) }, data: { t, c: lc.a, z: lz.a, l: ll.a, u: lu.a, r }, info: { n: r.length, baris: n, lok: ll.a.length, q: r2(q), a: r2(a) } };
  }
  /* Transfer Request Status Detail: satu baris per item per TR. */
  function transfer(b) {
    const C = kol(b.H, { o: 'Order No', tr: 'Transfer Request No', od: 'Order Date', sd: 'Shipped Date', s: 'Status', f: 'From Site Name', to: 'To Site Id', by: 'Created By', c: 'Category', no: 'Item No', nm: 'Item Name', sh: 'Shipped Quantity', q: 'Qty Order', nt: 'Notes' });
    const lc = L(), ls = L(), lf = L(), lp = L(), r = []; let sisa = 0, buka = 0;
    for (const x of b.R.slice(b.h + 1)) { const no = str(x && x[C.no]); if (!no) continue; cekSite(x[C.to], 'Transfer Request Status Detail');
      const s = str(x[C.s]), q = r2(x[C.q]), sh = r2(x[C.sh]); if (terbuka(s)) { buka++; sisa += q - sh; }
      r.push([str(x[C.tr]), iso(x[C.od]), iso(x[C.sd]), ls.i(s), lf.i(x[C.f]), lp.i(str(x[C.by]).split('@')[0].replace(/\./g, ' ')), lc.i(x[C.c]), no, str(x[C.nm]), sh, q, str(x[C.nt])]); }
    if (!r.length) throw new Error('Tidak ada baris transfer yang terbaca.');
    const pm = b.R.slice(0, b.h).flat().map(str).join(' ').match(/Order Date: (\S+) to (\S+?),/), per = pm ? [iso(pm[1]), iso(pm[2])] : null, t = cetak(b.R, b.h);
    return { key: 'transfer', meta: { t, n: r.length, buka }, data: { t, per, c: lc.a, s: ls.a, f: lf.a, p: lp.a, r }, info: { n: r.length, buka, sisa: r2(sisa) } };
  }
  /* Replenishment Calculation by Date: satu baris per item. v = Over Stock Value apa adanya, dikoreksi di database (inv_replen_nilai_).
     Urutan kolom r dijelaskan di fungsi database inv_replen_. vd = [nama vendor, lead time setting, rata-rata lead time nyata]. */
  function replen(b) {
    const C = kol(b.H, { st: 'Site No', dt: 'Date', c: 'Item Category', b: 'Item Brand', vd: 'Vendor Name', no: 'Item No', nm: 'Item Name', h: 'Order Day', q: 'Stock On Hand', mn: 'Minimum Stock', mx: 'Maximum Stock', ro: 'Reorder Point',
      av: 'Average Sales', po: 'Outstanding PO', tr: 'Outstanding TR', to: 'Outstanding TO', sg: 'System Suggested Quantity', qp: 'Quantity PO', lt: 'Lead Time', la: 'Highest Avg Lead Time Actual', o: 'Over Stock Qty', v: 'Over Stock Value' });
    const jd = b.R.slice(0, b.h).flat().map(str).join(' '), kt = jd.match(/Category: ([^,]+),/);
    if (kt && !/ALL/i.test(kt[1])) throw new Error('Laporan ini hanya untuk kategori ' + kt[1] + '. Cetak ulang dengan Category (ALL).');
    const HR = ['everyday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const lc = L(), lb = L(), lv = L(), r = [], v = [], ld = [], ada = new Set(); let d = null, po = 0;
    for (const x of b.R.slice(b.h + 1)) { const no = str(x && x[C.no]); if (!no) continue; cekSite(x[C.st], 'Replenishment Calculation by Date');
      if (ada.has(no)) throw new Error('Item ' + no + ' muncul dua kali. Cetak laporan untuk satu tanggal saja.'); ada.add(no);
      d = d || iso(x[C.dt]); const h = HR.indexOf(str(x[C.h]).toLowerCase()), vi = lv.i(x[C.vd]), l = ld[vi] || (ld[vi] = [0, 0, 0]);
      l[0]++; l[1] += num(x[C.lt]); l[2] += num(x[C.la]); if (num(x[C.qp]) > 0) po++;
      r.push([lc.i(x[C.c]), lb.i(x[C.b]), vi, no, str(x[C.nm]), h, ...['q', 'mn', 'mx', 'ro', 'av', 'po', 'tr', 'to', 'sg', 'qp', 'lt', 'la', 'o'].map(k => r2(x[C[k]]))]); v.push(Math.round(num(x[C.v]))); }
    if (!r.length) throw new Error('Tidak ada baris replenishment yang terbaca.');
    if (!d) throw new Error('Tanggal replenishment tidak terbaca.');
    const t = cetak(b.R, b.h) || d + ' 00:00';
    return { key: 'replen', meta: { t, d, n: r.length }, data: { t, d, c: lc.a, b: lb.a, vd: lv.a.map((n, i) => [n, r2(ld[i][1] / ld[i][0]), r2(ld[i][2] / ld[i][0])]), r, v }, info: { n: r.length, vd: lv.a.length, po } };
  }
  /* ABCD Class: hanya baris New Item = Yes. File tidak memuat tanggal laporan: d = First Inbound Date + Item Age. Bila tanggalnya rusak
     (file pernah disimpan ulang dari Excel, nol di depan kode juga hilang), d = tanggal file dan tanggal masuk = d - umur. */
  function abcd(R, h, tf) {
    const H = R[h].map(c => str(c).toLowerCase()), C = kol(H, { st: 'Site Id', no: 'Item No_', nm: 'Description', c: 'Category', js: 'Sales Qty', f: 'First Inbound Date', a: 'Item Age (Stock Date - First Inbound Date)', s: 'Stock Age (Stock Date - Last Inbound Date)', y: 'New Item' });
    const geser = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10), umur = v => str(v) === '' || isNaN(+v) ? null : +v;
    const B = []; for (const x of R.slice(h + 1)) { const no = str(x && x[C.no]); if (!no || /^-+$/.test(no)) continue; cekSite(x[C.st], 'ABCD Class'); if (/^yes$/i.test(str(x[C.y]))) B.push(x); }
    if (!B.length) throw new Error('Tidak ada item bertanda New Item = Yes di file ini.');
    const hit = {}; for (const x of B) { const f = iso(x[C.f]), a = umur(x[C.a]); if (f && f > '2000' && a != null) { const d = geser(f, a); hit[d] = (hit[d] || 0) + 1; } }
    const top = Object.entries(hit).sort((a, b) => b[1] - a[1])[0], asli = !!top && top[1] > B.length / 2, w = new Date(tf || Date.now()), tl = w.getFullYear() + '-' + pad(w.getMonth() + 1) + '-' + pad(w.getDate()), d = asli ? top[0] : tl;
    const lc = L(), r = [], j = [], ada = new Set();
    for (const x of B) { const no = str(x[C.no]).padStart(10, '0'), a = umur(x[C.a]), s = umur(x[C.s]); if (ada.has(no)) throw new Error('Item ' + no + ' muncul dua kali di file ABCD Class.'); ada.add(no);
      r.push([no, str(x[C.nm]), lc.i(x[C.c]), a == null ? null : geser(d, -a), s == null ? null : geser(d, -s)]); j.push(r2(-num(x[C.js])) || 0); }
    const t = d + ' ' + (d === tl ? pad(w.getHours()) + ':' + pad(w.getMinutes()) : '00:00');
    return { key: 'newitem', meta: { t, d, n: r.length }, data: { t, d, c: lc.a, r, j }, info: { n: r.length, asli } };
  }
  const barisAbcd = R => R.findIndex((r, i) => i < 20 && r && r.some(c => str(c) === 'Item No_') && r.some(c => str(c) === 'New Item'));
  // file teks (.csv) dengan pemisah |
  function olahTeks(s, tf) {
    const R = s.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()).map(l => l.split('|')), h = barisAbcd(R);
    if (h < 0) throw new Error('File CSV tidak dikenali. Yang bisa dipakai di sini hanya Report ABCD Class dengan pemisah |.');
    const n = R[h].length; if (R.some((r, i) => i > h && r.length !== n)) throw new Error('Jumlah kolom di file ABCD Class tidak sama di semua baris. Ekspor ulang filenya.');
    return abcd(R, h, tf);
  }
  // status yang barangnya belum keluar dari DC
  const terbuka = s => !/^(closed|cancel|shipment completed)/i.test(s);
  // kenali jenis file dari judul kolomnya
  function olah(wb, tf) {
    const b = baca(wb), h = barisAbcd(b.R); if (h >= 0) return abcd(b.R, h, tf);
    const has = n => b.H.includes(n);
    if (has('reorder point') && has('system suggested quantity')) return replen(b);
    if (has('storage location id')) return lokasi(b);
    if (has('transfer request no') && has('shipped quantity')) return transfer(b);
    if (has('quantity') && has('blocked')) return stok(b);
    throw new Error('File tidak dikenali. Pakai Stock Qty and Value, Report Stock Warehouse By Location, Transfer Request Status Detail, Replenishment Calculation by Date, atau ABCD Class.');
  }
  root.INV = { olah, olahTeks, terbuka, BLN };
  if (typeof module === 'object' && module.exports) module.exports = root.INV;
})(typeof window !== 'undefined' ? window : globalThis);
