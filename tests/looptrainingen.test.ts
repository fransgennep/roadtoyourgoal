import { describe, expect, it } from 'vitest';
import content from '../src/content/running-workouts.json';
import alternatives from '../src/content/quality-alternatives.json';
import { addRun, generatePlan, saveProfile, swapTraining } from '../src/data/actions';
import { emptyDocument } from '../src/data/document';
import { EMPTY_LIBRARY, libraryItems, trainingChoices } from '../src/data/library';
import { parseStructure } from '../src/domain/garmin/blocks';
import { reviewQuality } from '../src/domain/garmin/review';
import type { Sample } from '../src/domain/garmin/series';
import { qualityKm } from '../src/domain/load';
import { effortText, qualityWorkout } from '../src/domain/pace';
import type { Profile, QualityType } from '../src/domain/types';
import { qualityTypeOf, workoutGuide } from '../src/domain/workouts';

const runner: Profile = {
  raceTitle: '', pr10k: '42:00', startDate: '2026-11-30', goalType: 'time', distanceKm: 10, targetTime: '40:00', terrain: 'road',
  weeks: 10, currentKm: 35, longestKm: 15, schedule: ['rust', 'interval', 'rust', 'tempoloop', 'rust', 'duurloop', 'duurloop'],
};
const pace = (title: string, type: QualityType = 'interval') => { const { target } = qualityWorkout(runner, 1, type, [], title); return (target!.fast + target!.slow) / 2; };

describe('trainingen met een eigen uitvoering', () => {
  it('de app begrijpt de opbouw en vindt de uitleg, ook met andere spelling', () => {
    const guided = content.filter((x) => 'how' in x && x.how);
    expect(guided).toHaveLength(7);
    for (const x of guided) {
      expect(parseStructure(x.title)?.repeats, x.title).toBe(x.repeats);
      expect(workoutGuide(x.title.replace('×', 'x'))?.recovery, x.title).toBe(x.recovery);
    }
    expect(new Set(content.map((x) => x.id)).size).toBe(content.length);
    expect(workoutGuide('5 × 1 km')).toBeUndefined();
  });

  it('Noorse 4 × 4: vier keer vier minuten op intervaltempo', () => {
    expect(parseStructure('Noorse 4 × 4 min')).toEqual({ repeats: 4, metres: null, seconds: 240 });
    expect(pace('Noorse 4 × 4 min')).toBe(pace('4 × 4 min'));
    expect(pace('Noorse 4 × 4 min')).toBeLessThan(pace('4 × 4 min', 'tempo'));
  });

  it('korte pauzes vragen een rustiger tempo', () => {
    expect(pace('30/30: 20 × 30 sec')).toBeGreaterThan(pace('20 × 30 sec'));
    expect(pace('Korte rust 12 × 400 m')).toBeGreaterThan(pace('12 × 400 m'));
    expect(pace('Noorse drempel 10 × 3 min', 'tempo')).toBeGreaterThan(pace('10 × 3 min', 'tempo'));
    expect(pace('Noorse drempel 5 × 6 min', 'tempo')).toBeGreaterThan(pace('Noorse drempel 10 × 3 min', 'tempo'));
  });

  it('heuvelsprints krijgen een inspanning in plaats van een tempo', () => {
    const work = qualityWorkout(runner, 1, 'interval', [], 'Heuvelsprints 8 × 10 sec');
    expect(work.target).toBeNull();
    expect(effortText(work)).toContain('Bijna voluit');
  });

  it('de pauze telt mee in de kilometers', () => {
    const extra = qualityKm(runner, 1, 'interval', 'Noorse 4 × 4 min') - qualityKm(runner, 1, 'interval', '4 × 4 min');
    expect(extra).toBeGreaterThan(0.4);
    expect(extra).toBeLessThan(0.8);
  });

  it('staan in de bibliotheek en bij hun eigen soort', () => {
    const doc = emptyDocument();
    expect(trainingChoices(doc, EMPTY_LIBRARY, 'interval')).toContain('Noorse 4 × 4 min');
    expect(trainingChoices(doc, EMPTY_LIBRARY, 'tempoloop')).toContain('Noorse drempel 10 × 3 min');
    expect(libraryItems(doc, EMPTY_LIBRARY, 'interval').find((x) => x.name === 'Noorse 4 × 4 min')).toMatchObject({ detail: '3 min rust', enabled: true });
    expect(() => swapTraining(doc, { week: 1, day: 1 }, { type: 'interval', label: 'Noorse 4 × 4 min' }, '2026-12-29T10:00:00.000Z')).not.toThrow();
  });
});

it('een hartslag die hoog blijft is geen fout bij een pauze van 30 seconden, wel bij een pauze van 2 minuten', () => {
  const review = (title: string, repeats: number, fast: number, rest: number) => {
    const samples: Sample[] = [];
    const part = (seconds: number, speed: number, hr: number) => { for (let i = 0; i < seconds; i++) samples.push({ ...EMPTY, t: samples.length, speed, hr }); };
    part(600, 2.6, 130);
    for (let i = 0; i < repeats; i++) { part(fast, 4.4, 162); part(rest, 2.4, 158); }
    part(600, 2.6, 135);
    return reviewQuality({ type: 'interval', title, target: null, samples, laps: [], maxHr: 180 }).advice.join(' ');
  };
  expect(review('30/30: 20 × 30 sec', 20, 30, 30)).not.toContain('zakte weinig');
  expect(review('6 × 2 min', 6, 120, 120)).toContain('zakte weinig');
});
const EMPTY = {} as Sample;

describe('interval of tempoloop', () => {
  it('de grens ligt bij 5 minuten of 1,2 km', () => {
    for (const x of ['4 × 4 min', '10 × 2 minuten fartlek', '5 x 1,2 km', '12 × 400 meter', 'Piramide 1-2-3-4-3-2-1', 'Heuvelsprints 8 × 10 sec']) expect(qualityTypeOf(x), x).toBe('interval');
    for (const x of ['4 × 5 min', '4 × 6 minuten', '3 × 2 kilometer', '4 x 1,5 km', '20 minuten tempoloop', '5 km tempo', 'Noorse drempel 10 × 3 min']) expect(qualityTypeOf(x), x).toBe('tempo');
  });
  it('elke training en elk alternatief hoort bij precies één soort', () => {
    for (const x of content) if (x.type !== 'duurloop') expect(qualityTypeOf(x.title), x.title).toBe(x.type);
    for (const x of alternatives) expect(qualityTypeOf(x.name), x.name).not.toBeNull();
  });
  it('bij kiezen staat geen training onder de verkeerde soort, wel wat je zelf hebt toegevoegd', () => {
    let doc = generatePlan(saveProfile(emptyDocument(), runner), 'all', runner.startDate, '2026-11-30T10:00:00.000Z');
    doc = addRun(doc, 'eigen-1', 'interval', '3 × 7 min');
    const interval = trainingChoices(doc, EMPTY_LIBRARY, 'interval'), tempo = trainingChoices(doc, EMPTY_LIBRARY, 'tempoloop');
    expect(interval.filter((x) => qualityTypeOf(x) !== 'interval')).toEqual(['3 × 7 min']);
    expect(tempo.filter((x) => qualityTypeOf(x) !== 'tempo')).toEqual([]);
    expect(tempo.length).toBeGreaterThan(15);
  });
});
