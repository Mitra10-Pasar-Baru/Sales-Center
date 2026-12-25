/* Pengolah file Excel untuk Aplikasi Sales & laporan Sales Center.
   Dipakai di browser (window.XLSX dari SheetJS) dan bisa diuji di Node (require('xlsx')).
   Setiap fungsi menerima workbook SheetJS (dibaca dengan {cellDates:true}) dan mengembalikan JSON
   dengan bentuk yang sama seperti yang dibaca halaman. */
(function (root) {
  const ZM = { 'FLOORING AND WALL': 'ZONA 1', 'BATHROOM': 'ZONA 2', 'PLUMBING': 'ZONA 2', 'APPLIANCES': 'ZONA 3', 'KITCHEN': 'ZONA 3',
    'HOUSEWARE & HOBBIES': 'ZONA 3', 'MISCELLANEOUS': 'ZONA 3', 'PAINT AND SUNDRIES': 'ZONA 4', 'BUILDING MATERIAL': 'ZONA 4',
    'ELECTRICAL AND LIGHTING': 'ZONA 5', 'HARDWARE': 'ZONA 5', 'TOOLS': 'ZONA 5', 'DOORS AND WINDOWS': 'ZONA 5' };
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const num = x => (typeof x === 'number' && isFinite(x)) ? Math.round(x) : null;
  const rat = x => (typeof x === 'number' && isFinite(x)) ? Math.round(x * 1e4) / 1e4 : null;
  const rb = x => (typeof x === 'number' && isFinite(x)) ? Math.round(x / 1000) : 0;          // rupiah -> ribu
  const tc = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/\b\w/g, c => c.toUpperCase());
  const nn = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '');                       // kunci nama: huruf saja
  const isId = v => typeof v === 'string' && /^S\d{5}-\d+/.test(v.trim());
  const pad = n => String(n).padStart(2, '0');

  function X() { const x = root.XLSX || (typeof require === 'function' ? require('xlsx') : null); if (!x) throw new Error('Pustaka Excel belum termuat'); return x; }
  function rows(wb, name) {
    const ws = wb.Sheets[name];
    if (!ws) throw new Error('Sheet "' + name + '" tidak ditemukan. Pastikan file yang dipilih benar.');
    // indeks kolom/baris selalu dari A1 (sama seperti di Excel), walau sheet mulai di kolom lain
    const rg = X().utils.decode_range(ws['!ref'] || 'A1');
    const out = X().utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
    const pre = new Array(rg.s.c).fill(null);
    return new Array(rg.s.r).fill(null).map(() => []).concat(rg.s.c ? out.map(r => pre.concat(r)) : out);
  }
  const first = wb => rows(wb, wb.SheetNames[0]);
  const findHead = (R, col0, max = 15) => { for (let i = 0; i < Math.min(max, R.length); i++) if (R[i] && R[i].some(c => typeof c === 'string' && c.trim() === col0)) return i; return -1; };
  const colIdx = (head, name) => head.findIndex(c => typeof c === 'string' && c.replace(/\s+/g, ' ').trim().toLowerCase() === name.toLowerCase());
  function toDate(v) {
    // SheetJS bisa menghasilkan 23:59:48 hari sebelumnya di zona waktu Jakarta: beri toleransi 30 detik
    if (v instanceof Date) { v = new Date(v.getTime() + 3e4); return new Date(v.getFullYear(), v.getMonth(), v.getDate()); }
    if (typeof v === 'number') { const d = X().SSF.parse_date_code(v); return d ? new Date(d.y, d.m - 1, d.d) : null; }
    if (typeof v === 'string') { const m = v.match(/(?<!\d)(\d{1,2})[-\/](\d{1,2})[-\/](\d{4}|\d{2})(?!\d)/); if (m) return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]); }
    return null;
  }
  const iso = d => d ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : null;
  const tgl = d => d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear();

  const isPj = v => /^sales project$/i.test(String(v || '').trim());                        // penanda transaksi Project di Salper & LY BI
  /* Target kontribusi Sales Project (sheet RECAP KPI): batas [Best, Better, Good] untuk toko dan tiap zona, dalam pecahan */
  function targetPj(wb) {
    if (!wb.Sheets['RECAP KPI']) return null;
    const out = {}; let z = 'TOKO';
    const R = rows(wb, 'RECAP KPI');
    R.forEach((r, i) => { const c0 = (r || []).slice(0, 3).findIndex(c => c != null && c !== ''), a = c0 < 0 ? '' : String(r[c0]).trim(), m = a.match(/^zona (\d)$/i); if (m) z = 'ZONA ' + m[1];
      if (/^contribusi sales project$/i.test(a) && !out[z]) { const t = [0, 1, 2].map(j => { const x = String((R[i + j] || [])[c0 + 2] || '').match(/^>\s*(\d+(?:[.,]\d+)?)\s*%$/); return x ? parseFloat(x[1].replace(',', '.')) / 100 : null; });
        if (t.every(v => v != null)) out[z] = t; } });
    return Object.keys(out).length ? out : null;
  }

  /* Data dasar bulan dari KPI: bobot budget harian, target bulan per kategori dan LY harian (sheet LY BI).
     LY dihitung dari transaksi per tanggal, bukan dari kolom LY sheet SALES: di sheet Refresh Invoice tanggal LY
     diambil dari pivot sebelahnya sehingga bisa bergeser dari tanggal TY. */
  function dasar(wb, y, m, days) {
    const out = { w: null, cat: {}, brand: {}, pj: {} };
    const get = k => out.cat[k] = out.cat[k] || {};
    const I = wb.Sheets['INPUT DATA SDS'];
    if (I) {
      const rg = X().utils.decode_range(I['!ref'] || 'A1'); rg.s = { r: 0, c: 0 }; rg.e.r = Math.min(rg.e.r, 60);
      const R = X().utils.sheet_to_json(I, { header: 1, raw: true, defval: null, blankrows: true, range: rg });
      const h = R.findIndex(r => r.includes('STORE') && typeof r[r.indexOf('STORE') + 2] === 'number');
      if (h >= 0) {
        const c = R[h].indexOf('STORE'), w = R[h].slice(c + 2, c + 2 + days).map(v => +v || 0), sum = w.reduce((a, b) => a + b, 0);
        if (w.length === days && Math.abs(sum - 1) < 0.005) out.w = w.map(v => Math.round(v * 1e6) / 1e6);
        let f = null;
        for (const r of R.slice(h + 1)) { const k = r[c], v = r[c + 1];
          if (k === 'BUDGET') f = f ? 'pbm' : 'bm'; else if (f === 'pbm' && /^grand total$/i.test(String(k || '').trim())) break; else if (f && typeof k === 'string' && ZM[k] && typeof v === 'number') get(k)[f] = Math.round(v); }
      }
    }
    if (wb.Sheets['LY BI']) {
      const R = rows(wb, 'LY BI'), h = findHead(R, 'Transaction Date');
      if (h >= 0) {
        const H = R[h], ci = n => colIdx(H, n), K = { d: ci('Transaction Date'), k: ci('Category Description'), t: ci('Type Brand Description'), a: ci('Sales Exclude Tax POS'), b: ci('Item Master Brand'), n: ci('System Receipt No') }, iT = H.findIndex(c => /^transaction source type/i.test(String(c || '').trim()));
        const seen = new Set();
        if (Object.values(K).every(i => i >= 0)) for (const r of R.slice(h + 1)) {
          const d = toDate(r[K.d]); if (!d || typeof r[K.a] !== 'number' || d.getFullYear() !== y - 1 || d.getMonth() !== m) continue;
          const k = String(r[K.k] || '').trim(), c = get(k); if (!c.lyd) for (const f of ['lyd', 'plyd', 'ivd']) c[f] = new Array(days).fill(0);
          const i = d.getDate() - 1; if (i >= days) continue;
          const b = String(r[K.b] || '').trim(), bk = k + '|' + b.toUpperCase(), B = out.brand[bk] = out.brand[bk] || { k, b, lyd: new Array(days).fill(0) };
          B.lyd[i] += r[K.a];
          const nt = String(r[K.n] || '').trim(), sk = k + '|' + i + '|' + nt; if (/^M/.test(nt) && !seen.has(sk)) { seen.add(sk); c.ivd[i]++; } // retur (R...) bukan invoice
          if (iT >= 0 && isPj(r[iT])) { const P = out.pj[k] = out.pj[k] || { d: new Array(days).fill(0) }; P.d[i] += r[K.a]; }
          c.lyd[i] += r[K.a]; if (/^private brand$/i.test(String(r[K.t] || '').trim())) c.plyd[i] += r[K.a];
        }
      }
    }
    for (const k in out.cat) { const c = out.cat[k]; if (c.lyd) { c.lyd = c.lyd.map(Math.round); c.plyd = c.plyd.map(Math.round); } }
    for (const k in out.brand) out.brand[k].lyd = out.brand[k].lyd.map(Math.round);
    for (const k in out.pj) out.pj[k] = out.pj[k].d.map(Math.round);
    return out;
  }

  /* ---------- KPI New Concept (target, penjualan harian, laporan) ---------- */
  function kpi(wb) {
    for (const s of ['SALES', 'SALPER + PROTECTION', 'DAILY SALPER']) if (!wb.Sheets[s]) throw new Error('Ini bukan file KPI New Concept: sheet "' + s + '" tidak ada.');
    const S = rows(wb, 'SALES');
    let m0 = null; for (let i = 0; i < 4 && !m0; i++) for (const c of (S[i] || [])) { const d = toDate(c); if (d && c instanceof Date) { m0 = d; break; } }
    if (!m0) throw new Error('Bulan laporan tidak terbaca di sheet SALES (sel tanggal di baris 2).');
    const y = m0.getFullYear(), m = m0.getMonth(), days = new Date(y, m + 1, 0).getDate(), key = y + '-' + pad(m + 1);
    // penjualan harian per salesperson
    const D = rows(wb, 'DAILY SALPER'); const hd = findHead(D, 'SALES PERSON ID');
    const H = D[hd]; const c1 = H.findIndex(c => c === 1);
    const harian = []; let upto = 0;
    const sp = {}; rows(wb, 'SALPER + PROTECTION').forEach(r => { if (isId(r[1])) sp[r[1].trim()] = r; });
    for (const r of D.slice(hd + 1)) {
      if (!isId(r[1])) continue;
      const id = r[1].trim(), P = sp[id] || [];
      const d = []; for (let k = 0; k < days; k++) { const v = r[c1 + k]; d.push(rb(v)); if (typeof v === 'number' && v !== 0) upto = Math.max(upto, k + 1); }
      const pb = String(r[2] || '').toUpperCase() === 'PRIVATE BRAND';
      harian.push({ id, n: tc(r[3]), t: pb ? 'Private Brand' : 'SPP', b: String(P[4] || (pb ? 'PRIVATE BRAND' : '')).trim().toUpperCase(), k: String(r[4] || P[5] || '').trim(), z: String(r[5] || P[6] || '').trim(), g: rb(r[6] || P[7]), d });
    }
    harian.forEach(p => p.d = p.d.slice(0, upto));
    if (!harian.length) throw new Error('Sheet DAILY SALPER tidak berisi data salesperson.');
    // laporan (sheet SALES baris pertama = MTD)
    const cat = [];
    for (const r of S.slice(4)) { const k = r[3]; if (!k || /total/i.test(k)) break; cat.push({ k, z: ZM[k] || '', a: num(r[4]), b: num(r[5]), ly: num(r[7]), pa: num(r[11]), pb: num(r[12]), ply: num(r[13]), pj: num(r[17]), pjly: num(r[18]), pinv: num(r[26]), pval: num(r[27]), inv: num(r[32]), invly: num(r[33]) }); }
    const D0 = dasar(wb, y, m, days);
    cat.forEach(c => Object.assign(c, D0.cat[c.k] || {}));
    const pbs = {}; if (wb.Sheets['SALPER PB']) rows(wb, 'SALPER PB').forEach(r => { if (isId(r[1])) pbs[r[1].trim()] = r; });
    const spl = Object.values(sp).map(r => {
      const d = { id: r[1].trim(), n: tc(r[3]), t: r[2] === 'PRIVATE BRAND' ? 'PB' : 'SPP', br: String(r[4] || '').trim(), k: r[5], z: r[6], bm: num(r[7]), bmtd: num(r[8]), a: num(r[9]), ipd: rat(r[13]), bs: num(r[14]), ipi: rat(r[15]), upt: num(r[16]),
        prb: num(r[17]), pri: num(r[18]), prv: num(r[19]), pins: num(r[21]), bty: num(r[22]), bly: num(r[25]), bsal: num(r[27]) };
      const p = pbs[d.id]; if (p) Object.assign(d, { pbm: num(p[6]), pbmtd: num(p[7]), pba: num(p[8]) });
      return d;
    });
    const brand = [];
    if (wb.Sheets['MS BRAND']) for (const r of rows(wb, 'MS BRAND').slice(4)) if (r[4] && ((r[5] || 0) !== 0 || (r[6] || 0) !== 0) && typeof r[5] === 'number') brand.push({ k: r[1], z: r[2], b: r[4], ty: num(r[5]), ly: num(r[6]) });
    // LY harian per brand; brand yang baru ada penjualan LY setelah tanggal KPI ikut disimpan (ty/ly 0)
    const BL = D0.brand, bs = new Set();
    brand.forEach(b => { const k = b.k + '|' + String(b.b).trim().toUpperCase(); if (BL[k] && !bs.has(k)) b.lyd = BL[k].lyd; bs.add(k); });
    for (const k in BL) if (!bs.has(k) && BL[k].b) brand.push({ k: BL[k].k, z: ZM[BL[k].k] || '', b: BL[k].b, ty: 0, ly: 0, lyd: BL[k].lyd });
    const per = 'MTD 1–' + upto + ' ' + BULAN[m] + ' ' + y;
    const meta = { y, m: m + 1, days, upto, lab: BLN[m], per }; if (D0.w) meta.w = D0.w;
    return { key, meta, harian, proyek: { ly: D0.pj, tg: targetPj(wb), w: D0.w, days, lab: BLN[m], y }, laporan: { upd: upto + ' ' + BLN[m] + ' ' + y, per, cat, sp: spl, brand } };
  }

  /* ---------- Sales Detail Report / Salper MTD -> penjualan per item per bulan (menu Stok & Analisa Pareto) ----------
     files: daftar workbook atau baris CSV. Penjualan hari ini ikut dihitung, tanggal setelah hari ini tidak. Satu bulan hanya boleh ada di satu file, supaya tidak terhitung dua kali.
     Baris hasil: [no, nama, kategori, sub kategori, master brand, tipe(-1 tidak diketahui, 0, 1 Private, 2 Exclusive), nilai tanpa PPN, qty, qty jual, nilai termasuk PPN] */
  function itemJual(files, today) {
    const t = today || new Date(), td = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    const mo = {}, sc = {}; let tot = 0, lain = 0;
    const nv = v => typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/,/g, '')) || 0;
    const r2 = v => Math.round(v * 100) / 100;
    files.forEach((wb, fi) => {
      const S = (Array.isArray(wb) ? wb : first(wb)).map(r => r || []);
      const h = S.slice(0, 15).findIndex(r => (colIdx(r, 'Receipt Date') >= 0 || colIdx(r, 'Transaction Date') >= 0) && (colIdx(r, 'Item No') >= 0 || colIdx(r, 'Item No.') >= 0));
      if (h < 0) throw new Error('File penjualan harus "Sales Detail Report" (kolom Receipt Date atau Transaction Date).');
      const cs = (...n) => { for (const x of n) { const i = colIdx(S[h], x); if (i >= 0) return i; } return -1; };
      const K = { d: cs('Receipt Date', 'Transaction Date'), no: cs('Item No', 'Item No.'), nm: cs('Item Name', 'Description'), q: cs('Qty', 'Quantity', 'Sales Qty'), inc: cs('Amount Include Sales', 'Amount Inculde Sales', 'Total Sales Incl.PPN'),
        exc: cs('Amount Exclude Sales', 'Total Sales Excl.PPN'), cat: cs('Category'), sub: cs('Sub Category'), mb: cs('Master Brand'), tb: cs('Master Type Brand'), sid: cs('Salescode ID', 'Salesperson ID'), sn: cs('Salescode Name', 'Salesperson Name') };
      for (const [k, n] of [['q', 'Qty / Quantity'], ['exc', 'Amount Exclude Sales'], ['inc', 'Amount Include Sales'], ['cat', 'Category'], ['mb', 'Master Brand']]) if (K[k] < 0) throw new Error('Kolom "' + n + '" tidak ada di file penjualan.');
      for (const r of S.slice(h + 1)) {
        const no = String(r[K.no] == null ? '' : r[K.no]).trim(), d = toDate(r[K.d]); if (!no || !d || d > td) continue;
        const nm = String(r[K.sn] || '').trim(); if (isId(r[K.sid]) && nm && !/^null$/i.test(nm)) sc[nn(nm)] = r[K.sid].trim();
        const ym = d.getFullYear() + '-' + pad(d.getMonth() + 1), M = mo[ym] = mo[ym] || { fi, f: d, l: d, it: new Map() };
        if (M.fi !== fi) throw new Error('Penjualan ' + BLN[d.getMonth()] + ' ' + d.getFullYear() + ' ada di lebih dari satu file. Pilih satu file saja per bulan.');
        if (d < M.f) M.f = d; if (d > M.l) M.l = d;
        const c = String(r[K.cat] || '').trim().toUpperCase(), ex = nv(r[K.exc]), q = nv(r[K.q]);
        if (!ZM[c] || c === 'MISCELLANEOUS') { lain += ex; continue; }   // asuransi, makanan, jasa: di luar pareto
        const tb = String(r[K.tb] || ''), ty = K.tb < 0 ? -1 : /^private/i.test(tb) ? 1 : /^exclusive/i.test(tb) ? 2 : 0;
        let a = M.it.get(no); if (!a) M.it.set(no, a = [no, String(r[K.nm] || '').trim(), c, String(r[K.sub] || '').trim(), String(r[K.mb] || '').trim(), ty, 0, 0, 0, 0]);
        if (a[5] < ty) a[5] = ty; a[6] += ex; a[7] += q; if (q > 0) { a[8] += q; a[9] += nv(r[K.inc]); } tot += ex;
      }
    });
    const bulan = Object.keys(mo).sort().filter(ym => mo[ym].it.size).map(ym => ({ ym, f: iso(mo[ym].f), l: iso(mo[ym].l), r: [...mo[ym].it.values()].map(a => [...a.slice(0, 6), Math.round(a[6]), r2(a[7]), r2(a[8]), Math.round(a[9])]) }));
    if (!bulan.length) throw new Error('Tidak ada penjualan sampai hari ini yang terbaca di file.');
    const [x, y] = [mo[bulan[0].ym].f, mo[bulan[bulan.length - 1].ym].l];
    return { bulan, sc, tot: Math.round(tot), lain: Math.round(lain), sd: tgl(x) + ' s.d. ' + tgl(y), n: new Set(bulan.flatMap(b => b.r.map(z => z[0]))).size };
  }

  /* ---------- Report Outstanding Nota Penjualan ---------- */
  function os(wb, stokObj, people) {
    const R = first(wb); const h = findHead(R, 'NPno');
    if (h < 0) throw new Error('File harus "Report Outstanding Nota Penjualan WMS dan NAV" (kolom NPno).');
    const H = R[h], ci = n => colIdx(H, n);
    const K = { np: ci('NPno'), od: ci('Order Date'), pd: ci('Promised Delievery Date') >= 0 ? ci('Promised Delievery Date') : ci('Promised Delivery Date'), rc: ci('Receipt No'), sn: ci('Sales Person Name'), ty: ci('NPType'), cu: ci('Customer Name'),
      ph: ci('Phone No'), hp: ci('Cellular Phone'), no: ci('Item No'), nm: ci('Item Name'), q: ci('Quantity Base'), oq: ci('Outstanding Qty Base'), sh: ci('Qty Shipped'), w: ci('Status WMS'), cm: ci('Comment'), u: ci('UOM'), um: ci('Status Umur NP'),
      trf: ci('Transfer Request From Code'), trn: ci('Transfer Request NO'), tro: ci('Outstanding Qty Transfer Request'), ven: ci('Vendor name'), pon: ci('Purchase Order No'), poo: ci('Qty Outstanding PO') };
    const price = {}; if (stokObj && stokObj.r) stokObj.r.forEach(x => { if (x[11]) price[x[4]] = x[11]; });
    const ids = Object.assign({}, (stokObj && stokObj.sc) || {}); (people || []).forEach(p => { if (!ids[nn(p.n)]) ids[nn(p.n)] = p.id; });
    const mask = v => { const d = String(v || '').replace(/\D/g, '').replace(/^62/, '0'); return d.length >= 8 ? d.slice(0, 4) + '-xxxx-' + d.slice(-3) : ''; };
    const by = new Map(); let upd = '';
    const t = String((R[0] || [])[0] || ''); const tm = t.match(/(\d{1,2})-(\w{3})-(\d{4})/);
    if (tm) { const mi = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(tm[2].toLowerCase()); upd = tm[3] + '-' + pad(mi + 1) + '-' + pad(tm[1]); }
    for (const r of R.slice(h + 1)) {
      const np = r[K.np]; if (!np) continue;
      let o = by.get(np);
      if (!o) { const sn = String(r[K.sn] || '').replace(/\s+/g, ' ').trim();
        o = { np, rc: r[K.rc], od: iso(toDate(r[K.od])), pd: iso(toDate(r[K.pd])), sid: ids[nn(sn)] || null, sn, ty: r[K.ty], cu: tc(r[K.cu]), ph: mask(r[K.hp] || r[K.ph]), cm: String(r[K.cm] || '').replace(/;\s*$/, '').trim(), um: r[K.um] || '', l: [] };
        by.set(np, o); }
      const no = String(r[K.no] || '').trim(), f = v => typeof v === 'number' ? v : (v == null || v === '' ? 0 : +v || 0);
      o.l.push({ nm: r[K.nm], q: f(r[K.q]), oq: f(r[K.oq]), sh: f(r[K.sh]), w: r[K.w] || '', u: r[K.u] || '', pr: price[no] || 0,
        tr: r[K.trn] ? [String(r[K.trf] || '').trim(), r[K.trn], f(r[K.tro])] : null, po: r[K.pon] ? [r[K.ven] || '', r[K.pon], f(r[K.poo])] : null });
    }
    const list = [...by.values()];
    if (!list.length) throw new Error('Tidak ada nota yang terbaca.');
    return { d: upd || iso(new Date()), n: list };
  }


  /* ---------- tabel bebas (Skema Incentive): sheet pertama apa adanya ---------- */
  function tabel(wb, people) {
    const nm = wb.SheetNames.find(n => { const R = rows(wb, n); return R.some(r => r && r.filter(c => c != null && c !== '').length >= 2); });
    if (!nm) throw new Error('File kosong: tidak ada tabel yang terbaca.');
    const R = rows(wb, nm).map(r => r || []);
    const nS = r => r.filter(c => typeof c === 'string' && c.trim()).length; let h = -1, hb = 1;
    R.slice(0, 20).forEach((r, i) => { if (nS(r) > hb) { hb = nS(r); h = i; } });
    if (h < 0) throw new Error('Baris judul kolom tidak ditemukan (minimal 2 kolom berjudul).');
    const cell = v => v instanceof Date ? iso(toDate(v)) : typeof v === 'number' ? (Math.round(v * 100) / 100) : v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
    let H = R[h].map(c => cell(c));
    const body = R.slice(h + 1).map(r => H.map((_, i) => cell(r[i]))).filter(r => r.some(c => c !== ''));
    let last = H.length; while (last > 0 && !H[last - 1] && body.every(r => r[last - 1] === '')) last--;
    let c0 = 0; while (c0 < last && !H[c0] && body.every(r => r[c0] === '')) c0++;
    H = H.slice(c0, last).map((x, i) => x || 'Kolom ' + (i + 1));
    const find = re => H.findIndex(x => re.test(x));
    const iz = find(/^zona?|zone/i), ik = find(/kategori|category/i), isn = find(/sales.*(name|nama)|nama.*sales|salesperson|sales person|^salper/i);
    const pz = {}; (people || []).forEach(p => pz[nn(p.n)] = p.z);
    const r = body.slice(0, 5000).map(row => { const c = row.slice(c0, last), o = { c };
      let z = iz >= 0 ? String(c[iz]).toUpperCase().replace(/^ZONE?\s*/, 'ZONA ').replace(/^ZONA\s*/, 'ZONA ') : '';
      if (!/^ZONA [1-5]$/.test(z)) z = ik >= 0 ? (ZM[String(c[ik]).toUpperCase()] || '') : '';
      if (isn >= 0 && c[isn]) { o.n = tc(c[isn]); if (!z && pz[nn(c[isn])]) z = pz[nn(c[isn])]; }
      if (z) o.z = z; return o; });
    return { sheet: nm, h: H, r, total: body.length };
  }

  /* ---------- Sales Detail Report By Salesperson (Salper MTD): penjualan harian & MTD ---------- */
  function csvRows(text) {
    const L = text.replace(/^\uFEFF/, '').split(/\r?\n/);
    const sep = (L.find(l => /Receipt Date/i.test(l)) || L[0] || '').includes(';') ? ';' : ',';
    return L.map(l => l.split(sep).map(c => c.replace(/^"(.*)"$/, '$1').trim()));
  }
  /* rekap transaksi Sales Project: kategori (harian), salesperson, struk dan brand */
  function proyek(P, upto, d, a, k, pb, id, no, mb, nm) {
    const c = P.cat[k] = P.cat[k] || { a: 0, pa: 0, d: new Array(upto).fill(0) }; c.a += a; c.d[d - 1] += a; if (pb) c.pa += a;
    const si = !id || /^null$/i.test(id) ? '-' : id, x = P.sp[si] = P.sp[si] || { id: si, n: si === '-' ? 'Tanpa nama sales' : tc(nm), a: 0, k: {}, t: [] };
    x.a += a; x.k[k] = (x.k[k] || 0) + a; if (!x.t.includes(no)) x.t.push(no);
    const t = P.tx[no] = P.tx[no] || { no, d, a: 0, k: {}, s: [] }; t.a += a; t.k[k] = (t.k[k] || 0) + a; if (!t.s.includes(si)) t.s.push(si);
    const bk = k + '|' + mb.toUpperCase(), b = P.brand[bk] = P.brand[bk] || { b: mb, k, a: 0, pb: 0 }; b.a += a; if (pb) b.pb = 1;
  }
  const rnd = o => { for (const i in o) { const x = o[i]; for (const f of ['a', 'pa']) if (x[f] != null) x[f] = Math.round(x[f]); if (Array.isArray(x.d)) x.d = x.d.map(Math.round); if (x.k && typeof x.k === 'object') for (const j in x.k) x.k[j] = Math.round(x.k[j]); } return o; };
  function salper(R, today) {
    R = R.map(r => r || []);
    const h = R.findIndex(r => r.some(c => /^receipt date$/i.test(String(c || '').trim())));
    if (h < 0) throw new Error('Kolom "Receipt Date" tidak ditemukan. Pastikan file adalah Sales Detail Report By Salesperson.');
    const H = R[h].map(c => String(c || '').trim().toLowerCase());
    const col = re => H.findIndex(x => re.test(x));
    const ic = { d: col(/^receipt date$/), ex: col(/amount exclude/), cat: col(/^category$/), tb: col(/master type brand/), id: col(/sales\s*(person|code) id/), no: col(/^receipt no$/), q: col(/^(quantity|qty)$/), mb: col(/^master brand$/), br: col(/^brand$/) };
    const iSrc = col(/^transaction source type|^source type/);
    const iName = col(/sales\s*(person|code) name/);
    for (const k in ic) if (ic[k] < 0) throw new Error('Kolom ' + { no: 'Receipt No', q: 'Quantity', mb: 'Master Brand', br: 'Brand', d: 'Receipt Date', ex: 'Amount Exclude Sales', cat: 'Category', tb: 'Master Type Brand', id: 'Salesperson ID' }[k] + ' tidak ditemukan.');
    const num = v => typeof v === 'number' ? v : parseFloat(String(v || '').replace(/,/g, '')) || 0;
    const dt = v => { if (v instanceof Date) return toDate(v); const m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (!m) return null; let y = +m[3]; if (y < 100) y += 2000; return new Date(y, m[2] - 1, +m[1]); };
    const lines = [];
    let y = 0, m = 0;
    for (const r of R.slice(h + 1)) { const d = dt(r[ic.d]); if (!d) continue;
      if (!y) { y = d.getFullYear(); m = d.getMonth(); }
      if (d.getFullYear() !== y || d.getMonth() !== m) throw new Error('File berisi lebih dari satu bulan. Unggah satu bulan saja (tanggal 1 s.d. hari ini).');
      lines.push([d.getDate(), num(r[ic.ex]), String(r[ic.cat] || '').trim().toUpperCase(), /^private brand$/i.test(String(r[ic.tb] || '').trim()), String(r[ic.id] || '').trim(),
        String(r[ic.no] || '').trim(), num(r[ic.q]), String(r[ic.mb] || '').trim(), /^mitra10 protection$/i.test(String(r[ic.br] || '').trim()), iName < 0 ? '' : String(r[iName] || '').replace(/\s+/g, ' ').trim(), iSrc >= 0 && isPj(r[iSrc])]); }
    if (!lines.length) throw new Error('Tidak ada baris penjualan di file.');
    let upto = Math.max(...lines.map(l => l[0])), cut = 0;
    const t = today || new Date(), kini = y === t.getFullYear() && m === t.getMonth();
    // dihitung sampai dengan hari ini; tanggal setelah hari ini (salah tanggal) dibuang
    if (new Date(y, m, 1) > t) throw new Error('Tanggal di file melewati hari ini. Periksa tanggal di HP atau komputer ini dan isi file.');
    if (kini && upto > t.getDate()) { cut = upto; upto = Math.max(0, ...lines.map(l => l[0]).filter(d => d <= t.getDate())); }
    if (upto < 1) throw new Error('Tidak ada penjualan sampai hari ini di file.');
    const sp = {}, cat = {}, br = {}, sc = new Set(), ss = new Set(), mt = { q: 0, v: 0 }, pj = { cat: {}, sp: {}, tx: {}, brand: {} }; let tot = 0, nul = 0, n = 0;
    // Rumus sama dengan KPI New Concept: invoice = struk berawalan M (retur R tidak dihitung) per tanggal; penjualan zona = kategori di zona salesperson
    for (const [d, a, k, pb, id, no, q, mb, mp, nm, pr] of lines) { if (d > upto) continue; n++; tot += a;
      if (pr) proyek(pj, upto, d, a, k, pb, id, no, mb, nm);
      const z = k === 'MISCELLANEOUS' ? '-' : ZM[k] || '-', inv = /^M/.test(no), rk = d + '|' + no;
      const c = cat[k] = cat[k] || { a: 0, pa: 0, i: 0, d: new Array(upto).fill(0) }; c.a += a; c.d[d - 1] += a / 1000; if (pb) c.pa += a;
      if (inv && !sc.has(k + '|' + rk)) { sc.add(k + '|' + rk); c.i++; }
      const B = br[k + '|' + mb.toUpperCase()] = br[k + '|' + mb.toUpperCase()] || { k, b: mb, z: ZM[k] || '', a: 0 }; B.a += a;
      if (mp) { mt.q += q; mt.v += a; }   // MIPRO seluruh toko (termasuk kasir) untuk insentif SM/DSM
      if (!id || /^null$/i.test(id)) { nul += a; continue; }
      const p = sp[id] = sp[id] || { d: new Array(upto).fill(0), a: 0, pb: 0, i: 0, r: 0, l: 0, q: 0, mi: 0, mv: 0, z: {}, pz: {}, b: {} };
      if (/\b(cashier|kasir)\b/i.test(nm)) p.n = tc(nm);   // kasir tidak ada di KPI, tapi ikut insentif MIPRO
      p.d[d - 1] += a / 1000; p.a += a; if (pb) { p.pb += a; p.pz[z] = (p.pz[z] || 0) + a; }
      if (!ss.has(id + '|' + rk)) { ss.add(id + '|' + rk); p.r++; if (inv) p.i++; }
      p.l++; p.q += q; p.z[z] = (p.z[z] || 0) + a; if (mp) { p.mi += q; p.mv += a; }
      const bk = z + '|' + mb.toUpperCase(); p.b[bk] = (p.b[bk] || 0) + a; }
    const r2 = v => Math.round(v * 100) / 100;
    for (const id in sp) { const p = sp[id]; p.d = p.d.map(r2); p.a = Math.round(p.a); p.pb = Math.round(p.pb); p.mv = Math.round(p.mv); p.q = r2(p.q);
      for (const f of ['z', 'pz', 'b']) for (const k in p[f]) p[f][k] = Math.round(p[f][k]); }
    for (const k in cat) { cat[k].a = Math.round(cat[k].a); cat[k].pa = Math.round(cat[k].pa); cat[k].d = cat[k].d.map(Math.round); }
    return { key: y + '-' + String(m + 1).padStart(2, '0'), y, m: m + 1, lab: BLN[m], upto, cut, kini: kini && upto === t.getDate(), upd: upto + ' ' + BLN[m] + ' ' + y, sp, cat, brand: Object.values(br).map(b => Object.assign(b, { a: Math.round(b.a) })), mipro: { q: Math.round(mt.q), v: Math.round(mt.v) },
      proyek: iSrc < 0 ? null : { upto, upd: upto + ' ' + BLN[m] + ' ' + y, all: Object.fromEntries(Object.entries(cat).map(([k, c]) => [k, c.a])), cat: rnd(pj.cat), sp: Object.values(rnd(pj.sp)), tx: Object.values(rnd(pj.tx)), brand: Object.values(rnd(pj.brand)) }, n, tot: Math.round(tot), nul: Math.round(nul) };
  }
  /* rincian invoice (baris struk) dari file yang sama, untuk panel rincian di laporan.html. Nomor member tidak ikut disimpan.
     item = [[kode, nama, kategori, brand]], sales = [[id, nama]], r = [[tanggal, struk, urutan item, qty, nilai, urutan sales, fl, jam, nota]]; fl: 1 = Private Brand, 2 = MIPRO */
  function struk(R, upto) {
    R = R.map(r => r || []); const h = R.findIndex(r => r.some(c => /^receipt date$/i.test(String(c || '').trim())));
    if (h < 0) throw new Error('Kolom "Receipt Date" tidak ditemukan.');
    const H = R[h].map(c => String(c || '').trim().toLowerCase()), col = re => H.findIndex(x => re.test(x));
    const ic = { d: col(/^receipt date$/), no: col(/^receipt no$/), it: col(/^item no/), nm: col(/^item name$/), q: col(/^(quantity|qty)$/), v: col(/amount exclude/), cat: col(/^category$/), mb: col(/^master brand$/), br: col(/^brand$/), tb: col(/master type brand/), id: col(/sales\s*(person|code) id/), sn: col(/sales\s*(person|code) name/), jam: col(/^time$/), np: col(/^nota penjualan/) };
    for (const k of ['no', 'it', 'nm', 'q', 'v', 'cat', 'mb', 'id']) if (ic[k] < 0) return null;   // format lain: rincian invoice dilewati
    const tx = (r, k) => ic[k] < 0 ? '' : String(r[ic[k]] == null ? '' : r[ic[k]]).replace(/\s+/g, ' ').trim(), num = v => typeof v === 'number' ? v : parseFloat(String(v || '').replace(/,/g, '')) || 0, ks = v => !v || /^null$/i.test(v);
    const I = new Map(), S = new Map(), out = [];
    for (const r of R.slice(h + 1)) { const v0 = r[ic.d]; let d = 0;
      if (v0 instanceof Date) d = toDate(v0).getDate(); else { const m = String(v0 || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) d = +m[1]; }
      const no = tx(r, 'no'); if (!d || d > upto || !no) continue;
      const it = tx(r, 'it') || '-', id = ks(tx(r, 'id')) ? '-' : tx(r, 'id');
      if (!I.has(it)) I.set(it, [I.size, tx(r, 'nm'), tx(r, 'cat').toUpperCase(), tx(r, 'mb').toUpperCase()]);
      if (!S.has(id)) S.set(id, [S.size, id === '-' ? 'Tanpa nama sales' : tc(tx(r, 'sn'))]);
      const jv = ic.jam < 0 ? '' : r[ic.jam], jam = jv instanceof Date ? String(jv.getHours()).padStart(2, '0') + ':' + String(jv.getMinutes()).padStart(2, '0') : /^\d{1,2}:\d\d/.test(tx(r, 'jam')) ? tx(r, 'jam').slice(0, 5) : '';
      const x = [d, no, I.get(it)[0], num(r[ic.q]), Math.round(num(r[ic.v]) * 100) / 100, S.get(id)[0], (/^private brand$/i.test(tx(r, 'tb')) ? 1 : 0) + (/^mitra10 protection$/i.test(tx(r, 'br')) ? 2 : 0), jam];
      const np = tx(r, 'np'); if (!ks(np)) x.push(np); out.push(x); }
    return out.length ? { item: [...I].map(([k, v]) => [k, ...v.slice(1)]), sales: [...S].map(([k, v]) => [k, v[1]]), r: out } : null;
  }
  root.OLAH = { kpi, itemJual, os, tabel, salper, struk, csvRows, ZM, nn };
  if (typeof module === 'object' && module.exports) module.exports = root.OLAH;
})(typeof window !== 'undefined' ? window : globalThis);
