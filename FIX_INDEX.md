# City Fun Time: fix index

**For small fixes (play-test notes), read this file instead of the guide, the code map and ANVIL_NOTES.** It says where
each thing lives. Then open only those lines:

```
python -I tools/where.py <words>          index rows + definitions with exact line ranges + mentions
python -I tools/where.py --def <name>     a function's start-end (Read with offset/limit = exactly that)
python -I tools/where.py --toc <file>     every section and function of one file, with ranges
python -I tools/where.py --tune <word>    the balance knobs (D.TUNE) matching a word
```

Names below are function names (they don't drift like line numbers). Engine = `theme/assets/cft-*.js` (plain JavaScript,
loaded by the Anvil page). After editing anything in `theme/assets`: `python tools/assets.py`. Notes come in through
`PLAYTEST.md`; the workflow is in the `/cft-fix` skill. Bigger changes (new systems, new pages): the full guide
`.claude/skills/cityfuntime/SKILL.md`.

## Balance first: is it a number?

"Too much / too little / too fast / too often" is usually a knob in **`D.TUNE`** (end of `cft-content.js`;
`where.py --tune <word>`): combat timing (wind-up, parry window, block, counter, combo), monster counts and growth,
hype and compliment frequency, swagger gains, main character mode, outposts (range, packs, captain), smash hits, people and
traffic counts. Other numbers: `D.WALK` / `D.VEHICLES` (speeds), `D.ITEMS` (prices, energy, healing), `D.MONSTERS` (each
figment: hp, atk, speed, coins), `D.OUTPOSTS` (+bonus and cap per kind), `D.RPG` (loot, talents, factions), `D.BUSINESSES`.

## Where things live

