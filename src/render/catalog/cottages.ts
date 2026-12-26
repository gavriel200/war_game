/**
 * Town houses (user: "more life, like small normal houses that start to be
 * built with time around the buildings… along paths too; they slowly build
 * and improve as the player improves the base"): the ordinary homes that grow
 * up around a town (render/townLife.ts). Four tiers each, from a first hut to
 * a two-storey townhouse; the town hall's level sets how far they go. One
 * merged geometry per tier, so the town draws every house of a tier at once.
 * Built from the shared material colors, so World Colors repaints them.
 */
import { WEB_SHAPES, WEB_TIERS, webHouse } from './webHouses';
import { STREET_TIERS, streetHouse } from './streetHouses';
import type { BufferGeometry, Mesh } from 'three';
import { Kit, LOGS, PLASTER, SHINGLE, SLATE, STONE, STONE_DARK, TIMBER, TIMBER_DARK } from './levelKit';
import { DATA as HOME_A } from '../prebuilt/data/homeA';
import { DATA as HOME_B } from '../prebuilt/data/homeB';
import { OUR_SWATCHES, prebuiltGeometry, TEAM } from '../prebuilt/prebuilt';
import type { VariantMeta } from './types';

export const COTTAGE_TIERS = 4;

export interface CottageStyle extends VariantMeta {
  /** The house at `tier` (1–4) in one of COTTAGE_SHAPES `shape`s, standing on (0, 0), door toward +z. */
  build(tier: number, shape?: number): BufferGeometry;
  /**
   * Background houses (user: "a player should know it's not a real building, just for
   * feeling"): drawn this much smaller than the town's real buildings (default 1).
   */
  scale?: number;
  /** How the town grows (user: "show more options of how it's building over time"); default spread out. */
  growth?: TownGrowth;
  /** How many stages its houses go through (default COTTAGE_TIERS); the hall's level caps them. */
  tiers?: number;
  /** How many shapes each stage comes in (default COTTAGE_SHAPES). */
  shapes?: number;
}

/**
 * How a town's houses spread (render/townLife.ts): how close they stand,
 * how many a town earns, how strongly they line the roads and in what step.
 */
export interface TownGrowth {
  /** Clear ground between two houses (m, centre to centre). */
  readonly spacing: number;
  /** Houses per point of town size (a building level, or four road segments). */
  readonly perPoint: number;
  /** Metres between houses along a road, and how far back from it they stand. */
  readonly roadStep: number;
  readonly roadOffset: number;
  /** Preference for road fronts over spots round buildings (bigger: streets first). */
  readonly roadPull: number;
  /** Preference for spots beside houses already standing (bigger: tight clusters). */
  readonly neighbourPull: number;
  /** Share (0–1) of spots left empty (gardens, yards), so packed streets still have gaps. */
  readonly gaps?: number;
  /**
   * A street town (render/townStreets.ts): main roads out of the centre, side streets and lanes
   * branching off them, houses only on plots along them, the centre first.
   */
  readonly streets?: boolean;
  /** Streets laid as a spider web (render/townStreets.ts planWeb): roads out, rings round. */
  readonly web?: boolean;
  /** Street widths as a share of STREET_WIDTH (default 1), and the web's ring spacing (m, default 7). */
  readonly streetScale?: number;
  readonly ring?: number;
  /** Street towns: extra branching (0 = as planned, 1 = a road more and many more side streets). */
  readonly branches?: number;
  /** Street towns: how much streets wander (1 = as planned). */
  readonly wobble?: number;
  /** Size of the town's people (default 0.95). */
  readonly walkerScale?: number;
  /** Seconds a house stands in scaffolding while improved (default 14). */
  readonly upgradeSeconds?: number;
  /** Game seconds between new houses and between improvements (default 12 and 9). */
  readonly buildEvery?: number;
  readonly improveEvery?: number;
}

/** The first towns: houses a lane apart, a few along the roads. */
export const SPREAD_GROWTH: TownGrowth = {
  spacing: 4.0,
  perPoint: 1.0,
  roadStep: 5,
  roadOffset: 3.6,
  roadPull: 4,
  neighbourPull: 3,
};

/**
 * Quietens a house's colours so it sits back from the real buildings: `mute`
 * 0–1 toward grey, `lift` 0–1 toward a pale haze (like distance in a painting).
 */
