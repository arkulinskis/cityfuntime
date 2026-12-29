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
  if (window.__cft.color) window.__cft.color.apply('snap');
  const A = W.waters, subs = W.subsNear(0, 0, 330), wet = (x, z) => subs.some(q => A.at(q, x, z)); let B = null; for (const b of A.bodies) if (b.pieces.some(p => subs.includes(p.s)) && (!B || b.area > B.area)) B = b; if (!B) return 'INFO no water here';
  let e = null; for (const q of B.pieces) if (subs.includes(q.s)) A.shoreLine(q, (x1, z1, x2, z2, nx, nz, L) => { const x = (x1 + x2) / 2, z = (z1 + z2) / 2; if (L < 1.5 || !W.clearAt(x - nx * 1.5, z - nz * 1.5, 0.5) || !W.clearAt(x - nx * 4, z - nz * 4, 0.5)) return; let o = 0; while (o < 60 && wet(x + nx * (o + 1), z + nz * (o + 1))) o++; const sc = o + Math.min(L, 8) - Math.hypot(x, z) * 0.06; if (!e || sc > e.sc) e = { x, z, nx, nz, o, sc }; });
  if (!e) return 'INFO no clear shore'; window.__w = { x: e.x, z: e.z, ox: -e.nx, oz: -e.nz };
  const st = document.createElement('style'); st.textContent = '* { visibility: hidden !important; } canvas.shot-world { visibility: visible !important; }'; document.head.append(st); W.renderer.domElement.classList.add('shot-world');
  let pts = 0, dry = [], seam = []; for (const q of B.pieces) for (let x = q.x0; x < q.x1; x += 2.5) for (let z = q.z0; z < q.z1; z += 2.5) if (A.at(q.s, x, z) === q) { pts++; if (W.groundAt(x, z) > A.level(B) + 0.06) dry.push([Math.round(x), Math.round(z), +(W.groundAt(x, z) - A.level(B)).toFixed(1)]); }
  for (const q of B.pieces) A.shoreLine(q, (x1, z1, x2, z2, nx, nz, L) => { if (wet(x1 / 2 + x2 / 2 - nx * 2, z1 / 2 + z2 / 2 - nz * 2) && L > 2) seam.push([x1, z1, x2, z2, q.s.x0, q.s.x1, q.s.z0, q.s.z1].map(v => +v.toFixed(1))); });   // land inside the water, and shores with water on both sides: both should be 0
  return 'INFO water ' + JSON.stringify({ pts, dry: dry.length, dryAt: dry.slice(0, 3), seam: seam.length, seamAt: seam.slice(0, 3), m2: Math.round(B.area), pieces: B.pieces.length, level: +(A.level(B) || 0).toFixed(2), falls: !!B.falls, across: e.o, at: [Math.round(e.x), Math.round(e.z)] }); })()"""
# name: (hour, rain, metres back from the edge, height, look: metres in over the water, look height, sideways)
VIEWS = {"eye": (15, 0, 4, 1.8, 30, 0, 0), "down": (15, 0, 1.2, 1.7, 2.6, 0, 0.5), "along": (15, 0, 1.5, 1.5, 3, 0, 14), "high": (13, 0, 14, 16, 25, 0, 0), "sunset": (19.3, 0, 4, 1.8, 30, 0, 0), "night": (23, 0, 4, 1.8, 30, 0, 0), "rain": (15, 1, 4, 1.8, 14, 0, 0)}
VIEW = """(() => { const G = window.__cft, W = G.W, w = window.__w; if (!w) return 'no water'; const [h, rain, back, up, inn, ly, side] = %s; G.ui.closeAll(); G.save.clock = h; W.wetMode = rain ? 'wet' : 'dry'; if (W.setRain) W.setRain(rain); window.CFT_TEST.norender = true;
  const ex = w.x + w.ox * back, ez = w.z + w.oz * back, lx = w.x - w.ox * inn - w.oz * side, lz = w.z - w.oz * inn + w.ox * side, g = W.groundAt(w.x, w.z); W.teleport(ex + w.ox * 9, ez + w.oz * 9); W.avatar.visible = false; G.stepSim(3);
  W.cine = { pos: { x: ex, y: Math.max(W.groundAt(ex, ez), g) + up, z: ez }, look: { x: lx, y: g + ly, z: lz } }; window.CFT_TEST.norender = false; return 'ok'; })()"""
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
