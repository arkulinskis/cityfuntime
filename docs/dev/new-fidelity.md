# The new-fidelity round (2026-12-31)

The user's wishes after hours of play, split into work packages. Each one is built on its own branch `nf/<key>` and merged into
`new-fidelity`, which the user tests by hand.

| Key | Wish | Owns |
|---|---|---|
| foes1 | New figments from level 210 to 300, uncovered one after the other like before; the ladder, colours, sizes and balance up to level 400 | cft-foes.js, cft-foes-mid.js, tools/figments_mid.py |
| foes2 | New figments from level 310 to 400 | cft-foes-late.js, tools/figments_late.py |
| houses | The triangle under slanted roofs gets brick, wood and windows; house meets street naturally; better front steps from all sides | cft-world.js building meshes, cft-gfx.js wall shaders |
| street | More detail on every object on the pavement (bags, mailboxes, flower beds...); storm drains that look real | cft-world.js props, tools/models_street.py |
| windows | Richer window displays in shops | cft-gfx.js `SHOP_WIN` |
| faces | Smooth faces, also while emoting; edge smoothing (anti-aliasing) as a setting | cft-faces.js, cft-figures.js, cft-post.js, the graphics panel |
| weird | Weird things much more often, repeats allowed, and more to play with (like the bubble wrap and the giant finger) | cft-wacky.js, cft-surprise.js, cft-street-moments.js, `D.TUNE.whimsy` |
| club | Dance clubs around the city: walk in, dance with falling arrows; a voiced mission shows the player they exist | cft-club.js, cft-club-data.js |
| base | A shopkeeper's bonk costs 30% of your health; notifications on the left, as wide as the ticket; more people on the street; merging | cft-fun.js `updateChasers`, app.css, `D.TUNE.world` |
| taxman | The Tax Man: a boss fight for every million earned; ridiculously strong, cool attacks, deranged sentences; losing costs half your money and you are really shown it | cft-taxman.js, cft-taxman-data.js |
