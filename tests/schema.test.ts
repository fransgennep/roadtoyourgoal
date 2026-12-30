import { describe, expect, it } from 'vitest';
import { parseStructure } from '../src/domain/garmin/blocks';
import { plannedTitle, qualityKm, raceWeek, testWeeks } from '../src/domain/load';
import { easyPace, expectedPace, raceTime, trainingLevel, vdot } from '../src/domain/pace';
import { generateWeek, shortLabel } from '../src/domain/plan';
import { testDistance } from '../src/domain/test-run';
import { formatTime, parseTime } from '../src/domain/time';
import type { Profile } from '../src/domain/types';
import { RACE_PROGRAMS, type RaceDistance } from '../src/domain/workouts';

const profileFor = (distanceKm: number, targetTime: string, currentKm: number, longestKm: number, slower = 1.05): Profile => ({
  raceTitle: '', pr10k: formatTime(raceTime(vdot(distanceKm, parseTime(targetTime) * slower), 10)), startDate: '2026-11-30', goalType: 'time',
  distanceKm, targetTime, terrain: 'road', weeks: RACE_PROGRAMS[distanceKm as RaceDistance].weeks, currentKm, longestKm,
  schedule: ['rust', 'interval', 'duurloop', 'rust', 'tempoloop', 'rust', 'duurloop'],
});
const minutes = (p: Profile, week: number, type: 'interval' | 'tempo', title: string) => {
  const plan = parseStructure(title)!;
  return (plan.repeats * (plan.seconds ?? (plan.metres! / 1000) * expectedPace(p, week, type, title)!)) / 60;
};
const all = Object.entries(RACE_PROGRAMS).flatMap(([km, { targetTimes }]) => targetTimes.map((time) => [Number(km), time] as const));

describe.each(all)('%s km in %s', (km, time) => {
  it.each([[0, 0], [25, 10], [60, 22]])('vanaf %s km per week', (currentKm, longestKm) => {
    const p = profileFor(km, time, currentKm, longestKm), weeks = Array.from({ length: p.weeks }, (_, i) => raceWeek(p, i + 1));
    const last = weeks.length, easy = easyPace(trainingLevel(p, 1).used).middle;
    weeks.forEach((w, i) => {
      const where = `week ${i + 1}: ${JSON.stringify(w)}`;
      expect(plannedTitle(w.interval), where).toBe(w.interval);
      expect(plannedTitle(w.tempo), where).toBe(w.tempo);
      // Een testloop vervangt de interval en heeft zijn eigen lengte.
      const test = testDistance(w.interval);
      expect(!!test, where).toBe(testWeeks(last).includes(i + 1));
      if (test) expect(test, where).toBeLessThanOrEqual(Math.max(3, longestKm));
      const fast = test ? 20 : minutes(p, i + 1, 'interval', w.interval), tempo = minutes(p, i + 1, 'tempo', w.tempo);
      expect(fast, where).toBeGreaterThanOrEqual(6);
      expect(fast, where).toBeLessThanOrEqual(42);
      expect(tempo, where).toBeGreaterThanOrEqual(9);
      expect(tempo, where).toBeLessThanOrEqual(/M-tempo/.test(w.tempo) ? 92 : 48);
      expect((w.longKm * easy) / 60, where).toBeLessThanOrEqual(185);
      expect(w.easyKm, where).toBeLessThanOrEqual(Math.max(w.longKm, 1260 / easy + 0.5, 3));
      // Rustig opbouwen: na een gewone week hoogstens 10% erbij.
      const before = weeks[i - 1];
      if (before && i % 4 !== 0) expect(w.weekKm / before.weekKm, where).toBeLessThan(1.1);
    });
    // Met normale omvang klopt ook de optelsom van de losse trainingen, inclusief in- en uitlopen.
    if (currentKm > 25) weeks.forEach((w, i) => {
      const total = w.longKm + w.easyKm + qualityKm(p, i + 1, 'interval', w.interval) + qualityKm(p, i + 1, 'tempo', w.tempo);
      expect(total / w.weekKm, `week ${i + 1}: ${total} ${JSON.stringify(w)}`).toBeLessThan(1.2);
    });
    const peak = Math.max(...weeks.map((w) => w.weekKm));
    expect(weeks[last - 1]!.weekKm / peak).toBeCloseTo(0.45, 1);
    expect(peak).toBeLessThanOrEqual(Math.max(currentKm, 16) * 1.41);
  });
});

it('de een krijgt een ander schema dan de ander', () => {
  const fast = raceWeek(profileFor(5, '18:00', 50, 14), 5), slow = raceWeek(profileFor(5, '35:00', 12, 5), 5);
  expect(fast.weekKm).toBeGreaterThan(slow.weekKm * 2);
  expect(fast.interval).toMatch(/km$/);
  expect(slow.interval).toMatch(/min$/);
});

it('het schema bewaart de training zelf', () => {
  const p = profileFor(10, '40:00', 36, 15), week = generateWeek(p, 3, '2026-12-01T10:00:00.000Z'), load = raceWeek(p, 3);
  expect(week[1]).toEqual([load.interval]);
  expect(week[4]).toEqual([load.tempo]);
  expect(week[6]).toEqual([`${load.longKm} km rustig`]);
});

it('oude schema’s houden hun eigen trainingen', () => {
  expect(plannedTitle('8 × 2 min @ 3:55/km')).toBeUndefined();
  expect(plannedTitle('8 × 2 min stevig / 1 min rustig')).toBeUndefined();
});

it('korte omschrijving voor het weekoverzicht', () => {
  const run = (core: string) => shortLabel(`Run-walk opbouw: 5 min wandelen + ${core} + 5 min wandelen`);
  expect(run('6 × (1,5 min rustig hardlopen / 2 min wandelen)')).toBe('6 × 1,5 min hardlopen, 2 min wandelen');
  expect(run('25 min rustig hardlopen')).toBe('25 min hardlopen');
  expect(shortLabel('10 km rustig')).toBe('10 km rustig');
  const beginner: Profile = { ...profileFor(5, '30:00', 0, 0), goalType: 'finish', schedule: Array.from({ length: 7 }, () => 'duurloop') };
  for (let week = 1; week <= 14; week++) expect(shortLabel(generateWeek({ ...beginner, weeks: 14 }, week, '2026-12-01T10:00:00.000Z')[0]![0]!)).not.toMatch(/Run-walk|[()]/);
});

it('een geplande interval heeft nooit snelle delen van 5 minuten of langer', () => {
  for (const km of [5, 10, 21.1, 42.2] as RaceDistance[]) for (const time of RACE_PROGRAMS[km].targetTimes) for (const current of [12, 35, 60]) {
    const p = profileFor(km, time, current, 10);
    for (let week = 1; week <= p.weeks; week++) {
      const { interval } = raceWeek(p, week), plan = parseStructure(interval)!;
      if (/testloop/.test(interval)) continue;
      const seconds = plan.seconds ?? (plan.metres! / 1000) * expectedPace(p, week, 'interval', interval)!;
      expect(seconds, `${km} km in ${time}, week ${week}: ${interval}`).toBeLessThan(300);
      expect(plan.repeats).toBeGreaterThanOrEqual(3);
    }
  }
});
