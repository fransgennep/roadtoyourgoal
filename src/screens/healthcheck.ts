import { openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import { field, simpleForm } from '../app/form';
import type { Session } from '../app/session';
import { saveWeight } from '../data/actions';
import { getHealthcheck } from '../data/read';

export function openHealthcheck({ store }: Session, date: string, dateLabel: string) {
  const weight = h('input', { type: 'number', name: 'weight', min: '20', max: '400', step: '0.1', inputMode: 'decimal' });
  weight.value = String(getHealthcheck(store.document, date)?.weight ?? '');
  const form = simpleForm('Opslaan', [field('Gewicht (kg, optioneel)', weight)], () => {
    store.update((doc) => saveWeight(doc, date, weight.value ? Number(weight.value) : null, new Date().toISOString()));
    dialog.close();
    toast('Healthcheck opgeslagen.');
  });
  const dialog = openDialog(`Healthcheck ${dateLabel}`, form);
}
