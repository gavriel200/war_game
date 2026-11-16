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

## Current mechanics

| Thing               | Behavior                                                                                                                                                                                                                                                                                                                            | Tuning                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Map                 | Starter map (48 × 48 m): town hall, 3 workers, a forest, a stone patch, a gold patch. The big frontier map (mountains, river) is kept for later: `?map=frontier`                                                                                                                                                                    | `MAP_LAYOUTS`, `STARTER_MAP`                              |
| Units               | Worker: chops wood, builds, hauls 20. Miner (worker retrained at a mining workshop, 15 s inside): mines stone and gold. Builder (researched, trained at the town hall): builds 2×, hauls 30, gathers nothing. All walk slower when carrying                                                                                         | `UNIT_DEFS`                                               |
| Population          | Town hall houses 8 (+4, +6 by research). Orders are refused when units + queued reach the cap                                                                                                                                                                                                                                       | `BUILDING_DEFS[*].population`                             |
| Resources & storage | Wood, stone, gold, kept in buildings (each has a store). Town hall: wood + stone 200 each; mining workshop: gold 200, stone 100; storehouse (research): 300 of each resource the player ticks. Gatherers drop off at the nearest building with room; full storage stops them                                                        | `BUILDING_DEFS[*].storage`, `sim/storage.ts`              |
| Gathering           | Right-click a resource the unit can gather; loop work → drop-off → back; moves on to the nearest node nearby (never to saplings); crowded harvesters step back in                                                                                                                                                                   | `UNIT_DEFS[*].gathers`                                    |
| Construction        | Placing makes a blueprint (nothing paid). Assign builders (right-click it or + Worker). They fetch the cost from storage trip by trip, deliver it, and build as far as delivered materials allow; with no stock they wait. More builders = faster. When done they go back to their previous job. Cancel returns delivered materials | `buildSeconds`, `haulCapacity`, `systems/construction.ts` |
| Training            | Town hall trains workers (50 gold) and builders (40 wood + 40 gold, after research); queue of 5, cancel refunds. Mining workshop retrains workers into miners (free, 15 s)                                                                                                                                                          | `trains`, `retrains`                                      |
| Research            | At the town hall, one topic at a time, paid at the start. 20 techs in 6 branches (workers, miners, builders, storage & homes, roads, defenses): speed, carry speed, gather speed, carry/haul capacity, build speed, storage, population and unlocks                                                                                 | `sim/tech.ts`                                             |
| Roads               | Dirt (free), plank (2 wood/m), stone (3 stone/m), researched; laid as lines (click start, click along), built like buildings. Movement cost ×0.8 / ×0.7 / ×0.6                                                                                                                                                                      | `SURFACE_DEFS`, `BUILDING_DEFS.road*`                     |
| Routes              | Move orders: Fastest (uses roads, avoids slow ground) or Direct (shortest); HUD switch, G. Work trips always use fastest                                                                                                                                                                                                            | `RouteMode`                                               |
| Trenches & fences   | Trench (free, 2 s/m): crossing costs ×6, units climb down and up. Fence (1 wood/m): blocks movement                                                                                                                                                                                                                                 | `BUILDING_DEFS.trench/fence`                              |
| Living ground       | Foot traffic wears grass into paths (×0.9 cost) that grow back when unused; ground around buildings slowly turns to trodden earth                                                                                                                                                                                                   | `GROUND_WEAR`                                             |
| Living forest       | Mature trees seed saplings nearby on open grass (1.2% per tree per 5 s, never crowded or on roads). Sapling (10 wood) → young (25, 90 s) → mature (40, 150 s). Cut everything and nothing returns. Stumps fade after a minute                                                                                                       | `FOREST`                                                  |
| Walkability         | Blocked: steep slopes, deep water, building/resource footprints, fences. Bodies never overlap obstacles. N shows the walkability map                                                                                                                                                                                                | `NAV`, footprints                                         |
| UI                  | Resource ribbon with capacity bars and population; command dock (Build B, Research T, Dev in dev builds); selection panel with actions; rich tooltips; toasts; placement readout                                                                                                                                                    | `src/ui/`                                                 |

## Open questions

- Multiplayer ever, or single-player vs AI only? (Architecture keeps it possible.)
- Map: procedural each game, or a hand-made/Earth-like map?
- Military control: individual soldiers or armies/formations as blocks?
- Final art direction for units and buildings (current models are placeholders in the target style).
