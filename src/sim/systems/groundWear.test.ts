import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { GROUND_WEAR, secondsToTicks, SURFACE_DEFS } from '../config';
import { setSurface, surfaceAt } from '../ground';
import { cellIndex } from '../nav/navGrid';
import { createTestWorld, runTicks } from '../testUtils';
import { spawnBuilding, spawnUnit, type World } from '../world';

/** Walks a unit back and forth between two points `trips` times. */
function shuttle(world: World, trips: number): void {
  const unit = spawnUnit(world, 'worker', 0, { x: -8, z: 5 });
  for (let i = 0; i < trips; i++) {
    const target = i % 2 ? { x: -8, z: 5 } : { x: 8, z: 5 };
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target, route: 'direct' });
    runTicks(world, secondsToTicks(6));
  }
}

describe('living ground', () => {
  it('a much-walked line wears into a path, which is a little faster to walk', () => {
    const world = createTestWorld();
    shuttle(world, 30);
    const k = cellIndex(world.nav, 0, 5);
    expect(surfaceAt(world, k)).toBe('worn');
    expect(SURFACE_DEFS.worn.cost).toBeLessThan(1);
    expect(SURFACE_DEFS.worn.cost).toBeGreaterThan(SURFACE_DEFS.dirtRoad.cost);
    // Off the line it's still grass.
    expect(surfaceAt(world, cellIndex(world.nav, 0, 9))).toBe('none');
  });

  it('an unused path lasts a good while, then grows back', () => {
    const world = createTestWorld();
    shuttle(world, 30);
    const k = cellIndex(world.nav, 0, 5);
    runTicks(world, secondsToTicks(180));
    expect(surfaceAt(world, k)).toBe('worn');
    runTicks(world, secondsToTicks(1200));
    expect(surfaceAt(world, k)).toBe('none');
  });

  it('the ground around buildings slowly turns to trodden earth', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const beside = cellIndex(world.nav, -3.3, 0); // just outside the west wall (x -2.65)
    const away = cellIndex(world.nav, -8, 0);
    runTicks(world, secondsToTicks(20));
    expect(surfaceAt(world, beside)).toBe('none');
    runTicks(world, secondsToTicks(100));
    expect(surfaceAt(world, beside)).toBe('worn');
    expect(surfaceAt(world, away)).toBe('none');
  });

  it('never wears over roads', () => {
    const world = createTestWorld();
    const k = cellIndex(world.nav, 0, 5);
    setSurface(world, k, 'stoneRoad');
    shuttle(world, 30);
    expect(surfaceAt(world, k)).toBe('stoneRoad');
  });

  it('the trodden ground around a building spreads as it ages, up to a limit', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    // 5 m out from the wall (x 2.65): past the first ring, inside the grown one.
    const out = cellIndex(world.nav, 7.6, 0);
    const beyond = cellIndex(world.nav, 12, 0);
    runTicks(world, secondsToTicks(60));
    expect(world.ground.wear[out]).toBe(0);
    runTicks(world, secondsToTicks(GROUND_WEAR.town.growSeconds + 300));
    expect(world.ground.wear[out]).toBeGreaterThan(0);
    expect(world.ground.wear[beyond]).toBe(0);
  });

  it('neighbouring buildings wear a light lane between them', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    spawnBuilding(world, 'storehouse', 0, { x: 19.5, z: 0 });
    runTicks(world, secondsToTicks(400));
    const mid = world.ground.wear[cellIndex(world.nav, 10.5, 0)] ?? 0; // beyond both town rings
    expect(mid).toBeGreaterThan(GROUND_WEAR.wornAt);
    expect(mid).toBeLessThanOrEqual(GROUND_WEAR.lanes.cap);
    expect(world.ground.wear[cellIndex(world.nav, 10.5, 6)]).toBe(0);
  });

  it('wear is capped, and busy paths widen a little', () => {
    const world = createTestWorld();
    shuttle(world, 60);
    const path = world.ground.wear[cellIndex(world.nav, 0, 5)] ?? 0;
    expect(path).toBeLessThanOrEqual(GROUND_WEAR.max);
    expect(path).toBeGreaterThan(GROUND_WEAR.spreadAt);
    expect(world.ground.wear[cellIndex(world.nav, 0, 5.5)]).toBeGreaterThan(0);
  });
});
