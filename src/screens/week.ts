import { h } from '../app/dom';
import type { Session } from '../app/session';
import { exerciseNames, videoTitle } from '../data/library';
import { getHealthcheck, getProfile, getWeek, type DayView, type ExtraTraining, type PlannedTraining, type Status } from '../data/read';
import { DAY_NAMES } from '../domain/calendar';
import { categoryInfo } from '../domain/categories';
import { formatPaceRange, type QualityWorkout } from '../domain/pace';
import { openHealthcheck } from './healthcheck';

const STATUS: Record<Status, [symbol: string, label: string]> = {
  done: ['✓', 'Afgerond'], missed: ['✕', 'Gemist'], skipped: ['SKIP', 'Overgeslagen'], planned: ['', 'Gepland'], rest: ['✓', 'Rustdag'], none: ['', 'Nog niet gestart'],
};

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)).replace('.', '');

export function weekScreen(session: Session, week: number, today: string, onWeek: (week: number) => void): Node {
  const { document: doc } = session.store;
  const weeks = getProfile(doc)?.weeks ?? 1;
  const previous = h('button', { type: 'button', disabled: week <= 1, onclick: () => onWeek(week - 1) }, '‹ Vorige week');
  const next = h('button', { type: 'button', disabled: week >= weeks, onclick: () => onWeek(week + 1) }, 'Volgende week ›');
  return h('section', { className: 'card week' },
    h('div', { className: 'week-head' },
      h('h2', { className: 'eyebrow' }, 'Mijn weekplanning', h('span', {}, ` · week ${week} van ${weeks}`)),
      h('div', { className: 'week-nav' }, previous, next)),
    h('ul', { className: 'days' }, ...getWeek(doc, week, today).map((day) => dayRow(session, day, today))),
  );
}

function dayRow(session: Session, day: DayView, today: string): Node {
  const { trainings, extras, beforeStart, date, status } = day;
  const items = [
    ...trainings.map((t, i) => trainingItem(session, t, i === 0 ? healthDot(session, day) : null)),
    // Een extra training op een rustdag wordt de hoofdactiviteit van die dag.
    ...extras.map((x, i) => extraItem(x, !trainings.length && i === 0 ? healthDot(session, day) : null)),
  ];
  if (!items.length) items.push(item('💤', beforeStart ? 'Geen activiteit' : 'Rust / herstel', healthDot(session, day)));
  const [symbol, label] = STATUS[status];
  return h('li', { className: `day is-${status}${date === today ? ' is-today' : ''}` },
    h('div', { className: 'day-date' }, h('b', { title: DAY_NAMES[day.day]! }, DAY_NAMES[day.day]!.slice(0, 2)), h('small', {}, formatDate(date))),
    h('div', { className: 'day-items' }, ...items),
    h('span', { className: 'day-status', role: 'img', ariaLabel: label }, status === 'rest' && date >= today ? '' : symbol),
  );
}

function item(icon: string, title: string, dot: Node | null, ...details: (Node | false)[]): Node {
  const symbol = h('span', { className: 'icon' }, icon);
  symbol.ariaHidden = 'true';
  return h('div', { className: 'item' }, h('div', { className: 'item-title' }, symbol, h('strong', {}, title), dot), ...details);
}

function trainingItem({ store, library }: Session, t: PlannedTraining, dot: Node | null): Node {
  const { icon, label } = categoryInfo(t.category);
  const names = exerciseNames(store.document, library, t.category, t.slot);
  const detail =
    t.quality ? qualityText(t.quality)
    : t.category === 'thuisvideo' ? videoTitle(store.document, library, t.slot)
    : t.label;
  return item(icon, label, dot,
    names.length ? exerciseChips(names) : !!detail && detail !== label && h('small', {}, detail),
    t.shownOn !== t.slot.day && h('small', {}, `Verplaatst vanaf ${DAY_NAMES[t.slot.day]!.toLowerCase()}`),
  );
}

const qualityText = ({ title, target, correction }: QualityWorkout) =>
  target ? `${title} @ ${formatPaceRange(target)} (${correction.count ? 'schematempo + evaluaties' : 'voorlopig schematempo'})` : title;

const extraItem = (x: ExtraTraining, dot: Node | null) =>
  item(x.category ? categoryInfo(x.category).icon : '🏅', x.name, dot, !!x.note && h('small', {}, x.note), h('small', {}, `Extra training${x.completed ? ' · ✓ afgerond' : ''}`));

function exerciseChips(names: string[]): Node {
  const visible = names.slice(0, names.length > 4 ? 3 : 4);
  const rest = names.length - visible.length;
  return h('div', { className: 'chips' },
    ...visible.map((name) => h('span', { className: 'chip', title: name }, name)),
    rest > 0 && h('span', { title: names.slice(visible.length).join(', ') }, `+${rest} oefeningen`));
}

function healthDot(session: Session, { date }: DayView): Node {
  const done = !!getHealthcheck(session.store.document, date);
  const label = done ? 'Healthcheck afgerond' : 'Healthcheck nog open';
  return h('button', { type: 'button', className: `health-dot${done ? ' done' : ''}`, title: label, ariaLabel: `${label}, ${formatDate(date)}`, onclick: () => openHealthcheck(session, date, formatDate(date)) });
}
