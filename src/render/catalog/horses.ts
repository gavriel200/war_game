/**
 * Horse and ranch options. A horse look is used everywhere a horse shows:
 * wild herds, the horses kept in a ranch's paddock, a worker's pack horse
 * and under riders. It faces +z and walks with a simple four-beat gait
 * (`animate`). Ranches keep their stable and paddock inside the sim
 * footprint (5.2 x 4.4 m, `BUILDING_DEFS.ranch`) and show up to six of the
 * horses kept there (`setHorses`).
 */
import { BoxGeometry, CylinderGeometry, Group, Mesh, type Object3D } from 'three';
import { mergeParts, PAINTED_FLAT, painted, shadeVertical } from '../models/geometryKit';
import { Kit, LOGS, SHINGLE, STONE, TIMBER, TIMBER_DARK } from './levelKit';
import type { VariantMeta } from './types';

export interface HorseModel {
  root: Group;
  /** Walk cycle: `phase` advances with distance; `moving` false stands it. */
  animate(phase: number, moving: boolean): void;
  /** Saddle height (m): where a rider sits. */
  readonly saddle: number;
  /** Shows packs on its back (a pack horse), or none. */
  setPacks(on: boolean): void;
}

export interface HorseVariant extends VariantMeta {
  build(teamColor: number): HorseModel;
}

interface Coat {
  body: number;
  mane: number;
  legs: number;
  /** Overall size (1 = a sturdy farm horse, 1.4 m at the shoulder). */
  size: number;
  /** A white blaze on the face. */
  blaze?: boolean;
  /** A team-colored saddle cloth. */
  cloth?: boolean;
}

/** Builds a horse of plain boxes and cylinders, its legs on pivots for the gait. */
function horse(coat: Coat, team: number): HorseModel {
  const s = coat.size;
  const root = new Group();
  const body = new Group();
  root.add(body);
  const bodyParts = [
    painted(new BoxGeometry(0.42 * s, 0.5 * s, 1.15 * s), coat.body, { at: [0, 1.0 * s, 0] }),
    // Neck and head, leaning forward.
    painted(new BoxGeometry(0.24 * s, 0.6 * s, 0.3 * s), coat.body, {
      at: [0, 1.38 * s, 0.6 * s],
      rot: [0.55, 0, 0],
    }),
    painted(new BoxGeometry(0.2 * s, 0.24 * s, 0.5 * s), coat.body, {
      at: [0, 1.62 * s, 0.86 * s],
      rot: [0.35, 0, 0],
    }),
    painted(new BoxGeometry(0.06 * s, 0.5 * s, 0.22 * s), coat.mane, {
      at: [0, 1.48 * s, 0.5 * s],
      rot: [0.55, 0, 0],
    }),
    // Ears and tail.
    painted(new BoxGeometry(0.05 * s, 0.1 * s, 0.04 * s), coat.mane, { at: [-0.06 * s, 1.78 * s, 0.74 * s] }),
    painted(new BoxGeometry(0.05 * s, 0.1 * s, 0.04 * s), coat.mane, { at: [0.06 * s, 1.78 * s, 0.74 * s] }),
    painted(new BoxGeometry(0.08 * s, 0.55 * s, 0.08 * s), coat.mane, {
      at: [0, 0.82 * s, -0.66 * s],
      rot: [-0.35, 0, 0],
    }),
  ];
  if (coat.blaze)
    bodyParts.push(
      painted(new BoxGeometry(0.06 * s, 0.2 * s, 0.4 * s), 0xf1ece0, {
        at: [0, 1.66 * s, 0.9 * s],
        rot: [0.35, 0, 0],
      }),
    );
  if (coat.cloth)
    bodyParts.push(
      painted(new BoxGeometry(0.46 * s, 0.3 * s, 0.5 * s), team, { at: [0, 1.1 * s, 0.02 * s] }),
    );
  const mesh = new Mesh(
    shadeVertical(mergeParts(bodyParts), { bottom: 0.8, top: 1.05, underside: 0.75 }),
    PAINTED_FLAT,
  );
  mesh.castShadow = true;
  body.add(mesh);
  // Legs: pivots at the hips and shoulders.
  const legs: Object3D[] = [];
  const legGeo = mergeParts([
    painted(new CylinderGeometry(0.055 * s, 0.045 * s, 0.78 * s, 6), coat.legs, { at: [0, -0.39 * s, 0] }),
    painted(new BoxGeometry(0.1 * s, 0.08 * s, 0.12 * s), 0x2a2018, { at: [0, -0.78 * s, 0.01 * s] }),
  ]);
  for (const [x, z] of [
    [-0.14, 0.45],
    [0.14, 0.45],
    [-0.14, -0.45],
    [0.14, -0.45],
  ] as const) {
    const hip = new Group();
    hip.position.set(x * s, 0.82 * s, z * s);
    const leg = new Mesh(legGeo, PAINTED_FLAT);
    leg.castShadow = true;
    hip.add(leg);
    body.add(hip);
    legs.push(hip);
  }
  // Packs: two bags slung over the back.
  const packs = new Mesh(
    mergeParts([
      painted(new BoxGeometry(0.2 * s, 0.32 * s, 0.45 * s), 0x8a6a48, {
        at: [-0.3 * s, 1.05 * s, -0.05 * s],
      }),
      painted(new BoxGeometry(0.2 * s, 0.32 * s, 0.45 * s), 0x8a6a48, { at: [0.3 * s, 1.05 * s, -0.05 * s] }),
      painted(new BoxGeometry(0.62 * s, 0.06 * s, 0.4 * s), 0x6a4428, { at: [0, 1.27 * s, -0.05 * s] }),
    ]),
    PAINTED_FLAT,
  );
  packs.visible = false;
  body.add(packs);
  return {
    root,
    saddle: 1.25 * s,
    setPacks(on) {
      packs.visible = on;
    },
    animate(phase, moving) {
      // Walk: diagonal pairs swing in turn; standing, a slight weight shift.
      const swing = moving ? 0.45 : 0;
      const t = phase * Math.PI * 2;
      legs.forEach((leg, i) => {
        const offset = i === 0 || i === 3 ? 0 : Math.PI;
        leg.rotation.x = Math.sin(t + offset) * swing;
      });
      body.position.y = moving ? Math.abs(Math.sin(t)) * 0.04 * s : 0;
    },
  };
}

