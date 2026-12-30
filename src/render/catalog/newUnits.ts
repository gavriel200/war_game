/**
 * Looks for the units the user asked for next (answers of 2026-12-27/28), each a lab category with
 * several options, made by the rules of docs/art/LAB_LESSONS.md (one look readable at a glance per
 * job, gear held right, nothing through the body, team colour on the clothes):
 * - the **archer** (retrained from slingers): "a tall bow, nearly their height" and "a quiver of
 *   white-fletched arrows on the back or hip";
 * - the **banner bearer** (one per War Tent level, +10 % hits round them): a tall standard;
 * - the **bagpiper** (+10 % speed round them): the pipes, the bag under the arm, a kilt;
 * - **shield carriers**: spearmen and clubmen with a shield as another choice to the plain ones.
 *
 * Round 2 (lab notes, 2026-12-29): every look has several actions (walking, at ease, its own
 * moves), shown side by side; hands are placed on what they hold by a small two-bone reach (`reach`)
 * so they meet the pole, the chanter, the string and the shield's grip instead of passing through;
 * held things (standard, pipes, shield) hang from the body, steady, not from a swinging hand.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { flatMaterial, part } from '../models/modelKit';
import { PAINTED_FLAT } from '../models/geometryKit';
import { animateHuman } from '../models/humanAnimation';
import { DEFAULT_PROPORTIONS, type HumanModel, type HumanTool } from '../models/humanRig';
import type { Outfit } from '../models/humanBody';
import type { VariantMeta } from './types';
import { person } from './workers';

/** A unit look and what it can be shown doing. */
export interface UnitLookModel {
  human: HumanModel;
  /** Its actions, in the order the lab shows them (each with a short label). */
  readonly actions: readonly { id: string; label: string }[];
  /** Poses it doing `action` at `time` (s): the whole body, legs and arms. */
  pose(time: number, action: string): void;
}

export interface UnitLookVariant extends VariantMeta {
  build(team: number, seed?: number): UnitLookModel;
}

/** Shield carriers come as both melee kinds. */
export type ShieldKind = 'spearman' | 'clubman';

export interface ShieldLookVariant extends VariantMeta {
  /** `seed` picks the shield's painted design (simple and random, user: "nice and clean"). */
  build(team: number, kind: ShieldKind, seed?: number): UnitLookModel;
}

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LEATHER = 0x6a4428;
const LEATHER_DARK = 0x4a3020;
const BOOT = 0x3b2a1e;
const LINEN = 0xd9cdb0;
const HIDE = 0x8a6a48;
const WOOD_DARK = 0x5a3c22;
const YEW = 0xb07a3a;
const FLETCH = 0xf2efe6;
const IRON = 0x5a5652;
const STEEL = 0x9aa2a8;
const GOLD = 0xd9b04a;
const CLOTH_LIGHT = 0xefe4c6;
const SOCK = 0xe8e0cc;

type V3 = readonly [number, number, number];

function dressed(outfit: Outfit, tool: HumanTool = 'none'): HumanModel {
  return person(() => outfit, DEFAULT_PROPORTIONS, tool)(0);
}

function stand(m: HumanModel, time: number, walking: boolean, style = 0.3): void {
  animateHuman(m, {
    action: walking ? 'walk' : 'idle',
    walkPhase: time * 1.1,
    swing: 0,
    time,
    style,
  });
}

// ---------------------------------------------------------------- reaching

const U = new Vector3();
const W = new Vector3();
const X = new Vector3();
const D = new Vector3();
const P = new Vector3();
const M = new Matrix4();
const Q = new Quaternion();

/**
 * Puts a hand at `target` (chest frame, metres): turns the shoulder and bends the elbow (a
 * two-bone reach), the elbow leaning toward `pole` (a direction in the chest frame). So hands meet
 * what they hold (user: "hands through it").
 */
export function reach(m: HumanModel, side: 'l' | 'r', target: V3, pole: V3): void {
  const shoulder = side === 'l' ? m.joints.lShoulder : m.joints.rShoulder;
  const elbow = side === 'l' ? m.joints.lElbow : m.joints.rElbow;
  const a = m.proportions.upperArm;
  const b = m.proportions.forearm;
  D.set(target[0] - shoulder.position.x, target[1] - shoulder.position.y, target[2] - shoulder.position.z);
  const d = Math.min(a + b - 0.002, Math.max(Math.abs(a - b) + 0.01, D.length()));
  D.normalize();
  // The elbow's side: the pole's part across the line to the target.
  P.set(pole[0], pole[1], pole[2]);
  P.addScaledVector(D, -P.dot(D));
  if (P.lengthSq() < 1e-6) P.set(0, -1, 0).addScaledVector(D, -D.y);
  P.normalize();
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  U.copy(D).multiplyScalar(Math.cos(alpha)).addScaledVector(P, Math.sin(alpha)).normalize();
  // Local -y along the upper arm, local +z the way the forearm bends (toward the target).
  W.copy(D).addScaledVector(U, -D.dot(U)).normalize();
  const yAxis = U.clone().negate();
  X.crossVectors(yAxis, W).normalize();
  M.makeBasis(X, yAxis, W);
  Q.setFromRotationMatrix(M);
  // The shoulder's parent is the chest: the basis is already in its frame.
  shoulder.quaternion.copy(Q);
  const inner = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b))));
  elbow.rotation.set(-(Math.PI - inner), 0, 0);
}

const QA = new Quaternion();
const QB = new Quaternion();
const AY = new Vector3();
const AZ = new Vector3();
const AX = new Vector3();

/**
 * Turns a hand so what it holds points as wanted, in the chest frame: the hand's -y (a tool's
 * length: spear, club) along `along`, its z toward `up` (a bow's stave). Call after `reach`.
 */
export function orient(m: HumanModel, side: 'l' | 'r', along: V3, up: V3): void {
  const shoulder = side === 'l' ? m.joints.lShoulder : m.joints.rShoulder;
  const elbow = side === 'l' ? m.joints.lElbow : m.joints.rElbow;
  const hand = side === 'l' ? m.lHand : m.rHand;
  AY.set(-along[0], -along[1], -along[2]).normalize();
  AZ.set(up[0], up[1], up[2]);
  AZ.addScaledVector(AY, -AZ.dot(AY)).normalize();
  AX.crossVectors(AY, AZ).normalize();
  M.makeBasis(AX, AY, AZ);
  QA.setFromRotationMatrix(M);
  QB.copy(shoulder.quaternion).multiply(elbow.quaternion).invert();
  hand.quaternion.copy(QB.multiply(QA));
  // The idle and walk clips also turn the tool in the hand: straighten it.
  if (side === 'r') m.handTool.rotation.set(0, 0, 0);
}

/**
 * Hauling a sledge or handcart (audit 2026-12-29: haulers walked axe raised, the rope and the
 * cart's crossbar ending behind them, the hands elsewhere): the tool goes to the belt and both
 * hands hold the rope or crossbar just behind the hips. Call after the walk is posed.
 */
export function haulPose(m: HumanModel): void {
  m.handTool.visible = false;
  m.beltTool.visible = true;
  // Arms hanging back, nearly straight, the elbows behind (not out like hands on hips).
  reach(m, 'l', [-0.2, -0.3, -0.2], [-0.3, -0.2, -1]);
  reach(m, 'r', [0.2, -0.3, -0.2], [0.3, -0.2, -1]);
}

// ---------------------------------------------------------------- archer

