/**
 * The living forest. Trees grow sapling → young → mature, each stage
 * holding more wood. Now and then a mature tree drops a seed a few meters
 * away, and a sapling takes root if the spot is suitable: open grass (not
 * a road, path or trench), clear of buildings, rocks and other trunks, not
 * too crowded. Cut everything down and nothing comes back, so forests are
 * worth sparing.
 *
 * Seeding runs every FOREST.seedPeriodSeconds with the world's seeded RNG
 * (deterministic). Growth is a tick counter per tree.
 *
 * Foresters help (systems/forestry.ts): they plant saplings and water young
 * trees, which then grow FOREST.wateredGrowth times faster for a while.
 * Woodcutters leave seed trees and young trees standing (see
 * `choppableByChoice`).
 */
import { areaOf } from '../areas';
import { FOREST, FOREST_RULES, NAV, RESOURCE_NODE_DEFS, secondsToTicks } from '../config';
import { rngFloat, rngRange } from '../core/rng';
import { distanceSq, type Vec2 } from '../core/vec2';
import { forEachFootprintCell } from '../nav/navGrid';
import { terrainSlope, waterDepth } from '../terrain';
import type { ResourceNode } from '../types';
import { spawnResourceNode, type World } from '../world';

export function forestSystem(world: World): void {
  for (const node of world.nodes.values()) {
    if (node.watered > 0) node.watered -= 1;
    if (node.kind === 'tree' && node.stage !== 'mature' && !node.felled)
      grow(node, node.watered > 0 ? FOREST.wateredGrowth : 1);
  }
  if (world.tick % secondsToTicks(FOREST.seedPeriodSeconds) !== 0) return;
  wakeRegrownForests(world);
  // Collect first: new saplings must not seed in the same pass.
  const parents = [...world.nodes.values()].filter(
    (n) => n.kind === 'tree' && n.stage === 'mature' && !n.felled,
  );
  for (const parent of parents) {
    if (rngFloat(world.rng) >= FOREST.seedChance) continue;
    const spot = seedSpot(world, parent.pos);
    if (spot) spawnResourceNode(world, 'tree', spot, FOREST.yield.sapling, 'sapling');
  }
}

/**
 * A resting forest wakes up once it has regrown: `resumeAt` mature trees
 * (the rules of whoever owns the most buildings… for now, player 0's).
 */
function wakeRegrownForests(world: World): void {
  const resumeAt = world.players[0]?.forestRules.resumeAt ?? FOREST_RULES.default.resumeAt;
  const checked = new Set<ResourceNode>();
  for (const node of world.nodes.values()) {
    if (!node.resting || checked.has(node)) continue;
    const area = areaOf(world, node);
    for (const n of area) checked.add(n);
    const mature = area.filter((n) => n.kind === 'tree' && !n.felled && n.stage === 'mature').length;
    if (mature >= resumeAt) for (const n of area) n.resting = false;
  }
}

/**
 * A spot for a sapling: `center` itself when `radius` is 0, else a seeded
 * random point within `radius`; null if that spot isn't suitable.
 */
export function plantSpot(world: World, center: Vec2, radius: number): Vec2 | null {
  if (radius <= 0) return suitable(world, center) ? center : null;
  const p = {
    x: center.x + rngRange(world.rng, -radius, radius),
    z: center.z + rngRange(world.rng, -radius, radius),
  };
  if (distanceSq(p, center) > radius * radius || !suitable(world, p)) return null;
  return p;
}

/** Advances a growing tree; at each new stage it holds more wood (keeping what was cut). */
function grow(node: ResourceNode, mul: number): void {
  if (node.stage === 'mature') return;
  node.growthTicks += mul;
  if (node.growthTicks < secondsToTicks(FOREST.growSeconds[node.stage])) return;
  const next = node.stage === 'sapling' ? 'young' : 'mature';
  node.amount += FOREST.yield[next] - FOREST.yield[node.stage];
  node.stage = next;
  node.growthTicks = 0;
}

/** A random spot around `parent` where a sapling may take root, or null if this one won't do. */
function seedSpot(world: World, parent: Vec2): Vec2 | null {
  const [near, far] = FOREST.seedDistance;
  // Rejection sampling in the annulus (no trig in the sim).
  let p: Vec2 | null = null;
  for (let i = 0; i < 4 && !p; i++) {
    const c = { x: parent.x + rngRange(world.rng, -far, far), z: parent.z + rngRange(world.rng, -far, far) };
    const d = distanceSq(c, parent);
    if (d >= near * near && d <= far * far) p = c;
  }
  if (!p || !suitable(world, p)) return null;
  return p;
}

function suitable(world: World, p: Vec2): boolean {
  const h = world.terrain.playableHalfSize - 1;
  if (Math.abs(p.x) > h || Math.abs(p.z) > h) return false;
  if (terrainSlope(world.terrain, p.x, p.z) > 0.45 || waterDepth(world.terrain, p.x, p.z) > 0) return false;
  // Open grass only: no blockers (buildings, rocks, trunks, fences) and no surface (roads, paths, trenches).
  let open = true;
  forEachFootprintCell(world.nav, RESOURCE_NODE_DEFS.tree.footprint, p, NAV.clearance, (k) => {
    if (k < 0 || (world.nav.blockers[k] ?? 0) > 0 || (world.ground.surface[k] ?? 0) !== 0) open = false;
  });
  if (!open) return false;
  let crowd = 0;
  for (const n of world.nodes.values()) {
    if (n.kind !== 'tree' || n.felled) continue;
    const d = distanceSq(n.pos, p);
    if (d < FOREST.minSpacing * FOREST.minSpacing) return false;
    if (d < FOREST.crowdRadius * FOREST.crowdRadius && ++crowd >= FOREST.maxCrowd) return false;
  }
  return true;
}
