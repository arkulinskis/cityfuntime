# Big scenes: how to add one

The large animated moments of the story: the wedding, the baby, the coronation, the big gig. The scenes are data in
`theme/assets/cft-show-scenes.js`; `cft-show.js` builds the set and moves people and camera; `cft-cine.js` adds the voices, the
subtitles and Skip. A big scene takes the place of a mission's ordinary intro or outro.

## Add one

1. Copy a scene in `cft-show-scenes.js` and give it the key `'mission-id:outro'` (or `:intro`). The top of the file lists every field.
2. `cast` = who is there, `things` = what stands there, `beats` = the shots in order. A beat is silent (`secs`) or carries a line (`line`).
3. Every beat needs a `cam`: from `a` to `b`, looking at `la` (a point or a name), lens `fa` to `fb`.
4. `hour` sets the light for the scene only (18 = golden, 20.2 = dusk). `S.hour()` changes it halfway. The player's clock does not move.
5. Record: `python tools/voice_missions.py`, upload (the same command as in [street-life.md](street-life.md) with `--only=vo/cft/`), then `python tools/assets.py`.

Good to know: tall hair blocks a camera behind the front row, so keep close shots between the speaker and the guests. Heads are
about 1.35 m up. `wear: 'wedding'` gives a white dress or a black suit, `who: 'me'` makes a double of you (the golden statue).

## A set in the sky, words that depend on your life

`sky: 46` puts the set 46 m above the street you stand in: it needs no free ground. `plan(G, mode)` returns `lines`, `beats`, `setup`, `tick` when
the scene opens; `all` lists every line it could say (for the voices), `who` = who speaks when there is no mission. `S.mesh(name, mesh, [x, z, y])`
adds something ready-made. Example: `needs:scene` (Max and the five floors).

## When it can't play

The set needs a flat, empty circle (`r` metres) within 70 m: no street, building or tree, and no bush if there is a choice. Without one,
or if something breaks while building, the mission's ordinary scene plays. The player goes to the set and comes back to the same spot.

## Check

- `node tools/street_check.mjs`: poses, props, shapes, moods, a beat without a camera, a line nobody says.
- `python -I tools/live/game_test.py --showshots --only=c8-wedding OUTDIR`: two pictures of every beat. `CFT_PREF=bf` = Sam is a man.
- `--cine` builds, runs and closes every scene. In the game: `?debug=1`, Big scenes.