/** A bow's moving parts: its string (two halves meeting at the nock) and the arrows. */
interface Bow {
  readonly bow: Group;
  /** The arrow on the string (bow frame). */
  readonly arrow: Object3D;
  /** The arrow in the draw hand, taken from the quiver. */
  readonly inHand: Object3D;
  readonly top: Mesh;
  readonly bottom: Mesh;
  /** The string's ends at the bow's tips, and where it rests (bow frame). */
  readonly tips: readonly [Vector3, Vector3];
  readonly rest: Vector3;
}

function arrowParts(): Group {
  const arrow = new Group();
  part(new CylinderGeometry(0.007, 0.007, 0.74, 4), 0xc8a874, 0, 0.3, 0, arrow);
  part(new CylinderGeometry(0, 0.014, 0.06, 4), STEEL, 0, -0.08, 0, arrow, { rotation: [Math.PI, 0, 0] });
  part(new BoxGeometry(0.004, 0.09, 0.03), FLETCH, 0, 0.62, 0, arrow);
  return arrow;
}

/**
 * A tall bow (about 1.6 m) in the left hand, its stave along the hand's z (upright once the arm is
 * raised), the string on the archer's side. The string is two halves that meet at the nock, so it
 * pulls back with the draw hand (lab note, 2026-12-30: "if the bow string is not moving, maybe
 * don't show it, or show it").
 */
function bow(m: HumanModel, stave: number, grip: number): Bow {
  const g = new Group();
  const r = 0.86;
  const arc = 1.95;
  const limb = new TorusGeometry(r, 0.018, 5, 18, arc);
  part(limb, stave, 0, r - 0.02, 0, g, { rotation: [0, Math.PI / 2, -Math.PI / 2 - arc / 2] });
  part(new CylinderGeometry(0.026, 0.026, 0.14, 6), grip, 0, -0.02, 0, g, { rotation: [Math.PI / 2, 0, 0] });
  const tip = r * Math.sin(arc / 2);
  const back = r - r * Math.cos(arc / 2) - 0.02;
  // Unit-long halves along y, stretched and turned between a tip and the nock each frame.
  const half = (): Mesh => {
    const mesh = new Mesh(
      new CylinderGeometry(0.004, 0.004, 1, 3).translate(0, 0.5, 0),
      flatMaterial(0xe8e0c8),
    );
    g.add(mesh);
    return mesh;
  };
  const arrow = arrowParts();
  arrow.visible = false;
  g.add(arrow);
  const inHand = arrowParts();
  inHand.visible = false;
  m.rHand.add(inHand);
  m.lHand.add(g);
  const b: Bow = {
    bow: g,
    arrow,
    inHand,
    top: half(),
    bottom: half(),
    tips: [new Vector3(0, back, tip), new Vector3(0, back, -tip)],
    rest: new Vector3(0, back, 0),
  };
  setString(b, b.rest);
  return b;
}

const UP_Y = new Vector3(0, 1, 0);
const tmpDir = new Vector3();

/** The string's halves from each tip to `nock` (bow frame). */
function setString(b: Bow, nock: Vector3): void {
  for (const [mesh, tip] of [
    [b.top, b.tips[0]],
    [b.bottom, b.tips[1]],
  ] as const) {
    tmpDir.subVectors(nock, tip);
    const len = tmpDir.length();
    mesh.position.copy(tip);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(UP_Y, tmpDir.normalize());
  }
}

