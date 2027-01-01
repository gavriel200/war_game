/**
 * The scout's hawk (user: "an upgrade with hawk ... the hawk will fly
 * around the scout"): circles over a scout who released it (sim/hawks.ts).
 * Each look is a small low-poly bird of prey facing +z, wings spread along
 * x on pivots at the shoulders so `animateHawk` can glide and flap them.
 * Seen from below and far away, so the shapes are bold and the colors
 * contrast between back, belly and wing tips.
 */
import {
  BoxGeometry,
  ConeGeometry,
  Group,
  Matrix4,
  type Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { part, pivot } from '../models/modelKit';
import type { VariantMeta } from './types';

export interface HawkModel {
  root: Group;
  /** Left and right wing pivots (rotate about z to flap). */
  wings: [Group, Group];
  /** Seconds per wingbeat when flapping. */
  beat: number;
  /** Perched (upright, wings folded, feet down) or flying. */
  perch(on: boolean): void;
  /** Perched: how far the talons are below the root (m), to stand it on a fist. */
  readonly feet: number;
}

export interface HawkVariant extends VariantMeta {
  /** `coat` picks one of the look's plumages (user: "each one would have diff color"). */
  build(coat?: number): HawkModel;
}

interface HawkLook {
  back: number;
  belly: number;
  tips: number;
  head: number;
  beak: number;
  /** Wing span (m) and tail shape. */
  span: number;
  tail: 'fan' | 'fork' | 'long';
  beat: number;
  /** Dark bars across the wings and tail. */
  bars?: number;
  /** A team-colored jess (leg strap) so a hawk reads as yours. */
  jess?: boolean;
}

const BODY = new SphereGeometry(1, 8, 6);
const HEAD = new SphereGeometry(1, 7, 5);
const BEAK = new ConeGeometry(1, 1, 5);
const SLAB = new BoxGeometry(1, 1, 1);

function bird(look: HawkLook, team = 0x3b6fd0): HawkModel {
  const outer = new Group();
  const root = new Group();
  outer.add(root);
  const s = look.span / 1.2;
  part(BODY, look.back, 0, 0, 0, root, { scale: [0.09 * s, 0.08 * s, 0.22 * s] });
  part(BODY, look.belly, 0, -0.025 * s, 0.02 * s, root, { scale: [0.075 * s, 0.06 * s, 0.17 * s] });
  part(HEAD, look.head, 0, 0.03 * s, 0.2 * s, root, { scale: [0.06 * s, 0.06 * s, 0.07 * s] });
  part(BEAK, look.beak, 0, 0.02 * s, 0.28 * s, root, {
    scale: [0.02 * s, 0.05 * s, 0.02 * s],
    rotation: [Math.PI / 2, 0, 0],
  });
  // Tail behind the body.
  const tail = pivot(root, 0, 0, -0.2 * s);
  if (look.tail === 'fork') {
    for (const side of [-1, 1])
      part(SLAB, look.back, side * 0.035 * s, 0, -0.1 * s, tail, {
        scale: [0.05 * s, 0.012, 0.22 * s],
        rotation: [0, side * 0.25, 0],
      });
  } else {
    const long = look.tail === 'long' ? 1.35 : 1;
    part(SLAB, look.back, 0, 0, -0.08 * s * long, tail, { scale: [0.12 * s, 0.012, 0.17 * s * long] });
    if (look.bars !== undefined)
      for (let i = 1; i <= 2; i++)
        part(SLAB, look.bars, 0, 0.004, -0.06 * i * s * long, tail, { scale: [0.122 * s, 0.012, 0.02 * s] });
  }
  part(SLAB, look.tips, 0, 0.002, -0.17 * s * (look.tail === 'long' ? 1.35 : 1), tail, {
    scale: [0.1 * s, 0.012, 0.03 * s],
  });
  // Wings: an inner arm and an outer hand with darker primaries, swept back a little.
  const wings: Group[] = [];
  for (const side of [-1, 1]) {
    const shoulder = pivot(root, side * 0.06 * s, 0.02 * s, 0.03 * s);
    const half = look.span / 2;
    part(SLAB, look.back, side * half * 0.28, 0, 0, shoulder, {
      scale: [half * 0.56, 0.015, 0.16 * s],
    });
    part(SLAB, look.belly, side * half * 0.28, -0.01, 0.01, shoulder, {
      scale: [half * 0.5, 0.01, 0.12 * s],
    });
    part(SLAB, look.back, side * half * 0.72, 0, -0.03 * s, shoulder, {
      scale: [half * 0.4, 0.014, 0.13 * s],
      rotation: [0, side * 0.22, 0],
    });
    part(SLAB, look.tips, side * half * 0.95, 0, -0.06 * s, shoulder, {
      scale: [half * 0.16, 0.013, 0.11 * s],
      rotation: [0, side * 0.35, 0],
    });
    if (look.bars !== undefined)
      part(SLAB, look.bars, side * half * 0.5, 0.008, -0.02 * s, shoulder, {
        scale: [half * 0.08, 0.012, 0.14 * s],
      });
    wings.push(shoulder);
  }
  if (look.jess) {
    for (const side of [-1, 1])
      part(SLAB, team, side * 0.025 * s, -0.07 * s, -0.08 * s, root, { scale: [0.012, 0.06 * s, 0.012] });
  }
  root.traverse((o) => {
    o.castShadow = false;
  });
  const [l, r] = wings;
  const pair: [Group, Group] = [l ?? new Group(), r ?? new Group()];
  return {
    root: outer,
    wings: pair,
    beat: look.beat,
    feet: 0.07 * s,
    perch: (on) => perchPose(root, pair, on, null),
  };
}

/**
 * Perched: the body tips up (head high), the wings sweep back along it and
 * the legs come down; flying: level, wings out, legs tucked.
 */
function perchPose(
  body: Group,
  wings: [Group, Group],
  on: boolean,
  legs: Group | null,
  head: Group | null = null,
): void {
  body.rotation.x = on ? -0.85 : 0;
  // Sitting upright, the head stays level and looks ahead, the talons grip straight down
  // (audit 2026-12-29: tipped back with the body, the head looked up like an owl's).
  if (head) head.rotation.x = on ? 0.7 : 0;
  wings.forEach((w, i) => {
    if (on) {
      // Folded: the wing's length runs back along the body, its upper side
      // turned out, laid flat against the flank, and about half as long.
      w.quaternion.copy(i === 0 ? FOLD_LEFT : FOLD_RIGHT);
      // Long enough to wrap the flank and reach the tail, as a perched hawk's wings do.
      w.scale.set(0.7, 1, 1);
    } else {
      w.rotation.set(0, 0, 0);
      w.scale.set(1, 1, 1);
    }
  });
  if (legs) {
    legs.visible = on;
    legs.rotation.x = on ? 0.85 : 0;
  }
}

/** Folded wing orientations: length (x) → back (-z), upper side (y) → outward, chord (z) → down. */
const FOLD_RIGHT = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0, -1), new Vector3(1, 0, 0), new Vector3(0, -1, 0)),
);
const FOLD_LEFT = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)),
);

