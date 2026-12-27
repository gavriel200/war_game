import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { COMBAT } from './config';
import { distance } from './core/vec2';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { spawnUnit } from './world';
import type { Stance } from './types';

/** A clubman standing at the origin, an enemy slinger `away` m off, walking further away. */
function standoff(stance: Stance, away = 6) {
  const world = createTestWorld();
  world.players[0]!.techs.push('stances');
  const guard = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
  enqueueCommand(world, { type: 'setStance', playerId: 0, unitIds: [guard.id], stance });
  runTicks(world, 2);
  const foe = spawnUnit(world, 'slinger', 1, { x: away, z: 0 });
  // The foe runs off, far beyond any leash.
  enqueueCommand(world, { type: 'move', playerId: 1, unitIds: [foe.id], target: { x: 60, z: 0 } });
  return { world, guard, foe };
}

describe('stances', () => {
  it('needs Stances researched (Aggressive always)', () => {
    const world = createTestWorld();
    const u = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'setStance', playerId: 0, unitIds: [u.id], stance: 'hold' });
    runTicks(world, 2);
    expect(u.stance).toBeUndefined();
    world.players[0]!.techs.push('stances');
    enqueueCommand(world, { type: 'setStance', playerId: 0, unitIds: [u.id], stance: 'hold' });
    runTicks(world, 2);
    expect(u.stance).toBe('hold');
  });

  it('Aggressive chases far; Defensive breaks off and walks back to its spot', () => {
    const agg = standoff('aggressive');
    runTicks(agg.world, 20 * 12);
    expect(distance(agg.guard.pos, { x: 0, z: 0 })).toBeGreaterThan(COMBAT.defendLeash + 2);

    const def = standoff('defensive');
    runUntil(def.world, () => def.guard.task.kind === 'attack', 20 * 4);
    runTicks(def.world, 20 * 20);
    expect(distance(def.guard.pos, { x: 0, z: 0 })).toBeLessThan(1.5);
  });

  it('Hold Ground never moves, even with an enemy in sight', () => {
    const { world, guard } = standoff('hold');
    runTicks(world, 20 * 10);
    expect(distance(guard.pos, { x: 0, z: 0 })).toBeLessThan(0.5);
  });
});
