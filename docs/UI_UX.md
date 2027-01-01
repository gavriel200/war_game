# UI/UX guide

How the game's interface is laid out, how players reach every feature, and the rules for adding
anything new. Read this before touching `src/ui/` or adding a button, panel, hotkey or menu.
The conventions come from the genre: Age of Empires II/IV (command grid, idle-villager key,
control groups), Stronghold and Anno (build palette, framed parchment and wood panels),
Manor Lords (side panels that keep the world in view) and Civilization (pause menu, hover cards
with full rules text).

## 1. Screen map

```
┌ resource ribbon (wood/stone/gold: amount/cap, +n/min · population) ── route · speed · clock · ✎ · ? · ☰ ┐
│                                                                                    side panel  │
│  alerts (left edge)                                                     (Build palette / one     │
│                                                                          building's Research)    │
│  control-group chips                                                                             │
└ dock tabs: Build B · Research T · People P · Rules U ─── selection panel (centre) ─── minimap ┘
```

- **Top-left ribbon:** the economy at a glance. Never add buttons here; it is read-only status.
- **Under the ribbon:** First steps (a new player's next goals, ui/goals.ts), then **Next**: the
  top three suggestions for the town now (ui/guide.ts); closes with its ✕ (Help keeps What next).
- **Founding:** a welcome card (aim, how to begin, Help; the game waits while it is open) and a
  pin on a suggested town spot (ui/townSite.ts) until the hall is placed.
- **Help for new players** (Settings, on by default): the welcome card, First steps / Next and
  first-time tips (a "Tip:" notice once per browser for each moment, ui/guide.ts `firstTimeTips`).
  Off for players who know the game.
- **Help (F1, ?):** a panel with tabs: What next (Show me on each), Guide (entries learned as the
  town grows; "New" until seen; a red dot on ? meanwhile; a notice when one is learned), Questions
  (answered from your town), Notes (kept in the browser, one notebook for all games), Controls
  (ui/helpPanel.ts). Guide entries have buttons to their buildings and tabs; a search box looks
  through the Guide and Questions together.
- **Hover names:** a small label by the cursor after a short rest on a unit, building or resource.
- **Top-right cluster:** time and meta controls (route mode, speed, clock, lab, help, game menu).
- **Bottom-left dock tabs:** every "manage the realm" screen. Badges show live state (research %,
  idle count).
- **Bottom-centre selection panel:** whatever is selected: portrait, health, stats, its actions.
  It slides left when a side panel is open.
- **Bottom-right minimap;** Tab opens the full strategic map.
- **Overlays:** full-screen menu (People, Rules, all-research), side panel (Build, one building's
  research), game menu (Esc/F10), help (F1).

## 2. How to reach everything

Every action has a **mouse path** and, where it is frequent, a **key**. A feature with neither
isn't finished.

| Want to…                                           | Mouse                                                                                   | Key                                 |
| -------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------- |
| Build                                              | Build tab → card (a picture of the picked model; lines keep an icon) → place            | `B`, then `1`–`9`                   |
| Keep placing / stop                                | left-click again / right-click                                                          | `Esc` (back to the palette)         |
| Research a building's topics                       | select the building → its research, or Research tab                                     | `T` (opens the selected building's) |
| See and select your workforce                      | People tab → click a row                                                                | `P`                                 |
| Town rules (forests, alarm)                        | Rules tab                                                                               | `U`                                 |
| Next idle villager                                 | People badge                                                                            | `.`                                 |
| Save / recall a group                              | group chips                                                                             | `Ctrl+1`–`9` / `1`–`9`              |
| Stop · guard · patrol                              | selection panel buttons                                                                 | `X` · `K` · `J`                     |
| Formation (2+ soldiers)                            | selection panel row: Line, Column, Loose, Square, Wedge; right-drag the front           | `V` cycles                          |
| Stance (soldiers)                                  | selection panel row: Hold Ground (default), Defensive, Aggressive (last two researched) | `O` cycles                          |
| Attack area (soldiers)                             | selection panel **Attack**, then click the ground                                       | `Z`                                 |
| Call to arms / stand down                          | Horn button beside the dock tabs                                                        | `C`                                 |
| Guards on the wall-walk                            | soldiers selected → right-click your wall-walk                                          | –                                   |
| Move a building                                    | selection panel                                                                         | `M`                                 |
| Jump to the latest attack                          | alert card                                                                              | `Backspace`                         |
| Home                                               | –                                                                                       | `H`                                 |
| Strategic map                                      | zoom all the way out                                                                    | `Tab`                               |
| Pause · speed                                      | top-right buttons                                                                       | `Space` · `+` `−`                   |
| Game menu (settings, restart)                      | ☰ top right                                                                            | `Esc` (nothing to cancel) · `F10`   |
| Help: what next, guide, questions, notes, controls | ?                                                                                       | `F1`                                |

