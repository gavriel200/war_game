/**
 * Defense options: wall tiers above the fence, gates and watchtowers.
 *
 * Walls (tiers II–V, the fence pick stays tier I): a style builds one
 * panel of a wall `length` m long along +z for a tier, set on the ground
 * at the origin (FencesView repeats it along each wall). II palisade,
 * III palisade with a wall-walk, IV palisade on a stone footing, V stone.
 *
 * Gates sit across a wall running along x (doors face +z); watchtowers grow
 * a storey's worth per level, timber to stone, inside their 1.8 m footprint.
 */
import { wardensTower } from './wardensTower';
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, type Object3D } from 'three';
import { mergeParts, painted, shadeVertical } from '../models/geometryKit';
import {
  banner,
  Dressing,
  GLOW,
  GOLD,
  IRON,
  Kit,
  LOGS,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import type { VariantMeta } from './types';
import { readyTower } from './readyMade';
import { yardPerson } from './yardPeople';
import { lookoutTower } from './workYards';

// ---------------------------------------------------------------- walls

export interface WallStyle extends VariantMeta {
  /** Meters per panel at each tier (index 2–5). */
  panel(tier: number): number;
  /** One panel along +z, \`length\` long, for wall tier 2–5. */
  build(length: number, seed: number, tier: number): BufferGeometry;
}

const finish = (parts: BufferGeometry[]): BufferGeometry =>
  shadeVertical(mergeParts(parts), { bottom: 0.72, top: 1.08, underside: 0.8 });

/** Pointed logs side by side along +z over `length`, `h` tall, from y0. */
function logRow(
  parts: BufferGeometry[],
  length: number,
  h: number,
  y0: number,
  seed: number,
  r = 0.11,
): void {
  const n = Math.max(1, Math.round(length / (r * 2)));
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * (length / n);
    const hh = h * (0.94 + ((seed * 7 + i * 13) % 5) * 0.03);
    const c = LOGS[(seed + i) % 3] ?? TIMBER;
    parts.push(
      painted(new CylinderGeometry(r, r * 1.05, hh, 6), c, { at: [0, y0 + hh / 2, z], jitter: 0.04 }),
    );
    parts.push(painted(new CylinderGeometry(0, r, 0.26, 6), c, { at: [0, y0 + hh + 0.13, z], jitter: 0.03 }));
  }
}

/** A plank wall-walk behind (on -x of) a palisade, on posts, with a rail. */
function walkway(parts: BufferGeometry[], length: number, deck: number): void {
  parts.push(painted(new BoxGeometry(0.7, 0.06, length), 0xa8763f, { at: [-0.45, deck, length / 2] }));
  for (const z of [0.1, length - 0.1]) {
    parts.push(painted(new BoxGeometry(0.08, deck, 0.08), TIMBER_DARK, { at: [-0.75, deck / 2, z] }));
    parts.push(painted(new BoxGeometry(0.08, deck, 0.08), TIMBER_DARK, { at: [-0.18, deck / 2, z] }));
  }
}

/** A stone footing along the wall, `h` high. */
function footing(parts: BufferGeometry[], length: number, h: number, w: number, seed: number): void {
  parts.push(
    painted(new BoxGeometry(w, h, length), STONE, { at: [0, h / 2, length / 2], jitter: 0.05, seed }),
  );
  parts.push(
    painted(new BoxGeometry(w + 0.04, 0.05, length), STONE_LIGHT, { at: [0, h + 0.02, length / 2] }),
  );
  parts.push(painted(new BoxGeometry(w + 0.02, 0.03, length), STONE_DARK, { at: [0, h * 0.45, length / 2] }));
}

/** A stone wall with a coping and merlons every other meter. */
function stoneWall(parts: BufferGeometry[], length: number, h: number, seed: number, crenels: boolean): void {
  footing(parts, length, h, 0.7, seed);
  for (let y = 0.4; y < h; y += 0.4)
    parts.push(painted(new BoxGeometry(0.72, 0.025, length), STONE_DARK, { at: [0, y, length / 2] }));
  if (!crenels) return;
  const n = Math.max(1, Math.round(length / 0.9));
  for (let i = 0; i < n; i++)
    parts.push(
      painted(new BoxGeometry(0.66, 0.4, 0.45), STONE, {
        at: [0, h + 0.25, (i + 0.5) * (length / n)],
        jitter: 0.04,
      }),
    );
}

/** The stake-palisade family: pointed logs; a walkway; on stone; then stone with merlons. */
function logPalisades(length: number, seed: number, tier: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  if (length < 0.01) return finish([painted(new BoxGeometry(0.01, 0.01, 0.01), TIMBER, { at: [0, 0, 0] })]);
  if (tier === 2) logRow(parts, length, 1.9, 0, seed);
  if (tier === 3) {
    logRow(parts, length, 2.4, 0, seed, 0.13);
    walkway(parts, length, 1.5);
  }
  if (tier === 4) {
    footing(parts, length, 0.9, 0.6, seed);
    logRow(parts, length, 1.7, 0.9, seed, 0.13);
    walkway(parts, length, 1.6);
  }
  if (tier === 5) stoneWall(parts, length, 2.6, seed, true);
  return finish(parts);
}

/**
 * Squared timber, with a real wall-walk from III on (user: "make the
 * evolution from 3 to 5 a good walkable place for people"). The outside
 * is +x, the walk is behind on -x. II a plank-and-post wall; III a wide
 * plank walk on posts and knee braces, a breastwork with loopholes, an
 * inner handrail, a roof over the walk and a ladder up every few panels;
 * IV a stone base the walk sits on, a timber breastwork and hoarding,
 * stone steps up from inside; V a stone wall with a flagged walk between
 * a crenellated parapet and a low inner wall, steps up from inside.
 */
