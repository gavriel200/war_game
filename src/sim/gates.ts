/**
 * Gates (user: "the gate should open for my people and not let other
 * enemies"): a finished gate marks the wall cells under it as its owner's
 * (NavGrid.gates / gateOwner). Its owner's people walk through as if it
 * were open ground; to everyone else it is wall, to be broken down. When
 * enemy fighters come within WALLS.gateAlarm m the gate swings shut
 * (`closed`, for the view and feedback) and opens again once they've gone
 * a little further off; passing never depends on it, so your people get in
 * and out even under attack.
 */
import { footprintOf } from './buildings';
import { UNIT_DEFS, WALLS } from './config';
import { distanceSq } from './core/vec2';
import { forEachFootprintCell } from './nav/navGrid';
import type { Building } from './types';
import type { World } from './world';

/** Gates check for enemies this often (ticks). */
const GATE_CHECK = 10;

export function gateSystem(world: World): void {
  if (world.tick % GATE_CHECK !== 0) return;
  for (const gate of world.buildings.values()) {
    if (gate.kind !== 'gate' || !gate.complete) continue;
    // Open again only once they're a little further off than where it shut.
    const range = gate.closed ? WALLS.gateAlarm + 4 : WALLS.gateAlarm;
    const r2 = range * range;
    let near = false;
    for (const u of world.units.values()) {
      if (u.owner === gate.owner || UNIT_DEFS[u.kind].damage <= 0) continue;
      if (distanceSq(u.pos, gate.pos) <= r2) {
        near = true;
        break;
      }
    }
    if (near === gate.closed) continue;
    gate.closed = near;
    world.events.push({ type: 'gateClosed', playerId: gate.owner, buildingId: gate.id, closed: near });
  }
}

/**
 * Adds (+1) or takes away (-1) a finished gate's opening in the nav grid,
 * marked as its owner's. A gate standing in a gap left in a wall (the
 * scripted town lays them that way) closes the gap to everyone else too.
 */
export function setGate(world: World, gate: Building, delta: 1 | -1): void {
  forEachFootprintCell(world.nav, footprintOf(gate), gate.pos, 0.2, (idx) => {
    if (idx < 0) return;
    const n = Math.max(0, (world.nav.gates[idx] ?? 0) + delta);
    world.nav.gates[idx] = n;
    world.nav.gateOwner[idx] = n > 0 ? gate.owner : -1;
  });
}
