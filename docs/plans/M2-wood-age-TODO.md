# M2 Wood Age: the checklist

Every request from the user's 2026-11-21 message, so nothing is lost.
Tick items as they're merged to master. Plan and numbers:
[M2-wood-age.md](M2-wood-age.md).

## A. Design Lab notes (/design-review)

- [x] Building Grounds · Packed Earth: level-3 stones too spaced out → close-laid flagstones and kerb; yard has 5 steps
- [x] Scriptorium: "more science like; #12 at III with the globe is nice" → round 4: 3 science houses, 5 levels each
- [x] Storehouse Growth · Watch Corners · Stone: remove the level numbers; 5 levels (wood first)
- [x] Town Hall Growth · Stone Rising · Watchtower: remove the numbers; better front at each level (keep level I); 5 levels (wood first)
- [x] Archive the notes (`npm run design -- resolve …`) and commit

## B. Research and upgrades need people

- [x] Each research needs a worker sent manually (no automatic scholars)
- [x] Building upgrades need a worker sent to do them, too
- [x] Research buildings per field instead of one tree in the middle (e.g. woodcraft, building, military, horses, learning); scholars ("learners") staff them; more learners = faster (diminishing, table not `pow`)
- [x] Learners get better with experience (learn more and faster)
- [x] Dev mode: unlock all research at once (and keep it unlocked as a toggle)

## C. Building and its UI/UX

- [x] Build a building straight at a higher level once its level is researched
- [x] Build menu changes for that (pick the level when placing; cost/time per level)
- [~] Better UI/UX overall for building (level chips, upgrade site panel, + Builder, People tab; more to do once you've played it)
- [x] Workforce view: a tab / panel showing all your people, what they do, idle, by kind

## D. Progression: wood first, many steps

- [x] More than 3 levels per building (5), more steps along the way
- [x] Wood levels first (I–III), then a little stone (IV), then more stone (V)
- [~] Upgrades build on top of what's there (hall, stores, scriptorium round 4, watchtowers, walls do; the research halls, workshop and ranch look the same at every level for now)
- [x] Mining research and the mining workshop take longer / come later, so the game stays in wood
- [x] Workers gather less if the simulation says so; a sledge upgrade carries more; a horse more again
- [x] Gear upgrades: cost materials, the worker goes to the building to be fitted, comes back improved
- [x] Timing: about an hour (a bit more) in the Wood Age, enough to build a whole town with walls round it
- [x] Research the best timing (other games); run simulations of gathering/building/research to check it
- [x] Map big enough for a walled town

## E. Defenses

- [x] Watchtowers (options in the lab first)
- [x] Fence levels: fence → palisade → wall-walk → … → stone wall; wood options first, then stone (options in the lab)
- [x] Gates

## F. Soldiers

- [x] Training building for melee: simple soldiers with wooden spears and wooden clubs
- [x] Another building for ranged fighters ("arm" throwers: slings / javelins, later bows)
- [x] Send soldiers to train in each building (melee / ranged)
- [x] Ranged logic: range, accuracy falls with distance; range grows shooting downhill
- [x] Hold Ctrl: shows each ranged unit's range
- [x] Combat basics (health, attack, death)

## G. Horses

- [x] Wild horse herds walking around the map
- [x] Horse ranch; a worker there goes out to catch horses
- [x] Two horses breed, up to the ranch's maximum
- [x] Horses are a resource
- [x] Mounted fighters and mounted spearmen
- [x] Workers and miners with horses carry more

## H. Skills

- [x] Research ("skills") for all of the above: gathering, carrying, building, defenses, soldiers, ranged, horses

## J. Testing scenarios (user, mid-session)

- [x] Jump-in scenarios: start from a clean, real progression (the scripted Wood Age player plays up to a point: hall II, hall III, end of the Wood Age, with soldiers / horses later), chosen from the Dev tab or `?scenario=…`

## I. Process

- [x] Options in the Design Lab for every new look (towers, walls, barracks, range, ranch, horses, soldiers, sledge, research halls)
- [x] Tests for each mechanic; determinism script extended; pacing test re-done for the Wood Age
- [x] Docs: GAME_DESIGN, ROADMAP, DECISIONS updated
