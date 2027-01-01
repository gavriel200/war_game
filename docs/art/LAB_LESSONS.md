# Lab lessons: what the user's notes teach

Every note the user wrote in the Design Lab (192 notes, 2026-11-15 to 2026-12-28, kept in each
category's `history` in `design/choices.json`) boiled down to rules. **Check every new option
against this page before it reaches the lab, and every game design against its last section.**
When a new note teaches something not here, add it (with the category it came from).

The notes repeat themselves: the same requests came back on building after building ("make it
bigger", "find the element", "you are reusing props", "it clips"). Getting these right the first
time is the point of this page.

## Buildings

1. **Find "the element".** Each building has one signature piece that says what it is from far
   off, and no other building uses it: the map table with captains round it (War Tent), a
   horseshoe sign (Ranch), the base targets (Throwing Range, Training Yard), the job board
   (Workers' Guild), a symbol over the hall's door, the store's sign showing what it keeps.
   _(guildHall, ranch, throwingRange, trainingYard, warTent, townHallLevels, storehouseLevels)_
   - Don't borrow another building's element: wood is the Woodcutters' Hall's, so the Builder's
     Yard needs its own (bricks, one main prop). _(builderYard)_
   - A workshop is a **yard**: a closed working area with stations, tools, half-made pieces and
     building blocks, not a house with things leaned on it. _(wallwright, woodcutters, builderYard)_
2. **Make it bigger; never cramped.** The single most repeated note. Leave room between props,
   people and horses; let the plot grow with each level. If it looks full, it is too small.
   _(trainingYard, throwingRange, ranch, warTent, forester, scriptorium, guildHall, woodcutters…)_
3. **Real growth across levels.**
   - The structure changes: wood → wood and stone → stone, roofs and fronts change, the building
     gets taller and wider. Look at how real buildings changed over the centuries.
     _(scriptorium, townHallLevels, storehouseLevels, builderYard)_
   - Props grow with the level: few at the start, more and better ones as it rises (a study starts
     with a few books). What a level unlocks shows up around it. _(scriptorium, wallwright)_
   - **Never reuse the same props** with a new house round them, and don't reuse props from other
     buildings. Levels may change drastically; not all must look alike. _(guildHall, trainingYard,
     woodcutters, wallwright)_
   - Small inner buildings (the store's shed, the hall's houses) grow and improve too.
     _(storehouseLevels)_
   - Three good levels beat five weak ones. _(forester)_
   - The ground under a building upgrades with it: packed earth → planks → stone, and every level
     must visibly differ. _(foundations)_
4. **Nothing that doesn't belong.** No random people standing about, no stray horse, no "cube
   man", no one holding wood for no reason, no hay crane where it means nothing, no firewood
   piles at the hall (goods are kept only in stores). _(javelinGrounds, throwingRange, ranch,
   townHallLevels)_
5. **No flags, numbers or labels.** Player colour comes from the building itself (cloth, paint,
   roof trim), not a flag on a pole. No level numbers on the model. No chimneys or flags when the
   building doesn't need them. A general store has no label: it keeps everything.
   _(townHall, forester, storehouse, townHallLevels, storehouseLevels, safeHouse, warehouse)_
6. **Nothing clips.** Cranes through roofs, flags through poles, horses and people through each
   other, armour through bodies. Check every level and every frame of every animation; make
   things taller or move them if needed. _(storehouse, baseFlag, ranch, militia)_
7. **Alive.** Real working people (never cubes) doing the building's work: chopping, sawing,
   training the right unit kind and level, scribes writing. Chimney smoke that drifts, saws that
   spin the right way, cranes that move goods, horses being trained. _(builderYard, woodcutters,
   trainingYard, ranch, scriptorium, warehouse)_
8. **More detail and texture.** Wood grain, stone courses, roof shingles, varied angles. Never
   flat, never pixelated; more polygons where the shape needs them. Place props naturally, not in
   a row one after another. _(workshop, storehouse, watchtower, wallwright, woodcutters)_
9. **It must work.** Ways in and up (doors, ladders, stairs), a place for the people inside, room
   for the number it holds (a watchtower's 1 → 2 → 3), walls walkable from level 3 with gaps to
   shoot from, gates that grow with their walls, a signal fire on the side of a tower, not on top.
   _(watchtower, walls, gate)_
10. **Built into its place:** a building that works something (a rock, a forest, a river) runs into
    it: benches cut into the rock, staging against its face, not a yard set down beside it.
    _(quarry)_
11. **People only when there is work:** a yard's working people show only while its real workers
    are at it (miners on the rock); idle, it is quiet. _(quarry)_
12. **Ruins and rubble are made of what stood there** (wood → planks, stone → blocks), and what
    falls can be picked up and used elsewhere. _(ruins)_

## People, horses and animals

1. **Each job readable at a glance:** a distinct silhouette, tools and clothes per job.
   _(peopleStyle)_
2. **Bodies hold together:** connected joints, believable head and body shapes, no clothes or
   armour through the body. Leave room for later armour, better weapons and upgrades.
   _(peopleStyle, militia)_
3. **Weapons held and used right:** the axe's sharp side forward and in the right hand, chopping
   from the side; a spear in two hands; a thrower's javelin stays a javelin when walking; thrown
   things visibly fly. _(worker, motion, militia)_
4. **Moves that live:** not stiff, not jumpy; two or three attack variants per fighter; every
   unit's every animation shown in the lab, each explained. Loops must not jump. _(motion,
   militia, waitIcon)_
5. **Hands on what they hold:** hands grip the pole, the chanter, the string, the shield's grip
   (placed by reach, not guessed); what is held hangs steady from the body, never swings through
   it; no fidgeting gestures (the piper "doing 67 with their hands"). _(bagpiper, shieldMen,
   bannerBearer)_
6. **Show every action:** walking, at ease and each of its moves (an archer's high volley too),
   side by side and labelled, not one pose; but **only the actions the unit needs** (the banner
   bearer: stand and walk). Each move **flows into the next with no jump**, and the whole motion
   is shown (an archer takes the arrow from the quiver, nocks it, the string comes back with the
   hand). _(archer, bannerBearer)_
7. **Dress the part:** a piper wears a kilt; one look tells the job. Clothes **move with the
   body** (legs never through a kilt), go **round the body** (a plaid over the shoulder and round
   the back), carry a **little** team colour, and patterns are **painted onto the cloth**, not
   built from extra blocks. Check clothes from the front, side, back and three-quarters, still
   and moving. _(bagpiper)_
8. **Far figures match the close ones** in colours, armour and horses, just with fewer
   polygons. _(farFigures)_
9. **Horses:** rounded, not square; several coats; riders seated with legs; a good neck; not too
   big. _(horse, farFigures)_
10. **Animals and birds** get proper models (the hawk "looks like shit now"); each a different
    colour; resting on the arm when not flying, **out to the side of the fist**, feathers clear of
    the person; shown being carried, let go and coming back, not only flying. _(hawk, scout)_
11. **Shields:** several outlines (round, oval, long ellipse, heater, square, tall board), not only
    the paint; held upright whatever the body does; the weapon always passes over or beside the
    rim; lively guard and strikes with the body behind the blow. _(shieldMen)_ **Mix them per
    soldier** when asked: each one gets his own shape and design when made. _(shieldMen)_
12. **Validate every person before showing it** (user, 2026-12-31: "do more tests before showing
    ready results… more validations, more checks"): frame strips from the front, back, both sides
    and above, and close-ups of the upper body; check the face, hands on what they hold, pipes and
    tubes joined, clothes in one piece, nothing bare or clipping, every action. _(bagpiper, all)_
13. **Clothes move as one cloth:** a kilt or skirt is one wrapped piece that swings with the
    leading and trailing leg, never split per leg ("looks like baggy pants"); dark under it, so no
    gap shows skin; real kilt hose and shoes. Sashes are one smooth band fitted to the body.
    _(bagpiper)_
14. **Hold things the way people do:** a bow upright by the grip with the forearm forward (no bent
    wrist); at full draw, side-on, the bow arm along the arrow, the string to the jaw, the elbow
    back; an arrow comes out of the quiver head down and is turned point-forward on the way to the
    bow. A pole is held before the body's side, elbows down, not before the face. A club's heavy
    end is away from the fist. A hawk sits upright on the fist, facing out to the side. _(archer,
    bannerBearer, shieldMen, hawk)_
15. **Carried things improve with levels** when the user asks (a banner: plain → fringed with
    tassels and a belt cup → a great banner with a streamer), from real examples. _(bannerBearer)_

## Land, water and nature

1. **Never pixelated or stretched.** No texture stretching on slopes or at terrain steps.
   _(mountains, water, trenches)_
2. **Nothing changes with the camera:** textures and colours stay put when the view turns.
   _(mountains, roads)_
3. **Shadows come from the light;** colours checked against real examples. _(mountains)_
4. **No fog or haze in previews** that the game doesn't have; no seams or lines round shapes.
   _(ground, water)_
5. **Small life:** bushes, grass and fields moving in the wind, particles where they belong (dust
   when building, leaves when a tree falls). _(ground, worldColors, fallenTrees, cottages)_
6. **Roads:** a clear outline, gentle bends rather than ruler lines, planks running along the
   road's way. _(roads)_
7. **Rocks and mountains:** varied sizes and angles, enough polygons, nothing thin and standing
   oddly; cliffs like the rock shelf; clean blocky terrain that shows where one can walk;
   resources visibly run down and leave nothing to take when gone. _(rocks, stone, mountains,
   mountainRock)_
8. **Big resources belong to the land:** a Mountain Rock stands at a mountain's foot, backing onto
   its slope, and the lab shows it there on real terrain, clean and beautiful. _(quarry)_

## The interface (2D)

1. **Not a web page.** No AI/web look: study real games' screenshots (Total War, Civilization,
   indie RTS) and use their kind of framing, art, shading and icons. _(hudTheme)_
2. **Nothing out of bounds;** more art round and in the frames; better icons. _(hudTheme)_
3. **Short words.** Say the one thing ("You are under attack!"); no extra instructions on a
   banner. _(alertBanner)_
4. **Snappy feedback:** a click mark appears at once and fast. _(attackMarker)_
5. **Show it in a group too,** not only one unit: marks must stay clean on many soldiers.
   _(stanceMark)_
6. **Many items, one choice each:** when a look applies to many things (an icon per research
   topic, a flag's shapes, patterns and symbols), give a picks page where the user chooses item by
   item, with a note per item, instead of four look-alike cards. _(topicIcon, baseFlag)_
7. **Show what's going on where it happens, and all of it in one place:** a mark with a progress
   line over the building, plus a list of every study, build and training for when it's out of
   view. _(studyDisplay)_

## Sounds

1. Each place sounds of what happens there (chopping, a busy street, voices). _(placeSounds)_
2. Only what exists: no metal swords yet, so swings and throws of the weapons in the game, played
   live as they happen. _(placeSounds)_

## How to offer options

1. **Many options.** "Generate a lot more options for me to choose from"; when the user likes two,
   **combine** them next round. _(hudTheme, cart, watchtower, storehouse)_
2. **Configurable where the player owns it:** heraldry (flags, shield designs) comes from simple
   patterns, varied at random and nice and clean, and may be set by the player. _(shieldMen)_
3. **Show it in place:** around other buildings, along roads, over time, in a group, depleting;
   several scenarios. Give a dev control for speed where growth is slow. _(cottages,
   mountainRock, stanceMark)_ **Show things that move, moving** (sledges and carts hauled along,
   the hawk let go and back). _(sledge, cart, hawk)_ **Say whether a row is levels or options**,
   and name each level. _(fences)_
4. **Look things up:** references online, real-life examples, other games; ask a second opinion
   when stuck. _(hudTheme, townHallLevels, mountains, peopleStyle)_
5. **Look at it before showing it:** screenshot every level and animation (frame strips) and fix
   clipping, cramping and reused props first.
6. **Keep later systems in mind** without wasting the look on them now (mining and smithing will
   come; units will get armour). _(workshop, militia)_

## Game design learned from the lab

- A store is told what it keeps when built, and shows it. _(storehouse)_
- Watchtowers hold 1 → 2 → 3 people by level; walls hold walkers from level 3. _(watchtower,
  walls)_
- Trench spikes are an upgrade; units must path sensibly in and out of trenches. _(trenches)_
- Sledges evolve by research, the last one on wheels; horses pull different sledges. _(sledge,
  horse)_
- Scouts carry no weapon; a hawk upgrade widens their sight while they stand still. _(scout)_
- Town houses (background, not real buildings): grow like a spider web from real roads and
  buildings, packed close, doors to the street, back to back; real roads overwrite them with dust.
  _(cottages)_
- A resource that is used up leaves nothing to take. _(mountainRock)_
- The flag and colour are chosen at the start of a game. _(baseFlag)_
- Buildings on slopes sit in the ground like terraces (earth banks, benches running into the
  rock), never floating. _(quarry)_
- A quarry is cut into the mountain's own rock: untouched at first, one more low step as it is
  worked, rough rock framing every cut; it shows its building stages (staked site, footing,
  frame, roof) and one more person at work per miner. _(quarry)_
- **Where the stone is decides where the quarry is:** the Mountain Rock faces downhill out of the
  mountain, set on the ground at its front so its back sinks into the slope; a Quarry always
  stands in front of its cut face, facing it (placing snaps there). Only one thing draws each
  part: the rock its stone and cut steps, the yard its yard. Check every side for floating parts.
  _(quarry, mountainRock)_
- A Mountain Rock stands only where the rules allow (in a mountain, a real one, the slope between
  flat and cliff, a flat yard in front, facing into the map); show such things on the real terrain,
  several sides, with their numbers. _(mountainRock, quarry)_
- **A building on uneven ground stands on a level platform** (retaining walls down into the ground,
  a ramp down), never with part of it under the ground. _(quarry)_
- **Built into what it works:** the Quarry stands right against its big stone, its staging and
  ladders on the stone's face, the crane bridging stone and yard, so it all reads as one place.
  _(quarry, mountainRock)_
- When the library has no fitting picture, draw one for the game. _(topicIcon)_
- **Cut into the land, don't pile on it:** a resource that is part of the mountain is drawn as the
  mountain's own stone (the mountain leaves that patch open for it), worked into terraces in the
  same surface, never a model set on top. _(mountainRock)_
- A topic that raises building levels reads as a level (badge, star), not as one material. _(topicIcon)_
- When a picture is chosen per item, offer several pictures for each to choose from, not one
  per item with notes to write. _(topicIcon)_
- Check a motion frame by frame from above and behind, not only the key poses: where a line
  (the arrow) runs decides where the hands go. _(archer)_
- Research icons say what they are (a boot, a sledge, a target), not a war look for a work topic;
  topics that improve the same thing reuse its icon with its level (I, II, III). The picks show
  each topic's effect and building beside its icons. _(topicIcon)_
- Players are told what is done and waiting: learnt, trained and waiting for orders, built, idle
  workers. _(studyDisplay)_
- Wheels turn with the distance moved. _(cart, sledge)_
- A player's banner is built from choices: shape, pattern, symbol (or none), symbol colour, place
  and size. _(baseFlag)_
- Barbarians get the Stake Palisade fence; the player's is Wattle. _(fences)_