/** Round 2 plumage: back, belly, wing tips, head, the bars across, the face marking. */
interface Plumage {
  back: number;
  belly: number;
  tips: number;
  head: number;
  bars: number;
  /** Face marking (moustache stripe, hood or brow). */
  face: number;
}

interface RaptorLook {
  /** Several plumages; each hawk wears one by its scout (user: "each one would have diff color"). */
  coats: readonly Plumage[];
  span: number;
  /** Primary feathers at each wing tip: falcons fewer and pointed, hawks more and spread. */
  fingers: number;
  /** How wide the tail fans (0: a narrow falcon tail) and its length. */
  tailFan: number;
  tailLength: number;
  beat: number;
  /** A band across the tail's end in another color. */
  tailBand?: number;
}

const BEAK_YELLOW = 0xe0b23a;
const BEAK_TIP = 0x2a2420;
const EYE = 0x161210;
const LEG = 0xe6b840;
const SPHERE = new SphereGeometry(1, 10, 8);

/**
 * Round 2 (user: "improve the model of the bird, it looks like shit now"):
 * a rounder body with a full chest, a hooked beak and dark eyes, a wing of
 * coverts plus separate primary feathers, a fanned tail of feathers, and
 * legs with talons and a team jess for perching on the scout's fist.
 */
