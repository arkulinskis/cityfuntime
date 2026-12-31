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

## New things for the new missions (v6, v7): cft-encore.js

The missions are being written at the same moment; the code asks for `s_en_<name>` with the measures below (metres, game axes: y up, the front
at -z, stands on y = 0 unless it says otherwise). Tell nobody a brand. Cheerful, rounded, a little absurd; faces with sculpted eyes and lids.

v6 -> tools/models_vil6.py -> mod-vil6.glb. In a hand = the palm is the origin and the thing looks along -z (see `props` in cft-street-acts.js).

| s_en_ | what |
|---|---|
| lid | a dented saucepan lid, 0.44 wide, knob on top; origin = middle of the rim, lies flat |
| meter | the Shusher's decibel meter, 0.10 x 0.2 x 0.05, in a hand, dial towards the holder (+z) |
| trumpet | 0.5 long, bell at -z, held at the valves; tuba: 0.75 high, bell up and forward, origin where the left hand holds it, body to +z |
| drum | a marching drum, 0.5 wide 0.42 high, origin = middle, worn at the belly; drumstick: 0.4 long along -z, in a hand |
| triangle | hangs 0.2 below the palm, 0.22 wide; beater: 0.2 along -z, in a hand |
| clapboard | film clapper, 0.36 wide 0.27 high standing up from the palm; clapstick: its striped arm, hinge = origin at one end, 0.36 long to +x |
| megaphone | 0.42 long along -z, in a hand |
| dirchair | director's chair, seat at 0.62, 0.62 wide, canvas back at +z (empty canvas: the code writes on it) |
| filmcam | a big old film camera on a tripod, lens at (0, 1.45, -0.35), two reels on top |
| mat | rolled-out yoga mat 1.9 x 0.65, curled at one end, 0.02 thick |
| skate | a skateboard 0.8 long along z, top at 0.12 (a sculpted one, with bolts, grip tape, worn paint) |
| crisps | a big torn crisp bag lying on its side, opening at -z, 0.5 long (a cat's head looks out: hollow) |
| chair | a stackable library chair, seat at 0.45, back at +z, slightly battered, 0.45 wide |
| urn | a dented tea urn with a tap and a tower of odd cups on a small folding table, 1.25 high in all |
| biscuit | 0.11 wide, one bite out, lies flat |
| plaster | a big sticking plaster with a small dinosaur on it, 0.3 long along x, lies flat, 0.02 thick |

v7 -> tools/models_vil7.py -> mod-vil7.glb

| s_en_ | what |
|---|---|
| whatif | a What-If: a small worried storm cloud, 0.8 wide, origin = its middle, big round eyes, brows up in the middle, a wobbly little mouth, two stubby hands wringing each other; never scary |
| gift | a birthday present 0.62 wide 0.5 high with a cross and bewildered face, open at the top (dark inside), bottom at y = 0.2; paper takes the paint (surface class 1); giftlid: its lid with a big bow, origin = middle of the box's top edge (y = 0 at the rim); giftleg: a leg with a party shoe hanging 0.2 down from its origin |
| front | the front of a perfect house as a stage set: 4.4 wide, 4.6 high, 0.16 thick, standing on y = 0 at z = 0, smart side to -z, bare wood, props and "PROPERTY OF GREENER" stencil to +z; a real open attic window (hole 1.0 x 1.1, centre at x 0, y 3.4), flowers, door, wreath |
| pot | a terracotta pot 0.5 wide 0.42 high with a small worried face; plant0..plant4: origin at the soil (0,0,0): 0 = a tall one that leans 35 degrees and is proud of it (1.7 high), 1 = a sunflower with a kind face (1.5), 2 = a curly one like a question mark (1.4), 3 = a fat cactus with one tiny flower and moustache-like spines (0.8), 4 = a shoe with leaves growing out of it (0.6) |
| beast | the big shadow: a huge soft round-shouldered night-blue shape with two big round glowing eyes and small ears, 4.2 high, 3 wide, no mouth; like a sofa cushion that got ideas. Reads as frightening from afar, silly from near |
| laundry | boss: a mountain of washing 2.3 high with sock arms, sleepy cross eyes between a shirt and a towel, a bra-free, family-friendly pile; folded: the same clothes as one neat small stack 0.5 high |
| mug | boss: a coffee mug 2.0 high, dried drips, a grumpy face, a spoon like a sword; mugclean: a small shining mug 0.3 high, smiling |
| envelope | boss: a sealed letter 2.1 wide 1.5 high standing up, a red stamp "URGENT-ISH", squinting eyes over the flap, two paper arms; letteropen: the letter lying open 0.4 wide with a tooth and a birthday cake on it |
| knob | a giant volume knob lying flat: 4.6 across, 0.9 high, ribbed edge, brushed top, a white pointer line to -z, four push bars sticking out to radius 3.1 at 0.95 high (at -x, +x, -z, +z); knobbase: the ring it turns on, radius 3.9, 0.12 high, twelve raised ticks (tick k at angle k * 27.5 degrees clockwise from -z seen from above, 0 to 11) |
| tooth | nothing to do here: leave it out |
