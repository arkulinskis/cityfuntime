"""Leaf cards for the trees and bushes (2026-12-16; the user: "update the tree models to be more realistic").

    python tools/tree_leaves.py            (needs numpy + Pillow; downloads the CC0 leaf photos once)

Cuts real leaves out of ambientCG leaf scans (CC0) and lays them along small twigs, one leafy branch per kind of tree,
into theme/assets/leaf-cards.jpg (1024 px, four 512 px cells):
    0 maple (top left)   1 linden (top right)   2 conifer bough (bottom left)   3 birch (bottom right)
Each branch grows from the middle of its cell's bottom edge upwards. Channels: red = brightness (average about 0.5: the
game tints every tree, so boroughs and autumn maples keep working), green = the cut-out mask, blue = twig (1) or leaf (0).
cft-trees.js puts the cells on the cards, cft-gfx.js / cft-world.js read the channels. Bump LEAF_TEX's ?v= after a re-run.
"""
import io
import math
import pathlib
import random
import urllib.request
import zipfile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT.parent / "blender-studio" / "assets" / "ambientcg"
SETS = {"maple": "LeafSet010", "linden": "LeafSet004", "conifer": "LeafSet019", "birch": "LeafSet014"}
CELL, SS = 512, 2   # drawn at twice the size, then shrunk


def leaves(name):
    """The single leaves of one scan: [(brightness 0..1, mask 0..1)], stalk end down, cropped."""
    z = CACHE / (name + "_1K-JPG.zip")
    if not z.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request("https://ambientcg.com/get?file=%s_1K-JPG.zip" % name, headers={"User-Agent": "blender-studio/1.0"})
        z.write_bytes(urllib.request.urlopen(req, timeout=180).read())
    with zipfile.ZipFile(z) as f:
        pick = lambda key: next(n for n in f.namelist() if key in n and n.lower().endswith(".jpg"))
        col = np.asarray(Image.open(io.BytesIO(f.read(pick("Color")))).convert("RGB"), float) / 255
        mask = np.asarray(Image.open(io.BytesIO(f.read(pick("Opacity")))).convert("L"), float) / 255
    lum = col @ [0.3, 0.59, 0.11]
    small = np.asarray(Image.fromarray((mask * 255).astype("uint8")).resize((256, 256), Image.BOX)) > 60
    seen, out = np.zeros_like(small), []
    for y0, x0 in zip(*np.nonzero(small)):   # flood fill: one patch = one leaf
        if seen[y0, x0]:
            continue
        stack, pts = [(y0, x0)], []
        seen[y0, x0] = True
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    v, u = y + dy, x + dx
                    if 0 <= v < 256 and 0 <= u < 256 and small[v, u] and not seen[v, u]:
                        seen[v, u] = True
                        stack.append((v, u))
        if len(pts) < 150:
            continue
        p, k = np.array(pts), mask.shape[0] // 256
        a, b = p.min(0) * k, (p.max(0) + 1) * k
        l, m = lum[a[0]:b[0], a[1]:b[1]], mask[a[0]:b[0], a[1]:b[1]]
        out.append((l / max(0.05, l[m > 0.5].mean()) * 0.5, m))
    return out


class Cell:
    def __init__(self, seed):
        n = CELL * SS
        self.n, self.r = n, random.Random(seed)
        self.lum, self.mask, self.twig = np.full((n, n), 0.4), np.zeros((n, n)), np.zeros((n, n))

    def put(self, leaf, x, y, ang, length, bright, anchor=1.0):
        """Lay one leaf with its stalk end at (x, y), pointing along ang (0 = up, clockwise), over what is there."""
        l, m = leaf
        k = length / max(l.shape)
        size = (max(4, int(l.shape[1] * k)), max(4, int(l.shape[0] * k)))
        squash = self.r.uniform(0.6, 1.0)   # leaves are seen at an angle
        size = (max(4, int(size[0] * squash)), size[1])
        big = int(math.hypot(*size) * 2) + 8
        L, M = Image.new("F", (big, big), 0.5), Image.new("F", (big, big), 0)
        at = (big // 2 - size[0] // 2, int(big // 2 - size[1] * anchor))
        L.paste(Image.fromarray(l.astype("float32")).resize(size, Image.BILINEAR), at)
        M.paste(Image.fromarray(m.astype("float32")).resize(size, Image.BILINEAR), at)
        L, M = L.rotate(-math.degrees(ang), Image.BICUBIC, fillcolor=0.5), M.rotate(-math.degrees(ang), Image.BICUBIC, fillcolor=0)
        sh = np.asarray(M.point(lambda v: v * 255).convert("L").filter(ImageFilter.BoxBlur(6)), float) / 255
        L, M = np.asarray(L), np.clip(np.asarray(M), 0, 1)
        x0, y0 = int(x) - big // 2, int(y) - big // 2
        ax, ay, bx, by = max(0, x0), max(0, y0), min(self.n, x0 + big), min(self.n, y0 + big)
        if ax >= bx or ay >= by:
            return
        s = np.s_[ay:by, ax:bx]
        c = np.s_[ay - y0:by - y0, ax - x0:bx - x0]
        self.lum[s] *= 1 - 0.38 * np.clip(sh[c], 0, 1)     # a soft shadow on the leaves below
        self.lum[s] = self.lum[s] * (1 - M[c]) + L[c] * bright * M[c]
        self.mask[s] = np.maximum(self.mask[s], M[c])
        self.twig[s] *= 1 - M[c]

    def line(self, pts, w0, w1):
        im = Image.new("L", (self.n, self.n), 0)
        d = ImageDraw.Draw(im)
        for i in range(len(pts) - 1):
            w = w0 + (w1 - w0) * i / max(1, len(pts) - 1)
            d.line([pts[i], pts[i + 1]], fill=255, width=max(2, int(w)))
        m = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)), float) / 255
        self.lum, self.mask, self.twig = self.lum * (1 - m) + 0.36 * m, np.maximum(self.mask, m), np.maximum(self.twig, m)

    def done(self):
        b = 14 * SS                            # an empty margin, so small mip levels don't bleed between cells
        e = np.zeros((self.n, self.n))
        e[b:-b, b:-b] = 1
        mask = self.mask * e
        fill = self.lum[mask > 0.5].mean()
        lum = np.where(mask > 0.02, self.lum, fill)
        a = np.dstack([lum, mask, self.twig * e])
        return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).resize((CELL, CELL), Image.LANCZOS)


