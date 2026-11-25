/**
 * Foresters at work. A Forester's Lodge does nothing by itself: a worker
 * sent there (a `tend` task) looks after the woods around it. While fewer
 * than `maxTrees` trees stand in range it plants saplings on free spots;
 * otherwise it walks to young trees nobody has watered lately and waters
 * them, so they grow faster for a while (`ResourceNode.watered`). With
 * nothing to do it rests by the lodge and looks again.
 */
import { footprintOf } from '../buildings';
import { BUILDING_DEFS, FOREST, type ForestryDef, INTERACTION_MARGIN, secondsToTicks } from '../config';
import { copyVec2, distanceSq, type Vec2 } from '../core/vec2';
import { circleFootprint } from '../footprint';
import type { Building, ResourceNode, TendTask, Unit } from '../types';
import { resumeWork, spawnResourceNode, type World } from '../world';
import { plantSpot } from './forest';
import { approach } from './movement';

/** Where a tender stands to plant (a point: walk up to it). */
const SPOT = circleFootprint(0.15);

export function forestrySystem(world: World): void {
  for (const unit of world.units.values())
    if (unit.task.kind === 'tend') updateTender(world, unit, unit.task);
}

/** Trees (standing, any age) within the lodge's range. */
export function treesInRange(world: World, lodge: Building, def: ForestryDef): ResourceNode[] {
  const r2 = def.radius * def.radius;
  const out: ResourceNode[] = [];
  for (const n of world.nodes.values())
    if (n.kind === 'tree' && !n.felled && distanceSq(n.pos, lodge.pos) <= r2) out.push(n);
  return out;
}

/** How many trees a lodge keeps standing in range at its level. */
export function lodgeMaxTrees(def: ForestryDef, level: number): number {
  return def.maxTrees + def.perLevelTrees * (level - 1);
}

/** Whether some forester is working at this lodge. */
export function lodgeTended(world: World, lodge: Building): boolean {
  for (const u of world.units.values())
    if (u.task.kind === 'tend' && u.task.buildingId === lodge.id) return true;
  return false;
}

function updateTender(world: World, unit: Unit, task: TendTask): void {
  const lodge = world.buildings.get(task.buildingId);
  const def = lodge && BUILDING_DEFS[lodge.kind].forestry;
  if (!lodge || !lodge.complete || !def) {
    resumeWork(unit);
    return;
  }
  switch (task.phase) {
    case 'toLodge': {
      const r = approach(world, unit, footprintOf(lodge), lodge.pos, INTERACTION_MARGIN + 0.6);
      if (r === 'stuck') unit.path = null;
      if (r === 'arrived') choose(world, unit, task, lodge, def);
      return;
    }
    case 'toSpot': {
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      if (task.job === 'water' && (!node || node.felled)) {
        choose(world, unit, task, lodge, def);
        return;
      }
      const r =
        task.job === 'water' && node
          ? approach(world, unit, circleFootprint(0.25), node.pos, INTERACTION_MARGIN + 0.3)
          : approach(world, unit, SPOT, task.spot ?? unit.pos, 0.3);
      if (r === 'stuck') choose(world, unit, task, lodge, def);
      else if (r === 'arrived') {
        task.phase = 'working';
        task.progress = 0;
      }
      return;
    }
    case 'working': {
      task.progress += 1;
      const seconds = task.job === 'plant' ? def.plantSeconds : def.waterSeconds;
      if (task.progress < secondsToTicks(seconds)) return;
      if (task.job === 'plant' && task.spot) {
        // Someone else may have planted there meanwhile: plant only if it's still free.
        if (plantSpot(world, task.spot, 0)) {
          const sapling = spawnResourceNode(world, 'tree', task.spot, FOREST.yield.sapling, 'sapling');
          sapling.watered = secondsToTicks(def.boostSeconds);
        }
      } else if (task.job === 'water') {
        const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
        if (node) node.watered = secondsToTicks(def.boostSeconds);
      }
      choose(world, unit, task, lodge, def);
      return;
    }
    case 'resting': {
      const r = approach(world, unit, footprintOf(lodge), lodge.pos, INTERACTION_MARGIN + 1.2);
      if (r === 'stuck') unit.path = null;
      task.progress += 1;
      if (task.progress >= secondsToTicks(def.restSeconds)) choose(world, unit, task, lodge, def);
      return;
    }
  }
}

/** The next job: plant while the woods are thin, else water the thirstiest young tree, else rest. */
function choose(world: World, unit: Unit, task: TendTask, lodge: Building, def: ForestryDef): void {
  task.progress = 0;
  task.nodeId = null;
  task.spot = null;
  const trees = treesInRange(world, lodge, def);
  if (trees.length < lodgeMaxTrees(def, lodge.level)) {
    const spot = plantSpotNear(world, lodge.pos, def.radius);
    if (spot) {
      task.job = 'plant';
      task.spot = spot;
      task.phase = 'toSpot';
      return;
    }
  }
  let best: ResourceNode | undefined;
  let bestSq = Infinity;
  for (const n of trees) {
    if (n.stage === 'mature' || n.watered > 0 || wateredBySomeoneElse(world, unit, n)) continue;
    const d = distanceSq(n.pos, unit.pos);
    if (d < bestSq) {
      best = n;
      bestSq = d;
    }
  }
  if (best) {
    task.job = 'water';
    task.nodeId = best.id;
    task.phase = 'toSpot';
    return;
  }
  task.job = null;
  task.phase = 'resting';
}

function wateredBySomeoneElse(world: World, me: Unit, node: ResourceNode): boolean {
  for (const u of world.units.values())
    if (u !== me && u.task.kind === 'tend' && u.task.nodeId === node.id) return true;
  return false;
}

/** A free spot for a sapling within `radius` of `center` (a few seeded tries), or null. */
function plantSpotNear(world: World, center: Vec2, radius: number): Vec2 | null {
  for (let i = 0; i < 8; i++) {
    const spot = plantSpot(world, center, radius);
    if (spot) return copyVec2(spot);
  }
  return null;
}
