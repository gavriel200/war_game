# To-do list

**The one list of what to do next.** Read it at the start of every session; add every new request
here before starting it; tick `[x]` when it merges into master (then move it to [DONE.md](DONE.md)
at the next tidy-up); `[~]` + a note when partly done. Detail plans live beside this file and are
linked from their item.

Order: **Now** (being worked on) → **Next** (in this order) → **Waiting on the user** (picks and
questions; don't guess these) → **Backlog**.

## Now

- [ ] **Art direction, phase 2: people readable at a glance** ([plan](art-direction-2026-12-22.md),
      [style guide](../ART_STYLE.md))
  - [x] People Style (new lab category): one pick sets head, hand and overall size for everyone
        (True to Life, Storybook, Heroic, Toy Soldier; far figures follow)
  - [x] Soldiers distinct by kind: militia round 2 (Warband by Kind, Levy Ranks): own headgear
        per kind (fur cap, nasal helm, kettle hat, leather cap…), team color on a big area, Wicker
        Shields as team-painted round and kite shields
  - [ ] Jobs distinct: new rounds of the worker, miner, builder and scout (tool, hat, pack and
        apron per job, team color on a big area), in the picked People Style

## Next

1. [ ] Art phase 3: buildings readable at a glance (one signature silhouette per type, roof color
       families by role, trade props that grow with levels)
2. [ ] Art phase 4: world dressing (sandy paths between buildings, bushes and flowers near towns,
       carts and fences, softer trees, water foam edge)
3. [ ] Art phase 5: RTS interface: bottom command card (portrait, stats, 5x3 order grid with
       hotkeys), idle-worker and army buttons, minimap tools (needs the camera-key remap: ask)
4. [ ] The enemy village becomes a real AI player using the same brain as the scripted town
       ([player-brain.md](player-brain.md)): perception → goals → arbiter, personality numbers
5. [ ] Scale: flow fields for big armies, instanced skinned units with animation LOD, terrain
       LOD, the sim in a Web Worker once AI players multiply
6. [ ] Jump-in scenarios on the Highlands map; make it the default map once the user has tried it

## Waiting on the user

- [ ] Lab picks: **World Colors** (new), **People Style** (new), **Militia** (round 2), **Ground** round 4, **Fog** round 2, **HUD theme**
      (round 3: Carved Oak, Ledger & Leather, Forged Iron), **Woodcutters' Hall** and
      **Wallwright's Yard** (round 2 camps), **Base Flag** (painted cloth, review)
- [ ] Question: a new game has raids on with the first band at 10 min, but soldiers need town hall
      III (~36 min); two clubmen burn an undefended town. Delay the first raid, or arm villagers?
- [ ] Question: training and research pay instantly from storage. Proposal: a learner or trainee
      carries the cost from the nearest store on the way in (changes every pacing number)
- [ ] Question: may the camera keys be remapped so selected units get command-card hotkeys?

## Backlog

- [ ] AI: self-building (demand-driven labor, spend before storing, research by bottleneck, site
      priority); guarding (wall tiers with threat, trenches across approach routes); scouts for
      the war council; remove hard-coded map offsets; tests (no-idle share, placement invariants,
      siege survival)
- [ ] Sawpits as "buildings cost 10 % less wood" (needs a cost effect)
- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [ ] UI sounds (clicks, alerts) with a volume setting
- [ ] Diplomacy, trade and limited resources between players (the user's direction for later)
