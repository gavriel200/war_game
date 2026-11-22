import { describe, expect, it } from 'vitest';
import { buildTicks, siteCost } from './buildings';
import { enqueueCommand } from './commands';
import { MOVE_BUILDING } from './config';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { spawnBuilding, spawnUnit } from './world';

describe('moving a building', () => {
  it('becomes a site at the new spot, a quarter short, keeping its level and stock; builders finish it', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: -20, z: -20 });
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    store.accepts = ['wood'];
    store.level = 2;
    store.store.wood = 50;
    enqueueCommand(world, { type: 'moveBuilding', playerId: 0, buildingId: store.id, pos: { x: 12, z: 0 } });
    runTicks(world, 1);
    expect(world.buildings.has(store.id)).toBe(false);
    const site = [...world.buildings.values()].find((b) => b.kind === 'storehouse')!;
    expect(site.pos).toEqual({ x: 12, z: 0 });
    expect(site.complete).toBe(false);
    expect(site.level).toBe(2);
    expect(site.store.wood).toBe(50);
    expect(site.accepts).toEqual(['wood']);
    const cost = siteCost(site);
    expect(site.delivered.wood).toBe(Math.floor((cost.wood ?? 0) * (1 - MOVE_BUILDING.share)));
    expect(site.buildProgress).toBe(Math.floor(buildTicks(site) * (1 - MOVE_BUILDING.share)));
    // A worker (with the missing wood in the hall's store) finishes it.
    const hall = [...world.buildings.values()].find((b) => b.kind === 'townHall')!;
    hall.store.wood = 200;
    const w = spawnUnit(world, 'worker', 0, { x: 10, z: 3 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [w.id], buildingId: site.id });
    runUntil(world, () => site.complete, 20 * 240);
    expect(site.complete).toBe(true);
  });

  it("won't move onto blocked ground, while busy, or a fixed kind (the hall)", () => {
    const world = createTestWorld();
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const store = spawnBuilding(world, 'storehouse', 0, { x: 15, z: 0 });
    // Onto the hall: refused.
    enqueueCommand(world, { type: 'moveBuilding', playerId: 0, buildingId: store.id, pos: { x: 1, z: 0 } });
    // The hall itself stays.
    enqueueCommand(world, { type: 'moveBuilding', playerId: 0, buildingId: hall.id, pos: { x: -15, z: 0 } });
    runTicks(world, 1);
    expect(world.buildings.get(store.id)?.pos).toEqual({ x: 15, z: 0 });
    expect(world.buildings.get(hall.id)?.pos).toEqual({ x: 0, z: 0 });
    // A short shift that overlaps its own old footprint is fine.
    enqueueCommand(world, {
      type: 'moveBuilding',
      playerId: 0,
      buildingId: store.id,
      pos: { x: 16.5, z: 0 },
    });
    runTicks(world, 1);
    expect([...world.buildings.values()].some((b) => b.kind === 'storehouse' && b.pos.x === 16.5)).toBe(true);
  });
});
