/**
 * The Nursery Grove (user, seventh lab batch, on the forester: "I do like that 5 [Woodland
 * Shelter] has more props of growing the trees — maybe it doesn't need 5 levels of evolution,
 * maybe 3 is good, so work on 5, see how you create 3 good levels from it; also note that not all
 * have to be really like each other, can change style a bit").
 *
 * Three looks, each its own style, all about growing trees: I Woodland Shelter's bark lean-to
 * over the potting bench, seedlings in pots and a first row in the ground; II a turf-roofed log
 * hut, cold frames of seedlings under straw, beds of saplings at three heights, a water barrel, a
 * cart of saplings going out; III a forester's lodge with an antler sign, a nursery of young trees
 * in wattle guards, a well with its bucket, a rack of cones drying, a young grove at the back.
 * The sim's levels IV and V keep the third look (the user asked for three).
 */
import { ConeGeometry, CylinderGeometry, type Group, SphereGeometry } from 'three';
import type { ForesterModel } from './foresters';
import {
  Dressing,
  enlarged,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  STONE,
  STONE_DARK,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { tradeSign } from './signs';
import { enclosure, fenceFor } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const BARK = 0x6e5440;
const MOSS = 0x5f8a3a;
const TURF = 0x5f8a3a;
const SOIL = 0x5a4026;
const CLAY = 0xb0603a;
const PLANK = 0xa8763f;
const STRAW = 0xd9b765;
const WICKER = 0xa8844e;
const LEAF = [0x4f8a3a, 0x3f7a32, 0x6a9a44] as const;
const ANTLER = 0xe8dcc0;

function forester(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  seed: number,
  look: YardLook = 'woman',
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

/** A young tree `h` tall: a stem and a cone (or round) crown. */
function tree(k: Kit, x: number, z: number, h: number, i: number, round = false): void {
  k.cyl(0.015 + h * 0.02, h * 0.55, LOGS[1], x, h * 0.27, z, undefined, 5);
  const c = LEAF[i % 3] ?? 0x4f8a3a;
  if (round) k.add(new SphereGeometry(h * 0.28, 7, 5), c, [x, h * 0.7, z], undefined, 0.08);
  else k.add(new ConeGeometry(h * 0.26, h * 0.75, 7), c, [x, h * 0.62, z], undefined, 0.08);
}

/** A bed of soil along x with a row of trees `h` tall. */
function bed(k: Kit, x: number, z: number, len: number, n: number, h: number, seed: number): void {
  k.box(len, 0.08, 0.38, SOIL, x, 0.04, z);
  for (let i = 0; i < n; i++)
    tree(
      k,
      x - len / 2 + 0.15 + (i * (len - 0.3)) / Math.max(1, n - 1),
      z,
      h * (0.85 + ((i * 7 + seed) % 4) * 0.08),
      i + seed,
    );
}

// ------------------------------------------------------------------ I: the woodland shelter

function shelterLook(k: Kit, team: number): void {
  // Bark lean-to on four log posts over the potting bench.
  for (const [x, z, h] of [
    [-1.4, -1.3, 1.9],
    [0.6, -1.3, 1.9],
    [-1.4, -0.3, 1.5],
    [0.6, -0.3, 1.5],
  ] as const)
    k.cyl(0.07, h, LOGS[2], x, h / 2, z, undefined, 6);
  k.box(2.3, 0.07, 1.4, BARK, -0.4, 1.72, -0.8, [0.27, 0, 0]);
  // Moss patches lying on the bark, following its slope (audit 2026-12-29: the lumps floated).
  for (const [x, z, w] of [
    [-1.0, -1.1, 0.5],
    [0.15, -0.55, 0.4],
    [-0.5, -0.35, 0.3],
  ] as const)
    k.box(w, 0.03, w * 0.7, MOSS, x, 1.72 - (z + 0.8) * Math.tan(0.27) + 0.05, z, [0.27, 0, 0]);
  k.box(1.6, 0.06, 0.45, PLANK, -0.4, 0.75, -1.0);
  for (const x of [-1.15, 0.35]) k.box(0.06, 0.75, 0.4, TIMBER_DARK, x, 0.37, -1.0);
  for (let i = 0; i < 6; i++) {
    k.add(new CylinderGeometry(0.07, 0.055, 0.1, 7), CLAY, [-1.0 + i * 0.24, 0.83, -1.0]);
    tree(k, -1.0 + i * 0.24, -1.0, 0.25, i);
  }
  k.add(new CylinderGeometry(0.08, 0.09, 0.16, 8), 0x7a8a9a, [0.25, 0.86, -0.85]);
  // A first row planted out, the forester watering it.
  bed(k, 0.5, 0.7, 1.8, 5, 0.3, 1);
  forester(k, team, 'tend', 0.2, 1.15, Math.PI, 601);
  // A heap of leaf mould and a spade.
  k.add(new SphereGeometry(0.3, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x4a3426, [1.35, 0, -0.9]);
  k.box(0.04, 0.7, 0.04, TIMBER, 1.2, 0.4, -0.7, [0.2, 0, 0.2]);
  k.box(0.14, 0.2, 0.02, IRON, 1.18, 0.12, -0.7);
}

// ------------------------------------------------------------------ II: the log hut and the beds

function bedsLook(k: Kit, team: number): void {
  // A turf-roofed log hut at the back left.
  const cx = -1.0;
  const cz = -1.0;
  for (let i = 0; i < 6; i++) {
    const y = 0.11 + i * 0.2;
    k.log('x', cx - 0.75, cx + 0.75, y, cz + 0.45, 0.1, LOGS[i % 3] ?? TIMBER);
    k.log('x', cx - 0.75, cx + 0.75, y, cz - 0.45, 0.1, LOGS[(i + 1) % 3] ?? TIMBER);
    k.log('z', cz - 0.55, cz + 0.55, y + 0.1, cx - 0.65, 0.1, LOGS[(i + 2) % 3] ?? TIMBER);
    k.log('z', cz - 0.55, cz + 0.55, y + 0.1, cx + 0.65, 0.1, LOGS[i % 3] ?? TIMBER);
  }
  k.box(0.45, 0.85, 0.05, 0x2a1d12, cx + 0.25, 0.43, cz + 0.52);
  k.gable(1.2, 1.7, 1.25, 0.6, TURF, cx, cz, 'x');
  for (let i = 0; i < 3; i++)
    k.add(new SphereGeometry(0.08, 5, 3), 0xd8c050, [cx - 0.5 + i * 0.5, 1.6, cz + 0.2]);
  // Cold frames: low boxes of seedlings, half covered with straw mats.
  for (const x of [0.4, 1.25]) {
    k.box(0.75, 0.2, 0.55, PLANK, x, 0.1, -1.05);
    for (let i = 0; i < 4; i++) tree(k, x - 0.25 + (i % 2) * 0.5, -1.15 + Math.floor(i / 2) * 0.22, 0.2, i);
    k.box(0.4, 0.04, 0.56, STRAW, x + 0.18, 0.22, -1.05, [0, 0, -0.2]);
  }
  // Beds at three heights: seedlings, saplings, young trees.
  bed(k, -0.6, 0.35, 1.6, 6, 0.25, 2);
  bed(k, 0.6, 0.35, 1.2, 4, 0.5, 3);
  bed(k, 0.2, 1.05, 2.4, 5, 0.85, 4);
  // The water barrel with its dipper, the forester at the beds, a cart of saplings going out.
  k.add(new CylinderGeometry(0.2, 0.18, 0.5, 10), 0x8a5a34, [-1.45, 0.25, 0.4]);
  k.add(new CylinderGeometry(0.17, 0.17, 0.02, 10), 0x4a7ab8, [-1.45, 0.49, 0.4]);
  forester(k, team, 'tend', -0.6, 0.75, Math.PI, 602);
  k.attach(
    yardPerson({
      job: 'carry',
      look: 'groom',
      path: [
        [-1.5, 1.3],
        [1.5, 1.3],
        [1.5, 1.38],
        [-1.5, 1.38],
      ],
      seed: 603,
      team,
    }),
  );
}

// ------------------------------------------------------------------ III: the forester's lodge

function lodgeLook(k: Kit, team: number): void {
  // A bigger log cabin on a stone footing (user: "the 3rd should stay a wood cabin"), a porch roof
  // over the door and an antler sign over it.
  const cx = -0.75;
  const cz = -1.0;
  k.box(1.95, 0.3, 1.05, STONE, cx, 0.15, cz);
  for (let i = 0; i < 6; i++) {
    const y = 0.4 + i * 0.2;
    const c = LOGS[i % 3] ?? TIMBER;
    for (const s2 of [-1, 1]) k.log('x', cx - 0.98, cx + 0.98, y, cz + s2 * 0.47, 0.1, c);
    for (const s2 of [-1, 1]) k.log('z', cz - 0.56, cz + 0.56, y + 0.1, cx + s2 * 0.88, 0.1, c);
  }
  k.gable(1.4, 2.25, 1.55, 0.8, SHINGLE, cx, cz, 'x');
  for (const s2 of [-1, 1]) k.box(0.07, 1.1, 0.07, TIMBER_DARK, cx + 0.3 + s2 * 0.35, 0.55, cz + 0.85);
  k.box(0.95, 0.05, 0.5, SHINGLE, cx + 0.3, 1.12, cz + 0.72, [0.3, 0, 0]);
  k.box(0.5, 0.95, 0.05, 0x2a1d12, cx + 0.3, 0.83, cz + 0.5);
  k.window(cx - 0.45, 1.0, cz + 0.5, 'z+', 0.4);
  k.box(0.3, 0.2, 0.04, TIMBER, cx + 0.3, 1.45, cz + 0.53);
  for (const s of [-1, 1]) {
    k.box(0.03, 0.25, 0.03, ANTLER, cx + 0.3 + s * 0.12, 1.6, cz + 0.55, [0, 0, s * 0.5]);
    k.box(0.03, 0.12, 0.03, ANTLER, cx + 0.3 + s * 0.2, 1.68, cz + 0.55, [0, 0, -s * 0.3]);
  }
  k.box(0.25, 0.7, 0.25, STONE_DARK, cx - 0.7, 2.0, cz - 0.2);
  k.smoke(cx - 0.7, 2.4, cz - 0.2, 0xc8c4bc, 0.6);
  // A young grove at the back right, trees well up.
  for (const [x, z, h] of [
    [0.75, -1.15, 1.6],
    [1.3, -1.0, 1.9],
    [1.05, -0.55, 1.4],
  ] as const)
    tree(k, x, z, h, Math.round(x * 10), h > 1.5);
  // The nursery: young trees in wattle guards.
  for (let i = 0; i < 6; i++) {
    const x = -1.35 + (i % 3) * 0.65;
    const z = 0.35 + Math.floor(i / 3) * 0.6;
    k.add(new CylinderGeometry(0.16, 0.16, 0.35, 8, 1, true), WICKER, [x, 0.18, z]);
    tree(k, x, z, 0.7 + (i % 3) * 0.15, i);
  }
  // A well with its bucket going up and down, a rack of cones drying.
  const wx = 0.95;
  const wz = 0.55;
  k.add(new CylinderGeometry(0.32, 0.35, 0.5, 10), STONE, [wx, 0.25, wz]);
  for (const s of [-1, 1]) k.box(0.07, 1.2, 0.07, TIMBER_DARK, wx + s * 0.32, 0.6, wz);
  k.box(0.75, 0.06, 0.06, TIMBER_DARK, wx, 1.18, wz);
  k.gable(0.6, 0.85, 1.2, 0.3, SHINGLE, wx, wz, 'x');
  k.moving(wx, 1.1, wz, { kind: 'slide', axis: 'y', amp: 0.25, period: 4 }, (g) => {
    g.cyl(0.006, 0.4, 0xc9b48a, 0, -0.2, 0, undefined, 3);
    g.add(new CylinderGeometry(0.08, 0.06, 0.12, 8), TIMBER, [0, -0.45, 0]);
  });
  for (const s of [-1, 1]) k.box(0.05, 0.9, 0.05, TIMBER_DARK, 1.45, 0.45, 1.0 + s * 0.3);
  for (const y of [0.4, 0.7]) {
    k.box(0.05, 0.04, 0.65, TIMBER, 1.45, y, 1.0);
    for (let i = 0; i < 5; i++)
      k.add(new ConeGeometry(0.04, 0.1, 5), 0x7a5232, [1.45, y + 0.06, 0.75 + i * 0.12]);
  }
  // The garden, better tended: a raised bed of seedlings in rows, a barrow of saplings going out.
  k.box(1.15, 0.2, 0.45, PLANK, 0.2, 0.1, -0.12);
  k.box(1.1, 0.02, 0.4, SOIL, 0.2, 0.21, -0.12);
  for (let i = 0; i < 10; i++) tree(k, -0.28 + (i % 5) * 0.24, -0.22 + Math.floor(i / 5) * 0.2, 0.18, i + 3);
  k.group(1.35, -0.15, 0.5, (g) => {
    g.box(0.36, 0.18, 0.5, PLANK, 0, 0.3, 0);
    g.add(new CylinderGeometry(0.12, 0.12, 0.05, 10), TIMBER_DARK, [0, 0.13, 0.3], [0, 0, Math.PI / 2]);
    for (const s2 of [-1, 1]) g.box(0.04, 0.04, 0.5, TIMBER, s2 * 0.14, 0.25, -0.4, [0.3, 0, 0]);
    for (let i = 0; i < 3; i++) tree(g, -0.1 + i * 0.1, 0, 0.45, i);
  });
  forester(k, team, 'tend', -0.7, 0.95, Math.PI, 604);
  forester(k, team, 'pickup', 0.45, 0.6, -Math.PI / 2, 605, 'groom');
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'labourer',
      path: [
        [-1.5, 1.35],
        [0.5, 1.35],
        [0.5, 1.25],
        [-1.5, 1.25],
      ],
      seed: 606,
      team,
    }),
  );
}

