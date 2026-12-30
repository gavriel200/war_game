/**
 * The model catalog: every visual element exists as a list of variants the
 * user picks from in the Design Lab (lab.html). New options are added as a
 * new `round`; earlier rounds stay for comparison.
 */
export type CatalogCategory =
  | 'townHall'
  | 'townHallLevels'
  | 'workshop'
  | 'storehouse'
  | 'storehouseLevels'
  | 'warehouse'
  | 'forester'
  | 'builderYard'
  | 'sledge'
  | 'militia'
  | 'walls'
  | 'horse'
  | 'ranch'
  | 'gate'
  | 'watchtower'
  | 'trainingYard'
  | 'throwingRange'
  | 'foundations'
  | 'scriptorium'
  | 'guildHall'
  | 'wallwright'
  | 'woodcutters'
  | 'worker'
  | 'miner'
  | 'builder'
  | 'scout'
  | 'hawk'
  | 'trees'
  | 'fallenTrees'
  | 'ruins'
  | 'market'
  | 'barbarianCamp'
  | 'safeHouse'
  | 'warTent'
  | 'mountainRock'
  | 'quarry'
  | 'archer'
  | 'bannerBearer'
  | 'bagpiper'
  | 'shieldMen'
  | 'cart'
  | 'music'
  | 'placeSounds'
  | 'stone'
  | 'gold'
  | 'ground'
  | 'roads'
  | 'fences'
  | 'trenches'
  | 'mountains'
  | 'water'
  | 'rocks'
  | 'flora'
  | 'fog'
  | 'baseFlag'
  | 'farFigures'
  | 'strategicMap'
  | 'hudTheme'
  | 'worldColors'
  | 'peopleStyle'
  | 'motion'
  | 'worldLife'
  | 'cottages'
  | 'stanceMark'
  | 'waitIcon'
  | 'alertBanner'
  | 'attackMarker'
  | 'topicIcon'
  | 'studyDisplay';

/**
 * What a lab card shows for a category's options (the lab can show more than models, user,
 * 2026-12-28: "videos, 3D models doing scheduled stuff, in-game moments, 2D stuff and more"):
 * - `model`: a 3D model on a stand (turn it, inspect it).
 * - `moment`: a scripted 3D moment that plays in a loop with a caption (an order carried out,
 *   a fight, something growing).
 * - `flat`: a 2D piece (an icon, a banner, a panel) played over a mock of the game screen.
 * - `sound`: something heard (a sound board on the card).
 * Any option can also carry a recorded `video`, and a category a `live` link: the real game
 * with that option tried, opened inside the lab.
 */
export type MediaKind = 'model' | 'moment' | 'flat' | 'sound';

export interface VariantMeta {
  /** Stable id stored in design/choices.json. Never rename once published. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Iteration round in which this option was introduced. */
  readonly round: number;
  /** Building level looks: how many levels it shows (3 when not set). */
  readonly levels?: number;
  /** A recorded clip of this option (a path under public/, e.g. '/lab-media/x.webm'): shown instead of a preview. */
  readonly video?: string;
}
