import { describe, expect, it } from 'vitest';
import { formatGameTime, unitKindName } from './describe';
import { villagerName } from './names';

describe('describe', () => {
  it('names units', () => {
    expect(unitKindName('worker')).toBe('Worker');
    expect(unitKindName('worker', 3)).toBe('Workers');
  });

  it('formats time', () => {
    expect(formatGameTime(0)).toBe('0:00');
    expect(formatGameTime(125.9)).toBe('2:05');
  });

  it('gives villagers stable names', () => {
    expect(villagerName(4, 1)).toBe(villagerName(4, 1));
    const names = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((id) => villagerName(id, 1)));
    expect(names.size).toBe(8);
  });
});
