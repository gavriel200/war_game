import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { secondsToTicks, SURFACE_DEFS } from '../config';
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
    const beside = cellIndex(world.nav, 3.3, 0); // just outside the wall (x 2.65)
    const away = cellIndex(world.nav, 8, 0);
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
});
