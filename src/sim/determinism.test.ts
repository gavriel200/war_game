import { describe, expect, it } from 'vitest';
import { worldChecksum } from './checksum';
import { enqueueCommand } from './commands';
import { createStartingScenario } from './scenario';
import { terrainHeight } from './terrain';
import { runTicks } from './testUtils';
import type { World } from './world';

/** A scripted playthrough: same seed + same commands at the same ticks. */
function playScript(seed: number): World {
  const world = createStartingScenario(seed);
  const workers = [...world.units.keys()];
  const trees = [...world.nodes.keys()];
  runTicks(world, 5);
  enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: workers, nodeId: trees[0]! });
  runTicks(world, 400);
  enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [workers[0]!], target: { x: -8, z: 8 } });
  runTicks(world, 100);
  enqueueCommand(world, {
    type: 'gather',
    playerId: 0,
    unitIds: [workers[0]!],
    nodeId: trees[trees.length - 1]!,
  });
  runTicks(world, 1500);
  return world;
}

describe('determinism', () => {
  it('same seed and commands produce bit-identical worlds', () => {
    expect(worldChecksum(playScript(123))).toBe(worldChecksum(playScript(123)));
  });

  it('different seeds produce different worlds', () => {
    expect(worldChecksum(createStartingScenario(1))).not.toBe(worldChecksum(createStartingScenario(2)));
  });

  it('the scripted playthrough actually gathers wood', () => {
    expect(playScript(123).players[0]!.stockpile.wood).toBeGreaterThan(0);
  });
});

describe('starting scenario', () => {
  it('has a town hall, three workers, and a forest', () => {
    const world = createStartingScenario(1);
    expect([...world.buildings.values()].map((b) => b.kind)).toEqual(['townHall']);
    expect(world.units.size).toBe(3);
    expect(world.nodes.size).toBeGreaterThan(30);
  });

  it('has a few stone areas, away from the base', () => {
    const world = createStartingScenario(1);
    const stones = [...world.nodes.values()].filter((n) => n.kind === 'stoneDeposit');
    expect(stones.length).toBeGreaterThanOrEqual(8);
    for (const s of stones) expect(Math.hypot(s.pos.x, s.pos.z)).toBeGreaterThan(12);
  });

  it('puts some stone at the foot of the mountains', () => {
    const world = createStartingScenario(1);
    const stones = [...world.nodes.values()].filter((n) => n.kind === 'stoneDeposit');
    const atFoot = stones.filter((s) =>
      world.terrain.massifs.some((m) => Math.hypot(s.pos.x - m.x, s.pos.z - m.z) < m.radius * 1.45),
    );
    expect(atFoot.length).toBeGreaterThanOrEqual(4);
  });

  it('ignores gather orders on stone (not gatherable yet)', () => {
    const world = createStartingScenario(1);
    const worker = [...world.units.values()][0]!;
    const stone = [...world.nodes.values()].find((n) => n.kind === 'stoneDeposit')!;
    enqueueCommand(world, { type: 'gather', playerId: 0, unitIds: [worker.id], nodeId: stone.id });
    runTicks(world, 5);
    expect(worker.task.kind).toBe('idle');
  });

  it('keeps the base area nearly flat', () => {
    const world = createStartingScenario(1);
    for (let x = -8; x <= 8; x += 2) {
      for (let z = -8; z <= 8; z += 2) {
        expect(Math.abs(terrainHeight(world.terrain, x, z))).toBeLessThan(0.3);
      }
    }
  });
});
