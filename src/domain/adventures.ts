export interface AdventureEntry {
  km: number;
  category: string;
  recordedAt: string;
}

export interface Adventure {
  enabled: boolean;
  startedAt: string;
  entries: Record<string, AdventureEntry>;
}

/** Tussenpunten: de lengte is een benadering, geen echte wegroute. */
export const ROUTE = {
  name: 'Nijmegen → Parijs',
  points: [[51.8426, 5.8528], [51.59, 5.38], [51.05, 4.48], [50.85, 4.35], [50.47, 3.96], [49.9, 2.3], [49.43, 2.08], [48.8566, 2.3522]] as const,
};

const RAD = Math.PI / 180;
export const ROUTE_KM = ROUTE.points.slice(1).reduce((sum, [lat, lon], i) => {
  const [lat0, lon0] = ROUTE.points[i]!;
  const h = Math.sin(((lat - lat0) * RAD) / 2) ** 2
    + Math.cos(lat0 * RAD) * Math.cos(lat * RAD) * Math.sin(((lon - lon0) * RAD) / 2) ** 2;
  return sum + 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}, 0);

/** Accepteert "8,5" en "8.5"; `null` als het geen afstand tussen 0 en 1000 km is. */
export function parseDistance(value: string | number): number | null {
  const km = Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(km) && km > 0 && km <= 1000 ? km : null;
}

export function adventureProgress(adventure: Adventure) {
  const km = Object.values(adventure.entries).reduce((sum, e) => sum + (Number(e.km) || 0), 0);
  return { km, fraction: Math.min(1, km / ROUTE_KM) };
}
