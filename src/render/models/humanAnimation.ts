/**
 * Keyframed animation for the human rig: walk cycle (contact → down →
 * passing → up), carrying walk, idle breathing, a two-handed level axe chop
 * and an overhead pickaxe strike, both landing exactly when the sim harvests.
 *
 * The spine has two joints (torso = waist, chest = upper back): bends and
 * twists are shared between them (`spine`) so the back curves instead of
 * hinging at the belt.
 *
 * Rotation conventions (model faces +z): negative x on a shoulder or hip
 * swings the limb forward; positive x on a knee bends it; negative x on an
 * elbow bends the forearm forward. Positive y on hips/torso turns the right
 * (+x) side backward. Positive z on the left shoulder swings that arm toward
 * the body's center.
 */
import { Euler, Quaternion } from 'three';
import { clipSeconds, currentMotionSet, type MotionSet, type MotionUse, sampleClip } from './motionClips';
import type { ResourceType } from '../../sim/types';
import { gripLeftHandOnShaft } from './handGrip';
import { type HumanModel, type HumanTool, JOINTS, type JointName } from './humanRig';

type Angles = readonly [number, number, number];
type PoseInput = Partial<Record<JointName, Angles>> & { lift?: number };

interface Pose {
  angles: Record<JointName, [number, number, number]>;
  /** Vertical offset of the hips (bob / crouch). */
  lift: number;
}

type Ease = 'inOut' | 'in' | 'out' | 'linear';

interface Key {
  t: number;
  pose: Pose;
  /** Easing used from the previous key to this one. */
  ease: Ease;
}

function pose(input: PoseInput): Pose {
  const angles = {} as Record<JointName, [number, number, number]>;
  for (const j of JOINTS) {
    const a = input[j];
    angles[j] = a ? [a[0], a[1], a[2]] : [0, 0, 0];
  }
  return { angles, lift: input.lift ?? 0 };
}

const key = (t: number, input: PoseInput, ease: Ease = 'inOut'): Key => ({ t, pose: pose(input), ease });

/**
 * Spreads a total spine bend (x, forward) and twist (y) over waist and chest.
 * The chest takes a little more of the twist, as the thoracic spine does.
 */
const spine = (x: number, y: number, z = 0): Pick<PoseInput, 'torso' | 'chest'> => ({
  torso: [x * 0.5, y * 0.42, z * 0.5],
  chest: [x * 0.5, y * 0.58, z * 0.5],
});

/** Mirror a pose left↔right (swap sides, flip y/z rotations). */
function mirror(p: Pose): Pose {
  const out = pose({ lift: p.lift });
  for (const j of JOINTS) {
    const src = j.startsWith('l')
      ? (`r${j.slice(1)}` as JointName)
      : j.startsWith('r')
        ? (`l${j.slice(1)}` as JointName)
        : j;
    const [x, y, z] = p.angles[src];
    out.angles[j] = [x, -y, -z];
  }
  return out;
}

function ease(t: number, e: Ease): number {
  switch (e) {
    case 'linear':
      return t;
    case 'in':
      return t * t * t;
    case 'out':
      return 1 - (1 - t) ** 2;
    case 'inOut':
      return t * t * (3 - 2 * t);
  }
}

function sample(keys: readonly Key[], t: number, out: Pose): Pose {
  let i = 1;
  while (i < keys.length - 1 && (keys[i] as Key).t < t) i++;
  const a = keys[i - 1] as Key;
  const b = keys[i] as Key;
  const f = ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1))), b.ease);
  for (const j of JOINTS) {
    const pa = a.pose.angles[j];
    const pb = b.pose.angles[j];
    const o = out.angles[j];
    o[0] = pa[0] + (pb[0] - pa[0]) * f;
    o[1] = pa[1] + (pb[1] - pa[1]) * f;
    o[2] = pa[2] + (pb[2] - pa[2]) * f;
  }
  out.lift = a.pose.lift + (b.pose.lift - a.pose.lift) * f;
  return out;
}

// ---------------------------------------------------------------- walk

/** Half a walk cycle with the right leg leading; the second half is mirrored. */
// The pelvis turns with the leading leg and the shoulders counter-turn
// (chest), the pelvis dips on the swing-leg side mid-stride, and the neck
// cancels it all so the head stays level and looks ahead.
const WALK_CONTACT: PoseInput = {
  hips: [0, -0.1, 0],
  torso: [0.03, 0.03, 0],
  chest: [0.03, 0.11, 0],
  neck: [0, -0.04, 0],
  rHip: [-0.42, 0, 0],
  rKnee: [0.08, 0, 0],
  rAnkle: [0.14, 0, 0],
  lHip: [0.38, 0, 0],
  lKnee: [0.3, 0, 0],
  lAnkle: [-0.38, 0, 0],
  lShoulder: [-0.38, 0, -0.05],
  lElbow: [-0.35, 0, 0],
  rShoulder: [0.32, 0, 0.05],
  rElbow: [-0.15, 0, 0],
  lift: -0.01,
};

const WALK_KEYS: readonly Key[] = [
  key(0, WALK_CONTACT),
  key(0.2, {
    hips: [0, -0.06, 0.03],
    torso: [0.035, 0.02, -0.01],
    chest: [0.035, 0.08, -0.01],
    neck: [0, -0.04, -0.01],
    rHip: [-0.3, 0, 0],
    rKnee: [0.28, 0, 0],
    rAnkle: [0.02, 0, 0],
    lHip: [0.25, 0, 0],
    lKnee: [0.6, 0, 0],
    lAnkle: [-0.45, 0, 0],
    lShoulder: [-0.3, 0, -0.05],
    lElbow: [-0.35, 0, 0],
    rShoulder: [0.25, 0, 0.05],
    rElbow: [-0.2, 0, 0],
    lift: -0.035,
  }),
  key(0.5, {
    hips: [0, 0, 0.05],
    torso: [0.03, 0, -0.02],
    chest: [0.03, 0, -0.02],
    neck: [0, 0, -0.01],
    rHip: [0, 0, 0],
    rKnee: [0.12, 0, 0],
    rAnkle: [-0.12, 0, 0],
    lHip: [-0.25, 0, 0],
    lKnee: [0.95, 0, 0],
    lAnkle: [-0.45, 0, 0],
    lShoulder: [-0.05, 0, -0.06],
    lElbow: [-0.3, 0, 0],
    rShoulder: [0.05, 0, 0.06],
    rElbow: [-0.3, 0, 0],
    lift: 0.012,
  }),
  key(0.75, {
    hips: [0, 0.05, 0.02],
    torso: [0.03, -0.01, -0.01],
    chest: [0.03, -0.06, 0],
    neck: [0, 0.02, -0.01],
    rHip: [0.22, 0, 0],
    rKnee: [0.05, 0, 0],
    rAnkle: [-0.02, 0, 0],
    lHip: [-0.45, 0, 0],
    lKnee: [0.45, 0, 0],
    lAnkle: [-0.1, 0, 0],
    lShoulder: [0.2, 0, -0.05],
    lElbow: [-0.2, 0, 0],
    rShoulder: [-0.25, 0, 0.05],
    rElbow: [-0.3, 0, 0],
    lift: 0.03,
  }),
  { t: 1, pose: mirror(pose(WALK_CONTACT)), ease: 'inOut' },
];

// ---------------------------------------------------------------- chop

/** Wide, low stance (feet apart, knees bent) held through the whole swing. */
const STANCE: PoseInput = {
  lHip: [-0.22, 0, -0.17],
  lKnee: [0.38, 0, 0],
  lAnkle: [-0.16, 0, 0],
  rHip: [0.14, 0, 0.17],
  rKnee: [0.34, 0, 0],
  rAnkle: [-0.48, 0, 0],
};

