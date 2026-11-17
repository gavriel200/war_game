import { describe, expect, it } from 'vitest';
import { enqueueCommand } from '../sim/commands';
import { BUILDING_DEFS } from '../sim/config';
import { createTestWorld, give, runTicks } from '../sim/testUtils';
import { spawnBuilding, spawnUnit } from '../sim/world';
import { chooseBuilders, chooseTrainee } from './orders';

function setup() {
  const world = createTestWorld();
  const workshop = spawnBuilding(world, 'miningWorkshop', 0, { x: 10, z: 0 });
  const far = spawnUnit(world, 'worker', 0, { x: -10, z: 8 });
  const near = spawnUnit(world, 'worker', 0, { x: 8, z: 5 });
  const miner = spawnUnit(world, 'miner', 0, { x: 9, z: 4 });
  give(world, 0, BUILDING_DEFS.miningWorkshop.retrains[0]!.cost, 2);
  return { world, workshop, far, near, miner };
}

describe('choosing who carries out an order', () => {
  it('builders: the selected units that can build, else the nearest idle worker', () => {
    const { world, far, near, miner } = setup();
    expect(chooseBuilders(world, 0, [far.id, miner.id], { x: 10, z: 10 })).toEqual([far.id]);
    expect(chooseBuilders(world, 0, [miner.id], { x: 10, z: 10 })).toEqual([near.id]);
    expect(chooseBuilders(world, 0, [], { x: -10, z: 10 })).toEqual([far.id]);
  });

  it('builders: an idle worker beats a nearer busy one', () => {
    const { world, far, near } = setup();
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [near.id], target: { x: 20, z: 20 } });
    runTicks(world, 1);
    expect(chooseBuilders(world, 0, [], { x: 10, z: 10 })).toEqual([far.id]);
  });

  it('trainee: the nearest idle worker, never a miner or someone already training', () => {
    const { world, workshop, far, near } = setup();
    expect(chooseTrainee(world, 0, workshop)).toBe(near.id);
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [near.id], buildingId: workshop.id });
    runTicks(world, 1);
    expect(chooseTrainee(world, 0, workshop)).toBe(far.id);
    enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [far.id], buildingId: workshop.id });
    runTicks(world, 1);
    expect(chooseTrainee(world, 0, workshop)).toBeNull();
  });
});
