/**
 * The Crane Store (user, seventh lab batch, on the storehouse: "I do like the original had like a
 * crane thingy to move stuff, maybe work on that and evolve that into the storage, and I do like
 * the house of storage 10 [Store Bays], so something with both, and the amount of storage should
 * get bigger").
 *
 * Store Bays' row of open bays across the back, one more each level (two at I, five at V, a loft
 * over them from III), and in front the crane that lifts the goods in, a new and bigger one each
 * level: sheerlegs with a sack swinging (I), a jib crane on a post turning a crate over the bays
 * (II), a hoist tower with its beam out over the loft door (III), a jib on a stone plinth swinging
 * timber up to the loft (IV), a treadwheel crane with its wheel turning (V). The goods piles stand
 * in the bays and in front, and fill as the store fills.
 *
 * Inside `BUILDING_DEFS.storehouse` (3.6 × 3.0 m), door side +z.
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
  enlarged,
  IRON,
  Kit,
  LOGS,
  PLASTER,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { type PileSlot, stockPiles, type StorehouseModel } from './storehouses';
import { enclosure, fenceFor, hoist } from './yardKit';
import { yardPerson } from './yardPeople';

const PLANK = 0xb08a58;
const ROPE = 0xc9b48a;
const SACK = 0xc9b48a;
const BW = 0.68;
const BX0 = -1.7;

/** The bays: `n` open bays across the back (posts, a back wall, a pent roof), a loft over them from III. */
function bays(k: Kit, team: number, level: number): void {
  // Four bays at most, so the store never runs in behind the crane (user: "still clipping").
  const n = Math.min(4, level + 1);
  const stone = level >= 4;
  const w = n * BW;
  const cx = BX0 + w / 2;
  for (let i = 0; i <= n; i++) {
    const x = BX0 + i * BW;
    k.box(0.1, 1.4, 0.1, stone ? STONE : TIMBER_DARK, x, 0.7, -0.72);
    k.box(0.08, 1.4, 0.75, stone ? STONE : PLANK, x, 0.7, -1.08);
  }
  k.box(w, 1.5, 0.06, TIMBER, cx, 0.75, -1.44);
  if (level <= 2) {
    k.box(w + 0.2, 0.07, 0.95, SHINGLE, cx, 1.52, -1.05, [-0.2, 0, 0]);
    return;
  }
  // The loft over the bays, its hoist door at the right end.
  k.box(w, 0.12, 0.85, TIMBER_DARK, cx, 1.45, -1.08);
  k.box(w, 0.75, 0.8, level >= 5 ? STONE : level >= 4 ? PLASTER : PLANK, cx, 1.9, -1.08);
  if (level < 5) for (let i = 0; i <= n; i++) k.box(0.07, 0.75, 0.04, TIMBER_DARK, BX0 + i * BW, 1.9, -0.67);
  k.box(0.45, 0.5, 0.04, 0x2a1d12, BX0 + w - 0.4, 1.9, -0.66);
  k.gable(1.1, w + 0.25, 2.27, 0.6, level >= 5 ? SLATE : SHINGLE, cx, -1.08, 'x');
  k.box(w + 0.25, 0.1, 0.05, team, cx, 2.25, -0.6);
}

