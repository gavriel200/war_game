import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { checkPlacement } from './buildingPlacement';
import { createScenario } from './scenario';
import { runTicks, runUntil } from './testUtils';
import type { World } from './world';

/** The player places their town hall at the base center (as a click in the game would). */
function found(world: World) {
  const at = world.terrain.baseCenter;
  enqueueCommand(world, { type: 'placeBuilding', playerId: 0, building: 'townHall', pos: at, unitIds: [] });
  runTicks(world, 1);
  return [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall')!;
}

describe('founding a town (a new game)', () => {
  it('starts with a worker, a scout and no buildings: the player chooses where the hall goes', () => {
    const world = createScenario('starter', 1, undefined, 'founding');
    expect([...world.units.values()].filter((u) => u.owner === 0).map((u) => u.kind)).toEqual([
      'worker',
      'scout',
    ]);
    expect([...world.buildings.values()].filter((b) => b.owner === 0)).toHaveLength(0);
    const hall = found(world);
    expect(hall.complete).toBe(false);
  });

  it('only one town hall, and never next to another town', () => {
    const world = createScenario('starter', 1, undefined, 'founding');
    const enemy = [...world.buildings.values()].find((b) => b.owner !== 0)!;
    expect(checkPlacement(world, 0, 'townHall', { x: enemy.pos.x + 12, z: enemy.pos.z })).not.toBe('ok');
    found(world);
    const at = { x: world.terrain.baseCenter.x + 20, z: world.terrain.baseCenter.z };
    enqueueCommand(world, { type: 'placeBuilding', playerId: 0, building: 'townHall', pos: at, unitIds: [] });
    runTicks(world, 1);
    expect([...world.buildings.values()].filter((b) => b.owner === 0 && b.kind === 'townHall')).toHaveLength(
      1,
    );
  });

  it('chopped wood goes straight to the hall site and it gets built', () => {
    const world = createScenario('starter', 1, undefined, 'founding');
    const worker = [...world.units.values()].find((u) => u.owner === 0 && u.kind === 'worker')!;
    const hall = found(world);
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
    // Not a stroke of building until every material is in.
    runUntil(world, () => hall.delivered.wood >= 30, 20 * 300);
    expect(hall.buildProgress).toBe(0);
    runUntil(world, () => hall.complete, 20 * 600);
    expect(hall.complete).toBe(true);
    // Built, and no store yet: the worker keeps cutting and leaves the felled trees lying.
    const felledBefore = [...world.nodes.values()].filter((n) => n.kind === 'tree' && n.felled).length;
    runTicks(world, 20 * 90);
    expect(worker.task.kind).toBe('gather');
    const felled = [...world.nodes.values()].filter((n) => n.kind === 'tree' && n.felled).length;
    expect(felled).toBeGreaterThan(felledBefore);
  });

  it('the hall being founded cannot be called off', () => {
    const world = createScenario('starter', 1, undefined, 'founding');
    const hall = found(world);
    enqueueCommand(world, { type: 'cancelBuilding', playerId: 0, buildingId: hall.id });
    runTicks(world, 5);
    expect(world.buildings.has(hall.id)).toBe(true);
  });
});
