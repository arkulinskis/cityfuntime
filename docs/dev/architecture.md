# Architecture — how City Fun Time fits together

City Fun Time is two programs in one Anvil app:

1. **The Anvil app** (Python): pages, accounts, admin, the server and the database. Native Anvil Forms in
   `client_code/`, server modules in `server_code/`, tables in `anvil.yaml`.
2. **The game engine** (plain JavaScript + three.js r149): about 60 files in `theme/assets/` named `cft-*.js`. It draws
   the 3D city from real OpenStreetMap tiles, runs the rules and draws its own HUD, phone and dialogs.

They meet in exactly one place: `client_code/cft.py` (Python) ↔ `theme/assets/cft-kit.js` (`window.CFT`). Everything
else is either pure Anvil or pure engine.

```mermaid
flowchart LR
  subgraph Browser
    subgraph Anvil["Anvil client (Python Forms)"]
      ST[startup.py] --> RT[router.py]
      RT --> PG[client_code/Pages/*]
      PG --> GC[Components/Game]
      CP[cft.py bridge]
    end
    subgraph Engine["Game engine (theme/assets/cft-*.js)"]
      KIT[cft-kit.js<br/>window.CFT] --> GAME[cft-game.js<br/>G = rules + loop]
      GAME --> W[cft-world.js<br/>W = 3D city]
      GAME --> U[cft-ui.js<br/>U = HUD/phone/dialogs]
      GAME --> MODS[attach modules<br/>fun rpg hero chaos camp wild aim color stunt wreck house build cine debug]
      DATA[cft-content.js<br/>window.CFT_DATA = D] -.read by.-> GAME & W & U & MODS
    end
    GC -- mount_game --> CP -- CFT.mountGame --> KIT
    KIT -- CFT.api fn,args --> CP
    LS[(localStorage<br/>cityfuntime.save.*)]
    KIT <--> LS
  end
  CP -- anvil.server.call --> SV[server_code/*.py]
  SV <--> DB[(Anvil Data Tables)]
  W -- vector tiles --> OSM[(map tile services<br/>+ Tiles.py backup)]
```

