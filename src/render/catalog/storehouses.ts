/**
 * Storehouse options: extra storage the player fills with the resources
 * they choose. Every option keeps its walls and props inside the sim
 * footprint (3.6 x 3.0 m, `BUILDING_DEFS.storehouse`), has its door on +z
 * and shows the team color. Stored goods show as piles that grow with the
 * amount kept (logs, cut stone, gold sacks), so you can read it at a glance.
 */
import { craneStore } from './craneStore';
import { BoxGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry } from 'three';
import type { ResourceType, Stockpile } from '../../sim/types';
import { part, pivot, shade } from '../models/modelKit';
import { gableRoof, hangingBanner, pennant } from './townHalls';
import type { VariantMeta } from './types';
import { Kit } from './levelKit';
import { tradeSign } from './signs';
import { barrel, shed } from './workshops';
import { BAY_SLOTS, STADDLE_SLOTS, STORE_SLOTS, staddleGranary, storeBays, storeYard } from './workYards';

export interface StorehouseModel {
  root: Group;
  /** Shows piles for what's stored (per resource, `stock / capacity`). */
  setStock(stock: Stockpile, capacity: Stockpile): void;
  /** Shows the props for the resources it keeps (a lumber rack, a stone crane…), if the style has them. */
  setFocus?(resources: readonly ResourceType[]): void;
  /** Looks that grow with the level on their own (the store yard): Storehouse Growth is skipped. */
  setLevel?(level: number, upgrading: boolean): void;
}

export interface StorehouseVariant extends VariantMeta {
  build(teamColor: number): StorehouseModel;
}

const PLANK = 0xa8763f;
const TIMBER = 0x8a5e36;
const TIMBER_DARK = 0x5c3b22;
const STONE = 0x9d978c;
const STONE_DARK = 0x7d786f;
const SHINGLE = 0x6e4a2e;
const THATCH = 0xcfa75a;
const LOG = 0x6b4a2f;
const CUT_STONE = 0xb4afa5;
const SACK = 0xc9b48a;
const GOLD = 0xf2c23a;

const LOG_GEO = new CylinderGeometry(0.12, 0.12, 0.6, 7);
const BLOCK_GEO = new BoxGeometry(0.34, 0.22, 0.26);
const SACK_GEO = new SphereGeometry(0.17, 7, 5);

/** Where each resource's pile sits (local x, z, rotation), per variant. */
type PileSpots = Record<ResourceType, [number, number, number]>;

/** A spot a pile can stand on (local x, z, rotation). */
export type PileSlot = readonly [number, number, number];

/** Items in one full pile: 4-3-2-1. */
const PER_PILE = 10;
const PILE_LAYOUT: readonly [number, number][] = [
  [-0.27, 0],
  [-0.09, 0],
  [0.09, 0],
  [0.27, 0],
  [-0.18, 1],
  [0, 1],
  [0.18, 1],
  [-0.09, 2],
  [0.09, 2],
  [0, 3],
];

/**
 * Stored goods as piles across the yard (user: "a visual way to show how
 * much wood is stored, like more piles, and for upgraded even more").
 * Every slot can hold a pile of each resource; the slots are shared out
 * among the resources the building keeps (a Wood Store uses them all).
 * Piles fill one after another: an item stands for at least `perItem`
 * units, so a bigger (upgraded) store fills more piles before it's full.
 */
export function stockPiles(root: Group, slots: readonly PileSlot[]): StorehouseModel['setStock'] {
  const piles = slots.map(([x, z, rot]) => {
    const g = pivot(root, x, 0, z);
    g.rotation.y = rot;
    const items: Record<ResourceType, Mesh[]> = { wood: [], stone: [], gold: [] };
    for (const r of ['wood', 'stone', 'gold'] as const)
      PILE_LAYOUT.forEach(([lx, layer], i) => {
        const mesh =
          r === 'wood'
            ? part(LOG_GEO, i % 3 ? LOG : 0x4f3622, lx, 0.12 + layer * 0.21, 0, g, {
                rotation: [Math.PI / 2, 0, 0],
              })
            : r === 'stone'
              ? part(BLOCK_GEO, i % 2 ? CUT_STONE : STONE, lx * 1.25, 0.11 + layer * 0.22, 0, g, {
                  scale: [0.6, 1, 1],
                })
              : part(SACK_GEO, SACK, lx, 0.15 + layer * 0.22, 0, g, { scale: [0.62, 0.85, 0.9] });
        mesh.visible = false;
        if (r === 'gold') part(new SphereGeometry(0.05, 5, 4), GOLD, 0, 0.13, 0, mesh);
        items[r].push(mesh);
      });
    return items;
  });
  return (stock, capacity) => {
    const kept = (['wood', 'stone', 'gold'] as const).filter((r) => capacity[r] > 0 || stock[r] > 0);
    // Deal the slots out in turn among what it keeps.
    piles.forEach((pile) => {
      for (const r of ['wood', 'stone', 'gold'] as const) for (const m of pile[r]) m.visible = false;
    });
    kept.forEach((r, k) => {
      const mine = piles.filter((_, i) => i % kept.length === k);
      const cap = Math.max(capacity[r], stock[r]);
      const perItem = Math.max(10, cap / Math.max(1, mine.length * PER_PILE));
      let left = Math.ceil(stock[r] / perItem);
      for (const pile of mine) {
        pile[r].forEach((m, i) => (m.visible = i < left));
        left -= PER_PILE;
        if (left <= 0) break;
      }
    });
  };
}

