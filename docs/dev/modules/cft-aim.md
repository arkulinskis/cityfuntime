# cft-aim.js: `G.aim`, one choice (scroll), one smart hand (middle click), the sight, the web, rainbow guides

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-aim.js` (global `CFTAim`) |
| Attached | cft-game.js, after `G.camp` and `G.chaos`: `G.aim` |
| State | `save.aim`: the chosen group and the chosen thing per group, `v: 2` (older saves are moved over) |
| Knobs | `D.TUNE.aim` (range, web*, guide*) |
| Tests | `--aim` (tools/live/aimtest.js), `--moves`, `--balance`; pictures `--aimshots OUTDIR` |

## Controls (2026-12-26)

| Input | Does | Function |
|---|---|---|
| Scroll wheel | walks through everything you own, in four groups: ✊ close, 🎯 distance, 🔮 elements, 🌀 powers | `A.cycle(dir)` |
| 1 to 4 | jump to a group; again = its next thing | `A.select(k)` |
| Left click / big button | uses what is chosen; out of ammo or tokens = a bonk instead (`dry`) | `A.main(down)` |
| Right held | focus: over the shoulder, exact aim; with a close weapon chosen, left fires your last distance thing | `A.setAim`, `A.focus`, `A.far` |
| Middle or R / 🕸️ | the smart hand: a wall = the web while held, a fire = the extinguisher, a figment = webbed | `A.smart(down)`, `smartLook` |
| ⇄ (touch) | opens the picker; tap a big icon | `A.showPick(true)`, `A.choose(sec, id)` |

Ctrl + scroll zooms the camera. There is no block button and no shield any more (G / 💨 = dodge, cft-world.js `W.dodgeNow`).

## How it works

- `A.items(sec)` lists what you own in a group, `A.groups()` the groups that have something in them. Distance weapons are
  sorted by how they fly (`D.PATHS`: straight, lobbed, ...).
- **The web** (`shootWeb`, `strandTick`, `wallAhead`): a strand flies to the crosshair, sticks to a building and reels you in
  (`W.tether` in cft-world.js `updatePlayer`). Letting go of the key cuts it at once (`letGo` → `W.webLetGo`): you keep
  your speed plus a small lift, and you can shoot the next one in the air.
- **The sight**: a small dot always, the full crosshair while focusing. `W.aimPoint` is what everything that flies aims at.
- **Rainbow guides** (`scanTick`, `guideTo`): the first time a figment, MEGA, weird creature or missing Dex animal comes
  near, chevrons run along the ground to it (`W.guide`).
- **Shooters lying around town**: `D.TUNE.aim.gunDrops`.

## Change it safely

- A new distance weapon only needs its `D.ITEMS` entry and a `D.PATHS` kind; it shows up in the picker by itself.
- In tests the mouse is not locked: call `A.main(true)` / `A.main(false)` and `A.smart(...)` directly.
