/**
 * The fixed-timestep simulation step. One call = one tick = TICK_SECONDS of game time.
 * System order matters and is part of the deterministic contract.
 */
import { applyCommand } from './commands';
import { collisionSystem } from './systems/collision';
import { combatSystem } from './systems/combat';
import { horsesSystem } from './systems/horses';
import { constructionSystem } from './systems/construction';
import { forestSystem } from './systems/forest';
import { forestrySystem } from './systems/forestry';
import { gateSystem } from './gates';
import { alarmSystem } from './systems/alarm';
import { botsSystem } from './systems/bots';
import { hawksSystem } from './hawks';
import { gatheringSystem } from './systems/gathering';
import { groundWearSystem } from './systems/groundWear';
import { looseGoodsSystem } from './systems/looseGoods';
import { movementSystem } from './systems/movement';
import { productionSystem } from './systems/production';
import { putAwaySystem } from './systems/putAway';
import { postsSystem } from './systems/posts';
import { raidsSystem } from './systems/raids';
import { barbariansSystem } from './barbarians';
import { wavesSystem } from './systems/waves';
import { researchSystem } from './systems/research';
import { retrainingSystem } from './systems/retraining';
import { separationSystem } from './systems/separation';
import type { World } from './world';

/**
 * The systems in the order they run each tick (part of the deterministic
 * contract). Exported so the sim benchmark can time them one by one.
 */
export const SYSTEMS: readonly (readonly [name: string, run: (world: World) => void])[] = [
  ['movement', movementSystem],
  ['gathering', gatheringSystem],
  ['construction', constructionSystem],
  ['putAway', putAwaySystem],
  ['forestry', forestrySystem],
  ['retraining', retrainingSystem],
  ['production', productionSystem],
  ['research', researchSystem],
  ['raids', raidsSystem],
  ['barbarians', barbariansSystem],
  ['waves', wavesSystem],
  ['bots', botsSystem],
  ['alarm', alarmSystem],
  ['posts', postsSystem],
  ['hawks', hawksSystem],
  ['gates', gateSystem],
  ['combat', combatSystem],
  ['horses', horsesSystem],
  ['separation', separationSystem],
  // Last of the movers: whatever moved a unit this tick, its body ends up outside every obstacle.
  ['collision', collisionSystem],
  ['groundWear', groundWearSystem],
  ['forest', forestSystem],
  ['looseGoods', looseGoodsSystem],
];

/** Everything before the systems: last tick's positions kept for interpolation, commands applied. */
export function beginTick(world: World): void {
  world.events = [];

  for (const unit of world.units.values()) {
    unit.prevPos.x = unit.pos.x;
    unit.prevPos.z = unit.pos.z;
  }

  const commands = world.commandQueue;
  world.commandQueue = [];
  for (const command of commands) applyCommand(world, command);
}

export function stepWorld(world: World): void {
  beginTick(world);
  for (const [, run] of SYSTEMS) run(world);
  world.tick += 1;
}
