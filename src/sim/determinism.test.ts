import { describe, expect, it } from 'vitest';
import { worldChecksum } from './checksum';
import { enqueueCommand } from './commands';
import { RESOURCE_NODE_DEFS, STONE_AREAS } from './config';
import { createFrontierScenario } from './frontierScenario';
import { createScenario, createStartingScenario } from './scenario';
import { terrainHeight } from './terrain';
import { freeSpot, runTicks, stockpile } from './testUtils';
import { spawnBuilding, spawnResourceNode, spawnUnit, type World } from './world';

/** A scripted playthrough: same seed + same commands at the same ticks. */
function playScript(seed: number): World {
  const world = createStartingScenario(seed);
  world.players[0]!.techs.push('quarrying'); // setup: the workshop needs it
  const workers = [...world.units.keys()];
  const trees = [...world.nodes.keys()];
  runTicks(world, 5);
  enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: workers, nodeId: trees[0]! });
  runTicks(world, 400);
  enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [workers[0]!], target: { x: -5, z: 12 } });
  runTicks(world, 100);
  enqueueCommand(world, {
    type: 'gather',
    playerId: 0,
    unitIds: [workers[0]!],
    nodeId: trees[trees.length - 1]!,
  });
  runTicks(world, 1500);

  // Economy: build a workshop, retrain a miner, mine gold, buy a worker.
  const stock = stockpile(world, 0);
  stock.wood += 160; // setup, so the script doesn't depend on how much was chopped
  enqueueCommand(world, {
    type: 'placeBuilding',
    playerId: 0,
    building: 'miningWorkshop',
    pos: freeSpot(world, 'miningWorkshop', { x: -4, z: -9 }),
    unitIds: [workers[1]!, workers[2]!],
  });
  runTicks(world, 2600);
  stock.wood += 30; // the miner's training
  const workshop = [...world.buildings.values()].find((b) => b.kind === 'miningWorkshop')!;
  enqueueCommand(world, { type: 'retrain', playerId: 0, unitIds: [workers[1]!], buildingId: workshop.id });
  runTicks(world, 500);
  const gold = [...world.nodes.values()].find((n) => n.kind === 'goldDeposit')!;
  enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [workers[1]!], nodeId: gold.id });
  runTicks(world, 600);
  stock.wood += 40; // a worker
  const hall = [...world.buildings.values()][0]!;
  enqueueCommand(world, { type: 'train', playerId: 0, buildingId: hall.id, unit: 'worker' });
  runTicks(world, 300);

  // Gear: a worker fitted with a sledge, box sledges researched, hauls bigger loads.
  world.players[0]!.techs.push('sledges', 'boxSledges'); // setup: skip the research
  stock.wood += 30;
  enqueueCommand(world, {
    type: 'fit',
    playerId: 0,
    unitIds: [workers[0]!],
    buildingId: hall.id,
    gear: 'sledge',
  });
  runTicks(world, 600);

  // Ground: a dirt road built by a worker, then a direct (shortest-way) move.
  world.players[0]!.techs.push('dirtRoads'); // setup: skip the research
  enqueueCommand(world, {
    type: 'placeLine',
    playerId: 0,
    building: 'roadDirt',
    points: [
      { x: 2, z: 8 },
      { x: 6, z: 8 },
      { x: 6, z: 4 },
    ],
  });
  runTicks(world, 1);
  const road = [...world.buildings.values()].find((b) => b.line !== null)!;
  enqueueCommand(world, { type: 'build', playerId: 0, unitIds: [workers[2]!], buildingId: road.id });
  runTicks(world, 600);
  enqueueCommand(world, {
    type: 'move',
    playerId: 0,
    unitIds: [workers[0]!],
    target: { x: 10, z: -6 },
    route: 'direct',
  });
  runTicks(world, 200);
  // The auto-build switch (a worker turned to auto: it goes to sites when idle).
  enqueueCommand(world, { type: 'setAutoBuild', playerId: 0, unitIds: [workers[2]!], on: true });
  runTicks(world, 100);
  // Forestry: a forester's lodge (built by the auto-builder) plants and speeds up growth.
  stock.wood += 80;
  stock.stone += 20;
  enqueueCommand(world, {
    type: 'placeBuilding',
    playerId: 0,
    building: 'forester',
    pos: freeSpot(world, 'forester', { x: 8, z: -2 }),
    unitIds: [],
  });
  runTicks(world, 3500);
  const lodge = [...world.buildings.values()].find((b) => b.kind === 'forester');
  if (lodge)
    enqueueCommand(world, { type: 'tend', playerId: 0, unitIds: [workers[0]!], buildingId: lodge.id });
  runTicks(world, 1200);
  // Putting a load down by hand: the woodcutter (carrying by now, or not) drops it where it stands.
  enqueueCommand(world, { type: 'putDown', playerId: 0, unitIds: [workers[0]!, workers[2]!] });
  runTicks(world, 20);
  // Demolishing: the workshop comes down; what it held goes to storage or the ground.
  enqueueCommand(world, { type: 'demolish', playerId: 0, buildingId: workshop.id });
  runTicks(world, 200);
  // Quarry: a Mountain Rock, a Quarry placed by it, the miner mines into its yard, a worker
  // carries the yard to town.
  const rock = spawnResourceNode(world, 'mountainRock', { x: 30, z: -18 });
  stock.wood += 150;
  enqueueCommand(world, {
    type: 'placeBuilding',
    playerId: 0,
    building: 'quarry',
    pos: freeSpot(world, 'quarry', { x: 23, z: -18 }),
    unitIds: [workers[2]!],
  });
  runTicks(world, 1800);
  enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [workers[1]!], nodeId: rock.id });
  runTicks(world, 1200);
  const yard = [...world.nodes.values()].find((n) => n.yardOf !== undefined);
  if (yard) enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [workers[2]!], nodeId: yard.id });
  runTicks(world, 600);
  return world;
}

