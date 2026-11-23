import { describe, expect, it } from 'vitest';
import { ALARM, secondsToTicks } from './config';
import { enqueueCommand } from './commands';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { isInside, spawnBuilding, spawnUnit } from './world';

function town() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  const worker = spawnUnit(world, 'worker', 0, { x: 10, z: 4 });
  enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: { x: 12, z: 6 } });
  runTicks(world, 20 * 3);
  worker.task = { kind: 'idle' };
  return { world, hall, worker };
}

describe('the alarm bell', () => {
  it('rings when enemy fighters come near: villagers run inside, and go back to their jobs at the all-clear', () => {
    const { world, worker } = town();
    const saved = { kind: 'move' as const, target: { x: 14, z: 6 }, route: 'fastest' as const };
    worker.task = saved;
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 11);
    expect(worker.task.kind).toBe('rest');
    runUntil(world, () => isInside(worker), 20 * 20);
    expect(isInside(worker)).toBe(true);
    // The raider leaves: after the quiet spell, the worker comes out to its old job.
    world.units.delete(raider.id);
    runUntil(world, () => !isInside(worker), secondsToTicks(ALARM.clearSeconds) + 40);
    expect(worker.task).toEqual(saved);
    expect(world.players[0]!.sheltered).toEqual([]);
  });

  it('does nothing when the rule is off, or for enemies further out than it listens', () => {
    const { world, worker } = town();
    enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'off' });
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 20);
    expect(worker.task.kind).toBe('idle');
    // Near the town only: an enemy between 'near' and 'far' rings only the 'far' bell.
    raider.pos = { x: 0, z: ALARM.radius.near + 6 };
    raider.prevPos = { ...raider.pos };
    enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'near' });
    runTicks(world, 20);
    expect(worker.task.kind).toBe('idle');
    enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'far' });
    runTicks(world, 20);
    expect(worker.task.kind).toBe('rest');
  });
});
