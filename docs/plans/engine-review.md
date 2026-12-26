# Engine review (2026-12-26)

The user: "the more we work on it the more you get the idea and scale of the game, make sure we are
still running at the best engine and stuff for this type of game to hit the right performance and
gameplay that we need."

The game we are building: a real-time, civilization-scale medieval strategy game on a huge live map,
many AI players, hundreds to a few thousand people, deep research, everything in the browser.

## Verdict: keep the stack, change how it scales

**Keep:** TypeScript, three.js (WebGL renderer), Vite, the deterministic fixed-tick sim with commands,
the Design Lab and catalog. Nothing measured points at the engine as the limit, and switching would
cost the things that make this project move fast: the lab, frame strips, headless tests, instant
reload.

Why not switch:

- **Babylon.js / PlayCanvas:** the same class of web engine as three.js; no decisive gain for an RTS,
  a full rewrite of the render layer and the catalog.
- **Unity or Godot exported to the web:** big downloads and slow start, weaker iteration in the
  browser, and our sim, tests and lab tooling would all have to move. Their strengths (editors,
  physics) are not what an RTS like ours needs.
- **WebGPU now:** three.js's WebGPURenderer is still described as experimental by its own community
  and reports are mixed: faster instancing in one report, about 2x slower CPU on many-mesh scenes
  in another, and no gain at all from just swapping renderers. Its real wins (compute shaders,
  GPU culling) need WebGPU-only code with no WebGL fallback. Revisit once the crowd and culling work
  below wants compute shaders, behind a capability check.

## What we measured

`npm run perf` (sim only, the laptop this runs on):

| Units | ms per tick | Biggest parts                                 |
| ----- | ----------- | --------------------------------------------- |
| 104   | 0.69        | combat 0.31, collision 0.17, ground wear 0.09 |
| 274   | 1.26        | combat 0.72, separation 0.19, collision 0.18  |
| 806   | 5.51        | combat 3.49, separation 1.14, collision 0.41  |

At 20 ticks a second the sim has 50 ms per tick; at a few hundred units it uses a few percent of
that. But **combat and separation grow with the square of the unit count** (every fighter scans
every unit for the nearest enemy): about 3,000 units would cost 50+ ms a tick, and that is before
several AI players think.

Render (from the code, not timed headless: the headless browser renders on the CPU):

- Every near person is **one skinned draw** (plus its shadow): 300 people is about 600 draws.
  Far people are already one instanced crowd (`render/farCrowd.ts`).
- Trees are already instanced (`render/forestBatch.ts`: one draw per tree shape for every still tree
  in view; ROADMAP's "one draw per tree" note is out of date).
- Buildings merge their still parts (`AutoBatch`): fine.

## The plan (in order, each measured before and after)

1. **Profile combat before changing it.** Tried tonight: filing units in the existing spatial grid
   for the nearest-enemy search (same results, same order) made the 800-unit stress _slower_ (5.5 →
   7.0 ms): the stress armies fight in one dense clump, so each search still covers most units, and
   each unit only searches every 0.5 s anyway. The cost is more likely the chasing (path updates in
   `moveAlong` while closing in) and per-strike work. Next: time combat's parts (search, chase,
   strike) with the perf tool, then fix the biggest (e.g. re-path a chase only when the target has
   moved a metre, follow the target directly when in the open). Separation and collision already use
   the grid.
   **Profiled (same night):** at 800 units combat's 3.4 ms a tick splits into marching on
   (attack-move stepping, 1.37), chasing (0.85), the enemy search (0.86), and almost nothing for
   strikes: each about 2 µs per unit, growing about linearly. 2,000 units would cost about 13 ms of
   the 50 ms tick, so combat is not the wall; the render side (one draw per near person, one per
   tree) is the first limit: trees turned out to be instanced already, so step 3 (the crowd) is next.
2. ~~Trees as InstancedMesh~~: already done (`ForestBatch`).
3. **Crowds: three tiers of people.** Near (selected, close to the camera): today's full rig. Middle:
   instanced people with their animation baked into a texture (one draw per kind and animation for
   all of them, the usual way browser crowds reach thousands). Far: the existing far crowd.
4. **The sim in a Web Worker** once AI players multiply: commands go in, a compact snapshot of
   positions and states comes back each tick in typed arrays (SharedArrayBuffer where the page is
   cross-origin isolated, else transferred buffers); render keeps interpolating. The sim is already
   pure and deterministic, so this is mostly plumbing. Pathfinding stays inside the sim's tick (paths
   applied at tick boundaries) so replays stay bit-identical.
5. **Flow fields for big armies** (one field per destination shared by a whole army, as Planetary
   Annihilation popularized), with today's A\* kept for single units.
6. **Terrain LOD** for the huge map (chunks with fewer triangles far away), and fog/culling per chunk.
7. **WebGPU later**, behind a capability check, when compute (culling, crowd skinning) is worth it.

Budgets to hold (on the target laptop): 60 fps with 1,000 people on screen; the sim under 8 ms a
tick with 2,000 units and 8 AI players; no frame over 33 ms when a battle starts.

## Sources

- [Chrome: rendering scenes with thousands of objects](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/large-scene-rendering)
- [three.js forum: WebGPURenderer 2x slower CPU on many-mesh scenes (r183)](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904)
- [three.js forum: WebGPU performance issue](https://discourse.threejs.org/t/webgpu-performance-issue/87939)
- [three.js forum: understanding WebGPURenderer](https://discourse.threejs.org/t/understanding-about-webgpurenderer/86635)
- [three.js manual: WebGPURenderer](https://threejs.org/manual/en/webgpurenderer)
- [Codrops: BatchedMesh and WebGPURenderer](https://tympanus.net/codrops/2024/10/30/interactive-3d-with-three-js-batchedmesh-and-webgpurenderer/)
- [three.js forum: Web Workers in 3D web applications](https://discourse.threejs.org/t/web-workers-in-3d-web-applications/5674?page=2)
- [Flow field pathfinding (after Planetary Annihilation)](https://github.com/vonwolfehaus/flow-field)
- [gamedev.net: lockstep and pathfinding](https://www.gamedev.net/forums/topic/627667-lockstep-and-pathfinding/4960850/)
- [Deterministic lockstep in networked games (paper)](https://hdms.bsz-bw.de/files/7106/Deterministic_Lockstep_in_Networked_Games.pdf)
- [MDN: agent communication and coordination (SharedArrayBuffer, Atomics)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Agent_communication_and_coordination)
