/**
 * Ground ring shown under selected (green, gently pulsing) or hovered
 * (yellow, faint) objects: a crisp inner ring plus a soft outer glow.
 */
import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { PALETTE } from '../palette';

export type RingState = 'selected' | 'hover' | 'none';

const ringMaterial = (color: number, opacity: number): MeshBasicMaterial =>
  new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

const SELECTED_CORE = ringMaterial(PALETTE.selection, 0.95);
const SELECTED_GLOW = ringMaterial(PALETTE.selection, 0.22);
const HOVER_CORE = ringMaterial(PALETTE.hover, 0.75);
const HOVER_GLOW = ringMaterial(PALETTE.hover, 0.12);

const geometryCache = new Map<number, { core: RingGeometry; glow: RingGeometry }>();

function ringGeometries(radius: number): { core: RingGeometry; glow: RingGeometry } {
  let g = geometryCache.get(radius);
  if (!g) {
    const width = Math.max(0.06, radius * 0.11);
    g = {
      core: new RingGeometry(radius - width, radius, 40).rotateX(-Math.PI / 2),
      glow: new RingGeometry(radius, radius + width * 2.2, 40).rotateX(-Math.PI / 2),
    };
    geometryCache.set(radius, g);
  }
  return g;
}

export class SelectionRing {
  readonly root = new Group();
  private readonly core: Mesh;
  private readonly glow: Mesh;

  constructor(radius: number) {
    const g = ringGeometries(radius);
    this.core = new Mesh(g.core, SELECTED_CORE);
    this.glow = new Mesh(g.glow, SELECTED_GLOW);
    this.core.renderOrder = 1;
    this.glow.renderOrder = 1;
    this.root.position.y = 0.06;
    this.root.add(this.glow, this.core);
    this.root.visible = false;
  }

  update(state: RingState, time: number): void {
    this.root.visible = state !== 'none';
    if (state === 'none') return;
    const selected = state === 'selected';
    this.core.material = selected ? SELECTED_CORE : HOVER_CORE;
    this.glow.material = selected ? SELECTED_GLOW : HOVER_GLOW;
    this.root.scale.setScalar(selected ? 1 + Math.sin(time * 4) * 0.03 : 1);
  }
}

export function ringState(selected: boolean, hovered: boolean): RingState {
  return selected ? 'selected' : hovered ? 'hover' : 'none';
}
