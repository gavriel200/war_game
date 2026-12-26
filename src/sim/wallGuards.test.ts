import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { breachAt } from './walls';
import { addPlayer, spawnUnit } from './world';

function walled() {
  const world = createTestWorld();
  addPlayer(world, 'Raiders', 0xb83a2e);
  // A stretch of wall-walk (tier 3) running east-west at z = 10.
  world.structures.push({ kind: 'fence', tier: 3, owner: 0, from: { x: -8, z: 10 }, to: { x: 8, z: 10 } });
  return world;
}

describe('guards on the wall-walk', () => {
  it('soldiers go up onto the walk from their own side and stand along it', () => {
    const world = walled();
    const a = spawnUnit(world, 'slinger', 0, { x: 0, z: 4 });
    const b = spawnUnit(world, 'clubman', 0, { x: 1, z: 4 });
    enqueueCommand(world, { type: 'manWall', playerId: 0, unitIds: [a.id, b.id], at: { x: 0, z: 10 } });
    runUntil(world, () => a.task.kind === 'wallGuard' && a.task.phase === 'onWall', 400);
    runUntil(world, () => b.task.kind === 'wallGuard' && b.task.phase === 'onWall', 400);
    expect(a.pos.z).toBeCloseTo(10);
    expect(b.pos.z).toBeCloseTo(10);
    expect(Math.abs(a.pos.x - b.pos.x)).toBeGreaterThan(1);
    if (a.task.kind === 'wallGuard') expect(a.task.foot.z).toBeLessThan(10);
  });

  it('a thrower on the walk hits a raider outside; a breach under a guard brings it down', () => {
    const world = walled();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'manWall', playerId: 0, unitIds: [s.id], at: { x: 0, z: 10 } });
    runUntil(world, () => s.task.kind === 'wallGuard' && s.task.phase === 'onWall', 400);
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 18 });
    raider.task = { kind: 'idle' };
    raider.hp = 1e6;
    runUntil(world, () => world.events.some((e) => e.type === 'attack' && e.attackerId === s.id), 200);
    expect(raider.hp).toBeLessThan(1e6);
    breachAt(world, { x: s.pos.x, z: 10 }, 1);
    runTicks(world, 20);
    expect(s.task.kind).not.toBe('wallGuard');
    expect(s.pos.z).toBeLessThan(10);
  });

  it('a wall without a walk (a plain fence) takes no guards', () => {
    const world = createTestWorld();
    world.structures.push({ kind: 'fence', tier: 1, owner: 0, from: { x: -8, z: 10 }, to: { x: 8, z: 10 } });
    const a = spawnUnit(world, 'clubman', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'manWall', playerId: 0, unitIds: [a.id], at: { x: 0, z: 10 } });
    runTicks(world, 2);
    expect(a.task.kind).not.toBe('wallGuard');
  });
});
