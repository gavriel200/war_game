# Gameplay: parked

**Brought back on 2026-12-25:** the user's notes ask for unit balance, AI, economy and
progression, so every item below now lives in [TODO.md](TODO.md) (the questions under Waiting,
the work under Next and Backlog; "paying for training" is answered: someone carries the goods
in). This file is kept as history.

The user (2026-12-23): "for now let's put gameplay to the side; leave all questions in another
file, we will return to it. Now I want to work on the user experience and the visuals." Nothing
here is worked on until the user brings gameplay back; then these move into
[TODO.md](TODO.md).

## Open questions for the user

- [ ] **First raid vs. soldiers.** A new game has raids on with the first band at 10 min, but
      soldiers need town hall III (~36 min); two clubmen burn an undefended town. Delay the first
      raid, or let villagers fight back?
- [ ] **Paying for training and research.** They pay instantly from storage. Proposal: a learner
      or trainee carries the cost from the nearest store on the way in, and the hall's own
      trainees are paid by a worker who brings it (changes every pacing number).

## Parked work

- [ ] The enemy village becomes a real AI player using the same brain as the scripted town
      ([player-brain.md](player-brain.md)): perception → goals → arbiter, personality numbers
- [ ] AI: self-building (demand-driven labor, spend before storing, research by bottleneck, site
      priority); guarding (wall tiers with threat, trenches across approach routes); scouts for
      the war council; remove hard-coded map offsets; tests (no-idle share, placement invariants,
      siege survival)
- [ ] Sawpits as "buildings cost 10 % less wood" (needs a cost effect)
- [ ] Jump-in scenarios on the Highlands map; make it the default map once the user has tried it
- [ ] Diplomacy, trade and limited resources between players (the user's direction for later)

## The user's wishlist (from their `todos` note, 2026-12-24)

- [ ] More kinds of soldiers and siege: trebuchet, battering ram (breaking walls and gates), siege
      tower, catapult, bow and arrow, crossbow
- [ ] More from mining: a smithy that makes and uses metals; armor; walls using metal; weapons
- [ ] A building where commands for soldiers are learned: scout, patrol, group army
