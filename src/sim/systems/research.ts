/**
 * Research and upgrades at a building.
 *
 * Research needs learners: units the player sends in to study (StudyTask);
 * nobody goes by themselves. A building can study several topics at once
 * (`researchSlots`); learners inside share out over the topics in turn
 * (learner i on topic i mod topics). More learners on a topic go faster
 * with diminishing returns (RESEARCH.learnerRate), and each learner's
 * speed grows with the time it has spent studying (Unit.studied). Learners
 * beyond RESEARCH.maxPerTopic per topic come out and go back to work, and
 * all of them do when the building has nothing left to study.
 *
 * Upgrades are built by builders (systems/construction.ts).
 */
import { doorSpot, footprintOf } from '../buildings';
import { BUILDING_DEFS, INTERACTION_MARGIN, RESEARCH, secondsToTicks } from '../config';
import { TECH_DEFS, unitStat } from '../tech';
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
    const learners = inside.get(b.id) ?? [];
    // More learners than the topics can use: the extra ones go back to work.
    const room = b.research.length * RESEARCH.maxPerTopic;
    for (const unit of learners.slice(room)) leave(world, unit, b);
    if (b.complete && b.research.length > 0) advanceResearch(world, b, learners.slice(0, room));
  }
}

/** How fast a learner studies: its kind's rate, up to RESEARCH.experienceBonus faster with practice. */
export function learnerSpeed(world: World, unit: Unit): number {
  const practice = Math.min(1, unit.studied / secondsToTicks(RESEARCH.experienceSeconds));
  return unitStat(world, unit.owner, unit.kind, 'studyRate') * (1 + RESEARCH.experienceBonus * practice);
}

/** Speed of one topic with these learners on it: the diminishing table times their mean speed. */
export function topicRate(world: World, learners: readonly Unit[]): number {
  if (learners.length === 0) return 0;
  let sum = 0;
  for (const u of learners) sum += learnerSpeed(world, u);
  const n = Math.min(learners.length, RESEARCH.learnerRate.length - 1);
  return (RESEARCH.learnerRate[n] ?? 0) * (sum / learners.length);
}

/** Moves each topic on by its learners; finished ones join the player's techs. */
function advanceResearch(world: World, b: Building, learners: readonly Unit[]): void {
  const topics = b.research.length;
  for (let i = 0; i < topics; i++) {
    const slot = b.research[i];
    if (!slot) continue;
    const mine = learners.filter((_, j) => j % topics === i);
    slot.progress += topicRate(world, mine);
    for (const u of mine) u.studied += 1;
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

/** A learner out of `building` by its door, back to its work (the study stays where it got to). */
export function sendOutLearner(world: World, unit: Unit, building: Building): void {
  leave(world, unit, building);
}

function leave(world: World, unit: Unit, building: Building | undefined): void {
  const wasInside = unit.task.kind === 'study' && unit.task.phase === 'studying';
  resumeWork(unit);
  if (!wasInside || !building) return;
  const door = doorSpot(world, building);
  unit.pos = { x: door.x, z: door.z };
  unit.prevPos = { x: door.x, z: door.z };
}
