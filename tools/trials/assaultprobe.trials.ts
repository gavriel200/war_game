/** Playtest probe (2027-01-02): the strike on the enemy village, logged every 15 s. */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { createWoodAgeBot, think } from '../../src/sim/ai/woodAgeBot.ts';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { UNIT_DEFS } from '../../src/sim/config.ts';
import { addHerds, createStartingScenario } from '../../src/sim/scenario.ts';
import { stepWorld } from '../../src/sim/simulation.ts';
import { addEnemyVillage, villageHall } from '../../src/sim/systems/raids.ts';

it('assault probe', () => {
  const world = createStartingScenario(1);
  addHerds(world);
  addEnemyVillage(world);
  const bot = createWoodAgeBot(0, { militia: true, offense: true });
  const out: string[] = [];
  let struck = -1;
  for (let s = 0; s < 75 * 60; s++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    for (let t = 0; t < 20; t++) stepWorld(world);
    if (bot.strike && struck < 0) struck = s;
    if (struck < 0 || (s - struck) % 15 !== 0) continue;
    const v = villageHall(world);
    const tasks = new Map<string, number>();
    for (const id of bot.strike?.ids ?? []) {
      const u = world.units.get(id);
      const k = u
        ? `${u.task.kind}${u.task.kind === 'attack' ? ':' + (world.buildings.get(u.task.targetId)?.kind ?? world.units.get(u.task.targetId)?.kind ?? '?') : ''}`
        : 'dead';
      tasks.set(k, (tasks.get(k) ?? 0) + 1);
    }
    const mine = [...world.units.values()].filter(
      (u) =>
        u.owner === 0 && UNIT_DEFS[u.kind].damage > 0 && !['worker', 'miner', 'builder'].includes(u.kind),
    );
    const theirs = v
      ? [...world.units.values()].filter((u) => u.owner === v.owner && UNIT_DEFS[u.kind].damage > 0)
      : [];
    const vb = v
      ? [...world.buildings.values()].filter((b) => b.owner === v.owner).map((b) => `${b.kind}:${b.damage}`)
      : [];
    out.push(
      `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} strike ${bot.strike ? `${bot.strike.ids.length} power ${Math.round(bot.strike.power)}` : 'none'} | ${[...tasks].map(([k, n]) => `${k} ${n}`).join(', ')} | mine ${mine.length} theirs ${theirs.length} | ${vb.join(' ')}`,
    );
    if (s - struck > 15 * 60) break;
  }
  writeFileSync('docs/plans/playtest/assaultprobe.txt', out.join(String.fromCharCode(10)));
});
