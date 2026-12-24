/**
 * Defense trials (user: "run simulations… different configurations of placement and strategy
 * where they are attacked and the best way to defend; random directions, a lot of randomness;
 * see what is the best strategy of placement; a nice way to replay it fast… we need to find
 * configurations for the AI, so enemies and friends work all together").
 *
 * A trial is one town laid out and garrisoned by a DefenseDoctrine, attacked by bands an
 * AttackDoctrine sends from directions, sizes and times drawn from the seed. Everything goes
 * through the real sim (placement, walls, gates, towers, posts, combat), so what wins here wins
 * in the game. Pure and deterministic: (defense, attack, seed) always plays the same battle, so
 * any trial can be replayed (trials page, `?trial=` in the game) from those three alone.
 */
import { checkPlacement } from '../buildingPlacement';
import { enqueueCommand } from '../commands';
import { BUILDING_DEFS, RAIDS, secondsToTicks, UNIT_DEFS } from '../config';
import { createRng, type Rng, rngRange } from '../core/rng';
import type { Vec2 } from '../core/vec2';
import { townWall, trenchLines, type TownWall } from '../ai/townPlanner';
import { weakestBearing } from '../ai/doctrine';
import { stepWorld } from '../simulation';
import type { Building, BuildingKind, EntityId, PlayerId, Unit, UnitKind } from '../types';
import {
  addPlayer,
  createWorld,
  isInside,
  spawnBuilding,
  spawnResourceNode,
  spawnUnit,
  type World,
} from '../world';
import { spawnForest } from '../placement';

export interface DefenseDoctrine {
  readonly id: string;
  readonly name: string;
  /** How the town's buildings sit: close round the hall, or spread out. */
  readonly layout: 'compact' | 'spread';
  readonly wall: 'none' | 'fence' | 'palisade';
  /** Trenches outside the wall: none, all round, or on one side only (a guess at the threat). */
  readonly trenches: 'none' | 'all' | 'guess';
  /** Watchtowers (two slingers in each): how many and where. */
  readonly towers: { readonly count: 0 | 2 | 4; readonly at: 'corners' | 'gates' | 'ring' };
  /** Where the field army stands: one reserve at the hall, at the gates, walking the wall, or half and half. */
  readonly army: 'reserve' | 'gates' | 'patrol' | 'split';
  /** How far (m) guards go for an enemy. */
  readonly guardRadius: number;
}

export interface AttackDoctrine {
  readonly id: string;
  readonly name: string;
  /** Bands at once from different directions. */
  readonly prongs: 1 | 2 | 3;
  /** Seconds between bands (0: all at once). */
  readonly stagger: number;
  /** Where the bands come from: random bearings, or the side the town covers worst. */
  readonly aim: 'random' | 'weakest';
}

/** The town's standard garrison: the field army (towers get their own slingers on top). */
const ARMY: readonly UnitKind[] = [
  'clubman',
  'clubman',
  'clubman',
  'clubman',
  'clubman',
  'clubman',
  'spearman',
  'spearman',
  'spearman',
  'slinger',
  'slinger',
  'slinger',
];
/** The town's buildings besides the hall (a mid-game town of the Wood Age). */
const TOWN: readonly BuildingKind[] = [
  'storehouse',
  'storehouse',
  'woodcutters',
  'miningWorkshop',
  'builderYard',
  'trainingYard',
  'throwingRange',
  'scriptorium',
  'guildHall',
];
const WORKERS = 10;
/** Attackers in all, before randomness (a band strong enough to hurt an undefended town). */
const ATTACK_SIZE: readonly [number, number] = [16, 26];
/** Seconds the battle may last after the last band sets out. */
const AFTER_LAST = 240;
/** Seconds before the first band (the garrison settles on its posts). */
const SETTLE = 25;

export const TOWN_ID: PlayerId = 0;
export const ATTACKER_ID: PlayerId = 1;

export interface TrialSetup {
  readonly world: World;
  readonly defense: DefenseDoctrine;
  readonly attack: AttackDoctrine;
  readonly seed: number;
  /** Tick the battle is over at the latest. */
  readonly endTick: number;
  /** What the defenses cost (wood-equivalent: stone x2, gold x3). */
  readonly cost: number;
  readonly wall: TownWall | null;
  /** Bearings (rad, 0 = +z) the bands came from. */
  readonly bearings: readonly number[];
}

