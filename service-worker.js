// Malanga – service worker
// Rättat: listan innehöll filer som inte finns (js/config.js m.fl.), vilket gjorde att installationen misslyckades.
// Strategi: nätverk först (alltid senaste versionen), cache som reserv när du är offline.
const CACHE_NAME = 'malanga-v3';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './styles.css',
  './js/app.js',
  './js/register.js',
  './js/report.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // Varje fil cachas för sig – en saknad fil stoppar inte installationen
      Promise.all(APP_SHELL.map((url) => cache.add(url).catch(() => null)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase, Cloudinary och andra API:er ska aldrig cachas här
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
