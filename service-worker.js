// Malanga – service worker
// Estrategia: red primero (siempre la última versión) y caché como reserva sin conexión.
const CACHE_NAME = 'malanga-v5';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './styles.css',
  './js/config.js',
  './js/ledger.js',
  './js/app.js',
  './js/views.js',
  './js/integrity.js',
  './js/register.js',
  './js/report.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // Cada archivo se cachea por separado: uno que falte no detiene la instalación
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
  // Firebase, Cloudinary y otras API nunca se cachean aquí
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
