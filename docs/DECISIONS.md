# Decision log

Short records of significant choices. Newest at the bottom. Format: context →
decision → consequences.

## 001: Web stack (TypeScript + Three.js + Vite)

- **Context:** Large-scale real-time strategy game; development is heavily
  AI-assisted. Editor-centric engines (Unity/Unreal) are hard to drive from code.
- **Decision:** Browser game in TypeScript with Three.js (WebGL), Vite, Vitest.
- **Consequences:** Fast iteration, everything is text/code, easy sharing.
  Performance ceiling handled by architecture (sim LOD, workers, typed arrays,
  WASM for hot loops). Desktop distribution later via Tauri/Electron.

## 002: Deterministic fixed-timestep simulation, separate from rendering

- **Context:** Need save/load, replays, game speed control, testable
  mechanics, and the option of multiplayer.
- **Decision:** Pure `sim/` layer stepping at 20 Hz; seeded RNG; Commands as
  the only input; render interpolates.
- **Consequences:** Mechanics are unit-testable headlessly. Strict rules on
  sim code (no wall clock, no Math.random, no trig in state math). Cheap now,
  very expensive to retrofit later.

## 003: Plain-data World with Maps, not a full ECS library (yet)

- **Context:** Few entity types so far; readability matters most early.
- **Decision:** Typed entity interfaces in `Map<EntityId, T>`, systems as
  plain functions over the World.
- **Consequences:** Simple and readable. When profiling shows need, hot
  components migrate to struct-of-arrays without changing the Command boundary.

## 004: WebGL renderer first, WebGPU later

- **Context:** WebGPU is broadly available but WebGLRenderer is the most
  mature Three.js path.
- **Decision:** Start with `WebGLRenderer`; revisit when we need compute
  (e.g. GPU grass, massive instancing).
- **Consequences:** Stable baseline; migration is localized to `render/`.

## 005: Data-driven definitions for units, buildings, resource nodes

- **Context:** The game will have a deep research and progression tree that
  upgrades many stats.
- **Decision:** `UNIT_DEFS`, `BUILDING_DEFS`, `RESOURCE_NODE_DEFS` in
  `sim/config.ts`; entities store only their kind plus dynamic state.
- **Consequences:** Upgrades become modifiers over defs (per player) rather
  than per-entity edits.

## 007: The user picks every look, via a Design Lab

- **Context:** The user wants to choose the style of each element from
  several options, leave notes, and iterate until it's perfect.
- **Decision:** A model catalog (`render/catalog/`) with variants per
  category and rounds; a separate page (`lab.html`) renders them live in 3D;
  choices + notes save to `design/choices.json` through a dev-server
  endpoint; the game renders whatever is chosen (`ActiveDesign`).
- **Consequences:** Options-first is a standing rule for new visuals (see
  `docs/DESIGN_WORKFLOW.md`). Choices are versioned in git. Render code takes
  styles as parameters instead of hard-coding them.

## 008: Anatomical human rig with data-driven keyframes

- **Context:** The user wanted more human-accurate workers with a realistic
  chop and walk; the first rig had only hips/shoulders.
- **Decision:** 13-joint rig (`models/humanRig.ts`, 14 since the spine
  got a chest joint: see the 2026-11-15 note below), outfits as data
  (`models/humanBody.ts`), poses as keyframe tables with easing and
  left/right mirroring (`models/humanAnimation.ts`). Chop impact is at t = 0/1
  so it lands exactly on the sim's harvest tick.
- **Consequences:** New characters are mostly outfit data. Soldiers etc. can
  reuse the rig and add clips. No skinned meshes or external animation files.
- **2026-11-15:** Two-part spine (`torso` = waist, `chest` = upper back;
  shoulders and neck ride on the chest). Bends and twists are spread over
  both via `spine()` in the keyframes, so the back curves instead of hinging
  at the belt. Clothing above the chest joint attaches to the chest.

## 009: Terraced terrain for visible "levels"

- **Context:** The user wanted the ground to show different levels.
- **Decision:** The sim height field adds mid-size mounds and soft terraces
  (flat shelves joined by steeper banks) on hills and valleys; the start area
  stays flat. Rendering colors steep banks and creases per ground style.
- **Consequences:** Terrain shape is shared by all ground styles (it's sim
  data). Units still walk straight; height affects visuals only for now.

## 010: Terrain shading in mesh space, real terrain shadows, walkability drawn from the nav rule

- **Context:** Faceted mountain rock slid over the surface in the lab's
  turntable, looked randomly dark ("shadows should be from the light"), and
  the user asked to make walkable ground easier to read.
- **Decision:** The terrain shader samples texture, facets and snow in mesh
  space. Facet tilts stay along the surface, so light and shade follow the
  sun. The terrain casts shadows (`shadowSide = BackSide`, so sunlit slopes
  can't shadow themselves). Ground styles may mark unwalkable ground; the
  render uses the same slope rule as the nav grid (`NAV.maxSlope`, heights
  one nav cell apart), so the drawn border matches where units stop.
- **Consequences:** Changing `NAV.maxSlope` moves the drawn border too. The
  sim stays the source of truth; render only mirrors its rule.

## 011: Mountains as their own low-poly rock mesh (render only)

- **Context:** The user loved the stone deposit preview's cliff (real
  low-poly geometry) and wanted the mountains to look like it. Shading or
  carving the smooth terrain mesh read as noise or streaks at mountain scale.
- **Decision:** Mountain styles with `carve` get one flat-shaded mesh per
  massif (`render/mountainRock.ts`), built like the lab's rock face: ledges,
  crags, chips, per-face colors, outcrop boulders. It sits on the terrain and
  sinks under the grass where the rock ends. The sim's height field is
  unchanged.
- **Consequences:** On steep (unwalkable) rock the visible surface can be up
  to ~2 m off the sim height; carving is lighter where units can walk. The
  walkability overlay hides the rock so it shows the real sim ground.

## 012: Start small: a tiny starter map; the big map stays as a layout

- **Context:** The big map (mountains, river, fords, several stone areas)
  grew ahead of the core loop. The user asked to step back to the simplest
  possible start: a super small map with the base, 3 workers, some wood and
  some stone, and to come back to mountains later.
- **Decision:** Map size and features are a data-driven layout
  (`MAP_LAYOUTS` in `sim/config.ts`) carried by the `TerrainSpec`
  (`playableHalfSize`, `river: RiverSpec | null`, massif count). The game
  starts on `starter` (48 m square, no mountains or river); `frontier` is
  the old map, kept with its scenario (`frontierScenario.ts`), tests, and
  Design Lab previews, playable with `?map=frontier`.
