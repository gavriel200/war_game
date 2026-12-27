/**
 * Cart options (user, 2026-12-27: "a big cart allowing to put a lot of material in it and move it,
 * for example to start a new city somewhere else you would take all the material you need in a
 * cart"; answers: pulled by people, 200 of anything; with horses after research, 400 and twice as
 * fast; it can be attacked, and a destroyed cart spills its goods). Each model is the cart alone,
 * its front (where it is pulled from) toward +z, about 2.6 m long; the game puts the people or the
 * horses in front. It shows what it carries: logs at the back, stone in the middle, gold sacks at
 * the front, each heap as full as its share of the load.
 */
import { CylinderGeometry, DodecahedronGeometry, Group, type Object3D, TorusGeometry } from 'three';
import type { ResourceType } from '../../sim/types';
import { GOLD, IRON, Kit, LOGS, STONE, STONE_DARK, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';
import type { VariantMeta } from './types';

export interface CartModel {
  root: Group;
  /** What it carries, as shares of a full load (0–1 each; their sum at most 1). */
  setLoad(load: Partial<Record<ResourceType, number>>): void;
  /** Horses (true) or people (false) pull it: shafts for horses, a pulling bar for people. */
  setDraught(horses: boolean): void;
  /** How far forward (z) the people pulling it stand; horses go a little further on. */
  hitch: number;
}

export interface CartVariant extends VariantMeta {
  build(teamColor: number): CartModel;
}

const PLANK = 0xb08a58;
const PLANK_DARK = 0x8f6a40;
const CANVAS = 0xefe4c6;
const ROPE = 0xc9b48a;
const SACK = 0xd8c49a;
const ORE = 0xd9b04a;
/** Fill steps a heap is drawn in. */
const STEPS = 4;

/** A spoked wheel of radius r, its axle along x, at (x, y, z). */
function wheel(k: Kit, r: number, x: number, z: number, spokes = 8): void {
  k.add(new TorusGeometry(r, r * 0.1, 5, 16), TIMBER_DARK, [x, r, z], [0, Math.PI / 2, 0]);
  k.add(new TorusGeometry(r * 1.02, r * 0.04, 4, 16), IRON, [x, r, z], [0, Math.PI / 2, 0]);
  k.cyl(r * 0.18, 0.2, TIMBER, x, r, z, [0, 0, Math.PI / 2], 8);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI;
    k.box(0.04, r * 1.9, 0.04, TIMBER, x, r, z, [a, 0, 0]);
  }
}

/**
 * The heaps a bed `len` × `width` at height y holds: per resource, STEPS meshes (fuller and fuller),
 * wood at the back, stone in the middle, gold to the front.
 */
function heaps(y: number, len: number, width: number): Record<ResourceType, Object3D[]> {
  const third = len / 3;
  const out: Record<ResourceType, Object3D[]> = { wood: [], stone: [], gold: [] };
  for (let step = 1; step <= STEPS; step++) {
    const wood = new Kit();
    const zc = -third;
    for (let layer = 0; layer < step; layer++) {
      const n = 4 - (layer % 2);
      for (let i = 0; i < n; i++)
        wood.log(
          'z',
          zc - third * 0.48,
          zc + third * 0.48,
          y + 0.09 + layer * 0.15,
          (i - (n - 1) / 2) * (width / 4.3),
          0.08,
          LOGS[(i + layer) % 3] ?? TIMBER,
        );
    }
    out.wood.push(wood.mesh());
    const stone = new Kit();
    for (let i = 0; i < step * 4; i++)
      stone.stone(
        0.12 + (i % 3) * 0.02,
        ((i % 4) - 1.5) * width * 0.2,
        y + 0.1 + Math.floor(i / 4) * 0.13,
        ((i % 2) - 0.5) * third * 0.5,
        i % 2 ? STONE : STONE_DARK,
      );
    out.stone.push(stone.mesh());
    const gold = new Kit();
    for (let i = 0; i < step * 2; i++) {
      const sx = ((i % 3) - 1) * width * 0.25;
      const sy = y + 0.17 + Math.floor(i / 3) * 0.2;
      const sz = third + ((i % 2) - 0.5) * third * 0.4;
      gold.add(new CylinderGeometry(0.11, 0.15, 0.3, 8), SACK, [sx, sy, sz]);
      gold.add(new DodecahedronGeometry(0.06, 0), ORE, [sx, sy + 0.17, sz]);
      gold.box(0.16, 0.03, 0.03, ROPE, sx, sy + 0.12, sz);
    }
    out.gold.push(gold.mesh());
  }
  return out;
}

