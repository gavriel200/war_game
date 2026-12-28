/**
 * Stance marks: how a soldier's stance shows at a glance (user, 2026-12-28: "a small mark at their
 * feet when selected… by default nothing, only if they are standing still and they have one of
 * the stances on"). Hold Ground is the default and shows nothing; Defensive shows a shield,
 * Aggressive a sword. Shown by UnitView under selected, idle soldiers.
 */
import {
  CircleGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  RingGeometry,
  Shape,
  ShapeGeometry,
} from 'three';
import { flatMaterial } from '../models/modelKit';
import type { VariantMeta } from './types';

/** The stances that carry a mark (the default one shows nothing). */
export type MarkedStance = 'aggressive' | 'defensive';

export interface StanceMarkVariant extends VariantMeta {
  /** The mark for `stance`, centred on the soldier's feet (not turned with them). */
  build(stance: MarkedStance, teamColor: number): Object3D;
}

const RED = 0xd9573b;
const BLUE = 0x4f86d4;
const tint = (stance: MarkedStance): number => (stance === 'aggressive' ? RED : BLUE);

/** A heater shield outline, about 0.5 m tall, point down (shape y = up on screen once laid flat). */
function shieldShape(scale = 1): Shape {
  const s = new Shape();
  const k = scale;
  s.moveTo(-0.2 * k, 0.24 * k);
  s.lineTo(0.2 * k, 0.24 * k);
  s.quadraticCurveTo(0.21 * k, -0.06 * k, 0, -0.27 * k);
  s.quadraticCurveTo(-0.21 * k, -0.06 * k, -0.2 * k, 0.24 * k);
  return s;
}

/** A sword, point up, crossguard and pommel. */
function swordShape(scale = 1): Shape {
  const k = scale;
  const s = new Shape();
  s.moveTo(-0.035 * k, -0.06 * k);
  s.lineTo(-0.035 * k, 0.26 * k);
  s.lineTo(0, 0.33 * k);
  s.lineTo(0.035 * k, 0.26 * k);
  s.lineTo(0.035 * k, -0.06 * k);
  s.lineTo(0.14 * k, -0.06 * k);
  s.lineTo(0.14 * k, -0.11 * k);
  s.lineTo(0.025 * k, -0.11 * k);
  s.lineTo(0.025 * k, -0.24 * k);
  s.lineTo(0.05 * k, -0.27 * k);
  s.lineTo(-0.05 * k, -0.27 * k);
  s.lineTo(-0.025 * k, -0.24 * k);
  s.lineTo(-0.025 * k, -0.11 * k);
  s.lineTo(-0.14 * k, -0.11 * k);
  s.lineTo(-0.14 * k, -0.06 * k);
  s.closePath();
  return s;
}

const symbolShape = (stance: MarkedStance, scale = 1): Shape =>
  stance === 'aggressive' ? swordShape(scale) : shieldShape(scale);

const flatCache = new Map<string, MeshBasicMaterial>();
/** Unlit, see-through ground paint (shared). */
function paint(color: number, opacity = 1): MeshBasicMaterial {
  const key = `${color}|${opacity}`;
  let m = flatCache.get(key);
  if (!m) {
    m = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide });
    flatCache.set(key, m);
  }
  return m;
}

const clothCache = new Map<number, MeshStandardMaterial>();
/** Two-sided cloth (a pennant seen from behind still shows). */
function clothMaterial(color: number): MeshStandardMaterial {
  let m = clothCache.get(color);
  if (!m) {
    m = new MeshStandardMaterial({ color, roughness: 0.8, side: DoubleSide });
    clothCache.set(color, m);
  }
  return m;
}

/** Lays a flat shape on the ground (its up = away from the camera), just above the grass. */
function laid(mesh: Mesh, x: number, z: number, y = 0.03): Mesh {
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.renderOrder = 2;
  return mesh;
}

/** Where a mark sits: in front of the feet and a little right, so the body never hides it. */
const SPOT = { x: 0.48, z: 0.62 };

