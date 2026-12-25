/**
 * Forester's Lodge options: the forester plants saplings around the lodge
 * and tends the trees nearby so they grow faster. Every option keeps its
 * walls and props inside the sim footprint (3.6 x 3.0 m,
 * `BUILDING_DEFS.forester`), has its door on the +z side and shows the team
 * color. A seedling nursery or planting gear tells it apart from a house.
 */
import { nurseryGrove } from './nurseryGrove';
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { part, pivot, shade } from '../models/modelKit';
import { cottage } from './storehouses';
import { gableRoof, pennant } from './townHalls';
import type { VariantMeta } from './types';
import { groveKeeper, nurseryYard, wardensNursery } from './workYards';

export interface ForesterModel {
  root: Group;
  /** Looks that grow with the building's level (the work yards). */
  setLevel?(level: number, upgrading: boolean): void;
}

export interface ForesterVariant extends VariantMeta {
  build(teamColor: number): ForesterModel;
}

const LOG = 0x7a5232;
const LOG_DARK = 0x5a3b24;
const PLANK = 0xa8763f;
const TIMBER_DARK = 0x4f3622;
const SHINGLE = 0x6a4a30;
const TURF = 0x5f8a3a;
const SOIL = 0x5a4026;
const STONE = 0x9d978c;
const LEAF = [0x3f6e32, 0x4f8238, 0x5c8f3e] as const;
const IRON = 0x5d6368;
const DOOR = 0x3e2a1a;
const PLASTER = 0xe8dcc0;
const BARK_ROOF = 0x7a5c44;
const MOSS = 0x6f9a3e;
const CLAY = 0xb5643c;
const CAN = 0x7d8f96;
const FLOWERS = [0xe8c442, 0xb36ad0, 0xf0f0e6] as const;

/** A seedling: a thin stem and a little cone of leaves. */
function seedling(parent: Group, x: number, z: number, h: number, i: number): void {
  part(new CylinderGeometry(0.012, 0.018, h * 0.5, 4), LOG_DARK, x, h * 0.25, z, parent);
  part(new ConeGeometry(h * 0.28, h * 0.7, 6), LEAF[i % 3] ?? LEAF[0], x, h * 0.62, z, parent);
}

