import { parseStructure } from './garmin/blocks';
import { formatTime, parseTime } from './time';
import type { Feedback, Profile, QualityType } from './types';
import { RACE_PROGRAMS, generalWorkout, isRaceDistance } from './workouts';

/* Formules van Daniels & Gilbert: van een wedstrijdtijd naar een trainingstempo. */
const oxygenCost = (metresPerMin: number) => -4.6 + 0.182258 * metresPerMin + 0.000104 * metresPerMin ** 2;
const sustainableFraction = (min: number) =>
  0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min);

export function vdot(distanceKm: number, seconds: number): number {
  const minutes = seconds / 60;
  return oxygenCost((distanceKm * 1000) / minutes) / sustainableFraction(minutes);
}

function paceAt(level: number, fraction: number): number {
  const a = 0.000104, b = 0.182258, c = -4.6 - level * fraction;
  return (60_000 * 2 * a) / (-b + Math.sqrt(b * b - 4 * a * c));
}

/**
 * Inspanning als deel van de maximale zuurstofopname, afhankelijk van hoe lang één snel deel duurt.
 * De ijkpunten volgen de trainingszones van Daniels: herhalingen 105-110%, intervallen van 3 tot 5 minuten
 * 95-100%, drempel 85-88%. Ertussen loopt de lijn vloeiend door. Omdat de duur telt en niet de afstand,
 * krijgt een langzamere loper bij dezelfde afstand vanzelf een passende inspanning.
 */
const INTERVAL_CURVE = [[30, 1.12], [60, 1.1], [90, 1.07], [180, 1.01], [240, 0.985], [300, 0.98], [500, 0.94], [750, 0.9], [1200, 0.88]] as const;
const TEMPO_CURVE = [[720, 0.88], [1200, 0.87], [1800, 0.855], [2700, 0.84], [4500, 0.82]] as const;

function onCurve(curve: readonly (readonly [seconds: number, fraction: number])[], seconds: number): number {
  const next = curve.findIndex(([s]) => s >= seconds);
  if (next === 0) return curve[0]![1];
  if (next < 0) return curve.at(-1)![1];
  const [s0, f0] = curve[next - 1]!, [s1, f1] = curve[next]!;
  return f0 + ((f1 - f0) * Math.log(seconds / s0)) / Math.log(s1 / s0);
}

/** Tot ongeveer 100 meter is het een sprint. Een tempo per kilometer zegt dan niets en GPS is te grof. */
export function isSprint(title: string): boolean {
  const plan = parseStructure(title);
  return !!plan && (plan.metres !== null ? plan.metres <= 100 : plan.seconds! <= 20);
}

/** Verwacht tempo bij een intervaltraining, op basis van de duur per herhaling en het totaal. */
function intervalFraction(level: number, title: string): number {
  const plan = parseStructure(title);
  if (!plan) return 0.985;
  const seconds = plan.seconds ?? (plan.metres! / 1000) * paceAt(level, 1);
  // Veel korte herhalingen houd je minder snel vol dan een paar.
  const total = seconds * plan.repeats;
  const fatigue = seconds < 150 ? Math.min(0.04, Math.max(0, (total - 600) / 600) * 0.02) : 0;
  return onCurve(INTERVAL_CURVE, seconds) - fatigue;
}

function tempoFraction(level: number, title: string): number {
  if (/licht/i.test(title)) return 0.84;
  const plan = parseStructure(title);
  if (!plan) return 0.87;
  return onCurve(TEMPO_CURVE, plan.seconds ?? (plan.metres! / 1000) * paceAt(level, 0.87));
}

export interface PaceRange {
  fast: number;
  slow: number;
}

export const formatPaceRange = ({ fast, slow }: PaceRange) => `${formatTime(fast)}–${formatTime(slow)}/km`;

/** Een ingevulde 10 km-tijd telt alleen mee als hij geloofwaardig is (2:05 tot 20:00 per km). */
function currentTenK(profile: Profile): number {
  const seconds = parseTime(profile.pr10k);
  return seconds >= 1250 && seconds <= 12_000 ? seconds : 0;
}

