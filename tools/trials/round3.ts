/**
 * Defense round 3 (playtest 2027-01-02): the army's make-up, the tower crew, staked trenches and
 * the military topics, against the mid-game bands and against bigger, upgraded late bands.
 * Each `round3-*.trials.ts` runs one attack strength; results go to docs/plans/playtest/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ATTACKS } from '../../src/sim/trials/doctrines.ts';
import {
  type AttackDoctrine,
  type DefenseDoctrine,
  runTrial,
  setupTrial,
  type TrialResult,
} from '../../src/sim/trials/trial.ts';

const base: Omit<DefenseDoctrine, 'id' | 'name'> = {
  layout: 'compact',
  wall: 'palisade',
  trenches: 'none',
  towers: { count: 4, at: 'gates' },
  army: 'reserve',
  guardRadius: 18,
  rally: 'muster',
  alarm: 'near',
  scouts: 0,
  towerCrew: 3,
  roads: false,
};
const DRILLED = ['clubDrill', 'shields', 'slingCraft', 'hardenedTips'] as const;

export const ROUND3: readonly DefenseDoctrine[] = [
  { ...base, id: 'best', name: 'Round 2 best: palisade, 4 gate towers x3 slingers, call to arms' },
  { ...base, id: 'clubs', name: 'Army all clubmen', mix: 'clubs' },
  { ...base, id: 'spears', name: 'Army 9 spearmen, 3 slingers', mix: 'spears' },
  { ...base, id: 'ranged', name: 'Army half slingers', mix: 'ranged' },
  { ...base, id: 'javelins', name: 'Army with javelins instead of slings', mix: 'javelins' },
  { ...base, id: 'mixed', name: 'Army 4 club, 4 spear, 2 sling, 2 javelin', mix: 'mixed' },
  { ...base, id: 'towerJav', name: 'Towers crewed with javelineers', towerUnit: 'javelineer' },
  { ...base, id: 'trench', name: 'Trenches all round', trenches: 'all' },
  { ...base, id: 'staked', name: 'Staked trenches all round', trenches: 'all', staked: true },
  { ...base, id: 'fence', name: 'Fence instead of palisade', wall: 'fence' },
  {
    ...base,
    id: 'drilled',
    name: 'Military topics learned (drill, shields, sling craft, tips)',
    techs: DRILLED,
  },
  {
    ...base,
    id: 'drilledStaked',
    name: 'Military topics + staked trenches',
    techs: DRILLED,
    trenches: 'all',
    staked: true,
  },
];

export const LATE: readonly AttackDoctrine[] = ATTACKS.map((a) => ({
  ...a,
  id: `${a.id}-late`,
  name: `${a.name}, 1.6x bigger and drilled`,
  scale: 1.6,
  techs: ['clubDrill', 'shields', 'hardenedTips'],
}));

const pct = (x: number): string => `${Math.round(x * 100)}%`;

export function runRound3(label: string, attacks: readonly AttackDoctrine[]): void {
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 6);
  const rows: string[] = [
    `# Defense round 3: ${label} (${seeds} seeds x ${attacks.length} attacks per defense)`,
    '',
    "Kept: share of the town's building health left. Hall: share of battles the hall stood.",
    'Killed: share of attackers killed. Lost: own soldiers lost per battle. Cost: wood-equivalent.',
    '',
    '| Defense | Kept | Hall | Killed | Lost | Cost | ' + attacks.map((a) => a.id).join(' | ') + ' |',
    '| --- | --- | --- | --- | --- | --- | ' + attacks.map(() => '---').join(' | ') + ' |',
  ];
  const all: TrialResult[] = [];
  for (const d of ROUND3) {
    const res: TrialResult[] = [];
    const per: string[] = [];
    for (const a of attacks) {
      const mine: TrialResult[] = [];
      for (let seed = 1; seed <= seeds; seed++) mine.push(runTrial(setupTrial(d, a, seed)));
      per.push(pct(mine.reduce((t, r) => t + r.buildingsKept, 0) / mine.length));
      res.push(...mine);
    }
    all.push(...res);
    const n = res.length;
    const avg = (f: (r: TrialResult) => number): number => res.reduce((t, r) => t + f(r), 0) / n;
    rows.push(
      `| ${d.name} | ${pct(avg((r) => r.buildingsKept))} | ${pct(avg((r) => (r.hallStands ? 1 : 0)))} | ${pct(avg((r) => r.attackersKilled / Math.max(1, r.attackers)))} | ${avg((r) => r.soldiersLost).toFixed(1)} | ${Math.round(avg((r) => r.cost))} | ${per.join(' | ')} |`,
    );
  }
  const dir = resolve('docs/plans/playtest');
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, `defense-round3-${label}.md`), rows.join('\n') + '\n');
  writeFileSync(resolve(dir, `defense-round3-${label}.json`), JSON.stringify(all));
}
