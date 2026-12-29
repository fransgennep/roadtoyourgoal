import { openDialog } from '../../app/dialog';
import { h } from '../../app/dom';
import { field, options, simpleForm } from '../../app/form';
import type { Session } from '../../app/session';
import { addStrengthLog } from '../../data/actions';
import type { Slot } from '../../domain/types';

export function openStrengthLog({ store }: Session, slot: Slot, exercises: string[]) {
  const exercise = h('select', { name: 'exercise' }, ...options(exercises.map((x) => [x, x] as const)));
  const note = h('input', { type: 'text', name: 'note', placeholder: 'Bijv. techniek voelde goed' });
  const rows = h('div', { className: 'sets' });
  const addRow = () => {
    // Nieuwe set begint met de waarden van de vorige.
    const [reps, weight] = [...(rows.lastElementChild?.querySelectorAll('input') ?? [])].map((x) => x.value);
    const n = rows.children.length + 1;
    const input = (name: string, label: string, value = '') => h('input', { type: 'number', min: '0', step: name === 'weight' ? '0.5' : '1', name, value, inputMode: 'decimal', placeholder: label, ariaLabel: `Set ${n}: ${label}` });
    rows.append(h('div', { className: 'set' }, h('span', {}, `Set ${n}`), input('reps', 'Herhalingen', reps), input('weight', 'Gewicht (kg)', weight)));
  };
  for (let i = 0; i < 3; i++) addRow();

  const form = simpleForm('Opslaan', [field('Oefening', exercise), rows, h('button', { type: 'button', className: 'plain', onclick: addRow }, '＋ Set'), field('Notitie (optioneel)', note)], () => {
    const values = [...rows.children].map((row) => [...row.querySelectorAll('input')].map((x) => x.value));
    // Lege regels tellen niet mee.
    const sets = values.filter(([reps, weight]) => reps || weight).map(([reps, weight]) => ({ reps: Number(reps), weight: Number(weight) }));
    store.update((doc) => addStrengthLog(doc, slot, { exercise: exercise.value, sets, note: note.value.trim() }));
    dialog.close();
  });
  const dialog = openDialog('Gewicht noteren', form);
}