## 1. Boot sequence

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as startup.py
  participant R as router.py
  participant P as Pages/Play
  participant Gc as Components/Game
  participant C as cft.py
  participant K as cft-kit.js (CFT)
  participant G as cft-game.js (G)
  participant Sv as server (Game.py)
  B->>S: app opens (anvil.yaml startup module)
  S->>S: session_guard.start(), legal.setup()
  S->>C: cft.setup() sets window.CFT_HOST.call = _host_call
  S->>Sv: get_me -> state.set_me (also CFT.me)
  S->>R: router.start() (#hash -> page Form)
  R->>P: open_form (UI_READY false -> true)
  P->>Gc: form_show
  Gc->>C: mount_game(root, opts)
  C->>K: CFT.mountGame
  K->>K: load ALL engine files in order (script tags, ?v= hashes from cft-asset metas)
  K->>Sv: CFT.api('get_save') via _host_call (members)
  K->>G: CFTGame.mount(root, {save,...})
  G->>G: migrate(save), CFTUI.create, startWorld: CFTWorld.create, attach modules
  loop every animation frame
    G->>G: frame(): tick(dt) rules + modules, W.frame(dt)
  end
  G->>K: dirty() -> doSave: CFT.persist (localStorage) + put_save (<= every 20 s)
```

Details: [anvil-client.md](anvil-client.md) (pages, router, bridge), [modules/cft-kit.md](modules/cft-kit.md) (loader,
saves), [modules/cft-game.md](modules/cft-game.md) (mount, loop).

## 2. Engine load order

`cft-kit.js` `ALL` asks for all files at once; they run in this order (each defines one global, and explains itself in its header):

| # | File | Global | Role | Doc |
|---|---|---|---|---|
| 1 | three.min.js | `THREE` | three.js r149 (vendor, never edit) | – |
| 2 | cft-volume.js | `CFTVolume` | the volume sliders (music, sfx, speech), kept in this browser only; every sound connects to `CFTVolume.out(ctx, kind)`, never to `ctx.destination` (since 2026-12-28) | its header |
| 3 | cft-water.js | `CFTWater` | ponds and lakes: one level per water, metres to the shore, waves and colour (GLSL) | [water](water.md) |
| 4 | cft-post.js | `CFTPost` | post-processing (exposure, bloom, AO) | [cft-post](modules/cft-post.md) |
| 5 | cft-windows.js | `CFTWindows` | what the shops show in their windows, painted in code in a worker (since 2026-12-31) | its header |
| 6 | cft-gfx.js | `CFTGfx` | wall / roof / PBR materials | [cft-gfx](modules/cft-gfx.md) |
| 7 | cft-air.js | `CFTAir` | dust, fog banks, puffs, headlamp beams | [cft-air](modules/cft-air.md) |
| 8 | cft-drift.js | `CFTDrift` | leaves, butterflies, fireflies, starlings, all worked out on the graphics card (since 2026-12-28) | its header |
| 9 | cft-bits.js | `CFTBits` | small things in the world as 3D objects instead of flat emoji (since 2026-12-28) | its header |
| 10 | cft-looks.js | `CFTLooks` | colour and drawn styles over the finished picture, fourteen of them, picked under Settings > Graphics; `ON` at the top of the file switches them all off (since 2026-12-28) | its header |
| 11 | cft-faces.js | `CFTFaces` | expressions for you and the quest givers (since 2026-12-28) | its header |
| 12 | cft-hair.js | `CFTHair` | crazy hair styles | [cft-hair](modules/cft-hair.md) |
| 13 | cft-cape.js | `CFTCape` | the gliding jacket (since 2026-12-24) | [cft-cape](modules/cft-cape.md) |
| 14 | three-gltf.js | `THREE.GLTFLoader` | glTF loader for figment models (vendor) | – |
| 15 | cft-content.js | `CFT_DATA` (`D`) | every data table + `D.TUNE` balance knobs | [cft-content](modules/cft-content.md), [balance](balance.md) |
| 16 | cft-foes-mid.js | adds to `D.MONSTERS`, `D.FOES.ladder`, `D.MOVES` | the ten figments of level 210 to 300 (models: tools/figments_mid.py) | its header |
| 17 | cft-quiz-data.js | adds to `D.QUIZ` | the question library of the quizzes (2026-12-30, CC BY-SA 4.0) | its header |
| 18 | cft-story-data.js | adds to `D` | the three villains' words and chapters | [cft-story](modules/cft-story.md) |
| 19 | cft-rogues-data.js | adds to `D` | three more villains, the odd machines, super powers, surprises: words and numbers (since 2026-12-29) | [cft-story](modules/cft-story.md) |
| 20 | cft-payback-data.js | adds `D.PAYBACK` | words and numbers of cft-payback.js, cft-focus.js and cft-partner.js | its header |
| 21 | cft-tale-data.js | `D.TALE` | The Runaway Book: words, people, looks, numbers | [storybook-rights](storybook-rights.md) |
| 22 | cft-doing-data.js | adds `D.DOING` | words and numbers of cft-doing.js | its header |
| 23 | cft-family-data.js | adds `D.FAMILY` | words and numbers of cft-family.js | its header |
| 24 | cft-grudge-data.js | adds `D.GRUDGE` | words and numbers of cft-grudge.js | its header |
| 25 | cft-taxman-data.js | adds `D.TAXMAN` | words and numbers of cft-taxman.js | its header |
| 26 | cft-club-data.js | adds `D.CLUB` | words and numbers of cft-club.js | its header |
| 27 | cft-foes-late.js | adds to `D.MONSTERS`, `D.FOES`, `D.MOVES`; `D.FOE_MODELS`, `D.KIND_CRY` | the ten figments of levels 310 to 400: numbers, names, lines, voices, attacks | its header |
| 28 | cft-encore-data.js | adds `D.ENCORE` | words and numbers of cft-encore.js | its header |
| 29 | cft-rubble-data.js | adds `D.RUBBLE` | words and numbers of cft-rubble.js | its header |
| 30 | cft-rest-data.js | adds `D.REST` | words and numbers of cft-rest.js | its header |
| 31 | cft-bank-data.js | adds `D.BANK` | words and numbers of cft-bank.js | its header |
| 32 | cft-villains-data.js | adds `D.VILLAINS` | words and numbers of cft-villains.js | its header |
| 33 | cft-tower-data.js | adds `D.TOWER` | words and numbers of cft-tower.js | its header |
| 34 | cft-parade-data.js | adds `D.PARADE` | words and numbers of cft-parade.js | its header |
| 35 | cft-spot-data.js | adds `D.SPOT` | words and numbers of cft-spot.js | its header |
| 36 | cft-blocks-data.js | `D.BLOCKS` | which story and which missions live in which 2 km block (since 2026-12-29) | [cft-blocks](modules/cft-blocks.md) |
| 37 | cft-street-lines.js | `D.STREET` | plug-in list: what people say in the street | [street-life](street-life.md) |
| 38 | cft-tiles.js | `TileMaker` | MVT/protobuf decoder → sub-tiles | [cft-tiles](modules/cft-tiles.md) |
| 39 | cft-addr.js | `CFTAddr` | start screen address lookup + check (since 2026-11-27) | [cft-addr](modules/cft-addr.md) |
| 40 | cft-levels.js | `CFTLevels` | heights of bridges and tunnels, what you stand on and bump into there (since 2026-12-28) | [cft-levels](modules/cft-levels.md) |
| 41 | cft-streets.js | `CFTStreets` | pavement, kerb and corner shapes (since 2026-12-16) | [cft-streets](modules/cft-streets.md) |
| 42 | cft-street-acts.js | `CFTStreetActs` | plug-in list: activities, poses, street scenes | [street-life](street-life.md) |
| 43 | cft-crowd.js | `CFTCrowd` | what passers-by do: habits, errands, meetings, street scenes (since 2026-12-27) | its header |
| 44 | cft-motion.js | `CFTMotion` | how movement feels: steady frame clock, gliding over kerbs, landings, sideways stops, idle habits, gaze (since 2026-12-29) | [cft-motion](modules/cft-motion.md) |
| 45 | cft-street-outfits.js | `CFTStreetOutfits` | plug-in list: costumes and accessories | [street-life](street-life.md) |
| 46 | cft-clothes.js | `CFTClothes` | the tailor: sews and dyes clothes, paints the shirt symbol out (since 2027-01-02) | [cft-clothes](modules/cft-clothes.md) |
| 47 | cft-cast-outfits.js | `CFTCastOutfits` | plug-in list: what everybody with a name and the twelve crew bosses wear | [cft-clothes](modules/cft-clothes.md) |
| 48 | cft-trees.js | `CFTTrees` | tree and bush geometry, before cft-world | [cft-trees](modules/cft-trees.md) |
| 49 | cft-strike.js | `CFTStrike` | your attack chains, hit effects (since 2026-12-24) | [cft-strike](modules/cft-strike.md) |
| 50 | cft-ground.js | `CFTGround` | the surface of the ground: photos, wet look, layer order, road and area styles (out of cft-world 2026-12-28) | its header |
| 51 | cft-figures.js | `CFTFigures` | people, animals and figments: how they look and move (out of cft-world 2026-12-28) | its header |
| 52 | cft-world.js | `CFTWorld` | the 3D city, player movement, camera, rides | [cft-world](modules/cft-world.md) |
| 53 | cft-ui.js | `CFTUI` | HUD, feed, dialogs, phone, panels, minigames | [cft-ui](modules/cft-ui.md) |
| 54 | cft-fun.js | `CFTFun` | street life + combat | [cft-fun](modules/cft-fun.md) |
| 55 | cft-rpg.js | `CFTRpg` | loot, talents, reputation | [cft-rpg](modules/cft-rpg.md) |
| 56 | cft-hero.js | `CFTHero` | hype, swagger, outposts, borrowed cars | [cft-hero](modules/cft-hero.md) |
| 57 | cft-chaos.js | `CFTChaos` | decor toys, mayhem, ranged, flying, Dex | [cft-chaos](modules/cft-chaos.md) |
| 58 | cft-camp.js | `CFTCamp` | campaign: intro, crazy list, cap, ammo, powers, MEGA | [cft-camp](modules/cft-camp.md) |
| 59 | cft-wild.js | `CFTWild` | stamina, climbing, updrafts, dodge | [cft-wild](modules/cft-wild.md) |
| 60 | cft-roofs.js | `CFTRoofs` | ten weird rooftops: placed by building id, E actions, platforms (since 2026-12-28) | its header |
| 61 | cft-jokevo.js | `CFT_JOKEVO` | the jokes' clips (generated, never hand-edit) | its header |
| 62 | cft-jokes.js | `CFTJokes` | jokes from above between two errands | its header |
| 63 | cft-finder.js | `CFTFinder` | Rex, the sniffer dog you rent: chase him to a hidden package (since 2026-12-29) | its header |
| 64 | cft-snag-more.js | adds to `CFTSnag` | ten more of the short games | its header |
| 65 | cft-snag.js | `CFTSnag` | sixteen short games played round mission pickups (six here, ten in cft-snag-more.js, loaded just before) | its header |
| 66 | cft-npcvo.js | `CFT_NPCVO` | which speech bubbles have a clip (generated, never hand-edit) | its header |
| 67 | cft-voices.js | `CFTVoices` | speech bubbles out loud, a pitch and a quirk per person | its header |
| 68 | cft-city.js | `CFTCity` | the sounds of the city: loops that follow what is near, one-off sounds, what you smash (since 2026-12-28) | sources: [city-sounds](city-sounds.md) |
| 69 | cft-moves.js | `CFTMoves` | figment attack patterns, shapes on the ground (since 2026-12-24) | [cft-moves](modules/cft-moves.md) |
| 70 | cft-foes.js | `CFTFoes` | which figments you meet at your level, introductions, crews, colours and sizes (since 2026-12-25; loaded before cft-wacky) | [cft-foes](modules/cft-foes.md) |
| 71 | cft-weird.js | `CFTWeird` | thirteen more wacky street events, a plug-in list for cft-wacky.js (since 2026-12-31) | [cft-wacky](modules/cft-wacky.md) |
| 72 | cft-wacky.js | `CFTWacky` | ten wacky street events (since 2026-12-24) | [cft-wacky](modules/cft-wacky.md) |
| 73 | cft-aim.js | `CFTAim` | shooter slot, aim camera, web tether | [cft-aim](modules/cft-aim.md) |
| 74 | cft-blocks.js | `CFTBlocks` | a story per 2 km block: survey, tickets, whose missions show where (since 2026-12-29) | [cft-blocks](modules/cft-blocks.md) |
| 75 | cft-color.js | `CFTColor` | colour blocks (grey until freed) | [cft-color](modules/cft-color.md) |
| 76 | cft-story.js | `CFTStory` | the three villains: takeovers, the snail, scenes with decisions | [cft-story](modules/cft-story.md) |
| 77 | cft-payback.js | `CFTPayback` | the insurance man, the gnome king, the gnome charge (since 2026-12-30) | its header |
| 78 | cft-focus.js | `CFTFocus` | time stops while you aim, once every creature is photographed (since 2026-12-30) | its header |
| 79 | cft-partner.js | `CFTPartner` | what your sweetheart says about what you do (since 2026-12-30) | its header |
| 80 | cft-super.js | `CFTSuper` | super powers from odd cans (Z), made better with character points | its header |
| 81 | cft-street-moments.js | `CFTStreetMoments` | plug-in list: whimsical moments | [street-life](street-life.md) |
| 82 | cft-rogues.js | `CFTRogues` | adds to `G.story`: things in the street, bosses and mission steps of chapters 16-19 | its header |
| 83 | cft-surprise.js | `CFTSurprise` | runs the small things that just happen near you (cft-street-moments.js) | its header |
| 84 | cft-inside.js | `CFTInside` | a room inside a building: own scene, drawn instead of the city (since 2026-12-29) | [cft-inside](modules/cft-inside.md) |
| 85 | cft-cinema.js | `CFTCinema` | the cinemas: icon, marquee, ticket window, hall, films, dates (since 2026-12-29) | [cft-cinema](modules/cft-cinema.md) |
| 86 | cft-home.js | `CFTHome` | your homes from the inside (since 2026-12-30) | its header |
| 87 | cft-tale.js | `CFTTale` | The Runaway Book: eight public domain characters and the last battle | its header |
| 88 | cft-life.js | `CFTLife` | the five needs: chapters, how loud the figments get, the ending (since 2026-12-26) | [cft-life](modules/cft-life.md) |
| 89 | cft-stunt.js | `CFTStunt` | car stunt courses | [cft-stunt](modules/cft-stunt.md) |
| 90 | cft-wreck.js | `CFTWreck` | how buildings go down, cracks, chains (since 2026-12-24) | [cft-wreck](modules/cft-wreck.md) |
| 91 | cft-house.js | `CFTHouse` | house gun, telekinesis | [cft-house](modules/cft-house.md) |
| 92 | cft-build.js | `CFTBuild` | building, gadgets, rooftop base, siren (since 2026-12-24) | [cft-build](modules/cft-build.md) |
| 93 | cft-babies.js | `CFTBabies` | baby minions that carry you | [cft-babies](modules/cft-babies.md) |
| 94 | cft-vo.js | `CFT_VO` | generated voice clip table (never hand-edit) | [cft-cine](modules/cft-cine.md) |
| 95 | cft-talevo.js | adds to `CFT_VO` | The Runaway Book's clips (generated, never hand-edit) | its header |
| 96 | cft-show-scenes.js | `CFTShows` | plug-in list: the big animated scenes | [big-scenes](big-scenes.md) |
| 97 | cft-show.js | `CFTShow` | the big animated scenes: the engine | [big-scenes](big-scenes.md) |
| 98 | cft-cine.js | `CFTCine` | voiced cinematic scenes | [cft-cine](modules/cft-cine.md) |
| 99 | cft-dance.js | `CFTDance` | the arrow game: you do the moves beside the card (since 2026-12-30) | its header |
| 100 | cft-learn.js | `CFTLearn` | real lessons in your ears instead of the music (since 2026-12-30) | its header |
| 101 | cft-debug.js | `CFTDebug` | play-test panel (`?debug=1`) | [cft-debug](modules/cft-debug.md) |
| 102 | cft-doing.js | `CFTDoing` | What missions talk about, seen: what you carry, hand over, eat, push and put down (since 2026-12-30) | its header |
| 103 | cft-family.js | `CFTFamily` | Your family and pets help you in a fight (since 2026-12-30) | its header |
| 104 | cft-grudge.js | `CFTGrudge` | Eight more bosses you call by smashing things, and what they give you (since 2026-12-30) | its header |
| 105 | cft-taxman.js | `CFTTaxman` | The tax man: a boss for every million you earn, and half your money if he wins (since 2026-12-31) | its header |
| 106 | cft-club.js | `CFTClub` | Dance clubs around the city: walk in, dance with falling arrows (since 2026-12-31) | its header |
| 107 | cft-encore.js | `CFTEncore` | Second helpings of the six villains and the quiet last chapter: the missions between and after, and what you do in them (since 2026-12-31) | its header |
| 108 | cft-rubble.js | `CFTRubble` | Ten bosses that come when you wreck the city, and what they give you (since 2027-01-01) | its header |
| 109 | cft-rest.js | `CFTRest` | Sleep: how tired you are, one boss per sleep, what comes back when you beat its boss, and who whispers how to beat it (since 2027-01-01) | its header |
| 110 | cft-bank.js | `CFTBank` | Where every dollar you earn goes: pocket, savings, investments, Nonna Rosa's kitchen (since 2027-01-01) | its header |
| 111 | cft-villains.js | `CFTVillains` | The villain dex: everybody who comes when you wreck the city, how close each one is, what to smash next and where (since 2027-01-01) | its header |
| 112 | cft-tower.js | `CFTTower` | The Tower: every achievement you earned is a floor you can buy (mission, free placing, elevator) (since 2027-01-01) | its header |
| 113 | cft-parade.js | `CFTParade` | Parades: ten million turns a beaten villain into a real parade (party planner mission, floats, your partner sees it) (since 2027-01-01) | its header |
| 114 | cft-spot.js | `CFTSpot` | The stage a boss stands on: the city goes grey and dim, a small light comes on under its feet, and it tells you what it thinks of you before it fights (since 2027-01-02) | its header |
| 115 | cft-parts.js | `CFTParts` | the table of every part that plugs into `G`: attach, tick, pins, leave (since 2026-12-30) | its header |
| 116 | cft-game.js | `CFTGame` | the rules object `G`, loop, saves, missions (last: uses all above) | [cft-game](modules/cft-game.md) |

`cft-wiki.js` (`CFTWiki`, Admin > Balance) is loaded separately by `CFT.mountWiki`. Pages that only need data (Life,
Quests, Album) load `DATA` = cft-content + cft-game.

`cft-land.js` and `cft-honk.js` belong to the landing page only.

**The list lives in one place**: `ALL` in cft-kit.js (`DATA` = words and numbers only). The test page (`tools/live/harness.py`), the
checks and the voice tools read it from there (`tools/engine_files.mjs`), and `tools/assets.py` adds the missing
`<meta name="cft-asset">` to anvil.yaml. Every part that plugs into `G` has one row in the table of cft-parts.js: what it needs,
when it ticks, its pins on the maps; cft-game.js names none of them any more (since 2026-12-30). `tools/js_check.cjs` and
`tools/doc_check.py`, both run by `tools/quick.py`, fail when a file or part is missing somewhere. `tools/new_part.py` writes all of it.

## 3. The objects at run time

| Object | Made by | Holds | Console handle |
|---|---|---|---|
| `D` | cft-content.js | all data (items, missions, monsters, TUNE...) | `CFT_DATA` |
| `G` | `CFTGame.mount` | the rules, `G.state` (save), `G.rt` (run-time state), every `G.<module>` | `window.__cft` |
| `W` | `CFTWorld.create` in `startWorld` | the 3D scene, tiles, player, camera, life, effects | `__cft.W` |
| `U` | `CFTUI.create(G, root)` | HUD, overlays, phone | `__cft.ui` |
| `G.fun` … `G.stunt` | `CFTx.attach(G, api)` | each feature module's methods and run-time state | `__cft.fun` etc. |

### Attach and tick order

`startWorld` (cft-game.js) attaches modules **in this order**: fun → rpg → hero → chaos → camp → wild → moves → wacky → aim →
color → stunt → wreck → house → build → cine → debug. Chaos onward (except cine and debug) attach only `if (G.fun)`. Order matters: cft-wild wraps
`W.flyHook`, `G.chaos.fire` and `G.camp.power` when it attaches, and `G.hero.event` is wrapped by chaos and then camp.

`tick(dt)` calls `G.<module>.tick(dt, paused || rt.busy)` in the same order (fun, rpg, hero, chaos, camp, wild, moves, wacky,
aim, color, stunt, wreck, house, build). cine and debug are not ticked. `destroy` tears down in the same order and then cine and debug.

### There is no event bus

Modules talk in three ways, all plain function calls:

1. **`api` closures** passed to `attach`: `bump`, `bumpTo`, `spawnPickup`, `chatPed`, `setBusy` (and `travel`,
   `setState` inside G). Each module gets only the ones it needs.
2. **Direct calls through `G`**: e.g. cft-fun `hitMonster` calls `G.rpg.onKill`, `G.color.onKill`, `G.hero.event('kill')`;
   cft-game calls `G.rpg.bonus(key)`, `G.camp.allow(...)`, `G.cine.play(...)`. Always guarded (`G.rpg && ...`).
3. **World hooks**: a module assigns a callback or flag on `W` and the world checks `if (W.onX)`. Each hook has
   **one slot**; a second module that wants it must wrap the previous value. Full list:
   [modules/cft-world.md](modules/cft-world.md) "Public API" and "hooks". Examples: cft-stunt sets
   `W.onCarAir`/`W.onCarLand`, cft-wild sets `W.onClimb`/`W.onDodge`, cft-chaos sets `W.onSmash`/`W.flyHook`, cft-aim sets
   `W.onWheel`/`W.onTetherEnd`.

Other modules also write parts of the HUD directly (cft-camp counts, cft-aim gun icon, cft-color chip, cft-chaos mayhem
meter) and feed minimap markers through a `markers(list)` method. See [modules/cft-ui.md](modules/cft-ui.md).

## 4. Units and conventions

- **Time:** 1 real second = 1 game minute; a game day = 24 real minutes. `save.clock` is minutes of the day.
- **Space:** every saved position is lat/lon. World coordinates are metres from `save.home`: **x east, z south**. Models
  face −z; the facing vector of `yaw` is (−sin yaw, −cos yaw).
- **Ground:** `W.heightAt` is *building* height. Anything placed on the ground uses `W.groundAt` / `W.standAt` /
  `W.surfaceAt`.
- **Low quality** is detected everywhere as `!W.renderer.shadowMap.enabled`.
- **Display units:** figment health and your hits are shown ×10; your own health is shown raw.
- **Each module owns `save.<module>`** (fun, rpg, hero, chaos, camp, wild, moves, aim, color, stunt, cine) and creates it lazily
  in its own `st()`. `migrate` in cft-game fills only missing top-level keys.
- **Every engine file is an IIFE** that sets one `window.X` global; no modules, no bundler, no build step.
- **Test flags:** `window.CFT_TEST` (set by the live tests): `calm`, `noLuck`, `campaign`, `cine`, `ammo`, `guns`,
  `outposts`, `mute`, `autoplay`... Each module doc lists the ones it reads. `G.stepSim(n)` steps the simulation
  without rendering timing (hit-stop and slow motion are ignored there).

## 5. Data and balance

All numbers live in `D` (cft-content.js). `D.TUNE` at the end of the file is the tree of balance knobs. Admins change them
live in Admin > Balance (cft-wiki.js), which publishes a flat override map (`{"TUNE.combat.tough": 0.5}`) through
`server_code/Balance.py` into `app_settings`. The game fetches it with `get_balance` and `D.applyBalance` changes `D` in
place. Some values are read only once (world people/traffic counts, graphics, a few camp/wild timers) and need a reload.
Full story: [balance.md](balance.md).

## 6. Saves

One JSON object per player (`newSave` in cft-game.js; field list in [modules/cft-game.md](modules/cft-game.md)). It is
always written to localStorage (`cityfuntime.save.<user id|guest>`); signed-in members also save to the `saves` table via
`put_save` (at most every 20 s, at once on tab hide / exit; max 400,000 characters). The server stores it whole and only
summarises it for the leaderboard (`server_code/Game.py`). **Any new save field needs a default in `newSave` and must be
tolerated when missing** (old saves), either in `migrate` or in the module's lazy `st()`.

## 7. Where each kind of work lives

| You want to… | Start at |
|---|---|
| change a number (too hard / too often / too fast) | [balance.md](balance.md), `python -I tools/where.py --tune <word>` |
| add an item, mission, monster, sticker, business | [modules/cft-content.md](modules/cft-content.md) |
| change how the city looks or moves | [modules/cft-world.md](modules/cft-world.md), [modules/cft-gfx.md](modules/cft-gfx.md), [modules/cft-post.md](modules/cft-post.md) |
| change fighting | [systems-combat.md](systems-combat.md) |
| change progression / unlocks | [systems-progression.md](systems-progression.md) |
| change the HUD, phone or a dialog | [modules/cft-ui.md](modules/cft-ui.md), [styles.md](styles.md) |
| change a web page (Life, Quests, Admin…) | [anvil-client.md](anvil-client.md) |
| change the server or a table | [server.md](server.md) |
| test anything | [testing.md](testing.md) |
| ship it | [deploy.md](deploy.md) |
| make or review an AI change | [changing-code.md](changing-code.md) |
