/**
 * Foundation options: the ground right under and around every building, so
 * buildings sit on a prepared yard instead of straight on the grass. Each
 * option builds a flat piece for a footprint's bounding box, grown by a
 * margin; drawn just above the terrain (sites are placed on level ground).
 */
import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  type Object3D,
  Shape,
  ShapeGeometry,
} from 'three';
import { hash2Unit } from '../../sim/core/noise';
import { part, shade } from '../models/modelKit';
import { Kit } from './levelKit';
import type { VariantMeta } from './types';

/** The area to cover (m, relative to the building's position). */
export interface FoundationBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FoundationStyle extends VariantMeta {
  /** How far past the footprint the yard reaches (m). */
  readonly margin: number;
  /** The yard for a building at `level` (styles without levels look the same at every level). */
  build(box: FoundationBox, seed: number, level?: number): Group;
}

const LIFT = 0.015;

/** A rounded rectangle with a slightly wavy edge, as a flat shape at ground level. */
function patch(
  box: FoundationBox,
  grow: number,
  color: number,
  seed: number,
  y = LIFT,
  wobble = 0.12,
): Group {
  const g = new Group();
  const minX = box.minX - grow;
  const maxX = box.maxX + grow;
  const minZ = box.minZ - grow;
  const maxZ = box.maxZ + grow;
  const r = Math.min(0.9, (maxX - minX) / 4, (maxZ - minZ) / 4);
  const shape = new Shape();
  const pts: [number, number][] = [];
  const corner = (cx: number, cz: number, a0: number): void => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  corner(maxX - r, maxZ - r, 0);
  corner(minX + r, maxZ - r, Math.PI / 2);
  corner(minX + r, minZ + r, Math.PI);
  corner(maxX - r, minZ + r, (3 * Math.PI) / 2);
  // A little irregularity on the outline.
  pts.forEach(([x, z], i) => {
    const k = 1 + (hash2Unit(seed, i, 61) - 0.5) * wobble;
    const px = x * k;
    const pz = z * k;
    if (i === 0) shape.moveTo(px, pz);
    else shape.lineTo(px, pz);
  });
  shape.closePath();
  // ShapeGeometry lies in x/y facing +z: turned to lie flat, facing up.
  const geo = new ShapeGeometry(shape).rotateX(-Math.PI / 2);
  part(geo, color, 0, y, 0, g, { castShadow: false });
  return g;
}

/** Scatters small things over the box (seeded). */
function scatter(
  box: FoundationBox,
  grow: number,
  count: number,
  seed: number,
  fn: (x: number, z: number, i: number) => void,
): void {
  for (let i = 0; i < count; i++) {
    const x = box.minX - grow + (box.maxX - box.minX + 2 * grow) * hash2Unit(seed, i, 71);
    const z = box.minZ - grow + (box.maxZ - box.minZ + 2 * grow) * hash2Unit(seed, i, 73);
    fn(x, z, i);
  }
}

const PEBBLE = new DodecahedronGeometry(0.05, 0);
const STONE = 0x9d978c;

/**
 * Packed earth that improves with the building (five levels, wood first):
 * earth as built, a plank walkway round the walls at II, a wider deck with
 * a boardwalk at III, flagstones with a stone kerb at IV, and at V the
 * flagstones laid closer with a dressed kerb and a paved path.
 */
function packedEarth(box: FoundationBox, seed: number, level = 1): Group {
  const g = patch(box, 0.7, 0x7a6244, seed, LIFT, 0.18);
  g.add(patch(box, 0.35, 0x6c5639, seed + 1, LIFT + 0.004, 0.1));
  scatter(box, 0.6, level === 1 ? 26 : 12, seed, (x, z, i) =>
    part(PEBBLE, i % 3 ? 0x8a7a64 : 0x6a5a44, x, 0.02, z, g, { scale: [1, 0.5, 1], castShadow: false }),
  );
  if (level === 2 || level === 3) g.add(flat(plankWalk(box, seed, level === 3)));
  if (level >= 4) g.add(flat(flagWalk(box, seed, level >= 5)));
  return g;
}

/** Ground pieces never cast shadows (they'd only darken the yard). */
function flat(o: Object3D): Object3D {
  o.castShadow = false;
  return o;
}

/** A band (inner..outer m out from the box) cut into pieces along its four sides. */
function band(
  box: FoundationBox,
  inner: number,
  outer: number,
  step: number,
  fn: (x: number, z: number, along: 'x' | 'z', len: number, i: number) => void,
): void {
  const mid = (inner + outer) / 2;
  const minX = box.minX - mid;
  const maxX = box.maxX + mid;
  const minZ = box.minZ - mid;
  const maxZ = box.maxZ + mid;
  let i = 0;
  for (let x = minX - (outer - inner) / 2; x < maxX + (outer - inner) / 2 - 0.01; x += step) {
    fn(x + step / 2, minZ, 'x', step, i++);
    fn(x + step / 2, maxZ, 'x', step, i++);
  }
  for (let z = minZ + (outer - inner) / 2; z < maxZ - (outer - inner) / 2 - 0.01; z += step) {
    fn(minX, z + step / 2, 'z', step, i++);
    fn(maxX, z + step / 2, 'z', step, i++);
  }
}

