/**
 * Room for each kind of unit (user: "the max number of each type of units
 * should be based on a specific building for that type"). Every unit kind
 * lives at one kind of building (HOUSED_BY): workers at the town hall,
 * miners at the mining workshop, builders at the Builder's Yard, melee
 * soldiers at the Training Yard, throwers at the Throwing Range, mounted
 * men at the ranch. Each finished building of that kind gives its def's
 * `population` plus its levels' (and researched bonuses); a second one
 * adds more. Retraining moves a person from one kind's room to another's:
 * a worker becoming a miner frees a worker's place and takes a miner's.
 */
import { BUILDING_DEFS, HOUSED_BY } from './config';
import { populationBonus } from './tech';
import type { BuildingKind, PlayerId, Unit, UnitKind } from './types';
import type { World } from './world';

/** Room at the player's finished buildings of `kind` for the units they house. */
export function housingCap(world: World, owner: PlayerId, kind: BuildingKind): number {
  let total = 0;
  const def = BUILDING_DEFS[kind];
  for (const b of world.buildings.values()) {
    // A town hall being founded already houses its first people (a new game's lone worker).
    if (b.owner !== owner || b.kind !== kind || (!b.complete && kind !== 'townHall')) continue;
    total += def.population + populationBonus(world, owner, kind);
    for (const level of def.levels?.slice(0, b.level - 1) ?? []) total += level.population;
  }
  return total;
}

/** What `unit` will be once its training is done (a worker retraining as a miner counts as a miner). */
function becoming(world: World, unit: Unit): UnitKind {
  const t = unit.task;
  if (t.kind !== 'train' || t.gear !== null) return unit.kind;
  const b = world.buildings.get(t.buildingId);
  return (b && BUILDING_DEFS[b.kind].retrains.find((r) => r.from === unit.kind)?.to) ?? unit.kind;
}

/**
 * Places taken at `kind`'s buildings: units housed there (counting those
 * retraining into it, not those retraining away) and units ordered from a
 * queue that will live there.
 */
export function housingUsed(world: World, owner: PlayerId, kind: BuildingKind): number {
  let used = 0;
  for (const u of world.units.values())
    if (u.owner === owner && HOUSED_BY[becoming(world, u)] === kind) used++;
  for (const b of world.buildings.values())
    if (b.owner === owner) for (const q of b.queue) if (HOUSED_BY[q] === kind) used++;
  return used;
}

/** Whether there is room for one more unit of `kind` (units housed nowhere always fit). */
export function hasRoomFor(world: World, owner: PlayerId, kind: UnitKind): boolean {
  const home = HOUSED_BY[kind];
  if (home === null) return true;
  return housingUsed(world, owner, home) < housingCap(world, owner, home);
}

/** The building kinds that house someone, in the order the People tab lists them. */
export const HOUSING_KINDS: readonly BuildingKind[] = [
  'townHall',
  'miningWorkshop',
  'builderYard',
  'trainingYard',
  'throwingRange',
  'ranch',
];
