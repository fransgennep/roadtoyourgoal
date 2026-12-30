import type { Category } from './categories';
import { weekOf, weekday } from './calendar';
import { raceWeek } from './load';
import { seedFrom, seededRandom, shuffled } from './random';
import type { Profile, WeekPlan } from './types';
import { isRaceDistance } from './workouts';

/** Welke wandel- en fietstrainingen de gebruiker in de bibliotheek heeft aanstaan. */
export type ActivityOptions = Record<'wandelen' | 'fietsen', string[]>;

export const ALL_ACTIVITIES: ActivityOptions = {
  wandelen: ['20 min wandelen', '30 min wandelen', '40 min wandelen', '60 min wandelen'],
  fietsen: ['30 min rustig fietsen', '45 min rustig fietsen', '60 min rustig fietsen', '90 min fietsen'],
};

/** Zonder eigen keuze in de bibliotheek doen de drie kortste mee. */
export const DEFAULT_ACTIVITIES: ActivityOptions = {
  wandelen: ALL_ACTIVITIES.wandelen.slice(0, 3),
  fietsen: ALL_ACTIVITIES.fietsen.slice(0, 3),
};

const isRecoveryWeek = (week: number) => week % 4 === 0;

/** Beginners bouwen op met afwisselend hardlopen en wandelen (naar NHS Couch to 5K). */
export const usesRunWalk = (p: Profile) =>
  p.goalType !== 'time' && p.currentKm <= 5 && p.longestKm <= 2 && p.distanceKm >= 3 && p.schedule.includes('duurloop');

/** [herhalingen, minuten hardlopen, minuten wandelen] per week. */
const RUN_WALK = [
  [6, 1, 2], [7, 1, 2], [6, 1.5, 2], [6, 1.5, 2], [5, 2, 2], [5, 3, 2], [4, 4, 2],
  [4, 4, 2], [3, 6, 2], [3, 8, 2], [2, 12, 3], [1, 25, 0], [1, 28, 0], [1, 30, 0],
] as const;

function runWalkLabel(week: number): string {
  const [repeats, run, walk] = RUN_WALK[Math.min(RUN_WALK.length, Math.max(1, week)) - 1]!;
  const minutes = (n: number) => String(n).replace('.', ',');
  const core = walk ? `${repeats} × (${minutes(run)} min rustig hardlopen / ${minutes(walk)} min wandelen)` : `${minutes(run)} min rustig hardlopen`;
  return `Run-walk opbouw: 5 min wandelen + ${core} + 5 min wandelen`;
}

/** Korte versie voor het weekoverzicht: "7 × 1 min hardlopen, 2 min wandelen". Andere omschrijvingen blijven zoals ze zijn. */
export const shortLabel = (label: string) =>
  label.replace(/^Run-walk opbouw: 5 min wandelen \+ (.+) \+ 5 min wandelen$/, (_, core: string) => core.replace(/[()]/g, '').replace('rustig ', '').replace(' / ', ', '));

function enduranceKm(p: Profile, week: number, isLongRun: boolean): number {
  let km: number;
  if (!isLongRun) km = Math.max(3, p.currentKm * (0.16 + week * 0.004));
  else if (p.goalType === 'fitness') km = Math.max(5, (p.longestKm || 5) + week * 0.4);
  else km = Math.max(p.longestKm || 5, p.distanceKm * Math.min(0.68, 0.28 + week * 0.035));
  // Rustig aan in de laatste twee weken voor een afstandsdoel.
  if (p.goalType !== 'fitness' && week > p.weeks - 2) km *= week === p.weeks ? 0.58 : 0.75;
  return Math.round(km * (isRecoveryWeek(week) ? 0.82 : 1) * 2) / 2;
}

/**
 * Label voor interval en tempo zonder tijdsdoel. De precieze training komt bij het tonen uit `qualityWorkout`.
 */
