/**
 * Place sounds (user, 2026-12-26: "add ambient when zooming into specific places like the town
 * hall, workplaces, work yards, fighting: each should have their own"; then "need to find better:
 * sword swing sounds, chop, people talking, busy street"). Close in on a place and hear it, from
 * real recordings (CC0, Freesound; credits in public/sounds/CREDITS.md):
 *
 * - each place loops a bed (a crowd, birds) and its work (axes, picks, hammering and sawing,
 *   practice swords), and drops single hits in at random (a chop, a pick, the bell);
 * - a fight is heard blow by blow, live (user, 2026-12-26: "we don't have swords of metal, so
 *   just have the sounds for swing and throw of each weapon, and when there is a fight just play
 *   what is relevant and being done live"): each strike or throw near the camera plays its
 *   weapon's swing or throw, then its landing (a wooden knock on a body, a stone in the dirt);
 * - how loud and how busy, and whether the beds play, is the Design Lab pick (Place Sounds).
 *
 * Files load on first need; changing place fades one out and the other in.
 */
import type { PlaceSoundStyle } from '../render/catalog/sounds';
import type { WorkBlow } from '../render/workBlows';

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
  // The work itself is heard blow by blow, in time with the people's swings (workSound).
  wood: { beds: [{ file: 'forest-birds', gain: 0.55 }], work: [], hits: [], rate: 0 },
  stone: { beds: [], work: [], hits: [], rate: 0 },
  build: { beds: [], work: [], hits: [], rate: 0 },
  hall: {
    beds: [
      { file: 'medieval-festival', gain: 0.9 },
      { file: 'market-street', gain: 0.5 },
    ],
    work: [],
    // No bell (user, 2026-12-26: "why are there bell sounds on the base"): nothing rings it.
    hits: [],
    rate: 0,
  },
  // Soldiers at drill are heard blow by blow too, in time with their swings and throws.
  drill: { beds: [], work: [], hits: [], rate: 0 },
  // A fight has no loop of its own: each blow and throw is heard as it happens (fightSound).
  battle: { beds: [], work: [], hits: [], rate: 0 },
};

/** The wooden weapons of the game's fighters. */
export type Weapon = 'club' | 'spear' | 'sling' | 'javelin';

interface WeaponSounds {
  /** The swing or the throw. */
  start: readonly Layer[];
  /** Landing on someone. */
  hit: readonly Layer[];
  /** Landing on the ground (a missed throw). */
  miss: readonly Layer[];
}

const WEAPONS: Record<Weapon, WeaponSounds> = {
  club: {
    start: [{ file: 'club-swing', gain: 0.6 }],
    hit: [
      { file: 'club-hit', gain: 0.8 },
      { file: 'body-hit', gain: 0.7 },
    ],
    miss: [],
  },
  spear: {
    start: [{ file: 'swish', gain: 0.55 }],
    hit: [{ file: 'body-hit', gain: 0.8 }],
    miss: [],
  },
  sling: {
    start: [{ file: 'sling-fly', gain: 0.55 }],
    hit: [{ file: 'body-hit', gain: 0.55 }],
    miss: [{ file: 'stone-land', gain: 0.5 }],
  },
  javelin: {
    start: [{ file: 'javelin-throw', gain: 0.6 }],
    hit: [{ file: 'body-hit', gain: 0.75 }],
    miss: [{ file: 'stone-land', gain: 0.35 }],
  },
};

/** Every weapon, in order, with its name (for the lab). */
export const WEAPON_LIST: readonly { id: Weapon; name: string }[] = [
  { id: 'club', name: 'Club' },
  { id: 'spear', name: 'Spear' },
  { id: 'sling', name: 'Sling' },
  { id: 'javelin', name: 'Javelin' },
];

/** A melee blow's knock comes this long after its swing sound (s): the animation lands it as the
 *  attack happens, so barely any. */
const BLOW_LANDS = 0.03;

