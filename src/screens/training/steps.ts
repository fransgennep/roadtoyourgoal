import { h } from '../../app/dom';
import { plannedKm } from '../../data/read';
import { formatPaceRange, isSprint, repetitionTime, type QualityWorkout } from '../../domain/pace';
import { testDistance } from '../../domain/test-run';
import type { Profile, Slot } from '../../domain/types';
import { recoveryOf, recoveryText } from '../../domain/workouts';
import { parseStructure } from '../../domain/garmin/blocks';

/** Een interval of tempoloop van begin tot eind: inlopen, snelle delen, rust en uitlopen. */
export function workoutSteps(quality: QualityWorkout): [title: string, detail: string][] {
  const { title, target } = quality, plan = parseStructure(title), hill = /heuvel/i.test(title);
  const each = repetitionTime(quality)?.replace(' per ', ' over ');
  const pace = target ? [`${formatPaceRange(target)}`, each].filter(Boolean).join(', ') : '';
  const rest = recoveryText(recoveryOf(title));
  return [
    ['Inlopen', '10 tot 15 min rustig'],
    [title, pace],
    // Bij één lang blok is er niets om tussen te rusten.
    ...(plan?.repeats === 1 ? [] : [['Ertussen', hill || isSprint(title) ? `ongeveer ${rest}, rustig ${hill ? 'terug naar beneden' : 'wandelen of dribbelen'}` : `${rest} dribbelen`] as [string, string]]),
    ['Uitlopen', '10 tot 15 min rustig'],
  ];
}

export function stepsList(profile: Profile, slot: Slot, category: 'interval' | 'tempoloop', quality: QualityWorkout): Node | false {
  // Een testloop heeft zijn eigen aanwijzing.
  if (testDistance(quality.title)) return false;
  const km = Math.round(plannedKm(profile, { slot, category, label: quality.title, quality }));
  return h('div', { className: 'workout-steps' },
    h('ol', {}, ...workoutSteps(quality).map(([title, detail]) => h('li', { className: title === quality.title ? 'is-fast' : '' }, h('strong', {}, title), !!detail && h('span', {}, detail)))),
    h('small', {}, `Samen ongeveer ${km} km`));
}
