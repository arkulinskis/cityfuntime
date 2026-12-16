# cft-trees.js — `CFTTrees`: the trees and bushes

| | |
|---|---|
| File | `theme/assets/cft-trees.js` |
| Global it exports | `window.CFTTrees = { build }` |
| Who calls it | cft-world.js, once: `CFTTrees.build(THREE, { low: LOW })` |
| Load order | before `cft-world.js` (cft-kit `ALL`) |
| Texture | `leaf-cards.jpg`, made by `tools/tree_leaves.py` (red = brightness, green = cut-out, blue = twig) |

`build` returns `TREE` (every twig), `MID`, `LO` (four `{trunk, crown}` each: broadleaf, linden, spruce, birch) and `BUSH`.
Low quality gets `LO` only. `species(k)` grows the limbs and lists the leaf cards; `tube` draws a limb, `crown` the cards. The
levels share limbs and cards, so a tree keeps its shape when its level changes. Everything is seeded.

cft-world draws `MID` / `LO` per sub-tile and the nearest trees (`PERF.treeR`, at most 80) from one pool in full detail
(`updateNearTrees`); the shader (`leafify`) folds the sub-tile copies of those away, but they still cast the shadows.
Trees can stand outside their sub-tile's rectangle: roads reach past it.
