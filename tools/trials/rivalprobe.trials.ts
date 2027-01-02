/** Playtest probe (2027-01-02): why the rival town stalls. Plays the rivals game to PROBE_MIN and dumps the rival. */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { createWoodAgeBot } from '../../src/sim/ai/woodAgeBot.ts';
import { addRivalTown } from '../../src/sim/rivals.ts';
import { createScenario } from '../../src/sim/scenario.ts';
import { playerStock, storageCapacity } from '../../src/sim/storage.ts';
import { setRaids } from '../../src/sim/systems/raids.ts';
import { runTicks } from '../../src/sim/testUtils.ts';

it('rival probe', () => {
  const world = createScenario('highlands', 1);
  setRaids(world, 0, true);
  world.bots.push(createWoodAgeBot(0, { militia: true }));
  const rivalId = addRivalTown(world);
  if (rivalId === undefined) throw new Error('no rival');
  runTicks(world, Number(process.env['PROBE_MIN'] ?? 40) * 60 * 20);
  const out: string[] = [];
  const bot = world.bots.find((b) => b.player === rivalId);
  out.push(`bot ${JSON.stringify(bot).slice(0, 1500)}`);
  out.push(
    `stock ${JSON.stringify(playerStock(world, rivalId))} cap wood ${storageCapacity(world, rivalId, 'wood')} stone ${storageCapacity(world, rivalId, 'stone')}`,
  );
  out.push(`techs ${world.players[rivalId]?.techs.join(',')}`);
  for (const b of world.buildings.values())
    if (b.owner === rivalId && !b.line)
      out.push(
        `b ${b.id} ${b.kind} L${b.level} complete=${b.complete} upgrade=${JSON.stringify(b.upgrade)} research=${JSON.stringify(b.research)} queue=${b.queue.length} at ${Math.round(b.pos.x)},${Math.round(b.pos.z)}`,
      );
  for (const u of world.units.values())
    if (u.owner === rivalId) out.push(`u ${u.id} ${u.kind} ${JSON.stringify(u.task).slice(0, 160)}`);
  const n = world.nodes.get(708);
  out.push(`node708 ${JSON.stringify(n)}`);
  for (const u of world.units.values())
    if (u.owner === rivalId && u.task.kind === 'gather')
      out.push(
        `pos ${u.id} ${JSON.stringify(u.pos)} path ${JSON.stringify(u.path).slice(0, 200)} ${JSON.stringify(Object.keys(u))}`,
      );
  writeFileSync('docs/plans/playtest/rivalprobe.txt', out.join(String.fromCharCode(10)));
});
