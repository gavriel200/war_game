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
import { BoxGeometry, type BufferGeometry, CylinderGeometry, type Group } from 'three';
import { mergeParts, painted, shadeVertical } from '../models/geometryKit';
import {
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

/** Squared timber: a plank-and-post wall; a covered walk; a stone base with a hoarding; stone with a parapet walk. */
function timberWalls(length: number, seed: number, tier: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  if (length < 0.01) return finish([painted(new BoxGeometry(0.01, 0.01, 0.01), TIMBER, { at: [0, 0, 0] })]);
  const planks = (h: number, y0: number): void => {
    parts.push(
      painted(new BoxGeometry(0.14, h, length), 0x9a6e44, {
        at: [0, y0 + h / 2, length / 2],
        jitter: 0.03,
        seed,
      }),
    );
    for (let z = 0; z <= length + 0.01; z += 1.0)
      parts.push(
        painted(new BoxGeometry(0.2, h + 0.15, 0.2), TIMBER_DARK, {
          at: [0, y0 + (h + 0.15) / 2, Math.min(z, length)],
        }),
      );
    for (const y of [y0 + 0.3, y0 + h - 0.25])
      parts.push(painted(new BoxGeometry(0.18, 0.08, length), TIMBER_DARK, { at: [0.02, y, length / 2] }));
  };
  if (tier === 2) planks(2.0, 0);
  if (tier === 3) {
    planks(2.5, 0);
    walkway(parts, length, 1.6);
    parts.push(
      painted(new BoxGeometry(0.9, 0.06, length), SHINGLE, {
        at: [-0.35, 2.75, length / 2],
        rot: [0, 0, 0.25],
      }),
    );
  }
  if (tier === 4) {
    footing(parts, length, 1.0, 0.55, seed);
    planks(1.6, 1.0);
    parts.push(painted(new BoxGeometry(0.5, 0.5, length), 0x8a5e36, { at: [0.15, 2.5, length / 2] }));
    parts.push(
      painted(new BoxGeometry(0.7, 0.06, length), SHINGLE, {
        at: [0.15, 2.8, length / 2],
        rot: [0, 0, -0.2],
      }),
    );
  }
  if (tier === 5) {
    stoneWall(parts, length, 2.8, seed, false);
    parts.push(painted(new BoxGeometry(0.25, 0.6, length), STONE, { at: [0.25, 3.1, length / 2] }));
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
      'II a plank-and-post wall, III taller with a covered wall-walk, IV a stone base with a timber hoarding, V stone with a parapet.',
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
  build(teamColor: number): { root: Group };
}

/** Two posts or towers either side of the opening (x = ±1.1), the doors in between. */
function gateDoors(k: Kit, team: number, h: number): void {
  for (const s of [-1, 1]) {
    k.box(0.85, h, 0.1, 0x7a5232, s * 0.48, h / 2, 0.05);
    for (const y of [0.4, h - 0.4]) k.box(0.85, 0.08, 0.14, IRON, s * 0.48, y, 0.08);
  }
  k.box(0.3, 0.3, 0.05, team, 0, h * 0.6, 0.12);
}

function postGate(team: number): { root: Group } {
  const k = new Kit();
  for (const s of [-1, 1]) {
    k.cyl(0.16, 2.8, LOGS[0], s * 1.05, 1.4, 0);
    k.cone(0.16, 0.3, LOGS[0], s * 1.05, 2.95, 0, 6);
  }
  k.box(2.5, 0.2, 0.25, TIMBER_DARK, 0, 2.55, 0);
  k.box(1.4, 0.3, 0.06, team, 0, 2.25, 0.14);
  gateDoors(k, team, 1.9);
  return { root: k.mesh() as Group };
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
    description: 'Two tall pointed posts with a lintel and a team board; plank doors with iron straps.',
    round: 1,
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
  build(teamColor: number): { root: Group; setLevel(level: number, upgrading: boolean): void };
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

/** Four log legs and braces, the deck at the level's height; IV on stone footings; V a stone tower. */
function logTower(team: number) {
  return levels(
    team,
    (k, level) => {
      const y = TOWER_DECKS[level - 1] ?? 3;
      const stone = level >= 5;
      if (stone) {
        k.box(1.5, y, 1.5, STONE, 0, y / 2, 0);
        for (let q = 0.5; q < y; q += 0.5) k.box(1.53, 0.03, 1.53, STONE_DARK, 0, q, 0);
        k.box(0.08, 0.45, 0.04, GLOW, 0, y * 0.6, 0.76);
      } else {
        const foot = level >= 4 ? 0.8 : 0;
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            if (foot) k.box(0.4, foot, 0.4, STONE, sx * 0.62, foot / 2, sz * 0.62);
            k.cyl(
              0.1 + level * 0.01,
              y - foot,
              LOGS[(sx + sz + 2) % 3] ?? TIMBER,
              sx * 0.62,
              foot + (y - foot) / 2,
              sz * 0.62,
            );
          }
        for (let b = 0; b < level; b++) {
          const by = foot + 0.6 + b * ((y - foot - 0.8) / Math.max(1, level));
          for (const s of [-1, 1]) {
            k.box(0.06, 1.5, 0.06, TIMBER_DARK, s * 0.62, by + 0.5, 0, [0.75, 0, 0]);
            k.box(0.06, 1.5, 0.06, TIMBER_DARK, 0, by + 0.5, s * 0.62, [0, 0, 0.75]);
          }
        }
        for (let r = 0.4; r < y; r += 0.32) k.box(0.32, 0.03, 0.03, TIMBER, 0.2, r, 0.7);
      }
      deck(k, team, y, 0.75, level >= 2 ? 0.9 + level * 0.1 : 0, stone);
    },
    TOWER_DECKS,
  );
}

/** A boarded tower: plank walls up to a lookout room; IV a stone ground floor; V all stone, crenellated. */
function boardedTower(team: number) {
  return levels(
    team,
    (k, level) => {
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
    },
    TOWER_DECKS,
  );
}

/** A round tower: a palisade drum that grows, a cone roof; IV a stone drum below; V all stone with a gallery. */
function roundTower(team: number) {
  return levels(
    team,
    (k, level) => {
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
    },
    TOWER_DECKS,
  );
}

export const WATCHTOWER_VARIANTS: readonly WatchtowerVariant[] = [
  {
    id: 'log-tower',
    name: 'Log Tower',
    description:
      'Four log legs with braces and a railed deck that rises each level (a roof from II); IV on stone footings; V a stone tower.',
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
];
