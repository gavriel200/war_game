# Design workflow (options → choose → iterate)

**Rule: before any new visual element goes into the game, the user picks it
from options in the Design Lab.** Claude never adds a final look on its own.

## The loop

1. **Claude adds options.** New variants are added to the catalog
   (`src/render/catalog/*.ts`) with the next `round` number. Aim for ~6
   distinct options per round for something new; 3–4 refinements when
   iterating on a pick.
2. **The user chooses in the lab.** `npm run dev` → <http://localhost:5173/lab.html>.
   Per category: _Choose this_, notes per option, overall notes, _Mark as
   final_ when it's perfect, _Close design_ to put it away. The sidebar
   filters/sorts categories by status; the grid filters/sorts options.
3. **Choices are saved** to `design/choices.json` (via a dev-server endpoint,
   conflict-safe) and the game immediately uses the chosen variants.
4. **Claude runs the `/design-review` skill** (`.claude/skills/design-review`)
   when the user says they've updated the lab. It uses
   `npm run design -- pending` to find new notes and changed picks,
   implements them, verifies visually, then **cleans the slate**:
   `npm run design -- resolve <cat> "<summary>"` archives the handled notes
   into the category's `history`, clears the boxes and marks it
   **Needs your review** with the summary.
5. The user reviews: _Looks good: mark final_, or leaves new notes. Repeat.

### Category status (`design/choices.json`)

| status   | meaning                                             |
| -------- | --------------------------------------------------- |
| `open`   | being worked on (default; new notes reopen)         |
| `review` | Claude handled feedback; the user should look again |
| `final`  | approved by the user                                |
| `closed` | done and put away (hidden by the default filter)    |

Notes in `notes` / `variantNotes` are always **unhandled**; handled ones live
in `history` with Claude's `resolution`.

## Rules for catalog entries

- **Before an option reaches the lab, check it against [art/LAB_LESSONS.md](art/LAB_LESSONS.md)**
  (every note the user has written, as rules). When `/design-review` archives notes that teach
  something new, add it there.
- **Any change to an existing look goes back to the lab for review** (user, 2026-12-29), even an
  unasked fix: `npm run design -- resolve <category> "<what changed>"` marks it "Needs your review".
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
3. Pick what its cards show (`media` on the category, user 2026-12-28: "not only 3D models"):
   - `model` (default): a 3D model on a stand. Preview case in `src/lab/previews.ts`.
   - `moment`: a scripted 3D scene that loops; set `preview.caption` from `update` to say what
     is happening (see `attackMoment` in previews.ts).
   - `flat`: a 2D piece of the HUD over a mock game screen, drawn with the real hud.css
     (`src/lab/flatPreviews.ts`; add the category to `isFlat` and `mountFlat`).
   - `sound`: a sound board (`src/lab/soundBoard.ts`).
   - Any option may also carry `video: '/lab-media/<file>.webm'` (a recorded clip, shown instead).
   - `live: '/?…&try=<category>:{id}'` adds **▶ In the game**: the real game inside the lab with
     that option. `?try=` works for every category; add a `demo=`/dev option when the moment
     needs setting up (devTools.ts).
4. Use `design.<thing>` wherever the game renders it.
5. Checks on things already built ("does this look right?") also go in the lab when they can be
   shown: a moment or ▶ In the game, not only a question.

## Picks pages (choosing item by item)

When one look applies to many items (an icon per research topic; a flag's shapes, patterns and
symbols), the lab category shows its picks above its cards (`src/lab/picksPanel.ts`; user,
2026-12-31: "part of the lab, not a page we need to open"; also at `/picks.html?set=<category>`):
every item with every option, the user clicking one per item and writing a note per item. Picks
save to the category's `itemPicks` (item key → option id, e.g. `topic:sharpAxes` → `wax-seal`,
`symbol:moon` → `no`) and notes to its `variantNotes` under the same keys; `npm run design --
pending` lists both. Add a set to `PICK_SETS` in `picksPanel.ts`.

## Questions page

Not every choice is a look. Questions about how something should work (and checks on features
already built) go on the Questions page, `/questions.html`, linked from the lab's header. Claude
writes them in `design/questions.json` (sections, options, a suggested option, "In the game" for
built features); the user picks, writes notes, or presses **You decide**, and the page saves to
`design/answers.json`. `npm run questions -- status | answers | open | done <id>...` reads them and
archives handled ones to `design/questions-history.json`.
