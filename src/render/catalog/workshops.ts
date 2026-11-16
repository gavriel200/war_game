/**
 * Mining workshop options: where workers train to become miners and miners
 * drop off stone and gold. Every option keeps its walls and props inside the
 * sim footprint (3.8 x 3.2 m, `BUILDING_DEFS.miningWorkshop`), has its door
 * on the +z side (units come out there) and shows the team color clearly.
 * Roofs may overhang a little above head height.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  TorusGeometry,
} from 'three';
import { part, pivot, shade } from '../models/modelKit';
import { gableRoof, hangingBanner, pennant } from './townHalls';
import type { VariantMeta } from './types';

export interface WorkshopModel {
  root: Group;
}

export interface WorkshopVariant extends VariantMeta {
  build(teamColor: number): WorkshopModel;
}

const TIMBER = 0x8a5e36;
const TIMBER_DARK = 0x5c3b22;
const PLANK = 0xa8763f;
const STONE = 0x9d978c;
const STONE_DARK = 0x7d786f;
const SHINGLE = 0x6e4a2e;
const IRON = 0x5d6368;
const STEEL = 0x8e969c;
const ORE_GRAY = 0xa9a59c;
const GOLD = 0xf2c23a;
const DOOR = 0x3e2a1a;

/** A pickaxe lying or leaning: handle along y, head across x. */
function pick(parent: Group, x: number, y: number, z: number, rot: [number, number, number]): void {
  const g = pivot(parent, x, y, z);
  g.rotation.set(...rot);
  part(new CylinderGeometry(0.02, 0.025, 0.8, 5), TIMBER_DARK, 0, 0, 0, g);
  part(new BoxGeometry(0.42, 0.05, 0.05), STEEL, 0, 0.38, 0, g);
}

/** Two pickaxes crossed on a board: the workshop's sign, above the door. */
function crossedPicks(parent: Group, team: number, y: number, z: number): void {
  const sign = pivot(parent, 0, y, z);
  part(new BoxGeometry(0.75, 0.55, 0.05), team, 0, 0, 0, sign);
  part(new BoxGeometry(0.8, 0.06, 0.06), GOLD, 0, -0.29, 0.01, sign);
  pick(sign, -0.05, 0, 0.06, [0, 0, 0.75]);
  pick(sign, 0.05, 0, 0.06, [0, 0, -0.75]);
}

/** A small open crate full of ore (gray rocks and a few gold bits). */
export function oreCrate(parent: Group, x: number, z: number, rotY = 0): void {
  const g = pivot(parent, x, 0, z);
  g.rotation.y = rotY;
  part(new BoxGeometry(0.6, 0.38, 0.45), PLANK, 0, 0.19, 0, g);
  part(new BoxGeometry(0.62, 0.05, 0.47), TIMBER_DARK, 0, 0.36, 0, g);
  const spots: [number, number, number][] = [
    [-0.15, 0.42, -0.05],
    [0.12, 0.43, 0.08],
    [0.02, 0.46, -0.08],
    [-0.05, 0.43, 0.12],
  ];
  spots.forEach(([sx, sy, sz], i) =>
    part(new DodecahedronGeometry(0.1, 0), i === 2 ? GOLD : ORE_GRAY, sx, sy, sz, g, { rotation: [i, i, 0] }),
  );
}

export function barrel(parent: Group, x: number, z: number): void {
  part(new CylinderGeometry(0.2, 0.2, 0.55, 9), PLANK, x, 0.275, z, parent);
  part(new TorusGeometry(0.205, 0.018, 4, 10), IRON, x, 0.12, z, parent, { rotation: [Math.PI / 2, 0, 0] });
  part(new TorusGeometry(0.205, 0.018, 4, 10), IRON, x, 0.43, z, parent, { rotation: [Math.PI / 2, 0, 0] });
}

/** Box walls with a door on +z, under a gable roof (ridge along z). */
export function shed(
  g: Group,
  o: { w: number; d: number; h: number; wall: number; roof: number; roofH: number; overhang?: number },
): void {
  const over = o.overhang ?? 0.25;
  part(new BoxGeometry(o.w, o.h, o.d), o.wall, 0, o.h / 2, 0, g);
  // Gable triangles above the walls, then the roof slabs on top.
  part(gableRoof(o.w, o.roofH, o.d), o.wall, 0, o.h, 0, g);
  const roof = gableRoof(o.w + over * 2, o.roofH + over * 0.6, o.d + over * 2);
  part(roof, o.roof, 0, o.h - over * 0.3, 0, g, { scale: [1, 1, 1] });
  part(new BoxGeometry(0.7, 1.25, 0.06), DOOR, 0, 0.625, o.d / 2 + 0.03, g);
  part(new BoxGeometry(0.8, 0.08, 0.08), TIMBER_DARK, 0, 1.29, o.d / 2 + 0.05, g);
}

// ---------------------------------------------------------------- options

