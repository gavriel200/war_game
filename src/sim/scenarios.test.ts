import { describe, expect, it } from 'vitest';
import { createScenarioPlayer, SCENARIOS, scenarioDef } from './scenarios';
import { hallLevel } from './world';

describe('jump-in scenarios', () => {
  it('every scenario has a unique id and the fresh start needs no playing', () => {
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
    expect(createScenarioPlayer(scenarioDef('start')!).finished).toBe(true);
  });

  it('town hall II is played for real up to the hall reaching level II', { timeout: 60_000 }, () => {
    const player = createScenarioPlayer(scenarioDef('hall2')!);
    while (!player.finished) player.advance(60);
    expect(hallLevel(player.world, 0)).toBe(2);
    expect(player.seconds).toBeLessThan(20 * 60);
    expect(player.world.units.size).toBeGreaterThanOrEqual(8);
  });

  // The longer ones take a while: PACING_FULL=1 plays them too.
  it.runIf(import.meta.env['PACING_FULL'])(
    'the militia scenario ends with soldiers ready',
    { timeout: 200_000 },
    () => {
      const player = createScenarioPlayer(scenarioDef('militia')!);
      while (!player.finished) player.advance(60);
      const kinds = [...player.world.units.values()].map((u) => u.kind);
      expect(kinds.filter((k) => k === 'slinger').length).toBeGreaterThanOrEqual(2);
      expect(player.seconds).toBeLessThan(60 * 60);
    },
  );
});
