import { describe, expect, it } from 'vitest';
import { counterBonus, unitTags } from '../config';
import { army, battle, duel } from './duels';

/**
 * The counter table (docs/GAME_DESIGN.md, "Units and counters"): at equal cost each of these
 * wins its fight. Matrix: `npm run trials -- duels`.
 */
describe('unit counters', () => {
  it.each([
    ['spearman', 'rider'],
    ['spearman', 'horseSpearman'],
    ['rider', 'slinger'],
    ['rider', 'javelineer'],
    ['horseSpearman', 'javelineer'],
    ['clubman', 'slinger'],
    ['spearman', 'javelineer'],
    ['javelineer', 'horseSlinger'],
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

  // User, 2026-12-26: "1v1 foot should win against ranged since range should have less health".
  it.each([
    ['clubman', 'slinger'],
    ['clubman', 'javelineer'],
    ['spearman', 'slinger'],
    ['spearman', 'javelineer'],
  ] as const)('%s beats %s one on one', (a, b) => {
    let score = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const r = duel(a, b, 420, seed, 1);
      score += r.winner * r.margin;
    }
    expect(score, `${a} vs ${b}`).toBeGreaterThan(0.3);
  });

  it('throwers earn their place behind a line: clubs with slings beat spears, and hold clubs', () => {
    let vsSpears = 0;
    let vsClubs = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const mixed = army(420, [
        ['clubman', 0.5],
        ['slinger', 0.5],
      ]);
      vsSpears += battle(mixed, army(420, [['spearman', 1]]), seed).winner;
      const r = battle(mixed, army(420, [['clubman', 1]]), seed);
      vsClubs += r.winner * r.margin;
    }
    expect(vsSpears).toBeGreaterThan(0);
    expect(vsClubs).toBeGreaterThan(-0.6);
  });

  it('tags units and multiplies damage only against the tag countered', () => {
    expect(unitTags('rider')).toEqual(['mounted', 'melee']);
    expect(unitTags('scout')).toEqual(['foot', 'civilian']);
    expect(counterBonus('spearman', 'rider')).toBeGreaterThan(2);
    expect(counterBonus('spearman', 'clubman')).toBe(1);
    expect(counterBonus('clubman', 'rider')).toBe(1);
  });
});
