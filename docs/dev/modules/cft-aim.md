# cft-aim.js: `G.aim`, your hand (left), aiming (right), scroll, the weapon wheel, web (R), extinguisher (Q), rainbow guides

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-aim.js` (global `CFTAim`) |
| Attached | cft-game.js, after `G.camp` and `G.chaos`: `G.aim` |
| State | `save.aim`: `slot`, `last` (the group aiming fires), `elem`, `tool`, `gun`, `off` ({id: 1} = left at home in Settings) |
| Knobs | `D.TUNE.aim` (range, web*, guide*) |
| Tests | `--aim` (tools/live/aimtest.js), `--moves`, `--balance`; pictures `--aimshots OUTDIR` |

## Controls (2026-12-26)

| Input | Does | Function |
|---|---|---|
| Left click | hits with your close weapon, always | `A.main(down)` |
| Right held | aim: over the shoulder, the only time the crosshair shows; the left click now fires the distance thing (out of ammo or tokens = a bonk, `dry`) | `A.setAim`, `A.focus`, `A.far` |
| Scroll | the next distance weapon, element or power you carry; one notch = one step (`D.TUNE.aim.wheelGap`) | `W.onWheel`, `A.cycle(dir)` |
| 2, 3, 4 | jump to distance weapons, elements, powers; again = the next one | `A.select(k)` |
| Middle held (or 1) | the weapon wheel: close weapons in a ring, time slows, let go to take one | `A.wheel(open, cancel)` |
| R held / Q held | the web / the extinguisher | `A.smart(down, 'web' \| 'foam')`, `smartLook(only)` |
| L, or phone → Settings | which distance weapons, elements and powers are in the scroll | `U.loadout`, `A.everything(sec)`, `A.carry(id, on)` |
| Touch | ⇄ opens the picker with all four groups, the big button uses what you chose, 🕸️ is web or extinguisher, whichever you point at | `A.showPick(true)`, `A.quick(down)`, `A.smart(down)` |

Ctrl + scroll zooms the camera. There is no block button and no shield any more (G / 💨 = dodge, cft-world.js `W.dodgeNow`).

## How it works

- `st()` keeps the choice honest: with a mouse `slot` is `'hand'` unless you aim, then it is `last`. `A.section()`/`A.slot()` say what a
  left click does now, `A.far()` what it does while aiming.
- `A.items(sec)` lists what you carry in a group (`A.everything(sec)` also what you left at home), `A.groups()` the groups that have something in them. Distance weapons are
  sorted by how they fly (`D.PATHS`: straight, lobbed, ...).
- **Hook or web** (Settings > Playing, `save.settings.swing` = `'web'` or nothing; `A.rig()`, `A.setRig(id)`, `A.webbing()`; 2027-01-01, the user: the
  hook is better between Montréal's short buildings, the web more fun between tall ones). The hook is the default.
- **Where it lands**: `smartLook`: what is under the (invisible) crosshair; else the wall nearest to it, in rings round it (`T.webRing`, in
  radians). No side goes first; A / D only break a tie. A wall at your back tips the camera down: then the search starts level.
- **The hook** (`shootWeb`, `strandTick`): a rope flies there, holds on to the building and reels you in (`W.tether` in cft-world.js
  `updatePlayer`). Letting go of the key cuts it at once (`letGo` → `W.webLetGo`): you keep your speed plus a small lift.
- **The web** only ever swings you, also from standing still, in mid-flight or out of a fall; it never pulls you to a wall. `swingSpot` finds
  the place to hang from: the wall under the crosshair, else the side you look towards; only straight down a street do the sides take
  turns. Nothing there = a miss. `W.tether = {swing: true, L, ...}`; the pendulum is cft-world `swingTick`; while R stays down this file's
  `swingTick` throws the next one. Numbers: `D.TUNE.aim.swing`. Bumps `webpulls`, `webswings`.
- **The crosshair**: only while aiming. The 🕸️ button lights up when a wall or figment is in reach, 🧯 when you look at a fire (`lampTick`).
  Nothing here works during the opening nightmare (`dreaming`). `W.aimPoint` is what everything that flies aims at.
- **Rainbow guides** (`scanTick`, `guideTo`): the first time a figment, MEGA, weird creature or missing Dex animal comes
  near, chevrons run along the ground to it (`W.guide`).
- **Shooters lying around town**: `D.TUNE.aim.gunDrops`.

## Change it safely

- A new distance weapon only needs its `D.ITEMS` entry and a `D.PATHS` kind; it shows up in the picker by itself.
- In tests the mouse is not locked: call `A.main(true)` / `A.main(false)` and `A.smart(...)` directly; to fire, `A.setAim(true)` first.
