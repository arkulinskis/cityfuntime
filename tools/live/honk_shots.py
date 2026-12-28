"""The live goose on #landing (theme/assets/cft-honk.js) on its own, without Anvil: its first picture and a look at every trick.

    CFT_GPU=1 python -I tools/live/honk_shots.py OUTDIR first            -> wide.png, tall.png (then: landing_pack.py OUTDIR goose)
    CFT_GPU=1 python -I tools/live/honk_shots.py OUTDIR word,tree,...    -> NAME00.jpg... every 1/6 s of a trick (PHONE=1: the phone's)
    python -I tools/live/honk_shots.py - serve                           -> just the page, on http://127.0.0.1:8773/
"""
import json
import os
import pathlib
import subprocess
import sys
import threading
import urllib.parse

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness  # noqa: E402

PHONE = bool(os.environ.get("PHONE"))
out = pathlib.Path(sys.argv[1]).resolve()
what = sys.argv[2].split(",")
w, h = (390, 460) if PHONE else (1440, 760)
PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><link rel=stylesheet href="_/theme/theme.css"><link rel=stylesheet href="_/theme/app.css"><body class="ui" style="margin:0"><div class="page-landing"><section class="lp-hero" style="width:%dpx;height:%dpx;min-height:0;display:grid"><picture><img class="land-art" src="_/theme/%s"></picture>
<div class="land-copy"><h1>There's a giant goose on your street.</h1></div></section></div><script src="_/theme/three.min.js"></script><script src="_/theme/three-gltf.js"></script><script src="_/theme/cft-honk.js"></script>
<script>window.said = []; window.H = CFTHonk.mount(document.querySelector('.lp-hero'), {manual: %s, view: %s, still: 0.1, say: (x, y, t) => said.push([Math.round(x), Math.round(y), t]), snack: () => ({at: () => ({x: 900, y: 700}), eat() {}})});
window.save = (cv, n, t) => new Promise(r => cv.toBlob(b => fetch('/_/save?name=' + n, {method: 'POST', body: b}).then(r), t || 'image/jpeg', .92));</script>"""


class Handler(harness.Handler):
    def do_GET(self):
        if self.path.split("?")[0] in ("/", "/index.html"):
            live = "serve" in what
            return self.send(200, "text/html; charset=utf-8", (PAGE % (w, h, "land-goose-tall.webp" if PHONE else "land-goose.webp", "false" if live else "true", "null" if live else json.dumps("tall" if PHONE else "wide"))).encode())
        return super().do_GET()

    def do_POST(self):
        f = out / pathlib.Path(urllib.parse.unquote(self.path.split("name=", 1)[-1])).name
        f.write_bytes(self.rfile.read(int(self.headers["Content-Length"])))
        self.send(204, "text/plain", b"")


server = harness.http.server.ThreadingHTTPServer(("127.0.0.1", 8773 if "serve" in what else 0), Handler)
if "serve" in what:
    server.serve_forever()
out.mkdir(parents=True, exist_ok=True)
threading.Thread(target=server.serve_forever, daemon=True).start()
FIRST = """(async () => { const D = H.debug(), hero = document.querySelector('.lp-hero'), c = document.querySelector('.land-live'); D.C.k = 0;
  for (const [n, x, y] of [['wide', 2000, 850], ['tall', 900, 1057]]) { hero.style.width = x + 'px'; hero.style.height = y + 'px'; D.R.setPixelRatio(1); D.R.setSize(x * 2, y * 2, false); D.C.W = x; D.C.H = y; SHADE; await 0; D.draw(); await save(c, n + '.png', 'image/png'); } return D.R.info.render.triangles; })()"""
TRICK = """(async () => { const D = H.debug(), c = document.querySelector('.land-live'), mv = %s; for (let i = 0; i < 90; i++) D.tick(1 / 60); if (mv === 'honk') D.honk(); else if (mv !== 'life') D.run(mv);
  D.G.yawTo = D.G.yaw = .6; for (let i = 0; i < 36; i++) { for (let k = 0; k < 10; k++) D.tick(1 / 60); D.draw(); const s = document.createElement('canvas'); s.width = %d; s.height = %d; const g = s.getContext('2d'); g.drawImage(c, 0, 0, s.width, s.height); g.fillStyle = '#fff'; g.font = '700 22px sans-serif'; const z = s.width / D.C.W; for (const w of D.words) { const r = w.getBoundingClientRect(); g.fillText(w.textContent, r.left * z, (r.top + r.height * .7) * z); } if (said.length) { const q = said.pop(); said.length = 0; g.fillStyle = '#ffd21f'; g.fillText(q[2], q[0] * z, q[1] * z); } await save(s, mv + String(i).padStart(2, '0') + '.jpg'); } return JSON.stringify(D.words.map(w => [w.textContent, w.getBoundingClientRect().toJSON()])).slice(0, 300); })()"""
steps = [{"waitFor": "window.H && H.debug().alive", "timeout": 30000}]
for t in what:
    if t == "first":
        steps.append({"eval": FIRST.replace("SHADE", "D.shade(0, n)")})
    else:
        steps += [{"eval": "location.reload()"}, {"wait": 600}, {"waitFor": "window.H && H.debug().alive", "timeout": 30000}, {"eval": TRICK % (json.dumps(t), 300 if PHONE else 640, 354 if PHONE else 338)}]
sf = out / "steps.json"
sf.write_text(json.dumps(steps), encoding="utf-8")
r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/" % server.server_address[1], str(sf), str(out / ("_chrome" + "".join(what)[:20]))],
                   capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=115, env=dict(os.environ, WINDOW="1500,900", **({"CFT_NARROW": "390,844"} if PHONE else {})))
print("\n".join(x[:900] for x in r.stdout.splitlines() if any(k in x for k in ("[eval]", "EXCEPTION", "console.", "TIMEOUT", "driver error", "log.error"))))