function timberWorkshop(team: number): WorkshopModel {
  const root = new Group();
  shed(root, { w: 3.0, d: 2.5, h: 1.8, wall: TIMBER, roof: SHINGLE, roofH: 1.1 });
  // Corner posts and a beam band so it reads as timber framing.
  for (const x of [-1.5, 1.5]) {
    for (const z of [-1.25, 1.25]) part(new BoxGeometry(0.14, 1.85, 0.14), TIMBER_DARK, x, 0.92, z, root);
  }
  part(new BoxGeometry(3.04, 0.1, 2.54), TIMBER_DARK, 0, 1.8, 0, root);
  crossedPicks(root, team, 1.6, 1.3);
  oreCrate(root, 1.25, 1.35, 0.2);
  barrel(root, -1.45, 1.35);
  pennant(root, team, 0, 2.85, -0.9, 1.0);
  return { root };
}

function stoneForge(team: number): WorkshopModel {
  const root = new Group();
  shed(root, { w: 3.0, d: 2.4, h: 1.7, wall: STONE, roof: 0x7a3e2a, roofH: 1.0 });
  // Fieldstone texture: a few darker stones on the walls.
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    part(
      new BoxGeometry(0.05, 0.22, 0.34),
      STONE_DARK,
      side * 1.51,
      0.3 + (i % 5) * 0.3,
      -0.9 + (i % 4) * 0.55,
      root,
    );
  }
  // Chimney at the back with a glowing forge mouth at its foot.
  part(new BoxGeometry(0.55, 3.2, 0.55), STONE_DARK, 0.9, 1.6, -0.95, root);
  part(new BoxGeometry(0.62, 0.12, 0.62), STONE, 0.9, 3.2, -0.95, root);
  part(new BoxGeometry(0.4, 0.3, 0.06), 0xff8a2a, 1.25, 0.45, 1.23, root, { glow: true });
  // Team awning over the door.
  part(new BoxGeometry(1.2, 0.05, 0.5), team, 0, 1.7, 1.38, root, { rotation: [0.35, 0, 0] });
  part(new BoxGeometry(1.2, 0.12, 0.04), shade(team, 0.7), 0, 1.58, 1.62, root);
  // Anvil on a stump.
  part(new CylinderGeometry(0.2, 0.24, 0.45, 8), TIMBER_DARK, -1.25, 0.225, 1.35, root);
  part(new BoxGeometry(0.42, 0.14, 0.2), IRON, -1.25, 0.52, 1.35, root);
  part(new BoxGeometry(0.16, 0.08, 0.14), IRON, -1.47, 0.53, 1.35, root);
  oreCrate(root, 0.9, 1.4, -0.1);
  return { root };
}

function mineShed(team: number): WorkshopModel {
  const root = new Group();
  // A low plank shed at the back...
  const back = pivot(root, 0, 0, -0.55);
  shed(back, { w: 3.2, d: 1.6, h: 1.6, wall: PLANK, roof: SHINGLE, roofH: 0.9 });
  // ...and a heavy timber mine-entrance frame in front of the door.
  for (const x of [-0.65, 0.65]) part(new BoxGeometry(0.18, 1.7, 0.18), TIMBER_DARK, x, 0.85, 0.85, root);
  part(new BoxGeometry(1.6, 0.2, 0.22), TIMBER_DARK, 0, 1.75, 0.85, root);
  part(new BoxGeometry(0.9, 0.35, 0.05), team, 0, 1.45, 0.97, root);
  // Rails coming out of the door with an ore cart on them.
  for (const x of [-0.35, 0.35]) part(new BoxGeometry(0.05, 0.05, 1.3), IRON, x, 0.03, 0.85, root);
  for (let i = 0; i < 4; i++)
    part(new BoxGeometry(0.9, 0.04, 0.12), TIMBER_DARK, 0, 0.01, 0.3 + i * 0.35, root);
  const cart = pivot(root, 0, 0, 1.15);
  part(new BoxGeometry(0.75, 0.38, 0.55), TIMBER, 0, 0.36, 0, cart);
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.2, 0.2])
      part(new CylinderGeometry(0.1, 0.1, 0.05, 8), IRON, x, 0.12, z, cart, {
        rotation: [0, 0, Math.PI / 2],
      });
  }
  for (let i = 0; i < 5; i++)
    part(
      new DodecahedronGeometry(0.1, 0),
      i === 1 || i === 3 ? GOLD : ORE_GRAY,
      -0.2 + i * 0.1,
      0.6,
      (i % 2) * 0.12 - 0.06,
      cart,
    );
  pennant(root, team, 0, 2.45, -1.0, 1.0);
  barrel(root, -1.45, 1.3);
  return { root };
}

