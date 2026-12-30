import { parseStructure } from './garmin/blocks';
import { easyPace, expectedPace, raceTime, trainingLevel } from './pace';
import { testTitle } from './test-run';
import type { Profile, QualityType } from './types';
import { TEMPO_FROM_MINUTES, programTitle, workoutGuide, type RaceDistance } from './workouts';

/**
 * Hoeveel je loopt bij een tijdsdoel: weekomvang, lange duurloop en de zwaarte van interval en tempo.
 * Alles volgt uit wat de loper nu loopt en uit zijn eigen tempo. Grenzen staan in minuten, want een uur
 * lopen is voor iedereen ongeveer even zwaar en tien kilometer niet. Het zijn vuistregels.
 */
const GUIDE: Record<RaceDistance, { weekMinutes: number; longMinutes: number; longKm: number; longShare: number }> = {
  5: { weekMinutes: 210, longMinutes: 80, longKm: 13, longShare: 0.4 },
  10: { weekMinutes: 270, longMinutes: 100, longKm: 17, longShare: 0.4 },
  21.1: { weekMinutes: 330, longMinutes: 135, longKm: 21, longShare: 0.45 },
  42.2: { weekMinutes: 420, longMinutes: 180, longKm: 32, longShare: 0.5 },
};
/** Afbouwen in de laatste twee weken: minder kilometers, zelfde tempo. */
const TAPER = [0.65, 0.45] as const;

const RUNNING = ['duurloop', 'interval', 'tempoloop'];
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
const comma = (n: number) => String(n).replace('.', ',');

/** Weken met een testloop: elke vierde week, tot het afbouwen begint. */
export const testWeeks = (last: number) => Array.from({ length: Math.floor((last - 2) / 4) }, (_, i) => (i + 1) * 4);

/** Kort genoeg om van te herstellen, lang genoeg om iets te zeggen over het doel. */
export function testKm(p: Profile): number {
  if (p.distanceKm <= 5) return 3;
  if (p.longestKm < 5) return 3;
  return p.distanceKm > 10 && p.longestKm >= 12 && raceTime(trainingLevel(p, 1).used, 10) <= 3300 ? 10 : 5;
}

export interface WeekLoad {
  weekKm: number;
  longKm: number;
  /** Elke andere rustige duurloop in deze week. */
  easyKm: number;
  interval: string;
  tempo: string;
}

export function raceWeek(p: Profile, week: number): WeekLoad {
  const distance = p.distanceKm as RaceDistance, guide = GUIDE[distance], last = p.weeks;
  const easy = easyPace(trainingLevel(p, week).used).middle, easyStart = easyPace(trainingLevel(p, 1).used).middle;
  const count = (c: string) => p.schedule.filter((x) => x === c).length;
  const runs = p.schedule.filter((c) => RUNNING.includes(c)).length;

  const taper = week > last - 2 ? TAPER[week - last + 1]! : null;
  // Elke vierde week rustiger, behalve vlak voor het afbouwen.
  const isRecovery = (w: number) => w % 4 === 0 && w < last - 2;
  let step = -1;
  for (let w = 1; w <= Math.min(week, last - 2); w++) if (!isRecovery(w)) step++;
  const factor = taper ?? (isRecovery(week) ? 0.8 : 1);

  const start = Math.max(p.currentKm, runs * 4);
  const peak = Math.max(start, Math.min(start * 1.4, (guide.weekMinutes * 60) / easyStart));
  const full = Math.min(peak, start * 1.06 ** step);

  const longLimit = Math.min(guide.longKm, (guide.longMinutes * 60) / easyStart);
  const longStart = clamp(p.longestKm || start * 0.3, 5, longLimit);
  const share = Math.max(guide.longShare, 1 / Math.max(1, runs) + 0.12);
  const long = Math.min(longLimit, longStart + step * Math.max(1, longStart * 0.08), Math.max(longStart, full * share));

  const weekKm = full * factor;
  const both = p.schedule.includes('interval') && p.schedule.includes('tempoloop');
  const minutes = (weekKm * easy) / 60;
  const test = testWeeks(last).includes(week) ? testTitle(testKm(p)) : null, hasInterval = p.schedule.includes('interval');
  // Naast een testloop hoort alleen een licht tempo; naast een lang stuk op wedstrijdtempo een korte interval.
  const tempo = test && hasInterval ? `${Math.round(clamp(minutes * 0.05, 10, 15))} min licht tempo` : test ?? tempoTitle(p, week, clamp(minutes * (both ? 0.1 : 0.12), taper ? 10 : 15, 40), weekKm);
  const atRacePace = both && /\bH?M-tempo/.test(tempo);
  const interval = (hasInterval && test) || intervalTitle(p, week, clamp(minutes * (atRacePace ? 0.05 : both ? 0.08 : 0.1), taper || atRacePace ? 8 : 13, 35));

  const quality = count('interval') * qualityKm(p, week, 'interval', interval) + count('tempoloop') * qualityKm(p, week, 'tempo', tempo);
  const others = Math.max(0, count('duurloop') - 1), shortest = Math.max(3, 1200 / easy);
  // Alles samen blijft binnen de omvang van de week. De lange duurloop geeft als eerste mee,
  // maar wordt niet veel korter dan de loper gewend is.
  const room = weekKm - quality - others * shortest;
  const longKm = Math.max(3, half(Math.min(long * factor, Math.max(room, weekKm * 0.33, longStart * 0.9 * factor))));
  const easyKm = half(clamp((weekKm - longKm - quality) / Math.max(1, others), shortest, Math.max(shortest, Math.min(longKm * 0.75, 4500 / easy))));
  return { weekKm, longKm, easyKm, interval, tempo };
}

