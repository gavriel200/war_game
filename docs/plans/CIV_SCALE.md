# Civ-scale plan: towns, people, upkeep, mining, carts, tactics

The user's notes of 2026-12-26 (seventh message). Each part below gives a proposal and the
**questions** that need answering before building it. Numbers are first guesses, tuned in
`sim/config.ts` later. Already done from this message: the map fits above the selection panel;
soldiers' cards show damage, weapon range and sight.

**Already in the game:** weapon range is separate from sight, and throwing downhill reaches
further (`combat.reachFrom`). Height also changes damage and sight. Ctrl shows throwers' reach.

## Decisions (the user's answers, 2026-12-27)

Read with `npm run questions -- answers`; follow-ups are on the Questions page.

- **People:**
  - No food now; food later, grown only in particular areas, needed to grow.
  - Citizens are apart from the units you control.
  - Unhappy towns lose people, and so lose what they could build and research. Long unhappiness
    brings a revolt: the town becomes a new, weakened AI player.
  - All the happiness buildings, plus an arena or fighting pits.
  - Population unlocks advanced research and hall levels, and gives gold from taxes.
- **Upkeep:** unpaid buildings stop working. Which buildings pay, and soldiers' pay, are to be
  thought through; try a few setups.
- **Mountain rock:**
  - 5,000 stone, mined at half speed, up to 8 miners.
  - 2–4 on a map, on high ground.
  - Every resource gets a limit on how many can work it at once.
- **Metals:**
  - Iron, copper, tin, silver and gold, each researched, each better than the last (armour,
    weapons, tools, advanced buildings).
  - Veins are hidden under the land and found by prospecting, which gets better with research.
  - A mine is a building with a pit. Destroyed, it leaves a hole until the vein is empty; then
    the land is plain again.
- **Towns:**
  - A Charter unlocks founding.
  - A new hall stands at least 60 m from any hall, outside others' land, on explored ground.
  - Research is shared, and towns research in parallel.
  - One per town: Town Hall, Scriptorium, Training Yard, Throwing Range, Ranch, Workers'
    Guild, Builder's Yard and Mining Workshop.
  - One soldier cap for the whole realm, made of each town's own part.
  - A taken town can be kept or burnt; a kept one starts unhappy.
  - Happiness is per town.
  - A Towns list, town names on the map, keys to cycle towns, rally points and training per town.
- **Carts:**
  - Pulled by people (200); with horses after research (400, twice as fast).
  - Attackable: a destroyed cart spills its goods.
  - Supply routes run from a building that manages what moves between towns.
- **Tactics:**
  - A War Tent.
  - The bell and the horn are locked until researched.
  - All five formations.
  - A click keeps the facing; a drag sets it.
  - Stances, flanking, morale, shield wall and skirmish, mostly researched as needed.
- **Bows:**
  - Archers are a new unit, retrained from slingers.
  - Longbows, bodkin arrows, fire arrows, horse archers and crossbows.
  - Weapon range is good as it is.
- **Ideas:**
  - All of them: seasons, trade, lords, siege engines, wonders, events, roads, diplomacy.
  - Also: bridges to close a town, digging rivers and moats, stairs on hills, siege ladders, each
    with its counter.
  - Caltrops and spike lines that must be broken, hurt whoever breaks them, and kill horses at once.
  - A rider whose horse dies fights on, on foot.
- **Order:** as suggested.
- **Checks:**
  - New-game settings choose when the first raid comes.
  - Safe Houses: a limit per town, upgradable, and the hall's room grows with its level.

### Follow-ups (answered 2026-12-27)

- **Citizens** are fully separate from the units you control.
- **Gold over a long game:** taxes from citizens, markets selling surplus, trade routes, and mines
  (silver and gold).
- **Food:** farms on fertile land, fishing on water, hunting in forests.
- **A revolt:** the town turns neutral; diplomacy or taking it back by force can win it back.
- **How many can work one resource at once:** a tree 1, a stone deposit 4, a gold deposit 3, a
  mountain rock 8, a pile on the ground 2.
- **Safe Houses and the hall:** the hall shelters 8 people per hall level; one Safe House per hall
  level in a town; a Safe House holds 12, then 20 (and 30 at III) as it is upgraded.
- **Research:** every formation and every rule of fighting (stances, shield wall, skirmish, flanking,
  morale) is researched at the War Tent; Line and Column too (done).
