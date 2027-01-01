import { h } from '../../app/dom';
import type { Result } from '../../data/read';
import type { QualityWorkout } from '../../domain/pace';
import { testDistance } from '../../domain/test-run';
import { formatTime, parseTime } from '../../domain/time';
import { beltSpeeds, comparePace, inclineText, outdoorPace } from '../../domain/treadmill';
import { kcalText } from '../format';
import { RATINGS } from '../ratings';

/** Het resultaat van een afgeronde geplande of extra training. */
export function resultSummary({ km, rating, actualPace, treadmill, target, note }: Result, kcal: number | null): Node {
  const seconds = parseTime(actualPace), outside = seconds && treadmill ? outdoorPace(seconds, treadmill.incline) : seconds;
  const ran = treadmill ? `loopband${treadmill.speed ? ` ${treadmill.speed.toLocaleString('nl-NL')} km/u, ${inclineText(treadmill.incline)}` : ''}` : actualPace && `${actualPace}/km`;
  const facts = [km !== null && `${km.toLocaleString('nl-NL')} km`, !!kcal && `${kcalText(kcal)} kcal`, ran, rating && RATINGS[rating]].filter(Boolean);
  return h('div', {}, h('p', { className: 'done-text' }, ['✓ Afgerond', ...facts].join(' · ')),
    !!outside && !!target && h('small', {}, `${treadmill ? `Ongeveer ${formatTime(outside)}/km buiten. ` : ''}${comparePace(outside, target).text}`), !!note && h('small', {}, note));
}

/** De snelheid om op de band in te stellen. */
export const beltHint = (quality: QualityWorkout | null): Node | false =>
  !!quality?.target && !testDistance(quality.title) && h('small', {}, `Op de loopband: ${beltSpeeds(quality.target)} bij 1% helling`);
