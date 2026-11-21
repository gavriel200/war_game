import { describe, expect, it } from 'vitest';
import { createTestWorld } from '../sim/testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from '../sim/world';
import { computeHighlights } from './highlights';

describe('Ctrl highlights', () => {
  it('points out idle units, blueprints nobody builds, and each resource area once', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
    spawnBuilding(world, 'storehouse', 0, { x: 10, z: 8 }, false);
    // Two linked trees (one forest) and a lone stone.
    spawnResourceNode(world, 'tree', { x: -10, z: 10 }, 30);
    spawnResourceNode(world, 'tree', { x: -8, z: 10 }, 20);
    spawnResourceNode(world, 'stoneDeposit', { x: 12, z: -10 }, 100);

    const marks = computeHighlights(world, 0);
    expect(marks.filter((m) => m.kind === 'idle')).toHaveLength(1);
    expect(marks.find((m) => m.kind === 'blueprint')?.label).toBe('Needs builders');
    const forests = marks.filter((m) => m.kind === 'wood');
    expect(forests).toHaveLength(1);
    expect(forests[0]!.label).toBe('Forest · 50 wood');
    expect(forests[0]!.pos).toEqual({ x: -9, z: 10 });
    expect(marks.filter((m) => m.kind === 'stone')).toHaveLength(1);
  });

  it('flags full stores and research with nobody studying', () => {
    const world = createTestWorld();
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const store = spawnBuilding(world, 'storehouse', 0, { x: 12, z: 0 });
    store.accepts = ['wood'];
    store.store.wood = 300;
    hall.research = [{ tech: 'swiftFeet', progress: 0 }];
    const marks = computeHighlights(world, 0);
    expect(marks.find((m) => m.kind === 'full')?.label).toBe('Wood Store · wood full');
    expect(marks.find((m) => m.kind === 'paused')?.label).toBe('Town Hall · research paused: send learners');
  });

  it('labels every building with what it is doing', () => {
    const world = createTestWorld();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    store.accepts = ['stone'];
    store.store.stone = 40;
    spawnBuilding(world, 'forester', 0, { x: 12, z: 0 });
    const labels = computeHighlights(world, 0)
      .filter((m) => m.kind === 'building')
      .map((m) => m.label);
    expect(labels).toEqual(['Stone Store · 40/300', "Forester's Lodge · no forester"]);
  });
});
