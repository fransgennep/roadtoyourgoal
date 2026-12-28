import type { SupabaseClient } from '@supabase/supabase-js';
import { isIncomplete, kilometreSplits, thinOut, toSamples, type Sample, type Split } from '../domain/garmin/series';
import { today } from '../domain/calendar';
import { isObject } from './document';

export interface GarminSummary {
  id: string;
  name: string;
  /** jjjj-mm-dd */
  date: string;
  km: number;
  seconds: number;
  hr: number | null;
  maxHr: number | null;
  /** Bijvoorbeeld "running". Leeg als het onbekend is. */
  type: string;
  stored: boolean;
}

export interface GarminActivity extends GarminSummary {
  samples: Sample[];
  laps: Split[];
  /** Zonegrenzen uit Garmin, als die bekend zijn. */
  zones: { low: number; high: number }[] | null;
}

const number = (x: unknown): number | null => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter(isObject) : []);

function summaryFromGarmin(raw: Record<string, unknown>): GarminSummary | null {
  const d = isObject(raw.summaryDTO) ? raw.summaryDTO : raw;
  const pick = (name: string) => d[name] ?? raw[name];
  const id = String(raw.activityId ?? raw.id ?? d.activityId ?? '');
  const start = new Date(String(pick('startTimeLocal') ?? pick('startTimeGMT') ?? '').replace(' ', 'T'));
  if (!id || Number.isNaN(+start)) return null;
  const type = isObject(raw.activityType) ? raw.activityType.typeKey : isObject(raw.activityTypeDTO) ? raw.activityTypeDTO.typeKey : raw.activityType;
  return {
    id, name: String(raw.activityName ?? raw.name ?? 'Garmin-training'), date: today(start), km: (number(pick('distance')) ?? 0) / 1000,
    seconds: number(pick('movingDuration')) ?? number(pick('duration')) ?? 0, hr: number(pick('averageHR')), maxHr: number(pick('maxHR')), type: String(type ?? ''), stored: false,
  };
}

/** Meetpunten uit het Garmin-antwoord. `metricDescriptors` vertelt welke kolom wat is; `metricsIndex` is daarbij leidend. */
export function pointsFromGarmin(extended: unknown): Record<string, number | null>[] {
  const charts = isObject(extended) && isObject(extended.charts) ? extended.charts : {};
  const names = list(charts.metricDescriptors).map((m, i) => ({ name: String(m.key ?? m.name ?? '').toLowerCase(), column: number(m.metricsIndex) ?? i }));
  const index = (...options: string[]) => {
    for (const option of options) {
      const found = names.find(({ name }) => name.includes(option));
      if (found) return found.column;
    }
    return -1;
  };
  const columns = {
    time: index('timestamp', 'elapsedduration', 'elapsedtime', 'movingduration'), speed: index('directspeed', 'speed'), hr: index('heartrate', 'heart_rate'),
    distance: index('sumdistance', 'distance'), lat: index('latitude'), lon: index('longitude'),
  };
  return list(charts.activityDetailMetrics).map((row) => {
    const metrics = Array.isArray(row.metrics) ? row.metrics : [];
    return Object.fromEntries(Object.entries(columns).map(([name, i]) => [name, i < 0 ? null : number(metrics[i])]));
  });
}

/** Ronden van het horloge, waar Garmin ze ook heeft neergezet. */
export function lapsFromGarmin(...sources: unknown[]): Split[] {
  for (const source of sources) {
    if (!isObject(source)) continue;
    const d = isObject(source.detail) ? source.detail : source;
    const groups = list(d.splitSummaries).flatMap((g) => list(g.splitData ?? g.splits));
    for (const rows of [list(d.lapDTOs), list(d.laps), list(isObject(d.splits) ? d.splits.lapDTOs : null), groups]) {
      const laps = rows.map((x) => ({
        distance: number(x.distance ?? x.totalDistance) ?? 0, seconds: number(x.duration ?? x.movingDuration ?? x.elapsedDuration) ?? 0, hr: number(x.averageHR ?? x.averageHeartRate),
      })).filter((x) => x.distance > 0 && x.seconds > 0);
      if (laps.length) return laps.slice(0, 200);
    }
  }
  return [];
}

