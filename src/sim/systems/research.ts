/**
 * Research and upgrades at a building.
 *
 * Research needs scholars: workers studying inside (StudyTask). A building
 * can study several topics at once (`researchSlots`), each moving only
 * while a scholar of its own is inside; scholars beyond the topics under
 * way come out at the door and go back to their work.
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
  /** Scholars inside each building, in unit order. */
  const inside = new Map<number, Unit[]>();
  for (const unit of world.units.values()) {
    if (unit.task.kind !== 'study') continue;
    updateScholar(world, unit, unit.task);
    if (unit.task.kind === 'study' && unit.task.phase === 'studying') {
      const list = inside.get(unit.task.buildingId) ?? [];
      list.push(unit);
      inside.set(unit.task.buildingId, list);
    }
  }
  for (const b of world.buildings.values()) {
    if (b.complete && b.research.length > 0) advanceResearch(world, b, inside.get(b.id)?.length ?? 0);
    if (b.complete && b.upgrade) advanceUpgrade(world, b);
    // More scholars inside than topics under way: the extra ones go back to work.
    const scholars = inside.get(b.id) ?? [];
    for (const unit of scholars.slice(b.research.length)) leave(world, unit, b);
  }
}

/** Moves the first `scholars` topics on (one scholar each); finished ones join the player's techs. */
function advanceResearch(world: World, b: Building, scholars: number): void {
  const active = Math.min(scholars, b.research.length);
  for (let i = 0; i < active; i++) {
    const slot = b.research[i];
    if (slot) slot.progress += 1;
  }
  for (let i = b.research.length - 1; i >= 0; i--) {
    const slot = b.research[i];
    if (!slot || slot.progress < secondsToTicks(TECH_DEFS[slot.tech].seconds)) continue;
    b.research.splice(i, 1);
    getPlayer(world, b.owner).techs.push(slot.tech);
    refreshTrenchCosts(world, b.owner);
    world.events.push({ type: 'researchComplete', playerId: b.owner, tech: slot.tech });
  }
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
  if (building.research.length === 0) leave(world, unit, building);
}

function leave(world: World, unit: Unit, building: Building | undefined): void {
  const wasInside = unit.task.kind === 'study' && unit.task.phase === 'studying';
  resumeWork(unit);
  if (!wasInside || !building) return;
  const door = doorSpot(world, building);
  unit.pos = { x: door.x, z: door.z };
  unit.prevPos = { x: door.x, z: door.z };
}
