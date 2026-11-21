# M2: The Wood Age (plan)

Checklist: [M2-wood-age-TODO.md](M2-wood-age-TODO.md). This file is the
design and the numbers; the checklist says what's done.

## The goal

The first era should take **about an hour, a bit more**: long enough to
grow from 3 workers to a whole wooden town with a palisade ring, towers,
first militia and horses, short enough that something new arrives every
2–4 minutes. Stone exists but stays scarce until the end of the era.

## The game flow (what the player does)

| Time  | Beat                                                                                                                  |
| ----- | --------------------------------------------------------------------------------------------------------------------- |
| 0–5   | 3 workers chop; train workers 4–6 (wood only). Send a learner into the hall: first topic (Sharp Axes / Sledges).      |
| 5–10  | Woodcutter's Lodge (woodcraft research). Sledges: workers fitted at the hall carry more. Second store at a new grove. |
| 10–16 | Builder's Yard (building research: joinery = level II looks). Stores and houses up to II. Fences.                     |
| 16–20 | **Hall II** (wood). Training Yard: militia with clubs and wooden spears. Watch post.                                  |
| 20–28 | Throwing Range (slings, javelins). Herds found: Horse Ranch, a wrangler catches the first horses. Quarrying research. |
| 28–36 | Mining workshop, first stone trickle. Palisade (fence level II), first arc round the core, a gate. Horses breed.      |
| 36–44 | **Hall III** (wood, a little stone). Carpentry: level III buildings. Pack horses for workers. Mounted spears.         |
| 44–55 | Close the palisade ring, towers at the corners, wall-walk palisade (III). 22–28 people. Masonry research (long).      |
| 55–70 | Stone stockpile for **Hall IV** (wood on stone footing): the Wood Age ends.                                           |

Big beats (hall level, ranch, ring closed) every 12–15 minutes; smaller
unlocks in between. A long timer is never the only thing to do.

## Systems

### Levels: five steps, wood first

Every building has levels I–V. I–III are timber (rough → better →
refined), IV puts it on a stone footing, V is stone. Level costs move from
wood to stone: hall I→II wood only; II→III wood and a little stone;
III→IV wood and stone; IV→V mostly stone. Each level _changes play_
(capacity, slots, unlocks), not only looks.

- **Upgrades need people:** ordering an upgrade makes the building a site
  again (for the upgrade only: it keeps working). Builders carry the
  materials and do the work, exactly like construction. Nothing is paid
  up front; cancel returns what was delivered.
- **Build straight at a level:** once a level is researched for that kind
  of building, the build menu offers it; the site costs and takes the sum
  of the levels up to it.

### Research: halls of learning, staffed by hand

The one tree in the middle becomes **research per field, at its own
building**, and nothing studies by itself:

| Building           | Field                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------- |
| Town hall          | civic: homes, storage, the other halls, hall levels                                   |
| Woodcutter's Lodge | woodcraft: axes, saws, sledges, forestry, carrying                                    |
| Builder's Yard     | building: builders, joinery/carpentry/masonry (levels), fences → walls, towers, gates |
| Mining Workshop    | mining: quarrying, picks, baskets                                                     |
| Training Yard      | melee: clubs, spears, shields, drill                                                  |
| Throwing Range     | ranged: slings, javelins, short bows, range and aim                                   |
| Horse Ranch        | horses: wrangling, breeding, pack horses, riding                                      |
| Scriptorium        | learning: faster learners, more topics at once                                        |

- A topic moves only while **learners are inside**; the player sends them
  (right-click the building with workers selected, or the panel's
  "+ Learner"). More learners on a topic work faster with diminishing
  returns: 1 → 1.0×, 2 → 1.7×, 3 → 2.2×, 4 → 2.5× (a table, not `pow`).
- **Learners get better:** every unit keeps its study time; experience
  makes it study up to 50% faster. Scholars (trained at the Scriptorium)
  study twice as fast as workers.
- A building's level opens its later topics (and the hall level, as now).
- **Dev:** "Unlock all research" toggles every topic and level available.

### Carrying: less by hand, sledge, horse

Per the timing model below, gathering by hand is now too fast for an
hour-long era. Workers carry **8** (was 10) and picking up wood takes
longer; a **sledge** (research at the Woodcutter's Lodge, then each worker
is fitted at the hall: 30 wood, 15 s) carries **14**; a **pack horse**
(fitted at the ranch: 1 horse + 40 wood, 20 s) carries **24** and walks
loaded at full speed. Miners get both too. The worker walks in, comes out
improved, and goes back to the job it had.