### Keyboard map (keep it conflict-free)

- **Camera:** `W A S D` / arrows pan, `Q E` rotate, `R F` tilt. Don't reuse these.
- **Taken:** `B T P U` dock · `C` war horn · `X K J L M G H N` actions/toggles · `Space Tab . Backspace` ·
  `1`–`9` groups (or build cards while Build is open) · `F1 F10 Esc` · `` ` `` debug.
- **Q / E** while placing a building: turn it smoothly, any angle (hold); the camera turns otherwise.
- **F6**: quick save (one slot; Load game lists it). The game menu has Save game and Load game;
  an autosave every 3 minutes of play.
- **Z:** soldiers selected: attack an area (then click the ground).
- **O:** soldiers selected: next stance (Hold Ground → Defensive → Aggressive, as learned).
- **Free:** `Y I`, `F2`–`F5` and `F7`–`F9`. A future command-card grid (AoE IV style) needs a
  remap of camera rotate/tilt: **ask the user** before moving camera keys.
- Esc means "back one step": drop a line in progress → leave placing → close a menu → deselect →
  open the game menu. Keep that order (the capture listener in `game.ts` decides "nothing to
  cancel").

## Sounds

UI sounds are synthesized (`ui/sounds.ts`): a click for buttons and orders, a two-note alert for
warnings (at most every 1.5 s), the war horn, a chime when a building or topic is done. Volume:
Settings → Sounds (Off, 25 %, 50 %, 100 %). A new sound goes there, not as a file.

## 3. Look rules (don't look like a web page)

The user chooses every look in the Design Lab (CLAUDE.md, options first). Within the chosen
theme:

- **Use the tokens:** colours, frame and buttons come from CSS variables (`--frame-bg`,
  `--frame-shadow`, `--btn-bg`, `--card-bg`, `--brass*`, `--text`, `--muted`, `--accent`).
  Corner radii are always `calc(Npx * var(--round))` so square-cut themes can square them.
  Also `--frame-border-image` (a carved ornament frame over every panel border), `--display`
  (headings' face; body text keeps `--serif`), `--inset-bg` and `--kbd-bg` (stat boxes, footers,
  key chips: dark on wood, light on parchment). New panels: put them in the shared `.frame`
  rule or give them `border-image: var(--frame-border-image, none)` and these tokens.
  Type: `--ui-font` is the body and label face (default the system sans-serif; round-5 themes
  set Alegreya) and `--btn-font` the button face; never write a font family into a rule, use
  these or `--display`. Buttons: a theme with `buttons: 'bevel'` (sets `data-btn="bevel"` on its
  root) draws raised game buttons, a rim (`--btn-rim`), lit top edge (`--btn-light`), shaded
  bottom (`--btn-shade`), inner line (`--btn-inner`) and drop edge (`--btn-drop`) that the button
  sinks into when pressed. New button classes join the bevel selector in `hud.css`. Layout: a theme with `layout: 'bar'`
  (`data-layout="bar"`) fixes the HUD to the screen edges: a strip across the top (`--bar-bg`,
  `--bar-trim`, its own light ink `--bar-text`) and a band along the bottom that the dock,
  selection panel (medallion portrait, `--medallion`) and minimap sit in.
  Themes live in `render/catalog/hudThemes.ts`; a new shape or palette is a **new theme option**.
- **Real materials:** round-3 themes use CC0 photo textures and Kenney's CC0 ornament frames
  from `public/ui/` (credits in `public/ui/CREDITS.md`, fonts under the OFL). Add new art there
  with its licence line; keep textures 512 px JPG (about 20–30 KB).
- **Symbols through `glyph()`:** write a HUD symbol as `glyph('🛡')` (`ui/glyphs.ts`). It emits the
  emoji and an engraved one-colour SVG; the theme shows one (`--glyph-svg`, `--glyph-emoji`).
  A new symbol needs its SVG in `GLYPHS` (the glyphs test checks every one is there).
- **Game shapes, not web shapes:** framed panels with an inlay, bevelled buttons that press in,
  segmented switches for choices, serif small caps for headings, engraved rules with a diamond.
  Avoid bare pills, flat cards with drop shadows only, toggle switches styled like phone
  settings, and bare emoji as icons (use `ui/icons.ts` SVGs or `glyph()`).
- **Words like the period:** "Town Hall", "learners", "Game Paused". Short labels; detail goes in
  the hover card.
- **Every button says its key:** `<kbd>` badge or `tipAttr({ hotkey })`. Every disabled thing says
  why (`warn:`), every cost shows what is short in red.

## 4. Patterns to reuse

- **Hover cards:** `tipAttr({ title, body, hotkey, warn, extra })` from `ui/tooltip.ts`. Put
  rules text here, not on the card face. Players can turn them off (settings → `body.no-tips`).
- **Side panel vs full screen:** if the player picks something and then acts in the world
  (place a building, watch a building study), use the side panel (`.menu.side`, width
  `--side-w`). Full screen only for overviews (People, Rules, whole research tree).
- **Settings:** add a field to `ui/settings.ts` (`PlayerSettings`, parse with a fallback, test),
  a row in `ui/gameMenu.ts`, and apply it in `Game.applySettings`. Panel scaling uses the CSS
  `scale` property with a per-corner `transform-origin`; add new anchored HUD blocks to that list
  in `hud.css` ("interface size").
- **Dock content** is rebuilt as HTML strings and written only when the string changed; keep
  per-frame work to string building, never layout reads in a loop.

## 5. Performance rules for UI

- No per-frame DOM writes unless the value changed (`setText`, the dock's `last` cache).
- No `getBoundingClientRect` in per-frame paths (only on resize/re-render, like the research
  connectors).
- Animations are CSS (`transform`/`opacity`), short (≤ 0.2 s), and never on always-visible
  elements every frame. `backdrop-filter` only on full-screen overlays that pause interaction.
- The game menu pauses the sim; nothing in it runs per frame.
- Measure with `?fps=1` / the Dev tab meter and `?stress=N` before calling a UI feature done.

## 6. Tools for UI work

- Dev links: `?tab=build|research|people|rules|dev`, `?menu=1|settings|controls|newgame`,
  `?select=hall|worker|…`, `?hud=<theme id>`, `?scenario=hall2` (a built-up town).
- Headless screenshot (Windows, Edge; the dev server must be running):

  ```
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --use-angle=d3d11 \
    --window-size=1600,900 --virtual-time-budget=12000 --screenshot=<out.png> \
    "http://localhost:5173/?scenario=hall2&tab=build&select=hall"
  ```

- Lab previews of HUD themes use the real `hud.css` (`/lab.html#hudTheme`).

