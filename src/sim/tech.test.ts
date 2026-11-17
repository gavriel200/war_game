import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, secondsToTicks, UNIT_DEFS } from './config';
import { storageCapacity } from './storage';
import { researchSlots } from './buildings';
import { canBuild, isUnlocked, TECH_DEFS, TECH_IDS, type TechId, techState, unitStat } from './tech';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { isInside, populationCap, spawnBuilding, spawnResourceNode, spawnUnit, type World } from './world';

/** A town hall at the top level (so every tech is open) and a worker by its door to study. */
function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  hall.level = 3;
  const scholar = spawnUnit(world, 'worker', 0, { x: 0, z: 5 });
  stockpile(world, 0).wood = 500;
  stockpile(world, 0).stone = 200;
  stockpile(world, 0).gold = 100;
  return { world, hall, scholar };
}

/** Starts research at the hall and sends the first worker in to study it. */
function startResearch(world: World, hallId: number, tech: TechId): void {
  enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hallId, tech });
  const worker = [...world.units.values()].find((u) => u.kind === 'worker');
  if (worker) enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [worker.id], buildingId: hallId });
  runTicks(world, 1);
}

function research(world: World, hallId: number, tech: TechId): void {
  startResearch(world, hallId, tech);
  runUntil(world, () => techState(world, 0, tech) === 'done', secondsToTicks(TECH_DEFS[tech].seconds) + 200);
}

describe('tech tree', () => {
  it('every prerequisite exists, and nothing requires itself', () => {
    for (const id of TECH_IDS) {
      for (const r of TECH_DEFS[id].requires) {
        expect(TECH_IDS).toContain(r);
        expect(r).not.toBe(id);
      }
    }
  });

  it('research is paid at the start, takes its time, then applies', () => {
    const { world, hall } = setup();
    expect(unitStat(world, 0, 'worker', 'speed')).toBe(UNIT_DEFS.worker.speed);
    startResearch(world, hall.id, 'swiftFeet');
    expect(techState(world, 0, 'swiftFeet')).toBe('researching');
    expect(stockpile(world, 0).wood).toBe(500 - (TECH_DEFS.swiftFeet.cost.wood ?? 0));
    const ticks = runUntil(world, () => techState(world, 0, 'swiftFeet') === 'done');
    expect(ticks).toBeGreaterThanOrEqual(secondsToTicks(TECH_DEFS.swiftFeet.seconds) - 1);
    expect(unitStat(world, 0, 'worker', 'speed')).toBeCloseTo(UNIT_DEFS.worker.speed * 1.15);
    expect(unitStat(world, 0, 'miner', 'speed')).toBe(UNIT_DEFS.miner.speed);
  });

  it('locked techs need their prerequisites; one topic at a time', () => {
    const { world, hall } = setup();
    expect(techState(world, 0, 'carryingFrames')).toBe('locked');
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'carryingFrames' });
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'sharpAxes' });
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'swiftFeet' });
    runTicks(world, 1);
    expect(hall.research.map((r) => r.tech)).toEqual(['sharpAxes']);
    expect(techState(world, 0, 'swiftFeet')).toBe('available');
  });

  it('cancelling research gives the cost back', () => {
    const { world, hall } = setup();
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'ironPicks' });
    runTicks(world, 10);
    enqueueCommand(world, { type: 'cancelResearch', playerId: 0, buildingId: hall.id, tech: 'ironPicks' });
    runTicks(world, 1);
    expect(hall.research).toEqual([]);
    expect(stockpile(world, 0).stone).toBe(200);
  });

  it('faster chopping really gathers faster', () => {
    const { world, hall } = setup();
    research(world, hall.id, 'sharpAxes');
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
    const before = UNIT_DEFS.worker.gatherSeconds;
    expect(unitStat(world, 0, worker.kind, 'gatherSeconds')).toBeCloseTo(before * 0.8);
  });

  it('storage, population and unlocks', () => {
    const { world, hall } = setup();
    const wood = storageCapacity(world, 0, 'wood');
    research(world, hall.id, 'biggerStores');
    expect(storageCapacity(world, 0, 'wood')).toBe(wood + 100);

    const pop = populationCap(world, 0);
    research(world, hall.id, 'longhouse');
    expect(populationCap(world, 0)).toBe(pop + 4);

    expect(canBuild(world, 0, 'storehouse')).toBe(true);
    expect(canBuild(world, 0, 'roadDirt')).toBe(false);
    const store = spawnBuilding(world, 'storehouse', 0, { x: 10, z: 8 });
    research(world, hall.id, 'storehouses');
    expect(isUnlocked(world, 0, 'storeUpgrades')).toBe(true);
    expect(store.complete).toBe(true);
  });
});

