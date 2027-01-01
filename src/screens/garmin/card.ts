import { errorText } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Session } from '../../app/session';
import type { GarminActivity } from '../../data/garmin';
import { reviewEasy, reviewQuality, type Review, type Verdict } from '../../domain/garmin/review';
import { timeInZones, type Split } from '../../domain/garmin/series';
import { zonesFromMax } from '../../domain/heart-rate';
import { formatTime } from '../../domain/time';
import { getProfile, type PlannedTraining } from '../../data/read';
import { isRaceLabel } from '../../domain/plan';
import { easyRange, trainingLevel, type PaceRange } from '../../domain/pace';
import { RATINGS } from '../ratings';
import { activityCharts } from './charts';
import { routeMap } from './map';
import { maxHeartRateNotice } from './max-heart-rate';
import { openPicker } from './picker';

const VERDICTS: Record<Verdict, string> = { good: '🟢', mixed: '🟠', bad: '🔴', unknown: '⚪' };
const ZONE_NAMES = ['Herstel', 'Rustig', 'Stevig', 'Drempel', 'Maximaal'];

/** Een geplande of extra training waar de activiteit bij hoort. */
export type ReviewedTraining = Pick<PlannedTraining, 'slot' | 'category' | 'label' | 'quality'>;

/** Het tempo dat ook bij de duurloop zelf staat. */
function expectedEasy(session: Session, t: ReviewedTraining): PaceRange | null {
  const profile = getProfile(session.store.document);
  return profile?.goalType === 'time' && t.category === 'duurloop' ? easyRange(trainingLevel(profile, t.slot.week).used) : null;
}

/** Beoordeling van de gekoppelde activiteit, passend bij wat er gepland stond. */
export function reviewFor(session: Session, activity: GarminActivity, t: ReviewedTraining | null): Review | null {
  const maxHr = session.heartRate?.max ?? null, { samples, laps, km, seconds } = activity;
  if (t?.quality && !samples.length) return null;
  if (t?.quality) return reviewQuality({ type: t.quality.type, title: t.quality.title, target: t.quality.target, samples, laps, maxHr });
  // Een wedstrijd is geen rustige duurloop: daar valt niets aan te beoordelen.
  if (t && (t.category !== 'duurloop' || isRaceLabel(t.label))) return null;
  const planned = t?.label.match(/^(\d+(?:[.,]\d+)?) km/)?.[1];
  return reviewEasy({ plannedKm: planned ? Number(planned.replace(',', '.')) : null, km, pace: km > 0 && seconds > 0 ? seconds / km : null, expected: t ? expectedEasy(session, t) : null, samples, maxHr });
}

/** Garmin bij een dag. De kaart blijft bestaan als het scherm opnieuw tekent, zodat er niets verspringt. */
export function garminCard(session: Session, date: string, t: ReviewedTraining | null, onChange: () => void): Node {
  const garmin = session.garmin!;
  const key = [date, t?.category, t?.label, t?.quality?.target?.fast, t && expectedEasy(session, t)?.fast, session.heartRate?.max].join('|');
  const existing = garmin.cards.get(key);
  if (existing) return existing;
  const card = h('section', { className: 'card garmin' });
  garmin.cards.set(key, card);

  const pick = () => openPicker(garmin.service, date, t?.category ?? null, (activity) => {
    garmin.activities.set(date, activity);
    garmin.cards.clear();
    garmin.runKm = null;
    onChange();
  });
  const show = (activity: GarminActivity | null) => card.replaceChildren(...(activity ? filled(session, activity, t, pick) : [
    h('div', { className: 'garmin-empty' }, h('div', {}, h('h3', {}, '⌚ Garmin'), h('p', { className: 'muted' }, 'Koppel je activiteit voor je route, hartslagzones en een beoordeling.')), h('button', { type: 'button', onclick: pick }, 'Activiteit kiezen')),
  ]));

  const known = garmin.activities.get(date);
  if (known !== undefined) show(known);
  else {
    card.append(h('p', { className: 'muted', role: 'status' }, '⌚ Garmin-gegevens laden…'));
    (navigator.onLine ? garmin.service.linked(date) : Promise.reject(new Error('Voor Garmin heb je internet nodig.'))).then((activity) => {
      garmin.activities.set(date, activity);
      show(activity);
    }, (error) => {
      garmin.cards.delete(key);
      card.replaceChildren(h('h3', {}, '⌚ Garmin'), h('p', { role: 'alert' }, errorText(error)), h('button', { type: 'button', className: 'plain', onclick: onChange }, 'Opnieuw proberen'));
    });
  }
  return card;
}

