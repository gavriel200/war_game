import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { createStartingScenario } from '../sim/scenario';
import { BUILDING_DEFS } from '../sim/config';
import { give, runTicks, runUntil, stockpile, freeSpot } from '../sim/testUtils';
import { spawnBuilding, spawnUnit } from '../sim/world';
import { buildSelectionInfo, type SelectionInput } from './selectionInfo';

const ctx = { nodeName: () => 'Pine' };
const none: SelectionInput = { units: [], building: null, node: null };

describe('buildSelectionInfo', () => {
  const world = createStartingScenario(1);
  world.players[0]!.techs.push('quarrying');
  const workers = [...world.units.keys()];
  const hall = [...world.buildings.keys()][0]!;
  const tree = [...world.nodes.keys()][0]!;

  it("someone else's building: what it is, its health, and no orders", () => {
    const enemy = [...world.buildings.values()].find((b) => b.owner !== 0 && !b.line);
    if (!enemy) return;
    const info = buildSelectionInfo(world, { ...none, building: enemy.id }, ctx);
    if (info.kind !== 'building') throw new Error('expected a building');
    expect(info.building.enemy).toBe(true);
    expect(info.building.health).not.toBeNull();
    expect(info.building.trains).toEqual([]);
    expect(info.building.demolish).toBeNull();
    expect(info.building.move).toBeNull();
    expect(info.building.upgrade).toBeNull();
  });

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
      expect(info.unit.stats.map((s) => s.label)).toEqual(['Speed', 'Carries', 'Chops', 'Builds', 'Hauls']);
    }
  });

  it("shows a thrower's damage, weapon range and sight (range apart from sight)", () => {
    const w = createStartingScenario(1);
    const slinger = spawnUnit(w, 'slinger', 0, { x: 0, z: 0 });
    const info = buildSelectionInfo(w, { ...none, units: [slinger.id] }, ctx);
    expect(info.kind).toBe('unit');
    if (info.kind === 'unit') {
      const labels = info.unit.stats.map((s) => s.label);
      expect(labels).toEqual(['Speed', 'Damage', 'Range', 'Sight']);
      expect(info.unit.stats.find((s) => s.label === 'Range')?.value).toBe('12.0 m');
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

  it('says who gathers stone and gold (miners)', () => {
    for (const kind of ['stoneDeposit', 'goldDeposit'] as const) {
      const node = [...world.nodes.values()].find((n) => n.kind === kind)!;
      const info = buildSelectionInfo(world, { ...none, node: node.id }, ctx);
      expect(info.kind === 'node' && info.node.gatheredBy).toBe('Miners');
    }
  });

  it('offers workers for gold at the town hall, greyed out when you cannot afford one', () => {
    const w = createStartingScenario(1);
    const id = [...w.buildings.keys()][0]!;
    const poor = buildSelectionInfo(w, { ...none, building: id }, ctx);
    expect(poor.kind === 'building' && poor.building.trains[0]).toMatchObject({
      unit: 'worker',
      affordable: false,
    });
    give(w, 0, BUILDING_DEFS.townHall.trains[0]!.cost);
    const rich = buildSelectionInfo(w, { ...none, building: id }, ctx);
    expect(rich.kind === 'building' && rich.building.trains[0]?.affordable).toBe(true);
  });

  it('shows construction progress, then the miner training offer once built', () => {
    const w = createStartingScenario(1);
    w.players[0]!.techs.push('quarrying');
    const ids = [...w.units.keys()];
    stockpile(w, 0).wood = BUILDING_DEFS.miningWorkshop.cost.wood ?? 0;
    enqueueCommand(w, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'miningWorkshop',
      pos: freeSpot(w, 'miningWorkshop', { x: -4, z: -9 }),
      unitIds: ids,
    });
    runTicks(w, 40);
    const site = [...w.buildings.values()].find((b) => b.kind === 'miningWorkshop')!;
    const building = buildSelectionInfo(w, { ...none, building: site.id }, ctx);
    expect(building.kind === 'building' && building.building.construction?.builders).toBe(3);
    runUntil(w, () => site.complete);
    runTicks(w, 1);
    const done = buildSelectionInfo(w, { ...none, building: site.id }, ctx);
    expect(done.kind === 'building' && done.building.construction).toBeNull();
    expect(done.kind === 'building' && done.building.retrains[0]).toMatchObject({
      from: 'worker',
      to: 'miner',
      candidates: 3,
    });
  });

  it('ignores ids that no longer exist', () => {
    expect(buildSelectionInfo(world, { units: [9999], building: 9998, node: 9997 }, ctx).kind).toBe('none');
  });

  it('offers demolishing finished buildings with the salvage, not the town hall', () => {
    const w = createStartingScenario(1);
    const store = spawnBuilding(w, 'storehouse', 0, { x: 6, z: 12 });
    const hallInfo = buildSelectionInfo(w, { ...none, building: [...w.buildings.keys()][0]! }, ctx);
    const storeInfo = buildSelectionInfo(w, { ...none, building: store.id }, ctx);
    expect(hallInfo.kind === 'building' && hallInfo.building.demolish).toBeNull();
    expect(storeInfo.kind === 'building' && storeInfo.building.demolish?.salvage).toEqual({
      wood: (BUILDING_DEFS.storehouse.cost.wood ?? 0) / 2,
    });
  });

  it('shows a felled tree as lying on the ground', () => {
    const w = createStartingScenario(1);
    const node = [...w.nodes.values()].find((n) => n.kind === 'tree')!;
    node.felled = true;
    const info = buildSelectionInfo(w, { ...none, node: node.id }, ctx);
    expect(info.kind === 'node' && info.node.name).toBe('Felled pine');
    expect(info.kind === 'node' && info.node.loose).toBe(true);
  });
});
