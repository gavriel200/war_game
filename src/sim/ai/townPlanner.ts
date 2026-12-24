/**
 * Where the scripted player puts things (user: the simulation had "weird
 * building placement like putting storage far from the city", "the
 * building that is supposed to help the forest grow is nowhere near
 * woods", and was "missing walls and trenches in strategic places",
 * "smart road placement", "strategic watch towers"). Pure helpers: they
 * read the World and return spots, lines and points; the bot turns them
 * into Commands.
 */
import { areaOf } from '../areas';
import { checkLinePlacement, checkPlacement } from '../buildingPlacement';
import { doorSpot } from '../buildings';
import { BUILDING_DEFS } from '../config';
import type { Vec2 } from '../core/vec2';
import { findPath } from '../nav/pathfinding';
import type { Building, BuildingKind, PlayerId, ResourceNode } from '../types';
import { findNearestNode, type World } from '../world';

/** Plain sqrt (bit-identical everywhere, unlike Math.hypot). */
const dist = (a: Vec2, b: Vec2): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));

/** A free spot for `kind` in square rings around `center`, from `from` m out to `to` m (nearest first). */
export function spotNear(
  world: World,
  me: PlayerId,
  kind: BuildingKind,
  center: Vec2,
  from = 0,
  to = 30,
  ok: (p: Vec2) => boolean = () => true,
): Vec2 | undefined {
  for (let d = Math.max(0, Math.round(from)); d <= to; d++) {
    const ring: Vec2[] = d === 0 ? [{ ...center }] : [];
    for (let i = -d; i <= d && d > 0; i += 2)
      ring.push(
        { x: center.x + i, z: center.z + d },
        { x: center.x + d, z: center.z + i },
        { x: center.x - d, z: center.z - i },
        { x: center.x - i, z: center.z - d },
      );
    for (const p of ring) if (ok(p) && checkPlacement(world, me, kind, p) === 'ok') return p;
  }
  return undefined;
}

/** The trees of the forest nearest to `from` (within `range` m), or []. */
export function nearestForest(world: World, from: Vec2, range = 70): ResourceNode[] {
  const tree = findNearestNode(world, 'wood', from, range, true);
  return tree ? areaOf(world, tree).filter((n) => n.kind === 'tree' && !n.felled) : [];
}

function centroid(nodes: readonly { pos: Vec2 }[]): Vec2 {
  let x = 0;
  let z = 0;
  for (const n of nodes) {
    x += n.pos.x;
    z += n.pos.z;
  }
  return { x: x / Math.max(1, nodes.length), z: z / Math.max(1, nodes.length) };
}

/**
 * A store for a grove: at the edge of the town nearest the grove, on the
 * way from the hall to it, never further than `maxFromHall` m from the hall
 * (the woodcutters walk the rest, the store stays part of the town).
 */
export function storeSpot(
  world: World,
  me: PlayerId,
  hall: Building,
  toward: Vec2,
  maxFromHall = 24,
  ok: (p: Vec2) => boolean = () => true,
): Vec2 | undefined {
  const d = dist(hall.pos, toward);
  const ux = (toward.x - hall.pos.x) / Math.max(0.01, d);
  const uz = (toward.z - hall.pos.z) / Math.max(0.01, d);
  // Walk out from the hall toward the grove; the furthest good spot within reach (but short of the trees).
  const reach = Math.min(maxFromHall, d - 4);
  for (let t = reach; t >= 8; t -= 2) {
    const p = { x: hall.pos.x + ux * t, z: hall.pos.z + uz * t };
    const spot = spotNear(world, me, 'storehouse', p, 0, 3, (q) => dist(q, hall.pos) <= maxFromHall && ok(q));
    if (spot) return spot;
  }
  // Nothing on the way: anywhere round the hall within reach, the side toward the grove first.
  return (
    spotNear(world, me, 'storehouse', hall.pos, 6, maxFromHall, (q) => ok(q) && dist(q, toward) <= d) ??
    spotNear(world, me, 'storehouse', hall.pos, 6, maxFromHall, ok)
  );
}

