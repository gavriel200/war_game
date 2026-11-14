import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { createStartingScenario } from '../sim/scenario';
import { runUntil } from '../sim/testUtils';
import { buildSelectionInfo, type SelectionInput } from './selectionInfo';

const ctx = { nodeName: () => 'Pine' };
const none: SelectionInput = { units: [], building: null, node: null };

describe('buildSelectionInfo', () => {
  const world = createStartingScenario(1);
  const workers = [...world.units.keys()];
  const hall = [...world.buildings.keys()][0]!;
  const tree = [...world.nodes.keys()][0]!;

  it('is empty with nothing selected', () => {
    expect(buildSelectionInfo(world, none, ctx).kind).toBe('none');
  });

  it('shows a card grid for several units', () => {
    const info = buildSelectionInfo(world, { ...none, units: workers }, ctx);
    expect(info.kind).toBe('group');
    if (info.kind === 'group') {
      expect(info.title).toBe('3 Workers');
      expect(info.units).toHaveLength(3);
      expect(info.units[0]!.activity).toBe('idle');
    }
  });

  it('shows details for one unit, including where it works', () => {
    const w = createStartingScenario(1);
    const id = [...w.units.keys()][0]!;
    const nodeId = [...w.nodes.keys()][0]!;
    enqueueCommand(w, { type: 'gather', playerId: 0, unitIds: [id], nodeId });
    runUntil(w, () => w.units.get(id)?.task.kind === 'gather' && w.tick > 1);

    const info = buildSelectionInfo(w, { ...none, units: [id] }, ctx);
    expect(info.kind).toBe('unit');
    if (info.kind === 'unit') {
      expect(info.unit.role).toBe('Worker');
      expect(info.unit.workplace).toContain('Pine');
      expect(info.unit.stats.map((s) => s.label)).toEqual(['Speed', 'Carries', 'Chops']);
    }
  });

  it('shows the town hall', () => {
    const info = buildSelectionInfo(world, { ...none, building: hall }, ctx);
    expect(info.kind === 'building' && info.building.name).toBe('Town Hall');
  });

  it('shows how much wood a tree has left', () => {
    const info = buildSelectionInfo(world, { ...none, node: tree }, ctx);
    expect(info.kind).toBe('node');
    if (info.kind === 'node') {
      expect(info.node.amount).toBe(info.node.max);
      expect(info.node.gatherers).toBe(0);
    }
  });

  it('marks stone deposits as not gatherable yet', () => {
    const stone = [...world.nodes.values()].find((n) => n.kind === 'stoneDeposit');
    expect(stone).toBeDefined();
    const info = buildSelectionInfo(world, { ...none, node: stone!.id }, ctx);
    expect(info.kind === 'node' && info.node.resource).toBe('stone');
    expect(info.kind === 'node' && info.node.gatherable).toBe(false);
  });

  it('ignores ids that no longer exist', () => {
    expect(buildSelectionInfo(world, { units: [9999], building: 9998, node: 9997 }, ctx).kind).toBe('none');
  });
});
