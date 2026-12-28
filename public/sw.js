// De oude app bewaarde bestanden via een service worker op dit adres. Deze versie ruimt dat op en verwijdert zichzelf.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('road-to-your-goal')) await caches.delete(key);
  await self.registration.unregister();
})()));