/**
 * A Forester's Lodge by the biggest forest within `range` m of the hall
 * (not simply the nearest grove: that one is the first to be cut bare),
 * as close to the trees' middle as it fits, so its working ring
 * (ForestryDef.radius) covers the forest. Undefined when no forest has room
 * next to it: the caller skips the lodge rather than putting it anywhere
 * (user: "the building that helps trees grow is not near trees").
 */
export function lodgeSpot(world: World, me: PlayerId, hall: Building, range = 60): Vec2 | undefined {
  const radius = BUILDING_DEFS.forester.forestry?.radius ?? 9;
  for (const trees of forestsNear(world, hall.pos, range)) {
    if (trees.length < 6) break;
    const c = centroid(trees);
    const spot = spotNear(world, me, 'forester', c, 2, radius, (p) => treesWithin(trees, p, radius) >= 4);
    if (spot) return spot;
  }
  return undefined;
}

/** The forests (standing trees, by area) with a tree within `range` m of `from`, biggest first. */
export function forestsNear(world: World, from: Vec2, range: number): ResourceNode[][] {
  const seen = new Set<number>();
  const forests: ResourceNode[][] = [];
  for (const n of world.nodes.values()) {
    if (n.kind !== 'tree' || n.felled || seen.has(n.id) || dist(n.pos, from) > range) continue;
    const area = areaOf(world, n).filter((t) => t.kind === 'tree' && !t.felled);
    for (const t of area) seen.add(t.id);
    forests.push(area);
  }
  return forests.sort((a, b) => b.length - a.length || (a[0]?.id ?? 0) - (b[0]?.id ?? 0));
}

function treesWithin(trees: readonly ResourceNode[], p: Vec2, r: number): number {
  let n = 0;
  for (const t of trees) if (dist(t.pos, p) <= r) n++;
  return n;
}

/**
 * A road from `a` to `b` along the way people actually walk (the path
 * finder's route), cut down to its corners: points where it turns more
 * than ~25°, at most `maxPoints`. Undefined if it can't be laid.
 */
export function roadLine(world: World, a: Vec2, b: Vec2, maxPoints = 8): Vec2[] | undefined {
  const path = findPath(world.nav, a, b, 'direct');
  if (!path.complete || path.waypoints.length === 0) return undefined;
  const pts = [a, ...path.waypoints];
  const corners: Vec2[] = [pts[0] as Vec2];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = corners[corners.length - 1] as Vec2;
    const p1 = pts[i] as Vec2;
    const p2 = pts[i + 1] as Vec2;
    // Turning more than ~25° (cosine of the turn under 0.9), by dot product: no trig in the sim.
    const ax = p1.x - p0.x;
    const az = p1.z - p0.z;
    const bx = p2.x - p1.x;
    const bz = p2.z - p1.z;
    const cos =
      (ax * bx + az * bz) / Math.max(1e-6, Math.sqrt(ax * ax + az * az) * Math.sqrt(bx * bx + bz * bz));
    if (cos < 0.9 && dist(p1, p0) > 2) corners.push(p1);
  }
  corners.push(pts[pts.length - 1] as Vec2);
  if (corners.length > maxPoints || corners.length < 2) return undefined;
  // The ends stand a step out from the doors, so the road's band doesn't touch the walls.
  const nudge = (from: Vec2, toward: Vec2): Vec2 => {
    const d = dist(from, toward);
    const t = Math.min(1.2, d * 0.4) / Math.max(0.01, d);
    return { x: from.x + (toward.x - from.x) * t, z: from.z + (toward.z - from.z) * t };
  };
  corners[0] = nudge(corners[0] as Vec2, corners[1] as Vec2);
  const last = corners.length - 1;
  corners[last] = nudge(corners[last] as Vec2, corners[last - 1] as Vec2);
  const width = BUILDING_DEFS.roadDirt.line?.width ?? 1.6;
  // The walked route hugs corners closer than a road's width allows; then try the two
  // L-shaped ways round, then straight.
  const tries: Vec2[][] = [corners, [a, { x: a.x, z: b.z }, b], [a, { x: b.x, z: a.z }, b], [a, b]];
  return tries.find((t) => checkLinePlacement(world, t, width, 'dirtRoad') === 'ok');
}

