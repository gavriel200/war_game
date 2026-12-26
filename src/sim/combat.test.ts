import { describe, expect, it } from 'vitest';
import { traineesAt } from './buildings';
import { enqueueCommand } from './commands';
import { COMBAT, UNIT_DEFS, WALLS, WATCHTOWER } from './config';
import { worldChecksum } from './checksum';
import { hitChance, highGroundFactor, nearestEnemy, reachFrom, standingHeight } from './systems/combat';
import { terrainHeight } from './terrain';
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

  it('aim falls with every metre: near shots almost always hit, the longest throws seldom', () => {
    const world = setup();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
    expect(hitChance(s, 1)).toBeCloseTo(COMBAT.aim.near);
    // A sling's full reach misses more than a javelin's (the more range, the less accurate).
    expect(hitChance(s, UNIT_DEFS.slinger.range)).toBeLessThan(hitChance(s, UNIT_DEFS.javelineer.range));
    expect(hitChance(s, UNIT_DEFS.slinger.range)).toBeCloseTo(0.41);
    expect(hitChance(s, 60)).toBeCloseTo(COMBAT.aim.floor);
  });

  it('a wall-walk or a tower deck is high ground too', () => {
    const world = setup();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
    expect(standingHeight(world, s)).toBe(0);
    s.task = { kind: 'wallGuard', spot: { x: 0, z: 0 }, foot: { x: 0, z: 1 }, phase: 'onWall' };
    expect(standingHeight(world, s)).toBe(WALLS.walkHeight);
    const tower = spawnBuilding(world, 'watchtower', 0, { x: 8, z: 8 });
    s.task = { kind: 'garrison', buildingId: tower.id, phase: 'inside' };
    expect(standingHeight(world, s)).toBe(WATCHTOWER.height[0]);
    expect(highGroundFactor(standingHeight(world, s))).toBeGreaterThan(1);
  });

  it('strikes from higher ground hit harder, from below softer', () => {
    expect(highGroundFactor(2)).toBeCloseTo(1.1);
    expect(highGroundFactor(10)).toBeCloseTo(1 + COMBAT.highGround.max);
    expect(highGroundFactor(-10)).toBeCloseTo(1 + COMBAT.highGround.min);
    expect(highGroundFactor(0)).toBe(1);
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

  it('high ground: a fighter looking down notices enemies further than one looking up', () => {
    const world = createTestWorld(1, 'highlands');
    addPlayer(world, 'Raiders', 0xb83a2e);
    const t = world.terrain;
    const sight = UNIT_DEFS.clubman.sight;
    const d = sight * 1.15;
    // A slope where two spots d m apart differ by 6 m or more.
    let pair: [{ x: number; z: number }, { x: number; z: number }] | null = null;
    const half = t.playableHalfSize - 10;
    for (let x = -half; x <= half && !pair; x += 2)
      for (let z = -half; z <= half && !pair; z += 2) {
        const a = { x, z };
        const b = { x: x + d, z };
        if (terrainHeight(t, a.x, a.z) - terrainHeight(t, b.x, b.z) > 6) pair = [a, b];
      }
    expect(pair).not.toBeNull();
    if (!pair) return;
    const high = spawnUnit(world, 'clubman', 0, pair[0]);
    const low = spawnUnit(world, 'clubman', 1, pair[1]);
    expect(nearestEnemy(world, high, sight)?.id).toBe(low.id);
    expect(nearestEnemy(world, low, sight)).toBeUndefined();
  });

  it('a raider battering a building turns on a worker who comes close, then goes back to it', () => {
    const world = setup();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 4 });
    enqueueCommand(world, { type: 'attack', playerId: 1, unitIds: [raider.id], targetId: store.id });
    runTicks(world, 40);
    const worker = spawnUnit(world, 'worker', 0, { x: 2, z: 5 });
    worker.task = { kind: 'idle' };
    runUntil(world, () => !world.units.has(worker.id), 20 * 30);
    expect(world.units.has(worker.id)).toBe(false);
    runTicks(world, 20);
    expect(raider.task).toMatchObject({ kind: 'attack', targetId: store.id });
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
