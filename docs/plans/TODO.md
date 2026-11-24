# Master to-do list

The one list of everything asked and not yet done (rule in CLAUDE.md). Add each
request here at the start of a task; tick `[x]` when it merges into master,
`[~]` + a note when partly done. Older detail checklists live beside this file.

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
- [ ] Guarding: alarm (villagers in, reserve to the breach, repair after), wall tiers with threat,
      trenches across approach routes, towers manned
- [ ] Attacking: scouts, strike squads, attack-move on the enemy when strong enough, retreat rules
- [ ] The enemy village becomes a real AI player using the same brain (instead of the raid timer)
- [ ] Remove hard-coded map offsets; tests (no-idle share, placement invariants, siege survival)

### 4. Defenses building

- [ ] A Defenses building (walls, gates, trenches, towers topics move there); looks in the lab first
- [ ] Merge the duplicate small speed bonuses (felling 15+15+10 %, building 30+30+15+15 %)

### 5. Pack horses pull the sledge

- [ ] A worker with a pack horse and the sledge research: the horse pulls the sledge (the lab look exists)

### 6. Hauling

- [ ] Builders fetch from piles on the ground
- [ ] Training and research pay by hauling too (not taken instantly from storage)

### 7. Mountains, river, bigger map

- [ ] Bring back the frontier layout (mountains, river with fords) as a bigger map, with the enemy village
- [ ] Scenarios, the bot and raids work on it; performance checked

## Earlier leftovers (from the 2026-11-24 sweep: [audit](audit-2026-11-24-TODO.md))

- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [ ] Lab picks waiting for the user: Far-away People, Hawk (round 2), Base Flag (review)
- [ ] Later: flow fields for armies of thousands, instanced skinned units, animation LOD
