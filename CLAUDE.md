# War Game: AI working rules

Real-time, civilization-scale medieval strategy game (think "Civilization, but
real-time RTS"): a huge, live map, many AI players, deep research/progression,
automated resource gathering. Everything stays within the Middle Ages.
Built feature by feature, starting small.

**Start of every session: open [docs/plans/TODO.md](docs/plans/TODO.md)** and work from its
**Now** section (then **Next**, in order). Items under **Waiting on the user** are theirs to
decide: remind them, never guess. Keep the list current as you go (rules below).
Gameplay is back (2026-12-25; its old parked list in
[docs/plans/GAMEPLAY_PARKED.md](docs/plans/GAMEPLAY_PARKED.md) moved into the TODO) alongside user experience
and visuals.

Read these before changing code:

- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md): vision, pillars, current mechanics
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): layers, data flow, the tick loop
- [docs/DECISIONS.md](docs/DECISIONS.md): why things are the way they are (ADR log)
- [docs/ROADMAP.md](docs/ROADMAP.md): milestones, what's next, known shortcuts
- [docs/DESIGN_WORKFLOW.md](docs/DESIGN_WORKFLOW.md): how visual options are offered and chosen
- [docs/UI_UX.md](docs/UI_UX.md): HUD layout, how every feature is reached, keyboard map
  (free keys), look rules (tokens, `--round`, no web shapes), UI performance rules, screenshot tools.
  **Read it before adding any button, panel, hotkey, setting or menu, and update it after.**
- [docs/ART_STYLE.md](docs/ART_STYLE.md): the art direction (light and color, chunky readable
  shapes, one silhouette per building, props tell the trade, people readable at a glance,
  performance budget), from the user's reference pictures in
  [docs/art/references/](docs/art/references/README.md). **Read it before any visual work.**
  Its one-page summary for modelling (prompt, palette, sizes, a signature per building):
  [docs/art/STYLE_PROMPT.md](docs/art/STYLE_PROMPT.md); look at the reference pictures again
  when making a building or a person of that kind.
- [docs/art/LAB_LESSONS.md](docs/art/LAB_LESSONS.md): **every note the user ever wrote in the lab,
  as rules** (find the element, bigger, real growth across levels, no reused props, nothing
  clips, working people not cubes, no flags or numbers, weapons held right, not a web page…).
  **Check every new option and game design against it before showing it;** add what new notes teach.

## ⚠ The user chooses every look: options first

**Before adding any new visual element (building, unit, prop, terrain style…),
add several options to the model catalog and let the user pick in the Design
Lab** (`/lab.html`). Never ship a single look on your own. The lab shows every kind of option,
not only models (user, 2026-12-28): a 3D model, a scripted **moment** with captions, a **2D**
piece over a mock game screen, a sound, a recorded video, and **▶ In the game** (the real game
with that option, `?try=<category>:<id>`); checks on built things go there too when they can be
shown. How: [docs/DESIGN_WORKFLOW.md](docs/DESIGN_WORKFLOW.md) "Adding a new category". When the user says
they've updated the lab, run the **`/design-review` skill**: it finds new
notes/picks (`npm run design -- pending`), implements them, and archives the
handled notes (`npm run design -- resolve …`) so the lab shows a clean slate
with "Needs your review". Full loop: [docs/DESIGN_WORKFLOW.md](docs/DESIGN_WORKFLOW.md).

## ⚠ Git workflow: every task is committed

- `master` is the stable line: always green (`npm run check` passes).
- Start each task on a branch: `git switch -c <type>/<short-name>` (e.g.
  `feat/train-workers`, `design/round-3-ground`, `fix/lab-reload`).
- Commit at each working checkpoint, only with `npm run check` green.
  Conventional messages: `feat(sim): …`, `feat(lab): …`, `fix(render): …`,
  `design(catalog): …`, `docs: …`, `chore: …`. Explain the _why_ in the body.
- When the task is done: merge into master with `git merge --no-ff`, so each
  task stays one readable unit in the history, then delete the branch.
- The user's Design Lab picks (`design/choices.json`) get their own commit
  (`chore(design): record lab picks`) before starting the next round.
- Never leave finished work uncommitted. Don't push unless asked (no remote yet).
- Gate commits on the check: `npm run check && git commit …` (never `;`).
- On Windows, run npm scripts from PowerShell, not Git Bash: under Git Bash
  the drive letter's case differs (`/c/` vs `C:`), Vitest loads twice and
  every suite fails with "Cannot read properties of undefined (reading
  'config')". Git itself is fine in either shell.

