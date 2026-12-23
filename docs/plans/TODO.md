# To-do list

**The one list of what to do next.** Read it at the start of every session; add every new request
here before starting it; tick `[x]` when it merges into master (then move it to [DONE.md](DONE.md)
at the next tidy-up); `[~]` + a note when partly done. Detail plans live beside this file and are
linked from their item.

Order: **Now** (being worked on) → **Next** (in this order) → **Waiting on the user** (picks and
questions; don't guess these) → **Backlog**.

**Focus (2026-12-23): user experience and visuals.** Gameplay is parked with its open questions
in [GAMEPLAY_PARKED.md](GAMEPLAY_PARKED.md); don't start gameplay work until the user brings it
back. Style rules: [ART_STYLE.md](../ART_STYLE.md); UI rules: [UI_UX.md](../UI_UX.md).

## Now: the user's notes of 2026-12-24 (in this order)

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
- [ ] **Lab notes still open:**
  - [ ] Militia (Hide Warband): animation variants so a group doesn't move in lockstep; nicer
        models
  - [ ] Woodcutters' Hall (Camp & Sawpit): more natural placement, bigger houses, animation
  - [ ] Wallwright's Yard (Rampart Section): the samples follow the research (each topic appears
        and looks better with each step)
  - [ ] People: the capelet when the arms are raised high
- [x] **Scenarios (Wood End and others):** odd placements; the Horse Ranch outside the walls;
      randomize placement between runs but keep defense logic (behind walls, trenches to slow
      enemies, watchtowers with people in them). Done: a random seed per run (`?seed=N` replays
      one); the ranch goes inside the wall once it is laid; Wood End ends only when defended
      (wall, trenches, two towers manned, soldiers posted): seeds 1/7/42/123 all reach it in
      48–55 min
- [ ] **Posts:** soldiers can stand on walls with the wall-walk upgrades; scouts can man lookout
      points (view points) to see far
- [ ] **Jump-in scenarios further into the game** (later ages, bigger towns, armies)

Done on 2026-12-23 (lab notes): ground rim line, World Life (wind, birds, butterflies, pollen),
people joints and split skirts, HUD round 4, base flag default. See [DONE.md](DONE.md).

## Next

1. [ ] Jobs distinct: new rounds of the worker, miner, builder and scout (tool, hat, pack and
       apron per job, team color on a big area)
2. [ ] Buildings readable at a glance (one signature silhouette per type, roof color families by
       role, trade props that grow with levels) ([plan](art-direction-2026-12-22.md))
3. [ ] World dressing: sandy paths between buildings, bushes and flowers near towns, carts and
       fences, softer trees, water foam edge
4. [ ] RTS interface: bottom command card (portrait, stats, 5x3 order grid with hotkeys),
       idle-worker and army buttons, minimap tools
5. [ ] UI sounds (clicks, alerts) with a volume setting

## Waiting on the user

- [ ] Lab picks: **Town Houses** (new), **HUD** round 4 (Leather-bound Ledger, Illuminated Ledger)
- [ ] Question: may the camera keys be remapped so selected units get command-card hotkeys?
- [ ] Lab picks still open: Militia round 2 (Warband by Kind, Levy Ranks), People Style
      (Storybook, Heroic, Toy Soldier were offered; True to Life picked)

## Backlog

- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [ ] Scale and engine: flow fields for big armies, instanced skinned units with animation LOD,
      terrain LOD, the sim in a Web Worker once AI players multiply
