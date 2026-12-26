# cft-wreck.js — destruction: six ways a building goes down, cracks, chains, pieces you can play with

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-wreck.js` |
| Global exported | `window.CFTWreck = { attach }` |
| Attached as | `G.wreck = CFTWreck.attach(G, { bump, bumpTo })` in cft-game.js `startWorld`, **before** cft-house (which uses it) |
| Ticked by | cft-game frame: `G.wreck.tick(dt, paused)` (it stops only while the game is paused) |
| Destroyed by | cft-game `destroy()` -> `G.wreck.destroy()` (every building stands again) |
| Data | `D.TUNE.wreck` (numbers), `D.TUNE.house` (`rebuild`, `restSecs`, `flySecs`), `D.WRECK` (words, emoji) |
| State | none saved; counters `houses_down`, `wreck_<style>`, `wreckchain` (best), `umbrellas`, `chunkkicks` |
| Tests | `tools/live/wrecktest.js` (`python -I tools/live/game_test.py --wreck`) |

## How a building goes

0. **Looks of a crack** (toxic round 4): dark lines multiplied over the wall (`crackTex`), at most `crackSize[1]` m, kept inside that wall; `glowTex` glows pink for `crackGlow` s. `veil` fades pieces between the lens and you, and all round you while you stand among them.
1. **Something knocks it:** `X.crack(b, amount, at, why)` (bonks via `X.bonk` from cft-fun `F.attack`, cars via `W.onCarWall`, stomps via `W.onPropBounce` `k: 'roof'`, thrown pieces) adds up to `need(b)`; `X.knock(b, o)` queues it straight away (house gun, a falling tower, MEGAs via `X.mega`). The queue starts one building per `gap` seconds.
2. **`start`** picks the style (`X.styleOf`: by height, shop, gable, then the building's own dice), hides the real one (`W.smashBuilding`), cuts it up (`cells`, along its longest wall `obb`, leaving out what isn't inside the footprint) and builds one mesh (`makeMesh`).
3. **`act`** is the show before it breaks: jelly wobbles (`rec.warp` bends every vertex), a tower turns round its foot (domino), popcorn / stage / jack rattle, a balloon swells. **`burst`** frees the pieces. `topple` is the tower's landing: neighbours, figments, MEGAs (`G.camp.wreckHit`).
4. **Pieces** (`tickChunk`): `hold` / `wait` / `fly` / `float` / `hinge` / `rest` / `home` / `set` / `sink` / `puff` (hidden: sunk away, or `X.clearAt` near a MEGA's open heart). Pieces shrink to `D.TUNE.wreck.small` while they fly (`c.size`, which every size check multiplies in); after `lie` seconds at rest they `sink` into the street unless you stand on them, and grow back to full size on the way home (`c.s0`). `settle` lays one flat on its nearest face. From `c.back` they float home; at `rebuild` seconds `X.standUp` brings the building back, sometimes wearing something (`makeWrong`).

## Drawing

One BufferGeometry per knocked-down building, at most `per` pieces of 24 vertices, moved on the CPU in `draw(rec)`; nothing is uploaded once every piece lies still. Three groups: outer walls with the building's own facade (`W.MAT.walls`, attribute `wa`, `b.fac` set in cft-world `buildSubSteps`), the weird inside of its style (`DRAW`), the roof (`W.MAT.plain`).

A piece `c` has `m.position` and `m.quaternion` (no Object3D): telekinesis in cft-house moves those, with `c.lift` while held.

## Change checklist

- [ ] A new style: `styleOf`, `actT`, `act`, `burst`, `DRAW`, and `D.WRECK` `NAMES` / `COL` / `START` / `PUFF`.
- [ ] New materials go into `X.sample()`.
- [ ] Nothing here ever hurts the player; traffic is never touched.
- [ ] Ran `--wreck`, `--house`, `python tools/assets.py`, `python -I tools/doc_check.py`.
