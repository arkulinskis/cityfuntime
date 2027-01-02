"""Packs what landing_shots.py took into the landing page's files (needs Pillow + numpy, ffmpeg on the path):

    python tools/live/landing_pack.py CUTDIR [figures|people|stills|clips ...]

figures -> theme/assets/land-figures.webp + .json (the running hero and monsters: trimmed pictures, loops found by comparing
frames), people -> land-people.webp (the neighbours) + their .css positions printed, goose -> land-goose.webp + -tall (honk_shots.py first),
street -> land-street.webp / -sky / -things (the layers behind the live goose, cft-honk.js) + land-street-depth.png + .json +
land-car.glb, teaser -> land-shadows.webp (monsters as plain black shapes: the page gives nothing away),
stills -> land-*.webp (landing/picks.json), hours -> land-hour*.webp, clips -> land-*.mp4 + first pictures.
"""
import json
import pathlib
import subprocess
import sys

import numpy as np
from PIL import Image, ImageEnhance

CUT = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[2] / "theme" / "assets"
WHAT = sys.argv[2:] or ["figures", "people", "stills", "clips"]


def lift(im, gain=1.18, colour=1.08):
    a = im.getchannel("A")
    rgb = ImageEnhance.Color(ImageEnhance.Brightness(im.convert("RGB")).enhance(gain)).enhance(colour)
    rgb.putalpha(a)
    return rgb


def frames(d):
    return [Image.open(f).convert("RGBA") for f in sorted((CUT / d).glob("*.png"))]


def loop(fs, lo, hi):
    """The best stretch that joins up with itself: (start, length)."""
    v = [np.asarray(f.resize((96, 96)).convert("RGBA"), dtype=np.float32) for f in fs]
    best = None
    for n in range(lo, min(hi, len(fs) - 2) + 1):
        for s in range(0, len(fs) - n - 1):
            e = np.abs(v[s] - v[s + n]).mean() + np.abs(v[s + 1] - v[s + n + 1]).mean()
            if best is None or e < best[0] * 0.985:
                best = (e, s, n)
    return best[1], best[2]