/** The Nursery Grove (see the module comment): three looks, IV and V keep the third. */
/**
 * The first wells (user: "love the well and the garden, improve on that"): a well sweep at I, a
 * long pole rocking on its forked post to dip the bucket (tall enough to see from afar), and a
 * windlass well under a little roof at II; III has the stone well house.
 */
function firstWell(k: Kit, look: 1 | 2): void {
  const x = look === 1 ? -0.95 : 1.3;
  const z = look === 1 ? 1.0 : -0.35;
  // At I the well is drawn turned round, so the sweep's post stands on the yard side.
  k.group(x, z, look === 1 ? Math.PI : 0, (g) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.stone(0.08, Math.cos(a) * 0.26, 0.08, Math.sin(a) * 0.26, STONE);
    }
    g.add(new CylinderGeometry(0.2, 0.2, 0.02, 10), 0x3a5a7a, [0, 0.05, 0]);
    if (look === 1) {
      // The sweep: a forked post, a long beam rocking, a stone at one end, the bucket over the well.
      g.cyl(0.06, 1.6, BARK, -0.9, 0.8, 0, undefined, 6);
      g.moving(-0.9, 1.55, 0, { kind: 'swing', axis: 'z', amp: 0.25, period: 4.5 }, (m) => {
        m.cyl(0.035, 2.1, TIMBER, 0, 0, 0, [0, 0, Math.PI / 2], 5);
        m.stone(0.13, -0.95, -0.02, 0, STONE_DARK);
        m.cyl(0.006, 1.0, 0xc9b48a, 0.9, -0.5, 0, undefined, 3);
        m.add(new CylinderGeometry(0.07, 0.05, 0.12, 8), TIMBER, [0.9, -1.0, 0]);
      });
      return;
    }
    for (const s2 of [-1, 1]) g.box(0.06, 1.0, 0.06, TIMBER_DARK, s2 * 0.28, 0.5, 0);
    g.cyl(0.07, 0.6, LOGS[0], 0, 0.85, 0, [0, 0, Math.PI / 2], 7);
    g.box(0.04, 0.18, 0.04, IRON, 0.34, 0.8, 0);
    g.gable(0.5, 0.75, 1.0, 0.25, SHINGLE, 0, 0, 'x');
  });
}

