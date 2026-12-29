import catalog from '../content/exercises.json';
import { seededRandom, shuffled } from './random';
import type { Slot } from './types';

export interface Exercise {
  name: string;
  dose: string;
  group: string;
  image: string;
  description: string;
  focus?: string;
  tips?: string[];
  /** Lijkt op deze oefening en komt daarom niet in dezelfde training, zolang er genoeg keuze is. */
  variantOf?: string;
}

export type ExerciseKind = 'kracht' | 'plyometrisch' | 'thuis';
export const EXERCISES: Record<ExerciseKind, Exercise[]> = catalog;

/** `variant` telt op wanneer de gebruiker om andere oefeningen vraagt. */
export function chooseExercises<T extends { name: string; variantOf?: string }>(kind: string, pool: readonly T[], { week, day }: Slot, count = 3, variant = 0): T[] {
  const unique = pool.filter((x, i) => pool.findIndex((y) => y.name === x.name) === i);
  const seed = ((week + variant * 997) * 73856093) ^ (day * 19349663) ^ (kind.length * 83492791);
  const order = shuffled(unique, seededRandom(seed)), seen = new Set<string>(), first: T[] = [], later: T[] = [];
  for (const x of order) {
    const kindOf = x.variantOf ?? x.name;
    (seen.has(kindOf) ? later : first).push(x);
    seen.add(kindOf);
  }
  return [...first, ...later].slice(0, count);
}

const AREAS: Record<string, string> = { 'leg-core': 'benen', core: 'core', 'chest-arm': 'bovenlichaam', plyometrisch: 'springkracht', thuis: 'benen' };

/** Kort voor het weekoverzicht: "5 oefeningen · core en benen", het grootste deel eerst. Eigen oefeningen hebben geen groep. */
export function exerciseSummary(exercises: readonly Pick<Exercise, 'group'>[]): string {
  const count = new Map<string, number>();
  for (const { group } of exercises) if (AREAS[group]) count.set(AREAS[group], (count.get(AREAS[group]) ?? 0) + 1);
  const areas = [...count].sort((a, b) => b[1] - a[1]).map(([area]) => area);
  const text = areas.length > 2 ? 'hele lichaam' : areas.join(' en ');
  return [`${exercises.length} ${exercises.length === 1 ? 'oefening' : 'oefeningen'}`, text].filter(Boolean).join(' · ');
}
