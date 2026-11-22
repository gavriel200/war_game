# War Game: design review of progression (2026-11-22)

Read-only review. Sources: CLAUDE.md, docs/GAME_DESIGN.md, ROADMAP.md, DECISIONS.md (esp. 030–041),
docs/plans/*, `src/sim/tech.ts` (61 techs), `src/sim/config.ts`, `src/ui/dock.ts`, `src/input/cameraController.ts`.

## 0. Where things stand (one paragraph)

The Wood Age is a solid, well-tested builder: five-level buildings, nine research buildings, hand-sent
learners, per-kind housing, logistics (sledges -> carts, pack horses, three road tiers), five wall tiers,
gates, towers, trenches, militia with height/distance aim, a raiders' village. Research is _already_
organised by building (ADR 031: `TechDef.branch` -> `BRANCHES[].at`). What is weak is the **shape** of
that tree, not its plumbing: two buildings hold more than half of it, half the Town Hall's topics are
"permission to build X", most other topics are small % speed buffs, gold has nearly no use, and there is
no information game (no fog, no scouting), so riders, towers' sight and raids have little to bite on.

Tech count by building today:

| Building                                  |  Techs | Of which "unlock a building" | Of which pure % buff |
| ----------------------------------------- | -----: | ---------------------------: | -------------------: |
| Builder's Yard                            |     21 |                            1 |                    6 |
| Town Hall                                 |     12 |                            7 |                    0 |
| Workers' Guild                            |      7 |                            0 |                    4 |
| Scriptorium                               |      4 |                            0 |                    4 |
| Lodge / Mining / Training / Range / Ranch | 3 each |                            0 |              ~2 each |

## 1. Prioritised suggestions

### P1: do next (high value, mostly config/UI)

1. **Move each "unlock a building" topic to the building it grows out of** (see table in s.3). The Town
   Hall today is a permissions office (Builder's Yard, Workers' Guild, Quarrying, Scriptorium, Militia,
   Throwers, Wrangling). Instead: the Town Hall unlocks the first ring, the Training Yard unlocks the
   Throwing Range, the Builder's Yard unlocks the General Store and walls, etc. This gives the player a
   _visible building family tree_ and is exactly "each building unlocks its own skills". It is a pure
   `branch:` change for most topics (+ `buildingLevel` where useful); pacing barely moves.
2. **Split the Builder's Yard** (21 topics, roughly a third of the game). Keep construction (levels,
   builders, build speed, walls/gates). Move roads to the Workers' Guild (logistics), trenches to the
   Training Yard (field works), watchtowers to the Throwing Range (they are thrower garrisons), storage
   to the Storehouse. Result: every research building has 4–8 topics, none has 21.
3. **Research browsing flies the camera to the building** (the user's ask), with the menu as a side or
   bottom panel instead of full-screen. Spec in s.4. `CameraController.flyTo` and the outline highlight
   already exist, so this is mostly `ui/dock.ts` + `game.ts` wiring.
4. **Standing learners / research queue per building.** Hand-sending a learner for each of ~60 topics,
   spread over nine buildings, works against Pillar 3 (Automation). Let a learner _stay_ at a building
   and take the next queued topic there (a Rules-tab rule, like guard posts). Same for "builders
   upgrade when materials are in" as an opt-in rule. Keeps ADR 030's "nobody studies by themselves"
   (you still assign people) but removes the re-click every 2 minutes.
5. **Raids on by default, gentler first wave, plus an alarm bell.** With raids off, the first hour is a
   peaceful builder with walls nobody needs. Proposal: on by default with first band at ~15 min (after
   hall II), and a Town Hall topic "Alarm Bell": when a watchtower or any unit sees raiders, villagers
   run home (reuse the idle-go-home path) and come back after. Cheap, very readable, makes towers'
   sight and walls matter.

### P2: next milestone (systems that the vision needs)

6. **Fog of war + scouting.** `UnitDef.sight` already exists (6–14 m) but is used only for target
   acquisition. A per-player explored/visible grid (sim-side, coarse, deterministic) would give: a
   reason for riders (fast scouts), for watchtower height (sight, not just reach), for the minimap to
   fill in, and for raids to feel like threats rather than timers. Essential for "many AI players on a
   huge map". Suggest a cheap **Scout** role: rider with a "scout" order (wander to unexplored edges,
   flee from fights).
7. **Give cavalry a job.** Riders (5.5 m/s, 90 hp) and mounted spearmen exist but nothing rewards
   speed. With fog: scouting. Without: (a) a _raid_ order that targets gatherers/outlying stores and
   retreats, (b) a bonus vs throwers (charge), (c) spearmen get a bonus vs horses so there is a counter
   triangle: spears > horse > throwers > melee-without-shields. Today `shields` is just +hp; make it
   "-x% missile damage" so it is a choice against slingers.
8. **Rubble and salvage from destroyed buildings.** Destroyed buildings spill their _stores_, but the
   building's own materials vanish. Proposal: a destroyed (or demolished-for-nothing) building leaves a
   **rubble node** (a `ResourceNode` like loose goods, ADR 021) holding ~25% of its cost as wood/stone,
   blocking the footprint until cleared. Workers clear it like a pile; Careful Dismantling raises the
   share. This adds a post-raid cleanup loop, a reason to burn enemy buildings (loot), and reuses the
   piles/rot system almost for free.
9. **Moving buildings = pack up and rebuild.** Two levels: (a) **Rotate** (known shortcut: gates only fit
   east–west walls; this is a real gameplay bug for wall-building, fix first); (b) **Move**: a "Pack up"
   order on small buildings (Forester's Lodge, Storehouse, Ranch, Watchtower) that dismantles with a
   higher salvage share (e.g. 90%) delivered as a site at the new spot, keeping level. Solves "my lodge
   is at a dead forest" without full refund exploits. Big buildings (hall, yards) stay put.
10. **Give gold a purpose or defer it.** Gold appears only in hall V (200), Stonecraft (100) and the
    level-V formula. Workers cost wood only. Either (a) spend it: soldiers' upkeep or training (riders,
    javelineers, shields), Scriptorium topics, a "hire mercenaries" option at the hall, trade; or
    (b) remove gold from the starter map until the next era so the miner splits his time on stone.
    Today a player who mines gold early is punished by full stores.
11. **Food (or upkeep) as the second axis.** Housing per building limits headcount, but nothing makes a
    big army _cost_ over time. Food (berries -> fields -> mill) or a per-soldier wood/gold upkeep gives
    the economy a tension between growing and fighting. Already listed in M1.5; it is the single
    biggest missing economic pillar for a "Civilization" feel.

### P3: polish / later

12. Level looks for the lodge and workshop (already on M2.1).
13. Make research topics _transform behaviour_ more often than +%: e.g. "Foremen" (an idle builder
    takes the nearest waiting site even when on "When sent"), "Woodlots" (lodge foresters also fell
    mature trees in its ring), "Signal Fires" (towers share sight), "Tally Sticks" (stores show what's
    incoming; haulers balance stores). One verb-adding topic per building per tier is a good rule.
14. A second resource sink for wood late in the era (hall IV costs 800 wood + 1000 stone; wood piles up
    once roads/walls are done). Wood -> charcoal / planks as a refined good is a natural Middle Ages
    logistics step.

## 2. What to cut, merge or change

| Item                                                                                    | Problem                                                                                                                       | Proposal                                                                                                                                                  |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hall Cellar (+100 wood at hall)                                                         | Starts with a Wood Store; 100 wood of cellar is noise                                                                         | Cut, or turn into "Hall Granary" once food exists                                                                                                         |
| Sawpits (+15% build rate, yard II)                                                      | Fourth build-speed buff (Scaffolding, Master Builders, Guild Tools)                                                           | Change to "buildings cost 10% less wood" and move to the Forester's Lodge (sawn timber)                                                                   |
| Guild Tools (gather -10% + build +15%)                                                  | Mixed effect, at the Builder's Yard, but buffs woodcutters                                                                    | Split: gather part to Lodge tier III, build part merged into Master Builders                                                                              |
| Loggers' Paths (+10% carry speed)                                                       | Overlaps Carrying Frames (+12% carry speed) and Swift Feet                                                                    | Merge into Felling Saws, or make it "+roads count as dirt road inside forests"                                                                            |
| Sure Footing (mining) + Stout Boots (guild)                                             | Both give miners walk speed                                                                                                   | Keep one: Stout Boots at the guild for builders only; Sure Footing for miners                                                                             |
| Almanacs (+6% gather, +5% speed for all)                                                | Two tiny buffs, hard to feel                                                                                                  | Make it a verb: "work in rain / at dusk" ... or "forest rules can be set per forest"                                                                      |
| Herb Lore (+10% hp all)                                                                 | Fine, but generic                                                                                                             | Change to "wounded units heal slowly when home" (adds a reason to garrison / go home)                                                                     |
| Shields (+25% hp melee)                                                                 | Not a counter                                                                                                                 | -40% damage from missiles: a real choice vs slingers                                                                                                      |
| Three research gates at once                                                            | Hall level + building level + prerequisites: hard to read ("why is this grey?")                                               | Keep hall level for _tiers_, building level for _topics in that building_; drop most cross-building prerequisites. Tooltip states the one blocking reason |
| "Rider" (clubman on horse) needs no research; mounted spearman needs Riding at hall III | Odd order: the stronger unit is the later one, fine, but Riding's text "clubmen ride from the start" suggests a missing topic | Make Riding unlock riders, and a later "Lances" mounted spearmen                                                                                          |
| Retraining with no capacity limit (known shortcut)                                      | Twenty workers become miners at once                                                                                          | Cap per building (= its slots), consistent with research slots                                                                                            |
| Full-screen Research menu                                                               | Hides the town; can't zoom to buildings                                                                                       | Side panel (s.4)                                                                                                                                          |
| `throwers` naming in UI                                                                 | "Throwers" reads odd                                                                                                          | "Missile Troops" / "Skirmishers"                                                                                                                          |

Keep as is (they work): the five-level wood-first ladder, hand-sent builders for upgrades, learners
table with diminishing returns, per-kind housing (ADR 038; it makes towns sprawl nicely), road upgrade
at half price, wall-tier replacement, the height-aware aim rule, the pacing bot and its windows.

## 3. Per-building tech mapping (proposed)

Rule: a building researches (a) the crafts of the people who work there, and (b) the unlocks of the
buildings that grow out of it. Hall level still gates _tiers_ (I/II/III); `buildingLevel` gates topics
inside a building. Existing ids kept; "new" rows are suggestions.

| Building (unlocked by)                           | Tier I (hall I)                                                           | Tier II (hall II)                                                                     | Tier III (hall III+)                                                                            | Unlocks buildings                                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Town Hall** (start)                            | Dirt Roads?(see Guild), `buildersGuild`, `workersGuild`, _new_ Alarm Bell | `longhouse`, `carefulDismantling`, `quarrying`, `scriptorium`, `militia`, `wrangling` | `greatLonghouse`                                                                                | Builder's Yard, Workers' Guild, Mining Workshop, Scriptorium, Training Yard, Ranch (Storehouse, Forester free at start) |
| **Forester's Lodge** (start)                     | `sharpAxes`, `loggersPaths` (or merged)                                   | `fellingSaws`, `sawpits` (changed to -10% wood cost)                                  | gather half of `guildTools`, _new_ Coppicing (faster regrowth)                                  | —                                                                                                                       |
| **Workers' Guild** (Town Hall)                   | `swiftFeet`, `sledges`, `dirtRoads` (moved)                               | `carryingFrames`, `boxSledges`, `hardyFolk`, `stoutBoots` (L2), `plankRoads` (moved)  | `wheeledCarts` (L2), `pavedRoads` (moved, needs stone)                                          | —                                                                                                                       |
| **Builder's Yard** (Town Hall)                   | `builders`, `joinery`, `fences`, `gates`                                  | `carpentry`, `scaffolding`, `handcarts`, `palisades`, `generalStores` (L2)            | `masonry`, `masterBuilders` (+ build half of `guildTools`), `wallWalks`, `stonecraft` (hall IV) | General Store, Gate, walls                                                                                              |
| **Storehouse / General Store** (start / Yard II) | —                                                                         | `timberLofts` (moved; store L3)                                                       | _new_ Tally Sticks (stores balance by hauling)                                                  | —                                                                                                                       |
| **Mining Workshop** (Town Hall II)               | `ironPicks`                                                               | `oreBaskets`, `sureFooting`                                                           | _new_ Stonecutters (stone levels cost less stone)                                               | —                                                                                                                       |
| **Scriptorium** (Town Hall II)                   | `studyHabits`, `herbLore`                                                 | `almanacs` (L2)                                                                       | `lecterns`                                                                                      | —                                                                                                                       |
| **Training Yard** (Town Hall II)                 | `spears`, `clubDrill`, `throwers` (moved), `trenches` (moved)             | `stakedTrenches` (moved), `shields` (changed: vs missiles)                            | _new_ Pikes (bonus vs horse)                                                                    | Throwing Range                                                                                                          |
| **Throwing Range** (Training Yard)               | `slingCraft`, `javelins`                                                  | `watchtowers` (moved)                                                                 | `hardenedTips`, _new_ Signal Fires (towers share sight; needs fog)                              | Watchtower                                                                                                              |
| **Horse Ranch** (Town Hall II)                   | `packHorses`, `breeding`                                                  | `riding` (riders), _new_ Scouting order                                               | _new_ Lances (mounted spearmen; today's `riding` effect)                                        | —                                                                                                                       |
| **Watchtower** (Range)                           | —                                                                         | _new_ Hoardings (+tower hp)                                                           | _new_ Arrow slits (garrison +1)                                                                 | —                                                                                                                       |

Effect on counts: Hall 12 -> ~10 (but 6 are now "unlock the next building", which is the hall's natural
job), Builder's Yard 21 -> 13, Workers' Guild 7 -> 10, Training Yard 3 -> 7, Range 3 -> 5. Pacing: the
bot's fixed topic list needs re-pointing to new buildings; Throwing Range now needs a Training Yard
first, Watchtowers need a Range (the bot builds both anyway). Re-run `pacing.test.ts`.

## 4. "Browsing the research menu zooms the camera to that building": evaluation and spec

**Verdict: good idea, fits the per-building model and the "live world" pillar** (you see the learners
inside, the level board, the scaffolding). Two things make or break it:

1. **The menu can't be full-screen.** Make Research a left/bottom panel (~35% width) with a row of
   building tabs in unlock order; the map stays visible on the other side.
2. **Which instance?** Research is per player, buildings are not. Pick: the instance with learners in
   it -> else the highest level -> else nearest to the current camera focus. Clicking the active tab again
   cycles instances. If none is built: fly to the Town Hall and show "Build a X first [Place]" (placing
   from here enters build mode for X). Locked kinds show "Unlocked by: Training Yard -> Throwers".

Details:

- `flyTo` (exists) plus a fixed zoom/tilt preset per building size; restore the previous camera on
  close (Esc), so browsing doesn't lose the player's place.
- Outline-highlight the building (exists for Ctrl) and its learners; badge "2 learners, 1.7x".
- Selecting a research building shows a **Research** button in its selection panel that opens the same
  panel on that tab (contextual entry, AoE-style). Both paths, one panel.
- Hover a topic card -> a ghost preview on the map when it unlocks something placeable (wall tier,
  road, tower) would be a nice touch later.
- Keyboard: Tab / Shift-Tab cycles building tabs (camera follows); number keys pick topics.
- Don't fly the camera on hover, only on click (hover-flying makes the camera seasick and fights
  edge-pan). Make it a setting if in doubt.
- Later, with several settlements: tabs filter to the settlement the camera is in.

## 5. Raids / defense loop

Works: villages are real buildings, bands grow, gates shut, walls breach, towers shoot from height,
burn their hall to win. Missing for it to be _fun_:

- **Warning** (sight/fog + alarm bell) so the player reacts rather than finding bodies.
- **Variety**: today bands march on the town hall. Add targets: an outlying store, the forester, a
  gatherer group, the weakest wall segment. Picks from `world.rng`; stays deterministic.
- **Reward**: killed raiders drop loot piles; burned enemy buildings leave rubble with salvage.
- **Escalation you can push back**: burning their towers/yards should shrink waves, not only the hall
  being all-or-nothing.
- **The raiders should be the first AI player** (M3) using the same bot code that plays the Wood Age:
  that both tests the bot as an opponent and replaces the timer.

## 6. Missing for the vision (ranked)

1. AI players that build and fight (M3) — the core promise; the Wood Age bot is a great base.
2. Fog of war / exploration / scouts.
3. Food or upkeep (economic tension between growth and armies).
4. Territory (forest rules already world-wide from player 0; borders define whose forest, where you
   may build, raid targets).
5. Building rotation and relocation.
6. Rubble/salvage.
7. Era structure past the Wood Age (stone age of castles? see questions).
8. Army control at scale (formations/blocks: an open question in GAME_DESIGN).

## 7. Questions for the designer

1. **Unlock lineage**: OK to move "unlock building X" topics from the Town Hall to the parent building
   (Throwers to the Training Yard, Watchtowers to the Range, General Store to the Yard), or should the
   hall stay the one place that opens new buildings?
2. **Roads**: Workers' Guild (logistics) or keep at the Builder's Yard (construction)?
3. **Camera on research**: fly on click only, or also on hover? Side panel or bottom panel?
4. **Multiple buildings of one kind**: should two Training Yards research faster/separately (parallel
   slots, as now via `researchSlots`), or is research one queue per kind?
5. **Automation**: may learners stay at a building and pick the next queued topic on their own?
6. **Raids by default**: on with a gentle first wave, or kept as an option until the AI player?
7. **Gold**: give it uses in the Wood Age, or remove it until the next era?
8. **Food**: wanted (farms, mills) or should population stay housing-only?
9. **Fog of war**: full (unexplored black + seen-but-not-visible grey) or only hide enemy units?
10. **Moving buildings**: allowed for small buildings with a cost, or only rotate during placement?
11. **Rubble**: should destroyed buildings leave salvage (and enemy buildings be lootable)?
12. **Eras**: after the Wood Age (hall IV), what's next: a Stone/Castle age with new buildings, or only
    deeper levels of the same buildings?
13. **Cavalry role**: scouting/raiding/charging — which one first?
14. **Many small % buffs vs fewer "new verb" topics**: OK to merge/cut the duplicates in s.2?
