import { openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import type { Session } from '../app/session';
import type { UserDocument } from '../data/document';
import { getKcal, hasKcalLog, syncKcal } from '../data/kcal';
import { getProfile, getTally, getWeekStreak } from '../data/read';
import { DEFAULT_WEIGHT } from '../domain/kcal';
import { levelName, standingFor } from '../domain/rewards';
import { kcalText } from './format';
import { openProfile } from './profile';
import { groupDetail, kcalBar } from './rewards';

export const kcalGained = (before: UserDocument, after: UserDocument) => getKcal(after).total - getKcal(before).total;

/** Na het afronden: wat leverde het op? `name` is de training, `note` een extra mededeling. */
export function showGain({ store }: Session, before: UserDocument, name: string, today: string, note = '') {
  const doc = store.document, { total } = getKcal(doc), gained = kcalGained(before, doc);
  if (gained <= 0) return toast(['Training afgerond.', note].filter(Boolean).join(' '));
  const now = standingFor(total), old = standingFor(total - gained), isNew = now.number > old.number || now.stars > old.stars;
  const fullWeek = getTally(doc).completedWeeks > getTally(before).completedWeeks, streak = getWeekStreak(doc, today);
  const close = (then?: () => void) => () => { dialog.close(); then?.(); };
  const dialog = openDialog('Goed gedaan!', h('div', { className: 'gain' },
    h('div', {}, h('p', { className: 'gain-kcal' }, `+${kcalText(gained)} kcal`), h('p', { className: 'muted' }, name)),
    isNew && h('div', { className: 'start-level' }, h('span', {}, now.level.icon), h('div', {}, h('strong', {}, levelName(now)), h('p', {}, 'Je hebt een nieuw level bereikt'))),
    h('div', { className: 'gain-progress' },
      h('p', {}, h('strong', {}, `${now.level.icon} ${levelName(now)}`), h('strong', {}, `${now.next.icon} ${now.next.name}`)),
      kcalBar(now, isNew ? 0 : old.share),
      h('p', { className: 'muted' }, h('span', {}, 'Totaal ', h('strong', {}, `${kcalText(total)} kcal`)), h('span', {}, `nog ${kcalText(now.next.kcal - total)} kcal`))),
    fullWeek && h('div', { className: 'check' }, h('strong', {}, '✓ Week volgens plan afgerond'), streak > 1 && h('p', {}, `Dat zijn er nu ${streak} op rij.`)),
    !!note && h('p', { className: 'suggestion' }, note),
    h('button', { type: 'button', onclick: close() }, 'Klaar'),
    h('button', { type: 'button', className: 'plain', onclick: close(() => { location.hash = 'prestaties'; }) }, 'Bekijk de ladder')));
}

/** Eenmalig, bij de overstap van XP: eerdere trainingen tellen mee. Daarna houdt dit het logboek alleen bij. */
export function startKcal(session: Session) {
  const { store } = session, isFirst = !hasKcalLog(store.document);
  store.update(syncKcal);
  const { total, groups, estimated } = getKcal(store.document);
  if (!isFirst || !total) return;
  const standing = standingFor(total), weight = getProfile(store.document)?.weightKg;
  const close = (then: () => void) => () => { dialog.close(); then(); };
  const dialog = openDialog('Van XP naar kcal', h('div', { className: 'gain' },
    h('p', { className: 'muted' }, 'Je eerdere trainingen zijn omgerekend. Je begint dus niet op nul.'),
    h('div', { className: 'start-level' }, h('span', {}, standing.level.icon), h('div', {}, h('strong', {}, `${kcalText(total)} kcal`), h('p', {}, `Je start op level ${standing.number}, ${levelName(standing)}`))),
    h('div', { className: 'start-groups' }, ...groups.map((g) => h('p', {}, h('span', {}, h('strong', {}, g.name), ' ', h('small', {}, groupDetail(g))), h('strong', {}, `${kcalText(g.kcal)} kcal`)))),
    h('p', { className: 'muted' }, `${weight ? '' : `Gerekend met ${DEFAULT_WEIGHT} kg, omdat je geen gewicht hebt ingevuld. `}${estimated ? `Bij ${estimated} ${estimated === 1 ? 'training' : 'trainingen'} zonder afstand is de geplande afstand gebruikt.` : ''}`),
    h('button', { type: 'button', onclick: close(() => { location.hash = 'prestaties'; }) }, 'Bekijk mijn ladder'),
    !weight && h('button', { type: 'button', className: 'plain', onclick: close(() => openProfile(session)) }, 'Gewicht invullen')));
}
