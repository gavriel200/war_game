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
    const arms = { flag: 'tower-gonfalon', color: 0x2f8a46, symbol: 'pine' };
    expect(parseArms(JSON.stringify(arms))).toEqual(arms);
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
