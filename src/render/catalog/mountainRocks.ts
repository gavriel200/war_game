/**
 * Mountain Rock (user, 2026-12-27: "a huge stone thing grown into mountains that has a lot more
 * stone in it, but it's mined slower"; answers: 5,000 stone, half speed, up to 8 miners, 2–4 on a
 * map, on high ground). Options for the Design Lab: each reads at a glance as a whole hill of stone,
 * far bigger than a stone deposit (about 6–7 m across, 4–6 m high), and shows how much is left: the
 * quarry cuts into it in four stages (whole, a first bench, deep benches with a hoist, a stub), cut
 * blocks and chips piling up at its foot as it goes. Quarried from the front (+z).
 */
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  type Object3D,
  Vector3,
} from 'three';
import { PAINTED_FLAT } from '../models/geometryKit';
import { createRng, rngFloat, rngRange, type Rng } from '../../sim/core/rng';
import { displace } from '../models/geometryKit';
import { Kit, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';
import type { VariantMeta } from './types';

/** The ground's height under a model, in its own frame: (x, z) → y, relative to its root. */
export type GroundAt = (x: number, z: number) => number;

export interface MountainRockModel {
  root: Object3D;
  /** What is left of it (1 whole … 0 gone): the quarry shows that far along. */
  setAmount(left: number): void;
  /**
   * For a look cut into the mountain itself (Mountain Face): the stone's top and the bare ground
   * under it, in its own frame, and the mountain's rock colours. Called once placed; without it
   * the ground is taken as flat.
   */
  fit?(ground: FaceGround): void;
}

/** What a look cut into the mountain needs to know of it. */
export interface FaceGround {
  /** The top of the visible stone (or the ground where there is none). */
  readonly top: GroundAt;
  /** The ground itself (the smooth height field). */
  readonly bare: GroundAt;
  /** The mountain's rock colours, so the cut's untouched stone matches the rest. */
  readonly rock: number;
  readonly rockDark: number;
}

/**
 * Where a Mountain Face is cut into the mountain, in its own frame (its front, downhill, toward
 * +z): the mountain's carved rock leaves this open and the face draws the stone there.
 */
export const FACE_CUT = { halfW: 3.2, back: -5.4, front: 2.0 } as const;

export interface MountainRockVariant extends VariantMeta {
  build(seed: number): MountainRockModel;
  /** Cut into the mountain: the terrain and its carved rock leave FACE_CUT open for it. */
  cutsMountain?: boolean;
  /** How many looks it goes through as it is mined (4 unless said). */
  stages?: number;
}

/** Lab note on Granite Hill (2026-12-27): "show it depleting more and more over time". */
const GRANITE_HILL_STAGES = 8;

/** Fresh-cut stone: paler than weathered faces, so the quarry reads. */
const CUT = 0xd2cdc0;
const CUT_EDGE = 0xb9b3a5;
const ROPE = 0xc9b48a;
const GRASS = 0x7cb84a;
const GRASS_DARK = 0x5e9e3e;

/** A craggy lump: a displaced icosahedron `r` round, stretched by (sx, sy, sz). */
function crag(
  k: Kit,
  rng: Rng,
  r: number,
  color: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
): void {
  const g = new IcosahedronGeometry(r, 1);
  g.scale(sx, sy, sz);
  displace(g, r * 0.16, Math.floor(rngFloat(rng) * 9999));
  k.add(g, color, [x, y, z], [0, rngFloat(rng) * 6, 0], 0.08);
}

/** A flat quarry bench cut into the rock: a pale top and face, darker tool marks along its edge. */
function bench(k: Kit, x: number, y: number, z: number, w: number, d: number, h: number): void {
  k.box(w, h, d, CUT, x, y - h / 2, z);
  k.box(w + 0.02, 0.05, 0.05, CUT_EDGE, x, y - 0.03, z + d / 2);
  for (let i = 0; i < Math.floor(w / 0.5); i++)
    k.box(0.04, h * 0.7, 0.02, CUT_EDGE, x - w / 2 + 0.25 + i * 0.5, y - h * 0.45, z + d / 2 + 0.005);
}

/**
 * A step cut into the granite (lab note, 2026-12-31: white boxes looked out of place): a face of
 * the mountain's own stone, only a little paler where fresh, a dusty top, tool marks, and rough
 * rock at both ends so it reads as cut out of the hill, not set against it.
 */
function cutStep(k: Kit, rng: Rng, x: number, y: number, z: number, w: number, d: number, h: number): void {
  k.box(w, h + 1.5, d, 0xbdb7aa, x, y - (h + 1.5) / 2, z);
  k.box(w - 0.08, 0.03, d - 0.06, 0xaca698, x, y + 0.01, z);
  k.box(w + 0.01, 0.04, 0.04, CUT_EDGE, x, y - 0.02, z + d / 2);
  for (let i = 0; i < Math.floor(w / 0.5); i++)
    k.box(0.03, h * 0.6, 0.02, 0xa9a396, x - w / 2 + 0.25 + i * 0.5, y - h * 0.5, z + d / 2 + 0.005);
  for (const sx of [-1, 1])
    crag(
      k,
      rng,
      0.6 + h * 0.4,
      GRANITE[(sx + 3) % 3] ?? GRANITE[0],
      x + sx * (w / 2 + 0.2),
      y - h * 0.4,
      z,
      1,
      1.1,
      0.9,
    );
}

/** Cut blocks stacked at the foot, `n` of them. */
function blocks(k: Kit, rng: Rng, x: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    k.box(
      0.62,
      0.4,
      0.45,
      i % 2 ? CUT : CUT_EDGE,
      x + (col - 1) * 0.66 + row * 0.2,
      0.2 + row * 0.41,
      z + rngRange(rng, -0.05, 0.05),
      [0, rngRange(rng, -0.08, 0.08), 0],
    );
  }
}

