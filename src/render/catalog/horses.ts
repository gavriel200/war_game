/**
 * Horse and ranch options. A horse look is used everywhere a horse shows:
 * wild herds, the horses kept in a ranch's paddock, a worker's pack horse
 * and under riders. It faces +z and walks with a simple four-beat gait
 * (`animate`). Ranches keep their stable and paddock inside the sim
 * footprint (5.2 x 4.4 m, `BUILDING_DEFS.ranch`) and show up to six of the
 * horses kept there (`setHorses`).
 */
import { ridingGrounds } from './ridingGrounds';
import {
  BoxGeometry,
  CircleGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import {
  mergeParts,
  PAINTED_FLAT,
  PAINTED_SMOOTH,
  painted,
  shadeVertical,
  type Vec3Tuple,
} from '../models/geometryKit';
import {
  banner,
  Dressing,
  GOLD,
  IRON,
  Kit,
  LOGS,
  PLASTER,
  scaffold,
  SHINGLE,
  SHINGLE_DARK,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';

const STRAW = 0xd9b765;
const STRAW_DARK = 0xb8963e;
const WATER = 0x4a7ab8;
const PLANKS = 0x8f6a42;
const ROPE = 0xc9b48a;
import type { VariantMeta } from './types';
import { RANCH_YARD_SPOTS, stableYard } from './workYards';
import { enclosure, fenceFor, fenceRun, prop } from './yardKit';
import { along, type YardJob, type YardLook, yardPerson } from './yardPeople';
import { AutoBatch } from '../batching/autoBatch';
import { readyProp } from './readyMade';
import { DATA as GRAIN } from '../prebuilt/data/grain';

export interface HorseModel {
  root: Group;
  /** Walk cycle: `phase` advances with distance; `moving` false stands it. */
  animate(phase: number, moving: boolean): void;
  /** Saddle height (m): where a rider sits. */
  readonly saddle: number;
  /** Shows packs on its back (a pack horse), or none. */
  setPacks(on: boolean): void;
  /** Shows a pulling harness (collar and traces) for a sledge, where the look has one. */
  setHarness?(on: boolean): void;
}

export interface HorseVariant extends VariantMeta {
  /** `coat` picks one of the look's coats (herds mix them); looks with one coat ignore it. */
  build(teamColor: number, coat?: number): HorseModel;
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

// ---------------------------------------------------------------- round 2: rounded horses

/*
 * Round 2 (user: "a bit less square, multiple colors not just one, people
 * don't sit on it right, show horses with different sledges"): bodies of
 * rounded parts (a barrel of a body, a tapered arched neck, a head with a
 * muzzle, shaped legs with hooves, a flowing mane and tail), each look with
 * a set of coats that a herd mixes (`build(team, coat)`), a proper saddle
 * with stirrups for riders, and a harness collar for pulling a sledge.
 */

interface Shape {
  /** Overall size (1 = a sturdy horse, 1.4 m at the shoulder). */
  size: number;
  /** Body girth and length. */
  girth: number;
  length: number;
  /** Leg length (multiplies the base). */
  leg: number;
  /** Neck lift (radians from horizontal) and length. */
  neckLift: number;
  neckLength: number;
  /** Shaggy hair at the hooves (feathering) and a heavy forelock. */
  feathered?: boolean;
}

interface RoundCoat {
  body: number;
  mane: number;
  legs: number;
  /** White face blaze, white socks, or patches of a second color (piebald) or dapples. */
  blaze?: boolean;
  socks?: boolean;
  patches?: number;
  dapples?: number;
}

const HOOF = 0x2a2018;

/** A saddle's seat: a flattened, slightly long dome. */
function seatGeo(s: number): BufferGeometry {
  const g = new SphereGeometry(0.16 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, 0.35, 1.35);
  return g;
}
const MUZZLE_DARK = 0x3a2a22;
const LEATHER = 0x5a3a22;

/**
 * A rounded horse (round 2, rigged in round 3: user on Rounded Cob, "do it
 * even better looking, connect the bones, make sure the animation is
 * good"). The barrel, chest and rump are one smooth mass that the legs'
 * shoulder and thigh muscles sink into; every leg bends at the knee (front)
 * or hock (hind); neck and head nod on their own pivot; the tail swings.
 * Walking is a true four-beat walk (left hind, left fore, right hind,
 * right fore), each hoof planted for 60% of its stride and lifted with a
 * bent knee. Standing, it lives on its own clock: the tail swishes, the
 * head bobs, a hind leg rests cocked and now and then it lowers its head
 * to graze.
 */
function roundHorse(shape: Shape, coat: RoundCoat, team: number): HorseModel {
  const s = shape.size;
  const root = new Group();
  const body = new Group();
  root.add(body);
  const legLen = 0.8 * shape.leg * s;
  const backY = legLen + 0.32 * s;
  const halfLen = 0.55 * shape.length * s;
  const r = 0.24 * shape.girth * s;
  const parts: BufferGeometry[] = [];
  const add = (g: BufferGeometry, c: number, at: Vec3Tuple, rot?: Vec3Tuple, into = parts): void => {
    into.push(painted(g, c, rot ? { at, rot } : { at }));
  };
  // The barrel: a cylinder along z, a deep chest and a round rump, a belly that fills them out.
  add(new CylinderGeometry(r, r * 0.95, halfLen * 1.4, 14), coat.body, [0, backY, 0], [Math.PI / 2, 0, 0]);
  add(new SphereGeometry(r * 1.08, 14, 10), coat.body, [0, backY + 0.01 * s, halfLen * 0.68]);
  add(new SphereGeometry(r * 1.12, 14, 10), coat.body, [0, backY + 0.03 * s, -halfLen * 0.7]);
  const belly = new SphereGeometry(r * 1.02, 14, 10);
  belly.scale(0.98, 0.9, 1.7);
  add(belly, coat.body, [0, backY - 0.06 * s, 0]);
  // Shoulders and thighs: muscle masses that tie the legs into the body.
  for (const side of [-1, 1]) {
    const shoulder = new SphereGeometry(0.15 * s, 10, 8);
    shoulder.scale(0.7, 1.35, 0.95);
    add(shoulder, coat.body, [side * r * 0.62, backY - 0.06 * s, halfLen * 0.62], [-0.25, 0, 0]);
    const thigh = new SphereGeometry(0.17 * s, 10, 8);
    thigh.scale(0.72, 1.3, 1.05);
    add(thigh, coat.body, [side * r * 0.6, backY - 0.04 * s, -halfLen * 0.66], [0.2, 0, 0]);
  }
  // The withers, where the neck rises out of the shoulders.
  add(new SphereGeometry(r * 0.75, 10, 8), coat.body, [0, backY + 0.12 * s, halfLen * 0.72]);

  // ---- Neck and head on one pivot at the base of the neck (they nod together).
  const neckBase: Vec3Tuple = [0, backY + 0.12 * s, halfLen * 0.85];
  const neckParts: BufferGeometry[] = [];
  const rel = (at: Vec3Tuple): Vec3Tuple => [at[0], at[1] - neckBase[1], at[2] - neckBase[2]];
  const addN = (g: BufferGeometry, c: number, at: Vec3Tuple, rot?: Vec3Tuple): void =>
    add(g, c, rel(at), rot, neckParts);
  const nl = shape.neckLength * s;
  const nx = Math.cos(shape.neckLift);
  const ny = Math.sin(shape.neckLift);
  const neckMid: Vec3Tuple = [0, neckBase[1] + (ny * nl) / 2, neckBase[2] + (nx * nl) / 2];
  addN(new CylinderGeometry(0.1 * s, 0.18 * s, nl * 1.05, 12), coat.body, neckMid, [
    Math.PI / 2 - shape.neckLift,
    0,
    0,
  ]);
  // A deep throat under the neck, so neck and chest read as one.
  const throat = new SphereGeometry(0.15 * s, 10, 8);
  throat.scale(0.85, 1, 1.4);
  addN(
    throat,
    coat.body,
    [0, neckBase[1] - 0.02 * s + ny * nl * 0.2, neckBase[2] + nx * nl * 0.22],
    [-shape.neckLift, 0, 0],
  );
  const poll: Vec3Tuple = [0, neckBase[1] + ny * nl, neckBase[2] + nx * nl];
  const skull = new SphereGeometry(0.12 * s, 12, 8);
  skull.scale(0.9, 1, 1.1);
  addN(skull, coat.body, poll);
  // Cheeks (jowls) round the back of the head.
  addN(new SphereGeometry(0.09 * s, 8, 6), coat.body, [0, poll[1] - 0.07 * s, poll[2] + 0.02 * s]);
  const headDir = 0.9;
  const along = (d: number): Vec3Tuple => [
    0,
    poll[1] - Math.sin(headDir) * d * s,
    poll[2] + Math.cos(headDir) * d * s,
  ];
  addN(new CylinderGeometry(0.072 * s, 0.11 * s, 0.36 * s, 10), coat.body, along(0.2), [
    Math.PI / 2 + headDir,
    0,
    0,
  ]);
  const noseAt = along(0.37);
  addN(new SphereGeometry(0.08 * s, 10, 6), MUZZLE_DARK, noseAt);
  for (const side of [-1, 1]) {
    // Ears, eyes, nostrils.
    addN(
      new ConeGeometry(0.032 * s, 0.12 * s, 6),
      coat.body,
      [side * 0.06 * s, poll[1] + 0.13 * s, poll[2] - 0.04 * s],
      [-0.25, 0, side * 0.22],
    );
    addN(new SphereGeometry(0.02 * s, 6, 4), 0x141010, [
      side * 0.088 * s,
      poll[1] - 0.005 * s,
      poll[2] + 0.045 * s,
    ]);
    addN(new SphereGeometry(0.016 * s, 5, 4), 0x0e0a0a, [
      side * 0.035 * s,
      noseAt[1] - 0.01 * s,
      noseAt[2] + 0.06 * s,
    ]);
  }
  if (coat.blaze)
    addN(
      new BoxGeometry(0.05 * s, 0.03 * s, 0.32 * s),
      0xf1ece0,
      [0, (poll[1] + noseAt[1]) / 2 + 0.07 * s, (poll[2] + noseAt[2]) / 2 + 0.03 * s],
      [-headDir - 0.15, 0, 0],
    );
  // Mane: a crest lying along the top of the neck, its locks falling down the right side, and a forelock.
  const heavy = shape.feathered ? 1.35 : 1;
  const upN: Vec3Tuple = [0, nx, -ny];
  addN(
    new BoxGeometry(0.075 * s, 0.07 * s * heavy, nl * 1.08),
    coat.mane,
    [0.015 * s, neckMid[1] + upN[1] * 0.135 * s, neckMid[2] + upN[2] * 0.135 * s],
    [-shape.neckLift, 0, 0.25],
  );
  for (let i = 0; i < 7; i++) {
    const t = 0.06 + (i / 6) * 0.9;
    const len = (0.12 + ((i * 3) % 4) * 0.015) * s * heavy;
    addN(
      new BoxGeometry(0.022 * s, len, 0.085 * s),
      coat.mane,
      [
        0.075 * s,
        neckBase[1] + ny * nl * t + upN[1] * 0.1 * s - len * 0.35,
        neckBase[2] + nx * nl * t + upN[2] * 0.1 * s,
      ],
      [-shape.neckLift * 0.4, 0, 0.32 + (i % 2) * 0.12],
    );
  }
  addN(
    new BoxGeometry(0.08 * s, (shape.feathered ? 0.16 : 0.11) * s, 0.05 * s),
    coat.mane,
    [0, poll[1] + 0.06 * s, poll[2] + 0.1 * s],
    [0.6, 0, 0],
  );
  // The bridle: a noseband and cheek straps.
  const bridle: BufferGeometry[] = [
    painted(new TorusGeometry(0.085 * s, 0.012 * s, 4, 12), LEATHER, {
      at: rel(along(0.24)),
      rot: [headDir, 0, 0],
    }),
  ];
  for (const side of [-1, 1])
    bridle.push(
      painted(new BoxGeometry(0.012 * s, 0.22 * s, 0.02 * s), LEATHER, {
        at: rel([side * 0.1 * s, poll[1] - 0.06 * s, poll[2] + 0.06 * s]),
        rot: [-0.5, 0, 0],
      }),
    );
  const neck = new Group();
  neck.position.set(...neckBase);
  const neckMesh = new Mesh(
    shadeVertical(mergeParts(neckParts), { bottom: 0.8, top: 1.06, underside: 0.75 }),
    PAINTED_SMOOTH,
  );
  neckMesh.castShadow = true;
  neck.add(neckMesh);
  neck.add(new Mesh(mergeParts(bridle), PAINTED_FLAT));
  body.add(neck);

  // ---- Tail on its own pivot at the dock.
  const dock: Vec3Tuple = [0, backY + 0.08 * s, -halfLen - 0.06 * s];
  const tailParts: BufferGeometry[] = [];
  const addT = (g: BufferGeometry, at: Vec3Tuple, rot: Vec3Tuple): void =>
    add(g, coat.mane, [at[0] - dock[0], at[1] - dock[1], at[2] - dock[2]], rot, tailParts);
  addT(
    new CylinderGeometry(0.04 * s, 0.07 * s, 0.25 * s, 7),
    [0, backY + 0.02 * s, -halfLen - 0.14 * s],
    [-0.9, 0, 0],
  );
  addT(
    new ConeGeometry(0.1 * s, 0.62 * s, 8),
    [0, backY - 0.32 * s, -halfLen - 0.24 * s],
    [Math.PI + 0.25, 0, 0],
  );
  addT(
    new ConeGeometry(0.07 * s, 0.4 * s, 6),
    [0.04 * s, backY - 0.4 * s, -halfLen - 0.2 * s],
    [Math.PI + 0.15, 0, 0.1],
  );
  const tail = new Group();
  tail.position.set(...dock);
  const tailMesh = new Mesh(mergeParts(tailParts), PAINTED_SMOOTH);
  tailMesh.castShadow = true;
  tail.add(tailMesh);
  body.add(tail);

  // Coat markings.
  if (coat.patches !== undefined)
    for (const [x, y, z, k] of [
      [1, 0.05, 0.25, 1.0],
      [-1, -0.02, -0.3, 0.9],
      [1, 0.0, -0.45, 0.7],
    ] as const)
      add(new SphereGeometry(r * 0.55 * k, 8, 6), coat.patches, [x * r * 0.66, backY + y * s, z * halfLen]);
  if (coat.dapples !== undefined)
    for (let i = 0; i < 10; i++)
      add(new SphereGeometry(0.045 * s, 6, 4), coat.dapples, [
        (i % 2 ? 1 : -1) * r * 0.98,
        backY + ((i * 37) % 5) * 0.03 * s - 0.05 * s,
        -halfLen * 0.8 + ((i * 53) % 9) * 0.1 * halfLen,
      ]);
  const mesh = new Mesh(
    shadeVertical(mergeParts(parts), { bottom: 0.78, top: 1.06, underside: 0.72 }),
    PAINTED_SMOOTH,
  );
  mesh.castShadow = true;
  body.add(mesh);

  // ---- Legs: an upper leg from inside the shoulder / thigh down to the knee or hock, then the lower leg.
  const hipY = backY - r * 0.45;
  const kneeY = legLen * 0.5;
  const upperLen = hipY - kneeY;
  const sock = coat.socks ? 0xf1ece0 : coat.legs;
  const upperGeo = (front: boolean): BufferGeometry =>
    mergeParts([
      painted(new CylinderGeometry((front ? 0.085 : 0.1) * s, 0.052 * s, upperLen, 10), coat.body, {
        at: [0, -upperLen / 2, 0],
      }),
      painted(new SphereGeometry((front ? 0.09 : 0.11) * s, 8, 6), coat.body, { at: [0, -0.02 * s, 0] }),
    ]);
  const lowerGeo = (front: boolean): BufferGeometry => {
    // The knee (or hock) joint, the cannon, the fetlock, the pastern and the hoof.
    const g = [
      painted(new SphereGeometry((front ? 0.055 : 0.06) * s, 8, 6), coat.legs, {
        at: [0, 0, front ? 0 : -0.015 * s],
      }),
      painted(new CylinderGeometry(0.042 * s, 0.038 * s, kneeY * 0.66, 8), coat.legs, {
        at: [0, -kneeY * 0.36, 0],
      }),
      painted(new SphereGeometry(0.048 * s, 8, 6), sock, { at: [0, -kneeY * 0.74, 0.004 * s] }),
      painted(new CylinderGeometry(0.04 * s, 0.047 * s, kneeY * 0.14, 8), sock, {
        at: [0, -kneeY * 0.84, 0.012 * s],
        rot: [0.25, 0, 0],
      }),
      painted(new CylinderGeometry(0.05 * s, 0.062 * s, 0.07 * s, 9), HOOF, {
        at: [0, -kneeY + 0.035 * s, 0.018 * s],
      }),
    ];
    if (shape.feathered)
      g.push(
        painted(new ConeGeometry(0.09 * s, 0.15 * s, 8), coat.mane, {
          at: [0, -kneeY + 0.12 * s, 0],
          rot: [Math.PI, 0, 0],
        }),
      );
    return mergeParts(g);
  };
  interface Leg {
    hip: Group;
    knee: Group;
    front: boolean;
    /** Where in the stride this leg is (four-beat walk: LH 0, LF 0.25, RH 0.5, RF 0.75). */
    beat: number;
  }
  const legs: Leg[] = [];
  const frontGeo = [upperGeo(true), lowerGeo(true)] as const;
  const hindGeo = [upperGeo(false), lowerGeo(false)] as const;
  for (const [x, z, beat] of [
    [-1, 1, 0.25],
    [1, 1, 0.75],
    [-1, -1, 0],
    [1, -1, 0.5],
  ] as const) {
    const front = z > 0;
    const [ug, lg] = front ? frontGeo : hindGeo;
    const hip = new Group();
    hip.position.set(x * 0.14 * s * shape.girth, hipY, z * (front ? 0.43 : 0.45) * s * shape.length);
    const upper = new Mesh(ug, PAINTED_SMOOTH);
    upper.castShadow = true;
    hip.add(upper);
    const knee = new Group();
    knee.position.set(0, -upperLen, 0);
    const lower = new Mesh(lg, PAINTED_SMOOTH);
    lower.castShadow = true;
    knee.add(lower);
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee, front, beat });
  }

  // Tack: a team saddle cloth, a leather saddle with pommel and cantle, a girth and stirrups.
  const tack = mergeParts([
    painted(new CylinderGeometry(r * 1.07, r * 1.07, 0.42 * s, 14, 1, true, -1.2, 2.4), team, {
      at: [0, backY, 0.05 * s],
      rot: [Math.PI / 2, 0, 0],
    }),
    // A rounded seat between a raised pommel (front) and cantle (back), each an arch across the back.
    painted(seatGeo(s), LEATHER, { at: [0, backY + r + 0.005 * s, 0.05 * s] }),
    painted(new TorusGeometry(0.085 * s, 0.026 * s, 5, 10, Math.PI), LEATHER, {
      at: [0, backY + r - 0.02 * s, 0.21 * s],
    }),
    painted(new TorusGeometry(0.1 * s, 0.03 * s, 5, 10, Math.PI), LEATHER, {
      at: [0, backY + r - 0.01 * s, -0.11 * s],
    }),
    painted(new TorusGeometry(r * 1.06, 0.014 * s, 4, 18, Math.PI), LEATHER, {
      at: [0, backY, 0.14 * s],
      rot: [0, Math.PI / 2, Math.PI],
    }),
    ...[-1, 1].flatMap((side) => [
      painted(new BoxGeometry(0.015 * s, 0.4 * s, 0.03 * s), LEATHER, {
        at: [side * (r + 0.02 * s), backY - 0.05 * s, 0.08 * s],
      }),
      painted(new BoxGeometry(0.08 * s, 0.02 * s, 0.06 * s), IRON, {
        at: [side * (r + 0.03 * s), backY - 0.26 * s, 0.08 * s],
      }),
    ]),
  ]);
  const tackMesh = new Mesh(tack, PAINTED_FLAT);
  body.add(tackMesh);
  // Packs: two bags slung over the back (a pack horse).
  const packs = new Mesh(
    mergeParts([
      painted(new BoxGeometry(0.2 * s, 0.32 * s, 0.45 * s), 0x8a6a48, {
        at: [-(r + 0.08 * s), backY, -0.05 * s],
      }),
      painted(new BoxGeometry(0.2 * s, 0.32 * s, 0.45 * s), 0x8a6a48, {
        at: [r + 0.08 * s, backY, -0.05 * s],
      }),
      painted(new BoxGeometry(r * 2.4, 0.06 * s, 0.4 * s), 0x6a4428, {
        at: [0, backY + r + 0.02 * s, -0.05 * s],
      }),
    ]),
    PAINTED_FLAT,
  );
  packs.visible = false;
  body.add(packs);
  // A harness for pulling: a padded collar at the shoulders and traces back along the flanks.
  const harness = new Mesh(
    mergeParts([
      painted(new TorusGeometry(0.17 * s, 0.045 * s, 6, 12), LEATHER, {
        at: [0, neckBase[1] - 0.02 * s, neckBase[2] - 0.02 * s],
        rot: [Math.PI / 2 - 0.5, 0, 0],
      }),
      ...[-1, 1].map((side) =>
        painted(new BoxGeometry(0.02 * s, 0.03 * s, halfLen * 2 + 0.5 * s), LEATHER, {
          at: [side * (r + 0.03 * s), backY - 0.1 * s, -0.25 * s],
        }),
      ),
    ]),
    PAINTED_FLAT,
  );
  harness.visible = false;
  body.add(harness);

  // ---- Motion.
  const STANCE = 0.6;
  const REACH = 0.32;
  const stride = (leg: Leg, phase: number): void => {
    const c = (((phase + leg.beat) % 1) + 1) % 1;
    if (c < STANCE) {
      // Planted: the leg sweeps from reaching forward to pushing back, nearly straight.
      const t = c / STANCE;
      leg.hip.rotation.x = -REACH + 2 * REACH * t;
      leg.knee.rotation.x = leg.front ? 0.04 : -0.06 - 0.08 * t;
    } else {
      // Lifted: it swings forward with the knee (or hock) bent, the hoof tucked up.
      const t = (c - STANCE) / (1 - STANCE);
      const ease = t * t * (3 - 2 * t);
      const lift = Math.sin(t * Math.PI);
      leg.hip.rotation.x = REACH - 2 * REACH * ease - lift * (leg.front ? 0.12 : 0.05);
      leg.knee.rotation.x = lift * (leg.front ? 1.15 : 0.85);
    }
  };
  let walking = false;
  const seed = (coat.body % 97) * 0.13 + (team % 13) * 0.7;
  const idle = (time: number): void => {
    // A hind leg rested on its toe; the weight shifts from time to time.
    const shift = Math.sin(time * 0.21 + seed) > 0 ? 2 : 3;
    legs.forEach((leg, i) => {
      const resting = i === shift;
      leg.hip.rotation.x = resting ? 0.06 : leg.front ? -0.02 : 0.02;
      leg.knee.rotation.x = resting ? 0.42 : 0;
    });
    // Grazing now and then (head down for a few seconds), else a slow bob and a look about.
    const cycle = (time * 0.07 + seed) % 1;
    const graze = cycle > 0.72 ? Math.sin(((cycle - 0.72) / 0.28) * Math.PI) : 0;
    neck.rotation.x = graze * 1.05 + Math.sin(time * 0.9 + seed) * 0.03;
    neck.rotation.y = Math.sin(time * 0.33 + seed) * 0.12 * (1 - graze);
    // The tail swishes in bursts, at the flies.
    const burst = Math.max(0, Math.sin(time * 0.5 + seed * 2));
    tail.rotation.z = Math.sin(time * 6.5) * 0.35 * burst * burst;
    tail.rotation.x = 0.05 + Math.sin(time * 0.7) * 0.04;
    body.position.y = Math.sin(time * 1.3 + seed) * 0.004 * s;
    body.rotation.x = 0;
    body.rotation.z = shift === 2 ? 0.012 : -0.012;
  };
  idle(seed);
  // Standing horses animate themselves (herds, paddocks, the lab), just before they're drawn.
  mesh.onBeforeRender = () => {
    if (!walking) idle(performance.now() / 1000 + seed);
  };
  return {
    root,
    saddle: backY + r + 0.06 * s,
    setPacks(on) {
      packs.visible = on;
      tackMesh.visible = !on;
    },
    setHarness(on) {
      harness.visible = on;
      tackMesh.visible = !on;
    },
    animate(phase, moving) {
      walking = moving;
      if (!moving) return;
      for (const leg of legs) stride(leg, phase);
      // The body dips as each hoof lands; the head nods twice a stride; the tail swings with the hips.
      const t = phase * Math.PI * 2;
      body.position.y = Math.abs(Math.sin(t * 2)) * 0.03 * s - 0.01 * s;
      body.rotation.x = Math.sin(t * 2) * 0.012;
      body.rotation.z = Math.sin(t) * 0.02;
      neck.rotation.x = Math.sin(t * 2 + 0.6) * 0.07;
      neck.rotation.y = 0;
      tail.rotation.z = Math.sin(t) * 0.12;
      tail.rotation.x = 0.1;
    },
  };
}

const COB: Shape = { size: 1, girth: 1.08, length: 1, leg: 0.95, neckLift: 0.75, neckLength: 0.5 };
const COURSER: Shape = { size: 1.08, girth: 0.92, length: 1.06, leg: 1.1, neckLift: 0.95, neckLength: 0.56 };
const HIGHLAND: Shape = {
  size: 0.9,
  girth: 1.15,
  length: 0.92,
  leg: 0.85,
  neckLift: 0.6,
  neckLength: 0.42,
  feathered: true,
};

const COB_COATS: readonly RoundCoat[] = [
  { body: 0x7a4a2a, mane: 0x1e1612, legs: 0x241a14 },
  { body: 0x9a5a2e, mane: 0x6a3a1e, legs: 0x8a4e28, blaze: true },
  { body: 0x2a2220, mane: 0x141010, legs: 0x1a1414, socks: true },
  { body: 0x9e9a94, mane: 0x4a4644, legs: 0x5a5654, dapples: 0xc8c4be },
  { body: 0xd8b878, mane: 0xf0e4c8, legs: 0xc8a868, blaze: true },
  { body: 0xf0ece4, mane: 0x2a2220, legs: 0x3a3230, patches: 0x3a2a20 },
];
const COURSER_COATS: readonly RoundCoat[] = [
  { body: 0x5a3220, mane: 0x141010, legs: 0x1e1612, blaze: true },
  { body: 0xb8986a, mane: 0x3a2a1e, legs: 0x3a2a1e },
  { body: 0xd8d4cc, mane: 0xb8b4ac, legs: 0x9a968e },
  { body: 0x1e1816, mane: 0x0e0a0a, legs: 0x0e0a0a, blaze: true, socks: true },
  { body: 0x8a3a1e, mane: 0x8a3a1e, legs: 0x6a2a14, socks: true },
];
const HIGHLAND_COATS: readonly RoundCoat[] = [
  { body: 0xb89a6a, mane: 0x2a2018, legs: 0x3a2a1e },
  { body: 0x6a6460, mane: 0x2a2624, legs: 0x3a3634, dapples: 0x8a8480 },
  { body: 0x3a2a22, mane: 0x1a1210, legs: 0x1a1210 },
  { body: 0x9a5a2e, mane: 0xe0c890, legs: 0x8a4e28, blaze: true },
  { body: 0xe8e0d0, mane: 0xd0c8b8, legs: 0xa8a090, patches: 0x7a4a2a },
];

/** A coat from the set: `coat` picks one (a herd's horses differ); none given, the first. */
function coatOf(coats: readonly RoundCoat[], coat = 0): RoundCoat {
  return coats[Math.abs(Math.floor(coat)) % coats.length] ?? (coats[0] as RoundCoat);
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
  {
    id: 'rounded-cob',
    name: 'Rounded Cob',
    description:
      'A sturdy, rounded farm horse with a full mane and tail, a leather saddle with stirrups on a team cloth. Six coats mixed in a herd: bay, chestnut, black, dapple grey, palomino and piebald.',
    round: 2,
    build: (team, coat) => roundHorse(COB, coatOf(COB_COATS, coat), team),
  },
  {
    id: 'sleek-courser',
    name: 'Sleek Courser',
    description:
      'A taller, slimmer riding horse with long legs and a high, arched neck. Five coats: dark bay, dun, grey, black with socks, and red chestnut.',
    round: 2,
    build: (team, coat) => roundHorse(COURSER, coatOf(COURSER_COATS, coat), team),
  },
  {
    id: 'shaggy-highland',
    name: 'Shaggy Highland',
    description:
      'A small, stocky hill pony with a heavy mane and forelock and shaggy feathered hooves. Five coats: dun, dapple grey, black, flaxen chestnut and skewbald.',
    round: 2,
    build: (team, coat) => roundHorse(HIGHLAND, coatOf(HIGHLAND_COATS, coat), team),
  },
];

// ---------------------------------------------------------------- ranches

export interface RanchModel {
  root: Group;
  /** Shows `n` horses in the paddock (up to six). */
  setHorses(n: number): void;
  /** Ranches that grow with their level. */
  setLevel?(level: number, upgrading: boolean): void;
}

export interface RanchVariant extends VariantMeta {
  build(teamColor: number, horse: HorseVariant): RanchModel;
}

/** Up to six horses standing in a paddock, spread over the given spots. */
export function paddockHorses(
  root: Group,
  horse: HorseVariant,
  team: number,
  spots: readonly [number, number, number][],
): (n: number) => void {
  const herd = spots.map(([x, z, yaw], i) => {
    const h = horse.build(team, i);
    // The turn sits on a wrapper: the horse's own animation drives its root.
    const spot = new Group();
    spot.position.set(x, 0, z);
    spot.rotation.y = yaw;
    h.root.scale.setScalar(0.8);
    h.animate(i * 0.37, false);
    spot.add(h.root);
    spot.visible = false;
    root.add(spot);
    return spot;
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

/**
 * A stable along the back, a rail paddock in front, in five levels (user:
 * "more detail, evolution updates and more texture"): I an open log stable
 * with three stalls, hay, tack and a trough; II a plank hayloft under a
 * gable with a loft door and a lean-to tack shed; III a timber-framed loft
 * with a louvre and a horse weathervane, a team-painted paddock gate and a
 * hay rack; IV a stone ground floor, a stone trough and a mounting block;
 * V a stone stable with arched stalls, a slate roof, a cupola and banners.
 */
function stablePaddock(team: number, horse: HorseVariant): RanchModel {
  const d = new Dressing();
  // Shared at every level: the paddock, its trough, tack and hay.
  const yard = new Kit();
  railFence(yard, [
    [-2.5, -0.7],
    [-2.5, 2.1],
    [-0.7, 2.1],
  ]);
  railFence(yard, [
    [0.7, 2.1],
    [2.5, 2.1],
    [2.5, -0.7],
  ]);
  // Gate posts with a horseshoe over the opening.
  for (const x of [-0.7, 0.7]) yard.box(0.14, 1.4, 0.14, TIMBER_DARK, x, 0.7, 2.1);
  yard.add(
    new TorusGeometry(0.09, 0.02, 4, 10, Math.PI * 1.4),
    IRON,
    [0, 1.25, 2.12],
    [0, 0, -0.7 * Math.PI],
  );
  yard.box(1.5, 0.08, 0.1, TIMBER, 0, 1.38, 2.1);
  // Trodden ground, hay bales, a bucket and a pitchfork.
  yard.box(4.9, 0.02, 2.6, 0x7a6244, 0, 0.012, 0.75);
  for (const [x, z, r] of [
    [-1.95, -0.25, 0.1],
    [-1.6, -0.35, -0.2],
  ] as const) {
    yard.box(0.6, 0.35, 0.4, STRAW, x, 0.18, z, [0, r, 0]);
    for (const dx of [-0.15, 0.15]) yard.box(0.02, 0.36, 0.42, STRAW_DARK, x + dx, 0.18, z, [0, r, 0]);
  }
  yard.box(0.55, 0.3, 0.38, STRAW, -1.8, 0.5, -0.3);
  yard.add(new CylinderGeometry(0.11, 0.09, 0.22, 8), TIMBER, [0.9, 0.11, 1.75]);
  yard.add(new TorusGeometry(0.11, 0.012, 4, 10), IRON, [0.9, 0.2, 1.75], [Math.PI / 2, 0, 0]);
  yard.box(0.025, 1.2, 0.025, TIMBER, -2.25, 0.6, 1.4, [0, 0, 0.25]);
  for (const dx of [-0.05, 0, 0.05]) yard.box(0.01, 0.2, 0.01, IRON, -2.4 + dx, 1.25, 1.4);
  // A saddle over the rail, in the team color.
  yard.box(0.3, 0.12, 0.4, 0x6a4428, 2.5, 0.9, 0.6);
  yard.box(0.32, 0.2, 0.42, team, 2.5, 0.78, 0.6);
  d.from(1, yard);
  // Troughs: a plank one, then stone from IV.
  const trough = new Kit();
  trough.box(1.0, 0.3, 0.35, TIMBER_DARK, 1.6, 0.15, 1.5);
  for (const dx of [-0.25, 0, 0.25]) trough.box(0.02, 0.3, 0.36, 0x3e2a1a, 1.6 + dx, 0.15, 1.5);
  trough.box(0.9, 0.04, 0.28, WATER, 1.6, 0.3, 1.5);
  d.when((l) => l <= 3, trough);
  const stoneTrough = new Kit();
  stoneTrough.box(1.1, 0.4, 0.42, STONE, 1.6, 0.2, 1.5);
  stoneTrough.box(0.95, 0.04, 0.3, WATER, 1.6, 0.4, 1.5);
  stoneTrough.box(0.5, 0.3, 0.5, STONE_LIGHT, -1.6, 0.15, 1.6);
  stoneTrough.box(0.5, 0.15, 0.25, STONE_LIGHT, -1.6, 0.38, 1.48);
  d.from(4, stoneTrough);

  /** The stable's log back and side walls, `rows` high. */
  const logWalls = (k: Kit, rows: number): void => {
    for (let row = 0; row < rows; row++) {
      const y = 0.11 + row * 0.2;
      k.log('x', -2.5, 2.5, y, -2.0, 0.11, LOGS[row % 3] ?? TIMBER);
      for (const x of [-2.4, 2.4]) k.log('z', -2.1, -0.9, y + 0.1, x, 0.11, LOGS[row % 3] ?? TIMBER);
    }
  };
  /** Stall dividers, front posts, a manger in each stall. */
  const stalls = (k: Kit, h: number): void => {
    for (const x of [-0.8, 0.8]) {
      k.box(0.1, h * 0.8, 1.1, TIMBER, x, h * 0.4, -1.45);
      for (let y = 0.2; y < h * 0.8; y += 0.2) k.box(0.11, 0.02, 1.1, TIMBER_DARK, x, y, -1.45);
    }
    for (const x of [-2.4, -0.8, 0.8, 2.4]) k.cyl(0.08, h, TIMBER_DARK, x, h / 2, -0.85);
    for (const x of [-1.6, 0, 1.6]) {
      k.box(0.7, 0.25, 0.25, TIMBER_DARK, x, 0.7, -1.85);
      k.box(0.6, 0.08, 0.2, STRAW, x, 0.84, -1.85);
    }
  };
  /** A pent roof sloping back, with shingle courses. */
  const pent = (k: Kit, y: number, color: number): void => {
    k.box(5.2, 0.08, 1.6, color, 0, y, -1.4, [-0.3, 0, 0]);
    for (const t of [-0.45, -0.1, 0.25])
      k.box(5.22, 0.03, 0.05, SHINGLE_DARK, 0, y + 0.06 - t * 0.31, -1.4 + t, [-0.3, 0, 0]);
  };

  // I: the open log stable under a pent roof.
  const one = new Kit();
  logWalls(one, 6);
  stalls(one, 1.6);
  pent(one, 1.85, SHINGLE);
  one.box(5.2, 0.1, 0.06, team, 0, 1.62, -0.62);
  d.only(1, one);

  // II and III: a hayloft above the stalls under a gable.
  const loft = (k: Kit, framed: boolean): void => {
    logWalls(k, 6);
    stalls(k, 1.6);
    k.box(5.0, 0.12, 1.4, TIMBER_DARK, 0, 1.62, -1.4);
    if (framed) {
      k.box(5.0, 1.0, 1.3, PLASTER, 0, 2.15, -1.4);
      for (const x of [-2.45, -1.6, -0.8, 0, 0.8, 1.6, 2.45])
        k.box(0.1, 1.02, 1.32, TIMBER_DARK, x, 2.15, -1.4);
      for (const x of [-2.0, 2.0])
        k.box(0.08, 1.1, 0.06, TIMBER_DARK, x, 2.15, -0.74, [0, 0, x > 0 ? 0.6 : -0.6]);
    } else {
      k.box(5.0, 1.0, 1.3, PLANKS, 0, 2.15, -1.4);
      for (let x = -2.4; x <= 2.41; x += 0.3) k.box(0.03, 1.0, 1.32, TIMBER_DARK, x, 2.15, -1.4);
    }
    // The loft door with hay showing and a hoist beam.
    k.box(0.8, 0.7, 0.05, 0x3a2616, 0, 2.15, -0.73);
    k.box(0.6, 0.25, 0.06, STRAW, 0, 1.95, -0.71);
    k.box(0.1, 0.1, 0.8, TIMBER_DARK, 0, 2.75, -0.45);
    k.box(0.015, 0.5, 0.015, ROPE, 0, 2.45, -0.12);
    k.gable(1.9, 5.4, 2.65, 0.9, SHINGLE, 0, -1.4, 'x');
    k.box(5.2, 0.1, 0.06, team, 0, 1.55, -0.62);
  };
  const two = new Kit();
  loft(two, false);
  // A lean-to tack shed on the east end.
  // A lean-to tack shed in the paddock's east corner (inside the footprint).
  for (const z of [-0.55, 0.25]) two.cyl(0.06, 1.4, TIMBER_DARK, 1.95, 0.7, z);
  two.box(0.7, 0.06, 1.0, SHINGLE, 2.15, 1.38, -0.15, [0, 0, 0.3]);
  two.box(0.05, 1.3, 0.9, PLANKS, 2.42, 0.65, -0.15);
  two.box(0.3, 0.12, 0.4, 0x6a4428, 2.25, 0.8, -0.15);
  d.only(2, two);
  const three = new Kit();
  loft(three, true);
  // A louvre on the ridge with a horse weathervane.
  three.box(0.5, 0.4, 0.5, TIMBER, 0.9, 3.7, -1.4);
  three.cone(0.45, 0.4, SHINGLE, 0.9, 4.1, -1.4);
  three.cyl(0.02, 0.5, IRON, 0.9, 4.5, -1.4, undefined, 4);
  three.box(0.3, 0.15, 0.03, IRON, 0.9, 4.72, -1.4);
  three.box(0.06, 0.12, 0.03, IRON, 1.05, 4.8, -1.4);
  d.only(3, three);
  // The team-painted paddock gate and a hay rack, from III.
  const gate = new Kit();
  for (const y of [0.4, 0.75, 1.05]) gate.box(0.65, 0.08, 0.06, team, -0.35, y, 2.1);
  gate.box(0.65, 0.08, 0.06, TIMBER, -0.35, 0.72, 2.1, [0, 0, 0.5]);
  gate.box(0.9, 0.6, 0.3, TIMBER_DARK, -1.6, 0.8, 0.4);
  for (let x = -2.0; x <= -1.2; x += 0.1) gate.box(0.02, 0.6, 0.32, TIMBER, x, 0.8, 0.4);
  gate.box(0.8, 0.2, 0.25, STRAW, -1.6, 1.05, 0.4);
  d.from(3, gate);

  // IV: a stone ground floor under the timber loft, a slate roof.
  const four = new Kit();
  four.box(5.0, 1.6, 0.3, STONE, 0, 0.8, -2.0);
  for (const x of [-2.4, 2.4]) four.box(0.3, 1.6, 1.3, STONE, x, 0.8, -1.4);
  for (let y = 0.35; y < 1.6; y += 0.35) four.box(5.02, 0.03, 0.32, STONE_DARK, 0, y, -2.0);
  stalls(four, 1.6);
  four.box(5.0, 0.12, 1.4, TIMBER_DARK, 0, 1.62, -1.4);
  four.box(5.0, 1.0, 1.3, PLASTER, 0, 2.15, -1.4);
  for (const x of [-2.45, -1.6, -0.8, 0, 0.8, 1.6, 2.45])
    four.box(0.1, 1.02, 1.32, TIMBER_DARK, x, 2.15, -1.4);
  four.box(0.8, 0.7, 0.05, 0x3a2616, 0, 2.15, -0.73);
  four.gable(1.9, 5.4, 2.65, 0.9, SLATE, 0, -1.4, 'x');
  four.box(5.2, 0.1, 0.06, team, 0, 1.55, -0.62);
  four.box(0.6, 1.8, 0.6, STONE, -1.9, 3.0, -1.6);
  d.only(4, four);

  // V: a stone stable with arched stalls, a slate roof, a cupola and banners.
  const five = new Kit();
  five.box(5.0, 2.6, 1.3, STONE, 0, 1.3, -1.4);
  for (let y = 0.4, row = 0; y < 2.6; y += 0.4, row++) {
    five.box(5.02, 0.03, 1.32, STONE_DARK, 0, y, -1.4);
    for (let x = -2.3 + (row % 2) * 0.3; x < 2.4; x += 0.6)
      five.box(0.03, 0.36, 0.02, STONE_DARK, x, y - 0.2, -0.74);
  }
  for (const x of [-1.6, 0, 1.6]) {
    five.box(0.9, 1.3, 0.06, 0x2a1d12, x, 0.65, -0.72);
    five.add(
      new CylinderGeometry(0.45, 0.45, 0.07, 10, 1, false, 0, Math.PI),
      0x2a1d12,
      [x, 1.3, -0.72],
      [Math.PI / 2, 0, Math.PI / 2],
    );
    five.box(1.0, 0.1, 0.1, STONE_LIGHT, x, 1.85, -0.7);
    five.box(0.5, 0.08, 0.05, team, x, 0.95, -0.68);
  }
  five.window(-0.8, 2.15, -0.72, 'z+', 0.35, STONE_DARK);
  five.window(0.8, 2.15, -0.72, 'z+', 0.35, STONE_DARK);
  five.gable(1.9, 5.4, 2.6, 0.9, SLATE, 0, -1.4, 'x');
  five.box(0.55, 0.5, 0.55, PLASTER, 0, 3.7, -1.4);
  five.box(0.57, 0.08, 0.57, TIMBER_DARK, 0, 3.5, -1.4);
  five.cone(0.5, 0.5, SLATE, 0, 4.2, -1.4);
  five.cyl(0.02, 0.5, IRON, 0, 4.6, -1.4, undefined, 4);
  five.box(0.3, 0.15, 0.03, GOLD, 0, 4.8, -1.4);
  banner(five, team, -2.15, 2.4, -0.72, 0.36, 1.0);
  banner(five, team, 2.15, 2.4, -0.72, 0.36, 1.0);
  d.only(5, five);

  for (const lv of [2, 3, 4, 5]) d.building(lv, scaffold(new Kit(), -2.5, 2.5, -2.1, -0.7, 3.0));
  const done = d.done();
  const root = done.root as Group;
  const setHorses = paddockHorses(root, horse, team, [
    [-1.4, 0.5, 0.6],
    [0.2, 1.0, -0.4],
    [1.4, 0.2, 2.6],
    [-0.6, 1.5, 1.6],
    [-1.6, 1.4, -2.2],
    [0.9, -0.2, 0.2],
  ]);
  return { root, setHorses, setLevel: done.setLevel };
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
      'A stable along the back and a rail paddock with hay, tack, a bucket and a saddle on the rail. I an open log stable; II a plank hayloft and a tack shed; III a timber-framed loft with a louvre and horse weathervane, a team gate and hay rack; IV a stone ground floor, stone trough and mounting block; V a stone stable with arched stalls, a cupola and banners.',
    round: 1,
    levels: 5,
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
  {
    id: 'stable-yard',
    name: 'Stable Yard',
    description:
      'The Timber Yard recipe for the ranch: a fenced stable yard with the herd in its own railed paddock. I tents and a rope pen, a groom brushing, hay; II open stalls with a manger, the paddock railed, a bucket; III the stable house beside the stalls, a stable hand carrying hay; IV stone posts, a stone trough, a farrier at the anvil, the banner; V slate, a tack rack. The fence grows: rope, wattle, rails, palisade, stone.',
    round: 3,
    levels: 5,
    build: stableYardRanch,
  },
  {
    id: 'horse-farm',
    name: 'Horse Farm',
    description:
      'Your Stable & Paddock on the bigger plot, with what was missing around it: a round training ring where a horse walks round on its own while the trainer stands in the middle (II on), a groom at work (real people, not blocks), hay, a hay barn (III), a farrier at the anvil (IV); the whole plot fenced as it grows. The herd still stands in the paddock.',
    round: 3,
    levels: 5,
    build: horseFarm,
  },
  {
    id: 'stud-farm',
    name: 'Stud Farm',
    description:
      'Stable & Paddock and Stable Yard combined: a long row of open stalls across the back with horses standing in them (two at I, four at III, six at V; the row grows longer at III, stone posts IV, slate V), the herd in a railed paddock on the left, a training ring on the right with two horses walking round it and a trainer, a groom carrying hay, a farrier at the anvil (IV), the banner (III).',
    round: 3,
    levels: 5,
    build: studFarm,
  },
  {
    id: 'riding-school',
    name: 'Riding School',
    description:
      'An oval sanded track round the plot with horses walking it (one at I, two at III, three at V), jumps in the middle (one more at II, III and IV), a trainer watching, the stall row across the back (longer from III), the herd waiting by the stalls.',
    round: 3,
    levels: 5,
    build: ridingSchool,
  },
  {
    id: 'riding-grounds',
    name: 'Riding Grounds',
    description:
      'Riding School on a much bigger plot: a wide oval track with room round it. The stable is new each level (a picket line and hide lean-to → three thatched stalls → a plank barn with half doors and a swinging hay hoist → a longer barn on stone → stone with a cupola), the middle of the track too (a horse led round a post → a lunging ring with a horse on the line → two jumps → a course of cross poles, a painted wall and an oxer → a water jump). Riders on the track from III (one, two, three), a groom brushing a horse, a farrier at his forge (IV), onlookers on a bench, then a judges’ stand and a roofed judges’ box. The herd stands nose-in at the stall doors, a hay crane swings a bale by the stable at every level, and a horseshoe hangs over the corner and on the gate.',
    round: 4,
    levels: 5,
    build: ridingGrounds,
  },
];

/** Stable Yard (workYards.ts) with the herd in its paddock. */
function stableYardRanch(team: number, horse: HorseVariant): RanchModel {
  const m = stableYard(team);
  return { ...m, setHorses: paddockHorses(m.root, horse, team, RANCH_YARD_SPOTS) };
}

// ---------------------------------------------------------------- round 3: the bigger plot
// (user on Stable & Paddock: "if needed make the whole thing bigger, combine both, think of more
// stuff… people who help the horse should look better than cubes… a place for training horses…
// have them walk, and some stay in the ranch"). 7.2 x 6 m: the stable and paddock you picked,
// a training ring where a horse is walked round, real grooms and a farrier.

const RANCH_PLOT = { minX: -3.53, maxX: 3.53, minZ: -2.93, maxZ: 2.93 };

/**
 * A horse walking a closed path by itself (a training round), its own walk cycle; scenery.
 * Batched into one skinned draw and left out of the building's batch.
 */
export function walkingHorse(
  horse: HorseVariant,
  team: number,
  path: readonly (readonly [number, number])[],
  coat: number,
  offset: number,
  speed = 1.0,
  rider?: (saddle: number) => Object3D,
): Object3D {
  const h = horse.build(team, coat);
  const holder = new Group();
  holder.userData['noBatch'] = true;
  const body = new Group();
  body.scale.setScalar(0.8);
  body.add(h.root);
  if (rider) h.root.add(rider(h.saddle));
  holder.add(body);
  const patch = new Mesh(
    new CircleGeometry(0.4, 8).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: 0x8a7050 }),
  );
  patch.position.y = 0.012;
  body.add(patch);
  const batch = new AutoBatch(body, { checkEvery: 3, skin: body });
  let last = -1;
  patch.onBeforeRender = () => {
    const now = performance.now() / 1000;
    if (now === last) return;
    last = now;
    const dist = (now + offset) * speed;
    const p = along(path, dist);
    body.position.set(p.x, 0, p.z);
    body.rotation.y = p.yaw;
    h.animate(dist / 1.6, true);
    body.updateMatrixWorld(true);
    batch.update();
  };
  return holder;
}

/** A circle path (a training ring) of radius r round (x, z), `n` points. */
export function ringPath(x: number, z: number, r: number, n = 12): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [x + Math.cos(t) * r, z + Math.sin(t) * r] as [number, number];
  });
}

