import type { ResourceNode } from '../types';
import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { BUILDING_DEFS, FOREST, FOREST_RULES, secondsToTicks } from '../config';
import { isSeedTree } from './gathering';
import { distance } from '../core/vec2';
import { lineCells, setSurface } from '../ground';
import { createStartingScenario } from '../scenario';
import { createTestWorld, runTicks, runUntil } from '../testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from '../world';

const trees = (w: ReturnType<typeof createTestWorld>) =>
  [...w.nodes.values()].filter((n) => n.kind === 'tree');

describe('living forest', () => {
  it('saplings grow into young and then mature trees, holding more wood at each stage', () => {
    const world = createTestWorld();
    const tree = spawnResourceNode(world, 'tree', { x: 0, z: 0 }, FOREST.yield.sapling, 'sapling');
    runTicks(world, secondsToTicks(FOREST.growSeconds.sapling) + 1);
    expect(tree.stage).toBe('young');
    expect(tree.amount).toBe(FOREST.yield.young);
    runTicks(world, secondsToTicks(FOREST.growSeconds.young) + 1);
    expect(tree.stage).toBe('mature');
    expect(tree.amount).toBe(FOREST.yield.mature);
  });

  it('mature trees seed saplings nearby over time, on free ground and not too close', () => {
    const world = createTestWorld();
    for (const [x, z] of [
      [0, 0],
      [3, 1],
      [-2, 3],
    ] as const)
      spawnResourceNode(world, 'tree', { x, z });
    runTicks(world, secondsToTicks(600));
    const all = trees(world);
    expect(all.length).toBeGreaterThan(3);
    for (const a of all) {
      for (const b of all)
        if (a !== b) expect(distance(a.pos, b.pos)).toBeGreaterThanOrEqual(FOREST.minSpacing - 1e-9);
    }
  });

  it('never seeds onto roads or next to buildings', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 6, z: 0 });
    for (const idx of lineCells(world.nav, { x: -8, z: -3 }, { x: -8, z: 3 }, 6))
      setSurface(world, idx, 'dirtRoad');
    spawnResourceNode(world, 'tree', { x: -4, z: 0 });
    spawnResourceNode(world, 'tree', { x: 1, z: 0 });
    runTicks(world, secondsToTicks(900));
    for (const t of trees(world)) {
      expect(
        t.pos.x > -11 && t.pos.x < -5 && Math.abs(t.pos.z) < 3,
        `on the road at ${t.pos.x},${t.pos.z}`,
      ).toBe(false);
      expect(
        t.pos.x > 2.5 && t.pos.x < 9.5 && Math.abs(t.pos.z) < 4,
        `in the hall at ${t.pos.x},${t.pos.z}`,
      ).toBe(false);
    }
  });

  it('cut down every tree and nothing comes back', () => {
    const world = createTestWorld();
    // Young: it can't seed while it's being felled.
    const tree = spawnResourceNode(world, 'tree', { x: 0, z: 0 }, 2, 'young');
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 10 });
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
    runUntil(world, () => !world.nodes.has(tree.id));
    runTicks(world, secondsToTicks(600));
    expect(trees(world)).toHaveLength(0);
  });

  it('gatherers moving on by themselves skip saplings', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 10 });
    const last = spawnResourceNode(world, 'tree', { x: 0, z: 0 }, 3);
    const sapling = spawnResourceNode(world, 'tree', { x: 2, z: 0 }, FOREST.yield.sapling, 'sapling');
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: last.id });
    runUntil(world, () => !world.nodes.has(last.id));
    runTicks(world, 200);
    expect(world.nodes.has(sapling.id)).toBe(true);
    expect(sapling.amount).toBe(FOREST.yield.sapling);
  });

  it('the starter forest keeps going on its own', () => {
    const world = createStartingScenario(1);
    const before = trees(world).length;
    runTicks(world, secondsToTicks(300));
    expect(trees(world).length).toBeGreaterThan(before);
  });

  it('woodcutters on their own leave young trees and the last seed trees standing', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 12 });
    const mature = [0, 2.5, 5, 7.5, 10].map((x) => spawnResourceNode(world, 'tree', { x, z: 0 }, 3));
    const young = spawnResourceNode(world, 'tree', { x: 5, z: 2.5 }, FOREST.yield.young, 'young');
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: mature[0]!.id });
    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 1, 20 * 600);
    expect(mature.filter((t) => world.nodes.has(t.id))).toHaveLength(FOREST_RULES.default.keep);
    expect(young.felled).toBe(false);
    expect(isSeedTree(world, mature[4]!)).toBe(true);
    // A direct order still fells a seed tree.
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: mature[4]!.id });
    runUntil(world, () => mature[4]!.felled);
  });
});

