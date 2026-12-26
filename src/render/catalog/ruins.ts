/**
 * Ruins (user, 2026-12-25: "a destroyed building leaves a ruin that shows what stood there").
 * A building destroyed in battle leaves this on its footprint until it is built over or weathers
 * away (sim: World.ruins, BUILDING_COMBAT.ruinSeconds). Every look keeps the footprint's shape,
 * turns to stone rubble where the building was stone-built (level IV on), and shows the trade's
 * emblem (signs.ts) on its fallen or staked sign board, so you can tell what stood there.
 */
import type { Object3D } from 'three';
import type { BuildingKind } from '../../sim/types';
import { IRON, Kit, LOGS, PLASTER, STONE, STONE_DARK, STONE_LIGHT, TIMBER, TIMBER_DARK } from './levelKit';
import { type Emblem, emblem } from './signs';
import type { VariantMeta } from './types';

export interface RuinSpec {
  kind: BuildingKind;
  /** Half the footprint's width (x) and depth (z), m. */
  halfX: number;
  halfZ: number;
  /** The level it had (stone from IV). */
  level: number;
  team: number;
  seed: number;
}

export interface RuinStyle extends VariantMeta {
  build(spec: RuinSpec): Object3D;
}

const CHAR = 0x3a322c;
const CHAR_WOOD = 0x3a2e26;
const ASH = 0x8a8680;
const SCORCH = 0x5e5248;
const BOARD = 0xe8d9b0;

/** The trade emblem for a building kind (the one its sign shows). */
export function emblemOf(kind: BuildingKind): Emblem {
  switch (kind) {
    case 'trainingYard':
      return 'swords';
    case 'throwingRange':
      return 'target';
    case 'ranch':
      return 'horseshoe';
    case 'guildHall':
      return 'handshake';
    case 'warehouse':
      return 'barrel';
    case 'woodcutters':
      return 'axe';
    case 'builderYard':
      return 'hammer';
    case 'scriptorium':
      return 'book';
    case 'forester':
      return 'sapling';
    case 'storehouse':
      return 'sack';
    case 'miningWorkshop':
      return 'pick';
    default:
      return 'tower';
  }
}

/** What the building was built of, so its rubble matches: timber, timber and plaster, or stone. */
export type RuinMaterial = 'wood' | 'plaster' | 'stone';

export function materialOf(kind: BuildingKind, level: number): RuinMaterial {
  const stoneFrom = kind === 'townHall' || kind === 'watchtower' ? 3 : 4;
  if (level >= stoneFrom) return 'stone';
  return level >= 3 ? 'plaster' : 'wood';
}

const THATCH = 0xb89a5a;

