import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { PILE_KIND } from './config';
import { createTestWorld, runUntil } from './testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from './world';

describe('builders fetch from piles on the ground', () => {
  it('a pile nearer than the store is used first (it would rot)', () => {
    const world = createTestWorld();
    // The town hall holds the starting wood far off; a pile lies by the site.
    const store = spawnBuilding(world, 'storehouse', 0, { x: 30, z: 0 });
    store.accepts = ['wood'];
    store.store.wood = 200;
    const pile = spawnResourceNode(world, PILE_KIND.wood, { x: -6, z: 4 });
    pile.amount = 40;
    const builder = spawnUnit(world, 'worker', 0, { x: -3, z: 3 });
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'storehouse',
      pos: { x: -6, z: -4 },
      unitIds: [builder.id],
      store: 'wood',
    });
    runUntil(world, () => builder.cargo !== null, 20 * 30);
    expect(builder.cargo?.resource).toBe('wood');
    expect(pile.amount < 40 || !world.nodes.has(pile.id)).toBe(true);
    expect(store.store.wood).toBe(200);
  });
});