export function quietGeometry(geo: BufferGeometry, mute: number, lift: number): BufferGeometry {
  const col = geo.getAttribute('color');
  if (!col) return geo;
  const a = col.array as Float32Array;
  for (let i = 0; i < a.length; i += 3) {
    const r = a[i] ?? 0;
    const g = a[i + 1] ?? 0;
    const b = a[i + 2] ?? 0;
    const l = r * 0.3 + g * 0.59 + b * 0.11;
    a[i] = (r + (l - r) * mute) * (1 - lift) + 0.86 * lift;
    a[i + 1] = (g + (l - g) * mute) * (1 - lift) + 0.84 * lift;
    a[i + 2] = (b + (l - b) * mute) * (1 - lift) + 0.8 * lift;
  }
  col.needsUpdate = true;
  return geo;
}

const THATCH = 0xc9a24e;
const DOOR = 0x5a3a22;
const TILE = 0xb5452c;

/** A merged Kit as one geometry (houses are drawn instanced). */
function geometryOf(k: Kit): BufferGeometry {
  return (k.mesh() as Mesh).geometry;
}

/** Log walls of `w` x `d`, `h` high, around (0, 0). */
function logWalls(k: Kit, w: number, d: number, h: number): void {
  for (let row = 0, y = 0.1; y < h; y += 0.2, row++) {
    k.log('x', -w / 2, w / 2, y, d / 2, 0.1, LOGS[row % 3] ?? TIMBER);
    k.log('x', -w / 2, w / 2, y, -d / 2, 0.1, LOGS[(row + 1) % 3] ?? TIMBER);
  }
  k.box(w - 0.12, h, d - 0.12, TIMBER, 0, h / 2, 0);
}

/** Plaster walls with timber corner posts and a sill beam (the half-timber look). */
function plasterWalls(k: Kit, w: number, d: number, h: number, frame = true): void {
  k.box(w, h, d, PLASTER, 0, h / 2, 0);
  if (!frame) return;
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    k.box(0.12, h, 0.12, TIMBER_DARK, (x * w) / 2, h / 2, (z * d) / 2);
  k.box(w + 0.04, 0.1, d + 0.04, TIMBER_DARK, 0, h - 0.05, 0);
  k.box(w + 0.04, 0.1, d + 0.04, TIMBER_DARK, 0, 0.05, 0);
  // A diagonal brace on the front either side of the door.
  for (const s of [-1, 1])
    k.box(0.08, h * 0.9, 0.04, TIMBER_DARK, s * w * 0.3, h / 2, d / 2 + 0.03, [0, 0, s * 0.5]);
}

function door(k: Kit, d: number, h = 1.0, x = 0): void {
  k.box(0.5, h, 0.05, DOOR, x, h / 2, d / 2 + 0.03);
}

function windowsFront(k: Kit, d: number, xs: readonly number[], y: number): void {
  for (const x of xs) k.window(x, y, d / 2 + 0.03, 'z+', 0.38);
}

function chimney(k: Kit, x: number, z: number, top: number): void {
  k.box(0.34, top, 0.34, STONE, x, top / 2, z);
  k.box(0.4, 0.08, 0.4, STONE_DARK, x, top, z);
}

/** A little garden patch with a wattle fence in front of the door's side. */
function garden(k: Kit, x: number, z: number): void {
  k.box(1.0, 0.04, 0.7, 0x6b4f32, x, 0.02, z);
  for (let i = 0; i < 4; i++) k.box(0.12, 0.12, 0.12, 0x5f9a3c, x - 0.35 + i * 0.23, 0.1, z);
  for (const s of [-1, 1]) k.box(1.05, 0.2, 0.04, 0xa8844e, x, 0.15, z + s * 0.37);
}

/** House shapes per tier: a cottage, a longhouse with a lean-to, an L with a side wing. */
export const COTTAGE_SHAPES = 3;

/** Yard dressing: a woodpile against a wall. */
function woodpile(k: Kit, x: number, z: number, along: 'x' | 'z'): void {
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) {
      const o = (i - (2 - row) / 2) * 0.2;
      const y = 0.1 + row * 0.17;
      if (along === 'x') k.log('x', x - 0.45, x + 0.45, y, z + o, 0.09, LOGS[(i + row) % 3] ?? TIMBER);
      else k.log('z', z - 0.45, z + 0.45, y, x + o, 0.09, LOGS[(i + row) % 3] ?? TIMBER);
    }
}

function barrel(k: Kit, x: number, z: number): void {
  k.cyl(0.24, 0.5, TIMBER, x, 0.25, z, undefined, 8);
  k.cyl(0.255, 0.05, TIMBER_DARK, x, 0.12, z, undefined, 8);
  k.cyl(0.255, 0.05, TIMBER_DARK, x, 0.38, z, undefined, 8);
}

