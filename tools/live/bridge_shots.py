"""Pictures and numbers of bridges and tunnels at real places (2026-12-28). No checks: look at the pictures.

    CFT_GPU=1 [QUERY="&gfx=low"] [VIEWS=a,b] [BRIDGE_EVAL=file.js] python -I tools/live/bridge_shots.py PLACE[,PLACE] OUTDIR      places: see PLACES below (all = every one, one browser at a time)

Each view: the player stands at `at`, a free camera looks from `eye` (east, up, south in metres from the place; up is from the
ground under the eye, or with "abs" from the ground at the place) to `to`. A view whose eye is (x, z, "bridge" / "tunnel" / "ground")
puts you there with the game's own camera, looking at (x, z). INFO lines: build time, draw calls, triangles.
"""
import json
import os
import pathlib
import subprocess
import sys
import threading

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness  # noqa: E402

# name: (lat, lon, [(view, eye (x, up, z), look (x, up, z)), ...])
PLACES = {
    "decarie": (45.48728, -73.63745, [("high", (-60, 45, 60), (0, 0, 0)), ("street", (-22, 2.2, -28), (15, 1, 0)), ("trench", (-55, 2.5, -45), (0, 1, 0))]),
    "stjacques": (45.47127, -73.60650, [("high", (-90, 50, 70), (0, 0, 0)), ("under", (-55, 2.5, -20), (10, 4, 5)), ("on", (-60, 9, 60), (20, 3, -20)), ("mouth", (-56, 7, 38), (-26, 0, 31)), ("mouth2", (8, 8, 22), (-26, 0, 31)), ("top", (-26, 34, 50), (-26, 0, 30))]),
    "turcot": (45.46757, -73.59797, [("high", (-110, 70, 90), (0, 0, 0)), ("under", (30, 2.5, 25), (-20, 5, -20)), ("side", (70, 8, 60), (-10, 4, -10)), ("end", (12, 24, 160), (-10, 15, 143)), ("bank", (30, 18, 92), (7, 14, 80))]),
    "vanhorne": (45.53003, -73.59999, [("high", (-80, 45, 80), (0, 3, 0)), ("under", (-22, 2.2, -30), (6, 4, 8)), ("on", (30, 12, -25), (-60, 5, 40)), ("rails", (-118, 2.2, 105), (-150, 3, 170)), ("end", (-190, 6, 200), (-120, 4, 120))]),
    "jcartier": (45.52400, -73.54960, [("high", (-120, 60, 100), (0, 8, 0)), ("under", (30, 2.2, 30), (-30, 8, -30)), ("side", (-60, 4, 70), (30, 10, -20)), ("deck", (0, 0, "bridge"), (100, 60)), ("below", (-24, 4, "ground"), (10, 20))]),
    "atwater": (45.47765, -73.57580, [("high", (-60, 55, 150), (0, 0, 0)), ("mouth", (75, 3, 105), (45, -2, 65)), ("close", (72, 5, 101), (62, -4, 88)), ("north", (-90, 3, -105), (-60, -2, -75)), ("inside", (0, 0, "tunnel"), (60, 80)), ("above", (0, 40, "ground"), (45, 65))]),
    "rail": (45.47573, -73.58756, [("high", (-60, 35, 50), (0, 0, 0)), ("street", (32, 2.2, 22), (-10, 0, -8)), ("inside", (0, 0, "tunnel"), (30, 22)), ("above", (5, -14, "ground"), (0, 0))]),
    "villemarie": (45.50627, -73.55909, [("high", (90, 60, 70), (0, 0, 0)), ("mouth", (45, 3, -38), (-10, 0, 10))]),
    "alma": (48.86400, 2.30100, [("high", (120, 50, 60), (0, 0, -20)), ("mouth", (150, 3, -52), (100, -1, -48))]),
    "parc": (45.52800, -73.60640, [("high", (-60, 45, 70), (0, 0, 0)), ("street", (40, 2.5, 32), (0, 0, 0))]),
}

INIT = """(async () => { const G = window.__cft, W = G.W, s = G.save; G.ui.closeAll(); window.CFT_TEST = { norender: true, calm: true }; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.settings.colour = false; if (G.color) G.color.apply('snap');
  const t0 = performance.now(); let c; W.teleport(0, 0); G.stepSim(1);
  for (let k = 0; k < 200; k++) { W.pumpAt(0, 0, 300); c = W.groundCheck(0, 0, 420); if (c.subs && !c.unbuilt) break; await new Promise(r => setTimeout(r, 100)); }
  return 'INFO ready ' + JSON.stringify({ wait: Math.round(performance.now() - t0), builds: W.stats.builds, buildMs: Math.round(W.stats.buildMs), errors: c.errors, fallback: c.fallback, step: c.maxStep }); })()"""
