/**
 * Ctrl-highlight rings on the ground (see ui/highlights.ts for what gets
 * one). A small pool of meshes sharing one unit ring, scaled per marker;
 * colors say what kind of thing it is. Labels are drawn by the HUD.
 */
import { Group, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three';
import { terrainHeight, type TerrainSpec } from '../sim/terrain';
import type { Vec2 } from '../sim/core/vec2';

/** A ring to draw: what kind (for its color), where, how big. */
export interface RingMark {
  kind: string;
  pos: Vec2;
  radius: number;
}

/** Unit-radius ring; scaled to each marker's radius. */
const RING = new RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2);

const COLORS: Record<string, number> = {
  idle: 0xffc94a,
  blueprint: 0x7fc3ff,
  building: 0xe8d29a,
  full: 0xff6b5a,
  paused: 0xff9d4a,
  wood: 0x7ddc5a,
  stone: 0xd9d4c8,
  gold: 0xffd34a,
};

export class HighlightOverlay {
  private readonly root = new Group();
  private readonly rings: Mesh[] = [];
  private readonly materials = new Map<string, MeshBasicMaterial>();

  constructor(
    scene: Scene,
    private readonly terrain: TerrainSpec,
  ) {
    this.root.visible = false;
    this.root.renderOrder = 6;
    scene.add(this.root);
  }

  /** Shows `marks` (or hides everything when null). `pulse` is 0–1 for a gentle breathing. */
  update(marks: readonly RingMark[] | null, pulse: number): void {
    this.root.visible = marks !== null;
    if (!marks) return;
    while (this.rings.length < marks.length) {
      const ring = new Mesh(RING, this.material('idle'));
      ring.raycast = () => undefined;
      ring.renderOrder = 6;
      this.root.add(ring);
      this.rings.push(ring);
    }
    for (const m of this.materials.values()) m.opacity = 0.55 + 0.35 * pulse;
    this.rings.forEach((ring, i) => {
      const mark = marks[i];
      ring.visible = mark !== undefined;
      if (!mark) return;
      ring.material = this.material(mark.kind);
      ring.position.set(mark.pos.x, terrainHeight(this.terrain, mark.pos.x, mark.pos.z) + 0.08, mark.pos.z);
      ring.scale.setScalar(mark.radius);
    });
  }

  private material(kind: string): MeshBasicMaterial {
    let m = this.materials.get(kind);
    if (!m) {
      m = new MeshBasicMaterial({ color: COLORS[kind] ?? 0xffffff, transparent: true, depthWrite: false });
      this.materials.set(kind, m);
    }
    return m;
  }
}