function bench(k: Kit, x: number, z: number): void {
  k.box(0.9, 0.06, 0.26, TIMBER, x, 0.38, z);
  for (const s of [-1, 1]) k.box(0.08, 0.36, 0.22, TIMBER_DARK, x + s * 0.36, 0.18, z);
}

/** A low wattle fence closing a yard behind the house. */
function yardFence(k: Kit, w: number, z0: number, z1: number): void {
  for (const x of [-w / 2 - 0.4, w / 2 + 0.4]) {
    k.box(0.05, 0.42, z1 - z0, 0xa8844e, x, 0.24, (z0 + z1) / 2);
    for (let z = z0; z <= z1 + 0.01; z += 0.55) k.cyl(0.04, 0.55, TIMBER_DARK, x, 0.27, z, undefined, 5);
  }
  k.box(w + 0.8, 0.42, 0.05, 0xa8844e, 0, 0.24, z0);
}

/** A sloping lean-to on the house's +x side (a shed for wood, tools or a cow). */
function leanTo(k: Kit, w: number, d: number, h: number, roof: number): void {
  const x = w / 2 + 0.55;
  for (const z of [-d / 2 + 0.15, d / 2 - 0.15])
    k.cyl(0.06, h * 0.75, TIMBER_DARK, x + 0.45, h * 0.37, z, undefined, 6);
  k.box(1.25, 0.07, d + 0.2, roof, x, h * 0.82, 0, [0, 0, -0.35]);
  woodpile(k, x, 0, 'z');
}

type Walls = (k: Kit, tier: number, w: number, d: number, h: number) => void;

/** A side wing's walls at (cx, cz): logs on huts, framed plaster after, stone on townhouses. */
function wing(k: Kit, tier: number, w: number, d: number, h: number, cx: number, cz: number): void {
  const body = tier === 1 ? (LOGS[0] ?? TIMBER) : tier === 4 ? STONE : PLASTER;
  k.box(w, h, d, body, cx, h / 2, cz);
  if (tier === 1) {
    for (let y = 0.15; y < h; y += 0.2) k.box(w + 0.06, 0.05, d + 0.06, LOGS[2] ?? TIMBER, cx, y, cz);
    return;
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.11, h, 0.11, TIMBER_DARK, cx + (sx * w) / 2, h / 2, cz + (sz * d) / 2);
  k.box(w + 0.04, 0.09, d + 0.04, TIMBER_DARK, cx, h - 0.05, cz);
}

