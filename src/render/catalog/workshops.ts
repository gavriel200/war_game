/**
 * Mining workshop options: where workers train to become miners and miners
 * drop off stone and gold. Every option keeps its walls and props inside the
 * sim footprint (3.8 x 3.2 m, `BUILDING_DEFS.miningWorkshop`), has its door
 * on the +z side (units come out there) and shows the team color clearly.
 * Roofs may overhang a little above head height.
 */
import { prospectorsYard } from './prospectorsYard';
import { mineAdit } from './mineAdit';
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { part, pivot, shade } from '../models/modelKit';
import { gableRoof, hangingBanner, pennant } from './townHalls';
import type { VariantMeta } from './types';
import { readyMine } from './readyMade';
import { mineYard, prospectorsLodge, quarryOffice } from './workYards';

export interface WorkshopModel {
  root: Group;
  /** Looks that grow with the building's level (the work yards). */
  setLevel?(level: number, upgrading: boolean): void;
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

// ---------------------------------------------------------------- round 2
// Refinements of your Stone Forge: more mining, more timber and wood
// texture, more detail and team color, so it never reads as a second hall.

/** Vertical boards with dark gaps: plank cladding on a wall facing ±z (or ±x when `alongX` is false). */
function planks(parent: Group, w: number, h: number, x: number, y: number, z: number, alongX = true): void {
  const n = Math.max(2, Math.round(w / 0.22));
  for (let i = 0; i < n; i++) {
    const t = -w / 2 + (i + 0.5) * (w / n);
    const tone = i % 3 === 0 ? 0x7a5230 : i % 3 === 1 ? 0x8f6238 : 0x9c6c3e;
    part(
      new BoxGeometry(alongX ? w / n - 0.02 : 0.04, h, alongX ? 0.04 : w / n - 0.02),
      tone,
      alongX ? x + t : x,
      y,
      alongX ? z : z + t,
      parent,
    );
  }
}

/** A mine-cart on two short rails, heaped with ore and gold. */
function cartOnRails(parent: Group, x: number, z: number, rotY: number): void {
  const g = pivot(parent, x, 0, z);
  g.rotation.y = rotY;
  for (const rx of [-0.25, 0.25]) part(new BoxGeometry(0.04, 0.04, 1.1), IRON, rx, 0.03, 0, g);
  for (let i = 0; i < 3; i++) part(new BoxGeometry(0.7, 0.04, 0.1), TIMBER_DARK, 0, 0.01, -0.4 + i * 0.4, g);
  part(new BoxGeometry(0.62, 0.32, 0.46), TIMBER, 0, 0.32, 0, g);
  part(new BoxGeometry(0.66, 0.05, 0.5), IRON, 0, 0.49, 0, g);
  for (const wx of [-0.27, 0.27]) {
    for (const wz of [-0.16, 0.16])
      part(new CylinderGeometry(0.09, 0.09, 0.05, 8), IRON, wx, 0.11, wz, g, {
        rotation: [0, 0, Math.PI / 2],
      });
  }
  for (let i = 0; i < 6; i++)
    part(
      new DodecahedronGeometry(0.09, 0),
      i % 3 === 1 ? GOLD : ORE_GRAY,
      -0.18 + (i % 3) * 0.18,
      0.55 + Math.floor(i / 3) * 0.06,
      -0.08 + Math.floor(i / 3) * 0.14,
      g,
    );
}

/** A wooden A-frame headframe with a winding wheel (team-colored hub) and a rope down the shaft. */
function headframe(parent: Group, team: number, x: number, z: number, h: number): void {
  const g = pivot(parent, x, 0, z);
  for (const side of [-1, 1]) {
    part(new BoxGeometry(0.12, h, 0.12), TIMBER_DARK, side * 0.35, h / 2, 0, g, {
      rotation: [0, 0, side * -0.12],
    });
    part(new BoxGeometry(0.1, h * 0.8, 0.1), TIMBER, side * 0.3, h * 0.4, -0.45, g, {
      rotation: [0.35, 0, side * -0.1],
    });
  }
  part(new BoxGeometry(0.9, 0.12, 0.14), TIMBER_DARK, 0, h * 0.55, 0, g);
  part(new TorusGeometry(0.32, 0.04, 6, 14), TIMBER, 0, h + 0.05, 0.08, g);
  for (let i = 0; i < 4; i++)
    part(new BoxGeometry(0.03, 0.6, 0.03), TIMBER_DARK, 0, h + 0.05, 0.08, g, {
      rotation: [0, 0, (i * Math.PI) / 4],
    });
  part(new CylinderGeometry(0.08, 0.08, 0.1, 8), team, 0, h + 0.05, 0.1, g, {
    rotation: [Math.PI / 2, 0, 0],
  });
  part(new CylinderGeometry(0.012, 0.012, h, 4), 0xc9b48a, 0.3, h / 2 + 0.05, 0.08, g);
  pennant(g, team, 0, h + 0.4, 0, 0.6);
}

/** Three pickaxes leaning on a rack against a wall. */
function pickRack(parent: Group, x: number, z: number, rotY: number): void {
  const g = pivot(parent, x, 0, z);
  g.rotation.y = rotY;
  part(new BoxGeometry(0.8, 0.06, 0.06), TIMBER_DARK, 0, 0.7, 0, g);
  for (const px of [-0.25, 0, 0.25]) pick(g, px, 0.38, 0.06, [0.25, 0, 0]);
}

/** A lantern on a post (warm glowing glass). */
function lantern(parent: Group, x: number, z: number): void {
  part(new CylinderGeometry(0.04, 0.05, 1.5, 6), TIMBER_DARK, x, 0.75, z, parent);
  part(new BoxGeometry(0.16, 0.2, 0.16), 0xffc66a, x, 1.55, z, parent, { glow: true });
  part(new ConeGeometry(0.13, 0.12, 4), IRON, x, 1.71, z, parent, { rotation: [0, Math.PI / 4, 0] });
}

function forgeMineworks(team: number): WorkshopModel {
  const root = new Group();
  // Fieldstone ground floor, plank-clad gable, shingle roof with a team ridge.
  part(new BoxGeometry(2.6, 1.3, 2.2), STONE, -0.35, 0.65, -0.15, root);
  for (let i = 0; i < 9; i++) {
    part(
      new BoxGeometry(0.34, 0.18, 0.05),
      i % 2 ? STONE_DARK : 0xa8a296,
      -1.4 + (i % 5) * 0.52,
      0.28 + Math.floor(i / 5) * 0.55,
      0.97,
      root,
    );
  }
  planks(root, 2.6, 0.55, -0.35, 1.58, 0.96);
  planks(root, 2.6, 0.55, -0.35, 1.58, -1.26);
  part(new BoxGeometry(2.62, 0.08, 2.22), TIMBER_DARK, -0.35, 1.31, -0.15, root);
  part(gableRoof(2.6, 0.9, 2.2), 0x8f6238, -0.35, 1.85, -0.15, root);
  part(gableRoof(3.0, 1.05, 2.6), SHINGLE, -0.35, 1.8, -0.15, root);
  part(new BoxGeometry(0.14, 0.1, 2.7), team, -0.35, 2.86, -0.15, root);
  part(new BoxGeometry(0.7, 1.15, 0.06), DOOR, -0.35, 0.58, 0.97, root);
  part(new BoxGeometry(0.85, 0.1, 0.1), TIMBER_DARK, -0.35, 1.2, 0.99, root);
  // Chimney with the forge glow at its foot, and a team banner by the door.
  part(new BoxGeometry(0.5, 3.0, 0.5), STONE_DARK, -1.3, 1.5, -0.9, root);
  part(new BoxGeometry(0.34, 0.24, 0.06), 0xff8a2a, -1.3, 0.4, -0.63, root, { glow: true });
  hangingBanner(root, team, 0.55, 1.25, 0.98, 0.42, 0.85);
  crossedPicks(root, team, 2.2, 0.98);
  // Mining: headframe over a shaft, a cart on rails, a pick rack, a lantern.
  part(new BoxGeometry(0.8, 0.12, 0.8), TIMBER_DARK, 1.35, 0.06, -0.85, root);
  part(new BoxGeometry(0.6, 0.02, 0.6), 0x1c140e, 1.35, 0.13, -0.85, root);
  headframe(root, team, 1.35, -0.85, 2.3);
  cartOnRails(root, 1.25, 0.75, 0);
  pickRack(root, -1.55, 0.2, Math.PI / 2);
  lantern(root, 0.45, 1.45);
  return { root };
}

function forgeTimbered(team: number): WorkshopModel {
  const root = new Group();
  // Stone ground floor, half-timbered upper floor with team shutters.
  part(new BoxGeometry(3.0, 1.1, 2.3), STONE, 0, 0.55, 0, root);
  part(new BoxGeometry(3.1, 1.0, 2.4), 0xe8dcc0, 0, 1.6, 0, root);
  for (const z of [1.21, -1.21]) {
    for (const x of [-1.5, -0.5, 0.5, 1.5])
      part(new BoxGeometry(0.1, 1.0, 0.04), TIMBER_DARK, x, 1.6, z, root);
    part(new BoxGeometry(3.1, 0.1, 0.05), TIMBER_DARK, 0, 1.12, z, root);
    part(new BoxGeometry(3.1, 0.1, 0.05), TIMBER_DARK, 0, 2.08, z, root);
    for (const x of [-1.0, 1.0])
      part(new BoxGeometry(0.08, 1.15, 0.04), TIMBER_DARK, x, 1.6, z, root, {
        rotation: [0, 0, x > 0 ? 0.75 : -0.75],
      });
  }
  for (const x of [-1.0, 1.0]) {
    part(new BoxGeometry(0.42, 0.42, 0.05), 0x3a2a1c, x, 1.6, 1.24, root);
    part(new BoxGeometry(0.18, 0.44, 0.04), team, x - 0.3, 1.6, 1.25, root);
    part(new BoxGeometry(0.18, 0.44, 0.04), team, x + 0.3, 1.6, 1.25, root);
  }
  part(gableRoof(3.6, 1.1, 2.9), 0x7a3e2a, 0, 2.08, 0, root);
  part(new BoxGeometry(0.7, 1.05, 0.06), DOOR, 0, 0.53, 1.17, root);
  // Big crossed-pickaxe sign on a team board over the door, team awning below.
  crossedPicks(root, team, 2.55, 1.25);
  part(new BoxGeometry(1.2, 0.05, 0.45), team, 0, 1.15, 1.38, root, { rotation: [0.3, 0, 0] });
  part(new BoxGeometry(1.2, 0.1, 0.04), shade(team, 0.65), 0, 1.03, 1.58, root);
  part(new BoxGeometry(0.5, 2.7, 0.5), STONE_DARK, 1.2, 1.9, -0.95, root);
  // Work yard: anvil on a stump, quench barrel, ore heap with gold glints.
  part(new CylinderGeometry(0.2, 0.24, 0.45, 8), TIMBER_DARK, -1.3, 0.225, 1.35, root);
  part(new BoxGeometry(0.42, 0.14, 0.2), IRON, -1.3, 0.52, 1.35, root);
  barrel(root, 1.4, 1.35);
  for (let i = 0; i < 9; i++)
    part(
      new DodecahedronGeometry(0.12 - (i % 3) * 0.02, 0),
      i % 4 === 0 ? GOLD : ORE_GRAY,
      0.75 + (i % 3) * 0.16,
      0.1 + Math.floor(i / 3) * 0.08,
      1.3 + (i % 2) * 0.12,
      root,
    );
  return { root };
}

function forgeHeadframe(team: number): WorkshopModel {
  const root = new Group();
  // A compact stone forge on the left, a tall timber headframe over the shaft on the right.
  part(new BoxGeometry(2.0, 1.5, 2.2), STONE, -0.8, 0.75, 0, root);
  planks(root, 2.0, 0.5, -0.8, 1.75, 1.06);
  part(gableRoof(2.4, 0.95, 2.6), SHINGLE, -0.8, 1.5, 0, root);
  part(new BoxGeometry(0.12, 0.08, 2.65), team, -0.8, 2.47, 0, root);
  part(new BoxGeometry(0.65, 1.15, 0.06), DOOR, -0.8, 0.58, 1.11, root);
  part(new BoxGeometry(0.45, 2.9, 0.45), STONE_DARK, -1.45, 1.45, -0.85, root);
  part(new BoxGeometry(0.3, 0.22, 0.06), 0xff8a2a, -1.45, 0.38, -0.6, root, { glow: true });
  // Shaft collar of timber and the headframe above it.
  part(new BoxGeometry(1.1, 0.25, 1.1), TIMBER_DARK, 1.15, 0.12, -0.3, root);
  part(new BoxGeometry(0.75, 0.05, 0.75), 0x140e0a, 1.15, 0.26, -0.3, root);
  headframe(root, team, 1.15, -0.3, 3.0);
  // Team banner, a cart at the shaft, ore and gold heaped by the collar.
  hangingBanner(root, team, -0.1, 1.35, 1.11, 0.4, 0.8);
  cartOnRails(root, 1.15, 0.95, 0);
  for (let i = 0; i < 6; i++)
    part(
      new DodecahedronGeometry(0.11, 0),
      i % 3 === 0 ? GOLD : ORE_GRAY,
      1.65 + (i % 2) * 0.15,
      0.1 + Math.floor(i / 2) * 0.07,
      -1.25 + (i % 3) * 0.12,
      root,
    );
  lantern(root, 0.3, 1.4);
  return { root };
}

// ---------------------------------------------------------------- round 3
// Your Timbered forge with more wood, a little smaller, a detailed shingle
// roof, and a busier mining yard (cart, rock heaps, picks, lantern).

const PLASTER = 0xe8dcc0;
const ROOF_RED = 0x7a3e2a;

/** A gable roof (ridge along z) with shingle courses, a ridge beam and bargeboards. */
function shingleRoof(
  parent: Group,
  team: number,
  x: number,
  y: number,
  w: number,
  h: number,
  d: number,
): void {
  part(gableRoof(w, h, d), ROOF_RED, x, y, 0, parent);
  const rw = w / 2;
  const slope = Math.atan2(h, rw);
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      // Course lines only: no shadows of their own (they'd read as black stripes).
      part(
        new BoxGeometry(0.05, 0.018, d + 0.02),
        shade(ROOF_RED, i % 2 ? 0.86 : 0.93),
        x + side * rw * (1 - t),
        y + h * t + 0.015,
        0,
        parent,
        {
          rotation: [0, 0, -side * slope],
        },
      ).castShadow = false;
    }
    // Bargeboards along both gable edges.
    const len = Math.hypot(rw, h);
    for (const z of [d / 2 + 0.03, -d / 2 - 0.03])
      part(new BoxGeometry(len, 0.1, 0.05), TIMBER_DARK, x + side * rw * 0.5, y + h * 0.5 + 0.04, z, parent, {
        rotation: [0, 0, -side * slope],
      });
  }
  part(new BoxGeometry(0.12, 0.12, d + 0.1), TIMBER_DARK, x, y + h, 0, parent);
  for (const z of [d / 2 + 0.06, -d / 2 - 0.06])
    part(new ConeGeometry(0.07, 0.22, 5), team, x, y + h + 0.14, z, parent);
}

