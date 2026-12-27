"""Takes the landing page's pictures from the running game: stills, short clips and the cut-out hero and monsters.

    CFT_GPU=1 python -I tools/live/landing_shots.py JOB.js OUTDIR [lat,lon]      (PART=... = only that part of a job)

JOB.js runs in the page after landingshots.js (window.LS); what it saves lands in OUTDIR. Jobs: tools/live/landing/*.js.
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

job, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]).resolve()
out.mkdir(parents=True, exist_ok=True)


class Handler(harness.Handler):
    def do_POST(self):
        name = urllib.parse.unquote(self.path.split("name=", 1)[-1])
        f = (out / name).resolve()
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if out in f.parents:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(body)
        self.send(204, "text/plain", b"")


server = harness.http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
place = "f.querySelector('.cft-place[data-p=\"0\"]').click();"
if len(sys.argv) > 3:
    place = "f.elements.q.value = %s; f.requestSubmit();" % json.dumps(sys.argv[3])
steps = [
    {"waitFor": "document.querySelector('.cft-start-form')", "timeout": 60000},
    {"eval": "(() => { const f = document.querySelector('.cft-start-form'); f.elements.name.value = 'Alex'; %s return true; })()" % place},
    {"waitFor": "window.__cft && window.__cft.state() === 'play'", "timeout": 120000},
    {"wait": 1500},
    {"eval": (HERE / "landingshots.js").read_text(encoding="utf-8")},
    {"eval": "(async () => { const PART = %s, {G, W, F, s, p, THREE, D, wait} = LS;\n" % json.dumps(os.environ.get("PART", "")) + job.read_text(encoding="utf-8") + "\n})()"},
]
sf = out / (job.stem + os.environ.get("PART", "").replace(",", "") + ".steps.json")
sf.write_text(json.dumps(steps), encoding="utf-8")
env = dict(os.environ, WINDOW=os.environ.get("WINDOW", "1920,1167"))
r = subprocess.run(["node", str(HERE / "gldrive.mjs"), "http://127.0.0.1:%d/?fresh=1&music=0&nointro=1&noperf=1" % server.server_address[1], str(sf), str(out / ("_" + job.stem + os.environ.get("PART", "").replace(",", "")))],
                   capture_output=True, text=True, env=env, encoding="utf-8", errors="replace", timeout=560)
for line in r.stdout.splitlines():
    if any(k in line for k in ("[eval]", "EXCEPTION", "console.error", "TIMEOUT", "driver error")):
        print(line[:3000])