/** Puts a cart together: its body, the pulling gear for people and for horses, and the heaps. */
function assemble(
  body: Kit,
  people: Kit,
  horses: Kit,
  bed: { y: number; len: number; width: number; hitch?: number },
  extra?: (load: Partial<Record<ResourceType, number>>) => void,
): CartModel {
  const root = new Group();
  root.add(body.mesh());
  const byPeople = people.mesh();
  const byHorses = horses.mesh();
  root.add(byPeople, byHorses);
  const piles = heaps(bed.y, bed.len, bed.width);
  for (const list of Object.values(piles)) for (const m of list) root.add(m);
  const setLoad = (load: Partial<Record<ResourceType, number>>): void => {
    for (const r of ['wood', 'stone', 'gold'] as const) {
      // A share of the whole load fills its third of the bed: three shares make a full heap.
      const share = Math.min(1, (load[r] ?? 0) * 3);
      const shown = share <= 0 ? 0 : Math.max(1, Math.round(share * STEPS));
      piles[r].forEach((m, i) => (m.visible = i === shown - 1));
    }
    extra?.(load);
  };
  const setDraught = (h: boolean): void => {
    byPeople.visible = !h;
    byHorses.visible = h;
  };
  setLoad({});
  setDraught(false);
  return { root, setLoad, setDraught, hitch: bed.hitch ?? 2.55 };
}

/** Shafts reaching forward for a pair of horses side by side, a crossbar and traces. */
function shafts(k: Kit, y: number, front: number, width: number): void {
  for (const s of [-1, 1])
    k.beam([s * width * 0.3, y, front], [s * width * 0.55, y + 0.35, front + 2.4], 0.07, TIMBER);
  k.box(width * 1.3, 0.07, 0.07, TIMBER_DARK, 0, y + 0.3, front + 2.1);
  k.box(0.07, 0.07, 2.2, TIMBER_DARK, 0, y + 0.12, front + 1.1);
}

/** A pulling bar for two people: a pole forward and a crossbar at hand height, rope loops on it. */
function pullBar(k: Kit, y: number, front: number): void {
  k.beam([0, y, front], [0, 0.88, front + 1.05], 0.08, TIMBER);
  k.box(1.1, 0.07, 0.07, TIMBER_DARK, 0, 0.88, front + 1.05);
  for (const s of [-0.35, 0.35]) k.add(new TorusGeometry(0.06, 0.015, 4, 8), ROPE, [s, 0.86, front + 1.05]);
}

// ---------------------------------------------------------------- the options

