# Simulation and scripted-player review

Scope: `src/sim/` with the focus on `sim/ai/woodAgeBot.ts`, `sim/ai/townPlanner.ts`,
raids, combat, posts, horses and forestry. I read the code, not just the docs,
and I ran the bot headless (seed 1, `siege` scenario, which is the same town as
`militia`) to check the claims. Probe results are quoted where they back a
finding. Nothing in the project was edited.

**Headline:** the bot is a pacing script, not a player. It works through a
fixed checklist in a fixed order, uses hard-coded map offsets, and decides each
thing once. It never re-plans, never reacts to the enemy, and never uses half of
what it builds: the forester, riders, the ranch's spare horses, drill, wall
upgrades. Before it can become the enemy AI it needs a real structure (section 2).
Fixing items one by one inside `think()` won't get there.

---

## What the probe showed (seed 1, `siege` / `militia` scenario)

I used throwaway Vitest probes in the scratchpad. The code was being changed
while I ran them (`be41d18 perf: remove the periodic stalls` changed
`pathfinding.ts` and `movement.ts`). The numbers below are from the **current**
code unless marked "pre-be41d18". The same seed in separate processes gave the
same checksum, so I found no determinism break.

The scenario **never finishes**. At 60:00 `finished` is still false. Before
be41d18 it ran to the 90-minute cap (`scenarios.ts:116`), which took about 10
minutes of real time headless. That is what someone clicking "Under attack" or
"Militia" in the Dev tab sits through. See P0-1.

**At 40:00:**

- Wood is at 54/760 and is the bottleneck: Masonry needs 500 wood.
- Stone is **full at 650/650** and all 4 miners are idle.
- Labor is not moved to where it is needed.

**At 60:00 (hall reached IV at about 55 min):**

- **Wood is 3602/3660, hoarded, and there are 9 wood stores.** Six were added
  after the wall went up, five of them south of the south gate's line
  (z = −14): (−16.5, −17.1), (14.9, −18.8), (−11, −21.3), (10, −17.2) and a
  blueprint at (13.7, −10). In other words, **outside the wall**.
- Army:
  - 2 clubmen guard the **north** gate at (4, 21.5), but the enemy is to the
    south-east at (60, −60).
  - 2 slingers, one in each tower.
  - 1 spearman idle at his yard, 1 rider idle at the ranch door.
  - The ranch holds 6 horses that are never used.
- The two watchtowers stand 3 m apart **in the same corner**, at (28.8, −11.8)
  and (27.8, −8.8).
- **No trees left within 25 m of the hall** from 30:00 on, seed trees
  included, though the forest rules say to keep 3 per forest.
- The Forester's Lodge at (12, −2.7) stands by a grove that no longer exists,
  and nobody ever tends it.
