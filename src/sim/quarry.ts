/**
 * Mountain Rocks and Quarries (user, 2026-12-27/28 answers). A Mountain Rock is a hill of stone
 * (5,000) on high ground, mined at half speed by up to 8 miners, and only once a Quarry stands by
 * it ("it requires the quarry to be built beforehand"). Its miners leave their stone in the
 * Quarry's yard, where it stays (no limit) until it is carried to town: by workers sent to the
 * Quarry at any time, or by the miners themselves once the rock is used up ("by default miners
 * will keep mining until the quarry is empty; when it is, they start taking it"). A used-up rock
 * leaves nothing to take.
 *
 * The yard's stone is a pile (a resource node with `yardOf`) that never rots and that nobody
 * takes by themselves unless sent there, so gathering, carrying and the drop-off at the stores
 * all work as for any pile.
 */
import { QUARRY, RESOURCE_NODE_DEFS } from './config';
import { rngInt, rngRange } from './core/rng';
import { distanceSq, type Vec2 } from './core/vec2';
import { turnPoint } from './footprint';
import { goodGround } from './placement';
import { terrainHeight, terrainSlope, type TerrainSpec } from './terrain';
import type { Building, PlayerId, ResourceNode } from './types';
import { checkPlacement } from './buildingPlacement';
import { createGatherTask } from './systems/gathering';
import { removeResourceNode, spawnBuilding, spawnResourceNode, type World } from './world';

export function isMountainRock(node: ResourceNode): boolean {
  return node.kind === 'mountainRock';
}

/** A Quarry yard's stone (taken only when sent there). */
export function isYard(node: ResourceNode): boolean {
  return node.yardOf !== undefined;
}

/** `owner`'s finished Quarry working `rock`, if any. */
export function quarryOf(world: World, owner: PlayerId, rock: ResourceNode): Building | undefined {
  for (const b of world.buildings.values())
    if (b.kind === 'quarry' && b.owner === owner && b.complete && b.rockId === rock.id) return b;
  return undefined;
}

/** Whether `owner`'s people may mine `node` now (a Mountain Rock needs their Quarry by it). */
export function minable(world: World, owner: PlayerId, node: ResourceNode): boolean {
  return !isMountainRock(node) || quarryOf(world, owner, node) !== undefined;
}

/**
 * The Mountain Rock a Quarry at `pos` would work: the nearest within QUARRY.reach of its edge that
 * no other Quarry (anyone's, sites too) works yet.
 */
export function rockFor(world: World, pos: Vec2): ResourceNode | undefined {
  let best: ResourceNode | undefined;
  let bestSq = Infinity;
  const taken = new Set<number>();
  for (const b of world.buildings.values())
    if (b.kind === 'quarry' && b.rockId !== undefined) taken.add(b.rockId);
  for (const node of world.nodes.values()) {
    if (!isMountainRock(node) || taken.has(node.id)) continue;
    const reach = RESOURCE_NODE_DEFS.mountainRock.radius + QUARRY.reach;
    const d = distanceSq(node.pos, pos);
    if (d > reach * reach || d >= bestSq) continue;
    best = node;
    bestSq = d;
  }
  return best;
}

/** Where a Quarry's yard stone lies. */
export function yardSpot(quarry: Building): Vec2 {
  const o = turnPoint(QUARRY.yardSpot.x, QUARRY.yardSpot.z, quarry.turn);
  return { x: quarry.pos.x + o.x, z: quarry.pos.z + o.z };
}

/** A Quarry's yard pile (undefined while the yard is empty). */
export function yardOf(world: World, quarry: Building): ResourceNode | undefined {
  for (const node of world.nodes.values()) if (node.yardOf === quarry.id) return node;
  return undefined;
}

/** How much stone a Quarry's yard holds. */
export function yardStone(world: World, quarry: Building): number {
  return yardOf(world, quarry)?.amount ?? 0;
}

/** Puts `amount` of stone into a Quarry's yard (starting its pile if empty). */
export function addToYard(world: World, quarry: Building, amount: number): void {
  if (amount <= 0) return;
  const pile = yardOf(world, quarry);
  if (pile) {
    pile.amount += amount;
    return;
  }
  const node = spawnResourceNode(world, 'stonePile', yardSpot(quarry), amount);
  node.yardOf = quarry.id;
}

