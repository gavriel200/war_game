/**
 * Taking a finished building down: the one way a building leaves the world
 * with its contents. Demolishing (a share of the cost comes back into the
 * owner's stores) and destruction in battle (`ruin`: a salvage share and
 * all it held lie on the ground as rubble, nothing goes to the stores).
 *
 * Everything the building held comes out: its store, a share of what it
 * cost (build cost plus paid upgrades), and the cost of orders still under
 * way (training, research, an upgrade). It goes into the owner's other
 * stores where there's room; whatever doesn't fit lies on the ground as
 * piles where the building stood. Units inside come out.
 */
import { buildCost, doorSpot } from './buildings';
import { BUILDING_COMBAT, BUILDING_DEFS, LOOSE_GOODS, RESOURCE_TYPES, secondsToTicks } from './config';
import { HEX_DIRS, HEX_DIRS_TURNED } from './core/hex';
import { addCosts, scaleCost } from './cost';
import { copyVec2, type Vec2 } from './core/vec2';
import { storeInto } from './storage';
import { clampToPlayableArea } from './terrain';
import { dropGoods } from './systems/looseGoods';
import { TECH_DEFS } from './tech';
import type { Building, Cost, PlayerId } from './types';
import { removeBuilding, resumeWork, type World } from './world';

/** What it took to build: its cost plus every level it has. */
export function investedCost(building: Building): Cost {
  // A site holds only what was brought to it so far.
  return building.complete ? buildCost(building) : { ...building.delivered };
}

/** Orders paid for but not finished: the training queue, research, and what was delivered for an upgrade. */
function pendingOrders(building: Building): Cost {
  const def = BUILDING_DEFS[building.kind];
  const costs: Cost[] = [];
  for (const kind of building.queue) {
    const option = def.trains.find((t) => t.unit === kind);
    if (option) costs.push(option.cost);
  }
  for (const slot of building.research) costs.push(TECH_DEFS[slot.tech].cost);
  if (building.upgrade) costs.push(building.delivered);
  return addCosts(...costs);
}

/**
 * Removes `building`; `share` (0–1) of what it cost comes back. Returns what
 * went back to storage or onto the ground.
 */
export function dismantleBuilding(world: World, building: Building, share: number, ruin = false): Cost {
  const parts: Cost[] = [scaleCost(investedCost(building), share), pendingOrders(building), building.store];
  const door = doorSpot(world, building);
  // Units inside or on their way in come out (trainees as they were; their fee comes back).
  for (const unit of world.units.values()) {
    const task = unit.task;
    if ((task.kind !== 'train' && task.kind !== 'study') || task.buildingId !== building.id) continue;
    if (task.kind === 'train') {
      const def = BUILDING_DEFS[building.kind];
      const option =
        task.gear !== null
          ? def.fits?.find((f) => f.gear === task.gear)
          : def.retrains.find((r) => r.from === unit.kind);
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
  if (ruin) dropRubble(world, returned, building);
  else storeOrDrop(world, building.owner, returned, building.pos);
  return returned;
}

/**
 * Rubble: the goods lie spread over the ruin's ground as piles of up to
 * BUILDING_COMBAT.rubblePile each (a store spills its whole stock), for
 * whoever comes to carry them off. Spots go round the footprint in a fixed
 * order (deterministic); piles that land together merge.
 */
function dropRubble(world: World, goods: Cost, building: Building): void {
  // Two rings over the ruin's own ground (user: "what fell is the pickable stuff"): the piles are
  // the ruin's rubble heaps; spaced wider than LOOSE_GOODS.mergeDistance so they stay apart.
  const r = Math.max(1.5, BUILDING_DEFS[building.kind].radius * 0.42);
  const spots: Vec2[] = [
    ...HEX_DIRS.map((d) => ({ x: building.pos.x + d.x * r, z: building.pos.z + d.z * r })),
    ...HEX_DIRS_TURNED.map((d) => ({ x: building.pos.x + d.x * r * 1.6, z: building.pos.z + d.z * r * 1.6 })),
  ];
  let n = 0;
  const linger = secondsToTicks(BUILDING_COMBAT.rubbleLingerSeconds - LOOSE_GOODS.lingerSeconds.pile);
  for (const res of RESOURCE_TYPES) {
    let left = Math.floor(goods[res] ?? 0);
    while (left > 0) {
      const amount = Math.min(left, BUILDING_COMBAT.rubblePile);
      const spot = spots[(n * 5) % spots.length] ?? building.pos;
      const pile = dropGoods(world, res, amount, clampToPlayableArea(world.terrain, spot));
      // Rubble outlasts a dropped load before it starts to rot.
      if (pile) pile.idleTicks = Math.min(pile.idleTicks, -linger);
      left -= amount;
      n++;
    }
  }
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
