/**
 * The Market (docs/plans/rivals-diplomacy.md, step 4: trade between towns): where offers are
 * posted and trade carts load and unload. Not in the game yet: these options come first so the
 * user can pick the look before trade is built (options first, CLAUDE.md).
 *
 * Every option keeps the trade signs' language (a tall sign at the front-right corner) and has one
 * landmark: a weighing beam with its scales, a market cross, a cart being loaded.
 */
import {
  ConeGeometry,
  CylinderGeometry,
  type Group,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import {
  Dressing,
  GOLD,
  IRON,
  Kit,
  LOGS,
  PLASTER,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { tradeSign } from './signs';
import type { VariantMeta } from './types';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

export interface MarketVariant extends VariantMeta {
  /** Growth stages (I…levels); absent = one look. */
  levels?: number;
  build(teamColor: number): { root: Object3D; setLevel?(level: number, upgrading: boolean): void };
}

const CANVAS = 0xe4d8b8;
const PLANK = 0xb08a58;
const SACK = 0xc9b48a;
const APPLE = 0xc0402e;
const CABBAGE = 0x7aa04a;
const CLOTH = [0x8a3a5a, 0x3a6a8a, 0xc89a3a] as const;

function person(
  k: Kit,
  team: number,
  job: YardJob,
  look: YardLook,
  x: number,
  z: number,
  yaw: number,
  seed: number,
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

/** A market stall: a trestle counter, an awning striped in `c` and canvas, goods on top. */
function stall(
  k: Kit,
  x: number,
  z: number,
  yaw: number,
  c: number,
  goods: 'fruit' | 'cloth' | 'sacks' | 'pots',
): void {
  k.group(x, z, yaw, (g) => {
    g.box(1.6, 0.08, 0.7, PLANK, 0, 0.8, 0);
    for (const sx of [-0.7, 0.7]) g.box(0.08, 0.8, 0.6, TIMBER_DARK, sx, 0.4, 0);
    for (const sx of [-0.78, 0.78]) {
      g.box(0.06, 1.9, 0.06, TIMBER_DARK, sx, 0.95, -0.35);
      g.box(0.06, 1.6, 0.06, TIMBER_DARK, sx, 0.8, 0.4);
    }
    for (let i = 0; i < 4; i++)
      g.box(0.42, 0.04, 1.0, i % 2 ? CANVAS : c, -0.6 + i * 0.4, 1.78, 0.02, [0.32, 0, 0]);
    if (goods === 'fruit')
      for (let i = 0; i < 6; i++)
        g.add(new SphereGeometry(0.09, 6, 4), i % 2 ? APPLE : CABBAGE, [-0.55 + i * 0.22, 0.92, 0.05]);
    else if (goods === 'cloth')
      for (let i = 0; i < 3; i++) g.box(0.4, 0.12, 0.5, CLOTH[i] ?? c, -0.45 + i * 0.45, 0.9, 0);
    else if (goods === 'sacks')
      for (let i = 0; i < 3; i++)
        g.add(new CylinderGeometry(0.16, 0.2, 0.36, 8), SACK, [-0.45 + i * 0.45, 1.02, 0]);
    else
      for (let i = 0; i < 4; i++)
        g.add(new CylinderGeometry(0.1, 0.13, 0.22, 8), 0xb0603a, [-0.5 + i * 0.33, 0.95, 0]);
  });
}

/** The weighing beam: a post with a crossbeam and two pans hanging, slowly tipping. */
function weighingBeam(k: Kit, x: number, z: number): void {
  k.box(0.18, 2.4, 0.18, TIMBER_DARK, x, 1.2, z);
  k.box(0.5, 0.2, 0.5, STONE, x, 0.1, z);
  k.moving(x, 2.35, z, { kind: 'swing', axis: 'z', amp: 0.08, period: 4 }, (g) => {
    g.box(2.0, 0.1, 0.1, TIMBER, 0, 0, 0);
    for (const s of [-1, 1]) {
      for (const t of [-0.15, 0.15]) g.box(0.015, 0.9, 0.015, IRON, s * 0.95 + t, -0.45, 0);
      g.add(new CylinderGeometry(0.32, 0.26, 0.06, 12), 0xb08a3a, [s * 0.95, -0.92, 0]);
    }
    g.add(new SphereGeometry(0.1, 6, 4), SACK, [-0.95, -0.82, 0]);
    g.box(0.22, 0.14, 0.18, IRON, 0.95, -0.82, 0);
  });
}

/** A cart being loaded: two wheels, a bed of crates and sacks, shafts down. */
function cart(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    g.box(1.6, 0.1, 0.9, PLANK, 0, 0.62, 0);
    for (const s of [-1, 1]) g.box(1.6, 0.25, 0.05, TIMBER, 0, 0.78, s * 0.45);
    for (const s of [-1, 1]) g.add(new TorusGeometry(0.36, 0.05, 5, 14), TIMBER_DARK, [0, 0.38, s * 0.52]);
    for (const s of [-1, 1]) g.box(1.3, 0.06, 0.06, TIMBER, 1.35, 0.35, s * 0.3, [0, 0, 0.3]);
    g.box(0.5, 0.36, 0.4, PLANK, -0.4, 0.86, 0);
    g.add(new CylinderGeometry(0.17, 0.2, 0.36, 8), SACK, [0.3, 0.86, -0.15]);
    g.add(new CylinderGeometry(0.17, 0.2, 0.36, 8), SACK, [0.3, 0.86, 0.2]);
  });
}

/** Market Square: stalls round an open paved square, a weighing beam in the middle. */
function marketSquare(team: number): { root: Object3D } {
  const k = new Kit();
  k.box(7.4, 0.05, 6.2, STONE_LIGHT, 0, 0.025, 0);
  for (let i = 0; i < 7; i++) k.box(7.42, 0.012, 0.03, STONE_DARK, 0, 0.055, -2.7 + i * 0.9);
  stall(k, -2.3, -2.1, 0, CLOTH[0], 'fruit');
  stall(k, 0, -2.3, 0, CLOTH[1], 'cloth');
  stall(k, 2.3, -2.1, 0, CLOTH[2], 'sacks');
  stall(k, -3.0, 0.6, Math.PI / 2, team, 'pots');
  stall(k, 3.0, 0.6, -Math.PI / 2, CLOTH[0], 'fruit');
  weighingBeam(k, 0, 0.3);
  cart(k, 1.6, 2.2, 0.3);
  person(k, team, 'idle', 'carter', -2.3, -1.4, Math.PI, 1);
  person(k, team, 'idle', 'woman', 0, -1.6, Math.PI, 2);
  person(k, team, 'idle', 'labourer', 2.3, -1.4, Math.PI, 3);
  person(k, team, 'pickup', 'carter', 0.8, 2.3, -Math.PI / 2, 4);
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'woman',
      path: [
        [-1.6, -0.8],
        [1.6, -0.8],
        [1.6, 1.4],
        [-1.6, 1.4],
      ],
      seed: 5,
      team,
    }),
  );
  tradeSign(k, 'barrel', { x: 3.7, z: 3.1, height: 3.4, team });
  return { root: k.mesh() };
}

