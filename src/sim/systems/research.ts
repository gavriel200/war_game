/** Research: a building with a paid topic works on it; when done, the tech is the player's. */
import { secondsToTicks } from '../config';
import { TECH_DEFS } from '../tech';
import { getPlayer, type World } from '../world';

export function researchSystem(world: World): void {
  for (const b of world.buildings.values()) {
    if (!b.research || !b.complete) continue;
    b.research.progress += 1;
    const tech = b.research.tech;
    if (b.research.progress < secondsToTicks(TECH_DEFS[tech].seconds)) continue;
    b.research = null;
    getPlayer(world, b.owner).techs.push(tech);
    world.events.push({ type: 'researchComplete', playerId: b.owner, tech });
  }
}