/** A round training ring of rails (a lunging ring) at (x, z). */
function trainingRing(k: Kit, x: number, z: number, r: number): void {
  k.add(new CylinderGeometry(r, r, 0.02, 20), 0xb8a07a, [x, 0.012, z]);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const t2 = ((i + 1) / n) * Math.PI * 2;
    const ax = x + Math.cos(t) * (r + 0.12);
    const az = z + Math.sin(t) * (r + 0.12);
    const bx = x + Math.cos(t2) * (r + 0.12);
    const bz = z + Math.sin(t2) * (r + 0.12);
    k.box(0.07, 0.9, 0.07, TIMBER_DARK, ax, 0.45, az);
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = -Math.atan2(bz - az, bx - ax);
    for (const y of [0.45, 0.8]) k.box(len, 0.05, 0.05, TIMBER, (ax + bx) / 2, y, (az + bz) / 2, [0, yaw, 0]);
  }
}

/** A jump: two wings and a team-striped pole. */
export function jump(k: Kit, team: number, x: number, z: number, yaw = 0): void {
  k.group(x, z, yaw, (g) => {
    for (const s of [-1, 1]) g.box(0.08, 0.7, 0.08, 0xf0eee0, s * 0.55, 0.35, 0);
    g.box(1.1, 0.05, 0.05, team, 0, 0.45, 0);
    g.box(1.1, 0.05, 0.05, 0xf0eee0, 0, 0.25, 0);
  });
}

