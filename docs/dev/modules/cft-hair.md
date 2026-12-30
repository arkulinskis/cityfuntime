# cft-hair.js — `CFTHair`: eighteen crazy hairdos for everyone

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-hair.js` |
| Global it exports | `window.CFTHair = { create, STYLES }` |
| How it is created | cft-world.js: `HAIR` (all qualities); names in `W.WILD_HAIR`, dye modes in `W.HAIR_DYE` |
| Who calls it | cft-world `wearHair` (built figures and models) and `hairify` (the material), cft-ui `U.lookEditor` (the "Crazy hair", "Hair dye" and "Dyed how" rows) |
| Load order | after cft-gfx.js, before cft-world.js (cft-kit `ALL`) |
| Test flags | `--people`, `--models` pictures |

## Responsibilities

Makes the hair geometry, paints the strand texture, chooses a style and colours for a look. Not here: the material
(cft-world `hairify`), fastening it to a head (`headFit`, `wearHair`), the movement (`hairBend`, `hairSpring`), the nine
plain styles (`W.HAIR_STYLES`; a crazy hairdo replaces them, except under a hat).

The rule (2026-12-24, "it looks like sticks"): **the surface is realistic, the silhouette is silly.** A hairdo is an opaque
sculpted under-volume, layers of wide flat ribbon locks over it whose tips are cut out by an alpha test, normals that lean
out from the volume, dark roots. Never a bare tapered spike, never a gap to the skull.

**It grows out of the head** (2026-12-29, "they look dissociated with the head"). Under a hairdo the model's own hair is gone:
cft-figures `bareHead` (townspeople: every triangle in the hair quarter of the picture) or `bareCast` (characters with a name: the
hair mesh), and `headFit` measures the skull without it. The picture was made for this: `tools/cast_models/build.py --bare` takes the
old hair's baked shadow off the face and the shirt and paints a cropped scalp in the person's hair colour down to the same hairline
as `LOW_EDGE`. A new style starts at `hairline(az)` close to the skull (1.0 to 1.2) and only gets wide further up; a style that
begins wide sits there like a hat.

## Public API

| Name | What it does |
|---|---|
| `STYLES` | the 18 names, in the order of `look.wild` |
| `MODES` | how the dye sits: balayage, streaks, dip-dye, all of it, rainbow, sun-kissed (the order of `look.dyeM`) |
| `CROWN`, `RX`, `RZ` | the skull the shapes are built round (origin = eye level, mid-head) |
| `texture(low)` | the strand atlas, one canvas texture for everyone (2048 x 1024; low: 1024 x 1024) |
| `geo(style, root, tip, {mode, cover, lo})` | the geometry, cached; `cover` = grows out from under a hat, `lo` = the light version |
| `pick(look, own, shirt)` | `{style, root, tip, mode, cover}` or null; `look.wild`: 0-17 = that style, -1 = none, missing = from the look; `look.dye` = a colour, -1 = no dye; `shirt` = the top's colour: two dyes in three go with it (`goesWith`) |

## Internal structure

- `paintAtlas`: 8 columns: 0-2 locks with frayed tips, 3 loose hairs, 4 strands all over (tiles), 5 a wavy lock, 6 tight curls
  (upper half tiles, below four tufts), 7 plain. R = brightness, G = cut-out, B = shifts the highlight.
- `Maker`: `ribbon` (a lock), `shell` (a skin), `tube`, `cap` (hair on the skull), `edge` (loose hairs at the hairline),
  `fuzz` (tufts on a surface), `braid`, `scrunchie`, `ball` / `bar` (things that are not hair: pass `hex`). `vert` keeps
  everything off the eyes (`faceY`).
- `MAKE`: one builder per style. `DYE`: one function per mode.
- Attributes: `ht` strand direction; `hw` = swing with the hairdo, the lock's loose tip, its beat, what it is (1 combed,
  0.5 frizz, 0 not hair); `mk` 7 = hair, 9 = plastic. Colours of one style share everything but `color`.

## State

Only the caches. `save.look.wild`, `.dye` and `.dyeM` keep the player's choice.

## Flow

`W.person` / `wearModel` -> `headFit` (models: once per model) -> `wearHair` -> `pick` -> `geo` -> a mesh with `MAT.hair`.
`syncModels`: your own hair and everybody's within 12 m bends (`hairBend`, each with its own copy of the material, freed in
`removeObj`), further off it leans (`hairSpring`); beyond `PERF.modelLoR` the light version is worn.

## Tunables

Shapes and palettes in the file: `NATURAL` roots, `SOFT` dyes for passers-by, `DYES` the loud ones (one in seven).

## How to test

`python -I tools/live/game_test.py --people OUTDIR`; or phone -> Settings -> Change your look -> Style / Wild hair.

## How to modify safely

- Add a wild style at the END of `STYLES`, and its maker in `MAKE` right before the plain ones (saved looks store the index).
- `PLAIN` (Short, Long, ... Side part) are the player's own cuts: `MAKE[STYLES.length + look.style]`, chosen in `pick` when
  `look.me` and no `look.wild`. Passers-by never get one. `SKIN` as a `hex` = the wearer's skin (a bald crown).
- `H.beard(face, z0, root, tip, lo)`: a full beard on a measured face (cft-world `headFit` -> `fit.face`, `meBeard`).
- Keep a style under about 6,000 triangles near and 1,500 light (`geo(...).index.count / 3`): a crowd wears it.
- Front faces must look outward: the shader darkens the back of a lock.
- No texture per person, no blending.

## Review checklist

- [ ] Existing style indexes unchanged.
- [ ] Hats, horns and crowns still have no hair through them; eyes and mouth are clear.
- [ ] Geometry is cached, not built per person, and never disposed.
