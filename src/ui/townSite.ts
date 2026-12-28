/**
 * A good spot for the town hall at the start of a game (user, 2026-12-28: "the start of the game
 * suggesting"): open ground the hall fits on, near plenty of trees and some grey stone and gold,
 * not far from your worker and away from other towns. Pure; run once when a founding game begins.
 */
import { checkPlacement } from '../sim/buildingPlacement';
import type { Vec2 } from '../sim/core/vec2';
import { farFromTowns } from '../sim/founding';
import type { PlayerId } from '../sim/types';
import type { World } from '../sim/world';

/** The best spot within `radius` m of `from` (null if the hall fits nowhere there). */
export function suggestTownSite(world: World, me: PlayerId, from: Vec2, radius = 60, step = 5): Vec2 | null {
  const trees: Vec2[] = [];
  const rock: { pos: Vec2; weight: number }[] = [];
  for (const n of world.nodes.values()) {
    if (n.kind === 'tree' && !n.felled) trees.push(n.pos);
    else if (n.kind === 'stoneDeposit') rock.push({ pos: n.pos, weight: 8 });
    else if (n.kind === 'goldDeposit') rock.push({ pos: n.pos, weight: 6 });
  }
  let best: Vec2 | null = null;
  let bestScore = -Infinity;
  for (let dx = -radius; dx <= radius; dx += step) {
    for (let dz = -radius; dz <= radius; dz += step) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const pos = { x: from.x + dx, z: from.z + dz };
      if (checkPlacement(world, me, 'townHall', pos) !== 'ok' || !farFromTowns(world, me, pos)) continue;
      let near = 0;
      for (const t of trees) {
        const d = (t.x - pos.x) ** 2 + (t.z - pos.z) ** 2;
        // Trees close by, but not crowding the hall's yard.
        if (d < 28 * 28 && d > 9 * 9) near++;
      }
      let score = Math.min(near, 40);
      for (const r of rock) if ((r.pos.x - pos.x) ** 2 + (r.pos.z - pos.z) ** 2 < 45 * 45) score += r.weight;
      score -= Math.sqrt(dx * dx + dz * dz) / 8;
      if (score > bestScore) {
        bestScore = score;
        best = pos;
      }
    }
  }
  return best;
}