export const HORSE_VARIANTS: readonly HorseVariant[] = [
  {
    id: 'bay-cob',
    name: 'Bay Cob',
    description:
      'A sturdy brown farm horse with a black mane, tail and legs; a team saddle cloth when it works for you.',
    round: 1,
    build: (team) => horse({ body: 0x7a4a2a, mane: 0x1e1612, legs: 0x2a1e16, size: 1, cloth: true }, team),
  },
  {
    id: 'chestnut-pony',
    name: 'Chestnut Pony',
    description: 'A smaller, shaggier chestnut with a flaxen mane and a white blaze.',
    round: 1,
    build: (team) =>
      horse({ body: 0x9a5a2e, mane: 0xd9c08a, legs: 0x8a4e28, size: 0.85, blaze: true, cloth: true }, team),
  },
  {
    id: 'dun-steed',
    name: 'Dun Steed',
    description: 'A tall sandy dun with dark points, built for riding.',
    round: 1,
    build: (team) => horse({ body: 0xb8986a, mane: 0x3a2a1e, legs: 0x4a3626, size: 1.12, cloth: true }, team),
  },
];

// ---------------------------------------------------------------- ranches

export interface RanchModel {
  root: Group;
  /** Shows `n` horses in the paddock (up to six). */
  setHorses(n: number): void;
}

export interface RanchVariant extends VariantMeta {
  build(teamColor: number, horse: HorseVariant): RanchModel;
}

