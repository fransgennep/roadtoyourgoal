import { EXERCISES as CATALOG, exerciseSummary } from '../src/domain/exercises';
import { exerciseImage } from '../src/screens/exercise-image';
import { expect, it } from 'vitest';
import { emptyDocument } from '../src/data/document';
import { EMPTY_LIBRARY, activityOptions, exercisesFor, trainingChoices, videoFor, youtubeId } from '../src/data/library';

const exerciseNames = (...args: Parameters<typeof exercisesFor>) => exercisesFor(...args).map((x) => x.name);
const slot = { week: 5, day: 0 };
/** De acht sprongen uit de oude app. */
const OLD_PLYO = CATALOG.plyometrisch.slice(0, 8).map((x) => x.name);

it('kiest standaard drie oefeningen en volgt het ingestelde aantal', () => {
  expect(exerciseNames(emptyDocument(), EMPTY_LIBRARY, 'plyometrisch', slot)).toHaveLength(3);
  const five = exerciseNames(emptyDocument(), { ...EMPTY_LIBRARY, enabled: { plyometrisch: OLD_PLYO }, counts: { plyometrisch: 5 } }, 'plyometrisch', slot);
  // Zelfde week en instelling als in de oude app: 28 december, week 5.
  expect(five.slice(0, 3)).toEqual(['Pogo jumps', '2/20 side hops', 'Side-to-side hops']);
  expect(five).toHaveLength(5);
});

it('gebruikt alleen ingeschakelde en eigen oefeningen', () => {
  const library = { ...EMPTY_LIBRARY, enabled: { kracht: ['Squat', 'Eigen'], wandelen: ['60 min wandelen'] }, custom: [{ category: 'kracht' as const, name: 'Eigen', description: '' }] };
  expect(exerciseNames(emptyDocument(), library, 'kracht', slot).sort()).toEqual(['Eigen', 'Squat']);
  expect(activityOptions(library)).toEqual({ wandelen: ['60 min wandelen'], fietsen: ['30 min rustig fietsen', '45 min rustig fietsen', '60 min rustig fietsen'] });
});

it('toont alleen gekozen video’s', () => {
  const library = { ...EMPTY_LIBRARY, videos: [{ id: '1', title: 'A', description: '', url: '' }, { id: '2', title: 'B', description: 'Yoga', url: '' }] };
  expect(videoFor(emptyDocument(), library, slot)).toBeNull();
  expect(videoFor(emptyDocument(), { ...library, enabled: { thuisvideo: ['video:2'] } }, slot)?.title).toBe('B');
});

it('herkent alleen echte YouTube-links', () => {
  for (const url of ['https://youtu.be/abcdefghijk', 'https://www.youtube.com/watch?v=abcdefghijk&t=3', 'https://youtube.com/watch?a=1&v=abcdefghijk', 'https://m.youtube.com/shorts/abcdefghijk?x=1']) {
    expect(youtubeId(url), url).toBe('abcdefghijk');
  }
  for (const url of ['', 'javascript:alert(1)', 'https://example.org/watch?v=abcdefghijk', 'https://youtu.be/kort']) expect(youtubeId(url), url).toBeNull();
});

it('laat uitgezette looptrainingen weg en neemt eigen trainingen mee', () => {
  const personal = JSON.stringify({ disabled: ['legacy-0'], custom: [{ id: 'x', type: 'interval', title: '7 × 90 sec' }] });
  const choices = trainingChoices({ ...emptyDocument(), preferences: { 'rtyg.running.personal.v1': personal } }, EMPTY_LIBRARY, 'interval');
  expect(choices).toContain('7 × 90 sec');
  expect(choices).not.toContain('10 × 1 min');
  expect(trainingChoices(emptyDocument(), EMPTY_LIBRARY, 'tempoloop').length).toBeGreaterThan(5);
});

it('vat oefeningen kort samen voor het weekoverzicht', () => {
  const of = (...groups: string[]) => exerciseSummary(groups.map((group) => ({ group })));
  expect(of('core', 'leg-core', 'leg-core')).toBe('3 oefeningen · benen en core');
  expect(of('core', 'core', 'leg-core', 'chest-arm')).toBe('4 oefeningen · hele lichaam');
  expect(of('plyometrisch', 'plyometrisch')).toBe('2 oefeningen · springkracht');
  expect(of('Eigen oefening')).toBe('1 oefening');
});

it('elke oefening in een training heeft een eigen tekening', () => {
  for (const list of [CATALOG.plyometrisch, CATALOG.kracht]) expect(new Set(list.map((x) => x.image)).size).toBe(list.length);
});
it('elke oefening heeft een bestaande tekening', () => {
  for (const x of Object.values(CATALOG).flat()) expect(exerciseImage(x.image), x.name).not.toBe('');
});

it('zet geen twee varianten van dezelfde sprong in één training, tenzij er te weinig keuze is', () => {
  for (let week = 1; week <= 40; week++) {
    const kinds = exercisesFor(emptyDocument(), EMPTY_LIBRARY, 'plyometrisch', { week, day: 0 }).map((x) => x.variantOf ?? x.name);
    expect(new Set(kinds).size, `week ${week}`).toBe(3);
  }
  const jumps = ['Squat jumps', 'Pause squat jumps', 'Countermovement jumps'];
  expect(exerciseNames(emptyDocument(), { ...EMPTY_LIBRARY, enabled: { plyometrisch: jumps } }, 'plyometrisch', slot).sort()).toEqual([...jumps].sort());
  for (const x of CATALOG.plyometrisch) if (x.variantOf) expect(CATALOG.plyometrisch.some((y) => y.name === x.variantOf), x.name).toBe(true);
});
