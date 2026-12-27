/**
 * Trade signs (user, 2026-12-25: "find an element that will be easily seen to identify the
 * building"; the ranch: "have a horse shoe for icon for it and a small one at the entrance gate").
 *
 * Every work yard carries one tall sign at its gate: a post with an arm and a hanging board that
 * shows the trade's emblem in bold relief on both faces, high enough to read over fences and
 * roofs from the play camera. Next to its own big landmark (the range's targets, the ranch's hay
 * crane, the tower's signal fire), the sign is the shared language that tells buildings apart.
 */
import { CylinderGeometry, TorusGeometry } from 'three';
import type { Kit } from './levelKit';
import { GOLD, IRON, PLASTER, TIMBER, TIMBER_DARK } from './levelKit';

export type Emblem =
  | 'horseshoe'
  | 'target'
  | 'book'
  | 'swords'
  | 'hammer'
  | 'pick'
  | 'axe'
  | 'sapling'
  | 'sack'
  | 'javelins'
  | 'bricks'
  | 'barrel'
  | 'tower'
  | 'handshake'
  /** The War Tent: a curved war horn on a cord in your colour. */
  | 'horn';

const BOARD = 0xe8d9b0;
const RED = 0xa8402e;
const LEAF = 0x5f8f3a;

/** The emblem drawn in the board's plane (x across, y up) around (0, 0), about 0.7 m across, at depth z. */
export function emblem(k: Kit, kind: Emblem, z: number, team: number, scale: number): void {
  const t = 0.07;
  void scale;
  switch (kind) {
    case 'horseshoe': {
      k.add(
        new TorusGeometry(0.26, 0.07, 6, 14, Math.PI * 1.25),
        IRON,
        [0, 0.02, z],
        [0, 0, -Math.PI * 0.125],
      );
      for (const s of [-1, 1]) k.box(0.05, 0.05, t, 0x9a9a9a, s * 0.2, 0.1, z + 0.01 * s);
      return;
    }
    case 'target':
      k.add(new CylinderGeometry(0.33, 0.33, t, 16), PLASTER, [0, 0, z], [Math.PI / 2, 0, 0]);
      k.add(new CylinderGeometry(0.24, 0.24, t + 0.01, 16), RED, [0, 0, z], [Math.PI / 2, 0, 0]);
      k.add(new CylinderGeometry(0.15, 0.15, t + 0.02, 14), PLASTER, [0, 0, z], [Math.PI / 2, 0, 0]);
      k.add(new CylinderGeometry(0.07, 0.07, t + 0.03, 10), RED, [0, 0, z], [Math.PI / 2, 0, 0]);
      return;
    case 'book':
      for (const s of [-1, 1]) {
        k.box(0.3, 0.42, t, PLASTER, s * 0.16, 0, z, [0, 0, s * 0.12]);
        for (let i = 0; i < 4; i++)
          k.box(0.2, 0.025, t + 0.01, 0x6a5a48, s * 0.17, 0.12 - i * 0.08, z, [0, 0, s * 0.12]);
      }
      k.box(0.05, 0.44, t + 0.02, RED, 0, -0.02, z);
      return;
    case 'swords':
      for (const s of [-1, 1]) {
        k.box(0.08, 0.64, t, 0x55565e, 0, 0.04, z, [0, 0, s * 0.62]);
        k.box(0.22, 0.05, t + 0.01, GOLD, s * 0.17, -0.2, z + 0.01, [0, 0, s * 0.62]);
      }
      return;
    case 'hammer':
      k.box(0.07, 0.55, t, TIMBER, 0, -0.06, z);
      k.box(0.36, 0.16, t + 0.01, IRON, 0, 0.22, z);
      return;
    case 'pick':
      k.box(0.07, 0.58, t, TIMBER, 0, -0.06, z);
      k.add(new TorusGeometry(0.28, 0.045, 5, 12, Math.PI * 0.8), IRON, [0, 0.0, z], [0, 0, Math.PI * 0.1]);
      return;
    case 'axe':
      k.box(0.07, 0.6, t, TIMBER, -0.05, -0.04, z, [0, 0, 0.25]);
      k.box(0.22, 0.24, t + 0.01, IRON, 0.08, 0.18, z, [0, 0, 0.25]);
      return;
    case 'sapling':
      k.box(0.06, 0.26, t, TIMBER, 0, -0.18, z);
      k.add(new CylinderGeometry(0.0, 0.26, 0.42, 7), LEAF, [0, 0.12, z]);
      k.box(0.34, 0.06, t, 0x6b4a2f, 0, -0.32, z);
      return;
    case 'sack':
      k.add(new CylinderGeometry(0.2, 0.26, 0.4, 9), 0xc9b48a, [0, -0.06, z]);
      k.add(new CylinderGeometry(0.05, 0.12, 0.12, 7), 0xb39b6a, [0, 0.2, z]);
      k.box(0.18, 0.04, t + 0.2, 0x8a6a48, 0, 0.15, z);
      return;
    case 'javelins':
      for (const s of [-1, 0, 1]) {
        k.box(0.04, 0.64, t, TIMBER, s * 0.12, 0, z, [0, 0, s * 0.35]);
        k.box(0.08, 0.12, t + 0.01, IRON, s * 0.12 - s * 0.11, 0.3, z, [0, 0, s * 0.35]);
      }
      return;
    case 'bricks':
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3 - (r % 2); c++)
          k.box(0.2, 0.11, t, 0xb0603a, -0.22 + c * 0.22 + (r % 2) * 0.11, -0.14 + r * 0.14, z);
      return;
    case 'barrel':
      k.add(new CylinderGeometry(0.2, 0.2, 0.46, 10), 0x8a5e36, [0, 0, z], [0, 0, 0]);
      for (const y of [-0.15, 0.15]) k.add(new CylinderGeometry(0.215, 0.215, 0.04, 10), IRON, [0, y, z]);
      return;
    case 'tower':
      k.box(0.3, 0.5, t, 0x7d786f, 0, -0.06, z);
      for (const x of [-0.11, 0, 0.11]) k.box(0.07, 0.09, t, 0x7d786f, x, 0.24, z);
      k.box(0.1, 0.16, t + 0.01, 0x3a2d22, 0, -0.23, z);
      k.box(0.05, 0.12, t + 0.01, 0xffa83a, 0, 0.36, z);
      return;
    case 'horn': {
      // An ox horn curling up from its mouthpiece (left) to a wide bell (right, opening down),
      // gold bands round it and a cord in your colour slung beneath.
      const ivory = 0xe6d6a8;
      k.add(
        new TorusGeometry(0.23, 0.055, 6, 12, Math.PI * 0.85),
        ivory,
        [0, -0.06, z],
        [0, 0, Math.PI * 0.08],
      );
      k.add(new CylinderGeometry(0.06, 0.15, 0.2, 10), ivory, [0.2, -0.04, z], [0, 0, 0.35]);
      for (const a of [0.35, 0.65]) {
        const ang = Math.PI * (0.08 + 0.85 * a);
        k.box(0.05, 0.14, t + 0.02, GOLD, Math.cos(ang) * 0.23, -0.06 + Math.sin(ang) * 0.23, z, [0, 0, ang]);
      }
      k.add(new TorusGeometry(0.2, 0.025, 4, 10, Math.PI), team, [0, -0.1, z], [0, 0, Math.PI]);
      return;
    }
    case 'handshake':
      // Two sleeves rising from the lower corners to hands clasped in the middle.
      for (const sd of [-1, 1]) {
        k.box(0.34, 0.15, t, sd < 0 ? 0x8a5e36 : team, sd * 0.2, -0.12, z, [0, 0, -sd * 0.55]);
        k.box(0.06, 0.18, t + 0.01, PLASTER, sd * 0.07, -0.02, z + 0.005, [0, 0, -sd * 0.55]);
      }
      k.box(0.24, 0.16, t + 0.02, 0xe0b088, 0, 0.06, z);
      for (let i = 0; i < 3; i++) k.box(0.035, 0.12, t + 0.03, 0xc89870, -0.06 + i * 0.06, 0.1, z);
      return;
  }
}

