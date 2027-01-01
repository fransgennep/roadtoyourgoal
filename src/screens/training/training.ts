import { errorText, openDialog, toast } from '../../app/dialog';
import { h } from '../../app/dom';
import type { Session } from '../../app/session';
import { removeStrengthLog, reopenTraining, skipTraining } from '../../data/actions';
import { exercisesFor, hasExercises, videoFor, youtubeId, type Video } from '../../data/library';
import { getProfile, getResult, getStrengthLogs, getWeek, type PlannedTraining } from '../../data/read';
import { DAY_NAMES } from '../../domain/calendar';
import { categoryInfo } from '../../domain/categories';
import type { Exercise } from '../../domain/exercises';
import { easyHeartRate } from '../../domain/heart-rate';
import { easyRange, effortText, formatPaceRange, repetitionTime, trainingLevel } from '../../domain/pace';
import { isRaceLabel } from '../../domain/plan';
import { formatTime, parseTime } from '../../domain/time';
import { beltSpeeds, comparePace, inclineText, outdoorPace } from '../../domain/treadmill';
import type { Profile, Slot } from '../../domain/types';
import { workoutGuide } from '../../domain/workouts';
import { exerciseImage } from '../exercise-image';
import { formatDate, paceText } from '../format';
import { openProfile } from '../profile';
import { extrasSection } from './extras';
import { openInfo } from './info';
import { openMove } from './move';
import { garminCard } from '../garmin/card';
import { RATINGS } from '../ratings';
import { openResult } from './result';
import { openStrengthLog } from './strength-log';
import { openSwap } from './swap';

/** Eén dag: de geplande training met alle acties, en extra trainingen. */
export function trainingScreen(session: Session, slot: Slot, today: string, redraw: () => void): Node {
  const { week, day } = slot;
  const view = getWeek(session.store.document, week, today)[day]!;
  // Garmin hoort bij de eerste training waarbij je afstand aflegt.
  const moving = view.trainings.find((t) => categoryInfo(t.category).distance);
  const withGarmin = !!session.garmin && view.date <= today && (!!moving || view.extras.some((x) => x.category && categoryInfo(x.category).distance));
  return h('div', {},
    h('section', { className: 'card' },
      h('div', { className: 'training-head' }, h('h2', {}, `${DAY_NAMES[day]!} `, h('small', {}, formatDate(view.date))), h('span', { className: 'pill' }, `week ${week}`)),
      ...(view.trainings.length
        ? view.trainings.map((t) => training(session, t, today, view.date))
        : [h('p', { className: 'muted' }, view.beforeStart ? 'Je schema was op deze dag nog niet begonnen.' : 'Rust / herstel. Er staat geen training gepland.')])),
    withGarmin && garminCard(session, view.date, moving ?? null, redraw),
    extrasSection(session, view, slot),
  );
}

