import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { RAIDS, UNIT_DEFS } from './config';
import { createScenario } from './scenario';
import { villageHall } from './systems/raids';
import { runTicks, runUntil } from './testUtils';
import { spawnBuilding, spawnUnit, type World } from './world';

/** The starter map with raids on and the first wave due now. */
function raided(): { world: World; raiders: number; hall: { x: number; z: number } } {
  const world = createScenario('starter', 1);
  const myHall = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall')!;
  enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true });
  runTicks(world, 1);
  return { world, raiders: villageHall(world)!.owner, hall: myHall.pos };
}

function band(world: World) {
  return world.raids.band.map((id) => world.units.get(id)!).filter(Boolean);
}

describe('the enemy commander', () => {
  it('raids go for an outlying building they can reach before the town hall', () => {
    const { world, hall } = raided();
    // A store well out of town, toward the enemy village (north-east).
    const store = spawnBuilding(world, 'storehouse', 0, { x: hall.x + 22, z: hall.z - 18 });
    world.raids.next = world.tick + 1;
    runUntil(world, () => world.raids.phase === 'raid', 60);
    const goals = band(world).map((u) => (u.task.kind === 'attackMove' ? u.task.target : null));
    expect(goals.length).toBeGreaterThan(0);
    // The outlying store, not the town hall's front.
    for (const g of goals) expect(g).toEqual({ x: store.pos.x, z: store.pos.z });
  });

  it('a raid badly beaten falls back home, then regroups for the next one', () => {
    const { world } = raided();
    world.raids.next = world.tick + 1;
    runUntil(world, () => world.raids.phase === 'raid', 60);
    // Most of the band's worth gone.
    for (const u of band(world)) u.hp = UNIT_DEFS[u.kind].hp * (RAIDS.retreatShare * 0.5);
    world.raids.think = world.tick;
    runTicks(world, 2);
    expect(world.raids.phase).toBe('retreat');
    expect(band(world).every((u) => u.task.kind === 'move')).toBe(true);
    runUntil(world, () => world.raids.phase === 'muster', 20 * (RAIDS.retreatSeconds + 5));
    expect(world.raids.phase).toBe('muster');
    expect(world.raids.band).toHaveLength(0);
  });

  it('everyone at home turns out when the village is attacked', () => {
    const { world, raiders } = raided();
    const village = villageHall(world)!;
    // A few raiders at home (a wave that hasn't set out: the commander is mid-raid).
    world.raids.phase = 'raid';
    const home = [0, 1, 2].map((i) =>
      spawnUnit(world, 'clubman', raiders, { x: village.pos.x - 4 + i, z: village.pos.z + 8 }),
    );
    // Your soldiers walk up to the village.
    const intruders = [0, 1].map((i) =>
      spawnUnit(world, 'clubman', 0, { x: village.pos.x + 14 + i, z: village.pos.z + 12 }),
    );
    world.raids.think = world.tick;
    runTicks(world, 2);
    for (const u of home) expect(['attackMove', 'attack']).toContain(u.task.kind);
    expect(intruders.length).toBe(2);
  });
});