/** The four tiers and three shapes in one look: walls, roof and dressing. */
function cottages(look: {
  roof: (tier: number) => number;
  /** The longhouses' roof (a second color in the street). */
  alt: (tier: number) => number;
  walls: Walls;
  steep: number;
}): (tier: number, shape?: number) => BufferGeometry {
  return (tier, shape = 0) => {
    const k = new Kit();
    const t = Math.min(COTTAGE_TIERS, Math.max(1, tier));
    const sh = ((shape % COTTAGE_SHAPES) + COTTAGE_SHAPES) % COTTAGE_SHAPES;
    const long = sh === 1 ? 1.4 : 1;
    const w = ([2.0, 2.4, 2.8, 3.0][t - 1] ?? 2.4) * long;
    const d = [1.6, 1.9, 2.2, 2.4][t - 1] ?? 1.9;
    const h = ([1.1, 1.4, 1.8, 1.2][t - 1] ?? 1.4) * (sh === 1 ? 0.88 : 1);
    const roof = sh === 1 ? look.alt(t) : look.roof(t);
    look.walls(k, t, w, d, h);
    let top = h;
    if (t === 4) {
      // A timber upper floor jutting out over the stone ground floor.
      k.box(w + 0.3, 1.3, d + 0.3, PLASTER, 0, h + 0.65, 0);
      for (let x = -(w + 0.3) / 2; x <= (w + 0.3) / 2 + 0.01; x += (w + 0.3) / (sh === 1 ? 4 : 2))
        k.box(0.12, 1.3, 0.1, TIMBER_DARK, x, h + 0.65, (d + 0.3) / 2 + 0.03);
      k.box(w + 0.34, 0.12, d + 0.34, TIMBER_DARK, 0, h + 0.02, 0);
      windowsFront(k, d + 0.3, sh === 1 ? [-1.4, -0.5, 0.5, 1.4] : [-0.75, 0.75], h + 0.7);
      top = h + 1.3;
    }
    const doorX = sh === 1 ? -w * 0.22 : sh === 2 ? w * 0.2 : 0;
    door(k, d, Math.min(1.0, h - 0.05), doorX);
    if (t >= 2 && sh !== 2)
      windowsFront(k, d, sh === 1 ? [w * 0.1, w * 0.32] : [w * 0.3], Math.min(0.75, h * 0.55));
    const rise = look.steep * (0.8 + t * 0.15) * (sh === 1 ? 0.85 : 1);
    // Ridge along x: the roof runs the house's length with eaves over the front and back.
    k.gable(d + 0.5, w + 0.45, top, rise, roof, 0, 0, 'x');
    if (sh === 2) {
      // A side wing toward the front, its own gable facing the street.
      const ww = w * 0.55;
      const wd = d * 0.8;
      const wx = -w / 2 + ww / 2;
      const wz = d / 2 + wd / 2 - 0.1;
      const wh = Math.min(h, 1.3);
      wing(k, t, ww, wd, wh, wx, wz);
      k.gable(ww + 0.4, wd + 0.3, wh, rise * 0.8, roof, wx, wz, 'z');
      k.window(wx, Math.min(0.7, wh * 0.55), wz + wd / 2 + 0.03, 'z+', 0.36);
    }
    if (sh === 1) leanTo(k, w, d, h, roof);
    if (t >= 3) {
      const cx = sh === 2 ? w * 0.3 : -w * 0.3;
      chimney(k, cx, -d * 0.2, top + rise * 0.7 + 0.35);
    }
    // Yard life, different per shape so neighbours differ.
    if (sh === 0) {
      if (t >= 2) garden(k, -w / 2 - 0.7, d / 2 + 0.2);
      if (t >= 1) woodpile(k, w / 2 + 0.35, -d * 0.1, 'z');
      if (t >= 3) bench(k, w * 0.25, d / 2 + 0.35);
    } else if (sh === 1) {
      barrel(k, doorX + 0.6, d / 2 + 0.3);
      if (t >= 2) yardFence(k, w, -d / 2 - 1.5, -d / 2 - 0.1);
      if (t >= 3) garden(k, 0, -d / 2 - 0.85);
    } else {
      if (t >= 2) barrel(k, w / 2 - 0.2, d / 2 + 0.35);
      if (t >= 2) barrel(k, w / 2 + 0.28, d / 2 + 0.25);
      if (t >= 3) garden(k, w / 2 + 0.2, -d / 2 - 0.6);
    }
    return geometryOf(k);
  };
}

const THATCHED_LOOK: Parameters<typeof cottages>[0] = {
  roof: (t) => (t >= 4 ? SHINGLE : THATCH),
  alt: (t) => (t >= 3 ? SHINGLE : 0xb8923f),
  walls: (k, t, w, d, h) =>
    t === 1 ? logWalls(k, w, d, h) : t === 4 ? stoneFloor(k, w, d, h) : plasterWalls(k, w, d, h, t >= 3),
  steep: 0.95,
};

/**
 * More kinds of small house in one town (user, eleventh lab batch: "add more variety of small
 * houses"): the ready-made homes (shapes 0–2) mixed with the five web-town houses in `look`
 * (shapes 3–7), whose five stages are spread over the town's four.
 */
const MIXED_SHAPES = 3 + WEB_SHAPES;
function mixedHouse(look: 'plaster' | 'timber') {
  return (tier: number, shape = 0): BufferGeometry =>
    shape < 3
      ? quietGeometry(kaykitHome(tier, shape), 0.22, 0.05)
      : webHouse(
          look,
          [1, 2, 4, 5][Math.min(COTTAGE_TIERS, Math.max(1, tier)) - 1] ?? 1,
          (shape - 3) % WEB_SHAPES,
        );
}

