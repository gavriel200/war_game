# Performance pass (branch `perf/scaling`)

Target machine: Ryzen 5 4500U (6 cores), Radeon Vega 6 iGPU (512 MB shared), 1080p60.
Tools: `?stress=N` (N extra units), `?batch=0` (no merging, for A/B), `npm run perf`
(headless sim per-system timing; `PERF_PROFILE=<dir>` writes .cpuprofile files).

## Measured

- Siege scenario: 18.5 → 33 fps, draw calls 6,194 → 2,154 (merging + matrix freezing).
- Sim, ~830 units: 41 → 5.6 ms/tick (collision 20.4 → 0.4, separation 7.8 → 1.3, path search 3.2× faster), bit-identical results.
- +300 units at play zoom: 29.5 fps (draw calls ~900). Siege: ~36 fps.
- Same scene in a 640×360 window: 41 fps → at full size ~7–8 ms a frame is GPU pixel work
  (4× MSAA half-float target, shadows): only a quality setting can buy that back.
- Units (skin mode): +100 units 19 → 32 fps, +300 units 10 → 21 fps (draw calls 10,185 → 1,776).
- Siege scenario now ~35 fps (30 fps vsync step; frame ≈ 27 ms CPU).
- Where a 300-unit frame goes now: three.js matrix updates (~18%), shadow pass (~18%),
  unit views + animation (~10%), batch checks (~4%), pathfinding (~5%).

## Round 2 (branch `perf/zoom-lod`, 2026-11-24)

Asked: zoomed-out models, an FPS meter, and a sweep of everything asked so far.

- Siege +300 units in the browser (first measured here): 6 fps, the sim ~130 ms a frame,
  78 % in A* from raiders chasing people behind walls (cut-off goals flood the map).
  Fixed with nav regions + a failed-spot memory (ADR 044): 36 → 2.9 ms per tick headless,
  6 → 27 fps at play zoom, 6 → 21 fps at max zoom. `tools/perf/siege.perf.ts` keeps the case.
- Far figures (ADR 045), max zoom: 21 → 36 fps; draw calls 1,520 → 686, triangles 3.1M → 1.4M.
- Graphics (ADR 046): the 4× MSAA half-float buffer was the GPU's limit zoomed out.
  Max zoom / play zoom: High 39 / 29, Medium 55 / 36, Low 60 / 54 fps.
- FPS meter in the Dev tab (`?fps=1`): fps, mean frame time, worst frame.

## Done

- [x] AutoBatch: merge still parts per scope, cached shared geometry (render/batching)
- [x] Freeze matrices of settled trees and idle finished buildings
- [x] Spatial grid for collision and separation (sim/core/spatialGrid.ts)
- [x] Stress load + sim perf script

## Next

- [x] Skin mode for units: one skinned mesh per unit, bones = joints/live nodes
- [x] Change checks staggered (units every 3rd frame, buildings 8th; full check every 4th)
- [x] Tried, no gain, reverted: freezing hidden rings/drops
- [x] Pathfinding: A* inner loop 3.2× faster, identical paths (checked on 3,000 queries)
- [x] Off-screen units: not posed or drawn, matrices frozen; water drops built on first use
- [x] Nav version counter (blockers/gates written through `addBlocker` / `setGateCell`)
- [ ] Later, for armies of thousands: flow fields per army goal (the version counter is in)
- [~] Sim in a Web Worker: not now. The sim is ~5% of a frame even at ~800 units, and the
  renderer reads the World directly everywhere; a worker means mirroring it every tick.
- [~] Shadows: measured, shadow map size makes no difference on the laptop; left as is
- [x] Graphics presets High/Medium/Low (Dev tab, `?gfx=`); canvas MSAA off (round 2)
- [x] Far-away people: instanced far figures past 55 m, 4 looks in the lab (round 2)
- [ ] Later: instanced skinned units (one draw per unit type), animation LOD by distance
- [x] Update docs (ARCHITECTURE scaling plan, ROADMAP, DECISIONS) and merge to master