/**
 * Arm angles are relative to the torso, so a forward-leaning torso already
 * tilts the arms back. `arms(worldAngle, torsoLean)` gives the shoulder x for
 * an arm pointing `worldAngle` radians forward from straight down.
 */
const arms = (worldAngle: number, torsoLean: number): number => -worldAngle - torsoLean;

/**
 * Side (horizontal) felling swing, like a woodsman chopping a standing tree:
 * the hips and torso twist far to the right with the axe drawn back at
 * shoulder height, then unwind so the axe sweeps level through the trunk at
 * about waist height. The arms stay long; the power comes from the twist.
 * The axe is turned in the hands (see `animateHuman`) so its edge leads.
 *
 * Total body twist = hips.y + torso.y; the neck counter-turns to keep the
 * eyes on the tree.
 */
const LEAN = 0.2;
const LEVEL = 1.45; // arms just below horizontal

// Impact: body slightly past square to the tree, arms extended forward.
const IMPACT: PoseInput = {
  ...STANCE,
  hips: [0, -0.3, 0],
  ...spine(LEAN, -0.35),
  neck: [-0.15, 0.6, 0],
  rShoulder: [arms(LEVEL, LEAN), 0, -0.3],
  rElbow: [-0.08, 0, 0],
  lShoulder: [arms(LEVEL, LEAN), 0, 0.5],
  lElbow: [-0.1, 0, 0],
  lift: -0.07,
};

/**
 * How far (radians) a chopping worker turns away from the tree so that the
 * twisted body at impact points the axe straight at the trunk. The woodsman
 * stands side-on to the tree, as in real felling.
 */
export const CHOP_STANCE_YAW = -(
  (IMPACT.hips?.[1] ?? 0) +
  (IMPACT.torso?.[1] ?? 0) +
  (IMPACT.chest?.[1] ?? 0)
);

/** t = 0 is the moment of impact; the strike lands again at t = 1. */
const CHOP_KEYS: readonly Key[] = [
  key(0, IMPACT),
  // Follow-through: momentum carries the body a little further left.
  key(
    0.1,
    {
      ...STANCE,
      hips: [0, -0.42, 0],
      ...spine(LEAN + 0.05, -0.55),
      neck: [-0.15, 0.85, 0],
      rShoulder: [arms(1.35, LEAN + 0.05), 0, -0.3],
      rElbow: [-0.15, 0, 0],
      lShoulder: [arms(1.35, LEAN + 0.05), 0, 0.5],
      lElbow: [-0.2, 0, 0],
      lift: -0.075,
    },
    'out',
  ),
  // Recover: pull the blade free, elbows bend, body squares up.
  key(0.3, {
    ...STANCE,
    hips: [0, -0.05, 0],
    ...spine(0.15, 0.05),
    neck: [-0.1, 0.05, 0],
    rShoulder: [arms(1.15, 0.15), 0, -0.2],
    rElbow: [-0.85, 0, 0],
    lShoulder: [arms(1.15, 0.15), 0, 0.45],
    lElbow: [-0.8, 0, 0],
    lift: -0.05,
  }),
  // Wind-up: twisted far right, axe drawn back level behind the right shoulder.
  key(0.72, {
    ...STANCE,
    hips: [0, 0.55, 0],
    ...spine(0.02, 0.95),
    neck: [-0.05, -1.15, 0],
    rShoulder: [arms(1.6, 0.02), 0, -0.1],
    rElbow: [-0.45, 0, 0],
    lShoulder: [arms(1.55, 0.02), 0, 0.65],
    lElbow: [-0.35, 0, 0],
    lift: -0.04,
  }),
  // Mid-swing: unwinding fast, arms extending.
  key(
    0.88,
    {
      ...STANCE,
      hips: [0, 0.15, 0],
      ...spine(0.15, 0.3),
      neck: [-0.1, -0.35, 0],
      rShoulder: [arms(1.5, 0.15), 0, -0.25],
      rElbow: [-0.12, 0, 0],
      lShoulder: [arms(1.5, 0.15), 0, 0.55],
      lElbow: [-0.12, 0, 0],
      lift: -0.06,
    },
    'in',
  ),
  key(1, IMPACT, 'linear'),
];

// ---------------------------------------------------------------- mine

/** Feet apart front to back, knees bent: braced for an overhead strike. */
const MINE_STANCE: PoseInput = {
  lHip: [-0.32, 0, -0.1],
  lKnee: [0.4, 0, 0],
  lAnkle: [-0.1, 0, 0],
  rHip: [0.22, 0, 0.1],
  rKnee: [0.3, 0, 0],
  rAnkle: [-0.4, 0, 0],
};

/** Both hands on the handle: shoulders turned in so the hands meet in front. */
const mineArms = (world: number, lean: number, elbow: number): PoseInput => ({
  rShoulder: [arms(world, lean), 0, -0.32],
  rElbow: [elbow, 0, 0],
  lShoulder: [arms(world, lean), 0, 0.32],
  lElbow: [elbow, 0, 0],
});

const MINE_IMPACT: PoseInput = {
  ...MINE_STANCE,
  ...spine(0.5, 0),
  neck: [-0.25, 0, 0],
  ...mineArms(0.95, 0.5, -0.1),
  lift: -0.09,
};

/**
 * Overhead pickaxe strike facing the rock: the pick goes up over the head,
 * the back arches a little, then the body folds forward and the arms whip
 * down so the point bites the rock at t = 0/1.
 */
const MINE_KEYS: readonly Key[] = [
  key(0, MINE_IMPACT),
  key(
    0.12,
    { ...MINE_STANCE, ...spine(0.55, 0), neck: [-0.25, 0, 0], ...mineArms(0.8, 0.55, -0.15), lift: -0.1 },
    'out',
  ),
  // Pull the pick free and straighten up.
  key(0.35, {
    ...MINE_STANCE,
    ...spine(0.22, 0),
    neck: [-0.1, 0, 0],
    ...mineArms(1.7, 0.22, -0.7),
    lift: -0.05,
  }),
  // Wind-up: pick high over the head, back arched.
  key(0.7, {
    ...MINE_STANCE,
    ...spine(-0.12, 0),
    neck: [0.05, 0, 0],
    ...mineArms(3.0, -0.12, -0.95),
    lift: -0.02,
  }),
  // Swinging down fast.
  key(
    0.88,
    { ...MINE_STANCE, ...spine(0.22, 0), neck: [-0.1, 0, 0], ...mineArms(2.0, 0.22, -0.35), lift: -0.06 },
    'in',
  ),
  key(1, MINE_IMPACT, 'linear'),
];

// ---------------------------------------------------------------- hammer

/** Square to the wall, feet apart, knees soft. */
const HAMMER_STANCE: PoseInput = {
  lHip: [-0.18, 0, -0.1],
  lKnee: [0.22, 0, 0],
  lAnkle: [-0.06, 0, 0],
  rHip: [0.08, 0, 0.1],
  rKnee: [0.18, 0, 0],
  rAnkle: [-0.2, 0, 0],
};

/** The left hand steadies the work (a board, a peg) in front of the chest. */
const STEADY: PoseInput = { lShoulder: [-0.95, 0, 0.25], lElbow: [-0.9, 0, 0] };

const HAMMER_IMPACT: PoseInput = {
  ...HAMMER_STANCE,
  ...STEADY,
  ...spine(0.22, 0),
  neck: [-0.15, 0, 0],
  rShoulder: [arms(1.25, 0.22), 0, -0.15],
  rElbow: [-0.25, 0, 0],
  lift: -0.04,
};

