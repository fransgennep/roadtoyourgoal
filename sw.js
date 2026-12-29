/*
 * Bewaart de app op het apparaat, zodat hij ook zonder internet opent. De bouwstap vult VERSION en FILES in.
 * Met internet komt de pagina altijd vers van de server; de bewaarde versie is alleen een terugval.
 * Hier staan alleen openbare bestanden van de app, nooit gegevens van gebruikers.
 */
const VERSION = 'ce5d55792a72', FILES = ["apple-touch-icon.png","assets/core-bird-dog-DW70m_pR.webp","assets/core-bridge-march-BF1TgoQ9.webp","assets/core-dead-bug-Dd0jKU_u.webp","assets/core-forearm-plank-B0lBmacz.webp","assets/core-side-plank-D2kTkdCZ.webp","assets/exercise-glute-bridge-BCdiYpGM.webp","assets/exercise-reverse-lunge-DiDqMtu2.webp","assets/exercise-single-leg-rdl-5J37ga4q.webp","assets/exercise-squat-CLmehC6m.webp","assets/home-calfraise-Ckr5k3OQ.webp","assets/home-dribble-RPuTBM0A.webp","assets/home-lunge-KisTbbxs.webp","assets/home-squat-LOwMNsZv.webp","assets/home-wallsit-Ch6Fu60R.webp","assets/index-D0K_CGNF.css","assets/index-D9VHcgCN.js","assets/intro-runner-BFuaWAsY.webp","assets/leaflet-src-DC1kVL6H.js","assets/leaflet-vh-t_kPv.css","assets/plyo-2-20-side-Dl6aK_wN.webp","assets/plyo-hurdle-hops-DvqzG5lM.webp","assets/plyo-lateral-bound-Ngd5KPTV.webp","assets/plyo-lunge-jumps-1KmbqNo3.webp","assets/plyo-pogo-Dgt0lVZe.webp","assets/plyo-side-skaters-DtTyBP5C.webp","assets/plyo-side-to-side-Zubh0wi_.webp","assets/plyo-squat-jump-DS2D52B4.webp","assets/rolldown-runtime-Dl_DZoUm.js","assets/strength-biceps-curl-DdCVjL8G.webp","assets/strength-chest-press-DFuUOr5O.webp","assets/strength-one-arm-row-DG1U2b-r.webp","assets/strength-push-up-CfJUHcvU.webp","assets/strength-shoulder-press-C8BQB9-u.webp","assets/strength-triceps-dip-BCJeJ4tw.webp","icon-192.png","icon-512.png","icon-maskable-512.png","manifest.webmanifest"], MAIN = 'assets/index-D9VHcgCN.js';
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
