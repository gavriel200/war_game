/**
 * Whole-game AI scores (sim/ai/score.ts): the scripted town played for 50 minutes with raids on,
 * under different settings, over several seeds; a table of mean scores and their parts.
 * `npm run trials -- score` (TRIALS_SEEDS, default 3).
 */
import { it } from 'vitest';
import { gameScore } from '../../src/sim/ai/score.ts';
import { createWoodAgeBot, think } from '../../src/sim/ai/woodAgeBot.ts';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { secondsToTicks } from '../../src/sim/config.ts';
import { createStartingScenario } from '../../src/sim/scenario.ts';
import { setRaids } from '../../src/sim/systems/raids.ts';
import { runTicks } from '../../src/sim/testUtils.ts';

const SETTINGS = [
  { id: 'builder only', militia: false, offense: false },
  { id: 'militia', militia: true, offense: false },
  { id: 'militia + offense', militia: true, offense: true },
] as const;

function play(seed: number, s: (typeof SETTINGS)[number], minutes: number) {
  const world = createStartingScenario(seed);
  setRaids(world, 0, true);
  const bot = createWoodAgeBot(0, { militia: s.militia, offense: s.offense });
  const ledger = { woodGathered: 0, unitsLost: 0, buildingsLost: 0 };
  for (let t = 0; t < minutes * 60; t++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    for (let k = 0; k < secondsToTicks(1); k++) {
      runTicks(world, 1);
      for (const e of world.events) {
        if (e.type === 'resourceDeposited' && e.resource === 'wood' && e.playerId === 0)
          ledger.woodGathered += e.amount;
        if (e.type === 'unitDied' && e.playerId === 0) ledger.unitsLost++;
        if (e.type === 'buildingDestroyed' && e.playerId === 0) ledger.buildingsLost++;
      }
    }
  }
  return gameScore(world, 0, ledger, bot.milestones, minutes * 60);
}

it('scores the scripted town under each setting', () => {
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 3);
  const minutes = Number(process.env['TRIALS_MINUTES'] ?? 50);
  const lines = ['setting            | total | buildings | research | people | gathered | pace | losses'];
  for (const s of SETTINGS) {
    const scores = Array.from({ length: seeds }, (_, i) => play(i + 1, s, minutes));
    const mean = (f: (x: (typeof scores)[number]) => number): string =>
      String(Math.round(scores.reduce((a, x) => a + f(x), 0) / scores.length)).padStart(5);
    lines.push(
      `${s.id.padEnd(18)} | ${mean((x) => x.total)} | ${mean((x) => x.parts.buildings)}     | ${mean((x) => x.parts.research)}    | ${mean((x) => x.parts.people)}  | ${mean((x) => x.parts.gathered)}    | ${mean((x) => x.parts.pace)} | ${mean((x) => x.parts.losses)}`,
    );
  }
  process.stdout.write(`\n${lines.join('\n')}\n`);
});