export interface TrialResult {
  readonly defense: string;
  readonly attack: string;
  readonly seed: number;
  readonly hallStands: boolean;
  /** Share (0–1) of the town's building health left (all buildings, hall included). */
  readonly buildingsKept: number;
  readonly buildingsLost: number;
  readonly soldiersLost: number;
  readonly workersLost: number;
  readonly attackersKilled: number;
  readonly attackers: number;
  /** Seconds from the first band to the last attacker down (or the end). */
  readonly seconds: number;
  readonly cost: number;
  /** 0–100: the hall 40, building health 35, soldiers 15, workers 10. */
  readonly score: number;
  readonly bearings: readonly number[];
}

const valueOf = (cost: Partial<Record<'wood' | 'stone' | 'gold', number>> | undefined): number =>
  (cost?.wood ?? 0) + 2 * (cost?.stone ?? 0) + 3 * (cost?.gold ?? 0);

/** Lays out the town, its defenses and garrison, and the attack: everything up to the first band. */
export function setupTrial(defense: DefenseDoctrine, attack: AttackDoctrine, seed: number): TrialSetup {
  const world = createWorld(seed, 'starter');
  const town = addPlayer(world, 'Town', 0x3a6fd8);
  addPlayer(world, RAIDS.name, RAIDS.color);
  town.devInstantBuild = true;
  town.devUnlockAll = true;
  const hall = spawnBuilding(world, 'townHall', TOWN_ID, { x: 0, z: 0 });
  hall.level = 3;
  // Separate random streams for the layout, the country and the attack, so every doctrine meets
  // the very same attack on the same seed (paired comparisons: far less noise between doctrines).
  const layoutRng = createRng(seed * 31 + 5);
  const sceneryRng = createRng(seed * 7919 + 3);
  const attackRng = createRng(seed * 9973 + 17);
  let cost = 0;

  // The buildings round the hall, a ring at a time, each a seeded turn round.
  const r0 = defense.layout === 'compact' ? 11 : 17;
  const step = defense.layout === 'compact' ? 5 : 8;
  const start = rngRange(layoutRng, 0, Math.PI * 2);
  TOWN.forEach((kind, i) => {
    for (let tries = 0; tries < 60; tries++) {
      const ring = Math.floor(tries / 12);
      const a = start + (i / TOWN.length) * Math.PI * 2 + (tries % 12) * 0.26 * (tries % 2 ? 1 : -1);
      const r = r0 + ring * step + rngRange(layoutRng, -1, 1);
      const p = { x: Math.round(Math.sin(a) * r), z: Math.round(Math.cos(a) * r) };
      if (checkPlacement(world, TOWN_ID, kind, p) === 'ok') {
        const b = spawnBuilding(world, kind, TOWN_ID, p);
        b.level = 2;
        if (kind === 'storehouse') b.accepts = ['wood', 'stone'];
        break;
      }
    }
  });
  for (let i = 0; i < WORKERS; i++)
    spawnUnit(world, 'worker', TOWN_ID, { x: -3 + (i % 5) * 1.5, z: 6 + Math.floor(i / 5) * 1.2 });

  // The wall round the town (fences, or a palisade), gates north and south.
  const wall = defense.wall === 'none' ? null : (townWall(world, TOWN_ID, hall, 40) ?? null);
  const lay = (building: 'fence' | 'palisade' | 'trench', points: Vec2[]): void => {
    enqueueCommand(world, { type: 'placeLine', playerId: TOWN_ID, building, points });
    const len = points
      .slice(1)
      .reduce((n, p, i) => n + Math.hypot(p.x - (points[i]?.x ?? 0), p.z - (points[i]?.z ?? 0)), 0);
    cost += valueOf(BUILDING_DEFS[building].line?.costPerMeter) * len;
  };
  if (wall) {
    for (const side of wall.sides) lay(defense.wall === 'palisade' ? 'palisade' : 'fence', side);
    stepWorld(world);
    stepWorld(world);
    for (const g of wall.gates) {
      enqueueCommand(world, {
        type: 'placeBuilding',
        playerId: TOWN_ID,
        building: 'gate',
        pos: g,
        unitIds: [],
      });
      cost += valueOf(BUILDING_DEFS.gate.cost);
    }
    stepWorld(world);
    stepWorld(world);
    if (defense.trenches !== 'none') {
      const threats: Vec2[] =
        defense.trenches === 'all'
          ? [
              { x: 0, z: 200 },
              { x: 200, z: 0 },
              { x: 0, z: -200 },
              { x: -200, z: 0 },
            ]
          : [bearingPoint(rngRange(layoutRng, 0, Math.PI * 2), 200)];
      for (const t of threats) for (const line of trenchLines(wall, t)) lay('trench', line);
      stepWorld(world);
      stepWorld(world);
    }
  }

  // The country round the town (seeded): tree clumps and rocks outside the walls, so every
  // battle's ways in differ.
  const keepOut = wall ? Math.max(wall.maxX - wall.minX, wall.maxZ - wall.minZ) / 2 + 6 : 26;
  const simRng = world.rng;
  world.rng = sceneryRng;
  const clumps = Math.round(rngRange(sceneryRng, 5, 10));
  for (let i = 0; i < clumps; i++) {
    const b = rngRange(sceneryRng, 0, Math.PI * 2);
    const r = rngRange(sceneryRng, keepOut + 4, 52);
    spawnForest(
      world,
      bearingPoint(b, r),
      rngRange(sceneryRng, 3, 7),
      Math.round(rngRange(sceneryRng, 6, 16)),
    );
  }
  const rocks = Math.round(rngRange(sceneryRng, 1, 4));
  for (let i = 0; i < rocks; i++) {
    const p = bearingPoint(rngRange(sceneryRng, 0, Math.PI * 2), rngRange(sceneryRng, keepOut + 3, 48));
    if (checkPlacement(world, TOWN_ID, 'watchtower', p) === 'ok') spawnResourceNode(world, 'stoneDeposit', p);
  }
  world.rng = simRng;

  // Towers with two slingers each.
  const towerSpots = towerPlaces(defense, wall);
  for (const p of towerSpots) {
    const at = nearestFree(world, 'watchtower', p);
    if (!at) continue;
    const tower = spawnBuilding(world, 'watchtower', TOWN_ID, at);
    cost += valueOf(BUILDING_DEFS.watchtower.cost);
    const crew = [0, 1].map((i) => spawnUnit(world, 'slinger', TOWN_ID, { x: at.x + i, z: at.z + 2 }));
    cost += crew.length * soldierValue('slinger');
    enqueueCommand(world, {
      type: 'garrison',
      playerId: TOWN_ID,
      unitIds: crew.map((u) => u.id),
      buildingId: tower.id,
    });
  }

  // The field army, on its posts.
  const army = ARMY.map((kind, i) =>
    spawnUnit(world, kind, TOWN_ID, { x: -4 + (i % 6) * 1.4, z: 3 + Math.floor(i / 6) * 1.3 }),
  );
  for (const u of army) cost += soldierValue(u.kind);
  postArmy(world, defense, army, hall, wall);

  // The attack: bands from bearings (random, or the town's worst-covered side).
  const total = Math.round(rngRange(attackRng, ATTACK_SIZE[0], ATTACK_SIZE[1]));
  const bearings = attackBearings(world, attack, attackRng);
  const per = Math.ceil(total / bearings.length);
  bearings.forEach((b, i) => {
    const units: UnitKind[] = [];
    for (let k = 0; k < per; k++) {
      const roll = rngRange(attackRng, 0, 1);
      units.push(roll < 0.55 ? 'clubman' : roll < 0.75 ? 'spearman' : roll < 0.9 ? 'slinger' : 'javelineer');
    }
    world.waves.push({
      at: secondsToTicks(SETTLE + i * attack.stagger + rngRange(attackRng, 0, 8)),
      owner: ATTACKER_ID,
      target: TOWN_ID,
      from: bearingPoint(b, 55),
      units,
      goal: { x: 0, z: 0 },
      spawned: null,
    });
  });
  const last = Math.max(...world.waves.map((w) => w.at));
  return {
    world,
    defense,
    attack,
    seed,
    endTick: last + secondsToTicks(AFTER_LAST),
    cost: Math.round(cost),
    wall,
    bearings,
  };
}

