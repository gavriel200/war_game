/**
 * The AI's doctrine: how its towns defend and how its bands attack, taken from the defense
 * trials (sim/trials, docs/plans/DEFENSE_SIMS.md: 14 defenses × 4 attacks × 24 seeds, random
 * sides, sizes and timings). One place for these choices, so the scripted town, the enemy
 * village and later allies and rivals all play by what the trials found, and a new batch can
 * change them here.
 *
 * What the trials found (score 0–100, higher is a better defense):
 * - Keep the army together. One reserve at the hall scored ~70; the same army split between
 *   the gates 41, walking the wall 49, half and half 52 (beaten a part at a time).
 * - Towers pay, and by the gates most: four by the gates 77, two 70, four in the corners 72 but
 *   only 53 against a band aimed at the weakest side (corners leave the middle of a side bare).
 * - A wall alone doesn't help (fence and reserve 62 vs an open town 64): walls pay only with
 *   towers over them. A fence did as well as a palisade (71 vs 70) for less.
 * - Trenches all round 76 (+5 over the same town without), a guessed side +3.
 * - Guards that chase far (30 m) did worse (65) than at 18 m: they get drawn out and cut off.
 * - For attackers: one concentrated band (52 left for the town) or one aimed at the worst-covered
 *   side (54) hurt far more than a two-way pincer (76) or staggered waves (79).
 *
 * Round 2 (864 battles, the town's AI playing on, score = town health kept, gains against round
 * 1's best on the same battles, ±2 standard errors):
 * - Slingers on the towers are the biggest lever: three a tower +6 over two, empty towers −6.
 * - The call to arms helps (+3 ± 5 overall, +13 against staggered waves); charging and mustering
 *   on the threatened side score alike. Three a tower with the call: +9.3 ± 4.3, the best.
 * - Early warning doesn't pay: a far bell or lookout scouts draw the army to the edge early
 *   (−1 to −2, and much worse against a band at the weak side).
 * - Keep the army together, again: scattered pairs −7.5, at the gates −4, half and half −5.
 * - Roads to the gates: no difference. No wall at all: −18.
 *
 * Round 3 (2027-01-02, 480 battles, docs/plans/playtest/defense-round3-*.md): mid-game bands
 * can't hurt round 2's best town (97–99% kept); against bands 1.6× bigger with the enemy's drill,
 * shields and tips:
 * - A spear-heavy reserve held the hall in 90% of battles, all clubmen 45% (the scripted town
 *   trains spearmen once Spears is known).
 * - Towers crewed with slingers, not javelineers (80% against 50%): the sling's reach counts.
 * - The military topics kept the most (+8 points); with staked trenches 97% of attackers fell.
 * - A fence still does as well as a palisade, for 83% of the cost.
 */
import { BUILDING_DEFS } from '../config';
import type { Vec2 } from '../core/vec2';
import type { PlayerId, RallyMode } from '../types';
import type { World } from '../world';

export const DEFENSE_DOCTRINE = {
  /** Watchtowers by the gates (two either side of each), before any elsewhere. */
  gateTowers: 4,
  /** How far the reserve goes for an enemy from its post (m), at most. */
  reserveReach: 18,
  /** Throwers posted in each tower (as many as it holds, up to this). Round 2: the biggest lever. */
  towerCrew: 3,
  /** The call to arms when the bell rings: gather on the threatened side inside the town. */
  rally: 'muster',
} as const satisfies { gateTowers: number; reserveReach: number; towerCrew: number; rally: RallyMode };

/**
 * The bearing (rad, 0 = +z) of the side of `target`'s town round `center` it covers worst: fewest
 * towers near that edge, no trench in front. Ties go to the first bearing (deterministic).
 */
export function weakestBearing(world: World, target: PlayerId, center: Vec2): number {
  let reach = 14;
  const towers: Vec2[] = [];
  for (const b of world.buildings.values()) {
    if (b.owner !== target || b.line) continue;
    if (b.kind === 'watchtower') towers.push(b.pos);
    if (BUILDING_DEFS[b.kind].hp > 0)
      reach = Math.max(reach, Math.hypot(b.pos.x - center.x, b.pos.z - center.z) + 4);
  }
  const trenches = world.structures.filter((s) => s.kind === 'trench' && s.owner === target);
  let best = 0;
  let bestCover = Infinity;
  for (let k = 0; k < 16; k++) {
    const b = (k / 16) * Math.PI * 2;
    const edge = { x: center.x + Math.sin(b) * reach, z: center.z + Math.cos(b) * reach };
    let cover = 0;
    for (const t of towers) if (Math.hypot(t.x - edge.x, t.z - edge.z) < 16) cover += 2;
    if (
      trenches.some(
        (s) => Math.hypot((s.from.x + s.to.x) / 2 - edge.x, (s.from.z + s.to.z) / 2 - edge.z) < 14,
      )
    )
      cover += 1.5;
    if (cover < bestCover) {
      bestCover = cover;
      best = b;
    }
  }
  return best;
}

/** A point `r` m out from `center` along bearing `b`, rounded to the metre (stable across machines). */
export function alongBearing(center: Vec2, b: number, r: number): Vec2 {
  return { x: Math.round(center.x + Math.sin(b) * r), z: Math.round(center.z + Math.cos(b) * r) };
}
