import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, SURFACE_DEFS } from './config';
import { cellIndex } from './nav/navGrid';
import { findPath } from './nav/pathfinding';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { spawnUnit, type World } from './world';
import type { Vec2 } from './core/vec2';

const wall = BUILDING_DEFS.trench.line!.wall!;

/** Digs a finished trench along `points` (dev instant build), owned by player 0. */
function dig(world: World, points: Vec2[]): void {
  world.players[0]!.techs.push('trenches');
  world.players[0]!.devInstantBuild = true;
  enqueueCommand(world, { type: 'placeLine', playerId: 0, building: 'trench', points });
  runTicks(world, 2);
  world.players[0]!.devInstantBuild = false;
}

/** Movement cost multiplier of the cell at (x, z) (terrain aside). */
const factor = (world: World, x: number, z: number) => {
  const k = cellIndex(world.nav, x, z);
  return Math.fround((world.nav.surfaceFactor[k] ?? 1) * (world.nav.climbFactor[k] ?? 1));
};
const f32 = Math.fround;

describe('trench movement', () => {
  it('has a floor that is walked nearly normally and walls that are slow to climb', () => {
    const world = createTestWorld();
    dig(world, [
      { x: -10, z: 0 },
      { x: 10, z: 0 },
    ]);
    // Floor cells (centers at ±0.25), wall cells just outside (±0.75, ±1.25), grass beyond.
    expect(factor(world, 0, 0.1)).toBe(f32(SURFACE_DEFS.trench.cost));
    expect(factor(world, 0, 0.6)).toBe(f32(wall.cost));
    expect(factor(world, 0, -1.1)).toBe(f32(wall.cost));
    expect(factor(world, 0, 2.2)).toBe(1);
  });

  it('a unit inside walks along the trench quickly, but crossing it is slow', () => {
    const world = createTestWorld();
    dig(world, [
      { x: -10, z: 0 },
      { x: 10, z: 0 },
    ]);
    const along = spawnUnit(world, 'worker', 0, { x: -8, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [along.id], target: { x: 8, z: 0 } });
    const walkTicks = runUntil(world, () => along.pos.x > 7.8, 2000);
    // 16 m at 3.2 m/s is 100 ticks on grass; the floor costs a little more.
    expect(walkTicks).toBeLessThan(100 * SURFACE_DEFS.trench.cost * 1.25);

    const across = spawnUnit(world, 'worker', 0, { x: 0, z: -3 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [across.id], target: { x: 0.5, z: 3 } });
    const crossTicks = runUntil(world, () => across.pos.z > 2.9, 2000);
    // 6 m: about 38 ticks on grass; climbing down and up adds well over a second.
    expect(crossTicks).toBeGreaterThan(38 + 25);
  });

  it('routes around a short trench instead of climbing through it', () => {
    const world = createTestWorld();
    dig(world, [
      { x: -1.5, z: 0 },
      { x: 1.5, z: 0 },
    ]);
    const path = findPath(world.nav, { x: 0, z: -4 }, { x: 0, z: 4 });
    for (const p of path.waypoints) expect(factor(world, p.x, p.z), `${p.x},${p.z}`).toBeLessThan(2);
  });

  it('Staked Trenches makes the walls harder to climb, the floor stays', () => {
    const world = createTestWorld();
    dig(world, [
      { x: -10, z: 0 },
      { x: 10, z: 0 },
    ]);
    enqueueCommand(world, { type: 'devCheat', playerId: 0, cheat: 'researchAll' });
    runTicks(world, 1);
    expect(factor(world, 0, 0.6)).toBe(f32(wall.cost * 1.5));
    expect(factor(world, 0, 0.1)).toBe(f32(SURFACE_DEFS.trench.cost));
  });

  it('open ends are ramps: no climbing there; a joined corner has none', () => {
    const world = createTestWorld();
    dig(world, [
      { x: -10, z: 0 },
      { x: 0, z: 0 },
      { x: 0, z: 10 },
    ]);
    // Just past the open end at (-10, 0): walkable without climbing.
    expect(factor(world, -10.75, 0.1)).toBe(1);
    // Beside the trench, a little in from the end: wall.
    expect(factor(world, -8, 0.75)).toBe(f32(wall.cost));
    // The corner at (0, 0) is joined: walls around it, no ramp out of it.
    expect(factor(world, 0.75, -0.75)).toBe(f32(wall.cost));
  });
});