/** A quiver on the back (`hip`: at the right hip) with white-fletched arrows standing out of it. */
function quiver(m: HumanModel, body: number, trim: number, hip = false): void {
  const q = new Group();
  part(new CylinderGeometry(0.06, 0.05, 0.5, 8), body, 0, 0, 0, q);
  part(new TorusGeometry(0.06, 0.012, 4, 10), trim, 0, 0.24, 0, q, { rotation: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.03;
    const z = Math.sin(a) * 0.03;
    part(new CylinderGeometry(0.005, 0.005, 0.18, 3), 0xc8a874, x, 0.3, z, q);
    part(new BoxGeometry(0.004, 0.08, 0.03), FLETCH, x, 0.36, z, q, { rotation: [0, a, 0] });
  }
  if (hip) {
    q.position.set(0.17, -0.2, 0.02);
    q.rotation.set(0.15, 0, -0.2);
    m.joints.hips.add(q);
  } else {
    q.position.set(0.08, 0.12, -0.15);
    q.rotation.set(-0.25, 0, -0.35);
    m.joints.chest.add(q);
  }
}

const ARCHER_ACTIONS = [
  { id: 'shoot', label: 'Shoot' },
  { id: 'volley', label: 'Volley (up, at an area)' },
  { id: 'walk', label: 'Walk' },
  { id: 'rest', label: 'At ease' },
] as const;

/** Eases 0→1 (no jump at either end). */
const ease = (x: number): number => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** Where `keys` ([time, value]) put `t`, eased between keys. */
function along(keys: readonly (readonly [number, V3])[], t: number): V3 {
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (!a || !b || t > b[0]) continue;
    const k = ease((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
    return [
      a[1][0] + (b[1][0] - a[1][0]) * k,
      a[1][1] + (b[1][1] - a[1][1]) * k,
      a[1][2] + (b[1][2] - a[1][2]) * k,
    ];
  }
  return keys[keys.length - 1]?.[1] ?? [0, 0, 0];
}

const SHOT = 4;
const qRestShoulder = new Quaternion();
const qRestElbow = new Quaternion();
const qRestHand = new Quaternion();
const qAim = new Quaternion();
const nockAt = new Vector3();

/**
 * The shot, every 4 s, one smooth cycle (lab note, 2026-12-30: "taking an arrow from the back
 * before shooting… some animations jump; smooth between them"): the right hand reaches to the
 * quiver and draws an arrow, the bow comes up as it is nocked, the string comes back with the hand
 * to the cheek, holds, looses, and both arms ease back to rest. `up` aims high for the area volley.
 * At ease and walking, the bow hangs along the arm.
 */
function archerPose(m: HumanModel, b: Bow, time: number, action: string, hip: boolean): void {
  const j = m.joints;
  j.lShoulder.rotation.order = 'XYZ';
  m.lHand.quaternion.identity();
  const restLeft = (walk: boolean): void => {
    reach(m, 'l', [-0.26, -0.3, walk ? 0.12 : 0.06], [-1, 0.3, -0.3]);
    orient(m, 'l', [0, 0, 1], [0, 1, 0.15]);
  };
  if (action === 'walk' || action === 'rest') {
    stand(m, time, action === 'walk');
    restLeft(action === 'walk');
    b.bow.rotation.x = 0;
    b.arrow.visible = false;
    b.inHand.visible = false;
    setString(b, b.rest);
    return;
  }
  stand(m, time * 0.3, false, 0.1);
  const high = action === 'volley';
  const t = time % SHOT;
  // The bow arm: up from 0.9 s, held, down after the loose.
  const up = t < 0.9 ? 0 : t < 1.4 ? ease((t - 0.9) / 0.5) : t < 2.9 ? 1 : ease(1 - (t - 2.9) / 0.6);
  j.hips.rotation.y = 0.35 * up;
  j.chest.rotation.y = 0.45 * up;
  // Leaning back to send it high.
  j.torso.rotation.x = high ? -0.22 * up : 0;
  j.neck.rotation.set(high ? -0.35 * up : 0, -0.7 * up, 0);
  // Rest and aim are blended, so the arm never jumps between them.
  restLeft(false);
  qRestShoulder.copy(j.lShoulder.quaternion);
  qRestElbow.copy(j.lElbow.quaternion);
  qRestHand.copy(m.lHand.quaternion);
  j.lShoulder.rotation.order = 'YXZ';
  j.lShoulder.rotation.set(high ? -2.25 : -1.5, -0.8, -0.1);
  j.lElbow.rotation.set(-0.05, 0, 0);
  m.lHand.quaternion.identity();
  for (const [q, from] of [
    [j.lShoulder.quaternion, qRestShoulder],
    [j.lElbow.quaternion, qRestElbow],
    [m.lHand.quaternion, qRestHand],
  ] as const) {
    qAim.copy(q);
    q.copy(from).slerp(qAim, up);
  }
  // The draw hand: to the quiver, the arrow out, to the string, back to the cheek, loose, rest.
  const rest: V3 = [0.24, -0.3, 0.06];
  const quiverTop: V3 = hip ? [0.24, -0.3, -0.06] : [0.13, 0.42, -0.16];
  const pulled: V3 = hip ? [0.28, -0.08, 0.04] : [0.18, 0.58, -0.08];
  const nock: V3 = [0.24, 0.2, 0.25];
  const cheek: V3 = high ? [0.05, 0.3, 0.05] : [0.06, 0.26, 0.12];
  const after: V3 = [cheek[0] + 0.08, cheek[1] + 0.02, cheek[2] - 0.08];
  const hand = along(
    [
      [0, rest],
      [0.45, quiverTop],
      [0.75, pulled],
      [1.4, nock],
      [2.2, cheek],
      [2.75, cheek],
      [2.85, after],
      [3.5, rest],
      [SHOT, rest],
    ],
    t,
  );
  reach(m, 'r', hand, [1, 0.2, -0.6]);
  b.bow.rotation.x = 0;
  b.inHand.visible = t > 0.55 && t < 1.4;
  b.inHand.rotation.set(0.4, 0, 0.3);
  b.inHand.position.set(0, -0.05, 0.04);
  // On the string from the nock until the loose; the string follows the hand while it draws.
  const drawing = t >= 1.4 && t < 2.8;
  b.arrow.visible = drawing;
  if (drawing) {
    m.root.updateMatrixWorld(true);
    m.rHand.getWorldPosition(nockAt);
    b.bow.worldToLocal(nockAt);
    // The nock stays on the bow's middle line (the string only bends back).
    nockAt.set(0, Math.max(b.rest.y, Math.min(b.rest.y + 0.75, nockAt.y)), 0);
    setString(b, nockAt);
    // The arrow from the nock forward past the grip.
    b.arrow.quaternion.identity();
    b.arrow.position.set(0, nockAt.y - 0.67, 0);
  } else setString(b, b.rest);
}

function archer(
  outfit: (team: number) => Outfit,
  stave: number,
  grip: number,
  quiverAt: 'back' | 'hip',
  quiverColor: number,
) {
  return (team: number): UnitLookModel => {
    const m = dressed(outfit(team));
    const b = bow(m, stave, grip);
    quiver(m, quiverColor, team, quiverAt === 'hip');
    return {
      human: m,
      actions: ARCHER_ACTIONS,
      pose: (time, action) => archerPose(m, b, time, action, quiverAt === 'hip'),
    };
  };
}

export const ARCHER_VARIANTS: readonly UnitLookVariant[] = [
  {
    id: 'hide-bowman',
    name: 'Hide Bowman',
    description:
      'Dressed like your Hide Warband: a tunic in your colour under a hide apron, wrapped shins. A tall yew bow nearly his height, a leather quiver of white-fletched arrows on his back.',
    round: 1,
    build: archer(
      (team) => ({
        build: 'normal',
        skin: SKIN_TAN,
        hair: 0x2e2018,
        hairStyle: 'long',
        shirt: team,
        sleeves: 'rolled',
        apron: HIDE,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        legWraps: LINEN,
        bracers: LEATHER_DARK,
      }),
      YEW,
      LEATHER_DARK,
      'back',
      LEATHER,
    ),
  },
  {
    id: 'green-hood',
    name: 'Woodland Hood',
    description:
      'A forest archer: a deep hood and short cape in your colour over a moss-green tunic, the quiver at his hip for a quick draw, a pale ash bow with a dark grip. Round 2 (your note: show walking and other positions, shooting up for the ability): shooting, the high area volley, walking and at ease.',
    round: 1,
    build: archer(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x6a4a2a,
        hairStyle: 'short',
        shirt: 0x4e6a34,
        sleeves: 'long',
        trousers: 0x5a4a34,
        boots: BOOT,
        belt: LEATHER_DARK,
        hood: team,
        capelet: team,
        bracers: LEATHER,
      }),
      0xd2b47a,
      LEATHER_DARK,
      'hip',
      LEATHER_DARK,
    ),
  },
  {
    id: 'quilted-yeoman',
    name: 'Quilted Yeoman',
    description:
      'A townsman archer: a quilted jacket in your colour, a leather cap, a broad belt with a pouch, the quiver across his back. Room for later armour (mail, a kettle hat).',
    round: 1,
    build: archer(
      (team) => ({
        build: 'broad',
        skin: SKIN,
        hair: 0x4a3020,
        hairStyle: 'short',
        beard: 0x4a3020,
        shirt: team,
        sleeves: 'long',
        quilted: true,
        trousers: 0x4a4a52,
        boots: BOOT,
        belt: LEATHER,
        pouch: LEATHER_DARK,
        hat: { kind: 'leatherCap', color: LEATHER },
      }),
      YEW,
      0x3a2a1a,
      'back',
      0x8a5a30,
    ),
  },
];

// ---------------------------------------------------------------- banner bearer

/** Where the standard stands in the chest frame (its foot on the ground when held at rest). */
const POLE_AT: V3 = [0.17, 0, 0.26];
const POLE_LEN = 3.1;
/** From the pole's foot to the chest's height (the chest is about 0.93 m up). */
const POLE_FOOT = -0.93;

interface Standard {
  pole: Group;
  strips: Group[];
}

/**
 * A standard: a pole hung from the chest (steady, not swinging with a hand), the cloth made of
 * strips hung straight from the crossbar or head (no gap: lab note "make it connect more right"),
 * which ripple one after another like cloth in the wind. `paint` draws strip i of n.
 */
function standard(
  m: HumanModel,
  head: (g: Group) => void,
  cloth: { w: number; h: number; n: number; paint: (g: Group, i: number, n: number, sw: number) => void },
): Standard {
  const pole = new Group();
  part(new CylinderGeometry(0.022, 0.026, POLE_LEN, 6), WOOD_DARK, 0, POLE_LEN / 2, 0, pole);
  const top = new Group();
  top.position.y = POLE_LEN - 0.2;
  pole.add(top);
  head(top);
  const strips: Group[] = [];
  const sw = cloth.w / cloth.n;
  for (let i = 0; i < cloth.n; i++) {
    const strip = new Group();
    strip.position.set(0.03 + (i + 0.5) * sw, -0.02, 0);
    cloth.paint(strip, i, cloth.n, sw);
    top.add(strip);
    strips.push(strip);
  }
  m.joints.chest.add(pole);
  return { pole, strips };
}

// Only standing and walking (lab note, 2026-12-30: "no need for raise and plant, also wave; just
// stand and walk").
const BEARER_ACTIONS = [
  { id: 'hold', label: 'Stand' },
  { id: 'walk', label: 'Walk' },
] as const;

/**
 * Both hands on the pole: the right high, the left lower (reach). Walking it is carried a little
 * off the ground.
 */