/** A tiny seeded random in [0, 1). */
function rand(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/** Points round the footprint's outline, about `step` m apart. */
function outline(hx: number, hz: number, step: number): [number, number][] {
  const pts: [number, number][] = [];
  const nx = Math.max(2, Math.round((hx * 2) / step));
  const nz = Math.max(2, Math.round((hz * 2) / step));
  for (let i = 0; i <= nx; i++) {
    const x = -hx + (i * hx * 2) / nx;
    pts.push([x, -hz], [x, hz]);
  }
  for (let i = 1; i < nz; i++) {
    const z = -hz + (i * hz * 2) / nz;
    pts.push([-hx, z], [hx, z]);
  }
  return pts;
}

/** The trade's board, lying in the wreck (`lying`) or on a stake. */
function board(k: Kit, spec: RuinSpec, x: number, z: number, lying: boolean): void {
  const kind = emblemOf(spec.kind);
  if (lying) {
    // The board flat on the ground, the emblem face up (drawn in x-y, so laid down as one piece).
    const face = new Kit();
    face.box(0.9, 0.9, 0.07, BOARD, 0, 0, 0);
    emblem(face, kind, 0.07, spec.team, 1);
    k.attach(tilted(face, x, 0.1, z, 0.4));
    return;
  }
  k.box(0.1, 1.5, 0.1, CHAR_WOOD, x, 0.75, z, [0.08, 0, 0.12]);
  k.group(x, z, 0, (g) => {
    g.box(0.9, 0.9, 0.07, BOARD, 0, 1.25, 0.06, [0.08, 0, 0.12]);
    g.raised(1.25, (r) => emblem(r, kind, 0.11, spec.team, 1));
  });
}

/** A kit laid flat (x-y plane turned to face up) at (x, y, z), turned `yaw`. */
function tilted(k: Kit, x: number, y: number, z: number, yaw: number): Object3D {
  const o = k.mesh();
  o.rotation.set(-Math.PI / 2 + 0.12, yaw, 0, 'YXZ');
  o.position.set(x, y, z);
  return o;
}

/** Burnt ground over the footprint, a little ragged at the edges. */
function scorched(k: Kit, spec: RuinSpec, r: () => number): void {
  k.box(spec.halfX * 2, 0.02, spec.halfZ * 2, SCORCH, 0, 0.015, 0);
  for (let i = 0; i < 8; i++)
    k.box(
      0.6 + r() * 0.8,
      0.02,
      0.5 + r() * 0.6,
      i % 2 ? SCORCH : CHAR,
      (r() - 0.5) * spec.halfX * 2.1,
      0.02,
      (r() - 0.5) * spec.halfZ * 2.1,
      [0, r() * 3, 0],
    );
}

/** A heap of rubble of the building's own material, with ash under it. */
function heap(k: Kit, x: number, z: number, n: number, mat: RuinMaterial, r: () => number): void {
  for (let i = 0; i < n; i++) {
    const px = x + (r() - 0.5) * 0.8;
    const pz = z + (r() - 0.5) * 0.8;
    const yaw = r() * 3;
    if (mat === 'stone') {
      const c = i % 3 === 0 ? STONE_DARK : i % 3 === 1 ? STONE : STONE_LIGHT;
      // Rough stones and the odd squared block from the walls.
      if (i % 4 === 3) k.box(0.34, 0.2, 0.22, c, px, 0.1 + r() * 0.08, pz, [r() * 0.3, yaw, r() * 0.3]);
      else k.stone(0.12 + r() * 0.12, px, 0.08 + r() * 0.12, pz, c);
    } else if (mat === 'plaster' && i % 2 === 0) {
      // Broken wattle-and-daub panels, pale against the charred wood.
      k.box(0.35 + r() * 0.25, 0.05, 0.28 + r() * 0.2, i % 4 ? PLASTER : 0xd8ccb0, px, 0.05 + i * 0.03, pz, [
        (r() - 0.5) * 0.5,
        yaw,
        (r() - 0.5) * 0.5,
      ]);
    } else {
      // Planks and beams, mostly charred, some still raw where the fire missed them.
      const c = i % 3 === 0 ? CHAR_WOOD : i % 3 === 1 ? CHAR : r() < 0.5 ? TIMBER : LOGS[1];
      k.box(0.7 + r() * 0.6, 0.1, 0.12, c, px, 0.06 + i * 0.05, pz, [0, yaw, (r() - 0.5) * 0.25]);
    }
  }
  if (mat === 'wood') k.box(0.5, 0.05, 0.4, THATCH, x + 0.25, 0.04, z - 0.2, [0.1, r() * 3, 0]);
  k.box(0.6, 0.06, 0.5, ASH, x, 0.03, z, [0, r() * 3, 0]);
}

/** Fallen beams across the footprint (stone buildings had timber floors and roofs too). */
function fallenBeams(k: Kit, spec: RuinSpec, n: number, r: () => number): void {
  for (let i = 0; i < n; i++)
    k.box(
      spec.halfX * (0.6 + r() * 0.6),
      0.12,
      0.12,
      i % 3 === 0 ? CHAR : i % 3 === 1 ? CHAR_WOOD : TIMBER_DARK,
      (r() - 0.5) * spec.halfX,
      0.08 + (i % 2) * 0.1,
      (r() - 0.5) * spec.halfZ,
      [0, r() * 3, (r() - 0.5) * 0.3],
    );
}

/** Charred Frame: burnt posts standing on the outline at broken heights, beams fallen, ash heaps, smoke. */
function charredFrame(spec: RuinSpec): Object3D {
  const k = new Kit();
  const r = rand(spec.seed);
  scorched(k, spec, r);
  const mat = materialOf(spec.kind, spec.level);
  const stone = mat === 'stone';
  for (const [x, z] of outline(spec.halfX, spec.halfZ, 1.4)) {
    if (r() < 0.3) continue;
    const h = 0.4 + r() * 1.6;
    if (stone) k.box(0.3, h * 0.6, 0.3, STONE_DARK, x, (h * 0.6) / 2, z);
    else k.box(0.14, h, 0.14, CHAR_WOOD, x, h / 2, z, [(r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2]);
  }
  fallenBeams(k, spec, 4, r);
  for (let i = 0; i < 3; i++)
    heap(k, (r() - 0.5) * spec.halfX * 1.4, (r() - 0.5) * spec.halfZ * 1.4, 4, mat, r);
  k.smoke((r() - 0.5) * spec.halfX, 0.2, (r() - 0.5) * spec.halfZ, 0x6a6660, 0.8);
  board(k, spec, spec.halfX * 0.55, spec.halfZ * 0.5, true);
  return k.mesh();
}

/** Tumbled Walls: low broken wall stubs round the outline, a doorway still standing, rubble heaps. */
function tumbledWalls(spec: RuinSpec): Object3D {
  const k = new Kit();
  const r = rand(spec.seed + 5);
  scorched(k, spec, r);
  const mat = materialOf(spec.kind, spec.level);
  const stone = mat === 'stone';
  const wall = stone ? STONE : mat === 'plaster' ? PLASTER : CHAR_WOOD;
  const run = (x0: number, z0: number, x1: number, z1: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 0.9));
    for (let i = 0; i < n; i++) {
      if (r() < 0.25) continue;
      const t = (i + 0.5) / n;
      const h = 0.25 + r() * (stone ? 1.0 : 0.7);
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      k.box(along ? len / n - 0.05 : 0.25, h, along ? 0.25 : len / n - 0.05, wall, x, h / 2, z);
    }
  };
  const hx = spec.halfX * 0.85;
  const hz = spec.halfZ * 0.85;
  run(-hx, -hz, hx, -hz);
  run(-hx, -hz, -hx, hz);
  run(hx, -hz, hx, hz);
  run(-hx, hz, -0.6, hz);
  run(0.6, hz, hx, hz);
  // The doorway, still standing.
  for (const s of [-1, 1]) k.box(0.3, 1.9, 0.3, stone ? STONE_LIGHT : CHAR_WOOD, s * 0.55, 0.95, hz);
  k.box(1.4, 0.25, 0.3, stone ? STONE_LIGHT : CHAR_WOOD, 0, 2.0, hz, [0, 0, 0.08]);
  for (let i = 0; i < 4; i++) heap(k, (r() - 0.5) * hx * 1.5, (r() - 0.5) * hz * 1.5, 6, mat, r);
  board(k, spec, -hx * 0.5, hz + 0.4, true);
  return k.mesh();
}

