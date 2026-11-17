/**
 * Research and upgrades at a building.
 *
 * Research needs a scholar: a worker studying inside (StudyTask). The topic
 * only moves while one is in there; when it's done (or cancelled) the
 * scholars come out at the door and go back to their work.
 *
 * Upgrades (BuildingDef.levels) just take time once paid.
 */
import { doorSpot, footprintOf } from '../buildings';
import { BUILDING_DEFS, INTERACTION_MARGIN, secondsToTicks } from '../config';
import { TECH_DEFS } from '../tech';
import { refreshTrenchCosts } from '../trenches';
import type { Building, StudyTask, Unit } from '../types';
import { getPlayer, resumeWork, type World } from '../world';
import { approach } from './movement';

export function researchSystem(world: World): void {
  const studying = new Set<number>();
  for (const unit of world.units.values()) {
    if (unit.task.kind !== 'study') continue;
    updateScholar(world, unit, unit.task);
    if (unit.task.kind === 'study' && unit.task.phase === 'studying') studying.add(unit.task.buildingId);
  }
  for (const b of world.buildings.values()) {
    if (b.complete && b.research && studying.has(b.id)) advanceResearch(world, b);
    if (b.complete && b.upgrade) advanceUpgrade(world, b);
  }
}

function advanceResearch(world: World, b: Building): void {
  if (!b.research) return;
  b.research.progress += 1;
  const tech = b.research.tech;
  if (b.research.progress < secondsToTicks(TECH_DEFS[tech].seconds)) return;
  b.research = null;
  getPlayer(world, b.owner).techs.push(tech);
  refreshTrenchCosts(world, b.owner);
  world.events.push({ type: 'researchComplete', playerId: b.owner, tech });
}

function advanceUpgrade(world: World, b: Building): void {
  const next = BUILDING_DEFS[b.kind].levels?.[b.level - 1];
  if (!b.upgrade || !next) {
    b.upgrade = null;
    return;
  }
  b.upgrade.progress += 1;
  if (b.upgrade.progress < secondsToTicks(next.seconds)) return;
  b.upgrade = null;
  b.level += 1;
  world.events.push({ type: 'upgradeComplete', playerId: b.owner, buildingId: b.id, level: b.level });
}

/** Walks in, then studies while there's research; with none left, comes out and goes back to work. */
function updateScholar(world: World, unit: Unit, task: StudyTask): void {
  const building = world.buildings.get(task.buildingId);
  if (!building || !building.complete || !BUILDING_DEFS[building.kind].researches) {
    leave(world, unit, building);
    return;
  }
  if (task.phase === 'toBuilding') {
    const result = approach(world, unit, footprintOf(building), building.pos, INTERACTION_MARGIN);
    if (result === 'arrived') task.phase = 'studying';
    else if (result === 'stuck') resumeWork(unit);
    return;
  }
  if (!building.research) leave(world, unit, building);
}

function leave(world: World, unit: Unit, building: Building | undefined): void {
  const wasInside = unit.task.kind === 'study' && unit.task.phase === 'studying';
  resumeWork(unit);
  if (!wasInside || !building) return;
  const door = doorSpot(world, building);
  unit.pos = { x: door.x, z: door.z };
  unit.prevPos = { x: door.x, z: door.z };
}
