/**
 * Rival towns (docs/plans/rivals-diplomacy.md, step 1; user: "see if you want to start working on
 * other AI players"): another player with its own town hall, Wood Store, three workers, groves, stone and gold,
 * played inside the sim by the scripted town's brain (ai/woodAgeBot.ts via World.bots), so it
 * gathers, builds, researches, walls itself and raises militia, and replays bit for bit.
 * Rivals start at war with everyone (sim/relations.ts: peace, alliances). The first is warlike.
 */
import { createWoodAgeBot } from './ai/woodAgeBot';
import { BUILDING_DEFS } from './config';
import { distanceSq, type Vec2 } from './core/vec2';
import { placeDeposits, spawnForest } from './placement';
import { terrainSlope, waterDepth } from './terrain';
import type { PlayerId } from './types';
import { addPlayer, removeResourceNode, spawnBuilding, spawnUnit, type World } from './world';

/** Rival colors, in order (none close to the player's blue or the raiders' red). */
export const RIVAL_COLORS = [0xd88a2a, 0x7a4ab8, 0x3a9a5a, 0xc8b43a] as const;
const RIVAL_NAMES = ['Ashford', 'Greywater', 'Thornfield', 'Oakhollow'] as const;

/** Whether a town fits round `p`: flat, dry, clear of the player's base, camps and other towns. */
function townFits(world: World, p: Vec2): boolean {
  const t = world.terrain;
  for (const [dx, dz] of [
    [0, 0],
    [10, 0],
    [-10, 0],
    [0, 10],
    [0, -10],
    [7, 7],
    [-7, -7],
    [7, -7],
    [-7, 7],
  ] as const) {
    const x = p.x + dx;
    const z = p.z + dz;
    if (Math.abs(x) > t.playableHalfSize - 16 || Math.abs(z) > t.playableHalfSize - 16) return false;
    if (terrainSlope(t, x, z) > 0.25 || waterDepth(t, x, z) > 0) return false;
  }
  if (t.camps.some((c) => distanceSq(c, p) < 45 * 45)) return false;
  for (const b of world.buildings.values())
    if (b.kind === 'townHall' && distanceSq(b.pos, p) < 60 * 60) return false;
  return true;
}

/** Where the next rival town goes: the first spot that fits on rings round the map's middle. */
export function rivalSpot(world: World): Vec2 | undefined {
  const half = world.terrain.playableHalfSize;
  const c = world.terrain.baseCenter;
  for (const share of [0.7, 0.6, 0.78, 0.5])
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.4;
      const p = { x: c.x + Math.sin(a) * half * share, z: c.z + Math.cos(a) * half * share };
      if (townFits(world, p)) return p;
    }
  return undefined;
}

/** Adds a rival town played by the brain; returns its player id (undefined if no room). */
export function addRivalTown(world: World): PlayerId | undefined {
  const at = rivalSpot(world);
  if (!at) return undefined;
  const n = world.bots.length;
  const player = addPlayer(
    world,
    RIVAL_NAMES[n % RIVAL_NAMES.length] ?? 'Rival',
    RIVAL_COLORS[n % RIVAL_COLORS.length] ?? 0xd88a2a,
  );
  // Clear trees and stones off the town's core.
  for (const node of [...world.nodes.values()])
    if (distanceSq(node.pos, at) < 14 * 14) removeResourceNode(world, node);
  spawnBuilding(world, 'townHall', player.id, at);
  const store = spawnBuilding(world, 'storehouse', player.id, { x: at.x + 8.2, z: at.z - 1 });
  store.accepts = ['wood'];
  const front = at.z + BUILDING_DEFS.townHall.radius + 2.5;
  for (const x of [-1.4, 0, 1.4]) spawnUnit(world, 'worker', player.id, { x: at.x + x, z: front });
  // Four groves of its own round it (the player's start has a dozen forests within reach).
  const out = Math.atan2(at.x, at.z);
  for (const [turn, d] of [
    [-0.9, 24],
    [0.9, 24],
    [-2.0, 30],
    [2.0, 30],
  ] as const)
    spawnForest(world, { x: at.x + Math.sin(out + turn) * d, z: at.z + Math.cos(out + turn) * d }, 9, 28);
  // Stone and a little gold within reach, as the player's start has (hall III needs stone).
  placeDeposits(
    world,
    'stoneDeposit',
    { x: at.x + Math.sin(out + Math.PI) * 22, z: at.z + Math.cos(out + Math.PI) * 22 },
    3.5,
    [4, 5],
  );
  placeDeposits(
    world,
    'goldDeposit',
    { x: at.x + Math.sin(out + 2.2) * 26, z: at.z + Math.cos(out + 2.2) * 26 },
    2.6,
    [2, 3],
  );
  // Personalities: the first rival is warlike (marches on the nearest town it is at war with once
  // clearly stronger), the others keep to themselves and defend.
  world.bots.push(createWoodAgeBot(player.id, { militia: true, offense: n === 0 }));
  return player.id;
}
