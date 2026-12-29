/* Service worker — Digital Sales Center Mitra10 Pasar Baru
   - Halaman, links.js, dan folder aplikasi-sales/, inventory/, odol/, simulasi/, pricetag/: ambil dari internet dulu (selalu terbaru).
     Bila lebih dari 1,5 detik (berkas pendukung: 3 detik) atau offline, pakai salinan terakhir di HP dan perbarui di belakang layar.
   - Gambar promo & ikon: tampil cepat dari cache, diperbarui di latar belakang.
   - Folder absensi/ punya service worker sendiri, tidak disentuh di sini.
   Ubah VERSION bila ingin memaksa semua HP membuang cache lama. */
const VERSION = 'sc-v54';
const TUNGGU_HALAMAN = 1500, TUNGGU_BERKAS = 3000;   // batas menunggu internet (milidetik) sebelum memakai salinan di HP
let lemah = 0;                    // sampai kapan sinyal dianggap lemah: salinan langsung dipakai tanpa menunggu
const dariSalinan = new Set();    // halaman (client id) yang dibuka dari salinan
const CORE = ['./', 'index.html', 'links.js', 'jembatan.js', 'pov.js', 'jembatan.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-64.png'];

const scopePath = new URL(self.registration.scope).pathname;
const DATA = /^(aplikasi-sales|inventory|odol|simulasi|pricetag)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.open(VERSION).then(async baru => {
      const lama = (await caches.keys()).filter(k => k.startsWith('sc-') && k !== VERSION);
      // salinan halaman data dibawa ke versi baru, supaya tetap terbuka cepat saat sinyal lemah setelah pembaruan
      for (const k of lama) {
        const c = await caches.open(k);
        for (const q of await c.keys()) if (DATA.test(new URL(q.url).pathname.slice(scopePath.length)) && !(await baru.match(q))) await baru.put(q, await c.match(q));
        await caches.delete(k);
      }
    })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;                 // Google Sheet/Form/Drive dll: langsung ke internet
  if (url.pathname.startsWith(scopePath + 'absensi/')) return; // diurus service worker absensi

  const isData = DATA.test(url.pathname.slice(scopePath.length));
  const isPage = req.mode === 'navigate';
  const isFresh = isPage || /\/(index\.html|links\.js|pov\.js|jembatan\.js(?:on)?|manifest\.webmanifest)$/.test(url.pathname) || url.pathname === scopePath
    || isData; // halaman data selalu terbaru

  if (isFresh) {
    // Internet dulu, simpan tanpa ?v= supaya salinannya selalu ketemu. Bila sinyal lemah, salinan di HP ditampilkan
    // dan versi terbarunya tetap diunduh di belakang layar untuk dibuka berikutnya.
    // Halaman portal disimpan di kunci scope; halaman lain (mis. aplikasi-sales/) di alamatnya sendiri.
    const isRoot = url.pathname === scopePath || url.pathname === scopePath + 'index.html';
    const key = isPage && isRoot ? scopePath : url.origin + url.pathname;
    const salinan = () => caches.match(key, { ignoreSearch: true }).then(r => r || (isRoot ? caches.match('index.html') : undefined));
    const mulai = Date.now();
    const net = fetch(req, { cache: 'no-store' }).then(res => {
      if (Date.now() - mulai < TUNGGU_HALAMAN) lemah = 0;     // sinyal sudah baik lagi
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(VERSION).then(c => c.put(key, copy))); }
      return res;
    });
    e.waitUntil(net.catch(() => {}));
    // halaman yang dibuka dari salinan juga memakai berkas pendukung dari salinan, supaya versinya cocok
    const langsung = Date.now() < lemah || (!isPage && dariSalinan.has(e.clientId));
    const tunda = new Promise(ok => setTimeout(ok, langsung ? 0 : isPage ? TUNGGU_HALAMAN : TUNGGU_BERKAS)).then(salinan).then(r => {
      if (!r) return net;                                     // belum pernah dibuka di HP ini: tunggu internet
      if (selesai) return r;
      if (!langsung) lemah = Date.now() + 60000;
      if (isPage && e.resultingClientId) { dariSalinan.add(e.resultingClientId); if (dariSalinan.size > 50) dariSalinan.delete(dariSalinan.values().next().value); }
      return r;
    });
    let selesai = false; net.then(() => { selesai = true; }, () => {});
    e.respondWith(Promise.race([net, tunda]).catch(() => salinan().then(r => r || (isPage && caches.match(scopePath)) || net)));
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