- Pre-be41d18 the hall IV upgrade sat at 780/800 wood with 3400 wood in
  storage: builders on "deliver" never arrived. The current code no longer
  reproduces this, but it deserves a regression test ("an upgrade with
  materials in storage completes").

---

## 1. Bugs and logic flaws (prioritized)

### P0: broken behavior

1. **The militia and siege scenarios can't reach their goal.**
   - `woodAgeBot.ts:272-276` stops training once `soldiers < 6` fails, and it
     counts every unit with `damage > 0`: slingers, riders and spearmen
     included.
   - `woodAgeBot.ts:371-373` then turns an idle clubman into a rider.
   - The done check (`scenarios.ts:65-71` and `82-88`) needs at least 4 clubmen
     or spearmen _and_ at least 2 slingers.
   - With 2 slingers and 1 rider out of the 6, only 3 melee are left, so the
     goal can never be met. The run only ends at the 90-minute cap.
   - Fix: count by role (melee, ranged, mounted) with a target for each, and
     give scenario `done` a timeout that fails loudly in a test.

2. **One clubman can get several conflicting orders in the same second, and
   each one is paid for.** Three places pick "the first idle clubman" without
   checking `busy`:
   - the slinger retrain (`woodAgeBot.ts:282-284`)
   - the guard pair (`townWorks`, `550-565`)
   - the rider retrain (`371-373`)

   `retrain` checks `unit.kind`, which hasn't changed yet. So the second retrain
   pays again (`commands.ts:823`) and spends a horse (`824`), and the last order
   wins. The guard post set in the same second is overwritten too, and pruned
   later. This is one reason soldiers aren't where the bot "put" them. Fix: one
   shared `claim(unit)` used by every planner, plus a refusal in `retrain` when
   the unit is already `train`-ing.

3. **The forester never works.** The bot never issues `tend`; only the UI
   (`game.ts:768`) and dev tools do. So the lodge is just a research hall:
   nothing is planted and nothing is watered, for the whole game.

4. **The lodge and the ranch fall back to spots far from where they belong.**
   - `place()` uses `at ?? findSpot(world, me, kind, near)` (`woodAgeBot.ts:156`).
   - When `lodgeSpot` returns `undefined`, the fallback becomes square rings
     around `hall.pos` (`:178`). This happens when the forest is dense, because
     `spotNear(..., c, 3, radius=9)` must fit within 9 m of the trees' middle
     _and_ be no farther from the hall than that middle. So the lodge can land
     anywhere near the hall instead of by the trees. That is the "forester not
     near trees" report.
   - For the ranch, `near` is the herd's pasture (`:218`). If `spotToward` fails,
     the ranch is placed in rings around the **wild herd**, 35–50 m out in the
     open.
   - `lodgeSpot` also only looks at the forest nearest the hall, within 45 m.
     That is the grove the bot cuts first and hardest, here the 22-tree grove at
     (12, −8).
   - Fix: never fall back silently. Score candidates (section 2.4) and, if none
     works, skip the building and log why.

5. **The bot fells its own seed trees.**
   - Idle workers get a _direct_ `gather` order on `findNearestNode(world,
'wood', u.pos, 80, true)` (`woodAgeBot.ts:388`).
   - `findNearestNode` (`world.ts:288-306`) only skips saplings. It returns
     young trees, seed trees and trees in a resting forest.
   - A direct order "still fells anything" (GAME_DESIGN: Gathering), and
     `createGatherTask` doesn't check the forest rules.
   - So whenever the area-picker runs dry and the worker goes idle, the bot
     orders it onto the nearest leftover tree, often the last seed trees by the
     town. The groves near the hall never regrow. The bot plays against its own
     Rules tab.
   - Fix: send workers to an _area_ with `pickGatherTarget`, which respects the
     rules, or add a `findGatherable` that skips resting forests and seed trees.

6. **Labor doesn't follow demand.** In the probe, stone is full and the miners
   idle while wood blocks Masonry. Later the wood is full and nothing spends it.
   Before be41d18, 20 workers sat resting in the hall at 90:00. The causes:
   - **Idle workers only go back to wood** (`:387-391`), and only while
     `storageFree(wood) > 0`. With wood full they idle and go home. They never
     go to studying a spare topic or to building.
   - **The miner count is fixed at 4** (`TARGET_MINERS`, `:113`), whatever the
     stone bill. Hall IV is 800 wood + 1000 stone. Miners can't go back to wood.
   - **The bot stops at hall IV** (`:247`, `hall.level < 4`). After that it has
     no goal at all (wall tiers, army, attack), so as an enemy AI it would sit
     still from about 55 min.

   Fix: a demand-driven allocator (section 2.5).

### P1: strategically wrong

7. **The wall is planned once, around whatever stands at hall III**
   (`townWorks`, `:500-508`, and `townWall`, `townPlanner.ts:170`). After that,
   nothing placed later checks it:
   - New wood stores use `storeSpot` with `maxFromHall = 24`, but the wall's
     south side is only about 14 m from the hall, so they land outside (probe).
   - The Training Yard and Throwing Range use `findSpot` rings from 6 to 30 m
     (`:605-618`) with no notion of the wall.
   - The gold store and the ranch are placed the same way.

   There is no "inside the wall" check, no rule to keep new buildings inside,
   and no wall expansion. The wall is also a rectangle sized to the buildings
   plus 4 m, so there is **no room left to grow** inside it.

8. **Both towers go to the same corner.** `towerSpots(...)[0]` is taken every
   time (`woodAgeBot.ts:532`). After the first tower stands, the nearest free
   spot to the same corner wins again (probe: 3 m apart). Even with distinct
   corners, corners are the wrong place:
   - Gates are mid-side, and a slinger's 12 m reach (+30% from height) doesn't
     cover a gate 20+ m from the corner.
   - Raiders breach where their path hits the wall, which is not necessarily a
     corner.

   Towers should cover gates and the threat's approach path, and have
   overlapping fields of fire.

9. **The gate guard is wasted.**
   - The single pair goes to `gates[0]`, which is the **north** gate, facing
     away from the enemy. `bot.guarded` is set once (`:549-566`), so it is never
     redone after losses.
   - The guard spot is 2.5 m _inside_ the gate. The gate shuts when any enemy
     fighter is within 14 m (`gates.ts:23-35`), and `blockers` closes the
     opening. Melee guards then can't path out (`posts.ts:69-79` → `updateAttack`
     → `moveAlong` 'stuck' every tick).
   - Raiders breaching the wall elsewhere are outside the guards' 10 m radius.

   Melee belongs in a central reserve that answers breaches, not glued to a
   shut gate.