/** Chips and scree spread round (x, z). */
function scree(k: Kit, rng: Rng, x: number, z: number, r: number, n: number, color: number): void {
  for (let i = 0; i < n; i++) {
    const a = rngFloat(rng) * Math.PI * 2;
    const d = Math.sqrt(rngFloat(rng)) * r;
    k.add(
      new DodecahedronGeometry(rngRange(rng, 0.08, 0.2), 0),
      i % 3 ? color : CUT,
      [x + Math.sin(a) * d, 0.06, z + Math.cos(a) * d],
      [a, a * 2, 0],
      0.1,
    );
  }
}

/** A ladder from a to b. */
function ladder(k: Kit, a: [number, number, number], b: [number, number, number]): void {
  for (const s of [-0.18, 0.18]) k.beam([a[0] + s, a[1], a[2]], [b[0] + s, b[1], b[2]], 0.05, TIMBER_FRESH);
  const n = Math.max(3, Math.round((b[1] - a[1]) / 0.3));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    k.box(
      0.4,
      0.04,
      0.04,
      TIMBER_FRESH,
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    );
  }
}

/** Sheerlegs over the quarry's mouth, a block hanging on its rope (stages II and III). */
function hoist(k: Kit, x: number, z: number, h: number): void {
  k.beam([x - 0.7, 0, z + 0.5], [x, h, z], 0.1, TIMBER);
  k.beam([x + 0.7, 0, z + 0.5], [x, h, z], 0.1, TIMBER);
  k.beam([x, 0, z - 1.0], [x, h, z], 0.1, TIMBER_DARK);
  k.cyl(0.12, 0.1, TIMBER_DARK, x, h - 0.05, z, [Math.PI / 2, 0, 0], 8);
  k.beam([x, h - 0.1, z + 0.05], [x, h * 0.45, z + 0.05], 0.025, ROPE);
  k.box(0.5, 0.35, 0.4, CUT, x, h * 0.45 - 0.2, z + 0.05);
  // The windlass at its foot.
  for (const s of [-1, 1]) k.box(0.08, 0.6, 0.08, TIMBER_DARK, x + s * 0.35, 0.3, z + 0.9);
  k.cyl(0.1, 0.8, TIMBER, x, 0.5, z + 0.9, [0, 0, Math.PI / 2], 8);
}

/** One mesh per stage, shown by what is left (evenly spaced: four stages switch at ¾, ½, ¼). */
function staged(stages: readonly Kit[], emptyLast = false): MountainRockModel {
  const root = new Group();
  const meshes = stages.map((k) => {
    const m = k.mesh();
    root.add(m);
    return m;
  });
  const setAmount = (left: number): void => {
    const n = meshes.length;
    // `emptyLast`: the last stage is the used-up one, shown only once nothing is left.
    const i =
      emptyLast && left <= 0
        ? n - 1
        : Math.min(n - (emptyLast ? 2 : 1), Math.max(0, Math.floor((1 - left) * (emptyLast ? n - 1 : n))));
    meshes.forEach((m, j) => (m.visible = j === i));
  };
  setAmount(1);
  return { root, setAmount };
}

// ---------------------------------------------------------------- the options

const GRANITE = [0xa8a49a, 0x9a968c, 0xb4b0a6] as const;

/** Granite Crag: a jagged ridge of pale granite shards; benches cut into its front, shards come down. */
function graniteCrag(seed: number): MountainRockModel {
  // Shards: x, z, base radius, height, lean (the tallest at the back, the front ones go first).
  const shards = [
    [-0.3, -1.3, 1.2, 5.6, 0.08],
    [0.9, -1.0, 1.0, 4.6, -0.12],
    [-1.6, -0.8, 0.95, 4.1, 0.15],
    [1.9, -0.3, 0.85, 3.4, -0.2],
    [-0.6, 0.1, 1.0, 3.6, 0.1],
    [0.6, 0.6, 0.9, 2.8, -0.08],
    [-2.3, 0.6, 0.7, 2.3, 0.2],
    [1.6, 1.2, 0.7, 2.0, -0.15],
  ] as const;
  const stage = (s: number): Kit => {
    const rng = createRng(seed * 7 + 1);
    const k = new Kit();
    // The foot: a broad angular slab the shards rise from.
    const foot = new DodecahedronGeometry(3.0, 0);
    foot.scale(1.1, 0.32, 0.95);
    displace(foot, 0.25, seed);
    k.add(foot, 0x9a968c, [0, 0.45, -0.3], [0, 0.4, 0], 0.08);
    shards.forEach(([x, z, r, h, lean], i) => {
      // Front shards (larger z) are quarried first: cut lower each stage, to stumps at the end.
      const front = (z + 1.3) / 2.5;
      const keep = Math.max(0.18, Math.min(1, 1 - s * (0.18 + front * 0.22)));
      const hh = h * keep;
      const g = new CylinderGeometry(r * 0.25 * (keep < 0.95 ? 2.2 : 1), r, hh, 5);
      displace(g, r * 0.12, i * 13 + seed);
      const color = GRANITE[i % 3] ?? GRANITE[0];
      k.add(g, color, [x, hh / 2 + 0.3, z], [lean, rngFloat(rng) * 6, -lean * 0.6], 0.07);
      // A cut shard shows a pale flat top.
      if (keep < 0.95)
        k.add(new CylinderGeometry(r * 0.52, r * 0.55, 0.07, 5), CUT, [x + lean * hh * 0.5, hh + 0.3, z]);
      // Dark cracks down the weathered ones.
      else k.box(0.06, hh * 0.6, 0.06, 0x7a766c, x + r * 0.4, hh * 0.45 + 0.3, z + r * 0.55, [lean, 0, 0.1]);
    });
    // The quarry: benches cut into the front.
    if (s >= 1) bench(k, 0.1, 0.95, 1.75, 2.8, 1.1, 0.8);
    if (s >= 2) bench(k, -0.1, 1.6, 0.9, 2.4, 0.9, 0.7);
    if (s >= 1) ladder(k, [1.6, 0, 2.55], [1.5, 0.95, 2.25]);
    if (s >= 2) hoist(k, -2.1, 2.2, 3.2);
    blocks(k, rng, 2.4, 2.6, [0, 3, 5, 8][s] ?? 0);
    scree(k, rng, 0.5, 2.5, 1.6 + s * 0.4, 12 + s * 8, 0x9a968c);
    return k;
  };
  return staged([stage(0), stage(1), stage(2), stage(3)]);
}

