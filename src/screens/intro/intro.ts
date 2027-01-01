import runner from '../../assets/intro-runner.webp';
import { h } from '../../app/dom';
import { TUNE_SECONDS, playTune } from './tune';

/** Geluidskeuze hoort bij het apparaat, niet bij het account. */
const SOUND_KEY = 'rtyg.v2.introSound';
let shown = false;

/** Openingsscherm. Eén keer per keer dat de app opstart, dus niet na uitloggen. De belofte is klaar als het scherm weg is. */
export function showIntro(): Promise<void> {
  if (shown) return Promise.resolve();
  shown = true;

  let muted = localStorage.getItem(SOUND_KEY) === 'uit';
  let audio: AudioContext | null = null;
  let timer = 0;
  let done = () => {};
  const closed = new Promise<void>((resolve) => { done = resolve; });

  const sound = h('button', { type: 'button' });
  const skip = h('button', { type: 'button' }, 'Overslaan');
  const layer = h('div', { className: 'intro' },
    h('img', { src: runner, alt: '', width: 560, height: 560 }),
    h('p', { className: 'intro-title' }, 'Road to your goal'),
    h('p', { className: 'intro-text' }, 'Elke stap brengt je verder.'),
    h('div', { className: 'intro-actions' }, sound, skip));
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', 'Welkom bij RoadToYourGoal');

  const label = () => {
    const blocked = !muted && audio?.state !== 'running';
    sound.textContent = muted ? '🔇 Geluid uit' : blocked ? '🔊 Tik voor geluid' : '🔊 Geluid aan';
  };
  const close = () => {
    clearTimeout(timer);
    void audio?.close();
    audio = null;
    layer.classList.add('is-leaving');
    setTimeout(() => { layer.remove(); done(); }, 300);
  };
  const closeAfter = (seconds: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(close, seconds * 1000);
  };
  const play = async () => {
    void audio?.close();
    const context = (audio = new AudioContext());
    label();
    // Zonder eerdere tik houdt de browser het geluid tegen; dan blijft dit wachten.
    await context.resume();
    if (audio !== context) return;
    playTune(context, context.currentTime + 0.05);
    label();
    // Herstart de animatie, zodat beeld en drop gelijk lopen.
    layer.classList.remove('is-playing');
    void layer.offsetWidth;
    layer.classList.add('is-playing');
    closeAfter(TUNE_SECONDS);
  };

  sound.onclick = () => {
    if (!muted && audio?.state === 'running') {
      muted = true;
      void audio.close();
      audio = null;
      label();
    } else {
      muted = false;
      void play();
    }
    localStorage.setItem(SOUND_KEY, muted ? 'uit' : 'aan');
  };
  skip.onclick = close;

  document.body.append(layer);
  label();
  closeAfter(4);
  if (!muted) void play().catch(() => {});
  return closed;
}