/** Piles near each resource's spot (two per resource, side by side), for the round 1 looks. */
function piles(root: Group, spots: PileSpots): StorehouseModel['setStock'] {
  const slots: PileSlot[] = [];
  for (const r of ['wood', 'stone', 'gold'] as const) {
    const [x, z, rot] = spots[r];
    slots.push([x, z, rot], [x + Math.cos(rot) * 0.0, z - 0.45, rot]);
  }
  return stockPiles(root, slots);
}

// ---------------------------------------------------------------- options

function timberBarn(team: number): StorehouseModel {
  const root = new Group();
  const barn = pivot(root, 0, 0, -0.45);
  shed(barn, { w: 3.2, d: 2.0, h: 1.9, wall: PLANK, roof: SHINGLE, roofH: 1.1 });
  // Wide barn doors, braced with a team-painted cross.
  part(new BoxGeometry(1.3, 1.5, 0.06), TIMBER_DARK, 0, 0.75, 0.58, root);
  part(new BoxGeometry(1.5, 0.1, 0.07), team, 0, 0.75, 0.62, root, { rotation: [0, 0, 0.75] });
  part(new BoxGeometry(1.5, 0.1, 0.07), team, 0, 0.75, 0.62, root, { rotation: [0, 0, -0.75] });
  pennant(root, team, 0, 2.95, -1.2, 0.9);
  return {
    root,
    setStock: piles(root, { wood: [-1.25, 0.9, 0.3], stone: [1.25, 0.9, -0.3], gold: [0.0, 0.95, 0] }),
  };
}

function stoneStore(team: number): StorehouseModel {
  const root = new Group();
  const house = pivot(root, 0, 0, -0.5);
  shed(house, { w: 3.3, d: 1.9, h: 1.7, wall: STONE, roof: 0x7a3e2a, roofH: 1.0 });
  for (let i = 0; i < 8; i++) {
    part(
      new BoxGeometry(0.36, 0.2, 0.05),
      STONE_DARK,
      -1.3 + (i % 4) * 0.85,
      0.35 + Math.floor(i / 4) * 0.7,
      0.47,
      root,
    );
  }
  hangingBanner(root, team, 1.05, 1.6, 0.48, 0.45, 0.8);
  // A low stone wall closes the yard in front.
  part(new BoxGeometry(0.25, 0.45, 1.0), STONE_DARK, -1.65, 0.22, 1.0, root);
  part(new BoxGeometry(0.25, 0.45, 1.0), STONE_DARK, 1.65, 0.22, 1.0, root);
  return { root, setStock: piles(root, { wood: [-1.0, 0.9, 0], stone: [1.0, 0.9, 0], gold: [0, 0.95, 0] }) };
}

function openShed(team: number): StorehouseModel {
  const root = new Group();
  // A roof on posts: the goods are stored underneath, in plain sight.
  part(new BoxGeometry(3.5, 0.1, 2.9), STONE_DARK, 0, 0.05, 0, root);
  for (const x of [-1.65, 0, 1.65]) {
    for (const z of [-1.35, 1.35]) part(new BoxGeometry(0.14, 2.0, 0.14), TIMBER_DARK, x, 1.0, z, root);
  }
  part(gableRoof(3.9, 0.9, 3.2), team, 0, 2.0, 0, root);
  part(gableRoof(3.95, 0.1, 3.24), shade(team, 0.65), 0, 1.97, 0, root);
  barrel(root, 1.5, -1.1);
  return {
    root,
    setStock: piles(root, { wood: [-1.0, -0.4, 0], stone: [0.9, -0.3, 0], gold: [0, 0.75, 0] }),
  };
}

function palisadeYard(team: number): StorehouseModel {
  const root = new Group();
  // Sharpened-log fence around a yard, a small hut at the back.
  for (let i = 0; i < 13; i++) {
    const x = -1.7 + i * 0.283;
    part(new CylinderGeometry(0.08, 0.09, 1.2, 6), LOG, x, 0.6, -1.4, root);
    part(new CylinderGeometry(0.0, 0.08, 0.2, 6), LOG, x, 1.3, -1.4, root);
  }
  for (const x of [-1.72, 1.72]) {
    for (let i = 0; i < 9; i++) {
      const z = -1.4 + i * 0.3;
      if (z > 1.1) continue;
      part(new CylinderGeometry(0.08, 0.09, 1.2, 6), LOG, x, 0.6, z, root);
      part(new CylinderGeometry(0.0, 0.08, 0.2, 6), LOG, x, 1.3, z, root);
    }
  }
  const hut = pivot(root, -0.9, 0, -0.75);
  shed(hut, { w: 1.4, d: 1.1, h: 1.4, wall: TIMBER, roof: THATCH, roofH: 0.8, overhang: 0.15 });
  pennant(root, team, 1.72, 1.4, 1.1, 1.0);
  return {
    root,
    setStock: piles(root, { wood: [0.8, -0.6, 0], stone: [0.8, 0.6, 0], gold: [-0.7, 0.75, 0] }),
  };
}

