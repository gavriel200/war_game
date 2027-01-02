/**
 * Resource gathering: the automated walk → harvest → carry → deposit loop.
 * See GatherTask in types.ts for the state machine.
 *
 * A standing tree gives nothing until it's felled: "harvesting" it is
 * chopping, one woodcutter at a time (workerLimit). Once down it lies holding its wood,
 * picked up as quickly as from a pile. Nobody starts felling with wood in
 * their hands: they take it to a store first. Goods on the ground (felled trees, piles) come
 * first: gatherers clear them before cutting or mining more. When storage is
 * full, a gatherer who can't put its load away leaves it in a pile by the
 * store.
 */
import { footprintOf, isSite, siteCost } from '../buildings';
import {
  BUILDING_DEFS,
  FOREST_RULES,
  QUARRY,
  LOOSE_GOODS,
  INTERACTION_MARGIN,
  RESOURCE_NODE_DEFS,
  RESOURCE_TYPES,
  secondsToTicks,
  UNIT_DEFS,
} from '../config';
import { areaOf, resourceArea } from '../areas';
import { copyVec2, distanceSq, type Vec2 } from '../core/vec2';
import { addToYard, isMountainRock, isYard, minable, quarryOf, yardNear } from '../quarry';
import { findDropoff, storageFree, storeInto } from '../storage';
import { gearDef, unitStat } from '../tech';
import type { Building, ForestRules, GatherTask, PlayerId, ResourceNode, ResourceType, Unit } from '../types';
import { removeResourceNode, type World } from '../world';
import { dropGoods, fellSeconds, fellTree, isLoose, isStandingTree } from './looseGoods';
import { approach, withinReach } from './movement';

/**
 * A harvester pushed this much past the reach (by other workers crowding the
 * same tree) steps back in; the slack keeps small nudges from interrupting.
 */
const REACH_SLACK = 0.15;

/** How much this unit carries when gathering (whole units; research raises it). */
export function carryCapacity(world: World, unit: Unit): number {
  return Math.floor(unitStat(world, unit.owner, unit.kind, 'carryCapacity') * gearDef(world, unit).carry);
}

/**
 * Whether `unit` may take from `node`: what its trade gathers, or goods already on the ground
 * (piles, felled trees, a Quarry's yard) of any kind, for anyone who gathers at all (user,
 * 2026-12-28: workers can be sent to carry a Quarry's stone).
 */
export function canGather(unit: Unit, node: ResourceNode): boolean {
  const gathers = UNIT_DEFS[unit.kind].gathers;
  return gathers.includes(RESOURCE_NODE_DEFS[node.kind].resource) || (isLoose(node) && gathers.length > 0);
}

/** Only carries `resource` (goods on the ground), never cuts or mines it. */
function carriesOnly(unit: Unit, resource: ResourceType): boolean {
  return !UNIT_DEFS[unit.kind].gathers.includes(resource);
}

/** Builds the task for ordering `unit` to gather from `node`. */
export function createGatherTask(world: World, unit: Unit, node: ResourceNode): GatherTask {
  const resource = RESOURCE_NODE_DEFS[node.kind].resource;
  const full = unit.cargo !== null && unit.cargo.amount >= carryCapacity(world, unit);
  return {
    kind: 'gather',
    resource,
    nodeId: node.id,
    anchor: copyVec2(node.pos),
    phase: full ? 'toDropoff' : 'toNode',
    progress: 0,
  };
}

/** How many may work `node` at once (RESOURCE_NODE_DEFS.workers; goods on the ground: a pile's). */
export function workerLimit(node: ResourceNode): number {
  if (isYard(node)) return QUARRY.yardWorkers;
  return isLoose(node) ? LOOSE_GOODS.workers : RESOURCE_NODE_DEFS[node.kind].workers;
}

/**
 * Who is at each node this tick: `working` harvests it, `claimed` adds those walking to it. A
 * gatherer arriving at a node with every place taken goes to the nearest free one (or waits).
 */
interface Tally {
  working: Map<number, number>;
  claimed: Map<number, number>;
}

const bump = (m: Map<number, number>, id: number, by = 1): void => {
  m.set(id, (m.get(id) ?? 0) + by);
};