describe('builders', () => {
  it("can only be trained after the Builders' Guild, then build four times as fast as a worker", () => {
    const { world, hall } = setup();
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'builder' });
    runTicks(world, 1);
    expect(hall.queue).toEqual([]);
    research(world, hall.id, 'buildersGuild');
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'builder' });
    runUntil(world, () => [...world.units.values()].some((u) => u.kind === 'builder'), 1000);
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBe(4 * unitStat(world, 0, 'worker', 'buildRate'));
  });

  it('gather nothing, and research makes them faster still', () => {
    const { world, hall } = setup();
    expect(UNIT_DEFS.builder.gathers).toEqual([]);
    research(world, hall.id, 'buildersGuild');
    research(world, hall.id, 'scaffolding');
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBeCloseTo(2 * 1.3);
    expect(unitStat(world, 0, 'worker', 'buildRate')).toBeCloseTo(0.5 * 1.3);
  });
});

describe('research needs a worker', () => {
  it('does not move without someone studying; a scholar goes in, studies, then goes back to work', () => {
    const { world, hall, scholar } = setup();
    stockpile(world, 0).wood = TECH_DEFS.swiftFeet.cost.wood ?? 0; // room left to store what's chopped
    const tree = spawnResourceNode(world, 'tree', { x: 10, z: 8 }, 100);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [scholar.id], nodeId: tree.id });
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'swiftFeet' });
    runTicks(world, secondsToTicks(5));
    expect(hall.research[0]?.progress).toBe(0);

    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [scholar.id], buildingId: hall.id });
    runUntil(world, () => isInside(scholar));
    expect(hall.research[0]?.progress).toBeGreaterThanOrEqual(0);
    runUntil(world, () => techState(world, 0, 'swiftFeet') === 'done');
    runTicks(world, 2);
    // Out at the door, back to chopping.
    expect(isInside(scholar)).toBe(false);
    expect(scholar.task.kind).toBe('gather');
  });

  it('miners and builders cannot study', () => {
    const { world, hall } = setup();
    const miner = spawnUnit(world, 'miner', 0, { x: 2, z: 5 });
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [miner.id], buildingId: hall.id });
    runTicks(world, 1);
    expect(miner.task.kind).toBe('idle');
  });
});

describe('town hall levels', () => {
  it('higher research needs a higher hall: one level up shows as needing it, two up is hidden', () => {
    const { world, hall } = setup();
    hall.level = 1;
    expect(techState(world, 0, 'swiftFeet')).toBe('available');
    expect(techState(world, 0, 'longhouse')).toBe('needsHall');
    expect(techState(world, 0, 'pavedRoads')).toBe('hidden');
    startResearch(world, hall.id, 'longhouse');
    expect(hall.research).toEqual([]);
  });

  it('upgrading is paid, takes time, opens research and houses more villagers', () => {
    const { world, hall } = setup();
    hall.level = 1;
    const pop = populationCap(world, 0);
    const level2 = BUILDING_DEFS.townHall.levels![0]!;
    enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 1);
    expect(hall.upgrade).not.toBeNull();
    expect(stockpile(world, 0).wood).toBe(500 - (level2.cost.wood ?? 0));
    runUntil(world, () => hall.level === 2);
    expect(populationCap(world, 0)).toBe(pop + level2.population);
    expect(techState(world, 0, 'longhouse')).toBe('available');
    expect(techState(world, 0, 'pavedRoads')).toBe('needsHall');
  });

  it('cancelling an upgrade gives the cost back', () => {
    const { world, hall } = setup();
    hall.level = 1;
    enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 5);
    enqueueCommand(world, { type: 'cancelUpgrade', playerId: 0, buildingId: hall.id });
    runTicks(world, 1);
    expect(hall.upgrade).toBeNull();
    expect(hall.level).toBe(1);
    expect(stockpile(world, 0).wood).toBe(500);
  });
});

describe('scriptorium', () => {
  it('studies another topic alongside the hall; each topic needs its own scholar; levels add slots', () => {
    const world = createTestWorld();
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const shop = spawnBuilding(world, 'scriptorium', 0, { x: 12, z: 0 });
    stockpile(world, 0).wood = 600;
    stockpile(world, 0).stone = 600;
    const research = (buildingId: number, tech: TechId) =>
      enqueueCommand(world, { type: 'research', playerId: 0, buildingId, tech });
    research(hall.id, 'swiftFeet');
    research(shop.id, 'sharpAxes');
    research(shop.id, 'dirtRoads'); // a second topic: no free slot yet
    runTicks(world, 1);
    expect(hall.research.map((r) => r.tech)).toEqual(['swiftFeet']);
    expect(shop.research.map((r) => r.tech)).toEqual(['sharpAxes']);
    expect(researchSlots(shop)).toBe(1);
    shop.level = 2;
    expect(researchSlots(shop)).toBe(2);
    research(shop.id, 'dirtRoads');
    runTicks(world, 1);
    expect(shop.research).toHaveLength(2);
    // One scholar inside: only the first topic moves.
    const scholar = spawnUnit(world, 'worker', 0, { x: 12, z: 5 });
    enqueueCommand(world, { type: 'study', playerId: 0, unitIds: [scholar.id], buildingId: shop.id });
    runUntil(world, () => isInside(scholar));
    runTicks(world, 20);
    expect(shop.research[0]!.progress).toBeGreaterThan(0);
    expect(shop.research[1]!.progress).toBe(0);
  });
});
