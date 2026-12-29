# cft-blocks.js: `G.blocks`, a story per 2 km block (2026-12-29)

Your own block (`0_0`) = learning the game + the main story. Eight stories have a block each round it. Words, names and which
mission lives where: `D.BLOCKS` in cft-blocks-data.js (loaded after every other data file; it sets `m.blk`, `m.extra`, the chapter
and the requirements of the missions it moves). Knobs: `D.TUNE.blocks`. State: `save.story.map`.

| What | How |
|---|---|
| Which block | `B.survey` (once per save, `W.peekMap` + `TM.peek`: streets, stores, metro stations) -> `settle`; no answer = the eight neighbours; too few good blocks (sea, fields) = stories share one |
| The invitation | the last step of each intro mission (`invite`), then `B.ticket`: a station at home and one over there in `save.metro` (rows with `blk`), made up where the map has none |
| Which missions show | `B.pick`, called by `G.openMissions` before the cap: the block's own chapter + `extras` neighbours; at home the main story |
| Where its people stand | `B.token(m, at)` = `park#care` as the key in `save.spots`; `findPlace(.., {inside})` keeps them in the block. Use `G.giverSpot(m)`, not `G.spotOf(m.giver, m.at)` |
| You are elsewhere | `B.far` gives the block's stop as the target (`kind: 'block'`); `updateMissions` looks for the real place once you are in it |
| Villains' streets | `B.mayTake`: always in their own block, one street elsewhere, never in somebody else's; `hq()` once a day when you arrive; `B.wash` = the hint of colour (cft-story `blocksTick`) |
| Fights over there | `B.fights()` lets outposts run in a story's block whatever the stage at home (cft-life `L.allow`) |

Off in tests unless `CFT_TEST.campaign` or `CFT_TEST.blocks` is set. Test: `game_test.py --blocks` (blockstest.js).

**A new story:** a row in `BL.LIST` (its missions need a chapter of their own, or list them in `more`). **A new mission for a block:** give it
the block's chapter, or add its id to `more`. Everything else is a home mission. The main story (`D.LIFE.STAGES` spines) must stay at home.