describe('determinism', () => {
  it('same seed and commands produce bit-identical worlds', () => {
    expect(worldChecksum(playScript(123))).toBe(worldChecksum(playScript(123)));
  });

  it('different seeds produce different worlds', () => {
    expect(worldChecksum(createStartingScenario(1))).not.toBe(worldChecksum(createStartingScenario(2)));
  });

  it('the scripted playthrough gathers, builds, retrains and buys', () => {
    const world = playScript(123);
    expect(stockpile(world, 0).wood).toBeGreaterThan(0);
    // The workshop was built, used (one miner) and then demolished.
    expect([...world.buildings.values()].some((b) => b.kind === 'miningWorkshop')).toBe(false);
    expect([...world.units.values()].filter((u) => u.kind === 'miner')).toHaveLength(1);
    expect(world.units.size).toBe(4);
    expect(world.ground.surface.some((v) => v > 0)).toBe(true);
  });
});

describe('starting scenario (starter map)', () => {
  const world = createStartingScenario(1);
  const stones = [...world.nodes.values()].filter((n) => n.kind === 'stoneDeposit');
  const trees = [...world.nodes.values()].filter((n) => n.kind === 'tree');

  it('is the tiny map: a town hall, three workers, trees, stone and gold', () => {
    expect(world.terrain.layout).toBe('starter');
    expect([...world.buildings.values()].map((b) => b.kind)).toEqual(['townHall', 'storehouse']);
    expect(world.units.size).toBe(3);
    expect(trees.length).toBeGreaterThanOrEqual(15);
    expect(stones.length).toBeGreaterThanOrEqual(4);
    expect([...world.nodes.values()].some((n) => n.kind === 'goldDeposit')).toBe(true);
  });

  it('keeps everything inside the playable area and off the base', () => {
    const h = world.terrain.playableHalfSize;
    for (const n of world.nodes.values()) {
      expect(Math.abs(n.pos.x)).toBeLessThan(h - 2);
      expect(Math.abs(n.pos.z)).toBeLessThan(h - 2);
      expect(Math.hypot(n.pos.x, n.pos.z)).toBeGreaterThan(8);
    }
  });

  it('sets every stone deposit on level ground', () => {
    expectLevelDeposits(world);
  });

  it('ignores gather orders on stone (not gatherable yet)', () => {
    const w = createStartingScenario(1);
    const worker = [...w.units.values()][0]!;
    const stone = [...w.nodes.values()].find((n) => n.kind === 'stoneDeposit')!;
    enqueueCommand(w, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: stone.id });
    runTicks(w, 5);
    expect(worker.task.kind).toBe('idle');
  });

  it('keeps the base area nearly flat', () => {
    for (let x = -8; x <= 8; x += 2) {
      for (let z = -8; z <= 8; z += 2) {
        expect(Math.abs(terrainHeight(world.terrain, x, z))).toBeLessThan(0.3);
      }
    }
  });
});

