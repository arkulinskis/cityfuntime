# cft-cape.js — the jacket that opens into wings when you glide

## At a glance

| | |
|---|---|
| File | `theme/assets/cft-cape.js` |
| Global exported | `window.CFTCape = { create }` |
| Attached as | `W.cape` (made inside cft-world.js) |
| Inputs | `W.glide` (set every frame by cft-wild.js), `W.capeWorn` (cft-chaos.js: the shop's glider jacket) |
| State | `W.fly`: `k` how open (a spring), `pitch`, `roll`, `flare` |
| Tests | `--wild` (wildtest.js), pictures `--capeshots` |

## How it works

Two scalloped panels run from the arm joints to the ankles, with ribs and a bright lining. The colour comes from your own
top. It works on the built figure and on the realistic models, because both use the same joints. `W.onGlide` plays the whoomp.
The camera pulls back while it is open.

The shop item keeps its id `glidebrella` (saves use it) and is called Swoop Jacket.
