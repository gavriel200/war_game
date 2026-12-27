import './ui/fonts.css';
import { loadRaidChoice } from './ui/raidChoice';
import './ui/hud.css';
import { loadActiveDesign } from './design/activeDesign';
import { designWithTrials, installDevTools, mapLayoutFromUrl } from './game/devTools';
import { Game, LOCAL_PLAYER } from './game/game';
import { startMusicOnInput } from './ui/music';
import { playScenarioFromUrl } from './game/scenarioLoader';
import { trialWorldFromUrl } from './game/trialLoader';
import type { MapLayoutId } from './sim/config';
import { addRivalTown } from './sim/rivals';
import { createScenario } from './sim/scenario';
import type { World } from './sim/world';
import { loadWorld } from './sim/save';
import { readSave, takePendingLoad } from './game/saves';

const container = document.getElementById('app');
if (!container) throw new Error('#app container missing');

const layout = import.meta.env.DEV ? mapLayoutFromUrl(window.location.search) : undefined;
// Load game (game/saves.ts): the page reloads into the chosen save.
const saved = await savedGame();
// ?scenario=hall2 … starts from a town the scripted player built (dev only).
// ?trial=<defense>~<attack>&seed=N plays a defense trial (sim/trials) in the real game (dev only).
const world =
  saved?.world ??
  (import.meta.env.DEV
    ? (trialWorldFromUrl(window.location.search) ??
      (await playScenarioFromUrl(window.location.search, container)) ??
      rivalsWorldFromUrl(window.location.search, layout))
    : undefined);
const picked = await loadActiveDesign();
const design = import.meta.env.DEV ? designWithTrials(picked, window.location.search) : picked;
// A new game founds the town from one worker (user, 2026-12-26); ?start=settled (and the demos)
// begin with the hall built, a Wood Store and three workers.
const startParams = new URLSearchParams(window.location.search);
const settled = startParams.get('start') === 'settled' || startParams.has('demo');
const game = new Game(container, design, {
  ...(layout ? { layout } : {}),
  ...(world ? { world } : {}),
  start: settled ? 'settled' : 'founding',
});
game.start();
if (saved) game.restoreSaved(saved.extra);
// Background music, from the first click or key (browsers allow sound only after one).
startMusicOnInput();
// First launch: choose your color, banner and symbol (not on dev/test URLs, which set their own).
if (!world && window.location.search === '') game.greetIfNew();
// Raids are on in a new game (gentle first, growing; the Rules tab turns them off): not in
// jump-in scenarios or demos, which set their own, nor with ?raids= (0: off; 1: dev tools, sooner).
const params = new URLSearchParams(window.location.search);
// When the first band comes is the New Game page's choice (Off, Early, Normal, Late).
const raidChoice = loadRaidChoice();
if (!world && !params.has('demo') && !params.has('raids') && raidChoice !== 'off')
  game.issue({ type: 'setRaids', playerId: LOCAL_PLAYER, on: true, timing: raidChoice });

if (import.meta.env.DEV) {
  installDevTools(game);
  // Sent by the dev server when a pick changes in the Design Lab (notes don't count).
  import.meta.hot?.on('design:selection-changed', () => window.location.reload());
}

/** The save to start from, if Load game asked for one (null if none, or it can't be read). */
async function savedGame(): Promise<{ world: World; extra: Record<string, unknown> } | null> {
  const id = takePendingLoad();
  if (!id) return null;
  try {
    const text = await readSave(id);
    return text ? loadWorld(text) : null;
  } catch {
    return null;
  }
}

/**
 * ?rivals=N (dev): a new game with N rival towns played by the brain (sim/rivals.ts), on the
 * Highlands unless ?map= says otherwise.
 */
function rivalsWorldFromUrl(search: string, map: MapLayoutId | undefined): World | undefined {
  const n = Number(new URLSearchParams(search).get('rivals') ?? 0);
  if (!(n > 0)) return undefined;
  const w = createScenario(map ?? 'highlands', 1);
  for (let i = 0; i < Math.min(4, n); i++) addRivalTown(w);
  return w;
}
