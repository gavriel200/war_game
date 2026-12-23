# Style prompt

The game's look in one place, written to be pasted: into an image generator for concept art, or
re-read before modelling anything. The full rules and why are in
[ART_STYLE.md](../ART_STYLE.md); the pictures it comes from are in
[references/](references/README.md).

## The prompt

> Stylized hand-painted medieval RTS building, three-quarter top-down view (about 45°), warm
> midday sun from the upper left, soft long shadow, light grey backdrop. Chunky, slightly
> exaggerated proportions: oversized roof with deep overhangs and a gentle sag or upturned
> eaves, thick timber frame, big door, heavy stone foundation. Cream lime-plaster walls framed
> by warm orange-brown timber beams with diagonal braces; roof of large red clay tiles (or golden
> thatch, or moss-touched wood shingle) with a few patched or slipped tiles; one tall stone
> chimney with a cap; small arched windows with leaded panes. The building's trade shown by one
> bold prop group in front: barrels, crates, sacks, a wheelbarrow, a crane with pulley and hook,
> tools, goods under a cloth. A hanging cloth banner in the owner's color with a simple emblem.
> Iron details: lanterns, a weather vane, hinges. Clean silhouette readable at small size,
> rich but calm colors, crisp painted texture, no photorealism, no clutter smaller than a hand,
> no text. Medieval Europe, 11th–14th century, no gunpowder.

Variants: swap the roof line ("golden thatch roof, low log walls" for early tiers; "grey slate
roof, stone walls, crenellations" for late military tiers). For people: "stylized medieval
villager, big head and hands, friendly face, one strong team-colored garment with pale trim, rope
belt, leather boots, holding a {tool}, full body, same light".

## Palette (hex; the in-game constants are in `catalog/levelKit.ts` and World Colors)

| Use                      | Colors                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------- |
| Plaster walls            | `#F3E4C0` `#EAD9B5`                                                                     |
| Timber frame, beams      | `#B0652C` (warm) `#6A3A1C` (dark)                                                       |
| Clay tile roofs          | `#B5452C` `#8C3322` (shade) `#C4683A` (terracotta)                                      |
| Thatch                   | `#E3B553` `#C9A24E`                                                                     |
| Wood shingle (mossy)     | `#7E6A4A` with moss `#7A8A4A`                                                           |
| Stone foundations, walls | `#A9A69F` `#86847E` `#C9C5BB`                                                           |
| Slate                    | `#5E6A7A` (blue-grey) `#6A5A78` (plum)                                                  |
| Iron, lanterns           | `#3A3A3A`, glow `#FFCF6A`                                                               |
| Grass, paths             | `#7CB84A` `#5E9E3E`, sand `#C4A274`                                                     |
| Team                     | one saturated color on banners, roof flags, tunics, shields; never on neutral materials |

## Sizes (meters, as the game builds them)

| Thing           | Size                                                                                |
| --------------- | ----------------------------------------------------------------------------------- |
| Person          | 1.75 tall (People Style may scale 1.15–1.3×); door 1.0–1.2 wide, 1.6–2.0 tall       |
| Ordinary house  | 3 × 2.5 footprint, walls 1.4–1.8, roof as tall as the walls or taller               |
| Workshop / hall | 3.8 × 3.2 footprint (most yards and halls), up to 4–5 tall at the top level         |
| Town hall       | the biggest roof in town; 9–12 tall at its top level                                |
| Prop            | at least 0.15 (smaller vanishes at play zoom): barrel 0.5, crate 0.4, cart 1.4 long |

## One signature per building (what reads from far away)

| Building           | Signature (silhouette first, then the props)                                             |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Town hall          | the longest, highest roof; a tower or bell at higher levels; banner and flag by the door |
| Storehouse         | a long barn with a hoist beam, pulley and hook over a loft door; sacks, crates, barrels  |
| Woodcutters' Hall  | a giant stump or a stacked log wall; sawpit, saws on the wall, chopping block            |
| Forester's Lodge   | a low lodge among nursery beds of saplings, watering cans, a fenced seedbed              |
| Mining Workshop    | a stone shed with a forge chimney, ore carts, a pile of rock and a windlass              |
| Builder's Yard     | an open timber frame half built, ladders, stacked beams, a treadwheel crane              |
| Wallwright's Yard  | sample walls, a gate leaf on trestles, a tower frame; it grows with the defenses learned |
| Workers' Guild     | a guild house with a hanging sign and a covered workbench                                |
| Scriptorium        | a narrow tower with a high window and a bell or lantern                                  |
| Training Yard      | a sand ring with straw dummies, a weapon rack, a covered stand                           |
| Throwing Range     | a long lane fenced on both sides, round targets at the end                               |
| Horse Ranch        | a stable row with stalls and a round fenced paddock, hay, a water trough                 |
| Watchtower         | tall and thin: wooden at first, stone and roofed when upgraded                           |
| Houses (town life) | hut → cottage → timber house → two-storey townhouse with a jutting upper floor           |

## From the tavern concept (2026-12-24)

The user's tavern picture, described because only they hold the file: a two-part half-timber
building with a **sweeping red tile roof whose eaves curve up like a wave**, tiles large and a
few patched with crossed boards; a **covered balcony on posts** with a **timber crane, big pulley
and hook**; two **green cloth banners with a beer-mug emblem** hanging from the balcony rail;
barrels on the roof ridge and by the door, crates and a green cloth over goods, a wheelbarrow;
a **stone plinth**, arched leaded windows, iron lanterns either side of the door, a **weather vane**
(rooster) on the ridge and capped chimney pots. Take: the roof's swoop and scale, the crane and
banners as trade signs, patches and wear for life, a figure for scale beside it.
