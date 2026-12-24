/**
 * Scripted attack waves (user: "run simulations… where they are attacked from random directions,
 * a lot of randomness… and a nice way to replay it fast"): a list of bands, each set to march
 * from a spot at a given tick on a goal, then on the nearest building of its target it can walk
 * up to, breaking walls in the way (combat.ts), until none is left. Plain data in the World, so
 * a trial (sim/trials) replays bit for bit in tests, the batch runner and the real game.
 *
 * Unlike the raids (systems/raids.ts) nothing here is decided by an enemy commander: the waves
 * are the experiment's input.
 */
import { BUILDING_DEFS } from '../config';
import { type Vec2 } from '../core/vec2';
import { reachableBuildings } from '../ai/military';
import type { EntityId, PlayerId, UnitKind } from '../types';
import { spawnUnit, type World } from '../world';

export interface ScriptedWave {
  /** Tick it sets out. */
  readonly at: number;
  readonly owner: PlayerId;
  /** Whose buildings it goes for. */
  readonly target: PlayerId;
  /** Where it comes from (spawned in a loose block round it). */
  readonly from: Vec2;
  readonly units: readonly UnitKind[];
  /** Its first goal (an attack-move target); then the nearest reachable building, the hall last. */
  readonly goal: Vec2;
  /** The units once spawned. */
  spawned: EntityId[] | null;
}

/** How often (ticks) an idle band picks its next target. */
const RETARGET_TICKS = 40;

export function wavesSystem(world: World): void {
  if (world.waves.length === 0) return;
  for (const w of world.waves) {
    if (w.spawned === null) {
      if (world.tick < w.at) continue;
      w.spawned = w.units.map((kind, i) => {
        const u = spawnUnit(world, kind, w.owner, {
          x: w.from.x + ((i % 4) - 1.5) * 1.1,
          z: w.from.z + (Math.floor(i / 4) - 1) * 1.1,
        });
        u.task = { kind: 'attackMove', target: { ...w.goal } };
        return u.id;
      });
      world.events.push({
        type: 'raidLaunched',
        target: w.target,
        wave: 0,
        size: w.units.length,
        from: { ...w.from },
      });
      continue;
    }
    if (world.tick % RETARGET_TICKS !== 0) continue;
    // Standing about: on to the nearest building they can reach (outliers first, the hall last).
    let next: Vec2 | null = null;
    for (const id of w.spawned) {
      const u = world.units.get(id);
      if (!u || u.task.kind !== 'idle') continue;
      if (!next) {
        const open = reachableBuildings(world, w.owner, w.target, u.pos).filter(
          (b) => !b.line && BUILDING_DEFS[b.kind].hp > 0,
        );
        const hall = [...world.buildings.values()].find((b) => b.owner === w.target && b.kind === 'townHall');
        const first = open[0] ?? hall;
        if (!first) return;
        next = { x: first.pos.x, z: first.pos.z };
      }
      u.task = { kind: 'attackMove', target: { ...next } };
      u.path = null;
    }
  }
}