/** A fenced bed of tilled soil with rows of seedlings (the forester's nursery). */
function nursery(parent: Group, x: number, z: number, w: number, d: number, rows = 3, fence = true): void {
  const g = pivot(parent, x, 0, z);
  part(new BoxGeometry(w, 0.08, d), SOIL, 0, 0.04, 0, g);
  // Furrows.
  for (let r = 0; r < rows; r++) {
    const rz = (r - (rows - 1) / 2) * (d / rows);
    part(new BoxGeometry(w * 0.9, 0.03, 0.06), shade(SOIL, 0.75), 0, 0.085, rz, g);
    const per = Math.max(2, Math.floor(w / 0.32));
    for (let k = 0; k < per; k++) {
      const sx = (k - (per - 1) / 2) * (w / per);
      seedling(g, sx, rz, 0.22 + ((k + r) % 3) * 0.06, k + r);
    }
  }
  if (!fence) return;
  for (const side of [-1, 1]) {
    part(new BoxGeometry(w + 0.1, 0.035, 0.035), PLANK, 0, 0.3, (side * (d + 0.08)) / 2, g);
    part(new BoxGeometry(0.035, 0.035, d + 0.1), PLANK, (side * (w + 0.08)) / 2, 0.3, 0, g);
  }
  for (const [px, pz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    part(
      new BoxGeometry(0.05, 0.38, 0.05),
      TIMBER_DARK,
      (px * (w + 0.08)) / 2,
      0.19,
      (pz * (d + 0.08)) / 2,
      g,
    );
}

/** A chopping block with an axe stuck in it. */
function choppingBlock(parent: Group, x: number, z: number): void {
  part(new CylinderGeometry(0.2, 0.22, 0.32, 8), LOG, x, 0.16, z, parent);
  part(new CylinderGeometry(0.19, 0.19, 0.01, 8), 0xdcbc8a, x, 0.325, z, parent);
  const axe = pivot(parent, x + 0.05, 0.33, z);
  axe.rotation.set(0, 0.5, -0.5);
  part(new CylinderGeometry(0.018, 0.022, 0.55, 5), TIMBER_DARK, 0, 0.27, 0, axe);
  part(new BoxGeometry(0.16, 0.1, 0.03), 0x8e969c, -0.06, 0.02, 0, axe);
}

/** A spade and a rake leaning on a wall (+z face at `z`). */
function tools(parent: Group, x: number, z: number): void {
  const spade = pivot(parent, x, 0, z);
  spade.rotation.x = -0.2;
  part(new CylinderGeometry(0.018, 0.02, 0.95, 5), PLANK, 0, 0.55, 0, spade);
  part(new BoxGeometry(0.16, 0.22, 0.02), IRON, 0, 0.1, 0, spade);
  const rake = pivot(parent, x + 0.22, 0, z);
  rake.rotation.x = -0.18;
  part(new CylinderGeometry(0.015, 0.018, 1.0, 5), PLANK, 0, 0.5, 0, rake);
  part(new BoxGeometry(0.3, 0.04, 0.04), TIMBER_DARK, 0, 1.0, 0, rake);
}

/** Saplings in baskets, ready to plant out. */
function saplingBaskets(parent: Group, x: number, z: number, n = 3): void {
  for (let i = 0; i < n; i++) {
    const bx = x + i * 0.34;
    part(new CylinderGeometry(0.13, 0.1, 0.18, 8), 0xb08850, bx, 0.09, z, parent);
    part(new TorusGeometry(0.13, 0.015, 4, 10), shade(0xb08850, 0.75), bx, 0.18, z, parent, {
      rotation: [Math.PI / 2, 0, 0],
    });
    seedling(pivot(parent, bx, 0.15, z), 0, 0, 0.42, i);
  }
}

/** A team board with a green tree on it: the forester's sign. */
function treeSign(parent: Group, team: number, x: number, y: number, z: number): void {
  const g = pivot(parent, x, y, z);
  part(new BoxGeometry(0.5, 0.5, 0.04), team, 0, 0, 0, g);
  part(new BoxGeometry(0.54, 0.04, 0.05), TIMBER_DARK, 0, -0.26, 0, g);
  part(new ConeGeometry(0.15, 0.3, 6), LEAF[1], 0, 0.04, 0.04, g);
  part(new BoxGeometry(0.04, 0.08, 0.02), LOG_DARK, 0, -0.14, 0.04, g);
}

/** Log walls (courses on every side) with corner posts. */
function logWalls(parent: Group, w: number, d: number, h: number, y = 0): void {
  part(new BoxGeometry(w, h, d), LOG, 0, y + h / 2, 0, parent);
  for (let cy = y + 0.12; cy < y + h; cy += 0.17) {
    for (const s of [-1, 1]) {
      part(new BoxGeometry(0.03, 0.035, d + 0.08), LOG_DARK, (s * (w + 0.02)) / 2, cy, 0, parent);
      part(new BoxGeometry(w + 0.08, 0.035, 0.03), LOG_DARK, 0, cy, (s * (d + 0.02)) / 2, parent);
    }
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      part(
        new CylinderGeometry(0.07, 0.07, h + 0.1, 6),
        LOG_DARK,
        (sx * w) / 2,
        y + h / 2,
        (sz * d) / 2,
        parent,
      );
}

/** A door on the +z wall at `z`. */
function door(parent: Group, x: number, z: number, h = 0.95): void {
  part(new BoxGeometry(0.5, h, 0.04), DOOR, x, h / 2, z, parent);
  for (const y of [0.25, h - 0.25]) part(new BoxGeometry(0.4, 0.03, 0.05), IRON, x, y, z + 0.005, parent);
}

/** Shingled gable roof over a w x d house, ridge along x (gables to the sides). */
function shingleRoof(parent: Group, w: number, d: number, y: number, rise: number, color = SHINGLE): void {
  const roof = pivot(parent, 0, y, 0);
  roof.rotation.y = Math.PI / 2;
  part(gableRoof(d + 0.4, rise, w + 0.35), color, 0, 0, 0, roof);
  const half = d / 2 + 0.2;
  const slope = Math.atan2(rise, half);
  for (const side of [-1, 1])
    for (const t of [0.2, 0.45, 0.7])
      part(
        new BoxGeometry(0.03, 0.03, w + 0.37),
        shade(color, 0.8),
        side * half * (1 - t),
        rise * t + 0.015,
        0,
        roof,
        {
          rotation: [0, 0, -side * (Math.PI / 2 - slope)],
          castShadow: false,
        },
      );
  part(new BoxGeometry(0.1, 0.1, w + 0.45), shade(color, 0.7), 0, rise, 0, roof, {
    rotation: [0, 0, Math.PI / 4],
  });
}

// ---------------------------------------------------------------- variants

function logLodge(team: number): ForesterModel {
  const root = new Group();
  const house = pivot(root, -0.45, 0, -0.35);
  logWalls(house, 1.9, 1.5, 1.15);
  shingleRoof(house, 1.9, 1.5, 1.15, 0.85);
  door(house, 0.3, 0.77);
  // Porch roof on posts over the door.
  part(new BoxGeometry(1.0, 0.05, 0.55), SHINGLE, 0.3, 1.2, 1.0, house, { rotation: [0.2, 0, 0] });
  for (const x of [-0.12, 0.72])
    part(new CylinderGeometry(0.04, 0.04, 1.15, 5), LOG_DARK, x, 0.58, 1.22, house);
  treeSign(house, team, -0.45, 0.85, 0.79);
  nursery(root, 1.15, 0.2, 0.9, 1.5, 3);
  choppingBlock(root, -1.35, 1.05);
  pennant(root, team, 1.6, 0, -1.25, 2.1);
  return { root };
}

function nurseryCottage(team: number): ForesterModel {
  const root = new Group();
  cottage(pivot(root, -0.85, 0, -0.55), team);
  nursery(root, 0.95, -0.2, 1.25, 1.9, 4);
  saplingBaskets(root, -1.4, 0.95, 3);
  // Watering can.
  part(new CylinderGeometry(0.1, 0.11, 0.2, 8), 0x7d8a8e, 0.1, 0.1, 1.2, root);
  part(new CylinderGeometry(0.015, 0.02, 0.22, 5), 0x7d8a8e, 0.24, 0.17, 1.2, root, {
    rotation: [0, 0, -0.9],
  });
  pennant(root, team, -1.7, 0, -1.35, 2.1);
  return { root };
}

function turfHut(team: number): ForesterModel {
  const root = new Group();
  const hut = pivot(root, -0.3, 0, -0.4);
  // Low stone footing, plank walls, a grass-grown turf roof.
  part(new BoxGeometry(2.1, 0.25, 1.6), STONE, 0, 0.125, 0, hut);
  part(new BoxGeometry(2.0, 0.85, 1.5), PLANK, 0, 0.67, 0, hut);
  for (let x = -0.9; x <= 0.91; x += 0.3)
    part(new BoxGeometry(0.012, 0.85, 1.52), shade(PLANK, 0.75), x, 0.67, 0, hut, { castShadow: false });
  shingleRoof(hut, 2.0, 1.5, 1.1, 0.7, TURF);
  // Tufts on the turf.
  for (let i = 0; i < 9; i++)
    part(
      new DodecahedronGeometry(0.09, 0),
      LEAF[i % 3] ?? LEAF[0],
      -0.9 + i * 0.23,
      1.5 - (i % 2) * 0.22,
      i % 2 ? 0.4 : -0.35,
      hut,
      {
        scale: [1, 0.6, 1],
      },
    );
  door(hut, 0.35, 0.77, 0.8);
  treeSign(hut, team, -0.5, 0.8, 0.77);
  // Woodpile under the eave, saw horse, sapling baskets.
  for (let i = 0; i < 6; i++)
    part(
      new CylinderGeometry(0.09, 0.09, 1.2, 6),
      i % 2 ? LOG : LOG_DARK,
      -1.25,
      0.1 + Math.floor(i / 3) * 0.17,
      -0.85 + (i % 3) * 0.19 + Math.floor(i / 3) * 0.09,
      root,
      {
        rotation: [0, 0, Math.PI / 2],
      },
    );
  const saw = pivot(root, 1.2, 0, 0.9);
  for (const s of [-1, 1]) {
    part(new BoxGeometry(0.04, 0.6, 0.04), TIMBER_DARK, s * 0.3, 0.3, 0.1, saw, { rotation: [0.35, 0, 0] });
    part(new BoxGeometry(0.04, 0.6, 0.04), TIMBER_DARK, s * 0.3, 0.3, -0.1, saw, { rotation: [-0.35, 0, 0] });
  }
  part(new CylinderGeometry(0.08, 0.08, 0.9, 6), LOG, 0, 0.55, 0, saw, { rotation: [0, 0, Math.PI / 2] });
  saplingBaskets(root, 0.4, 1.15, 3);
  nursery(root, 1.3, -0.6, 0.7, 1.1, 2, false);
  pennant(root, team, -1.6, 0, 0.6, 2.1);
  return { root };
}

function timberFrame(team: number): ForesterModel {
  const root = new Group();
  const house = pivot(root, -0.55, 0, -0.45);
  part(new BoxGeometry(1.8, 1.25, 1.4), PLASTER, 0, 0.625, 0, house);
  // Timber framing: posts, a mid rail, braces.
  for (const x of [-0.9, -0.3, 0.3, 0.9])
    for (const z of [-0.71, 0.71]) part(new BoxGeometry(0.08, 1.25, 0.04), TIMBER_DARK, x, 0.625, z, house);
  for (const z of [-0.71, 0.71]) {
    part(new BoxGeometry(1.84, 0.07, 0.05), TIMBER_DARK, 0, 0.62, z, house);
    part(new BoxGeometry(1.84, 0.08, 0.05), TIMBER_DARK, 0, 1.24, z, house);
    part(new BoxGeometry(0.06, 0.75, 0.04), TIMBER_DARK, -0.6, 0.93, z, house, { rotation: [0, 0, 0.75] });
  }
  for (const x of [-0.91, 0.91]) part(new BoxGeometry(0.05, 0.07, 1.44), TIMBER_DARK, x, 0.62, 0, house);
  shingleRoof(house, 1.8, 1.4, 1.25, 0.95);
  door(house, 0.4, 0.73);
  // Window with team shutters.
  part(new BoxGeometry(0.32, 0.3, 0.03), 0x2e231a, -0.35, 0.85, 0.73, house);
  for (const s of [-1, 1]) part(new BoxGeometry(0.16, 0.3, 0.02), team, -0.35 + s * 0.25, 0.85, 0.74, house);
  // A signpost by the path.
  part(new CylinderGeometry(0.04, 0.05, 1.35, 5), TIMBER_DARK, 1.55, 0.67, 1.2, root);
  treeSign(root, team, 1.55, 1.05, 1.26);
  // Potted seedlings along the front and a young tree staked by the door.
  for (let i = 0; i < 4; i++) {
    const px = 0.55 + i * 0.3;
    part(new CylinderGeometry(0.09, 0.07, 0.14, 7), 0xa0573a, px, 0.07, 0.85, root);
    seedling(pivot(root, px, 0.12, 0.85), 0, 0, 0.3 + (i % 2) * 0.08, i);
  }
  const young = pivot(root, 1.35, 0, -0.3);
  part(new CylinderGeometry(0.035, 0.05, 0.9, 5), LOG_DARK, 0, 0.45, 0, young);
  part(new ConeGeometry(0.32, 0.9, 7), LEAF[0], 0, 1.15, 0, young);
  part(new ConeGeometry(0.24, 0.6, 7), LEAF[2], 0, 1.5, 0, young);
  part(new CylinderGeometry(0.02, 0.02, 1.1, 4), PLANK, 0.12, 0.55, 0, young);
  tools(root, -1.55, 0.35);
  return { root };
}

/** How a Woodland Shelter shows whose it is (no flags: the user prefers it built in). */
type TeamMark = 'awning' | 'ribbons' | 'board';

function woodlandShelter(team: number): ForesterModel {
  return woodlandShelterMarked(team, 'awning');
}

function woodlandShelterMarked(team: number, mark: TeamMark): ForesterModel {
  const root = new Group();
  // Open shelter: four log posts and a bark-covered lean roof over a potting bench.
  const shelter = pivot(root, -0.35, 0, -0.35);
  for (const [x, z, h] of [
    [-1.05, -0.75, 1.98],
    [1.05, -0.75, 1.98],
    [-1.05, 0.75, 1.55],
    [1.05, 0.75, 1.55],
  ] as const)
    part(new CylinderGeometry(0.07, 0.08, h, 6), LOG_DARK, x, h / 2, z, shelter);
  const roof = pivot(shelter, 0, 1.76, 0);
  roof.rotation.x = 0.27;
  part(new BoxGeometry(2.4, 0.07, 1.9), BARK_ROOF, 0, 0, 0, roof);
  for (let x = -1.1; x <= 1.11; x += 0.22)
    part(new BoxGeometry(0.1, 0.03, 1.92), shade(BARK_ROOF, x % 0.44 < 0.2 ? 0.8 : 1.1), x, 0.05, 0, roof, {
      castShadow: false,
    });
  // Moss and fern growing on the old bark.
  for (const [x, z, s] of [
    [-0.7, -0.5, 1],
    [0.4, 0.3, 0.8],
    [0.85, -0.6, 0.7],
    [-0.2, 0.7, 0.9],
  ] as const)
    part(new DodecahedronGeometry(0.16 * s, 0), MOSS, x, 0.07, z, roof, { scale: [1.3, 0.35, 1] });
  // Potting bench with trays of seedlings.
  part(new BoxGeometry(1.6, 0.06, 0.5), PLANK, 0, 0.75, -0.45, shelter);
  for (const x of [-0.72, 0.72])
    part(new BoxGeometry(0.06, 0.75, 0.45), TIMBER_DARK, x, 0.375, -0.45, shelter);
  // Red clay pots of seedlings on the bench, and a blue-grey watering can.
  for (let i = 0; i < 6; i++) {
    part(new CylinderGeometry(0.07, 0.055, 0.1, 7), CLAY, -0.6 + i * 0.24, 0.83, -0.45, shelter);
    seedling(pivot(shelter, -0.6 + i * 0.24, 0.86, -0.45), 0, 0, 0.26, i);
  }
  part(new CylinderGeometry(0.08, 0.09, 0.16, 8), CAN, 0.62, 0.86, -0.3, shelter);
  part(new CylinderGeometry(0.012, 0.016, 0.2, 5), CAN, 0.74, 0.9, -0.3, shelter, { rotation: [0, 0, -0.9] });
  // A small bark-roofed store at the back and a sapling cart.
  part(new BoxGeometry(0.8, 0.8, 0.6), LOG, 1.25, 0.4, -1.1, root);
  part(new BoxGeometry(0.95, 0.06, 0.75), 0x6e5440, 1.25, 0.84, -1.1, root, { rotation: [0.2, 0, 0] });
  const cart = pivot(root, 0.95, 0, 0.95);
  cart.rotation.y = -0.35;
  part(new BoxGeometry(0.75, 0.25, 0.5), PLANK, 0, 0.4, 0, cart);
  // Side boards: team-painted for the 'ribbons' look, plain wood otherwise.
  for (const s of [-1, 1])
    part(
      new BoxGeometry(0.77, 0.12, 0.02),
      mark === 'ribbons' ? team : shade(PLANK, 0.8),
      0,
      0.42,
      s * 0.26,
      cart,
    );
  for (const s of [-1, 1])
    part(new CylinderGeometry(0.2, 0.2, 0.05, 10), TIMBER_DARK, s * 0.3, 0.2, 0.28, cart, {
      rotation: [Math.PI / 2, 0, 0],
    });
  for (let i = 0; i < 4; i++) seedling(pivot(cart, -0.25 + i * 0.17, 0.5, 0), 0, 0, 0.38, i);
  part(new SphereGeometry(0.05, 6, 4), IRON, -0.45, 0.42, 0, cart);
  choppingBlock(root, -1.45, 0.95);
  tools(root, 0.9, -0.55);
  nursery(root, -0.55, 1.05, 1.0, 0.55, 2, false);
  // Wildflowers along the nursery and a few stepping stones to the bench.
  for (let i = 0; i < 8; i++)
    part(
      new SphereGeometry(0.045, 5, 4),
      FLOWERS[i % 3] ?? FLOWERS[0],
      -1.1 + i * 0.16,
      0.12,
      1.42 + (i % 2) * 0.06,
      root,
    );
  for (const [x, z] of [
    [0.1, 0.55],
    [-0.15, 0.95],
    [0.05, 1.35],
  ] as const)
    part(new CylinderGeometry(0.16, 0.18, 0.04, 7), STONE, x, 0.02, z, root);
  teamMark(root, shelter, team, mark);
  return { root };
}

/** The team's color, built into the shelter instead of on a flag. */
function teamMark(root: Group, shelter: Group, team: number, mark: TeamMark): void {
  switch (mark) {
    case 'awning': {
      // A dyed cloth valance along the low front eave, scalloped at the bottom.
      const eave = pivot(shelter, 0, 1.53, 0.86);
      part(new BoxGeometry(2.3, 0.2, 0.03), team, 0, 0, 0, eave);
      for (let i = 0; i < 9; i++)
        part(new ConeGeometry(0.08, 0.1, 4), team, -1.04 + i * 0.26, -0.14, 0, eave, {
          rotation: [Math.PI, 0, 0],
        });
      part(new BoxGeometry(2.32, 0.03, 0.04), shade(team, 0.6), 0, 0.1, 0.005, eave);
      break;
    }
    case 'ribbons':
      // Dyed ribbons tied round the front posts, tails fluttering.
      for (const x of [-1.05, 1.05]) {
        part(new CylinderGeometry(0.085, 0.085, 0.12, 8), team, x, 1.05, 0.75, shelter);
        part(new BoxGeometry(0.05, 0.35, 0.015), team, x + 0.06, 0.85, 0.83, shelter, {
          rotation: [0.25, 0, 0.2],
        });
      }
      break;
    case 'board': {
      // A carved board on the store's front, a green tree on the team color.
      const sign = pivot(root, 1.25, 0.45, -0.79);
      part(new BoxGeometry(0.5, 0.42, 0.04), team, 0, 0, 0, sign);
      part(new BoxGeometry(0.56, 0.05, 0.05), TIMBER_DARK, 0, 0.23, 0, sign);
      part(new BoxGeometry(0.56, 0.05, 0.05), TIMBER_DARK, 0, -0.23, 0, sign);
      part(new ConeGeometry(0.13, 0.26, 6), LEAF[1], 0, 0.03, 0.04, sign);
      part(new BoxGeometry(0.035, 0.07, 0.02), LOG_DARK, 0, -0.13, 0.04, sign);
      break;
    }
  }
}

export const FORESTER_VARIANTS: readonly ForesterVariant[] = [
  {
    id: 'log-lodge',
    name: 'Log Lodge',
    description: 'Log cabin with a shingle roof and porch, a fenced seedling nursery and a chopping block.',
    round: 1,
    build: logLodge,
  },
  {
    id: 'nursery-cottage',
    name: 'Nursery Cottage',
    description:
      'The thatched cottage of your storehouse beside a big nursery bed, baskets of saplings ready to plant.',
    round: 1,
    build: nurseryCottage,
  },
  {
    id: 'turf-hut',
    name: 'Turf Hut',
    description:
      'Plank hut with a grass-grown turf roof, woodpile under the eave, saw horse and sapling baskets.',
    round: 1,
    build: turfHut,
  },
  {
    id: 'timber-frame',
    name: 'Timbered House',
    description:
      'Timber-framed house with team shutters, potted seedlings out front and a young tree staked by the door.',
    round: 1,
    build: timberFrame,
  },
  {
    id: 'woodland-shelter',
    name: 'Woodland Shelter',
    description:
      'Open bark-roofed shelter with moss, clay pots on the potting bench, a team-dyed cloth along the eave, a sapling cart, wildflowers.',
    round: 1,
    build: woodlandShelter,
  },
  {
    id: 'woodland-shelter-ribbons',
    name: 'Woodland Shelter · Ribbons',
    description: 'The same shelter; team ribbons tied round the front posts and a team-painted sapling cart.',
    round: 2,
    build: (team) => woodlandShelterMarked(team, 'ribbons'),
  },
  {
    id: 'woodland-shelter-board',
    name: 'Woodland Shelter · Carved Board',
    description: "The same shelter; a carved team board with the forester's tree on the store.",
    round: 2,
    build: (team) => woodlandShelterMarked(team, 'board'),
  },
  {
    id: 'nursery-yard',
    name: 'Nursery Yard',
    description:
      'The Timber Yard recipe for the forester: a fenced tree nursery. Seedbeds fill the yard a row a level, the saplings taller the longer it stands; someone watering from the first day. I a tent; II a cottage and the well; III a cart of saplings to plant out; IV the bigger lodge, a seed store with sacks, beehives; V slate, a second hand digging. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 3,
    levels: 5,
    build: nurseryYard,
  },
  {
    id: 'wardens-nursery',
    name: "Warden's Nursery",
    description:
      "The forest warden's lodge with a nursery that fills and grows: seedbeds of young trees (taller each level, a second bed at III), a gardener watering (I), a cart of saplings to plant out (II), the well (III), someone carrying saplings round (IV); a tent, then a cottage, slate at V.",
    round: 4,
    levels: 5,
    build: wardensNursery,
  },
  {
    id: 'grove-keeper',
    name: 'Grove Keeper',
    description:
      'A young tree planted in the middle of the yard that grows with the levels (a sapling at I, a tall tree at V) in a ring of stones, the keeper watering seedlings in pots beside it, a lean-to (I–II), then a small hut (III), beehives (IV), slate (V).',
    round: 4,
    levels: 5,
    build: groveKeeper,
  },
  {
    id: 'nursery-grove',
    name: 'Nursery Grove',
    description:
      'Woodland Shelter in three looks, each its own style, all about growing trees: I the bark lean-to over the potting bench, seedlings in pots, a first row planted out and watered; II a turf-roofed log hut, cold frames under straw, beds of seedlings, saplings and young trees, a water barrel, saplings carried out; III a timber-framed lodge with an antler sign, young trees in wattle guards, a well with its bucket going, cones drying on a rack, a young grove at the back. Levels IV and V keep the third look.',
    round: 5,
    levels: 3,
    build: nurseryGrove,
  },
  {
    id: 'nursery-grove-roomy',
    name: 'Nursery Grove: Roomy',
    description:
      'Nursery Grove on a bigger plot (your note: "too cramped, make it a bit bigger"): the same three looks, every station and the space between them half again as big as the first drawing, the people their own size, so the beds, the well and the lodge stand apart with paths between.',
    round: 9,
    levels: 3,
    build: (team) => nurseryGrove(team, 1.5),
  },
  {
    id: 'nursery-grove-rows',
    name: 'Nursery Grove: Garden Rows',
    description:
      'Nursery Grove’s stations as they are on a yard a quarter bigger, the new ground along both sides laid out in seedling beds in a line, more each level (three a side at I, seven at III), the young plants taller from III, a gardener walking the rows.',
    round: 9,
    levels: 3,
    build: (team) => nurseryGrove(team, 1.28, 1.6, true),
  },
];