export const COTTAGE_STYLES: readonly CottageStyle[] = [
  {
    id: 'thatched-cottages',
    name: 'Thatched Cottages',
    description:
      'Homely: log huts that become plaster cottages under thick golden thatch, a chimney and a garden patch as the town grows; shingles and a timber upper floor at the top.',
    round: 1,
    levels: COTTAGE_TIERS,
    build: cottages(THATCHED_LOOK),
  },
  {
    id: 'timber-homes',
    name: 'Timber Homes',
    description:
      'Half-timbered from the start: dark beams on cream plaster, wood shingle roofs, slate on the townhouses; a tidy town of craftsmen.',
    round: 1,
    levels: COTTAGE_TIERS,
    build: cottages({
      roof: (t) => (t >= 4 ? SLATE : SHINGLE),
      alt: (t) => (t >= 3 ? TILE : THATCH),
      walls: (k, t, w, d, h) => (t === 4 ? stoneFloor(k, w, d, h) : plasterWalls(k, w, d, h, true)),
      steep: 0.85,
    }),
  },
  {
    id: 'storybook-houses',
    name: 'Storybook Houses',
    description:
      'Steep red tile roofs over cream and timber walls, tall chimneys: the bright storybook village of your reference pictures, getting grander with every town hall level.',
    round: 1,
    levels: COTTAGE_TIERS,
    build: cottages({
      roof: (t) => (t === 1 ? THATCH : TILE),
      alt: (t) => (t <= 2 ? THATCH : 0xc4683a),
      walls: (k, t, w, d, h) =>
        t === 1 ? logWalls(k, w, d, h) : t === 4 ? stoneFloor(k, w, d, h) : plasterWalls(k, w, d, h, true),
      steep: 1.25,
    }),
  },
  {
    id: 'kaykit-homes',
    name: 'Ready-made Homes',
    description:
      'Ready-made house models (KayKit Medieval, free CC0) repainted in our palette: red tile and golden thatch roofs, cream walls and timber; bigger with every tier. A first try of building on finished models instead of making every piece ourselves.',
    round: 3,
    levels: COTTAGE_TIERS,
    build: kaykitHome,
  },
  // Round 4 (user: "show how it will look around other buildings and roads… make it so a
  // player knows it's not a real building but a background building, just for feeling").
  // Quieter colours (toward grey and a pale haze) and a smaller size set them back from the
  // real buildings, which keep strong colours, the team banner and the selection outline.
  {
    id: 'quiet-homes',
    name: 'Quiet Homes',
    description:
      'The ready-made homes as background: colours half-muted toward a soft haze, a little smaller than real buildings, so the town hall and workshops stand out and these read as the townsfolk’s homes. Shown in three scenes: a first hamlet, a road, a walled town.',
    round: 4,
    levels: COTTAGE_TIERS,
    scale: 0.88,
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.45, 0.12),
  },
  {
    id: 'faded-cottages',
    name: 'Faded Cottages',
    description:
      'Our own thatched cottages, faded like a painted backdrop: muted colours, a pale haze, slightly smaller; the real buildings keep full colour in front of them.',
    round: 4,
    levels: COTTAGE_TIERS,
    scale: 0.9,
    build: (tier, shape) => quietGeometry(cottages(THATCHED_LOOK)(tier, shape), 0.4, 0.1),
  },
  {
    id: 'tiny-hamlet',
    name: 'Tiny Hamlet',
    description:
      'Ready-made homes at three-quarter size, colours only lightly muted: a dollhouse village between the real buildings, clearly scenery by its size. Now more like a town: houses closer together, more of them, lining the roads, and each one put in scaffolding while it is improved.',
    round: 4,
    levels: COTTAGE_TIERS,
    scale: 0.72,
    growth: { spacing: 2.4, perPoint: 2.0, roadStep: 2.8, roadOffset: 2.6, roadPull: 8, neighbourPull: 5 },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
  // Round 5 (user on Tiny Hamlet: "show more around town and around roads… more like a city,
  // next to each other… show more options of how it's building over time"): the same houses,
  // three ways for the town to grow.
  {
    id: 'hamlet-streets',
    name: 'Tiny Hamlet · Streets',
    description:
      'Tiny Hamlet houses that follow the roads first: shoulder to shoulder in rows down both sides of every road, doors on the street, so each road you lay becomes a street; round the buildings only once the streets are full.',
    round: 5,
    levels: COTTAGE_TIERS,
    scale: 0.72,
    growth: { spacing: 2.5, perPoint: 1.8, roadStep: 2.6, roadOffset: 2.5, roadPull: 12, neighbourPull: 3 },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
  {
    id: 'hamlet-close-town',
    name: 'Tiny Hamlet · Close-packed Town',
    description:
      'Tiny Hamlet houses packed like a walled medieval town: many of them, almost touching, filling every gap round the hall and the buildings before the town spreads, narrow lanes between them.',
    round: 5,
    levels: COTTAGE_TIERS,
    scale: 0.72,
    growth: { spacing: 2.3, perPoint: 2.2, roadStep: 2.6, roadOffset: 2.4, roadPull: 4, neighbourPull: 7 },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
  {
    id: 'hamlet-villages',
    name: 'Tiny Hamlet · Village Clusters',
    description:
      'Tiny Hamlet houses in little clusters: each new house joins a knot of three or four close round a shared yard, the knots a lane apart, scattered round the town and along the roads like farmsteads becoming a town.',
    round: 5,
    levels: COTTAGE_TIERS,
    scale: 0.72,
    growth: { spacing: 2.6, perPoint: 1.4, roadStep: 4.5, roadOffset: 3.2, roadPull: 3, neighbourPull: 9 },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
  // Round 6 (user on Tiny Hamlet: "like number 8 on the streets of the roads, like 9 packed around
  // the main base and other places; see what is best to have packed and sometimes gaps; add more
  // levels of evolution, the towns should start super simple and smaller and then grow with time").
  {
    id: 'hamlet-town',
    name: 'Tiny Hamlet · Growing Town',
    description:
      'Streets (8) and Close-packed (9) together: houses packed round the hall and the buildings, rows along every road, with a garden left empty here and there so it never looks stamped. And it starts small: the first homes are little thatched log huts, rebuilt (in scaffolding) as cottages, then bigger houses, each step a little bigger than the last.',
    round: 6,
    levels: COTTAGE_TIERS,
    scale: 0.72,
    growth: {
      spacing: 2.35,
      perPoint: 2.1,
      roadStep: 2.6,
      roadOffset: 2.5,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.18,
    },
    build: (tier, shape) => quietGeometry(evolvingHome(tier, shape), 0.22, 0.05),
  },
  // Round 7 (user, 2026-12-25: "start with roads coming from the town and then from this road
  // come more roads into streets randomly — then on the streets crammed houses… starting more
  // from the center… people walking on the streets… grow slow with dirt houses… capped at the
  // level of the base — also streets themselves evolve with better roads").
  {
    id: 'street-town',
    name: 'Street Town',
    description:
      'A town that grows as streets: main roads run out from the hall, side streets branch off them at random and lanes off those; houses are crammed along both sides, the centre first, people walking the streets. Slow: it starts with round mud huts and goes through six stages (mud hut, log hut, whitewashed cottage, timber-framed cottage, jettied two-storey house, stone townhouse), never past what the hall’s level allows; the streets improve with the hall too (a dirt track, then gravel, then cobbles with kerbs).',
    round: 7,
    levels: STREET_TIERS,
    tiers: STREET_TIERS,
    scale: 0.85,
    growth: {
      spacing: 2.15,
      perPoint: 2.4,
      roadStep: 2.6,
      roadOffset: 1.3,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.1,
      streets: true,
      buildEvery: 9,
      improveEvery: 13,
    },
    build: streetHouse,
  },
  {
    id: 'web-town',
    name: 'Spider-web Town',
    description:
      'Main roads straight out from the hall, ring streets between them, houses back to back between the rings, doors to the street. Plain small houses, no huts (your note), five shapes a stage and five stages: a one-room cottage under thatch, a longer one with a chimney, a lean-to or porch and the first tiles, a storey and a half with a dormer, two storeys. Whitewashed plaster. The town is laid small and close (your note): little houses side by side and back to back, thin streets, rings every 4 m. Streets never run along a built road (they may start from one); a road built over a street replaces it in a cloud of dust, and dust rolls up wherever a house goes up or is improved. Each stretch of street improves with the houses along it.',
    round: 8,
    levels: WEB_TIERS,
    tiers: WEB_TIERS,
    shapes: WEB_SHAPES,
    scale: 0.62,
    growth: {
      spacing: 1.35,
      perPoint: 2.8,
      roadStep: 2.6,
      roadOffset: 0.75,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.06,
      streets: true,
      web: true,
      streetScale: 0.5,
      ring: 4.2,
      buildEvery: 8,
      improveEvery: 12,
    },
    build: (tier, shape) => webHouse('plaster', tier, shape),
  },
  {
    id: 'web-town-timber',
    name: 'Spider-web Town: Timber',
    description:
      'Spider-web Town with timber-framed houses: cream panels in dark posts, rails and door braces; thatch, then shingles, tile and slate on the biggest. The town is laid small and close (your note): little houses side by side and back to back, thin streets, rings every 4 m. Streets never run along a built road (they may start from one); a road built over a street replaces it in a cloud of dust, and dust rolls up wherever a house goes up or is improved. Each stretch of street improves with the houses along it.',
    round: 9,
    levels: WEB_TIERS,
    tiers: WEB_TIERS,
    shapes: WEB_SHAPES,
    scale: 0.62,
    growth: {
      spacing: 1.35,
      perPoint: 2.8,
      roadStep: 2.6,
      roadOffset: 0.75,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.06,
      streets: true,
      web: true,
      streetScale: 0.5,
      ring: 4.2,
      buildEvery: 8,
      improveEvery: 12,
    },
    build: (tier, shape) => webHouse('timber', tier, shape),
  },
  {
    id: 'web-town-stone',
    name: 'Spider-web Town: Stone',
    description:
      'Spider-web Town with grey stone houses, coursed walls and corner stones, thatch at first and slate from the third stage: a sterner, northern town. The town is laid small and close (your note): little houses side by side and back to back, thin streets, rings every 4 m. Streets never run along a built road (they may start from one); a road built over a street replaces it in a cloud of dust, and dust rolls up wherever a house goes up or is improved. Each stretch of street improves with the houses along it.',
    round: 9,
    levels: WEB_TIERS,
    tiers: WEB_TIERS,
    shapes: WEB_SHAPES,
    scale: 0.62,
    growth: {
      spacing: 1.35,
      perPoint: 2.8,
      roadStep: 2.6,
      roadOffset: 0.75,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.06,
      streets: true,
      web: true,
      streetScale: 0.5,
      ring: 4.2,
      buildEvery: 8,
      improveEvery: 12,
    },
    build: (tier, shape) => webHouse('stone', tier, shape),
  },
  // Round 11 (user on Web of Streets, "in terms of the roads this is the best"): half the size
  // again (more places), houses back to back between the rings, doors square to the street, much
  // slower improvements, more kinds of house. (Streets from a street, road or building only, and
  // roads clearing houses in their path, apply to every street town.)
  {
    id: 'hamlet-web-small',
    name: 'Web of Streets: Small',
    description:
      'Web of Streets at half the size, close and filling from the inside on every side at once, ring by ring (your notes): little houses shoulder to shoulder and back to back between ring streets 2.1 m apart, doors square to their street; eight kinds of house (the ready-made homes and five plaster cottages), improved slowly (a long while in scaffolding). Streets only start at the hall, a building, a built road or another street, never run alongside a built road, and a road built through the town clears the houses in its way.',
    round: 11,
    levels: COTTAGE_TIERS,
    shapes: MIXED_SHAPES,
    scale: 0.3,
    growth: {
      spacing: 0.56, // closer from the start (user, 2026-12-26)
      perPoint: 2.6,
      roadStep: 1.2,
      roadOffset: 0.32,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.05,
      streets: true,
      web: true,
      streetScale: 0.32,
      ring: 2.1,
      walkerScale: 0.36,
      improveEvery: 40,
      upgradeSeconds: 45,
    },
    build: mixedHouse('plaster'),
  },
  {
    id: 'hamlet-web-small-timber',
    name: 'Web of Streets: Small Timber',
    description:
      'The same small web town with timber-framed cottages among the ready-made homes: half the size, back to back between the rings, doors to the street, slow improvements, streets only from a street, road or building.',
    round: 11,
    levels: COTTAGE_TIERS,
    shapes: MIXED_SHAPES,
    scale: 0.3,
    growth: {
      spacing: 0.86,
      perPoint: 2.6,
      roadStep: 1.2,
      roadOffset: 0.48,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.05,
      streets: true,
      web: true,
      streetScale: 0.32,
      ring: 2.4,
      walkerScale: 0.36,
      improveEvery: 40,
      upgradeSeconds: 45,
    },
    build: mixedHouse('timber'),
  },
  // Round 10 (user on Tiny Hamlet: "make the houses and roads smaller… needs more random streets
  // going out of it… the roads of the small town should grow, not just appear, like be paved, same
  // when upgraded, and only after there are roads small houses will come on it… make the people
  // smaller, add mini animations and variety"): Tiny Hamlet's houses on growing streets.
  {
    id: 'hamlet-growing-streets',
    name: 'Tiny Hamlet: Growing Streets',
    description:
      'Tiny Hamlet’s houses, smaller, on streets: four or five roads out of the hall and many side streets and lanes branching at random. Streets are laid a little at a time out from the hall and paved stretch by stretch (dirt, then gravel, then cobbles with kerbs) from the centre outward as the houses beside them improve, with dust where work goes on; houses only come once a street has reached their plot, doors to the street. The hall’s level caps how many houses there are and how far the town reaches. Smaller townsfolk: men, women, carriers with sacks and children, each at their own pace, stopping to look about.',
    round: 10,
    levels: COTTAGE_TIERS,
    scale: 0.55,
    growth: {
      spacing: 1.85,
      perPoint: 2.4,
      roadStep: 2.2,
      roadOffset: 1.15,
      roadPull: 10,
      neighbourPull: 5,
      gaps: 0.08,
      streets: true,
      streetScale: 0.6,
      branches: 1,
      walkerScale: 0.62,
    },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
  {
    id: 'hamlet-winding-lanes',
    name: 'Tiny Hamlet: Winding Lanes',
    description:
      'The same small houses on narrow lanes that wander (an old village, not a planned town): fewer main roads but crooked, lanes branching often, a garden or yard left empty here and there. Lanes grow out and get paved stretch by stretch like Growing Streets; houses follow the lanes; small townsfolk stroll and stop.',
    round: 10,
    levels: COTTAGE_TIERS,
    scale: 0.55,
    growth: {
      spacing: 1.95,
      perPoint: 2.2,
      roadStep: 2.4,
      roadOffset: 1.05,
      roadPull: 10,
      neighbourPull: 4,
      gaps: 0.2,
      streets: true,
      streetScale: 0.5,
      branches: 0.6,
      wobble: 2.4,
      walkerScale: 0.6,
    },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
  {
    id: 'hamlet-web-streets',
    name: 'Tiny Hamlet: Web of Streets',
    description:
      'The small houses in the spider-web plan: straight roads out of the hall, ring streets every 5 m, houses back to back between the rings, doors to the street. Streets grow and get paved stretch by stretch; houses only on laid streets; small townsfolk.',
    round: 10,
    levels: COTTAGE_TIERS,
    scale: 0.55,
    growth: {
      spacing: 1.8,
      perPoint: 2.6,
      roadStep: 2.2,
      roadOffset: 1.0,
      roadPull: 10,
      neighbourPull: 6,
      gaps: 0.06,
      streets: true,
      web: true,
      streetScale: 0.55,
      ring: 5,
      walkerScale: 0.6,
    },
    build: (tier, shape) => quietGeometry(kaykitHome(tier, shape), 0.22, 0.05),
  },
];

/** A stone ground floor (the townhouse tier). */
function stoneFloor(k: Kit, w: number, d: number, h: number): void {
  k.box(w, h, d, STONE, 0, h / 2, 0);
  for (let y = 0.3; y < h; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, 0, y, 0);
}

/** KayKit's homes with their blue (team) roofs repainted: red tile, or golden thatch. */
const ROOFED = (roof: number): number[] => OUR_SWATCHES.map((c) => (c === TEAM ? roof : c));
const TILE_ROOFS = ROOFED(TILE);
const THATCH_ROOFS = ROOFED(THATCH);

/**
 * Ready-made homes (KayKit Medieval Hexagon, CC0) in our colours: the two
 * house models, each tier a little bigger; roofs tile or thatch by shape.
 */
/**
 * Houses that start super simple and small (user: "the towns should start super simple and
 * smaller and then grow with time"): a thatched log hut at tier 1, then the ready-made homes,
 * bigger each tier.
 */
function evolvingHome(tier: number, shape = 0): BufferGeometry {
  if (tier > 1) return kaykitHome(tier, shape);
  const k = new Kit();
  const w = 1.2 + (shape % 3) * 0.12;
  for (let i = 0; i < 4; i++) k.log('x', -w / 2, w / 2, 0.1 + i * 0.18, -0.45, 0.09, LOGS[i % 3] ?? TIMBER);
  for (let i = 0; i < 4; i++)
    k.log('x', -w / 2, w / 2, 0.1 + i * 0.18, 0.45, 0.09, LOGS[(i + 1) % 3] ?? TIMBER);
  for (const s of [-1, 1]) k.box(0.12, 0.72, 0.95, LOGS[2] ?? TIMBER, (s * w) / 2, 0.36, 0);
  k.box(0.3, 0.55, 0.05, DOOR, 0.1, 0.28, 0.48);
  k.gable(1.3, w + 0.3, 0.72, 0.7, THATCH, 0, 0, 'x');
  return geometryOf(k);
}

function kaykitHome(tier: number, shape = 0): BufferGeometry {
  const t = Math.min(COTTAGE_TIERS, Math.max(1, tier));
  const size = [2.3, 2.7, 3.1, 3.5][t - 1] ?? 2.7;
  const model = shape % 2 === 0 ? HOME_A : HOME_B;
  return prebuiltGeometry(model, 0, {
    fit: { w: size, d: size },
    swatches: shape === 1 ? THATCH_ROOFS : TILE_ROOFS,
  });
}
