/**
 * Place sounds (user, 2026-12-26: "add ambient when zooming into specific places like the town
 * hall, workplaces, work yards, fighting: each should have their own"; then "need to find better:
 * sword swing sounds, chop, people talking, busy street"). Close in on a place and hear it, from
 * real recordings (CC0, Freesound; credits in public/sounds/CREDITS.md):
 *
 * - each place loops a bed (a crowd, birds, a march) and its work (axes, picks, hammering and
 *   sawing, practice swords), and drops single hits in at random (a chop, a pick, a clash, a
 *   swing, the bell);
 * - how loud and how busy, and whether the beds play, is the Design Lab pick (Place Sounds).
 *
 * Files load on first need; changing place fades one out and the other in.
 */
import type { PlaceSoundStyle } from '../render/catalog/sounds';

export type Place = 'wood' | 'stone' | 'build' | 'hall' | 'drill' | 'battle';

interface Layer {
  file: string;
  gain: number;
}

interface Recipe {
  /** Under everything (skipped by styles without beds). */
  beds: readonly Layer[];
  /** The work, looping. */
  work: readonly Layer[];
  /** Single sounds dropped in at random, `rate` a second before the style's `busy`. */
  hits: readonly Layer[];
  rate: number;
}

const RECIPES: Record<Place, Recipe> = {
  wood: {
    beds: [{ file: 'forest-birds', gain: 0.55 }],
    work: [{ file: 'axe-chopping', gain: 0.9 }],
    hits: [{ file: 'wood-chop', gain: 0.6 }],
    rate: 0.35,
  },
  stone: {
    beds: [],
    work: [{ file: 'mining-group', gain: 0.95 }],
    hits: [{ file: 'pickaxe', gain: 0.6 }],
    rate: 0.5,
  },
  build: {
    beds: [],
    work: [
      { file: 'hammering', gain: 0.8 },
      { file: 'sawing', gain: 0.45 },
    ],
    hits: [{ file: 'hammer', gain: 0.6 }],
    rate: 0.4,
  },
  hall: {
    beds: [
      { file: 'medieval-festival', gain: 0.9 },
      { file: 'market-street', gain: 0.5 },
    ],
    work: [],
    hits: [{ file: 'bell', gain: 0.35 }],
    rate: 0.04,
  },
  drill: {
    beds: [],
    work: [{ file: 'wooden-swords', gain: 0.95 }],
    hits: [{ file: 'whoosh', gain: 0.5 }],
    rate: 0.6,
  },
  battle: {
    beds: [{ file: 'viking-march', gain: 0.7 }],
    work: [],
    hits: [
      { file: 'clash-1', gain: 0.7 },
      { file: 'clash-2', gain: 0.7 },
      { file: 'clash-3', gain: 0.7 },
      { file: 'clash-4', gain: 0.7 },
      { file: 'whoosh', gain: 0.5 },
    ],
    rate: 2.2,
  },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** Taps the output so the Design Lab can show a level meter (proof it's sounding). */
let meter: AnalyserNode | null = null;
let shown = 0;
const buffers = new Map<string, AudioBuffer | 'loading' | 'failed'>();
let style: PlaceSoundStyle | null = null;
let volume = 0.5;
let place: Place | null = null;
/** The loops playing for the current place, with their own gain (for the fade). */
let group: { gain: GainNode; sources: AudioBufferSourceNode[] } | null = null;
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
  meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  master.connect(meter);
  meter.connect(ctx.destination);
  return ctx;
}

/** The decoded sound, loading it on first ask (null until ready). */
function buffer(file: string): AudioBuffer | null {
  const b = buffers.get(file);
  if (b instanceof AudioBuffer) return b;
  if (b || !ctx) return null;
  buffers.set(file, 'loading');
  const c = ctx;
  fetch(`${import.meta.env.BASE_URL}sounds/${file}.mp3`)
    .then((r) => r.arrayBuffer())
    .then((data) => c.decodeAudioData(data))
    .then((decoded) => buffers.set(file, decoded))
    .catch(() => buffers.set(file, 'failed'));
  return null;
}

/** The place's loops in play: beds (if the style keeps them) and work. */
function loops(at: Place): Layer[] {
  const r = RECIPES[at];
  return [...(style?.beds ? r.beds : []), ...r.work];
}

/** Starts the place's loops that have loaded, in a group that fades as one. */
function startGroup(at: Place): void {
  if (!ctx || !master) return;
  const gain = ctx.createGain();
  gain.gain.value = 1;
  gain.connect(master);
  const sources: AudioBufferSourceNode[] = [];
  for (const layer of loops(at)) {
    const b = buffer(layer.file);
    if (!b) continue;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = layer.gain;
    src.connect(g).connect(gain);
    // A different moment each time, so a place never starts the same way.
    src.start(0, Math.random() * b.duration);
    sources.push(src);
  }
  group = { gain, sources };
}

function stopGroup(): void {
  if (!group || !ctx) return;
  const old = group;
  old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  window.setTimeout(() => {
    for (const s of old.sources) s.stop();
    old.gain.disconnect();
  }, 1500);
  group = null;
}

/** A single sound, a little higher or lower each time. */
function hit(layer: Layer): void {
  if (!ctx || !master) return;
  const b = buffer(layer.file);
  if (!b) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const g = ctx.createGain();
  g.gain.value = layer.gain * (0.7 + Math.random() * 0.3);
  src.connect(g).connect(master);
  src.start();
}

export function setPlaceStyle(s: PlaceSoundStyle): void {
  style = s;
}

export function setAmbienceVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
}