const half = (km: number) => Math.round(km * 2) / 2;

/** Snelle delen, ongeveer 25 minuten in- en uitlopen, en dribbelen tussen de herhalingen (standaard twee minuten). */
export function qualityKm(p: Profile, week: number, type: QualityType, title: string): number {
  const plan = parseStructure(title), easy = easyPace(trainingLevel(p, week).used).middle;
  if (!plan) return 8;
  const fast = plan.repeats * (plan.metres ? plan.metres / 1000 : plan.seconds! / (expectedPace(p, week, type, title) ?? easy));
  return fast + ((25 + (plan.repeats - 1) * (workoutGuide(title)?.recovery ?? 2)) * 60) / (easy * 1.05);
}

const REP_METRES = [1200, 1000, 800, 600, 400], REP_MINUTES = [4, 3, 2, 1.5];

/**
 * De vorm (kort of lang) komt uit het programma, het aantal herhalingen uit de belastbaarheid.
 * Wie langzamer loopt dan ongeveer 5:00/km krijgt minuten in plaats van meters: 1 km duurt dan zo lang
 * dat het een andere training wordt.
 */
function intervalTitle(p: Profile, week: number, minutes: number): string {
  const form = parseStructure(programTitle(p.distanceKm as RaceDistance, 'interval', week, p.weeks)!)!;
  const paceOf = (metres: number) => expectedPace(p, week, 'interval', `5 x ${metres} m`)!;
  const byTime = form.seconds !== null || expectedPace(p, 1, 'interval', '5 x 1 km')! > 300;
  const wanted = form.seconds !== null ? form.seconds / 60 : byTime ? (form.metres! / 1000) * 4.2 : form.metres!;
  const sizes = byTime ? REP_MINUTES : REP_METRES;
  const lasts = (size: number) => (byTime ? size : (size / 1000) * paceOf(size) / 60);
  const nearest = sizes.reduce((best, x) => (Math.abs(x - wanted) < Math.abs(best - wanted) ? x : best));
  // Te lange herhalingen voor deze loper: kies een kortere, zodat het een interval blijft en er minstens drie passen.
  const fits = (size: number) => lasts(size) < TEMPO_FROM_MINUTES && 3 * lasts(size) <= minutes * 1.25;
  const size = sizes.find((x) => x <= nearest && fits(x)) ?? sizes.at(-1)!;
  const repeats = clamp(Math.round(minutes / lasts(size)), 3, 12);
  if (byTime) return `${repeats} x ${size < 2 ? `${size * 60} sec` : `${size} min`}`;
  return `${repeats} x ${size >= 1000 ? `${comma(size / 1000)} km` : `${size} m`}`;
}

function tempoTitle(p: Profile, week: number, minutes: number, weekKm: number): string {
  const title = programTitle(p.distanceKm as RaceDistance, 'tempo', week, p.weeks)!, form = parseStructure(title)!;
  const race = title.match(/\b(HM|M)-tempo/)?.[1];
  if (race) {
    // Wedstrijdtempo is rustiger dan een gewone tempoloop en mag dus langer duren.
    const pace = raceTime(trainingLevel(p, week).used, p.distanceKm) / p.distanceKm;
    const total = Math.min((form.repeats * form.metres!) / 1000, ((race === 'M' ? 90 : 45) * 60) / pace, weekKm * (race === 'M' ? 0.28 : 0.2));
    const each = Math.max(2, Math.floor(total / form.repeats));
    return `${form.repeats > 1 ? `${form.repeats} x ` : ''}${each} km ${race}-tempo`;
  }
  if (/licht/.test(title)) return `${Math.round(clamp(minutes, 10, 15))} min licht tempo`;
  if (form.repeats > 1) {
    // Met pauzes kun je iets meer aan. Een deel van minder dan vijf minuten is geen tempoloop meer.
    const total = minutes * 1.15, repeats = total / form.repeats >= 5 ? form.repeats : 2;
    return `${repeats} x ${Math.max(5, Math.round(total / repeats))} min`;
  }
  return `${Math.max(10, Math.round(minutes / 5) * 5)} min ${/progressief/.test(title) ? 'progressief' : 'tempo'}`;
}

/** De training die in het schema zelf staat. Oudere schema's bewaren alleen een algemene omschrijving. */
export const plannedTitle = (label: string | undefined): string | undefined =>
  label && !/@|stevig/.test(label) && parseStructure(label) ? label : undefined;
