/* Akses data Sales Center lewat database Supabase toko (login = akun Aplikasi Absensi).
   Data sales tidak disimpan di situs ini: hanya bisa dibaca lewat fungsi database setelah login,
   dan database yang membatasi isi data menurut peran & zona (sales_access, sales_get, sales_upload). */
(function (root) {
  const SB_URL = 'https://yxflpclvhoxjimeftmmr.supabase.co', SB_KEY = 'sb_publishable_ReuAu3bny6FMqfeG8ZcfxA_UE8_g7zD', AUTH_KEY = 'absensi-auth';
  const ses = () => { try { const v = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); return v && v.access_token ? v : null; } catch (e) { return null; } };
  async function token() {
    let s = ses(); if (!s) return null;
    if (!s.expires_at || s.expires_at * 1000 < Date.now() + 60e3) {
      try {
        const r = await fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
        if (!r.ok) return null;
        const n = await r.json(); s = Object.assign({}, s, n, { expires_at: n.expires_at || Math.floor(Date.now() / 1000) + (n.expires_in || 3600) });
        localStorage.setItem(AUTH_KEY, JSON.stringify(s));
      } catch (e) { return null; }
    }
    return s.access_token;
  }
  class NoLogin extends Error {}
  async function rpc(name, args) {
    const t = await token(); if (!t) throw new NoLogin('Masuk dulu di Aplikasi Absensi (menu ABSENSI › Aplikasi Absensi) dengan NIK dan kata sandi.');
    const r = await fetch(SB_URL + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(args || {}) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && (j.message || j.error)) || ('Gagal memuat (' + r.status + ')'));
    return j;
  }
  let accP = null;
  const access = () => accP || (accP = rpc('sales_access').then(a => { if (!a || !a.ok) { const e = new Error(a && a.msg || 'Menu Sales Center hanya untuk tim sales, Team Leader, Manager, Store Manager dan HR.'); e.denied = true; throw e; } return a; }));
  const get = kind => rpc('sales_get', { p_kind: kind });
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
      '<h2 style="font-size:18px;margin:0 0 6px">' + msg + '</h2><p style="color:#6b7180;margin:0">' + (sub || '') + '</p></div>';
  }
  root.SALES = { rpc, access, get, upload, people, nn, page, NoLogin, SB_URL };
})(window);
