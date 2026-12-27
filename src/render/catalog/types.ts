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
  | 'cottages';

export interface VariantMeta {
  /** Stable id stored in design/choices.json. Never rename once published. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Iteration round in which this option was introduced. */
  readonly round: number;
  /** Building level looks: how many levels it shows (3 when not set). */
  readonly levels?: number;
}
