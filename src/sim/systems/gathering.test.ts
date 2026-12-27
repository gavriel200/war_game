import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { FOREST_RULES, TICK_RATE, UNIT_DEFS } from '../config';
import { createTestWorld, runTicks, runUntil, stockpile } from '../testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from '../world';
import { storageCapacity } from '../storage';
import { areaOf } from '../areas';

const CAPACITY = UNIT_DEFS.worker.carryCapacity;

function setup() {
  const world = createTestWorld();
  spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
  const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
  const tree = spawnResourceNode(world, 'tree', { x: 12, z: 0 }, 100);
  const gather = () =>
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
  return { world, worker, tree, gather, wood: () => stockpile(world, 0).wood };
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

  it('moves on to the nearest tree when one is depleted, taking a part load home before felling', () => {
    const { world, worker, wood } = setup();
    const small = spawnResourceNode(world, 'tree', { x: 12, z: 4 }, 3);
    // More forest behind, so moving on doesn't touch the last seed trees.
    for (const [x, z] of [
      [15, 0],
      [15, 4],
      [17, 2],
    ] as const)
      spawnResourceNode(world, 'tree', { x, z });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: small.id });

    runUntil(world, () => !world.nodes.has(small.id));
    // Felling takes both hands: the 3 wood in hand go to the store first.
    runUntil(world, () => wood() > 0);
    expect(wood()).toBe(3);
    expect(worker.cargo).toBeNull();
    runUntil(
      world,
      () =>
        worker.task.kind === 'gather' &&
        worker.task.phase === 'harvesting' &&
        worker.task.nodeId !== small.id &&
        worker.task.nodeId !== null,
    );
    runUntil(world, () => wood() > 3);
    expect(wood()).toBe(3 + CAPACITY);
  });

  it('picks a felled tree up as quickly as a pile: no cutting up', () => {
    const { world, worker, tree, gather } = setup();
    tree.felled = true;
    gather();
    runUntil(world, () => worker.task.kind === 'gather' && worker.task.phase === 'harvesting');
    const start = world.tick;
    runUntil(world, () => worker.task.kind === 'gather' && worker.task.phase === 'toDropoff');
    const seconds = (world.tick - start) / TICK_RATE;
    expect(seconds).toBeLessThan(CAPACITY * UNIT_DEFS.worker.pickupSeconds + 0.5);
  });

  it('never starts felling a standing tree with something in hand', () => {
    const { world, worker, tree, gather, wood } = setup();
    worker.cargo = { resource: 'wood', amount: 4 };
    gather();
    runUntil(world, () => wood() > 0);
    expect(wood()).toBe(4);
    expect(tree.work).toBe(0);
    runUntil(world, () => tree.work > 0);
    expect(worker.cargo).toBeNull();
  });

  it('a put-down order leaves the load in a pile and stops', () => {
    const { world, worker } = setup();
    worker.cargo = { resource: 'wood', amount: 6 };
    worker.task = { kind: 'putAway', buildingId: null };
    enqueueCommand(world, { type: 'putDown', playerId: 0, unitIds: [worker.id] });
    runTicks(world, 1);
    expect(worker.cargo).toBeNull();
    expect(worker.task.kind).toBe('idle');
    const pile = [...world.nodes.values()].find((n) => n.kind === 'woodPile');
    expect(pile?.amount).toBe(6);
  });

  it('stays in its area: works through the linked forest down to its seed trees, never jumps to another one', () => {
    const { world, worker, tree } = setup();
    world.nodes.delete(tree.id);
    // A chain of small trees 3 m apart (one area), and a separate grove 8 m past its end.
    const chain = [0, 3, 6, 9, 12, 15, 18].map((z) => spawnResourceNode(world, 'tree', { x: 10, z }, 2));
    const other = spawnResourceNode(world, 'tree', { x: 10, z: 26 }, 50);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: chain[0]!.id });
    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 1, 20 * 600);
    expect(chain.filter((t) => world.nodes.has(t.id))).toHaveLength(FOREST_RULES.default.keep);
    expect(other.amount).toBe(50);
  });

  it('the area of a node includes everything linked to it', () => {
    const world = createTestWorld();
    const a = spawnResourceNode(world, 'stoneDeposit', { x: 0, z: 10 }, 10);
    const b = spawnResourceNode(world, 'stoneDeposit', { x: 3, z: 10 }, 10);
    const c = spawnResourceNode(world, 'stoneDeposit', { x: 6, z: 12 }, 10);
    const far = spawnResourceNode(world, 'stoneDeposit', { x: 15, z: 12 }, 10);
    spawnResourceNode(world, 'tree', { x: 1.5, z: 11 }, 10); // another resource: not part of it
    expect(areaOf(world, a).map((n) => n.id)).toEqual([a.id, b.id, c.id]);
    expect(areaOf(world, far).map((n) => n.id)).toEqual([far.id]);
  });

  it('brings home a partial load and idles when the forest is gone', () => {
    const { world, worker, tree, wood } = setup();
    world.nodes.delete(tree.id);
    const last = spawnResourceNode(world, 'tree', { x: 12, z: 0 }, 4);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: last.id });

    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 1);
    expect(wood()).toBe(4);
    // Only saplings may be left (the tree may have seeded one; gatherers spare them).
    expect([...world.nodes.values()].every((n) => n.stage === 'sapling')).toBe(true);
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

  it('deposits only what fits in storage, then stops and leaves the rest in a pile by the store', () => {
    const { world, worker, gather, wood } = setup();
    const cap = storageCapacity(world, 0, 'wood');
    stockpile(world, 0).wood = cap - 4;
    gather();
    runUntil(world, () => wood() === cap);
    runTicks(world, 2);
    expect(worker.task.kind).toBe('idle');
    expect(worker.cargo).toBeNull();
    const pile = [...world.nodes.values()].find((n) => n.kind === 'woodPile');
    expect(pile?.amount).toBe(CAPACITY - 4);
  });

  it('does not start gathering while storage is full', () => {
    const { world, worker, tree, gather } = setup();
    stockpile(world, 0).wood = storageCapacity(world, 0, 'wood');
    gather();
    runTicks(world, 3);
    expect(worker.task.kind).toBe('idle');
    expect(tree.amount).toBe(100);
    expect(worker.pos).toEqual({ x: 0, z: 6 });
  });

  it('resumes when ordered again after storage frees up', () => {
    const { world, worker, gather, wood } = setup();
    stockpile(world, 0).wood = storageCapacity(world, 0, 'wood');
    gather();
    runTicks(world, 3);
    stockpile(world, 0).wood = 0;
    gather();
    runUntil(world, () => wood() > 0);
    expect(worker.task.kind).toBe('gather');
  });

  it('a move order interrupts gathering', () => {
    const { world, worker, gather } = setup();
    gather();
    runTicks(world, 100);
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: { x: -10, z: -10 } });
    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 101);
  });
});

