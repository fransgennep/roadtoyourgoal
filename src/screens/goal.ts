import { h } from '../app/dom';
import type { Session } from '../app/session';
import { allFeedback, getCurrentWeek, getProfile, storedWeek } from '../data/read';
import { categoryInfo } from '../domain/categories';
import { reviewGoal } from '../domain/goal';
import { LEVEL_SHARE, formatPaceRange, qualityWorkout, raceTime, trainingLevel } from '../domain/pace';
import { formatTime, parseTime } from '../domain/time';
import type { Profile } from '../domain/types';
import { openProfile } from './profile';

/** Past het schema bij het doel, en waar komen de tempo's vandaan? */
export function goalScreen(session: Session, today: string, back: () => void): Node {
  const doc = session.store.document, profile = getProfile(doc)!;
  const review = reviewGoal(profile, Array.from({ length: profile.weeks }, (_, i) => storedWeek(doc, i + 1)));
  const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));
  const max = Math.max(...review.weekKm, 1), week = getCurrentWeek(doc, today);

  return h('div', {},
    h('button', { type: 'button', className: 'back', onclick: back }, '‹ Terug naar mijn week'),
    h('section', { className: 'card goal' }, h('h2', {}, '🎯 Op weg naar je doel'),
      !!review.level && h('div', { className: 'tiles' }, tile(formatTime(review.level.now), 'nu, geschat'), tile(formatTime(review.level.end), 'waar het schema op rekent'), tile(formatTime(review.level.goal), 'je doel')),
      ...review.checks.map((c) => h('div', { className: `check is-${c.state}` }, h('strong', {}, `${c.state === 'good' ? '✓' : '!'} ${c.title}`), h('p', {}, c.text))),
      h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, 'Profiel en trainingsdagen aanpassen'),
      h('small', {}, 'Dit zijn vuistregels, geen voorspelling. Slaap, gezondheid en ervaring tellen net zo goed mee.')),
    profile.goalType === 'time' ? paceCard(session, profile, week) : h('section', { className: 'card goal' }, h('h2', {}, '⏱️ Tempo'), h('p', {}, 'Je hebt geen tijdsdoel, dus er zijn geen richttempo’s. Je loopt je trainingen op gevoel.')),
    review.weekKm.some(Boolean) && h('section', { className: 'card goal' }, h('h2', {}, '📈 Kilometers per week'), h('p', { className: 'muted' }, 'Geschat, inclusief in- en uitlopen.'),
      ...review.weekKm.map((value, i) => {
        const bar = h('span', { className: 'week-fill' });
        bar.style.width = `${(value / max) * 100}%`;
        return h('div', { className: `week-km${i + 1 === week ? ' current' : ''}` }, h('span', {}, `Week ${i + 1}`), h('span', { className: 'zone-bar' }, bar), h('span', { className: 'zone-value' }, `${Math.round(value)} km`));
      })),
  );
}

/** De berekening, stap voor stap met de eigen getallen. */
function paceCard({ store }: Session, profile: Profile, week: number): Node {
  const { current, goal, used } = trainingLevel(profile, week);
  const pace = (seconds: number) => `${formatTime(seconds)}/km`;
  const step = (title: string, ...text: string[]) => h('li', {}, h('strong', {}, title), ...text.map((x) => h('p', {}, x)));
  const time = (level: number) => formatTime(raceTime(level, profile.distanceKm)), distance = `${profile.distanceKm.toLocaleString('nl-NL')} km`;
  const feedback = allFeedback(store.document);
  const today = (['interval', 'tempoloop'] as const).map((category) => ({ label: categoryInfo(category).label, work: qualityWorkout(profile, week, category === 'interval' ? 'interval' : 'tempo', feedback), planned: profile.schedule.includes(category) }));

  return h('section', { className: 'card goal' }, h('h2', {}, '⏱️ Zo ontstaan je tempo’s'), h('p', { className: 'muted' }, `Berekend voor week ${week}, met jouw eigen gegevens.`),
    h('ol', { className: 'steps' },
      step('Je niveau nu', current === null ? 'Je hebt geen 10 km-tijd ingevuld. Daarom rekent de app met je doel. Dat is vaak te snel.' : `Je 10 km in ${profile.pr10k} wordt omgerekend naar een conditiescore (VDOT) van ${current.toFixed(1)}. Dat gebeurt met de formules van Daniels en Gilbert, die veel hardloopschema’s gebruiken.`),
      step('Je doel', `${distance} in ${profile.targetTime} vraagt een score van ${goal.toFixed(1)}, ofwel ${pace(parseTime(profile.targetTime) / profile.distanceKm)}.`),
      step(`Waar je in week ${week} op traint`, current === null ? `Score ${used.toFixed(1)}.` : `Score ${used.toFixed(1)}, gelijk aan ${distance} in ${time(used)}. Je begint op je huidige niveau en schuift elke week iets op. Aan het eind heb je ${Math.round(LEVEL_SHARE * 100)}% van het verschil met je doel overbrugd. Zo train je niet boven je kunnen.`),
      step('Schematempo', 'Per soort training geldt een deel van je maximale inspanning. Korte intervallen zijn sneller dan lange, en een tempoloop is rustiger dan intervallen.', ...today.filter((x) => x.work.schema).map(({ label, work, planned }) => `${label} deze week: ${work.title} op ${formatPaceRange(work.schema!)}${planned ? '' : ' (staat niet in jouw week)'}.`)),
      step('Richttempo: dit loop je', 'Je eigen beoordelingen passen het schematempo aan. De laatste vijf trainingen van dezelfde soort tellen mee.', ...today.filter((x) => x.work.target).map(({ label, work: { target, correction } }) => {
        const { seconds, count } = correction;
        return `${label}: ${formatPaceRange(target!)}. ${!count ? 'Nog geen beoordelingen, dus gelijk aan het schematempo.' : seconds ? `${Math.abs(seconds)} seconden ${seconds > 0 ? 'rustiger' : 'sneller'} door je laatste ${count} beoordelingen.` : `Geen aanpassing na ${count === 1 ? 'je beoordeling' : `je laatste ${count} beoordelingen`}.`}`;
      }))),
    h('details', {}, h('summary', {}, 'Precieze regels voor beoordelingen'), h('ul', {}, ...['2 keer "Niet gehaald" in de laatste vijf: 5 seconden per km rustiger.', '3 keer of vaker: 10 seconden rustiger.', '3 keer "Prima te doen": 3 seconden sneller.', '4 of 5 keer: 5 seconden sneller.', 'Eén mindere dag verandert niets.'].map((x) => h('li', {}, x)))));
}
