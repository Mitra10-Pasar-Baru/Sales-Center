/* Analisa dan unduh data untuk menu INVENTORY (Team Leader ke atas).
   Satu mesin untuk semua sub menu. Setiap sub menu cukup punya satu "spec":
   rows, dims (kelompok), met (angka per kelompok), bagan (rentang yang bisa diketuk), kolom (isi file unduhan), baris (tampilan satu baris).
   Dipakai di inventory/index.html dan aplikasi-sales/pareto.html. */
window.ANALISA = ctx => {
  const { esc, tc, nf, rp, fd } = ctx, $ = id => document.getElementById(id);
  const EXCEL = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  const ZN = { 1: 'Flooring & Wall', 2: 'Bathroom, Plumbing', 3: 'Appliances, Kitchen, Houseware', 4: 'Paint, Building Material', 5: 'Electrical, Hardware, Tools, Doors & Windows', 0: 'Di luar zona' };
  const css = document.createElement('style');
  css.textContent = `.an-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.an-seg{display:flex;border:1px solid var(--c);border-radius:.6rem;overflow:hidden}.an-seg button{border:0;background:#fff;color:var(--c);font-weight:700;font-size:14px;min-height:44px;padding:0 18px;cursor:pointer}.an-seg button[aria-pressed=true]{background:var(--c);color:#fff}
.an-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;font-weight:700;font-size:14px;min-height:44px;padding:0 16px;border-radius:.6rem;border:1px solid var(--c);background:#fff;color:var(--c);cursor:pointer}.an-btn.p{background:var(--c);color:#fff}.an-btn:disabled{opacity:.6;cursor:wait}.an-bar .an-btn{margin-left:auto}.an-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.an-f{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:14px}.an-f select,.an-dim{font:16px var(--f);height:44px;padding:0 10px;border:1px solid var(--b3);border-radius:.6rem;background:#fff;color:var(--ink);width:100%}
.an h2{font-size:17px;line-height:1.3;margin:26px 0 2px}.an h2+p{margin:0 0 10px}.an>h2:first-child{margin-top:0}.an p.s{font-size:13px;color:var(--mute);max-width:70ch}
.an-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 28px}.an .an-two h2{margin-top:18px!important}.an-two>:first-child:nth-last-child(3){grid-row:span 2}
.an-bg{display:grid;gap:3px}.an-bg button{display:grid;grid-template-columns:minmax(96px,34%) minmax(0,1fr) 92px;gap:10px;align-items:center;min-height:36px;border:0;border-radius:6px;background:none;color:inherit;font-size:13.5px;text-align:left;padding:2px 6px;cursor:pointer}.an-bg button:hover,.an-bg button[aria-pressed=true]{background:var(--b2)}.an-bg button[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:-2px}.an-bg.pilih button[aria-pressed=false]{opacity:.5}
.an-bg i{display:block;height:18px;border-radius:0 4px 4px 0;background:#1d5fb4}.an-bg i.bad{background:#c62828}.an-bg i.warn{background:#c98a1b}.an-bg span:last-child{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.an-bg small{color:var(--mute);font-size:12px}
.an-t{overflow-x:auto;border:1px solid var(--b3);border-radius:var(--r)}.an-t table{font-size:13.5px;min-width:100%;width:max-content}.an-t th{padding:9px 10px;vertical-align:bottom;max-width:118px;white-space:normal!important}.an-t td{padding:9px 10px}.an-t td:first-child,.an-t th:first-child{position:sticky;left:0;background:#fff;max-width:230px;min-width:130px;z-index:1;box-shadow:1px 0 0 var(--b3)}.an-t tbody tr:not(.tot){cursor:pointer}.an-t tbody tr:not(.tot):hover td{background:var(--b2)}.an-t td button{font:inherit;font-weight:600;color:inherit;background:none;border:0;padding:0;text-align:left;cursor:pointer}.an-t .tot td{font-weight:700;border-bottom:0;background:var(--b2)}
.an-h{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:end;justify-content:space-between;margin:26px 0 10px}.an-h h2{margin:0}.an-h label{font-size:13px;color:var(--mute);display:grid;gap:3px;width:210px}
.an-pr{list-style:none;margin:0;padding:0;border-top:1px solid var(--b3)}.an-pr button{display:grid;grid-template-columns:86px minmax(0,1fr) auto;gap:4px 12px;align-items:center;width:100%;text-align:left;font-size:13px;color:inherit;background:none;border:0;border-bottom:1px solid var(--b3);padding:10px 4px;cursor:pointer}.an-pr button:hover{background:var(--b2)}.an-pr b.a{font-size:26px;line-height:1.1;text-align:right;font-variant-numeric:tabular-nums}.an-pr b.bad{color:var(--bad)}.an-pr b.warn{color:var(--warn)}.an-pr strong{display:block;font-size:14.5px}.an-pr span{color:var(--mute)}.an-pr em{font-style:normal;font-size:20px;color:var(--c)}
.an-m{display:grid;grid-template-columns:minmax(88px,1.25fr) repeat(5,minmax(0,1fr));gap:3px;font-size:13px}.an-m>div{padding:6px 4px;font-size:12.5px;color:var(--mute);align-self:end}.an-m>div b{display:block;color:var(--ink);font-size:13.5px}.an-m>div.r{align-self:center}.an-m button{border:0;border-radius:8px;min-height:58px;padding:6px;background:var(--b2);color:var(--ink);cursor:pointer;font-size:12px}.an-m button b{display:block;font-size:18px;line-height:1.2;font-variant-numeric:tabular-nums}.an-m button:hover{outline:2px solid var(--ink)}.an-m .bad{background:var(--badSoft);color:#a11d1d}.an-m .warn{background:var(--warnSoft);color:#7d4a00}.an-m .ok{background:var(--okSoft);color:#14652c}.an-m .w4{grid-column:span 4}
.an-tr{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:end;height:170px}.an-tr div{display:flex;flex-direction:column;justify-content:flex-end;height:100%;text-align:center;font-size:12.5px;color:var(--mute)}.an-tr b{color:var(--ink);font-size:14px}.an-tr i{display:block;background:#1d5fb4;border-radius:5px 5px 0 0;margin:2px auto 4px;width:min(64px,80%)}.an-tr i.bad{background:#c62828}
.an-ov{position:fixed;inset:0;z-index:45;background:rgba(28,34,48,.38);display:flex;justify-content:flex-end}.an-ov[hidden]{display:none}.an-sh{background:#fff;width:min(620px,100%);height:100%;display:flex;flex-direction:column}.an-sh header{display:flex;gap:10px;padding:12px 14px;border-bottom:3px solid var(--c)}.an-sh header div{flex:1}.an-sh h2{font-size:16px;line-height:1.3;margin:0}.an-sh .body{flex:1;overflow:auto;padding:14px;overscroll-behavior:contain}.an-sh footer{padding:12px 14px;border-top:1px solid var(--b3);display:flex;gap:8px;align-items:center;justify-content:space-between}.an-x{width:44px;height:44px;border-radius:10px;border:1px solid var(--b3);background:#fff;cursor:pointer;font-size:22px;line-height:1;flex:none;color:var(--ink)}
.an-l{list-style:none;margin:0;padding:0}.an-l button,.an-l div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;width:100%;text-align:left;font-size:14px;color:inherit;background:#fff;border:0;border-bottom:1px solid var(--b3);padding:9px 2px}.an-l button{cursor:pointer}.an-l button:hover{background:var(--b2)}.an-l b{font-weight:600;overflow-wrap:anywhere}.an-l .q{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.an-l .q b{font-size:15px;font-weight:700}
.an fieldset,.an-sh fieldset{border:0;margin:0 0 18px;padding:0}.an-sh legend{font-weight:700;font-size:14.5px;padding:0;margin-bottom:6px}.an-o{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:9px 11px;border:1px solid var(--b3);border-radius:.6rem;margin-bottom:6px;cursor:pointer;font-size:14px}.an-o:has(:checked){border-color:var(--c);background:var(--cs)}.an-o input{accent-color:var(--c);width:18px;height:18px;margin:2px 0 0;flex:none}.an-ck{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:0 12px}.an-ck label{display:flex;gap:8px;align-items:center;min-height:36px;font-size:14px;cursor:pointer}.an-ck input{accent-color:var(--c);width:18px;height:18px;flex:none}
.an-ov button:focus-visible,.an button:focus-visible,.an-bar button:focus-visible,.an select:focus-visible,.an-ov input:focus-visible{outline:2px solid var(--ink);outline-offset:1px}.an .stats{margin:0 0 6px}
@media(max-width:620px){.an-f{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.an-f>:first-child{grid-column:1/-1}.an-two{grid-template-columns:minmax(0,1fr)}.an-bar .an-btn{padding:0 12px}.an-seg button{padding:0 14px}.an-ov{align-items:flex-end}.an-sh{height:90dvh;border-radius:16px 16px 0 0}.an-t th,.an-t td{padding:8px 7px}.an-t td:first-child,.an-t th:first-child{min-width:112px;max-width:132px}.an-m{grid-template-columns:62px repeat(5,minmax(0,1fr));gap:2px}.an-m>div{font-size:11.5px;padding:4px 1px;overflow-wrap:anywhere}.an-m button{padding:4px 1px;min-height:52px;font-size:11px}.an-m button b{font-size:15px}.an-pr button{grid-template-columns:64px minmax(0,1fr) auto}.an-pr b.a{font-size:21px}.an-bg button{grid-template-columns:minmax(92px,36%) minmax(0,1fr) 78px;gap:7px;padding:2px 3px}.an-h label{width:100%}}`;
  document.head.append(css);
  const UNDUH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M21 17v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2"/></svg>';

  /* ---------- pilihan pengguna per sub menu ---------- */
  const ST = {}, SP = {};
  const st = k => ST[k] || (ST[k] = { on: 0, z: ctx.zona() || '', c: '', b: '', bk: {}, dim: '', lim: 40 });
  const cocok = (s, a, r) => (!a.z || r.z === +a.z) && (!a.c || r.ct === a.c) && (!a.b || r.br === a.b);
  const saring = (s, a, tanpa) => s.rows.filter(r => cocok(s, a, r) && s.bagan.every(g => !a.bk[g.id] || g.id === tanpa || g.of(r) === a.bk[g.id]));
  const met = s => s.met.filter(m => !m.rp || ctx.nilai());
  const F = { n: nf, q: nf, rp, p: v => v == null || !isFinite(v) ? '–' : nf(Math.round(v * 10) / 10) + '%', h: v => v == null ? '–' : nf(Math.round(v)) + ' hari' };
  const grup = (R, f) => { const m = new Map(); for (const r of R) { const k = f(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return m; };
  const opt = (v, l, s) => `<option value="${esc(v)}"${String(s) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;

  /* ---------- potongan halaman ---------- */
  const strip = k => `<div class="an-bar">${k === 'analisa' ? '' : `<div class="an-seg" role="group" aria-label="Tampilan"><button data-an="mode" data-v="" aria-pressed="${!st(k).on}">Daftar</button><button data-an="mode" data-v="1" aria-pressed="${!!st(k).on}">Analisa</button></div>`}<button class="an-btn" data-an="unduh">${UNDUH}Unduh data</button></div>`;
  function filter(s, a) {
    const R = s.rows.filter(r => !a.z || r.z === +a.z), cs = [...new Set(R.map(r => r.ct))].sort(), bs = [...new Set(R.filter(r => !a.c || r.ct === a.c).map(r => r.br))].filter(Boolean).sort();
    return `<div class="an-f"><select id="anZ" aria-label="Zona">${opt('', 'Semua zona', a.z)}${[1, 2, 3, 4, 5].map(z => opt(z, 'Zona ' + z + ' · ' + ZN[z], a.z)).join('')}</select><select id="anC" aria-label="Kategori">${opt('', 'Semua kategori', a.c)}${cs.map(c => opt(c, tc(c), a.c)).join('')}</select><select id="anB" aria-label="Brand">${opt('', 'Semua brand', a.b)}${bs.map(c => opt(c, tc(c), a.b)).join('')}</select></div>`;
  }
  function bagan(s, a) {
    return `<div class="an-two">${s.bagan.map(g => { const G = grup(saring(s, a, g.id).filter(g.ada || (() => 1)), g.of), N = g.def.map(([id, l, t]) => ({ id, l, t, n: (G.get(id) || []).length })), mx = Math.max(1, ...N.map(x => x.n)), T = N.reduce((x, y) => x + y.n, 0) || 1;
      return `<section><h2>${g.t}</h2><p class="s">${g.k}</p><div class="an-bg${a.bk[g.id] ? ' pilih' : ''}">${N.map(x => `<button data-an="bk" data-g="${g.id}" data-v="${esc(x.id)}" aria-pressed="${a.bk[g.id] === x.id}"><span>${x.l}</span><i class="${x.t || ''}" style="width:${x.n ? Math.max(1, x.n / mx * 100) : 0}%"></i><span><b>${nf(x.n)}</b> <small>${Math.round(x.n / T * 100)}%</small></span></button>`).join('')}</div></section>`; }).join('')}</div>`;
  }
  const kecil = s => s[0].toLowerCase() + s.slice(1), dimK = (s, a) => s.dims[a.dim] ? a.dim : Object.keys(s.dims)[0];
  function pivot(s, a, R) {
    const d = dimK(s, a), M = met(s), G = [...grup(R, s.dims[d][1])].map(([k, r]) => ({ k, r, v: M.map(m => m.f(r)) })), u = M.findIndex(m => m.urut); G.sort((x, y) => (y.v[Math.max(0, u)] || 0) - (x.v[Math.max(0, u)] || 0));
    const sel = (v, m) => `<td class="n" data-v="${v == null || !isFinite(v) ? '' : v}">${v == null ? '–' : F[m.t](v)}</td>`, br = x => `<tr data-an="grup" data-v="${esc(x.k)}"><td><button>${esc(nmDim(s, d, x.k))}</button></td>${x.v.map((v, i) => sel(v, M[i])).join('')}</tr>`;
    return `<div class="an-h"><div><h2>Per ${kecil(s.dims[d][0])}</h2><p class="s" style="margin:0">Ketuk baris untuk melihat isinya, ketuk judul kolom untuk mengurutkan.</p></div><label>Kelompokkan menurut<select class="an-dim" id="anD">${Object.entries(s.dims).map(([k, v]) => opt(k, v[0], d)).join('')}</select></label></div>
      ${G.length ? `<div class="an-t"><table><thead><tr><th>${s.dims[d][0]}</th>${M.map(m => `<th class="n">${m.l}</th>`).join('')}</tr></thead><tbody>${URUT.baris(G, a.lim, br)}<tr class="tot"><td>Total</td>${M.map(m => sel(m.f(R), m)).join('')}</tr></tbody></table></div>${G.length > a.lim ? `<button class="an-btn" style="width:100%;margin-top:8px" data-an="lagi">Tampilkan semua ${nf(G.length)} ${kecil(s.dims[d][0])}</button>` : ''}` : '<p class="nodata">Tidak ada data di filter ini.</p>'}`;
  }
  const nmDim = (s, d, k) => s.dims[d][2] ? s.dims[d][2](k) : tc(k) || '(kosong)';
  function halaman(k) {
    const s = SP[k], a = st(k), R = saring(s, a), M = s.kpi(R, saring(s, a, '*'));
    return `<div class="an">${filter(s, a)}<div class="stats">${M.filter(Boolean).map(([l, v, t]) => `<div><span>${l}</span><b>${v}</b><small>${t || ''}</small></div>`).join('')}</div>${s.atas ? s.atas(R, a) : ''}${s.bagan.length ? bagan(s, a) : ''}${pivot(s, a, R)}<p class="s" style="margin-top:12px">${s.ket.join(' ')}</p></div>`;
  }

  /* ---------- panel daftar dan panel unduh ---------- */
  const ov = document.createElement('div'); ov.className = 'an-ov'; ov.hidden = true; ov.innerHTML = '<div class="an-sh" role="dialog" aria-modal="true" aria-labelledby="anT"></div>'; document.body.insertBefore(ov, document.body.firstChild);
  let PN = null, asal = null;
  const tutup = () => { ov.hidden = true; PN = null; if (asal && asal.isConnected) asal.focus(); };
  const buka = h => { if (ov.hidden) asal = document.activeElement; ov.firstChild.innerHTML = h; ov.hidden = false; const x = ov.querySelector('.an-x'); if (x) x.focus(); };
  function daftar(s, judul, R, sub) {
    PN = { s, judul, R: s.urut ? R.slice().sort(s.urut) : R, lim: 60, sub }; gambarDaftar();
  }
  function gambarDaftar() {
    const { s, judul, R, lim, sub } = PN, y = ov.querySelector('.body') ? ov.querySelector('.body').scrollTop : 0, tg = ctx.buka ? 'button' : 'div';
    buka(`<header><div><h2 id="anT">${esc(judul)}</h2><small class="m">${nf(R.length)} ${s.satuan}${sub ? ' · ' + sub : ''}</small></div><button class="an-x" data-an="tutup" aria-label="Tutup">×</button></header><div class="body"><ul class="an-l">${R.slice(0, lim).map(r => { const b = s.baris(r); return `<li><${tg} data-an="item" data-v="${esc(r.no)}"><span><b>${esc(b[0])}</b><span class="m">${b[1]}</span></span><span class="q"><b>${b[2]}</b><span class="m">${b[3] || ''}</span></span></${tg}></li>`; }).join('')}</ul>${R.length > lim ? `<button class="an-btn" style="width:100%;margin-top:10px" data-an="lagi2">Tampilkan ${nf(Math.min(200, R.length - lim))} lagi</button>` : ''}</div><footer><span class="m">Rincian lengkap ada di file.</span><button class="an-btn p" data-an="unduhDaftar">${UNDUH}Unduh daftar ini</button></footer>`);
    ov.querySelector('.body').scrollTop = y;
  }
  const kol = s => s.kolom.filter(c => !c[3] || c[3] !== 'rp' || ctx.nilai());
  /* pilihan unduhan: [judul, baris, keterangan]. nama = potongan nama file */
  function panelUnduh(s, P, nama) {
    PN = { unduh: 1, s, P, nama, i: 0, f: 'xlsx', off: new Set() };
    buka(`<header><div><h2 id="anT">Unduh ${esc(s.nama)}</h2><small class="m">Data ${esc(s.per)}</small></div><button class="an-x" data-an="tutup" aria-label="Tutup">×</button></header><div class="body">
      <fieldset><legend>Isi file</legend>${P.map((p, i) => `<label class="an-o"><input type="radio" name="anI" value="${i}"${i ? '' : ' checked'}><span><b>${esc(p[0])}</b><span class="m">${esc(p[2] || nf(p[1].length) + ' ' + s.satuan)}</span></span></label>`).join('')}</fieldset>
      <fieldset><legend>Format</legend><label class="an-o"><input type="radio" name="anF" value="xlsx" checked><span><b>Excel (.xlsx)</b><span class="m">Lembar Data siap dipivot, plus Ringkasan dan Keterangan</span></span></label><label class="an-o" id="anCsv"><input type="radio" name="anF" value="csv"><span><b>CSV</b><span class="m">Hanya data, untuk diolah di aplikasi lain</span></span></label></fieldset>
      <fieldset id="anK"><legend>Kolom</legend><div class="an-ck">${kol(s).map((c, i) => `<label><input type="checkbox" value="${i}" checked> ${esc(c[0])}</label>`).join('')}</div></fieldset>${ctx.nilai() ? '' : '<p class="m">Nilai rupiah hanya ada di file Manager, Store Manager dan HR.</p>'}</div>
      <footer><span class="m" id="anS" role="status"></span><button class="an-btn p" data-an="mulai">${UNDUH}<span id="anN">Unduh</span></button></footer>`); hitung();
  }
  function hitung() { const p = PN.P[PN.i], pk = p[3]; $('anN').textContent = pk ? 'Unduh paket' : 'Unduh ' + nf(p[1].length) + ' baris'; $('anK').hidden = $('anCsv').hidden = !!pk; if (pk) { PN.f = 'xlsx'; ov.querySelector('[value=xlsx]').checked = true; } }

  /* ---------- pembuat file ---------- */
  let xP = null; const muatX = () => xP || (xP = new Promise((ok, no) => { if (window.ExcelJS) return ok(window.ExcelJS); const s = document.createElement('script'); s.src = EXCEL; s.integrity = 'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz'; s.crossOrigin = 'anonymous'; s.onload = () => ok(window.ExcelJS); s.onerror = () => { xP = null; s.remove(); no(new Error('Pembuat Excel belum bisa dimuat. Periksa internet, lalu coba lagi.')); }; document.head.append(s); }));
  const FM = { q: '#,##0.##;[Red]-#,##0.##;0', n: '#,##0', rp: '#,##0', p: '0.0"%"', h: '#,##0', d: 'dd mmm yyyy' };
  const sel = (c, r) => { const v = c[1](r); return v === '' || v == null || v === Infinity ? null : c[3] === 'd' ? new Date(v.slice(0, 10) + 'T00:00:00Z') : typeof v === 'number' ? Math.round(v * 100) / 100 : v; };
  function lembar(wb, nama, K, R) {
    const w = wb.addWorksheet(nama.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1, xSplit: Math.max(0, K.findIndex(c => c[0] === 'Nama item') + 1) }] });
    w.columns = K.map(c => ({ width: c[2], style: { font: { name: 'Arial', size: 10 }, ...(FM[c[3]] ? { numFmt: FM[c[3]] } : {}) } }));
    const h = w.addRow(K.map(c => c[0])); h.height = 30; h.eachCell(c => { c.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E79' } }; c.alignment = { vertical: 'middle', wrapText: true }; c.numFmt = 'General'; });
    for (const r of R) w.addRow(K.map(c => sel(c, r))); w.autoFilter = { from: { row: 1, column: 1 }, to: { row: R.length + 1, column: K.length } }; return w;
  }
  function ringkasan(wb, s, a, R) {
    const w = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }] }), M = met(s), f = o => ({ name: 'Arial', size: 10, ...o }); w.getColumn(1).width = 34; M.forEach((_, i) => { w.getColumn(i + 2).width = 16; });
    const put = (v, o, b) => { const r = w.addRow(v); r.eachCell({ includeEmpty: true }, (c, i) => { c.font = f(o); if (b && i > 1 && M[i - 2]) c.numFmt = FM[M[i - 2].t]; }); return r; };
    put([s.nama], { size: 15, bold: true }); put(['Mitra10 Pasar Baru, data ' + s.per], { color: { argb: 'FF555555' } }); w.addRow([]);
    [dimK(s, a), ...Object.keys(s.dims).filter(d => d !== dimK(s, a) && /^(ct|z|area|status|vd)$/.test(d))].slice(0, 3).forEach(d => {
      put(['Per ' + kecil(s.dims[d][0])], { size: 12, bold: true }); const h = put([s.dims[d][0], ...M.map(m => m.l)], { bold: true, color: { argb: 'FFFFFFFF' } }); h.height = 30; h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E79' } }; c.alignment = { wrapText: true, vertical: 'middle' }; });
      const v = x => x == null || !isFinite(x) ? null : Math.round(x * 100) / 100, u = Math.max(0, M.findIndex(m => m.urut));
      [...grup(R, s.dims[d][1])].map(([k, r]) => [nmDim(s, d, k), ...M.map(m => v(m.f(r)))]).sort((x, y) => (y[u + 1] || 0) - (x[u + 1] || 0)).forEach(x => put(x, {}, 1)); put(['Total', ...M.map(m => v(m.f(R)))], { bold: true }, 1); w.addRow([]); });
  }
  function keterangan(wb, L) { const w = wb.addWorksheet('Keterangan', { views: [{ showGridLines: false }] }); w.getColumn(1).width = 26; w.getColumn(2).width = 100; L.forEach(([a, b]) => { const r = w.addRow([a, b]); r.eachCell(c => { c.font = { name: 'Arial', size: 10, bold: c.col === 1 }; c.alignment = { wrapText: true, vertical: 'top' }; }); }); }
  const isiFilter = (s, a) => [a.z && 'Zona ' + a.z, a.c && tc(a.c), a.b && tc(a.b), ...s.bagan.map(g => a.bk[g.id] && g.def.find(d => d[0] === a.bk[g.id])[1])].filter(Boolean).join(', ');
  const bersih = s => s.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
  async function buat(p) {
    const { s, P, i, f, off, nama } = p, [jd, R, , pk] = P[i], a = st(s.k), K = kol(s).filter((_, j) => !off.has(j)), nm = bersih(`${pk ? 'Paket Analisa Inventory' : s.nama}${nama[i] ? ' ' + nama[i] : ''} ${s.tgl}`);
    if (!K.length) throw new Error('Pilih minimal satu kolom.');
    if (f === 'csv') { const c = v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'number' ? String(v).replace('.', ',') : /^\d{6,}$/.test(v) ? `="${v}"` : '"' + (/^[=+\-@]/.test(v) ? "'" : '') + String(v).replace(/"/g, '""') + '"';
      return [new Blob(['\uFEFF' + [K.map(x => c(x[0])).join(';'), ...R.map(r => K.map(x => c(sel(x, r))).join(';'))].join('\r\n')], { type: 'text/csv' }), nm + '.csv']; }
    const X = await muatX(), wb = new X.Workbook(); await new Promise(r => setTimeout(r, 30));
    if (pk) { ringkasan(wb, s, a, R); for (const q of pk) { lembar(wb, q.nama, kol(q), q.rows.filter(r => !a.z || r.z === +a.z)); await new Promise(r => setTimeout(r, 5)); } }
    else { ringkasan(wb, s, a, R); lembar(wb, 'Data', K, R); }
    keterangan(wb, [['Laporan', pk ? 'Paket Analisa Inventory' : s.nama], ['Isi', jd], ['Data', s.per], ['Dibuat', new Date().toLocaleString('id-ID')], ...(pk || [s]).flatMap(q => q.ket.map((t, j) => [j ? '' : pk ? q.nama : 'Cara baca', t]))]);
    return [new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nm + '.xlsx'];
  }
  const simpan = window.AN_SIMPAN || (async (blob, nama) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); });

  /* ---------- kejadian ---------- */
  const kini = () => ctx.kini(), ulang = f => { f(st(kini())); ctx.gambar(); };
  document.addEventListener('click', async e => {
    if (e.target === ov) return tutup(); if (e.target.closest('th')) return;
    const b = e.target.closest('[data-an]'); if (!b) return; const d = b.dataset, k = kini(), s = SP[k], a = st(k);
    if (d.an === 'mode') { a.on = d.v ? 1 : 0; ctx.gambar(); scrollTo(0, 0); }
    else if (d.an === 'bk') ulang(x => { x.bk[d.g] = x.bk[d.g] === d.v ? '' : d.v; });
    else if (d.an === 'lagi') ulang(x => { x.lim = 1e4; });
    else if (d.an === 'grup') { const q = dimK(s, a), R = saring(s, a).filter(r => String(s.dims[q][1](r)) === d.v); daftar(s, nmDim(s, q, d.v), R); }
    else if (d.an === 'sel') { const x = s.pilih(d.v); daftar(s, x[0], saring(s, a).filter(x[1]), x[2]); }
    else if (d.an === 'tutup') tutup();
    else if (d.an === 'lagi2') { PN.lim += 200; gambarDaftar(); }
    else if (d.an === 'item') { if (ctx.buka) ctx.buka(d.v); }
    else if (d.an === 'unduhDaftar') panelUnduh(PN.s, [[PN.judul, PN.R]], [PN.judul]);
    else if (d.an === 'unduh') {
      const t = ctx.tampil && ctx.tampil(k), all = s.rows, zr = a.z ? all.filter(r => r.z === +a.z) : null, P = [], N = [];
      if (a.on || k === 'analisa') { const R = saring(s, a), f = isiFilter(s, a); if (R.length < all.length) { P.push(['Sesuai filter: ' + f, R]); N.push(f.length > 60 ? 'Terfilter' : f); } }
      else if (t) { const R = all.filter(r => t.has(r.ref)); if (R.length < all.length) { P.push(['Sesuai yang tampil di daftar', R]); N.push('Terfilter'); } }
      if (zr && !P.some(p => p[1].length === zr.length)) { P.push(['Zona ' + a.z, zr]); N.push('Zona ' + a.z); }
      P.push(['Semua data', all]); N.push('');
      if (s.paket) { const q = s.paket().filter(Boolean); P.push(['Paket lengkap', saring(s, a), `Semua sub menu dalam satu file, ${q.length} lembar data${a.z ? ', Zona ' + a.z : ''}`, q]); N.push(a.z ? 'Zona ' + a.z : ''); }
      panelUnduh(s, P, N);
    } else if (d.an === 'mulai') {
      const p = PN; b.disabled = true; $('anS').textContent = 'Menyiapkan file…'; await new Promise(r => setTimeout(r, 40));
      try { const [f, n] = await buat(p); await simpan(f, n); if (PN === p) $('anS').textContent = n + ' siap.'; } catch (x) { if (PN === p) $('anS').textContent = x.message || 'File gagal dibuat.'; } b.disabled = false;
    }
  });
  document.addEventListener('change', e => { const t = e.target, i = t.id;
    if (i === 'anZ') ulang(x => { x.z = t.value; x.c = x.b = ''; }); else if (i === 'anC') ulang(x => { x.c = t.value; x.b = ''; }); else if (i === 'anB') ulang(x => { x.b = t.value; }); else if (i === 'anD') ulang(x => { x.dim = t.value; x.lim = 40; });
    else if (t.name === 'anI') { PN.i = +t.value; hitung(); } else if (t.name === 'anF') PN.f = t.value; else if (t.closest('.an-ck')) t.checked ? PN.off.delete(+t.value) : PN.off.add(+t.value); });
  addEventListener('keydown', e => { if (ov.hidden || ctx.itemBuka && ctx.itemBuka()) return; if (e.key === 'Escape') tutup(); if (e.key === 'Tab') { const L = [...ov.querySelectorAll('button,input')].filter(x => x.offsetParent && !x.disabled), n = L.indexOf(document.activeElement); if (e.shiftKey ? n <= 0 : n === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } } });
  addEventListener('hashchange', tutup);
  return { strip, halaman, st, SP, F, ZN, aktif: k => !!SP[k] && (k === 'analisa' || !!st(k).on), daftar, tutup };
};
