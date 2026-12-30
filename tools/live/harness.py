"""A tiny local page that runs the 3D game straight from theme/assets, without Anvil: for the game tests and screenshots.

    python -I tools/live/harness.py [PORT]        (default 8772; Ctrl+C to stop)   ->  http://localhost:8772/

The page loads app.css, ark-music.js and cft-kit.js like the real app, lists the engine files as <meta name="cft-asset">
tags and mounts the game full screen (CFT.mountGame). The server side is faked in the page: a guest (no account), a
map-backup stub that remembers which tiles it was asked to keep. Map tiles come from the real services, so it needs
internet. tools/live/game_test.py starts this by itself. ?wiki=1 shows Admin > Balance (cft-wiki.js) instead of the game.
"""
import http.server
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
ASSETS = ROOT / "theme" / "assets"
ENGINE = ["three.min.js", "cft-volume.js", "cft-water.js", "cft-post.js", "cft-gfx.js", "cft-air.js", "cft-drift.js", "cft-bits.js", "cft-looks.js", "cft-faces.js", "cft-hair.js", "cft-cape.js", "three-gltf.js", "cft-content.js", "cft-story-data.js", "cft-rogues-data.js", "cft-payback-data.js", "cft-tale-data.js", "cft-blocks-data.js", "cft-street-lines.js", "cft-tiles.js", "cft-addr.js", "cft-levels.js", "cft-streets.js", "cft-street-acts.js", "cft-crowd.js", "cft-motion.js", "cft-street-outfits.js", "cft-trees.js", "cft-strike.js", "cft-ground.js", "cft-figures.js", "cft-world.js", "cft-ui.js", "cft-fun.js", "cft-rpg.js", "cft-hero.js", "cft-chaos.js", "cft-camp.js", "cft-wild.js", "cft-roofs.js", "cft-jokevo.js", "cft-jokes.js", "cft-finder.js", "cft-snag-more.js", "cft-snag.js", "cft-npcvo.js", "cft-voices.js", "cft-city.js", "cft-moves.js", "cft-foes.js", "cft-wacky.js", "cft-aim.js", "cft-blocks.js", "cft-color.js", "cft-story.js", "cft-payback.js", "cft-focus.js", "cft-partner.js", "cft-super.js", "cft-street-moments.js", "cft-rogues.js", "cft-surprise.js", "cft-inside.js", "cft-cinema.js", "cft-home.js", "cft-tale.js", "cft-life.js", "cft-stunt.js", "cft-wreck.js", "cft-house.js", "cft-build.js", "cft-babies.js", "cft-vo.js", "cft-talevo.js", "cft-show-scenes.js", "cft-show.js", "cft-cine.js", "cft-dance.js", "cft-learn.js", "cft-debug.js", "cft-game.js"]
LOCAL_MODELS = pathlib.Path(os.environ["CFT_LOCAL_MODELS"]).resolve() if os.environ.get("CFT_LOCAL_MODELS") else None
VOICES = ROOT.parent / "APP_MAKER" / "media" / "public"   # clips recorded on this PC (tools/voice_missions.py) play here before they are uploaded
TYPES = {".mp3": "audio/mpeg", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg"}

PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>City Fun Time: game harness</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="_/theme/app.css?v=%(v)s">
%(metas)s
<style>html, body { margin: 0; height: 100%%; }</style>
</head><body class="ui">
<div class="cft-host"><div class="cft-root" id="root"><div class="cft-loading"><div class="cft-spin">🏙️</div><p>Getting the city ready...</p></div></div></div>
<script src="_/theme/ark-music.js?v=%(v)s"></script>
<script src="_/theme/cft-kit.js?v=%(v)s"></script>
<script>
  // the pretend server: what client_code/cft.py + server_code would answer
  window.HARNESS = { archived: [], calls: [] };%(models)s%(voices)s
  window.CFT_HOST = { call: function (fn, argsJson) {
    var args = JSON.parse(argsJson || '[]'); window.HARNESS.calls.push(fn);
    if (fn === 'tile_archive') { window.HARNESS.archived = window.HARNESS.archived.concat(args[0]); return JSON.stringify({ result: { have: args[0], full: false } }); }
    if (fn === 'tile_backup') return JSON.stringify({ result: { found: false } });
    // Admin > Balance (cft-wiki.js): the published values live in the page
    if (fn === 'get_balance') return JSON.stringify({ result: { values: window.HARNESS.balance || {} } });
    if (fn === 'admin_balance_get') return JSON.stringify({ result: { values: window.HARNESS.balance || {}, updated: window.HARNESS.balUpdated || null, by: 'Harness', history: window.HARNESS.balHistory || [] } });
    if (fn === 'admin_balance_save') { window.HARNESS.balHistory = [{ i: 0, updated: window.HARNESS.balUpdated, by: 'Harness', n: Object.keys(window.HARNESS.balance || {}).length }]; window.HARNESS.balance = args[0]; window.HARNESS.balUpdated = new Date().toISOString(); return JSON.stringify({ result: { ok: true, values: args[0], updated: window.HARNESS.balUpdated } }); }
    return JSON.stringify({ result: { ok: true } });
  } };
  if (/[?&]learn=1/.test(location.search)) window.CFT_LEARN_HOST = location.origin;
  if (/[?&]music=0/.test(location.search) && window.ArkMusic) window.ArkMusic.enabled(false);
  if (/[?&]fresh=1/.test(location.search)) localStorage.removeItem('cityfuntime.save.guest');
  if (/[?&]wiki=1/.test(location.search)) { document.querySelector('.cft-host').className = 'ui-wrap'; window.CFT_WIKI = CFT.mountWiki(document.getElementById('root')); }   // Admin > Balance on its own
  else window.CFT_GAME_CTL = CFT.mountGame(document.getElementById('root'), { exit: function () { document.title = 'exited'; }, reload: function () { location.reload(); } });
</script>
</body></html>
"""


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):   # a pretend course app for cft-learn.js: ?learn=1 points the game here (the real one: PlayAlong.py in innovationlead)
        import json, time
        q, p = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}"), self.path.rsplit("/", 1)[-1]
        L = Handler.lessons = getattr(Handler, "lessons", {"t": 0, "gone": False})
        if p == "start": L.update(t=time.time(), gone=False); r = {"ok": True, "code": "ABCD-2345", "secret": "s" * 43, "page": "?blank=1#connect/ABCD2345", "minutes": 15}
        elif p == "claim": r = {"ok": True, "status": "ready", "key": "k" * 43} if time.time() - L["t"] > 2 else {"ok": True, "status": "waiting"}
        elif L["gone"] or q.get("key") != "k" * 43: r = {"ok": False, "why": "key", "error": "This game isn't connected any more. Connect it again."}
        elif p == "leave": L["gone"] = True; r = {"ok": True}
        elif p == "lessons": r = {"ok": True, "course": "innovationlead", "name": "Pat", "access": "everyone", "groups": ["The role", "Leading deals", "Le rôle"],
             "lessons": [{"id": i, "group": g, "title": t, "lang": l, "secs": 12, "open": i != "c"} for i, g, t, l in (("a", 0, "The whole job in one sitting", "en"), ("b", 0, "Three hats", "en"), ("c", 1, "Locked", "en"), ("f", 2, "Le poste au complet", "fr"))]}
        else: r = {"ok": True, "id": q["id"], "title": q["id"], "group": "The role", "lang": "en", "secs": 12, "url": "http://%s/_/learn.wav?%s" % (self.headers["Host"], q["id"]),
             "says": [[300, "The job is three hats worn on every deal."], [3000, "Win it, shape its value, and hand over something that can really be built by the people who come after you."], [6000, "Wearing only the first hat is the most common failure of all."], [9000, "Expect to be asked for numbers."]]}
        return self.send(200, "application/json; charset=utf-8", json.dumps(r).encode())

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/_/progress":   # CFT_PROGRESS=<file>: a test's checks as they happen (a hung or crashed page still leaves a trail)
            if os.environ.get("CFT_PROGRESS"):
                import urllib.parse
                with open(os.environ["CFT_PROGRESS"], "a", encoding="utf-8") as fh:
                    fh.write(urllib.parse.unquote(self.path.split("m=", 1)[-1]) + "\n")
            return self.send(204, "text/plain", b"")
        if path == "/_/learn.wav":   # twelve seconds of a quiet tone, seekable
            import math, re, struct
            n = 12 * 8000; b = b"RIFF" + struct.pack("<I", 36 + n) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 8000, 8000, 1, 8) + b"data" + struct.pack("<I", n) + bytes(int(128 + 9 * math.sin(i / 8)) for i in range(n))
            m = re.match(r"bytes=(\d+)-(\d*)", self.headers.get("Range") or ""); a = int(m[1]) if m else 0; z = min(int(m[2]) if m and m[2] else len(b) - 1, len(b) - 1)
            self.send_response(206 if m else 200); self.send_header("Content-Type", "audio/wav"); self.send_header("Accept-Ranges", "bytes"); self.send_header("Content-Length", str(z - a + 1))
            if m: self.send_header("Content-Range", "bytes %d-%d/%d" % (a, z, len(b)))
            self.end_headers(); self.wfile.write(b[a:z + 1]); return
        if path in ("/", "/index.html") and "blank=1" in self.path:
            return self.send(200, "text/html", b"<title>the course</title>")
        if path in ("/", "/index.html"):
            v = str(int(max(f.stat().st_mtime for f in ASSETS.glob("*.js"))))
            metas = "\n".join('<meta name="cft-asset" content="_/theme/%s?v=%s">' % (n, v) for n in ENGINE)
            models = " window.CFT_MODEL_BASE = '_/models/';" if LOCAL_MODELS else ""
            return self.send(200, "text/html; charset=utf-8", (PAGE % {"v": v, "metas": metas, "models": models, "voices": " window.CFT_VO_BASE = '_/voices/'; window.CFT_MODEL_BASE = window.CFT_MODEL_BASE || 'https://arkvital-media.addanapp.workers.dev/models/cft/';" if (VOICES / "vo" / "cft").is_dir() else ""}).encode("utf-8"))
        if path.startswith("/_/models/") and LOCAL_MODELS:   # CFT_LOCAL_MODELS=<dir>: cast models from disk instead of R2
            f = (LOCAL_MODELS / path[len("/_/models/"):]).resolve()
            if LOCAL_MODELS in f.parents and f.is_file():
                return self.send(200, "model/gltf-binary", f.read_bytes())
        if path.startswith(("/_/voices/vo/cft/", "/_/voices/vo/cftnpc", "/_/voices/vo/cfttale")):
            f = VOICES / "vo" / path.rsplit("/", 2)[-2] / path.rsplit("/", 1)[-1]
            if f.suffix == ".mp3" and f.is_file():
                return self.send(200, TYPES[".mp3"], f.read_bytes())
        if path.startswith("/_/theme/"):
            f = (ASSETS / path[len("/_/theme/"):]).resolve()
            if ASSETS in f.parents and f.is_file():
                return self.send(200, TYPES.get(f.suffix, "application/octet-stream"), f.read_bytes())
        self.send(404, "text/plain", b"not found")

    def send(self, code, ctype, body):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


def serve(port):
    return http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8772
    print("City Fun Time game harness: http://localhost:%d/  (Ctrl+C to stop)" % port)
    serve(port).serve_forever()
