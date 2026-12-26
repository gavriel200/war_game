import { describe, expect, it } from 'vitest';
import { BARBARIANS } from './config';
import { createScenario } from './scenario';
import { storedTotal } from './storage';
import { destroyBuilding } from './systems/combat';
import { runTicks } from './testUtils';
import { raidersId } from './systems/raids';

describe('barbarians', () => {
  it('keep small camps with goods, gatherers who fill them, and a guard', () => {
    const world = createScenario('starter', 1);
    const id = raidersId(world);
    const camps = [...world.buildings.values()].filter((b) => b.owner === id && b.kind === 'storehouse');
    expect(camps.length).toBeGreaterThanOrEqual(world.terrain.barbarianCamps.length);
    const before = storedTotal(world, id, 'wood') + storedTotal(world, id, 'stone');
    runTicks(world, 20 * 240);
    expect(storedTotal(world, id, 'wood') + storedTotal(world, id, 'stone')).toBeGreaterThan(before);
  });

  it('burning a camp pays its bounty to whoever struck last', () => {
    const world = createScenario('starter', 1);
    const id = raidersId(world);
    const camp = [...world.buildings.values()].find(
      (b) => b.owner === id && b.kind === 'storehouse' && b.store.gold > 0,
    )!;
    // A store of the player's that keeps gold.
    for (const b of world.buildings.values())
      if (b.owner === 0 && b.kind === 'storehouse') b.accepts = ['wood', 'stone', 'gold'];
    const gold = storedTotal(world, 0, 'gold');
    camp.hitBy = 0;
    destroyBuilding(world, camp);
    expect(storedTotal(world, 0, 'gold')).toBe(gold + BARBARIANS.bounty.camp.gold);
    expect(world.events.some((e) => e.type === 'bounty' && e.playerId === 0)).toBe(true);
  });
});
