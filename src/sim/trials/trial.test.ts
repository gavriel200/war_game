import { describe, expect, it } from 'vitest';
import { attackById, defenseById } from './doctrines';
import { runTrial, setupTrial } from './trial';

describe('defense trials', () => {
  it('lays out a walled, garrisoned town and plays an attack to an end, the same every time', () => {
    const d = defenseById('palisade-towers')!;
    const a = attackById('pincer')!;
    const one = runTrial(setupTrial(d, a, 3));
    const two = runTrial(setupTrial(d, a, 3));
    expect(one).toEqual(two);
    expect(one.attackers).toBeGreaterThan(10);
    expect(one.cost).toBeGreaterThan(0);
  });

  it('every defense meets the same attack on the same seed (paired comparisons)', () => {
    const a = attackById('waves')!;
    const x = setupTrial(defenseById('open-reserve')!, a, 5);
    const y = setupTrial(defenseById('palisade-trench-all')!, a, 5);
    expect(x.bearings).toEqual(y.bearings);
    expect(x.world.waves.map((w) => [w.units, w.at])).toEqual(y.world.waves.map((w) => [w.units, w.at]));
  });
});