function logStore(team: number): StorehouseModel {
  const root = new Group();
  const house = pivot(root, 0, 0, -0.4);
  shed(house, { w: 3.0, d: 2.1, h: 1.8, wall: TIMBER, roof: SHINGLE, roofH: 1.1 });
  for (let i = 0; i < 6; i++) {
    for (const x of [-1.52, 1.52]) {
      for (const z of [-1.45, 0.65])
        part(new CylinderGeometry(0.09, 0.09, 0.18, 6), TIMBER_DARK, x, 0.15 + i * 0.29, z, root, {
          rotation: [0, 0, Math.PI / 2],
        });
    }
  }
  part(new BoxGeometry(0.9, 0.3, 0.05), team, 0, 1.55, 0.67, root);
  return {
    root,
    setStock: piles(root, { wood: [-1.2, 0.9, 0.2], stone: [1.2, 0.9, -0.2], gold: [0.1, 0.95, 0] }),
  };
}

// ---------------------------------------------------------------- round 2
// Your Palisade Yard with more detail, and its contents follow what it
// keeps (you choose Wood / Stone / Gold Store when you build it).

const IRON = 0x5d6368;
const GOLD_TRIM = 0xd7b04a;

/** Sharpened log palisade around the back and sides, with uneven heights. */
function palisadeRing(root: Group, h = 1.25): void {
  const post = (x: number, z: number, i: number): void => {
    const ph = h + ((i * 7) % 5) * 0.05;
    part(new CylinderGeometry(0.08, 0.095, ph, 6), i % 3 ? LOG : 0x5e4028, x, ph / 2, z, root);
    part(new CylinderGeometry(0.0, 0.085, 0.22, 6), 0xa8763f, x, ph + 0.11, z, root);
  };
  let i = 0;
  for (let x = -1.7; x <= 1.71; x += 0.26) post(x, -1.42, i++);
  for (const x of [-1.72, 1.72]) for (let z = -1.16; z <= 0.95; z += 0.26) post(x, z, i++);
  // Binding rails inside.
  part(new BoxGeometry(3.4, 0.06, 0.06), WOOD_DARK_RAIL, 0, 0.75, -1.32, root);
  for (const x of [-1.62, 1.62]) part(new BoxGeometry(0.06, 0.06, 2.3), WOOD_DARK_RAIL, x, 0.75, -0.2, root);
}
const WOOD_DARK_RAIL = 0x4f3622;

/** Gate posts with a lintel, team banners and a sign showing what's kept. */
function gate(root: Group, team: number): Group {
  for (const x of [-0.75, 0.75]) {
    part(new CylinderGeometry(0.11, 0.12, 1.9, 6), LOG, x, 0.95, 1.3, root);
    part(new BoxGeometry(0.34, 0.75, 0.03), team, x, 1.3, 1.43, root);
    part(new BoxGeometry(0.34, 0.06, 0.04), GOLD_TRIM, x, 0.92, 1.44, root);
  }
  part(new BoxGeometry(1.8, 0.16, 0.18), WOOD_DARK_RAIL, 0, 1.92, 1.3, root);
  const sign = pivot(root, 0, 1.62, 1.42);
  part(new BoxGeometry(0.62, 0.36, 0.05), 0xa8763f, 0, 0, 0, sign);
  return sign;
}

/** The resource emblem on the gate sign: a log end, a cut block, or a coin. */
function signEmblems(sign: Group): Record<ResourceType, Group> {
  const wood = pivot(sign, 0, 0, 0.04);
  part(new CylinderGeometry(0.12, 0.12, 0.03, 10), 0xdcbc8a, 0, 0, 0, wood, {
    rotation: [Math.PI / 2, 0, 0],
  });
  part(new CylinderGeometry(0.05, 0.05, 0.035, 8), 0x8a5e36, 0, 0, 0, wood, {
    rotation: [Math.PI / 2, 0, 0],
  });
  const stone = pivot(sign, 0, 0, 0.04);
  part(new BoxGeometry(0.26, 0.17, 0.03), 0xb4afa5, 0, 0, 0, stone);
  part(new BoxGeometry(0.26, 0.02, 0.035), 0x7d786f, 0, 0, 0, stone);
  const gold = pivot(sign, 0, 0, 0.04);
  part(new CylinderGeometry(0.11, 0.11, 0.03, 12), GOLD, 0, 0, 0, gold, { rotation: [Math.PI / 2, 0, 0] });
  return { wood, stone, gold };
}