/** Covered Market Hall: a timber hall on stone arches, open below, stalls under it, a bell cupola. */
function coveredHall(team: number): { root: Object3D } {
  const k = new Kit();
  k.box(7.2, 0.05, 6.0, 0xa39a88, 0, 0.025, 0);
  const w = 5.4;
  const d = 3.4;
  // Stone piers under the hall, open between them.
  for (const sx of [-1, -1 / 3, 1 / 3, 1])
    for (const sz of [-1, 1]) {
      k.box(0.45, 2.2, 0.45, STONE, (sx * w) / 2, 1.1, (sz * d) / 2);
      k.box(0.55, 0.15, 0.55, STONE_LIGHT, (sx * w) / 2, 2.25, (sz * d) / 2);
    }
  // The hall above: plaster and timber, a slate roof, a cupola with a bell.
  k.box(w + 0.4, 0.2, d + 0.4, TIMBER_DARK, 0, 2.4, 0);
  k.box(w + 0.2, 1.4, d + 0.2, PLASTER, 0, 3.2, 0);
  for (let i = 0; i <= 6; i++)
    k.box(0.1, 1.4, d + 0.24, TIMBER_DARK, -w / 2 - 0.1 + (i * (w + 0.2)) / 6, 3.2, 0);
  for (let i = 0; i < 3; i++) k.window(-1.8 + i * 1.8, 3.25, d / 2 + 0.12, 'z+', 0.5);
  k.gable(d + 1.0, w + 0.8, 3.9, 1.3, SLATE, 0, 0, 'x');
  k.box(0.7, 0.8, 0.7, PLASTER, 0, 5.4, 0);
  k.add(new ConeGeometry(0.6, 0.9, 4), SLATE, [0, 6.25, 0]);
  k.add(new SphereGeometry(0.06, 6, 4), GOLD, [0, 6.75, 0]);
  k.add(new CylinderGeometry(0.1, 0.22, 0.3, 9), 0xb08a3a, [0, 5.35, 0.36]);
  // Stalls in the arcade, a weighing beam at the end.
  stall(k, -1.8, 0, 0, team, 'cloth');
  stall(k, 0.2, 0, 0, CLOTH[2], 'sacks');
  weighingBeam(k, 2.1, 0);
  cart(k, -2.2, 2.4, -0.2);
  person(k, team, 'idle', 'carter', -1.8, 0.7, Math.PI, 11);
  person(k, team, 'idle', 'woman', 0.2, 0.7, Math.PI, 12);
  person(k, team, 'pickup', 'labourer', -1.3, 2.4, Math.PI / 2, 13);
  tradeSign(k, 'barrel', { x: 3.6, z: 3.0, height: 3.4, team });
  return { root: k.mesh() };
}

