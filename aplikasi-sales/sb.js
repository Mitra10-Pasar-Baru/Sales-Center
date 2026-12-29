/* Akses data Sales Center lewat database Supabase toko (login = akun Aplikasi Absensi).
   Data sales tidak disimpan di situs ini: hanya bisa dibaca lewat fungsi database setelah login,
   dan database yang membatasi isi data menurut peran & zona (sales_access, sales_get, sales_upload). */
(function (root) {
  const SB_URL = 'https://yxflpclvhoxjimeftmmr.supabase.co', SB_KEY = 'sb_publishable_ReuAu3bny6FMqfeG8ZcfxA_UE8_g7zD', AUTH_KEY = root.SB_AUTH_KEY || 'absensi-auth';   // ODOL memakai kunci lain untuk akun tamu
  const ses = () => { try { const v = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); return v && v.access_token ? v : null; } catch (e) { return null; } };
  // satu pembaruan token untuk semua permintaan yang berjalan bersamaan (refresh token hanya sekali pakai)
  let refP = null;
  async function token() {
    const s = ses(); if (!s) return null;
    if (s.expires_at && s.expires_at * 1000 >= Date.now() + 60e3) return s.access_token;
    if (!refP) refP = (async () => {
      let r;
      try { r = await fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) }); }
      catch (e) { throw new NetErr(); }
      if (r.status >= 500) throw new NetErr();   // server sedang bermasalah: bukan berarti keluar akun
      if (!r.ok) return null;
      const n = await r.json(); const v = Object.assign({}, s, n, { expires_at: n.expires_at || Math.floor(Date.now() / 1000) + (n.expires_in || 3600) });
      localStorage.setItem(AUTH_KEY, JSON.stringify(v));
      return v.access_token;
    })().finally(() => { refP = null; });
    return refP;
  }
  class NoLogin extends Error {}
  class NetErr extends Error { constructor() { super('Tidak ada koneksi internet'); this.net = true; } }
  async function rpc(name, args) {
    const t = await token(); if (!t) throw new NoLogin('Masuk dulu di Aplikasi Absensi (menu ABSENSI › Aplikasi Absensi) dengan NIK dan kata sandi.');
    let r;
    // baca data: menyerah setelah 20 detik supaya halaman tidak menunggu tanpa akhir saat sinyal lemah
    const ac = (/^sales_(get|access)$/.test(name) || (name === 'data_muat' && !args.p.some(BESAR))) && typeof AbortController === 'function' ? new AbortController() : null, tm = ac && setTimeout(() => ac.abort(), 20000);
    try { r = await fetch(SB_URL + '/rest/v1/rpc/' + name, { method: 'POST', signal: ac ? ac.signal : undefined, headers: { apikey: SB_KEY, Authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(args || {}) }); }
    catch (e) { clearTimeout(tm); throw new NetErr(); }
    if (r.status >= 502 && r.status <= 504) { clearTimeout(tm); throw new NetErr(); }
    const j = await r.json().catch(() => null); clearTimeout(tm);
    if (r.ok && ac && ac.signal.aborted) throw new NetErr();
    if (!r.ok) { const e = new Error((j && (j.message || j.error)) || ('Gagal memuat (' + r.status + ')')); e.code = j && j.code; e.sibuk = r.status === 429 || (r.status >= 500 && !e.code); throw e; }
    return j;
  }

  /* ---------- data terakhir disimpan di HP (IndexedDB), per akun ----------
     Halaman bisa langsung tampil dari data terakhir, lalu diperbarui dari internet.
     Saat sinyal hilang, data terakhir tetap bisa dibuka. Data akun lain di HP yang sama dibuang. */
  const uid = () => { const s = ses(); return s && s.user && s.user.id || null; };
  let dbP = null;
  // salinan lama 'sales-cache' bisa berisi data satu zona di HP salesperson (sebelum migrasi 0093): dibuang
  try { indexedDB.deleteDatabase('sales-cache'); } catch (e) { /* abaikan */ }
  // sudah keluar akun: hapus data yang tersimpan di HP
  if (!ses()) { try { indexedDB.deleteDatabase('sales-cache2'); } catch (e) { /* abaikan */ } }
  const idb = () => dbP || (dbP = new Promise((ok, no) => {
    try { const q = indexedDB.open('sales-cache2', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }
    catch (e) { no(e); }
  }).then(db => { const u = uid(); if (u) prune(db, u); return db; }).catch(() => { dbP = null; return null; }));
  function prune(db, u) {
    try { const st = db.transaction('kv', 'readwrite').objectStore('kv'); const q = st.getAllKeys();
      q.onsuccess = () => q.result.forEach(k => { if (String(k).indexOf(u + '|') !== 0) st.delete(k); }); } catch (e) { /* abaikan */ }
  }
  // mode POV: data karyawan yang dilihat tidak disimpan di HP, supaya tidak tercampur dengan data akun sendiri
  const POV = root.JEMBATAN && root.JEMBATAN.pov ? root.JEMBATAN.pov() : null;
  const ckey = (name, args) => { const u = POV ? null : uid(); return u ? u + '|' + name + '|' + JSON.stringify(args || {}) : null; };
  async function cget(name, args) {
    const k = ckey(name, args), db = k && await idb(); if (!db) return null;
    return new Promise(ok => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (e) { ok(null); } });
  }
  async function cput(name, args, v, h) {
    const k = ckey(name, args), db = k && await idb(); if (!db) return;
    try { db.transaction('kv', 'readwrite').objectStore('kv').put({ v, t: Date.now(), h }, k); } catch (e) { /* penyimpanan penuh: abaikan */ }
  }
  /* Baca data hemat: permintaan yang datang bersamaan digabung menjadi satu, dan sidik (h) data di HP ikut dikirim.
     Bila data di server masih sama, server hanya menjawab "sama" dan isi dari HP yang dipakai. Data besar dikirim sendiri supaya tidak menahan yang kecil. */
  const BACA = /^(sales|inv)_(get|access)$/, BESAR = q => q.k === 'stok' || q.k === 'stokfull' || (q.n === 'inv_get' && q.k !== 'transfer');
  let antre = null, tanpaMuat = false;
  function kirim(Q) {
    rpc('data_muat', { p: Q.map(x => x.q) }).then(o => Q.forEach((x, i) => {
      const a = o && o[i]; if (!a) x.no(new Error('Gagal memuat data')); else if (a.e) x.no(new Error(a.e)); else x.ok(a);
    }), e => {
      if (e.code === 'PGRST202') { tanpaMuat = true; Q.forEach(x => x.ok(null)); } // fungsi belum ada di database: pakai cara lama
      else Q.forEach(x => x.no(e));
    });
  }
  // Analisa Pareto: sidik dikirim ke pareto_muat, server hanya menghitung dan mengirim isi bila datanya berubah. Permintaan yang sama persis dijadikan satu.
  let tanpaPareto = false; const jalanP = new Map();
  function muatP(args) {
    const k = JSON.stringify(args); let p = jalanP.get(k);
    if (!p) { p = muatP1(args).finally(() => jalanP.delete(k)); jalanP.set(k, p); }
    return p;
  }
  async function muatP1(args) {
    const c = await cget('pareto_get', args); let a = null;
    if (!tanpaPareto) try { a = await rpc('pareto_muat', Object.assign({}, args, { p_h: c && c.h || null })); }
    catch (e) { if (e.code !== 'PGRST202') throw e; tanpaPareto = true; }   // fungsi belum ada di database: pakai cara lama
    const v = !a ? await rpc('pareto_get', args) : a.sama ? c.v : a.v;
    await cput('pareto_get', args, v, a ? a.h : undefined);
    return v;
  }
  async function muat(name, args) {
    if (name === 'pareto_get') return muatP(args);
    if (!BACA.test(name) || tanpaMuat) { const v = await rpc(name, args); await cput(name, args, v); return v; }
    const c = await cget(name, args), q = { n: name, k: args && (args.p_kind || args.p_key) || null, h: c && c.h || null };
    const a = await new Promise((ok, no) => {
      if (!antre) { antre = []; setTimeout(() => { const Q = antre, kecil = Q.filter(x => !BESAR(x.q)); antre = null; if (kecil.length) kirim(kecil); Q.filter(x => BESAR(x.q)).forEach(x => kirim([x])); }, 10); }
      antre.push({ q, ok, no });
    });
    const v = !a ? await rpc(name, args) : a.sama ? c.v : a.v === undefined ? null : a.v;
    await cput(name, args, v, a ? a.h : undefined);   // disalin sebelum dipakai halaman, supaya isi dan sidiknya selalu cocok
    return v;
  }
  // ambil dari internet dan simpan; bila tidak ada koneksi pakai data terakhir (hasil diberi tanda lewat SALES.offline)
  async function rpcC(name, args) {
    try { const v = await muat(name, args); root.SALES.offline = 0; return v; }
    catch (e) { if (!e.net) throw e; const c = await cget(name, args); if (!c) throw e; root.SALES.offline = c.t; return c.v; }
  }
  // tampil cepat: cb(data, {cached:true, t}) dari HP dulu, lalu cb(data, {cached:false}) dari internet bila berbeda.
  // Hasil promise: data terbaru (atau data HP bila offline).
  async function swr(name, args, cb) {
    const c = await cget(name, args); let sc = null;
    if (c) { sc = JSON.stringify(c.v); try { cb(c.v, { cached: true, t: c.t }); } catch (e) { console.error(e); } }
    let v;
    try { v = await muat(name, args); }
    catch (e) { if (e.net && c) { root.SALES.offline = c.t; cb(c.v, { cached: true, t: c.t, offline: true }); return c.v; } throw e; }
    root.SALES.offline = 0;
    if (JSON.stringify(v) !== sc) { cb(v, { cached: false, changed: !!c }); }
    return v;
  }

  const accChk = a => { if (!a || !a.ok) { const e = new Error(a && a.msg || 'Menu Sales Center hanya untuk tim sales, Team Leader, Manager, Store Manager dan HR.'); e.denied = true; throw e; } return a; };
  let accP = null;
  const access = () => accP || (accP = rpcC('sales_access').then(accChk).catch(e => { accP = null; throw e; }));
  const get = kind => rpcC('sales_get', { p_kind: kind });
  const watch = (kind, cb) => swr('sales_get', { p_kind: kind }, cb);
  // simpan hasil rpc lain di HP dengan nama & argumen pilihan sendiri
  const simpan = (name, args, v) => cput(name, args, v);
  // simpan ulang data di HP setelah diubah di layar (mis. tanda follow up)
  const keep = (kind, v) => cput('sales_get', { p_kind: kind }, v);
  // tandai nota sudah di-follow up (undo=true membatalkan tanda hari ini milik sendiri)
  const cached = (name, args) => cget(name, args);
  // selalu dari internet (galat bila putus), hasilnya disimpan untuk dibuka cepat berikutnya
  const fresh = muat;
  /* transfer dari DC untuk nota pelanggan: nomor nota (MS...) dibaca dari kolom catatan Transfer Request di menu Inventory.
     TRF.html(nota) = status tiap barang indent; kosong bila nota tidak punya transfer. */
  const TRF = { m: null, t: null, async load() {
    const d = await rpcC('inv_get', { p_key: 'transfer' }), m = new Map(); if (!d || !d.r) return;
    for (const x of d.r) for (const np of new Set(String(x[11] || '').toUpperCase().match(/MS\d{10,}/g) || [])) { if (!m.has(np)) m.set(np, []); m.get(np).push([...x.slice(0, 3), d.s[x[3]], ...x.slice(4)]); }
    TRF.m = m; TRF.t = d.t; },
  // per barang: [nama, status(tunggu|kirim|kurang), dikirim, diminta, no TR, tanggal, status DC]
  item(np) {
    const by = new Map(); for (const x of (TRF.m && TRF.m.get(np)) || []) { if (!by.has(x[7])) by.set(x[7], []); by.get(x[7]).push(x); }
    return [...by.values()].map(a => { const buka = a.filter(x => !/^(closed|cancel|shipment completed)/i.test(x[3])), sh = a.reduce((s, x) => s + (x[9] || 0), 0), q = Math.max(...a.map(x => x[10] || 0));
      const l = (buka.length ? buka : a).slice().sort((x, y) => (x[1] || '') < (y[1] || '') ? 1 : -1)[0], sd = a.map(x => x[2]).filter(Boolean).sort().pop();
      return [l[8], buka.length ? 'tunggu' : sh >= q ? 'kirim' : 'kurang', sh, q, l[0], buka.length ? l[1] : sd || l[1], l[3]]; }); },
  // o = nota outstanding: hanya barang yang memang masih terbuka di nota itu, yang bermasalah lebih dulu
  html(o) {
    const nm = s => String(s || '').toUpperCase().replace(/\s+/g, ' ').trim(), L = new Set((o.l || []).map(l => nm(l.nm))), U = ['kurang', 'tunggu', 'kirim'];
    const I = TRF.item(o.np).filter(x => L.has(nm(x[0]))).sort((a, b) => U.indexOf(a[1]) - U.indexOf(b[1])); if (!I.length) return '';
    const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n = v => (+v || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
    const B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], f = s => s ? +s.slice(8, 10) + ' ' + B[+s.slice(5, 7) - 1] : '-';
    const K = { tunggu: ['#8a5200', x => 'belum dikirim DC (' + e(x[6]) + '), order ' + f(x[5])], kirim: ['#1a7f37', x => 'sudah dikirim DC ' + f(x[5])], kurang: ['#c62828', x => 'DC hanya mengirim ' + n(x[2]) + ' dari ' + n(x[3]) + ', cek apakah perlu diminta ulang'] };
    return '<div style="font-size:12.5px;line-height:1.45;margin-top:8px"><b>Transfer DC</b> · data ' + f(TRF.t) + I.map(x => '<div>' + e(x[0]) + ' × ' + n(x[3]) + '<br><span style="color:' + K[x[1]][0] + ';font-weight:600">' + K[x[1]][1](x) + '</span> · ' + e(x[4]) + '</div>').join('') + '</div>'; } };
  const fuMark = (np, undo) => rpc('sales_fu_mark', { p_np: np, p_undo: !!undo });
  /* Simpan hasil unggahan: bila server sibuk (melewati batas waktu) atau koneksi putus, dicoba ulang sendiri sampai 3 kali.
     Aman diulang karena setiap unggahan mengganti data jenis yang sama. info(n) dipanggil sebelum percobaan ke-n.
     Kegagalan, juga yang akhirnya berhasil, dicatat untuk halaman Status. */
  const JEDA = [3000, 8000], SIBUK = e => !!e.net || e.code === '57014' || e.code === '40P01' || e.code === '55P03' || e.sibuk;
  const catat = (apa, files, gagal, kali, pesan) => rpc('upload_catat', { p_apa: apa, p_files: files || [], p_gagal: gagal, p_kali: kali, p_pesan: pesan }).catch(() => { /* catatan saja */ });
  async function simpanUp(name, args, apa, files, info) {
    let pesan = '';
    for (let n = 1; ; n++) {
      try { const v = await rpc(name, args); if (n > 1) catat(apa, files, false, n, pesan); return v; }
      catch (e) {
        if (e instanceof NoLogin) throw e;
        pesan = e.net ? 'Koneksi putus atau server tidak menjawab' : e.code === '57014' ? 'Server sibuk, melewati batas waktu' : e.message;
        if (!SIBUK(e) || n > JEDA.length) {
          catat(apa, files, true, n, pesan);
          if (SIBUK(e)) { const g = new Error(pesan + '. Sudah dicoba ' + n + ' kali. Tunggu beberapa menit, lalu tekan Simpan lagi.'); g.net = e.net; throw g; }
          throw e;
        }
        if (info) info(n + 1);
        await new Promise(ok => setTimeout(ok, JEDA[n - 1]));
      }
    }
  }
  const upload = (key, kind, meta, data, files) => rpc('sales_upload', { p_key: key, p_kind: kind, p_meta: meta, p_data: data, p_files: files });
  const nn = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '');
  // gabungkan data harian beberapa bulan menjadi daftar salesperson dengan isi per bulan (p.s[bulan] = {g, d})
  function people(H) {
    const months = (H || []).slice().sort((a, b) => a.key < b.key ? -1 : 1), map = new Map();
    months.forEach(M => (M.p || []).forEach(x => { const p = map.get(x.id) || { s: {} }; Object.assign(p, { id: x.id, n: x.n, t: x.t, b: x.b, k: x.k, z: x.z }); p.s[M.key] = { g: x.g, d: x.d }; map.set(x.id, p); }));
    return { months, DATA: [...map.values()] };
  }
  function page(msg, sub) {
    return '<div style="max-width:440px;margin:60px auto;padding:0 20px;text-align:center;font:15px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#1c2230">' +
      '<div style="width:56px;height:56px;border-radius:16px;background:#e7f0fd;color:#1f6feb;display:grid;place-items:center;margin:0 auto 12px"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>' +
      '<h2 style="font-size:18px;margin:0 0 6px">' + msg + '</h2><p style="color:#6b7180;margin:0">' + (sub || '') + '</p>' + (msg === 'Masuk dulu' ? '<p style="margin:14px 0 0"><a target="_top" href="../#/tamu" style="color:#1f6feb">Masuk sebagai tamu</a></p>' : '') + '</div>';
  }
  root.SALES = { POV, rpc, token, SB_KEY, rpcC, swr, cached, fresh, access, get, watch, keep, simpan, fuMark, TRF, upload, simpanUp, people, nn, page, NoLogin, NetErr, SB_URL, offline: 0 };
})(window);