function soldierValue(kind: UnitKind): number {
  for (const def of Object.values(BUILDING_DEFS))
    for (const t of def.trains) if (t.unit === kind) return valueOf(t.cost);
  // Retrained from a militiaman (no price of its own here): a worker's worth plus gear.
  return 60;
}

/** A point `r` m out from the hall along bearing `b` (0 = +z). */
function bearingPoint(b: number, r: number): Vec2 {
  return { x: Math.round(Math.sin(b) * r), z: Math.round(Math.cos(b) * r) };
}

function nearestFree(world: World, kind: BuildingKind, p: Vec2): Vec2 | undefined {
  for (let d = 0; d <= 6; d++)
    for (let i = -d; i <= d; i++)
      for (const q of [
        { x: p.x + i, z: p.z + d },
        { x: p.x + d, z: p.z - i },
        { x: p.x - i, z: p.z - d },
        { x: p.x - d, z: p.z + i },
      ])
        if (checkPlacement(world, TOWN_ID, kind, q) === 'ok') return q;
  return undefined;
}

/** Where the doctrine wants its towers: the wall's corners, by the gates, or on a ring round the hall. */
function towerPlaces(d: DefenseDoctrine, wall: TownWall | null): Vec2[] {
  const n = d.towers.count;
  if (n === 0) return [];
  if (wall && d.towers.at === 'corners') {
    const corners: Vec2[] = [
      { x: wall.minX + 2.5, z: wall.minZ + 2.5 },
      { x: wall.maxX - 2.5, z: wall.maxZ - 2.5 },
      { x: wall.maxX - 2.5, z: wall.minZ + 2.5 },
      { x: wall.minX + 2.5, z: wall.maxZ - 2.5 },
    ];
    return corners.slice(0, n);
  }
  if (wall && d.towers.at === 'gates') {
    const out: Vec2[] = [];
    for (const g of wall.gates) {
      const inward = g.z > 0 ? -3 : 3;
      out.push({ x: g.x - 4, z: g.z + inward }, { x: g.x + 4, z: g.z + inward });
    }
    return out.slice(0, n);
  }
  return Array.from({ length: n }, (_, i) => bearingPoint(Math.PI / 4 + (i / n) * Math.PI * 2, 20));
}

