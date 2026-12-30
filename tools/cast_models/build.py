"""City Fun Time's cast models: Actor Troop's characters as real 3D people in the game (2026-11-24; realistic 2026-11-27).

    python tools/cast_models/build.py                 Blender build (realistic MPFB humans) + slim + portraits + manifest
    python tools/cast_models/build.py ava zoe         only these (the manifest keeps the others)
    python tools/cast_models/build.py --from DIR      reuse a finished Blender build in DIR (<id>.glb + <id>-portrait.png)
    python tools/cast_models/build.py --godot [ids]   the old path: Actor Troop's Godot export (see below)
    python tools/cast_models/build.py --manifest      rewrite the manifest from what's already in media/public/models/cft
    python tools/cast_models/build.py --crowd [ids]   the townspeople (passers-by): mpfb/build_crowd.py, looks in
                                                      mpfb/crowd_looks.py -> crowd-<id>-<md5>.glb + D.CROWD_MODELS
    python tools/cast_models/build.py --crowd --from DIR   reuse a finished crowd build
    python tools/cast_models/build.py --bare [ids]    after --crowd: (and after a cast build) mpfb/bare_scalp.py: hair shadow out of the
                                                      picture and paints a cropped scalp (for the crazy hairdos)
    python tools/cast_models/build.py --crowd-manifest     only rewrite D.CROWD_MODELS from the files already built

Realistic build (default since 2026-11-27): mpfb/build_cast.py runs in headless Blender (MPFB MakeHuman bodies, CC0 skins,
clothes, hair; Cycles-baked colour + ambient occlusion; the game rig; Cycles portraits) -> fix_rest.mjs (identity rest
rotations, the convention cft-world needs) -> slim_glb.mjs with KEEP_NORMALS (cloth normal maps stay) -> the same
upload/manifest steps as below. Looks per character (outfit, colours, hair, facial hair, glasses) = CAST in build_cast.py.

Godot path:
Steps: Godot exports each Actor Troop character (../actor-troop/tools/export_cft.sh: CC0 MakeHuman body + its
procedural clothes and hair, one skinned mesh on the Rig skeleton, rest pose, no animations) -> slim_glb.mjs
(tangents and normal maps off, simplified, quantized: 3-5 MB -> 0.7-1.9 MB) -> APP_MAKER/media/public/models/cft/
<id>-<md5 8>.glb (a changed model gets a new name, so the year-long cache never serves an old one) -> portraits.html
renders a head-and-shoulders portrait of every model (headless Chrome via tools/live/drive.mjs) -> theme/assets/cast-faces.jpg (one strip,
CAST_FACE px per face, in manifest order) -> the `cast-models` block in theme/assets/cft-content.js (D.CAST_MODELS).

Then upload and publish: python -I ../APP_MAKER/media/r2_deploy.py --only=models/cft/ ; python tools/assets.py ; commit.
First time: `npm install` in tools/cast_models (glTF-Transform + meshoptimizer; node_modules is git-ignored).
"""
import hashlib
import http.server
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parent.parent
AT = APP.parent / "actor-troop"
MEDIA = APP.parent / "APP_MAKER" / "media" / "public" / "models" / "cft"
CONTENT = APP / "theme" / "assets" / "cft-content.js"
FACES = APP / "theme" / "assets" / "cast-faces.jpg"
CAST_FACE = 160
# which mission giver each Actor Troop character plays (look, gender and voice match the giver's voiced lines)
GIVER = {"grace": "rosa", "marcus": "max", "diego": "dmitri", "ava": "priya", "raj": "okafor", "kenji": "kai",
         "lena": "sam", "nora": "zoe", "zoe": "luna", "otis": "bouchard", "vitalijs": "jay"}
# what "Who are you?" says about each one (matches mpfb/build_cast.py CAST; the Actor Troop catalog describes the old models)
DESC = {"ava": "Woman, 30s, sharp and confident, dark bob, red top and dark skirt",
        "diego": "Muscular man, 30s, short dark hair, stubble, dark jacket and olive trousers, fighter",
        "grace": "Older woman, 70, grey ponytail, purple top and skirt, wise",
        "kenji": "Young man, 20, short black hair, yellow shirt and khaki trousers, energetic",
        "lena": "Woman, 20s, blonde ponytail, green top and skirt, cheerful",
        "marcus": "Man, 30s, tall, short black hair, full beard, navy shirt",
        "nora": "Woman, 30s, big afro, orange outfit, warm and funny",
        "otis": "Older man, 60s, bald with grey mustache, brown suit and fedora, gruff",
        "raj": "Man, 40s, glasses and mustache, white shirt, precise",
        "zoe": "Teen girl, 15, curly afro, pink top, white sneakers, sarcastic",
        "vitalijs": "Man, 30s, short dark hair, light stubble, all-black shirt and jeans, watch"}
