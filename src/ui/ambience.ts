/**
 * Place sounds (user, 2026-12-26: "add ambient music when zooming into specific places like the
 * town hall, workplaces, work yards, fighting: each should have their own"). Close in on a place
 * and hear it: axes and birds by the woods, picks on stone at the mine, hammers at the builders,
 * the crowd and the bell at the hall, clacks and shouts at the drill yards, clashes and a drum in
 * a fight. Synthesized with WebAudio (no recordings to fetch), quiet under the music; how busy and
 * how loud is the Design Lab pick (Place Sounds: render/catalog/sounds.ts).
 */
import type { PlaceSoundStyle } from '../render/catalog/sounds';

export type Place = 'wood' | 'stone' | 'build' | 'hall' | 'drill' | 'battle';

/** Sounds a second at each place (before the style's `busy`). */
const RATES: Record<Place, number> = {
  wood: 0.9,
  stone: 1.3,
  build: 1.1,
  hall: 0.25,
  drill: 1.4,
  battle: 2.6,
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let murmur: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let noise: AudioBuffer | null = null;
let style: PlaceSoundStyle | null = null;
let volume = 0.5;
let place: Place | null = null;
let level = 0;
let wanted = 0;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** A short burst of filtered noise. */
function burst(t: number, freq: number, q: number, len: number, gain: number): void {
  if (!ctx || !master || !noise) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5, len + 0.05);
}

/** A tone gliding from `f0` to `f1`, dying away over `len`. */
function tone(t: number, type: OscillatorType, f0: number, f1: number, len: number, gain: number): void {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + len + 0.05);
}

const SOUNDS: Record<Place, (t: number) => void> = {
  wood: (t) => {
    // An axe bites: a woody knock and a thump.
    burst(t, 900 + Math.random() * 300, 1.2, 0.12, 0.5);
    tone(t, 'sine', 140, 60, 0.14, 0.35);
  },
  stone: (t) => {
    // A pick on stone: a bright clink and a grit of chips.
    const f = 2200 + Math.random() * 600;
    tone(t, 'triangle', f, f * 0.97, 0.09, 0.25);
    tone(t, 'sine', f * 1.42, f * 1.4, 0.06, 0.12);
    burst(t, 4000, 2, 0.05, 0.2);
  },
  build: (t) => {
    // A hammer on timber.
    burst(t, 650 + Math.random() * 200, 3, 0.07, 0.45);
    tone(t, 'sine', 220, 120, 0.08, 0.25);
  },
  hall: (t) => {
    // Now and then the bell, else a voice in the crowd.
    if (Math.random() < 0.25)
      for (const [p, g] of [
        [1, 0.2],
        [2.01, 0.08],
        [2.98, 0.05],
      ] as const)
        tone(t, 'sine', 523 * p, 523 * p * 0.995, 2.4, g);
    else burst(t, 300 + Math.random() * 500, 4, 0.25, 0.12);
  },
  drill: (t) => {
    // Wooden practice weapons clacking, sometimes a shout.
    burst(t, 1700 + Math.random() * 500, 6, 0.04, 0.5);
    if (Math.random() < 0.15) tone(t, 'sawtooth', 260, 180, 0.22, 0.06);
  },
  battle: (t) => {
    // Blades and shields, and the drum.
    if (Math.random() < 0.3) tone(t, 'sine', 75, 42, 0.45, 0.5);
    else {
      const f = 1600 + Math.random() * 1200;
      for (const p of [1, 1.51, 2.27]) tone(t, 'triangle', f * p, f * p * 0.98, 0.25, 0.09);
      burst(t, 3000, 1, 0.08, 0.25);
    }
  },
};

/** Birdsong under the woods (when the style keeps its beds). */
function bird(t: number): void {
  const f = 2600 + Math.random() * 1400;
  for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++)
    tone(t + i * 0.13, 'sine', f, f * 1.35, 0.09, 0.05);
}

/** The crowd's murmur at the hall: soft filtered noise that rises and falls. */
function setMurmur(on: boolean): void {
  if (!ctx || !master || !noise) return;
  if (on && !murmur) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 450;
    f.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    src.connect(f).connect(gain).connect(master);
    src.start();
    murmur = { src, gain };
  } else if (!on && murmur) {
    murmur.src.stop();
    murmur = null;
  }
}

export function setPlaceStyle(s: PlaceSoundStyle): void {
  style = s;
}

export function setAmbienceVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
}

/**
 * Called each frame: the place the camera is close to (or null) and how close (0–1). Fades
 * between places and schedules their sounds.
 */
export function updateAmbience(dt: number, at: Place | null, closeness: number): void {
  if (!style || style.volume <= 0 || volume <= 0) {
    if (master) master.gain.value = 0;
    return;
  }
  if (!audio() || !ctx || !master || ctx.state !== 'running') {
    void ctx?.resume().catch(() => undefined);
    return;
  }
  if (at !== place) {
    // Fade out, then switch.
    wanted = 0;
    if (level < 0.05) {
      place = at;
      setMurmur(style.beds && at === 'hall');
    }
  } else wanted = at ? Math.max(0, Math.min(1, closeness)) : 0;
  level += (wanted - level) * Math.min(1, dt * 2);
  master.gain.value = level * style.volume * volume * 0.5;
  if (!place || level < 0.02) return;
  const rate = RATES[place] * style.busy;
  if (Math.random() < rate * dt) SOUNDS[place](ctx.currentTime + Math.random() * 0.05);
  if (style.beds && place === 'wood' && Math.random() < 0.25 * dt) bird(ctx.currentTime);
}

/** Design Lab: a few seconds of each place in turn (a click started it). */
export function demoAmbience(s: PlaceSoundStyle): void {
  style = s;
  volume = Math.max(volume, 0.6);
  if (!audio() || !ctx) return;
  void ctx.resume();
  const order: Place[] = ['wood', 'stone', 'build', 'hall', 'drill', 'battle'];
  let i = 0;
  let last = performance.now();
  const tick = (): void => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    const p = order[Math.floor(i / 180)] ?? null;
    updateAmbience(dt, p, 1);
    i++;
    if (p) requestAnimationFrame(tick);
    else updateAmbience(dt, null, 0);
  };
  tick();
}