function timberWalls(length: number, seed: number, tier: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  if (length < 0.01) return finish([painted(new BoxGeometry(0.01, 0.01, 0.01), TIMBER, { at: [0, 0, 0] })]);
  const box = (
    w: number,
    h: number,
    d: number,
    c: number,
    x: number,
    y: number,
    z: number,
    rot?: [number, number, number],
  ): void => {
    parts.push(painted(new BoxGeometry(w, h, d), c, rot ? { at: [x, y, z], rot } : { at: [x, y, z] }));
  };
  // Every fourth panel carries the way up.
  const stairs = seed % 4 === 0;
  const planks = (h: number, y0: number): void => {
    parts.push(
      painted(new BoxGeometry(0.14, h, length), 0x9a6e44, {
        at: [0, y0 + h / 2, length / 2],
        jitter: 0.03,
        seed,
      }),
    );
    // Plank seams on both faces.
    for (let z = 0.22; z < length - 0.05; z += 0.22)
      for (const x of [0.075, -0.075]) box(0.01, h - 0.05, 0.025, 0x5c3b22, x, y0 + h / 2, z);
    for (let z = 0; z <= length + 0.01; z += 1.0)
      box(0.2, h + 0.15, 0.2, TIMBER_DARK, 0, y0 + (h + 0.15) / 2, Math.min(z, length));
    for (const y of [y0 + 0.3, y0 + h - 0.25]) box(0.18, 0.08, length, TIMBER_DARK, 0.02, y, length / 2);
  };
  /** A plank walk `w` wide behind the wall at height `deck`: boards across, joists, posts and braces. */
  const walk = (deck: number, w: number, from: number): void => {
    for (let z = 0.06; z < length; z += 0.2)
      box(w, 0.05, 0.18, (Math.round(z * 5) + seed) % 2 ? 0xa8763f : 0x96683a, from - w / 2, deck, z + 0.03);
    box(0.08, 0.12, length, TIMBER_DARK, from - w + 0.04, deck - 0.08, length / 2);
    box(0.08, 0.12, length, TIMBER_DARK, from - 0.04, deck - 0.08, length / 2);
    const z = Math.min(0.12, length / 2);
    box(0.1, deck, 0.1, TIMBER_DARK, from - w + 0.05, deck / 2, z);
    // A knee brace from the post to the walk's edge beam.
    box(0.06, 0.7, 0.06, TIMBER, from - w + 0.3, deck - 0.35, z, [0, 0, 0.7]);
  };
  const handrail = (deck: number, x: number): void => {
    box(0.06, 0.06, length, TIMBER, x, deck + 0.85, length / 2);
    box(0.05, 0.05, length, TIMBER, x, deck + 0.45, length / 2);
    box(0.07, 0.9, 0.07, TIMBER_DARK, x, deck + 0.45, Math.min(0.12, length / 2));
  };
  /**
   * Shooting openings (user: "leave openings for range fighters to shoot
   * from the wall"): an arrow slit cut right through, splayed wider on the
   * inside, every meter between the posts.
   */
  const slits = (y: number, h: number, thick = 0.16): void => {
    for (let z = 0.5; z < length; z += 1.0) {
      box(thick + 0.02, h, 0.07, 0x1c130c, 0, y, z);
      box(0.03, h + 0.08, 0.16, 0x5c3b22, -thick / 2 - 0.01, y, z);
      box(0.03, 0.05, 0.1, TIMBER_DARK, thick / 2 + 0.01, y - h / 2, z);
    }
  };
  /**
   * An open breastwork: plank merlons with a gap (an embrasure) every
   * meter, from `y0` up `h`, each merlon with a slit of its own.
   */
  const merlons = (y0: number, h: number): void => {
    const n = Math.max(1, Math.round(length));
    const bay = length / n;
    for (let i = 0; i < n; i++) {
      const z0 = i * bay;
      const w = bay * 0.56;
      parts.push(
        painted(new BoxGeometry(0.14, h, w), 0x9a6e44, {
          at: [0, y0 + h / 2, z0 + w / 2],
          jitter: 0.03,
          seed: seed + i,
        }),
      );
      box(0.16, 0.06, w + 0.02, TIMBER_DARK, 0, y0 + h + 0.03, z0 + w / 2);
      box(0.16, h * 0.5, 0.05, 0x1c130c, 0, y0 + h * 0.5, z0 + w / 2);
      // The embrasure's sill, worn by elbows.
      box(0.2, 0.05, bay - w, 0x6b4a2f, 0, y0 + 0.025, z0 + w + (bay - w) / 2);
    }
  };
  if (tier === 2) {
    planks(2.0, 0);
    slits(1.35, 0.5);
    // A firing step inside: a plank bench to stand on at the slits.
    box(0.34, 0.06, length, 0xa8763f, -0.3, 0.42, length / 2);
    for (let z = 0.25; z < length; z += 1.0) box(0.06, 0.42, 0.06, TIMBER_DARK, -0.42, 0.21, z);
  }
  if (tier === 3) {
    const deck = 1.6;
    planks(deck + 0.7, 0);
    merlons(deck + 0.7, 0.62);
    walk(deck, 0.95, -0.08);
    handrail(deck, -1.0);
    // A roof over the walk, on posts at the handrail.
    box(0.07, 1.0, 0.07, TIMBER_DARK, -1.0, deck + 0.9, Math.min(0.12, length / 2));
    parts.push(
      painted(new BoxGeometry(1.25, 0.06, length), SHINGLE, {
        at: [-0.5, 2.75, length / 2],
        rot: [0, 0, 0.22],
      }),
    );
    if (stairs) {
      // A ladder up to the walk, leaning on its edge.
      for (const dz of [0.2, 0.62]) box(0.06, 1.85, 0.06, TIMBER, -1.3, 0.85, dz, [0, 0, -0.22]);
      for (let y = 0.25; y < 1.6; y += 0.3) box(0.05, 0.04, 0.48, TIMBER_DARK, -1.38 + y * 0.22, y, 0.41);
    }
  }
  if (tier === 4) {
    // The stone base is as wide as the walk: people walk on top of it.
    const deck = 1.5;
    footing(parts, length, deck, 1.0, seed);
    for (let z = 0.25, row = 0; z < length; z += 0.5, row++)
      box(1.02, 0.4, 0.02, STONE_DARK, -0.0, 0.25 + (row % 3) * 0.45, z);
    for (let z = 0.06; z < length; z += 0.2) box(0.8, 0.04, 0.18, 0xa8763f, -0.12, deck + 0.05, z + 0.03);
    planks(0.68, deck);
    merlons(deck + 0.68, 0.6);
    // A roof over the walk on posts, high enough to shoot under; brackets out over the wall head.
    for (let z = 0.25; z < length; z += 1.0)
      box(0.06, 0.5, 0.06, TIMBER_DARK, 0.15, deck + 1.6, z, [0, 0, 0.6]);
    parts.push(
      painted(new BoxGeometry(1.4, 0.06, length), SHINGLE, {
        at: [-0.15, deck + 1.95, length / 2],
        rot: [0, 0, -0.18],
      }),
    );
    box(0.07, 1.95, 0.07, TIMBER_DARK, -0.55, deck + 0.97, Math.min(0.12, length / 2));
    if (stairs)
      for (let i = 0; i < 6; i++)
        box(0.5, 0.25 * (i + 1), 0.2, STONE, -0.78, 0.125 * (i + 1), 0.1 + i * 0.16);
  }
  if (tier === 5) {
    const h = 2.6;
    stoneWall(parts, length, h, seed, false);
    // Coursed block joints on both faces.
    for (let y = 0, row = 0; y < h - 0.1; y += 0.4, row++)
      for (let z = (row % 2) * 0.3 + 0.15; z < length; z += 0.6)
        for (const x of [0.36, -0.36]) box(0.02, 0.36, 0.025, STONE_DARK, x, y + 0.2, z);
    // The walk: flags on top, corbels widening it inside, a crenellated parapet outside, a low wall inside.
    for (let z = 0.1; z < length; z += 0.4) box(0.62, 0.05, 0.37, STONE_LIGHT, -0.12, h + 0.03, z + 0.1);
    for (let z = 0.25; z < length; z += 0.5) box(0.2, 0.2, 0.18, STONE_DARK, -0.42, h - 0.12, z);
    box(0.2, 0.25, length, STONE, 0.27, h + 0.15, length / 2);
    const n = Math.max(1, Math.round(length / 0.5));
    for (let i = 0; i < n; i += 2) {
      const z = (i + 0.5) * (length / n);
      box(0.2, 0.5, length / n, STONE, 0.27, h + 0.5, z);
      // An arrow slit through each merlon.
      box(0.22, 0.34, 0.05, 0x1c1a18, 0.27, h + 0.5, z);
    }
    box(0.14, 0.45, length, STONE, -0.43, h + 0.22, length / 2);
    if (stairs)
      for (let i = 0; i < 9; i++)
        box(0.55, (h / 9) * (i + 1), 0.11, STONE, -0.68, ((h / 9) * (i + 1)) / 2, 0.06 + i * 0.105);
  }
  return finish(parts);
}