function expectLevelDeposits(world: World): void {
  const r = RESOURCE_NODE_DEFS.stoneDeposit.radius;
  for (const s of world.nodes.values()) {
    if (s.kind !== 'stoneDeposit') continue;
    const h = (dx: number, dz: number): number => terrainHeight(world.terrain, s.pos.x + dx, s.pos.z + dz);
    const hs = [h(0, 0), h(r, 0), h(-r, 0), h(0, r), h(0, -r)];
    expect(Math.max(...hs) - Math.min(...hs), `deposit ${s.id}`).toBeLessThanOrEqual(
      STONE_AREAS.maxFootprintRise,
    );
  }
}

describe('frontier scenario (big map, kept for later)', () => {
  it('is deterministic', () => {
    expect(worldChecksum(createFrontierScenario(7))).toBe(worldChecksum(createFrontierScenario(7)));
  });

  it('has a town hall, three workers, and a forest', () => {
    const world = createFrontierScenario(1);
    expect([...world.buildings.values()].map((b) => b.kind)).toEqual(['townHall', 'storehouse']);
    expect(world.units.size).toBe(3);
    expect(world.nodes.size).toBeGreaterThan(30);
  });

  it('has a few stone areas, away from the base', () => {
    const world = createFrontierScenario(1);
    const stones = [...world.nodes.values()].filter((n) => n.kind === 'stoneDeposit');
    expect(stones.length).toBeGreaterThanOrEqual(8);
    for (const s of stones) expect(Math.hypot(s.pos.x, s.pos.z)).toBeGreaterThan(12);
  });

  it('puts some stone at the foot of the mountains', () => {
    const world = createFrontierScenario(1);
    const stones = [...world.nodes.values()].filter((n) => n.kind === 'stoneDeposit');
    const atFoot = stones.filter((s) =>
      world.terrain.massifs.some((m) => Math.hypot(s.pos.x - m.x, s.pos.z - m.z) < m.radius * 1.45),
    );
    expect(atFoot.length).toBeGreaterThanOrEqual(4);
  });

  it('backs mountain-foot deposits onto the slope', () => {
    const world = createFrontierScenario(1);
    const d = STONE_AREAS.footBackDistance;
    let backed = 0;
    for (const s of world.nodes.values()) {
      if (s.kind !== 'stoneDeposit') continue;
      const m = world.terrain.massifs.find((q) => Math.hypot(s.pos.x - q.x, s.pos.z - q.z) < q.radius * 1.45);
      if (!m) continue;
      const len = Math.hypot(s.pos.x - m.x, s.pos.z - m.z);
      const bx = s.pos.x - ((s.pos.x - m.x) / len) * d;
      const bz = s.pos.z - ((s.pos.z - m.z) / len) * d;
      if (terrainHeight(world.terrain, bx, bz) - terrainHeight(world.terrain, s.pos.x, s.pos.z) > 0.3)
        backed++;
    }
    expect(backed).toBeGreaterThanOrEqual(4);
  });

  it('sets every stone deposit on level ground', () => {
    expectLevelDeposits(createFrontierScenario(1));
  });
});

