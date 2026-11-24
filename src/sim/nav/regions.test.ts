import { describe, expect, it } from 'vitest';
import { createTestWorld } from '../testUtils';
import { addBlocker, ANYONE, cellIndex, type NavGrid, setGateCell } from './navGrid';
import { findPath } from './pathfinding';
import { regionLabels } from './regions';

/** A closed ring of blocked cells round (0, 0), `half` meters out; returns its cells. */
function ring(nav: NavGrid, half: number): number[] {
  const cells: number[] = [];
  for (let t = -half; t <= half; t += nav.cellSize / 2)
    for (const [x, z] of [
      [t, -half],
      [t, half],
      [-half, t],
      [half, t],
    ] as const) {
      const k = cellIndex(nav, x, z);
      if (!cells.includes(k)) cells.push(k);
    }
  for (const k of cells) addBlocker(nav, k, 1);
  return cells;
}

const OUT = { x: 0, z: 20 };
const IN = { x: 0, z: 0 };

describe('nav regions', () => {
  it('a closed ring splits inside from outside; opening one cell joins them', () => {
    const { nav } = createTestWorld();
    const cells = ring(nav, 6);
    const labels = regionLabels(nav);
    expect(labels[cellIndex(nav, IN.x, IN.z)]).not.toBe(labels[cellIndex(nav, OUT.x, OUT.z)]);
    // A gap the width of a body (the grid's version moves, the labels follow).
    for (const k of cells.filter((c) => c === cellIndex(nav, 0, 6) || c === cellIndex(nav, 0.5, 6)))
      addBlocker(nav, k, -1);
    const after = regionLabels(nav);
    expect(after[cellIndex(nav, IN.x, IN.z)]).toBe(after[cellIndex(nav, OUT.x, OUT.z)]);
  });

  it("a gate joins them for its owner's people only", () => {
    const { nav } = createTestWorld();
    ring(nav, 6);
    for (const x of [0, 0.5]) setGateCell(nav, cellIndex(nav, x, 6), 1, 0);
    const same = (who: number): boolean => {
      const l = regionLabels(nav, who);
      return l[cellIndex(nav, IN.x, IN.z)] === l[cellIndex(nav, OUT.x, OUT.z)];
    };
    expect(same(0)).toBe(true);
    expect(same(ANYONE)).toBe(true);
    expect(same(1)).toBe(false);
  });

  it('a search for a walled-in goal stops at the wall, as near the goal as it gets', () => {
    const { nav } = createTestWorld();
    ring(nav, 6);
    const path = findPath(nav, OUT, IN, 'direct', 1);
    expect(path.complete).toBe(false);
    const end = path.waypoints[path.waypoints.length - 1];
    // Just outside the north side, facing the goal.
    expect(end?.z).toBeGreaterThan(6);
    expect(end?.z).toBeLessThan(7.5);
    expect(Math.abs(end?.x ?? 99)).toBeLessThan(1);
  });

  it('reachable goals are searched as before (complete, ending on the goal)', () => {
    const { nav } = createTestWorld();
    ring(nav, 6);
    const path = findPath(nav, OUT, { x: 15, z: -15 }, 'direct', 1);
    expect(path.complete).toBe(true);
    expect(path.waypoints[path.waypoints.length - 1]).toEqual({ x: 15, z: -15 });
  });
});
