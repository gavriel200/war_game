/**
 * Putting a load away: a unit carrying something walks it to a store (the
 * one it was sent to if that takes it, else the nearest with room), puts in
 * what fits, leaves the rest in a pile by the store, and goes idle.
 */
import { footprintOf } from '../buildings';
import { INTERACTION_MARGIN } from '../config';
import { accepts, buildingFree, findDropoff, storeInto } from '../storage';
import type { PutAwayTask, Unit } from '../types';
import type { World } from '../world';
import { dropGoods } from './looseGoods';
import { approach } from './movement';

export function putAwaySystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'putAway') updatePutAway(world, unit, unit.task);
  }
}

function updatePutAway(world: World, unit: Unit, task: PutAwayTask): void {
  const cargo = unit.cargo;
  if (!cargo || cargo.amount <= 0) {
    unit.cargo = null;
    unit.task = { kind: 'idle' };
    return;
  }
  const chosen = task.buildingId === null ? undefined : world.buildings.get(task.buildingId);
  const store =
    chosen &&
    chosen.complete &&
    accepts(chosen, cargo.resource) &&
    buildingFree(world, chosen, cargo.resource) > 0
      ? chosen
      : findDropoff(world, unit.owner, cargo.resource, unit.pos);
  if (!store) {
    // Nothing takes it: leave it here.
    dropGoods(world, cargo.resource, cargo.amount, unit.pos);
    unit.cargo = null;
    unit.task = { kind: 'idle' };
    return;
  }
  task.buildingId = store.id;
  const result = approach(world, unit, footprintOf(store), store.pos, INTERACTION_MARGIN);
  if (result === 'moving') return;
  if (result === 'arrived') {
    const put = storeInto(world, store, cargo.resource, cargo.amount);
    if (put > 0)
      world.events.push({
        type: 'resourceDeposited',
        playerId: unit.owner,
        unitId: unit.id,
        resource: cargo.resource,
        amount: put,
        pos: { ...unit.pos },
      });
    cargo.amount -= put;
  }
  if (cargo.amount > 0) dropGoods(world, cargo.resource, cargo.amount, unit.pos);
  unit.cargo = null;
  unit.task = { kind: 'idle' };
}
