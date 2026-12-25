/**
 * The duel matrix: every fighting kind against every other at equal cost, a few seeds each,
 * printed as a table (row = attacker side a; +n = a won keeping n % of its worth, -n = b won).
 * `npm run trials -- duels`.
 */
import { it } from 'vitest';
import { DUEL_KINDS, duel, unitWorth } from '../../src/sim/trials/duels.ts';

it('prints the duel matrix', () => {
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
        const r = duel(a, b, 420, s);
        score += r.winner * r.margin;
      }
      cells.push(`${Math.round((100 * score) / seeds)}`.padStart(10));
    }
    lines.push(`${a} (${unitWorth(a)})`.padEnd(16) + cells.join(''));
  }
  process.stdout.write(`\n${lines.join('\n')}\n`);
});
