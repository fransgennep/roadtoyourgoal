import { expect, it } from 'vitest';
import { emptyDocument } from '../src/data/document';
import { EMPTY_LIBRARY, activityOptions, exerciseNames, videoTitle } from '../src/data/library';

const slot = { week: 5, day: 0 };

it('kiest standaard drie oefeningen en volgt het ingestelde aantal', () => {
  expect(exerciseNames(emptyDocument(), EMPTY_LIBRARY, 'plyometrisch', slot)).toHaveLength(3);
  const five = exerciseNames(emptyDocument(), { ...EMPTY_LIBRARY, counts: { plyometrisch: 5 } }, 'plyometrisch', slot);
  // Zelfde week en instelling als in de oude app: 28 december, week 5.
  expect(five.slice(0, 3)).toEqual(['Pogo jumps', '2/20 side hops', 'Side-to-side hops']);
  expect(five).toHaveLength(5);
});

it('gebruikt alleen ingeschakelde en eigen oefeningen', () => {
  const library = { ...EMPTY_LIBRARY, enabled: { kracht: ['Squat', 'Eigen'], wandelen: ['60 min wandelen'] }, custom: [{ category: 'kracht' as const, name: 'Eigen' }] };
  expect(exerciseNames(emptyDocument(), library, 'kracht', slot).sort()).toEqual(['Eigen', 'Squat']);
  expect(activityOptions(library)).toEqual({ wandelen: ['60 min wandelen'], fietsen: ['30 min rustig fietsen', '45 min rustig fietsen', '60 min rustig fietsen'] });
});

it('toont alleen gekozen video’s', () => {
  const library = { ...EMPTY_LIBRARY, videos: [{ id: '1', title: 'A', description: '' }, { id: '2', title: 'B', description: 'Yoga' }] };
  expect(videoTitle(emptyDocument(), library, slot)).toBe('');
  expect(videoTitle(emptyDocument(), { ...library, enabled: { thuisvideo: ['video:2'] } }, slot)).toBe('Yoga');
});
