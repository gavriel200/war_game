import './ui/hud.css';
import { loadActiveDesign } from './design/activeDesign';
import { installDevTools, mapLayoutFromUrl } from './game/devTools';
import { Game } from './game/game';
import { playScenarioFromUrl } from './game/scenarioLoader';

const container = document.getElementById('app');
if (!container) throw new Error('#app container missing');

const layout = import.meta.env.DEV ? mapLayoutFromUrl(window.location.search) : undefined;
// ?scenario=hall2 … starts from a town the scripted player built (dev only).
const world = import.meta.env.DEV ? await playScenarioFromUrl(window.location.search, container) : undefined;
const game = new Game(container, await loadActiveDesign(), {
  ...(layout ? { layout } : {}),
  ...(world ? { world } : {}),
});
game.start();

if (import.meta.env.DEV) {
  installDevTools(game);
  // Sent by the dev server when a pick changes in the Design Lab (notes don't count).
  import.meta.hot?.on('design:selection-changed', () => window.location.reload());
}