/** Hand Wagon: a four-wheeled plank wagon with low slatted sides, your colour along its rails. */
function handWagon(team: number): CartModel {
  const body = new Kit();
  const len = 2.6;
  const w = 1.3;
  const bedY = 0.62;
  for (const z of [-0.85, 0.85]) {
    for (const s of [-1, 1]) wheel(body, 0.38, s * (w / 2 + 0.08), z);
    body.cyl(0.05, w + 0.2, IRON, 0, 0.38, z, [0, 0, Math.PI / 2], 6);
  }
  body.box(w, 0.08, len, PLANK, 0, bedY, 0);
  for (let i = 0; i < 5; i++)
    body.box(w - 0.05, 0.01, 0.03, PLANK_DARK, 0, bedY + 0.045, -len / 2 + (i + 0.5) * (len / 5));
  // Slatted sides with your colour on the top rail.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      body.box(
        0.05,
        0.42,
        0.05,
        TIMBER_DARK,
        s * (w / 2),
        bedY + 0.21,
        -len / 2 + 0.1 + i * ((len - 0.2) / 5),
      );
    body.box(0.06, 0.06, len, team, s * (w / 2), bedY + 0.42, 0);
    body.box(0.04, 0.04, len, PLANK, s * (w / 2), bedY + 0.2, 0);
  }
  for (const z of [-len / 2, len / 2]) body.box(w, 0.3, 0.05, PLANK, 0, bedY + 0.17, z);
  const people = new Kit();
  pullBar(people, 0.45, len / 2);
  const horses = new Kit();
  shafts(horses, 0.5, len / 2, w);
  return assemble(body, people, horses, { y: bedY + 0.04, len, width: w });
}

/** Tumbrel: a big two-wheeled cart with high plank sides that tips to unload, iron bands, shafts. */
function tumbrel(team: number): CartModel {
  const body = new Kit();
  const len = 2.3;
  const w = 1.35;
  const bedY = 0.78;
  for (const s of [-1, 1]) wheel(body, 0.62, s * (w / 2 + 0.1), -0.1, 10);
  body.cyl(0.06, w + 0.3, IRON, 0, 0.62, -0.1, [0, 0, Math.PI / 2], 6);
  body.box(w, 0.09, len, PLANK, 0, bedY, 0);
  // High plank sides, banded with iron, a board in your colour on each.
  for (const s of [-1, 1]) {
    body.box(0.06, 0.6, len, PLANK, s * (w / 2), bedY + 0.3, 0);
    for (const z of [-0.8, 0, 0.8]) body.box(0.08, 0.62, 0.06, IRON, s * (w / 2 + 0.01), bedY + 0.3, z);
    body.box(0.07, 0.24, 0.6, team, s * (w / 2 + 0.02), bedY + 0.35, 0.4);
  }
  body.box(w, 0.6, 0.06, PLANK, 0, bedY + 0.3, len / 2);
  body.box(w, 0.45, 0.06, PLANK_DARK, 0, bedY + 0.22, -len / 2);
  // A prop leg at the back so it stands level when unhitched.
  body.beam([0, bedY, -len / 2 + 0.2], [0, 0, -len / 2 - 0.1], 0.06, TIMBER_DARK);
  const people = new Kit();
  // People take the shafts themselves: two short shafts, a crossbar at hand height.
  for (const s of [-1, 1])
    people.beam([s * 0.35, bedY, len / 2], [s * 0.35, 0.88, len / 2 + 1.0], 0.07, TIMBER);
  people.box(0.9, 0.07, 0.07, TIMBER_DARK, 0, 0.88, len / 2 + 1.0);
  const horses = new Kit();
  shafts(horses, bedY - 0.1, len / 2, w);
  return assemble(body, people, horses, { y: bedY + 0.05, len, width: w });
}

