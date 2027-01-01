import { describe, expect, it } from 'vitest';
import { DEFAULT_ARMS, parseArms, TEAM_COLORS } from './arms';

describe('player arms', () => {
  it('are unset before the first choice', () => {
    expect(parseArms(null)).toBeNull();
  });

  it('carry over a banner picked before arms existed', () => {
    expect(parseArms(null, 'cross-banner')).toEqual({ ...DEFAULT_ARMS, flag: 'cross-banner' });
  });

  it('read back what was saved', () => {
    const arms = {
      flag: 'tower-gonfalon',
      color: 0x2f8a46,
      pattern: 'saltire',
      symbol: 'pine',
      symbolTint: 0xb3261e,
      symbolPlace: 'pole',
      symbolSize: 1.3,
    };
    expect(parseArms(JSON.stringify(arms))).toEqual(arms);
    // Arms saved before the symbol's style existed keep the defaults for it.
    const old = parseArms(JSON.stringify({ flag: 'x', color: 0x2f8a46, symbol: 'pine' }));
    expect(old?.symbolTint).toBeNull();
    expect(old?.symbolPlace).toBe('own');
    expect(old?.symbolSize).toBe(1);
    // …and the banner's own pattern (the pattern choice came later).
    expect(old?.pattern).toBe('own');
  });

  it('fall back to the default color for one not offered (e.g. the raiders’ crimson)', () => {
    expect(parseArms(JSON.stringify({ flag: 'x', color: 0xb83a2e, symbol: 'own' }))?.color).toBe(
      DEFAULT_ARMS.color,
    );
  });

  it('do not offer the raiders’ color', () => {
    expect(TEAM_COLORS.some((c) => c.value === 0xb83a2e)).toBe(false);
  });
});
