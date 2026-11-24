# Roadmap

Built feature by feature. Each milestone should be playable.

## ✅ M0: Foundation (done)

- Vite + TS strict + Three.js + Vitest + ESLint/Prettier; AI rules (`CLAUDE.md`) and docs
- Deterministic fixed-tick simulation, Commands, seeded RNG, checksum test
- Stylized terrain (gentle hills, grass/dirt coloring, grass tufts, flowers, rocks)
- Level 1 town hall (drop-off; wood stockpile grows visually)
- 3 workers: select (click, box, double-click), move (formation), stop
- Wood gathering loop: walk → chop → carry → deposit → repeat; auto-retarget nearby trees
- Trees wobble when chopped, shrink as depleted, leave stumps
- RTS camera (pan, edge pan, zoom, rotate, jump home), HUD, help, debug overlay, game speed/pause

## ✅ M0.5: Look & feel round 1 (done; awaiting the user's picks)

- Design Lab (`/lab.html`): live 3D options per category, choose/notes/final, saves to `design/choices.json`
- Catalog round 1: 6 town halls, 6 workers (shared rig), 6 tree styles, 6 ground styles, 6 rock styles, 6 flora styles
- Selectable town hall and trees (plus workers); info panel per selection; card grid for groups
- Trees hold 40 wood (4 loads), thin out visibly, show a wood bar when hovered/selected/chopped
- Nicer selection rings (pulse + glow); 45° diagonal starting camera
- Villager names

## ✅ M0.6: Look & feel round 2 (done; awaiting the user's picks)

- Workers: new anatomical rig (knees, elbows, waist, neck, ankles) with
  keyframed walk (heel-strike, knee bend, axe on shoulder), carry, idle and a
  two-handed diagonal chop timed to the harvest tick; 5 outfit options
- Terrain: mid-size mounds and soft terraces (visible levels); round 2 ground
  styles add earthy banks on slopes, crease shading, altitude tint, color
  patches and a procedural detail texture (5 options)
- Refinements of approved picks: Log Longhall (+ carved), Tall Firs detailed /
  wild mix, Boulders detailed / weathered, Fine Blades rich / meadow
- Baked vertex shading (`shadeVertical`) and lumpy displacement for props

## ✅ M0.7: Round 2 feedback applied (all categories final)

- Picks: Log Longhall · Carved, Hooded Woodcutter, Tall Firs, Highland Moor,
  Low-Poly Boulders, Fine Blades
- Woodcutter: axe edge now leads the swing; chop is a level side swing driven
  by a hip/torso twist with a side-on stance (`CHOP_STANCE_YAW`); idle has
  weight shifts, glances, breathing, shoulder rolls, axe on the shoulder,
  desynced per unit
- Tall Firs: taller visible trunks. Highland Moor: stronger, finer texture + grain
- HUD portrait matches the hooded woodcutter

## ✅ M0.8: World & controls batch (done; new looks await picks in the lab)

- Camera tilt from ground level to top-down (middle-drag ↕ / R F)
- Storage cap (200 per resource at the town hall); gatherers stop when full
- Stone resource + 3 stone areas (not gatherable yet); Stone Deposits in the lab
- Terrain: 3 mountain massifs, a river with deep channel and 3 fords;
  Mountains and Water in the lab
- Navigation: walkability rules (cliffs, deep water, buildings, stone) + A* paths;
  wading is slow; N shows a walkability overlay
- Minimap (terrain, units, buildings, camera view; click / right-click)
- Team-colored selection rings, outline highlight (silhouette through trees),
  smaller selection icons

## ✅ M0.9: Round 3 feedback (stone/mountains/water)

- Terrain detail texture projected triplanar (no stretching on cliffs and
  banks), rock strata on steep faces, per-pixel snow line; finer mesh
- Water shaded per pixel from a baked depth map: smooth shoreline, thin
  foam line, soft flowing light
- Stone areas at the foot of mountains + 3 "mountain foot" stone options
  (scree fan, rock shelf, half-buried) awaiting the user's pick