/** Props for each kept resource, inside the yard. */
function focusProps(root: Group, team: number): Record<ResourceType, Group> {
  // Wood: an A-frame log rack and a chopping block with an axe in it.
  const wood = pivot(root, 0, 0, 0);
  for (const z of [-0.95, -0.35]) {
    part(new BoxGeometry(0.08, 1.0, 0.08), WOOD_DARK_RAIL, 1.25, 0.5, z, wood, { rotation: [0, 0, 0.2] });
    part(new BoxGeometry(0.08, 1.0, 0.08), WOOD_DARK_RAIL, 0.65, 0.5, z, wood, { rotation: [0, 0, -0.2] });
  }
  for (let i = 0; i < 7; i++)
    part(
      new CylinderGeometry(0.1, 0.1, 0.85, 7),
      i % 2 ? LOG : 0x4f3622,
      0.95 + ((i % 3) - 1) * 0.2,
      0.12 + Math.floor(i / 3) * 0.19,
      -0.65,
      wood,
      { rotation: [Math.PI / 2, 0, 0] },
    );
  part(new CylinderGeometry(0.22, 0.25, 0.4, 9), 0x6b4a2f, -0.3, 0.2, 0.55, wood);
  part(new BoxGeometry(0.03, 0.5, 0.03), WOOD_DARK_RAIL, -0.3, 0.6, 0.55, wood, { rotation: [0, 0, 0.5] });
  part(new BoxGeometry(0.04, 0.12, 0.14), 0xa3abb2, -0.42, 0.43, 0.55, wood);
  // Stone: dressed blocks and a small timber crane with a hanging block.
  const stone = pivot(root, 0, 0, 0);
  for (let i = 0; i < 8; i++)
    part(
      new BoxGeometry(0.36, 0.22, 0.26),
      i % 2 ? CUT_STONE : STONE,
      0.75 + (i % 3) * 0.4,
      0.11 + Math.floor(i / 3) * 0.23,
      -0.75,
      stone,
    );
  part(new BoxGeometry(0.12, 1.9, 0.12), WOOD_DARK_RAIL, -0.2, 0.95, 0.3, stone);
  part(new BoxGeometry(1.1, 0.1, 0.1), WOOD_DARK_RAIL, 0.25, 1.85, 0.3, stone);
  part(new BoxGeometry(0.06, 0.6, 0.06), WOOD_DARK_RAIL, 0.0, 1.6, 0.3, stone, { rotation: [0, 0, 0.8] });
  part(new CylinderGeometry(0.01, 0.01, 0.8, 4), 0xc9b48a, 0.7, 1.45, 0.3, stone);
  part(new BoxGeometry(0.3, 0.2, 0.24), CUT_STONE, 0.7, 0.95, 0.3, stone);
  part(new BoxGeometry(0.6, 0.08, 0.35), WOOD_DARK_RAIL, -0.9, 0.55, 0.6, stone);
  for (const x of [-1.15, -0.65]) part(new BoxGeometry(0.07, 0.5, 0.07), WOOD_DARK_RAIL, x, 0.27, 0.6, stone);
  // Gold: iron-bound chests under a team canopy, and a guard booth.
  const gold = pivot(root, 0, 0, 0);
  for (const [x, z] of [
    [0.75, -0.85],
    [1.25, -0.6],
    [0.95, -0.25],
  ] as const) {
    part(new BoxGeometry(0.42, 0.3, 0.3), 0x6b4a2f, x, 0.15, z, gold);
    part(new BoxGeometry(0.44, 0.05, 0.32), IRON, x, 0.31, z, gold);
    part(new BoxGeometry(0.06, 0.32, 0.31), IRON, x, 0.15, z, gold);
  }
  for (const x of [0.45, 1.55]) {
    for (const z of [-1.1, 0.05])
      part(new CylinderGeometry(0.04, 0.04, 1.4, 5), WOOD_DARK_RAIL, x, 0.7, z, gold);
  }
  part(new BoxGeometry(1.25, 0.05, 1.3), team, 1.0, 1.42, -0.52, gold, { rotation: [0.08, 0, 0] });
  part(new BoxGeometry(1.27, 0.12, 0.04), GOLD_TRIM, 1.0, 1.35, 0.13, gold);
  part(new BoxGeometry(0.55, 1.3, 0.55), WOOD_DARK_RAIL, -1.2, 0.65, 0.65, gold);
  part(new BoxGeometry(0.62, 0.08, 0.62), team, -1.2, 1.34, 0.65, gold);
  part(new BoxGeometry(0.3, 0.25, 0.04), 0x2e231a, -1.2, 0.9, 0.93, gold);
  return { wood, stone, gold };
}

/** The open ground of a palisade yard (the keeper's cottage stands back left). */
const YARD_SLOTS: readonly PileSlot[] = [
  [0.95, 0.6, 0],
  [0.35, 0.75, 0],
  [0.95, 0.0, 0],
  [0.35, 0.15, 0],
  [-0.85, 0.5, 0],
  [0.35, -0.45, 0],
  [-0.2, 0.0, 0],
  [-0.85, 0.05, Math.PI / 2],
];

