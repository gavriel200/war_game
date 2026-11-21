import { describe, expect, it } from 'vitest';
import { checkPlacement } from '../buildingPlacement';
import { enqueueCommand } from '../commands';
import { BUILDING_DEFS, MAX_TRAIN_QUEUE, secondsToTicks, TICK_RATE, UNIT_DEFS } from '../config';
import { footprintDistance } from '../footprint';
import { createStartingScenario } from '../scenario';
import { createTestWorld, give, runTicks, runUntil, stockpile } from '../testUtils';
import {
  isInside,
  populationCap,
  populationUsed,
  spawnBuilding,
  spawnResourceNode,
  spawnUnit,
  type World,
} from '../world';
import { storageCapacity } from '../storage';
import type { Vec2 } from '../core/vec2';
import type { BuildingKind } from '../types';

const WORKSHOP_COST = BUILDING_DEFS.miningWorkshop.cost.wood ?? 0;
/** A worker's price, and the wood part of it (tests count the wood). */
const WORKER = BUILDING_DEFS.townHall.trains[0]!.cost;
/** Workers cost wood in the Wood Age. */
const WORKER_COST = WORKER.wood ?? 0;
const RETRAIN = BUILDING_DEFS.miningWorkshop.retrains[0]!.cost;

function setup() {
  const world = createTestWorld();
  world.players[0]!.techs.push('quarrying'); // the workshop needs it
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  // Storage lives in storehouses (this one takes everything).
  const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: -10 });
  const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 6 });
  return { world, hall, store, worker, stock: stockpile(world, 0) };
}

function placeWorkshop(world: World, unitIds: number[], pos = { x: 10, z: 6 }) {
  enqueueCommand(world, { type: 'placeBuilding', playerId: 0, building: 'miningWorkshop', pos, unitIds });
  runTicks(world, 1);
  return [...world.buildings.values()].find((b) => b.kind === 'miningWorkshop');
}

function buildWorkshop(world: World, unitIds: number[]) {
  stockpile(world, 0).wood += WORKSHOP_COST;
  give(world, 0, RETRAIN, 2); // what training miners there costs
  const site = placeWorkshop(world, unitIds)!;
  runUntil(world, () => site.complete);
  return site;
}

