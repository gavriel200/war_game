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

## Round 2 (2026-12-25)

User: "it's nice, the placement, but it's missing the part of having soldiers stand and go on
patrols, and when attacked all go to defend; add more options and randomize placement of soldiers
and roads and more; the score should be by min damage done to the town; we need to find the best
way to handle it all: placement of ranged on watchtowers, scouts etc., and smart AI that has
priorities; the AI should play the game while it simulates, like build, gather." And: "make the
UI/UX of the simulation better".

What changed:

- **The call to arms** (sim, `Player.rally`, systems/alarm.ts): when the bell rings, every soldier
  on a post, on patrol or idle either **charges** the enemy nearest the town or **musters** inside
  the town on the side it comes from (as far out as the buildings reach); at the all-clear each
  goes back to its post. Off by default in the game.
- **Lookouts**: scouts can stand on a guard post; an enemy fighter in a lookout's sight rings the
  bell (early warning far out).
- **The town plays the game during the trial**: its AI (`World.bots`, systems/bots.ts, the same
  woodAgeBot the scripted town uses) gathers, builds and studies while the bands come; the bell
  sends workers in. Plain data in the World, so the trials page and `/?trial=` replay the same.
- **New options**: soldiers in pairs on posts scattered round the town (drawn from the seed), half
  at the gates and half on patrol, roads from the hall to the gates, 0/2/3 slingers a tower, 2 or 4
  lookouts, the bell listening near or far.
- **Score = least damage**: the share of the town's building health left (the hall is one building
  among them). Hall held, soldiers and workers lost, when the bell first rang and the goods
  gathered are kept beside it.
- **The trials page**: findings first (each defense's paired gain against the baseline with ±2
  standard errors), a sortable table with settings as tags and a tab per attack, and a replay that
  draws guard reach, patrol rounds, lookouts' sight and tower reach, shows the bell and who was
  called to arms, a clickable timeline of the battle's events, live town health, and keys.

### Results (864 battles: 18 defenses × 4 attacks × 12 seeds)

Gains against the baseline (round 1's best) on the very same battles, points of town health kept,
±2 standard errors (a gain smaller than its ± is no real difference):

| Defense                                         | Score  | vs baseline    | single | pincer | waves | weakest | Hall held |
| ----------------------------------------------- | ------ | -------------- | ------ | ------ | ----- | ------- | --------- |
| 3 slingers a tower, call to arms                | **85** | **+9.3 ± 4.3** | 75     | 88     | 98    | 78      | 88%       |
| All of it (call, far bell, scouts, roads, …)    | 83     | +7.6 ± 4.3     | 71     | 87     | 97    | 76      | 83%       |
| Call to arms: muster                            | 78     | +3.1 ± 5.3     | 69     | 81     | 94    | 70      | 79%       |
| Call to arms: charge                            | 78     | +2.9 ± 5.2     | 69     | 82     | 92    | 70      | 81%       |
| Call to arms, roads                             | 78     | +2.5 ± 5.3     | 70     | 81     | 93    | 67      | 79%       |
| Baseline: palisade, 4 gate towers, reserve      | 75     | —              | 68     | 81     | 81    | 72      | 77%       |
| Call to arms, far bell                          | 74     | −1.3 ± 5.8     | 66     | 75     | 96    | 59      | 65%       |
| Call to arms, 4 / 2 lookout scouts              | 74/73  | −1.6 / −2.1    |        |        |       | 60      | 56%       |
| Pairs on scattered posts, call / no call        | 74/68  | −1.7 / −7.5    |        |        |       |         | 71/58%    |
| Army walking the wall, call                     | 73     | −1.8 ± 5.7     |        |        |       |         | 60%       |
| Army at the gates / half and half, call         | 71/70  | −4.4 / −5.3    |        |        |       |         | 65/52%    |
| Empty towers, call                              | 69     | −6.2 ± 6.6     |        |        |       |         | 56%       |
| Half at the gates, half on patrol, call         | 68     | −7.6 ± 5.4     |        |        |       |         | 54%       |
| Fence, 2 towers, call, scouts, roads (cheap)    | 69     | −6.0 ± 5.9     |        |        |       |         | 54%       |
| No wall, 4 towers round, call, far bell, scouts | 58     | −17.7 ± 5.2    |        |        |       |         | 50%       |

What it says (now in `src/sim/ai/doctrine.ts`):

1. **Man the towers.** The biggest lever: three slingers a tower +6 over two, empty towers −6.
   With the call to arms: +9.3, the best town found (the hall held in 88% of battles).
2. **The call to arms helps** (+3 overall, +13 against staggered waves, where a reserve that only
   guards its spot lets later bands walk in). Charging and mustering scored alike.
3. **Early warning doesn't pay.** A far bell or lookout scouts called the army to the edge before
   the enemy got there; against a band aimed at the weak side the hall held only 56%. Fight in the
   town, under the towers.
4. **Keep the army together**, again: scattered pairs, gates, patrols, half and half all lose.
5. Roads: no difference. No wall: −18 (with the town working outside, a wall pays now).

Put into the AI: the scripted town mans every tower with three throwers (as many as it holds) and
sets the call to arms to muster (`setRally`, a new command).

## Round 3 (2027-01-02, playtest): army make-up, tower crews, staked trenches, military topics

480 battles (12 defenses × 4 attacks × 5 seeds, twice: mid-game bands and late bands 1.6× bigger
with Club Drill, Shields and Hardened Tips). Tables: [mid](playtest/defense-round3-mid.md),
[late](playtest/defense-round3-late.md); runner `tools/trials/round3.ts`.

- Mid-game bands can't hurt round 2's best town: 97–99% kept whatever the army or walls.
- Late bands: spear-heavy reserve best (hall 90%), all clubmen worst (45%); slinger tower crews
  beat javelineers (80% vs 50%); the military topics +8 points kept, with staked trenches the
  fewest losses; a fence as good as a palisade for 83% of the cost.
- Put into the AI: spearmen once Spears is known; the military topics and Staked Trenches studied.

## Next

- **Muster vs charge in detail**: where to muster (the hall, the threatened gate), when to stand
  down; slingers on the wall-walk once researched.
- **Allies** ("friends work all together"): a second friendly town that sends its reserve when
  its neighbour is attacked; trial how many to send and when (don't strip your own town).
- **Rival AI towns** using `DEFENSE_DOCTRINE` for their own layout, so they're as hard to crack.
- Bigger questions for the batch: walls at different distances, sally vs hold when a band
  breaches, gate counts, the attacker regrouping vs pressing on; then the stone age (stone walls).
