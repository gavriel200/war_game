/**
 * Retraining: a unit walks to a building, goes inside (hidden, see
 * `isInside`), trains, and comes out at the door as another kind of unit
 * (a worker becomes a miner at the mining workshop).
 */
import { doorSpot } from '../buildings';
import { BUILDING_DEFS, INTERACTION_MARGIN, secondsToTicks } from '../config';
import type { TrainTask, Unit } from '../types';
import type { World } from '../world';
import { approach } from './movement';

export function retrainingSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'train') updateTrainee(world, unit, unit.task);
  }
}

function updateTrainee(world: World, unit: Unit, task: TrainTask): void {
  const building = world.buildings.get(task.buildingId);
  const option = building && BUILDING_DEFS[building.kind].retrains.find((r) => r.from === unit.kind);
  if (!building || !building.complete || !option) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }

  if (task.phase === 'toBuilding') {
    const footprint = BUILDING_DEFS[building.kind].footprint;
    const result = approach(world, unit, footprint, building.pos, INTERACTION_MARGIN);
    if (result === 'arrived') task.phase = 'training';
    else if (result === 'stuck') unit.task = { kind: 'idle' };
    return;
  }

  task.progress += 1;
  if (task.progress < secondsToTicks(option.seconds)) return;
  unit.kind = option.to;
  unit.cargo = null;
  unit.task = { kind: 'idle' };
  unit.path = null;
  const door = doorSpot(world, building);
  unit.pos = { x: door.x, z: door.z };
  unit.prevPos = { x: door.x, z: door.z };
  world.events.push({
    type: 'unitReady',
    playerId: unit.owner,
    unitId: unit.id,
    kind: unit.kind,
    retrained: true,
  });
}