/** Marked Ground: the burnt outline swept clear, a ring of debris, the trade's board on a stake. */
function markedGround(spec: RuinSpec): Object3D {
  const k = new Kit();
  const r = rand(spec.seed + 9);
  scorched(k, spec, r);
  const mat = materialOf(spec.kind, spec.level);
  for (const [x, z] of outline(spec.halfX, spec.halfZ, 0.7)) {
    if (r() < 0.2) continue;
    if (mat === 'stone') k.stone(0.1 + r() * 0.1, x, 0.06, z, r() < 0.5 ? STONE : STONE_DARK);
    else if (mat === 'plaster' && r() < 0.4) k.box(0.4, 0.06, 0.3, PLASTER, x, 0.04, z, [0.15, r() * 3, 0]);
    else k.box(0.4, 0.08, 0.1, CHAR_WOOD, x, 0.05, z, [0, r() * 3, 0]);
  }
  // More rubble (the user liked Charred Frame's): fallen beams and four heaps of what it was built of.
  // As much rubble as the building was big: a heap per ~5 m² of footprint, at least four.
  const heaps = Math.max(4, Math.round((spec.halfX * spec.halfZ * 4) / 5));
  fallenBeams(k, spec, 3 + Math.floor(heaps / 4), r);
  for (let i = 0; i < heaps; i++)
    heap(k, (r() - 0.5) * spec.halfX * 1.5, (r() - 0.5) * spec.halfZ * 1.4 - spec.halfZ * 0.05, 6, mat, r);
  k.box(0.08, 0.5, 0.08, IRON, spec.halfX * 0.2, 0.25, -spec.halfZ * 0.3, [0.4, 0, 0.2]);
  board(k, spec, 0, spec.halfZ * 0.6, false);
  return k.mesh();
}

export const RUIN_STYLES: readonly RuinStyle[] = [
  {
    id: 'charred-frame',
    name: 'Charred Frame',
    description:
      'Burnt ground over the footprint, blackened posts still standing round it at broken heights (stone stubs for stone buildings), fallen beams, heaps of ash and rubble, a thread of smoke, and the trade’s sign lying in the wreck.',
    round: 1,
    build: charredFrame,
  },
  {
    id: 'tumbled-walls',
    name: 'Tumbled Walls',
    description:
      'Low broken walls round the footprint (stone from level III, charred timber before), gaps where they fell, the doorway still standing with its lintel, rubble heaps inside, the trade’s sign fallen by the door.',
    round: 1,
    build: tumbledWalls,
  },
  {
    id: 'marked-ground',
    name: 'Marked Ground',
    description:
      'The burnt outline: a ring of charred planks, daub or stones where the walls stood, fallen beams and rubble heaps of what it was built of (timber, timber and plaster, or stone), and the trade’s sign put back up on a stake so you can see what stood here and rebuild it.',
    round: 1,
    build: markedGround,
  },
];