function yardModel(root: Group, team: number, _spots: PileSpots): StorehouseModel {
  const emblems = signEmblems(gate(root, team));
  const props = focusProps(root, team);
  const setStock = stockPiles(root, YARD_SLOTS);
  const setFocus = (resources: readonly ResourceType[]): void => {
    for (const r of ['wood', 'stone', 'gold'] as const) {
      props[r].visible = resources.length === 1 && resources[0] === r;
      emblems[r].visible = resources.length === 1 ? resources[0] === r : r === 'wood';
    }
  };
  setFocus(['wood', 'stone', 'gold']);
  return { root, setStock, setFocus };
}

/**
 * The yard keeper's cottage (door at +z): stone footing, framed log walls,
 * a layered thatch roof with a ridge cap and crossed gable horns, a framed
 * plank door with iron straps, a shuttered window, chimney and lantern.
 */
export function cottage(hut: Group, team: number, chimney = true): void {
  const w = 1.3;
  const d = 1.0;
  const base = 0.16;
  const wallH = 1.05;
  const top = base + wallH;
  part(new BoxGeometry(w + 0.12, base, d + 0.12), STONE, 0, base / 2, 0, hut);
  for (const [x, z] of [
    [-0.5, 0.56],
    [0.15, 0.56],
    [0.71, 0.1],
    [-0.71, -0.3],
  ] as const)
    part(new BoxGeometry(0.2, base * 0.7, 0.04), STONE_DARK, x, base * 0.5, z, hut, {
      rotation: [0, Math.abs(x) > 0.7 ? Math.PI / 2 : 0, 0],
    });
  part(new BoxGeometry(w, wallH, d), TIMBER, 0, base + wallH / 2, 0, hut);
  // Log courses on the long walls, corner posts and a sill beam.
  for (let y = base + 0.18; y < top - 0.05; y += 0.19)
    for (const x of [-w / 2 - 0.01, w / 2 + 0.01])
      part(new BoxGeometry(0.025, 0.03, d), TIMBER_DARK, x, y, 0, hut);
  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2])
      part(new BoxGeometry(0.11, wallH + 0.04, 0.11), TIMBER_DARK, x, base + wallH / 2, z, hut);
  part(new BoxGeometry(w + 0.06, 0.08, d + 0.06), TIMBER_DARK, 0, top, 0, hut);
  // Gable ends: boards with seams.
  const gableH = 0.62;
  part(gableRoof(w, gableH, d), PLANK, 0, top, 0, hut);
  for (const x of [-0.3, 0, 0.3])
    for (const z of [d / 2 + 0.005, -d / 2 - 0.005])
      part(
        new BoxGeometry(0.02, gableH * (1 - Math.abs(x) / (w / 2)) * 0.9, 0.01),
        TIMBER_DARK,
        x,
        top + 0.2,
        z,
        hut,
      );

  // Thatch roof: a deep eave, course lines down each slope, a ridge cap.
  const over = 0.16;
  const rw = w / 2 + over;
  const rh = gableH + over * 0.75;
  const ry = top - over * 0.6;
  part(gableRoof(rw * 2, rh, d + over * 2.2), THATCH, 0, ry, 0, hut);
  const slope = Math.atan2(rh, rw);
  const slopeLen = Math.hypot(rw, rh);
  for (const side of [-1, 1]) {
    for (const t of [0.12, 0.38, 0.62, 0.84]) {
      part(
        new BoxGeometry(0.035, slopeLen * 0.03 + 0.03, d + over * 2.24),
        shade(THATCH, 0.78),
        side * rw * (1 - t),
        ry + rh * t + 0.02,
        0,
        hut,
        {
          rotation: [0, 0, -side * (Math.PI / 2 - slope)],
        },
      );
    }
    // Frayed eave edge.
    part(
      new BoxGeometry(0.06, 0.05, d + over * 2.3),
      shade(THATCH, 0.7),
      side * (rw - 0.02),
      ry + 0.02,
      0,
      hut,
    );
  }
  part(new BoxGeometry(0.16, 0.16, d + over * 2.4), shade(THATCH, 0.65), 0, ry + rh - 0.02, 0, hut, {
    rotation: [0, 0, Math.PI / 4],
  });
  // Crossed gable horns at both ends.
  for (const z of [d / 2 + over * 1.15, -d / 2 - over * 1.15])
    for (const side of [-1, 1])
      part(new BoxGeometry(0.05, 0.42, 0.05), TIMBER_DARK, side * 0.07, ry + rh + 0.08, z, hut, {
        rotation: [0, 0, side * 0.55],
      });

  // Door: frame, planks, iron straps, a step stone.
  const fz = d / 2 + 0.03;
  for (const x of [-0.24, 0.24])
    part(new BoxGeometry(0.07, 0.82, 0.05), TIMBER_DARK, x, base + 0.41, fz, hut);
  part(new BoxGeometry(0.55, 0.07, 0.05), TIMBER_DARK, 0, base + 0.84, fz, hut);
  part(new BoxGeometry(0.41, 0.78, 0.03), 0x5a3a22, 0, base + 0.39, fz, hut);
  for (const x of [-0.1, 0.1]) part(new BoxGeometry(0.008, 0.76, 0.035), 0x3e2716, x, base + 0.39, fz, hut);
  for (const y of [0.2, 0.6]) part(new BoxGeometry(0.36, 0.035, 0.04), IRON, 0.02, base + y, fz + 0.005, hut);
  part(new SphereGeometry(0.025, 6, 4), IRON, 0.15, base + 0.42, fz + 0.03, hut);
  part(new BoxGeometry(0.5, 0.06, 0.24), STONE_DARK, 0, 0.03, d / 2 + 0.2, hut);
  // Window with open shutters on the yard side (+x).
  const wx = w / 2 + 0.02;
  part(new BoxGeometry(0.03, 0.26, 0.3), 0x2e231a, wx, base + 0.62, 0.05, hut);
  part(new BoxGeometry(0.06, 0.04, 0.38), TIMBER_DARK, wx + 0.02, base + 0.47, 0.05, hut);
  for (const side of [-1, 1])
    part(new BoxGeometry(0.02, 0.28, 0.15), team, wx + 0.06, base + 0.62, 0.05 + side * 0.24, hut, {
      rotation: [0, side * 0.6, 0],
    });
  // Chimney through the back of the roof, and a lantern by the door.
  if (chimney) {
    part(new BoxGeometry(0.24, 1.0, 0.24), STONE, -0.32, top + 0.25, -0.22, hut);
    part(new BoxGeometry(0.3, 0.06, 0.3), STONE_DARK, -0.32, top + 0.78, -0.22, hut);
  }
  part(new BoxGeometry(0.03, 0.03, 0.16), IRON, 0.33, base + 0.9, fz + 0.06, hut);
  part(new BoxGeometry(0.07, 0.1, 0.07), 0xffcf6a, 0.33, base + 0.82, fz + 0.13, hut, { glow: true });
  part(new BoxGeometry(0.09, 0.02, 0.09), IRON, 0.33, base + 0.88, fz + 0.13, hut);
  barrel(hut, 0.85, 0.32);
}

