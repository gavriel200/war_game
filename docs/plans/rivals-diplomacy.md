# Rival towns, diplomacy and trade (plan, 2026-12-26)

The user: "see if you want to start working on other AI players, if you want to add politics and
trading and stuff". Earlier direction (Backlog): "diplomacy, trade and limited resources between
players". This plan builds on [player-brain.md](player-brain.md) (one brain for every AI) and the
whole-game score (`sim/ai/score.ts`), and keeps every rule in the deterministic sim, driven by
Commands, so replays and tests hold.

## 1. Rival towns (the first step)

Today the map has one scripted town (the player's, in scenarios) and the raiders' village, which
only sends bands. A **rival town** is a full player run by the brain: it gathers, builds, researches,
trains, walls itself and fights, exactly as the scripted town does now.

- Map layouts gain start spots for 2-8 towns (the Highlands map first: towns round the mountain
  ring), each with a hall, a Wood Store and three workers (`spawnBase` per player).
- `World.bots` already runs bots inside the sim: each rival is a `WoodAgeBot` (later the brain) with
  its own personality numbers (builder, warlike, trader) that tilt its goals.
- Fog of war per player already exists for the local player; the brain perceives only what its own
  units and towers see (perception in player-brain 2.2), so rivals can be surprised too.
- Score each rival with the whole-game score, so settings and personalities can be tuned by trials.

## 2. Diplomacy (relations between players)

A relation for every pair of players, symmetric, in the World: **war, peace, alliance**. Everything
hostile in the sim already goes through one test (`hostile(a, b)` in `systems/combat.ts`): it reads
the relation instead of "different owner", so peace and alliance work everywhere at once (targeting,
alarms, towers, gates: allies walk through each other's gates).

- Commands: `proposeRelation` (to peace, alliance, or declare war) and `answerProposal`. AI rivals
  answer by their personality and the situation (strength compared, shared enemy, trade value);
  the player answers from a Diplomacy panel.
- **Standing:** each pair keeps a standing number (-100…100) moved by events: gifts and trade (+),
  raids, killed people, land taken near their town (−), time at peace (+). AI decisions read it, the
  panel shows it with the reasons ("you raided us twice").
- **Treaties:** peace for N minutes (breaking it early costs standing with everyone), alliances share
  sight and answer each other's call to arms (the horn calls allies' soldiers within reach).
- UI: a Diplomacy dock tab (key free: `Y`): each player's banner, relation, standing and reasons,
  buttons to propose; incoming proposals as alert cards.

## 3. Trade

- **Goods between players:** a Market (a new building, options first in the lab) lets you post an
  offer ("200 wood for 50 gold"); a partner at peace can accept. Goods travel for real: a **trade
  cart** (a carter with a cart, a new unit look) drives from market to market along roads; it can be
  raided on the way, which is why roads and escorts matter.
- **Limited resources** make trade worth it: each start has plenty of one thing and little of
  another (one town has the gold vein, another the quarry); map layouts place them that way.
- **Tribute:** gifts of goods (standing +), and demands ("pay 100 gold or we raid") the AI makes when
  much stronger.
- Prices: AI rivals value goods by their own scarcity (what their brain is short of), so the same
  offer is good to one and poor to another.

## 4. Order of work (each its own task, options first for every new look)

1. Rival towns on the Highlands map, run by today's bot with personality numbers; fog per player for
   AI perception; the score per rival in the trials. **Started 2026-12-26:** `sim/rivals.ts` adds
   towns (hall, Wood Store, three workers, two groves) run by the bot with militia; `?rivals=N`.
2. Relations in the sim (`hostile` reads them), war and peace only; AI answers; the Diplomacy tab.
   **Done 2026-12-26** (in the Rules tab for now): `sim/relations.ts`, offers to players wait for
   an answer, brain-played towns sue for peace when outmatched and break a 15-minute peace when
   2.5x stronger.
3. Standing and its reasons; alliances (shared sight, allied call to arms, gates).
4. The Market and trade carts (lab options for both), offers and acceptance; raids on carts.
5. Limited resources per start, tribute and demands.
6. Tests: relations change who fights whom (headless), a cart delivers and can be robbed, the
   determinism script grows with a peace treaty and a trade.

## Questions for the user

- How many rival towns on a map to start with (2? 4? 8?), and should some be allies from the start?
- Should the player be able to win by alliance or trade, or only by conquest?
- Is the raiders' village a permanent "always at war" bandit faction next to the real towns?
