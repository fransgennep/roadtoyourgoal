import type { Category } from './categories';

export type GoalType = 'fitness' | 'finish' | 'time';
/** Alleen interval en tempo krijgen een richttempo. */
export type QualityType = 'interval' | 'tempo';
export type Rating = 'green' | 'orange' | 'red';

export interface Profile {
  raceTitle: string;
  /** Recente of geschatte 10 km-tijd (mm:ss), leeg als onbekend. */
  pr10k: string;
  /** jjjj-mm-dd */
  startDate: string;
  goalType: GoalType;
  distanceKm: number;
  targetTime: string;
  terrain: 'road' | 'trail';
  weeks: number;
  currentKm: number;
  longestKm: number;
  /** Zeven dagen, maandag eerst. */
  schedule: Category[];
}

/** Verwijst naar een training in het schema: week vanaf 1, dag 0 = maandag. */
export interface Slot {
  week: number;
  day: number;
}

export interface Feedback {
  rating: Rating;
  savedAt: string;
  runType: QualityType;
}

/** Zeven dagen met per dag de labels van de geplande trainingen. */
export type WeekPlan = string[][];