/** The crane in front, by level (see the module comment). */
function crane(k: Kit, level: number): void {
  if (level === 1) {
    hoist(k, 1.2, 0.5, 1.7, (g, y) => g.add(new SphereGeometry(0.16, 7, 5), SACK, [0, y - 0.12, 0]));
    return;
  }
  if (level === 2) {
    // A jib crane on a post: the arm turns slowly with a crate on its rope.
    k.cyl(0.08, 2.0, TIMBER_DARK, 1.35, 1.0, 0.3, undefined, 7);
    for (const a of [0, 2.1, 4.2])
      k.box(0.06, 0.5, 0.06, TIMBER_DARK, 1.35 + Math.cos(a) * 0.15, 0.2, 0.3 + Math.sin(a) * 0.15, [
        Math.sin(a) * 0.6,
        0,
        -Math.cos(a) * 0.6,
      ]);
    k.moving(1.35, 1.95, 0.3, { kind: 'swing', axis: 'y', amp: 1.0, period: 8, base: 1.6 }, (g) => {
      g.box(0.07, 0.07, 1.2, TIMBER, 0, 0, 0.55);
      g.box(0.05, 0.05, 0.8, TIMBER_DARK, 0, -0.35, 0.3, [0.85, 0, 0]);
      g.cyl(0.007, 0.8, ROPE, 0, -0.4, 1.1, undefined, 3);
      g.box(0.3, 0.26, 0.3, PLANK, 0, -0.95, 1.1);
    });
    return;
  }
  if (level === 3) {
    // A hoist tower: four posts to a beam over the loft door, a bale swinging up on the rope.
    const x = 1.45;
    const z = -0.45;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) k.box(0.08, 2.6, 0.08, TIMBER_DARK, x + sx * 0.22, 1.3, z + sz * 0.22);
    for (const y of [0.9, 1.8]) k.box(0.52, 0.06, 0.52, TIMBER, x, y, z);
    k.box(0.1, 0.1, 1.0, TIMBER_DARK, x, 2.6, z + 0.25);
    k.add(new CylinderGeometry(0.08, 0.08, 0.06, 8), IRON, [x, 2.5, z + 0.65], [0, 0, Math.PI / 2]);
    k.moving(x, 2.48, z + 0.65, { kind: 'swing', axis: 'x', amp: 0.12, period: 3 }, (g) => {
      g.cyl(0.007, 1.1, ROPE, 0, -0.55, 0, undefined, 3);
      g.box(0.4, 0.28, 0.3, 0xd9b765, 0, -1.2, 0);
    });
    return;
  }
  if (level === 4) {
    // A jib on a stone plinth, swinging a bundle of timber up to the loft.
    k.box(0.6, 0.5, 0.6, STONE, 1.3, 0.25, 0.35);
    for (let y = 0.15; y < 0.5; y += 0.17) k.box(0.62, 0.02, 0.62, STONE_DARK, 1.3, y, 0.35);
    k.cyl(0.09, 2.2, TIMBER_DARK, 1.3, 1.6, 0.35, undefined, 7);
    k.moving(1.3, 2.6, 0.35, { kind: 'swing', axis: 'y', amp: 0.9, period: 9, base: 2.2 }, (g) => {
      g.box(0.08, 0.08, 1.5, TIMBER, 0, 0, 0.7);
      g.box(0.06, 0.06, 1.0, TIMBER_DARK, 0, -0.45, 0.4, [0.85, 0, 0]);
      g.cyl(0.007, 0.9, ROPE, 0, -0.45, 1.4, undefined, 3);
      for (let i = 0; i < 3; i++)
        g.log('x', -0.35, 0.35, -1.0 + i * 0.1, 1.4 + (i - 1) * 0.08, 0.06, LOGS[i] ?? TIMBER);
    });
    return;
  }
  // V: a treadwheel crane at the right, its wheel turning, the jib over the loft door.
  const x = 1.4;
  const z = 0.35;
  for (const s of [-1, 1]) k.box(0.08, 1.3, 0.08, TIMBER_DARK, x, 0.65, z + s * 0.2);
  k.moving(x, 0.65, z, { kind: 'spin', axis: 'x', speed: 0.7 }, (g) => {
    for (let i = 0; i < 5; i++) g.box(0.04, 1.0, 0.04, TIMBER_DARK, 0, 0, 0, [(i / 5) * Math.PI, 0, 0]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.box(0.3, 0.04, 0.09, PLANK, 0, Math.sin(a) * 0.5, Math.cos(a) * 0.5, [a, 0, 0]);
    }
  });
  k.box(0.1, 2.6, 0.1, TIMBER, x - 0.15, 1.3, z - 0.3, [-0.25, 0, 0]);
  k.box(0.08, 0.08, 0.7, TIMBER_DARK, x - 0.15, 2.55, z - 0.75);
  k.cyl(0.007, 0.9, ROPE, x - 0.15, 2.1, z - 1.05, undefined, 3);
  k.add(new SphereGeometry(0.15, 7, 5), SACK, [x - 0.15, 1.6, z - 1.05]);
}

