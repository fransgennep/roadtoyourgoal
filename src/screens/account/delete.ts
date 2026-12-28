import { errorText, openDialog } from '../../app/dialog';
import { h } from '../../app/dom';
import { field } from '../../app/form';

/** Laatste controle voor het definitief verwijderen. `remove` gooit een fout als het niet is gelukt. */
export function openDeleteAccount(email: string, remove: () => Promise<void>) {
  const input = h('input', { type: 'text', name: 'confirm', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
  const status = h('p', { className: 'form-status', role: 'alert' });
  const submit = h('button', { type: 'submit', className: 'danger', disabled: true }, 'Account definitief verwijderen');
  const cancel = h('button', { type: 'button', className: 'plain' }, 'Annuleren');
  const confirmed = () => input.value.trim().toUpperCase() === 'VERWIJDEREN';
  input.oninput = () => { submit.disabled = !confirmed(); };
  const form = h('form', { noValidate: true },
    h('p', {}, 'Je verwijdert het account ', h('strong', {}, email), '.'),
    h('p', { className: 'warning' }, 'Je profiel, schema, trainingen, resultaten en voortgang worden definitief gewist. Dit kan niet ongedaan worden gemaakt.'),
    field('Typ VERWIJDEREN om door te gaan', input), status, submit, cancel);
  const dialog = openDialog('Account verwijderen', form);
  cancel.onclick = () => dialog.close();
  // Tijdens het verwijderen kan het venster niet dicht, zodat altijd duidelijk is hoe het afloopt.
  let busy = false;
  dialog.oncancel = (event) => { if (busy) event.preventDefault(); };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (busy || !confirmed()) return;
    const setBusy = (value: boolean) => { busy = value; submit.disabled = input.disabled = cancel.disabled = value; dialog.querySelector<HTMLButtonElement>('.dialog-head button')!.disabled = value; };
    setBusy(true);
    status.textContent = '';
    submit.textContent = 'Bezig met verwijderen…';
    try {
      await remove();
      dialog.close();
    } catch (error) {
      status.textContent = errorText(error);
      submit.textContent = 'Account definitief verwijderen';
      setBusy(false);
    }
  };
}
