import { describe, expect, it } from 'vitest';
import * as actions from '../src/data/actions';
import { emptyDocument, readKey, type UserDocument } from '../src/data/document';
import { getKcal } from '../src/data/kcal';
import { keys } from '../src/data/keys';
import { allFeedback, getRaces, getTally, getWeek, hasOldWorkouts, planStart } from '../src/data/read';
import { expectedPace } from '../src/domain/pace';
import { parseStructure } from '../src/domain/garmin/blocks';
import { generateWeek } from '../src/domain/plan';
import type { Profile } from '../src/domain/types';
import { qualityTypeOf, recoveryOf } from '../src/domain/workouts';
import { workoutSteps } from '../src/screens/training/steps';

const START = '2027-01-04', NOW = '2027-01-04T10:00:00.000Z';
const runner: Profile = { raceTitle: 'Stadsloop', pr10k: '50:00', startDate: START, goalType: 'time', distanceKm: 10, targetTime: '47:30', raceDate: '', terrain: 'road', weeks: 10, currentKm: 25, longestKm: 10, schedule: ['rust', 'interval', 'rust', 'duurloop', 'tempoloop', 'rust', 'duurloop'] };
const make = (p: Profile) => actions.generatePlan(actions.saveProfile(emptyDocument(), p), 'all', p.startDate, NOW);
const run = (doc: UserDocument, week: number, day = 1) => actions.finishTraining(doc, { week, day }, 'interval', { km: 8, rating: 'green' }, NOW);
const renew = (doc: UserDocument, changes: Partial<Profile>, today: string) =>
  actions.generatePlan(actions.saveProfile(doc, { ...runner, ...changes }, [], today), 'future', today, `${today}T10:00:00.000Z`);
const done = (doc: UserDocument, today: string) => Array.from({ length: 12 }, (_, i) => getWeek(doc, i + 1, today)).flat().filter((d) => d.status === 'done').map((d) => d.date);

it('zonder tijdsdoel hebben interval en tempoloop elk hun eigen soort training, ook voor langzame lopers', () => {
  for (const pr10k of ['38:00', '60:00', '85:00']) for (const [goalType, distanceKm, terrain] of [['finish', 5, 'road'], ['finish', 10, 'road'], ['finish', 21.1, 'road'], ['finish', 42.2, 'road'], ['finish', 50, 'trail'], ['fitness', 10, 'road']] as const) for (const weeks of [6, 12, 20, 30]) {
    const p: Profile = { ...runner, goalType, distanceKm, terrain, weeks, pr10k, targetTime: '' };
    for (let week = 1; week <= weeks; week++) {
      const labels = generateWeek(p, week, NOW), interval = labels[1]![0]!, tempo = labels[4]![0]!, plan = parseStructure(interval)!;
      expect(qualityTypeOf(interval), interval).toBe('interval');
      expect(qualityTypeOf(tempo), tempo).toBe('tempo');
      expect(plan.seconds ?? (plan.metres! / 1000) * expectedPace(p, week, 'interval', interval)!, `${pr10k} ${interval}`).toBeLessThan(300);
      if (!/tempo/.test(tempo)) expect(parseStructure(tempo)!.seconds, tempo).toBeGreaterThanOrEqual(300);
    }
  }
});

it('een ouder schema zonder tijdsdoel houdt zijn trainingen en krijgt een melding', () => {
  const doc = make({ ...runner, goalType: 'finish', targetTime: '', weeks: 12 });
  expect(hasOldWorkouts(doc, START)).toBe(false);
  const weeks = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, [[], ['8 × 2 min stevig / 1 min rustig'], [], [], ['4 × 5 min stevig / 2 min rustig'], [], []]]));
  const old = { ...doc, trainingPlan: { ...doc.trainingPlan, frozenWeeks: weeks } };
  expect(hasOldWorkouts(old, START)).toBe(true);
  expect(getWeek(old, 1, START)[1]!.trainings[0]!.label).toBe('6 × 3 min');
  const next = actions.generatePlan(old, 'future', '2027-01-18', NOW);
  expect(hasOldWorkouts(next, '2027-01-18')).toBe(false);
  expect(getWeek(next, 1, START)[1]!.trainings[0]!.label).toBe('6 × 3 min');
});