- **Consequences:** Nothing reads a global map size any more: nav grid,
  camera bounds/zoom limit, minimap and decoration density all follow the
  world's spec. Mountain/river code is untouched and still tested, so
  bringing them back is a layout switch.

## 013: Footprints are the one source of "solid": grid for planning, exact shapes for bodies

- **Context:** Units walked through trees, and around the hall's circle
  rather than its walls (the hall is a rectangle with a porch and a
  woodpile). The user asked for a clean rule that works for every element.
- **Decision:** Every building and resource def has a `footprint` (a few
  circles and axis-aligned rectangles, matched to the chosen model). Three
  things read it: the nav grid blocks cells closer than `NAV.clearance` (the
  largest unit radius) to it, so A* can route unit centers as points;
  `collisionSystem` pushes bodies out of the exact shapes each tick (the
  grid is only cell-accurate); and interactions measure reach from its edge
  (`approach` walks to a stand point on the near side). Cells are 0.5 m so
  the gaps between trees stay open; slopes are still measured over 1 m
  (`NAV.slopeStep`), so cliffs didn't move.
- **Consequences:** A new building or resource only needs a footprint to
  block, collide and be usable correctly. Changing a model's size means
  updating its footprint. Rotated buildings will need a rotation on the
  footprint. A unit can stand in a grid-blocked cell right against a wall;
  pathing handles a blocked start cell.

## 014: Economy: specialists by retraining, buildings placed then built

- **Context:** The user asked for workers that only chop wood, a mining
  workshop built with wood where a worker trains (over time) into a miner
  who mines stone and gold, gold to buy more workers, buildings from a tab,
  and a smaller UI.
- **Decision:** Unit kinds are data (`UNIT_DEFS[*].gathers`, `builds`).
  Buildings declare what they produce: `trains` (paid when ordered, queued,
  appear at the door: workers at the town hall) and `retrains` (a unit walks
  in, is hidden while inside, comes out changed: worker → miner). A unit's
  `kind` is mutable so it keeps its id and name across retraining. Placing a
  building pays its cost and creates a construction site (`complete: false`,
  no drop-off or storage yet) that builders finish; every builder adds one
  tick of work per tick. `checkPlacement` is shared by the command and the UI
  preview. Who builds / who goes to train, when the player didn't pick, is a
  UI convenience in `input/orders.ts` (the commands always name units).
- **Consequences:** New buildings and units are mostly config. The
  construction look is generic (model revealed by a clipping plane, ghost,
  bar) until the user wants options for it. Builders reuse the chop swing.

## 015: Resources live in buildings; costs are hauled to sites

- **Context:** The user wanted materials carried from where they are kept
  to construction sites, and storehouses for chosen resources.
- **Decision:** Each building has a `store`; the player's totals, capacity,
  paying and refunds are computed from stores (`sim/storage.ts`). Sites are
  blueprints; builders fetch and deliver their cost. Training and research
  still pay instantly from storage (no hauling) to keep them simple.
- **Consequences:** No double bookkeeping. Tests read/write resources
  through a `stockpile` view over stores.

## 016: Research as data-driven modifiers

- **Decision:** Techs (`sim/tech.ts`) are data with effects: unit stat
  multipliers, storage/population bonuses, unlocks. Systems read stats only
  through `unitStat()` etc., never raw defs.
- **Consequences:** New techs are config. Stats are computed on demand
  (fine at this scale; cache per player if it shows up in profiles).

## 017: Ground as a grid layer; route modes in the pathfinder

- **Decision:** Roads, worn paths and trenches are one byte per nav cell
  (`world.ground`) multiplying the cell's movement cost; fences add
  blockers. A* has 'fastest' (real costs, heuristic × cheapest cell so it
  stays admissible, cost-aware smoothing) and 'direct' (all open cells
  equal). Line structures reuse the building pipeline and turn into ground
  when finished. Rendering is one overlay texture with a procedural shader.
- **Consequences:** Cheap to store and draw; any new surface is a config
  row. Line sites have per-instance footprint/cost (`footprintOf`/`siteCost`).

## 018: Living world on slow timers

- **Decision:** Wear (paths) and forest seeding run every 2–5 s with integer
  math and the world RNG; per tick only a counter per moving unit.
- **Consequences:** Deterministic and cheap; full scans are fine for the
  starter map and should become region-based for big maps.

## 019: Resource areas found on demand

- **Context:** The user wanted workers to keep working "the area" they were
  sent to (a forest that grows with its trees) until nothing is left.
- **Decision:** An area is the nodes of one resource linked within
  `RESOURCE_AREA.link` (4 m), found by a flood fill when a gatherer needs a
  new node (`sim/areas.ts`). Nothing is stored, so areas never go stale as
  trees seed, grow or get cut.
- **Consequences:** O(n²) per lookup; fine at our node counts (lookups are
  rare). Use a spatial grid when maps get big.

## 020: Research needs a scholar; the town hall has levels

- **Context:** The user wanted research to need a worker and the hall's
  upgrades to gate (and hide) research.
- **Decision:** A `study` task takes a worker inside the hall (hidden like
  a trainee); research only advances while one is inside, then they resume
  their job (`resumeWork`, shared with builders). Buildings have `level`
  and data-driven `levels` (cost, time, population); techs have
  `hallLevel`. One level short shows as locked, further is hidden.
- **Consequences:** The UI picks the scholar (like builders), the command
  names it. Level looks for the hall are a later lab round.

## 021: Loose goods are resource nodes

- **Context:** The user wanted trees to give nothing until felled, then
  lie on the ground to be carried off (and cleared before more is cut), and
  goods to stay on the ground for a while when storage is full.
- **Decision:** A felled tree is the same node with `felled: true` (stops
  blocking and growing); dropped loads and demolition leftovers are pile
  nodes (`woodPile`/`stonePile`/`goldPile`, def `loose`). Both rot after
  lying untouched (`idleTicks`, `LOOSE_GOODS`). `pickGatherTarget` is the
  one place that decides what a gatherer takes next: loose goods first,
  then standing nodes, sparing young trees and seed trees.
- **Consequences:** Gathering, selection, areas, the minimap and views all
  work with loose goods without new code paths. Builders don't fetch from
  piles yet.

## 022: Generic player stats; one dismantle path

- **Context:** Demolishing should give back half the cost, and research
  should raise that. More such per-player bonuses will come.