/**
 * Seedling rows in the margin along both sides (Garden Rows): little beds of young plants in a
 * line, more each level, taller from III, a gardener walking the right-hand row.
 */
function gardenRows(k: Kit, team: number, level: number, hx: number, hz: number): void {
  const n = [3, 5, 7, 7, 7][level - 1] ?? 3;
  const step = (hz * 2 - 0.8) / 6;
  for (const side of [-1, 1])
    for (let r = 0; r < n; r++) {
      const z = -hz + 0.4 + r * step;
      const x = side * (hx - 0.3);
      k.box(0.36, 0.06, 0.4, 0x5a4030, x, 0.03, z);
      for (let i = 0; i < 2; i++)
        k.add(new ConeGeometry(0.07, level >= 3 ? 0.26 : 0.16, 5), 0x5f8f3a, [x, 0.13, z - 0.1 + i * 0.2]);
    }
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'woman',
      path: [
        [hx - 0.62, -hz + 0.4],
        [hx - 0.62, hz - 0.6],
        [hx - 0.7, hz - 0.6],
        [hx - 0.7, -hz + 0.4],
      ],
      seed: 91,
      team,
    }),
  );
}

/**
 * Nursery Grove: `s` how much bigger than the first drawing (1.28 the pick; 1.5 Roomy), `plot` the
 * yard's size the same way; Garden Rows keeps the pick's stations on a 1.6x plot with `rows` of
 * seedlings in the new margin.
 */
