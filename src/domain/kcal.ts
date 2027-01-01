import type { Category } from './categories';

/**
 * Geschat energieverbruik. Alles staat per kilo lichaamsgewicht, zodat een training later met een ander gewicht te berekenen is.
 * Het zijn vuistregels: hardlopen kost ongeveer 1 kcal per kilo per kilometer, vrijwel los van het tempo.
 */
export const DEFAULT_WEIGHT = 75;
export const MIN_WEIGHT = 30, MAX_WEIGHT = 250;
export const isWeight = (kg: unknown): kg is number => typeof kg === 'number' && kg >= MIN_WEIGHT && kg <= MAX_WEIGHT;

const PER_KM: Partial<Record<Category, number>> = { duurloop: 1, interval: 1, tempoloop: 1, wandelen: 0.7, fietsen: 0.3 };
/** Trainingen zonder afstand: gebruikelijke duur in uren maal de zwaarte (MET, kcal per kilo per uur). */
const PER_TRAINING: Partial<Record<Category, number>> = { kracht: 0.5 * 5, plyometrisch: (20 / 60) * 7, thuisvideo: 0.5 * 4.5 };

export const isRun = (category: Category | null) => category === 'duurloop' || category === 'interval' || category === 'tempoloop';

export const kcalPerKg = (category: Category, km: number | null): number => {
  const perKm = PER_KM[category];
  return perKm === undefined ? PER_TRAINING[category] ?? 0 : perKm * (km ?? 0);
};

/** Afgerond op tientallen: preciezer is de schatting niet. */
export const kcalFor = (perKg: number, weightKg: number) => Math.round((perKg * weightKg) / 10) * 10;

const number = (text: string | undefined) => Number(text?.replace(',', '.') ?? 0);
/** Minuten per kilometer bij een rustig tempo. */
const MINUTES_PER_KM: Partial<Record<Category, number>> = { wandelen: 12, fietsen: 3 };
const EASY_RUN = 7.5;

/** De afstand bij een omschrijving zoals "8 km rustig", "30 min wandelen" of een run-walk training. Zonder houvast geldt een half uur. */
export function distanceFromLabel(category: Category, label: string): number {
  const km = number(label.match(/^(?:Wedstrijd: )?(\d+(?:[.,]\d+)?) km/)?.[1]);
  if (km) return km;
  const pace = MINUTES_PER_KM[category] ?? EASY_RUN;
  const runWalk = label.match(/\+ (?:(\d+) × \()?(\d+(?:,\d+)?) min rustig hardlopen(?: \/ (\d+(?:,\d+)?) min wandelen)?/);
  if (runWalk) {
    const repeats = number(runWalk[1]) || 1;
    return (repeats * number(runWalk[2])) / EASY_RUN + (repeats * number(runWalk[3]) + 10) / MINUTES_PER_KM.wandelen!;
  }
  return (number(label.match(/^(\d+(?:[.,]\d+)?) min/)?.[1]) || 30) / pace;
}
