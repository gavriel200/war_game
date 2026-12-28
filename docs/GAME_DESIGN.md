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

| Thing               | Behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Tuning                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Map                 | Starter map (160 × 160 m): town hall with a finished Wood Store, 3 workers, thirteen forests, three stone and three gold patches, three wild horse herds; the raiders' village (hall, Training Yard, Throwing Range, two towers with slingers, a guard post) on flat ground in the far south-east. The frontier map (mountains, river): `?map=frontier`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `MAP_LAYOUTS`, `STARTER_MAP`, `spawnBase`                             |
| Units               | Worker: chops wood (carries 8; with a sledge 14, 17 with Box Sledges, 20 with Wheeled Carts; 24 with a pack horse), builds slowly, studies, forests, wrangles. Miner (retrained at the mining workshop): stone and gold. Builder (Builder's Yard): builds 4× a worker. Militia: clubman, spearman (Training Yard), slinger, javelineer (Throwing Range), rider, mounted spearman (ranch). Wild horses graze on their pastures                                                                                                                                                                                                                                                                                                                                                                                                                                               | `UNIT_DEFS`, `GEAR_DEFS`                                              |
| Population          | Each kind of unit has room at its own building (`HOUSED_BY`): workers at the town hall (8, +4 at II and III, +6 at IV and V, plus Longhouse research), miners at the mining workshop (4, +2 a level), builders at the Builder's Yard (2, +1), clubmen and spearmen at the Training Yard (6, +2/+2/+3/+3), throwers at the Throwing Range (4, +2), riders at the ranch (2, +2). A second building of the kind adds its room. Retraining moves a person from one room to the other. Training and retraining are refused without room; the People tab shows every room                                                                                                                                                                                                                                                                                                         | `BUILDING_DEFS[*].population`, `levels`                               |
| Resources & storage | Wood, stone, gold, kept in buildings (each has a store). The town hall keeps nothing (a new game starts with a Wood Store beside it); a storehouse keeps one resource (Wood, Stone or Gold Store, 300, more with its levels; its chips switch it). General Stores (Builder's Yard II research) unlock the General Store: 200 of each resource at once, more with its levels. Stored goods show as up to eight piles across a store's yard (an upgraded store fills more). Gatherers drop off at the nearest building with room; when storage is full they leave their load in a pile and stop. A carrying unit given an order its load isn't for puts it down first                                                                                                                                                                                                         | `BUILDING_DEFS[*].storage`, `levels[*].storage`, `systems/putAway.ts` |
| Gathering           | Right-click a resource the unit can gather; loop work → drop-off → back. A standing tree gives nothing until it is felled (20 s of chopping for a mature tree, one woodcutter at a time); then it lies with all its wood and is picked up as fast as a pile, no cutting. Nobody starts felling with something in hand: they take it to a store first. Gatherers stay in their resource area and pick by themselves: goods on the ground first, then the nearest standing node; never saplings or young trees, and never below the forest rules (Rules tab, U): leave N mature trees (default 3); a forest cut down to them rests until it has M mature trees again (default 8). A direct order still fells anything. Places at once: a tree 1, a stone deposit 4, a gold deposit 3, a pile or felled tree 2; who arrives at a full one takes the nearest free one, or waits | `ForestRules`, `pickGatherTarget`                                     |
| Construction        | Placing makes a blueprint (nothing paid); a researched level can be placed straight away (it costs all the levels up to it). Builders fetch the cost trip by trip and build as far as delivered materials allow. Upgrades are built the same way: ordering one pays nothing, builders bring the next level's materials and do the work. Every building has five levels: II–III timber, IV stone footing, V stone                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `woodFirstLevels`, `systems/construction.ts`                          |
| Demolish            | Finished buildings (not the town hall) can be torn down from their panel (asks twice): half of what they cost, upgrades included, comes back (75% with Careful Dismantling), plus their store and any paid orders; what doesn't fit in storage is left in piles. Units inside come out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `PLAYER_STATS.salvageShare`, `sim/dismantle.ts`                       |
| Loose goods         | Felled trees and piles lie on the ground until carried off; untouched for 4 min (felled) / 3 min (piles), they rot one unit every 4 s. Picking from a pile takes 40% of the usual gathering time                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `LOOSE_GOODS`                                                         |
| Training            | Town hall trains workers (40 wood, 20 s); Builder's Yard builders; Training Yard clubmen (30 wood) and spearmen (40, Wooden Spears); queue of 10. Retraining (walk in, come out changed): miners at the workshop, slingers/javelineers at the range, riders/mounted spearmen at the ranch (1 horse each). Fitting (back to the job after): sledges at the town hall, pack horses at the ranch                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `trains`, `retrains`, `fits`                                          |
| Research            | By field, each at its own building: Town Hall (base: more buildings, more people), Woodcutters' Hall (wood: Sharp Axes, Felling Saws, Sawpits), Workers' Guild (workers: Swift Feet, Carrying Frames, sledges and carts, Hardy Folk, Stout Boots), Builder's Yard (building: levels, walls, towers, roads, General Stores), Mining Workshop (mining), Scriptorium (general: study speed, Herb Lore, Almanacs), Training Yard (melee, shields), Throwing Range (ranged), Horse Ranch (horses). Some topics need their building raised first (`buildingLevel`). Paid at the start; moves only while learners the player sends are inside: more learners faster (1, 1.7, 2.2, 2.5×), practice up to +50%. Slots grow at levels III and V. Dev: Unlock all                                                                                                                      | `sim/tech.ts`, `RESEARCH`, `systems/research.ts`                      |
| Roads               | Dirt (free), plank (2 wood/m), stone (3 stone/m), researched; laid as one line through clicked corners (right-click / Enter lays it, up to 120 m), built like buildings. Movement cost ×0.8 / ×0.7 / ×0.6. Laying a better road over a lesser one is an upgrade: half price and half the work over the stretch that is already road                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `SURFACE_DEFS`, `ROAD_TIERS`, `ROAD_UPGRADE_DISCOUNT`                 |
| Routes              | Move orders: Fastest (uses roads, avoids slow ground) or Direct (shortest); HUD switch, G. Work trips always use fastest                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `RouteMode`                                                           |
| Trenches & fences   | Trench (free, 2 s/m, slow to climb out). Walls as lines: fence (1 wood/m), palisade (3), wall-walk (5), stone-footed (wood+stone), stone wall (6 stone); a better wall over a lesser one is half price and replaces it. Gates let only their owner's people through (always, even shut); to anyone else they are wall. They swing shut while enemy fighters are within 14 m. Attackers who find the way shut break the gate or knock a 2.4 m breach in the wall (health per tier 120–1000). Watchtowers hold throwers that shoot from the top (height adds reach)                                                                                                                                                                                                                                                                                                           | `WALL_TIERS`, `WATCHTOWER`, `sim/gates.ts`                            |
| Living ground       | Foot traffic wears grass, drawn graded: trampled grass, then a path (×0.9 cost), then packed earth; busy paths widen a little; unused ones grow back over minutes. Ground around buildings turns to trodden earth that spreads from 2.5 m to 6 m out over a building's first 10 minutes, and neighbouring buildings wear light lanes between them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `GROUND_WEAR`                                                         |
| Living forest       | Mature trees seed saplings nearby on open grass (1.2% per tree per 5 s, never crowded or on roads). Sapling (10 wood) → young (25, 90 s) → mature (40, 150 s). Cut everything and nothing returns, so woodcutters spare seed trees. Forester's Lodge (60 wood; no research) does nothing by itself: a worker sent there plants saplings within 9 m while fewer than 16 trees stand there (+4 per lodge level), otherwise waters young trees, which grow 2× faster for 90 s. Its range shows when selected or placed                                                                                                                                                                                                                                                                                                                                                         | `FOREST`, `BUILDING_DEFS.forester.forestry`, `systems/forestry.ts`    |
| Walkability         | Blocked: steep slopes, deep water, building/resource footprints, fences. Bodies never overlap obstacles. N shows the walkability map                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `NAV`, footprints                                                     |
| UI                  | Resource ribbon; dock menus Build (level chips) / Research (a column per building) / People (P: everyone by job, each kind's room, click to select, idle count) / Rules (U: raids, the alarm bell, guard posts and patrols with who is on them, forest rules) / Dev (Jump in scenarios, Raiders, Unlock all). Hold Ctrl: what every building is doing, idle units, paused research, every thrower's reach. Soldiers: K guard a spot, J patrol (click points, right-click to finish). Control groups; selection panel with + Learner, + Builder, Fit a sledge, Guard/Patrol, the hall's To work / Call out                                                                                                                                                                                                                                                                   | `src/ui/`                                                             |

| Combat | Soldiers fight the units and buildings of players they are at war with (not wild horses); counters, kiting and high ground in "Units and counters" below: idle ones engage what they see (people first, then buildings), the hit fight back. Every building has health (more per level; a site only a little: half the share built, 5 % at least, and pulled down it leaves just what was delivered to it; stone levels shrug off blows; thrown missiles do a third); destroyed ones break into rubble: 40% of their cost plus everything they held lie on the ground round the ruin as piles anyone can carry off (they linger 8 min before rotting). Builders repair damaged buildings (right-click). Guard posts and patrols go back to their post after a fight. Ranged aim 95% out to 3 m, 6% less per metre beyond (20% at worst): longer throws miss more; +5% reach per meter of drop (max +30%), uphill -15% at most; +5% damage per metre above the target for every fighter (max +20%, -10% from below). A thrower caught hand to hand fights with a knife at half damage. Drill in their hall: +30% damage (melee), +15% aim (ranged). Dev: Raiders, `?demo=battle` | `COMBAT`, `systems/combat.ts` |
| Raids | On in a new game (Rules tab turns them off; `?raids=0`): gentle first, growing with time. The first band (2 clubmen) sets out from the raiders' village at a random moment 38–44 minutes in, a few minutes after the best play (the militia bot) has 3 fighters, so there is slack to choose a build; bands grow 2, 3, 4, 5, 7, 9 … 18 and come every 7–10 minutes at first, 45 s sooner each wave, down to 4–5½; slingers from wave 3, spearmen from 4. They march on the town hall. Burn the village hall to end the raids | `RAIDS`, `systems/raids.ts` |
| Alarm bell | A rule (Rules tab): Off, Near the town (enemy fighters within 18 m of any of your buildings) or Far out (36 m). When it rings, workers, miners and builders out of doors run into the nearest town hall; 6 s after the last enemy has gone the all-clear sends each back to the job it left. Soldiers and scouts never shelter. On (near) by default, but only once **Alarm Bell** is researched at the War Tent (Warcraft at the hall opens the tent); the horn (C) and the call to arms need **War Horn** there too (user, 2026-12-27) | `ALARM`, `systems/alarm.ts` |
| Formations | Two or more soldiers take a formation (panel row, or V): **Line** (fighters in front, throwers behind, riders on the wings), **Column** (two abreast), **Loose** (twice as spread), **Square** (hollow, throwers inside) and **Wedge** (riders at the point), each researched at the War Tent. Ordered on, they keep their slots, march at the slowest one's pace and, arrived, turn to face as ordered; a right-click faces the way they march, a right-drag draws the front (where, how wide, which way) | `formations.ts`, `FORMATION_SPACING` |
| Stances | Soldiers (panel row, `O` cycles): **Hold Ground** (the player's default: never move and never fight by themselves, even when hit: only on orders; the alerts say they are under attack). After Stances (War Tent II): **Defensive** (fight what comes near, break off a chase beyond 10 m, walk back to their spot) and **Aggressive** (chase what they see). Computer sides keep Defensive by default. A selected soldier standing still in a stance other than the default shows a mark at its feet (lab look). Direct orders are obeyed whatever the stance | `stances.ts`, `COMBAT.defendLeash` |
| Attack area | Soldiers selected: **Attack** (Z) then click the ground: they march there in their formation, fighting every enemy they meet on the way and round it | `attackMove` command |
| Skirmish | Researched (War Tent III): slingers and javelin men step back from any hand-to-hand fighter within 5 m while readying the next throw, however fast it is (before it, only from clearly slower chasers within 3.5 m) | `COMBAT.skirmishGap` |
| Alerts | A fight, breach or loss out of view: red on the minimap, an arrow at the screen edge (click to go there), and once per spot an "Under attack!" banner with the alert sound | `ui/alerts.ts` |
| Flanking | Always on: a blow landing on a soldier's side does 25 % more, on its back 50 % more (within 60° of where it faces counts as front). A soldier faces the foe it fights, its formation's facing, or the way it walks; one that is hit turns on its attacker, so flanking pays mostly against a held line or someone busy with another foe | `flanking.ts`, `COMBAT.flank` |
| Call to arms | The war horn (C or the Horn button): soldiers on posts, on patrol or idle answer, nearest the enemy first and only until they are 1.5x its strength (more if the band grows); with nobody near they gather at the hall. Again, or the all-clear, sends them back to their posts. The Rules tab's call-to-arms setting does the same when the bell rings. Scouts out and about shelter with the villagers |
| Wall-walk guards | Soldiers right-clicked onto your wall-walk (wall-walk tier and up) climb from their side and stand along it 1.3 m apart: throwers shoot from its 2.2 m height, hand-to-hand guards strike anyone at its foot; a breach under a guard brings it down |
| Ruins and rebuilding | A finished building destroyed in battle leaves its ruin (its shape, stone or timber, its trade sign) for 15 min or until built over; holes knocked in walls are remembered. The scripted town, when quiet, mends breaches first, then gates, towers and the rest on their ruins |
| Towns and relations | Rival towns (`?rivals=N`, Highlands) are played by the brain. Every pair of players is at war unless at peace (Rules tab → Neighbours): an offer of peace is taken by an AI town unless its fighters are 1.5x yours; an AI town outmatched offers you peace (you answer in the Rules tab) and breaks a 15-minute peace when 2.5x stronger. The raiders never make peace |
| Victory and defeat | When a town hall falls: you win if no rival hall stands, lose if none of yours does; a banner offers Keep playing or New game |
| Mountain Rock and Quarry | 2–4 Mountain Rocks on a map's high ground (5,000 stone each), mined at half speed by up to 8 miners, only once a **Quarry** stands by it (one per rock; wood 150, after Mining). Its miners leave the stone in the Quarry's yard, where it is kept (no limit, never rots) until carried to town: workers right-clicking the Quarry carry it, and the miners start carrying by themselves once the rock is used up. A used-up rock leaves nothing. Any gatherer may carry loose goods (piles, yards) of any kind; only miners mine | `QUARRY`, `sim/quarry.ts` |
| Horses | Herds graze and grow back (1 per 4 min). A worker at a ranch catches one in 30 s and leads it home. Two or more breed a foal every 2 min while there's room (6–24 by level); foals grow in 90 s. Horses are spent on pack horses (workers, miners, builders) and on riders: everyone can ride (user: "all of them as needed on horse"): clubman → rider and scout → mounted scout from the start; spearman, slinger and javelineer → mounted after Riding. Mounted kinds are faster and tougher, throwers and spears hit harder | `HORSES`, `systems/horses.ts` |

## Barbarians (2026-12-26)

The raiders are the barbarians: no diplomacy with them, ever. Their village sends the raids (below);
small camps round the map (two on the starter map, three on the Highlands) each keep a store with
goods in it, two gatherers who chop and quarry nearby and fill it, and two clubmen on guard; the
village has gatherers too. Burn a camp's store and you get a bounty (80 wood, 40 stone, 40 gold;
the village hall 200/120/100) straight into your stores, and everything they had stored spills
onto the ground for your workers to carry off. `BARBARIANS`, `sim/barbarians.ts`.

## Founding and growth (2026-12-26)

A new game starts with one worker and a scout; once the player places the town hall, chop wood and
it goes straight to the site (no store yet); once the 60 wood is in, the worker builds the hall and the town is founded
(a celebration). Then a Wood Store, then more workers at the hall; the First steps card leads the
way. The chain of levels: the town hall's level caps every other building's (upgrades and placing
at a level), and a topic needs its research building at the hall level it asks for. The hall
itself teaches only what opens new buildings (and scouting); roads, longhouses and dismantling are
learned at the Builder's Yard. The little town round the hall grows slowly: the hall's level caps
its houses (6, 16, 34, 64, 120) and how far it reaches (12–46 m); streets are laid a stretch at a
time ahead of the houses.

## Choosing the place, saves (2026-12-26)

- A new game: one worker and one scout, no hall. Scout the land, then place the town hall (Build
  tab) anywhere open, 40 m or more from other towns. First steps guide each step with a reason and
  a Show me button.
- Buildings turn to any angle while placing (hold Q / E).
- A building's unlocks hold only while one stands: lose your last Builder's Yard and roads are
  locked until you rebuild it.
- Out of sight, the map shows what you last saw there (trees cut since still stand in memory).
- Save game / Load game in the menu, F6 quick save, autosave every 3 minutes.
- A site is built only once every material is in. A Safe House (220 wood, and 30 gold more for each one after the first; upgrades want stone, then gold; 1400 health; one per
  hall level) shelters 6 villagers when the bell rings, 8 and 10 when upgraded; the hall shelters 6;
  who finds no room stays out. Fully built and upgraded, that is room for about all of a town's
  non-fighters at every hall level (soldiers don't shelter).

## Units and counters

Every fighter has a job and a counter (2026-12-25, from the user's "each unit should have a job and
counter another"), rethought 2026-12-26 ("1v1 foot should win against ranged since range should
have less health… think about counters more"):

- **Foot beats throwers hand to hand.** Throwers are lightly built (26 and 34 health) and caught
  close they fight with a knife at half damage (`COMBAT.closeQuarters`). They step back while they
  reload only from a chaser clearly slower than themselves (`COMBAT.kite.slower`: under 85 % of
  their speed), so a slinger can't keep away from a clubman, but a horse slinger can from foot.
- **Throwers earn their place behind a line, on walls, in towers and from high ground.** They are
  cheap (a clubman retrained for 5 wood, a spearman for 10) and hit hard at range, so half clubs
  and half slingers hold an all-club army of the same cost and beat an all-spear one.
- **Spears stop horses; horses ride down throwers; javelins hurt horses** (and so beat horse
  throwers).
- **Range costs aim:** 95 % out to 3 m, then 6 % less for every metre (a sling at 12 m hits ~41 %,
  a javelin at 9 m ~59 %, a stone from a tower's extra reach less still).
- **High ground** gives range (throwing downhill), sight, and a small edge in every blow and throw:
  +5 % damage per metre above the target, up to +20 % (−10 % striking uphill); a watchtower's deck and a wall-walk count as height too.

Damage is multiplied against the tag a unit counters (`bonus` in `UNIT_DEFS`, tags from `unitTags`:
foot or mounted, melee or ranged). Worth = wood for training, retraining and a horse (40).

| Unit             | Worth | HP  | Dmg | Every | Reach | Armour | Speed | Sight | Counters (x damage)     | Job                                 |
| ---------------- | ----- | --- | --- | ----- | ----- | ------ | ----- | ----- | ----------------------- | ----------------------------------- |
| Clubman          | 30    | 60  | 6   | 1.2 s | 0.5   | 0      | 3.3   | 8     |                         | cheap all-rounder, catches throwers |
| Spearman         | 40    | 70  | 8   | 1.5 s | 1.3   | 1      | 3.1   | 8     | mounted x2.5            | stops horsemen                      |
| Slinger          | 35    | 26  | 7   | 1.6 s | 12    | 0      | 3.3   | 14    | foot x2                 | thins out foot soldiers from behind |
| Javelineer       | 50    | 34  | 12  | 2.3 s | 9     | 0      | 3.2   | 12    | foot x1.6, mounted x1.8 | heavy throws, hurts horses          |
| Rider            | 110   | 190 | 13  | 1.3 s | 0.7   | 2      | 5.5   | 11    | ranged x2.5             | rides down throwers                 |
| Horse spearman   | 140   | 230 | 14  | 1.6 s | 1.6   | 3      | 5.2   | 11    | mounted x2, ranged x1.6 | heavy horse: throwers and horsemen  |
| Horse slinger    | 125   | 90  | 8   | 2 s   | 12    | 1      | 5.2   | 15    | foot x2                 | harries foot soldiers (kites them)  |
| Horse javelineer | 150   | 125 | 17  | 2.6 s | 9     | 1      | 5.0   | 13    | foot x1.6, mounted x1.8 | rides in, throws hard               |
| Scout            | 40    | 30  | 0   |       |       | 0      | 4.6   | 16    |                         | sees furthest on foot; never fights |
| Mounted scout    | 110   | 50  | 0   |       |       | 0      | 6.4   | 19    |                         | the fastest, sees furthest          |

Trials (three seeds; `npm run trials -- duels` prints all three tables): one on one, every foot
soldier beats every thrower (+31 to +59); at equal cost (420 wood a side) spearmen beat both horse
kinds (+74, +81), horsemen beat every thrower (+52 to +97), foot beats throwers (+45 to +69),
javelineers beat horse slingers (+76); mixed armies: half clubs, half slingers hold all clubs (+6)
and beat all spears (+43). `sim/trials/duels.test.ts` keeps these true.

**More from high ground:** a thrower reaches up to 30 % further downhill (`COMBAT.downhillPerMeter`),
and any fighter notices enemies up to 35 % further when looking down on them (`COMBAT.highSight`);
towers add `WATCHTOWER.reachBonus` (20 %) to their crew's throws. A manned watchtower sees 22 m: its
signal fire is lit and the town's alarm rings. Raiders battering a building turn on anyone who comes
within 6 m (repairers, scouts) and then go back to it.

## Pacing

The Wood Age (town hall levels I–III, ending at level IV) should take a
person about an hour, a bit more: long enough to build a whole wooden town
with walls, with something new every few minutes (plan and numbers:
[plans/M2-wood-age.md](plans/M2-wood-age.md)). A scripted player
(`sim/ai/woodAgeBot.ts`) plays the whole era briskly with no idle time;
`sim/pacing.test.ts` holds it to these windows (`PACING_LOG=1` prints
the timeline, `PACING_FULL=1` plays three seeds). A person takes about
1.3–1.5× as long.

| Moment (scripted player) | Window      | Now (seed 1, 2026-11-22) | A person (×1.3–1.5) |
| ------------------------ | ----------- | ------------------------ | ------------------- |
| Woodcutters' Hall        | 1:00–7:00   | ~6:00                    | ~8–9                |
| Builder's Yard           | 4:00–12:00  | ~9:00                    | ~12–13              |
| Town hall II             | 10:00–18:00 | 14:19                    | ~19–21              |
| Quarrying done           | 15:00–27:00 | ~24                      | ~31–36              |
| Town hall III            | 24:00–35:00 | 33:08                    | ~43–50              |
| Masonry done             |             | 43:20                    | ~56–65              |
| Town hall IV (era ends)  | 39:00–55:00 | 49:17                    | ~64–74              |

By then the scripted player has gathered about 20,000 wood with ~32
people (each kind housed at its own building), and built a Workers'
Guild, roads to its buildings, a wall with two gates, trenches and two
watchtowers toward the enemy village, and a ranch. Gathering by hand is
about 15 wood a minute per woodcutter (felling 25 s, picking up 1 s per
unit, carrying 8); stone comes only after Quarrying (hall II), and the
hall's later levels need a lot of it.

Cost review (2026-11-22): the new buildings sit in the existing ladder:
Workers' Guild 90 wood (cheaper than the lodge's research value, since
its topics speed everyone up a little), General Store 220 wood + 40
stone (a storehouse and a half, for 200 of each instead of 300 of one),
fences 1 wood/m (the bot's wall round the town costs ~120 wood), gates
60, towers 90. Roads and defenses wait for hall II so the opening keeps
its pace; hall IV still lands inside its window with all of it built.
Raids are on in a new game but start gentle: two clubmen after 10
minutes, then slowly bigger and more often, so a town has time to wall
itself before the bands get serious.

## Open questions

- Multiplayer ever, or single-player vs AI only? (Architecture keeps it possible.)
- Map: procedural each game, or a hand-made/Earth-like map?
- Military control: individual soldiers or armies/formations as blocks?
- Final art direction for units and buildings (current models are placeholders in the target style).