/** Earth and wattle: a woven wattle fence on a bank; a wattle wall with a walk; a stone-revetted bank; a stone wall with round merlons. */
function bankAndWattle(length: number, seed: number, tier: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  if (length < 0.01) return finish([painted(new BoxGeometry(0.01, 0.01, 0.01), TIMBER, { at: [0, 0, 0] })]);
  const bank = (h: number, color: number): void => {
    parts.push(
      painted(new BoxGeometry(1.2, h, length), color, { at: [0, h / 2, length / 2], jitter: 0.08, seed }),
    );
  };
  const wattle = (h: number, y0: number): void => {
    for (let z = 0; z <= length + 0.01; z += 0.5)
      parts.push(
        painted(new CylinderGeometry(0.04, 0.05, h, 5), TIMBER_DARK, {
          at: [0, y0 + h / 2, Math.min(z, length)],
        }),
      );
    for (let y = y0 + 0.12; y < y0 + h; y += 0.16)
      parts.push(
        painted(new BoxGeometry(0.1, 0.1, length), Math.round(y * 10) % 2 ? 0xa8834e : 0x8f6a3e, {
          at: [0, y, length / 2],
        }),
      );
  };
  if (tier === 2) {
    bank(0.5, 0x6b5235);
    wattle(1.5, 0.5);
  }
  if (tier === 3) {
    bank(0.7, 0x6b5235);
    wattle(1.9, 0.7);
    walkway(parts, length, 1.6);
  }
  if (tier === 4) {
    bank(0.9, 0x6b5235);
    parts.push(
      painted(new BoxGeometry(0.3, 0.9, length), STONE, { at: [0.5, 0.45, length / 2], jitter: 0.05 }),
    );
    wattle(1.6, 0.9);
  }
  if (tier === 5) {
    stoneWall(parts, length, 2.6, seed, false);
    const n = Math.max(1, Math.round(length / 0.9));
    for (let i = 0; i < n; i++)
      parts.push(
        painted(new CylinderGeometry(0.25, 0.28, 0.45, 8), STONE, {
          at: [0, 2.85, (i + 0.5) * (length / n)],
        }),
      );
  }
  return finish(parts);
}

export const WALL_STYLES: readonly WallStyle[] = [
  {
    id: 'log-palisades',
    name: 'Log Palisades',
    description:
      'II pointed logs, III taller logs with a plank wall-walk behind, IV logs on a stone footing, V a stone wall with merlons.',
    round: 1,
    panel: () => 1.0,
    build: logPalisades,
  },
  {
    id: 'timber-walls',
    name: 'Timber Walls',
    description:
      'Openings to shoot from at every tier. II a plank-and-post wall with arrow slits and a firing step inside. III a wide plank wall-walk behind an open breastwork (an embrasure every meter, slits in the merlons), with a handrail, a roof and ladders up. IV people walk on a wide stone base behind a timber breastwork with embrasures, under a roof, stone steps up. V a flagged walk on a stone wall between a crenellated parapet with arrow slits and a low inner wall, steps up from inside.',
    round: 1,
    panel: () => 1.0,
    build: timberWalls,
  },
  {
    id: 'bank-and-wattle',
    name: 'Bank & Wattle',
    description:
      'II woven wattle on an earth bank, III a taller wattle wall with a walk, IV a stone-faced bank, V a stone wall with round merlons.',
    round: 1,
    panel: () => 1.0,
    build: bankAndWattle,
  },
];

// ---------------------------------------------------------------- gates

export interface GateVariant extends VariantMeta {
  /** `setLevel` on gates that grow with their level (matching the wall tiers). */
  build(teamColor: number): { root: Group; setLevel?(level: number, upgrading: boolean): void };
}

/** Two posts or towers either side of the opening (x = ±1.1), the doors in between. */
function gateDoors(k: Kit, team: number, h: number): void {
  for (const s of [-1, 1]) {
    k.box(0.85, h, 0.1, 0x7a5232, s * 0.48, h / 2, 0.05);
    for (const y of [0.4, h - 0.4]) k.box(0.85, 0.08, 0.14, IRON, s * 0.48, y, 0.08);
  }
  k.box(0.3, 0.3, 0.05, team, 0, h * 0.6, 0.12);
}

/**
 * The post gate in five levels, matching the timber walls (user: "needs
 * evolution levels too, same as the wall"): I two pointed posts and a
 * lintel; II squared posts as tall as the plank wall, a gabled board over
 * the doors; III a covered walk over the gate at the wall-walk's height,
 * ladders up the posts; IV stone piers with a timber gallery (hoarding)
 * across the top; V a stone gatehouse with crenellations, an arms panel
 * and a portcullis showing above the doors.
 */
