import { formatTime, parseTime } from './time';
import type { Feedback, Profile, QualityType } from './types';
import { RACE_PROGRAMS, generalWorkout, isRaceDistance, type RaceDistance } from './workouts';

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

function repetitionMetres(title: string): number {
  const match = title.toLowerCase().replace(',', '.').match(/[x×]\s*(\d+(?:\.\d+)?)\s*(km|m)\b/);
  return match ? Number(match[1]) * (match[2] === 'km' ? 1000 : 1) : 0;
}

/** Hoe korter de herhaling, hoe sneller het tempo. */
function intervalIntensity(title: string): number {
  const metres = repetitionMetres(title);
  if (!metres) return 0.985;
  if (metres <= 400) return 1.08;
  if (metres <= 800) return 1.01;
  if (metres <= 1200) return 0.985;
  if (metres <= 2000) return 0.94;
  return 0.9;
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

/** Zoveel van het verschil tussen je huidige niveau en je doel schuift het schema hoogstens op. */
export const LEVEL_SHARE = 0.35;

/** Je niveau (VDOT) nu, bij je doel en waarmee het schema in een bepaalde week rekent. */
export function trainingLevel(profile: Profile, week: number) {
  const goal = vdot(profile.distanceKm, parseTime(profile.targetTime));
  const tenK = currentTenK(profile), measured = tenK ? vdot(10, tenK) : NaN;
  const current = measured > 10 ? measured : null;
  const weeks = isRaceDistance(profile.distanceKm) ? RACE_PROGRAMS[profile.distanceKm].weeks : profile.weeks;
  // Vertrek vanaf het huidige niveau en schuif in de loop van het schema op naar het doel.
  const progress = (week - 1) / Math.max(1, weeks - 1);
  return { current, goal, used: current === null ? goal : current + (goal - current) * progress * LEVEL_SHARE };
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

/** Tempo volgens het schema, zonder evaluaties. Alleen bij een tijdsdoel. */
export function schemaPace(profile: Profile, week: number, type: QualityType, title: string): PaceRange | null {
  const { distanceKm, targetTime } = profile;
  // Heuvelop zegt een tempo per kilometer niets: daar telt de inspanning.
  if (profile.goalType !== 'time' || !isRaceDistance(distanceKm) || isHill(title)) return null;
  const program = RACE_PROGRAMS[distanceKm];
  if (!program.targetTimes.includes(targetTime) || week < 1 || week > program.weeks) return null;

  const goalSeconds = parseTime(targetTime);
  const level = trainingLevel(profile, week).used;

  const taper = week === program.weeks;
  const racePace = goalSeconds / distanceKm;
  let centre: number;
  if (type === 'interval') centre = paceAt(level, taper ? Math.min(0.96, intervalIntensity(title)) : intervalIntensity(title));
  else if (usesRacePace(distanceKm, week)) centre = racePace;
  else centre = paceAt(level, taper ? 0.84 : 0.86);
  return { fast: Math.round(centre - 3), slow: Math.round(centre + 3) };
}

const usesRacePace = (km: RaceDistance, week: number) =>
  (km === 42.2 && week >= 6 && week <= 11) || (km === 21.1 && week >= 9 && week <= 10);

export interface Correction {
  seconds: number;
  count: number;
}

/**
 * Aanpassing in seconden per km op basis van de laatste vijf evaluaties van dezelfde soort.
 * Eén slechte dag verandert het tempo niet.
 */
export function feedbackCorrection(feedback: readonly Feedback[], type: QualityType): Correction {
  const recent = feedback
    .filter((f) => f.runType === type)
    .sort((a, b) => a.savedAt.localeCompare(b.savedAt))
    .slice(-5);
  const count = (rating: string) => recent.filter((f) => f.rating === rating).length;
  const reds = count('red'), greens = count('green');
  const seconds = reds >= 3 ? 10 : reds >= 2 ? 5 : greens >= 4 ? -5 : greens >= 3 ? -3 : 0;
  return { seconds, count: recent.length };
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