/**
 * Short, quick hammer blows at chest height: the forearm cocks back from the
 * elbow and snaps down, the upper arm lifts a little; impact at t = 0/1.
 */
const HAMMER_KEYS: readonly Key[] = [
  key(0, HAMMER_IMPACT),
  key(0.15, { ...HAMMER_IMPACT, rElbow: [-0.45, 0, 0] }, 'out'),
  key(0.6, {
    ...HAMMER_STANCE,
    ...STEADY,
    ...spine(0.15, 0),
    neck: [-0.12, 0, 0],
    rShoulder: [arms(1.75, 0.15), 0, -0.2],
    rElbow: [-1.75, 0, 0],
    lift: -0.03,
  }),
  key(
    0.85,
    {
      ...HAMMER_STANCE,
      ...STEADY,
      ...spine(0.2, 0),
      neck: [-0.14, 0, 0],
      rShoulder: [arms(1.55, 0.2), 0, -0.18],
      rElbow: [-0.9, 0, 0],
      lift: -0.04,
    },
    'in',
  ),
  key(1, HAMMER_IMPACT, 'linear'),
];

// ---------------------------------------------------------------- attacks

// Militia attacks (user: "animations for their attack shown"), one per
// weapon, each landing at swing 0/1 like the tools: the strike lands, the
// throw lets go. Left foot forward in every stance.

const STRIKE_LAND: PoseInput = {
  ...spine(0.32, -0.3),
  neck: [-0.2, 0.25, 0],
  rShoulder: [-0.85, 0, 0.15],
  rElbow: [-0.15, 0, 0],
  lShoulder: [-0.5, 0, 0.35],
  lElbow: [-0.8, 0, 0],
  lHip: [-0.45, 0, 0],
  lKnee: [0.4, 0, 0],
  lAnkle: [0.05, 0, 0],
  rHip: [0.25, 0, 0],
  rKnee: [0.15, 0, 0],
  lift: -0.05,
};

/** A club brought down overhead from behind the right shoulder. */
const STRIKE_KEYS: readonly Key[] = [
  key(0, STRIKE_LAND),
  key(0.3, { ...STRIKE_LAND, ...spine(0.2, -0.15), rShoulder: [-1.2, 0, 0.1], rElbow: [-0.6, 0, 0] }),
  key(0.7, {
    ...spine(-0.12, 0.45),
    neck: [0.05, -0.3, 0],
    rShoulder: [-2.9, 0, -0.35],
    rElbow: [-1.7, 0, 0],
    lShoulder: [-0.9, 0, 0.3],
    lElbow: [-0.5, 0, 0],
    lHip: [-0.3, 0, 0],
    lKnee: [0.2, 0, 0],
    rHip: [0.15, 0, 0],
    rKnee: [0.1, 0, 0],
    lift: -0.02,
  }),
  key(1, STRIKE_LAND, 'in'),
];

const THRUST_LAND: PoseInput = {
  ...spine(0.3, -0.35),
  neck: [-0.2, 0.3, 0],
  rShoulder: [-1.5, 0, 0.15],
  rElbow: [-0.1, 0, 0],
  lShoulder: [-1.3, 0, 0.45],
  lElbow: [-0.5, 0, 0],
  lHip: [-0.7, 0, 0],
  lKnee: [0.65, 0, 0],
  lAnkle: [0.1, 0, 0],
  rHip: [0.35, 0, 0],
  rKnee: [0.1, 0, 0],
  rAnkle: [-0.2, 0, 0],
  lift: -0.1,
};

/**
 * The spear in both hands (user: "make sure they hold it in two hands and
 * attack better"): chambered back at the hip, the weight on the back foot,
 * then driven forward in a lunge, the arms extending along the shaft. Only
 * the right arm is keyed: the left hand is put on the shaft afterwards
 * (`gripLeftHand`), wherever the spear goes.
 */
const THRUST_KEYS: readonly Key[] = [
  key(0, { ...THRUST_LAND, rShoulder: [-0.5, 0, -0.6], rElbow: [-0.85, 0, 0] }),
  key(0.2, {
    ...THRUST_LAND,
    ...spine(0.25, -0.25),
    rShoulder: [-0.4, 0, -0.7],
    rElbow: [-0.95, 0, 0],
    lift: -0.08,
  }),
  key(0.45, {
    ...spine(0.1, 0.1),
    neck: [-0.1, 0, 0],
    rShoulder: [0.0, 0, -0.7],
    rElbow: [-1.45, 0, 0],
    lHip: [-0.4, 0, 0],
    lKnee: [0.35, 0, 0],
    rHip: [0.2, 0, 0],
    rKnee: [0.25, 0, 0],
    lift: -0.05,
  }),
  // Chambered: drawn back past the hip, the body coiled and leaning back.
  key(0.8, {
    ...spine(-0.08, 0.55),
    neck: [0.02, -0.5, 0],
    rShoulder: [0.35, 0, -0.3],
    rElbow: [-1.75, 0, 0],
    lHip: [-0.4, 0, 0],
    lKnee: [0.25, 0, 0],
    rHip: [0.15, 0, 0],
    rKnee: [0.35, 0, 0],
    lift: -0.06,
  }),
  key(1, { ...THRUST_LAND, rShoulder: [-0.5, 0, -0.6], rElbow: [-0.85, 0, 0] }, 'in'),
];

/**
 * An overhand stab (user: "spear attack needs improving and also more animation variants"): the
 * spear raised over the shoulder, point down, and driven down and forward at the foe's chest.
 */
const THRUST_HIGH_KEYS: readonly Key[] = [
  key(0, { ...THRUST_LAND, rShoulder: [-1.9, 0, -0.25], rElbow: [-0.2, 0, 0] }),
  key(0.3, {
    ...THRUST_LAND,
    ...spine(0.15, -0.15),
    rShoulder: [-2.0, 0, -0.3],
    rElbow: [-0.6, 0, 0],
    lift: -0.07,
  }),
  key(0.65, {
    ...spine(-0.05, 0.3),
    neck: [-0.05, -0.25, 0],
    rShoulder: [-2.6, 0, -0.45],
    rElbow: [-1.2, 0, 0],
    lHip: [-0.3, 0, 0],
    lKnee: [0.25, 0, 0],
    rHip: [0.15, 0, 0],
    rKnee: [0.3, 0, 0],
    lift: -0.03,
  }),
  key(1, { ...THRUST_LAND, rShoulder: [-1.9, 0, -0.25], rElbow: [-0.2, 0, 0] }, 'in'),
];

/** A quick double jab: two short pokes from the hip, the feet planted. */
const THRUST_JAB_KEYS: readonly Key[] = [
  key(0, { ...THRUST_LAND, rShoulder: [-0.7, 0, -0.55], rElbow: [-0.6, 0, 0] }),
  key(0.18, {
    ...THRUST_LAND,
    ...spine(0.15, -0.1),
    rShoulder: [-0.3, 0, -0.65],
    rElbow: [-1.3, 0, 0],
    lift: -0.07,
  }),
  key(0.38, {
    ...THRUST_LAND,
    ...spine(0.25, -0.3),
    rShoulder: [-0.6, 0, -0.55],
    rElbow: [-0.6, 0, 0],
    lift: -0.09,
  }),
  key(0.6, {
    ...THRUST_LAND,
    ...spine(0.1, 0.2),
    rShoulder: [0.1, 0, -0.5],
    rElbow: [-1.6, 0, 0],
    lift: -0.06,
  }),
  key(1, { ...THRUST_LAND, rShoulder: [-0.7, 0, -0.55], rElbow: [-0.6, 0, 0] }, 'in'),
];