export const STANCE_MARK_VARIANTS: readonly StanceMarkVariant[] = [
  {
    id: 'ring-tint',
    name: 'Ring Tint',
    description:
      'Made for groups (your note: "a group of soldiers near each other"): no extra object at all, the selection ring itself turns blue for Defensive and red for Aggressive, a little bolder. A tight group stays clean; Hold Ground keeps the usual ring.',
    round: 2,
    build(stance) {
      const g = new Group();
      g.add(laid(new Mesh(new RingGeometry(0.42, 0.6, 40), paint(tint(stance), 0.95)), 0, 0, 0.035));
      return g;
    },
  },
  {
    id: 'painted-sign',
    name: 'Painted Sign',
    description:
      'A round dark token on the ground by the feet with the sign painted on it: a blue shield for Defensive, a red sword for Aggressive. Flat, so it never hides anyone.',
    round: 1,
    build(stance) {
      const g = new Group();
      g.add(laid(new Mesh(new CircleGeometry(0.27, 28), paint(0x1d1a16, 0.72)), SPOT.x, SPOT.z, 0.025));
      g.add(laid(new Mesh(new RingGeometry(0.25, 0.28, 28), paint(tint(stance))), SPOT.x, SPOT.z, 0.03));
      g.add(
        laid(
          new Mesh(new ShapeGeometry(symbolShape(stance, 0.72)), paint(tint(stance))),
          SPOT.x,
          SPOT.z,
          0.035,
        ),
      );
      return g;
    },
  },
  {
    id: 'planted-token',
    name: 'Planted Token',
    description:
      'A tiny real shield leant on the ground, or a sword stuck point-down in the earth, beside the soldier: a 3D object in the world, like a kit left at their feet.',
    round: 1,
    build(stance) {
      const g = new Group();
      const metal = flatMaterial(stance === 'aggressive' ? 0xc9ced4 : tint(stance), 0.5);
      const geo = new ExtrudeGeometry(symbolShape(stance, stance === 'aggressive' ? 1.7 : 0.9), {
        depth: stance === 'aggressive' ? 0.05 : 0.035,
        bevelEnabled: false,
      });
      const mesh = new Mesh(geo, metal);
      mesh.castShadow = true;
      if (stance === 'aggressive') {
        // Point down in the ground, leaning a little.
        mesh.rotation.set(0, 0.6, Math.PI + 0.18);
        mesh.position.set(SPOT.x, 0.38, SPOT.z);
        const hilt = new Mesh(new CircleGeometry(0.07, 10), paint(RED));
        hilt.position.set(SPOT.x + 0.08, 0.82, SPOT.z + 0.03);
        g.add(hilt);
      } else {
        // Leant back against nothing, face to the camera.
        mesh.rotation.set(-0.55, 0.3, 0);
        mesh.position.set(SPOT.x, 0.2, SPOT.z);
        const boss = new Mesh(new CircleGeometry(0.05, 12), flatMaterial(0xe8c46a, 0.4));
        boss.position.set(0, 0, 0.04);
        mesh.add(boss);
      }
      g.add(mesh);
      return g;
    },
  },
  {
    id: 'pennant',
    name: 'Little Pennant',
    description:
      'A knee-high stick with a pennant planted by the feet: a square blue banner for Defensive, a red swallow-tailed one for Aggressive. Reads by colour and shape even when far.',
    round: 1,
    build(stance) {
      const g = new Group();
      const stick = new Mesh(
        new ExtrudeGeometry(new Shape().absarc(0, 0, 0.018, 0, Math.PI * 2, false), {
          depth: 0.62,
          bevelEnabled: false,
        }),
        flatMaterial(0x6b4a2f),
      );
      stick.rotation.x = -Math.PI / 2;
      stick.position.set(SPOT.x, 0, SPOT.z);
      stick.castShadow = true;
      g.add(stick);
      const cloth = new Shape();
      if (stance === 'aggressive') {
        cloth.moveTo(0, 0);
        cloth.lineTo(0.34, -0.02);
        cloth.lineTo(0.22, -0.1);
        cloth.lineTo(0.34, -0.2);
        cloth.lineTo(0, -0.2);
      } else {
        cloth.moveTo(0, 0);
        cloth.lineTo(0.3, 0);
        cloth.lineTo(0.3, -0.22);
        cloth.lineTo(0, -0.22);
      }
      cloth.closePath();
      const flag = new Mesh(new ShapeGeometry(cloth), clothMaterial(tint(stance)));
      flag.position.set(SPOT.x + 0.018, 0.62, SPOT.z);
      flag.rotation.y = -0.5;
      flag.castShadow = true;
      g.add(flag);
      return g;
    },
  },
  {
    id: 'ring-edge',
    name: 'Ring Edge',
    description:
      'Drawn into the selection ring itself: Defensive adds a thick wall-like arc on the near side, Aggressive puts sharp red teeth all round pointing out. No extra object, just the ring changing.',
    round: 1,
    build(stance) {
      const g = new Group();
      if (stance === 'defensive') {
        g.add(
          laid(
            new Mesh(new RingGeometry(0.6, 0.78, 32, 1, Math.PI * 1.15, Math.PI * 0.7), paint(BLUE, 0.9)),
            0,
            0,
            0.03,
          ),
        );
      } else {
        const tooth = new Shape();
        tooth.moveTo(-0.07, 0);
        tooth.lineTo(0.07, 0);
        tooth.lineTo(0, 0.17);
        tooth.closePath();
        const geo = new ShapeGeometry(tooth);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const m = laid(new Mesh(geo, paint(RED, 0.95)), Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.03);
          m.rotation.z = -a + Math.PI;
          g.add(m);
        }
      }
      return g;
    },
  },
];
