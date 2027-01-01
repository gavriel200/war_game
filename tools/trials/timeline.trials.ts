/**
 * The playtest timeline (2027-01-02): the scripted town plays a whole game (militia on, raids on
 * unless TRIALS_RAIDS=0) and every minute logs its stock against storage, what was gathered,
 * people by job (idle and waiting counted apart), topics under study and buildings. The balance
 * pass reads it to find idle time, piled-up stock and slow research.
 * `npm run trials -- timeline` (TRIALS_SEEDS, default 1; TRIALS_MINUTES, default 60).
 * Writes docs/plans/playtest/timeline-seed<N>.md.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { it } from 'vitest';
import { createWoodAgeBot, think } from '../../src/sim/ai/woodAgeBot.ts';
import { enqueueCommand } from '../../src/sim/commands.ts';
import { secondsToTicks } from '../../src/sim/config.ts';
import { addHerds, createStartingScenario } from '../../src/sim/scenario.ts';
import { storageCapacity, storedTotal } from '../../src/sim/storage.ts';
import { setRaids } from '../../src/sim/systems/raids.ts';
import { runTicks } from '../../src/sim/testUtils.ts';
import type { ResourceType } from '../../src/sim/types.ts';
import { jobOf } from '../../src/ui/workforce.ts';

const RES: readonly ResourceType[] = ['wood', 'stone', 'gold'];
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function play(seed: number, minutes: number, raids: boolean): string[] {
  const world = createStartingScenario(seed);
  setRaids(world, 0, raids);
  addHerds(world);
  const bot = createWoodAgeBot(0, { militia: true });
  const rows: string[] = [
    `# Timeline, seed ${seed} (${minutes} min, raids ${raids ? 'on' : 'off'})`,
    '',
    'Per minute: stock/room, gathered that minute, people (idle, waiting at a node), jobs, study, events.',
    '',
    '| t | wood | stone | gold | +w/+s/+g | pop | idle | wait | jobs | studying | events |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  const got: Record<ResourceType, number> = { wood: 0, stone: 0, gold: 0 };
  const events: string[] = [];
  const idleSum = { idle: 0, samples: 0 };
  for (let s = 0; s < minutes * 60; s++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    for (let t = 0; t < secondsToTicks(1); t++) {
      runTicks(world, 1);
      for (const e of world.events) {
        if (e.type === 'resourceDeposited' && e.playerId === 0) {
          got[e.resource] += e.amount;
          if (e.resource === 'wood') bot.woodGathered += e.amount;
        }
        if (e.type === 'researchComplete' && e.playerId === 0) events.push(`✓${e.tech}`);
        if (e.type === 'upgradeComplete' && e.playerId === 0) {
          const b = world.buildings.get(e.buildingId);
          events.push(`↑${b?.kind ?? '?'} ${e.level}`);
        }
        if (e.type === 'buildingDestroyed' && e.playerId === 0) events.push(`✗${e.kind}`);
        if (e.type === 'unitDied' && e.playerId === 0) events.push('†');
      }
    }
    for (const b of world.buildings.values())
      if (b.owner === 0 && b.complete && !b.line && !seen.has(b.id)) {
        seen.add(b.id);
        events.push(`+${b.kind}`);
      }
    if (s % 10 === 0) {
      let idle = 0;
      for (const u of world.units.values()) if (u.owner === 0 && u.task.kind === 'idle') idle++;
      idleSum.idle += idle;
      idleSum.samples++;
    }
    if (s % 60 !== 59) continue;
    const jobs = new Map<string, number>();
    let pop = 0;
    let idle = 0;
    let wait = 0;
    for (const u of world.units.values()) {
      if (u.owner !== 0) continue;
      pop++;
      const j = `${u.kind === 'worker' ? '' : u.kind + ':'}${jobOf(u)}`;
      jobs.set(j, (jobs.get(j) ?? 0) + 1);
      if (u.task.kind === 'idle') idle++;
      if (u.task.kind === 'gather' && u.task.waiting) wait++;
    }
    const studying: string[] = [];
    for (const b of world.buildings.values())
      if (b.owner === 0) for (const r of b.research) studying.push(r.tech);
    const stock = RES.map((r) => `${storedTotal(world, 0, r)}/${storageCapacity(world, 0, r)}`);
    const jobText = [...jobs.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${v}`)
      .join(', ');
    rows.push(
      `| ${clock(s + 1)} | ${stock.join(' | ')} | ${got.wood}/${got.stone}/${got.gold} | ${pop} | ${idle} | ${wait} | ${jobText} | ${studying.join(', ')} | ${events.join(' ')} |`,
    );
    got.wood = got.stone = got.gold = 0;
    events.length = 0;
  }
  rows.push(
    '',
    `Mean idle people (10 s samples): ${(idleSum.idle / Math.max(1, idleSum.samples)).toFixed(1)}`,
  );
  rows.push(`Milestones: ${JSON.stringify(bot.milestones)}`);
  return rows;
}
const seen = new Set<number>();

it('plays and writes the timeline', () => {
  const seeds = Number(process.env['TRIALS_SEEDS'] ?? 1);
  const minutes = Number(process.env['TRIALS_MINUTES'] ?? 60);
  const raids = process.env['TRIALS_RAIDS'] !== '0';
  const dir = resolve('docs/plans/playtest');
  mkdirSync(dir, { recursive: true });
  for (let seed = 1; seed <= seeds; seed++) {
    seen.clear();
    writeFileSync(resolve(dir, `timeline-seed${seed}.md`), play(seed, minutes, raids).join('\n') + '\n');
  }
});
