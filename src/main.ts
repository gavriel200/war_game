import './ui/hud.css';
import { loadActiveDesign } from './design/activeDesign';
import { installDevTools } from './game/devTools';
import { Game } from './game/game';

const container = document.getElementById('app');
if (!container) throw new Error('#app container missing');

const game = new Game(container, await loadActiveDesign());
game.start();

if (import.meta.env.DEV) {
  installDevTools(game);
  // Sent by the dev server when a pick changes in the Design Lab (notes don't count).
  import.meta.hot?.on('design:selection-changed', () => window.location.reload());
}
