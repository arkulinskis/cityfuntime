"""Plays the 3D game in headless Chrome (software WebGL) and prints PASS/FAIL lines. Needs internet (real map tiles).

    python -I tools/live/game_test.py [OUTDIR]            the whole game: gametest.js (missions, shops, turf...), funtest.js, rpgtest.js
    python -I tools/live/game_test.py --game [OUTDIR]     only gametest.js (missions, shops, homes, businesses, turf, saves)
    python -I tools/live/game_test.py --fun [OUTDIR]      only funtest.js (monsters, weapons, strangers, street folk, pranks, events)
    python -I tools/live/game_test.py --combat [OUTDIR]   only combattest.js (monsters, health, guardians, gear you wear)
    python -I tools/live/game_test.py --goals [OUTDIR]    only goaltest.js (every mission step has a goal, timed jobs, the followed goal stays; CFT_START="lat,lon" = a village)
    python -I tools/live/game_test.py --hero [OUTDIR]     only herotest.js (speed, dodge and open, smashing, borrowed cars, outposts, hype, blips)
    python -I tools/live/game_test.py --heroshots [OUTDIR] no tests: the main character update (graphics, a parry, the hype, an outpost, a wreck, blips, night)
    python -I tools/live/game_test.py --chaos [OUTDIR]    only chaostest.js (decor, mayhem, ranged weapons + figments, flying, the Dex, toys, events)
    python -I tools/live/game_test.py --camp [OUTDIR]     only camptest.js (HUD + map size, crazy list + mission cap, the opening, ammo, powers, fire, storms, MEGA figments, secrets, bouncy world)
    python -I tools/live/game_test.py --wreck [OUTDIR]    only wrecktest.js (six ways a building goes, cracks, chains, pieces to kick and bounce on)
    python -I tools/live/game_test.py --build [OUTDIR]    only buildtest.js (materials, build mode, gadgets, the rooftop base, the storm siren)
    python -I tools/live/game_test.py --house [OUTDIR]    only housetest.js (the house gun from a kaiju, knocked-down buildings, recharge, power, telekinesis, rebuilding)
    python -I tools/live/game_test.py --story [OUTDIR]    only storytest.js (the three villains: takeovers and their colours, the snail, every mission of chapters 11-13 played, the endings)
    CFT_GPU=1 python -I tools/live/game_test.py --storyshots [OUTDIR]   pictures of the villains' streets, the snail, the office, the scenes and the phone page
    python -I tools/live/game_test.py --magnet [OUTDIR]   only magnettest.js (the magnet watch, its mission, the weapon ladder in shops, loot and the street)
    python -I tools/live/game_test.py --foes [OUTDIR]     only foestest.js (the figment ladder: 3 kinds at level 1, all at 200, introductions, crews, colours, sizes)
    CFT_GPU=1 python -I tools/live/game_test.py --foeshots [OUTDIR]   pictures: every colour and size, day and night, an introduction, the phone page
    python -I tools/live/game_test.py --life [OUTDIR]     only lifetest.js (the five needs: quiet, loud, quiet again, the cards, the ending; praise that names what you did)
    python -I tools/live/game_test.py --wacky [OUTDIR]    only wackytest.js (the ten wacky street events: each starts, its twist works, pays, ends, leaves nothing behind)
    python -I tools/live/game_test.py --towers [OUTDIR]   only towertest.js (tall buildings are solid from the foot to the top; CFT_START="lat,lon" = another city)
    python -I tools/live/game_test.py --city [OUTDIR]     only citytest.js (the sounds of the city: what is heard where, and what stays silent)
    python -I tools/live/game_test.py --tale [OUTDIR]     only taletest.js (The Runaway Book: every storybook mission, the looks, the voices, the three waves)
    python -I tools/live/game_test.py --rogues [OUTDIR]   only roguestest.js (three more villains, odd machines, super powers, small surprises: a bot plays every mission)
    python -I tools/live/game_test.py --home [OUTDIR]     only hometest.js (your homes: keep them, find them, go in)
    python -I tools/live/game_test.py --payback [OUTDIR]  only paybacktest.js (Percy Premium, King Gnorbert, the gnome charge, time stops while aiming, the sweetheart; CFT_ONLY='"agent"' | '"king"' | '"rest"')
    python -I tools/live/game_test.py --folk [OUTDIR]     only folktest.js (what you hear from the people on the street; nobody and no car in a house)
    python -I tools/live/game_test.py --snag [OUTDIR]     only snagtest.js (the six games round things you collect, played with the real controls)
    python -I tools/live/game_test.py --wild [OUTDIR]     only wildtest.js (four-corner HUD, pavement footing, climbing + stamina, umbrella + updrafts, perfect dodge + flurry, air slow-mo, chemistry, rooftop antennas)
    python -I tools/live/game_test.py --aim [OUTDIR]      only aimtest.js (right-mouse sight, slots 1-4, the web, weapon reach + arcs, gabled roofs, scaling figments, no level cap, rainbow guides, the Dex gallery)
    python -I tools/live/game_test.py --fightcost [OUTDIR]   no tests: health lost in the same fights by a masher, a dodger and somebody standing still
    python -I tools/live/game_test.py --moves [OUTDIR]    only movestest.js (dodge, every attack pattern, turns, the middle-mouse wheel, both hands while focusing, half XP, reachable givers)
    python -I tools/live/game_test.py --gfxset [OUTDIR]   only gfxsettest.js (the graphics button and panel, every preset live, auto, phone settings, pooled objects)
    python -I tools/live/game_test.py --gfxsetshots [OUTDIR] no tests: the graphics panel and the same street on every preset (WINDOW=390,844 = phone size)
    python -I tools/live/game_test.py --scale [OUTDIR]    only scaletest.js at laptop, 1080p, 1440p, 4K and phone sizes (interface scale, nothing outside the window, sharp maps, a real click on the full map, an on-screen pointer, Interface size)
    python -I tools/live/game_test.py --scaleshots [OUTDIR] no tests: the HUD, phone, settings, a choice, wardrobe, map, wheel, level-up, scene cards and start screen at those sizes (SIZES="1920x1080,390x844" = only these)
    python -I tools/live/game_test.py --strike [OUTDIR]   only striketest.js (your attack chains, the buffered press, dodge cancel, ribbon + sparks, openers, shooting + casting poses, both bodies)
    python -I tools/live/game_test.py --strikeshots [OUTDIR] no tests: filmstrips of the attack chains (fists, one-handed, two-handed, poking, openers, casting)
    python -I tools/live/game_test.py --fightshots [OUTDIR] no tests: attack shapes, side jump, low roll, the picker, focusing, the opening (quiet minute, hurricane)
    python -I tools/live/game_test.py --capeshots [OUTDIR] no tests: the jacket cape from all sides, mission letters on both maps, the wheel's path badges, aiming each kind of path
    python -I tools/live/game_test.py --aimshots [OUTDIR] no tests: the sight on a wall, the web pulling, a 360° swing, a rainbow guide, the Dex gallery
    python -I tools/live/game_test.py --balance [OUTDIR] only balancetest.js (slot 5 shooter belt + scroll wheel + shooters in town, the bonk reach on the ground, weaknesses, balance overrides + live draft, feet on roads, light through the day)
    python -I tools/live/game_test.py --cinema [OUTDIR]  only cinematest.js (the cinemas: icon, ticket window, the hall, a film, a date, back on the street); --cinemashots = pictures (CFT_GPU=1)
    python -I tools/live/game_test.py --blocks [OUTDIR]  only blockstest.js (a story per 2 km block: invitations, tickets, the ride, the arrow back, the colour rules)
    python -I tools/live/game_test.py --color [OUTDIR]   only colortest.js (2 km colour blocks that start grey + their three layers, name plates over figments, looking up, every weapon's numbers, the raised reach arc)
    python -I tools/live/game_test.py --stunt [OUTDIR]    only stunttest.js (courses pop up in a car, boost, ramp launch, ring of fire, flips, rolls, wipeout, hop, fire alley, phone app)
    python -I tools/live/game_test.py --megacost [OUTDIR]    no tests: time and health a MEGA fight costs a dodger, a half dodger and a masher
    python -I tools/live/game_test.py --stuntshots [OUTDIR] no tests: a stunt course popping up, the car through a ring of fire, a flip, a MEGA ramp, a fire alley, the phone app
    python -I tools/live/game_test.py --cine [OUTDIR]     only cinetest.js (every mission line voiced, a mission intro as a scene, title + chapter cards, subtitles, skip, phone calls, MISSION COMPLETE, settings)
    python -I tools/live/game_test.py --cineshots [OUTDIR] no tests: the voiced mission scenes (chapter card, title card, a close-up with subtitles, over the shoulder, a phone call, MISSION COMPLETE)
    python -I tools/live/game_test.py --lifeshots [OUTDIR] no tests: the five needs (cards, talks, the Campaign page), the picker, calm / loud / healed streets, desktop + phone
    python -I tools/live/game_test.py --campshots [OUTDIR] no tests: pictures of the campaign update (HUD desktop + phone, the opening, a MEGA figment, fire, a storm, a secret)
    python -I tools/live/game_test.py --chaosshots [OUTDIR] no tests: the chaos update (decor, critters, brainrot, toys, the sky, a jetpack, ranged fights)
    python -I tools/live/game_test.py --boro [OUTDIR]     only borotest.js (borough names, looks, HUD chip, banners, discovery)
    python -I tools/live/game_test.py --boroshots [OUTDIR] no tests: two boroughs side by side, the chip + banner, the big map with names
    python -I tools/live/game_test.py --rpg [OUTDIR]      only rpgtest.js (loot, talents, rested XP, discovery, reputation, achievements, rares)
    python -I tools/live/game_test.py --shots [OUTDIR]    no tests: screenshots of the city by day, at dusk and at night
    python -I tools/live/game_test.py --castshots [OUTDIR]   no tests: Actor Troop cast models (line-up of poses, close-up, you as Ava, a giver)
    python -I tools/live/game_test.py --holes [OUTDIR]    only holetest.js (elevation clean-up, every sub-tile built at six spots, no cliffs: W.groundCheck)
    python -I tools/live/game_test.py --addr [OUTDIR]     the start screen's address check: card + map, tap to move the pin, move in at the pin
    python -I tools/live/game_test.py --aerial [OUTDIR]   no tests: the city from 150-190 m up over six spots (holes in the ground show)
    python -I tools/live/game_test.py --streetshots [--only=outfits,back,bodies,poses,scenes:0-9,moments] [OUTDIR]   no tests: the street-life files
    python -I tools/live/game_test.py --showshots [--only=c8-wedding] [OUTDIR]   no tests: two pictures of every beat of the big scenes
    python -I tools/live/game_test.py --crowdposes [OUTDIR]   no tests: every pose of the passers-by (cft-crowd.js), eight a picture
    python -I tools/live/game_test.py --livingshots [OUTDIR]   no tests: ivy, cloud shadows, leaves, butterflies, fireflies, starlings, northern lights, rainbow
    python -I tools/live/game_test.py --ground [OUTDIR]   no tests: the ground photo textures (pavement, road, lawn, plaza, woods/sand, overview, dusk)
    python -I tools/live/game_test.py --monsters [OUTDIR] no tests: the 15 monster types, a metro guardian, a fight, loot gear on you
    python -I tools/live/game_test.py --long [OUTDIR]     no tests: the Character / Reputation / Achievements apps, a Legendary drop, a rare monster, a level-up
    python -I tools/live/game_test.py --crowdshots [OUTDIR]  no tests: the townspeople (realistic passers-by) line-ups + a street
    python -I tools/live/game_test.py --people [OUTDIR]   no tests: close-ups of the characters (you, passers-by in poses, the look editor)
    python -I tools/live/game_test.py --models [OUTDIR]   no tests: the 3D models up close (faces, silly extras, every vehicle, trees, bushes, animals)
    python -I tools/live/game_test.py --gfx [OUTDIR]      no tests: the graphics overhaul (facades up close, a street, roofs from above, cars, you, dusk, night)
                                                          CFT_QS="&nopost=1" in the environment = the same without post-processing
    python -I tools/live/game_test.py --worldshots [OUTDIR] no tests: streets, a yard, roofs, a park, night, the trees: same spots every time, + triangles / draw calls (--more: the landmarks and the building pieces too)
    python -I tools/live/game_test.py --fxshots [OUTDIR]  no tests: each effect of 2026-12-25 on and off (needs water: CFT_START="45.5262,-73.5695")
    python -I tools/live/game_test.py --lookshots [OUTDIR] no tests: light, sky, god rays, the colour you carry, facades, through the day
    python -I tools/live/game_test.py --eval FILE.js [OUTDIR]   start a game, run FILE.js in the page, print what it returns

It serves the game from theme/assets with tools/live/harness.py (a plain page, no Anvil), starts a fresh guest game in
Montreal's Plateau and runs the scripts inside the page. A few minutes: software rendering is slow, so the tests step the
simulation without drawing (window.CFT_TEST.norender). Not part of check.py. Screenshots land in OUTDIR.
"""
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import threading

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness  # noqa: E402

argv = sys.argv[1:]
evalfile = None
if "--eval" in argv:
    evalfile = pathlib.Path(argv[argv.index("--eval") + 1]).read_text(encoding="utf-8")
    del argv[argv.index("--eval"):argv.index("--eval") + 2]
args = [a for a in argv if not a.startswith("--")]
flags = {a for a in argv if a.startswith("--")}
out = pathlib.Path(args[0] if args else tempfile.mkdtemp(prefix="cft-game-")).resolve()
out.mkdir(parents=True, exist_ok=True)

server = harness.serve(0)  # any free port
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()

START = [
    {"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
    {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.querySelector('.cft-place[data-p=\"0\"]').click(); return true; })()"},
    {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000},
    {"wait": 2500},
]
# CFT_START="lat,lon" in the environment: move in there instead of the Plateau (typed coordinates skip the address check)
_start = __import__("os").environ.get("CFT_START")
if _start:
    START[1] = {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = %s;"
                        " f.requestSubmit(); return true; })()" % json.dumps(_start)}


def script(name, done, result, wait):
    extra = (HERE / "camwalk.js").read_text(encoding="utf-8") + "\n" + (HERE / "megacost.js").read_text(encoding="utf-8") + "\n" if name == "camptest.js" else ""   # window.__camWalk, window.__megacost
    if name in ("roguestest.js", "paybacktest.js") and os.environ.get("CFT_ONLY"): extra = "window.CFT_ONLY = %s;\n" % os.environ["CFT_ONLY"]   # one part of it: '"powers"', '"surprises"', '["k1","k2"]'
    return [{"eval": extra + (HERE / name).read_text(encoding="utf-8")}, {"waitFor": "window.%s === true" % done, "timeout": wait}, {"eval": "window." + result}]


FIGHTCOST = [{"eval": (HERE / "fightcost.js").read_text(encoding="utf-8")}]   # what a fight costs you: window.__fightcost (movestest.js, --fightcost)


# For the screenshots: skip ahead (first mission done, armed, crowned), then stage one scene per picture.
PRE = "const G = window.__cft, W = G.W, s = G.save, F = G.fun, p = W.player.pos; G.ui.closeAll(); window.CFT_TEST = { norender: true, calm: true };" \
      "const look = (x, z, back, pitch) => { const d = Math.hypot(x - p.x, z - p.z) || 1, ux = (x - p.x) / d, uz = (z - p.z) / d; W.cam.yaw = Math.atan2(-ux, -uz); W.cam.pitch = pitch == null ? 0.16 : pitch; W.cam.dist = W.cam.cur = back || 7.5; W.player.face = Math.atan2(-ux, -uz); };" \
      "const near = (list, f) => list.slice().sort((a, b) => Math.hypot(f(a).x - p.x, f(a).z - p.z) - Math.hypot(f(b).x - p.x, f(b).z - p.z))[0];"
POST = " G.stepSim(%d); window.CFT_TEST.norender = false; return 'ok'; })()"


def scene(name, js, steps=40, wait=3000):
    return [{"eval": "(() => { " + PRE + js + POST % steps}, {"wait": wait}, {"shot": name}]


SCENES = (
    scene("1-street", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.money = 400; s.clock = 10.5; s.owned.w_chicken = true; s.equip.weapon = 'w_chicken';"
          "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 11) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.2;", 500)
    + scene("2-shop-sign", "const pl = near(W.places.filter(q => q.made && W.signs().has(q.id)), q => q.pin); const dx = pl.pin.x - pl.x, dz = pl.pin.z - pl.z, d = Math.hypot(dx, dz) || 1;"
            "W.teleport(pl.pin.x + dx / d * 5, pl.pin.z + dz / d * 5); look(pl.x, pl.z, 9, 0.12);")
    + scene("3-traffic-light", "const n = near(W.signals(), q => q), e = n.ends.slice().sort((a, b) => b.sg.w - a.sg.w)[0], sg = e.sg, k = e.end === 1 ? 1 : -1;"
            "const ux = (sg.x2 - sg.x1) / sg.L * k, uz = (sg.z2 - sg.z1) / sg.L * k, b = Math.min(20, sg.L * 0.9); W.teleport(n.x + ux * b + uz * 2, n.z + uz * b - ux * 2); look(n.x, n.z, 10, 0.2);", 120)
    + scene("4-street-folk", "for (let i = 0; i < 30 && !F.folk.length; i++) G.stepSim(30); const a = F.folk[0]; const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);"
            "W.teleport(a.x + fx * 3.5, a.z + fz * 3.5); look(a.x, a.z, 6, 0.2); s.fun.king = 'King'; W.setLook(G.playerLook());")
    + scene("5-phone", "G.ui.phone('street');", 5, 1500)
    + scene("6-ufo", "s.clock = 18.9; F.startEvent('ufo'); const e = F.event; W.teleport(e.x + 9, e.z + 5); look(e.x, e.z, 13, -0.05);", 30)
    + scene("7-night-monsters", "if (F.event) { F.event.t = 999; } s.clock = 23; const f = { x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) };"
            "['slime', 'bin', 'cone', 'sock', 'slime'].forEach((k, i) => F.spawnMonster(k, p.x + f.x * (5 + i * 1.6) + f.z * (i - 2) * 2, p.z + f.z * (5 + i * 1.6) - f.x * (i - 2) * 2, { event: 300 }));"
            "look(p.x + f.x * 6, p.z + f.z * 6, 8, 0.24);", 12)
    + scene("8-night-street", "for (const m of F.monsters) m.t = 9999; s.clock = 22.2; const q = W.randomWalkSpot(p.x, p.z, 40, 200, (x, z, sg) => sg.car && sg.w >= 9) || p; W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 9;", 200)
    + scene("9-dusk-wide", "s.clock = 19.1; W.cam.pitch = 0.5; W.cam.dist = W.cam.cur = 18;", 30)
)