/**
 * Where a road to a building starts and ends: a couple of steps out from
 * the hall's door and the building's (doors face +z), clear of their walls.
 */
export function roadEnds(world: World, hall: Building, b: Building): [Vec2, Vec2] {
  const out = (p: Vec2): Vec2 => ({ x: p.x, z: p.z + 1.6 });
  return [out(doorSpot(world, hall)), out(doorSpot(world, b))];
}

/** Margin (m) between the town's buildings and its wall: room for the buildings to come. */
const GROW = 7;

/** The gap left in a wall for a gate: a hair under the gate's width, so the gate overlaps the wall ends. */
const GATE_GAP = 2.4;

/** Buildings that belong out by what they work (the forest, the pasture), not inside the wall. */
// The ranch keeps its horses inside the walls now (user: "why is the ranch for horses outside
// the walls…"); only the forester's lodge stands out by its woods.
export const OUTSIDERS: readonly BuildingKind[] = ['forester'];

/** A tower this close to an outlying building covers it (m). */
export const OUTPOST_COVER = 11;

/**
 * Buildings standing outside the wall (user: "everything may be outside
 * the walls but it doesn't make sense to have it unprotected"): finished
 * ones, not gates, towers or lines; each wants a watchtower beside it.
 */
export function outposts(wall: TownWall, mine: readonly Building[]): Building[] {
  return mine.filter(
    (b) =>
      b.complete &&
      !b.line &&
      b.kind !== 'gate' &&
      b.kind !== 'watchtower' &&
      b.kind !== 'townHall' &&
      !insideWall(wall, b.kind, b.pos, 0),
  );
}

/** Whether a watchtower (built or going up) stands within OUTPOST_COVER of `b`. */
export function covered(b: Building, mine: readonly Building[]): boolean {
  return mine.some((t) => t.kind === 'watchtower' && dist(t.pos, b.pos) <= OUTPOST_COVER);
}

/**
 * Where an outlying building's tower goes: beside it, on the side facing
 * the enemy (it sees a band coming and shoots over the building), the
 * nearest free spot to that.
 */
export function outpostTowerSpot(world: World, me: PlayerId, b: Building, threat: Vec2): Vec2 | undefined {
  const d = Math.max(0.01, dist(b.pos, threat));
  const ux = (threat.x - b.pos.x) / d;
  const uz = (threat.z - b.pos.z) / d;
  const r = BUILDING_DEFS[b.kind].radius + BUILDING_DEFS.watchtower.radius + 1.5;
  const ideal = { x: b.pos.x + ux * r, z: b.pos.z + uz * r };
  let best: Vec2 | undefined;
  let bestD = Infinity;
  for (let dz = -6; dz <= 6; dz++)
    for (let dx = -6; dx <= 6; dx++) {
      const p = { x: ideal.x + dx, z: ideal.z + dz };
      if (dist(p, b.pos) > OUTPOST_COVER - 1) continue;
      const e = dist(p, ideal);
      if (e < bestD && checkPlacement(world, me, 'watchtower', p) === 'ok') {
        best = p;
        bestD = e;
      }
    }
  return best;
}

/** A rectangle round the town: its corners, the gates' spots (north and south sides), its sides. */
export interface TownWall {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  sides: Vec2[][];
  gates: Vec2[];
}

/**
 * A wall round the town core: the player's buildings near the hall (not the
 * far stores by distant groves) plus a margin, the smallest margin whose
 * four sides can all be laid. Gates go in the middle of the north and south
 * sides (gates fit walls running east-west).
 */
