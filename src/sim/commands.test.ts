import { describe, expect, it } from 'vitest';
import { enqueueCommand, formationOffsets } from './commands';
import { distance } from './core/vec2';
import { runTicks, runUntil, createTestWorld } from './testUtils';
import { addPlayer, spawnUnit } from './world';

describe('move command', () => {
  it('moves a unit to the target and then idles', () => {
    const world = createTestWorld();
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 10, z: 5 } });

    runUntil(world, () => unit.task.kind === 'idle' && world.tick > 0);
    expect(distance(unit.pos, { x: 10, z: 5 })).toBeLessThan(0.1);
  });

  it('spreads a group into formation instead of stacking', () => {
    const world = createTestWorld();
    const units = [0, 1, 2].map((i) => spawnUnit(world, 'worker', 0, { x: i, z: 0 }));
    enqueueCommand(world, {
      type: 'move',
      playerId: 0,
      unitIds: units.map((u) => u.id),
      target: { x: 20, z: 0 },
    });
    runTicks(world, 300);

    for (let i = 0; i < units.length; i++) {
      for (let j = i + 1; j < units.length; j++) {
        expect(distance(units[i]!.pos, units[j]!.pos)).toBeGreaterThan(0.6);
      }
    }
  });

  it('ignores units owned by another player', () => {
    const world = createTestWorld();
    const other = addPlayer(world, 'Other', 0);
    const unit = spawnUnit(world, 'worker', other.id, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 10, z: 0 } });
    runTicks(world, 50);
    expect(unit.pos).toEqual({ x: 0, z: 0 });
  });

  it('ignores unknown unit ids', () => {
    const world = createTestWorld();
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [999], target: { x: 10, z: 0 } });
    expect(() => runTicks(world, 5)).not.toThrow();
  });

  it('clamps targets to the playable area', () => {
    const world = createTestWorld();
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 10_000, z: 0 } });
    runTicks(world, 1);
    expect(unit.task.kind === 'move' && unit.task.target.x).toBeLessThan(100);
  });

  it('stop command halts a moving unit', () => {
    const world = createTestWorld();
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 30, z: 0 } });
    runTicks(world, 10);
    enqueueCommand(world, { type: 'stop', playerId: 0, unitIds: [unit.id] });
    runTicks(world, 1);
    const stoppedAt = { ...unit.pos };
    runTicks(world, 20);
    expect(unit.task.kind).toBe('idle');
    expect(unit.pos).toEqual(stoppedAt);
  });
});

describe('formationOffsets', () => {
  it('is centered on the target', () => {
    const offsets = formationOffsets(4, 1);
    const sx = offsets.reduce((s, o) => s + o.x, 0);
    const sz = offsets.reduce((s, o) => s + o.z, 0);
    expect(sx).toBeCloseTo(0);
    expect(sz).toBeCloseTo(0);
  });
});
