import { describe, expect, it } from 'vitest';
import { GRAPHICS_QUALITIES, isGraphicsQuality, QUALITY_SETTINGS } from './graphicsQuality';

describe('graphics presets', () => {
  it('each step down costs less: fewer samples, nearer far figures, never sharper', () => {
    for (let i = 1; i < GRAPHICS_QUALITIES.length; i++) {
      const better = QUALITY_SETTINGS[GRAPHICS_QUALITIES[i - 1] ?? 'high'];
      const worse = QUALITY_SETTINGS[GRAPHICS_QUALITIES[i] ?? 'low'];
      expect(worse.samples).toBeLessThan(better.samples);
      expect(worse.farEnter).toBeLessThan(better.farEnter);
      expect(worse.resolution).toBeLessThanOrEqual(better.resolution);
    }
    for (const q of GRAPHICS_QUALITIES)
      expect(QUALITY_SETTINGS[q].farLeave).toBeLessThan(QUALITY_SETTINGS[q].farEnter);
  });

  it('reads only known names', () => {
    expect(isGraphicsQuality('medium')).toBe(true);
    expect(isGraphicsQuality('ultra')).toBe(false);
    expect(isGraphicsQuality(null)).toBe(false);
  });
});
