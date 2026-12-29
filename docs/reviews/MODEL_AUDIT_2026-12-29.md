# Model audit, 2026-12-29

The user's request (before sleeping): "take every single comment and note I ever wrote on any lab
model… go again over all the models that we already have in the game, do the needed evaluation for
each model… do a thorough job and only improve."

How: every picked look in the game (42 models) was screenshotted in the lab, then the big yards
again close up at their middle level, the people and animals from the side, and a late-game town in
the real game. Each was checked against its own notes (the `history` in `design/choices.json`) and
the rules in [../art/LAB_LESSONS.md](../art/LAB_LESSONS.md). Only clear faults were changed; looks
the user approved were kept as they are.

## Changed

| Model                                                | Fault found                                                                                                                     | Change                                                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Forester (Nursery Grove), level I                    | Moss lumps floated above the slanted bark roof (read as green cubes)                                                            | Flat moss patches lying on the roof's slope                                                                                             |
| Hawk (Red-tailed Buzzard), perched                   | Head tipped back with the body (it looked up, like an owl), a big pale ball of a chest, owl-ear cheek marks, short folded wings | Head level and looking ahead, talons straight down, wings folded down the flank to the tail, slimmer chest, smaller face marks          |
| Cart (Freight Wagon), lab                            | The pulling bar ran through the pullers, who walked axe in hand (note: "make sure the pull stuff is connected")                 | Pullers stand inside the T, hands on the crossbar, leaning into the pull, the axe put away                                              |
| Sledges (Travois → Box → Handcart), lab **and game** | Haulers walked axe raised, the rope and the handcart's crossbar ending behind them at nothing                                   | The tool hangs on the belt; both hands hold the rope or crossbar behind (`haulPose`, used by the unit view while walking with a sledge) |
| Palisade (Stake Palisade)                            | Bare stakes, nothing binding them (lab rule: more detail)                                                                       | A second binding rail behind and a rope lashing round the stakes near the top                                                           |
| Quarry (Masons' Lodge, all yards)                    | Floating floor edges and benches on slopes; a sledge ramp 0.9 m thick (lab note)                                                | Earth skirt under the floor, benches into the ground, a thin plank ramp (done earlier the same night)                                   |

Each changed model is marked **Needs your review** in the lab (Forester, Hawk, Cart, Sledges,
Fences; the Quarry already was).

## Checked and fine

Town hall and its levels, storehouse and its levels, mining workshop, scriptorium, watchtower,
Builder's Yard, ranch, walls, gate, Training Yard, Throwing Range, Workers' Guild, General Store,
Wallwright's Yard, Woodcutters' Hall, market, ruins, Safe House, War Tent, barbarian camp,
foundations, base flag, worker, miner, builder, scout, militia, horses, trees, rocks, stone and gold
deposits, Mountain Rock.

Two things that looked wrong in the wide shots were only the camera angle: the ranch's horseshoe
sign and a lunging horse, the market's barrel sign and a stall (they stand apart).

## Noticed, not changed (for the user to decide)

- The miner's sooty apron swings out from the hip when he strides (it hangs from the hips, not the
  legs). Small; left as it is.
- Fallen trees (Stacked Logs) are hard to judge in the lab inspector (it opens on standing trees);
  worth a look in the game.
- The units still waiting for a pick (Archer, Banner Bearer, Bagpiper, Shield Carriers) are not
  in the game yet, so they were reviewed in their own round, not here.
