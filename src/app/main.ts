import { createClient, type User } from '@supabase/supabase-js';
import { clearLegacyCopies, deleteAccount } from '../data/account';
import { LocalCache } from '../data/cache';
import { supabaseCloud } from '../data/cloud';
import { Garmin } from '../data/garmin';
import { loadHeartRate } from '../data/heart-rate-settings';
import { EMPTY_LIBRARY, loadLibrary } from '../data/library';
import { getCurrentWeek, getProfile, hasOldWorkouts, hasPlan, planIsOutdated } from '../data/read';
import { getKcal } from '../data/kcal';
import { Store, withTimeout } from '../data/store';
import { today } from '../domain/calendar';
import { formatDate, kcalText } from '../screens/format';
import { levelName, standingFor } from '../domain/rewards';
import type { Profile, Slot } from '../domain/types';
import { courseScreen, planCheckScreen } from '../screens/course';
import { showIntro } from '../screens/intro/intro';
import { authScreen, newPasswordForm } from '../screens/account/auth';
import { openDeleteAccount } from '../screens/account/delete';
import { startKcal } from '../screens/kcal';
import { libraryScreen } from '../screens/library';
import { openGenerate } from '../screens/plan';
import { openProfile } from '../screens/profile';
import { raceSummary, racesScreen } from '../screens/races';
import { rewardsScreen } from '../screens/rewards';
import { trainingScreen } from '../screens/training/training';
import { lineIcon } from './svg';
import { weekScreen, weekTop } from '../screens/week';
import '../styles/app.css';
import { GARMIN_ACCOUNTS, SUPABASE_KEY, SUPABASE_URL } from './config';
import { errorText, openDialog, toast } from './dialog';
import { h } from './dom';
import { canInstall, install, installCard } from './install';
import type { Session } from './session';
import { currentUser } from './session-start';
import { keepOffline, watchForUpdate } from './update';

// Links uit e-mails zetten hun gegevens achter het #; Supabase ruimt dat op bij het starten.
const link = new URLSearchParams(location.hash.slice(1));
const client = createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.querySelector<HTMLElement>('#app')!;
const show = (...content: Node[]) => app.replaceChildren(...content);

/** Adressen uit eerdere versies. */
const PAGES: Record<string, string> = { '#doel': '#koers', '#tussenstand': '#koers', '#tempolijn': '#koers-tempo' };

const showLogin = (notice = '') => show(authScreen(client, (user) => void start(user), notice), installCard());

