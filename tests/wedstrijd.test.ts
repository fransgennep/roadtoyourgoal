import { describe, expect, it } from 'vitest';
import { finishTraining, generatePlan, saveProfile } from '../src/data/actions';
import { emptyDocument } from '../src/data/document';
import { getWeek, planIsOutdated } from '../src/data/read';
import { parseStructure } from '../src/domain/garmin/blocks';
import { raceWeek, testWeeks } from '../src/domain/load';
import { expectedPace, qualityWorkout, raceTime, trainingLevel } from '../src/domain/pace';
import { generateWeek, isRaceLabel, weekCategories } from '../src/domain/plan';
import { readProfile, validateProfile, weeksFor } from '../src/domain/profile';
import { slotDate } from '../src/domain/calendar';
import type { Profile } from '../src/domain/types';
import { RACE_PROGRAMS, programTitle, type RaceDistance } from '../src/domain/workouts';
import { outlook } from '../src/screens/course';

const NOW = '2026-12-30T10:00:00.000Z', TODAY = '2026-12-30';
const base: Profile = {
  raceTitle: 'Loop', pr10k: '42:00', startDate: '2026-11-30', goalType: 'time', distanceKm: 10, targetTime: '40:00', terrain: 'road', weeks: 10,
  currentKm: 45, longestKm: 15, schedule: ['kracht', 'duurloop', 'interval', 'rust', 'kracht', 'plyometrisch', 'duurloop'],
};
const withRace = (raceDate: string, more: Partial<Profile> = {}): Profile => { const p = { ...base, ...more, raceDate }; return { ...p, weeks: weeksFor(p) }; };
const STEVENSLOOP = withRace('2027-03-21');

describe('wedstrijddatum', () => {
  it('bepaalt het aantal weken; zonder datum blijft alles zoals het was', () => {
    expect(STEVENSLOOP.weeks).toBe(16);
    expect(weeksFor(base)).toBe(10);
    expect(weeksFor({ ...base, goalType: 'finish', weeks: 14 })).toBe(14);
    expect(weeksFor({ ...base, goalType: 'fitness', weeks: 9, raceDate: '2027-03-21' })).toBe(9);
    expect(validateProfile(STEVENSLOOP)).toBeNull();
    expect(validateProfile(base)).toBeNull();
  });
  it('legt uit waarom een datum niet past', () => {
    expect(validateProfile(withRace('2026-12-20'))).toContain('te weinig weken');
    expect(validateProfile(withRace('2026-11-01'))).toContain('te weinig weken');
    expect(validateProfile(withRace('2027-09-19'))).toContain('Fitter worden');
    expect(validateProfile({ ...STEVENSLOOP, weeks: 10 })).toContain('wedstrijddatum');
  });
  it('blijft bewaard, behalve bij fitter worden', () => {
    expect(readProfile({ ...STEVENSLOOP })!.raceDate).toBe('2027-03-21');
    expect(readProfile({ ...base })!.raceDate).toBe('');
    expect(readProfile({ ...STEVENSLOOP, goalType: 'fitness' })!.raceDate).toBe('');
  });
});

describe('een lopend schema verlengen tot de wedstrijd', () => {
  let doc = generatePlan(saveProfile(emptyDocument(), base), 'all', base.startDate, '2026-11-30T10:00:00.000Z');
  for (const day of [0, 1]) doc = finishTraining(doc, { week: 5, day }, base.schedule[day]!, { km: 13 }, NOW);
  const before = [1, 2, 3, 4].map((w) => getWeek(doc, w, TODAY));
  const saved = saveProfile(doc, STEVENSLOOP), next = generatePlan(saved, 'future', TODAY, NOW);
  it('vraagt om vernieuwen en houdt alles wat gedaan is', () => {
    expect(planIsOutdated(saved)).toBe(true);
    expect(planIsOutdated(next)).toBe(false);
    expect([1, 2, 3, 4].map((w) => getWeek(next, w, TODAY)).map((w) => w.map((d) => d.trainings.map((t) => t.label)))).toEqual(before.map((w) => w.map((d) => d.trainings.map((t) => t.label))));
    expect(getWeek(next, 5, TODAY).slice(0, 2).map((d) => d.status)).toEqual(['done', 'done']);
  });
  it('de wedstrijd staat op de goede dag, met rust ervoor', () => {
    const last = getWeek(next, 16, TODAY);
    expect(last[6]!.date).toBe('2027-03-21');
    expect(isRaceLabel(last[6]!.trainings[0]!.label)).toBe(true);
    expect(last[5]!.trainings).toEqual([]);
    expect(last[4]!.trainings).toEqual([]);
    expect(last[2]!.trainings[0]!.category).toBe('interval');
  });
  it('bouwt pas de laatste twee weken af en test elke vier weken', () => {
    const load = Array.from({ length: 16 }, (_, i) => raceWeek(STEVENSLOOP, i + 1));
    expect(testWeeks(16)).toEqual([4, 8, 12]);
    expect(load[14]!.weekKm).toBeLessThan(load[13]!.weekKm * 0.75);
    expect(load[15]!.weekKm).toBeLessThan(load[14]!.weekKm);
    for (const w of [9, 10, 11, 13, 14]) expect(load[w - 1]!.weekKm, `week ${w}`).toBeGreaterThanOrEqual(load[4]!.weekKm);
  });
});