function training(session: Session, t: PlannedTraining, today: string, date: string): Node {
  const { store, library } = session;
  const { icon, label, distance } = categoryInfo(t.category);
  const race = isRaceLabel(t.label), done = t.status === 'done', skipped = t.status === 'skipped';
  const video = t.category === 'thuisvideo' ? videoFor(store.document, library, t.slot) : null;
  const exercises = exercisesFor(store.document, library, t.category, t.slot);
  const detail = t.quality ? t.quality.title : hasExercises(t.category) || t.category === 'thuisvideo' ? '' : t.label;

  const guide = t.quality && workoutGuide(t.quality.title), maxHr = session.heartRate?.max;

  const profile = getProfile(store.document);
  const tool = (symbol: string, text: string, onclick: () => void) => h('button', { type: 'button', className: 'tool', onclick }, h('span', {}, symbol), text);
  const change = (action: () => void) => () => {
    try { action(); } catch (error) { toast(errorText(error)); }
  };
  const reopen = change(() => store.update((doc) => reopenTraining(doc, t.slot, new Date().toISOString())));
  const skip = change(() => store.update((doc) => skipTraining(doc, t.slot, !skipped)));

  return h('article', { className: 'training' },
    h('div', { className: `training-box${done ? ' is-done' : ''}` },
      h('h3', {}, race ? '🏁 Wedstrijd' : `${icon} ${label}`),
      !!detail && h('p', {}, race ? detail.replace(/^.*?: /, '') : detail),
      race && profile?.goalType === 'time' && h('p', {}, `Je doel: ${profile.targetTime}, ofwel ${formatTime(parseTime(profile.targetTime) / profile.distanceKm)}/km`),
      race && !done && h('small', {}, 'Loop 10 tot 15 minuten rustig in en begin beheerst. De eerste kilometers mogen makkelijk voelen.'),
      !!t.quality && h('p', {}, t.quality.target ? `Jouw richttempo: ${paceText(t.quality)}` : effortText(t.quality)),
      !!t.quality && !!repetitionTime(t.quality) && h('small', {}, `Tijd per herhaling: ${repetitionTime(t.quality)!.replace(' per ', ' over ')}`),
      !!t.quality?.target && !done && h('small', {}, `Op de loopband: ${beltSpeeds(t.quality.target)} bij 1% helling`),
      !!guide?.heart && !!maxHr && h('p', {}, `❤️ Hartslag in de snelle delen: ${guide.heart.map((x) => Math.round(x * maxHr)).join('–')}`),
      !!guide && !done && h('small', {}, guide.how),
      !!t.quality?.target && h('button', { type: 'button', className: 'plain', onclick: () => { location.hash = 'koers-tempo'; } }, '📈 Bekijk mijn tempo'),
      ...(profile && t.category === 'duurloop' && !race ? easyGuide(session, profile, t.slot.week, done) : []),
      !!t.replaces && h('small', {}, `Vervangt: ${t.replaces}`),
      t.shownOn !== t.slot.day && h('small', {}, `Verplaatst vanaf ${DAY_NAMES[t.slot.day]!.toLowerCase()}`),
      skipped && h('p', { className: 'muted' }, 'Je hebt deze training overgeslagen.'),
      t.status === 'missed' && h('p', { className: 'missed' }, 'Nog niet afgerond. Heb je hem wel gedaan? Rond hem dan alsnog af.'),
      done && resultSummary(session, t)),
    !done && !skipped && h('button', { type: 'button', className: 'finish', onclick: () => openResult(session, t, date) }, '✓ Training afronden'),
    h('div', { className: 'tools' },
      ...(done
        ? [distance && tool('✏️', 'Resultaat', () => openResult(session, t, date)), tool('↩️', 'Ongedaan', reopen)]
        : [
            tool('🔄', 'Vervangen', () => openSwap(session, t)),
            tool('🗓️', 'Verplaatsen', () => openMove(session, t, today)),
            tool(skipped ? '↩️' : '❌', skipped ? 'Toch doen' : 'Overslaan', skip),
          ]),
      tool('ⓘ', 'Uitleg', () => openInfo(session, t))),
    video && videoCard(video),
    t.category === 'thuisvideo' && !video && h('p', { className: 'muted' }, 'Je hebt nog geen video’s gekozen in je bibliotheek.'),
    ...exercises.map(exerciseCard),
    t.category === 'kracht' && strengthLogs(session, t, exercises),
  );
}

/** Een rustige loop stuur je op inspanning: hartslag als die bekend is, anders praten. Het tempo is alleen een verwachting. */
function easyGuide(session: Session, profile: Profile, week: number, done: boolean): (Node | false)[] {
  const max = session.heartRate?.max, heart = max ? easyHeartRate(max) : null;
  const pace = profile.goalType === 'time' && formatPaceRange(easyRange(trainingLevel(profile, week).used));
  return [
    h('p', {}, heart ? `❤️ Hartslag: ${heart.low}–${heart.high}, blijf onder ${heart.limit}` : '💬 Zo rustig dat je nog hele zinnen kunt praten'),
    !!pace && h('p', {}, `Verwacht tempo: ${pace}, langzamer mag altijd`),
    !done && h('small', {}, heart ? 'Op een heuvel even hoger is niet erg. Kun je geen hele zinnen meer praten? Loop dan langzamer.' : 'Lukt praten niet meer? Loop dan langzamer of wandel even.'),
    !!heart && !done && h('details', {}, h('summary', {}, 'Waarom is dit hoger dan zone 2 op mijn horloge?'),
      h('p', {}, `Veel horloges rekenen zone 2 als 60 tot 70% van je maximum. Bij jouw maximum van ${max} is dat ${Math.round(max! * 0.6)}–${Math.round(max! * 0.7)}. Dat is een voorzichtige grens.`),
      h('p', {}, `Het gaat erom dat je onder het punt blijft waar je adem zwaarder wordt. Bij de meeste getrainde lopers ligt dat rond 80% van het maximum. Daarom mik je op 65 tot 75% en is ${heart.limit} de bovengrens. In zone 2 blijven is ook goed.`),
      h('p', {}, 'De eerste 10 minuten zegt je hartslag nog weinig: die moet op gang komen.')),
    !heart && !done && !!session.heartRate && h('button', { type: 'button', className: 'plain', onclick: () => openProfile(session) }, '❤️ Maximale hartslag invullen'),
  ];
}

