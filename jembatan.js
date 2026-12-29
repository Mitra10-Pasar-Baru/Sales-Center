/* Jalur cadangan ke server data lewat Google Apps Script, untuk jaringan yang memblokir supabase.co (mis. WiFi kantor).
   Dipasang sebelum skrip lain: membungkus fetch() khusus alamat server data (/auth dan /rest). Jalur langsung selalu dicoba dulu;
   jembatan dipakai hanya bila server data benar-benar tidak terjangkau. Alamat jembatan ada di jembatan.json (sama dengan Aplikasi Absensi). */
(function (w) {
  if (w.JEMBATAN) return;
  const SB = 'https://yxflpclvhoxjimeftmmr.supabase.co', KEY = 'sb_publishable_ReuAu3bny6FMqfeG8ZcfxA_UE8_g7zD', LS = 'absensi-jalur';
  const asli = w.fetch.bind(w), here = document.currentScript && document.currentScript.src || w.location.href;
  const PASS = ['authorization', 'apikey', 'content-type', 'prefer', 'range', 'accept', 'x-pov'];
  let pakai = false, urlP = null;
  try { pakai = Date.now() - Number(localStorage.getItem(LS) || 0) < 12 * 3600e3; } catch (e) { /* abaikan */ }
  const set = v => { pakai = v; try { v ? localStorage.setItem(LS, String(Date.now())) : localStorage.removeItem(LS); } catch (e) { /* abaikan */ } };
  const alamat = () => urlP || (urlP = asli(new URL('jembatan.json', here).href, { cache: 'no-store' }).then(r => r.json()).then(j => j && j.url || null).catch(() => null).then(u => { if (!u) urlP = null; return u; }));
  let cekP = null;
  // server data terjangkau langsung? satu pemeriksaan untuk semua permintaan yang berjalan bersamaan
  const cek = ms => cekP || (cekP = (async () => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { return (await asli(SB + '/auth/v1/health', { headers: { apikey: KEY }, signal: c.signal, cache: 'no-store' })).status < 500; }
    catch (e) { return false; } finally { clearTimeout(t); cekP = null; }
  })());
  async function lewat(url, o) {
    const to = await alamat(); if (!to) throw new TypeError('Jembatan tidak tersedia');
    const u = new URL(url), h = {}, m = (o.method || 'GET').toUpperCase();
    new Headers(o.headers || {}).forEach((v, k) => { if (PASS.includes(k)) h[k] = v; });
    const r = await asli(to, { method: 'POST', redirect: 'follow', signal: o.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ p: u.pathname + u.search, m, h, b: m === 'GET' ? null : o.body == null ? null : String(o.body) }) });
    if (!r.ok) throw new TypeError('Jembatan tidak bisa dihubungi');
    const j = await r.json(), st = j.status >= 200 && j.status <= 599 ? j.status : 502;
    return new Response([204, 205, 304].includes(st) ? null : j.body == null ? '' : j.body, { status: st, headers: j.headers || {} });
  }
  const baca = (url, o) => !o.method || o.method === 'GET' || /\/rpc\/(sales_get|sales_access|inv_get|inv_access|data_muat|pareto_get|pareto_muat|fokus_get|status_get|struk_get|report_month|nol_jual_get|harga_get|harga_isi|phj_get)$|\/auth\/v1\/token\?/.test(url);
  // Mode POV (pov.js di halaman portal): permintaan data membawa x-pov supaya server menjawab sebagai karyawan yang dilihat dan menolak perubahan.
  const PESAN = 'Mode POV hanya melihat. Tidak ada yang dikirim atau diubah.';
  const pov = () => { try { return w.top.SC_POV && w.top.SC_POV.kini() || null; } catch (e) { return null; } };
  const tolak = () => new Response(JSON.stringify({ code: 'POV', message: PESAN }), { status: 403, headers: { 'content-type': 'application/json' } });
  w.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : '', p = pov();
    if (p && url.startsWith(SB + '/storage/') && !/^(GET|HEAD)$/i.test(init && init.method || 'GET') && !url.includes('/object/sign/')) return tolak();
    if (!p || !url.startsWith(SB + '/rest/') || url.includes('/rpc/pov_')) return kirim(input, init);
    const h = new Headers(init && init.headers || {}); if (!h.has('x-pov')) h.set('x-pov', p.id);
    const r = await kirim(url, Object.assign({}, init, { headers: h }));
    if (r.ok) return r;
    const j = await r.clone().json().catch(() => null);
    return j && j.code === '25006' ? tolak() : r;   // 25006: server menolak karena baca-saja
  };
  async function kirim(input, init) {
    const url = typeof input === 'string' ? input : '';
    if (!(url.startsWith(SB + '/rest/') || url.startsWith(SB + '/auth/'))) return asli(input, init);
    const o = init || {};
    if (pakai && await alamat()) return lewat(url, o);
    const putus = () => cek(3000).then(async ok => !ok && !!(await alamat()));   // true = pindah ke jembatan
    let t;
    const lsg = asli(url, o).then(r => { clearTimeout(t); return r; }, async e => {
      clearTimeout(t);
      if (e && e.name === 'AbortError') throw e;
      if (await putus()) { set(true); return lewat(url, o); }
      throw e;
    });
    if (!baca(url, o)) return lsg;
    // jaringan yang diam saja (tidak menolak): setelah 2,5 detik diperiksa, permintaan baca dipindah ke jembatan
    const diam = new Promise((ok, no) => { t = setTimeout(() => { putus().then(p => { if (p) { set(true); lewat(url, o).then(ok, no); } }); }, 2500); });
    return Promise.race([lsg, diam]);
  }
  // sebelumnya lewat jembatan: periksa di belakang layar, kembali ke jalur langsung bila sudah bisa
  if (pakai) cek(5000).then(ok => { if (ok) set(false); });
  w.addEventListener('online', () => { if (pakai) cek(5000).then(ok => { if (ok) set(false); }); });
  w.JEMBATAN = { aktif: () => pakai, pov, PESAN_POV: PESAN };
})(window);
