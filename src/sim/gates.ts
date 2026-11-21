/**
 * Gates: a gate opens the wall cells under it to walking (NavGrid.gates),
 * so your people pass through while the wall stays a wall elsewhere.
 * (Enemies passing too is fine until there are enemies with paths of their
 * own; then a gate will open only for its owner.)
 */
import { footprintOf } from './buildings';
import { forEachFootprintCell } from './nav/navGrid';
import type { Building } from './types';
import type { World } from './world';

/** Adds (+1) or takes away (-1) a finished gate's opening in the nav grid. */
export function setGate(world: World, gate: Building, delta: 1 | -1): void {
  forEachFootprintCell(world.nav, footprintOf(gate), gate.pos, 0.2, (idx) => {
    if (idx >= 0) world.nav.gates[idx] = Math.max(0, (world.nav.gates[idx] ?? 0) + delta);
  });
}
