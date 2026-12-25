/**
 * The General Store (user, seventh lab batch, on Market Hall: "looks a bit like a market… it
 * should be a storage for general stuff that stores all — stores less than the specific
 * storehouse but it's a general storage that can store any type of materials").
 *
 * Not a market: a store with a bay for every kind of goods side by side (timber, stone, sacks and
 * gold), each marked, so it reads "anything goes here" at a glance; the store house behind is a
 * new building each level (a tally hut → a plank store shed → a store barn with a loft hoist → a
 * stone-footed store with a loading dock and a jib crane → a stone warehouse with a strongroom),
 * and the means of handling goods grows with it (a notched tally post → a steelyard on a tripod →
 * a balance on a table and a handcart → a clerk's desk and the crane → a carter's wagon).
 *
 * The piles (`stockPiles`) stand in the bays; slots are ordered wood, stone, gold, wood… so when
 * it keeps all three each bay shows its own goods.
 */
import { CylinderGeometry, type Group, SphereGeometry, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
  TIMBER_FRESH,
  IRON,
  Kit,
  LOGS,
  PLASTER,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { tradeSign } from './signs';
import { type PileSlot, stockPiles } from './storehouses';
import type { WarehouseModel } from './warehouses';
import { enclosure, fenceFor, hoist } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const PLANK = 0xb08a58;
const CANVAS = 0xd8cca8;
const DOOR = 0x3a2616;
const SACK = 0xc9b48a;
const TILE = 0xb0603a;
const EARTH = 0x9a8460;

/** The three bays (x centres), front of the store house. */
const BAYS = [-2.45, 0, 2.45] as const;
const BAY_Z = -0.3;
/** The yard's spread (its plot grew from 6 × 4.8 m to 7.6 × 6 m). */
const FX = 3.8 / 3.0;
const FZ = 3.0 / 2.4;

function folk(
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

/**
 * The bays: dividers (stakes and rope → plank walls → stone) and a roof over each bay (user: "I do
 * want a roof around the stuff there"): canvas on poles (I) → a shingled lean-to (II) → one long
 * roof over all three (III) → tiles on stone piers (IV) → slate with a team band (V). No labels:
 * it keeps every kind of goods ("we will have more elements later").
 */
function bays(k: Kit, team: number, level: number): void {
  const z0 = BAY_Z - 0.95;
  const z1 = BAY_Z + 1.45;
  const edges = [-3.7, -1.22, 1.22, 3.7];
  for (const x of edges) {
    if (level === 1) {
      for (const z of [z0, z1]) k.box(0.05, 0.5, 0.05, 0xc8a06a, x, 0.25, z);
      k.box(0.012, 0.012, z1 - z0, 0xc9b48a, x, 0.42, (z0 + z1) / 2);
    } else if (level <= 3) {
      k.box(0.07, 0.6, z1 - z0, PLANK, x, 0.3, (z0 + z1) / 2);
    } else {
      k.box(0.2, 0.7, z1 - z0, level >= 5 ? STONE_LIGHT : STONE, x, 0.35, (z0 + z1) / 2);
      k.box(0.24, 0.08, z1 - z0 + 0.04, STONE_DARK, x, 0.72, (z0 + z1) / 2);
    }
  }
  // The roof posts at every divider, front and back (piers from IV).
  const front = 2.2;
  const back = 2.6;
  for (const x of edges)
    for (const [z, h] of [
      [z1, front],
      [z0, back],
    ] as const) {
      if (level === 1) k.cyl(0.04, h, 0xc8a06a, x, h / 2, z, undefined, 5);
      else if (level <= 3) k.box(0.1, h, 0.1, TIMBER_DARK, x, h / 2, z);
      else k.box(0.22, h, 0.22, level >= 5 ? STONE_LIGHT : STONE, x, h / 2, z);
    }
  const span = z1 - z0 + 0.5;
  const tilt = Math.atan2(back - front, z1 - z0);
  const roofY = (front + back) / 2 + 0.06;
  const zc = (z0 + z1) / 2;
  if (level === 1)
    BAYS.forEach((x) => k.box(2.35, 0.03, span - 0.2, CANVAS, x, roofY - 0.08, zc, [tilt, 0, 0]));
  else if (level === 2) BAYS.forEach((x) => k.box(2.5, 0.06, span, SHINGLE, x, roofY, zc, [tilt, 0, 0]));
  else {
    const color = level === 3 ? SHINGLE : level === 4 ? TILE : SLATE;
    k.box(7.7, 0.08, span, color, 0, roofY, zc, [tilt, 0, 0]);
    for (const z of [z0, z1])
      k.box(7.5, 0.12, 0.12, level >= 4 ? STONE_DARK : TIMBER_DARK, 0, z === z0 ? back : front, z);
    if (level >= 5) k.box(7.72, 0.1, 0.04, team, 0, front - 0.12, z1 + 0.13);
  }
}

/**
 * The yard crane, its landmark, better each level (user: "a nicer crane and have it evolve"):
 * sheerlegs with a sack (I) → a post and braced jib (II) → a slewing jib crane on cross feet (III)
 * → a taller one on a stone base with a winch drum (IV) → a treadwheel crane, its wheel turning (V).
 */
function storeCrane(k: Kit, x: number, z: number, level: number): void {
  if (level === 1) {
    hoist(k, x, z, 2.5, (g, y) => g.add(new SphereGeometry(0.2, 7, 5), SACK, [0, y - 0.15, 0]));
    return;
  }
  const h = [0, 0, 3.0, 3.4, 3.9, 4.3][level] ?? 3.4;
  const reach = [0, 0, 1.3, 1.6, 1.9, 2.2][level] ?? 1.6;
  k.group(x, z, 0, (g) => {
    if (level === 2) {
      g.cyl(0.09, h, LOGS[0], 0, h / 2, 0, undefined, 7);
      g.box(0.5, 0.2, 0.5, TIMBER_DARK, 0, 0.1, 0);
    } else {
      g.box(0.2, h, 0.2, TIMBER_DARK, 0, h / 2, 0);
      if (level === 3)
        for (const r of [0, Math.PI / 2]) g.box(1.1, 0.12, 0.12, TIMBER, 0, 0.08, 0, [0, r, 0]);
      else {
        g.box(0.8, 0.5, 0.8, level >= 5 ? STONE_LIGHT : STONE, 0, 0.25, 0);
        g.box(0.86, 0.06, 0.86, STONE_DARK, 0, 0.5, 0);
      }
      for (const r of [0.6, 2.2, 3.8, 5.4])
        g.box(0.06, 0.9, 0.06, TIMBER_DARK, 0.25 * Math.cos(r), 0.75, 0.25 * Math.sin(r), [
          0.35 * Math.sin(r),
          0,
          -0.35 * Math.cos(r),
        ]);
    }
    if (level >= 4) {
      // The winch drum with its crank.
      g.cyl(0.16, 0.5, TIMBER, 0.3, 0.9, 0.25, [0, 0, Math.PI / 2], 9);
      g.box(0.04, 0.3, 0.04, IRON, 0.58, 0.9, 0.38);
    }
    if (level >= 5) {
      // A treadwheel beside it, turning.
      g.moving(-0.75, 1.15, 0, { kind: 'spin', axis: 'x', speed: 0.6 }, (w) => {
        for (const sx of [-0.3, 0.3])
          w.add(new TorusGeometry(1.0, 0.05, 5, 20), TIMBER, [sx, 0, 0], [0, Math.PI / 2, 0]);
        for (let i = 0; i < 8; i++)
          w.box(0.64, 0.05, 0.08, TIMBER_FRESH, 0, Math.cos(i * 0.785) * 0.96, Math.sin(i * 0.785) * 0.96);
        for (let i = 0; i < 4; i++) w.box(0.04, 2.0, 0.04, TIMBER_DARK, 0.3, 0, 0, [i * 0.785, 0, 0]);
      });
      for (const s of [-1, 1]) g.box(0.1, 1.2, 0.1, TIMBER_DARK, -0.75 + s * 0.42, 0.6, 0);
    }
    // The jib slews slowly over the bays, a load on its rope.
    g.moving(0, h - 0.2, 0, { kind: 'swing', axis: 'y', amp: 0.6, period: 9, base: 0.2 }, (j) => {
      j.box(reach + 0.3, 0.12, 0.12, level === 2 ? LOGS[1] : TIMBER, reach / 2, 0, 0);
      j.box(Math.hypot(reach * 0.6, 0.9), 0.07, 0.07, TIMBER_DARK, reach * 0.3, -0.45, 0, [
        0,
        0,
        Math.atan2(0.9, reach * 0.6),
      ]);
      if (level >= 4) j.gable(0.4, 0.5, 0.1, 0.25, SHINGLE, 0, 0, 'x');
      j.cyl(0.06, 0.06, IRON, reach, -0.1, 0, [Math.PI / 2, 0, 0], 8);
      const drop = h * 0.45;
      j.cyl(0.01, drop, 0xc9b48a, reach, -drop / 2, 0, undefined, 4);
      if (level >= 4) j.box(0.5, 0.4, 0.45, PLANK, reach, -drop - 0.2, 0);
      else j.box(0.38, 0.32, 0.38, PLANK, reach, -drop - 0.16, 0);
    });
  });
}

/** Slots in the bays, dealt wood, stone, gold, wood… (see the module comment). */
const SLOTS: readonly PileSlot[] = (() => {
  const out: PileSlot[] = [];
  for (const [dx, dz] of [
    [-0.42, 0.0],
    [0.42, 0.0],
    [0.0, 0.75],
  ] as const)
    for (const x of BAYS) out.push([x + dx, BAY_Z + dz, 0]);
  return out;
})();

// ------------------------------------------------------------------ the store house, by level

function storeHouse(k: Kit, team: number, level: number): void {
  if (level === 1) {
    // A tally hut, a canvas over a heap of mixed goods, a notched tally post.
    k.box(1.2, 1.3, 1.0, PLANK, 2.2, 0.65, -1.85);
    for (let x = 1.7; x < 2.8; x += 0.22) k.box(0.025, 1.3, 1.02, TIMBER_DARK, x, 0.65, -1.85);
    k.box(1.4, 0.06, 1.3, SHINGLE, 2.2, 1.4, -1.85, [0.25, 0, 0]);
    k.box(0.5, 0.9, 0.05, DOOR, 2.2, 0.45, -1.33);
    for (const x of [-2.6, -0.4])
      for (const z of [-2.15, -1.25]) k.cyl(0.04, 1.1, TIMBER_DARK, x, 0.55, z, undefined, 5);
    k.box(2.4, 0.03, 1.1, CANVAS, -1.5, 1.08, -1.7, [0, 0, 0.12]);
    for (let i = 0; i < 4; i++) k.add(new SphereGeometry(0.17, 7, 5), SACK, [-2.2 + i * 0.4, 0.15, -1.75]);
    k.box(0.4, 0.4, 0.4, PLANK, -1.0, 0.2, -1.65);
    k.cyl(0.06, 1.4, LOGS[1], 0.9, 0.7, -1.5, undefined, 6);
    for (let i = 0; i < 6; i++) k.box(0.13, 0.02, 0.02, 0xe8dcc0, 0.9, 0.7 + i * 0.1, -1.44);
    return;
  }
  if (level === 2) {
    // A plank store shed across the back with a double door, a steelyard on a tripod.
    k.box(4.4, 1.6, 1.2, PLANK, -0.3, 0.8, -1.8);
    for (let x = -2.4; x < 1.9; x += 0.24) k.box(0.025, 1.6, 1.22, TIMBER_DARK, x, 0.8, -1.8);
    k.gable(1.5, 4.7, 1.6, 0.75, SHINGLE, -0.3, -1.8, 'x');
    k.box(1.0, 1.2, 0.05, DOOR, -0.3, 0.6, -1.18);
    k.box(0.04, 1.2, 0.06, TIMBER_DARK, -0.3, 0.6, -1.15);
    // The steelyard: a tripod, a beam with a hook and a weight.
    for (const a of [0, 2.1, 4.2])
      k.cyl(
        0.03,
        1.8,
        TIMBER_DARK,
        2.4 + Math.cos(a) * 0.3,
        0.85,
        -1.6 + Math.sin(a) * 0.3,
        [Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17],
        5,
      );
    k.box(0.8, 0.04, 0.04, IRON, 2.4, 1.55, -1.6, [0, 0, 0.08]);
    k.cyl(0.006, 0.4, 0xc9b48a, 2.1, 1.35, -1.6, undefined, 3);
    k.add(new SphereGeometry(0.15, 7, 5), SACK, [2.1, 1.05, -1.6]);
    k.add(new SphereGeometry(0.06, 6, 4), IRON, [2.75, 1.45, -1.6]);
    return;
  }
  if (level === 3) {
    // A store barn of two storeys, a loft door with a hoist beam and a sack swinging on it.
    const cx = -0.4;
    const cz = -1.75;
    k.box(4.2, 2.3, 1.3, PLANK, cx, 1.15, cz);
    for (let x = cx - 2.0; x < cx + 2.1; x += 0.24) k.box(0.025, 2.3, 1.32, TIMBER_DARK, x, 1.15, cz);
    k.box(4.24, 0.1, 1.34, TIMBER_DARK, cx, 1.2, cz);
    k.gable(1.6, 4.5, 2.3, 0.95, SHINGLE, cx, cz, 'x');
    k.box(1.0, 1.1, 0.05, DOOR, cx, 0.55, cz + 0.66);
    k.box(0.6, 0.65, 0.05, DOOR, cx, 1.75, cz + 0.66);
    k.box(0.08, 0.08, 0.8, TIMBER_DARK, cx, 2.3, cz + 0.95);
    k.moving(cx, 2.27, cz + 1.3, { kind: 'swing', axis: 'x', amp: 0.1, period: 2.8 }, (g) => {
      g.cyl(0.008, 1.0, 0xc9b48a, 0, -0.5, 0, undefined, 3);
      g.add(new SphereGeometry(0.17, 7, 5), SACK, [0, -1.12, 0]);
    });
    // A balance on a table, a handcart.
    k.box(0.9, 0.06, 0.5, PLANK, 2.3, 0.75, -1.4);
    for (const s of [-1, 1]) k.box(0.06, 0.72, 0.45, TIMBER_DARK, 2.3 + s * 0.38, 0.37, -1.4);
    k.box(0.04, 0.45, 0.04, IRON, 2.3, 1.0, -1.4);
    k.box(0.6, 0.02, 0.02, IRON, 2.3, 1.22, -1.4);
    for (const s of [-1, 1])
      k.add(new CylinderGeometry(0.1, 0.07, 0.03, 9), 0xb08a3a, [2.3 + s * 0.28, 1.05, -1.4]);
    k.box(0.55, 0.06, 0.8, PLANK, -2.5, 0.38, 1.6);
    k.add(new TorusGeometry(0.24, 0.03, 5, 12), TIMBER_DARK, [-2.8, 0.25, 1.5], [0, Math.PI / 2, 0]);
    k.add(new TorusGeometry(0.24, 0.03, 5, 12), TIMBER_DARK, [-2.2, 0.25, 1.5], [0, Math.PI / 2, 0]);
    return;
  }
  // IV–V: a store on a stone ground floor (all stone at V), a loading dock along its front and a
  // jib crane on the dock swinging a crate; a clerk at his desk.
  const stone = level >= 5;
  const cx = -0.5;
  const cz = -1.85;
  const w = 4.0;
  const d = 1.1;
  const h = 2.5;
  const stoneTop = stone ? h : 1.2;
  k.box(w, stoneTop, d, STONE, cx, stoneTop / 2, cz);
  for (let y = 0.3; y < stoneTop; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
  if (!stone) {
    k.box(w, h - stoneTop, d, PLASTER, cx, stoneTop + (h - stoneTop) / 2, cz);
    for (let i = 0; i <= 6; i++)
      k.box(
        0.09,
        h - stoneTop,
        d + 0.04,
        TIMBER_DARK,
        cx - w / 2 + (w * i) / 6,
        stoneTop + (h - stoneTop) / 2,
        cz,
      );
  }
  k.gable(d + 0.4, w + 0.3, h, 0.95, stone ? SLATE : SHINGLE, cx, cz, 'x');
  // Wide doors onto the dock.
  for (const x of [cx - 1.1, cx + 0.6]) {
    k.box(0.9, 1.15, 0.05, DOOR, x, 0.95, cz + d / 2 + 0.01);
    k.box(1.0, 0.1, 0.08, stone ? STONE_LIGHT : TIMBER_DARK, x, 1.55, cz + d / 2 + 0.03);
  }
  // The dock: a raised platform on posts with steps down.
  k.box(w, 0.4, 0.55, stone ? STONE_LIGHT : PLANK, cx, 0.2, cz + d / 2 + 0.28);
  for (let i = 0; i < 2; i++)
    k.box(
      0.5,
      0.14,
      0.25,
      stone ? STONE : TIMBER,
      cx + w / 2 - 0.3,
      0.07 + i * 0.14,
      cz + d / 2 + 0.68 - i * 0.12,
    );
  // The clerk's desk at the dock's right end, the clerk at it.
  k.box(0.7, 0.06, 0.45, PLANK, 2.2, 0.78, -0.95);
  for (const s of [-1, 1]) k.box(0.05, 0.76, 0.4, TIMBER_DARK, 2.2 + s * 0.3, 0.38, -0.95);
  k.box(0.28, 0.03, 0.2, 0xf0e6cc, 2.15, 0.82, -0.95);
  folk(k, team, 'idle', 'scholar', 2.2, -1.4, 0, 101);
  if (stone) {
    // A strongroom at the right end: iron-bound door, a barred window.
    k.box(1.0, 1.8, 1.0, STONE_DARK, 2.4, 0.9, -1.85);
    k.gable(1.2, 1.2, 1.8, 0.5, SLATE, 2.4, -1.85, 'x');
    k.box(0.5, 0.95, 0.05, 0x2a2a2a, 2.4, 0.48, -1.34);
    for (const y of [0.2, 0.5, 0.8]) k.box(0.52, 0.04, 0.06, IRON, 2.4, y, -1.32);
    banner(k, team, cx - 1.1, h - 0.05, cz + d / 2 + 0.03, 0.32, 0.75);
    banner(k, team, cx + 0.6, h - 0.05, cz + d / 2 + 0.03, 0.32, 0.75);
    // A carter's wagon at the gate.
    k.group(-2.3, 1.75, 0, (g) => {
      g.box(0.8, 0.08, 1.2, PLANK, 0, 0.55, 0);
      for (const s of [-1, 1]) g.box(0.05, 0.25, 1.2, TIMBER, s * 0.4, 0.7, 0);
      for (const s of [-1, 1])
        g.add(new TorusGeometry(0.3, 0.035, 5, 14), TIMBER_DARK, [s * 0.45, 0.32, 0.1], [0, Math.PI / 2, 0]);
      g.box(0.04, 0.04, 0.7, TIMBER, 0, 0.45, 0.9);
      g.add(new SphereGeometry(0.17, 7, 5), SACK, [0.1, 0.72, -0.2]);
      g.box(0.3, 0.25, 0.3, PLANK, -0.15, 0.72, 0.25);
    });
  }
}

/**
 * The General Store in five levels (see the module comment): I a roped yard with three marked
 * bays, a tally hut, a canvas over mixed goods, a notched tally post; II plank-walled bays with
 * boards, a plank store shed, a steelyard on a tripod, a porter; III a two-storey store barn with
 * a swinging loft hoist, a balance on a table, a handcart, two porters; IV stone bays with team
 * plaques, a stone-footed store with a loading dock, a jib crane swinging a crate, a clerk at his
 * desk; V all stone under slate with a strongroom, banners and a carter's wagon.
 */
export function generalStore(team: number): WarehouseModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(7.5, 0.03, 5.9, EARTH, 0, 0.012, 0);
  // The sign of the trade: a barrel board hanging out over the corner.
  tradeSign(ground, 'barrel', { x: 3.75, z: 2.95, height: 3.6, team });
  d.from(1, ground);
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    enclosure(k, fenceFor(level), { minX: -3.72, maxX: 3.72, minZ: -2.92, maxZ: 2.92 }, [-0.7, 0.7]);
    k.box(1.3, 0.02, 1.6, level >= 4 ? STONE_LIGHT : 0xa89270, 0, 0.03, 2.05);
    bays(k, team, level);
    k.spread(FX, FZ, (g) => storeHouse(g, team, level));
    storeCrane(k, -2.95, 2.0, level);
    if (level >= 2)
      k.attach(
        yardPerson({
          job: 'carry',
          look: 'carter',
          path: [
            [-0.5, 2.6],
            [-0.5, 1.45],
            [1.0, 1.45],
            [1.0, 2.6],
          ],
          seed: 102,
          team,
        }),
      );
    if (level >= 3)
      k.attach(
        yardPerson({
          job: 'carry',
          look: 'labourer',
          path: [
            [-3.4, 1.55],
            [3.4, 1.55],
            [3.4, 1.65],
            [-3.4, 1.65],
          ],
          seed: 103,
          team,
        }),
      );
    if (level >= 4) folk(k, team, 'pickup', 'labourer', -2.45, 1.2, Math.PI, 104);
    d.only(level, k);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.3, 2.0, -2.9, -1.5, 2.8));
  const done = d.done();
  const root = done.root as Group;
  return { root, setStock: stockPiles(root, SLOTS), setLevel: done.setLevel };
}
