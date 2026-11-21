/**
 * The reach of ranged units drawn on the ground (hold Ctrl, or select
 * them): a loop round each thrower that stretches out where the ground
 * falls away (throwing downhill reaches further) and pulls in uphill. Each
 * direction solves reach = reachFrom(height drop at that reach) with a few
 * fixed-point steps; the same rule the sim uses (systems/combat.ts).
 */
import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineLoop, type Scene } from 'three';
import { UNIT_DEFS } from '../sim/config';
import { reachFrom } from '../sim/systems/combat';
import { terrainHeight } from '../sim/terrain';
import type { Unit } from '../sim/types';
import type { World } from '../sim/world';

const SEGMENTS = 48;
const LIFT = 0.12;

export class ReachRings {
  private readonly pool: LineLoop[] = [];
  private readonly material = new LineBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.85 });

  constructor(private readonly scene: Scene) {}

  /** Draws a ring for each of `units` that throws (others are skipped); hides the rest. */
  update(world: World, units: readonly Unit[]): void {
    let used = 0;
    for (const unit of units) {
      if (!UNIT_DEFS[unit.kind].ranged) continue;
      const ring = this.ring(used++);
      this.shape(world, unit, ring);
      ring.visible = true;
    }
    for (let i = used; i < this.pool.length; i++) {
      const ring = this.pool[i];
      if (ring) ring.visible = false;
    }
  }

  hide(): void {
    for (const ring of this.pool) ring.visible = false;
  }

  private ring(i: number): LineLoop {
    let ring = this.pool[i];
    if (!ring) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array(SEGMENTS * 3), 3));
      ring = new LineLoop(geo, this.material);
      ring.renderOrder = 3;
      ring.frustumCulled = false;
      this.scene.add(ring);
      this.pool.push(ring);
    }
    return ring;
  }

  private shape(world: World, unit: Unit, ring: LineLoop): void {
    const pos = ring.geometry.getAttribute('position') as BufferAttribute;
    const h0 = terrainHeight(world.terrain, unit.pos.x, unit.pos.z);
    const body = UNIT_DEFS[unit.kind].radius;
    for (let i = 0; i < SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      let r = reachFrom(world, unit, 0) + body;
      for (let k = 0; k < 4; k++) {
        const h = terrainHeight(world.terrain, unit.pos.x + cx * r, unit.pos.z + cz * r);
        r = reachFrom(world, unit, h0 - h) + body;
      }
      const x = unit.pos.x + cx * r;
      const z = unit.pos.z + cz * r;
      pos.setXYZ(i, x, terrainHeight(world.terrain, x, z) + LIFT, z);
    }
    pos.needsUpdate = true;
  }
}
