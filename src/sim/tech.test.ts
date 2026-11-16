import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, secondsToTicks, UNIT_DEFS } from './config';
import { storageCapacity } from './storage';
import { canBuild, TECH_DEFS, TECH_IDS, type TechId, techState, unitStat } from './tech';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { populationCap, spawnBuilding, spawnUnit, type World } from './world';

function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  stockpile(world, 0).wood = 500;
  stockpile(world, 0).stone = 200;
  stockpile(world, 0).gold = 100;
  return { world, hall };
}

function research(world: World, hallId: number, tech: TechId): void {
  enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hallId, tech });
  runTicks(world, 1);
  runUntil(world, () => techState(world, 0, tech) === 'done', secondsToTicks(TECH_DEFS[tech].seconds) + 5);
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
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'swiftFeet' });
    runTicks(world, 1);
    expect(techState(world, 0, 'swiftFeet')).toBe('researching');
    expect(stockpile(world, 0).wood).toBe(500 - (TECH_DEFS.swiftFeet.cost.wood ?? 0));
    runTicks(world, secondsToTicks(TECH_DEFS.swiftFeet.seconds));
    expect(techState(world, 0, 'swiftFeet')).toBe('done');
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
    expect(hall.research?.tech).toBe('sharpAxes');
    expect(techState(world, 0, 'swiftFeet')).toBe('available');
  });

  it('cancelling research gives the cost back', () => {
    const { world, hall } = setup();
    enqueueCommand(world, { type: 'research', playerId: 0, buildingId: hall.id, tech: 'ironPicks' });
    runTicks(world, 10);
    enqueueCommand(world, { type: 'cancelResearch', playerId: 0, buildingId: hall.id });
    runTicks(world, 1);
    expect(hall.research).toBeNull();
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
    expect(storageCapacity(world, 0, 'wood')).toBe(wood + 150);

    const pop = populationCap(world, 0);
    research(world, hall.id, 'longhouse');
    expect(populationCap(world, 0)).toBe(pop + 4);

    expect(canBuild(world, 0, 'storehouse')).toBe(false);
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'storehouse',
      pos: { x: 10, z: 6 },
      unitIds: [],
    });
    runTicks(world, 1);
    expect(world.buildings.size).toBe(1);
    research(world, hall.id, 'storehouses');
    expect(canBuild(world, 0, 'storehouse')).toBe(true);
    expect(BUILDING_DEFS.storehouse.unlock).toBe('storehouse');
  });
});

describe('builders', () => {
  it("can only be trained after the Builders' Guild, then build twice as fast as a worker", () => {
    const { world, hall } = setup();
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'builder' });
    runTicks(world, 1);
    expect(hall.queue).toEqual([]);
    research(world, hall.id, 'buildersGuild');
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'builder' });
    runUntil(world, () => [...world.units.values()].some((u) => u.kind === 'builder'), 1000);
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBe(2 * unitStat(world, 0, 'worker', 'buildRate'));
  });

  it('gather nothing, and research makes them faster still', () => {
    const { world, hall } = setup();
    expect(UNIT_DEFS.builder.gathers).toEqual([]);
    research(world, hall.id, 'buildersGuild');
    research(world, hall.id, 'scaffolding');
    expect(unitStat(world, 0, 'builder', 'buildRate')).toBeCloseTo(2 * 1.3);
    expect(unitStat(world, 0, 'worker', 'buildRate')).toBeCloseTo(1.3);
  });
});