export function gatheringSystem(world: World): void {
  const tally: Tally = { working: new Map(), claimed: new Map() };
  for (const unit of world.units.values()) {
    const t = unit.task;
    if (t.kind !== 'gather' || t.nodeId === null) continue;
    if (t.phase === 'harvesting') bump(tally.working, t.nodeId);
    if (t.phase === 'harvesting' || t.phase === 'toNode') bump(tally.claimed, t.nodeId);
  }
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'gather') updateGatherer(world, unit, unit.task, tally);
  }
}

function updateGatherer(world: World, unit: Unit, task: GatherTask, tally: Tally): void {
  // Storage full: stop gathering (keep any cargo) until there's room again. With no store for it
  // at all, gathering goes on and the loads are left on the ground (deliverToSite).
  if (
    task.phase !== 'toDropoff' &&
    task.forSite === undefined &&
    roomFor(world, unit.owner, task.resource) <= 0 &&
    hasStoreFor(world, unit.owner, task.resource)
  ) {
    stopForFullStorage(world, unit, task);
    return;
  }

  switch (task.phase) {
    case 'toNode': {
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      if (!node) {
        retarget(world, unit, task, tally);
        return;
      }
      // Nowhere to take goods: those on the ground stay there; cut or mine fresh instead.
      if (isLoose(node) && nowhereFor(world, unit.owner, task.resource)) {
        const next = carriesOnly(unit, task.resource)
          ? undefined
          : (pickGatherTarget(world, task.resource, task.anchor, unit.pos, unit.owner, true, { tally }) ??
            pickGatherTarget(world, task.resource, task.anchor, unit.pos, unit.owner, true));
        if (!next) {
          unit.task = { kind: 'idle' };
          return;
        }
        task.nodeId = next.id;
        task.anchor = copyVec2(next.pos);
        task.progress = 0;
        return;
      }
      // A Mountain Rock is mined only with a Quarry of theirs by it (its Quarry may have fallen).
      if (!minable(world, unit.owner, node)) {
        world.events.push({ type: 'needsQuarry', playerId: unit.owner, pos: copyVec2(node.pos) });
        unit.task = { kind: 'idle' };
        return;
      }
      // Felling takes both hands: bring home what's carried first, then come back.
      if (isStandingTree(node) && unit.cargo && unit.cargo.amount > 0) {
        task.phase = 'toDropoff';
        return;
      }
      const footprint = RESOURCE_NODE_DEFS[node.kind].footprint;
      const result = approach(world, unit, footprint, node.pos, INTERACTION_MARGIN);
      if (result === 'arrived') {
        // Every place at it taken: the nearest free one in the area, else wait here for a place.
        if ((tally.working.get(node.id) ?? 0) >= workerLimit(node)) {
          const next = pickGatherTarget(
            world,
            task.resource,
            task.anchor,
            unit.pos,
            unit.owner,
            false,
            { tally, avoid: node.id },
            carriesOnly(unit, task.resource),
          );
          if (next) {
            bump(tally.claimed, node.id, -1);
            bump(tally.claimed, next.id);
            task.nodeId = next.id;
            task.anchor = copyVec2(next.pos);
            task.progress = 0;
            delete task.waiting;
          } else task.waiting = true;
          return;
        }
        delete task.waiting;
        bump(tally.working, node.id);
        task.phase = 'harvesting';
      } else if (result === 'stuck') {
        // Can't reach it: the next one in the area, else idle (playtest 2027-01-02: a town's
        // woodcutters were sent back to an unreachable tree every time they gave up, for 25 min).
        const next = pickGatherTarget(
          world,
          task.resource,
          task.anchor,
          unit.pos,
          unit.owner,
          false,
          { tally, avoid: node.id },
          carriesOnly(unit, task.resource),
        );
        if (next) {
          bump(tally.claimed, node.id, -1);
          bump(tally.claimed, next.id);
          task.nodeId = next.id;
          task.anchor = copyVec2(next.pos);
          task.progress = 0;
          unit.path = null;
        } else unit.task = { kind: 'idle' };
      }
      return;
    }

    case 'harvesting': {
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      if (!node) {
        retarget(world, unit, task, tally);
        return;
      }
      const footprint = RESOURCE_NODE_DEFS[node.kind].footprint;
      if (!withinReach(unit, footprint, node.pos, INTERACTION_MARGIN + REACH_SLACK)) {
        task.phase = 'toNode'; // keeps the harvest progress
        return;
      }
      task.progress += 1;
      if (task.progress < harvestTicks(world, unit, node)) return;
      task.progress = 0;
      if (isStandingTree(node)) {
        chop(world, unit, node);
        // Nowhere to take the wood: the felled tree is left lying as it is (kept from rotting a
        // long while) and the next tree is cut.
        if (!isStandingTree(node) && nowhereFor(world, unit.owner, task.resource)) {
          node.idleTicks = -secondsToTicks(LOOSE_GOODS.keptSeconds);
          retarget(world, unit, task, tally);
        }
        return;
      }
      harvestOne(world, unit, node, task);
      if (unit.cargo && unit.cargo.amount >= carryCapacity(world, unit)) {
        task.phase = 'toDropoff';
      }
      return;
    }

    case 'toDropoff': {
      // Stone from a Mountain Rock goes to its Quarry's yard, not to town.
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      const quarry = node && isMountainRock(node) ? quarryOf(world, unit.owner, node) : undefined;
      if (quarry) {
        const result = approach(world, unit, footprintOf(quarry), quarry.pos, INTERACTION_MARGIN);
        if (result === 'arrived') {
          if (unit.cargo) {
            addToYard(world, quarry, unit.cargo.amount);
            unit.cargo = null;
          }
          task.phase = 'toNode';
        } else if (result === 'stuck') unit.task = { kind: 'idle' };
        return;
      }
      if (task.forSite !== undefined) {
        const site = world.buildings.get(task.forSite);
        if (site && site.owner === unit.owner && isSite(site)) {
          deliverToSite(world, unit, task, site);
          return;
        }
        // The site is gone (finished, cancelled): an ordinary gatherer from here on.
        delete task.forSite;
      }
      const dropoff = findDropoff(world, unit.owner, task.resource, unit.pos);
      if (!dropoff) {
        deliverToSite(world, unit, task);
        return;
      }
      const footprint = footprintOf(dropoff);
      const result = approach(world, unit, footprint, dropoff.pos, INTERACTION_MARGIN);
      if (result === 'arrived') {
        deposit(world, unit, dropoff);
        if (unit.cargo) {
          // No room left: leave the rest on the ground by the store.
          dropGoods(world, unit.cargo.resource, unit.cargo.amount, unit.pos);
          unit.cargo = null;
        }
        if (roomFor(world, unit.owner, task.resource) <= 0) stopForFullStorage(world, unit, task);
        else {
          task.phase = 'toNode';
          preferLoose(world, unit, task, tally);
        }
      } else if (result === 'stuck') {
        unit.task = { kind: 'idle' }; // can't reach a drop-off
      }
      return;
    }
  }
}

