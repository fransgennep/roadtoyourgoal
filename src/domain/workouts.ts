import qualityAlternatives from '../content/quality-alternatives.json';
import runningWorkouts from '../content/running-workouts.json';
import { parseStructure } from './garmin/blocks';
import type { Profile, QualityType } from './types';

export type RaceDistance = 5 | 10 | 21.1 | 42.2;

interface RaceProgram {
  weeks: number;
  targetTimes: string[];
  interval: string[];
  tempo: string[];
}

/** Programma's voor "Sneller worden": per doelafstand het aantal weken, de doeltijden en de trainingen per week. */
export const RACE_PROGRAMS: Record<RaceDistance, RaceProgram> = {
  5: {
    weeks: 8,
    targetTimes: ['15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00', '24:00', '25:00', '27:30', '30:00', '32:30', '35:00', '40:00'],
    interval: ['8 x 400 m', '10 x 400 m', '6 x 600 m', '5 x 800 m', '5 x 1 km', '6 x 800 m', '4 x 1 km', '4 x 400 m'],
    tempo: ['3 x 6 min', '20 min tempo', '2 x 10 min', '22 min tempo', '3 x 8 min', '25 min tempo', '15 min tempo', '10 min licht tempo'],
  },
  10: {
    weeks: 10,
    targetTimes: ['30:00', '32:30', '35:00', '37:30', '40:00', '42:30', '45:00', '47:30', '50:00', '52:30', '55:00', '57:30', '60:00', '65:00', '70:00', '75:00', '80:00'],
    interval: ['5 x 1 km', '10 x 2 min', '6 x 1 km', '10 x 2 min', '5 x 1,2 km', '7 x 800 m', '5 x 1 km', '9 x 600 m', '5 x 1,2 km', '4 x 800 m'],
    tempo: ['20 min tempo', '25 min tempo', '3 x 8 min', '25 min tempo', '2 x 15 min', '30 min tempo', '3 x 10 min', '5 km tempo', '20 min tempo', '12 min licht tempo'],
  },
  21.1: {
    weeks: 12,
    targetTimes: ['1:10:00', '1:15:00', '1:20:00', '1:25:00', '1:30:00', '1:35:00', '1:40:00', '1:45:00', '1:50:00', '1:55:00', '2:00:00', '2:10:00', '2:20:00', '2:30:00', '2:45:00', '3:00:00'],
    interval: ['6 x 800 m', '5 x 1 km', '6 x 1 km', '4 x 1,2 km', '5 x 1,2 km', '6 x 1 km', '5 x 1,2 km', '7 x 800 m', '6 x 1,2 km', '8 x 1 km', '4 x 1 km', '3 x 800 m'],
    tempo: ['3 x 8 min', '25 min tempo', '3 x 10 min', '30 min tempo', '2 x 15 min', '3 x 12 min', '35 min tempo', '2 x 20 min', '8 km HM-tempo', '10 km HM-tempo', '25 min tempo', '12 min licht tempo'],
  },
  42.2: {
    weeks: 12,
    targetTimes: ['2:20:00', '2:30:00', '2:45:00', '3:00:00', '3:15:00', '3:30:00', '3:45:00', '4:00:00', '4:15:00', '4:30:00', '4:45:00', '5:00:00', '5:15:00', '5:30:00', '5:45:00', '6:00:00'],
    interval: ['6 x 800 m', '5 x 1 km', '6 x 1 km', '4 x 1,2 km', '5 x 1,2 km', '6 x 1 km', '5 x 1,2 km', '7 x 800 m', '6 x 1,2 km', '8 x 1 km', '4 x 1 km', '3 x 800 m'],
    tempo: ['3 x 10 min', '30 min tempo', '2 x 20 min', '40 min progressief', '3 x 15 min', '10 km M-tempo', '2 x 6 km M-tempo', '12 km M-tempo', '14 km M-tempo', '16 km M-tempo', '8 km M-tempo', '15 min licht tempo'],
  },
};

export const isRaceDistance = (km: number): km is RaceDistance => Object.hasOwn(RACE_PROGRAMS, km);

type GeneralGoal = 'fiveK' | 'tenK' | 'half' | 'marathon' | 'trail' | 'fitness';

/**
 * Trainingen zonder tijdsdoel, per soort. De lijst wordt over het aantal weken verdeeld: opbouwen, af en toe een lichtere
 * week en aan het eind rustiger. Intervallen staan in minuten of korte afstanden, zodat ze voor iedereen onder de 5 minuten blijven.
 */
