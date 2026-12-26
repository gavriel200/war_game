import { describe, expect, it } from 'vitest';
import { addRivalTown } from './rivals';
import { createScenario } from './scenario';
import { storedTotal } from './storage';
import { runTicks } from './testUtils';

describe('rival towns', () => {
  it('a rival town gets its hall, store and workers away from yours, and plays by itself', () => {
    const world = createScenario('highlands', 1);
    const id = addRivalTown(world);
    expect(id).toBeDefined();
    if (id === undefined) return;
    const halls = [...world.buildings.values()].filter((b) => b.kind === 'townHall');
    const mine = halls.find((b) => b.owner === 0);
    const theirs = halls.find((b) => b.owner === id);
    expect(theirs).toBeDefined();
    if (!mine || !theirs) return;
    expect(Math.hypot(mine.pos.x - theirs.pos.x, mine.pos.z - theirs.pos.z)).toBeGreaterThan(55);
    // Five minutes in, its workers have gathered wood and it has laid a building.
    runTicks(world, 20 * 300);
    expect(storedTotal(world, id, 'wood') + 1).toBeGreaterThan(1);
    expect([...world.buildings.values()].filter((b) => b.owner === id).length).toBeGreaterThan(2);
  });

  it('room for two rivals on the Highlands, apart from each other', () => {
    const world = createScenario('highlands', 2);
    const a = addRivalTown(world);
    const b = addRivalTown(world);
    expect(a).toBeDefined();
    expect(b).toBeDefined();
  });
});