/** Quarry Hill: a round hill, grass on its crown, a bare stone face the quarry bites deeper into. */
function quarryHill(seed: number): MountainRockModel {
  const stage = (s: number): Kit => {
    const rng = createRng(seed * 11 + 3);
    const k = new Kit();
    const h = [4.4, 4.0, 3.4, 2.4][s] ?? 4;
    // The hill: a broad stone dome, its crown grassed over (thinner as the face eats into it).
    crag(k, rng, 3.2, 0x9e9a90, 0, 0, -0.4, 1.05, h / 3.2, 0.95);
    const crown = Math.max(0.4, 1 - s * 0.25);
    crag(k, rng, 2.4, GRASS, -0.3, h * 0.72, -1.0, 1.05, 0.35, crown);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.add(
        new CylinderGeometry(0, 0.35, 0.9, 6),
        GRASS_DARK,
        [Math.sin(a) * 1.6 - 0.3, h * 0.78 + 0.3, Math.cos(a) * 1.2 * crown - 1.3],
        undefined,
        0.1,
      );
    }
    // The face: a horseshoe of benches cut into the front, deeper and lower each stage.
    const cut = [0, 1, 2, 3][s] ?? 0;
    for (let i = 0; i < cut; i++) bench(k, 0, 0.9 + i * 0.9, 2.0 - i * 0.9, 3.0 - i * 0.5, 1.0, 0.9);
    if (s === 0)
      for (let i = 0; i < 4; i++)
        crag(k, rng, 0.7, 0xb4b0a6, -1.2 + i * 0.8, 0.9 + (i % 2) * 0.5, 2.1, 1, 1, 0.5);
    if (s >= 1) ladder(k, [-1.3, 0, 2.6], [-1.2, 0.9, 2.25]);
    if (s >= 2) hoist(k, 2.2, 1.7, 3.0);
    blocks(k, rng, -2.3, 2.5, [0, 3, 6, 8][s] ?? 0);
    scree(k, rng, 0.3, 2.7, 1.4 + s * 0.4, 8 + s * 8, 0x9e9a90);
    return k;
  };
  return staged([stage(0), stage(1), stage(2), stage(3)]);
}

/**
 * Granite Hill (round 2; lab note on Granite Crag, 2026-12-27: "I really like this one but it's too
 * spiky, maybe try to combine 2 and 1; love the levels and the blocks"): Quarry Hill's round stone
 * hill with grass on its shoulders, crowned by Granite Crag's outcrops made blunt (broad, flat-topped
 * blocks of granite, not spikes). Mined as the crag was: the front outcrops are cut down to pale
 * tops, benches step into the face, a ladder, then a hoist, cut blocks pile at the foot.
 */
