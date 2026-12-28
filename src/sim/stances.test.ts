import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { COMBAT, UNIT_DEFS } from './config';
import { distance } from './core/vec2';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { spawnUnit } from './world';
import type { Stance } from './types';
import { nextStance, PLAYER_DEFAULT_STANCE, stanceOf } from './stances';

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
  it("needs Stances researched (each side's default always)", () => {
    const world = createTestWorld();
    const u = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    // A computer side keeps Defensive by default: Hold Ground needs the research.
    enqueueCommand(world, { type: 'setStance', playerId: 0, unitIds: [u.id], stance: 'hold' });
    runTicks(world, 2);
    expect(u.stance).toBeUndefined();
    world.players[0]!.techs.push('stances');
    enqueueCommand(world, { type: 'setStance', playerId: 0, unitIds: [u.id], stance: 'hold' });
    runTicks(world, 2);
    expect(u.stance).toBe('hold');
  });

  it("the player's side holds its ground by default; O cycles through what is learned", () => {
    const world = createTestWorld();
    world.players[0]!.defaultStance = PLAYER_DEFAULT_STANCE;
    const u = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    expect(stanceOf(world, u)).toBe('hold');
    expect(nextStance(world, 0, 'hold')).toBeNull();
    world.players[0]!.techs.push('stances');
    expect(nextStance(world, 0, 'hold')).toBe('defensive');
    expect(nextStance(world, 0, 'aggressive')).toBe('hold');
    // An enemy in sight but out of reach that leaves it alone: it stays.
    const foe = spawnUnit(world, 'clubman', 1, { x: 7, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 1, unitIds: [foe.id], target: { x: 12, z: 0 } });
    runTicks(world, 20 * 5);
    expect(distance(u.pos, { x: 0, z: 0 })).toBeLessThan(0.5);
  });

  it('on Hold Ground, a soldier that is hit or has a foe in reach does nothing by itself', () => {
    const world = createTestWorld();
    world.players[0]!.defaultStance = PLAYER_DEFAULT_STANCE;
    const u = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    const foe = spawnUnit(world, 'clubman', 1, { x: 1.2, z: 0 });
    enqueueCommand(world, { type: 'attack', playerId: 1, unitIds: [foe.id], targetId: u.id });
    runUntil(world, () => u.hp < UNIT_DEFS.clubman.hp, 20 * 6);
    runTicks(world, 20);
    expect(u.task.kind).not.toBe('attack');
    expect(distance(u.pos, { x: 0, z: 0 })).toBeLessThan(0.5);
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
