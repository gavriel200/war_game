# Civ-scale plan: towns, people, upkeep, mining, carts, tactics

The user's notes of 2026-12-26 (seventh message). Each part below gives a proposal and the
**questions** that need answering before building it. Numbers are first guesses, tuned in
`sim/config.ts` later. Already done from this message: the map fits above the selection panel;
soldiers' cards show damage, weapon range and sight.

**Already in the game:** weapon range is separate from sight, and throwing downhill reaches
further (`combat.reachFrom`). Height also changes damage and sight. Ctrl shows throwers' reach.

---

## 1. Town population and happiness (like Civ 5)

**Proposal.** Each town has a **population** (its citizens: the small town of houses that grows
round the hall, which is only a picture today, becomes real). Population grows from **food**
(see question 1) while the town is **content**.

- **Happiness** = sources − needs:
  - Each citizen asks a little, and every extra town asks more (Civ 5's "unhappiness per city").
  - Sources are new buildings: Tavern, Chapel, Market, Fair Ground, Bathhouse, Gardens. Each
    gives a set amount, and a building of the same kind built again in the same town adds nothing.
- **Happy town:** grows faster, works faster (+10 %), and gives more experience to its learners.
- **Unhappy town:** stops growing, works slower, and at very unhappy loses people (they leave),
  or a revolt band appears.
- **What population gives:**
  - The town's people cap: workers and soldiers come from its citizens.
  - Research needs, for example "Masonry needs a town of 12".
  - The hall level is tied to population instead of only research.

**Questions**

1. **Food:** add food as a fourth resource (farms, fishing, hunting, herds), or grow from
   houses and happiness alone, no food? Food is the Civ way but a big economy change.
2. Are citizens the town houses' dwellers, separate from the workers and soldiers you control
   (Civ-like: "pop 8" and units drawn from it), or is population just the count of your people?
3. Unhappiness: just slower and no growth, or also people leaving and revolts?

## 2. Upkeep: buildings that cost something every minute

**Proposal.** Some buildings take a steady upkeep from the store:

- Tavern: wood.
- Chapel: gold.
- Barracks and soldiers: gold, in soldiers' pay.
- Bathhouse: wood plus stone.

The top bar shows each resource's net income per minute (green or red). When a resource runs
dry, those buildings stop working (greyed, a "no upkeep" icon) and stop giving happiness.
Trade (later) is the way to cover what your land lacks.

**Questions**

4. Should soldiers cost upkeep (gold per minute per soldier)? It is the classic brake on huge
   armies, and pairs with the soldier cap in §5.

## 3. Mountain stone (a huge, slow stone source)

**Proposal.** A new node, the **Mountain Rock**: a large outcrop grown into the hillsides.

- It holds about 20× a stone deposit (5,000 stone).
- It is mined at half speed per miner, with up to 8 miners at once round its sides.
- It shrinks in visible steps as it is worked: a quarry face cut into it.
- 2–4 of them on a map, on high ground, so they are worth fighting over.
- Placement goes with the terrain generator (`sim/terrain.ts`, highlands).

Its looks go to the lab first: a few options (granite crag, layered cliff, boulder hill)
before it enters the game.

**Questions**

5. Up to 8 miners at once, or no limit?

## 4. Gold and the mining tree (to talk through)

Gold stays very finite: a few deposits a map.

**Idea for later: mines into the ground.**

- A **Mine** building is placed on a vein. Veins are found by prospecting, a scout or miner
  survey that shows hidden ore under the land.
- It digs down by levels: the pit grows into a hole with a headframe.
- Each level yields more but costs timber shoring.
- Metals: copper and tin (bronze is not medieval, so maybe skip), **iron** (bog iron, ore),
  silver, gold.
- A **Smelter** turns ore into bars. A **Smithy** turns bars into tools (faster work) and
  weapons and armour (iron spears, swords, mail), which unlock better soldiers.

**Questions**

6. Which metals: iron only plus gold, or iron, silver and gold, with copper?
7. Should mines be placed by finding hidden veins (prospecting), or on veins seen on the map?
8. Should a mine be a hole that changes the ground (a real pit in the terrain), or a building
   on top with a pit drawn into it?

## 5. Many towns (like Civ)

**Proposal.**

- **Founding:**
  - Research **Charter** (needs hall level 2 and a town of N).
  - Then a **Settler Cart** (§6) loaded with the founding materials (e.g. 300 wood, 100 stone),
    plus a few people, drives to a spot and founds an **Outpost Hall** there.
- **Where:**
  - At least 60 m from any town hall.
  - Not inside another player's land.
  - On land you have explored.
  - The Build tab shows the allowed area as a green tint while placing.
- **Land:** each town claims a radius that grows with its level (shown as a border on the map).
  You build only inside your own land; between towns, roads and walls are allowed.
- **Conquest:**
  - Bring an enemy hall to low health while your soldiers stand in its land with no
    defenders, then **Take** it.
  - Its buildings become yours, some burn, and its people flee or join you.
  - It starts unhappy ("occupied").
- **Reasons to have more towns:**
  - Soldiers are capped per town: each town's barracks room counts only there.
  - Advanced research needs total population (e.g. "University needs 40 citizens").
  - Some resources lie only far away (mountain stone, gold).
- **Research per town:** each town's research building works on its own topic, so two towns
  research two things at once, which roughly doubles research speed.
- **Limits per town:**
  - One Town Hall, Scriptorium, Training Yard, Throwing Range and Ranch.
  - Stores, houses, walls and towers are unlimited.
- **Handling many towns:**
  - A **Towns** list: name, population, happiness, what it builds and researches; jump to it.
  - Keys `,` and `.` cycle towns.
  - The map shows town names.
  - Each building and person belongs to one town (the nearest when built).
  - Production and rally points are per town.

**Questions**

9. Is the gap from other towns' halls (60 m) right, or should the limit be "outside any land"
   only?
10. Should research be shared across your towns (unlocked for all), with each town able to work
    on a different topic at once? The notes said "allow double research time"; I read it as
    researching in parallel.
11. Conquest: should a captured town keep its people (they join you), or are they lost?

## 6. The cart (and the settler cart)

**Proposal.** A **Cart**, built at the Builder's Yard after the **Carts** research:

- It holds 200 of any mix of resources (a worker carries 10–14).
- It is slow and drawn by people.
- It follows roads faster.
- It can be loaded from any store, then sent to a site or another town's store, where it
  unloads by itself.
- Research **Draught Horses** pulls carts with horses: twice the speed and 400 capacity.
- A cart can be ordered to go back and forth (a supply run between two stores).
- With the Charter, a loaded cart with the founding materials can found a town (§5).

Its looks go to the lab first (handcart, ox wagon, covered wagon with horses).

**Questions**

12. Should carts be attackable and capturable (raiders steal the goods)?

## 7. Tactics: a research field, and formations

**Proposal.** A new research building, the **War Tent**, with a **Tactics** field:

- **Alarm Horn** (the notes ask for this): the town bell and the soldiers' "ready" horn are
  researched here; they are not there from the start.
- **Formations:** select several soldiers and press F (or pick in the panel):
  - **Line:** melee in front, ranged one row behind.
  - **Wedge:** for horsemen.
  - **Square:** spearmen round throwers, against horses.
  - **Loose:** spread out against missiles.
  - **Column:** for marching on roads.
- **Group orders:**
  - The formation keeps its shape while moving.
  - Its slowest member sets the pace.
  - Right-drag sets where it faces and how wide it stands (Total War style).
- **Stances:** hold ground, defensive (chase a little), aggressive.
- **Later research:**
  - Drilled Ranks: formations move faster.
  - Shield Wall: spearmen in line take less from missiles.
  - Skirmish: throwers fall back by themselves.
  - Flanking: hits from the side or back do more.

**Questions**

13. Should tactics come from a new building (War Tent / Barracks), or be a research field at the
    Training Yard?
14. Today the bell and the horn are there from the start. Lock both behind research, with a new
    game's first bell coming once it is researched?

## 8. Bows

**Proposal.**

- **Archery** research at the Throwing Range: slingers retrained there come out **Archers**
  (range 16 m, sight 15). They are a new unit, so their look goes to the lab first.
- **Longbows** (later, hall level 4): archers reach 22 m and hit harder, but take longer to
  train.
- **Bodkin arrows:** more damage against armour, once armour exists (§4 smithing).
- **Crossbows** (late, with the Smithy): shorter range but very strong, and easy to train.
- High ground adds reach to all of them, as it does for slings and javelins.

**Questions**

15. Should archers be a new unit trained from slingers, or should the slingers upgrade to bows
    in place by research?

## 9. Other ideas worth adding

- **Seasons:** winter slows farming and growth, rivers freeze. Good with food (§1).
- **Markets and trade:**
  - Trade carts between your towns, or with other players, earn gold by distance.
  - Swap resources at the market at a poor rate.
- **Heroes or lords:** one named leader per town who gives a bonus nearby (morale).
- **Morale in battle:** soldiers rout when outnumbered or flanked, and rally near their lord.
  Pairs with formations.
- **Siege engines:** battering ram, then mangonel, then trebuchet. Built on the field from wood.
- **Wonders:** a cathedral or castle keep, a long build that makes a town very happy.
- **Events:** plague, a good harvest, wandering merchants, refugees asking to join.
- **Roads matter more:** carts and soldiers faster on roads, and towns linked by roads trade.

## Suggested order

1. **Tactics field + Alarm Horn research + formations (line, loose)**: needs no new looks except
   a building, and the formation control is the biggest gameplay gain.
2. **Mountain Rock**: lab options first, then the node and the map placement.
3. **Cart**: lab options first, then hauling in bulk.
4. **Bows**: lab options for the archer, then the research.
5. **Upkeep and happiness**: once the food question is answered.
6. **Many towns**, with founding by cart, then conquest.
7. **Mining underground and smithing**: once its questions are answered.
