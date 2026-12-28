/**
 * Opstarttune: korte synthwave-opbouw met een drop, volledig in code. Geen geluidsbestand nodig.
 * 128 bpm: vier tellen spanning, zeven tellen beat, en een slotakkoord dat uitklinkt.
 */
const BEAT = 60 / 128;
const DROP = 4 * BEAT;
const FINALE = 11 * BEAT;
export const TUNE_SECONDS = FINALE + 1.9;

const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Akkoorden in A-mineur: Am, F, C, G en als slot A-majeur, dat klinkt als "gehaald". */
const CHORDS = [
  { at: 0, bass: 33, notes: [57, 60, 64] },
  { at: 2, bass: 29, notes: [57, 60, 65] },
  { at: 4, bass: 36, notes: [55, 60, 64] },
  { at: 5.5, bass: 31, notes: [55, 59, 62] },
];
/** [tel na de drop, noot, lengte in tellen] */
const HOOK = [
  [0, 76, 0.5], [0.75, 79, 0.25], [1, 81, 0.75], [2, 84, 0.5], [2.75, 83, 0.25], [3, 79, 0.75],
  [4, 76, 0.5], [4.75, 79, 0.25], [5, 84, 0.5], [5.5, 86, 0.5], [6, 88, 0.5], [6.5, 91, 0.5],
] as const;

export function playTune(ctx: BaseAudioContext, start: number): void {
  const master = ctx.createGain();
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, ratio: 8, attack: 0.003, release: 0.12 });
  master.gain.value = 0.55;
  master.connect(limiter).connect(ctx.destination);

  // Echo voor de melodie, op de maat.
  const echo = new DelayNode(ctx, { delayTime: BEAT * 0.75 });
  const feedback = new GainNode(ctx, { gain: 0.34 });
  const echoTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200 });
  echo.connect(echoTone).connect(feedback).connect(echo);
  echoTone.connect(new GainNode(ctx, { gain: 0.4 })).connect(master);

  // Alles behalve de drums duikt weg op elke kick: dat geeft de pompende beat.
  const pump = ctx.createGain();
  pump.connect(master);

  const noise = noiseBuffer(ctx);
  const at = (beat: number) => start + DROP + beat * BEAT;

  function synth(frequency: number, time: number, length: number, volume: number, type: OscillatorType, output: AudioNode, detunes: number[] = [0], attack = 0.006) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + attack);
    gain.gain.setValueAtTime(volume, Math.max(time + attack, time + length * 0.6));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    gain.connect(output);
    for (const detune of detunes) {
      const osc = new OscillatorNode(ctx, { type, frequency, detune });
      osc.connect(gain);
      osc.start(time);
      osc.stop(time + length + 0.02);
    }
  }

  function hit(time: number, length: number, volume: number, type: BiquadFilterType, frequency: number) {
    const source = new AudioBufferSourceNode(ctx, { buffer: noise });
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    source.connect(new BiquadFilterNode(ctx, { type, frequency })).connect(gain).connect(master);
    source.start(time);
    source.stop(time + length);
  }

  function kick(time: number, volume = 0.95) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.32);
    osc.connect(gain).connect(master);
    osc.start(time);
    osc.stop(time + 0.34);
    pump.gain.setValueAtTime(0.22, time);
    pump.gain.linearRampToValueAtTime(1, time + BEAT * 0.62);
  }

  const clap = (time: number, volume = 0.42) => [0, 0.012, 0.026].forEach((d) => hit(time + d, 0.15, volume, 'bandpass', 1700));

  // --- Opbouw: arpeggio dat opengaat, aanzwellende ruis en een roffel ---
  const sweep = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 7 });
  sweep.frequency.setValueAtTime(260, start);
  sweep.frequency.exponentialRampToValueAtTime(6500, start + DROP);
  sweep.connect(pump);
  const arp = [57, 64, 69, 72, 76, 72, 69, 64];
  for (let i = 0; i < 16; i++) synth(midi(arp[i % 8]! + (i >= 8 ? 12 : 0)), start + (i * BEAT) / 4, BEAT / 4, 0.09 + i * 0.012, 'sawtooth', sweep, [-7, 7]);

  const riser = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const riserTone = new BiquadFilterNode(ctx, { type: 'bandpass', Q: 1.6 });
  const riserGain = ctx.createGain();
  riserTone.frequency.setValueAtTime(350, start);
  riserTone.frequency.exponentialRampToValueAtTime(7500, start + DROP);
  riserGain.gain.setValueAtTime(0.0001, start);
  riserGain.gain.exponentialRampToValueAtTime(0.7, start + DROP - 0.06);
  riserGain.gain.linearRampToValueAtTime(0, start + DROP - 0.01);
  riser.connect(riserTone).connect(riserGain).connect(master);
  riser.start(start);
  riser.stop(start + DROP);
  for (let i = 0; i < 4; i++) hit(start + 2 * BEAT + (i * BEAT) / 4, 0.09, 0.12 + i * 0.03, 'highpass', 1400);
  for (let i = 0; i < 7; i++) hit(start + 3 * BEAT + (i * BEAT) / 8, 0.06, 0.2 + i * 0.03, 'highpass', 1600);

  // --- Drop ---
  hit(at(0), 1.3, 0.34, 'highpass', 4500);
  for (let beat = 0; beat < 7; beat++) {
    kick(at(beat));
    if (beat % 2 === 1) clap(at(beat));
    hit(at(beat + 0.5), 0.07, 0.2, 'highpass', 8500);
    for (const step of [0.25, 0.75]) hit(at(beat + step), 0.035, 0.09, 'highpass', 9500);
  }
  kick(at(6.75), 0.7);

  const bassTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 620, Q: 3 });
  bassTone.connect(pump);
  const padTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3800 });
  padTone.connect(pump);
  CHORDS.forEach((chord, i) => {
    const end = CHORDS[i + 1]?.at ?? 7;
    for (let beat = chord.at; beat < end; beat += 0.5) synth(midi(chord.bass + (beat % 1 ? 12 : 0)), at(beat), BEAT * 0.46, 0.3, 'sawtooth', bassTone, [-5, 5]);
    for (const note of chord.notes) synth(midi(note), at(chord.at), (end - chord.at) * BEAT, 0.055, 'sawtooth', padTone, [-14, -5, 5, 14], 0.02);
  });

  const lead = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5200, Q: 1.5 });
  lead.connect(master);
  lead.connect(echo);
  for (const [beat, note, length] of HOOK) synth(midi(note), at(beat), length * BEAT, 0.085, 'square', lead, [-6, 6]);

  // --- Slotakkoord ---
  const finale = start + FINALE;
  kick(finale, 1);
  clap(finale, 0.5);
  hit(finale, 1.8, 0.3, 'highpass', 4200);
  synth(midi(33), finale, 1.5, 0.34, 'triangle', master);
  for (const note of [57, 61, 64, 69, 73, 76]) synth(midi(note), finale, 1.7, 0.05, 'sawtooth', padTone, [-12, 0, 12]);
  synth(midi(93), finale, 0.9, 0.06, 'square', lead, [-6, 6]);
}

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}
