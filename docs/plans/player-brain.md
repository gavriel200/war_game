# Player brain: from pacing script to enemy AI

The scripted Wood Age player (`sim/ai/woodAgeBot.ts`) will become the enemy
AI, so its logic has to be sound. A review on 2026-11-22 (seed 1 probes)
found it a fixed checklist: hard-coded offsets, one-shot decisions, no
reaction to the enemy. This doc holds the target design and tracks progress.

## Done in M2.3 (feat/smarter-bot)

- [x] Militia trained by role (4 melee kept on foot + a clubman per slinger/rider
      to come): the militia and siege scenarios now finish (~38 min) instead of
      running to the 90-minute cap.
- [x] One order per unit per think (`busy` claims for every clubman pick);
      `retrain` refuses a unit already training (it paid twice before).
- [x] Forester's Lodge by the biggest forest within 60 m, ring over ≥4 trees;
      no silent fallback (no lodge rather than a lodge anywhere). A forester
      tends it from hall III.
- [x] Idle woodcutters keep the seed trees of forests beyond the town (30 m
      round the hall is cleared ground); they walk further instead.
- [x] Wall planned with 7 m room to grow; lodge and ranch stay out of its core;
      every later building must fit inside it (stores too), at most 3 wood stores.
- [x] Watchtowers beside the gates (the enemy's first), ≥8 m apart; towers
      filled to their garrison.
- [x] Soldiers posted: a melee reserve inside the gate toward the enemy (before
      the wall: between hall and enemy), radius covering that side; riders
      patrol outside the wall (or round the town); clubmen still wanted for
      retraining are held back. The scenarios end only once every soldier is on
      a post. The same post order joins the existing post (one rule).
- [x] A full ranch frees its wrangler.
- [x] Trig-free rings in posts and herds (`core/hex.ts`, CLAUDE.md #1).

## Still open (in order)

- [ ] Brain structure (below): perception → goals → arbiter, personality numbers.
- [ ] Demand-driven labor (miners/wood by bottleneck), never idle, 2 learners per topic.
- [ ] Spend before storing: full storage → upgrades/research/army, not stores.
- [ ] Research by value from the bottleneck instead of the fixed `TOPICS` list.
- [x] Reserve to the threat and repair after (warCouncil, 2026-11-25); the alarm rule shelters villagers.
- [ ] Wall tiers with threat; trenches across approach vectors; wall expansion.
- [ ] Scouts (scout unit, see M2.3 TODO) and a strike squad of riders.
- [x] Offense: strike force when 2× the village's home worth (towers ×3), towers first, retreat at 40 % (offense bots).
- [ ] Remove hard-coded map offsets (`:186`, `:194`, the 60/−60 fallback).
- [ ] Site priority for `autoBuild`; threat-based combat targets, leashes.
- [ ] Tests: no-idle share, placement invariants, seed trees at hall IV,
      siege survival, scenario timeouts.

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

## 2026-11-23: outposts (user: outside the walls is fine, "but it doesn't make sense to have it unprotected")

- Stone and gold stores may stand at their quarries outside the wall.
- Every finished building outside the wall is an outpost: after the two gate
  towers the bot puts a watchtower beside each uncovered one (toward the
  enemy, up to 2 such towers), trains one more slinger per outpost tower to
  man it, and until the tower stands posts a melee guard at the building.