/** Trading Post: a log store with a wide porch, a fenced yard, goods stacked, a cart, a market cross. */
function tradingPost(team: number): { root: Object3D } {
  const k = new Kit();
  k.box(7.2, 0.04, 6.0, 0x8a7458, 0, 0.02, 0);
  // The log store at the back, its porch with barrels.
  for (let i = 0; i < 6; i++) {
    const y = 0.15 + i * 0.26;
    const c = LOGS[i % 3] ?? TIMBER;
    for (const s of [-1, 1]) k.log('z', -2.6, -0.6, y, s * 2.2, 0.14, c);
    k.log('x', -2.35, 2.35, y + 0.13, -2.6, 0.14, c);
  }
  k.gable(2.6, 5.0, 1.7, 1.1, SHINGLE, 0, -1.6, 'x');
  k.box(4.6, 0.08, 1.2, PLANK, 0, 0.3, 0.0);
  for (const sx of [-2.1, 0, 2.1]) k.box(0.12, 1.5, 0.12, TIMBER_DARK, sx, 0.95, 0.55);
  k.box(5.0, 0.06, 1.4, SHINGLE, 0, 1.75, 0.1, [-0.25, 0, 0]);
  k.box(0.8, 1.2, 0.05, 0x3a2616, 0, 0.9, -0.58);
  for (let i = 0; i < 3; i++)
    k.add(new CylinderGeometry(0.2, 0.2, 0.46, 10), 0x8a5e36, [-1.6 + i * 0.45, 0.57, 0.2]);
  // A market cross in the yard: a stone shaft on steps.
  for (let i = 0; i < 3; i++) k.box(1.4 - i * 0.4, 0.15, 1.4 - i * 0.4, STONE, 1.8, 0.075 + i * 0.15, 1.9);
  k.box(0.2, 1.6, 0.2, STONE_LIGHT, 1.8, 1.25, 1.9);
  k.box(0.6, 0.14, 0.14, STONE_LIGHT, 1.8, 1.85, 1.9);
  // Crates and sacks stacked, a cart, a trader and a carter.
  for (let i = 0; i < 4; i++)
    k.box(0.5, 0.4, 0.5, PLANK, -2.6 + (i % 2) * 0.55, 0.2 + Math.floor(i / 2) * 0.4, 1.2);
  for (let i = 0; i < 3; i++)
    k.add(new CylinderGeometry(0.17, 0.2, 0.36, 8), SACK, [-1.5 + i * 0.36, 0.18, 1.9]);
  cart(k, -0.2, 2.2, 0.1);
  person(k, team, 'idle', 'carter', 0.8, 0.9, Math.PI, 21);
  person(k, team, 'pickup', 'labourer', -0.8, 1.9, Math.PI / 2, 22);
  // A fence round the yard's sides.
  for (const sx of [-3.5, 3.5]) {
    for (let z = -2.6; z <= 2.8; z += 1.1) k.box(0.08, 0.9, 0.08, TIMBER_DARK, sx, 0.45, z);
    k.box(0.05, 0.08, 5.4, TIMBER, sx, 0.7, 0.1);
  }
  tradeSign(k, 'barrel', { x: 3.6, z: 3.0, height: 3.4, team });
  return { root: k.mesh() };
}

// ------------------------------------------------------------------ Growing markets (round 2)
// User, on Market Square: "good as a start, needs evolution stages and improvements". Three ways
// for a market to grow over five levels, each from a few goods on the ground to a town landmark.

type MarketPath = 'square' | 'hall' | 'fair';

const DIRT = 0x9a8262;
const ROPE = 0xcdb88a;

/** Goods laid out on a cloth on the ground: the first market, before any stall. */
function blanket(
  k: Kit,
  x: number,
  z: number,
  yaw: number,
  c: number,
  goods: 'fruit' | 'pots' | 'sacks',
): void {
  k.group(x, z, yaw, (g) => {
    g.box(1.2, 0.02, 0.9, c, 0, 0.02, 0);
    for (let i = 0; i < 5; i++) {
      const gx = -0.4 + (i % 3) * 0.4;
      const gz = -0.15 + Math.floor(i / 3) * 0.32;
      if (goods === 'fruit') g.add(new SphereGeometry(0.09, 6, 4), i % 2 ? APPLE : CABBAGE, [gx, 0.1, gz]);
      else if (goods === 'pots') g.add(new CylinderGeometry(0.1, 0.13, 0.22, 8), 0xb0603a, [gx, 0.13, gz]);
      else g.add(new CylinderGeometry(0.14, 0.17, 0.3, 8), SACK, [gx, 0.17, gz]);
    }
  });
}