function graniteHill(seed: number): MountainRockModel {
  // Outcrops on the crown: x, z, radius, height (the tallest at the back).
  const tors = [
    [-0.3, -1.3, 1.15, 2.6],
    [0.95, -0.9, 0.95, 2.1],
    [-1.5, -0.7, 0.9, 1.9],
    [0.2, -0.1, 0.9, 1.6],
    [-0.9, 0.5, 0.75, 1.3],
    [1.6, 0.2, 0.7, 1.2],
  ] as const;
  /** `t`: how far it is quarried, 0 whole … 1 a stump in its pit. */
  const stage = (t: number): Kit => {
    const rng = createRng(seed * 19 + 9);
    const k = new Kit();
    // Used up (user, 2026-12-27): plain ground, a shallow scar and leftover chips; nothing to take.
    if (t >= 1) {
      k.add(new CylinderGeometry(3.2, 3.4, 0.06, 10), 0xa9a596, [0, 0.03, -0.3], undefined, 0.06);
      bench(k, 0, 0.1, 0.6, 2.6, 1.4, 0.1);
      scree(k, rng, 0, 0, 3.0, 26, 0x9e9a90);
      return k;
    }
    // The hill sinks as it is cut away, and narrows at the end.
    const hill = 2.2 - t * 1.65;
    const wide = 1.05 - t * 0.4;
    crag(k, rng, 3.3, 0x9e9a90, 0, 0, -0.4 - t * 0.6, wide, hill / 3.3, 0.95 - t * 0.2);
    // Grass on the back shoulders, eaten by the quarry as it goes.
    if (t < 0.9) {
      crag(k, rng, 2.0 * (1 - t * 0.5), GRASS, -1.4, hill * 0.7, -1.6, 1.1, 0.3, 0.8);
      crag(k, rng, 1.5 * (1 - t * 0.6), GRASS, 1.7, hill * 0.6, -1.4, 1.0, 0.3, 0.8);
    }
    const bushes = Math.round(5 * (1 - t));
    for (let i = 0; i < bushes; i++)
      k.add(
        new CylinderGeometry(0, 0.3, 0.8, 6),
        GRASS_DARK,
        [-2.6 + i * 1.2, hill * 0.62 + 0.3, -2.1 + (i % 2) * 0.4],
        undefined,
        0.1,
      );
    // The outcrops: rounded granite tors sunk into the crown (lab note, 2026-12-31: pillars with
    // pale flat tops looked out of place), the front ones cut down first and gone at the end.
    tors.forEach(([x, z, r, h], i) => {
      const front = (z + 1.3) / 1.9;
      const keep = 1 - t * (1.0 + front * 1.2);
      if (keep < 0.12) return;
      const hh = h * Math.min(1, keep) * 0.75;
      crag(k, rng, r, GRANITE[i % 3] ?? GRANITE[0], x, hill * 0.7 + hh * 0.3, z, 1, hh / r, 1);
    });
    // The face, benches stepping in deeper; they move back and down as the hill sinks.
    const back = t * 1.2;
    const benches = Math.min(4, Math.floor(t * 5.5));
    for (let b = 0; b < benches; b++)
      cutStep(
        k,
        rng,
        0.1 - b * 0.1,
        Math.min(hill * 0.95, 0.9 + b * 0.55) - t * 0.3,
        2.05 - b * 0.85 - back,
        3.0 - b * 0.35,
        1.1,
        0.9 - b * 0.12,
      );
    // At the very end, a stepped pit where the hill stood.
    if (t > 0.8) {
      cutStep(k, rng, 0, 0.35, 1.9, 3.4, 1.4, 0.35);
      cutStep(k, rng, 0, 0.12, 3.1, 3.8, 1.0, 0.12);
    }
    // A low apron of rock and scree down to the yard in front, so the face meets the ground.
    crag(k, rng, 1.8, 0x9e9a90, 0, -0.85, 1.6, 1.5, 0.45, 0.7);
    if (t >= 0.12) ladder(k, [1.7, 0, 2.85], [1.6, Math.min(0.9, hill * 0.5), 2.55]);
    // Chips at the foot of the face. The hoist and the yard of cut blocks are the Quarry's (it
    // always stands right in front), so the rock carries none of its own.
    scree(k, rng, 0.3, 1.5, 0.9 + t * 0.6, 8 + Math.round(t * 12), 0x9e9a90);
    return k;
  };
  return staged(
    Array.from({ length: GRANITE_HILL_STAGES }, (_, i) => stage(i / (GRANITE_HILL_STAGES - 1))),
    true,
  );
}

const BASALT = [0x6f6f74, 0x7a7a80, 0x66666b] as const;

/** Stone Teeth: huge six-sided pillars of dark stone standing together; cut down one by one. */
function stoneTeeth(seed: number): MountainRockModel {
  const pillars = [
    [0, -0.6, 0.85, 5.6],
    [-1.4, -1.0, 0.75, 4.8],
    [1.3, -1.2, 0.8, 5.0],
    [-0.8, 0.6, 0.7, 4.0],
    [0.9, 0.7, 0.7, 4.3],
    [-2.2, 0.2, 0.6, 3.3],
    [2.2, 0.0, 0.62, 3.6],
    [0.1, 1.6, 0.6, 3.0],
  ] as const;
  const stage = (s: number): Kit => {
    const rng = createRng(seed * 13 + 5);
    const k = new Kit();
    k.add(new CylinderGeometry(3.0, 3.3, 0.5, 9), 0x5f5f64, [0, 0.25, -0.2], undefined, 0.08);
    pillars.forEach(([x, z, r, h], i) => {
      // The front ones go first: by stage, the nearest are cut to stumps with pale tops.
      const order = z + 1.2;
      const cut = s >= 3 ? 0.25 : Math.max(0.25, Math.min(1, 1 - (s * 0.42 - (1 - order / 3) * 0.2)));
      const hh = i < 3 && s < 3 ? h * Math.min(1, 1.15 - s * 0.2) : h * cut;
      const g = new CylinderGeometry(r * 0.92, r, hh, 6);
      displace(g, 0.05, i + seed);
      k.add(g, BASALT[i % 3] ?? BASALT[0], [x, hh / 2, z], [0, rngFloat(rng), 0], 0.06);
      // A pale cut top where it has been quarried, a weathered one where not.
      k.add(new CylinderGeometry(r * 0.9, r * 0.92, 0.06, 6), hh < h * 0.95 ? CUT : 0x8a8a90, [
        x,
        hh + 0.02,
        z,
      ]);
    });
    if (s >= 1) ladder(k, [1.8, 0, 1.6], [1.3, 2.2, 0.9]);
    if (s >= 2) hoist(k, -2.3, 1.8, 3.0);
    blocks(k, rng, 2.4, 2.5, [0, 3, 6, 8][s] ?? 0);
    scree(k, rng, 0.3, 2.3, 1.6 + s * 0.3, 10 + s * 6, 0x7a7a80);
    return k;
  };
  return staged([stage(0), stage(1), stage(2), stage(3)]);
}