const GENERAL_WORKOUTS: Record<GeneralGoal, Record<QualityType, string[]>> = {
  fiveK: {
    interval: ['8 × 1 min', '6 × 2 min', '8 × 400 m', '6 × 1 min', '5 × 3 min', '6 × 600 m', '10 × 400 m', '5 × 2 min', '4 × 4 min', '6 × 3 min', '5 × 2 min', '6 × 1 min'],
    tempo: ['3 × 5 min', '3 × 6 min', '2 × 8 min', '15 min tempo', '3 × 8 min', '20 min tempo', '4 × 6 min', '3 × 5 min', '2 × 12 min', '25 min tempo', '3 × 5 min', '10 min licht tempo'],
  },
  tenK: {
    interval: ['6 × 2 min', '5 × 3 min', '8 × 400 m', '6 × 1 min', '6 × 3 min', '4 × 4 min', '6 × 600 m', '6 × 2 min', '5 × 4 min', '7 × 3 min', '5 × 2 min', '6 × 1 min'],
    tempo: ['3 × 6 min', '3 × 8 min', '20 min tempo', '3 × 5 min', '4 × 6 min', '25 min tempo', '3 × 10 min', '20 min tempo', '2 × 15 min', '30 min tempo', '3 × 6 min', '12 min licht tempo'],
  },
  half: {
    interval: ['6 × 2 min', '5 × 3 min', '6 × 600 m', '8 × 1 min', '4 × 4 min', '6 × 3 min', '10 × 400 m', '6 × 2 min', '5 × 4 min', '6 × 4 min', '5 × 3 min', '6 × 1 min'],
    tempo: ['3 × 8 min', '4 × 6 min', '25 min tempo', '3 × 6 min', '3 × 10 min', '4 × 8 min', '30 min tempo', '3 × 8 min', '2 × 20 min', '3 × 12 min', '3 × 8 min', '12 min licht tempo'],
  },
  marathon: {
    interval: ['6 × 2 min', '5 × 3 min', '4 × 4 min', '6 × 600 m', '6 × 3 min', '5 × 4 min', '10 × 400 m', '6 × 2 min', '6 × 3 min', '5 × 4 min', '5 × 3 min', '6 × 1 min'],
    tempo: ['3 × 8 min', '3 × 10 min', '30 min tempo', '3 × 6 min', '2 × 15 min', '3 × 12 min', '2 × 20 min', '3 × 8 min', '40 min tempo', '3 × 15 min', '3 × 8 min', '15 min licht tempo'],
  },
  trail: {
    interval: ['6 × 2 min heuvelop', '8 × 90 sec heuvelop', '8 × 2 min heuvelop', '6 × 1 min heuvelop', '6 × 3 min heuvelop', '6 × 4 min heuvelop', '8 × 90 sec heuvelop', '6 × 2 min heuvelop', '5 × 4 min heuvelop', '6 × 4 min heuvelop', '6 × 2 min heuvelop', '6 × 1 min heuvelop'],
    tempo: ['4 × 6 min heuvelop', '5 × 5 min heuvelop', '4 × 8 min heuvelop', '3 × 6 min heuvelop', '3 × 10 min heuvelop', '6 × 5 min heuvelop', '3 × 12 min heuvelop', '4 × 6 min heuvelop', '4 × 10 min heuvelop', '3 × 15 min heuvelop', '4 × 6 min heuvelop', '3 × 5 min heuvelop'],
  },
  fitness: {
    interval: ['6 × 1 min', '8 × 1 min', '6 × 2 min', '6 × 1 min', '4 × 3 min', '5 × 3 min', '4 × 4 min', '6 × 2 min', '5 × 4 min', '6 × 3 min', '6 × 2 min', '6 × 1 min'],
    tempo: ['2 × 5 min', '3 × 5 min', '2 × 8 min', '2 × 5 min', '3 × 6 min', '15 min tempo', '4 × 5 min', '2 × 8 min', '3 × 8 min', '20 min tempo', '3 × 6 min', '2 × 5 min'],
  },
};

/**
 * Schema's zonder tijdsdoel van vóór januari 2027 bewaren alleen een algemene omschrijving en gebruikten één lijst voor
 * interval en tempoloop samen. Deze lijst blijft staan, zodat wat daarmee gelopen is niet verandert.
 */
const OLD_GENERAL_WORKOUTS: Record<GeneralGoal, string[]> = {
  fiveK: ['10 × 1 min', '8 × 400 m', '5 × 3 min', '3 × 6 min', '6 × 600 m', '5 × 1 km', '3 × 8 min', '12 × 400 m', '6 × 800 m', '5 × 1 km', '3 × 1 km', '6 × 400 m'],
  tenK: ['6 × 3 min', '5 × 1 km', '4 × 5 min', '6 × 600 m', '3 × 8 min', '6 × 1 km', '4 × 6 min', '12 × 400 m', '3 × 2 km', '5 × 1200 m', '6 × 1 km', '5 × 800 m'],
  half: ['4 × 5 min', '5 × 1 km', '3 × 8 min', '6 × 600 m', '4 × 8 min', '3 × 2 km', '5 × 6 min', '10 × 400 m', '3 × 10 min', '2 × 15 min', '4 × 1 km', '3 × 5 min'],
  marathon: ['3 × 8 min', '5 × 1 km', '2 × 15 min', '6 × 600 m', '3 × 12 min', '4 × 2 km', '2 × 20 min', '8 × 400 m', '3 × 3 km', '2 × 5 km', '3 × 8 min', '4 × 5 min'],
  trail: ['8 × 2 min heuvelop', '6 × 4 min heuvelop', '5 × 5 min heuvelop', '6 × 2 min heuvelop', '4 × 8 min heuvelop', '3 × 12 min heuvelop', '6 × 5 min heuvelop', '8 × 90 sec heuvelop', '4 × 10 min heuvelop', '3 × 15 min heuvelop', '4 × 6 min heuvelop', '6 × 2 min heuvelop'],
  fitness: ['8 × 1 min', '6 × 2 min', '4 × 4 min', '6 × 1 min', '5 × 4 min', '4 × 5 min', '3 × 8 min', '8 × 1 min', '5 × 5 min', '4 × 6 min', '3 × 8 min', '6 × 2 min'],
};

