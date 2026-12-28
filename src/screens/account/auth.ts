import type { AuthError, SupabaseClient, User } from '@supabase/supabase-js';
import { h } from '../../app/dom';
import { field } from '../../app/form';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mailadres of wachtwoord klopt niet.',
  email_not_confirmed: 'Je e-mailadres is nog niet bevestigd.',
  user_already_exists: 'Er bestaat al een account met dit e-mailadres. Log in of herstel je wachtwoord.',
  email_exists: 'Er bestaat al een account met dit e-mailadres. Log in of herstel je wachtwoord.',
  otp_expired: 'Deze code klopt niet of is verlopen. Vraag een nieuwe aan.',
  weak_password: 'Kies een sterker wachtwoord, bijvoorbeeld een langere zin.',
  same_password: 'Kies een ander wachtwoord dan je huidige.',
  over_email_send_rate_limit: 'Er zijn net te veel e-mails verstuurd. Probeer het over een uur opnieuw.',
  over_request_rate_limit: 'Te veel pogingen. Wacht een paar minuten.',
  signup_disabled: 'Nieuwe accounts zijn op dit moment uitgeschakeld.',
  email_address_invalid: 'Dit e-mailadres is niet geldig.',
};
export const authMessage = (error: AuthError) => MESSAGES[error.code ?? ''] ?? `Dat lukte niet: ${error.message}`;

/** Adres waar links uit e-mails naartoe gaan. */
const redirectTo = () => location.origin + location.pathname;

const emailInput = (value = '') => h('input', { type: 'email', name: 'email', autocomplete: 'email', required: true, value });
const newPassword = (name: string) => h('input', { type: 'password', name, autocomplete: 'new-password', required: true, minLength: 8 });

function checkPasswords(first: string, second: string): string | null {
  if (first.length < 8) return 'Gebruik minimaal 8 tekens voor je wachtwoord.';
  return first === second ? null : 'De twee wachtwoorden zijn niet gelijk.';
}

/** Kaart met formulier. `submit` geeft een melding terug, of niets als het scherm al wisselt. */
function card(title: string, intro: string, action: string, fields: Node[], submit: () => Promise<string | void>, ...links: [string, () => void][]): HTMLElement {
  const status = h('p', { className: 'form-status', role: 'status' }), button = h('button', { type: 'submit' }, action);
  const form = h('form', { noValidate: true }, ...fields, status, button);
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = '';
    try {
      status.textContent = (await submit()) ?? '';
    } catch {
      status.textContent = 'Geen verbinding. Probeer het opnieuw.';
    }
    button.disabled = false;
  };
  return h('section', { className: 'card login' }, h('span', { className: 'eyebrow' }, 'RoadToYourGoal'), h('h1', {}, title), !!intro && h('p', { className: 'muted' }, intro), form,
    h('div', { className: 'links' }, ...links.map(([text, onclick]) => h('button', { type: 'button', className: 'plain', onclick }, text))));
}

/** Inloggen, registreren, e-mailadres bevestigen en een nieuw wachtwoord aanvragen. */
export function authScreen(client: SupabaseClient, onLogin: (user: User) => void, notice = ''): Node {
  const { auth } = client;
  const host = h('div', {});
  const show = (node: Node) => host.replaceChildren(node);

  const login = (address = '', intro = '') => {
    const email = emailInput(address), password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
    show(card('Inloggen', intro, 'Inloggen', [field('E-mailadres', email), field('Wachtwoord', password)], async () => {
      const { data, error } = await auth.signInWithPassword({ email: email.value.trim(), password: password.value });
      if (error?.code === 'email_not_confirmed') return confirm(email.value.trim());
      if (error) return authMessage(error);
      onLogin(data.user);
    }, ['Nieuw account maken', () => register(email.value.trim())], ['Wachtwoord vergeten?', () => forgot(email.value.trim())]));
  };

  const register = (address = '') => {
    const email = emailInput(address), first = newPassword('password'), second = newPassword('password2');
    show(card('Account maken', 'Daarna stel je je doel in en krijg je je eigen schema.', 'Account maken', [field('E-mailadres', email), field('Wachtwoord', first, 'Minimaal 8 tekens.'), field('Herhaal wachtwoord', second)], async () => {
      if (!email.validity.valid) return 'Vul een geldig e-mailadres in.';
      const problem = checkPasswords(first.value, second.value);
      if (problem) return problem;
      const { data, error } = await auth.signUp({ email: email.value.trim(), password: first.value, options: { emailRedirectTo: redirectTo() } });
      if (error) return authMessage(error);
      // Supabase meldt een bestaand adres niet als fout, maar geeft dan een lege lijst terug.
      if (data.user?.identities?.length === 0) return MESSAGES.email_exists;
      if (data.session) onLogin(data.session.user);
      else confirm(email.value.trim());
    }, ['Ik heb al een account', () => login(email.value.trim())]));
  };

  const confirm = (address: string) => {
    const code = h('input', { type: 'text', name: 'code', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 10 });
    show(card('Bevestig je e-mailadres', `We hebben een e-mail gestuurd naar ${address}. Vul de code in, of klik op de link in de e-mail.`, 'Bevestigen', [field('Code uit de e-mail', code)], async () => {
      const token = code.value.replace(/\s/g, '');
      if (!/^\d{6,10}$/.test(token)) return 'Vul de cijfers uit de e-mail in.';
      const { data, error } = await auth.verifyOtp({ email: address, token, type: 'signup' });
      if (error) return authMessage(error);
      if (data.user) onLogin(data.user);
    }, ['Nieuwe code sturen', async () => {
      const { error } = await auth.resend({ type: 'signup', email: address, options: { emailRedirectTo: redirectTo() } });
      host.querySelector('.form-status')!.textContent = error ? authMessage(error) : 'Er is een nieuwe e-mail onderweg.';
    }], ['Terug naar inloggen', () => login(address)]));
  };

  const forgot = (address = '') => {
    const email = emailInput(address);
    show(card('Wachtwoord vergeten', 'Je krijgt een e-mail met een link om een nieuw wachtwoord te kiezen.', 'Link sturen', [field('E-mailadres', email)], async () => {
      if (!email.value.trim() || !email.validity.valid) return 'Vul een geldig e-mailadres in.';
      const { error } = await auth.resetPasswordForEmail(email.value.trim(), { redirectTo: redirectTo() });
      if (error) return authMessage(error);
      login(email.value.trim(), 'Als dit adres bij ons bekend is, is er een e-mail onderweg. Open de link op dit apparaat.');
    }, ['Terug naar inloggen', () => login(email.value.trim())]));
  };

  login('', notice);
  return host;
}

/** Nieuw wachtwoord kiezen: na een herstellink, of vanuit "Mijn account". */
export function newPasswordForm(client: SupabaseClient, onSaved: () => void): HTMLElement {
  const first = newPassword('password'), second = newPassword('password2');
  return card('Nieuw wachtwoord', '', 'Wachtwoord opslaan', [field('Nieuw wachtwoord', first, 'Minimaal 8 tekens.'), field('Herhaal wachtwoord', second)], async () => {
    const problem = checkPasswords(first.value, second.value);
    if (problem) return problem;
    const { error } = await client.auth.updateUser({ password: first.value });
    if (error) return authMessage(error);
    onSaved();
  });
}
