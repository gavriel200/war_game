import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, GEAR_DEFS, SLEDGE_TIERS, UNIT_DEFS } from './config';
import { carryCapacity } from './systems/gathering';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { isInside, spawnBuilding, spawnResourceNode, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  const store = spawnBuilding(world, 'storehouse', 0, { x: 12, z: 0 });
  store.accepts = ['wood'];
  const worker = spawnUnit(world, 'worker', 0, { x: 4, z: 6 });
  stockpile(world, 0).wood = 200;
  const fit = (): void =>
    enqueueCommand(world, {
      type: 'fit',
      playerId: 0,
      unitIds: [worker.id],
      buildingId: hall.id,
      gear: 'sledge',
    });
  return { world, hall, worker, fit };
}

describe('sledges', () => {
  it('need the Sledges research; then a worker walks in, pays, comes out with one and goes back to its job', () => {
    const { world, worker, fit } = setup();
    const tree = spawnResourceNode(world, 'tree', { x: 14, z: 8 }, 200);
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: tree.id });
    runTicks(world, 2);
    fit();
    runTicks(world, 2);
    expect(worker.task.kind).toBe('gather'); // not researched: nothing happens
    world.players[0]!.techs.push('sledges');
    const wood = stockpile(world, 0).wood;
    fit();
    runTicks(world, 2);
    expect(stockpile(world, 0).wood).toBe(wood - (BUILDING_DEFS.townHall.fits![0]!.cost.wood ?? 0));
    runUntil(world, () => isInside(worker));
    runUntil(world, () => worker.gear === 'sledge');
    expect(worker.task.kind).toBe('gather');
  });

  it('carry nearly twice a load by hand', () => {
    const { world, worker } = setup();
    const hand = carryCapacity(world, worker);
    expect(hand).toBe(UNIT_DEFS.worker.carryCapacity);
    worker.gear = 'sledge';
    expect(carryCapacity(world, worker)).toBe(
      Math.floor(UNIT_DEFS.worker.carryCapacity * GEAR_DEFS.sledge.carry),
    );
  });

  it('get better with research: box sledges, then wheeled carts, carry more each time', () => {
    const { world, worker } = setup();
    worker.gear = 'sledge';
    const loads = [carryCapacity(world, worker)];
    world.players[0]!.techs.push('sledges', 'boxSledges');
    loads.push(carryCapacity(world, worker));
    world.players[0]!.techs.push('wheeledCarts');
    loads.push(carryCapacity(world, worker));
    expect(loads).toEqual(SLEDGE_TIERS.map((t) => Math.floor(UNIT_DEFS.worker.carryCapacity * t.carry)));
    expect(loads[1]).toBeGreaterThan(loads[0]!);
    expect(loads[2]).toBeGreaterThan(loads[1]!);
    // Still less than a pack horse.
    expect(loads[2]).toBeLessThan(Math.floor(UNIT_DEFS.worker.carryCapacity * GEAR_DEFS.horse.carry));
  });

  it('a unit that already has one is not fitted again (nothing paid)', () => {
    const { world, worker, fit } = setup();
    world.players[0]!.techs.push('sledges');
    worker.gear = 'sledge';
    const wood = stockpile(world, 0).wood;
    fit();
    runTicks(world, 2);
    expect(stockpile(world, 0).wood).toBe(wood);
    expect(worker.task.kind).toBe('idle');
  });
});