/** A line of little pennants on a rope between two posts. */
function bunting(k: Kit, ax: number, az: number, bx: number, bz: number, h: number, team: number): void {
  for (const [x, z] of [
    [ax, az],
    [bx, bz],
  ] as const)
    k.box(0.08, h, 0.08, TIMBER_DARK, x, h / 2, z);
  k.beam([ax, h - 0.08, az], [bx, h - 0.08, bz], 0.015, ROPE);
  const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.42));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const sag = Math.sin(t * Math.PI) * 0.12;
    const c = i % 3 === 0 ? team : (CLOTH[i % 3] ?? team);
    k.add(
      new ConeGeometry(0.09, 0.22, 3),
      c,
      [ax + (bx - ax) * t, h - 0.22 - sag, az + (bz - az) * t],
      [Math.PI, 0, 0],
    );
  }
}

/** A market cross on its steps; the grand one has a gilt ball and a team pennant. */
function marketCross(k: Kit, x: number, z: number, grand: boolean, team: number): void {
  for (let i = 0; i < 3; i++) k.box(1.5 - i * 0.42, 0.15, 1.5 - i * 0.42, STONE, x, 0.075 + i * 0.15, z);
  k.box(0.22, 1.9, 0.22, STONE_LIGHT, x, 1.4, z);
  k.box(0.7, 0.16, 0.16, STONE_LIGHT, x, 2.05, z);
  if (grand) {
    k.add(new SphereGeometry(0.12, 8, 6), GOLD, [x, 2.45, z]);
    k.box(0.03, 0.6, 0.03, IRON, x + 0.3, 2.3, z);
    k.box(0.36, 0.22, 0.02, team, x + 0.5, 2.45, z);
  }
}

/** A well: a stone ring, two posts, a little roof and a bucket on its rope. */
function well(k: Kit, x: number, z: number): void {
  k.add(new CylinderGeometry(0.5, 0.55, 0.6, 12, 1, true), STONE, [x, 0.3, z]);
  k.add(new CylinderGeometry(0.44, 0.44, 0.05, 12), 0x2a3a4a, [x, 0.45, z]);
  for (const s of [-1, 1]) k.box(0.08, 1.4, 0.08, TIMBER_DARK, x + s * 0.48, 0.7, z);
  k.box(1.1, 0.06, 0.06, TIMBER, x, 1.2, z);
  k.gable(0.9, 1.3, 1.4, 0.4, SHINGLE, x, z, 'x');
  k.box(0.012, 0.5, 0.012, ROPE, x, 0.95, z);
  k.add(new CylinderGeometry(0.09, 0.07, 0.16, 8), TIMBER, [x, 0.65, z]);
}

/** A row of shop booths along x at depth z: plaster fronts, counters let down, one roof over all. */
function boothRow(k: Kit, z: number, n: number, slate: boolean, team: number): void {
  const w = 1.5;
  const x0 = (-(n - 1) * w) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w;
    k.box(w - 0.08, 1.7, 1.0, PLASTER, x, 0.85, z);
    for (const s of [-1, 1]) k.box(0.09, 1.75, 1.04, TIMBER_DARK, x + s * (w / 2 - 0.04), 0.87, z);
    k.box(w - 0.4, 0.6, 0.04, 0x2a1d12, x, 1.05, z + 0.51);
    // The counter flap let down on chains, the goods on it.
    k.box(w - 0.4, 0.06, 0.4, PLANK, x, 0.72, z + 0.72);
    const c = i % 2 ? (CLOTH[i % 3] ?? team) : team;
    k.box(0.35, 0.12, 0.3, c, x - 0.2, 0.81, z + 0.72);
    k.add(new SphereGeometry(0.08, 6, 4), i % 2 ? APPLE : CABBAGE, [x + 0.25, 0.82, z + 0.72]);
  }
  k.gable(1.6, n * w + 0.3, 1.7, 0.8, slate ? SLATE : SHINGLE, 0, z, 'x');
}

/** The arcade in front of the booths (level V): stone arches under a slate pentice. */
function arcade(k: Kit, z: number, n: number): void {
  const w = 1.5;
  const x0 = (-(n - 1) * w) / 2 - w / 2;
  for (let i = 0; i <= n; i++) {
    k.box(0.28, 1.9, 0.28, STONE, x0 + i * w, 0.95, z);
    k.box(0.36, 0.12, 0.36, STONE_LIGHT, x0 + i * w, 1.95, z);
  }
  k.box(n * w + 0.4, 0.14, 0.3, STONE_LIGHT, 0, 2.05, z);
  k.box(n * w + 0.4, 0.06, 0.9, SLATE, 0, 2.2, z - 0.3, [-0.25, 0, 0]);
}

/** A tent: a canvas cone on a short drum, a pole with a pennant; striped tents get a coloured band. */
function tent(k: Kit, x: number, z: number, r: number, c: number, team: number): void {
  k.add(new CylinderGeometry(r, r, 0.7, 10, 1, true), CANVAS, [x, 0.35, z]);
  k.add(new CylinderGeometry(r * 1.02, r * 1.02, 0.12, 10, 1, true), c, [x, 0.66, z]);
  k.add(new ConeGeometry(r * 1.12, r * 1.1, 10), c, [x, 0.7 + (r * 1.1) / 2, z]);
  k.box(0.03, 0.5, 0.03, TIMBER_DARK, x, 0.7 + r * 1.1 + 0.2, z);
  k.box(0.26, 0.14, 0.02, team, x + 0.14, 0.7 + r * 1.1 + 0.36, z);
  k.box(0.45, 0.6, 0.03, 0x3a2a1a, x, 0.3, z + r * 0.99);
}

