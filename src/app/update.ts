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

/** Bewaart de app op het apparaat voor gebruik zonder internet, en vervangt daarmee ook de service worker van de oude app. */
export function keepOffline() {
  if (!import.meta.env.PROD) return;
  // `updateViaCache: none`: de browser kijkt altijd op de server of er een nieuwere versie is.
  navigator.serviceWorker?.register('./sw.js', { updateViaCache: 'none' }).catch(() => { /* Dan werkt de app alleen met internet. */ });
}