/**
 * The timbered mine house, `w` wide (x) and `d` deep, door at +z: stone
 * plinth, plank-clad ground floor, jettied half-timbered upper floor with
 * team shutters, shingle roof and a chimney.
 */
function timberedHouse(parent: Group, team: number, x: number, w: number, d: number): void {
  const plinth = 0.4;
  part(new BoxGeometry(w + 0.1, plinth, d + 0.1), STONE, x, plinth / 2, 0, parent);
  for (let i = 0; i < 8; i++)
    part(
      new BoxGeometry(0.26, 0.12, 0.03),
      STONE_DARK,
      x - w / 2 + 0.25 + ((i * 0.37) % (w - 0.4)),
      0.1 + (i % 3) * 0.11,
      d / 2 + 0.06,
      parent,
    );
  // Ground floor: a core clad in planks on all four sides.
  const g0 = plinth;
  const g1 = 1.15;
  part(new BoxGeometry(w, g1 - g0, d), TIMBER, x, (g0 + g1) / 2, 0, parent);
  for (const z of [d / 2 + 0.02, -d / 2 - 0.02]) planks(parent, w, g1 - g0, x, (g0 + g1) / 2, z);
  for (const sx of [w / 2 + 0.02, -w / 2 - 0.02]) planks(parent, d, g1 - g0, x + sx, (g0 + g1) / 2, 0, false);
  for (const sx of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2])
      part(new BoxGeometry(0.13, g1 - g0 + 0.05, 0.13), TIMBER_DARK, x + sx, (g0 + g1) / 2, z, parent);
  // Jettied upper floor: plaster between dark timbers, crosses in the end panels.
  const uw = w + 0.16;
  const ud = d + 0.2;
  const u0 = g1;
  const u1 = 1.95;
  const um = (u0 + u1) / 2;
  part(new BoxGeometry(uw + 0.06, 0.1, ud + 0.06), TIMBER_DARK, x, u0, 0, parent);
  part(new BoxGeometry(uw, u1 - u0, ud), PLASTER, x, um, 0, parent);
  const n = 4;
  for (const z of [ud / 2 + 0.01, -ud / 2 - 0.01]) {
    for (let i = 0; i <= n; i++)
      part(new BoxGeometry(0.09, u1 - u0, 0.04), TIMBER_DARK, x - uw / 2 + (i * uw) / n, um, z, parent);
    part(new BoxGeometry(uw, 0.08, 0.05), TIMBER_DARK, x, u1 - 0.04, z, parent);
    for (const i of [0, 3]) {
      const cx = x - uw / 2 + ((i + 0.5) * uw) / n;
      for (const r of [0.7, -0.7])
        part(new BoxGeometry(0.06, 0.95, 0.04), TIMBER_DARK, cx, um, z, parent, { rotation: [0, 0, r] });
    }
  }
  for (const sx of [uw / 2 + 0.01, -uw / 2 - 0.01]) {
    for (const z of [-ud / 4, ud / 4])
      part(new BoxGeometry(0.04, u1 - u0, 0.09), TIMBER_DARK, x + sx, um, z, parent);
    part(new BoxGeometry(0.04, 0.07, ud * 0.9), TIMBER_DARK, x + sx, um, 0, parent, {
      rotation: [0.6, 0, 0],
    });
  }
  // Upper windows with team shutters (front).
  for (const wx of [-uw / 2 + (1.5 * uw) / n, -uw / 2 + (2.5 * uw) / n]) {
    part(new BoxGeometry(0.3, 0.32, 0.03), 0x2e231a, x + wx, um, ud / 2 + 0.03, parent);
    part(new BoxGeometry(0.36, 0.04, 0.08), TIMBER_DARK, x + wx, um - 0.18, ud / 2 + 0.04, parent);
    for (const side of [-1, 1])
      part(new BoxGeometry(0.14, 0.34, 0.03), team, x + wx + side * 0.23, um, ud / 2 + 0.04, parent);
  }
  // Gable fill (planks) and the roof.
  part(gableRoof(uw, 0.85, ud), PLANK, x, u1, 0, parent);
  shingleRoof(parent, team, x, u1 - 0.12, uw + 0.42, 1.0, ud + 0.38);
  // Door with frame and straps, a step, the picks sign on the gable.
  const fz = d / 2 + 0.05;
  for (const sx of [-0.33, 0.33])
    part(new BoxGeometry(0.09, 0.78, 0.06), TIMBER_DARK, x + sx, g0 + 0.39, fz, parent);
  part(new BoxGeometry(0.76, 0.09, 0.07), TIMBER_DARK, x, g0 + 0.8, fz, parent);
  part(new BoxGeometry(0.58, 0.74, 0.03), DOOR, x, g0 + 0.37, fz, parent);
  for (const y of [0.18, 0.56]) part(new BoxGeometry(0.5, 0.04, 0.04), IRON, x, g0 + y, fz + 0.01, parent);
  part(new BoxGeometry(0.8, 0.12, 0.3), STONE_DARK, x, 0.06, d / 2 + 0.25, parent);
  const sign = pivot(parent, x, 0, 0);
  crossedPicks(sign, team, 2.35, ud / 2 + 0.06);
  // Chimney at the back.
  part(new BoxGeometry(0.36, 2.6, 0.36), STONE_DARK, x + w / 2 - 0.35, 1.3, -d / 2 + 0.1, parent);
  part(new BoxGeometry(0.44, 0.08, 0.44), STONE, x + w / 2 - 0.35, 2.62, -d / 2 + 0.1, parent);
}

