/**
 * Living ground: grass wears into paths where units walk a lot, and the
 * ground around buildings slowly turns to trodden earth (a town look). Worn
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
import { setSurface } from '../ground';
import { cellCenter, cellIndex, forEachFootprintCell } from '../nav/navGrid';
import { isInside, type World } from '../world';

const NONE = SURFACES.indexOf('none');
const WORN = SURFACES.indexOf('worn');

export function groundWearSystem(world: World): void {
  const { wear, surface } = world.ground;
  // Foot traffic: every unit that moved this tick treads its cell.
  for (const unit of world.units.values()) {
    if (isInside(unit) || (unit.pos.x === unit.prevPos.x && unit.pos.z === unit.prevPos.z)) continue;
    const k = cellIndex(world.nav, unit.pos.x, unit.pos.z);
    const s = surface[k];
    if (k >= 0 && (s === NONE || s === WORN)) wear[k] = Math.min(65535, (wear[k] ?? 0) + GROUND_WEAR.perStep);
  }

  if (world.tick % secondsToTicks(GROUND_WEAR.periodSeconds) !== 0) return;
  townWear(world);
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
}

/** Ground right around finished buildings gets trodden a little every period. */
function townWear(world: World): void {
  const { wear, surface } = world.ground;
  const { near, far, nearAdd, farAdd } = GROUND_WEAR.town;
  for (const b of world.buildings.values()) {
    if (!b.complete || !blocksMovement(b)) continue;
    const footprint = footprintOf(b);
    forEachFootprintCell(world.nav, footprint, b.pos, far, (k) => {
      const s = surface[k];
      if (k < 0 || (s !== NONE && s !== WORN)) return;
      const d = footprintDistance(footprint, b.pos, cellCenter(world.nav, k));
      if (d < 0) return; // under the building itself
      wear[k] = Math.min(65535, (wear[k] ?? 0) + (d < near ? nearAdd : farAdd));
    });
  }
}
