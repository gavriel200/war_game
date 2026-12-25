import { describe, expect, it } from 'vitest';
import { createTestWorld } from '../testUtils';
import { spawnResourceNode, spawnUnit } from '../world';
import { workGate } from './woodAgeBot';

describe('more gates where the work goes out', () => {
  const wall = { minX: -20, maxX: 20, minZ: -15, maxZ: 15, sides: [], gates: [] };

  it('asks for a gate on the side where three gatherers work outside, over against them', () => {
    const world = createTestWorld();
    const trees = [6, 8, 10].map((x) => spawnResourceNode(world, 'tree', { x, z: 22 }));
    const units = trees.map((t) => {
      const u = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
      u.task = {
        kind: 'gather',
        resource: 'wood',
        nodeId: t.id,
        anchor: t.pos,
        phase: 'toNode',
        progress: 0,
      };
      return u;
    });
    const spot = workGate(world, wall, units, []);
    expect(spot?.z).toBe(15);
    const mean = trees.reduce((a, t) => a + t.pos.x, 0) / 3;
    expect(spot?.x).toBeCloseTo(Math.max(-17, Math.min(17, mean)), 0);
    // Not when fewer than three work out there.
    expect(workGate(world, wall, units.slice(0, 2), [])).toBeUndefined();
  });
});
