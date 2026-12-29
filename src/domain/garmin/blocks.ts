import { average, durations, smoothSpeed, type Sample, type Split } from './series';

/** Eén snel deel van een interval- of tempotraining. */
export interface Block {
  start: number;
  end: number;
  metres: number;
  /** Seconden per kilometer. */
  pace: number;
  hr: number | null;
  /** Hoogste hartslag, ook vlak na het blok: de hartslag loopt achter op de inspanning. */
  peakHr: number | null;
  /** Hartslagdaling in de rust na dit blok. */
  recovery: number | null;
}

export interface Structure {
  repeats: number;
  metres: number | null;
  seconds: number | null;
}

/** Leest "5 x 1,2 km", "10 × 2 min" of "20 min tempo". `null` als de opbouw niet vaststaat, zoals bij een piramide. */
export function parseStructure(title: string): Structure | null {
  const text = title.toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  if (/piramide/.test(text)) return null;
  const match = text.match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kilometer|km|minuten|min|meter|seconden|sec|m)\b/);
  if (!match) return null;
  const amount = Number(match[2]), unit = match[3]!;
  const metres = unit.startsWith('k') ? amount * 1000 : unit === 'm' || unit === 'meter' ? amount : null;
  const seconds = unit.startsWith('min') ? amount * 60 : unit.startsWith('sec') ? amount : null;
  return { repeats: Number(match[1] ?? 1), metres, seconds };
}

/** Zoekt de grens die rustig en snel het best van elkaar scheidt. `null` als er geen duidelijk verschil is. */
function splitSpeed(speeds: number[], weights: number[]): number | null {
  const order = speeds.map((_, i) => i).filter((i) => weights[i]! > 0).sort((a, b) => speeds[a]! - speeds[b]!);
  const total = order.reduce((sum, i) => sum + weights[i]!, 0);
  const sumAll = order.reduce((sum, i) => sum + weights[i]! * speeds[i]!, 0);
  let weight = 0, sum = 0, best = 0, threshold = 0, slow = 0, fast = 0;
  for (const i of order) {
    weight += weights[i]!;
    sum += weights[i]! * speeds[i]!;
    if (weight >= total) break;
    const low = sum / weight, high = (sumAll - sum) / (total - weight);
    const score = weight * (total - weight) * (high - low) ** 2;
    if (score > best) [best, threshold, slow, fast] = [score, (low + high) / 2, low, high];
  }
  return slow > 0 && fast / slow >= 1.1 ? threshold : null;
}

function makeBlock(samples: Sample[], start: number, end: number): Block | null {
  const dt = durations(samples);
  let metres = 0, seconds = 0;
  samples.forEach((s, i) => {
    if (s.t < start || s.t >= end || s.speed === null) return;
    metres += s.speed * dt[i]!;
    seconds += dt[i]!;
  });
  if (metres < 50) return null;
  const near = samples.filter((s) => s.hr !== null && s.t >= start && s.t <= end + 10).map((s) => s.hr!);
  const hr = average(samples, (s) => s.hr, start, end);
  return { start, end, metres, pace: (seconds * 1000) / metres, hr: hr && Math.round(hr), peakHr: near.length ? Math.max(...near) : null, recovery: null };
}

/** Klopt de lengte met wat er gepland stond? */
function fits(block: { metres: number; seconds: number }, plan: Structure, tolerance: number): boolean {
  const ratio = plan.metres ? block.metres / plan.metres : plan.seconds ? block.seconds / plan.seconds : 1;
  return ratio >= 1 - tolerance && ratio <= 1 + tolerance;
}

/** Ronden van het horloge zijn het nauwkeurigst, mits ze bij het schema passen en er rust tussen zit. */
function blocksFromLaps(samples: Sample[], laps: Split[], plan: Structure): Block[] {
  let t = 0;
  const timed = laps.map((lap) => ({ start: t, end: (t += lap.seconds), metres: lap.distance, seconds: lap.seconds }));
  const matching = timed.filter((lap) => fits(lap, plan, 0.06));
  const separated = matching.every((lap, i) => i === 0 || lap.start - matching[i - 1]!.end > 15);
  if (plan.repeats < 2 || !separated || matching.length < Math.max(2, plan.repeats - 1)) return [];
  return matching.map(({ start, end }) => makeBlock(samples, start, end)).filter((b) => b !== null);
}

function blocksFromSpeed(samples: Sample[], plan: Structure | null): Block[] {
  const shortest = plan ? Math.max(20, (plan.repeats === 1 ? 0.15 : 0.5) * (plan.seconds ?? plan.metres! / 4)) : 45;
  const speed = smoothSpeed(samples, Math.min(20, shortest / 3));
  const known = speed.map((v) => v ?? 0);
  const threshold = splitSpeed(known, durations(samples).map((dt, i) => (speed[i] === null || known[i]! < 0.8 ? 0 : dt)));
  if (threshold === null) return [];

  const ranges: [number, number][] = [];
  samples.forEach((s, i) => {
    if (known[i]! < threshold) return;
    const last = ranges.at(-1);
    // Een korte inzinking (bocht, oversteek) breekt een blok niet af.
    if (last && s.t - last[1] <= Math.min(20, shortest / 3)) last[1] = s.t;
    else ranges.push([s.t, s.t]);
  });
  const blocks = ranges.filter(([a, b]) => b - a >= shortest).map(([a, b]) => makeBlock(samples, a, b)).filter((b) => b !== null);
  if (!plan || plan.repeats === 1) return blocks;
  // Versnellingen in de warming-up vallen af als er genoeg blokken van de geplande lengte zijn.
  const matching = blocks.filter((b) => fits({ metres: b.metres, seconds: b.end - b.start }, plan, 0.3));
  return matching.length >= Math.ceil(plan.repeats / 2) ? matching : blocks;
}

export function findBlocks(samples: Sample[], laps: Split[], plan: Structure | null): Block[] {
  if (samples.length < 30) return [];
  let blocks = plan ? blocksFromLaps(samples, laps, plan) : [];
  if (!blocks.length) blocks = blocksFromSpeed(samples, plan);
  return blocks.map((block, i) => {
    const next = blocks[i + 1];
    const rest = next ? samples.filter((s) => s.hr !== null && s.t > block.end && s.t < next.start + 5).map((s) => s.hr!) : [];
    return { ...block, recovery: rest.length && block.peakHr ? block.peakHr - Math.min(...rest) : null };
  });
}