- **Decision:** `TechEffect` gained `playerStat` (base values in
  `PLAYER_STATS`, read with `playerStat()`). `sim/dismantle.ts` removes a
  building with its contents: a share of the invested cost, its store and
  paid orders go to storage with room, the rest lies as piles; units
  inside come out.
- **Consequences:** New per-player bonuses are config only. Combat can
  destroy buildings through the same path with share 0.

## 023: Pacing is tested with a scripted opening

- **Context:** The user wanted progression that's neither too fast nor
  too slow, at the base-game stage before armies.
- **Decision:** `sim/ai/openingBot.ts` plays the starter map with Commands
  only (a fixed build order); `sim/pacing.test.ts` runs it on two seeds and
  checks the key moments land in target windows (GAME_DESIGN "Pacing").
- **Consequences:** Balance changes that shift the opening fail a test
  instead of going unnoticed. The bot is the seed of the M3 AI players.

## 024: Ground wear is drawn graded; towns grow into their ground

- **Context:** The user wanted more natural ground around buildings and
  along walked routes, spreading up to a limit and improving over time.
- **Decision:** The wear counter itself is drawn (trampled grass → path →
  packed earth) and repainted on `ground.wearVersion`. Town wear around a
  building reaches further as it ages (`completedTick`), neighbouring
  buildings wear light lanes, busy paths widen a little; wear is capped.
- **Consequences:** One repaint of the overlay texture every 2 s (cheap at
  our map sizes); lanes are O(buildings²) per period.

## 025: Trench walls are their own nav layer

- **Context:** The user wanted movement in, along and out of trenches to
  make sense, and stakes to be an upgrade.
- **Decision:** A trench's cells are its floor (cost ×1.3); a band just
  outside them is its wall, written into `NavGrid.climbFactor` (×7, ×1.5
  with Staked Trenches via `playerStat` trenchClimb). A separate layer, so
  worn paths and roads there don't erase it. Costs are written when a
  trench is finished and after research (`sim/trenches.ts`).
- **Consequences:** A* weighs climbing against walking around or along the
  floor. Structures now carry an `owner` (whose research applies).

## 026: Research slots per building

- **Context:** The user wanted a research building where more topics can
  be studied at once, starting with one extra and growing with upgrades.
- **Decision:** `Building.research` is a list of slots; how many a building
  holds comes from `researchSlots` (def + levels). Each topic needs its own
  scholar inside; extra scholars come out. The Scriptorium is just another
  building with `researches` and levels that add slots.
- **Consequences:** The Research menu picks the first building with a free
  slot (hall first). Cancelling names the topic.

## 027: Foresters work; forests rest by the player's rules

- **Context:** The lodge should need a worker who waters trees, and the
  player should set how many trees to leave and when to come back.
- **Decision:** A `tend` task (systems/forestry.ts) plants or waters around
  the lodge; watering boosts one tree for a while (`ResourceNode.watered`).
  `Player.forestRules` {keep, resumeAt}: a forest cut down to `keep` mature
  trees is marked resting on its trees (`ResourceNode.resting`) until it
  has `resumeAt` again, checked on the forest's slow timer.
- **Consequences:** No per-area state to keep in sync: resting lives on the
  trees, and areas are still found on demand.

## 028: Felling is the work; fallen wood is picked up

- **Context:** Cutting up a felled tree felt like chopping twice, and
  woodcutters went on to fell the next tree with a part load in hand.
- **Decision:** Felling takes longer (mature 20 s); a felled tree counts as
  loose goods for harvest speed and animation (pick-up, like a pile). A
  gatherer whose target is a standing tree and who carries anything goes to
  a store first. A `putDown` command drops a load where the unit stands.
  Research times doubled, building and upgrade times up by ~70–80%.
- **Consequences:** The opening is about a minute slower but inside its
  pacing windows. `chopLow` stays in the animation set, unused for now.

## 029: Level looks are dressings on the chosen model; the hall reserves its growing room

- **Context:** Upgraded buildings should look upgraded, with options to
  pick from, without redoing the approved base models. The hall fills its
  footprint, and a footprint that grows on upgrade could overlap whatever
  was built next to it meanwhile.
- **Decision:** A level look (`LevelStyle`, `render/catalog/levelKit.ts`)
  is a group of pieces added to the chosen model and switched by
  `setLevel(level, upgrading)`; categories Town Hall Growth and Storehouse
  Growth hold them. Scriptorium round 2 towers carry their levels in the
  model (`ScriptoriumModel.setLevel`). The hall's footprint includes a
  growing room east of it from the start (shown as a staked plot at level
  I); stores and towers grow up, never out.
- **Consequences:** No sim change on upgrade. Level looks are fitted to one
  base model each (Log Longhall · Carved, Palisade Yard · Detailed): picking
  another base later means new level options. The starting Wood Store moved
  to +7.4 m and the hall's woodpile to its west side.

## 030: Learners and upgrade builders are sent by hand

- **Context:** The user wanted research and building upgrades to need a worker sent manually.
- **Decision:** Nobody studies by themselves. Learners share a building's topics in turn; more learners go faster with a table (1, 1.7, 2.2, 2.5×) and practice adds up to 50% (`Unit.studied`). An upgrade is a site on a finished building: `siteCost`/`buildTicks`/`siteProgress` give the next level's materials and work, so construction builds it unchanged.
- **Consequences:** Upgrades aren't paid up front; cancel returns what was delivered. UI hints ("send learners", "send builders") replace the old auto-send.

## 031: Research by field, at its own building; five wood-first levels

- **Context:** "Buildings for research of each thing instead of a tree in the middle"; more than three levels, wood first.
- **Decision:** `TechDef.branch` names a field and `BRANCHES` the building that studies it. Every building gets five levels from `woodFirstLevels`, unlocked for all buildings by Builder's Yard topics (Joinery … Stonecraft).
- **Consequences:** The hall's levels still gate research tiers. Level looks exist for the hall, stores, scriptorium round 4 and watchtowers; other buildings look the same at every level for now.

## 032: Pacing is measured by a bot that plays the whole era

- **Context:** About an hour in the Wood Age, checked by simulation.
- **Decision:** `sim/ai/woodAgeBot.ts` plays with Commands; `pacing.test.ts` holds its milestones to windows (hall IV ~45 min for the bot; a person ×1.3–1.5). The same bot builds the jump-in scenarios.
- **Consequences:** The pacing test takes ~30 s (one seed; `PACING_FULL=1` plays three).

## 033: Combat is deterministic: hits rolled on the world Rng, damage at once

