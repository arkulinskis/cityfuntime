# cft-story.js — `G.story`: the three villains (takeovers, the snail, scenes with decisions, endings)

**Six villains since 2026-12-29.** `cft-rogues-data.js` adds three sides (`care`, `green`, `buzz`), their chapters 16-18, `ST.BOSS` and `ST.ACTLINES`;
`cft-rogues.js` adds `S.props[side]` (what stands in a taken street), `S.megas[kind]` (last bosses, `def.make`) and their `S.ACTS`. A new villain =
a side in the data, a prop, a boss, and acts. Only the act a mission is in tidies up after itself (`endAct`).

## At a glance

| | |
|---|---|
| Files | `theme/assets/cft-story.js` (engine, ~870 lines), `theme/assets/cft-story-data.js` (text, cast, 19 missions, numbers, ~500 lines) |
| Global it exports | `window.CFTStory = { attach }`; the data file only adds to `window.CFT_DATA` (`D.STORY`, `D.CAST`, `D.MISSIONS`, `D.CHAPTERS`) |
| How it is attached | cft-game.js `startWorld`, right after `G.color`: `G.story = window.CFTStory.attach(G, api)`; api = `bump`, `spawnPickup`, `setBusy`, `completeStep` |
| Who calls it | cft-game.js (mission steps, `newDay`, interaction, tick, cast figures, multipliers), cft-fun.js (`meleeHit`, `figMul`, `dmgMul`), cft-chaos.js (`shotHit`), cft-camp.js (`onSecret`, the office boss), cft-ui.js (phone app "Takeovers", map markers and block rectangles) |
| World API it drives | `W.setBlockTint`, `W.skyTint`, `W.blockOf`, `W.blockCentre`, `W.roofAt`, `W.say` |
| State | `save.story` |
| Test flags | `python -I tools/live/game_test.py --story OUTDIR` (`tools/live/storytest.js`), pictures `--storyshots OUTDIR` |

## Responsibilities

- **Takeovers.** One villain move per game day (`S.newDay`). A 2 km block gets a villain's colours and six props. Pulling down any three gives it back: no fights, and the colour you earned underneath was never touched.
- **The snail.** A real position in the save that always walks to you. Warnings at three distances, a bite that eats health but never ends the day, one question a day, a diary of your answers.
- **Two mission step types** for chapters 11 to 13: `choice` (a voiced scene and a decision) and `story` (the `ACTS` table).
- **Nine endings** that change the city for good, the phone's Villains page, and "Not tonight" (`save.story.quiet`).

Not here: the shader (cft-world.js `cgPatch`), the voices (cft-cine.js and `tools/voice_missions.py`), MEGA figments (cft-camp.js).

## Public API (`S = CFTStory.attach(G, api)`)

| Name | What it does | Called by |
|---|---|---|
| `S.takeOver(side, x, z, o)` | Takes the block at a point for `fine`, `star` or `club`; returns the block record, or null when fewer than three props fit | `S.newDay`, scenes, the play-test panel, tests |
| `S.pull(key, i)` | Pulls prop `i` down; the third one frees the block and pays | interaction, `S.meleeHit`, `S.shotHit` |
| `S.freeBlock(key, quiet)` | Gives a block back | `S.pull`, `finish` |
| `S.newDay(parts)` | The morning: endings' effects, then one villain move | cft-game.js |
| `S.begin` `S.step` `S.goal` `S.left` `S.endAct` | The `story` step type; `step.act` names the act in `ACTS` | cft-game.js |
| `S.choice(id, step, place)` | The `choice` step type: plays the scene, asks, keeps the answer in `save.story.ch` | cft-game.js |
| `S.castObj(id)` | The figure for a story character (a townsperson body with a colour wash, you, the snail, the goose) | cft-game.js `makeCastObj` |
| `S.putSnail(x, z)`, `S.placeSnail(a, b)` | Puts the snail at a point, or somewhere between a and b metres away | tests, the play-test panel, `finish` |
| `S.figMul` `S.xpMul` `S.speedMul` `S.dmgMul` | Multipliers from taken streets and endings | cft-fun.js, cft-game.js |
| `S.view(esc)`, `S.act(v)` | The phone page and its buttons | cft-ui.js |
| `S.test` | Internals for tests | `tools/live/storytest.js` |

## Internal structure

| Part | What |
|---|---|
| top | `st` (creates and repairs `save.story`), body and colour helpers (`body`, `wash`, `you`) |
| models | `propModel`, `kioskModel`, `S.office` |
| scenes | `S.choice`, `effect` (what an answer does), `finish` (an ending) |
| takeovers | `spots`, `takeOver`, `freeBlock`, `S.pull`, `blocksTick` |
| the snail | `snailOn`, `placeSnail`, `snailTick`, `snailSay` |
| acts | `ACTS`: `unfine`, `basement`, `review`, `tail`, `duel`, `sit`, `meet`, `diary`, `rescue`, `lastmetre` |
| hooks and phone | `S.interaction`, `S.markers`, `S.rects`, `S.view`, `S.act`, `S.tick` |

