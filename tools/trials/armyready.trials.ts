import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { createWoodAgeBot, think } from '../../src/sim/ai/woodAgeBot.ts';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { secondsToTicks } from '../../src/sim/config.ts';
import { createStartingScenario } from '../../src/sim/scenario.ts';
import { runTicks } from '../../src/sim/testUtils.ts';

it('army ready', () => {
  const out: string[] = [];
  for (const seed of [1, 2, 3]) {
    const world = createStartingScenario(seed);
    world.raids.on = false;
    const bot = createWoodAgeBot(0, { militia: true });
    for (let s = 0; s < 3000 && bot.milestones.armyReady === undefined; s++) {
      for (const c of think(bot, world)) enqueueCommand(world, c);
      runTicks(world, secondsToTicks(1));
    }
    out.push(`${seed} ${JSON.stringify(bot.milestones)}`);
  }
  writeFileSync('docs/plans/playtest/armyready.txt', out.join(String.fromCharCode(10)));
});
