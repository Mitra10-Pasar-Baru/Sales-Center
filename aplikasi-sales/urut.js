/* Urutkan tabel dengan mengetuk judul kolom. Berlaku otomatis untuk semua <table> yang punya <thead>, termasuk yang digambar ulang.
   - Ketukan pertama: angka/tanggal dari yang terbesar/terbaru, teks dari A. Ketukan berikutnya membalik urutan. Sel kosong selalu di bawah.
   - Nilai dibaca dari isi sel ("Rp 1,2 M", "▼ 3,4%", "24 Des 2026"); keterangan kecil (.m) diabaikan. data-v pada <td> menggantikannya.
   - Baris total (tr.tot) tetap di bawah. Kolom berjudul "#" dinomori ulang. Judul dengan data-tetap = tabelnya tidak bisa diurutkan.
   - Tabel yang dipotong ("Tampilkan semua") memakai URUT.baris(data, batas, fungsiBaris), supaya yang diurutkan semua datanya, bukan hanya yang tampil. */
(function (root) {
  const BLN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7, agu: 8, agt: 8, sep: 9, okt: 10, nov: 11, des: 12 };
  const KALI = { M: 1e9, jt: 1e6, rb: 1e3 };
  const PILIH = new Map();      // urutan yang dipilih, supaya tetap setelah halaman digambar ulang
  const SISA = new Map();       // baris di luar batas tampil, baru dibuat saat tabel diurutkan
  const INFO = new WeakMap();   // tabel -> { kunci }
  let no = 0;

  const css = document.createElement('style');
  css.textContent = `th>.urut{font:inherit;color:inherit;letter-spacing:inherit;text-align:inherit;background:none;border:0;margin:0;padding:0;cursor:pointer}
thead th.bisa{cursor:pointer}thead th.bisa:hover,thead th[aria-sort]{color:var(--c,var(--pri,#0b4ea2))}
th>.urut:focus-visible{outline:2px solid var(--c,var(--pri,#0b4ea2));outline-offset:3px;border-radius:3px}
th:not(.n)>.urut::after,th.n>.urut::before{content:"↕";display:inline-block;width:1em;text-align:center;opacity:.45;font-weight:400}
th:not(.n)>.urut::after{margin-left:3px}th.n>.urut::before{margin-right:3px}
th[aria-sort]>.urut::after,th[aria-sort]>.urut::before{opacity:1;font-weight:700}
th[aria-sort=descending]:not(.n)>.urut::after,th.n[aria-sort=descending]>.urut::before{content:"↓"}
th[aria-sort=ascending]:not(.n)>.urut::after,th.n[aria-sort=ascending]>.urut::before{content:"↑"}
@media(pointer:coarse){th>.urut{min-height:30px}}`;
  document.head.appendChild(css);

  const teks = (e, kecil) => { let s = ''; e.childNodes.forEach(n => { if (n.nodeType === 3) s += n.nodeValue; else if (n.nodeType === 1 && (kecil || !n.classList.contains('m'))) s += teks(n, kecil) + (n.tagName === 'BR' ? ' ' : ''); }); return s; };
  const rapi = s => s.replace(/\s+/g, ' ').trim();
  const isi = td => td ? td.dataset.v !== undefined ? td.dataset.v : rapi(teks(td)) || rapi(teks(td, 1)) : '';
  const kosong = s => !s || /^[-–—…]$/.test(s);

  /* angka atau tanggal dari teks; null bila bukan. longgar = boleh ada satuan di belakang angka */
  function angka(s, longgar) {
    let m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]*(?: (\d{4}))?(?=$|[\s,])/.exec(s);
    if (m && BLN[m[2].toLowerCase()] && (longgar || m[0] === s)) return (+m[3] || 0) * 1e4 + BLN[m[2].toLowerCase()] * 100 + +m[1];
    m = /^([▲▼]?)\s*([±+\-−]?)\s*(Rp)?\s*([\-−]?)\s*(\d[\d.]*(?:,\d+)?)\s*(?:(M|jt|rb)(?![A-Za-z]))?\s*%?/.exec(s);
    if (!m || (!longgar && m[0].trim() !== s)) return null;
    const v = +m[5].replace(/\./g, '').replace(',', '.') * (m[3] && m[6] ? KALI[m[6]] : 1);
    return isNaN(v) ? null : m[1] === '▼' || /[-−]/.test(m[2] + m[4]) ? -v : v;
  }

  /* nilai satu kolom: semua angka, atau semua teks */
  function kolom(R, k, n) {
    const S = R.map(r => isi(r.cells[k])), dv = R.map(r => r.cells[k] && r.cells[k].dataset.v !== undefined);
    const A = S.map((s, i) => kosong(s) ? null : dv[i] ? (isNaN(+s) ? null : +s) : angka(s, n)), ada = S.filter(s => !kosong(s)).length, cocok = A.filter(v => v !== null).length;
    return ada && (cocok === ada || (n && cocok)) ? { num: 1, v: A } : { num: 0, v: S.map(s => kosong(s) ? null : s) };
  }

  const judul = th => rapi(teks(th));
  const tetap = r => r.classList.contains('tot') || (r.cells.length === 1 && r.cells[0].colSpan > 1);
  const kepala = t => t.tHead && t.tHead.rows.length ? [...t.tHead.rows[t.tHead.rows.length - 1].cells] : [];
  /* elemen sebelum tabel di kartu yang sama: judul (h2/h3) dan keterangan urutannya */
  function atas(t) { let e = t.parentElement && t.parentElement.matches('.scroll,.tbl') ? t.parentElement : t, h = null, p = null; while ((e = e.previousElementSibling)) { if (e.matches('h2,h3')) { h = e; break; } if (e.matches('p.sub')) p = e; if (e.querySelector('table')) break; } return { h, p }; }
  function kunci(t, H, pakai) {
    const s = t.closest('.sheet'), a = atas(t).h, dasar = [s ? rapi((s.querySelector('h2') || s).textContent) : '', a ? rapi(a.textContent).replace(/\s*\([^)]*\)/g, '') : '', H.map(judul).join('|')].join('¦');
    const i = pakai[dasar] = (pakai[dasar] || 0) + 1; return dasar + '¦' + i;
  }

  function terap(t, p) {
    const H = kepala(t), tb = t.tBodies[0], th = H[p.k], o = INFO.get(t); if (!tb || !th) return;
    if (!o.semua) { // baris yang belum digambar ikut diurutkan
      const R = [...tb.rows], s = R.find(r => r.dataset.sisa); o.batas = 0;
      if (s) { const f = SISA.get(s.dataset.sisa), b = document.createElement('tbody'); o.batas = R.indexOf(s); if (f) { b.innerHTML = f(); R.splice(o.batas, 1, ...b.rows); } }
      o.akhir = R.filter(tetap); o.semua = R.filter(r => !tetap(r) && !r.dataset.sisa);
    }
    const C = o['k' + p.k] || (o['k' + p.k] = kolom(o.semua, p.k, th.classList.contains('n')));
    if (!p.d) p.d = C.num ? -1 : 1;
    const I = o.semua.map((_, i) => i).sort((a, b) => { const x = C.v[a], y = C.v[b]; if (x === null || y === null) return (x === null) - (y === null) || a - b; return (C.num ? x - y : x.localeCompare(y, 'id', { numeric: true, sensitivity: 'base' })) * p.d || a - b; });
    const L = (o.batas ? I.slice(0, o.batas) : I).map(i => o.semua[i]), n = H.findIndex(h => judul(h) === '#');
    if (n >= 0) L.forEach((r, i) => { r.cells[n].textContent = i + 1; });
    tb.replaceChildren(...L, ...o.akhir);
    H.forEach((h, i) => i === p.k ? h.setAttribute('aria-sort', p.d > 0 ? 'ascending' : 'descending') : h.removeAttribute('aria-sort'));
    keterangan(t);
  }

  /* tulisan "Urut dari ..." dan tombol Urutan tidak lagi benar setelah tabel diurutkan sendiri */
  function keterangan(t) {
    const { h, p } = atas(t), s = t.closest('.sheet'), ganti = e => { if (!e || e.children.length) return; const v = e.textContent.replace(/(?:kategori )?\burut\b[^·]*/i, 'Diurutkan lewat judul kolom').replace(/, dari (?:yang|selisih) .*$/, ''); if (v !== e.textContent) e.textContent = v.replace(/, D/, ', d'); };
    ganti(p); ganti(h); if (s && s.querySelectorAll('table').length === 1) ganti(s.querySelector('header small'));
    if (!s) document.querySelectorAll('[aria-label="Urutan"] [aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  }

  function pasang() {
    const pakai = {};
    document.querySelectorAll('table').forEach(t => {
      const H = kepala(t); if (!H.length || H.some(h => h.dataset.tetap !== undefined)) return;
      const lama = INFO.get(t); if (lama) { pakai[lama.kunci.replace(/¦\d+$/, '')] = +lama.kunci.split('¦').pop(); return; }
      const K = kunci(t, H, pakai); INFO.set(t, { kunci: K });
      const bisa = t.tBodies[0] && [...t.tBodies[0].rows].filter(r => !tetap(r)).length > 1; if (!bisa) return;
      H.forEach(h => { if (!judul(h) || judul(h) === '#') return; const b = document.createElement('button'); b.type = 'button'; b.className = 'urut'; b.title = 'Urutkan'; b.append(...h.childNodes); h.append(b); h.classList.add('bisa'); });
      const p = PILIH.get(K); if (p) terap(t, p);
    });
    SISA.forEach((_, k) => { if (!document.querySelector(`tr[data-sisa="${k}"]`)) SISA.delete(k); });
  }

  document.addEventListener('click', e => {
    const h = e.target.closest && e.target.closest('th.bisa'); if (!h) return;
    const t = h.closest('table'), o = INFO.get(t), k = kepala(t).indexOf(h); if (!o || k < 0) return;
    const l = PILIH.get(o.kunci), p = l && l.k === k ? { k, d: -l.d } : { k, d: 0 };
    PILIH.set(o.kunci, p); terap(t, p);
  });
  const lupa = () => PILIH.clear();
  addEventListener('hashchange', lupa);
  /* memilih tombol Urutan membatalkan urutan dari judul kolom */
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[aria-label="Urutan"] button')) lupa(); }, true);

  new MutationObserver(pasang).observe(document.documentElement, { childList: true, subtree: true });
  pasang();

  root.URUT = {
    baris(R, n, f) { const a = R.slice(0, n).map(f).join(''); if (R.length <= n) return a; const k = String(++no); SISA.set(k, () => R.slice(n).map((x, i) => f(x, i + n)).join('')); return a + `<tr hidden data-sisa="${k}"></tr>`; }
  };
})(window);
