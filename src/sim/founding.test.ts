import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { createScenario } from './scenario';
import { runTicks, runUntil } from './testUtils';

describe('founding a town (a new game)', () => {
  it('starts with one worker and the hall as a site; chopped wood goes straight to it and it gets built', () => {
    const world = createScenario('starter', 1, undefined, 'founding');
    const units = [...world.units.values()].filter((u) => u.owner === 0);
    const hall = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall')!;
    expect(units).toHaveLength(1);
    expect(hall.complete).toBe(false);
    expect([...world.buildings.values()].filter((b) => b.owner === 0)).toHaveLength(1);
    const worker = units[0]!;
    let tree = [...world.nodes.values()].find((n) => n.kind === 'tree')!;
    for (const n of world.nodes.values())
      if (
        n.kind === 'tree' &&
        Math.hypot(n.pos.x - hall.pos.x, n.pos.z - hall.pos.z) <
          Math.hypot(tree.pos.x - hall.pos.x, tree.pos.z - hall.pos.z)
      )
        tree = n;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
    runUntil(world, () => hall.delivered.wood > 0, 20 * 120);
    expect(hall.delivered.wood).toBeGreaterThan(0);
    runUntil(world, () => hall.complete, 20 * 600);
    expect(hall.complete).toBe(true);
    // Built: with no store and no site yet there is nowhere for wood, so the worker waits (the
    // next first step: build a Wood Store).
    runTicks(world, 20);
    expect(worker.task.kind).toBe('idle');
  });

  it('the hall being founded cannot be called off', () => {
    const world = createScenario('starter', 1, undefined, 'founding');
    const hall = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall')!;
    enqueueCommand(world, { type: 'cancelBuilding', playerId: 0, buildingId: hall.id });
    runTicks(world, 5);
    expect(world.buildings.has(hall.id)).toBe(true);
  });
});