function bearerPose(m: HumanModel, s: Standard, time: number, action: string): void {
  stand(m, time, action === 'walk');
  const lift = action === 'walk' ? 0.25 : 0;
  const lean = 0;
  // Swinging from the hands' height, so the hands stay on it.
  const pivotY = 0.12;
  const arm = pivotY - POLE_FOOT - lift;
  s.pole.position.set(POLE_AT[0] + Math.sin(lean) * arm, pivotY - Math.cos(lean) * arm, POLE_AT[2]);
  s.pole.rotation.set(0, 0, lean);
  const on = (y: number): V3 => {
    const along = y - POLE_FOOT - lift;
    return [
      s.pole.position.x - Math.sin(lean) * along - 0.03,
      s.pole.position.y + Math.cos(lean) * along,
      POLE_AT[2] - 0.02,
    ];
  };
  reach(m, 'r', on(lift > 0.4 ? 0.42 : 0.24), [1, -0.6, -0.3]);
  reach(m, 'l', on(lift > 0.4 ? 0.12 : -0.02), [-1, -0.8, -0.2]);
  // The cloth ripples away from the pole, a little more each strip.
  s.strips.forEach((st, i) => {
    const k = (i + 1) / s.strips.length;
    st.position.z = Math.sin(time * 3.1 - i * 0.9) * 0.045 * k;
    st.rotation.y = Math.cos(time * 3.1 - i * 0.9) * 0.18 * k;
  });
}

function bearer(
  outfit: (team: number) => Outfit,
  head: (g: Group, team: number) => void,
  cloth: (team: number) => {
    w: number;
    h: number;
    n: number;
    paint: (g: Group, i: number, n: number, sw: number) => void;
  },
) {
  return (team: number): UnitLookModel => {
    const m = dressed(outfit(team));
    const s = standard(m, (g) => head(g, team), cloth(team));
    return { human: m, actions: BEARER_ACTIONS, pose: (time, action) => bearerPose(m, s, time, action) };
  };
}

const bearerOutfit = (team: number): Outfit => ({
  build: 'broad',
  skin: SKIN_TAN,
  hair: 0x2e2018,
  hairStyle: 'long',
  beard: 0x2e2018,
  shirt: team,
  sleeves: 'long',
  tunicSkirt: team,
  trousers: 0x3e3a34,
  boots: BOOT,
  belt: LEATHER,
  furCollar: 0x6a5038,
  strap: LEATHER_DARK,
  hat: { kind: 'nasalHelm', color: STEEL },
});

/** A crossbar the cloth hangs from, with rings over it, and a finial. */
function crossbar(g: Group, w: number, finial: number, point = false): void {
  part(new BoxGeometry(w + 0.08, 0.035, 0.035), WOOD_DARK, w / 2 + 0.02, 0, 0, g);
  for (let i = 0; i <= 4; i++)
    part(new TorusGeometry(0.022, 0.006, 3, 8), GOLD, 0.05 + (i / 4) * (w - 0.04), -0.005, 0, g);
  if (point) part(new CylinderGeometry(0, 0.035, 0.24, 6), STEEL, 0, 0.32, 0, g);
  else {
    part(new SphereGeometry(0.05, 8, 6), finial, 0, 0.21, 0, g);
    part(new CylinderGeometry(0, 0.04, 0.16, 6), finial, 0, 0.33, 0, g);
  }
}

/** A strip from the top (y = 0) down `h`, in `color`, `sw` wide. */
function strip(g: Group, sw: number, h: number, color: number, y0 = 0, z = 0): void {
  part(new BoxGeometry(sw + 0.002, h, 0.012), color, 0, y0 - h / 2, z, g);
}

export const BANNER_BEARER_VARIANTS: readonly UnitLookVariant[] = [
  {
    id: 'swallowtail',
    name: 'Swallowtail Standard',
    description:
      'A long swallow-tailed standard in your colour with a pale stripe and a gilt finial, hung on rings from a crossbar high over the fight. The bearer in a nasal helm and fur collar.',
    round: 1,
    build: bearer(
      bearerOutfit,
      (g) => crossbar(g, 0.62, GOLD),
      (team) => ({
        w: 0.62,
        h: 1.0,
        n: 6,
        paint: (g, i, n, sw) => {
          // The tails: the outer strips longer, a notch in the middle of the fly.
          const len = i < n / 2 ? 0.9 : i === n - 1 || i === n - 3 ? 1.0 : 0.72;
          strip(g, sw, len, team);
          strip(g, sw, 0.1, CLOTH_LIGHT, -0.3, 0.004);
        },
      }),
    ),
  },
  {
    id: 'square-banner',
    name: 'Square Banner',
    description:
      'A square banner in your colour with gold borders and a white cross, hung on gilt rings from its crossbar under an iron spear point: a captain’s banner. Round 2 (your note: connect the flag better, and the bearer’s animations): the cloth hangs straight from the rings and ripples; he holds it planted and walks with it.',
    round: 1,
    build: bearer(
      bearerOutfit,
      (g) => crossbar(g, 0.66, GOLD, true),
      (team) => ({
        w: 0.66,
        h: 0.7,
        n: 6,
        paint: (g, i, n, sw) => {
          strip(g, sw, 0.7, team);
          strip(g, sw, 0.05, GOLD, 0, 0.004);
          strip(g, sw, 0.05, GOLD, -0.65, 0.004);
          strip(g, sw, 0.1, CLOTH_LIGHT, -0.3, 0.005);
          if (i === Math.floor(n / 2) - 1 || i === Math.floor(n / 2))
            strip(g, sw * 0.5, 0.56, CLOTH_LIGHT, -0.07, 0.006);
        },
      }),
    ),
  },
  {
    id: 'horn-totem',
    name: 'Horned Totem',
    description:
      'A war totem for the Wood Age: a pair of horns and a ring of feathers on the pole’s head, long streamers in your colour and pale hide hanging from it. Rough and readable from far off.',
    round: 1,
    build: bearer(
      (team) => ({ ...bearerOutfit(team), hat: { kind: 'furCap', color: 0x6a5038 }, apron: HIDE }),
      (g) => {
        for (const s of [-1, 1])
          part(new CylinderGeometry(0.01, 0.035, 0.36, 5), 0xe8dcc0, s * 0.14, 0.28, 0, g, {
            rotation: [0, 0, -s * 0.9],
          });
        part(new TorusGeometry(0.09, 0.03, 5, 10), 0x7a5a3a, 0, 0.15, 0, g, {
          rotation: [Math.PI / 2, 0, 0],
        });
        for (let i = 0; i < 5; i++)
          part(
            new BoxGeometry(0.02, 0.18, 0.05),
            FLETCH,
            Math.cos(i * 1.26) * 0.1,
            0.05,
            Math.sin(i * 1.26) * 0.1,
            g,
            {
              rotation: [0.3, i * 1.26, 0],
            },
          );
      },
      (team) => ({
        w: 0.3,
        h: 0.9,
        n: 4,
        paint: (g, i, _n, sw) =>
          strip(g, sw * 0.7, 0.9 - i * 0.08, [team, HIDE, team, CLOTH_LIGHT][i] ?? team),
      }),
    ),
  },
];

// ---------------------------------------------------------------- bagpiper

/** A tartan: `base` cloth, thin dark `lines` and wider `accent` stripes (often the team's). */
interface Tartan {
  readonly base: number;
  readonly lines: number;
  readonly accent: number;
}

const tartanColor = new Color();

/**
 * The tartan painted onto a flat panel `w` × `h` (u across, v down, in metres along the cloth),
 * face by face, so the stripes are part of the cloth instead of extra blocks laid on it (lab note,
 * 2026-12-30: "you could also just paint parts of the figure instead of creating every colour as
 * another block").
 */