/** Covered Wagon: four wheels, canvas on hoops striped in your colour; the settler's cart. */
function coveredWagon(team: number): CartModel {
  const body = new Kit();
  const len = 2.7;
  const w = 1.35;
  const bedY = 0.66;
  for (const z of [-0.9, 0.9]) {
    for (const s of [-1, 1]) wheel(body, z < 0 ? 0.45 : 0.36, s * (w / 2 + 0.08), z);
    body.cyl(0.05, w + 0.2, IRON, 0, z < 0 ? 0.45 : 0.36, z, [0, 0, Math.PI / 2], 6);
  }
  body.box(w, 0.09, len, PLANK, 0, bedY, 0);
  for (const s of [-1, 1]) body.box(0.06, 0.35, len, PLANK, s * (w / 2), bedY + 0.2, 0);
  // Hoops and the canvas over the back two-thirds (the front stays open to load).
  const hoops = 4;
  for (let i = 0; i < hoops; i++) {
    const z = -len / 2 + 0.15 + i * 0.5;
    body.add(new TorusGeometry(w / 2, 0.03, 4, 12, Math.PI), TIMBER_DARK, [0, bedY + 0.38, z]);
  }
  const cover = new CylinderGeometry(w / 2 + 0.03, w / 2 + 0.03, 1.6, 12, 1, true, Math.PI / 2, Math.PI);
  body.add(cover, CANVAS, [0, bedY + 0.38, -len / 2 + 0.9], [Math.PI / 2, 0, 0], 0.04);
  for (const z of [-len / 2 + 0.4, -len / 2 + 1.4])
    body.add(new TorusGeometry(w / 2 + 0.05, 0.05, 4, 12, Math.PI), team, [0, bedY + 0.38, z]);
  // A lantern and a water barrel slung on the side, a team pennant on a pole.
  body.cyl(0.18, 0.4, TIMBER, w / 2 + 0.2, bedY + 0.05, 0.6, undefined, 8);
  body.cyl(0.19, 0.03, IRON, w / 2 + 0.2, bedY + 0.15, 0.6, undefined, 8);
  body.box(0.1, 0.14, 0.1, GOLD, -w / 2 - 0.05, bedY + 0.55, len / 2 - 0.1);
  body.cyl(0.03, 1.3, TIMBER_DARK, -w / 2 + 0.05, bedY + 0.9, len / 2 - 0.2, undefined, 5);
  body.box(0.4, 0.22, 0.02, team, -w / 2 + 0.27, bedY + 1.4, len / 2 - 0.2);
  const people = new Kit();
  pullBar(people, 0.45, len / 2);
  const horses = new Kit();
  shafts(horses, 0.5, len / 2, w);
  // The heaps sit in the open front third mostly; inside the cover they peek out at the back.
  return assemble(body, people, horses, { y: bedY + 0.05, len: len * 0.95, width: w * 0.9 });
}

/** Rack Wain: a long low wagon with ladder-rack sides, many-spoked wheels, boards in your colour. */
function rackWain(team: number): CartModel {
  const body = new Kit();
  const len = 3.0;
  const w = 1.25;
  const bedY = 0.55;
  for (const z of [-1.0, 1.0]) {
    for (const s of [-1, 1]) wheel(body, 0.42, s * (w / 2 + 0.12), z, 12);
    body.cyl(0.05, w + 0.3, IRON, 0, 0.42, z, [0, 0, Math.PI / 2], 6);
  }
  body.box(w, 0.08, len, PLANK, 0, bedY, 0);
  // Ladder racks leaning out on both sides.
  for (const s of [-1, 1]) {
    body.beam(
      [s * (w / 2), bedY + 0.05, -len / 2],
      [s * (w / 2 + 0.2), bedY + 0.75, -len / 2],
      0.05,
      TIMBER_FRESH,
    );
    body.beam(
      [s * (w / 2), bedY + 0.05, len / 2],
      [s * (w / 2 + 0.2), bedY + 0.75, len / 2],
      0.05,
      TIMBER_FRESH,
    );
    body.box(0.05, 0.05, len, TIMBER_FRESH, s * (w / 2 + 0.2), bedY + 0.75, 0);
    for (let i = 0; i < 8; i++) {
      const z = -len / 2 + 0.15 + i * ((len - 0.3) / 7);
      body.beam([s * (w / 2), bedY + 0.05, z], [s * (w / 2 + 0.2), bedY + 0.75, z], 0.03, TIMBER);
    }
    body.box(0.04, 0.18, len * 0.5, team, s * (w / 2 + 0.03), bedY + 0.12, 0);
  }
  // Rack ends: front and back ladders standing up.
  for (const z of [-len / 2, len / 2]) {
    for (const s of [-1, 1]) body.box(0.05, 0.8, 0.05, TIMBER_FRESH, s * 0.4, bedY + 0.4, z);
    body.box(0.85, 0.05, 0.05, TIMBER_FRESH, 0, bedY + 0.78, z);
  }
  const people = new Kit();
  pullBar(people, 0.4, len / 2);
  const horses = new Kit();
  shafts(horses, 0.45, len / 2, w);
  return assemble(body, people, horses, { y: bedY + 0.04, len, width: w });
}