/** Boards laid round the walls with an edge beam, and a short boardwalk out of the door (`wide`: III). */
function plankWalk(box: FoundationBox, seed: number, wide = false): Object3D {
  const k = new Kit();
  const width = wide ? 0.75 : 0.55;
  band(box, 0.05, 0.05 + width, 0.24, (x, z, along, len, i) => {
    const c = shade(0xa8763f, 0.78 + hash2Unit(seed, i, 91) * 0.3);
    if (along === 'x') k.box(len - 0.03, 0.05, width, c, x, 0.04, z);
    else k.box(width, 0.05, len - 0.03, c, x, 0.04, z);
  });
  const o = 0.05 + width + 0.04;
  const w = box.maxX - box.minX + 2 * o;
  const d = box.maxZ - box.minZ + 2 * o;
  const cx = (box.minX + box.maxX) / 2;
  const cz = (box.minZ + box.maxZ) / 2;
  for (const z of [box.minZ - o, box.maxZ + o]) k.box(w, 0.08, 0.08, 0x5c3b22, cx, 0.05, z);
  for (const x of [box.minX - o, box.maxX + o]) k.box(0.08, 0.08, d, 0x5c3b22, x, 0.05, cz);
  for (let j = 0; j < (wide ? 6 : 4); j++)
    k.box(
      wide ? 1.4 : 1.1,
      0.05,
      0.26,
      shade(0xa8763f, 0.9 + j * 0.04),
      0,
      0.04,
      box.maxZ + o + 0.15 + j * 0.28,
    );
  return k.mesh();
}

/**
 * A band of irregular flagstones, a kerb of stones, a flagged path out of
 * the door. Laid close (user: "the stones are too spaced out"): thin joints,
 * kerb stones touching. `fine` (level V): a dressed kerb of squared blocks
 * and a longer path.
 */
function flagWalk(box: FoundationBox, seed: number, fine = false): Object3D {
  const k = new Kit();
  const width = 0.7;
  band(box, 0.05, 0.05 + width, 0.42, (x, z, along, len, i) => {
    const c = shade(0xb3ab9d, 0.8 + hash2Unit(seed, i, 93) * 0.3);
    const a = 0.95 + hash2Unit(seed, i, 95) * 0.04;
    if (along === 'x') k.box(len * a, 0.06, width * 0.98, c, x, 0.04, z);
    else k.box(width * 0.98, 0.06, len * a, c, x, 0.04, z);
  });
  const o = 0.05 + width + 0.06;
  band(box, o - 0.06, o + 0.06, fine ? 0.24 : 0.19, (x, z, along, len, i) => {
    const c = shade(STONE, 0.75 + hash2Unit(seed, i, 97) * 0.35);
    if (!fine) k.stone(0.11, x, 0.04, z, c);
    else if (along === 'x') k.box(len * 0.97, 0.12, 0.16, c, x, 0.05, z);
    else k.box(0.16, 0.12, len * 0.97, c, x, 0.05, z);
  });
  for (let j = 0; j < (fine ? 5 : 3); j++) {
    for (const s of [-1, 1])
      k.box(
        0.6,
        0.06,
        0.4,
        shade(0xb3ab9d, 0.85 + ((j * 3 + s) % 4) * 0.05),
        s * 0.31,
        0.04,
        box.maxZ + o + 0.24 + j * 0.42,
      );
  }
  return k.mesh();
}

function gravelApron(box: FoundationBox, seed: number): Group {
  const g = patch(box, 0.75, 0xa39c8e, seed, LIFT, 0.08);
  scatter(box, 0.7, 70, seed, (x, z, i) =>
    part(PEBBLE, i % 4 === 0 ? 0x7d786f : i % 2 ? 0xc0baae : 0xb0a99c, x, 0.02, z, g, {
      scale: [0.8, 0.45, 0.8],
      rotation: [0, i, 0],
      castShadow: false,
    }),
  );
  // A kerb of larger stones round the edge.
  const grow = 0.75;
  const edge: [number, number][] = [];
  const w = box.maxX - box.minX + 2 * grow;
  const d = box.maxZ - box.minZ + 2 * grow;
  for (let t = 0; t < 1; t += 0.32 / w) {
    edge.push([box.minX - grow + w * t, box.minZ - grow], [box.minX - grow + w * t, box.maxZ + grow]);
  }
  for (let t = 0; t < 1; t += 0.32 / d) {
    edge.push([box.minX - grow, box.minZ - grow + d * t], [box.maxX + grow, box.minZ - grow + d * t]);
  }
  edge.forEach(([x, z], i) =>
    part(new DodecahedronGeometry(0.11, 0), shade(STONE, 0.8 + hash2Unit(seed, i, 75) * 0.3), x, 0.04, z, g, {
      scale: [1.2, 0.55, 1],
      rotation: [0, i * 1.7, 0],
      castShadow: false,
    }),
  );
  return g;
}

