# Water (ponds, lakes, rivers): `theme/assets/cft-water.js`

Since 2026-12-28. The user: "render much more realistic water. the little ponds and lakes look not realistic".

What was wrong: the water was painted cobalt, draped over the hill like a lawn (3 m higher in the middle), with ring-shaped
"caustics", ruled edges and trees growing in it.

| Part | Where | What it does |
|---|---|---|
| One level per pond | `create().add`, `level`, `node` (cft-water); `waterTile`, `node` (cft-world) | Pieces that touch are one body, also over map tiles. Level = the 30th percentile of the elevation in it. Ground nodes inside sit on it, three rings round it come down as a bank (`BANK`). A big water that falls more than 6 m follows its bed (`falls`) The bank is seven rings of grid nodes (`BANK` at most, `FOOT` at least), so on a steep hillside it is a slope, not a wall; a node in the banks of two waters obeys both, or lies halfway |
| Metres to the shore | `shore`, `onCut`; `Geo.waterPoly` (cft-world) | Per vertex in `guv.x`, body size 0..1 in `guv.y`. Tile cuts and halves that touch are not shores |
| Waves | `WAVES` | 12 directional sines of unrelated lengths, bent by noise, ruffled in wind patches (`wRuf`); waves smaller than a pixel become roughness. The mirror pass in cft-post.js uses the same function |
| Colour | `COLOR` | Bed photo seen through the bent ray, dimmed per colour by the metres of water (Beer-Lambert), plus the water's own murk. Uneven muddy edge, faint caustics in the shallows only |
| Mirror | `wetify` alpha (cft-world), `SSR_FS` (cft-post) | 2% looking down, a mirror far off. Alpha goes in steps of 1/64, half a step more on water: that is how cft-post knows it is water |
| Reeds, lilies, grass over the bank | `layDecor`, DECOR `reeds` / `lilies`, `buildSubSteps` | In patches along the shore. Garden decor and trees keep out of the water |

Low quality: level water, coloured by depth per vertex, no waves, no plants.

Pictures: `CFT_GPU=1 VIEWS=eye,down,night python -I tools/live/water_shots.py castors,fontaine OUTDIR`. Its INFO line must say
`dry: 0` (no land standing in the water) and `seam: 0` (no shore in the middle of a pond).

Read for it: Arycama "Physically plausible simplified water shading", GPU Gems 1 chapter 1, the OpenMW water shader, tuxalin/water-shader,
Codrops Water Shader Lab.