export function townWall(world: World, me: PlayerId, hall: Building, reach = 26): TownWall | undefined {
  const core = [...world.buildings.values()].filter(
    (b) => b.owner === me && !b.line && !OUTSIDERS.includes(b.kind) && dist(b.pos, hall.pos) <= reach,
  );
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const b of core) {
    const r = BUILDING_DEFS[b.kind].radius;
    minX = Math.min(minX, b.pos.x - r);
    maxX = Math.max(maxX, b.pos.x + r);
    minZ = Math.min(minZ, b.pos.z - r);
    maxZ = Math.max(maxZ, b.pos.z + r);
  }
  const width = BUILDING_DEFS.fence.line?.width ?? 0.3;
  const gap = GATE_GAP / 2;
  // Each side's own margin (north, east, south, west): a side with something in the
  // way (trees, rocks) moves out on its own until every stretch can be laid.
  // Room to grow: later buildings must fit inside (user: buildings outside the walls make no sense).
  // Several starting margins: sides only ever move out, so a start that meets a blocked band
  // (trees, rocks, another building) can miss a fit a little closer in.
  for (const start of [GROW, GROW - 1, GROW - 2, GROW - 3, GROW + 3]) {
    const found = wallAt(world, start, { minX, maxX, minZ, maxZ }, width, gap);
    if (found) return found;
  }
  return undefined;
}

function wallAt(
  world: World,
  start: number,
  box: { minX: number; maxX: number; minZ: number; maxZ: number },
  width: number,
  gap: number,
): TownWall | undefined {
  const { minX, maxX, minZ, maxZ } = box;
  const m = [start, start, start, start];
  const MAX = start + 12;
  for (let tries = 0; tries < 60; tries++) {
    const x0 = Math.round(minX - (m[3] ?? start));
    const x1 = Math.round(maxX + (m[1] ?? start));
    const z0 = Math.round(minZ - (m[2] ?? start));
    const z1 = Math.round(maxZ + (m[0] ?? start));
    const gx = Math.round((x0 + x1) / 2);
    // North and south in two halves round a gate-wide gap (gates go in the gaps, so
    // nobody is ever walled in while the gates are built).
    const stretches: { side: number; points: Vec2[] }[] = [
      {
        side: 0,
        points: [
          { x: x0, z: z1 },
          { x: gx - gap, z: z1 },
        ],
      },
      {
        side: 0,
        points: [
          { x: gx + gap, z: z1 },
          { x: x1, z: z1 },
        ],
      },
      {
        side: 1,
        points: [
          { x: x1, z: z1 },
          { x: x1, z: z0 },
        ],
      },
      {
        side: 2,
        points: [
          { x: x1, z: z0 },
          { x: gx + gap, z: z0 },
        ],
      },
      {
        side: 2,
        points: [
          { x: gx - gap, z: z0 },
          { x: x0, z: z0 },
        ],
      },
      {
        side: 3,
        points: [
          { x: x0, z: z0 },
          { x: x0, z: z1 },
        ],
      },
    ];
    const bad = stretches.find((st) => checkLinePlacement(world, st.points, width, 'fence') !== 'ok');
    if (!bad)
      return {
        minX: x0,
        maxX: x1,
        minZ: z0,
        maxZ: z1,
        sides: stretches.map((st) => st.points),
        gates: [
          { x: gx, z: z1 },
          { x: gx, z: z0 },
        ],
      };
    const next = (m[bad.side] ?? start) + 1;
    if (next > MAX) return undefined;
    m[bad.side] = next;
  }
  return undefined;
}

/**
 * Trenches outside the wall on the sides facing the enemy (`threat`): 3 m
 * out, leaving a gap at each gate so the roads stay open.
 */
export function trenchLines(wall: TownWall, threat: Vec2): Vec2[][] {
  const out = 3;
  const lines: Vec2[][] = [];
  const cx = (wall.minX + wall.maxX) / 2;
  const cz = (wall.minZ + wall.maxZ) / 2;
  const x0 = wall.minX - out;
  const x1 = wall.maxX + out;
  const z0 = wall.minZ - out;
  const z1 = wall.maxZ + out;
  // East or west side, whole.
  const ex = threat.x >= cx ? x1 : x0;
  lines.push([
    { x: ex, z: z0 },
    { x: ex, z: z1 },
  ]);
  // North or south side, in two halves round the gate.
  const ez = threat.z >= cz ? z1 : z0;
  const gx = Math.round(cx);
  lines.push(
    [
      { x: x0, z: ez },
      { x: gx - 3, z: ez },
    ],
    [
      { x: gx + 3, z: ez },
      { x: x1, z: ez },
    ],
  );
  return lines;
}