function stoneFlags(box: FoundationBox, seed: number): Group {
  const g = patch(box, 0.65, 0x6f6658, seed, LIFT, 0.06);
  const grow = 0.6;
  const size = 0.55;
  let i = 0;
  for (let x = box.minX - grow; x < box.maxX + grow - 0.1; x += size) {
    for (let z = box.minZ - grow; z < box.maxZ + grow - 0.1; z += size) {
      const w = size * (0.82 + hash2Unit(seed, i, 77) * 0.12);
      const d = size * (0.82 + hash2Unit(seed, i, 79) * 0.12);
      part(
        new BoxGeometry(w, 0.05, d),
        shade(0xb3ab9d, 0.82 + hash2Unit(seed, i, 81) * 0.3),
        x + size / 2,
        0.03,
        z + size / 2,
        g,
        {
          rotation: [0, (hash2Unit(seed, i, 83) - 0.5) * 0.12, 0],
          castShadow: false,
        },
      );
      i++;
    }
  }
  return g;
}

function timberDeck(box: FoundationBox, seed: number): Group {
  const g = patch(box, 0.75, 0x6c5639, seed, LIFT, 0.12);
  const grow = 0.55;
  const minX = box.minX - grow;
  const maxX = box.maxX + grow;
  const minZ = box.minZ - grow;
  const maxZ = box.maxZ + grow;
  const plank = 0.3;
  let i = 0;
  for (let x = minX; x < maxX - 0.05; x += plank) {
    part(
      new BoxGeometry(plank - 0.03, 0.06, maxZ - minZ),
      shade(0xa8763f, 0.8 + hash2Unit(seed, i++, 85) * 0.3),
      x + plank / 2,
      0.05,
      (minZ + maxZ) / 2,
      g,
      {
        castShadow: false,
      },
    );
  }
  // Edge beams and corner posts.
  for (const z of [minZ, maxZ])
    part(new BoxGeometry(maxX - minX + 0.12, 0.1, 0.12), 0x5c3b22, (minX + maxX) / 2, 0.05, z, g, {
      castShadow: false,
    });
  for (const x of [minX, maxX])
    for (const z of [minZ, maxZ])
      part(new CylinderGeometry(0.08, 0.08, 0.2, 6), 0x4f3622, x, 0.08, z, g, { castShadow: false });
  return g;
}

function cobbleRing(box: FoundationBox, seed: number): Group {
  const g = patch(box, 0.45, 0x7a6244, seed, LIFT, 0.08);
  // Two rows of cobbles round the yard.
  const grow = 0.65;
  for (const [row, extra] of [
    [0, 0],
    [1, 0.22],
  ] as const) {
    const minX = box.minX - grow - extra;
    const maxX = box.maxX + grow + extra;
    const minZ = box.minZ - grow - extra;
    const maxZ = box.maxZ + grow + extra;
    const w = maxX - minX;
    const d = maxZ - minZ;
    const pts: [number, number][] = [];
    for (let t = 0; t < 1; t += 0.2 / w) pts.push([minX + w * t, minZ], [minX + w * t, maxZ]);
    for (let t = 0; t < 1; t += 0.2 / d) pts.push([minX, minZ + d * t], [maxX, minZ + d * t]);
    pts.forEach(([x, z], i) =>
      part(
        new CylinderGeometry(0.1, 0.11, 0.07, 6),
        shade(STONE, 0.75 + hash2Unit(seed + row, i, 87) * 0.4),
        x,
        0.035,
        z,
        g,
        {
          rotation: [0, i, 0],
          castShadow: false,
        },
      ),
    );
  }
  return g;
}

export const FOUNDATION_STYLES: readonly FoundationStyle[] = [
  {
    id: 'packed-earth',
    name: 'Packed Earth',
    description:
      'A yard of trodden, packed earth with a darker core and scattered pebbles. It improves with the building: a plank walkway at II, a wider deck at III, close-laid flagstones and a stone kerb at IV, a dressed kerb and a paved path at V.',
    round: 1,
    levels: 5,
    margin: 0.7,
    build: packedEarth,
  },
  {
    id: 'gravel-apron',
    name: 'Gravel Apron',
    description: 'Pale gravel spread round the building, edged with a kerb of larger stones.',
    round: 1,
    margin: 0.75,
    build: gravelApron,
  },
  {
    id: 'stone-flags',
    name: 'Stone Flags',
    description: 'Flat flagstones laid in rows with earth between them. Solid and tidy.',
    round: 1,
    margin: 0.6,
    build: stoneFlags,
  },
  {
    id: 'timber-deck',
    name: 'Timber Deck',
    description: 'The building stands on a low plank deck with edge beams and corner posts.',
    round: 1,
    margin: 0.55,
    build: timberDeck,
  },
  {
    id: 'cobble-ring',
    name: 'Cobble Ring',
    description: 'Packed earth inside a double ring of cobbles that marks out the yard.',
    round: 1,
    margin: 0.85,
    build: cobbleRing,
  },
];