ORDER = ["ava", "diego", "grace", "kenji", "lena", "marcus", "nora", "otis", "raj", "zoe", "vitalijs"]


def bash():
    for p in [r"C:\Program Files\Git\bin\bash.exe", r"C:\Program Files\Git\usr\bin\bash.exe"]:
        if Path(p).exists():
            return p
    return shutil.which("bash") or "bash"


def run(cmd, **kw):
    print("$", " ".join(str(c) for c in cmd))
    r = subprocess.run(cmd, **kw)
    if r.returncode:
        sys.exit("failed: %s" % cmd[0])


def _unused_chrome():
    for p in [r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
              os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe")]:
        if Path(p).exists():
            return p
    sys.exit("Chrome not found")


def portraits(files, tmp):
    """files: [(id, path)] -> theme/assets/cast-faces.jpg (headless Chrome renders portraits.html)."""
    from PIL import Image
    web = tmp / "web"
    web.mkdir(exist_ok=True)
    for f in ["three.min.js", "three-gltf.js"]:
        shutil.copy(APP / "theme" / "assets" / f, web / f)
    shutil.copy(HERE / "portraits.html", web / "index.html")
    for i, (cid, p) in enumerate(files):
        shutil.copy(p, web / ("m%d.glb" % i))
    (web / "list.json").write_text(json.dumps([cid for cid, _ in files]), encoding="utf-8")
    handler = lambda *a, **k: http.server.SimpleHTTPRequestHandler(*a, directory=str(web), **k)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    shot = tmp / "shots" / "faces.png"
    n = len(files)
    steps = tmp / "steps.json"
    steps.write_text(json.dumps([{"waitFor": "document.title === 'done'", "timeout": 120000}, {"wait": 300}, {"shot": "faces"}]), encoding="utf-8")
    run(["node", str(APP / "tools" / "live" / "drive.mjs"), "http://127.0.0.1:%d/index.html" % srv.server_address[1], str(steps), str(tmp / "shots")],
        env=dict(os.environ, WINDOW="%d,%d" % (CAST_FACE * n + 40, CAST_FACE + 300)), capture_output=True)
    srv.shutdown()
    im = Image.open(shot).convert("RGB").crop((0, 0, CAST_FACE * n, CAST_FACE))
    im.save(FACES, quality=86, optimize=True)
    print("portraits ->", FACES.relative_to(APP), "(%d faces, %d KB)" % (n, FACES.stat().st_size // 1024))


def manifest():
    cat = json.loads((AT / "catalog.json").read_text(encoding="utf-8"))["characters"]
    have = {p.name.rsplit("-", 1)[0]: p for p in sorted(MEDIA.glob("*.glb"), key=lambda p: p.stat().st_mtime)}
    rows = []
    for cid in [c for c in ORDER if c in have]:
        c = cat.get(cid, {})
        rows.append("  %s: { n: %s, d: %s, file: %s, h: %s, giver: %s }," % (
            cid, json.dumps(c.get("name", cid.title())), json.dumps(DESC.get(cid, c.get("desc", ""))), json.dumps(have[cid].name),
            c.get("height", 1.75), json.dumps(GIVER.get(cid))))
    block = ("// cast-models:start (generated by tools/cast_models/build.py: do not edit by hand)\n"
             "// Actor Troop's characters as real 3D people (2026-11-24): the player can be one of them (Your look); each\n"
             "// plays a mission giver (giver) unless you are that character. Files: <media base>models/cft/<file>.\n"
             "// Faces: cast-faces.jpg, one 160 px portrait per entry in this order.\n"
             "D.CAST_MODELS = {\n" + "\n".join(rows) + "\n};\n// cast-models:end")
    s = CONTENT.read_bytes().decode("utf-8")
    if "// cast-models:start" in s:
        s = re.sub(r"// cast-models:start.*?// cast-models:end", lambda m: block, s, flags=re.S)
    else:
        s = s.replace("D.FRIENDS = [", block + "\nD.FRIENDS = [", 1)
    CONTENT.write_bytes(s.encode("utf-8"))
    print("manifest -> cft-content.js (%d models)" % len(rows))
    return [(cid, have[cid]) for cid in [c for c in ORDER if c in have]]


BLENDER = r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"


def blender_portraits(files, raw):
    """Cycles portraits from the Blender build (raw/<id>-portrait.png) -> cast-faces.jpg; the old Godot ones are kept
    for models this run did not build (cut from the current strip)."""
    from PIL import Image
    old = Image.open(FACES).convert("RGB") if FACES.exists() else None
    strip = Image.new("RGB", (CAST_FACE * len(files), CAST_FACE), (200, 200, 200))
    for i, (cid, _) in enumerate(files):
        p = raw / (cid + "-portrait.png")
        if p.exists():
            strip.paste(Image.open(p).convert("RGB").resize((CAST_FACE, CAST_FACE), Image.LANCZOS), (i * CAST_FACE, 0))
        elif old is not None and old.width >= (i + 1) * CAST_FACE:
            strip.paste(old.crop((i * CAST_FACE, 0, (i + 1) * CAST_FACE, CAST_FACE)), (i * CAST_FACE, 0))
    strip.save(FACES, quality=88, optimize=True)
    print("portraits ->", FACES.relative_to(APP), "(%d faces, %d KB)" % (len(files), FACES.stat().st_size // 1024))


def crowd(ids, src):
    """Townspeople: Blender build (one mesh + one atlas each) -> fix_rest -> stronger slim -> crowd-<id>-<md5>.glb ->
    the `crowd-models` block (D.CROWD_MODELS: file + what cft-world W.crowdFor picks by)."""
    sys.path.insert(0, str(HERE / "mpfb"))
    from crowd_looks import CROWD, meta
    ids = ids or list(CROWD)
    tmp = Path(tempfile.mkdtemp(prefix="cft-crowd-"))
    env = dict(os.environ, NODE_PATH=str(HERE / "node_modules"))
    if src is None:
        src = tmp / "raw"
        run([BLENDER, "-b", "-P", str(HERE / "mpfb" / "build_crowd.py"), "--", str(src), *ids])
    fixed, slim = tmp / "fixed", tmp / "slim"
    fixed.mkdir(parents=True)
    for cid in ids:
        if (src / (cid + ".glb")).exists():
            run(["node", str(HERE / "fix_rest.mjs"), str(src / (cid + ".glb")), str(fixed / (cid + ".glb"))], env=env, cwd=str(HERE))
    run(["node", str(HERE / "slim_glb.mjs"), str(fixed), str(slim), "0.4"], env=dict(env, SLIM_ERROR="0.002"), cwd=str(HERE))
    MEDIA.mkdir(parents=True, exist_ok=True)
    for cid in ids:
        f = slim / (cid + ".glb")
        if not f.exists():
            print("missing", cid)
            continue
        h = hashlib.md5(f.read_bytes()).hexdigest()[:8]
        shutil.copy(f, MEDIA / ("crowd-%s-%s.glb" % (cid, h)))   # the old file stays: a version of the game that is live still asks for it
    crowd_manifest()
    shutil.rmtree(tmp, ignore_errors=True)


def bare(ids, src=None, threads=6):
    """Their own hair's shadow out of the picture, a cropped scalp in: mpfb/bare_scalp.py (on the processor, 20 s each), for the
    townspeople and the characters with a name. Once per build: it reads the files cft-content.js names now and puts the new names
    in. The old files stay in MEDIA. src = a folder where it has already run."""
    s = CONTENT.read_bytes().decode("utf-8")
    now = {(n.split("-")[1] if n.startswith("crowd-") else n.split("-")[0]): n for n in re.findall(r'file: "([\w-]+-[0-9a-f]{8}\.glb)"', s)}
    ids = ids or [c for c in now if c not in ("m5", "otis")]          # these two wear a hat
    tmp = Path(tempfile.mkdtemp(prefix="cft-bare-"))
    if src is None:
        src = tmp
        run([BLENDER, "-b", "-P", str(HERE / "mpfb" / "bare_scalp.py"), "--", str(src), str(threads), *[str(MEDIA / now[c]) for c in ids]])
    for c in ids:
        f = Path(src) / (c + ".glb")
        new = now[c][:-12] + hashlib.md5(f.read_bytes()).hexdigest()[:8] + ".glb"
        shutil.copyfile(f, MEDIA / new)
        s = s.replace('"%s"' % now[c], '"%s"' % new)
    CONTENT.write_bytes(s.encode("utf-8"))
    print("%d models -> cft-content.js; next: python -I ../APP_MAKER/media/r2_deploy.py --only=models/cft/ ; python tools/assets.py" % len(ids))
    shutil.rmtree(tmp, ignore_errors=True)


def crowd_manifest():
    """Rewrite the `crowd-models` block from the crowd-*.glb files in MEDIA (no Blender): build.py --crowd-manifest."""
    sys.path.insert(0, str(HERE / "mpfb"))
    from crowd_looks import CROWD, meta
    b = lambda v: "true" if v else "false"
    have = {p.name.split("-")[1]: p.name for p in sorted(MEDIA.glob("crowd-*.glb"), key=lambda p: p.stat().st_mtime)}   # the newest of each
    rows = []
    for cid in [c for c in CROWD if c in have]:
        m = meta(cid)
        rows.append("  %s: { file: %s, g: %d, age: %d, kid: %s, tone: %s, h: %s, hc: 0x%s, tc: 0x%s, lh: %s, fb: %s, gl: %s, crowd: 1 }," % (
            cid, json.dumps(have[cid]), m["g"], m["age"], b(m["kid"]), m["tone"], m["h"], m["hc"].lstrip("#"), m["tc"].lstrip("#"),
            b(m["lh"]), b(m["fb"]), b(m["gl"])))
    block = ("// crowd-models:start (generated by tools/cast_models/build.py --crowd: do not edit by hand)\n"
             "// Townspeople (2026-11-27): realistic passers-by, one skinned mesh + one atlas each (mpfb/build_crowd.py,\n"
             "// looks in mpfb/crowd_looks.py). cft-world W.crowdFor picks one per passer-by. Files: <media base>models/cft/<file>.\n"
             "D.CROWD_MODELS = {\n" + "\n".join(rows) + "\n};\n// crowd-models:end")
    s = CONTENT.read_bytes().decode("utf-8")
    if "// crowd-models:start" in s:
        s = re.sub(r"// crowd-models:start.*?// crowd-models:end", lambda m: block, s, flags=re.S)
    else:
        s = s.replace("// cast-models:end", "// cast-models:end\n" + block, 1)
    CONTENT.write_bytes(s.encode("utf-8"))
    print("manifest -> cft-content.js (%d townspeople)" % len(rows))
    print("next: python -I ../APP_MAKER/media/r2_deploy.py --only=models/cft/ ; python tools/assets.py")


def main():
    args = sys.argv[1:]
    if "--crowd-manifest" in args:
        crowd_manifest()
        return
    if "--crowd" in args or "--bare" in args:
        src = None
        if "--from" in args:
            i = args.index("--from")
            src = Path(args[i + 1])
            args = args[:i] + args[i + 2:]
        (bare if "--bare" in args else crowd)([a for a in args if not a.startswith("--")], src)
        return
    if args == ["--manifest"]:
        manifest()
        return
    godot = "--godot" in args
    src = None
    if "--from" in args:
        i = args.index("--from")
        src = Path(args[i + 1])
        args = args[:i] + args[i + 2:]
    ids = [a for a in args if not a.startswith("--")] or ORDER
    MEDIA.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="cft-cast-"))
    raw, slim = tmp / "raw", tmp / "slim"
    env = dict(os.environ, NODE_PATH=str(HERE / "node_modules"))
    if godot:
        run([bash(), str(AT / "tools" / "export_cft.sh"), raw.as_posix(), *ids])
        run(["node", str(HERE / "slim_glb.mjs"), str(raw), str(slim)], env=env, cwd=str(HERE))
    else:
        if src is None:
            run([BLENDER, "-b", "-P", str(HERE / "mpfb" / "build_cast.py"), "--", str(raw), *ids])
            src = raw
        fixed = tmp / "fixed"
        fixed.mkdir(parents=True, exist_ok=True)
        for cid in ids:
            if (src / (cid + ".glb")).exists():
                run(["node", str(HERE / "fix_rest.mjs"), str(src / (cid + ".glb")), str(fixed / (cid + ".glb"))], env=env, cwd=str(HERE))
        run(["node", str(HERE / "slim_glb.mjs"), str(fixed), str(slim), "0.6"], env=dict(env, KEEP_NORMALS="1"), cwd=str(HERE))
        raw = src
    for cid in ids:
        src = slim / (cid + ".glb")
        if not src.exists():
            print("missing", cid)
            continue
        h = hashlib.md5(src.read_bytes()).hexdigest()[:8]
        for old in MEDIA.glob(cid + "-*.glb"):
            old.unlink()
        shutil.copy(src, MEDIA / ("%s-%s.glb" % (cid, h)))
    files = manifest()
    if godot:
        portraits(files, tmp)
    else:
        blender_portraits(files, raw)
    shutil.rmtree(tmp, ignore_errors=True)
    print("next: python -I ../APP_MAKER/media/r2_deploy.py --only=models/cft/ ; python tools/assets.py")


if __name__ == "__main__":
    main()
