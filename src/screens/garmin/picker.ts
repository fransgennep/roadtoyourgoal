import { errorText, openDialog } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Garmin, GarminActivity, GarminSummary } from '../../data/garmin';
import type { Category } from '../../domain/categories';
import { formatTime } from '../../domain/time';
import { formatDate } from '../format';

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

function matches(type: string, category: Category | null): boolean {
  if (!type) return true;
  if (category === 'fietsen') return /cycl|bik|ride/i.test(type);
  if (category === 'wandelen') return /walk|hik|run|trail/i.test(type);
  return /run|trail|treadmill/i.test(type);
}

/** Kies een activiteit. Die van dezelfde dag staan bovenaan. */
export function openPicker(garmin: Garmin, date: string, category: Category | null, onLinked: (activity: GarminActivity) => void) {
  const status = h('p', { role: 'status' }, 'Activiteiten ophalen bij Garmin…');
  const items = h('div', {});
  const dialog = openDialog('⌚ Garmin-activiteit', status, items);
  const found = new Map<string, GarminSummary>();

  const choose = async (activity: GarminSummary) => {
    for (const button of items.querySelectorAll('button')) button.disabled = true;
    status.textContent = `${activity.name} ophalen…`;
    try {
      const linked = await garmin.link(date, activity);
      dialog.close();
      onLinked(linked);
    } catch (error) {
      status.textContent = errorText(error);
      for (const button of items.querySelectorAll('button')) button.disabled = false;
    }
  };
  const draw = () => {
    const sorted = [...found.values()].filter((a) => matches(a.type, category)).sort((a, b) => daysApart(a.date, date) - daysApart(b.date, date)).slice(0, 25);
    items.replaceChildren(...sorted.map((a) => h('button', { type: 'button', className: `step${a.date === date ? ' same-day' : ''}`, onclick: () => void choose(a) },
      h('span', {}, h('strong', {}, a.name), h('small', {}, `${a.date === date ? 'Deze dag' : formatDate(a.date)} · ${a.km.toLocaleString('nl-NL', { maximumFractionDigits: 2 })} km · ${formatTime(a.seconds)}`)), h('span', {}, '›'))));
  };
  // Al bewaarde activiteiten winnen: daarvan zijn de gegevens er al.
  const add = (rows: GarminSummary[]) => {
    for (const row of rows) if (!found.get(row.id)?.stored) found.set(row.id, row);
    draw();
  };
  void Promise.allSettled([garmin.stored().then(add), garmin.recent().then(add)]).then((results) => {
    const failed = results.find((r) => r.status === 'rejected');
    status.textContent = failed ? errorText(failed.reason) : found.size ? 'Kies de activiteit die bij deze dag hoort.' : 'Geen activiteiten gevonden.';
  });
}