/** A maypole with ribbons turning round it. */
function maypole(k: Kit, x: number, z: number, team: number): void {
  k.cyl(0.07, 3.6, TIMBER_FRESH_POLE, x, 1.8, z, undefined, 8);
  k.add(new SphereGeometry(0.12, 8, 6), GOLD, [x, 3.65, z]);
  k.moving(x, 3.4, z, { kind: 'spin', axis: 'y', speed: 0.5 }, (g) => {
    k.add(new TorusGeometry(0.16, 0.03, 4, 12), 0x5a8a3a, [x, 3.4, z], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const c = i % 2 ? team : (CLOTH[i % 3] ?? team);
      g.beam([0, 0, 0], [Math.cos(a) * 1.1, -2.6, Math.sin(a) * 1.1], 0.025, c);
    }
  });
}
const TIMBER_FRESH_POLE = 0xd8c09a;

/** The covered hall's body from the open shed (2) to the stone-piered hall with its cupola (5). */
function hallBody(k: Kit, stage: 2 | 3 | 4 | 5): void {
  const w = stage === 2 ? 3.8 : 5.4;
  const d = stage === 2 ? 2.6 : 3.4;
  const cols = stage === 2 ? [-1, 1] : [-1, -1 / 3, 1 / 3, 1];
  for (const sx of cols)
    for (const sz of [-1, 1]) {
      if (stage === 5) {
        k.box(0.45, 2.2, 0.45, STONE, (sx * w) / 2, 1.1, (sz * d) / 2);
        k.box(0.55, 0.15, 0.55, STONE_LIGHT, (sx * w) / 2, 2.25, (sz * d) / 2);
      } else
        k.box(
          0.18,
          stage === 4 ? 2.3 : 2.0,
          0.18,
          TIMBER_DARK,
          (sx * w) / 2,
          stage === 4 ? 1.15 : 1.0,
          (sz * d) / 2,
        );
    }
  if (stage <= 3) {
    // An open shed: one roof on posts, braces at the corners.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        k.beam(
          [(sx * w) / 2, 1.5, (sz * d) / 2],
          [(sx * w) / 2 - sx * 0.5, 1.98, (sz * d) / 2],
          0.06,
          TIMBER,
        );
    k.box(w + 0.2, 0.12, d + 0.2, TIMBER_DARK, 0, 2.02, 0);
    k.gable(d + 0.9, w + 0.6, 2.08, 1.0, SHINGLE, 0, 0, 'x');
    return;
  }
  const y = stage === 5 ? 2.4 : 2.4;
  k.box(w + 0.4, 0.2, d + 0.4, TIMBER_DARK, 0, y, 0);
  k.box(w + 0.2, 1.4, d + 0.2, PLASTER, 0, y + 0.8, 0);
  for (let i = 0; i <= 6; i++)
    k.box(0.1, 1.4, d + 0.24, TIMBER_DARK, -w / 2 - 0.1 + (i * (w + 0.2)) / 6, y + 0.8, 0);
  for (let i = 0; i < 3; i++) k.window(-1.8 + i * 1.8, y + 0.85, d / 2 + 0.12, 'z+', 0.5);
  k.gable(d + 1.0, w + 0.8, y + 1.5, 1.3, stage === 5 ? SLATE : SHINGLE, 0, 0, 'x');
  if (stage === 5) {
    k.box(0.7, 0.8, 0.7, PLASTER, 0, 5.4, 0);
    k.add(new ConeGeometry(0.6, 0.9, 4), SLATE, [0, 6.25, 0]);
    k.add(new SphereGeometry(0.06, 6, 4), GOLD, [0, 6.75, 0]);
    k.add(new CylinderGeometry(0.1, 0.22, 0.3, 9), 0xb08a3a, [0, 5.35, 0.36]);
  }
}

/** Materials stacked at the corner while the market grows to the next level. */
function supplies(): Kit {
  const k = new Kit();
  for (let i = 0; i < 4; i++)
    k.box(1.4, 0.08, 0.2, TIMBER_FRESH_POLE, -3.0, 0.05 + i * 0.09, 2.3 + (i % 2) * 0.05);
  for (let i = 0; i < 3; i++)
    k.box(0.4, 0.3, 0.3, STONE_LIGHT, -2.2 + (i % 2) * 0.1, 0.15 + Math.floor(i / 2) * 0.3, 2.6);
  return k;
}

