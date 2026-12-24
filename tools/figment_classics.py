"""The first figments (2026-11: cone, bin, cart, tomato, Wi-Fi, rat, spider, goose) remodelled with the same kit: the same
jokes and sizes as the boxes they replace (cft-world.js W.monster still builds those until the models are in)."""
import math

from figment_models import STRIKE, basics, cos, sin, words  # noqa: F401
import figment_kit as K


def biped(t, a, names=("legL", "legR"), lift=0.08): return {names[0]: {"r": (a * sin(t), 0, 0), "l": (0, 0, lift * max(0, cos(t)))}, names[1]: {"r": (-a * sin(t), 0, 0), "l": (0, 0, lift * max(0, -cos(t)))}}


def feet(f, mat, x, r=0.1, z=0.2, y=0.0, shoe=None):
    for s, n in ((-1, "L"), (1, "R")): f.bone("leg" + n, (s * x, y, z), (s * x, y, 0), "root"); f.tube(mat, "leg" + n, [(s * x, y, z + 0.05), (s * x, y, 0.06)], r * 0.55, 7); f.ball(shoe or mat, "leg" + n, (s * x, y - r * 0.5, r * 0.5), (r * 0.85, r * 1.35, r * 0.55), seg=10)


def arms(f, mat, x, z, L=0.4, r=0.05, hand=None, y=0.0):
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("arm" + n, (s * x, y, z), (s * (x + L * 0.8), y - 0.1, z - L * 0.5), "root"); f.tube(mat, "arm" + n, [(s * x * 0.9, y, z), (s * (x + L * 0.5), y - 0.02, z - L * 0.12), (s * (x + L * 0.75), y - 0.14, z - L * 0.42)], [r, r * 0.85, r * 0.8], 7)
        h = (s * (x + L * 0.78), y - 0.18, z - L * 0.5); f.ball(hand or mat, "arm" + n, h, r * 1.7, seg=8)
        for k in (-1, 0, 1): f.tube(hand or mat, "arm" + n, [h, (h[0] + k * r * 1.1, h[1] - r * 1.5, h[2] - r * 1.2), (h[0] + k * r * 1.4, h[1] - r * 2.5, h[2] - r * 0.7)], [r * 0.65, r * 0.55, r * 0.2], 5)


def simple(f, extra=None, hop=0.05, a=32, atk=None, lean=12):
    e = extra or (lambda t, k: {})
    sq = lambda t, q: (1 - q * sin(t, 2), 1 - q * sin(t, 2), 1 + q * sin(t, 2))
    A = lambda t, x: {"armL": {"r": (x * sin(t), 0, 0)}, "armR": {"r": (-x * sin(t), 0, 0)}}
    idle = lambda t: {"root": {"s": sq(t / 2, 0.025)}, **A(t, 6), **e(t, 0.4)}
    walk = lambda t: {"root": {"l": (0, 0, hop * abs(sin(t))), "r": (4, 7 * sin(t), 5 * sin(t))}, **biped(t, a), **A(t, -30), **e(t, 0.8)}
    run = lambda t: {"root": {"l": (0, 0, hop * 2 * abs(sin(t))), "r": (lean, 8 * sin(t), 7 * sin(t))}, **biped(t, a * 1.5), **A(t, -50), **e(t, 1.2)}

    def base(t): k = STRIKE(t); return {"root": {"r": (-17 * k, 0, 0), "l": (0, 0.1 * k, 0), "s": (1 + 0.07 * k, 1 + 0.07 * k, 1 - 0.12 * k)}, "armL": {"r": (-110 * max(0, k) + 50 * min(0, k), 0, 0)}, "armR": {"r": (-110 * max(0, k) + 50 * min(0, k), 0, 0)}, **e(t, 1)}
    basics(f, "root", idle, walk, run, atk=atk or base)
    return f


def cone():
    f = K.Fig("cone", 1.25); f.bone("root", (0, 0, 0.2), (0, 0, 0.6)); f.bone("top", (0, 0, 0.8), (0, 0, 1.25), "root")
    ora, white, blk, tooth = f.mat("#ff5f0f", "plastic"), f.mat("#f6f7ff", "plastic"), f.mat("#24252c", "rubber"), f.mat("#fff3d0", "food")
    r = lambda z: 0.37 - 0.315 * (z - 0.24) / 1.0
    for a, b, m in ((0.24, 0.52, ora), (0.52, 0.68, white), (0.68, 0.88, ora), (0.88, 1.0, white), (1.0, 1.24, ora)): f.lathe(m, ["root", "top"], [(r(a), a), (r((a + b) / 2) * 1.01, (a + b) / 2), (r(b), b)] + ([(0.03, 1.27)] if b > 1.2 else []), seg=18)
    f.box(blk, "root", (0, 0, 0.2), (0.9, 0.9, 0.09), bevel=0.035, seg=2); f.lathe(ora, "root", [(0.42, 0.24), (0.39, 0.28), (0.36, 0.3)], seg=18)
    for s in (-1, 1): f.eye("root", (s * 0.13, -0.215, 0.82), 0.13, "#ffe11a", (s * 0.1, -1, -0.05), 0.36, lid=ora, lidcut=0.1, lidrot=-28)
    f.box(f.mat("#4a0d14", "skin"), "root", (0, -0.31, 0.5), (0.36, 0.05, 0.12), (14, 0, 0), 0.02)
    for i in range(5): x = -0.13 + 0.065 * i; f.lathe(tooth, "root", [(0.036, 0), (0.0, 0.1)], (x, -0.335 + abs(x) * 0.25, 0.545 if i % 2 == 0 else 0.45), (180 if i % 2 == 0 else 0, 0, 0), 5)
    arms(f, ora, 0.27, 0.62, 0.42, 0.045, blk); feet(f, ora, 0.2, 0.13, 0.18, shoe=blk)
    return simple(f, lambda t, k: {"top": {"r": (10 * k * sin(t, 2), 13 * k * sin(t, 1, 0.2), 0)}})


