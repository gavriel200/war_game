/**
 * The enemy and its raids (user: "an option of simulation where there are
 * attackers every now and then"; "make the map a bit bigger with an enemy
 * village"). The village stands at the map's camp: a hall, a Training
 * Yard, a Throwing Range, two watchtowers with slingers in them and a
 * guard round the hall. With raids on, a band sets out from it every few
 * minutes (RAIDS): small at first, then bigger and more often; it marches on the target's town hall
 * fighting whatever it meets; walls in the way are broken through (see
 * systems/combat.ts). Burn the village's hall and the raids stop.
 *
 * The village has a commander (user: "check more logic for … enemies
 * strategy … guarding / attacking"): each wave trained at home musters by
 * the hall and sets out when the muster is strong enough; it goes for what
 * it can reach without a wall first (outlying stores and workshops), then
 * the town hall, breaking walls on the way; it falls back to regroup when
 * badly beaten; and everyone at home turns out when the village itself is
 * attacked, calling a raid back if home is outmatched.
 *
 * Deterministic: band sizes and timings come from the world's Rng.
 */
import { doorSpot } from '../buildings';
import { POSTS, RAIDS, type RaidTiming, secondsToTicks } from '../config';
import { rngRange } from '../core/rng';
import { distanceSq, type Vec2 } from '../core/vec2';
import { bandPower, ids, isFighter, reachableBuildings, threatNear } from '../ai/military';
import { alongBearing, weakestBearing } from '../ai/doctrine';
import type { Building, PlayerId, Unit, UnitKind } from '../types';
import { addPlayer, isInside, type World, spawnBuilding, spawnUnit } from '../world';

/** The raiders' player id (made on first need). */
export function raidersId(world: World): PlayerId {
  const p = world.players.find((pl) => pl.name === RAIDS.name) ?? addPlayer(world, RAIDS.name, RAIDS.color);
  return p.id;
}

/** The enemy village's hall, if it stands. */
export function villageHall(world: World): Building | undefined {
  const raiders = world.players.find((pl) => pl.name === RAIDS.name);
  if (!raiders) return undefined;
  for (const b of world.buildings.values()) if (b.owner === raiders.id && b.kind === 'townHall') return b;
  return undefined;
}

/**
 * Builds the enemy village at the map's camp (once): its buildings
 * finished, slingers in its towers and a guard round its hall.
 */
export function addEnemyVillage(world: World): Building | undefined {
  const existing = villageHall(world);
  if (existing) return existing;
  const camp = world.terrain.camps[0];
  if (!camp) return undefined;
  const id = raidersId(world);
  const at = (dx: number, dz: number): Vec2 => ({ x: camp.x + dx, z: camp.z + dz });
  // The hall faces the player's town (north-west of the camp): doors face +z, so it sits at the back.
  const hall = spawnBuilding(world, 'townHall', id, at(0, -3));
  spawnBuilding(world, 'trainingYard', id, at(-7.5, -1));
  spawnBuilding(world, 'throwingRange', id, at(7.5, -1));
  spawnBuilding(world, 'storehouse', id, at(-7, 6)).accepts = ['wood'];
  for (const [dx, dz] of [
    [-5, 8],
    [5, 8],
  ] as const) {
    const tower = spawnBuilding(world, 'watchtower', id, at(dx, dz));
    for (let i = 0; i < 2; i++) {
      const s = spawnUnit(world, 'slinger', id, tower.pos);
      s.task = { kind: 'garrison', buildingId: tower.id, phase: 'inside' };
    }
  }
  // A guard round the hall.
  const guards = (['clubman', 'clubman', 'spearman', 'spearman'] as const).map((k, i) =>
    spawnUnit(world, k, id, at(-1.5 + i, 4)),
  );
  const player = world.players[id];
  if (player) {
    const post = {
      id: world.nextEntityId++,
      kind: 'guard' as const,
      points: [at(0, 4.5)],
      radius: POSTS.guardRadius + 4,
      unitIds: guards.map((g) => g.id),
    };
    player.posts.push(post);
    for (const g of guards) g.task = { kind: 'guard', postId: post.id };
  }
  return hall;
}

/** Switches raids on against `target` (building the village if needed), or off. */
export function setRaids(world: World, target: PlayerId, on: boolean, timing: RaidTiming = 'normal'): void {
  world.raids.on = on;
  world.raids.target = target;
  if (!on) return;
  addEnemyVillage(world);
  const [from, to] = RAIDS.firstByTiming[timing];
  world.raids.next = world.tick + secondsToTicks(rngRange(world.rng, from, to));
}

/** What a band of this wave is made of. */
export function raidBand(world: World, wave: number): UnitKind[] {
  const size = RAIDS.bands[Math.min(wave, RAIDS.bands.length) - 1] ?? 2;
  const band: UnitKind[] = [];
  for (let i = 0; i < size; i++) {
    if (wave >= RAIDS.throwersFrom && i % 3 === 2)
      band.push(rngRange(world.rng, 0, 1) < 0.7 ? 'slinger' : 'javelineer');
    else if (wave >= RAIDS.spearsFrom && i % 3 === 1) band.push('spearman');
    else band.push('clubman');
  }
  return band;
}

/** Trains this wave's band at the village (it musters at home) and sends the muster out if it is ready. */
export function launchRaid(world: World): void {
  const hall = villageHall(world);
  if (!hall || !targetHall(world)) return;
  world.raids.wave += 1;
  const band = raidBand(world, world.raids.wave);
  const door = doorSpot(world, hall);
  band.forEach((kind, i) => {
    spawnUnit(world, kind, hall.owner, {
      x: door.x - 1.5 + (i % 4),
      z: door.z + 1 + Math.floor(i / 4),
    });
  });
  if (world.raids.phase === 'muster') setOut(world, hall);
}

