/* Halaman Replenishment (menu INVENTORY): ringkasan, pareto stockout, perlu diorder, stok berlebih, vendor.
   Data: inv_get('replen'), urutan kolom dijelaskan di fungsi database inv_replen_. Alamat: #replenishment/<bagian>. */
window.REPLEN = ({ esc, tc, nf, rp, fd, st, kartu }) => {
  const HR = ['Setiap hari', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const ZN = { 1: 'Flooring', 2: 'Bathroom, Plumbing', 3: 'Appliances, Kitchen, HH', 4: 'Paint, Building Mat.', 5: 'Elec, HW, Tools, D&W' };
  const ZK = { 'FLOORING AND WALL': 1, BATHROOM: 2, PLUMBING: 2, APPLIANCES: 3, KITCHEN: 3, 'HOUSEWARE & HOBBIES': 3, 'PAINT AND SUNDRIES': 4, 'BUILDING MATERIAL': 4, 'ELECTRICAL AND LIGHTING': 5, HARDWARE: 5, TOOLS: 5, 'DOORS AND WINDOWS': 5 };
  const TB = [['', 'Ringkasan'], ['stockout', 'Pareto stockout'], ['order', 'Perlu diorder'], ['berlebih', 'Stok berlebih'], ['vendor', 'Vendor']];
  let D = null, I = [], IX = new Map(), KINI = 0;
  // l: 1 = pareto stockout, 2 = perlu diorder
  function data(d) {
    if (D === d) return; D = d; const [y, m, t] = d.d.split('-').map(Number); KINI = new Date(y, m - 1, t).getDay() || 7;
    I = d.r.map((x, i) => { const o = { no: x[3], nm: x[4], ct: d.c[x[0]], br: d.b[x[1]], vi: x[2], vd: d.vd[x[2]][0], hr: x[5], q: x[6], mn: x[7], mx: x[8], rop: x[9], av: x[10], po: x[11], tr: x[12], to: x[13], sg: x[14], qp: x[15], lt: x[16], la: x[17], ov: x[18], par: x[19], jual: x[20], ovv: d.v ? +d.v[i] || 0 : null, jl: d.j ? d.j[i] : null, i };
      o.z = ZK[o.ct] || 0; o.jln = o.po + o.tr + o.to; o.l = !o.par ? 0 : o.q <= 0 ? 1 : o.q <= o.rop && !o.jln ? 2 : 0; o.cov = o.av > 0 && o.q > 0 ? o.q / o.av : null; return o; });
    IX = new Map(I.map(x => [x.no, x]));
  }
  const mandek = x => x.l === 2 && !x.sg;
  const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
  const cocok = x => (!st.z || x.z === +st.z) && (!st.v || x.vd === st.v) && (!st.h || x.hr === +st.h || x.hr === 0) && st.q.toLowerCase().split(/\s+/).every(w => (x.no + ' ' + x.nm + ' ' + x.br + ' ' + x.vd).toLowerCase().includes(w));
  const per = () => D.f ? fd(D.f).replace(/ \d{4}$/, '') + ' s.d. ' + fd(D.l) : '', sejak = () => D.f ? 'sejak ' + fd(D.f).replace(/ \d{4}$/, '') : '';
  const hari = x => x.cov == null ? '' : x.cov < 1 ? 'kurang dari 1 hari' : x.cov > 999 ? 'lebih dari 999 hari' : nf(Math.round(x.cov)) + ' hari';
  const B = (t, k) => `<span class="badge${k ? ' b-' + k : ''}">${t}</span> `;
  const jalan = x => (x.po ? B('PO vendor ' + nf(x.po), 'ok') : '') + (x.tr ? B('TR dari DC ' + nf(x.tr), 'ok') : '') + (x.to ? B('TO dikirim ' + nf(x.to), 'ok') : '');
  const saran = x => x.qp ? B(`Diorder sistem ${fd(D.d).replace(/ \d{4}$/, '')}: ${nf(x.qp)}`, 'ok') : x.sg ? B('Saran sistem ' + nf(x.sg)) : '';
  const kepala = x => `<b>${esc(x.nm)}</b><span class="m">${esc(x.no)} · ${esc(tc(x.vd))} · order ${HR[x.hr] || '–'}</span>`;
  const stats = a => `<div class="stats">${a.filter(Boolean).map(x => `<button type="button" ${x[3]}><span>${x[0]}</span><b>${x[1]}</b><small>${x[2] || ''}</small></button>`).join('')}</div>`;
  const kF = v => `data-f="${v}" aria-pressed="${st.f === v}"`, kS = v => `data-s="${v}" aria-pressed="${st.s === v}"`;
  const perJual = R => { if (D.j && st.s === 'jl') R.sort((a, b) => b.jl - a.jl); };
  const chips = a => `<div class="chips">${a.map(([v, l]) => `<button data-f="${v}" aria-pressed="${st.f === v}">${l}</button>`).join('')}</div>`;
  let LR = null; const daftar = (R, row) => (LR = R, 0) || `<p class="count">${nf(R.length)} item${st.s === 'jl' ? ', urut penjualan terbesar' : st.s === 'nilai' ? ', urut nilai kelebihan terbesar' : ''}</p>` + (R.length ? `<ul class="list">${R.slice(0, st.lim).map(x => `<li><button data-no="${esc(x.no)}">${row(x)}</button></li>`).join('')}</ul>${R.length > st.lim ? `<button class="more" data-more>Tampilkan ${nf(Math.min(100, R.length - st.lim))} lagi</button>` : ''}` : '<p class="nodata">Tidak ada item yang cocok dengan filter ini.</p>');
  const saring = (A, F) => ({ R: A.filter(F[st.f] || F['']), n: k => nf(A.filter(F[k]).length) });

  const V = {
    ''() {
      const R = I.filter(cocok), h = R.filter(x => x.l === 1), o = R.filter(x => x.l === 2), b = R.filter(x => x.ov > 0), mati = b.filter(x => !x.jual).length;
      const zs = [1, 2, 3, 4, 5].filter(z => !st.z || z === +st.z).map(z => { const bz = b.filter(x => x.z === z); return { z, h: h.filter(x => x.z === z).length, o: o.filter(x => x.z === z).length, b: D.v ? sum(bz, 'ovv') : bz.length }; });
      const mx = k => Math.max(1, ...zs.map(x => x[k])), M = { h: mx('h'), o: mx('o'), b: mx('b') };
      const bar = (v, m, c, t) => `<span><span class="num">${t}</span><i class="bar" style="width:${Math.max(0, v / m * 100)}%;background:${c}"></i></span>`;
      const hs = [1, 2, 3, 4, 5, 6, 7].map(d => [d, o.filter(x => x.hr === d).length]).filter(x => x[0] < 6 || x[1]), dm = Math.max(1, ...hs.map(x => x[1]));
      return `<div class="do"><a class="do-a" href="#replenishment/stockout"><strong>Pareto stockout</strong><b>${nf(h.length)}</b><span>${nf(h.filter(x => !x.jln).length)} item belum ada PO atau transfer</span></a>
        <a class="do-o" href="#replenishment/order"><strong>Perlu diorder</strong><b>${nf(o.length)}</b><span>${nf(o.filter(mandek).length)} item tidak disarankan sistem</span></a>
        <a class="do-t" href="#replenishment/berlebih"><strong>Stok berlebih</strong><b>${D.v ? rp(sum(b, 'ovv')) : nf(b.length)}</b><span>${D.v ? nf(b.length) + ' item, ' : ''}${nf(mati)} item tidak terjual ${sejak()}</span></a></div>
      <h2>Per zona</h2><p class="m">Tekan zona untuk memfilter seluruh report.</p>
      <div class="zone zh"><span>Zona</span><span>Pareto stockout</span><span>Perlu diorder</span><span>Berlebih</span></div>
      <ul class="list">${zs.map(x => `<li><button class="zone" data-set="z" data-val="${st.z ? '' : x.z}"><span><b>Zona ${x.z}</b><span class="m">${esc(ZN[x.z])}</span></span>${bar(x.h, M.h, '#c62828', nf(x.h))}${bar(x.o, M.o, '#dfa347', nf(x.o))}${bar(x.b, M.b, '#0b6b74', D.v ? rp(x.b).replace('Rp ', '') : nf(x.b))}</button></li>`).join('')}</ul>
      <h2>Kapan item perlu diorder masuk jadwal</h2><p class="m">Jumlah item "Perlu diorder" menurut hari order. Data hari ${HR[KINI]}, ${fd(D.d)}.</p>
      <div class="days" style="grid-template-columns:repeat(${hs.length},minmax(0,1fr))">${hs.map(([d, n]) => `<button data-set="h" data-val="${d}" data-ke="order" class="${d === KINI ? 'now' : ''}" aria-label="${HR[d]}, ${n} item"><b>${nf(n)}</b><i style="height:${n / dm * 95}px"></i><span>${HR[d]}</span></button>`).join('')}</div>`;
    },
    stockout() {
      const { R, n } = saring(I.filter(x => x.l === 1 && cocok(x)), { '': () => 1, tak: x => !x.jln, ada: x => x.jln, min: x => x.q < 0 });
      R.sort((a, b) => !!a.jln - !!b.jln || a.i - b.i); perJual(R);
      return chips([['', `Semua (${n('')})`], ['tak', `Belum ada barang jalan (${n('tak')})`], ['ada', `Barang jalan (${n('ada')})`], ['min', `Stok minus (${n('min')})`]]) +
        stats([['Pareto stockout', nf(R.length), 'item', kF('')], D.j && ['Penjualan item ini', rp(sum(R, 'jl')), per(), kS('jl')], ['Belum ada barang jalan', nf(R.filter(x => !x.jln).length), 'item', kF('tak')]]) +
        daftar(R, x => `<span>${kepala(x)}${jalan(x) || B('Belum ada PO atau transfer', 'bad')}${saran(x)}</span><span class="q"><b class="neg">${nf(x.q)}</b>${D.j ? `<span class="m">jual ${rp(x.jl)}</span>` : ''}</span>`);
    },
    order() {
      const { R, n } = saring(I.filter(x => x.l === 2 && cocok(x)), { '': () => 1, kini: x => x.hr === KINI || x.hr === 0, tujuh: x => x.cov != null && x.cov <= 7, mandek, sys: x => x.qp }); perJual(R);
      return chips([['', `Semua (${n('')})`], ['kini', `Jadwal ${HR[KINI]} (${n('kini')})`], ['tujuh', `Cukup 7 hari atau kurang (${n('tujuh')})`], ['mandek', `Tidak disarankan sistem (${n('mandek')})`], ['sys', `Sudah diorder sistem (${n('sys')})`]]) +
        (st.f === 'mandek' ? '<p class="note warn">Stok item ini sudah di titik order, tetapi sistem menyarankan 0. Biasanya karena stok sudah sama dengan atau di atas stok maksimum, jadi setting maksimumnya perlu ditinjau.</p>' : '') +
        stats([['Perlu diorder', nf(R.length), 'item', kF('')], D.j && ['Penjualan item ini', rp(sum(R, 'jl')), per(), kS('jl')], ['Sudah diorder sistem', nf(R.filter(x => x.qp).length), 'item, ' + fd(D.d), kF('sys')]]) +
        daftar(R, x => `<span>${kepala(x)}${mandek(x) ? B('Saran sistem 0, maks ' + nf(x.mx), 'bad') : saran(x)}</span><span class="q"><b>${nf(x.q)}</b><span class="m">titik order ${nf(x.rop)}</span>${hari(x) ? `<span class="m">cukup ${hari(x)}</span>` : ''}</span>`);
    },
    berlebih() {
      const { R, n } = saring(I.filter(x => x.ov > 0 && cocok(x)), { '': () => 1, mati: x => !x.jual, par: x => x.par, jalan: x => x.jln });
      R.sort((a, b) => D.v ? b.ovv - a.ovv : b.ov - a.ov);
      return chips([['', `Semua (${n('')})`], ['mati', `Tidak terjual ${sejak()} (${n('mati')})`], ['par', `Barang pareto (${n('par')})`], ['jalan', `Masih ada barang jalan (${n('jalan')})`]]) +
        (st.f === 'par' ? '<p class="note warn">Barang pareto yang melebihi maksimum belum tentu bermasalah. Bisa jadi stok maksimumnya terlalu kecil. Lihat berapa hari stoknya cukup.</p>' : '') +
        stats([['Stok berlebih', nf(R.length), 'item', kF('')], D.v && ['Nilai kelebihan', rp(sum(R, 'ovv')), 'harga modal', kS('nilai')], D.v ? ['Tidak terjual', rp(sum(R.filter(x => !x.jual), 'ovv')), sejak(), kF('mati')] : ['Tidak terjual', nf(R.filter(x => !x.jual).length), 'item ' + sejak(), kF('mati')]]) +
        daftar(R, x => `<span>${kepala(x)}${!x.jual ? B('Tidak terjual ' + sejak(), 'bad') : x.par ? B('Pareto', 'ok') : ''}${jalan(x)}</span><span class="q"><b>${D.v ? rp(x.ovv) : '+' + nf(x.ov)}</b><span class="m">lebih ${nf(x.ov)} dari stok ${nf(x.q)}</span>${hari(x) ? `<span class="m">cukup ${hari(x)}</span>` : ''}</span>`);
    },
    vendor() {
      const by = new Map(); I.filter(cocok).forEach(x => { const a = by.get(x.vi); a ? a.push(x) : by.set(x.vi, [x]); });
      const R = [...by].map(([i, a]) => { const [v, lt, la] = D.vd[i], b = a.filter(x => x.ov > 0); return { v, lt, la, d: la - lt, h: a.filter(x => x.l === 1).length, o: a.filter(x => x.l === 2).length, n: b.length, b: D.v ? sum(b, 'ovv') : b.length }; });
      const S = { '': (a, b) => b.h + b.o - a.h - a.o || b.b - a.b, lt: (a, b) => b.d - a.d, ov: (a, b) => b.b - a.b }; R.sort(S[st.f] || S['']);
      return chips([['', 'Paling banyak stockout dan perlu order'], ['lt', 'Paling terlambat'], ['ov', 'Kelebihan terbesar']]) +
        `<p class="count">${nf(R.length)} vendor. Lead time nyata adalah rata-rata item vendor itu, dari kolom Highest Avg Lead Time Actual.</p>` +
        (R.length ? `<ul class="list">${R.map(v => `<li><button data-set="v" data-val="${esc(v.v)}" data-ke="${v.o ? 'order' : v.h ? 'stockout' : 'berlebih'}"><span><b>${esc(tc(v.v))}</b><span class="m">Lead time ${nf(v.lt)} hari, nyata ${nf(Math.round(v.la * 10) / 10)} hari</span>${v.d >= 1 ? B(nf(Math.round(v.d * 10) / 10) + ' hari lebih lama', v.d > 7 ? 'bad' : 'warn') : B('Sesuai lead time', 'ok')}</span><span class="q"><b>${nf(v.h + v.o)}</b><span class="m">${nf(v.h)} stockout, ${nf(v.o)} perlu order</span><span class="m">berlebih ${D.v ? rp(v.b) : nf(v.n) + ' item'}</span></span></button></li>`).join('')}</ul>` : '<p class="nodata">Tidak ada vendor yang cocok dengan filter ini.</p>');
    }
  };
  const opt = (v, l, s) => `<option value="${esc(v)}"${String(s) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;
  function halaman(d, sub) {
    data(d); LR = null; const vs = [...new Set(I.map(x => x.vd))].sort();
    return `<nav class="tabs" aria-label="Bagian report">${TB.map(([k, l]) => `<a href="#replenishment${k ? '/' + k : ''}"${k === sub ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
    <div class="filters"><input type="search" id="q" placeholder="Cari kode, nama, brand" aria-label="Cari kode, nama, brand" value="${esc(st.q)}" autocomplete="off"><select id="z" aria-label="Zona">${opt('', 'Semua zona', st.z)}${[1, 2, 3, 4, 5].map(z => opt(z, 'Zona ' + z, st.z)).join('')}</select><select id="v" aria-label="Vendor">${opt('', 'Semua vendor', st.v)}${vs.map(v => opt(v, tc(v), st.v)).join('')}</select><select id="h" aria-label="Hari order">${opt('', 'Semua hari order', st.h)}${[1, 2, 3, 4, 5, 6, 7].map(h => opt(h, HR[h], st.h)).join('')}</select></div>` +
      (D.np ? '' : '<p class="note warn">Data penjualan item belum ada, jadi item pareto belum bisa ditentukan. Unggah Salper MTD di menu Sales Center.</p>') + V[sub]() +
      `<div class="src"><p><b>Cara membaca</b></p><ul class="up"><li><b>Pareto</b>: ${nf(D.np)} item penyumbang 80% penjualan di file replenishment${D.f ? ', ' + per() : ''}.</li><li><b>Pareto stockout</b>: item pareto dengan stok nol atau minus.</li><li><b>Perlu diorder</b>: item pareto dengan stok di titik order atau di bawahnya, tanpa PO atau transfer yang jalan.</li><li><b>Stok berlebih</b>: stok di atas maksimum.${D.v ? ' Nilainya dihitung dari harga modal per unit, karena kolom Over Stock Value dari ERP terlalu besar.' : ''}</li><li>Barang konsinyasi dan item di luar replenishment rutin tidak termasuk.</li></ul></div>`;
  }
  // potongan untuk panel rincian item
  function rinci(no) {
    const x = D && IX.get(no); if (!x) return '';
    const top = Math.max(x.q, x.mx, x.rop, 1) * 1.08, p = v => Math.max(0, v) / top * 100, lab = (v, t, y) => `<s style="left:${p(v)}%"></s><span style="${y};${p(v) > 55 ? `right:${100 - p(v)}%` : `left:${p(v)}%`}">${t} ${nf(v)}</span>`;
    const n = x.l === 1 ? x.jln ? `Stok kosong, ${nf(x.jln)} sedang jalan. Pantau kedatangannya.` : x.qp ? `Stok kosong. Sistem sudah membuat order ${nf(x.qp)} pada ${fd(D.d)}.` : 'Stok kosong dan belum ada barang jalan. Perlu dibuatkan order.' : mandek(x) ? `Stok di titik order, tetapi sistem menyarankan 0. Stok maksimumnya hanya ${nf(x.mx)}, perlu ditinjau.` : x.l === 2 ? x.qp ? `Stok di titik order. Sistem sudah membuat order ${nf(x.qp)} pada ${fd(D.d)}.` : `Stok sudah di titik order dan belum ada barang jalan. Jadwal order ${HR[x.hr]}.` : !x.jual ? `Berlebih dan tidak terjual ${sejak()}. Pertimbangkan promo atau retur ke vendor.` : 'Stok melebihi maksimum.';
    const vs = I.filter(y => y.vi === x.vi), tgl = fd(D.d), jual = D.j && x.av ? [['Rata-rata jual per hari', nf(x.av)]] : [];
    const kv = [['Stok saat replenishment', nf(x.q), [['Stok ' + tgl, nf(x.q)], ['Stok minimum', nf(x.mn)], ['Titik order', nf(x.rop)], ['Stok maksimum', nf(x.mx)]]], ['Cukup untuk', hari(x) || '–', [['Stok', nf(x.q)], ['Rata-rata jual per hari', nf(x.av)], ['Stok ÷ rata-rata jual', hari(x) || '–']]],
      ['Rata-rata jual per hari', nf(x.av), [['Dari file replenishment', nf(x.av)], ['Perkiraan per minggu', nf(x.av * 7)], ['Perkiraan per 30 hari', nf(x.av * 30)]]], D.j && ['Penjualan ' + per(), rp(x.jl), [['Penjualan tanpa PPN', rp(x.jl)], ...jual, ['Barang pareto', x.par ? 'Ya' : 'Tidak']]],
      ['PO vendor', nf(x.po), [['PO vendor', nf(x.po)], ['TR dari DC', nf(x.tr)], ['TO dikirim', nf(x.to)], ['Total sedang jalan', nf(x.jln)]]], ['TR dan TO dari DC', nf(x.tr + x.to), [['TR dari DC', nf(x.tr)], ['TO dikirim', nf(x.to)]]],
      ['Saran sistem', nf(x.sg), [['Stok maksimum', nf(x.mx)], ['Stok', nf(x.q)], ['Sedang jalan', nf(x.jln)], ['Saran sistem', nf(x.sg)]]], ['Diorder sistem ' + tgl, nf(x.qp), [['Saran sistem', nf(x.sg)], ['Diorder sistem', nf(x.qp)]]],
      ['Vendor', esc(tc(x.vd)), [['Item vendor ini di laporan', nf(vs.length)], ['Pareto stockout', nf(vs.filter(y => y.l === 1).length)], ['Perlu diorder', nf(vs.filter(y => y.l === 2).length)], ['Stok berlebih', nf(vs.filter(y => y.ov > 0).length)]]], ['Hari order', HR[x.hr] || '–', [['Jadwal order', HR[x.hr] || '–'], ['Data hari', HR[KINI] + ', ' + tgl]]],
      ['Lead time setting', nf(x.lt) + ' hari', [['Setting', nf(x.lt) + ' hari'], ['Nyata', nf(x.la) + ' hari'], ['Selisih', nf(x.la - x.lt) + ' hari']]], ['Lead time nyata', nf(x.la) + ' hari', [['Nyata', nf(x.la) + ' hari'], ['Setting', nf(x.lt) + ' hari'], ['Perkiraan terjual selama menunggu', nf(x.av * x.la)]]],
      x.ov > 0 && ['Qty lebih', nf(x.ov), [['Stok', nf(x.q)], ['Stok maksimum', nf(x.mx)], ['Qty lebih menurut ERP', nf(x.ov)]]], x.ov > 0 && D.v && ['Nilai kelebihan', rp(x.ovv), [['Qty lebih', nf(x.ov)], ['Modal per unit', rp(x.ovv / x.ov)], ['Nilai kelebihan', rp(x.ovv)]]]].filter(Boolean);
    return `<p class="note warn" style="margin-top:0">${esc(n)}</p><div class="lv" role="img" aria-label="Stok ${x.q}, titik order ${x.rop}, maksimum ${x.mx}"><i style="width:${p(x.q)}%"></i>${lab(x.rop, 'Titik order', 'top:-26px')}${lab(x.mx, 'Maksimum', 'top:19px')}</div>${kartu(kv)}<h3>Stok dan WMS terakhir</h3>`;
  }
  return { semua: d => { data(d); return I; }, tampil: () => new Set((LR || I.filter(cocok)).map(x => x.no)), halaman, rinci, TB, info: no => IX.get(no) };
};
