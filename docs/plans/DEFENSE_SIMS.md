# Defense simulations

User (2026-12-24): "run simulations, think of the best ways and ideas, different configurations
of placements and strategy where they are attacked and best way to defend — random directions,
a lot of randomness — see what is the best strategy of placement, have a nice way to replay it
fast… think a lot about its point and what we are trying to find: configurations for the AI so
enemies and friends work all together."

## The point

The AI players (the scripted town, the enemy village, later allies and rival towns) each need a
**doctrine**: how to lay out a town and its defenses, how to post an army, and how to attack. We
can't tune those by feel: a choice that looks right (walls everywhere, an army at every gate)
can lose more than it saves. So we play the choices against each other in the real sim, many
times, with the attack drawn at random, and keep what wins **in general** and **for its cost**.

Questions the trials answer:

1. **Walls:** does a wall help, fence vs palisade, and what does it cost the army inside?
2. **Towers:** how many, and where (wall corners, by the gates, a ring round an open town)?
3. **Trenches:** all round, or on a guessed side (attacks come from anywhere)?
4. **The army:** one reserve at the hall, split between gates, walking the wall, or half and half;
   how far guards go for an enemy.
5. **Layout:** a compact town vs a spread one (more to wall and cover).
6. **Attackers:** which attack hurts most: one band, a two-way pincer, staggered waves, or a band
   aimed at the side the town covers worst? That's what our enemy AI should do.

## How

- `src/sim/trials/trial.ts`: one trial = a mid-game town (hall III, nine buildings, ten workers,
  twelve soldiers, two slingers per tower) laid out and garrisoned by a `DefenseDoctrine`,
  attacked by bands an `AttackDoctrine` sends (16–26 attackers, random make-up), from bearings,
  sizes and timings drawn from the seed, over country with seeded tree clumps and rocks.
  Built with the real commands (walls, gates, trenches, towers, garrisons, posts) on instant
  build, then played in the real sim to the last attacker or the hall's fall.
- Separate random streams for layout, country and attack: on a given seed every defense meets
  the **same** attack (paired comparisons, far less noise).
- Score 0–100: the hall standing 40, building health kept 35, soldiers kept 15, workers kept 10;
  cost (wood + 2× stone + 3× gold) beside it, and score per 100 cost.
- `src/sim/systems/waves.ts`: the bands are plain data in the World (scripted waves), so a trial
  replays bit for bit anywhere.
- `src/sim/trials/doctrines.ts`: the doctrines compared, grouped so neighbours differ in one thing.

## Run and replay

- `npm run trials` (PowerShell; `$env:TRIALS_SEEDS='24'` for more seeds): every defense against
  every attack, four files in parallel, results in `public/trials/part-<attack>.json`.
  1,344 battles (14 × 4 × 24) take about 8 minutes.
- `/trials.html`: the results table (score per attack, hall held, buildings kept, cost, score per
  cost); click a defense for its battles (worst first), click a battle to replay it as a battle
  map at 1–64×, with a timeline to scrub; "Open in the game" plays it in 3D
  (`/?trial=<defense>~<attack>&seed=N`, speed with the HUD's ×2…×16).

## Results (2026-12-24, 1,344 battles: 14 defenses × 4 attacks × 24 seeds)

| Defense                                     | Score  | single | pincer | waves | weakest | Hall held | Cost    |
| ------------------------------------------- | ------ | ------ | ------ | ----- | ------- | --------- | ------- |
| Palisade, 4 gate towers                     | **77** | 64     | 88     | 89    | 68      | 78%       | 1946    |
| Palisade, towers, trenches all round        | 76     | 63     | 86     | 85    | **69**  | 80%       | 1526    |
| Spread town, palisade, towers               | 74     | 68     | 81     | 80    | 68      | 79%       | 1648    |
| Palisade, towers, trench on a guessed side  | 73     | 57     | 89     | 83    | 65      | 73%       | 1526    |
| Palisade, 4 corner towers                   | 72     | 58     | 89     | 87    | 53      | 68%       | 1946    |
| Fence, 2 gate towers                        | 71     | 56     | 85     | 82    | 60      | 68%       | 1188    |
| Palisade, 2 gate towers                     | 70     | 56     | 84     | 82    | 59      | 68%       | 1526    |
| Open town, 4 towers on a ring               | 68     | 51     | 76     | 87    | 58      | 65%       | 1320    |
| Palisade, towers, reserve with long reach   | 65     | 46     | 75     | 93    | 48      | 56%       | 1526    |
| Open town, reserve                          | 64     | 48     | 77     | 87    | 45      | 64%       | **480** |
| Fence, reserve                              | 62     | 46     | 81     | 79    | 44      | 57%       | 768     |
| Palisade, towers, army split (hall + gates) | 52     | 45     | 58     | 59    | 44      | 34%       | 1526    |
| Palisade, towers, army walking the wall     | 49     | 36     | 51     | 68    | 42      | 34%       | 1526    |
| Palisade, towers, army at the gates         | 41     | 38     | 43     | 46    | 39      | 14%       | 1526    |

Standard error about ±2.5 on each total score: gaps under ~5 are noise.

What it says (now in `src/sim/ai/doctrine.ts`):

1. **Keep the army together.** The biggest effect by far: a single reserve at the hall (~70) vs
   the same army split between gates (41), walking the wall (49), or half and half (52). Split
   forces are beaten a part at a time, and the hall falls 2–5 times as often.
2. **Towers pay, by the gates most.** Four by the gates (77) beat two (70); four in the corners
   scored as well against random attacks but badly against a band aimed at the weakest side (53):
   corners leave the middle of each side bare.
3. **A wall alone doesn't help** (a fence with no towers 62 vs an open town 64). A wall only pays
   with towers over it. **A fence did as well as a palisade** (71 vs 70) for less.
4. **Trenches all round help** (+5), most against the smart attacker (69 vs 59); a trench on a
   guessed side helps less (+3).
5. **Don't chase far.** Guards with a 30 m reach did worse (65) than at 18 m: drawn out of the
   town and cut off (they only did better against staggered waves).
6. **For attackers, concentrate.** What the town keeps: one band 52, one aimed at the side it
   covers worst 54, a pincer 76, staggered waves 79. Splitting or trickling in is what loses.
7. Even the best town lost its hall in about 1 in 5 battles to 16–26 attackers with twelve
   soldiers; only 62% of attackers fell overall: a balance question for later.

## Put into the AI

- `src/sim/ai/doctrine.ts`: the findings as settings, and `weakestBearing` (the side a town
  covers worst: fewest towers near that edge, no trench).
- The scripted town (woodAgeBot) builds four towers by the gates (was two), and keeps its reserve
  together with a reach of at most 18 m.
- The enemy village's raids, once no outlying building is in reach, come at the town from the
  side it covers worst (systems/raids.ts), instead of straight at the hall's front.

## Next

- **Allies** ("friends work all together"): a second friendly town that sends its reserve when
  its neighbour is attacked; trial how many to send and when (don't strip your own town).
- **Rival AI towns** using `DEFENSE_DOCTRINE` for their own layout, so they're as hard to crack.
- Bigger questions for the batch: walls at different distances, sally vs hold when a band
  breaches, gate counts, the attacker regrouping vs pressing on; then the stone age (stone walls).