export function nurseryGrove(team: number, s = S, plot = s, rows = false): ForesterModel {
  const d = new Dressing();
  const hx = 1.734 * plot;
  const hz = 1.42 * plot;
  const ground = new Kit();
  ground.box(hx * 2 + 0.06, 0.03, hz * 2 + 0.06, 0x6f7a46, 0, 0.012, 0);
  // The sign of the trade: a sapling board hanging out over the corner.
  tradeSign(ground, 'sapling', { x: hx + 0.03, z: hz + 0.03, height: 3.4, team });
  d.from(1, ground);
  const looks = [shelterLook, bedsLook, lodgeLook];
  looks.forEach((make, i) => {
    const k = new Kit();
    make(k, team);
    if (i < 2) firstWell(k, i === 0 ? 1 : 2);
    if (i < 2) d.only(i + 1, enlarged(k, s));
    else d.from(3, enlarged(k, s));
  });
  if (rows)
    for (let lv = 1; lv <= 5; lv++) {
      const k = new Kit();
      gardenRows(k, team, lv, hx, hz);
      d.only(lv, k);
    }
  // The fence grows with every level (rope → wattle → rails → palisade → stone).
  for (let lv = 1; lv <= 5; lv++) {
    const fence = new Kit();
    enclosure(fence, fenceFor(lv), { minX: -hx, maxX: hx, minZ: -hz, maxZ: hz }, [-0.5, 0.5]);
    d.only(lv, fence);
  }
  for (let lv = 2; lv <= 3; lv++)
    d.building(lv, scaffold(new Kit(), -1.75 * s, -0.05 * s, -1.5 * s, -0.45 * s, 2.0));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Everything drawn for the old 3.6 × 3 m plot, made bigger for the new 4.6 × 3.8 m one. */
const S = 1.28;
