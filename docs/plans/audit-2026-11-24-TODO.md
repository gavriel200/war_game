# Sweep of every request so far (2026-11-24)

User: "go over all old chats and all the todos … check if anything was missed".
Every message from the chats of 2026-11-14 → 11-24 was checked against the
code and the plan files. Most is done (see the M1 … M2.4 checklists). This
file lists what was **missed, half done or still open**, ticked as it merges.

## Done in this round (branch `perf/zoom-lod`)

- [x] FPS meter as a dev option (Dev tab, `?fps=1`)
- [x] Zoomed-out speed: far-away people as an instanced crowd (4 looks in the lab)
- [x] Found while measuring: sieges stalled (6 fps) on raiders chasing people behind walls; fixed
- [x] Graphics presets High/Medium/Low (Dev tab, `?gfx=`)

## Found unhandled

- [ ] Lab notes never handled: **Base Flag** (crowned-gonfalon: "the cloth clips through the
      pole") and **Hawk** (no pick: each hawk a different color, sits on the scout's arm when not
      flying, a better bird model)
- [ ] Level looks for the **Forester's Lodge** and **Mining Workshop**: asked on 11-17 ("designs for
      leveling up the existing buildings"); every other building has them, these two look the same
      at every level (options first)
- [ ] Options never offered (options-first gap): construction sites and saplings use a look nobody
      picked

## Asked, still open (by size)

- [ ] **Full zoom-out to a top-down 2D strategic map** (11-22: "allow a full zoomout for topdown view
      with simple 2d showing the map"); map style options in the lab first
- [ ] **HUD restyle** (11-22: "the look of the UI looks very meh"): 2–3 themes + an icon set in the lab
- [ ] **Player brain** for the future enemy AI (11-22: "deeper thinking of logic for a player"):
      the 11 steps in [player-brain.md](player-brain.md) "Still open"
- [ ] **Defenses building** (walls, gates, trenches, towers topics) and merging the duplicate small
      speed bonuses ([M2.4](M2.4-answers-TODO.md))
- [ ] Pack horses pull the researched sledge (the lab shows it, the game still shows packs)
- [ ] Builders fetch from piles on the ground; training and research also hauled, not paid instantly
      (11-16: "resources need to be taken from where they are held")
- [ ] Mountains, river and a bigger map (11-14; parked by the user on 11-16 "we will come back to
      mountains later"): the frontier layout still exists in code

## Notes

- Graphify (11-22: "make sure you use graphify"): `graphify-out/` was last built 2026-11-23;
  rebuild after this round so it knows the new modules.
- Stale roadmap line removed: plank boards already run along the road (M2.4).
