/* King Game-Shop service worker — network-first so prices are never stale.
   Bump CACHE version when shell files change. */
const CACHE = 'king-shop-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './king-logo.png',
  './king-icon-192.png', './king-icon-512.png', './king-icon-maskable-512.png', './king-apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache cross-origin (Firebase, Google Sheets prices, fonts CDN handled by browser)
  if (url.origin !== self.location.origin) return;
  // Network-first for everything same-origin; cache is offline fallback only.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
