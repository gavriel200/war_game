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
import { hawksSystem } from './hawks';
import { gatheringSystem } from './systems/gathering';
import { groundWearSystem } from './systems/groundWear';
import { looseGoodsSystem } from './systems/looseGoods';
import { movementSystem } from './systems/movement';
import { productionSystem } from './systems/production';
import { putAwaySystem } from './systems/putAway';
import { postsSystem } from './systems/posts';
import { raidsSystem } from './systems/raids';
import { researchSystem } from './systems/research';
import { retrainingSystem } from './systems/retraining';
import { separationSystem } from './systems/separation';
import type { World } from './world';

export function stepWorld(world: World): void {
  world.events = [];

  for (const unit of world.units.values()) {
    unit.prevPos.x = unit.pos.x;
    unit.prevPos.z = unit.pos.z;
  }

  const commands = world.commandQueue;
  world.commandQueue = [];
  for (const command of commands) applyCommand(world, command);

  movementSystem(world);
  gatheringSystem(world);
  constructionSystem(world);
  putAwaySystem(world);
  forestrySystem(world);
  retrainingSystem(world);
  productionSystem(world);
  researchSystem(world);
  raidsSystem(world);
  alarmSystem(world);
  postsSystem(world);
  hawksSystem(world);
  gateSystem(world);
  combatSystem(world);
  horsesSystem(world);
  separationSystem(world);
  // Last: whatever moved a unit this tick, its body ends up outside every obstacle.
  collisionSystem(world);
  groundWearSystem(world);
  forestSystem(world);
  looseGoodsSystem(world);

  world.tick += 1;
}
