import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { secondsToTicks } from './config';
import { createTestWorld, freeSpot, runUntil, stockpile } from './testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from './world';

describe('a worker sent to a site with nothing in store', () => {
  it('chops the wood itself, carries it to the site and builds it', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    stockpile(world, 0).wood = 0;
    for (let i = 0; i < 16; i++)
      spawnResourceNode(world, 'tree', { x: -18 - (i % 4) * 3, z: 4 + Math.floor(i / 4) * 3 });
    const site = spawnBuilding(world, 'storehouse', 0, freeSpot(world, 'storehouse', { x: 14, z: 0 }), false);
    const worker = spawnUnit(world, 'worker', 0, { x: 6, z: 4 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runUntil(world, () => worker.task.kind === 'gather', secondsToTicks(5));
    expect(worker.task.kind).toBe('gather');
    runUntil(world, () => site.complete, secondsToTicks(900));
    expect(site.complete).toBe(true);
    // The wood went to the site, not into the store.
    expect(stockpile(world, 0).wood).toBe(0);
  });
});
