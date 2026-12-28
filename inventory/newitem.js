/* Halaman New Item (menu INVENTORY): new item yang sudah ada stok, sudah terdisplay, belum terdisplay, atau kosong.
   Penanda New Item dan tanggal masuk dari inv_data 'newitem' (file ABCD Class); stok dari 'stok', lokasi dari 'lokasi'.
   Sudah display = ada qty di lokasi WMS berawalan D. Data: r = [kode, nama, indeks kategori, tanggal masuk pertama, tanggal masuk terakhir],
   j = qty terjual (tidak dikirim database ke staff). st: f = status, z = zona, c = kategori, v = umur, h = urutan. */
window.NEWITEM = ({ esc, tc, nf, fd, st, kartu, DT, IX }) => {
  const ZK = { 'FLOORING AND WALL': 1, BATHROOM: 2, PLUMBING: 2, APPLIANCES: 3, KITCHEN: 3, 'HOUSEWARE & HOBBIES': 3, 'PAINT AND SUNDRIES': 4, 'BUILDING MATERIAL': 4, 'ELECTRICAL AND LIGHTING': 5, HARDWARE: 5, TOOLS: 5, 'DOORS AND WINDOWS': 5 };
  const ST = { '': ['Belum display', 'bad'], display: ['Sudah display', 'biru'], kosong: ['Stok kosong', 'warn'] };
  const UM = [['', 'Semua umur'], ['0-7', 'Masuk ≤ 7 hari'], ['8-14', 'Masuk 8–14 hari'], ['15-30', 'Masuk 15–30 hari'], ['31-9999', 'Masuk > 30 hari']];
  const SO = { lama: ['Paling lama masuk', (a, b) => b.um - a.um || b.q - a.q], baru: ['Paling baru masuk', (a, b) => a.um - b.um || b.q - a.q], stok: ['Stok terbanyak', (a, b) => b.q - a.q], jual: ['Terjual terbanyak', (a, b) => b.jl - a.jl], nama: ['Nama A–Z', (a, b) => a.nm.localeCompare(b.nm)] };
  const hari = (a, b) => a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 864e5)) : null;
  let kunci = [], I = [], P = new Map(), L = null, S = null;
  const disp = l => l[2] > 0 && L.l[l[0]][0] === 'D';
  function data() {
    const D = DT.newitem; if (kunci[0] === D && kunci[1] === DT.stok && kunci[2] === DT.lokasi) return;
    kunci = [D, DT.stok, DT.lokasi]; S = DT.stok; L = DT.lokasi; const kini = S.t.slice(0, 10);
    I = D.r.map((x, i) => { const si = IX.stok.get(x[0]), s = si == null ? null : S.r[si], w = IX.lokasi.get(x[0]), l = w ? w[5].slice().sort((a, b) => disp(b) - disp(a) || b[2] - a[2]) : [], ct = D.c[x[2]];
      const o = { no: x[0], nm: s ? s[4] : x[1], ct, br: s ? S.b[s[2]] : '', u: s ? S.u[s[6]] : '', z: ZK[ct] || 0, q: s ? s[5] : 0, l, p: x[3], a: x[4], um: hari(x[3], kini), jl: D.j ? D.j[i] : null };
      o.s = o.q <= 0 ? 'kosong' : l.some(disp) ? 'display' : ''; return o; });
    P = new Map(I.map(x => [x.no, x]));
  }
  const kata = x => (x.no + ' ' + x.nm + ' ' + x.br + ' ' + x.l.map(l => L.l[l[0]]).join(' ')).toLowerCase();
  // abai: 1 = tanpa filter status, 2 = tanpa filter status dan zona
  function saring(abai) {
    const q = st.q.toLowerCase().split(/\s+/).filter(Boolean), [a, b] = st.v ? st.v.split('-').map(Number) : [];
    return I.filter(x => (abai || st.f === 'semua' || x.s === st.f) && (abai === 2 || !st.z || x.z === +st.z) && (!st.c || x.ct === st.c) && (!st.v || x.um != null && x.um >= a && x.um <= b) && (!q.length || q.every(w => kata(x).includes(w))));
  }
  const urutan = () => st.h && SO[st.h] ? st.h : st.f === 'display' ? 'baru' : st.f === 'kosong' ? 'stok' : 'lama';
  const daftar = () => saring().sort(SO[urutan()][1]);
  const nS = (a, s) => a.filter(x => x.s === s).length, kF = v => `data-f="${v}" aria-pressed="${st.f === v}"`;
  const opt = (a, v) => a.map(([k, l]) => `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const umur = x => x.um == null ? '' : ` <span class="badge${x.s ? '' : x.um > 30 ? ' b-bad' : x.um > 14 ? ' b-warn' : ''}">${x.um} hari</span>`;
  const lok = l => `<span class="loc${disp(l) ? ' d' : ''}"><b>${esc(L.l[l[0]])}</b> · ${nf(l[2])}</span>`;
  const baris = x => `<li><button data-no="${esc(x.no)}"><span><b>${esc(x.nm)}</b><span class="m">${esc(x.no)}${x.br ? ' · ' + esc(tc(x.br)) : ''}${x.z ? ' · Zona ' + x.z : ''}</span><span class="m"><span class="badge b-${ST[x.s][1]}">${ST[x.s][0]}</span> ${x.p ? 'Masuk ' + fd(x.p) : 'Belum pernah masuk'}${umur(x)}</span></span><span class="q"><b class="${x.q < 0 ? 'neg' : ''}">${nf(x.q)}</b> ${esc(x.u)}${x.jl == null ? '' : `<span class="m">terjual ${nf(x.jl)}</span>`}</span>${x.l.length || x.q > 0 ? `<span class="locs">${x.l.length ? x.l.slice(0, 5).map(lok).join('') + (x.l.length > 5 ? `<span class="loc">+${x.l.length - 5} lokasi</span>` : '') : '<span class="loc neg">Tidak ada di lokasi WMS mana pun</span>'}</span>` : ''}</button></li>`;
  const zona = a => `<h2>Per zona</h2><p class="m">Ketuk zona untuk melihat itemnya.</p><div class="tz"><table><thead><tr><th>Zona</th><th class="n">New item</th><th class="n">Ada stok</th><th class="n">Display</th><th class="n">Belum</th><th class="n">% display</th></tr></thead><tbody>${[1, 2, 3, 4, 5].map(z => {
    const b = a.filter(x => x.z === z), d = nS(b, 'display'), n = nS(b, ''), p = d + n ? Math.round(d / (d + n) * 100) : null;
    return `<tr data-z="${z}"${st.z === String(z) ? ' class="pilih"' : ''}><td><button data-ni="${z}" aria-pressed="${st.z === String(z)}">Zona ${z}</button></td><td class="n">${nf(b.length)}</td><td class="n">${nf(d + n)}</td><td class="n">${nf(d)}</td><td class="n neg"><b>${nf(n)}</b></td><td class="n">${p == null ? '–' : p + '%'}</td></tr>`; }).join('')}</tbody></table></div>`;
  function halaman() {
    data();
    const a = saring(1), n = { b: nS(a, ''), d: nS(a, 'display'), k: nS(a, 'kosong') }, ada = n.b + n.d, R = daftar(), cats = [...new Set(I.filter(x => !st.z || x.z === +st.z).map(x => x.ct))].sort();
    const so = Object.entries(SO).filter(([k]) => k !== 'jual' || DT.newitem.j);
    return `<div class="jalur"><h2>${ada ? `${nf(n.b)} dari ${nf(ada)} new item yang ada stok belum terdisplay` : 'Tidak ada new item berstok di filter ini'}</h2><p class="m">Ketuk warna untuk melihat daftarnya.</p>
      <div class="batang">${[['display', 'bd', n.d], ['', 'bb', n.b], ['kosong', 'bk', n.k]].filter(x => x[2]).map(([s, c, v]) => `<button class="${c}" ${kF(s)} aria-label="${ST[s][0]}: ${v}" style="flex:${v} 1 34px">${nf(v)}</button>`).join('')}</div>
      <div class="ket"><span><i class="bd"></i>Sudah display</span><span><i class="bb"></i>Belum display</span><span><i class="bk"></i>Stok kosong</span></div></div>
    <div class="stats">${[['semua', 'New item', a.length, 'menurut ABCD Class'], ['display', 'Sudah display', n.d, 'ada di lokasi D'], ['', 'Belum display', n.b, 'stok ada, bukan di D'], ['kosong', 'Stok kosong', n.k, 'stok 0 atau minus']].map(([s, t, v, k]) => `<button type="button" ${kF(s)}><span>${t}</span><b>${nf(v)}</b><small>${k}</small></button>`).join('')}</div>
    ${zona(saring(2))}
    <div class="filters"><input type="search" id="q" placeholder="Cari kode, nama, brand, atau lokasi" aria-label="Cari kode, nama, brand, atau lokasi" value="${esc(st.q)}" autocomplete="off">
      <select id="z" aria-label="Zona">${opt([['', 'Semua zona'], ...[1, 2, 3, 4, 5].map(z => [z, 'Zona ' + z])], st.z)}</select>
      <select id="kat" aria-label="Kategori">${opt([['', 'Semua kategori'], ...cats.map(c => [c, tc(c)])], st.c)}</select>
      <select id="v" aria-label="Umur item">${opt(UM, st.v)}</select>
      <select id="h" aria-label="Urutan">${opt(so.map(([k, v]) => [k, 'Urut: ' + v[0]]), urutan())}</select></div>
    <div class="bar2"><p class="count">${nf(R.length)} item${st.f === 'semua' ? '' : ' ' + ST[st.f][0].toLowerCase()}</p>${R.length ? '<button class="btn ghost" id="salin">Salin daftar</button>' : ''}</div>
    ${R.length ? `<ul class="list">${R.slice(0, st.lim).map(baris).join('')}</ul>${R.length > st.lim ? `<button class="more" data-more>Tampilkan ${nf(Math.min(100, R.length - st.lim))} lagi</button>` : ''}` : '<p class="nodata">Tidak ada yang cocok. Coba kata lain atau hapus filter.</p>'}
    <p class="m" style="margin:8px 2px">Sudah display = ada qty di lokasi WMS berawalan D (biru). Stok per ${fd(S.t)}, lokasi per ${fd(L.t)}. New item yang belum pernah masuk toko tidak ada di file ABCD Class.</p>`;
  }
  /* bagian atas rincian item: masuk toko, stok, display */
  function rinci(no) {
    const x = P.get(no); if (!x) return '';
    const D = x.l.filter(disp), G = x.l.filter(l => !disp(l) && l[2] > 0), w = x.l.reduce((s, l) => s + l[2], 0), nm = l => esc(L.l[l[0]]);
    const K = [['Masuk toko', x.p ? fd(x.p) : 'Belum pernah', x.p ? '' : 'na'], ['Stok', x.q > 0 ? nf(x.q) + ' ' + esc(x.u) : x.q < 0 ? 'Minus ' + nf(-x.q) : 'Kosong', x.q > 0 ? '' : 'no'], ['Display', D.length ? D.map(nm).join(', ') : x.q > 0 ? 'Belum ada' : '–', D.length ? '' : x.q > 0 ? 'no' : 'na']];
    const t = x.s === '' ? G.length ? `Belum terdisplay. Barang ada di ${G.slice(0, 3).map(l => `${nm(l)} (${nf(l[2])})`).join(', ')}.` : 'Stok sistem ada, tetapi tidak tercatat di lokasi WMS mana pun. Cek fisiknya dulu.'
      : x.s === 'kosong' ? w > 0 ? `Stok sistem ${x.q < 0 ? 'minus' : 'kosong'}, tetapi WMS masih mencatat ${nf(w)}. Cek fisiknya.` : x.q < 0 ? 'Stok sistem minus. Cek penerimaan dan penjualannya.' : 'Stok sedang kosong.' : '';
    return `<ol class="langkah">${K.map(([a, b, c]) => `<li class="${c}">${a}<b>${b}</b></li>`).join('')}</ol>${t ? `<p class="note ${x.s ? 'warn' : 'err'}">${t}</p>` : ''}${kartu([x.um != null && ['Umur item', nf(x.um) + ' hari', [['Masuk pertama', fd(x.p)], ['Masuk terakhir', fd(x.a)]]], x.jl != null && ['Terjual', nf(x.jl) + ' ' + esc(x.u), 'Qty terjual menurut file ABCD Class.']].filter(Boolean))}<div style="height:8px"></div>`;
  }
  const teks = () => { const R = daftar(); return `New item${st.f === 'semua' ? '' : ' ' + ST[st.f][0].toLowerCase()}${st.z ? ' Zona ' + st.z : ''} (${R.length} item), data ${fd(S.t)}\n` + R.map((x, i) => `${i + 1}. ${x.no} ${x.nm}, stok ${nf(x.q)}, ${x.l.slice(0, 3).map(l => L.l[l[0]]).join('/') || 'tanpa lokasi'}${x.um == null ? '' : ', ' + x.um + ' hari'}`).join('\n'); };
  return { semua: () => { data(); return I; }, tampil: () => new Set(daftar().map(x => x.no)), halaman, rinci, teks, info: no => { if (!DT.newitem || !DT.stok || !DT.lokasi) return null; data(); return P.get(no) || null; } };
};
