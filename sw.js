/* Service worker — Digital Sales Center Mitra10 Pasar Baru
   - Halaman & links.js: ambil dari internet dulu (selalu terbaru), cadangan offline dari cache.
   - Gambar promo & ikon: tampil cepat dari cache, diperbarui di latar belakang.
   - Folder aplikasi-sales/, inventory/ dan odol/: ambil dari internet dulu; bila lebih dari 3 detik (sinyal lemah) atau offline pakai salinan terakhir.
   - Folder absensi/ punya service worker sendiri, tidak disentuh di sini.
   Ubah VERSION bila ingin memaksa semua HP membuang cache lama. */
const VERSION = 'sc-v42';
const CORE = ['./', 'index.html', 'links.js', 'jembatan.js', 'jembatan.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-64.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sc-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const scopePath = new URL(self.registration.scope).pathname;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;                 // Google Sheet/Form/Drive dll: langsung ke internet
  if (url.pathname.startsWith(scopePath + 'absensi/')) return; // diurus service worker absensi

  const isData = /^(aplikasi-sales|inventory|odol)\//.test(url.pathname.slice(scopePath.length));
  const isPage = req.mode === 'navigate';
  const isFresh = isPage || /\/(index\.html|links\.js|jembatan\.js(?:on)?|manifest\.webmanifest)$/.test(url.pathname) || url.pathname === scopePath
    || isData; // halaman data selalu terbaru

  if (isFresh) {
    // network-first; simpan tanpa ?v= supaya cadangan offline selalu ketemu.
    // Halaman portal disimpan di kunci scope; halaman lain (mis. aplikasi-sales/) di alamatnya sendiri.
    const isRoot = url.pathname === scopePath || url.pathname === scopePath + 'index.html';
    const key = isPage && isRoot ? scopePath : url.origin + url.pathname;
    const fromCache = () => caches.match(key, { ignoreSearch: true }).then(r => r || caches.match(scopePath) || caches.match('index.html'));
    const net = fetch(req, { cache: 'no-store' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(key, copy)); }
      return res;
    });
    // Aplikasi Sales & Inventory: bila sinyal lemah (> 3 detik) pakai salinan terakhir; data sales tetap dicek dari database oleh halaman.
    const slow = isData ? new Promise(ok => setTimeout(ok, 3000)).then(() => caches.match(key, { ignoreSearch: true })).then(r => r || net) : null;
    e.respondWith(
      (slow ? Promise.race([net, slow]) : net).catch(() => fromCache().then(r => r || net))
    );
    return;
  }

  // gambar, ikon, PDF: cache dulu, perbarui di latar belakang
  e.respondWith(
    caches.open(VERSION).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }))
  );
});
