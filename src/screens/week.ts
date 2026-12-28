import { h } from '../app/dom';
import type { Session } from '../app/session';
import { lineIcon } from '../app/svg';
import { exercisesFor, videoFor, type Video } from '../data/library';
import { getProfile, getWeek, type DayView, type ExtraTraining, type PlannedTraining, type Status } from '../data/read';
import { DAY_NAMES } from '../domain/calendar';
import { categoryInfo } from '../domain/categories';
import { formatPaceRange } from '../domain/pace';
import { shortLabel } from '../domain/plan';
import { formatDate } from './format';

const STATUS: Record<Status, string> = { done: 'Afgerond', missed: 'Gemist', skipped: 'Overgeslagen', planned: 'Gepland', rest: 'Rustdag', none: 'Nog niet gestart' };
/** Tekens in het rondje op de lijn; bij de andere statussen staat daar de dag. */
const MARKS: Partial<Record<Status, string>> = { done: 'M5 13l5 5 9-11', missed: 'M7 7l10 10M17 7L7 17', skipped: 'M6 12h12' };

/** Welke week je ziet en hoeveel ervan klaar is. Staat in de donkere kop. */
export function weekNav({ store }: Session, week: number, today: string, onWeek: (week: number) => void): Node {
  const weeks = getProfile(store.document)?.weeks ?? 1;
  const trainings = getWeek(store.document, week, today).flatMap((d) => d.trainings);
  const done = trainings.filter((t) => t.status === 'done').length;
  const step = (label: string, path: string, target: number) =>
    h('button', { type: 'button', className: 'icon-button', ariaLabel: label, disabled: target < 1 || target > weeks, onclick: () => onWeek(target) }, lineIcon(path));
  return h('div', { className: 'week-nav' },
    step('Vorige week', 'M15 5l-7 7 7 7', week - 1),
    h('div', {}, h('h2', {}, `Week ${week} van ${weeks}`), h('p', {}, trainings.length ? `${done} van ${trainings.length} trainingen gedaan` : 'Geen trainingen gepland')),
    step('Volgende week', 'M9 5l7 7-7 7', week + 1));
}

/** De week als tijdlijn. */
export function weekScreen(session: Session, week: number, today: string, onDay: (day: number) => void): Node {
  return h('ul', { className: 'timeline' }, ...getWeek(session.store.document, week, today).map((day) => dayRow(session, day, today, () => onDay(day.day))));
}

function dayRow(session: Session, day: DayView, today: string, open: () => void): Node {
  const { trainings, extras, beforeStart, date, status } = day, isToday = date === today;
  const name = DAY_NAMES[day.day]!, short = name.slice(0, 2).toLowerCase(), mark = MARKS[status];
  const items = [...trainings.map((t) => trainingItem(session, t)), ...extras.map(extraItem)];
  if (!items.length) items.push(item(beforeStart ? 'Geen activiteit' : 'Rust / herstel'));
  const note = status === 'missed' || status === 'skipped' ? STATUS[status] : '';
  return h('li', { className: `day is-${status}${isToday ? ' is-today' : ''}${trainings.length || extras.length ? '' : ' is-empty'}` },
    // Met een teken op de lijn staat de dag bij de datum.
    h('span', { className: 'day-mark', role: 'img', ariaLabel: STATUS[status] }, mark ? lineIcon(mark) : short),
    h('div', { className: 'day-card' },
      isToday && h('span', { className: 'day-today' }, `Vandaag, ${name.toLowerCase()} ${formatDate(date)}`),
      h('div', { className: 'day-row' }, h('div', { className: 'day-items' }, ...items), !isToday && h('span', { className: 'day-date' }, `${mark ? `${short} ` : ''}${formatDate(date)}`)),
      !!note && h('span', { className: 'day-note' }, note),
      isToday && status === 'planned' && h('span', { className: 'day-action' }, 'Bekijk training'),
      // Deze knop beslaat de hele kaart.
      h('button', { type: 'button', className: 'day-open', ariaLabel: `Open ${name.toLowerCase()} ${formatDate(date)}`, onclick: open })),
  );
}

const item = (title: string, ...details: (string | false)[]): Node =>
  h('div', { className: 'item' }, h('strong', {}, title), ...details.filter(Boolean).map((text) => h('small', {}, text as string)));

function trainingItem({ store, library }: Session, t: PlannedTraining): Node {
  const { label } = categoryInfo(t.category);
  const names = exercisesFor(store.document, library, t.category, t.slot).map((x) => x.name);
  const detail =
    t.quality ? [t.quality.title, t.quality.target && formatPaceRange(t.quality.target)].filter(Boolean).join(' · ')
    : t.category === 'thuisvideo' ? videoText(videoFor(store.document, library, t.slot))
    : names.length ? exerciseText(names)
    : shortLabel(t.label);
  return item(label, detail !== label && detail, t.shownOn !== t.slot.day && `Verplaatst vanaf ${DAY_NAMES[t.slot.day]!.toLowerCase()}`);
}

const videoText = (video: Video | null) => video?.description || video?.title || '';

const exerciseText = (names: string[]) => `${names.slice(0, names.length > 4 ? 3 : 4).join(', ')}${names.length > 4 ? ` +${names.length - 3}` : ''}`;

const extraItem = (x: ExtraTraining) => item(x.name, x.note, `Extra training${x.completed ? ' · ✓ afgerond' : ''}`);
