/**
 * Dresses a human rig from a declarative outfit: body build, skin, hair,
 * clothing layers and headwear. All parts attach to rig joints so they move
 * with the animation.
 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Group,
} from 'three';
import type { HumanModel } from './humanRig';
import { part } from './modelKit';

export type Build = 'slim' | 'normal' | 'broad';

export interface Outfit {
  build: Build;
  skin: number;
  hair: number;
  hairStyle: 'short' | 'long' | 'bald';
  beard?: number;
  /** Shirt or tunic: chest and sleeves. */
  shirt: number;
  sleeves: 'long' | 'rolled';
  trousers: number;
  boots: number;
  /**
   * Kilt hose: knee socks in this colour from below the bare knee down to low shoes (`boots` then
   * colours only the feet). For kilted pipers (lab note, 2026-12-31: legs showed bare to the hip).
   */
  kiltHose?: number;
  belt?: number;
  /** Tunic hem over the hips (thigh length). */
  tunicSkirt?: number;
  /** Long skirt down to the ankles. */
  dress?: number;
  apron?: number;
  vest?: number;
  /** Short shoulder cape. */
  capelet?: number;
  hood?: number;
  hat?: {
    kind: 'straw' | 'knitCap' | 'coif' | 'kerchief' | 'nasalHelm' | 'kettleHat' | 'furCap' | 'leatherCap';
    color: number;
  };
  /** Padded gambeson stitching on the torso. */
  quilted?: boolean;
  /** Laced leather guards on the forearms. */
  bracers?: number;
  /** Cloth bands wound round the shins. */
  legWraps?: number;
  /** A pouch on the belt, right hip. */
  pouch?: number;
  /** A fur collar over the shoulders. */
  furCollar?: number;
  /** A strap across the chest, right shoulder to left hip. */
  strap?: number;
  /** A round shield slung on the back: board color and boss/rim color. */
  backShield?: { face: number; rim: number };
  /** Spare javelins in a bundle on the back. */
  backJavelins?: number;
  /**
   * What the job carries on its back (user, "jobs distinct at a glance: tool, hat, pack"): a
   * woodcutter's frame of split logs, a miner's basket of stone, a builder's roll of tools, a
   * scout's bedroll and quiver; `color` the strap and frame.
   */
  pack?: { kind: 'logs' | 'stoneBasket' | 'toolRoll' | 'bedroll'; color: number };
}

/** A painted shield for the left forearm: a round board or a tall kite. */
export interface ShieldSpec {
  shape: 'round' | 'kite';
  face: number;
  rim: number;
  boss?: number;
}

const WIDTH: Record<Build, number> = { slim: 0.9, normal: 1, broad: 1.16 };
const GOLD = 0xd7b04a;

/** Elliptical (front-to-back flattened) cylinder section. */
function torsoPiece(
  parent: Group,
  color: number,
  y: number,
  top: number,
  bottom: number,
  height: number,
  depth = 0.66,
): void {
  part(new CylinderGeometry(top, bottom, height, 12), color, 0, y, 0, parent, { scale: [1, 1, depth] });
}