def bin_():
    f = K.Fig("bin", 1.3); f.bone("root", (0, 0, 0.2), (0, 0, 0.7)); f.bone("lid", (0, 0.4, 1.0), (0, -0.4, 1.1), "root"); f.bone("gob", (0, 0, 0.8), (0, 0, 1.2), "root")
    zinc, dk, grn, grd = f.mat("#8c98a5", "metal"), f.mat("#4b5563", "metal"), f.mat("#5fae3d", "skin"), f.mat("#3f7d2b", "skin")
    f.lathe(zinc, "root", [(0.0, 0.18), (0.31, 0.18), (0.33, 0.22), (0.35, 0.5), (0.385, 0.95), (0.41, 0.97), (0.4, 1.0), (0.35, 1.0), (0.32, 0.8), (0.0, 0.8)], seg=20)
    for z, r in ((0.36, 0.347), (0.6, 0.366), (0.84, 0.384)): f.lathe(dk, "root", [(r, -0.025), (r + 0.018, 0), (r, 0.025)], (0, 0, z), seg=20)
    for s in (-1, 1): f.tube(dk, "root", [(s * 0.37, -0.09, 0.78), (s * 0.45, -0.08, 0.74), (s * 0.45, 0.08, 0.74), (s * 0.37, 0.09, 0.78)], 0.022, 5)
    f.lathe(zinc, "lid", [(0.44, 0), (0.45, 0.03), (0.38, 0.09), (0.2, 0.14), (0.0, 0.15)], (0, 0, 1.12), (-14, 0, 0), 20); f.tube(dk, "lid", [(-0.1, 0.03, 1.25), (-0.08, 0.02, 1.33), (0.08, 0.02, 1.33), (0.1, 0.03, 1.25)], 0.024, 5)
    # who lives in there
    f.fuse(grn, "gob", [f.ball(grn, "gob", (0, -0.05, 0.95), (0.31, 0.28, 0.2)), f.ball(grn, "gob", (0, -0.33, 0.93), (0.075, 0.12, 0.06)), f.ball(grn, "gob", (-0.13, -0.2, 1.03), 0.13), f.ball(grn, "gob", (0.13, -0.2, 1.03), 0.13)], 0.035, 3, 380)
    for s in (-1, 1): f.eye("gob", (s * 0.14, -0.27, 1.05), 0.12, "#ff4b2b", (s * 0.1, -1, -0.05), 0.36, "#fdffc4", lid=grd, lidcut=0.2, lidrot=-28)
    f.box(f.mat("#1a0a10", "skin"), "root", (0, -0.355, 0.7), (0.42, 0.05, 0.15), (-5, 0, 0), 0.02)
    for i in range(6): f.lathe(f.mat("#fff1c4", "food"), "root", [(0.036, 0), (0.028, 0.05), (0, 0.095)], (-0.17 + 0.068 * i, -0.385 + 0.03 * abs(i - 2.5) / 2.5, 0.765 if i % 2 else 0.635), (180 if i % 2 else 0, 0, 0), 5)
    ban = f.mat("#ffd21f", "food")
    for a in (0, 120, 240): f.tube(ban, "lid", [(0.13, 0.0, 1.3), (0.13 + 0.12 * math.cos(math.radians(a)), 0.12 * math.sin(math.radians(a)) - 0.02, 1.31), (0.13 + 0.2 * math.cos(math.radians(a)), 0.2 * math.sin(math.radians(a)) - 0.03, 1.22)], [0.035, 0.045, 0.01], 5, 0.4)
    f.lathe(ban, "lid", [(0.03, 0), (0.02, 0.1)], (0.13, 0, 1.3), seg=6)
    arms(f, grn, 0.36, 0.72, 0.36, 0.05); feet(f, grn, 0.17, 0.14, 0.2)
    ex = lambda t, k: {"lid": {"r": (-8 - 22 * k * max(0, sin(t, 2)), 0, 0)}, "gob": {"l": (0, 0, 0.05 * k * sin(t, 2))}}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-16 * k, 0, 0), "l": (0, 0.1 * k, 0)}, "lid": {"r": (-12 - 75 * max(0, -k), 0, 0)}, "gob": {"l": (0, -0.05 * max(0, -k), -0.08 * k)}, "armL": {"r": (-110 * max(0, k) + 50 * min(0, k), 0, 0)}, "armR": {"r": (-110 * max(0, k) + 50 * min(0, k), 0, 0)}}
    return simple(f, ex, atk=atk)