function targetHall(world: World): Building | undefined {
  return [...world.buildings.values()].find((b) => b.owner === world.raids.target && b.kind === 'townHall');
}

/** The village's fighters at home and free: not on a raid, not guarding, not in a tower. */
function muster(world: World, hall: Building): Unit[] {
  const out = new Set(world.raids.band);
  return [...world.units.values()].filter(
    (u) =>
      u.owner === hall.owner &&
      isFighter(u) &&
      !out.has(u.id) &&
      !isInside(u) &&
      u.task.kind !== 'guard' &&
      u.task.kind !== 'patrol' &&
      u.task.kind !== 'garrison',
  );
}

/**
 * Sends the muster out: at the nearest of the target's buildings it can
 * walk up to (raiders hit the outlying ones first), else at the town hall,
 * breaking any wall in the way.
 */
function setOut(world: World, hall: Building): void {
  const units = muster(world, hall);
  const goalHall = targetHall(world);
  if (units.length === 0 || !goalHall) return;
  const r = world.raids;
  const goal = raidGoal(world, hall, goalHall);
  for (const u of units) {
    u.task = { kind: 'attackMove', target: { ...goal } };
    u.path = null;
  }
  r.band = ids(units);
  r.bandPower = bandPower(world, units);
  r.phase = 'raid';
  const door = doorSpot(world, hall);
  world.events.push({
    type: 'raidLaunched',
    target: r.target,
    wave: r.wave,
    size: units.length,
    from: { x: door.x, z: door.z },
  });
}

/** Where a raid heads: an outlying building it can reach, else the front of the town hall. */
function raidGoal(world: World, hall: Building, goalHall: Building): Vec2 {
  // From the hall's door: the hall's own cell is solid.
  const open = reachableBuildings(world, hall.owner, world.raids.target, doorSpot(world, hall)).filter(
    (b) => b.kind !== 'townHall' && b.kind !== 'watchtower',
  );
  const first = open[0];
  if (first) return { x: first.pos.x, z: first.pos.z };
  // At the town itself: come in from the side it covers worst (the trials' strongest attack,
  // ai/doctrine.ts), up to its edge; from there the band goes on at what it can reach.
  const side = weakestBearing(world, world.raids.target, goalHall.pos);
  return alongBearing(goalHall.pos, side, 8);
}

/** Every few seconds: defend the village, steer or call back the raid, regroup the beaten. */
function command(world: World, hall: Building): void {
  const r = world.raids;
  const alive = r.band.map((id) => world.units.get(id)).filter((u): u is Unit => u !== undefined && u.hp > 0);
  r.band = ids(alive);
  const rally = doorSpot(world, hall);

  // The village is attacked: everyone at home turns out; a raid comes back if home is outmatched.
  const threat = threatNear(world, hall.owner, RAIDS.homeRadius);
  if (threat) {
    const home = muster(world, hall);
    for (const u of home) {
      if (u.task.kind === 'attack') continue;
      u.task = { kind: 'attackMove', target: { ...threat.center } };
      u.path = null;
    }
    if (r.phase === 'raid' && bandPower(world, home) < threat.power) {
      fallBack(world, alive, rally);
      return;
    }
  }

  if (r.phase === 'raid') {
    if (alive.length === 0) {
      r.phase = 'muster';
      return;
    }
    // Nothing left to raid (their hall is gone): home.
    if (!targetHall(world)) {
      fallBack(world, alive, rally);
      return;
    }
    if (bandPower(world, alive) < r.bandPower * RAIDS.retreatShare) {
      fallBack(world, alive, rally);
      return;
    }
    // Done with a target (standing idle): on to the next one.
    const goalHall = targetHall(world);
    const idle = alive.filter((u) => u.task.kind === 'idle');
    if (goalHall && idle.length > 0) {
      const goal = raidGoal(world, hall, goalHall);
      for (const u of idle) u.task = { kind: 'attackMove', target: { ...goal } };
    }
    return;
  }

  if (r.phase === 'retreat') {
    const home = alive.every((u) => distanceSq(u.pos, rally) < 12 * 12);
    if (home || world.tick >= r.retreatUntil) {
      // Back: they join the muster for the next raid.
      r.band = [];
      r.bandPower = 0;
      r.phase = 'muster';
    }
  }
}

/** The raid turns for home to regroup. */
function fallBack(world: World, alive: readonly Unit[], rally: Vec2): void {
  const r = world.raids;
  for (const u of alive) {
    u.task = { kind: 'move', target: { x: rally.x, z: rally.z + 2 }, route: 'fastest' };
    u.path = null;
  }
  r.phase = 'retreat';
  r.retreatUntil = world.tick + secondsToTicks(RAIDS.retreatSeconds);
}

export function raidsSystem(world: World): void {
  const r = world.raids;
  if (!r.on) return;
  const hall = villageHall(world);
  if (!hall) {
    // The village has fallen: no more raids.
    r.on = false;
    return;
  }
  if (world.tick >= r.think) {
    r.think = world.tick + secondsToTicks(RAIDS.thinkSeconds);
    command(world, hall);
  }
  if (world.tick < r.next) return;
  launchRaid(world);
  r.next = world.tick + secondsToTicks(raidGap(world, r.wave));
}

/** Seconds until the band after wave `wave` (shorter as the waves go on). */
function raidGap(world: World, wave: number): number {
  const { first, last, shrink } = RAIDS.everySeconds;
  const cut = shrink * Math.max(0, wave - 1);
  return rngRange(world.rng, Math.max(last[0], first[0] - cut), Math.max(last[1], first[1] - cut));
}
