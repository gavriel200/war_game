import { describe, expect, it } from 'vitest';
import { HAWK, secondsToTicks, UNIT_DEFS } from './config';
import { enqueueCommand } from './commands';
import { unitSight } from './hawks';
import { createTestWorld, runTicks } from './testUtils';
import { spawnUnit } from './world';

describe("the scout's hawk", () => {
  it('needs Falconry; released, the scout stands still and sees far until the hawk is back, then it rests', () => {
    const world = createTestWorld();
    const scout = spawnUnit(world, 'scout', 0, { x: 0, z: 0 });
    const release = (): void => {
      enqueueCommand(world, { type: 'releaseHawk', playerId: 0, unitIds: [scout.id] });
      runTicks(world, 1);
    };
    release();
    expect(scout.task.kind).toBe('idle');
    world.players[0]!.techs.push('falconry');
    release();
    expect(scout.task.kind).toBe('hawk');
    expect(unitSight(scout)).toBe(HAWK.sight);
    expect(HAWK.sight).toBeGreaterThan(UNIT_DEFS.scout.sight);
    runTicks(world, secondsToTicks(HAWK.seconds));
    expect(scout.task.kind).toBe('idle');
    expect(unitSight(scout)).toBe(UNIT_DEFS.scout.sight);
    // Resting: can't go up again straight away.
    release();
    expect(scout.task.kind).toBe('idle');
    runTicks(world, secondsToTicks(HAWK.recharge));
    release();
    expect(scout.task.kind).toBe('hawk');
  });

  it('moving the scout calls the hawk back', () => {
    const world = createTestWorld();
    const scout = spawnUnit(world, 'scout', 0, { x: 0, z: 0 });
    world.players[0]!.techs.push('falconry');
    enqueueCommand(world, { type: 'releaseHawk', playerId: 0, unitIds: [scout.id] });
    runTicks(world, 5);
    expect(scout.pos).toEqual({ x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [scout.id], target: { x: 10, z: 0 } });
    runTicks(world, 1);
    expect(scout.task.kind).toBe('move');
  });
});