/** `reachable`: is de server net bereikt? Zo niet, open dan meteen met de kopie van dit apparaat; bijwerken volgt vanzelf. */
async function start(user: User, reachable = true) {
  const waitMs = reachable && navigator.onLine ? 4000 : 0;
  const introClosed = showIntro();
  show(h('p', { role: 'status' }, 'Je trainingsschema wordt geladen…'));
  const cache = new LocalCache(localStorage, user.id);
  const store = new Store({ cloud: supabaseCloud(client, user.id), cache, userId: user.id, legacy: localStorage, openTimeoutMs: waitMs });
  const session: Session = { client, userId: user.id, email: user.email ?? '', store, library: EMPTY_LIBRARY, libraryError: null, heartRate: null, garmin: null };
  if (GARMIN_ACCOUNTS.includes(session.email.toLowerCase())) session.garmin = { service: new Garmin(client, user.id, SUPABASE_URL, SUPABASE_KEY), activities: new Map(), cards: new Map(), runKm: null };
  let leaving = false;
  const signOut = async () => {
    await store.flush();
    leaving = true;
    stop.abort();
    cache.clear();
    await client.auth.signOut({ scope: 'local' });
    history.replaceState(null, '', location.pathname);
    showLogin();
  };
  const removeAccount = async () => {
    // Eerst openstaande wijzigingen afhandelen, zodat er na het verwijderen niets meer wordt verstuurd.
    await store.flush().catch(() => {});
    await deleteAccount(client);
    leaving = true;
    stop.abort();
    store.close();
    clearLegacyCopies(localStorage, user.id);
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    history.replaceState(null, '', location.pathname);
    showLogin('Je account en al je gegevens zijn verwijderd.');
  };
  const stop = new AbortController();
  // Oefeningen en hartslag. Zonder verbinding geldt de laatste kopie; een nieuw schema maken of keuzes wijzigen kan dan niet.
  let extrasFresh = false;
  const loadExtras = async (first = false) => {
    const saved = cache.readExtras(), wait = <T>(work: Promise<T>) => (saved.library ? withTimeout(work, first ? waitMs : 15_000) : work);
    const [library, heartRate] = await Promise.allSettled([wait(loadLibrary(client, user.id)), wait(loadHeartRate(client, user.id))]);
    extrasFresh = library.status === 'fulfilled' && heartRate.status === 'fulfilled';
    if (library.status === 'fulfilled') {
      session.library = library.value;
      session.libraryError = null;
      cache.writeExtras({ library: library.value });
    } else {
      session.library = saved.library ?? session.library;
      session.libraryError = navigator.onLine ? errorText(library.reason) : 'Hiervoor heb je internet nodig.';
    }
    if (heartRate.status === 'fulfilled') cache.writeExtras({ heartRate: heartRate.value });
    session.heartRate = heartRate.status === 'fulfilled' ? heartRate.value : session.heartRate ?? saved.heartRate ?? null;
  };

  try {
    await Promise.all([
      store.open(),
      loadExtras(true),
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
    const page = PAGES[location.hash] ?? location.hash, planned = !!profile && hasPlan(store.document);
    const sub = (...screen: Node[]) => show(header(session, profile, signOut, removeAccount, null), ...screen);
    if (profile && page === '#wedstrijden') sub(racesScreen(session, today()));
    else if (profile && page.startsWith('#prestaties')) sub(rewardsScreen(session, today()));
    else if (profile && page === '#oefeningen') sub(libraryScreen(session, render));
    else if (planned && (page.startsWith('#koers') || page === '#schema')) sub(profile.goalType === 'time' ? courseScreen(session, today()) : planCheckScreen(session, today()));
    else if (planned && slot && slot.week >= 1 && slot.week <= profile.weeks) {
      week = slot.week;
      sub(trainingScreen(session, slot, today(), render));
    } else {
      const openDay = (day: number) => { location.hash = `dag-${week}-${day}`; };
      show(header(session, profile, signOut, removeAccount, planned && weekTop(session, week, today(), (next) => { week = next; render(); }, openDay)), ...content(session, profile, week, openDay));
    }
  };
  const unsubscribe = store.subscribe(render);
  const toTop = () => {
    const part = (PAGES[location.hash] ?? location.hash).match(/^#((?:koers|prestaties)-\w+)$/)?.[1], target = part && document.getElementById(part);
    if (target) target.scrollIntoView();
    else scrollTo(0, 0);
  };
  render();
  toTop();
  // Het openingsscherm ligt bovenop; wacht daarop voordat er een melding komt.
  void introClosed.then(() => { if (!stop.signal.aborted && !document.querySelector('dialog[open]')) startKcal(session); });
  window.addEventListener('hashchange', () => { render(); toTop(); }, { signal: stop.signal });

  // Terug in beeld of weer verbinding: haal wijzigingen van andere apparaten op en verstuur wat nog openstaat.
  const sync = () => {
    if (document.visibilityState !== 'visible') return void store.flush().catch(() => {});
    void store.refresh().catch(() => {});
    if (!extrasFresh) void loadExtras().then(() => { if (extrasFresh && !stop.signal.aborted) store.redraw(); });
  };
  document.addEventListener('visibilitychange', sync, { signal: stop.signal });
  window.addEventListener('online', () => { store.redraw(); sync(); }, { signal: stop.signal });
  window.addEventListener('offline', () => store.redraw(), { signal: stop.signal });
  // Geopend met de kopie van dit apparaat, bijvoorbeeld door een trage verbinding: haal de rest meteen alsnog op.
  if (navigator.onLine && (store.status === 'offline' || !extrasFresh)) sync();
  // De server kan een oude sessie weigeren. Wat nog niet verstuurd is, blijft op dit apparaat staan tot de gebruiker weer inlogt.
  const { data: watch } = client.auth.onAuthStateChange((event) => {
    if (event !== 'SIGNED_OUT' || leaving || stop.signal.aborted) return;
    stop.abort();
    unsubscribe();
    showLogin('Je bent uitgelogd. Log opnieuw in; je wijzigingen op dit apparaat blijven bewaard.');
  });
  stop.signal.addEventListener('abort', () => watch.subscription.unsubscribe());
}

function header(session: Session, profile: Profile | null, signOut: () => Promise<void>, removeAccount: () => Promise<void>, nav: Node | false | null): Node {
  // Zonder navigatie (null) is het een onderliggende pagina met een terugknop.
  const isSubPage = nav === null;
  const [title, detail] = goalText(profile);
  const account = h('button', { type: 'button', className: 'icon-button', ariaLabel: 'Mijn account' }, lineIcon('M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21c1-5 4-7 8-7s7 2 8 7'));
  account.onclick = () => {
    const logout = h('button', { type: 'button' }, 'Uitloggen');
    const password = h('button', { type: 'button', className: 'plain' }, '🔑 Wachtwoord wijzigen');
    const remove = h('button', { type: 'button', className: 'plain danger-text' }, 'Account verwijderen');
    const dialog = openDialog('Mijn account', h('p', {}, session.email), h('div', { className: 'links' }, password, logout, remove));
    remove.onclick = () => { dialog.close(); openDeleteAccount(session.email, removeAccount); };
    password.onclick = () => {
      dialog.close();
      const change = openDialog('Wachtwoord wijzigen', newPasswordForm(session.client, () => { change.close(); toast('Je wachtwoord is gewijzigd.'); }));
    };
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
  const offline = session.store.status === 'offline' || !navigator.onLine;
  const back = h('button', { type: 'button', className: 'back', ariaLabel: 'Terug naar mijn week', onclick: () => { location.hash = ''; } }, h('span', {}, '‹'), 'Mijn week');
  return h('header', { className: isSubPage ? '' : 'hero' },
    h('div', { className: 'header-top' }, isSubPage ? back : h('div', {}, h('h1', {}, title), h('p', { className: 'muted' }, detail)), h('div', { className: 'header-buttons' }, !!profile && menuButton(session), account)),
    offline && h('p', { className: 'warning', role: 'status' }, 'Geen verbinding. Wijzigingen staan op dit apparaat en worden later verstuurd.'),
    nav || false);
}

function menuButton(session: Session): Node {
  const open = () => {
    const item = (icon: string, title: string, help: string, action: () => void) =>
      h('button', { type: 'button', className: 'step', onclick: () => { dialog.close(); action(); } }, h('span', { className: 'menu-icon' }, icon), h('span', { className: 'menu-text' }, h('strong', {}, title), h('small', {}, help)), h('span', {}, '›'));
    const { total } = getKcal(session.store.document), standing = standingFor(total);
    const doc = session.store.document, planned = hasPlan(doc);
    const dialog = openDialog('Menu',
      h('section', { className: 'menu-group', ariaLabel: 'Mijn trainingsplan' },
        h('div', { className: 'menu-parent' }, h('span', { className: 'menu-icon' }, '📋'), h('span', { className: 'menu-text' }, h('strong', {}, 'Mijn trainingsplan'))),
        item('👟', 'Mijn profiel', 'Je doel, niveau en trainingsdagen', () => openProfile(session)),
        item('💪', 'Mijn oefeningen', 'Kies wat je wel en niet wilt doen', () => { location.hash = 'oefeningen'; }),
        item('🗓️', 'Schema maken', planIsOutdated(doc) ? 'Je profiel is gewijzigd: vernieuw je schema' : planned ? 'Vernieuw je planning' : 'Je hebt nog geen schema', () => openGenerate(session))),
      ...(planned && getProfile(doc)?.goalType === 'time' ? [item('🧭', 'Mijn koers', 'Lig je op schema voor je doeltijd?', () => { location.hash = 'koers'; })] : []),
      item('🏁', 'Mijn wedstrijden', raceSummary(doc, today()), () => { location.hash = 'wedstrijden'; }),
      item('🏆', 'Mijn prestaties', `${standing.level.icon} ${levelName(standing)} · ${kcalText(total)} kcal`, () => { location.hash = 'prestaties'; }),
      ...(canInstall() ? [item('📲', 'Zet op je apparaat', 'Met een eigen icoon, ook zonder internet te openen', () => void install())] : []));
  };
  return h('button', { type: 'button', className: 'icon-button', ariaLabel: 'Menu', onclick: open }, lineIcon('M4 7h16M4 12h16M4 17h16'));
}

function goalText(p: Profile | null): [title: string, detail: string] {
  if (!p) return ['Stel je trainingsdoel in', 'Vul je profiel in om je persoonlijke schema te maken.'];
  const km = `${p.distanceKm.toLocaleString('nl-NL')} km`;
  const named = p.raceTitle.toLowerCase() !== 'roadtoyourgoal';
  if (p.goalType === 'fitness') return [named ? p.raceTitle : 'Fitter worden', 'Werken aan je algemene fitheid'];
  return [named ? p.raceTitle : km, `${km}${p.goalType === 'time' ? ` in ${p.targetTime}` : ''}${p.raceDate ? ` · ${formatDate(p.raceDate)}` : ''}`];
}

function content(session: Session, profile: Profile | null, week: number, onDay: (day: number) => void): Node[] {
  const doc = session.store.document;
  const prompt = (text: string, action: string, open: () => void) =>
    h('section', { className: 'card prompt' }, h('p', {}, text), h('button', { type: 'button', onclick: open }, action));
  if (!profile) return [prompt('Vertel ons je doel, je niveau en je trainingsdagen.', 'Profiel invullen', () => openProfile(session))];
  if (!hasPlan(doc)) return [prompt('Je profiel is klaar. Nu nog je schema.', 'Schema maken', () => openGenerate(session))];
  return [
    ...(planIsOutdated(doc) ? [prompt('Je profiel is gewijzigd sinds je schema is gemaakt.', 'Schema vernieuwen', () => openGenerate(session))]
      : hasOldWorkouts(doc, today()) ? [prompt('Interval en tempoloop hebben nu elk hun eigen trainingen. Vernieuw je schema vanaf deze week; je voortgang blijft bewaard.', 'Schema vernieuwen', () => openGenerate(session))] : []),
    weekScreen(session, week, today(), onDay),
    installCard(),
  ];
}

watchForUpdate();
keepOffline();
const { user, session } = await currentUser(client, localStorage, SUPABASE_URL, navigator.onLine);
if (link.has('error_description')) history.replaceState(null, '', location.pathname);
if (session && link.get('type') === 'recovery') {
  history.replaceState(null, '', location.pathname);
  show(newPasswordForm(client, () => { toast('Je nieuwe wachtwoord is opgeslagen.'); void start(session.user); }));
} else if (user) void start(user, !!session);
else showLogin(link.has('error_description') ? 'Deze link is verlopen of al gebruikt. Vraag hieronder een nieuwe aan.' : '');