## ✅ M0.10: Back to basics: the starter map

- The game starts on a tiny map: town hall, 3 workers, one forest, one
  stone patch (no mountains, no river)
- Map layouts (`MAP_LAYOUTS`): the big map with mountains and river is kept
  as `frontier` (`?map=frontier`, Design Lab previews) for later

## ✅ M0.11: Solid obstacles

- Footprints (circles/rectangles) for every building and resource: the town
  hall's walls, porch and crate; tree trunks; stone deposits
- Nav grid at 0.5 m, footprints grown by the unit radius; exact collision
  keeps bodies out; chop / drop off at the nearest edge
- Camera: wheel up zooms in; middle-drag down tilts toward top-down

## ✅ M0.12: Mining economy (new looks await picks in the lab)

- Gold resource and gold deposits on the starter map
- Workers only chop wood (and build); miners mine stone and gold
- Build tab (B) with placement preview; construction by workers (more = faster)
- Mining workshop (100 wood): retrains workers into miners (15 s inside),
  drop-off for stone and gold
- Town hall trains workers for gold (queue, cancel = refund)
- Compact HUD: smaller resource bar and panels, help hidden until asked
- Lab: Mining Workshop, Miners (pickaxe strike) and Gold Deposits, 5 options each

## ✅ M1: Economy, tech, ground (plan: docs/plans/M1-economy-tech-ground.md)

- Population cap, capacities in the HUD, gold kept at the workshop, Dev tab
- Resources live in buildings; storehouse with a resource filter
- Blueprints, manual builders, hauling materials, resume previous job
- Tech tree (20 techs, 6 branches) with stat modifiers and unlocks
- Builders (researched) with hammer animation
- Roads (dirt, plank, stone), ground layer, fastest/direct routes
- Trenches (slow, climbed) and fences (block)
- Living ground (worn paths, town earth) and living forest (growth, seeding)
- Game-style HUD; textured roads/trenches; site material piles
- New looks await picks in the lab: storehouse, builders, roads & paths, fences

## ✅ M1.1: Play feedback (lines, areas, levels, menus)

- Roads/fences laid as one multi-corner line; worn paths last minutes
- Resource areas: gatherers work their forest/field until it's empty
- Workers build slowly and go back to work; builders Auto / When sent
- Training queue of 10, Shift-click queues 5
- Town hall levels gate research; research needs a worker studying inside
- Full-screen Build / Research menus; keep placing until exit
- Hold Ctrl to highlight; control groups 1–9
- Dev: research all (and top hall level), instant build
- Trenches redone: shaped from their line (smooth walls, flat floor, earth bank); 5 looks in the lab

## ✅ M1.2: Forestry, salvage, pacing (plan: docs/plans/M1.2-forestry-salvage-pacing.md)

- Trees are felled first (shared chopping), then lie holding their wood;
  gatherers clear fallen trees and piles before cutting more; 4 fallen-tree
  looks in the lab
- Loose goods: full storage leaves loads in piles; felled trees and piles
  rot if left
- Seed trees: woodcutters leave the last 3 mature trees of a forest and
  young trees; Forester's Lodge (Forestry) plants and speeds growth; 5
  looks in the lab
- Demolish buildings for half their cost (Careful Dismantling: 75%)
- Road upgrades at half price over an existing road
- Pacing: workers cost gold + wood + stone, miners wood; research and hall
  levels take minutes; scripted-opening pacing test; more gold and a
  second forest on the starter map
- Living ground: graded wear, town ground spreads with age, lanes
- Trenches as earthworks: bank and dressing; 2 more looks
- Trench movement: walk along the floor, climb the walls; Staked Trenches research

## ✅ M1.3: Foresters, rules, research halls (plan: docs/plans/M1.3-workers-rules-research.md)

