import { h } from '../app/dom';
import type { Session } from '../app/session';
import { lineIcon, s } from '../app/svg';
import { exercisesFor, videoFor } from '../data/library';
import { getProfile, getWeek, type DayView, type PlannedTraining, type Status } from '../data/read';
import { dayEffort, weekOverview, type WeekItem } from '../data/week-overview';
import { DAY_NAMES } from '../domain/calendar';
import { categoryInfo } from '../domain/categories';
import { exerciseSummary } from '../domain/exercises';
import { easyHeartRate } from '../domain/heart-rate';
import { formatPaceRange } from '../domain/pace';
import { isRaceLabel, shortLabel } from '../domain/plan';
import { workoutShape } from '../domain/workout-shape';
import { formatDate } from './format';
import { nextRace, raceWeek } from './races';
import { drawShape } from './workout-shape';

const STATUS: Record<Status, string> = { done: 'afgerond', missed: 'gemist', skipped: 'overgeslagen', planned: 'gepland', rest: 'rustdag', none: 'nog niet gestart' };
const MARKS: Partial<Record<Status, string>> = { done: 'M5 13l5 5 9-11', missed: 'M7 7l10 10M17 7L7 17', skipped: 'M6 12h12' };
const shortDay = (day: number) => DAY_NAMES[day]!.slice(0, 2).toLowerCase();

/** De donkere kop: welke week je ziet, hoeveel ervan klaar is en de week als route. */
export function weekTop({ store }: Session, week: number, today: string, onWeek: (week: number) => void, onDay: (day: number) => void): Node {
  const profile = getProfile(store.document)!, days = getWeek(store.document, week, today);
  const trainings = days.flatMap((d) => d.trainings), done = trainings.filter((t) => t.status === 'done').length;
  const step = (label: string, path: string, target: number) =>
    h('button', { type: 'button', className: 'icon-button', ariaLabel: label, disabled: target < 1 || target > profile.weeks, onclick: () => onWeek(target) }, lineIcon(path));
  const nav = h('div', { className: 'week-nav' },
    step('Vorige week', 'M15 5l-7 7 7 7', week - 1),
    h('div', {}, h('h2', {}, `Week ${week} van ${profile.weeks}`), h('p', {}, trainings.length ? `${done} van ${trainings.length} trainingen gedaan` : 'Geen trainingen gepland')),
    step('Volgende week', 'M9 5l7 7-7 7', week + 1));
  return h('div', {}, nav, route(days, days.map((d) => dayEffort(profile, week, d)), today, onDay));
}