describe("forester's lodge", () => {
  const forester = BUILDING_DEFS.forester.forestry!;
  const setup = () => {
    const world = createTestWorld();
    const lodge = spawnBuilding(world, 'forester', 0, { x: 0, z: 0 });
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 4 });
    const tend = () =>
      enqueueCommand(world, { type: 'tend', playerId: 0, unitIds: [worker.id], buildingId: lodge.id });
    return { world, lodge, worker, tend };
  };

  it('does nothing without a forester', () => {
    const { world } = setup();
    runTicks(world, secondsToTicks(120));
    expect(trees(world)).toHaveLength(0);
  });

  it('a forester plants saplings on free ground in range', () => {
    const { world, lodge, worker, tend } = setup();
    tend();
    runTicks(world, secondsToTicks(90));
    const near = trees(world).filter((t) => distance(t.pos, lodge.pos) <= forester.radius);
    expect(near.length).toBeGreaterThanOrEqual(4);
    expect(near.every((t) => distance(t.pos, lodge.pos) > 2)).toBe(true);
    expect(worker.task.kind).toBe('tend');
  });

  it('each level of the lodge keeps more trees standing in range', () => {
    const { world, lodge, tend } = setup();
    lodge.level = 2;
    for (let i = 0; i < forester.maxTrees; i++)
      spawnResourceNode(
        world,
        'tree',
        { x: -4.5 + (i % 4) * 3, z: -4.5 + Math.floor(i / 4) * 3 },
        25,
        'young',
      );
    tend();
    runUntil(world, () => trees(world).length > forester.maxTrees, 20 * 60);
    expect(trees(world).length).toBeGreaterThan(forester.maxTrees);
  });

  it('with the woods full, the forester waters young trees, which grow faster', () => {
    const { world, worker, tend } = setup();
    // Young trees (they don't seed) filling the range.
    const young: ResourceNode[] = [];
    for (let i = 0; i < forester.maxTrees; i++)
      young.push(
        spawnResourceNode(
          world,
          'tree',
          { x: -4.5 + (i % 4) * 3, z: -4.5 + Math.floor(i / 4) * 3 },
          25,
          'young',
        ),
      );
    const far = spawnResourceNode(world, 'tree', { x: 20, z: 0 }, 25, 'young');
    tend();
    runUntil(world, () => young.some((t) => t.watered > 0), 20 * 60);
    expect(trees(world)).toHaveLength(forester.maxTrees + 1);
    const watered = young.find((t) => t.watered > 0)!;
    runUntil(world, () => watered.stage === 'mature', secondsToTicks(FOREST.growSeconds.young));
    expect(far.stage).toBe('young');
    expect(worker.task.kind).toBe('tend');
  });

  it('is unlocked by Forestry', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    const place = () =>
      enqueueCommand(world, {
        type: 'placeBuilding',
        playerId: 0,
        building: 'forester',
        pos: { x: 10, z: 0 },
        unitIds: [],
      });
    place();
    runTicks(world, 1);
    expect([...world.buildings.values()].some((b) => b.kind === 'forester')).toBe(true);
  });
});

describe('forest rules', () => {
  it('a forest cut down to its seed trees rests until it has regrown, by the player rules', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 12 });
    enqueueCommand(world, { type: 'setForestRules', playerId: 0, keep: 2, resumeAt: 4 });
    runTicks(world, 1);
    expect(world.players[0]!.forestRules).toEqual({ keep: 2, resumeAt: 4 });
    const trees = [0, 2.5, 5, 7.5].map((x) => spawnResourceNode(world, 'tree', { x, z: 0 }, 3));
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: trees[0]!.id });
    runUntil(world, () => worker.task.kind === 'idle' && world.tick > 2, 20 * 600);
    const left = trees.filter((t) => world.nodes.has(t.id));
    expect(left).toHaveLength(2);
    expect(left.every((t) => t.resting)).toBe(true);
    // Two more mature trees in the forest: it wakes up.
    spawnResourceNode(world, 'tree', { x: 10, z: 0 });
    spawnResourceNode(world, 'tree', { x: 12.5, z: 0 });
    runTicks(world, secondsToTicks(FOREST.seedPeriodSeconds) + 1);
    expect(left.every((t) => !t.resting)).toBe(true);
  });

  it('rules are kept in sensible ranges', () => {
    const world = createTestWorld();
    enqueueCommand(world, { type: 'setForestRules', playerId: 0, keep: 99, resumeAt: 1 });
    runTicks(world, 1);
    const r = world.players[0]!.forestRules;
    expect(r.keep).toBe(FOREST_RULES.keep.max);
    expect(r.resumeAt).toBe(r.keep + 1);
  });
});
