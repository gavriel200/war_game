# Plan: economy, tech tree, ground (M1)

The user's request of 2026-11-16, broken into phases. Each phase is its own
branch, merged when `npm run check` is green. New looks always go to the
Design Lab as options first.

## Design principles (how it should work as an engine)

- **One source of truth per fact.** Resources live in buildings (each
  building has a `store`); the player's total is computed, never stored
  twice. Unit stats come from `unitStat()` (base def × researched
  modifiers), never read raw from `UNIT_DEFS` in systems.
- **Data-driven.** Techs, buildings, line structures, ground surfaces and
  their numbers live in `sim/config.ts` (and `sim/tech.ts`) as plain data.
  Effects are modifiers, so new techs are config, not code.
- **Ground is a grid layer, not entities.** Roads, worn paths and trenches
  are per-cell values in typed arrays (`world.ground`), the same 0.5 m grid
  as navigation. Movement cost = terrain cost × surface factor. Rendering
  draws the whole layer as one overlay texture (one draw call), updated only
  where cells changed. Fences are cell blockers.
- **Cheap per tick.** Growth, wear decay and "town" wear run on slow timers
  (every 1–2 s), not every tick. Foot traffic only bumps a counter. All
  integer or deterministic math; randomness from the world RNG.
- **Commands only.** Every player action (place, assign, research, toggle
  route mode, dev "give") is a Command.

## Phases and tasks

### P1 · Limits and visibility

- [x] Population cap: town hall gives 8, raised by techs later; training
      refuses when full; HUD shows `pop 3/8`
- [x] HUD shows capacity for every resource (`40/200`)
- [x] Gold is stored at the mining workshop (town hall stores wood, stone)
- [x] Dev panel (Dev tab, dev builds only): add resources to yourself (a
      `devGive` command, so it stays deterministic)

### P2 · Resources live in buildings

- [x] `Building.store`; deposits go into that building; capacity per
      building and resource (def + tech bonuses)
- [x] Player totals computed from stores; spending takes from stores
      (deterministic order), refunds go back where there's room
- [x] Storehouse building: big capacity for the resources the player
      ticks (filter command); buildable now, research unlock comes in P4
- [x] Town hall storage upgrades (tech)

### P3 · Construction rework

- [x] Placing creates a blueprint (ghost) and nobody is sent automatically
- [x] Player assigns workers/builders (right-click, or "+ worker" on the site)
- [x] Builders haul the cost from storage to the site (fetch → deliver),
      then build; status "waiting for materials" if none in stock
- [x] When done, builders go back to what they did before (resume task)
- [x] Cancel a blueprint: delivered materials go back to storage

### P4 · Tech tree (research)

- [x] Research at the town hall: one at a time, cost + time, prerequisites
- [x] Modifiers: walk speed, speed while carrying, chop speed, mining speed,
      carry capacity, build speed; unlocks (builder, storehouse, roads,
      trench, fence); storage and population bonuses
- [x] Research tab: a tree with branches (Workers, Miners, Building,
      Logistics, Defense), locked / available / researching / done states

### P5 · Builders

- [x] Builder unit, trained at the town hall once researched; builds and
      hauls faster; techs to improve them
- [x] Hammer tool + hammering animation; lab options for the builder look

### P6 · Roads and route choice

- [x] Ground layer + surface cost factors; A* with an admissible heuristic
      for costs below 1
- [x] Line tool (click a start, then click along the way) for roads: dirt (free), wood,
      stone; built like buildings (per-cell cost, hauled)
- [x] Route mode toggle: Fastest (uses roads, avoids slow ground) or Direct
      (shortest, ignores road bonuses and slowdowns)
- [x] Overlay rendering; lab options for the three road looks

### P7 · Trenches and fences

- [x] Trench line: slow to cross (climb down / up), drawn dug into the
      ground; climb animation when entering / leaving
- [x] Fence line from wood: blocks movement; lab options for the look

### P8 · Living ground

- [x] Foot traffic wears grass into faint paths (weaker than a dirt road),
      which fade back when unused
- [x] Around buildings the ground slowly turns to trodden earth (town look)

### P9 · Living forest

- [x] Mature trees occasionally seed a sapling nearby on free, suitable
      ground (never crowded, never on roads, buildings or paths)
- [x] Stages sapling → young → mature, each yielding more wood
- [x] Cut-down stumps fade away over time
