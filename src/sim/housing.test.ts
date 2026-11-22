import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS } from './config';
import { hasRoomFor, housingCap, housingUsed } from './housing';
import { createTestWorld, runTicks, stockpile } from './testUtils';
import { spawnBuilding, spawnUnit } from './world';

describe('room per kind of unit', () => {
  it('workers live at the town hall; its levels make room for more', () => {
    const world = createTestWorld();
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    expect(housingCap(world, 0, 'townHall')).toBe(BUILDING_DEFS.townHall.population);
    hall.level = 2;
    expect(housingCap(world, 0, 'townHall')).toBe(
      BUILDING_DEFS.townHall.population + (BUILDING_DEFS.townHall.levels?.[0]?.population ?? 0),
    );
  });

  it('soldiers need room at the Training Yard: a full yard trains no more, a second yard adds room', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const yard = spawnBuilding(world, 'trainingYard', 0, { x: 12, z: 0 });
    stockpile(world, 0).wood = 2000;
    const room = BUILDING_DEFS.trainingYard.population;
    for (let i = 0; i < room; i++) spawnUnit(world, 'clubman', 0, { x: 5 + i * 0.8, z: 6 });
    expect(hasRoomFor(world, 0, 'clubman')).toBe(false);
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: yard.id, unit: 'clubman' });
    runTicks(world, 1);
    expect(yard.queue).toHaveLength(0);
    // Workers don't take soldiers' room (and soldiers don't take theirs).
    expect(hasRoomFor(world, 0, 'worker')).toBe(true);
    spawnBuilding(world, 'trainingYard', 0, { x: -12, z: 0 });
    expect(hasRoomFor(world, 0, 'clubman')).toBe(true);
  });

  it('a worker retraining as a miner moves from the hall room to the workshop room', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const shop = spawnBuilding(world, 'miningWorkshop', 0, { x: 12, z: 0 });
    stockpile(world, 0).wood = 500;
    const w = spawnUnit(world, 'worker', 0, { x: 6, z: 4 });
    expect(housingUsed(world, 0, 'townHall')).toBe(1);
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [w.id], buildingId: shop.id });
    runTicks(world, 1);
    expect(housingUsed(world, 0, 'townHall')).toBe(0);
    expect(housingUsed(world, 0, 'miningWorkshop')).toBe(1);
  });

  it('no retraining without room where the new kind lives', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const shop = spawnBuilding(world, 'miningWorkshop', 0, { x: 12, z: 0 });
    stockpile(world, 0).wood = 2000;
    for (let i = 0; i < BUILDING_DEFS.miningWorkshop.population; i++)
      spawnUnit(world, 'miner', 0, { x: 4 + i, z: 8 });
    const w = spawnUnit(world, 'worker', 0, { x: 6, z: 4 });
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [w.id], buildingId: shop.id });
    runTicks(world, 1);
    expect(w.task.kind).toBe('idle');
  });
});