describe('nieuwe startdatum', () => {
  it('een nieuw doel begint leeg; kcal en beoordelingen blijven', () => {
    const doc = run(run(make(runner), 1), 2), next = renew(doc, { startDate: '2027-03-22', distanceKm: 21.1, targetTime: '1:45:00', weeks: 12 }, '2027-03-20');
    expect(done(next, '2027-03-20')).toEqual([]);
    expect(getTally(next).done).toBe(0);
    expect(getKcal(next).total).toBe(getKcal(doc).total);
    expect(allFeedback(next)).toHaveLength(2);
    expect(planStart(next)).toBe('2027-03-22');
    const again = run(next, 1);
    expect(getKcal(again).total).toBe(getKcal(doc).total + 600);
    expect(done(again, '2027-03-24')).toEqual(['2027-03-23']);
  });
  it('een verschoven start laat trainingen op hun eigen dag staan', () => {
    const doc = run(run(run(make(runner), 1), 2), 3);
    const later = renew(doc, { startDate: '2027-01-11' }, '2027-01-20');
    expect(done(later, '2027-01-20')).toEqual(['2027-01-12', '2027-01-19']);
    const earlier = renew(doc, { startDate: '2026-12-28' }, '2027-01-20');
    expect(done(earlier, '2027-01-20')).toEqual(['2027-01-05', '2027-01-12', '2027-01-19']);
    expect(getWeek(earlier, 2, '2027-01-20')[1]!.trainings[0]!.label).toBe(getWeek(doc, 1, '2027-01-20')[1]!.trainings[0]!.label);
    for (const x of [later, earlier]) expect(getKcal(x).total).toBe(getKcal(doc).total);
  });
  it('een testloop uit het oude schema telt niet dubbel', () => {
    const date = '2027-01-26';
    const doc = actions.finishTraining(actions.saveTest(make(runner), { date, km: 5, seconds: 1400, place: 'road', incline: 0, allOut: true, note: '', use: true }, date), { week: 4, day: 1 }, 'interval', { km: 5 }, NOW);
    const saved = actions.saveProfile(doc, { ...runner, startDate: '2027-03-22' }, [], '2027-03-20');
    expect(getKcal(saved).total).toBe(getKcal(doc).total);
    expect(getKcal(renew(doc, { startDate: '2027-03-22' }, '2027-03-20')).total).toBe(getKcal(doc).total);
  });
  it('dezelfde startdatum verandert niets aan de voortgang', () => {
    const doc = run(make(runner), 1), next = renew(doc, { targetTime: '45:00' }, '2027-01-12');
    expect(readKey(next, keys.completed({ week: 1, day: 1 }))).toBe(true);
  });
});

describe('gelopen hoofddoel', () => {
  const goal = { ...runner, raceDate: '2027-03-14' }, doc = make(goal);
  const change = (from: UserDocument, today: string) => actions.saveProfile(from, { ...runner, raceTitle: 'Volgende', startDate: '2027-03-22', raceDate: '2027-06-20', weeks: 13 }, [], today);
  it('blijft in de kalender, met uitslag', () => {
    const ran = actions.saveGoalResult(doc, ' 47:12 ');
    expect(getRaces(ran)).toMatchObject([{ name: 'Stadsloop', result: '47:12', goal: true }]);
    expect(getRaces(change(ran, '2027-03-20'))).toMatchObject([{ date: '2027-03-14', name: 'Stadsloop', km: 10, result: '47:12', goal: false }, { name: 'Volgende', goal: true }]);
    expect(getRaces(change(doc, '2027-03-20')).map((r) => r.name)).toEqual(['Stadsloop', 'Volgende']);
  });
  it('een doel dat nog moest komen, verdwijnt wel', () => expect(getRaces(change(doc, '2027-02-01')).map((r) => r.name)).toEqual(['Volgende']));
});

it('stappen: rust tussen de delen, en geen rust bij één blok', () => {
  const steps = (title: string) => workoutSteps({ type: 'interval', title, schema: null, target: { fast: 263, slow: 269 }, correction: { seconds: 0, count: 0 } }).map((x) => x.join(': '));
  expect(steps('4 x 800 m')).toEqual(['Inlopen: 10 tot 15 min rustig', '4 x 800 m: 4:23–4:29/km, 3:30–3:35 over 800 m', 'Ertussen: 2 min dribbelen', 'Uitlopen: 10 tot 15 min rustig']);
  expect(steps('20 min tempo')).toHaveLength(3);
  expect([recoveryOf('30/30: 20 × 30 sec'), recoveryOf('6 × 4 minuten'), recoveryOf('5 x 1 km')]).toEqual([0.5, 1.5, 2]);
  expect(steps('8 × 2 min heuvelop')[2]).toContain('naar beneden');
});