function zoneList(raw: unknown): Record<string, unknown>[] {
  const all = list(isObject(raw) ? raw.zones : raw);
  const running = all.find((x) => /run/i.test(JSON.stringify(x.sport ?? x.sportType ?? ''))) ?? all[0];
  const nested = running && (running.zones ?? running.heartRateZones);
  return nested ? list(nested) : all;
}

export function readZones(raw: unknown): GarminActivity['zones'] {
  // Garmin geeft per sport de ondergrens van elke zone: zone1Floor tot en met zone5Floor.
  const sports = list(raw).filter((x) => number(x.zone1Floor) !== null);
  const sport = sports.find((x) => /run/i.test(String(x.sport))) ?? sports.find((x) => /default/i.test(String(x.sport))) ?? sports[0];
  if (sport) {
    const floors = [1, 2, 3, 4, 5].map((n) => number(sport[`zone${n}Floor`]) ?? NaN);
    const top = number(sport.maxHeartRateUsed) ?? floors[4]! + 20;
    if (floors.every((low, i) => low > (floors[i - 1] ?? 0))) return floors.map((low, i) => ({ low, high: floors[i + 1] ?? top }));
  }
  const zones = zoneList(raw).map((z) => ({
    low: number(z.minHeartRate ?? z.minHR ?? z.lowerLimit ?? z.low ?? z.from ?? z.min) ?? NaN, high: number(z.maxHeartRate ?? z.maxHR ?? z.upperLimit ?? z.high ?? z.to ?? z.max) ?? NaN,
  }));
  return zones.length === 5 && zones.every((z, i) => z.high > z.low && (i === 0 || z.low > zones[i - 1]!.low)) ? zones : null;
}

export function isRunningActivity({ km, seconds, name }: Pick<GarminSummary, 'km' | 'seconds' | 'name'>): boolean {
  const speed = seconds > 0 ? km / (seconds / 3600) : 0;
  return speed >= 6.5 && speed <= 22 && !/fiets|cycl|bik|ride|wandel|walk|zwem|swim|roei|row/i.test(name);
}

/** Haalt Garmin-gegevens op en bewaart ze. Alles gaat over het eigen account van de gebruiker. */
export class Garmin {
  constructor(private readonly client: SupabaseClient, private readonly userId: string, private readonly url: string, private readonly key: string) {}

