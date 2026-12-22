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

## Now: the lab notes of 2026-12-23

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

- [ ] Lab picks: **World Life** (new), **HUD** round 4 (Leather-bound Ledger, Illuminated Ledger)
- [ ] Question: may the camera keys be remapped so selected units get command-card hotkeys?
- [ ] Lab picks still open: Militia round 2 (Warband by Kind, Levy Ranks), People Style
      (Storybook, Heroic, Toy Soldier were offered; True to Life picked)

## Backlog

- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [ ] Scale and engine: flow fields for big armies, instanced skinned units with animation LOD,
      terrain LOD, the sim in a Web Worker once AI players multiply