function ground(w: number, d: number, paved: boolean): Kit {
  const k = new Kit();
  k.box(w, 0.04, d, paved ? STONE_LIGHT : DIRT, 0, 0.02, 0);
  if (paved)
    for (let z = -d / 2 + 0.45; z < d / 2; z += 0.9) k.box(w + 0.02, 0.012, 0.03, STONE_DARK, 0, 0.045, z);
  return k;
}

function people(
  k: Kit,
  team: number,
  spots: readonly [YardJob, YardLook, number, number, number][],
  seed: number,
): void {
  spots.forEach(([job, look, x, z, yaw], i) => person(k, team, job, look, x, z, yaw, seed + i));
}

function walker(k: Kit, team: number, seed: number): void {
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'woman',
      path: [
        [-1.6, -0.6],
        [1.6, -0.6],
        [1.6, 1.4],
        [-1.6, 1.4],
      ],
      seed,
      team,
    }),
  );
}

function squareLevel(level: number, team: number): Kit {
  const k = new Kit();
  if (level === 1) {
    blanket(k, -1.2, -0.8, 0.1, CLOTH[0], 'fruit');
    blanket(k, 1.0, -0.9, -0.1, CLOTH[1], 'sacks');
    cart(k, 1.4, 1.5, 0.3);
    people(
      k,
      team,
      [
        ['idle', 'carter', -1.2, 0.0, Math.PI],
        ['idle', 'woman', 1.0, -0.1, Math.PI],
      ],
      31,
    );
  } else if (level === 2) {
    stall(k, -1.6, -1.7, 0, CANVAS, 'fruit');
    stall(k, 1.0, -1.8, 0, CANVAS, 'sacks');
    blanket(k, -2.4, 0.8, Math.PI / 2, CLOTH[2], 'pots');
    weighingBeam(k, 0.6, 0.6);
    cart(k, 1.8, 1.9, 0.3);
    for (const [x, z] of [
      [-3.2, -2.6],
      [3.2, -2.6],
      [3.2, 2.6],
      [-3.2, 2.6],
    ] as const)
      k.box(0.08, 0.7, 0.08, TIMBER_DARK, x, 0.35, z);
    k.beam([-3.2, 0.6, -2.6], [3.2, 0.6, -2.6], 0.02, ROPE);
    k.beam([-3.2, 0.6, -2.6], [-3.2, 0.6, 2.6], 0.02, ROPE);
    k.beam([3.2, 0.6, -2.6], [3.2, 0.6, 2.6], 0.02, ROPE);
    people(
      k,
      team,
      [
        ['idle', 'carter', -1.6, -1.0, Math.PI],
        ['idle', 'woman', 1.0, -1.1, Math.PI],
        ['pickup', 'labourer', 1.0, 2.0, -Math.PI / 2],
      ],
      41,
    );
  } else if (level === 3) {
    stall(k, -2.3, -2.1, 0, CLOTH[0], 'fruit');
    stall(k, 0, -2.3, 0, CLOTH[1], 'cloth');
    stall(k, 2.3, -2.1, 0, CLOTH[2], 'sacks');
    stall(k, -3.0, 0.6, Math.PI / 2, team, 'pots');
    stall(k, 3.0, 0.6, -Math.PI / 2, CLOTH[0], 'fruit');
    weighingBeam(k, 0, 0.3);
    cart(k, 1.6, 2.2, 0.3);
    people(
      k,
      team,
      [
        ['idle', 'carter', -2.3, -1.4, Math.PI],
        ['idle', 'woman', 0, -1.6, Math.PI],
        ['idle', 'labourer', 2.3, -1.4, Math.PI],
        ['pickup', 'carter', 0.8, 2.3, -Math.PI / 2],
      ],
      51,
    );
    walker(k, team, 55);
  } else {
    const grand = level === 5;
    boothRow(k, -2.45, 4, grand, team);
    if (grand) arcade(k, -1.45, 4);
    stall(k, -3.0, 0.7, Math.PI / 2, team, 'pots');
    stall(k, 3.0, 0.7, -Math.PI / 2, CLOTH[0], 'fruit');
    if (grand) {
      marketCross(k, 0, 0.5, true, team);
      weighingBeam(k, 1.6, 1.7);
      for (const x of [-3.4, 3.4]) {
        k.box(0.08, 3.0, 0.08, TIMBER_DARK, x, 1.5, -2.9);
        k.box(0.5, 0.9, 0.03, team, x, 2.4, -2.88);
      }
      bunting(k, -3.5, 2.9, 3.5, 2.9, 2.6, team);
      bunting(k, -3.5, -0.6, 3.5, -0.6, 2.9, team);
    } else {
      weighingBeam(k, 0, 0.4);
      bunting(k, -3.5, 2.9, 3.5, 2.9, 2.4, team);
    }
    well(k, -2.4, 2.2);
    cart(k, 1.4, 2.3, 0.3);
    people(
      k,
      team,
      [
        ['idle', 'carter', -0.75, -1.2, Math.PI],
        ['idle', 'woman', 0.75, -1.2, Math.PI],
        ['idle', 'labourer', -2.3, 0.7, -Math.PI / 2],
        ['pickup', 'carter', 0.6, 2.4, -Math.PI / 2],
        ['idle', 'woman', -1.8, 2.6, 0],
      ],
      61 + level,
    );
    walker(k, team, 66 + level);
  }
  return k;
}

