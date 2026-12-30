import { errorText } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import { allFeedback, getCurrentWeek, getProfile, getRunKm, getWeek, storedWeek, type RunVolume } from '../data/read';
import { categoryInfo } from '../domain/categories';
import { reviewGoal, type GoalCheck } from '../domain/goal';
import { LEVEL_PER_WEEK, easyRange, formatPaceRange, qualityWorkout, raceTime, trainingLevel, type QualityWorkout } from '../domain/pace';
import { formatTime, parseTime } from '../domain/time';
import { formatDate } from './format';
import type { Feedback, Profile } from '../domain/types';
import { correctionChart, paceLineChart } from './pace-chart';
import { openGenerate } from './plan';
import { openProfile } from './profile';
import { distanceName, minutes, progressChart, testCard } from './test-runs';

/** Mijn koers: hoe sta ik ervoor, welk tempo loop ik en past mijn schema bij mijn doel. Alleen bij een tijdsdoel. */
export function courseScreen(session: Session, today: string): Node {
  const doc = session.store.document, profile = getProfile(doc)!, week = getCurrentWeek(doc, today);
  const review = planReview(session, profile, week), { current, used, goal } = trainingLevel(profile, week);
  const feedback = allFeedback(doc), km = distanceName(profile.distanceKm);
  const planned = getWeek(doc, week, today).flatMap((day) => day.trainings).flatMap((t) => (t.quality?.target ? [t.quality] : []));
  const left = Math.ceil((goal - used) / LEVEL_PER_WEEK);
  const jump = (label: string, id: string) => h('button', { type: 'button', onclick: () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }, label);
  // Zolang het schema geen rekening houdt met de eigen omvang, gaat vernieuwen voor alles.
  const oldPlan = Array.from({ length: profile.weeks }, (_, i) => storedWeek(doc, i + 1)).slice(week - 1).flat(2).some((label) => / @ /.test(label));

  return h('div', {},
    h('section', { className: 'card goal' }, h('h2', {}, '🧭 Mijn koers'),
      h('nav', { className: 'jump', ariaLabel: 'Op deze pagina' }, jump('Testloop', 'koers-testloop'), jump('Tempo', 'koers-tempo'), jump('Schema', 'koers-schema')),
      h('div', { className: 'tiles' }, tile(minutes(raceTime(used, profile.distanceKm)), `${km} nu, geschat`), !!review.level && tile(minutes(review.level.end), profile.raceDate ? `verwacht op ${formatDate(profile.raceDate)}` : 'verwacht aan het eind'), tile(minutes(parseTime(profile.targetTime)), 'je doel')),
      current === null ? checkBox(review.checks.find((c) => c.about === 'level')!)
        : h('p', {}, outlook(profile, week, left, raceTime(used, profile.distanceKm), review.level!.end)),
      current !== null && left > profile.weeks - week && !profile.raceDate && h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, '🏁 Wedstrijddatum invullen'),
      progressChart(profile, week),
      oldPlan && h('div', { className: 'check is-warn' }, h('strong', {}, '! Je schema is nog van de oude soort'), h('p', {}, 'Het houdt geen rekening met jouw omvang en tempo. Vernieuw je schema vanaf deze week; je voortgang blijft bewaard.'),
        h('button', { type: 'button', onclick: () => openGenerate(session) }, 'Schema vernieuwen'))),
    testCard(session, profile, week, today),
    h('section', { className: 'card goal', id: 'koers-tempo' }, h('h2', {}, '📈 Mijn tempo'),
      h('p', { className: 'muted' }, `Je tempo in week ${week}. Hoe korter het snelle deel, hoe sneller. Na elke beoordeling schuift de lijn mee.`),
      paceLineChart(profile, week, feedback, planned),
      h('p', {}, `Rustige duurlopen: ${formatPaceRange(easyRange(used))}, langzamer mag altijd.`),
      h('h3', {}, 'Wat je beoordelingen doen'), h('p', { className: 'muted' }, 'Seconden per kilometer ten opzichte van het schema. Omhoog is sneller.'),
      correctionChart(feedback, 'interval'), correctionChart(feedback, 'tempo'),
      paceSteps(profile, week, feedback, planned)),
    planCard(session, profile, week, today),
  );
}

