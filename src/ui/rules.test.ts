import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { createTestWorld, runTicks } from '../sim/testUtils';
import { spawnBuilding, spawnUnit } from '../sim/world';
import { rulesView } from './rules';

describe('rulesView', () => {
  it('lists every post with who is on it, and the go-home rule', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const a = spawnUnit(world, 'spearman', 0, { x: 4, z: 6 });
    const b = spawnUnit(world, 'slinger', 0, { x: 5, z: 6 });
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [a.id],
      post: 'guard',
      points: [{ x: 6, z: 8 }],
    });
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [b.id],
      post: 'patrol',
      points: [
        { x: 30, z: 0 },
        { x: 30, z: 20 },
      ],
    });
    runTicks(world, 2);
    const v = rulesView(world, 0);
    expect(v.idleHome).toBe(true);
    expect(v.posts).toHaveLength(2);
    expect(v.posts[0]?.title).toContain('Guard near the town hall');
    expect(v.posts[0]?.who).toContain('Spearman');
    expect(v.posts[1]?.title).toContain('Patrol of 2 points');
    expect(v.posts[1]?.unitIds).toEqual([b.id]);
  });
});
