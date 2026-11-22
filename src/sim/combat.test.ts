import { describe, expect, it } from 'vitest';
import { traineesAt } from './buildings';
import { enqueueCommand } from './commands';
import { COMBAT, UNIT_DEFS } from './config';
import { worldChecksum } from './checksum';
import { hitChance, reachFrom } from './systems/combat';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { addPlayer, isInside, spawnBuilding, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  addPlayer(world, 'Raiders', 0xb83a2e);
  return world;
}

describe('combat', () => {
  it('a clubman attacked by order closes in and kills a lone enemy worker', () => {
    const world = setup();
    const club = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    const foe = spawnUnit(world, 'worker', 1, { x: 8, z: 0 });
    enqueueCommand(world, { type: 'attack', playerId: 0, unitIds: [club.id], targetId: foe.id });
    runUntil(world, () => !world.units.has(foe.id), 2000);
    expect(world.events.some((e) => e.type === 'unitDied') || !world.units.has(foe.id)).toBe(true);
    runTicks(world, 2);
    expect(club.task.kind).toBe('idle');
  });

  it('idle soldiers notice enemies within sight and fight; those hit fight back', () => {
    const world = setup();
    const ours = spawnUnit(world, 'spearman', 0, { x: 0, z: 0 });
    const theirs = spawnUnit(world, 'clubman', 1, { x: 5, z: 0 });
    runTicks(world, 20);
    expect(ours.task.kind).toBe('attack');
    expect(theirs.task.kind).toBe('attack');
    runUntil(world, () => !world.units.has(ours.id) || !world.units.has(theirs.id), 4000);
  });

  it('a soldier does not attack its own side, and workers never start fights', () => {
    const world = setup();
    const a = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    spawnUnit(world, 'clubman', 0, { x: 2, z: 0 });
    const w = spawnUnit(world, 'worker', 0, { x: -2, z: 0 });
    spawnUnit(world, 'worker', 1, { x: -3, z: 0 });
    runTicks(world, 40);
    expect(a.task.kind).toBe('attack'); // it went for the enemy worker
    expect(w.task.kind).toBe('idle');
  });

  it('aim falls with distance: near shots almost always hit, far ones seldom', () => {
    const world = setup();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
    const reach = UNIT_DEFS.slinger.range;
    expect(hitChance(s, 1, reach)).toBeCloseTo(COMBAT.nearAccuracy);
    expect(hitChance(s, reach, reach)).toBeCloseTo(COMBAT.farAccuracy);
    expect(hitChance(s, reach * 0.7, reach)).toBeLessThan(hitChance(s, reach * 0.4, reach));
  });

  it('throwing downhill reaches further, uphill less; melee reach does not change', () => {
    const world = setup();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
    const c = spawnUnit(world, 'clubman', 0, { x: 2, z: 0 });
    const flat = reachFrom(world, s, 0);
    expect(reachFrom(world, s, 4)).toBeCloseTo(flat * (1 + 4 * COMBAT.downhillPerMeter));
    expect(reachFrom(world, s, 100)).toBeCloseTo(flat * (1 + COMBAT.maxDownhill));
    expect(reachFrom(world, s, -100)).toBeCloseTo(flat * (1 + COMBAT.maxUphill));
    expect(reachFrom(world, c, 5)).toBe(reachFrom(world, c, 0));
  });

  it('slingers throw from a distance and keep it', () => {
    const world = setup();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
    const foe = spawnUnit(world, 'worker', 1, { x: 9, z: 0 });
    enqueueCommand(world, { type: 'attack', playerId: 0, unitIds: [s.id], targetId: foe.id });
    runUntil(world, () => world.events.some((e) => e.type === 'attack'), 400);
    // It threw from where it stood (in reach already): no walking up to the target.
    expect(s.pos.x).toBeLessThan(1);
  });

  it('soldiers drill in their hall until fully drilled, then come out', () => {
    const world = setup();
    const yard = spawnBuilding(world, 'trainingYard', 0, { x: 0, z: 0 });
    const c = spawnUnit(world, 'clubman', 0, { x: 0, z: 5 });
    const w = spawnUnit(world, 'worker', 0, { x: 1, z: 5 });
    enqueueCommand(world, { type: 'drill', playerId: 0, unitIds: [c.id, w.id], buildingId: yard.id });
    expect(traineesAt(world, yard)).toEqual([]);
    runUntil(world, () => isInside(c), 400);
    expect(w.task.kind).toBe('idle');
    // Drilling inside counts as training there (the yard shows soldiers drilling).
    // The yard shows who: a clubman, a recruit at first and better drilled as he goes.
    const first = traineesAt(world, yard);
    expect(first.map((t) => t.kind)).toEqual(['clubman']);
    runTicks(world, 20 * 60);
    expect(traineesAt(world, yard)[0]?.skill ?? 0).toBeGreaterThan(first[0]?.skill ?? 0);
    runUntil(world, () => !isInside(c), 20 * COMBAT.drill.seconds + 400);
    expect(traineesAt(world, yard)).toEqual([]);
    expect(c.drilled).toBeGreaterThanOrEqual(20 * COMBAT.drill.seconds);
  });

  it('the Training Yard trains clubmen; the range turns clubmen into slingers', () => {
    const world = setup();
    const yard = spawnBuilding(world, 'trainingYard', 0, { x: 0, z: 0 });
    const range = spawnBuilding(world, 'throwingRange', 0, { x: 12, z: 0 });
    spawnBuilding(world, 'townHall', 0, { x: -14, z: 0 });
    stockpile(world, 0).wood = 200;
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: yard.id, unit: 'clubman' });
    runUntil(world, () => [...world.units.values()].some((u) => u.kind === 'clubman'), 1000);
    const club = [...world.units.values()].find((u) => u.kind === 'clubman')!;
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [club.id], buildingId: range.id });
    runUntil(world, () => club.kind === 'slinger', 2000);
  });

  it('raiders march on the town hall; fights are deterministic', () => {
    const play = (): number => {
      const world = setup();
      spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
      for (let i = 0; i < 3; i++) spawnUnit(world, 'clubman', 0, { x: 4 + i, z: 8 });
      spawnUnit(world, 'slinger', 0, { x: 2, z: 9 });
      enqueueCommand(world, { type: 'devCheat', playerId: 0, cheat: 'spawnRaiders' });
      runTicks(world, 20 * 60);
      return worldChecksum(world);
    };
    expect(play()).toBe(play());
  });
});
