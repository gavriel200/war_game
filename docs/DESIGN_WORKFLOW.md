# Design workflow (options → choose → iterate)

**Rule: before any new visual element goes into the game, the user picks it
from options in the Design Lab.** Claude never adds a final look on its own.

## The loop

1. **Claude adds options.** New variants are added to the catalog
   (`src/render/catalog/*.ts`) with the next `round` number. Aim for ~6
   distinct options per round for something new; 3–4 refinements when
   iterating on a pick.
2. **The user chooses in the lab.** `npm run dev` → <http://localhost:5173/lab.html>.
   Per category: _Choose this_, notes per option, overall notes, and
   _Mark as final_ when it's perfect.
3. **Choices are saved** to `design/choices.json` (via a dev-server endpoint)
   and the game immediately uses the chosen variants.
4. **Claude reads `design/choices.json`** when the user says they've picked:
   - `approved: true` → done; keep it.
   - `selected` + notes → build the next round as refinements of the pick,
     applying the notes ("mix the roof of #2 with #4", "more color", …).
   - `selected: null` + notes → none fit; make a fresh round from the notes.
5. Repeat until every category is final.

## Rules for catalog entries

- `id` is stable forever (it's stored in choices.json). Never rename or reuse.
- When the user approved a pick but asks for changes ("more detail"), add
  refined versions as the next round and leave their choices.json alone; the
  lab shows the new round next to the current pick so they can compare.
- A round may be retired when the user rejected all of it _and_ keeping it
  would mean maintaining obsolete tech (e.g. workers round 1 used a simpler
  rig than round 2). Say so in the catalog file's header comment.
- Old rounds stay in the catalog (the lab can show _All rounds_) unless the
  user asks to prune them. Once a category is final, unchosen variants may be
  removed in a cleanup pass. Never remove the chosen one.
- Every variant must build in `catalog.test.ts` (footprint, rig, colors).
- People must use the shared human rig (`models/humanRig.ts`, dressed via
  `models/humanBody.ts`) so the animations in `models/humanAnimation.ts` work.
- Team color must stay clearly visible on units and buildings.
- Keep geometry cheap: merged painted geometry (`geometryKit.ts`) for
  static props; `part()` groups only where parts animate or take team color.

## Adding a new category

1. `src/render/catalog/<thing>.ts` with a `Variant extends VariantMeta` type and list.
2. Register it in `catalog/index.ts`, `CatalogCategory` in `catalog/types.ts`,
   and `ActiveDesign` in `src/design/design.ts`.
3. Add a preview builder case in `src/lab/previews.ts`.
4. Use `design.<thing>` wherever the game renders it.