function tartanPanel(w: number, h: number, t: Tartan, u0 = 0): BufferGeometry {
  const g = new BoxGeometry(w, h, 0.012, 6, 16, 1).toNonIndexed();
  const pos = g.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let f = 0; f < pos.count; f += 3) {
    let x = 0;
    let y = 0;
    for (let k = 0; k < 3; k++) {
      x += pos.getX(f + k) / 3;
      y += pos.getY(f + k) / 3;
    }
    const u = (u0 + x + w / 2) % 0.12;
    const v = (h / 2 - y) % 0.12;
    // Mostly the base cloth (lab note: "show colour a bit more, not too much"): a thin accent
    // stripe each way and dark lines.
    const c =
      (u > 0.03 && u < 0.042) || (v > 0.03 && v < 0.042)
        ? t.accent
        : u < 0.01 || v < 0.01 || (u > 0.075 && u < 0.085) || (v > 0.075 && v < 0.085)
          ? t.lines
          : t.base;
    tartanColor.setHex(c);
    for (let k = 0; k < 3; k++) colors.set([tartanColor.r, tartanColor.g, tartanColor.b], (f + k) * 3);
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  return g;
}

/** A kilt's pleats: each hangs from the waist and swings with the thigh on its side. */
interface Kilt {
  readonly pleats: readonly { pivot: Group; side: number }[];
}

const PLEATS = 14;

/**
 * A pleated kilt in a tartan, a sporran in front. Its pleats hang from the waist on their own
 * pivots and each frame swing with the thigh on their side (`swingKilt`), so the legs never pass
 * through it (lab note, 2026-12-30: "the legs clip through the dress").
 */
function kilt(m: HumanModel, t: Tartan): Kilt {
  const g = new Group();
  g.position.y = -0.04;
  part(new CylinderGeometry(0.15, 0.15, 0.04, 16), t.base, 0, 0.02, 0, g);
  const pleats: { pivot: Group; side: number }[] = [];
  const width = ((2 * Math.PI * 0.18) / PLEATS) * 1.1;
  for (let i = 0; i < PLEATS; i++) {
    const a = ((i + 0.5) / PLEATS) * Math.PI * 2;
    // Swung about the waist's own side-to-side axis, like the thigh it follows.
    const swing = new Group();
    const pv = new Group();
    pv.position.set(Math.sin(a) * 0.155, 0, Math.cos(a) * 0.155);
    pv.rotation.y = a;
    const cloth = new Mesh(tartanPanel(width, 0.38, t, i * width), PAINTED_FLAT);
    // Hanging from the waist, flared a little outward.
    cloth.position.set(0, -0.19, 0.022);
    cloth.rotation.x = 0.17;
    cloth.castShadow = true;
    pv.add(cloth);
    swing.add(pv);
    g.add(swing);
    // Left of the body is -x (the left hip).
    pleats.push({ pivot: swing, side: Math.sin(a) });
  }
  // The sporran: a pouch on a chain in front, over the pleats.
  part(new BoxGeometry(0.13, 0.15, 0.04), LEATHER_DARK, 0, -0.1, 0.205, g);
  part(new SphereGeometry(0.02, 6, 4), STEEL, 0, -0.05, 0.23, g);
  for (const x of [-0.04, 0, 0.04])
    part(new CylinderGeometry(0.008, 0.008, 0.08, 4), CLOTH_LIGHT, x, -0.2, 0.225, g);
  m.joints.hips.add(g);
  return { pleats };
}

/** Swings each pleat with its side's thigh (the middle ones with both), after the legs are posed. */
function swingKilt(m: HumanModel, k: Kilt): void {
  const l = m.joints.lHip.rotation.x;
  const r = m.joints.rHip.rotation.x;
  for (const p of k.pleats) {
    const w = Math.max(-1, Math.min(1, p.side * 2.2));
    // The side's thigh, blended to both in the middle.
    p.pivot.rotation.x = (((l + r) / 2) * (1 - Math.abs(w)) + (w < 0 ? l : r) * Math.abs(w)) * 0.95;
  }
}

const tmpA = new Vector3();
const tmpB = new Vector3();
const tmpN = new Vector3();
const tmpX = new Vector3();
const basis = new Matrix4();

/**
 * The plaid: a band of the kilt's tartan over the left shoulder, down across the chest to the
 * right hip, and the same way round the back (lab note, 2026-12-30: "the shirt [plaid] should go
 * around the shoulder and back"), pinned with a gold brooch at the shoulder.
 */
function plaid(m: HumanModel, t: Tartan): void {
  const g = new Group();
  const over: V3 = [-0.12, 0.235, 0];
  const front: V3[] = [over, [-0.06, 0.13, 0.13], [0.04, -0.03, 0.145], [0.13, -0.24, 0.12]];
  const back: V3[] = [over, [-0.06, 0.13, -0.125], [0.04, -0.03, -0.14], [0.13, -0.24, -0.115]];
  let u = 0;
  for (const path of [front, back])
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      if (!a || !b) continue;
      tmpA.set(...a);
      tmpB.set(...b);
      const len = tmpA.distanceTo(tmpB);
      const along = tmpB.clone().sub(tmpA).normalize();
      // Lying on the body: the band's face points out from the chest's middle line.
      tmpN.set((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2).normalize();
      tmpX.crossVectors(along, tmpN).normalize();
      tmpN.crossVectors(tmpX, along).normalize();
      basis.makeBasis(tmpX, along, tmpN);
      const seg = new Mesh(tartanPanel(0.13, len + 0.03, t, u), PAINTED_FLAT);
      seg.quaternion.setFromRotationMatrix(basis);
      seg.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      seg.castShadow = true;
      g.add(seg);
      u += 0.05;
    }
  // Over the shoulder itself, lying on it.
  part(new BoxGeometry(0.13, 0.035, 0.27), t.base, over[0] - 0.01, over[1] - 0.005, 0, g, {
    rotation: [0, 0, 0.3],
  });
  part(new SphereGeometry(0.028, 6, 4), GOLD, -0.09, 0.16, 0.135, g);
  m.joints.chest.add(g);
}

/** Garter flashes in the team's colour at the top of each hose (a touch more colour). */
function flashes(m: HumanModel, color: number): void {
  for (const knee of [m.joints.lKnee, m.joints.rKnee])
    for (const x of [-0.03, 0.03])
      part(new BoxGeometry(0.025, 0.07, 0.01), color, x, -0.08, 0.065, knee, { rotation: [0, 0, x * 4] });
}

interface Pipes {
  bag: Object3D;
}

/** A tube of radius `r` from `a` to `b` (connects what it joins, unlike hand-tilted parts). */
function tube(g: Group, a: V3, b: V3, r: number, color: number, r2 = r): void {
  const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const geo = new CylinderGeometry(r2, r, len, 6);
  geo.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.divideScalar(len)));
  part(geo, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, g);
}

/** Where the chanter is held (chest frame): the left hand above, the right below. */
const CHANTER_TOP: V3 = [-0.06, -0.02, 0.24];
const CHANTER_FOOT: V3 = [-0.02, -0.4, 0.33];

/**
 * The pipes, all joined (lab note: "the bagpipes don't feel connected"): the bag tucked under the
 * left arm; from it the blowpipe up to his mouth, the chanter down in front where both hands hold
 * it, and the drones up over the left shoulder, tied together with a cord.
 */