const BANDS = [0xd8b884, 0xc9a26e, 0xe2c99a, 0xbf9662] as const;

/** Layered Mesa: a flat-topped butte in warm bands of sandstone; the layers come off from the top down. */
function layeredMesa(seed: number): MountainRockModel {
  const stage = (s: number): Kit => {
    const rng = createRng(seed * 17 + 7);
    const k = new Kit();
    const layers = [7, 6, 4, 2][s] ?? 7;
    for (let i = 0; i < layers; i++) {
      const r = 3.0 - i * 0.22;
      const g = new CylinderGeometry(r - 0.1, r, 0.62, 10);
      g.scale(1.1, 1, 0.9);
      displace(g, 0.12, i * 31 + seed);
      k.add(g, BANDS[i % 4] ?? BANDS[0], [0, 0.31 + i * 0.6, -0.3], [0, i * 0.4, 0], 0.06);
    }
    // Scrub on the top.
    const top = layers * 0.6;
    for (let i = 0; i < 4; i++)
      crag(
        k,
        rng,
        0.35,
        GRASS_DARK,
        rngRange(rng, -1, 1),
        top + 0.15,
        rngRange(rng, -1, 0.4) - 0.3,
        1,
        0.6,
        1,
      );
    // The quarry: the top layer half taken off, a stepped cut down the front.
    if (s >= 1) bench(k, 0.6, top - 0.6, 1.2, 2.2, 1.2, 0.6);
    if (s >= 2) bench(k, 0.4, top - 1.2, 1.8, 2.6, 1.0, 0.6);
    if (s >= 1) ladder(k, [-1.6, 0, 2.3], [-1.4, Math.min(2.2, top - 0.6), 1.7]);
    if (s >= 2) hoist(k, 2.3, 1.6, 3.0);
    blocks(k, rng, -2.2, 2.6, [0, 3, 6, 8][s] ?? 0);
    scree(k, rng, 0.4, 2.6, 1.5 + s * 0.4, 8 + s * 8, 0xc9a26e);
    return k;
  };
  return staged([stage(0), stage(1), stage(2), stage(3)]);
}

/** How many looks the Mountain Face goes through as it is mined. */
const FACE_STAGES = 7;

/**
 * Mountain Face (lab note, 2027-01-01: "we already had good-looking mountains; the big stone was
 * supposed to be done into the mountain… I like the side of the mountain with the nice stone
 * texture, not the big pile"): no pile at all. The mountain itself is the stone: over FACE_CUT
 * (which the mountain's own rock leaves open) the face draws the mountain's stone surface in its
 * colours; as it is worked, shelves are cut back into that surface one after another, each a
 * level pale floor with a pale cut wall up to the untouched stone behind and cut cheeks at its
 * ends, all part of one surface, so nothing stands on the mountain or floats. Cut blocks and
 * chips lie at the foot.
 */
function mountainFace(seed: number): MountainRockModel {
  const root = new Group();
  let ground: FaceGround = { top: () => 0, bare: () => 0, rock: 0x8f8a80, rockDark: 0x6f6a62 };
  let left = 1;
  let shown = -1;
  let part: Object3D | null = null;
  const draw = (): void => {
    const stage = left <= 0 ? FACE_STAGES : Math.min(FACE_STAGES - 1, Math.floor((1 - left) * FACE_STAGES));
    if (stage === shown && part) return;
    shown = stage;
    if (part) {
      root.remove(part);
      part.traverse((o) => (o as Mesh).geometry?.dispose());
    }
    const group = new Group();
    group.add(faceSurface(ground, Math.min(5, stage), seed));
    const k = new Kit();
    const rng = createRng(seed * 31 + 5);
    const t = stage / FACE_STAGES;
    if (stage === 0) {
      // Marked for cutting: a chalk line and a row of wedge holes across the foot of the stone.
      for (let i = 0; i < 9; i++) {
        const x = -2 + i * 0.5;
        k.box(0.5, 0.02, 0.04, 0xf2efe6, x, ground.top(x, 0.9) + 0.04, 0.9);
        if (i % 2 === 0) k.box(0.06, 0.06, 0.04, 0x4a463f, x, ground.top(x, 0.7) + 0.06, 0.7);
      }
    }
    // Cut blocks and chips at the foot, on the ground there.
    const blocks = Math.round(Math.min(1, t * 2) * 4);
    for (let i = 0; i < blocks; i++) {
      const x = -1.6 + i * 0.9;
      const z = 2.6 + (i % 2) * 0.3;
      k.box(0.6, 0.4, 0.45, i % 2 ? CUT : CUT_EDGE, x, ground.top(x, z) + 0.2, z, [
        0,
        rngRange(rng, -0.2, 0.2),
        0,
      ]);
    }
    for (let i = 0; i < 8 + stage * 3; i++) {
      const x = rngRange(rng, -2.4, 2.4);
      const z = rngRange(rng, 1.6, 3.2);
      k.add(
        new DodecahedronGeometry(rngRange(rng, 0.06, 0.15), 0),
        i % 3 ? 0x9e9a90 : CUT,
        [x, ground.top(x, z) + 0.04, z],
        [i, i * 2, 0],
        0.1,
      );
    }
    group.add(k.mesh());
    part = group;
    root.add(part);
  };
  draw();
  return {
    root,
    setAmount(l) {
      left = l;
      draw();
    },
    fit(g) {
      ground = g;
      shown = -1;
      draw();
    },
  };
}

const faceColor = new Color();

