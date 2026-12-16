# cft-air.js — `CFTAir`: dust motes, fog banks, kicked-up puffs and headlamp beams

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-air.js` (one factory, GLSL strings) |
| Global it exports | `window.CFTAir = { create }` |
| How it is created | cft-world.js, next to the rain: `AIR`, also `W.air`; null on low quality or without `W.gfx` |
| Who calls it | cft-world only: `updateAir` (every frame), `wheelDust`, `dressCar` (beams), `W.setClock` (`haze`) |
| Load order | after cft-gfx.js, before cft-world.js (cft-kit `ALL`) |
| Test flags | `--gfx` pictures; no logic tests |

## Responsibilities

Everything that floats: specks of dust round you, low fog drifting down the street, what tyres, feet and landings stir up,
steam from manhole covers, and the light headlamps throw on the road. Not here: rain (cft-world `rainFall`), the distance
fog (`scene.fog`, cft-world `W.setClock`), bloom (cft-post).

## Public API

| Name | What it does |
|---|---|
| `puff(x, y, z, o)` | `o.n` puffs at a point: `size`, `grow`, `life`, `up`, `spread`, `vx`, `vz`, `col`, `a` |
| `beam(w, l)` | a mesh to hang on a car's nose (shared material; brightness follows the night) |
| `haze(hour, rain, day)` | how misty it is, 0..1: dawn, night, rain, and some days start in thick fog |
| `tick(dt, e)` | moves and lights everything |
| `state` | `{haze, motes, banks, puffs}` for tests |
| `dispose()` | removes the layers |

## Internal structure

Four layers, one draw call each: motes (`Points` wrapped in a 22 m box round the camera), fog banks (instanced cards in a
120 m wrapped square), kicked puffs (a ring buffer drawn as `Points`), beams (one plane per car).

## State

`K` = the puff ring buffer (320, 160 on Medium), `slots` = the fog banks' places. Nothing is saved.

## Flow

`W.frame` -> `updateAir` -> footsteps, landings, steam -> `AIR.tick`. Cars call `wheelDust` from their own update.

## Tunables

In the file: `MN`, `FN`, `KN` (counts), `FB` (fog square), the strengths in `tick`. Dust is hidden while it rains.

## How to test

`python -I tools/live/game_test.py --gfx OUTDIR`; `W.wetMode = 'dry'` shows the dust (the drizzle takes some seconds to stop).

## How to modify safely

- **Never write `smoothstep(high, low, x)`**: reversed edges are undefined in GLSL and come out as 0 on some cards, so the
  layer is silently invisible. Write `1.0 - smoothstep(low, high, x)`.
- **Never `pow` a number that can be negative** (NaN): the bloom spreads one bad pixel into a black octagon. Use `q * q`.
- Values are linear light before cft-post's grade: an alpha that looks strong on paper (0.3) is nearly invisible at night.

## Review checklist

- [ ] Both rules above hold in every new shader line.
- [ ] Null on Low: every `AIR.` call in cft-world is guarded.
- [ ] New layers are removed in `dispose` and cost one draw call.