/** The spear's blows in turn: the lunge, the overhand stab, the double jab. */
const THRUSTS: readonly (readonly Key[])[] = [THRUST_KEYS, THRUST_HIGH_KEYS, THRUST_JAB_KEYS];

/** The left hand holds the spear this far along the shaft ahead of the right hand (sliding as it thrusts). */
export const SPEAR_GRIP = { near: 0.14, far: 0.36 } as const;

/**
 * The right wrist through the thrust (pitch, yaw), so the shaft stays level
 * and points at the foe while the arm moves: [swing, pitch, yaw].
 */
const THRUST_WRIST: readonly (readonly [number, number, number])[] = [
  [0, -0.5, 0],
  [0.2, -0.5, 0],
  [0.45, -0.1, -0.1],
  [0.8, 0.1, -0.5],
  [1, -0.5, 0],
];

function thrustWrist(
  t: number,
  out: { pitch: number; yaw: number },
  table: readonly (readonly [number, number, number])[],
): void {
  for (let i = 1; i < table.length; i++) {
    const b = table[i] ?? [1, 0, 0];
    if (t > b[0] && i < table.length - 1) continue;
    const a = table[i - 1] ?? b;
    const f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1)));
    out.pitch = a[1] + (b[1] - a[1]) * f;
    out.yaw = a[2] + (b[2] - a[2]) * f;
    return;
  }
}
const wrist = { pitch: 0, yaw: 0 };

/** The wrist for each of THRUSTS: the overhand stab points the shaft down at the foe. */
const THRUST_WRISTS: readonly (readonly (readonly [number, number, number])[])[] = [
  THRUST_WRIST,
  [
    [0, 0.77, 0],
    [0.3, 1.07, 0],
    [0.65, 2.17, -0.2],
    // The arm eases in late (key 'in'): the wrist holds the point down until it drives.
    [0.9, 2.0, -0.1],
    [1, 0.77, 0],
  ],
  [
    [0, -0.4, 0],
    [0.18, -0.1, -0.1],
    [0.38, -0.4, 0],
    [0.6, 0.05, -0.3],
    [1, -0.4, 0],
  ],
];

const THROW_RELEASE: PoseInput = {
  ...spine(0.35, -0.4),
  neck: [-0.15, 0.35, 0],
  rShoulder: [-1.35, 0, 0.35],
  rElbow: [-0.25, 0, 0],
  lShoulder: [-0.2, 0, 0.1],
  lElbow: [-0.6, 0, 0],
  lHip: [-0.45, 0, 0],
  lKnee: [0.35, 0, 0],
  rHip: [0.3, 0, 0],
  rKnee: [0.2, 0, 0],
  lift: -0.05,
};

/**
 * The javelin (user: "the range attacks need better animations"): let go at
 * 0/1, the body follows through bent forward, the empty hand reaches over
 * the shoulder for the next javelin, brings it up by the ear, then draws it
 * far back with the left arm pointing at the target and the weight on the
 * back leg, and hurls it overarm with a step.
 */
const THROW_KEYS: readonly Key[] = [
  key(0, THROW_RELEASE),
  key(0.18, {
    ...spine(0.5, -0.55),
    neck: [-0.25, 0.4, 0],
    rShoulder: [-0.7, 0, 0.55],
    rElbow: [-0.2, 0, 0],
    lShoulder: [0.2, 0, 0.1],
    lElbow: [-0.7, 0, 0],
    lHip: [-0.5, 0, 0],
    lKnee: [0.45, 0, 0],
    rHip: [0.35, 0, 0],
    rKnee: [0.3, 0, 0],
    rAnkle: [-0.25, 0, 0],
    lift: -0.08,
  }),
  // Reaching back over the shoulder for another javelin.
  key(0.4, {
    ...spine(0.05, 0.1),
    neck: [-0.05, 0, 0],
    rShoulder: [-2.6, 0, -0.1],
    rElbow: [-2.1, 0, 0],
    lShoulder: [-0.3, 0, 0.15],
    lElbow: [-0.5, 0, 0],
    lHip: [-0.3, 0, 0],
    lKnee: [0.2, 0, 0],
    rHip: [0.15, 0, 0],
    rKnee: [0.15, 0, 0],
    lift: -0.02,
  }),
  key(0.55, {
    ...spine(0.0, 0.25),
    neck: [-0.05, -0.2, 0],
    rShoulder: [-1.9, 0, -0.35],
    rElbow: [-1.9, 0, 0],
    lShoulder: [-1.2, 0, 0.2],
    lElbow: [-0.3, 0, 0],
    lHip: [-0.35, 0, 0],
    lKnee: [0.2, 0, 0],
    rHip: [0.15, 0, 0],
    rKnee: [0.2, 0, 0],
    lift: -0.03,
  }),
  // Drawn far back: arm straight behind, the left arm aimed, leaning back on the right leg.
  key(0.85, {
    ...spine(-0.22, 0.65),
    neck: [0.05, -0.55, 0],
    rShoulder: [-1.75, 0, -1.2],
    rElbow: [-0.35, 0, 0],
    lShoulder: [-1.55, 0, 0.2],
    lElbow: [-0.1, 0, 0],
    lHip: [-0.5, 0, 0],
    lKnee: [0.15, 0, 0],
    rHip: [0.1, 0, 0],
    rKnee: [0.4, 0, 0],
    lift: -0.06,
  }),
  key(1, THROW_RELEASE, 'in'),
];

/** Throws: the missile has left the hand for this much of the cycle after 0/1 (it's in the air). */
export const THROWN_UNTIL = 0.33;

/** Sets the waist and chest from a total spine bend and twist. */
function spineInPlace(p: Pose, x: number, y: number): void {
  set(p, 'torso', x * 0.5, y * 0.42, 0);
  set(p, 'chest', x * 0.5, y * 0.58, 0);
}

/**
 * The sling, procedural: after the release (0/1) the arm follows through
 * forward and down; it comes up overhead and whirls the sling round twice
 * (the pouch circling flat above the head); then whips down and forward and
 * lets go at shoulder height. Returns the sling's spin (radians) for the
 * hand tool.
 */
function slingPose(p: Pose, t: number): number {
  set(p, 'hips', 0, 0, 0);
  // Feet: left foot forward, knees soft, all through.
  set(p, 'lHip', -0.35, 0, 0);
  set(p, 'lKnee', 0.25, 0, 0);
  set(p, 'rHip', 0.18, 0, 0);
  set(p, 'rKnee', 0.15, 0, 0);
  set(p, 'lAnkle', 0.05, 0, 0);
  set(p, 'rAnkle', 0, 0, 0);
  set(p, 'lShoulder', -0.9, 0, 0.25);
  set(p, 'lElbow', -0.4, 0, 0);
  p.lift = -0.04;
  if (t < 0.2) {
    // Follow-through: the arm swings on down past the left knee.
    const f = t / 0.2;
    spineInPlace(p, 0.3 + 0.1 * f, -0.45);
    set(p, 'neck', -0.15, 0.4, 0);
    set(p, 'rShoulder', -1.5 + 1.1 * f, 0, 0.2 + 0.3 * f);
    set(p, 'rElbow', -0.1, 0, 0);
    return 0;
  }
  if (t < 0.32) {
    // Up overhead.
    const f = ease((t - 0.2) / 0.12, 'inOut');
    spineInPlace(p, 0.4 - 0.35 * f, -0.45 + 0.5 * f);
    set(p, 'neck', -0.15 + 0.1 * f, 0.4 - 0.4 * f, 0);
    set(p, 'rShoulder', -0.4 - 2.4 * f, 0, 0.5 - 0.65 * f);
    set(p, 'rElbow', -0.1 - 0.25 * f, 0, 0);
    return 0;
  }
  if (t < 0.8) {
    // The whirl: two turns, the hand circling a little over the head.
    const w = ((t - 0.32) / 0.48) * Math.PI * 4;
    spineInPlace(p, 0.05, 0.05 + Math.sin(w) * 0.06);
    set(p, 'neck', -0.05, -0.05, 0);
    set(p, 'rShoulder', -2.8 + Math.sin(w) * 0.18, 0, -0.15 + Math.cos(w) * 0.2);
    set(p, 'rElbow', -0.35 - Math.cos(w) * 0.1, 0, 0);
    return w;
  }
  // The whip: down and forward hard, the body turning into it; let go at 1.
  const f = ease((t - 0.8) / 0.2, 'in');
  spineInPlace(p, 0.05 + 0.3 * f, 0.05 - 0.5 * f);
  set(p, 'neck', -0.05 - 0.1 * f, 0.35 * f, 0);
  set(p, 'rShoulder', -2.8 + 1.3 * f, 0, -0.15 + 0.35 * f);
  set(p, 'rElbow', -0.35 + 0.3 * f, 0, 0);
  return Math.PI * 4 + f * Math.PI;
}