/**
 * Your Palisade Yard, grown (user, eighth lab batch: "this is still better and needs to evolve
 * better, find the element here too and make it a bit bigger"): drawn 1.22× bigger, and it grows
 * by itself through five levels: the fence (stakes and rope → the palisade → a taller one with
 * pennants → on a stone footing → a stone wall), the store house (the cottage → with a lean-to
 * store → a two-storey timber store → a stone store under slate), and from III a sack hoist
 * swinging by the house. A sack sign hangs out over the corner (the store's mark at any level).
 */
function palisadeYardDetailed(team: number): StorehouseModel {
  const outer = new Group();
  const root = new Group();
  root.scale.setScalar(1.22);
  outer.add(root);
  part(new BoxGeometry(3.3, 0.04, 2.6), 0x8a7350, 0, 0.02, -0.15, root);
  const levels: Group[] = [];
  for (let lv = 1; lv <= 5; lv++) {
    const g = new Group();
    levels.push(g);
    root.add(g);
    // The fence.
    if (lv === 1) {
      for (let x = -1.7; x <= 1.71; x += 0.42)
        part(new CylinderGeometry(0.04, 0.05, 0.8, 5), LOG, x, 0.4, -1.42, g);
      for (const x of [-1.72, 1.72])
        for (let z = -1.0; z <= 0.95; z += 0.42)
          part(new CylinderGeometry(0.04, 0.05, 0.8, 5), LOG, x, 0.4, z, g);
      part(new BoxGeometry(3.42, 0.02, 0.02), 0xc9b48a, 0, 0.65, -1.42, g);
      for (const x of [-1.72, 1.72]) part(new BoxGeometry(0.02, 0.02, 2.4), 0xc9b48a, x, 0.65, -0.24, g);
    } else if (lv <= 4) {
      palisadeRing(g, lv === 2 ? 1.25 : 1.45);
      if (lv >= 3) for (const x of [-1.72, 1.72]) pennant(g, team, x, 1.75, -1.42, 0.4);
      if (lv === 4) {
        part(new BoxGeometry(3.5, 0.35, 0.3), STONE, 0, 0.17, -1.42, g);
        for (const x of [-1.72, 1.72]) part(new BoxGeometry(0.3, 0.35, 2.5), STONE, x, 0.17, -0.25, g);
      }
    } else {
      part(new BoxGeometry(3.6, 1.4, 0.3), STONE, 0, 0.7, -1.42, g);
      for (const x of [-1.72, 1.72]) part(new BoxGeometry(0.3, 1.4, 2.5), STONE, x, 0.7, -0.25, g);
      for (let i = 0; i < 9; i++)
        part(new BoxGeometry(0.22, 0.22, 0.32), STONE_DARK, -1.6 + i * 0.4, 1.5, -1.42, g);
      for (const x of [-1.72, 1.72]) hangingBanner(g, team, x + (x < 0 ? 0.17 : -0.17), 1.3, 0.6, 0.3, 0.6);
    }
    // The store house.
    if (lv <= 3) {
      // No chimney and no flag (user's call): the team shows on the shutters and the gate.
      cottage(pivot(g, -0.95, 0, -0.8), team, false);
      if (lv === 3) {
        const lean = pivot(g, -0.05, 0, -1.0);
        part(new BoxGeometry(0.6, 0.9, 0.7), TIMBER, 0, 0.45, 0, lean);
        part(new BoxGeometry(0.75, 0.06, 0.9), THATCH, 0, 0.95, 0, lean, { rotation: [0, 0, -0.3] });
      }
    } else {
      const house = pivot(g, -0.9, 0, -0.75);
      const stone = lv >= 5;
      shed(house, {
        w: 1.55,
        d: 1.15,
        h: 2.0,
        wall: stone ? STONE : TIMBER,
        roof: stone ? 0x56606a : SHINGLE,
        roofH: 0.85,
        overhang: 0.18,
      });
      part(new BoxGeometry(0.4, 0.4, 0.04), 0x2e231a, 0, 1.55, 0.6, house);
      part(new BoxGeometry(0.5, 0.12, 0.05), team, 0, 1.85, 0.6, house);
    }
  }
  // The sack hoist from III: a post and jib by the house, a sack swinging on its rope.
  const hoistKit = new Kit();
  hoistKit.box(0.12, 2.3, 0.12, TIMBER_DARK, 0.2, 1.15, -1.15);
  hoistKit.box(0.95, 0.1, 0.1, TIMBER_DARK, 0.6, 2.25, -1.15);
  hoistKit.box(0.06, 0.6, 0.06, TIMBER_DARK, 0.4, 1.95, -1.15, [0, 0, -0.7]);
  hoistKit.moving(1.0, 2.2, -1.15, { kind: 'swing', axis: 'x', amp: 0.12, period: 3 }, (r) => {
    r.cyl(0.01, 0.9, 0xc9b48a, 0, -0.45, 0, undefined, 3);
    r.add(new SphereGeometry(0.16, 7, 5), 0xc9b48a, [0, -1.0, 0]);
  });
  const hoist = hoistKit.mesh();
  root.add(hoist);
  const sign = new Kit();
  tradeSign(sign, 'sack', { x: 1.75 * 1.22, z: 1.15 * 1.22, height: 3.2, team });
  outer.add(sign.mesh());
  const model = yardModel(root, team, { wood: [0.9, 0.55, 0], stone: [-0.2, -0.1, 0], gold: [0.2, 0.7, 0] });
  const setLevel = (level: number): void => {
    levels.forEach((g, i) => (g.visible = i === Math.min(5, Math.max(1, level)) - 1));
    hoist.visible = level >= 3;
  };
  setLevel(1);
  return { ...model, root: outer, setLevel };
}

