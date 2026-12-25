import { describe, expect, it } from 'vitest';
import { counterBonus, unitTags } from '../config';
import { duel } from './duels';

/**
 * The counter table (docs/GAME_DESIGN.md, "Units and counters"): at equal cost each of these
 * wins its fight. Matrix: `npm run trials -- duels`.
 */
describe('unit counters', () => {
  it.each([
    ['spearman', 'rider'],
    ['spearman', 'horseSpearman'],
    ['rider', 'slinger'],
    ['horseSpearman', 'javelineer'],
    ['slinger', 'clubman'],
    ['slinger', 'spearman'],
    ['javelineer', 'spearman'],
    ['rider', 'horseSlinger'],
  ] as const)('%s beats %s at equal cost', (a, b) => {
    // Over three seeds: the winner's kept worth, signed (+ a, - b).
    let score = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const r = duel(a, b, 420, seed);
      score += r.winner * r.margin;
    }
    expect(score, `${a} vs ${b}`).toBeGreaterThan(0.3);
  });

  it('tags units and multiplies damage only against the tag countered', () => {
    expect(unitTags('rider')).toEqual(['mounted', 'melee']);
    expect(unitTags('scout')).toEqual(['foot', 'civilian']);
    expect(counterBonus('spearman', 'rider')).toBeGreaterThan(2);
    expect(counterBonus('spearman', 'clubman')).toBe(1);
    expect(counterBonus('clubman', 'rider')).toBe(1);
  });
});
