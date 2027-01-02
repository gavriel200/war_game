/**
 * What-if balance runs (playtest 2027-01-02): the scripted town plays the same game with one
 * number changed (only in this run) and its milestones are compared with the unchanged game.
 * Writes docs/plans/playtest/whatif.md. `npm run trials -- whatif` (TRIALS_SEEDS, default 2).
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { createWoodAgeBot, think } from '../../src/sim/ai/woodAgeBot.ts';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { BUILDING_DEFS, secondsToTicks } from '../../src/sim/config.ts';
import { addHerds, createStartingScenario } from '../../src/sim/scenario.ts';
import { runTicks } from '../../src/sim/testUtils.ts';

type Milestones = Record<string, number>;

function play(seed: number): Milestones {
  const world = createStartingScenario(seed);
  world.raids.on = false;
  addHerds(world);
  const bot = createWoodAgeBot(0, { militia: true });
  for (let s = 0; s < 55 * 60 && bot.milestones.hallLevel4 === undefined; s++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    for (let t = 0; t < secondsToTicks(1); t++) {
      runTicks(world, 1);
      for (const e of world.events)
        if (e.type === 'resourceDeposited' && e.resource === 'wood' && e.playerId === 0)
          bot.woodGathered += e.amount;
    }
  }
  return bot.milestones as Milestones;
}

const hall = BUILDING_DEFS.townHall as { population: number };
const CASES: [string, () => void, () => void][] = [
  ['as now (hall houses 8)', () => {}, () => {}],
  ['hall houses 10', () => (hall.population = 10), () => (hall.population = 8)],
  ['hall houses 12', () => (hall.population = 12), () => (hall.population = 8)],
];
const KEYS = [
  'people10',
  'hallLevel2',
  'quarrying',
  'people20',
  'hallLevel3',
  'armyReady',
  'masonry',
  'hallLevel4',
];
const clock = (s: number | undefined): string =>
  s === undefined ? '–' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

it('what-if runs', () => {
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 2);
  const rows = [
    `# What-if: early housing (${seeds} seeds, the scripted town, raids off; mean game time)`,
    '',
    `| Case | ${KEYS.join(' | ')} |`,
    `| --- | ${KEYS.map(() => '---').join(' | ')} |`,
  ];
  for (const [name, set, reset] of CASES) {
    set();
    const runs = Array.from({ length: seeds }, (_, i) => play(i + 1));
    reset();
    const mean = (k: string): number | undefined => {
      const xs = runs.map((r) => r[k]).filter((x): x is number => x !== undefined);
      return xs.length === runs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined;
    };
    rows.push(`| ${name} | ${KEYS.map((k) => clock(mean(k))).join(' | ')} |`);
  }
  writeFileSync('docs/plans/playtest/whatif.md', rows.join('\n') + '\n');
});
