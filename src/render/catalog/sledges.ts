/**
 * Sledge options: what a worker drags behind once fitted at the town hall
 * (Sledges research): it carries nearly twice a load by hand. The model
 * sits behind the worker (its front at z = 0, trailing toward -z) with a
 * rope up to the worker's hands, and shows what it carries: logs, stones
 * or gold ore.
 */
import { CylinderGeometry, DodecahedronGeometry, Group, type Object3D, TorusGeometry } from 'three';
import type { ResourceType } from '../../sim/types';
import { IRON, Kit, LOGS, STONE, STONE_DARK, TIMBER, TIMBER_DARK, TIMBER_FRESH } from './levelKit';
import type { VariantMeta } from './types';

export interface SledgeModel {
  root: Group;
  /** Shows the load (or none when empty). */
  setLoad(load: ResourceType | null): void;
  /** Sledges that improve with research: tier I–III (player stat `sledgeTier`). */
  setTier?(tier: number): void;
  /** Turns any wheels for `meters` travelled in all (lab note, 2026-12-31: the cart's wheel turns). */
  roll?(meters: number): void;
}

export interface SledgeVariant extends VariantMeta {
  build(teamColor: number): SledgeModel;
}

const ROPE = 0xc9b48a;
const GOLD_ORE = 0xd9b04a;
const PLANK = 0xb08a58;

/** The loads, sitting on a bed `y` high, `len` long, centred at z. */
function loads(y: number, z: number, len: number, width: number): Record<ResourceType, Object3D> {
  const wood = new Kit();
  [3, 2].forEach((n, layer) => {
    for (let i = 0; i < n; i++)
      wood.log(
        'z',
        z - len / 2,
        z + len / 2,
        y + 0.07 + layer * 0.12,
        (i - (n - 1) / 2) * (width / 3),
        0.065,
        LOGS[(i + layer) % 3] ?? TIMBER,
      );
  });
  const stone = new Kit();
  for (let i = 0; i < 6; i++)
    stone.stone(
      0.09 + (i % 2) * 0.03,
      ((i % 3) - 1) * width * 0.28,
      y + 0.08 + Math.floor(i / 3) * 0.08,
      z + ((i % 2) - 0.5) * len * 0.4,
      i % 2 ? STONE : STONE_DARK,
    );
  const gold = new Kit();
  for (let i = 0; i < 5; i++)
    gold.add(new DodecahedronGeometry(0.07, 0), i % 2 ? GOLD_ORE : STONE_DARK, [
      ((i % 3) - 1) * width * 0.25,
      y + 0.07,
      z + ((i % 2) - 0.5) * len * 0.35,
    ]);
  return { wood: wood.mesh(), stone: stone.mesh(), gold: gold.mesh() };
}

/** Puts a sledge together: its frame, the rope to the hands, and the loads shown one at a time. */
function assemble(
  frame: Kit,
  ropeFrom: [number, number, number],
  bed: { y: number; z: number; len: number; width: number },
): SledgeModel {
  // The rope: from the sledge's front up to the worker's hands (about waist high, just behind the back).
  const [rx, ry, rz] = ropeFrom;
  const hx = 0;
  const hy = 0.85;
  const hz = 0.75;
  const len = Math.hypot(hx - rx, hy - ry, hz - rz);
  const tilt = Math.atan2(hz - rz, hy - ry);
  for (const s of [-1, 1])
    frame.add(
      new CylinderGeometry(0.012, 0.012, len, 4),
      ROPE,
      [rx + s * 0.08, (ry + hy) / 2, (rz + hz) / 2],
      [tilt, 0, 0],
    );
  const root = frame.mesh() as Group;
  const byLoad = loads(bed.y, bed.z, bed.len, bed.width);
  for (const o of Object.values(byLoad)) {
    o.visible = false;
    root.add(o);
  }
  // The model's front sits at the worker's back.
  root.position.z = -0.75;
  return {
    root,
    setLoad(load) {
      for (const [r, o] of Object.entries(byLoad)) o.visible = r === load;
    },
  };
}

/** Two bent runners with cross slats: the plain log sledge. */
function runnerSledge(): SledgeModel {
  const k = new Kit();
  for (const x of [-0.24, 0.24]) {
    k.box(0.06, 0.07, 1.1, TIMBER_DARK, x, 0.04, -0.55);
    k.box(0.06, 0.07, 0.25, TIMBER_DARK, x, 0.1, 0.05, [-0.6, 0, 0]);
    for (const z of [-0.2, -0.85]) k.box(0.04, 0.14, 0.04, TIMBER, x, 0.12, z);
  }
  for (let i = 0; i < 5; i++) k.box(0.6, 0.03, 0.12, TIMBER_FRESH, 0, 0.2, -0.15 - i * 0.2);
  k.box(0.58, 0.05, 0.05, TIMBER_DARK, 0, 0.16, 0.08);
  return assemble(k, [0, 0.16, 0.08], { y: 0.2, z: -0.55, len: 0.9, width: 0.5 });
}

