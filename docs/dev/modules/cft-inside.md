# cft-inside.js: `G.inside`, rooms inside buildings (2026-12-29)

A room has its own three.js scene and camera. While you are in it `G.frame` draws the room and nothing else: the city, its clock and
everybody in it wait. First room: the cinema (cft-cinema.js).

| What | How |
|---|---|
| Go in | `const result = await G.inside.enter(room)`: fades out, `room.build(kit)`, waits for `room.ready()` (at most a few seconds), fades in |
| Go out | `G.inside.leave()` -> `room.stop()`, fade, `room.close()`, everything in the scene is freed, the promise gives `room.result` |
| `room` | `{ name, html (its buttons), cls, build(kit), tick(dt), ready(), key(event), stop(), close(), result }`; `key` returns true when it used the key |
| `kit` | `{ THREE, scene, camera, el (HTML layer), cover, parts(), rbox(), canvasTex(), me(), seat(fig, x, y, z, yaw) }` |
| You | `kit.me()` borrows your real body (clothes and all) and gives it back on the way out |
| People | `W.person` / `G.makeCastObj` figures, put in place with `kit.seat`; `W.syncOne` moves their models |
| Light | bring your own lights; `W.insideLights(true)` switches off the city's fog, light and shadow settings while the room is drawn |
| Colours | the game draws in display colours: a picture or a video on a MeshBasicMaterial shows exactly as it is |

Tests: `G.inside.quick = true` skips the fades. Suite: `--cinema`.

## cft-home.js: your homes (2026-12-30)

`G.home.enter(home)` opens the room of a home (a row of `save.homes`, see `homes()` in cft-game.js). One room per `D.APARTMENTS` tier.

- `DATA.rooms`: size, floor, wall, colours, windows, where the TV and the painting are.
- `PLAN()`: where each thing stands. `THINGS(k)`: how it is built and what E does (`spot`), what you bump into (`solid`).
- New furniture: a row in `D.ITEMS` (type `furniture`), a place in `PLAN`, a function in `THINGS`. `--home` checks that every thing can be reached.
- `collection()`: frames for gear and rides, film posters, a flag per block you own. `family()`: who is at home.
- `daily(key, happy, energy)`: a thing cheers you up once a day (`save.homeFun`).
- A mission that waits for a night: the bed leaves the room first and `G.sleep()` runs in the street, so the mission can go on.

Where home is: `spotOfHome` keeps the answer only when the streets there are loaded. Before 2026-12-30 it kept the first answer, a street up to 160 m off.