function resultSummary({ store }: Session, t: PlannedTraining): Node {
  const { km, rating, actualPace, treadmill, target, note } = getResult(store.document, t.slot);
  const seconds = parseTime(actualPace), outside = seconds && treadmill ? outdoorPace(seconds, treadmill.incline) : seconds;
  const ran = treadmill ? `loopband${treadmill.speed ? ` ${treadmill.speed.toLocaleString('nl-NL')} km/u, ${inclineText(treadmill.incline)}` : ''}` : actualPace && `${actualPace}/km`;
  const facts = [km !== null && `${km.toLocaleString('nl-NL')} km`, ran, rating && RATINGS[rating]].filter(Boolean);
  return h('div', {}, h('p', { className: 'done-text' }, ['✓ Afgerond', ...facts].join(' · ')),
    !!outside && !!target && h('small', {}, `${treadmill ? `Ongeveer ${formatTime(outside)}/km buiten. ` : ''}${comparePace(outside, target).text}`), !!note && h('small', {}, note));
}

function exerciseCard(x: Exercise, index: number): Node {
  const src = exerciseImage(x.image);
  return h('section', { className: 'exercise' },
    !!src && h('img', { src, alt: '', loading: 'lazy' }),
    h('div', {},
      h('div', { className: 'exercise-head' }, h('h4', {}, `${index + 1}. ${x.name}`), !!x.dose && h('span', { className: 'pill' }, x.dose)),
      !!x.focus && h('p', { className: 'focus' }, x.focus),
      h('p', {}, x.description),
      !!x.tips?.length && h('details', {}, h('summary', {}, 'Techniektips'), h('ul', {}, ...x.tips.map((tip) => h('li', {}, tip))))));
}

function videoCard(video: Video): Node | false {
  const id = youtubeId(video.url);
  if (!id) return h('p', { className: 'muted' }, video.title);
  const play = () => {
    const frame = h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`, title: video.title, allow: 'autoplay; encrypted-media; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' });
    openDialog(video.title, frame);
  };
  return h('button', { type: 'button', className: 'video', onclick: play },
    h('img', { src: `https://img.youtube.com/vi/${id}/hqdefault.jpg`, alt: '', loading: 'lazy' }), h('span', {}, `▶ ${video.title}`));
}

function strengthLogs(session: Session, { slot }: PlannedTraining, exercises: Exercise[]): Node {
  const { store } = session;
  const logs = getStrengthLogs(store.document, slot);
  return h('section', { className: 'logs' },
    h('h4', {}, 'Mijn gewichten'),
    ...logs.map((log, i) => h('div', { className: 'log' },
      h('div', {}, h('strong', {}, log.exercise), h('p', {}, log.sets.map((s) => `${s.reps} × ${s.weight.toLocaleString('nl-NL')} kg`).join(' · ')), !!log.note && h('small', {}, log.note)),
      h('button', { type: 'button', className: 'icon-button', ariaLabel: `${log.exercise} verwijderen`, onclick: () => store.update((doc) => removeStrengthLog(doc, slot, i)) }, '×'))),
    h('button', { type: 'button', className: 'plain', onclick: () => openStrengthLog(session, slot, exercises.map((x) => x.name)) }, '＋ Gewicht noteren'));
}