/**
 * No store to take the load to (a town being founded: user, 2026-12-26: "you chop wood then bring
 * it straight to the base building"): the load goes to the nearest of the player's sites that
 * still needs it; once that site has everything, the gatherer builds it, then goes back to work.
 */
function deliverToSite(world: World, unit: Unit, task: GatherTask, to?: Building): void {
  const site = to ?? siteNeeding(world, unit, task.resource);
  if (!site) {
    // Nowhere to take it (user, 2026-12-26: "you should be able to chop wood and just leave it
    // there as is"): the load stays on the ground where it was gathered, kept from rotting a long
    // while (to carry into a store once there is one), and the work goes on.
    if (unit.cargo) {
      const pile = dropGoods(world, unit.cargo.resource, unit.cargo.amount, unit.pos);
      if (pile) pile.idleTicks = Math.min(pile.idleTicks, -secondsToTicks(LOOSE_GOODS.keptSeconds));
      unit.cargo = null;
    }
    task.phase = 'toNode';
    return;
  }
  const result = approach(world, unit, footprintOf(site), site.pos, INTERACTION_MARGIN + 0.6);
  if (result === 'stuck') {
    unit.task = { kind: 'idle' };
    return;
  }
  if (result !== 'arrived') return;
  const cargo = unit.cargo;
  if (cargo) {
    const need = (siteCost(site)[cargo.resource] ?? 0) - site.delivered[cargo.resource];
    const put = Math.min(cargo.amount, Math.max(0, need));
    site.delivered[cargo.resource] += put;
    cargo.amount -= put;
    if (cargo.amount <= 0) unit.cargo = null;
    else {
      // More than the site needs: left on the ground by it.
      dropGoods(world, cargo.resource, cargo.amount, unit.pos);
      unit.cargo = null;
    }
  }
  const cost = siteCost(site);
  const supplied = RESOURCE_TYPES.every((r) => site.delivered[r] >= (cost[r] ?? 0));
  // Gathering for this site and it has all of this resource (still short of another): build
  // what it allows; the builder's own rules fetch or gather the rest.
  if (!supplied && to && site.delivered[task.resource] >= (cost[task.resource] ?? 0)) {
    unit.task = { kind: 'build', buildingId: site.id, phase: 'wait', sourceId: null };
    unit.path = null;
    return;
  }
  if (supplied && UNIT_DEFS[unit.kind].builds) {
    // Sent to build it: back to what it did before (kept in `resume`); founding: back to gathering.
    if (task.forSite === undefined) unit.resume = task;
    task.phase = 'toNode';
    unit.task = { kind: 'build', buildingId: site.id, phase: 'wait', sourceId: null };
    unit.path = null;
    return;
  }
  task.phase = 'toNode';
}

