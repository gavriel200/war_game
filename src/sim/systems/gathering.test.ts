import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { UNIT_DEFS } from '../config';
import { createTestWorld, runTicks, runUntil } from '../testUtils';
import { getPlayer, spawnBuilding, spawnResourceNode, spawnUnit } from '../world';

const CAPACITY = UNIT_DEFS.worker.carryCapacity;

function setup() {
  const world = createTestWorld();
  spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
  const tree = spawnResourceNode(world, 'tree', { x: 12, z: 0 }, 100);
  const gather = () =>
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
  return { world, worker, tree, gather, wood: () => getPlayer(world, 0).stockpile.wood };
}

describe('gathering', () => {
  it('walks to the tree and starts harvesting', () => {
    const { world, worker, gather } = setup();
    gather();
    runUntil(world, () => worker.task.kind === 'gather' && worker.task.phase === 'harvesting');
  });

  it('fills up, carries wood home, and deposits a full load', () => {
    const { world, worker, tree, gather, wood } = setup();
    gather();
    runUntil(world, () => wood() > 0);
    expect(wood()).toBe(CAPACITY);
    expect(tree.amount).toBe(100 - CAPACITY);
    expect(worker.cargo).toBeNull();
    expect(world.events.some((e) => e.type === 'resourceDeposited')).toBe(true);
  });

  it('keeps looping automatically after depositing', () => {
    const { world, gather, wood } = setup();
    gather();
    runUntil(world, () => wood() >= CAPACITY * 3);
  });

  it('moves on to the nearest tree when one is depleted', () => {
    const { world, worker, wood } = setup();
    const small = spawnResourceNode(world, 'tree', { x: 12, z: 4 }, 3);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: small.id });

    runUntil(world, () => !world.nodes.has(small.id));
    runUntil(
      world,
      () =>
        worker.task.kind === 'gather' &&
        worker.task.phase === 'harvesting' &&
        worker.task.nodeId !== small.id &&
        worker.task.nodeId !== null,
    );
    runUntil(world, () => wood() > 0);
    expect(wood()).toBe(CAPACITY);
  });

  it('brings home a partial load and idles when the forest is gone', () => {
    const { world, worker, tree, wood } = setup();
    world.nodes.delete(tree.id);
    const last = spawnResourceNode(world, 'tree', { x: 12, z: 0 }, 4);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: last.id });

    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 1);
    expect(wood()).toBe(4);
    expect(world.nodes.size).toBe(0);
  });

  it('several workers can share one tree', () => {
    const { world, worker, tree, wood } = setup();
    const others = [
      spawnUnit(world, 'worker', 0, { x: 1, z: 6 }),
      spawnUnit(world, 'worker', 0, { x: -1, z: 6 }),
    ];
    enqueueCommand(world, {
      type: 'gather',
      playerId: 0,
      unitIds: [worker.id, ...others.map((u) => u.id)],
      nodeId: tree.id,
    });
    runUntil(world, () => wood() >= CAPACITY * 3);
    expect(tree.amount + wood() + [worker, ...others].reduce((s, u) => s + (u.cargo?.amount ?? 0), 0)).toBe(
      100,
    );
  });

  it('a move order interrupts gathering', () => {
    const { world, worker, gather } = setup();
    gather();
    runTicks(world, 100);
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: { x: -10, z: -10 } });
    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 101);
  });
});
