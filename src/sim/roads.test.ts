import { describe, expect, it } from 'vitest';
import { checkLinePlacement } from './buildingPlacement';
import { buildTicks, siteCost } from './buildings';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, secondsToTicks, SURFACE_DEFS } from './config';
import { lineCells, setSurface, surfaceAt } from './ground';
import { cellCost, cellIndex, speedFactor } from './nav/navGrid';
import { findPath } from './nav/pathfinding';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import type { Vec2 } from './core/vec2';
import { spawnBuilding, spawnResourceNode, spawnUnit, type World } from './world';

function setup() {
  const world = createTestWorld();
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  world.players[0]!.techs.push('dirtRoads', 'plankRoads', 'pavedRoads');
  return { world, hall };
}

function placeRoad(
  world: World,
  building: 'roadDirt' | 'roadWood' | 'roadStone',
  from = { x: -10, z: 8 },
  to = { x: 10, z: 8 },
) {
  enqueueCommand(world, { type: 'placeLine', playerId: 0, building, points: [from, to] });
  runTicks(world, 1);
  return [...world.buildings.values()].find((b) => b.line !== null);
}

describe('road upgrades', () => {
  const pave = (world: World, surface: 'dirtRoad' | 'woodRoad', from: Vec2, to: Vec2) => {
    for (const k of lineCells(world.nav, from, to, 1.6)) setSurface(world, k, surface);
  };

  it('laying a better road over an existing one costs half there, and takes half the work', () => {
    const { world } = setup();
    pave(world, 'dirtRoad', { x: -10, z: 8 }, { x: 10, z: 8 });
    const upgrade = placeRoad(world, 'roadWood')!;
    expect(upgrade.line?.upgradeShare).toBe(1);
    expect(siteCost(upgrade)).toEqual({ wood: 20 }); // 20 m × 2 wood × ½
    expect(buildTicks(upgrade)).toBe(secondsToTicks(BUILDING_DEFS.roadWood.line!.secondsPerMeter * 20 * 0.5));
  });

  it('only the part over the old road is cheaper', () => {
    const { world } = setup();
    pave(world, 'dirtRoad', { x: -10, z: 8 }, { x: 0, z: 8 });
    const site = placeRoad(world, 'roadStone')!;
    const share = site.line?.upgradeShare ?? 0;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    expect(siteCost(site).stone).toBe(Math.ceil(3 * 20 * (1 - 0.5 * share)));
  });

  it('a worse or equal road over a better one is no upgrade', () => {
    const { world } = setup();
    pave(world, 'woodRoad', { x: -10, z: 8 }, { x: 10, z: 8 });
    expect(placeRoad(world, 'roadDirt')?.line?.upgradeShare).toBe(0);
    world.buildings.clear();
    expect(placeRoad(world, 'roadWood')?.line?.upgradeShare).toBe(0);
  });
});