- **Context:** Militia with ranged aim and a downhill bonus, in a lockstep-friendly sim.
- **Decision:** Ranged hit chance falls linearly from 95% (up to 40% of reach) to 35% at the end; reach × (1 + clamp(drop × 5%, −15%, +30%)); the roll uses `world.rng`. Damage applies on release; missiles are a SimEvent for the view only.
- **Consequences:** Towers reuse the same rule with the tower's height. No projectile entities in the sim.

## 034: Walls are line tiers; gates are a nav layer

- **Context:** Fence levels up to a stone wall, wood first; gates.
- **Decision:** Each wall tier is a line building with its own surface (`WALL_TIERS`); laying a better one over a lesser one is half price and replaces its segments. A gate writes `NavGrid.gates`, which makes `cellCost` ignore blockers there. Walls use a blocking band (`lineBand`) for every cell question, fixing narrow fences that covered no cells.
- **Consequences:** Gates open walls to everyone until there are enemy paths; buildings can't rotate yet, so gates fit east–west walls.

## 035: Horses are units of a Wild player and a count on ranches

- **Context:** Herds walking around, caught by a ranch worker, breeding, spent as a resource.
- **Decision:** Wild horses are units (kind 'horse', owner Wild) grazing with straight short steps; caught horses become `Building.horses` (+ `foals`), not units. Options can cost `horses` (fits, retrains).
- **Consequences:** Combat ignores horses. Herds are added by `createScenario`/scenarios, not `createStartingScenario` (tests keep a plain world).

## 036: Sledge tiers are a player stat; research can need its building's level

- **Context:** Sledges should improve with research (to a wheeled cart), and the Builder's Yard's levels should open more to study.
- **Decision:** `PLAYER_STATS.sledgeTier` (raised by Box Sledges and Wheeled Carts) picks the row of `SLEDGE_TIERS`; `gearDef` reads it, so every sledge in use is refitted as the research lands and `Gear` stays `'sledge'`. `TechDef.buildingLevel` makes a topic wait for its own research building at that level (state `needsBuilding`, shown as "Builder's Yard II"). Only new topics use it; the existing level topics keep their place, so the Wood Age bot and pacing don't change.
- **Consequences:** The look follows the stat (`SledgeModel.setTier`). The militia halls' drill show reads `traineesAt` (feedback only, not logic).

## 037: Buildings store damage, not health; walls are breached, not killed

- **Context:** "Each building and unit should have health"; raids need walls that matter.
- **Decision:** `Building.damage` with health computed (`buildingMaxHp`: def hp, +40% a level, a share for sites), so levels and construction never need syncing. Walls stay ground: a `BreachTask` piles damage on a `Structure` segment and opens a 2.4 m hole (split segment, cleared cells). Gates shut (leave the nav grid) while enemy fighters are near, so walls keep raiders out without per-player pathing.
- **Consequences:** Friendly units can't pass a shut gate during a fight. Repair is work only (no materials).

## 038: Each unit kind has room at its own building

- **Context:** "The max number of each type should be based on a specific building for that type."
- **Decision:** `HOUSED_BY` maps kinds to buildings; room = def population + levels per building of the kind. A unit counts as what it will become while retraining.
- **Consequences:** Specialists no longer take workers' housing; the town grows by building halls. The top bar shows the total.

## 039: Standing orders are player data with their soldiers

- **Context:** Guard and patrol rules, "and see all the rules and who they are for".
- **Decision:** `Player.posts` holds each post (guard spot or patrol points, radius, unit ids); soldiers carry `guard`/`patrol` tasks pointing at it and return to it after fights (`resume`). Any other order takes a soldier off (pruned every second). Idle villagers going home was a player rule too (`idleHome`); removed on 2026-12-25 at the user's request (the hall shelter is now only for the alarm bell).
- **Consequences:** The Rules tab is a view of player data, no UI-side state.

## 040: The enemy is a village on the map; raids are world state

- **Context:** "An option where attackers come every now and then"; "a bigger map with an enemy village".
- **Decision:** The starter map has a flattened camp; `addEnemyVillage` (outside `createStartingScenario`, like herds) builds the raiders' village from ordinary buildings and units. `World.raids` (on, target, next tick, wave) drives `raidsSystem`; timings use `world.rng`. Outer forests are placed after the near map so its seeded layout didn't move.
- **Consequences:** Raids end when the village hall falls. An AI player (M3) can replace the raid timer later.

## 041: The scripted town is planned by pure helpers

- **Context:** Stores far from town, a lodge away from the woods, no walls, roads or towers in the simulation.
- **Decision:** `sim/ai/townPlanner.ts` returns spots and lines (stores on the town edge toward their grove, ≤24 m from the hall; the lodge at a forest's edge; roads along the path finder's route cut to corners; a wall rectangle with gates north and south; trenches and towers toward the enemy); the bot turns them into Commands. No trig in it (dot products), so it stays deterministic everywhere.
- **Consequences:** Defenses only start from hall III so the economy pacing holds.

## 042: Models stay many-part; the renderer merges them

- **Context:** "Work on performance… many units and buildings and animations." On the target laptop the siege town ran at 18 fps with 6,200 draw calls while the sim took 2 ms: a storehouse was 546 meshes, a worker 80.
- **Decision:** The catalog keeps building models from small parts (easy to make options, animate and toggle). `render/batching/AutoBatch` watches each unit and building view and merges still parts into one mesh per material kind (colors into vertex colors), discovering what moves by itself; units use skin mode (one skinned mesh, joints as bones). Merged geometry is cached by content so identical models share buffers. `?batch=0` compares.
- **Consequences:** Nothing in the catalog or the lab changes. A part that moves without being a joint becomes live after two moves (one extra draw). Next for big armies: one instanced draw per unit type, animation LOD.

## 043: Sim neighbor queries use a per-tick spatial grid

- **Context:** Collision (units × obstacles) and separation (all pairs) took 28 of 41 ms per tick at ~800 units.
- **Decision:** `sim/core/spatialGrid.ts`: a bucket grid rebuilt from the World every tick (never stored in it), queries return candidates in index order so results match the old full scans exactly (checked by checksum).
- **Consequences:** Determinism untouched; 831 units: 14 ms per tick, pathfinding now the main cost.

## 044: Path search knows cut-off goals from nav regions

