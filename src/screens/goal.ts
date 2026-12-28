import { h } from '../app/dom';
import type { Session } from '../app/session';
import { allFeedback, getCurrentWeek, getProfile, getWeek, hasPlan, storedWeek } from '../data/read';
import { categoryInfo } from '../domain/categories';
import { reviewGoal } from '../domain/goal';
import { LEVEL_PER_WEEK, easyPace, formatPaceRange, qualityWorkout, raceTime, trainingLevel, type QualityWorkout } from '../domain/pace';
import { formatTime, parseTime } from '../domain/time';
import type { Feedback, Profile } from '../domain/types';
import { correctionChart, paceLineChart } from './pace-chart';
import { openGenerate } from './plan';
import { openProfile } from './profile';

/** Past het schema bij het doel, en waar komen de tempo's vandaan? */
export function goalScreen(session: Session, today: string, back: () => void): Node {
  const doc = session.store.document, profile = getProfile(doc)!;
  const review = reviewGoal(profile, Array.from({ length: profile.weeks }, (_, i) => storedWeek(doc, i + 1)), getCurrentWeek(doc, today));
  const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));
  const max = Math.max(...review.weekKm, 1), week = getCurrentWeek(doc, today);

  const oldPlan = profile.goalType === 'time' && hasPlan(doc) && Array.from({ length: profile.weeks }, (_, i) => storedWeek(doc, i + 1)).slice(week - 1).flat(2).some((label) => / @ /.test(label));
  const feedback = allFeedback(doc);
  const planned = getWeek(doc, week, today).flatMap((day) => day.trainings).flatMap((t) => (t.quality?.target ? [t.quality] : []));
  const easy = easyPace(trainingLevel(profile, week).used);
  const lineCard = profile.goalType === 'time' && h('section', { className: 'card goal', id: 'pace-line' }, h('h2', {}, '📈 Mijn tempolijn'),
    h('p', { className: 'muted' }, `Je tempo in week ${week}. Hoe korter het snelle deel, hoe sneller. Na elke beoordeling schuift de lijn mee.`),
    paceLineChart(profile, week, feedback, planned),
    h('p', {}, `Rustige duurlopen: ${formatPaceRange({ fast: Math.round(easy.fast), slow: Math.round(easy.slow) })}.`),
    h('h3', {}, 'Wat je beoordelingen doen'), h('p', { className: 'muted' }, 'Seconden per kilometer ten opzichte van het schema. Omhoog is sneller.'),
    correctionChart(feedback, 'interval'), correctionChart(feedback, 'tempo'));

  return h('div', {},
    h('button', { type: 'button', className: 'back', onclick: back }, '‹ Terug naar mijn week'),
    h('section', { className: 'card goal' }, h('h2', {}, '🎯 Op weg naar je doel'),
      !!review.level && h('div', { className: 'tiles' }, tile(formatTime(review.level.now), 'nu, geschat'), tile(formatTime(review.level.end), 'waar het schema op rekent'), tile(formatTime(review.level.goal), 'je doel')),
      oldPlan && h('div', { className: 'check is-warn' }, h('strong', {}, '! Je schema is nog van de oude soort'), h('p', {}, 'Het houdt geen rekening met jouw omvang en tempo. Vernieuw je schema vanaf deze week; je voortgang blijft bewaard.'),
        h('button', { type: 'button', onclick: () => openGenerate(session) }, 'Schema vernieuwen')),
      ...review.checks.map((c) => h('div', { className: `check is-${c.state}` }, h('strong', {}, `${c.state === 'good' ? '✓' : '!'} ${c.title}`), h('p', {}, c.text))),
      profile.goalType === 'time' && h('button', { type: 'button', className: 'plain', onclick: () => { location.hash = 'tussenstand'; } }, '📍 Mijn tussenstand en testlopen'),
      h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, 'Profiel en trainingsdagen aanpassen'),
      h('small', {}, 'Dit zijn vuistregels, geen voorspelling. Slaap, gezondheid en ervaring tellen net zo goed mee.')),
    !!lineCard && lineCard,
    profile.goalType === 'time' ? paceCard(profile, week, feedback, planned) : h('section', { className: 'card goal' }, h('h2', {}, '⏱️ Tempo'), h('p', {}, 'Je hebt geen tijdsdoel, dus er zijn geen richttempo’s. Je loopt je trainingen op gevoel.')),
    review.weekKm.some(Boolean) && h('section', { className: 'card goal' }, h('h2', {}, '🗓️ Kilometers per week'), h('p', { className: 'muted' }, 'Geschat, inclusief in- en uitlopen.'),
      ...review.weekKm.map((value, i) => {
        const bar = h('span', { className: 'week-fill' });
        bar.style.width = `${(value / max) * 100}%`;
        return h('div', { className: `week-km${i + 1 === week ? ' current' : ''}` }, h('span', {}, `Week ${i + 1}`), h('span', { className: 'zone-bar' }, bar), h('span', { className: 'zone-value' }, `${Math.round(value)} km`));
      })),
  );
}

