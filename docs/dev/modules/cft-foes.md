# cft-foes.js — which figments you meet, when, in what size and colour

| | |
|---|---|
| Global / attached as | `window.CFTFoes.attach(G, api)` -> `G.foes`, in cft-game.js `startWorld`, before cft-wacky |
| `api` | `{ bump, bumpTo }` |
| Data | `D.FOES` (cft-content.js): `ladder`, `tints`, `bulks` and the numbers below them |
| Save | `save.fun.met` {kind: day}, `save.fun.tints` {id: count}; counters `bonk_<kind>`, `foekinds`, `foetints` |
| Tests | `--foes` (tools/live/foestest.js), pictures `--foeshots` |

## Why

The user (2026-12-25): "Randomly finding them is not the best way to use them. I think they should come in different sizes and different colors, and enemy varieties should grow as the player accumulates levels. So at first there are only like 3 enemy types but at level 200 or so you get all of them."

## How it works

- **The ladder.** `D.FOES.ladder` = `[kind, level]`, copied into `D.MONSTERS[k].lvl` when the content loads (so Admin > Balance can change it). Three kinds at level 1, 25 at 200, then one new kind every ten levels up to 400 (`cft-foes-mid.js`, `cft-foes-late.js`, 2026-12-31). Colours and sizes unlock in between; the test keeps the longest dry spell at 20 levels or less.
- **Introductions.** `F.canSpawn(k, night)` is false for a kind you have reached but never beaten. `V.plan` sends it alone and plain (`introGap` seconds apart), `V.introduce` announces it with its weakness, the first bonk pays extra XP and puts it in the ordinary mix. `F.canSpawn(k, night, true)` includes strangers.
- **Crews.** `V.crew(pool, x, z)`: a square of `cell` metres has `crew` kinds a day, a weighted draw that is stable until midnight. Outposts use it too. The newest kind takes `freshShare` of the spawns until bonked `fresh` times.
- **Colours and sizes.** `V.roll(kind)` picks them (nothing until `plain` bonks of that kind); `F.spawnMonster(kind, x, z, { tint, bulk })` applies them through `V.dress` (health, hit, speed, XP, coins, weaknesses, name). `W.tintFoe` (cft-world) recolours the model: one shared material per model part and colour, one extra shader.
- **Bosses.** Metro guardians, MEGAs and named rares are picked from kinds you have reached. The opening dream has its own kind, the `duck` (weight 0: never on the street).
- **Models.** Everything but the first few is in `MON_LAZY` (cft-world); `V.tick` asks for a model two levels ahead.

## How to modify safely

- New figment: `D.MONSTERS`, `D.MOVES.kinds`, a model, then a line in `ladder`. Fill a gap, or move the others: the test complains above 20 levels without news.
- New colour: one entry in `tints`. Same trait on every figment, one line of `d` for the phone.
- An older save keeps its bonks, but a kind above your level waits for its level again.
- Spawns with their own `def` (captains, guardians, rares) keep their name when coloured.
