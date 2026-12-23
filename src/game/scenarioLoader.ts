/**
 * Plays a jump-in scenario (sim/scenarios.ts) before the game starts, with
 * a progress bar over the page: `?scenario=hall2` and the like. The sim runs
 * in short slices so the page stays responsive while it plays.
 */
import { createScenarioPlayer, scenarioDef } from '../sim/scenarios';
import type { World } from '../sim/world';

/** Game seconds played per slice between repaints. */
const SLICE_SECONDS = 15;

export async function playScenarioFromUrl(
  search: string,
  container: HTMLElement,
): Promise<World | undefined> {
  const id = new URLSearchParams(search).get('scenario');
  const def = id ? scenarioDef(id) : undefined;
  if (!def || def.id === 'start') return undefined;
  // A new layout every run (user: "add some randomization between runs of placement"):
  // a random seed unless ?seed=N asks for a particular one (to replay it).
  const asked = Number(new URLSearchParams(search).get('seed'));
  const seed = asked > 0 ? asked : 1 + Math.floor(Math.random() * 99_999);
  console.warn(`[scenario] seed ${seed} (replay with ?seed=${seed})`);
  const player = createScenarioPlayer(def, seed);
  const overlay = document.createElement('div');
  overlay.className = 'scenario-loading';
  overlay.innerHTML = `<div class="scenario-box"><h3>${def.name}</h3><p>${def.description}</p><div class="scenario-track"><span></span></div><small>Playing the Wood Age to get there…</small></div>`;
  container.appendChild(overlay);
  const bar = overlay.querySelector<HTMLElement>('.scenario-track > span');
  while (!player.finished) {
    player.advance(SLICE_SECONDS);
    if (bar) bar.style.width = `${Math.min(100, (player.seconds / Math.max(60, def.minutes * 60)) * 100)}%`;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  overlay.remove();
  return player.world;
}