describe('how many work one resource at once', () => {
  const working = (world: ReturnType<typeof createTestWorld>, nodeId: number): number =>
    [...world.units.values()].filter(
      (u) => u.task.kind === 'gather' && u.task.nodeId === nodeId && u.task.phase === 'harvesting',
    ).length;

  it('one woodcutter per tree: the others ordered to it take the trees nearby', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    // A grove big enough that its seed trees (kept standing) leave plenty to cut.
    const trees = Array.from({ length: 16 }, (_, i) =>
      spawnResourceNode(world, 'tree', { x: 12 + (i % 4) * 2, z: -3 + Math.floor(i / 4) * 2 }, 100),
    );
    const target = trees[4]!;
    const units = [0, 1, 2].map((i) => spawnUnit(world, 'worker', 0, { x: 2 + i, z: 6 }));
    enqueueCommand(world, {
      type: 'gather',
      playerId: 0,
      unitIds: units.map((u) => u.id),
      nodeId: target.id,
    });
    runUntil(
      world,
      () => units.every((u) => u.task.kind === 'gather' && u.task.phase === 'harvesting'),
      20 * TICK_RATE,
    );
    for (const t of trees) expect(working(world, t.id)).toBeLessThanOrEqual(1);
    expect(working(world, target.id)).toBe(1);
  });

  it('up to four at a stone deposit; the fifth waits for a place', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    const rock = spawnResourceNode(world, 'stoneDeposit', { x: 10, z: 0 }, 250);
    const units = [0, 1, 2, 3, 4].map((i) => spawnUnit(world, 'miner', 0, { x: 4, z: -2 + i }));
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: units.map((u) => u.id), nodeId: rock.id });
    let most = 0;
    for (let i = 0; i < 20 * TICK_RATE; i++) {
      runTicks(world, 1);
      most = Math.max(most, working(world, rock.id));
    }
    expect(most).toBe(4);
    // Nobody gave up: the fifth is still on the job, waiting its turn.
    expect(units.every((u) => u.task.kind === 'gather')).toBe(true);
  });
});