## ⚠ Working rules: one to-do list, smart work, speed and UX

- **[docs/plans/TODO.md](docs/plans/TODO.md) is the master to-do list** (Now → Next →
  Waiting on the user → Backlog). Every request goes in at the start of a task (split into
  checkable items, placed where it belongs in the order); tick `[x]` when it merges, `[~]` +
  a note when partly done; move ticked items to [DONE.md](docs/plans/DONE.md) when tidying.
  New lab options and open questions go under **Waiting on the user**. Detail plans live
  beside it, linked. Keep it current: it's how nothing gets lost between sessions.
- **Graphify first** for code-structure questions: `graphify query "<question>"`
  (graph in `graphify-out/`, gitignored); `graphify update .` after merging (free).
- **Token-smart:** read only the lines needed, patch many files with one script,
  don't re-read what you just edited, measure instead of guessing.
- **Every feature: performance and UI/UX.** Check its frame cost (Dev tab FPS meter,
  `?stress=N`, `npm run perf`) on the target laptop, and that its UI is clear, compact
  and consistent with the HUD, before calling it done.

## Commands

```
npm run dev        # Vite dev server → http://localhost:5173
npm run check      # typecheck + lint + format check + tests (run before saying "done")
npm test           # vitest (sim tests are headless and fast)
npm run format     # prettier --write
npm run build      # production build
```

Pages: `/` = game, `/lab.html` = Design Lab, `/questions.html` = Questions, `/strip.html` = frame strips (dev check).

**Questions page** (`/questions.html`): open questions for the user (design choices, how a
feature should work, checks on built features) go in `design/questions.json` with options and a
suggestion, never guessed. Keep it full (user, 2026-12-27): ask about everything on the to-do
list, what is being built, and things already in the game that could still change. Each section
(and card, if different) has a `stage`: `built` (In the game), `working` (Being built), `planned`
or `later`. The user answers there (saved to `design/answers.json`); when they say
they're done: `npm run questions -- answers` (also `status`, `open`), act on them, then
`npm run questions -- done <id>...` to move handled ones to `design/questions-history.json`.

**Frame strips** (`src/lab/strip.ts`): when unsure how something moves or grows, render its
key moments side by side as one image and look at it (headless screenshot) before calling it done:
`/strip.html?unit=clubman&action=strike&frames=6&blows=3[&view=side|front|three]` (rows = blows in
turn, columns = moments of the swing; `clip=<name>`, `grip=x,y,z`, `posture=`, `mirror=0`,
`motion=<id>` try one clip or setting), `/strip.html?town=<cottage id>&times=30,90,150,240`
(the growing town at those game seconds), `/strip.html?houses=<cottage id>` (every stage and shape of a town-house style).

Dev URL options for playtesting/screenshots (see `src/game/devTools.ts`):
`?scenario=hall2|hall3|quarry|militia|siege|assault|woodEnd` (start from a town the scripted player built; `quarry` = hall III with a working Quarry by a Mountain Rock; `siege` = raids on; `assault` = it marches on the enemy village), `?map=1` (strategic map), `?hud=<theme>`, `?far=<look>`, `?gfx=high|medium|low`, `?fps=1`, `?townSpeed=4` (the small town grows 4× as fast; look only), `?raids=1` (raids from the enemy village, first band at 20 s; a new game has them on, first band at 38–44 min), `?raids=0` (no raids), `?rivals=N` (a new game on the Highlands with N rival towns played by the brain), `?start=settled` (a new game starts with the hall built, a Wood Store and three workers instead of founding the town from one worker), `?daynight=1` (day and night on), `?demo=gather|mine|site|roads|battle`, `?give=300`, `?tab=build|research|dev` (`&sub=<branch>` opens one field of the research tree), `?skip=40` (seconds), `?highlight=1` (Ctrl highlights), `?cam=x,z,zoom`,
`?select=hall|workshop|quarry|tree|worker`, `?menu=1|settings|controls|newgame` (game menu),
`?debug=1|2` (overlay: fps, draw calls, triangles; 2 adds where the meshes are),
`?try=<category>:<id>[,…]` (any lab option tried in the game), `?help=next|guide|questions|notes|controls` (Help panel open), `?demo=stance`, `?attackDemo=1`, `?alertDemo=1`, `?life=<id>`, `?colors=<id>`, `?people=<id>`, `?houses=<id>` (try a World Life, World Colors, People Style or Town Houses option before picking it).
In dev, `window.game` exposes the game. Lab deep links: `/lab.html#trees`;
`/lab.html?spin=0&pose=walk&inspect=<variant id>&zoom=0.6&orbit=-0.8#worker`
opens the full-screen inspector, closer and turned around the model. Town Houses: `?town=full|hall` shows each hall level's finished town in turn
(`&stage=1..5` holds one).

