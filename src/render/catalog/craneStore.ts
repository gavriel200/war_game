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
import { CylinderGeometry, type Group, SphereGeometry } from 'three';
import {
  banner,
  Dressing,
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
  const n = Math.min(5, level + 1);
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
export function craneStore(team: number): StorehouseModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(3.5, 0.03, 2.9, 0x8a7a5a, 0, 0.012, 0);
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
    crane(k, level);
    k.attach(
      yardPerson({
        job: 'carry',
        look: 'carter',
        path: [
          [0.0, 1.2],
          [0.0, -0.3],
          [0.8, -0.3],
          [0.8, 1.2],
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
    d.only(level, k);
  }
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.75, 1.75, -1.45, -0.6, 2.4));
  const done = d.done();
  const root = done.root as Group;
  return { root, setStock: stockPiles(root, SLOTS), setLevel: done.setLevel };
}
