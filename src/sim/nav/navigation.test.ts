import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../commands';
import { BUILDING_DEFS, NAV, UNIT_DEFS } from '../config';
import { footprintDistance } from '../footprint';
import { createFrontierScenario } from '../frontierScenario';
import { fordFactor, riverCenterZ, riverDistance, WADE_DEPTH, waterDepth } from '../terrain';
import { createTestWorld, runTicks, runUntil } from '../testUtils';
import { spawnUnit } from '../world';
import { cellCost, cellIndex, isWalkable } from './navGrid';
import { findPath, lineOfSight } from './pathfinding';

const world = createFrontierScenario(1);
const { nav, terrain } = world;
const deepX = (() => {
  // A spot on the river between fords, where the water is deep.
  for (let x = -60; x <= 60; x += 1) {
    if (fordFactor(terrain, x) === 0 && waterDepth(terrain, x, riverCenterZ(terrain, x)) > WADE_DEPTH + 0.5)
      return x;
  }
  throw new Error('no deep river spot');
})();

describe('navigation grid', () => {
  it('base ground is walkable at normal cost', () => {
    expect(cellCost(nav, cellIndex(nav, 6, 6))).toBeCloseTo(1, 1);
  });

  it('deep water is impassable; fords are wadeable but slow', () => {
    expect(isWalkable(nav, deepX, riverCenterZ(terrain, deepX))).toBe(false);
    for (const fx of terrain.river?.fords ?? []) {
      const cost = cellCost(nav, cellIndex(nav, fx, riverCenterZ(terrain, fx)));
      expect(cost, `ford ${fx.toFixed(1)}`).toBeGreaterThanOrEqual(NAV.shallowWaterCost);
    }
  });

  it('mountains have impassable cliffs', () => {
    for (const m of terrain.massifs) {
      let blocked = 0;
      for (let dz = -6; dz <= 6; dz++) {
        for (let dx = -6; dx <= 6; dx++) if (!isWalkable(nav, m.x + dx, m.z + dz)) blocked++;
      }
      expect(blocked, `massif at ${m.x.toFixed(0)},${m.z.toFixed(0)}`).toBeGreaterThan(5);
    }
  });

  it('buildings and stone deposits block their footprint', () => {
    expect(isWalkable(nav, 0, 0)).toBe(false);
    const stone = [...world.nodes.values()].find((n) => n.kind === 'stoneDeposit');
    expect(stone && isWalkable(nav, stone.pos.x, stone.pos.z)).toBe(false);
  });
});

describe('pathfinding', () => {
  it('crosses the river only at a ford', () => {
    const goal = { x: deepX, z: riverCenterZ(terrain, deepX) - 18 };
    const result = findPath(nav, { x: 6, z: 6 }, goal);
    expect(result.complete).toBe(true);
    let prev = { x: 6, z: 6 };
    for (const p of result.waypoints) {
      expect(lineOfSight(nav, prev, p)).toBe(true);
      // Every sampled point inside the channel must be at a ford.
      for (let t = 0; t <= 1; t += 0.05) {
        const x = prev.x + (p.x - prev.x) * t;
        const z = prev.z + (p.z - prev.z) * t;
        if (riverDistance(terrain, x, z) < terrain.river!.halfWidth * 0.6)
          expect(fordFactor(terrain, x)).toBeGreaterThan(0);
      }
      prev = p;
    }
  });

  it('aims for the nearest reachable spot when the goal is blocked', () => {
    const result = findPath(nav, { x: 6, z: 6 }, { x: 0, z: 0 });
    expect(result.complete).toBe(false);
    const end = result.waypoints[result.waypoints.length - 1]!;
    expect(isWalkable(nav, end.x, end.z)).toBe(true);
    expect(Math.hypot(end.x, end.z)).toBeLessThan(5);
  });
});

describe('units on the move', () => {
  it('walk around the town hall instead of through it', () => {
    const w = createFrontierScenario(1);
    const hall = [...w.buildings.values()][0]!.pos;
    const unit = spawnUnit(w, 'worker', 0, { x: hall.x + 0.3, z: hall.z - 7 });
    enqueueCommand(w, {
      type: 'move',
      playerId: 0,
      unitIds: [unit.id],
      target: { x: hall.x + 0.3, z: hall.z + 7 },
    });
    runUntil(
      w,
      () => {
        // The body never overlaps the hall (walls, porch, crate).
        expect(footprintDistance(BUILDING_DEFS.townHall.footprint, hall, unit.pos)).toBeGreaterThan(
          UNIT_DEFS.worker.radius - 1e-6,
        );
        return unit.task.kind === 'idle' && w.tick > 1;
      },
      2000,
    );
    expect(Math.hypot(unit.pos.x - hall.x - 0.3, unit.pos.z - hall.z - 7)).toBeLessThan(0.2);
  });

  it('cross the river through a ford and arrive', () => {
    const w = createTestWorld(1, 'frontier');
    const unit = spawnUnit(w, 'worker', 0, { x: 6, z: 6 });
    const goal = { x: deepX, z: riverCenterZ(w.terrain, deepX) - 18 };
    enqueueCommand(w, { type: 'move', playerId: 0, unitIds: [unit.id], target: goal });
    runUntil(w, () => unit.task.kind === 'idle' && w.tick > 1, 20_000);
    expect(Math.hypot(unit.pos.x - goal.x, unit.pos.z - goal.z)).toBeLessThan(0.2);
  });

  it('stop at the bank when ordered into deep water', () => {
    const w = createTestWorld(1, 'frontier');
    const unit = spawnUnit(w, 'worker', 0, { x: deepX, z: riverCenterZ(w.terrain, deepX) + 14 });
    enqueueCommand(w, {
      type: 'move',
      playerId: 0,
      unitIds: [unit.id],
      target: { x: deepX, z: riverCenterZ(w.terrain, deepX) },
    });
    runUntil(w, () => unit.task.kind === 'idle' && w.tick > 1, 5000);
    expect(isWalkable(w.nav, unit.pos.x, unit.pos.z)).toBe(true);
    expect(waterDepth(w.terrain, unit.pos.x, unit.pos.z)).toBeLessThanOrEqual(WADE_DEPTH);
    runTicks(w, 20);
  });
});