export function hayStack(k: Kit, x: number, z: number): void {
  for (let i = 0; i < 3; i++)
    k.box(0.55, 0.32, 0.38, 0xd9b765, x + (i % 2) * 0.3, 0.17 + Math.floor(i / 2) * 0.32, z);
}

/** A person at work with the horses (yard people: real figures). */
function hand(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  look: YardLook,
  seed: number,
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

/** Horse Farm: your Stable & Paddock at the back left, a training ring with a horse walked round it. */
function horseFarm(team: number, horse: HorseVariant): RanchModel {
  const base = stablePaddock(team, horse);
  base.root.position.set(-0.9, 0, -0.4);
  const root = new Group();
  root.add(base.root);
  const d = new Dressing();
  root.add(d.root);
  const ring = new Kit();
  trainingRing(ring, 2.5, 1.6, 0.95);
  ring.attach(walkingHorse(horse, team, ringPath(2.5, 1.6, 0.62), 2, 0, 0.9));
  hand(ring, team, 'idle', 2.5, 1.6, 0, 'groom', 1);
  d.from(2, ring);
  const groom = new Kit();
  hand(groom, team, 'tend', 2.4, -0.4, -Math.PI / 2, 'groom', 2);
  hayStack(groom, 1.95, -1.3);
  d.from(1, groom);
  const smith = new Kit();
  hand(smith, team, 'pound', 2.9, 0.35, Math.PI, 'smith', 3);
  d.from(4, prop('Anvil', 2.9, -0.05, 0.3, 0.42));
  d.from(4, smith);
  d.from(3, readyProp(GRAIN, team, 2.75, -2.2, 0.2, 0.8));
  for (let lv = 1; lv <= 5; lv++)
    d.only(lv, enclosure(new Kit(), lv <= 3 ? fenceFor(lv) : 'rail', RANCH_PLOT, [-0.6, 0.6], ['back']));
  const done = d.done();
  return {
    root,
    setHorses: base.setHorses,
    setLevel: (l, up) => {
      base.setLevel?.(l, up);
      done.setLevel(l, up);
    },
  };
}

/** A long row of open stalls along the back, horses standing in them. */
function stallRow(k: Kit, x0: number, x1: number, z: number, level: number): void {
  const n = Math.round((x1 - x0) / 0.75);
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    k.box(0.08, 1.4, 0.08, level >= 4 ? STONE_DARK : TIMBER_DARK, x, 0.7, z + 0.5);
    if (i < n) k.box(0.05, 0.8, 0.9, TIMBER, x, 0.4, z);
  }
  k.box(x1 - x0 + 0.1, 1.5, 0.08, level >= 5 ? STONE : TIMBER, (x0 + x1) / 2, 0.75, z - 0.45);
  k.box(x1 - x0 + 0.4, 0.07, 1.3, level >= 5 ? SLATE : SHINGLE, (x0 + x1) / 2, 1.5, z, [0.22, 0, 0]);
  k.box(x1 - x0, 0.18, 0.16, TIMBER, (x0 + x1) / 2, 0.55, z - 0.3);
}