function filled(session: Session, activity: GarminActivity, t: ReviewedTraining | null, pick: () => void): Node[] {
  const { name, km, seconds, hr, maxHr, samples } = activity;
  const review = reviewFor(session, activity, t);
  const tile = (value: string, label: string) => h('div', { className: 'tile' }, h('strong', {}, value), h('small', {}, label));
  const map = routeMap(samples);
  return [
    h('div', { className: 'garmin-head' }, h('div', {}, h('small', {}, '⌚ Garmin'), h('h3', {}, name)), h('button', { type: 'button', className: 'plain small', onclick: pick }, 'Wijzigen')),
    ...(map ? [map] : []),
    h('div', { className: 'tiles' },
      tile(km.toLocaleString('nl-NL', { maximumFractionDigits: 2 }), 'km'), tile(duration(seconds), 'tijd'), tile(km > 0 ? formatTime(seconds / km) : '–', 'min/km'),
      tile(hr ? String(Math.round(hr)) : '–', maxHr ? `bpm · max ${Math.round(maxHr)}` : 'bpm')),
    ...maxHeartRateNotice(session, activity),
    ...(review ? [reviewSection(review)] : []),
    ...(review && review.blocks.length > 1 ? [blockTable(review)] : []),
    ...(samples.length ? [] : [h('p', { className: 'muted' }, 'Garmin gaf voor deze activiteit geen meetpunten. Daarom zie je hier geen grafieken en beoordeling per deel.')]),
    ...(samples.length ? [activityCharts(samples, review?.blocks ?? [], review?.target ?? null)] : []),
    ...zoneSection(session, activity),
    ...splitSection(activity.laps),
  ];
}

const duration = (seconds: number) => (seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${formatTime(seconds % 3600).padStart(5, '0')}` : formatTime(seconds));

function reviewSection(r: Review): Node {
  return h('section', { className: `review is-${r.verdict}` },
    h('h4', {}, `${VERDICTS[r.verdict]} ${r.title}`),
    h('ul', {}, ...r.findings.map((x) => h('li', {}, x))),
    h('div', { className: 'advice' }, h('strong', {}, '💡 Volgende keer'), ...r.advice.map((x) => h('p', {}, x))),
    !!r.rating && h('small', {}, `Voorstel voor je beoordeling: ${RATINGS[r.rating]}. Jouw gevoel telt.`));
}

function blockTable({ blocks, target }: Review): Node {
  const state = (pace: number) => (!target ? '' : pace < target.fast - 3 ? '▲ te snel' : pace > target.slow + 3 ? '▼ te langzaam' : '✓ goed');
  const cell = (text: string) => h('td', {}, text);
  return h('section', {}, h('h4', {}, 'Snelle delen'),
    h('table', {},
      h('thead', {}, h('tr', {}, ...['#', 'Afstand', 'Tempo', 'Piek', target ? 'Doel' : ''].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...blocks.map((b, i) => h('tr', {}, cell(String(i + 1)), cell(b.metres >= 1000 ? `${(b.metres / 1000).toFixed(2).replace('.', ',')} km` : `${Math.round(b.metres / 10) * 10} m`), cell(formatTime(b.pace)), cell(b.peakHr ? String(Math.round(b.peakHr)) : '–'), cell(state(b.pace)))))));
}

function zoneSection(session: Session, { samples, zones }: GarminActivity): Node[] {
  const maxHr = session.heartRate?.max;
  const bounds = zones ?? (maxHr ? zonesFromMax(maxHr) : null);
  if (!bounds) return samples.some((s) => s.hr) ? [h('p', { className: 'muted' }, 'Vul je maximale hartslag in bij je profiel om je hartslagzones te zien.')] : [];
  const times = timeInZones(samples, bounds);
  if (!times) return [];
  return [h('section', {}, h('h4', {}, 'Hartslagzones'),
    ...times.map((z, i) => {
      const bar = h('span', { className: `zone-fill zone-${i + 1}` });
      bar.style.width = `${z.share * 100}%`;
      return h('div', { className: 'zone' }, h('span', {}, h('b', {}, `Z${i + 1}`), ` ${ZONE_NAMES[i]}`, h('small', {}, `${z.low}${i === times.length - 1 ? '+' : `–${times[i + 1]!.low - 1}`} bpm`)), h('span', { className: 'zone-bar' }, bar), h('span', { className: 'zone-value' }, duration(z.seconds), h('small', {}, `${Math.round(z.share * 100)}%`)));
    }),
    h('small', {}, zones ? 'Zones uit je Garmin-account, over de hele training.' : `Zones op basis van je maximale hartslag (${maxHr}), over de hele training.`))];
}

function splitSection(splits: Split[]): Node[] {
  if (splits.length < 2) return [];
  return [h('details', {}, h('summary', {}, `Alle splits (${splits.length})`),
    h('table', {}, h('thead', {}, h('tr', {}, ...['#', 'Afstand', 'Tijd', 'Tempo', 'Hartslag'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...splits.map((x, i) => h('tr', {}, ...[String(i + 1), `${(x.distance / 1000).toFixed(2).replace('.', ',')} km`, formatTime(x.seconds), formatTime((x.seconds * 1000) / x.distance), x.hr ? String(Math.round(x.hr)) : '–'].map((v) => h('td', {}, v)))))))];
}