function postGate(team: number): { root: Group; setLevel(level: number, upgrading: boolean): void } {
  const d = new Dressing();
  const plankTex = (k: Kit, w: number, h: number, x: number, y: number, z: number): void => {
    k.box(w, h, 0.1, 0x9a6e44, x, y, z);
    for (let t = -w / 2 + 0.2; t < w / 2 - 0.05; t += 0.2) k.box(0.02, h - 0.04, 0.12, 0x5c3b22, x + t, y, z);
  };
  // I: two pointed posts with bark bands, a lintel.
  const one = new Kit();
  for (const s of [-1, 1]) {
    one.cyl(0.16, 2.8, LOGS[0], s * 1.05, 1.4, 0);
    one.cone(0.16, 0.3, LOGS[0], s * 1.05, 2.95, 0, 6);
    for (const y of [0.6, 1.4, 2.2])
      one.add(new CylinderGeometry(0.17, 0.17, 0.04, 7), 0x3e2a1a, [s * 1.05, y, 0]);
  }
  one.box(2.5, 0.2, 0.25, TIMBER_DARK, 0, 2.55, 0);
  one.box(1.4, 0.3, 0.06, team, 0, 2.25, 0.14);
  gateDoors(one, team, 1.9);
  d.only(1, one);
  // II: squared posts, a gabled board over the doors.
  const two = new Kit();
  for (const s of [-1, 1]) {
    two.box(0.32, 3.0, 0.32, TIMBER_DARK, s * 1.08, 1.5, 0);
    two.box(0.4, 0.1, 0.4, TIMBER, s * 1.08, 3.05, 0);
    two.box(0.08, 0.7, 0.08, TIMBER, s * 0.82, 2.2, 0.0, [0, 0, s * 0.7]);
  }
  two.box(2.6, 0.22, 0.3, TIMBER_DARK, 0, 2.5, 0);
  plankTex(two, 1.9, 0.5, 0, 2.86, 0.02);
  two.gable(0.7, 2.6, 3.1, 0.35, SHINGLE, 0, 0, 'x');
  two.box(0.5, 0.5, 0.06, team, 0, 2.86, 0.1);
  gateDoors(two, team, 2.1);
  d.only(2, two);
  // III: a covered walk over the gate, ladders up the posts.
  const three = new Kit();
  for (const s of [-1, 1]) {
    for (const dz of [-0.45, 0.4]) three.box(0.26, 3.6, 0.26, TIMBER_DARK, s * 1.08, 1.8, dz);
    for (let y = 0.3; y < 2.4; y += 0.3) three.box(0.04, 0.04, 0.6, TIMBER, s * 1.25, y, -0.02);
  }
  let board = 0;
  for (let x = -1.2; x < 1.25; x += 0.2)
    three.box(0.18, 0.05, 1.0, board++ % 2 ? 0xa8763f : 0x96683a, x, 2.45, -0.02);
  three.box(2.6, 0.16, 0.16, TIMBER_DARK, 0, 2.35, 0.4);
  three.box(2.6, 0.16, 0.16, TIMBER_DARK, 0, 2.35, -0.45);
  plankTex(three, 2.6, 0.9, 0, 2.95, 0.5);
  for (const x of [-0.6, 0, 0.6]) three.box(0.14, 0.2, 0.06, 0x2a1d12, x, 3.05, 0.56);
  three.box(2.6, 0.06, 0.06, TIMBER, 0, 3.3, -0.5);
  three.gable(1.4, 2.9, 3.6, 0.6, SHINGLE, 0, -0.02, 'x');
  banner(three, team, 0, 2.3, 0.56, 0.5, 0.7);
  gateDoors(three, team, 2.1);
  d.only(3, three);
  // IV: stone piers, a timber gallery across the top.
  const four = new Kit();
  for (const s of [-1, 1]) {
    four.box(0.6, 2.4, 1.0, STONE, s * 1.15, 1.2, 0);
    for (let y = 0.4; y < 2.4; y += 0.4) four.box(0.62, 0.03, 1.02, STONE_DARK, s * 1.15, y, 0);
    four.box(0.66, 0.08, 1.06, STONE_LIGHT, s * 1.15, 2.42, 0);
  }
  four.box(2.9, 0.2, 1.1, TIMBER_DARK, 0, 2.5, 0);
  plankTex(four, 2.9, 0.9, 0, 3.05, 0.55);
  plankTex(four, 2.9, 0.9, 0, 3.05, -0.55);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) four.box(0.08, 0.6, 0.08, TIMBER, x, 2.3, 0.6, [0.6, 0, 0]);
  four.gable(1.5, 3.1, 3.5, 0.7, SHINGLE, 0, 0, 'x');
  four.box(0.5, 0.6, 0.05, team, 0, 3.0, 0.62);
  four.box(0.12, 0.12, 0.12, GLOW, 0.8, 3.1, 0.62);
  gateDoors(four, team, 2.2);
  d.only(4, four);
  // V: a stone gatehouse.
  const five = new Kit();
  for (const s of [-1, 1]) {
    five.box(0.7, 3.4, 1.2, STONE, s * 1.2, 1.7, 0);
    for (let y = 0, row = 0; y < 3.3; y += 0.4, row++) {
      five.box(0.72, 0.03, 1.22, STONE_DARK, s * 1.2, y + 0.4, 0);
      five.box(0.03, 0.36, 0.02, STONE_DARK, s * 1.2 + (row % 2 ? 0.15 : -0.15), y + 0.2, 0.61);
    }
    five.box(0.06, 0.35, 0.04, GLOW, s * 1.2, 2.3, 0.62);
  }
  five.box(1.8, 0.8, 1.2, STONE, 0, 3.0, 0);
  five.box(1.8, 0.1, 1.24, STONE_LIGHT, 0, 2.6, 0);
  for (let i = 0; i < 5; i++)
    for (const z of [-0.5, 0.5]) five.box(0.36, 0.45, 0.2, STONE, -1.4 + i * 0.7, 3.6, z);
  five.box(3.1, 0.12, 1.24, STONE_LIGHT, 0, 3.4, 0);
  // The arms panel, and the portcullis's teeth showing above the doors.
  five.box(0.6, 0.6, 0.06, STONE_LIGHT, 0, 3.0, 0.62);
  five.box(0.42, 0.46, 0.05, team, 0, 3.0, 0.66);
  five.cone(0.06, 0.25, GOLD, 0, 3.95, 0, 6);
  for (let x = -0.75; x <= 0.76; x += 0.25) five.box(0.05, 0.3, 0.05, IRON, x, 2.45, 0.3);
  five.box(1.7, 0.05, 0.05, IRON, 0, 2.55, 0.3);
  gateDoors(five, team, 2.2);
  d.only(5, five);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -1.5, 1.5, -0.6, 0.6, 3.2));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