def cart():
    f = K.Fig("cart", 1.6); f.bone("root", (0, 0, 0.3), (0, 0, 0.8)); f.bone("jaw", (0, -0.5, 0.62), (0, -0.9, 0.62), "root"); f.bone("food", (0, 0.05, 0.9), (0, 0.05, 1.4), "root")
    wire, red, blk = f.mat("#c5ced8", "chrome"), f.mat("#e6202c", "plastic"), f.mat("#1d1e24", "rubber")
    z0, z1 = 0.58, 1.12
    P = lambda x, y, z: (x * (0.36 + 0.1 * (z - z0) / 0.54), y * (0.48 + 0.14 * (z - z0) / 0.54) - 0.02, z)
    for z in (z0, z0 + 0.18, z0 + 0.36, z1): f.tube(wire, "root", [P(1, -1, z), P(1, 1, z), P(-1, 1, z), P(-1, -1, z)], 0.026 if z == z1 else 0.014, 5)
    for s in (-1, 1):
        for i in range(6): f.tube(wire, "root", [P(s, -1 + 0.4 * i, z0), P(s, -1 + 0.4 * i, z1)], 0.012, 4)
    for i in range(5): f.tube(wire, "root", [P(-1 + 0.5 * i, 1, z0), P(-1 + 0.5 * i, 1, z1)], 0.012, 4); f.tube(wire, "root", [P(-1 + 0.5 * i, -1, z0), P(-1 + 0.5 * i, 1, z0)], 0.012, 4)
    # the front flap bites
    f.tube(wire, "jaw", [P(-1, -1, z0), P(-1, -1.12, z0 + 0.3), P(1, -1.12, z0 + 0.3), P(1, -1, z0)], 0.028, 5); f.box(red, "jaw", (0, -0.62, 0.76), (0.72, 0.03, 0.2), (-10, 0, 0), 0.01)
    tooth = f.mat("#fff6d8", "food")
    for i in range(6): f.lathe(tooth, "jaw", [(0.045, 0), (0.0, 0.14)], (-0.3 + 0.12 * i, -0.64, 0.86), (0, 0, 0), 5); f.lathe(tooth, "root", [(0.045, 0), (0.0, 0.14)], (-0.24 + 0.12 * i if i < 5 else 0.3, -0.6, 1.1), (180, 0, 0), 5)
    f.tube(red, "root", [(-0.46, 0.68, 1.24), (0.46, 0.68, 1.24)], 0.045, 8); [f.tube(wire, "root", [(s * 0.44, 0.58, 1.1), (s * 0.44, 0.68, 1.24)], 0.025, 5) for s in (-1, 1)]
    f.tube(wire, "root", [(-0.3, -0.45, 0.24), (0.3, -0.45, 0.24), (0.34, 0.45, 0.26), (-0.34, 0.45, 0.26), (-0.3, -0.45, 0.24)], 0.026, 5); [f.tube(wire, "root", [(s * 0.34, 0.45, 0.26), (s * 0.36, 0.3, 0.58)], 0.026, 5) for s in (-1, 1)]
    for j, (x, y) in enumerate(((-0.3, -0.45), (0.3, -0.45), (-0.34, 0.45), (0.34, 0.45))): b = f"w{j}"; f.bone(b, (x, y, 0.1), (x, y, 0.2), "root"); f.lathe(blk, b, [(0.06, -0.035), (0.1, -0.03), (0.1, 0.03), (0.06, 0.035)], (x, y, 0.1), (0, 90, 0), 12); f.lathe(red, b, [(0, 0.038), (0.06, 0.036), (0.06, -0.036), (0, -0.038)], (x, y, 0.1), (0, 90, 0), 8); f.box(wire, "root", (x, y, 0.19), (0.03, 0.03, 0.13), bevel=0)
    # the shopping is the body: melon head with eyes, bread, milk, a leek
    mel, box = f.mat("#3f9c3a", "skin"), f.mat("#ffb21c", "paper")
    f.ball(mel, "food", (0, -0.2, 1.12), (0.31, 0.29, 0.27), seg=14)
    for s in (-1, 1): f.eye("food", (s * 0.14, -0.43, 1.2), 0.13, "#ff7a00", (s * 0.08, -1, -0.05), 0.36, lid=mel, lidcut=0.15, lidrot=-26)
    f.box(box, "food", (0.24, 0.28, 1.16), (0.24, 0.14, 0.5), (0, 8, 12), 0.01); f.box(red, "food", (0.24, 0.205, 1.2), (0.18, 0.02, 0.2), (0, 8, 12), 0)
    f.tube(f.mat("#c98a3c", "food"), "food", [(-0.2, 0.3, 0.8), (-0.24, 0.32, 1.2), (-0.32, 0.34, 1.62)], [0.06, 0.08, 0.05], 8)
    f.box(f.mat("#e9f4ff", "paper"), "food", (-0.02, 0.36, 1.1), (0.17, 0.17, 0.42), (0, -5, 0), 0.015); f.box(f.mat("#2f7bff", "paper"), "food", (-0.02, 0.27, 1.12), (0.15, 0.02, 0.16), (0, -5, 0), 0)
    f.tube(f.mat("#eaf6d4", "food"), "food", [(0.06, 0.12, 0.9), (0.08, 0.16, 1.36)], 0.045, 7); [f.tube(mel, "food", [(0.08, 0.16, 1.34), (0.08 + d * 0.08, 0.16, 1.56), (0.08 + d * 0.2, 0.18, 1.62)], [0.03, 0.03, 0.006], 5, 0.4) for d in (-1, 0.2, 1)]
    wh = lambda t, k: {f"w{j}": {"r": (-360 * t * k, 0, 0)} for j in range(4)}
    rat = lambda t, a: {"root": {"r": (a * sin(t, 3), a * sin(t, 2), 0), "l": (0, 0, 0.012 * a * abs(sin(t, 3)))}, "food": {"r": (a * 1.6 * sin(t, 2, 0.2), a * sin(t, 3), 0), "l": (0, 0, 0.012 * a * abs(sin(t, 2)))}}
    idle = lambda t: {**rat(t, 0.8), "jaw": {"r": (10 + 8 * sin(t), 0, 0)}}
    walk = lambda t: {**rat(t, 1.6), **wh(t, 2), "jaw": {"r": (12 + 12 * sin(t, 2), 0, 0)}}
    run = lambda t: {**rat(t, 3), **wh(t, 2), "jaw": {"r": (30 + 14 * sin(t, 2), 0, 0)}}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-20 * k, 0, 0), "l": (0, 0.16 * k, 0.05 * max(0, k))}, "food": {"r": (-10 * k, 0, 0)}, "jaw": {"r": (62 * max(0, k), 0, 0)}, **wh(t, 1)}
    basics(f, "root", idle, walk, run, atk=atk); return f