/** Puts the field army on its posts by the doctrine. */
function postArmy(
  world: World,
  d: DefenseDoctrine,
  army: readonly Unit[],
  hall: Building,
  wall: TownWall | null,
): void {
  const post = (
    units: readonly Unit[],
    kind: 'guard' | 'patrol',
    points: Vec2[],
    radius = d.guardRadius,
  ): void => {
    if (units.length === 0) return;
    enqueueCommand(world, {
      type: 'setPost',
      playerId: TOWN_ID,
      unitIds: units.map((u) => u.id),
      post: kind,
      points,
      radius,
    });
  };
  const front = { x: hall.pos.x, z: hall.pos.z + 7 };
  const gates = wall?.gates ?? [bearingPoint(0, 18), bearingPoint(Math.PI, 18)];
  switch (d.army) {
    case 'reserve':
      post(army, 'guard', [front]);
      return;
    case 'gates': {
      const half = Math.ceil(army.length / gates.length);
      gates.forEach((g, i) => post(army.slice(i * half, (i + 1) * half), 'guard', [g]));
      return;
    }
    case 'patrol': {
      const ring = wall
        ? [
            { x: wall.minX + 2, z: wall.minZ + 2 },
            { x: wall.maxX - 2, z: wall.minZ + 2 },
            { x: wall.maxX - 2, z: wall.maxZ - 2 },
            { x: wall.minX + 2, z: wall.maxZ - 2 },
          ]
        : [
            bearingPoint(0, 20),
            bearingPoint(Math.PI / 2, 20),
            bearingPoint(Math.PI, 20),
            bearingPoint(-Math.PI / 2, 20),
          ];
      const half = Math.ceil(army.length / 2);
      post(army.slice(0, half), 'patrol', ring);
      post(army.slice(half), 'patrol', [...ring].reverse());
      return;
    }
    case 'split': {
      const half = Math.ceil(army.length / 2);
      post(army.slice(0, half), 'guard', [front]);
      const rest = army.slice(half);
      const per = Math.ceil(rest.length / gates.length);
      gates.forEach((g, i) => post(rest.slice(i * per, (i + 1) * per), 'guard', [g]));
      return;
    }
  }
}