- The game starts with a Wood Store; storehouses upgrade after research
- Carried loads are put down on new orders; "put it away" order
- Rules tab (U): trees to leave per forest, and when to come back
- Foresters: a worker at the lodge plants and waters; range ring on the ground
- Gathering animations: downward chop at felled trees, picking up from piles
- Trenches: walk inside along the floor; ramps at open ends
- Holding Ctrl shows every building and what it is doing
- Lab: Building Grounds (5 looks), Scriptorium (5 looks)
- Research slots and the Scriptorium; pacing re-tuned (dearer workshop,
  storehouse and hall II to make up for the free Wood Store)

## ✅ M1.4: Pacing and building levels (new looks await picks in the lab)

- Felling takes longer; a felled tree is picked up like a pile (no cutting
  up); nobody fells with wood in hand; "Put down" / "To storage" buttons
- Research twice as long; buildings and upgrades ~70–80% longer
- Level looks: Town Hall Growth (5 styles: wing at II, tower at III, on a
  growing room east of the hall), Storehouse Growth (4 styles), Scriptorium
  round 2 (5 towers that grow a storey per level); scaffolding while an
  upgrade runs; a level board (gold bars) on every building
- Stone progression (lab feedback): Stone Rising hall styles, Watch Corners ·
  Stone with an improving keeper's cottage, Timber to Stone towers; the
  Packed Earth yard improves with the building level; no woodpile by the hall

## ✅ M2: The Wood Age (plan: docs/plans/M2-wood-age.md, checklist M2-wood-age-TODO.md)

- Learners and upgrade builders are sent by hand; build straight at a researched level; dev Unlock all
- Research by field at its own building; five wood-first levels everywhere; Builder's Yard
- Gathering re-paced (carry 8, 1 s pick-up), sledges, People tab
- Bigger starter map; the Wood Age bot plays the whole era; pacing windows (hall IV ~45 min for the bot, ~1 h for a person)
- Militia: Training Yard, Throwing Range, combat with aim falling off with distance and reach growing downhill, drill, Ctrl reach rings, Raiders
- Defenses: wall tiers (fence → stone wall), gates, watchtowers with garrisons
- Horses: herds, ranch, wranglers, breeding, pack horses, riders
- Jump-in scenarios (`?scenario=hall2|hall3|militia|woodEnd`)
- Lab: five-level hall/store/yard, science scriptoria, Builder's Yard, sledges, militia, halls, walls, gates, towers, horses, ranch: all await picks

## ✅ Design round 2026-11-22 (checklist: docs/plans/design-round-14-TODO.md)

- Sledge tiers by research (Box Sledges, Wheeled Carts); research gated by its building's level (yard wood skills)
- Attack animations per weapon; riders sit astride; soldiers drill in the halls while anyone trains there
- Level looks for the Builder's Yard, ranch, Training Yard, Throwing Range and gate; walkable timber wall levels
- Lab: rounded horses with mixed coats, sledge-to-cart options, growing-barn stores, town hall roofs and heraldry (researched), all await picks

## ✅ M2.2: Town, defense, rules (checklist: docs/plans/M2.2-town-defense-TODO.md)

- Lab round 15: chimney smoke, a crowned standard at the hall, a re-rigged horse, shooting openings in the walls, two-handed spears and visible missiles, shields and real trainees in the drill
- Buildings, gates and walls take damage; gates shut against enemies; breaches; builders repair
- Room per unit kind at its own building; guard posts and patrols; a Rules tab listing every rule and who it's for; idle villagers go home
- One resource per store; General Stores; stores show their fill as piles
- Workers' Guild (workers' research) and a general Scriptorium; Loggers' Paths, Hardy Folk, Stout Boots, Herb Lore, Almanacs
- Bigger map with an enemy village; raids every few minutes (option, `?raids=1`, scenario Under attack)
- The scripted town places stores and the lodge sensibly and builds roads, walls with gates, trenches, towers and a ranch
- Lab: Workers' Guild and General Store options await picks

## ✅ Performance pass (checklist: docs/plans/performance.md)

