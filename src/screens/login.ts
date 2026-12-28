import type { SupabaseClient, User } from '@supabase/supabase-js';
import { h } from '../app/dom';

export function loginScreen(client: SupabaseClient, onLogin: (user: User) => void): Node {
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', required: true });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  const button = h('button', { type: 'submit' }, 'Inloggen');
  const status = h('p', { className: 'form-status', role: 'status' });
  const form = h('form', {}, h('label', {}, 'E-mailadres', email), h('label', {}, 'Wachtwoord', password), button, status);
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Bezig met inloggen…';
    const { data, error } = await client.auth.signInWithPassword({ email: email.value.trim(), password: password.value });
    button.disabled = false;
    if (error) status.textContent = `Inloggen mislukt: ${error.message}`;
    else onLogin(data.user);
  };
  return h('section', { className: 'card login' }, h('h1', {}, 'RoadToYourGoal'), form);
}
