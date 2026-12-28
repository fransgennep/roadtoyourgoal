import { errorText, openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import { saveWeight } from '../data/actions';
import { getHealthcheck } from '../data/read';

export function openHealthcheck({ store }: Session, date: string, dateLabel: string) {
  const weight = h('input', { type: 'number', name: 'weight', min: '20', max: '400', step: '0.1', inputMode: 'decimal' });
  weight.value = String(getHealthcheck(store.document, date)?.weight ?? '');
  const status = h('p', { className: 'form-status', role: 'alert' });
  const form = h('form', { noValidate: true }, h('label', {}, 'Gewicht (kg, optioneel)', weight), status, h('button', { type: 'submit' }, 'Opslaan'));
  const dialog = openDialog(`Healthcheck ${dateLabel}`, form);
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      store.update((doc) => saveWeight(doc, date, weight.value ? Number(weight.value) : null, new Date().toISOString()));
      dialog.close();
      toast('Healthcheck opgeslagen.');
    } catch (error) {
      status.textContent = errorText(error);
    }
  };
}