function pipes(m: HumanModel, bagColor: number, trim: number, drones: number): Pipes {
  const g = new Group();
  const bag = new Group();
  bag.position.set(-0.19, 0.04, 0.12);
  part(new SphereGeometry(0.13, 12, 8), bagColor, 0, 0, 0, bag, { scale: [0.75, 0.9, 1.3] });
  part(new TorusGeometry(0.1, 0.01, 4, 12), trim, 0, 0, 0, bag, {
    rotation: [0, Math.PI / 2, 0],
    scale: [1, 0.9, 1.3],
  });
  g.add(bag);
  const mouth: V3 = [0, 0.33, 0.13];
  tube(g, [-0.13, 0.1, 0.22], mouth, 0.009, WOOD_DARK);
  tube(g, [-0.1, -0.01, 0.24], CHANTER_TOP, 0.012, WOOD_DARK);
  tube(g, CHANTER_TOP, CHANTER_FOOT, 0.014, WOOD_DARK, 0.02);
  part(
    new CylinderGeometry(0.03, 0.022, 0.05, 8),
    0xe8dcc0,
    CHANTER_FOOT[0],
    CHANTER_FOOT[1] - 0.02,
    CHANTER_FOOT[2] + 0.01,
    g,
  );
  const tops: V3[] = [];
  for (let i = 0; i < drones; i++) {
    const base: V3 = [-0.22 + i * 0.03, 0.12, 0.08 - i * 0.05];
    const len = 0.62 - i * 0.1;
    const top: V3 = [base[0] - 0.12, base[1] + len, base[2] - 0.22];
    tube(g, base, top, 0.014, WOOD_DARK, 0.011);
    part(new CylinderGeometry(0.026, 0.02, 0.06, 8), 0xe8dcc0, top[0], top[1] + 0.02, top[2], g);
    tops.push(top);
  }
  // The cord tying the drones, with a ribbon in the team colour hanging from it.
  for (let i = 1; i < tops.length; i++) {
    const a = tops[i - 1];
    const b = tops[i];
    if (a && b) tube(g, [a[0], a[1] - 0.2, a[2]], [b[0], b[1] - 0.15, b[2]], 0.005, trim);
  }
  const first = tops[0];
  if (first)
    part(new BoxGeometry(0.035, 0.32, 0.008), trim, first[0] + 0.02, first[1] - 0.38, first[2] + 0.02, g);
  m.joints.chest.add(g);
  return { bag };
}

const PIPER_ACTIONS = [
  { id: 'play', label: 'Playing' },
  { id: 'march', label: 'Marching, playing' },
] as const;

/**
 * Playing: both hands on the chanter, still (lab note: not "doing 67 with their hands"), only the
 * fingers' small work and the bag swelling with each breath as the arm squeezes it.
 */
function piperPose(m: HumanModel, p: Pipes, k: Kilt, time: number, action: string): void {
  stand(m, time, action === 'march', 0.2);
  swingKilt(m, k);
  const breath = (time * 0.55) % 1;
  const s = breath < 0.35 ? 1 + breath * 0.18 : 1.063 - (breath - 0.35) * 0.097;
  p.bag.scale.setScalar(s);
  const finger = Math.sin(time * 11) * 0.006;
  reach(
    m,
    'l',
    [CHANTER_TOP[0] - 0.03, CHANTER_TOP[1] - 0.06 + finger, CHANTER_TOP[2] + 0.03],
    [-1, -0.5, -0.4],
  );
  reach(
    m,
    'r',
    [CHANTER_FOOT[0] + 0.03, CHANTER_FOOT[1] + 0.14 - finger, CHANTER_FOOT[2] - 0.01],
    [1, -0.6, -0.4],
  );
  m.joints.neck.rotation.set(-0.12, 0.05, 0);
}

function piper(
  outfit: (team: number) => Outfit,
  tartan: (team: number) => { base: number; lines: number; accent: number },
  bag: (team: number) => number,
  drones: number,
  sash: boolean,
) {
  return (team: number): UnitLookModel => {
    const m = dressed(outfit(team));
    const t = tartan(team);
    const k = kilt(m, t);
    if (sash) plaid(m, t);
    flashes(m, team);
    const p = pipes(m, bag(team), t.accent, drones);
    return { human: m, actions: PIPER_ACTIONS, pose: (time, action) => piperPose(m, p, k, time, action) };
  };
}

/** Bare knees, kilt hose and brogues: the kilt replaces the trousers. */
const piperLegs = { trousers: SKIN, legWraps: SOCK, boots: BOOT } as const;

export const BAGPIPER_VARIANTS: readonly UnitLookVariant[] = [
  {
    id: 'highland-piper',
    name: 'Highland Piper',
    description:
      'Round 2 (your note: the pipes connected, natural hands, a Scottish kilt). A kilt in a tartan of your colour with dark lines, the plaid over his shoulder pinned with a gold brooch, a sporran, kilt hose and a bonnet. The bag under his arm, the blowpipe at his lips, both hands still on the chanter; three drones over his shoulder tied with a cord.',
    round: 2,
    build: piper(
      () => ({
        build: 'normal',
        skin: SKIN,
        hair: 0x8a5a2a,
        hairStyle: 'short',
        beard: 0x8a5a2a,
        shirt: CLOTH_LIGHT,
        sleeves: 'long',
        belt: LEATHER_DARK,
        hat: { kind: 'knitCap', color: 0x2a2a3a },
        ...piperLegs,
      }),
      (team) => ({ base: team, lines: 0x1e2a1e, accent: 0xc8302a }),
      () => 0x2a2a3a,
      3,
      true,
    ),
  },
  {
    id: 'clan-piper',
    name: 'Clan Piper',
    description:
      'A dark green hunting tartan with a stripe of your colour, the plaid across his chest, a fur-trimmed sporran, a bag covered in your colour. Three drones.',
    round: 2,
    build: piper(
      () => ({
        build: 'broad',
        skin: SKIN_TAN,
        hair: 0x2e2018,
        hairStyle: 'long',
        beard: 0x2e2018,
        shirt: LINEN,
        sleeves: 'rolled',
        belt: LEATHER,
        ...piperLegs,
      }),
      (team) => ({ base: 0x2e4a32, lines: 0x1a2a1c, accent: team }),
      (team) => team,
      3,
      true,
    ),
  },
  {
    id: 'border-piper',
    name: 'Border Piper',
    description:
      'A plainer kilt in your colour with cream lines, no plaid, a leather jerkin and a single pair of drones: a lighter piper for the march.',
    round: 2,
    build: piper(
      () => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x4a3020,
        hairStyle: 'short',
        shirt: LINEN,
        sleeves: 'long',
        vest: LEATHER,
        belt: LEATHER_DARK,
        hat: { kind: 'leatherCap', color: 0x3a2a1a },
        ...piperLegs,
      }),
      (team) => ({ base: team, lines: CLOTH_LIGHT, accent: 0x2a2a2a }),
      () => HIDE,
      2,
      false,
    ),
  },
];

// ---------------------------------------------------------------- shield carriers

/**
 * The shield's outline (lab note, 2026-12-30: "more variants of shield shape, not only the prints:
 * longer circle like an ellipse, square, and long square").
 */
type ShieldShape = 'bigRound' | 'oval' | 'heater' | 'ellipse' | 'square' | 'tower';

/** Half width and half height of each shape's face (m). */
const SHIELD_SIZE: Record<ShieldShape, { rx: number; ry: number }> = {
  bigRound: { rx: 0.3, ry: 0.3 },
  oval: { rx: 0.24, ry: 0.36 },
  heater: { rx: 0.24, ry: 0.3 },
  ellipse: { rx: 0.2, ry: 0.42 },
  square: { rx: 0.27, ry: 0.27 },
  tower: { rx: 0.2, ry: 0.44 },
};

