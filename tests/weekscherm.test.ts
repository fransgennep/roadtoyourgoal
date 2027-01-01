import { describe, expect, it } from 'vitest';
import content from '../src/content/running-workouts.json';
import type { DayView, PlannedTraining, Status } from '../src/data/read';
import { dayEffort, weekOverview } from '../src/data/week-overview';
import type { Category } from '../src/domain/categories';
import type { Profile } from '../src/domain/types';
import { effort, lengthOf, workoutShape } from '../src/domain/workout-shape';

const runner: Profile = {
  raceTitle: '', pr10k: '42:00', startDate: '2026-11-30', goalType: 'time', distanceKm: 10, targetTime: '40:00', terrain: 'road',
  weeks: 10, currentKm: 35, longestKm: 15, schedule: ['kracht', 'duurloop', 'interval', 'rust', 'kracht', 'plyometrisch', 'duurloop'],
};
const run = (label: string, category: Category = 'duurloop') => ({ category, label, quality: null });
const fast = (title: string, type: 'interval' | 'tempo' = 'interval') => ({ category: type === 'tempo' ? 'tempoloop' as const : 'interval' as const, label: title, quality: { title, type } });

describe('tekening bij een training', () => {
  it('leest de lengte uit elke omschrijving', () => {
    expect(lengthOf('17 km rustig')).toEqual({ total: 17, unit: 'km' });
    expect(lengthOf('7,5 km rustig')).toEqual({ total: 7.5, unit: 'km' });
    expect(lengthOf('45 minuten rustige duurloop')).toEqual({ total: 45, unit: 'min' });
    expect(lengthOf('Run-walk opbouw: 5 min wandelen + 6 × (1,5 min rustig hardlopen / 2 min wandelen) + 5 min wandelen')).toEqual({ total: 31, unit: 'min' });
    expect(lengthOf('Rondje bos')).toBeNull();
  });
  it('past bij de soort training', () => {
    expect(workoutShape(fast('Piramide 1-2-3-4-3-2-1'), 0)).toMatchObject({ kind: 'blocks', labels: ['1', '2', '3', '4', '3', '2', '1'], wide: false });
    expect(workoutShape(fast('6 x 800 m'), 0)).toMatchObject({ kind: 'blocks', heights: Array(6).fill(0.85), wide: false });
    expect(workoutShape(fast('20 min tempo', 'tempo'), 0)).toMatchObject({ kind: 'blocks', heights: [0.5], wide: true });
    expect(workoutShape(run('17 km rustig'), 0)).toEqual({ kind: 'line', total: 17, unit: 'km', marks: [5, 10, 15] });
    expect(workoutShape(run('', 'plyometrisch'), 5)).toEqual({ kind: 'hops', count: 5 });
    expect(workoutShape(run('', 'kracht'), 4)).toEqual({ kind: 'weights', count: 4 });
    expect(workoutShape(run('Yoga 20 min', 'thuisvideo'), 0)).toBeNull();
  });
  it('elke training uit de bibliotheek krijgt een geldige hoogte', () => {
    for (const x of content) {
      const t = x.type === 'duurloop' ? run(x.title) : fast(x.title, x.type as 'interval' | 'tempo');
      for (const profile of [runner, { ...runner, goalType: 'fitness' as const, pr10k: '', targetTime: '' }]) {
        const value = effort(profile, 3, t);
        expect(value, x.title).toBeGreaterThan(0.2);
        expect(value, x.title).toBeLessThanOrEqual(1);
      }
    }
  });
  it('zwaardere dagen zijn hoger', () => {
    const order = [run('', 'kracht'), run('8 km rustig'), run('17 km rustig'), fast('Piramide 1-2-3-4-3-2-1')].map((t) => effort(runner, 5, t));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(4);
  });
});

const TODAY = '2026-12-30';
const training = (day: number, status: Status, shownOn = day): PlannedTraining => ({ slot: { week: 5, day }, category: 'kracht', label: 'Kracht', quality: null, replaces: null, shownOn, status });
/** Maandag 28 december tot en met zondag 3 januari; vandaag is woensdag. */
const week = (...statuses: Status[]): DayView[] => statuses.map((status, day) => ({
  day, date: new Date(Date.UTC(2026, 11, 28 + day)).toISOString().slice(0, 10), beforeStart: status === 'none',
  trainings: status === 'rest' || status === 'none' ? [] : [training(day, status)], extras: [], status,
}));
const names = (items: { day: DayView }[]) => items.map((x) => x.day.day);

describe('overzicht van de week', () => {
  it('zet de eerstvolgende training bovenaan en houdt rustdagen in de lijst', () => {
    const x = weekOverview(week('done', 'missed', 'planned', 'rest', 'skipped', 'planned', 'rest'), TODAY);
    expect(x.next?.day.day).toBe(2);
    expect(names(x.upcoming)).toEqual([3, 5, 6]);
    expect(names(x.earlier)).toEqual([0, 1, 4]);
    expect(x).toMatchObject({ progress: 1, restToday: false, complete: false });
  });
  it('gaat door naar de volgende training als vandaag klaar of een rustdag is', () => {
    expect(weekOverview(week('done', 'done', 'done', 'rest', 'planned', 'rest', 'rest'), TODAY)).toMatchObject({ next: { day: { day: 4 } }, progress: 2, restToday: false });
    expect(weekOverview(week('done', 'done', 'rest', 'planned', 'rest', 'rest', 'rest'), TODAY)).toMatchObject({ next: { day: { day: 3 } }, progress: 1, restToday: true });
  });
  it('een week is alleen klaar als alles gedaan is', () => {
    expect(weekOverview(week('done', 'done', 'done', 'rest', 'rest', 'rest', 'rest'), TODAY)).toMatchObject({ next: null, complete: true, upcoming: [] });
    expect(weekOverview(week('done', 'missed', 'done', 'rest', 'rest', 'rest', 'rest'), TODAY)).toMatchObject({ next: null, complete: false });
    expect(weekOverview(week('none', 'none', 'none', 'none', 'none', 'none', 'none'), TODAY)).toMatchObject({ next: null, complete: false });
  });
  it('een week die nog moet beginnen heeft geen voortgang', () => {
    expect(weekOverview(week('planned', 'planned', 'rest', 'planned', 'rest', 'rest', 'rest'), '2026-12-20')).toMatchObject({ progress: -1, next: { day: { day: 0 } }, earlier: [] });
  });
  it('een extra training telt mee, en een gemiste extra staat bij eerder', () => {
    const days = week('rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest'), extra = { name: 'Fietsen', note: '', category: 'fietsen' as const, completed: false, quality: null, result: { km: null, rating: null, actualPace: '', treadmill: null, target: null, note: '' } };
    days[0]!.extras = [extra]; days[4]!.extras = [extra]; days[4]!.status = 'planned';
    const x = weekOverview(days, TODAY);
    expect(names(x.earlier)).toEqual([0]);
    expect(x.next?.extra?.name).toBe('Fietsen');
  });
  it('een rustdag ligt laag en een dag met twee trainingen iets hoger', () => {
    const [single, rest] = [week('planned')[0]!, week('rest')[0]!], double = { ...single, trainings: [training(0, 'planned'), training(1, 'planned', 0)] };
    expect(dayEffort(runner, 5, rest)).toBeLessThan(dayEffort(runner, 5, single));
    expect(dayEffort(runner, 5, double)).toBeGreaterThan(dayEffort(runner, 5, single));
  });
});