function generalGoal({ goalType, terrain, distanceKm: km }: Profile): GeneralGoal {
  if (goalType === 'fitness') return 'fitness';
  if (terrain === 'trail' && km >= 42) return 'trail';
  return km >= 40 ? 'marathon' : km >= 18 ? 'half' : km >= 8 ? 'tenK' : 'fiveK';
}

const spread = (list: string[], week: number, weeks: number) =>
  list[Math.max(0, Math.min(list.length - 1, Math.floor(((week - 1) * list.length) / weeks)))]!;

export const generalWorkout = (profile: Profile, week: number, type: QualityType) => spread(GENERAL_WORKOUTS[generalGoal(profile)][type], week, profile.weeks);
export const oldGeneralWorkout = (profile: Profile, week: number) => spread(OLD_GENERAL_WORKOUTS[generalGoal(profile)], week, profile.weeks);

/** Uitvoering van een training die afwijkt van de standaard (ongeveer 2 minuten dribbelen tussen de snelle delen). */
export interface WorkoutGuide {
  title: string;
  type: QualityType;
  how: string;
  /** Minuten rust tussen de snelle delen. */
  recovery: number;
  /** Vaste inspanning als deel van de maximale zuurstofopname, als de korte rust een ander tempo vraagt dan de duur. */
  fraction?: number;
  /** Hartslag als deel van het maximum: laag en hoog. */
  heart?: number[];
}

/** "5 x 1,2 km" en "5 × 1.2 km" zijn dezelfde training. */
export const normalTitle = (title: string) => title.toLowerCase().replace(/x/g, '×').replace(/,/g, '.').replace(/\s+/g, '');

const GUIDES = new Map(runningWorkouts.flatMap((x) => ('how' in x && x.how ? [[normalTitle(x.title), x as WorkoutGuide] as const] : [])));

export const workoutGuide = (title: string): WorkoutGuide | undefined => GUIDES.get(normalTitle(title));

const ALTERNATIVE_RECOVERY = new Map(qualityAlternatives.map((x) => [normalTitle(x.name), x.recovery]));
/** Minuten rustig dribbelen tussen de snelle delen; standaard twee. */
export const recoveryOf = (title: string): number => workoutGuide(title)?.recovery ?? ALTERNATIVE_RECOVERY.get(normalTitle(title)) ?? 2;
export const recoveryText = (minutes: number) => (minutes < 1 ? `${Math.round(minutes * 60)} sec` : `${minutes.toLocaleString('nl-NL')} min`);

/** Vanaf deze duur is een snel deel een tempoloop en geen interval meer. */
export const TEMPO_FROM_MINUTES = 5;

/**
 * Snelle delen korter dan 5 minuten horen bij interval, vanaf 5 minuten bij de tempoloop. Bij een afstand ligt de grens
 * boven 1,2 km, zodat een training voor iedereen dezelfde soort is. Een drempeltraining blijft een tempoloop: daar houd
 * je bewust in, ook als de delen kort zijn. `null` als de opbouw onbekend is.
 */
export function qualityTypeOf(title: string): QualityType | null {
  if (/drempel|tempo/i.test(title)) return 'tempo';
  const steps = title.match(/\d+(?:-\d+){2,}/)?.[0].split('-').map(Number);
  if (steps) return Math.max(...steps) < TEMPO_FROM_MINUTES ? 'interval' : 'tempo';
  const plan = parseStructure(title);
  if (!plan) return null;
  return (plan.seconds !== null ? plan.seconds < TEMPO_FROM_MINUTES * 60 : plan.metres! <= 1200) ? 'interval' : 'tempo';
}

/**
 * De training uit het programma voor een week. Loopt het schema tot een wedstrijddatum, dan kan het langer of korter zijn
 * dan het programma. De laatste twee weken zijn altijd het afbouwen. Bij een langer schema komen de vormen vanaf week 3 terug;
 * hoe zwaar ze zijn, volgt uit het niveau en de omvang van dat moment. Een korter schema slaat het begin over.
 */
export function programTitle(distance: RaceDistance, type: QualityType, week: number, weeks: number): string | undefined {
  const program = RACE_PROGRAMS[distance], titles = program[type], total = program.weeks, build = total - 2;
  if (week > weeks || week < 1) return undefined;
  if (week > weeks - 2) return titles[total - 1 - (weeks - week)];
  if (weeks < total) return titles[week - 1 + (total - weeks)];
  return titles[week <= build ? week - 1 : 2 + ((week - build - 1) % (build - 2))];
}