/** Hoe zwaarder de dag, hoe hoger de heuvel. Wat voorbij is, is groen. */
function route(days: DayView[], efforts: number[], today: string, onDay: (day: number) => void): Node {
  const { next, progress } = weekOverview(days, today);
  const points = efforts.map((x, i): [number, number] => [50 + i * 100, Math.round(134 - x * 104)]);
  const curve = (from: [number, number], to: [number, number]) => { const half = (to[0] - from[0]) / 2; return `C${from[0] + half} ${from[1]} ${to[0] - half} ${to[1]} ${to[0]} ${to[1]}`; };
  const line = (list: [number, number][]) => `M${list[0]!.join(' ')}${list.slice(1).map((p, i) => curve(list[i]!, p)).join('')}`;
  const start: [number, number] = [0, Math.min(134, points[0]![1] + 14)], end: [number, number] = [700, Math.min(134, points[6]![1] + 14)];
  const all = [start, ...points, end], passed = progress === 6 ? all : all.slice(0, progress + 2);
  const hills = s('svg', { viewBox: '0 0 700 150', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  hills.append(s('path', { class: 'hill', d: `${line(all)}V150H0Z` }));
  if (progress < 6) hills.append(s('path', { class: 'path-ahead', d: line(progress < 0 ? all : all.slice(progress + 1)) }));
  if (progress >= 0) hills.append(s('path', { class: 'hill-done', d: `${line(passed)}V150H0Z` }), s('path', { class: 'path-done', d: line(passed) }));
  const buttons = days.map((d, i) => {
    const mark = MARKS[d.status], isNext = next?.day === d, dot = h('i', {}, !!mark && lineIcon(mark));
    dot.style.top = `${points[i]![1]}px`;
    const names = [...d.trainings.map((t) => categoryInfo(t.category).label), ...d.extras.map((x) => x.name)].join(' en ');
    return h('button', {
      type: 'button', className: `route-day is-${d.status}${isNext ? ' is-next' : ''}${d.date === today ? ' is-today' : ''}`,
      ariaLabel: `${DAY_NAMES[i]} ${formatDate(d.date)}${d.date === today ? ', vandaag' : ''}: ${[names, STATUS[d.status]].filter(Boolean).join(', ')}`, onclick: () => onDay(i),
    }, dot, h('span', {}, shortDay(i)));
  });
  return h('div', { className: 'route' }, hills, h('div', { className: 'route-days' }, ...buttons));
}

/** Onder de kop: de eerstvolgende training groot, daarna de rest van de week. */
export function weekScreen(session: Session, week: number, today: string, onDay: (day: number) => void): Node {
  const { next, restToday, upcoming, earlier, complete } = weekOverview(getWeek(session.store.document, week, today), today);
  const list = (items: WeekItem[], isEarlier: boolean) => h('ul', { className: 'week-list' }, ...items.map((x) => h('li', {}, row(session, x, today, isEarlier, onDay))));
  return h('div', {},
    raceWeek(session, week, today),
    !!next && nextTraining(session, next, today, restToday, onDay),
    complete && h('section', { className: 'next' }, h('h2', {}, 'Deze week is klaar'), h('p', { className: 'next-note' }, 'Alle trainingen zijn gedaan. Goed gewerkt!')),
    upcoming.length > 0 && list(upcoming, false),
    earlier.length > 0 && h('h3', { className: 'week-heading' }, earlier.every((x) => itemStatus(x) === 'done') ? 'Gedaan deze week' : 'Eerder deze week'),
    earlier.length > 0 && list(earlier, true),
    nextRace(session, week, today));
}

const itemStatus = ({ training, extra }: WeekItem): Status => (training ? training.status : extra?.completed ? 'done' : 'missed');

function dayText(date: string, day: number, today: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000), text = `${DAY_NAMES[day]!.toLowerCase()} ${formatDate(date)}`;
  return days === 0 ? `Vandaag, ${text}` : days === 1 ? `Morgen, ${text}` : `${text[0]!.toUpperCase()}${text.slice(1)}`;
}

function nextTraining(session: Session, item: WeekItem, today: string, restToday: boolean, onDay: (day: number) => void): Node {
  const { day, training: t, extra } = item;
  const { title, detail, target, moved } = describe(session, item);
  const count = t ? exercisesFor(session.store.document, session.library, t.category, t.slot).length : 0;
  const shape = t ? workoutShape(t, count) : null, isFlat = !shape || shape.kind === 'line';
  return h('section', { className: 'next' },
    restToday && h('p', { className: 'next-note' }, 'Vandaag is een rustdag'),
    h('p', { className: 'next-day' }, dayText(day.date, day.day, today)),
    h('h2', {}, title),
    h('div', { className: `next-main${isFlat ? ' is-flat' : ''}` },
      h('div', {}, h('p', {}, detail, !!target && h('strong', {}, target)), !!(moved || extra) && h('p', { className: 'next-note' }, moved || 'Extra training')),
      !!shape && drawShape(shape)),
    h('button', { type: 'button', onclick: () => onDay(day.day) }, 'Bekijk training'));
}

function row(session: Session, item: WeekItem, today: string, isEarlier: boolean, onDay: (day: number) => void): Node {
  const { day, training, extra } = item, isRest = !training && !extra, status = itemStatus(item);
  const { title, detail, target, moved } = isRest ? { title: 'Rust', detail: '', target: '', moved: '' } : describe(session, item);
  const missed = isEarlier && status !== 'done' ? (status === 'missed' ? 'Gemist' : 'Overgeslagen') : '';
  const text = [detail, target, moved, extra && 'extra training'].filter(Boolean).join(' · ');
  return h('button', { type: 'button', className: `week-row${isRest ? ' is-rest' : ''}${isEarlier ? ' is-earlier' : ''}`, onclick: () => onDay(day.day) },
    h('b', { ariaLabel: DAY_NAMES[day.day]! }, shortDay(day.day)),
    h('span', {}, isRest ? title : h('strong', {}, title), !!missed && h('small', { className: `is-${status}` }, missed), !!text && !missed && h('small', {}, text)),
    isEarlier ? h('span', { className: `state is-${status}`, role: 'img', ariaLabel: STATUS[status] }, lineIcon(MARKS[status]!)) : h('time', { dateTime: day.date }, day.date === today ? 'vandaag' : formatDate(day.date)));
}

/** Titel en omschrijving van een training. `target` is wat je aanhoudt: tempo of hartslag. */
function describe(session: Session, { training: t, extra }: WeekItem): { title: string; detail: string; target: string; moved: string } {
  if (t && isRaceLabel(t.label)) {
    const profile = getProfile(session.store.document)!;
    return { title: 'Wedstrijd', detail: t.label.replace(/^.*?: /, ''), target: profile.goalType === 'time' ? `doel ${profile.targetTime}` : '', moved: '' };
  }
  if (!t) return { title: extra!.name, detail: extra!.note, target: '', moved: '' };
  const title = categoryInfo(t.category).label, detail = trainingDetail(session, t);
  const heart = t.category === 'duurloop' && session.heartRate?.max ? easyHeartRate(session.heartRate.max) : null;
  return {
    title, detail: detail === title ? '' : detail,
    target: t.quality?.target ? formatPaceRange(t.quality.target) : heart ? `hartslag ${heart.low}–${heart.high}` : '',
    moved: t.shownOn !== t.slot.day ? `Verplaatst vanaf ${DAY_NAMES[t.slot.day]!.toLowerCase()}` : '',
  };
}

function trainingDetail({ store, library }: Session, t: PlannedTraining): string {
  if (t.quality) return t.quality.title;
  if (t.category === 'thuisvideo') { const video = videoFor(store.document, library, t.slot); return video?.description || video?.title || ''; }
  const exercises = exercisesFor(store.document, library, t.category, t.slot);
  return exercises.length ? exerciseSummary(exercises) : shortLabel(t.label);
}
