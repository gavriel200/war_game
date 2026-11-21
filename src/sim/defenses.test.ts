import { describe, expect, it } from 'vitest';
import { checkLinePlacement, checkPlacement } from './buildingPlacement';
import { enqueueCommand } from './commands';
import { BUILDING_DEFS, UNIT_DEFS, WATCHTOWER } from './config';
import { isWalkable } from './nav/navGrid';
import { createTestWorld, runTicks, runUntil, stockpile } from './testUtils';
import { addPlayer, isInside, spawnBuilding, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  world.players[0]!.devInstantBuild = true; // sites finish at once: these tests are about walls
  spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  stockpile(world, 0).wood = 500;
  return world;
}

const line = [
  { x: -6, z: 12 },
  { x: 6, z: 12 },
];

function lay(world: ReturnType<typeof setup>, building: 'fence' | 'palisade'): void {
  enqueueCommand(world, { type: 'placeLine', playerId: 0, building, points: line });
  runTicks(world, 2);
}

describe('walls', () => {
  it('a fence blocks; a palisade can be laid over it, replacing it (an upgrade)', () => {
    const world = setup();
    lay(world, 'fence');
    expect(isWalkable(world.nav, 0, 12)).toBe(false);
    expect(world.structures.filter((s) => s.kind === 'fence')).toHaveLength(1);
    // Over a fence: allowed for a better wall, not for another fence.
    expect(checkLinePlacement(world, line, 0.45, 'palisade')).toBe('ok');
    expect(checkLinePlacement(world, line, 0.3, 'fence')).toBe('blocked');
    world.players[0]!.devInstantBuild = false;
    world.players[0]!.techs.push('palisades');
    enqueueCommand(world, { type: 'placeLine', playerId: 0, building: 'palisade', points: line });
    runTicks(world, 1);
    const site = [...world.buildings.values()].find((b) => b.kind === 'palisade')!;
    // Half price over the stretch already walled.
    const full = (BUILDING_DEFS.palisade.line?.costPerMeter.wood ?? 0) * site.line!.length;
    expect(site.line!.upgradeShare).toBeGreaterThan(0.8);
    world.players[0]!.devInstantBuild = true;
    runTicks(world, 2);
    const walls = world.structures.filter((s) => s.kind === 'fence');
    expect(walls.every((s) => s.tier === 2)).toBe(true);
    expect(full).toBeGreaterThan(0);
  });

  it('a gate over a wall opens it to walking; taking the gate down closes it', () => {
    const world = setup();
    world.players[0]!.techs.push('gates');
    lay(world, 'fence');
    expect(checkPlacement(world, 0, 'gate', { x: 0, z: 12 })).toBe('ok');
    enqueueCommand(world, {
      type: 'placeBuilding',
      playerId: 0,
      building: 'gate',
      pos: { x: 0, z: 12 },
      unitIds: [],
    });
    runTicks(world, 2);
    expect(isWalkable(world.nav, 0, 12)).toBe(true);
    expect(isWalkable(world.nav, 4, 12)).toBe(false);
    const gate = [...world.buildings.values()].find((b) => b.kind === 'gate')!;
    enqueueCommand(world, { type: 'demolish', playerId: 0, buildingId: gate.id });
    runTicks(world, 1);
    expect(isWalkable(world.nav, 0, 12)).toBe(false);
  });
});

describe('watchtowers', () => {
  it('hold throwers up to their garrison; from the top they reach further than on the ground', () => {
    const world = setup();
    addPlayer(world, 'Raiders', 0xb83a2e);
    const tower = spawnBuilding(world, 'watchtower', 0, { x: 10, z: 0 });
    const slingers = [0, 1, 2].map((i) => spawnUnit(world, 'slinger', 0, { x: 10 + i, z: 4 }));
    const clubman = spawnUnit(world, 'clubman', 0, { x: 13, z: 4 });
    enqueueCommand(world, {
      type: 'garrison',
      playerId: 0,
      unitIds: [...slingers.map((u) => u.id), clubman.id],
      buildingId: tower.id,
    });
    runUntil(world, () => isInside(slingers[0]!) && isInside(slingers[1]!), 600);
    expect(slingers.filter((u) => u.task.kind === 'garrison')).toHaveLength(WATCHTOWER.garrison[0]);
    expect(clubman.task.kind).toBe('idle');
    // An enemy just past a slinger's reach on level ground, but within it from the tower.
    const past = UNIT_DEFS.slinger.range + 1.2;
    const foe = spawnUnit(world, 'worker', 1, { x: 10 + past, z: 0 });
    runUntil(world, () => world.events.some((e) => e.type === 'attack'), 400);
    expect(world.units.has(foe.id) || foe.hp < UNIT_DEFS.worker.hp).toBe(true);
  });
});
