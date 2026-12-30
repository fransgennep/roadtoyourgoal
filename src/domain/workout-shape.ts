import type { Category } from './categories';
import { parseStructure } from './garmin/blocks';
import { easyPace, expectedPace, trainingLevel, type QualityWorkout } from './pace';
import { isRaceLabel } from './plan';
import type { Profile } from './types';

/** Wat nodig is om een training te tekenen en te wegen. */
export interface ShapedTraining {
  category: Category;
  label: string;
  quality: Pick<QualityWorkout, 'title' | 'type'> | null;
}

/** De tekening bij een training. */
export type WorkoutShape =
  /** Snelle delen naast elkaar; `heights` van 0 tot 1. `labels` alleen als de delen verschillen. */
  | { kind: 'blocks'; heights: number[]; labels: string[]; wide: boolean }
  /** Eén rustige lijn met streepjes op vaste afstand. */
  | { kind: 'line'; total: number; unit: 'km' | 'min'; marks: number[] }
  | { kind: 'hops'; count: number }
  | { kind: 'weights'; count: number };

const number = (text: string) => Number(text.replace(',', '.'));

/** De minuten van een piramide, zoals "1-2-3-2-1". */
const pyramid = (title: string) => title.match(/\d+(?:-\d+){2,}/)?.[0].split('-').map(Number) ?? null;

/** Afstand of duur uit een omschrijving als "17 km rustig", "45 minuten rustige duurloop" of een run-walk-opbouw. */
export function lengthOf(label: string): { total: number; unit: 'km' | 'min' } | null {
  const km = label.match(/(\d+(?:[.,]\d+)?)\s*(?:km|kilometer)\b/i)?.[1];
  if (km) return { total: number(km), unit: 'km' };
  let total = 0;
  // "8 × (2 min rustig / 1 min wandelen)" telt acht keer; de rest één keer.
  const rest = label.replace(/(\d+)\s*[x×]\s*\(([^)]*)\)/gi, (_, times: string, inside: string) => { total += Number(times) * minutesIn(inside); return ''; });
  total += minutesIn(rest);
  return total > 0 ? { total, unit: 'min' } : null;
}
const minutesIn = (text: string) => [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*min/gi)].reduce((sum, m) => sum + number(m[1]!), 0);

function marks(total: number, unit: 'km' | 'min'): number[] {
  const step = unit === 'km' ? (total >= 8 ? 5 : total > 3 ? 2 : 1) : total >= 100 ? 30 : total >= 40 ? 15 : 10;
  // Een streepje vlak voor het einde zou over het eindpunt vallen.
  return Array.from({ length: Math.ceil(total / step) }, (_, i) => (i + 1) * step).filter((x) => x < total * 0.94);
}

export function workoutShape(t: ShapedTraining, exercises: number): WorkoutShape | null {
  if (t.category === 'kracht') return exercises ? { kind: 'weights', count: exercises } : null;
  if (t.category === 'plyometrisch') return exercises ? { kind: 'hops', count: exercises } : null;
  if (t.quality) {
    const steps = pyramid(t.quality.title);
    if (steps) return { kind: 'blocks', heights: steps.map((x) => x / Math.max(...steps)), labels: steps.map(String), wide: false };
    const plan = parseStructure(t.quality.title);
    if (!plan) return null;
    // Een tempoloop heeft lange, vlakke blokken; bij interval zijn ze kort en hoog.
    const wide = t.quality.type === 'tempo' || plan.repeats === 1;
    return { kind: 'blocks', heights: Array<number>(plan.repeats).fill(wide ? 0.5 : 0.85), labels: [], wide };
  }
  const length = t.category === 'thuisvideo' ? null : lengthOf(t.label);
  return length && { kind: 'line', ...length, marks: marks(length.total, length.unit) };
}

/** Hoe zwaar een dag zonder training weegt. */
export const REST_EFFORT = 0.06;
const FIXED: Partial<Record<Category, number>> = { kracht: 0.38, plyometrisch: 0.5, thuisvideo: 0.3, wandelen: 0.2 };
const between = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

/** Geschatte zwaarte van 0 tot 1, voor de hoogte van de heuvel. Een vuistregel op basis van soort en duur, geen meting. */
export function effort(profile: Profile, week: number, t: ShapedTraining): number {
  if (t.quality) {
    const { title, type } = t.quality;
    if (/licht/i.test(title)) return 0.55;
    const plan = parseStructure(title), steps = pyramid(title), pace = expectedPace(profile, week, type, title) || 300;
    const minutes = steps ? steps.reduce((a, b) => a + b, 0) : plan ? (plan.repeats * (plan.seconds ?? (plan.metres! / 1000) * pace)) / 60 : 20;
    return type === 'interval' ? between(0.78 + minutes / 150, 0.8, 1) : between(0.66 + minutes / 170, 0.7, 0.95);
  }
  if (isRaceLabel(t.label)) return 1;
  const fixed = FIXED[t.category];
  if (fixed) return fixed;
  const length = lengthOf(t.label);
  if (!length) return 0.35;
  // Zonder doeltijd is er soms geen eigen tempo bekend: reken dan met 7 minuten per kilometer.
  const easy = easyPace(trainingLevel(profile, week).used).middle || 420;
  const minutes = length.unit === 'min' ? length.total : t.category === 'fietsen' ? length.total * 2.7 : (length.total * easy) / 60;
  return t.category === 'fietsen' ? between(0.2 + minutes / 300, 0.25, 0.7) : between(0.25 + minutes / 180, 0.3, 0.9);
}
