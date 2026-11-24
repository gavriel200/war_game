import { describe, expect, it } from 'vitest';
import { IncomeTracker } from './income';

describe('IncomeTracker', () => {
  it('counts the last minute of deliveries per resource', () => {
    const t = new IncomeTracker();
    t.add(100, 'wood', 10);
    t.add(130, 'wood', 10);
    t.add(150, 'stone', 6);
    expect(t.perMinute(155)).toEqual({ wood: 20, stone: 6, gold: 0 });
    // A minute later the first two have dropped out.
    expect(t.perMinute(195)).toEqual({ wood: 0, stone: 6, gold: 0 });
  });

  it('scales a short start to a minute', () => {
    const t = new IncomeTracker();
    t.add(5, 'wood', 10);
    t.add(15, 'wood', 10);
    // 20 wood in the first 20 s: 60 a minute.
    expect(t.perMinute(20).wood).toBe(60);
  });
});
