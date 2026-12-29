"""Pictures of real ponds and lakes, always from the same spots (2026-12-28). No checks: look at the pictures.

    CFT_GPU=1 [VIEWS=eye,down] [QUERY="&gfx=low"] python -I tools/live/water_shots.py fontaine[,castors,lachine] OUTDIR

The biggest water near the place is found, then: eye = standing on the shore, down = the water at your feet, along = the shore line,
high = from above, sunset / night / rain = eye again at another hour. INFO: water found, frame cost.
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

PLACES = {"fontaine": (45.52560, -73.56950), "castors": (45.49860, -73.59740), "lachine": (45.48000, -73.57400), "stlouis": (45.51720, -73.57010)}
INIT = """(async () => { const G = window.__cft, W = G.W, s = G.save; G.ui.closeAll(); window.CFT_TEST = { norender: true, calm: true }; s.m['c1-couch'] = { s: 'done', done: 1 }; s.settings.colour = false; W.teleport(0, 0); G.stepSim(1);
  for (let k = 0; k < 200; k++) { W.pumpAt(0, 0, 300); const c = W.groundCheck(0, 0, 330); if (c.subs && !c.unbuilt) break; await new Promise(r => setTimeout(r, 100)); }
  const ar = p => { let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(a / 2); };
  let best = null; for (const q of W.subsNear(0, 0, 330)) for (const w of q.water || []) { const a = ar(w.p); if (!best || a > best.a) best = { a, p: w.p, q }; } if (!best) return 'INFO no water here';
  const p = best.p; let cx = 0, cz = 0; for (let i = 0; i < p.length; i += 2) { cx += p[i]; cz += p[i + 1]; } cx /= p.length / 2; cz /= p.length / 2;
  let e = null; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, x = (p[i] + p[j]) / 2, z = (p[i + 1] + p[j + 1]) / 2, L = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]), cut = [best.q.x0, best.q.x1].some(v => Math.abs(x - v) < 1) || [best.q.z0, best.q.z1].some(v => Math.abs(z - v) < 1); const d = Math.hypot(x - cx, z - cz) + Math.min(L, 12) - Math.hypot(x, z) * 0.05; if (!cut && W.clearAt(x + (x - cx) / Math.hypot(x - cx, z - cz) * 2, z + (z - cz) / Math.hypot(x - cx, z - cz) * 2, 0.4) && (!e || d > e.d)) e = { x, z, d }; }
  if (!e) e = { x: p[0], z: p[1] }; const L = Math.hypot(e.x - cx, e.z - cz) || 1; window.__w = { x: e.x, z: e.z, ox: (e.x - cx) / L, oz: (e.z - cz) / L, cx, cz };
  let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i += 2) { const g = W.groundAt(p[i], p[i + 1]); lo = Math.min(lo, g); hi = Math.max(hi, g); }
  return 'INFO water ' + JSON.stringify({ m2: Math.round(best.a), parts: W.subsNear(0, 0, 330).reduce((n, q) => n + (q.water || []).length, 0), shoreLow: +lo.toFixed(2), shoreHigh: +hi.toFixed(2), middle: +W.groundAt(cx, cz).toFixed(2), at: [Math.round(e.x), Math.round(e.z)] }); })()"""
# name: (hour, rain, metres back from the edge, height, look: metres in over the water, look height, sideways)
VIEWS = {"eye": (15, 0, 4, 1.8, 30, 0, 0), "down": (15, 0, 1.2, 1.7, 2.6, 0, 0.5), "along": (15, 0, 1.5, 1.5, 3, 0, 14), "high": (13, 0, 14, 16, 25, 0, 0), "sunset": (19.3, 0, 4, 1.8, 30, 0, 0), "night": (23, 0, 4, 1.8, 30, 0, 0), "rain": (15, 1, 4, 1.8, 14, 0, 0)}
VIEW = """(() => { const G = window.__cft, W = G.W, w = window.__w; if (!w) return 'no water'; const [h, rain, back, up, inn, ly, side] = %s; G.ui.closeAll(); G.save.clock = h; W.wetMode = rain ? 'wet' : 'dry'; if (W.setRain) W.setRain(rain); window.CFT_TEST.norender = true;
  const ex = w.x + w.ox * back, ez = w.z + w.oz * back, lx = w.x - w.ox * inn - w.oz * side, lz = w.z - w.oz * inn + w.ox * side, g = W.groundAt(w.x, w.z); W.teleport(ex + w.ox * 9, ez + w.oz * 9); W.avatar.visible = false; G.stepSim(3);
  W.cine = { pos: { x: ex, y: Math.max(W.groundAt(ex, ez), g) + up, z: ez }, look: { x: lx, y: g + ly, z: lz } }; document.querySelectorAll('.cft-hud, .cft-top, .cft-mm, .cft-bar').forEach(e => { e.style.opacity = 0; }); window.CFT_TEST.norender = false; return 'ok'; })()"""
COST = """(async () => { const W = window.__cft.W, gl = W.renderer.getContext(), px = new Uint8Array(4), t = []; for (let i = 0; i < 12; i++) { const a = performance.now(); W.frame(0.016, { budget: 0, render: true }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } t.sort((a, b) => a - b); return 'INFO frame ' + t[5].toFixed(1) + ' ms'; })()"""


def run(name, out):
    lat, lon = PLACES[name]
    server = harness.serve(0)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    steps = [{"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
             {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Tester'; f.elements.q.value = '%s,%s'; f.requestSubmit(); return true; })()" % (lat, lon)},
             {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 180000}, {"wait": 1000},
             {"waitFor": "window.__cft.W.groundTextures === true", "timeout": 60000}, {"eval": INIT}]
    want = os.environ.get("VIEWS")
    for view, v in VIEWS.items():
        if want and view not in want.split(","):
            continue
        steps += [{"eval": VIEW % json.dumps(v)}, {"wait": 1800}, {"shot": "%s-%s" % (name, view)}] + ([{"eval": COST}] if view == "eye" else [])
    out.mkdir(parents=True, exist_ok=True)
    sf = out / ("steps-%s.json" % name)
    sf.write_text(json.dumps(steps), encoding="utf-8")
    r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1%s" % (port, os.environ.get("QUERY", "")), str(sf), str(out)],
                       capture_output=True, text=True, env=dict(os.environ, WINDOW=os.environ.get("WINDOW", "1280,720")), encoding="utf-8", errors="replace", timeout=600)
    server.shutdown()
    for line in r.stdout.splitlines():
        if "INFO" in line or any(k in line for k in ("EXCEPTION", "TIMEOUT", "ERROR", "driver error", "shader", "no water")):
            print(name, line[:600])


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[2]).resolve()
    for n in sys.argv[1].split(","):
        run(n, out)
    print("pictures:", out)
