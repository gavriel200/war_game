# Art style guide

What the game should look like and how to get there. Read this before any visual work (models,
terrain, effects, UI look); the user's reference pictures are in
[docs/art/references/](art/references/README.md). The style in one pasteable prompt, with the palette,
sizes and a signature for each building: [docs/art/STYLE_PROMPT.md](art/STYLE_PROMPT.md). Every new look still goes to the Design Lab as
options first ([DESIGN_WORKFLOW.md](DESIGN_WORKFLOW.md)); this guide says what good options are, and
[art/LAB_LESSONS.md](art/LAB_LESSONS.md) says what the user's lab notes have asked for again and again.

## The target in one line

A bright, warm, hand-painted medieval world seen from an RTS camera: every building and every
kind of person readable at a glance, colorful but calm, cozy at close zoom and clear when a whole
realm is on screen. Indie and fun, never murky, never "web page".

## 1. Light and color

- **Daylight is warm and generous.** Strong sun, a sky fill that lifts the shadows, no dark
  vignettes. The World Colors pick (`catalog/worldColors.ts`) sets sun and sky; keep new
  materials readable under all its options.
- **Materials by family, not one brown.** Roofs: red clay tile, terracotta, golden thatch, wood
  shingle, plum or blue slate. Walls: cream plaster, warm logs, light grey stone. Timber trim a
  step darker than the wall it frames. Use the shared constants in `catalog/levelKit.ts` so
  World Colors can recolor them; a new material color gets a slot in `worldColors.ts`.
- **Team color is loud and big.** Banners, roofs' ridge flags, tunics, shields: a large, clean
  area, not a speck. Never use team-like saturated blues/reds for neutral materials.
- **Saturation:** colors rich, not neon. Shade by value (light/dark) more than by hue shifts.
- **Fog of war** is weather over a bright world (haze, cloud), not black holes.

## 2. Shapes and proportions

- **Chunky and slightly exaggerated:** thick roofs with wide overhangs, fat trims and corner posts,
  big doors and chimneys. A detail smaller than ~0.15 m is invisible at play zoom; make it bigger
  or leave it out.
- **One signature silhouette per building**, readable with all color removed (the woodcutter's
  giant stump, a mill wheel, a tower, a crane, a sand ring with dummies). Two buildings must never
  share a silhouette.
- **Levels grow the silhouette**: each level adds height, a wing, a tower, stone, props, never
  just a color change.
- **People:** big heads and hands (People Style), a clear job silhouette (tool, hat, pack), a
  large team-colored garment or shield. Soldiers of different kinds differ in outline (long
  spear, round shield, sling, club), not only in color.

## 3. Props tell the trade

Each building shows its work around it, growing with its level: logs and saws at the woodcutter,
stone blocks and chisels at the mason, sacks and crates at stores, targets at the range, stakes and
samples at the Wallwright. Props come from the shared helpers (Kit, `levelKit.ts`) and stay inside
the building's sim footprint (`BUILDING_DEFS[kind].footprint`).

## 4. The world

- Ground: clean bright grass with broad soft tone changes, sandy worn paths, rock only where it is
  steep. No speckle noise at play zoom.
- Dressing (bushes, flowers, stones, carts) clusters near towns and paths, thins out in the wild.
- Trees: dense pine stands and round broadleaf groves, chunky low-poly shapes.
- Water: clear and blue with a light foam edge.

## 5. Interface

Covered in [UI_UX.md](UI_UX.md): material panels (wood, parchment, iron) with carved frames,
inscription faces for headings, engraved one-color symbols (`glyph()`), icons over words, every
button with its key.

## 6. Performance budget (target: the user's laptop, `npm run perf`, Dev tab FPS)

- One merged mesh and one shared material per model (Kit, `PAINTED_FLAT`): one draw call each.
- Building: up to ~4k triangles at its top level; unit: up to ~1.5k; prop clusters merged into
  the building's mesh, never separate meshes.
- Anything numerous is instanced (trees, flora, rocks, far units via Far-away People).
- No per-frame allocations, no per-frame geometry rebuilds except the few animated cloths.
- Look changes go through paint-time and build-time hooks (`setColorSwap`, `setPeopleStyle`), so
  they cost nothing per frame.

## 7. Process

1. Re-read the reference pictures for the category; note the quality to borrow.
2. Make 2–4 options in the catalog (new round next to the user's pick), within this guide.
3. Screenshot them in the lab and in the game at play zoom; fix what doesn't read.
4. Mark the category for review; the user picks.
