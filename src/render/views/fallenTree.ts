/**
 * What lies on the ground after a tree has fallen, per FallenTreeStyle
 * mode (except 'whole', where the tree model itself stays). Built in the
 * fall's frame: the stump at the origin, the tree lying along +z.
 */
import { CylinderGeometry, DodecahedronGeometry, Group } from 'three';
import type { FallenMode } from '../catalog/fallenTrees';
import { part } from '../models/modelKit';
import { buildGoodsPile, showItems } from './goodsPile';

const BARK = 0x6b4a2f;
const BARK_DARK = 0x4f3622;
const CUT = 0xdcbc8a;
const BRUSH = [0x3f5a2e, 0x4c6a34, 0x56472c] as const;

const LOG = new CylinderGeometry(1, 1, 1, 8);
const BRANCH = new CylinderGeometry(0.03, 0.05, 1, 5);
const LEAVES = new DodecahedronGeometry(1, 0);

export interface Fallen {
  readonly root: Group;
  /** 0–1: share of the tree's wood still lying here. */
  update(fraction: number): void;
}

/**
 * @param length the trunk's lying length (m)
 * @param radius the trunk's radius (m)
 */
export function buildFallen(mode: Exclude<FallenMode, 'whole'>, length: number, radius: number): Fallen {
  switch (mode) {
    case 'trimmed':
      return trimmed(length, radius);
    case 'sections':
      return sections(length, radius);
    case 'stacked':
      return stacked();
  }
}

/** A bare log (shortening from its top end) and a heap of cut branches past it. */
function trimmed(length: number, radius: number): Fallen {
  const root = new Group();
  const log = new Group();
  root.add(log);
  part(LOG, BARK, 0, 0, 0.5, log, { rotation: [Math.PI / 2, 0, 0] });
  part(LOG, CUT, 0, 0, 1, log, { rotation: [Math.PI / 2, 0, 0], scale: [0.92, 0.02, 0.92] });
  log.position.set(0, radius, 0.25);
  log.scale.set(radius, radius, length);
  // Brush: branches and leafy clumps heaped beyond the crown end.
  const brush = new Group();
  brush.position.set(0.2, 0, 0.25 + length + 0.35);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    part(LEAVES, BRUSH[i % 3] ?? BRUSH[0], Math.cos(a) * 0.35, 0.18, Math.sin(a) * 0.3, brush, {
      scale: [0.32, 0.2, 0.28],
    });
    part(BRANCH, BARK_DARK, Math.sin(a) * 0.3, 0.12, Math.cos(a) * 0.25, brush, {
      rotation: [Math.PI / 2 - 0.2, a, 0.3],
      scale: [1, 0.9, 1],
    });
  }
  root.add(brush);
  return {
    root,
    update(f) {
      // The log is cut from its top end; the brush stays until the end.
      log.scale.z = length * Math.max(0.15, f);
    },
  };
}

/** The trunk sawn into rounds in a row; the far ones go first. */
function sections(length: number, radius: number): Fallen {
  const root = new Group();
  const count = 5;
  const step = length / count;
  const rounds: Group[] = [];
  for (let i = 0; i < count; i++) {
    const g = new Group();
    const r = radius * (1 - i * 0.08);
    // Nearly in line, as the trunk lay; each round nudged a little as it was sawn off.
    g.position.set(i % 2 ? 0.05 : -0.04, r, 0.3 + step * (i + 0.5) + i * 0.06);
    g.rotation.y = i % 2 ? 0.1 : -0.07;
    part(LOG, i % 2 ? BARK : BARK_DARK, 0, 0, 0, g, {
      rotation: [Math.PI / 2, 0, 0],
      scale: [r, step * 0.86, r],
    });
    for (const side of [-1, 1])
      part(LOG, CUT, 0, 0, (side * step * 0.86) / 2, g, {
        rotation: [Math.PI / 2, 0, 0],
        scale: [r * 0.92, 0.01, r * 0.92],
      });
    root.add(g);
    rounds.push(g);
  }
  return {
    root,
    update(f) {
      const shown = Math.ceil(f * count);
      rounds.forEach((g, i) => (g.visible = i < shown));
    },
  };
}

/** Cut and stacked by the stump. */
function stacked(): Fallen {
  const pile = buildGoodsPile('wood', 10);
  pile.root.position.set(0.9, 0, 0.6);
  pile.root.rotation.y = 0.4;
  pile.root.scale.setScalar(1.15);
  return {
    root: pile.root,
    update(f) {
      showItems(pile, Math.max(1, Math.ceil(f * pile.items.length)));
    },
  };
}
