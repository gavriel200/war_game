/**
 * A whole-game score for an AI (user, 2026-12-25: "an AI score for a whole game, not one battle"),
 * to compare settings over many seeded games: what the town built and learned, how many people it
 * has and how much it gathered, how early it reached each hall level, minus what it lost.
 *
 * Weights are plain numbers so a change shows up in the trials table; they are a yardstick for
 * comparing AI settings, not a game rule.
 */
import type { PlayerId } from '../types';
import type { World } from '../world';
import type { Milestones } from './woodAgeBot';

export interface GameLedger {
  /** Wood the town gathered (deposited) over the game. */
  woodGathered: number;
  /** Its people and buildings lost to the enemy. */
  unitsLost: number;
  buildingsLost: number;
}

export interface GameScore {
  total: number;
  parts: {
    buildings: number;
    research: number;
    people: number;
    gathered: number;
    pace: number;
    losses: number;
  };
}

export const SCORE_WEIGHTS = {
  /** Per finished building, plus per level above I. */
  building: 10,
  level: 8,
  research: 12,
  person: 4,
  /** Per 100 wood gathered. */
  wood: 2,
  /** Per hall level reached, more the earlier: weight x (minutes to spare of a 60-minute game) / 60. */
  hallLevel: 60,
  unitLost: 6,
  buildingLost: 25,
} as const;

/** Scores player `me` at the end of a game (`seconds` long). */
export function gameScore(
  world: World,
  me: PlayerId,
  ledger: GameLedger,
  milestones: Milestones,
  seconds: number,
): GameScore {
  const W = SCORE_WEIGHTS;
  let buildings = 0;
  for (const b of world.buildings.values())
    if (b.owner === me && b.complete && !b.line) buildings += W.building + (b.level - 1) * W.level;
  const research = (world.players[me]?.techs.length ?? 0) * W.research;
  let people = 0;
  for (const u of world.units.values()) if (u.owner === me) people += W.person;
  const gathered = (ledger.woodGathered / 100) * W.wood;
  const minutes = Math.max(1, seconds / 60);
  let pace = 0;
  for (const at of [milestones.hallLevel2, milestones.hallLevel3, milestones.hallLevel4])
    if (at !== undefined) pace += (W.hallLevel * Math.max(0, minutes - at / 60)) / minutes;
  const losses = ledger.unitsLost * W.unitLost + ledger.buildingsLost * W.buildingLost;
  const parts = { buildings, research, people, gathered, pace, losses: -losses };
  return { total: buildings + research + people + gathered + pace - losses, parts };
}