/** Which crane: the first one (a new kind each level), a tower crane, or a gantry over the bays. */
export type CraneKind = 'classic' | 'tower' | 'gantry';

/** A load on its rope that rises and falls (`drop` m below the pivot): a sack, a crate or a bale. */
function load(k: Kit, x: number, y: number, z: number, drop: number, what: 0 | 1 | 2, phase = 0): void {
  k.moving(
    x,
    y,
    z,
    { kind: 'slide', axis: 'y', amp: drop * 0.3, period: 6.5 },
    (g) => {
      g.box(0.012, drop, 0.012, ROPE, 0, -drop / 2, 0);
      g.add(new CylinderGeometry(0.06, 0.06, 0.06, 8), IRON, [0, -0.02, 0], [0, 0, Math.PI / 2]);
      if (what === 0) g.add(new SphereGeometry(0.17, 7, 5), SACK, [0, -drop - 0.14, 0]);
      else if (what === 1) g.box(0.34, 0.3, 0.34, PLANK, 0, -drop - 0.15, 0);
      else g.box(0.44, 0.3, 0.32, 0xd9b765, 0, -drop - 0.15, 0);
    },
    phase,
  );
}

/** A treadwheel of radius `r` turning on its axle (along x), centred at (x, y, z). */
function wheel(k: Kit, x: number, y: number, z: number, r: number): void {
  k.moving(x, y, z, { kind: 'spin', axis: 'x', speed: 0.6 }, (g) => {
    for (const side of [-0.2, 0.2]) {
      g.add(new TorusGeometry(r, 0.035, 4, 16), TIMBER, [side, 0, 0], [0, Math.PI / 2, 0]);
      for (let i = 0; i < 3; i++)
        g.box(0.035, r * 2, 0.035, TIMBER_DARK, side, 0, 0, [(i / 3) * Math.PI, 0, 0]);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.box(0.44, 0.03, 0.12, PLANK, 0, Math.sin(a) * r, Math.cos(a) * r, [a, 0, 0]);
    }
  });
}

/**
 * The tower crane at the front right, one machine that grows every level so it reads as the
 * store's landmark from far off: sheerlegs over a windlass (I); a derrick on guy ropes swinging its
 * boom (II); a post crane worked by a treadwheel at its foot (III); a crane house on a stone
 * footing that turns with its jib, the wheel inside (IV); a round stone crane tower with a turning
 * timber cab under a slate cone and a long jib (V).
 */
/**
 * The tower crane's arm (III–V) swings only over the open front-left of the yard (user: "the cranes
 * of 3–5 are clipping through the store, make it so they don't move into the small house"): its
 * centre points toward −x and a little forward, a narrow swing either side, never back over the bays.
 */
const AWAY_BASE = 0.1;
const AWAY_AMP = 0.35;