/** Hoe ver is het doel nog, en haal je het binnen dit schema? Eén verwachting, in gewone woorden. */
export function outlook(profile: Profile, week: number, left: number, now: number, end: number): string {
  const goal = parseTime(profile.targetTime), gap = (seconds: number) => (seconds >= 60 ? minutes(seconds) : `${Math.round(seconds)} seconden`);
  if (left <= 0) return 'Op basis van je gegevens kun je je doel nu al lopen. Misschien mag het wat scherper.';
  const start = `Voor ${profile.targetTime} moet er nog ${gap(now - goal)} af.`, short = end - goal;
  if (profile.raceDate) {
    const day = formatDate(profile.raceDate);
    if (short < 1) return `${start} Bij de vooruitgang die de app verwacht, ben je op ${day} klaar voor je doel.`;
    return `${start} Bij de vooruitgang die de app verwacht, loop je op ${day} ongeveer ${minutes(end)}. ${short / goal < 0.01 ? `Dat is nog ${gap(short)} boven je doel. Op een goede dag is dat haalbaar.` : `Dat is nog ${gap(short)} boven je doel. Een tussendoel is verstandig, tenzij een testloop laat zien dat het sneller gaat.`}`;
  }
  const weeks = `ongeveer ${left} ${left === 1 ? 'week' : 'weken'}`, rest = profile.weeks - week;
  return left <= rest ? `${start} Bij de vooruitgang die de app verwacht, duurt dat nog ${weeks}. Dat past binnen je schema.`
    : `${start} Bij de vooruitgang die de app verwacht, duurt dat nog ${weeks}, terwijl je schema over ${rest} ${rest === 1 ? 'week' : 'weken'} stopt. Is je wedstrijd later? Vul de datum in, dan loopt je schema door tot die dag.`;
}

/** Voor wie wil uitlopen of fitter worden: alleen de controle van het schema. */
export function planCheckScreen(session: Session, today: string): Node {
  const doc = session.store.document, profile = getProfile(doc)!, week = getCurrentWeek(doc, today);
  return h('div', {}, planCard(session, profile, week, today));
}

const planReview = ({ store }: Session, profile: Profile, week: number, runs: (RunVolume | null)[] = []) =>
  reviewGoal(profile, Array.from({ length: profile.weeks }, (_, i) => storedWeek(store.document, i + 1)), week, runs.map((x) => x?.km ?? null));

const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));
const checkBox = (c: GoalCheck) => h('div', { className: `check is-${c.state}` }, h('strong', {}, `${c.state === 'good' ? '✓' : '!'} ${c.title}`), h('p', {}, c.text));

/** Past het schema bij het doel, en hoeveel kilometer is dat per week? */
function planCard(session: Session, profile: Profile, week: number, today: string): Node {
  const { garmin } = session;
  const draw = (note?: string) => drawPlanCard(session, profile, week, getRunKm(session.store.document, today, garmin?.runKm ?? undefined), note);
  if (!garmin || garmin.runKm) return draw();
  // Eerst tekenen met wat er is, daarna aanvullen met de afstanden van gekoppelde lopen.
  const card = draw('⌚ Kilometers uit Garmin laden…');
  if (!navigator.onLine) return draw('Zonder internet tellen gekoppelde Garmin-lopen niet mee.');
  garmin.service.linkedRuns().then((runs) => { garmin.runKm = runs; card.replaceWith(draw()); }, (error) => card.replaceWith(draw(errorText(error))));
  return card;
}