function hallLevel(level: number, team: number): Kit {
  const k = new Kit();
  if (level === 1) {
    // One stall under a lean-to, a blanket of goods, a cart.
    stall(k, -0.6, -1.2, 0, CANVAS, 'sacks');
    for (const sx of [-1.4, 0.2]) k.box(0.1, 2.3, 0.1, TIMBER_DARK, sx, 1.15, -1.75);
    k.box(2.0, 0.06, 1.3, SHINGLE, -0.6, 2.15, -1.3, [-0.3, 0, 0]);
    blanket(k, 1.4, -0.6, 0, CLOTH[0], 'fruit');
    cart(k, 1.2, 1.4, 0.3);
    people(
      k,
      team,
      [
        ['idle', 'carter', -0.6, -0.5, Math.PI],
        ['idle', 'woman', 1.4, 0.2, Math.PI],
      ],
      71,
    );
    return k;
  }
  const stage = level as 2 | 3 | 4 | 5;
  hallBody(k, stage);
  if (stage === 2) {
    stall(k, -0.9, 0, 0, CANVAS, 'fruit');
    stall(k, 0.9, 0, 0, CLOTH[1], 'cloth');
    weighingBeam(k, 2.9, 2.2);
    cart(k, -2.2, 2.2, -0.2);
    people(
      k,
      team,
      [
        ['idle', 'carter', -0.9, 0.7, Math.PI],
        ['idle', 'woman', 0.9, 0.7, Math.PI],
      ],
      81,
    );
  } else {
    stall(k, -1.8, 0, 0, team, 'cloth');
    stall(k, 0.2, 0, 0, CLOTH[2], 'sacks');
    weighingBeam(k, 2.1, 0);
    cart(k, -2.2, 2.4, -0.2);
    people(
      k,
      team,
      [
        ['idle', 'carter', -1.8, 0.7, Math.PI],
        ['idle', 'woman', 0.2, 0.7, Math.PI],
        ['pickup', 'labourer', -1.3, 2.4, Math.PI / 2],
      ],
      91 + level,
    );
    if (stage >= 4) {
      stall(k, 3.0, 2.3, -Math.PI / 2, CLOTH[0], 'fruit');
      bunting(k, -3.5, 2.9, 2.2, 2.9, 2.3, team);
    }
    if (stage === 5) {
      marketCross(k, 1.0, 2.4, false, team);
      walker(k, team, 99);
    }
  }
  return k;
}

function fairLevel(level: number, team: number): Kit {
  const k = new Kit();
  const c = (i: number): number => CLOTH[i % 3] ?? team;
  if (level === 1) {
    tent(k, -1.2, -1.2, 0.9, CANVAS, team);
    blanket(k, 0.9, -0.6, 0, c(0), 'fruit');
    cart(k, 1.3, 1.5, 0.3);
    people(k, team, [['idle', 'carter', 0.9, 0.2, Math.PI]], 111);
    return k;
  }
  if (level === 2) {
    tent(k, -2.0, -1.6, 0.9, CANVAS, team);
    tent(k, 0.4, -1.9, 0.8, c(1), team);
    // A pen of goods: crates and sacks inside a hurdle fence.
    for (const [x, z] of [
      [1.6, 0.0],
      [3.0, 0.0],
      [3.0, 1.4],
      [1.6, 1.4],
    ] as const)
      k.box(0.07, 0.6, 0.07, TIMBER_DARK, x, 0.3, z);
    for (const z of [0.0, 1.4]) k.box(1.4, 0.06, 0.04, TIMBER, 2.3, 0.45, z);
    k.box(0.04, 0.06, 1.4, TIMBER, 3.0, 0.45, 0.7);
    for (let i = 0; i < 3; i++) k.box(0.4, 0.35, 0.4, PLANK, 2.0 + i * 0.4, 0.18, 0.7);
    blanket(k, -1.0, 0.6, 0.2, c(0), 'pots');
    cart(k, -0.4, 2.2, 0.1);
    people(
      k,
      team,
      [
        ['idle', 'carter', -1.0, 1.4, Math.PI],
        ['idle', 'woman', 0.4, -0.9, Math.PI],
      ],
      121,
    );
    return k;
  }
  tent(k, -2.6, -2.0, 0.85, c(0), team);
  tent(k, 2.6, -2.0, 0.85, c(1), team);
  if (level >= 4) tent(k, -2.8, 1.4, 0.8, c(2), team);
  if (level === 5) {
    // The great pavilion at the back, scalloped valance and team banners.
    k.add(new CylinderGeometry(1.4, 1.4, 1.5, 14, 1, true), CANVAS, [0, 0.75, -2.0]);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      k.box(0.6, 0.22, 0.04, i % 2 ? team : CANVAS, Math.cos(a) * 1.42, 1.42, -2.0 + Math.sin(a) * 1.42, [
        0,
        -a + Math.PI / 2,
        0,
      ]);
    }
    k.add(new ConeGeometry(1.6, 1.5, 14), team, [0, 2.25, -2.0]);
    k.box(0.04, 0.9, 0.04, TIMBER_DARK, 0, 3.3, -2.0);
    k.box(0.5, 0.3, 0.02, GOLD, 0.26, 3.55, -2.0);
    k.box(0.8, 1.1, 0.03, 0x3a2a1a, 0, 0.55, -0.62);
  } else stall(k, 0, -2.2, 0, team, 'cloth');
  stall(k, 2.9, 0.9, -Math.PI / 2, c(2), 'fruit');
  if (level >= 4) maypole(k, 0, 0.6, team);
  else weighingBeam(k, 0, 0.4);
  bunting(k, -3.5, 2.9, 3.5, 2.9, level >= 4 ? 2.4 : 2.0, team);
  cart(k, 1.4, 2.1, 0.3);
  people(
    k,
    team,
    [
      ['idle', 'carter', 0, -1.4, Math.PI],
      ['idle', 'woman', 2.2, 0.9, -Math.PI / 2],
      ['pickup', 'labourer', 0.6, 2.3, -Math.PI / 2],
    ],
    131 + level,
  );
  if (level >= 4) walker(k, team, 139 + level);
  return k;
}

