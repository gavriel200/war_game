/**
 * Sim cost at load (`npm run perf`): a started town plus N stress units,
 * timed per system. Headless, so it measures the simulation alone; the
 * render side is measured in the browser (debug overlay, `?stress=N`).
 * With PERF_PROFILE=<dir> set, each size also writes a .cpuprofile there
 * (open it in Chrome DevTools > Performance).
 */
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { join } from 'node:path';
import { describe, it } from 'vitest';
import { createStartingScenario } from '../../src/sim/scenario';
import { beginTick, stepWorld, SYSTEMS } from '../../src/sim/simulation';
import { addStressLoad } from '../../src/sim/stress';
import { addEnemyVillage } from '../../src/sim/systems/raids';
import type { World } from '../../src/sim/world';

const SIZES = [100, 300, 1000];
/** Game seconds played before measuring (the armies are marching and fighting by then). */
const WARM_SECONDS = 20;

function stressWorld(n: number): World {
  const world = createStartingScenario(1);
  addEnemyVillage(world);
  addStressLoad(world, n, 0);
  for (let i = 0; i < WARM_SECONDS * 20; i++) stepWorld(world);
  return world;
}

/** Prints how one tick's time splits over the systems (averaged over `ticks`). */
function profile(world: World, ticks: number): string {
  const totals = new Map<string, number>();
  for (let t = 0; t < ticks; t++) {
    beginTick(world);
    for (const [name, run] of SYSTEMS) {
      const start = performance.now();
      run(world);
      totals.set(name, (totals.get(name) ?? 0) + performance.now() - start);
    }
    world.tick += 1;
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  const top = [...totals]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, ms]) => `${name} ${(ms / ticks).toFixed(2)}`)
    .join(', ');
  return `${(sum / ticks).toFixed(2)} ms/tick (${top})`;
}

/** Runs `ticks` more ticks under the V8 profiler and saves the profile. */
async function cpuProfile(world: World, ticks: number, file: string): Promise<void> {
  const session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.start');
  for (let t = 0; t < ticks; t++) stepWorld(world);
  const { profile } = await session.post('Profiler.stop');
  writeFileSync(file, JSON.stringify(profile));
  session.disconnect();
}

describe('sim at load', () => {
  for (const n of SIZES) {
    it(`${n} stress units`, async () => {
      const world = stressWorld(n);
      console.log(`[sim] +${n}: ${world.units.size} units, ${profile(world, 100)}`);
      const dir = process.env['PERF_PROFILE'];
      if (dir) await cpuProfile(world, 200, join(dir, `sim-${n}.cpuprofile`));
    });
  }
});
