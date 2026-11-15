/**
 * Ground ring under selected or hovered objects: a crisp core ring plus a
 * soft outer glow. Selected rings use the owner's team color (or gold for
 * resources) and pulse gently; hover rings are a faint white for anything.
 */
import { Color, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';

export type RingState = 'selected' | 'hover' | 'none';

/** Ring color for selected resources (trees, stone). */
export const RESOURCE_RING_COLOR = 0xffd36b;
const HOVER_COLOR = 0xffffff;

const materialCache = new Map<string, MeshBasicMaterial>();

function ringMaterial(color: number, opacity: number): MeshBasicMaterial {
  const key = `${color}|${opacity}`;
  let m = materialCache.get(key);
  if (!m) {
    m = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    materialCache.set(key, m);
  }
  return m;
}

/** Team colors are often dark; lift them so the ring reads on grass and dirt. */
function ringTint(color: number): number {
  return new Color(color).lerp(new Color(0xffffff), 0.3).getHex();
}

const geometryCache = new Map<number, { core: RingGeometry; glow: RingGeometry }>();

function ringGeometries(radius: number): { core: RingGeometry; glow: RingGeometry } {
  let g = geometryCache.get(radius);
  if (!g) {
    // Scales with size but capped, so building rings stay a crisp line.
    const width = Math.min(0.22, Math.max(0.06, radius * 0.11));
    g = {
      core: new RingGeometry(radius - width, radius, 40).rotateX(-Math.PI / 2),
      glow: new RingGeometry(radius, radius + width * 2.4, 40).rotateX(-Math.PI / 2),
    };
    geometryCache.set(radius, g);
  }
  return g;
}

export class SelectionRing {
  readonly root = new Group();
  private readonly core: Mesh;
  private readonly glow: Mesh;
  private readonly selectedCore: MeshBasicMaterial;
  private readonly selectedGlow: MeshBasicMaterial;
  private readonly hoverCore = ringMaterial(HOVER_COLOR, 0.55);
  private readonly hoverGlow = ringMaterial(HOVER_COLOR, 0.1);

  /** @param selectedColor team color for owned pieces, RESOURCE_RING_COLOR for resources */
  constructor(radius: number, selectedColor: number) {
    const tint = ringTint(selectedColor);
    this.selectedCore = ringMaterial(tint, 0.95);
    this.selectedGlow = ringMaterial(tint, 0.3);
    const g = ringGeometries(radius);
    this.core = new Mesh(g.core, this.selectedCore);
    this.glow = new Mesh(g.glow, this.selectedGlow);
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
    this.core.material = selected ? this.selectedCore : this.hoverCore;
    this.glow.material = selected ? this.selectedGlow : this.hoverGlow;
    this.root.scale.setScalar(selected ? 1 + Math.sin(time * 4) * 0.035 : 1);
  }
}

export function ringState(selected: boolean, hovered: boolean): RingState {
  return selected ? 'selected' : hovered ? 'hover' : 'none';
}
