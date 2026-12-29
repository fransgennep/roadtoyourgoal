import { isDate } from './calendar';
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
    currentKm: number(p.currentKm, 0),
    longestKm: number(p.longestKm, 0),
    schedule,
  };
}

const RUNNING: Category[] = ['duurloop', 'interval', 'tempoloop'];
export const hasRunning = (p: Profile) => p.goalType !== 'fitness' || p.schedule.some((c) => RUNNING.includes(c));

/** Geeft een melding voor de gebruiker, of `null` als het profiel klopt. */
export function validateProfile(p: Profile, required: readonly Category[] = []): string | null {
  if (!isDate(p.startDate)) return 'Kies een startdatum.';
  if (p.weeks < 6 || p.weeks > 30) return 'Kies een schema van 6 tot 30 weken.';
  if (p.goalType !== 'fitness' && !(p.distanceKm > 0)) return 'Kies een geldige doelafstand.';
  if (hasRunning(p) && !/^\d{1,2}:[0-5]\d$/.test(p.pr10k)) return 'Vul een recente of geschatte 10 km-tijd in (mm:ss).';
  if (p.goalType === 'time') {
    if (!isRaceDistance(p.distanceKm)) return 'Kies 5 km, 10 km, 21,1 km of 42,2 km.';
    const program = RACE_PROGRAMS[p.distanceKm];
    if (!program.targetTimes.includes(p.targetTime)) return 'Kies een doeltijd uit de lijst.';
    if (p.weeks !== program.weeks) return `Dit doel hoort bij een schema van ${program.weeks} weken.`;
  }
  const missing = required.filter((c) => c !== 'rust' && !p.schedule.includes(c));
  return missing.length ? `Verplichte trainingen ontbreken: ${missing.join(', ')}` : null;
}
