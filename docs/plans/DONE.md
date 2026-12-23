# Done (archive of the to-do list)

Finished items, moved out of [TODO.md](TODO.md) on 2026-12-23 so it stays short. Git history has
the details; this keeps the "what was asked and delivered" story in one place.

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
