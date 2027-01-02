import { parseStructure } from './garmin/blocks';
import { estimate, testDistance, type TestRun } from './test-run';
import { formatTime, parseTime } from './time';
import { weekOf } from './calendar';
import type { Feedback, Profile, QualityType } from './types';
import { paceAt, raceTime, vdot } from './vdot';
import { RACE_PROGRAMS, isRaceDistance, oldGeneralWorkout, programTitle, workoutGuide } from './workouts';

export { raceTime, vdot };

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

/** Zo ver vóór de start van het schema telt een testloop nog mee voor week 1. */
const EARLIEST_WEEK = -5;

/**
 * Je niveau (VDOT) bij de start, bij je doel en waarmee het schema in een bepaalde week rekent. Elke testloop
 * trekt het niveau vanaf die week naar de uitslag toe; hoe zekerder de test, hoe sterker.
 */
export function trainingLevel(profile: Profile, week: number, tests: readonly TestRun[] = profile.tests ?? []) {
  const goal = vdot(profile.distanceKm, parseTime(profile.targetTime));
  const tenK = currentTenK(profile), measured = tenK ? vdot(10, tenK) : NaN;
  let current = measured > 10 ? measured : null;
  let used = current ?? goal, from = 1;
  // Groei voorzichtig naar het doel. Wie al verder is, traint op zijn eigen niveau.
  const grow = (until: number) => {
    if (current !== null) used = Math.max(used, Math.min(goal, used + Math.max(0, until - from) * LEVEL_PER_WEEK));
    from = Math.max(from, until);
  };
  for (const test of [...tests].filter((x) => x.use).sort((a, b) => a.date.localeCompare(b.date))) {
    const at = weekOf(profile.startDate, test.date);
    if (at < EARLIEST_WEEK || Math.max(1, at) > week) continue;
    grow(Math.max(1, at));
    const { level, weight } = estimate(test);
    // Niet voluit gelopen: je kunt minstens dit, dus alleen een betere uitslag zegt iets.
    if (!test.allOut && current !== null && level <= used) continue;
    used = current === null ? level : used + weight * (level - used);
    current ??= level;
  }
  grow(week);
  return { current, goal, used };
}

const isHill = (title: string) => /heuvel/i.test(title);

/** Rustig duurlooptempo: ongeveer 60 tot 72% van je maximale zuurstofopname. */
export function easyPace(level: number) {
  return { fast: paceAt(level, 0.72), slow: paceAt(level, 0.6), middle: paceAt(level, 0.67) };
}

/** Verwacht tempo van een rustige duurloop: de langzame helft, want sneller levert weinig extra op en kost wel herstel. */
export const easyRange = (level: number): PaceRange => ({ fast: Math.round(easyPace(level).middle), slow: Math.round(easyPace(level).slow) });

/** Midden van het tempo volgens het schema, zonder evaluaties. `null` als een tempo hier niets zegt. */
export function expectedPace(profile: Profile, week: number, type: QualityType, title: string): number | null {
  // Heuvelop en bij sprints zegt een tempo per kilometer niets: daar telt de inspanning.
  if (isHill(title) || isSprint(title)) return null;
  const level = trainingLevel(profile, week).used, { distanceKm } = profile;
  // Een testloop loop je zo snel als je over die afstand kunt.
  const testKm = testDistance(title);
  if (testKm) return raceTime(level, testKm) / testKm;
  // Wedstrijdtempo volgt uit het niveau van deze week, zodat niemand boven zijn kunnen traint.
  if (usesRacePace(distanceKm, title)) return raceTime(level, distanceKm) / distanceKm;
  const fixed = workoutGuide(title)?.fraction;
  if (fixed) return paceAt(level, fixed);
  return paceAt(level, type === 'interval' ? intervalFraction(level, title) : tempoFraction(level, title));
}

/** Tempo volgens het schema, zonder evaluaties. Alleen bij een tijdsdoel. */
export function schemaPace(profile: Profile, week: number, type: QualityType, title: string): PaceRange | null {
  const { distanceKm, targetTime } = profile;
  if (profile.goalType !== 'time' || !isRaceDistance(distanceKm)) return null;
  if (!RACE_PROGRAMS[distanceKm].targetTimes.includes(targetTime) || week < 1 || week > profile.weeks) return null;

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
  // Dezelfde lijn voor iemand die het doel nu al kan lopen.
  const goalLevel: Profile = { ...profile, pr10k: '', tests: [] };
  const point = (type: QualityType) => (seconds: number) => {
    const title = `${type === 'interval' ? '4 x ' : ''}${seconds} sec`, schema = expectedPace(profile, week, type, title)!;
    return { type, seconds, schema, own: schema + feedbackCorrection(feedback, type).seconds, goal: expectedPace(goalLevel, week, type, title)! };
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
  if (testDistance(title)) return 'Zo snel als je over deze afstand kunt. Begin beheerst en versnel in de laatste kilometer.';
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
  const planned = profile.goalType === 'time' && isRaceDistance(profile.distanceKm) ? programTitle(profile.distanceKm, type, week, profile.weeks) : undefined;
  const title = chosenTitle ?? planned ?? oldGeneralWorkout(profile, week);
  const schema = schemaPace(profile, week, type, title);
  // Een testloop meet wat je kunt; beoordelingen van trainingen horen daar niet bij.
  const correction = testDistance(title) ? { seconds: 0, count: 0 } : feedbackCorrection(feedback, type);
  const target = schema && { fast: schema.fast + correction.seconds, slow: schema.slow + correction.seconds };
  return { type, title, schema, target, correction };
}