/**
 * Freight Wagon (round 2; lab note, 2026-12-27: "combine 2 and 3, make it a bit nicer, 4 wheels and
 * a thing above it with back support"): the Tumbrel's high iron-banded plank sides on the Covered
 * Wagon's four wheels (big at the back, smaller in front), a canvas hood on hoops over the back half,
 * and a driver's bench up front with a backrest under a little canopy.
 */
function freightWagon(team: number): CartModel {
  const body = new Kit();
  const len = 2.7;
  const w = 1.4;
  const bedY = 0.74;
  for (const [z, r] of [
    [-0.85, 0.56],
    [0.9, 0.42],
  ] as const) {
    for (const s of [-1, 1]) wheel(body, r, s * (w / 2 + 0.1), z, 10);
    body.cyl(0.055, w + 0.28, IRON, 0, r, z, [0, 0, Math.PI / 2], 6);
  }
  // The undercarriage: a perch pole joining the axles, the bed on it.
  body.box(0.12, 0.1, 2.0, TIMBER_DARK, 0, 0.5, 0);
  body.box(w, 0.09, len, PLANK, 0, bedY, 0);
  // High plank sides, banded with iron, your colour on a board along each, brass at the corners.
  for (const s of [-1, 1]) {
    body.box(0.06, 0.5, len, PLANK, s * (w / 2), bedY + 0.25, 0);
    body.box(0.065, 0.05, len, PLANK_DARK, s * (w / 2), bedY + 0.5, 0);
    for (const z of [-1.0, -0.3, 0.4, 1.1])
      body.box(0.08, 0.52, 0.06, IRON, s * (w / 2 + 0.01), bedY + 0.25, z);
    body.box(0.07, 0.2, 1.9, team, s * (w / 2 + 0.02), bedY + 0.3, 0.05);
    for (const z of [-len / 2, len / 2]) body.box(0.1, 0.1, 0.1, GOLD, s * (w / 2), bedY + 0.5, z);
  }
  body.box(w, 0.5, 0.06, PLANK, 0, bedY + 0.25, -len / 2);
  body.box(w, 0.3, 0.06, PLANK_DARK, 0, bedY + 0.15, len / 2);
  // The hood: hoops and canvas over the back half, bands in your colour; the front stays open.
  for (let i = 0; i < 3; i++) {
    const z = -len / 2 + 0.12 + i * 0.55;
    body.add(new TorusGeometry(w / 2, 0.03, 4, 12, Math.PI), TIMBER_DARK, [0, bedY + 0.5, z]);
  }
  const cover = new CylinderGeometry(w / 2 + 0.03, w / 2 + 0.03, 1.25, 12, 1, true, Math.PI / 2, Math.PI);
  body.add(cover, CANVAS, [0, bedY + 0.5, -len / 2 + 0.7], [Math.PI / 2, 0, 0], 0.04);
  for (const z of [-len / 2 + 0.15, -len / 2 + 1.25])
    body.add(new TorusGeometry(w / 2 + 0.05, 0.05, 4, 12, Math.PI), team, [0, bedY + 0.5, z]);
  // The driver's bench on a foot-board out front: a seat, a backrest, a little canopy on posts.
  const fz = len / 2 + 0.25;
  body.box(w * 0.9, 0.05, 0.5, PLANK_DARK, 0, bedY + 0.05, fz + 0.05);
  for (const s of [-1, 1]) body.box(0.07, 0.45, 0.07, TIMBER_DARK, s * w * 0.38, bedY + 0.27, fz);
  body.box(w * 0.85, 0.07, 0.36, PLANK, 0, bedY + 0.5, fz);
  body.box(w * 0.85, 0.08, 0.02, team, 0, bedY + 0.42, fz + 0.18);
  body.box(w * 0.85, 0.42, 0.06, PLANK, 0, bedY + 0.74, fz - 0.17, [-0.15, 0, 0]);
  body.box(w * 0.86, 0.06, 0.08, PLANK_DARK, 0, bedY + 0.96, fz - 0.2);
  for (const s of [-1, 1]) {
    body.cyl(0.03, 0.95, TIMBER_DARK, s * w * 0.42, bedY + 1.0, fz - 0.15, undefined, 5);
    body.cyl(0.03, 0.95, TIMBER_DARK, s * w * 0.42, bedY + 1.0, fz + 0.3, undefined, 5);
  }
  body.box(w * 0.95, 0.05, 0.6, team, 0, bedY + 1.5, fz + 0.08);
  for (const s of [-1, 1]) body.box(0.02, 0.12, 0.6, CANVAS, s * w * 0.475, bedY + 1.44, fz + 0.08);
  // A lantern at the canopy's corner, a barrel slung on the side, a toolbox under the bench.
  body.cyl(0.005, 0.15, IRON, w * 0.42, bedY + 1.38, fz + 0.3, undefined, 4);
  body.box(0.09, 0.13, 0.09, GOLD, w * 0.42, bedY + 1.25, fz + 0.3);
  body.cyl(0.17, 0.38, TIMBER, -w / 2 - 0.2, bedY + 0.1, -0.3, undefined, 8);
  for (const y of [-0.1, 0.1]) body.cyl(0.18, 0.03, IRON, -w / 2 - 0.2, bedY + 0.1 + y, -0.3, undefined, 8);
  body.box(0.6, 0.22, 0.25, PLANK_DARK, 0, bedY - 0.2, fz - 0.05);
  const people = new Kit();
  pullBar(people, 0.5, fz + 0.3);
  const horses = new Kit();
  shafts(horses, 0.55, fz + 0.3, w);
  return assemble(body, people, horses, {
    y: bedY + 0.05,
    len: len * 0.92,
    width: w * 0.9,
    hitch: fz + 1.55,
  });
}

