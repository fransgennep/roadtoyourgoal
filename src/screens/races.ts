import { openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import { distanceInput, field, options, simpleForm } from '../app/form';
import type { Session } from '../app/session';
import { removeRace, saveGoalResult, saveRace } from '../data/actions';
import type { UserDocument } from '../data/document';
import { getCurrentWeek, getRaces, getWeek, type DayView } from '../data/read';
import { DAY_NAMES, weekday } from '../domain/calendar';
import { categoryInfo } from '../domain/categories';
import { RACE_KINDS, countdown, gapText, raceDetail, type CalendarRace, type RaceKind } from '../domain/race';
import { formatDate } from './format';
import { openProfile } from './profile';

const openScreen = () => { location.hash = 'wedstrijden'; };
const nextOf = (doc: UserDocument, today: string) => getRaces(doc).find((r) => r.date >= today);

/** Eén regel voor in het menu. */
export function raceSummary(doc: UserDocument, today: string): string {
  const next = nextOf(doc, today);
  return next ? `${next.name} ${countdown(next.date, today)}` : 'Zet je wedstrijden in de kalender';
}

/** De wedstrijdkalender: wat komt er, hoeveel tijd zit ertussen en wat heb je al gelopen. */
export function racesScreen(session: Session, today: string): Node {
  const races = getRaces(session.store.document), ahead = races.filter((r) => r.date >= today), past = races.filter((r) => r.date < today).reverse();
  return h('div', {},
    h('section', { className: 'card goal' }, h('h2', {}, '🏁 Mijn wedstrijden'),
      !ahead.length && h('p', { className: 'muted' }, 'Er staat nog niets gepland. Voeg je eerste wedstrijd toe.'),
      !!ahead.length && h('ol', { className: 'races' }, ...ahead.flatMap((r, i) => [
        i > 0 && h('li', { className: 'race-gap' }, gapText(ahead[i - 1]!.date, r.date)),
        h('li', {}, raceRow(session, r, today))])),
      h('button', { type: 'button', onclick: () => openRace(session, today) }, '＋ Wedstrijd toevoegen'),
      ahead.some((r) => !r.goal) && h('small', {}, 'Je schema werkt naar je hoofddoel toe. Met de andere wedstrijden houdt het nog geen rekening.')),
    past.length > 0 && h('section', { className: 'card goal' }, h('h2', {}, 'Gelopen'), h('ol', { className: 'races' }, ...past.map((r) => h('li', {}, raceRow(session, r, today))))));
}

function raceRow(session: Session, race: CalendarRace, today: string): Node {
  const { date, name, note, result, goal } = race, past = date < today, [day, month] = formatDate(date).split(' ');
  const year = date.slice(0, 4) === today.slice(0, 4) ? '' : date.slice(0, 4);
  return h('button', { type: 'button', className: `race${goal ? ' is-goal' : ''}${past ? ' is-past' : ''}`, onclick: () => (goal ? (date <= today ? openGoalResult(session, race) : openProfile(session)) : openRace(session, today, race)) },
    h('time', { dateTime: date }, h('strong', {}, day!), h('span', {}, month!), !!year && h('small', {}, year)),
    h('span', {}, h('strong', {}, name), !!raceDetail(race) && h('small', {}, raceDetail(race)), !!result && h('b', {}, result), !!note && h('small', {}, note),
      past ? !result && h('em', {}, 'Uitslag invullen') : h('em', {}, `${goal ? 'Hoofddoel · ' : ''}${DAY_NAMES[weekday(date)]!.toLowerCase()} · ${countdown(date, today)}`)));
}

/** De uitslag van je hoofddoel, vanaf de dag zelf. */
function openGoalResult(session: Session, race: CalendarRace) {
  const result = h('input', { type: 'text', name: 'result', maxLength: 80, placeholder: 'Bijv. 39:48', value: race.result });
  const form = simpleForm('Opslaan', [h('p', {}, raceDetail(race)), field('Uitslag', result)], () => {
    session.store.update((doc) => saveGoalResult(doc, result.value));
    dialog.close();
    toast('Uitslag opgeslagen.');
  });
  form.append(h('button', { type: 'button', className: 'plain', onclick: () => { dialog.close(); openProfile(session); } }, 'Nieuw doel kiezen'));
  const dialog = openDialog(race.name, form);
}

/** Een wedstrijd toevoegen of aanpassen. De uitslag kan vanaf de dag zelf. */
function openRace(session: Session, today: string, race?: CalendarRace) {
  const { store } = session;
  const name = h('input', { type: 'text', name: 'name', maxLength: 80, placeholder: 'Bijv. Drielandenpunt Trail', value: race?.name ?? '' });
  const date = h('input', { type: 'date', name: 'date', value: race?.date ?? '' });
  const kind = h('select', { name: 'kind' }, ...options(Object.entries(RACE_KINDS), race?.kind));
  const km = distanceInput(race?.km ?? null);
  const climb = h('input', { type: 'text', name: 'climb', inputMode: 'numeric', autocomplete: 'off', placeholder: 'Bijv. 1600', value: race?.climb ? String(race.climb) : '' });
  const note = h('textarea', { name: 'note', rows: 2, value: race?.note ?? '' });
  const result = h('input', { type: 'text', name: 'result', maxLength: 80, placeholder: 'Bijv. 39:48 of 12 rondes', value: race?.result ?? '' });
  const distanceField = field('Afstand in km (optioneel)', km), lapField = h('small', {}, 'Bij een backyard ultra: hoe ver je hoopt te komen. Elke ronde is 6,7 km.');
  const climbField = field('Hoogtemeters (optioneel)', climb), resultField = field('Uitslag (optioneel)', result);
  distanceField.append(lapField);
  const refresh = () => {
    lapField.hidden = kind.value !== 'backyard';
    climbField.hidden = kind.value === 'road' && !climb.value;
    resultField.hidden = !date.value || date.value > today;
  };
  const number = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : null);
  const form = simpleForm('Opslaan', [field('Naam', name), field('Datum', date), field('Soort', kind), distanceField, climbField, resultField, field('Notitie (optioneel)', note)], () => {
    store.update((doc) => saveRace(doc, { date: date.value, name: name.value, kind: kind.value as RaceKind, km: number(km.value), climb: number(climb.value.replace('.', '')), note: note.value, result: result.value }, race?.date));
    dialog.close();
    toast('Wedstrijd opgeslagen.');
  });
  form.oninput = refresh;
  refresh();
  if (race) form.append(h('button', { type: 'button', className: 'plain danger-text', onclick: () => { store.update((doc) => removeRace(doc, race.date)); dialog.close(); toast('Wedstrijd verwijderd.'); } }, 'Verwijderen'));
  const dialog = openDialog(race ? 'Wedstrijd aanpassen' : 'Wedstrijd toevoegen', form);
}

