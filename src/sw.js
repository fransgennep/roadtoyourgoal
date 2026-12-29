/*
 * Bewaart de app op het apparaat, zodat hij ook zonder internet opent. De bouwstap vult VERSION en FILES in.
 * Met internet komt de pagina altijd vers van de server; de bewaarde versie is alleen een terugval.
 * Hier staan alleen openbare bestanden van de app, nooit gegevens van gebruikers.
 */
const VERSION = '__VERSION__', FILES = __FILES__, MAIN = '__MAIN__';
const PREFIX = 'rtyg-app-', CACHE = PREFIX + VERSION;
const scope = self.registration.scope, page = scope;

self.addEventListener('install', (event) => event.waitUntil((async () => {
  const response = await fetch(page, { cache: 'reload' });
  // De server kan nog even de vorige pagina geven. Bewaar nooit een pagina en bestanden van verschillende versies.
  if (!response.ok || !(await response.clone().text()).includes(MAIN)) throw new Error('Nieuwe versie nog niet compleet');
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((file) => new URL(file, scope).href));
  await cache.put(page, response);
  await self.skipWaiting();
})()));

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  // Ook de bestanden van de oude app ('road-to-your-goal…') verdwijnen.
  for (const key of await caches.keys()) if (key !== CACHE && (key.startsWith(PREFIX) || key.startsWith('road-to-your-goal'))) await caches.delete(key);
  await self.clients.claim();
})()));

/** Bij een trage verbinding niet blijven wachten als er een bewaarde versie is. */
async function openPage() {
  // `no-cache`: vraag de server altijd of er een nieuwere pagina is.
  const fresh = fetch(page, { cache: 'no-cache' });
  const saved = await caches.match(page, { cacheName: CACHE, ignoreVary: true });
  if (!saved) return fresh;
  const timeout = new Promise((resolve) => setTimeout(resolve, 4000, saved));
  return Promise.race([fresh.then((response) => (response.ok ? response : saved), () => saved), timeout]);
}

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    if (url.origin + url.pathname === scope || url.origin + url.pathname === scope + 'index.html') event.respondWith(openPage());
  } else if (FILES.includes(url.href.slice(scope.length))) {
    event.respondWith(caches.match(request, { cacheName: CACHE, ignoreVary: true }).then((saved) => saved ?? fetch(request)));
  }
});
