/**
 * Town life (user: "small normal houses start to be built with time around
 * the buildings… along paths too; they don't affect walking; they slowly
 * build and improve with time as the player improves its base"): ordinary
 * homes that grow up around every town. Purely cosmetic: nothing in the
 * World knows about them and units walk as before.
 *
 * Each town gets as many houses as its size earns (building levels and
 * roads), one more every few seconds of game time, rising from the ground;
 * they reach the tier of the town hall's level, one house at a time. Like the
 * trodden town ground, they spread outward from the hall (user: "grow from
 * around the town, like the dirt we walk"): each new house takes the free
 * spot nearest the core, preferring one beside other houses so lanes and
 * clusters form, never on a worn path. Spots ring the buildings, line the
 * roads and fan out from earlier houses. Shape (cottage, longhouse, winged),
 * size, turn and a slight tint vary per house. Placement comes from seeded
 * hashes, so it is the same every frame and every run of the same world.
 *
 * Drawn as one instanced mesh per tier and shape (catalog/cottages.ts): a
 * whole town of houses costs at most twelve draws.
 */
import {
  BoxGeometry,
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import { Kit, scaffold } from './catalog/levelKit';
import { chimneySmoke } from './models/smoke';
import { mergeParts, painted } from './models/geometryKit';
import {
  type Plot,
  planStreets,
  planWeb,
  type Street,
  STREET_WIDTH,
  streetDistSq,
  streetPlots,
} from './townStreets';
import { footprintOf } from '../sim/buildings';
import { GROUND_WEAR, ROAD_TIERS, TICK_SECONDS } from '../sim/config';
import { surfaceAt } from '../sim/ground';
import { hash2Unit } from '../sim/core/noise';
import { footprintBoundingRadius, footprintDistance } from '../sim/footprint';
import { cellIndex } from '../sim/nav/navGrid';
import { terrainHeight, terrainSlope, waterDepth } from '../sim/terrain';
import type { Building, EntityId } from '../sim/types';
import type { World } from '../sim/world';
import {
  COTTAGE_SHAPES,
  COTTAGE_TIERS,
  type CottageStyle,
  SPREAD_GROWTH,
  type TownGrowth,
} from './catalog/cottages';
import { PAINTED_FLAT } from './models/geometryKit';

const GROUND_DECAL = PAINTED_FLAT.clone();
GROUND_DECAL.polygonOffset = true;
GROUND_DECAL.polygonOffsetFactor = -2;
GROUND_DECAL.polygonOffsetUnits = -2;

/** A small villager (legs, tunic, arms, head, cap), standing on y = 0, facing +z. */
function villagerGeometry(): ReturnType<typeof mergeParts> {
  const b = (c: number, w: number, h: number, d: number, x: number, y: number, z: number) =>
    painted(new BoxGeometry(w, h, d), c, { at: [x, y, z], jitter: 0 });
  return mergeParts([
    b(0x3b3029, 0.1, 0.55, 0.12, -0.07, 0.28, 0),
    b(0x3b3029, 0.1, 0.55, 0.12, 0.07, 0.28, 0),
    b(0x8a6a48, 0.32, 0.5, 0.2, 0, 0.8, 0),
    b(0xd9cdb0, 0.08, 0.42, 0.1, -0.2, 0.82, 0),
    b(0xd9cdb0, 0.08, 0.42, 0.1, 0.2, 0.82, 0),
    b(0xd9a87e, 0.2, 0.22, 0.2, 0, 1.18, 0),
    b(0x6a4428, 0.22, 0.07, 0.22, 0, 1.31, 0),
  ]);
}

const MAX_HOUSES_PER_TOWN = 80;
/** Game seconds between new houses in a town, and between tier improvements. */
const BUILD_EVERY = 6;
const IMPROVE_EVERY = 9;
/**
 * Seconds a new house takes to build, inside its scaffolding (user: "make sure it takes time");
 * beside other houses it goes faster (a street being filled in).
 */
const RISE_SECONDS = 30;
const RISE_NEIGHBOURS = 18;
/** Seconds a house stands in scaffolding while it is improved to the next tier (user: "the small ones should also have animations of upgrading"). */
const UPGRADE_SECONDS = 14;
/** Size of a house at each tier relative to the style's own (the first homes smaller). */
const TIER_SIZE = [0.8, 0.9, 0.96, 1] as const;
/** Villagers walking between homes: one per this many houses, at most WALKERS. */
const HOUSES_PER_WALKER = 3;
const WALKERS = 18;
/** Chimneys that smoke at once (the better houses, first built first). */
const SMOKES = 10;
/** Clear ground around a house (m) from buildings, roads and other houses. */
const CLEAR_OF_BUILDINGS = 1.8;
const CLEAR_OF_NODES = 2.6;

interface House {
  /** Size and turn variation (from the spot), so rows of houses don't look stamped. */
  readonly size: number;
  readonly key: string;
  readonly owner: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Which of COTTAGE_SHAPES, and a brightness/warmth tint (so no two neighbours match). */
  readonly shape: number;
  readonly tint: number;
  tier: number;
  /** Game time (s) it was started. */
  readonly born: number;
  /** Seconds it takes to build. */
  readonly rise: number;
  /** Game time (s) its improvement to the next tier began (in scaffolding), if under way. */
  upgrading?: number;
}

interface TownState {
  lastBuild: number;
  lastImprove: number;
}

/** Where fog lets us show things (render/fogOfWar.ts). */
export interface SeenTest {
  wasSeen(x: number, z: number): boolean;
}

/** Lines that houses may grow along. */
const ROADS = new Set(['roadDirt', 'roadWood', 'roadStone']);
/** Lines that enclose a town: houses stay on the hall's side of them. */
const WALLS = new Set(['fence', 'palisade', 'wallWalk', 'stoneFootWall', 'stoneWall', 'trench']);

interface Segment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

/** The town's walls, fences and trenches as segments: finished ones and those being laid. */
function wallSegments(own: readonly Building[], world: World, owner: number): Segment[] {
  const out: Segment[] = [];
  for (const s of world.structures)
    if (s.owner === owner) out.push({ ax: s.from.x, az: s.from.z, bx: s.to.x, bz: s.to.z });
  for (const b of own) {
    if (!b.line || !WALLS.has(b.kind)) continue;
    const pts = b.line.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const c = pts[i + 1];
      if (a && c) out.push({ ax: a.x, az: a.z, bx: c.x, bz: c.z });
    }
  }
  return out;
}

