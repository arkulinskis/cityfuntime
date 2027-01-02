# Street life: how to add more

Everything that makes the street feel alive sits in five plug-in files. You add an entry to a list; the engines pick it up by themselves.
Each file explains its own format at the top.

| You want | File (`theme/assets/`) | Add | Read by |
|---|---|---|---|
| a phrase or a chat between two people | `cft-street-lines.js` | a string in a list, or a `talks` row | cft-crowd |
| something for people to do | `cft-street-acts.js` | a pose, then an `errands`, `bench`, `habits` or `scenes` row that uses it | cft-crowd |
| a whimsical moment (bubble wrap, piano...) | `cft-street-moments.js` | one block with `start` and `tick` | cft-surprise |
| a costume or an accessory | `cft-street-outfits.js` | one block with `head`, `body`, `hips`, `sleeves` | cft-figures `dressUp` |
| a big animated scene | `cft-show-scenes.js` | [big-scenes.md](big-scenes.md) | cft-show |

How many scenes, outfits and costumes there are at once: `D.TUNE.crowd` (`scenes`, `outfits`, `costumes`). How often silly things
happen: `D.TUNE.whimsy` (one clock, every 2 to 3 minutes; `F.whimBlock()` says why nothing starts now).

## A phrase

1. Put the string in the list where it fits (`greet`, `pass`, `kids`, `when.rain`...). Under 170 characters, kind, a little funny.
2. Record it: `python tools/voice_npcs.py`. Only new lines are rendered.
3. Upload: `python -I C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/media/r2_deploy.py --only=vo/cftnpc2/`
4. `python tools/assets.py`

Two rules: nobody ever notices a figment or a broken building, and people have normal voices (things and creatures make the funny noises).

## An activity

A pose is a function of time that turns joints: `cYawn(u, t, J) { stand(u, t, J); J.AR.x = 2; }`. Every joint starts at zero each frame. <!-- doc-check: skip -->
Then give it a weight: `{ pose: 'cYawn', secs: 6, w: 2 }` in `errands`. A bigger `w` means more often. <!-- doc-check: skip -->

## A moment

`start(e)` puts things in the street with `put(e, mesh, x, z, y)` and returns false when there is no room. `tick(e, dt)` returns true when it
is over. Whatever went in through `put` is cleared up by itself. See it now: `?debug=1`, Surprises.

## An outfit

It is shaped to the body that wears it, so it fits all 41 bodies. `cloth()` follows the body, `lathe()` turns a shape, `strap()` is a band.
`w: 0` keeps it for scenes that ask for it (the wedding dress and the suit).
People with a name have clothes of their own: [cft-clothes](modules/cft-clothes.md).

## A new body

`tools/cast_models/mpfb/crowd_looks.py`: one row (age, skin, hair, clothes), then build, upload the models folder the same way as the voices, and a row in `CROWD_MODELS`.
Only CC0 or CC BY clothes and hair. A CC BY author must be named in the game's Settings (cft-ui.js, next to the map credits).

## Check

- `node tools/street_check.mjs`: names that don't exist, lines that are too long, twice there or not recorded (part of `tools/quick.py`).
- Pictures: `python -I tools/live/game_test.py --streetshots --only=outfits OUTDIR` (also `bodies`, `poses`, `scenes:0-9`, `moments`).
- `--rogues` plays every moment.
