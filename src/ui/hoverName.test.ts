import { describe, expect, it } from 'vitest';
import { createTestWorld } from '../sim/testUtils';
import { addPlayer, spawnBuilding, spawnUnit } from '../sim/world';
import { hoverName } from './hoverName';

describe('hover names', () => {
  it('names a person with what they are and do, a building with its level, an enemy with its side', () => {
    const world = createTestWorld();
    addPlayer(world, 'Raiders', 0xb83a2e);
    const w = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    const label = hoverName(world, { kind: 'unit', id: w.id }, () => undefined);
    expect(label?.title).toContain('Worker');
    expect(label?.line.length).toBeGreaterThan(0);
    const store = spawnBuilding(world, 'storehouse', 0, { x: 6, z: 6 });
    expect(hoverName(world, { kind: 'building', id: store.id }, () => undefined)?.line).toBe('level 1');
    const foe = spawnUnit(world, 'clubman', 1, { x: 9, z: 0 });
    expect(hoverName(world, { kind: 'unit', id: foe.id }, () => undefined)?.line).toBe('Raiders');
    expect(hoverName(world, { kind: 'node', id: 999 }, (id) => (id === 999 ? 'Forest' : undefined))).toEqual({
      title: 'Forest',
      line: '',
    });
  });
});