/** Stud Farm: stalls across the back with horses in them, a paddock with the herd, a training ring. */
function studFarm(team: number, horse: HorseVariant): RanchModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(7.0, 0.02, 5.8, 0x7a6244, 0, 0.01, 0);
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), RANCH_PLOT, [-0.5, 0.5]));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    stallRow(k, -3.3, lv >= 3 ? 1.2 : -0.3, -2.3, lv);
    d.only(lv, k);
  }
  // Horses standing in the stalls (two from I, more from III).
  const stalled: Object3D[] = [];
  for (const [i, x] of [-2.9, -2.15, -1.4, -0.65, 0.1, 0.85].entries()) {
    const h = horse.build(team, i + 3);
    h.root.position.set(x, 0, -2.2);
    h.root.rotation.y = Math.PI;
    h.root.scale.setScalar(0.75);
    h.animate(0, false);
    stalled.push(h.root);
    d.from(i < 2 ? 1 : i < 4 ? 3 : 5, h.root);
  }
  // The paddock on the left (the herd), the ring on the right with a horse walked round it.
  const pad = new Kit();
  const corners: [number, number][] = [
    [-3.3, -1.1],
    [-3.3, 2.6],
    [-0.4, 2.6],
    [-0.4, -1.1],
    [-3.3, -1.1],
  ];
  for (let i = 1; i < corners.length; i++) {
    const [ax, az] = corners[i - 1] ?? [0, 0];
    const [bx, bz] = corners[i] ?? [0, 0];
    fenceRun(pad, 'rail', ax, az, bx, bz);
  }
  d.from(1, pad);
  const ring = new Kit();
  trainingRing(ring, 1.9, 1.0, 1.1);
  ring.attach(walkingHorse(horse, team, ringPath(1.9, 1.0, 0.75), 1, 0, 1.0));
  hand(ring, team, 'idle', 1.9, 1.0, 0, 'groom', 4);
  d.from(2, ring);
  const two = new Kit();
  ring.attach(walkingHorse(horse, team, ringPath(1.9, 1.0, 0.75), 4, 2.4, 1.0));
  hayStack(two, 2.6, -2.3);
  hand(two, team, 'pickup', 2.2, -1.5, Math.PI, 'groom', 5);
  d.from(1, two);
  const smith = new Kit();
  hand(smith, team, 'pound', 3.0, 2.2, Math.PI, 'smith', 6);
  d.from(4, prop('Anvil', 3.0, 1.8, 0.3, 0.42));
  d.from(4, smith);
  d.from(3, banner(new Kit(), team, 3.45, 1.5, -1.0, 0.28, 0.7, -Math.PI / 2));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -3.4, 1.3, -2.9, -1.6, 2.2));
  const done = d.done();
  const root = done.root as Group;
  return {
    root,
    setHorses: paddockHorses(root, horse, team, [
      [-2.6, -0.3, 0.6],
      [-1.2, 0.6, -2.2],
      [-2.3, 1.6, 2.6],
      [-1.0, 1.9, 1.4],
      [-2.8, 0.7, -0.8],
      [-1.5, -0.6, 1.9],
    ]),
    setLevel: done.setLevel,
  };
}

