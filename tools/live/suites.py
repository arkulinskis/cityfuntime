"""Every test suite that plays the game, in one table: tools/live/game_test.py runs `--<name>`, tools/quick.py --release runs all with
release = True, doc_check.py complains when a tools/live/*test.js is in neither SUITES nor BY_HAND. (2026-12-30: this was an elif chain
in game_test.py plus a list in quick.py, and a new test had to be added to both.)

name: (script, the flag it sets when done, the list it leaves its PASS / FAIL lines in, longest wait in ms, part of a release)
"""
SUITES = {
    # name        script              done flag          output list       wait     release
    "game":      ("gametest.js",      "__cftDone",       "__cftOut",       500000,  True),
    "fun":       ("funtest.js",       "__funDone",       "__funOut",       500000,  True),
    "rpg":       ("rpgtest.js",       "__rpgDone",       "__rpgOut",       500000,  True),
    "combat":    ("combattest.js",    "__cmbDone",       "__cmbOut",       500000,  True),
    "hero":      ("herotest.js",      "__heroDone",      "__heroOut",      600000,  True),
    "boro":      ("borotest.js",      "__boroDone",      "__boroOut",      300000,  True),
    "chaos":     ("chaostest.js",     "__chaosDone",     "__chaosOut",     600000,  True),
    "camp":      ("camptest.js",      "__campDone",      "__campOut",      900000,  True),
    "wild":      ("wildtest.js",      "__wildDone",      "__wildOut",      900000,  True),
    "magnet":    ("magnettest.js",    "__magnetDone",    "__magnetOut",    300000,  True),
    "foes":      ("foestest.js",      "__foesDone",      "__foesOut",      600000,  True),
    "wacky":     ("wackytest.js",     "__wackyDone",     "__wackyOut",     1500000,  True),
    "life":      ("lifetest.js",      "__lifeDone",      "__lifeOut",      300000,  True),
    "story":     ("storytest.js",     "__storyDone",     "__storyOut",     900000,  True),
    "rogues":    ("roguestest.js",    "__roguesDone",    "__roguesOut",    900000,  True),
    "aim":       ("aimtest.js",       "__aimDone",       "__aimOut",       600000,  True),
    "moves":     ("movestest.js",     "__movesDone",     "__movesOut",     900000,  True),
    "learn":     ("learntest.js",    "__learnDone",     "__learnOut",     120000,  True),
    "gfxset":    ("gfxsettest.js",    "__gfxDone",       "__gfxOut",       300000,  True),
    "stunt":     ("stunttest.js",     "__stuntDone",     "__stuntOut",     600000,  True),
    "cine":      ("cinetest.js",      "__cineDone",      "__cineOut",      300000,  True),
    "scale":     ("scaletest.js",     None,              None,             0,       True),   # its own steps: SCALETEST in game_test.py
    "balance":   ("balancetest.js",   "__balDone",       "__balOut",       600000,  True),
    "color":     ("colortest.js",     "__colDone",       "__colOut",       600000,  True),
    "blocks":    ("blockstest.js",    "__blkDone",       "__blkOut",       300000,  True),
    "cinema":    ("cinematest.js",    "__cinemaDone",    "__cinemaOut",    300000,  True),
    "wreck":     ("wrecktest.js",     "__wreckDone",     "__wreckOut",     600000,  True),
    "build":     ("buildtest.js",     "__buildDone",     "__buildOut",     600000,  True),
    "goals":     ("goaltest.js",      "__goalDone",      "__goalOut",      600000,  True),
    "holes":     ("holetest.js",      "__holeDone",      "__holeOut",      600000,  True),
    "tale":      ("taletest.js",      "__taleDone",      "__taleOut",      300000,  True),
    "snag":      ("snagtest.js",      "__snagDone",      "__snagOut",      300000,  True),
    "payback":   ("paybacktest.js",   "__payDone",       "__payOut",       300000,  True),
    "folk":      ("folktest.js",      "__folkDone",      "__folkOut",      200000,  True),
    "traffic":   ("traffictest.js",   "__trafficDone",   "__trafficOut",   200000,  True),
    "home":      ("hometest.js",      "__homeDone",      "__homeOut",      200000,  True),
    "house":     ("housetest.js",     "__houseDone",     "__houseOut",     600000,  True),
    "strike":    ("striketest.js",    "__strikeDone",    "__strikeOut",    600000,  True),
    "towers":    ("towertest.js",     "__towDone",       "__towOut",       120000,  False),
    "city":      ("citytest.js",      "__cityDone",      "__cityOut",      120000,  False),
    "doing":    ("doingtest.js", "__doingDone", "__doingOut", 300000, True),
    "family":   ("familytest.js", "__familyDone", "__familyOut", 300000, True),
    "grudge":   ("grudgetest.js", "__grudgeDone", "__grudgeOut", 300000, True),
    "club":     ("clubtest.js", "__clubDone", "__clubOut", 300000, True),
    "taxman":   ("taxmantest.js", "__taxmanDone", "__taxmanOut", 600000, True),
    "encore":   ("encoretest.js", "__encoreDone", "__encoreOut", 900000, True),
    "rubble":   ("rubbletest.js", "__rubbleDone", "__rubbleOut", 300000, True),
    "rest":     ("resttest.js", "__restDone", "__restOut", 300000, True),
    "bank":     ("banktest.js", "__bankDone", "__bankOut", 300000, True),
    "villains": ("villainstest.js", "__villainsDone", "__villainsOut", 300000, True),
    "tower":    ("thetowertest.js", "__towerDone", "__towerOut", 300000, True),
    "parade":   ("paradetest.js", "__paradeDone", "__paradeOut", 300000, True),
    "outfits":  ("outfitstest.js", "__outfitsDone", "__outfitsOut", 300000, True),
    # new suites go here (tools/new_part.py)
}
BY_HAND = {"bridgetest.js": "tools/live/bridge_shots.py", "upaimtest.js": "game_test.py --eval tools/live/upaimtest.js"}
