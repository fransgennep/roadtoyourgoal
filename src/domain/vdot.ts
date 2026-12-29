/* Formules van Daniels & Gilbert: van een wedstrijdtijd naar een trainingstempo. */
const oxygenCost = (metresPerMin: number) => -4.6 + 0.182258 * metresPerMin + 0.000104 * metresPerMin ** 2;
const sustainableFraction = (min: number) =>
  0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min);

export function vdot(distanceKm: number, seconds: number): number {
  const minutes = seconds / 60;
  return oxygenCost((distanceKm * 1000) / minutes) / sustainableFraction(minutes);
}

export function paceAt(level: number, fraction: number): number {
  const a = 0.000104, b = 0.182258, c = -4.6 - level * fraction;
  return (60_000 * 2 * a) / (-b + Math.sqrt(b * b - 4 * a * c));
}

/** De wedstrijdtijd in seconden die bij een niveau hoort. */
export function raceTime(level: number, distanceKm: number): number {
  let low = distanceKm * 120, high = distanceKm * 900;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (vdot(distanceKm, middle) > level) low = middle; else high = middle;
  }
  return high;
}