describe('building a mining workshop', () => {
  it('is a blueprint: nothing is paid and nobody is sent until builders are assigned', () => {
    const { world, worker, stock } = setup();
    stock.wood = WORKSHOP_COST + 5;
    const site = placeWorkshop(world, [])!;
    expect(site.complete).toBe(false);
    runTicks(world, 40);
    expect(stock.wood).toBe(WORKSHOP_COST + 5);
    expect(worker.task.kind).toBe('idle');
    expect(site.buildProgress).toBe(0);
  });

  it('builders carry the wood from storage to the site, then build', () => {
    const { world, worker, stock } = setup();
    stock.wood = WORKSHOP_COST + 5;
    const site = placeWorkshop(world, [worker.id])!;
    let carried = false;
    const ticks = runUntil(world, () => {
      if (worker.cargo?.resource === 'wood') carried = true;
      // Never more work done than the materials brought so far allow.
      expect(site.buildProgress).toBeLessThanOrEqual(
        Math.ceil(
          (secondsToTicks(BUILDING_DEFS.miningWorkshop.buildSeconds) * site.delivered.wood) / WORKSHOP_COST,
        ),
      );
      return site.complete;
    });
    expect(carried).toBe(true);
    expect(site.delivered.wood).toBe(WORKSHOP_COST);
    expect(stock.wood).toBe(5);
    expect(ticks).toBeGreaterThanOrEqual(secondsToTicks(BUILDING_DEFS.miningWorkshop.buildSeconds));
    expect(world.events.some((e) => e.type === 'buildingComplete')).toBe(true);
    runTicks(world, 1); // builders notice the next tick
    expect(worker.task.kind).toBe('idle');
  });

  it('goes faster with more builders', () => {
    const one = setup();
    one.stock.wood = WORKSHOP_COST;
    const siteA = placeWorkshop(one.world, [one.worker.id])!;
    const slow = runUntil(one.world, () => siteA.complete);

    const three = setup();
    const helpers = [
      spawnUnit(three.world, 'worker', 0, { x: 1, z: 6 }),
      spawnUnit(three.world, 'worker', 0, { x: -1, z: 6 }),
    ];
    three.stock.wood = WORKSHOP_COST;
    const siteB = placeWorkshop(three.world, [three.worker.id, ...helpers.map((h) => h.id)])!;
    const fast = runUntil(three.world, () => siteB.complete);
    expect(fast).toBeLessThan(slow * 0.6);
  });

  it('builders wait when there is no wood, and carry on once there is', () => {
    const { world, worker, stock } = setup();
    const site = placeWorkshop(world, [worker.id])!;
    runTicks(world, 200);
    expect(worker.task.kind === 'build' && worker.task.phase).toBe('wait');
    expect(site.buildProgress).toBe(0);
    stock.wood = WORKSHOP_COST;
    runUntil(world, () => site.complete);
  });

  it('a gatherer sent to build goes back to gathering when it is done', () => {
    const { world, worker, stock } = setup();
    stock.wood = WORKSHOP_COST;
    const tree = spawnResourceNode(world, 'tree', { x: -8, z: 6 }, 500);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
    runTicks(world, 20);
    const site = placeWorkshop(world, [])!;
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runUntil(world, () => site.complete);
    runTicks(world, 2);
    expect(worker.task.kind === 'gather' && worker.task.nodeId).toBe(tree.id);
  });

  it('workers build slowly: a builder is four times as fast', () => {
    expect(UNIT_DEFS.builder.buildRate).toBe(4 * UNIT_DEFS.worker.buildRate);
  });

  it('auto builders go to a new blueprint by themselves; manual ones wait to be sent', () => {
    const { world, stock } = setup();
    stock.wood += WORKSHOP_COST;
    const auto = spawnUnit(world, 'builder', 0, { x: 4, z: 8 });
    const manual = spawnUnit(world, 'builder', 0, { x: -4, z: 8 });
    enqueueCommand(world, { type: 'setAutoBuild', playerId: 0, unitIds: [manual.id], on: false });
    expect(auto.autoBuild).toBe(true);
    const site = placeWorkshop(world, [])!;
    runTicks(world, secondsToTicks(2));
    expect(auto.task.kind === 'build' && auto.task.buildingId === site.id).toBe(true);
    expect(manual.task.kind).toBe('idle');
    runUntil(world, () => site.complete);
    // Done: back to idle, nothing left to build.
    runTicks(world, 2);
    expect(auto.task.kind).toBe('idle');
  });

  it('cancelling a site gives back the wood brought so far and frees the ground', () => {
    const { world, worker, stock } = setup();
    stock.wood = WORKSHOP_COST;
    const site = placeWorkshop(world, [worker.id])!;
    runUntil(world, () => site.delivered.wood > 0);
    enqueueCommand(world, { type: 'cancelBuilding', playerId: 0, buildingId: site.id });
    runTicks(world, 3);
    expect(world.buildings.has(site.id)).toBe(false);
    expect(stock.wood + (worker.cargo?.amount ?? 0)).toBe(WORKSHOP_COST);
    expect(checkPlacement(world, 0, 'miningWorkshop', site.pos)).toBe('ok');
  });

  it('refuses sites that overlap something or leave the map', () => {
    const { world } = setup();
    expect(checkPlacement(world, 0, 'miningWorkshop', { x: 10, z: 6 })).toBe('ok');
    expect(checkPlacement(world, 0, 'miningWorkshop', { x: 3, z: 1 })).toBe('blocked');
    const edge = world.terrain.playableHalfSize;
    expect(checkPlacement(world, 0, 'miningWorkshop', { x: edge - 0.5, z: 0 })).toBe('outOfBounds');
    // The command checks it too: nothing is placed.
    placeWorkshop(world, [], { x: 3, z: 1 });
    expect(world.buildings.size).toBe(2); // the hall and the test's storehouse
  });

  it('is not a drop-off or a training place until it is finished', () => {
    const { world, worker } = setup();
    const site = placeWorkshop(world, [])!;
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runTicks(world, 2);
    expect(worker.task.kind).toBe('idle');
  });
});

describe('training miners', () => {
  it('a worker goes into the workshop, trains, and comes out a miner at the door', () => {
    const { world, worker } = setup();
    const workshop = buildWorkshop(world, [worker.id]);
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [worker.id], buildingId: workshop.id });
    runUntil(world, () => isInside(worker));
    const seconds = BUILDING_DEFS.miningWorkshop.retrains[0]!.seconds;
    runTicks(world, secondsToTicks(seconds) - 2);
    expect(worker.kind).toBe('worker');
    runUntil(world, () => worker.kind === 'miner', 10);
    expect(isInside(worker)).toBe(false);
    expect(worker.pos.z).toBeGreaterThan(workshop.pos.z + 1.6);
    expect(world.events.some((e) => e.type === 'unitReady' && e.retrained)).toBe(true);
  });

  it('only workers can be retrained', () => {
    const { world, worker } = setup();
    const workshop = buildWorkshop(world, [worker.id]);
    const miner = spawnUnit(world, 'miner', 0, { x: 4, z: 8 });
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [miner.id], buildingId: workshop.id });
    runTicks(world, 2);
    expect(miner.task.kind).toBe('idle');
  });
});

