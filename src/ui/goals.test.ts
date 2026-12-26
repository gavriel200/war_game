import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { createStartingScenario } from '../sim/scenario';
import { runTicks } from '../sim/testUtils';
import { firstSteps } from './goals';

describe('first steps', () => {
  it('a founded town starts with nothing done, and ticks off chopping for the hall', () => {
    const world = createStartingScenario(1, undefined, 'founding');
    expect(firstSteps(world, 0).every((g) => !g.done)).toBe(true);
    const at = world.terrain.baseCenter;
    enqueueCommand(world, { type: 'placeBuilding', playerId: 0, building: 'townHall', pos: at, unitIds: [] });
    runTicks(world, 1);
    expect(firstSteps(world, 0)[0]?.done).toBe(true);
    expect(firstSteps(world, 0)[1]?.done).toBe(false);
    const ids = [...world.units.keys()].filter((id) => world.units.get(id)?.owner === 0);
    const tree = [...world.nodes.values()].find((n) => n.kind === 'tree');
    if (!tree) return;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: ids, nodeId: tree.id });
    runTicks(world, 2);
    expect(firstSteps(world, 0)[1]?.done).toBe(true);
    expect(firstSteps(world, 0)[3]?.done).toBe(false);
  });

  it('a settled town has the founding steps done and starts at sending its workers out', () => {
    const world = createStartingScenario(1);
    const steps = firstSteps(world, 0);
    expect(steps.slice(0, 6).every((g) => g.done)).toBe(true);
    expect(steps[6]?.done).toBe(false);
  });
});
