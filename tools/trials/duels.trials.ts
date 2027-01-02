/**
 * The duel matrix: every fighting kind against every other at equal cost, a few seeds each,
 * printed as a table (row = attacker side a; +n = a won keeping n % of its worth, -n = b won).
 * `npm run trials -- duels`.
 */
import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { army, battle, DUEL_KINDS, duel, unitWorth } from '../../src/sim/trials/duels.ts';
import type { UnitKind } from '../../src/sim/types.ts';

it.each([
  ['equal cost', undefined],
  ['one on one', 1],
] as const)('prints the duel matrix: %s', (label, count) => {
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 3);
  const head = ['vs'.padEnd(16), ...DUEL_KINDS.map((k) => k.slice(0, 9).padStart(10))].join('');
  const lines = [head];
  for (const a of DUEL_KINDS) {
    const cells: string[] = [];
    for (const b of DUEL_KINDS) {
      if (a === b) {
        cells.push('-'.padStart(10));
        continue;
      }
      let score = 0;
      for (let s = 1; s <= seeds; s++) {
        const r = duel(a, b, 420, s, count);
        score += r.winner * r.margin;
      }
      cells.push(`${Math.round((100 * score) / seeds)}`.padStart(10));
    }
    lines.push(`${a} (${unitWorth(a)})`.padEnd(16) + cells.join(''));
  }
  const text = `\n${label}\n${lines.join('\n')}\n`;
  appendFileSync('docs/plans/playtest/duels.txt', text);
  process.stdout.write(text);
});

it('prints mixed armies against pure ones (equal cost)', () => {
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 3);
  const mixes: [string, (readonly [UnitKind, number])[]][] = [
    ['clubs', [['clubman', 1]]],
    ['spears', [['spearman', 1]]],
    [
      'clubs+slings',
      [
        ['clubman', 0.5],
        ['slinger', 0.5],
      ],
    ],
    [
      'spears+javs',
      [
        ['spearman', 0.5],
        ['javelineer', 0.5],
      ],
    ],
    [
      'clubs+javs',
      [
        ['clubman', 0.5],
        ['javelineer', 0.5],
      ],
    ],
    ['slings', [['slinger', 1]]],
    ['riders', [['rider', 1]]],
  ];
  const lines = [['vs'.padEnd(14), ...mixes.map(([n]) => n.padStart(13))].join('')];
  for (const [na, ma] of mixes) {
    const cells: string[] = [];
    for (const [nb, mb] of mixes) {
      if (na === nb) {
        cells.push('-'.padStart(13));
        continue;
      }
      let score = 0;
      for (let s = 1; s <= seeds; s++) {
        const r = battle(army(420, ma), army(420, mb), s);
        score += r.winner * r.margin;
      }
      cells.push(`${Math.round((100 * score) / seeds)}`.padStart(13));
    }
    lines.push(na.padEnd(14) + cells.join(''));
  }
  const text = `\nmixed armies\n${lines.join('\n')}\n`;
  appendFileSync('docs/plans/playtest/duels.txt', text);
  process.stdout.write(text);
});
