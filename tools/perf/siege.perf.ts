/**
 * A siege at load (`npm run perf -- siege`): the walled siege scenario (the
 * scripted player builds it, ~5 min) plus 300 stress units, raiders breaking
 * in. This is where unreachable goals pile up (people behind walls), so it
 * guards the path search's cut-off handling. Set SIEGE_SNAP=<file> to save
 * the built town once and reuse it on later runs.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { it } from 'vitest';
import { createScenarioPlayer, scenarioDef } from '../../src/sim/scenarios';
import { beginTick, stepWorld, SYSTEMS } from '../../src/sim/simulation';
import { addStressLoad } from '../../src/sim/stress';
import type { World } from '../../src/sim/world';

function siegeTown(): World {
  const snap = process.env['SIEGE_SNAP'];
  if (snap && existsSync(snap)) return deserialize(readFileSync(snap)) as World;
  const def = scenarioDef('siege');
  if (!def) throw new Error('no siege scenario');
  const player = createScenarioPlayer(def, 1);
  while (!player.finished) player.advance(60);
  if (snap) writeFileSync(snap, serialize(player.world));
  return player.world;
}

it('siege +300 stress units, raiders breaking in', () => {
  const world = siegeTown();
  addStressLoad(world, 300, 0);
  for (let i = 0; i < 400; i++) stepWorld(world);
  const ticks = 200;
  const totals = new Map<string, number>();
  const start = performance.now();
  for (let t = 0; t < ticks; t++) {
    beginTick(world);
    for (const [name, run] of SYSTEMS) {
      const s = performance.now();
      run(world);
      totals.set(name, (totals.get(name) ?? 0) + performance.now() - s);
    }
    world.tick += 1;
  }
  const top = [...totals]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, ms]) => `${name} ${(ms / ticks).toFixed(2)}`)
    .join(', ');
  const ms = (performance.now() - start) / ticks;
  console.log(`[sim] siege +300: ${world.units.size} units, ${ms.toFixed(2)} ms/tick (${top})`);
});
