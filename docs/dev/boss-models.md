# Boss and figment models, 2026-12-31

The user: "upgrade the low poly models of bosses and characters." Branch `boss-models`. One agent per row, one worktree each
(`../cityfuntime-bm-<key>`, branch `bm/<key>`). Read docs/dev/models.md first: axes, surface classes, slots, how a thing must look.

| key | what | writes |
|---|---|---|
| b1 | Major Meter, the porta-potty boss (`loo`); ticket, clamp, coin, plunger, roll | tools/models_boss1.py -> mod-boss1.glb |
| b2 | the lamp knight (`watts`), Baron von Bin; raccoon, lid, bag | tools/models_boss2.py -> mod-boss2.glb |
| b3 | Captain Pressure, the Marble Mayor, Vendetta (face, bow, limbs), Quackzilla (crest, jaw); head, pigeon, duckling, cans | tools/models_boss3.py -> mod-boss3.glb |
| b4 | the Gnome King (crown, cape, staff), Percy (bag, umbrella), Barkimedes (body, arm, leaf, twigs), the three fairies + their wings | tools/models_boss4.py -> mod-boss4.glb |
| f1 | figments greenblob, pinkblob, spikyblob, ghost, ghostskull, fatpigeon, pigeon | tools/figments_old1.py -> mon-<name>.glb |
| f2 | figments ninja, fish, bluedemon, orc, alien | tools/figments_old2.py -> mon-<name>.glb |

## Bosses (b1 to b4): how a sculpted part gets into the game

`K.shape('gr_meter', ...)` in cft-grudge.js / cft-payback.js builds the simple shape and then swaps in the piece called
`s_` + that name (`s_gr_meter`) as soon as a pack holds it. So: write a pack with pieces of those names; the fight, the rig and the
animation stay as they are. A piece has the SAME origin, size (within 5%) and front as its stand-in (the numbers are in the code;
game x, y up, z with the front at -z; Blender z up, front +y: see tools/models_sets.py and tools/set_kit.py `pack`). Limbs hang from
their joint at the origin. A limb used on both sides is one piece: keep it symmetric. What is a separate mesh today (a dial's hand,
a door, a valve, a glowing bulb, an eye that is hidden) stays separate. Parts meet where the body bends: no gaps at shoulder and hip.
The packs `boss1` to `boss4` are already listed in `PACKS_LATE` (cft-world.js); a missing one only warns.
Budget: a whole boss 9,000 to 16,000 triangles, a thrown thing 300 to 1,200 (dozens at once: the low end), a pack under 900 KB.

The ten of cft-rubble.js (2027-01-01) work the same way with the prefix `rb_`: packs boss5 (belle, chair, post), boss6 (judge, duke, spoke), boss7 (editor, couch, friar, ogre), in `PACKS_ASK`: fetched when the first thing that calls one of them breaks, not by everybody. 27,000 to 38,000 triangles each; heads, lids and open mouths are pieces of their own, posed in cft-rubble.js (`play`).

## Figments (f1, f2)

These twelve came from an outside pack (Quaternius): facets on the outline, flat rectangles for pupils, and as a MEGA they are three to
six times as big. Sculpt our own with tools/figment_kit.py (`K.Fig`, best examples: tools/figments_mid.py, figments_late.py): same file
name, clips Idle Walk Run Punch HitReact Death, one baked atlas, 7,000 to 11,000 triangles (the slimes 4,000 to 6,000), under 650 KB.
Heights stay as in `MON_H` (cft-figures.js); nothing else in the code should need a change, except that a mesh of ours needs no `rotation`
or material special case the old one had: check `monInst`, `W.animateMonster` and cft-moves.js for names of bones or clips they use.
Keep each one's main colour, so players know it again, but make it what its NAME says (D.MONSTERS): ghost = Lost-sock ghost, a ghost
made of a lost sock; ghostskull = Static wisp; ninja = Trash bandit, a raccoon thief in a ninja outfit; fish = Subway worm; bluedemon =
Rooftop gargoyle, stone with moss; orc = Brick brute, walking brickwork; alien = Spitball gremlin; fatpigeon = Pigeonzilla; pigeon =
Seagull sniper (it FLIES at 3.6 m); greenblob, pinkblob, spikyblob = slimes (spikyblob is also King Blob, 2.7 times as big, a crown is put on by the code: check).

The goose (`tools/figment_goose.py`, 2027-01-02) is the star and has more than the others: about 15,000 triangles, a seventh clip `Honk` (played by `W.animateMonster` when he speaks, `W.say`, or for a move whose `snd` is `honk`), and feathers whose UV is cut by hand. cft-honk.js (the landing page) moves his bones itself: `n1` > `head` > `beak`, `n2` `n3` (the middle of the neck), `wing` `hand` `sec` + L / R. After a new export raise `MON_V.goose` in cft-world.js and the same number in cft-honk.js, then make the landing picture again (`tools/live/honk_shots.py OUT first`, `tools/live/landing_pack.py OUT goose`).

## The bar

Cheerful, rounded, absurd, a clear personality; sculpted eyes with lids and round pupils, real shapes for hats, straps, seams, buckles, stitches,
dents, labels; no facets on the outline, no plain ball or box, nothing floating, no flat colours. Funny, never creepy; no real brands.
Look at your own pictures from the front, 3/4, side and back, close to the face, and in action, and redo what is not good.

Pictures of the entrance (the boss as a giant, pointing): `python tools/live/boss_shots.py --giant`.
