import { describe, expect, it } from 'vitest';
import { enqueueCommand } from './commands';
import { POSTS } from './config';
import { distance } from './core/vec2';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { addPlayer, isInside, spawnBuilding, spawnUnit } from './world';

function setup() {
  const world = createTestWorld();
  addPlayer(world, 'Raiders', 0xb83a2e);
  return world;
}

describe('guard posts and patrols', () => {
  it('guards go to their spot, fight an enemy who comes close, then go back', () => {
    const world = setup();
    const a = spawnUnit(world, 'spearman', 0, { x: 0, z: 0 });
    const b = spawnUnit(world, 'clubman', 0, { x: 1, z: 0 });
    const spot = { x: 10, z: 10 };
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [a.id, b.id],
      post: 'guard',
      points: [spot],
    });
    runTicks(world, 20 * 10);
    expect(distance(a.pos, spot)).toBeLessThan(2.5);
    expect(world.players[0]!.posts).toHaveLength(1);
    // An enemy walks up within the radius: they fight it, then return.
    const foe = spawnUnit(world, 'worker', 1, { x: 10 + POSTS.guardRadius - 3, z: 10 });
    runTicks(world, 20);
    expect(a.task.kind === 'attack' || b.task.kind === 'attack').toBe(true);
    runUntil(world, () => !world.units.has(foe.id), 20 * 60);
    runTicks(world, 20 * 8);
    expect(a.task.kind).toBe('guard');
    expect(distance(a.pos, spot)).toBeLessThan(2.5);
  });

  it('the same guard order again joins the post already there (one rule, spread out)', () => {
    const world = setup();
    const a = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    const b = spawnUnit(world, 'clubman', 0, { x: 1, z: 0 });
    const spot = { x: 8, z: 8 };
    enqueueCommand(world, { type: 'setPost', playerId: 0, unitIds: [a.id], post: 'guard', points: [spot] });
    runTicks(world, 2);
    enqueueCommand(world, { type: 'setPost', playerId: 0, unitIds: [b.id], post: 'guard', points: [spot] });
    runTicks(world, 20 * 8);
    const posts = world.players[0]!.posts;
    expect(posts).toHaveLength(1);
    expect(posts[0]!.unitIds).toEqual([a.id, b.id]);
    // The second stands round the spot, not on top of the first.
    expect(distance(a.pos, b.pos)).toBeGreaterThan(0.8);
  });

  it('a patrol walks its points in a loop', () => {
    const world = setup();
    const s = spawnUnit(world, 'slinger', 0, { x: 0, z: 0 });
    const points = [
      { x: 8, z: 0 },
      { x: 8, z: 8 },
    ];
    enqueueCommand(world, { type: 'setPost', playerId: 0, unitIds: [s.id], post: 'patrol', points });
    runUntil(world, () => distance(s.pos, points[1]!) < 1.2, 20 * 20);
    runUntil(world, () => distance(s.pos, points[0]!) < 1.2, 20 * 20);
    expect(s.task.kind).toBe('patrol');
  });

  it('removing a rule stands its soldiers down; another order takes a soldier off its post', () => {
    const world = setup();
    const a = spawnUnit(world, 'clubman', 0, { x: 0, z: 0 });
    const b = spawnUnit(world, 'clubman', 0, { x: 1, z: 0 });
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [a.id, b.id],
      post: 'guard',
      points: [{ x: 5, z: 5 }],
    });
    runTicks(world, 2);
    enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [b.id], target: { x: -5, z: 0 } });
    runTicks(world, 30);
    expect(world.players[0]!.posts[0]!.unitIds).toEqual([a.id]);
    const postId = world.players[0]!.posts[0]!.id;
    enqueueCommand(world, { type: 'removePost', playerId: 0, postId });
    runTicks(world, 2);
    expect(world.players[0]!.posts).toHaveLength(0);
    expect(a.task.kind).toBe('idle');
  });
});

describe('idle villagers go home', () => {
  it('an idle worker walks into the town hall and waits inside; called out, it comes out to work', () => {
    const world = setup();
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const w = spawnUnit(world, 'worker', 0, { x: 8, z: 8 });
    runUntil(world, () => isInside(w), 20 * (POSTS.homeAfterSeconds + 20));
    expect(w.task.kind).toBe('rest');
    enqueueCommand(world, { type: 'callOut', playerId: 0, buildingId: hall.id, gather: false });
    runTicks(world, 2);
    expect(isInside(w)).toBe(false);
    expect(w.task.kind).toBe('idle');
  });

  it('with the rule off they stay where they are', () => {
    const world = setup();
    spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    enqueueCommand(world, { type: 'setIdleHome', playerId: 0, on: false });
    const w = spawnUnit(world, 'worker', 0, { x: 8, z: 8 });
    runTicks(world, 20 * (POSTS.homeAfterSeconds + 10));
    expect(w.task.kind).toBe('idle');
  });
});
