# To-do list

**The one list of what to do next.** Read it at the start of every session; add every new request
here before starting it; tick `[x]` when it merges into master (then move it to [DONE.md](DONE.md)
at the next tidy-up); `[~]` + a note when partly done. Detail plans live beside this file and are
linked from their item.

Order: **Now** (being worked on) → **Next** (in this order) → **Waiting on the user** (picks and
questions; don't guess these) → **Backlog**.

**Focus (2026-12-25): gameplay is back** next to user experience and visuals (the user's notes of
2026-12-25 ask for unit balance, AI, economy and progression). The parked items moved into this
list ([GAMEPLAY_PARKED.md](GAMEPLAY_PARKED.md) keeps the history). Style rules:
[ART_STYLE.md](../ART_STYLE.md); UI rules: [UI_UX.md](../UI_UX.md).

## Now: playtest and balance pass (2027-01-02, until the weekly reset 04:00), plan in [PLAYTEST-2027-01-02.md](PLAYTEST-2027-01-02.md)

- [x] Headless full-game runs with a timeline; economy, timing, idle people (bot fixes: miners to
      gold, spearmen, military topics studied)
- [x] Research buffs: value measured (payback trial); proposal to split the military topics
- [x] AI behaviour: rival town stalled (fixed: unreachable trees, abandoned sites); never attacks
      (question)
- [x] Defense configurations: round 3 (480 battles), into the doctrine
- [x] Looks and UI from screenshots; first-time tips fixed
- [x] Questions page: 12 balance questions (section "Balance from the playtest")
- [ ] User: answer the balance questions; then balance changes (housing, gold, late wood, tiers,
      raids, rival aggression, study slots, auto move-on, topic texts)

## Now: audit of all models and animations (2027-01-01), report in [AUDIT-2027-01-01.md](AUDIT-2027-01-01.md)

- [x] Strips of every unit action from four sides; lab shots of every picked building and figure;
      the running game
- [x] Fixed: climbing puts the tool on the belt
- [ ] User: decide on the pennants (Builder's Yard, Safe House, watchtower I); review the big
      stone and quarry picks

## Now: the user's lab notes of 2027-01-01 (fifth round)

- [x] Quarry: options 1 and 3 combined (Crane, Slide and Lodge); more detail (lodge, tools,
      barrel, grindstone, hearth, ropes, wedges, timber, a block being squared); closer to the
      stone (6.5 m, footprint trimmed, still placeable); the yard on a level drystone platform
      so no part is under uneven ground
- [x] Big stone: more options (Split Stone, Sandstone Slab, Granite Tor), each shown at its
      stages with the quarry built into it
- [x] Topic Icons: drawn options where the library had none (stacked crates and cubes, timber
      ends, defended longhouses, upgrade arrow, chevrons, house with a star, scaffolding, house in
      scaffolding, square and dividers, wattle and rail fences, wall-walk, ditch, ditch and spade,
      staked ditch from the side, war map); Trenches I / Staked Trenches II

## Now: the user's quarry explanation and lab notes of 2027-01-01 (fourth round)

- [x] The big stone: one huge boulder set into the mountain at its base (Big Stone in the
      Mountain), buried at the foot, the slope over its back, rubble round it; cut back in steps
      as mined
- [x] The Quarry built into it, three options (Scaffold and Jib Crane, Staging and Treadwheel,
      Staging and Block Slide): timber staging and ladders on the face that follow it back, the
      lifting gear animated, people by the number of miners, stacks by the stone kept, building
      stages; lab `?site=N` looks at one close
- [x] Topic Icons: the 5 new picks in the game
- [x] Topic Icons, still to do: more options (drawn ones where the library has none): stacked
      cubes for Store Cellars and Timber Lofts, a defended longhouse (I, II), upgrade arrows for
      Carpentry/Masonry/Stonecraft, scaffolding and building, fences, wall-walks, trenches, staked
      trenches (stakes in a ditch, seen from the side), a war map for Stances

## Now: the user's lab notes of 2027-01-01 (third round)

- [x] Topic Icons: the 22 picked pictures are in the game; more choices for the 20 flagged topics
      (stacked crates for stores, level badges and stars for the building-level topics, spikes
      from the side, gates, ladders and cranes…); Longhouse I / Great Longhouse II share one
      picture
- [x] Mountain Rock: "done into the mountain", no pile: new Mountain Face cut into the
      mountain's own stone (the mountain leaves the cut open, terraces as worked)
- [ ] Quarry: take the Mountain Face's lessons back to the Quarry later (user: "later we will go
      back to it")

## Now: the user's lab notes and answers of 2027-01-01 (second round)

Lab:

- [x] Archer: still something behind the back: frame by frame; the arrow line slanted back so the
      draw hand ended behind the neck: fully side-on, the bow arm a little forward
- [x] Topic Icons: medallion with the ring chosen; several picture choices per topic to pick from
      (4–6 each, the topic's effect beside them); Builder's Yard gets choices too
- [x] Mountain Rock: rules for where one stands (in a mountain, tall enough, slope, a flat yard in
      front, facing in: QUARRY.rockSite, used by map generation, tested); shown round a real
      mountain on several sides with its measurements
- [x] Quarry: the yard 8 m out (placeable), a trodden way up to the face; more angles and
      examples on the mountain (same scene)

Answers (build in this order):

- [x] Population in the top bar: one total, a people icon and the word People; hover lists each
      kind; the People tab shows them too (popShow)
- [ ] Research rules (studyOnePlace, whoStudies, topicLearners, scholarFrom, studyQueue):
  - one topic at a time per kind of building in the whole town; no training at a building while
    it studies; no study or training while a building is being upgraded
  - workers and miners study; a Scholar studies a little faster and gets faster with research;
    more small study bonuses across the tree so Scholars are worth it
  - by field: mining needs miners, woodcraft and the guild need workers, building needs builders;
    a Scholar can study any; show who a topic needs (icon on the topic and in the panel)
  - the Scholar is trained at the Scriptorium from a worker for a little gold; a limit on Scholars
    that grows with upgrades; no study queue: each topic started by hand
- [ ] Auto-pause settings (autoPause): a setting per big moment, like "attacked out of view";
      politics and talks always pause (when diplomacy comes)
- [ ] New units into the game (shieldArt, volleyAim, bannerDies, piperWho, shieldsGame,
      specialOrdersUi, plainNumbers): random shield per soldier; archers' area volley on a
      clicked spot (higher, less accurate, longer); a fallen banner is lost until a new bearer is
      trained; the piper trained at the War Tent, one per level, on its own research; Shields
      researched once, then plain or shield at each training; special orders as a row of buttons
      in the selection panel; plain soldiers 10% faster, 15% less health, 20% cheaper

## Now: the user's lab notes of 2027-01-01

- [x] Topic icon picks: show each topic's effect, building and level beside its icons
- [x] Topic icons per the notes: horseshoe, target, sword and shield, pickaxe only, a new Workers'
      Guild icon (anvil kept for metals), a building trowel, a wood axe, a boot, a sledge, a
      simpler wheel, the winding road; improvements reuse the icon with I, II, III
- [x] Base Flag: more symbols (16 heraldic charges and beasts)
- [x] Hawk: feet on the glove, facing in across the forearm
- [x] Archer: the draw hand no longer passes behind the back or through the body
- [x] Quarry: the stone's place first (the rock faces downhill, sunk into the slope, carries its
      own cut steps), the Quarry snaps in front of it facing it; no rock of its own in the yard;
      checked from several sides
- [x] Study Display (pick: At Work button): show what is ready: learnt, trained and waiting,
      built, idle workers: 3 options

## Now: the user's lab notes of 2026-12-31 (in this order)

- [x] Fences: Wattle picked for the player; Stake Palisade (option 4) kept for the barbarians
      (barbarian camps get it when they get fences; noted in LAB_LESSONS)
- [x] Sledges → Handcart: the wheel turns on level 3
- [x] Cart (Freight Wagon): the wheels turn
- [x] Hawk: faces to the side when held on the fist
- [x] Archer: a natural bow hold; better moves; the arrow is taken from the quiver the right way
      and points the right way (check every pose in strips)
- [x] Banner Bearer: the upper hand holds the pole at the right place; three levels, the flag
      gaining parts (from real carried banners)
- [x] Bagpiper: a real kilt (not baggy trousers), a better plaid, nothing showing through; check
      face, drones joined, hands on the chanter
- [x] Shield Carriers: each one gets a random shield when made (shape and design mixed); the
      club held the right way round (the shared club model: every club in the game)
- [x] All people: validate every lab note on people (clipping, clothes, hands, faces, moves)
      before showing; strips from several angles
- [x] Quarry (Mason's Lodge): deeper in the rock, stone lower, steps cut as it is worked; nothing
      unnatural; show it before building, being built, and its levels; animations that change
      with the number of workers (wired in the game: miners count, rock worked, building stages)
- [x] Base Flag: a lab page of every option by part (flag shape, pattern, symbol, none) for the
      user to choose which the player may use; "no symbol" allowed. Pattern is a new player
      choice on the New Game page
- [x] Topic Icons: one lab page showing every topic in every look, pick or note per topic
- [x] Study Display: the mark over the building with a progress line; plus a place that lists
      everything going on (studies, builds, training): 4 options
- [x] Picks shown inside the lab category (not a separate page); research split in two: the
      loading (how progress shows: ring, bar, fill, clock sweep, share written) and the icons
- [ ] After picks: offer only the flag shapes, patterns and symbols the user keeps; topic icons
      per topic into the research panel; the study display and work list into the game

## Now: the user's playtest and lab notes of 2026-12-30 (in this order)

Play fixes:

- [x] New Game screen: a more readable font
- [x] The base flag (standard) does not show in the game
- [x] Flag options: more designs and more settings (symbol, where it sits, its color)
- [x] A strange arrow flies at the start of a game (probably a guide arrow): remove it
- [x] Limits apply when placing: no second Town Hall (or anything at its limit) while one is
      being built; cancel the first to place it elsewhere
- [x] Selecting a site and right-clicking: workers bring wood if there is some, else chop it
- [x] Make it easier to see what a worker is doing
- [x] Train Worker: the Town Hall panel glitches when the queue fills
- [x] Build menu plus a selection panel push each other left and overlap: fix the layout
- [~] Show population (people) next to the other resources in the top bar: question popShow,
  then lab options

Research (plan, questions and lab icons first):

- [~] Who studies: only one study at a time per place; workers, miners or a special scholar
  (faster); maybe some topics need a worker and others a miner. Questions page
  (studyOnePlace, whoStudies, topicLearners, scholarFrom, studyQueue): build after answers
- [~] Show what is being studied, where, and how long is left: lab Study Display (4 options)
- [~] An icon for every topic, plus a "being studied" mark: lab Topic Icons (4 looks, all 67
  topics, five states); into the research panel and the game once picked
- [~] Scholars study inside; they can be taken out (− Learner / All out, done), the study pauses
  where it is (done); the "paused" icon comes with the Topic Icons pick

Lab notes:

- [x] Fences: show the levels clearly (levels, not options)
- [x] Sledges, Cart, Hawk: show them moving (hauling; the hawk taking off, landing, carried
      while walking); the hawk sits further out to the side of the hand
- [x] Quarry: parts still float; set it deeper into the mountain and make it longer if needed
- [x] Archer: take an arrow from the quiver before shooting; a bowstring that moves (or none);
      smooth changes between actions
- [x] Banner Bearer: only stand and walk
- [x] Bagpiper (Clan Piper): legs clip through the kilt; a little more color; the plaid goes
      over the shoulder and round the back; paint colors on the body instead of extra blocks;
      check clothes from several angles (all people)
- [x] Shield Carriers: more shield shapes (ellipse, square, tall rectangle); livelier
      actions, a better strike; nothing clips

## Now: the user's notes of 2026-12-26, seventh message (big systems: plan in [CIV_SCALE.md](CIV_SCALE.md))

- [x] Map (top-down view): the selected units' panel no longer hides part of it (the map fits above)
- [x] Weapon range apart from sight, more from high ground: already in the sim; soldiers' cards now
      show Damage, Range and Sight
- [x] Repository pushed to GitHub (`origin`, gavriel200/war_game)
- [~] Tactics: War Tent (Warcraft at the hall, 3 looks in the lab), Tactics field with Alarm Bell and
  War Horn (the bell, the horn and the call to arms locked until researched; the scripted town learns
  them at hall III). Formations done: all five researched at the tent (Line first); V cycles; a
  right-drag draws the front; the group keeps the slowest pace and faces the drawn way on arrival.
  War Tent levels I–V (bigger plot) with the War Camp look in the lab. Stances done (Aggressive,
  Defensive, Hold Ground). Flanking done (always on: side +25 %, back +50 %). Skirmish done (War Tent III, 5 m).
  Hold Ground is the player's default stance (Defensive and Aggressive researched; computer sides
  keep Defensive); O cycles it; a mark at the feet of selected idle soldiers in another stance
  (lab looks); attack an area (Z, or Attack then click; mark looks in the lab);
  War Tent levels open topics (II Column, Stances; III Loose, Skirmish; IV Square, Wedge). Next:
  Shield Wall (a sixth formation, for shield carriers: a later item), special orders as skill
  buttons with hotkeys and a cooldown (area volley, cavalry charge with stun, spearmen brace,
  raise shields, flank march, rally to the banner bearer). No morale and no Drilled Ranks for now
- [x] Lab: every kind of option (2026-12-28): 3D model, moment in 3D (scripted, captions), 2D on
      screen (over a mock game screen), sound, a recorded video, and ▶ In the game (`?try=`)
- [x] Tutorial and help (2026-12-28): First steps go on as Next (suggestions from the town's
      state), welcome card and suggested town spot when founding, Help (F1): What next, Guide
      (learned as the town grows, "New" marks), Questions answered from your town, Notes, Controls
- [x] Answers of 2026-12-28 (second): Hold Ground does nothing by itself, even when hit; the ribbon
      says only "You are under attack!"; the welcome card pauses; Help: links to buildings and
      tabs, a search box; first-time tips; a "Help for new players" setting
- [ ] Help: short how-to moments (like the lab's) in the Guide (user picked it; later)
- [~] Banner bearer (one per War Tent level, +10 % hits round them) and bagpiper (+10 % speed round
  them): new units; looks in the lab (2026-12-29), into the game once picked
- [ ] Shields: shield-carrying spearmen and clubmen as another choice (dearer, slower to train);
      plain ones walk faster, have less health and cost less (user, 2026-12-28; numbers asked)
- [ ] Special orders: no hotkeys for now, chosen from a menu for the selected units (user,
      2026-12-28; where the menu goes is asked)
- [ ] Heroes: one lord per town at the War Tent; pick one of three abilities (War horn, Standard,
      Cleave, Field dressing, Terror, Eagle eye, Volley call, Spurs); levels from fighting, then
      sent to learn; lab kit of looks
- [x] Safe House: each after the first adds 30 gold (built)
- [x] Mountain Rock (Granite Hill) in the game with the **Quarry** (2026-12-29): 2–4 on a map's
      high ground, 5,000 stone, half speed, 8 miners; a Quarry by it first (one per rock, wood 150,
      after Mining); miners leave the stone in its yard (kept, no limit) and carry it once the rock
      is used up; workers right-click the Quarry to carry (any gatherer now carries loose goods);
      `?scenario=quarry`. Four Quarry looks in the lab (Jib Crane Yard stands in until picked)
- [ ] Cart (Freight Wagon picked): into the game: carries 200 of anything, horse upgrade; settler
      cart founds towns
- [ ] Bows: Archery (archers), Longbows, later crossbows (archer look in the lab first: a tall bow
      and a quiver of white-fletched arrows; arrows never run out; fire arrows = more damage)
- [ ] Quarry: carts take its stone (with the Cart); the computer towns use quarries too
- [ ] Carts made at the Builder's Yard after a Carts topic
- [ ] Cart flow: set what to take, workers bring it to the cart, assign one or two pullers (one is
      slower)
- [ ] Roads: every unit gets the same speed bonus on them
- [x] A worker waiting for a free tree or deposit shows an hourglass over them
- [x] Safe House room worked out: the hall 6, a Safe House 6 → 8 → 10 (150 wood, 60 stone): all
      the non-fighters at every hall level once built and upgraded
- [x] "Under attack!" banner and sound for fights out of view (with the minimap mark and arrow)
- [ ] Heroes: one lord per town, trained at the War Tent, own ability, more health, upgradable;
      gone when killed; many random looks (a kit of faces, hair, armour, capes; lab first)
- [ ] Upkeep: buildings taking wood/stone/gold per minute; net income in the top bar
- [ ] Town population and happiness (Civ 5 style), happiness buildings
- [ ] Many towns: charter research, where a town may stand, land borders, conquest, per-town limits
      and soldier caps, research in parallel, a Towns list to manage them
- [ ] Gold finite; mining underground (veins, pits), smelting and smithing: to talk through
- [ ] Other ideas (seasons, trade, morale, siege engines, wonders, events): see the plan
- [x] Questions page: each section and card says where its subject stands (In the game, Being built,
      Planned, Later idea), with a filter; 49 new questions on everything in this list (user,
      2026-12-27: keep asking, about built things too)
- [x] Questions page answered (2026-12-27); decisions in [CIV_SCALE.md](CIV_SCALE.md); the 11
      follow-ups answered too
- [x] Links between the game, Design Lab, Questions and Trials (every page to every other)
- [x] New-game settings: when the first raid comes (Off, Early ~15–20 min, Normal ~39–45, Late ~60–70)
- [x] A limit on how many work one resource at once: tree 1, stone 4, gold 3, pile 2 (mountain rock 8
      when it comes); a late arrival takes the nearest free one or waits
- [x] Safe Houses: upgrades done (room 12 → 20 → 30, round-2 looks grow with them); Shelter Tower
      picked and detailed; one per hall level (a full card in the Build tab says so); the hall shelters 8
      per hall level, and who finds no room stays out
- [ ] Later: stake lines drawn like walls and spiked pits (break to pass, hurt the breakers, kill
      horses at once; the rider thrown fights on foot)
- [ ] Later: riders: some blows hit the horse; a rider whose horse dies fights on, on foot; later
      armoured horses
- [ ] Later: bridges, moats and channels, stairs and ramps on hills, siege ladders (with counters)
- [ ] Later (user, 2026-12-27): diplomacy like Civ: leaders you talk to (politics, trade, declare
      war, peace), each with a face and a manner
- [ ] Later: better-looking people close up, many kinds: lords and ladies, kings and queens, as well
      as villagers (lab options first)
- [ ] Later: leader portraits possibly in 2D (SVG art) with animations for talking and for moments:
      declaring war, sad, happy, thinking, yes, no (try both 3D and SVG in the lab and let the user pick)
- [ ] Later: ships (user, 2026-12-27): built on land and dragged to water, or at a shipyard on the
      water; rivers have a current (rowing upriver slower), also for dug rivers (questions out)
- [ ] Later: declared battles (a place and time agreed through diplomacy; any open field big
      enough, the one who proposes picks it)
- [ ] Later: seasons (look first), events (merchants, refugees, harvests, plague: all wanted)
- [ ] Later: unit replies: a demo of each kind (text, browser voice, mumble, recorded) where you
      order a unit and hear it, to choose from; funny lines at random; each unit kind its own
- [ ] Later: units answer when ordered, Warcraft-style ("On my way", "Yes, my lord", now and then a
      funny one): voice lines or text barks over the unit; see where it fits and how it sounds

## Done: the user's notes of 2026-12-26, sixth message (in this order)

- [x] Building starts only once every material is at the site
- [x] Out of sight: land greyer; enemy people not seen are hidden (also the watchmen on towers)
- [x] Camera: zooming out to the top-down view and back in follow the same path
- [x] Small town round the hall: starts much closer, houses closer from the start, streets every way
- [~] Town hall: something at the front flickers (not seen in stills; likely people at the door popping
  between full and far figures at the usual zoom: fixed with the switch by zoom; ask if it stays)
- [x] Trees: no health bars on every tree by default
- [x] Low-graphics people: switch consistently with the camera's distance (everyone together, by zoom)
- [x] Enemy buildings selected: only their information, and attack
- [x] Bells heard at the town hall: check
- [x] Map (top-down view): activity icons, the hover name and delivery popups no longer hang over it
- [x] Safe House (new building): people run there in an attack (12 each, else the hall); 1400 health;
      three looks in the lab (Stone Strongroom stands in until picked)
- [x] Birds: their angle when flying
- [x] People cap: a new game shows room for its 2 people

## Done: the user's notes of 2026-12-26, fifth message

- [x] Ctrl shows only what is on screen and seen (no edge markers, nothing in unexplored land)
- [x] First steps: steps that build something get an "Open the Build tab" button
- [x] Turn a building while placing with Q and E, smoothly, at any angle (256 steps a turn)
- [x] Several people selected: each card says what kind it is (Worker, Spearman…), the name on hover

## Done: the user's notes of 2026-12-26, fourth message (in this order)

- [x] A new game: the player chooses where the town stands (places the town hall; away from other
      towns), starting with one worker and one scout to look around first
- [x] First steps guide: the step being worked on shows why and a "Show me" button (the first one
      opens the Build tab), a step count, a flash when one is done
- [x] Messages under the top bar, never hidden by the placing banner
- [x] No "nowhere to keep wood" message: with no store, felled trees are left lying (kept a long
      while) and the worker cuts on
- [x] Nothing new to build while the hall is a site; topics of a building wait until it stands
      finished; a building's unlocks are lost while it is destroyed and back once rebuilt
- [x] Ctrl (highlights): out of view (edge markers tried, then removed at the user's next note)
- [x] Fog memory: trees, stones and other players' buildings out of sight stay as last seen (cut or
      destroyed meanwhile: still shown until you look again; new ones hidden until seen)
- [x] Turn a building while placing it (now Q / E, any angle; also when moving one)
- [x] Saves: Save game / Load game in the game menu, quick save F6, autosave every 3 minutes (kept in
      this browser, compressed; a loaded game plays on exactly as saved)

## Done: the user's notes of 2026-12-26, third message

- [x] Lab: Music and Place Sounds shown as sound boards (every track playable with time and progress,
      peace→war switch; a button per place with a level meter); place sounds are real CC0 recordings
- [x] Lab notes: crane clear of the store; small web town (no streets over roads, inside-out, streets
      opening one at a time, closer houses)

## Done: lab notes of 2026-12-26 (thirteenth batch)

- [x] Town Houses: a dev control for how fast the small town grows (Dev tab ×0.5–×16, `?townSpeed=`)
- [x] Place Sounds (Work Only picked): no metal clashes or march; a fight is heard blow by blow,
      live: each weapon's swing or throw and its landing (club, spear, sling, javelin)
- [x] Lab: Town Houses "Stages I–V" view: each hall level's finished town in turn, nothing built
      near the hall (fullest the level allows, or the hall alone)
- [x] Sound: building heard only once a site has all its materials and someone builds; work
      sounds (axe, pick, hammer, drill blows and throws) land in time with the animations
- [x] Town Houses (small web): houses closer, the town fills from the middle on every side
      (ring by ring), fuller towns (houses per hall level 6/16/34/64/120, was 6/14/26/44/70)

## Now: the user's notes of 2026-12-26, second message (in this order)

**1. Lab notes (eleventh batch)**

- [x] Storehouse, Crane Store: Tower Crane: at levels III–V the crane swings through the store house
- [x] Town Houses, Web of Streets (best roads so far): streets only start from another street, a built
      road or a building; a built road clears small houses in its path; everything half the size again
      (more places); doors always face the street; no street running alongside a built road; much
      slower improvements; houses closer, back to back where streets meet; more house variety
- [x] Ruins (Marked Ground): what fell is the real piles you can carry off to build elsewhere
- [x] Design Lab: models don't spin by default

**2. Sites and high ground**

- [x] Attackers hit unfinished buildings: a site has little or no health; what raiders take is what was
      put into it (the materials delivered)
- [x] High ground also from standing on a watchtower or a wall-walk (the damage edge, not only reach)

**3. Barbarians (rival towns set aside)**

- [x] Barbarian camps: AI that barely builds (a small base), gathers, and now and then attacks; no
      diplomacy with them; killing them and taking their camp gives a bonus and their stored goods

**4. Music**

- [x] Event music: the music changes with what happens (war, raid, victory…)
- [x] Place music: zooming in on a place (town hall, workshops, work yards, a fight) plays its own
      ambience
- [x] Every music and sound choice offered in the Design Lab (options first)

## Done today: the user's notes of 2026-12-26 (first message)

**1. Lab notes (tenth batch)**

- [x] Storehouse, Crane Store: Tower Crane: some crane lines look loose (not connected); check them
- [x] Town Houses (Tiny Hamlet picked): houses and streets smaller; a built road must replace a town
      street; more random streets going out; streets grow (get paved) instead of appearing, also when
      improved; houses only come once a street reaches them; smaller town people with small animations
      and more variety
- [x] Market (Market Square liked as a start): growth stages and improvements per level
- [x] Ruins (Marked Ground picked): more rubble like Charred Frame's, and rubble of the material the
      building was made of (wood, stone…)

**2. Quick fixes**

- [x] Remove the gathering place still shown near the base (the staked plot with stones by the level
      I hall: it read as a drop-off yard; gone)
- [x] The town hall's entrance jitters (flicker): a level I shield sat on the door, face to face with
      it, and the door's iron bands matched its edges; both fixed
- [x] A building site shows no yard person (the working figure appears once it is finished)
- [x] The Woodstore's person moves wood side to side (a new `shuttle` job: carry over, set down, walk
      back, pick up); the Woodcutters' chop wood at a chopping block at every level

**3. Combat**

- [x] Rethink counters: one foot soldier should beat one thrower (throwers have less health); write
      the reasoning down and rerun the duel matrix
- [x] High ground: besides range and sight, a small fighting edge (damage) for the one above
- [x] Range costs accuracy: the further the throw, the likelier it misses

**4. Progression and the start**

- [x] A new game starts with one worker and nothing else: the worker chops wood and brings it
      straight to the town hall site; finishing it gives a celebration (particles); then a
      storehouse, then train workers; the steps are suggested on the side as the next task
- [x] The town hall offers only the buildings that unlock research (e.g. a building where roads
      and fences are researched); upgrades of buildings are capped by the hall's level; research
      is capped by its building's level
- [x] The small town round the hall grows slowly, capped in size and number of houses by the hall's
      level and the number of buildings

**5. Menus**

- [x] Build cards show a picture of the building (rendered from its picked look; lines keep their icons)
- [x] Research tree: what can be learned at the current level sits above a line on a coloured
      background; the rest below, greyed on another background; the line moves on upgrade. Tabs
      for research not yet unlocked are hidden. A better tree overall

**6. Sound**

- [x] Casual medieval background music (three CC0 tracks by RandomMind, OpenGameArt; Settings → Music)

## Now: ninth lab batch and the night's run (2026-12-26)

User: "go over all that is left and for each one do more than 1 variant… take in the notes", then
"continue down the rest of the list… till 4 in the morning… then more quality of life, run it, do
screenshots, check the simulations yourself… search online… look at my `todos`… maybe start on other
AI players, politics and trading… keep the list up to date".

- [~] Then the groups C–I below, in order: C, D, F, H, I done (moved to [DONE.md](DONE.md)); left
  below: E (configurations, the general brain), G (carrying goods in, tuning), H (build icons)
- [~] Then: quality of life (first steps, idle reasons, victory and defeat, hover names, task icons),
  playtests (gameplay review), the engine review, and other AI players: rival towns, war, peace
  and alliances are in (see Backlog → Diplomacy); trade is next

## Now (continued): the user's notes of 2026-12-25, third message (in this order)

Detail and the reasoning for each group: [notes-2026-12-25.md](notes-2026-12-25.md).

**E. Simulations and a general AI**

- [ ] **More configurations** to try (gates, trenches, roads, wall-walk guards, measured response,
      ruins and rebuilding, tower beacons, unit mixes)
- [ ] **Turn the findings into a general AI** (one brain with settings, used by enemies, allies and
      the scripted town; see [player-brain.md](player-brain.md))

**F. Controls: patrols, alarms and who does what**

- [x] **A unit's current task** easy to see (done 2026-12-26: the panel, the hover name and an
      activity icon over up to 12 selected people)

**G. Economy and progression**

- [ ] **Someone carries the goods in** for research and training. Plan: a paid order waits until a
      worker (or the learner) brings its cost from the nearest store; changes every pacing number, so
      it lands with the next tuning pass (rerun the progression tool after) (answers the parked question
      "paying for training and research": a worker or the learner brings the cost)
- [~] **Progression check:** done as a tool: `npm run trials -- progression` writes
  [progression.md](progression.md) (every building, level, unit and topic: cost, time, and when the
  scripted town first had it). Findings to tune next: in 70 min it never builds a Scriptorium or
  General Storage, never reaches hall V, and upgrades few buildings past II (the bot's build list
  stops early, or the costs are too steep); the Throwing Range and towers come late (32-48 min)

**H. Research and build menus**

- [ ] **Better build icons** that explain the building (its trade and what it gives). Plan: icons from
      the trade sign emblems (the same language as the signs in the world), offered as HUD options

## Earlier notes (2026-12-24 and before)

- [x] **Birds (and butterflies, pollen) move with the camera:** anchor them in the world
- [x] **Selecting a building is hard:** clicking its base/footprint should select it
- [x] **Upgradable buildings:** a button on their panel that opens their research tree
- [~] **Far-away look sooner and for everything:** Far-away People from a closer zoom, for every
  unit; simple far looks for buildings and trees too (less to draw when more is on screen);
  super simple animations for the far figures. Done: people turn into far figures from 38 m
  (was 55; Medium 30, Low 24) and bob when walking, sway when working; still trees drawn as
  one instanced batch per shape. Wood End at play zoom: 4,368 → 269 draw calls. Still open:
  low-poly far trees and far buildings (1.35 M triangles, mostly grass and tree detail)
- [x] **Town life:** small ordinary houses appear over time around buildings and along paths
      (cosmetic, don't block walking), slowly growing and improving as the player's town grows.
      Done: Town Houses (new lab category: Thatched Cottages, Timber Homes, Storybook Houses; 4
      tiers each), inside the walls, along roads, instanced (4 draws a town); try `?houses=<id>`
- [x] **Lab notes (2026-12-24, second batch):** flag and World Colors closed; Town Houses round
      2 (three shapes, yards, grow outward in clusters, never outside the walls); HUD round 5
      (book type, bevelled game buttons); Woodcutters round 3 (bigger huts, natural layout,
      moving saw and grindstone); Wallwright samples follow research (Rampart Section and the new
      Defense Practice Yard); every person has a personal gait and idle stance; Militia round 3;
      capelets in pieces so arms no longer clip
- [x] **Scenarios (Wood End and others):** odd placements; the Horse Ranch outside the walls;
      randomize placement between runs but keep defense logic (behind walls, trenches to slow
      enemies, watchtowers with people in them). Done: a random seed per run (`?seed=N` replays
      one); the ranch goes inside the wall once it is laid; Wood End ends only when defended
      (wall, trenches, two towers manned, soldiers posted): seeds 1/7/42/123 all reach it in
      48–55 min
- [x] **Lab notes (2026-12-24, fifth batch), buildings first:** the Woodcutters' Hall style for every
      building: a work yard (fence growing rope → wattle → rails → palisade → stone, a ready-made
      building new each level, the trade's stations, small workers with moving tools, one moving
      machine). Timber Yard, Wallwrights' Compound, Mine Yard, Nursery Yard, Builders' Works,
      Cloister Garden, Guild Courtyard, Market Yard, Store Yard, Drill Yard, Javelin Field, Stable
      Yard, Lookout Tower. Town Houses: closer, more, along roads, scaffolding while improved, three
      growth options. Animation clips mirrored (blows in the weapon hand), attack variants, spear
      stab and jab. Militia clipping, far horse neck, 14 more HUD themes
- [x] **Lab notes (sixth batch):** bigger plots where the work needs room (training yard, range,
      ranch, woodcutters, wallwright, builders, store, scriptorium, guild, watchtower); real people
      in every yard (no cubes); 2–3 new options in each noted category; axe edge; Growing Town
- [x] **Defense simulations (user, 2026-12-24):** run many randomized base layouts attacked from
      random directions, find the best placement/defense strategy, fast replay of runs, and turn
      the findings into AI settings for enemies and allies → [plans/DEFENSE_SIMS.md](DEFENSE_SIMS.md).
      Done: trials harness, /trials.html replay, 1,344 battles, ai/doctrine.ts applied to the bot
      and raids
- [x] **Lab notes (seventh batch) + the user's general design notes (2026-12-25):** every building
      easy to tell apart (shape and props), bigger plots where cramped, props that **evolve** with
      the level (a standing dummy → a swinging quintain; new stations, never the same prop reused),
      more animated people that grow with it. Per category: workshop (mine-tunnel props, big stones,
      pick racks), storehouse (the crane → store house 10, storage grows), forester (option 5 in 3
      levels), scriptorium (few props at first, study grows), watchtower (option 6 idea, every level
      bigger, an entrance, a visible sentry, style of 5's III–V), builder yard (original with
      better buildings, people at the props, animation), ranch (7, more room), training yard and
      throwing range (more room, evolving props, benches), guild hall (benches and job post kept,
      no reused props, bolder evolution), warehouse (general store, not a market), wallwright
      (option 8's props, each level shows what it unlocks), woodcutters (no reuse between levels).
      Done: 13 new options (Training Camp, Javelin Grounds, Warden's Tower, Riding Grounds, Hiring
      Hall, General Store, Growing Study, Carpenters' Shed, Proving Ground, Woodland Sawmill, Mine
      Adit, Crane Store, Nursery Grove); bigger plots for the later buildings; yard people sit and
      ride; lab `?level=N`
- [x] **Town growth as a street network (user, 2026-12-25):** roads out of the town centre, streets
      branching off them at random, houses packed along the streets from the centre outward, people
      walking the streets; slow growth from dirt huts, capped at the hall's level; streets improve
      too (track → gravel → cobbles). Done: Street Town (Town Houses option, `?houses=street-town`):
      render/townStreets.ts plans the streets, six house stages, streets improve with the hall
- [x] **Defense sims, round 2 (user, 2026-12-25):** soldiers stand posts and walk visible patrols,
      and **all** go to defend when the town is attacked (alarm); more options and randomized
      soldier posts and roads; score = least damage to the town; find the best use of slingers on
      towers, scouts, AI priorities; the AI plays the game (gathers, builds) during the trial
- [ ] **Allied AI** (from the trials): a friendly town sends its reserve to a neighbour under attack;
      trial how much and when; rival towns using the defense doctrine
- [ ] **Town Hall yard:** the only building without a work-yard option (its levels dressing is
      shared with the hall model); ask the user whether they want one
- [ ] **Posts:** soldiers can stand on walls with the wall-walk upgrades; scouts can man lookout
      points (view points) to see far
- [ ] **Jump-in scenarios further into the game** (later ages, bigger towns, armies)

Done on 2026-12-23 (lab notes): ground rim line, World Life (wind, birds, butterflies, pollen),
people joints and split skirts, HUD round 4, base flag default. See [DONE.md](DONE.md).

- [x] **Ready-made models (2026-12-24):** CC0 packs surveyed (KayKit, Kenney, Quaternius;
      [tools/models/README.md](../../tools/models/README.md)); KayKit converter into our palette and
      shading; lab options: Ready-made Homes, Lumbermill, Barracks, Archery Range, Tower, Mine
- [ ] **More ready-made models:** Kenney castle and town kits (walls, gates, towers), KayKit
      props for yards, nature (trees, rocks) as options; people once the body question is settled
- [x] **Lab: the Strategic Map category froze the page** (four worlds built at once, 1024 px
      textures re-uploaded ten times a second): shared world, staggered painting, 3 repaints a second

- [x] **Lab notes (2026-12-24, third batch):** javelin carry and livelier animation
      (follow-through, weapon arm, head); woodcutters that grow every level (saw fixed);
      wallwright buildings that are defenses (gatehouse, palisade fort); background town houses
      and town scenes; Likeness far figures baked from the real models; HUD round 6 (edge-fixed
      layout after Total War, Civ, AoE); ready-made people via Blender on our own rig
- [ ] **Ready-made people, next:** jobs distinct at a glance (one character per job: worker,
      miner, builder, scout, each soldier kind), tune colours and hands per character, more
      packs (Quaternius Medieval Village characters, KayKit weapons and shields)
- [ ] **Far figures:** per-coat horses in the Likeness (herds show one coat far away now)

- [x] **Better animations (2026-12-24):** the Quaternius Universal Animation Library 1 and 2
      (CC0) retargeted onto our rig through Blender; new lab category Animation (Hand-keyed,
      Motion Library, Library Work with Our Walk)
- [ ] **People per job from one kit:** Quaternius Universal Base Characters + Modular Character
      Outfits – Fantasy (CC0, same skeleton as the animations) give each job its own outfit;
      they're on itch.io only (pay-what-you-want, free): **the user downloads them** (see
      Waiting), then convert with tools/models (blenderExport + importRigged)
- [ ] More clips: deaths and hits for battles, jog for hurrying, sitting and talking for town life

- [x] **Lab notes (2026-12-24, fourth batch):** Active hides final; animation jumps and grips fixed
      plus a labelled gallery; far horses; Forest Sawmill Yard and Gatewrights' Yard (ready-made
      props); town houses build in scaffolding with dirt, paths, smoke and villagers; Hide Warband
      gear tiers; rounder bodies; HUD icons (game-icons.net) and heraldic art
- [x] **Find characters and modules without the user:** `tools/models/itchFetch.sh` downloads free
      itch.io packs; Quaternius base characters, outfits and Fantasy Props MegaKit imported;
      ready-made Villager and Ranger
- [ ] More from the same kits: the female base characters and outfits, more props per building,
      soldiers from the outfit kit once armour upgrades are designed

## Next

- [x] **Victory and defeat** (gameplay review 1): when a town hall falls, you win if no rival hall
      stands and lose if none of yours does; a banner offers Keep playing or New game
- [x] **First steps for a new player** (review 2): a short goal list for the first minutes (done:
      a First steps card under the ribbon, ticked off by play, ends at hall II)
- [x] **Why each idle person is idle** (review 4): the reason on the People list (storage full,
      nothing to build, standing by, no orders); the ribbon already marks a full store
- [ ] **No endless kiting** (review 7): tried limiting the fall-back to part of the reload (60 %,
      85 %): either way throwers lost to foot soldiers again (the duel matrix), so it stays as is.
      Next idea: let a chaser that has been kited for long cut the corner (aim ahead of the thrower)

0. [ ] Engine steps from [engine-review.md](engine-review.md), in order: (combat profiled: linear,
       not the limit; trees already instanced) middle-distance people instanced
       with baked animation; the sim in a Web Worker; flow fields for armies; terrain LOD

1. [~] Jobs distinct: new rounds of the worker, miner, builder and scout (tool, hat, pack and
   apron per job, team color on a big area). Round 3 is in the lab (a pack per job: new `pack`
   outfit option), waiting for picks
2. [ ] Buildings readable at a glance (one signature silhouette per type, roof color families by
       role, trade props that grow with levels) ([plan](art-direction-2026-12-22.md))
3. [ ] World dressing: sandy paths between buildings, bushes and flowers near towns, carts and
       fences, softer trees, water foam edge
4. [ ] RTS interface: bottom command card (portrait, stats, 5x3 order grid with hotkeys),
       idle-worker and army buttons, minimap tools
5. [x] UI sounds (clicks, alerts) with a volume setting (done: synthesized clicks, a two-note alert,
       the war horn and a chime when building or research is done; Settings → Sounds)
6. [ ] The enemy village becomes a real AI player using the same brain as the scripted town
       ([player-brain.md](player-brain.md)): perception → goals → arbiter, personality numbers
       (moved from GAMEPLAY_PARKED; part of E above)
7. [ ] AI: self-building (demand-driven labor, spend before storing, research by bottleneck, site
       priority); guarding (wall tiers with threat, trenches across approach routes); scouts for
       the war council; remove hard-coded map offsets; tests (no-idle share, placement invariants,
       siege survival) (moved from GAMEPLAY_PARKED)

## Waiting on the user

- [ ] Model audit (2026-12-29, overnight): read [MODEL_AUDIT_2026-12-29.md](../reviews/MODEL_AUDIT_2026-12-29.md):
      six fixes (forester roof moss, perched hawk, cart pullers, sledge haulers in game, palisade
      lashing, quarry floating parts); three small things left for you to decide. Each changed model
      is marked **Needs your review** in the lab: Forester, Hawk, Cart, Sledges, Fences (and Quarry)
- [ ] Lab (2026-12-29, round 2): review **Archer** (Woodland Hood), **Banner Bearer** (Square
      Banner), a **Bagpiper** (new kilted round) and a **Shield Carriers** look; **Quarry** (Masons'
      Lodge) fixed. Next: Archer and Banner Bearer into the game (picked)
- [ ] Questions (2026-12-29): shield designs, the volley's aim, the fallen banner, where pipers
      train, how shield men are made
- [ ] Lab (2026-12-29): pick a **Quarry** (new: Jib Crane Yard, Masons' Lodge, Slipway Yard, Stone
      Pound; ▶ In the game opens the quarry scenario); the first lab round made by the rules of
      [LAB_LESSONS.md](../art/LAB_LESSONS.md)
- [ ] Questions page (2026-12-29): pausing in a big real-time game (4), Hold Ground now does
      nothing, Help for new players, Help links, special-order menu, plain soldier numbers, the
      lab lessons, the Quarry rules

- [ ] Lab (2026-12-28): pick a **Stance Mark**, an **Attack Area Mark**, an **Under Attack Alert**
      and a **Waiting Sign** (each has ▶ In the game except the Waiting Sign)

- [ ] Questions page: 20 new questions (check what was just built, seeing a stance, more special
      orders, heroes' abilities and looks, Quarry and cart, food, declared battles, ships)
- [ ] Town hall front flicker: still there after the people-switch fix? If so, where exactly

- [ ] Lab review (thirteenth batch): Place Sounds (fights blow by blow: try Club, Spear, Sling,
      Javelin and "A fight" on the card; not heard by Claude), Town Houses (try the Dev tab's
      growth speed)

- [ ] Lab pick: **Barbarian Camp** (new: Hide Tents, Log Stockade, Raider Longhouse); until you pick,
      camps show Hide Tents

- [ ] Lab review (eleventh batch): Storehouse (crane), Ruins (rubble = real piles), Town Houses (new
      Web of Streets: Small and Small Timber; street rules for every street town)

- [ ] Not seen or heard by Claude (please check): the music and UI sounds, the celebration when the
      founded town hall is finished. The celebration's look could become lab options if you want
      to choose it

- [ ] Lab review (tenth batch): **Storehouse** (Tower Crane's ropes and struts fixed), **Ruins**
      (Marked Ground: more rubble, of the building's own material), **Market** (new: Market Square:
      Growing, Square to Hall, Fair Ground, five stages each), **Town Houses** (new: Tiny Hamlet:
      Growing Streets, Winding Lanes, Web of Streets: streets grow and get paved, houses follow)

- [ ] Lab picks: **jobs at a glance** (round 3): Woodcutter with Log Frame (Worker), Miner with Stone
      Basket, Builder with Tool Roll, Scout with Bedroll: big team garments and a pack per job

- [ ] Lab pick: **Market** (new category for trade: Market Square, Covered Market Hall, Trading Post);
      trade (offers, carts) gets built once you pick

- [ ] Questions in [rivals-diplomacy.md](rivals-diplomacy.md): how many rival towns, allies from the
      start, can you win by alliance or trade, is the raiders' village a permanent bandit faction

- [ ] Lab pick: **Ruins** (new category: Charred Frame, Tumbled Walls, Marked Ground)

- [ ] Lab review (ninth batch): 9 categories marked "Needs your review" with new options to pick:
      Mining Workshop, Storehouse (Crane Store), Forester, Scriptorium, Watchtower, Builder's Yard,
      Training Yard, Town Houses (Spider-web Town: plaster, Timber, Stone); Ranch changed in place

- [ ] Lab review (eighth batch): 14 categories marked "Needs your review" (every building bigger with
      a trade sign and its landmark; Spider-web Town; General Store renamed General Storage). Training
      Yard: the changes are on Training Camp; pick it if you like it

- [ ] Lab picks (sixth batch): bigger-plot options in Training Yard, Throwing Range, Horse Ranch,
      Woodcutters, Wallwright, Builder's Yard, General Store, Workers' Guild, Scriptorium,
      Watchtower; new ideas for Forester, Storehouse, Mining Workshop; Town Houses Growing Town.
      Note: the picks still showing are the small ones, so in game they now sit on bigger plots

- [ ] Lab picks (2026-12-24): **Town Houses** (round 2), **HUD** round 5 (Guild Ledger, Oak &
      Parchment, Painted Keep) or round 4, **Woodcutters** round 3 (Sawyers' Lodge, Timber Yard
      Camp), **Wallwright** (Rampart Section now follows research; Defense Practice Yard),
      **Militia** round 3 (Hide Warband Refined, Painted Warband)
- [ ] Lab picks (2026-12-24, third batch): Militia (incl. ready-made Men-at-arms, Knights,
      Northmen), Woodcutters (Forest Sawmill, Woodsmen's Longhouse, growing Sawyers' Lodge),
      Wallwright (Gatehouse Yard, Palisade Fort), Town Houses (Quiet Homes, Faded Cottages, Tiny
      Hamlet), Far-away People (Likeness), HUD round 6 (Warlord's Bar, Imperial Atlas, Keep &
      Banner), People (ready-made Peasant, Ranger); plus the earlier ready-made buildings
- [ ] Question: **ready-made people.** Which way for all people: our own figures improved, or
      ready-made characters on our rig (Men-at-arms look best; KayKit/Quaternius chibi ones need
      their heads shrunk)? If ready-made, which pack's look?
- [ ] Question: may the camera keys be remapped so selected units get command-card hotkeys?
- [ ] Lab picks still open: People Style (True to Life picked; the user wants better bodies:
      see the question above)

- [ ] Lab pick: **Animation** (Hand-keyed, Motion Library, Library Work with Our Walk)
- [ ] Lab picks (2026-12-24, fifth batch): the new yard options in 13 building categories (Timber
      Yard, Wallwrights' Compound, Mine Yard, Nursery Yard, Builders' Works, Cloister Garden, Guild
      Courtyard, Market Yard, Store Yard, Drill Yard, Javelin Field, Stable Yard, Lookout Tower);
      Town Houses growth (Streets, Close-packed Town, Village Clusters); HUD round 7 (14 themes)

## Backlog

- [x] **Day and night cycles** (from the user's `todos`): done, render only, a 16-minute day; off by
      default: Settings → Day and night (or `?daynight=1`). Your call whether it should be on
- [ ] More soldiers and siege: trebuchet, battering ram (breaks walls and gates), siege tower,
      catapult, bow and arrow, crossbow (user's `todos`)
- [ ] More from mining: a smithy that makes and uses metals; armour; metal-strengthened walls;
      weapons (user's `todos`)
- [ ] A building where soldiers' commands are learned: scout, patrol, group army, the horn that
      calls fighters (user's `todos`)
- [ ] Sawpits as "buildings cost 10 % less wood" (needs a cost effect)
- [ ] Jump-in scenarios on the Highlands map; make it the default map once the user has tried it
- [~] (Set aside by the user, 2026-12-26: rival towns wait; barbarians first.) Diplomacy, trade and limited resources between players: planned in
  [rivals-diplomacy.md](rivals-diplomacy.md). Step 1 started: rival towns played by the brain
  (`sim/rivals.ts`, `?rivals=N` or Dev tab → Rival towns, Highlands); at war with everyone.
  Next: fog per AI player, personalities, then relations

- [ ] Level looks for the Forester's Lodge and Mining Workshop (options first)
- [ ] Construction site and sapling looks as lab options
- [ ] Scale and engine: flow fields for big armies, instanced skinned units with animation LOD,
      terrain LOD, the sim in a Web Worker once AI players multiply
