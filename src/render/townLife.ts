/**
 * Town life (user: "small normal houses start to be built with time around
 * the buildings… along paths too; they don't affect walking; they slowly
 * build and improve with time as the player improves its base"): ordinary
 * homes that grow up around every town. Purely cosmetic: nothing in the
 * World knows about them and units walk as before.
 *
 * Each town gets as many houses as its size earns (building levels and
 * roads), one more every few seconds of game time, rising from the ground;
 * they reach the tier of the town hall's level, one house at a time. Spots
 * ring the town's buildings and line its roads, away from footprints, roads,
 * resources, steep ground and water. Placement comes from seeded hashes, so
 * it is the same every frame and every run of the same world.
 *
 * Drawn as one instanced mesh per tier (catalog/cottages.ts): a whole town of
 * houses costs four draws.
 */
import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { footprintOf } from '../sim/buildings';
import { TICK_SECONDS } from '../sim/config';
import { hash2Unit } from '../sim/core/noise';
import { footprintBoundingRadius, footprintDistance } from '../sim/footprint';
import { terrainHeight, terrainSlope, waterDepth } from '../sim/terrain';
import type { Building, EntityId } from '../sim/types';
import type { World } from '../sim/world';
import { COTTAGE_TIERS, type CottageStyle } from './catalog/cottages';
import { PAINTED_FLAT } from './models/geometryKit';

/** Houses a town earns per point of size (a building level, or four road segments). */
const HOUSES_PER_POINT = 0.6;
const MAX_HOUSES_PER_TOWN = 60;
/** Game seconds between new houses in a town, and between tier improvements. */
const BUILD_EVERY = 6;
const IMPROVE_EVERY = 9;
/** Seconds a new house takes to rise. */
const RISE_SECONDS = 10;
/** Clear ground around a house (m) from buildings, roads and other houses. */
const CLEAR_OF_BUILDINGS = 1.8;
const CLEAR_OF_HOUSES = 4.3;
const CLEAR_OF_NODES = 2.6;

interface House {
  /** Size and turn variation (from the spot), so rows of houses don't look stamped. */
  readonly size: number;
  readonly key: string;
  readonly owner: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  tier: number;
  /** Game time (s) it was started. */
  readonly born: number;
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

const tmpM = new Matrix4();
const tmpQ = new Quaternion();
const tmpP = new Vector3();
const tmpS = new Vector3();
const UP = new Vector3(0, 1, 0);

export class TownLife {
  readonly root = new Group();
  private readonly meshes: InstancedMesh[] = [];
  private readonly houses: House[] = [];
  private readonly towns = new Map<number, TownState>();
  private buildingSig = '';
  private lastCheck = -Infinity;

  constructor(style: CottageStyle) {
    this.root.name = 'town-houses';
    for (let t = 1; t <= COTTAGE_TIERS; t++) {
      const mesh = new InstancedMesh(style.build(t), PAINTED_FLAT, MAX_HOUSES_PER_TOWN * 4);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `houses-${t}`;
      this.meshes.push(mesh);
      this.root.add(mesh);
    }
  }

  /** Grows the towns (about once a game second) and redraws the houses. */
  update(world: World, fog: SeenTest | null): void {
    const now = world.tick * TICK_SECONDS;
    if (now - this.lastCheck < 1 && now >= this.lastCheck) return;
    this.lastCheck = now;
    const sig = this.signature(world);
    if (sig !== this.buildingSig) {
      // Buildings came or went: drop houses now standing where they no longer may.
      this.buildingSig = sig;
      for (let i = this.houses.length - 1; i >= 0; i--) {
        const h = this.houses[i];
        if (h && !this.spotFree(world, h.x, h.z, h)) this.houses.splice(i, 1);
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
    const target = Math.min(MAX_HOUSES_PER_TOWN, Math.floor(size * HOUSES_PER_POINT));
    const maxTier = Math.min(COTTAGE_TIERS, Math.max(1, hallLevel - 1));
    let town = this.towns.get(owner);
    if (!town) {
      // First sight of a town (a loaded or jumped-in game): its earned houses stand already.
      town = { lastBuild: now, lastImprove: now };
      this.towns.set(owner, town);
      for (let i = this.houses.filter((h) => h.owner === owner).length; i < target; i++) {
        const spot = this.nextSpot(world, own);
        if (!spot) break;
        // A town grown over time: some houses a step behind the best.
        const behind = hash2Unit(this.houses.length, 23, world.seed) < 0.35 ? 1 : 0;
        this.houses.push({ ...spot, owner, tier: Math.max(1, maxTier - behind), born: now - RISE_SECONDS });
      }
      return;
    }
    const mine = this.houses.filter((h) => h.owner === owner);
    if (mine.length < target && now - town.lastBuild >= BUILD_EVERY) {
      const spot = this.nextSpot(world, own);
      if (spot) {
        this.houses.push({ ...spot, owner, tier: 1, born: now });
        town.lastBuild = now;
      }
    }
    // Improve one house at a time toward the hall's level (the oldest first).
    if (now - town.lastImprove >= IMPROVE_EVERY) {
      const behind = mine.find((h) => h.tier < maxTier && now - h.born > RISE_SECONDS);
      if (behind) {
        behind.tier++;
        town.lastImprove = now;
      }
    }
  }

  /** The first free spot around the town's buildings and along its roads (stable order). */
  private nextSpot(world: World, own: readonly Building[]): Omit<House, 'owner' | 'tier' | 'born'> | null {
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
          for (let s = 3; s < len; s += 6) {
            for (const side of [1, -1]) {
              const x = a.x + (dx * s) / len + nx * side * 3.8;
              const z = a.z + (dz * s) / len + nz * side * 3.8;
              // Door toward the road.
              const yaw = Math.atan2(-nx * side, -nz * side);
              const key = `${b.id}:${i}:${s}:${side}`;
              if (this.tryKey(world, key, x, z))
                return { key, x, z, yaw, size: this.sizeOf(b.id, i * 31 + s) };
            }
          }
        }
        continue;
      }
      const r = footprintBoundingRadius(footprintOf(b));
      for (let k = 0; k < 8; k++) {
        const key = `${b.id}:${k}`;
        const angle = (k / 8) * Math.PI * 2 + hash2Unit(b.id, k, seed) * 0.5;
        const dist = r + 3.2 + hash2Unit(b.id, k + 11, seed) * 2.5;
        const x = b.pos.x + Math.sin(angle) * dist;
        const z = b.pos.z + Math.cos(angle) * dist;
        // Door toward the building it grew around.
        const yaw = angle + Math.PI + (hash2Unit(b.id, k + 29, seed) - 0.5) * 0.5;
        if (this.tryKey(world, key, x, z)) return { key, x, z, yaw, size: this.sizeOf(b.id, k) };
      }
    }
    return null;
  }