10. **The army is capped at 6 forever.** Raid waves grow to 18 (`RAIDS.band`).
    The bot also:
    - never drills (+30% damage, +15% aim), never researches `clubDrill`,
      `shields`, `slingCraft`, `javelins`, `riding` or `hardenedTips`, and
      never fills towers past 1 thrower each (room is 2 at level I)
    - never replaces posts after losses
    - never attacks, so the raids never end (they only stop when the village
      hall burns)

11. **The fence never gets better.** It is the lowest tier (120 hp per breach,
    armor 0, `WALLS`). One clubman (6 damage every 1.2 s) breaks through in
    about 24 s. `palisades` and `wallWalks` aren't in `TOPICS`, and the bot
    never lays a higher tier over the fence.

12. **Nobody reacts to a raid.**
    - Woodcutters keep working outside the wall. `nearestEnemy` targets people
      first (`combat.ts:126-129`), so raiders farm them.
    - When a gate shuts, villagers outside are locked out with the raiders.
    - There is no alarm (villagers into the hall, where `isInside` makes them
      untargetable), no rally, and no "fight near home" posture.
    - Builders keep auto-walking to far sites (`construction.ts:73-97`) during
      the raid.

13. **Horses are mostly unused.**
    - Only 2 pack horses and (militia only) 2 riders.
    - The ranch breeds up to 6–24 horses that sit there (probe: 6 in the ranch).
    - The single wrangler is kept forever (`:337-344`), even when the ranch is
      full and it just "rests". That is a worker lost for good.
    - The bot never researches `riding` or `breeding`.
    - The rider that exists idles at the ranch door (probe). It has no scout,
      patrol, raid-response or harass job, though it is the fastest unit
      (5.5 m/s) with the most sight (11).

14. **Roads go to the wrong places.** They run from the hall's door to each
    building's door, one at a time (`townWorks`, `:480-496`). Traffic doesn't
    run that way: woodcutters go forest → store, miners go quarry → store.
    Builders spend early wood on spokes nobody walks, and they also road gates,
    towers, the lodge and the ranch (anything `complete && !line`, except gates
    and towers).

15. **Map positions are hard-coded, so this can't be reused as an AI.**
    - `woodAgeBot.ts:186` searches from hall + (−20, +18).
    - `:194` uses `±22, −25`.
    - `:499` falls back to `{x: 60, z: -60}`.
    - `raids.ts:111` targets hall z + 6.
    - Gates face only north and south (no rotation yet).

    An AI starting anywhere else gets nonsense placements.