function qualityLabel(week: number, type: 'interval' | 'tempoloop'): string {
  const recovery = isRecoveryWeek(week);
  if (type === 'interval') {
    const n = recovery ? 6 : 8 + Math.min(4, Math.floor(week / 3));
    return `${n} × 2 min stevig / 1 min rustig`;
  }
  const n = recovery ? 3 : 4 + Math.min(2, Math.floor(week / 4));
  return `${n} × 5 min stevig / 2 min rustig`;
}

/** Elke dag een andere wandeling of fietstocht, zonder twee keer dezelfde achter elkaar. */
function variedActivity(options: readonly string[], seedText: string, turn: number): string {
  if (options.length < 2) return options[0] ?? '';
  const random = seededRandom(seedFrom(seedText));
  const first = shuffled(options, random), second = shuffled(options, random);
  if (second[0] === first.at(-1)) {
    const swap = second.findIndex((x) => x !== second[0]);
    [second[0], second[swap]] = [second[swap]!, second[0]!];
  }
  return (turn < first.length ? first[turn] : second[(turn - first.length) % second.length])!;
}

const RACE = 'Wedstrijd: ';
/** Staat er op deze dag een wedstrijd in het schema? */
export const isRaceLabel = (label: string) => label.startsWith(RACE);

/**
 * De trainingssoorten van een week. In de wedstrijdweek komt de wedstrijd op zijn eigen dag, is de dag ervoor rust
 * en komt er in de twee dagen ervoor geen kracht, sprong- of snelle training meer. Na de wedstrijd stopt het schema.
 */
export function weekCategories(p: Profile, week: number): Category[] {
  if (!p.raceDate || week !== weekOf(p.startDate, p.raceDate)) return p.schedule;
  const race = weekday(p.raceDate);
  return p.schedule.map((category, day) =>
    day === race ? 'duurloop' : day > race || day === race - 1 ? 'rust' : day === race - 2 && !['wandelen', 'fietsen', 'duurloop'].includes(category) ? 'rust' : category);
}

export function generateWeek(p: Profile, week: number, generatedAt: string, activities: ActivityOptions = DEFAULT_ACTIVITIES): WeekPlan {
  const startDay = week === 1 ? weekday(p.startDate) : 0;
  // Bij een tijdsdoel staat de training zelf in het schema; het tempo volgt bij het tonen, zodat evaluaties meetellen.
  const race = p.goalType === 'time' && isRaceDistance(p.distanceKm) ? raceWeek(p, week) : null;
  const longRunDay = p.schedule.lastIndexOf('duurloop');
  const label = (category: Category, day: number): string => {
    switch (category) {
      case 'kracht': return 'Kracht';
      case 'plyometrisch': return 'Plyometrisch';
      case 'thuisvideo': return 'Thuis Video Training';
      case 'rust': return 'Rust / herstel';
      case 'interval': return race?.interval ?? qualityLabel(week, category);
      case 'tempoloop': return race?.tempo ?? qualityLabel(week, category);
      case 'wandelen':
      case 'fietsen': {
        const options = activities[category].length ? activities[category] : DEFAULT_ACTIVITIES[category];
        const turn = p.schedule.slice(0, day).filter((c) => c === category).length;
        return variedActivity(options, `${generatedAt}|${category}|${week}`, turn);
      }
      case 'duurloop':
        return usesRunWalk(p) ? runWalkLabel(week)
          : `${race ? (day === longRunDay ? race.longKm : race.easyKm) : enduranceKm(p, week, day === longRunDay)} km ${p.terrain === 'trail' ? 'trail ' : ''}rustig`;
    }
  };
  const raceDay = p.raceDate && week === weekOf(p.startDate, p.raceDate) ? weekday(p.raceDate) : -1;
  return weekCategories(p, week).map((category, day) =>
    (day < startDay ? [] : [day === raceDay ? `${RACE}${p.distanceKm.toLocaleString('nl-NL')} km` : label(category, day)]));
}
