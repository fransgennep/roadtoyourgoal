import { createClient, type User } from '@supabase/supabase-js';
import { LocalCache } from '../data/cache';
import { supabaseCloud } from '../data/cloud';
import { loadHeartRate } from '../data/heart-rate-settings';
import { EMPTY_LIBRARY, loadLibrary } from '../data/library';
import { getCurrentWeek, getProfile, hasPlan, planIsOutdated } from '../data/read';
import { Store } from '../data/store';
import { today } from '../domain/calendar';
import type { Profile, Slot } from '../domain/types';
import { showIntro } from '../screens/intro/intro';
import { loginScreen } from '../screens/login';
import { openGenerate, openPlan } from '../screens/plan';
import { openProfile } from '../screens/profile';
import { trainingScreen } from '../screens/training/training';
import { weekScreen } from '../screens/week';
import '../styles/app.css';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { errorText, openDialog, toast } from './dialog';
import { h } from './dom';
import type { Session } from './session';

const client = createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.querySelector<HTMLElement>('#app')!;
const show = (...content: Node[]) => app.replaceChildren(...content);

const showLogin = () => show(loginScreen(client, (user) => void start(user)));

async function start(user: User) {
  showIntro();
  show(h('p', { role: 'status' }, 'Je trainingsschema wordt geladen…'));
  const cache = new LocalCache(localStorage, user.id);
  const store = new Store({ cloud: supabaseCloud(client, user.id), cache, userId: user.id, legacy: localStorage });
  const session: Session = { client, userId: user.id, email: user.email ?? '', store, library: EMPTY_LIBRARY, libraryError: null, heartRate: null };
  const signOut = async () => {
    await store.flush();
    stop.abort();
    cache.clear();
    await client.auth.signOut({ scope: 'local' });
    history.replaceState(null, '', location.pathname);
    showLogin();
  };
  const stop = new AbortController();

  try {
    await Promise.all([
      store.open(),
      loadLibrary(client, user.id).then((library) => { session.library = library; }, (error) => { session.libraryError = errorText(error); }),
      loadHeartRate(client, user.id).then((settings) => { session.heartRate = settings; }, () => {}),
    ]);
  } catch (error) {
    show(h('p', { role: 'alert' }, errorText(error)), h('button', { type: 'button', onclick: () => location.reload() }, 'Opnieuw proberen'));
    return;
  }

  // De geopende dag staat in het adres, zodat de terugknop van je telefoon werkt.
  const openedDay = (): Slot | null => {
    const [, w, d] = location.hash.match(/^#dag-(\d+)-([0-6])$/) ?? [];
    return w && d ? { week: Number(w), day: Number(d) } : null;
  };
  let week = openedDay()?.week ?? getCurrentWeek(store.document, today());
  let startDate = getProfile(store.document)?.startDate;
  const render = () => {
    const profile = getProfile(store.document);
    // Andere startdatum of korter schema: ga terug naar de huidige week.
    if (profile && (profile.startDate !== startDate || week > profile.weeks)) week = getCurrentWeek(store.document, today());
    startDate = profile?.startDate;
    const slot = openedDay();
    const head = header(session, profile, signOut);
    if (profile && hasPlan(store.document) && slot && slot.week >= 1 && slot.week <= profile.weeks) {
      week = slot.week;
      show(head, trainingScreen(session, slot, today(), () => { location.hash = ''; }));
    } else {
      show(head, ...content(session, profile, week, (next) => { week = next; render(); }, (day) => { location.hash = `dag-${week}-${day}`; }));
    }
  };
  store.subscribe(render);
  render();
  window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); }, { signal: stop.signal });

  // Terug in beeld of weer verbinding: haal wijzigingen van andere apparaten op en verstuur wat nog openstaat.
  const sync = () => {
    if (document.visibilityState === 'visible') void store.refresh().catch(() => {});
    else void store.flush().catch(() => {});
  };
  document.addEventListener('visibilitychange', sync, { signal: stop.signal });
  window.addEventListener('online', sync, { signal: stop.signal });
}

function header(session: Session, profile: Profile | null, signOut: () => Promise<void>): Node {
  const [title, detail] = goalText(profile);
  const account = h('button', { type: 'button', className: 'icon-button', ariaLabel: 'Mijn account' }, '👤');
  account.onclick = () => {
    const logout = h('button', { type: 'button' }, 'Uitloggen');
    const dialog = openDialog('Mijn account', h('p', {}, session.email), logout);
    logout.onclick = () => {
      logout.disabled = true;
      logout.textContent = 'Wijzigingen opslaan…';
      signOut().then(() => dialog.close(), (error) => {
        logout.disabled = false;
        logout.textContent = 'Uitloggen';
        toast(`Uitloggen gestopt, zodat je wijzigingen niet verloren gaan. ${errorText(error)}`);
      });
    };
  };
  const offline = session.store.status === 'offline';
  return h('header', {},
    h('div', { className: 'header-top' }, h('span', { className: 'eyebrow' }, 'Jouw dagelijkse coach'), account),
    h('h1', {}, title), h('p', { className: 'muted' }, detail),
    offline && h('p', { className: 'warning', role: 'status' }, 'Geen verbinding. Wijzigingen staan op dit apparaat en worden later verstuurd.'),
    !!profile && h('button', { type: 'button', className: 'manage', onclick: () => openPlan(session) }, '⚙ Mijn trainingsplan beheren ›'));
}

function goalText(p: Profile | null): [title: string, detail: string] {
  if (!p) return ['Stel je trainingsdoel in', 'Vul je profiel in om je persoonlijke schema te maken.'];
  const km = `${p.distanceKm.toLocaleString('nl-NL')} km`;
  const named = p.raceTitle.toLowerCase() !== 'roadtoyourgoal';
  if (p.goalType === 'fitness') return [named ? p.raceTitle : 'Fitter worden', 'Werken aan je algemene fitheid'];
  return [named ? p.raceTitle : km, p.goalType === 'time' ? `${km} in ${p.targetTime}` : km];
}

function content(session: Session, profile: Profile | null, week: number, onWeek: (week: number) => void, onDay: (day: number) => void): Node[] {
  const doc = session.store.document;
  const prompt = (text: string, action: string, open: () => void) =>
    h('section', { className: 'card prompt' }, h('p', {}, text), h('button', { type: 'button', onclick: open }, action));
  if (!profile) return [prompt('Vertel ons je doel, je niveau en je trainingsdagen.', 'Profiel invullen', () => openProfile(session))];
  if (!hasPlan(doc)) return [prompt('Je profiel is klaar. Nu nog je schema.', 'Schema maken', () => openGenerate(session))];
  return [
    ...(planIsOutdated(doc) ? [prompt('Je profiel is gewijzigd sinds je schema is gemaakt.', 'Schema vernieuwen', () => openGenerate(session))] : []),
    weekScreen(session, week, today(), onWeek, onDay),
  ];
}

const { data } = await client.auth.getSession();
if (data.session) void start(data.session.user);
else showLogin();