it('na de wedstrijd staat er niets meer, ook als die midden in de week is', () => {
  const p = withRace('2027-03-17');
  expect(weekCategories(p, p.weeks)).toEqual(['rust', 'rust', 'duurloop', 'rust', 'rust', 'rust', 'rust']);
  expect(generateWeek(p, p.weeks, NOW)[2]).toEqual(['Wedstrijd: 10 km']);
  expect(weekCategories(p, p.weeks - 1)).toEqual(p.schedule);
});

it('elk schema van 6 tot 30 weken is compleet, voor elke afstand', () => {
  for (const km of Object.keys(RACE_PROGRAMS).map(Number) as RaceDistance[]) for (let weeks = 6; weeks <= 30; weeks++) {
    const targetTime = RACE_PROGRAMS[km].targetTimes[6]!, pr10k = `${Math.floor(raceTime(trainingLevel({ ...base, distanceKm: km, targetTime, pr10k: '' }, 1).goal, 10) * 1.05 / 60)}:00`;
    const p = withRace(slotDate(base.startDate, { week: weeks, day: 6 }), { distanceKm: km, targetTime, pr10k, schedule: ['rust', 'interval', 'duurloop', 'rust', 'tempoloop', 'rust', 'duurloop'] });
    expect(p.weeks).toBe(weeks);
    expect(validateProfile(p)).toBeNull();
    let previous = 0;
    for (let week = 1; week <= weeks; week++) {
      const where = `${km} km, ${week} van ${weeks}`, load = raceWeek(p, week);
      expect(programTitle(km, 'interval', week, weeks), where).toBeTruthy();
      expect(load.longKm, where).toBeGreaterThan(0);
      expect(qualityWorkout(p, week, 'tempo', [], load.tempo).target, where).not.toBeNull();
      const plan = parseStructure(load.interval)!;
      if (!/testloop/.test(load.interval)) expect(plan.seconds ?? (plan.metres! / 1000) * expectedPace(p, week, 'interval', load.interval)!, where).toBeLessThan(300);
      if (previous && (week - 1) % 4 !== 0) expect(load.weekKm / previous, where).toBeLessThan(1.1);
      previous = load.weekKm;
    }
  }
});

it('een afstand uitlopen krijgt ook een wedstrijddag en bouwt af', () => {
  const p = withRace('2027-03-21', { goalType: 'finish', targetTime: '', distanceKm: 21.1, currentKm: 20, longestKm: 10 });
  expect(validateProfile(p)).toBeNull();
  const long = (week: number) => Number(generateWeek(p, week, NOW)[6]![0]!.match(/^([\d.]+) km/)?.[1]);
  expect(long(15)).toBeLessThan(long(14));
  expect(generateWeek(p, 16, NOW)[6]).toEqual(['Wedstrijd: 21,1 km']);
});

describe('de uitleg op Mijn koers', () => {
  it('noemt één verwachting in gewone woorden', () => {
    expect(outlook(base, 5, 12, 2493, 2451)).toBe('Voor 40:00 moet er nog 1:33 af. Bij de vooruitgang die de app verwacht, duurt dat nog ongeveer 12 weken, terwijl je schema over 5 weken stopt. Is je wedstrijd later? Vul de datum in, dan loopt je schema door tot die dag.');
    expect(outlook(STEVENSLOOP, 5, 12, 2493, 2407)).toBe('Voor 40:00 moet er nog 1:33 af. Bij de vooruitgang die de app verwacht, loop je op 21 mrt ongeveer 40:07. Dat is nog 7 seconden boven je doel. Op een goede dag is dat haalbaar.');
    expect(outlook(STEVENSLOOP, 5, 9, 2460, 2400)).toContain('klaar voor je doel');
    expect(outlook(STEVENSLOOP, 5, 0, 2400, 2400)).toContain('nu al lopen');
  });
});