/** Zoveel groeit het niveau waarmee het schema rekent hoogstens per week: ongeveer één punt per vijf weken. */
export const LEVEL_PER_WEEK = 0.2;

/** Je niveau (VDOT) nu, bij je doel en waarmee het schema in een bepaalde week rekent. */
export function trainingLevel(profile: Profile, week: number) {
  const goal = vdot(profile.distanceKm, parseTime(profile.targetTime));
  const tenK = currentTenK(profile), measured = tenK ? vdot(10, tenK) : NaN;
  const current = measured > 10 ? measured : null;
  // Vertrek vanaf het huidige niveau en groei voorzichtig naar het doel. Wie al verder is, traint op zijn eigen niveau.
  return { current, goal, used: current === null ? goal : Math.max(current, Math.min(goal, current + (week - 1) * LEVEL_PER_WEEK)) };
}

/** De wedstrijdtijd in seconden die bij een niveau hoort. */
export function raceTime(level: number, distanceKm: number): number {
  let low = distanceKm * 120, high = distanceKm * 900;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (vdot(distanceKm, middle) > level) low = middle; else high = middle;
  }
  return high;
}

const isHill = (title: string) => /heuvel/i.test(title);

/** Rustig duurlooptempo: ongeveer 60 tot 72% van je maximale zuurstofopname. */
export function easyPace(level: number) {
  return { fast: paceAt(level, 0.72), slow: paceAt(level, 0.6), middle: paceAt(level, 0.67) };
}

/** Midden van het tempo volgens het schema, zonder evaluaties. `null` als een tempo hier niets zegt. */
export function expectedPace(profile: Profile, week: number, type: QualityType, title: string): number | null {
  // Heuvelop en bij sprints zegt een tempo per kilometer niets: daar telt de inspanning.
  if (isHill(title) || isSprint(title)) return null;
  const level = trainingLevel(profile, week).used, { distanceKm } = profile;
  // Wedstrijdtempo volgt uit het niveau van deze week, zodat niemand boven zijn kunnen traint.
  if (usesRacePace(distanceKm, title)) return raceTime(level, distanceKm) / distanceKm;
  return paceAt(level, type === 'interval' ? intervalFraction(level, title) : tempoFraction(level, title));
}

/** Tempo volgens het schema, zonder evaluaties. Alleen bij een tijdsdoel. */
export function schemaPace(profile: Profile, week: number, type: QualityType, title: string): PaceRange | null {
  const { distanceKm, targetTime } = profile;
  if (profile.goalType !== 'time' || !isRaceDistance(distanceKm)) return null;
  const program = RACE_PROGRAMS[distanceKm];
  if (!program.targetTimes.includes(targetTime) || week < 1 || week > program.weeks) return null;

  const centre = expectedPace(profile, week, type, title);
  return centre === null ? null : { fast: Math.round(centre - 3), slow: Math.round(centre + 3) };
}

const usesRacePace = (km: number, title: string) => (km === 42.2 && /\bM-tempo/.test(title)) || (km === 21.1 && /\bHM-tempo/.test(title));

export interface Correction {
  seconds: number;
  count: number;
}

/**
 * Aanpassing in seconden per km op basis van de laatste vijf evaluaties van dezelfde soort.
 * Eén beoordeling schuift het tempo een klein beetje op, een patroon meer.
 */
export function feedbackCorrection(feedback: readonly Feedback[], type: QualityType): Correction {
  const recent = ordered(feedback, type).slice(-5);
  const count = (rating: string) => recent.filter((f) => f.rating === rating).length;
  const reds = count('red'), greens = count('green');
  const seconds = reds >= 3 ? 10 : reds === 2 ? 5 : FASTER[greens]! + (reds ? 2 : 0);
  return { seconds: seconds || 0, count: recent.length };
}