function gatehouse(team: number): { root: Group } {
  const k = new Kit();
  for (const s of [-1, 1]) {
    for (const dz of [-0.35, 0.35]) k.cyl(0.12, 3.0, LOGS[1], s * 1.05, 1.5, dz);
    k.box(0.4, 0.1, 0.9, TIMBER, s * 1.05, 1.2, 0);
  }
  k.box(2.6, 0.12, 1.0, TIMBER, 0, 2.6, 0);
  for (const s of [-1, 1]) k.box(2.6, 0.5, 0.06, 0xa8763f, 0, 2.9, s * 0.48);
  k.box(2.6, 0.1, 0.08, team, 0, 3.1, 0.5);
  k.gable(1.4, 2.9, 3.2, 0.7, SHINGLE, 0, 0, 'x');
  k.box(0.12, 0.12, 0.12, GLOW, 0.6, 2.95, 0.52);
  gateDoors(k, team, 2.1);
  return { root: k.mesh() as Group };
}

function stoneArch(team: number): { root: Group } {
  const k = new Kit();
  for (const s of [-1, 1]) {
    k.box(0.5, 3.0, 0.85, STONE, s * 1.05, 1.5, 0);
    for (let y = 0.5; y < 3; y += 0.5) k.box(0.52, 0.03, 0.87, STONE_DARK, s * 1.05, y, 0);
  }
  k.box(2.6, 0.6, 0.85, STONE, 0, 2.7, 0);
  for (let i = 0; i < 4; i++) k.box(0.4, 0.35, 0.8, STONE_LIGHT, -0.9 + i * 0.6, 3.2, 0);
  k.box(0.6, 0.4, 0.05, team, 0, 2.7, 0.45);
  k.cone(0.06, 0.25, GOLD, 0, 3.55, 0, 6);
  gateDoors(k, team, 2.2);
  return { root: k.mesh() as Group };
}

export const GATE_VARIANTS: readonly GateVariant[] = [
  {
    id: 'post-gate',
    name: 'Post Gate',
    description:
      'Grows with the walls: I two pointed posts and a lintel; II squared posts and a gabled board; III a covered walk over the gate with ladders up; IV stone piers and a timber gallery; V a stone gatehouse with crenellations, an arms panel and a portcullis.',
    round: 1,
    levels: 5,
    build: postGate,
  },
  {
    id: 'gatehouse',
    name: 'Timber Gatehouse',
    description: 'A roofed timber room on posts over the gate, a lit lookout window and a team rail.',
    round: 1,
    build: gatehouse,
  },
  {
    id: 'stone-arch',
    name: 'Stone Gate',
    description: 'Stone piers and a crenellated lintel with a team shield (for the stone walls later).',
    round: 1,
    build: stoneArch,
  },
];

// ---------------------------------------------------------------- watchtowers

export interface WatchtowerVariant extends VariantMeta {
  build(teamColor: number): {
    root: Group;
    setLevel(level: number, upgrading: boolean): void;
    /** Lights the signal fire while the watch sees the enemy (options without one leave it out). */
    setSignal?(on: boolean): void;
    /** Shows `n` watchmen (the tower's real crew), where the look has them. */
    setCrew?(n: number): void;
  };
}

/** A lookout deck at height `y` with a rail, a team band and a roof. */
function deck(k: Kit, team: number, y: number, half: number, roof: number, stone: boolean): void {
  k.box(half * 2 + 0.3, 0.12, half * 2 + 0.3, stone ? STONE_LIGHT : TIMBER, 0, y, 0);
  for (const s of [-1, 1]) {
    k.box(half * 2 + 0.3, 0.6, 0.07, stone ? STONE : TIMBER, 0, y + 0.36, s * (half + 0.12));
    k.box(0.07, 0.6, half * 2 + 0.3, stone ? STONE : TIMBER, s * (half + 0.12), y + 0.36, 0);
  }
  k.box(half * 2 + 0.34, 0.1, 0.09, team, 0, y + 0.62, half + 0.14);
  if (roof > 0) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) k.box(0.07, 0.9, 0.07, TIMBER_DARK, sx * half, y + 0.95, sz * half);
    k.cone(half * 1.6, roof, stone ? SLATE : SHINGLE, 0, y + 1.4 + roof / 2, 0);
  }
}

