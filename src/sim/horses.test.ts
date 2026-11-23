import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { GEAR_DEFS, HORSES, secondsToTicks, STARTER_MAP, UNIT_DEFS } from './config';
import { createScenario } from './scenario';
import { carryCapacity } from './systems/gathering';
import { ranchRoom, spawnHerd } from './systems/horses';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { spawnBuilding, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  const ranch = spawnBuilding(world, 'ranch', 0, { x: 10, z: 0 });
  stockpile(world, 0).wood = 300;
  return { world, ranch };
}

describe('horses', () => {
  it('the starter map has wild herds grazing on their pastures', () => {
    const world = createScenario('starter', 1);
    const horses = [...world.units.values()].filter((u) => u.kind === 'horse');
    expect(horses).toHaveLength(STARTER_MAP.pastures.reduce((n, p) => n + p.count, 0));
    const start = horses.map((h) => ({ ...h.pos }));
    runTicks(world, secondsToTicks(20));
    expect(horses.some((h, i) => h.pos.x !== start[i]!.x)).toBe(true);
    for (const h of horses) expect(h.task.kind).toBe('graze');
  });

  it('a wrangler catches a wild horse, leads it home and it joins the ranch', () => {
    const { world, ranch } = setup();
    spawnHerd(world, { x: 22, z: 4 }, 2);
    const worker = spawnUnit(world, 'worker', 0, { x: 10, z: 5 });
    enqueueCommand(world, { type: 'wrangle', playerId: 0, unitIds: [worker.id], buildingId: ranch.id });
    runUntil(world, () => worker.task.kind === 'wrangle' && worker.task.phase === 'catching', 2000);
    runUntil(world, () => ranch.horses === 1, secondsToTicks(HORSES.catchSeconds + 60));
    expect([...world.units.values()].filter((u) => u.kind === 'horse')).toHaveLength(1);
  });

  it('two horses breed a foal that grows into a horse; no breeding without room', () => {
    const { world, ranch } = setup();
    ranch.horses = 2;
    runTicks(world, secondsToTicks(HORSES.breedSeconds) + 2);
    expect(ranch.foals).toHaveLength(1);
    runTicks(world, secondsToTicks(HORSES.foalSeconds) + 2);
    expect(ranch.horses).toBe(3);
    ranch.horses = ranchRoom(world, ranch);
    ranch.foals = [];
    runTicks(world, secondsToTicks(HORSES.breedSeconds) + 2);
    expect(ranch.foals).toHaveLength(0);
  });

  it('pack horses (researched) take a horse; the worker carries three times a load', () => {
    const { world, ranch } = setup();
    world.players[0]!.techs.push('packHorses');
    ranch.horses = 1;
    const worker = spawnUnit(world, 'worker', 0, { x: 10, z: 5 });
    enqueueCommand(world, {
      type: 'fit',
      playerId: 0,
      unitIds: [worker.id],
      buildingId: ranch.id,
      gear: 'horse',
    });
    runTicks(world, 1);
    expect(ranch.horses).toBe(0);
    runUntil(world, () => worker.gear === 'horse', 2000);
    expect(carryCapacity(world, worker)).toBe(
      Math.floor(UNIT_DEFS.worker.carryCapacity * GEAR_DEFS.horse.carry),
    );
  });

  it('a clubman rides out of the ranch a rider, spending a horse; none without horses', () => {
    const { world, ranch } = setup();
    const club = spawnUnit(world, 'clubman', 0, { x: 10, z: 5 });
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [club.id], buildingId: ranch.id });
    runTicks(world, 2);
    expect(club.task.kind).toBe('idle');
    ranch.horses = 1;
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [club.id], buildingId: ranch.id });
    runUntil(world, () => club.kind === 'rider', 2000);
    expect(ranch.horses).toBe(0);
    expect(UNIT_DEFS.rider.speed).toBeGreaterThan(UNIT_DEFS.clubman.speed);
  });

  it('everyone can ride: slingers (after Riding) and scouts mount up at the ranch, faster on horseback', () => {
    const { world, ranch } = setup();
    ranch.horses = 3;
    const sling = spawnUnit(world, 'slinger', 0, { x: 10, z: 5 });
    const scout = spawnUnit(world, 'scout', 0, { x: 11, z: 5 });
    // Slingers need Riding first; scouts don't.
    enqueueCommand(world, {
      type: 'retrain',
      playerId: 0,
      unitIds: [sling.id, scout.id],
      buildingId: ranch.id,
    });
    runUntil(world, () => scout.kind === 'mountedScout', 2000);
    expect(sling.kind).toBe('slinger');
    // The new rider rides off from the door.
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [scout.id], target: { x: 20, z: 12 } });
    world.players[0]!.techs.push('riding');
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [sling.id], buildingId: ranch.id });
    runUntil(world, () => sling.kind === 'horseSlinger', 2000);
    expect(ranch.horses).toBe(1);
    for (const [foot, horse] of [
      ['slinger', 'horseSlinger'],
      ['javelineer', 'horseJavelineer'],
      ['scout', 'mountedScout'],
    ] as const) {
      expect(UNIT_DEFS[horse].speed).toBeGreaterThan(UNIT_DEFS[foot].speed);
      expect(UNIT_DEFS[horse].hp).toBeGreaterThan(UNIT_DEFS[foot].hp);
    }
    expect(UNIT_DEFS.horseJavelineer.damage).toBeGreaterThan(UNIT_DEFS.javelineer.damage);
  });

  it('soldiers leave wild horses alone', () => {
    const { world } = setup();
    spawnHerd(world, { x: 4, z: 8 }, 2);
    const club = spawnUnit(world, 'clubman', 0, { x: 4, z: 6 });
    runTicks(world, 40);
    expect(club.task.kind).toBe('idle');
  });
});