/**
 * The yard of one of `owner`'s Quarries near `from` with stone in it (where miners go on to carry
 * once their rock is used up).
 */
export function yardNear(world: World, owner: PlayerId, from: Vec2, within = 16): ResourceNode | undefined {
  let best: ResourceNode | undefined;
  let bestSq = within * within;
  for (const node of world.nodes.values()) {
    if (node.yardOf === undefined || node.amount <= 0) continue;
    const q = world.buildings.get(node.yardOf);
    if (!q || q.owner !== owner) continue;
    const d = distanceSq(node.pos, from);
    if (d < bestSq) {
      best = node;
      bestSq = d;
    }
  }
  return best;
}

/**
 * Places 2–4 Mountain Rocks on the map's high ground (user: "2–4, on high ground"), away from the
 * start, from each other, from buildings and from other resources, where the ground is dry and
 * fairly level across their foot. Uses the world's seeded RNG.
 */
export function placeMountainRocks(world: World): void {
  const t = world.terrain;
  const half = t.playableHalfSize * 0.86;
  const r = RESOURCE_NODE_DEFS.mountainRock.radius;
  const candidates: { p: Vec2; h: number }[] = [];
  for (let i = 0; i < 260; i++) {
    const p = { x: rngRange(world.rng, -half, half), z: rngRange(world.rng, -half, half) };
    if (distanceSq(p, t.baseCenter) < QUARRY.minFromBase * QUARRY.minFromBase) continue;
    if (!goodGround(world, p) || terrainSlope(t, p.x, p.z) > 0.35) continue;
    const hs = [
      terrainHeight(t, p.x, p.z),
      terrainHeight(t, p.x + r, p.z),
      terrainHeight(t, p.x - r, p.z),
      terrainHeight(t, p.x, p.z + r),
      terrainHeight(t, p.x, p.z - r),
    ];
    if (Math.max(...hs) - Math.min(...hs) > QUARRY.maxRise) continue;
    candidates.push({ p, h: terrainHeight(t, p.x, p.z) });
  }
  // Highest first: rocks stand on the hills.
  candidates.sort((a, b) => b.h - a.h || a.p.x - b.p.x || a.p.z - b.p.z);
  // On a map with mountains, their feet come first (lab note, 2026-12-29: the big rocks
  // "integrated into the mountains, nice and clean"): each backs onto the slope, facing the plain.
  const feet = mountainFeet(world);
  const want = rngInt(world.rng, QUARRY.rocks[0], QUARRY.rocks[1] + 1);
  const placed: Vec2[] = [];
  // Spots that meet the rules for a rock first (in a mountain, tall enough, a yard in front,
  // facing in), then the rest so a map without such spots still gets its rocks.
  const all = [...feet.map((p) => ({ p })), ...candidates];
  const good = [...mountainSites(world).map((p) => ({ p })), ...all.filter(({ p }) => rockSite(t, p).ok)];
  for (const { p } of [...good, ...all]) {
    if (placed.length >= want) break;
    if (placed.some((q) => distanceSq(p, q) < QUARRY.spacing * QUARRY.spacing)) continue;
    if (!clearOf(world, p, r + 4)) continue;
    placed.push(p);
    spawnResourceNode(world, 'mountainRock', p);
  }
}

/**
 * Spots round each mountain that meet the rules for a rock (rockSite), mountain by mountain, round
 * from its north, at a few distances out from its middle (a fixed order, no trig: the turn table).
 */
function mountainSites(world: World): Vec2[] {
  const out: Vec2[] = [];
  for (const m of world.terrain.massifs)
    for (let a = 0; a < 32; a++) {
      const dir = turnPoint(0, 1, a * 8);
      for (const k of [0.9, 1.0, 1.1, 1.2, 1.3, 1.5]) {
        const p = { x: m.x + dir.x * m.radius * k, z: m.z + dir.z * m.radius * k };
        if (goodGround(world, p) && rockSite(world.terrain, p).ok) {
          out.push(p);
          break;
        }
      }
    }
  return out;
}

/**
 * Spots just out from the foot of each mountain, on the side facing the middle of the map, where
 * the slope starts: walking in from the plain, the first spot 1.5 m above it (a fixed order).
 */
