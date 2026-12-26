/**
 * Pacing: a scripted player (sim/ai/woodAgeBot.ts) plays the whole Wood Age
 * on the starter map, and its key moments must land inside target windows
 * (docs/GAME_DESIGN.md, "Pacing"). The bot plays briskly with no idle
 * time, so a person gets there later. If a balance change moves a moment
 * out of its window, either the change or the window needs rethinking.
 *
 * Set PACING_LOG=1 to print the timeline (the "simulation" the balance is
 * tuned with).
 */
import { describe, expect, it } from 'vitest';
import { ARMY_READY, createWoodAgeBot, type Milestones, think, type WoodAgeBot } from './ai/woodAgeBot';
import { enqueueCommand } from './commands';
import { RAIDS, secondsToTicks } from './config';
import { createStartingScenario } from './scenario';
import { runTicks } from './testUtils';
import type { World } from './world';

function playWoodAge(seed: number, minutes: number): { bot: WoodAgeBot; world: World } {
  const world = createStartingScenario(seed);
  const bot = createWoodAgeBot(0);
  for (let s = 0; s < minutes * 60; s++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    for (let t = 0; t < secondsToTicks(1); t++) {
      runTicks(world, 1);
      for (const e of world.events)
        if (e.type === 'resourceDeposited' && e.resource === 'wood') bot.woodGathered += e.amount;
    }
    if (bot.milestones.hallLevel4 !== undefined) break;
  }
  return { bot, world };
}

/** Target windows (s of game time) for the scripted player. */
const WINDOWS: Partial<Record<keyof Milestones, [number, number]>> = {
  // Seeds 1-3 (2026-11-21): woodcutters' hall ~5:20, Builder's Yard ~7:00, hall II ~13:00, Quarrying ~20:00,
  // hall III ~28:00, Masonry ~40:00, hall IV ~45:00, ~10,000 wood. A person: x1.3-1.5.
  woodHall: [60, 420],
  firstResearch: [120, 420],
  builderYard: [240, 720],
  hallLevel2: [600, 1080],
  quarrying: [900, 1680], // +60 s: sites wait for every material (2026-12-26)
  workshop: [1020, 1740],
  hallLevel3: [1440, 2100],
  hallLevel4: [2340, 3300],
};

const clock = (s: number | undefined): string =>
  s === undefined ? '—' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

describe('pacing', () => {
  // One seed in the regular suite (a whole era takes a while); PACING_FULL=1 plays more.
  const seeds = import.meta.env['PACING_FULL'] ? [1, 2, 3] : [1];
  for (const seed of seeds) {
    it(`the Wood Age lands in its time windows (seed ${seed})`, { timeout: 120_000 }, () => {
      const { bot, world } = playWoodAge(seed, 80);
      const m = bot.milestones;
      if (import.meta.env['PACING_LOG']) {
        const lines = Object.entries(m).map(([k, v]) => `  ${k.padEnd(14)} ${clock(v)}`);
        const people = [...world.units.values()].filter((u) => u.owner === 0).length;
        console.warn(
          `seed ${seed}:\n${lines.join('\n')}\n  wood gathered  ${bot.woodGathered}\n  people at end  ${people}`,
        );
      }
      // The scripted town is a town: roads, a wall with gates, a lodge by the woods, stores near the hall.
      const mine = [...world.buildings.values()].filter((b) => b.owner === 0);
      const town = {
        fences: world.structures.filter((st) => st.kind === 'fence' && st.owner === 0).length,
        trenches: world.structures.filter((st) => st.kind === 'trench' && st.owner === 0).length,
        gates: mine.filter((b) => b.kind === 'gate').length,
        towers: mine.filter((b) => b.kind === 'watchtower').length,
        ranch: mine.filter((b) => b.kind === 'ranch').length,
        roads: world.ground.surface.filter((c) => c === 2).length,
      };
      if (import.meta.env['PACING_LOG']) console.warn(`town: ${JSON.stringify(town)}`);
      expect(town.roads, 'roads laid').toBeGreaterThan(0);
      expect(town.fences, 'a wall round the town').toBeGreaterThan(0);
      expect(town.gates, 'gates in the wall').toBeGreaterThan(0);
      const hallPos = mine.find((b) => b.kind === 'townHall')?.pos ?? { x: 0, z: 0 };
      for (const b of mine.filter((x) => x.kind === 'storehouse'))
        expect(
          Math.sqrt((b.pos.x - hallPos.x) ** 2 + (b.pos.z - hallPos.z) ** 2),
          'store near the hall',
        ).toBeLessThan(26);
      for (const [key, [from, to]] of Object.entries(WINDOWS)) {
        const t = m[key as keyof Milestones];
        expect(t, `${key} reached`).toBeDefined();
        expect(t, `${key} not before ${clock(from)}`).toBeGreaterThanOrEqual(from);
        expect(t, `${key} by ${clock(to)}`).toBeLessThanOrEqual(to);
      }
    });
  }

  // The first raid comes a few minutes after the best play has an army (RAIDS.firstSeconds): the
  // militia bot, playing briskly with raids off, must have ARMY_READY fighters before it opens.
  it('the best play has an army before the first raid can come', { timeout: 120_000 }, () => {
    const world = createStartingScenario(1);
    world.raids.on = false;
    const bot = createWoodAgeBot(0, { militia: true });
    for (let s = 0; s < RAIDS.firstSeconds[0] && bot.milestones.armyReady === undefined; s++) {
      for (const c of think(bot, world)) enqueueCommand(world, c);
      runTicks(world, secondsToTicks(1));
    }
    const ready = bot.milestones.armyReady;
    expect(ready, `${ARMY_READY} fighters before ${clock(RAIDS.firstSeconds[0])}`).toBeDefined();
    // Some slack, but not so much that the raid stops mattering.
    expect(ready ?? 0).toBeGreaterThan(RAIDS.firstSeconds[0] - 15 * 60);
  });
});
