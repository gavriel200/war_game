import { SEPARATION_STRENGTH, UNIT_DEFS } from '../config';
import { clampToPlayableArea } from '../terrain';
import type { Unit } from '../types';
import type { World } from '../world';

/**
 * Gently pushes overlapping units apart so groups don't stack on one spot.
 *
 * O(n²) is fine for a handful of units. Replace with a spatial hash grid
 * once unit counts grow (see docs/ROADMAP.md).
 */
export function separationSystem(world: World): void {
  const units = [...world.units.values()];
  for (let i = 0; i < units.length; i++) {
    const a = units[i] as Unit;
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j] as Unit;
      const minDist = UNIT_DEFS[a.kind].radius + UNIT_DEFS[b.kind].radius;
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDist * minDist) continue;

      const dist = Math.sqrt(distSq);
      // Exactly coincident: push along a fixed axis, ordered by id for determinism.
      const nx = dist > 1e-6 ? dx / dist : 1;
      const nz = dist > 1e-6 ? dz / dist : 0;
      const push = ((minDist - dist) * SEPARATION_STRENGTH) / 2;
      a.pos.x -= nx * push;
      a.pos.z -= nz * push;
      b.pos.x += nx * push;
      b.pos.z += nz * push;
    }
  }
  for (const unit of units) {
    const clamped = clampToPlayableArea(unit.pos);
    unit.pos.x = clamped.x;
    unit.pos.z = clamped.z;
  }
}