def tomato():
    f = K.Fig("tomato", 1.25); f.bone("root", (0, 0, 0.2), (0, 0, 0.6)); f.bone("hat", (0, 0, 1.05), (0, 0, 1.25), "root")
    red, grn, drk = f.mat("#ee2318", "food"), f.mat("#3fa534", "skin"), f.mat("#b8140f", "food")
    n = 24; f.fuse(red, "root", [f.ball(red, "root", (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.68), (0.33, 0.33, 0.38)) for a in [i * math.pi / 3 for i in range(6)]], 0.04, 3, 620)
    for i in range(6): a = i * math.pi / 3 + 0.3; f.tube(grn, "hat", [(0, 0, 1.06), (math.cos(a) * 0.2, math.sin(a) * 0.2, 1.11), (math.cos(a) * 0.38, math.sin(a) * 0.38, 1.0), (math.cos(a) * 0.44, math.sin(a) * 0.44, 0.9)], [0.05, 0.075, 0.05, 0.005], 5, 0.35)
    f.tube(grn, "hat", [(0, 0, 1.05), (0.02, 0, 1.17), (0.09, 0, 1.26)], [0.045, 0.035, 0.04], 6)
    for s in (-1, 1): f.eye("root", (s * 0.17, -0.45, 0.8), 0.135, "#3fdc4a", (s * 0.12, -1, -0.05), 0.4, lid=drk, lidcut=0.0, lidrot=-22)
    f.ball(f.mat("#4a0508", "skin"), "root", (0, -0.475, 0.54), (0.2, 0.075, 0.1), seg=12)
    for i in range(4): f.box(f.mat("#fffbe8", "plastic"), "root", (-0.105 + 0.07 * i, -0.535 + 0.02 * abs(i - 1.5), 0.6), (0.06, 0.03, 0.06), bevel=0.01)
    arms(f, grn, 0.46, 0.62, 0.38, 0.045); feet(f, grn, 0.19, 0.15, 0.32)
    f.ball(red, "armR", (0.46 + 0.32, -0.26, 0.5), 0.13, seg=10); f.ball(grn, "armR", (0.78, -0.26, 0.61), (0.07, 0.07, 0.025), seg=6)
    return simple(f, lambda t, k: {"hat": {"r": (8 * k * sin(t, 2), 9 * k * sin(t), 0)}}, hop=0.09)


