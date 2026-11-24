# Performance pass (branch `perf/scaling`)

Target machine: Ryzen 5 4500U (6 cores), Radeon Vega 6 iGPU (512 MB shared), 1080p60.
Tools: `?stress=N` (N extra units), `?batch=0` (no merging, for A/B), `npm run perf`
(headless sim per-system timing; `PERF_PROFILE=<dir>` writes .cpuprofile files).

## Measured

- Siege scenario: 18.5 → 33 fps, draw calls 6,194 → 2,154 (merging + matrix freezing).
- Sim, 831 units: 41 → 14 ms/tick (collision 20.4 → 0.4, separation 7.8 → 1.6), bit-identical results.
- Still slow: units in the browser (~35 draw calls each): 127 units ≈ 19 fps, 300 ≈ 10 fps.

## Done

- [x] AutoBatch: merge still parts per scope, cached shared geometry (render/batching)
- [x] Freeze matrices of settled trees and idle finished buildings
- [x] Spatial grid for collision and separation (sim/core/spatialGrid.ts)
- [x] Stress load + sim perf script

## Next

- [ ] Skin mode for units: one skinned mesh per unit, bones = joints/live nodes (was mid-edit)
- [ ] Pathfinding: big battles re-plan 300–1000 paths/s; speed up A* constant factors
      (exact same results), then a nav version counter → cached cost field / flow fields
- [ ] Sim in a Web Worker (main thread keeps render only)
- [ ] Graphics quality setting for weak GPUs (shadow map size/range, pixel ratio, MSAA)
- [ ] Later: instanced skinned units (one draw per unit type), animation LOD by distance
- [ ] Update docs (ARCHITECTURE scaling plan, ROADMAP, DECISIONS) and merge to master