function towerCrane(k: Kit, team: number, level: number): void {
  const x = 1.15;
  // Forward of the store, clear of its eaves.
  const z = 0.68;
  if (level === 1) {
    // Sheerlegs: two legs meeting at the top, a back rope to a stake, the load under the apex.
    const top: [number, number, number] = [x, 2.5, z - 0.15];
    for (const s of [-1, 1]) k.beam([x + s * 0.45, 0, z + 0.2], top, 0.09, LOGS[0]);
    k.beam(top, [x, 0, z + 0.85], 0.02, ROPE);
    k.box(0.06, 0.25, 0.06, TIMBER_DARK, x, 0.1, z + 0.85);
    k.beam(top, [x - 0.35, 0.48, z + 0.65], 0.02, ROPE);
    load(k, x, 2.45, z - 0.15, 1.5, 0);
    k.box(0.06, 0.55, 0.5, TIMBER_DARK, x - 0.35, 0.28, z + 0.65);
    k.cyl(0.07, 0.5, LOGS[2], x - 0.35, 0.48, z + 0.65, [Math.PI / 2, 0, 0], 7);
    return;
  }
  if (level === 2) {
    k.cyl(0.09, 2.9, TIMBER_DARK, x, 1.45, z, undefined, 7);
    for (const a of [0.6, 2.7, 4.6]) {
      const gx = x + Math.cos(a) * 0.72;
      const gz = z + Math.sin(a) * 0.72;
      k.beam([x, 2.8, z], [gx, 0.15, gz], 0.012, ROPE);
      k.box(0.06, 0.2, 0.06, TIMBER_DARK, gx, 0.1, gz);
    }
    k.moving(x, 0.3, z, { kind: 'swing', axis: 'y', amp: 0.8, period: 10, base: -1.2 + Math.PI / 2 }, (g0) =>
      g0.group(0, 0, -Math.PI / 2, (g) => {
        // The boom foots on the mast and is held up by a rope from the masthead.
        g.beam([0, 0, 0.08], [0, 2.0, 0.95], 0.08, TIMBER);
        g.beam([0, 2.0, 0.95], [0, 2.45, 0], 0.014, ROPE);
        load(g, 0, 1.98, 0.95, 1.2, 1);
      }),
    );
    return;
  }
  if (level === 3) {
    for (const r of [0, Math.PI / 2]) k.box(1.1, 0.12, 0.14, TIMBER_DARK, x, 0.06, z, [0, r, 0]);
    k.box(0.18, 3.0, 0.18, TIMBER_DARK, x, 1.5, z);
    for (const [dx, dz] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const)
      k.beam([x + dx, 0.1, z + dz], [x, 1.1, z], 0.06, TIMBER);
    k.moving(x, 3.0, z, { kind: 'swing', axis: 'y', amp: AWAY_AMP, period: 12, base: AWAY_BASE }, (g0) =>
      g0.group(0, 0, -Math.PI / 2, (g) => {
        g.box(0.12, 0.12, 2.0, TIMBER, 0, 0, 0.6);
        g.beam([0, -0.9, 0.05], [0, -0.04, 1.0], 0.06, TIMBER_DARK);
        g.box(0.3, 0.3, 0.3, STONE_DARK, 0, 0.05, -0.45);
        load(g, 0, -0.04, 1.5, 1.6, 2);
      }),
    );
    for (const s of [-1, 1]) k.box(0.08, 1.4, 0.08, TIMBER_DARK, x - 0.75 + s * 0.25, 0.7, z);
    wheel(k, x - 0.75, 0.75, z, 0.62);
    return;
  }
  if (level === 4) {
    // A taller stone footing lifts the crane house above the store's eaves.
    k.box(1.2, 0.9, 1.2, STONE, x, 0.45, z);
    for (let y = 0.15; y < 0.9; y += 0.18) k.box(1.22, 0.02, 1.22, STONE_DARK, x, y, z);
    k.moving(x, 0.9, z, { kind: 'swing', axis: 'y', amp: AWAY_AMP, period: 14, base: AWAY_BASE }, (g0) =>
      g0.group(0, 0, -Math.PI / 2, (g) => {
        // The crane house: three boarded walls, open to the front to show the wheel.
        g.box(1.05, 1.5, 0.06, PLANK, 0, 0.75, -0.5);
        for (const s of [-1, 1]) g.box(0.06, 1.5, 1.05, PLANK, s * 0.5, 0.75, 0);
        for (const s of [-1, 1]) g.box(0.1, 1.55, 0.1, TIMBER_DARK, s * 0.5, 0.78, 0.5);
        g.box(1.15, 0.1, 1.15, TIMBER_DARK, 0, 1.52, 0);
        g.gable(1.3, 1.3, 1.55, 0.55, SHINGLE, 0, 0, 'z');
        wheel(g, 0, 0.72, 0, 0.6);
        g.beam([0, 1.5, 0.1], [0, 2.1, 2.1], 0.14, TIMBER);
        g.beam([0, 1.15, 0.5], [0, 1.95, 1.6], 0.06, TIMBER_DARK);
        g.box(0.4, 0.22, 0.02, team, 0, 1.35, 0.56);
        load(g, 0, 2.06, 2.05, 1.5, 1);
      }),
    );
    return;
  }
  // V: the stone crane tower.
  // A taller tower: the cab and its jib turn above the store's roof.
  k.add(new CylinderGeometry(0.62, 0.7, 2.2, 12), STONE, [x, 1.1, z]);
  for (const y of [0.45, 0.9, 1.35, 1.8, 2.15])
    k.add(new CylinderGeometry(0.64, 0.66, 0.04, 12), STONE_DARK, [x, y, z]);
  k.box(0.34, 0.6, 0.05, 0x2a1d12, x, 0.3, z + 0.66);
  k.box(0.2, 0.3, 0.05, 0x2a1d12, x, 1.5, z + 0.67);
  k.moving(x, 2.2, z, { kind: 'swing', axis: 'y', amp: AWAY_AMP, period: 15, base: AWAY_BASE }, (g0) =>
    g0.group(0, 0, -Math.PI / 2, (g) => {
      g.add(new CylinderGeometry(0.66, 0.66, 1.0, 10, 1, true), PLANK, [0, 0.5, 0]);
      g.box(0.5, 0.7, 0.05, 0x2a1d12, 0, 0.45, 0.62);
      g.add(new CylinderGeometry(0, 0.82, 0.9, 10), SLATE, [0, 1.45, 0]);
      g.add(new SphereGeometry(0.06, 6, 4), 0xe2b64a, [0, 1.92, 0]);
      g.beam([0, 0.6, 0.2], [0, 1.15, 2.5], 0.15, TIMBER);
      g.beam([0, 0.2, 0.62], [0, 1.05, 1.95], 0.06, TIMBER_DARK);
      g.box(0.5, 0.7, 0.02, team, 0, 0.45, 0.67);
      load(g, 0, 1.11, 2.45, 2.0, 1);
    }),
  );
}

