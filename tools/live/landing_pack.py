"""Packs what landing_shots.py took into the landing page's files (needs Pillow + numpy, ffmpeg on the path):

    python tools/live/landing_pack.py CUTDIR [figures|people|stills|clips ...]

figures -> theme/assets/land-figures.webp + .json (the running hero and monsters: trimmed pictures, loops found by comparing
frames), people -> land-people.webp (the neighbours), land-parade.webp (every kind of monster) + their .css positions printed,
stills -> land-*.webp, clips -> land-*.mp4 + first pictures.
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
    info = {"duck": 1.93, "goose": 1.94, "cone": 1.34, "bin": 1.41, "rat": 2.44, "tomato": 1.73, "hermit": 2.62, "cart": 1.53, "pothole": 2.21, "stoplight": 2.54}
    for k, tall in info.items():
        fs = frames("mon/" + k); s, n = loop(fs, 8, 20); print(k, s, n)
        add(k, fs[s:s + n:2] if n > 9 else fs[s:s + n], .1, tall, 10 if n > 9 else 20, min(1, 132 * tall / 320), 1)
    at, size = pack(items, 2048, OUT / "land-figures.webp", 74)
    for m in moves.values():
        m["f"] = [at[k] + [round(a), round(b)] for k, a, b in m.pop("rows")]
        m["m"] = round(m["m"], 1)
    (OUT / "land-figures.json").write_bytes(json.dumps({"size": size, "moves": moves}, separators=(",", ":")).encode())
    print("json", (OUT / "land-figures.json").stat().st_size // 1024, "KB")


def people():
    for src, name, h in (("cast", "people", 330), ("faces", "parade", 230)):
        items = []
        for f in sorted((CUT / src).glob("*.png")):
            im = Image.open(f).convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox())
            k = h / 448 * (1 if src == "cast" else 1) if src == "cast" else min(h / im.height, 250 / im.width)
            items.append((f.stem, lift(im.resize((max(1, round(im.width * (k if src == "faces" else 0.95))), max(1, round(im.height * (k if src == "faces" else 0.95)))), Image.LANCZOS), 1.12, 1.06)))
        at, size = pack(items, 1400, OUT / ("land-%s.webp" % name), 84)
        (CUT / ("%s.json" % name)).write_text(json.dumps({"size": size, "at": at}))


def stills():
    from json import loads
    for src, name, w, flip in loads((pathlib.Path(__file__).parent / "landing" / "picks.json").read_text()):
        im = Image.open(CUT / src).convert("RGB")
        if flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if w < im.width:
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        p = OUT / ("land-%s.webp" % name); im.save(p, quality=80, method=6); print(p.name, im.size, p.stat().st_size // 1024, "KB")


def clips():
    for name, a, n in (("fight", 0, 165), ("glide", 0, 150), ("car", 18, 100)):
        p = OUT / ("land-%s.mp4" % name)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-start_number", str(a), "-i", str(CUT / "film" / name / "%04d.jpg"), "-frames:v", str(n), "-vf", "scale=1040:-2:flags=lanczos",
                        "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(p)], check=True)
        im = Image.open(CUT / "film" / name / ("%04d.jpg" % a)).convert("RGB").resize((1040, 586), Image.LANCZOS); im.save(OUT / ("land-%s.webp" % name), quality=78, method=6)
        print(p.name, p.stat().st_size // 1024, "KB")


for w in WHAT:
    globals()[w]()