def wifi():
    f = K.Fig("wifi", 1.6); f.bone("root", (0, 0, 0.8), (0, 0, 1.2)); [f.bone(f"an{n}", (s * 0.3, 0.1, 1.25), (s * 0.4, 0.12, 1.65), "root") for s, n in ((-1, "L"), (1, "R"))]; [f.bone(f"tl{i}", (x, 0, 0.62), (x, 0.05, 0.15), "root") for i, x in enumerate((-0.24, 0.0, 0.24))]
    blk, cy, ghost = f.mat("#262a38", "plastic"), f.mat("#25e6ff", "glow", 1), f.mat("#8fb4ff", "skin")
    f.box(blk, "root", (0, 0, 1.12), (0.92, 0.42, 0.3), bevel=0.08, seg=2)   # a router with somebody in it
    f.fuse(ghost, ["root", "tl0", "tl1", "tl2"], [f.ball(ghost, "root", (0, 0, 0.92), (0.36, 0.22, 0.24)), f.ball(ghost, "root", (0, 0.02, 0.7), (0.34, 0.2, 0.2))] + [f.ball(ghost, "root", (x, 0.02 + 0.03 * j, 0.56 - 0.13 * j), 0.13 - 0.025 * j) for x in (-0.24, 0.0, 0.24) for j in range(4)], 0.035, 5, 560)
    for s in (-1, 1): f.eye("root", (s * 0.2, -0.19, 1.13), 0.125, "#25e6ff", (s * 0.05, -1, 0), 0.4, "#eafcff", lid=blk, lidcut=0.25, lidrot=-26)
    for i in range(5): f.ball(cy if i < 2 else f.mat("#ff3b30", "glow", 0.9) if i == 4 else blk, "root", (-0.12 + 0.06 * i, -0.215, 1.02), 0.018, seg=6)
    f.tube(f.mat("#121623", "skin"), "root", [(-0.1, -0.235, 0.86), (-0.03, -0.25, 0.9), (0.03, -0.25, 0.9), (0.1, -0.235, 0.86)], 0.025, 5)
    for s, n in ((-1, "L"), (1, "R")): f.tube(blk, "an" + n, [(s * 0.32, 0.12, 1.22), (s * 0.38, 0.12, 1.45), (s * 0.44, 0.12, 1.68)], [0.04, 0.032, 0.026], 6); f.ball(cy, "an" + n, (s * 0.445, 0.12, 1.7), 0.045, seg=8)
    for r in (0.12, 0.22, 0.32): f.tube(cy, "root", [(math.sin(a) * r, 0.02, 1.28 + math.cos(a) * r) for a in [math.radians(d) for d in range(-48, 49, 16)]], 0.026, 6)
    f.ball(cy, "root", (0, 0.02, 1.3), 0.04, seg=8)
    f.tube(cy, "root", [(0, 0.2, 1.05), (0.05, 0.38, 0.85), (-0.05, 0.42, 0.55), (0.04, 0.5, 0.3)], [0.025, 0.022, 0.02, 0.02], 5); f.box(blk, "root", (0.05, 0.51, 0.25), (0.07, 0.07, 0.11), bevel=0.01)
    T = lambda t, a, l=0: {f"tl{i}": {"r": (l + a * sin(t, 1, i * 0.25), a * 0.6 * cos(t, 1, i * 0.25), 0)} for i in range(3)}; A = lambda t, a: {"anL": {"r": (a * sin(t, 2), a * sin(t), 0)}, "anR": {"r": (a * sin(t, 2, 0.3), a * sin(t, 1, 0.4), 0)}}
    idle = lambda t: {"root": {"l": (0, 0, 0.08 * sin(t)), "r": (0, 4 * sin(t, 1, 0.2), 0)}, **T(t, 12), **A(t, 6)}
    walk = lambda t: {"root": {"l": (0, 0, 0.08 * sin(t)), "r": (12, 5 * sin(t), 0)}, **T(t, 14, -20), **A(t, 12)}

    def atk(t): k = STRIKE(t); return {"root": {"l": (0, 0.1 * k, 0.12 * k), "r": (-18 * k, 5 * sin(t, 9) * (0.2 < t < 0.55), 0), "s": 1 + 0.1 * max(0, -k)}, "anL": {"r": (-30 * k, 20 * k, 0)}, "anR": {"r": (-30 * k, -20 * k, 0)}, **T(t, 16)}
    basics(f, "root", idle, walk, atk=atk); return f


def quad(t, a, g=0.5): return {f"leg{n}{j}": {"r": (a * sin(t, 1, g * j + 0.5 * (n == "R")), 0, 0), "l": (0, 0, 0.04 * max(0, cos(t, 1, g * j + 0.5 * (n == "R"))))} for n in "LR" for j in (0, 1)}


