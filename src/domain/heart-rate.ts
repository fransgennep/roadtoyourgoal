export interface HeartRatePoint {
  /** Seconden of milliseconden. */
  time: number;
  hr: number;
}

const zoneOf = (percent: number) => (percent < 50 ? 0 : percent < 60 ? 1 : percent < 70 ? 2 : percent < 80 ? 3 : percent < 90 ? 4 : 5);

/** Tijd per hartslagzone (0 = onder zone 1). `null` bij minder dan een minuut aan bruikbare metingen. */
export function heartRateZones(points: readonly HeartRatePoint[], maxHr: number) {
  const valid = points.filter((p) => Number.isFinite(p.time) && p.hr > 30 && p.hr < 240).sort((a, b) => a.time - b.time);
  if (valid.length < 2 || !(maxHr > 0)) return null;
  const scale = Math.abs(valid[0]!.time) > 1e11 ? 1000 : 1;
  const seconds = [0, 0, 0, 0, 0, 0];
  for (let i = 1; i < valid.length; i++) {
    const previous = valid[i - 1]!;
    const elapsed = (valid[i]!.time - previous.time) / scale;
    // Gaten in de meting (pauze, signaalverlies) niet meetellen.
    if (elapsed > 0 && elapsed <= 15) seconds[zoneOf((100 * previous.hr) / maxHr)]! += elapsed;
  }
  const measured = seconds.reduce((a, b) => a + b, 0);
  return measured < 60 ? null : { seconds, measured };
}
