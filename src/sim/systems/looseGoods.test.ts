import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { FOREST, LOOSE_GOODS, secondsToTicks, UNIT_DEFS } from '../config';
import { isWalkable } from '../nav/navGrid';
import { createTestWorld, runTicks, runUntil, stockpile } from '../testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from '../world';
import { dropGoods } from './looseGoods';

function setup() {
  const world = createTestWorld();
  spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
  const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
  const gather = (nodeId: number, unitIds = [worker.id]) =>
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds, nodeId });
  return { world, worker, gather, wood: () => stockpile(world, 0).wood };
}

describe('felling trees', () => {
  it('gives no wood while standing; once felled it lies there holding all of it', () => {
    const { world, worker, gather } = setup();
    const tree = spawnResourceNode(world, 'tree', { x: 8, z: 0 });
    gather(tree.id);
    runUntil(world, () => worker.task.kind === 'gather' && worker.task.phase === 'harvesting');
    runTicks(world, secondsToTicks(FOREST.fellSeconds.mature * 0.5));
    expect(tree.felled).toBe(false);
    expect(tree.amount).toBe(FOREST.yield.mature);
    expect(worker.cargo).toBeNull();
    runUntil(world, () => tree.felled);
    expect(tree.amount).toBe(FOREST.yield.mature);
    // Down: no longer in the way.
    expect(isWalkable(world.nav, tree.pos.x, tree.pos.z)).toBe(true);
    runUntil(world, () => (worker.cargo?.amount ?? 0) > 0);
    expect(tree.amount).toBeLessThan(FOREST.yield.mature);
  });

  it('fells faster with more choppers', () => {
    const time = (choppers: number): number => {
      const { world, gather } = setup();
      const tree = spawnResourceNode(world, 'tree', { x: 8, z: 0 });
      const ids = [...world.units.keys()];
      for (let i = 1; i < choppers; i++) ids.push(spawnUnit(world, 'worker', 0, { x: i, z: 6 }).id);
      gather(tree.id, ids);
      return runUntil(world, () => tree.felled);
    };
    expect(time(3)).toBeLessThan(time(1) * 0.75);
  });

  it('clears fallen trees in the area before felling the next one', () => {
    const { world, worker, gather } = setup();
    const standing = spawnResourceNode(world, 'tree', { x: 8, z: 0 });
    const fallen = spawnResourceNode(world, 'tree', { x: 10, z: 2 });
    fallen.felled = true;
    spawnResourceNode(world, 'tree', { x: 6, z: 2 }); // nearer, but standing
    gather(standing.id);
    // Felling the first tree, then taking a load from it, then: the fallen one first.
    runUntil(world, () => !world.nodes.has(standing.id));
    runUntil(world, () => worker.task.kind === 'gather' && worker.task.phase === 'harvesting');
    expect(worker.task.kind === 'gather' && worker.task.nodeId).toBe(fallen.id);
  });
});

describe('loose goods', () => {
  it('piles are picked up quicker than gathering and count as the resource', () => {
    const { world, worker, gather, wood } = setup();
    const pile = dropGoods(world, 'wood', 12, { x: 6, z: 3 });
    if (!pile) throw new Error('no pile');
    gather(pile.id);
    runUntil(world, () => wood() >= UNIT_DEFS.worker.carryCapacity);
    expect(pile.amount).toBe(12 - UNIT_DEFS.worker.carryCapacity);
    runUntil(world, () => !world.nodes.has(pile.id));
    runTicks(world, 1);
    // Nothing left in this "area": it brings the last bit home.
    expect(worker.task.kind === 'gather' && worker.task.phase).toBe('toDropoff');
  });

  it('dropped loads join a pile close by', () => {
    const world = createTestWorld();
    const a = dropGoods(world, 'stone', 5, { x: 0, z: 0 });
    const b = dropGoods(world, 'stone', 7, { x: 0.5, z: 0.5 });
    const c = dropGoods(world, 'wood', 3, { x: 0.5, z: 0.5 });
    expect(b).toBe(a);
    expect(a?.amount).toBe(12);
    expect(c).not.toBe(a);
  });

  it('left alone, felled trees and piles rot away', () => {
    const world = createTestWorld();
    const pile = dropGoods(world, 'wood', 3, { x: 0, z: 0 });
    const tree = spawnResourceNode(world, 'tree', { x: 5, z: 0 });
    tree.felled = true;
    runTicks(world, secondsToTicks(LOOSE_GOODS.lingerSeconds.pile));
    expect(pile?.amount).toBe(3);
    runTicks(world, secondsToTicks(LOOSE_GOODS.rotSeconds * 3) + 1);
    expect(world.nodes.has(pile?.id ?? -1)).toBe(false);
    expect(tree.amount).toBe(FOREST.yield.mature);
    runTicks(world, secondsToTicks(LOOSE_GOODS.lingerSeconds.felled));
    expect(tree.amount).toBeLessThan(FOREST.yield.mature);
  });
});
