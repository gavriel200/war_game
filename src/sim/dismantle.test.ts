import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS } from './config';
import { createTestWorld, give, runTicks, runUntil, stockpile } from './testUtils';
import { isInside, spawnBuilding, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  const store = spawnBuilding(world, 'storehouse', 0, { x: 10, z: 0 });
  // The town hall keeps nothing: a wood store takes what comes back.
  const woodStore = spawnBuilding(world, 'storehouse', 0, { x: 0, z: -12 });
  woodStore.accepts = ['wood'];
  const demolish = (buildingId: number) => {
    enqueueCommand(world, { type: 'demolish', playerId: 0, buildingId });
    runTicks(world, 1);
  };
  return { world, hall, store, demolish, stock: stockpile(world, 0) };
}

const piles = (world: ReturnType<typeof createTestWorld>) =>
  [...world.nodes.values()].filter((n) => n.kind.endsWith('Pile'));

describe('demolishing', () => {
  it('gives back half the cost into storage', () => {
    const { world, store, demolish, stock } = setup();
    demolish(store.id);
    expect(world.buildings.has(store.id)).toBe(false);
    expect(stock.wood).toBe((BUILDING_DEFS.storehouse.cost.wood ?? 0) / 2);
  });

  it('with Careful Dismantling, three quarters', () => {
    const { world, store, demolish, stock } = setup();
    world.players[0]!.techs.push('carefulDismantling');
    demolish(store.id);
    expect(stock.wood).toBe(Math.floor((BUILDING_DEFS.storehouse.cost.wood ?? 0) * 0.75));
  });

  it("moves its store out; what doesn't fit is left on the ground", () => {
    const { world, store, demolish, stock } = setup();
    store.store.stone = 120; // the wood store keeps no stone
    store.store.wood = 100; // the wood store has room for it
    demolish(store.id);
    expect(stock.wood).toBe(100 + (BUILDING_DEFS.storehouse.cost.wood ?? 0) / 2);
    const left = piles(world);
    expect(left.find((p) => p.kind === 'woodPile')).toBeUndefined();
    expect(left.find((p) => p.kind === 'stonePile')?.amount).toBe(120);
  });

  it('never the town hall, and only your own finished buildings', () => {
    const { world, hall, demolish } = setup();
    demolish(hall.id);
    expect(world.buildings.has(hall.id)).toBe(true);
    const site = spawnBuilding(world, 'storehouse', 0, { x: -10, z: 0 }, false);
    demolish(site.id);
    expect(world.buildings.has(site.id)).toBe(true);
  });

  it('units inside come out', () => {
    const { world, demolish } = setup();
    const workshop = spawnBuilding(world, 'miningWorkshop', 0, { x: 0, z: 10 });
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 14 });
    give(world, 0, BUILDING_DEFS.miningWorkshop.retrains[0]!.cost);
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [worker.id], buildingId: workshop.id });
    runUntil(world, () => isInside(worker));
    demolish(workshop.id);
    expect(isInside(worker)).toBe(false);
    expect(worker.kind).toBe('worker');
    expect(worker.task.kind).toBe('idle');
  });
});
