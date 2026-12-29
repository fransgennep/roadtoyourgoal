import { openDialog, toast } from './dialog';
import { h } from './dom';

/** Het venster dat Chrome en Edge aanbieden; staat nog niet in de standaardtypes. */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED = 'rtyg.v2.installDismissed';
let offered: InstallPrompt | null = null;
const listeners = new Set<() => void>();

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isPhone = () => matchMedia('(pointer: coarse)').matches;
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

const notify = () => { for (const listener of listeners) listener(); };
// Dit moment komt maar één keer, vaak al voor het inloggen. Vang het daarom direct bij het starten.
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); offered = event as InstallPrompt; notify(); });
window.addEventListener('appinstalled', () => { offered = null; notify(); toast('RoadToYourGoal staat op je apparaat.'); });

/** Kan of moet de gebruiker de app nog installeren? Op een computer alleen als de browser het zelf aanbiedt. */
export const canInstall = () => !isInstalled() && (!!offered || isPhone());

export async function install() {
  const prompt = offered;
  if (prompt) {
    offered = null; // Een venster kan maar één keer worden gebruikt.
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') hide();
    return notify();
  }
  const steps = isIos()
    ? ['Tik onderaan of bovenaan op het deelknopje: een vierkantje met een pijl omhoog. Zie je dat niet, tik dan eerst op de drie puntjes.', 'Kies "Zet op beginscherm".', 'Tik op "Voeg toe". Open de app daarna via het nieuwe icoon en log nog één keer in.']
    : ['Tik in je browser op het menu, meestal drie puntjes of streepjes.', 'Kies "App installeren" of "Toevoegen aan startscherm".', 'Open de app daarna via het nieuwe icoon.'];
  openDialog('Zet op je telefoon', h('ol', { className: 'steps' }, ...steps.map((x) => h('li', {}, x))), h('p', { className: 'muted' }, 'Staat het icoon er al? Dan hoef je niets te doen.'));
}

const hide = () => { try { localStorage.setItem(DISMISSED, '1'); } catch { /* Dan komt de kaart een volgende keer terug. */ } };
const hidden = () => { try { return localStorage.getItem(DISMISSED) === '1'; } catch { return false; } };

/** Uitnodiging op de telefoon, tot de app geïnstalleerd is of de gebruiker hem wegtikt. In het menu blijft de optie staan. */
export function installCard(): Node {
  const host = h('div', {});
  const draw = () => host.replaceChildren(...(isPhone() && canInstall() && !hidden() ? [h('section', { className: 'card install' },
    h('div', {}, h('strong', {}, '📲 Zet RoadToYourGoal op je telefoon'), h('p', { className: 'muted' }, 'Met een eigen icoon, en ook te openen zonder internet.')),
    h('div', { className: 'install-buttons' }, h('button', { type: 'button', onclick: () => void install() }, isIos() || !offered ? 'Zo doe je dat' : 'Installeren'),
      h('button', { type: 'button', className: 'plain', onclick: () => { hide(); notify(); } }, 'Niet nu')))] : []));
  const redraw = () => { if (host.isConnected) draw(); else listeners.delete(redraw); };
  draw();
  queueMicrotask(() => listeners.add(redraw));
  return host;
}