describe('determinism of the Wood Age systems', () => {
  it('herds, a wrangler, breeding and a raid play out bit-identically', () => {
    const play = (): number => {
      const world = createScenario('starter', 3);
      const hall = [...world.buildings.values()].find((b) => b.kind === 'townHall')!;
      const ranch = spawnBuilding(world, 'ranch', 0, { x: hall.pos.x + 14, z: hall.pos.z + 10 });
      ranch.horses = 2;
      const worker = [...world.units.values()].find((u) => u.kind === 'worker')!;
      enqueueCommand(world, { type: 'wrangle', playerId: 0, unitIds: [worker.id], buildingId: ranch.id });
      const slingers = [0, 1, 2].map((i) =>
        spawnUnit(world, 'slinger', 0, { x: hall.pos.x + 4 + i, z: hall.pos.z + 9 }),
      );
      // Formations: a War Tent, the slingers in line, sent with a drawn facing.
      spawnBuilding(world, 'warTent', 0, { x: hall.pos.x - 14, z: hall.pos.z + 6 });
      world.players[0]!.techs.push('lineFormation'); // setup: the Line is researched
      const ids = slingers.map((u) => u.id);
      enqueueCommand(world, { type: 'setFormation', playerId: 0, unitIds: ids, formation: 'line' });
      world.players[0]!.techs.push('stances'); // setup: Stances researched
      enqueueCommand(world, { type: 'setStance', playerId: 0, unitIds: ids, stance: 'aggressive' });
      enqueueCommand(world, {
        type: 'attackMove',
        playerId: 0,
        unitIds: ids,
        target: { x: hall.pos.x + 8, z: hall.pos.z + 14 },
        facing: { x: 1, z: 0.3 },
        width: 4,
      });
      enqueueCommand(world, { type: 'devCheat', playerId: 0, cheat: 'spawnRaiders' });
      runTicks(world, 20 * 60 * 3);
      return worldChecksum(world);
    };
    expect(play()).toBe(play());
  });
});

describe('determinism of defense, raids and rules', () => {
  it('raids, guard posts, sieges, breaches and idle villagers going home play out bit-identically', () => {
    const play = (): number => {
      const world = createScenario('starter', 5);
      const hall = [...world.buildings.values()].find((b) => b.kind === 'townHall')!;
      world.players[0]!.devInstantBuild = true;
      world.players[0]!.techs.push('alarmBell', 'warHorn'); // setup: the bell is researched
      enqueueCommand(world, {
        type: 'placeLine',
        playerId: 0,
        building: 'fence',
        points: [
          { x: hall.pos.x - 12, z: hall.pos.z - 14 },
          { x: hall.pos.x + 16, z: hall.pos.z - 14 },
        ],
      });
      const guards = [0, 1, 2].map((i) =>
        spawnUnit(world, 'spearman', 0, { x: hall.pos.x + i, z: hall.pos.z + 8 }),
      );
      enqueueCommand(world, {
        type: 'setPost',
        playerId: 0,
        unitIds: guards.map((g) => g.id),
        post: 'guard',
        points: [{ x: hall.pos.x + 6, z: hall.pos.z - 8 }],
      });
      enqueueCommand(world, { type: 'setRaids', playerId: 0, on: true });
      // The bell listens far out: villagers shelter and come back during the raid.
      enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'far' });
      runTicks(world, 2);
      world.raids.next = world.tick + 20;
      runTicks(world, 20 * 60 * 4);
      return worldChecksum(world);
    };
    expect(play()).toBe(play());
  }, 60_000); // two long raid runs: slow when the suite runs in parallel
});
