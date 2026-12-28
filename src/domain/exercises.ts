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
}

export type ExerciseKind = 'kracht' | 'plyometrisch' | 'thuis';
export const EXERCISES: Record<ExerciseKind, Exercise[]> = catalog;

/** `variant` telt op wanneer de gebruiker om andere oefeningen vraagt. */
export function chooseExercises<T extends { name: string }>(kind: string, pool: readonly T[], { week, day }: Slot, count = 3, variant = 0): T[] {
  const unique = pool.filter((x, i) => pool.findIndex((y) => y.name === x.name) === i);
  const seed = ((week + variant * 997) * 73856093) ^ (day * 19349663) ^ (kind.length * 83492791);
  return shuffled(unique, seededRandom(seed)).slice(0, count);
}