/**
 * Called each frame: the place the camera is close to (or null) and how close (0–1). Fades
 * between places and drops in their single sounds.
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
  // Load what this place needs ahead of time.
  if (at) for (const l of [...RECIPES[at].beds, ...RECIPES[at].work, ...RECIPES[at].hits]) buffer(l.file);
  if (at !== place) {
    wanted = 0;
    if (level < 0.05) {
      stopGroup();
      place = at;
    }
  } else wanted = at ? Math.max(0, Math.min(1, closeness)) : 0;
  // (Re)start the loops as the place's files come in.
  if (place) {
    const ready = loops(place).filter((l) => buffers.get(l.file) instanceof AudioBuffer).length;
    if (!group || group.sources.length < ready) {
      stopGroup();
      startGroup(place);
    }
  }
  level += (wanted - level) * Math.min(1, dt * 2);
  master.gain.value = level * style.volume * volume;
  if (!place || level < 0.02) return;
  const r = RECIPES[place];
  if (r.hits.length > 0 && Math.random() < r.rate * style.busy * dt) {
    const layer = r.hits[Math.floor(Math.random() * r.hits.length)];
    if (layer) hit(layer);
  }
}

/** The output's loudness now (0–1, for a meter): peaks held, falling back slowly. */
export function ambienceLevel(): number {
  if (!meter) return 0;
  const data = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(data);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  shown = Math.max(Math.min(1, peak * 1.6), shown * 0.93);
  return shown;
}

let loopId = 0;

/**
 * Design Lab: loops one place's sounds with a style (null stops). Call from a click: browsers
 * only start sound after one.
 */
export function playPlace(s: PlaceSoundStyle, at: Place | null): void {
  style = s;
  volume = 1;
  if (!audio() || !ctx) return;
  void ctx.resume();
  const id = ++loopId;
  let last = performance.now();
  const tick = (): void => {
    if (id !== loopId) return;
    const now = performance.now();
    updateAmbience((now - last) / 1000, at, at ? 1 : 0);
    last = now;
    if (at || level > 0.01) requestAnimationFrame(tick);
  };
  tick();
}

/** Every place, in order, with its name (for the lab). */
export const PLACES: readonly { id: Place; name: string }[] = [
  { id: 'wood', name: 'Woods' },
  { id: 'stone', name: 'Mine' },
  { id: 'build', name: 'Builders' },
  { id: 'hall', name: 'Town hall' },
  { id: 'drill', name: 'Drill yard' },
  { id: 'battle', name: 'A fight' },
];
