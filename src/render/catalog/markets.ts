/**
 * The Market (docs/plans/rivals-diplomacy.md, step 4: trade between towns): where offers are
 * posted and trade carts load and unload. Not in the game yet: these options come first so the
 * user can pick the look before trade is built (options first, CLAUDE.md).
 *
 * Every option keeps the trade signs' language (a tall sign at the front-right corner) and has one
 * landmark: a weighing beam with its scales, a market cross, a cart being loaded.
 */
import { ConeGeometry, CylinderGeometry, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import {
  GOLD,
  IRON,
  Kit,
  LOGS,
  PLASTER,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import { tradeSign } from './signs';
import type { VariantMeta } from './types';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

export interface MarketVariant extends VariantMeta {
  build(teamColor: number): { root: Object3D };
}

const CANVAS = 0xe4d8b8;
const PLANK = 0xb08a58;
const SACK = 0xc9b48a;
const APPLE = 0xc0402e;
const CABBAGE = 0x7aa04a;
const CLOTH = [0x8a3a5a, 0x3a6a8a, 0xc89a3a] as const;

function person(
  k: Kit,
  team: number,
  job: YardJob,
  look: YardLook,
  x: number,
  z: number,
  yaw: number,
  seed: number,
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

/** A market stall: a trestle counter, an awning striped in `c` and canvas, goods on top. */
function stall(
  k: Kit,
  x: number,
  z: number,
  yaw: number,
  c: number,
  goods: 'fruit' | 'cloth' | 'sacks' | 'pots',
): void {
  k.group(x, z, yaw, (g) => {
    g.box(1.6, 0.08, 0.7, PLANK, 0, 0.8, 0);
    for (const sx of [-0.7, 0.7]) g.box(0.08, 0.8, 0.6, TIMBER_DARK, sx, 0.4, 0);
    for (const sx of [-0.78, 0.78]) {
      g.box(0.06, 1.9, 0.06, TIMBER_DARK, sx, 0.95, -0.35);
      g.box(0.06, 1.6, 0.06, TIMBER_DARK, sx, 0.8, 0.4);
    }
    for (let i = 0; i < 4; i++)
      g.box(0.42, 0.04, 1.0, i % 2 ? CANVAS : c, -0.6 + i * 0.4, 1.78, 0.02, [0.32, 0, 0]);
    if (goods === 'fruit')
      for (let i = 0; i < 6; i++)
        g.add(new SphereGeometry(0.09, 6, 4), i % 2 ? APPLE : CABBAGE, [-0.55 + i * 0.22, 0.92, 0.05]);
    else if (goods === 'cloth')
      for (let i = 0; i < 3; i++) g.box(0.4, 0.12, 0.5, CLOTH[i] ?? c, -0.45 + i * 0.45, 0.9, 0);
    else if (goods === 'sacks')
      for (let i = 0; i < 3; i++)
        g.add(new CylinderGeometry(0.16, 0.2, 0.36, 8), SACK, [-0.45 + i * 0.45, 1.02, 0]);
    else
      for (let i = 0; i < 4; i++)
        g.add(new CylinderGeometry(0.1, 0.13, 0.22, 8), 0xb0603a, [-0.5 + i * 0.33, 0.95, 0]);
  });
}

/** The weighing beam: a post with a crossbeam and two pans hanging, slowly tipping. */
function weighingBeam(k: Kit, x: number, z: number): void {
  k.box(0.18, 2.4, 0.18, TIMBER_DARK, x, 1.2, z);
  k.box(0.5, 0.2, 0.5, STONE, x, 0.1, z);
  k.moving(x, 2.35, z, { kind: 'swing', axis: 'z', amp: 0.08, period: 4 }, (g) => {
    g.box(2.0, 0.1, 0.1, TIMBER, 0, 0, 0);
    for (const s of [-1, 1]) {
      for (const t of [-0.15, 0.15]) g.box(0.015, 0.9, 0.015, IRON, s * 0.95 + t, -0.45, 0);
      g.add(new CylinderGeometry(0.32, 0.26, 0.06, 12), 0xb08a3a, [s * 0.95, -0.92, 0]);
    }
    g.add(new SphereGeometry(0.1, 6, 4), SACK, [-0.95, -0.82, 0]);
    g.box(0.22, 0.14, 0.18, IRON, 0.95, -0.82, 0);
  });
}

/** A cart being loaded: two wheels, a bed of crates and sacks, shafts down. */
function cart(k: Kit, x: number, z: number, yaw: number): void {
  k.group(x, z, yaw, (g) => {
    g.box(1.6, 0.1, 0.9, PLANK, 0, 0.62, 0);
    for (const s of [-1, 1]) g.box(1.6, 0.25, 0.05, TIMBER, 0, 0.78, s * 0.45);
    for (const s of [-1, 1]) g.add(new TorusGeometry(0.36, 0.05, 5, 14), TIMBER_DARK, [0, 0.38, s * 0.52]);
    for (const s of [-1, 1]) g.box(1.3, 0.06, 0.06, TIMBER, 1.35, 0.35, s * 0.3, [0, 0, 0.3]);
    g.box(0.5, 0.36, 0.4, PLANK, -0.4, 0.86, 0);
    g.add(new CylinderGeometry(0.17, 0.2, 0.36, 8), SACK, [0.3, 0.86, -0.15]);
    g.add(new CylinderGeometry(0.17, 0.2, 0.36, 8), SACK, [0.3, 0.86, 0.2]);
  });
}

/** Market Square: stalls round an open paved square, a weighing beam in the middle. */
function marketSquare(team: number): { root: Object3D } {
  const k = new Kit();
  k.box(7.4, 0.05, 6.2, STONE_LIGHT, 0, 0.025, 0);
  for (let i = 0; i < 7; i++) k.box(7.42, 0.012, 0.03, STONE_DARK, 0, 0.055, -2.7 + i * 0.9);
  stall(k, -2.3, -2.1, 0, CLOTH[0], 'fruit');
  stall(k, 0, -2.3, 0, CLOTH[1], 'cloth');
  stall(k, 2.3, -2.1, 0, CLOTH[2], 'sacks');
  stall(k, -3.0, 0.6, Math.PI / 2, team, 'pots');
  stall(k, 3.0, 0.6, -Math.PI / 2, CLOTH[0], 'fruit');
  weighingBeam(k, 0, 0.3);
  cart(k, 1.6, 2.2, 0.3);
  person(k, team, 'idle', 'carter', -2.3, -1.4, Math.PI, 1);
  person(k, team, 'idle', 'woman', 0, -1.6, Math.PI, 2);
  person(k, team, 'idle', 'labourer', 2.3, -1.4, Math.PI, 3);
  person(k, team, 'pickup', 'carter', 0.8, 2.3, -Math.PI / 2, 4);
  k.attach(
    yardPerson({
      job: 'walk',
      look: 'woman',
      path: [
        [-1.6, -0.8],
        [1.6, -0.8],
        [1.6, 1.4],
        [-1.6, 1.4],
      ],
      seed: 5,
      team,
    }),
  );
  tradeSign(k, 'barrel', { x: 3.7, z: 3.1, height: 3.4, team });
  return { root: k.mesh() };
}

/** Covered Market Hall: a timber hall on stone arches, open below, stalls under it, a bell cupola. */
function coveredHall(team: number): { root: Object3D } {
  const k = new Kit();
  k.box(7.2, 0.05, 6.0, 0xa39a88, 0, 0.025, 0);
  const w = 5.4;
  const d = 3.4;
  // Stone piers under the hall, open between them.
  for (const sx of [-1, -1 / 3, 1 / 3, 1])
    for (const sz of [-1, 1]) {
      k.box(0.45, 2.2, 0.45, STONE, (sx * w) / 2, 1.1, (sz * d) / 2);
      k.box(0.55, 0.15, 0.55, STONE_LIGHT, (sx * w) / 2, 2.25, (sz * d) / 2);
    }
  // The hall above: plaster and timber, a slate roof, a cupola with a bell.
  k.box(w + 0.4, 0.2, d + 0.4, TIMBER_DARK, 0, 2.4, 0);
  k.box(w + 0.2, 1.4, d + 0.2, PLASTER, 0, 3.2, 0);
  for (let i = 0; i <= 6; i++)
    k.box(0.1, 1.4, d + 0.24, TIMBER_DARK, -w / 2 - 0.1 + (i * (w + 0.2)) / 6, 3.2, 0);
  for (let i = 0; i < 3; i++) k.window(-1.8 + i * 1.8, 3.25, d / 2 + 0.12, 'z+', 0.5);
  k.gable(d + 1.0, w + 0.8, 3.9, 1.3, SLATE, 0, 0, 'x');
  k.box(0.7, 0.8, 0.7, PLASTER, 0, 5.4, 0);
  k.add(new ConeGeometry(0.6, 0.9, 4), SLATE, [0, 6.25, 0]);
  k.add(new SphereGeometry(0.06, 6, 4), GOLD, [0, 6.75, 0]);
  k.add(new CylinderGeometry(0.1, 0.22, 0.3, 9), 0xb08a3a, [0, 5.35, 0.36]);
  // Stalls in the arcade, a weighing beam at the end.
  stall(k, -1.8, 0, 0, team, 'cloth');
  stall(k, 0.2, 0, 0, CLOTH[2], 'sacks');
  weighingBeam(k, 2.1, 0);
  cart(k, -2.2, 2.4, -0.2);
  person(k, team, 'idle', 'carter', -1.8, 0.7, Math.PI, 11);
  person(k, team, 'idle', 'woman', 0.2, 0.7, Math.PI, 12);
  person(k, team, 'pickup', 'labourer', -1.3, 2.4, Math.PI / 2, 13);
  tradeSign(k, 'barrel', { x: 3.6, z: 3.0, height: 3.4, team });
  return { root: k.mesh() };
}

/** Trading Post: a log store with a wide porch, a fenced yard, goods stacked, a cart, a market cross. */
function tradingPost(team: number): { root: Object3D } {
  const k = new Kit();
  k.box(7.2, 0.04, 6.0, 0x8a7458, 0, 0.02, 0);
  // The log store at the back, its porch with barrels.
  for (let i = 0; i < 6; i++) {
    const y = 0.15 + i * 0.26;
    const c = LOGS[i % 3] ?? TIMBER;
    for (const s of [-1, 1]) k.log('z', -2.6, -0.6, y, s * 2.2, 0.14, c);
    k.log('x', -2.35, 2.35, y + 0.13, -2.6, 0.14, c);
  }
  k.gable(2.6, 5.0, 1.7, 1.1, SHINGLE, 0, -1.6, 'x');
  k.box(4.6, 0.08, 1.2, PLANK, 0, 0.3, 0.0);
  for (const sx of [-2.1, 0, 2.1]) k.box(0.12, 1.5, 0.12, TIMBER_DARK, sx, 0.95, 0.55);
  k.box(5.0, 0.06, 1.4, SHINGLE, 0, 1.75, 0.1, [-0.25, 0, 0]);
  k.box(0.8, 1.2, 0.05, 0x3a2616, 0, 0.9, -0.58);
  for (let i = 0; i < 3; i++)
    k.add(new CylinderGeometry(0.2, 0.2, 0.46, 10), 0x8a5e36, [-1.6 + i * 0.45, 0.57, 0.2]);
  // A market cross in the yard: a stone shaft on steps.
  for (let i = 0; i < 3; i++) k.box(1.4 - i * 0.4, 0.15, 1.4 - i * 0.4, STONE, 1.8, 0.075 + i * 0.15, 1.9);
  k.box(0.2, 1.6, 0.2, STONE_LIGHT, 1.8, 1.25, 1.9);
  k.box(0.6, 0.14, 0.14, STONE_LIGHT, 1.8, 1.85, 1.9);
  // Crates and sacks stacked, a cart, a trader and a carter.
  for (let i = 0; i < 4; i++)
    k.box(0.5, 0.4, 0.5, PLANK, -2.6 + (i % 2) * 0.55, 0.2 + Math.floor(i / 2) * 0.4, 1.2);
  for (let i = 0; i < 3; i++)
    k.add(new CylinderGeometry(0.17, 0.2, 0.36, 8), SACK, [-1.5 + i * 0.36, 0.18, 1.9]);
  cart(k, -0.2, 2.2, 0.1);
  person(k, team, 'idle', 'carter', 0.8, 0.9, Math.PI, 21);
  person(k, team, 'pickup', 'labourer', -0.8, 1.9, Math.PI / 2, 22);
  // A fence round the yard's sides.
  for (const sx of [-3.5, 3.5]) {
    for (let z = -2.6; z <= 2.8; z += 1.1) k.box(0.08, 0.9, 0.08, TIMBER_DARK, sx, 0.45, z);
    k.box(0.05, 0.08, 5.4, TIMBER, sx, 0.7, 0.1);
  }
  tradeSign(k, 'barrel', { x: 3.6, z: 3.0, height: 3.4, team });
  return { root: k.mesh() };
}

export const MARKET_VARIANTS: readonly MarketVariant[] = [
  {
    id: 'market-square',
    name: 'Market Square',
    description:
      'An open paved square ringed with striped stalls (fruit, cloth, sacks, pots), a weighing beam in the middle with its pans tipping, a cart being loaded, traders at their counters and a woman doing her rounds. The barrel sign at the corner.',
    round: 1,
    build: marketSquare,
  },
  {
    id: 'covered-market-hall',
    name: 'Covered Market Hall',
    description:
      'A timber-framed hall raised on stone piers, open below as an arcade with stalls and the weighing beam under it, a slate roof with a bell cupola: the town’s landmark of trade. A cart in front.',
    round: 1,
    build: coveredHall,
  },
  {
    id: 'trading-post',
    name: 'Trading Post',
    description:
      'A log store with a wide porch of barrels, a fenced yard of crates and sacks, a stone market cross on its steps, a cart being loaded and a trader on the porch: a frontier place for carts from other towns.',
    round: 1,
    build: tradingPost,
  },
];
