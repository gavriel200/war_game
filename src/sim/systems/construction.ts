/**
 * Construction: builders walk up to a construction site and work on it.
 * Each builder adds one tick of work per tick, so more builders finish
 * sooner. A finished site becomes a working building and its builders idle.
 */
import { buildTicks } from '../buildings';
import { BUILDING_DEFS, INTERACTION_MARGIN } from '../config';
import type { BuildTask, Unit } from '../types';
import type { World } from '../world';
import { approach } from './movement';

export function constructionSystem(world: World): void {
  for (const unit of world.units.values()) {
    if (unit.task.kind === 'build') updateBuilder(world, unit, unit.task);
  }
}

function updateBuilder(world: World, unit: Unit, task: BuildTask): void {
  const site = world.buildings.get(task.buildingId);
  if (!site || site.complete) {
    unit.task = { kind: 'idle' };
    unit.path = null;
    return;
  }
  const result = approach(world, unit, BUILDING_DEFS[site.kind].footprint, site.pos, INTERACTION_MARGIN);
  if (result === 'stuck') {
    unit.task = { kind: 'idle' };
    return;
  }
  if (result !== 'arrived') return;
  site.buildProgress += 1;
  if (site.buildProgress >= buildTicks(site)) {
    site.complete = true;
    world.events.push({ type: 'buildingComplete', playerId: site.owner, buildingId: site.id });
  }
}
