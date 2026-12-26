import { describe, expect, it } from 'vitest';
import { createWoodAgeBot, think } from './ai/woodAgeBot';
import { BUILDING_COMBAT, secondsToTicks } from './config';
import { enqueueCommand } from './commands';
import { createScenario } from './scenario';
import { destroyBuilding } from './systems/combat';
import { breachAt } from './walls';
import { buildingMaxHp } from './buildings';
import { createTestWorld, give, runTicks } from './testUtils';
import { spawnBuilding } from './world';

describe('ruins and breaches', () => {
  it('a destroyed building leaves its ruin; building over it clears it; old ruins weather away', () => {
    const world = createTestWorld();
    const store = spawnBuilding(world, 'storehouse', 0, { x: 6, z: 6 });
    store.level = 2;
    destroyBuilding(world, store);
    expect(world.ruins).toEqual([expect.objectContaining({ kind: 'storehouse', owner: 0, level: 2 })]);
    spawnBuilding(world, 'storehouse', 0, { x: 6.5, z: 6 }, false);
    expect(world.ruins).toEqual([]);
    const tower = spawnBuilding(world, 'watchtower', 0, { x: -8, z: 4 });
    destroyBuilding(world, tower);
    expect(world.ruins.length).toBe(1);
    runTicks(world, secondsToTicks(BUILDING_COMBAT.ruinSeconds) + 120);
    expect(world.ruins).toEqual([]);
  });

  it('a site is weak and, knocked down, leaves only what was brought to it', () => {
    const world = createTestWorld();
    const site = spawnBuilding(world, 'storehouse', 0, { x: 6, z: 6 }, false);
    const done = spawnBuilding(world, 'storehouse', 0, { x: -8, z: 6 });
    expect(buildingMaxHp(site)).toBeLessThan(buildingMaxHp(done) * 0.1);
    site.delivered.wood = 25;
    const before = [...world.nodes.values()].length;
    destroyBuilding(world, site);
    const piles = [...world.nodes.values()].slice(before);
    const wood = piles.reduce((n, p) => n + p.amount, 0);
    expect(wood).toBe(25);
  });

  it('a construction site knocked down leaves no ruin', () => {
    const world = createTestWorld();
    const site = spawnBuilding(world, 'storehouse', 0, { x: 6, z: 6 }, false);
    destroyBuilding(world, site);
    expect(world.ruins).toEqual([]);
  });

  it('a hole knocked in a wall is remembered until a wall is laid across it', () => {
    const world = createTestWorld();
    world.players[0]!.devUnlockAll = true;
    give(world, 0, { wood: 400 });
    world.structures.push({ kind: 'fence', owner: 0, from: { x: -6, z: 10 }, to: { x: 6, z: 10 } });
    breachAt(world, { x: 0, z: 10 }, 1);
    expect(world.breaches.length).toBe(1);
    const hole = world.breaches[0];
    if (!hole) return;
    enqueueCommand(world, {
      type: 'placeLine',
      playerId: 0,
      building: 'fence',
      points: [hole.from, hole.to],
    });
    runTicks(world, 2);
    expect(world.breaches).toEqual([]);
  });

  it('the scripted town rebuilds when quiet: the breach first, then the rest on its ruin', () => {
    const world = createScenario('starter', 1);
    const bot = createWoodAgeBot(0, { militia: true });
    const hall = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall');
    if (!hall) return;
    world.players[0]!.devUnlockAll = true;
    give(world, 0, { wood: 2000 });
    world.ruins.push({
      kind: 'storehouse',
      owner: 0,
      pos: { x: hall.pos.x + 12, z: hall.pos.z + 12 },
      level: 1,
      tick: 0,
    });
    world.breaches.push({
      owner: 0,
      from: { x: hall.pos.x - 14, z: hall.pos.z - 16 },
      to: { x: hall.pos.x - 11, z: hall.pos.z - 16 },
      tier: 1,
    });
    const mend = think(bot, world).find((c) => c.type === 'placeLine' && c.building === 'fence');
    expect(mend).toMatchObject({ points: [{ x: hall.pos.x - 14 }, { x: hall.pos.x - 11 }] });
    world.breaches.length = 0;
    const next = think(bot, world).find((c) => c.type === 'placeBuilding' && c.building === 'storehouse');
    expect(next).toMatchObject({ pos: { x: hall.pos.x + 12, z: hall.pos.z + 12 } });
  });
});
