import { durations, type Sample } from './garmin/series';

/** Grenzen in slagen per minuut, laag tot hoog. Vijf zones. */
export type ZoneBounds = readonly { low: number; high: number }[];

/** Zones als percentage van de maximale hartslag: 50, 60, 70, 80 en 90%. */
export const zonesFromMax = (maxHr: number): ZoneBounds =>
  [0.5, 0.6, 0.7, 0.8, 0.9].map((from) => ({ low: Math.round(from * maxHr), high: Math.round((from + 0.1) * maxHr) }));

/**
 * Rustige duurloop: mik op 65 tot 75% van het maximum en blijf onder 80%, het punt waar je ademhaling
 * bij de meeste getrainde lopers zwaarder wordt. De beoordeling achteraf gebruikt dezelfde 80%.
 */
export const easyHeartRate = (maxHr: number) => ({ low: Math.round(maxHr * 0.65), high: Math.round(maxHr * 0.75), limit: Math.round(maxHr * 0.8) });

/** Hoogste hartslag die in totaal minstens vijf seconden is gehaald. Een losse meetpiek valt zo weg. */
function heldMax(samples: Sample[]): number | null {
  const dt = durations(samples);
  let seconds = 0;
  for (const { hr, time } of samples.flatMap((s, i) => (s.hr === null ? [] : [{ hr: s.hr, time: dt[i]! }])).sort((a, b) => b.hr - a.hr)) {
    seconds += time;
    if (seconds >= 5) return hr;
  }
  return null;
}

/** Zo veel slagen mag een gemeten maximum hoger zijn om het zonder vragen over te nemen. */
const TRUSTED_STEP = 5;

/**
 * Is er een hogere hartslag gemeten dan het bekende maximum? Een kleine stap die echt is vastgehouden nemen we over;
 * bij een grote sprong of een korte piek kan het een meetfout van het horloge zijn en beslist de gebruiker.
 */
export function higherMax(known: number, peak: number | null, samples: Sample[]): { max: number; sure: boolean } | null {
  const held = heldMax(samples), max = Math.round(peak ?? held ?? 0);
  if (max <= known || max > 240) return null;
  return { max, sure: held !== null && held > known && held >= max - 2 && max - known <= TRUSTED_STEP };
}
