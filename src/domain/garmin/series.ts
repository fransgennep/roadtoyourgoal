import type { ZoneBounds } from '../heart-rate';

/** Eén meting. `t` is het aantal seconden sinds de start. */
export interface Sample {
  t: number;
  speed: number | null;
  hr: number | null;
  distance: number | null;
  lat: number | null;
  lon: number | null;
}

export interface Split {
  distance: number;
  seconds: number;
  hr: number | null;
}

/** Zoals Garmin-punten in de database staan; `time` kan in seconden of milliseconden zijn. */
export interface StoredPoint {
  time: number | null;
  speed: number | null;
  hr: number | null;
  distance: number | null;
  lat: number | null;
  lon: number | null;
}

const finite = (x: unknown): number | null => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));

export function toSamples(raw: unknown): Sample[] {
  if (!Array.isArray(raw)) return [];
  const rows = raw.map((p) => ({ time: finite(p?.time), speed: finite(p?.speed), hr: finite(p?.hr), distance: finite(p?.distance), lat: finite(p?.lat), lon: finite(p?.lon) }))
    .filter((p): p is typeof p & { time: number } => p.time !== null)
    .sort((a, b) => a.time - b.time);
  const start = rows[0]?.time ?? 0;
  const unit = Math.abs(start) > 1e11 || (rows.at(-1)?.time ?? 0) - start > 172_800 ? 1000 : 1;
  return withSpeed(rows.map(({ time, speed, hr, ...rest }) => ({
    ...rest,
    t: (time - start) / unit,
    speed: speed !== null && speed >= 0 && speed < 12 ? speed : null,
    hr: hr !== null && hr > 30 && hr < 240 ? hr : null,
  })));
}

const RAD = Math.PI / 180;
function metresBetween(a: Sample, b: Sample): number | null {
  if (a.distance !== null && b.distance !== null) return b.distance - a.distance;
  if (a.lat === null || a.lon === null || b.lat === null || b.lon === null) return null;
  const x = (b.lon - a.lon) * RAD * Math.cos(a.lat * RAD), y = (b.lat - a.lat) * RAD;
  return 6_371_000 * Math.hypot(x, y);
}

/** Ontbreekt de snelheid, dan volgt die uit de afgelegde afstand of de GPS-punten van ongeveer 10 seconden. */
function withSpeed(samples: Sample[]): Sample[] {
  if (samples.some((s) => s.speed !== null)) return samples;
  let from = 0;
  return samples.map((s) => {
    while (samples[from]!.t < s.t - 10) from++;
    const first = samples[from]!, metres = metresBetween(first, s), seconds = s.t - first.t;
    return { ...s, speed: metres !== null && metres >= 0 && seconds > 0 && metres / seconds < 12 ? metres / seconds : null };
  });
}

/** Maximaal aantal punten dat we per activiteit bewaren. */
const MAX_POINTS = 3600;

/** Dunt gelijkmatig uit, zodat ook een lange training van begin tot eind bewaard blijft. */
export function thinOut<T>(points: T[], max = MAX_POINTS): T[] {
  if (points.length <= max) return points;
  return Array.from({ length: max }, (_, i) => points[Math.round((i * (points.length - 1)) / (max - 1))]!);
}

/** De oude app bewaarde alleen de eerste 2000 punten. Zo'n afgekapte training moet opnieuw worden opgehaald. */
export const isIncomplete = (samples: Sample[], durationSeconds: number) => (samples.at(-1)?.t ?? 0) < durationSeconds * 0.9;

/** Tijd die een meting vertegenwoordigt. Pauzes en signaalverlies tellen niet mee. */
export function durations(samples: Sample[]): number[] {
  const steps = samples.slice(1).map((s, i) => s.t - samples[i]!.t);
  const typical = [...steps].sort((a, b) => a - b)[Math.floor(steps.length / 2)] ?? 1;
  const longest = Math.max(15, typical * 3);
  return [...steps.map((dt) => (dt > 0 && dt <= longest ? dt : 0)), 0];
}

export interface ZoneTime {
  low: number;
  high: number;
  seconds: number;
  share: number;
}

/** Tijd per zone over de hele training. Alles onder zone 2 telt als zone 1. `null` bij te weinig metingen. */
export function timeInZones(samples: Sample[], bounds: ZoneBounds): ZoneTime[] | null {
  const seconds = bounds.map(() => 0);
  const dt = durations(samples);
  samples.forEach((s, i) => {
    if (s.hr === null) return;
    let zone = 0;
    bounds.forEach((b, k) => { if (s.hr! >= b.low) zone = k; });
    seconds[zone]! += dt[i]!;
  });
  const total = seconds.reduce((a, b) => a + b, 0);
  return total < 120 ? null : bounds.map((b, i) => ({ ...b, seconds: seconds[i]!, share: seconds[i]! / total }));
}

/** Gemiddelde van een waarde, gewogen naar tijd. */
export function average(samples: Sample[], value: (s: Sample) => number | null, from = -Infinity, to = Infinity): number | null {
  const dt = durations(samples);
  let sum = 0, time = 0;
  samples.forEach((s, i) => {
    const v = value(s);
    if (v === null || s.t < from || s.t >= to) return;
    sum += v * dt[i]!;
    time += dt[i]!;
  });
  return time > 0 ? sum / time : null;
}

/** Snelheid over een venster van enkele seconden, met de mediaan: losse GPS-pieken vallen weg. */
export function smoothSpeed(samples: Sample[], windowSeconds: number): (number | null)[] {
  let from = 0, to = 0;
  return samples.map((s) => {
    while (samples[from]!.t < s.t - windowSeconds / 2) from++;
    while (to < samples.length && samples[to]!.t <= s.t + windowSeconds / 2) to++;
    const values = samples.slice(from, to).map((x) => x.speed).filter((v) => v !== null).sort((a, b) => a - b);
    return values.length ? values[Math.floor(values.length / 2)]! : null;
  });
}

/** Splits per kilometer, op basis van de gemeten snelheid. */
export function kilometreSplits(samples: Sample[]): Split[] {
  const dt = durations(samples), splits: Split[] = [];
  let metres = 0, start = 0, elapsed = 0;
  samples.forEach((s, i) => {
    const step = (s.speed ?? 0) * dt[i]!;
    elapsed += dt[i]!;
    metres += step;
    if (metres >= 1000 && step > 0) {
      const over = ((metres - 1000) / step) * dt[i]!;
      const hr = average(samples, (x) => x.hr, start, s.t + dt[i]!);
      splits.push({ distance: 1000, seconds: elapsed - over, hr: hr && Math.round(hr) });
      metres -= 1000;
      elapsed = over;
      start = s.t + dt[i]!;
    }
  });
  return splits;
}
