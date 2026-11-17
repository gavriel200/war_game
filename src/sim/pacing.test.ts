/**
 * Pacing: a scripted opening (sim/ai/openingBot.ts) plays the starter map
 * and the key moments must land inside target windows. The bot plays
 * briskly, with no idle time, so a person gets there later. If a balance
 * change moves a moment out of its window, either the change or the
 * window (docs/GAME_DESIGN.md, "Pacing") needs rethinking.
 */
import { describe, expect, it } from 'vitest';
import { createOpeningBot, type Milestones, think } from './ai/openingBot';
import { enqueueCommand } from './commands';
import { secondsToTicks } from './config';
import { createStartingScenario } from './scenario';
import { runTicks } from './testUtils';

function playOpening(seed: number, minutes: number): Milestones {
  const world = createStartingScenario(seed);
  const bot = createOpeningBot(world, 0);
  for (let s = 0; s < minutes * 60; s++) {
    for (const c of think(bot, world)) enqueueCommand(world, c);
    runTicks(world, secondsToTicks(1));
  }
  return bot.milestones;
}

/** Target windows (s of game time) for the scripted opening. */
const WINDOWS: Record<keyof Milestones, [number, number]> = {
  // The game starts with a Wood Store.
  woodStore: [0, 5],
  workshop: [120, 330],
  mineStore: [80, 330],
  firstMiner: [120, 390],
  firstNewWorker: [200, 540],
  firstResearch: [300, 720],
  hallLevel2: [420, 1080],
};

describe('pacing', () => {
  for (const seed of [1, 2]) {
    it(`the opening lands in its time windows (seed ${seed})`, { timeout: 30_000 }, () => {
      const m = playOpening(seed, 20);
      for (const [key, [from, to]] of Object.entries(WINDOWS)) {
        const t = m[key as keyof Milestones];
        expect(t, `${key} reached`).toBeDefined();
        expect(t, `${key} not before ${from} s`).toBeGreaterThanOrEqual(from);
        expect(t, `${key} by ${to} s`).toBeLessThanOrEqual(to);
      }
    });
  }
});