/** Two long poles dragged on their ends with a woven bed between them: a travois. */
function travois(): SledgeModel {
  const k = new Kit();
  for (const s of [-1, 1]) k.box(0.045, 0.045, 1.5, TIMBER, s * 0.2, 0.32, -0.6, [-0.42, s * 0.12, 0]);
  for (let i = 0; i < 4; i++)
    k.box(0.48 - i * 0.04, 0.03, 0.04, TIMBER_DARK, 0, 0.42 - i * 0.12, -0.35 - i * 0.22);
  // The woven bed.
  for (let i = 0; i < 6; i++)
    k.box(0.44, 0.02, 0.08, i % 2 ? 0xb8925a : 0x9c7748, 0, 0.3 - i * 0.05, -0.55 - i * 0.1, [0.42, 0, 0]);
  return assemble(k, [0, 0.62, 0.0], { y: 0.22, z: -0.75, len: 0.6, width: 0.4 });
}

/** A low plank box on runners with a pulling bar: the box sledge. */
function boxSledge(team: number): SledgeModel {
  const k = new Kit();
  for (const x of [-0.27, 0.27]) {
    k.box(0.06, 0.06, 1.05, TIMBER_DARK, x, 0.03, -0.55);
    k.box(0.06, 0.06, 0.2, TIMBER_DARK, x, 0.08, 0.02, [-0.7, 0, 0]);
  }
  k.box(0.6, 0.04, 0.95, TIMBER_FRESH, 0, 0.12, -0.55);
  for (const s of [-1, 1]) k.box(0.04, 0.16, 0.95, TIMBER, s * 0.3, 0.22, -0.55);
  k.box(0.6, 0.16, 0.04, TIMBER, 0, 0.22, -1.02);
  k.box(0.6, 0.1, 0.04, team, 0, 0.2, -0.08);
  k.box(0.04, 0.04, 0.3, TIMBER_DARK, 0, 0.15, 0.05);
  return assemble(k, [0, 0.15, 0.2], { y: 0.14, z: -0.55, len: 0.8, width: 0.5 });
}

// ---------------------------------------------------------------- round 2: sledges that improve

/*
 * Round 2 (user: "the sledge should have evolution with research, starting
 * with #2, then #3, then one with wheels"): one look per tier. I the
 * travois (Sledges), II the box sledge (Box Sledges), III a wheeled cart
 * (Wheeled Carts). The three options differ in the cart at III.
 */

type Wheels = 'handcart' | 'solid' | 'spoked';

/** A wheel standing in the y/z plane at (x, y, z), its own part so it can turn. */
function wheel(k: Kit, x: number, y: number, z: number, r: number, kind: Wheels): Group {
  const w = new Kit();
  wheelParts(w, r, kind);
  const obj = new Group();
  obj.add(w.mesh());
  obj.position.set(x, y, z);
  k.attach(obj);
  return obj;
}

/** A wheel's parts about the origin: a rim, a hub and spokes (or a plank disc). */
function wheelParts(k: Kit, r: number, kind: Wheels): void {
  const x = 0;
  const y = 0;
  const z = 0;
  if (kind === 'solid') {
    k.add(new CylinderGeometry(r, r, 0.06, 12), TIMBER, [x, y, z], [0, 0, Math.PI / 2]);
    for (const dz of [-r * 0.45, 0, r * 0.45]) k.box(0.065, r * 1.7, 0.02, TIMBER_DARK, x, y, z + dz);
    k.add(new CylinderGeometry(r * 0.25, r * 0.25, 0.1, 8), TIMBER_DARK, [x, y, z], [0, 0, Math.PI / 2]);
    return;
  }
  k.add(new TorusGeometry(r, 0.025, 5, 16), TIMBER_DARK, [x, y, z], [0, Math.PI / 2, 0]);
  k.add(new TorusGeometry(r + 0.01, 0.012, 4, 16), IRON, [x, y, z], [0, Math.PI / 2, 0]);
  k.add(new CylinderGeometry(0.05, 0.05, 0.1, 8), TIMBER_DARK, [x, y, z], [0, 0, Math.PI / 2]);
  const n = kind === 'spoked' ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    k.box(0.025, r * 2, 0.025, TIMBER, x, y, z, [a, 0, 0]);
  }
}