function raptor(look: RaptorLook, coatIndex: number, team = 0x3b6fd0): HawkModel {
  const coat = look.coats[Math.abs(coatIndex) % look.coats.length] ?? look.coats[0];
  if (!coat) throw new Error('raptor: no plumage');
  const outer = new Group();
  const body = new Group();
  outer.add(body);
  const s = look.span / 1.2;
  // Body: back, a fuller pale chest with bars.
  part(SPHERE, coat.back, 0, 0.005 * s, 0, body, { scale: [0.085 * s, 0.075 * s, 0.2 * s] });
  // The pale chest a little inside the back's outline (it read as a big pale ball when perched).
  part(SPHERE, coat.belly, 0, -0.018 * s, 0.05 * s, body, { scale: [0.066 * s, 0.062 * s, 0.12 * s] });
  for (let i = 0; i < 3; i++)
    part(SLAB, coat.bars, 0, -0.07 * s, (0.09 - i * 0.045) * s, body, {
      scale: [0.07 * s, 0.006, 0.012 * s],
    });
  // Head with face marking, eyes and a hooked beak.
  const head = pivot(body, 0, 0.045 * s, 0.19 * s);
  part(SPHERE, coat.head, 0, 0, 0, head, { scale: [0.058 * s, 0.056 * s, 0.065 * s] });
  for (const side of [-1, 1]) {
    // The moustache stripe below the eye, set into the cheek (not stuck on it).
    part(SPHERE, coat.face, side * 0.032 * s, -0.02 * s, 0.03 * s, head, {
      scale: [0.02 * s, 0.018 * s, 0.024 * s],
    });
    part(SPHERE, EYE, side * 0.044 * s, 0.008 * s, 0.032 * s, head, {
      scale: [0.014 * s, 0.014 * s, 0.014 * s],
    });
  }
  part(BEAK, BEAK_YELLOW, 0, -0.004 * s, 0.065 * s, head, {
    scale: [0.022 * s, 0.04 * s, 0.022 * s],
    rotation: [Math.PI / 2, 0, 0],
  });
  part(BEAK, BEAK_TIP, 0, -0.016 * s, 0.085 * s, head, {
    scale: [0.012 * s, 0.025 * s, 0.012 * s],
    rotation: [Math.PI * 0.85, 0, 0],
  });
  // Tail: feathers fanned from the rump, banded.
  const tail = pivot(body, 0, 0, -0.17 * s);
  const feathers = Math.max(1, Math.round(look.tailFan * 6));
  const len = look.tailLength * s;
  for (let i = 0; i < feathers; i++) {
    const t = feathers === 1 ? 0 : i / (feathers - 1) - 0.5;
    const f = pivot(tail, 0, 0, 0);
    f.rotation.y = t * look.tailFan * 0.9;
    part(SLAB, coat.back, 0, 0, -len / 2, f, { scale: [0.045 * s, 0.01, len] });
    part(SLAB, coat.bars, 0, 0.006, -len * 0.55, f, { scale: [0.047 * s, 0.006, 0.02 * s] });
    part(SLAB, look.tailBand ?? coat.tips, 0, 0.006, -len * 0.95, f, { scale: [0.047 * s, 0.006, 0.03 * s] });
  }
  // Wings: coverts on the arm, then separate primaries fanned at the hand.
  const wings: Group[] = [];
  const half = look.span / 2;
  for (const side of [-1, 1]) {
    const shoulder = pivot(body, side * 0.06 * s, 0.025 * s, 0.03 * s);
    part(SLAB, coat.back, side * half * 0.3, 0, -0.01 * s, shoulder, {
      scale: [half * 0.6, 0.016, 0.17 * s],
    });
    part(SLAB, coat.belly, side * half * 0.3, -0.011, 0, shoulder, { scale: [half * 0.55, 0.008, 0.13 * s] });
    part(SLAB, coat.bars, side * half * 0.32, 0.01, -0.06 * s, shoulder, {
      scale: [half * 0.55, 0.006, 0.02 * s],
    });
    const hand = pivot(shoulder, side * half * 0.58, 0, -0.02 * s);
    part(SLAB, coat.back, side * half * 0.1, 0, -0.01 * s, hand, { scale: [half * 0.22, 0.014, 0.14 * s] });
    for (let k = 0; k < look.fingers; k++) {
      const t = look.fingers === 1 ? 0 : k / (look.fingers - 1);
      const f = pivot(hand, side * half * 0.2, 0, -0.03 * s + t * 0.08 * s);
      f.rotation.y = side * (0.55 - t * 0.6);
      const flen = half * (0.32 - Math.abs(t - 0.4) * 0.12);
      part(SLAB, coat.tips, (side * flen) / 2, 0, 0, f, { scale: [flen, 0.01, 0.032 * s] });
    }
    wings.push(shoulder);
  }
  // Legs, talons and a team jess: seen when it perches.
  const legs = pivot(body, 0, -0.06 * s, 0.02 * s);
  for (const side of [-1, 1]) {
    part(SPHERE, coat.belly, side * 0.03 * s, 0.005, 0, legs, { scale: [0.03 * s, 0.035 * s, 0.035 * s] });
    part(SLAB, LEG, side * 0.03 * s, -0.04 * s, 0, legs, { scale: [0.012 * s, 0.07 * s, 0.012 * s] });
    for (const dz of [-0.02, 0.012, 0.028])
      part(BEAK, BEAK_TIP, side * 0.03 * s, -0.078 * s, dz * s, legs, {
        scale: [0.006 * s, 0.025 * s, 0.006 * s],
        rotation: [Math.PI / 2, 0, 0],
      });
    part(SLAB, team, side * 0.03 * s, -0.09 * s, -0.01 * s, legs, { scale: [0.008, 0.06 * s, 0.008] });
  }
  outer.traverse((o) => {
    o.castShadow = false;
  });
  const [l, r] = wings;
  const pair: [Group, Group] = [l ?? new Group(), r ?? new Group()];
  perchPose(body, pair, false, legs, head);
  return {
    root: outer,
    wings: pair,
    beat: look.beat,
    feet: 0.11 * s,
    perch: (on) => perchPose(body, pair, on, legs, head),
  };
}

