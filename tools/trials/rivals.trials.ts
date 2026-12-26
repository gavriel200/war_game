/**
 * A rival-town game, played headless: your town (the scripted brain) and one warlike rival
 * (sim/rivals.ts) on the Highlands, raids on. Prints when each reaches its hall levels, when the
 * rival's strikes set out and at whom, and both whole-game scores. `npm run trials -- rivals`.
 */
import { it } from 'vitest';
import { gameScore } from '../../src/sim/ai/score.ts';
import { createWoodAgeBot } from '../../src/sim/ai/woodAgeBot.ts';
import { addRivalTown } from '../../src/sim/rivals.ts';
import { createScenario } from '../../src/sim/scenario.ts';
import { setRaids } from '../../src/sim/systems/raids.ts';
import { runTicks } from '../../src/sim/testUtils.ts';

it('plays a game against a warlike rival', () => {
  const minutes = Number(process.env['TRIALS_MINUTES'] ?? 55);
  const world = createScenario('highlands', Number(process.env['TRIALS_SEED'] ?? 1));
  setRaids(world, 0, true);
  const me = createWoodAgeBot(0, { militia: true });
  world.bots.push(me);
  const rivalId = addRivalTown(world);
  if (rivalId === undefined) throw new Error('no room for a rival');
  const rival = world.bots.find((b) => b.player === rivalId);
  const log: string[] = [];
  const ledgers = new Map([0, rivalId].map((p) => [p, { woodGathered: 0, unitsLost: 0, buildingsLost: 0 }]));
  let striking = false;
  for (let s = 0; s < minutes * 60; s++) {
    for (let t = 0; t < 20; t++) {
      runTicks(world, 1);
      for (const e of world.events) {
        if (e.type === 'resourceDeposited' && e.resource === 'wood') {
          const l = ledgers.get(e.playerId);
          if (l) l.woodGathered += e.amount;
        }
        if (e.type === 'unitDied') {
          const l = ledgers.get(e.playerId);
          if (l) l.unitsLost++;
        }
        if (e.type === 'buildingDestroyed') {
          const l = ledgers.get(e.playerId);
          if (l) l.buildingsLost++;
          log.push(
            `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} ${world.players[e.playerId]?.name} lost a ${e.kind}`,
          );
        }
        if (e.type === 'relationChanged' || e.type === 'peaceOffered')
          log.push(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} ${JSON.stringify(e)}`);
      }
    }
    if (rival?.strike && !striking)
      log.push(
        `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} the rival strikes (${rival.strike.ids.length} soldiers)`,
      );
    striking = rival?.strike !== null && rival?.strike !== undefined;
  }
  const score = (p: number, bot: typeof me | undefined) =>
    bot
      ? Math.round(
          gameScore(
            world,
            p,
            ledgers.get(p) ?? { woodGathered: 0, unitsLost: 0, buildingsLost: 0 },
            bot.milestones,
            minutes * 60,
          ).total,
        )
      : 0;
  process.stdout.write(
    `\n${log.join('\n')}\nmilestones you: ${JSON.stringify(me.milestones)}\nmilestones rival: ${JSON.stringify(rival?.milestones)}\nscores: you ${score(0, me)}, rival ${score(rivalId, rival)}\n`,
  );
});
