import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { createStartingScenario } from '../sim/scenario';
import { runTicks } from '../sim/testUtils';
import { firstSteps } from './goals';

describe('first steps', () => {
  it('starts with nothing done, and ticks off sending workers to chop', () => {
    const world = createStartingScenario(1);
    expect(firstSteps(world, 0).every((g) => !g.done)).toBe(true);
    const ids = [...world.units.keys()];
    const tree = [...world.nodes.values()].find((n) => n.kind === 'tree');
    if (!tree) return;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: ids, nodeId: tree.id });
    runTicks(world, 2);
    expect(firstSteps(world, 0)[0]?.done).toBe(true);
    expect(firstSteps(world, 0)[2]?.done).toBe(false);
  });
});