16. **It builds stores instead of spending.** "Storage nearly full → another
    wood store" (`:189-198`) plus store upgrades on fill (`:251-259`) gave 9
    wood stores by 60:00, with 3600 wood sitting unspent. Full wood storage should mean "spend wood or move workers to
    what's short", not "build more barns". Each store is 60 wood plus upgrades,
    plus builder time.

17. **Fixed numbers of each job.** 4 miners and 2 builders (`:113-114`), one
    learner per topic (`:235-243`). The learner table gives 1.7× for 2 learners,
    and the bot has spare people resting in the hall.

18. **Research skips the economy topics.** Not in `TOPICS`: `loggersPaths`,
    `boxSledges`, `wheeledCarts`, `hardyFolk`, `stoutBoots`, `generalStores`,
    `scriptorium` and its learning topics, `plankRoads`, `stakedTrenches`,
    `sureFooting`. A list order is not a strategy: what to study should follow
    from the current bottleneck.

### P2: smaller issues and rule violations

19. Miner retraining waits while _any_ unit is retraining or being fitted
    (`:303`), sledge fits and soldier retrains included.
20. Gold:
    - Gold is only needed for hall V, but the gold store is built at hall III
      (`:206-214`).
    - Gold miners flip between rules (`:377-382` sends gold miners to stone at
      ≥150; `:392-397` sends one to gold below 100).
    - Gold can be mined before any gold store exists, so it ends up in piles.
21. `want()` (`:173-174`) only checks the wood cost. Fine today, but anything
    with a stone cost (a General Store, stone levels) would sit as a blueprint,
    and `sites.length === 0` (`:171`) then **blocks every other building**. One
    waiting site freezes the whole build order.
22. `autoBuild` picks the nearest site (`construction.ts:73-97`), with no
    priority: a far trench beats the hall upgrade, and repairs happen
    mid-battle. Sites need a priority the owner sets, which the AI would also
    use.