def pack(items, width, path, quality):
    """Shelf packing of (key, image) -> {key: [x, y, w, h]}."""
    order = sorted(items, key=lambda i: -i[1].height)
    x = y = shelf = 0
    at = {}
    for k, im in order:
        if x + im.width + 2 > width:
            x, y, shelf = 0, y + shelf + 2, 0
        at[k] = (x, y)
        x += im.width + 2
        shelf = max(shelf, im.height)
    sheet = Image.new("RGBA", (width, y + shelf))
    for k, im in items:
        sheet.paste(im, at[k])
    sheet.save(path, quality=quality, method=6, alpha_quality=85)
    print(path.name, sheet.size, path.stat().st_size // 1024, "KB")
    return {k: [*at[k], im.width, im.height] for k, im in items}, sheet.size


def figures():
    items, moves = [], {}

    def add(name, fs, foot, unit, fps, scale, is_loop):
        rows = []
        for i, f in enumerate(fs):
            f = lift(f.resize((round(f.width * scale), round(f.height * scale)), Image.LANCZOS))
            box = f.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox()
            key = "%s%d" % (name, i)
            items.append((key, f.crop(box)))
            rows.append([key, box[0] - f.width / 2, box[1] - f.height * (1 - foot)])   # from the point between the feet
        moves[name] = {"fps": fps, "loop": is_loop, "m": f.width / unit, "rows": rows}

    S = 0.86
    run = frames("hero/run"); s, n = loop(run, 18, 40); print("run", s, n); add("run", run[s:s + n:2] if n > 26 else run[s:s + n], .12, 2.9, 15 if n > 26 else 30, S, 1)
    idle = frames("hero/idle"); s, n = loop(idle, 14, 30); print("idle", s, n); add("idle", idle[s:s + n:2], .12, 2.9, 7.5, S, 1)
    jump = frames("hero/jump"); add("jump", jump[1:30:2], .12, 2.9, 15, S, 0)
    add("chicken", frames("hero/chicken")[:44:2], .12, 2.9, 15, S, 0)
    add("guitar", frames("hero/guitar")[:18], .12, 2.9, 30, S, 0)
    add("roll", frames("hero/roll")[:18:2], .12, 2.9, 15, S, 0)
    glide = frames("hero/glide"); add("glide", glide[4:28:3], .35, 3.6, 10, S * 3.6 / 2.9, 1)
    info = {"duck": 1.93, "goose": 1.62, "cone": 1.34, "bin": 1.41, "rat": 2.44, "tomato": 1.73, "hermit": 2.62, "cart": 1.53, "pothole": 2.21, "stoplight": 2.54}
    for k, tall in info.items():
        fs = frames("mon/" + k); s, n = loop(fs, 8, 20); print(k, s, n)
        add(k, fs[s:s + n:2] if n > 9 else fs[s:s + n], .1, tall, 10 if n > 9 else 20, min(1, 132 * tall / 320), 1)
    at, size = pack(items, 2048, OUT / "land-figures.webp", 74)
    for m in moves.values():
        m["f"] = [at[k] + [round(a), round(b)] for k, a, b in m.pop("rows")]
        m["m"] = round(m["m"], 1)
    (OUT / "land-figures.json").write_bytes(json.dumps({"size": size, "moves": moves}, separators=(",", ":")).encode())
    print("json", (OUT / "land-figures.json").stat().st_size // 1024, "KB")


ROW = ["max", "zoe", "priya", "jay", "rosa", "kai", "luna", "dmitri", "noor", "benny", "okafor", "sam"]   # the morning row
CAST = ["vera", "coco", "tiny", "mayor", "tomas", "ollie", "bouchard", "tourist", "chad", "grandpa", "busker", "robin", "kim", "marcel", "benedetto", "thief",
        "fine", "careful", "evergreen", "gwen", "buddy", "sockbaron", "parking", "moonman"]   # "They all need a favour"


def people():
    """land-people.webp and land-cast.webp, and where each person is on them, written into the page (the --x --y --w --h of its <i data-who>)."""
    import re
    page = OUT.parents[1] / "client_code" / "Pages" / "Landing" / "form_template.html"
    html = page.read_bytes().decode("utf-8")
    for who, name, h in ((ROW, "people", 0.78), (CAST, "cast", 0.66)):
        items = []
        for k in who:
            im = Image.open(CUT / "cast" / (k + ".png")).convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox())
            items.append((k, lift(im.resize((max(1, round(im.width * h)), max(1, round(im.height * h))), Image.LANCZOS), 1.3, 1.06)))
        at, size = pack(items, 2000, OUT / ("land-%s.webp" % name), 84)
        for k, (x, y, w, hh) in at.items():
            html, n = re.subn(r'<i data-who="%s"[^>]*>' % k, '<i data-who="%s" style="--x:%d;--y:%d;--w:%d;--h:%d">' % (k, x, y, w, hh), html)
            assert n == 1, k
        print(name, size)
    page.write_bytes(html.encode("utf-8"))


def stills():
    from json import loads
    for src, name, w, crop in loads((pathlib.Path(__file__).parent / "landing" / "picks.json").read_text()):
        im = Image.open(CUT / src).convert("RGB")
        if crop:
            im = im.crop(crop)
        if w < im.width:
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        p = OUT / ("land-%s.webp" % name); im.save(p, quality=82, method=6); print(p.name, im.size, p.stat().st_size // 1024, "KB")


def clips():
    """Clips of the page. The night ones come from landing/night.js (CUTDIR/film/nfight, nglide, ncar), several takes in one clip."""
    from concurrent.futures import ThreadPoolExecutor

    def one(job):
        name, takes, w = job
        fs = [f for d, a, b in takes for f in sorted((CUT / "film" / d).glob("*.jpg"))[a:b]]
        txt = CUT / "film" / (name + ".txt"); txt.write_text("".join("file '%s'\nduration 0.0333333\n" % f.as_posix() for f in fs))
        p = OUT / ("land-%s.mp4" % name)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(txt), "-r", "30", "-vf", "scale=%d:-2:flags=lanczos" % w,
                        "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(p)], check=True)
        im = Image.open(fs[0]).convert("RGB").resize((w, w * 9 // 16), Image.LANCZOS); im.save(OUT / ("land-%s.webp" % name), quality=78, method=6)
        return "%s %d KB" % (p.name, p.stat().st_size // 1024)
    with ThreadPoolExecutor(3) as ex:
        for line in ex.map(one, (("fight", [("nfight/1", 0, 80), ("nfight/0", 0, 80), ("nfight/2", 0, 80)], 1600), ("glide", [("nglide/0", 0, 150)], 1600), ("car", [("ncar/0", 0, 120)], 1600))):
            print(line)


def hours():
    """One street, one camera, seven times of the day (landing/night.js lapse): land-hour0..6.webp, and -tall for phones."""
    for i, h in enumerate(("12.5", "17.2", "18.6", "19.4", "20.1", "0021", "22.5")):
        im = Image.open(CUT / "night" / ("lapse-0_%s.jpg" % h)).convert("RGB")
        im.resize((1920, 1200), Image.LANCZOS).save(OUT / ("land-hour%d.webp" % i), quality=78, method=6)
        im.crop((520, 0, 1420, 1375)).save(OUT / ("land-hour%d-tall.webp" % i), quality=74, method=6)
        print(h, *((OUT / ("land-hour%d%s.webp" % (i, t))).stat().st_size // 1024 for t in ("", "-tall")), "KB")


def street():
    """What landing/street.js took: pictures with their see-through edges, and one 16-bit distance map for all of them."""
    from scipy import ndimage as ndi
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
    import glb_pack
    info = json.loads((CUT / "info.json").read_text())
    W, H = info["size"]
    rgb = lambda n: Image.open(CUT / (n + ".png")).convert("RGB")
    rgb("sky").resize((1920, round(1920 * H / W)), Image.LANCZOS).save(OUT / "land-street-sky.webp", quality=62, method=6)
    layers, items, maps = {}, [], []
    for name, grid, scale in (("base", 6, 1), ("mid", 4, 1), ("yellow", 6, 1), ("pink", 7, 1), ("green", 5, 1)):
        raw = np.fromfile(CUT / (name + ".depth"), np.uint8).reshape(H, W, 4)[::-1].astype(np.float64)
        cov = raw[..., 3]
        inv = (raw[..., 0] * 65536 + raw[..., 1] * 256 + raw[..., 2]) / 16777216 * 2   # one over the distance
        if name == "base":
            x0, y0, x1, y1 = 0, 0, W, H
        else:
            lab, n = ndi.label(ndi.binary_dilation(cov > 100, iterations=8)); size = ndi.sum_labels(cov > 100, lab, range(1, n + 1))
            keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 60]); cov = cov * keep   # specks are not things
            ys, xs = np.nonzero(cov > 20); x0, x1, y0, y1 = (int(v) for v in (max(0, xs.min() - 6), min(W, xs.max() + 7), max(0, ys.min() - 6), min(H, ys.max() + 7)))
        im = rgb(name); im.putalpha(Image.fromarray(cov.astype(np.uint8))); im = im.crop((x0, y0, x1, y1))
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        if name == "base":
            im.save(OUT / "land-street.webp", quality=76, method=6, alpha_quality=80, exact=True); print("street", im.size, (OUT / "land-street.webp").stat().st_size // 1024, "KB")
        else:
            items.append((name, im))
        # the distance map: the nearest thing in each cell, and a little further out than its edge, so edges stay on the thing
        gw, gh = (x1 - x0) // grid + 1, (y1 - y0) // grid + 1
        z = np.where(cov > 100, inv, 0); near = ndi.maximum_filter(z, size=grid + 1)
        gx = np.minimum(x0 + np.arange(gw) * (x1 - x0 - 1) / (gw - 1), W - 1).round().astype(int); gy = np.minimum(y0 + np.arange(gh) * (y1 - y0 - 1) / (gh - 1), H - 1).round().astype(int)
        g = near[np.ix_(gy, gx)]
        far, idx = ndi.distance_transform_edt(g == 0, return_indices=True)
        g = np.where(far <= 3, g[tuple(idx)], 0)
        q = np.where(g > 0, np.clip(np.log(np.maximum(1 / np.maximum(g, 1e-9), 1.0)) / np.log(3000) * 65000 + 1, 1, 65535), 0).astype(np.uint16)
        maps.append(q); layers[name] = {"box": [x0 / W, y0 / H, x1 / W, y1 / H], "grid": [gw, gh]}
    at, size = pack(items, 1500, OUT / "land-street-things.webp", 80)
    for k, (x, y, w, h) in at.items():
        layers[k]["uv"] = [x / size[0], y / size[1], (x + w) / size[0], (y + h) / size[1]]
    wide = max(m.shape[1] for m in maps); tall = sum(m.shape[0] for m in maps); d = np.zeros((tall * 2, wide), np.uint8); y = 0
    for (k, l), m in zip(layers.items(), maps):   # high bytes above, low bytes below
        l["at"] = y; d[y:y + m.shape[0], :m.shape[1]] = m >> 8; d[tall + y:tall + y + m.shape[0], :m.shape[1]] = m & 255; y += m.shape[0]
    Image.fromarray(d).save(OUT / "land-street-depth.png", optimize=True)
    c = info["car"]; f = lambda n, k: np.fromfile(CUT / ("car-%s.bin" % n), np.float32).reshape(-1, k)
    mk, col = f("mk", 1), f("color", 3); col = np.where(abs(mk - 1) < 0.4, col * np.array(c["color"]), col)
    glb_pack.write(OUT / "land-car.glb", {"car": {"p": f("position", 3), "n": f("normal", 3), "i": np.fromfile(CUT / "car-index.bin", np.uint32), "c": np.clip(col, 0, 1), "k": None, "uv": None}})
    keep = {k: info[k] for k in ("fov", "aspect", "eye", "quat", "yaw", "h", "lights")}; keep["car"] = [round(v, 4) for v in c["matrix"]]
    (OUT / "land-street.json").write_bytes(json.dumps(dict(keep, layers=layers, tall=tall), separators=(",", ":")).encode())
    for n in ("land-street-sky.webp", "land-street-depth.png", "land-car.glb", "land-street.json"):
        print(n, (OUT / n).stat().st_size // 1024, "KB")


def goose():
    """The live goose's own first frame, so the picture turns into the scene without a jump."""
    for src, name, size in (("wide", "land-goose", (2560, 1259)), ("wide", "land-goose-s", (1440, 708)), ("tall", "land-goose-tall", (900, 1057))):
        p = OUT / (name + ".webp"); Image.open(CUT / (src + ".png")).convert("RGB").resize(size, Image.LANCZOS).save(p, quality=80, method=6); print(p.name, p.stat().st_size // 1024, "KB")


def teaser():
    """Black shapes only, cut from the monsters' pictures (CUTDIR/faces, landing/monsters.js): eight of them, no colours, no names."""
    items = []
    for n in ("hermit", "spider", "meter", "stoplight", "plow", "squeeze", "pothole", "stairs"):
        im = Image.open(CUT / "faces" / (n + ".png")).convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox())
        k = min(230 / im.height, 260 / im.width); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        a = im.getchannel("A").point(lambda v: min(255, v * 2)); s = Image.new("RGBA", im.size, (23, 18, 51, 255)); s.putalpha(a); items.append((n, s))
    at, size = pack(items, 1040, OUT / "land-shadows.webp", 60)
    print(json.dumps({"size": size, "at": at}))


for w in WHAT:
    globals()[w]()
