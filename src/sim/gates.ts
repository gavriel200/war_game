/**
 * Gates: a gate opens the wall cells under it to walking (NavGrid.gates),
 * so your people pass through while the wall stays a wall elsewhere. When
 * enemy fighters come within WALLS.gateAlarm m, the gate shuts (its
 * opening leaves the nav grid, so nobody paths through); it opens again
 * once they've gone a little further off. Shut, it has to be broken down.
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
    setGate(world, gate, near ? -1 : 1);
    setGateBlock(world, gate, near ? 1 : -1);
    world.events.push({ type: 'gateClosed', playerId: gate.owner, buildingId: gate.id, closed: near });
  }
}

/** Adds (+1) or takes away (-1) a finished gate's opening in the nav grid. */
export function setGate(world: World, gate: Building, delta: 1 | -1): void {
  forEachFootprintCell(world.nav, footprintOf(gate), gate.pos, 0.2, (idx) => {
    if (idx >= 0) world.nav.gates[idx] = Math.max(0, (world.nav.gates[idx] ?? 0) + delta);
  });
}

/**
 * A shut gate blocks its own ground too (+1), so a gate standing in a gap
 * left in a wall (the scripted town lays them that way) shuts the gap;
 * opening takes it away (-1).
 */
export function setGateBlock(world: World, gate: Building, delta: 1 | -1): void {
  forEachFootprintCell(world.nav, footprintOf(gate), gate.pos, 0.2, (idx) => {
    if (idx >= 0) world.nav.blockers[idx] = Math.max(0, (world.nav.blockers[idx] ?? 0) + delta);
  });
}
