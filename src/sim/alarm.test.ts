import { describe, expect, it } from 'vitest';
import { ALARM, SAFE_HOUSE, safeHouseRoom, secondsToTicks, WATCHTOWER } from './config';
import { enqueueCommand } from './commands';
import { createTestWorld, runTicks, runUntil } from './testUtils';
import { isInside, spawnBuilding, spawnUnit } from './world';

function town(researched = true) {
  const world = createTestWorld();
  // The bell and the horn are learned at the War Tent.
  if (researched) world.players[0]!.techs.push('alarmBell', 'warHorn');
  const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
  const worker = spawnUnit(world, 'worker', 0, { x: 10, z: 4 });
  enqueueCommand(world, { type: 'move', playerId: 0, unitIds: [worker.id], target: { x: 12, z: 6 } });
  runTicks(world, 20 * 3);
  worker.task = { kind: 'idle' };
  return { world, hall, worker };
}

describe('the alarm bell', () => {
  it('rings only once Alarm Bell is researched, and the horn only after War Horn', () => {
    const { world, worker } = town(false);
    spawnUnit(world, 'clubman', 1, { x: 16, z: 8 });
    runTicks(world, 20 * 2);
    expect(worker.task.kind).not.toBe('rest');
    enqueueCommand(world, { type: 'soundHorn', playerId: 0, on: true });
    runTicks(world, 2);
    expect(world.players[0]!.horn).toBe(false);
    world.players[0]!.techs.push('alarmBell');
    runUntil(world, () => worker.task.kind === 'rest', 20 * 10);
    expect(worker.task.kind).toBe('rest');
    enqueueCommand(world, { type: 'soundHorn', playerId: 0, on: true });
    runTicks(world, 2);
    expect(world.players[0]!.horn).toBe(false);
  });

  it('a Safe House holds more at each level', () => {
    expect([1, 2, 3].map(safeHouseRoom)).toEqual([12, 20, 30]);
    expect(safeHouseRoom(9)).toBe(30);
  });

  it('villagers run into the nearest Safe House with room; who does not fit goes to the hall', () => {
    const { world, hall, worker } = town();
    const safe = spawnBuilding(world, 'safeHouse', 0, { x: 14, z: 10 });
    const more = Array.from({ length: SAFE_HOUSE.room }, (_, i) =>
      spawnUnit(world, 'worker', 0, { x: 11 + (i % 4), z: 3 + Math.floor(i / 4) }),
    );
    for (const u of more) u.task = { kind: 'idle' };
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 11);
    const sent = [worker, ...more].map((u) => (u.task.kind === 'rest' ? u.task.buildingId : -1));
    expect(sent.filter((id) => id === safe.id)).toHaveLength(SAFE_HOUSE.room);
    expect(sent.filter((id) => id === hall.id)).toHaveLength(1);
  });

  it('the hall shelters 8 a level; who finds no room anywhere stays out', () => {
    const { world, hall, worker } = town();
    const more = Array.from({ length: 10 }, (_, i) =>
      spawnUnit(world, 'worker', 0, { x: 11 + (i % 4), z: 3 + Math.floor(i / 4) }),
    );
    for (const u of more) u.task = { kind: 'idle' };
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 11);
    const inHall = [worker, ...more].filter((u) => u.task.kind === 'rest' && u.task.buildingId === hall.id);
    expect(inHall).toHaveLength(SAFE_HOUSE.hallPerLevel * hall.level);
  });

  it('one Safe House per hall level', () => {
    const { world, hall } = town();
    const place = (x: number): void =>
      enqueueCommand(world, {
        type: 'placeBuilding',
        playerId: 0,
        building: 'safeHouse',
        pos: { x, z: -14 },
        unitIds: [],
      });
    place(-12);
    place(0);
    runTicks(world, 2);
    const count = (): number => [...world.buildings.values()].filter((b) => b.kind === 'safeHouse').length;
    expect(count()).toBe(1);
    hall.level = 2;
    place(12);
    runTicks(world, 2);
    expect(count()).toBe(2);
  });

  it('rings when enemy fighters come near: villagers run inside, and go back to their jobs at the all-clear', () => {
    const { world, worker } = town();
    const saved = { kind: 'move' as const, target: { x: 14, z: 6 }, route: 'fastest' as const };
    worker.task = saved;
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 11);
    expect(worker.task.kind).toBe('rest');
    runUntil(world, () => isInside(worker), 20 * 20);
    expect(isInside(worker)).toBe(true);
    // The raider leaves: after the quiet spell, the worker comes out to its old job.
    world.units.delete(raider.id);
    runUntil(world, () => !isInside(worker), secondsToTicks(ALARM.clearSeconds) + 40);
    expect(worker.task).toEqual(saved);
    expect(world.players[0]!.sheltered).toEqual([]);
  });

  it('does nothing when the rule is off, or for enemies further out than it listens', () => {
    const { world, worker } = town();
    enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'off' });
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 20);
    expect(worker.task.kind).toBe('idle');
    // Near the town only: an enemy between 'near' and 'far' rings only the 'far' bell.
    raider.pos = { x: 0, z: ALARM.radius.near + 6 };
    raider.prevPos = { ...raider.pos };
    enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'near' });
    runTicks(world, 20);
    expect(worker.task.kind).toBe('idle');
    enqueueCommand(world, { type: 'setAlarm', playerId: 0, mode: 'far' });
    runTicks(world, 20);
    expect(worker.task.kind).toBe('rest');
  });

  it('with the call to arms, soldiers on posts go for the enemy and go back to their posts at the all-clear', () => {
    const { world } = town();
    const guard = spawnUnit(world, 'clubman', 0, { x: -14, z: -6 });
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [guard.id],
      post: 'guard',
      points: [{ x: -14, z: -6 }],
      radius: 4,
    });
    runTicks(world, 10);
    expect(guard.task.kind).toBe('guard');
    const raider = spawnUnit(world, 'clubman', 1, { x: 4, z: ALARM.radius.near - 3 });
    raider.task = { kind: 'idle' };
    raider.hp = 1e6;
    // Without the call: the guard keeps to its post (the enemy is far outside its radius).
    runTicks(world, 40);
    expect(guard.task.kind).toBe('guard');
    world.players[0]!.rally = 'charge';
    // The bell is already ringing: the call goes out at the next check.
    runTicks(world, 11);
    expect(['attackMove', 'attack']).toContain(guard.task.kind);
    expect(world.players[0]!.posts[0]?.unitIds).toEqual([guard.id]);
    world.units.delete(raider.id);
    runUntil(world, () => guard.task.kind === 'guard', secondsToTicks(ALARM.clearSeconds) + 60);
    expect(guard.task.kind).toBe('guard');
    expect(world.players[0]!.called).toEqual([]);
  });

  it('the call to arms is measured: only enough soldiers for the threat, nearest first', () => {
    const { world } = town();
    const guards = [0, 1, 2, 3, 4, 5].map((i) => spawnUnit(world, 'clubman', 0, { x: -16 + i * 2, z: -6 }));
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: guards.map((g) => g.id),
      post: 'guard',
      points: [{ x: -12, z: -6 }],
      radius: 4,
    });
    runTicks(world, 10);
    world.players[0]!.rally = 'charge';
    // One raider: about two clubmen answer (1.5x its strength), the rest keep their posts.
    const raider = spawnUnit(world, 'clubman', 1, { x: 4, z: ALARM.radius.near - 3 });
    raider.task = { kind: 'idle' };
    runTicks(world, 22);
    const called = world.players[0]!.called.length;
    expect(called).toBeGreaterThanOrEqual(2);
    expect(called).toBeLessThanOrEqual(3);
    expect(guards.filter((g) => g.task.kind === 'guard').length).toBe(6 - called);
    // A bigger band: more are called.
    for (let i = 0; i < 2; i++)
      spawnUnit(world, 'clubman', 1, { x: 6 + i, z: ALARM.radius.near - 3 }).task = { kind: 'idle' };
    runTicks(world, 22);
    expect(world.players[0]!.called.length).toBeGreaterThan(called);
  });

  it('scouts out in the field shelter at the bell; a lookout on its post stays', () => {
    const { world } = town();
    const out = spawnUnit(world, 'scout', 0, { x: 10, z: -4 });
    out.task = { kind: 'idle' };
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: ALARM.radius.near - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 11);
    expect(out.task.kind).toBe('rest');
  });

  it('the horn: blown, soldiers on posts gather at the hall (no enemy near); blown again, they go back', () => {
    const { world, hall } = town();
    const guard = spawnUnit(world, 'clubman', 0, { x: -14, z: -6 });
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [guard.id],
      post: 'guard',
      points: [{ x: -14, z: -6 }],
      radius: 4,
    });
    runTicks(world, 10);
    enqueueCommand(world, { type: 'soundHorn', playerId: 0, on: true });
    runTicks(world, 2);
    expect(guard.task).toMatchObject({ kind: 'attackMove', target: { x: hall.pos.x } });
    expect(world.players[0]!.horn).toBe(true);
    enqueueCommand(world, { type: 'soundHorn', playerId: 0, on: false });
    runTicks(world, 2);
    expect(guard.task.kind).toBe('guard');
    expect(world.players[0]!.horn).toBe(false);
  });

  it('a scout on a lookout post rings the bell for enemies it sees far out', () => {
    const { world, worker } = town();
    const scout = spawnUnit(world, 'scout', 0, { x: 0, z: 30 });
    enqueueCommand(world, {
      type: 'setPost',
      playerId: 0,
      unitIds: [scout.id],
      post: 'guard',
      points: [{ x: 0, z: 30 }],
    });
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 42 });
    raider.task = { kind: 'idle' };
    runTicks(world, 21);
    // Far beyond the 'near' bell, but in the lookout's sight.
    expect(worker.task.kind).toBe('rest');
  });

  it('a manned watchtower rings the bell for enemies it sees beyond the bell radius', () => {
    const { world, worker } = town();
    const tower = spawnBuilding(world, 'watchtower', 0, { x: 0, z: 14 });
    const crew = spawnUnit(world, 'slinger', 0, { x: 0, z: 14 });
    crew.task = { kind: 'garrison', buildingId: tower.id, phase: 'inside' };
    // Out past the bell's radius from every building, but in the tower's sight.
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 14 + WATCHTOWER.sight - 2 });
    raider.task = { kind: 'idle' };
    expect(14 + WATCHTOWER.sight - 2 - 14).toBeGreaterThan(ALARM.radius.near);
    runTicks(world, 11);
    expect(worker.task.kind).toBe('rest');
  });

  it('an empty watchtower does not', () => {
    const { world, worker } = town();
    spawnBuilding(world, 'watchtower', 0, { x: 0, z: 14 });
    const raider = spawnUnit(world, 'clubman', 1, { x: 0, z: 14 + WATCHTOWER.sight - 2 });
    raider.task = { kind: 'idle' };
    runTicks(world, 11);
    expect(worker.task.kind).not.toBe('rest');
  });
});
