import { describe, expect, it } from 'vitest';
import * as actions from '../src/data/actions';
import { emptyDocument, type UserDocument } from '../src/data/document';
import { getKcal, getWeekProgress } from '../src/data/kcal';
import { storedWeek } from '../src/data/read';
import { reviewGoal } from '../src/domain/goal';
import type { Profile } from '../src/domain/types';

const START = '2027-01-04', NOW = '2027-01-04T10:00:00.000Z';
const runner: Profile = { raceTitle: 'Stadsloop', pr10k: '50:00', startDate: START, goalType: 'time', distanceKm: 10, targetTime: '47:30', raceDate: '2027-03-14', terrain: 'road', weeks: 10, currentKm: 25, longestKm: 10, schedule: ['rust', 'interval', 'kracht', 'duurloop', 'tempoloop', 'rust', 'duurloop'] };
const make = (p: Profile) => actions.generatePlan(actions.saveProfile(emptyDocument(), p), 'all', p.startDate, NOW);
const sum = (xs: (number | null)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);

describe('gepland en gedaan per week', () => {
  const doc = make(runner), plan = getWeekProgress(doc, START);
  it('de geplande kilometers passen bij de schemacontrole; in de wedstrijdweek telt de wedstrijd mee en rust niet', () => {
    const { weekKm } = reviewGoal(runner, Array.from({ length: 10 }, (_, i) => storedWeek(doc, i + 1)));
    plan.plannedKm.slice(0, 9).forEach((km, i) => expect(km, `week ${i + 1}`).toBeCloseTo(weekKm[i]!, 5));
    expect(plan.plannedKm[9]).toBeGreaterThan(10);
    expect(plan.plannedKm[9]).toBeLessThan(25);
    // Trainingen van vóór de startdatum staan niet in het schema en zijn dus ook niet gepland.
    expect(getWeekProgress(make({ ...runner, startDate: '2027-01-09' }), '2027-01-09').plannedKm[0]).toBeLessThan(plan.plannedKm[0]! / 2);
  });
  it('kcal per week volgt uit kilometers, kracht en gewicht', () => {
    expect(Math.abs(plan.plannedKcal[0]! - (plan.plannedKm[0]! + 2.5) * 75)).toBeLessThanOrEqual(5);
    const light = getWeekProgress(make({ ...runner, weightKg: 60 }), START);
    expect(light.plannedKcal[0]! / plan.plannedKcal[0]!).toBeCloseTo(0.8, 1);
    expect(plan.kcal.slice(0, 2)).toEqual([0, null]);
  });
  it('telt geplande en extra trainingen in hun eigen week en samen evenveel als de ladder', () => {
    let next: UserDocument = actions.finishTraining(doc, { week: 1, day: 3 }, 'duurloop', { km: 6 }, NOW);
    next = actions.finishTraining(next, { week: 2, day: 2 }, 'kracht', {}, NOW);
    next = actions.finishExtra(actions.addExtra(next, '2027-01-13', { name: 'Wandelen', libraryType: 'wandelen' }), '2027-01-13', 0, 'wandelen', { km: 5 }, NOW);
    const { kcal } = getWeekProgress(next, '2027-01-14');
    expect(kcal.slice(0, 3)).toEqual([450, 190 + 260, null]);
    expect(sum(kcal)).toBe(getKcal(next).total);
  });
  it('een nieuw schema begint op nul, de ladder loopt door', () => {
    const ran = actions.finishTraining(doc, { week: 1, day: 3 }, 'duurloop', { km: 6 }, NOW);
    const next = actions.generatePlan(actions.saveProfile(ran, { ...runner, startDate: '2027-03-22', raceDate: '2027-06-20', weeks: 13 }), 'future', '2027-03-20', '2027-03-20T10:00:00.000Z');
    expect(sum(getWeekProgress(next, '2027-03-22').kcal)).toBe(0);
    expect(getKcal(next).total).toBe(450);
  });
  it('wandelen telt mee in de kilometers, gepland en gedaan; fietsen alleen in de kcal', () => {
    const p: Profile = { ...runner, schedule: ['wandelen', 'interval', 'fietsen', 'duurloop', 'tempoloop', 'rust', 'duurloop'] }, mixed = make(p);
    const walking = make({ ...p, schedule: p.schedule.map((c) => (c === 'fietsen' ? 'rust' : c)) });
    expect(getWeekProgress(mixed, START).plannedKm[0]).toBeGreaterThan(plan.plannedKm[0]!);
    expect(getWeekProgress(mixed, START).plannedKm[0]).toBeCloseTo(getWeekProgress(walking, START).plannedKm[0]!, 5);
    expect(getWeekProgress(mixed, START).plannedKcal[0]).toBeGreaterThan(getWeekProgress(walking, START).plannedKcal[0]!);
    let next = actions.finishTraining(mixed, { week: 1, day: 0 }, 'wandelen', { km: 5 }, NOW);
    next = actions.finishTraining(next, { week: 1, day: 2 }, 'fietsen', { km: 20 }, NOW);
    next = actions.finishTraining(next, { week: 1, day: 3 }, 'duurloop', { km: 6 }, NOW);
    next = actions.finishExtra(actions.addExtra(next, '2027-01-13', { name: 'Wandelen', libraryType: 'wandelen' }), '2027-01-13', 0, 'wandelen', { km: 4 }, NOW);
    // De 6 km hardlopen komt uit getRunKm en staat hier dus niet bij.
    expect(getWeekProgress(next, '2027-01-14').walkedKm.slice(0, 3)).toEqual([5, 4, 0]);
    // 5 km wandelen, 20 km fietsen en 6 km hardlopen.
    expect(getWeekProgress(next, '2027-01-14').kcal[0]).toBe(260 + 450 + 450);
  });
  it('een beginner met run-walk krijgt ook geplande kilometers', () => {
    const p: Profile = { ...runner, goalType: 'finish', distanceKm: 5, targetTime: '', raceDate: '', currentKm: 0, longestKm: 0, schedule: ['rust', 'duurloop', 'rust', 'duurloop', 'rust', 'duurloop', 'rust'] };
    expect(getWeekProgress(make(p), START).plannedKm[0]).toBeGreaterThan(5);
  });
});