/** The simple painted designs a shield can have (picked at random per soldier). */
export const SHIELD_DESIGNS = [
  'plain',
  'halves',
  'quarters',
  'band',
  'cross',
  'saltire',
  'ring',
  'pale',
] as const;
export type ShieldDesign = (typeof SHIELD_DESIGNS)[number];

/** The shield's design from a soldier's seed (user: "simple and random, nice and clean"). */
export function shieldDesign(seed: number): ShieldDesign {
  const i = Math.abs(Math.floor(seed * 2654435761) >>> 0) % SHIELD_DESIGNS.length;
  return SHIELD_DESIGNS[i] ?? 'plain';
}

/** Whether (u, v), each -1..1 across the face, is inside the shape's outline. */
function insideShield(shape: ShieldShape, u: number, v: number): boolean {
  switch (shape) {
    case 'bigRound':
    case 'oval':
    case 'ellipse':
      return u * u + v * v <= 1;
    case 'heater':
      // A square top and a pointed foot: below the middle the sides curve in to the point.
      return v >= -0.1
        ? Math.abs(u) <= 1
        : Math.abs(u) <= Math.sqrt(Math.max(0, 1 - ((-0.1 - v) / 0.9) ** 2));
    case 'square':
    case 'tower':
      return Math.abs(u) <= 1 && Math.abs(v) <= 1;
  }
}

/** The outline as points (u, v, -1..1) going round, for the rim. */
function shieldOutline(shape: ShieldShape): [number, number][] {
  const out: [number, number][] = [];
  if (shape === 'square' || shape === 'tower') {
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      out.push([u, v]);
    return out;
  }
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let u = Math.cos(a);
    let v = Math.sin(a);
    if (shape === 'heater') {
      if (v >= -0.1) {
        // The top half: straight sides and top.
        const k = Math.max(Math.abs(u), Math.abs(v));
        u /= k;
        v /= k;
      } else {
        u =
          Math.sign(u) * Math.sqrt(Math.max(0, 1 - ((-0.1 - v) / 0.9) ** 2)) * Math.min(1, Math.abs(u) * 1.6);
      }
    }
    out.push([u, v]);
  }
  return out;
}

/** The design's colour at (u, v) on the face: `light` (cream) or the team's. */
function designAt(design: ShieldDesign, u: number, v: number): boolean {
  switch (design) {
    case 'plain':
      return false;
    case 'halves':
      return u > 0;
    case 'quarters':
      return u > 0 === v > 0;
    case 'band':
      return Math.abs(v) < 0.22;
    case 'cross':
      return Math.abs(u) < 0.15 || Math.abs(v - 0.1) < 0.13;
    case 'saltire':
      return Math.abs(u - v) < 0.22 || Math.abs(u + v) < 0.22;
    case 'ring': {
      const r = Math.sqrt(u * u + v * v);
      return r > 0.5 && r < 0.68;
    }
    case 'pale':
      return Math.abs(u) < 0.2;
  }
}

const faceColor = new Color();

/**
 * The shield's face painted with its design (one flat grid, coloured face by face, cut to the
 * outline; lab note: "paint parts instead of creating every colour as another block"), in the
 * x–y plane facing +z.
 */
function paintedFace(shape: ShieldShape, design: ShieldDesign, field: number, light: number): BufferGeometry {
  const { rx, ry } = SHIELD_SIZE[shape];
  const n = 30;
  const g = new PlaneGeometry(rx * 2, ry * 2, n, Math.round(n * (ry / rx))).toNonIndexed();
  const pos = g.getAttribute('position');
  const keep: number[] = [];
  const colors: number[] = [];
  for (let f = 0; f < pos.count; f += 3) {
    let x = 0;
    let y = 0;
    for (let k = 0; k < 3; k++) {
      x += pos.getX(f + k) / 3;
      y += pos.getY(f + k) / 3;
    }
    const u = x / rx;
    const v = y / ry;
    if (!insideShield(shape, u, v)) continue;
    faceColor.setHex(designAt(design, u, v) ? light : field);
    for (let k = 0; k < 3; k++) {
      keep.push(pos.getX(f + k), pos.getY(f + k), 0);
      colors.push(faceColor.r, faceColor.g, faceColor.b);
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(keep, 3));
  out.setAttribute('color', new Float32BufferAttribute(colors, 3));
  out.computeVertexNormals();
  return out;
}

/** A shield's look: its face colour (`hide`: hide-covered, painted in the team colour), rim, boss. */
interface ShieldLook {
  readonly shape: ShieldShape;
  readonly rim: number;
  readonly boss: number | null;
  readonly back: number;
}

/**
 * A shield hung before the body from the chest (steady: lab note "they move"), its face to the
 * front; the left hand grips it from behind (reach). The painted face, a wooden back, a rim along
 * the whole outline and a boss.
 */
function shield(m: HumanModel, look: ShieldLook, team: number, design: ShieldDesign): Group {
  const g = new Group();
  const { rx, ry } = SHIELD_SIZE[look.shape];
  const front = new Mesh(paintedFace(look.shape, design, team, CLOTH_LIGHT), PAINTED_FLAT);
  front.position.z = 0.016;
  front.castShadow = true;
  g.add(front);
  const back = new Mesh(paintedFace(look.shape, 'plain', look.back, look.back), PAINTED_FLAT);
  back.rotation.y = Math.PI;
  back.position.z = -0.012;
  g.add(back);
  // The rim: a tube round the outline, closing the board's edge.
  const outline = shieldOutline(look.shape);
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (!a || !b) continue;
    tube(g, [a[0] * rx, a[1] * ry, 0.002], [b[0] * rx, b[1] * ry, 0.002], 0.016, look.rim);
  }
  if (look.boss !== null)
    part(new SphereGeometry(0.06, 10, 6), look.boss, 0, look.shape === 'heater' ? 0.04 : 0, 0.02, g, {
      scale: [1, 1, 0.5],
    });
  m.joints.chest.add(g);
  return g;
}

/**
 * Lab note, 2026-12-30: "needs better, more live animations; the attack animations look bad;
 * they clip through stuff". On guard he breathes, shifts his weight and watches; the spear lunges
 * (a step in, the shield pushed forward, a fast thrust over the rim and a slow recover); the club
 * winds up high behind the head and comes down over the rim with the body behind it; the shove
 * drives the shield forward with a step. The weapon always passes above the rim.
 */
const SHIELD_ACTIONS = [
  { id: 'guard', label: 'On guard' },
  { id: 'strike', label: 'Strike over the rim' },
  { id: 'shove', label: 'Shield shove' },
  { id: 'walk', label: 'Walk' },
] as const;

/** One strike: 0 → 1 → 0 over a cycle: wind-up (a little back), the blow (fast), the recover (slow). */
function strikeCurve(t: number): { wind: number; hit: number } {
  if (t < 0.7) return { wind: ease(t / 0.7), hit: 0 };
  if (t < 0.95) return { wind: 1 - ease((t - 0.7) / 0.25), hit: ease((t - 0.7) / 0.25) };
  if (t < 1.25) return { wind: 0, hit: 1 };
  if (t < 2.2) return { wind: 0, hit: 1 - ease((t - 1.25) / 0.95) };
  return { wind: 0, hit: 0 };
}