VIEW = """(() => { const G = window.__cft, W = G.W, e = %s, l = %s, gy = W.groundAt(0, 0), eg = W.groundAt(e[0], e[2]); G.ui.closeAll(); G.stepSim(2); W.cine = { pos: { x: e[0], y: eg + e[1], z: e[2] }, look: { x: l[0], y: W.groundAt(l[0], l[2]) + l[1], z: l[2] }, fov: 62 }; window.CFT_TEST.norender = false; const h = document.querySelector('.cft-hud'); if (h) h.style.display = 'none'; return 'ok'; })()"""
WALK = """(() => { const G = window.__cft, W = G.W, p = W.player, a = %s, l = %s; W.cine = null; G.ui.closeAll(); window.CFT_TEST.norender = true;
  const L = W.levels, rs = L.lifts.filter(r => !r.flat && (a[2] === 'tunnel' ? r.tu : !r.tu)); let best = null, bd = 1e9; for (const r of rs) { const [s, d] = L.where(r, a[0], a[1]); if (d < bd) { bd = d; best = [r, s]; } }
  const q = a[2] === 'ground' || !best ? [a[0], a[1]] : L.at(best[0], best[1]), y = a[2] === 'ground' || !best ? W.groundAt(a[0], a[1]) : L.y(best[0], q[0], q[1]);
  W.teleport(q[0], q[1]); p.pos.y = y + 0.1; p.vy = 0; p.grounded = true; const d = Math.hypot(l[0] - q[0], l[1] - q[1]) || 1, ux = (l[0] - q[0]) / d, uz = (l[1] - q[1]) / d; W.cam.yaw = Math.atan2(-ux, -uz); W.cam.pitch = 0.16; W.cam.dist = W.cam.cur = 6; p.face = Math.atan2(-ux, -uz); G.stepSim(60); G.ui.closeAll(); window.CFT_TEST.norender = false;
  return 'INFO stands ' + JSON.stringify({ x: +p.pos.x.toFixed(1), z: +p.pos.z.toFixed(1), y: +p.pos.y.toFixed(2), wanted: +y.toFixed(2), ground: +W.groundAt(p.pos.x, p.pos.z).toFixed(2), cam: +W.camera.position.y.toFixed(2) }); })()"""
STAT = """(() => { const r = window.__cft.W.renderer; return 'INFO %s calls ' + (window.__cft.W.drawInfo ? JSON.stringify(window.__cft.W.drawInfo()) : r && r.info ? r.info.render.calls + ' tris ' + r.info.render.triangles : '?'); })()"""


def run(name, out):
    lat, lon, views = PLACES[name]
    server = harness.serve(0)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '%s,%s'; f.requestSubmit(); return true; })()" % (lat, lon)},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000}, {"wait": 1500},
             {"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}, {"eval": INIT}]
    extra = os.environ.get("BRIDGE_EVAL")   # a file of JS to run once the place is built: prints what it returns
    if extra:
        steps.append({"eval": pathlib.Path(extra).read_text(encoding="utf-8")})
    want = os.environ.get("VIEWS")
    for view, eye, to in views:
        if want and view not in want.split(","):
            continue
        steps += [{"eval": (WALK if len(eye) == 3 and isinstance(eye[2], str) else VIEW) % (json.dumps(eye), json.dumps(to))}, {"wait": 2500}, {"eval": STAT % view}, {"shot": "%s-%s" % (name, view)}]
    d = out / name
    d.mkdir(parents=True, exist_ok=True)
    sf = d / "steps.json"
    sf.write_text(json.dumps(steps), encoding="utf-8")
    env = dict(os.environ, WINDOW=os.environ.get("WINDOW", "1280,720"))
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (port, os.environ.get("QUERY", "")), str(sf), str(d)],
                       capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=900)
    server.shutdown()
    for line in r.stdout.splitlines():
        if line.startswith("[eval] ") and line != "[eval] ok" and line != "[eval] true" or any(k in line for k in ("EXCEPTION", "TIMEOUT", "EVAL ERROR", "driver error")):
            print(name, line)


if __name__ == "__main__":
    names, out = sys.argv[1], pathlib.Path(sys.argv[2]).resolve()
    for n in (PLACES if names == "all" else names.split(",")):
        run(n, out)
    print("pictures:", out)
