import { describe, expect, it } from 'vitest';
import { PLAYER_COLOR } from './placement';
import { createScenario } from './scenario';

describe("the player's color (chosen at a new game)", () => {
  it('is the default blue unless chosen', () => {
    expect(createScenario('starter', 1).players[0]?.color).toBe(PLAYER_COLOR);
  });

  it('is the chosen color on every map', () => {
    for (const layout of ['starter', 'highlands'] as const)
      expect(createScenario(layout, 1, 0x2f8a46).players[0]?.color).toBe(0x2f8a46);
  });
});
