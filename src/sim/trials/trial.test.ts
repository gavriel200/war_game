import { describe, expect, it } from 'vitest';
import { attackById, defenseById } from './doctrines';
import { stepWorld } from '../simulation';
import { runTrial, setupTrial, TOWN_ID } from './trial';

describe('defense trials', () => {
  it('lays out a walled, garrisoned town and plays an attack to an end, the same every time', () => {
    const d = defenseById('everything')!;
    const a = attackById('pincer')!;
    const one = runTrial(setupTrial(d, a, 3));
    const two = runTrial(setupTrial(d, a, 3));
    expect(one).toEqual(two);
    expect(one.attackers).toBeGreaterThan(10);
    expect(one.cost).toBeGreaterThan(0);
  });

  it('every defense meets the same attack on the same seed (paired comparisons)', () => {
    const a = attackById('waves')!;
    const x = setupTrial(defenseById('baseline')!, a, 5);
    const y = setupTrial(defenseById('open-scouts')!, a, 5);
    expect(x.bearings).toEqual(y.bearings);
    expect(x.world.waves.map((w) => [w.units, w.at])).toEqual(y.world.waves.map((w) => [w.units, w.at]));
  });

  it('the town plays on while attacked, and the call to arms sends the army out when the bell rings', () => {
    const setup = setupTrial(defenseById('rally-scouts2')!, attackById('single')!, 4);
    const { world } = setup;
    expect(world.bots.length).toBe(1);
    let called = 0;
    while (world.tick < setup.endTick && called === 0) {
      stepWorld(world);
      called = world.players[TOWN_ID]?.called.length ?? 0;
    }
    expect(called).toBeGreaterThan(6);
    const result = runTrial(setup);
    expect(result.warnedAt).toBeGreaterThanOrEqual(-1);
  });
});
