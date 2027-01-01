import { isDate, weekOf } from './calendar';
import { MAX_WEIGHT, MIN_WEIGHT, isWeight } from './kcal';
import { toCategory, type Category } from './categories';
import type { GoalType, Profile } from './types';
import { RACE_PROGRAMS, isRaceDistance } from './workouts';

const number = (value: unknown, fallback: number) => {
  const n = Number(value);
  return value !== '' && value != null && Number.isFinite(n) && n >= 0 ? n : fallback;
};

/** Maakt van opgeslagen gegevens een volledig profiel, of `null` als er nog geen bruikbaar profiel is. */
export function readProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const goalType = p.goalType === 'distance' ? 'finish' : p.goalType;
  if (!isDate(p.startDate) || !['fitness', 'finish', 'time'].includes(goalType as string)) return null;
  const days = Array.isArray(p.schedule) ? p.schedule : [];
  const schedule = Array.from({ length: 7 }, (_, d): Category => {
    const day = days[d];
    return toCategory(Array.isArray(day) ? day[0] : day) ?? 'rust';
  });
  return {
    raceTitle: String(p.raceTitle || 'RoadToYourGoal'),
    pr10k: String(p.pr10k ?? ''),
    startDate: p.startDate,
    goalType: goalType as GoalType,
    distanceKm: number(p.distanceKm, 10) || 10,
    targetTime: String(p.targetTime ?? ''),
    terrain: p.terrain === 'trail' ? 'trail' : 'road',
    weeks: Math.max(1, Math.min(104, Math.round(number(p.weeks, 12)) || 12)),
    raceDate: goalType !== 'fitness' && isDate(p.raceDate) ? p.raceDate : '',
    currentKm: number(p.currentKm, 0),
    longestKm: number(p.longestKm, 0),
    weightKg: isWeight(p.weightKg) ? p.weightKg : null,
    schedule,
  };
}

export const MIN_WEEKS = 6, MAX_WEEKS = 30;

/** Het aantal weken dat bij een profiel hoort: tot en met de wedstrijdweek, het vaste programma, of wat de gebruiker koos. */
export function weeksFor(p: Pick<Profile, 'goalType' | 'startDate' | 'raceDate' | 'distanceKm' | 'weeks'>): number {
  if (p.goalType !== 'fitness' && p.raceDate && isDate(p.startDate)) return weekOf(p.startDate, p.raceDate);
  return p.goalType === 'time' && isRaceDistance(p.distanceKm) ? RACE_PROGRAMS[p.distanceKm].weeks : p.weeks;
}

const RUNNING: Category[] = ['duurloop', 'interval', 'tempoloop'];
export const hasRunning = (p: Profile) => p.goalType !== 'fitness' || p.schedule.some((c) => RUNNING.includes(c));

/** Geeft een melding voor de gebruiker, of `null` als het profiel klopt. */
export function validateProfile(p: Profile, required: readonly Category[] = []): string | null {
  if (!isDate(p.startDate)) return 'Kies een startdatum.';
  if (p.weightKg != null && !isWeight(p.weightKg)) return `Vul een gewicht in van ${MIN_WEIGHT} tot ${MAX_WEIGHT} kg, of laat het leeg.`;
  if (p.goalType !== 'fitness' && p.raceDate) {
    if (!isDate(p.raceDate)) return 'Kies een geldige wedstrijddatum.';
    const weeks = weeksFor(p);
    if (weeks < MIN_WEEKS) return `Tussen je startdatum en je wedstrijd zitten te weinig weken om goed op te bouwen (minstens ${MIN_WEEKS}). Kies een latere wedstrijd of een kleiner doel.`;
    if (weeks > MAX_WEEKS) return `Je wedstrijd is meer dan ${MAX_WEEKS} weken na je startdatum. Leg eerst een basis met "Fitter worden" en begin later aan dit doel.`;
  }
  if (p.weeks < MIN_WEEKS || p.weeks > MAX_WEEKS) return `Kies een schema van ${MIN_WEEKS} tot ${MAX_WEEKS} weken.`;
  if (p.goalType !== 'fitness' && !(p.distanceKm > 0)) return 'Kies een geldige doelafstand.';
  if (hasRunning(p) && !/^\d{1,2}:[0-5]\d$/.test(p.pr10k)) return 'Vul een recente of geschatte 10 km-tijd in (mm:ss).';
  if (p.goalType === 'time') {
    if (!isRaceDistance(p.distanceKm)) return 'Kies 5 km, 10 km, 21,1 km of 42,2 km.';
    const program = RACE_PROGRAMS[p.distanceKm];
    if (!program.targetTimes.includes(p.targetTime)) return 'Kies een doeltijd uit de lijst.';
    if (!p.raceDate && p.weeks !== program.weeks) return `Dit doel hoort zonder wedstrijddatum bij een schema van ${program.weeks} weken.`;
  }
  if (p.raceDate && p.weeks !== weeksFor(p)) return 'Het aantal weken past niet bij je wedstrijddatum.';
  const missing = required.filter((c) => c !== 'rust' && !p.schedule.includes(c));
  return missing.length ? `Verplichte trainingen ontbreken: ${missing.join(', ')}` : null;
}