/** Whether segment (x1,z1)-(x2,z2) crosses segment `s`. */
function segmentsCross(x1: number, z1: number, x2: number, z2: number, s: Segment): boolean {
  const d = (x2 - x1) * (s.bz - s.az) - (z2 - z1) * (s.bx - s.ax);
  if (d === 0) return false;
  const t = ((s.ax - x1) * (s.bz - s.az) - (s.az - z1) * (s.bx - s.ax)) / d;
  const u = ((s.ax - x1) * (z2 - z1) - (s.az - z1) * (x2 - x1)) / d;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}

function pointSegmentDistSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len = dx * dx + dz * dz;
  const t = len > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len)) : 0;
  const qx = ax + dx * t - px;
  const qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}

/** A candidate spot for the next house. */
type Spot = Omit<House, 'owner' | 'tier' | 'born' | 'rise' | 'upgrading'>;

const tmpM = new Matrix4();
const tmpC = new Color();
const tmpQ = new Quaternion();
const tmpP = new Vector3();
const tmpS = new Vector3();
const UP = new Vector3(0, 1, 0);

export class TownLife {
  readonly root = new Group();
  private readonly meshes: InstancedMesh[] = [];
  private readonly houses: House[] = [];
  /** How many shapes each stage comes in (the style's). */
  private readonly shapes: number;
  /**
   * Called where dust should roll up (a house going up, improved or cleared, a street a road
   * replaced); the game shows it as a dust cloud where the player can see.
   */
  onDust: ((x: number, z: number, r: number) => void) | null = null;
  private readonly towns = new Map<number, TownState>();
  private buildingSig = '';
  private lastCheck = -Infinity;

  /** The style's background size (smaller than real buildings). */
  private readonly scale: number;
  private readonly growth: TownGrowth;
  /** How many stages a house goes through. */
  private readonly tiers: number;
  /** Street towns: each town's planned streets and the plots along them (re-planned as it grows). */
  private readonly plans = new Map<
    number,
    {
      sig: string;
      streets: Street[];
      plots: Plot[];
      hallLevel: number;
      reach: number;
      center: { x: number; z: number };
    }
  >();
  /** Street surfaces (instanced strips) and the kerbs of cobbled streets. */
  private readonly streetStrips: InstancedMesh;
  private readonly kerbs: InstancedMesh;

  /** Scaffolding round houses being built; trodden dirt round houses; paths between them. */
  private readonly scaffolds: InstancedMesh;
  private readonly dirt: InstancedMesh;
  private readonly paths: InstancedMesh;
  private readonly walkers: InstancedMesh;
  private readonly smokes: Group[] = [];
  /** Walks between homes: from house a to house b (indices into the path list). */
  private links: { ax: number; az: number; bx: number; bz: number; owner: number }[] = [];

  constructor(style: CottageStyle) {
    this.scale = style.scale ?? 1;
    this.growth = style.growth ?? SPREAD_GROWTH;
    this.tiers = style.tiers ?? COTTAGE_TIERS;
    this.shapes = style.shapes ?? COTTAGE_SHAPES;
    const white = painted(new BoxGeometry(1, 0.012, 1), 0xffffff, { jitter: 0.05 });
    this.streetStrips = new InstancedMesh(white, GROUND_DECAL, 600);
    this.streetStrips.receiveShadow = true;
    const kerb = painted(new BoxGeometry(1, 0.06, 0.12), 0xb8b2a6, { jitter: 0.08 });
    this.kerbs = new InstancedMesh(kerb, PAINTED_FLAT, 1200);
    this.kerbs.receiveShadow = true;
    this.root.name = 'town-houses';
    const frame = (
      scaffold(new Kit(), -1.25, 1.25, -1.05, 1.05, 2.1).mesh() as unknown as {
        geometry: ReturnType<typeof mergeParts>;
      }
    ).geometry;
    this.scaffolds = new InstancedMesh(frame, PAINTED_FLAT, 40);
    this.scaffolds.castShadow = true;
    const disc = painted(new CircleGeometry(1, 9).rotateX(-Math.PI / 2), 0x9c7c55, { jitter: 0.08 });
    this.dirt = new InstancedMesh(disc, GROUND_DECAL, MAX_HOUSES_PER_TOWN * 3);
    this.dirt.receiveShadow = true;
    const strip = painted(new BoxGeometry(1, 0.01, 1), 0xa88a60, { jitter: 0.06 });
    this.paths = new InstancedMesh(strip, GROUND_DECAL, MAX_HOUSES_PER_TOWN * 3);
    this.paths.receiveShadow = true;
    this.walkers = new InstancedMesh(villagerGeometry(), PAINTED_FLAT, WALKERS * 2);
    this.walkers.castShadow = true;
    for (const m of [this.scaffolds, this.dirt, this.paths, this.walkers, this.streetStrips, this.kerbs]) {
      m.count = 0;
      m.frustumCulled = false;
      this.root.add(m);
    }
    for (let i = 0; i < SMOKES; i++) {
      const smoke = chimneySmoke(0, 0, 0, 0xc8c4bc, 0.8, i * 3.1);
      smoke.visible = false;
      this.smokes.push(smoke);
      this.root.add(smoke);
    }
    for (let t = 1; t <= this.tiers; t++)
      for (let sh = 0; sh < this.shapes; sh++) {
        const mesh = new InstancedMesh(style.build(t, sh), PAINTED_FLAT, MAX_HOUSES_PER_TOWN * 2);
        mesh.count = 0;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = `houses-${t}-${sh}`;
        this.meshes.push(mesh);
        this.root.add(mesh);
      }
  }