export const CART_VARIANTS: readonly CartVariant[] = [
  {
    id: 'freight-wagon',
    name: 'Freight Wagon',
    description:
      'Round 2 (your note: combine the Tumbrel and the Covered Wagon, a bit nicer, four wheels, a seat with back support): the Tumbrel’s high iron-banded sides on four wheels, big at the back; a canvas hood with bands in your colour over the back half; a driver’s bench with a backrest under a little canopy, a lantern, a barrel and a toolbox.',
    round: 2,
    build: freightWagon,
  },
  {
    id: 'hand-wagon',
    name: 'Hand Wagon',
    description:
      'A four-wheeled plank wagon with low slatted sides and your colour along the top rails; people pull it by a bar, horses by shafts. Logs at the back, stone in the middle, gold sacks at the front.',
    round: 1,
    build: handWagon,
  },
  {
    id: 'tumbrel',
    name: 'Tumbrel',
    description:
      'A big two-wheeled cart with high iron-banded plank sides and a board in your colour; people take its shafts themselves, horses go between longer ones.',
    round: 1,
    build: tumbrel,
  },
  {
    id: 'covered-wagon',
    name: 'Covered Wagon',
    description:
      'The settler’s cart: four wheels, canvas over hoops with bands in your colour, a barrel and a lantern slung on, a pennant on a pole.',
    round: 1,
    build: coveredWagon,
  },
  {
    id: 'rack-wain',
    name: 'Rack Wain',
    description:
      'A long low wagon with ladder racks leaning out on both sides, many-spoked wheels and boards in your colour: carries the most-looking loads.',
    round: 1,
    build: rackWain,
  },
];