function shieldPose(
  m: HumanModel,
  kind: ShieldKind,
  s: Group,
  shape: ShieldShape,
  time: number,
  action: string,
): void {
  const j = m.joints;
  const walking = action === 'walk';
  stand(m, time, walking, 0.4);
  const { ry } = SHIELD_SIZE[shape];
  // Held so its top stays under the weapon's line (tall shields lower).
  const top = 0.16;
  // Tall shields stand a little further out, clear of the stepping knee.
  const tall = Math.max(0, ry - 0.3);
  const guard: V3 = [-0.12, Math.min(-0.1, top - ry), 0.36 + tall * 0.6];
  const walkAt: V3 = [-0.3 - tall * 0.2, -0.18 - ry * 0.4, 0.2];
  const t = time % 2.6;
  const { wind, hit } = action === 'strike' ? strikeCurve(t) : { wind: 0, hit: 0 };
  const shove = action === 'shove' ? strikeCurve(t).hit : 0;
  // Breathing and a slow weight shift on guard.
  const breath = walking ? 0 : Math.sin(time * 2.1) * 0.012;
  const sway = walking ? 0 : Math.sin(time * 0.9) * 0.05;
  // The body behind the blow: a step in (the torso leans, the hips come forward).
  const lunge = Math.max(hit, shove);
  if (!walking) {
    j.hips.rotation.y = sway - 0.25 * lunge + 0.15 * wind;
    j.torso.rotation.x = 0.06 + 0.22 * lunge - 0.08 * wind;
    j.neck.rotation.set(-0.1 * lunge, Math.sin(time * 0.6) * 0.25 * (1 - lunge), 0);
    // A shorter step behind a tall shield, so the knee stays behind it.
    const step = tall > 0 ? 0.14 : 0.35;
    j.lHip.rotation.x -= step * lunge;
    j.lKnee.rotation.x += step * 0.85 * lunge;
    j.rHip.rotation.x += 0.15 * lunge;
  }
  const at = walking ? walkAt : guard;
  const push = 0.14 * shove + 0.05 * hit;
  s.position.set(at[0], at[1] + breath, at[2] + push);
  // Upright whatever the body's lean (hips, waist and chest bent forward), so its foot never swings
  // back into the legs.
  const lean = j.hips.rotation.x + j.torso.rotation.x + j.chest.rotation.x;
  s.rotation.set(-lean, walking ? -0.6 + Math.sin(time * 2.2) * 0.05 : -0.1 - 0.1 * shove, 0);
  // The left hand on the grip behind the boss.
  reach(m, 'l', [at[0] + 0.02, at[1] + breath, at[2] + push - 0.07], [-1, -0.7, -0.3]);
  m.rHand.quaternion.identity();
  if (walking) return;
  const over = top + 0.06;
  if (kind === 'spearman') {
    // Couched over the rim pointing ahead: drawn back a little, then a full thrust and back.
    reach(m, 'r', [0.2, over + 0.02 * wind, 0.02 - 0.12 * wind + 0.4 * hit], [1, -0.4, -0.6]);
    // Raised against the body's lean, so the point stays level over the rim, never through it.
    orient(m, 'r', [-0.08, 0.12 + 0.12 * hit + 0.08 * wind, 1], [0, 1, 0]);
  } else {
    // Wound up high behind the head, brought down over the rim with the body behind it.
    const up = wind;
    reach(
      m,
      'r',
      [0.22 - 0.06 * hit, over + 0.3 + 0.18 * up - 0.3 * hit, 0.0 - 0.18 * up + 0.42 * hit],
      [1, -0.2, -0.8],
    );
    orient(m, 'r', [0, 1 - 0.4 * up - 1.6 * hit, -0.3 - 0.5 * up + 1.4 * hit], [0, 0, 1]);
    j.chest.rotation.y = 0.3 * up - 0.25 * hit;
  }
}

function shieldMan(look: ShieldLook, outfit: (team: number, kind: ShieldKind) => Outfit) {
  return (team: number, kind: ShieldKind, seed = 1): UnitLookModel => {
    const m = dressed(outfit(team, kind), kind === 'spearman' ? 'spear' : 'club');
    const s = shield(m, look, team, shieldDesign(seed));
    return {
      human: m,
      actions: SHIELD_ACTIONS,
      pose: (time, action) => shieldPose(m, kind, s, look.shape, time, action),
    };
  };
}

const warbandOutfit = (team: number, kind: ShieldKind): Outfit => ({
  build: kind === 'clubman' ? 'broad' : 'normal',
  skin: SKIN_TAN,
  hair: 0x2e2018,
  hairStyle: 'long',
  beard: 0x2e2018,
  shirt: team,
  sleeves: 'rolled',
  apron: HIDE,
  trousers: 0x3e3a34,
  boots: BOOT,
  belt: LEATHER,
  legWraps: LINEN,
  bracers: LEATHER_DARK,
  hood: team,
});

export const SHIELD_LOOK_VARIANTS: readonly ShieldLookVariant[] = [
  {
    id: 'big-round',
    name: 'Big Round Shield',
    description:
      'A broad round board shield with an iron rim and boss. Round 2 (your note: shields held badly, clipping, moving, hands through them; simple random art): held steady before the body, the hand on the grip behind the boss, the weapon over the rim; each soldier’s shield painted with one of eight simple designs in your colour and cream, at random.',
    round: 1,
    build: shieldMan({ shape: 'bigRound', rim: IRON, boss: IRON, back: WOOD_DARK }, warbandOutfit),
  },
  {
    id: 'hide-oval',
    name: 'Hide Oval',
    description:
      'A tall oval of stretched hide over a frame, the painted face in your colour with a simple random design, a wooden rim and boss: light, Wood Age, the cheapest to make. Held steady as the Big Round one.',
    round: 1,
    build: shieldMan({ shape: 'oval', rim: WOOD_DARK, boss: WOOD_DARK, back: HIDE }, warbandOutfit),
  },
  {
    id: 'heater',
    name: 'Heater Shield',
    description:
      'A pointed heater shield in your colour with a gold top band and a simple random stripe or band, the knightly shape to come. Held steady before the body.',
    round: 1,
    build: shieldMan({ shape: 'heater', rim: GOLD, boss: null, back: WOOD_DARK }, (team, kind) => {
      const outfit: Outfit = {
        ...warbandOutfit(team, kind),
        quilted: true,
        hat: { kind: 'nasalHelm', color: STEEL },
      };
      delete outfit.apron;
      return outfit;
    }),
  },
  // Round 3 (lab note, 2026-12-30: more shapes: a longer ellipse, a square, a long square).
  {
    id: 'long-ellipse',
    name: 'Long Ellipse',
    description:
      'A tall narrow ellipse of boards, covering from the chin to the knee, an iron rim and boss, painted with a simple random design in your colour. Held lower than the round one so the weapon passes over its top.',
    round: 3,
    build: shieldMan({ shape: 'ellipse', rim: IRON, boss: IRON, back: WOOD_DARK }, warbandOutfit),
  },
  {
    id: 'square-board',
    name: 'Square Board',
    description:
      'A square board shield with a wooden rim and an iron boss, painted with a simple random design: plain, easy to make, easy to read.',
    round: 3,
    build: shieldMan({ shape: 'square', rim: WOOD_DARK, boss: IRON, back: WOOD_DARK }, warbandOutfit),
  },
  {
    id: 'tall-board',
    name: 'Tall Board',
    description:
      'A tall rectangle of boards (a long square), shoulder to shin, an iron rim and boss: a wall to stand behind. Held low so the spear goes over its top.',
    round: 3,
    build: shieldMan({ shape: 'tower', rim: IRON, boss: IRON, back: WOOD_DARK }, warbandOutfit),
  },
];