/** Up to six horses standing in a paddock, spread over the given spots. */
function paddockHorses(
  root: Group,
  horse: HorseVariant,
  team: number,
  spots: readonly [number, number, number][],
): (n: number) => void {
  const herd = spots.map(([x, z, yaw], i) => {
    const h = horse.build(team);
    h.root.position.set(x, 0, z);
    h.root.rotation.y = yaw;
    h.root.scale.setScalar(0.8);
    h.animate(i * 0.37, false);
    h.root.visible = false;
    root.add(h.root);
    return h.root;
  });
  return (n) => herd.forEach((h, i) => (h.visible = i < n));
}

function railFence(k: Kit, corners: readonly [number, number][]): void {
  for (let i = 1; i < corners.length; i++) {
    const [x0, z0] = corners[i - 1] ?? [0, 0];
    const [x1, z1] = corners[i] ?? [0, 0];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 0.9));
    for (let j = 0; j <= n; j++)
      k.box(0.08, 1.0, 0.08, TIMBER_DARK, x0 + ((x1 - x0) * j) / n, 0.5, z0 + ((z1 - z0) * j) / n);
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (const y of [0.45, 0.85])
      k.box(along ? len : 0.05, 0.06, along ? 0.05 : len, TIMBER, (x0 + x1) / 2, y, (z0 + z1) / 2);
  }
}

/** A log stable along the back, a rail paddock in front with a water trough. */
function stablePaddock(team: number, horse: HorseVariant): RanchModel {
  const k = new Kit();
  // The stable: open-fronted, three stalls, a shingle roof.
  for (let row = 0; row < 6; row++) {
    const y = 0.11 + row * 0.2;
    k.log('x', -2.5, 2.5, y, -2.0, 0.11, LOGS[row % 3] ?? TIMBER);
    for (const x of [-2.4, 2.4]) k.log('z', -2.1, -0.9, y + 0.1, x, 0.11, LOGS[row % 3] ?? TIMBER);
  }
  for (const x of [-0.8, 0.8]) k.box(0.1, 1.3, 1.1, TIMBER, x, 0.65, -1.45);
  for (const x of [-2.4, -0.8, 0.8, 2.4]) k.cyl(0.08, 1.6, TIMBER_DARK, x, 0.8, -0.85);
  k.box(5.2, 0.08, 1.6, SHINGLE, 0, 1.85, -1.4, [-0.3, 0, 0]);
  k.box(5.2, 0.1, 0.06, team, 0, 1.62, -0.62);
  // The paddock and a trough.
  railFence(k, [
    [-2.5, -0.7],
    [-2.5, 2.1],
    [-0.7, 2.1],
  ]);
  railFence(k, [
    [0.7, 2.1],
    [2.5, 2.1],
    [2.5, -0.7],
  ]);
  k.box(1.0, 0.3, 0.35, TIMBER_DARK, 1.6, 0.15, 1.5);
  k.box(0.9, 0.04, 0.28, 0x4a7ab8, 1.6, 0.3, 1.5);
  // Hay.
  k.box(0.6, 0.4, 0.5, 0xd9b765, -1.9, 0.2, -1.4);
  const root = new Group();
  root.add(k.mesh());
  const setHorses = paddockHorses(root, horse, team, [
    [-1.4, 0.5, 0.6],
    [0.2, 1.0, -0.4],
    [1.4, 0.2, 2.6],
    [-0.6, 1.5, 1.6],
    [-1.6, 1.4, -2.2],
    [0.9, -0.2, 0.2],
  ]);
  return { root, setHorses };
}

