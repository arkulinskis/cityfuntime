# Villain models, 2026-12-31

The user: "I liked the visual upgrades to characters, keep that going for those that are not done yet. Include the villains we first made
that were low poly. Nothing should be balls and squares, it should all be nicely modeled." Branch `villain-stories`. One agent per row, one
worktree each (`../cityfuntime-vs-<key>`, branch `vs/<key>`). Read docs/dev/models.md and docs/dev/boss-models.md ("Bosses" and "The bar") first;
the best examples to copy from are tools/models_boss3.py / boss3_kit.py and tools/models_boss4.py.

| key | what | writes |
|---|---|---|
| v1 | cft-rogues.js: `bigcone`, `megacone` + `coneleg`, `bubblewrap`, `hazbox*`, `rentlawn`, `megahedge` + `hedgeleg`, `doormat` | tools/models_vil1.py -> mod-vil1.glb |
| v2 | cft-rogues.js: `buzzpole`, `megamast` + `mastleg`, `phonesign`, `streakflame`, `bigplug`, `spanner`, `oddmachine*` (one piece, painted) + `scratch` | tools/models_vil2.py -> mod-vil2.glb |
| v3 | cft-tale.js puppets alice, toad (+ `toadcar`), pooh (+ `honeypot`), holmes, pinocchio (+ `pnose`): body, head, arms, legs, lids | tools/models_vil3.py -> mod-vil3.glb |
| v4 | cft-tale.js puppets quixote (+ `lance`, `rocinante`), tin (+ `tinheart`, `tinaxe`), yaga (+ `broom`, `mortar`), blank and the great blot; `giant`, `giantsail`, `hut`, `hutleg` | tools/models_vil4.py -> mod-vil4.glb |
| v5 | cft-taxman.js (all `tax_*`: torso, head, eye, brow, grin, hat, limbs, case, bigstamp, percent, calcu, auditeye...); cft-grudge.js `gr_can0..2`, `gr_plinth`, `gr_slab`, `gr_ribbon`; cft-payback.js `percystamp`, `percytape`, `percylens`, `percyfile`, `oakslam`, `oakacorn`, `oaksquirrel`, `oakroot` | tools/models_vil5.py -> mod-vil5.glb |

A piece is `s_` + the name of its shape: `s_bigcone`; in cft-tale.js `s_tl_` + the name (`s_tl_aliceB` body, `aliceH` head, `aliceA` or `aliceA-1` /
`aliceA1` arms, `aliceL` legs, `aliceE` lids). The packs are already listed in `PACKS_LATE`. For a painted piece (`oddmachine` + colour, `hazbox` + number)
the code may call `W.usePiece(o, 's_oddmachine', colour)`: surface class 1 takes the paint.

Same origin, size within 5 %, front and joints as the stand-in; what moves, hides or glows on its own stays its own mesh (eyes that blink, mouths that open, flames,
brows). Labels made with `W.label` are placed by code: leave a clean flat place where they sit. If a face's eyes are flat in the code, sculpt them properly:
eyeballs in sockets, lids, brows, a mouth with a shape. You may change the lines of YOUR shapes in the code when a better rig needs it (elbows, feet, a part
that wobbles), and improve the animation of your characters while you are there: weight, follow-through, blinking. Hands stay in line with the forearm.
Leave all other code alone; the missions are written in parallel by somebody else in the data files, cft-story.js, cft-life.js and a new part file.
Well-known book characters: our own design, nothing that looks like a film studio's version.
Budget: a walking boss 9,000 to 15,000 triangles; a book character 6,000 to 10,000; a street prop 1,200 to 4,000; a thrown thing 300 to 1,000; a pack under 1.1 MB.