  /** Grows the towns (about once a game second) and redraws the houses. */
  update(world: World, fog: SeenTest | null): void {
    const now = world.tick * TICK_SECONDS;
    this.walk(world, fog, performance.now() / 1000);
    if (now - this.lastCheck < 1 && now >= this.lastCheck) return;
    this.lastCheck = now;
    const sig = this.signature(world);
    if (sig !== this.buildingSig) {
      // Buildings came or went: drop houses now standing where they no longer may.
      this.buildingSig = sig;
      for (let i = this.houses.length - 1; i >= 0; i--) {
        const h = this.houses[i];
        if (h && !this.spotFree(world, h.x, h.z, h)) {
          this.houses.splice(i, 1);
          this.onDust?.(h.x, h.z, 1.2 * this.scale);
        }
      }
    }
    for (const player of world.players) this.growTown(world, player.id, now);
    this.draw(world, fog, now);
  }

  private growTown(world: World, owner: number, now: number): void {
    const own: Building[] = [];
    let hallLevel = 0;
    let size = 0;
    const lines: Building[] = [];
    for (const b of world.buildings.values()) {
      if (b.owner !== owner) continue;
      // Walls count as soon as they're laid out (houses stay inside even while they're built).
      if (b.line) lines.push(b);
      if (!b.complete) continue;
      own.push(b);
      if (b.line) size += ROADS.has(b.kind) ? 0.25 : 0;
      else size += b.level;
      if (b.kind === 'townHall') hallLevel = Math.max(hallLevel, b.level);
    }
    if (hallLevel === 0) return;
    const hall = own.find((b) => b.kind === 'townHall');
    this.walls = hall ? wallSegments(lines, world, owner) : [];
    this.hallPos = hall ? hall.pos : null;
    this.localNodes = this.nodesNear(world, own);
    const target = Math.min(MAX_HOUSES_PER_TOWN, Math.floor(size * this.growth.perPoint));
    // The hall's level caps the houses: four-stage styles a stage behind it, longer styles spread
    // over the hall's five levels (six stages: hall I → 1, II → 2, III → 4, IV → 5, V → 6).
    const maxTier =
      this.tiers > COTTAGE_TIERS
        ? Math.max(1, Math.min(this.tiers, Math.round((this.tiers * hallLevel) / 5)))
        : Math.min(COTTAGE_TIERS, Math.max(1, hallLevel - 1));
    if (this.growth.streets) this.planTown(world, owner, target, hallLevel);
    let town = this.towns.get(owner);
    if (!town) {
      // First sight of a town (a loaded or jumped-in game): its earned houses stand already.
      town = { lastBuild: now, lastImprove: now };
      this.towns.set(owner, town);
      for (let i = this.houses.filter((h) => h.owner === owner).length; i < target; i++) {
        const spot = this.nextSpot(world, own, owner);
        if (!spot) break;
        // A town grown over time: some houses a step behind the best.
        const behind = hash2Unit(this.houses.length, 23, world.seed) < 0.35 ? 1 : 0;
        this.houses.push({
          ...spot,
          owner,
          tier: Math.max(1, maxTier - behind),
          born: now - RISE_SECONDS,
          rise: RISE_SECONDS,
        });
      }
      return;
    }
    const mine = this.houses.filter((h) => h.owner === owner);
    if (mine.length < target && now - town.lastBuild >= (this.growth.buildEvery ?? BUILD_EVERY)) {
      const spot = this.nextSpot(world, own, owner);
      if (spot) {
        // Beside other houses a new one goes up faster (the street already has its builders).
        const near = mine.filter((h) => (h.x - spot.x) ** 2 + (h.z - spot.z) ** 2 < 7.5 * 7.5).length;
        this.houses.push({
          ...spot,
          owner,
          tier: 1,
          born: now,
          rise: near >= 2 ? RISE_NEIGHBOURS : RISE_SECONDS,
        });
        this.onDust?.(spot.x, spot.z, 0.9 * this.scale);
        town.lastBuild = now;
      }
    }
    // Improvements under way finish: the scaffolding comes down on the better house.
    for (const h of mine)
      if (h.upgrading !== undefined && now - h.upgrading >= UPGRADE_SECONDS) {
        h.tier++;
        delete h.upgrading;
        this.onDust?.(h.x, h.z, 0.9 * this.scale);
      }
    // Start improving one more house toward the hall's level (the oldest first).
    if (now - town.lastImprove >= (this.growth.improveEvery ?? IMPROVE_EVERY)) {
      const behind = mine.find((h) => h.tier < maxTier && now - h.born > h.rise && h.upgrading === undefined);
      if (behind) {
        behind.upgrading = now;
        town.lastImprove = now;
      }
    }
  }

