# Visual / art review: War Game (2026-11-22)

Read-only review. All screenshots are headless Edge (SwiftShader), 1600x900, in
a temp folder that was not kept (named `vis\` below). The dev server was already running and was left running.

Coverage note: `siege`, `militia` and `hall3&cam=...` timed out headless (the scenario "Playing the Wood
Age" pre-roll is CPU-bound and other agents were also running Edge); `vis\siege.png` and
`vis\hall3far.png` only show the loading card. Town-scale views come from `hall2`, `hall3`
(`hall3.png`, one level up) and `woodEnd`; zoom levels come from demo maps.

## Overall verdict

Models are charming and cohesive (low-poly, flat-shaded, warm wood + team blue). Trees,
rocks, hall, stores and walls read well. What makes the game look "messy" is almost
entirely **the ground layer** (moor mottling, road painting, worn ground, trench overlay)
and **floating UI fragments** in the world. The HUD has a nice brass/wood frame, but its
content is text-heavy with almost no imagery, so it reads as a form, not a game.

---

## P1: Fix first (biggest visual wins)

### 1. Roads are blobs, not roads (user: "too messy")

- `vis\woodEnd.png`, `hall3.png`: the dirt road is a 3-5 m wide brown smear that
  snakes, widens and pinches unpredictably, runs off-screen, and is the same hue as the
  worn ground around the base, so the town sits on one brown carpet with darker brown
  rivers through it. Roads do not visibly connect doors to each other.
- `vis\roadsclose.png`: plank and stone road ends look like torn paper; planks are cut
  into jagged shards by the wobbly outline; the stone road is a ragged ribbon.
- Cause (code): chosen style `country-tracks` in `src/render/catalog/roads.ts` has
  `wobble: 2.4` cells (default 0.6), `contrast: 1.35`, and `worn` (0x8a6c44, alpha .75)
  is very close to `dirtRoad` (0x6e4c2c).
- The lab preview (`vis\labroads.png`) shows three short parallel strips on a green
  disc, so the wobble looks charming there and only turns into mush on long in-game
  runs with junctions and worn ground. The lab is not showing the real case.
- Suggestions:
  - Wobble ~0.5-0.8 cells, constant width; meander via the path's centreline, not the edge.
  - Clear hierarchy: worn ground = desaturated, low alpha, no edge; dirt road = darker,
    crisp-ish edge with a 1-cell lighter "shoulder"; plank/stone = straight-edged with kerbs.
  - Snap plank/stone boards to the road direction (per segment) and add end caps.
  - Rounded joins at junctions; a short "apron" where a road meets a building door.
  - Add a lab preview that is a little crossroads with a building and worn area
    around it, in the real moor ground, at game camera distance.

### 2. Trench "green patches" (user complaint confirmed)

- `vis\roadsclose.png` (bottom right): a sharp-edged flat green wedge is painted over
  the trench bank, clearly the ground overlay's grass colour spilling over the bank
  mesh. Also small green flecks inside the trench wall in `vis\trenchclose.png`
  (around the bend), and grass blades/flora standing on the banks.
- Banks themselves (`vis\trenchclose.png`, `vis\labtrench.png`): large flat-shaded
  brown slabs with big triangle facets; they look like folded cardboard more than
  heaped earth, and they are as wide as the trench itself. The wall striations moire
  at mid zoom.
- Suggestions: exclude trench cells (and a 1-cell margin) from the grass/flora
  scatter and from the overlay's green tint; give the bank top a darker earth-to-grass
  gradient (vertex colours) instead of a hard green edge; make banks lower/narrower
  with more, smaller lumps and a few clods and tufts; smooth the wall texture.

### 3. Base standard / flag looks bad (user complaint confirmed)

- `vis\flagclose.png`, `vis\hall2.png`, `vis\battle.png`: a rigid flat board on a very
  thin pole; the crown is gold sticks with white balls that read as confetti/dice dots;
  the swallow tail is two separate triangular prisms that look detached; the white
  border is barely visible. From the default camera it is a small blue rectangle that is
  often half-hidden by the roof, and edge-on from other rotations.
- Code: `baseStandard()` in `src/render/catalog/townHallLevels.ts` (box banner + 3-sided cones).
- Suggestions (as lab options): a cloth banner with 3-4 vertical segments bent in a
  gentle S (or a cheap vertex-shader wave in render), a thicker pole with a cross-bar
  and finial; a simple bold heraldic charge (one shape: a crown silhouette, a tower, a
  chevron) as one flat shape in gold, no small spheres; place it so it clears the roof
  line from the default camera (taller, or in front of the door on a plinth); consider
  a second pennant on the roof ridge so the hall reads from far zoom.

### 4. Ground mottling reads as stains/blight

- `vis\far.png`, `vis\hall2.png`, `vis\battle.png`: purple-grey moor patches and round
  brown dirt blotches cover ~40% of the map with soft blurry edges, reading as stains
  or a texture-loading artefact. At far zoom they compete with forests and the town.
- Suggestions: fewer, larger patches with a defined edge (heather/scree areas), shift
  the purple-grey toward warm grey-olive, reduce the contrast between patch and grass,
  keep strong contrast for gameplay things (resources, roads, buildings).

### 5. Floating stray bars in the world

- `vis\selhall.png` (dark dashes at ~300,190 / 850,150 / 1530,505),
  `vis\roadsclose.png` (~820,295), `vis\selworker.png` (green bar above the forest at
  ~490,178): resource/progress amount bars hovering in mid-air with no visible owner.
  They look like rendering glitches.
- Suggestion: only show amount bars on hover/selection or when partially used; give
  them a background, a small icon, and anchor them close to the object.

## P2: HUD / UI ("meh")

### 6. Build menu: every building has the same icon

- `vis\tabbuild.png`: Mining Workshop, Builder's Yard, Workers' Guild, Horse Ranch,
  Training Yard, Throwing Range all use the same little house with a blue X flag
  (`workshopIcon` reused). Locked items become a grey copy of it. Cards are text walls.
- Suggestions: per-building icons, ideally rendered from the actual 3D model (offscreen
  thumbnail of the chosen variant; it then always matches the lab pick). Bigger
  thumbnail (64-80 px), name + cost on one line, one-line description, details in a
  tooltip. "Build at level II/III" chips float outside the card; move them inside.

### 7. Research tree is hard to read

- `vis\tabresearch.png`: connector lines cross under cards and each other (orange
  curves sweeping across the Workers' Guild section), solid vs dashed meaning unclear,
  a horizontal scroll bar appears, no icons on topics, "Learned" green cards dominate
  while the available ones (what matters) are the dull brown ones.
- Suggestions: lay each building's field out as columns by tier with straight
  orthogonal connectors inside its own box (no cross-section lines; show
  cross-field prerequisites as a small "needs: X" tag); make available topics the
  brightest state, learned ones muted with a check, locked ones dim; add a small icon
  per topic; avoid horizontal scrolling.

### 8. People tab is mostly empty

- `vis\people.png`: 5 rows of "N Idle" with a full bar of unclear meaning, no
  portraits, ~70% empty panel. "Melee soldiers 3/0" in red and "9/8 people" look like errors.
- Suggestions: grid of unit-type cards with portrait (the HUD already has worker/miner
  /builder portraits), count, activity breakdown as small icon chips (chop, mine, carry,
  idle), click to select. Explain the cap ratio or show it as "9 people (8 housed)".

### 9. Selection panel

- `vis\selhall.png`, `vis\selworker.png`: good structure, but it sits bottom-centre over
  the playfield (it covered the store and road just below the hall). The selected
  building's outline is a thin white line; the selected worker is hard to find.
- Suggestions: anchor the panel bottom-left next to the dock (classic RTS) or
  make it a lower strip; use a team-coloured ground ring + subtle glow for selection.

### 10. Dock badge overlaps label; resource icons

- `hall3.png`, `vis\hall2.png`: the "N idle" badge on the People button
  covers the label ("1[2 idle]"). Move the badge to the top-right corner like the hotkey.
- Stone and gold icons in the top bar are both grey rock piles (gold only has tiny
  yellow flecks; `GOLD_ICON` in `src/ui/icons.ts`); make gold a clearly golden nugget/coin.
- Typography: Palatino headings + Segoe UI body is fine; body text in cards and rules is
  small (~11 px) and low contrast (`--muted` on dark wood). Raise to 13 px and lighten.
  The wood-grain background is busy behind small text; flatten it under text blocks.

### 11. Rules tab

- `vis\rules.png`: functional; segmented toggles do not show which state is on clearly
  (Off vs "Every few minutes" look almost the same). Use a filled pill for the active state.

## P3: Cohesion and readability

12. **Saturated team-blue pyramid roofs** (`vis\woodEnd.png`, small towers/stores):
    the pure blue roof is the loudest thing on screen and clashes with the earthy
    palette. Keep team colour to cloth (banners, trims, shields), not whole roofs.
13. **Unit readability**: workers, militia and slingers are all small blue figures at
    the default zoom (`vis\battle.png`). Give soldiers a distinct silhouette cue (shield,
    helmet, spear length) and larger team-colour area; consider a tiny type pip at far zoom.
14. **Far zoom / LOD** (`vis\far.png`): the town is a small spot; there's no landmark.
    A taller banner/roof finial, a stronger worn-ground ring and a bolder road would help.
    Units disappear; minimap carries the load. Consider strategic icons beyond ~70 m.
15. **Plan/ghost lines**: white dotted lines from the hall (`vis\woodEnd.png`) and the
    translucent orange road-site rectangle (`vis\roadsclose.png`) look like stray marks;
    use a team-tinted dashed outline with a small icon at the end.
16. **Lab previews vs game context** (`vis\labwarehouse.png`, `vis\labroads.png`):
    previews sit on a bright flat green disc with a pale sky, so colours and scale are
    judged in a different setting from the game. Add a "game ground" backdrop toggle
    (moor texture, game sun/shadows, game camera pitch and distance).
17. **Level roofs change colour** (I: mustard thatch, III: red): fine as progression,
    but red is used nowhere else; make sure the palette for later levels is planned.

## Questions for the designer

1. Roads: do you want roads to read as **built, tidy lanes** (straight-ish edges,
   kerbs) or **organic tracks** but thinner and calmer? Should worn ground fade much
   more so roads stand out?
2. Trenches: keep the high earth bank, or prefer a lower, narrower spoil bank?
   Should grass grow right up to the rim or should there be a bare earth margin?
3. Base flag: one big standard by the door, a roof-ridge pennant, or both? What
   heraldic charge should the player have (crown, tower, animal), and should players
   be able to pick it?
4. HUD icons: OK to render building/unit icons automatically from the chosen 3D
   models (always in sync with the lab), or do you want hand-drawn 2D icons as a
   separate lab category?
5. Research tree: per-building columns (simpler) or one big connected tree (more
   "skill tree" feel but more crossings)?
6. Selection panel: bottom-centre (current) or bottom-left next to the dock?
7. Team colour: should it stay off whole roofs (cloth only), as suggested?
8. Ground: keep the purple heather patches but calmer, or move to a plainer green
   with occasional scree?
