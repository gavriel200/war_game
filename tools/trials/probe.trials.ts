/** Playtest probe (2027-01-02): play to PROBE_MIN and print every soldier's task and where its target is. */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { createWoodAgeBot, think } from '../../src/sim/ai/woodAgeBot.ts';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { createStartingScenario } from '../../src/sim/scenario.ts';
import { setRaids } from '../../src/sim/systems/raids.ts';
import { runTicks } from '../../src/sim/testUtils.ts';

it('probe', () => {
  const world = createStartingScenario(Number(process.env['TRIALS_SEED'] ?? 1));
  setRaids(world, 0, true);
  const bot = createWoodAgeBot(0, { militia: true });
  const until = Number(process.env['PROBE_MIN'] ?? 47) * 60;
  for (let s = 0; s < until; s++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    runTicks(world, 20);
    for (const e of world.events)
      if (e.type === 'resourceDeposited' && e.resource === 'wood' && e.playerId === 0) bot.woodGathered += e.amount;
  }
  const out: string[] = [];
  for (const u of world.units.values()) {
    if (u.kind === 'worker' || u.kind === 'miner' || u.kind === 'builder') continue;
    const t = u.task as unknown as Record<string, unknown>;
    const target = typeof t['targetId'] === 'number' ? (world.units.get(t['targetId']) ?? world.buildings.get(t['targetId'])) : undefined;
    out.push([u.owner, u.kind, u.id, JSON.stringify(u.pos), JSON.stringify(t).slice(0, 200), target ? `target ${(target as {kind:string}).kind} owner ${target.owner} at ${JSON.stringify(target.pos)}` : ''].join(' '));
  }
  writeFileSync('docs/plans/playtest/probe.txt', out.join(String.fromCharCode(10)));
});