## Architecture rules (enforced by ESLint where possible)

Layers, outer may import inner, never the reverse:

```
game/, lab/  (composition roots)  →  input/, ui/, render/, design/  →  sim/
```

- `render/catalog/` holds every visual option (variants per category);
  `design/` resolves the user's picks (`design/choices.json`) into an
  `ActiveDesign` that render code receives as a parameter.
- Only `game/` may import `design/activeDesign.ts` (it imports the JSON; the
  lab importing it would reload on every save).

1. **`src/sim/` is pure and deterministic.** No `three`, no DOM, no `window`,
   no `Math.random`, no `Date.now`/`performance.now`. Same seed + same commands
   = bit-identical world (tested by `determinism.test.ts`). Randomness comes
   from the world's seeded `Rng`. Avoid `Math.sin/cos/atan2/pow/exp` in sim
   state math (not bit-identical across browsers); use them freely in render.
2. **World state is plain data**: interfaces, no classes, no functions, no
   references to render objects. Entities live in `Map<EntityId, T>`;
   iterate in insertion order.
3. **Only Commands change the World from outside.** Input/UI/AI build a
   `Command` and call `game.issue()`; the sim applies it next tick. Never
   mutate the World from render/input/ui.
4. **Fixed timestep.** The sim runs at `TICK_RATE` (20 Hz). Express durations
   in seconds in `config.ts` and convert with `secondsToTicks`. Render
   interpolates with `prevPos → pos` and `alpha`.
5. **All balance numbers live in `src/sim/config.ts`** (unit/building/node
   defs). Data-driven defs, not per-entity magic numbers, so research and
   upgrades can modify them later.
6. **Render reconciles, it doesn't own state.** `WorldView.sync` creates,
   updates and removes views to match the World each frame. Visual-only
   randomness (tree variants, grass) derives from entity id/seed hashes.
7. **SimEvents are for feedback only** (popups, sounds, particles). Game
   logic must never depend on them.

## Code style

- TypeScript strict (incl. `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
  No `any`. No non-null `!` in game code (allowed in tests).
- Small focused modules; one concept per file. File header comment says what
  the module is for when it isn't obvious.
- Comments explain _why_, not what. Doc-comment exported functions whose
  behavior isn't obvious from the name.
- Names: `camelCase` functions/vars, `PascalCase` types/classes,
  `SCREAMING_CASE` constants. Distances in meters, speeds in m/s, time in seconds.
- Performance: no per-frame allocations in hot paths (reuse `Vector3` temps);
  share geometries/materials (`modelKit.flatMaterial`); use `InstancedMesh` for
  anything numerous. Optimize where measured (debug overlay: backquote key).
- Prettier formats; don't hand-fight it.

## Testing

- Every sim mechanic gets a Vitest test using `src/sim/testUtils.ts`
  (`createTestWorld`, `runTicks`, `runUntil`). Test behavior through commands
  and ticks, not internals.
- Keep the determinism test passing; extend its script when adding systems.
- Pure UI helpers (e.g. `ui/describe.ts`, `ui/selectionInfo.ts`) get unit tests too.
- `render/catalog/catalog.test.ts` builds every variant; keep it passing.
- For visual changes, check in the browser (or a headless screenshot with the
  dev URL options).

## Adding a feature (checklist)

1. Types in `sim/types.ts`, numbers in `sim/config.ts`.
2. Logic as a system in `sim/systems/`, registered in `sim/simulation.ts`
   (order matters). New player actions = new `Command` variant.
3. Tests for the mechanic and update the determinism script.
4. Visuals: **options first** (see above). Variants in `render/catalog/`, view
   in `render/views/`, reconciled in `WorldView`, preview case in `lab/previews.ts`.
5. Input/HUD wiring; update help text in `ui/hud.ts`.
6. `npm run check` green. Update `docs/` (ROADMAP status, DECISIONS if a choice was made, GAME_DESIGN mechanics).
