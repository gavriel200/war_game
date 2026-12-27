import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { formationSlots } from './formations';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { spawnBuilding, spawnUnit } from './world';
import type { UnitKind } from './types';

function army(kinds: readonly UnitKind[], tent = true) {
  const world = createTestWorld();
  spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  if (tent) {
    spawnBuilding(world, 'warTent', 0, { x: -14, z: 0 });
    world.players[0]!.techs.push('lineFormation');
  }
  const units = kinds.map((k, i) =>
    spawnUnit(world, k, 0, { x: 10 + (i % 4) * 1.5, z: 4 + Math.floor(i / 4) * 1.5 }),
  );
  return { world, units, ids: units.map((u) => u.id) };
}

/** How far forward (along `facing`) a point is. */
const ahead = (p: { x: number; z: number }, facing: { x: number; z: number }): number =>
  p.x * facing.x + p.z * facing.z;

describe('formations', () => {
  it('a line puts fighters in front, throwers behind them, riders on the wings', () => {
    const { units } = army(['slinger', 'clubman', 'slinger', 'spearman', 'rider', 'clubman']);
    const facing = { x: 1, z: 0 };
    const slots = formationSlots(units, 'line', { x: 0, z: 0 }, facing);
    const at = (kind: UnitKind) => units.filter((u) => u.kind === kind).map((u) => slots.get(u.id)!);
    const melee = [...at('clubman'), ...at('spearman')];
    for (const s of at('slinger'))
      for (const m of melee) expect(ahead(s, facing)).toBeLessThan(ahead(m, facing));
    const rider = at('rider')[0]!;
    const widest = Math.max(...melee.map((m) => Math.abs(m.z)));
    expect(Math.abs(rider.z)).toBeGreaterThan(widest);
  });

  it('a square keeps the throwers inside its edge', () => {
    const { units } = army([
      'clubman',
      'clubman',
      'spearman',
      'spearman',
      'clubman',
      'spearman',
      'clubman',
      'spearman',
      'slinger',
    ]);
    const slots = formationSlots(units, 'square', { x: 0, z: 0 }, { x: 0, z: 1 });
    const slinger = slots.get(units.find((u) => u.kind === 'slinger')!.id)!;
    const edge = units.filter((u) => u.kind !== 'slinger').map((u) => slots.get(u.id)!);
    const reach = Math.max(...edge.map((p) => Math.max(Math.abs(p.x), Math.abs(p.z))));
    expect(Math.max(Math.abs(slinger.x), Math.abs(slinger.z))).toBeLessThan(reach);
  });

  it('needs a War Tent and its research; Loose Order is a topic there', () => {
    const none = army(['clubman', 'slinger'], false);
    enqueueCommand(none.world, { type: 'setFormation', playerId: 0, unitIds: none.ids, formation: 'line' });
    runTicks(none.world, 2);
    expect(none.units.every((u) => u.formation === undefined)).toBe(true);

    const { world, units, ids } = army(['clubman', 'slinger']);
    enqueueCommand(world, { type: 'setFormation', playerId: 0, unitIds: ids, formation: 'loose' });
    runTicks(world, 2);
    expect(units.every((u) => u.formation === undefined)).toBe(true);
    world.players[0]!.techs.push('looseOrder');
    enqueueCommand(world, { type: 'setFormation', playerId: 0, unitIds: ids, formation: 'loose' });
    runTicks(world, 2);
    expect(units.every((u) => u.formation === 'loose')).toBe(true);
  });

  it('a group in line marches at its slowest pace and arrives in shape, facing as drawn', () => {
    const { world, units, ids } = army(['clubman', 'rider', 'slinger', 'clubman']);
    enqueueCommand(world, { type: 'setFormation', playerId: 0, unitIds: ids, formation: 'line' });
    runTicks(world, 2);
    const target = { x: 30, z: 20 };
    const facing = { x: 0, z: 1 };
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: ids, target, facing, width: 4 });
    runTicks(world, 2);
    const paces = units.map((u) => (u.task.kind === 'move' ? u.task.pace : undefined));
    expect(new Set(paces).size).toBe(1);
    expect(paces[0]).toBeLessThan(5);
    runUntil(world, () => units.every((u) => u.task.kind === 'idle'), 20 * 60);
    const slinger = units.find((u) => u.kind === 'slinger')!;
    for (const club of units.filter((u) => u.kind === 'clubman'))
      expect(ahead(slinger.pos, facing)).toBeLessThan(ahead(club.pos, facing));
    // Each stands facing the way it was drawn, not the way it walked.
    for (const u of units) expect(u.task.kind === 'idle' && u.task.face).toEqual(facing);
  });
});