/** Puts a tower together from per-level kits (I…V) with scaffolding between them. */
function levels(team: number, make: (k: Kit, level: number) => void, heights: readonly number[]) {
  const d = new Dressing();
  for (let level = 1; level <= 5; level++) {
    const k = new Kit();
    make(k, level);
    d.only(level, k);
    if (level > 1) d.building(level, scaffold(new Kit(), -0.82, 0.82, -0.82, 0.78, heights[level - 1] ?? 4));
  }
  void team;
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

const TOWER_DECKS = [3, 3.6, 4.2, 4.8, 5.5];

/** A ladder from the ground up to `top`, leaning a little, its foot at (x, z) and rails along x. */
function ladder(k: Kit, x: number, z: number, top: number, lean = 0.1): void {
  const len = top / Math.cos(lean);
  const dz = Math.sin(lean) * len;
  for (const s of [-1, 1]) k.box(0.06, len, 0.06, TIMBER, x + s * 0.2, top / 2, z - dz / 2, [-lean, 0, 0]);
  for (let y = 0.3; y < top - 0.1; y += 0.3) k.box(0.4, 0.04, 0.05, TIMBER_DARK, x, y, z - (y / top) * dz);
}

/**
 * A detailed lookout deck: plank boards, a rail of posts and balusters
 * with a gap at the front where the ladder comes up, a team band, roof
 * posts and a shingled pyramid roof with courses.
 */
function logDeck(k: Kit, team: number, y: number, half: number, roof: number): void {
  const w = half * 2 + 0.3;
  k.box(w + 0.1, 0.1, w + 0.1, TIMBER_DARK, 0, y - 0.1, 0);
  for (let i = 0; i < 7; i++)
    k.box(w / 7 - 0.02, 0.06, w, i % 2 ? TIMBER : 0x9a6e44, -w / 2 + (i + 0.5) * (w / 7), y - 0.02, 0);
  const edge = half + 0.12;
  for (const s of [-1, 1]) {
    // Back and sides: a top rail, a mid rail and balusters.
    k.box(w, 0.07, 0.08, TIMBER_DARK, 0, y + 0.6, -edge);
    k.box(0.08, 0.07, w, TIMBER_DARK, s * edge, y + 0.6, 0);
    k.box(0.06, 0.05, w, TIMBER, s * edge, y + 0.3, 0);
    k.box(w, 0.05, 0.06, TIMBER, 0, y + 0.3, -edge);
    // Front: rails either side of the ladder's gap.
    k.box(w / 2 - 0.3, 0.07, 0.08, TIMBER_DARK, s * (w / 4 + 0.15), y + 0.6, edge);
    k.box(w / 2 - 0.3, 0.05, 0.06, TIMBER, s * (w / 4 + 0.15), y + 0.3, edge);
    k.box(w / 2 - 0.3, 0.1, 0.09, team, s * (w / 4 + 0.15), y + 0.48, edge + 0.01);
  }
  for (let t = -w / 2; t <= w / 2 + 0.01; t += w / 6)
    for (const s of [-1, 1]) {
      k.box(0.05, 0.6, 0.05, TIMBER, t, y + 0.3, -edge);
      k.box(0.05, 0.6, 0.05, TIMBER, s * edge, y + 0.3, t);
      if (Math.abs(t) > 0.3) k.box(0.05, 0.6, 0.05, TIMBER, t, y + 0.3, edge);
    }
  if (roof <= 0) return;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.cyl(0.05, 1.3, TIMBER_DARK, sx * edge, y + 0.65, sz * edge, undefined, 6);
  k.cone(half * 1.7, roof, SHINGLE, 0, y + 1.3 + roof / 2, 0);
  // Shingle courses: stepped rings down the roof.
  for (const t of [0.25, 0.5, 0.75])
    k.cone(half * 1.7 * (1 - t) + 0.04, 0.05, 0x3a2d22, 0, y + 1.3 + roof * t, 0);
  k.cyl(0.03, 0.5, TIMBER_DARK, 0, y + 1.3 + roof + 0.2, 0, undefined, 5);
  k.box(0.3, 0.18, 0.02, team, 0.16, y + 1.3 + roof + 0.35, 0);
}

/** A log leg with bark bands and rope lashings, from y0 to y1 at (x, z). */
function barkLeg(k: Kit, r: number, y0: number, y1: number, x: number, z: number, c: number): void {
  k.cyl(r, y1 - y0, c, x, (y0 + y1) / 2, z);
  for (let y = y0 + 0.5; y < y1 - 0.2; y += 0.7)
    k.add(new CylinderGeometry(r * 1.08, r * 1.08, 0.05, 7), 0x3e2a1a, [x, y, z]);
}

/**
 * Four log legs with X braces and rope lashings, a ladder up the front
 * through a gap in the rail, a planked deck that rises each level (roof
 * from II); IV on stone footings; V a coursed stone tower with a door.
 */
/** One level of the logTower look into `k` (shared with the round-7 combined towers). */
export function logTowerLevel(k: Kit, team: number, level: number): void {
  const y = TOWER_DECKS[level - 1] ?? 3;
  const stone = level >= 5;
  const leg = 0.62;
  if (stone) {
    // Coursed blocks, offset each course, a plinth, a door and slits.
    k.box(1.6, 0.3, 1.6, STONE_DARK, 0, 0.15, 0);
    for (let q = 0, row = 0; q < y - 0.05; q += 0.36, row++) {
      k.box(1.5, 0.34, 1.5, row % 2 ? STONE : STONE_LIGHT, 0, q + 0.17 + 0.3, 0);
      for (let i = 0; i < 3; i++)
        for (const s of [-1, 1]) {
          const o = -0.5 + i * 0.5 + (row % 2 ? 0.25 : 0);
          k.box(0.02, 0.32, 0.03, STONE_DARK, o, q + 0.47, s * 0.76);
          k.box(0.03, 0.32, 0.02, STONE_DARK, s * 0.76, q + 0.47, o);
        }
    }
    k.box(0.5, 0.95, 0.06, 0x3a2616, 0, 0.78, 0.77);
    k.box(0.6, 0.08, 0.08, STONE_LIGHT, 0, 1.28, 0.78);
    for (let i = 0; i < 3; i++) k.box(0.48, 0.03, 0.07, IRON, 0, 0.45 + i * 0.25, 0.79);
    for (const sy of [0.45, 0.7]) k.box(0.08, 0.4, 0.04, GLOW, 0, y * sy + 0.6, 0.77);
    k.box(0.08, 0.4, 0.04, GLOW, 0.77, y * 0.55, 0);
  } else {
    const foot = level >= 4 ? 0.8 : 0;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        if (foot) {
          k.box(0.42, foot, 0.42, STONE, sx * leg, foot / 2, sz * leg);
          k.box(0.46, 0.06, 0.46, STONE_LIGHT, sx * leg, foot, sz * leg);
        } else k.stone(0.16, sx * leg, 0.05, sz * leg, STONE_DARK);
        barkLeg(k, 0.1 + level * 0.01, foot, y, sx * leg, sz * leg, LOGS[(sx + sz + 2) % 3] ?? TIMBER);
      }
    // X braces on the sides and back, one bay per level, lashed at the crossings.
    const bays = Math.max(1, level);
    const bay = (y - foot - 0.4) / bays;
    for (let b = 0; b < bays; b++) {
      const by = foot + 0.2 + b * bay + bay / 2;
      const ang = Math.atan2(bay, leg * 2);
      const len = Math.hypot(bay, leg * 2);
      for (const s of [-1, 1]) {
        k.box(0.06, 0.06, len, TIMBER_DARK, s * leg, by, 0, [ang, 0, 0]);
        k.box(0.06, 0.06, len, TIMBER_DARK, s * leg, by, 0, [-ang, 0, 0]);
        k.box(len, 0.06, 0.06, TIMBER_DARK, 0, by, -leg, [0, 0, ang]);
        k.box(len, 0.06, 0.06, TIMBER_DARK, 0, by, -leg, [0, 0, -ang]);
        k.box(0.1, 0.1, 0.1, 0xc9b48a, s * leg, by, 0);
        k.box(0.1, 0.1, 0.1, 0xc9b48a, 0, by, -leg);
      }
      // A level tie beam round the legs at the top of each bay.
      k.box(leg * 2 + 0.1, 0.07, 0.07, TIMBER, 0, foot + 0.2 + (b + 1) * bay, leg);
    }
    ladder(k, 0, leg + 0.3, y, 0.1);
  }
  if (stone) deck(k, team, y, 0.75, 1.5, true);
  else logDeck(k, team, y, 0.75, level >= 2 ? 0.9 + level * 0.1 : 0);
}

function logTower(team: number) {
  return levels(team, (k, level) => logTowerLevel(k, team, level), TOWER_DECKS);
}