/**
 * The stone over FACE_CUT (a little past it, under the mountain's own rock at the edge) as one
 * flat-shaded surface on a fine grid: the untouched stone at its height in the mountain's
 * colours, and `shelves` level floors cut back into it from the front, each as wide as it is
 * deep into the hill allows. Where there is no stone (the grassy foot), nothing is drawn.
 */
function faceSurface(g: FaceGround, shelves: number, seed: number): Mesh {
  // Coarse enough to read like the mountain's own big facets, fine enough for the shelves.
  const step = 0.45;
  const grow = 0.6;
  const x0 = -FACE_CUT.halfW - grow;
  const z0 = FACE_CUT.back - grow;
  const nx = Math.ceil((2 * (FACE_CUT.halfW + grow)) / step);
  const nz = Math.ceil((FACE_CUT.front - FACE_CUT.back + 2 * grow) / step);
  // Shelf floors: band i from zf - depth to zf, its floor just under the stone at its front.
  const bands = Array.from({ length: shelves }, (_, i) => {
    const zf = 1.1 - i * 1.15;
    const w = 4.6 - i * 0.5;
    return { zf, zb: zf - 1.15, w, floor: g.top(0, zf) - 0.08 };
  });
  const height = (x: number, z: number): { y: number; cut: boolean; stone: boolean } => {
    const natural = g.top(x, z);
    const stone = natural - g.bare(x, z) > 0.02;
    for (const b of bands)
      if (z <= b.zf && z > b.zb && Math.abs(x) <= b.w / 2 && natural > b.floor + 0.02)
        return { y: b.floor, cut: true, stone };
    return { y: natural, cut: false, stone };
  };
  const grid: { y: number; cut: boolean; stone: boolean }[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) grid.push(height(x0 + i * step, z0 + j * step));
  const pos: number[] = [];
  const col: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const n = new Vector3();
  const tri = (p: [number, number][], v: { y: number; cut: boolean; stone: boolean }[]): void => {
    if (!v.some((q) => q.stone || q.cut)) return;
    const [pa, pb, pc] = p;
    const [va, vb, vc] = v;
    if (!pa || !pb || !pc || !va || !vb || !vc) return;
    a.set(pa[0], va.y, pa[1]);
    b.set(pb[0], vb.y, pb[1]);
    c.set(pc[0], vc.y, pc[1]);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    const cut = va.cut || vb.cut || vc.cut;
    const h = hash2(Math.floor((a.x + b.x + c.x) * 3), Math.floor((a.z + b.z + c.z) * 3), seed);
    if (cut)
      faceColor.setHex(Math.abs(n.y) > 0.8 ? (h > 0.5 ? 0xaca698 : 0xb3ad9f) : h > 0.5 ? CUT : 0xc6c0b3);
    else faceColor.setHex(g.rock).lerp(new Color(g.rockDark), h * 0.5 + (1 - Math.abs(n.y)) * 0.4);
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      col.push(faceColor.r, faceColor.g, faceColor.b);
    }
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const xa = x0 + i * step;
      const za = z0 + j * step;
      const q00 = grid[j * (nx + 1) + i];
      const q10 = grid[j * (nx + 1) + i + 1];
      const q01 = grid[(j + 1) * (nx + 1) + i];
      const q11 = grid[(j + 1) * (nx + 1) + i + 1];
      if (!q00 || !q10 || !q01 || !q11) continue;
      // Counter-clockwise from above.
      tri(
        [
          [xa, za],
          [xa, za + step],
          [xa + step, za],
        ],
        [q00, q01, q10],
      );
      tri(
        [
          [xa + step, za],
          [xa, za + step],
          [xa + step, za + step],
        ],
        [q10, q01, q11],
      );
    }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, PAINTED_FLAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 0–1 from a cell and a seed (visual only). */
function hash2(x: number, z: number, seed: number): number {
  const h = Math.imul(x * 374761393 + z * 668265263 + seed * 1442695041, 1274126177) >>> 0;
  return (h % 1000) / 1000;
}

/**
 * The big stone's size and where its face is, shared with the Quarries built into it (they stand
 * QUARRY.yardDistance in front of its centre, their back to it): the stone's centre is `depth`
 * behind its anchor, its cut face starts `front` m in front of the anchor at its foot and goes
 * back `cut` m by the time it is worked out, one more `riser` high step every `tread` m back.
 */
export const BOULDER = {
  rx: 3.9,
  ry: 2.9,
  rz: 3.0,
  depth: 0.6,
  front: 2.2,
  cut: 2.6,
  riser: 1.1,
  tread: 0.55,
} as const;

/** Where the big stone's cut face is at its foot, along its front (local z), worked `t` (0–1). */
export function boulderFaceZ(t: number): number {
  return BOULDER.front - Math.max(0, Math.min(1, t)) * BOULDER.cut;
}

const BOULDER_STAGES = 6;

/**
 * Embedded Boulder (user, 2027-01-01: "a big stone, not a stone mountain, a big stone into the
 * mountain… right at its base, not crazy clipping, nothing in the air"): one huge rounded granite
 * stone set into the mountain's foot, its front buried a metre and more in the ground, the slope
 * covering its back, rubble round its foot. Mined, its front is cut back in steps (a pale floor
 * and riser every metre up, the higher further back) and it sinks a little; a Quarry built into
 * it puts its scaffolding on those steps.
 */
/** One stone of a big-stone look: its size (× BOULDER's), where it sits, its colours, banding. */
interface StonePart {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly x: number;
  /** Height of its middle over the ground at the face. */
  readonly y: number;
  readonly z: number;
  readonly colors: readonly number[];
  /** Horizontal bands (sandstone), every this many metres. */
  readonly strata?: number;
}