describe('roads', () => {
  it('need research, and are laid as a blueprint along the line', () => {
    const world = createTestWorld();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    expect(placeRoad(world, 'roadDirt')).toBeUndefined();
    world.players[0]!.techs.push('dirtRoads');
    const site = placeRoad(world, 'roadDirt')!;
    expect(site.line?.length).toBe(20);
    expect(site.complete).toBe(false);
    // Road sites don't block: you can walk across one.
    expect(cellCost(world.nav, cellIndex(world.nav, 0, 8))).toBeGreaterThan(0);
  });

  it('a builder finishes a dirt road (free), which turns into faster ground', () => {
    const { world } = setup();
    const site = placeRoad(world, 'roadDirt')!;
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 5 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runUntil(world, () => !world.buildings.has(site.id));
    const cell = cellIndex(world.nav, 0, 8);
    expect(surfaceAt(world, cell)).toBe('dirtRoad');
    expect(speedFactor(world.nav, 0, 8)).toBeCloseTo(1 / SURFACE_DEFS.dirtRoad.cost);
    expect(surfaceAt(world, cellIndex(world.nav, 0, 10))).toBe('none');
  });

  it('stone roads cost stone per meter, carried to the site', () => {
    const { world } = setup();
    const site = placeRoad(world, 'roadStone', { x: -4, z: 8 }, { x: 4, z: 8 })!;
    expect(siteCost(site)).toEqual({ stone: 24 });
    stockpile(world, 0).stone = 30;
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 5 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runUntil(world, () => !world.buildings.has(site.id));
    expect(stockpile(world, 0).stone).toBe(6);
    expect(surfaceAt(world, cellIndex(world.nav, 0, 8))).toBe('stoneRoad');
  });

  it('a road with corners is one site, and finishing it paves every leg', () => {
    const { world } = setup();
    const corners = [
      { x: -10, z: 8 },
      { x: 6, z: 8 },
      { x: 6, z: 16 },
    ];
    enqueueCommand(world, { type: 'placeLine', playerId: 0, building: 'roadDirt', points: corners });
    runTicks(world, 1);
    const sites = [...world.buildings.values()].filter((b) => b.line !== null);
    expect(sites).toHaveLength(1);
    const site = sites[0]!;
    expect(site.line?.length).toBe(24);
    const worker = spawnUnit(world, 'worker', 0, { x: 0, z: 5 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runUntil(world, () => !world.buildings.has(site.id));
    expect(surfaceAt(world, cellIndex(world.nav, -4, 8))).toBe('dirtRoad');
    expect(surfaceAt(world, cellIndex(world.nav, 6, 13))).toBe('dirtRoad');
    expect(surfaceAt(world, cellIndex(world.nav, 0, 13))).toBe('none');
  });

  it('cannot be laid through buildings or trees, nor too long', () => {
    const { world } = setup();
    spawnResourceNode(world, 'tree', { x: 0, z: 12 });
    expect(
      checkLinePlacement(
        world,
        [
          { x: -5, z: 0 },
          { x: 5, z: 0 },
        ],
        1.6,
      ),
    ).toBe('blocked');
    expect(
      checkLinePlacement(
        world,
        [
          { x: -5, z: 12 },
          { x: 5, z: 12 },
        ],
        1.6,
      ),
    ).toBe('blocked');
    expect(
      checkLinePlacement(
        world,
        [
          { x: -20, z: 15 },
          { x: 20, z: 15 },
          { x: -20, z: 18 },
          { x: 20, z: 18 },
        ],
        1.6,
      ),
    ).toBe('tooLong');
    expect(
      checkLinePlacement(
        world,
        [
          { x: -5, z: 15 },
          { x: 5, z: 15 },
        ],
        1.6,
      ),
    ).toBe('ok');
  });
});

describe('route choice', () => {
  /** A fast stone road along z = -10 from x = -18 to 18; going from (-16, 0) to (16, 0). */
  function roadWorld() {
    const world = createTestWorld();
    for (const idx of lineCells(world.nav, { x: -18, z: -10 }, { x: 18, z: -10 }, 1.6))
      setSurface(world, idx, 'stoneRoad');
    for (const idx of lineCells(world.nav, { x: -16, z: 0 }, { x: -16, z: -10 }, 1.6))
      setSurface(world, idx, 'stoneRoad');
    for (const idx of lineCells(world.nav, { x: 16, z: 0 }, { x: 16, z: -10 }, 1.6))
      setSurface(world, idx, 'stoneRoad');
    return world;
  }

  it('fastest takes the road detour, direct goes straight', () => {
    const world = roadWorld();
    const fast = findPath(world.nav, { x: -16, z: 0 }, { x: 16, z: 0 }, 'fastest');
    const direct = findPath(world.nav, { x: -16, z: 0 }, { x: 16, z: 0 }, 'direct');
    expect(Math.min(...fast.waypoints.map((p) => p.z))).toBeLessThan(-9);
    expect(Math.min(...direct.waypoints.map((p) => p.z))).toBeGreaterThan(-1);
  });

  it('the road detour really is quicker to walk', () => {
    const time = (route: 'fastest' | 'direct') => {
      const world = roadWorld();
      const unit = spawnUnit(world, 'worker', 0, { x: -16, z: 0 });
      enqueueCommand(world, {
        type: 'move',
        playerId: 0,
        unitIds: [unit.id],
        target: { x: 16, z: 0 },
        route,
      });
      return runUntil(world, () => unit.task.kind === 'idle' && world.tick > 1);
    };
    expect(time('fastest')).toBeLessThan(time('direct'));
  });
});

describe('trenches and fences', () => {
  function build(world: World, building: 'trench' | 'fence', from: Vec2, to: Vec2) {
    world.players[0]!.techs.push('trenches', 'fences');
    enqueueCommand(world, { type: 'placeLine', playerId: 0, building, points: [from, to] });
    runTicks(world, 1);
    const site = [...world.buildings.values()].find((b) => b.line !== null)!;
    const worker = spawnUnit(world, 'worker', 0, { x: from.x, z: from.z - 2 });
    enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [worker.id], buildingId: site.id });
    runUntil(world, () => !world.buildings.has(site.id), 20_000);
    return worker;
  }

  it('a trench is slow to cross; fastest routes go around when they can, direct ones cut through', () => {
    const { world } = setup();
    stockpile(world, 0).wood = 100;
    build(world, 'trench', { x: -3, z: 10 }, { x: 3, z: 10 });
    const cell = cellIndex(world.nav, 0, 10);
    expect(surfaceAt(world, cell)).toBe('trench');
    expect(speedFactor(world.nav, 0, 10)).toBeCloseTo(1 / SURFACE_DEFS.trench.cost);
    const fast = findPath(world.nav, { x: 0, z: 6 }, { x: 0, z: 14 }, 'fastest');
    const direct = findPath(world.nav, { x: 0, z: 6 }, { x: 0, z: 14 }, 'direct');
    expect(Math.max(...fast.waypoints.map((p) => Math.abs(p.x)))).toBeGreaterThan(3);
    expect(Math.max(...direct.waypoints.map((p) => Math.abs(p.x)))).toBeLessThan(1);
  });

  it('a fence blocks: units walk around its end', () => {
    const { world } = setup();
    stockpile(world, 0).wood = 100;
    build(world, 'fence', { x: -6, z: 10 }, { x: 6, z: 10 });
    expect(world.structures).toHaveLength(1);
    expect(cellCost(world.nav, cellIndex(world.nav, 0, 10))).toBe(0);
    const unit = spawnUnit(world, 'worker', 0, { x: 0, z: 7 });
    enqueueCommand(world, {
      type: 'move',
      playerId: 0,
      unitIds: [unit.id],
      target: { x: 0, z: 13 },
      route: 'direct',
    });
    runTicks(world, 1);
    let maxX = 0;
    runUntil(world, () => {
      maxX = Math.max(maxX, Math.abs(unit.pos.x));
      return unit.task.kind === 'idle' && world.tick > 1;
    });
    expect(maxX).toBeGreaterThan(6);
    expect(Math.hypot(unit.pos.x, unit.pos.z - 13)).toBeLessThan(0.2);
  });
});
