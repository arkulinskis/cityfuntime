# cft-streets.js: where pavements, kerbs and roads meet

Added 2026-12-16 (the user, with a close-up of a sidewalk end: "weird gaps and shapes. As if the sidewalks don't have end caps").

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-streets.js` (plain JavaScript, 2D geometry in metres, no three.js, no DOM) |
| Global | `CFTStreets` = `{ plan, planSteps, minus, inside, area, net, wayLine }` |
| Loaded | after `cft-addr.js`, before `cft-world.js` (`ALL` in cft-kit.js, `ENGINE` in `tools/live/harness.py`, a `cft-asset` meta tag) |
| Used by | cft-world `streetPlanSteps` (collects the roads of a sub-tile and its neighbours), drawn by `layPavements` |
| Tests | `node tools/testing/streets_test.js` (offline, in check.py): every edge of the paving has a kerb or a wall, no wall stands alone |

## What it replaced

Each street laid 5 m pavement rectangles and dropped a whole rectangle when its middle touched any road or path. Mapped
footpaths counted, so streets with mapped sidewalks lost their pavement and kerb, and cut ends had nothing to close them.

## How `plan(roads, opts)` works

1. **cut** = the surface of streets with cars: a rectangle per segment, a round joint outside each bend, a round end no
   wider than the street it joins. Bridges cut only where the deck is within 0.35 m of the ground.
2. **pave** = a band on both sides of every paved street (not service roads or tracks), joints and dead ends included, plus
   footpath pieces within 2.2 m of a pavement: they are raised to its level (`raised` keys `road:segment:piece`, skipped by buildSub).
3. **kerbs** = the stretches of any `cut` edge with paving just outside (`EPS`, 2 cm) and no other street there.
4. **fillets** = where two kerb lines meet in a corner that sticks out: a circle of 3 m (3.6 m on big streets, 1.1 m at
   driveways), filled with asphalt and edged with kerb.
5. **tops** = pave minus cut (convex clipping, `minus`); **backs** = the pave edges with nothing outside: a low wall and a verge.

Only roads marked `own` are returned; their neighbours are there so both sides of a sub-tile border agree.

## Things to know

- The shapes that cut the paving are coarser and up to 19 cm larger than the kerb line: the kerb's 22 cm top hides the difference.
- `opts.surfaces` returns early with what feet need (raised footpaths, joints), used at registration when a bridge is near.
- Footing must match the drawing: `streetPlanSteps` writes the same shapes to `pchunks`, `cchunks` and `lchunks`.
- Low quality has no pavements and never calls this.
- Cost: about 40 ms per sub-tile in node; ground triangles about 1.8x the old count (most of it paving that was missing).

## Sliced planning (2026-12-18)

`planSteps(roads, opts)` is `plan` as a generator: with `opts.due` (a function that says the frame's time is up) it stops
(`yield`) at the top of its big loops, so cft-world can spread one sub-tile's streets over several frames
(`streetPlanSteps`). `plan(roads, opts)` runs it to the end and returns the same object as before.

## The way along the streets (2026-12-25, toxic round 3)

`net()` = the streets and paths as one graph; it lives beside `plan` and shares nothing with it. `add(roads)` cuts every street where
it meets another (the tiles drop the shared point of straight streets), bridges join only at their ends. `find(a, b, o)` is A* with
street kinds as weights (`WAY_CAR`, `WAY_FOOT`) and a little extra per turn. Both are generators, so the caller spreads them over frames; one search
at a time (a second one ends the first, which then returns null). `course(x, z, o)` lays race checkpoints, each in sight of the one
before, for at most `o.ms` (9). `wayLine(pts, o)` keeps the corners and moves the line onto your pavement on foot.
Measured on the Plateau (9,265 pieces, 10,174 nodes): laying it all about 100 frames of 1 ms; a search 0.5 ms on average, 2.8 ms at most
in all, in slices of about 1 ms; a race 0.4-1 ms on average.