/** Seconden per km sneller bij 0 tot 5 keer "Prima te doen". */
const FASTER = [0, -1, -2, -3, -5, -5];
const ordered = (feedback: readonly Feedback[], type: QualityType) =>
  feedback.filter((f) => f.runType === type).sort((a, b) => a.savedAt.localeCompare(b.savedAt));

/** Hoe de aanpassing na elke beoordeling veranderde, oudste eerst. */
export const correctionHistory = (feedback: readonly Feedback[], type: QualityType) =>
  ordered(feedback, type).map((f, i, all) => ({ rating: f.rating, savedAt: f.savedAt, seconds: feedbackCorrection(all.slice(0, i + 1), type).seconds }));

/** De persoonlijke tempolijn: het tempo bij een snel deel van zoveel seconden. */
export function paceLine(profile: Profile, week: number, feedback: readonly Feedback[]) {
  const point = (type: QualityType) => (seconds: number) => {
    const schema = expectedPace(profile, week, type, `${type === 'interval' ? '4 x ' : ''}${seconds} sec`)!;
    return { type, seconds, schema, own: schema + feedbackCorrection(feedback, type).seconds };
  };
  return [...[30, 45, 60, 90, 120, 180, 240, 300, 400, 500].map(point('interval')), ...[900, 1200, 1800, 2400, 3000, 3600].map(point('tempo'))];
}

export interface QualityWorkout {
  type: QualityType;
  title: string;
  /** Tempo uit het schema. */
  schema: PaceRange | null;
  /** Schematempo plus de aanpassing uit evaluaties. Dit is het tempo om te volgen. */
  target: PaceRange | null;
  correction: Correction;
}

/** Aanwijzing als er geen richttempo is: bij sprints, heuvels en zonder tijdsdoel. */
export function effortText({ title, type }: Pick<QualityWorkout, 'title' | 'type'>): string {
  if (isSprint(title)) return 'Bijna voluit (9 op 10), met ontspannen schouders. Wandel tussendoor 1 tot 3 minuten, tot je weer helemaal fris bent.';
  if (isHill(title)) return 'Stuur op inspanning: 7 à 8 op 10. Wandel of dribbel rustig terug naar beneden.';
  const seconds = parseStructure(title)?.seconds ?? 0;
  if (type === 'tempo') return 'Comfortabel zwaar: 7 op 10. Je kunt nog korte zinnen zeggen.';
  return seconds && seconds <= 90 ? 'Snel maar beheerst: 8 à 9 op 10.' : 'Stevig: 8 op 10. Loop zo dat je alle herhalingen even snel kunt.';
}

/** De tijd per herhaling, handig op de baan: "1:27–1:29 per 400 m". */
export function repetitionTime({ title, target }: Pick<QualityWorkout, 'title' | 'target'>): string | null {
  const plan = parseStructure(title);
  if (!target || !plan?.metres || plan.repeats < 2) return null;
  const { metres } = plan, time = (pace: number) => formatTime((pace * metres) / 1000);
  return `${time(target.fast)}–${time(target.slow)} per ${metres >= 1000 ? `${(metres / 1000).toLocaleString('nl-NL')} km` : `${metres} m`}`;
}

/** De enige plek waar het tempo van een interval- of tempotraining wordt bepaald. */
export function qualityWorkout(
  profile: Profile, week: number, type: QualityType, feedback: readonly Feedback[], chosenTitle?: string,
): QualityWorkout {
  const program = profile.goalType === 'time' && isRaceDistance(profile.distanceKm) ? RACE_PROGRAMS[profile.distanceKm] : null;
  const title = chosenTitle ?? program?.[type][week - 1] ?? generalWorkout(profile, week);
  const schema = schemaPace(profile, week, type, title);
  const correction = feedbackCorrection(feedback, type);
  const target = schema && { fast: schema.fast + correction.seconds, slow: schema.slow + correction.seconds };
  return { type, title, schema, target, correction };
}