/**
 * Legs astride a saddle: the thighs spread wide and slope down around the
 * horse's barrel (not forward into it, which hid them inside the body), the
 * knees bend so the shins hang down the flanks, toes forward in the stirrups.
 */
function seatedLegs(p: Pose): void {
  set(p, 'hips', 0, 0, 0);
  set(p, 'lHip', -0.75, 0, -0.66);
  set(p, 'rHip', -0.75, 0, 0.66);
  set(p, 'lKnee', 1.1, 0, 0.25);
  set(p, 'rKnee', 1.1, 0, -0.25);
  set(p, 'lAnkle', -0.35, 0, 0);
  set(p, 'rAnkle', -0.35, 0, 0);
  p.lift = 0;
}

// ---------------------------------------------------------------- public

export type HumanAction =
  | 'idle'
  | 'walk'
  | 'carry'
  | 'chop'
  | 'mine'
  | 'hammer'
  | 'climb'
  /** Cutting up a felled tree: an overhead swing down at the log on the ground. */
  | 'chopLow'
  /** Picking goods up off a pile: bend down, lift. */
  | 'pickup'
  /** A forester kneeling to plant or water. */
  | 'tend'
  /** Militia attacks (and drill): club overhead, spear lunge, javelin throw, sling. */
  | 'strike'
  | 'thrust'
  | 'throw'
  | 'sling';

export interface HumanAnimState {
  action: HumanAction;
  /** Walk cycles completed (fractional part = position in the cycle). */
  walkPhase: number;
  /** Progress through one tool swing (chop or mine), 0–1 (impact at 0/1). */
  swing: number;
  /** Seconds, for idle breathing. */
  time: number;
  /** Blows struck so far in this fight (attacks vary from one blow to the next). */
  blow?: number;
  /** What is carried during 'carry' (default wood). */
  load?: ResourceType;
  /** Sitting a horse: legs astride the saddle whatever the arms do. */
  mounted?: boolean;
  /** A hawk on the left fist: the forearm held forward and steady (standing or walking). */
  falconer?: boolean;
  /**
   * This person's way of moving, 0–1 (from their id): arm swing, stride, lean
   * and bounce when walking, idle tempo and stance (user: "small variants of
   * animations" so a group doesn't move in lockstep). Leave out for the plain cycle.
   */
  style?: number;
}