/** Riding School: an oval track round the plot with horses walking it, jumps in the middle, the stable at the back. */
function ridingSchool(team: number, horse: HorseVariant): RanchModel {
  const d = new Dressing();
  const ground = new Kit();
  ground.box(7.0, 0.02, 5.8, 0x6f8a46, 0, 0.01, 0);
  // The track: a sanded oval.
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    ground.add(new CylinderGeometry(0.5, 0.5, 0.02, 10), 0xb8a07a, [
      Math.cos(t) * 2.5,
      0.02,
      0.4 + Math.sin(t) * 1.6,
    ]);
  }
  d.from(1, ground);
  for (let lv = 1; lv <= 5; lv++) d.only(lv, enclosure(new Kit(), fenceFor(lv), RANCH_PLOT, [-0.6, 0.6]));
  for (let lv = 1; lv <= 5; lv++) {
    const k = new Kit();
    stallRow(k, -2.6, lv >= 3 ? 2.6 : 0.4, -2.45, lv);
    d.only(lv, k);
  }
  const oval = Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * Math.PI * 2;
    return [Math.cos(t) * 2.5, 0.4 + Math.sin(t) * 1.6] as [number, number];
  });
  const walkers = new Kit();
  walkers.attach(walkingHorse(horse, team, oval, 0, 0, 1.2));
  d.from(1, walkers);
  const more = new Kit();
  more.attach(walkingHorse(horse, team, oval, 2, 5, 1.2));
  d.from(3, more);
  const most = new Kit();
  most.attach(walkingHorse(horse, team, oval, 5, 10, 1.2));
  d.from(5, most);
  // Jumps in the middle, more with the levels; a trainer watching.
  for (const [lv, x, yaw] of [
    [2, -0.8, 0],
    [3, 0.8, 0],
    [4, 0, Math.PI / 2],
  ] as const) {
    const k = new Kit();
    jump(k, team, x, 0.4, yaw);
    d.from(lv, k);
  }
  const trainer = new Kit();
  hand(trainer, team, 'idle', 0, 1.2, Math.PI, 'groom', 7);
  hayStack(trainer, 3.0, -1.0);
  d.from(1, trainer);
  d.from(4, banner(new Kit(), team, 0, 1.5, 2.9, 0.4, 0.8));
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), -2.7, 2.7, -2.9, -1.8, 2.2));
  const done = d.done();
  const root = done.root as Group;
  return {
    root,
    // The herd waits by the stalls (the walkers are the school's own).
    setHorses: paddockHorses(root, horse, team, [
      [-2.0, -1.4, 0.3],
      [-1.2, -1.5, -0.2],
      [1.2, -1.4, 0.2],
      [2.0, -1.5, -0.3],
      [-3.0, 1.6, 1.4],
      [3.0, 1.7, -1.4],
    ]),
    setLevel: done.setLevel,
  };
}