  private sizeOf(id: number, k: number): number {
    return 0.78 + hash2Unit(id, k + 41, 7) * 0.2;
  }

  /** The town being grown: its walls and hall, so new houses stay inside the walls. */
  private walls: readonly Segment[] = [];
  private hallPos: { x: number; z: number } | null = null;

  private tryKey(world: World, key: string, x: number, z: number): boolean {
    if (this.houses.some((h) => h.key === key)) return false;
    // Inside the walls: the way from the hall to the spot crosses none of the town's walls.
    const hall = this.hallPos;
    if (hall && this.walls.some((w) => segmentsCross(hall.x, hall.z, x, z, w))) return false;
    return this.spotFree(world, x, z, null);
  }

  /** Dry, gentle ground clear of buildings, roads, resources and other houses. */
  private spotFree(world: World, x: number, z: number, self: House | null): boolean {
    const t = world.terrain;
    if (Math.abs(x) > t.playableHalfSize - 4 || Math.abs(z) > t.playableHalfSize - 4) return false;
    if (terrainSlope(t, x, z) > 0.3 || waterDepth(t, x, z) > 0) return false;
    const p = { x, z };
    for (const b of world.buildings.values())
      if (footprintDistance(footprintOf(b), b.pos, p) < CLEAR_OF_BUILDINGS) return false;
    for (const s of world.structures)
      if (
        pointSegmentDistSq(x, z, s.from.x, s.from.z, s.to.x, s.to.z) <
        CLEAR_OF_BUILDINGS * CLEAR_OF_BUILDINGS
      )
        return false;
    for (const n of world.nodes.values()) {
      const dx = n.pos.x - x;
      const dz = n.pos.z - z;
      if (dx * dx + dz * dz < CLEAR_OF_NODES * CLEAR_OF_NODES) return false;
    }
    for (const h of this.houses) {
      if (h === self) continue;
      const dx = h.x - x;
      const dz = h.z - z;
      if (dx * dx + dz * dz < CLEAR_OF_HOUSES * CLEAR_OF_HOUSES) return false;
    }
    return true;
  }

  private draw(world: World, fog: SeenTest | null, now: number): void {
    const counts = this.meshes.map(() => 0);
    for (const h of this.houses) {
      if (fog && !fog.wasSeen(h.x, h.z)) continue;
      const mesh = this.meshes[h.tier - 1];
      if (!mesh) continue;
      const rise = Math.min(1, Math.max(0.08, (now - h.born) / RISE_SECONDS));
      tmpP.set(h.x, terrainHeight(world.terrain, h.x, h.z) - 0.05, h.z);
      tmpQ.setFromAxisAngle(UP, h.yaw);
      tmpS.set(h.size, rise * h.size, h.size);
      const i = counts[h.tier - 1] ?? 0;
      if (i >= mesh.instanceMatrix.count) continue;
      mesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS));
      counts[h.tier - 1] = i + 1;
    }
    this.meshes.forEach((m, i) => {
      m.count = counts[i] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    });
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

  /** Where the houses stand (for tests and tools). */
  get spots(): readonly { x: number; z: number; owner: number; tier: number }[] {
    return this.houses;
  }

  dispose(): void {
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.dispose();
    }
  }
}
