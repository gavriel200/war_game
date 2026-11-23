/**
 * Retraining: a unit walks to a building, goes inside (hidden, see
 * `isInside`), trains, and comes out at the door as another kind of unit
 * (a worker becomes a miner at the mining workshop), or with new gear (a
 * sledge from the town hall), going back to the job it had.
 */
import { doorSpot, footprintOf } from '../buildings';
import { BUILDING_DEFS, INTERACTION_MARGIN, secondsToTicks } from '../config';
import type { TrainTask, Unit } from '../types';
import { resumeWork, type World } from '../world';
import { approach } from './movement';
import { refund } from '../storage';

export function retrainingSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'train') updateTrainee(world, unit, unit.task);
  }
}

function updateTrainee(world: World, unit: Unit, task: TrainTask): void {
  const building = world.buildings.get(task.buildingId);
  const def = building && BUILDING_DEFS[building.kind];
  const option =
    task.gear !== null
      ? def?.fits?.find((f) => f.gear === task.gear && f.units.includes(unit.kind))
      : def?.retrains.find((r) => r.from === unit.kind);
  if (!building || !building.complete || !option) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }

  if (task.phase === 'toBuilding') {
    const footprint = footprintOf(building);
    const result = approach(world, unit, footprint, building.pos, INTERACTION_MARGIN);
    if (result === 'arrived') task.phase = 'training';
    else if (result === 'stuck') {
      // Never got in (the door blocked): what was paid, and the horse, go back.
      refund(world, unit.owner, option.cost, building);
      building.horses += option.horses ?? 0;
      unit.task = { kind: 'idle' };
    }
    return;
  }

  task.progress += 1;
  if (task.progress < secondsToTicks(option.seconds)) return;
  const door = doorSpot(world, building);
  if (task.gear !== null) {
    // Fitted: out at the door with the gear, back to the job it had.
    unit.gear = task.gear;
    resumeWork(unit);
    unit.pos = { x: door.x, z: door.z };
    unit.prevPos = { x: door.x, z: door.z };
    return;
  }
  if ('to' in option) unit.kind = option.to;
  unit.cargo = null;
  unit.task = { kind: 'idle' };
  unit.path = null;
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