function palisadeYardLodge(team: number): StorehouseModel {
  const root = new Group();
  part(new BoxGeometry(3.3, 0.04, 2.6), 0x7e6a4c, 0, 0.02, -0.15, root);
  palisadeRing(root, 1.35);
  // A bigger log lodge at the back-left and a small lookout on posts at the back-right.
  const lodge = pivot(root, -0.85, 0, -0.75);
  shed(lodge, { w: 1.55, d: 1.1, h: 1.45, wall: 0x7a5230, roof: SHINGLE, roofH: 0.8, overhang: 0.18 });
  part(new BoxGeometry(0.4, 0.1, 0.05), team, 0, 1.25, 0.58, lodge);
  for (const x of [1.15, 1.55])
    for (const z of [-1.2, -0.8]) part(new BoxGeometry(0.08, 1.9, 0.08), WOOD_DARK_RAIL, x, 0.95, z, root);
  part(new BoxGeometry(0.6, 0.08, 0.6), TIMBER, 1.35, 1.92, -1.0, root);
  part(new BoxGeometry(0.6, 0.25, 0.04), team, 1.35, 2.05, -0.72, root);
  pennant(root, team, 1.35, 1.95, -1.0, 1.0);
  return yardModel(root, team, { wood: [0.9, 0.55, 0], stone: [-0.2, 0.2, 0], gold: [0.2, 0.75, 0] });
}

