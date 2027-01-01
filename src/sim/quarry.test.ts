import { describe, expect, it } from 'vitest';
import { checkPlacement } from './buildingPlacement';
import { enqueueCommand } from './commands';
import { QUARRY, RESOURCE_NODE_DEFS, secondsToTicks } from './config';
import { placeMountainRocks, quarrySpot, rockFor, rockSite, setUpQuarry, yardOf, yardStone } from './quarry';
import { createStartingScenario } from './scenario';
import { createScenario } from './scenario';
import { storedTotal } from './storage';
import { createTestWorld, freeSpot, runTicks, runUntil } from './testUtils';
import { terrainHeight } from './terrain';
import { spawnBuilding, spawnResourceNode, spawnUnit } from './world';

/** A player with a Stone Store at the origin and a Mountain Rock 20 m east. */
function quarryWorld(rockAmount = 5000) {
  const world = createTestWorld();
  const store = spawnBuilding(world, 'storehouse', 0, { x: 0, z: 0 });
  store.accepts = ['stone'];
  const rock = spawnResourceNode(world, 'mountainRock', { x: 20, z: 0 }, rockAmount);
  return { world, store, rock };
}

/** A finished Quarry by the rock (in front of it, toward the store). */
function addQuarry(world: ReturnType<typeof quarryWorld>['world']) {
  const spot = freeSpot(world, 'quarry', { x: 12.5, z: 0 });
  const q = spawnBuilding(world, 'quarry', 0, spot);
  const rock = rockFor(world, spot);
  if (rock) q.rockId = rock.id;
  return q;
}

