import { describe, expect, it } from 'vitest';
import { createScenario } from '../scenario';
import { raidersId } from '../systems/raids';
import { spawnUnit } from '../world';
import { createWoodAgeBot, think } from './woodAgeBot';

function town() {
  const world = createScenario('starter', 1);
  const hall = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall')!;
  return { world, hall };
}

describe("the scripted town's war council", () => {
  it('meets a raid near the town with its soldiers', () => {
    const { world, hall } = town();
    const bot = createWoodAgeBot(0, { militia: true });
    const guards = [0, 1, 2].map((i) =>
      spawnUnit(world, 'clubman', 0, { x: hall.pos.x + i, z: hall.pos.z + 8 }),
    );
    const raider = spawnUnit(world, 'clubman', raidersId(world), { x: hall.pos.x + 14, z: hall.pos.z - 6 });
    const orders = think(bot, world);
    const meet = orders.find((c) => c.type === 'attackMove');
    expect(meet).toBeDefined();
    if (meet?.type === 'attackMove') {
      expect(meet.unitIds).toEqual(expect.arrayContaining(guards.map((g) => g.id)));
      expect(meet.target.x).toBeCloseTo(raider.pos.x);
    }
  });

  it('repairs damaged buildings once it is quiet', () => {
    const { world, hall } = town();
    const bot = createWoodAgeBot(0, { militia: true });
    hall.damage = 300;
    const orders = think(bot, world);
    expect(orders.some((c) => c.type === 'build' && c.buildingId === hall.id)).toBe(true);
  });

  it('a peaceful town (no offense) never marches on the village', () => {
    const { world, hall } = town();
    const bot = createWoodAgeBot(0, { militia: true });
    for (let i = 0; i < 20; i++)
      spawnUnit(world, 'spearman', 0, { x: hall.pos.x + (i % 5), z: hall.pos.z + 9 + (i >> 2) });
    think(bot, world);
    expect(bot.strike).toBeNull();
  });
});
