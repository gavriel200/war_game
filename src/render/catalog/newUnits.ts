/**
 * Looks for the units the user asked for next (answers of 2026-12-27/28), each a lab category with
 * several options, made by the rules of docs/art/LAB_LESSONS.md (one look readable at a glance per
 * job, gear held right, nothing through the body, team colour on the clothes):
 * - the **archer** (retrained from slingers): "a tall bow, nearly their height" and "a quiver of
 *   white-fletched arrows on the back or hip";
 * - the **banner bearer** (one per War Tent level, +10 % hits round them): a tall standard;
 * - the **bagpiper** (+10 % speed round them): the pipes, the bag under the arm;
 * - **shield carriers**: spearmen and clubmen with a shield as another choice to the plain ones.
 * Each model has `pose(time)` for the lab: what it does (draw and loose, sway the standard, play).
 */
import { BoxGeometry, CylinderGeometry, Group, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import { part } from '../models/modelKit';
import { DEFAULT_PROPORTIONS, type HumanModel, type HumanTool } from '../models/humanRig';
import type { Outfit } from '../models/humanBody';
import type { VariantMeta } from './types';
import { person } from './workers';

/** A unit look with its own action for the lab. */
export interface UnitLookModel {
  human: HumanModel;
  /** Sets the action at `time` (s) on top of the standing pose: drawing, swaying, playing. */
  pose(time: number): void;
}

export interface UnitLookVariant extends VariantMeta {
  build(team: number): UnitLookModel;
}

/** Shield carriers come as both melee kinds. */
export type ShieldKind = 'spearman' | 'clubman';

export interface ShieldLookVariant extends VariantMeta {
  build(team: number, kind: ShieldKind): UnitLookModel;
}

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LEATHER = 0x6a4428;
const LEATHER_DARK = 0x4a3020;
const BOOT = 0x3b2a1e;
const LINEN = 0xd9cdb0;
const HIDE = 0x8a6a48;
const WOOD = 0x8a5e36;
const WOOD_DARK = 0x5a3c22;
const YEW = 0xb07a3a;
const FLETCH = 0xf2efe6;
const IRON = 0x5a5652;
const STEEL = 0x9aa2a8;
const GOLD = 0xd9b04a;
const CLOTH_LIGHT = 0xefe4c6;

function dressed(outfit: Outfit, tool: HumanTool = 'none'): HumanModel {
  return person(() => outfit, DEFAULT_PROPORTIONS, tool)(0);
}

// ---------------------------------------------------------------- archer

/**
 * A tall bow (about 1.6 m) in the left hand, its stave along the hand's z (upright once the arm is
 * raised), the string on the archer's side; a nocked arrow shows while drawing.
 */
function bow(m: HumanModel, stave: number, grip: number): { bow: Group; arrow: Object3D } {
  const g = new Group();
  const r = 0.86;
  const arc = 1.95;
  const limb = new TorusGeometry(r, 0.018, 5, 18, arc);
  // The arc in the hand's y–z plane, its middle at the grip, bulging away from the archer.
  part(limb, stave, 0, r - 0.02, 0, g, { rotation: [0, Math.PI / 2, -Math.PI / 2 - arc / 2] });
  part(new CylinderGeometry(0.026, 0.026, 0.14, 6), grip, 0, -0.02, 0, g, { rotation: [Math.PI / 2, 0, 0] });
  const tip = r * Math.sin(arc / 2);
  const back = r - r * Math.cos(arc / 2) - 0.02;
  part(new CylinderGeometry(0.004, 0.004, tip * 2, 3), 0xe8e0c8, 0, back, 0, g, {
    rotation: [Math.PI / 2, 0, 0],
  });
  const arrow = new Group();
  part(new CylinderGeometry(0.007, 0.007, 0.74, 4), 0xc8a874, 0, 0.3, 0, arrow);
  part(new CylinderGeometry(0, 0.014, 0.06, 4), STEEL, 0, -0.08, 0, arrow, { rotation: [Math.PI, 0, 0] });
  part(new BoxGeometry(0.004, 0.09, 0.03), FLETCH, 0, 0.62, 0, arrow);
  arrow.visible = false;
  g.add(arrow);
  m.lHand.add(g);
  return { bow: g, arrow };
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

/**
 * The archer's shot, every 3 s: raise the bow, draw to the cheek, hold, loose; then at ease. The
 * bow is upright in the raised left fist; at ease it hangs along the arm.
 */
function archerPose(m: HumanModel, b: { bow: Group; arrow: Object3D }, time: number): void {
  const t = time % 3;
  const up = t < 0.5 ? t / 0.5 : t < 2.4 ? 1 : t < 2.8 ? 1 - (t - 2.4) / 0.4 : 0;
  const draw = t < 0.5 ? 0 : t < 1.3 ? (t - 0.5) / 0.8 : t < 2.0 ? 1 : 0;
  const j = m.joints;
  // Side-on a little, the head turned to the mark along the arrow.
  j.hips.rotation.y = 0.35 * up;
  j.chest.rotation.y = 0.45 * up;
  j.neck.rotation.y = -0.7 * up;
  // Bow arm straight out to the mark (turned back by the body's twist, so it aims ahead).
  j.lShoulder.rotation.order = 'YXZ';
  j.lShoulder.rotation.set(-1.5 * up, -0.8 * up, -0.1 * up);
  j.lElbow.rotation.set(-0.05 * up, 0, 0);
  // Draw arm: upper arm raised out to the side, elbow high, the forearm folded back so the hand
  // comes to the cheek as the string is drawn.
  j.rShoulder.rotation.set(-0.35 * up, 0.35 * up, 1.45 * up);
  j.rElbow.rotation.set(-(1.9 + 1.0 * draw) * up, 0, 0);
  b.bow.rotation.x = up < 0.05 ? -Math.PI / 2 : 0;
  b.arrow.visible = up > 0.9 && draw > 0.05;
}

function archer(outfit: Outfit, stave: number, grip: number, quiverAt: 'back' | 'hip', quiverColor: number) {
  return (team: number): UnitLookModel => {
    const m = dressed({ ...outfit, shirt: outfit.shirt === 0 ? team : outfit.shirt });
    const b = bow(m, stave, grip);
    quiver(m, quiverColor, team, quiverAt === 'hip');
    return { human: m, pose: (time) => archerPose(m, b, time) };
  };
}

export const ARCHER_VARIANTS: readonly UnitLookVariant[] = [
  {
    id: 'hide-bowman',
    name: 'Hide Bowman',
    description:
      'Dressed like your Hide Warband: a tunic in your colour under a hide apron, wrapped shins, a hood. A tall yew bow nearly his height, a leather quiver of white-fletched arrows on his back.',
    round: 1,
    build: archer(
      {
        build: 'normal',
        skin: SKIN_TAN,
        hair: 0x2e2018,
        hairStyle: 'long',
        shirt: 0,
        sleeves: 'rolled',
        apron: HIDE,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        legWraps: LINEN,
        bracers: LEATHER_DARK,
      },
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
      'A forest archer: a deep hood and short cape in your colour over a moss-green tunic, the quiver at his hip for a quick draw, a pale ash bow with a dark grip.',
    round: 1,
    build: (team) =>
      archer(
        {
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
        },
        0xd2b47a,
        LEATHER_DARK,
        'hip',
        LEATHER_DARK,
      )(team),
  },
  {
    id: 'quilted-yeoman',
    name: 'Quilted Yeoman',
    description:
      'A townsman archer: a quilted jacket in your colour, a felt cap, a broad leather belt with a pouch, the quiver of white-fletched arrows across his back. Room for later armour (mail, a kettle hat).',
    round: 1,
    build: archer(
      {
        build: 'broad',
        skin: SKIN,
        hair: 0x4a3020,
        hairStyle: 'short',
        beard: 0x4a3020,
        shirt: 0,
        sleeves: 'long',
        quilted: true,
        trousers: 0x4a4a52,
        boots: BOOT,
        belt: LEATHER,
        pouch: LEATHER_DARK,
        hat: { kind: 'leatherCap', color: LEATHER },
      },
      YEW,
      0x3a2a1a,
      'back',
      0x8a5a30,
    ),
  },
];

// ---------------------------------------------------------------- banner bearer

/**
 * A standard on a tall pole in the right hand (from the ground to about 3.2 m), the cloth hanging
 * from its crossbar or head; it sways and its cloth ripples in `pose`.
 */
function standard(m: HumanModel, build: (g: Group, cloth: Group) => void): { pole: Group; cloth: Group } {
  const pole = new Group();
  part(new CylinderGeometry(0.022, 0.026, 2.9, 6), WOOD_DARK, 0, 0.55, 0, pole);
  const cloth = new Group();
  cloth.position.set(0, 1.85, 0);
  pole.add(cloth);
  build(pole, cloth);
  m.rHand.add(pole);
  return { pole, cloth };
}

function bearerPose(m: HumanModel, s: { pole: Group; cloth: Group }, time: number): void {
  // Holding it high in both hands, now and then lifting it.
  const lift = Math.max(0, Math.sin(time * 0.9)) * 0.15;
  m.joints.rShoulder.rotation.set(-0.55 - lift, 0, 0.05);
  m.joints.rElbow.rotation.set(-1.0 + lift, 0, 0);
  m.joints.lShoulder.rotation.set(-0.7, 0, -0.25);
  m.joints.lElbow.rotation.set(-1.3, 0, 0);
  // The pole kept upright whatever the arm does.
  s.pole.rotation.x = 0.55 + 1.0 - lift * 0.2;
  s.cloth.rotation.y = Math.sin(time * 1.6) * 0.25;
  s.cloth.rotation.z = Math.sin(time * 2.3) * 0.04;
}

function bearer(outfit: (team: number) => Outfit, flag: (g: Group, cloth: Group, team: number) => void) {
  return (team: number): UnitLookModel => {
    const m = dressed(outfit(team));
    const s = standard(m, (g, cloth) => flag(g, cloth, team));
    return { human: m, pose: (time) => bearerPose(m, s, time) };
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

export const BANNER_BEARER_VARIANTS: readonly UnitLookVariant[] = [
  {
    id: 'swallowtail',
    name: 'Swallowtail Standard',
    description:
      'A long swallow-tailed standard in your colour with a pale stripe and a gilt finial, hung from a crossbar high over the fight: seen from across the field. The bearer in a nasal helm and fur collar.',
    round: 1,
    build: bearer(bearerOutfit, (g, cloth, team) => {
      part(new BoxGeometry(0.62, 0.04, 0.04), WOOD_DARK, 0.28, 1.95, 0, g);
      part(new SphereGeometry(0.05, 8, 6), GOLD, 0, 2.03, 0, g);
      part(new CylinderGeometry(0, 0.04, 0.16, 6), GOLD, 0, 2.15, 0, g);
      part(new BoxGeometry(0.6, 0.62, 0.012), team, 0.29, -0.31, 0, cloth);
      part(new BoxGeometry(0.6, 0.1, 0.014), CLOTH_LIGHT, 0.29, -0.3, 0, cloth);
      // The two tails hang on from the cloth's foot, a notch between them.
      for (const x of [0.13, 0.45])
        part(new BoxGeometry(0.26, 0.36, 0.012), team, x, -0.78, 0, cloth, {
          rotation: [0, 0, x < 0.3 ? 0.08 : -0.08],
        });
    }),
  },
  {
    id: 'square-banner',
    name: 'Square Banner',
    description:
      'A square banner in your colour with a gold border and a white cross, on a pole with an iron spear point: a captain’s banner. The bearer in a long tunic and helm.',
    round: 1,
    build: bearer(bearerOutfit, (g, cloth, team) => {
      part(new CylinderGeometry(0, 0.035, 0.24, 6), STEEL, 0, 2.12, 0, g);
      part(new BoxGeometry(0.66, 0.03, 0.03), WOOD_DARK, 0.3, 1.95, 0, g);
      part(new BoxGeometry(0.62, 0.66, 0.012), team, 0.31, -0.34, 0, cloth);
      part(new BoxGeometry(0.66, 0.05, 0.015), GOLD, 0.31, -0.67, 0, cloth);
      part(new BoxGeometry(0.66, 0.05, 0.015), GOLD, 0.31, -0.01, 0, cloth);
      part(new BoxGeometry(0.1, 0.56, 0.016), CLOTH_LIGHT, 0.31, -0.34, 0, cloth);
      part(new BoxGeometry(0.52, 0.1, 0.016), CLOTH_LIGHT, 0.31, -0.34, 0, cloth);
    }),
  },
  {
    id: 'horn-totem',
    name: 'Horned Totem',
    description:
      'A war totem for the Wood Age: a pair of horns and a ring of feathers on the pole’s head, long streamers in your colour and pale hide hanging from it. Rough and readable from far off.',
    round: 1,
    build: bearer(
      (team) => ({ ...bearerOutfit(team), hat: { kind: 'furCap', color: 0x6a5038 }, apron: HIDE }),
      (g, cloth, team) => {
        for (const s of [-1, 1])
          part(new CylinderGeometry(0.01, 0.035, 0.36, 5), 0xe8dcc0, s * 0.14, 2.08, 0, g, {
            rotation: [0, 0, -s * 0.9],
          });
        part(new TorusGeometry(0.09, 0.03, 5, 10), 0x7a5a3a, 0, 1.95, 0, g, {
          rotation: [Math.PI / 2, 0, 0],
        });
        for (let i = 0; i < 5; i++)
          part(
            new BoxGeometry(0.02, 0.18, 0.05),
            FLETCH,
            Math.cos(i * 1.26) * 0.1,
            1.85,
            Math.sin(i * 1.26) * 0.1,
            g,
            {
              rotation: [0.3, i * 1.26, 0],
            },
          );
        [team, HIDE, team, CLOTH_LIGHT].forEach((c, i) =>
          part(new BoxGeometry(0.07, 0.9 - i * 0.1, 0.01), c, -0.12 + i * 0.08, -0.45 + i * 0.05, 0, cloth),
        );
      },
    ),
  },
];

// ---------------------------------------------------------------- bagpiper

/**
 * The pipes on the chest: the bag under the left arm (it swells and eases as he plays), three drones
 * over the left shoulder, the blowpipe to the mouth and the chanter held in front.
 */
function pipes(m: HumanModel, bagColor: number, trim: number, drones: number): Group {
  const g = new Group();
  const bag = new Group();
  bag.position.set(-0.17, -0.02, 0.12);
  part(new SphereGeometry(0.14, 10, 8), bagColor, 0, 0, 0, bag, { scale: [0.8, 1, 1.2] });
  for (let i = 0; i < 3; i++)
    part(new TorusGeometry(0.115 - i * 0.02, 0.008, 3, 12), trim, 0, -0.06 + i * 0.06, 0, bag, {
      rotation: [Math.PI / 2, 0, 0],
    });
  g.add(bag);
  for (let i = 0; i < drones; i++) {
    const len = 0.5 - i * 0.08;
    part(
      new CylinderGeometry(0.013, 0.016, len, 6),
      WOOD_DARK,
      -0.2 + i * 0.05,
      0.12 + len / 2,
      0.02 - i * 0.04,
      g,
      {
        rotation: [-0.25, 0, 0.35 - i * 0.12],
      },
    );
    part(
      new CylinderGeometry(0.024, 0.018, 0.06, 6),
      0xe8dcc0,
      -0.2 + i * 0.05 - len * 0.17,
      0.12 + len,
      0.02 - i * 0.04 - len * 0.12,
      g,
      {
        rotation: [-0.25, 0, 0.35 - i * 0.12],
      },
    );
  }
  // Blowpipe up to the mouth, chanter down in front.
  part(new CylinderGeometry(0.008, 0.008, 0.26, 5), WOOD_DARK, -0.06, 0.2, 0.17, g, {
    rotation: [0.4, 0, 0.5],
  });
  part(new CylinderGeometry(0.014, 0.02, 0.34, 6), WOOD_DARK, -0.03, -0.18, 0.22, g, {
    rotation: [0.2, 0, 0],
  });
  // Ribbons in the team colour from the drones.
  part(new BoxGeometry(0.03, 0.3, 0.008), trim, -0.24, 0.3, -0.04, g, { rotation: [0, 0, 0.1] });
  m.joints.chest.add(g);
  g.userData['bag'] = bag;
  return g;
}

function piperPose(m: HumanModel, p: Group, time: number): void {
  const bag = p.userData['bag'] as Object3D | undefined;
  const breath = (time * 0.7) % 1;
  // Breathe in, then squeeze the bag with the arm as it eases out.
  const s = breath < 0.3 ? 1 + breath * 0.4 : 1.12 - (breath - 0.3) * 0.17;
  bag?.scale.setScalar(s);
  const fingers = Math.sin(time * 9) * 0.06;
  // Both hands on the chanter in front, one above the other; the left arm squeezes the bag.
  m.joints.lShoulder.rotation.set(-0.45, 0, 0.2 + (s - 1) * 0.5);
  m.joints.lElbow.rotation.set(-1.35 + fingers, 0, 0);
  m.joints.rShoulder.rotation.set(-0.3, 0, -0.32);
  m.joints.rElbow.rotation.set(-1.25 - fingers, 0, 0);
  m.joints.neck.rotation.x = -0.1 + Math.sin(time * 2.2) * 0.04;
  // A slow march, a sway from side to side.
  m.joints.torso.rotation.z = Math.sin(time * 2.2) * 0.04;
}

function piper(
  outfit: (team: number) => Outfit,
  bag: (team: number) => number,
  trim: number,
  drones: number,
) {
  return (team: number): UnitLookModel => {
    const m = dressed(outfit(team));
    const p = pipes(m, bag(team), trim === 0 ? team : trim, drones);
    return { human: m, pose: (time) => piperPose(m, p, time) };
  };
}

export const BAGPIPER_VARIANTS: readonly UnitLookVariant[] = [
  {
    id: 'war-piper',
    name: 'War Piper',
    description:
      'A bag in your colour bound with gold, three tall drones over his shoulder with ribbons, a long tunic and a fur collar. The bag swells and eases as he plays.',
    round: 1,
    build: piper(
      (team) => ({
        build: 'broad',
        skin: SKIN,
        hair: 0x8a5a2a,
        hairStyle: 'long',
        beard: 0x8a5a2a,
        shirt: LINEN,
        sleeves: 'long',
        tunicSkirt: team,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        furCollar: 0x6a5038,
      }),
      (team) => team,
      GOLD,
      3,
    ),
  },
  {
    id: 'hide-bladder',
    name: 'Bladder Pipes',
    description:
      'Wood Age pipes: an animal-skin bag with a single drone, the piper in a hide apron and a knitted cap in your colour, matching your warband.',
    round: 1,
    build: piper(
      (team) => ({
        build: 'normal',
        skin: SKIN_TAN,
        hair: 0x2e2018,
        hairStyle: 'short',
        shirt: team,
        sleeves: 'rolled',
        apron: HIDE,
        trousers: 0x3e3a34,
        boots: BOOT,
        belt: LEATHER,
        legWraps: LINEN,
        hat: { kind: 'knitCap', color: team },
      }),
      () => HIDE,
      0,
      1,
    ),
  },
  {
    id: 'herald-piper',
    name: 'Herald Piper',
    description:
      'A herald’s piper: a quilted coat in your colour, a felt cap with a feather, a striped bag (your colour and cream) and two drones with long ribbons.',
    round: 1,
    build: piper(
      (team) => ({
        build: 'slim',
        skin: SKIN,
        hair: 0x4a3020,
        hairStyle: 'short',
        shirt: team,
        sleeves: 'long',
        quilted: true,
        trousers: CLOTH_LIGHT,
        boots: BOOT,
        belt: LEATHER_DARK,
        hat: { kind: 'leatherCap', color: 0x3a2a1a },
      }),
      () => CLOTH_LIGHT,
      0,
      2,
    ),
  },
];

// ---------------------------------------------------------------- shield carriers

type ShieldShape = 'bigRound' | 'heater' | 'oval' | 'tall';

/** A big shield on the left forearm, its face out to the side (as the game's shields are held). */
function bigShield(m: HumanModel, shape: ShieldShape, team: number): Group {
  const g = new Group();
  const y = -m.proportions.forearm * 0.55;
  g.position.set(-0.08, y, 0.03);
  const face = new Group();
  face.rotation.set(0, 0, Math.PI / 2);
  g.add(face);
  if (shape === 'bigRound') {
    part(new CylinderGeometry(0.3, 0.3, 0.03, 18), team, 0, 0, 0, face);
    part(new TorusGeometry(0.295, 0.016, 4, 22), IRON, 0, 0.012, 0, face, { rotation: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++)
      part(new BoxGeometry(0.58, 0.004, 0.04), WOOD, 0, 0.017, 0, face, {
        rotation: [0, (i * Math.PI) / 4, 0],
      });
    part(new SphereGeometry(0.06, 10, 6), IRON, 0, 0.02, 0, face, { scale: [1, 0.5, 1] });
  } else if (shape === 'oval') {
    part(new CylinderGeometry(0.24, 0.24, 0.03, 16), HIDE, 0, 0, 0, face, { scale: [1, 1, 1.55] });
    part(new BoxGeometry(0.06, 0.006, 0.66), team, 0, 0.017, 0, face);
    part(new BoxGeometry(0.4, 0.006, 0.05), team, 0, 0.017, 0, face);
    part(new SphereGeometry(0.05, 8, 6), WOOD_DARK, 0, 0.02, 0, face, { scale: [1, 0.5, 1] });
  } else if (shape === 'heater') {
    part(new BoxGeometry(0.48, 0.03, 0.34), team, 0, 0, 0.1, face);
    part(new CylinderGeometry(0.24, 0.0, 0.03, 3), team, 0, 0, -0.17, face, {
      rotation: [0, Math.PI / 2, 0],
      scale: [1, 1, 1.6],
    });
    part(new BoxGeometry(0.5, 0.006, 0.04), GOLD, 0, 0.017, 0.24, face);
    part(new BoxGeometry(0.05, 0.006, 0.5), CLOTH_LIGHT, 0, 0.017, 0.0, face);
  } else {
    // A tall board shield, nearly hip to shoulder, planks under a team field and an iron rim.
    part(new BoxGeometry(0.44, 0.035, 0.86), WOOD, 0, 0, 0, face);
    part(new BoxGeometry(0.38, 0.006, 0.8), team, 0, 0.02, 0, face);
    part(new BoxGeometry(0.46, 0.01, 0.03), IRON, 0, 0.022, 0.42, face);
    part(new BoxGeometry(0.46, 0.01, 0.03), IRON, 0, 0.022, -0.42, face);
    part(new BoxGeometry(0.06, 0.008, 0.8), CLOTH_LIGHT, 0, 0.025, 0, face);
  }
  m.joints.lElbow.add(g);
  return g;
}

function shieldPose(m: HumanModel, kind: ShieldKind, time: number): void {
  // On guard: shield raised before him; a thrust (spear) or a blow (club) over its rim.
  const t = time % 2.4;
  const hit = t > 1.6 && t < 2.1 ? Math.sin(((t - 1.6) / 0.5) * Math.PI) : 0;
  // The forearm across the body behind the shield, so its face is to the front.
  m.joints.lShoulder.rotation.set(-0.45, 1.5, 0);
  m.joints.lElbow.rotation.set(-1.5, 0, 0);
  m.joints.chest.rotation.y = 0.2 - hit * 0.25;
  if (kind === 'spearman') {
    m.joints.rShoulder.rotation.set(-0.9 - hit * 0.5, 0, -0.1);
    m.joints.rElbow.rotation.set(-0.7 + hit * 0.6, 0, 0);
  } else {
    m.joints.rShoulder.rotation.set(-2.4 + hit * 1.6, 0, -0.2);
    m.joints.rElbow.rotation.set(-0.9 + hit * 0.5, 0, 0);
  }
}

function shieldMan(shape: ShieldShape, outfit: (team: number, kind: ShieldKind) => Outfit) {
  return (team: number, kind: ShieldKind): UnitLookModel => {
    const m = dressed(outfit(team, kind), kind === 'spearman' ? 'spear' : 'club');
    bigShield(m, shape, team);
    return { human: m, pose: (time) => shieldPose(m, kind, time) };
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
      'A broad round board shield (60 cm) painted in your colour with wooden ribs and an iron rim and boss: the shield wall shield. Plain warband clothes, so it tells shield men from plain ones at a glance.',
    round: 1,
    build: shieldMan('bigRound', warbandOutfit),
  },
  {
    id: 'hide-oval',
    name: 'Hide Oval',
    description:
      'A tall oval of stretched hide over a wooden frame, a cross band in your colour, a wooden boss: light, Wood Age, the cheapest to make.',
    round: 1,
    build: shieldMan('oval', warbandOutfit),
  },
  {
    id: 'heater',
    name: 'Heater Shield',
    description:
      'A pointed heater shield in your colour with a gold top band and a pale stripe, the knightly shape to come: tidy in a line, easy to read from above.',
    round: 1,
    build: shieldMan('heater', (team, kind) => {
      // Quilted instead of the hide apron.
      const outfit: Outfit = {
        ...warbandOutfit(team, kind),
        quilted: true,
        hat: { kind: 'nasalHelm', color: STEEL },
      };
      delete outfit.apron;
      return outfit;
    }),
  },
  {
    id: 'board-shield',
    name: 'Tall Board Shield',
    description:
      'A tall plank shield from hip to shoulder with iron bands, a field in your colour and a pale stripe: the most cover, made for holding a line against arrows.',
    round: 1,
    build: shieldMan('tall', warbandOutfit),
  },
];
