import { describe, expect, it } from 'vitest';
import { enqueueCommand, formationOffsets } from './commands';
import { distance } from './core/vec2';
import { cellIndex } from './nav/navGrid';
import { TECH_IDS } from './tech';
import { runTicks, runUntil, createTestWorld } from './testUtils';
import { addPlayer, spawnBuilding, spawnUnit } from './world';

describe('move command', () => {
  it('moves a unit to the target and then idles', () => {
    const world = createTestWorld();
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 10, z: 5 } });

    runUntil(world, () => unit.task.kind === 'idle' && world.tick > 0);
    expect(distance(unit.pos, { x: 10, z: 5 })).toBeLessThan(0.1);
  });

  it('spreads a group into formation instead of stacking', () => {
    const world = createTestWorld();
    const units = [0, 1, 2].map((i) => spawnUnit(world, 'worker', 0, { x: i, z: 0 }));
    enqueueCommand(world, {
      type: 'move',
      playerId: 0,
      unitIds: units.map((u) => u.id),
      target: { x: 20, z: 0 },
    });
    runTicks(world, 300);

    for (let i = 0; i < units.length; i++) {
      for (let j = i + 1; j < units.length; j++) {
        expect(distance(units[i]!.pos, units[j]!.pos)).toBeGreaterThan(0.6);
      }
    }
  });

  it('ignores units owned by another player', () => {
    const world = createTestWorld();
    const other = addPlayer(world, 'Other', 0);
    const unit = spawnUnit(world, 'worker', other.id, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 10, z: 0 } });
    runTicks(world, 50);
    expect(unit.pos).toEqual({ x: 0, z: 0 });
  });

  it('ignores unknown unit ids', () => {
    const world = createTestWorld();
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [999], target: { x: 10, z: 0 } });
    expect(() => runTicks(world, 5)).not.toThrow();
  });

  it('clamps targets to the playable area', () => {
    const world = createTestWorld();
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 10_000, z: 0 } });
    runTicks(world, 1);
    expect(unit.task.kind === 'move' && unit.task.target.x).toBeLessThan(100);
  });

  it('stop command halts a moving unit', () => {
    const world = createTestWorld();
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [unit.id], target: { x: 30, z: 0 } });
    runTicks(world, 10);
    enqueueCommand(world, { type: 'stop', playerId: 0, unitIds: [unit.id] });
    runTicks(world, 1);
    const stoppedAt = { ...unit.pos };
    runTicks(world, 20);
    expect(unit.task.kind).toBe('idle');
    expect(unit.pos).toEqual(stoppedAt);
  });
});

describe('formationOffsets', () => {
  it('is centered on the target', () => {
    const offsets = formationOffsets(4, 1);
    const sx = offsets.reduce((s, o) => s + o.x, 0);
    const sz = offsets.reduce((s, o) => s + o.z, 0);
    expect(sx).toBeCloseTo(0);
    expect(sz).toBeCloseTo(0);
  });
});

describe('dev cheats', () => {
  it('research all finishes every tech', () => {
    const world = createTestWorld();
    enqueueCommand(world, { type: 'devCheat', playerId: 0, cheat: 'researchAll' });
    runTicks(world, 1);
    expect(world.players[0]!.techs).toEqual(TECH_IDS);
  });

  it('instant build places anything, free, and finishes it at once', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'devCheat', playerId: 0, cheat: 'instantBuild', on: true });
    // A fence needs research and wood; with the cheat neither matters.
    enqueueCommand(world, {
      type: 'placeLine',
      playerId: 0,
      building: 'fence',
      points: [
        { x: -4, z: 10 },
        { x: 4, z: 10 },
      ],
    });
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'miningWorkshop',
      pos: { x: 10, z: -8 },
      unitIds: [],
    });
    runTicks(world, 2);
    expect(world.structures).toHaveLength(1);
    const shop = [...world.buildings.values()].find((b) => b.kind === 'miningWorkshop');
    expect(shop?.complete).toBe(true);
    expect(world.nav.blockers[cellIndex(world.nav, 0, 10)]).toBeGreaterThan(0);
  });
});