def twig_path(r, x, y, ang, length, bend, n=14):
    pts = [(x, y)]
    for _ in range(n):
        ang += bend / n + r.uniform(-0.05, 0.05)
        x, y = x + math.sin(ang) * length / n, y - math.cos(ang) * length / n
        pts.append((x, y))
    return pts


def leafy(seed, ls, size, side, per, spread):
    """A broadleaf branch: a stem with side twigs, leaves in two layers (the ones behind darker)."""
    c = Cell(seed)
    r, n = c.r, c.n
    stem = twig_path(r, n / 2, n * 0.97, r.uniform(-0.08, 0.08), n * 0.66, r.uniform(-0.15, 0.15))
    twigs = [stem]
    for k in range(side):
        i = 2 + int((len(stem) - 4) * k / (side - 1))
        s = 1 if k % 2 else -1
        twigs.append(twig_path(r, *stem[i], s * r.uniform(0.75, 1.15), n * r.uniform(0.28, 0.38) * (1.08 - 0.45 * k / side), -s * 0.4))
    for layer, bright in ((0, 0.72), (1, 1.0)):
        if layer:
            for t in twigs:
                c.line(t, 9 if t is stem else 6, 3)
        spots = [(t, i) for t in twigs for i in range(3 if t is stem else 2, len(t)) if i % per == layer % per or i == len(t) - 1]
        r.shuffle(spots)
        for t, i in spots:
            (x, y), (px, py) = t[i], t[i - 1]
            along = math.atan2(x - px, py - y)
            s = r.choice((-1, 1)) if i < len(t) - 1 else r.uniform(-0.3, 0.3)
            c.put(r.choice(ls), x, y, along + s * r.uniform(*spread), n * size * r.uniform(0.75, 1.15), bright * r.uniform(0.84, 1.16))
    return c.done()


def conifer(seed, ls):
    """A spruce bough: fronds off a straight stem, shorter towards the tip."""
    c = Cell(seed)
    r, n = c.r, c.n
    ls = [(np.rot90(l), np.rot90(m)) for l, m in ls]   # the scans point left: stalk end down
    stem = twig_path(r, n / 2, n * 0.97, 0, n * 0.62, 0.05, 18)
    for layer, bright in ((0, 0.7), (1, 1.0)):
        if layer:
            c.line(stem, 10, 4)
        for i in range(len(stem) - 1):
            for s in (-1, 1):
                f = i / (len(stem) - 1)
                c.put(r.choice(ls), *stem[i], s * r.uniform(0.75, 1.1) * (1 - 0.35 * f), n * (0.46 - 0.2 * f) * r.uniform(0.85, 1.1), bright * r.uniform(0.88, 1.12))
        c.put(r.choice(ls), *stem[-1], r.uniform(-0.1, 0.1), n * 0.32, bright)
    return c.done()


def main():
    L = {k: leaves(v) for k, v in SETS.items()}
    print({k: len(v) for k, v in L.items()}, "leaves cut out")
    out = Image.new("RGB", (CELL * 2, CELL * 2))
    out.paste(leafy(3, L["maple"], 0.2, 7, 2, (0.5, 1.15)), (0, 0))
    out.paste(leafy(8, L["linden"], 0.165, 8, 2, (0.55, 1.2)), (CELL, 0))
    out.paste(conifer(5, L["conifer"]), (0, CELL))
    out.paste(leafy(12, L["birch"], 0.125, 9, 2, (0.5, 1.1)), (CELL, CELL))
    f = ROOT / "theme" / "assets" / "leaf-cards.jpg"
    out.save(f, quality=88, subsampling=0)
    print(f.name, f.stat().st_size // 1024, "KB; covered:", [round(float((np.asarray(out)[y:y + CELL, x:x + CELL, 1] > 127).mean()), 2) for y in (0, CELL) for x in (0, CELL)])


if __name__ == "__main__":
    main()