/** De berekening, stap voor stap met de eigen getallen. */
function paceCard(profile: Profile, week: number, feedback: Feedback[], thisWeek: QualityWorkout[]): Node {
  const { current, goal, used } = trainingLevel(profile, week);
  const pace = (seconds: number) => `${formatTime(seconds)}/km`;
  const step = (title: string, ...text: string[]) => h('li', {}, h('strong', {}, title), ...text.map((x) => h('p', {}, x)));
  const time = (level: number) => formatTime(raceTime(level, profile.distanceKm)), distance = `${profile.distanceKm.toLocaleString('nl-NL')} km`;
  const today = (['interval', 'tempoloop'] as const).map((category) => ({ label: categoryInfo(category).label, type: category === 'interval' ? 'interval' : 'tempo' } as const))
    .map(({ label, type }) => { const work = thisWeek.find((w) => w.type === type); return { label, work: work ?? qualityWorkout(profile, week, type, feedback), planned: !!work }; });

  return h('section', { className: 'card goal' }, h('h2', {}, '⏱️ Zo ontstaan je tempo’s'), h('p', { className: 'muted' }, `Berekend voor week ${week}, met jouw eigen gegevens.`),
    h('ol', { className: 'steps' },
      step('Je niveau bij de start', current === null ? 'Je hebt geen 10 km-tijd ingevuld. Daarom rekent de app met je doel. Dat is vaak te snel.' : `Je 10 km in ${profile.pr10k} wordt omgerekend naar een conditiescore (VDOT) van ${current.toFixed(1)}. Dat gebeurt met de formules van Daniels en Gilbert, die veel hardloopschema’s gebruiken.`),
      step('Je doel', `${distance} in ${profile.targetTime} vraagt een score van ${goal.toFixed(1)}, ofwel ${pace(parseTime(profile.targetTime) / profile.distanceKm)}.`),
      step(`Waar je in week ${week} op traint`, current === null ? `Score ${used.toFixed(1)}.` : `Score ${used.toFixed(1)}, gelijk aan ${distance} in ${time(used)}. Je begint op je huidige niveau. Daarna rekent het schema met hoogstens ${LEVEL_PER_WEEK.toLocaleString('nl-NL')} punt groei per week, tot je bij je doel bent. Dat is een vuistregel. Een testloop past je niveau aan op wat je echt kunt. Zo train je niet boven je kunnen.`),
      step('Schematempo', 'Hoe langer één snel deel duurt, hoe rustiger het tempo. De inspanning volgt de zones van Daniels: herhalingen tot 2 minuten rond 105 tot 110% van je maximale zuurstofopname, 3 tot 5 minuten rond 100%, en een tempoloop rond 85 tot 88%. Dit geldt ook voor trainingen die je zelf toevoegt.', ...today.filter((x) => x.work.schema).map(({ label, work, planned }) => `${label} deze week: ${work.title} op ${formatPaceRange(work.schema!)}${planned ? '' : ' (staat niet in jouw week)'}.`)),
      step('Hoeveel je loopt', `Het schema vertrekt vanaf je huidige ${profile.currentKm} km per week en je langste loop van ${profile.longestKm} km. De omvang groeit in gewone weken hoogstens 6%, met af en toe een rustigere week. In de laatste twee weken loop je ongeveer de helft minder, op hetzelfde tempo.`, 'Interval en tempo zijn samen een klein deel van je week. Grenzen staan in minuten, omdat een uur lopen voor iedereen ongeveer even zwaar is en 10 km niet.'),
      step('Richttempo: dit loop je', 'Je eigen beoordelingen passen het schematempo aan. De laatste vijf trainingen van dezelfde soort tellen mee.', ...today.filter((x) => x.work.target).map(({ label, work: { target, correction } }) => {
        const { seconds, count } = correction;
        return `${label}: ${formatPaceRange(target!)}. ${!count ? 'Nog geen beoordelingen, dus gelijk aan het schematempo.' : seconds ? `${Math.abs(seconds)} ${Math.abs(seconds) === 1 ? 'seconde' : 'seconden'} per km ${seconds > 0 ? 'rustiger' : 'sneller'} door je ${count === 1 ? 'laatste beoordeling' : `laatste ${count} beoordelingen`}.` : `Geen aanpassing na ${count === 1 ? 'je beoordeling' : `je laatste ${count} beoordelingen`}.`}`;
      }))),
    h('details', {}, h('summary', {}, 'Precieze regels voor beoordelingen'), h('ul', {}, ...['De laatste vijf beoordelingen van dezelfde soort tellen mee.', '"Prima te doen": 1 seconde per km sneller per keer. Vanaf vier keer 5 seconden.', '"Hakken over de sloot": het tempo was goed, geen verandering.', '"Niet gehaald": één keer 2 seconden rustiger, twee keer 5 seconden, drie keer of vaker 10 seconden.', 'Bij twee keer of vaker "Niet gehaald" telt sneller worden even niet mee.'].map((x) => h('li', {}, x)))));
}
