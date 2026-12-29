import { describe, expect, it } from 'vitest';
import * as actions from '../src/data/actions';
import { emptyDocument } from '../src/data/document';
import { runItems } from '../src/data/library';
import { getProfile, getTests, getWeek } from '../src/data/read';
import { qualityWorkout, raceTime, trainingLevel } from '../src/domain/pace';
import { estimate, expectedTestTime, predict, standing, testTitle, type TestRun } from '../src/domain/test-run';
import type { Profile } from '../src/domain/types';

const NOW = '2026-12-28T20:00:00.000Z', TODAY = '2026-12-28';
const profile: Profile = { raceTitle: 'Sub 40', pr10k: '43:10', startDate: '2026-11-30', goalType: 'time', distanceKm: 10, targetTime: '40:00', terrain: 'road', weeks: 10, currentKm: 30, longestKm: 15, schedule: ['plyometrisch', 'duurloop', 'interval', 'rust', 'kracht', 'plyometrisch', 'duurloop'] };
const run = (changes: Partial<TestRun> = {}): TestRun => ({ date: '2026-12-22', km: 3, seconds: 700, place: 'treadmill', incline: 2, allOut: true, note: '', use: true, ...changes });
const time = (p: Profile, week: number) => raceTime(trainingLevel(p, week).used, 10);
const planned = () => actions.generatePlan(actions.saveProfile(emptyDocument(), profile), 'all', TODAY, NOW);

describe('omrekenen', () => {
  it('verwachting en uitslag zijn elkaars omgekeerde', () => {
    for (const km of [3, 5, 10]) for (const place of ['road', 'treadmill'] as const) {
      const test = run({ km, place, incline: 3 }), { level } = estimate({ ...test, seconds: km * 240 });
      expect(expectedTestTime(level, test)).toBeCloseTo(km * 240, 0);
    }
  });
  it('meer helling is meer waard, en 1% is gelijk aan buiten', () => {
    const at = (incline: number) => predict(run({ incline }), 10).middle;
    expect(at(2)).toBeLessThan(at(1));
    expect(at(0)).toBeGreaterThan(at(1));
    expect(at(1)).toBeCloseTo(predict(run({ place: 'road' }), 10).middle, 5);
  });
  it('een langere test is zekerder', () => {
    const width = (km: number) => { const r = predict(run({ km, seconds: km * 240, place: 'road' }), 10); return (r.slow - r.fast) / r.middle; };
    expect(width(3)).toBeGreaterThan(width(5));
    expect(width(5)).toBeGreaterThan(width(10));
  });
  it('3 km in 11:40 op 2% past bij ruim 41 minuten, niet zeker onder de 42', () => {
    const { middle, fast, slow } = predict(run(), 10);
    expect(middle).toBeGreaterThan(41 * 60);
    expect(middle).toBeLessThan(42 * 60);
    expect(fast).toBeLessThan(42 * 60);
    expect(slow).toBeGreaterThan(42 * 60);
  });
  it('oordeel', () => {
    expect([680, 700, 720].map((seconds) => standing(run({ seconds }), 700))).toEqual(['ahead', 'on', 'behind']);
    expect(standing(run({ seconds: 720, allOut: false }), 700)).toBe('unclear');
  });
});

describe('effect op het schema', () => {
  const withTests = (...tests: TestRun[]) => ({ ...profile, tests });
  it('verschuift het niveau vanaf die week, en niet ervoor', () => {
    const tested = withTests(run());
    expect(time(tested, 3)).toBeCloseTo(time(profile, 3), 5);
    expect(time(tested, 5)).toBeLessThan(time(profile, 5));
    // Een korte test telt gedeeltelijk: niet verder dan de uitslag zelf.
    expect(time(tested, 4)).toBeGreaterThan(predict(run(), 10).middle);
  });
  it('kan ook rustiger worden, en telt niet mee als dat is uitgezet', () => {
    expect(time(withTests(run({ seconds: 780 })), 5)).toBeGreaterThan(time(profile, 5));
    expect(time(withTests(run({ seconds: 780, allOut: false })), 5)).toBeCloseTo(time(profile, 5), 5);
    expect(time(withTests(run({ use: false })), 5)).toBeCloseTo(time(profile, 5), 5);
  });
  it('10 km buiten bepaalt het niveau helemaal, en geeft een niveau als dat nog onbekend was', () => {
    const race = run({ km: 10, seconds: 2500, place: 'road' });
    expect(time(withTests(race), 4)).toBeCloseTo(2500, -1);
    expect(time({ ...withTests(race), pr10k: '' }, 4)).toBeCloseTo(2500, -1);
  });
  it('een test van lang voor het schema telt niet', () => expect(time(withTests(run({ date: '2026-09-01' })), 5)).toBeCloseTo(time(profile, 5), 5));
});

describe('bewaren en plannen', () => {
  it('bewaart, wijzigt en verwijdert, zonder het profiel te vervuilen', () => {
    let doc = actions.saveTest(planned(), run(), TODAY);
    expect(getTests(doc)).toEqual([run()]);
    doc = actions.saveProfile(doc, getProfile(doc)!);
    expect(doc.profile).not.toHaveProperty('tests');
    doc = actions.saveTest(doc, run({ date: '2026-12-23' }), TODAY, '2026-12-22');
    expect(getTests(doc).map((x) => x.date)).toEqual(['2026-12-23']);
    expect(getTests(actions.removeTest(doc, '2026-12-23'))).toEqual([]);
  });
  it('weigert onmogelijke invoer', () => {
    expect(() => actions.saveTest(planned(), run({ seconds: 70 }), TODAY)).toThrow('Controleer');
    expect(() => actions.saveTest(planned(), run({ date: '2027-01-05' }), TODAY)).toThrow('datum');
    expect(() => actions.saveTest(planned(), run({ incline: 40 }), TODAY)).toThrow('helling');
  });
  it('staat vanzelf in een nieuw schema en is in te plannen in een ander', () => {
    const doc = planned(), quality = (d: typeof doc, week: number) => getWeek(d, week, TODAY)[2]!.trainings[0]!.quality!;
    expect(quality(doc, 8).title).toBe(testTitle(5));
    expect(quality(doc, 6).title).not.toContain('testloop');
    expect(quality(actions.planTest(doc, 6, 3, NOW), 6).title).toBe(testTitle(3));
    expect(runItems(doc, 'interval').some((x) => x.title.includes('testloop'))).toBe(false);
  });
  it('richttempo is het tempo dat je over die afstand kunt, los van beoordelingen', () => {
    const bad = ['01', '02', '03'].map((d) => ({ rating: 'red' as const, runType: 'interval' as const, savedAt: `2026-12-${d}T10:00:00.000Z` }));
    const { target, schema } = qualityWorkout(profile, 8, 'interval', bad, testTitle(5));
    expect(target).toEqual(schema);
    expect((target!.fast + target!.slow) / 2).toBeCloseTo(raceTime(trainingLevel(profile, 8).used, 5) / 5, -1);
  });
});