## 7. Open UI work

- Command-card grid hotkeys for selection actions (needs the camera-key remap; ask first).
- An icon set as lab options; UI sounds (clicks, alerts) with a volume setting.
- Main/start menu (scenarios, maps) once there is more than one way to start; the game menu's
  New game page (your arms: color, flag shape, pattern, symbol or none, and the symbol's color, place and size) is the
  start of it and greets a first launch. Its headings use the plain serif, never the blackletter.

## Research tree (2026-12-26)

Each field (tab) shows only once its building stands (the town hall's always). In a field, what can
be learned at the building's current level sits on a band in the field's colour; a dashed line in
that colour ("Builder's Yard II opens the next row") parts it from the later topics, greyed on a
darker ground in rows by the level that opens them. Upgrading the building moves the line down.

## Sound

UI sounds (Settings → Sounds) and background music (Settings → Music; it starts on the first click
or key, as browsers require). The music follows the game: calm in peace, battle music while enemy
fighters are near the town or your people fight (back to calm after 15 quiet seconds), a victory
or defeat piece at the end. Close in on a place and hear it (real CC0 recordings; the Sounds
volume): woods, mine, builders, hall, drill yards. The work is heard blow by blow, in time with
the animations: each axe, pick and hammer stroke and each practice blow lands with its sound
(`render/workBlows.ts`: unit views and yard people report each blow at its impact); a site is
heard only once its materials are all there and someone builds. A fight is heard blow by blow as it happens,
near the camera and in sight: each weapon's swing or throw, then its landing (club, spear, sling,
javelin; all wood and stone). Both are Design Lab picks (Music, Place Sounds: sound boards on each
card). Credits: `public/music/CREDITS.md`, `public/sounds/CREDITS.md`.

The Dev tab's **Town growth speed** (×0.5–×16, also `?townSpeed=`) speeds up only the small town's
look (streets, houses, upgrades), not the game.

## Between the pages

Game, Design Lab, Questions and Defense Trials link to each other (`ui/pageLinks.ts`): the tool
pages share one strip of links in their header (the page you're on marked; the game opens in a
new tab). From the game: the top bar's ✎ (Design Lab) and 📜 (Questions) buttons, and all three
in the game menu (Esc), each in a new tab so the game keeps running.

## Panels and placement (playtest fixes, 2026-12-30)

- With a side menu open (Build, a building's research), the selection panel stands above the dock
  in the space left of the menu; it never covers the dock's buttons.
- The selection panel patches changing numbers (training, building, study bars) in place; it is
  rebuilt only when its content changes shape, so a click is never lost to a rebuild.
- Placing a limited building (a second Town Hall, a Safe House past its limit) shows the ghost red
  with the reason; placing stops at the limit. Cancel a site to place it elsewhere.
- Up to four people selected: each one's activity icon also says it in words.
- A research building's panel: **+ Learner** sends one in; **− Learner** takes the last one out,
  **All out** takes everyone out. The topic keeps its progress and waits (paused) until learners
  come back.
