import { describe, expect, it } from 'vitest';
import { buildingHp, buildingMaxHp } from './buildings';
import { enqueueCommand } from './commands';
import { BUILDING_COMBAT, BUILDING_DEFS, LOOSE_GOODS } from './config';
import { destroyBuilding } from './systems/combat';
import { isWalkable } from './nav/navGrid';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { addPlayer, spawnBuilding, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  addPlayer(world, 'Raiders', 0xb83a2e);
  return world;
}

describe('buildings under attack', () => {
  it('every building has health, more at higher levels; a site only for the share built', () => {
    const world = setup();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 10, z: 0 });
    expect(buildingHp(store)).toBe(BUILDING_DEFS.storehouse.hp);
    store.level = 3;
    expect(buildingMaxHp(store)).toBeGreaterThan(BUILDING_DEFS.storehouse.hp * 1.5);
    const site = spawnBuilding(world, 'storehouse', 0, { x: -10, z: 0 }, false);
    expect(buildingMaxHp(site)).toBeLessThan(BUILDING_DEFS.storehouse.hp * 0.2);
  });

  it('soldiers ordered at an enemy building strike it down; what it held spills out', () => {
    const world = setup();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    store.accepts = ['wood'];
    store.store.wood = 100;
    const clubs = [0, 1, 2].map((i) => spawnUnit(world, 'clubman', 1, { x: 6 + i, z: 0 }));
    enqueueCommand(world, {
      type: 'attack',
      playerId: 1,
      unitIds: clubs.map((c) => c.id),
      targetId: store.id,
    });
    runTicks(world, 60);
    expect(store.damage).toBeGreaterThan(0);
    runUntil(world, () => !world.buildings.has(store.id), 20 * 400);
    expect(world.buildings.has(store.id)).toBe(false);
    // Rubble: its stock and a share of what it cost lie spread over the ruin as piles.
    const piles = [...world.nodes.values()].filter((n) => n.kind === 'woodPile');
    const salvage = Math.floor((BUILDING_DEFS.storehouse.cost.wood ?? 0) * BUILDING_COMBAT.salvageShare);
    expect(piles.reduce((n, p) => n + p.amount, 0)).toBe(100 + salvage);
    expect(piles.length).toBeGreaterThan(1);
    for (const p of piles) expect(p.amount).toBeLessThanOrEqual(BUILDING_COMBAT.rubblePile * 2);
  });

  it("a destroyed store's goods go to the ground, not into its owner's other stores", () => {
    const world = setup();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    store.accepts = ['wood'];
    store.store.wood = 60;
    const other = spawnBuilding(world, 'storehouse', 0, { x: 20, z: 0 });
    other.accepts = ['wood'];
    destroyBuilding(world, store);
    expect(other.store.wood).toBe(0);
    const onGround = [...world.nodes.values()]
      .filter((n) => n.kind === 'woodPile')
      .reduce((n, p) => n + p.amount, 0);
    expect(onGround).toBeGreaterThanOrEqual(60);
    // Rubble lingers longer than a dropped load before it rots.
    runTicks(world, 20 * (LOOSE_GOODS.lingerSeconds.pile + 30));
    const later = [...world.nodes.values()]
      .filter((n) => n.kind === 'woodPile')
      .reduce((n, p) => n + p.amount, 0);
    expect(later).toBe(onGround);
  });

  it('idle soldiers attack enemy buildings they see when nobody is about', () => {
    const world = setup();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    const club = spawnUnit(world, 'clubman', 1, { x: 5, z: 0 });
    runTicks(world, 30);
    expect(club.task.kind).toBe('attack');
    expect(club.task.kind === 'attack' && club.task.targetId).toBe(store.id);
  });

  it('builders repair a damaged building', () => {
    const world = setup();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    store.damage = 100;
    const w = spawnUnit(world, 'worker', 0, { x: 4, z: 0 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [w.id], buildingId: store.id });
    runUntil(world, () => store.damage === 0, 20 * 200);
    expect(store.damage).toBe(0);
    runTicks(world, 2);
    expect(w.task.kind).toBe('idle');
  });
});

