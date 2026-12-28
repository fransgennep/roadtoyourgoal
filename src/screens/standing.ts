import { openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import { field, options, simpleForm } from '../app/form';
import type { Session } from '../app/session';
import { onWidth, s } from '../app/svg';
import { finishTraining, planTest, removeTest, saveTest } from '../data/actions';
import { getCurrentWeek, getProfile, getWeek, testSlot, type PlannedTraining } from '../data/read';
import { weekOf } from '../domain/calendar';
import { testKm, testWeeks } from '../domain/load';
import { LEVEL_PER_WEEK, raceTime, trainingLevel } from '../domain/pace';
import { TEST_DISTANCES, expectedTestTime, predict, standing, testDistance, type Standing, type TestRun } from '../domain/test-run';
import { formatTime, parseTime } from '../domain/time';
import type { Profile } from '../domain/types';
import { formatDate } from './format';

const STANDING: Record<Standing, [icon: string, title: string]> = {
  ahead: ['🚀', 'Je loopt voor op je schema'], on: ['✅', 'Je ligt op schema'], behind: ['🟠', 'Je loopt achter op je schema'], unclear: ['🤷', 'Hier valt nog niets uit op te maken'],
};
const distanceName = (km: number) => `${km.toLocaleString('nl-NL')} km`;
const placeName = ({ place, incline }: Pick<TestRun, 'place' | 'incline'>) => (place === 'road' ? 'buiten' : `loopband ${incline.toLocaleString('nl-NL')}%`);
const minutes = (seconds: number) => (seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${formatTime(seconds % 3600).padStart(5, '0')}` : formatTime(seconds));

/** Wat het schema op die dag verwachtte, zonder deze en latere testlopen. */
function expectation(profile: Profile, run: Pick<TestRun, 'date' | 'km' | 'place' | 'incline'>) {
  const { used, goal } = trainingLevel(profile, Math.max(1, weekOf(profile.startDate, run.date)), (profile.tests ?? []).filter((x) => x.date < run.date));
  return { schedule: expectedTestTime(used, run), goal: expectedTestTime(goal, run) };
}

function verdict(profile: Profile, run: TestRun) {
  const { schedule, goal } = expectation(profile, run), state = standing(run, schedule), difference = Math.round(schedule - run.seconds);
  const range = predict(run, profile.distanceKm), [icon, title] = STANDING[state];
  return { state, icon, title, schedule, goal, range,
    text: `Verwacht was ongeveer ${formatTime(schedule)}. ${Math.abs(difference) < 2 ? 'Daar zit je precies op.' : `Jij liep ${Math.abs(difference)} seconden ${difference > 0 ? 'sneller' : 'langzamer'}.`}`,
    race: `${run.allOut ? 'Dat past bij' : 'Dat past minstens bij'} ${distanceName(profile.distanceKm)} in ongeveer ${minutes(range.middle)} (${minutes(range.fast)} tot ${minutes(range.slow)}).` };
}

/** Hoe sta ik ervoor: verwachting, testlopen en de volgende test. */
export function standingScreen(session: Session, today: string, back: () => void): Node {
  const { store } = session, doc = store.document, profile = getProfile(doc)!;
  const tests = profile.tests ?? [], week = getCurrentWeek(doc, today), { used, goal } = trainingLevel(profile, week);
  const latest = tests.at(-1), km = testKm(profile), here: { place: TestRun['place']; incline: number } = { place: 'road', incline: 0 };
  const left = Math.ceil((goal - used) / LEVEL_PER_WEEK);
  const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));

  return h('div', {},
    h('button', { type: 'button', className: 'back', onclick: back }, '‹ Terug naar mijn week'),
    h('section', { className: 'card goal' }, h('h2', {}, '📍 Mijn tussenstand'),
      h('div', { className: 'tiles' }, tile(minutes(raceTime(used, profile.distanceKm)), `${distanceName(profile.distanceKm)} nu, geschat`), tile(minutes(parseTime(profile.targetTime)), 'je doel')),
      h('p', {}, left <= 0 ? 'Op basis van je gegevens kun je je doel nu al lopen.' : `Bij rustige vooruitgang ben je ongeveer ${left} ${left === 1 ? 'week' : 'weken'} van je doel. Een testloop laat zien of het sneller gaat.`),
      progressChart(profile, week)),
    h('section', { className: 'card goal' }, h('h2', {}, '⏱️ Testloop'),
      h('p', {}, 'Loop een korte afstand zo snel als je kunt. De app rekent uit wat dat zegt over je doel.'),
      nextTest(session, profile, week, km),
      h('button', { type: 'button', onclick: () => openTest(session, today, { km }) }, '＋ Testloop invoeren'),
      h('h3', {}, 'Welke tijd is goed?'), h('p', { className: 'muted' }, 'Vandaag, buiten op een vlakke weg en voluit gelopen.'),
      h('table', { className: 'targets' }, h('thead', {}, h('tr', {}, ...['Afstand', 'Op schema', 'Klaar voor je doel'].map((x) => h('th', {}, x)))),
        h('tbody', {}, ...TEST_DISTANCES.filter((x) => x <= profile.distanceKm || x === km).map((x) => h('tr', {}, h('td', {}, distanceName(x)), h('td', {}, formatTime(expectedTestTime(used, { km: x, ...here }))), h('td', {}, formatTime(expectedTestTime(goal, { km: x, ...here })))))))),
    !!latest && h('section', { className: 'card goal' }, h('h2', {}, '📋 Mijn testlopen'), ...[...tests].reverse().map((run) => {
      const { state, icon, title, text, race } = verdict(profile, run);
      return h('div', { className: `check${state === 'behind' || state === 'unclear' ? ' is-warn' : ''}` },
        h('strong', {}, `${distanceName(run.km)} in ${formatTime(run.seconds)}`), h('small', {}, `${formatDate(run.date)} · ${placeName(run)}${run.allOut ? '' : ' · niet voluit'}${run.use ? '' : ' · telt niet mee voor je tempo’s'}`),
        h('p', {}, `${icon} ${title}. ${text}`), h('p', {}, race), !!run.note && h('p', { className: 'muted' }, run.note),
        h('button', { type: 'button', className: 'plain', onclick: () => openTest(session, today, { run }) }, 'Aanpassen'));
    })),
    h('details', { className: 'card' }, h('summary', {}, 'Hoe rekent de app dit uit?'), h('ul', {}, ...[
      'Je tijd wordt met de formules van Daniels en Gilbert omgerekend naar een conditiescore. Diezelfde score bepaalt je tempo’s.',
      'Een korte test zegt minder over een lange afstand. Daarom rekent de app 3 km (2%) en 5 km (1%) voorzichtiger door, met een ruimere marge.',
      'Een loopband op 1% kost ongeveer evenveel moeite als buiten. Meer helling is zwaarder en levert dus een betere omgerekende tijd op. Omdat loopbanden vaak afwijken, telt dat verschil voor de helft mee.',
      'Je tempo’s schuiven een deel van het verschil op: 10 km helemaal, 5 km voor driekwart, 3 km voor de helft. Op een loopband telt een test iets minder zwaar.',
      'De marges en percentages zijn vuistregels. Hoe meer je test, hoe betrouwbaarder je tussenstand.'].map((x) => h('li', {}, x)))),
  );
}

/** De geplande testloop, of een voorstel om er een in te plannen. */
function nextTest({ store }: Session, profile: Profile, week: number, km: number): Node {
  const doc = store.document, last = profile.weeks;
  for (let w = week; w <= last; w++) {
    for (const day of getWeek(doc, w, '')) {
      const planned = day.trainings.find((t) => t.status === 'planned' && t.quality && testDistance(t.quality.title));
      if (planned) return h('p', { className: 'suggestion' }, `Je volgende testloop: ${planned.quality!.title.replace(' testloop', '')} in week ${w}, ${formatDate(day.date)}.`);
    }
  }
  const weeks = Array.from({ length: last }, (_, i) => i + 1).filter((w) => w >= week && w <= Math.max(week, last - 2) && testSlot(doc, w));
  if (!weeks.length) return h('p', { className: 'muted' }, 'Er is geen week meer om een testloop in te plannen. Je kunt er altijd zelf een lopen en invoeren.');
  const best = testWeeks(last).find((w) => weeks.includes(w)) ?? weeks[0]!;
  const choice = h('select', { name: 'week' }, ...options(weeks.map((w): [string, string] => [String(w), `Week ${w}${w === week ? ' (deze week)' : ''}${w === best ? ' – aanbevolen' : ''}`]), String(best)));
  const form = simpleForm(`${distanceName(km)} inplannen`, [field('Er staat nog geen testloop in je schema', choice, 'Hij komt op de plek van je interval of tempoloop.')], () => {
    store.update((current) => planTest(current, Number(choice.value), km, new Date().toISOString()));
    toast(`De testloop staat in week ${choice.value}.`);
  });
  return form;
}

interface TestOptions { km?: number; run?: TestRun; date?: string; training?: PlannedTraining }

/** Een testloop invoeren of aanpassen, met direct de uitkomst. Vanuit het schema wordt ook de training afgerond. */
export function openTest(session: Session, today: string, { run: given, km = 5, date = today, training }: TestOptions) {
  const { store } = session, profile = getProfile(store.document)!;
  const run = given ?? profile.tests?.find((x) => training && x.date === date);
  const when = h('input', { type: 'date', name: 'date', max: today, value: run?.date ?? (date > today ? today : date) });
  const distances: number[] = [...new Set([...TEST_DISTANCES, run?.km ?? km])].sort((a, b) => a - b);
  const distance = h('select', { name: 'distance' }, ...options(distances.map((x) => [String(x), distanceName(x)] as const), String(run?.km ?? km)));
  const time = h('input', { type: 'text', name: 'time', inputMode: 'text', autocomplete: 'off', placeholder: 'mm:ss, bijv. 11:40', value: run ? formatTime(run.seconds) : '' });
  const place = h('select', { name: 'place' }, ...options([['road', 'Buiten of op de baan'], ['treadmill', 'Loopband']], run?.place));
  const incline = h('input', { type: 'text', name: 'incline', inputMode: 'decimal', autocomplete: 'off', value: String(run?.incline ?? 1).replace('.', ',') });
  const inclineField = field('Helling (%)', incline);
  const effort = h('select', { name: 'effort' }, ...options([['ja', 'Ja, dit was ongeveer mijn maximum'], ['nee', 'Nee, ik had nog over']], run?.allOut === false ? 'nee' : 'ja'));
  const note = h('textarea', { name: 'note', rows: 2, value: run?.note ?? '' });
  const use = h('input', { type: 'checkbox', name: 'use', checked: run?.use ?? true });
  const outcome = h('div', { className: 'check', role: 'status' });

  const read = (): TestRun => ({
    date: when.value, km: Number(distance.value), seconds: parseTime(time.value), place: place.value as TestRun['place'],
    incline: place.value === 'treadmill' ? Number(incline.value.replace(',', '.')) : 0, allOut: effort.value === 'ja', note: note.value, use: use.checked,
  });
  const show = () => {
    inclineField.hidden = place.value !== 'treadmill';
    const now = read();
    if (!now.date || !Number.isFinite(now.incline)) { outcome.hidden = true; return; }
    outcome.hidden = false;
    const { schedule, goal } = expectation(profile, now), pace = now.seconds / now.km;
    if (!(pace >= 140 && pace <= 900)) {
      outcome.className = 'check';
      outcome.replaceChildren(h('strong', {}, `Op schema: ongeveer ${formatTime(schedule)}`), h('p', {}, `Klaar voor je doel: ongeveer ${formatTime(goal)}. Vul je tijd in om te zien hoe je ervoor staat.`));
      return;
    }
    const { state, icon, title, text, race } = verdict(profile, now);
    outcome.className = `check${state === 'behind' || state === 'unclear' ? ' is-warn' : ''}`;
    outcome.replaceChildren(h('strong', {}, `${icon} ${title}`), h('p', {}, text), h('p', {}, race));
  };

  const form = simpleForm('Testloop opslaan', [
    field('Datum', when), field('Afstand', distance), field('Tijd', time), field('Waar', place), inclineField, field('Heb je voluit gelopen?', effort), outcome,
    h('label', { className: 'choice' }, use, 'Mijn tempo’s hierop aanpassen'), field('Notitie (optioneel)', note),
  ], () => {
    const saved = read(), week = getCurrentWeek(store.document, today), before = raceTime(trainingLevel(profile, week).used, profile.distanceKm);
    store.update((doc) => {
      const next = saveTest(doc, saved, today, run?.date);
      return training && training.status !== 'done' ? finishTraining(next, training.slot, training.category, { km: saved.km }, new Date().toISOString()) : next;
    });
    dialog.close();
    const after = raceTime(trainingLevel(getProfile(store.document)!, week).used, profile.distanceKm), change = Math.round(before - after);
    toast(`Testloop opgeslagen. ${Math.abs(change) < 2 ? 'Je tempo’s blijven gelijk.' : `Je schema rekent nu met ${distanceName(profile.distanceKm)} in ${minutes(after)} (was ${minutes(before)}).`}`);
    if (training) location.hash = 'tussenstand';
  });
  form.oninput = show;
  show();
  if (run) form.append(h('button', { type: 'button', className: 'plain danger-text', onclick: () => { store.update((doc) => removeTest(doc, run.date)); dialog.close(); toast('Testloop verwijderd.'); } }, 'Verwijderen'));
  const dialog = openDialog(run ? 'Testloop aanpassen' : 'Testloop', form);
}

const LEFT = 48, RIGHT = 14, TOP = 12, BOTTOM = 24, HEIGHT = 210;

/** Verwachte eindtijd per week: het schema, met testlopen, en het doel. */
function progressChart(profile: Profile, week: number): Node {
  const weeks = Array.from({ length: profile.weeks }, (_, i) => i + 1), km = profile.distanceKm, goal = parseTime(profile.targetTime);
  const plan = weeks.map((w) => raceTime(trainingLevel(profile, w, []).used, km)), own = weeks.map((w) => raceTime(trainingLevel(profile, w).used, km));
  const dots = (profile.tests ?? []).map((run) => ({ run, week: weekOf(profile.startDate, run.date), ...predict(run, km) })).filter((d) => d.week >= -5 && d.week <= profile.weeks).map((d) => ({ ...d, week: Math.max(1, d.week) }));
  const changed = own.some((v, i) => Math.abs(v - plan[i]!) > 1);
  const values = [...plan, ...own, goal, ...dots.flatMap((d) => [d.fast, d.slow])], step = [15, 30, 60, 120, 300, 600, 900, 1800].find((x) => (Math.max(...values) - Math.min(...values)) / x <= 5) ?? 3600;
  const fast = Math.floor((Math.min(...values) - step * 0.2) / step) * step, slow = Math.ceil((Math.max(...values) + step * 0.1) / step) * step;
  const host = h('div', { className: 'charts' }), start = `Week ${week}: ${minutes(own[week - 1]!)}`, readout = h('p', { className: 'readout' }, start);
  readout.setAttribute('aria-live', 'polite');
  onWidth(host, (width) => {
    const x = (w: number) => LEFT + 6 + ((w - 1) / Math.max(1, weeks.length - 1)) * (width - LEFT - RIGHT - 12), y = (v: number) => TOP + ((v - fast) / (slow - fast)) * (HEIGHT - TOP - BOTTOM);
    const svg = s('svg', { width, height: HEIGHT, class: 'chart', role: 'img', 'aria-label': `Verwachte tijd op ${distanceName(km)} per week. Nu ${minutes(own[week - 1]!)}, doel ${minutes(goal)}.` });
    for (let v = fast; v <= slow; v += step) svg.append(s('line', { x1: LEFT, x2: width - RIGHT, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: LEFT - 6, y: y(v) + 4, class: 'tick', 'text-anchor': 'end' }, minutes(v)));
    for (const w of weeks) if (weeks.length <= 12 || w % 2) svg.append(s('text', { x: x(w), y: HEIGHT - 6, class: 'tick', 'text-anchor': 'middle' }, String(w)));
    const path = (line: number[]) => line.map((v, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    svg.append(s('line', { x1: LEFT, x2: width - RIGHT, y1: y(goal), y2: y(goal), class: 'goal-line' }));
    if (changed) svg.append(s('path', { d: path(plan), class: 'line schema' }));
    svg.append(s('path', { d: path(own), class: 'line own' }), s('circle', { cx: x(week), cy: y(own[week - 1]!), r: 5, class: 'cursor-dot' }));
    for (const d of dots) {
      const hit = s('circle', { cx: x(d.week), cy: y(d.middle), r: 18, class: 'hit' });
      const read = () => { readout.textContent = `${formatDate(d.run.date)}: ${distanceName(d.run.km)} in ${formatTime(d.run.seconds)} ≈ ${minutes(d.middle)}`; };
      hit.addEventListener('pointerenter', read);
      hit.addEventListener('pointerdown', read);
      svg.append(s('line', { x1: x(d.week), x2: x(d.week), y1: y(d.fast), y2: y(d.slow), class: 'spread' }), s('circle', { cx: x(d.week), cy: y(d.middle), r: 6, class: 'planned' }), hit);
    }
    host.replaceChildren(svg as unknown as Node);
  });
  const key = (className: string, text: string) => h('span', {}, h('i', { className }), text);
  return h('div', {}, readout, host, h('p', { className: 'axis-note' }, `Verwachte tijd op ${distanceName(km)}, per week. Hoger is sneller.`),
    h('div', { className: 'chart-legend' }, key('own', 'jouw verwachting'), changed && key('schema', 'zonder testlopen'), key('goal-key', 'je doel'), !!dots.length && key('planned', 'testloop, met marge')));
}
