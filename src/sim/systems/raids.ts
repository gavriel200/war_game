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
 * Deterministic: band sizes and timings come from the world's Rng.
 */
import { doorSpot } from '../buildings';
import { POSTS, RAIDS, secondsToTicks } from '../config';
import { rngRange } from '../core/rng';
import type { Vec2 } from '../core/vec2';
import type { Building, PlayerId, UnitKind } from '../types';
import { addPlayer, type World, spawnBuilding, spawnUnit } from '../world';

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
export function setRaids(world: World, target: PlayerId, on: boolean): void {
  world.raids.on = on;
  world.raids.target = target;
  if (!on) return;
  addEnemyVillage(world);
  world.raids.next = world.tick + secondsToTicks(RAIDS.firstSeconds);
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

/** Sends a band out of the village now (the next one's time is drawn afresh). */
export function launchRaid(world: World): void {
  const hall = villageHall(world);
  const targetHall = [...world.buildings.values()].find(
    (b) => b.owner === world.raids.target && b.kind === 'townHall',
  );
  if (!hall || !targetHall) return;
  world.raids.wave += 1;
  const band = raidBand(world, world.raids.wave);
  const door = doorSpot(world, hall);
  const goal = { x: targetHall.pos.x, z: targetHall.pos.z + 6 };
  band.forEach((kind, i) => {
    const u = spawnUnit(world, kind, hall.owner, {
      x: door.x - 1.5 + (i % 4),
      z: door.z + 1 + Math.floor(i / 4),
    });
    u.task = { kind: 'attackMove', target: goal };
  });
  world.events.push({
    type: 'raidLaunched',
    target: world.raids.target,
    wave: world.raids.wave,
    size: band.length,
    from: { x: door.x, z: door.z },
  });
}

export function raidsSystem(world: World): void {
  const r = world.raids;
  if (!r.on || world.tick < r.next) return;
  if (!villageHall(world)) {
    // The village has fallen: no more raids.
    r.on = false;
    return;
  }
  launchRaid(world);
  r.next = world.tick + secondsToTicks(raidGap(world, r.wave));
}

/** Seconds until the band after wave `wave` (shorter as the waves go on). */
function raidGap(world: World, wave: number): number {
  const { first, last, shrink } = RAIDS.everySeconds;
  const cut = shrink * Math.max(0, wave - 1);
  return rngRange(world.rng, Math.max(last[0], first[0] - cut), Math.max(last[1], first[1] - cut));
}