- **Context:** A siege with 300 extra units ran at 6 fps: 78% of the frame was A* from raiders chasing people behind walls and marching on a hall inside them. A search whose goal is cut off visits every reachable cell before giving up (~10 ms each).
- **Decision:** `sim/nav/regions.ts` labels connected regions per player (gates open only to their owner), derived from the grid and rebuilt lazily when the new `NavGrid.version` moves (blockers and gates are written only through `addBlocker` / `setGateCell`). A cut-off goal is known up front; the search aims at the nearest reachable cell, with the walker's own distance weighed in at half (near side of a wall). Reachable goals search exactly as before. Units also remember a failed spot for 3 s, and a chase that can't reach breaks through the nearest enemy gate or wall, else drops the target.
- **Consequences:** Siege break-in 36 → 2.9 ms per tick. The version counter is also what flow fields need later.

## 045: Far units are drawn as an instanced crowd, in a picked look

- **Context:** "Use more simple models when zooming out." At max zoom people were 690k triangles (drawn twice with shadows) and ~600 draws for figures ~10 px tall.
- **Decision:** Past a distance from the camera (55 m on High) a unit's full view hides (kept for picking, matrices frozen) and the unit becomes an instance of a tiny per-role figure (`render/farCrowd.ts`, `catalog/farFigures.ts`): two instanced meshes per role, painted and team-tinted. Selected, hovered and hawk-up units stay full. The look is a lab pick; until it's made the game keeps full models.
- **Consequences:** Max zoom 21 → 36 fps. Far figures don't animate (they turn and slide); fine at that size.

## 046: Graphics presets, measured; the canvas has no MSAA

- **Context:** On the laptop, zoomed out, the GPU's limit was the 4× MSAA half-float frame buffer of the highlighter's composer (off: 36 → 60 fps); shadow map size didn't matter. The canvas had MSAA too, though it only ever shows one full-screen quad.
- **Decision:** Canvas antialiasing off. Presets in `game/graphicsQuality.ts` (Dev tab, remembered, `?gfx=`): High (the picked look, default), Medium (2×, 8-bit buffer, far figures from 42 m), Low (no MSAA, 85 % resolution, far figures from 32 m).
- **Consequences:** High is unchanged to the eye. The presets live in the Dev tab until there's a settings menu.

## 047: The strategic map is a second view the input controller can ask

- **Context:** "Allow a full zoomout for topdown view with simple 2d showing the map."
- **Decision:** `ui/strategicMap.ts` paints the world on a 2D canvas over the 3D one (`ui/mapPainter.ts`, look picked in the lab: `catalog/mapStyles.ts`). It implements `PickSource` (what is under a screen point), and the input controller swaps to it while the map is open, so selection, box-select and every right-click order are the same code in both views. The 3D scene is neither posed nor drawn meanwhile.
- **Consequences:** Placing buildings still wants the 3D view (no ghost on the map). The map is also the cheapest view (2 ms a frame with 640 units).

## 048: The selection panel draws the real model; outlines draw only their targets

- **Context:** "Make sure everything from selected character to UI and UX and menus is far better." Portraits were three hand-drawn SVGs (soldiers wore the worker's). Measuring showed selecting anything halved the frame rate: three.js's OutlinePass redraws the whole scene twice.
- **Decision:** `render/portrait.ts` renders the selected unit/building again (its objects on a portrait layer) into the canvas patch under the panel and copies it, same frame, into the panel's portrait canvas. `render/selectionOutline.ts` draws only the targets (outline layer) into a half-size mask and traces its edge in one quad. HUD colors are variables; themes (`catalog/hudThemes.ts`) are lab options.
- **Consequences:** The outline no longer tints occluded parts in team color (it shows through everything). Portrait framing uses known sizes (units ~1.8 m, buildings by radius and level), not mesh bounds (merged meshes store parts per joint).

## 049: The enemy village has a commander; the town has a war council

- **Context:** "Check more logic for AI simulations and enemies' strategy: self-building, guarding, attacking." Raids marched each wave straight at the town hall; the scripted town only posted guards.
- **Decision:** `systems/raids.ts` keeps producing waves on its timer but a commander (in the sim, deterministic, state in `World.raids`) musters them, raids buildings reachable without a wall first (nav regions), turns everyone at home out against intruders, calls a raid back when home is outmatched and falls back to regroup at 35 % worth. Shared reads live in `ai/military.ts`. The scripted town's `warCouncil` meets raids with its reserve, repairs after, and (offense towns, the Assault scenario) grows its army and strikes when 2× the village's home worth, towers ×3.
- **Consequences:** Measured headless: the Assault town burns the village at ~54 min. Found and fixed an old deadlock (posted clubmen never retrained into slingers). Open question for the user: first raid at 10 min vs soldiers at ~36 min.

## 050: Defenses are studied at their own building

- **Context:** The Builder's Yard held every building topic plus all the defenses; the user agreed to "a defenses building" and to merging the duplicate small bonuses.
- **Decision:** The Wallwright's Yard (unlocked by a Town Hall topic at hall II) takes Fences, Palisades, Wall-walks, Gates, Watchtowers, Trenches and Staked Trenches. Loggers' Paths merged into Felling Saws; Guild Tools' build bonus into Master Builders (+50 %). The scripted town builds the yard from hall III (at II it held up Quarrying past its pacing window).
- **Consequences:** Sawpits still a build-speed topic; the review's "buildings cost 10 % less wood" needs a cost effect first.

## 051: Woodcutting is studied apart from the forester's work

- **Context:** The Forester's Lodge both researched woodcutting and tended the woods (planting,
  watering). User, 2026-11-25: "the wood research building and the building that helps wood grow
  shouldn't be the same building".
- **Decision:** A new Woodcutters' Hall (80 wood, from the start) holds the woodcraft topics (Sharp
  Axes, Felling Saws, Sawpits at its level II). The lodge no longer researches; it costs 60 wood and
  its levels keep 4 more trees in range each (`ForestryDef.perLevelTrees`). The scripted town builds
  the hall first (milestone `woodHall`, same window) and the lodge at hall III, when it sends a forester.
- **Consequences:** Four hall looks wait in the lab (Axe House shows until one is picked). The
  lodge's range stays fixed, so its ring never needs rebuilding.

## 006: Single-player against AI first; keep the multiplayer door open

- **Context:** Multiplayer is undecided.
- **Decision:** Build single-player; keep the sim deterministic and
  Command-driven so lockstep multiplayer stays possible.
- **Consequences:** No networking code yet; no design choices that would block it.

## 052: Genre-standard interface: game menu, side build palette, square-able shapes

- **Context:** The user asked for a full UI/UX pass ("not look like a web made by AI", think of
  how genre games reach every element). The audit found: no pause menu or player settings
  (graphics only in the dev tab), Build as a full-screen modal hiding the map, rounded pills
  everywhere, and no build hotkeys.