- **No bell at the start** is fine: research it in time.
- **A rider's horse:** some blows hit the man, some the horse; a rider whose horse dies fights on
  foot. Later, armoured horses with more health.
- **Spikes:** stake lines drawn like walls; spiked pits; a horse killed by spikes throws its rider
  (on foot, as above).
- **Shaping the land, all four:** siege ladders (and pushing them off walls); moats and channels
  that a river fills; bridges and drawbridges that close; stairs, ramps and terraces on hills.

---

### Third round (answered 2026-12-27, evening)

- **Tactics:**
  - **Flanking** is always there (no research): side +25 %, back +50 %. Fighters usually turn to
    face whoever attacks them, so it matters mostly against formations held facing one way, and
    against someone already fighting one on one who is hit from the side or back.
  - **Skirmish** (researched): throwers always fall back from melee that comes close.
  - **Shield Wall:** a sixth formation. Hits on it from the front do less; it deals the same
    damage. Its counter is going round it.
  - **Morale: left out for now.** Instead, heroes with special abilities that help fighters
    (for example a bonus while a horn is blown). Questions about heroes are on the page.
  - **No Drilled Ranks:** formations keep the usual pace.
  - **Order:** flanking, skirmish, shield wall.
  - **Area volley:** archers (or a group with archers) can be told to shoot at an area: a
    tactics topic; less accurate but longer reach. More abilities like it to come (a cavalry
    charge that breaks and stuns, and so on): questions on the page.
- **Mountain Rock:** mined by ordinary miners, but only once a **Quarry** is built by it. Used
  up, it is gone: plain ground and a few leftovers.
- **Cart:** you assign the workers who pull it: two, or one going slower. Loading: choose how
  much you want (or "what this site needs"), workers bring it to the cart, and once it is all
  there you assign the pullers.
- **Roads** give every unit the same speed bonus.
- **Checks:**
  - Stances need a talk: what Aggressive and Defensive mean, and their ground rules (on the
    page).
  - Gathering limits stay as they are. A worker with nowhere free to work waits, with an icon
    over them, as idle workers have.
  - War Tent levels each open more topics.
  - Safe House room: work it out from the population at each stage. The limit may grow with the
    hall (a proposal is on the page).
  - **Raids** are just a nearby barbarian camp attacking, and you can attack it too. Later, on
    bigger maps, AI rulers and barbarians are randomized, each behaving a bit differently:
    whether you get attacked depends on the world.
- **Bows:** archers carry a tall bow nearly their height and a quiver of white-fletched arrows.
  Fire arrows just do more damage. Arrows never run out.
- **Upkeep: undecided.** The user is unsure about soldiers' pay and its timing in real time.
  Idea: no gold upkeep; food is not gathered, it is a balance: farms and the like give X,
  population needs Y, and you need X above Y. Follow-ups on the page.
- **People:**
  - **Houses** are not tied to population. The picture follows it: the more people, the more
    houses you see, and new ones spring up quickly. The small town stays capped in size, so it
    never covers the map.
  - **Mood** shows as a face and a number (+5 or −3) in the top bar, per town in the Towns list.
  - The **Tavern** comes first.
  - **Food** comes after population works without it.
- **Towns:**
  - Names are given from a list of made-up medieval names, and you can rename them.
  - **Borders:** perhaps only on the minimap. In the world, the owner's colour shows now and then
    (banners, shields on walls); holding Ctrl tints the ground lightly.
  - **Rivals:** the map size sets how many there are. Each is generated with its own starting
    point, behaviour and politics, and wants its own trades (think Civ).
- **Mining:**
  - Miners prospect: a "prospect here" order digs a test hole.
  - **Metals follow history:**
    - Copper first: soft tools, easy to smelt.
    - Tin with it makes bronze: fittings, bells.
    - Then iron: the great medieval metal for weapons, armour and tools, and harder to work.
    - Then steel: the best blades and plate.
    - Silver and gold are precious: coin, trade, happiness, wonders.

    Whether bronze stays is to be confirmed.
- **Diplomacy:**
  - A full-screen talk with the ruler in their hall, and the game pauses meanwhile.
  - Portraits: several options in the lab, each with several poses and animations.
  - Rulers are made up, with their own name and temper.
  - It starts with alliances, war and peace.
  - The user's idea: a **declared battle**, a place and time agreed beforehand, giving time to
    bring units and plan (questions on the page).