  /**
   * The best free spot for the next house: nearest the hall (the town grows
   * outward like its trodden ground), better beside other houses (lanes and
   * clusters), with a seeded jitter so it isn't a perfect ring.
   */
  private nextSpot(world: World, own: readonly Building[], owner: number): Spot | null {
    if (this.growth.streets) return this.nextStreetSpot(world, owner);
    let best: Spot | null = null;
    let bestScore = Infinity;
    const hall = this.hallPos;
    const consider = (spot: Spot, bias: number): void => {
      // Some spots stay empty for good (gardens, yards): packed streets with gaps.
      if (this.growth.gaps && hash2Unit(spot.x * 3.1, spot.z * 5.3, world.seed + 77) < this.growth.gaps)
        return;
      if (!this.tryKey(world, spot.key, spot.x, spot.z)) return;
      const dx = hall ? spot.x - hall.x : 0;
      const dz = hall ? spot.z - hall.z : 0;
      let near = 0;
      for (const h of this.houses)
        if (h.owner === owner && (h.x - spot.x) ** 2 + (h.z - spot.z) ** 2 < 7.5 * 7.5) near++;
      const score =
        Math.sqrt(dx * dx + dz * dz) +
        bias -
        Math.min(2, near) * this.growth.neighbourPull +
        hash2Unit(spot.x * 7, spot.z * 13, world.seed) * 7;
      if (score < bestScore) {
        bestScore = score;
        best = spot;
      }
    };
    const seed = world.seed;
    for (const b of own) {
      if (b.line && !ROADS.has(b.kind)) continue;
      if (b.line) {
        const pts = b.line.points;
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i];
          const c = pts[i + 1];
          if (!a || !c) continue;
          const dx = c.x - a.x;
          const dz = c.z - a.z;
          const len = Math.hypot(dx, dz);
          if (len < 1) continue;
          const nx = -dz / len;
          const nz = dx / len;
          for (let s = 2; s < len; s += this.growth.roadStep) {
            for (const side of [1, -1]) {
              const off = this.growth.roadOffset + hash2Unit(b.id * 5 + i, s * side, seed) * 0.6;
              const x = a.x + (dx * s) / len + nx * side * off;
              const z = a.z + (dz * s) / len + nz * side * off;
              // Door toward the road (a street front).
              const yaw = Math.atan2(-nx * side, -nz * side) + (hash2Unit(i, s, seed) - 0.5) * 0.2;
              const key = `${b.id}:${i}:${s}:${side}`;
              consider(this.spotAt(key, x, z, yaw, b.id, Math.round(i * 31 + s)), -this.growth.roadPull);
            }
          }
        }
        continue;
      }
      const r = footprintBoundingRadius(footprintOf(b));
      // Three rings: close by, a lane away, and the next street out; closer and fuller the
      // tighter the town packs.
      const tight = this.growth.spacing / 4;
      const per = [8, 6, 6].map((n, ring) => Math.round((n + ring * 2 * (1 - tight)) / tight));
      const firsts = [0, per[0] ?? 8, (per[0] ?? 8) + (per[1] ?? 6)];
      const total = (firsts[2] ?? 14) + (per[2] ?? 6);
      for (let k = 0; k < total; k++) {
        const ring = k < (firsts[1] ?? 8) ? 0 : k < (firsts[2] ?? 14) ? 1 : 2;
        const first = firsts[ring] ?? 0;
        const n = per[ring] ?? 8;
        const angle = ((k - first + ring * 0.5) / n) * Math.PI * 2 + hash2Unit(b.id, k, seed) * 0.5;
        const dist = r + ([3.2, 7.5, 12][ring] ?? 3.2) * tight + hash2Unit(b.id, k + 11, seed) * 2.5 * tight;
        const x = b.pos.x + Math.sin(angle) * dist;
        const z = b.pos.z + Math.cos(angle) * dist;
        // Door toward the building it grew around.
        const yaw = angle + Math.PI + (hash2Unit(b.id, k + 29, seed) - 0.5) * 0.5;
        consider(this.spotAt(`${b.id}:${k}`, x, z, yaw, b.id, k), 0);
      }
    }
    // Between neighbouring buildings (user: "houses between and around the town in general"):
    // the gap halfway, a little to either side.
    const solid = own.filter((b) => !b.line);
    for (let i = 0; i < solid.length; i++)
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i];
        const b = solid[j];
        if (!a || !b) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 9 * 9 || d2 > 20 * 20) continue;
        const len = Math.sqrt(d2);
        for (const side of [-1, 1]) {
          const x = (a.pos.x + b.pos.x) / 2 + (-dz / len) * side * 2.4;
          const z = (a.pos.z + b.pos.z) / 2 + (dx / len) * side * 2.4;
          const yaw = Math.atan2(dx, dz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
          consider(this.spotAt(`${a.id}~${b.id}:${side}`, x, z, yaw, a.id * 31 + b.id, side + 5), -1.5);
        }
      }
    // Fan out from earlier houses: the town's edge grows a house at a time.
    for (const h of this.houses) {
      if (h.owner !== owner) continue;
      // Terraces (user: "more like a city, next to each other"): wall to wall either side of a
      // house, facing the same way, so streets of houses form.
      // Only towns that pack close build terraces (a spread hamlet keeps a lane between houses).
      const d = this.growth.spacing + 0.1;
      for (const side of d < 3.5 ? [1, -1] : []) {
        const x = h.x + Math.cos(h.yaw) * d * side;
        const z = h.z - Math.sin(h.yaw) * d * side;
        consider(
          this.spotAt(`${h.key}|${side}`, x, z, h.yaw, Math.round(h.x * 17 + h.z * 3), side + 9),
          -this.growth.neighbourPull * 0.6,
        );
      }
      for (let k = 0; k < 5; k++) {
        const angle = h.yaw + (k - 2) * 1.05 + Math.PI * 0.5 + hash2Unit(h.x, k, seed) * 0.4;
        const dist = this.growth.spacing + 0.5 + hash2Unit(h.z, k + 3, seed) * 1.4;
        const x = h.x + Math.sin(angle) * dist;
        const z = h.z + Math.cos(angle) * dist;
        // Mostly facing the same way as the neighbour (a lane), sometimes turned.
        const yaw =
          h.yaw + (hash2Unit(x, z, seed) < 0.75 ? 0 : Math.PI / 2) + (hash2Unit(z, x, seed) - 0.5) * 0.3;
        consider(this.spotAt(`${h.key}>${k}`, x, z, yaw, Math.round(h.x * 13 + h.z), k), 1);
      }
    }
    return best;
  }

  /** A house's size at `tier` relative to the style's own (the first homes small). */
  private tierSize(tier: number): number {
    if (this.tiers === COTTAGE_TIERS) return TIER_SIZE[tier - 1] ?? 1;
    return 0.84 + (0.16 * (tier - 1)) / Math.max(1, this.tiers - 1);
  }

  /**
   * Plans (or re-plans) a street town's streets: out to a reach that grows with what the town
   * has earned, round its buildings, inside its walls. Kept until the buildings, the walls or
   * the reach change.
   */
  private planTown(world: World, owner: number, target: number, hallLevel: number): void {
    const hall = this.hallPos;
    if (!hall) return;
    // The whole street plan is laid once (out to the furthest a town gets), so streets never
    // move under houses already built; plots open outward as the town earns more (`reach`).
    const reach = Math.min(46, 10 + Math.sqrt(target) * 3.4);
    const sig = `${this.buildingSig}|${hall.x},${hall.z}`;
    const old = this.plans.get(owner);
    if (old && old.sig === sig) {
      old.hallLevel = hallLevel;
      old.reach = reach;
      return;
    }
    const t = world.terrain;
    const solid = [...world.buildings.values()].filter((b) => !b.line);
    const blocked = (x: number, z: number): boolean => {
      if (Math.abs(x) > t.playableHalfSize - 4 || Math.abs(z) > t.playableHalfSize - 4) return true;
      if (terrainSlope(t, x, z) > 0.35 || waterDepth(t, x, z) > 0) return true;
      // Never along a built road (user: "it can come out of roads but not on it"): a street stops
      // at the road, or bends round it.
      if (onRoad(world, x, z, 0.9)) return true;
      const p = { x, z };
      for (const b of solid) if (footprintDistance(footprintOf(b), b.pos, p) < 1.1) return true;
      if (this.walls.some((w) => pointSegmentDistSq(x, z, w.ax, w.az, w.bx, w.bz) < 1.6 * 1.6)) return true;
      if (this.walls.some((w) => segmentsCross(hall.x, hall.z, x, z, w))) return true;
      return false;
    };
    const seed = world.seed + owner * 101;
    const streets = this.growth.web
      ? planWeb(hall, seed, 46, blocked, this.growth.ring)
      : planStreets(hall, seed, 46, blocked);
    const plots = streetPlots(
      streets,
      hall,
      this.growth.spacing + 0.05,
      this.growth.roadOffset,
      this.growth.streetScale ?? 1,
    );
    // A road laid over a street replaces it (user: "roads will over write it… add some particle
    // effects like clouds of dust"): dust rolls up along the stretches that are gone.
    if (old && this.onDust) {
      let clouds = 0;
      for (const st of old.streets)
        for (const p of st.points) {
          if (clouds >= 14) break;
          if (Math.hypot(p.x - hall.x, p.z - hall.z) > old.reach) continue;
          if (streetDistSq(streets, p.x, p.z) < 1.2) continue;
          if (!onRoad(world, p.x, p.z, 1.2)) continue;
          this.onDust(p.x, p.z, 0.8);
          clouds++;
        }
    }
    this.plans.set(owner, { sig, streets, plots, hallLevel, reach, center: { x: hall.x, z: hall.z } });
  }

  /** The next house in a street town: the free plot nearest the centre along the streets. */
  private nextStreetSpot(world: World, owner: number): Spot | null {
    const plan = this.plans.get(owner);
    if (!plan) return null;
    let best: Spot | null = null;
    let bestScore = Infinity;
    for (const p of plan.plots) {
      if (Math.hypot(p.x - plan.center.x, p.z - plan.center.z) > plan.reach) continue;
      if (this.growth.gaps && hash2Unit(p.x * 3.1, p.z * 5.3, world.seed + 77) < this.growth.gaps) continue;
      // Centre first, the main roads a little ahead of side streets, a little randomness, and
      // beside houses already standing (a street fills up wall to wall before the next starts).
      let near = 0;
      for (const h of this.houses)
        if (h.owner === owner && (h.x - p.x) ** 2 + (h.z - p.z) ** 2 < 3.2 * 3.2) near++;
      const score =
        p.along +
        p.rank * 2.5 +
        hash2Unit(p.x * 7, p.z * 13, world.seed) * 3 -
        Math.min(2, near) * this.growth.neighbourPull;
      if (score >= bestScore) continue;
      if (streetDistSq(plan.streets, p.x, p.z) < 1.0) continue;
      if (!this.tryKey(world, p.key, p.x, p.z)) continue;
      bestScore = score;
      const id = Math.round(p.x * 13 + p.z * 7);
      best = this.spotAt(p.key, p.x, p.z, p.yaw + (hash2Unit(p.x, p.z, world.seed) - 0.5) * 0.12, id, p.rank);
    }
    return best;
  }

  private spotAt(key: string, x: number, z: number, yaw: number, id: number, k: number): Spot {
    return {
      key,
      x,
      z,
      yaw,
      size: this.sizeOf(id, k),
      shape: Math.floor(hash2Unit(id, k + 53, 11) * this.shapes) % this.shapes,
      tint: hash2Unit(id, k + 67, 5),
    };
  }

  /** Resources near the town (spot checks only look at these). */
  private nodesNear(world: World, own: readonly Building[]): { x: number; z: number }[] {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const b of own) {
      minX = Math.min(minX, b.pos.x);
      maxX = Math.max(maxX, b.pos.x);
      minZ = Math.min(minZ, b.pos.z);
      maxZ = Math.max(maxZ, b.pos.z);
    }
    const pad = 30;
    const out: { x: number; z: number }[] = [];
    for (const n of world.nodes.values())
      if (n.pos.x > minX - pad && n.pos.x < maxX + pad && n.pos.z > minZ - pad && n.pos.z < maxZ + pad)
        out.push(n.pos);
    return out;
  }

  private sizeOf(id: number, k: number): number {
    return 0.8 + hash2Unit(id, k + 41, 7) * 0.24;
  }

  /** The town being grown: its walls and hall, so new houses stay inside the walls. */
  private walls: readonly Segment[] = [];
  private hallPos: { x: number; z: number } | null = null;
  private localNodes: readonly { x: number; z: number }[] | null = null;

  private tryKey(world: World, key: string, x: number, z: number): boolean {
    if (this.houses.some((h) => h.key === key)) return false;
    // Inside the walls: the way from the hall to the spot crosses none of the town's walls.
    const hall = this.hallPos;
    if (hall && this.walls.some((w) => segmentsCross(hall.x, hall.z, x, z, w))) return false;
    if (!this.enclosed(x, z)) return false;
    return this.spotFree(world, x, z, null);
  }

  /**
   * Whether walls surround (x, z): rays in eight directions nearly all meet a
   * wall. The hall test alone lets a road through a gate lead houses outside.
   */
  private enclosed(x: number, z: number): boolean {
    if (this.walls.length === 0) return true;
    let open = 0;
    for (let k = 0; k < 8; k++) {
      const ex = x + Math.sin((k / 8) * Math.PI * 2) * 400;
      const ez = z + Math.cos((k / 8) * Math.PI * 2) * 400;
      if (!this.walls.some((w) => segmentsCross(x, z, ex, ez, w)) && ++open > 1) return false;
    }
    return true;
  }

  /** Dry, gentle ground clear of buildings, roads, resources and other houses. */
  private spotFree(world: World, x: number, z: number, self: House | null): boolean {
    const t = world.terrain;
    if (Math.abs(x) > t.playableHalfSize - 4 || Math.abs(z) > t.playableHalfSize - 4) return false;
    if (terrainSlope(t, x, z) > 0.3 || waterDepth(t, x, z) > 0) return false;
    for (const h of this.houses) {
      if (h === self) continue;
      const dx = h.x - x;
      const dz = h.z - z;
      if (dx * dx + dz * dz < this.growth.spacing * this.growth.spacing) return false;
    }
    // Never on a busy path (packed earth, half the most wear there is): the trodden lanes stay
    // open. Lighter wear covers a whole lived-in town, and houses belong on it.
    const cell = cellIndex(world.nav, x, z);
    if (cell >= 0 && (world.ground.wear[cell] ?? 0) >= GROUND_WEAR.max / 2) return false;
    if (onRoad(world, x, z, 0.6 * this.scale + 0.3)) return false;
    const p = { x, z };
    for (const b of world.buildings.values())
      if (footprintDistance(footprintOf(b), b.pos, p) < CLEAR_OF_BUILDINGS) return false;
    for (const s of world.structures)
      if (
        pointSegmentDistSq(x, z, s.from.x, s.from.z, s.to.x, s.to.z) <
        CLEAR_OF_BUILDINGS * CLEAR_OF_BUILDINGS
      )
        return false;
    for (const n of this.localNodes ?? [...world.nodes.values()].map((v) => v.pos)) {
      const dx = n.x - x;
      const dz = n.z - z;
      if (dx * dx + dz * dz < CLEAR_OF_NODES * CLEAR_OF_NODES) return false;
    }
    return true;
  }

  private draw(world: World, fog: SeenTest | null, now: number): void {
    const counts = this.meshes.map(() => 0);
    for (const h of this.houses) {
      if (fog && !fog.wasSeen(h.x, h.z)) continue;
      const slot = (h.tier - 1) * this.shapes + h.shape;
      const mesh = this.meshes[slot];
      if (!mesh) continue;
      const rise = Math.min(1, Math.max(0.08, (now - h.born) / h.rise));
      tmpP.set(h.x, terrainHeight(world.terrain, h.x, h.z) - 0.05, h.z);
      tmpQ.setFromAxisAngle(UP, h.yaw);
      // Each tier a little bigger than the last (the first homes small).
      const size = h.size * this.scale * this.tierSize(h.tier);
      tmpS.set(size, rise * size, size);
      const i = counts[slot] ?? 0;
      if (i >= mesh.instanceMatrix.count) continue;
      mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
      // A slight per-house tint, warm to cool, light to dark (whole house: walls and roof).
      const v = 0.9 + h.tint * 0.16;
      mesh.setColorAt(
        i,
        tmpC.setRGB(v * (1.0 + (h.tint - 0.5) * 0.06), v, v * (1.0 - (h.tint - 0.5) * 0.08)),
      );
      counts[slot] = i + 1;
    }
    this.drawGround(world, fog, now);
    this.meshes.forEach((m, i) => {
      m.count = counts[i] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    });
  }

  /** Scaffolding round houses still building, dirt round every house, paths to the nearest neighbour; smoke. */
  private drawGround(world: World, fog: SeenTest | null, now: number): void {
    let nScaffold = 0;
    let nDirt = 0;
    let nPath = 0;
    let nSmoke = 0;
    this.links = [];
    const seen = this.houses.filter((h) => !fog || fog.wasSeen(h.x, h.z));
    for (const h of seen) {
      const y = terrainHeight(world.terrain, h.x, h.z);
      const size = h.size * this.scale;
      const built = (now - h.born) / h.rise;
      if ((built < 1 || h.upgrading !== undefined) && nScaffold < this.scaffolds.instanceMatrix.count) {
        tmpP.set(h.x, y - 0.05, h.z);
        tmpQ.setFromAxisAngle(UP, h.yaw);
        tmpS.set(size, size, size);
        this.scaffolds.setMatrixAt(nScaffold++, tmpM.compose(tmpP, tmpQ, tmpS));
      }
      // Trodden earth round the house, growing as it is lived in.
      if (nDirt < this.dirt.instanceMatrix.count) {
        const r =
          size *
          (1.5 + Math.min(1, Math.max(0, built)) * 0.7) *
          (0.9 + h.tint * 0.25) *
          (this.growth.streets ? 0.6 : 1);
        tmpP.set(h.x, y + 0.03, h.z);
        tmpQ.setFromAxisAngle(UP, h.yaw + h.tint);
        tmpS.set(r * 1.15, 1, r);
        this.dirt.setMatrixAt(nDirt++, tmpM.compose(tmpP, tmpQ, tmpS));
      }
      // A path to the nearest other house (or the nearest building), so the town knits together.
      let best: { x: number; z: number } | null = null;
      let bestD = 11 * 11;
      for (const o of seen) {
        if (o === h || o.owner !== h.owner) continue;
        const d = (o.x - h.x) ** 2 + (o.z - h.z) ** 2;
        if (d < bestD && d > 4) {
          bestD = d;
          best = o;
        }
      }
      if (!best)
        for (const b of world.buildings.values()) {
          if (b.owner !== h.owner || b.line) continue;
          const d = (b.pos.x - h.x) ** 2 + (b.pos.z - h.z) ** 2;
          if (d < bestD) {
            bestD = d;
            best = b.pos;
          }
        }
      if (!this.growth.streets && best && built > 0.5 && nPath < this.paths.instanceMatrix.count) {
        const dx = best.x - h.x;
        const dz = best.z - h.z;
        const len = Math.sqrt(dx * dx + dz * dz);
        const mx = (h.x + best.x) / 2;
        const mz = (h.z + best.z) / 2;
        tmpP.set(mx, terrainHeight(world.terrain, mx, mz) + 0.035, mz);
        tmpQ.setFromAxisAngle(UP, Math.atan2(dx, dz));
        tmpS.set(0.6, 1, len);
        this.paths.setMatrixAt(nPath++, tmpM.compose(tmpP, tmpQ, tmpS));
        this.links.push({ ax: h.x, az: h.z, bx: best.x, bz: best.z, owner: h.owner });
      }
      // Smoke from the better houses' chimneys (the first ones built).
      const smoke = this.smokes[nSmoke];
      if (smoke && h.tier >= 2 && built >= 1) {
        const c = Math.cos(h.yaw);
        const sn = Math.sin(h.yaw);
        const ox = 0.55 * size;
        const oz = -0.35 * size;
        smoke.position.set(h.x + ox * c + oz * sn, y + (1.9 + h.tier * 0.35) * size, h.z - ox * sn + oz * c);
        smoke.visible = true;
        nSmoke++;
      }
    }
    for (let i = nSmoke; i < this.smokes.length; i++) {
      const smoke = this.smokes[i];
      if (smoke) smoke.visible = false;
    }
    if (this.growth.streets) this.drawStreets(world, fog);
    for (const [m, n] of [
      [this.scaffolds, nScaffold],
      [this.dirt, nDirt],
      [this.paths, nPath],
    ] as const) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * A street town's streets, as far out as its houses reach (the streets grow with the town), in
   * the surface the hall's level allows: a dirt track (I–II), gravel (III), cobbles with stone
   * kerbs (IV–V). The walkers walk them.
   */
  private drawStreets(world: World, fog: SeenTest | null): void {
    let nStrip = 0;
    let nKerb = 0;
    for (const [owner, plan] of this.plans) {
      let far = 8;
      for (const h of this.houses)
        if (h.owner === owner) far = Math.max(far, Math.hypot(h.x - plan.center.x, h.z - plan.center.z) + 3);
      // Each stretch of street is as good as the best house beside it (user: "upgrade the street
      // along it, not just the whole street"): dirt by huts, gravel by cottages, cobbles and
      // kerbs by the big houses, so streets improve from the centre out.
      const mine = this.houses.filter((hh) => hh.owner === owner);
      const surface = (x: number, z: number): number => {
        let best = 0;
        for (const hh of mine) if ((hh.x - x) ** 2 + (hh.z - z) ** 2 < 16 && hh.tier > best) best = hh.tier;
        return best / this.tiers;
      };
      for (const s of plan.streets) {
        const w = (STREET_WIDTH[s.rank] ?? 1) * (this.growth.streetScale ?? 1);
        const pts = s.points;
        let last: { x: number; z: number } | null = null;
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          if (!a || !b) continue;
          if (Math.hypot(b.x - plan.center.x, b.z - plan.center.z) > far) break;
          last = b;
          if (fog && !fog.wasSeen(a.x, a.z)) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const len = Math.hypot(dx, dz);
          const mx = (a.x + b.x) / 2;
          const mz = (a.z + b.z) / 2;
          const y = terrainHeight(world.terrain, mx, mz) + 0.04 + s.rank * 0.003;
          const yaw = Math.atan2(dx, dz);
          const q = surface(mx, mz);
          tmpC.setHex(q >= 0.75 ? 0x8e8c88 : q >= 0.4 ? 0xb3a68c : 0x8f7552);
          if (nStrip < this.streetStrips.instanceMatrix.count) {
            tmpP.set(mx, y, mz);
            tmpQ.setFromAxisAngle(UP, yaw);
            tmpS.set(w, 1, len + w * 0.6);
            this.streetStrips.setMatrixAt(nStrip, tmpM.compose(tmpP, tmpQ, tmpS));
            this.streetStrips.setColorAt(nStrip++, tmpC);
          }
          if (q >= 0.75)
            for (const side of [1, -1]) {
              if (nKerb >= this.kerbs.instanceMatrix.count) break;
              const ox = (Math.cos(yaw) * w * side) / 2;
              const oz = (-Math.sin(yaw) * w * side) / 2;
              tmpP.set(mx + ox, y, mz + oz);
              tmpQ.setFromAxisAngle(UP, yaw + Math.PI / 2);
              tmpS.set(len, 1, 1);
              this.kerbs.setMatrixAt(nKerb++, tmpM.compose(tmpP, tmpQ, tmpS));
            }
        }
        // Walkers stroll the street's length (its first point to as far as it's built).
        const first = pts[0];
        if (first && last && Math.hypot(last.x - first.x, last.z - first.z) > 3)
          this.links.push({ ax: first.x, az: first.z, bx: last.x, bz: last.z, owner });
      }
    }
    this.streetStrips.count = nStrip;
    this.streetStrips.instanceMatrix.needsUpdate = true;
    if (this.streetStrips.instanceColor) this.streetStrips.instanceColor.needsUpdate = true;
    this.kerbs.count = nKerb;
    this.kerbs.instanceMatrix.needsUpdate = true;
  }

  /** Villagers walking the paths between homes, there and back (each frame). */
  private walk(world: World, fog: SeenTest | null, time: number): void {
    const links = this.links;
    // Street towns put several walkers on each street; other towns one per path.
    const want =
      links.length === 0
        ? 0
        : Math.min(
            WALKERS,
            Math.floor(this.houses.length / HOUSES_PER_WALKER),
            this.growth.streets ? WALKERS : links.length,
          );
    let n = 0;
    for (let i = 0; i < want; i++) {
      const l = links[(i * 7) % links.length];
      if (!l) continue;
      const dx = l.bx - l.ax;
      const dz = l.bz - l.az;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      // There and back at a stroll (1 m/s), each on its own phase.
      const t = ((time + i * 3.7) / len) % 2;
      const k = t < 1 ? t : 2 - t;
      const x = l.ax + dx * k;
      const z = l.az + dz * k;
      if (fog && !fog.wasSeen(x, z)) continue;
      const bob = Math.abs(Math.sin((time + i) * 6)) * 0.04;
      tmpP.set(x, terrainHeight(world.terrain, x, z) + bob, z);
      tmpQ.setFromAxisAngle(UP, Math.atan2(dx, dz) + (t < 1 ? 0 : Math.PI));
      tmpS.setScalar(0.95);
      this.walkers.setMatrixAt(n++, tmpM.compose(tmpP, tmpQ, tmpS));
    }
    this.walkers.count = n;
    this.walkers.instanceMatrix.needsUpdate = true;
  }

  /** Changes when buildings are added, removed or finished. */
  private signature(world: World): string {
    let n = 0;
    let sum = 0;
    for (const b of world.buildings.values()) {
      n++;
      sum += (b.id as EntityId) * (b.complete ? 3 : 1);
    }
    return `${n}:${sum}:${world.structures.length}`;
  }

  /** A street town's planned streets (for tests and tools). */
  streetsOf(owner: number): readonly Street[] {
    return this.plans.get(owner)?.streets ?? [];
  }

  /** Where the houses stand (for tests and tools). */
  get spots(): readonly { x: number; z: number; owner: number; tier: number; shape: number }[] {
    return this.houses;
  }

  dispose(): void {
    for (const m of [this.scaffolds, this.dirt, this.paths, this.walkers, this.streetStrips, this.kerbs]) {
      m.geometry.dispose();
      m.dispose();
    }
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.dispose();
    }
  }
}

/** Whether a built road (any road surface) lies within `r` m of (x, z) (centre and four sides). */
function onRoad(world: World, x: number, z: number, r: number): boolean {
  for (const [dx, dz] of [
    [0, 0],
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ] as const) {
    const cell = cellIndex(world.nav, x + dx, z + dz);
    if (cell >= 0 && ROAD_TIERS.includes(surfaceAt(world, cell))) return true;
  }
  return false;
}