/** Wat er die dag nog in het schema staat, naast de wedstrijd. */
function clash({ trainings }: DayView): string {
  const open = trainings.filter((t) => t.status === 'planned').map((t) => categoryInfo(t.category).label.toLowerCase());
  return open.length ? `In je schema staat die dag ook: ${open.join(' en ')}. Sla die over of verplaats hem.` : '';
}

/** Je hoofddoel staat al als training in het schema; andere wedstrijden niet. */
const raceCard = (race: CalendarRace, title: string, day: DayView) =>
  h('button', { type: 'button', className: 'race-card', onclick: openScreen }, h('span', {}, '🏁'),
    h('span', {}, h('strong', {}, title), h('small', {}, [raceDetail(race), race.result].filter(Boolean).join(' · ')), !!clash(day) && h('em', {}, clash(day))));

export function raceOnDay({ store }: Session, day: DayView): Node | false {
  const race = getRaces(store.document).find((r) => r.date === day.date && !r.goal);
  return !!race && raceCard(race, race.name, day);
}

/** Wedstrijden in de week die je bekijkt, bovenaan. */
export function raceWeek({ store }: Session, week: number, today: string): Node | false {
  const races = getRaces(store.document).filter((r) => !r.goal), days = getWeek(store.document, week, today);
  const cards = days.flatMap((day) => races.filter((r) => r.date === day.date).map((r) => raceCard(r, `${DAY_NAMES[day.day]}: ${r.name}`, day)));
  return cards.length > 0 && h('div', {}, ...cards);
}

/** Aftellen naar de volgende wedstrijd, onder de huidige week. */
export function nextRace({ store }: Session, week: number, today: string): Node | false {
  const doc = store.document, race = nextOf(doc, today);
  // In de wedstrijdweek zelf staat hij al bovenaan of in het schema.
  if (!race || week !== getCurrentWeek(doc, today) || getWeek(doc, week, today).some((d) => d.date === race.date)) return false;
  return h('button', { type: 'button', className: 'race-card', onclick: openScreen }, h('span', {}, '🏁'),
    h('span', {}, h('strong', {}, race.name), h('small', {}, `${formatDate(race.date)} · ${countdown(race.date, today)}`)), h('span', {}, '›'));
}