/** Tier III: a two-wheeled cart with shafts up to the hands, plank bed and sides. */
function cart(team: number, kind: Wheels): SledgeModel {
  const k = new Kit();
  const r = kind === 'handcart' ? 0.24 : 0.28;
  const axleY = r;
  const bedY = axleY + 0.1;
  const wheels = [-0.36, 0.36].map((x) => wheel(k, x, axleY, -0.6, r, kind));
  k.box(0.78, 0.04, 0.05, IRON, 0, axleY, -0.6);
  // The bed: planks on two beams, low sides with stakes.
  for (const x of [-0.22, 0.22]) k.box(0.06, 0.06, 1.0, TIMBER_DARK, x, bedY - 0.04, -0.6);
  for (let i = 0; i < 5; i++)
    k.box(0.62, 0.035, 0.18, i % 2 ? TIMBER_FRESH : PLANK, 0, bedY, -0.18 - i * 0.2);
  const side = kind === 'spoked' ? 0.22 : 0.14;
  for (const s of [-1, 1]) {
    k.box(0.04, side, 0.98, TIMBER, s * 0.3, bedY + side / 2, -0.6);
    for (const z of [-0.2, -0.6, -1.0])
      k.box(0.05, side + 0.08, 0.05, TIMBER_DARK, s * 0.3, bedY + side / 2, z);
  }
  k.box(0.62, side, 0.04, TIMBER, 0, bedY + side / 2, -1.08);
  k.box(0.62, 0.08, 0.05, team, 0, bedY + side * 0.6, -0.1);
  // Shafts forward to the worker's hands, a cross bar between them.
  const len = 0.9;
  const lift = Math.atan2(0.85 - bedY, len);
  for (const s of [-1, 1])
    k.box(0.04, 0.04, len + 0.1, TIMBER_DARK, s * 0.2, (bedY + 0.85) / 2, -0.12 + len / 2, [-lift, 0, 0]);
  k.box(0.44, 0.035, 0.035, TIMBER_DARK, 0, 0.83, 0.7);
  // A prop leg under the front, for standing.
  k.box(0.04, bedY, 0.04, TIMBER_DARK, 0, bedY / 2, -0.15);
  const root = k.mesh() as Group;
  const byLoad = loads(bedY, -0.6, 0.8, 0.5);
  for (const o of Object.values(byLoad)) {
    o.visible = false;
    root.add(o);
  }
  root.position.z = -0.75;
  return {
    root,
    setLoad(load) {
      for (const [res, o] of Object.entries(byLoad)) o.visible = res === load;
    },
    roll(meters) {
      for (const w of wheels) w.rotation.x = meters / r;
    },
  };
}

/** A sledge line: tier I travois, II box sledge, III a cart of the given kind. */
function sledgeLine(team: number, kind: Wheels): SledgeModel {
  const root = new Group();
  const tiers = [travois(), boxSledge(team), cart(team, kind)];
  // The tier models carry their own offset behind the back; hold them at the origin.
  for (const t of tiers) root.add(t.root);
  let tier = 1;
  let load: ResourceType | null = null;
  const show = (): void =>
    tiers.forEach((t, i) => {
      t.root.visible = i === tier - 1;
      t.setLoad(load);
    });
  show();
  return {
    root,
    setLoad(l) {
      load = l;
      show();
    },
    setTier(t) {
      tier = Math.min(3, Math.max(1, Math.round(t)));
      show();
    },
    roll(meters) {
      for (const t of tiers) t.roll?.(meters);
    },
  };
}

export const SLEDGE_VARIANTS: readonly SledgeVariant[] = [
  {
    id: 'runner-sledge',
    name: 'Runner Sledge',
    description:
      'Two bent runners and fresh-cut slats, dragged on a double rope: the plain woodcutter’s sledge.',
    round: 1,
    build: runnerSledge,
  },
  {
    id: 'travois',
    name: 'Travois',
    description: 'Two long poles dragged on their ends with a woven bed slung between them.',
    round: 1,
    build: travois,
  },
  {
    id: 'box-sledge',
    name: 'Box Sledge',
    description: 'A low plank box on runners with a team-painted front board; loads ride inside the box.',
    round: 1,
    build: boxSledge,
  },
  {
    id: 'sledges-to-handcart',
    name: 'Travois → Box → Handcart',
    description:
      'Improves with research: I the travois (Sledges), II the box sledge (Box Sledges), III a light two-wheeled handcart with six-spoke wheels and shafts to the hands (Wheeled Carts).',
    round: 2,
    levels: 3,
    build: (team) => sledgeLine(team, 'handcart'),
  },
  {
    id: 'sledges-to-solid-cart',
    name: 'Travois → Box → Plank-wheel Cart',
    description:
      'Improves with research: I the travois, II the box sledge, III a sturdy cart on solid plank wheels with a hub, low staked sides.',
    round: 2,
    levels: 3,
    build: (team) => sledgeLine(team, 'solid'),
  },
  {
    id: 'sledges-to-spoked-cart',
    name: 'Travois → Box → Spoked Cart',
    description:
      'Improves with research: I the travois, II the box sledge, III a high-sided cart on iron-tyred eight-spoke wheels.',
    round: 2,
    levels: 3,
    build: (team) => sledgeLine(team, 'spoked'),
  },
];