/** The single strike each work blow plays (the first in its recording), and how long. */
const WORK_SOUNDS: Record<WorkBlow, Layer> = {
  chop: { file: 'wood-chop', gain: 0.75 },
  mine: { file: 'pickaxe', gain: 0.7 },
  hammer: { file: 'hammer', gain: 0.6 },
  strike: { file: 'club-hit', gain: 0.7 },
  thrust: { file: 'swish', gain: 0.55 },
  throw: { file: 'javelin-throw', gain: 0.55 },
  sling: { file: 'sling-fly', gain: 0.5 },
};
const STRIKE_SECONDS = 0.45;
/** At most this many work blows per FIGHT_WINDOW (a big crew stays a rhythm, not a roar). */
const WORK_VOICES = 6;
let workWindowStart = 0;
let workVoices = 0;
/** Where each recording's first strike begins (s), and how much to lift it to full loudness. */
const onsets = new Map<string, { at: number; lift: number }>();

/** The first moment the sound gets loud (where its first strike starts), and its lift. */
function onsetOf(file: string, b: AudioBuffer): { at: number; lift: number } {
  const known = onsets.get(file);
  if (known) return known;
  const data = b.getChannelData(0);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  let at = 0;
  for (let i = 0; i < data.length; i++)
    if (Math.abs(data[i] ?? 0) > peak * 0.3) {
      at = Math.max(0, i / b.sampleRate - 0.01);
      break;
    }
  // Recordings come at very different levels: every strike is brought up to the same peak.
  const found = { at, lift: peak > 0 ? Math.min(6, 0.9 / peak) : 1 };
  onsets.set(file, found);
  return found;
}
/** At most this many blows are heard per FIGHT_WINDOW seconds (a big battle stays a din, not a roar). */
const FIGHT_VOICES = 6;
const FIGHT_WINDOW = 0.25;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** The live fight sounds, outside the place fade (they follow the blows, not the camera's place). */
let fightBus: GainNode | null = null;
let fightWindowStart = 0;
let fightVoices = 0;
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
  fightBus = ctx.createGain();
  fightBus.connect(meter);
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

/** A single sound, a little higher or lower each time, `delay` seconds from now. */
function hit(layer: Layer, out: AudioNode | null = master, loud = 1, delay = 0): void {
  if (!ctx || !out) return;
  const b = buffer(layer.file);
  if (!b) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const g = ctx.createGain();
  g.gain.value = layer.gain * loud * (0.7 + Math.random() * 0.3);
  src.connect(g).connect(out);
  src.start(ctx.currentTime + delay);
}

function pick(layers: readonly Layer[]): Layer | undefined {
  return layers[Math.floor(Math.random() * layers.length)];
}

/**
 * One work blow landing (an axe in wood, a pick in stone, a hammer), in time with the animation
 * that called it: only the recording's first strike, a little higher or lower each time. `loud`
 * (0–1) is how near it is to the camera.
 */
export function workSound(blow: WorkBlow, loud: number): void {
  if (!style || style.volume <= 0 || volume <= 0 || loud <= 0.02) return;
  if (!audio() || !ctx || !fightBus || ctx.state !== 'running') {
    void ctx?.resume().catch(() => undefined);
    return;
  }
  const layer = WORK_SOUNDS[blow];
  const b = buffer(layer.file);
  if (!b) return;
  if (ctx.currentTime - workWindowStart > FIGHT_WINDOW) {
    workWindowStart = ctx.currentTime;
    workVoices = 0;
  }
  if (workVoices >= WORK_VOICES) return;
  workVoices++;
  fightBus.gain.value = style.volume * volume;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = 0.92 + Math.random() * 0.16;
  const g = ctx.createGain();
  const strike = onsetOf(layer.file, b);
  const peak = layer.gain * strike.lift * loud * (0.75 + Math.random() * 0.25);
  const t = ctx.currentTime;
  g.gain.setValueAtTime(peak, t);
  g.gain.setValueAtTime(peak, t + STRIKE_SECONDS * 0.6);
  g.gain.linearRampToValueAtTime(0, t + STRIKE_SECONDS);
  src.connect(g).connect(fightBus);
  src.start(t, strike.at, STRIKE_SECONDS);
}

/**
 * One blow or throw of a fight, heard as it happens: the weapon's swing or throw now, then its
 * landing (after `flight` seconds for a throw). `loud` (0–1) is how near it is to the camera.
 */
export function fightSound(weapon: Weapon, landed: boolean, flight: number, loud: number): void {
  if (!style || style.volume <= 0 || volume <= 0 || loud <= 0.02) return;
  if (!audio() || !ctx || !fightBus || ctx.state !== 'running') {
    void ctx?.resume().catch(() => undefined);
    return;
  }
  const w = WEAPONS[weapon];
  for (const l of [...w.start, ...w.hit, ...w.miss, { file: 'grunt', gain: 0 }]) buffer(l.file);
  if (ctx.currentTime - fightWindowStart > FIGHT_WINDOW) {
    fightWindowStart = ctx.currentTime;
    fightVoices = 0;
  }
  if (fightVoices >= FIGHT_VOICES) return;
  fightVoices++;
  fightBus.gain.value = style.volume * volume;
  const start = pick(w.start);
  if (start) hit(start, fightBus, loud);
  const lands = flight > 0 ? flight : BLOW_LANDS;
  const end = pick(landed ? w.hit : w.miss);
  if (end) hit(end, fightBus, loud, lands);
  if (landed && Math.random() < 0.2) hit({ file: 'grunt', gain: 0.45 }, fightBus, loud, lands + 0.05);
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

/** Design Lab: one blow or throw of a weapon, landing (call from a click). */
export function playBlow(s: PlaceSoundStyle, weapon: Weapon): void {
  style = s;
  volume = 1;
  if (!audio() || !ctx) return;
  const ranged = weapon === 'sling' || weapon === 'javelin';
  const go = (): void => fightSound(weapon, true, ranged ? 0.7 : 0, 1);
  // The first time, wait for the files to load.
  const w = WEAPONS[weapon];
  const ready = [...w.start, ...w.hit].every((l) => buffers.get(l.file) instanceof AudioBuffer);
  void ctx.resume().then(() => {
    if (ready) go();
    else {
      for (const l of [...w.start, ...w.hit]) buffer(l.file);
      window.setTimeout(go, 400);
    }
  });
}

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
    const dt = (now - last) / 1000;
    updateAmbience(dt, at, at ? 1 : 0);
    // Work in the lab: a crew of three, each on their own beat (as their swings would land).
    const crew: WorkBlow | null =
      at === 'wood'
        ? 'chop'
        : at === 'stone'
          ? 'mine'
          : at === 'build'
            ? 'hammer'
            : at === 'drill'
              ? 'strike'
              : null;
    if (crew) {
      for (let i = 0; i < 3; i++) {
        const period = (crew === 'hammer' ? 0.8 : 1.4) + i * 0.23;
        const before = ((now - dt * 1000) / 1000 + i * 0.37) % period;
        const after = (now / 1000 + i * 0.37) % period;
        if (after < before) workSound(crew, 1 - i * 0.25);
      }
    }
    // A fight in the lab: blows and throws of every weapon, as a skirmish would sound.
    if (at === 'battle' && Math.random() < 2.5 * s.busy * dt) {
      const w = WEAPON_LIST[Math.floor(Math.random() * WEAPON_LIST.length)];
      const ranged = w?.id === 'sling' || w?.id === 'javelin';
      if (w)
        fightSound(
          w.id,
          Math.random() < 0.6,
          ranged ? 0.5 + Math.random() * 0.6 : 0,
          0.6 + Math.random() * 0.4,
        );
    }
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
