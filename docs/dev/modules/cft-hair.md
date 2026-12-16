# cft-hair.js — `CFTHair`: twelve crazy hair styles for everyone

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-hair.js` |
| Global it exports | `window.CFTHair = { create }` |
| How it is created | cft-world.js: `HAIR` (all qualities); names in `W.WILD_HAIR` |
| Who calls it | cft-world `wearHair` (built figures and models), cft-ui `U.lookEditor` (the "Crazy hair" row) |
| Load order | after cft-gfx.js, before cft-world.js (cft-kit `ALL`) |
| Test flags | `--people`, `--models` pictures |

## Responsibilities

Makes the hair geometry and chooses a style and colours for a look. Not here: fastening it to a head and the bounce
(cft-world `wearHair`, `syncModels`), the nine plain styles under it (`W.HAIR_STYLES`, cft-world `W.person`).

## Public API

| Name | What it does |
|---|---|
| `STYLES` | the 12 names, in the order of `look.wild` |
| `CROWN` | height of the crown above the head joint the shapes are built round |
| `geo(style, root, tip)` | the geometry, cached per style and colours |
| `pick(look, own)` | `{style, root, tip}` or null; `look.wild`: 0-11 = that style, -1 = none, missing = chosen from the look |

## Internal structure

One builder per style out of tapered spikes, balls and twisted strands, coloured from `root` to `tip`, surface class 7 (hair).

## State

Only the geometry cache. `save.look.wild` keeps the player's choice.

## Flow

`W.person` / `wearModel` -> `wearHair` -> `pick` -> `geo` -> a mesh on the head; `syncModels` swings it on a spring.

## Tunables

The palettes and style shapes in the file. People in hats get a style that grows out under the brim.

## How to test

`python -I tools/live/game_test.py --people OUTDIR`; or phone -> Settings -> Change your look -> Crazy hair.

## How to modify safely

- Add a style at the END of `STYLES` (saved looks store the index).
- Keep a style under about 3,000 triangles: a crowd wears it.

## Review checklist

- [ ] Existing style indexes unchanged.
- [ ] Hats, horns and crowns still have no hair through them.
- [ ] Geometry is cached, not built per person.