function growingMarket(
  team: number,
  path: MarketPath,
): { root: Group; setLevel(level: number, upgrading: boolean): void } {
  const d = new Dressing();
  for (let lv = 1; lv <= 5; lv++) {
    const paved = path === 'fair' ? false : path === 'hall' ? lv >= 3 : lv >= 3;
    const size: [number, number] = lv === 1 ? [5.0, 4.2] : lv === 2 ? [6.6, 5.4] : [7.4, 6.2];
    d.only(lv, ground(...size, paved));
    d.only(
      lv,
      path === 'square' ? squareLevel(lv, team) : path === 'hall' ? hallLevel(lv, team) : fairLevel(lv, team),
    );
    const sign = new Kit();
    tradeSign(sign, 'barrel', {
      x: lv === 1 ? 2.4 : 3.7,
      z: lv === 1 ? 2.0 : 3.1,
      height: lv <= 2 ? 2.6 : 3.4,
      team,
    });
    d.only(lv, sign);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, supplies());
  const done = d.done();
  return { root: done.root, setLevel: done.setLevel };
}

export const MARKET_VARIANTS: readonly MarketVariant[] = [
  {
    id: 'market-square',
    name: 'Market Square',
    description:
      'An open paved square ringed with striped stalls (fruit, cloth, sacks, pots), a weighing beam in the middle with its pans tipping, a cart being loaded, traders at their counters and a woman doing her rounds. The barrel sign at the corner.',
    round: 1,
    build: marketSquare,
  },
  {
    id: 'covered-market-hall',
    name: 'Covered Market Hall',
    description:
      'A timber-framed hall raised on stone piers, open below as an arcade with stalls and the weighing beam under it, a slate roof with a bell cupola: the town’s landmark of trade. A cart in front.',
    round: 1,
    build: coveredHall,
  },
  {
    id: 'trading-post',
    name: 'Trading Post',
    description:
      'A log store with a wide porch of barrels, a fenced yard of crates and sacks, a stone market cross on its steps, a cart being loaded and a trader on the porch: a frontier place for carts from other towns.',
    round: 1,
    build: tradingPost,
  },
  {
    id: 'market-square-growing',
    name: 'Market Square: Growing',
    description:
      'Market Square with five stages (your note: "good as a start, needs evolution stages"): goods on blankets and a cart (I); plain stalls, a rope round the plot and a weighing beam (II); the paved square with striped stalls (III); a row of shop booths at the back, a well and bunting (IV); a stone arcade before the booths, a market cross with a gilt ball, banners and two lines of bunting (V).',
    round: 2,
    levels: 5,
    build: (team) => growingMarket(team, 'square'),
  },
  {
    id: 'market-square-to-hall',
    name: 'Square to Hall',
    description:
      'The square that grows a roof: one stall under a lean-to (I); an open shed on posts with stalls under it (II); a longer shed over the paving and the weighing beam (III); a timber hall raised over the stalls (IV); the stone-piered market hall with slate roof, bell cupola and a market cross (V).',
    round: 2,
    levels: 5,
    build: (team) => growingMarket(team, 'hall'),
  },
  {
    id: 'market-fair',
    name: 'Fair Ground',
    description:
      'A market of tents: one tent and a cart (I); two tents and a pen of crates (II); striped tents, a stall and bunting (III); more tents and a maypole with turning ribbons (IV); a great pavilion in the team colour with a gold banner (V).',
    round: 2,
    levels: 5,
    build: (team) => growingMarket(team, 'fair'),
  },
];