/** A round pen with a snubbing post, a small barn to the side. */
function roundPen(team: number, horse: HorseVariant): RanchModel {
  const k = new Kit();
  const n = 16;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    if (Math.abs(t - Math.PI / 2) < 0.3) continue; // the gate, toward +z
    k.box(0.08, 1.0, 0.08, TIMBER_DARK, 0.6 + Math.cos(t) * 1.7, 0.5, 0.3 + Math.sin(t) * 1.7);
    const t2 = ((i + 1) / n) * Math.PI * 2;
    if (Math.abs(t2 - Math.PI / 2) < 0.3) continue;
    const mx = 0.6 + Math.cos((t + t2) / 2) * 1.7;
    const mz = 0.3 + Math.sin((t + t2) / 2) * 1.7;
    for (const y of [0.45, 0.85])
      k.box(0.68, 0.06, 0.05, TIMBER, mx, y, mz, [0, -(t + t2) / 2 + Math.PI / 2, 0]);
  }
  k.cyl(0.1, 1.5, LOGS[0], 0.6, 0.75, 0.3);
  // The barn on the west.
  k.box(1.4, 1.5, 2.6, 0x8a5e36, -1.85, 0.75, -0.7);
  for (let z = -1.9; z <= 0.6; z += 0.3) k.box(1.42, 1.5, 0.03, TIMBER_DARK, -1.85, 0.75, z);
  k.gable(1.9, 3.0, 1.5, 0.8, SHINGLE, -1.85, -0.7, 'z');
  k.box(0.6, 1.1, 0.05, 0x3a2616, -1.85, 0.55, 0.62);
  k.box(0.8, 0.12, 0.08, team, -1.85, 1.2, 0.64);
  k.stone(0.15, 2.2, 0.1, -1.6, STONE);
  const root = new Group();
  root.add(k.mesh());
  const setHorses = paddockHorses(root, horse, team, [
    [0.2, 0.9, 0.4],
    [1.2, -0.3, 2.2],
    [1.4, 0.9, -1.2],
    [0.0, -0.6, -0.9],
    [1.8, 0.2, 1.0],
    [0.7, 1.3, 3.0],
  ]);
  return { root, setHorses };
}

/** A long timber-framed horse barn with a hayloft, a fenced yard along its front. */
function horseBarn(team: number, horse: HorseVariant): RanchModel {
  const k = new Kit();
  k.box(4.6, 1.6, 1.6, 0xece2c8, 0, 0.8, -1.3);
  for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) k.box(0.1, 1.62, 1.62, TIMBER_DARK, x, 0.8, -1.3);
  k.box(4.62, 0.1, 1.62, TIMBER_DARK, 0, 1.55, -1.3);
  k.gable(2.2, 5.0, 1.6, 1.0, SHINGLE, 0, -1.3, 'x');
  for (const x of [-1.7, -0.6, 0.6, 1.7]) {
    k.box(0.7, 0.9, 0.05, 0x5a3b26, x, 0.6, -0.48);
    k.box(0.7, 0.06, 0.06, team, x, 1.08, -0.47);
  }
  k.box(0.7, 0.5, 0.05, 0x3a2616, 0, 2.05, -0.48);
  railFence(k, [
    [-2.5, -0.4],
    [-2.5, 2.1],
    [-0.7, 2.1],
  ]);
  railFence(k, [
    [0.7, 2.1],
    [2.5, 2.1],
    [2.5, -0.4],
  ]);
  k.box(0.6, 0.4, 0.5, 0xd9b765, 2.0, 0.2, 1.6);
  const root = new Group();
  root.add(k.mesh());
  const setHorses = paddockHorses(root, horse, team, [
    [-1.4, 0.5, 1.5],
    [0.3, 0.8, -1.6],
    [1.4, 0.3, 1.4],
    [-0.5, 1.2, 1.6],
    [-1.7, 1.3, -1.5],
    [1.5, 1.2, 1.7],
  ]);
  return { root, setHorses };
}

export const RANCH_VARIANTS: readonly RanchVariant[] = [
  {
    id: 'stable-paddock',
    name: 'Stable & Paddock',
    description:
      'An open log stable with three stalls along the back, a rail paddock in front with a water trough and hay.',
    round: 1,
    build: stablePaddock,
  },
  {
    id: 'round-pen',
    name: 'Round Pen',
    description: 'A round rail pen with a snubbing post for breaking horses, a plank barn to the side.',
    round: 1,
    build: roundPen,
  },
  {
    id: 'horse-barn',
    name: 'Horse Barn',
    description:
      'A long timber-framed barn with stall doors and a hayloft hatch, a fenced yard along the front.',
    round: 1,
    build: horseBarn,
  },
];