describe('walls and gates under attack', () => {
  function walled() {
    const world = setup();
    world.players[0]!.devInstantBuild = true;
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    stockpile(world, 0).wood = 500;
    // A closed square of wall round the hall.
    enqueueCommand(world, {
      type: 'placeLine',
      playerId: 0,
      building: 'fence',
      points: [
        { x: -12, z: 12 },
        { x: 12, z: 12 },
        { x: 12, z: -12 },
        { x: -12, z: -12 },
        { x: -12, z: 12 },
      ],
    });
    runTicks(world, 2);
    return world;
  }

  it('raiders who find the way shut knock a hole in the wall and march on', () => {
    const world = walled();
    expect(isWalkable(world.nav, 0, 12)).toBe(false);
    const raiders = [0, 1, 2].map((i) => spawnUnit(world, 'clubman', 1, { x: -1 + i, z: 20 }));
    for (const r of raiders) r.task = { kind: 'attackMove', target: { x: 0, z: 4 } };
    runUntil(world, () => world.events.some((e) => e.type === 'wallBreached'), 20 * 120);
    // The north side is split in two either side of the hole.
    expect(world.structures.filter((s) => s.kind === 'fence').length).toBe(5);
    expect(raiders.some((r) => r.pos.z < 11)).toBe(false);
    runUntil(world, () => raiders.some((r) => r.pos.z < 10), 20 * 30);
    expect(raiders.some((r) => r.pos.z < 10)).toBe(true);
  });

  it('a raider chasing someone behind the wall breaks in instead of circling outside', () => {
    const world = walled();
    const inside = spawnUnit(world, 'spearman', 0, { x: 0, z: 4 });
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 18 });
    raider.task = { kind: 'attack', targetId: inside.id };
    runUntil(world, () => raider.task.kind === 'breach', 20 * 30);
    expect(raider.task.kind).toBe('breach');
    // It comes back for its man once the wall is open.
    expect(raider.resume?.kind).toBe('attackMove');
  });

  it("a cut-off spot isn't searched again for a while (a failed search costs the whole map)", () => {
    const world = walled();
    const walker = spawnUnit(world, 'worker', 1, { x: 0, z: 13.6 });
    enqueueCommand(world, {
      type: 'move',
      playerId: 1,
      unitIds: [walker.id],
      target: { x: 0, z: 0 },
      route: 'direct',
    });
    runTicks(world, 2);
    const failed = walker.unreachable;
    expect(failed).not.toBeNull();
    // Walks the partial path to the wall, then stops; a new order nearby doesn't search again.
    runUntil(world, () => walker.task.kind === 'idle', 20 * 20);
    enqueueCommand(world, {
      type: 'move',
      playerId: 1,
      unitIds: [walker.id],
      target: { x: 1, z: 1 },
      route: 'direct',
    });
    runTicks(world, 2);
    expect(walker.task.kind).toBe('idle');
    expect(walker.unreachable?.tick).toBe(failed?.tick);
  });

  it('a gate shuts when enemies come near and opens when they have gone', () => {
    const world = walled();
    world.players[0]!.techs.push('gates');
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'gate',
      pos: { x: 0, z: 12 },
      unitIds: [],
    });
    runTicks(world, 2);
    const gate = [...world.buildings.values()].find((b) => b.kind === 'gate')!;
    expect(gate.complete).toBe(true);
    // Open to its owner's people, wall to everyone else, shut or not.
    expect(isWalkable(world.nav, 0, 12, 0)).toBe(true);
    expect(isWalkable(world.nav, 0, 12, 1)).toBe(false);
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 22 });
    runTicks(world, 12);
    expect(gate.closed).toBe(true);
    expect(isWalkable(world.nav, 0, 12, 0)).toBe(true);
    expect(isWalkable(world.nav, 0, 12, 1)).toBe(false);
    world.units.delete(raider.id);
    runTicks(world, 12);
    expect(gate.closed).toBe(false);
  });

  it("the owner's people walk through their gate even while it is shut; raiders can't", () => {
    const world = walled();
    world.players[0]!.techs.push('gates');
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'gate',
      pos: { x: 0, z: 12 },
      unitIds: [],
    });
    runTicks(world, 2);
    // A raider waits outside (it keeps the gate shut); a worker outside walks home through it.
    const raider = spawnUnit(world, 'clubman', 1, { x: 6, z: 24 });
    raider.task = { kind: 'move', target: { x: 0, z: 4 }, route: 'direct' };
    const worker = spawnUnit(world, 'worker', 0, { x: -2, z: 18 });
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: { x: 0, z: 4 } });
    runUntil(world, () => worker.pos.z < 6, 20 * 30);
    expect(worker.pos.z).toBeLessThan(6);
    // The raider never got inside by the gate.
    runTicks(world, 20 * 10);
    expect(raider.pos.z).toBeGreaterThan(11);
  });
});