def rat():
    f = K.Fig("rat", 0.95); f.bone("root", (0, 0.1, 0.35), (0, 0.1, 0.7)); f.bone("head", (0, -0.38, 0.5), (0, -0.9, 0.5), "root"); f.bone("t1", (0, 0.6, 0.35), (0, 1.0, 0.4), "root"); f.bone("t2", (0, 1.0, 0.4), (0, 1.4, 0.6), "t1")
    fur, pink, belly = f.mat("#777085", "fur"), f.mat("#ff9fae", "skin"), f.mat("#b3a9b8", "fur")
    f.fuse(fur, "root", [f.ball(fur, "root", (0, 0.28, 0.42), (0.36, 0.4, 0.34)), f.ball(fur, "root", (0, -0.12, 0.42), (0.28, 0.34, 0.27)), f.ball(fur, "root", (0, 0.1, 0.62), (0.18, 0.4, 0.14))], 0.04, 4, 520, 0.03, 9)
    f.fuse(fur, "head", [f.ball(fur, "head", (0, -0.52, 0.56), (0.24, 0.26, 0.22)), f.ball(fur, "head", (0, -0.76, 0.48), (0.13, 0.2, 0.12))], 0.032, 4, 380, 0.015, 9); f.ball(pink, "head", (0, -0.96, 0.51), (0.06, 0.05, 0.05), seg=8)
    for s in (-1, 1): f.ball(fur, "head", (s * 0.21, -0.42, 0.8), (0.17, 0.045, 0.18), (0, 0, 14 * s), 12); f.ball(pink, "head", (s * 0.21, -0.45, 0.8), (0.12, 0.035, 0.13), (0, 0, 14 * s), 10); f.eye("head", (s * 0.13, -0.68, 0.64), 0.09, "#ff2e2e", (s * 0.3, -1, 0.05), 0.42, lid=fur, lidcut=0.2, lidrot=-24)
    for s in (-1, 1): [f.tube(f.mat("#e8e2ea", "plastic"), "head", [(s * 0.08, -0.88, 0.48), (s * 0.3, -0.9, 0.5 + 0.06 * k), (s * 0.42, -0.86, 0.52 + 0.1 * k)], [0.007, 0.006, 0.002], 3) for k in (-1, 0, 1)]; f.box(f.mat("#fff4cf", "food"), "head", (s * 0.026, -0.91, 0.38), (0.045, 0.03, 0.11), bevel=0.01)
    # the pizza it is not going to share
    ch = f.mat("#ffc23a", "food"); f.sheet(ch, "head", [[(x * w, y, 0.36 - 0.05 * abs(x) - 0.04 * i) for x in (-1, 0, 1)] for i, (y, w) in enumerate(((-0.78, 0.24), (-0.92, 0.17), (-1.06, 0.09), (-1.2, 0.012)))], 0.035); f.tube(f.mat("#c9843a", "food"), "head", [(-0.27, -0.74, 0.32), (0, -0.74, 0.38), (0.27, -0.74, 0.32)], 0.045, 6); [f.ball(f.mat("#d2281c", "food"), "head", (x, y, 0.35 - 0.3 * (-0.8 - y) * 0.5), (0.05, 0.05, 0.02), seg=8) for x, y in ((-0.09, -0.85), (0.08, -0.9), (0, -1.04))]
    f.tube(pink, ["root", "t1", "t2"], [(0, 0.6, 0.32), (0.05, 0.8, 0.26), (-0.04, 1.02, 0.32), (0.05, 1.22, 0.5), (0.0, 1.32, 0.72), (-0.08, 1.34, 0.88)], [0.075, 0.06, 0.05, 0.04, 0.03, 0.012], 7)
    for s, n in ((-1, "L"), (1, "R")):
        for j, y in enumerate((-0.25, 0.38)): b = f"leg{n}{j}"; f.bone(b, (s * 0.2, y, 0.3), (s * 0.24, y, 0), "root"); f.tube(fur, b, [(s * 0.2, y, 0.34), (s * 0.24, y, 0.1)], [0.1 + 0.03 * j, 0.05], 7); f.ball(pink, b, (s * 0.25, y - 0.06, 0.04), (0.065, 0.12, 0.04), seg=8)
    tl = lambda t, a: {"t1": {"r": (0, 0, a * sin(t))}, "t2": {"r": (8 * sin(t, 1, 0.2), 0, a * 1.4 * sin(t, 1, -0.2))}}
    idle = lambda t: {"head": {"r": (4 * sin(t, 3), 0, 9 * sin(t))}, "root": {"s": (1 + 0.015 * sin(t, 2), 1, 1 + 0.02 * sin(t, 2))}, **tl(t, 14)}
    walk = lambda t: {"root": {"l": (0, 0, 0.03 * abs(sin(t))), "r": (0, 0, 5 * sin(t))}, **quad(t, 32), **tl(t, 18)}
    run = lambda t: {"root": {"l": (0, 0, 0.1 * abs(sin(t))), "r": (9 * sin(t), 0, 0)}, "head": {"r": (-6 * sin(t), 0, 0)}, **quad(t, 50, 0.4), **tl(t, 10)}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-22 * k, 0, 0), "l": (0, 0.14 * k, 0.06 * k)}, "head": {"r": (-14 * k, 0, 0)}, **tl(t, 20)}
    basics(f, "root", idle, walk, run, atk=atk); return f