# Close-ups of the people: you from the front, a line-up of passers-by in different poses, the look editor.
PEOPLE = (
    scene("p1-you", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11; s.money = 400; s.owned.w_baguette = true; s.equip.weapon = 'w_baguette';"
          "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 11) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.12; W.showOff = true;", 300)
    + scene("p2-lineup", "W.showOff = false; W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 2.2; const f = { x: -Math.sin(W.cam.yaw), z: -Math.cos(W.cam.yaw) };"
            "const peds = W.life.peds.filter(q => q.type !== 'bike' && q.type !== 'skate').slice(0, 7), poses = [null, 'wave', null, 'dance', null, 'air', null];"
            "peds.forEach((q, i) => { q.ctl = true; q.keep = true; const o = (i - 3) * 1.15, x = p.x + f.x * 5.2 + f.z * o, z = p.z + f.z * 5.2 - f.x * o;"
            "q.obj.position.set(x, W.groundAt(x, z), z); q.obj.rotation.y = W.cam.yaw + Math.PI; W.animate(q.fig, 0, 0.4 + i * 0.3, poses[i]); });"
            "W.avatar.visible = false; window.__lineup = peds;", 3)
    + scene("p3-walkers", "(window.__lineup || []).forEach(q => { q.ctl = false; q.keep = false; }); W.cam.dist = W.cam.cur = 6; W.cam.pitch = 0.16;"
            "const t = near(W.life.peds.filter(q => !q.ctl && q.type === 'walk'), q => q.obj.position); if (t) { const o = t.obj.position; W.teleport(o.x + 3, o.z + 2); look(o.x, o.z, 5, 0.14); }", 25)
    + scene("p4-cast", "const a = [...G.rt.actors.values()][0]; if (a) { W.teleport(a.x + 2.2, a.z + 1.5); look(a.x, a.z, 4.5, 0.12); }", 40)
    + scene("p5-look-editor", "G.ui.lookEditor();", 5, 2500)
    + scene("p6-run", "G.ui.closeAll(); W.showOff = false; W.controls.enabled = true; W.cam.dist = W.cam.cur = 5; W.cam.pitch = 0.18; W.cam.yaw += 2.4; W.input.f = 1; W.input.sprint = true; s.energy = 100;", 40)
)

# The 3D models up close (realism pass 2026-11-17): faces, the silly extras, every vehicle, silly roof loads, the four tree
# kinds and the bushes, animals, and a street. Objects are put in front of the camera (window.__mo) and cleared each scene.
MO = ("(window.__mo || []).forEach(o => W.scene.remove(o)); window.__mo = []; W.avatar.visible = false; W.showOff = false;"
      "const f = { x: -Math.sin(W.cam.yaw), z: -Math.cos(W.cam.yaw) };"
      "const put = (o, ahead, side, turn) => { const x = p.x + f.x * ahead + f.z * side, z = p.z + f.z * ahead - f.x * side; o.position.set(x, W.groundAt(x, z), z); o.rotation.y = W.cam.yaw + Math.PI + (turn || 0); W.scene.add(o); window.__mo.push(o); return o; };"
      "const person = (look, ahead, side, pose, turn) => { const g = W.person(Object.assign(W.randomLook(look.seed || 1), look)); W.animate(g, 0, 0.5, pose); return put(g, ahead, side, turn); };")
MODELS = (
    scene("m1-faces", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11;"
          "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 11) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.02; W.cam.dist = W.cam.cur = 1.0;" + MO +
          "[{ seed: 3, fig: 0.1, beard: true, silly: null }, { seed: 8, fig: 0.9, long: true, style: 1, silly: null, glasses: false }, { seed: 12, fig: 0.4, glasses: true, silly: null, skin: 0x6b4126 }, { seed: 21, fig: 0.8, style: 4, silly: null, skin: 0xd39d6c }]"
          ".forEach((l, i) => person(l, 1.9, (i - 1.5) * 0.62, null));", 20)
    + scene("m1b-face-closeup", "W.cam.pitch = 0.0; W.cam.dist = W.cam.cur = 1.0;" + MO +
            "const fs = [{ seed: 8, fig: 0.9, long: true, style: 1, silly: null, glasses: false, hs: 1, skin: 0xf1c9a5 }, { seed: 3, fig: 0.1, beard: false, silly: null, skin: 0xb57b4a }, { seed: 30, fig: 0.5, silly: null, hair: 0x8a8a8a, skin: 0xe9b98f, beard: true }]"
            ".map((l, i) => person(l, 3.0, (i - 1) * 0.34, null)); const hd = fs[1].position, hy = hd.y + 1.535 * (fs[1].scale.y) + 0.12;"
            "W.cine = { pos: { x: p.x, y: hy, z: p.z }, look: { x: hd.x, y: hy - 0.02, z: hd.z }, fov: 13 };", 20)
    + scene("m1c-face-threequarter", "const o = window.__mo[0], hy = o.position.y + 1.535 * o.scale.y + 0.12, a = W.cam.yaw + 0.75;"
            "W.cine = { pos: { x: o.position.x + Math.sin(a) * 1.1, y: hy + 0.05, z: o.position.z + Math.cos(a) * 1.1 }, look: { x: o.position.x, y: hy - 0.01, z: o.position.z }, fov: 22 };", 20)
    + scene("m2-silly", "W.cine = null; W.cam.dist = W.cam.cur = 4.2; W.cam.pitch = 0.06;" + MO +
            "W.SILLY.forEach((k, i) => person({ seed: 40 + i, silly: k, h: 1, dress: false }, 4.2, (i - 4.5) * 0.85, i % 3 === 1 ? 'wave' : null));", 20)
    + scene("m3-cars", "W.cam.dist = W.cam.cur = 7; W.cam.pitch = 0.2;" + MO +
            "['car', 'suv', 'sports', 'taxi', 'police', 'van'].forEach((k, i) => put(W.vehicle(k, [0xe8453c, 0x2b6cb0, 0xf2b134, 0, 0, 0xf4f1ea][i]), 9 + (i % 2) * 6, (Math.floor(i / 2) - 1) * 3.4 + (i % 2) * 1.6, 0.9));", 20)
    + scene("m4-big-and-silly", "W.cam.dist = W.cam.cur = 8; W.cam.pitch = 0.22;" + MO +
            "put(W.vehicle('bus'), 14, -5, 0.8); put(W.vehicle('truck'), 9, 1.5, 0.8); W.SILLY_CARS.forEach((k, i) => put(W.vehicle(i % 2 ? 'suv' : 'car', [0x2f9e6e, 0x7b52c7, 0x3aa6b9, 0xb9c0c8, 0xe8453c, 0xff8a3d][i], { silly: k }), 18 + (i % 3) * 5, (Math.floor(i / 3) * 2 - 1) * 4 + 6, 0.8));", 20)
    + scene("m5-trees", "W.cam.dist = W.cam.cur = 9; W.cam.pitch = 0.08;" + MO +
            "[0, 1, 2, 3].forEach(k => put(W.treeMesh(k), 14, (k - 1.5) * 5)); [0, 1, 2].forEach(k => put(W.bushMesh(k), 9, (k - 1) * 2.4));", 20)
    + scene("m6-animals", "W.cam.dist = W.cam.cur = 1.6; W.cam.pitch = 0.3;" + MO +
            "[['dog'], ['cat'], ['pigeon'], ['duck'], ['dog', 0x2b2b2b]].forEach((a, i) => { const g = W.animal(a[0], a[1]); W.animate(g, 0, 0.3); put(g, 2.2, (i - 2) * 0.6, 0.5); });", 20)
    + scene("m8-graffiti", "W.cine = null; (window.__mo || []).forEach(o => W.scene.remove(o)); window.__mo = []; W.avatar.visible = true; const gq = W.graffitiNear(p.x, p.z, 400).filter(q => q.w > 4)[0] || W.graffitiNear(p.x, p.z, 400)[0];"
            "if (gq) { W.teleport(gq.x + gq.nx * 9, gq.z + gq.nz * 9); look(gq.x, gq.z, 4, 0.08); }", 60)
    + scene("m7-street", "(window.__mo || []).forEach(o => W.scene.remove(o)); window.__mo = []; W.avatar.visible = true; W.cam.dist = W.cam.cur = 14; W.cam.pitch = 0.32; W.cam.yaw += 0.6;", 40)
)

# The long game: the Character, Reputation and Achievements apps, a Legendary drop with its beam, a rare monster.
LONG_SETUP = ("s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11; s.money = 900; s.xp = G.xpAt(14) + 40; const R = G.rpg;"
              "['pinch', 'pinch', 'haggle', 'side', 'side', 'side', 'study', 'feet', 'feet', 'hands', 'smooth', 'smooth', 'dress'].forEach(id => R.learn(id));"
              "for (let q of [3, 2, 4, 0, 1, 2, 0, 3]) R.add(R.make(q, 14), 'test'); s.counters.bonks = 140; s.counters.helped = 30; s.counters.flirts = 20; s.counters.spent = 1500;"
              "s.rpg.rested = 260; R.questDone(G.D.MISSIONS.find(x => x.ch === 4)); G.stepSim(130);"
              "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 11) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.2;")
LONG = (
    scene("l1-character", LONG_SETUP + " G.ui.phone('hero');", 40, 2500)
    + scene("l2-talents", "G.ui.phone('hero'); const b = document.querySelector('[data-pbody]'); const t = b.querySelector('.cft-branch'); if (t) b.scrollTop = t.offsetTop - 20;", 3, 1500)
    + scene("l3-reputation", "G.ui.phone('rep');", 3, 1500)
    + scene("l4-achievements", "G.ui.phone('ach');", 3, 1500)
    + scene("l5-legendary", "G.ui.closeAll(); W.cam.dist = W.cam.cur = 7; G.rpg.add(G.rpg.make(5, 15), 'test');", 8, 700)
    + scene("l6-rare", "G.ui.closeAll(); window.CFT_TEST.calm = false; const m = G.rpg.spawnRare(G.D.RPG.RARES[1]); window.CFT_TEST.calm = true; if (m) look(m.x, m.z, 6, 0.15);", 6, 900)
    + scene("l7-levelup", "G.ui.closeAll(); for (const m of G.fun.monsters) m.t = 9999; G.addXp(G.xpAt(G.level() + 1) - s.xp + 5, 'quest'); W.cam.dist = W.cam.cur = 8; W.cam.pitch = 0.25;", 6, 600)
)

# Combat: the 15 monster types in a row, a metro guardian, a fight with the health and foe bars, loot gear on you.
# the bigger figment models load only when they can turn up (cft-fun canSpawn): ask for all of them, wait
ALL_FIGMENTS = [{"eval": "Object.keys(CFT_DATA.MONSTERS).forEach(k => window.__cft.W.needMonster(k))"},
                {"waitFor": "Object.keys(CFT_DATA.MONSTERS).every(k => window.__cft.W.monsterReady(k))", "timeout": 60000}]
MONSTERS = (
    ALL_FIGMENTS
    + scene("c1-lineup", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11; const home = G.homeSpot(); const q = W.randomWalkSpot(home.x, home.z, 150, 260, (x, z, sg) => sg.car && sg.w >= 11) || W.nearestWalk(home.x, home.z, 200); W.teleport(q.x, q.z, q.yaw);"
          "G.stepSim(200); W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 3; const f = { x: -Math.sin(W.cam.yaw), z: -Math.cos(W.cam.yaw) };"
          "window.__line = (ks, per, gap, d0) => { G.rt.slowmo = 0; G.stepSim(2); for (const m of F.monsters.slice()) F.removeMonster(m); const f = { x: -Math.sin(W.cam.yaw), z: -Math.cos(W.cam.yaw) }; ks.forEach((k, i) => { const row = Math.floor(i / per), col = (i % per - (per - 1) / 2) * gap, dd = d0 + row * 3.6; const m = F.spawnMonster(k, p.x + f.x * dd - f.z * col, p.z + f.z * dd + f.x * col, { event: 600, aggro: 0, lvl: 1 }); if (m) { m.obj.rotation.y = W.cam.yaw + Math.PI + 0.35; m.wanderA = 0; m.mcd = 99; } }); G.stepSim(3); W.avatar.visible = false; G.rt.slowmo = 60; G.rt.slowK = 0.002; };"
          "window.__line(Object.keys(G.D.MONSTERS), 9, 2.2, 9);"
          "W.avatar.visible = false;", 0, 900)
    + scene("c1b-new-a", "W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 2; window.__line(['pothole', 'jelly', 'meter', 'hermit'], 4, 3.2, 6.5);", 0, 900)
    + scene("c1c-new-b", "window.__line(['squeeze', 'stairs', 'stoplight', 'plow'], 4, 3.9, 8);", 0, 900)
    + scene("c1d-classics", "window.__line(['cone', 'bin', 'cart', 'tomato', 'wifi', 'rat', 'spider', 'goose'], 8, 2.1, 7.5);", 0, 900)
    + scene("c2-guardian", "G.rt.slowmo = 0; for (const m of G.fun.monsters.slice()) { m.t = 1e9; m.event = 1; } G.stepSim(3); const mt = W.places.filter(x => x.kind === 'metro' && !x.virtual && !G.fun.metroOpen(x)).sort((a, b) => Math.hypot(a.pin.x - p.x, a.pin.z - p.z) - Math.hypot(b.pin.x - p.x, b.pin.z - p.z))[0];"
            "if (mt) { const w = W.nearestWalk(mt.pin.x + 14, mt.pin.z + 6, 30) || { x: mt.pin.x + 14, z: mt.pin.z }; W.teleport(w.x, w.z); window.CFT_TEST.calm = false; for (let i = 0; i < 20 && !G.fun.guards.has(mt.id); i++) G.stepSim(15); window.CFT_TEST.calm = true; const g = G.fun.guards.get(mt.id); if (g) { g.aggro = 0; look(g.x, g.z, 9, 0.18); } }", 3, 1500)
    + scene("c3-fight", "for (const m of G.fun.monsters.slice()) { m.t = 1e9; m.event = 1; } G.stepSim(3); W.avatar.visible = true; const f = { x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) };"
            "for (let i = 0; i < 3; i++) G.fun.spawnMonster('gargoyle', p.x + f.x * (3 + i) + f.z * (i - 1) * 1.5, p.z + f.z * (3 + i) - f.x * (i - 1) * 1.5, { event: 300, champ: true }); G.fun.hurt(45);"
            "const m0 = G.fun.monsters[G.fun.monsters.length - 1]; W.player.face = W.player.heading = Math.atan2(-(m0.x - p.x), -(m0.z - p.z)); W.controls.enabled = true; G.attack(); look(m0.x, m0.z, 6, 0.25);", 4, 900)
    + scene("c4-gear", "for (const m of G.fun.monsters.slice()) { m.t = 1e9; m.event = 1; } G.stepSim(3); const R = G.rpg; for (const [sl, b] of [['head', 'beanie'], ['body', 'puffer'], ['feet', 'boots'], ['weapon', 'w_guitar']]) { const it = R.add(R.makeGear(4, 12, sl, { base: b }), 'test'); R.equip(it.id); }"
            "W.showOff = true; W.cam.pitch = 0.1;", 40, 2000)
    + scene("c5-character", "W.showOff = false; G.ui.phone('hero');", 3, 1500)
)

# The main character update (2026-11-17): the new graphics, a wind-up + parry, the hype on screen, an outpost, a wreck,
# mission letters, the night with lamp halos.
HERO = (
    scene("h1-street", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.money = 400; s.clock = 10.2;"
          "const q = W.randomWalkSpot(0, 0, 40, 220, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 13;", 400)
    + scene("h2-dodge", "const f = { x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) };"
            "const m = F.spawnMonster('brute', p.x + f.x * 2.6, p.z + f.z * 2.6, { event: 300, lvl: 1 }); F.windUp(m); m.wind = 0.2; m.windT = 0.9; window.__m = m;"
            "W.cam.yaw = W.player.face + 1.9; W.cam.pitch = 0.22; W.cam.dist = W.cam.cur = 6;", 4, 600)
    + scene("h3-hype", "for (const m of F.monsters.slice()) { m.t = 1e9; m.event = 1; } G.stepSim(3); s.settings.hype = 'max'; G.hero.test.swag(120);"
            "G.hero.word('UNSTOPPABLE!', 'violet', '5 in a row'); G.hero.ticker('You look like a movie star today, {name}!', 'Maya', '😘'); G.hero.ticker('Hero of the neighbourhood, right there!', 'Omar', '🌟');"
            "W.cam.pitch = 0.18; W.cam.dist = W.cam.cur = 7;", 3, 900)
    + scene("h4-outpost", "const op = near(W.places.filter(q => G.D.OUTPOSTS[q.kind]), q => q.pin); if (op) { const w = W.nearestWalk(op.pin.x + 16, op.pin.z + 10, 40) || op.pin; W.teleport(w.x, w.z);"
            "window.CFT_TEST.calm = false; for (let i = 0; i < 6 && !G.hero.test.packs.has(op.id); i++) G.stepSim(35); window.CFT_TEST.calm = true; for (const m of F.monsters) m.aggro = 0; look(op.pin.x, op.pin.z, 10, 0.2); }", 30)
    + scene("h5-wreck", "for (const m of F.monsters.slice()) { m.t = 1e9; m.event = 1; } G.stepSim(3); let pc = null; for (let r = 2; r < 160 && !pc; r += 3) for (let a = 0; a < 6.28 && !pc; a += 0.4) pc = W.borrowable(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 1.5);"
            "if (pc) { W.teleport(pc.x + 6 * pc.uz + 3 * pc.ux, pc.z - 6 * pc.ux + 3 * pc.uz); for (let i = 0; i < 6; i++) F.smashProp(pc.prop, 99, { x: 0, z: 1 }, false); look(pc.x, pc.z, 7, 0.2); }", 12, 500)
    + scene("h6-blips", "G.rt.actorTimer = 0; G.stepSim(10); const sp = near([...(G.rt.spots || new Map()).values()].filter(x => x.open && x.open.length), q => q); if (sp) { look(sp.x, sp.z, 9, 0.12); W.cam.yaw += 0.25; }", 20)
    + scene("h7-night", "s.clock = 22.4; const q = W.randomWalkSpot(p.x, p.z, 30, 200, (x, z, sg) => sg.car && sg.w >= 9) || p; W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.22; W.cam.dist = W.cam.cur = 11;", 200)
    + scene("h8-phone", "G.ui.phone('street');", 5, 1500)
)