/**
 * The gantry along the front of the bays: frames carrying a beam with a trolley that runs along it
 * with its load: a rough log beam on two A-frames, the load lifted where it hangs (I); squared
 * frames and a running trolley (II); a windlass at the end and a winchman (III); a narrow roof the
 * whole length on stone feet (IV); stone piers, slate and a second trolley (V).
 */
function gantry(k: Kit, team: number, level: number): void {
  const z = -0.15;
  const x0 = -1.55;
  const x1 = 1.55;
  const h = level >= 4 ? 2.75 : 2.45;
  for (const x of level >= 3 ? [x0, 0, x1] : [x0, x1]) {
    if (level >= 5) k.box(0.3, h, 0.3, STONE, x, h / 2, z);
    else if (level >= 2) {
      for (const s of [-1, 1]) k.box(0.12, h, 0.12, TIMBER_DARK, x, h / 2, z + s * 0.22, [s * 0.1, 0, 0]);
      k.box(0.08, 0.08, 0.5, TIMBER, x, h * 0.55, z);
      if (level >= 4) k.box(0.5, 0.25, 0.7, STONE, x, 0.12, z);
    } else
      for (const s of [-1, 1]) k.cyl(0.07, h + 0.1, LOGS[0], x, h / 2, z + s * 0.28, [s * 0.14, 0, 0], 7);
  }
  if (level === 1) k.log('x', x0 - 0.1, x1 + 0.1, h, z, 0.1, LOGS[1]);
  else k.box(x1 - x0 + 0.4, 0.16, 0.18, TIMBER, 0, h, z);
  if (level >= 4) {
    for (const s of [-1, 1])
      k.box(x1 - x0 + 0.7, 0.05, 0.55, level >= 5 ? SLATE : SHINGLE, 0, h + 0.35, z + s * 0.24, [
        -s * 0.55,
        0,
        0,
      ]);
    k.box(x1 - x0 + 0.5, 0.08, 0.08, team, 0, h + 0.1, z + 0.12);
  }
  if (level === 1) {
    load(k, 0.6, h - 0.08, z, 1.4, 0);
    return;
  }
  const trolley = (phase: number, what: 0 | 1 | 2): void => {
    k.moving(
      0,
      h - 0.12,
      z,
      { kind: 'slide', axis: 'x', amp: 1.15, period: 11 },
      (g) => {
        g.box(0.36, 0.14, 0.26, TIMBER_DARK, 0, 0, 0);
        for (const s of [-1, 1]) g.cyl(0.06, 0.04, IRON, s * 0.12, 0.08, 0, [Math.PI / 2, 0, 0], 8);
        load(g, 0, -0.08, 0, 1.25, what, phase);
      },
      phase,
    );
  };
  trolley(0, 1);
  if (level >= 5) trolley(5.5, 0);
  if (level >= 3) {
    // The windlass at the right end, its winchman.
    k.box(0.06, 0.6, 0.5, TIMBER_DARK, x1 + 0.2, 0.3, z + 0.45);
    k.cyl(0.08, 0.5, LOGS[2], x1 + 0.2, 0.5, z + 0.45, [Math.PI / 2, 0, 0], 7);
    k.attach(
      yardPerson({ job: 'tend', look: 'labourer', x: x1 + 0.1, z: z + 0.95, yaw: Math.PI, seed: 503, team }),
    );
  }
}

