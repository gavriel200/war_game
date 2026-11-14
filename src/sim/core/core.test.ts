import { describe, expect, it } from 'vitest';
import { fbm2, valueNoise2 } from './noise';
import { createRng, rngFloat, rngInt } from './rng';

describe('rng', () => {
  it('is reproducible for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(rngFloat(a)).toBe(rngFloat(b));
  });

  it('differs between seeds', () => {
    expect(rngFloat(createRng(1))).not.toBe(rngFloat(createRng(2)));
  });

  it('stays within range', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const f = rngFloat(rng);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const n = rngInt(rng, 3, 6);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThan(6);
    }
  });
});

describe('noise', () => {
  it('is deterministic and bounded', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.37 - 30;
      const z = i * 0.91 + 12;
      const v = fbm2(x, z, 5, 4);
      expect(v).toBe(fbm2(x, z, 5, 4));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('is continuous', () => {
    expect(Math.abs(valueNoise2(3.5, 2.5, 1) - valueNoise2(3.5001, 2.5, 1))).toBeLessThan(0.01);
  });
});
