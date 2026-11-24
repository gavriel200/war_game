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
- [ ] Later, for armies of thousands: nav version counter → flow fields per army goal
- [~] Sim in a Web Worker: not now. The sim is ~5% of a frame even at ~800 units, and the
  renderer reads the World directly everywhere; a worker means mirroring it every tick.
- [ ] Shadows: the shadow pass is ~18% of a busy frame; smaller shadow range or
      fewer casters (trees far off), as a quality setting
- [ ] Graphics quality setting for weak GPUs (shadow map size/range, pixel ratio, MSAA)
      — a look change, so offer it as options first
- [ ] Later: instanced skinned units (one draw per unit type), animation LOD by distance
- [x] Update docs (ARCHITECTURE scaling plan, ROADMAP, DECISIONS) and merge to master