- Measured on the target laptop (Ryzen 5 4500U, Vega 6 iGPU): render was the wall, not the sim
- Still model parts merge automatically (render/batching/autoBatch.ts); units draw as one skinned mesh each
- Settled trees and idle buildings freeze their matrices
- Collision and separation use a spatial grid; `?stress=N` and `npm run perf` to measure
- Path search 3.2× faster (same paths); off-screen units aren't posed or drawn
- Siege scene 18.5 → 36 fps; 300 extra units 10 → 29.5 fps (play zoom); ~830-unit sim tick 41 → 5.6 ms
- Round 2: sieges no longer stall (cut-off goals: nav regions, 6 → 27 fps with 300 extra units)
- Far-away people as one instanced crowd (max zoom 21 → 36 fps); 4 looks in the lab await a pick
- Graphics presets High/Medium/Low and an FPS meter in the Dev tab

## ⏭ M2.1: Next candidates

- Level looks for the forester's lodge and mining workshop (they look the same at every level now)
- Pack horses could pull the researched sledge (the lab shows it; the game still shows packs)
- Rotatable buildings (gates in any wall), walls and towers that can be attacked
- An AI player (M3) instead of dev raiders

## ⏭ M1.5: Older candidates

- Houses for population (instead of research only)
- Builders fetch from piles on the ground; an order to clear a pile area
- Hauling for purchases too (training and research pay instantly from storage now)
- Road junction blending
- Construction look options; sapling look options
- Food (berries, farms)

## M2: Research & progression

- Research tree (data-driven), upgrades as modifiers over unit/building defs

## M3: First AI player

- AI issues the same Commands as the player; builds an economy
- AI-vs-AI headless runs for balance testing

## M4: Military

- Soldiers, combat, formations/armies

## M5: Scale

- Bigger map (bring back the frontier layout: mountains, river), multiple settlements and AI players
- Simulation LOD (aggregated far regions), sim in a Web Worker
- Fast travel / jumping between locations, minimap

## Known shortcuts (pay down when relevant)

- Pathfinding is per-unit A* on a 1 m grid (tuned; ~3 ms a tick for an
  800-unit battle). Armies of thousands want flow fields per goal, which need a
  version counter on the nav grid first (six files write it directly).
- One nav clearance (the largest unit radius); bigger units (carts, siege) will
  need their own clearance layer.
- Workers sent to the same tree crowd one side of it; spread stand points
  around the trunk if it looks off.
- Buildings can't be rotated (doors face +z); footprints are axis-aligned. So a gate only fits a
  wall running east–west; gates in other walls need rotation.
- A shut gate stops your own people too while enemies are near (no per-player pathing).
- A body pushed out of one footprint rect into a touching one (the hall's walls and porch)
  can ping-pong between them for a tick; push out of the union instead if it shows.
- Retraining has no capacity limit: any number of workers train at once.
- Demolishing is instant (no teardown time or workers).
- `pickGatherTarget` / `isSeedTree` flood-fill the area on every call
  (O(n²)); cache per tick or use a spatial grid when forests get big.
- Trench banks are built per segment: outer corners of a bent trench show
  a small notch between the two banks.
- Forest rules apply world-wide from player 0 when a forest wakes up (fine
  with one player; per-owner territory later).
- Ground wear and forest seeding scan every cell / tree on a slow timer
  (fine for the starter map; move to dirty-region updates on big maps).
- Nav terrain heights are cached per layout + seed; the ground layer is not
  persisted separately (it's in the World).
- Terrain mesh resolution (1.7 vertices/m) is coarse for 1.2 m trenches.
- Trees are one merged mesh each (one draw call per tree); move to `InstancedMesh`
  per species/shape when forests get big.
- Unchosen catalog variants stay in the bundle; prune once categories are final.
- Units hidden behind trees show only while hovered/selected (outline silhouette);
  consider see-through trees near units.
- The outline pass re-renders scene depth each frame while something is
  highlighted; watch fps on low-end GPUs.
- Only one player; ownership checks exist but there's no AI or diplomacy yet.
