# Making models

The user, 2026-12-28: "model much more detailed mini creatures ... better and more detailed versions of pretty much all low poly assets."
Everything is modelled by us in code, in headless Blender: no outside models, no AI generators. The old shapes made of boxes and balls
stay in the game's code as stand-ins: for low quality, and until the file has loaded.

## Two kinds

| | Creatures | Still models |
|---|---|---|
| For | anything alive that you look at from close by | everything else |
| Kit | `tools/figment_kit.py` (`K.Fig`; examples in figment_models.py, figment_classics.py) | `Prop` in `tools/prop_models.py`, helpers `ball cyl poly disc text rail` in `tools/city_models.py` (city_models runs `main()` on import: copy the helpers you need) |
| Look | one baked atlas: colour x occlusion, normals (fur, feathers, skin...), roughness, glow | vertex colours with baked occlusion + a surface class (`_MK`) that gives each part its material |
| File | `theme/assets/mon-c-<id>.glb`, fetched when first wanted | `theme/assets/mod-<pack>.glb` (glb_pack.write), all parts of a pack in one file |
| In the game | `W.creature(id, h, cb)`, `W.creatureStep(mm, dt, speed)`, `mm.play(clip, secs)` | node `da_/dc_/dg_<kind>` goes into DECOR by itself; any other name: `W.usePiece(mesh, name, paint)`, `W.onPiece(name, fn)`; add the pack to `PACKS` in cft-world.js |
| Clips | Idle, Walk, Run (names exactly so); more if the game has a use for them | none |
| Triangles | 4,000 to 9,000 | what stands about in dozens: 600 to 2,000; what is there once: up to 6,000; what a hand holds: 800 to 2,500 |
| Size of file | under 450 KB each (atlas 1024, or 512 for the small ones) | under 900 KB a pack |

Surface classes: 0 matte, 1 paint (takes the `paint` colour), 2 glass, 3 metal, 4 skin, 5 wet / eyes, 6 cloth, 7 hair, 8 leaves, 9 plastic, 10 wood, 11 bark.

Held and thrown things: `tools/toy_kit.py` (pen `P`: lathe, tube, rbox, slab, curved labels and text, `fit()` to a triangle budget; writes in the game's axes) with `tools/models_hand.py` as the example.

## Axes

Blender: z up. A creature looks towards **-y**; a still model's front is **+y** (the game's -z). Both stand on z = 0, centred, unless the
stand-in has its origin elsewhere (a held thing: where the hand is). A still model must have the **same size, origin and front as its
stand-in**: collisions, seats, prompts and animations count on it. Look at the stand-in's numbers in the code first.

Animals with fur, feathers or markings: `Crit` in `tools/creatures_a.py` builds on `K.Fig`: painted zones (`mat(..., zones=)`), eyes with
lids that blink (`peeper`, `lids`), `cast / line / dot / stick` to lay things on a surface, `gait` for four legs, `--shots DIR` for a sheet of eight views.

## Working

    python -I tools/slots.py blender tools/models_x.py -- ...                                 Blender, taking turns on this PC (always this way)
    CFT_GPU=1 python -I tools/live/model_shots.py OUT dex:squirrel,decor:gnome,piece:x         pictures in the game's own light + sheet.png; --old = the stand-ins
                                                                                              (--turn=DEG another side, --clip=walk for creatures)

Look at every picture and be hard on it. It is done when: you know what it is at once from its outline; it has a clear face or feature with
character; nothing floats, pokes through or is just a ball or a plain box; edges are rounded; colours are rich, not flat (two or three
tones, patches, wear); small things tell a story (a label, a bandage, a crumb); it fits the game: a cheerful, slightly absurd, rounded toy
world, sculpted rather than realistic. Funny is good, creepy is not. No real brands.

`tools/creatures_c.py` has a `Fig` of its own worth borrowing: painted layers (`spot grad dots blot bars hair`), eyes that look about and
blink (`eye2`, `look`), six quick pictures on one sheet (`--shots DIR`, 15 s), hidden faces dropped, WebP colour and short positions (a third
smaller files). Dog and cat: the coat is painted in greys and dyed per colour in the game (`coatOf` in cft-world.js).
