"""Things of the new missions (cft-encore.js), 2026-12-31 -> theme/assets/mod-vil6.glb. The list with the measures: docs/dev/villain-models.md.

    python -I tools/slots.py blender tools/models_vil6.py [-- only=trumpet,tuba] [sheet=C:/x.png] [turn=30]

Written with the pen of toy_kit.py in the game's axes (y up, front -z). `only` writes mod-vil6-try.glb; `sheet` draws a quick picture
of every piece from two sides (no bake) and writes no pack.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from toy_kit import P, TAU, Face, fit, grad, hx, mat, mix, noise, pack, rnd, smooth, sst  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
W, INK, CREAM, RED, YEL, BLU, GRN, PNK, VIO, ORA = 0xfff8ea, 0x2b2740, 0xf6e8c8, 0xe5452f, 0xffc62e, 0x2f7fd6, 0x3fa66a, 0xff6f9f, 0x7b52c7, 0xff8a2a
STEEL, STEEL2, DARK, RUB, BRASS, BRASS2 = 0xc9d2dc, 0x8d98a6, 0x33373f, 0x24272e, 0xf2b838, 0xb97a1c
MATTE, PAINT, GLASS, METAL, SKIN, WET, CLOTH, HAIR, LEAF, PLASTIC, WOOD = range(11)
FRONT, BACK, TOP = (0, 180, 0), None, (-90, 0, 0)          # where a label looks: -z, +z, up (read from +z)
TOPF = (-90, 180, 0)                                       # up, read by somebody who stands at -z


def two(a, b, hi, lo, ax=1, f=9.0, spot=None, amt=0.5):
    """Light above, dark below, a little uneven; spots of a third colour (rust, wear)."""
    def fn(x, y, z):
        c = mix(a, b, sst(hi, lo, (x, y, z)[ax])); c = mix(c, 0xffffff, 0.05 * noise(x, y, z, f))
        return mix(c, spot, amt * sst(0.35, 0.7, noise(x + 3, y, z, f * 2.2))) if spot is not None else c
    return fn


def shell(p, rows, pick, crease=50, cap=True):
    """A skin over rings of points: rows[j][i]. pick(i, j) -> (colour, class) of the quad after ring j, corner i. Closed ends."""
    n, m = len(rows[0]), len(rows); vs = [q for r in rows for q in r]
    fs = [((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i), pick(i, j)) for j in range(m - 1) for i in range(n)]
    if cap: fs += [(tuple(reversed(range(n))), pick(0, 0)), (tuple((m - 1) * n + i for i in range(n)), pick(0, m - 2))]
    from mathutils import Vector
    V = [Vector(v) for v in vs]; vol = sum(V[f[0]].dot(V[f[i]].cross(V[f[i + 1]])) for f, _ in fs for i in range(1, len(f) - 1))
    g = {}
    for f, c in fs: g.setdefault(id(c[0]) if callable(c[0]) else c[0], (c, []))[1].append(f if vol > 0 else f[::-1])
    for (c, k), q in g.values(): p._ngon(vs, q, c, k, None, crease, None)


def face(q, r, look=(0.12, 0.05), brow=0.0, col=INK):
    """Two eyes and a smile on a flat label."""
    for s in (-1, 1): q.disc(r * 0.16, col, WET, (s * r * 0.36, r * 0.18, 0), seg=9, ry=r * 0.22, off=0.0016); q.disc(r * 0.05, W, WET, (s * r * 0.36 + r * look[0] * 0.5, r * 0.27, 0), seg=6, off=0.0026)
    q.tube([(-r * 0.42, -r * 0.18, 0), (-r * 0.2, -r * 0.42, 0), (r * 0.2, -r * 0.42, 0), (r * 0.42, -r * 0.18, 0)], r * 0.06, col, WET, 4, n=8)


def lid():
    p = P("s_en_lid")
    def dent(x, y, z):   # one big dent, one on the rim, a rim that is no longer quite round
        d = math.exp(-((x - 0.09) ** 2 + (z + 0.07) ** 2) / 0.0022) * 0.026 + math.exp(-((x + 0.1) ** 2 + (z - 0.06) ** 2) / 0.0012) * 0.012
        r = math.hypot(x, z); e = sst(0.17, 0.22, r); a = math.atan2(z, x)
        return (x, y - d * sst(0.22, 0.17, r) + e * (0.006 * math.sin(a * 2 + 0.6) + 0.012 * math.exp(-((a - 2.2) / 0.2) ** 2)), z)
    col = lambda x, y, z: mix(mix(0xdfe6ee, 0x9aa6b4, 0.5 + 0.5 * math.sin(math.atan2(z, x) * 3 + 0.5) * noise(x, y, z, 6)), 0x9a6a3a, 0.45 * sst(0.4, 0.8, noise(x, y, z, 21)))
    p.lathe([(0, 0.052), (0.1, 0.043), (0.186, 0.012), (0.19, -0.014)], 0x7d8794, METAL, 24, "y", warp=dent, caps=False, inv=True)
    p.lathe([(0.19, -0.014), (0.201, -0.012), (0.217, 0.0), (0.22, 0.004), (0.203, 0.011)], 0xaeb8c4, METAL, 24, "y", warp=dent, caps=False)
    p.lathe([(0.203, 0.011), (0.176, 0.031)], 0xc22f20, PLASTIC, 24, "y", warp=dent, caps=False)
    p.lathe([(0.176, 0.031), (0.13, 0.049), (0.08, 0.0585), (0.03, 0.062)], col, METAL, 24, "y", warp=dent, caps=False)
    p.lathe([(0.038, 0.06), (0.034, 0.068), (0.014, 0.075), (0.014, 0.086), (0.03, 0.094), (0.036, 0.104), (0.03, 0.115), (0.012, 0.122)], grad(0x4a4450, 0x201d28, 1, 0.12, 0.07), PLASTIC, 14, "y")
    p.lathe([(0.009, 0.121), (0.008, 0.125), (0, 0.126)], STEEL, METAL, 7, "y")
    return p


def meter():
    p = P("s_en_meter"); q = p.inside((0, 0.0, -0.03))
    q.rbox((0.1, 0.145, 0.042), 0.014, two(0x58c7b4, 0x2b8a84, 0.08, -0.08), PLASTIC, (0, 0.0025, 0))
    q.rbox((0.104, 0.03, 0.046), 0.012, 0x2f3442, PLASTIC, (0, -0.056, 0), s=0)
    q.lathe([(0.013, 0.07), (0.013, 0.082), (0.022, 0.085), (0.022, 0.092)], STEEL, METAL, 10, "y")
    q.ball((0, 0.11, 0), (0.026, 0.025, 0.0245), lambda x, y, z: mix(0x4a4654, 0x2a2733, 0.5 + 0.5 * noise(x, y, z, 9)), CLOTH, 12, 8)
    d = q.inside((0, 0.02, 0.0205))
    d.slab([(-0.044, -0.02), (0.044, -0.02), (0.044, 0.018), (0.034, 0.041), (0, 0.047), (-0.034, 0.041), (-0.044, 0.018)], 0.0035, 0x2f3442, PLASTIC, bev=0.0015)
    pts = lambda r0, r1, a, b, n=5: [(math.sin(a + (b - a) * i / n) * r1, -0.014 + math.cos(a + (b - a) * i / n) * r1) for i in range(n + 1)] + [(math.sin(b - (b - a) * i / n) * r0, -0.014 + math.cos(b - (b - a) * i / n) * r0) for i in range(n + 1)]
    d.sheet([(-0.039, -0.016), (0.039, -0.016), (0.039, 0.017), (0.031, 0.037), (0, 0.0425), (-0.031, 0.037), (-0.039, 0.017)], 0xfffbe8, PLASTIC, (0, 0, 0.0035), off=0.0005)
    for a, b, c in ((-0.95, -0.3, 0x59b85a), (-0.3, 0.35, YEL), (0.35, 0.95, RED)): d.sheet(pts(0.034, 0.045, a, b), c, PLASTIC, (0, 0, 0.0035), off=0.0012)
    d.slab([(-0.0028, -0.004), (0.0028, -0.004), (0.0009, 0.05), (-0.0009, 0.05)], 0.0008, INK, PLASTIC, (0, -0.012, 0.0062), (0, 0, -42)); d.lathe([(0.0065, 0.004), (0.0065, 0.0065), (0.003, 0.008)], RED, PLASTIC, 9, at=(0, -0.012, 0))
    q.text("SHH!", 0.021, W, PLASTIC, (0, -0.0225, 0.021), off=0.0012, res=1)
    for i, c in enumerate((RED, YEL, W)): q.lathe([(0.0085, -0.002), (0.0085, 0.003), (0.006, 0.0052)], c, PLASTIC, 9, at=(-0.028 + i * 0.028, -0.0555, 0.0225))
    q.patch(0.07, 0.05, W, PLASTIC, (0, 0.03, -0.021), FRONT); q.text("QUIET\nPOLICE", 0.02, 0xc43325, PLASTIC, (0, 0.036, -0.021), FRONT, off=0.003, res=1)
    q.tube([(0.049, -0.05, 0), (0.06, -0.075, 0.004), (0.05, -0.105, 0.0), (0.038, -0.1, -0.004), (0.042, -0.07, 0)], 0.003, 0xc43325, CLOTH, 4, n=11)
    return p


def brass(x, y, z): return mix(mix(0xffd866, 0xc98a22, sst(0.05, -0.06, y)), 0x8f6a2a, 0.45 * sst(0.45, 0.8, noise(x, y, z, 23)))


def trumpet():
    p = P("s_en_trumpet"); T1, T2 = 0.0095, 0.0105
    # mouthpiece, lead pipe, tuning slide in front, back into the valves
    p.lathe([(0.0085, 0.095), (0.009, 0.135), (0.0175, 0.156), (0.019, 0.165), (0.015, 0.168), (0, 0.155)], STEEL, METAL, 11, at=(0.016, 0.036, 0))
    p.tube([(0.016, 0.036, 0.1), (0.016, 0.036, -0.05), (0.016, 0.036, -0.15), (0.016, 0.026, -0.178), (0.016, 0.0, -0.19), (0.016, -0.026, -0.178), (0.016, -0.036, -0.15), (0.016, -0.036, -0.05), (0.01, -0.036, 0.0)], T1, brass, METAL, 7, n=15, crease=70)
    for y in (0.036,): p.lathe([(0.0128, -0.012), (0.0128, 0.012)], STEEL, METAL, 9, at=(0.016, y, -0.128), crease=30)
    # out of the valves, round the back, the long bell
    p.tube([(-0.008, -0.036, 0.0), (-0.016, -0.036, 0.05), (-0.016, -0.034, 0.085), (-0.016, -0.02, 0.108), (-0.016, 0.0, 0.115), (-0.016, 0.02, 0.108), (-0.016, 0.034, 0.085), (-0.016, 0.036, 0.05), (-0.016, 0.036, -0.09)], T2, brass, METAL, 7, n=13, crease=70)
    p.lathe([(0.0105, -0.08), (0.0165, -0.2), (0.025, -0.25), (0.038, -0.288), (0.058, -0.314), (0.081, -0.328), (0.079, -0.334), (0.052, -0.318), (0.03, -0.283)],
            lambda x, y, z: mix(0xffd460, 0xc78a24, sst(0.05, -0.08, y)), METAL, 24, at=(-0.016, 0.036, 0), crease=60)
    p.disc(0.03, 0x5b3a12, MATTE, (-0.016, 0.036, -0.283), FRONT, 14, off=0.0)
    # three valves with pearl buttons, their slides
    for i, z in enumerate((0.036, 0.0, -0.036)):
        up = 0.0 if i != 1 else -0.008   # the middle one is pressed
        p.lathe([(0.012, -0.075), (0.0155, -0.068), (0.0145, 0.054), (0.0168, 0.06), (0.005, 0.071), (0.0045, 0.085 + up), (0.0125, 0.088 + up)], brass, METAL, 9, "y", (0, 0, z))
        p.lathe([(0.0125, 0.088 + up), (0.0115, 0.0935 + up), (0.006, 0.0955 + up)], 0xf7f1ff, WET, 9, "y", (0, 0, z))
    p.tube([(-0.012, 0.012, 0.036), (-0.045, 0.012, 0.036), (-0.058, 0.005, 0.036), (-0.058, -0.01, 0.036), (-0.045, -0.016, 0.036), (-0.012, -0.016, 0.036)], 0.0065, brass, METAL, 5, n=8)
    p.tube([(0.012, 0.01, -0.036), (0.012, 0.01, -0.09), (0.014, 0.002, -0.105), (0.012, -0.012, -0.09), (0.012, -0.012, -0.036)], 0.0065, brass, METAL, 5, n=8)
    p.ring(0.013, 0.003, STEEL, METAL, 9, 4, (0.004, 0.058, -0.075), ax="x")
    # a plaster on the bell, a ribbon that came off a present
    p.lathe([(0.0175, -0.192), (0.0205, -0.218)], PNK, CLOTH, 12, at=(-0.016, 0.036, 0), lump=lambda t, a: 1.1, caps=False)
    q = p.inside((-0.016, 0.058, -0.205))
    for s in (-1, 1):
        q.tube([(0, 0, 0), (s * 0.02, 0.016, 0.004), (s * 0.034, 0.008, 0), (s * 0.018, -0.002, -0.002), (0, 0, 0)], 0.006, PNK, CLOTH, 4, n=6, flat=0.35, ends=False, up=(0, 0, 1)); q.tube([(0, 0, 0), (s * 0.022, -0.016, 0.012), (s * 0.03, -0.045, 0.006)], 0.0065, 0xe2487d, CLOTH, 4, flat=0.3, ends=False, up=(0, 0, 1))
    q.ball((0, 0.001, 0), 0.0075, 0xe2487d, CLOTH, 7, 5)
    return p


def tuba():
    p = P("s_en_tuba"); g = lambda x, y, z: mix(mix(0xffd866, 0xb97a1c, sst(0.16, -0.16, x + y * 0.4)), 0x8f6a2a, 0.4 * sst(0.45, 0.8, noise(x, y, z, 11)))
    # the big bow: from the valves down, round the bottom, up into the bell
    path = [(0.115, 0.17, 0.115), (0.135, 0.08, 0.11), (0.135, -0.08, 0.105), (0.11, -0.19, 0.1), (0.04, -0.243, 0.095), (-0.04, -0.243, 0.09), (-0.108, -0.19, 0.088), (-0.126, -0.08, 0.088), (-0.12, 0.05, 0.088), (-0.105, 0.17, 0.085)]
    p.tube(path, [0.026, 0.03, 0.034, 0.04, 0.045, 0.049, 0.053, 0.056, 0.058, 0.062], g, METAL, 10, n=18, crease=80, ends=False)
    b = p.inside((-0.104, 0.165, 0.086), (-20, 0, -13))
    b.lathe([(0.061, 0), (0.076, 0.11), (0.095, 0.165), (0.127, 0.21), (0.17, 0.244), (0.203, 0.262), (0.2, 0.271), (0.16, 0.256), (0.11, 0.215), (0.06, 0.12)], lambda x, y, z: mix(0xffdc74, 0xc2831f, sst(0.27, 0.0, y) * 0.8), METAL, 24, "y", crease=70)
    b.disc(0.066, 0x4b2f10, MATTE, (0, 0.13, 0), TOP, 14)
    # inner coils
    p.tube([(0.115, 0.17, 0.115), (0.09, 0.215, 0.115), (0.03, 0.228, 0.115), (-0.03, 0.2, 0.12), (-0.05, 0.12, 0.125), (-0.05, -0.05, 0.125), (-0.03, -0.13, 0.12), (0.02, -0.16, 0.115), (0.065, -0.13, 0.115), (0.075, -0.05, 0.11), (0.06, 0.02, 0.08)], [0.026, 0.024, 0.022, 0.021, 0.02, 0.018, 0.017], g, METAL, 7, n=18, crease=80)
    for x, y, z, r, ry in ((0.136, -0.02, 0.107, 0.037, 0), (-0.126, -0.08, 0.088, 0.0595, 0), (-0.05, 0.03, 0.125, 0.0225, 0)): p.lathe([(r, -0.012), (r + 0.003, -0.009), (r + 0.003, 0.009), (r, 0.012)], STEEL, METAL, 12, "y", (x, y, z), caps=False)
    for y in (0.09, -0.1): p.tube([(-0.12, y, 0.095), (-0.05, y, 0.122)], 0.008, STEEL, METAL, 5); p.tube([(0.07, y, 0.112), (0.135, y, 0.108)], 0.008, STEEL, METAL, 5)
    # valves in front, where the hands are
    for i in range(3):
        x = 0.052 - i * 0.042; q = p.inside((x, 0.0, 0.05))
        q.lathe([(0.014, -0.085), (0.02, -0.075), (0.0175, 0.05), (0.0208, 0.058), (0.005, 0.071), (0.005, 0.09 - 0.01 * (i == 1)), (0.016, 0.094 - 0.01 * (i == 1))], g, METAL, 9, "y")
        q.lathe([(0.016, 0.094 - 0.01 * (i == 1)), (0.0145, 0.1 - 0.01 * (i == 1)), (0.007, 0.1025 - 0.01 * (i == 1))], 0xf7f1ff, WET, 9, "y")
        q.tube([(0, -0.02, 0), (0.0, -0.022, 0.05), (0, -0.04, 0.062), (0, -0.058, 0.05), (0, -0.06, 0)], 0.009, g, METAL, 5, n=6)
    p.tube([(-0.045, 0.02, 0.05), (-0.085, 0.024, 0.045), (-0.1, 0.02, 0.06)], 0.011, g, METAL, 6, n=6)
    p.tube([(-0.05, -0.02, 0.026), (-0.02, -0.024, 0.012), (0.04, -0.024, 0.012), (0.07, -0.02, 0.026)], 0.009, 0x7a3b22, CLOTH, 6, n=8)   # a leather hand guard: the left hand
    # the lead pipe comes over to the player
    p.tube([(0.06, 0.02, 0.05), (0.1, 0.06, 0.07), (0.105, 0.13, 0.13), (0.07, 0.185, 0.18), (0.03, 0.2, 0.225)], [0.011, 0.0105, 0.01, 0.009], g, METAL, 7, n=12)
    p.lathe([(0.009, 0), (0.011, 0.02), (0.02, 0.034), (0.024, 0.044), (0.02, 0.049), (0.012, 0.038), (0, 0.03)], STEEL, METAL, 12, at=(0.028, 0.2, 0.22), rot=(-8, -10, 0))
    # a dent with a cross of tape, a sticker of a small oompah
    q = p.inside((-0.128, -0.02, 0.032), (0, 180, 8)); q.patch(0.055, 0.018, 0xff9fbe, CLOTH, (0, 0, 0), (0, 0, 40), cylx=0.056, off=0.002); q.patch(0.055, 0.018, 0xffb7cf, CLOTH, (0, 0, 0), (0, 0, -45), cylx=0.056, off=0.0035)
    return p


def drum():
    p = P("s_en_drum"); N, R = 8, 0.222
    red = lambda x, y, z: mix(mix(0xd93a2b, 0x9a1d22, sst(0.12, -0.18, y)), 0xffffff, 0.05 * noise(x, y, z, 14))
    p.lathe([(R, -0.15), (R, 0.15)], red, PLASTIC, 32, "y", caps=False)
    for s in (-1, 1):
        p.lathe([(R, s * 0.142), (0.241, s * 0.142), (0.25, s * 0.15), (0.25, s * 0.198), (0.243, s * 0.21), (0.228, s * 0.21), (0.222, s * 0.196)], lambda x, y, z: mix(0xdcc495, 0xb58a4e, sst(0.2, -0.2, y) * 0.6 + 0.3 * sst(0.1, 0.6, noise(x, y, z, 10))), PLASTIC, 32, "y", caps=False, crease=40)
        p.lathe([(0.224, s * 0.196), (0.21, s * 0.2), (0, s * 0.2)], lambda x, y, z: mix(0xe9dfc8, 0xb39c74, 0.75 * sst(0.11, 0.0, math.hypot(x - 0.03, z + 0.02)) * (0.7 + 0.3 * noise(x, y, z, 30)) + 0.4 * sst(0.19, 0.224, math.hypot(x, z))), CLOTH, 32, "y", caps=False)
    # the cord goes up and down, a leather ear pulls every pair together
    pts = []
    for i in range(N * 2): a = i / (N * 2) * TAU; pts.append((math.cos(a) * 0.231, 0.143 if i % 2 else -0.143, math.sin(a) * 0.231))
    for i in range(N * 2):
        a, b = pts[i], pts[(i + 1) % (N * 2)]; m = tuple((a[k] + b[k]) / 2 * (1.0 if k == 1 else 1.02) for k in range(3)); p.tube([a, m, b], 0.0055, 0xfff1cf, CLOTH, 4, ends=False)
        if i % 2:
            c = i / (N * 2) * TAU; q = p.inside((math.cos(c) * 0.226, 0.075, math.sin(c) * 0.226), (0, 90 - math.degrees(c), 0))
            q.slab([(-0.03, 0.026), (0.03, 0.026), (0.016, -0.03), (0, -0.038), (-0.016, -0.03)], 0.0085, 0x8a4a24, CLOTH, bev=0.004)
    for i in range(N): # brass claws over the hoops
        a = (i * 2 + 1) / (N * 2) * TAU; q = p.inside((math.cos(a) * 0.249, 0, math.sin(a) * 0.249), (0, 90 - math.degrees(a), 0))
        q.rbox((0.022, 0.036, 0.01), 0.004, BRASS, METAL, (0, 0.163, 0.0), s=0)
    # the badge in front: a star that smiles
    q = p.inside((0, 0, 0), FRONT); q.disc(0.088, YEL, PLASTIC, (0, -0.005, 0), seg=22, cylx=R, off=0.0065); q.disc(0.078, BLU, PLASTIC, (0, -0.005, 0), seg=22, cylx=R, off=0.0085); q.star(0.072, W, PLASTIC, (0, -0.007, 0), cylx=R, off=0.0105, r2=0.56)
    e = p.inside((0, -0.007, -R - 0.0115), FRONT)
    for s in (-1, 1): e.disc(0.0065, INK, WET, (s * 0.015, 0.007, 0), seg=8, ry=0.01, off=0.001)
    e.tube([(-0.017, -0.01, 0), (-0.008, -0.02, 0), (0.008, -0.02, 0), (0.017, -0.01, 0)], 0.0028, INK, WET, 4, n=6)
    for s in (-1, 1): # hooks for the braces, at the player's side
        a = math.radians(90 + s * 32); q = p.inside((math.cos(a) * 0.252, 0.17, math.sin(a) * 0.252), (0, 90 - math.degrees(a), 0)); q.ring(0.017, 0.0045, STEEL, METAL, 12, 5, (0, 0.012, 0.004))
    return p


def drumstick():
    p = P("s_en_drumstick")
    wood = lambda x, y, z: mix(mix(0xf0c583, 0xc08a48, sst(0.01, -0.012, y)), 0x8a5a28, 0.35 * sst(0.2, 0.7, noise(x * 5, y * 5, z, 13)))
    p.lathe([(0.006, 0.062), (0.0115, 0.058), (0.0135, 0.05), (0.0135, 0.0), (0.013, -0.15), (0.0105, -0.25), (0.0065, -0.303), (0.0062, -0.309), (0.0105, -0.316), (0.0125, -0.325), (0.0095, -0.335), (0.003, -0.34)], wood, WOOD, 12)
    for z, c in ((-0.052, RED), (-0.063, W), (-0.074, RED)): p.lathe([(0.0138, z - 0.0055), (0.0148, z - 0.003), (0.0148, z + 0.003), (0.0138, z + 0.0055)], c, PLASTIC, 12)
    p.lathe([(0.0142, 0.046), (0.0155, 0.04), (0.0155, -0.03), (0.0142, -0.036)], 0x2f5fa8, CLOTH, 12); 
    p.tube([(math.cos(t) * 0.0155, math.sin(t) * 0.0155, 0.038 - t * 0.0045) for t in [i * 0.6 for i in range(26)]], 0.0022, 0x8fbcf0, CLOTH, 3, ends=False)
    p.lathe([(0.0114, -0.232), (0.0125, -0.236), (0.0121, -0.25), (0.0104, -0.254)], 0xffa9c4, CLOTH, 12)   # mended
    return p


def triangle():
    p = P("s_en_triangle"); h, w, c = 0.19, 0.103, -0.2
    A = lambda x, y: (x, c + y, 0)
    pts = [A(-0.082, -h / 2), A(0.06, -h / 2), A(0.092, -h / 2), A(w, -h / 2 + 0.008), A(w - 0.006, -h / 2 + 0.028), A(0.055, 0.0), A(0.013, h / 2 - 0.022), A(0, h / 2 - 0.007), A(-0.013, h / 2 - 0.022), A(-0.055, 0.0), A(-w + 0.004, -h / 2 + 0.024)]
    p.tube(pts, 0.0072, lambda x, y, z: mix(mix(0xf1f5fa, 0x93a0b0, sst(-0.12, -0.3, y)), 0xffffff, 0.25 * noise(x, y, z, 22)), METAL, 9, n=40)
    for a in (pts[0], pts[-1]): p.ball(a, 0.0092, STEEL, METAL, 8, 6)
    t = c + h / 2
    p.lathe([(0.0085, -0.009), (0.0098, -0.006), (0.0098, 0.006), (0.0085, 0.009)], RED, CLOTH, 9, "x", (0, t - 0.006, 0))
    p.tube([(-0.004, t - 0.004, 0.009), (-0.014, t + 0.04, 0.004), (-0.012, -0.035, 0), (-0.006, 0.004, 0), (0.0, 0.012, 0), (0.006, 0.004, 0), (0.012, -0.035, 0), (0.014, t + 0.04, -0.004), (0.004, t - 0.004, -0.009)], 0.0034, RED, CLOTH, 5, n=22)
    p.ball((0, t + 0.018, 0), (0.017, 0.012, 0.012), YEL, WOOD, 10, 7); p.tube([(0.004, t + 0.02, 0.01), (0.02, t - 0.006, 0.014), (0.017, t - 0.035, 0.012)], [0.0035, 0.0055], 0xc7301f, CLOTH, 5, n=6)
    return p


def beater():
    p = P("s_en_beater")
    p.lathe([(0.0055, 0.0), (0.0055, -0.148), (0.0075, -0.152), (0.0085, -0.158), (0.006, -0.16)], grad(0xeef3f8, 0x8b95a1, 1, 0.006, -0.006), METAL, 9)
    p.lathe([(0.003, 0.041), (0.01, 0.038), (0.0135, 0.03), (0.0115, 0.015), (0.0095, 0.0), (0.012, -0.018), (0.012, -0.03), (0.006, -0.036)], grad(0x4aa3f0, 0x1e5fb0, 1, 0.013, -0.013), PLASTIC, 12)
    for z in (0.004, -0.022): p.lathe([(0.0098 if z > 0 else 0.0122, z - 0.003), (0.0118 if z > 0 else 0.0135, z), (0.0098 if z > 0 else 0.0122, z + 0.003)], YEL, PLASTIC, 12)
    p.ring(0.0085, 0.002, 0xc7301f, CLOTH, 10, 4, (0, 0, 0.047), ax="x"); p.lathe([(0.0066, -0.135), (0.0078, -0.139), (0.0078, -0.146), (0.0066, -0.15)], RED, CLOTH, 9)
    return p


def _stripes(q, x0, x1, y0, y1, z, rot, n=7, sl=0.02):
    """Slanting white bars on a dark arm."""
    w = (x1 - x0) / n
    for i in range(n):
        a = x0 + i * w + w * 0.02; b = a + w * 0.5
        poly = [(max(x0, min(x1, x)), y) for x, y in ((a, y0), (b, y0), (b + sl, y1), (a + sl, y1))]
        if poly[1][0] - poly[0][0] > 0.004 or poly[2][0] - poly[3][0] > 0.004: q.sheet(poly, W if i % 3 else 0xffe9b8, PLASTIC, (0, 0, z), rot, off=0.001)


def clapboard():
    p = P("s_en_clapboard"); Z = -0.008; q = p.inside((0, 0, Z))
    slate = lambda x, y, z: mix(mix(0x33404a, 0x222b33, sst(0.2, 0.0, y)), 0xb8c4c8, 0.35 * sst(0.1, 0.8, noise(x * 1.6, y * 0.7, z, 12)))
    q.slab([(-0.176, 0.0), (0.176, 0.0), (0.18, 0.004), (0.18, 0.214), (-0.18, 0.214), (-0.18, 0.004)], 0.008, slate, MATTE, bev=0.003)
    q.rbox((0.36, 0.036, 0.022), 0.005, 0x23262e, PLASTIC, (0, 0.234, 0), s=0)
    for rot in (None, FRONT):
        s = q.inside((0, 0, 0), rot); _stripes(s, -0.176, 0.176, 0.2185, 0.2495, 0.011, None)
        for y, a, b in ((0.158, -0.168, 0.168), (0.104, -0.168, 0.168), (0.052, -0.168, 0.168)): s.patch(b - a, 0.0028, W, MATTE, ((a + b) / 2, y, 0.008), off=0.001)
        for x in (-0.055, 0.06): s.patch(0.0028, 0.05, W, MATTE, (x, 0.131, 0.008), off=0.001)
        if rot is None: s.text("TAKE 47", 0.05, YEL, MATTE, (0.0, 0.182, 0.008), off=0.0012, res=1); s.text("(smile)", 0.03, W, MATTE, (0, 0.024, 0.008), off=0.0012, res=1); continue
        s.text("THE BIG SCENE", 0.04, W, MATTE, (0.0, 0.184, 0.008), off=0.0012, res=1, sx=0.92)
        for x, a, b in ((-0.112, "ROLL", "3"), (0.002, "SCENE", "1"), (0.114, "TAKE", "47")): s.text(a, 0.015, 0xb9d8e6, MATTE, (x, 0.149, 0.008), off=0.0012, res=1); s.text(b, 0.038, YEL if b == "47" else W, MATTE, (x, 0.122, 0.008), off=0.0012, res=1)
        s.text("DIRECTOR", 0.015, 0xb9d8e6, MATTE, (-0.125, 0.088, 0.008), off=0.0012, res=1); s.text("somebody else", 0.03, 0xffc2d8, MATTE, (0.025, 0.074, 0.008), off=0.0012, res=1)
        s.text("no pigeons!", 0.026, W, MATTE, (0.045, 0.027, 0.008), (0, 0, 3), off=0.0012, res=1)
    # the hinge: a plate on both sides with a pin at (-0.18, 0.27)
    for s in (-1, 1): q.slab([(-0.192, 0.262), (-0.19, 0.278), (-0.18, 0.283), (-0.169, 0.279), (-0.15, 0.236), (-0.155, 0.222), (-0.178, 0.222)], 0.0015, STEEL, METAL, (0, 0, s * 0.0135)); q.screw((-0.18, 0.27, s * 0.0145), FRONT if s < 0 else None, 0.007, BRASS); q.screw((-0.165, 0.234, s * 0.0145), FRONT if s < 0 else None, 0.0045, slot=False)
    q.tube([(0.172, 0.215, 0), (0.19, 0.18, 0.006), (0.184, 0.13, 0.006)], 0.0025, YEL, CLOTH, 4, n=7); q.lathe([(0.005, 0.012), (0.0062, 0.008), (0.005, -0.02), (0.002, -0.022)], W, MATTE, 7, "y", (0.184, 0.118, 0.006))   # a piece of chalk on a string
    return p


def clapstick():
    p = P("s_en_clapstick"); q = p.inside((0, 0, -0.008))
    q.slab([(-0.01, -0.012), (0.0, -0.0165), (0.355, -0.0165), (0.36, -0.012), (0.36, 0.0125), (0.353, 0.0185), (0.0, 0.0165), (-0.01, 0.011)], 0.011, two(0x32363f, 0x1f2229, 0.02, -0.02), PLASTIC, bev=0.0035)
    for rot in (None, FRONT):
        s = q.inside((0, 0, 0), rot)
        if rot is None: _stripes(s, 0.03, 0.354, -0.013, 0.0145, 0.011, None, 7, -0.02)
        else: _stripes(s, -0.354, -0.03, -0.013, 0.0145, 0.011, None, 7, 0.02)
        s.lathe([(0.013, 0.01), (0.013, 0.0125), (0.0105, 0.0135)], STEEL, METAL, 12)
    for x in (0.09, 0.2, 0.31): q.screw((x, 0.0165, 0), TOP, 0.005, slot=False)
    q.rbox((0.05, 0.006, 0.02), 0.002, 0xd9a46a, CLOTH, (0.33, -0.0175, 0), s=0)    # felt, so that it does not wake the cat
    return p


def megaphone():
    p = P("s_en_megaphone"); Y = 0.085
    red = lambda x, y, z: mix(mix(0xdb3524, 0xa01c1a, sst(0.06, -0.1, y)), 0xffffff, 0.04 * noise(x, y, z, 14))
    cream = lambda x, y, z: mix(0xe8d9b8, 0xbfa477, sst(0.06, -0.11, y))
    a = (0, Y, 0)
    p.lathe([(0.028, 0.12), (0.04, 0.117), (0.044, 0.108), (0.044, 0.05), (0.05, 0.045), (0.05, 0.02), (0.042, 0.012)], cream, PLASTIC, 20, at=a)
    p.lathe([(0.042, 0.014), (0.045, -0.05), (0.055, -0.12), (0.071, -0.19), (0.092, -0.25)], red, PLASTIC, 28, at=a, caps=False)
    p.lathe([(0.092, -0.25), (0.11, -0.283), (0.119, -0.291), (0.119, -0.3), (0.112, -0.3), (0.09, -0.27)], cream, PLASTIC, 28, at=a, caps=False)
    p.lathe([(0.09, -0.27), (0.066, -0.2), (0.044, -0.1), (0.03, -0.04), (0, -0.04)], lambda x, y, z: mix(0xf2dcb4, 0x5a2a22, sst(-0.27, -0.1, z)), PLASTIC, 28, at=a, caps=False, inv=True)
    p.lathe([(0.03, -0.05), (0.036, -0.17), (0.032, -0.19), (0.016, -0.2), (0, -0.202)], cream, PLASTIC, 14, at=a)
    # the grip with its trigger and the battery lid
    p.slab([(-0.022, 0.055), (0.03, 0.055), (0.026, 0.0), (0.034, -0.06), (0.04, -0.092), (0.03, -0.1), (-0.004, -0.1), (-0.012, -0.09), (-0.017, -0.04)], 0.0175, two(0x3a3f4c, 0x23262e, 0.05, -0.1), PLASTIC, (0, 0, 0), (0, -90, 0), bev=0.007)
    p.tube([(0, 0.018, -0.02), (0, 0.004, -0.031), (0, -0.016, -0.028)], [0.008, 0.007], YEL, PLASTIC, 7, n=6)
    for y in (-0.03, -0.048, -0.066): p.tube([(-0.0165, y, 0.0), (0, y, -0.022), (0.0165, y, 0.0)], 0.0035, 0x6a7186, PLASTIC, 4, ends=False)
    p.disc(0.029, 0x2b2740, PLASTIC, (0, Y, 0.12), None, 16, off=0.0006); p.lathe([(0.013, 0.12), (0.013, 0.126), (0.009, 0.129)], RED, PLASTIC, 12, at=(0.0, Y + 0.002, 0)) 
    p.lathe([(0.011, 0), (0.011, 0.012), (0.007, 0.015)], YEL, PLASTIC, 10, "y", (0, Y + 0.042, 0.08))    # the volume wheel, on full
    p.tube([(-0.05, Y, 0.03), (-0.075, Y - 0.05, 0.05), (-0.068, Y - 0.12, 0.055), (-0.03, Y - 0.17, 0.035), (0, Y - 0.18, 0.02)], 0.0058, 0x3d2f78, CLOTH, 5, n=12)
    # letters round the horn on both sides
    for s in (-1, 1):
        q = p.inside((s * 0.0568, Y + 0.0, -0.125), (0, s * 90 + s * 0, 0)); tilt = lambda x, y, z, s=s: (x, y, z + (x * s) * 0.225 + 0.0045 + 1.1 * x * x - y * y * 8)
        q.text("LOUDER", 0.036, W, PLASTIC, warp=tilt, res=1, sx=0.95)
    return p


def dirchair():
    p = P("s_en_dirchair")
    wood = lambda x, y, z: mix(mix(0xd79a55, 0xa5662d, sst(0.9, 0.0, y)), 0x7a4518, 0.4 * sst(0.15, 0.75, noise(x * 2, y * 0.8, z * 2, 9)))
    lw = lambda x, y, z: mix(0xd89b57, 0x9a5c28, 0.5 + 0.5 * noise(x * 4, y * 4, z, 8))
    can = lambda x, y, z: mix(mix(0x2f8f8a, 0x1f6468, sst(1.2, 0.5, y)), 0xffffff, 0.06 * noise(x, y, z, 26))
    X, B = 0.275, 0.22
    def stick(a, b, w=0.034, d=0.02, up=(0, 0, 1)): p.tube([a, tuple((a[i] + b[i]) / 2 for i in range(3)), b], w / 2 * 1.2, wood, WOOD, 8, flat=d / w, up=up)
    for s in (-1, 1):
        p.rbox((0.04, 0.036, 0.54), 0.01, lw, WOOD, (s * X, 0.02, 0), s=1); p.rbox((0.036, 0.04, 0.46), 0.01, lw, WOOD, (s * X, 0.605, 0), s=0)
        p.rbox((0.062, 0.026, 0.5), 0.012, lw, WOOD, (s * (X + 0.004), 0.862, -0.012))
        stick((s * X, 0.6, -0.19), (s * X, 0.856, -0.19)); p.tube([(s * X, 0.6, B - 0.01), (s * X, 0.88, B), (s * X, 1.17, B)], 0.018, wood, WOOD, 9); p.ball((s * X, 1.178, B), (0.02, 0.014, 0.02), BRASS, METAL, 10, 6)
        for z, k in ((-0.2, 1), (-0.178, -1), (0.2, 1), (0.178, -1)):
            if k == s: stick((-s * X, 0.035, z), (s * X, 0.6, z), 0.036, 0.018)
        p.ball((s * (X + 0.012), 0.6, -0.19), (0.012, 0.011, 0.011), BRASS, METAL, 8, 5); p.ball((s * (X + 0.012), 0.6, B - 0.01), (0.012, 0.011, 0.011), BRASS, METAL, 8, 5)
    for z in (-0.214, 0.214): p.lathe([(0.014, -0.004), (0.014, 0.004), (0.009, 0.008)], BRASS, METAL, 9, at=(0, 0.317, z), rot=FRONT if z < 0 else None)
    p.tube([(-X, 0.21, -0.225), (X, 0.21, -0.225)], 0.017, wood, WOOD, 8)     # the foot rail, worn where the boots go
    for s in (-1, 1): p.tube([(s * X, 0.03, -0.215), (s * X, 0.21, -0.225)], 0.014, wood, WOOD, 6)
    # the seat hangs between its rails; the back is a flat cloth round the two posts
    n = 14; rows = []
    for z in [-0.2, -0.197, -0.1, 0, 0.1, 0.197, 0.2]:
        top, bot = [], []
        for i in range(n + 1):
            u = i / n * 2 - 1; y = 0.623 - 0.052 * (1 - u * u) ** 0.9 - 0.006 * (1 - (z / 0.2) ** 2) * (1 - u * u); e = 0.004 if abs(z) < 0.199 else 0.0015
            top.append((u * 0.292, y + e, z)); bot.append((u * 0.292, y - e, z))
        rows.append(top + bot[::-1])
    shell(p, rows, lambda i, j: (can, CLOTH))
    for s in (-1, 1): p.rbox((0.012, 0.05, 0.4), 0.005, can, CLOTH, (s * 0.297, 0.602, 0), s=0)
    p.rbox((0.505, 0.215, 0.012), 0.005, can, CLOTH, (0, 1.035, B - 0.016), s=0); 
    for s in (-1, 1): p.lathe([(0.0235, 0.9285), (0.0265, 0.934), (0.0265, 1.136), (0.0235, 1.1415)], can, CLOTH, 12, "y", (s * X, 0, B)); p.patch(0.004, 0.19, 0xf7dfa8, CLOTH, (s * 0.243, 1.035, B - 0.0225), FRONT, off=0.001); p.patch(0.004, 0.19, 0xf7dfa8, CLOTH, (s * 0.243, 1.035, B - 0.0095), off=0.001)
    # the script in its pocket, a megaphone-sized coffee ring on the arm
    q = p.inside((X + 0.03, 0.72, -0.02), (0, 90, 0)); q.rbox((0.2, 0.17, 0.024), 0.008, 0xe0a43a, CLOTH, (0, 0, 0), s=0); q.patch(0.17, 0.004, 0xfff0c8, CLOTH, (0, 0.066, 0.012), off=0.001)
    q.rbox((0.145, 0.2, 0.012), 0.004, W, MATTE, (-0.005, 0.055, -0.003), (0, 0, 7), s=0); q.text("SCRIPT", 0.03, RED, MATTE, (0.012, 0.122, 0.0035), (0, 0, 7), res=1); q.star(0.034, W, CLOTH, (0, -0.012, 0.012), off=0.002)
    p.ring(0.02, 0.0016, 0x6a3a18, MATTE, 16, 3, (-X - 0.004, 0.8755, -0.12), ax="y", flat=0.4)
    return p


def filmcam():
    p = P("s_en_filmcam"); Y = 1.45
    blk = two(0x4c5566, 0x262b36, 1.62, 1.3, spot=0xb9a27c, amt=0.35); wood = lambda x, y, z: mix(mix(0xc98a48, 0x8d5424, sst(1.2, 0.1, y)), 0x6a3b14, 0.35 * sst(0.1, 0.7, noise(x * 2, y * 0.7, z * 2, 9)))
    p.rbox((0.2, 0.28, 0.4), 0.035, lambda x, y, z: blk(x, y + Y, z), METAL, (0, Y, 0.0))
    p.rbox((0.012, 0.225, 0.33), 0.005, 0x7a2f2a, CLOTH, (0.099, Y, 0), s=0); p.rbox((0.012, 0.225, 0.33), 0.005, 0x7a2f2a, CLOTH, (-0.099, Y, 0), s=0)     # leather sides
    for s in (-1, 1):
        for y, z in ((-0.095, 0.145), (0.095, -0.145)): p.screw((s * 0.1045, Y + y, z), (0, s * 90, 0), 0.0095, BRASS, slot=False)
    # lens and its hood: the glass ends at z -0.35
    a = (0, Y, 0)
    p.lathe([(0.075, -0.19), (0.075, -0.215), (0.062, -0.222), (0.06, -0.31), (0.073, -0.318), (0.076, -0.35), (0.066, -0.352), (0.056, -0.325)], grad(0x596275, 0x23272f, 1, 0.06, -0.06), METAL, 22, at=a, crease=35)
    p.lathe([(0.0615, -0.258), (0.068, -0.262), (0.068, -0.284), (0.0615, -0.288)], BRASS, METAL, 22, at=a)
    p.ball((0, Y, -0.322), (0.056, 0.056, 0.016), lambda x, y, z: mix(0x9fe0ff, 0x243a7a, sst(0.75, -0.5, y + x * 0.4)), WET, 18, 7, ax="z"); p.disc(0.012, W, WET, (-0.02, Y + 0.022, -0.338), FRONT, 9, 0.016, off=0.001)
    p.slab([(-0.1, 0), (0.1, 0), (0.085, 0.085), (-0.085, 0.085)], 0.004, 0x2b303b, METAL, (0, Y + 0.075, -0.33), (-62, 0, 0), bev=0.002)    # the flap over the lens
    for s in (-1, 1): p.tube([(s * 0.05, Y + 0.13, -0.19), (s * 0.05, Y + 0.105, -0.35)], 0.006, STEEL, METAL, 5)
    # two reels in their round boxes, a strap of film between them
    for z, y, r in ((-0.115, Y + 0.275, 0.145), (0.155, Y + 0.255, 0.125)):
        q = p.inside((0.0, y, z))
        q.lathe([(r - 0.014, -0.04), (r, -0.032), (r, 0.032), (r - 0.014, 0.04)], two(0x5a6476, 0x2c313d, 0.14, -0.14, 1), METAL, 24, "x", crease=40)
        for s in (-1, 1):
            f = q.inside((s * 0.04, 0, 0), (0, s * 90, 0)); f.lathe([(r - 0.012, 0), (r - 0.018, 0.006), (r - 0.026, 0)], STEEL, METAL, 20, caps=False)
            for i in range(5): t = i / 5 * TAU + 0.3; f.disc(r * 0.235, 0xf3b23c, PLASTIC, (math.cos(t) * r * 0.5, math.sin(t) * r * 0.5, 0), seg=9, off=0.001)
            f.lathe([(0.022, 0), (0.016, 0.016)], BRASS, METAL, 9)
        q.rbox((0.055, 0.05, 0.06), 0.01, 0x2f3542, METAL, (0, -r + 0.004, 0.0), s=0)
    # view finder at the back, the crank, a red lamp, a sticker
    p.tube([(-0.062, Y + 0.085, 0.18), (-0.062, Y + 0.085, 0.27)], 0.022, 0x2b303b, METAL, 10); p.lathe([(0.022, 0.265), (0.036, 0.28), (0.04, 0.3), (0.034, 0.303), (0.02, 0.285)], RUB, PLASTIC, 14, at=(-0.062, Y + 0.085, 0))
    p.lathe([(0.026, 0.1), (0.026, 0.118), (0.014, 0.124), (0.012, 0.135)], BRASS, METAL, 12, "x", (0, Y - 0.03, 0.06)); p.tube([(0.133, Y - 0.03, 0.06), (0.136, Y - 0.075, 0.1), (0.136, Y - 0.1, 0.122)], 0.0085, STEEL, METAL, 6, flat=0.6); p.lathe([(0.008, 0.13), (0.016, 0.142), (0.018, 0.165), (0.012, 0.184)], RED, PLASTIC, 10, "x", (0, Y - 0.1, 0.122))
    p.ball((0.06, Y + 0.142, 0.16 - 0.34), (0.014, 0.014, 0.014), 0xff4a36, WET, 9, 6)
    q = p.inside((-0.106, Y + 0.005, -0.03), (0, -90, 0)); q.disc(0.062, YEL, PLASTIC, seg=20, off=0.0); q.text("TAKE\n47", 0.043, INK, PLASTIC, (0, 0.017, 0), off=0.0016, res=1)
    q = p.inside((0, Y - 0.02, 0.2)); q.patch(0.1, 0.06, W, PLASTIC, (0.02, -0.03, 0), off=0.001); q.text("SMILE", 0.03, RED, PLASTIC, (0.02, -0.03, 0), off=0.002, res=1)
    # the tripod: a brass head, a pan handle, three double legs with spikes
    p.lathe([(0.0, 1.315), (0.085, 1.315), (0.085, 1.295), (0.05, 1.285), (0.045, 1.25), (0.072, 1.235), (0.072, 1.2), (0.03, 1.18), (0.0, 1.17)], grad(0xf2c05a, 0x9b6a1e, 1, 1.32, 1.18), METAL, 16, "y", crease=40)
    p.tube([(0.02, 1.27, 0.03), (0.07, 1.22, 0.2), (0.1, 1.17, 0.36)], 0.009, STEEL, METAL, 6); p.tube([(0.1, 1.17, 0.36), (0.118, 1.143, 0.45)], [0.017, 0.02], 0x3a2418, WOOD, 9)
    for i in range(3):
        t = math.radians(90 + i * 120); c, s = math.cos(t), math.sin(t); q = p.inside((0, 0, 0), (0, 90 - math.degrees(t), 0))   # its +z = outwards
        for x in (-0.03, 0.03): q.tube([(x, 1.215, 0.055), (x * 1.0, 0.85, 0.176), (x * 0.75, 0.5, 0.293)], 0.0135, wood, WOOD, 5)
        q.tube([(0, 0.64, 0.246), (0, 0.045, 0.444)], 0.0165, wood, WOOD, 6)
        for y, w in ((0.83, 0.05), (0.51, 0.045)): z = 0.055 + (1.215 - y) * 0.333; q.rbox((w * 2, 0.034, 0.042), 0.008, BRASS, METAL, (0, y, z), (18, 0, 0), s=0)
        q.lathe([(0.002, 0.0), (0.02, 0.042), (0.02, 0.088)], STEEL2, METAL, 7, "y", (0, 0, 0.456), (-18, 0, 0))
    q = p.inside((0, 0.68, 0)); q.lathe([(0.012, -0.02), (0.012, 0.02)], BRASS, METAL, 7, "y")
    for i in range(3): t = math.radians(90 + i * 120); q.tube([(0, 0, 0), (math.cos(t) * 0.225, 0.0, math.sin(t) * 0.225)], 0.006, STEEL, METAL, 4)    # the spreader
    return p


def _matpath():
    """(z, y) along the middle of the mat: flat, a small wave, then the curl at the -z end."""
    pts = [(0.95 - i * 0.133, 0.010 + 0.004 * max(0, math.sin(i * 1.9)) * (0 < i < 13)) for i in range(14)]
    pts[0] = (0.95, 0.014)
    R, z0 = 0.085, -0.862
    for i in range(27):
        t = i / 26 * 4.1 * math.pi; r = R - 0.0123 * t / math.pi * 1.9
        pts.append((z0 - 0.0 - math.sin(t) * r - 0.012 * t / 12, 0.0105 + R - math.cos(t) * r))
    return pts


def yogamat():
    p = P("s_en_mat"); pts = _matpath(); H = 0.0098; rows = []
    from mathutils import Vector
    q = [Vector((0, y, z)) for z, y in pts]
    for j, c in enumerate(q):
        d = (q[min(j + 1, len(q) - 1)] - q[max(0, j - 1)]).normalized(); n = Vector((0, -d.z, d.y));  n = n if j else Vector((0, 1, 0)); w = 0.325 - 0.004 * math.sin(j * 1.3) ** 2 - (0.014 if j == 0 else 0)
        rows.append([tuple(c + n * a + Vector((b, 0, 0))) for a, b in ((-H, -w + 0.004), (-H * 0.0, -w), (H, -w + 0.005), (H, -w * 0.6), (H, 0), (H, w * 0.6), (H, w - 0.005), (0, w), (-H, w - 0.004), (-H, 0))])
    top = lambda x, y, z: mix(mix(0x8450cc, 0x6635b0, sst(0.0, 0.33, abs(x))), 0x44237e, 0.35 * sst(0.1, 0.7, noise(x, y, z, 7)))
    shell(p, rows, lambda i, j: (top, CLOTH) if i in (2, 3, 4, 5) else (0x5fd0bf, CLOTH) if i in (8, 9) else (0xe9dcff, CLOTH), crease=60)
    flat = lambda x, y, z: (x, 0.0205 + 0.0045 + z, -y)
    up = lambda d: (lambda x, y, z: (-x, 0.0262 + d, y))       # read from -z
    # printed on it: two lines, a sun that does its breathing, dots for hands and feet, one old footprint
    for s in (-1, 1): p.patch(0.012, 1.55, 0xffd76a, CLOTH, nx=1, ny=1, warp=lambda x, y, z, s=s: (x + s * 0.285, 0.0263, y * -1 + 0.13))
    q = p.inside((0, 0, 0.12)); rr = 0.1
    q.disc(rr, 0xffc94a, CLOTH, seg=22, warp=up(0.0))
    for i in range(12):
        t = i / 12 * TAU; c, s = math.cos(t), math.sin(t); r0, r1, w = rr * 1.16, rr * (1.7 if i % 2 else 1.5), 0.02
        q.sheet([(c * r0 - s * w, s * r0 + c * w), (c * r0 + s * w, s * r0 - c * w), (c * r1, s * r1)], 0xff9f6a if i % 2 else 0xffc94a, CLOTH, warp=up(0.0))
    for s in (-1, 1): q.tube([(s * 0.055, 0.0275, 0.012), (s * 0.04, 0.0275, 0.002), (s * 0.025, 0.0275, 0.012)], 0.0038, INK, CLOTH, 4, n=6)
    q.tube([(-0.035, 0.0275, -0.025), (-0.015, 0.0275, -0.043), (0.015, 0.0275, -0.043), (0.035, 0.0275, -0.025)], 0.0038, INK, CLOTH, 4, n=7)
    for s in (-1, 1): q.disc(0.013, 0xff8f7a, CLOTH, seg=9, warp=lambda x, y, z, s=s: (-x + s * 0.063, 0.027, y - 0.018))
    for x, y, a in ((0.13, -0.58, 10), (-0.12, -0.52, -8)):
        f = p.inside((x, 0, -y), (0, a, 0)); f.sheet([(-0.03, -0.05), (0.025, -0.055), (0.034, 0.0), (0.045, 0.055), (0.0, 0.075), (-0.04, 0.05), (-0.03, 0.0)], 0x9a78d6, CLOTH, n=14, warp=up(0.0))
        for i in range(5): f.disc(0.0125 - i * 0.0014, 0x9a78d6, CLOTH, seg=8, warp=lambda x, y, z, i=i: (-x + 0.034 - i * 0.019, 0.0262, y + 0.088 - i * i * 0.0022))
    return p


def skate():
    p = P("s_en_skate"); L, n, m = 0.4, 27, 8; rows = []
    def spine(z):   # the top of the deck along its middle
        e = max(0, abs(z) - 0.255); return 0.12 + 1.75 * e * e / (0.02 + e) * 0.32
    for j in range(n):
        u = -math.cos(j / (n - 1) * math.pi); z = u * L if abs(u) > 0.999 else (0.62 * u + 0.38 * u ** 3) * L; e = max(0, (abs(z) - 0.285) / (L - 0.285)); w = 0.1 * max(0.13, (1 - min(1, e) ** 2.3) ** 0.5); y = spine(z)
        q = [i / m * 2 - 1 for i in range(m + 1)]; dish = lambda x: 0.0075 * abs(x) ** 2.4 * (1 - 0.6 * e)
        rows.append([(x * (w - 0.0015), y + dish(x), z) for x in q] + [(w, y + dish(1) - 0.004, z), (w, y + dish(1) - 0.0085, z)] + [(x * (w - 0.002), y + dish(x) - 0.0125, z) for x in q[::-1]] + [(-w, y + dish(1) - 0.0085, z), (-w, y + dish(1) - 0.004, z)])
    grip = lambda x, y, z: mix(mix(0x3b3f49, 0x24272e, 0.5 + 0.5 * noise(x, y, z, 30)), 0xa98a63, 0.55 * sst(0.45, 0.85, noise(x * 1.4, 0, z, 9)) + 0.35 * sst(0.3, 0.38, abs(z)))
    def paint(x, y, z):
        c = 0x1fb6c9 if noise(x * 0.8, 0, z, 7) > -0.05 else 0xff5f8f
        return mix(c, 0xe0b27a, 0.9 * sst(0.25, 0.55, noise(x * 2.4, 0, z * 0.5, 24)) * (0.4 + 0.6 * sst(0.12, 0.25, abs(z))) + 0.7 * sst(0.355, 0.385, abs(z)))
    ply = lambda x, y, z: mix(0xf0c98e, 0xb97a3e, 0.5 + 0.5 * noise(x, y, z, 16))
    pick = lambda i, j: (grip, MATTE) if i < m else (ply, WOOD) if i == m else (0xe0455f, WOOD) if i == m + 1 else (ply, WOOD) if i == m + 2 else (paint, PLASTIC) if i < 2 * m + 3 else (ply, WOOD) if i == 2 * m + 3 else (0xe0455f, WOOD) if i == 2 * m + 4 else (ply, WOOD)
    shell(p, rows, pick, crease=40)
    for s in (-1, 1):
        q = p.inside((0, 0, s * 0.215), (0, 0 if s > 0 else 180, 0))
        for x in (-0.024, 0.024):
            for z in (-0.028, 0.028): q.lathe([(0.0065, 0), (0.006, 0.0022), (0, 0.003)], STEEL if (x > 0) == (z > 0) else 0xffd23f, METAL, 7, "y", (x, 0.1195, z))
        q.rbox((0.066, 0.01, 0.092), 0.004, RUB, PLASTIC, (0, 0.1035, 0), s=0); q.rbox((0.058, 0.009, 0.082), 0.003, STEEL2, METAL, (0, 0.095, 0), s=0)
        q.lathe([(0.012, 0), (0.017, 0.004), (0.017, 0.014), (0.012, 0.019), (0.016, 0.023), (0.013, 0.034)], YEL, PLASTIC, 10, "y", (0, 0.06, -0.006), (-16, 0, 0))
        q.tube([(-0.052, 0.034, 0), (-0.03, 0.045, 0), (0, 0.062, 0.0), (0.03, 0.045, 0), (0.052, 0.034, 0)], [0.011, 0.013, 0.018, 0.013, 0.011], STEEL, METAL, 8, n=9); q.tube([(0, 0.055, 0.0), (0, 0.075, 0.03), (0, 0.092, 0.034)], [0.012, 0.009], STEEL2, METAL, 7, n=5)
        q.tube([(-0.097, 0.03, 0), (0.097, 0.03, 0)], 0.005, STEEL2, METAL, 6)
        for x in (-1, 1):
            q.lathe([(0.012, x * 0.056), (0.0245, x * 0.056), (0.0298, x * 0.061), (0.03, x * 0.0775), (0.0245, x * 0.087), (0.016, x * 0.0865), (0.014, x * 0.083)], lambda a, b, c: mix(0xfff6dc, 0xd2bb8e, 0.5 + 0.5 * noise(a, b, c, 26)), PLASTIC, 16, "x", (0, 0.03, 0))
            q.lathe([(0.0135, x * 0.084), (0.0135, x * 0.0865), (0.007, x * 0.089)], ORA, METAL, 9, "x", (0, 0.03, 0)); q.lathe([(0.0062, x * 0.088), (0.0062, x * 0.096), (0.0035, x * 0.098)], STEEL, METAL, 6, "x", (0, 0.03, 0), crease=20)
    # underneath: a pigeon-yellow star sticker; on top a strip of tape and a sticker
    q = p.inside((0, 0.1075, 0), (90, 90, 0)); q.disc(0.058, YEL, PLASTIC, seg=18, off=0.0014); face(q.inside((0, 0, 0.0012)), 0.056)
    q = p.inside((0, 0.1205, -0.02), TOP); q.patch(0.1, 0.022, 0xaab1ba, CLOTH, (0.045, 0.0, 0), (0, 0, 24), off=0.0022)
    return p


def crisps():
    p = P("s_en_crisps"); N, M = 26, 13; e = 2.35
    def pt(t, a, inner=0.0):
        """t 0 = the torn mouth (-z), 1 = the seam at the back; a = angle."""
        hw = 0.168 + 0.02 * math.sin(math.pi * min(1, t * 1.15)) - inner; hh = 0.128 - 0.012 * t - 0.098 * sst(0.45, 0.93, t) - 0.012 * sst(0.93, 1, t) - inner; hh = max(hh, 0.0035)
        c, s = math.cos(a), math.sin(a); x = hw * math.copysign(abs(c) ** (2 / e), c); y = hh * math.copysign(abs(s) ** (2 / e), s)
        cr = (0.007 * math.sin(a * 5 + t * 9) * math.sin(t * 14 + a * 2) + 0.005 * math.sin(a * 9 - t * 17) + 0.006 * math.sin(a * 3 + 1) * sst(0.35, 0, t)) * (1 - sst(0.85, 0.95, t)); k = 1 + cr / 0.13
        jag = (0.016 * math.sin(a * 7.0 + 0.8) + 0.011 * math.sin(a * 11 + 2) + 0.055 * math.exp(-((a - 1.2) / 0.28) ** 2)) * sst(0.22, 0.0, t)
        z = -0.25 + 0.5 * t + jag * 1.0 + (0.0 if t < 0.95 else 0.0)
        base = 0.128 - 0.055 * sst(0.4, 1, t); yy = base + y * (k if y > 0 else 1)
        return (x * k, max(0.0015 + inner, yy), z)
    ang = [i / N * TAU for i in range(N)]; ts = [0, 0.06, 0.15, 0.26, 0.38, 0.5, 0.62, 0.72, 0.8, 0.84, 0.9, 0.94, 1.0]
    outer = [[pt(t, a) for a in ang] for t in ts]; inner = [[pt(t, a, 0.005) for a in ang] for t in ts[:-1]]
    # colours: a hot red bag with a yellow belly band, silver inside
    def bag(x, y, z):
        c = mix(0xdc3f1c, 0xb8211c, sst(0.24, 0.0, y)); c = mix(c, 0xe8a81c, 1.0 if z > 0.16 and z < 0.205 else 0); return mix(c, 0xffffff, 0.12 * sst(0.2, 0.8, noise(x, y, z, 17)))
    foil = lambda x, y, z: mix(mix(0xe8eef4, 0x8c97a5, 0.5 + 0.5 * noise(x, y, z, 15)), 0x3a3f4c, 0.6 * sst(-0.1, 0.2, z))
    seam = lambda x, y, z: mix(0xd8dfe8, 0xa9b4c1, 0.5 + 0.5 * math.sin(x * 260))
    rows = outer[::-1] + inner
    shell(p, rows, lambda i, j: (seam, METAL) if j == 0 else (bag, PLASTIC) if j < M - 1 else (0xf2f5f9, METAL) if j == M - 1 else (foil, METAL), crease=38)
    def top(x, z, off):
        t = max(0.0, min(1.0, z / 0.5 + 0.5)); lo, hi = 0.02, math.pi - 0.02
        for _ in range(18):
            a = (lo + hi) / 2
            if pt(t, a)[0] > x: lo = a
            else: hi = a
        return pt(t, a)[1] + off
    on = lambda z0, off, rot=0.0: (lambda x, y, z: (-x, top(-x, z0 + y, off), z0 + y))
    c1, s1 = math.cos(0.1), math.sin(0.1)
    p.sheet([(math.cos(i / 20 * TAU) * 0.142, math.sin(i / 20 * TAU) * 0.075) for i in range(20)], 0xe6d3a2, PLASTIC, warp=on(0.0, 0.004), cut=0.03)
    p.text("CRISPS", 0.068, 0xc7241f, PLASTIC, warp=on(0.015, 0.0068), cut=0.03, res=1, sx=0.92); p.text("mostly air", 0.031, 0x3a2a55, PLASTIC, warp=on(-0.035, 0.0068), cut=0.03, res=1)
    # crisps in front and inside
    for x, z, y, r, a, b in ((0.1, -0.31, 0.012, 0.03, 12, 0), (-0.115, -0.285, 0.014, 0.027, -16, 60), (0.02, -0.34, 0.01, 0.022, 8, 130), (0.12, -0.17, 0.02, 0.028, -14, 200)):
        q = p.inside((x, y, z), (a, b, 0)); q.slab([(math.cos(i / 10 * TAU) * r * (1 + 0.08 * math.sin(i * 2.1)), math.sin(i / 10 * TAU) * r * 0.8) for i in range(10)], 0.0016, lambda x, y, z: mix(0xffd772, 0xd9912c, sst(0.012, 0.03, math.hypot(x, y))), MATTE, rot=(-90, 0, 0), cut=0.018, warp=lambda x, y, z: (x, y, z + 11 * (x * x - y * y)))
    return p


def chair():
    p = P("s_en_chair"); st = two(0xd3dbe4, 0x8b96a4, 0.8, 0.0, spot=0x9a5a2c, amt=0.5)
    shellc = lambda x, y, z: mix(mix(0xe07a2c, 0xbf5517, 0.5 + 0.5 * noise(x, y, z, 5)), 0xe6b98a, 0.5 * sst(0.5, 0.85, noise(x * 3, y, z, 17)))
    for s in (-1, 1):
        # front leg, along under the seat; back leg up into the back
        p.tube([(s * 0.212, 0.02, -0.205), (s * 0.2, 0.2, -0.19), (s * 0.188, 0.36, -0.172), (s * 0.185, 0.4, -0.15), (s * 0.183, 0.411, -0.11), (s * 0.183, 0.411, 0.14)], 0.0125, st, METAL, 9, n=15)
        p.tube([(s * 0.212, 0.02, 0.215), (s * 0.197, 0.2, 0.185), (s * 0.186, 0.4, 0.16), (s * 0.181, 0.5, 0.165), (s * 0.178, 0.62, 0.187), (s * 0.176, 0.76, 0.215)], 0.0125, st, METAL, 9, n=14)
        for z in (-0.206, 0.218):
            if s > 0 and z > 0: p.ball((s * 0.2125, 0.034, z), 0.034, lambda x, y, z: mix(0xd6ea3a, 0xa9c21e, 0.5 + 0.5 * noise(x, y, z, 2)), CLOTH, 12, 8)     # one foot is a tennis ball
            else: p.lathe([(0.0165, 0), (0.0185, 0.004), (0.0175, 0.036), (0.013, 0.041)], RUB, PLASTIC, 10, "y", (s * 0.213, 0, z))
        p.rbox((0.012, 0.018, 0.03), 0.004, RUB, PLASTIC, (s * 0.2, 0.41, 0.02), s=0)     # stacking bumper
        for y in (0.6, 0.73): p.screw((s * 0.165, y, 0.182 + (y - 0.6) * 0.2 - 0.007), FRONT, 0.009)
    for z, y in ((-0.12, 0.4), (0.11, 0.4)): p.tube([(-0.183, y, z), (0.183, y, z)], 0.0095, st, METAL, 7)
    p.tube([(-0.2, 0.17, 0.19), (0.2, 0.17, 0.19)], 0.008, st, METAL, 6)
    # the seat: a pressed shell with a rolled front
    def seat(x, y, z):   # local x, y in the plane (y = backwards), z = up
        f = sst(-0.13, -0.225, y); b = sst(0.12, 0.215, y); return (-x, 0.4385 + z - 0.014 * (1 - min(1, (x / 0.2) ** 2)) * (1 - f) - 0.03 * f * f + 0.022 * b, y)
    o = [(-0.2, -0.205), (-0.12, -0.222), (0.12, -0.222), (0.2, -0.205), (0.222, -0.12), (0.218, 0.12), (0.19, 0.2), (0.1, 0.212), (-0.1, 0.212), (-0.19, 0.2), (-0.218, 0.12), (-0.222, -0.12)]
    p.slab(o, 0.0075, shellc, PLASTIC, bev=0.004, n=28, cut=0.06, warp=seat, crease=60)
    # the back: bent round whoever sits there, a finger slot
    def back(x, y, z): return (x, y, z + 0.17 + (y - 0.56) * 0.2 + 0.018 * (1 - min(1, (x / 0.2) ** 2)))
    o = [(-0.19, 0.555), (0, 0.545), (0.19, 0.555), (0.212, 0.62), (0.21, 0.74), (0.18, 0.805), (0.08, 0.822), (-0.08, 0.822), (-0.18, 0.805), (-0.21, 0.74), (-0.212, 0.62)]
    p.slab(o, 0.0075, shellc, PLASTIC, bev=0.004, n=26, cut=0.06, warp=back, crease=60)
    slot = [(math.cos(t) * 0.013 + s * 0.045, 0.779 + math.sin(t) * 0.013) for s in (1, -1) for t in [(-0.5 + i / 5) * math.pi + (0 if s > 0 else math.pi) for i in range(6)]]
    p.sheet(slot, 0x6a2f10, PLASTIC, warp=lambda x, y, z: back(x, y, 0.0095), cut=0.04); p.sheet([(-x, y) for x, y in slot], 0x6a2f10, PLASTIC, warp=lambda x, y, z: back(-x, y, -0.0095), cut=0.04)
    # LIBRARY on the back of it, tape over a crack on the seat, a gum below
    p.patch(0.17, 0.062, CREAM, PLASTIC, warp=lambda x, y, z: back(x, y + 0.67, 0.0092), nx=4); p.text("LIBRARY", 0.036, INK, PLASTIC, warp=lambda x, y, z: back(x, y + 0.679, 0.0106), cut=0.04, res=1); p.text("chair 14 of 13", 0.018, 0xb3342a, PLASTIC, warp=lambda x, y, z: back(x, y + 0.652, 0.0106), res=1)
    on = lambda a, x0, y0: (lambda x, y, z: (lambda X, Y: seat(X, Y, 0.0092 + z))((x0 + math.cos(a) * x - math.sin(a) * y), y0 + math.sin(a) * x + math.cos(a) * y))
    p.sheet([(-0.055, 0.003), (-0.03, -0.004), (-0.01, 0.004), (0.02, -0.004), (0.055, 0.002), (0.02, 0.001), (-0.01, 0.009), (-0.03, 0.002)], 0x7a3210, PLASTIC, warp=on(1.3, 0.12, -0.15)); p.patch(0.085, 0.026, 0xb4bbc4, CLOTH, warp=lambda x, y, z: on(0.1, 0.12, -0.14)(x, y, 0.0015), nx=3); p.patch(0.075, 0.024, 0xc3cad2, CLOTH, warp=lambda x, y, z: on(-0.35, 0.115, -0.165)(x, y, 0.0025), nx=3)
    p.ball((-0.07, 0.414, 0.03), (0.014, 0.007, 0.012), PNK, WET, 8, 5)
    return p


def urn():
    p = P("s_en_urn"); H = 0.72
    # the folding table: a rounded top with a metal edge, two crossed pairs of legs
    top = lambda x, y, z: mix(mix(0xdcc69a, 0xcaa972, 0.5 + 0.5 * noise(x, y, z, 6)), 0xa9743c, 0.6 * sst(0.55, 0.85, noise(x, 0, z, 13)))
    o = [(math.copysign(0.36, a) + 0.04 * math.cos(t), math.copysign(0.21, b) + 0.04 * math.sin(t)) for a, b, t0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for t in [math.radians(t0 + i * 30) for i in range(4)]]
    p.slab(o, 0.012, top, WOOD, (0, H - 0.013, 0), (-90, 0, 0), bev=0.003); p.tube([(x, H - 0.013, z) for x, z in o], 0.0095, STEEL, METAL, 5, closed=True)
    leg = two(0x59616f, 0x363c48, 0.65, 0.0)
    for s in (-1, 1):
        z = s * 0.2
        p.tube([(-0.33, 0.012, z), (0.0, 0.347, z), (0.31, H - 0.035, z)], 0.0115, leg, METAL, 7); p.tube([(0.33, 0.012, z * 0.87), (0.0, 0.347, z * 0.87), (-0.31, H - 0.035, z * 0.87)], 0.0115, leg, METAL, 7)
        p.lathe([(0.012, 0), (0.012, 0.008), (0.008, 0.011)], BRASS, METAL, 8, at=(0, 0.347, z), rot=None if s > 0 else FRONT)
        for x, q in ((-0.332, z), (0.332, z * 0.87)): p.ball((x, 0.014, q), (0.02, 0.014, 0.017), RUB, PLASTIC, 8, 5)
    for x in (-0.33, 0.33): p.tube([(x * 0.86, 0.075, -0.19), (x * 0.86, 0.075, 0.19)], 0.009, leg, METAL, 6)
    # the urn: a body with two dents, a base, a lid with a black knob, handles, the tap
    U = p.inside((-0.13, H, 0.03))
    def dent(x, y, z):
        d = math.exp(-((x - 0.1) ** 2 + (y - 0.27) ** 2 + (z + 0.1) ** 2) / 0.0022) * 0.026 + math.exp(-((x + 0.12) ** 2 + (y - 0.13) ** 2 + (z + 0.06) ** 2) / 0.0016) * 0.02; r = math.hypot(x, z) or 1; return (x - x / r * d, y, z - z / r * d)
    steel = lambda x, y, z: mix(mix(0xeef3f8, 0x8f9baa, 0.5 + 0.5 * math.sin(math.atan2(z, x) * 2 + 2.2)), 0x9a6a3a, 0.35 * sst(0.5, 0.85, noise(x, y, z, 15)))
    U.lathe([(0.12, 0.0), (0.142, 0.004), (0.142, 0.026), (0.125, 0.036)], 0x33373f, PLASTIC, 22, "y")
    U.lathe([(0.125, 0.034), (0.139, 0.06), (0.14, 0.12), (0.14, 0.18), (0.14, 0.24), (0.14, 0.3), (0.14, 0.35), (0.148, 0.363), (0.138, 0.376)], steel, METAL, 24, "y", caps=False, warp=dent, crease=60)
    for y in (0.075, 0.33): U.lathe([(0.1395, y - 0.006), (0.1435, y - 0.003), (0.1435, y + 0.003), (0.1395, y + 0.006)], 0xb7c1cd, METAL, 20, "y", caps=False)
    U.lathe([(0.144, 0.372), (0.142, 0.384), (0.115, 0.405), (0.065, 0.423), (0.012, 0.43)], steel, METAL, 22, "y", rot=(0, 0, 0)); U.lathe([(0.012, 0.425), (0.012, 0.44), (0.026, 0.448), (0.03, 0.457), (0.026, 0.466), (0.012, 0.47)], RUB, PLASTIC, 12, "y")
    for i in range(5): U.disc(0.004, RUB, MATTE, (0.05 + 0.012 * math.cos(i * 1.26), 0.4275, 0.04 + 0.012 * math.sin(i * 1.26)), TOP, 6)
    for s in (-1, 1): U.tube([(s * 0.135, 0.275, 0), (s * 0.178, 0.285, 0), (s * 0.186, 0.25, 0), (s * 0.18, 0.215, 0), (s * 0.135, 0.22, 0)], 0.0095, RUB, PLASTIC, 7, n=11)
    U.lathe([(0.026, -0.135), (0.024, -0.148), (0.0125, -0.152), (0.0125, -0.19)], BRASS, METAL, 9, at=(0, 0.088, 0)); U.tube([(0, 0.09, -0.175), (0, 0.088, -0.2), (0, 0.072, -0.212), (0, 0.05, -0.213)], [0.0145, 0.0135, 0.012], BRASS, METAL, 9, n=8); U.lathe([(0.01, 0.098), (0.01, 0.118), (0.013, 0.12)], BRASS, METAL, 9, "y", (0, 0, -0.187)); U.rbox((0.066, 0.015, 0.018), 0.007, RED, PLASTIC, (0, 0.125, -0.187), (0, 25, 0))
    U.lathe([(0.0, 0.026), (0.005, 0.03), (0.0055, 0.036), (0.0, 0.046)], 0x9a5a22, WET, 7, "y", (0, 0, -0.213))      # the drip that never falls
    U.patch(0.15, 0.085, CREAM, PLASTIC, (0, 0.225, 0), FRONT, cylx=0.1405, off=0.003); U.text("TEA", 0.054, 0x9b2c22, PLASTIC, (0, 0.238, 0), FRONT, cylx=0.1405, off=0.0045, res=1); U.text("probably", 0.023, INK, PLASTIC, (0, 0.2, 0), FRONT, cylx=0.1405, off=0.0045, res=1)
    # a saucer below the tap with yesterday's puddle
    U.lathe([(0.03, 0.001), (0.05, 0.008), (0.056, 0.012), (0.048, 0.01), (0, 0.006)], 0x8fc7e8, PLASTIC, 16, "y", (0, 0, -0.215 + 0.0)); U.disc(0.036, 0x8a4a1a, WET, (0, 0.0072, -0.215), TOP, 12)
    # the tower of cups: no two alike, and it leans
    C = p.inside((0.175, H - 0.001, 0.0)); y, off, cups = 0.0, 0.0, ((0.052, 0.066, 0x4a9ad8, W, 0), (0.047, 0.072, RED, 0xffd76a, 40), (0.054, 0.056, 0x5dbb7b, W, -50), (0.044, 0.075, 0xf6c343, 0x7b52c7, 120), (0.049, 0.06, 0xff8fb3, W, 10), (0.05, 0.055, 0x43b0ad, CREAM, 160), (0.043, 0.07, 0x7b62cc, 0xffd76a, -20), (0.042, 0.058, 0xff9a3c, W, -95), (0.037, 0.05, 0xfff3dc, RED, 70))
    C.lathe([(0.04, 0.0), (0.066, 0.008), (0.074, 0.014), (0.06, 0.012), (0, 0.007)], 0xfff3dc, PLASTIC, 18, "y"); y = 0.009
    for i, (r, h, c, d, a) in enumerate(cups):
        x = 0.011 * math.sin(i * 1.3) + 0.0032 * i; q = C.inside((x, y, 0.008 * math.cos(i * 1.9)), (0, a, 2.5 * math.sin(i * 2.1)))
        q.lathe([(r * 0.64, 0.0), (r * 0.62, 0.008), (r * 0.86, h * 0.32), (r, h), (r * 0.92, h), (r * 0.8, h * 0.7)], lambda x, y, z, c=c: mix(mix(c, W, 0.15), mix(c, 0, 0.18), sst(0.04, -0.045, x + z)), PLASTIC, 12, "y")
        q.lathe([(r * 0.89, h * 0.42), (r * 0.955, h * 0.68)], d, PLASTIC, 12, "y", caps=False, lump=lambda t, a: 1.035)
        q.tube([(r * 0.86, h * 0.76, 0), (r * 1.4, h * 0.8, 0), (r * 1.52, h * 0.5, 0), (r * 1.2, h * 0.27, 0), (r * 0.8, h * 0.3, 0)], 0.0055, c, PLASTIC, 4, n=6, ends=False); y += h * 0.93
    # a spoon and a last biscuit
    p.tube([(0.29, H + 0.004, -0.13), (0.3, H + 0.005, -0.05), (0.305, H + 0.006, 0.0)], 0.0045, STEEL, METAL, 5, flat=0.6); p.ball((0.286, H + 0.005, -0.15), (0.014, 0.004, 0.021), STEEL, METAL, 9, 5)
    p.lathe([(0.028, 0), (0.031, 0.004), (0.028, 0.009), (0, 0.009)], 0xd9a05b, MATTE, 12, "y", (0.07, H, -0.17))
    return p


def biscuit():
    p = P("s_en_biscuit"); R, n = 0.0525, 56; o = []
    teeth = [(math.radians(a), d, r) for a, d, r in ((8, 0.052, 0.0145), (38, 0.041, 0.0155), (68, 0.052, 0.0145))]     # the bite
    for i in range(n):
        t = i / n * TAU; r = R * (1 + 0.045 * math.cos(t * 16))
        for a, d, c in teeth:
            h = d * math.sin(t - a)
            if abs(h) < c and math.cos(t - a) > 0: r = min(r, d * math.cos(t - a) - math.sqrt(c * c - h * h))
        o.append((math.cos(t) * r, math.sin(t) * r))
    dough = lambda x, y, z: mix(mix(0xf0b868, 0xc47a2c, sst(0.034, 0.054, math.hypot(x, y))), 0xa9621e, 0.35 * sst(0.1, 0.7, noise(x, y, z, 60)))
    p.slab(o, 0.0065, dough, MATTE, (0, 0.0065, 0), TOPF, bev=0.0025)
    q = p.inside((0, 0.013, 0), TOPF)
    for s in (-1, 1): q.lathe([(0.0058, -0.001), (0.0055, 0.0012), (0.003, 0.0026)], 0x5b3014, WET, 9, at=(s * 0.0135 - 0.004, 0.004, 0))       # chips for eyes
    q.tube([(-0.021, -0.013, 0.0), (-0.012, -0.0225, 0.0), (0.003, -0.0225, 0.0), (0.012, -0.013, 0.0)], 0.0021, 0x8a4a1c, WET, 5, n=8)
    for x, y, r in ((-0.033, 0.018, 0.0055), (-0.012, 0.033, 0.005), (0.031, -0.02, 0.0055), (-0.03, -0.024, 0.0045), (0.012, -0.037, 0.0045), (-0.041, -0.004, 0.004)): q.lathe([(r * 1.05, 0), (r * 0.85, 0.0024), (r * 0.4, 0.0035)], 0x4a2510, WET, 7, at=(x, y, 0), caps=True, scale=(1, 0.85, 1))
    for x, y in ((0.043, 0.03), (0.05, 0.022)): p.ball((-x, 0.002, y), (0.0035, 0.002, 0.003), 0xd9984a, MATTE, 5, 4)
    return p


def plaster():
    p = P("s_en_plaster"); L, H = 0.15, 0.05
    o = [(L - H + H * math.cos(t), H * math.sin(t)) for t in [(-0.5 + i / 9) * math.pi for i in range(10)]] + [(-L + H - H * math.cos(t), H * math.sin(t)) for t in [(0.5 - i / 9) * math.pi for i in range(10)]]
    lift = lambda x, y, z: (x, y, z + 0.007 * sst(0.1, 0.15, x) + 0.0)       # one end does not stick any more
    skin = lambda x, y, z: mix(0xf0a67c, 0xd9825a, sst(0.02, 0.05, abs(y)) * 0.7 + 0.3 * noise(x, y, z, 12))
    p.slab(o, 0.0042, skin, CLOTH, (0, 0.0045, 0), TOPF, bev=0.0022, cut=0.05, warp=lift)
    q = p.inside((0, 0.0085, 0), TOPF)
    q.rbox((0.125, 0.082, 0.009), 0.0044, lambda x, y, z: mix(0xf4dfc0, 0xe3b98e, sst(0.025, 0.045, abs(y))), CLOTH, (0, 0, 0.0025), s=1)
    for s in (-1, 1):
        for i in range(3):
            for j in range(3): q.disc(0.0032, 0xc96f4e, CLOTH, (s * (0.082 + i * 0.017), (j - 1) * 0.019, 0), seg=6, off=0.0008, warp=lambda x, y, z, s=s, i=i, j=j: None or (x, y, z + 0.0008 + 0.0068 * sst(0.1, 0.15, x + s * (0.082 + i * 0.017))))
    # the dinosaur: long neck, plates, a plaster of its own
    d = q.inside((0.0, -0.001, 0.0075)); g = lambda x, y, z: mix(0x6fd06a, 0x2f9a56, sst(0.02, -0.022, y))
    body = [(0.05, -0.006), (0.036, 0.002), (0.022, 0.013), (0.004, 0.018), (-0.012, 0.014), (-0.02, 0.013), (-0.0245, 0.024), (-0.028, 0.032), (-0.037, 0.0345), (-0.047, 0.031), (-0.05, 0.0245), (-0.045, 0.0205), (-0.0365, 0.0195), (-0.034, 0.009), (-0.029, -0.004), (-0.023, -0.0125), (-0.023, -0.029), (-0.0115, -0.029), (-0.0095, -0.017), (0.0075, -0.017), (0.0095, -0.029), (0.021, -0.029), (0.0225, -0.012), (0.035, -0.0095)]
    d.slab(body, 0.0025, g, PLASTIC, bev=0.0014, crease=70)
    for x, y, a, r in ((0.031, 0.0065, -40, 0.0065), (0.0195, 0.016, -25, 0.008), (0.004, 0.0205, 0, 0.009), (-0.0115, 0.017, 15, 0.0075), (-0.0215, 0.021, 60, 0.0055)): d.slab([(-r * 0.75, -0.002), (r * 0.75, -0.002), (0, r)], 0.0018, ORA, PLASTIC, (x, y, -0.0002), (0, 0, a), bev=0.0006)
    d.disc(0.0042, W, WET, (-0.0375, 0.0277, 0.0025), seg=9, off=0.0004); d.disc(0.0024, INK, WET, (-0.0385, 0.0275, 0.0025), seg=8, off=0.0009); d.tube([(-0.0475, 0.0245, 0.003), (-0.043, 0.0232, 0.003), (-0.0385, 0.0245, 0.003)], 0.0009, 0x1d5b34, PLASTIC, 3)
    for x, y, r in ((0.012, 0.006, 0.0032), (0.024, 0.001, 0.0025), (0.0, 0.0105, 0.0025)): d.disc(r, 0xb7ef8f, PLASTIC, (x, y, 0.0025), seg=8, off=0.0004)
    d.patch(0.013, 0.0045, 0xffb08a, CLOTH, (-0.006, -0.003, 0.0025), (0, 0, 35), off=0.0006); d.patch(0.013, 0.0045, 0xffc6a6, CLOTH, (-0.006, -0.003, 0.0025), (0, 0, -40), off=0.0011)
    for x in (-0.0195, 0.0135): 
        for i in range(2): d.disc(0.0014, W, PLASTIC, (x + i * 0.0035 - 0.001, -0.0273, 0.0025), seg=5, off=0.0004)
    return p


MOST = dict(lid=800, meter=900, trumpet=1200, tuba=1600, drum=2000, drumstick=450, triangle=600, beater=400, clapboard=1200, clapstick=420, megaphone=950, dirchair=2400, filmcam=3000,
            yogamat=1400, skate=2200, crisps=1900, chair=2200, urn=3000, biscuit=700, plaster=900)
ALL = [lid, meter, trumpet, tuba, drum, drumstick, triangle, beater, clapboard, clapstick, megaphone, dirchair, filmcam, yogamat, skate, crisps, chair, urn, biscuit, plaster]


def sheet(path, props, turn):
    """Every piece from two sides, side by side, the bigger ones made smaller."""
    import bpy
    from mathutils import Euler, Matrix, Vector
    import numpy as np
    sc = bpy.context.scene; n = len(props); cols = min(4, n) ; rows = math.ceil(n / cols)
    for k, p in enumerate(props):
        co = np.array(p.co); c = (co.min(0) + co.max(0)) / 2; r = np.linalg.norm(co - c, axis=1).max()
        for v, (yaw, pitch) in enumerate(((180 + turn, 22), (turn + 0, 28))):
            me = bpy.data.meshes.new("m"); me.from_pydata([tuple(x) for x in co], [], [(i, i + 1, i + 2) for i in range(0, len(co), 3)]); me.update()
            a = me.color_attributes.new("C", "FLOAT_COLOR", "POINT"); cl = np.ones((len(co), 4), np.float32); cl[:, :3] = np.array(p.cl) ** 2.2; a.data.foreach_set("color", cl.ravel()); me.color_attributes.active_color = a
            for f in me.polygons: f.use_smooth = True
            me.normals_split_custom_set_from_vertices([tuple(x) for x in p.no])
            o = bpy.data.objects.new("o", me); sc.collection.objects.link(o)
            # the camera looks along -z here, x right, y up
            R = Euler((math.radians(pitch), 0, 0)).to_matrix().to_4x4() @ Euler((0, math.radians(yaw), 0)).to_matrix().to_4x4()
            o.matrix_world = Matrix.Translation(((k % cols) * 4.2 + v * 2.05, -(k // cols) * 2.05, 0)) @ Matrix.Scale(0.98 / r, 4) @ R @ Matrix.Translation(-Vector(c))
    cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); cd.type = "ORTHO"; w, h = cols * 4.2, rows * 2.05; cd.ortho_scale = max(w, h); cam.location = (w / 2 - 1.05, -(rows - 1) * 2.05 / 2, 20); sc.camera = cam
    r = sc.render; r.engine = "BLENDER_WORKBENCH"; s = sc.display.shading; s.light = "STUDIO"; s.color_type = "VERTEX"; s.show_cavity = True; s.show_backface_culling = True; s.show_shadows = False; sc.view_settings.view_transform = "Standard"; s.background_type = "VIEWPORT"; s.background_color = (.18, .2, .23)
    r.resolution_x, r.resolution_y = int(w * 105), int(h * 105); r.image_settings.file_format = "PNG"; r.filepath = path; bpy.ops.render.render(write_still=True); print("SHEET", path)


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    args = dict((a.split("=", 1) + [""])[:2] for a in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []))
    only = args.get("only", "").split(",") if args.get("only") else None; made = []
    for f in ALL:
        if only and f.__name__ not in only and f.__name__.replace("yogamat", "mat") not in only: continue
        made.append(fit(f, MOST[f.__name__]))
    for p in made:
        lo, hi = [min(c[i] for c in p.co) for i in range(3)], [max(c[i] for c in p.co) for i in range(3)]; print("SIZE %-16s %5d  x %.3f..%.3f  y %.3f..%.3f  z %.3f..%.3f" % (p.name, p.tris(), lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]))
    if "sheet" in args: return sheet(args["sheet"], made, float(args.get("turn") or 30))
    pack(os.path.join(ASSETS, "mod-vil6%s.glb" % ("-try" if only else "")), made)


main()
