import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { createStartingScenario } from '../sim/scenario';
import { runTicks } from '../sim/testUtils';
import { workforceView } from './workforce';

describe('workforce view', () => {
  it('groups everyone by kind and job, idle ones listed for selecting', () => {
    const world = createStartingScenario(1);
    const [a, b] = [...world.units.keys()];
    const tree = [...world.nodes.values()].find((n) => n.kind === 'tree')!;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [a!, b!], nodeId: tree.id });
    runTicks(world, 1);
    const view = workforceView(world, 0);
    expect(view.total).toBe(3);
    expect(view.groups).toHaveLength(1);
    const rows = view.groups[0]!.rows;
    expect(rows.find((r) => r.job === 'wood')?.ids).toEqual([a, b]);
    expect(rows.at(-1)?.job).toBe('idle');
    expect(view.idle).toHaveLength(1);
    // Idle rows say why.
    expect(rows.at(-1)?.where).toBe('no orders');
  });

  it('an idle worker with every wood store full is idle because storage is full', () => {
    const world = createStartingScenario(1);
    for (const b of world.buildings.values()) if (b.kind === 'storehouse') b.store.wood = 1e6;
    const view = workforceView(world, 0);
    const idle = view.groups[0]!.rows.find((r) => r.job === 'idle');
    expect(idle?.where).toBe('storage full');
  });
});
