/** Grenzen in slagen per minuut, laag tot hoog. Vijf zones. */
export type ZoneBounds = readonly { low: number; high: number }[];

/** Zones als percentage van de maximale hartslag: 50, 60, 70, 80 en 90%. */
export const zonesFromMax = (maxHr: number): ZoneBounds =>
  [0.5, 0.6, 0.7, 0.8, 0.9].map((from) => ({ low: Math.round(from * maxHr), high: Math.round((from + 0.1) * maxHr) }));
