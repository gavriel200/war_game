# Research payback (headless, starter map)

A crew works 10 minutes (after a 1-minute start; mean of seeds 1-3) with the topics listed; stores never fill.
Idle workers are sent to the nearest free node every second, as the scripted town does.
Gain: more gathered per minute than the row above it (or than none). Payback: topic cost in its
resource-equivalent (stone x2) over the gain, at this crew and at a crew 2.5x bigger (late game).

## 10 woodcutters, wood

| Topics                      | per min | gain/min  | topic cost | payback  | payback x2.5 crew |
| --------------------------- | ------- | --------- | ---------- | -------- | ----------------- |
| none                        | 199     |           |            |          |                   |
| sharpAxes                   | 212     | +13 (6%)  | 80         | 6.3 min  | 2.5 min           |
| fellingSaws (after axes)    | 226     | +14 (6%)  | 160        | 11.6 min | 4.6 min           |
| swiftFeet                   | 209     | +9 (5%)   | 60         | 6.4 min  | 2.6 min           |
| carryingFrames (after feet) | 228     | +20 (9%)  | 180        | 9.1 min  | 3.6 min           |
| all five above + guildTools | 273     | +73 (37%) | 600        | 8.2 min  | 3.3 min           |

## 4 miners, stone

| Topics                   | per min | gain/min | topic cost | payback   | payback x2.5 crew |
| ------------------------ | ------- | -------- | ---------- | --------- | ----------------- |
| none                     | 91      |          |            |           |                   |
| ironPicks                | 99      | +8 (9%)  | 200        | 23.8 min  | 9.5 min           |
| oreBaskets (after picks) | 104     | +5 (5%)  | 270        | 52.6 min  | 21.0 min          |
| sureFooting              | 93      | +2 (2%)  | 220        | 110.0 min | 44.0 min          |
| carryingFrames           | 94      | +3 (4%)  | 180        | 56.2 min  | 22.5 min          |

## Where the time goes (share of crew time after the first minute)

- 1 worker none: harvesting 32%, toDropoff 21%, harvesting-chop 20%, toNode 19%, toNode-wait 7%, idle 0%, toDropoff-wait 0%
- 2 worker none: harvesting 34%, toDropoff 22%, harvesting-chop 20%, toNode 20%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 3 worker none: harvesting 33%, toDropoff 23%, toNode 21%, harvesting-chop 20%, toNode-wait 4%, toDropoff-wait 0%, idle 0%
- 1 worker sharpAxes: harvesting 30%, toDropoff 25%, toNode 23%, harvesting-chop 19%, toNode-wait 2%, idle 0%, toDropoff-wait 0%
- 2 worker sharpAxes: harvesting 30%, toDropoff 25%, toNode 23%, harvesting-chop 18%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 3 worker sharpAxes: harvesting 30%, toDropoff 24%, toNode 23%, harvesting-chop 20%, toNode-wait 3%, toDropoff-wait 0%, idle 0%
- 1 worker sharpAxes+fellingSaws: harvesting 28%, toDropoff 26%, toNode 26%, harvesting-chop 17%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 2 worker sharpAxes+fellingSaws: harvesting 29%, toDropoff 26%, toNode 25%, harvesting-chop 19%, toNode-wait 1%, idle 0%, toDropoff-wait 0%
- 3 worker sharpAxes+fellingSaws: harvesting 29%, toDropoff 26%, toNode 25%, harvesting-chop 19%, toNode-wait 1%, idle 0%, toDropoff-wait 0%
- 1 worker swiftFeet: harvesting 34%, harvesting-chop 22%, toDropoff 20%, toNode 18%, toNode-wait 5%, idle 0%, toDropoff-wait 0%
- 2 worker swiftFeet: harvesting 34%, toDropoff 22%, harvesting-chop 22%, toNode 19%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 3 worker swiftFeet: harvesting 36%, harvesting-chop 23%, toDropoff 21%, toNode 19%, toNode-wait 1%, idle 0%, toDropoff-wait 0%
- 1 worker swiftFeet+carryingFrames: harvesting 39%, harvesting-chop 24%, toDropoff 17%, toNode 17%, toNode-wait 3%, idle 0%
- 2 worker swiftFeet+carryingFrames: harvesting 37%, harvesting-chop 23%, toNode 16%, toDropoff 16%, toNode-wait 7%, idle 0%, toDropoff-wait 0%
- 3 worker swiftFeet+carryingFrames: harvesting 38%, harvesting-chop 24%, toNode 18%, toDropoff 17%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 1 worker sharpAxes+fellingSaws+swiftFeet+carryingFrames+guildTools: harvesting 33%, toNode 23%, toDropoff 22%, harvesting-chop 19%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 2 worker sharpAxes+fellingSaws+swiftFeet+carryingFrames+guildTools: harvesting 32%, toNode 23%, toDropoff 23%, harvesting-chop 19%, toNode-wait 3%, idle 0%, toDropoff-wait 0%
- 3 worker sharpAxes+fellingSaws+swiftFeet+carryingFrames+guildTools: harvesting 32%, toNode 22%, toDropoff 21%, harvesting-chop 20%, toNode-wait 4%, idle 0%, toDropoff-wait 0%
- 1 miner none: harvesting-chop 76%, toNode 14%, toDropoff 10%, idle 0%
- 2 miner none: harvesting-chop 78%, toNode 11%, toDropoff 11%, harvesting 0%
- 3 miner none: harvesting-chop 75%, toNode 14%, toDropoff 11%
- 1 miner ironPicks: harvesting-chop 65%, toNode 18%, toDropoff 16%, idle 1%
- 2 miner ironPicks: harvesting-chop 72%, toNode 15%, toDropoff 13%, idle 0%
- 3 miner ironPicks: harvesting-chop 64%, toNode 18%, toDropoff 16%, idle 2%
- 1 miner ironPicks+oreBaskets: harvesting-chop 70%, toNode 16%, toDropoff 13%, idle 1%, harvesting 0%
- 2 miner ironPicks+oreBaskets: harvesting-chop 77%, toNode 14%, toDropoff 9%, idle 0%
- 3 miner ironPicks+oreBaskets: harvesting-chop 66%, toNode 18%, toDropoff 11%, idle 5%
- 1 miner sureFooting: harvesting-chop 77%, toNode 14%, toDropoff 9%, idle 1%
- 2 miner sureFooting: harvesting-chop 81%, toNode 9%, toDropoff 9%
- 3 miner sureFooting: harvesting-chop 77%, toNode 14%, toDropoff 9%, idle 0%
- 1 miner carryingFrames: harvesting-chop 79%, toNode 12%, toDropoff 9%, idle 0%, harvesting 0%
- 2 miner carryingFrames: harvesting-chop 83%, toNode 10%, toDropoff 8%, harvesting 0%, idle 0%
- 3 miner carryingFrames: harvesting-chop 77%, toNode 15%, toDropoff 8%, idle 0%