# Ground photo textures (2026-11-17): waits for the texture array, then roads/pavements, a lawn, a plaza, woods/sand, overview, dusk.
AREA_SHOT = "const a = W.findArea(%s, %d); if (a) { W.teleport(a.x, a.z); } W.cam.pitch = %s; W.cam.dist = W.cam.cur = %d;"
GROUND = (
    [{"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}]
    + scene("g1-pavement", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11; s.settings.colour = false; if (G.color) G.color.apply('snap');"
            "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw + 0.9); W.cam.pitch = 0.42; W.cam.dist = W.cam.cur = 6;", 200)
    + scene("g1b-pavement-close", "const sd = W.nearestWalk(p.x, p.z, 40); if (sd) W.teleport(sd.x, sd.z, sd.yaw); W.cam.pitch = 0.75; W.cam.dist = W.cam.cur = 4.5;", 40)
    + scene("g1c-kerb-low", "const w = W.nearestWalk(p.x, p.z, 60, true); if (w) { const ux = -Math.sin(w.yaw), uz = -Math.cos(w.yaw), nx = -uz, nz = ux, o = w.w / 2 - 1.6, f = Math.atan2(-nx, -nz);"
            " W.teleport(w.x + nx * o, w.z + nz * o, f); } W.cam.pitch = 0.06; W.cam.dist = W.cam.cur = 3.2;", 30)   # the raised kerb (2026-11-24): stone face + brick top
    + scene("g2-road-above", "W.cam.pitch = 1.05; W.cam.dist = W.cam.cur = 16;", 20)
    + scene("g3-lawn", AREA_SHOT % ("['park', 'grass', 'pitch', 'cemetery']", 1500, "0.34", 8), 60)
    + scene("g4-plaza", AREA_SHOT % ("['plaza']", 150, "0.4", 8), 60)
    + scene("g5-wood-sand", AREA_SHOT % ("['wood', 'sand', 'playground']", 100, "0.4", 8), 60)
    + scene("g6-overview", "const q = W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.75; W.cam.dist = W.cam.cur = 38;", 60)
    + scene("g7-dusk", "s.clock = 19.2; W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 9;", 60)
    + scene("g8-street-name", "s.clock = 12; const pp = W.player.pos, q = W.nameSpots.slice().sort((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) - Math.hypot(b.x - pp.x, b.z - pp.z))[0];"
            " if (q) W.teleport(q.x + q.uz * 4, q.z - q.ux * 4, Math.atan2(-q.uz, q.ux)); W.cam.pitch = 0.95; W.cam.dist = W.cam.cur = 18; console.log('[label] ' + (q ? q.n : 'none') + ' of ' + W.nameSpots.length);", 80)
    + scene("g9-house-numbers", "s.clock = 12; const pp = W.player.pos, q = W.hnPlates.slice().sort((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) - Math.hypot(b.x - pp.x, b.z - pp.z))[0];"
            " if (q) W.teleport(q.x + q.nx * 4.5, q.z + q.nz * 4.5, Math.atan2(q.nx, q.nz)); W.cam.pitch = 0.02; W.cam.dist = W.cam.cur = 2.6; console.log('[label] ' + (q ? q.t : 'none') + ' of ' + W.hnPlates.length);", 40)   # house-number plates (2026-11-24)
    # 2026-12-27: paths over grass, the bottom of the houses, what passers-by do (cft-crowd.js)
    + scene("g10-paths", "const L = W.nearestWalk ? W.areasNear(p.x, p.z, 400).filter(a => a.k === 'park' || a.k === 'grass') : []; let b = null; for (const a of L) for (let k = 0; k < 12 && !b; k++) { const g = W.agentOn(a.x + k * 3, a.z, false); if (g && !g.sg.car && !g.sg.br) { const q = W.agentPoint(g); if (!W.paveAt(q.x, q.z) && !W.heightAt(q.x, q.z)) b = q; } }"
            " if (b) W.teleport(b.x, b.z, Math.atan2(-b.ux, -b.uz) + 0.5); W.cam.pitch = 0.45; W.cam.dist = W.cam.cur = 9;", 60)
    + scene("g11-front-door", "const L = W.stoops(), q = near(L.filter(d => d.rise > 0.4), d => d) || near(L, d => d); console.log('[label] front doors ' + L.length + ', along the wall ' + L.filter(d => d.side).length); if (q) { W.teleport(q.x + q.nx * 4 + q.ux * 2, q.z + q.nz * 4 + q.uz * 2); look(q.x, q.z, 3, 0.06); }", 40)
    + scene("g12-front-doors", "const q = near(W.stoops().filter(d => !d.side), d => d) || W.stoops()[0]; if (q) { W.teleport(q.x + q.nx * 9 + q.ux * 5, q.z + q.nz * 9 + q.uz * 5); look(q.x, q.z, 4, 0.12); }", 40)
    + [x for sc, back in (("busker", 5), ("gossip", 4), ("chalk", 4), ("taichi", 6), ("football", 6), ("picnic", 5)) for x in
       scene("g13-" + sc, "s.clock = 12; const pk = W.findArea(['park', 'grass'], 3000); if (pk && '%s' in {taichi: 1, football: 1, picnic: 1}) { W.teleport(pk.x, pk.z); G.stepSim(40); } const sc = W.crowd.show('%s'); console.log('[label] %s ' + (sc ? sc.ps.length : 'no room')); if (sc) { W.teleport(sc.x - Math.sin(sc.yaw) * 5 + 1.5, sc.z - Math.cos(sc.yaw) * 5 + 1.5); look(sc.x, sc.z, %d, 0.12); }" % (sc, sc, sc, back), 60, 5000)]
    + scene("g14-street", "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 8) || p; W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 7; G.stepSim(600); console.log('[label] crowd ' + JSON.stringify(W.crowd.stats()) + ' people ' + W.peds().length);", 200, 4000)
)

# The living world (--livingshots, 2026-12-28): ivy, cloud shadows, what the wind carries, butterflies, fireflies, starlings, the sky show
_calm = "s.m['c1-couch'] = { s: 'done', done: 1 }; s.settings.colour = false; if (G.color) G.color.apply('snap'); s.settings.wet = 'dry'; W.wetMode = 'dry'; if (!window.__hud) { window.__hud = document.createElement('style'); __hud.textContent = 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important; }'; document.head.appendChild(__hud); } "
_lawn = "const a = W.findArea(['park', 'grass'], 3000); if (a) { W.teleport(a.x, a.z, 0.6); G.stepSim(200); } "
LIVINGSHOTS = (
    [{"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}]
    + scene("l1-ivy", _calm + "s.clock = 11; const q = W.ivySpot && W.ivySpot(p.x, p.z); console.log('[label] ivy ' + JSON.stringify(q)); if (q) { W.teleport(q.x + q.nx * 9, q.z + q.nz * 9); look(q.x, q.z, 3, -0.12); }", 60)
    + scene("l2-ivy-close", "const q = W.ivySpot(p.x, p.z); if (q) { W.teleport(q.x + q.nx * 2.2, q.z + q.nz * 2.2); look(q.x, q.z, 1.6, 0); }", 40)
    + scene("l3-cloud-shadows", "s.clock = 13; W.camera.fov = 62; const q = W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.6; W.cam.dist = W.cam.cur = 70;", 60)
    + scene("l4-lawn", _lawn + "s.clock = 12; W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 3.5; G.stepSim(200); console.log('[label] ' + JSON.stringify(W.drift.state));", 60)
    + scene("l5-butterflies", "const b = W.drift.spots.filter(q => q.live).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (b) { W.teleport(b.x + 2.5, b.z + 2.5); look(b.x, b.z, 1.5, 0.15); W.camera.fov = 25; }", 30)
    + scene("l6-fireflies", "s.clock = 23; W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 5; W.skyShow = { aurora: 0 };", 200)
    + scene("l7-aurora", "s.clock = 23.5; W.skyShow = { aurora: 1 }; W.cam.yaw = 0; W.cam.pitch = -0.45; G.stepSim(400);", 60)
    + scene("l8-meteor", "W.meteor(0, 0.7); W.cam.yaw = 0; W.cam.pitch = -0.5;", 20, 40)
    + scene("l9-starlings", "s.clock = 18; W.skyShow = null; const c = W.drift.flock; W.cam.yaw = Math.atan2(-(c.x - p.x), -(c.z - p.z)); W.cam.pitch = -0.4;", 200)
    + scene("l10-rainbow", "s.clock = 7.6; W.skyShow = { bow: 1 }; const u = W.skySun(); W.cam.yaw = Math.atan2(u.x, u.z); W.cam.pitch = -0.2; W.cam.dist = W.cam.cur = 6;", 400)
)

# Every pose of cft-crowd.js, eight people a picture (--crowdposes, 2026-12-27)
def pose_line(k):
    return ("s.clock = 12; if (!window.__ps) { const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 10) || p; W.teleport(q.x, q.z, q.yaw); window.__ps = 1; } (window.__line || []).forEach(o => W.scene.remove(o.g)); clearInterval(window.__lineT);"
            "const names = Object.keys(W.crowd.poses).slice(%d, %d), ids = Object.keys(W.crowdModels()), fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), rx = -fz, rz = fx;"
            "window.__line = names.map((n, i) => { const g = W.person({ model: i %% 4 === 3 ? undefined : ids[(i * 5 + %d) %% ids.length], h: 1 }), c = i - (names.length - 1) / 2, x = p.x + fx * 6 + rx * c * 1.25, z = p.z + fz * 6 + rz * c * 1.25; g.position.set(x, W.standAt(x, z), z); g.rotation.y = W.player.face + Math.PI + (i %% 2 ? 0.7 : 0); W.scene.add(g); return { g, n }; });"
            "window.__lineT = setInterval(() => window.__line.forEach(o => W.animate(o.g, 0, 0.03, o.n)), 30); W.player.pos.x -= 0; W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 2.5; console.log('[label] ' + names.join(' '));" % (k * 8, k * 8 + 8, k))
CROWDPOSES = [{"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}] + [x for k in range(10) for x in scene("p%d" % k, pose_line(k), 5, 3500)]

# The cast as real people (2026-11-24): Actor Troop's characters in a line-up (every pose), close-ups, you as one of
# them, and a mission giver played by one. Models come from R2 (internet), so each shot waits for them.
CAST_LINE = ("const ids = Object.keys(W.castModels()), poses = [null, 'walk', 'run', 'wave', 'talk', 'cheer', 'sit', 'phone', 'dance', 'pedal', 'air'];"
             "s.clock = 12; const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw);"
             "const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), rx = -fz, rz = fx;"
             "(window.__line || []).forEach(o => W.scene.remove(o.g)); window.__line = ids.map((id, i) => { const g = W.person({ model: id, h: 1 });"
             " const k = i - (ids.length - 1) / 2, x = p.x + fx * 7 + rx * k * 1.15, z = p.z + fz * 7 + rz * k * 1.15; g.position.set(x, W.standAt(x, z), z); g.rotation.y = W.player.face + Math.PI; W.scene.add(g);"
             " return { g, pose: poses[i % poses.length], id }; });"
             "clearInterval(window.__lineT); window.__lineT = setInterval(() => window.__line.forEach(o => { o.g.userData.talk = 0.8; W.animate(o.g, o.pose === 'walk' ? 4 : o.pose === 'run' ? 10 : 0, 0.03, o.pose === 'walk' || o.pose === 'run' ? null : o.pose); W.mouth(o.g, o.pose === 'talk' ? 0.6 : 0); }), 30);"
             "W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 3.5;")
CAST = (
    [{"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}]
    + [{"eval": "(() => { " + PRE + CAST_LINE + POST % 30}]
    + [{"waitFor": "window.__cft.W.modelPeople.size >= Object.keys(window.__cft.W.castModels()).length", "timeout": 180000}, {"wait": 1200}, {"shot": "k1-lineup"}]
    + scene("k2-closeup", "const L = window.__line, a = L[2].g.position, b = L[4].g.position; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; W.teleport(mx - Math.sin(W.player.face + Math.PI) * -3.2, mz - Math.cos(W.player.face + Math.PI) * -3.2, W.player.face); look(mx, mz, 2.2, 0.05);", 10, 1500)
    + scene("k3-you-ava", "clearInterval(window.__lineT); (window.__line || []).forEach(o => W.scene.remove(o.g)); window.__line = []; s.look = Object.assign({}, s.look || {}, { model: 'ava' }); W.setLook(G.playerLook()); G.refreshCast();"
            "W.cam.pitch = 0.18; W.cam.dist = W.cam.cur = 3.2; W.cam.yaw = W.player.face + Math.PI;", 20, 1000)
    + [{"waitFor": "window.__cft.W.avatar.children.some(c => window.__cft.W.hasModel(c))", "timeout": 120000}, {"wait": 800}, {"shot": "k3-you-ava"}]
    + scene("k4-giver", "const a = [...G.rt.actors.values()].find(x => x.who === 'max') || [...G.rt.actors.values()][0]; if (a) { const yaw = a.obj.userData.standYaw || 0; W.teleport(a.x - Math.sin(yaw) * 3, a.z - Math.cos(yaw) * 3, yaw + Math.PI); look(a.x, a.z, 3.4, 0.08); }"
            "console.log('[label] giver ' + (a ? a.who + ' model ' + (a.obj.userData.modelId || 'none') : 'none'));", 30, 6000)
    + [{"eval": "(() => { window.__cft.ui.lookEditor(); return 'ok'; })()"}, {"wait": 1500}, {"shot": "k5-look-editor"}]
)

# Townspeople (2026-11-27): the realistic passers-by (D.CROWD_MODELS) in two line-ups, then real passers-by on a street.
def crowd_line(a, b):
    return ("const ids = Object.keys(W.crowdModels()).slice(%d, %d);" % (a, b)
            + "s.clock = 12; const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw);"
            "const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), rx = -fz, rz = fx;"
            "(window.__line || []).forEach(o => W.scene.remove(o.g)); window.__line = ids.map((id, i) => { const g = W.person({ model: id, h: 1 });"
            " const k = i - (ids.length - 1) / 2, x = p.x + fx * 9 + rx * k * 0.85, z = p.z + fz * 9 + rz * k * 0.85; g.position.set(x, W.standAt(x, z), z); g.rotation.y = W.player.face + Math.PI; W.scene.add(g);"
            " W.animate(g, 0, 0.03, i % 3 === 1 ? 'wave' : null); return { g, id }; });"
            "W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 3.5; W.avatar.visible = false;")
LINE_AT = ("s.clock = 12; const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw);"
           "const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), rx = -fz, rz = fx; (window.__line || []).forEach(o => W.scene.remove(o.g));")
LINE_DRAW = ("window.__line = looks.map((l, i) => { const g = W.person(l); const k = i - (looks.length - 1) / 2, x = p.x + fx * 7 + rx * k * 0.9, z = p.z + fz * 7 + rz * k * 0.9;"
             " g.position.set(x, W.standAt(x, z), z); g.rotation.y = W.player.face + Math.PI; W.scene.add(g); W.animate(g, 0, 0.03, null); return { g }; });"
             "W.cam.pitch = 0.08; W.cam.dist = W.cam.cur = 3.2; W.avatar.visible = false;")
CROWD = (
    [{"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}]
    + [{"eval": "(() => { " + PRE + crowd_line(0, 15) + POST % 30}]
    + [{"waitFor": "window.__line.every(o => window.__cft.W.hasModel(o.g))", "timeout": 180000}, {"wait": 1200}, {"shot": "c1-lineup-a"}]
    + [{"eval": "(() => { " + PRE + crowd_line(15, 40) + POST % 30}]
    + [{"waitFor": "window.__line.every(o => window.__cft.W.hasModel(o.g))", "timeout": 180000}, {"wait": 1200}, {"shot": "c2-lineup-b"}]
    + scene("c3-street", "(window.__line || []).forEach(o => W.scene.remove(o.g)); window.__line = []; W.avatar.visible = true;"
            "console.log('[label] passers-by ' + W.life.peds.length + ', as townspeople ' + W.life.peds.filter(q => q.look.model).length);"
            "const t = near(W.life.peds.filter(q => q.type === 'walk' && q.look.model), q => q.obj.position); if (t) { const o = t.obj.position; W.teleport(o.x + 4, o.z + 3); look(o.x, o.z, 6, 0.14); }", 60, 4000)
    + scene("c4-street-wide", "W.cam.dist = W.cam.cur = 14; W.cam.pitch = 0.3;", 20, 1500)
    # 2026-11-27: everybody realistic. Silly passers-by (their extra on the model's head), then you (own look), a
    # shopkeeper, street folk, a kid and a crew boss, all matched to the closest townsperson (W.realPerson).
    + [{"eval": "(() => { " + PRE + LINE_AT + "const looks = W.SILLY.map((k, i) => { const l = W.randomLook(4000 + i * 13); l.silly = k; W.crowdFor(l, 'walk'); return l; });"
                + LINE_DRAW + POST % 30}]
    + [{"waitFor": "window.__line.every(o => window.__cft.W.hasModel(o.g))", "timeout": 180000}, {"wait": 1200}, {"shot": "c5-silly-realistic"}]
    + [{"eval": "(() => { " + PRE + LINE_AT + "const R = (l, t) => { const c = Object.assign({}, l); W.crowdFor(c, t, { match: true }); return c; };"
                "const looks = [R(G.save.look, 'player'), R(Object.assign(W.randomLook(77), { apron: 0xf4f1ea, hat: 0xffffff, mood: 'angry' })),"
                " R(Object.assign(W.randomLook(913), { hair: 0xd9d4cc, beard: true }), 'elder'), R(Object.assign(W.randomLook(5), { h: 0.6 }), 'kid'),"
                " R(Object.assign(W.randomLook(99), { shirt: 0x1f1f22, hair: 0x1d1d1d })), R(Object.assign(W.randomLook(12), { long: true, dress: true, shirt: 0xe8453c }))];"
                "console.log('[label] matched ' + looks.map(l => l.model).join(' '));"
                + LINE_DRAW + POST % 30}]
    + [{"waitFor": "window.__line.every(o => window.__cft.W.hasModel(o.g))", "timeout": 180000}, {"wait": 1200}, {"shot": "c6-everyone-realistic"}]
)

# Boroughs (2026-11-17): a street in the home borough, a street in the next one (its banner showing), from above, the map.
BORO_WAIT = [{"waitFor": "window.__cft.W.districts().length > 0", "timeout": 60000}, {"wait": 1500}]
BORO_O = "const ds = W.districts(), home = W.districtAt(0, 0), o = ds.filter(d => d.c !== 'city' && d.n !== home.n).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[%d];"
# first a jump to the borough's centre (its streets load while the scene waits), then onto a street there
BORO_GO = ("const ds = W.districts(), home = W.districtAt(0, 0), o = ds.filter(d => d.c !== 'city' && d.n !== home.n).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[%d];"
           "const q = W.randomWalkSpot(o.x, o.z, 0, 300, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(o.x, o.z, 400) || o; W.teleport(q.x, q.z, q.yaw);")
def boro_jump(i):
    return [{"eval": "(() => { const G = window.__cft, W = G.W; " + BORO_O % i + " W.teleport(o.x, o.z); return o.n; })()"}, {"wait": 9000}]
BOROSHOTS = BORO_WAIT + (
    scene("b1-home", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11; const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.22; W.cam.dist = W.cam.cur = 10;", 400)
    + boro_jump(0) + scene("b2-next", BORO_GO % 0 + " W.cam.pitch = 0.22; W.cam.dist = W.cam.cur = 10;", 500, 3500)
    + scene("b3-next-above", "W.cam.pitch = 0.75; W.cam.dist = W.cam.cur = 45;", 30)
    + boro_jump(1) + scene("b4-third", BORO_GO % 1 + " W.cam.pitch = 0.22; W.cam.dist = W.cam.cur = 10;", 500, 3500)
    + scene("b5-map", "G.ui.phone('map');", 5, 2000)
)

# The chaos update (2026-11-18): decor, the Dex line-up, toys, the sky, a jetpack, a ranged fight, the HUD, the phone, night
CHAOS_PRE = "const C = G.chaos; s.m['c1-couch'] = { s: 'done', done: 1 }; s.money = 5000; s.clock = 11.5; window.CFT_TEST.calm = true;"
CHAOS = (
    scene("c1-street", CHAOS_PRE + "const q = W.randomWalkSpot(0, 0, 40, 260, (x, z, sg) => sg.t === 'residential' && sg.w >= 7) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 13;", 300)
    + scene("c2-park", CHAOS_PRE + "const a = W.findArea(['park', 'grass', 'playground', 'plaza'], 1500) || { x: 0, z: 0 }; W.teleport(a.x, a.z); W.cam.pitch = 0.5; W.cam.dist = W.cam.cur = 24;", 300)
    + scene("c3-dex", CHAOS_PRE + "const q = W.randomWalkSpot(0, 0, 40, 260, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), sx = -fz, sz = fx;"
          "CFT_DATA.CHAOS.BRAINROT.forEach((b, i) => { const r = C.spawnRot(b.id, p.x + fx * 9 + sx * (i - 5.5) * 2.4, p.z + fz * 9 + sz * (i - 5.5) * 2.4); r.wait = 99; r.life = 999; r.tx = r.x; r.tz = r.z; r.obj.rotation.y = q.yaw + Math.PI; });"
          "CFT_DATA.CHAOS.CRITTERS.forEach((b, i) => { const c = C.spawnCritter(b.id, p.x + fx * 5 + sx * (i - 3.5) * 1.8, p.z + fz * 5 + sz * (i - 3.5) * 1.8); c.d = Object.assign({}, c.d, { speed: 0, flee: 0, follow: false }); c.obj.rotation.y = q.yaw + Math.PI; });"
          "W.cam.pitch = 0.18; W.cam.dist = W.cam.cur = 6;", 20)
    + scene("c4-toys", CHAOS_PRE + "for (const r of C.rot.slice()) { r.life = 0; } for (const c of C.critters.slice()) c.x += 500; const q = W.randomWalkSpot(0, 0, 60, 300, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), sx = -fz, sz = fx;"
          "C.spawnPinata(p.x + fx * 8 - sx * 4, p.z + fz * 8 - sz * 4, q.yaw + 1.2); C.spawnBall(p.x + fx * 5 + sx * 2, p.z + fz * 5 + sz * 2); C.spawnHole(p.x + fx * 6, p.z + fz * 6); C.spawnCushion(p.x + fx * 3 - sx * 1.5, p.z + fz * 3 - sz * 1.5); C.spawnTube(p.x + fx * 9 + sx * 5, p.z + fz * 9 + sz * 5); C.spawnTube(p.x + fx * 12 - sx * 6, p.z + fz * 12 - sz * 6);"
          "W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 7;", 30)
    + scene("c5-sky", CHAOS_PRE + "const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), sx = -fz, sz = fx, g = W.groundAt(p.x, p.z); C.spawnSky('blimp', p.x + fx * 70 - sx * 25, g + 34, p.z + fz * 70 - sz * 25); C.spawnSky('balloon', p.x + fx * 45 + sx * 22, g + 26, p.z + fz * 45 + sz * 22); C.spawnSky('whale', p.x + fx * 110 + sx * 10, g + 48, p.z + fz * 110 + sz * 10); C.spawnSky('balloon', p.x + fx * 60 + sx * 45, g + 38, p.z + fz * 60 + sz * 45);"
          "W.cam.pitch = -0.12; W.cam.dist = W.cam.cur = 6;", 10)
    + scene("c6-jetpack", CHAOS_PRE + "s.owned.jetpack = true; G.wearShop('jetpack'); W.input.jump = true; W.input.hold = true; G.stepSim(40); W.input.hold = false; W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 7;", 4)
    + scene("c7-fight", CHAOS_PRE + "W.input.hold = false; for (let i = 0; i < 120 && !W.player.grounded; i++) G.stepSim(1); s.owned.w_tshirt = true; s.equip.weapon = 'w_tshirt'; G.rpg.unequip('weapon'); const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), sx = -fz, sz = fx;"
          "const a = G.fun.spawnMonster('tomato', p.x + fx * 9 - sx * 3, p.z + fz * 9 - sz * 3, { event: 300 }), b = G.fun.spawnMonster('gull', p.x + fx * 6 + sx * 3, p.z + fz * 6 + sz * 3, { event: 300 }), c = G.fun.spawnMonster('spitter', p.x + fx * 12 + sx * 1, p.z + fz * 12 + sz * 1, { event: 300 }), d = G.fun.spawnMonster('wifi', p.x + fx * 10 + sx * 6, p.z + fz * 10 + sz * 6, { event: 300 });"
          "for (const m of [a, b, c, d]) m.stun = 2; G.stepSim(12); for (let i = 0; i < 9; i++) C.add('smash'); G.attack(); G.stepSim(4); c.rcd = 0; W.cam.pitch = 0.22; W.cam.dist = W.cam.cur = 9;", 8)
    + scene("c8-phone", CHAOS_PRE + "s.chaos.dex.sharkini = 1; s.chaos.dex.capy = 1; s.chaos.dex.frog = 2; s.chaos.dex.toiletto = 1; G.ui.phone('chaos');", 3, 2000)
    + scene("c9-night", CHAOS_PRE + "G.ui.closeAll(); s.clock = 23; const a = W.findArea(['park', 'grass', 'plaza'], 800) || { x: 0, z: 0 }; W.teleport(a.x, a.z); G.fun.spawnMonster('wifi', a.x + 5, a.z - 6, { event: 300 }); C.spawnRot('lampo', a.x - 3, a.z - 7); W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 14;", 60)
)

# The campaign update (2026-11-18): the new HUD, the opening, a MEGA figment, fire, a secret in a gap, a roof, the phone app
CAMP_PRE = "const K = G.camp; s.m['c1-couch'] = { s: 'done', done: 1 }; s.money = 1234; s.clock = 11.5; window.CFT_TEST.calm = true; window.CFT_TEST.campaign = true; "            "const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face), sx = -fz, sz = fx;"
CAMPSHOTS = (
    scene("k1-hud", CAMP_PRE + "for (const m of CFT_DATA.MISSIONS.slice(0, 3)) s.m[m.id] = { s: 'done', done: 1 }; G.stepSim(70); const o = G.openMissions()[0]; if (o) G.accept(o); s.owned.w_balloon = true; s.equip.weapon = 'w_balloon'; G.rpg.unequip('weapon'); s.camp.ammo = 14; s.camp.water = 7; s.camp.volt = 3; s.camp.foam = 40;"
          "const q = W.randomWalkSpot(0, 0, 60, 220, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.22; G.stepSim(200); G.ui.hud.frame(1);", 2)
    + scene("k2-opening", CAMP_PRE + "window.CFT_TEST.calm = false; s.camp.intro = 'run'; s.camp.left = 247; s.clock = 21.8; document.querySelector('.cft').classList.add('cft-panic'); document.querySelector('.cft-intro').hidden = false; K.test.startStorm(60, true);"
          "for (let i = 0; i < 6; i++) K.spawnFire(p.x + fx * (6 + i * 2) + sx * (i % 2 ? 4 : -4), p.z + fz * (6 + i * 2) + sz * (i % 2 ? 4 : -4), 1.2); W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 12; G.stepSim(150); G.ui.hud.frame(1);", 2)
    + scene("k3-mega", CAMP_PRE + "window.CFT_TEST.calm = true; s.camp.intro = 'done'; K.test.stopStorm(); for (const m of G.fun.monsters.slice()) G.fun.removeMonster(m); for (const f of K.fires.slice()) K.test.douse(f, 1e9); document.querySelector('.cft').classList.remove('cft-panic'); document.querySelector('.cft-intro').hidden = true; s.clock = 15;"
          "const q = W.randomWalkSpot(0, 0, 80, 260, (x, z, sg) => sg.car && sg.w >= 10) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); const ax = -Math.sin(q.yaw), az = -Math.cos(q.yaw); const m = K.spawnMega(p.x + ax * 30, p.z + az * 30, CFT_DATA.CAMPAIGN.MEGA[0]); m.cd = 99; G.stepSim(3); m.state = 'dizzy'; m.expose = 30; p.set(m.x - ax * 42, p.y, m.z - az * 42); look(m.x, m.z, 6, -0.38); G.ui.hud.frame(1);", 6)
    + scene("k4-fire", CAMP_PRE + "for (const m of K.megas.slice()) K.test.removeMega(m); const q = W.randomWalkSpot(0, 0, 40, 200, (x, z, sg) => sg.car && sg.w >= 8) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); const ax = -Math.sin(q.yaw), az = -Math.cos(q.yaw);"
          "for (let i = 0; i < 7; i++) K.spawnFire(p.x + ax * (4 + i * 1.6) + az * (i % 3 - 1) * 1.5, p.z + az * (4 + i * 1.6) - ax * (i % 3 - 1) * 1.5, 1.3); G.stepSim(20); s.camp.foam = 100; K.power('foam', true); W.cam.pitch = 0.25; W.cam.dist = W.cam.cur = 8;", 12)
    + scene("k5-secret", CAMP_PRE + "K.power('foam', false); for (const f of K.fires.slice()) K.test.douse(f, 1e9); for (const sb of W.subsNear(p.x, p.z, 260)) if (!K.test.analysed.has(sb)) { K.test.analysed.add(sb); K.analyse(sb); }"
          "const sp = K.spots.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (sp) { const ax = -sp.uz, az = sp.ux; const d = Math.min(6, (sp.out || 4) * 0.8); W.teleport(sp.x + ax * d, sp.z + az * d); G.stepSim(20); look(sp.x, sp.z, 5, 0.25); }", 20)
    + scene("k6-roof", CAMP_PRE + "let r = null; for (let d = 6; d < 120 && !r; d += 4) for (let a = 0; a < 6.28 && !r; a += 0.5) { const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = W.roofAt(x, z); if (y != null && y > 8) r = { x, z, y }; } if (r) { p.set(r.x, r.y + 0.5, r.z); W.player.vy = 0; } W.cam.pitch = 0.35; W.cam.dist = W.cam.cur = 10;", 30)
    + scene("k7-phone", CAMP_PRE + "G.ui.phone('camp');", 3, 2000)
)
# The graphics overhaul (2026-11-19): the same spots every run (the street nearest home), close and far, day and night.
GFX = (
    scene("g1-street", "s.m['c1-couch'] = { s: 'done', done: 1 }; s.money = 400; s.clock = 10.5;"
          "const q = W.randomWalkSpot(0, 0, 30, 200, (x, z, sg) => sg.car && sg.w >= 11) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.14; W.cam.dist = W.cam.cur = 8; window.__g1 = q;", 400)
    + scene("g2-facade", "s.clock = 15; const pl = near(W.places.filter(q => q.made && W.signs().has(q.id)), q => q.pin); const dx = pl.pin.x - pl.x, dz = pl.pin.z - pl.z, d = Math.hypot(dx, dz) || 1;"
            "W.teleport(pl.pin.x + dx / d * 3, pl.pin.z + dz / d * 3); look(pl.x, pl.z, 6, -0.12); W.avatar.visible = false;", 120)
    + scene("g3-facade-angle", "W.cam.yaw += 0.75; W.cam.pitch = -0.2; W.cam.dist = W.cam.cur = 4;", 20)
    + scene("g4-roofs", "W.avatar.visible = true; s.clock = 11; const q = window.__g1; W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.75; W.cam.dist = W.cam.cur = 34;", 60)
    + scene("g5-cars", "s.clock = 13; const n = near(W.signals(), q => q), e = n.ends.slice().sort((a, b) => b.sg.w - a.sg.w)[0], sg = e.sg, k = e.end === 1 ? 1 : -1;"
            "const ux = (sg.x2 - sg.x1) / sg.L * k, uz = (sg.z2 - sg.z1) / sg.L * k, b = Math.min(14, sg.L * 0.9); W.teleport(n.x + ux * b + uz * 3, n.z + uz * b - ux * 3); look(n.x, n.z, 6, 0.1);", 160)
    + scene("g6-you", "s.clock = 11; const q = window.__g1; W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.1; W.showOff = true;", 200)
    + scene("g7-dusk", "W.showOff = false; s.clock = 19.2; W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 14;", 40)
    + scene("g8-night", "s.clock = 22.5; W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 8; W.cam.yaw += 1.2;", 60)
    + scene("g9-figments", "s.clock = 12; const f = { x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) };"
            "['slime', 'raccoon', 'brute', 'gargoyle', 'sock', 'spitter', 'worm', 'pigeon', 'wisp'].forEach((k, i) => F.spawnMonster(k, p.x + f.x * (7 + (i % 3) * 2.5) + f.z * (i - 4) * 1.9, p.z + f.z * (7 + (i % 3) * 2.5) - f.x * (i - 4) * 1.9, { event: 300 }));"
            "look(p.x + f.x * 8, p.z + f.z * 8, 9, 0.12); window.__models = Object.keys(W.monModels || {}).length; console.log('models loaded', window.__models);", 10)
)


# The look round (2026-12-24): light, sky, the colour you carry, materials. No HUD; `sun(e)` turns the camera to the sun.
LOOK_PRE = ("if (!document.getElementById('nohud')) { const st = document.createElement('style'); st.id = 'nohud'; st.textContent = '.cft-hud, .cft-banners, .cft-toast, .cft-layer { display: none !important }'; document.head.append(st); }"
            "s.m['c1-couch'] = { s: 'done', done: 1 }; W.showOff = false; const at = q => { W.teleport(q.x, q.z, q.yaw); };"
            "window.__lk = window.__lk || W.randomWalkSpot(0, 0, 20, 320, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(0, 0, 200);"
            "const hr = h => { s.clock = h; W.setClock(h); }; const toSun = () => { const d = W.skySun(); W.cam.yaw = Math.atan2(-d.x, -d.z); };")
LOOKSHOTS = (
    scene("l1-first", LOOK_PRE + "hr(8.2); at(window.__lk); W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = 6;", 60)
    + scene("l2-sun-morning", LOOK_PRE + "hr(7.4); at(window.__lk); toSun(); W.cam.pitch = -0.12; W.cam.dist = W.cam.cur = 6;", 20)
    + scene("l3-noon", LOOK_PRE + "hr(12.5); at(window.__lk); W.cam.pitch = 0.16; W.cam.dist = W.cam.cur = 11;", 20)
    + scene("l4-golden", LOOK_PRE + "hr(17.9); at(window.__lk); toSun(); W.cam.pitch = -0.06; W.cam.dist = W.cam.cur = 6;", 20)
    + scene("l5-golden-lit", LOOK_PRE + "hr(17.9); at(window.__lk); toSun(); W.cam.yaw += 2.6; W.cam.pitch = 0.08; W.cam.dist = W.cam.cur = 6;", 20)
    + scene("l6-dusk", LOOK_PRE + "hr(19.3); at(window.__lk); W.cam.pitch = 0.05; W.cam.dist = W.cam.cur = 8;", 20)
    + scene("l7-night", LOOK_PRE + "hr(22.5); at(window.__lk); W.cam.pitch = 0.06; W.cam.dist = W.cam.cur = 6;", 40)
    + scene("l8-high", LOOK_PRE + "hr(10); at(window.__lk); W.cam.pitch = 0.62; W.cam.dist = W.cam.cur = 46;", 20)
    + scene("l9-facade", LOOK_PRE + "hr(15); const b = near(W.buildingsNear(p.x, p.z, 160).filter(b => b.h >= 6 && b.area > 60), b => ({ x: b.p[0], z: b.p[1] })); at(W.nearestWalk(b.p[0], b.p[1], 60)); look(b.p[0], b.p[1], 3, -0.1); W.avatar.visible = false;", 20)
    + scene("l10-close", LOOK_PRE + "W.avatar.visible = true; hr(17.6); at(window.__lk); toSun(); W.cam.yaw += 0.7; W.cam.pitch = 0.05; W.cam.dist = W.cam.cur = 3;", 20)
    + scene("l11-full", LOOK_PRE + "W.setBlockColor(0, 0, [1, 1, 1, 1]); W.skySat = 1; hr(9.5); at(window.__lk); W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 9;", 2)
)

# --fxshots: every effect of 2026-12-25 on, then off, from the same spot (water by day + night, ground, fire, marks, cape, panel)
FX_PRE = LOOK_PRE + "const on = (...k) => G.setGfx({ preset: 'gorgeous', sw: {} }), off = k => G.setGfx({ sw: { ['fx_' + k]: 'off' } }); W.wetMode = 'dry'; W.setBlockColor(0, 0, [1, 1, 1, 1]); W.skySat = 1; W.avatar.visible = true;" \
    "const pond = () => { if (window.__pond) return window.__pond; const w = W.nearestWater(p.x, p.z, 900); return (window.__pond = w); };" \
    "const toPond = d => { const w = pond(), q = W.nearestWalk(w.x, w.z, 200) || w, a = Math.atan2(-(w.x - q.x), -(w.z - q.z)); W.teleport(q.x, q.z, a); W.cam.yaw = a; W.cam.pitch = 0.1; W.cam.dist = W.cam.cur = d || 7; };"
FXSHOTS = (
    scene("x1-water-day", FX_PRE + "on(); hr(16.5); toPond();", 60)
    + scene("x1-water-day-nomirror", FX_PRE + "off('mirror'); hr(16.5); toPond();", 10)
    + scene("x2-water-night", FX_PRE + "on(); hr(23); toPond();", 30)
    + scene("x2-water-night-off", FX_PRE + "off('sealight'); hr(23); toPond();", 10)
    + scene("x3-ground", FX_PRE + "on(); hr(16.2); const q = window.__sw = window.__sw || W.randomWalkSpot(p.x, p.z, 5, 120, (x, z, sg) => !sg.car) || W.nearestWalk(p.x, p.z, 200); at(q); toSun(); W.cam.yaw += 0.6; W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 1.7;", 20)
    + scene("x3-ground-off", FX_PRE + "off('relief'); hr(16.2); const q = window.__sw = window.__sw || W.randomWalkSpot(p.x, p.z, 5, 120, (x, z, sg) => !sg.car) || W.nearestWalk(p.x, p.z, 200); at(q); toSun(); W.cam.yaw += 0.6; W.cam.pitch = 0.3; W.cam.dist = W.cam.cur = 1.7;", 10)
    + scene("x4-fire-day", FX_PRE + "on(); hr(13); at(window.__lk); const f = -Math.sin(W.cam.yaw), g = -Math.cos(W.cam.yaw); for (const [d, e, k] of [[7, 0, 1.4], [9, 2.4, 1], [10, -2.6, 0.7]]) G.camp.spawnFire(p.x + f * d + g * e, p.z + g * d - f * e, k); W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 5;", 40)
    + scene("x5-fire-night", FX_PRE + "hr(22.5); W.cam.pitch = 0.12;", 40)
    + scene("x5-fire-night-off", FX_PRE + "off('fire'); hr(22.5); W.cam.pitch = 0.12;", 10)
    + scene("x6-marks", FX_PRE + "on(); for (const q of G.camp.fires.slice()) q.t = q.life + 1; hr(12); const e = ['cabinet', 'box', 'bin', 'news'].map(k => W.nearestKind(p.x, p.z, 200, k)).find(Boolean) || W.nearestSmash(p.x, p.z, 120); W.teleport(e.x + 2.2, e.z + 2.2, 0); look(e.x, e.z, 0.6, 0.25); W.cam.dist = W.cam.cur = 3; W.avatar.visible = false; const y = W.groundAt(e.x, e.z); [[0.4, 0.5, 0xff5c8a], [-0.6, 0.2, 0x20c997]].forEach(([a, b, c], i) => W.decal({ x: e.x + a, y: y + (i ? 0 : 0.7), z: e.z + b, nx: i ? 0 : 0.7, ny: i ? 1 : 0, nz: i ? 0 : 0.7, size: 0.7, depth: 1, color: c, kind: 1 })); W.decal({ x: e.x + 1, y, z: e.z - 1, size: 1, kind: 0 });", 20)
    + scene("x8-rain-night", FX_PRE + "W.glide = null; W.wetMode = 'wet'; hr(21); at(window.__lk); W.cam.pitch = 0.06; W.cam.dist = W.cam.cur = 6;", 60)
    + scene("x9-panel", "const st = document.getElementById('nohud'); if (st) st.remove(); G.setGfx({ preset: 'gorgeous', sw: {} }); G.ui.closeAll(); G.ui.gfxPanel();", 10)
)

# The aim update (2026-11-19): the sight on a wall, the web pulling, a 360° swing, a rainbow guide, the Dex gallery
AIM_PRE = "const A = G.aim, K = G.camp; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11.5; window.CFT_TEST.calm = true;"           "const wallSetup = () => { for (const b of W.buildingsNear(p.x, p.z, 200).filter(b => b.base != null && b.h >= 8 && b.area > 150)) { const q = b.p, n = q.length / 2; for (let i = 0, k = n - 1; i < n; k = i++) { const x1 = q[2 * k], z1 = q[2 * k + 1], x2 = q[2 * i], z2 = q[2 * i + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 10) continue; const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2; let nx = (z2 - z1) / L, nz = -(x2 - x1) / L; if (W.roofAt(mx + nx * 1.5, mz + nz * 1.5) != null) { nx = -nx; nz = -nz; } let open = true; for (let t = 1.5; t < 17; t += 1) if (W.roofAt(mx + nx * t, mz + nz * t) != null) open = false; if (open) return { mx, mz, nx, nz }; } } return null; };"
AIMSHOTS = (
    scene("a1-sight-web", AIM_PRE + "const w = wallSetup(); window.__w = w; W.teleport(w.mx + w.nx * 16, w.mz + w.nz * 16); G.stepSim(10); look(w.mx, w.mz, 7.5, -0.05); A.setAim(true); G.stepSim(12); A.test.aimTick(); G.ui.hud.frame(1);", 2)
    + scene("a2-web-pull", AIM_PRE + "A.test.aimTick(); A.smart(true); G.stepSim(9); A.setAim(false); G.rt.slowmo = 30; G.rt.slowK = 0.02;", 0)
    + scene("a3-swing-360", AIM_PRE + "G.rt.slowmo = 0; W.tether = null; W.player.climb = null; const q = W.randomWalkSpot(0, 0, 40, 200, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); G.stepSim(30); s.owned.w_tether = 1; G.wearShop('w_tether'); G.stepSim(60); W.cam.pitch = 0.6; W.cam.dist = W.cam.cur = 9; G.stepSim(3); G.attack(); G.rt.slowmo = 30; G.rt.slowK = 0.01;", 0)
    + scene("a4-rainbow-guide", AIM_PRE + "G.rt.slowmo = 0; G.stepSim(30); const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face); const m = F.spawnMonster('brute', p.x + fx * 34, p.z + fz * 34, { event: 300 }); m.aggro = 0; A.test.guideCd = 0; W.cam.pitch = 0.55; W.cam.dist = W.cam.cur = 11; G.stepSim(26); G.rt.slowmo = 30; G.rt.slowK = 0.03;", 0)
    + scene("a5-dex", AIM_PRE + "G.rt.slowmo = 0; const ids = CFT_DATA.CHAOS.CRITTERS.slice(0, 5).map(c => c.id).concat([CFT_DATA.CHAOS.BRAINROT[0].id]); s.chaos.dex = {}; ids.forEach((id, i) => s.chaos.dex[id] = i + 1); G.ui.phone('dex');", 2)
)

# The city's shapes (2026-12-24, trees, roofs, facades, litter, street pieces): always the same spots, in full colour, HUD off.
# Each scene ends with an [eval] line: triangles and draw calls of the last frame there.
WORLD_PRE = ("s.m['c1-couch'] = { s: 'done', done: 1 }; s.settings.colour = false; s.settings.wet = 'dry'; W.colorOff(true); if (!document.getElementById('wsx')) { const st = document.createElement('style'); st.id = 'wsx'; st.textContent = '.cft-game > div, .cft-hud, .cft-hud * { visibility: hidden !important } .cft-canvas { visibility: visible !important }'; document.head.appendChild(st); }"
             "const go = (x, z, yaw, pitch, dist) => { const q = W.nearestWalk(x, z, 200) || { x, z, yaw: 0 }; W.teleport(q.x, q.z); W.cam.yaw = yaw == null ? q.yaw : yaw; W.cam.pitch = pitch; W.cam.dist = W.cam.cur = dist; W.player.face = W.cam.yaw; };"
             "const eye = (x, y, z, lx, ly, lz, fov) => { W.cine = { pos: { x, y: W.groundAt(x, z) + y, z }, look: { x: lx, y: W.groundAt(lx, lz) + ly, z: lz }, fov: fov || 55 }; };"
             "const segs = []; for (const g of [[0, 0], [90, 60], [-120, 40], [40, -140]]) { const q = W.nearestWalk(g[0], g[1], 200); if (q) segs.push(q); }")


WORLD_RI = "if (!window.__ri) { window.__ri = []; const f = () => { const r = window.__cft.W.renderInfo(); window.__ri.push([r.triangles, r.calls]); requestAnimationFrame(f); }; f(); } window.__ri.length = 0; "


def world(name, js, steps=60, wait=4500):
    # triangles / draw calls as min-max over the last frames (the shadow map is redrawn every third frame only)
    return scene(name, WORLD_RI + WORLD_PRE + js, steps, wait) + [{"eval": "(() => { const L = window.__ri.slice(-12), t = L.map(q => q[0]), c = L.map(q => q[1]); return JSON.stringify({ shot: '%s', tris: [Math.min(...t), Math.max(...t)], calls: [Math.min(...c), Math.max(...c)] }); })()" % name}]


WORLD_PARK = ("let P = null, pd = 1e9; for (const a of W.areasNear ? W.areasNear(0, 0, 900) : []) if (a.k === 'park' || a.k === 'grass') { const d = Math.hypot(a.x, a.z); if (a.area > 1200 && d < pd) { pd = d; P = a; } } if (!P) P = { x: 0, z: 0 };")
WORLDSHOTS = (
    world("w1-street", "s.clock = 14; go(0, 0, 0.55, 0.1, 7);", 400)
    + world("w2-along", "s.clock = 14; go(90, 60, 2.2, 0.06, 5);", 200)
    + world("w3-yard", "s.clock = 14; W.avatar.visible = false; const Y = W.yardSpot ? W.yardSpot(20, 30) : null; const q = Y || segs[0]; W.teleport(q.x, q.z); eye(q.x, 0.9, q.z, q.x + 5, 0.1, q.z + 3, 50);", 200)
    + world("w4-roofs", "s.clock = 14; go(0, 0, 0.55, 0.1, 7); eye(p.x + 30, 46, p.z + 40, p.x - 25, 6, p.z - 30, 55);", 60)
    + world("w5-park", "s.clock = 14; W.cine = null; " + WORLD_PARK + " W.teleport(P.x, P.z); W.cam.yaw = 0.8; W.cam.pitch = 0.08; W.cam.dist = W.cam.cur = 7;", 500)
    + world("w6-night", "s.clock = 21.8; W.cine = null; W.avatar.visible = true; go(0, 0, 0.55, 0.08, 7);", 300)
    + world("w7-grey", "s.clock = 14; s.settings.colour = true; W.colorOff(false); go(0, 0, 0.55, 0.1, 7);", 60)
    + world("w8-trees", "s.clock = 14; W.avatar.visible = false; go(0, 0, 0.55, 0.05, 6);" + MO + "[0, 1, 2, 3, 4].forEach((k, i, L) => put(W.treeMesh(k), 13, (i - (L.length - 1) / 2) * 5.2));", 20)
)

WORLD_LM = "s.clock = %s; W.avatar.visible = false; const L = W.heroesNear(0, 0, 900).filter(h => h.k === '%s')[0]; if (L) { W.teleport(L.x, L.z); const y = W.surfaceAt ? W.surfaceAt(L.x, L.z) : p.y, D = %s, a = L.yaw + 0.5; eye(L.x - Math.sin(a) * D, 1.9, L.z - Math.cos(a) * D, L.x, 1.6, L.z, 50); }"
LANDSHOTS = sum((world("l%d-%s" % (i, k), WORLD_LM % (14, k, d), 150, 3500) for i, (k, d) in enumerate(
    [("truck", 7), ("stand", 5), ("fountain", 7.5), ("terrace", 7), ("bigcat", 8), ("arcade", 6), ("mural", 6), ("booth", 4.5), ("piano", 4.5)])), []) + world(
    "n1-truck", WORLD_LM % (21.8, "truck", 7), 60) + world("n2-terrace", WORLD_LM % (21.8, "terrace", 7), 60) + world("n3-arcade", WORLD_LM % (21.8, "arcade", 6), 60)
WORLD_KIT = "s.clock = 14; W.avatar.visible = false; const K = W.kitNear('%s', 0, 0); if (K) { W.teleport(K.x - Math.sin(K.yaw) * 6, K.z - Math.cos(K.yaw) * 6); const a = K.yaw + 0.55, g = W.player.pos.y; eye(K.x - Math.sin(a) * %s, K.y - g + %s, K.z - Math.cos(a) * %s, K.x, K.y - g + %s, K.z, 55); }"
KITSHOTS = sum((world("k%d-%s" % (i, k), WORLD_KIT % (k, d, up, d, look), 150, 3500) for i, (k, d, up, look) in enumerate(
    [("stair", 9, 1.7, 2.5), ("escape", 11, -1, 1.5), ("baywin", 9, -1.5, 1.5), ("front", 8, 1.7, 2.5), ("dormer", 12, 4, 0), ("tank", 14, 6, 1), ("terrace", 9, 4, 0.5), ("cornice", 8, -4, -1)])), [])

# The fight round (2026-12-24): the shapes on the ground, the two dodges, the wheel, the opening
FIGHT_PRE = AIM_PRE + "window.CFT_TEST.moves = true; window.CFT_TEST.calm = true; G.rt.slowmo = 0; const M = G.moves; const clr = () => { M.clearAll(); for (const m of F.monsters.slice()) F.removeMonster(m); }; clr(); s.clock = 13; if (!window.__fs) { for (let i = 0; i < 900 && !window.__fs; i++) { const q = W.randomWalkSpot(0, 0, 20, 320, (x, z, sg) => sg.car && sg.w >= 9); if (q) { let f = true; for (let a = 0; a < 6.28; a += 0.5) for (let d = 1; d < 9; d += 2) if (!W.clearAt(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d, 0.6)) f = false; if (f) window.__fs = q; } } } const fs = window.__fs || W.nearestWalk(0, 0, 200); W.teleport(fs.x, fs.z, fs.yaw); W.player.dodge = null; const yw = fs.yaw; W.cam.yaw = yw; W.player.face = yw; W.cam.pitch = 0.62; W.cam.dist = W.cam.cur = 11; G.stepSim(3); const fx = -Math.sin(yw), fz = -Math.cos(yw); const hold = () => { G.rt.slowmo = 60; G.rt.slowK = 0.002; }; const at = (k, d, id, n) => { const m = F.spawnMonster(k, p.x + fx * d, p.z + fz * d, { hp: 9999 }); m.aggro = 999; m.mcd = 99; G.stepSim(1); M.force(m, id); G.stepSim(n); return m; };"
FIGHTSHOTS = (
    scene("f1-charge-lane", FIGHT_PRE + "at('cart', 8, 'bigcharge', 20); hold();", 0)
    + scene("f2-dive-circle", FIGHT_PRE + "at('pigeon', 9, 'bigdive', 38); hold();", 0)
    + scene("f3-cone", FIGHT_PRE + "at('gargoyle', 7, 'stonebreath', 22); hold();", 0)
    + scene("f4-roll-sweep", FIGHT_PRE + "at('brute', 4, 'backhand', 20); hold();", 0)
    + scene("f5-wave", FIGHT_PRE + "at('worm', 8, 'wormwave', 40); hold();", 0)
    + scene("f6-star", FIGHT_PRE + "at('spider', 5, 'legs', 24); hold();", 0)
    + scene("f7-bombs", FIGHT_PRE + "at('bin', 10, 'trash', 34); hold();", 0)
    # 2026-12-24, the new figments and the four newer kinds of attack
    + ALL_FIGMENTS
    + scene("n1-mind-the-gap", FIGHT_PRE + "at('stairs', 9, 'mindgap', 48); hold();", 0, 2500)
    + scene("n2-closing-ring", FIGHT_PRE + "at('squeeze', 7, 'bigsqueeze', 38); hold();", 0)
    + scene("n3-crack-chase", FIGHT_PRE + "at('pothole', 8, 'crackchain', 24); for (let i = 0; i < 26; i++) { p.x += fz * 0.16; p.z -= fx * 0.16; G.stepSim(1); } hold();", 0)
    + scene("n4-red-light", FIGHT_PRE + "at('stoplight', 7, 'redlight', 42); hold();", 0)
    + scene("n5-snow-wall", FIGHT_PRE + "at('plow', 11, 'snowwall', 46); hold();", 0)
    + scene("n6-meter-cross", FIGHT_PRE + "at('meter', 5, 'crosscut', 22); hold();", 0)
    + scene("n7-crowd", FIGHT_PRE + "['pothole', 'jelly', 'meter', 'hermit', 'squeeze', 'cone', 'rat'].forEach((k, i) => { const m = F.spawnMonster(k, p.x + fx * 6 + i * 0.1, p.z + fz * 6, { hp: 9999 }); m.aggro = 999; m.mcd = 99; }); G.stepSim(150); hold();", 0)
    + scene("f8-side-jump", FIGHT_PRE + "W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 5; W.cam.yaw = yw; W.dodge(Math.cos(yw), -Math.sin(yw), 1, false); G.stepSim(7); W.cam.yaw = yw; hold();", 0)
    + scene("f9-low-roll", FIGHT_PRE + "W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 5; W.cam.yaw = yw; W.dodge(-Math.cos(yw), Math.sin(yw), -1, true); G.stepSim(6); W.cam.yaw = yw; hold();", 0)
    + scene("g1-picker", FIGHT_PRE + "W.cam.pitch = 0.2; for (const k of ['w_straw', 'w_balloon', 'w_potato', 'w_pan', 'w_tshirt', 'w_yoyo', 'w_noodle', 'w_guitar']) if (CFT_DATA.ITEMS[k]) s.owned[k] = true; G.wearShop('w_pan'); A.setAim(false); A.select('gun', true); A.showPick(true);", 0)
    + scene("g1-wheel", FIGHT_PRE + "document.querySelector('[data-hbpick]').hidden = true; A.wheel(true); const L = A.wheelTest.items(); A.wheelTest.drag(L[2].x, L[2].y);", 0)
    + scene("g1-loadout", "G.aim.wheel(false, true); G.ui.loadout();", 0, 700)
    + scene("g2-focus", "G.ui.closeAll();" + FIGHT_PRE + "W.cam.pitch = 0.08; at('slime', 7, 'hop', 10); A.setAim(true); G.stepSim(5); hold();", 0)
    + scene("h1-one-duck", FIGHT_PRE + "A.setAim(false); clr(); const h = G.homeSpot(); W.teleport(h.x, h.z); W.cam.pitch = 0.12; s.camp.intro = 'todo'; s.camp.left = CFT_DATA.CAMPAIGN.INTRO_SECS; window.CFT_TEST.calm = false; window.CFT_TEST.moves = true; G.camp.startIntro(); G.stepSim(210);", 0, 1200)
    + scene("h2-ducks", "for (let i = 0; i < 700 && G.save.camp.left > 20; i++) G.stepSim(1); W.cam.pitch = 0.16;", 0, 900)
    + scene("h3-more-ducks", "for (let i = 0; i < 700 && G.save.camp.left > 5; i++) G.stepSim(1); const b = G.fun.monsters.slice().sort((a, b) => b.obj.userData.size - a.obj.userData.size)[0]; if (b) W.cam.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)); W.cam.pitch = 0.1; G.stepSim(1);", 0, 900)
    + scene("h4-they-look", "for (let i = 0; i < 300 && G.save.camp.intro === 'run'; i++) G.stepSim(1);", 0, 2300)
)

# The jacket cape, mission letters and shot paths (2026-12-24)
CAPE_PRE = FIGHT_PRE + "delete window.CFT_TEST.moves; s.settings.colour = false; const T = D => D; const fly = (steps, o) => { o = o || {}; G.setRide(null); W.teleport(fs.x, fs.z, fs.yaw); W.cam.yaw = yw; W.player.pos.y += o.y || 13; W.player.vy = -4; W.player.grounded = false; W.input.f = o.still ? 0 : 1; W.input.sprint = true; W.input.hold = true; if (G.wild) G.wild.stam = 100; for (let i = 0; i < steps; i++) { W.cam.yaw += o.turn || 0; G.stepSim(1); } W.input.hold = false; W.input.f = 0; W.cam.dist = W.cam.cur = o.d || 4.2; W.cam.yaw += o.yaw || 0; W.cam.pitch = o.pitch == null ? 0.25 : o.pitch; G.rt.slowmo = 60; G.rt.slowK = 0.0005; W.input.hold = true; };"
CAPESHOTS = (
    scene("a0-warm", CAPE_PRE + "fly(20);", 0)
    + scene("a1-behind", CAPE_PRE + "fly(34);", 0)
    + scene("a2-side", CAPE_PRE + "fly(34, { yaw: 1.6, pitch: 0.05 });", 0)
    + scene("a3-below-front", CAPE_PRE + "fly(30, { yaw: 2.6, pitch: -0.6, y: 16 });", 0)
    + scene("a4-turning", CAPE_PRE + "fly(34, { turn: 0.07 });", 0)
    + scene("a5-half-open", CAPE_PRE + "fly(4);", 0)
    + scene("a6-flare", CAPE_PRE + "fly(26, { still: 1, yaw: 0.6 });", 0)
    + scene("a7-pro", CAPE_PRE + "s.owned.glidebrella = true; if (s.equip.back !== 'glidebrella') G.wearShop('glidebrella'); fly(34, { pitch: 0.35 });", 0)
    + scene("a8-pro-folded", CAPE_PRE + "W.input.hold = false; W.input.f = 1; W.cam.yaw = yw; G.stepSim(18); W.input.f = 0; W.cam.yaw += 0.5; W.cam.dist = W.cam.cur = 3; W.cam.pitch = 0.1; G.rt.slowmo = 60; G.rt.slowK = 0.0005;", 0)
    + scene("a9-cast", CAPE_PRE + "delete s.equip.back; s.look = Object.assign({}, s.look, { model: 'kenji' }); W.setLook(G.playerLook());", 0, 6000)
    + scene("b1-cast-glide", CAPE_PRE + "fly(34);", 0)
    + scene("b2-built-glide", CAPE_PRE + "W.setLook(Object.assign({}, G.playerLook(), { model: null })); const mo = W.modelsOn; W.modelsOn = () => false; W.setLook(Object.assign({}, G.playerLook(), { model: null })); W.modelsOn = mo; fly(34);", 0)
    + scene("c1-minimap", CAPE_PRE + "W.input.hold = false; G.rt.slowmo = 0; W.teleport(fs.x, fs.z, fs.yaw); G.stepSim(30);", 0, 900)
    + scene("c2-bigmap", "G.rt.slowmo = 0; G.ui.closeAll(); G.ui.fullMap();", 1, 900)
    + scene("d1-wheel", CAPE_PRE + "W.input.hold = false; G.ui.closeAll(); W.teleport(fs.x, fs.z, fs.yaw); for (const k of ['w_straw', 'w_balloon', 'w_confetti', 'w_boomerang', 'w_whoopee', 'w_tshirt', 'w_mustard', 'w_potato', 'w_gnome', 'w_chickenl']) s.owned[k] = true; G.stepSim(3); A.setAim(false); A.choose('gun', 'w_potato'); A.showPick(true);", 0)
    + scene("d2-straight", CAPE_PRE + "W.input.hold = false; A.select('gun'); A.pickGun('w_mustard'); W.cam.pitch = 0.05; A.setAim(true); G.stepSim(8); hold();", 0)
    + scene("d3-lob", CAPE_PRE + "W.input.hold = false; A.pickGun('w_potato'); W.cam.pitch = 0.16; A.setAim(true); G.stepSim(8); hold();", 0)
    + scene("d4-spread", CAPE_PRE + "W.input.hold = false; A.pickGun('w_confetti'); W.cam.pitch = 0.12; A.setAim(true); G.stepSim(8); hold();", 0)
    + scene("d5-returns", CAPE_PRE + "W.input.hold = false; A.pickGun('w_boomerang'); W.cam.pitch = 0.12; A.setAim(true); G.stepSim(8); hold();", 0)
    + scene("d6-shop", "G.aim.setAim(false); G.rt.slowmo = 0; G.ui.closeAll(); G.ui.phone('chaos');", 1, 900)
)
def strip(name, w=None, view='"side"', gap=28):   # one row per blow of the chain; gap = frames between presses
    rows = ",".join('{w: %s, view: %s, foe: "brute", press: %s, skip: %d, every: %d}' % (json.dumps(w), view, [gap * i for i in range(k + 1)], max(0, gap * k - 1), 3 if k == 3 else 2) for k in range(4))
    return [{"eval": "window.JOB = {cols: 14, cw: 190, ch: 250, rows: [%s]};" % rows + (HERE / "strikestrip.js").read_text(encoding="utf-8")}, {"wait": 300}, {"shot": name}]


def strip_rows(name, rows):
    return [{"eval": "window.JOB = {cols: 14, cw: 190, ch: 250, rows: [%s]};" % rows + (HERE / "strikestrip.js").read_text(encoding="utf-8")}, {"wait": 300}, {"shot": name}]


STRIKESHOTS = strip("s1-fists") + strip("s2-fists-behind", None, "null") + strip("s3-chicken", "w_chicken") + strip("s4-guitar", "w_guitar", gap=38) + strip("s5-guitar-behind", "w_guitar", "null", 38) + strip("s6-plunger", "w_plunger") \
    + strip_rows("s7-openers", ",".join('{w: %s, view: "side", every: 2, press: [0], pre: "%s"}' % q for q in (("null", "W.cam.yaw = 0; W.input.f = 1; W.input.sprint = true; G.stepSim(40); W.input.f = 0;"), ('"w_guitar"', "W.cam.yaw = 0; W.input.f = 1; W.input.sprint = true; G.stepSim(40); W.input.f = 0;"), ('"w_guitar"', "W.input.jump = true; G.stepSim(7); W.input.jump = false;"), ("null", "W.input.jump = true; G.stepSim(7); W.input.jump = false;")))) \
    + strip_rows("s8-casting", ",".join('{view: "front", every: 2, press: [0], act: "W.castPose(\'%s\'); return true;"}' % k for k in ("water", "volt", "ice", "fire", "earth", "spirit")))

# The stunt update (2026-11-19): ramps and rings of fire that pop up when you get in a car
STUNT_PRE = "G.rt.slowmo = 0; const St = G.stunt, TS = CFT_DATA.TUNE.stunt; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 11.5; window.CFT_TEST.calm = true; s.owned.car = true;"             "const findC = (kind) => { for (let i = 0; i < 400; i++) { const q = W.randomWalkSpot(p.x, p.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 7 && !sg.br && sg.L >= 30); if (!q) continue; const ux = -Math.sin(q.yaw), uz = -Math.cos(q.yaw); const c = St.spawn(kind, q.x, q.z, ux, uz) || St.spawn(kind, q.x, q.z, -ux, -uz); if (c) return c; } return null; };"             "const fly = (c, frac, fn) => { G.ui.closeAll(); G.rt.busy = false; W.controls.enabled = true; const r = c.ramp; W.teleport(r.x - c.ux * 32, r.z - c.uz * 32, Math.atan2(-c.ux, -c.uz)); G.stepSim(3); W.input.f = 1; for (let i = 0; i < 160 && !W.carAir(); i++) G.stepSim(1); W.input.f = 0; const a = W.carAir(); if (a && fn) fn(a); const tA = r.vy / (W.GRAV * TS.airG); G.stepSim(Math.max(1, Math.round(tA * frac * 30))); };"             "const side = (c, back, up, off) => { const nx = -c.uz, nz = c.ux; W.cam.yaw = Math.atan2(nx * (off || 1), nz * (off || 1)) + (back || 0); W.cam.pitch = up == null ? 0.12 : up; W.cam.dist = W.cam.cur = 16; W.cam.lookT = performance.now() + 1e6; };"
STUNTSHOTS = (
    scene("s1-pop-up", STUNT_PRE + "G.setRide(null); G.stepSim(10); const q = W.randomWalkSpot(0, 0, 20, 160, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); G.setRide('car'); G.stepSim(9); W.cam.pitch = 0.5; W.cam.dist = W.cam.cur = 30;", 0)
    + scene("s2-ring-of-fire", STUNT_PRE + "TS.count = 0; G.stepSim(25); for (const c of St.courses.slice()) St.test.drop(c); const c = findC('ramp'); window.__sc = c; G.stepSim(25); fly(c, 1.0); side(c, 0.35, 0.05); G.rt.slowmo = 30; G.rt.slowK = 0.004;", 0)
    + scene("s3-backflip", STUNT_PRE + "const c = window.__sc; G.stepSim(30); fly(c, 0.9, a => { G.stepSim(3); a.pitch = 2.2; a.pv = 0; }); W.player.carAir && (W.player.carAir.pv = 0); side(c, -0.2, 0.1); G.rt.slowmo = 30; G.rt.slowK = 0.004;", 0)
    + scene("s4-mega", STUNT_PRE + "for (const c of St.courses.slice()) St.test.drop(c); G.stepSim(5); const c = findC('mega') || findC('ramp'); window.__sc = c; G.stepSim(25); fly(c, 1.45, a => { a.rollTo = 6.28; }); side(c, 0.5, 0.15); G.rt.slowmo = 30; G.rt.slowK = 0.004;", 0)
    + scene("s5-fire-alley", STUNT_PRE + "for (const c of St.courses.slice()) St.test.drop(c); G.stepSim(5); let c = null; for (let i = 0; i < 400 && !c; i++) { const q = W.randomWalkSpot(p.x, p.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 7 && sg.L >= 50); if (q) c = St.spawn('alley', q.x, q.z, -Math.sin(q.yaw), -Math.cos(q.yaw)); } G.stepSim(25); W.teleport(c.x - c.ux * 14, c.z - c.uz * 14, Math.atan2(-c.ux, -c.uz)); G.ui.closeAll(); W.controls.enabled = true; W.input.f = 1; G.stepSim(18); W.input.f = 0; W.cam.pitch = 0.18; W.cam.dist = W.cam.cur = 11; G.rt.slowmo = 30; G.rt.slowK = 0.004;", 0)
    + scene("s7-loop", STUNT_PRE + "TS.count = 0; for (const c of St.courses.slice()) St.test.drop(c); G.stepSim(5); const c = findC('loop'); G.stepSim(25); W.teleport(c.x - c.ux * 26 + c.uz * 1.7, c.z - c.uz * 26 - c.ux * 1.7, Math.atan2(-c.ux, -c.uz)); W.input.f = 1; for (let i = 0; i < 200 && !(W.player.loop && W.player.loop.th > 1.35); i++) G.stepSim(1); W.input.f = 0; G.rt.slowmo = 30; G.rt.slowK = 0.004;", 0)
    + scene("s8-drift", STUNT_PRE + "TS.count = 0; for (const c of St.courses.slice()) St.test.drop(c); G.stepSim(5); const q = W.randomWalkSpot(p.x, p.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 9 && W.clearAt(x, z, 9) && !W.propNear(x, z, 9)) || W.nearestWalk(p.x, p.z, 200); W.teleport(q.x, q.z, q.yaw); W.player.speed = 14; W.input.f = 1; W.input.r = 1; W.input.hold = true; for (let i = 0; i < 52; i++) { W.player.pos.x -= W.player.vel.x / 34; W.player.pos.z -= W.player.vel.z / 34; G.stepSim(1); } G.rt.slowmo = 30; G.rt.slowK = 0.004;", 0)
    + [{"eval": "(() => { const W = window.__cft.W; W.input.f = W.input.r = 0; W.input.hold = false; return 1; })()"}]
    + scene("s9-corkscrew", STUNT_PRE + "TS.count = 0; for (const c of St.courses.slice()) St.test.drop(c); G.stepSim(5); const c = findC('corkscrew'); G.stepSim(25); W.teleport(c.x - c.ux * 12, c.z - c.uz * 12, Math.atan2(-c.ux, -c.uz)); W.cam.pitch = 0.22; G.stepSim(4);", 0)
    + scene("s10-spring", STUNT_PRE + "TS.count = 0; for (const c of St.courses.slice()) St.test.drop(c); G.stepSim(5); const c = findC('spring'); G.stepSim(25); W.teleport(c.x - c.ux * 11, c.z - c.uz * 11, Math.atan2(-c.ux, -c.uz)); W.cam.pitch = 0.22; G.stepSim(4);", 0)
    + scene("s6-phone", STUNT_PRE + "TS.count = 7; G.ui.phone('stunt');", 3, 2000)
)

# Voiced cinematic missions (2026-11-20): a scene is started without waiting for it and held (CFT_TEST.cineHold: only
# clicks move it on, software rendering is far too slow for its timing), then photographed at each moment
CINE_PRE = "if (G.cine) G.cine.skip(); window.CFT_TEST.cine = true; window.CFT_TEST.cineHold = true; s.clock = 17.2; for (const id of G.activeMissions()) G.abandon(id); const home = G.homeSpot(); W.teleport(home.x + 3, home.z + 2); G.stepSim(40);" \
           "const mx = [...G.rt.actors.values()].find(a => a.who === 'max'); if (mx) W.teleport(mx.obj.position.x + 1.5, mx.obj.position.z + 0.4); G.stepSim(3); const M = CFT_DATA.MISSIONS[0];"
CINE_PLAY = "G.cine.play({ who: 'max', raw: M.intro, kind: 'intro', m: M, actor: mx && mx.obj, vplace: CFTCine.introPlace(M, CFT_DATA), ctx: { place: CFTCine.introPlace(M, CFT_DATA) }%s });"
NEXT = {"eval": "(() => { const w = document.querySelector('.cft-cine-wrap'); if (w) w.click(); return 'next'; })()"}


def cine_at(name, cond, settle=2500):
    return [{"waitFor": cond, "timeout": 30000}, {"wait": settle}, {"shot": name}]


# Big screens (2026-12-24): the same game in windows of many sizes. SCALETEST = scaletest.js at each one, SCALESHOTS = pictures.
SIZES = [(1366, 768, 1), (1920, 950, 1), (2560, 1300, 1), (2560, 1300, 1.5), (3840, 2020, 1), (390, 844, 2), (844, 390, 2)]


def sized(w, h, dpr=1):
    return [{"size": [w - 40, h, dpr]}, {"wait": 100}, {"size": [w, h, dpr]}, {"wait": 700}]   # two steps: a change of devicePixelRatio alone is no resize


SCALETEST = [{"eval": (HERE / "scaletest.js").read_text(encoding="utf-8")}]
for _w, _h, _d in SIZES:
    SCALETEST += sized(_w, _h, _d) + [{"eval": "window.__scaleTest.layout()"}, {"eval": "window.__scaleTest.lanes()"}, {"eval": "window.__scaleTest.boss()"}, {"eval": "window.__scaleTest.mapOpen()"}, {"wait": 500}, {"click": "window.__scaleTest.mapSpot()"}, {"wait": 200}, {"eval": "window.__scaleTest.mapCheck()"}]
SCALETEST += sized(3840, 2020) + [{"eval": "window.__scaleTest.sharp()"}] + sized(1920, 950) + [{"eval": "window.__scaleTest.sizes()"}] + sized(1280, 800)
_only = [tuple(int(v) for v in q.split("x")) for q in __import__("os").environ.get("SIZES", "").split(",") if q]
SHOTSIZES = [(s + (1,))[:3] for s in _only] or [(1366, 768, 1), (1920, 1080, 1), (2560, 1440, 1), (3840, 2160, 1), (390, 844, 1), (844, 390, 1)]


def scale_scenes(size):
    n = "%dx%d-" % size[:2]
    ui = lambda name, js, wait=900: [{"eval": "(() => { const G = window.__cft, W = G.W, U = G.ui, s = G.save, A = G.aim; window.CFT_TEST = { calm: true }; if (G.cine && G.cine.on && G.cine.on()) G.cine.skip(); U.closeAll(); U.clearBanners(); G.rt.busy = false; " + js + " return 'ok'; })()"}, {"wait": wait}, {"shot": n + name}]
    return (sized(*size) + ui("a-hud", "s.clock = 14; U.feed('🥯', 'Bagel eaten'); U.toast('Made the city a little lighter.');")
            + ui("b-phone", "U.phone();") + ui("c-settings", "U.phone('settings'); const b = document.querySelector('[data-pbody]'); b.scrollTop = 420;")
            + ui("d-choice", "U.choose({ who: 'max', text: 'So, are you in?', opts: [{ t: '✅ Let us do it', v: 1 }, { t: 'Maybe later', v: 2 }, { t: '👋 Bye', v: 3 }] });")
            + ui("e-wardrobe", "U.wardrobe('hat');", 1600) + ui("f-map", "U.fullMap();", 1500)
            + ui("g-wheel", "for (const k of ['w_straw', 'w_balloon', 'w_potato', 'w_mustard', 'w_tshirt']) if (CFT_DATA.ITEMS[k]) s.owned[k] = true; A.select('gun', true); A.showPick(true);", 400)
            + ui("h-level", "U.banner('⭐ Level 12!', 'You feel taller. +1 talent point.', 'level'); G.hero.word('UNREAL!', 'violet', 'Combo of nine', true);", 450)
            + ui("i-graphics", "U.gfxPanel();"))


# START's own form is filled in after the picture of it
SCALESHOTS = [START[0]]
for _s in SHOTSIZES:
    SCALESHOTS += sized(*_s) + [{"shot": "%dx%d-0-start" % _s[:2]}]
SCALESHOTS += START[1:]
for _s in SHOTSIZES:
    SCALESHOTS += scale_scenes(_s)


# --lifeshots: the five needs (cft-life.js) and the picker
LIFE_PRE = ("const A = G.aim, L = G.life, D = CFT_DATA, ST = D.LIFE.STAGES; window.CFT_TEST = { calm: true, campaign: true, noVoice: true }; G.ui.closeAll(); G.ui.clearBanners(); G.rt.busy = false; if (G.cine && G.cine.on && G.cine.on()) G.cine.skip(); s.camp.intro = 'done'; s.camp.veteran = false;"
            "const upTo = (stage, n) => { for (const id in s.m) delete s.m[id]; for (const q of ST) for (const id of (q.id < stage ? q.spine : q.id === stage ? q.spine.slice(0, n) : [])) s.m[id] = { s: 'done', done: 1 }; s.life = { n: stage, start: {}, low: {}, end: {} }; for (let i = 1; i <= stage; i++) { s.life.start[i] = 1; if (i < stage || n > 2) s.life.low[i] = 1; if (i < stage) s.life.end[i] = 1; } G.refreshAvailability(); L.calc(); };"
            "const spot = () => { const q = window.__lq = window.__lq || W.randomWalkSpot(0, 0, 40, 220, (x, z, sg) => sg.car && sg.w >= 9) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); W.cam.pitch = 0.18; W.cam.dist = W.cam.cur = 8; }; for (const k of ['w_straw', 'w_balloon', 'w_potato', 'w_mustard', 'w_tshirt', 'w_pan', 'w_chicken']) if (D.ITEMS[k]) s.owned[k] = true; s.camp.ammo = 40; s.camp.elem = 9;")
_ls = lambda tag: (
    scene(tag + "1-calm", LIFE_PRE + "upTo(2, 0); spot(); s.clock = 11; for (let i = 0; i < 90; i++) { G.stepSim(4); L.tick(0.13, false); } G.ui.hud.frame(1);", 2, 900)
    + scene(tag + "2-picker", "G.aim.select('gun', true); G.aim.showPick(true);", 0, 500) + scene(tag + "3-picker-elem", "G.aim.select('elem', true); G.aim.showPick(true);", 0, 500)
    + scene(tag + "4-loud", LIFE_PRE + "upTo(4, 99); s.m[ST[3].spine[ST[3].spine.length - 1]] = undefined; delete s.m[ST[3].spine[ST[3].spine.length - 1]]; L.calc(); spot(); s.clock = 21; for (let i = 0; i < 90; i++) { G.stepSim(4); L.tick(0.13, false); } G.ui.hud.frame(1);", 2, 900)
    + scene(tag + "5-page", LIFE_PRE + "upTo(4, 9); G.ui.phone('camp');", 0, 900) + scene(tag + "6-page-down", LIFE_PRE + "upTo(4, 9); G.ui.phone('camp'); const b = document.querySelector('[data-pbody]'); b.scrollTop = b.clientHeight * 0.9;", 0, 400)
    + scene(tag + "7-card-start", LIFE_PRE + "upTo(3, 0); L.test.card(ST[2], 'start');", 0, 1500) + scene(tag + "8-card-end", LIFE_PRE + "L.test.card(ST[2], 'end');", 0, 1500)
    + scene(tag + "9-healed", LIFE_PRE + "upTo(6, 99); s.counters.sat_with = 1; L.calc(); spot(); s.clock = 11; for (let i = 0; i < 90; i++) { G.stepSim(4); L.tick(0.13, false); } G.ui.hud.frame(1);", 2, 900))
_THROUGH = [{"eval": "(() => { let n = 0; const i = setInterval(() => { const w = document.querySelector('.cft-cine-wrap'), d = document.querySelector('.cft-dlg'), k = document.querySelector('.cft-dlg [data-k], .cft-cine-wrap [data-k]'); if (k) k.click(); else if (d) d.click(); else if (w) w.click(); if (++n > 60) clearInterval(i); }, 100); return 'through'; })()"}, {"wait": 6500}]
_talks = lambda tag: (   # somebody who cares, and the last night (the drawing goes on by itself: 0 steps)
    scene(tag + "a-low", LIFE_PRE + "window.CFT_TEST.cine = window.CFT_TEST.cineHold = true; const _a = n => Object.fromEntries([1, 2, 3, 4, 5, 6].slice(0, n).map(i => [i, 1])); s.life = { n: 2, start: _a(6), low: _a(6), end: _a(1), wild: {} }; upTo(2, 5); spot(); s.clock = 18; G.stepSim(4); L.test.lowBeat();", 0, 5000) + _THROUGH
    + scene(tag + "b-one", LIFE_PRE + "if (G.cine) G.cine.skip(); window.CFT_TEST.cine = false; s.clock = 22; upTo(6, 2); const _a = n => Object.fromEntries([1, 2, 3, 4, 5, 6].slice(0, n).map(i => [i, 1])); s.life = { n: 6, start: _a(6), low: _a(6), end: _a(5), wild: {} };  s.m['z-pan'] = { s: 'active', st: 0, b: s.counters.sat_with || 0, p: 0 }; G.track('z-pan'); L.calc(); spot(); s.clock = 22; G.stepSim(4); L.tick(0.1, true); const o = L.test.one; if (o) { W.teleport(o.x + 9, o.z); W.cam.yaw = Math.atan2(o.x - W.player.pos.x, o.z - W.player.pos.z) + Math.PI; W.player.face = W.cam.yaw; }", 4, 900)
    + scene(tag + "c-sit", LIFE_PRE + "s.clock = 22; upTo(6, 2); const _a = n => Object.fromEntries([1, 2, 3, 4, 5, 6].slice(0, n).map(i => [i, 1])); s.life = { n: 6, start: _a(6), low: _a(6), end: _a(5), wild: {} };  s.m['z-pan'] = { s: 'active', st: 0, b: s.counters.sat_with || 0, p: 0 }; G.track('z-pan'); L.calc(); spot(); s.clock = 22; L.tick(0.1, true); const o = L.test.one; if (o) { W.teleport(o.x + 3, o.z); G.stepSim(3); L.test.sitWith(); }", 0, 4500) + _THROUGH)
LIFESHOTS = _ls("d") + _talks("d") + sized(390, 844) + _ls("m") + _talks("m")

SUB_ON = "(() => { const s = document.querySelector('[data-csub]'); return s && !s.hidden; })()"
for _s in SHOTSIZES:
    _n = "%dx%d-" % _s[:2]
    SCALESHOTS += sized(*_s) + scene("x", CINE_PRE + CINE_PLAY % ", chapter: CFT_DATA.CHAPTERS[0]", 2, 200)[:-1] + cine_at(_n + "j-card", "document.querySelector('.cft-cine-card.chapter.in')", 1500) + [NEXT, {"wait": 700}, NEXT] + cine_at(_n + "k-scene", SUB_ON, 1500)
CINESHOTS = (
    scene("c0-setup", CINE_PRE + CINE_PLAY % ", chapter: CFT_DATA.CHAPTERS[0]", 2, 200)[:-1]
    + cine_at("c1-chapter-card", "document.querySelector('.cft-cine-card.chapter.in')")
    + [NEXT] + cine_at("c2-title-card", "document.querySelector('.cft-cine-card.title.in')")
    + [NEXT] + cine_at("c3-close-up", SUB_ON, 3500)
    + [{"eval": "(() => { window.__t = document.querySelector('[data-ctext]').textContent; return 'mark'; })()"}, NEXT]
    + cine_at("c4-over-the-shoulder", "document.querySelector('[data-ctext]') && document.querySelector('[data-ctext]').textContent !== window.__t", 3500)
    + [{"eval": "(() => { window.__t = document.querySelector('[data-ctext]').textContent; return 'mark'; })()"}, NEXT]
    + cine_at("c5-third-shot", "document.querySelector('[data-ctext]') && document.querySelector('[data-ctext]').textContent !== window.__t", 3500)
    + scene("c6-setup", CINE_PRE + "W.teleport(home.x + 70, home.z + 60); G.stepSim(5); G.cine.play({ who: 'sam', raw: ['Sam (in a text): Happy anniversary!! Don\\'t you dare forget.'], kind: 'say', m: CFT_DATA.MISSIONS.find(x => x.giver === 'sam') });", 2, 200)[:-1]
    + cine_at("c6-phone-call", "document.querySelector('.cft-cine-call.in')", 3500)
    + scene("c7-setup", CINE_PRE + "G.cine.play({ who: 'max', raw: [M.outro[0]], kind: 'outro', m: M, actor: mx && mx.obj });", 2, 200)[:-1]
    + cine_at("c7-outro-line", SUB_ON, 3000)
    + [NEXT] + cine_at("c8-mission-complete", "document.querySelector('.cft-cine-card.stamp.in')", 2000)
)
# Aerial views (2026-11-27, the user: "some areas of the city have huge holes"): the camera high over several spots, so holes
# in the ground (unbuilt sub-tiles, terrain pits, seams between tiles) show at a glance. Pair with tools/live/holetest.js.
AERIAL_AT = ("W.teleport(%d, %d); G.stepSim(1); for (let k = 0; k < 60; k++) W.pumpAt(%d, %d, 400);"
             " const c = W.player.pos, gy = W.groundAt(c.x, c.z); W.cine = { pos: { x: c.x - 160, y: gy + %d, z: c.z + 160 }, look: { x: c.x, y: gy, z: c.z }, fov: 60 };")
AERIAL = [{"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}]
for _i, (_x, _z, _h) in enumerate([(0, 0, 150), (900, -600, 170), (-1200, 700, 170), (1800, 1800, 190), (-2400, -900, 190), (0, 2600, 190)]):
    AERIAL += scene("a%d-aerial-%d-%d" % (_i + 1, _x, _z), "s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.settings.colour = false; if (G.color) G.color.apply('snap');"
                    + AERIAL_AT % (_x, _z, _x, _z, _h), 40, 9000)

# The address check on the start screen (2026-11-27): type an address, see the "Is this your place?" card + map, tap the map,
# move in, and the new life is built at the pin. Real Nominatim / Photon / tiles (needs internet).
ADDR_Q = "1234 Rue Saint-Denis, Montréal"
ADDR = [
    {"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
    {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = %s; f.requestSubmit(); return true; })()" % json.dumps(ADDR_Q)},
    {"waitFor": "document.querySelector('[data-addr]:not([hidden]) .cft-addr-map img')", "timeout": 60000},
    {"wait": 2500}, {"shot": "addr1-card"},
    {"eval": "(() => { const b = document.querySelector('[data-addr]'), t = b.querySelector('.cft-addr-badge').textContent, s = b.querySelector('[data-ashort]').textContent;"
             " window.__a1 = { t, s }; const m = b.querySelector('[data-amap]'), r = m.getBoundingClientRect();"
             " m.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2 + 60, clientY: r.top + r.height / 2 + 20 })); return t + ' | ' + s; })()"},
    {"wait": 3000}, {"shot": "addr2-pinned"},
    {"eval": "(() => { const b = document.querySelector('[data-addr]'); window.__a2 = { t: b.querySelector('.cft-addr-badge').textContent, s: b.querySelector('[data-ashort]').textContent }; b.querySelector('[data-ago]').click(); return window.__a2; })()"},
    {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000},
    {"wait": 1500},
    {"eval": "(() => { const h = window.__cft.save.home, out = [], ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m);"
             " ok(/Best guess|Found your address/.test(window.__a1.t), 'the card says how sure it is: ' + window.__a1.t);"
             " ok(/Saint-Denis/.test(window.__a1.s) && /Montr/.test(window.__a1.s), 'it shows the address it found: ' + window.__a1.s);"
             " ok(h.lat > 45.50 && h.lat < 45.535 && h.lon > -73.60 && h.lon < -73.54, 'the found spot is in Montreal (not Laval): ' + h.lat.toFixed(4) + ', ' + h.lon.toFixed(4));"
             " ok(/You placed the pin/.test(window.__a2.t), 'tapping the map moves the pin: ' + window.__a2.t);"
             " ok(h.check === 'pinned', 'the life starts at the pin (home.check = ' + h.check + ', ' + (h.short || '') + ')');"
             " return out; })()"},
    {"shot": "addr3-moved-in"},
]

# --storyshots: the villains' streets, props, boss, snail and phone page (real frames, CFT_GPU=1)
_sg = "(() => { const G = window.__cft, W = G.W, S = G.story, F = G.fun, s = G.save, D = G.D; window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true }); G.ui.closeAll(); G.rt.busy = false; for (const m of F.monsters.slice()) F.removeMonster(m); s.m['c1-couch'] = { s: 'done', done: 1 }; %s return 1; })()"
_block = "for (const k of Object.keys(S.state().blocks)) S.freeBlock(k, true); s.clock = %s; const h = G.homeSpot(), sp = window.__sp || (window.__sp = W.randomWalkSpot(h.x, h.z, 60, 220, (x, z, sg) => sg.car && sg.w > 7) || W.nearestWalk(h.x + 80, h.z, 200)); W.teleport(sp.x, sp.z, 0); S.takeOver('%s', sp.x, sp.z, { quiet: true });"
_look = "const L = Object.values(S.test.live)[0], q = L && (L.kiosk && %s ? { x: L.kiosk.position.x, z: L.kiosk.position.z, yaw: L.kiosk.rotation.y } : { x: L.props[%d].x, z: L.props[%d].z, yaw: L.props[%d].obj.rotation.y }); if (q) { W.teleport(q.x - Math.sin(q.yaw) * 5, q.z - Math.cos(q.yaw) * 5, 0); W.player.face = W.cam.yaw = Math.atan2(-(q.x - W.player.pos.x), -(q.z - W.player.pos.z)); W.cam.pitch = 0.18; W.cam.dist = 6; }"
STORYSHOTS = [{"wait": 5000}]
for _side, _h in (("fine", 13), ("star", 13), ("club", 15)):
    STORYSHOTS += [{"eval": _sg % (_block % (_h, _side))}, {"wait": 4500}, {"eval": _sg % (_look % ("false", 0, 0, 0))}, {"wait": 1500}, {"shot": "story-" + _side}]
    STORYSHOTS += [{"eval": _sg % "const sp = window.__sp; W.teleport(sp.x, sp.z, sp.yaw || 0); W.cam.yaw = sp.yaw || 0; W.cam.pitch = 0.12; W.cam.dist = 8;"}, {"wait": 1500}, {"shot": "story-wide-" + _side}]
    if _side == "fine":
        STORYSHOTS += [{"eval": _sg % (_look % ("true", 0, 0, 0))}, {"wait": 1200}, {"shot": "story-kiosk"}]
STORYSHOTS += [
    {"eval": _sg % "for (const k of Object.keys(S.state().blocks)) S.freeBlock(k, true); s.m.s1 = { s: 'done', done: 1 }; W.teleport(window.__sp.x, window.__sp.z, 0); F.heal(999); S.snail.lvl = 0;"}, {"wait": 2500},
    {"eval": _sg % "const f = W.cam.yaw = 0.4, p = W.player.pos; W.cam.pitch = 0.45; S.putSnail(p.x - Math.sin(f - 0.3) * 10, p.z - Math.cos(f - 0.3) * 10);"}, {"wait": 2500}, {"shot": "story-snail"},
    {"eval": _sg % "S.state().snail.asked = s.day; S.putSnail(W.player.pos.x + 0.6, W.player.pos.z);"}, {"wait": 900}, {"shot": "story-bite"},
    {"eval": _sg % "S.state().quiet = true; S.state().snail.asked = s.day; s.clock = 12; const p = W.player.pos, q = W.randomWalkSpot(p.x, p.z, 30, 44) || p; const y = window.__sp.yaw || 0; void q; W.teleport(window.__sp.x, window.__sp.z, y); G.camp.spawnMega(p.x - Math.sin(y) * 34, p.z - Math.cos(y) * 34, D.STORY.OFFICE); W.cam.yaw = y; W.cam.pitch = 0.02;"}, {"wait": 2500}, {"shot": "story-office"},
    {"eval": _sg % "for (const m of G.camp.megas.slice()) G.camp.megaKit.remove(m); S.state().quiet = false; for (const id of G.activeMissions()) G.abandon(id); delete s.m.f1; s.xp = 1e5; W.teleport(window.__sp.x, window.__sp.z, 0); G.accept('f1');"}, {"wait": 800},
    {"eval": _sg % "const g = G.stepGoal('f1'), w = W.nearestWalk(g.x, g.z, 40) || g; W.teleport(w.x + 3, w.z, 0); window.CFT_TEST.cine = true;"}, {"wait": 3500}, {"eval": "(() => { window.__cft.triggerStep('f1'); return 1; })()"}, {"wait": 4500}, {"shot": "story-scene"},
    {"eval": "(async () => { const G = window.__cft; for (let i = 0; i < 40 && !document.querySelector('.cft-choose'); i++) { if (G.cine) G.cine.skip(); await new Promise(r => setTimeout(r, 150)); } return 1; })()"}, {"wait": 600}, {"shot": "story-choice"}, {"eval": "(() => { const G = window.__cft; if (G.cine) G.cine.skip(); G.ui.closeAll(); window.CFT_TEST.cine = false; return 1; })()"}, {"wait": 1200},
    {"eval": _sg % (_block % (13, "club"))}, {"wait": 1500}, {"eval": "(() => { window.__cft.ui.phone('story'); return 1; })()"}, {"wait": 700}, {"shot": "story-phone"},
    {"eval": "(() => { const U = window.__cft.ui; U.closeAll(); U.fullMap(); return 1; })()"}, {"wait": 1800}, {"shot": "story-map"},
    {"eval": _sg % "S.state().quiet = true; const sp = window.__sp, y = sp.yaw || 0; for (const k of Object.keys(S.state().blocks)) S.freeBlock(k, true); W.teleport(sp.x, sp.z, y); W.cam.yaw = y; W.cam.pitch = 0.5; W.cam.dist = 3; ['fine', 'adjuster', 'evergreen', 'marcel', 'star', 'goose', 'snail'].forEach((c, i) => { const o = G.makeCastObj(c), a = (i - 3) * 1.25, d = 4; const x = sp.x - Math.sin(y) * d + Math.cos(y) * a, z = sp.z - Math.cos(y) * d - Math.sin(y) * a; o.position.set(x, W.standAt(x, z), z); o.rotation.y = y + Math.PI; W.scene.add(o); });"}, {"wait": 4000}, {"shot": "story-cast"},
]

# the figments in their colours and sizes, an introduction, the phone page (cft-foes.js)
_fs = "(() => { const G = window.__cft, W = G.W, F = G.fun, D = G.D, s = G.save; window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, outposts: false }); G.ui.closeAll(); G.rt.busy = false; for (const m of F.monsters.slice()) F.removeMonster(m); F.heal(1e9); for (const k of G.foes.order()) W.needMonster(k); const sp = window.__fsp || (window.__fsp = W.randomWalkSpot(0, 0, 40, 400, (x, z, sg) => sg.car && sg.w >= 9) || { x: 0, z: 0, yaw: 0 }); s.clock = window.__fh || 13; W.teleport(sp.x, sp.z, sp.yaw || 0); const y = sp.yaw || 0, f = { x: -Math.sin(y), z: -Math.cos(y) }; W.cam.yaw = y; W.cam.pitch = 0.3; W.cam.dist = 6; const row = (n, gap, dist, fn) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * gap, m = fn(i, sp.x + f.x * dist - f.z * o, sp.z + f.z * dist + f.x * o); if (m) { m.stun = 0; m.aggro = 0; m.leash = 1; m.obj.rotation.y = y + Math.PI; const keep = [m.x, m.z]; m.def.speed = 0; } } }; %s; return 1; })()"
FOESHOTS = [{"wait": 5000}, {"eval": _fs % ""}, {"wait": 5000},
    {"eval": _fs % "row(10, 1.7, 9, (i, x, z) => F.spawnMonster('slime', x, z, { lvl: 5, tint: D.FOES.tints[i].id }))"}, {"wait": 900}, {"shot": "foes-slimes"},
    {"eval": _fs % "row(10, 2.1, 10, (i, x, z) => F.spawnMonster(['rat', 'bin', 'raccoon', 'cone', 'pothole', 'spider', 'gargoyle', 'cart', 'brute', 'stoplight'][i], x, z, { lvl: 5, tint: D.FOES.tints[i].id }))"}, {"wait": 900}, {"shot": "foes-mixed"},
    {"eval": _fs % "row(5, 3.4, 12, (i, x, z) => F.spawnMonster('rat', x, z, { lvl: 5, bulk: ['pocket', '', 'chunky', 'giant', 'colossal'][i] || undefined, tint: i % 2 ? 'spicy' : undefined }))"}, {"wait": 900}, {"shot": "foes-sizes"},
    {"eval": "window.__fh = 23, 1"}, {"eval": _fs % "row(10, 2.1, 10, (i, x, z) => F.spawnMonster(['rat', 'bin', 'raccoon', 'cone', 'pothole', 'spider', 'gargoyle', 'cart', 'brute', 'stoplight'][i], x, z, { lvl: 5, tint: D.FOES.tints[i].id }))"}, {"wait": 900}, {"shot": "foes-night"},
    {"eval": "window.__fh = 13, 1"}, {"eval": _fs % "row(1, 1, 8, (i, x, z) => { const m = F.spawnMonster('hermit', x, z, { lvl: 5 }); G.foes.introduce(m); return m; })"}, {"wait": 1600}, {"shot": "foes-intro"},
    {"eval": "(() => { const G = window.__cft, s = G.save; G.ui.closeAll(); s.xp = G.xpAt(30); for (const k of ['slime', 'rat', 'cone', 'bin', 'sock', 'raccoon']) s.counters['bonk_' + k] = 12; G.ui.phone('foes'); return 1; })()"}, {"wait": 700}, {"shot": "foes-phone"},
    {"eval": "(() => { const b = document.querySelector('[data-pbody]'); b.scrollTop = 1e5; return 1; })()"}, {"wait": 400}, {"shot": "foes-phone2"}]

_ms = "(() => { const G = window.__cft, W = G.W, s = G.save, p = W.player.pos; window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, outposts: false }); G.ui.closeAll(); G.rt.busy = false; s.owned.magnetwatch = s.owned.watch = s.owned.fitband = true; s.xp = G.xpAt(4); s.money = 900; s.m['c1-couch'] = { s: 'done', done: 1 }; %s; return 1; })()"
MAGNETSHOTS = [{"wait": 5000}, {"eval": _ms % "G.ui.shopPanel({ kind: 'hardware', name: 'Nuts & Bolts', virtual: true, pin: { x: p.x, z: p.z } })"}, {"wait": 600}, {"shot": "magnet-shop"},
    {"eval": "(() => { document.querySelector('.cft-shop-items').lastElementChild.scrollIntoView(); return 1; })()"}, {"wait": 400}, {"shot": "magnet-shop2"},
    {"eval": _ms % "G.ui.shopPanel({ kind: 'jewelry', name: 'Carats & Co.', virtual: true, pin: { x: p.x, z: p.z } })"}, {"wait": 500}, {"shot": "magnet-jeweller"},
    {"eval": _ms % "G.wearShop('watch'); G.ui.wardrobe('wrist')"}, {"wait": 900}, {"shot": "magnet-wardrobe"},
    {"eval": _ms % "G.wearShop('magnetwatch'); s.equip.wrist = null; ['coin', 'gem', 'coffee', 'star', 'coin', 'book', 'coin', 'rose'].forEach((t, i) => { const a = i * 0.785; G.spawnPickup(t, p.x + Math.cos(a) * 9, p.z + Math.sin(a) * 9); })"}, {"wait": 500}, {"shot": "magnet-before"},
    {"eval": "(() => { window.__cft.save.equip.wrist = 'magnetwatch'; return 1; })()"}, {"wait": 260}, {"shot": "magnet-pull"}]

if "--perf" in flags:   # the stall finder: play on the real GPU (CFT_GPU=1) and list every long frame, with a CPU profile
    _qs = "window.CFT_PERF_SECS = %s; window.CFT_PERF_DRIVE = %s;" % (__import__("os").environ.get("CFT_PERF_SECS", "90"), "1" if __import__("os").environ.get("CFT_PERF_DRIVE") else "0")
    steps = START + [{"wait": 4000}, {"eval": _qs}, {"profile": (HERE / "perfrun.js").read_text(encoding="utf-8")}, {"shot": "perf"}]
    evalfile = "perf"
elif evalfile:
    steps = START + [{"eval": evalfile}, {"wait": 1500}, {"shot": "eval"}]
    if __import__("os").environ.get("CFT_CPU"):   # CFT_CPU=4: the same script once more with the processor slowed 4 times (a weak laptop)
        steps += [{"cpu": float(__import__("os").environ["CFT_CPU"])}, {"eval": evalfile}]
elif "--streetshots" in flags:   # the street-life files: every outfit, pose, scene, moment and body (docs/dev/street-life.md); --only=scenes:5-12 = a part
    _only = ([a[len("--only="):] for a in flags if a.startswith("--only=")] or ["outfits,back,bodies,poses,scenes,moments"])[0].split(",")
    steps = START + [{"wait": 4000}, {"eval": "(() => { %s return 1; })()" % ("const s = window.__cft.save, G = window.__cft, W = G.W; " + _calm)}, {"eval": (HERE / "streetshots.js").read_text(encoding="utf-8")}]
    for _w in _only:
        _w, _, _r = _w.partition(":")
        _a, _, _b = (_r or "0-%d" % {"outfits": 4, "back": 4, "bodies": 4, "poses": 9, "scenes": 32, "moments": 23}[_w]).partition("-")
        for _n in range(int(_a), int(_b or _a) + 1):
            steps += [{"eval": "window.__street('%s', %d)" % (_w, _n)}, {"wait": 2600 if _w != "moments" else 2200}, {"shot": "%s-%02d" % (_w, _n)}]
            if _w == "moments":
                steps += [{"wait": 4500}, {"shot": "%s-%02d-b" % (_w, _n)}]
elif "--showshots" in flags:   # the big scenes (cft-show-scenes.js): two pictures of every beat; --only=c8-wedding,c8-baby; CFT_PREF=bf = Sam is a man
    import os as _os
    _src = (HERE.parents[1] / "theme" / "assets" / "cft-show-scenes.js").read_text(encoding="utf-8")
    _ids = [x for x in __import__("re").findall(r"\n    '([\w-]+:\w+)': \{", _src)]
    _only = [q for a in flags if a.startswith("--only=") for q in a[len("--only="):].split(",")]
    steps = START + [{"wait": 4000}, {"eval": "(() => { const s = window.__cft.save, G = window.__cft, W = G.W; %s s.settings.voice = false; s.pref = '%s'; s.partner = 'sam'; return 1; })()" % (_calm.split("if (!window.__hud)")[0], _os.environ.get("CFT_PREF", "gf"))},
        {"eval": """(() => { const G = window.__cft, W = G.W, wait = ms => new Promise(r => setTimeout(r, ms));
          window.__show = async id => { G.ui.closeAll(); window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, noWhimsy: true, cine: true, cineHold: true, norender: false }); const [mid, kind] = id.split(':'), m = G.D.MISSIONS.find(q => q.id === mid);
            G.save.clock = 13; const a = W.findArea(['park', 'grass'], 3000); if (a) W.teleport(a.x, a.z, 0); await wait(900); window.__sh = { id, end: 0 }; G.cine.play({ who: m.giver, raw: m[kind], ctx: { place: '' }, vplace: '', kind, m }).then(() => { window.__sh.end = 1; });
            for (let i = 0; i < 80; i++) { await wait(80); if (G.show.now && G.show.now.beat) break; if (window.__sh.end) break; } return G.show.now ? id + ' runs' : 'NO SHOW ' + G.show.why; };
          window.__beat = async (n, k) => { const s = G.show.now; if (!s) return 'over'; for (let i = 0; i < 40 && s.at < n + 1; i++) { document.querySelector('[data-cine-root]').click(); await wait(90); } const t = s.beat && s.beat.secs ? s.beat.secs * k : 3 * k; for (let i = 0; i < 160 && s.bt < t; i++) await wait(40); return [s.id, n, +s.bt.toFixed(1), s.at]; }; return 1; })()"""}]
    for _i in _ids:
        if _only and _i.split(":")[0] not in _only: continue
        _n = len(__import__("re").findall(r"\n        \{ (?:secs|line):", _src.split("'%s': {" % _i)[1].split("\n    // =====")[0]))
        steps += [{"eval": "window.__show('%s')" % _i}]
        for _k in range(_n):
            steps += [{"eval": "window.__beat(%d, 0.3)" % _k}, {"shot": "%s-%02da" % (_i.split(":")[0], _k)}, {"eval": "window.__beat(%d, 0.85)" % _k}, {"shot": "%s-%02db" % (_i.split(":")[0], _k)}]
        steps += [{"eval": "(async () => { window.__cft.cine.skip(); await new Promise(r => setTimeout(r, 1200)); return [window.__sh, !!window.__cft.show.now, window.__cft.W.avatar.visible]; })()"}]
elif "--talkshots" in flags:   # only the two talks of --lifeshots
    steps = START + _talks("d")
elif "--lifeshots" in flags:
    steps = START + LIFESHOTS
elif "--campshots" in flags:
    steps = START + CAMPSHOTS
elif "--aimshots" in flags:
    steps = START + AIMSHOTS
elif "--fxshots" in flags:
    _only = [a[len("--only="):] for a in flags if a.startswith("--only=")]   # --only=x4,x5: just those scenes (run two halves side by side)
    steps = START + [st for i in range(0, len(FXSHOTS), 3) if not _only or FXSHOTS[i + 2]["shot"].split("-")[0] in _only[0].split(",") for st in FXSHOTS[i:i + 3]]
elif "--capeshots" in flags:
    steps = START + CAPESHOTS
elif "--gfxsetshots" in flags:
    _go = "(() => { const G = window.__cft, W = G.W; G.ui.closeAll(); G.rt.busy = false; G.save.clock = %s; const q = W.randomWalkSpot(0, 0, 10, 160, (x, z, sg) => sg.car && sg.w >= 8) || W.nearestWalk(0, 0, 200); const f = window.__gs = window.__gs || q; W.teleport(f.x, f.z, f.yaw); W.cam.yaw = f.yaw; W.cam.pitch = 0.16; G.ui.toast(''); return 'ok'; })()"
    steps = START + [{"wait": 6000}, {"eval": _go % 14}]
    for _p in ("gorgeous", "pretty", "smooth", "potato"):
        steps += [{"eval": "(() => { const G = window.__cft; G.ui.closeAll(); G.setGfx({ preset: '%s', sw: {} }); return JSON.stringify(G.W.perf()); })()" % _p}, {"wait": 2500}, {"shot": "gs-" + _p}]
    steps += [{"eval": _go % 21.5}, {"wait": 1500}, {"shot": "gs-potato-night"}, {"eval": "(() => { const G = window.__cft; G.setGfx({ preset: 'smooth', sw: {} }); return 1; })()"}, {"wait": 2000}, {"shot": "gs-smooth-night"}, {"eval": "(() => { const G = window.__cft; G.setGfx({ preset: 'gorgeous', sw: {} }); G.ui.gfxPanel(); return 1; })()"}, {"wait": 1500}, {"shot": "gs-panel"}]
elif "--scaleshots" in flags:
    steps = SCALESHOTS
elif "--fightshots" in flags:
    steps = START + FIGHTSHOTS
elif "--strikeshots" in flags:
    steps = START + STRIKESHOTS
elif "--cinemashots" in flags:   # the cinema: the street by day and night, the maps, the ticket window, the hall from every seat (CFT_GPU=1)
    _c = "(async () => { const G = window.__cft, W = G.W, U = G.ui, s = G.save, C = G.cinema, sleep = ms => new Promise(r => setTimeout(r, ms)); window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, noLuck: true, noWhimsy: true, cinema: true }); try { return JSON.stringify(await (async () => { %s })() || 1); } catch (e) { return 'ERR ' + e.stack; } })()"
    _hall = "const T = C.room.test; T.act('view'); return T.state();"
    steps = START + [{"wait": 5000}, {"eval": _c % "U.closeAll(); if (G.camp) G.camp.skipIntro(); s.clock = 13; const q = C.goal(); if (!q) return 'none'; W.teleport(q.x, q.z); await sleep(3500); const pl = G.placesOf('cinema').sort((a, b) => Math.hypot(a.pin.x - q.x, a.pin.z - q.z) - Math.hypot(b.pin.x - q.x, b.pin.z - q.z))[0], f = G.frontOf(pl); window.__pl = pl; const nx = f.wall ? f.wall.nx : 0, nz = f.wall ? f.wall.nz : 1; const x = f.x + nx * 5 + nz * 2.5, z = f.z + nz * 5 - nx * 2.5; W.teleport(x, z, Math.atan2(nx, nz)); W.cam.yaw = Math.atan2(nx, nz) - 0.35; W.cam.pitch = 0.05; W.cam.dist = 8; return [pl.name, pl.virtual, !!f.wall, C.shown().length];"},
        {"wait": 3500}, {"shot": "cin-street-day"}, {"eval": _c % "s.clock = 22; await sleep(200);"}, {"wait": 2500}, {"shot": "cin-street-night"},
        {"eval": _c % "s.clock = 13; U.fullMap(); await sleep(900);"}, {"shot": "cin-map"}, {"eval": _c % "U.closeAll(); const p = s.friends; s.friends = Object.assign(p, { jay: 1, max: 1 }); s.partner = 'sam'; await sleep(300); C.menu(window.__pl); await sleep(900);"}, {"shot": "cin-menu"},
        {"eval": _c % "U.closeAll(); const g = C.guests(); C.watch('nine', g[0], window.__pl); for (let i = 0; i < 120 && !(G.inside.on && !document.querySelector('.cft-in-cover.on')); i++) await sleep(100); await sleep(1500); return [g.map(q => q.name), C.room.test.state()];"}, {"shot": "cin-us"},
        {"wait": 4200}, {"shot": "cin-dim"}, {"eval": _c % "for (let i = 0; i < 100 && C.room.test.state().phase !== 'film'; i++) await sleep(100); await sleep(9000); return [C.room.test.state(), C.room.test.vid.currentTime];"}, {"shot": "cin-seat"},
        {"eval": _c % _hall}, {"wait": 900}, {"shot": "cin-eyes"}, {"eval": _c % _hall}, {"wait": 900}, {"shot": "cin-film"}, {"eval": _c % (_hall.replace("return", "T.act('cuddle'); T.act('corn'); await sleep(900); return"))}, {"wait": 100}, {"shot": "cin-cuddle"},
        {"eval": _c % "const T = C.room.test; T.act('leave'); await sleep(2500); return [G.inside.on, G.state(), W.myBody().parent === W.avatar, U.isOpen()];"}, {"wait": 1500}, {"shot": "cin-after"}]
elif "--magnetshots" in flags:
    steps = START + MAGNETSHOTS
elif "--foeshots" in flags:
    steps = START + FOESHOTS
elif "--storyshots" in flags:
    steps = START + STORYSHOTS
elif "--stuntshots" in flags:
    steps = START + STUNTSHOTS
elif "--cineshots" in flags:
    steps = START + CINESHOTS
elif "--chaosshots" in flags:
    steps = START + CHAOS
elif "--boroshots" in flags:
    steps = START + BOROSHOTS
elif "--shots" in flags:
    steps = START + SCENES
elif "--ground" in flags:
    steps = START + GROUND
elif "--livingshots" in flags:
    steps = START + LIVINGSHOTS
elif "--crowdposes" in flags:
    steps = START + CROWDPOSES
elif "--aerial" in flags:
    steps = START + AERIAL
elif "--addr" in flags:
    steps = ADDR
elif "--castshots" in flags:
    steps = START + CAST
elif "--crowdshots" in flags:
    steps = START + CROWD
elif "--people" in flags:
    steps = START + PEOPLE
elif "--models" in flags:
    steps = START + MODELS
elif "--worldshots" in flags:
    steps = START + WORLDSHOTS + (LANDSHOTS + KITSHOTS if "--more" in flags else [])
elif "--gfx" in flags:
    steps = START + GFX
elif "--lookshots" in flags:
    steps = START + LOOKSHOTS
elif "--long" in flags:
    steps = START + LONG
elif "--monsters" in flags:
    steps = START + MONSTERS
elif "--heroshots" in flags:
    steps = START + HERO
else:
    steps = START + [{"shot": "start"}]
    if "--combat" in flags:
        steps += script("combattest.js", "__cmbDone", "__cmbOut", 500000)
    elif "--goals" in flags:
        steps += script("goaltest.js", "__goalDone", "__goalOut", 600000)
    elif "--hero" in flags:
        steps += script("herotest.js", "__heroDone", "__heroOut", 600000)
    elif "--holes" in flags:
        steps += script("holetest.js", "__holeDone", "__holeOut", 600000)
    elif "--rpg" in flags:
        steps += script("rpgtest.js", "__rpgDone", "__rpgOut", 500000)
    elif "--boro" in flags:
        steps += script("borotest.js", "__boroDone", "__boroOut", 300000)
    elif "--chaos" in flags:
        steps += script("chaostest.js", "__chaosDone", "__chaosOut", 600000)
    elif "--camp" in flags:
        steps += script("camptest.js", "__campDone", "__campOut", 900000)
    elif "--tale" in flags:
        steps += script("taletest.js", "__taleDone", "__taleOut", 300000)
    elif "--towers" in flags:
        steps += script("towertest.js", "__towDone", "__towOut", 120000)
    elif "--city" in flags:
        steps += script("citytest.js", "__cityDone", "__cityOut", 120000)
    elif "--snag" in flags:
        steps += script("snagtest.js", "__snagDone", "__snagOut", 300000)
    elif "--payback" in flags:
        steps += script("paybacktest.js", "__payDone", "__payOut", 300000)
    elif "--folk" in flags:
        steps += script("folktest.js", "__folkDone", "__folkOut", 200000)
    elif "--home" in flags:
        steps += script("hometest.js", "__homeDone", "__homeOut", 200000)
    elif "--wild" in flags:
        steps += script("wildtest.js", "__wildDone", "__wildOut", 900000)
    elif "--rogues" in flags:
        steps += script("roguestest.js", "__roguesDone", "__roguesOut", 900000)
    elif "--story" in flags:
        steps += script("storytest.js", "__storyDone", "__storyOut", 900000)
    elif "--magnet" in flags:
        steps += script("magnettest.js", "__magnetDone", "__magnetOut", 300000)
    elif "--foes" in flags:
        steps += script("foestest.js", "__foesDone", "__foesOut", 600000)
    elif "--life" in flags:
        steps += script("lifetest.js", "__lifeDone", "__lifeOut", 300000)
    elif "--wacky" in flags:
        steps += script("wackytest.js", "__wackyDone", "__wackyOut", 900000)
    elif "--aim" in flags:
        steps += script("aimtest.js", "__aimDone", "__aimOut", 600000)
    elif "--gfxset" in flags:
        steps += script("gfxsettest.js", "__gfxDone", "__gfxOut", 300000)
    elif "--scale" in flags:
        steps += SCALETEST
    elif "--strike" in flags:
        steps += script("striketest.js", "__strikeDone", "__strikeOut", 600000)
    elif "--moves" in flags:
        steps += FIGHTCOST + script("movestest.js", "__movesDone", "__movesOut", 900000)
    elif "--fightcost" in flags:   # numbers, no tests: what the same fight costs a masher, a dodger and somebody who stands there
        steps += FIGHTCOST + [{"eval": "window.__fcOut = []; window.__fightcost().then(r => { window.__fcOut = r.lines.map(l => 'INFO ' + l); window.__fcDone = true; });"},
                              {"waitFor": "window.__fcDone === true", "timeout": 400000}, {"eval": "window.__fcOut"}]
    elif "--megacost" in flags:   # numbers, no tests: three bots fight every MEGA figment with bare hands
        steps += [{"eval": (HERE / "megacost.js").read_text(encoding="utf-8") + "\nwindow.__fcOut = []; window.__megacost().then(r => { window.__fcOut = r.lines.map(l => 'INFO ' + l); window.__fcDone = true; });"},
                  {"waitFor": "window.__fcDone === true", "timeout": 900000}, {"eval": "window.__fcOut"}]
    elif "--stunt" in flags:
        steps += script("stunttest.js", "__stuntDone", "__stuntOut", 600000)
    elif "--cine" in flags:
        steps += script("cinetest.js", "__cineDone", "__cineOut", 300000)
    elif "--balance" in flags:
        steps += script("balancetest.js", "__balDone", "__balOut", 600000)
    elif "--game" in flags:   # only gametest.js, the first part of the whole run
        steps += script("gametest.js", "__cftDone", "__cftOut", 500000)
    elif "--cinema" in flags:
        steps += script("cinematest.js", "__cinemaDone", "__cinemaOut", 300000)
    elif "--blocks" in flags:
        steps += script("blockstest.js", "__blkDone", "__blkOut", 300000)
    elif "--color" in flags:
        steps += script("colortest.js", "__colDone", "__colOut", 600000)
    elif "--house" in flags:
        steps += script("housetest.js", "__houseDone", "__houseOut", 600000)
    elif "--wreck" in flags:
        steps += script("wrecktest.js", "__wreckDone", "__wreckOut", 600000)
    elif "--build" in flags:
        steps += script("buildtest.js", "__buildDone", "__buildOut", 600000)
    else:
        if "--fun" not in flags:
            steps += script("gametest.js", "__cftDone", "__cftOut", 500000)
        steps += script("funtest.js", "__funDone", "__funOut", 500000)
        if "--fun" not in flags:
            steps += script("rpgtest.js", "__rpgDone", "__rpgOut", 500000)
            steps += script("combattest.js", "__cmbDone", "__cmbOut", 500000)
            steps += script("herotest.js", "__heroDone", "__heroOut", 600000)
            steps += script("borotest.js", "__boroDone", "__boroOut", 300000)
            steps += script("chaostest.js", "__chaosDone", "__chaosOut", 600000)
            steps += script("camptest.js", "__campDone", "__campOut", 900000)
            steps += script("wildtest.js", "__wildDone", "__wildOut", 900000)
            steps += script("magnettest.js", "__magnetDone", "__magnetOut", 300000)
            steps += script("foestest.js", "__foesDone", "__foesOut", 600000)
            steps += script("wackytest.js", "__wackyDone", "__wackyOut", 900000)
            steps += script("lifetest.js", "__lifeDone", "__lifeOut", 300000)
            steps += script("storytest.js", "__storyDone", "__storyOut", 900000)
            steps += script("roguestest.js", "__roguesDone", "__roguesOut", 900000)
            steps += script("aimtest.js", "__aimDone", "__aimOut", 600000)
            steps += FIGHTCOST + script("movestest.js", "__movesDone", "__movesOut", 900000)
            steps += script("gfxsettest.js", "__gfxDone", "__gfxOut", 300000)
            steps += script("stunttest.js", "__stuntDone", "__stuntOut", 600000)
            steps += script("cinetest.js", "__cineDone", "__cineOut", 300000)
            steps += SCALETEST
            steps += script("balancetest.js", "__balDone", "__balOut", 600000)
            steps += script("colortest.js", "__colDone", "__colOut", 600000)
            steps += script("blockstest.js", "__blkDone", "__blkOut", 300000)
            steps += script("cinematest.js", "__cinemaDone", "__cinemaOut", 300000)
            steps += script("wrecktest.js", "__wreckDone", "__wreckOut", 600000)
            steps += script("buildtest.js", "__buildDone", "__buildOut", 600000)
    steps += [{"wait": 1500}, {"shot": "after"}]

sf = out / "steps.json"
sf.write_text(json.dumps(steps), encoding="utf-8")
env = dict(__import__("os").environ, WINDOW=__import__("os").environ.get("WINDOW", "1280,800"))
r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1" % port + __import__("os").environ.get("CFT_QS", ""), str(sf), str(out)],
                   capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=3000)
fails = passes = 0
for line in r.stdout.splitlines():
    if line.startswith("[eval] ["):
        for item in json.loads(line[len("[eval] "):]):
            print(item)
            if str(item).startswith("PASS"):
                passes += 1
            elif not str(item).startswith("INFO"):
                fails += 1
    elif evalfile == "perf" and (line.startswith("[eval] ") or line.startswith("[profile") or line[:8].strip().isdigit()):
        print(line)
    elif line.startswith("[eval] ") and ("--cinemashots" in flags or "--shots" in flags or "--aerial" in flags or "--ground" in flags or "--crowdposes" in flags or "--livingshots" in flags or "--castshots" in flags or "--crowdshots" in flags or "--people" in flags or "--models" in flags or "--gfx" in flags or "--lookshots" in flags or "--fxshots" in flags or "--worldshots" in flags or "--long" in flags or "--monsters" in flags or "--heroshots" in flags or "--boroshots" in flags or "--chaosshots" in flags or "--lifeshots" in flags or "--talkshots" in flags or "--campshots" in flags or "--aimshots" in flags or "--stuntshots" in flags or "--fightshots" in flags or "--capeshots" in flags or "--strikeshots" in flags or "--scaleshots" in flags or "--gfxsetshots" in flags or "--cineshots" in flags or evalfile):
        print(line)
    elif any(k in line for k in ("EXCEPTION", "console.error", "TIMEOUT", "EVAL ERROR", "driver error")):
        print(line)
        fails += 1
print("screenshots:", out)
if "--cinemashots" in flags or "--fightcost" in flags or "--megacost" in flags or "--shots" in flags or "--aerial" in flags or "--ground" in flags or "--crowdposes" in flags or "--livingshots" in flags or "--castshots" in flags or "--crowdshots" in flags or "--people" in flags or "--models" in flags or "--gfx" in flags or "--lookshots" in flags or "--fxshots" in flags or "--worldshots" in flags or "--long" in flags or "--monsters" in flags or "--heroshots" in flags or "--boroshots" in flags or "--chaosshots" in flags or "--lifeshots" in flags or "--talkshots" in flags or "--campshots" in flags or "--aimshots" in flags or "--stuntshots" in flags or "--fightshots" in flags or "--capeshots" in flags or "--strikeshots" in flags or "--scaleshots" in flags or "--gfxsetshots" in flags or "--cineshots" in flags or evalfile:
    sys.exit(1 if fails else 0)
print("GAME TEST " + ("PASSED (%d checks)" % passes if not fails and passes else "FAILED (%d)" % fails))
sys.exit(1 if fails or not passes else 0)