/** A heap of ore with a few gold glints. */
function oreHeap(parent: Group, x: number, z: number, count: number, size = 0.13): void {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const ring = i < 6 ? 0.18 : 0.08;
    part(
      new DodecahedronGeometry(size - (i % 3) * 0.02, 0),
      i % 5 === 2 ? GOLD : i % 2 ? ORE_GRAY : STONE_DARK,
      x + Math.cos(a) * ring,
      size * 0.7 + (i < 6 ? 0 : 0.12),
      z + Math.sin(a) * ring,
      parent,
      { rotation: [a, a * 0.7, 0] },
    );
  }
}

function timberedMineworks(team: number): WorkshopModel {
  const root = new Group();
  timberedHouse(root, team, -0.2, 2.3, 1.7);
  cartOnRails(root, 1.35, 0.6, 0);
  oreHeap(root, -1.45, 1.25, 9);
  oreHeap(root, 0.75, 1.3, 7, 0.1);
  pickRack(root, -1.42, -0.2, Math.PI / 2);
  lantern(root, 0.95, 1.45);
  barrel(root, 1.55, -0.9);
  oreCrate(root, 1.5, -0.35, 0.3);
  return { root };
}

function timberedLeanTo(team: number): WorkshopModel {
  const root = new Group();
  timberedHouse(root, team, -0.55, 2.0, 1.6);
  // A timber lean-to on the right: posts, a sloped plank roof, an ore sorting table, sacks.
  const lx = 1.15;
  for (const z of [-0.75, 0.75]) part(new BoxGeometry(0.1, 1.4, 0.1), TIMBER_DARK, lx + 0.55, 0.7, z, root);
  part(new BoxGeometry(0.1, 0.1, 1.7), TIMBER_DARK, lx + 0.55, 1.4, 0, root);
  const roof = pivot(root, lx, 1.55, 0);
  roof.rotation.z = -0.32;
  // Boards running down the slope, with dark seams between them.
  part(new BoxGeometry(1.25, 0.04, 1.75), PLANK, 0, 0, 0, roof);
  for (let z = -0.75; z <= 0.76; z += 0.25)
    part(new BoxGeometry(1.26, 0.045, 0.02), TIMBER_DARK, 0, 0.002, z, roof);
  part(new BoxGeometry(0.06, 0.07, 1.8), TIMBER_DARK, -0.6, 0.03, 0, roof);
  part(new BoxGeometry(0.9, 0.06, 0.5), PLANK, lx, 0.65, -0.35, root);
  for (const tx of [-0.38, 0.38])
    for (const tz of [-0.55, -0.15])
      part(new BoxGeometry(0.06, 0.62, 0.06), TIMBER_DARK, lx + tx, 0.31, tz, root);
  oreHeap(root, lx - 0.1, -0.35, 5, 0.07);
  for (let i = 0; i < 3; i++)
    part(new SphereGeometry(0.15, 7, 5), 0xc9b48a, lx - 0.25 + i * 0.25, 0.14, 0.45, root, {
      scale: [1, 0.85, 1],
    });
  cartOnRails(root, 0.25, 1.25, Math.PI / 2);
  oreHeap(root, -1.5, 1.25, 9);
  oreHeap(root, 1.55, 1.3, 6, 0.1);
  pickRack(root, -1.62, -0.2, Math.PI / 2);
  lantern(root, -0.95, 1.3);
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
  {
    id: 'forge-mineworks',
    name: 'Stone Forge · Mine Works',
    description:
      'Your Stone Forge with plank-clad gables, a headframe over a shaft, an ore cart on rails, a pick rack, a lantern and team trim.',
    round: 2,
    build: forgeMineworks,
  },
  {
    id: 'forge-timbered',
    name: 'Stone Forge · Timbered',
    description:
      'Stone ground floor, half-timbered upper floor with team shutters, big crossed-pickaxe sign, anvil, quench barrel, ore heap.',
    round: 2,
    build: forgeTimbered,
  },
  {
    id: 'forge-headframe',
    name: 'Stone Forge · Headframe',
    description:
      'A compact forge beside a tall timber mine headframe with a team-colored winding wheel, cart and ore at the shaft.',
    round: 2,
    build: forgeHeadframe,
  },
  {
    id: 'timbered-mineworks',
    name: 'Timbered · Mine Works',
    description:
      'Your Timbered forge, smaller and woodier: plank-clad ground floor, crossed timbers, shingle roof with bargeboards, ore cart, rock heaps, pick rack, lantern.',
    round: 3,
    build: timberedMineworks,
  },
  {
    id: 'timbered-lean-to',
    name: 'Timbered · Lean-to',
    description:
      'The timbered mine house with a plank lean-to over an ore sorting table and sacks, a cart on rails across the yard and heaps of rock.',
    round: 3,
    build: timberedLeanTo,
  },
  {
    id: 'ready-mine',
    name: 'Ready-made Mine',
    description:
      'A finished mine entrance model (KayKit, free CC0) in our palette, a stone pile, a barrow, pit props and the banner beside it. A try of building on finished models.',
    round: 4,
    build: readyMine,
  },
  {
    id: 'mine-yard',
    name: 'Mine Yard',
    description:
      "The Woodcutters' Timber Yard recipe for the mine: a fenced yard, a new building each level and miners at work. I a prospector's tent and a shaft with its windlass turning, a miner at the rock face; II the mine entrance (ready-made), a barrow and stone; III a stamp mill thumping ore, an ore cart; IV the mine on a stone footing, a tool smithy corner (anvil, picks, whetstone) and the banner; V a smith at work, crates of ore, a lantern. The fence grows: rope, wattle, rails, palisade, stone.",
    round: 5,
    levels: 5,
    build: mineYard,
  },
  {
    id: 'prospectors-lodge',
    name: "Prospectors' Lodge",
    description:
      'Where miners learn to find and judge ore (no smithing: that gets its own building later): maps weighted on a survey table with a prospector reading them (I), a test pit with its windlass turning (II), shelves of ore samples (III), survey poles flagging a vein and a surveyor walking the line (IV), an assayer at his scales (V); a tent, then a cottage, then the bigger house.',
    round: 6,
    levels: 5,
    build: prospectorsLodge,
  },
  {
    id: 'prospectors-camp',
    name: "Prospectors' Camp",
    description:
      'Prospectors’ Lodge again on a yard half as big again (your note: "too cramped… not a big fan of this house… missing mine carts"): no house, a work shed that grows instead: a ridge tent and a fire (I), a bark lean-to over the ore-sorting bench (II), an open plank shed with the sample shelves (III), a lofted shed with the team band (IV), a stone-footed assay shed under slate, its furnace chimney smoking (V). Rails run across the yard from the headframe to the ore heap, mine carts going back and forth on them (a barrow at I, one cart at II, two tracks and two carts from III, a spare cart at V), the heap growing; the survey table and poles at the front, the pick rack, the headframe growing at the back.',
    round: 9,
    levels: 5,
    build: (team) => prospectorsYard(team, 'camp'),
  },
  {
    id: 'ore-tipple',
    name: 'Ore Tipple',
    description:
      'The same bigger yard built round the carts: they come out at the headframe’s landing and run on a timber trestle, taller each level (on the ground at I, then 0.45, 0.9, 1.3, 1.65 m, two carts at V), to an ore bin on legs that drops the ore down a chute onto the growing heap, a roof over the bin and the team band along the trestle from IV. A tool lean-to and the sorting bench at the back, a man on the landing, a sorter at the heap; no house.',
    round: 9,
    levels: 5,
    build: (team) => prospectorsYard(team, 'tipple'),
  },
  {
    id: 'quarry-office',
    name: 'Quarry Office',
    description:
      'A practice quarry face across the back, cut a step deeper each level, wedges driven into it, a quarryman with his pick (I), cut blocks stacked (II), sheerlegs lifting a block (III), a carrier walking stone out (IV); the office a shed, then a cottage (III), slate at V.',
    round: 6,
    levels: 5,
    build: quarryOffice,
  },
  {
    id: 'mine-adit',
    name: 'Mine Adit',
    description:
      'Prospector’s Lodge and Quarry Office’s idea as a real mine: a hillside of big boulders across the back with a tunnel driven into it, its supports growing each level (two crude props in a rough hole → a squared timber set and a plank track with a barrow → a lined tunnel of sets, rails and an ore cart running out → a stone-arched portal and a headframe with its wheel turning → a dressed portal with the banner and lanterns). Down the left side the tool wall: two picks on a post growing into a roofed rack of picks, wedges and sledges with a grindstone turning. A miner at the face, a carrier, a sorter at the ore heap, a stone office at V. No smithing.',
    round: 7,
    levels: 5,
    build: mineAdit,
  },
];
