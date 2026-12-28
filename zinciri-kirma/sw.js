const CACHE = 'zinciri-kirma-v1';
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'calendar.js',
  'store.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'fonts/barlow-condensed-latin-600-normal.woff2',
  'fonts/barlow-condensed-latin-700-italic.woff2',
  'fonts/barlow-condensed-latin-ext-600-normal.woff2',
  'fonts/barlow-condensed-latin-ext-700-italic.woff2',
  'fonts/barlow-latin-400-normal.woff2',
  'fonts/barlow-latin-600-normal.woff2',
  'fonts/barlow-latin-ext-400-normal.woff2',
  'fonts/barlow-latin-ext-600-normal.woff2',
  'fonts/caveat-latin-600-normal.woff2',
  'fonts/caveat-latin-ext-600-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

// Sadece kendi önbelleklerini temizler; aynı adresteki diğer uygulamalara dokunmaz.
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('zinciri-kirma-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Önce ağ, olmazsa önbellek: güncellemeler gelir, çevrimdışı da açılır.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return res;
      })
      .catch(async () => {
        const c = await caches.open(CACHE);
        const hit = await c.match(e.request, { ignoreSearch: true });
        return hit || (e.request.mode === 'navigate' && await c.match('index.html')) || Response.error();
      })
  );
});
