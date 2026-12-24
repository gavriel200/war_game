/**
 * Plays every defense doctrine against one attack doctrine over many seeds and writes the
 * results to public/trials/part-<attack>.json (the trials page, /trials.html, reads them).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { attackById, DEFENSES } from '../../src/sim/trials/doctrines.ts';
import { runTrial, setupTrial, type TrialResult } from '../../src/sim/trials/trial.ts';

export function runBatch(attackId: string): TrialResult[] {
  const attack = attackById(attackId);
  if (!attack) throw new Error(`unknown attack ${attackId}`);
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 12);
  const out: TrialResult[] = [];
  for (const d of DEFENSES)
    for (let seed = 1; seed <= seeds; seed++) out.push(runTrial(setupTrial(d, attack, seed)));
  const dir = resolve(import.meta.dirname, '..', '..', 'public', 'trials');
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, `part-${attackId}.json`), JSON.stringify(out));
  return out;
}
