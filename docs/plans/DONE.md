# Done (archive of the to-do list)

Finished items, moved out of [TODO.md](TODO.md) on 2026-12-23 so it stays short. Git history has
the details; this keeps the "what was asked and delivered" story in one place.

## 2026-12-25/26: the user's notes (groups A–I), the ninth lab batch and the night run

- [x] Lab notes, ninth batch, all handled with several options each (Prospectors' Camp, Ore Tipple;
      Crane Store Tower Crane, Gantry; Nursery Grove Roomy, Garden Rows; Growing Study Roomy, Tower
      Study; Warden's Tower Fire Arm, Beacon Pole, Fire Mast; Builders' Yard Arch, House, Great
      Crane; Riding Grounds without the hay crane; Training Camp Open, Tent Lines; Spider-web Town
      redone small and close with plain houses in three looks, streets off built roads, dust)
- [x] **Engine review** done: [engine-review.md](engine-review.md). Keep three.js, TypeScript and the
      deterministic sim; scale with profiling combat, instanced trees, a three-tier crowd (baked
      animation for the middle tier), the sim in a Web Worker, flow fields, terrain LOD; WebGPU later.
      The steps are in Next. (user: "make sure we are still running at the best engine and stuff for this
      type of game to hit the right performance and gameplay"): measure the frame and tick budget at
      scale (stress, many AI players), research what big browser RTSs use, write the findings and
      a plan (keep three.js or not, Web Worker sim, instancing, LOD, flow fields)
- [x] A plan for other AI players with politics and trading: [rivals-diplomacy.md](rivals-diplomacy.md)
      (rival towns first, then war, peace and alliance in the sim, standing, a Market and trade carts)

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
- [x] **Easier clicking:** (done: people pick as a capsule from feet to head on screen, wider when zoomed in; buildings already pick by their whole footprint) bigger click targets for people, buildings, towers; check every clickable
      thing in the game
- [x] **Hover names:** (done: after 0.35 s, a name, what it is and what it is doing; enemies show their side) hovering a unit, building or resource shows a small name label

**G. Economy and progression**

- [x] **No storage in the town hall:** a new game starts with a storehouse; all goods go to stores
      (done: the hall keeps nothing; Hall Cellar became Store Cellars, +100 wood in every store)

**H. Research and build menus**

- [x] **Research progress in the world:** a bar beside the building that is learning (done: a gold bar over your learning buildings, dimmed while it waits)
- [x] **"Waiting for a learner"** (done: on the building's label and its topic in the tree) shown on the building and the tree when research is paid but
      nobody is learning
- [x] **A close button** on side menus (research tree and others) (done: in the side panel the other tabs shrink to icons so the close button always shows)
- [x] **Locked buildings:** (done: the build menu lists what can be built and the next step only; a locked card opens its topic in the tree and points it out) show only what can be built or researched now (hide what is further
      ahead); clicking a locked one shows where it is in the tree or goes to the building that
      opens that tree

**I. Gameplay review**

- [x] Play through the game and list what is still missing or weak: [gameplay-review-2026-12-26.md](gameplay-review-2026-12-26.md);
      its items are in Next (victory and defeat done)

## 2026-12-22: art direction pass from the user's reference images ([plan](art-direction-2026-12-22.md))

- [x] Audit against the references (screenshots of built towns): ground blotches, black fog, brown
      sameness of buildings, small samey people, murky materials
- [x] Phase 1: World Colors (new lab category, 4 looks recolor every building + daylight), Ground
      round 4 (Storybook Meadow, Sunny Pasture), Fog round 2 (Sunlit Haze, Cloud Sea)
- [ ] Pick World Colors, a new ground and a new fog in the lab
- [ ] Phase 2: people distinct at a glance (new rounds per unit category)
- [ ] Phase 3: buildings distinct at a glance (signature silhouettes, roof color families, props)
- [ ] Phase 4: world dressing (paths, bushes, flowers, carts, water foam)
- [ ] Phase 5: RTS interface (bottom command card with icon grid, idle/army buttons, minimap tools)
- [ ] Phase 6: scale (flow fields, instanced skinned units, terrain LOD, sim in a worker)

## 2026-12-21: lab notes round (flag, camps, HUD)

- [x] Record picks: hawk (red-tailed buzzard), far figures (block folk), strategic map (war table) final
- [x] Base flag: no clipping/hidden parts while it waves; the symbol is painted on the cloth and moves with it
- [x] New-game setup: choose flag, player colour (tints buildings, people, flag) and symbol
- [x] Wallwright's Yard (earthworks camp): round 2 (Rampart Section, Sample Row); props showing what it researches (walls, gates, towers, trenches)
- [x] Woodcutters' Hall (camp): round 2 (Camp & Sawpit, Felling Camp); more wood-cutting life around it: sawpit, saws, log stacks, chopping block…
- [x] HUD theme: round 3 from real game references with real art (CC0 textures and frames, OFL fonts) and
      engraved symbols instead of emoji: Carved Oak, Ledger & Leather, Forged Iron (pick in the lab)

## 2026-11-28: UI/UX pass ("improve it as much as you can, not like a web made by AI")

- [x] Audit against the genre (AoE, Stronghold, Anno, Manor Lords, Civ): screenshots of every screen
- [x] Game menu (Esc / F10 / ☰): pause, Settings (graphics, FPS, panel size, hover cards, edge pan,
      pan speed; remembered), Controls, Design Lab, Restart with confirmation
- [x] Build as a side palette with the map in view; `1`–`9` place the numbered cards
- [x] Shape token `--round` on every radius; two square-cut HUD themes in the lab
- [ ] Pick a HUD theme in the lab (now 6 options, incl. Square-cut Oak and Iron-bound Oak)
- [x] UI knowledge for later work: docs/UI_UX.md (layout, how to reach everything, key map, look and
      performance rules, screenshot tools), linked from CLAUDE.md; ADR 052
- [ ] Later: command-card hotkeys for selection actions (needs camera-key remap; ask), UI sounds, icon set

## 2026-11-25

- [x] Wild horses looked like floating blobs: unit batching hid their merged legs with the unused rider model
- [x] The wood research building and the tree-growing building are separate: new Woodcutters' Hall
      (Sharp Axes, Felling Saws, Sawpits); the Forester's Lodge only tends the woods (its levels keep more trees)
- [~] Pick the Woodcutters' Hall look in the lab (4 options): camp liked, more props asked (2026-12-21)

## Round 2026-11-24: "do all, see it is perfect"

### 1. Strategic map (full zoom-out → top-down 2D map)

- [x] Map styles as options in the lab first (Strategic Map: Parchment & Ink, Painted Relief, War Table, Clean Plan) — pick pending
- [x] Zooming out past the 3D limit (or Tab) opens a flat top-down map; zooming in past its closest returns at the cursor
- [x] The map shows terrain, water, forests, deposits, roads, walls, buildings (signs) and units, under the fog
- [x] Works as a command view: wheel/middle-drag/WASD, select, box-select, every right-click order (it is a PickSource)
- [x] Fights pulse on it; the outline of where the 3D camera was
- [x] Performance: nothing 3D is drawn while it is open (siege +300 units: 60 fps, 2 ms a frame)
- [x] Tests (map transform), help text, docs

### 2. UI/UX far better (selection, HUD, menus, everything)

- [x] Audit every screen (screenshots of top bar, dock tabs, selection panel: unit, group, building)
- [x] HUD themes as options in the lab first (Dark Oak, Parchment & Leather, Iron & Slate, Royal Banner;
      previews use the real hud.css; `?hud=` tries one in the game) — pick pending
- [x] Selected character / building: a live 3D portrait of the real model, a health bar, Stop/Guard/Patrol
      buttons with hotkey badges, a portrait per unit kind
- [x] Groups: chips per kind ("4 Clubmen") that keep only that kind; health strips on hurt units' cards
- [x] Top bar: income per minute per resource (+ tooltip)
- [x] Menus: build-at-level row joined to its card; the research side panel no longer covers the selection
- [x] `.` selects the next idle villager and looks at it
- [x] Performance: the selection outline drew the whole scene twice (53 → 26 fps on select); a mask of
      the targets only now (≈ 40 fps), portrait ≈ 1–2 ms
- [ ] Later: an icon set as options, sounds

### 3. AI: smarter simulation player and enemies (build, guard, attack)

- [ ] Brain structure: perception → goals → arbiter, personality numbers ([player-brain.md](player-brain.md))
- [ ] Self-building: demand-driven labor, spend before storing, research by bottleneck, site priority
- [~] Guarding: reserve meets the raid, repair after, towers manned, alarm rule exists; wall tiers with
  threat and trenches across approach routes still to do
- [~] Attacking: strike force, odds, retreat rules done (war council); scouts still to do
- [ ] The enemy village becomes a real AI player using the same brain (instead of the raid timer)
- [ ] Remove hard-coded map offsets; tests (no-idle share, placement invariants, siege survival)

- [x] The enemy village has a commander: waves muster at home, raid what they can reach outside walls
      first, turn out to defend the village, fall back to regroup when beaten (systems/raids.ts)
- [x] The scripted town's war council: the reserve meets a raid near town, builders repair after,
      offense towns raise more soldiers (up to 3 yards), strike when clearly stronger (towers counted ×3),
      break towers then the hall, fall back when beaten. Assault scenario: the village burns at ~54 min
- [x] Fixed an old deadlock: militia towns never got slingers (posted clubmen were never retrained);
      the Militia scenario ran to its 90-minute cap
- [ ] **Question for the user:** a new game has raids on with the first band at 10 min, but soldiers need
      town hall III (~36 min). Two clubmen burn an undefended town. Delay the first raid, or arm villagers?

### 4. Defenses building

- [x] The Wallwright's Yard (Town Hall topic at hall II unlocks it): Fences, Palisades, Wall-walks, Gates,
      Watchtowers, Trenches, Staked Trenches studied there; 4 looks in the lab (pick pending)
- [~] Duplicate bonuses: Loggers' Paths merged into Felling Saws; Guild Tools' build part into Master Builders
  (+50 %). Still open: Sawpits as "buildings cost 10 % less wood" (needs a cost effect)

### 5. Pack horses pull the sledge

- [x] A worker with a pack horse and the sledge research: the horse drags the picked sledge/cart with the load (packs off)

### 6. Hauling

- [x] Builders fetch from piles on the ground (a pile nearer than the store goes first; it would rot)
- [ ] **Question for the user:** training and research still pay instantly from storage. Hauling them
      changes every pacing number; proposal: a learner or a trainee carries the cost from the nearest
      store on the way in, and the hall's own trainees (workers) are paid by a worker who brings it

### 7. Mountains, river, bigger map

- [x] The Highlands map (`?layout=highlands`, Dev tab): 248 m across, the starter town and groves in the middle,
      5 mountains with stone at their feet, a river with 4 fords, the enemy village beyond it, herds on both banks
- [x] The raiders and your people can reach each other over the fords (tested); 48 fps at play zoom on the laptop
- [ ] Jump-in scenarios on Highlands (they play the starter map); make it the default map once you've tried it

## Earlier leftovers (from the 2026-11-24 sweep: [audit](audit-2026-11-24-TODO.md))

- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [x] Lab picks waiting for the user: Far-away People, Hawk (round 2), Base Flag (review)
- [ ] Later: flow fields for armies of thousands, instanced skinned units, animation LOD

## 2026-12-23: lab notes (UX and visuals)

- [x] **Ground (Sunny Pasture):** a dark line around the mountains (the walkable rim): remove it;
      more small life: bushes, grass and fields moving in the wind
- [x] **World (Hearth & Timber):** more detail and small life: world animations (wind in grass and
      trees) and particle effects where they fit (chimney smoke, birds, butterflies, dust, leaves).
      Done as World Life (new lab category: Still, Gentle Breeze, Lively Meadow, Blustery); the
      ground's rim line is gone. Try in game: `?life=lively-meadow`
- [x] **HUD:** build on #8 Ledger & Leather: more life and shading, nothing clipping out of its
      box; study more indie and real game screenshots. Round 4: Leather-bound Ledger, Illuminated
      Ledger; order buttons wrap; button ink scope keeps costs, keys and labels readable
- [~] **People (True to Life):** better joints: shoulders, elbows, hips and knees connected, no
  cloth clipping through the body. Done: ball joints at elbows, wrists, hips and ankles; tunic
  skirt and apron split so each half follows its thigh. Still open: the capelet when the
  arms are raised high
- [ ] **Militia (Hide Warband):** a few animation variants (idle, walk, attack) so a group doesn't
      move in lockstep; nicer models
- [ ] **Woodcutters' Hall (Camp & Sawpit):** more natural placement of its parts, bigger houses,
      animation (saw working, smoke)
- [ ] **Wallwright's Yard (Rampart Section):** the samples around it follow the research: each
      researched topic (fence, palisade, wall-walk, gate, tower, trenches) appears and looks
      better with each step
- [x] **Base Flag:** all banners stay choosable (New game page and the hall's panel), the Chevron
      Banner is the default
