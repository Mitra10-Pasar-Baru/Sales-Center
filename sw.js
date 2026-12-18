/* Service worker — Digital Sales Center Mitra10 Pasar Baru
   - Halaman & links.js: ambil dari internet dulu (selalu terbaru), cadangan offline dari cache.
   - Gambar promo & ikon: tampil cepat dari cache, diperbarui di latar belakang.
   - Folder aplikasi-sales/: selalu ambil dari internet (data harian), cache hanya cadangan offline.
   - Folder absensi/ punya service worker sendiri, tidak disentuh di sini.
   Ubah VERSION bila ingin memaksa semua HP membuang cache lama. */
const VERSION = 'sc-v15';
const CORE = ['./', 'index.html', 'links.js', 'manifest.webmanifest',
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

  const isPage = req.mode === 'navigate';
  const isFresh = isPage || /\/(index\.html|links\.js|manifest\.webmanifest)$/.test(url.pathname) || url.pathname === scopePath
    || url.pathname.startsWith(scopePath + 'aplikasi-sales/'); // data sales selalu terbaru

  if (isFresh) {
    // network-first; simpan tanpa ?v= supaya cadangan offline selalu ketemu
    const key = isPage ? scopePath : url.origin + url.pathname;
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(key, copy)); }
        return res;
      }).catch(() => caches.match(key, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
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
