/**
 * Dev-only playtest helpers.
 *
 * Console handle, e.g. in the browser console:
 *   game.world.players[0].stockpile.wood = 500
 *   game.issue({ type: 'stop', playerId: 0, unitIds: [...game.world.units.keys()] })
 *   game.loop.paused = true
 *
 * URL options (combine freely):
 *   ?demo=gather   send all workers to chop the nearest tree
 *   ?skip=40       fast-forward 40 seconds of game time before showing
 *   ?cam=-20,12,14 point the camera at x=-20, z=12 from 14 m away
 *   ?select=hall | tree | worker   select something (tree = the one being gathered)
 *   ?nav=1         show the walkability overlay (same as N)
 *   ?map=frontier  play the big map (mountains, river) instead of the starter map
 *                  (read by main.ts, since the map is chosen before the game exists)
 */
import { type MapLayoutId, TICK_RATE } from '../sim/config';
import { findNearestNode } from '../sim/world';
import { stepWorld } from '../sim/simulation';
import { type Game, LOCAL_PLAYER } from './game';

declare global {
  interface Window {
    game?: Game;
  }
}

/** The map layout asked for with `?map=`, if it names one. */
export function mapLayoutFromUrl(search: string): MapLayoutId | undefined {
  const map = new URLSearchParams(search).get('map');
  return map === 'starter' || map === 'frontier' ? map : undefined;
}

export function installDevTools(game: Game): void {
  window.game = game;
  console.warn('[dev] `game` is available in the console (world, issue, loop, selection).');
  applyUrlOptions(game, new URLSearchParams(window.location.search));
}

function applyUrlOptions(game: Game, params: URLSearchParams): void {
  const { world } = game;

  if (params.get('demo') === 'gather') {
    const workers = [...world.units.values()].filter((u) => u.owner === LOCAL_PLAYER);
    const first = workers[0];
    const tree = first && findNearestNode(world, 'wood', first.pos, Infinity);
    if (tree) {
      game.issue({
        type: 'gather',
        playerId: LOCAL_PLAYER,
        unitIds: workers.map((u) => u.id),
        nodeId: tree.id,
      });
      game.selection.selectUnits(workers.map((u) => u.id));
    }
  }

  const skipSeconds = Number(params.get('skip') ?? 0);
  for (let i = 0; i < skipSeconds * TICK_RATE; i++) stepWorld(world);

  const select = params.get('select');
  if (select === 'hall') {
    const hall = [...world.buildings.values()].find((b) => b.owner === LOCAL_PLAYER);
    if (hall) game.selection.selectBuilding(hall.id);
  } else if (select === 'tree') {
    const unit = [...world.units.values()][0];
    const target = unit?.task.kind === 'gather' ? unit.task.nodeId : null;
    const tree = target ?? [...world.nodes.keys()][0];
    if (tree !== undefined) game.selection.selectNode(tree);
  } else if (select === 'worker') {
    const unit = [...world.units.values()].find((u) => u.owner === LOCAL_PLAYER);
    if (unit) game.selection.selectUnits([unit.id]);
  }

  if (params.get('nav') === '1') game.toggleNavOverlay();

  const cam = params.get('cam')?.split(',').map(Number);
  if (cam && cam.length >= 2 && cam.every(Number.isFinite)) {
    game.camera.jumpTo({ x: cam[0] ?? 0, z: cam[1] ?? 0 }, cam[2]);
  }
}
