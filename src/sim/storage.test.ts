import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS } from './config';
import { buildingCapacity, findDropoff, pay, playerStock, refund, storageCapacity } from './storage';
import { createTestWorld, give, runTicks, runUntil } from './testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  // The town hall keeps nothing (a new game starts with a wood store beside it): `hall` is that
  // wood store, `store` a second store that takes everything.
  spawnBuilding(world, 'townHall', 0, { x: 0, z: -14 });
  const hall = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
  hall.accepts = ['wood'];
  const store = spawnBuilding(world, 'storehouse', 0, { x: 14, z: 0 });
  return { world, hall, store };
}

describe('resources live in buildings', () => {
  it('capacity is the sum over finished buildings; a site holds nothing', () => {
    const { world } = setup();
    const wood = BUILDING_DEFS.storehouse.storage.wood! * 2;
    expect(storageCapacity(world, 0, 'wood')).toBe(wood);
    const site = spawnBuilding(world, 'storehouse', 0, { x: -14, z: 0 }, false);
    expect(buildingCapacity(world, site, 'wood')).toBe(0);
    expect(storageCapacity(world, 0, 'wood')).toBe(wood);
  });

  it('gatherers drop off at the nearest building with room, and the wood is kept there', () => {
    const { world, hall, store } = setup();
    const worker = spawnUnit(world, 'worker', 0, { x: 12, z: 5 });
    const tree = spawnResourceNode(world, 'tree', { x: 16, z: 6 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
    runUntil(world, () => store.store.wood > 0);
    expect(hall.store.wood).toBe(0);
    // Storehouse full of wood: the next load goes to the wood store.
    store.store.wood = buildingCapacity(world, store, 'wood');
    runUntil(world, () => hall.store.wood > 0);
  });

  it('a storehouse only takes the resources ticked for it', () => {
    const { world, store } = setup();
    enqueueCommand(world, { type: 'setStoreFilter', playerId: 0, buildingId: store.id, accepts: ['stone'] });
    runTicks(world, 1);
    expect(store.accepts).toEqual(['stone']);
    expect(buildingCapacity(world, store, 'wood')).toBe(0);
    expect(buildingCapacity(world, store, 'stone')).toBe(BUILDING_DEFS.storehouse.storage.stone);
    expect(findDropoff(world, 0, 'wood', store.pos)?.id).toBe(
      world.buildings.size > 0 ? setupHallId(world) : -1,
    );
  });

  it('paying takes from the stores (the given building first), refunds go where there is room', () => {
    const { world, hall, store } = setup();
    hall.store.wood = 30;
    store.store.wood = 50;
    expect(pay(world, 0, { wood: 60 }, store)).toBe(true);
    expect(store.store.wood).toBe(0);
    expect(hall.store.wood).toBe(20);
    expect(pay(world, 0, { wood: 21 })).toBe(false);
    expect(hall.store.wood).toBe(20);
    refund(world, 0, { gold: 40 });
    // The wood store keeps no gold, the other store does.
    expect(store.store.gold).toBe(40);
    expect(playerStock(world, 0)).toEqual({ wood: 20, stone: 0, gold: 40 });
  });

  it('storehouses upgrade once researched, each level adding room', () => {
    const world = createTestWorld();
    // A hall high enough for every level (nothing outgrows the hall).
    spawnBuilding(world, 'townHall', 0, { x: -30, z: -30 }).level = 5;
    const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
    store.accepts = ['wood'];
    const levels = BUILDING_DEFS.storehouse.levels!;
    give(world, 0, levels[0]!.cost, 2);
    const upgrade = () => {
      enqueueCommand(world, { type: 'upgrade', playerId: 0, buildingId: store.id });
      runTicks(world, 1);
    };
    upgrade();
    expect(store.upgrade).toBeNull(); // needs Joinery
    world.players[0]!.techs.push('joinery');
    upgrade();
    expect(store.upgrade).not.toBeNull();
    const builder = spawnUnit(world, 'worker', 0, { x: 0, z: 3 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [builder.id], buildingId: store.id });
    runUntil(world, () => store.level === 2);
    expect(buildingCapacity(world, store, 'wood')).toBe(
      (BUILDING_DEFS.storehouse.storage.wood ?? 0) + (levels[0]!.storage?.wood ?? 0),
    );
  });
});

describe('one resource per store, General Stores keep all', () => {
  it('a storehouse keeps exactly one resource; switching to another is allowed, keeping two is not', () => {
    const world = createTestWorld();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 10, z: 0 });
    store.accepts = ['wood'];
    enqueueCommand(world, {
      type: 'setStoreFilter',
      playerId: 0,
      buildingId: store.id,
      accepts: ['wood', 'stone'],
    });
    runTicks(world, 1);
    expect(store.accepts).toEqual(['wood']);
    enqueueCommand(world, { type: 'setStoreFilter', playerId: 0, buildingId: store.id, accepts: ['stone'] });
    runTicks(world, 1);
    expect(store.accepts).toEqual(['stone']);
  });

  it('a General Store takes wood, stone and gold', () => {
    const world = createTestWorld();
    const wh = spawnBuilding(world, 'warehouse', 0, { x: 10, z: 0 });
    for (const r of ['wood', 'stone', 'gold'] as const) expect(buildingCapacity(world, wh, r)).toBe(200);
  });
});

/** The wood store's id in a setup() world (the second building placed). */
function setupHallId(world: ReturnType<typeof createTestWorld>): number {
  return [...world.buildings.values()].filter((b) => b.kind === 'storehouse')[0]?.id ?? -1;
}
