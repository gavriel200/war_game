/**
 * The Rules tab's view model: every standing rule the player has and who
 * it is for (user: "you could see all the rules and who they are for"):
 * the forest rules (all woodcutters), the go-home rule for idle villagers,
 * and each guard post and patrol with the soldiers on it.
 */
import { isUnlocked } from '../sim/tech';
import type { AlarmMode } from '../sim/types';
import { villagerName } from './names';
import { unitKindName } from './describe';
import { onPost } from '../sim/systems/posts';
import { villageHall } from '../sim/systems/raids';
import { TICK_RATE } from '../sim/config';
import type { PlayerId } from '../sim/types';
import type { World } from '../sim/world';
import { RAIDS } from '../sim/config';
import { atWar, relationOf } from '../sim/relations';
import { WILD } from '../sim/systems/horses';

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
  /** The alarm bell: the rule, whether it rings now and how many it sent in. */
  /** `learned`: Alarm Bell researched at the War Tent (no bell before). */
  alarm: { mode: AlarmMode; ringing: boolean; sheltered: number; learned: boolean };
  posts: PostRow[];
  /** The other towns: war or peace with each (raiders and the wild herds left out). */
  neighbours: {
    id: PlayerId;
    name: string;
    color: string;
    atWar: boolean;
    allied: boolean;
    offersPeace: boolean;
  }[];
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
      alarm: { mode: 'off', ringing: false, sheltered: 0, learned: false },
      posts: [],
      neighbours: [],
    };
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
  const alarm = {
    mode: p.alarm,
    ringing: p.alarmQuiet >= 0,
    sheltered: p.sheltered.length,
    learned: isUnlocked(world, player, 'alarmBell'),
  };
  const neighbours = world.players
    .filter(
      (o) =>
        o.id !== player &&
        o.name !== RAIDS.name &&
        o.name !== WILD.name &&
        [...world.buildings.values()].some((b) => b.owner === o.id && b.kind === 'townHall'),
    )
    .map((o) => ({
      id: o.id,
      name: o.name,
      color: `#${o.color.toString(16).padStart(6, '0')}`,
      atWar: atWar(world, player, o.id),
      allied: relationOf(world, player, o.id) === 'alliance',
      offersPeace: p.offers.includes(o.id),
    }));
  return { raids, alarm, posts, neighbours };
}