/** Room for `resource`: free space in the stores, or (no store yet) what the player's sites still need. */
function roomFor(world: World, owner: PlayerId, resource: ResourceType): number {
  const free = storageFree(world, owner, resource);
  if (free > 0) return free;
  let need = 0;
  for (const b of world.buildings.values())
    if (b.owner === owner && isSite(b))
      need += Math.max(0, (siteCost(b)[resource] ?? 0) - b.delivered[resource]);
  return need;
}

/** The nearest of the unit owner's sites still short of `resource`. */
function siteNeeding(world: World, unit: Unit, resource: ResourceType): Building | null {
  let best: Building | null = null;
  let bestD = Infinity;
  for (const b of world.buildings.values()) {
    if (b.owner !== unit.owner || !isSite(b)) continue;
    if ((siteCost(b)[resource] ?? 0) - b.delivered[resource] <= 0) continue;
    const d = distanceSq(unit.pos, b.pos);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** No store for `resource` and no site that needs it: gathered goods stay on the ground. */
function nowhereFor(world: World, owner: PlayerId, resource: ResourceType): boolean {
  return !hasStoreFor(world, owner, resource) && roomFor(world, owner, resource) <= 0;
}

/** Whether the player has a finished store that takes `resource` (full or not). */
function hasStoreFor(world: World, owner: PlayerId, resource: ResourceType): boolean {
  for (const b of world.buildings.values())
    if (b.owner === owner && b.complete && BUILDING_DEFS[b.kind].dropOff.includes(resource)) return true;
  return false;
}

function stopForFullStorage(world: World, unit: Unit, task: GatherTask): void {
  unit.task = { kind: 'idle' };
  world.events.push({ type: 'storageFull', playerId: unit.owner, resource: task.resource, unitId: unit.id });
}

/** Seconds for one harvest step at `node`: a chop, a unit mined, or (goods on the ground) a pick-up. */
export function harvestSeconds(world: World, unit: Unit, node: ResourceNode): number {
  const seconds = unitStat(world, unit.owner, unit.kind, 'gatherSeconds');
  if (isMountainRock(node)) return seconds * QUARRY.mineSlowdown;
  if (!isLoose(node)) return seconds;
  // Picking up goes as fast as research made the unit's work (gatherSeconds against its base).
  const def = UNIT_DEFS[unit.kind];
  return def.pickupSeconds * (seconds / def.gatherSeconds);
}

function harvestTicks(world: World, unit: Unit, node: ResourceNode): number {
  return secondsToTicks(harvestSeconds(world, unit, node));
}

/**
 * One chop at a standing tree. Each chop counts as the unit's base chop time
 * of felling work, so sharper axes (quicker chops) fell trees sooner.
 */
function chop(world: World, unit: Unit, node: ResourceNode): void {
  node.work += UNIT_DEFS[unit.kind].gatherSeconds;
  node.idleTicks = 0;
  if (node.work >= fellSeconds(node)) fellTree(world, node);
}

function harvestOne(world: World, unit: Unit, node: ResourceNode, task: GatherTask): void {
  if (!unit.cargo || unit.cargo.resource !== task.resource) {
    unit.cargo = { resource: task.resource, amount: 0 };
  }
  node.idleTicks = 0;
  node.amount -= 1;
  unit.cargo.amount += 1;
  world.events.push({ type: 'resourceHarvested', unitId: unit.id, nodeId: node.id, resource: task.resource });

  if (node.amount <= 0) {
    removeResourceNode(world, node);
    world.events.push({ type: 'nodeDepleted', nodeId: node.id, pos: copyVec2(node.pos) });
  }
}

/** Stores as much cargo in `building` as it has room for; any excess stays in the worker's hands. */
function deposit(world: World, unit: Unit, building: Building): void {
  const cargo = unit.cargo;
  if (!cargo || cargo.amount <= 0) return;
  const amount = storeInto(world, building, cargo.resource, cargo.amount);
  if (amount <= 0) return;
  world.events.push({
    type: 'resourceDeposited',
    playerId: unit.owner,
    unitId: unit.id,
    resource: cargo.resource,
    amount,
    pos: copyVec2(unit.pos),
  });
  cargo.amount -= amount;
  if (cargo.amount <= 0) unit.cargo = null;
}

/** Whether some gatherer is already working on (or heading for) this node. */
function targeted(world: World, node: ResourceNode): boolean {
  for (const u of world.units.values())
    if (u.task.kind === 'gather' && u.task.nodeId === node.id) return true;
  return false;
}

/** Mature standing trees in `area` nobody has started on: the ones that could still be spared. */
function untouchedMature(world: World, area: readonly ResourceNode[]): ResourceNode[] {
  return area.filter((n) => isStandingTree(n) && n.stage === 'mature' && n.work === 0 && !targeted(world, n));
}

/** The forest rules of `owner` (defaults if unknown). */
function rulesOf(world: World, owner: PlayerId): ForestRules {
  return world.players[owner]?.forestRules ?? FOREST_RULES.default;
}

/**
 * A seed tree: one of the last `keep` mature trees of its forest that nobody
 * has started on, or any tree of a resting forest. Woodcutters leave these
 * standing by themselves.
 */
export function isSeedTree(world: World, node: ResourceNode, owner: PlayerId = 0): boolean {
  if (!isStandingTree(node) || node.work > 0 || targeted(world, node)) return false;
  const area = areaOf(world, node);
  if (area.some((n) => n.resting)) return true;
  return node.stage === 'mature' && untouchedMature(world, area).length <= rulesOf(world, owner).keep;
}

/** Whether `node`'s forest is resting, and how many mature trees stand there now. */
export function forestRest(world: World, node: ResourceNode): { resting: boolean; mature: number } {
  const area = areaOf(world, node);
  return {
    resting: area.some((n) => n.resting),
    mature: area.filter((n) => isStandingTree(n) && n.stage === 'mature').length,
  };
}

/**
 * What a gatherer picks by itself in the area around `anchor` (the forest
 * or field it was sent to, see sim/areas.ts): goods lying on the ground
 * first (felled trees, piles), nearest first; then the nearest standing
 * node. Saplings and young trees are left to grow, and the last few mature
 * trees stay as seed trees (ForestRules.keep), so the forest comes back.
 */
export function pickGatherTarget(
  world: World,
  resource: ResourceType,
  anchor: Vec2,
  from: Vec2,
  owner: PlayerId = 0,
  /** Leave goods on the ground alone (nowhere to take them: they stay where they lie). */
  standingOnly = false,
  /** Skip nodes whose places are all claimed this tick (and `avoid`, the one just found full). */
  room?: { tally: Tally; avoid?: number },
  /** Only goods on the ground (a worker carrying stone it cannot mine). */
  looseOnly = false,
): ResourceNode | undefined {
  const area = resourceArea(world, resource, anchor);
  const resting = area.some((n) => n.resting);
  const spareTrees = resting || untouchedMature(world, area).length <= rulesOf(world, owner).keep;
  // Down to its seed trees: the forest rests until it has regrown (ForestRules.resumeAt).
  if (spareTrees && !resting && resource === 'wood')
    for (const n of area) if (isStandingTree(n)) n.resting = true;
  let best: ResourceNode | undefined;
  let bestLoose = false;
  let bestSq = Infinity;
  for (const node of area) {
    // A Quarry's yard only when sent there; a Mountain Rock only with a Quarry by it.
    if (isYard(node) || !minable(world, owner, node)) continue;
    const loose = isLoose(node);
    if (loose && standingOnly) continue;
    if (!loose && looseOnly) continue;
    if (!loose && !choppableByChoice(node, spareTrees)) continue;
    if (room && (node.id === room.avoid || (room.tally.claimed.get(node.id) ?? 0) >= workerLimit(node)))
      continue;
    if (bestLoose && !loose) continue;
    const d = distanceSq(node.pos, from);
    if ((loose && !bestLoose) || d < bestSq) {
      best = node;
      bestLoose = loose;
      bestSq = d;
    }
  }
  return best;
}

/**
 * Standing nodes a gatherer may start on by itself: not saplings or young
 * trees, and no untouched mature tree once only seed trees are left (trees
 * already being felled are finished).
 */
function choppableByChoice(node: ResourceNode, spareTrees: boolean): boolean {
  if (!isStandingTree(node)) return true;
  if (node.stage !== 'mature') return false;
  return node.work > 0 || !spareTrees;
}

/**
 * Back from a drop-off: if goods lie on the ground in the area and the
 * target is a fresh standing node (nobody has started on it), clear those first.
 */
function preferLoose(world: World, unit: Unit, task: GatherTask, tally: Tally): void {
  const current = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
  if (!current || isLoose(current) || current.work > 0) return;
  const next = pickGatherTarget(world, task.resource, task.anchor, unit.pos, unit.owner, false, { tally });
  if (!next || !isLoose(next)) return;
  task.nodeId = next.id;
  task.anchor = copyVec2(next.pos);
  task.progress = 0;
}

/**
 * The target node is gone: switch to the best one left in the same area
 * (`pickGatherTarget`), or wrap up when the area is empty.
 */
function retarget(world: World, unit: Unit, task: GatherTask, tally: Tally): void {
  const nowhere = nowhereFor(world, unit.owner, task.resource);
  const only = carriesOnly(unit, task.resource);
  // A free one if there is; else the nearest, to wait there for a place.
  const next =
    pickGatherTarget(world, task.resource, task.anchor, unit.pos, unit.owner, nowhere, { tally }, only) ??
    pickGatherTarget(world, task.resource, task.anchor, unit.pos, unit.owner, nowhere, undefined, only);
  if (next) {
    bump(tally.claimed, next.id);
    task.nodeId = next.id;
    task.anchor = copyVec2(next.pos);
    task.phase = 'toNode';
    task.progress = 0;
    return;
  }
  // A used-up Mountain Rock: its miners go on to carry the stone left in the Quarry's yard (user,
  // 2026-12-28: "miners keep mining until [the rock] is empty; when it is, they start taking it").
  const yard = nowhere ? undefined : yardNear(world, unit.owner, task.anchor);
  if (yard) {
    bump(tally.claimed, yard.id);
    task.nodeId = yard.id;
    task.anchor = copyVec2(yard.pos);
    task.phase = unit.cargo && unit.cargo.amount >= carryCapacity(world, unit) ? 'toDropoff' : 'toNode';
    task.progress = 0;
    return;
  }
  // Nothing left nearby: bring home what we carry, then stop.
  task.nodeId = null;
  if (unit.cargo && unit.cargo.amount > 0) {
    task.phase = 'toDropoff';
  } else {
    unit.task = { kind: 'idle' };
  }
}

/**
 * A builder at `site` with nothing to fetch for it (no store or pile has what it still needs) and
 * nothing in hand: if it can gather a missing resource, it goes to cut or dig it and carries each
 * load straight to the site (playtest, 2026-12-30: "workers should bring wood if there is, or
 * chop if there isn't"). Returns whether it went.
 */
export function gatherForSite(
  world: World,
  unit: Unit,
  site: Building,
  needs: readonly ResourceType[],
): boolean {
  if (unit.cargo) return false;
  for (const resource of needs) {
    if (!UNIT_DEFS[unit.kind].gathers.includes(resource)) continue;
    // The nearest forest (or field) to the site, then a fair pick in it (seed trees kept).
    let near: ResourceNode | undefined;
    let nearSq = Infinity;
    for (const n of world.nodes.values()) {
      if (RESOURCE_NODE_DEFS[n.kind].resource !== resource || isYard(n) || !minable(world, unit.owner, n))
        continue;
      const d = distanceSq(n.pos, site.pos);
      if (d < nearSq) {
        near = n;
        nearSq = d;
      }
    }
    const node = near && pickGatherTarget(world, resource, near.pos, site.pos, unit.owner);
    if (!node) continue;
    const task = createGatherTask(world, unit, node);
    task.forSite = site.id;
    unit.task = task;
    unit.path = null;
    return true;
  }
  return false;
}