export const HAWK_VARIANTS: readonly HawkVariant[] = [
  {
    id: 'peregrine',
    name: 'Peregrine',
    description: 'Slate-grey back, pale barred belly, dark hood and wing tips: a fast, pointed falcon.',
    round: 1,
    build: () =>
      bird({
        back: 0x5a6470,
        belly: 0xe2dccb,
        tips: 0x2a2e34,
        head: 0x2e3238,
        beak: 0xd9b23a,
        span: 1.1,
        tail: 'fan',
        beat: 0.3,
        bars: 0x3a4048,
      }),
  },
  {
    id: 'red-kite',
    name: 'Red Kite',
    description:
      'Rusty red body and a deep forked tail, pale head, black-tipped wings: easy to spot circling.',
    round: 1,
    build: () =>
      bird({
        back: 0xa8522a,
        belly: 0xc77a44,
        tips: 0x231c18,
        head: 0xd8cdb6,
        beak: 0xe0b040,
        span: 1.4,
        tail: 'fork',
        beat: 0.42,
      }),
  },
  {
    id: 'goshawk',
    name: 'Goshawk',
    description: 'Grey-brown with a long barred tail and broad wings, a pale belly, a team leg strap.',
    round: 1,
    build: () =>
      bird({
        back: 0x6e6658,
        belly: 0xd8d2c2,
        tips: 0x3a342c,
        head: 0x4a443a,
        beak: 0xc9a33a,
        span: 1.25,
        tail: 'long',
        beat: 0.34,
        bars: 0x3e3830,
        jess: true,
      }),
  },
  {
    id: 'golden-eagle',
    name: 'Golden Eagle',
    description: 'Big and dark brown with a golden nape and pale wing patches: the grandest, slow wingbeats.',
    round: 1,
    build: () =>
      bird({
        back: 0x4a3222,
        belly: 0x5e4230,
        tips: 0x1e1610,
        head: 0xc69a4a,
        beak: 0xd8b84a,
        span: 1.7,
        tail: 'fan',
        beat: 0.55,
        bars: 0xd8c8a0,
      }),
  },
  {
    id: 'falcon-two',
    name: 'Falcon (detailed)',
    description:
      "Round 2: a peregrine with a full chest, hooked beak, dark moustache, long pointed primaries and a barred tail. Each scout's bird differs: slate, dark, blue-grey or pale.",
    round: 2,
    build: (coat = 0) =>
      raptor(
        {
          coats: [
            {
              back: 0x5a6470,
              belly: 0xe6e0cf,
              tips: 0x262a30,
              head: 0x2e3238,
              bars: 0x3a4048,
              face: 0x23262b,
            },
            {
              back: 0x3a3e44,
              belly: 0xc9bfaa,
              tips: 0x18191c,
              head: 0x202226,
              bars: 0x2a2c30,
              face: 0x141518,
            },
            {
              back: 0x6b7c8e,
              belly: 0xf0ebe0,
              tips: 0x2e3540,
              head: 0x3a4450,
              bars: 0x4a5664,
              face: 0x2a3038,
            },
            {
              back: 0x8a8478,
              belly: 0xf3eee4,
              tips: 0x4a463e,
              head: 0x6a6458,
              bars: 0x6a645a,
              face: 0x4a463e,
            },
          ],
          span: 1.15,
          fingers: 4,
          tailFan: 0.35,
          tailLength: 0.2,
          beat: 0.3,
        },
        coat,
      ),
  },
  {
    id: 'harris-hawk',
    name: "Harris's Hawk",
    description:
      "Round 2: dark chocolate with chestnut shoulders and a white band at the tail's end; broad wings with five spread fingers. Coats from near-black to warm brown.",
    round: 2,
    build: (coat = 0) =>
      raptor(
        {
          coats: [
            {
              back: 0x3a2a20,
              belly: 0x4a3426,
              tips: 0x1a1410,
              head: 0x30241c,
              bars: 0x8a4a26,
              face: 0x241a14,
            },
            {
              back: 0x2a201a,
              belly: 0x382a20,
              tips: 0x120e0c,
              head: 0x221a14,
              bars: 0x7a3e20,
              face: 0x18120e,
            },
            {
              back: 0x5a4030,
              belly: 0x6a4c36,
              tips: 0x2a1e16,
              head: 0x4a3628,
              bars: 0xa45a2c,
              face: 0x382a20,
            },
          ],
          span: 1.25,
          fingers: 5,
          tailFan: 0.6,
          tailLength: 0.22,
          beat: 0.36,
          tailBand: 0xf1ece0,
        },
        coat,
      ),
  },
  {
    id: 'gyrfalcon',
    name: 'Gyrfalcon',
    description:
      "Round 2: the big northern falcon, the kings' bird. Coats from snow white with dark flecks to silver-grey to dark, so each scout's bird is easy to tell apart.",
    round: 2,
    build: (coat = 0) =>
      raptor(
        {
          coats: [
            {
              back: 0xeceae4,
              belly: 0xf8f6f0,
              tips: 0x5a5a5a,
              head: 0xf2f0ea,
              bars: 0x4a4a4a,
              face: 0xd8d6d0,
            },
            {
              back: 0x9a9c9e,
              belly: 0xe8e6e0,
              tips: 0x3a3c40,
              head: 0x8a8c90,
              bars: 0x4a4c50,
              face: 0x6a6c70,
            },
            {
              back: 0x4a4c50,
              belly: 0xb8b4aa,
              tips: 0x1e2024,
              head: 0x3a3c40,
              bars: 0x2a2c30,
              face: 0x26282c,
            },
          ],
          span: 1.3,
          fingers: 4,
          tailFan: 0.4,
          tailLength: 0.24,
          beat: 0.34,
        },
        coat,
      ),
  },
  {
    id: 'red-tailed-buzzard',
    name: 'Red-tailed Buzzard',
    description:
      'Round 2: a broad soaring hawk: brown back, streaked pale belly, a rufous fanned tail and wide fingered wings. Coats from light to dark.',
    round: 2,
    build: (coat = 0) =>
      raptor(
        {
          coats: [
            {
              back: 0x6a4a30,
              belly: 0xe8dcc4,
              tips: 0x2a1e14,
              head: 0x5a3e28,
              bars: 0x8a6040,
              face: 0x4a3420,
            },
            {
              back: 0x4a3222,
              belly: 0xb89a78,
              tips: 0x1e1610,
              head: 0x3e2a1c,
              bars: 0x6a4630,
              face: 0x2e2016,
            },
            {
              back: 0x8a6a48,
              belly: 0xf2eadc,
              tips: 0x3a2a1c,
              head: 0x7a5a3c,
              bars: 0xa07850,
              face: 0x5a4430,
            },
          ],
          span: 1.4,
          fingers: 5,
          tailFan: 0.75,
          tailLength: 0.2,
          beat: 0.42,
          tailBand: 0xb05a2a,
        },
        coat,
      ),
  },
];

