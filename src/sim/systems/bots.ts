/**
 * AI players that live in the World (World.bots): once a second each thinks (ai/woodAgeBot.ts)
 * and its orders go in as ordinary Commands for the next tick. A defense trial's town plays the
 * game this way (gathers, builds, studies) while it is attacked (user: "the AI should play the
 * game while it simulates, like build, gather"), and since the bot is plain data in the World a
 * trial replays bit for bit anywhere.
 */
import { think } from '../ai/woodAgeBot';
import { enqueueCommand } from '../commands';
import type { World } from '../world';

/** Ticks between a bot's turns (once a game second). */
const THINK_EVERY = 20;

export function botsSystem(world: World): void {
  if (world.bots.length === 0 || world.tick % THINK_EVERY !== 7) return;
  for (const bot of world.bots) for (const c of think(bot, world)) enqueueCommand(world, c);
}