/** Pile spots: in the bays (one per bay, left first), then in front. */
const SLOTS: readonly PileSlot[] = [
  [BX0 + BW * 0.5, -1.0, 0],
  [BX0 + BW * 1.5, -1.0, 0],
  [BX0 + BW * 2.5, -1.0, 0],
  [BX0 + BW * 3.5, -1.0, 0],
  [-1.2, 0.55, 0.15],
  [-0.4, 0.75, -0.1],
];

/**
 * The Crane Store (see the module comment). It grows on its own, so Storehouse Growth doesn't
 * apply to it.
 */
export function craneStore(team: number, kind: CraneKind = 'classic'): StorehouseModel {
  const d = new Dressing();
  // The new cranes come with a bigger yard (user: "improve more in general"): everything 1.22x,
  // people their own size.
  const S = kind === 'classic' ? 1 : 1.22;
  const ground = new Kit();
  ground.box(3.5 * S, 0.03, 2.9 * S, 0x8a7a5a, 0, 0.012, 0);
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(
      k,
      fenceFor(level),
      { minX: -1.72, maxX: 1.72, minZ: -1.42, maxZ: 1.42 },
      [-0.35, 0.45],
      ['back'],
    );
    bays(k, team, level);
    if (kind === 'tower') towerCrane(k, team, level);
    else if (kind === 'gantry') gantry(k, team, level);
    else crane(k, level);
    k.attach(
      // Moving the goods in: from the gate to a bay and back (user: "the wood store person needs
      // some animation, like moving wood side to side").
      yardPerson({
        job: 'shuttle',
        look: 'carter',
        path: [
          [0.1, 1.2],
          [-1.0, -0.35],
        ],
        seed: 501,
        team,
      }),
    );
    if (level >= 3)
      k.attach(
        yardPerson({ job: 'pickup', look: 'labourer', x: 0.95, z: -0.05, yaw: Math.PI, seed: 502, team }),
      );
    if (level >= 4) banner(k, team, -1.0, 1.4, -0.68, 0.26, 0.6);
    d.only(level, S === 1 ? k : enlarged(k, S));
  }
  for (let lv = 2; lv <= 5; lv++)
    d.building(lv, scaffold(new Kit(), -1.75 * S, 1.75 * S, -1.45 * S, -0.6 * S, 2.4));
  const done = d.done();
  const root = done.root as Group;
  const slots = SLOTS.map(([x, z, yaw]) => [x * S, z * S, yaw] as const);
  return { root, setStock: stockPiles(root, slots), setLevel: done.setLevel };
}
