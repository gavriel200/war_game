/**
 * Picks which units carry out an order when the player didn't say exactly
 * who: builders for a new building, a worker to send for retraining. Pure
 * functions over the World (read-only), so they're easy to test.
 */
import { BUILDING_DEFS, UNIT_DEFS } from '../sim/config';
import { distanceSq, type Vec2 } from '../sim/core/vec2';
import type { Building, EntityId, PlayerId, Unit } from '../sim/types';
import type { World } from '../sim/world';

/** Busy units are only taken when no idle one is around. */
function byIdleThenDistance(units: Unit[], to: Vec2): Unit[] {
  return units.sort((a, b) => {
    const idle = Number(b.task.kind === 'idle') - Number(a.task.kind === 'idle');
    return idle !== 0 ? idle : distanceSq(a.pos, to) - distanceSq(b.pos, to);
  });
}

/** Specialists first: builders before workers for construction. */
function buildersFirst(units: Unit[], to: Vec2): Unit[] {
  const sorted = byIdleThenDistance(units, to);
  return [...sorted.filter((u) => u.kind === 'builder'), ...sorted.filter((u) => u.kind !== 'builder')];
}

/**
 * Builders for a new site: the selected units that can build; with none of
 * those selected, the nearest idle builder (else the nearest busy one, but
 * never one that is retraining).
 */
export function chooseBuilders(
  world: World,
  playerId: PlayerId,
  selected: readonly EntityId[],
  site: Vec2,
  /** Only consider these units when picking (default: all). */
  among?: readonly EntityId[],
): EntityId[] {
  const chosen = selected.filter((id) => {
    const u = world.units.get(id);
    return u !== undefined && u.owner === playerId && UNIT_DEFS[u.kind].builds;
  });
  if (chosen.length > 0) return chosen;
  const allowed = among ? new Set(among) : null;
  const candidates = [...world.units.values()].filter(
    (u) =>
      u.owner === playerId &&
      UNIT_DEFS[u.kind].builds &&
      u.task.kind !== 'train' &&
      (allowed === null || allowed.has(u.id)),
  );
  const best = buildersFirst(candidates, site)[0];
  return best ? [best.id] : [];
}

/**
 * A worker to study at `hall` (research needs one inside): an idle one if
 * there is one, else the nearest busy one (not one already inside somewhere).
 */
export function chooseScholar(world: World, playerId: PlayerId, hall: Building): EntityId | null {
  const candidates = [...world.units.values()].filter(
    (u) =>
      u.owner === playerId && UNIT_DEFS[u.kind].studies && u.task.kind !== 'train' && u.task.kind !== 'study',
  );
  return byIdleThenDistance(candidates, hall.pos)[0]?.id ?? null;
}

/** Units on their way to or studying at `hall`. */
export function scholarsAt(world: World, hall: Building): Unit[] {
  return [...world.units.values()].filter((u) => u.task.kind === 'study' && u.task.buildingId === hall.id);
}

/**
 * A unit to send to `building` for retraining: an idle one of the right kind
 * if there is one, else the nearest busy one; null if nobody can go.
 */
export function chooseTrainee(world: World, playerId: PlayerId, building: Building): EntityId | null {
  const from = new Set(BUILDING_DEFS[building.kind].retrains.map((r) => r.from));
  const candidates = [...world.units.values()].filter(
    (u) => u.owner === playerId && from.has(u.kind) && u.task.kind !== 'train',
  );
  return byIdleThenDistance(candidates, building.pos)[0]?.id ?? null;
}