def spider():
    f = K.Fig("spider", 1.05); f.bone("root", (0, 0, 0.55), (0, 0, 0.8)); f.bone("butt", (0, 0.25, 0.6), (0, 0.7, 0.75), "root")
    blk, red, cu = f.mat("#24262f", "rubber"), f.mat("#ff2a2a", "glow", 1), f.mat("#e08a3c", "chrome"); wires = [f.mat(c, "plastic") for c in ("#ff3d6e", "#ffc21f", "#2fb8ff", "#37d67a")]
    f.fuse(blk, "root", [f.ball(blk, "root", (0, -0.1, 0.56), (0.32, 0.34, 0.23)), f.ball(blk, "root", (0, -0.34, 0.58), (0.23, 0.17, 0.18))], 0.035, 4, 320)
    # its behind is a ball of spare cable
    f.ball(blk, "butt", (0, 0.5, 0.72), (0.34, 0.36, 0.31), seg=12)
    for i in range(7): a = i * 0.45; ax = (math.cos(a), math.sin(a)); f.tube(wires[i % 4], "butt", [(0.36 * math.cos(u) * ax[0], 0.5 + 0.39 * math.sin(u), 0.72 + 0.34 * math.cos(u) * ax[1]) for u in [k * math.pi / 6 for k in range(13)]], 0.032, 5)
    f.tube(wires[1], "butt", [(0, 0.86, 0.78), (0.05, 1.0, 0.95), (0, 1.06, 1.1)], 0.028, 5); f.box(blk, "butt", (0, 1.07, 1.15), (0.12, 0.1, 0.12), bevel=0.02); [f.box(cu, "butt", (s * 0.03, 1.07, 1.24), (0.016, 0.03, 0.08), bevel=0) for s in (-1, 1)]
    for s in (-1, 1): f.eye("root", (s * 0.12, -0.46, 0.68), 0.115, "#ff2a2a", (s * 0.12, -1, 0.05), 0.34, "#ffe7e0", lid=blk, lidcut=0.2, lidrot=-26); f.ball(red, "root", (s * 0.27, -0.37, 0.7), 0.05, seg=8); f.ball(red, "root", (s * 0.19, -0.35, 0.8), 0.04, seg=8); f.tube(cu, "root", [(s * 0.08, -0.48, 0.5), (s * 0.1, -0.56, 0.42), (s * 0.06, -0.58, 0.33)], [0.035, 0.03, 0.006], 6)
    for s, n in ((-1, "L"), (1, "R")):
        for j in range(4):
            b = f"l{n}{j}"; a = math.radians(-52 + 36 * j); dx, dy = math.cos(a), math.sin(a); f.bone(b, (s * 0.22 * dx, 0.2 * dy, 0.58), (s * 0.7 * dx, 0.7 * dy, 0.2), "root")
            f.tube(blk, b, [(s * 0.22 * dx, 0.2 * dy, 0.58), (s * 0.5 * dx, 0.5 * dy, 0.9), (s * 0.75 * dx, 0.75 * dy, 0.62), (s * 0.94 * dx, 0.94 * dy, 0.18)], [0.045, 0.045, 0.04, 0.035], 6); f.ball(wires[j], b, (s * 0.5 * dx, 0.5 * dy, 0.9), 0.062, seg=6)
            f.box(wires[j], b, (s * 0.96 * dx, 0.96 * dy, 0.13), (0.08, 0.08, 0.12), (0, 0, math.degrees(a) * s), 0.015); f.box(cu, b, (s * 0.97 * dx, 0.97 * dy, 0.04), (0.035, 0.035, 0.09), (0, 0, math.degrees(a) * s), 0)
    L = lambda t, a, k=1: {f"l{n}{j}": {"r": (0, a * 0.5 * max(0, cos(t, k, 0.5 * ((j + (n == "R")) % 2))) * (1 if n == "L" else -1), a * sin(t, k, 0.5 * ((j + (n == "R")) % 2)))} for n in "LR" for j in range(4)}
    idle = lambda t: {"root": {"l": (0, 0, 0.03 * sin(t))}, "butt": {"r": (6 * sin(t, 1, 0.2), 0, 0)}, **L(t, 3)}
    walk = lambda t: {"root": {"l": (0, 0, 0.03 * abs(sin(t))), "r": (0, 0, 3 * sin(t))}, "butt": {"r": (4 * sin(t, 2), 0, 5 * sin(t))}, **L(t, 22)}
    run = lambda t: {"root": {"l": (0, 0, 0.05 * abs(sin(t)))}, "butt": {"r": (8 * sin(t, 2), 0, 8 * sin(t))}, **L(t, 32)}

    def atk(t):
        k = STRIKE(t); d = {"root": {"r": (-26 * k, 0, 0), "l": (0, 0.08 * k, 0.1 * k)}, "butt": {"r": (20 * k, 0, 0)}}
        for n in "LR": d[f"l{n}0"] = {"r": (-55 * k, 0, 0)}; d[f"l{n}1"] = {"r": (-25 * k, 0, 0)}
        return d
    basics(f, "root", idle, walk, run, atk=atk); return f


