import { h } from '../app/dom';
import type { Session } from '../app/session';
import { getKcal, getWeekProgress, type KcalGroup } from '../data/kcal';
import { getCurrentWeek, getProfile, getTally, hasPlan, getWeekStreak } from '../data/read';
import { DEFAULT_WEIGHT } from '../domain/kcal';
import { LEVELS, STAR_KCAL, levelName, standingFor, type Standing } from '../domain/rewards';
import { kcalText, kmText } from './format';
import { openProfile } from './profile';
import { weekBars, withRunKm } from './week-bars';

/** Voortgang naar het volgende level. `before` laat zien wat er net bij kwam. */
export function kcalBar(now: Standing, before = now.share): Node {
  const part = (share: number, className = '') => {
    const span = h('span', { className });
    span.style.width = `${share * 100}%`;
    return span;
  };
  return h('div', { className: 'kcal-bar', role: 'progressbar', ariaLabel: `Voortgang naar ${now.next.name}`, ariaValueNow: String(Math.round(now.share * 100)) },
    part(before), now.share > before && part(now.share - before, 'is-new'));
}

export const groupDetail = ({ km, count }: KcalGroup) => (km === null ? `${count} ${count === 1 ? 'training' : 'trainingen'}` : kmText(km));

/** Blijft staan als het scherm opnieuw tekent. */
let shown: 'km' | 'kcal' = 'km';

/** Hoeveel van het schema is gedaan, in kilometers en in kcal: eerst het totaal, daaronder per week. */
function progressCard(session: Session, today: string): Node | false {
  const doc = session.store.document;
  if (!hasPlan(doc)) return false;
  const { plannedKm, walkedKm, walkedEstimated, plannedKcal, kcal } = getWeekProgress(doc, today), week = getCurrentWeek(doc, today);
  const sum = (values: (number | null)[]) => values.reduce<number>((total, x) => total + (x ?? 0), 0);
  const whole = (x: number) => String(Math.round(x));
  return withRunKm(session, today, (runs, note) => {
    const km = runs.map((x, i) => (x || walkedKm[i] ? (x?.km ?? 0) + walkedKm[i]! : null)), estimated = runs.map((x, i) => !!x?.estimated || walkedEstimated[i]!), hasKm = sum(plannedKm) > 0 || sum(km) > 0;
    const bars = h('div', { className: 'progress-bars' });
    const show = (kind: 'km' | 'kcal') => {
      const isKm = kind === 'km';
      for (const button of choice.children) button.setAttribute('aria-pressed', String((button as HTMLButtonElement).value === kind));
      bars.classList.toggle('is-kcal', !isKm);
      bars.replaceChildren(
        ...(isKm ? weekBars({ week, planned: plannedKm, done: km, estimated, unit: 'km', text: whole, doneLabel: 'Gedaan' })
          : weekBars({ week, planned: plannedKcal, done: kcal, unit: 'kcal', text: kcalText, doneLabel: 'Verbrand' })),
        h('p', { className: 'muted' }, isKm ? 'Alle kilometers die je hardloopt en wandelt, ook bij extra trainingen. Fietsen telt alleen mee bij kcal.' : 'Alle trainingen samen, ook extra trainingen.',
          isKm && estimated.some(Boolean) && ' Bij ± heb je geen afstand ingevuld; daar telt de geplande afstand.'),
        ...(isKm && note ? [h('p', { className: 'muted', role: 'status' }, note)] : []));
    };
    const option = (kind: 'km' | 'kcal', done: string, planned: string) =>
      h('button', { type: 'button', className: 'tile', value: kind, onclick: () => { shown = kind; show(kind); } }, h('strong', {}, done), h('small', {}, planned));
    const choice = h('div', { className: 'tiles progress-choice' },
      hasKm && option('km', `${whole(sum(km))} km`, `van ${whole(sum(plannedKm))} km gepland`),
      option('kcal', `${kcalText(sum(kcal))} kcal`, `van ${kcalText(sum(plannedKcal))} kcal gepland`));
    show(hasKm ? shown : 'kcal');
    return h('section', { className: 'card goal', id: 'prestaties-gepland' }, h('h2', {}, 'Gepland en gedaan'), hasKm && h('p', { className: 'muted' }, 'Je hele huidige schema. Tik op kilometers of kcal voor het verloop per week.'), choice, bars);
  });
}

