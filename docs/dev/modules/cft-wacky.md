# cft-wacky.js — ten wacky street events

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-wacky.js` |
| Global exported | `window.CFTWacky = { attach }` |
| Attached as | `G.wacky`, in cft-game.js `startWorld`, after `G.moves` and before `G.aim` |
| Ticked by | cft-game.js `tick` → `M.tick` (rings, notes, shrinking back); cft-fun.js event loop → `M.updateEvent`; cft-world.js `W.frame` → `W.afterLife` (after people and traffic moved) |
| Main callers | cft-fun.js `startEvent` / `updateEvent` / `endEvent` and its random pool (`M.fits`); cft-game.js interaction (`M.interaction`) and speed (`M.speedMul`); cft-ui.js markers (`M.markers`); cft-debug.js "Wacky" buttons |
| Data | ten rows with `wacky: true` in `D.EVENTS`, and `D.WACKY` (cft-content.js): `win`, `xp`, `cap`, `secs`, `goal`, `LINES` |
| Counters | `wacky` (events started), `wackywins` (goals reached). No other saved state |
| Setting | the same switch as the chaos events (`G.allow('chaosEvents')`) |
| Tests | `python -I tools/live/game_test.py --wacky` (wackytest.js: a bot plays every event) |

## The ten

| Id | What happens | What you do |
|---|---|---|
| `wgiant` | you grow to the size of a house | kick traffic, stomp, jump = a shockwave |
| `wlava` | the floor is lava | hop over donut floats and couches (or off things); touching it bounces you up |
| `wbeat` | buildings, trees, cars and people dance on a disco floor | jump or swing when the ring closes |
| `wmafia` | the Pigeon Mafia lands | five baguettes for the Don, or slip him cash (he walks up to you and stands his ground, distances in `DON`; face him and E pays him before any shop door, `M.faced`); else you are flown a street away (jump = wriggle free) |
| `wstrike` | cars stand up on legs and refuse to drive | run underneath to tickle them, bounce on the roof |
| `wbubble` | the street is bubble wrap, the roll goes on ahead of you | run and jump on it; golden bubbles launch you |
| `whand` | a giant gloved hand plays with the city | high fives (swing or jump into it), dodge the poking finger |
| `wkitten` | a house-sized kitten | your camera is the laser pointer: lead it onto yarn |
| `wball` | a runaway meatball | hop on, steer, roll up food, street furniture, people; from 2 m radius also trees |
| `wconga` | a conga line | run past people to collect them, don't cross your own line |

## How one event is built

`EV[id] = { e, foot, short, label, start, tick, after?, hit?, prompt?, marks?, can?, end }`. The event object `ev` (shared
with cft-fun.js) gets `secs`, `goal`, `n`, `tips`, `mine` (objects removed by themselves at the end), `won`.

- `start(ev)` returns false when there is no room; cft-fun then picks another event another time.
- `tick(ev, dt)` runs before the world moves; return true = over. `after(ev, dt)` runs after people, traffic and the player moved.
- `score(ev, k, title, sub)` counts towards the goal and pays the prize once; `tip(ev, n, word)` adds small money, paid at the
  end, at most `D.WACKY.cap` x level.
- It ends early when you drive, black out, a scene starts, or something moves you far away at once.

## World hooks it uses (cft-world.js, made for this)

`W.afterLife(dt)`, `W.standOn(x, z, y)` → height of something to stand on or null, `W.bigK` (your size: camera, steps, no
bumping into cars), `W.sway` (lean x, lean z, base height, stretch of the city's vertices, not the ground), `W.streetMesh(kind)`.

## Recipes

- **Tune:** `D.WACKY.secs` / `goal` / `win`; how often: `w` in `D.EVENTS`.
- **Start one now:** `__cft.fun.startEvent('wlava')`, or the "Wacky" buttons with `?debug=1`.
- **A new one:** a row in `D.EVENTS`, `secs` + `goal`, an `EV` entry, a bot and a twist check in wackytest.js.

## Gotchas

- People only get a new height from cft-world while they walk, so hops go through `hop(q, h)`: taken off in `M.tick`, put back in `afterLife`.
- Car positions are written every frame by the world: change them in `after`, or use `tossCar`.
- `sheet()` (lava, disco, film) reads the ground a few points per frame; it may lag a little behind on a teleport.
- Everything solid uses the city's shared material: never dispose it. Dispose only what `flat`, `sheet` or an event made itself.
- Banners are voiced clips: a changed banner text in `D.EVENTS` needs tools/voice_missions.py again.
