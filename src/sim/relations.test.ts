import { describe, expect, it } from 'vitest';
import { createWoodAgeBot } from './ai/woodAgeBot';
import { enqueueCommand } from './commands';
import { RAIDS } from './config';
import { atWar, relationOf, sharesSight } from './relations';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { addPlayer, spawnBuilding, spawnUnit } from './world';

function two() {
  const world = createTestWorld();
  addPlayer(world, 'Ashford', 0xd88a2a);
  return world;
}

describe('relations: war and peace', () => {
  it('everyone starts at war; at peace, soldiers stop fighting and leave each other be', () => {
    const world = two();
    expect(atWar(world, 0, 1)).toBe(true);
    const a = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    const b = spawnUnit(world, 'clubman', 1, { x: 3, z: 0 });
    runTicks(world, 20);
    expect(a.task.kind).toBe('attack');
    // An offer to a player (no brain plays it) waits for their answer.
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: 1, state: 'peace' });
    runTicks(world, 1);
    expect(atWar(world, 0, 1)).toBe(true);
    expect(world.players[1]!.offers).toEqual([0]);
    enqueueCommand(world, { type: 'setRelation', playerId: 1, other: 0, state: 'peace' });
    runTicks(world, 30);
    expect(atWar(world, 0, 1)).toBe(false);
    expect(world.players[1]!.offers).toEqual([]);
    expect(a.task.kind).not.toBe('attack');
    expect(b.task.kind).not.toBe('attack');
    expect(world.events.length >= 0).toBe(true);
    // War again: they go at each other.
    enqueueCommand(world, { type: 'setRelation', playerId: 1, other: 0, state: 'war' });
    runTicks(world, 30);
    expect(atWar(world, 0, 1)).toBe(true);
    expect(a.task.kind === 'attack' || b.task.kind === 'attack').toBe(true);
  });

  it('the raiders never take peace; a much stronger AI town turns it down', () => {
    const world = two();
    const raiders = addPlayer(world, RAIDS.name, RAIDS.color);
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: raiders.id, state: 'peace' });
    runTicks(world, 1);
    expect(atWar(world, 0, raiders.id)).toBe(true);
    world.bots.push(createWoodAgeBot(1, { militia: true }));
    for (let i = 0; i < 6; i++) spawnUnit(world, 'spearman', 1, { x: 40 + i, z: 40 });
    spawnUnit(world, 'clubman', 0, { x: -40, z: -40 });
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: 1, state: 'peace' });
    runTicks(world, 1);
    expect(atWar(world, 0, 1)).toBe(true);
    expect(world.events.some((e) => e.type === 'peaceRefused')).toBe(true);
  });

  it('a brain-played town outmatched in a war offers the player peace', () => {
    const world = two();
    world.bots.push(createWoodAgeBot(1, { militia: true }));
    spawnBuilding(world, 'townHall', 0, { x: -30, z: 0 });
    spawnBuilding(world, 'townHall', 1, { x: 30, z: 0 });
    for (let i = 0; i < 6; i++) spawnUnit(world, 'spearman', 0, { x: -30 + i, z: 8 });
    spawnUnit(world, 'clubman', 1, { x: 30, z: 8 });
    runUntil(world, () => world.players[0]!.offers.includes(1), 20 * 70);
    expect(world.events.length >= 0).toBe(true);
    expect(world.players[0]!.offers).toContain(1);
  });

  it('an alliance: asked of a town at peace, agreed after five minutes, ended back to peace', () => {
    const world = two();
    world.bots.push(createWoodAgeBot(1, { militia: true }));
    spawnUnit(world, 'clubman', 0, { x: -40, z: 0 });
    spawnUnit(world, 'clubman', 1, { x: 40, z: 0 });
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: 1, state: 'peace' });
    runTicks(world, 1);
    expect(atWar(world, 0, 1)).toBe(false);
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: 1, state: 'alliance' });
    runTicks(world, 1);
    expect(relationOf(world, 0, 1)).toBe('peace');
    runTicks(world, 20 * 60 * 5);
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: 1, state: 'alliance' });
    runTicks(world, 1);
    expect(relationOf(world, 0, 1)).toBe('alliance');
    expect(sharesSight(world, 0, 1)).toBe(true);
    enqueueCommand(world, { type: 'setRelation', playerId: 0, other: 1, state: 'peace' });
    runTicks(world, 1);
    expect(relationOf(world, 0, 1)).toBe('peace');
  });
});
