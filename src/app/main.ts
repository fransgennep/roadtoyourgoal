import { createClient, type User } from '@supabase/supabase-js';
import { LocalCache } from '../data/cache';
import { supabaseCloud } from '../data/cloud';
import { getCurrentWeek } from '../data/read';
import { Store } from '../data/store';
import { today } from '../domain/calendar';
import '../styles/app.css';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { h } from './dom';
import { overview } from './overview';

const client = createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.querySelector<HTMLElement>('#app')!;

function page(...content: Node[]) {
  app.replaceChildren(
    h('header', {}, h('h1', {}, 'RoadToYourGoal'), h('p', { className: 'notice' }, 'Versie 2 in opbouw. Je kunt hier alleen kijken; er wordt niets gewijzigd.')),
    ...content,
  );
}

function showLogin() {
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', required: true });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  const button = h('button', { type: 'submit' }, 'Inloggen');
  const status = h('p', { role: 'status' });
  const form = h('form', {}, h('label', {}, 'E-mailadres', email), h('label', {}, 'Wachtwoord', password), button, status);
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Bezig met inloggen…';
    const { data, error } = await client.auth.signInWithPassword({ email: email.value.trim(), password: password.value });
    button.disabled = false;
    if (error) status.textContent = `Inloggen mislukt: ${error.message}`;
    else await showOverview(data.user);
  };
  page(form);
}

async function showOverview(user: User) {
  page(h('p', { role: 'status' }, 'Gegevens laden…'));
  const store = new Store({
    cloud: supabaseCloud(client, user.id), cache: new LocalCache(localStorage, user.id), userId: user.id, legacy: localStorage, readOnly: true,
  });
  const logout = h('button', { type: 'button', className: 'plain' }, 'Uitloggen');
  logout.onclick = async () => {
    // Alleen deze browser; andere apparaten blijven ingelogd.
    await client.auth.signOut({ scope: 'local' });
    showLogin();
  };
  try {
    await store.open();
    const show = (week: number) => page(overview(store.document, week, today(), show), logout);
    show(getCurrentWeek(store.document, today()));
  } catch (error) {
    page(h('p', { role: 'alert' }, error instanceof Error ? error.message : 'Er ging iets mis.'), logout);
  }
}

const { data } = await client.auth.getSession();
if (data.session) await showOverview(data.session.user);
else showLogin();
