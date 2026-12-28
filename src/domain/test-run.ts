import { raceTime, vdot } from './vdot';

/** Een testloop: een korte afstand op tijd, om te zien hoe je ervoor staat. */
export interface TestRun {
  /** jjjj-mm-dd; hoogstens één per dag. */
  date: string;
  km: number;
  seconds: number;
  place: 'road' | 'treadmill';
  /** Helling van de loopband in procenten. */
  incline: number;
  /** Voluit gelopen. Zo niet, dan is de uitslag een ondergrens. */
  allOut: boolean;
  note: string;
  /** Telt mee voor het niveau waarmee het schema rekent. */
  use: boolean;
}

export const TEST_DISTANCES = [3, 5, 10] as const;

export const testTitle = (km: number) => `${km} km testloop`;
export const testDistance = (title: string): number | null => Number(title.match(/^(\d+) km testloop/)?.[1] ?? 0) || null;

/** Op een korte afstand komt uithoudingsvermogen minder aan bod: reken voorzichtig door naar langer. */
const ENDURANCE: Record<number, number> = { 3: 0.02, 5: 0.01 };
/** Onzekerheid in de omrekening, als deel van de tijd. */
const SPREAD: Record<number, number> = { 3: 0.025, 5: 0.015, 10: 0.005 };
/** Hoe sterk een testloop het niveau verschuift. */
const WEIGHT: Record<number, number> = { 3: 0.5, 5: 0.75, 10: 1 };

/**
 * Een loopband op 1% kost evenveel energie als buiten op de vlakke weg (Jones & Doust, 1996). Elk procent
 * verschil scheelt volgens de formule van de ACSM ongeveer 4,5% in snelheid. Loopbanden wijken in de praktijk
 * af in helling en snelheid, dus telt de helft mee en gaat de andere helft in de onzekerheid.
 */
const slopeEffect = (run: Pick<TestRun, 'place' | 'incline'>) => (run.place === 'treadmill' ? (run.incline - 1) * 0.0225 : 0);

type Conditions = Pick<TestRun, 'km' | 'place' | 'incline'>;
/** Factor van gelopen tijd naar de tijd die telt voor het niveau. */
const factor = (run: Conditions) => (1 + (ENDURANCE[run.km] ?? 0)) / (1 + slopeEffect(run));

export function estimate(run: TestRun): { level: number; weight: number; spread: number } {
  const belt = run.place === 'treadmill';
  return {
    level: vdot(run.km, run.seconds * factor(run)),
    weight: (WEIGHT[run.km] ?? 0.5) * (belt ? 0.7 : 1),
    spread: Math.hypot(SPREAD[run.km] ?? 0.025, belt ? 0.01 : 0, slopeEffect(run)),
  };
}

/** De tijd die op deze test bij een niveau hoort: de omgekeerde berekening van `estimate`. */
export const expectedTestTime = (level: number, run: Conditions) => raceTime(level, run.km) / factor(run);

/** Geschatte tijd op een andere afstand, met een marge naar beide kanten. */
export function predict(run: TestRun, distanceKm: number) {
  const { level, spread } = estimate(run), middle = raceTime(level, distanceKm);
  return { middle, fast: middle * (1 - spread), slow: middle * (1 + spread) };
}

export type Standing = 'ahead' | 'on' | 'behind' | 'unclear';

/** Vergelijkt een testloop met wat het schema op dat moment verwachtte. */
export function standing(run: TestRun, expected: number): Standing {
  const difference = (run.seconds - expected) / expected;
  if (!run.allOut && difference > -0.01) return 'unclear';
  return difference < -0.01 ? 'ahead' : difference > 0.015 ? 'behind' : 'on';
}
