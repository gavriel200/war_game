import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { COMBAT } from './config';
import { hitSide } from './flanking';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { spawnUnit } from './world';

describe('flanking', () => {
  it('reads a blow as front, side or back from where the soldier faces', () => {
    const world = createTestWorld();
    const u = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    u.task = { kind: 'idle', face: { x: 0, z: 1 } };
    expect(hitSide(world, u, { x: 0.3, z: 2 })).toBe('front');
    expect(hitSide(world, u, { x: 2, z: 0.2 })).toBe('side');
    expect(hitSide(world, u, { x: -2, z: -0.5 })).toBe('side');
    expect(hitSide(world, u, { x: 0.4, z: -2 })).toBe('back');
    // Nothing tells which way it faces: a blow counts as from the front.
    u.task = { kind: 'idle' };
    expect(hitSide(world, u, { x: 0, z: -2 })).toBe('front');
  });

  it('a soldier busy with one foe takes more from one striking its back', () => {
    const hitFrom = (x: number): number => {
      const world = createTestWorld();
      const target = spawnUnit(world, 'clubman', 1, { x: 0, z: 0 });
      // Busy with a foe further along +x (out of reach, so only our blow lands).
      const busy = spawnUnit(world, 'worker', 0, { x: 30, z: 0 });
      target.task = { kind: 'attack', targetId: busy.id };
      const striker = spawnUnit(world, 'clubman', 0, { x, z: 0 });
      enqueueCommand(world, { type: 'attack', playerId: 0, unitIds: [striker.id], targetId: target.id });
      const full = target.hp;
      runUntil(world, () => target.hp < full);
      return full - target.hp;
    };
    const front = hitFrom(1);
    const back = hitFrom(-1);
    expect(back).toBeGreaterThan(front);
    expect(back / front).toBeCloseTo(COMBAT.flank.back, 1);
  });
});

describe('skirmish', () => {
  it('researched, a slinger steps back from a clubman closing in, however fast it is', () => {
    const run = (researched: boolean): number => {
      const world = createTestWorld();
      if (researched) world.players[0]!.techs.push('skirmish');
      const slinger = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
      const club = spawnUnit(world, 'clubman', 1, { x: 4.5, z: 0 });
      enqueueCommand(world, { type: 'attack', playerId: 0, unitIds: [slinger.id], targetId: club.id });
      // How far it backs off (to -x) over six seconds.
      let back = 0;
      for (let i = 0; i < 120; i++) {
        runTicks(world, 1);
        back = Math.max(back, -slinger.pos.x);
      }
      return back;
    };
    expect(run(true)).toBeGreaterThan(run(false));
  });
});
