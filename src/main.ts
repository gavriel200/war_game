import './ui/fonts.css';
import './ui/hud.css';
import { loadActiveDesign } from './design/activeDesign';
import { designWithTrials, installDevTools, mapLayoutFromUrl } from './game/devTools';
import { Game, LOCAL_PLAYER } from './game/game';
import { playScenarioFromUrl } from './game/scenarioLoader';
import { trialWorldFromUrl } from './game/trialLoader';

const container = document.getElementById('app');
if (!container) throw new Error('#app container missing');

const layout = import.meta.env.DEV ? mapLayoutFromUrl(window.location.search) : undefined;
// ?scenario=hall2 … starts from a town the scripted player built (dev only).
// ?trial=<defense>~<attack>&seed=N plays a defense trial (sim/trials) in the real game (dev only).
const world = import.meta.env.DEV
  ? (trialWorldFromUrl(window.location.search) ??
    (await playScenarioFromUrl(window.location.search, container)))
  : undefined;
const picked = await loadActiveDesign();
const design = import.meta.env.DEV ? designWithTrials(picked, window.location.search) : picked;
const game = new Game(container, design, {
  ...(layout ? { layout } : {}),
  ...(world ? { world } : {}),
});
game.start();
// First launch: choose your color, banner and symbol (not on dev/test URLs, which set their own).
if (!world && window.location.search === '') game.greetIfNew();
// Raids are on in a new game (gentle first, growing; the Rules tab turns them off): not in
// jump-in scenarios or demos, which set their own, nor with ?raids= (0: off; 1: dev tools, sooner).
const params = new URLSearchParams(window.location.search);
if (!world && !params.has('demo') && !params.has('raids'))
  game.issue({ type: 'setRaids', playerId: LOCAL_PLAYER, on: true });

if (import.meta.env.DEV) {
  installDevTools(game);
  // Sent by the dev server when a pick changes in the Design Lab (notes don't count).
  import.meta.hot?.on('design:selection-changed', () => window.location.reload());
}
