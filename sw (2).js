/* King Game-Shop service worker — network-first so prices are never stale.
   Bump CACHE version when shell files change. */
const CACHE = 'king-shop-v6';
const SHELL = ['./', './index.html', './admin.html', './manifest.webmanifest', './admin.webmanifest', './king-logo.png',
  './king-icon-192.png', './king-icon-512.png', './king-icon-maskable-512.png', './king-apple-touch-icon.png'];
/* Firebase SDK + fonts: cached so a slow/blocked CDN on first standalone
   open cannot leave the shop rendered but untappable. */
const CDN = [
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.concat(CDN).map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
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

  if (url.origin !== self.location.origin) {
    /* CDN scripts/fonts only: stale-while-revalidate. Everything else
       cross-origin (Firebase data, Google Sheets prices) goes straight
       to the network, never cached. */
    if (url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
      e.respondWith(
        caches.open(CACHE).then(async (c) => {
          const hit = await c.match(req);
          const network = fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') c.put(req, res.clone());
            return res;
          }).catch(() => hit);
          return hit || network;
        })
      );
    }
    return;
  }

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