/**
 * Poses a hawk in flight: mostly gliding with wings slightly raised, now
 * and then a few beats (from `time`, offset by `seed` so hawks differ).
 */
/**
 * Seats a perched hawk on a falconer's left fist, out to the side and upright, so its tail and
 * folded wings clear the falconer's chest (lab note, 2026-12-30: "should sit more on the side; now all
 * the feathers are going into the person"). The lab and the game both seat it here.
 */
export function seatOnFist(bird: HawkModel, hand: Object3D): void {
  // The seat only places the bird on the fist; `keepOnFist` turns it upright each frame.
  const seat = new Group();
  seat.position.set(-0.02, 0, 0);
  bird.root.rotation.set(0, 0, 0);
  // Its feet on the top of the glove.
  bird.root.position.set(0, bird.feet + 0.035, 0);
  seat.add(bird.root);
  hand.add(seat);
}

const FIST_UP = new Vector3(0, 1, 0);
const fistAt = new Vector3();
const bodyAt = new Vector3();
const facing = new Quaternion();
const handTurn = new Quaternion();

const elbowAt = new Vector3();

/**
 * Stands a seated bird upright in the world on the glove, facing across the forearm toward the
 * body's side (lab notes, 2026-12-31: "face to the side when held in hand", then "the legs landing
 * on the arm, facing the side, like inwards if he is holding the arm straight"): the arm swings
 * and tilts the fist, so the seat undoes the hand's turn every frame.
 */
