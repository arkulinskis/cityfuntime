# cft-house.js — the house gun and telekinesis: knock buildings into chunks, throw things with your mind

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-house.js` |
| Global exported | `window.CFTHouse = { attach }` |
| Attached as | `G.house = CFTHouse.attach(G, { bump })` in cft-game.js `startWorld`, only `if (G.aim)`, after G.stunt |
| Ticked by | cft-game frame: `G.house.tick(dt, paused \|\| rt.busy)` |
| Destroyed by | cft-game `destroy()` -> `G.house.destroy()` (every building stands again) |
| Data | `D.TUNE.house` (cft-content.js): `recharge`, `rebuild`, `restSecs`, `flySecs`, `chunksMax`, `speed`, `range`, `introPower`, `maxPower`, `tkRange`, `tkThrow`, `tkDmg` |
| State | `save.house.kaiju` (kaijus beaten since the gun was found = its power) |
| Tests | `tools/live/housetest.js` (`python -I tools/live/game_test.py --house`) |

## Responsibilities

- Two tools in the hotbar's section 3 (cft-aim `A.addTool`, `A.toolUse`, `A.toolCount`): 🏠 the house gun and 🌀 telekinesis. They are yours once a MEGA figment (a kaiju) is beaten and its 🏠 crate picked up (`H.onKaiju` from cft-camp `megaDie`, `crateTick`), and during the opening's three minutes (`introPower`). `syncTools` adds or drops them.
- The house gun (`fireHouse`, `targetBuilding`, `shotTick`): one round at the building under the crosshair (or the nearest in front within 35 m). It knocks down that building plus the nearest others up to the gun's power (`power()` = kaijus beaten, up to `maxPower`), then recharges for `recharge` seconds. Figments are not hurt.
- A knocked-down building (`knockDown`): cft-world `W.smashBuilding(b, true)` hides it. Its chunks are boxes whose broken sides use the weird dream texture (`weirdTexture`, `WEIRD`; the outer sides use `wallMat`). The chunks fly, settle, and from `restSecs` float back one by one (`chunkTick`). At `rebuild` seconds `standUp` brings the building back.
- Telekinesis (`tkGrab`, `heldTick`, `tkThrow`, `thrownHits`, `flyingTick`): while you hold left click, the chunk or figment nearest the crosshair floats in front of you. It can't lift MEGAs or bosses. Letting go, or letting go of the aim, throws it where you aim. Whatever it hits takes `tkDmg`. A thrown figment also takes a bump when it lands.
- Minimap markers for the crates (`H.markers`). `H.sample()` gives the shader warm-up one chunk and the round (cft-game warm-up `extra`).

## World support (cft-world.js)

- `W.smashBuilding(b, on)`: a building is a slice of its block's merged walls + roofs. `buildSubSteps` records each building's vertex range (`bRange`, `group.userData.bm`). `hideVerts` folds the slice to one point under the ground, or copies it back. Only that slice is uploaded again (`updateRange`).
- While a building is down (`b.gone`):
  - `collide` and `roofAt` skip it, so the web (`W.rayCast`) finds no wall there.
  - `reHeight` clears it from the height grid and redraws the neighbours.
  - Knocked-down ids live in `downB`, so a block rebuilt meanwhile stays knocked down.
  - Nothing is saved, so a reload brings everything back.
- `W.standingNear(x, z, r)` (standing, built, nearest first) and `W.buildingAt(x, z, r)`. These are not `W.buildingsNear`, which lists every registered building.
- The place and its shop sign stay, so the business still works while the building is down.

## Change checklist

- [ ] New tools go through cft-aim `A.addTool` / `A.toolUse` / `A.toolCount`, not their own keys.
- [ ] Anything that reads building footprints for collisions or roofs checks `b.gone`.
- [ ] New materials go into `H.sample()` so the warm-up compiles them.
- [ ] Ran `--house`, `python tools/assets.py`, `python -I tools/doc_check.py`.
