# Game design

## Vision

A real-time strategy game on a civilization scale. A huge, living map where
many AI civilizations grow at the same time, and everything keeps running
wherever the camera is. Deep research and progression, all within the Middle
Ages: getting better within an era, not jumping between eras. Resource
gathering is automated so the player thinks about empire, not micro.

## Pillars

1. **Living world:** everything simulates all the time (at varying detail).
2. **Depth over breadth:** a rich medieval research/progression tree that
   improves many aspects (gathering, buildings, units, logistics).
3. **Automation:** workers keep working on their own; the player directs, not micromanages.
4. **Readable, charming visuals:** simple stylized 3D with nice detail.

## Current mechanics (M0)

| Thing          | Behavior                                                                                                                                                                                                                                                                                                                                                    | Tuning (`sim/config.ts`)                    |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Worker         | Moves at 3.2 m/s, carries 10 wood, 0.6 s per wood                                                                                                                                                                                                                                                                                                           | `UNIT_DEFS.worker`                          |
| Gathering      | Right-click a tree → loop: chop until full → nearest drop-off → deposit → back. Tree gone → nearest tree within 14 m of it; none left → bring cargo home and idle                                                                                                                                                                                           | `UNIT_DEFS.worker.gatherSearchRadius`       |
| Tree           | 40 wood (4 full loads), thins out as it's chopped, removed when empty (stump remains). Wood bar shows on hover/select/chop                                                                                                                                                                                                                                  | `RESOURCE_NODE_DEFS.tree`                   |
| Selection      | Click a worker, the town hall or a tree for an info panel; groups show as cards (click one to focus it)                                                                                                                                                                                                                                                     | `ui/selectionInfo.ts`                       |
| Town hall (L1) | Drop-off for wood; stores up to 200 wood                                                                                                                                                                                                                                                                                                                    | `BUILDING_DEFS.townHall`                    |
| Storage cap    | Sum of buildings' storage. When full, gatherers deposit what fits and stop (keeping the rest); a notice appears                                                                                                                                                                                                                                             | `BUILDING_DEFS[*].storage`                  |
| Map            | The game starts on the tiny **starter map** (48 × 48 m playable, framed by a low ridge): town hall, 3 workers, one forest (~20 trees), one stone patch (4–5 deposits). The big **frontier map** (3 mountain massifs, a river with deep channel and 3 fords, more stone at the mountains' feet) is kept for later: dev URL `?map=frontier`                   | `MAP_LAYOUTS`, `STARTER_MAP`, `STONE_AREAS` |
| Stone          | Resource with storage (200 at the town hall); deposits hold 250 and sit on level ground. Decorative rocks keep clear of deposits. Not gatherable yet (no unit gathers stone)                                                                                                                                                                                | `RESOURCE_NODE_DEFS.stoneDeposit`           |
| Terrain        | Gentle hills with terraces; mountains and a river only on layouts that have them                                                                                                                                                                                                                                                                            | `sim/terrain.ts`                            |
| Walkability    | Impassable: slopes > ~42°, water deeper than 0.65 m, buildings, stone deposits. Slow: wading (½ speed), steep slopes. Units path around obstacles and cross rivers at fords; unreachable targets → nearest reachable spot. Dev check: N (or `?nav=1`) shows the walkability map with a color key (slow slope, wading, cliff, deep water, building/resource) | `NAV`, `sim/nav/`                           |
| Group move     | Units spread into a grid formation around the target                                                                                                                                                                                                                                                                                                        | `FORMATION_SPACING`                         |

## Open questions

- Multiplayer ever, or single-player vs AI only? (Architecture keeps it possible.)
- Map: procedural each game, or a hand-made/Earth-like map?
- Military control: individual soldiers or armies/formations as blocks?
- Final art direction for units and buildings (current models are placeholders in the target style).
