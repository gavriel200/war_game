import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { RAIDS } from './config';
import { worldChecksum } from './checksum';
import { createScenario } from './scenario';
import { raidBand, villageHall } from './systems/raids';
import { runTicks, runUntil } from './testUtils';

describe('the enemy village and its raids', () => {
  it('the starter map has an enemy village in the far corner, guarded, with slingers in its towers', () => {
    const world = createScenario('starter', 1);
    const hall = villageHall(world);
    expect(hall).toBeDefined();
    expect(Math.hypot(hall!.pos.x, hall!.pos.z)).toBeGreaterThan(70);
    const raiders = hall!.owner;
    const towers = [...world.buildings.values()].filter(
      (b) => b.owner === raiders && b.kind === 'watchtower',
    );
    expect(towers).toHaveLength(2);
    // The village's guard, and one for each barbarian camp (sim/barbarians.ts).
    expect(world.players[raiders]!.posts).toHaveLength(1 + world.terrain.barbarianCamps.length);
  });

  it('no raids until switched on; then bands set out, each wave bigger', () => {
    const world = createScenario('starter', 1);
    const raiders = villageHall(world)!.owner;
    const count = () => [...world.units.values()].filter((u) => u.owner === raiders).length;
    const before = count();
    runTicks(world, 20 * 30);
    expect(count()).toBe(before);
    enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true });
    runTicks(world, 1);
    expect(world.raids.next).toBeGreaterThan(world.tick + 20 * (RAIDS.firstSeconds[0] - 2));
    expect(world.raids.next).toBeLessThanOrEqual(world.tick + 20 * RAIDS.firstSeconds[1]);
    world.raids.next = world.tick + 5;
    runUntil(world, () => world.raids.wave === 1, 40);
    expect(count()).toBeGreaterThan(before);
    const marching = [...world.units.values()].filter(
      (u) => u.owner === raiders && u.task.kind === 'attackMove',
    );
    // Gentle first: a couple of clubmen; later bands bigger and mixed.
    expect(marching.length).toBe(RAIDS.bands[0]);
    expect(raidBand(world, 1).every((k) => k === 'clubman')).toBe(true);
    expect(raidBand(world, 5).length).toBeGreaterThan(raidBand(world, 1).length);
    expect(raidBand(world, 4).some((k) => k === 'slinger' || k === 'javelineer')).toBe(true);
    // And they come more often as the waves go on.
    const gap = (): number => world.raids.next - world.tick;
    expect(gap()).toBeGreaterThanOrEqual(20 * RAIDS.everySeconds.first[0] - 1);
    world.raids.wave = 8;
    world.raids.next = world.tick + 1;
    runTicks(world, 2);
    expect(gap()).toBeLessThanOrEqual(20 * RAIDS.everySeconds.last[1] + 1);
  });

  it("the new game's choice sets when the first band comes", () => {
    for (const timing of ['early', 'normal', 'late'] as const) {
      const world = createScenario('starter', 1);
      enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true, timing });
      runTicks(world, 1);
      const [from, to] = RAIDS.firstByTiming[timing];
      expect(world.raids.next).toBeGreaterThan(world.tick + 20 * (from - 1));
      expect(world.raids.next).toBeLessThanOrEqual(world.tick + 20 * to);
    }
  });

  it('raids are deterministic', () => {
    const run = () => {
      const world = createScenario('starter', 7);
      enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true });
      runTicks(world, 2);
      world.raids.next = world.tick + 2;
      runTicks(world, 20 * 20);
      return worldChecksum(world);
    };
    expect(run()).toBe(run());
  });

  it('with the village hall gone, the raids stop', () => {
    const world = createScenario('starter', 1);
    enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true });
    runTicks(world, 1);
    world.buildings.delete(villageHall(world)!.id);
    world.raids.next = world.tick + 1;
    runTicks(world, 3);
    expect(world.raids.on).toBe(false);
  });
});
