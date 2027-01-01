/**
 * Mountain Rock (user, 2026-12-27: "a huge stone thing grown into mountains that has a lot more
 * stone in it, but it's mined slower"; answers: 5,000 stone, half speed, up to 8 miners, 2–4 on a
 * map, on high ground). Options for the Design Lab: each reads at a glance as a whole hill of stone,
 * far bigger than a stone deposit (about 6–7 m across, 4–6 m high), and shows how much is left: the
 * quarry cuts into it in four stages (whole, a first bench, deep benches with a hoist, a stub), cut
 * blocks and chips piling up at its foot as it goes. Quarried from the front (+z).
 */
import { CylinderGeometry, DodecahedronGeometry, Group, IcosahedronGeometry, type Object3D } from 'three';
import { createRng, rngFloat, rngRange, type Rng } from '../../sim/core/rng';
import { displace } from '../models/geometryKit';
import { Kit, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';
import type { VariantMeta } from './types';

export interface MountainRockModel {
  root: Object3D;
  /** What is left of it (1 whole … 0 gone): the quarry shows that far along. */
  setAmount(left: number): void;
}

export interface MountainRockVariant extends VariantMeta {
  build(seed: number): MountainRockModel;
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

export const MOUNTAIN_ROCK_VARIANTS: readonly MountainRockVariant[] = [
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