const ROUND: readonly StonePart[] = [{ sx: 1, sy: 1, sz: 1, x: 0, y: 1.3, z: 0, colors: GRANITE }];
const SANDSTONE = [0xc9a678, 0xb8925f, 0xd6b88a] as const;

function embeddedBoulder(seed: number, parts: readonly StonePart[] = ROUND): MountainRockModel {
  const root = new Group();
  let ground: FaceGround = { top: () => 0, bare: () => 0, rock: 0x8f8a80, rockDark: 0x6f6a62 };
  let left = 1;
  let shown = -1;
  let part: Object3D | null = null;
  const draw = (): void => {
    const stage =
      left <= 0 ? BOULDER_STAGES : Math.min(BOULDER_STAGES - 1, Math.floor((1 - left) * BOULDER_STAGES));
    if (stage === shown && part) return;
    shown = stage;
    if (part) {
      root.remove(part);
      part.traverse((o) => (o as Mesh).geometry?.dispose());
    }
    const t = stage / BOULDER_STAGES;
    const g = new Group();
    // Its foot: the ground at its face, buried well below it.
    const foot = ground.bare(0, BOULDER.front);
    if (stage < BOULDER_STAGES) parts.forEach((p, i) => g.add(boulderMesh(seed + i * 17, t, foot, p)));
    // Rubble and scree round its foot, on the ground.
    const rng = createRng(seed * 13 + 1);
    const k = new Kit();
    for (let i = 0; i < 22; i++) {
      const a = rngFloat(rng) * Math.PI * 2;
      const r = rngRange(rng, 3.0, 4.6) * (1 - t * 0.25);
      const x = Math.sin(a) * r;
      const z = -BOULDER.depth + Math.cos(a) * r * 0.85;
      const size = rngRange(rng, 0.25, 0.7);
      const geo = new IcosahedronGeometry(size, 0);
      displace(geo, size * 0.15, seed + i);
      k.add(geo, GRANITE[i % 3] ?? GRANITE[0], [x, ground.bare(x, z) + size * 0.2, z], [a, a * 2, 0], 0.08);
    }
    // Chips in front of the face once it is worked.
    for (let i = 0; i < Math.round(t * 30); i++) {
      const x = rngRange(rng, -2.6, 2.6);
      const z = boulderFaceZ(t) + rngRange(rng, 0.3, 1.6);
      k.add(
        new DodecahedronGeometry(rngRange(rng, 0.05, 0.14), 0),
        i % 3 ? 0x9e9a90 : CUT,
        [x, ground.bare(x, z) + 0.04, z],
        [i, i, 0],
        0.1,
      );
    }
    if (stage >= BOULDER_STAGES) {
      // Worked out: a pale scar in the ground and the last chips.
      for (let i = 0; i < 6; i++)
        k.box(
          1.1,
          0.06,
          0.9,
          CUT_EDGE,
          -1.8 + (i % 3) * 1.2,
          ground.bare(0, -0.5) + 0.03,
          -1 + Math.floor(i / 3) * 1.0,
        );
    }
    g.add(k.mesh());
    part = g;
    root.add(part);
  };
  draw();
  return {
    root,
    setAmount(l) {
      left = l;
      draw();
    },
    fit(f) {
      ground = f;
      shown = -1;
      draw();
    },
  };
}

const stoneTint = new Color();

/**
 * The stone at `t` worked: a displaced ellipsoid of granite, its centre 1.3 m over the ground at its
 * face (so its foot is well buried), its front clamped back to the stepped cut: no part of it in
 * front of the face at any height, each step's floor and riser painted fresh-cut.
 */