export function rewardsScreen(session: Session, today: string): Node {
  const doc = session.store.document, { total, groups } = getKcal(doc), standing = standingFor(total);
  const { done, total: planned, completedWeeks } = getTally(doc), streak = getWeekStreak(doc, today), weight = getProfile(doc)?.weightKg;
  const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));

  return h('div', {},
    h('section', { className: 'card level-card' },
      h('div', { className: 'level-icon' }, standing.level.icon),
      h('div', {}, h('span', { className: 'eyebrow' }, `Level ${standing.number}`), h('h2', {}, levelName(standing))),
      h('p', { className: 'kcal-total' }, h('strong', {}, kcalText(total)), ' kcal verbrand'),
      kcalBar(standing),
      h('p', { className: 'muted' }, 'Nog ', h('strong', {}, `${kcalText(standing.next.kcal - total)} kcal`), ` tot ${standing.next.icon} ${standing.next.name}`)),
    h('section', { className: 'card streak' },
      h('h2', {}, streak ? `${streak} ${streak === 1 ? 'week' : 'weken op rij'} volgens plan` : 'Maak je week vol'),
      h('p', { className: 'muted' }, streak ? 'Rustdagen horen daarbij.' : 'Doe alles uit je schema. Rustdagen horen daarbij.'),
      h('div', { className: 'tiles' }, tile(`${done}`, `van ${planned} trainingen`), tile(`${completedWeeks}`, completedWeeks === 1 ? 'volle week' : 'volle weken'))),
    progressCard(session, today),
    !!groups.length && h('section', { className: 'card kcal-groups' }, h('h2', {}, 'Waar komt het vandaan?'),
      ...groups.map((g) => {
        const fill = h('span', {});
        fill.style.width = `${total ? (g.kcal / total) * 100 : 0}%`;
        return h('div', {}, h('p', {}, h('span', {}, h('strong', {}, g.name), ' ', h('small', {}, groupDetail(g))), h('strong', {}, `${kcalText(g.kcal)} kcal`)), h('div', { className: 'kcal-share' }, fill));
      })),
    h('section', { className: 'card' }, h('h2', {}, 'De ladder'),
      h('ol', { className: 'levels' }, ...LEVELS.map((l, i) => h('li', { className: i + 1 === standing.number ? 'current' : i + 1 < standing.number ? 'reached' : '' },
        h('span', {}, l.icon), h('div', {}, h('strong', {}, l.name), h('small', {}, l.food)), h('small', {}, i + 1 < standing.number ? '✓ Behaald' : i + 1 === standing.number ? 'Jouw level' : `${kcalText(l.kcal)} kcal`)))),
      h('p', { className: 'muted levels-note' }, `Na Goal Master loopt de ladder door: elke ${kcalText(STAR_KCAL)} kcal een ster erbij.`)),
    h('details', { className: 'card' }, h('summary', {}, 'Hoe wordt dit berekend?'),
      h('p', {}, `Het is een schatting met ${weight ? `jouw gewicht (${weight.toLocaleString('nl-NL')} kg)` : `${DEFAULT_WEIGHT} kg, omdat je geen gewicht hebt ingevuld`}. Hardlopen kost ongeveer 1 kcal per kilo per kilometer, wandelen 0,7 en fietsen 0,3. Kracht, sprongen en video’s krijgen een vast bedrag.`),
      h('p', {}, 'Extra trainingen tellen mee. Een eigen activiteit, zoals padel, niet: de app weet niet hoe lang of zwaar die was.'),
      h('p', {}, 'Pas je later je gewicht aan, dan geldt dat alleen voor nieuwe trainingen.'),
      h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, weight ? 'Gewicht aanpassen' : 'Gewicht invullen')));
}