/** An independent 0–1 trait `k` of a style (gait, tempo, stance… differ from one another). */
function trait(style: number, k: number): number {
  const v = Math.sin(style * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Soldiers' weapons that can stand grounded beside them at ease (a sentry's stance). */
const GROUNDABLE: ReadonlySet<HumanTool> = new Set(['spear', 'club']);

/** The attack animation for what a soldier holds (riders strike and thrust from the saddle too). */
export function attackAction(tool: HumanTool): HumanAction {
  switch (tool) {
    case 'club':
      return 'strike';
    case 'spear':
      return 'thrust';
    case 'javelin':
      return 'throw';
    case 'sling':
      return 'sling';
    default:
      return 'mine';
  }
}

const scratch = pose({});

export function animateHuman(m: HumanModel, s: HumanAnimState): void {
  const p = scratch;
  let spin = 0;
  const style = s.style;
  let grounded = false;
  // The Animation pick: a motion clip for this action, when the set has one (riders keep ours).
  const motion = s.mounted ? null : currentMotionSet();
  const use = motion ? motionUse(motion, s, m.tool, style) : undefined;
  if (motion && use) {
    p.lift =
      sampleClip(motion.library, use.clip, clipTime(motion, use, s), p.angles, clipHands) * m.hipHeight;
    if (motion.mirror) {
      mirrorInPlace(p);
      // The hands swap sides too, each mirrored (x stays, y and z turn the other way).
      const l = clipHands.lHand;
      const r = clipHands.rHand;
      tmpHand.set(l.x, -l.y, -l.z, l.w);
      l.set(r.x, -r.y, -r.z, r.w);
      r.copy(tmpHand);
    }
    const keep = motion.posture ?? 1;
    // Only a joint's plain forward lean is damped: on a joint twisted round (a spinning slash)
    // scaling the Euler x tips the body over sideways or backward (it threw a slashing clubman
    // flat on his back), so the damping fades out as the twist grows.
    const damp = (a: [number, number, number], k: number): number => {
      const straight = Math.cos(a[1]) ** 2 * Math.cos(a[2]) ** 2;
      return a[0] * (1 - k) * straight;
    };
    for (const j of ['torso', 'chest', 'neck'] as const) p.angles[j][0] -= damp(p.angles[j], keep);
    // The hips lean less too (the library's lunges read as dives on our people), the legs
    // turning back by as much so the feet stay where they were.
    const lean = damp(p.angles.hips, (1 + keep) / 2);
    p.angles.hips[0] -= lean;
    p.angles.lHip[0] += lean;
    p.angles.rHip[0] += lean;
    // On the move the tool still rides the shoulder (the javelin trails), as in our own walk.
    if (s.action === 'walk') {
      if (m.tool === 'javelin') set(p, 'rElbow', -0.45, 0, 0);
      else {
        set(p, 'rShoulder', -0.35, 0, 0.1);
        set(p, 'rElbow', -2.3, 0, 0);
        clipHands.rHand.identity();
      }
    }
  } else if (s.action === 'walk' || s.action === 'carry') {
    const phase = s.walkPhase - Math.floor(s.walkPhase);
    if (phase < 0.5) sample(WALK_KEYS, phase * 2, p);
    else mirrorInPlace(sample(WALK_KEYS, (phase - 0.5) * 2, p));
    if (style !== undefined) personalGait(p, style);
    if (s.action === 'carry') {
      // Forearms cradle the log bundle from below (hands under the logs, not
      // through them); the upper back leans back a little against the load.
      set(p, 'lShoulder', -0.32, 0, 0.16);
      set(p, 'rShoulder', -0.32, 0, -0.16);
      set(p, 'lElbow', -1.22, 0, 0);
      set(p, 'rElbow', -1.22, 0, 0);
      p.angles.torso[0] = 0;
      p.angles.chest[0] = -0.07;
      p.angles.chest[1] *= 0.4;
    } else if (m.tool === 'javelin') {
      // A thrower trails his javelin low in the hand, point forward (user: carried over the
      // shoulder it read as the spearman's long spear); the arm still swings a little.
      p.angles.rShoulder[0] *= 0.45;
      set(p, 'rElbow', -0.45, 0, 0);
    } else {
      // Axe resting on the right shoulder; only the left arm swings.
      set(p, 'rShoulder', -0.35, 0, 0.1);
      set(p, 'rElbow', -2.3, 0, 0);
    }
  } else if (s.action === 'chop') {
    sample(CHOP_KEYS, s.swing, p);
  } else if (s.action === 'mine') {
    sample(MINE_KEYS, s.swing, p);
  } else if (s.action === 'hammer') {
    sample(HAMMER_KEYS, s.swing, p);
  } else if (s.action === 'chopLow') {
    chopLowPose(p, s.swing);
  } else if (s.action === 'pickup') {
    pickupPose(p, s.swing);
  } else if (s.action === 'tend') {
    tendPose(p, s.time);
  } else if (s.action === 'strike') {
    sample(STRIKE_KEYS, s.swing, p);
  } else if (s.action === 'thrust') {
    sample(THRUSTS[blowIndex(s, THRUSTS.length)] ?? THRUST_KEYS, s.swing, p);
  } else if (s.action === 'throw') {
    sample(THROW_KEYS, s.swing, p);
  } else if (s.action === 'sling') {
    spin = slingPose(p, s.swing);
  } else {
    if (s.action === 'climb') climbPose(p, s.walkPhase);
    else if (style === undefined) idlePose(p, s.time);
    else {
      // Each at their own tempo, in one of three stances.
      idlePose(p, s.time * (0.78 + trait(style, 5) * 0.5));
      grounded = personalStance(p, style, s.time, GROUNDABLE.has(m.tool));
    }
    if (m.tool === 'javelin' && s.action === 'idle') {
      // The javelin hangs trailed in the hand at rest too (not over the shoulder like a spear).
      set(p, 'rShoulder', 0.04, 0, 0.08);
      set(p, 'rElbow', -0.5, 0, 0);
    }
  }

  if (s.mounted) seatedLegs(p);
  if (s.falconer && (s.action === 'idle' || s.action === 'walk')) {
    set(p, 'lShoulder', -0.42, 0, 0.1);
    set(p, 'lElbow', -1.3, 0, 0);
  }

  if (style !== undefined) {
    if (s.action === 'walk' && !use) liven(p, s.walkPhase, style, m.tool);
    followThrough(m, p, s.time, s.action);
  }
  // Hands turn only with a clip (our keyed poses keep them straight).
  if (use) {
    m.lHand.quaternion.copy(clipHands.lHand);
    m.rHand.quaternion.copy(clipHands.rHand);
  } else {
    m.lHand.quaternion.identity();
    m.rHand.quaternion.identity();
  }
  for (const j of JOINTS) {
    const [x, y, z] = p.angles[j];
    m.joints[j].rotation.set(x, y, z);
  }
  m.joints.hips.position.y = m.hipHeight + p.lift;

  const carrying = s.action === 'carry';
  const load = s.load ?? 'wood';
  for (const r of LOAD_TYPES) m.loads[r].visible = carrying && r === load;
  // Hands busy with something else: the tool goes on the belt.
  // Climbing takes both hands: the tool goes to the belt (audit 2027-01-01: the axe was held up overhead).
  const handsFree = carrying || s.action === 'pickup' || s.action === 'tend' || s.action === 'climb';
  m.handTool.visible = !handsFree;
  m.beltTool.visible = handsFree;
  // Wrist: chopping turns the axe so its edge leads the level swing (toward
  // the model's left, -x); mining keeps the pick in the swing plane (its
  // points along ±z); walking and idling rest the tool over the shoulder.
  if (s.action === 'chop') m.handTool.rotation.set(0, -Math.PI / 2, 0);
  else if (
    s.action === 'mine' ||
    s.action === 'hammer' ||
    s.action === 'chopLow' ||
    s.action === 'strike' ||
    (s.action === 'thrust' && m.tool !== 'spear')
  )
    m.handTool.rotation.set(0, 0, 0);
  else if (s.action === 'thrust') {
    thrustWrist(s.swing, wrist, THRUST_WRISTS[blowIndex(s, THRUSTS.length)] ?? THRUST_WRIST);
    m.handTool.rotation.set(wrist.pitch, 0, wrist.yaw);
  }
  // The javelin lies along the throw, across the forearm; it's gone from the hand while in the air.
  else if (s.action === 'throw') {
    // Point forward through the wind-up (a frame strip showed it held tip-backward).
    m.handTool.rotation.set(Math.PI / 2, 0, 0);
    m.handTool.visible = s.swing >= THROWN_UNTIL;
  }
  // The sling: whirled flat round the hand (cords thrown out), hanging slack otherwise.
  else if (s.action === 'sling') {
    m.handTool.rotation.order = 'YXZ';
    const out = s.swing >= 0.36 && s.swing < 0.99 ? 1.35 : 0.2;
    m.handTool.rotation.set(out, spin, 0);
  } else if (m.tool === 'javelin' && (s.action === 'walk' || s.action === 'idle'))
    // Trailed low, point forward and a little down (see the walk above).
    m.handTool.rotation.set(-1.4, 0, 0);
  else m.handTool.rotation.set(-1.35, 0, 0);
  // Both hands on the spear in the thrust: the left hand follows the shaft.
  if (m.tool === 'spear' && s.action === 'thrust') gripLeftHandOnShaft(m, SPEAR_GRIP.near, SPEAR_GRIP.far);
  // A clip's grip for the tool (its hand bone differs from our keyed one).
  if (use?.tool) m.handTool.rotation.set(use.tool[0], use.tool[1], use.tool[2]);
  // A walking staff stands upright whatever the arm does (held like a spear it read as a weapon).
  if (m.tool === 'staff' || grounded) holdUpright(m);
}

const clipHands = { lHand: new Quaternion(), rHand: new Quaternion() };
const tmpHand = new Quaternion();

/**
 * Where in the swing the next blow takes over (callers count a blow as the swing passes it):
 * in the recovery after the impact, not at the impact itself, so a blow lands in its own pose.
 */
export const BLOW_TURN = 0.4;

/** Which of `n` blows this one is: in turn, each person starting at their own. */
function blowIndex(s: HumanAnimState, n: number): number {
  const start = s.style === undefined ? 0 : Math.floor(trait(s.style, 8) * n);
  return ((((s.blow ?? 0) + start) % n) + n) % n;
}

/** The clip an action plays in `set` (rest varies per person; soldiers stand on guard), if any. */
function motionUse(
  set: MotionSet,
  s: HumanAnimState,
  tool: HumanTool,
  style: number | undefined,
): MotionUse | undefined {
  const action = s.action;
  if (set.keep?.[tool]?.includes(action)) return undefined;
  const turns = set.variants?.[action];
  if (turns && turns.length > 0) return turns[blowIndex(s, turns.length)] ?? undefined;
  if (action === 'idle') {
    if (GROUNDABLE.has(tool) && set.guard) return set.guard;
    const idles = set.idles;
    if (idles && idles.length > 0 && style !== undefined)
      return idles[Math.floor(trait(style, 9) * idles.length)];
  }
  return set.actions[action];
}

/** Where in its clip an action is: the walk by distance, blows by the swing (impact at 0), the rest by time. */
function clipTime(set: MotionSet, use: MotionUse, s: HumanAnimState): number {
  switch (s.action) {
    case 'walk':
    case 'carry':
      return s.walkPhase;
    case 'chop':
    case 'chopLow':
    case 'strike':
    case 'throw':
    case 'pickup':
    case 'mine':
    case 'thrust':
    case 'sling':
      return s.swing + (use.impact ?? 0);
    default: {
      const secs = clipSeconds(set.library, use.clip);
      if (!use.span) return s.time / secs;
      // Back and forth inside the span, at the clip's own pace.
      const [a, b] = use.span;
      const u = (s.time / (secs * (b - a))) % 2;
      return a + (u < 1 ? u : 2 - u) * (b - a);
    }
  }
}

/** Walk variety: how far the arms swing, how long the stride, a forward lean, the bounce. */
function personalGait(p: Pose, style: number): void {
  const arms = 0.72 + trait(style, 1) * 0.6;
  const stride = 0.86 + trait(style, 2) * 0.26;
  const lean = (trait(style, 3) - 0.35) * 0.12;
  for (const j of ['lShoulder', 'rShoulder'] as const) p.angles[j][0] *= arms;
  for (const j of ['lHip', 'rHip', 'lKnee', 'rKnee'] as const) p.angles[j][0] *= stride;
  p.angles.torso[0] += lean * 0.4;
  p.angles.chest[0] += lean * 0.6;
  p.angles.neck[0] -= lean * 0.5;
  p.lift *= 0.6 + trait(style, 4) * 0.8;
}

/**
 * Idle stances beyond the plain one: soldiers may stand at ease with the
 * weapon grounded beside them (a sentry); others rest a hand on the hip or
 * look about more. Returns whether the weapon stands grounded (held upright).
 */
function personalStance(p: Pose, style: number, time: number, weapon: boolean): boolean {
  const pick = trait(style, 6);
  if (pick > 0.6 && weapon) {
    // At ease: the weapon grounded by the right foot, the hand on it at chest height.
    set(p, 'rShoulder', -0.18, 0, 0.18);
    set(p, 'rElbow', -1.05, 0, 0);
    p.angles.chest[0] -= 0.03;
    return true;
  }
  if (pick > 0.6) {
    // A hand on the hip (the free left arm akimbo).
    set(p, 'lShoulder', 0.12, 0.35, -0.5);
    set(p, 'lElbow', -1.55, 0, 0);
    return false;
  }
  if (pick > 0.3) {
    // Restless: looks about further and more often.
    p.angles.neck[1] += Math.sin(time * 0.47 + style * 9) * 0.35;
    p.angles.chest[1] += Math.sin(time * 0.47 + style * 9) * 0.08;
  }
  return false;
}

const handQ = new Quaternion();
const rootQ = new Quaternion();

/** Turns the hand tool so it stands straight up in the model's frame (hand-relative rotation undone). */
function holdUpright(m: HumanModel): void {
  m.root.updateWorldMatrix(true, true);
  m.rHand.getWorldQuaternion(handQ);
  m.root.getWorldQuaternion(rootQ);
  m.handTool.quaternion.copy(handQ.invert().multiply(rootQ));
}

const LOAD_TYPES: readonly ResourceType[] = ['wood', 'stone', 'gold'];

function set(p: Pose, j: JointName, x: number, y: number, z: number): void {
  const a = p.angles[j];
  a[0] = x;
  a[1] = y;
  a[2] = z;
}

const SIDE_PAIRS: readonly (readonly [JointName, JointName])[] = [
  ['lShoulder', 'rShoulder'],
  ['lElbow', 'rElbow'],
  ['lHip', 'rHip'],
  ['lKnee', 'rKnee'],
  ['lAnkle', 'rAnkle'],
];

/** Allocation-free version of `mirror` for the per-frame path. */
function mirrorInPlace(p: Pose): void {
  for (const [l, r] of SIDE_PAIRS) {
    const [lx, ly, lz] = p.angles[l];
    const [rx, ry, rz] = p.angles[r];
    set(p, l, rx, -ry, -rz);
    set(p, r, lx, -ly, -lz);
  }
  for (const j of ['hips', 'torso', 'chest', 'neck'] as const) {
    const a = p.angles[j];
    a[1] = -a[1];
    a[2] = -a[2];
  }
}

/**
 * Clambering in or out of a trench: crouched, leaning in, hands reaching for
 * the edge one after the other, knees lifting high. Driven by the walk phase
 * so it keeps pace with the (slow) movement.
 */
function climbPose(p: Pose, walkPhase: number): void {
  const t = walkPhase * Math.PI * 2;
  const s = Math.sin(t);
  set(p, 'hips', 0.35, 0, 0);
  set(p, 'torso', 0.3, s * 0.08, 0);
  set(p, 'chest', 0.25, s * 0.1, 0);
  set(p, 'neck', -0.45, 0, 0);
  // Arms reach forward and up, alternating.
  set(p, 'lShoulder', -2.1 - s * 0.35, 0, 0.15);
  set(p, 'rShoulder', -2.1 + s * 0.35, 0, -0.15);
  set(p, 'lElbow', -0.5 + s * 0.3, 0, 0);
  set(p, 'rElbow', -0.5 - s * 0.3, 0, 0);
  // Knees come up high in turn.
  set(p, 'lHip', -1.0 - Math.max(0, s) * 0.5, 0, 0);
  set(p, 'rHip', -1.0 - Math.max(0, -s) * 0.5, 0, 0);
  set(p, 'lKnee', 1.4, 0, 0);
  set(p, 'rKnee', 1.4, 0, 0);
  set(p, 'lAnkle', -0.3, 0, 0);
  set(p, 'rAnkle', -0.3, 0, 0);
  p.lift = -0.28;
}

const smooth = (a: number, b: number, t: number): number => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/**
 * Chopping a felled tree into pieces: the axe comes up over the head and
 * down at the log at the feet (impact at swing 0/1, like the other swings).
 */
function chopLowPose(p: Pose, swing: number): void {
  // 0 = struck low, 1 = raised overhead; quick down-stroke at the end.
  const up = swing < 0.82 ? smooth(0.08, 0.7, swing) : 1 - smooth(0.82, 1, swing);
  const bend = 1 - up;
  set(p, 'hips', 0.12 + 0.25 * bend, 0, 0);
  set(p, 'torso', 0.4 * bend - 0.08 * up, 0, 0);
  set(p, 'chest', 0.2 * bend - 0.05 * up, 0, 0);
  set(p, 'neck', -0.15 - 0.2 * bend, 0, 0);
  const shoulder = -0.75 - 2.15 * up;
  set(p, 'lShoulder', shoulder, 0, 0.12);
  set(p, 'rShoulder', shoulder, 0, -0.12);
  set(p, 'lElbow', -0.15 - 0.7 * up, 0, 0);
  set(p, 'rElbow', -0.15 - 0.7 * up, 0, 0);
  set(p, 'lHip', -0.35 - 0.2 * bend, 0, 0.08);
  set(p, 'rHip', 0.1 - 0.2 * bend, 0, -0.08);
  set(p, 'lKnee', 0.35 + 0.25 * bend, 0, 0);
  set(p, 'rKnee', 0.2 + 0.2 * bend, 0, 0);
  set(p, 'lAnkle', 0, 0, 0);
  set(p, 'rAnkle', 0, 0, 0);
  p.lift = -0.04 - 0.08 * bend;
}

/** Bending down to a pile and straightening up with an armful (one cycle per swing). */
function pickupPose(p: Pose, swing: number): void {
  const b = Math.sin(swing * Math.PI);
  set(p, 'hips', 0.3 * b, 0, 0);
  set(p, 'torso', 0.75 * b, 0, 0);
  set(p, 'chest', 0.3 * b, 0, 0);
  set(p, 'neck', -0.5 * b, 0, 0);
  set(p, 'lShoulder', -0.3 - 0.9 * b, 0, 0.18);
  set(p, 'rShoulder', -0.3 - 0.9 * b, 0, -0.18);
  set(p, 'lElbow', -0.9 + 0.6 * b, 0, 0);
  set(p, 'rElbow', -0.9 + 0.6 * b, 0, 0);
  set(p, 'lHip', -0.9 * b, 0, 0.05);
  set(p, 'rHip', -0.9 * b, 0, -0.05);
  set(p, 'lKnee', 1.3 * b, 0, 0);
  set(p, 'rKnee', 1.3 * b, 0, 0);
  set(p, 'lAnkle', -0.4 * b, 0, 0);
  set(p, 'rAnkle', -0.4 * b, 0, 0);
  p.lift = -0.3 * b;
}

/** Kneeling on one knee, hands low and forward, pouring or pressing soil, swaying gently. */
function tendPose(p: Pose, time: number): void {
  const s = Math.sin(time * 2.2);
  set(p, 'hips', 0.25, 0, 0);
  set(p, 'torso', 0.45, s * 0.05, 0);
  set(p, 'chest', 0.2, 0, 0);
  set(p, 'neck', -0.45, 0, 0);
  set(p, 'rShoulder', -1.05 + s * 0.12, 0, -0.15);
  set(p, 'rElbow', -0.45, 0, 0);
  set(p, 'lShoulder', -0.95 - s * 0.1, 0, 0.2);
  set(p, 'lElbow', -0.6, 0, 0);
  set(p, 'lHip', -1.35, 0, 0.1);
  set(p, 'lKnee', 1.45, 0, 0);
  set(p, 'lAnkle', -0.1, 0, 0);
  set(p, 'rHip', -0.25, 0, -0.1);
  set(p, 'rKnee', 1.95, 0, 0);
  set(p, 'rAnkle', 0.45, 0, 0);
  p.lift = -0.42;
}

/** 0 most of the time, rising smoothly to 1 for `width` of every `period` seconds. */
function pulse(time: number, period: number, width: number): number {
  const t = (time % period) / width;
  return t < 1 ? Math.sin(t * Math.PI) ** 2 : 0;
}

/**
 * Relaxed standing: breathing, slow weight shifts from leg to leg (the
 * unloaded knee bends, hips tilt), looking around with pauses, the axe
 * resting on the right shoulder and an occasional shoulder roll.
 * Callers offset `time` per unit so a group never moves in sync.
 */
function idlePose(p: Pose, time: number): void {
  const breathe = Math.sin(time * 1.6);
  // Weight shift: smooth, lingering on each leg.
  const raw = Math.sin(time * 0.55);
  const shift = Math.sign(raw) * Math.abs(raw) ** 0.6;
  // Glances: turn the head, hold, come back.
  const look = Math.sin(time * 0.31) * 0.55 * (0.5 + 0.5 * Math.sin(time * 0.13));
  const roll = pulse(time + 2.3, 9, 1.4);

  // Breathing lifts the chest; the waist carries the weight-shift lean.
  set(p, 'hips', 0, shift * 0.06, shift * 0.05);
  set(p, 'torso', 0.02 - roll * 0.03, -shift * 0.03, -shift * 0.03);
  set(p, 'chest', 0.01 - breathe * 0.018 - roll * 0.04, -shift * 0.02, -shift * 0.015);
  set(p, 'neck', -0.04 + breathe * 0.01 + roll * 0.1, look, -shift * 0.03);

  // Axe on the right shoulder; the shoulder lifts a little in the roll.
  set(p, 'rShoulder', -0.35 - roll * 0.15, 0, 0.1 + roll * 0.08);
  set(p, 'rElbow', -2.3, 0, 0);
  // Left arm hangs relaxed and sways slightly with the weight shift.
  set(p, 'lShoulder', 0.03 + shift * 0.04 - roll * 0.2, 0, -0.1 - roll * 0.15);
  set(p, 'lElbow', -0.22 - roll * 0.4, 0, 0);

  // The loaded leg straightens; the free leg bends and turns out a touch.
  const left = Math.max(0, shift);
  const right = Math.max(0, -shift);
  set(p, 'lHip', -right * 0.05, 0, -0.05 - shift * 0.03);
  set(p, 'rHip', -left * 0.05, 0, 0.05 - shift * 0.03);
  set(p, 'lKnee', 0.03 + right * 0.2, 0, 0);
  set(p, 'rKnee', 0.03 + left * 0.2, 0, 0);
  set(p, 'lAnkle', -0.03 - right * 0.15, 0, 0);
  set(p, 'rAnkle', -0.03 - left * 0.15, 0, 0);
  p.lift = -0.004 - Math.abs(shift) * 0.008 + breathe * 0.002;
}

/**
 * Secondary motion in the walk (user: "the animations look too stiff"): the
 * arm holding a weapon on the shoulder bobs with each step instead of being
 * frozen, the shoulders roll against the hips, and the head nods gently
 * against the bounce so it stays level.
 */
function liven(p: Pose, walkPhase: number, style: number, tool: HumanTool): void {
  const a = (walkPhase - Math.floor(walkPhase)) * Math.PI * 2;
  const step = Math.sin(a * 2);
  if (tool !== 'javelin' && tool !== 'sling') {
    p.angles.rShoulder[0] += Math.sin(a) * 0.07;
    p.angles.rElbow[0] += step * 0.05;
  }
  p.angles.chest[2] += Math.sin(a) * 0.035;
  p.angles.chest[1] += Math.sin(a) * 0.04;
  p.angles.neck[0] -= step * 0.03 + p.lift * 0.6;
  p.angles.neck[1] -= p.angles.chest[1] * 0.6;
  p.lift += Math.max(0, step) * 0.008 * (0.6 + trait(style, 8));
}

interface Follow {
  time: number;
  /** Each joint's eased rotation (quaternions: easing Euler angles jumps when one wraps round). */
  rot: Quaternion[];
  lift: number;
}

const follow = new WeakMap<HumanModel, Follow>();
const fq = new Quaternion();
const fe = new Euler();

/**
 * Joints ease toward their pose instead of snapping to it: going from rest to
 * walk, or into a strike, the limbs follow through like real ones. Quick for
 * work and attacks, softer otherwise. Restarts on a time jump (a new preview,
 * a paused game). Eased as rotations, so a joint never swings the long way round.
 */
function followThrough(m: HumanModel, p: Pose, time: number, action: HumanAction): void {
  let f = follow.get(m);
  const dt = f ? time - f.time : Infinity;
  if (!f) {
    f = { time, rot: JOINTS.map(() => new Quaternion()), lift: p.lift };
    follow.set(m, f);
  }
  const fresh = !(dt > 0 && dt < 0.25);
  // Work and attack swings follow quickly (the blow still lands on its tick); rest and walk softly.
  const swing = action !== 'idle' && action !== 'walk' && action !== 'carry';
  const k = fresh ? 1 : 1 - Math.exp(-dt * (swing ? 28 : 11));
  JOINTS.forEach((j, i) => {
    const a = p.angles[j];
    const q = f.rot[i];
    if (!q) return;
    fq.setFromEuler(fe.set(a[0], a[1], a[2], 'XYZ'));
    if (k >= 1) q.copy(fq);
    else q.slerp(fq, k);
    fe.setFromQuaternion(q, 'XYZ');
    a[0] = fe.x;
    a[1] = fe.y;
    a[2] = fe.z;
  });
  f.lift += (p.lift - f.lift) * k;
  p.lift = f.lift;
  f.time = time;
}
