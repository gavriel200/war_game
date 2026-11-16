import { describe, expect, it } from 'vitest';
import { createTestWorld } from '../sim/testUtils';
import { spawnUnit } from '../sim/world';
import { ControlGroups, DOUBLE_TAP_SECONDS } from './controlGroups';

describe('control groups', () => {
  it('saves, adds to and reads back groups, dropping units that are gone', () => {
    const world = createTestWorld();
    const [a, b, c] = [0, 1, 2].map((i) => spawnUnit(world, 'worker', 0, { x: i, z: 6 }).id);
    const groups = new ControlGroups();
    groups.set(1, [a!, b!]);
    groups.add(1, [b!, c!]);
    expect(groups.get(1, world)).toEqual([a, b, c]);
    world.units.delete(b!);
    expect(groups.get(1, world)).toEqual([a, c]);
    expect(groups.summary(world)).toEqual([{ n: 1, count: 2 }]);
    groups.set(1, []);
    expect(groups.summary(world)).toEqual([]);
  });

  it('a quick second tap on the same number is a double tap', () => {
    const groups = new ControlGroups();
    expect(groups.tap(2, 10)).toBe(false);
    expect(groups.tap(2, 10 + DOUBLE_TAP_SECONDS / 2)).toBe(true);
    // A third tap starts over; a slow one or another number isn't a double.
    expect(groups.tap(2, 10.3)).toBe(false);
    expect(groups.tap(3, 10.35)).toBe(false);
    expect(groups.tap(3, 11)).toBe(false);
  });
});