- **Decision:** A game menu (Esc when nothing else to cancel, F10, ☰) pauses the game and holds
  Settings (`ui/settings.ts`, per browser: graphics, FPS, panel size, hover cards, edge panning,
  pan speed), Controls and Restart. Build docks as a slim side palette (descriptions in hover
  cards) with `1`–`9` placing the numbered cards. Every corner radius scales with `--round`;
  square-cut looks are lab theme options (Square-cut Oak, Iron-bound Oak), the default unchanged
  until picked. The conventions live in `docs/UI_UX.md` for later work.
- **Consequences:** Esc order is "one step back" ending at the game menu, decided by a capture
  listener before the input controller clears the selection. Panel size uses the CSS `scale`
  property per anchored block, so positions and picking stay correct. Command-card hotkeys for
  selection actions wait for a camera-key remap (the user's call).

## 053: Banners painted on the cloth; your arms chosen at a new game

- **Context:** The lab note on the Crowned Gonfalon: the crown glitched and hid parts while the
  banner waved; the player should choose a flag, a color for everything they own, and a symbol.
- **Decision:** A cloth banner's field pattern, hem and symbol are painted into one canvas
  texture whose alpha cuts its shape, so they bend with the cloth (no separate emblem meshes).
  The game menu's Restart page became New game (`ui/arms.ts`: color, banner, symbol, per
  browser); a first launch on a plain URL opens on it. The color is the player's from world
  creation (`createScenario(layout, seed, color)`), so every view already follows it. Crimson
  stays the raiders'.
- **Consequences:** Headless tests build plain cloth (no canvas). Changing color mid-game is not
  offered (views are built with it); the banner can still change on the hall's panel.

## 054: HUD themes may use real art from `public/ui/`, and symbols go through `glyph()`

- **Context:** "This all still looks very web AI style … find assets and images and use them."
  CSS-only palettes on gradients, rounded boxes and colored OS emoji were what read as web.
- **Decision:** Round-3 HUD themes (Carved Oak, Ledger & Leather, Forged Iron) use CC0 photo
  textures (ambientCG), CC0 ornament frames tinted per theme (Kenney's Fantasy UI Borders, drawn
  with `border-image`) and OFL display faces (Cinzel, IM Fell English SC), all in `public/ui/`
  with `CREDITS.md`. HUD symbols are written with `glyph()`, which emits the emoji and an
  engraved SVG; a theme variable picks one, so older themes keep their look until picked.
- **Consequences:** About 70 KB of textures and 300 KB of fonts load with the page. New panels
  should use the shared frame tokens to get the ornament.

## 055: Building looks can follow research; small parts animate themselves

- **Context:** The user asked the Wallwright's Yard to "update the stuff around with technology"
  and the Woodcutters' Hall to have animations. Building models only knew their level.
- **Decision:** A model may take the owner's researched techs (`setTechs`, fed by `WorldView`
  from `world.players[owner].techs`; research only grows, so a count check skips repeats) and
  show each sample once its topic is learned. Moving parts (`models/moving.ts`, `Kit.moving`)
  animate themselves in `onBeforeRender` like chimney smoke: spin, slide or swing, page clock.
- **Consequences:** Render reads research state the way unit views already read `hasTech`
  (Wicker Shields); nothing in the sim changes. Each moving part is one extra draw call: keep
  them to two or three per building, and only on buildings there are few of.

## 056: Ready-made models (CC0) are converted into our painted style

- **Context:** The user asked to use prebuilt models for current and future models, but to keep
  our look ("I love what we have in terms of style"), editing them where needed.
- **Decision:** Free CC0 packs only (KayKit, Kenney, Quaternius). A converter
  (`tools/models/importKayKit.ts`) keeps each triangle's palette swatch, not its texture; at
  runtime (`render/prebuilt/prebuilt.ts`) swatches become our palette colours with our jitter and
  shading, World Colors applies, and the source's team colour moves to our banners. Converted
  models are offered as lab options next to the hand-built ones, with our level dressing on top.
- **Consequences:** No textures or loaders at runtime; models are synchronous data modules
  (about 40 KB per building in the bundle; load them lazily if the set grows large). FBX-only
  packs need Blender to convert. Credits and licences live beside the data
  (`render/prebuilt/LICENSE-*`, `tools/models/README.md`).

## 057: Ready-made people are skinned onto our own rig

- **Context:** The user wants ready-made characters (Quaternius, CC0) but our animations, tools,
  loads, shields and far figures all work through our 14-joint rig.
- **Decision:** Blender exports a character's rest-pose triangles with colours and bone weights
  (`tools/models/blenderExport.py`, decimated to about 2,400 triangles); `importRigged.ts` maps
  its bones onto our joints by side, sums the weights, derives our proportions from its skeleton
  and reduces colours to a flat palette with a team colour; `riggedPerson` binds one
  `SkinnedMesh` to our joints in a T-pose. Our joint groups serve as the skeleton's bones.
- **Consequences:** Every animation works unchanged and smooth at the joints; one draw per person
  (our hand-built people use dozens). Far figures bake from them like any model. Head size and
  colour grade are per-option settings, since packs differ in proportions and texture style.

## 058: Motion clips retargeted onto our rig, played through our pose path

- **Context:** The user asked for better animations, taking existing work and adding ours.
- **Decision:** Clips from the Quaternius Universal Animation Library (CC0) are retargeted in
  Blender (`tools/models/blenderRetarget.py`): per joint the bone's world turn from rest, limbs
  re-aimed from the source's rest direction to ours, stored as local quaternions (16 joints, 20
  fps). At runtime a Motion Set maps actions to clips; `animateHuman` samples them into the same
  pose it builds by hand, so follow-through, tools, loads, shields and personal styles still
  apply, and actions without a good clip keep our keyed animation. Picked in the lab (Animation).
- **Consequences:** Any body on our rig (ours or ready-made) gets the clips. Bundle grows about
  7 KB a clip. The library's stoop is tamed by a posture factor; blows are timed to the sim with a
  per-clip impact offset.

## 059: Every building gets a work-yard option, from one shared kit

- **Context:** The user liked the Woodcutters' Hall (ready-made buildings in our colours, a new
  building each level, a moving saw) and asked for the same on every building, with animations,
  and on the Wallwright "a closed area" where the work is done.
