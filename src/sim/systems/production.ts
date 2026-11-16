/**
 * Unit production: a finished building works through its queue (already
 * paid for); each new unit appears at the door.
 */
import { doorSpot } from '../buildings';
import { BUILDING_DEFS, secondsToTicks } from '../config';
import type { Building } from '../types';
import { spawnUnit, type World } from '../world';

export function productionSystem(world: World): void {
  for (const building of world.buildings.values()) {
    if (building.complete && building.queue.length > 0) advance(world, building);
  }
}

function advance(world: World, building: Building): void {
  const kind = building.queue[0];
  const option = BUILDING_DEFS[building.kind].trains.find((t) => t.unit === kind);
  if (kind === undefined || !option) {
    building.queue.shift();
    building.queueProgress = 0;
    return;
  }
  building.queueProgress += 1;
  if (building.queueProgress < secondsToTicks(option.seconds)) return;
  building.queue.shift();
  building.queueProgress = 0;
  const unit = spawnUnit(world, kind, building.owner, doorSpot(world, building));
  world.events.push({ type: 'unitReady', playerId: building.owner, unitId: unit.id, kind, retrained: false });
}
