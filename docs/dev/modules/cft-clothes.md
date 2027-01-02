# cft-clothes.js, cft-cast-outfits.js: clothes of their own for everybody with a name

## At a glance

| | |
|---|---|
| Files | `theme/assets/cft-clothes.js` (the tailor: how to sew), `theme/assets/cft-cast-outfits.js` (the list: who wears what) |
| Globals | `window.CFTClothes = { create, FABRICS, MARKED }`, `window.CFTCastOutfits()` |
| How it is created | cft-figures.js, as `W.tailor` |
| Who calls it | cft-figures `castModel` (`heal`), `wearModel` (`wear`), skates (`boots`); cft-game `castLook` and `G.bossObj`, cft-story `castObj` (`style`) |
| Test | `--outfits`; pictures `tools/live/cast_shots.py`; `?nooutfits=1` = without them |

## What it does

1. **The symbol goes** (`heal`). The free clothes of 22 bodies had the same round logo baked into their picture. It is painted
   out when the model loads; some townspeople get a small motif instead (`MARKED`: which body, where, which motif). The files on
   R2 are as they were.
2. **Dye** (`dye`): the top, legs, shoes and sleeves the body already has get another colour and a fabric. Costs no draw call.
   `'off'` takes a part away when sewn clothes cover it. Trouser legs end inside the boots (`boots`).
3. **Sewn clothes** (`make(g, b, body)`): coats, aprons, collars, pockets, bags. Everything of one person is one mesh, all share
   one material (the tinted villains have a copy). A light cut is made with the person, the fine one when somebody comes near.

## The crews

`'crew:' + id` (`D.CREWS`) = what that crew's boss wears, at the end of cft-cast-outfits.js. The boss is the only person a crew has: on the
block, in the chase, and in the portraits made from that figure. Their colour is the one on the posters. They have helpers of their own <!-- doc-check: skip -->
(`spot` `leaf` `ruff` `brush` `donut` `digits` `walkOn`) and sew with `thrift(g)`: fewer corners in small round things, to stay under the limit.
Pictures: `cast_shots.py OUTDIR --ids=crews --views=front,back,bust,bustback`. Text and figures on cloth: a larger angle is to the viewer's left. <!-- doc-check: skip -->

## An outfit

`id: { dye, look, make(g, b) { ... } }` in cft-cast-outfits.js; `id` = the one in `D.CAST` (or `crew:latte`). An id that isn't in the city is skipped. <!-- doc-check: skip -->

- `b` has heights in metres: `b.hip` `b.waist` `b.bust` `b.pit` `b.top` `b.knee`. Angles go round the body, 0 = front.
- `g.wrap` (round the trunk), `g.skirt`, `g.sleeve`, `g.leg`, `g.pants`, `g.collar`, `g.lapels`, `g.patch` (pocket), `g.limbPatch` (on an
  arm or leg), `g.band`, `g.cord`, `g.buttons`, `g.blob`, `g.turned`. `jacket()` in the list file does a whole coat.
- `off` = how far from the skin, `k` = how loosely it hangs, `g.s.coat` = on top of the coat.
- `look` = what the simple figure wears on low quality.

Traps: a small number to a broken power is NaN when it dips under 0, so put `max(0, ...)` round it. Arms hang right beside the trunk: a coat <!-- doc-check: skip -->
must never take its bones from the arm next to it (`M.near` takes care of that), else it tears when they cheer.

A costume (`look.outfit`, the wedding) always wins over these clothes.
