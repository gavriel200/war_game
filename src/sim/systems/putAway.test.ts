import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { createTestWorld, runTicks, runUntil, stockpile } from '../testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from '../world';

function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
  const worker = spawnUnit(world, 'worker', 0, { x: 6, z: 6 });
  worker.cargo = { resource: 'wood', amount: 7 };
  const piles = () => [...world.nodes.values()].filter((n) => n.kind === 'woodPile');
  return { world, hall, worker, piles };
}

describe('carried goods', () => {
  it('a move order puts the load down where the unit stands', () => {
    const { world, worker, piles } = setup();
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: { x: 10, z: 10 } });
    runTicks(world, 1);
    expect(worker.cargo).toBeNull();
    expect(piles()[0]?.amount).toBe(7);
  });

  it('gathering more of the same keeps the load', () => {
    const { world, worker, piles } = setup();
    const tree = spawnResourceNode(world, 'tree', { x: 10, z: 6 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
    runTicks(world, 1);
    expect(worker.cargo?.amount).toBe(7);
    expect(piles()).toHaveLength(0);
  });

  it('put away: carries the load to the store and stores it', () => {
    const { world, hall, worker, piles } = setup();
    enqueueCommand(world, { type: 'putAway', playerId: 0, unitIds: [worker.id], buildingId: hall.id });
    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 1);
    expect(worker.cargo).toBeNull();
    expect(stockpile(world, 0).wood).toBe(7);
    expect(piles()).toHaveLength(0);
  });
});