function mountainFeet(world: World): Vec2[] {
  const t = world.terrain;
  const out: Vec2[] = [];
  for (const m of t.massifs) {
    const len = Math.sqrt(m.x * m.x + m.z * m.z) || 1;
    for (const turn of [0, 0.35, -0.35]) {
      // The direction toward the middle, turned a little either side (no trigonometry in the sim).
      const ix = -m.x / len;
      const iz = -m.z / len;
      const dx = ix - iz * turn;
      const dz = iz + ix * turn;
      const dl = Math.sqrt(dx * dx + dz * dz);
      const at = (d: number): Vec2 => ({ x: m.x + (dx / dl) * d, z: m.z + (dz / dl) * d });
      const far = at(m.radius * 2.4);
      const base = terrainHeight(t, far.x, far.z);
      for (let d = m.radius * 2.4; d > m.radius * 0.4; d -= 0.5) {
        const p = at(d);
        if (terrainHeight(t, p.x, p.z) - base > 1.5) {
          const spot = at(d + 1);
          if (Math.abs(spot.x) < t.playableHalfSize - 8 && Math.abs(spot.z) < t.playableHalfSize - 8)
            out.push(spot);
          break;
        }
      }
    }
  }
  return out;
}

/** Nothing (a building, a resource) within `clear` m of `p`. */
export function clearOf(world: World, p: Vec2, clear: number): boolean {
  for (const b of world.buildings.values()) {
    const d = clear + (b.line ? 0 : 6);
    if (distanceSq(b.pos, p) < d * d) return false;
  }
  for (const n of world.nodes.values()) {
    const d = clear + RESOURCE_NODE_DEFS[n.kind].radius;
    if (distanceSq(n.pos, p) < d * d) return false;
  }
  return true;
}

/** The downhill way from `p`: of 16 ways, the one whose ground 6 m out is lowest (a fixed order breaks ties). */
export function downhillFrom(terrain: TerrainSpec, p: Vec2): Vec2 {
  let best = { x: 0, z: 1 };
  let low = Infinity;
  for (let i = 0; i < 16; i++) {
    const dir = turnPoint(0, 1, i * 16);
    const h = terrainHeight(terrain, p.x + dir.x * 6, p.z + dir.z * 6);
    if (h < low - 1e-6) {
      low = h;
      best = dir;
    }
  }
  return best;
}

/**
 * Which way a Mountain Rock faces: downhill, out of the mountain toward the plain. Its cut face is
 * on that side.
 */
export function rockFront(world: World, rock: ResourceNode): Vec2 {
  return downhillFrom(world.terrain, rock.pos);
}

/** Why a spot is or isn't a place for a Mountain Rock (QUARRY.rockSite's rules), with its front. */
export interface RockSite {
  readonly ok: boolean;
  readonly front: Vec2;
  /** The first rule it fails ('' when ok). */
  readonly why: string;
  /** Measured: rise 8 m and 18 m behind, across its foot, across the yard (m). */
  readonly behind: number;
  readonly mountain: number;
  readonly slope: number;
  readonly yard: number;
}

/** Checks a spot against the rules for a Mountain Rock (in a mountain, tall enough, not flat or a cliff, a yard, facing in). */
export function rockSite(terrain: TerrainSpec, p: Vec2): RockSite {
  const R = QUARRY.rockSite;
  const f = downhillFrom(terrain, p);
  const h = (d: number, side = 0): number =>
    terrainHeight(terrain, p.x + f.x * d - f.z * side, p.z + f.z * d + f.x * side);
  const here = h(0);
  const behind = h(-8) - here;
  const mountain = h(-18) - here;
  const slope = h(-3) - h(3);
  const yardAt = QUARRY.yardDistance;
  const ys = [h(yardAt - 3, -3.8), h(yardAt - 3, 3.8), h(yardAt + 1, -3.8), h(yardAt + 1, 3.8), h(yardAt)];
  const yard = Math.max(...ys) - Math.min(...ys);
  const len = Math.sqrt(p.x * p.x + p.z * p.z) || 1;
  const facing = (f.x * -p.x + f.z * -p.z) / len;
  const why =
    behind < R.behindRise
      ? 'not in a mountain'
      : mountain < R.mountainRise
        ? 'mountain too small'
        : slope < R.slope[0]
          ? 'too flat'
          : slope > R.slope[1]
            ? 'too steep'
            : yard > R.yardRise
              ? 'no flat yard in front'
              : facing < R.facesIn
                ? 'faces away from the map'
                : '';
  return { ok: why === '', front: f, why, behind, mountain, slope, yard };
}

