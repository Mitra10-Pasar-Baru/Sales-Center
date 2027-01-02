{
/* Analisa Sales 3 Bulan. Data dari database (migrasi 0109_analisa_sales), dibatasi menurut jabatan di sana:
   analisa_sales() = ringkasan per orang per bulan: m = [sales, nota, hari ada nota, sales PB, jenis item di nota, retur], g = target, kel = nilai tengah kelompok, urut = [peringkat per bulan, jumlah orang].
   analisa_sales_rinci(id) = baris struk satu orang, diambil saat halamannya dibuka: r = [id, urutan bulan 0-2, tanggal, nota, item, qty, nilai, PB]. */
const $ = s => document.querySelector(s), app = $('#app'), BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], HR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d = 1) => v == null || !isFinite(v) ? '–' : v.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: d });
const rp = v => { if (v == null || !isFinite(v)) return '–'; const a = Math.abs(v), s = v < 0 ? '-' : ''; return s + 'Rp ' + (a >= 1e9 ? nf(a / 1e9, 2) + ' M' : a >= 1e6 ? nf(a / 1e6, 1) + ' jt' : a >= 1e3 ? nf(a / 1e3, 0) + ' rb' : nf(a, 0)); };
const pc = (v, d = 0) => v == null || !isFinite(v) ? '–' : nf(v * 100, d) + '%';
const dl = (v, f = rp) => v == null || !isFinite(v) ? '–' : `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v > 0 ? '▲ ' : v < 0 ? '▼ ' : ''}${f(Math.abs(v))}</span>`;
const sum = (a, f) => a.reduce((t, x) => t + (f ? f(x) : x), 0);
const tc = s => String(s || '').toLowerCase().replace(/(^|[\s(/-])\w/g, c => c.toUpperCase());
const ST = ['Selalu capai', 'Membaik', 'Menurun', 'Belum capai', 'Data belum penuh'];
const SDf = () => [`${B[0]}, ${B[1]}, dan ${B[2]} mencapai target`, `${B[2]} capai setelah ${B[0]} atau ${B[1]} belum capai`, `${B[0]} atau ${B[1]} pernah capai, ${B[2]} tidak`, 'Tiga bulan di bawah target', 'Baru, pindahan, atau belum punya target'];
let SD = [];
const bd = s => `<span class="bd s${s}">${ST[s]}</span>`;
const cache = {}, st = { z: 0, s: -1, t: '', q: '', dr: 1, mx: 'b' };
let P = [], A = null, B = ['', '', ''], YM = [], rentang = '', aksi = [], kini = null;
const klik = f => aksi.push(f) - 1;

const M = {   // ukuran per bulan i
  nh: { l: 'Nota per hari jualan', f: (p, i) => p.m[i][2] ? p.m[i][1] / p.m[i][2] : null, t: v => nf(v, 1) },
  nn: { l: 'Nilai per nota', f: (p, i) => p.m[i][1] ? p.m[i][0] / p.m[i][1] : null, t: rp },
  hr: { l: 'Hari ada penjualan', f: (p, i) => p.m[i][2], t: v => nf(v, 0) + ' hari' },
  ip: { l: 'Jenis item per nota', f: (p, i) => p.m[i][1] ? p.m[i][4] / p.m[i][1] : null, t: v => nf(v, 2) },
  pb: { l: 'Porsi Private Brand', f: (p, i) => p.m[i][0] > 0 ? p.m[i][3] / p.m[i][0] : null, t: pc }
};
function siap(p) {
  p.no = p.id.replace(/^.*-0*/, '');
  p.tot = sum(p.m, x => x[0]); p.penuh = p.m.every(x => x[2] >= 12) && p.g.every(Boolean);
  p.a = p.g.map((g, i) => g ? p.m[i][0] / g : null);
  p.s = !p.penuh ? 4 : p.a.every(v => v >= 1) ? 0 : p.a[2] >= 1 ? 1 : p.a.some(v => v >= 1) ? 2 : 3;
}
const kelompok = p => ({ l: (p.kel.kat ? tc(p.k) + ', ' : '') + 'Zona ' + p.z, n: p.kel.n });
const siapa = p => `${p.t === 'PB' ? 'Private Brand' : esc(tc(p.b))} · ${esc(tc(p.k))}`;
const S1 = () => A.scope === 'self';   // salesperson: hanya dirinya, tanpa nama rekan

function sheet(t, h) { $('#st').innerHTML = t; $('#sb').innerHTML = h; $('#ov').hidden = false; $('#sb').scrollTop = 0; $('#sx').focus(); document.body.style.overflow = 'hidden'; }
function tutup() { $('#ov').hidden = true; document.body.style.overflow = ''; }

/* ---------- daftar ---------- */
function daftar() {
  const z = P, zs = [...new Set(z.map(p => p.z))].sort();
  if (!zs.includes(st.z)) st.z = zs.length === 1 ? zs[0] : 0;
  const a = z.filter(p => !st.z || p.z === st.z), ful = a.filter(p => p.penuh), c = [0, 1, 2, 3, 4].map(s => a.filter(p => p.s === s));
  const v = a.filter(p => (st.s < 0 || p.s === st.s) && (!st.t || p.t === st.t) && (!st.q || (p.n + p.b + p.k).toLowerCase().includes(st.q.toLowerCase()))).sort((x, y) => y.m[2][0] - x.m[2][0]);
  const T = i => sum(a, p => p.m[i][0]), per = (t, r, f, h) => klik(() => sheet(t, tb(['Salesperson', h], r.map(p => [org(p), f(p)]), r)));
  $('#nav').innerHTML = `<h1>Analisa Sales 3 Bulan<small>${rentang} · ${zs.length > 1 ? 'semua zona' : 'Zona ' + st.z}</small></h1>`;
  const d0 = ful.filter(p => p.a[0] >= 1).length, d1 = ful.filter(p => p.a[1] >= 1).length, d2 = ful.filter(p => p.a[2] >= 1).length, nm = st.z ? 'Zona ' + st.z : 'toko';
  app.innerHTML = `<h2 class="lead">${d2} dari ${ful.length} sales ${nm} mencapai target ${BP[2]}. ${BP[0]} ${d0} orang, ${BP[1]} ${d1} orang.</h2>
  <p class="sub">Dihitung dari sales yang berjualan penuh tiga bulan dan punya target. ${c[3].length} orang belum pernah mencapai target dalam tiga bulan ini. Ketuk nama untuk melihat penyebabnya.</p>
  <div class="stats">${[
    ['Sales 3 bulan', rp(sum(a, p => p.tot)), `${a.length} salesperson`, per('Sales 3 bulan', a.slice().sort((x, y) => y.tot - x.tot), p => rp(p.tot), B[0] + '-' + B[2])],
    ['Sales ' + BP[2], rp(T(2)), `${rp(Math.abs(T(2) - T(1)))} ${T(2) >= T(1) ? 'di atas' : 'di bawah'} ${B[1]}`, per(`Perubahan ${B[1]} ke ${B[2]}`, a.slice().sort((x, y) => (y.m[2][0] - y.m[1][0]) - (x.m[2][0] - x.m[1][0])), p => dl(p.m[2][0] - p.m[1][0]), 'Selisih')],
    ['Selalu capai target', c[0].length + ' orang', `${B[0]}, ${B[1]}, dan ${B[2]}`, klik(() => { st.s = 0; gambar(); })],
    ['Belum capai target', c[3].length + ' orang', 'di tiga bulan', klik(() => { st.s = 3; gambar(); })]
  ].map(([l, b, s, k]) => `<button data-k="${k}"><span>${l}</span><b>${b}</b><small>${s}</small></button>`).join('')}</div>
  <section class="card"><h3>Status sales ${zs.length > 1 ? 'per zona' : ''}</h3><p>Jumlah orang. Ketuk warna untuk menyaring daftar di bawah.</p>
  ${zs.map(q => { const r = z.filter(p => p.z === q); return `<div class="zr"><button data-z="${q}">Zona ${q}</button><div class="seg">${ST.map((l, s) => { const n = r.filter(p => p.s === s).length; return n ? `<button class="f${s}" style="flex:${n}" data-z="${q}" data-s="${s}" title="Zona ${q}, ${l}: ${n} orang" aria-label="Zona ${q}, ${l}: ${n} orang">${n}</button>` : ''; }).join('')}</div></div>`; }).join('')}
  <div class="lg">${ST.map((l, s) => `<button data-s="${s}" aria-pressed="${st.s === s}" title="${SD[s]}"><i class="f${s}"></i>${l}</button>`).join('')}</div></section>
  <section class="card" id="daf"><div class="fl">
   ${zs.length > 1 ? `<div class="chips">${[0, ...zs].map(q => `<button data-z="${q}" aria-pressed="${st.z === q}">${q ? 'Zona ' + q : 'Semua'}</button>`).join('')}</div>` : ''}
   <select id="fs" aria-label="Status"><option value="-1">Semua status</option>${ST.map((l, s) => `<option value="${s}" ${st.s === s ? 'selected' : ''}>${l}</option>`).join('')}</select>
   <select id="ft" aria-label="Tipe sales"><option value="">PB dan SPP</option><option ${st.t === 'PB' ? 'selected' : ''}>PB</option><option ${st.t === 'SPP' ? 'selected' : ''}>SPP</option></select>
   <input type="search" id="fq" placeholder="Cari nama atau brand" value="${esc(st.q)}"></div>
  <p>${v.length} orang${st.s >= 0 ? ' · ' + ST[st.s] + ': ' + SD[st.s].toLowerCase() : ''}. Persen = pencapaian target bulan itu. Ketuk judul kolom untuk mengurutkan.</p>
  ${v.length ? `<div class="scroll"><table><thead><tr><th>Salesperson</th><th>Tren</th><th class="n h">${B[0]}</th><th class="n h">${B[1]}</th><th class="n">${B[2]}</th><th class="n">% ${B[2]}</th><th class="n h">Nota per hari</th><th class="n h">Nilai per nota</th><th class="h">Status</th></tr></thead><tbody>${v.map(p => { const mx = Math.max(...p.m.map(x => x[0]), 1); return `<tr data-o="${p.no}" tabindex="0"><td><b>${esc(p.n)}</b><span class="m">Z${p.z} · ${siapa(p)}</span></td>
    <td data-v="${p.m[2][0] - p.m[0][0]}"><span class="sp" role="img" aria-label="${B.map((l, i) => l + ' ' + rp(p.m[i][0])).join(', ')}">${p.m.map(x => `<i style="height:${Math.max(0, x[0] / mx * 100)}%"></i>`).join('')}</span></td>
    ${[0, 1, 2].map(i => `<td class="n ${i < 2 ? 'h' : ''}" data-v="${p.m[i][0]}">${rp(p.m[i][0])}${i < 2 && p.a[i] != null ? `<span class="m">${pa(p.a[i])}</span>` : ''}</td>`).join('')}
    <td class="n" data-v="${p.a[2] ?? ''}">${ac(p.a[2])}</td>
    <td class="n h">${M.nh.t(M.nh.f(p, 2))}</td><td class="n h" data-v="${M.nn.f(p, 2) ?? ''}">${rp(M.nn.f(p, 2))}</td><td class="h">${bd(p.s)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="nd">Tidak ada sales yang cocok. Ubah filter atau kata pencarian.</p>'}</section>
  <p class="note">Sales dihitung tanpa PPN dan sudah dikurangi retur, sama dengan KPI. Nota per hari dan nilai per nota memakai angka ${BP[2]}. Bulan berjalan baru ikut setelah datanya lengkap sampai akhir bulan. Sales yang sudah resign tidak ditampilkan. Data penuh berarti minimal 12 hari ada penjualan dan punya target di setiap bulan.${YM.includes('2026-10') ? ' Target Oktober dari KPI Final Oktober; Zona 3 memakai Budget MTD 31 hari, Rp 109,2 jt per orang.' : ''}</p>`;
}
const pa = v => pc(v, v >= .995 && v < 1 ? 1 : 0);   // 99,6% tidak dibulatkan menjadi 100%
const ac = v => v == null ? '–' : `<b class="${v >= 1 ? 'up' : v < .9 ? 'dn' : ''}">${pa(v)}</b>`;
const org = p => `<b>${esc(p.n)}</b><span class="m">Z${p.z} · ${siapa(p)}</span>`;
const tb = (h, r, ps) => r.length ? `<div class="scroll"><table><thead><tr>${h.map((x, i) => `<th class="${i ? 'n' : ''}">${x}</th>`).join('')}</tr></thead><tbody>${r.map((x, j) => `<tr ${ps ? `data-o="${ps[j].no}" tabindex="0"` : ''}>${x.map((c, i) => `<td class="${i ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="nd">Tidak ada data.</p>';

/* ---------- per orang ---------- */
function uraikan(p, a, b) {   // perubahan sales = hari jualan x nota per hari x nilai per nota (pembagian log, jumlahnya tepat sama)
  const x = p.m[a], y = p.m[b]; if (!(x[0] > 0 && y[0] > 0 && x[1] && y[1])) return null;
  const L = Math.abs(x[0] - y[0]) < 1 ? y[0] : (y[0] - x[0]) / Math.log(y[0] / x[0]);
  return ['hr', 'nh', 'nn'].map(k => ({ k, d: L * Math.log(M[k].f(p, b) / M[k].f(p, a)), x: M[k].f(p, a), y: M[k].f(p, b) }));
}
function grup(R, f) { const o = new Map(); for (const r of R) { const k = f(r); if (!o.has(k)) o.set(k, { k, m: [0, 0, 0], q: 0, r: [] }); const g = o.get(k); g.m[r[1]] += r[6]; g.q += r[5]; g.r.push(r); } return [...o.values()]; }
function notaT(D, R, lim = 60) {
  const a = grup(R, r => r[3]).map(g => ({ no: D.nota[g.k], v: sum(g.m), g, t: g.r[0] })).sort((x, y) => y.v - x.v);
  return `<p class="note">${a.length} struk, total ${rp(sum(a, x => x.v))}.${a.length > lim ? ` Ditampilkan ${lim} terbesar.` : ''}</p>` + tb(['Struk', 'Tanggal', 'Nilai'], a.slice(0, lim).map(x => [`<b>${esc(x.no)}</b><span class="m">${x.g.r.slice(0, 3).map(r => esc(tc(D.item[r[4]][0]))).join(', ')}${x.g.r.length > 3 ? `, dan ${x.g.r.length - 3} lainnya` : ''}</span>`, x.t[2] + ' ' + B[x.t[1]], rp(x.v)]));
}
function bahan(p, D, R, K) {
  const o = [], b = 2, u = k => p.kel[k], cap = { nh: 'Jumlah nota', nn: 'Nilai per nota', hr: 'Hari jualan' };
  const G = p.penuh ? ['nh', 'nn', 'hr'].map(k => { const v = M[k].f(p, b), m = u(k); return { k, v, m, r: v / m, x: p.m[b][0] * (m / v - 1) }; }) : [];
  const lo = G.filter(g => g.r < .95).sort((x, y) => x.r - y.r)[0], hi = G.filter(g => g.r > 1.05).sort((x, y) => y.r - x.r)[0];
  if (hi) o.push([0, 'Kuat', `${cap[hi.k]} di atas kelompok`, `${M[hi.k].l}: ${M[hi.k].t(hi.v)}, sedangkan nilai tengah kelompok ${M[hi.k].t(hi.m)} (${BP[2]}).`]);
  if (lo) o.push([2, 'Kejar', `${cap[lo.k]} di bawah kelompok`, `${M[lo.k].l}: ${M[lo.k].t(lo.v)}, sedangkan nilai tengah kelompok ${M[lo.k].t(lo.m)}. ${lo.k === 'hr' ? 'Cek dulu apakah karena cuti, sakit, atau masuk tetapi tidak ada penjualan.' : `Kalau menyamai kelompok dan angka lain tetap, sales ${BP[2]} bertambah sekitar ${rp(lo.x)}.`}`]);
  const nb = [1, 2].map(i => { const g = grup(R.filter(r => r[1] === i), r => r[3]).map(g => ({ v: sum(g.m), g })).sort((x, y) => y.v - x.v)[0]; return g && { i, v: g.v, s: g.v / p.m[i][0], no: D.nota[g.g.k] }; }).filter(x => x && x.s > .25 && x.s <= 1).sort((x, y) => y.s - x.s)[0];
  if (nb) o.push([2, 'Cek', 'Bergantung pada satu nota besar', `Satu struk (${esc(nb.no)}) senilai ${rp(nb.v)} menyumbang ${pc(nb.s)} dari sales ${B[nb.i]}. Lihat hasil bulan itu tanpa nota ini sebelum menilai trennya.`]);
  if (p.m[1][0] > 0 && p.m[2][0] > 0) {
    const br = grup(R, r => D.item[r[4]][2]).map(g => ({ b: g.k, d: g.m[2] - g.m[1], m: g.m })).sort((x, y) => x.d - y.d), tr = br[0], nk = br[br.length - 1];
    if (tr && tr.d < -.05 * p.m[1][0]) o.push([3, 'Turun', `Brand ${esc(tc(tr.b))} turun paling banyak`, `Dari ${rp(tr.m[1])} di ${B[1]} menjadi ${rp(tr.m[2])} di ${B[2]}.`]);
    if (nk && nk.d > .05 * p.m[1][0]) o.push([0, 'Naik', `Brand ${esc(tc(nk.b))} naik paling banyak`, `Dari ${rp(nk.m[1])} di ${B[1]} menjadi ${rp(nk.m[2])} di ${B[2]}.`]);
  }
  if (p.t === 'PB' && p.penuh) { const v = M.pb.f(p, 2), m = p.kel.pbm; if (m != null && v < m - .05) o.push([2, 'Kejar', 'Porsi Private Brand di bawah sesama sales PB', `${pc(v)} dari sales ${BP[2]}, sedangkan nilai tengah sales PB lain ${pc(m)}.`]); }
  const rt = p.m[2][5] / (p.m[2][0] + p.m[2][5]); if (p.m[2][0] > 0 && rt > .05) o.push([2, 'Cek', `Retur ${BP[2]} cukup besar`, `${rp(p.m[2][5])}, atau ${pc(rt)} dari penjualan sebelum retur.`]);
  return o.sort((x, y) => (x[0] === 0) - (y[0] === 0)).slice(0, 5);
}
async function orang(id) {
  const p = P.find(x => x.no === id); if (!p) { if (S1()) { app.innerHTML = '<p class="nd">Nama Anda belum ada di data target sales. Hubungi Team Leader Anda.</p>'; return; } location.hash = ''; return daftar(); }
  kini = id; const S = S1();
  const ur = P.filter(x => x.z === p.z).sort((x, y) => y.m[2][0] - x.m[2][0]), ix = ur.indexOf(p);
  $('#nav').innerHTML = `${S ? '' : '<button class="ib" data-k="' + klik(() => { location.hash = ''; }) + '" aria-label="Kembali ke daftar">‹</button>'}<h1>${esc(p.n)}<small>Zona ${p.z} · ${siapa(p)}</small></h1><span class="g"></span>${S ? '' : [[-1, '↑', 'Sales sebelumnya'], [1, '↓', 'Sales berikutnya']].map(([d, t, l]) => `<button class="ib" aria-label="${l}" title="${l}" ${ur[ix + d] ? '' : 'disabled'} data-k="${klik(() => { location.hash = 'sales-' + ur[ix + d].no; })}">${t}</button>`).join('')}`;
  const ck = p.id + A.at;
  if (!cache[ck]) {
    app.innerHTML = '<p class="nd">Memuat rincian penjualan…</p>';
    try { const v = await rinci1(p.id); v.r = v.r.map(x => [p.no, ...x]); cache[ck] = v; }
    catch (e) { if (kini === id) app.innerHTML = `<p class="nd">${e.net ? 'Rincian belum bisa dimuat. Periksa koneksi internet, lalu muat ulang halaman.' : esc(e.message)}</p>`; return; }
    if (kini !== id) return;
  }
  const D = cache[ck], R = D.r, K = kelompok(p), pn = P.filter(x => x.z === p.z && x.penuh), jo = p.urut && p.urut[3], rk = i => p.urut[i];
  const d = p.m[2][0] - p.m[1][0], U = uraikan(p, 1, 2), N = { hr: 'hari jualan', nh: 'jumlah nota per hari', nn: 'nilai per nota' };
  const ut = U && U.slice().sort((x, y) => (y.d - x.d) * Math.sign(d))[0];
  const judul = !p.penuh ? `Sales ${BP[2]} ${rp(p.m[2][0])}. Data belum cukup untuk membaca tren tiga bulan.` : `${BP[2]} ${rp(p.m[2][0])}, ${Math.abs(d) < .02 * p.m[1][0] ? 'hampir sama dengan ' + BP[1] : `${d > 0 ? 'naik' : 'turun'} ${rp(Math.abs(d))} dari ${BP[1]}, terutama karena ${N[ut.k]} ${d > 0 ? 'naik' : 'turun'}`}`;
  const rinci = (t, f) => klik(() => sheet(t, notaT(D, R.filter(f))));
  const hari = sum(p.m, x => x[2]), mx = Math.max(...p.m.map(x => x[0]), ...p.g.map(g => g || 0), 1);
  // minggu Senin-Minggu
  const tg = (i, d) => Date.UTC(+YM[i].slice(0, 4), +YM[i].slice(5) - 1, d), aw = tg(0, 1), ak = tg(2, hariBln(YM[2])), t0 = aw - (new Date(aw).getUTCDay() + 6) % 7 * 864e5, nw = Math.floor((ak - t0) / 6048e5) + 1, wk = Array.from({ length: nw }, (_, i) => ({ i, v: 0, d: new Date(t0 + i * 6048e5) })), wi = r => Math.floor((tg(r[1], r[2]) - t0) / 6048e5);
  R.forEach(r => { wk[wi(r)].v += r[6]; }); const wm = Math.max(...wk.map(w => w.v), 1), fd = x => x.getUTCDate() + ' ' + BLN[x.getUTCMonth()];
  wk.forEach(w => { const a = new Date(Math.max(w.d, aw)), b = new Date(Math.min(+w.d + 5184e5, ak)); w.l = fd(a) + ' sampai ' + fd(b); });
  const hw = HR.map((l, i) => { let n = 0; for (let x = aw; x <= ak; x += 864e5) if (new Date(x).getUTCDay() === i) n++; return { l, i, v: sum(R.filter(r => new Date(tg(r[1], r[2])).getUTCDay() === i), r => r[6]) / n }; }), hs = [...hw.slice(1), hw[0]], hm = Math.max(...hw.map(x => x.v), 1);
  const BH = bahan(p, D, R, K);
  app.innerHTML = `<h2 class="lead">${judul}</h2><p class="sub">${bd(p.s)} ${SD[p.s]}.</p>
  <div class="stats">${[
    ['Sales 3 bulan', rp(p.tot), `${B[0]} sampai ${B[2]}`, rinci('Sales 3 bulan, ' + esc(p.n), () => 1)],
    ['Target ' + BP[2], p.a[2] == null ? 'Belum ada' : pa(p.a[2]), p.g[2] ? 'dari ' + rp(p.g[2]) : 'target belum diisi', klik(() => sheet('Target dan pencapaian', tb(['Bulan', 'Sales', 'Target', 'Pencapaian', 'Selisih'], B.map((l, i) => [l, rp(p.m[i][0]), p.g[i] ? rp(p.g[i]) : 'belum ada', ac(p.a[i]), p.g[i] ? dl(p.m[i][0] - p.g[i]) : '–']))))],
    ['Peringkat di zona', p.penuh ? `${rk(2)} dari ${jo}` : '–', p.penuh ? `${B[0]} ke-${rk(0)}, ${B[1]} ke-${rk(1)}` : 'data belum penuh', klik(() => S ? sheet('Peringkat Anda di zona', tb(['Bulan', 'Peringkat'], B.map((l, i) => [l, p.penuh ? rk(i) + ' dari ' + jo : '–']))) : sheet(`Peringkat Zona ${p.z}, ${BP[2]}`, (a => tb(['Salesperson', B[2], 'Target'], a.map((x, i) => [`${i + 1}. ` + org(x), rp(x.m[2][0]), ac(x.a[2])]), a))(pn.slice().sort((x, y) => y.m[2][0] - x.m[2][0]))))],
    ['Rata-rata per hari jualan', rp(hari ? p.tot / hari : null), `${hari} hari ada penjualan`, klik(() => sheet('Hari ada penjualan', tb(['Tanggal', 'Struk', 'Sales'], grup(R, r => (r[1] + 1) * 100 + r[2]).sort((x, y) => y.k - x.k).map(g => [g.k % 100 + ' ' + B[(g.k / 100 | 0) - 1], new Set(g.r.map(r => r[3])).size, rp(sum(g.m))]))))]
  ].map(([l, b, s, k]) => `<button data-k="${k}"><span>${l}</span><b>${b}</b><small>${s}</small></button>`).join('')}</div>
  <section class="card"><h3>${S ? 'Yang bisa diperhatikan' : 'Bahan bicara dengan ' + esc(p.n.split(' ')[0])}</h3><p>${p.penuh ? `Dibandingkan dengan ${K.n} sales lain di ${esc(K.l)}.` : 'Perbandingan kelompok baru dihitung setelah tiga bulan penuh dan ada target.'}</p>
  ${BH.length ? `<ul class="say">${BH.map(([s, l, t, x]) => `<li><span class="bd s${s}">${l}</span><div><b>${t}</b><span>${x}</span></div></li>`).join('')}</ul>` : '<p class="note">Tidak ada yang menonjol dari data ini.</p>'}</section>
  <div class="two"><section class="card"><h3>Sales per bulan dan per minggu</h3><p>Garis hitam = target bulan itu. Ketuk batang untuk melihat struknya.</p>
   ${p.m.map((x, i) => `<button class="bm" data-k="${rinci('Sales ' + B[i] + ', ' + esc(p.n), r => r[1] === i)}"><b>${B[i]}</b><div class="bar"><i style="width:${Math.max(0, x[0] / mx * 100)}%"></i>${p.g[i] ? `<u style="left:calc(${p.g[i] / mx * 100}% - 1px)"></u>` : ''}</div><span class="n">${rp(x[0])}<span class="m">${p.a[i] == null ? 'target belum ada' : pa(p.a[i]) + ' dari target'}</span></span></button>`).join('')}
   <div class="wk">${wk.map(w => `<button data-w="${w.i}" data-k="${rinci(w.l, r => wi(r) === w.i)}" aria-label="${w.l}: ${rp(w.v)}"><i style="height:${Math.max(0, w.v / wm * 100)}%"></i></button>`).join('')}</div><div class="wl">${B.map((l, i) => `<span style="flex:${i < 2 ? (tg(i + 1, 1) - (i ? tg(i, 1) : t0)) / 6048e5 : nw - (tg(2, 1) - t0) / 6048e5}">${l}</span>`).join('')}</div><div class="tipw" id="tw">Minggu terbaik: ${(w => w.l + ', ' + rp(w.v))(wk.slice().sort((a, b) => b.v - a.v)[0])}</div></section>
  <section class="card" id="ur"></section></div>
  <section class="card"><h3>Dibandingkan kelompok</h3><p>${p.penuh ? `Nilai tengah ${K.n} sales lain di ${esc(K.l)}. Selisih memakai angka ${BP[2]}.` : 'Kolom kelompok hanya sebagai gambaran karena data orang ini belum penuh.'}</p><div class="scroll"><table><thead><tr><th>Ukuran</th><th class="n h">${B[0]}</th><th class="n">${B[1]}</th><th class="n">${B[2]}</th><th class="n">Kelompok</th><th class="n h">Selisih</th></tr></thead><tbody>${Object.entries(M).map(([k, o]) => { const m = p.kel[k], v = o.f(p, 2); return `<tr><td>${o.l}</td>${[0, 1, 2].map(i => `<td class="n ${i ? '' : 'h'}" data-v="${o.f(p, i) ?? ''}">${o.f(p, i) == null ? '–' : o.t(o.f(p, i))}</td>`).join('')}<td class="n" data-v="${m ?? ''}">${o.t(m)}</td><td class="n h" data-v="${v == null || m == null ? '' : k === 'pb' ? v - m : v / m - 1}">${v == null || m == null ? '–' : k === 'pb' ? dl(Math.round((v - m) * 100), x => x + ' poin') : dl(Math.round((v / m - 1) * 100), x => x + '%')}</td></tr>`; }).join('')}</tbody></table></div></section>
  <section class="card" id="mix"></section>
  <div class="two"><section class="card"><h3>Hari terkuat</h3><p>Rata-rata sales per hari kalender, ${B[0]} sampai ${B[2]}.</p>${hs.map(x => `<button class="bm" data-k="${rinci('Hari ' + x.l, r => new Date(tg(r[1], r[2])).getUTCDay() === x.i)}"><b>${x.l}</b><div class="bar"><i style="width:${Math.max(0, x.v / hm * 100)}%"></i></div><span class="n">${rp(x.v)}</span></button>`).join('')}</section>
  <section class="card"><h3>Struk terbesar</h3><p>Lima nilai tertinggi dalam tiga bulan.</p>${notaT(D, R, 5).replace(/<p.*?<\/p>/, '')}<button class="more" data-k="${rinci('Struk terbesar, ' + esc(p.n), () => 1)}">Lihat lebih banyak</button></section></div>
  <p class="note">Hari ada penjualan dihitung dari struk, bukan absensi. Cuti dan libur belum diperhitungkan.</p>`;
  const gu = () => { const [a, b] = [[0, 1], [1, 2], [0, 2]][st.dr], u = uraikan(p, a, b), t = p.m[b][0] - p.m[a][0], x = u && Math.max(...u.map(q => Math.abs(q.d)), 1);
    $('#ur').innerHTML = `<h3>Kenapa naik atau turun</h3><p>Sales = hari jualan × nota per hari × nilai per nota.</p><div class="chips">${[[0, 1], [1, 2], [0, 2]].map(([x, y]) => `${B[x]} ke ${B[y]}`).map((l, i) => `<button data-dr="${i}" aria-pressed="${st.dr === i}">${l}</button>`).join('')}</div>
    ${u && Math.min(p.m[a][2], p.m[b][2]) >= 12 ? u.map(q => `<div class="dv"><span>${M[q.k].l}<span class="m">${M[q.k].t(q.x)} → ${M[q.k].t(q.y)}</span></span><div class="x"><i style="${q.d < 0 ? 'right' : 'left'}:50%;width:${Math.abs(q.d) / x * 50}%;background:${q.d < 0 ? 'var(--bad)' : 'var(--ok)'}"></i></div><span class="n">${q.d < 0 ? '-' : '+'}${rp(Math.abs(q.d)).replace('Rp ', '')}</span></div>`).join('') + `<div class="dv"><b>Perubahan sales</b><span></span><b class="n ${t < 0 ? 'dn' : 'up'}">${t < 0 ? '-' : '+'}${rp(Math.abs(t)).replace('Rp ', '')}</b></div>` : '<p class="nd">Salah satu bulan punya kurang dari 12 hari penjualan, jadi belum bisa dibandingkan.</p>'}`; };
  const gm = () => { const f = { b: r => D.item[r[4]][2] || 'TANPA BRAND', k: r => D.item[r[4]][1], i: r => r[4] }[st.mx], a = grup(R, f).sort((x, y) => sum(y.m) - sum(x.m)), nm = g => st.mx === 'i' ? D.item[g.k][0] : g.k;
    const bar = g => `<tr data-k="${klik(() => sheet(esc(tc(nm(g))), (st.mx === 'i' ? '' : tb(['Item', 'Qty', 'Sales'], grup(g.r, r => r[4]).sort((x, y) => sum(y.m) - sum(x.m)).slice(0, 40).map(q => [esc(tc(D.item[q.k][0])), nf(q.q), rp(sum(q.m))])) + '<h3 style="margin-top:18px">Struk</h3>') + notaT(D, g.r, 30)))}" tabindex="0" data-o=""><td><b>${esc(tc(nm(g)))}</b></td>${g.m.map((v, i) => `<td class="n ${i < 1 ? 'h' : ''}" data-v="${v}">${rp(v)}</td>`).join('')}<td class="n" data-v="${g.m[2] - g.m[1]}">${dl(g.m[2] - g.m[1])}</td><td class="n h">${pc(sum(g.m) / p.tot)}</td></tr>`;
    const tbl = r => `<div class="scroll"><table><thead><tr><th>${{ b: 'Brand', k: 'Kategori', i: 'Item' }[st.mx]}</th><th class="n h">${B[0]}</th><th class="n">${B[1]}</th><th class="n">${B[2]}</th><th class="n">${B[1]} ke ${B[2]}</th><th class="n h">Porsi 3 bulan</th></tr></thead><tbody>${r.map(bar).join('')}</tbody></table></div>`;
    $('#mix').innerHTML = `<h3>Apa yang dijual</h3><p>Delapan terbesar dalam tiga bulan. Ketuk baris untuk melihat item dan struknya.</p><div class="chips" style="margin-bottom:8px">${[['b', 'Brand'], ['k', 'Kategori'], ['i', 'Item']].map(([k, l]) => `<button data-mx="${k}" aria-pressed="${st.mx === k}">${l}</button>`).join('')}</div>${tbl(a.slice(0, 8))}${a.length > 8 ? `<button class="more" data-k="${klik(() => sheet('Apa yang dijual, ' + esc(p.n), tbl(a.slice(0, 100))))}">Lihat ${Math.min(a.length, 100)} terbesar</button>` : ''}`; };
  gu(); gm(); app.gu = gu; app.gm = gm;
  const tw = $('#tw'), tx = tw.textContent; app.querySelectorAll('[data-w]').forEach(b => { const w = wk[b.dataset.w]; b.onmouseenter = b.onfocus = () => { tw.textContent = w.l + ': ' + rp(w.v); }; b.onmouseleave = b.onblur = () => { tw.textContent = tx; }; });
}

function gambar() {
  aksi = []; kini = null; tutup();
  const h = location.hash.match(/^#sales-(\d+)$/); if (S1()) return orang(P[0] ? P[0].no : '');
  h ? orang(h[1]) : daftar();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-k],[data-o],[data-dr],[data-mx],[data-z],[data-s]');
  if (e.target === $('#ov') || e.target.closest('#sx')) return tutup();
  if (!t || e.target.closest('th')) return; const d = t.dataset;
  if (d.k) return aksi[d.k](); if (d.o) { tutup(); const s = '#sales-' + d.o; return location.hash === s ? gambar() : location.hash = s; }
  if (d.dr) { st.dr = +d.dr; return app.gu(); } if (d.mx) { st.mx = d.mx; return app.gm(); }
  if (d.z !== undefined || d.s !== undefined) { const y = scrollY; if (d.z !== undefined) st.z = +d.z; if (d.s !== undefined) st.s = d.z === undefined && st.s === +d.s ? -1 : +d.s; else if (t.closest('.zr')) st.s = -1; gambar(); scrollTo(0, y); if (t.closest('.zr')) $('#daf').scrollIntoView({ block: 'start' }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') tutup(); if (e.key === 'Enter' && e.target.matches('tr[tabindex]')) e.target.click(); });
document.addEventListener('change', e => { const i = e.target.id; if (i === 'fs') { st.s = +e.target.value; gambar(); } if (i === 'ft') { st.t = e.target.value; gambar(); } });
document.addEventListener('input', e => { if (e.target.id === 'fq') { st.q = e.target.value; const c = e.target.selectionStart; gambar(); const q = $('#fq'); q.focus(); q.setSelectionRange(c, c); } });
addEventListener('hashchange', () => { gambar(); scrollTo(0, 0); });

/* ---------- muat data ---------- */
const BP = ['', '', ''], NB = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const hariBln = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate(), lbl = ym => NB[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);
const jalan = {};
// baris struk tidak berubah selama waktu datanya (at) sama, jadi salinan di HP dipakai tanpa bertanya lagi
function rinci1(id) {
  return jalan[id] || (jalan[id] = (async () => {
    const a = { p_id: id }, c = await SALES.cached('analisa_sales_rinci', a);
    if (c && c.v && c.v.at === A.at) return { item: c.v.item, nota: c.v.nota, r: c.v.r };
    const v = await SALES.rpc('analisa_sales_rinci', a); SALES.simpan('analisa_sales_rinci', a, { ...v, at: A.at }); return v;
  })().finally(() => { delete jalan[id]; }));
}
function pakai(v) {
  A = v;
  if (!v || !v.ok) { $('#nav small').textContent = ''; app.innerHTML = SALES.page(v && v.login ? 'Masuk dulu' : 'Tidak tersedia', esc(v && v.msg)); return; }
  if (v.kosong) { app.innerHTML = '<p class="nd">Belum ada bulan dengan data penjualan lengkap.</p>'; return; }
  YM = v.bulan; B = YM.map(m => BLN[+m.slice(5) - 1]); YM.forEach((m, i) => { BP[i] = NB[+m.slice(5) - 1]; }); SD = SDf();
  const t = YM.map(m => m.slice(0, 4)); rentang = `${B[0]}${t[0] === t[2] ? '' : ' ' + t[0]} sampai ${B[2]} ${t[2]}`;
  const kurang = YM.filter((m, i) => !v.ada[i]); if (kurang.length) return lengkapi(kurang);
  P = v.p; P.forEach(siap); gambar();
}
/* Riwayat bulan yang belum ada: diisi sekali dari Sales Detail Report By Salesperson (.csv) yang tanggalnya memuat bulan itu penuh. Bulan yang sudah ada tidak diubah. */
function lengkapi(K) {
  const nm = K.map(lbl).join(' dan ');
  $('#nav').innerHTML = `<h1>Analisa Sales 3 Bulan<small>${rentang}</small></h1>`;
  app.innerHTML = `<h2 class="lead">Data penjualan ${nm} belum ada</h2><section class="card up-k">${A.upload ? `<p>Analisa ini memerlukan tiga bulan penuh. Pilih file Sales Detail Report By Salesperson (.csv) yang tanggalnya memuat ${nm}, misalnya Salper YTD.CSV. Cukup sekali.</p>
    <label for="fu"><b>File .csv</b></label><input type="file" id="fu" accept=".csv,text/csv"><button class="btn" id="bu" disabled>Simpan</button><p id="mu" role="status" style="margin-top:12px"></p>` : '<p>Analisa ini memerlukan tiga bulan penuh. Team Leader atau Manager perlu melengkapi datanya dulu di halaman ini.</p>'}</section>`;
  const f = $('#fu'), b = $('#bu'), m = $('#mu'); if (!f) return;
  f.onchange = () => { b.disabled = !f.files[0]; m.textContent = ''; };
  b.onclick = async () => {
    const F = f.files[0]; b.disabled = f.disabled = true;
    try {
      m.textContent = 'Membaca file…'; await new Promise(r => setTimeout(r, 30));
      const bagi = pisah(new TextDecoder('windows-1252').decode(await F.arrayBuffer()), K); let n = 0;
      for (const ym of K) {
        const s = bagi[ym]; if (!s) continue; n++;
        m.textContent = `Menyimpan ${lbl(ym)}…`;
        await SALES.simpanUp('struk_simpan', { p_ym: ym, p_upto: hariBln(ym), p_item: s.item, p_sales: s.sales, p_baris: s.r, p_files: [F.name] }, 'Riwayat struk ' + lbl(ym), [F.name], k => { m.textContent = `Server sibuk, percobaan ke-${k}…`; });
      }
      if (!n) throw new Error(`File ini tidak memuat ${nm} secara penuh, dari tanggal 1 sampai akhir bulan. Cetak ulang dengan tanggal yang sesuai.`);
      m.textContent = 'Tersimpan. Memuat analisa…'; await muat();
    } catch (e) { const el = $('#mu'); if (el) { el.textContent = e.message; b.disabled = f.disabled = false; } }
  };
}
// pisahkan baris per bulan; bulan yang tidak penuh dilewati
function pisah(t, K) {
  const L = t.split(/\r?\n/), h = L.slice(0, 20).findIndex(l => /Receipt Date/i.test(l)), o = {};
  if (h < 0 || !/Salesperson ID/i.test(L[h])) throw new Error('Ini bukan file Sales Detail Report By Salesperson (.csv).');
  const R = Object.fromEntries(K.map(k => [k, []])), T = Object.fromEntries(K.map(k => [k, new Set()]));
  for (let i = h + 1; i < L.length; i++) {
    const m = /^"?(\d\d?)\/(\d\d?)\/(\d{4}|\d\d)\b/.exec(L[i]); if (!m) continue;
    const ym = (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0'); if (R[ym]) { R[ym].push(L[i]); T[ym].add(+m[1]); }
  }
  for (const k of K) if (T[k].has(1) && T[k].has(hariBln(k))) o[k] = OLAH.struk(OLAH.csvRows([L[h], ...R[k]].join('\n')), hariBln(k));
  return o;
}
async function muat() {
  try { await SALES.swr('analisa_sales', {}, pakai); }
  catch (e) { if (!A) { $('#nav small').textContent = ''; app.innerHTML = SALES.page(e instanceof SALES.NoLogin ? 'Masuk dulu' : 'Belum bisa ditampilkan', esc(e.message)); } }
}
muat();
}
