# War Game

A real-time, civilization-scale medieval strategy game (early prototype).

## Run

```
npm install
npm run dev      # open http://localhost:5173
```

Try `http://localhost:5173/?demo=gather` to start with the workers already chopping.

**Design Lab:** <http://localhost:5173/lab.html>. Browse the model options for
each element in 3D, choose one, add notes, and mark it final. Your choices are
saved to `design/choices.json` and the game uses them right away.

## Controls

| Input                       | Action                         |
| --------------------------- | ------------------------------ |
| Left click                  | Select worker / hall / tree    |
| Drag                        | Box-select workers             |
| Double-click                | Select all workers on screen   |
| Right click tree            | Gather wood                    |
| Right click ground          | Move                           |
| WASD / arrows / screen edge | Pan                            |
| Mouse wheel                 | Zoom                           |
| Middle drag ↔ / Q, E        | Rotate camera                  |
| Middle drag ↕ / R, F        | Tilt (ground level ↔ top-down) |
| H                           | Jump to town hall, reset tilt  |
| Minimap click / right click | Move camera / send selection   |
| N                           | Walkability overlay            |
| X / Esc                     | Stop / deselect                |
| Space, + / −                | Pause, game speed              |
| F1, \`                      | Help, debug overlay            |

## Develop

`npm run check` runs typecheck, lint, format check and tests. See
[CLAUDE.md](CLAUDE.md) and [docs/](docs/) for architecture and rules.
