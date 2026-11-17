/**
 * Taking a finished building down: the one way a building leaves the world
 * with its contents. Demolishing uses it now (a share of the cost comes
 * back); destruction in battle can use it later with share 0.
 *
 * Everything the building held comes out: its store, a share of what it
 * cost (build cost plus paid upgrades), and the cost of orders still under
 * way (training, research, an upgrade). It goes into the owner's other
 * stores where there's room; whatever doesn't fit lies on the ground as
 * piles where the building stood. Units inside come out.
 */
import { doorSpot, siteCost } from './buildings';
import { BUILDING_DEFS, RESOURCE_TYPES } from './config';
import { addCosts, scaleCost } from './cost';
import { copyVec2, type Vec2 } from './core/vec2';
import { storeInto } from './storage';
import { dropGoods } from './systems/looseGoods';
import { TECH_DEFS } from './tech';
import type { Building, Cost, PlayerId } from './types';
import { removeBuilding, resumeWork, type World } from './world';

/** What it took to build: its cost plus every upgrade paid so far. */
export function investedCost(building: Building): Cost {
  const levels = BUILDING_DEFS[building.kind].levels?.slice(0, building.level - 1) ?? [];
  return addCosts(siteCost(building), ...levels.map((l) => l.cost));
}

/** Orders paid for but not finished: the training queue, research and an upgrade under way. */
function pendingOrders(building: Building): Cost {
  const def = BUILDING_DEFS[building.kind];
  const costs: Cost[] = [];
  for (const kind of building.queue) {
    const option = def.trains.find((t) => t.unit === kind);
    if (option) costs.push(option.cost);
  }
  for (const slot of building.research) costs.push(TECH_DEFS[slot.tech].cost);
  const next = def.levels?.[building.level - 1];
  if (building.upgrade && next) costs.push(next.cost);
  return addCosts(...costs);
}

/**
 * Removes `building`; `share` (0–1) of what it cost comes back. Returns what
 * went back to storage or onto the ground.
 */
export function dismantleBuilding(world: World, building: Building, share: number): Cost {
  const parts: Cost[] = [scaleCost(investedCost(building), share), pendingOrders(building), building.store];
  const door = doorSpot(world, building);
  // Units inside or on their way in come out (trainees as they were; their fee comes back).
  for (const unit of world.units.values()) {
    const task = unit.task;
    if ((task.kind !== 'train' && task.kind !== 'study') || task.buildingId !== building.id) continue;
    if (task.kind === 'train') {
      const option = BUILDING_DEFS[building.kind].retrains.find((r) => r.from === unit.kind);
      if (option) parts.push(option.cost);
    }
    if (
      (task.kind === 'train' && task.phase === 'training') ||
      (task.kind === 'study' && task.phase === 'studying')
    ) {
      unit.pos = copyVec2(door);
      unit.prevPos = copyVec2(door);
    }
    resumeWork(unit);
  }
  const returned = addCosts(...parts);
  removeBuilding(world, building);
  storeOrDrop(world, building.owner, returned, building.pos);
  return returned;
}

/**
 * Puts resources into the player's stores with room (insertion order) and
 * leaves the rest on the ground at `at`, a pile per resource side by side.
 */
export function storeOrDrop(world: World, owner: PlayerId, goods: Cost, at: Vec2): void {
  RESOURCE_TYPES.forEach((r, i) => {
    let left = goods[r] ?? 0;
    for (const b of world.buildings.values()) {
      if (left <= 0) break;
      if (b.owner === owner) left -= storeInto(world, b, r, left);
    }
    dropGoods(world, r, left, { x: at.x + (i - 1) * 1.2, z: at.z + (i === 1 ? 0.8 : 0) });
  });
}
