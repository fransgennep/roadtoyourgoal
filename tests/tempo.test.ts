import { describe, expect, it } from 'vitest';
import { correctionHistory, effortText, feedbackCorrection, paceLine, isSprint, qualityWorkout, raceTime, repetitionTime, trainingLevel, vdot } from '../src/domain/pace';
import { formatTime, parseTime } from '../src/domain/time';
import type { Feedback, Profile, QualityType, Rating } from '../src/domain/types';
import { RACE_PROGRAMS, type RaceDistance } from '../src/domain/workouts';

const profileFor = (distanceKm: number, targetTime: string, pr10k: string): Profile => ({
  raceTitle: '', pr10k, startDate: '2026-11-30', goalType: 'time', distanceKm, targetTime, terrain: 'road',
  weeks: RACE_PROGRAMS[distanceKm as RaceDistance].weeks, currentKm: 35, longestKm: 15, schedule: Array.from({ length: 7 }, () => 'rust'),
});
const runner = profileFor(10, '40:00', '42:00');
const work = (title: string, type: QualityType = 'interval', profile = runner) => qualityWorkout(profile, 1, type, [], title);
const pace = (title: string, type?: QualityType, profile?: Profile) => { const { target } = work(title, type, profile); return (target!.fast + target!.slow) / 2; };

describe('hoe korter het snelle deel, hoe sneller', () => {
  it('op afstand', () => {
    const paces = ['6 x 200 m', '6 x 400 m', '6 x 600 m', '6 x 800 m', '6 x 1 km', '4 x 1,5 km', '3 x 2 km', '3 x 3 km'].map((t) => pace(t));
    expect(paces).toEqual([...paces].sort((a, b) => a - b));
    expect(new Set(paces).size).toBe(paces.length);
  });
  it('op tijd, en dat past bij dezelfde duur in meters', () => {
    const paces = ['8 × 1 min', '8 × 2 min', '6 × 3 min', '5 × 5 min', '4 × 8 min'].map((t) => pace(t));
    expect(paces).toEqual([...paces].sort((a, b) => a - b));
    expect(Math.abs(pace('5 × 4 min') - pace('5 x 1 km'))).toBeLessThanOrEqual(2);
  });
  it('12 × 400 m is iets rustiger dan 4 × 400 m', () => expect(pace('12 x 400 m')).toBeGreaterThan(pace('4 x 400 m')));
  it('bij een tempoloop ook', () => {
    const paces = ['3 x 10 min', '20 min tempo', '30 min tempo', '45 min tempo'].map((t) => pace(t, 'tempo'));
    expect(paces).toEqual([...paces].sort((a, b) => a - b));
    expect(paces[0]).toBeGreaterThan(pace('3 x 3 km'));
  });
});

describe('eigen trainingen', () => {
  it('10 × 40 m is een sprint: inspanning in plaats van tempo', () => {
    expect(isSprint('10 × 40 m')).toBe(true);
    expect(work('10 × 40 m').target).toBeNull();
    expect(effortText(work('10 × 40 m'))).toContain('Bijna voluit');
    expect([isSprint('8 × 15 sec'), isSprint('10 × 200 m'), isSprint('5 x 1,2 km'), isSprint('20 min tempo')]).toEqual([true, false, false, false]);
  });
  it('geeft ook de tijd per herhaling', () => {
    expect(repetitionTime(work('12 × 400 m'))).toMatch(/^1:2\d–1:\d\d per 400 m$/);
    expect(repetitionTime(work('3 × 2 km'))).toMatch(/ per 2 km$/);
    expect(repetitionTime(work('8 × 2 min'))).toBeNull();
  });
});

it('een langzamere loper krijgt bij dezelfde afstand een rustigere inspanning', () => {
  const slow = profileFor(10, '75:00', '80:00');
  // Zuurstofverbruik als deel van het maximum, met de formule van Daniels en Gilbert.
  const effort = (p: Profile) => { const v = 60_000 / pace('5 x 1 km', 'interval', p); return (-4.6 + 0.182258 * v + 0.000104 * v * v) / trainingLevel(p, 1).used; };
  expect(effort(slow)).toBeLessThan(effort(runner) - 0.02);
});

describe.each(Object.entries(RACE_PROGRAMS))('alle doeltijden op %s km', (km, program) => {
  const distance = Number(km);
  it.each(program.targetTimes)('%s', (time) => {
    // Iemand die nu 4% langzamer is dan zijn doel.
    const now = vdot(distance, parseTime(time) * 1.04), profile = profileFor(distance, time, formatTime(raceTime(now, 10)));
    for (let week = 1; week <= program.weeks; week++) {
      const level = trainingLevel(profile, week).used, tenK = raceTime(level, 10) / 10;
      const [interval, tempo] = (['interval', 'tempo'] as const).map((type) => qualityWorkout(profile, week, type, []));
      const middle = (w: typeof interval) => (w!.target!.fast + w!.target!.slow) / 2;
      const where = `week ${week}: ${interval!.title} / ${tempo!.title}`;
      expect(middle(interval), where).toBeLessThan(middle(tempo));
      // Nooit absurd: tussen een snelle 400 meter en rustig duurtempo in.
      expect(middle(interval) / tenK, where).toBeGreaterThan(0.86);
      expect(middle(interval) / tenK, where).toBeLessThan(1.06);
      expect(middle(tempo) / tenK, where).toBeGreaterThan(0.98);
      expect(middle(tempo) / tenK, where).toBeLessThan(1.16);
    }
  });
});

describe('de tempolijn beweegt mee met beoordelingen', () => {
  const rate = (...ratings: Rating[]): Feedback[] => ratings.map((rating, i) => ({ rating, runType: 'interval', savedAt: `2026-12-0${i + 1}T10:00:00.000Z` }));
  const seconds = (...ratings: Rating[]) => feedbackCorrection(rate(...ratings), 'interval').seconds;
  it('elke positieve of negatieve beoordeling telt, een patroon telt zwaarder', () => {
    expect([seconds(), seconds('orange'), seconds('green'), seconds('green', 'green'), seconds('green', 'green', 'green', 'green')]).toEqual([0, 0, -1, -2, -5]);
    expect([seconds('red'), seconds('red', 'red'), seconds('red', 'red', 'red')]).toEqual([2, 5, 10]);
    expect(seconds('green', 'green', 'red')).toBe(0);
  });
  it('alleen het deel van die soort schuift op', () => {
    for (const p of paceLine(runner, 3, rate('red', 'red'))) expect(Math.round(p.own - p.schema)).toBe(p.type === 'interval' ? 5 : 0);
  });
  it('de lijn loopt altijd af naar langzamer', () => {
    const own = paceLine(runner, 3, []).map((p) => p.own);
    expect(own).toEqual([...own].sort((a, b) => a - b));
  });
  it('onthoudt de stappen', () => expect(correctionHistory(rate('green', 'green', 'red'), 'interval').map((x) => x.seconds)).toEqual([-1, -2, 0]));
});