describe('Mountain Rock and Quarry', () => {
  it('a Mountain Rock is not mined until a Quarry stands by it', () => {
    const { world, rock } = quarryWorld();
    const miner = spawnUnit(world, 'miner', 0, { x: 14, z: 2 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [miner.id], nodeId: rock.id });
    runTicks(world, 1);
    expect(miner.task.kind).toBe('idle');
    expect(world.events.some((e) => e.type === 'needsQuarry')).toBe(true);
  });

  it('a Quarry needs a free Mountain Rock close by', () => {
    const { world } = quarryWorld();
    expect(checkPlacement(world, 0, 'quarry', { x: -30, z: 20 })).toBe('noRock');
    const q = addQuarry(world);
    expect(q.rockId).toBeDefined();
    // One Quarry per rock.
    expect(checkPlacement(world, 0, 'quarry', { x: 20, z: 9 })).toBe('noRock');
  });

  it('miners leave the stone in the yard (not in town), at half the speed of a deposit', () => {
    const { world, rock } = quarryWorld();
    const q = addQuarry(world);
    const miner = spawnUnit(world, 'miner', 0, { x: 14, z: 2 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [miner.id], nodeId: rock.id });
    runUntil(world, () => yardStone(world, q) > 0, secondsToTicks(120));
    expect(yardStone(world, q)).toBeGreaterThan(0);
    expect(storedTotal(world, 0, 'stone')).toBe(0);
    // The yard's stone stays: it never rots.
    const pile = yardOf(world, q);
    runTicks(world, secondsToTicks(30));
    expect(pile && world.nodes.has(pile.id)).toBe(true);
    expect(QUARRY.mineSlowdown).toBe(2);
  });

  it('once the rock is used up, its miners carry the yard to town; workers can be sent any time', () => {
    const { world, rock } = quarryWorld(24);
    const q = addQuarry(world);
    const miner = spawnUnit(world, 'miner', 0, { x: 14, z: 2 });
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [miner.id], nodeId: rock.id });
    runUntil(world, () => !world.nodes.has(rock.id), secondsToTicks(300));
    expect(world.nodes.has(rock.id)).toBe(false);
    runUntil(world, () => storedTotal(world, 0, 'stone') >= 16, secondsToTicks(300));
    expect(storedTotal(world, 0, 'stone')).toBeGreaterThanOrEqual(16);

    // A worker sent to another full yard carries from it.
    const { world: w2, rock: r2 } = quarryWorld();
    const q2 = addQuarry(w2);
    expect(r2.id).toBe(q2.rockId);
    const m2 = spawnUnit(w2, 'miner', 0, { x: 14, z: 2 });
    enqueueCommand(w2, { type: 'gather', playerId: 0, unitIds: [m2.id], nodeId: r2.id });
    runUntil(w2, () => yardStone(w2, q2) >= 16, secondsToTicks(400));
    const yard = yardOf(w2, q2);
    expect(yard).toBeDefined();
    const worker = spawnUnit(w2, 'worker', 0, { x: 8, z: 3 });
    enqueueCommand(w2, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: yard?.id ?? -1 });
    runUntil(w2, () => storedTotal(w2, 0, 'stone') > 0, secondsToTicks(120));
    expect(storedTotal(w2, 0, 'stone')).toBeGreaterThan(0);
    void q;
  });

  it('the jump-in set-up puts a working Quarry by a rock near the town', () => {
    const world = createStartingScenario(1);
    const miner = spawnUnit(world, 'miner', 0, { x: 2, z: 6 });
    const q = setUpQuarry(world, 0);
    expect(q).toBeDefined();
    expect(q?.complete).toBe(true);
    expect(q && yardStone(world, q)).toBe(160);
    expect(miner.task.kind).toBe('gather');
  });

  it('a Quarry for a mountain rock stands in front of its face, facing it, and may be placed there', () => {
    // Lab note, 2026-12-31: where the stone is first, then the quarry based on it.
    const world = createScenario('highlands', 2);
    const rocks = [...world.nodes.values()].filter((n) => n.kind === 'mountainRock');
    let placeable = 0;
    for (const rock of rocks) {
      const { pos, turn } = quarrySpot(world, rock);
      expect(Math.hypot(pos.x - rock.pos.x, pos.z - rock.pos.z)).toBeCloseTo(QUARRY.yardDistance, 5);
      expect(rockFor(world, pos)?.id).toBe(rock.id);
      // Downhill: the yard is not above the rock (a little on nearly level ground).
      expect(terrainHeight(world.terrain, pos.x, pos.z)).toBeLessThanOrEqual(
        terrainHeight(world.terrain, rock.pos.x, rock.pos.z) + 0.3,
      );
      if (checkPlacement(world, 0, 'quarry', pos, turn) === 'ok') placeable++;
    }
    expect(placeable).toBeGreaterThan(0);
  });

  it('rocks go where the rules allow: in a real mountain, a yard in front, facing in', () => {
    const world = createScenario('highlands', 2);
    const rocks = [...world.nodes.values()].filter((n) => n.kind === 'mountainRock');
    const good = rocks.filter((r) => rockSite(world.terrain, r.pos).ok);
    expect(good.length).toBeGreaterThanOrEqual(2);
    // The plain in the middle of the map is no place for one.
    expect(rockSite(world.terrain, world.terrain.baseCenter).ok).toBe(false);
  });

  it('on a map with mountains, the rocks stand at their feet', () => {
    const world = createScenario('highlands', 2);
    const rocks = [...world.nodes.values()].filter((n) => n.kind === 'mountainRock');
    expect(rocks.length).toBeGreaterThanOrEqual(2);
    const atFoot = rocks.filter((r) =>
      world.terrain.massifs.some((m) => Math.hypot(r.pos.x - m.x, r.pos.z - m.z) < m.radius * 2.4),
    );
    expect(atFoot.length).toBeGreaterThanOrEqual(2);
  });

  it('a map gets 2 to 4 Mountain Rocks, away from the start', () => {
    const world = createScenario('starter', 3);
    const rocks = [...world.nodes.values()].filter((n) => n.kind === 'mountainRock');
    expect(rocks.length).toBeGreaterThanOrEqual(2);
    expect(rocks.length).toBeLessThanOrEqual(4);
    for (const r of rocks) {
      expect(r.amount).toBe(RESOURCE_NODE_DEFS.mountainRock.amount);
      const d = Math.hypot(r.pos.x - world.terrain.baseCenter.x, r.pos.z - world.terrain.baseCenter.z);
      expect(d).toBeGreaterThanOrEqual(QUARRY.minFromBase);
    }
    void placeMountainRocks;
  });
});