function hoistLodge(team: number): WorkshopModel {
  const root = new Group();
  shed(root, { w: 2.8, d: 2.6, h: 1.9, wall: TIMBER, roof: SHINGLE, roofH: 1.2 });
  // Log ends at the corners (log-cabin look, like the town hall).
  for (let i = 0; i < 6; i++) {
    for (const x of [-1.45, 1.45]) {
      for (const z of [-1.35, 1.35])
        part(new CylinderGeometry(0.09, 0.09, 0.18, 6), TIMBER_DARK, x, 0.15 + i * 0.3, z, root, {
          rotation: [0, 0, Math.PI / 2],
        });
    }
  }
  // A windlass on a frame beside the door: drum, crank, rope and bucket.
  const hoist = pivot(root, 1.35, 0, 1.15);
  for (const z of [-0.25, 0.25]) part(new BoxGeometry(0.1, 1.4, 0.1), TIMBER_DARK, 0, 0.7, z, hoist);
  part(new CylinderGeometry(0.12, 0.12, 0.55, 8), TIMBER, 0, 1.25, 0, hoist, {
    rotation: [Math.PI / 2, 0, 0],
  });
  part(new BoxGeometry(0.04, 0.25, 0.04), IRON, 0, 1.15, 0.32, hoist);
  part(new CylinderGeometry(0.012, 0.012, 0.7, 4), 0xc9b48a, 0.12, 0.85, 0, hoist);
  part(new CylinderGeometry(0.12, 0.1, 0.2, 8), PLANK, 0.12, 0.42, 0, hoist);
  part(new DodecahedronGeometry(0.07, 0), GOLD, 0.12, 0.55, 0, hoist);
  hangingBanner(root, team, -0.85, 1.75, 1.32, 0.5, 0.9);
  oreCrate(root, -1.2, 1.4, 0.3);
  return { root };
}

function openSmithy(team: number): WorkshopModel {
  const root = new Group();
  // Open-sided: a roof on four posts over a stone floor, with a back wall.
  part(new BoxGeometry(3.4, 0.12, 2.8), STONE_DARK, 0, 0.06, 0, root);
  for (const x of [-1.55, 1.55]) {
    for (const z of [-1.25, 1.25]) part(new BoxGeometry(0.16, 2.0, 0.16), TIMBER_DARK, x, 1.0, z, root);
  }
  part(new BoxGeometry(3.3, 1.5, 0.15), PLANK, 0, 0.75, -1.25, root);
  part(new BoxGeometry(3.4, 0.14, 0.16), TIMBER_DARK, 0, 2.0, 1.25, root);
  part(new BoxGeometry(3.4, 0.14, 0.16), TIMBER_DARK, 0, 2.0, -1.25, root);
  part(gableRoof(3.9, 1.0, 3.2), team, 0, 2.02, 0, root);
  part(gableRoof(3.95, 0.12, 3.24), shade(team, 0.7), 0, 1.98, 0, root);
  // Workbench with tools, sorting table of ore, pickaxes on the back wall.
  part(new BoxGeometry(1.4, 0.08, 0.55), PLANK, -0.6, 0.8, -0.75, root);
  for (const x of [-1.2, 0]) part(new BoxGeometry(0.08, 0.78, 0.45), TIMBER_DARK, x, 0.4, -0.75, root);
  pick(root, -1.0, 0.9, -1.15, [0, 0, 0.3]);
  pick(root, -0.6, 0.9, -1.15, [0, 0, -0.2]);
  pick(root, 0.6, 0.95, -1.15, [0, 0, 0.1]);
  for (let i = 0; i < 6; i++)
    part(new IcosahedronGeometry(0.08, 0), i % 3 === 0 ? GOLD : ORE_GRAY, -1.0 + i * 0.16, 0.9, -0.7, root);
  oreCrate(root, 0.9, 0.6, -0.4);
  barrel(root, 1.3, -0.6);
  return { root };
}

export const WORKSHOP_VARIANTS: readonly WorkshopVariant[] = [
  {
    id: 'timber-workshop',
    name: 'Timber Workshop',
    description:
      'Timber-framed shed with a shingle roof, crossed-pickaxe sign in team colors and an ore crate.',
    round: 1,
    build: timberWorkshop,
  },
  {
    id: 'stone-forge',
    name: 'Stone Forge',
    description:
      'Fieldstone smithy with a tall chimney, glowing forge, team awning and an anvil by the door.',
    round: 1,
    build: stoneForge,
  },
  {
    id: 'mine-shed',
    name: 'Mine Entrance',
    description: 'Plank shed behind a heavy timber mine frame, rails and an ore cart coming out.',
    round: 1,
    build: mineShed,
  },
  {
    id: 'hoist-lodge',
    name: 'Hoist Lodge',
    description: 'Log lodge like your town hall, with a rope windlass and bucket, and a team banner.',
    round: 1,
    build: hoistLodge,
  },
  {
    id: 'open-smithy',
    name: 'Open Smithy',
    description: 'Open-sided work shelter with a team-colored roof, workbench, sorting table and pickaxes.',
    round: 1,
    build: openSmithy,
  },
];
