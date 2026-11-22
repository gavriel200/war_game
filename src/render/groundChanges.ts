/**
 * What changed on the ground since the renderer last looked, so the costly
 * passes run only when and where they must. The ground's `version` bumps for
 * every surface flip, and worn paths flip all the time (the wear pass runs
 * every couple of seconds); re-sinking every terrain vertex for trenches and
 * rescanning every grass instance on each of those made the game stall "now
 * and then". Here a copy of the surface array is diffed (render-side state:
 * the sim isn't touched) into:
 * - `dug`: trench cells or trench segments changed, so the dip must be redone;
 * - a cell rectangle around everything that changed, for the grass pass.
 */
import { SURFACES } from '../sim/config';
import type { World } from '../sim/world';

const TRENCH = SURFACES.indexOf('trench');

export interface GroundChange {
  /** Trenches changed: redo the terrain dip, trench mask and banks. */
  readonly dug: boolean;
  /** Changed cells' bounds (inclusive cell coordinates); empty when minI > maxI. */
  readonly minI: number;
  readonly maxI: number;
  readonly minJ: number;
  readonly maxJ: number;
}

export class GroundChanges {
  private prev: Uint8Array | null = null;
  private version = -1;
  private trenches = '';

  /** The change since the last call, or null when the surfaces didn't change. */
  poll(world: World): GroundChange | null {
    const { ground, nav } = world;
    if (ground.version === this.version && this.prev) return null;
    this.version = ground.version;
    const trenches = trenchSignature(world);
    const trenchesMoved = trenches !== this.trenches;
    this.trenches = trenches;
    const surface = ground.surface;
    const prev = this.prev;
    if (!prev) {
      this.prev = new Uint8Array(surface);
      return { dug: true, minI: 0, maxI: nav.size - 1, minJ: 0, maxJ: nav.size - 1 };
    }
    let dug = trenchesMoved;
    let minI = nav.size;
    let maxI = -1;
    let minJ = nav.size;
    let maxJ = -1;
    for (let k = 0; k < surface.length; k++) {
      const now = surface[k] ?? 0;
      const was = prev[k] ?? 0;
      if (now === was) continue;
      prev[k] = now;
      if (now === TRENCH || was === TRENCH) dug = true;
      const i = k % nav.size;
      const j = (k - i) / nav.size;
      if (i < minI) minI = i;
      if (i > maxI) maxI = i;
      if (j < minJ) minJ = j;
      if (j > maxJ) maxJ = j;
    }
    return { dug, minI, maxI, minJ, maxJ };
  }
}

/** The trench segments as a string: changes whenever one is added, removed or moved. */
function trenchSignature(world: World): string {
  let s = '';
  for (const t of world.structures) {
    if (t.kind === 'trench') s += `${t.from.x},${t.from.z},${t.to.x},${t.to.z};`;
  }
  return s;
}
