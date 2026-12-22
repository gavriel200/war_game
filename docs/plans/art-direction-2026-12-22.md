# Art direction pass (2026-12-22)

The user's request, with 11 reference images (stylized village kits, AoE II DE, Anno 1404,
Stronghold, isometric indie building sets, stylized Slavic soldiers and peasants): "eat them up,
understand the style… go over all the project's models, world, people, buildings and UI; make it
neat, indie, fun, nice colors, each building and each type of people distinct; less web-like,
a real RTS for a civilization-scale world; keep performance".

## What the references share

- **Bright, warm daylight** and saturated but soft colors: red/orange tile or golden thatch roofs,
  cream plaster, orange-brown timber, light stone. Nothing murky.
- **Clean ground**: bright grass with broad soft tone changes, sandy paths; no noise or blotches.
- **Distinct silhouettes**: every building is readable from its shape alone (mill wheel, tower,
  long hall, open shed, walled yard). Chunky, slightly exaggerated proportions; thick trim.
- **Props tell the trade**: barrels, crates, carts, stalls, tools, stacks at each building.
- **People**: big readable heads and hands, one strong team color area, gear that names the job
  (spear and kite shield, axe, pick, apron), clear class silhouettes.
- **UI**: material panels (wood, stone, parchment), carved frames, icons over words.

## Where the game stood (screenshots of `?scenario=hall3`, `assault`)

1. Ground: Highland Moor's heather and speckle read as blotches at play zoom.
2. Fog of war: Dark Veil's near-black covers a third of the screen; the gloomiest thing in view.
3. Buildings: besides the town hall, nearly all dark-brown palisade pens and sheds; dark shingle
   (`0x4a3a2c`) on most roofs, so they blur together.
4. People: small, mostly brown plus team blue; types hard to tell apart at play zoom.
5. Light and grade: fine, but the materials make the whole scene olive and dull.

## Phases (each visual change as lab options first)

- [x] **1. The whole screen at once** (this pass): World Colors (new category: material swap at
      paint time + daylight, 4 options), Ground round 4 (Storybook Meadow, Sunny Pasture), Fog
      round 2 (Sunlit Haze, Cloud Sea). HUD round 3 (real art, engraved glyphs) came just before.
- [ ] **2. People distinct at a glance**: per-class silhouettes and props (worker axe and cap,
      miner pick and lamp, builder hammer and apron, scout hood and bow, militia kinds with shields
      in team colors), 10–15% larger heads/hands, team color on a big area (tabard, shield). As
      new rounds of the worker, miner, builder, scout and militia categories.
- [ ] **3. Buildings distinct at a glance**: one signature silhouette per type (storehouse = long
      barn with a crane, workshop = smithy chimney + anvil, forester = tree nursery beds,
      training yard = sand ring with dummies, scriptorium = tower, ranch = round paddock), roof
      color families per role (homes, industry, military, learning), more trade props. As new
      rounds per category, in the chosen World Colors.
- [ ] **4. World dressing**: sandy worn paths between buildings, flower and bush clusters, fences
      and carts around towns, softer tree shapes; water with foam edge.
- [ ] **5. RTS interface**: an AoE-style bottom command card (portrait, stats, a 5x3 grid of order
      icons with hotkeys; needs the camera-key remap, ask first), resource bar with stock/limit
      icons, idle-worker and army buttons, minimap frame with ping and filters, alerts with
      jump-to. Then diplomacy/trade screens when those systems come.
- [ ] **6. Scale and performance**: the target is a large world with many AI players. Keep the
      fixed-step deterministic sim; next: flow fields for big armies, instanced skinned units with
      animation LOD, far-figure impostors (picked: Block Folk), chunked terrain with LOD, and the
      sim moved to a Web Worker once AI players multiply. three.js/WebGL stays the right engine
      for a browser RTS; WebGPU renderer when three's matures (no rewrite needed).
