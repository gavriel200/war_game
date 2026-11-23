import { SEPARATION_STRENGTH, UNIT_DEFS } from '../config';
import { isWalkable } from '../nav/navGrid';
import { clampToPlayableArea } from '../terrain';
import type { Unit } from '../types';
import { isInside, type World } from '../world';

/**
 * Gently pushes overlapping units apart so groups don't stack on one spot.
 * A push that would move a unit into a blocked cell is skipped.
 *
 * O(n²) is fine for a handful of units. Replace with a spatial hash grid
 * once unit counts grow (see docs/ROADMAP.md).
 */
export function separationSystem(world: World): void {
  // Units inside a building (retraining) take up no room outside.
  const units = [...world.units.values()].filter((u) => !isInside(u));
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
      nudge(world, a, -nx * push, -nz * push);
      nudge(world, b, nx * push, nz * push);
    }
  }
  for (const unit of units) {
    const clamped = clampToPlayableArea(world.terrain, unit.pos);
    unit.pos.x = clamped.x;
    unit.pos.z = clamped.z;
  }
}

function nudge(world: World, unit: Unit, dx: number, dz: number): void {
  const x = unit.pos.x + dx;
  const z = unit.pos.z + dz;
  // Never shoved into someone else's gate (it is wall to them).
  if (!isWalkable(world.nav, x, z, unit.owner)) return;
  unit.pos.x = x;
  unit.pos.z = z;
}