  private async call(name: 'garmin-personal' | 'garmin-extended', body: object): Promise<unknown> {
    const { data } = await this.client.auth.getSession();
    if (!data.session) throw new Error('Log opnieuw in om Garmin te gebruiken.');
    const response = await fetch(`${this.url}/functions/v1/${name}`, {
      method: 'POST', headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: this.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const answer: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new Error(`Garmin gaf geen gegevens (${response.status})${isObject(answer) && (answer.error ?? answer.message) ? `: ${String(answer.error ?? answer.message)}` : ''}.`);
    return answer;
  }

  async stored(): Promise<GarminSummary[]> {
    const { data, error } = await this.client.from('garmin_activities').select('garmin_activity_id,activity_name,started_at,distance_m,duration_s,average_hr,max_hr')
      .eq('user_id', this.userId).order('started_at', { ascending: false }).limit(60);
    if (error) throw new Error(`Garmin-trainingen laden mislukt: ${error.message}`);
    return data.map((r) => ({
      id: String(r.garmin_activity_id), name: String(r.activity_name ?? 'Garmin-training'), date: today(new Date(r.started_at)), km: (r.distance_m ?? 0) / 1000,
      seconds: r.duration_s ?? 0, hr: r.average_hr, maxHr: r.max_hr, type: '', stored: true,
    }));
  }

  /** De lijst rechtstreeks uit Garmin Connect. */
  async recent(): Promise<GarminSummary[]> {
    const answer = await this.call('garmin-personal', { action: 'list' });
    const rows = isObject(answer) ? list(answer.activities ?? answer.results) : list(answer);
    return rows.map(summaryFromGarmin).filter((x) => x !== null);
  }

  /** De activiteit die bij een dag hoort, of `null`. */
  async linked(date: string): Promise<GarminActivity | null> {
    const { data, error } = await this.client.from('garmin_training_links').select('garmin_activity_id').eq('user_id', this.userId).eq('training_date', date).maybeSingle();
    if (error) throw new Error(`Garmin-koppeling laden mislukt: ${error.message}`);
    if (!data) return null;
    const summary = (await this.stored()).find((x) => x.id === String(data.garmin_activity_id));
    return summary ? this.load(summary) : null;
  }

  /** Afstand van de gekoppelde lopen, per dag. Bewaarde activiteiten hebben geen soort; het tempo sluit wandelen en fietsen uit. */
  async linkedRuns(): Promise<Map<string, number>> {
    const [links, activities] = await Promise.all([this.client.from('garmin_training_links').select('training_date,garmin_activity_id').eq('user_id', this.userId), this.stored()]);
    if (links.error) throw new Error(`Garmin-koppelingen laden mislukt: ${links.error.message}`);
    const known = new Map(activities.map((x) => [x.id, x]));
    return new Map(links.data.flatMap((x) => {
      const activity = known.get(String(x.garmin_activity_id));
      return activity && isRunningActivity(activity) ? [[String(x.training_date), activity.km] as const] : [];
    }));
  }

  async link(date: string, chosen: GarminSummary): Promise<GarminActivity> {
    const summary = chosen.stored ? chosen : await this.import(chosen);
    const activity = await this.load(summary);
    const { error } = await this.client.from('garmin_training_links').upsert({ user_id: this.userId, training_date: date, garmin_activity_id: summary.id }, { onConflict: 'user_id,training_date' });
    if (error) throw new Error(`Koppelen mislukt: ${error.message}`);
    return activity;
  }

  private async import(chosen: GarminSummary): Promise<GarminSummary> {
    const detail = await this.call('garmin-personal', { action: 'detail', activityId: chosen.id });
    const summary = (isObject(detail) && summaryFromGarmin(detail)) || chosen;
    const raw = isObject(detail) ? (isObject(detail.summaryDTO) ? detail.summaryDTO : detail) : {};
    const start = new Date(String(raw.startTimeLocal ?? raw.startTimeGMT ?? '').replace(' ', 'T'));
    const { error } = await this.client.from('garmin_activities').upsert({
      user_id: this.userId, garmin_activity_id: summary.id, activity_name: summary.name, started_at: (Number.isNaN(+start) ? new Date(`${chosen.date}T12:00:00`) : start).toISOString(),
      distance_m: summary.km * 1000, duration_s: summary.seconds, average_pace_s_per_km: summary.km > 0 ? summary.seconds / summary.km : null, average_hr: summary.hr, max_hr: summary.maxHr,
    }, { onConflict: 'user_id,garmin_activity_id' });
    if (error) throw new Error(`Training opslaan mislukt: ${error.message}`);
    return { ...summary, stored: true };
  }

  private async load(summary: GarminSummary): Promise<GarminActivity> {
    const { data, error } = await this.client.from('garmin_activity_extras').select('route_points,split_data,zone_settings').eq('user_id', this.userId).eq('garmin_activity_id', summary.id).maybeSingle();
    if (error) throw new Error(`Meetgegevens laden mislukt: ${error.message}`);
    const saved = { ...summary, samples: toSamples(data?.route_points), laps: list(data?.split_data) as unknown as Split[], zones: readZones(data?.zone_settings) };
    if (saved.samples.length && !isIncomplete(saved.samples, summary.seconds)) return saved;
    try {
      return await this.fetchDetails(summary);
    } catch (problem) {
      // Liever onvolledige gegevens dan niets.
      if (saved.samples.length) return saved;
      throw problem;
    }
  }

  private async fetchDetails(summary: GarminSummary): Promise<GarminActivity> {
    const extended = await this.call('garmin-extended', { activityId: summary.id });
    const points = thinOut(pointsFromGarmin(extended));
    const samples = toSamples(points), garminZones = isObject(extended) ? zoneList(extended.zones).slice(0, 10) : [];
    const laps = lapsFromGarmin(extended);
    const splits = laps.length ? laps : kilometreSplits(samples);
    if (points.length) {
      const { error } = await this.client.from('garmin_activity_extras').upsert({
        user_id: this.userId, garmin_activity_id: summary.id, route_points: points, split_data: splits, zone_settings: garminZones,
      }, { onConflict: 'user_id,garmin_activity_id' });
      if (error) console.warn('Meetgegevens niet bewaard:', error.message);
    }
    return { ...summary, samples, laps: splits, zones: readZones(garminZones) };
  }
}