- **Unit replies:** a demo of each kind (text, browser voice, mumble, recorded), where you order
  a unit to walk or work and it answers. Funny lines come now and then, at random. Each kind of
  unit gets its own voice and lines.
- **Later:**
  - **Stake lines and pits** are built by workers, so workers go into the battle, bringing wood
    or chopping it on the spot.
  - **Riders** have two bars stacked in the usual place: rider over horse.
  - **Seasons** start as a look only, and later.
  - **Events** come later. All of them are wanted (merchants, refugees, harvests, plague).
- **New idea: ships** (user, 2026-12-27):
  - Built on land and dragged to the water, or built at a shipyard on the water.
  - Rivers have a current, which matters for the rivers you dig and for sailing on them: rowing
    upriver is slower.
  - Questions on the page.

### Fourth round (answered 2026-12-27, night)

- **Stances, decided (the user left it to Claude):**
  - Defensive is the default. A soldier fights what comes near, then goes back to its spot, so it
    never runs off after anything it sees.
  - Aggressive and Hold Ground are learned with Stances (War Tent II).
  - Attacking an area is a direct order (Z, or the panel's Attack, then click): the soldiers march
    there in formation and fight all they meet.
  - Hold Ground under fire raises an alert. Every fight out of view gets a red minimap mark, an
    edge arrow, a sound and an "Under attack!" banner.
  - Workers: the bell decides, as now.
  - Stances are set per soldier or for a selection. Still to come (follow-up on the page): making
    a stance easy to see (stance pose, a mark, a "Hu!" sound).
- **Special orders:** area volley, cavalry charge (stun), and spearmen bracing against riders.
  More to come. Each is a skill button on the group, with a hotkey.
- **Skirmish:** 5 m (built). **Shield Wall:** whoever carries a shield, a later item and look.
- **Heroes:**
  - One lord per town, trained at the War Tent and costly. Research or events may allow more.
  - Each has its own special ability and more health, and can be upgraded with more abilities
    (perhaps needing a building at a certain level).
  - A fallen hero is gone for good; train a new one.
  - **Look:** random among many designs, with or without a beard, long hair, different armour; on
    a horse if you have horses; spear, sword or club. A cape and a special ring mark them out.
- **Quarry:** a small yard at the rock's foot (crane, sledges, a shed) where miners drop stone.
  **Cart:** the flow is confirmed.
- **Safe House room (built):**
  - The hall shelters 6. A Safe House shelters 6, then 8, then 10 when upgraded, and costs 150
    wood and 60 stone.
  - Fully built and upgraded, that is about all the non-fighters at every hall level.
  - The waiting worker shows an hourglass (built).
- **Food:**
  - At or above what the town needs, it grows.
  - Below, it is unhappy; far below, very unhappy; at the extreme, people die.
  - Only mercenaries will cost gold, later.
- **Declared battles:**
  - Proposed through diplomacy, when declaring war or already at war, for an open field or a
    siege of a town.
  - Once accepted, an area and where each side may stand until it starts.
  - Attacking there or elsewhere while both sides prepare costs credibility and fame with
    everyone; allies are disappointed.
  - You can ask allies for help.
  - At stake: a town, gold and so on.
  - Afterwards, surrender, a pause in the war, or go on; the loser loses credibility.
  - Refusing costs some credibility, and disappoints allies at war with them.
- **Ships:**
  - Built at a shipyard on the shore.
  - Levels of ships for transport, war and trade. Fishing is a separate thing.
  - River current: slower upstream, faster downstream. At sea, the wind decides.
  - Dug water is still.
  - After many towns and diplomacy.
- **Metals:** copper, tin and bronze, iron, steel; silver and gold apart.

### Fifth round (answered 2026-12-28)

- **The lab shows more than models (user: "make sure the lab supports all kinds of options, not
  only 3D models but also videos, 3D models doing scheduled things, in-game moments, 2D things and
  more"). Built:**
  - Each category says what its cards show: a 3D model, a moment in 3D (a scripted scene that
    plays in a loop with captions), 2D on screen (icons and banners over a mock of the game
    screen), or sound.
  - Any option can carry a recorded video instead (`video` on the option, a file under `public/`).
  - A category can have **▶ In the game**: the real game opens inside the lab with that option
    tried (`?try=<category>:<option>` works for every category).
  - "Show it in the lab" is now the rule for checks on built things, as well as for looks.
- **Stances:** Hold Ground is the default for the player (built). Computer sides keep Defensive,
  so their soldiers still answer an attack. A soldier on Hold Ground that is hit strikes back only
  within reach. **O** cycles the stance; the panel's stance row stays.
- **Stance mark:** a small mark at the feet of selected soldiers standing still, only for a stance
  other than the default (built, four looks in the lab).
- **Attack an area:** good; the panel button exists (Attack, then click). The mark where the
  order lands: four looks in the lab, played as a moment.
- **"Under attack!":** good; five looks in the lab (built, the toast until one is picked).
- **Waiting sign:** six looks in the lab (built).
- **Safe House:** the first is wood only (220). The first upgrade wants stone, the second gold
  (built). Later Safe Houses may cost gold: open question.
- **Special orders:** Raise shields (shield carriers: hurt very little by missiles, can't attack,
  slow), Flank march (the group runs fast for 5 s, then is tired), Rally (everyone nearby runs back
  to the banner bearer). They cost only a cooldown.
- **New units:** a **banner bearer** (few allowed; a passive bonus to the soldiers round them) and a
  **bagpiper** (also a bonus to everyone round). Looks in the lab first.
- **Heroes:**
  - Abilities: War horn (+20 % hits nearby for 15 s), Standard (nearby take 20 % less while it
    stands), Cleave (their blows hit everyone round them), Field dressing (heals the wounded
    nearby), Terror (weak enemies nearby flee for a moment); and from the user: Eagle eye (sight
    very far for a moment), Volley call (ranged attacks faster), Spurs (horses faster).
  - On training, the player picks one of three offered.
  - They gain levels by fighting; at a new level, the player sends them to learn (takes time), then
    they come back better.
  - Looks: a lab kit of parts to mix.
- **Quarry:** its stone stays at the Quarry until carts or workers take it to town. Miners can also
  carry like workers: they mine for a while, then take stone in.
- **Carts:** made at the Builder's Yard after a Carts topic.
- **Food:** farms on fertile land, hunters in forests, fishing on water, a mill (farms give more),
  herds and pastures. Only citizens eat.
- **Declared battles:**
  - About 10 minutes to prepare to start with (time to train or build what it needs; the field may
    be far away). To be tuned later.
  - Over when one side's losses are far greater than the other's (by share), when one side is all
    dead, or when one side surrenders.
- **Ships:** three levels: a riverboat (a few people, rivers only), a cog (many, sea and big
  rivers), a war cog with a castle at each end.

### Sixth round (answered 2026-12-28, later)

- **Hold Ground, hit (built):** it fights back, then walks back to its spot (as Defensive), and the
  alerts show the fight. Hold Ground is only the first stance; others come fast.
- **Safe House gold (built):** each one after the first adds 30 gold (2nd 30, 3rd 60…), weighed
  against topics (40–100 gold) and the hall's level V (200 gold).
- **The lab:** good as it is; checks on built things go there when they can be shown.
- **Special-order keys:** Ctrl + numbers already makes groups; to be thought through as a whole
  (no keys chosen yet).
- **Flank march:** tired = slower for 10 s.
- **Shields:** plain spearmen and clubmen stay (a little more attack or a little less health);
  shield-carrying versions are another choice: dearer and a little slower to train.
- **Banner bearer:** one per War Tent level; soldiers round them hit 10 % harder.
  **Bagpiper:** everyone round moves 10 % faster.
- **Heroes:** 3 levels, each lets them learn one more ability (a pick of three); they learn at the
  War Tent.
- **Quarry:** miners keep mining until the rock is used up, then start carrying the stone to town;
  workers can be sent to carry what is already there at any time. The yard holds all the rock gives
  (5,000), no separate limit.
- **Carts:** a Carts topic at the Builder's Yard, level II.
- **Food:** farms on fertile land first. Only the people of the houses round the hall eat (not
  workers or soldiers).
- **Declared battles:** 10 minutes; where battles can be held (open space needed, by which town)
  still to think about.
- **Ships:** the riverboat first.
- **Tutorial and help (built):** First steps go on as **Next** (what to do now, from the town's
  state); a welcome card and a suggested town spot when founding; **Help** (F1) with What next, a
  Guide that fills in as the town grows, Questions answered from your town, your Notes, Controls.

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
