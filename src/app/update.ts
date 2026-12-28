import { h } from './dom';

/** Meldt het als er een nieuwe versie online staat. De browser houdt een open pagina anders onbeperkt vast. */
export function watchForUpdate() {
  const own = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.getAttribute('src');
  if (!own?.includes('assets/')) return;
  let last = 0;
  const check = async () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < 60_000 || document.querySelector('.update')) return;
    last = Date.now();
    try {
      // `reload` slaat de bewaarde kopie over en vervangt die meteen, zodat verversen echt de nieuwe versie geeft.
      const page = await fetch(location.pathname, { cache: 'reload' });
      const text = page.ok ? await page.text() : '';
      if (!text.includes('id="app"') || text.includes(own)) return;
      document.body.append(h('div', { className: 'update', role: 'status' }, h('span', {}, 'Er is een nieuwe versie.'), h('button', { type: 'button', onclick: () => location.reload() }, 'Vernieuwen')));
    } catch { /* Geen verbinding: volgende keer opnieuw. */ }
  };
  document.addEventListener('visibilitychange', () => void check());
  setInterval(() => void check(), 5 * 60_000);
  void check();
}

/** De oude app bewaarde bestanden op dit adres. Ruim dat op, zodat nooit meer een oude versie verschijnt. */
export async function removeOldApp() {
  try {
    const here = new URL('./', location.href).href;
    for (const worker of (await navigator.serviceWorker?.getRegistrations()) ?? []) if (worker.scope === here) await worker.unregister();
    for (const key of await caches.keys()) if (key.startsWith('road-to-your-goal')) await caches.delete(key);
  } catch { /* Niet beschikbaar in deze browser. */ }
}