export function keepOnFist(bird: HawkModel, body: Object3D): void {
  const seat = bird.root.parent;
  const hand = seat?.parent;
  const elbow = hand?.parent;
  if (!seat || !hand || !elbow) return;
  hand.updateWorldMatrix(true, false);
  hand.getWorldPosition(fistAt);
  elbow.getWorldPosition(elbowAt);
  body.getWorldPosition(bodyAt);
  // Across the forearm (level), the way that points in toward the body.
  let fx = fistAt.x - elbowAt.x;
  let fz = fistAt.z - elbowAt.z;
  const len = Math.hypot(fx, fz) || 1;
  fx /= len;
  fz /= len;
  let nx = -fz;
  let nz = fx;
  if (nx * (bodyAt.x - fistAt.x) + nz * (bodyAt.z - fistAt.z) < 0) {
    nx = -nx;
    nz = -nz;
  }
  // The model faces +z: turn it that way.
  facing.setFromAxisAngle(FIST_UP, Math.atan2(nx, nz));
  hand.getWorldQuaternion(handTurn);
  seat.quaternion.copy(handTurn.invert().multiply(facing));
}

export function animateHawk(m: HawkModel, time: number, seed: number): void {
  const cycle = (time + seed * 1.7) % 6;
  const flapping = cycle < 1.6;
  const lift = flapping ? Math.sin(((time + seed) / m.beat) * Math.PI * 2) * 0.55 : 0.12;
  const [l, r] = m.wings;
  l.rotation.z = -lift;
  r.rotation.z = lift;
}