describe('who gathers what', () => {
  it('workers chop wood but cannot mine; miners mine stone and gold but cannot chop', () => {
    const { world, worker } = setup();
    spawnBuilding(world, 'miningWorkshop', 0, { x: -8, z: -8 }); // somewhere to keep gold
    const miner = spawnUnit(world, 'miner', 0, { x: 2, z: 6 });
    const gold = spawnResourceNode(world, 'goldDeposit', { x: -8, z: 8 });
    const tree = spawnResourceNode(world, 'tree', { x: 8, z: 8 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id, miner.id], nodeId: gold.id });
    runTicks(world, 2);
    expect(worker.task.kind).toBe('idle');
    expect(miner.task.kind).toBe('gather');
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id, miner.id], nodeId: tree.id });
    runTicks(world, 2);
    expect(worker.task.kind).toBe('gather');
    expect(miner.task.kind).toBe('gather'); // still on the gold
    expect(UNIT_DEFS.miner.gathers).toEqual(['stone', 'gold']);
  });

  it('miners bring gold and stone to the nearest store that takes them', () => {
    const { world, store, stock } = setup();
    const miner = spawnUnit(world, 'miner', 0, { x: 8, z: -8 });
    const gold = spawnResourceNode(world, 'goldDeposit', { x: 12, z: -8 });
    const stone = spawnResourceNode(world, 'stoneDeposit', { x: 8, z: -14 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [miner.id], nodeId: gold.id });
    runUntil(world, () => stock.gold > 0);
    const deposit = world.events.find((e) => e.type === 'resourceDeposited');
    const footprint = BUILDING_DEFS.storehouse.footprint;
    expect(deposit && footprintDistance(footprint, store.pos, deposit.pos)).toBeLessThan(1);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [miner.id], nodeId: stone.id });
    runUntil(world, () => stock.stone > 0);
  });
});

describe('buying workers at the town hall', () => {
  it('costs gold and brings a new worker out of the door after the training time', () => {
    const { world, hall, stock } = setup();
    give(world, 0, WORKER);
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    runTicks(world, 1);
    expect(stock.gold).toBe(0);
    expect(hall.queue).toEqual(['worker']);
    const seconds = BUILDING_DEFS.townHall.trains[0]!.seconds;
    runUntil(world, () => world.units.size === 2, seconds * TICK_RATE + 5);
    const newcomer = [...world.units.values()][1]!;
    expect(newcomer.kind).toBe('worker');
    expect(newcomer.pos.z).toBeGreaterThan(4);
    expect(hall.queue).toEqual([]);
  });

  it('refuses orders you cannot afford and caps the queue', () => {
    const { world, hall, stock } = setup();
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    runTicks(world, 1);
    expect(hall.queue).toEqual([]);
    give(world, 0, WORKER, MAX_TRAIN_QUEUE + 2);
    for (let i = 0; i < MAX_TRAIN_QUEUE + 2; i++)
      enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    runTicks(world, 1);
    // Capped by the queue size or by room in the town (units + queue), whichever comes first.
    const queued = Math.min(MAX_TRAIN_QUEUE, populationCap(world, 0) - 1);
    expect(hall.queue.length).toBe(queued);
    expect(stock.wood).toBe(WORKER_COST * (MAX_TRAIN_QUEUE + 2 - queued));
  });

  it('cancelling an order gives the cost back', () => {
    const { world, hall, stock } = setup();
    give(world, 0, WORKER, 2);
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    runTicks(world, 40);
    enqueueCommand(world, { type: 'cancelTrain', playerId: 0, buildingId: hall.id, index: 0 });
    runTicks(world, 1);
    expect(stock.wood).toBe(WORKER_COST);
    expect(hall.queue.length).toBe(1);
    expect(hall.queueProgress).toBeLessThan(3);
  });
});