function drawPlanCard(session: Session, profile: Profile, week: number, runs: (RunVolume | null)[], note?: string): HTMLElement {
  const { checks, weekKm } = planReview(session, profile, week, runs), runKm = runs.map((x) => x?.km ?? null);
  const max = Math.max(...weekKm, ...runKm.map((x) => x ?? 0), 1), planned = weekKm.some(Boolean);
  const fill = (className: string, value: number) => {
    const bar = h('span', { className });
    bar.style.width = `${(value / max) * 100}%`;
    return bar;
  };
  // Een lopende week zonder kilometers is nog geen week van 0 km.
  const past = weekKm.map((_, i) => i + 1 < week || !!runKm[i]);
  return h('section', { className: 'card goal', id: 'koers-schema' }, h('h2', {}, '🗓️ Past mijn schema bij mijn doel?'),
    ...checks.filter((c) => c.about !== 'level').map(checkBox),
    planned && h('h3', {}, 'Kilometers per week'),
    planned && h('p', { className: 'week-legend' }, h('span', { className: 'key-run' }), 'Gelopen', h('span', { className: 'key-plan' }), 'Gepland'),
    ...(planned ? weekKm : []).map((value, i) => {
      const run = runKm[i] ?? null, plan = Math.round(value);
      return h('div', { className: `week-km${i + 1 === week ? ' current' : ''}` }, h('span', {}, `Week ${i + 1}`),
        h('span', { className: 'zone-bar' }, fill('week-fill', value), !!run && fill('week-run', run)),
        h('span', { className: 'zone-value' }, past[i] ? `${run === null ? '–' : `${runs[i]!.estimated ? '± ' : ''}${Math.round(run)}`} / ${plan} km` : `${plan} km`));
    }),
    planned && h('p', { className: 'muted' }, `Gepland is een schatting, inclusief in- en uitlopen. Gelopen is de afstand bij je trainingen${session.garmin ? ', of anders die van je gekoppelde Garmin-loop' : ''}.`,
      runs.some((x) => x?.estimated) && ' Bij ± is een loop afgerond zonder afstand; daar telt de geplande afstand.',
      past.some((x, i) => x && (runKm[i] ?? null) === null) && ' Bij een streepje is er niets bijgehouden; die week telt niet mee.'),
    !!note && h('p', { className: 'muted', role: 'status' }, note),
    h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, 'Profiel en trainingsdagen aanpassen'),
    h('small', {}, 'Dit zijn vuistregels, geen voorspelling. Slaap, gezondheid en ervaring tellen net zo goed mee.'));
}