/**
 * Where a Quarry for `rock` stands: in front of its cut face, facing it, so yard and rock always
 * line up (placing a Quarry snaps here).
 */
export function quarrySpot(world: World, rock: ResourceNode): { pos: Vec2; turn: number } {
  const f = rockFront(world, rock);
  const d = QUARRY.yardDistance;
  return { pos: { x: rock.pos.x + f.x * d, z: rock.pos.z + f.z * d }, turn: turnToward(-f.x, -f.z) };
}

/** A finished Quarry at `rock`'s spot, its yard stocked and the miners sent, if it can stand there. */
function quarryAt(world: World, owner: PlayerId, rock: ResourceNode): Building | undefined {
  const { pos, turn } = quarrySpot(world, rock);
  if (checkPlacement(world, owner, 'quarry', pos, turn) !== 'ok') return undefined;
  const quarry = spawnBuilding(world, 'quarry', owner, pos, true, null, turn);
  quarry.rockId = rock.id;
  addToYard(world, quarry, 160);
  for (const u of world.units.values())
    if (u.owner === owner && u.kind === 'miner') u.task = createGatherTask(world, u, rock);
  return quarry;
}

/** The turn (0–255) that points a Quarry's back (local -z, its crane and shed) along (dx, dz). */
export function turnToward(dx: number, dz: number): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let t = 0; t < 256; t++) {
    const back = turnPoint(0, -1, t);
    const dot = back.x * dx + back.z * dz;
    if (dot > bestDot) {
      bestDot = dot;
      best = t;
    }
  }
  return best;
}

/**
 * A Mountain Rock near `owner`'s town with a finished Quarry in front of it (its back to the rock)
 * and `owner`'s miners sent to it, some stone already in the yard (the `quarry` jump-in scenario;
 * fixed search order, no randomness). Returns the Quarry, or undefined if no spot was found.
 */
export function setUpQuarry(world: World, owner: PlayerId): Building | undefined {
  const hall = [...world.buildings.values()].find((b) => b.owner === owner && b.kind === 'townHall');
  if (!hall) return undefined;
  // A big stone in a mountain (user, 2027-01-01: "just a big stone in a mountain and the quarry in
  // it"): the map's own rocks that stand where the rules put them first, nearest the town, then
  // new rocks at mountain spots, and only then (a map with no mountains) one on open ground.
  const rocks = [...world.nodes.values()]
    .filter((n) => isMountainRock(n) && rockSite(world.terrain, n.pos).ok)
    .sort((a, b) => distanceSq(a.pos, hall.pos) - distanceSq(b.pos, hall.pos));
  for (const rock of rocks) {
    const built = quarryAt(world, owner, rock);
    if (built) return built;
  }
  for (const p of mountainSites(world).sort((a, b) => distanceSq(a, hall.pos) - distanceSq(b, hall.pos))) {
    if (!clearOf(world, p, RESOURCE_NODE_DEFS.mountainRock.radius + 1)) continue;
    const rock = spawnResourceNode(world, 'mountainRock', p);
    const built = quarryAt(world, owner, rock);
    if (built) return built;
    removeResourceNode(world, rock);
  }
  const r = RESOURCE_NODE_DEFS.mountainRock.radius;
  for (let d = 28; d <= 70; d += 3)
    for (let a = 0; a < 24; a++) {
      const dir = turnPoint(0, 1, Math.round((a / 24) * 256));
      const rockAt = { x: hall.pos.x + dir.x * d, z: hall.pos.z + dir.z * d };
      if (!goodGround(world, rockAt) || !clearOf(world, rockAt, r + 1)) continue;
      const rock = spawnResourceNode(world, 'mountainRock', rockAt);
      const { pos: at, turn } = quarrySpot(world, rock);
      if (checkPlacement(world, owner, 'quarry', at, turn) !== 'ok') {
        removeResourceNode(world, rock);
        continue;
      }
      const quarry = spawnBuilding(world, 'quarry', owner, at, true, null, turn);
      quarry.rockId = rock.id;
      addToYard(world, quarry, 160);
      for (const u of world.units.values())
        if (u.owner === owner && u.kind === 'miner') u.task = createGatherTask(world, u, rock);
      return quarry;
    }
  return undefined;
}