/**
 * The bands' bearings: random (spread at least 70° apart), or aimed at the side the town covers
 * worst (fewest towers within reach, no trench) and its neighbours.
 */
function attackBearings(world: World, a: AttackDoctrine, attackRng: Rng): number[] {
  if (a.aim === 'weakest') {
    // The same judgement the enemy village's raids use (ai/doctrine.ts).
    const best = weakestBearing(world, TOWN_ID, { x: 0, z: 0 });
    return Array.from({ length: a.prongs }, (_, i) => best + (i - (a.prongs - 1) / 2) * 0.7);
  }
  const out: number[] = [];
  for (let tries = 0; out.length < a.prongs && tries < 200; tries++) {
    const b = rngRange(attackRng, 0, Math.PI * 2);
    if (out.every((o) => Math.abs(Math.atan2(Math.sin(b - o), Math.cos(b - o))) > 1.2)) out.push(b);
  }
  return out;
}

/** Plays a set-up trial to the end and scores it. */
export function runTrial(setup: TrialSetup): TrialResult {
  const { world } = setup;
  const before = townState(world);
  const firstAt = Math.min(...world.waves.map((w) => w.at));
  let endedAt = setup.endTick;
  while (world.tick < setup.endTick) {
    stepWorld(world);
    if (world.tick % 20 !== 0 || world.tick < firstAt + 20) continue;
    const allOut = world.waves.every((w) => w.spawned !== null);
    const attackersLeft = [...world.units.values()].some((u) => u.owner === ATTACKER_ID);
    const hall = [...world.buildings.values()].some((b) => b.owner === TOWN_ID && b.kind === 'townHall');
    if ((allOut && !attackersLeft) || !hall) {
      endedAt = world.tick;
      break;
    }
  }
  return score(setup, before, endedAt, firstAt);
}

interface TownState {
  hp: number;
  buildings: Set<EntityId>;
  soldiers: number;
  workers: number;
}

function townState(world: World): TownState {
  let hp = 0;
  const buildings = new Set<EntityId>();
  let soldiers = 0;
  let workers = 0;
  for (const b of world.buildings.values()) {
    if (b.owner !== TOWN_ID || b.line) continue;
    hp += Math.max(0, BUILDING_DEFS[b.kind].hp * (1 + (b.level - 1) * 0.25) - (b.damage ?? 0));
    buildings.add(b.id);
  }
  for (const u of world.units.values()) {
    if (u.owner !== TOWN_ID) continue;
    if (u.kind === 'worker') workers++;
    else if (UNIT_DEFS[u.kind].damage > 0) soldiers++;
  }
  return { hp, buildings, soldiers, workers };
}

function score(setup: TrialSetup, before: TownState, endedAt: number, firstAt: number): TrialResult {
  const { world } = setup;
  const after = townState(world);
  const hallStands = [...world.buildings.values()].some((b) => b.owner === TOWN_ID && b.kind === 'townHall');
  const attackers = world.waves.reduce((n, w) => n + w.units.length, 0);
  const left = [...world.units.values()].filter((u) => u.owner === ATTACKER_ID).length;
  const lost = [...before.buildings].filter((id) => !world.buildings.has(id)).length;
  const kept = before.hp > 0 ? after.hp / before.hp : 0;
  const soldiersKept = before.soldiers > 0 ? after.soldiers / before.soldiers : 0;
  const workersKept = before.workers > 0 ? after.workers / before.workers : 0;
  const s = (hallStands ? 40 : 0) + 35 * kept + 15 * soldiersKept + 10 * workersKept;
  return {
    defense: setup.defense.id,
    attack: setup.attack.id,
    seed: setup.seed,
    hallStands,
    buildingsKept: round3(kept),
    buildingsLost: lost,
    soldiersLost: before.soldiers - after.soldiers,
    workersLost: before.workers - after.workers,
    attackersKilled: attackers - left,
    attackers,
    seconds: Math.round((endedAt - firstAt) / 20),
    cost: setup.cost,
    score: round3(s),
    bearings: setup.bearings.map(round3),
  };
}

const round3 = (v: number): number => Math.round(v * 1000) / 1000;

/** Whether a unit is a town soldier still standing outside (for the replay view). */
export function inField(u: Unit): boolean {
  return !isInside(u);
}
