/**
 * When a new game's first raid comes (user, 2026-12-27: "chosen in the new-game settings"): off,
 * early, normal or late, remembered in this browser for the next new game.
 */
import type { RaidTiming } from '../sim/config';

export type RaidChoice = 'off' | RaidTiming;

export const RAID_CHOICES: readonly { id: RaidChoice; label: string; tip: string }[] = [
  { id: 'off', label: 'Off', tip: 'No raids: build in peace (rivals may still come)' },
  { id: 'early', label: 'Early', tip: 'The first band at about 15–20 minutes' },
  { id: 'normal', label: 'Normal', tip: 'The first band at about 39–45 minutes' },
  { id: 'late', label: 'Late', tip: 'The first band at about 60–70 minutes' },
];

const KEY = 'war-game.raids';

export function isRaidChoice(v: unknown): v is RaidChoice {
  return RAID_CHOICES.some((c) => c.id === v);
}

export function loadRaidChoice(): RaidChoice {
  try {
    const v = localStorage.getItem(KEY);
    return isRaidChoice(v) ? v : 'normal';
  } catch {
    return 'normal';
  }
}

export function saveRaidChoice(choice: RaidChoice): void {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // Private mode or blocked storage: the choice just isn't remembered.
  }
}