### Defenses

- **Fence levels** (a line, upgraded along its length like roads): stake
  fence (I) → palisade (II) → palisade with a wall-walk (III) → palisade on
  a stone footing (IV) → stone wall (V).
- **Watchtower** (a building, levels I–V): sight, and later archers on it.
- **Gate**: a short piece of wall your own people walk through.

### Soldiers

- **Training Yard** trains militia: **Clubman** and **Spearman** (wooden
  weapons).
- They can be sent on to train further, like a worker becomes a miner:
  at the **Barracks** (melee drill) or the **Throwing Range** (become a
  **Slinger** or **Javelineer**; short bows later).
- Combat: health, damage, attack time, sight; idle soldiers fight what
  comes near; ranged units keep their distance.
- **Ranged:** each has a max range; aim falls with distance (95% hit up
  to 40% of range, down to 35% at max). Shooting downhill reaches further:
  +5% range per metre of drop, up to +30%. **Hold Ctrl** to see every
  ranged unit's reach on the ground (the ring stretches downhill).
- Enemies arrive later (AI players, M3); a dev "spawn raiders" and
  training dummies let it be tested now.

### Horses

- **Wild herds** (5–8 horses) roam their pasture on the map and come back
  slowly (1 per 4 min up to the herd size).
- **Horse Ranch**: a **wrangler** (a worker sent there) goes out, catches
  a horse (about 30 s) and leads it home. Horses kept: I 6, II 10, III 16.
- **Breeding**: two or more horses make a foal every 120 s while there's
  room; a foal is usable after 90 s.
- Horses are spent as a resource: pack horses for workers and miners,
  **Riders** and **Mounted Spearmen** (a soldier fitted at the ranch).

## Timing model (to be confirmed by simulation)

Starting numbers (from the consult on AoE2/Stronghold/Settlers/Banished/
Manor Lords pacing, adjusted to our sim):

- Gathering by hand: felling ~25 s per 40-wood tree, pick-up 1.0 s per
  unit → about **15 wood/min per woodcutter** at a 25–35 m walk; ~21 with
  a sledge, ~28 with a pack horse; axe techs +15/+15/+10%.
- Wood Age budget: ~14,000 wood over ~65 min (hall 1,200; ~14 houses
  1,900; ~9 other buildings with upgrades 4,000; research 2,500; 25
  workers 750; 25 militia 1,000; palisade ring 1,100; gates/towers 600;
  gear 600). → an average of ~11 woodcutters, ramping 3 → 18; ~25–30
  people by minute 50. That's 350 trees: forests must regrow and the map
  must be bigger than today's 48 m (walled town ring ~30 m across).
- Hall upgrades: I→II 150 s, II→III 240 s, III→IV 360 s, IV→V 480 s (one
  builder; more go faster). Building upgrades: I→II 60–90 s, II→III
  120–150 s, III→IV 240 s, IV→V 360 s.
- Research: tier 1 45–60 s, tier 2 90–120 s, tier 3 150–200 s (one
  learner).
- Militia 18–25 s, mounted 30–35 s.

The scripted opening bot is extended to play the whole Wood Age; the
pacing test holds its key moments to windows like the table above.

## Pitfalls we design against

1. Dead waiting: always a parallel goal next to a long timer.
2. Micro tax: send-by-hand learners and upgrade builders need good UI:
   "+ Learner"/"+ Builder" buttons, a workforce panel, auto-return to the
   previous job.
3. Walk-dominated gathering: cheap stores near groves, early sledges.
4. Wall tedium: walls are drawn as lines and upgraded along their length.
5. Flat progress: every level reads differently and changes play.

## Order of work (each its own branch, merged when green)

1. Manual learners, upgrades built by builders, build at a level, dev unlock.
2. Five levels and the research halls; wood-first costs; mining later.
3. Build menu and workforce panel.
4. Carrying: lower hand carry, sledges.
5. A bigger starter map; the bot plays the Wood Age; pacing windows.
6. Lab options (watchtower, fence levels, gate, training yard, barracks,
   range, ranch, horses, soldiers, sledge, the new research halls).
7. Combat and ranged (height, aim, Ctrl ranges); dev raiders.
8. Horses: herds, ranch, wranglers, breeding, pack horses, mounted units.
9. Docs: GAME_DESIGN, ROADMAP, DECISIONS.
