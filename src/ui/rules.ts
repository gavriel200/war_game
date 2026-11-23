/**
 * The Rules tab's view model: every standing rule the player has and who
 * it is for (user: "you could see all the rules and who they are for"):
 * the forest rules (all woodcutters), the go-home rule for idle villagers,
 * and each guard post and patrol with the soldiers on it.
 */
import type { AlarmMode } from '../sim/types';
import { villagerName } from './names';
import { unitKindName } from './describe';
import { onPost } from '../sim/systems/posts';
import { villageHall } from '../sim/systems/raids';
import { TICK_RATE } from '../sim/config';
import type { PlayerId } from '../sim/types';
import type { World } from '../sim/world';

export interface PostRow {
  id: number;
  kind: 'guard' | 'patrol';
  /** "Guard near the town hall", "Patrol of 3 points". */
  title: string;
  /** Who is on it: "Spearman Aldric, Clubman Wat". */
  who: string;
  unitIds: number[];
}

export interface RulesView {
  /** Raids from the enemy village: on, seconds to the next band, bands so far; village standing. */
  raids: { on: boolean; nextIn: number; wave: number; village: boolean };
  idleHome: boolean;
  /** The alarm bell: the rule, whether it rings now and how many it sent in. */
  alarm: { mode: AlarmMode; ringing: boolean; sheltered: number };
  /** Villagers resting in a town hall now. */
  resting: number;
  posts: PostRow[];
}

export function rulesView(world: World, player: PlayerId): RulesView {
  const p = world.players[player];
  const r = world.raids;
  const raids = {
    on: r.on && r.target === player,
    nextIn: Math.max(0, Math.round((r.next - world.tick) / TICK_RATE)),
    wave: r.wave,
    village: villageHall(world) !== undefined,
  };
  if (!p)
    return {
      raids,
      idleHome: false,
      alarm: { mode: 'off', ringing: false, sheltered: 0 },
      resting: 0,
      posts: [],
    };
  let resting = 0;
  for (const u of world.units.values())
    if (u.owner === player && u.task.kind === 'rest' && u.task.phase === 'inside') resting++;
  const hall = [...world.buildings.values()].find((b) => b.owner === player && b.kind === 'townHall');
  const posts = p.posts.map((post) => {
    const units = onPost(world, post);
    const at = post.points[0] ?? { x: 0, z: 0 };
    const near =
      hall && Math.hypot(at.x - hall.pos.x, at.z - hall.pos.z) < 18
        ? 'near the town hall'
        : `${Math.round(Math.hypot(at.x - (hall?.pos.x ?? 0), at.z - (hall?.pos.z ?? 0)))} m out`;
    return {
      id: post.id,
      kind: post.kind,
      title:
        post.kind === 'guard'
          ? `Guard ${near} · ${post.radius} m round`
          : `Patrol of ${post.points.length} points, from ${near}`,
      who: units.map((u) => `${unitKindName(u.kind)} ${villagerName(u.id, world.seed)}`).join(', '),
      unitIds: units.map((u) => u.id),
    };
  });
  const alarm = { mode: p.alarm, ringing: p.alarmQuiet >= 0, sheltered: p.sheltered.length };
  return { raids, idleHome: p.idleHome, alarm, resting, posts };
}