/** A boarded tower: plank walls up to a lookout room; IV a stone ground floor; V all stone, crenellated. */
/** One level of the boardedTower look into `k` (shared with the round-7 combined towers). */
export function boardedTowerLevel(k: Kit, team: number, level: number): void {
  const y = TOWER_DECKS[level - 1] ?? 3;
  const stoneBase = level >= 4 ? (level >= 5 ? y : 1.6) : 0;
  if (stoneBase > 0) {
    k.box(1.4, stoneBase, 1.4, STONE, 0, stoneBase / 2, 0);
    for (let q = 0.45; q < stoneBase; q += 0.45) k.box(1.43, 0.03, 1.43, STONE_DARK, 0, q, 0);
  }
  if (stoneBase < y) {
    k.box(1.3, y - stoneBase, 1.3, 0x9a6e44, 0, stoneBase + (y - stoneBase) / 2, 0);
    for (let x = -0.6; x <= 0.61; x += 0.2)
      k.box(0.03, y - stoneBase, 1.32, TIMBER_DARK, x, stoneBase + (y - stoneBase) / 2, 0);
  }
  k.box(0.08, 0.35, 0.04, GLOW, 0, y - 0.6, 0.67);
  if (level >= 5) {
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        k.box(0.25, 0.4, 0.2, STONE, -0.55 + i * 0.37, y + 0.25, s * 0.68);
        k.box(0.2, 0.4, 0.25, STONE, s * 0.68, y + 0.25, -0.55 + i * 0.37);
      }
    k.box(1.5, 0.1, 1.5, STONE_LIGHT, 0, y, 0);
  } else deck(k, team, y, 0.7, 1.0 + level * 0.12, false);
  k.box(0.6, 0.4, 0.04, team, 0, y - 1.1, 0.67);
}

function boardedTower(team: number) {
  return levels(team, (k, level) => boardedTowerLevel(k, team, level), TOWER_DECKS);
}

/** A round tower: a palisade drum that grows, a cone roof; IV a stone drum below; V all stone with a gallery. */
/** One level of the roundTower look into `k` (shared with the round-7 combined towers). */
export function roundTowerLevel(k: Kit, team: number, level: number): void {
  const y = TOWER_DECKS[level - 1] ?? 3;
  const stone = level >= 4 ? (level >= 5 ? y : 1.8) : 0;
  if (stone > 0) k.add(new CylinderGeometry(0.75, 0.82, stone, 12), STONE, [0, stone / 2, 0]);
  if (stone < y) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      k.cyl(
        0.11,
        y - stone,
        LOGS[i % 3] ?? TIMBER,
        Math.cos(t) * 0.68,
        stone + (y - stone) / 2,
        Math.sin(t) * 0.68,
        undefined,
        6,
      );
    }
  }
  k.add(new CylinderGeometry(0.95, 0.95, 0.1, 14), level >= 5 ? STONE_LIGHT : TIMBER, [0, y, 0]);
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    k.box(0.06, 0.6, 0.06, TIMBER_DARK, Math.cos(t) * 0.9, y + 0.3, Math.sin(t) * 0.9);
  }
  k.add(new CylinderGeometry(0.92, 0.92, 0.1, 14), team, [0, y + 0.55, 0]);
  k.add(new CylinderGeometry(0, 1.1, 1.0 + level * 0.15, 14), level >= 5 ? SLATE : SHINGLE, [
    0,
    y + 1.3 + level * 0.07,
    0,
  ]);
  k.box(0.08, 0.35, 0.04, GLOW, 0, y - 0.7, 0.76);
}

function roundTower(team: number) {
  return levels(team, (k, level) => roundTowerLevel(k, team, level), TOWER_DECKS);
}

export const WATCHTOWER_VARIANTS: readonly WatchtowerVariant[] = [
  {
    id: 'log-tower',
    name: 'Log Tower',
    description:
      'Four bark-banded log legs with lashed X braces, a ladder up the front through a gap in the railed plank deck, which rises each level (a shingled roof from II); IV on stone footings; V a coursed stone tower with a door.',
    round: 1,
    levels: 5,
    build: logTower,
  },
  {
    id: 'boarded-tower',
    name: 'Boarded Tower',
    description:
      'A plank-walled tower with a lit slit and a lookout under a shingle roof; IV a stone ground floor; V stone with merlons.',
    round: 1,
    levels: 5,
    build: boardedTower,
  },
  {
    id: 'round-tower',
    name: 'Round Tower',
    description:
      'A drum of upright logs with a railed gallery, a team band and a cone roof; IV a stone drum below; V all stone, a slate cone.',
    round: 1,
    levels: 5,
    build: roundTower,
  },
  {
    id: 'ready-tower',
    name: 'Ready-made Tower',
    description:
      'A finished watchtower model (KayKit, free CC0) in our palette, wood shingle roof (slate from IV), the banner from II and a stone footing at IV. A try of building on finished models.',
    round: 2,
    levels: 5,
    build: readyTower,
  },
  {
    id: 'lookout-tower',
    name: 'Lookout Tower',
    description:
      'The Timber Yard recipe for the watchtower (no room for a yard, so the life is on top): I a pole lookout with a ladder and a watchman slowly turning to scan the land; II boarded, under a roof; III the ready-made tower; IV a taller tower on a stone footing; V under slate. A team pennant swings at the top at every level.',
    round: 3,
    levels: 5,
    build: lookoutTower,
  },
  {
    id: 'log-to-round-stone',
    name: 'Log to Round Stone',
    description:
      'Your Log Tower’s levels I, II and IV (the bare lookout, the roofed deck, on stone footings at III), then the round tower in stone: a stone drum under a log top (IV), all stone with its gallery and slate cone (V). 1.3x bigger than before, so it stands tall over people, a sentry on the deck at every level.',
    round: 3,
    levels: 5,
    build: logToRoundStone,
  },
  {
    id: 'twin-lookouts',
    name: 'Twin Lookouts',
    description:
      'One tower that becomes two: the Log Tower (I–III, 1.3x bigger), then a pair of log towers joined by a railed bridge between their decks (IV), both round and stone at V; a sentry on every deck.',
    round: 3,
    levels: 5,
    build: twinLookouts,
  },
  {
    id: 'stone-watch',
    name: 'Stone Watch',
    description:
      'The Log Tower at I and II, then a boarded tower on a stone base (III–IV), all stone and crenellated at V; 1.3x bigger, a sentry on top.',
    round: 3,
    levels: 5,
    build: stoneWatch,
  },
  {
    id: 'wardens-tower',
    name: "Warden's Tower",
    description:
      'Log to Round Stone done again by hand, every level taller and wider (deck 2.8 → 5.8 m), always a way in you can see and its crew in plain view (1 at I–II, 2 at III–IV, 3 at V, as the tower holds): I a log lookout on four legs with a ladder; II a boarded room with a door at the foot, the deck under a thatched roof; III a timber-framed tower on a stone plinth, steps to the door, an overhanging deck on brackets; IV stone below and timber above, an outside stair to a raised door, a hoarding under slate with a bell; V all stone, an arched door with banners, a crenellated top, a stair turret. A signal-fire basket at every level (on the roof at III–IV), lit while the watch sees the enemy.',
    round: 4,
    levels: 5,
    build: wardensTower,
  },
  {
    id: 'wardens-fire-arm',
    name: "Warden's Tower: Fire Arm",
    description:
      'Warden’s Tower with the signal fire moved off the top (your note): an iron cresset at the end of an iron arm reaching out from the parapet on the left side, a strut under it, clear of the roof so the fire and smoke show; the watch can light it from the deck.',
    round: 9,
    levels: 5,
    build: (team) => wardensTower(team, 'arm'),
  },
  {
    id: 'wardens-fire-pole',
    name: "Warden's Tower: Beacon Pole",
    description:
      'Warden’s Tower with its own beacon pole a step from the foot on the left: a squared post on a stone foot with raking struts, iron rungs to climb it and a rope down to a cleat, the cresset on top level with the roof.',
    round: 9,
    levels: 5,
    build: (team) => wardensTower(team, 'pole'),
  },
  {
    id: 'wardens-fire-mast',
    name: "Warden's Tower: Fire Mast",
    description:
      'Warden’s Tower with a log mast strapped up its left wall by iron bands, rising past the roof with the cresset on top: one tall line beside the tower that reads from far off.',
    round: 9,
    levels: 5,
    build: (team) => wardensTower(team, 'mast'),
  },
];