## Key data

**`save.story`**: `ch` (step key to answer), `blocks` (block key to side, day, props as lat, lon, down; need), `end` (`fine`, `star`, `club`), `snail` (lat, lon, bites, runs), `diary` (day and answer), and small flags such as `signed`, `trial`, `helper`, `quiet`.

| Line | Missions | Opens after | Decided by |
|---|---|---|---|
| Fine, Inc. (chapter 11) | f1 to f6 | `c1-couch`, level 3 | `fine_end`: smash, street, keep |
| The Main Character (12) | h1 to h6 | f2 | `hero_end`: home, let, swap |
| The Snail and the Evergreen Club (13) | s1 to s6 | f1 | `snail_end`: still, run, club |
| Three on a Couch | end | all three | — |

A line of a scene may start with a condition (key=value between `?` and a bar): it is only said when that answer was given earlier. The text `{diary}` becomes your own answers, read back.

**Tint**: the second half of the block colour texture holds red, green, blue (up to 2) and an amount per block. It lies over everything except a small pool around the player and a passing colour wave.

## Flow

```mermaid
flowchart TD
  ND["cft-game newDay"] --> S1["S.newDay: one move, at most 3 taken blocks"]
  S1 --> TO["takeOver: spots, banner, news line"]
  TO --> BT["blocksTick: props when near, W.setBlockTint eased in"]
  E["E, a swing or a shot"] --> P["S.pull"]
  P -->|third prop| FB["freeBlock: pay, wave, tint eases out"]
  T["S.tick"] --> SN["snailTick: walk, warn, bite, ask"]
  M["cft-game triggerStep"] --> CH["S.choice: scene, question, effect"]
  CH -->|last mission of a line| FI["finish: the ending"]
```

## Tunables

In `D.STORY`: `MAX_BLOCKS` 3 (one more after signing the first form), `PROPS` 6, `NEED` 3, `PAY` 45. In `D.STORY.SNAIL`: `speed` 0.62 m/s, `warn` 70 m, `near` 28 m, `close` 10 m, `touch` 1.15 m, `bite` 0.38 of full health, `keep` 0.05 (always left), `rest` 260 to 340 m. Colours per villain: `D.STORY.SIDES`, `tint` and `sky`.

## How to test

```
CFT_GPU=1 python -I tools/live/game_test.py --story OUTDIR
CFT_GPU=1 python -I tools/live/game_test.py --storyshots OUTDIR      (WINDOW=390,844 for a phone)
```

By hand: `?debug=1`, the Villains row (a takeover here, the snail at 40 m, the next villain move, skip a villain mission).

## How to modify safely

- **New scene**: a `choice` step in cft-story-data.js (who, say, q, opts with a reply each). Then `node tools/live/content_check.mjs` and `python tools/voice_missions.py`, and upload the clips.
- **New act**: an entry in `ACTS` with begin, step, goal and left. Keep what must survive a reload in the mission's own save record; everything else is cleaned up in `S.endAct`.
- **New consequence**: put it in `effect` or `finish`, never in the scene code.
- A block can pass from one villain to another: anything cached per block must check the side (the tint once kept the first villain's colours).
- The tone is three parts silly to one part serious. Street folk keep their dignity, pranks land on made-up shops only, and nothing punishes being away.

## Review checklist for AI-made diffs

- [ ] The snail can hurt, never end the day, and every bite is announced before it happens.
- [ ] Taking a street back never needs a fight and never touches `save.color`.
- [ ] "Not tonight" stops takeovers and bites, and loses nothing.
- [ ] New lines have a speaker with a voice in `tools/voice_missions.py`; `--cine` finds every clip.
- [ ] Callers in other modules guard `G.story`.
- [ ] `--story`, `--color` and `--cine` pass; `python tools/assets.py` run.

## Second helpings (cft-encore.js, 2026-12-31)

19 more missions: two per villain and seven for the quiet last chapter (`cft-encore-data.js`: missions, and `D.ENCORE.<act>` for what people say while
you do them). Each has its own act, added to `G.story.ACTS` by `act(name, {near, far, room, pre, set, tick, use, hit, goal, fin, done})`; the header of
cft-encore.js lists all 19. A new one: words in `D.ENCORE`, one `act(...)`, its name in STORY_ACTS of tools/live/content_check.mjs, a line in the bot
(tools/live/encoretest.js). `--encore` plays them all; `tools/live/encore_shots.py OUTDIR [ids]` takes pictures while they happen; the play-test panel
("Villain missions") starts each at the part you play. People that swell: `inflate(obj, f)` scales the bones of the rigged model.
A save in which `z-pan` was done before these missions existed stays healed (`calc` in cft-life.js).
