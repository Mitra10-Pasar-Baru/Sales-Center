/* Action plan untuk Team Leader: Excel berisi item terlaris yang stoknya kosong dan item yang tidak laku, lengkap dengan saran aksi.
   Data: aksi_get(zona), urutan kolom dijelaskan di komentar A dan T. Dipakai tombol "Unduh action plan" di pareto.html. */
(function (root) {
  const URL_X = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const HR = ['Setiap hari', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const ZN = { 'ZONA 1': 'Flooring', 'ZONA 2': 'Bathroom, Plumbing', 'ZONA 3': 'Appliances, Kitchen, Houseware', 'ZONA 4': 'Paint, Building Material', 'ZONA 5': 'Electrical, Hardware, Tools, Doors & Windows' };
  const tg = s => s ? +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] : '–', tgl = s => s ? tg(s) + ' ' + s.slice(0, 4) : 'belum diunggah';
  const tc = s => String(s || '').toLowerCase().replace(/(^|[\s(&/-])\w/g, c => c.toUpperCase());
  const hari = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const AK = { jalan: 'Kejar barang yang sudah jalan', order: 'Order: sistem menyarankan', ajukan: 'Ajukan order: belum ada saran sistem', buyer: 'Cek ke buyer: di luar order rutin' };
  const TK = { pajang: 'Pajang: stok hanya di gudang', dorong: 'Dorong jual: promo, bundling atau usul retur', pantau: 'Pantau: barang baru masuk', cari: 'Cari fisik: tidak ada di lokasi WMS' };
  const BARU = 30; // hari: stok yang baru muncul selama ini belum adil dinilai tidak laku

  function susun(d) {
    // A: [kode, nama, brand, kategori, satuan, zona, jual, bulan1, bulan2, bulan3, qty, stok, PO, TR, TO, saran, qty PO sistem, hari order, vendor, sisa TR di DC, ada di replenishment]
    const A = d.a.map(x => { const j = [];
      if (x[20]) { if (x[12] > 0) j.push('PO vendor ' + x[12]); if (x[13] > 0) j.push('TR dari DC ' + x[13]); if (x[14] > 0) j.push('TO dikirim ' + x[14]); } else if (x[19] > 0) j.push('TR dari DC ' + x[19]);
      const sg = Math.max(x[15] || 0, x[16] || 0) || null;
      return { no: x[0], nm: x[1], br: x[2], ct: tc(x[3]), u: x[4] || '', z: x[5], jv: x[6], b: [x[7] || 0, x[8] || 0, x[9] || 0], jq: x[10], q: x[11], jalan: j.join(', '), sg, hr: x[20] ? HR[x[17]] || '' : '', vd: x[18] || '', min: x[11] < 0 ? 'Ya' : '',
        ak: j.length ? AK.jalan : sg ? AK.order : x[20] ? AK.ajukan : AK.buyer }; });
    // T: [kode, nama, brand, kategori, subkategori, satuan, zona, stok, nilai stok, tanggal stok pertama, prioritas, [[lokasi, gudang?], ...]]
    const lok = a => a.slice(0, 3).join(', ') + (a.length > 3 ? ' +' + (a.length - 3) : '');
    const T = d.t.map(x => { const L = x[11] || [], ds = L.filter(l => !l[1]).map(l => l[0]), gd = L.filter(l => l[1]).map(l => l[0]);
      const baru = x[9] > d.awal && hari(x[9], d.stok) <= BARU;
      return { no: x[0], nm: x[1], br: x[2], ct: tc(x[3]), sb: tc(x[4]), u: x[5] || '', z: x[6], q: x[7], v: x[8], sj: tg(x[9]) + (x[9] === d.awal ? ' atau sebelumnya' : ''), pr: x[10], ds: lok(ds), gd: lok(gd),
        ak: baru || !d.lokasi ? (baru ? TK.pantau : TK.dorong) : !L.length ? TK.cari : !ds.length ? TK.pajang : TK.dorong }; });
    return { A, T };
  }

  function buku(d, X) {
    const { A, T } = susun(d), semua = !d.zona, nm = semua ? 'semua zona' : tc(d.zona) + ': ' + ZN[d.zona], per = tg(d.f) + ' sampai ' + tgl(d.l);
    const wb = new X.Workbook(), ws = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    const F = o => ({ name: 'Arial', size: 10, ...o }), fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c }, bgColor: { argb: 'FF' + c } });
    const BIRU = fill('1F4E79'), KUNING = fill('FFF9DB'), GARIS = { bottom: { style: 'thin', color: { argb: 'FFD9DEE4' } } }, N = '#,##0;-#,##0;0', NQ = '#,##0.##;[Red]-#,##0.##;0';
    const KJ = 'Penjualan 3 bulan (Rp)', isian = [['PIC', 14, () => null], ['Status', 10, () => 'Belum'], ['Catatan', 24, () => null]], zona = semua ? [['Zona', 9, x => tc(x.z)]] : [];
    const KA = [['No', 5, (x, i) => i + 1], ...zona, ['Kode item', 13, x => x.no], ['Nama item', 46, x => x.nm, , 1], ['Brand', 18, x => x.br], ['Kategori', 20, x => x.ct], [KJ, 16, x => x.jv, N], ...d.bulan.map((b, i) => [BLN[+b.slice(5) - 1] + ' (Rp)', 13, x => x.b[i], N]),
      ['Qty terjual', 9, x => x.jq, NQ], ['Stok ' + tg(d.stok), 9, x => x.q, NQ], ['Satuan', 8, x => x.u], ['Stok minus, cek fisik', 11, x => x.min], ['Barang jalan', 22, x => x.jalan, , 1], ['Saran order sistem', 10, x => x.sg, N], ['Vendor', 26, x => x.vd, , 1], ['Hari order', 10, x => x.hr], ['Saran aksi', 30, x => x.ak, , 1], ...isian];
    const KT = [['No', 5, (x, i) => i + 1], ...zona, ['Prioritas', 10, x => x.pr], ['Kode item', 13, x => x.no], ['Nama item', 46, x => x.nm, , 1], ['Brand', 20, x => x.br], ['Kategori', 20, x => x.ct], ['Subkategori', 20, x => x.sb], ['Stok ' + tg(d.stok), 9, x => x.q, NQ], ['Satuan', 8, x => x.u],
      ...(d.nilai ? [['Nilai stok (Rp)', 15, x => x.v, N]] : []), ['Ada stok sejak', 21, x => x.sj], ['Lokasi display', 24, x => x.ds, , 1], ['Lokasi gudang', 24, x => x.gd, , 1], ['Saran aksi', 30, x => x.ak, , 1], ...isian];

    function tabel(nama, judul, ket, K, R) {
      const s = wb.addWorksheet(nama, { views: [{ state: 'frozen', ySplit: 4, xSplit: K.findIndex(k => k[0] === 'Nama item') + 1, showGridLines: false }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '4:4' } });
      K.forEach((k, i) => { const c = s.getColumn(i + 1); c.width = k[1]; });
      s.getCell('A1').value = judul; s.getCell('A1').font = F({ size: 14, bold: true }); s.getCell('A2').value = ket; s.getCell('A2').font = F({ color: { argb: 'FF555555' } });
      const h = s.getRow(4); h.height = 32; K.forEach((k, i) => { const c = h.getCell(i + 1); c.value = k[0]; c.font = F({ bold: true, color: { argb: 'FFFFFFFF' } }); c.fill = BIRU; c.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' }; });
      const is = K.findIndex(k => k[0] === 'Status') + 1, f = F();
      R.forEach((x, r) => { const row = s.getRow(r + 5); K.forEach((k, i) => { const c = row.getCell(i + 1), v = k[2](x, r); if (v !== '' && v != null) c.value = v; c.font = f; c.border = GARIS; c.alignment = { vertical: 'top', wrapText: !!k[4] }; if (k[3]) c.numFmt = k[3];
        if (i + 1 >= is - 1) c.fill = KUNING; if (i + 1 === is) c.dataValidation = { type: 'list', allowBlank: false, formulae: ['"Belum,Proses,Selesai"'] }; }); });
      const L = s.getColumn(is).letter, e = 4 + R.length; s.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(e, 4), column: K.length } };
      if (R.length) s.addConditionalFormatting({ ref: `${L}5:${L}${e}`, rules: [['Selesai', 'C6E7CE'], ['Proses', 'FFE3A3']].map(([t, w], i) => ({ type: 'expression', priority: i + 1, formulae: [`${L}5="${t}"`], style: { fill: fill(w) } })) });
      const max = Math.max(e, 5); return n => { const l = s.getColumn(K.findIndex(k => k[0] === n) + 1).letter; return `'${nama}'!$${l}$5:$${l}$${max}`; };
    }
    // Ringkasan dibuat lebih dulu supaya jadi lembar pertama; rumusnya diisi setelah kedua daftar ada
    const ra = tabel('Terlaris stok kosong', 'Item terlaris yang stoknya kosong atau minus, ' + nm, 'Urut penjualan terbesar. Isi kolom kuning: PIC, Status, Catatan.', KA, A);
    const rt = tabel('Tidak laku', `Item yang punya stok tetapi tidak terjual sejak ${tg(d.f)}, ${nm}`, 'Urut prioritas (nilai stok terbesar dulu). Isi kolom kuning: PIC, Status, Catatan.', KT, T);

    [46, 16, 20, 16, 20, 16, 16].forEach((w, i) => { ws.getColumn(i + 1).width = w; }); let r = 0;
    const teks = (s, o = {}) => { ws.mergeCells(++r, 1, r, 7); const c = ws.getCell(r, 1); c.value = s; c.font = F(o); c.alignment = { wrapText: true, vertical: 'top' }; ws.getRow(r).height = (o.size || 0) > 11 ? 22 : 15 * Math.ceil(s.length / 135); };
    const baris = (v, k) => { const w = ws.getRow(++r); v.forEach((x, i) => { const c = w.getCell(i + 1); c.value = x; c.font = F({ bold: !!k, ...(k === 'h' ? { color: { argb: 'FFFFFFFF' } } : {}) }); if (k === 'h') c.fill = BIRU; else c.border = GARIS; if (i) { c.numFmt = '#,##0'; c.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true }; } }); };
    const jml = (R, k) => R.reduce((s, x) => s + (x[k] || 0), 0), rumus = (formula, result) => ({ formula, result });
    // isi = [[label, [rumus, hasil], ...]]; baris Total ditambahkan otomatis
    const blok = (judul, H, isi) => { teks(judul, { size: 12, bold: true }); baris(H, 'h'); const a = r + 1; isi.forEach(x => { const n = r + 1; baris([x[0], ...x.slice(1).map(([f, v]) => rumus(f.replace(/#/g, '$A' + n), v))]); });
      baris(['Total', ...H.slice(1).map((_, i) => { const l = 'BCDEFGH'[i]; return rumus(isi.length ? `SUM(${l}${a}:${l}${r})` : '0', isi.reduce((s, x) => s + x[i + 1][1], 0)); })], 't'); r++; };
    teks('Action plan ' + nm, { size: 15, bold: true });
    teks(`Mitra10 Pasar Baru. Penjualan ${per}. Stok ${tgl(d.stok)}, lokasi ${tgl(d.lokasi)}, replenishment ${tgl(d.replen)}, transfer DC ${tgl(d.transfer)}.`, { color: { argb: 'FF555555' } }); r++;
    if (semua) blok('Per zona', ['Zona', 'Terlaris kosong (item)', 'Penjualannya (Rp)', 'Tidak laku (item)', ...(d.nilai ? ['Nilai stok tidak laku (Rp)'] : []), 'Selesai: terlaris', 'Selesai: tidak laku'], Object.keys(ZN).map(z => { const a = A.filter(x => x.z === z), t = T.filter(x => x.z === z);
      return [tc(z), [`COUNTIF(${ra('Zona')},#)`, a.length], [`SUMIF(${ra('Zona')},#,${ra(KJ)})`, jml(a, 'jv')], [`COUNTIF(${rt('Zona')},#)`, t.length], ...(d.nilai ? [[`SUMIF(${rt('Zona')},#,${rt('Nilai stok (Rp)')})`, jml(t, 'v')]] : []), [`COUNTIFS(${ra('Zona')},#,${ra('Status')},"Selesai")`, 0], [`COUNTIFS(${rt('Zona')},#,${rt('Status')},"Selesai")`, 0]]; }));
    const status = (rg, n) => ['Belum', 'Proses', 'Selesai'].map(s => [`COUNTIFS(${rg('Saran aksi')},#,${rg('Status')},"${s}")`, s === 'Belum' ? n : 0]);
    const per_ = (R, O) => Object.values(O).map(k => [k, R.filter(x => x.ak === k)]).filter(x => x[1].length);
    blok('1. Item terlaris yang stoknya kosong atau minus', ['Saran aksi', 'Jumlah item', 'Penjualan (Rp)', 'Belum', 'Proses', 'Selesai'], per_(A, AK).map(([k, R]) => [k, [`COUNTIF(${ra('Saran aksi')},#)`, R.length], [`SUMIF(${ra('Saran aksi')},#,${ra(KJ)})`, jml(R, 'jv')], ...status(ra, R.length)]));
    blok('2. Item yang punya stok tetapi tidak laku', ['Saran aksi', 'Jumlah item', 'Prioritas Tinggi', ...(d.nilai ? ['Nilai stok (Rp)'] : []), 'Belum', 'Proses', 'Selesai'], per_(T, TK).map(([k, R]) => [k, [`COUNTIF(${rt('Saran aksi')},#)`, R.length], [`COUNTIFS(${rt('Saran aksi')},#,${rt('Prioritas')},"Tinggi")`, R.filter(x => x.pr === 'Tinggi').length], ...(d.nilai ? [[`SUMIF(${rt('Saran aksi')},#,${rt('Nilai stok (Rp)')})`, jml(R, 'v')]] : []), ...status(rt, R.length)]));
    teks('Cara baca', { size: 12, bold: true });
    ['Item terlaris = kelas A, yaitu item teratas yang menyumbang 80% penjualan brand-nya (Master Brand) di seluruh toko.',
      'Stok minus berarti barang terjual melebihi stok di sistem. Cek fisik dan nota indent sebelum order.',
      'Kejar barang yang sudah jalan: sudah ada PO vendor, TR dari DC, atau TO dikirim. Tanyakan kapan tiba, jangan order dua kali.',
      'Cek ke buyer: item tidak ada di file Replenishment, jadi tidak punya saran order. Bisa jadi barang indent, proyek, konsinyasi atau sudah berhenti. Pastikan dulu masih perlu distok.',
      'Prioritas tidak laku: Tinggi = item bernilai terbesar yang bersama-sama mencapai 50% nilai stok tidak laku di zona, Sedang = sampai 80%, Rendah = sisanya.',
      'Pajang: stok hanya tercatat di zona WAREHOUSE, STORAGE atau STAGING. Zona lain di WMS dianggap area display.',
      `Pantau: stok pertama kali tercatat dalam ${BARU} hari terakhir, jadi belum adil dinilai tidak laku.`,
      'Saran aksi dibuat otomatis dari data. Team Leader tetap menentukan tindakan akhirnya.'].forEach(s => teks(s));
    return wb;
  }

  let xP = null;
  const muatX = () => xP || (xP = new Promise((ok, no) => { if (root.ExcelJS) return ok(root.ExcelJS); const s = document.createElement('script'); s.src = URL_X; s.integrity = 'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz'; s.crossOrigin = 'anonymous'; s.onload = () => ok(root.ExcelJS); s.onerror = () => { xP = null; s.remove(); no(new Error('Pembuat Excel belum bisa dimuat. Periksa internet, lalu coba lagi.')); }; document.head.append(s); }));
  async function unduh(zona) {
    const [d, X] = await Promise.all([root.SALES.rpc('aksi_get', { p_zona: zona || null }), muatX()]);
    const b = await buku(d, X).xlsx.writeBuffer(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = `Action Plan ${d.zona ? tc(d.zona) : 'Semua Zona'} ${tgl(d.stok)}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); return { a: d.a.length, t: d.t.length, nama: a.download };
  }
  root.AKSI = { unduh, buku, susun };
  if (typeof module === 'object' && module.exports) module.exports = root.AKSI;
})(typeof window !== 'undefined' ? window : globalThis);
