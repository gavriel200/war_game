# Architecture

## Stack

TypeScript (strict) · Three.js (WebGL) · Vite · Vitest · ESLint · Prettier.
Runs in the browser; can later be wrapped as a desktop app (Tauri/Electron).

## Layers

```
src/
  main.ts            bootstrap
  game/              composition root: Game (wiring), GameLoop (fixed timestep), devTools
  input/             mouse/keyboard → selection + Commands; RTS camera; picking
  ui/                DOM HUD overlay (resources, selection, help, debug, popups)
  render/            Three.js: scene, terrain, decorations, models, views, effects
  sim/               pure deterministic simulation (no three, no DOM)
    core/            math, vec2, seeded rng, noise
    nav/             navigation grid (walkability, costs) + A* pathfinding
    systems/         movement, gathering, construction (hauling), production, retraining,
                     research, separation, collision, groundWear, forest (+ foresters),
                     looseGoods (felled trees and piles rot away)
    ai/              scripted players that only read the World and issue Commands
                     (openingBot: plays the opening; used by the pacing test)
    footprint.ts     solid ground shapes (circles/rects): nav blocking, collision, reach
    buildingPlacement.ts  where a building may go (command + UI preview share it)
    buildings.ts     per-site footprint/cost/build time, door spot
    storage.ts       resources kept in buildings: totals, capacity, paying, drop-offs
    cost.ts          cost arithmetic (scale, add, total)
    dismantle.ts     the one way a building leaves with its contents (demolish now, combat later)
    tech.ts          tech tree data + modifiers (unitStat, playerStat, storageBonus, unlocks)
    ground.ts        ground layer (surface per nav cell: roads, paths, trenches)
    config.ts        all balance numbers & entity definitions
    types.ts         entity/task/event data types
    world.ts         World state + spawn/query helpers
    commands.ts      Command types + application
    simulation.ts    stepWorld(): one tick
    terrain.ts       height field shared by sim & render
    scenario.ts      starting map (starter layout) + createScenario(layout)
    frontierScenario.ts  the big map (mountains, river), kept for later
    placement.ts     base / forest / stone placement shared by scenarios
```

Dependency direction: `game → input/ui/render → sim`. `sim` imports nothing
outside itself (ESLint-enforced).

## Data flow per frame

```
            ┌──────────── GameLoop (requestAnimationFrame) ─────────────┐
 input ───► │ Commands queue ─► stepWorld() × N (fixed 20 Hz ticks)     │
            │                     ├ apply commands                      │
            │                     ├ systems (movement, gathering, …)    │
            │                     └ emit SimEvents                      │
            │ frame(alpha): camera → hover → WorldView.sync → effects   │
            │               → render → HUD                              │
            └───────────────────────────────────────────────────────────┘
```

- **Fixed timestep**: the sim advances in exact `TICK_SECONDS` steps, the
  renderer draws at display rate and interpolates between `prevPos` and
  `pos` using `alpha`. Game speed (×0.5–×8) just runs more ticks per frame.
- **Commands** are the single entry point for changing the world. Player
  input today; AI players and network peers later produce the same Commands.
- **SimEvents** are per-tick facts (`resourceDeposited`, …) used only for
  presentation feedback.

## Determinism

Same seed + same command sequence ⇒ bit-identical World
(`sim/checksum.ts`, `determinism.test.ts`). This enables replays, save/load
by command log, debugging by reproduction, AI-vs-AI balance runs, and
lockstep multiplayer later.

Rules: seeded `Rng` only, no wall clock, stable iteration order (Map
insertion order), arithmetic limited to `+ - * / sqrt` for state math.

## Scaling plan (the "huge live world" target)

The world will be far too large to simulate every peasant everywhere. The
plan, introduced incrementally:

1. **Simulation level of detail.** Full per-unit simulation near the
   player's attention; distant regions run an aggregated economic/military
   model (settlement produces X wood/min, army of N moves along a road).
   Switching tiers is seamless when the camera jumps.
2. **Sim in a Web Worker.** `sim/` already has no DOM/three dependencies, so
   it can move to a worker: Commands in, snapshots/deltas out. Not yet worth
   it (measured 2026-11: ~5 ms a tick at ~800 units, while render reads the
   World directly in many places).
3. **Data-oriented hot paths.** When unit counts demand it, move hot
   components to typed arrays (struct-of-arrays) and add a spatial hash for
   neighbor queries; port the heaviest systems (pathfinding) to WASM if needed.
4. **Render scaling.** Done so far: AutoBatch merges each model's still parts
   (one skinned mesh per unit, a few meshes per building), idle subtrees
   freeze their matrices (`render/batching/`). Next: one instanced draw per
   unit type, animation LOD by distance, instanced trees, chunked terrain with
   LOD, impostors for distant objects.

Measuring: the debug overlay (backquote), `?stress=N` (N extra busy units),
`?batch=0` (no merging) and `npm run perf` (sim cost per system at load).
Numbers and the plan: docs/plans/performance.md.