23. Determinism rule (CLAUDE.md #1) is broken in sim state math:
    - `posts.ts:55-56` uses `Math.cos`/`Math.sin` for guard spots, which units
      walk to.
    - `horses.ts:40-41` uses them for the herd spawn.

    Use a 6-entry lookup table.

24. Combat targeting is "nearest unit" (`combat.ts:391-403`), not threat-based.
    Melee chases workers while slingers hit it. Idle soldiers have no leash: a
    fight pulls them anywhere and they stay there (`resume = null`).
25. The forester plants on _any_ open spot within 9 m of the lodge
    (`forestry.ts:142`, `forest.ts:100-118`), and `lodgeSpot` puts the lodge on
    the town side of the forest (`townPlanner.ts:98`). So saplings grow toward
    the town, into lanes and future building spots. Planting should favor spots
    away from buildings and roads, or stumps inside the forest's own area.
26. Raids: bands come out of nothing on a timer (`raids.ts:102-126`) and never
    retreat. That's fine as a dev stand-in, but the "enemy" has no economy for
    the player to hit, and the raid cadence ignores how the last wave did.
27. Retraining has no limit on how many train at once (ROADMAP shortcut). The
    bot is careful about this only for miners.

---

## 2. A "player brain" that can become the enemy AI

Keep the good parts: it is pure, it uses Commands only, and placement helpers
are separate from decisions. Replace the checklist with **layers that re-plan
every few seconds from the world state**. Every layer gives a _wish_; one
arbiter turns wishes into Commands and claims units. Same code for the pacing
bot, the jump-in scenarios and enemies, with **personality numbers**:
aggression, wall-mindedness, greed, expansion. Keep the bot deterministic: no
`Math.random`, ties broken by id.

### 2.1 Structure

```
sim/ai/
  brain.ts          think(brain, world) → Command[]: runs the layers, then the arbiter
  perception.ts     one snapshot a think: my stock/income/needs, threats, map knowledge
  goals.ts          the strategic goal stack (next age, defend, expand, attack)
  economy.ts        labor allocation (wood/stone/gold/build/study/tend/wrangle)
  buildOrder.ts     what to build next, from goals and bottlenecks (with priorities)
  placement.ts      scored placement (replaces findSpot/spotNear fallbacks)
  research.ts       what to study, from bottlenecks and goals
  military.ts       posture, army composition, squads (defend, scout, raid, siege)
  claims.ts         who's busy this think: one order per unit
  personality.ts    numbers per AI (and the pacing bot's "brisk" profile)
```

`Brain` state stays plain data (a planned wall, known enemy positions, squad
assignments), so it can live in `World` for save and lockstep later.

### 2.2 Perception (computed once per think)

- **Stock, income per minute per resource** (from deposit events, which is
  fine: the AI is outside the sim and reads them as feedback, like a player
  watching the bar), **storage room**, and the **bill** for the current goal
  (sum of the next N wishes).
- **Bottleneck** = the resource with the largest (bill − stock) ÷ income, i.e.
  minutes of wait. This one number drives labor, research and building.
- **Threats:** enemy fighters within 40 m of any of my buildings, and enemy
  strength near my town versus mine (sum of hp × damage per second, with ranged
  and tower bonuses). Known enemy bases from scouting.
- **Map knowledge:** forests (by area), quarries, herds, my **town footprint**
  (hull of buildings + margin), my **wall polygon**, and the **approach
  vectors**, meaning A* routes from known enemy bases to my hall, sampled
  where they cross my wall line.

### 2.3 Goals and priorities

A goal stack, evaluated every 5 s. The highest-priority unmet goal claims
resources first:

1. **Survive** (when threatened): alarm, pull workers in, defenders to the
   breach, repair after.
2. **Don't stall**: no idle people. Every unit has a job or a reason.
3. **Next tier** (hall II → III → IV): the main line, as today.
4. **Security in proportion to threat:** wall tier and towers scale with known
   enemy strength and with how close the next raid is.
5. **Growth:** housing, more workers, a second forest and store cluster as
   wood areas run out.
6. **Army:** an army matching the threat estimate, with a mix target.
7. **Offense** (personality ≥ some aggression and army ≥ 1.5× local enemy):
   raid enemy workers, then siege the hall.

### 2.4 Placement heuristics (scored, never a silent fallback)

Each building kind has a score function over candidate cells. Candidates are a
grid inside the town footprint plus a growth ring. The best scoring spot is
taken; if nothing scores above a floor, the AI **doesn't build** and records
why.

| Kind             | Wants                                                                                                                                                                           | Must                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Wood store       | Short round trip to the _active_ forest area: walk cost store↔forest edge minus a small pull toward the hall                                                                    | Inside the wall, or inside the planned wall expansion                 |
| Stone/gold store | Next to the quarry (5–10 m) with a road to town, _or_ in town if the quarry is within ~20 m                                                                                     | Its own small wall/tower if outside the main wall (designer question) |
| Forester's Lodge | The lodge's 9 m ring covers the most **stumps and open forest-floor cells inside the forest area**, and the fewest cells within 4 m of buildings or roads; next to a wood store | Overlaps the forest the woodcutters use most                          |
| Ranch            | Edge of town toward the nearest pasture, inside the wall                                                                                                                        | Not on the threat side                                                |
| Military halls   | Between the hall and the main approach vector (troops spawn where they are needed)                                                                                              | Inside the wall                                                       |
| Research halls   | Inner ring, away from the approach                                                                                                                                              |                                                                       |
| Watchtower       | Covers the most of: gates, wall crossings of approach vectors, tower overlap (two towers' rings meet), stores outside the wall                                                  | At most one per covered gate side; spaced ≥ 2× reach × 0.6 apart      |
| Everything       | Leaves a 3 m lane at doors, keeps road and gate lanes free, keeps 6–8 m of free room inside the wall for growth                                                                 | Never on a road, never in front of a gate                             |

**Walls as a plan, not a one-off.** Keep a `plannedWall` with spare room
(margin ≥ 10 m on the growth sides). When a new building can't fit inside
with lane rules, either place it in the expansion zone and **queue a wall
expansion** (lay the new run, then demolish the old segment), or don't build
it. The bot shouldn't put a store outside the wall just because a ring search
found a spot.

### 2.5 Economy and labor

- **Targets per job from the bottleneck:** wood gatherers ∝ wood need,
  miners ∝ stone need (retrain workers when stone minutes > wood minutes + X,
  retrain back is not possible; designer question). Builders ∝ queued build
  work. Learners: 2 per active topic when spare hands exist. One forester per
  lodge (tend), one wrangler only while the ranch has room and herds are near.
- **Gathering by area, not by node:** send to an area anchor and let
  `pickGatherTarget` choose. Spread workers over areas so the walk to the store
  stays short; when the active area is under 30% wood, plan the next store
  cluster.
- **Storage full:** spend first (upgrade, research, walls, army), then
  rebalance labor, and only then build a store.
- **Never idle:** an idle unit with no job is a bug the arbiter reports. Spare
  workers study the next useful topic or carry wood to sites.

### 2.6 Research

Pick by value: (time saved on the bottleneck over the next 10 min) ÷ (cost +
study time). Hard-gate only the main-line topics (hall levels, Masonry). This
picks Loggers' Paths, carts and the like by itself when wood is the bottleneck,
and wall tiers when threat rises.

### 2.7 Defense posture

- **Rings:**
  - Outer: trenches across the approach vectors (not whole sides), 4–6 m
    outside the wall _within tower reach_.
  - Middle: the wall, upgraded with threat (fence → palisade → wall-walk).
  - Inner: a **reserve squad** of melee by the hall or the military hall,
    plus towers full of throwers.
- **Alarm** (enemies within 25 m of town, or a scout's warning):
  1. Villagers outside within 30 m of an enemy go into the nearest building or
     hall.
  2. The reserve moves to where enemies touch the wall: the breach or the gate
     under attack.
  3. Throwers stay in towers.
  4. Riders hit enemy slingers.
  5. After the alarm: repair, refill posts, call everyone out.
- **Gate guards** only where there is something to guard, and _outside_ the
  gate with a leash, or not at all. With the current shut-gate rule, guards
  inside a shut gate can't do anything.

### 2.8 Army usage

- **Composition target** from the threat: about 40% melee (spears against
  riders), 30% throwers (towers first), 20–30% riders once the ranch has
  horses.
- **Squads** (brain data, not sim tasks):
  - **Reserve:** defends the town.
  - **Scouts:** 1 rider early (or a worker before horses). Tour forests, herds
    and the map edge, then the enemy village; record its buildings and army; on
    raids, give early warning from the approach path.
  - **Patrol:** a rider loop around outlying stores and quarries (the `patrol`
    post already exists).
  - **Strike:** riders hunt raiding slingers and javelineers and stragglers,
    then come back (leash 30 m from town).
  - **Offense:** once the army is ≥ 1.5× the enemy's known strength, attack-move
    on the enemy village: towers first with melee, throwers behind. Retreat at
    50% losses.
- **Drill** every new soldier when there is no threat. Upgrade combat topics
  when an army goal is active.

### 2.9 Enemy AI on the same brain

The raider village becomes a brain with an economy (or a cheap "camp" profile
that gets income). Its raid timing comes from its own army goal: attack when
it's strong enough, toward the weakest-defended approach, targeting workers and
outlying stores first. Retreat when it's losing. Burning its hall stays the
win condition.

### 2.10 Tests that keep it honest

- Pacing windows (as today), plus **no-idle**: villagers idle for more than
  30 s over the game stay under 2%.
- **Placement invariants** at the end of every scenario:
  - every building is inside the wall, or a known exception
  - the lodge is within 9 m of the forest
  - towers don't overlap, and each gate is covered by a tower
- **Seed trees:** the near groves still hold ≥ `keep` mature trees at hall IV.
- **Defense test:** the siege town survives waves 1–3 with < X losses.
- **Scenario timeout test:** every scenario reaches `done` under its `minutes`
  × 1.5. That would have caught P0-1.

---

## 3. Questions for the game designer

1. **Walls:** should the AI wall the whole town _including_ future growth room,
   or is a wall expected to be rebuilt bigger as the town grows (demolish and
   relay)? Can gates go in walls running north–south yet (rotation)? Today
   only north and south gates are possible.
2. **Outlying stores and quarries:** may a stone/gold store sit at the quarry
   outside the wall (with its own fence or tower), or must every store be inside?
   (Your earlier note said "storage far from the city" was weird; for quarries
   40 m out, the alternative is long walks.)
3. **Shut gates lock out your own people** (known shortcut). Is that meant to
   stay? It makes gate guards useless and kills workers outside. A per-player
   open/shut rule would help a lot.
4. **Should villagers flee or garrison on their own** when enemies come (a town
   bell rule in the Rules tab), or is that the player's job and only the AI's
   behavior?
5. **Riders:** what are they for in your design: scouting, chasing throwers,
   raiding? Should there be a scout unit (worker on a horse) before militia?
6. **Horses:** should spare horses do something by default (pull sledges or
   carts, a gather bonus, trade), or is breeding meant to cap out?
7. **Miners:** retraining is one-way. Should a miner be able to go back to
   being a worker, so labor can follow demand? Or should mining be a job any
   worker does at a cost?
8. **Forester:** should the lodge plant only inside the forest's own area (not
   toward town)? Should it be able to start a _new_ grove on open ground? That's
   a strong reason to place it on cleared land.
9. **Raids:** keep the timer raiders as a dev mode once a real AI exists, or
   remove them? Should the enemy village have an economy the player can hurt?
10. **Pacing bot vs. enemy AI:** OK to have one brain with a "brisk pacing"
    personality, so the pacing test keeps working while the AI gets smarter?
    That will move the pacing numbers a bit.
11. **Army control:** individual soldiers or formations/blocks (an open question
    in GAME_DESIGN)? The squad design above works either way, but formation
    combat changes the targeting rules.

---

## 4. Things to remove or change

- **Remove the fixed lists** in the bot: `TOPICS` order, `TARGET_MINERS`,
  `TARGET_BUILDERS`, the 6-soldier cap, `bot.guarded` and `bot.trenched`
  one-shots, and the hard-coded offsets (`:186`, `:194`, `:499`). They're the
  root of most issues above.
- **Change `place()`** to never fall back to rings around `near`. A missing
  spot is a decision, not a default.
- **Change idle gathering** to area orders (`pickGatherTarget`), so the bot obeys
  the forest rules.
- **Change the gate rule** (sim): shut against enemies but open for the owner's
  units (a per-owner gate cell layer), or let the owner choose "lock" vs. "auto".
  Without this, gates hurt the defender more than the attacker.
- **Change watchtower and trench planning** to approach-vector based, and give
  each tower a distinct coverage spot.
- **Change `autoBuild`** to use a site priority (hall upgrade > defenses under
  threat > the rest; roads last), and to stay out of enemy reach.
- **Change combat target choice:** score threat, distance and low hp, prefer
  fighters that are hitting me, and give idle soldiers a leash home.
- **Change the forester's planting** to favor the forest's own area or cleared
  stumps, away from buildings and roads.
- **Fix the determinism violations** in `posts.ts:55-56` and `horses.ts:40-41`.
- **Remove or demote** the "nearly full → build another store" rule
  (`:189-198`).
- **Reconsider fences as a defense:** at 120 hp a breach they stop nothing.
  Either the AI must upgrade, or the fence tier should read as a pen or boundary
  (keep animals in, mark land), not a defense.
- **Reconsider the gold store at hall III:** gold isn't spent in the Wood Age,
  except at hall V.
- **Docs drift** (small): GAME_DESIGN says workers cost "gold + wood + stone"
  (Pacing note, M1.2) and the lodge "80 wood + 20 stone", but `config.ts` has
  workers at `{wood: 40}` and the lodge at `{wood: 80}`. The `UNIT_DEFS.worker`
  doc comment also says "for gold, wood and stone".
