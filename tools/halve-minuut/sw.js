// Bewaart het spel op de telefoon, zodat het ook zonder internet opent.
const CACHE = 'halve-minuut-__VERSION__', FILES = ['./', './bricolage.woff2', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './qr.svg'];
const urls = FILES.map((file) => new URL(file, self.registration.scope).href);
self.addEventListener('install', (event) => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('halve-minuut-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  // Eerst de kopie: het spel opent dan altijd direct. Een nieuwe versie komt bij de volgende keer openen.
  const key = request.mode === 'navigate' ? urls[0] : request.url;
  event.respondWith(caches.match(key, { cacheName: CACHE, ignoreVary: true, ignoreSearch: true }).then((saved) => saved ?? fetch(request)));
});