function boulderMesh(seed: number, t: number, foot: number, part: StonePart): Mesh {
  // Chunky facets and a rugged outline: a boulder, not a smooth hill (user, 2027-01-01: "there
  // shouldn't be a stone mountain").
  const geo = new IcosahedronGeometry(1, 2);
  const shrink = 1 - t * 0.18;
  geo.scale(BOULDER.rx * part.sx * shrink, BOULDER.ry * part.sy * shrink, BOULDER.rz * part.sz);
  displace(geo, 0.5 * Math.min(part.sx, part.sy), seed * 7 + 3);
  const cy = foot + part.y - t * 0.5;
  geo.translate(part.x, cy, -BOULDER.depth + part.z);
  const pos = geo.getAttribute('position');
  const faceZ = boulderFaceZ(t);
  const cut = new Uint8Array(pos.count);
  if (t > 0)
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const step = Math.max(0, Math.floor((y - foot) / BOULDER.riser));
      const limit = faceZ - step * BOULDER.tread;
      if (pos.getZ(i) > limit) {
        pos.setZ(i, limit);
        cut[i] = 1;
      }
    }
  geo.computeVertexNormals();
  const normal = geo.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  for (let f = 0; f < pos.count; f += 3) {
    const allCut = cut[f] && cut[f + 1] && cut[f + 2];
    const ny = (normal.getY(f) + normal.getY(f + 1) + normal.getY(f + 2)) / 3;
    const h = (((f * 2654435761) >>> 0) % 1000) / 1000;
    if (allCut) stoneTint.setHex(ny > 0.6 ? 0xb7b1a4 : h > 0.5 ? CUT : 0xc9c3b6);
    else
      stoneTint.setHex(GRANITE[Math.floor(h * 3)] ?? GRANITE[0]).multiplyScalar(0.86 + ny * 0.12 + h * 0.06);
    for (let k = 0; k < 3; k++) colors.set([stoneTint.r, stoneTint.g, stoneTint.b], (f + k) * 3);
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const mesh = new Mesh(geo, PAINTED_FLAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export const MOUNTAIN_ROCK_VARIANTS: readonly MountainRockVariant[] = [
  {
    id: 'embedded-boulder',
    name: 'Big Stone in the Mountain',
    description:
      'Your explanation (2027-01-01): not a stone mountain but one big stone set into the mountain at its base: a huge rounded granite boulder, its front buried well into the ground, the slope covering its back, rubble round its foot, nothing in the air. Mined, its front is cut back in steps (a pale floor and riser every metre up, the higher ones further back) and it sinks a little; worked out, a pale scar and chips are left. The Quarry is built into it.',
    round: 5,
    stages: BOULDER_STAGES,
    build: (seed) => embeddedBoulder(seed),
  },
  {
    id: 'split-stone',
    name: 'Split Stone',
    description:
      'Your note: more big stones like it. Two great granite stones side by side with a dark cleft between them, set into the mountain at its base the same way (buried at the foot, rubble round it), cut back in the same steps as it is mined.',
    round: 5,
    stages: BOULDER_STAGES,
    build: (seed) =>
      embeddedBoulder(seed, [
        { sx: 0.62, sy: 1.02, sz: 1, x: -1.55, y: 1.35, z: 0, colors: GRANITE },
        { sx: 0.55, sy: 0.88, sz: 0.95, x: 1.75, y: 1.15, z: -0.2, colors: [0x9a968c, 0xa8a49a, 0x8f8b82] },
      ]),
  },
  {
    id: 'sandstone-slab',
    name: 'Sandstone Slab',
    description:
      'A long, low slab of warm banded sandstone lying into the mountain’s foot, its layers showing; cut back in the same steps, the fresh cut paler than the weathered bands.',
    round: 5,
    stages: BOULDER_STAGES,
    build: (seed) =>
      embeddedBoulder(seed, [
        { sx: 1.15, sy: 0.75, sz: 1.05, x: 0, y: 0.95, z: 0, colors: SANDSTONE, strata: 0.45 },
      ]),
  },
  {
    id: 'granite-tor',
    name: 'Granite Tor',
    description:
      'A big rounded granite stone with a smaller one resting on its top, like a tor on the hills, set into the mountain’s foot; the face is cut back in steps beneath the resting stone.',
    round: 5,
    stages: BOULDER_STAGES,
    build: (seed) =>
      embeddedBoulder(seed, [
        { sx: 1, sy: 0.9, sz: 1, x: 0, y: 1.1, z: 0, colors: GRANITE },
        { sx: 0.45, sy: 0.42, sz: 0.5, x: -0.4, y: 3.6, z: -0.9, colors: [0xa8a49a, 0xb4b0a6, 0x9a968c] },
      ]),
  },
  {
    id: 'mountain-face',
    name: 'Mountain Face',
    description:
      'Round 3 (your note: the stone done into the mountain, with its stone texture, no big pile): no pile at all. The mountain itself is the stone: where the rock is, the mountain leaves a patch open and this look draws the same stone there. Mined, level shelves are cut back into it one after another, pale floors and pale cut walls up to the untouched stone, all one surface with the mountain, so nothing sits on it or floats. Cut blocks and chips lie at the foot, where the Quarry stands.',
    round: 3,
    stages: FACE_STAGES,
    cutsMountain: true,
    build: mountainFace,
  },
  {
    id: 'granite-hill',
    name: 'Granite Hill',
    description:
      'Round 2 (your note on Granite Crag: too spiky, combine it with Quarry Hill; keep the levels and blocks): a round stone hill with grass on its shoulders, crowned by blunt granite outcrops. Mined in eight steps: the front outcrops are cut down and then gone, benches step deeper into the face, the hill sinks and its grass is eaten away, a ladder then a hoist go up, the yard of cut blocks grows and is then carried off; used up, only a shallow scar and leftover chips remain, nothing to take.',
    round: 2,
    stages: GRANITE_HILL_STAGES,
    build: graniteHill,
  },
  {
    id: 'granite-crag',
    name: 'Granite Crag',
    description:
      'A jagged ridge of pale granite shards rising from a broad slab, the tallest at the back. Mined: the front shards are cut down to pale flat tops, benches step into its front, a ladder and then a hoist go up, cut blocks pile at its foot.',
    round: 1,
    build: graniteCrag,
  },
  {
    id: 'quarry-hill',
    name: 'Quarry Hill',
    description:
      'A round hill of stone with grass on its crown and a bare face. Mined: a horseshoe of benches bites deeper into the face and the hill sinks, the crown shrinking.',
    round: 1,
    build: quarryHill,
  },
  {
    id: 'stone-teeth',
    name: 'Stone Teeth',
    description:
      'Huge six-sided pillars of dark stone standing together on a plinth. Mined: the front pillars are cut down to stumps with pale tops, one after another.',
    round: 1,
    build: stoneTeeth,
  },
  {
    id: 'layered-mesa',
    name: 'Layered Mesa',
    description:
      'A flat-topped butte in warm bands of sandstone with scrub on top. Mined: the layers come off from the top down in stepped cuts.',
    round: 1,
    build: layeredMesa,
  },
];

/** The looks that are one big stone set into the mountain (the quarries built into one need one). */
export const BIG_STONE_IDS: readonly string[] = [
  'embedded-boulder',
  'split-stone',
  'sandstone-slab',
  'granite-tor',
];