- **Decision:** `render/catalog/yardKit.ts` holds the pieces (a yard fence that improves with the
  level: rope, wattle, rails, palisade, stone; small workers whose arm and tool move as one
  moving part; sheerlegs with a swaying load; ready-made props by name) and
  `render/catalog/workYards.ts` the yard looks per trade, each with one moving machine (windlass,
  stamp mill, treadwheel crane, armillary sphere, hoist). They are new lab options beside the
  picks, not replacements. The Mining Workshop and Forester now pass their level to their model;
  a storehouse look with its own levels skips the Storehouse Growth dressing.
- **Consequences:** A yard costs a few extra draws (one per worker, machine and pennant), still
  well inside the building budget; the yard workers are scenery like the town's walkers. The
  Motion Library is now played mirrored: the retarget had put every clip's working arm on our left.

## 060: Buildings are sized by their work, not one size for all

- **Context:** The user: "make the buildings area bigger if you need more space… not all buildings
  need to be the same size, think smart"; the yards were cramped.
- **Decision:** Footprints grew for the buildings whose work spreads out (training yard 6.4x5.2,
  throwing range 6.8x4.8, ranch 7.2x6, woodcutters/wallwright/builder's yard 5.6x4.6, general
  store 6x4.8, scriptorium 5.2x4.4, guild 5x4.2, watchtower 2.6x2.6); stores, the workshop and the
  forester keep their size. The wall planner tries several start margins so bigger plots still get
  walled. Yard people are real figures on our rig (`yardPeople.ts`), one skinned draw each.
- **Consequences:** Older (small) looks still fit but sit on bigger plots until a bigger option is
  picked. Scripted towns spread a little wider.

## 061: AI doctrine comes from randomized defense trials

- **Context:** The user wants the AI's placement and fighting decided by simulation ("random
  directions, a lot of randomness… find configurations for the AI").
