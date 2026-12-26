# To-do list

**The one list of what to do next.** Read it at the start of every session; add every new request
here before starting it; tick `[x]` when it merges into master (then move it to [DONE.md](DONE.md)
at the next tidy-up); `[~]` + a note when partly done. Detail plans live beside this file and are
linked from their item.

Order: **Now** (being worked on) → **Next** (in this order) → **Waiting on the user** (picks and
questions; don't guess these) → **Backlog**.

**Focus (2026-12-25): gameplay is back** next to user experience and visuals (the user's notes of
2026-12-25 ask for unit balance, AI, economy and progression). The parked items moved into this
list ([GAMEPLAY_PARKED.md](GAMEPLAY_PARKED.md) keeps the history). Style rules:
[ART_STYLE.md](../ART_STYLE.md); UI rules: [UI_UX.md](../UI_UX.md).

## Now: ninth lab batch and the night's run (2026-12-26)

User: "go over all that is left and for each one do more than 1 variant… take in the notes", then
"continue down the rest of the list… till 4 in the morning… then more quality of life, run it, do
screenshots, check the simulations yourself… search online… look at my `todos`… maybe start on other
AI players, politics and trading… keep the list up to date".

- [x] Lab notes, ninth batch, all handled with several options each (Prospectors' Camp, Ore Tipple;
      Crane Store Tower Crane, Gantry; Nursery Grove Roomy, Garden Rows; Growing Study Roomy, Tower
      Study; Warden's Tower Fire Arm, Beacon Pole, Fire Mast; Builders' Yard Arch, House, Great
      Crane; Riding Grounds without the hay crane; Training Camp Open, Tent Lines; Spider-web Town
      redone small and close with plain houses in three looks, streets off built roads, dust)
- [ ] Then the groups C–I below, in order
- [x] **Engine review** done: [engine-review.md](engine-review.md). Keep three.js, TypeScript and the
      deterministic sim; scale with profiling combat, instanced trees, a three-tier crowd (baked
      animation for the middle tier), the sim in a Web Worker, flow fields, terrain LOD; WebGPU later.
      The steps are in Next. (user: "make sure we are still running at the best engine and stuff for this
      type of game to hit the right performance and gameplay"): measure the frame and tick budget at
      scale (stress, many AI players), research what big browser RTSs use, write the findings and
      a plan (keep three.js or not, Web Worker sim, instancing, LOD, flow fields)
- [x] A plan for other AI players with politics and trading: [rivals-diplomacy.md](rivals-diplomacy.md)
      (rival towns first, then war, peace and alliance in the sim, standing, a Market and trade carts)
- [ ] Then: quality of life, playtests from screenshots and the simulations, ideas from the user's
      `todos` (see Backlog), a first plan for other AI players with politics and trading

## Now (continued): the user's notes of 2026-12-25, third message (in this order)

Detail and the reasoning for each group: [notes-2026-12-25.md](notes-2026-12-25.md).

**Answered 2026-12-25 (done):**

- [x] **Remove resting at home** (the go-home rule): gone; the hall still shelters villagers when
      the alarm bell rings
- [x] **First raid timed to the best play:** a random moment 38–44 min in, a few minutes after the
      militia bot (best build, no idle time) has 3 fighters (32–38 min over six seeds), so the AI
      has slack to choose its build; pacing.test.ts guards it

**A. Bugs first (quick)**

- [x] **Double people when zoomed out:** fixed: a unit's batched (merged) copy hung on its root and
      stayed drawn, frozen, beside its far figure; it is dropped when the unit turns far. the far figure and the full model both drawn at once
      (check the hand-over between the two looks, every graphics level)
- [x] **Birds flip colours** fixed: the flap scaled the wings through zero, turning their faces over
      under a lit material; birds and butterflies are unlit now. in the sky (check their material, normals and lighting as they turn)
- [x] **Far figures need simple animations** (bigger bob and waddle walking, a work stroke, lunges
      in a fight, a breath standing) for every job (walk bob, work sway, fight, carry),
      not frozen; check horses and riders too

**B. Buildings: final pass on readability**

- [x] Every building **a bit bigger** (done 2026-12-25: every yard on a bigger plot, stations spaced
      out; the starting store moved 0.8 m east to keep the lane by the hall open)
- [x] One **signature element per building**, seen from far away: a tall trade sign hanging over each
      yard's corner (target, swords, horseshoe, handshake, barrel, tower, axe, hammer, book, sapling,
      sack, pick) plus a landmark per building (targets, hay crane, signal fire, yard crane, kiln
      chimney, headframe, well sweep, log yard); all marked for the user's review
- [x] **Lab notes (eighth batch, 2026-12-25)**, every one also "bigger" and "find the element" (all
      14 done and marked for review; Training Yard: the improvements are on Training Camp, the pick
      is still Drill Square):
  - [x] Workshop (Prospectors' Lodge picked): mine elements without being a mine (Mine Adit "close
        but not it")
  - [x] Storehouse (Palisade Yard Detailed still best): evolve better, bigger
  - [x] Forester (Nursery Grove): improve the well and the garden, bigger, the third look stays a
        wood cabin
  - [x] Scriptorium (Growing Study): bigger, the first level must read as a building, more book
        things
  - [x] Watchtower (Warden's Tower): odd lines at level IV; **crew rule** I–II: 1, III–IV: 2, V: 3
        (sim); a **signal-fire place on top** lit when they see the enemy
  - [x] Builder's Yard (Carpenters' Shed): evolve to bricks; an element that isn't wood (the
        woodcutters own wood)
  - [x] Ranch (Riding Grounds): bigger, people and horses clip, odd square at level I, a hay crane
        always there, **horseshoe** as icon and on the gate, good training and live-horse
        animations
  - [x] Training Yard (Drill Square still picked; Training Camp better): missing training
        animations, people inside people, bigger and spaced, a signature element like the range's
        target
  - [x] Throwing Range (Javelin Grounds): random people standing and clipping, a stray horse, a man
        holding wood (why), a bit bigger, the **base targets** always there as its sign, keep the
        weapon rack
  - [x] Guild Hall (Hiring Hall): a clear signature element, bigger
  - [x] Warehouse (General Store): roofs over the goods, a nicer crane that evolves, bigger, **no
        labels** (it holds everything), new name
  - [x] Wallwright (Proving Ground): bigger, the stations themselves evolve with the upgrades
  - [x] Woodcutters (Woodland Sawmill): wood clearly visible (a woodland trade), bigger and spaced,
        a better last building, better working animations
  - [x] Town Houses (Tiny Hamlet picked): a **spider web** of random streets out of towns, streets
        grow from one end and improve **along** their length (not the whole street at once);
        houses side by side, doors on the street, back to back with the next street; mostly
        straight lines that sometimes turn at an angle like real streets

**C. Units: roles, stats and counters**

- [x] A **unit table** (done: GAME_DESIGN.md "Units and counters", counter bonuses, throwers fall back while reloading, duels.test.ts) (attack, range, health, armour, speed, sight, cost) where each unit has a clear
      job and counters another (spear beats horse, horse beats ranged, ranged beats spear…); tested
      by trial battles, written into GAME_DESIGN.md
- [x] **Scouts:** no attack, the biggest sight (checked; the hints say so); their job is to see and warn (check config and UI say so)
- [x] **High ground** adds range and sight (hills, towers, wall-walks) (done: sight up to +35 % looking down; range was already; wall-walks come with posts on walls in D)
- [x] **Ranged on a watchtower** fire further (+20 %) and warn the town (a manned tower rings the bell)
- [x] **Watchtowers "fire up" when they see the enemy:** (done: a manned tower's sighting rings the alarm) a signal fire lit on the tower (the user's
      watchtower lab note) that rings the alarm. Done: the fire is lit in game while the watch sees
      enemy fighters (render only); still open: the tower's sighting rings the alarm (sim)
- [x] **Enemies can kill workers and scouts** (they already did; now raiders battering a building turn on repairers and scouts within 6 m) (target choice includes them, not only soldiers and
      buildings)

**D. Town defense behaviour (AI and the player's town)**

- [x] **Measured response:** (done: the call to arms sends soldiers nearest the enemy until they are 1.5x its strength, more if it grows) send only as many soldiers as the attack needs; the rest keep their
      posts
- [x] **Take workers and scouts to safety** (done: scouts out and about shelter at the bell; lookouts on posts stay) on an attack (the bell already shelters workers; add
      scouts, and check nobody is left out in the fields)
- [x] **Ruins:** (done: World.ruins, three looks in the lab's new Ruins category; salvage was already rubble on the ground) a destroyed building leaves a ruin that shows what stood there, and part of its
      resources can be taken back
- [x] **Rebuild after an attack:** (done: the scripted town mends breaches, then gates, towers, the rest, each on its ruin) broken fences and gates first, then the rest
- [x] **More gates when needed** (done: a gate on the north or south wall where 3+ gatherers work outside on that side, up to 4) (the AI adds gates where its roads and workers cross the wall)
- [x] **Roads on the paths that matter** (done: roads now reach the gates too, besides every building, the stores by the groves and quarries and the lodge) (to the woods, quarries and gates) so people move faster
- [x] **Trenches to slow attackers** in front of the ranged (already so: trenches 3 m outside the wall on the enemy's sides, inside the gate towers' reach) (towers and walls fire while they wade)
- [x] **Guards on the walls** once the wall-walk is researched (done: right-click your wall-walk with
      soldiers; they climb from their side, stand along it, throwers shoot from its height, melee
      strike at its foot; a breach brings them down. The scripted town doesn't use it yet)

**E. Simulations and a general AI**

- [ ] **More configurations** to try (gates, trenches, roads, wall-walk guards, measured response,
      ruins and rebuilding, tower beacons, unit mixes)
- [ ] **Turn the findings into a general AI** (one brain with settings, used by enemies, allies and
      the scripted town; see [player-brain.md](player-brain.md))
- [x] **An AI score** (done: sim/ai/score.ts, `npm run trials -- score`; first run, 50 min with raids,
      2 seeds: builder only 283, militia 1097, militia + offense 1059; without militia the raids cost
      -691) for whole games, not only one battle: less damage taken, more buildings, more
      research unlocked, people alive, resources gathered, time to each age

**F. Controls: patrols, alarms and who does what**

- [x] **Clear controls for patrols, posts and alarms;** (done: the war horn, `C` or the Horn button: measured call to arms, again to stand down; posts and patrol rounds drawn for selected soldiers, all of them while Ctrl is held, and live while setting one) start simple: the call to arms is **not**
      automatic, the player rings it (a bell / horn button and a hotkey); routes drawn in the game
      (also from the user's `todos`: "horn to call fighters", "make the patrol way visible")
- [x] **See who is in a building** (done: an Inside / On watch row of cards in its panel; a tower shows only its real crew, and only a manned tower lights its fire) (a watchtower shows its guard: a face or icon on the building and
      in its panel)
- [x] **People overview:** (the People tab, P, already lists everyone by kind and task, idle highlighted, click to select) a panel with everyone and what they're doing now, to find forgotten or
      idle units (grouped by job and task, click to jump)
- [~] **A unit's current task** easy to see (panel line and a small icon over the selected unit). The
  panel and the hover name say it; the icon over the selected unit is still to do
- [x] **Easier clicking:** (done: people pick as a capsule from feet to head on screen, wider when zoomed in; buildings already pick by their whole footprint) bigger click targets for people, buildings, towers; check every clickable
      thing in the game
- [x] **Hover names:** (done: after 0.35 s, a name, what it is and what it is doing; enemies show their side) hovering a unit, building or resource shows a small name label

**G. Economy and progression**

- [x] **No storage in the town hall:** a new game starts with a storehouse; all goods go to stores
      (done: the hall keeps nothing; Hall Cellar became Store Cellars, +100 wood in every store)
- [ ] **Someone carries the goods in** for research and training. Plan: a paid order waits until a
      worker (or the learner) brings its cost from the nearest store; changes every pacing number, so
      it lands with the next tuning pass (rerun the progression tool after) (answers the parked question
      "paying for training and research": a worker or the learner brings the cost)
- [~] **Progression check:** done as a tool: `npm run trials -- progression` writes
  [progression.md](progression.md) (every building, level, unit and topic: cost, time, and when the
  scripted town first had it). Findings to tune next: in 70 min it never builds a Scriptorium or
  General Storage, never reaches hall V, and upgrades few buildings past II (the bot's build list
  stops early, or the costs are too steep); the Throwing Range and towers come late (32-48 min)

**H. Research and build menus**

- [x] **Research progress in the world:** a bar beside the building that is learning (done: a gold bar over your learning buildings, dimmed while it waits)
- [x] **"Waiting for a learner"** (done: on the building's label and its topic in the tree) shown on the building and the tree when research is paid but
      nobody is learning
- [x] **A close button** on side menus (research tree and others) (done: in the side panel the other tabs shrink to icons so the close button always shows)
- [x] **Locked buildings:** (done: the build menu lists what can be built and the next step only; a locked card opens its topic in the tree and points it out) show only what can be built or researched now (hide what is further
      ahead); clicking a locked one shows where it is in the tree or goes to the building that
      opens that tree
- [ ] **Better build icons** that explain the building (its trade and what it gives). Plan: icons from
      the trade sign emblems (the same language as the signs in the world), offered as HUD options

**I. Gameplay review**

- [x] Play through the game and list what is still missing or weak: [gameplay-review-2026-12-26.md](gameplay-review-2026-12-26.md);
      its items are in Next (victory and defeat done)

## Earlier notes (2026-12-24 and before)

- [x] **Birds (and butterflies, pollen) move with the camera:** anchor them in the world
- [x] **Selecting a building is hard:** clicking its base/footprint should select it
- [x] **Upgradable buildings:** a button on their panel that opens their research tree
- [~] **Far-away look sooner and for everything:** Far-away People from a closer zoom, for every
  unit; simple far looks for buildings and trees too (less to draw when more is on screen);
  super simple animations for the far figures. Done: people turn into far figures from 38 m
  (was 55; Medium 30, Low 24) and bob when walking, sway when working; still trees drawn as
  one instanced batch per shape. Wood End at play zoom: 4,368 → 269 draw calls. Still open:
  low-poly far trees and far buildings (1.35 M triangles, mostly grass and tree detail)
- [x] **Town life:** small ordinary houses appear over time around buildings and along paths
      (cosmetic, don't block walking), slowly growing and improving as the player's town grows.
      Done: Town Houses (new lab category: Thatched Cottages, Timber Homes, Storybook Houses; 4
      tiers each), inside the walls, along roads, instanced (4 draws a town); try `?houses=<id>`
- [x] **Lab notes (2026-12-24, second batch):** flag and World Colors closed; Town Houses round
      2 (three shapes, yards, grow outward in clusters, never outside the walls); HUD round 5
      (book type, bevelled game buttons); Woodcutters round 3 (bigger huts, natural layout,
      moving saw and grindstone); Wallwright samples follow research (Rampart Section and the new
      Defense Practice Yard); every person has a personal gait and idle stance; Militia round 3;
      capelets in pieces so arms no longer clip
- [x] **Scenarios (Wood End and others):** odd placements; the Horse Ranch outside the walls;
      randomize placement between runs but keep defense logic (behind walls, trenches to slow
      enemies, watchtowers with people in them). Done: a random seed per run (`?seed=N` replays
      one); the ranch goes inside the wall once it is laid; Wood End ends only when defended
      (wall, trenches, two towers manned, soldiers posted): seeds 1/7/42/123 all reach it in
      48–55 min
- [x] **Lab notes (2026-12-24, fifth batch), buildings first:** the Woodcutters' Hall style for every
      building: a work yard (fence growing rope → wattle → rails → palisade → stone, a ready-made
      building new each level, the trade's stations, small workers with moving tools, one moving
      machine). Timber Yard, Wallwrights' Compound, Mine Yard, Nursery Yard, Builders' Works,
      Cloister Garden, Guild Courtyard, Market Yard, Store Yard, Drill Yard, Javelin Field, Stable
      Yard, Lookout Tower. Town Houses: closer, more, along roads, scaffolding while improved, three
      growth options. Animation clips mirrored (blows in the weapon hand), attack variants, spear
      stab and jab. Militia clipping, far horse neck, 14 more HUD themes
- [x] **Lab notes (sixth batch):** bigger plots where the work needs room (training yard, range,
      ranch, woodcutters, wallwright, builders, store, scriptorium, guild, watchtower); real people
      in every yard (no cubes); 2–3 new options in each noted category; axe edge; Growing Town
- [x] **Defense simulations (user, 2026-12-24):** run many randomized base layouts attacked from
      random directions, find the best placement/defense strategy, fast replay of runs, and turn
      the findings into AI settings for enemies and allies → [plans/DEFENSE_SIMS.md](DEFENSE_SIMS.md).
      Done: trials harness, /trials.html replay, 1,344 battles, ai/doctrine.ts applied to the bot
      and raids
- [x] **Lab notes (seventh batch) + the user's general design notes (2026-12-25):** every building
      easy to tell apart (shape and props), bigger plots where cramped, props that **evolve** with
      the level (a standing dummy → a swinging quintain; new stations, never the same prop reused),
      more animated people that grow with it. Per category: workshop (mine-tunnel props, big stones,
      pick racks), storehouse (the crane → store house 10, storage grows), forester (option 5 in 3
      levels), scriptorium (few props at first, study grows), watchtower (option 6 idea, every level
      bigger, an entrance, a visible sentry, style of 5's III–V), builder yard (original with
      better buildings, people at the props, animation), ranch (7, more room), training yard and
      throwing range (more room, evolving props, benches), guild hall (benches and job post kept,
      no reused props, bolder evolution), warehouse (general store, not a market), wallwright
      (option 8's props, each level shows what it unlocks), woodcutters (no reuse between levels).
      Done: 13 new options (Training Camp, Javelin Grounds, Warden's Tower, Riding Grounds, Hiring
      Hall, General Store, Growing Study, Carpenters' Shed, Proving Ground, Woodland Sawmill, Mine
      Adit, Crane Store, Nursery Grove); bigger plots for the later buildings; yard people sit and
      ride; lab `?level=N`
- [x] **Town growth as a street network (user, 2026-12-25):** roads out of the town centre, streets
      branching off them at random, houses packed along the streets from the centre outward, people
      walking the streets; slow growth from dirt huts, capped at the hall's level; streets improve
      too (track → gravel → cobbles). Done: Street Town (Town Houses option, `?houses=street-town`):
      render/townStreets.ts plans the streets, six house stages, streets improve with the hall
- [x] **Defense sims, round 2 (user, 2026-12-25):** soldiers stand posts and walk visible patrols,
      and **all** go to defend when the town is attacked (alarm); more options and randomized
      soldier posts and roads; score = least damage to the town; find the best use of slingers on
      towers, scouts, AI priorities; the AI plays the game (gathers, builds) during the trial
- [ ] **Allied AI** (from the trials): a friendly town sends its reserve to a neighbour under attack;
      trial how much and when; rival towns using the defense doctrine
- [ ] **Town Hall yard:** the only building without a work-yard option (its levels dressing is
      shared with the hall model); ask the user whether they want one
- [ ] **Posts:** soldiers can stand on walls with the wall-walk upgrades; scouts can man lookout
      points (view points) to see far
- [ ] **Jump-in scenarios further into the game** (later ages, bigger towns, armies)

Done on 2026-12-23 (lab notes): ground rim line, World Life (wind, birds, butterflies, pollen),
people joints and split skirts, HUD round 4, base flag default. See [DONE.md](DONE.md).

- [x] **Ready-made models (2026-12-24):** CC0 packs surveyed (KayKit, Kenney, Quaternius;
      [tools/models/README.md](../../tools/models/README.md)); KayKit converter into our palette and
      shading; lab options: Ready-made Homes, Lumbermill, Barracks, Archery Range, Tower, Mine
- [ ] **More ready-made models:** Kenney castle and town kits (walls, gates, towers), KayKit
      props for yards, nature (trees, rocks) as options; people once the body question is settled
- [x] **Lab: the Strategic Map category froze the page** (four worlds built at once, 1024 px
      textures re-uploaded ten times a second): shared world, staggered painting, 3 repaints a second

- [x] **Lab notes (2026-12-24, third batch):** javelin carry and livelier animation
      (follow-through, weapon arm, head); woodcutters that grow every level (saw fixed);
      wallwright buildings that are defenses (gatehouse, palisade fort); background town houses
      and town scenes; Likeness far figures baked from the real models; HUD round 6 (edge-fixed
      layout after Total War, Civ, AoE); ready-made people via Blender on our own rig
- [ ] **Ready-made people, next:** jobs distinct at a glance (one character per job: worker,
      miner, builder, scout, each soldier kind), tune colours and hands per character, more
      packs (Quaternius Medieval Village characters, KayKit weapons and shields)
- [ ] **Far figures:** per-coat horses in the Likeness (herds show one coat far away now)

- [x] **Better animations (2026-12-24):** the Quaternius Universal Animation Library 1 and 2
      (CC0) retargeted onto our rig through Blender; new lab category Animation (Hand-keyed,
      Motion Library, Library Work with Our Walk)
- [ ] **People per job from one kit:** Quaternius Universal Base Characters + Modular Character
      Outfits – Fantasy (CC0, same skeleton as the animations) give each job its own outfit;
      they're on itch.io only (pay-what-you-want, free): **the user downloads them** (see
      Waiting), then convert with tools/models (blenderExport + importRigged)
- [ ] More clips: deaths and hits for battles, jog for hurrying, sitting and talking for town life

- [x] **Lab notes (2026-12-24, fourth batch):** Active hides final; animation jumps and grips fixed
      plus a labelled gallery; far horses; Forest Sawmill Yard and Gatewrights' Yard (ready-made
      props); town houses build in scaffolding with dirt, paths, smoke and villagers; Hide Warband
      gear tiers; rounder bodies; HUD icons (game-icons.net) and heraldic art
- [x] **Find characters and modules without the user:** `tools/models/itchFetch.sh` downloads free
      itch.io packs; Quaternius base characters, outfits and Fantasy Props MegaKit imported;
      ready-made Villager and Ranger
- [ ] More from the same kits: the female base characters and outfits, more props per building,
      soldiers from the outfit kit once armour upgrades are designed

## Next

- [x] **Victory and defeat** (gameplay review 1): when a town hall falls, you win if no rival hall
      stands and lose if none of yours does; a banner offers Keep playing or New game
- [x] **First steps for a new player** (review 2): a short goal list for the first minutes (done:
      a First steps card under the ribbon, ticked off by play, ends at hall II)
- [x] **Why each idle person is idle** (review 4): the reason on the People list (storage full,
      nothing to build, standing by, no orders); the ribbon already marks a full store
- [ ] **No endless kiting** (review 7): tried limiting the fall-back to part of the reload (60 %,
      85 %): either way throwers lost to foot soldiers again (the duel matrix), so it stays as is.
      Next idea: let a chaser that has been kited for long cut the corner (aim ahead of the thrower)

0. [ ] Engine steps from [engine-review.md](engine-review.md), in order: (combat profiled: linear,
       not the limit; trees already instanced) middle-distance people instanced
       with baked animation; the sim in a Web Worker; flow fields for armies; terrain LOD

1. [ ] Jobs distinct: new rounds of the worker, miner, builder and scout (tool, hat, pack and
       apron per job, team color on a big area)
2. [ ] Buildings readable at a glance (one signature silhouette per type, roof color families by
       role, trade props that grow with levels) ([plan](art-direction-2026-12-22.md))
3. [ ] World dressing: sandy paths between buildings, bushes and flowers near towns, carts and
       fences, softer trees, water foam edge
4. [ ] RTS interface: bottom command card (portrait, stats, 5x3 order grid with hotkeys),
       idle-worker and army buttons, minimap tools
5. [ ] UI sounds (clicks, alerts) with a volume setting
6. [ ] The enemy village becomes a real AI player using the same brain as the scripted town
       ([player-brain.md](player-brain.md)): perception → goals → arbiter, personality numbers
       (moved from GAMEPLAY_PARKED; part of E above)
7. [ ] AI: self-building (demand-driven labor, spend before storing, research by bottleneck, site
       priority); guarding (wall tiers with threat, trenches across approach routes); scouts for
       the war council; remove hard-coded map offsets; tests (no-idle share, placement invariants,
       siege survival) (moved from GAMEPLAY_PARKED)

## Waiting on the user

- [ ] Questions in [rivals-diplomacy.md](rivals-diplomacy.md): how many rival towns, allies from the
      start, can you win by alliance or trade, is the raiders' village a permanent bandit faction

- [ ] Lab pick: **Ruins** (new category: Charred Frame, Tumbled Walls, Marked Ground)

- [ ] Lab review (ninth batch): 9 categories marked "Needs your review" with new options to pick:
      Mining Workshop, Storehouse (Crane Store), Forester, Scriptorium, Watchtower, Builder's Yard,
      Training Yard, Town Houses (Spider-web Town: plaster, Timber, Stone); Ranch changed in place

- [ ] Lab review (eighth batch): 14 categories marked "Needs your review" (every building bigger with
      a trade sign and its landmark; Spider-web Town; General Store renamed General Storage). Training
      Yard: the changes are on Training Camp; pick it if you like it

- [ ] Lab picks (sixth batch): bigger-plot options in Training Yard, Throwing Range, Horse Ranch,
      Woodcutters, Wallwright, Builder's Yard, General Store, Workers' Guild, Scriptorium,
      Watchtower; new ideas for Forester, Storehouse, Mining Workshop; Town Houses Growing Town.
      Note: the picks still showing are the small ones, so in game they now sit on bigger plots

- [ ] Lab picks (2026-12-24): **Town Houses** (round 2), **HUD** round 5 (Guild Ledger, Oak &
      Parchment, Painted Keep) or round 4, **Woodcutters** round 3 (Sawyers' Lodge, Timber Yard
      Camp), **Wallwright** (Rampart Section now follows research; Defense Practice Yard),
      **Militia** round 3 (Hide Warband Refined, Painted Warband)
- [ ] Lab picks (2026-12-24, third batch): Militia (incl. ready-made Men-at-arms, Knights,
      Northmen), Woodcutters (Forest Sawmill, Woodsmen's Longhouse, growing Sawyers' Lodge),
      Wallwright (Gatehouse Yard, Palisade Fort), Town Houses (Quiet Homes, Faded Cottages, Tiny
      Hamlet), Far-away People (Likeness), HUD round 6 (Warlord's Bar, Imperial Atlas, Keep &
      Banner), People (ready-made Peasant, Ranger); plus the earlier ready-made buildings
- [ ] Question: **ready-made people.** Which way for all people: our own figures improved, or
      ready-made characters on our rig (Men-at-arms look best; KayKit/Quaternius chibi ones need
      their heads shrunk)? If ready-made, which pack's look?
- [ ] Question: may the camera keys be remapped so selected units get command-card hotkeys?
- [ ] Lab picks still open: People Style (True to Life picked; the user wants better bodies:
      see the question above)

- [ ] Lab pick: **Animation** (Hand-keyed, Motion Library, Library Work with Our Walk)
- [ ] Lab picks (2026-12-24, fifth batch): the new yard options in 13 building categories (Timber
      Yard, Wallwrights' Compound, Mine Yard, Nursery Yard, Builders' Works, Cloister Garden, Guild
      Courtyard, Market Yard, Store Yard, Drill Yard, Javelin Field, Stable Yard, Lookout Tower);
      Town Houses growth (Streets, Close-packed Town, Village Clusters); HUD round 7 (14 themes)

## Backlog

- [ ] **Day and night cycles** (from the user's `todos`)
- [ ] More soldiers and siege: trebuchet, battering ram (breaks walls and gates), siege tower,
      catapult, bow and arrow, crossbow (user's `todos`)
- [ ] More from mining: a smithy that makes and uses metals; armour; metal-strengthened walls;
      weapons (user's `todos`)
- [ ] A building where soldiers' commands are learned: scout, patrol, group army, the horn that
      calls fighters (user's `todos`)
- [ ] Sawpits as "buildings cost 10 % less wood" (needs a cost effect)
- [ ] Jump-in scenarios on the Highlands map; make it the default map once the user has tried it
- [~] Diplomacy, trade and limited resources between players: planned in
  [rivals-diplomacy.md](rivals-diplomacy.md). Step 1 started: rival towns played by the brain
  (`sim/rivals.ts`, `?rivals=N` or Dev tab → Rival towns, Highlands); at war with everyone.
  Next: fog per AI player, personalities, then relations

- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [ ] Scale and engine: flow fields for big armies, instanced skinned units with animation LOD,
      terrain LOD, the sim in a Web Worker once AI players multiply