describe('the starter map', () => {
  it('has gold to mine', () => {
    const world = createStartingScenario(1);
    const gold = [...world.nodes.values()].filter((n) => n.kind === 'goldDeposit');
    expect(gold.length).toBeGreaterThanOrEqual(2);
  });

  it('the whole loop works: wood → workshop → miner → gold → a new worker', () => {
    const world = createStartingScenario(1);
    world.players[0]!.techs.push('quarrying');
    const stock = stockpile(world, 0);
    const workers = [...world.units.values()];
    const ids = workers.map((u) => u.id);
    const hall = [...world.buildings.values()][0]!;
    const tree = [...world.nodes.values()].find((n) => n.kind === 'tree')!;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: ids, nodeId: tree.id });
    // First a wood store (the hall only keeps a small stash), then a gold store.
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'storehouse',
      pos: { x: 5, z: 7 },
      unitIds: [],
      store: 'wood',
    });
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'storehouse',
      pos: freeSpot(world, 'storehouse', { x: -7, z: -7 }),
      unitIds: [],
      store: 'gold',
    });
    runTicks(world, 1);
    // The starting Wood Store is already built; these two are new.
    const stores = [...world.buildings.values()].filter((b) => b.kind === 'storehouse' && !b.complete);
    expect(stores.map((b) => b.accepts)).toEqual([['wood'], ['gold']]);
    for (const b of stores) {
      runUntil(world, () => stock.wood >= (BUILDING_DEFS.storehouse.cost.wood ?? 0), 20_000);
      enqueueCommand(world, { type: 'build', playerId: 0, unitIds: ids, buildingId: b.id });
      runUntil(world, () => b.complete, 10_000);
      runTicks(world, 2);
      enqueueCommand(world, {
        type: 'gather',
        playerId: 0,
        unitIds: ids,
        nodeId: [...world.nodes.values()].find((n) => n.kind === 'tree')!.id,
      });
    }
    runUntil(world, () => stock.wood >= WORKSHOP_COST, 20_000);
    const site = placeWorkshop(world, ids, { x: -4, z: -12 });
    expect(site).toBeDefined();
    runUntil(world, () => site!.complete, 10_000);
    runUntil(world, () => stock.wood >= (RETRAIN.wood ?? 0) + (WORKER.wood ?? 0), 20_000);
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [ids[0]!], buildingId: site!.id });
    runUntil(world, () => workers[0]!.kind === 'miner', 5_000);
    const gold = [...world.nodes.values()].find((n) => n.kind === 'goldDeposit')!;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [ids[0]!], nodeId: gold.id });
    runUntil(world, () => stock.gold >= 10, 20_000);
    runUntil(world, () => stock.wood >= WORKER_COST, 20_000);
    enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    runUntil(world, () => world.units.size === 4, 2_000);
  });
});

describe('limits', () => {
  it('the town hall houses 8: no more workers can be ordered once units + queue reach it', () => {
    const { world, hall, stock } = setup();
    give(world, 0, WORKER, 20);
    for (let i = 0; i < 6; i++) spawnUnit(world, 'worker', 0, { x: -6 + i, z: 8 });
    expect(populationCap(world, 0)).toBe(BUILDING_DEFS.townHall.population);
    for (let i = 0; i < 5; i++)
      enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
    runTicks(world, 1);
    // 7 units + 1 queued = 8: the other orders were refused (and not paid).
    expect(hall.queue).toHaveLength(1);
    expect(populationUsed(world, 0)).toBe(8);
    expect(stock.wood).toBe(WORKER_COST * 19);
  });

  it('storage lives in storehouses; the hall only keeps a small wood stash', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    spawnBuilding(world, 'miningWorkshop', 0, { x: 10, z: 6 });
    expect(storageCapacity(world, 0, 'wood')).toBe(BUILDING_DEFS.townHall.storage.wood);
    expect(storageCapacity(world, 0, 'gold')).toBe(0);
    stockpile(world, 0).wood = 40;
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'storehouse',
      pos: { x: -10, z: 6 },
      unitIds: [],
      store: 'gold',
    });
    runTicks(world, 1);
    const store = [...world.buildings.values()].find((b) => b.kind === 'storehouse')!;
    store.complete = true;
    expect(storageCapacity(world, 0, 'gold')).toBe(BUILDING_DEFS.storehouse.storage.gold);
    expect(storageCapacity(world, 0, 'stone')).toBe(0);
  });

  it('the dev cheat adds resources', () => {
    const { world, stock } = setup();
    enqueueCommand(world, { type: 'devGive', playerId: 0, resources: { wood: 100, gold: 30 } });
    runTicks(world, 1);
    expect(stock).toEqual({ wood: 100, stone: 0, gold: 30 });
  });
});

/** The nearest spot to `near` where `kind` can be placed (spiral search). */
function freeSpot(world: World, kind: BuildingKind, near: Vec2): Vec2 {
  for (let d = 0; d <= 12; d += 0.5)
    for (let a = 0; a < 16; a++) {
      const p = {
        x: near.x + Math.cos((a / 16) * Math.PI * 2) * d,
        z: near.z + Math.sin((a / 16) * Math.PI * 2) * d,
      };
      if (checkPlacement(world, 0, kind, p) === 'ok') return p;
    }
  throw new Error('no spot');
}