/**
 * Watchtowers where they matter: beside the gates (the gate toward the
 * enemy first), just inside the wall, where a thrower's reach covers the
 * gate and the wall either side; then the corners toward the enemy. Never
 * within `spacing` m of a tower already standing (two used to go up 3 m
 * apart in one corner).
 */
export function towerSpots(
  world: World,
  me: PlayerId,
  wall: TownWall,
  threat: Vec2,
  existing: readonly Vec2[] = [],
  spacing = 8,
): Vec2[] {
  const inset = 2.4;
  const byThreat = (a: Vec2, b: Vec2): number => dist(a, threat) - dist(b, threat);
  const gates = [...wall.gates].sort(byThreat);
  const wanted: Vec2[] = [];
  for (const g of gates) {
    const inZ = g.z >= (wall.minZ + wall.maxZ) / 2 ? g.z - inset : g.z + inset;
    // Toward the threat's side of the gate first.
    const side = threat.x >= g.x ? 1 : -1;
    wanted.push({ x: g.x + side * 3.5, z: inZ }, { x: g.x - side * 3.5, z: inZ });
  }
  wanted.push(
    ...[
      { x: wall.minX + inset, z: wall.minZ + inset },
      { x: wall.maxX - inset, z: wall.minZ + inset },
      { x: wall.maxX - inset, z: wall.maxZ - inset },
      { x: wall.minX + inset, z: wall.maxZ - inset },
    ].sort(byThreat),
  );
  const out: Vec2[] = [];
  const taken = [...existing];
  for (const c of wanted) {
    const p = spotNear(world, me, 'watchtower', c, 0, 2, (q) => taken.every((t) => dist(t, q) >= spacing));
    if (p) {
      out.push(p);
      taken.push(p);
    }
  }
  return out;
}

/** Whether a building of `kind` at `p` stands wholly inside the wall, `margin` m clear of it. */
export function insideWall(wall: TownWall, kind: BuildingKind, p: Vec2, margin = 1.2): boolean {
  const r = BUILDING_DEFS[kind].radius + margin;
  return p.x - r >= wall.minX && p.x + r <= wall.maxX && p.z - r >= wall.minZ && p.z + r <= wall.maxZ;
}

/**
 * Where the melee reserve waits: inside the gate toward the enemy, a few
 * meters in toward the hall, so it meets a band at the gate or answers a
 * breach anywhere on that side (its guard radius covers the side).
 */
export function reserveSpot(wall: TownWall, hall: Building, threat: Vec2): Vec2 {
  const gate = [...wall.gates].sort((a, b) => dist(a, threat) - dist(b, threat))[0] ?? hall.pos;
  const d = dist(gate, hall.pos);
  const t = Math.min(5, d * 0.4) / Math.max(0.01, d);
  return { x: gate.x + (hall.pos.x - gate.x) * t, z: gate.z + (hall.pos.z - gate.z) * t };
}

/** A riders' round outside the wall (`out` m beyond it), starting at the corner toward the enemy. */
export function patrolRound(wall: TownWall, threat: Vec2, out = 6): Vec2[] {
  const pts: Vec2[] = [
    { x: wall.minX - out, z: wall.minZ - out },
    { x: wall.maxX + out, z: wall.minZ - out },
    { x: wall.maxX + out, z: wall.maxZ + out },
    { x: wall.minX - out, z: wall.maxZ + out },
  ];
  let first = 0;
  pts.forEach((p, i) => {
    if (dist(p, threat) < dist(pts[first] as Vec2, threat)) first = i;
  });
  return [...pts.slice(first), ...pts.slice(0, first)];
}