| Area | A note like... | Look at | Knob / data | Test |
|---|---|---|---|---|
| Look / exposure / bloom / AO | "too dark", "washed out", "too much glow" | cft-post.js `create` (params) | `W.post.params` | --gfx |
| Building facades, windows, shop windows | "windows look flat", "too many shops", "brick too strong" | cft-gfx.js `wallMaterial` (WALL_HEAD: `facade`, `room`, `wallH`), cft-world `facadeStyle` | `ENV_K`, shop share in buildSub `walls.wv` | --gfx |
| Balconies, outdoor stairs, AC units, chimneys | "stairs in the way", "too many balconies" | cft-world `facadeExtras` | r0 thresholds | --gfx |
| Figment models (animated monsters) | "ghost too big", "wrong monster for X" | cft-world `MON_MODELS`, `MON_H`, `monModel`, `W.animateMonster` | tools/monster_models.py | --gfx / --monsters |
| Walking, sprint, jump | "too slow", "jump feels floaty" | cft-world `updatePlayer` | `D.WALK`, `GRAV` | --hero |
| Camera | "camera too close / clips walls" | cft-world `updateCamera` | `cam` in create | --heroshots |
| Steering feel | "turns too fast", "too slow to react", "drift weak" | cft-world `updatePlayer` (`DRIVE`, `player.steer`, `player.yawRate`) | `D.TUNE.drive` | --hero |
| Car models, wheels, headlamps | "car looks odd", "wheels do not turn", "beam too bright" | cft-world `loadCars` `dressCar` `carsNear` `W.rollCar`; tools/car_models.py; cft-air `beam` | `CAR_NEAR` | --gfx |
| Dust, fog, steam, tyre smoke | "too foggy", "cannot see the dust" | cft-air `tick` `haze` `puff`, cft-world `updateAir` `wheelDust` | strengths in `tick` | --gfx |
| Crazy hair | "hair through the hat", "too silly" | cft-hair `STYLES` `pick`, cft-world `wearHair`, cft-ui `U.lookEditor` | `look.wild` | --people |
| Rides, driving, handbrake drift, getting out | "car turns badly", "bike too fast", "drift too slidey", "E doesn't get me out" | cft-world `updatePlayer` (drive branch: `hb` handbrake, grip block with `player.moveYaw` / `sliding`), cft-game `setRide` `G.toggleRide`, `findInteraction` ("🚪 Get out") | `D.VEHICLES`, `D.TUNE.stunt` drift* + regrip | --hero |
| Borrowed cars | "can't borrow", "park spot wrong" | cft-hero `H.borrow` `H.park`, cft-world `W.borrowable` `W.borrowCar` `W.parkCar`, cft-game `findInteraction` | | --hero |
| Smashing things | "lamp needs too many hits", "debris weird", "hydrant" | cft-world `W.hitProp` `debris` `updateSmash` `W.propNear`, cft-fun `smashProp` | `D.TUNE.smash` | --hero |
| Fighting: monster attacks | "can't see it coming", "hits too hard" | cft-fun `windUp` `teleTick` `strike` `touch` `updateMonsters` | `D.TUNE.combat`, `D.MONSTERS` | --combat --hero |
| Fighting: your hits | "aim jumps", "combo", "slap weak", "punch looks odd" | cft-fun `F.attack` `hitMonster`, the punch / swing pose in cft-world updatePlayer (`punching`, `punchSide`, `W.swing`) | `D.TUNE.combat`, weapons in `D.ITEMS` | --fun --hero |
| Blocking / parry | "parry too hard", "block button" | cft-fun `F.setBlock` `strike`, cft-ui keys (`onKey` G, `[data-block]`; right mouse aims since 2026-11-19), cft-world block pose in `updatePlayer` | `D.TUNE.combat.parry/block` | --hero |
| Monster spawning | "too many at night", "none by day" | cft-fun `updateMonsters` (top), `spawnMonster`, `monsterLevel` | `D.TUNE.monsters` | --combat |
| Monster looks | "the goose looks odd" | cft-world `W.monster` `W.animateMonster` | | --monsters |
| Health, healing, blackout | "regen too slow", "lost too much money" | cft-fun `F.hurt` `F.heal` `F.quaff` `die` `F.maxHp` | `D.TUNE.monsters.regen*` | --combat |
| Metro guardians | "guardian too strong" | cft-fun `guardTick` `spawnGuardian` `freeStation` | `D.GUARDIANS` | --combat |
| Outposts (Tom Hearton's, groceries) | "pack too big", "no free coffee", "sign wrong" | cft-hero `outpostTick` `spawnPack` `H.outpostKill` `liberate` `H.placeGate` `H.signInfo` `H.markers` | `D.TUNE.outposts`, `D.OUTPOSTS` | --hero |
| Tim Hortons name | "I saw Tim Hortons" | cft-game `startWorld` (`W.placeFix`), cft-content `D.HEARTON_RE` `D.shopName` | | --hero |
| Hype words, ticker | "words too big / cover the screen", "ticker overlaps" | cft-hero `H.word` `H.ticker`, CSS `.cft-hw` `.cft-tk` in app.css | | --heroshots |
| Compliments, flirts, fans, gifts | "too often", "line is weird" | cft-hero `compliment` `startFan` `updateFan` `giveGift` `H.tick` | `D.TUNE.hype`, lines in `D.HYPE` | --hero |
| Swagger, main character mode | "fills too fast", "mode too short" | cft-hero `swag` `mainMode` `H.event` | `D.TUNE.hype.swag`, `mainSecs` | --hero |
| Mission letters, pointers | "pointer covers HUD", "letter wrong" | cft-hero `updateBlips3D` `updatePointers` `letterOf`, CSS `.cft-blip` | | --heroshots |
| Minimap / big map / full-screen map + markers | "markers clutter", "edge arrows", "can't drop a marker" | cft-ui `minimapData` (marks: pink = heading there, `line`), `bigMapData`, `U.fullMap` (M, minimap click; `tap`), cft-world `W.drawMinimap` (dashed line) `W.drawMap`; cft-game `G.marks` `navGoal`, save.marks | | --shots |
| 3D arrow, quest card | "arrow points wrong", "arrow too big" | cft-game `currentGoal` (order: race > chase > map marker `navGoal` > tracked mission > pin > nearest giver) `updateArrow` `stepGoal`, cft-ui `U.hud` (quest card, marker card) | | --hero |
| Missions: text, rewards, order | "typo", "reward too small", "unlocks too early" | cft-content `M(...)` / `S(...)` (search the id or title) | reward / req in the entry | content_check |
| Missions: step logic | "step doesn't complete" | cft-game `updateMissions` `triggerStep` `talkTo` `completeMission` `beginStep` | | gametest (full) |
| Quests page "???" | "shows too much / too little" | cft-kit `mystery` + `quests` view | | ui_test |
| Talking to people, dialog | "dialog stuck", "choices" | cft-ui `U.dialog` `U.choose`, cft-game `chatPed`, cft-fun `F.pedMenu` | | --fun |
| Sweethearts, flirting (E menu) | "flirt never works", "flirt shown for a kid" | cft-fun `flirt` `noFlirt` (kids: cft-world `W.isKid`, `KID_H`) `updateSweet` `sweetMenu` | chance in `flirt` | --fun |
| Street folk, crown | | cft-fun `updateFolk` `folkMenu` `crown` | `D.STREETFOLK`, `D.CROWN_AT` | --fun |
| Pranks, chasers, rivals | | cft-fun `F.prank` `updateChasers` `updateRivals` | `D.PRANKS` | --fun |
| Street events | "UFO too rare" | cft-fun `startEvent` `updateEvent` (`eventT` in `F.tick`) | `D.EVENTS` | --fun |
| Loot, gear, shields | "drops too rare", "shield invisible" | cft-rpg `drop` `make` `makeGear` `add` `equip` `lookParts`, cft-world `W.shieldMesh` | `D.RPG` (QUALITY, SOURCES, GEAR) | --rpg --hero |
| Talents, reputation, achievements | | cft-rpg `learn` `repTick` `achTick` | `D.RPG.TALENTS/FACTIONS/ACH` | --rpg |
| Wardrobe (slots, one thing each) | "slot list wrong", "can't swap", "badge" | cft-ui `U.wardrobe` `wardPick` `wardDraw` `onWardClick` `fxChips`, cft-game `wornIn` `wearShop` `takeOff` `slotOptions` `wearFx` `migrateWear`, cft-rpg `equip` `worn` `spare`; CSS `.cft-ward*` `.cft-wslot` | `D.WEAR_SLOTS`, gear `slot` in `D.ITEMS` | --hero |
| Actor Troop cast models (you or a giver as a real 3D person) | "model floats", "arm bends wrong", "giver should be X", "portrait wrong", "model missing" | cft-world "the cast as real people" (`MODEL_JOINTS`, `castModel` loader, `wearModel` hides the built parts, `syncModels` in `draw`: bones copy the figure's joints, LipLower mouth, lids blink, hand slots follow the palms), `W.person` (look.model); cft-game `castModelFor` `castLook` `G.refreshCast`; cft-ui `castPick` (move-in screen + `U.lookEditor`), CSS `.cft-castb`; data `D.CAST_MODELS` (generated block in cft-content.js); build `tools/cast_models/build.py` (Godot export -> slim -> R2 -> portraits `cast-faces.jpg`) | `GIVER` + `ORDER` in build.py | --castshots |
| Character size (`CHAR_K` 0.77: 10% bigger since 2026-12-16, was 0.7) | "people too small/big", "bubble too high", "camera too close", "bike too big for the rider" | cft-world `CHAR_K` (W.person, W.animal, `SMALL_RIDE`, spawnPed wheels), `CAM_DIST` + `updateCamera`, `W.say` (bubble over any size); cft-fun spawnMonster size, cft-rpg rare size, cft-chaos `critterModel`; heights elsewhere use `W.charH(h)` (shots, jets, web, arrow in cft-game `updateArrow`, name tags); cft-cine `makeShot` pulls the camera in by `CHAR_K`. MEGA figments (cft-camp) keep full size; cars are `CAR_K` (0.8, 2026-12-02) | `CHAR_K`, `CAM_DIST` | --people, --models |
| Townspeople (realistic passers-by) | "passer-by looks wrong", "same person twice", "kid looks like an adult", "people float" | cft-world `W.crowdFor` (picker, `look.mk` scale) + `spawnPed`; models shared with the cast code (`modelEntry`, `castModel`, `wearModel`); data `D.CROWD_MODELS` (generated block in cft-content.js); looks `tools/cast_models/mpfb/crowd_looks.py`, build `build.py --crowd` (`mpfb/build_crowd.py`) | `CROWD` in crowd_looks.py | --models |
| Your character's look | "hair clips hat" | cft-world `W.person` (`torsoGeo`, `LIMB`, hair in `hr`) `W.animate`, cft-game `playerLook`, cft-ui `U.lookEditor` | | --people --models |
| Faces, body shapes, silly extras on people | "eyes look sleepy", "too many silly hats" | cft-world `W.person` (face block, `ARM_Z`), `W.randomLook` (`silly` chance, `fig`), `W.SILLY` | | --models |
| Car shapes, silly roof loads, car size | "wheels too small", "roof duck clips", "cars too big" | cft-world `CAR_SPEC` `carShape` `carLights` `W.vehicle`, `W.SILLY_CARS` (chance in `spawnCar`); size: `CAR_K` (next to `propGeo`: `carGeo` for parked cars, group scale in W.vehicle, traffic `len`) + drive `radius` in D.VEHICLES | `CAR_K` | --models |
| Animals | "dog looks odd" | cft-world `W.animal` | | --models |
| People and traffic | "streets empty", "cars stuck" | cft-world `updateLife` `spawnPed` `spawnCar` | `D.TUNE.world` | --shots |
| Shops, buying | "can't buy", "price" | cft-ui `U.shopPanel`, cft-game `G.buy` | `D.ITEMS`, `D.KINDS[kind].sells` | gametest |
| Businesses, turf, homes | | cft-game (`G.buyBiz`, turf: `updateTurf`, homes: `U.homePanel`) | `D.BUSINESSES`, `D.CREWS`, `D.APARTMENTS` | gametest |
| HUD chips, buttons | "button too small on phone" | cft-ui markup at the top of `create`, `U.hud.frame`; CSS `/* ===== the HUD redesign` block (end of app.css) | | --campshots, ui_test --shots |
| Phone apps | "Street life card wrong" | cft-ui `render` + `VIEWS.<app>` (e.g. `VIEWS.street`) | | --heroshots |
| Buildings, roads, pavements | "pavement over the road", "roof ledge odd" | cft-world `buildSub` `addWalls` `cornice` `gable` `roofClutter`; constants `KERB_Y` `paveCol` | | --heroshots |
| Ground textures (road, pavement, grass, plaza look) | "grass too yellow", "tiles too big", "cracks too strong", "sidewalk uninviting" | cft-world `TEX` (m = size, k = detail, real = photo colour), `TL`, `groundify` (shader), `loadGround`; road and pavement come from `tools/ground_render.py` since 2026-12-15 (asphalt, cast slabs; colours `paveCol` `kerbCol` `kerbSide`, borough `L.pc`); the kerb strip + its stone sides are drawn in buildSub (pavements block); which surface gets which photo: `AREA[k][3]`, `ROAD_STYLE.*.l`, `TERRAIN_COL`; photos + normal maps: `tools/ground_render.py` (Blender), normals in `loadGroundNormals` / `drawnNormals`, strength `TEX[i].nk` | | --ground |
| Rain, puddles, wet streets | "too wet", "never stops raining", "puddles too shiny" | cft-world `rainWant` (when), `rainFall` (drops), `WET_COLOR` (puddles, damp), `W.wetness`; cft-post `refl` | `--balance` |
| Walls, shopfronts, fire escapes, street clutter | "walls too dirty", "too much stuff on the pavement", "remove the bin bags" | cft-gfx `facade` + `WALL_TEX`; cft-world `streetFront`, `PAVE_MIX`, `PAVE_AT` | `--chaos` |
| Tree, bench, pole, decor surface detail (bark, leaves, wood, metal, weathering) | "bark too strong", "leaves sparkle", "bench looks plastic" | cft-gfx `MAT_TEX` (metres per tile, colour strength, bump), `matSample` + bump in `pbr`; classes from cft-world `PROP_K` / `kOf`; textures `tools/material_render.py` | | --models |
| Figment model textures | "orc looks flat", "fish too shiny" | `tools/monster_render.py` `RECIPE` (surface + roughness per model), cft-world `loadMonsters` | | --monsters |
| Street names painted on the road | "names too big", "name upside down", "names overlap at a corner" | cft-world `streetNames` (runs between sharp corners, cut at crossings with other named streets, whole names only, one reading direction per street) `nameMat` (texture = name + one word gap, repeated) `nearestRoad`, tint in `W.setClock` (`nameTint`) | `NAME_CAP` (letter height = street width / 4 / NAME_CAP), `NAME_MAX` | --ground (g8-street-name), --wild |
| House numbers on the walls | "plate too small", "number on the wrong wall" | cft-world `houseNumbers` (street point -> address point -> first wall; atlas per sub-tile, `s.hnMat` disposed in `dropSub`), `W.hnPlates` | `HN_PLATE` (0.3 m high), `HN_MAX` per sub-tile | --ground (g9-house-numbers), --wild |
| Boroughs (names, colours, banners, HUD chip) | "wrong borough", "two boroughs look alike", "banner too small", "chip covers the clock" | cft-world `LOOKS` `districtAt` `assignLooks` `pumpBoroughs` `PROP.banner` `dashes` (`DASH`), cft-tiles `places`, cft-rpg `boroughTick`, cft-ui hud tick (`[data-boro]`), CSS `.cft-boro` `.cft-banner.boro` | `BORO_MIX`, `BORO_R`, `LOOK_GAP` | --boro --boroshots |
| Trees, bushes, lamps, halos, street furniture | "too many spruces", "bushes everywhere" | cft-world `TREE` / `TREE_LO` `treeKind` `leafShell`, `BUSH` (placed in `plantTrees`), tree colours in `buildSub`, `PROP`, `layProps`, halos in `W.setClock` | | --models --heroshots |
| Sky, day/night, lighting, shadows | "night too dark" | cft-world `W.setClock` (`SKY`, `SKY_TOP`, `LIGHT`), lights at the top of `create` | | --shots |
| Performance | "laggy", "low fps" | cft-world quality governor `PERF_LEVELS` `applyPerf` `perfTick` (`W.perf()`, `W.setPerf(n)`), `syncModels` culling, `lodSub` shadow reach, `LOD_R` (full models only near you), `layProps` (density), bushes in `plantTrees`, `SHADOW`, `D.TUNE.world`; `W.renderInfo()` | `PERF_LEVELS` rows | real device |
| Music, sounds | | cft-game `music` / `MUSIC`, `G.sfx` | | |
| Saving | "progress lost" | cft-game `doSave`, cft-kit `persist` `loadSave`, server `server_code/Game.py` `put_save` | | ui_test |
| Pages outside the game (Life, Quests, Album, Ranks, Landing) | | `client_code/Pages/<Name>/` (template + Python), data from cft-kit `VIEWS` | | ui_test |
| Decor (gnomes, planters, mushrooms, ducks, flags...) | "too many gnomes", "a couch on the road", "parks still empty" | cft-world `DECOR` (shapes) `layDecor` (`PAVE_MIX`, `AREA_DECOR`, the `d +=` step) `decorInst` | `DECOR_HP` (hits), `DECOR_TINTS`, `DECOR_HI` | --chaosshots |
| Mayhem meter, aura | "meter cashes in too fast", "aura spam" | cft-chaos `C.add` `rankUp` `bank` `drawMeter` `C.aura`, CSS `.cft-mayhem` | `D.TUNE.chaos.comboT`, `D.CHAOS.RANKS/POINTS/AURA` | --chaos |
| Ranged weapons (yours) | "balloon misses", "boomerang never comes back", "aim jumps", "can't shoot up" | cft-chaos `C.fire` `aimShot` `updateShots` `impact`, cft-fun `F.attack` (proj branch) + `F.shoot` (bubble shots, 3D since 2026-11-23); height for all ranged (incl. water/foam `aimDir` `inJet` in cft-camp) = sight point or cft-world `W.aimEl` (`AIM_BIAS`); test `game_test.py --eval tools/live/upaimtest.js` | weapons in `D.ITEMS` (rate, speed, splash, pellets) | --chaos |
| Ranged / flying figments | "tomato guy too accurate", "gull too high", "can't parry shots" | cft-chaos `C.rangedAI` `enemyShot` `flyTick` `shotHitsPlayer`, cft-fun updateMonsters (rangedAI call) | `D.MONSTERS` spitter/tomato/gull/wifi (`ranged`, `fly`), `D.TUNE.chaos.enemyShots` | --chaos |
| Jetpack, glide-brella, hoops | "fuel runs out too fast", "glide too slow" | cft-chaos `W.flyHook` `flightTick` `hoopTick`, cft-world updatePlayer (gravity) | `D.TUNE.chaos.jet*`, `glide*` | --chaos |
| Toys (piñatas, balls, manholes, cushions, tube men) | "ball too bouncy", "manhole too strong" | cft-chaos `pinataHit` `ballTick` `holeTick` `cushionTick` `tubeTick` `toyTick` `C.meleeHit` | `D.TUNE.chaos` counts | --chaos |
| Critters, brainrot, the Dex | "snail too fast", "never see brainrot" | cft-chaos `critterModel` `critterTick` `snap` `C.interaction`, cft-ui `VIEWS.chaos` | `D.CHAOS.CRITTERS/BRAINROT`, `D.TUNE.chaos.brainrot` | --chaos |
| Fart, porta-potty, meme chatter | "fart too loud", "chatter too often" | cft-chaos `C.fart` `fartSound` `hide` `stinkBomb` `chatterTick` | `D.CHAOS.CHATTER/KIDS/FART`, `D.TUNE.chaos.chatter` | --chaos |
| Chaos street events (Ohio, glitch, cats & dogs, cheese, 6-7, balloons) | "glitch too long" | cft-chaos `C.startEvent` `C.updateEvent` `C.endEvent` (via cft-fun startEvent) | `D.EVENTS` (chaos: true) | --chaos |
| Sky (blimps, balloons, whale) | "blimp text" | cft-chaos `skyTick` `blimpModel` | `D.CHAOS.BLIMPS` | --chaosshots |
| Hit-stop | "game freezes on hits" | cft-game `frame` (`rt.hitstop`), cft-chaos `hitstop` | `D.TUNE.chaos.hitstop` | --chaos |
| Start over (new life) | "restart doesn't reset money/level" | cft-kit `CFT.reset` + `mountGame` onReset (`CFT.wiping`), cft-ui settings `case 'reset'`, server `reset_save` | none | node tools/testing/reset_test.js |
| The opening (3 immortal minutes) | "too long", "too few figments", "lands too far from home", "got an achievement in the dream", "dream shooters" | cft-camp `K.startIntro` `introTick` `endIntro` `wakeUp` (fever dream: the whole save back from `dreamSave`, `DREAM_KEEP`) `dreamGuns` `K.shrug`, cft-game `startWorld` (introPending) `G.dreaming` (no saves), cft-rpg `tick` + cft-ui `U.banner` (`DREAM_QUIET`) | `D.CAMPAIGN.INTRO_SECS`, `D.TUNE.camp.introFoes` | --camp |
| Crazy list (one more per mission), mission cap | "storms too early", "show 4 missions" | cft-camp `K.allow` `tierTick` `K.capOpen`, cft-game `G.allow` `G.openMissions` | order of `D.CAMPAIGN.WILD`, `D.CAMPAIGN.CAP` | --camp |
| Ammo, crates | "runs out too fast", "crates too far" | cft-camp `K.useAmmo` `manageCrates` `K.collect`, cft-fun `F.attack` (useAmmo) | `D.TUNE.camp.ammo*`, `crate*`, weapon `ammo` in `D.ITEMS` | --camp |
| Water / lightning / extinguisher | "zap too weak", "water knocks too far" | cft-camp `K.power` `waterBlast` `zap` `bolt` `sprayTick` `aimDir`, cft-ui keys 1/2/3 + `[data-pw]` | `D.TUNE.camp.water*`, `volt*`, `wetMul`, `foamMax` | --camp |
| Fire | "spreads too fast", "hurts too much" | cft-camp `K.spawnFire` `fireTick` `douse`, cft-world `W.onWreckFire` (hitProp) | `D.TUNE.camp.fire*` | --camp |
| Lightning storms | "too many strikes" | cft-camp `startStorm` `stormTick`, CSS `.cft-stormfx` | `D.TUNE.camp.storm*`, `strikeEvery` | --camp |
| MEGA figments | "too tanky", "stomp unfair", "heart too high" | cft-camp `K.spawnMega` `megaTick` `startAttack` `dizzy` `hitMega` `killMega` `K.meleeHit` `K.shotHit` `megaSpawner`, CSS `.cft-boss` | `D.TUNE.camp.mega*`, `D.CAMPAIGN.MEGA` | --camp --campshots |
| Secrets in tight gaps | "secret in a wall", "can't reach it", "too few" | cft-camp `K.analyse` `reachable` `enclosure` `secretTick` `openSecret` `K.interaction` | `D.TUNE.camp.secret*`, `D.CAMPAIGN.SECRET_LOOT/NOTES` | --camp |
| Bouncy world, roofs, wall jumps | "bounce too high", "can't climb", "stuck on a roof" | cft-world `updatePlayer` (wall jump, mantle, prop bounce, roof landing), `collide` (footY), `W.roofAt`; cft-camp `W.stompHook` `W.onPropBounce` | numbers in updatePlayer (×1.55 wall jump, 11.5 bounce) | --camp |
| The HUD layout, map size | "chip covers the map", "hotbar too big on phone" | cft-ui markup at the top of `create`, `U.hud.frame` `missionList` `U.mapSize`; cft-camp `hud()` (hotbar counts, mission count, boss bar); CSS `/* ===== the HUD redesign` (end of app.css) | `--mm` sizes in the CSS | --camp --campshots |
| Climbing, stamina donut | "climbing too slow", "drains too fast", "sticks to walls" | cft-world `updatePlayer` (`player.climb`, grab/let go/climb-jump), cft-wild `W.stam` `staminaTick` `drawDonut`, CSS `.cft-donut` | `D.TUNE.wild.climb/hang/climbJump/regen/stamMax/tired*` | --wild |
| Umbrella glide, updrafts | "falls too fast", "no lift over fire" | cft-wild `W.flyHook` wrapper, `updraftAt` | `D.TUNE.wild.glide/glideSink/draftUp` | --wild |
| Perfect dodge, flurry, slow motion | "dodge window too tight", "slow-mo too long" | cft-wild `X.perfectDodge` `slowmo` `airAim`, cft-fun `strike` (top) + `F.attack` (flurry), cft-game `frame` (`rt.slowmo`) | `D.TUNE.wild.dodgeWindow/flurry*/slowK/airAim*` | --wild |
| Chemistry (metal arcs, steam, soaked) | "lightning arcs too far" | cft-wild `X.conduct` `X.steam` `X.soak`; calls in cft-camp `zap` `strikeGround` `waterBlast` `fireTick` `stormTick` | `D.TUNE.wild.arc*/steam*` | --wild |
| Rooftop antennas, giggles | "antenna floating", "too many antennas" | cft-wild `viewTick` `antenna` `tuneIn` `X.interaction` `X.markers` `giggleTick` | `D.TUNE.wild.viewCell/viewMinH/giggleR` | --wild |
| Legs in the ground (pavements, roads) | "feet sink into the pavement / the road" | cft-world `lchunks` + `roadLift` (drawn road lift, 0.5 m grid `LCELL`), `pchunks` (registerSub), `paveAt` `standAt` `surfaceAt` `segPoint`; road quads split across in buildSub (`dquad` maxE) | `KERB_Y` (0.2 m, next to `standAt`), `ROAD_STYLE.*.y`; figures/props/decor placed with `standAt` / `W.standAt`, not `groundAt` | --wild --balance |
| Shooter slot 5, the belt, the scroll wheel | "wheel switches too fast", "shooter not in slot 5", "can't hold to fire" | cft-aim `A.pickGun` `A.cycle` `A.addGun` `fireGun` `syncGun` `gunHud` `W.onWheel` (60-unit steps), cft-fun `F.shoot` `syncWeapon` (`F.handOverride`), cft-game `G.buy` `wearShop` `slotOptions`, cft-ui `SLOT_KEYS` + `[data-pw="gun"]` | weapon `rate`, `ammo` in `D.ITEMS` | --balance |
| Shooters lying around town | "too many / too few", "always the same one" | cft-aim `cacheTick` `pickGunKind` `spawnCache` `takeCache` `A.markers` | `D.TUNE.aim.gunDrops/gunDropMin/gunDropMax/gunAmmo` | --balance |
| Bonk reach on the ground | "arc too bright", "reach looks wrong", "covers my feet" | cft-fun `F.reachInfo` `F.trueReach` (`REACH_BODY`), cft-world `W.reachMarker` `updateReach` `reachGeo`; setting `settings.reach` | `REACH_BODY` 0.6 | --balance |
| Weaknesses (WEAK! / RESISTS) | "wisp too tough", "water does nothing" | `D.MONSTERS[k].weak` (cft-content, the `WEAK` table), cft-fun `hitMonster` + `F.weakMul`; `type` on every hit object | Admin > Balance (Figments) | --balance |
| Level curve, health, damage growth, champions, guardians, rares | "levels too slow", "guardian too tanky" | `D.calc` (cft-content), `D.TUNE.player`, `D.TUNE.monsters.hpGrow/champ*`, `D.TUNE.bosses`; server `Game.level_of` + `Balance.tune` | Admin > Balance | --balance, server tests |
| Admin > Balance wiki, live test, publish | "wiki shows wrong numbers", "live test doesn't reach the game" | cft-wiki.js (`VIEW.*`, `num`, `foe`, `ctx`), cft-kit `CFT.balance` `CFT.mountWiki`, cft-game `G.applyBalance` (storage listener), `D.applyBalance`, server `server_code/Balance.py`, `client_code/Pages/Admin` (`balance_part`) | localStorage `cityfuntime.balance.draft`, `app_settings` `balance` | --balance, harness `?wiki=1` |
| Colour blocks (grey until freed) | "too grey", "streets never come back", "targets too high", "border line visible" | cft-color `worth` `isFree` `progress` `scan` `checkDone` `layerNews` `C.visit` `C.freed` `C.secret` `C.onKill` `ease` `C.hud` `C.summary`; cft-world "colour blocks" (`greyify` `cgPatch` layers, `W.setBlockColor` `W.colorWave` `greyCol`); cft-ui `VIEWS.colour` + `[data-colour]`; docs/colour-blocks.md | `D.TUNE.color` (libTarget, wOutpost, wMetro, wShop, wMadeUp, secretTarget, killTarget, minSat, reward*) | --color |
| Name plates over figments | "plate too small", "bar covers the head", "plate on a far figment" | cft-world `W.foePlate` (`PLATE_RANK`), cft-fun `placePlate` `plateTick` `rankOf` `foeTick` (55 m), cft-camp MEGA plate in `hud()` | | --color --combat |
| Looking up / down | "can't look at the sky", "camera dips into the ground" | cft-world `look` (pitch -1.25..1.35), `updateCamera` (`tilt` below -0.2) | | --color |
| Weapon numbers (arc, strength +, crit, defence, block) | "pan arc too wide", "defence does nothing" | cft-content `D.WEAPON_DEFAULTS` (written into every weapon), cft-rpg `modWeapon` (add, crit), cft-fun `F.armor` (def) `F.blockPower` (block) `scaleFor`; wiki Weapons tab | `D.ITEMS.*.weapon` | --color |
| Light through the day | "noon too bright", "sunset not orange enough", "night too blue" | cft-world `LIGHT` (key hours) `lightAt` `W.setClock` (sun height, `POST.params` grade) | the `LIGHT` rows | --balance, --shots |
| Four-corner HUD | "something in the middle of the screen" | cft-ui markup (`.cft-tl/.cft-tr/.cft-bl/.cft-br`), CSS "the four corners" block (end of app.css) | 40vw/40vh caps in the CSS | --wild (corner check) |
| Right-mouse sight, slots 1-4 | "sight off-centre", "camera too close when aiming", "left click didn't fire" | cft-aim `A.setAim` `A.select` `A.fire` `A.tap` `aimTick`, cft-ui input (`SLOT_KEYS`, mousedown/up), cft-world `updateCamera` (`cam.aimK`, shoulder 0.85, fov 50), `W.rayCast`; CSS `.cft-sight` | `D.TUNE.aim.range` | --aim |
| Web shooter, split-leg pose (`webK` in cft-world updatePlayer) | "web too slow", "doesn't stick", "pulls through walls" | cft-aim `shootWeb` `strandTick` `wallAhead` `W.onTetherEnd`, cft-world updatePlayer (`W.tether` block + arrival after collide) | `D.TUNE.aim.web*` | --aim |
| Rainbow floor guides, Dex NEW tags | "too many rainbows", "can't see the trail" | cft-aim `scanTick` `guideTo`, cft-world `W.guide` `CHEV` `updateArcs` | `D.TUNE.aim.guide*/megaR/rotR/critterR` | --aim --aimshots |
| Weapon reach / arcs | "pan too short", "yo-yo hits too many", "arc too bright" | weapons in `D.ITEMS` (`reach`, `arc`, `cd`, `hits`), cft-fun `F.attack` (`arcDot`, `spin`), cft-world `W.swing` `arcFx` `W.showReach` | | --aim |
| Figment scaling, level cap | "figments too tanky at 30", "too easy" | cft-fun `F.scaleFor` `spawnMonster`, cft-game `levelOf`, server `Game.py level_of` | `D.TUNE.monsters.gearShare/lifeShare/armorShare/challenge*` | --aim --combat |
| Gabled roofs | "fell into a roof", "can't walk up the roof" | cft-world `gableRise` `roofTop` `roofAt` `collide` | | --aim |
| Dex gallery, Dex photos | "photo missing", "Dex app wrong" | cft-ui `VIEWS.dex`, cft-chaos `snap` `savePic` `C.dexPics` `C.summary`, cft-game `takePhoto` | | --aim |
| Car stunts: air, flips, landings | "car flips too slow", "lands crooked and wipes out", "too floaty" | cft-world `carVertical` `carAirTick` `carLaunch` `rampAt` (drive branch of updatePlayer, `STUNT` = D.TUNE.stunt), avatar pivot at the end of updatePlayer | `D.TUNE.stunt` (airG, hop, flipRate, spinRate, rollRate, landTol, spinTol, assist, pivot) | --stunt |
| Stunt courses: ramps, rings of fire, boost arrows, bullseyes | "ring too high", "ramps in the way", "too few ramps" | cft-stunt `plan` (where rings hang) `build` `rampGeo` `fireRing` `findSpot` `fill` `touchTick` `throughRing` | `D.STUNT.KINDS`, `D.TUNE.stunt` (count, minD, maxD, dropD, apart, boostMul, boostSecs) | --stunt --stuntshots |
| Stunt scoring, trick names, wipeout jokes | "stunts pay too little", "trick name wrong" | cft-stunt `W.onCarLand` `W.onCarTrick` `award` | `D.STUNT.PTS/WIPEOUT/AIR`, `D.TUNE.stunt` (ptsPerCoin, cashCap, ptsPerXp, streakT, minAir) | --stunt |
| Mission givers: where they stand, where you stand in the talk | "giver inside a shop", "standing weird in the scene" | cft-world `W.standSpot` (pavement in front of the spot, facing the street, `slot` 1.6 m apart) `W.stageBefore` `clearAt`; cft-game `updateActors` (slot, `fixed` retry, idle `standYaw`); cft-cine `Cn.play` (stageBefore 1.6 m when within 12 m) | | --cine |
| Mission scenes: camera shots, cards, skip | "camera inside a wall", "close-up too close", "title card too long", "can't skip" | cft-cine `makeShot` (two/close/ots/low/crane/hero), `pickSide`, `fit`, the `kinds` lists in `Cn.play`, card timings (`wait(1900)`, chapter `dur`); cft-world `cineCamera` | | --cine --cineshots |
| Mission voices: wrong word, wrong voice, missing line | "Max says 'F-I-N-E'", "Rosa sounds wrong", "no voice on this line" | tools/vo_lines.mjs `voiceText` (`ACR`, times, `{name}`/`{kid}`/`{place}` words), tools/voice_missions.py `VOICES`, then re-render + `r2_deploy.py --only=vo/cft/` | `VOICES` (voice, speed, pitch) | --cine (every line has a clip) |
| Announcer: wrong line, too chatty, silent for something | "announcer says Nice work for X", "too much talking", "no voice when I free a store" | cft-cine `C.SHOUT.match` (regex per banner title), `C.SHOUT.ev` (line + priority), `C.SHOUT.praise`, queue in `nextShout` (2 kept, 12 s, gap 700 ms); new lines -> voice_missions.py + r2_deploy | `VOICES.announcer` | --cine (announcer checks) |
| Faces: eyes, brows, nose, lips, head shape | "nose too big", "eyes too far apart", "brows look like blocks" | cft-world `HEAD_ROWS` `headBump` `headGeo` `headZ`, face block in `buildPerson` (after `const fz`) | | --models (m1b, m1c) |
| Graffiti: how many, where, which pieces | "too much graffiti", "graffiti floating", "a word I don't like" | cft-world `GRAFFITI_SHARE`, `graffitiSpot` (size, height), `graffitiAtlas` (`WORDS`, `character`) | `GRAFFITI_SHARE` | --models (m8-graffiti), --fun (share) |
| Talking animation, mouth, cheer | "mouth too big", "arms flap too much", "giver doesn't cheer" | cft-world `W.mouth`, poses `talk` `cheer` `phone` in `W.animate`; cft-game `updateActors` (`cheerT`) | | --cine --cineshots |
| Subtitles, call card, letterbox look | "subtitles too small on phone", "bars too thick" | app.css block "voiced cinematic missions" (`--bar`, `.cft-cine-sub`), cft-cine `buildOverlay` | | --cineshots (also WINDOW=390,844) |
| Play-test panel | | cft-debug.js (`?debug=1`) | | |
| Start screen address ("wrong address", "moved me to another city", "card wrong") | "found the wrong street", "pin far from my door" | cft-addr.js `lookup` `score` `interpolate` `between` `beyond` `parse` (words: `TYPE`, `SAINT`); cft-ui `confirmAddress` `addrLookup` `streetTile` `ADDR_BADGE`; CSS `.cft-addr*` | score weights in `score`, `NEAR_M`, `MAX_TILES` | node tools/testing/addr_test.js, addr_live.js, --addr |
| Holes in the ground, cliffs, banks too steep | "huge hole", "grey wall by the river", "square missing" | cft-world `cleanHeights` `decodeTerrain` (`DETAIL_M`, `boxBlur`) `terrainSource` `requestTerrain` (`TERR_TRIES`, `neighbourHeight`) `safeBuild` stand-in ground `t.ph` in pumpTiles, `W.groundCheck` | `SPIKE_M`, `DETAIL_M`, `EXAG`, `URGENT_R` | --holes, --aerial |
| Grass tufts, pebbles (3D ground detail) | "grass too sparse", "pebbles on the road", "laggy in parks" | cft-world `updateDetail` `detCell` `detFill` `detKindAt` `detailMeshes` | `DET_KIND` (per-kind density + height), `DET_R`, `DET_CELL`, `DET_GRASS_MAX` | --ground |
| Old-looking people (not realistic) | "this person looks blocky" | cft-world `W.crowdFor` (`match`), `W.realPerson`, `sillyTopper` (`TOPPER_OF`), `W.setLook`; cft-game `castLook`; data `D.CROWD_MODELS` (`build.py --crowd-manifest`) | | --crowdshots (c5, c6) |
| Road layers flicker / clip / one drawn over another | "road over the pavement", "lines flicker", "grass through the road" | cft-world `PRIO` (layer order), `DEPTH_STEP`, `Geo.prio` + `gprio` in `groundify`, `biasMat` for decals; road `rk` offset in buildSub | `PRIO.*`, `DEPTH_STEP` | --ground |
| Sidewalk ends, corners, gaps | "sidewalk stops in the air", "corner too round", "kerb across a road" | cft-streets.js `plan` (shapes); cft-world `streetPlan` (which roads, footing grids), `layPavements` (drawing), `paveW` (width) | corner radius + footpath reach (2.2 m) in `plan` | streets_test.js, --ground, --wild |
| Kerb, gutter, verge, drains, road lines at junctions | "kerb looks pasted on", "dashes cross the junction", "dirt edge too strong" | cft-world `layPavements` (gutter strip, kerb bevel, drain grates, verge strip), `dashes` (skips junctions), edge lines; colours `kerbBevel` `gutterCol` `vergeCol` `drainCol` | | --ground |
| Street names painted on the road | "names too big", "name clipped", "names too often" | cft-world `streetNames`, `nameMat` | `NAME_K`, `NAME_MIN`, `NAME_MAXH`, `NAME_EVERY` | --ground, --wild |
| Contact shadows under things | "car floats", "no shadow under the bench", "shadow too dark" | cft-world `buildBlobs` (static, per sub-tile), `blobFor` / `updateBlobs` (people, monsters, moving cars), `DECOR_FOOT`, `hideBlob`; opacity in `setClock` | `MAT.blob.opacity` | --ground, --gfx |
| Attack feel: wind-up, contact, hit-stop, flash | "punch feels stiff", "hit lands before the arm", "too much freeze" | cft-world `SWING`, `W.swing`, `W.impactIn`, punch/weapon pose in `updatePlayer`, `swingArcTick`, `hitReact`, `W.hitFlash`, `W.impactFx`, `W.flinch`; cft-fun `F.atImpact` `impactTick`, `hitMonster` (deferred visuals, hit-stop 0.045 / crit 0.075) | `SWING.*` | --combat, --fun |
| Character movement blending | "walk snaps to idle", "lean too strong" | cft-world `W.animate` wrapper (`POSE_BLEND`, smoothed `u.spd`, spring `u.lean`), walk hip roll + idle weight shift in `animatePose` | `POSE_BLEND` | --hero |
| Menu / toast / banner motion | "menu pops in", "closing is jumpy" | cft-ui `leave` (ghost close), banner/feed timings; app.css `--ease-exit` `--dur-exit`, `cft-bin` `cft-dlgin` `cft-phonein` `cft-out`; bars are `transform: scaleX(var(--p))` (set `--p` 0..1, never width) | | ui_test |
| Colour reveal pop + chip pulse | "freed colour too dull", "chip doesn't react" | cft-world `cgPatch` (vibrance x1.16, wave rim), cft-color `C.hud` (`.gain`, `.done`), CSS `cft-cgain` | | --color |

## Tests (pick the narrowest)

| Command (in cityfuntime-forms) | Covers | Time |
|---|---|---|
| `node tools/live/content_check.mjs` | every mission, item, kind, counter reference in cft-content.js | 1 s |
| `python tools/check.py` | Anvil validate, JS syntax, asset hashes, server tests, design check | ~1 min |
| `python -I tools/live/game_test.py --hero` | speed, combat, smashing, cars, outposts, hype, blips, shields | ~2 min |
| `python -I tools/live/game_test.py --chaos` | decor, mayhem, ranged weapons + figments, flying, Dex, toys, chaos events | ~2 min |
| `python -I tools/live/game_test.py --wild` | four-corner HUD, pavements, climbing + stamina, glide + updrafts, perfect dodge, air slow-mo, chemistry, antennas | ~2 min |
| `python -I tools/live/game_test.py --color` | colour blocks (rendered grey vs colour), the three layers, BLOCK RESTORED, the chip + phone app, name plates, looking up, weapon numbers, the raised reach arc | ~3 min |
| `python -I tools/live/game_test.py --balance` | slot 5 shooters + wheel, shooters in town, the bonk reach arc, weaknesses, balance overrides + live draft, feet on roads, light through the day | ~2 min |
| `python -I tools/live/game_test.py --aim` | right-mouse sight + slots, the web, weapon reach + arcs, gabled roofs, scaling, no level cap, rainbow guides, the Dex gallery | ~2 min |
| `python -I tools/live/game_test.py --camp` | HUD + map size, crazy list + mission cap, the opening, ammo, powers, fire, storms, MEGA figments, secrets, bouncy world | ~2 min |
| `python -I tools/live/game_test.py --boro` | borough names, looks, HUD chip, banners, discovery | ~1 min |
| `python -I tools/live/game_test.py --holes` | elevation clean-up, every sub-tile built at six spots, no cliffs (`CFT_START="lat,lon"` = another city) | ~3 min |
| `python -I tools/live/game_test.py --addr` | the start screen's address card: found, map, tap to move the pin, move in at the pin | ~2 min |
| `... --fun` / `--combat` / `--rpg` | street life / monsters, health, guardians / loot, talents | 2-3 min each |
| `... ` (no flag) | everything (gametest + fun + rpg + combat + hero) | 5-7 min |
| `... --heroshots DIR` / `--shots` / `--monsters` / `--people` / `--models` | screenshots to look at (no checks) | 2-3 min |
| `python -I tools/ui_test.py` | the Anvil pages in Docker | ~5 min |

A tiny text or number change: content_check + check.py is enough; a behaviour change: the matching game_test flag.