- **Decision:** `src/sim/trials` plays doctrines against each other in the real sim (scripted
  waves as World data, paired random streams per seed); `/trials.html` shows the results and
  replays any battle; `src/sim/ai/doctrine.ts` holds what won (keep the army together, towers by
  the gates, trenches all round, don't chase far; attackers concentrate on the weakest side).
- **Consequences:** Changing a doctrine means re-running `npm run trials` and updating
  `doctrine.ts`. The trial setup uses trigonometry for positions (rounded to the metre), so a
  replay matches the batch in practice but isn't guaranteed bit-identical across browsers.

## 062: The first raid follows the best play's army, at a random time

- **Context:** The first raid came at 10 min but soldiers need town hall III (~36 min), so two
  clubmen burned an undefended town. The user (2026-12-25): "random, several minutes after the
  perfect run of getting to create soldiers, and enough soldiers for that, so the AI can take
  the best strategy but also have some options."
- **Decision:** `RAIDS.firstSeconds` is a range (38–44 min); the first band sets out at a seeded
  random moment in it. The "perfect run" is the militia bot playing briskly with raids off: it
  has `ARMY_READY` (3) fighters at 32:20–38:11 over seeds 1–6. `pacing.test.ts` fails if a
  balance change pushes that past the window, or leaves more than 15 min of slack.
- **Consequences:** Retime the window whenever pacing moves (measure with the militia bot). A
  person plays slower than the bot (×1.3–1.5), so the window may need widening once the user
  has played it. The go-home rule for idle villagers was removed the same day.

## 063: Every work yard carries a trade sign and one landmark

- **Context:** The user (2026-12-25): "make it a bit bigger and find an element that will be easily
  seen to identify the building".
- **Decision:** `render/catalog/signs.ts` draws a tall trade sign (post, arm, a board with the
  trade's emblem on both faces) hanging out over each yard's front-right corner, so it never hides
  the yard from the play camera; each building also has one landmark of its own that grows with
  its levels. Yards grew 20–30 %: `Kit.spread` moves a station out without resizing it, and
  `enlarged()` scales a level's buildings and props but keeps people their size (their paths
  scale). Footprints in `BUILDING_DEFS` grew to match.
- **Consequences:** New buildings get a sign emblem and a landmark from the start. Tests place
  buildings through `freeSpot` (testUtils), not fixed spots, so footprints can change.

## 064: Town streets yield to roads; building raises dust

- **Context:** Ninth lab batch: the Spider-web Town's streets ran over the player's roads, its
  houses were huts and too big, and nothing showed the work of building.
- **Decision:** A town street is never laid along a built road (any road surface within 0.9 m
  blocks it; it may start beside one) and no house stands on one. A road finished over a street
  re-plans the town; the stretches it replaced and the houses it cleared roll up in dust.
  `Effects.dustCloud` (budgeted to 160 puffs) shows dust where a town house goes up, improves or
  is cleared, and every 0.8 s at each visible site where construction or an upgrade advanced.
  Town styles may set their own shape count (`shapes`), street widths (`streetScale`) and ring
  spacing (`ring`). The Mining Workshop, Forester's Lodge and Scriptorium footprints grew again
  for the roomier options.
- **Consequences:** Dust is render-only (no SimEvent needed: the game compares build progress).
  New town-house styles can be checked at a glance with `/strip.html?houses=<style id>`.

## 065: Units counter each other; throwers fall back while reloading

- **Context:** Group C of the 2026-12-25 notes: "each unit should have a job and counter another".
  A duel matrix at equal cost showed cheap foot melee beating everything; throwers and horsemen
  lost to clubmen at any price.
- **Decision:** Units carry tags (foot or mounted, melee or ranged, civilian) and data-driven
  damage `bonus` per tag: spear beats horse, horse beats throwers, throwers beat foot soldiers,
  clubmen the cheap all-rounder. Throwers step back while reloading when a hand-to-hand fighter
  is at their heels (`COMBAT.kite`), which is what lets them beat infantry of the same speed and
  makes the faster horsemen their counter. Mounted units got health worth their price. High ground
  adds sight (`COMBAT.highSight`), towers add reach and ring the alarm.
- **Consequences:** `sim/trials/duels.ts` fights any pair at equal cost; `duels.test.ts` keeps the
  counters; `npm run trials -- duels` prints the whole matrix. New units need a tag-based role and a
  row in GAME_DESIGN.md's table.

## 066: A measured call to arms; ruins and breaches are remembered

- **Context:** Group D of the 2026-12-25 notes: don't send every soldier at a small band; pull
  scouts in; a destroyed building should leave a ruin; rebuild after an attack, fences and gates
  first.
- **Decision:** The call to arms counts the threat's `fightPower` (health x blows a second) and
  calls the soldiers nearest it until theirs is `ALARM.response` (1.5) times that, calling more
  if the band grows. Scouts not on a post shelter with the villagers. `World.ruins` keeps what a
  finished building was, where, at what level, until built over or `ruinSeconds`; `World.breaches`
  keeps each hole knocked in a wall until a wall is laid across it. The scripted town, when quiet,
  mends breaches, then rebuilds gates, towers and the rest on their ruins, one at a time.
- **Consequences:** Ruins are drawn from the new Ruins lab category. Any AI can rebuild from the
  two lists; both are in the checksum.

## 067: Relations between players decide who fights

- **Context:** Rival towns played by the brain (docs/plans/rivals-diplomacy.md) and the user's
  "politics": not every other player should be an enemy.
- **Decision:** `World.relations` lists the pairs at peace; every other pair is at war.
  `atWar` (sim/relations.ts) is the one test for hostility: combat targets, sieges, enemy gates and
  walls, the alarm bell and the bot's threat check all use it. `setRelation` declares war at once;
  an offer of peace is taken by a brain-played town unless its fighters are 1.5x the asker's, and
  never by the raiders. The Rules tab lists the neighbours with Offer peace / Declare war.
- **Consequences:** Alliances, standing and trade (the plan's next steps) build on the same list.
  Gates still open only for their owner.

## 068: Foot beats throwers hand to hand; aim falls by the metre; high ground hits harder

**Context.** The user (2026-12-26): "1v1 foot should win against ranged since range should have
less health… think about counters more"; "when you have the high ground as a soldier you get a
small advantage"; "the more range you have the less accurate it is". Under ADR 065 throwers kited
every foot soldier forever and beat them at equal cost.

**Decision.** Throwers are lightly built (slinger 26, javelineer 34 health), fight with a knife at
half damage when caught hand to hand, and step back while reloading only from a chaser under 85 %
of their speed (so horse throwers still kite foot). To keep them worth training they are cheap
(retrained for 5 and 10 wood) and throw harder or faster; their place is behind a line, on walls,
in towers and on high ground. Aim is 95 % out to 3 m and 6 % less per metre beyond (floor 20 %),
replacing aim relative to the thrower's own reach, so a longer reach really does miss more. Every
blow and throw from above does 5 % more damage per metre of height (max +20 %, −10 % from below).

**Consequences.** One on one, every foot soldier beats every thrower; half clubs and half slingers
hold all clubs and beat all spears at equal cost; horses still ride down throwers, spears still
stop horses, javelins now counter horse throwers. `npm run trials -- duels` prints the one-on-one,
equal-cost and mixed-army tables; `duels.test.ts` holds them.

## 069: A new game founds its town; the hall caps buildings, buildings cap research

**Context.** The user (2026-12-26): "a new game should start with only one worker and nothing: you
build the main base, chop wood and bring it straight to the base building… once it's done some
particles… then build the storage house and train workers… the steps recommended on the side";
"from the main base you should only be able to build the buildings that allow research of other
stuff, such as the building to research roads and fences… the upgrade of buildings is blocked by
the level of the base, and the research is blocked by the level of the building".

**Decision.** A new game (`createScenario(…, 'founding')`) starts with the town hall as a site (60
wood, 40 s of work) and one worker. With no store, a gatherer takes its load to the nearest of its
player's sites that needs it and builds that site once it has everything; a site's needs count as
room to gather for. Finishing the hall sets off a celebration (sparks, a ring of dust, the horn).
The first-steps card leads through founding, the Wood Store and two more workers. Tests, bots and
scenarios keep the settled start (`?start=settled` in the browser). The hall's own research now
only opens buildings (Dirt Roads, Longhouses and Careful Dismantling move to the Builder's Yard;
Scouting stays, as the hall trains scouts). No building is upgraded or placed above the hall's
level (`hallAllowsLevel`), and a topic needs its building at least at the hall level it asks for
(`topicBuildingLevel`). The scripted town raises a research building when a topic it wants waits.

**Consequences.** A chain: hall level → building level → research. The pacing windows still hold.

## 070: Barbarians are the raiders, with camps that gather and pay a bounty

**Context.** The user (2026-12-26): "other than AI players, AI barbarians that don't really build
much: a small base, they just gather stuff; they'd be the ones to sometimes attack; you get a bonus
from killing them and taking their stored resources; no diplomacy", and "for now put aside rival
towns".

**Decision.** No new faction: the raiders (already always at war, already sending the raids) are
the barbarians. Small camps on fixed map spots each keep a store (its look a lab pick: Barbarian
Camp), gatherers kept busy by a small system, and a guard post. Buildings remember who struck
them last (`Building.hitBy`); burning a barbarian store or their hall pays a bounty to that player.

**Consequences.** Rival towns stay in the code (dev only) but get no further work for now.

## 071: The player places the town hall; unlocks need their building standing

**Context.** The user (2026-12-26): the base shouldn't be placed for you ("he can choose the
place"), start with a worker and a scout to look around, no new options until a building is
finished, and "if a building is destroyed then you need to rebuild it to get back the options it
unlocks".

**Decision.** A new game spawns one worker and one scout and no hall; `placeBuilding` takes a town
hall only while the player has none, at least 40 m from any other player's building
(`FOUNDING.keepAway`, placement result `tooClose`). Unlocks stay tied to topics, but a player
remembers the kinds of building they lost (`Player.lost`, set when the last finished one is
removed); a topic's unlock doesn't count while its building kind is lost and not rebuilt. This
keeps tests that grant topics directly working. Stat bonuses stay (they're learned). With no store
and no site needing it, gatherers leave felled trees lying (kept 20 min) instead of stopping.

## 072: Buildings turn in quarter turns; saves are the whole World

**Context.** "Should be able to rotate a building when placing" and "make a concept of saves".

**Decision.** `Building.turn` counts 256 steps of a full turn (Q / E while placing, smoothly;
the user asked for any angle, not just square). cos and sin come from a table built with a series
of + and * only (bit-identical everywhere); turned rects become 'orect' parts measured in their
own frame, while quarter turns stay plain axis-aligned rects. It matches three.js
`rotation.y = turn·2π/256`. A save is the whole
World encoded generically (maps, typed arrays, infinities), gzipped into IndexedDB; loading
reloads the page into it. Saving needs no per-system code because the World is plain data
(rule 2); a test checks that a loaded world plays on bit-identically.

**Consequences.** Any non-plain thing put into the World breaks saving (the encoder throws on
unknown typed arrays). Render-only state (town houses, fog memory of what was seen) is rebuilt
after a load; only the explored land and the camera are saved with it.
