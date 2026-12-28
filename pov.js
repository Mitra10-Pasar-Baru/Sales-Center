/* Menu "Lihat sebagai karyawan" (mode POV): melihat Sales Center dan Aplikasi Absensi sebagai karyawan lain tanpa login ulang.
   Hanya untuk akun yang terdaftar di tabel pov_pemilik, dan hanya melihat: server mengganti identitas serta menolak semua perubahan
   (fungsi pov_pre di database). Karyawan yang dipilih disimpan di memori halaman portal saja, jadi memuat ulang selalu kembali ke
   akun sendiri. jembatan.js dan halaman di dalam iframe membacanya lewat window.top.SC_POV. */
(function (w) {
  let cur = null, akses = null, akhir = [], K = null, pita = null, lembar = null, semua = null, muatKe = 0;
  const PERAN = { staff: 'Staff', team_leader: 'Team Leader', manager: 'Manager', store_manager: 'Store Manager', hr: 'HR' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const IC = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const css = document.createElement('style');
  css.textContent = ':root{--pov:#6d28d9}.pov-pita{display:none;align-items:center;gap:8px;background:var(--pov);color:#fff;padding:7px 12px;height:52px}.pov-on .pov-pita{display:flex}' +
    '.pov-pita svg{flex:none}.pov-pita div{flex:1;min-width:0;line-height:1.2}.pov-pita b,.pov-pita small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pov-pita b{font-size:14px}.pov-pita small{font-size:12px}' +
    '.pov-pita button{border:1px solid rgba(255,255,255,.5);background:none;color:#fff;border-radius:8px;font:600 13px system-ui,sans-serif;padding:0 12px;height:38px;cursor:pointer;flex:none}.pov-pita button.p{background:#fff;color:var(--pov);border-color:#fff}' +
    '.pov-on .viewer.emb iframe{height:calc(100vh - 118px);height:calc(100dvh - 118px)}' +
    '.pov-buka{display:flex;align-items:center;gap:10px;width:100%;border:1px solid #cdb8f3;background:#f4effd;color:#4c1d95;border-radius:12px;padding:10px 12px;font:600 14px system-ui,sans-serif;text-align:left;cursor:pointer;flex:none}.pov-buka svg{flex:none}.udrop .pov-buka{margin-bottom:8px}main>.pov-buka{margin:0 0 14px}body.fit main>.pov-buka{margin:0}@media (min-width:701px){body.fit main>.pov-buka{margin:0 0 14px}}' +
    '.pov-lb{position:fixed;inset:0;z-index:120;background:rgba(15,23,42,.55);display:none;justify-content:center;align-items:flex-end}.pov-lb.open{display:flex}' +
    '.pov-box{background:#fff;color:var(--ink);width:100%;max-width:520px;height:88vh;height:88dvh;border-radius:16px 16px 0 0;display:flex;flex-direction:column;overflow:hidden}@media (min-width:701px){.pov-lb{align-items:center}.pov-box{border-radius:16px;height:80vh}}' +
    '.pov-at{padding:14px 16px 10px;border-bottom:1px solid var(--line);flex:none}.pov-at h3{margin:0;font-size:17px;display:flex;justify-content:space-between;align-items:center}.pov-at h3 button{border:0;background:#eef1f6;border-radius:50%;width:40px;height:40px;font-size:16px;cursor:pointer}' +
    '.pov-at p{margin:4px 0 10px;font-size:13px;color:var(--muted);line-height:1.4}.pov-at input{width:100%;height:44px;border:1px solid #c8d1dd;border-radius:10px;padding:0 12px;font-size:16px}' +
    '.pov-ps{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pov-ps button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:0 12px;height:36px;font:600 13px system-ui,sans-serif;color:var(--ink);cursor:pointer}.pov-ps button[aria-pressed=true]{background:var(--blue);color:#fff;border-color:var(--blue)}' +
    '.pov-ls{flex:1;overflow-y:auto;padding:0 16px 20px}.pov-ls h4{margin:14px 0 4px;font-size:12.5px;color:var(--muted)}.pov-ls>button{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;border:0;border-bottom:1px solid var(--line);background:none;text-align:left;font:inherit;color:inherit;padding:6px 0;cursor:pointer}.pov-ls>button:disabled{opacity:.6;cursor:default}' +
    '.pov-ls .n{flex:1;min-width:0}.pov-ls .n b,.pov-ls .n small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pov-ls .n b{font-size:14.5px}.pov-ls .n small{font-size:12.5px;color:var(--muted)}.pov-ls .k{font-size:12px;color:var(--muted);flex:none}.pov-ls .x{padding:24px 0;text-align:center;color:var(--muted);font-size:14px}.pov-er{color:#b42318;font-size:13px;margin:8px 0 0}';
  document.head.appendChild(css);

  function pasangPita() {
    pita = document.createElement('div'); pita.className = 'pov-pita'; pita.setAttribute('role', 'status');
    pita.innerHTML = IC + '<div><b></b><small></small></div><button type="button">Ganti</button><button type="button" class="p">Selesai</button>';
    const b = pita.querySelectorAll('button'); b[0].onclick = pilih; b[1].onclick = () => selesai();
    document.querySelector('header').appendChild(pita);
  }
  function gambarPita() {
    if (!pita) pasangPita();
    document.documentElement.classList.toggle('pov-on', !!cur);
    if (cur) { pita.querySelector('b').textContent = 'POV ' + cur.name; pita.querySelector('small').textContent = 'Hanya melihat · ' + (PERAN[cur.role] || ''); }
  }
  function terapkan(e, a) {
    cur = e; akses = a; tutup(); gambarPita(); K.ganti();   // K.ganti: portal melupakan data akun sebelumnya dan memuat ulang halaman
  }
  // Membuka POV: dicatat di Audit log, lalu dipastikan server benar-benar menjawab sebagai karyawan itu.
  async function mulai(e) {
    if (K.sibuk()) throw new Error('Tunggu sampai upload selesai, lalu coba lagi.');
    const ke = ++muatKe, uid = K.uid();
    await K.rpc('pov_mulai', { p_emp: e.id });
    const [p, a] = await Promise.all([K.rpc('my_profile', {}, e.id), K.rpc('sales_access', {}, e.id)]);
    if (ke !== muatKe || uid !== K.uid()) return;
    if (!p || p.id !== e.id) throw new Error('POV ' + e.name + ' tidak bisa dibuka.');
    akhir = [e.id, ...akhir.filter(x => x !== e.id)].slice(0, 3);
    terapkan({ id: e.id, name: e.name, nik: e.nik, role: e.role, department: e.department || '' }, a);
  }
  function selesai() { muatKe++; if (cur) terapkan(null, null); }

  let q = '', r = '', galat = '', sibuk = null;
  function tutup() { if (lembar) lembar.classList.remove('open'); }
  function pilih() {
    if (!lembar) {
      lembar = document.createElement('div'); lembar.className = 'pov-lb';
      lembar.innerHTML = '<div class="pov-box" role="dialog" aria-modal="true" aria-label="Lihat sebagai karyawan"><div class="pov-at"><h3>Lihat sebagai karyawan<button type="button" aria-label="Tutup">✕</button></h3>' +
        '<p>Buka Sales Center dan Absensi dari POV karyawan lain. Mode ini hanya melihat, dan setiap POV yang dibuka tercatat di Audit log.</p><input type="search" placeholder="Cari nama, NIK, atau bagian" aria-label="Cari karyawan">' +
        '<div class="pov-ps" role="group" aria-label="Saring peran">' + [['', 'Semua'], ['staff', 'Staff'], ['team_leader', 'Team Leader'], ['manager', 'Manager'], ['hr', 'HR']].map(x => '<button type="button" data-r="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><p class="pov-er" role="alert"></p></div><div class="pov-ls"></div></div>';
      document.body.appendChild(lembar);
      lembar.addEventListener('click', e => {
        if (e.target === lembar || e.target.closest('h3 button')) { muatKe++; sibuk = null; tutup(); return; }
        const p = e.target.closest('[data-r]'), b = e.target.closest('[data-e]');
        if (p) { r = p.dataset.r; daftar(); }
        else if (e.target.closest('[data-ulang]')) muat();
        else if (b && !sibuk) {
          const x = semua.find(y => y.id === b.dataset.e); sibuk = x.id; galat = ''; daftar();
          mulai(x).catch(err => { galat = err.net ? 'Tidak ada koneksi. Periksa internet, lalu coba lagi.' : err.message; }).finally(() => { if (sibuk === x.id) sibuk = null; daftar(); });
        }
      });
      lembar.querySelector('input').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); daftar(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && lembar.classList.contains('open')) { muatKe++; sibuk = null; tutup(); } });
    }
    q = r = galat = ''; sibuk = null; lembar.querySelector('input').value = ''; lembar.classList.add('open'); muat();
  }
  function muat() {
    galat = ''; daftar();
    K.rpc('pov_daftar', {}).then(d => { semua = d || []; daftar(); }, e => { if (!semua) lembar.querySelector('.pov-ls').innerHTML = '<div class="x">' + esc(e.net ? 'Tidak ada koneksi internet.' : e.message) + '<br><br><button type="button" class="btn" data-ulang>Coba lagi</button></div>'; });
  }
  function daftar() {
    const ls = lembar.querySelector('.pov-ls');
    lembar.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r));
    lembar.querySelector('.pov-er').textContent = galat;
    if (!semua) { ls.innerHTML = '<div class="x">Memuat…</div>'; return; }
    const L = semua.filter(e => (!r || e.role === r) && (!q || (e.name + ' ' + e.nik + ' ' + (e.department || '')).toLowerCase().includes(q)));
    const baris = e => { const ini = cur && cur.id === e.id;
      return '<button type="button" data-e="' + esc(e.id) + '"' + (!e.aktif || ini || sibuk ? ' disabled' : '') + '><span class="n"><b>' + esc(e.name) + '</b><small>' + esc(e.nik) + ' · ' + esc(PERAN[e.role] || e.role) + '</small></span><span class="k">' + (sibuk === e.id ? 'Membuka…' : ini ? 'Sedang dilihat' : e.aktif ? '›' : 'Belum aktivasi') + '</span></button>'; };
    const grup = (t, a) => a.length ? '<h4>' + esc(t) + '</h4>' + a.map(baris).join('') : '';
    ls.innerHTML = (!q && !r ? grup('Terakhir dilihat', akhir.map(i => semua.find(e => e.id === i)).filter(Boolean)) : '') +
      [...new Set(L.map(e => e.department || 'Lainnya'))].sort().map(g => grup(g, L.filter(e => (e.department || 'Lainnya') === g))).join('') || '<div class="x">Tidak ada karyawan yang cocok.</div>';
  }
  w.SC_POV = { kini: () => cur, akses: () => akses, setAkses: a => { akses = a; }, terakhir: () => akhir, mulai, selesai, pilih, IC, PERAN,
    lupa: () => { semua = null; akhir = []; selesai(); }, siap: k => { K = k; pasangPita(); } };
})(window);