export interface SignOptions {
  /** Where the post stands (building coordinates) and which way the board faces (yaw). */
  x: number;
  z: number;
  yaw?: number;
  /** Post height (m); the board hangs just under the top. */
  height?: number;
  /** Board size scale (1 = 0.9 m across). */
  size?: number;
  team: number;
}

/** A tall trade sign: post, arm and a hanging board with `kind` on both faces. */
export function tradeSign(k: Kit, kind: Emblem, o: SignOptions): void {
  const h = o.height ?? 3.4;
  const s = o.size ?? 1;
  const arm = 0.9 * s + 0.25;
  k.group(o.x, o.z, o.yaw ?? 0, (g) => {
    g.box(0.16, h, 0.16, TIMBER_DARK, 0, h / 2, 0);
    g.box(0.26, 0.14, 0.26, TIMBER_DARK, 0, 0.07, 0);
    g.box(arm, 0.1, 0.1, TIMBER_DARK, arm / 2, h - 0.12, 0);
    g.box(0.06, 0.5, 0.06, TIMBER_DARK, 0.2, h - 0.38, 0, [0, 0, -0.75]);
    const cx = arm - 0.45 * s - 0.05;
    const y = h - 0.3 - 0.45 * s;
    for (const dx of [-0.32, 0.32]) g.box(0.025, 0.2, 0.025, IRON, cx + dx * s, h - 0.22, 0);
    g.box(0.9 * s, 0.9 * s, 0.07, BOARD, cx, y, 0);
    g.box(0.98 * s, 0.08, 0.1, o.team, cx, y + 0.45 * s, 0);
    g.box(0.98 * s, 0.08, 0.1, o.team, cx, y - 0.45 * s, 0);
    for (const face of [0, Math.PI])
      g.group(cx, 0, face, (f) => f.raised(y, (e) => emblem(e, kind, 0.07, o.team, s)));
  });
}
