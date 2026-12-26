# cft-moves.js — figment attack patterns and the shapes they draw on the ground

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-moves.js` |
| Global exported | `window.CFTMoves = { attach }` |
| Attached as | `G.moves`, in cft-game.js `startWorld`, after `G.wild` and before `G.aim` |
| Ticked by | cft-game.js `tick` (0 seconds while paused or busy) |
| Main callers | cft-fun.js `updateMonsters` (`M.think`, `M.run`, `M.pose`, `M.crowded`, `M.orbit`), `hitMonster` (`M.poise`), `removeMonster` (`M.cancel`); cft-game.js speed (`M.speedMul`); cft-camp.js hurricane (`M.throwAt`) |
| Data | `D.MOVES` (cft-content.js): `kinds` (which attacks a figment knows), `list` (every attack), `tokens`, `rest`, `heavy` |
| Counter | `teledodges` (you were in a shape and it missed you) |
| Tests | `python -I tools/live/game_test.py --moves` (movestest.js), pictures `--fightshots` |
| Test flags read | `CFT_TEST.moves`: suites that set `CFT_TEST` without it get only the plain close hit |

## How one attack runs

1. `M.think` picks an attack for this distance (`d` in `D.MOVES.list`), never the same twice in a row when there is a choice.
   At most `tokens` figments attack at once; the others circle (`M.orbit`). Bosses and guards ignore the limit.
2. **Tell:** the type's `tell` draws one or more shapes, `aim` follows you until 62% of the time (`lock`), then it is fixed.
3. **Act:** `go` / `act` move the body and call `strikeTeles` or `land`. A hit goes through cft-fun `F.takeHit`, so blocking,
   parrying and luck work as before. After a hit nothing else lands for 0.7 s (`mercy`).
4. **Open:** `m.recover` (the `rest` of the attack), or a stun when a charge ended in a wall or a spin ran out.

**Elites** (`M.elite`: champions, guardians, rares, captains, bosses; 2026-12-25) finish a wind-up, plain or pattern, through light bonks,
and between attacks flinch only once per `grit` seconds (`m.gritT`). A counter, a combo finisher, a stun of 1.5 s or more, water,
lightning and ice still stop them (`M.poise`). After an attack a champion stays open `breath` times longer. Ordinary figments drop a
plain wind-up at any bonk, as before. `--fightcost` (fightcost.js) prints what the same fights cost three bots.

Red = leave the shape. Blue (`hue: 'jump'`) = be in the air. Violet (`hue: 'roll'`) = a low roll. The sign over the figment
says the same in words, so colour is never the only hint. Any dodge (`W.iframe`) also avoids everything.

Types: `charge` `leap` (with `hang` it hovers over you, with `wave` it sends a ring) `lob` (`goo` leaves a slow puddle)
`spin` `cone` `sweep` `rays` `stamp` `blink` `burrow`, and since the look round `wall` (run through the gap), `closing` (a ring that
shrinks: dash out through it), `chase` (marks follow you: keep running), `freeze` (red light: stand still). Orange = dash out,
yellow = don't move. `spread` in cft-fun.js keeps figments apart (`D.MOVES.space`, `D.MOVES.close`).

**MEGA figments** (cft-camp.js) use the same types with the rows in `D.MOVES.mega`: `M.start(m, K)`, `M.clearOf(m)` (ends its move, waves
and bombs), `M.kit` (`tele`, `drop`, `lay`, `land`, `dodged`). `m.mega(e)` replaces the wall collision; `land` sets `m.parried`.

## Recipes

- **Tune an attack:** its row in `D.MOVES.list` (`tell` = warning time, `mul` = strength, `r` / `len` / `w` / `arc` = size).
- **Give a figment another attack:** add the id to `D.MOVES.kinds`.
- **A new type:** a new entry in `TYPES` in cft-moves.js, then a row that uses it. movestest.js checks every row by itself:
  it draws its shape, hits someone standing still, misses someone who left, and ends.

## Gotchas

- `M.sample` (the shader warm-up) must never go into the shape pool: the warm-up hides it, and the first attack was invisible.
- Flyers get their height from `m.alt` (cft-chaos `flyTick`), so `M.pose` sets that, not the object.
- A burrowed figment has `m.hidden`: `hitMonster` ignores it.