/** De berekening, stap voor stap met de eigen getallen. */
function paceSteps(profile: Profile, week: number, feedback: Feedback[], thisWeek: QualityWorkout[]): Node {
  const { current, goal, used } = trainingLevel(profile, week);
  const pace = (seconds: number) => `${formatTime(seconds)}/km`;
  const step = (title: string, ...text: string[]) => h('li', {}, h('strong', {}, title), ...text.map((x) => h('p', {}, x)));
  const time = (level: number) => formatTime(raceTime(level, profile.distanceKm)), distance = `${profile.distanceKm.toLocaleString('nl-NL')} km`;
  const today = (['interval', 'tempoloop'] as const).map((category) => ({ label: categoryInfo(category).label, type: category === 'interval' ? 'interval' : 'tempo' } as const))
    .map(({ label, type }) => { const work = thisWeek.find((w) => w.type === type); return { label, work: work ?? qualityWorkout(profile, week, type, feedback), planned: !!work }; });

  return h('details', {}, h('summary', {}, 'Zo ontstaan je tempo’s, stap voor stap'), h('p', { className: 'muted' }, `Berekend voor week ${week}, met jouw eigen gegevens.`),
    h('ol', { className: 'steps' },
      step('Je niveau bij de start', current === null ? 'Je hebt geen 10 km-tijd ingevuld. Daarom rekent de app met je doel. Dat is vaak te snel.' : `Je 10 km in ${profile.pr10k} wordt omgerekend naar een conditiescore (VDOT) van ${current.toFixed(1)}. Dat gebeurt met de formules van Daniels en Gilbert, die veel hardloopschema’s gebruiken.`),
      step('Je doel', `${distance} in ${profile.targetTime} vraagt een score van ${goal.toFixed(1)}, ofwel ${pace(parseTime(profile.targetTime) / profile.distanceKm)}.`),
      step(`Waar je in week ${week} op traint`, current === null ? `Score ${used.toFixed(1)}.` : `Score ${used.toFixed(1)}, gelijk aan ${distance} in ${time(used)}. Je begint op je huidige niveau. Daarna rekent het schema met hoogstens ${LEVEL_PER_WEEK.toLocaleString('nl-NL')} punt groei per week, tot je bij je doel bent. Dat is een vuistregel. Een testloop past je niveau aan op wat je echt kunt. Zo train je niet boven je kunnen.`),
      step('Schematempo', 'Hoe langer één snel deel duurt, hoe rustiger het tempo. De inspanning volgt de zones van Daniels: herhalingen tot 2 minuten rond 105 tot 110% van je maximale zuurstofopname, 3 tot 5 minuten rond 100%, en een tempoloop rond 85 tot 88%. Dit geldt ook voor trainingen die je zelf toevoegt.', ...today.filter((x) => x.work.schema).map(({ label, work, planned }) => `${label} deze week: ${work.title} op ${formatPaceRange(work.schema!)}${planned ? '' : ' (staat niet in jouw week)'}.`)),
      step('Rustige duurlopen', `Rustig is ongeveer 60 tot 67% van je maximale zuurstofopname. Bij jouw score is dat ${formatPaceRange(easyRange(used))}. Dit is een verwachting: je hartslag en of je nog kunt praten gaan voor.`),
      step('Hoeveel je loopt', `Het schema vertrekt vanaf je huidige ${profile.currentKm} km per week en je langste loop van ${profile.longestKm} km. De omvang groeit in gewone weken hoogstens 6%, met af en toe een rustigere week. In de laatste twee weken loop je ongeveer de helft minder, op hetzelfde tempo.`, 'Interval en tempo zijn samen een klein deel van je week. Grenzen staan in minuten, omdat een uur lopen voor iedereen ongeveer even zwaar is en 10 km niet.'),
      step('Richttempo: dit loop je', 'Je eigen beoordelingen passen het schematempo aan. De laatste vijf trainingen van dezelfde soort tellen mee.', ...today.filter((x) => x.work.target).map(({ label, work: { target, correction } }) => {
        const { seconds, count } = correction;
        return `${label}: ${formatPaceRange(target!)}. ${!count ? 'Nog geen beoordelingen, dus gelijk aan het schematempo.' : seconds ? `${Math.abs(seconds)} ${Math.abs(seconds) === 1 ? 'seconde' : 'seconden'} per km ${seconds > 0 ? 'rustiger' : 'sneller'} door je ${count === 1 ? 'laatste beoordeling' : `laatste ${count} beoordelingen`}.` : `Geen aanpassing na ${count === 1 ? 'je beoordeling' : `je laatste ${count} beoordelingen`}.`}`;
      }))),
    h('strong', {}, 'Precieze regels voor beoordelingen'), h('ul', {}, ...['De laatste vijf beoordelingen van dezelfde soort tellen mee.', '"Prima te doen": 1 seconde per km sneller per keer. Vanaf vier keer 5 seconden.', '"Hakken over de sloot": het tempo was goed, geen verandering.', '"Niet gehaald": één keer 2 seconden rustiger, twee keer 5 seconden, drie keer of vaker 10 seconden.', 'Bij twee keer of vaker "Niet gehaald" telt sneller worden even niet mee.'].map((x) => h('li', {}, x))));
}
