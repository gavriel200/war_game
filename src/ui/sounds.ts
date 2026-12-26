/**
 * UI sounds (Next item 5: "clicks, alerts, with a volume setting"), synthesized with WebAudio so
 * there are no files to load: a soft wooden click for buttons and orders, a low two-note alert
 * when something needs you, the war horn, a bright chime when a building or a topic is done.
 * Quiet by design; the volume lives in the settings (0 = silent). Browsers only allow sound after
 * the first click, so nothing plays before then.
 */
export type SoundName = 'click' | 'alert' | 'horn' | 'done';

let ctx: AudioContext | null = null;
let volume = 0.5;

/** Sets the master volume (0–1). */
export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
}

function audio(): AudioContext | null {
  if (volume <= 0) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** One tone: `freq` Hz (gliding to `to`), `type` wave, starting `at` s from now, `len` s long. */
function tone(
  a: AudioContext,
  freq: number,
  to: number,
  type: OscillatorType,
  at: number,
  len: number,
  gain: number,
): void {
  const t0 = a.currentTime + at;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + len);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain * volume, t0 + Math.min(0.02, len / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + len + 0.02);
}

/** Plays a UI sound (silent when the volume is 0 or audio is unavailable). */
export function play(name: SoundName): void {
  const a = audio();
  if (!a) return;
  switch (name) {
    case 'click':
      tone(a, 900, 500, 'triangle', 0, 0.05, 0.12);
      return;
    case 'alert':
      tone(a, 520, 500, 'square', 0, 0.16, 0.06);
      tone(a, 390, 380, 'square', 0.18, 0.22, 0.06);
      return;
    case 'horn':
      tone(a, 150, 175, 'sawtooth', 0, 0.9, 0.09);
      tone(a, 225, 262, 'sawtooth', 0.05, 0.85, 0.05);
      return;
    case 'done':
      tone(a, 880, 880, 'sine', 0, 0.18, 0.1);
      tone(a, 1320, 1320, 'sine', 0.12, 0.3, 0.08);
      return;
  }
}
