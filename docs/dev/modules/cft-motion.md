# cft-motion.js (`CFTMotion`)

How movement feels, since 2026-12-29. Layers on top of the poses of cft-figures; nothing here decides where anybody is.

| Part | What it does | Called from |
| --- | --- | --- |
| `clock(ms)` | a steady frame time: near the usual one it returns the usual one and pays the difference back | cft-game `frame()` |
| `M.rise` | kerbs and steps: the body and camera glide up, the feet are there at once | cft-world, player and passers-by |
| `M.shake` | a jolt as a decaying swing | cft-world camera |
| `M.air`, `M.land` | poses in the air, a landing that sinks and comes back | cft-figures |
| `M.move` | hips against shoulders, bent back at speed, the sideways stop, trailing arms, breathing | cft-figures `W.animate` |
| `M.gaze` | the head follows who is near | cft-world `gazeAt` |
| `M.idle` | after about 8 s alone: yawn, stretch, hands on hips, look at the time | cft-world |
| `M.gait` | a passer-by's own way of moving | cft-figures `skatePose` |

Things to know
- Loaded after cft-crowd (its poses are used by `M.idle`); `W.motion` exists before CFTFigures is created.
- `player.rise` is visual only: never use it for collisions.
- With the system setting "reduce motion" the swinging parts stay off.
- The freezes: people and cars are built on alternate frames, the street plan yields between roads, and shaders and first portraits are made while loading. New kinds of people belong in the warm-up (`drawAll` in cft-world).
- Shaky checks, the same with and without this file: "nose-on into a wall" in --stunt depends on the wall it picks (about 1 in 4).
