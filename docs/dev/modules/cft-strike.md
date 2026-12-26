# cft-strike.js — your attack animations and hit effects

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-strike.js` |
| Global exported | `window.CFTStrike = { create, MV, CHAINS, held }` (`held(merge, kind, low, colour)` = the models of the hand items, `HELD`: grip at the origin, pointing along -z, face up; used by `W.propMesh` / `W.shieldMesh`) |
| Attached as | `W.strike` (made inside cft-world.js, so it must load before it) |
| Main callers | cft-world.js `W.swing`, `W.shootPose`, `W.castPose`, `W.launchFoe`, `W.impactIn`; cft-fun.js `F.attack` and `F.atImpact` |
| Tests | `python -I tools/live/game_test.py --strike` (striketest.js), filmstrips `--strikeshots` (strikestrip.js) |

## How it works

- `MV` holds every move as key poses for the trunk, hips, hands and feet; `hit` is the moment of contact.
- `CHAINS` says which moves follow each other per weapon class. Openers replace the first one after a sprint, a jump or a dodge.
- Damage counts on the press, as before; flash, sparks, sound and hit-stop come at contact (`F.atImpact`).
- A press up to 0.22 s early is kept (`BUFFER` in cft-fun.js). A dodge cancels the recovery.
- Two shaders in total: the ribbon and one instanced batch for all effects, compiled by `W.warmUp`. `PERF.fxq` 0 = no rings or sparks.

## Recipes

- **A new weapon:** one line in `CLASS` (and `HEAVY` for a two-handed one). **A new shooter:** one line in `GUNS`.
- **Poses too big or too stiff:** the lean, stance and crouch factors applied once at load.

## Gotchas

- Pressing fast in a test also fires the kept press: count blows by wrapping `W.swing`, not by what `G.attack` returns.
