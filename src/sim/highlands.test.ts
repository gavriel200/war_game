import { describe, expect, it } from 'vitest';
import { cellIndex } from './nav/navGrid';
import { regionLabels } from './nav/regions';
import { createScenario } from './scenario';
import { raidersId, villageHall } from './systems/raids';
import { riverCenterZ } from './terrain';

describe('the Highlands map', () => {
  const world = createScenario('highlands', 1);

  it('is big, with mountains, a river with fords and the enemy village beyond it', () => {
    expect(world.terrain.playableHalfSize).toBeGreaterThan(100);
    expect(world.terrain.massifs.length).toBeGreaterThanOrEqual(4);
    expect(world.terrain.river?.fords.length).toBe(4);
    const village = villageHall(world);
    expect(village).toBeDefined();
    // Beyond the river from the town (the river runs along x across the south).
    expect(village!.pos.z).toBeLessThan(riverCenterZ(world.terrain, village!.pos.x));
    expect(0).toBeGreaterThan(riverCenterZ(world.terrain, 0));
  });

  it("the raiders can walk to the town (over a ford) and the town's people to the village", () => {
    const village = villageHall(world)!;
    const town = [...world.buildings.values()].find((b) => b.owner === 0 && b.kind === 'townHall')!;
    for (const who of [0, raidersId(world)]) {
      const labels = regionLabels(world.nav, who);
      const near = (p: { x: number; z: number }) => labels[cellIndex(world.nav, p.x, p.z + 9)];
      expect(near(town.pos)).toBeGreaterThan(0);
      expect(near(town.pos)).toBe(near(village.pos));
    }
  });

  it('has forests, stone and gold on both banks, and herds', () => {
    const kinds = (k: string) => [...world.nodes.values()].filter((n) => n.kind === k).length;
    expect(kinds('tree')).toBeGreaterThan(400);
    expect(kinds('stoneDeposit')).toBeGreaterThan(15);
    expect(kinds('goldDeposit')).toBeGreaterThan(8);
    expect([...world.units.values()].filter((u) => u.kind === 'horse').length).toBeGreaterThan(15);
  });
});