export const STOREHOUSE_VARIANTS: readonly StorehouseVariant[] = [
  {
    id: 'timber-barn',
    name: 'Timber Barn',
    description: 'Plank barn with wide doors braced in team colors; goods piled out front.',
    round: 1,
    build: timberBarn,
  },
  {
    id: 'stone-store',
    name: 'Stone Store',
    description: 'Fieldstone storehouse with a tiled roof, team banner and a walled yard.',
    round: 1,
    build: stoneStore,
  },
  {
    id: 'open-shed',
    name: 'Open Shed',
    description: 'A team-colored roof on posts with everything stored underneath, in plain sight.',
    round: 1,
    build: openShed,
  },
  {
    id: 'palisade-yard',
    name: 'Palisade Yard',
    description: 'A fenced yard of sharpened logs with a small thatched hut at the back.',
    round: 1,
    build: palisadeYard,
  },
  {
    id: 'log-store',
    name: 'Log Store',
    description: 'Log-cabin storehouse like your town hall, team sign over the door.',
    round: 1,
    build: logStore,
  },
  {
    id: 'palisade-yard-detailed',
    name: 'Palisade Yard · Detailed',
    description:
      'Your yard, a bit bigger and growing by itself: stakes and rope → the palisade → taller with pennants → on a stone footing → a stone wall; the cottage → with a lean-to → a two-storey timber store → a stone store under slate; a sack hoist swinging from III and a sack sign over the corner. Inside a lumber rack, a stone crane or gold chests, by what it keeps.',
    round: 2,
    levels: 5,
    build: palisadeYardDetailed,
  },
  {
    id: 'palisade-yard-lodge',
    name: 'Palisade Yard · Lodge',
    description:
      'Taller palisade, a log lodge and a team lookout; contents and gate sign follow what it keeps.',
    round: 2,
    build: palisadeYardLodge,
  },
  {
    id: 'store-yard',
    name: 'Store Yard',
    description:
      'The Timber Yard recipe for the storehouse: a fenced store yard whose piles of wood, stone and gold fill as the store fills, a new store building each level (a tent, a shed, the house, on a stone footing, under slate), a porter carrying from the first day, a barrow (II), barrels and crates (III), a hoist swinging a sack up to the loft and the banner (IV), someone sweeping (V). It grows on its own, so Storehouse Growth doesn’t apply to it.',
    round: 3,
    levels: 5,
    build: storeYardStore,
  },
  {
    id: 'staddle-granary',
    name: 'Staddle Granary',
    description:
      'A store raised on staddle stones (stone mushrooms that keep it dry and the rats out), a log crib at I, a boarded granary from II that grows wider each level, plastered at IV, slate at V, a ladder up to its door; a porter carrying, a barrow (II); goods piled in the yard as it fills. It grows by itself (Storehouse Growth doesn’t apply).',
    round: 3,
    levels: 5,
    build: staddleStore,
  },
  {
    id: 'store-bays',
    name: 'Store Bays',
    description:
      'A row of open store bays across the back, one more each level (two at I, five at IV), goods piled in each bay as it fills, stone posts at IV, slate at V; a porter carrying, a labourer stacking (III). It grows by itself (Storehouse Growth doesn’t apply).',
    round: 3,
    levels: 5,
    build: bayStore,
  },
  {
    id: 'crane-store',
    name: 'Crane Store',
    description:
      'Store Bays and the original’s crane together: a row of open bays across the back, one more each level (two at I, five at V, a loft over them from III), and in front the crane that lifts the goods in, a new and bigger one each level: sheerlegs with a sack swinging, a jib crane on a post turning a crate, a hoist tower with its beam over the loft door, a jib on a stone plinth swinging timber up, a treadwheel crane with its wheel turning. Piles fill the bays as the store fills; a porter from I, a loader from III. It grows on its own, so Storehouse Growth doesn’t apply to it.',
    round: 4,
    levels: 5,
    build: craneStore,
  },
  {
    id: 'crane-store-tower',
    name: 'Crane Store: Tower Crane',
    description:
      'Crane Store done again (your note: "the crane looks meh, please improve, and improve more in general"): the yard 1.22x bigger, and one crane at the front right that grows every level instead of a new small one each time: sheerlegs over a windlass (I), a derrick on guy ropes swinging its boom (II), a post crane worked by a treadwheel at its foot (III), a crane house on a stone footing turning with its jib, the wheel turning inside (IV), a round stone crane tower with a turning timber cab under a slate cone and a long jib (V). The load rises and falls on the rope.',
    round: 9,
    levels: 5,
    build: (team) => craneStore(team, 'tower'),
  },
  {
    id: 'crane-store-gantry',
    name: 'Crane Store: Gantry',
    description:
      'Crane Store with a gantry along the front of the bays, the yard 1.22x bigger: a log beam on two A-frames lifting a sack (I), squared frames with a trolley that runs the length of the beam carrying its crate (II), a third frame and a windlass with a winchman (III), a narrow shingle roof the whole length on stone feet (IV), stone piers, slate and a second trolley (V).',
    round: 9,
    levels: 5,
    build: (team) => craneStore(team, 'gantry'),
  },
];

/** Store Yard (workYards.ts) with its piles of goods. */
function storeYardStore(team: number): StorehouseModel {
  const m = storeYard(team);
  return { ...m, setStock: stockPiles(m.root, STORE_SLOTS) };
}

/** Staddle Granary (workYards.ts) with its piles of goods. */
function staddleStore(team: number): StorehouseModel {
  const m = staddleGranary(team);
  return { ...m, setStock: stockPiles(m.root, STADDLE_SLOTS) };
}

/** Store Bays (workYards.ts) with goods piled in the bays. */
function bayStore(team: number): StorehouseModel {
  const m = storeBays(team);
  return { ...m, setStock: stockPiles(m.root, BAY_SLOTS) };
}
