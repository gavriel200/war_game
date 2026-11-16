/**
 * Storehouse options: extra storage the player fills with the resources
 * they choose. Every option keeps its walls and props inside the sim
 * footprint (3.6 x 3.0 m, `BUILDING_DEFS.storehouse`), has its door on +z
 * and shows the team color. Stored goods show as piles that grow with the
 * amount kept (logs, cut stone, gold sacks), so you can read it at a glance.
 */
import { BoxGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry } from 'three';
import type { ResourceType, Stockpile } from '../../sim/types';
import { part, pivot, shade } from '../models/modelKit';
import { gableRoof, hangingBanner, pennant } from './townHalls';
import type { VariantMeta } from './types';
import { barrel, shed } from './workshops';

export interface StorehouseModel {
  root: Group;
  /** Shows piles for what's stored (per resource, `stock / capacity`). */
  setStock(stock: Stockpile, capacity: Stockpile): void;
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

/**
 * Three piles (logs, stone blocks, gold sacks) of up to 6 items each,
 * shown in proportion to how full that resource is.
 */
function piles(root: Group, spots: PileSpots): StorehouseModel['setStock'] {
  const items: Record<ResourceType, Mesh[]> = { wood: [], stone: [], gold: [] };
  const layout: [number, number, number][] = [
    [-0.2, 0, 0],
    [0.2, 0, 0],
    [0, 0, 0.28],
    [-0.1, 1, 0.14],
    [0.12, 1, 0.12],
    [0, 2, 0.14],
  ];
  for (const r of ['wood', 'stone', 'gold'] as const) {
    const [x, z, rot] = spots[r];
    const g = pivot(root, x, 0, z);
    g.rotation.y = rot;
    layout.forEach(([lx, layer, lz], i) => {
      const mesh =
        r === 'wood'
          ? part(LOG_GEO, i % 2 ? LOG : 0x4f3622, lx, 0.12 + layer * 0.22, lz, g, {
              rotation: [Math.PI / 2, 0, 0],
            })
          : r === 'stone'
            ? part(BLOCK_GEO, i % 2 ? CUT_STONE : STONE, lx, 0.11 + layer * 0.22, lz, g)
            : part(SACK_GEO, SACK, lx, 0.15 + layer * 0.24, lz, g, { scale: [1, 0.85, 1] });
      mesh.visible = false;
      items[r].push(mesh);
      // A glint of gold on top of each sack.
      if (r === 'gold') part(new SphereGeometry(0.06, 5, 4), GOLD, 0, 0.13, 0, mesh);
    });
  }
  return (stock, capacity) => {
    for (const r of ['wood', 'stone', 'gold'] as const) {
      const cap = capacity[r];
      const shown = cap > 0 ? Math.ceil((stock[r] / cap) * items[r].length) : stock[r] > 0 ? 1 : 0;
      items[r].forEach((m, i) => (m.visible = i < shown));
    }
  };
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
];
