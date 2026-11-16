/**
 * Resource gathering: the automated walk → harvest → carry → deposit loop.
 * See GatherTask in types.ts for the state machine.
 */
import { footprintOf } from '../buildings';
import { INTERACTION_MARGIN, RESOURCE_NODE_DEFS, secondsToTicks, UNIT_DEFS } from '../config';
import { resourceArea } from '../areas';
import { copyVec2, distanceSq } from '../core/vec2';
import { findDropoff, storageFree, storeInto } from '../storage';
import { unitStat } from '../tech';
import type { Building, GatherTask, ResourceNode, Unit } from '../types';
import { removeResourceNode, type World } from '../world';
import { approach, withinReach } from './movement';

/**
 * A harvester pushed this much past the reach (by other workers crowding the
 * same tree) steps back in; the slack keeps small nudges from interrupting.
 */
const REACH_SLACK = 0.15;

/** How much this unit carries when gathering (whole units; research raises it). */
export function carryCapacity(world: World, unit: Unit): number {
  return Math.floor(unitStat(world, unit.owner, unit.kind, 'carryCapacity'));
}

export function canGather(unit: Unit, node: ResourceNode): boolean {
  return UNIT_DEFS[unit.kind].gathers.includes(RESOURCE_NODE_DEFS[node.kind].resource);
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

export function gatheringSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'gather') updateGatherer(world, unit, unit.task);
  }
}

function updateGatherer(world: World, unit: Unit, task: GatherTask): void {
  // Storage full: stop gathering (keep any cargo) until there's room again.
  if (task.phase !== 'toDropoff' && storageFree(world, unit.owner, task.resource) <= 0) {
    stopForFullStorage(world, unit, task);
    return;
  }

  switch (task.phase) {
    case 'toNode': {
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      if (!node) {
        retarget(world, unit, task);
        return;
      }
      const footprint = RESOURCE_NODE_DEFS[node.kind].footprint;
      const result = approach(world, unit, footprint, node.pos, INTERACTION_MARGIN);
      if (result === 'arrived') {
        task.phase = 'harvesting';
      } else if (result === 'stuck') {
        unit.task = { kind: 'idle' }; // can't reach this resource
      }
      return;
    }

    case 'harvesting': {
      const node = task.nodeId === null ? undefined : world.nodes.get(task.nodeId);
      if (!node) {
        retarget(world, unit, task);
        return;
      }
      const footprint = RESOURCE_NODE_DEFS[node.kind].footprint;
      if (!withinReach(unit, footprint, node.pos, INTERACTION_MARGIN + REACH_SLACK)) {
        task.phase = 'toNode'; // keeps the harvest progress
        return;
      }
      task.progress += 1;
      if (task.progress < secondsToTicks(unitStat(world, unit.owner, unit.kind, 'gatherSeconds'))) return;
      task.progress = 0;
      harvestOne(world, unit, node, task);
      if (unit.cargo && unit.cargo.amount >= carryCapacity(world, unit)) {
        task.phase = 'toDropoff';
      }
      return;
    }

    case 'toDropoff': {
      const dropoff = findDropoff(world, unit.owner, task.resource, unit.pos);
      if (!dropoff) {
        unit.task = { kind: 'idle' };
        return;
      }
      const footprint = footprintOf(dropoff);
      const result = approach(world, unit, footprint, dropoff.pos, INTERACTION_MARGIN);
      if (result === 'arrived') {
        deposit(world, unit, dropoff);
        if (storageFree(world, unit.owner, task.resource) <= 0) stopForFullStorage(world, unit, task);
        else task.phase = 'toNode';
      } else if (result === 'stuck') {
        unit.task = { kind: 'idle' }; // can't reach a drop-off
      }
      return;
    }
  }
}

function stopForFullStorage(world: World, unit: Unit, task: GatherTask): void {
  unit.task = { kind: 'idle' };
  world.events.push({ type: 'storageFull', playerId: unit.owner, resource: task.resource, unitId: unit.id });
}

function harvestOne(world: World, unit: Unit, node: ResourceNode, task: GatherTask): void {
  if (!unit.cargo || unit.cargo.resource !== task.resource) {
    unit.cargo = { resource: task.resource, amount: 0 };
  }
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

/**
 * The target node is gone: switch to the nearest one left in the same area
 * (the forest or field it was sent to, see sim/areas.ts), or wrap up when
 * the area is empty.
 */
function retarget(world: World, unit: Unit, task: GatherTask): void {
  // Moving on by themselves, gatherers leave saplings alone so the forest regrows.
  let next: ResourceNode | undefined;
  let bestSq = Infinity;
  for (const node of resourceArea(world, task.resource, task.anchor)) {
    if (node.stage === 'sapling') continue;
    const d = distanceSq(node.pos, unit.pos);
    if (d < bestSq) {
      next = node;
      bestSq = d;
    }
  }
  if (next) {
    task.nodeId = next.id;
    task.anchor = copyVec2(next.pos);
    task.phase = 'toNode';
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
