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
import { createWoodAgeBot, type Milestones, think, type WoodAgeBot } from './ai/woodAgeBot';
import { enqueueCommand } from './commands';
import { secondsToTicks } from './config';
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
  // Seeds 1-3 (2026-11-21): lodge ~5:20, Builder's Yard ~7:00, hall II ~13:00, Quarrying ~20:00,
  // hall III ~28:00, Masonry ~40:00, hall IV ~45:00, ~10,000 wood. A person: x1.3-1.5.
  lodge: [60, 420],
  firstResearch: [120, 420],
  builderYard: [240, 720],
  hallLevel2: [600, 1080],
  quarrying: [900, 1620],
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
      for (const [key, [from, to]] of Object.entries(WINDOWS)) {
        const t = m[key as keyof Milestones];
        expect(t, `${key} reached`).toBeDefined();
        expect(t, `${key} not before ${clock(from)}`).toBeGreaterThanOrEqual(from);
        expect(t, `${key} by ${clock(to)}`).toBeLessThanOrEqual(to);
      }
    });
  }
});
