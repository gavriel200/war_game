import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { BUILDING_DEFS, INTERACTION_MARGIN, RESOURCE_NODE_DEFS, UNIT_DEFS } from '../config';
import { footprintDistance } from '../footprint';
import { isWalkable } from '../nav/navGrid';
import { createStartingScenario } from '../scenario';
import { createTestWorld, runTicks, runUntil } from '../testUtils';
import type { Unit } from '../types';
import { nodeBlocks, spawnBuilding, spawnResourceNode, spawnUnit, type World } from '../world';

const RADIUS = UNIT_DEFS.worker.radius;
const EPS = 1e-6;
/**
 * Crowded harvesters may drift past the reach by the gathering slack
 * (REACH_SLACK, 0.15) plus one tick of being nudged by neighbors, then step back in.
 */
const CROWD_SLACK = 0.15 + 0.1;

/** Smallest gap between the unit's body and any building or resource footprint. */
function clearance(world: World, unit: Unit): number {
  let gap = Infinity;
  for (const b of world.buildings.values())
    gap = Math.min(gap, footprintDistance(BUILDING_DEFS[b.kind].footprint, b.pos, unit.pos) - RADIUS);
  for (const n of world.nodes.values()) {
    if (!nodeBlocks(n)) continue; // felled trees and piles are walked over
    gap = Math.min(gap, footprintDistance(RESOURCE_NODE_DEFS[n.kind].footprint, n.pos, unit.pos) - RADIUS);
  }
  return gap;
}

describe('solid obstacles', () => {
  it('trees, stone and buildings block the ground they stand on', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const tree = spawnResourceNode(world, 'tree', { x: 10, z: 10 });
    const stone = spawnResourceNode(world, 'stoneDeposit', { x: -10, z: 10 });
    expect(isWalkable(world.nav, tree.pos.x, tree.pos.z)).toBe(false);
    expect(isWalkable(world.nav, stone.pos.x, stone.pos.z)).toBe(false);
    expect(isWalkable(world.nav, 0, 0)).toBe(false);
    // The porch counts too, not just the walls; the empty sides don't.
    expect(isWalkable(world.nav, 0, 3.9)).toBe(false);
    // East of the hall is its growing room (a plot, later a wing): blocked too; the west side is open.
    expect(isWalkable(world.nav, -3.4, 0)).toBe(true);
    expect(isWalkable(world.nav, 3.6, -1.3)).toBe(false);
    // Open ground next to a trunk stays walkable.
    expect(isWalkable(world.nav, tree.pos.x + 1.2, tree.pos.z)).toBe(true);
  });

  it('units walk around a row of trees instead of through it', () => {
    const world = createTestWorld();
    for (let x = -3; x <= 3; x += 0.5) spawnResourceNode(world, 'tree', { x, z: 0 });
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 0, z: -4 } });
    let minGap = Infinity;
    runUntil(world, () => {
      minGap = Math.min(minGap, clearance(world, unit));
      return unit.task.kind === 'idle' && world.tick > 1;
    });
    expect(minGap).toBeGreaterThan(-EPS);
    expect(Math.hypot(unit.pos.x, unit.pos.z + 4)).toBeLessThan(0.1);
  });

  it('a unit placed inside an obstacle is pushed out', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    // Beside the porch: right where the walls meet the porch, two rects push a body back and
    // forth (ROADMAP known shortcut).
    const unit = spawnUnit(world, 'worker', 0, { x: 2, z: 2.9 });
    runTicks(world, 1);
    expect(clearance(world, unit)).toBeGreaterThan(-EPS);
  });

  it('a used-up tree frees its ground', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    const tree = spawnResourceNode(world, 'tree', { x: 9, z: 0 }, 2);
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [unit.id], nodeId: tree.id });
    runUntil(world, () => !world.nodes.has(tree.id));
    expect(isWalkable(world.nav, 9, 0)).toBe(true);
  });
});