// ---------------------------------------------------------------- round 3 towers: bigger, combined
// (user: "I do like number 1 but also the circle one, maybe do number 1's levels 1, 2, 4, then new
// combined stone ones, nice and better; make sure they are all big for a human and do get bigger;
// maybe could have more than one"). The plot is now 2.6 x 2.6 m; towers stand 1.3x as big.

type TowerLook = 'log' | 'round' | 'boarded';

interface TowerPart {
  look: TowerLook;
  level: number;
  x: number;
  z: number;
  scale: number;
}

const TOWER_SCALE = 1.3;

function towerPart(team: number, part: TowerPart): Object3D {
  const k = new Kit();
  if (part.look === 'log') logTowerLevel(k, team, part.level);
  else if (part.look === 'round') roundTowerLevel(k, team, part.level);
  else boardedTowerLevel(k, team, part.level);
  const g = new Group();
  g.add(k.mesh());
  g.scale.setScalar(part.scale);
  g.position.set(part.x, 0, part.z);
  // A sentry on the deck (a real person), looking out.
  const deckY = (TOWER_DECKS[part.level - 1] ?? 3) * part.scale;
  const sentry = yardPerson({
    job: 'idle',
    look: 'soldier',
    x: part.x,
    z: part.z + 0.1,
    yaw: 0,
    seed: part.level + Math.round(part.x * 7),
    team,
  });
  sentry.position.y = deckY + 0.05;
  const out = new Group();
  out.add(g, sentry);
  return out;
}

/** A plank bridge between two tower decks along x, at height y. */
function bridge(team: number, x0: number, x1: number, y: number): Object3D {
  const k = new Kit();
  k.box(x1 - x0, 0.1, 0.55, TIMBER, (x0 + x1) / 2, y, 0);
  for (const s of [-1, 1]) {
    k.box(x1 - x0, 0.06, 0.06, TIMBER_DARK, (x0 + x1) / 2, y + 0.55, s * 0.27);
    for (let x = x0; x <= x1 + 0.01; x += 0.25) k.box(0.05, 0.55, 0.05, TIMBER, x, y + 0.28, s * 0.27);
  }
  k.box(x1 - x0, 0.1, 0.07, team, (x0 + x1) / 2, y + 0.45, 0.28);
  return k.mesh();
}

function towerSet(
  team: number,
  perLevel: (level: number) => { parts: TowerPart[]; bridge?: [number, number, number] },
) {
  const d = new Dressing();
  for (let level = 1; level <= 5; level++) {
    const g = new Group();
    const spec = perLevel(level);
    for (const p of spec.parts) g.add(towerPart(team, p));
    if (spec.bridge) g.add(bridge(team, ...spec.bridge));
    d.only(level, g);
    if (level > 1)
      d.building(
        level,
        scaffold(new Kit(), -1.2, 1.2, -1.2, 1.2, (TOWER_DECKS[level - 1] ?? 4) * TOWER_SCALE * 0.9),
      );
  }
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Log, then round stone: the Log Tower's levels I, II and IV, then the round tower in stone (IV, V). */
function logToRoundStone(team: number) {
  return towerSet(team, (level) => {
    const s = TOWER_SCALE;
    if (level === 1) return { parts: [{ look: 'log', level: 1, x: 0, z: 0, scale: s }] };
    if (level === 2) return { parts: [{ look: 'log', level: 2, x: 0, z: 0, scale: s }] };
    if (level === 3) return { parts: [{ look: 'log', level: 4, x: 0, z: 0, scale: s }] };
    return { parts: [{ look: 'round', level, x: 0, z: 0, scale: s }] };
  });
}

/** Twin Lookouts: one log tower that becomes two joined by a bridge (IV), both round stone at V. */
function twinLookouts(team: number) {
  return towerSet(team, (level) => {
    // Each level stands taller than the last: one tower growing (I–III), then two.
    if (level <= 3) return { parts: [{ look: 'log', level, x: 0, z: 0, scale: 1.05 }] };
    const look: TowerLook = level >= 5 ? 'round' : 'log';
    const sc = level >= 5 ? 0.92 : 1.0;
    const x = level >= 5 ? 0.6 : 0.55;
    const y = (TOWER_DECKS[level - 1] ?? 4) * sc;
    return {
      parts: [
        { look, level, x: -x, z: 0, scale: sc },
        { look, level, x, z: 0, scale: sc },
      ],
      bridge: [-x + 0.3, x - 0.3, y],
    };
  });
}

/** Stone Watch: the Log Tower's levels I and II, then a boarded tower on a stone base, all stone at V. */
function stoneWatch(team: number) {
  return towerSet(team, (level) => {
    const s = TOWER_SCALE;
    if (level <= 2) return { parts: [{ look: 'log', level, x: 0, z: 0, scale: s }] };
    return { parts: [{ look: 'boarded', level: level === 3 ? 4 : level, x: 0, z: 0, scale: s }] };
  });
}
