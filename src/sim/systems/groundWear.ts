/**
 * Living ground: grass wears into paths where units walk a lot, and the
 * ground around buildings slowly turns to trodden earth (a town look) that
 * spreads as the buildings age, with light lanes between neighbours. Busy
 * paths widen a little. Wear is drawn graded (trampled grass → path →
 * packed earth), so the town grows into its ground over time. Worn
 * paths are a little faster to walk (SURFACE_DEFS.worn), so units drift onto
 * them and real desire paths form. Unused paths grow back.
 *
 * Cheap by design: moving units bump one counter per tick; the rest runs
 * every GROUND_WEAR.periodSeconds. Integer math only (deterministic).
 * Only bare grass and worn paths are touched; roads, trenches and fences
 * stay as built.
 */
import { blocksMovement, footprintOf } from '../buildings';
import { GROUND_WEAR, secondsToTicks, SURFACES } from '../config';
import { footprintDistance } from '../footprint';
import { distanceSq } from '../core/vec2';
import { lineCells, setSurface } from '../ground';
import { cellCenter, cellIndex, forEachFootprintCell } from '../nav/navGrid';
import { isInside, type World } from '../world';

const NONE = SURFACES.indexOf('none');
const WORN = SURFACES.indexOf('worn');

/** Whether wear shows on this surface (bare grass and worn paths; roads and the like stay as built). */
const wearable = (s: number | undefined): boolean => s === NONE || s === WORN;

/** Adds `amount` to a cell's wear, up to GROUND_WEAR.max (or a lower `cap`). */
function tread(wear: Uint16Array, k: number, amount: number, cap: number = GROUND_WEAR.max): void {
  const w = wear[k] ?? 0;
  if (w < cap) wear[k] = Math.min(cap, w + amount);
}

export function groundWearSystem(world: World): void {
  const { wear, surface } = world.ground;
  // Foot traffic: every unit that moved this tick treads its cell.
  for (const unit of world.units.values()) {
    if (isInside(unit) || (unit.pos.x === unit.prevPos.x && unit.pos.z === unit.prevPos.z)) continue;
    const k = cellIndex(world.nav, unit.pos.x, unit.pos.z);
    if (k >= 0 && wearable(surface[k])) tread(wear, k, GROUND_WEAR.perStep);
  }

  if (world.tick % secondsToTicks(GROUND_WEAR.periodSeconds) !== 0) return;
  townWear(world);
  lanes(world);
  spread(world);
  const fading = world.tick % secondsToTicks(GROUND_WEAR.fadeSeconds) === 0;
  for (let k = 0; k < wear.length; k++) {
    const w = wear[k] ?? 0;
    if (w === 0) continue;
    // Fades slowly (about 1/40th, at least 1, every fadeSeconds), so a path outlasts a quiet spell.
    const left = fading ? w - Math.ceil(w / GROUND_WEAR.fade) : w;
    wear[k] = left;
    const s = surface[k];
    if (s === NONE && left >= GROUND_WEAR.wornAt) setSurface(world, k, 'worn');
    else if (s === WORN && left < GROUND_WEAR.grassAt) setSurface(world, k, 'none');
  }
  // Wear changed (it's drawn graded, not only where paths formed).
  world.ground.wearVersion++;
}

/**
 * Ground around finished buildings gets trodden a little every period; the
 * trodden ring creeps outward as the building ages.
 */
function townWear(world: World): void {
  const { wear, surface } = world.ground;
  const { near, far, maxFar, growSeconds, nearAdd, farAdd } = GROUND_WEAR.town;
  const grow = secondsToTicks(growSeconds);
  for (const b of world.buildings.values()) {
    if (!b.complete || !blocksMovement(b)) continue;
    const age = Math.min(1, (world.tick - b.completedTick) / grow);
    const reach = far + (maxFar - far) * age;
    const footprint = footprintOf(b);
    forEachFootprintCell(world.nav, footprint, b.pos, reach, (k) => {
      if (k < 0 || !wearable(surface[k])) return;
      const d = footprintDistance(footprint, b.pos, cellCenter(world.nav, k));
      if (d < 0) return; // under the building itself
      // Past the old edge the ground wears more lightly (every other period), so it fades out.
      if (d > far && (k + world.tick / secondsToTicks(GROUND_WEAR.periodSeconds)) % 2 !== 0) return;
      tread(wear, k, d < near ? nearAdd : farAdd);
    });
  }
}

/** Light lanes between neighbouring buildings (see GROUND_WEAR.lanes). */
function lanes(world: World): void {
  const { reach, neighbors, add, cap, width } = GROUND_WEAR.lanes;
  const buildings = [...world.buildings.values()].filter((b) => b.complete && blocksMovement(b));
  const done = new Set<string>();
  for (const a of buildings) {
    const near = buildings
      .filter((b) => b !== a && distanceSq(a.pos, b.pos) <= reach * reach)
      .sort((p, q) => distanceSq(a.pos, p.pos) - distanceSq(a.pos, q.pos) || p.id - q.id)
      .slice(0, neighbors);
    for (const b of near) {
      const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
      if (done.has(key)) continue;
      done.add(key);
      for (const k of lineCells(world.nav, a.pos, b.pos, width)) {
        if ((world.nav.blockers[k] ?? 0) > 0 || !wearable(world.ground.surface[k])) continue;
        tread(world.ground.wear, k, add, cap);
      }
    }
  }
}

/** Busy paths widen a little: well-trodden cells pass some wear to their four neighbors. */
function spread(world: World): void {
  const { wear, surface } = world.ground;
  const { size } = world.nav;
  for (let k = 0; k < wear.length; k++) {
    if ((wear[k] ?? 0) < GROUND_WEAR.spreadAt) continue;
    const i = k % size;
    for (const n of [k - size, k + size, i > 0 ? k - 1 : -1, i < size - 1 ? k + 1 : -1]) {
      if (n < 0 || n >= wear.length || !wearable(surface[n]) || (world.nav.blockers[n] ?? 0) > 0) continue;
      if ((wear[n] ?? 0) < GROUND_WEAR.spreadAt) tread(wear, n, GROUND_WEAR.spreadAdd);
    }
  }
}