describe('on the starter map', () => {
  it('workers chop standing at the trunk and deposit standing at the hall, never inside either', () => {
    const world = createStartingScenario(1);
    const workers = [...world.units.values()];
    const tree = [...world.nodes.values()].find((n) => n.kind === 'tree')!;
    enqueueCommand(world, {
      type: 'gather',
      playerId: 0,
      unitIds: workers.map((u) => u.id),
      nodeId: tree.id,
    });
    let deposits = 0;
    for (let t = 0; t < 3000; t++) {
      runTicks(world, 1);
      for (const unit of workers) {
        expect(clearance(world, unit), `worker ${unit.id} at tick ${world.tick}`).toBeGreaterThan(-EPS);
        if (unit.task.kind === 'gather' && unit.task.phase === 'harvesting' && unit.task.nodeId !== null) {
          const node = world.nodes.get(unit.task.nodeId);
          if (!node) continue; // just used up; the worker picks the next tree next tick
          const gap = footprintDistance(RESOURCE_NODE_DEFS[node.kind].footprint, node.pos, unit.pos) - RADIUS;
          // Three workers on one trunk nudge each other; past the slack they step back in.
          expect(gap).toBeLessThanOrEqual(INTERACTION_MARGIN + CROWD_SLACK);
        }
      }
      for (const e of world.events) {
        if (e.type !== 'resourceDeposited') continue;
        deposits++;
        // At the hall or the Wood Store, whichever it used.
        const gap =
          Math.min(
            ...[...world.buildings.values()].map((b) =>
              footprintDistance(BUILDING_DEFS[b.kind].footprint, b.pos, e.pos),
            ),
          ) - RADIUS;
        expect(gap).toBeLessThanOrEqual(INTERACTION_MARGIN + EPS);
      }
    }
    expect(deposits).toBeGreaterThan(3);
  });

  it('every tree can be reached and chopped from the base', () => {
    const world = createStartingScenario(1);
    const worker = [...world.units.values()][0]!;
    const start = { ...worker.pos };
    const unreachable: number[] = [];
    // Every tree of the near map; a sample of the outer forests (they're far, and many).
    const trees = [...world.nodes.values()].filter((n) => n.kind === 'tree');
    const near = trees.filter((t) => Math.max(Math.abs(t.pos.x), Math.abs(t.pos.z)) < 50);
    const far = trees.filter((t) => !near.includes(t)).filter((_, i) => i % 8 === 0);
    for (const tree of [...near, ...far]) {
      worker.pos = { ...start };
      worker.prevPos = { ...start };
      worker.path = null;
      worker.cargo = null;
      enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
      runTicks(world, 1);
      runUntil(
        world,
        () =>
          worker.task.kind === 'idle' ||
          (worker.task.kind === 'gather' && worker.task.phase === 'harvesting'),
      );
      if (worker.task.kind !== 'gather' || worker.task.nodeId !== tree.id) unreachable.push(tree.id);
      enqueueCommand(world, { type: 'stop', playerId: 0, unitIds: [worker.id] });
      runTicks(world, 1);
    }
    expect(unreachable).toEqual([]);
  }, 90_000);

  it('every stone deposit has an open side to walk up to', () => {
    const world = createStartingScenario(1);
    const worker = [...world.units.values()][0]!;
    const start = { ...worker.pos };
    for (const stone of [...world.nodes.values()].filter((n) => n.kind === 'stoneDeposit')) {
      worker.pos = { ...start };
      worker.path = null;
      enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: stone.pos });
      runTicks(world, 1);
      runUntil(world, () => worker.task.kind === 'idle');
      const gap =
        footprintDistance(RESOURCE_NODE_DEFS.stoneDeposit.footprint, stone.pos, worker.pos) - RADIUS;
      expect(gap, `deposit ${stone.id}`).toBeLessThan(0.6);
    }
  });
});