export function dressHuman(m: HumanModel, o: Outfit): void {
  const w = WIDTH[o.build];
  const p = m.proportions;
  const { hips, torso, chest, neck } = m.joints;
  // Heights below are measured from the waist; parts above the chest joint
  // ride on the chest so they bend with the upper spine.
  const cy = p.chest;

  // ---- pelvis & torso
  torsoPiece(hips, o.trousers, -0.03, 0.125 * w, 0.115 * w, 0.13);
  torsoPiece(torso, o.shirt, 0.1, 0.128 * w, 0.126 * w, 0.21);
  torsoPiece(chest, o.shirt, 0.3 - cy, 0.165 * w, 0.13 * w, 0.24, 0.62);
  // Shoulder caps tucked into the chest so they don't stick out (none under
  // a capelet, which already covers the shoulders).
  for (const side of o.capelet === undefined ? [-1, 1] : []) {
    part(
      new SphereGeometry(0.05 * w, 10, 8),
      o.shirt,
      side * (p.shoulderHalf - 0.008),
      p.torso - cy - 0.05,
      0.005,
      chest,
    );
  }
  if (o.quilted) {
    for (let i = 0; i < 6; i++) {
      const y = 0.03 + i * 0.065;
      const r = (i < 3 ? 0.13 : 0.14 + (i - 3) * 0.01) * w + 0.004;
      if (y < cy) torsoPiece(torso, darken(o.shirt, 0.72), y, r, r, 0.012);
      else torsoPiece(chest, darken(o.shirt, 0.72), y - cy, r, r, 0.012);
    }
  }
  if (o.vest !== undefined) {
    // Two overlapping pieces so no shirt shows through when the spine bends.
    torsoPiece(torso, o.vest, 0.145, 0.143 * w, 0.135 * w, 0.17, 0.64);
    torsoPiece(chest, o.vest, 0.29 - cy, 0.172 * w, 0.141 * w, 0.22, 0.64);
    // The lacing down the front, lying on the vest (user: "armor and clothes are clipping
    // through": a shirt-coloured strip stood proud of the vest like a loose plate).
    part(new BoxGeometry(0.018, 0.16, 0.008), darken(o.vest, 0.55), 0, 0.145, 0.143 * w * 0.64, torso);
    part(
      new BoxGeometry(0.018, 0.19, 0.008),
      darken(o.vest, 0.55),
      0,
      0.29 - cy,
      0.172 * w * 0.64 - 0.004,
      chest,
    );
  }
  if (o.belt !== undefined) {
    torsoPiece(torso, o.belt, 0.005, 0.132 * w, 0.132 * w, 0.045);
    part(new BoxGeometry(0.04, 0.035, 0.015), GOLD, 0, 0.005, 0.088 * w, torso);
  }
  if (o.tunicSkirt !== undefined) {
    // A short band on the hips and a flap on each thigh that swings with the leg
    // (user: "no clipping cloths"; one stiff skirt let the thighs poke through).
    torsoPiece(hips, o.tunicSkirt, -0.06, 0.13 * w, 0.15 * w, 0.12, 0.72);
    for (const hip of [m.joints.lHip, m.joints.rHip])
      part(new CylinderGeometry(0.082 * w, 0.098 * w, 0.17, 10), o.tunicSkirt, 0, -0.075, 0, hip, {
        scale: [1, 1, 0.92],
      });
  }
  if (o.dress !== undefined) {
    torsoPiece(hips, o.dress, -0.33, 0.13 * w, 0.27 * w, 0.66, 0.8);
  }
  if (o.apron !== undefined) {
    part(new BoxGeometry(0.22 * w, 0.24, 0.015), o.apron, 0, 0.1, 0.098 * w, torso);
    // The skirt of the apron in two halves, one on each thigh, so a stride doesn't cut through it.
    part(new BoxGeometry(0.24 * w, 0.06, 0.015), o.apron, 0, -0.04, 0.112 * w, hips);
    for (const [hip, side] of [
      [m.joints.lHip, -1],
      [m.joints.rHip, 1],
    ] as const)
      part(new BoxGeometry(0.125 * w, 0.27, 0.015), o.apron, -side * 0.025 * w, -0.11, 0.085 * w, hip, {
        rotation: [0.06, 0, 0],
      });
  }
  if (o.capelet !== undefined) {
    // The middle sits on the chest, narrow enough that a raised arm clears it; a drape over
    // each shoulder rides on the arm, so lifting it lifts the cloth (user: "clothes clip").
    part(new CylinderGeometry(0.11, 0.145 * w, 0.16, 12), o.capelet, 0, p.torso - cy - 0.05, 0, chest, {
      scale: [1, 1, 0.9],
    });
    for (const shoulder of [m.joints.lShoulder, m.joints.rShoulder])
      part(
        new SphereGeometry(0.068 * w, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
        o.capelet,
        0,
        -0.012,
        0,
        shoulder,
        {
          scale: [1.05, 1.25, 1.2],
        },
      );
  }

  if (o.strap !== undefined) {
    part(new BoxGeometry(0.035, 0.36, 0.012), o.strap, 0, 0.27 - cy, 0.104 * w, chest, {
      rotation: [0, 0, -0.7],
    });
    part(new BoxGeometry(0.035, 0.36, 0.012), o.strap, 0, 0.27 - cy, -0.1 * w, chest, {
      rotation: [0, 0, 0.7],
    });
  }
  if (o.furCollar !== undefined) {
    part(new TorusGeometry(0.1 * w, 0.04, 6, 12), o.furCollar, 0, p.torso - cy - 0.01, 0, chest, {
      rotation: [Math.PI / 2, 0, 0],
      scale: [1.15, 0.85, 1],
    });
  }
  if (o.pouch !== undefined) {
    part(new BoxGeometry(0.07, 0.08, 0.045), o.pouch, 0.11 * w, -0.03, 0.06 * w, torso);
    part(new BoxGeometry(0.075, 0.025, 0.05), darken(o.pouch, 0.75), 0.11 * w, 0.01, 0.06 * w, torso);
  }
  if (o.backShield) {
    part(new CylinderGeometry(0.2, 0.2, 0.025, 14), o.backShield.face, 0, 0.22 - cy, -0.13 * w, chest, {
      rotation: [Math.PI / 2, 0, 0],
    });
    part(new TorusGeometry(0.2, 0.012, 4, 16), o.backShield.rim, 0, 0.22 - cy, -0.14 * w, chest);
    part(new SphereGeometry(0.045, 12, 8), o.backShield.rim, 0, 0.22 - cy, -0.15 * w, chest, {
      scale: [1, 1, 0.6],
    });
  }
  if (o.backJavelins !== undefined) {
    for (const dx of [-0.04, 0, 0.04])
      part(new CylinderGeometry(0.008, 0.008, 0.95, 5), o.backJavelins, dx, 0.25 - cy, -0.12 * w, chest, {
        rotation: [0, 0, 0.35],
      });
    part(new CylinderGeometry(0.03, 0.03, 0.06, 6), 0x6a4428, 0, 0.2 - cy, -0.12 * w, chest, {
      rotation: [0, 0, 0.35],
    });
  }

  if (o.pack) {
    const z = -0.13 * w;
    const c = o.pack.color;
    // Shoulder straps over the chest, into the pack.
    for (const side of [-1, 1])
      part(new BoxGeometry(0.025, 0.3, 0.012), c, side * 0.07, 0.16 - cy, 0.1 * w, chest, {
        rotation: [0.15, 0, 0],
      });
    if (o.pack.kind === 'logs') {
      part(new BoxGeometry(0.03, 0.5, 0.03), c, -0.08, 0.2 - cy, z, chest);
      part(new BoxGeometry(0.03, 0.5, 0.03), c, 0.08, 0.2 - cy, z, chest);
      for (let i = 0; i < 3; i++)
        part(
          new CylinderGeometry(0.035, 0.035, 0.3, 7),
          [0x7a5232, 0x6b4a2f, 0x86593a][i] ?? 0x7a5232,
          0,
          0.08 + i * 0.07 - cy,
          z - 0.04,
          chest,
          {
            rotation: [0, 0, Math.PI / 2],
          },
        );
    } else if (o.pack.kind === 'stoneBasket') {
      part(new CylinderGeometry(0.1, 0.075, 0.22, 10), 0xa88a5a, 0, 0.16 - cy, z - 0.03, chest);
      for (const [dx, dy] of [
        [-0.03, 0.29],
        [0.04, 0.3],
        [0, 0.33],
      ] as const)
        part(new SphereGeometry(0.04, 6, 4), 0x8a8a90, dx, dy - cy, z - 0.03, chest);
    } else if (o.pack.kind === 'toolRoll') {
      part(new CylinderGeometry(0.06, 0.06, 0.3, 10), 0x6a4428, 0, 0.26 - cy, z - 0.02, chest, {
        rotation: [0, 0, Math.PI / 2],
      });
      part(new BoxGeometry(0.03, 0.34, 0.03), c, 0.1, 0.18 - cy, z - 0.05, chest, { rotation: [0, 0, 0.3] });
      part(new BoxGeometry(0.09, 0.05, 0.04), 0x3a3a3a, 0.15, 0.34 - cy, z - 0.05, chest, {
        rotation: [0, 0, 0.3],
      });
    } else {
      part(new CylinderGeometry(0.055, 0.055, 0.32, 10), c, 0, 0.3 - cy, z - 0.01, chest, {
        rotation: [0, 0, Math.PI / 2],
      });
      part(new CylinderGeometry(0.035, 0.03, 0.34, 8), 0x6a4428, -0.07, 0.16 - cy, z - 0.02, chest, {
        rotation: [0, 0, -0.3],
      });
    }
  }

  // ---- neck & head
  part(new CylinderGeometry(0.038, 0.045, 0.08, 12), o.skin, 0, 0.03, 0, neck);
  const head = 0.155;
  part(new SphereGeometry(0.1, 20, 14), o.skin, 0, head, 0, neck, { scale: [0.88, 1.05, 0.95] });
  // A jaw and chin under the skull, a brow over the eyes, a mouth line (user: "better head shape").
  part(new SphereGeometry(0.068, 14, 10), o.skin, 0, head - 0.052, 0.035, neck, { scale: [1, 0.8, 0.95] });
  part(new BoxGeometry(0.11, 0.018, 0.03), darken(o.skin, 0.9), 0, head + 0.038, 0.083, neck, {
    rotation: [0.25, 0, 0],
  });
  part(new BoxGeometry(0.035, 0.006, 0.01), darken(o.skin, 0.62), 0, head - 0.05, 0.096, neck);
  part(new ConeGeometry(0.017, 0.045, 4), darken(o.skin, 0.92), 0, head - 0.01, 0.1, neck, {
    rotation: [Math.PI / 2, 0, 0],
  });
  for (const side of [-1, 1]) {
    part(new SphereGeometry(0.012, 6, 4), 0x2a2220, side * 0.033, head + 0.018, 0.085, neck);
    part(new SphereGeometry(0.02, 6, 4), o.skin, side * 0.088, head, 0, neck, { scale: [0.5, 1, 0.8] });
  }
  // Under a helm or cap only the fringe at the back shows (the crown poked through the helms).
  const covered = o.hat !== undefined && o.hat.kind !== 'straw';
  if (o.hairStyle !== 'bald' && !covered) {
    part(
      new SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
      o.hair,
      0,
      head + 0.012,
      -0.008,
      neck,
      {
        scale: [0.9, 1.05, 0.98],
      },
    );
    part(
      new SphereGeometry(0.095, 10, 8, Math.PI * 1.15, Math.PI * 0.7, Math.PI * 0.3, Math.PI * 0.45),
      o.hair,
      0,
      head,
      -0.01,
      neck,
    );
  }
  if (o.hairStyle === 'long') {
    part(new BoxGeometry(0.16, 0.2, 0.05), o.hair, 0, head - 0.1, -0.08, neck);
  }
  if (o.beard !== undefined) {
    part(new SphereGeometry(0.07, 10, 8), o.beard, 0, head - 0.065, 0.045, neck, { scale: [1, 0.95, 0.75] });
    part(new BoxGeometry(0.07, 0.015, 0.02), o.beard, 0, head - 0.025, 0.098, neck);
  }
  if (o.hood !== undefined) {
    part(
      new SphereGeometry(0.122, 14, 10, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.72),
      o.hood,
      0,
      head + 0.01,
      -0.01,
      neck,
    );
    part(new ConeGeometry(0.06, 0.16, 6), o.hood, 0, head + 0.03, -0.14, neck, { rotation: [-1.9, 0, 0] });
  }
  if (o.hat) hat(neck, head, o.hat.kind, o.hat.color);

  // ---- arms
  const sleeve = o.shirt;
  const forearmColor = o.sleeves === 'long' ? o.shirt : o.skin;
  for (const [shoulder, elbow, hand] of [
    [m.joints.lShoulder, m.joints.lElbow, m.lHand],
    [m.joints.rShoulder, m.joints.rElbow, m.rHand],
  ] as const) {
    part(new CylinderGeometry(0.046 * w, 0.04 * w, p.upperArm, 12), sleeve, 0, -p.upperArm / 2, 0, shoulder);
    part(new CylinderGeometry(0.04 * w, 0.032 * w, p.forearm, 12), forearmColor, 0, -p.forearm / 2, 0, elbow);
    // The forearm's swell below the elbow.
    part(new SphereGeometry(0.041 * w, 12, 8), forearmColor, 0, -p.forearm * 0.28, 0.004, elbow, {
      scale: [1, 1.7, 1],
    });
    // Ball joints so a bent elbow or wrist stays closed (user: "more connected places").
    part(
      new SphereGeometry(0.044 * w, 12, 8),
      o.sleeves === 'rolled' ? sleeve : forearmColor,
      0,
      0,
      0,
      elbow,
    );
    part(new SphereGeometry(0.033 * w, 12, 8), forearmColor, 0, 0.005, 0, hand);
    if (o.sleeves === 'rolled') {
      part(new CylinderGeometry(0.046 * w, 0.046 * w, 0.04, 12), sleeve, 0, -0.01, 0, elbow);
    }
    // A hand: palm and fingers as one rounded block, a thumb toward the front.
    part(new BoxGeometry(0.05, 0.075, 0.032), o.skin, 0, -0.035, 0.004, hand);
    part(new SphereGeometry(0.026, 10, 8), o.skin, 0, -0.072, 0.004, hand, { scale: [1, 0.7, 0.65] });
    part(new BoxGeometry(0.016, 0.04, 0.018), o.skin, 0, -0.03, 0.026, hand, { rotation: [0.5, 0, 0] });
    if (o.bracers !== undefined) {
      part(
        new CylinderGeometry(0.043 * w, 0.037 * w, p.forearm * 0.5, 12),
        o.bracers,
        0,
        -p.forearm * 0.68,
        0,
        elbow,
      );
      for (const t of [0.55, 0.7, 0.85])
        part(
          new CylinderGeometry(0.045 * w, 0.045 * w, 0.008, 12),
          darken(o.bracers, 0.6),
          0,
          -p.forearm * t,
          0,
          elbow,
        );
    }
  }

  // ---- legs
  for (const [hip, knee, ankle] of [
    [m.joints.lHip, m.joints.lKnee, m.joints.lAnkle],
    [m.joints.rHip, m.joints.rKnee, m.joints.rAnkle],
  ] as const) {
    part(new CylinderGeometry(0.068 * w, 0.052 * w, p.thigh, 12), o.trousers, 0, -p.thigh / 2, 0, hip);
    part(new SphereGeometry(0.067 * w, 12, 8), o.trousers, 0, 0, 0, hip);
    part(new SphereGeometry(0.047 * w, 12, 8), o.boots, 0, 0, 0, ankle);
    const hose = o.kiltHose;
    part(new SphereGeometry(0.052 * w, 12, 8), hose === undefined ? o.trousers : o.skin, 0, 0, 0, knee);
    part(
      new CylinderGeometry(0.05 * w, 0.038 * w, p.shin * 0.5, 12),
      hose ?? o.trousers,
      0,
      -p.shin * 0.25,
      0,
      knee,
    );
    part(
      new CylinderGeometry(0.048 * w, 0.046 * w, p.shin * 0.55, 12),
      hose ?? o.boots,
      0,
      -p.shin * 0.73,
      0,
      knee,
    );
    // The calf's swell at the back of the leg.
    part(new SphereGeometry(0.045 * w, 12, 8), hose ?? o.trousers, 0, -p.shin * 0.3, -0.012, knee, {
      scale: [1, 1.6, 1],
    });
    // The hose's turned-down top just under the knee.
    if (hose !== undefined)
      part(new CylinderGeometry(0.056 * w, 0.054 * w, 0.045, 12), darken(hose, 0.88), 0, -0.06, -0.004, knee);
    part(new BoxGeometry(0.085 * w, 0.07, 0.17), o.boots, 0, -p.ankle / 2 + 0.003, 0.025, ankle);
    // A rounded toe cap.
    part(
      new SphereGeometry(0.044 * w, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      o.boots,
      0,
      -p.ankle / 2 - 0.03,
      0.105,
      ankle,
      {
        scale: [1, 0.9, 1.1],
      },
    );
    if (o.legWraps !== undefined)
      for (const [t, r] of [
        [0.32, 0.25],
        [0.42, -0.25],
        [0.52, 0.25],
      ] as const)
        // Wide enough to wrap the calf's swell (it poked through).
        part(new CylinderGeometry(0.06 * w, 0.06 * w, 0.018, 12), o.legWraps, 0, -p.shin * t, -0.004, knee, {
          rotation: [r, 0, 0],
        });
  }
}

function hat(neck: Group, head: number, kind: NonNullable<Outfit['hat']>['kind'], color: number): void {
  switch (kind) {
    case 'straw':
      part(new CylinderGeometry(0.2, 0.2, 0.014, 16), color, 0, head + 0.065, 0, neck);
      part(new CylinderGeometry(0.075, 0.098, 0.085, 12), color, 0, head + 0.11, 0, neck);
      part(new CylinderGeometry(0.1, 0.1, 0.018, 12), darken(color, 0.7), 0, head + 0.078, 0, neck);
      return;
    case 'knitCap':
      part(
        new SphereGeometry(0.108, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        color,
        0,
        head + 0.02,
        -0.005,
        neck,
        {
          scale: [0.92, 1.1, 1],
        },
      );
      part(new CylinderGeometry(0.1, 0.1, 0.035, 12), darken(color, 0.8), 0, head + 0.025, -0.005, neck);
      return;
    case 'coif':
      part(
        new SphereGeometry(0.118, 14, 10, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.82),
        color,
        0,
        head - 0.005,
        -0.01,
        neck,
      );
      return;
    case 'nasalHelm': {
      // A conical steel helm with a brow band and a nose guard: the spearman's outline.
      const steel = 0xa9b0b6;
      part(new ConeGeometry(0.118, 0.17, 10), steel, 0, head + 0.1, -0.005, neck);
      part(new CylinderGeometry(0.118, 0.118, 0.035, 12), color, 0, head + 0.02, -0.005, neck);
      part(new BoxGeometry(0.022, 0.075, 0.018), steel, 0, head - 0.012, 0.112, neck);
      part(new SphereGeometry(0.014, 6, 4), steel, 0, head + 0.19, -0.005, neck);
      return;
    }
    case 'kettleHat': {
      // A round steel cap with a wide brim.
      const steel = 0x9aa2a8;
      part(new SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), steel, 0, head + 0.03, 0, neck);
      part(new CylinderGeometry(0.19, 0.19, 0.016, 16), steel, 0, head + 0.035, 0, neck);
      part(new CylinderGeometry(0.112, 0.112, 0.02, 12), color, 0, head + 0.045, 0, neck);
      return;
    }
    case 'furCap': {
      // A thick fur band round a team-colored crown: the clubman's wild outline.
      part(new CylinderGeometry(0.125, 0.12, 0.07, 12), 0x5e4630, 0, head + 0.05, -0.005, neck);
      part(
        new SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        color,
        0,
        head + 0.075,
        -0.005,
        neck,
      );
      part(new ConeGeometry(0.03, 0.07, 5), color, 0, head + 0.17, -0.005, neck);
      return;
    }
    case 'leatherCap': {
      // A close leather cap with ear flaps and a team-colored crest stripe.
      part(
        new SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        0x7a5232,
        0,
        head + 0.01,
        -0.005,
        neck,
      );
      part(new BoxGeometry(0.03, 0.03, 0.2), color, 0, head + 0.1, -0.005, neck);
      for (const s of [-1, 1])
        part(new BoxGeometry(0.02, 0.07, 0.05), 0x6a4428, s * 0.104, head - 0.035, 0, neck);
      return;
    }
    case 'kerchief':
      part(
        new SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        color,
        0,
        head + 0.005,
        -0.012,
        neck,
      );
      part(new ConeGeometry(0.05, 0.1, 4), color, 0, head - 0.04, -0.1, neck, { rotation: [0.5, 0, 0] });
      return;
  }
}

/**
 * A shield on the left forearm, its face turned outward (-x), centered
 * mid-forearm (user's reference soldiers: the team color on a big shield).
 * Returned as a group so an upgrade can show or hide it.
 */
export function armShield(m: HumanModel, s: ShieldSpec): Group {
  const elbow = new Group();
  m.joints.lElbow.add(elbow);
  const y = -m.proportions.forearm * 0.55;
  const out = -0.075;
  if (s.shape === 'round') {
    part(new CylinderGeometry(0.21, 0.21, 0.03, 16), s.face, out, y, 0.02, elbow, {
      rotation: [0, 0, Math.PI / 2],
    });
    part(new TorusGeometry(0.205, 0.014, 4, 18), s.rim, out - 0.012, y, 0.02, elbow, {
      rotation: [0, Math.PI / 2, 0],
    });
    part(new SphereGeometry(0.05, 12, 8), s.boss ?? s.rim, out - 0.02, y, 0.02, elbow, {
      scale: [0.6, 1, 1],
    });
    return elbow;
  }
  // A kite: one extruded outline (rounded top, pointed foot), a slightly larger
  // rim outline just behind it, a cross band and a boss on the face.
  const face = kiteGeometry(1);
  const rim = kiteGeometry(1.1);
  part(face, s.face, out - 0.012, y, 0.02, elbow);
  part(rim, s.rim, out + 0.006, y, 0.02, elbow);
  part(new BoxGeometry(0.012, 0.035, 0.5), s.rim, out - 0.03, y, 0.0, elbow);
  part(new BoxGeometry(0.012, 0.26, 0.035), s.rim, out - 0.03, y, 0.08, elbow);
  if (s.boss !== undefined) part(new SphereGeometry(0.04, 12, 8), s.boss, out - 0.04, y, 0.08, elbow);
  return elbow;
}

/** A kite shield's board, its face toward -x, `k` times the base size, 0.025 m thick. */
function kiteGeometry(k: number): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(-0.15 * k, 0.12 * k);
  shape.quadraticCurveTo(0, 0.25 * k, 0.15 * k, 0.12 * k);
  shape.lineTo(0.13 * k, -0.05 * k);
  shape.lineTo(0, -0.38 * k);
  shape.lineTo(-0.13 * k, -0.05 * k);
  shape.closePath();
  const geo = new ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false, curveSegments: 6 });
  // Extruded along +z; turned so it is thick along x (the face looks out to -x).
  geo.rotateY(-Math.PI / 2);
  // Strapped across the forearm: its long side runs across the arm, point toward the hand's back.
  geo.rotateX(Math.PI / 2);
  return geo;
}

function darken(color: number, k: number): number {
  const r = Math.round(((color >> 16) & 255) * k);
  const g = Math.round(((color >> 8) & 255) * k);
  const b = Math.round((color & 255) * k);
  return (r << 16) | (g << 8) | b;
}
