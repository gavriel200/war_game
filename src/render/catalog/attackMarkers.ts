/**
 * The mark left on the ground where soldiers are sent to attack an area (Z or the Attack button;
 * user, 2026-12-28: "show examples in the lab"). Drawn by render/effects.ts for a few seconds;
 * the lab plays the whole order as a short moment (soldiers march there and fight what they meet).
 */
import {
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  RingGeometry,
  Shape,
  ShapeGeometry,
} from 'three';
import { flatMaterial } from '../models/modelKit';
import type { VariantMeta } from './types';

export interface AttackMarkerModel {
  readonly root: Object3D;
  /** 0 → 1 over the marker's life (it appears, settles, fades at the end). */
  setAge(t: number): void;
}

export interface AttackMarkerVariant extends VariantMeta {
  build(teamColor: number): AttackMarkerModel;
}

const RED = 0xd8452f;

function glowPaint(color: number): MeshBasicMaterial {
  return new MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: DoubleSide });
}

/** Fades every basic material under `root` to `opacity`. */
function fade(materials: readonly MeshBasicMaterial[], opacity: number): void {
  for (const m of materials) m.opacity = opacity;
}

const life = (t: number): number => (t < 0.1 ? t / 0.1 : t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1);

export const ATTACK_MARKER_VARIANTS: readonly AttackMarkerVariant[] = [
  {
    id: 'red-ping',
    name: 'Red Ping',
    description:
      'Like the ring of a move order (what the game shows now), but red: it spreads out once from the spot clicked and is gone.',
    round: 1,
    build() {
      const mat = glowPaint(RED);
      const ring = new Mesh(new RingGeometry(0.75, 1, 40).rotateX(-Math.PI / 2), mat);
      ring.position.y = 0.05;
      const root = new Group();
      root.add(ring);
      return {
        root,
        setAge(t) {
          const s = 0.4 + Math.min(1, t * 3) * 1.4;
          ring.scale.set(s, 1, s);
          fade([mat], Math.max(0, 1 - t * 1.6));
        },
      };
    },
  },
  {
    id: 'crossed-swords',
    name: 'Crossed Swords',
    description:
      'Two red swords crossed flat on the ground with a dashed red circle round them, staying a few seconds: "fight here", clearly not a plain move.',
    round: 1,
    build() {
      const mat = glowPaint(RED);
      const root = new Group();
      const blade = new Shape();
      blade.moveTo(-0.07, -1);
      blade.lineTo(0.07, -1);
      blade.lineTo(0.07, 0.75);
      blade.lineTo(0, 0.95);
      blade.lineTo(-0.07, 0.75);
      blade.closePath();
      const bladeGeo = new ShapeGeometry(blade);
      for (const a of [0.75, -0.75]) {
        const sword = new Group();
        const b = new Mesh(bladeGeo, mat);
        const guard = new Mesh(new ShapeGeometry(rect(-0.28, -0.72, 0.28, -0.62)), mat);
        sword.add(b, guard);
        sword.rotation.set(-Math.PI / 2, 0, a);
        sword.position.y = 0.06;
        root.add(sword);
      }
      // The click: a bright ring bursting out once.
      const burstMat = glowPaint(0xff7a5c);
      const burst = new Mesh(new RingGeometry(1.1, 1.3, 40).rotateX(-Math.PI / 2), burstMat);
      burst.position.y = 0.07;
      root.add(burst);
      for (let i = 0; i < 12; i++) {
        const dash = new Mesh(
          new RingGeometry(1.25, 1.4, 4, 1, (i / 12) * Math.PI * 2, (Math.PI * 2) / 24).rotateX(-Math.PI / 2),
          mat,
        );
        dash.position.y = 0.05;
        root.add(dash);
      }
      return {
        root,
        setAge(t) {
          // User, 2026-12-28: "make it faster… right away this animation like clicked": it snaps
          // in within a tenth of a second, overshooting a little, with a click ring bursting out.
          const k = Math.min(1, t / 0.03);
          root.scale.setScalar(t < 0.03 ? 0.5 + k * 0.75 : t < 0.07 ? 1.25 - ((t - 0.03) / 0.04) * 0.25 : 1);
          root.rotation.y = t * 1.2;
          fade([mat], life(t) * 0.95);
          const b = Math.min(1, t / 0.12);
          burst.visible = b < 1;
          burst.scale.set(0.6 + b * 1.6, 1, 0.6 + b * 1.6);
          burstMat.opacity = (1 - b) * 0.9;
        },
      };
    },
  },
  {
    id: 'war-banner',
    name: 'War Banner',
    description:
      'A small red war banner drops in and plants itself where you clicked, with a ring at its foot; it stays until the soldiers arrive. A real object in the world.',
    round: 1,
    build(teamColor) {
      const root = new Group();
      const pole = new Mesh(new CylinderGeometry(0.04, 0.05, 2.2, 6), flatMaterial(0x5b3d26));
      pole.position.y = 1.1;
      pole.castShadow = true;
      const cloth = new Mesh(
        new ShapeGeometry(
          (() => {
            const s = new Shape();
            s.moveTo(0, 0);
            s.lineTo(0.9, 0);
            s.lineTo(0.9, -0.75);
            s.lineTo(0.45, -0.55);
            s.lineTo(0, -0.75);
            s.closePath();
            return s;
          })(),
        ),
        new MeshBasicMaterial({ color: RED, side: DoubleSide }),
      );
      cloth.position.set(0.04, 2.15, 0);
      const trim = new Mesh(new CylinderGeometry(0.03, 0.03, 0.95, 5), flatMaterial(teamColor));
      trim.rotation.z = Math.PI / 2;
      trim.position.set(0.48, 2.17, 0);
      const ringMat = glowPaint(RED);
      const ring = new Mesh(new RingGeometry(0.55, 0.7, 32).rotateX(-Math.PI / 2), ringMat);
      ring.position.y = 0.05;
      const flag = new Group();
      flag.add(pole, cloth, trim);
      root.add(flag, ring);
      return {
        root,
        setAge(t) {
          // Drops from above and lands in the first tenth, then the cloth flutters.
          flag.position.y = t < 0.1 ? (1 - t / 0.1) * 2.5 : 0;
          cloth.rotation.y = Math.sin(t * 40) * 0.25;
          const show = life(t);
          flag.visible = show > 0.02;
          flag.scale.setScalar(Math.max(0.01, t > 0.8 ? show : 1));
          fade([ringMat], show * 0.85);
        },
      };
    },
  },
  {
    id: 'arrow-drop',
    name: 'Falling Arrow',
    description:
      'A big red arrow points down at the spot and bobs above it, over a pulsing red ring; like the arrows that show where an attack is.',
    round: 1,
    build() {
      const mat = glowPaint(RED);
      const root = new Group();
      const head = new Mesh(new ConeGeometry(0.35, 0.6, 4), mat);
      head.rotation.x = Math.PI;
      const shaft = new Mesh(new CylinderGeometry(0.12, 0.12, 0.7, 6), mat);
      shaft.position.y = 0.6;
      const arrow = new Group();
      arrow.add(head, shaft);
      const ring = new Mesh(new RingGeometry(0.6, 0.78, 32).rotateX(-Math.PI / 2), mat);
      ring.position.y = 0.05;
      root.add(arrow, ring);
      return {
        root,
        setAge(t) {
          arrow.position.y = 0.9 + Math.abs(Math.sin(t * 22)) * 0.45;
          arrow.rotation.y = t * 6;
          const p = 1 + Math.sin(t * 30) * 0.08;
          ring.scale.set(p, 1, p);
          fade([mat], life(t) * 0.9);
        },
      };
    },
  },
];

function rect(x0: number, y0: number, x1: number, y1: number): Shape {
  const s = new Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.closePath();
  return s;
}
