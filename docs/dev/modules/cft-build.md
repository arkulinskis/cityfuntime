# cft-build.js — building: scrap, pieces, gadgets, the rooftop base, the storm siren

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-build.js` |
| Global exported | `window.CFTBuild = { attach }` |
| Attached as | `G.build = CFTBuild.attach(G, { bump, bumpTo, spawnPickup })` in cft-game.js `startWorld`, after G.house |
| Ticked by | cft-game frame: `G.build.tick(dt, paused \|\| rt.busy)` |
| Destroyed by | cft-game `destroy()` -> `G.build.destroy()` |
| Data | `D.TUNE.build` (numbers), `D.BUILD` (`MATS`, `TABS`, `PIECES`, `DRIVERS`) |
| State | `save.build` `{mats, base: {lat, lon, a, p: [[kind, x, y, z, angle]]}, day, best, tips}`; counters `scrap`, `built`, `built_<kind>`, `buildheight`, `flung`, `cannoned`, `raids`, `raidbest` |
| Tests | `tools/live/buildtest.js` (`python -I tools/live/game_test.py --build`) |

## How it fits together

- **Scrap:** `W.onSmash` (street furniture, cars), `B.onWreck` (buildings), `B.onKill` (figments) call `gain`.
- **Build mode** (`B.toggle`, C or 🔨): cft-ui sends keys to `B.key`, clicks to `B.place` / `B.remove`; the wheel wraps `W.onWheel`. `target()` works out the ghost every frame: grid (`frame`: the pieces already there, else the nearest building's angle), height, and `why` it doesn't fit.
- **Pieces** are plain records drawn as one InstancedMesh per part (`SHAPES`, `drawAll`); parts named `<kind>_t` move. Décor from the street layer uses `W.decorMesh`.
- **The world meets them through `W.plats`** (`plat.floor` to stand on, `plat.push` to bump into, `plat.top` for climbing over an edge) and `W.trafficBlock`; ramps join `W.ramps`, so cars jump off them.
- **Figments** (`B.lure`, called in the cft-fun monster loop): the siren first (raids), then a decoy, then anything solid in the way, which they `chew`. MEGAs `B.trample`.
- **The base:** the 🏴 flag claims a roof (`plantFlag`). Its pieces are saved as offsets from the flag and rebuilt by `loadBase` when that roof is there. `B.isBase` protects the building in cft-wreck.
- **The storm siren:** `startRaid`, `wave`, `raidTick`, `endRaid`. Its level is `save.build.best` + 1.

## Change checklist

- [ ] A new piece: a row in `D.BUILD.PIECES`, a shape in `SHAPES`, and a case in `gadgetTick` if it does something.
- [ ] Damage goes through `F.hitMonster` with `lvlMul()`.
- [ ] Ran `--build`, `python tools/assets.py`, `python -I tools/doc_check.py`.