def goose():
    f = K.Fig("goose", 1.45); f.bone("root", (0, 0.1, 0.5), (0, 0.1, 0.9)); f.bone("n1", (0, -0.25, 0.75), (0, -0.35, 1.05), "root"); f.bone("head", (0, -0.36, 1.16), (0, -0.6, 1.3), "n1"); f.bone("beak", (0, -0.5, 1.2), (0, -0.8, 1.17), "head")
    wht, gry, ora, mou = f.mat("#eeeae4", "feather"), f.mat("#b9b4b0", "feather"), f.mat("#ff8c1a", "plastic"), f.mat("#a3122b", "skin")
    f.fuse(wht, ["root", "n1"], [f.ball(wht, "root", (0, 0.12, 0.6), (0.34, 0.46, 0.3)), f.ball(wht, "root", (0, 0.5, 0.72), (0.2, 0.26, 0.14), (24, 0, 0)), f.ball(wht, "root", (0, -0.2, 0.64), (0.27, 0.24, 0.27))], 0.04, 5, 560, 0.02, 8)
    f.tube(wht, ["root", "n1", "head"], [(0, -0.22, 0.62), (0, -0.36, 0.82), (0, -0.38, 1.0), (0, -0.35, 1.15), (0, -0.4, 1.27)], [0.2, 0.135, 0.105, 0.1, 0.12], 10); f.ball(wht, "head", (0, -0.45, 1.29), (0.155, 0.19, 0.145), seg=12)
    f.lathe(ora, "head", [(0.1, 0), (0.085, 0.1), (0.06, 0.22), (0.03, 0.28), (0, 0.29)], (0, -0.57, 1.28), (94, 0, 0), 10, (1, 0.6, 1)); f.lathe(ora, "beak", [(0.085, 0), (0.07, 0.1), (0.045, 0.2), (0, 0.24)], (0, -0.57, 1.215), (90, 0, 0), 10, (1, 0.35, 1)); f.ball(mou, "beak", (0, -0.62, 1.235), (0.06, 0.13, 0.02), seg=8)
    for i in range(4): [f.lathe(f.mat("#fff3cf", "food"), "head", [(0.012, 0), (0, 0.035)], (s * (0.075 - 0.012 * i), -0.62 - 0.045 * i, 1.25), (180, 0, 0), 4) for s in (-1, 1)]   # yes, geese have teeth
    for s in (-1, 1): f.eye("head", (s * 0.105, -0.53, 1.36), 0.065, "#ff3a1a", (s * 0.5, -1, 0), 0.4, lid=gry, lidcut=0.0, lidrot=-16); f.box(f.mat("#2b2730", "feather"), "head", (s * 0.085, -0.6, 1.435), (0.13, 0.03, 0.035), (0, 26 * s, 0), 0.01)
    f.lathe(f.mat("#e3233b", "cloth"), "n1", [(0.13, -0.05), (0.165, 0), (0.13, 0.05)], (0, -0.37, 0.9), (6, 0, 0), 14); f.sheet(f.mat("#e3233b", "cloth"), "n1", [[(0.08 + 0.05 * k + 0.03 * i, -0.24 + 0.1 * i, 0.9 - 0.02 * i + 0.02 * math.sin(i * 2)) for k in (0, 1, 2)] for i in range(4)], 0.015)
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("wing" + n, (s * 0.28, -0.08, 0.78), (s * 0.4, 0.4, 0.7), "root")
        # a folded wing: shoulder, a row of short feathers, then long ones that fan out past the tail
        f.ball(gry, "wing" + n, (s * 0.325, 0.02, 0.74), (0.055, 0.2, 0.15), (-14, 0, s * 6), seg=10)
        for q in range(4): f.ball(wht if q % 2 else gry, "wing" + n, (s * (0.35 - 0.012 * q), 0.12 + 0.075 * q, 0.73 - 0.012 * q), (0.03, 0.17, 0.085), (-22 + 5 * q, 0, s * 5), seg=8)
        for q in range(5): f.ball(f.mat("#8d8a92", "feather") if q % 2 else gry, "wing" + n, (s * (0.335 - 0.012 * q), 0.3 + 0.03 * q, 0.6 + 0.052 * q), (0.022, 0.27, 0.05), (4 + 5 * q, 0, -s * 5), seg=8)
        f.bone("leg" + n, (s * 0.14, 0.08, 0.36), (s * 0.14, 0.05, 0), "root"); f.tube(ora, "leg" + n, [(s * 0.14, 0.08, 0.38), (s * 0.15, 0.1, 0.2), (s * 0.15, 0.05, 0.03)], [0.045, 0.028, 0.03], 6); f.sheet(ora, "leg" + n, [[(s * 0.15 + x * w, y, 0.03) for x in (-1, 0, 1)] for y, w in ((0.08, 0.03), (-0.04, 0.09), (-0.14, 0.12))], 0.03)
    W = lambda a: {"wingL": {"r": (0, a, -a * 0.3)}, "wingR": {"r": (0, -a, a * 0.3)}}
    idle = lambda t: {"n1": {"r": (6 * sin(t), 0, 10 * sin(t, 1, 0.2))}, "head": {"r": (-5 * sin(t), 0, 14 * sin(t, 1, 0.3))}, **W(3 + 3 * sin(t, 2))}
    walk = lambda t: {"root": {"r": (0, 9 * sin(t), 5 * sin(t)), "l": (0, 0, 0.03 * abs(sin(t)))}, "n1": {"r": (8 * sin(t, 2), 0, 0)}, "head": {"r": (-8 * sin(t, 2), 0, 0)}, **biped(t, 32), **W(6)}
    run = lambda t: {"root": {"r": (12, 8 * sin(t), 0), "l": (0, 0, 0.07 * abs(sin(t)))}, "n1": {"r": (48, 0, 0)}, "head": {"r": (-52, 0, 0)}, "beak": {"r": (26, 0, 0)}, **biped(t, 50), **W(75 + 28 * sin(t, 2))}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-18 * k, 0, 0), "l": (0, 0.06 * k, 0)}, "n1": {"r": (-22 * k if k > 0 else -52 * k, 0, 0)}, "head": {"r": (12 * k if k > 0 else 46 * k, 0, 0)}, "beak": {"r": (32 * min(1, abs(k)), 0, 0)}, **W(80 * min(1, abs(k)) + 12 * sin(t, 5))}
    basics(f, "root", idle, walk, run, atk=atk); return f


MODELS = {"cone": cone, "bin": bin_, "cart": cart, "tomato": tomato, "wifi": wifi, "rat": rat, "spider": spider, "goose": goose}
