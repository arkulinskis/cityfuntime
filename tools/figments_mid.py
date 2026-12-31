"""City Fun Time's figments for level 210 to 300 (2026-12-31), made like the ones of tools/figment_models.py (same kit, same clips):
sculpted, painted, rigged and animated in headless Blender, written to theme/assets/mon-<name>.glb.

    python -I tools/slots.py blender tools/figments_mid.py -- [names...] [--shots DIR] [--out DIR]

scoot (rental-scooter bronco), hornet (delivery drone, flies), brella (inside-out umbrella bat, flies), matt (mattress),
washer (washing machine), boom (parking-gate samurai), blower (leaf-blower banshee), revolve (revolving doorman),
adboard (folding-sign lizard), crane (a crane that is a crane). Names, numbers, attacks and words: theme/assets/cft-foes-mid.js,
which also says how tall each one stands in the game.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bmesh  # noqa: E402
import figment_kit as K  # noqa: E402
from figment_models import FLINCH, STRIKE, basics, cos, curve, sin, words  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
LR = ((-1, "L"), (1, "R"))


# ------------------------------------------------------------------------------------------------ a few more parts
def wheel(f, bone, loc, r, w, tyre, hub, spokes=0, seg=16):
    """a wheel that rolls along y"""
    f.lathe(tyre, bone, [(r * 0.66, -w * 0.42), (r * 0.92, -w * 0.5), (r, -w * 0.2), (r, w * 0.2), (r * 0.92, w * 0.5), (r * 0.66, w * 0.42)], loc, (0, 90, 0), seg)
    f.lathe(hub, bone, [(0, w * 0.62), (r * 0.2, w * 0.58), (r * 0.26, w * 0.34), (r * 0.68, w * 0.26), (r * 0.68, -w * 0.26), (r * 0.26, -w * 0.34), (r * 0.2, -w * 0.58), (0, -w * 0.62)], loc, (0, 90, 0), max(8, seg - 4))


def coil(f, mat, bone, a, b, r, turns, wire, n=7):
    """a spring from a to b"""
    A, B = Vector(a), Vector(b); t = (B - A).normalized(); x = t.cross(Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))).normalized(); y = t.cross(x); N = turns * n
    f.tube(mat, bone, [tuple(A + (B - A) * i / N + (x * math.cos(2 * math.pi * i / n) + y * math.sin(2 * math.pi * i / n)) * r) for i in range(N + 1)], wire, 3)


def ribbed(f, mat, bone, pts, r, rings=10, seg=9, dip=0.78):
    """a corrugated hose along pts"""
    P = [Vector(p) for p in pts]; out, rad = [], []
    for i in range(rings * 2 + 1):
        u = i / (rings * 2) * (len(P) - 1); k = min(int(u), len(P) - 2); w = u - k
        p0, p1, p2, p3 = P[max(0, k - 1)], P[k], P[k + 1], P[min(len(P) - 1, k + 2)]
        out.append(tuple(0.5 * (2 * p1 + (p2 - p0) * w + (2 * p0 - 5 * p1 + 4 * p2 - p3) * w * w + (3 * p1 - p0 - 3 * p2 + p3) * w ** 3))); rad.append(r if i % 2 else r * dip)
    f.tube(mat, bone, out, rad, seg)


def stack(f, mat, bone, rows):
    """a closed skin through rings of points (all of one length)"""
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rows]; n = len(rows[0])
    for a, b in zip(V, V[1:]):
        for i in range(n): bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    bm.faces.new(V[0][::-1]); bm.faces.new(V[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return f._new(bm, mat, bone)


def squircle(a, rx, ry, p=0.3): return math.copysign(abs(math.cos(a)) ** p, math.cos(a)) * rx, math.copysign(abs(math.sin(a)) ** p, math.sin(a)) * ry


def truss(f, mat, bone, a, b, wa, wb, n, r=0.022, thin=0.013, up=(1, 0, 0)):
    """a lattice girder from a to b, wa and wb wide"""
    A, B = Vector(a), Vector(b); t = (B - A).normalized(); x = Vector(up); x = (x - t * x.dot(t)).normalized(); y = t.cross(x)
    P = [[tuple(A + (B - A) * i / n + (x * sx + y * sy) * (wa + (wb - wa) * i / n) / 2) for i in range(n + 1)] for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for c in P: f.tube(mat, bone, [c[0], c[-1]], r, 5)
    for k in range(4):
        q = P[(k + 1) % 4]; f.tube(mat, bone, [(P[k] if i % 2 == 0 else q)[i] for i in range(n + 1)], thin, 3)


def ring(mat, f, bone, loc, r, w, rot=(0, 0, 0), seg=16, h=None):
    h = h or w; tor(f, mat, bone, [(r - w, -h / 2), (r, -h / 2), (r + w * 0.35, 0), (r, h / 2), (r - w, h / 2)], loc, rot, seg)


def tor(f, mat, bone, prof, loc=(0, 0, 0), rot=(0, 0, 0), seg=16):
    """like Fig.lathe, but the outline is closed: a ring with a hole (lathe puts a lid on both ends)"""
    bm = bmesh.new(); V = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] for r, z in prof]
    for a, b in zip(V, V[1:] + V[:1]):
        for i in range(seg): bm.faces.new([a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(f._m(loc, rot)); return f._soft(f._new(bm, mat, bone))


def teeth(f, mat, bone, pts, size, down=True, seg=5):
    for x, y, z in pts: f.lathe(mat, bone, [(size * 0.42, 0), (size * 0.3, size * 0.5), (0, size)], (x, y, z), (180 if down else 0, 0, 0), seg)


def glove(f, mat, bone, c, s, r=0.12, fist=True):
    """a fist whose knuckles point down the arm (the wrist stays straight); c = its middle"""
    x, y, z = c; p = [f.ball(mat, bone, c, (r, r * 1.05, r * 0.95), seg=10)]
    for i in range(3): p.append(f.ball(mat, bone, (x + (i - 1) * r * 0.62, y - r * 0.72, z - r * 0.5), (r * 0.36, r * 0.46, r * 0.42), seg=8))
    p.append(f.ball(mat, bone, (x - s * r * 0.95, y - r * 0.35, z + r * 0.1), (r * 0.34, r * 0.5, r * 0.36), (20, 0, 0), seg=8))
    return f.fuse(mat, bone, p, r * 0.22, 2, 260)


# ============================================================================================================ 210
def scoot():
    """Scooter Bronco: a rental scooter that threw its last rider in 2023 and liked it. A dollar to unlock. It is never unlocked."""
    f = K.Fig("scoot", 1.95)
    f.bone("root", (0, 0.15, 0.78), (0, -0.4, 0.8)); f.bone("neck", (0, -0.5, 0.85), (0, -0.78, 1.55), "root"); f.bone("head", (0, -0.78, 1.55), (0, -1.2, 1.45), "neck"); f.bone("jaw", (0, -0.86, 1.46), (0, -1.2, 1.3), "head")
    f.bone("tail", (0, 0.78, 0.82), (0, 1.15, 1.0), "root"); f.bone("tail2", (0, 1.12, 0.98), (0, 1.35, 0.6), "tail")
    teal, tealD, lime, dark, steel = f.mat("#12c2a2", "paint", 0, 0.45), f.mat("#0a7d74", "skin"), f.mat("#d8f23a", "paint"), f.mat("#20242c", "rubber"), f.mat("#aab4bf", "metal")
    chrome, white, coral = f.mat("#dfe6ec", "chrome"), f.mat("#fff8ea", "plastic"), f.mat("#ff5a4a", "plastic")
    # the deck is its back, the battery its belly
    f.box(teal, "root", (0, 0.16, 0.86), (0.42, 1.26, 0.13), bevel=0.055, seg=2); f.box(dark, "root", (0, 0.2, 0.93), (0.33, 1.02, 0.02), bevel=0.008)
    for i in range(5): f.box(lime, "root", (0, -0.12 + 0.16 * i, 0.945), (0.26, 0.05, 0.012), (0, 0, 0), 0.004)
    f.fuse(tealD, "root", [f.ball(tealD, "root", (0, 0.5, 0.74), (0.23, 0.3, 0.19)), f.ball(tealD, "root", (0, 0.12, 0.7), (0.2, 0.36, 0.15)), f.ball(tealD, "root", (0, -0.28, 0.75), (0.24, 0.27, 0.22))], 0.035, 5, 420)
    f.box(dark, "root", (0, 0.12, 0.6), (0.24, 0.5, 0.12), bevel=0.03)
    for i in range(4): f.box(f.mat("#5cff7a", "glow", 1) if i < 3 else coral, "root", (0.123, 0.0 + 0.085 * i, 0.61), (0.012, 0.05, 0.045), bevel=0)
    for s in (-1, 1): words(f, white, "root", "$1/MIN", (s * 0.215, 0.18, 0.865), 0.1, (90, 0, 90 * s), 0.004)
    f.box(teal, "root", (0, 0.86, 0.94), (0.24, 0.34, 0.03), (-24, 0, 0), 0.012); f.box(f.mat("#ff2a2a", "glow", 0.9), "root", (0, 1.02, 0.99), (0.12, 0.03, 0.05), (-24, 0, 0), 0.01)
    # the stem is its neck, with a mane of handlebar streamers
    f.tube(steel, "neck", [(0, -0.48, 0.8), (0, -0.62, 1.16), (0, -0.78, 1.54)], [0.085, 0.07, 0.065], 10); f.tube(teal, "neck", [(0, -0.44, 0.74), (0, -0.56, 1.02)], [0.13, 0.095], 10)
    f.box(dark, "neck", (0, -0.6, 1.12), (0.17, 0.16, 0.1), (-20, 0, 0), 0.025); f.box(coral, "neck", (0.1, -0.6, 1.14), (0.04, 0.05, 0.17), (-20, 0, 0), 0.012)
    f.box(white, "neck", (0, -0.79, 1.3), (0.17, 0.018, 0.17), (-20, 0, 0), 0.01)   # the code you scan
    rn = random.Random(3)
    for i in range(5):
        for j in range(5):
            if (i in (0, 4) and j in (0, 1)) or rn.random() < 0.45: f.box(dark, "neck", (-0.06 + 0.03 * i, -0.802 + 0.011 * (j - 2), 1.36 - 0.03 * j), (0.027, 0.01, 0.027), (-20, 0, 0), 0)
    for i in range(7):
        u = i / 6; y, z, c = -0.5 - 0.27 * u, 1.05 + 0.66 * u, (coral, lime, white)[i % 3]
        for s in (-1, 1): f.tube(c, "neck" if i < 5 else "head", [(s * 0.02, y + 0.05, z), (s * 0.1, y + 0.2, z + 0.06), (s * 0.15, y + 0.33, z - 0.05), (s * 0.13, y + 0.4, z - 0.2)], [0.028, 0.036, 0.028, 0.004], 5, 0.45)
    # the head
    f.fuse(teal, "head", [f.ball(teal, "head", (0, -0.84, 1.66), (0.21, 0.25, 0.2)), f.ball(teal, "head", (0, -1.08, 1.56), (0.155, 0.22, 0.125)), f.ball(teal, "head", (0, -1.26, 1.53), (0.15, 0.12, 0.11))], 0.03, 5, 560)
    f.fuse(tealD, "jaw", [f.ball(tealD, "jaw", (0, -1.0, 1.42), (0.12, 0.2, 0.06)), f.ball(tealD, "jaw", (0, -1.2, 1.39), (0.115, 0.1, 0.06))], 0.028, 4, 200)
    for i in range(5): f.box(white, "head", (-0.09 + 0.045 * i, -1.33 + 0.012 * abs(i - 2) ** 2, 1.45), (0.042, 0.035, 0.07), bevel=0.01); f.box(white, "jaw", (-0.08 + 0.04 * i, -1.275 + 0.012 * abs(i - 2) ** 2, 1.42), (0.037, 0.03, 0.055), bevel=0.01)
    for s in (-1, 1):
        f.ball(dark, "head", (s * 0.075, -1.365, 1.57), (0.032, 0.02, 0.026), seg=8); f.eye("head", (s * 0.165, -0.95, 1.74), 0.115, "#ff8a1a", (s * 0.42, -1, 0.0), 0.4, lid=tealD, lidcut=0.22, lidrot=-34)
        f.lathe(teal, "head", [(0.03, 0), (0.07, 0.08), (0.05, 0.18), (0, 0.26)], (s * 0.13, -0.72, 1.8), (-14, 24 * s, 0), 7, (1, 0.5, 1))
        # handlebars for horns, with grips and a brake lever
        f.tube(chrome, "head", [(0, -0.8, 1.83), (s * 0.24, -0.8, 1.86), (s * 0.42, -0.86, 1.96), (s * 0.5, -0.93, 2.12)], [0.035, 0.035, 0.034, 0.03], 8); f.tube(dark, "head", [(s * 0.41, -0.855, 1.95), (s * 0.47, -0.9, 2.05), (s * 0.525, -0.97, 2.2)], [0.048, 0.052, 0.046], 8)
        f.ball(coral, "head", (s * 0.53, -0.975, 2.215), 0.05, seg=8); f.tube(steel, "head", [(s * 0.34, -0.86, 1.88), (s * 0.44, -1.0, 1.96), (s * 0.53, -1.06, 2.06)], [0.018, 0.016, 0.012], 5)
    f.ball(chrome, "head", (-0.17, -0.8, 1.9), (0.065, 0.065, 0.05), seg=10, cut=-0.2); f.lathe(dark, "head", [(0.085, 0), (0.095, 0.05), (0.08, 0.07), (0, 0.075)], (0, -0.98, 1.84), (62, 0, 0), 12); f.ball(f.mat("#fff3b0", "glow", 1), "head", (0, -1.04, 1.87), (0.068, 0.045, 0.068), seg=10)
    f.tube(dark, "head", [(-0.3, -0.8, 1.87), (-0.2, -0.98, 1.72), (-0.09, -0.86, 1.52), (-0.03, -0.72, 1.36)], 0.014, 5)
    # the tail: a charging cable, still plugged into nothing
    coil(f, dark, ["tail", "tail2"], (0, 0.82, 0.84), (0, 1.2, 0.98), 0.055, 5, 0.018); f.tube(dark, "tail2", [(0, 1.2, 0.98), (0, 1.34, 0.86), (0, 1.36, 0.66)], [0.02, 0.02, 0.024], 6)
    f.box(lime, "tail2", (0, 1.36, 0.6), (0.12, 0.09, 0.13), bevel=0.02); [f.tube(chrome, "tail2", [(s * 0.03, 1.36, 0.54), (s * 0.03, 1.36, 0.46)], 0.012, 5) for s in (-1, 1)]
    # legs of folding forks, and a small wheel in every shoe
    for s, n in LR:
        for j, y in enumerate((-0.32, 0.6)):
            b, b2 = f"leg{n}{j}", f"foot{n}{j}"; o = 0.1 if j else -0.04; f.bone(b, (s * 0.18, y, 0.76), (s * 0.25, y + o, 0.45), "root"); f.bone(b2, (s * 0.25, y + o, 0.44), (s * 0.25, y, 0.13), b)
            f.tube(teal, b, [(s * 0.15, y, 0.8), (s * 0.23, y + o * 0.5, 0.62), (s * 0.25, y + o, 0.45)], [0.12, 0.09, 0.07], 9); f.ball(lime, b, (s * 0.25, y + o, 0.45), 0.075, seg=8)
            for q in (-1, 1): f.tube(steel, b2, [(s * 0.25 + q * 0.05, y + o, 0.44), (s * 0.25 + q * 0.055, y, 0.15)], 0.022, 5)
            f.box(teal, b2, (s * 0.25, y - 0.01, 0.31), (0.1, 0.2, 0.025), (8, 0, 0), 0.01); wheel(f, b2, (s * 0.25, y, 0.145), 0.145, 0.085, dark, lime, seg=14)

    def legs(t, a, g=0.5, lift=0.1):
        d = {}
        for n in "LR":
            for j in (0, 1): p = 0.5 * (n == "R") * (g != 0.12) + 0.1 * (n == "R") + g * j; d[f"leg{n}{j}"] = {"r": (a * sin(t, 1, p), 0, 0), "l": (0, 0, lift * max(0, cos(t, 1, p)))}; d[f"foot{n}{j}"] = {"r": (a * 0.9 * max(0, cos(t, 1, p)) * (1 if j else -1) * -1, 0, 0)}
        return d
    tl = lambda t, a, k=1, up=0: {"tail": {"r": (up, 0, a * sin(t, k))}, "tail2": {"r": (up * 0.5, 0, a * 1.4 * sin(t, k, -0.2))}}
    idle = lambda t: {"root": {"l": (0, 0, 0.012 * sin(t, 2))}, "neck": {"r": (4 * sin(t), 0, 6 * sin(t, 1, 0.2))}, "head": {"r": (6 * sin(t, 2, 0.1), 0, 6 * sin(t, 1, 0.3))}, "jaw": {"r": (6 + 5 * sin(t, 3), 0, 0)}, "legR0": {"r": (-22 * max(0, sin(t, 2)), 0, 0)}, "footR0": {"r": (30 * max(0, sin(t, 2)), 0, 0)}, **tl(t, 16, 2)}
    walk = lambda t: {"root": {"l": (0, 0, 0.03 * abs(sin(t))), "r": (2 * sin(t, 2), 3 * sin(t), 0)}, "neck": {"r": (7 * sin(t, 2), 0, 0)}, "head": {"r": (-5 * sin(t, 2, 0.1), 0, 0)}, **tl(t, 20), **legs(t, 24, 0.25)}
    run = lambda t: {"root": {"l": (0, 0, 0.16 * max(0, sin(t))), "r": (11 * cos(t), 0, 0)}, "neck": {"r": (14 - 10 * cos(t), 0, 0)}, "head": {"r": (-12 + 8 * cos(t), 0, 0)}, "jaw": {"r": (22, 0, 0)}, **tl(t, 8, 1, 30), **legs(t, 42, 0.42 if False else 0.12, 0.14)}

    def atk(t):   # it bucks: up on the back wheels, then horns first
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-34 * u + 20 * w, 0, 0), "l": (0, 0.1 * k, 0.16 * u)}, "neck": {"r": (-14 * u + 34 * w, 0, 0)}, "head": {"r": (10 * u + 14 * w, 0, 0)}, "jaw": {"r": (24 * abs(k), 0, 0)}, "legL0": {"r": (-50 * u, 0, 0)}, "legR0": {"r": (-30 * u, 0, 0)}, "footL0": {"r": (60 * u, 0, 0)}, "footR0": {"r": (40 * u, 0, 0)}, "legL1": {"r": (30 * u + 36 * w, 0, 0)}, "legR1": {"r": (30 * u + 44 * w, 0, 0)}, **tl(t, 20, 3, 30 * u)}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 220
def hornet():
    """Delivery Hornet: your parcel, a day late and angry about it. Sign here. No, HERE."""
    f = K.Fig("hornet", 1.5)
    f.bone("root", (0, 0, 0.95), (0, 0, 1.2)); f.bone("head", (0, -0.28, 0.98), (0, -0.6, 0.95), "root"); f.bone("abd", (0, 0.24, 0.92), (0, 0.9, 0.7), "root"); f.bone("sting", (0, 0.86, 0.66), (0, 1.1, 0.5), "abd")
    yel, blk, card, tape, steel, white = f.mat("#ffc21a", "skin"), f.mat("#1d1f27", "plastic"), f.mat("#c98f55", "paper"), f.mat("#23242c", "plastic"), f.mat("#8d97a3", "metal"), f.mat("#f5f1e6", "plastic")
    red, grn = f.mat("#ff3838", "glow", 1), f.mat("#3cff8a", "glow", 1)
    # the middle: a drone's shell over a fuzzy chest
    f.fuse(yel, "root", [f.ball(yel, "root", (0, 0, 0.95), (0.25, 0.3, 0.22)), f.ball(yel, "root", (0, -0.12, 0.92), (0.2, 0.2, 0.18))], 0.03, 4, 320, 0.02, 9)
    f.box(blk, "root", (0, 0.02, 1.13), (0.34, 0.5, 0.13), bevel=0.055, seg=2, taper=(0.75, 0.8)); f.box(steel, "root", (0, 0.02, 1.21), (0.16, 0.24, 0.04), bevel=0.012); f.tube(blk, "root", [(0.08, 0.1, 1.2), (0.1, 0.14, 1.42)], [0.014, 0.01], 5); f.ball(red, "root", (0.1, 0.14, 1.43), 0.028, seg=6)
    for i in range(3): f.box(grn if i else red, "root", (-0.06 + 0.06 * i, -0.205, 1.14), (0.03, 0.03, 0.022), bevel=0)
    # four arms, four rotors, blades in hazard stripes
    for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
        c = (sx * 0.62, 0.04 + sy * 0.42, 1.24); b = f"rot{i}"; f.bone(b, c, (c[0], c[1], c[2] + 0.2), "root")
        f.tube(blk, "root", [(sx * 0.12, 0.02 + sy * 0.12, 1.12), (sx * 0.38, 0.03 + sy * 0.28, 1.15), (c[0], c[1], 1.17)], [0.05, 0.04, 0.036], 7); f.lathe(steel, "root", [(0.055, 0), (0.075, 0.02), (0.075, 0.09), (0.045, 0.11)], (c[0], c[1], 1.13), seg=10)
        f.tube(yel, "root", [(sx * 0.4, 0.03 + sy * 0.285, 1.153), (sx * 0.47, 0.03 + sy * 0.325, 1.158)], 0.044, 7)
        f.lathe(yel, b, [(0.04, 0), (0.035, 0.04), (0, 0.055)], (c[0], c[1], 1.245), seg=8)
        for q in (0, 1):
            g = [[(c[0] + math.cos(q * math.pi + sx * 0.5) * r - math.sin(q * math.pi + sx * 0.5) * w * ww, c[1] + math.sin(q * math.pi + sx * 0.5) * r + math.cos(q * math.pi + sx * 0.5) * w * ww, 1.262 + 0.02 * ww * (1 if q else 1)) for ww in (-1, 1)] for r, w in ((0.03, 0.02), (0.12, 0.045), (0.3, 0.04), (0.36, 0.02))]
            f.sheet(blk, b, g[:3], 0.012); f.sheet(yel, b, g[2:], 0.013)
    # the abdomen is the parcel
    f.box(card, "abd", (0, 0.58, 0.82), (0.52, 0.62, 0.46), (-16, 0, 0), 0.025); T = lambda y: (0, 0.58 + y * math.cos(math.radians(16)), 0.82 - y * math.sin(math.radians(16)))
    for y in (-0.2, 0.0, 0.2): f.box(tape if y else yel, "abd", T(y), (0.535, 0.085, 0.475), (-16, 0, 0), 0.008)
    f.box(white, "abd", (0.02, 0.655, 1.038), (0.26, 0.17, 0.012), (-16, 0, 8), 0.003); words(f, tape, "abd", "FRAGILE", (0.02, 0.655, 1.046), 0.055, (-16, 0, 8), 0.004); [f.box(tape, "abd", (-0.07 + 0.026 * i, 0.62 - 0.0, 1.055), (0.008 + 0.006 * (i % 3), 0.05, 0.006), (-16, 0, 8), 0) for i in range(7)]
    for s in (-1, 1): words(f, f.mat("#e23b2e", "plastic"), "abd", "OUCH", (s * 0.27, 0.6, 0.8), 0.13, (90, 0, 90 * s), 0.004)
    f.lathe(blk, "abd", [(0.17, 0), (0.15, 0.08), (0.09, 0.14)], (0, 0.86, 0.73), (-108, 0, 0), 10); f.tube(f.mat("#e9eef3", "chrome"), "sting", [(0, 0.96, 0.7), (0, 1.12, 0.62), (0, 1.22, 0.48), (0, 1.24, 0.34)], [0.065, 0.05, 0.026, 0.003], 9)
    # the head: two big lenses that never blink
    f.fuse(yel, "head", [f.ball(yel, "head", (0, -0.42, 0.97), (0.24, 0.2, 0.21)), f.ball(yel, "head", (0, -0.52, 0.86), (0.15, 0.13, 0.12))], 0.028, 4, 360)
    f.box(blk, "head", (0, -0.42, 1.12), (0.15, 0.3, 0.05), (10, 0, 0), 0.02)
    for s in (-1, 1):
        f.eye("head", (s * 0.165, -0.53, 1.03), 0.155, "#ff5a1a", (s * 0.28, -1, -0.05), 0.34, "#fff2c0", lid=blk, lidcut=0.28, lidrot=-36); ring(steel, f, "head", (s * 0.18, -0.555, 1.03), 0.165, 0.022, (90, 0, s * 16), 14)
        f.tube(blk, "head", [(s * 0.07, -0.48, 1.15), (s * 0.13, -0.6, 1.32), (s * 0.25, -0.74, 1.36)], [0.022, 0.018, 0.013], 6); f.ball(red if s < 0 else grn, "head", (s * 0.255, -0.75, 1.36), 0.036, seg=8)
        f.tube(blk, "head", [(s * 0.11, -0.6, 0.83), (s * 0.13, -0.72, 0.77), (s * 0.03, -0.77, 0.71)], [0.04, 0.033, 0.006], 6)   # the pincers
        for j, y in enumerate((-0.16, 0.0, 0.15)):
            b = f"leg{'L' if s < 0 else 'R'}{j}"; f.bone(b, (s * 0.15, y, 0.82), (s * 0.3, y, 0.4), "root"); f.tube(blk, b, [(s * 0.13, y, 0.84), (s * 0.34, y - 0.03, 0.78), (s * 0.36, y + 0.03, 0.54), (s * 0.29, y - 0.05, 0.36)], [0.034, 0.03, 0.023, 0.01], 5)
    f.tube(blk, "head", [(-0.07, -0.655, 0.86), (0, -0.67, 0.835), (0.07, -0.655, 0.86)], [0.008, 0.02, 0.008], 5)

    def spin(t, k): return {f"rot{i}": {"r": (0, 0, 360 * k * t * (1 if i in (0, 3) else -1))} for i in range(4)}
    lg = lambda t, a, b=0: {f"leg{n}{j}": {"r": (b + a * sin(t, 2, 0.15 * j + 0.3 * (n == "R")), 0, 0)} for n in "LR" for j in range(3)}
    idle = lambda t: {"root": {"l": (0.03 * sin(t), 0, 0.05 * sin(t, 2)), "r": (0, 4 * sin(t), 0)}, "head": {"r": (4 * sin(t, 2), 0, 12 * sin(t))}, "abd": {"r": (5 * sin(t, 2, 0.2), 0, 0)}, **lg(t, 8), **spin(t, 8)}
    walk = lambda t: {"root": {"l": (0, 0, 0.05 * sin(t)), "r": (12, 5 * sin(t), 0)}, "head": {"r": (-8, 0, 0)}, "abd": {"r": (-8 + 5 * sin(t, 1, 0.2), 0, 0)}, **lg(t, 10, 14), **spin(t, 4)}
    run = lambda t: {"root": {"l": (0, 0, 0.03 * sin(t)), "r": (30, 6 * sin(t), 0)}, "head": {"r": (-20, 0, 0)}, "abd": {"r": (-16, 0, 0)}, **lg(t, 6, 34), **spin(t, 3)}

    def atk(t):   # rears up and brings the sting round underneath
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-24 * u - 34 * w, 0, 0), "l": (0, 0.14 * k, 0.14 * u)}, "abd": {"r": (16 * u - 62 * w, 0, 0)}, "sting": {"r": (-26 * w, 0, 0), "s": 1 + 0.25 * w}, "head": {"r": (12 * u + 24 * w, 0, 0)}, **lg(t, 10, -20 * k), **spin(t, 4)}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 230
def brella():
    """Inside-Out Bat: an umbrella that gave up in one gust and has held it against you ever since."""
    f = K.Fig("brella", 1.9)
    f.bone("root", (0, 0, 1.0), (0, 0, 1.3)); f.bone("head", (0, -0.06, 1.24), (0, -0.1, 1.6), "root"); f.bone("hook", (0, 0.02, 0.7), (0, 0, 0.2), "root")
    navy, rose, fur, furD, chrome, wood = f.mat("#26317c", "cloth"), f.mat("#ff4f7b", "cloth"), f.mat("#5a4b86", "fur"), f.mat("#3a2f5e", "fur"), f.mat("#d5dde6", "chrome"), f.mat("#a5622c", "skin")
    white = f.mat("#fff8ea", "plastic")
    # the stick right through it, the crook for a tail
    f.tube(chrome, "root", [(0, 0.1, 0.62), (0, 0.1, 1.86)], 0.026, 7); f.lathe(chrome, "root", [(0.045, 0), (0.03, 0.08), (0, 0.2)], (0, 0.1, 1.82), seg=8); f.lathe(navy, "root", [(0.12, 0), (0.07, 0.07), (0.03, 0.1)], (0, 0.1, 1.72), seg=10)
    f.tube(wood, "hook", [(0, 0.1, 0.7), (0, 0.1, 0.36), (0, 0.06, 0.2), (0, -0.06, 0.12), (0, -0.19, 0.17), (0, -0.23, 0.3)], [0.036, 0.046, 0.05, 0.05, 0.046, 0.042], 9); f.lathe(chrome, "hook", [(0.05, 0), (0.05, 0.05)], (0, 0.1, 0.62), seg=9); f.ball(chrome, "hook", (0, -0.23, 0.31), 0.046, seg=8)
    # a small round furious bat
    f.fuse(fur, "root", [f.ball(fur, "root", (0, 0, 1.02), (0.23, 0.2, 0.27)), f.ball(fur, "root", (0, -0.03, 1.18), (0.22, 0.19, 0.16))], 0.035, 4, 380, 0.03, 8)
    f.ball(f.mat("#8f7dc4", "fur"), "root", (0, -0.12, 0.99), (0.155, 0.11, 0.19), seg=12)
    f.fuse(fur, "head", [f.ball(fur, "head", (0, -0.08, 1.42), (0.27, 0.22, 0.22)), f.ball(fur, "head", (0, -0.25, 1.35), (0.13, 0.1, 0.09)), f.ball(fur, "head", (-0.15, -0.17, 1.33), 0.09), f.ball(fur, "head", (0.15, -0.17, 1.33), 0.09)], 0.032, 4, 520, 0.02, 9)
    f.fuse(furD, "head", [f.ball(furD, "head", (-0.03, -0.355, 1.4), (0.045, 0.03, 0.035)), f.ball(furD, "head", (0.03, -0.355, 1.4), (0.045, 0.03, 0.035)), f.ball(furD, "head", (0, -0.35, 1.435), (0.03, 0.025, 0.05))], 0.016, 2, 90)
    f.tube(f.mat("#4a0f26", "skin"), "head", [(-0.15, -0.29, 1.29), (-0.07, -0.335, 1.265), (0.07, -0.335, 1.265), (0.15, -0.29, 1.29)], [0.012, 0.035, 0.035, 0.012], 7); teeth(f, white, "head", [(-0.075, -0.36, 1.29), (0.075, -0.36, 1.29)], 0.1); teeth(f, white, "head", [(-0.025, -0.365, 1.28), (0.025, -0.365, 1.28)], 0.045)
    for s in (-1, 1):
        f.eye("head", (s * 0.125, -0.235, 1.5), 0.112, "#ffd21f", (s * 0.12, -1, 0), 0.32, "#fffbe0", lid=furD, lidcut=0.18, lidrot=-28, slit=0.5)
        f.lathe(fur, "head", [(0.09, 0), (0.13, 0.12), (0.08, 0.3), (0, 0.42)], (s * 0.17, -0.02, 1.55), (6, 24 * s, 0), 9, (1, 0.45, 1)); f.lathe(rose, "head", [(0.05, 0), (0.09, 0.1), (0.05, 0.24), (0, 0.33)], (s * 0.175, -0.055, 1.58), (6, 24 * s, 0), 8, (1, 0.3, 1))
        f.tube(furD, "root", [(s * 0.08, 0.0, 0.8), (s * 0.07, -0.03, 0.7), (s * 0.03, 0.05, 0.66)], [0.04, 0.03, 0.02], 6); [f.lathe(white, "root", [(0.014, 0), (0, 0.06)], (s * (0.03 + 0.03 * q), 0.02, 0.69), (120, 0, 0), 4) for q in range(3)]
    # the canopy, blown inside out: panels between bent ribs, dark behind, pink in front, a scalloped edge and a tear
    for s, n in LR:
        w1, w2 = "wing" + n, "tip" + n; f.bone(w1, (s * 0.16, 0.08, 1.2), (s * 0.6, 0.0, 1.4), "root"); f.bone(w2, (s * 0.64, -0.02, 1.38), (s * 1.25, -0.24, 1.5), w1)
        ribs = [(76, 0.95), (43, 1.24), (12, 1.36), (-20, 1.2), (-54, 0.86)]

        def pt(a, r, R, y=0.0): q = r / 1.3; return (s * (0.1 + math.cos(math.radians(a)) * r), 0.1 - 0.34 * q * q * (0.8 + 0.2 * R) + y, 1.16 + math.sin(math.radians(a)) * r * 0.86 + 0.1 * q * q)
        for k in range(4):
            (a0, r0), (a1, r1) = ribs[k], ribs[k + 1]; M = 5; A = [i / (M - 1) for i in range(M)]
            for mat, y in ((navy, 0.022), (rose, 0.0)):
                f.sheet(mat, [w1, w2], [[pt(a0 + (a1 - a0) * u, (0.05 + 0.95 * j / 5) * (r0 + (r1 - r0) * u) * (1 - 0.17 * math.sin(math.pi * u) * (j / 5) ** 2), 1, y + 0.05 * math.sin(math.pi * u) * math.sin(math.pi * j / 5)) for u in A] for j in range(6)], 0.01)
        for a, r in ribs: f.tube(chrome, [w1, w2], [pt(a, r * q, 1, -0.014) for q in (0.05, 0.35, 0.7, 1.0, 1.08)], [0.017, 0.016, 0.014, 0.012, 0.01], 5); f.ball(chrome, w2 if r > 0.9 else w1, pt(a, r * 1.09, 1, -0.014), 0.026, seg=6)
        for a in (43, 12, -20): f.tube(chrome, w1, [(s * 0.05, 0.08, 1.02), pt(a, 0.55, 1, -0.02)], 0.011, 4)
        for a, r, z in ((26, 0.86, 0.1), (-4, 0.72, 0.08), (30, 0.52, 0.06), (-36, 0.6, 0.07)): p = pt(a, r, 1, -0.02); f.ball(white, w2 if r > 0.6 else w1, p, (z * 0.7, 0.012, z * 0.7), (0, 0, -s * 26 * r), seg=9)   # polka dots

    def flap(t, a, k=1, b=0): return {"wingL": {"r": (0, b + a * sin(t, k), 0)}, "wingR": {"r": (0, -b - a * sin(t, k), 0)}, "tipL": {"r": (0, a * 0.8 * sin(t, k, -0.17), 10 * cos(t, k))}, "tipR": {"r": (0, -a * 0.8 * sin(t, k, -0.17), -10 * cos(t, k))}}
    idle = lambda t: {"root": {"l": (0, 0, 0.1 * sin(t, 2, 0.5)), "r": (0, 5 * sin(t), 0)}, "head": {"r": (4 * sin(t, 2), 8 * sin(t, 1, 0.3), 8 * sin(t))}, "hook": {"r": (14 * sin(t, 2, 0.3), 0, 0)}, **flap(t, 24, 2)}
    walk = lambda t: {"root": {"l": (0.08 * sin(t), 0, 0.1 * sin(t, 2, 0.5)), "r": (14, 12 * sin(t), 0)}, "head": {"r": (-10, 0, 0)}, "hook": {"r": (22 + 10 * sin(t, 2), 0, 0)}, **flap(t, 30, 2)}
    run = lambda t: {"root": {"l": (0, 0, 0.08 * sin(t, 2, 0.5)), "r": (32, 0, 0)}, "head": {"r": (-24, 0, 0)}, "hook": {"r": (30, 0, 0)}, **flap(t, 36, 2)}

    def atk(t):   # shuts like an umbrella... and snaps open in your face
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-14 * k, 0, 0), "l": (0, 0.12 * k, 0.16 * u)}, "head": {"r": (16 * u - 12 * w, 0, 0), "s": 1 + 0.12 * w}, "hook": {"r": (30 * u - 30 * w, 0, 0)}, "wingL": {"r": (0, -46 * u + 16 * w, -34 * u)}, "wingR": {"r": (0, 46 * u - 16 * w, 34 * u)}, "tipL": {"r": (0, -40 * u + 12 * w, -30 * u + 20 * w)}, "tipR": {"r": (0, 40 * u - 12 * w, 30 * u - 20 * w)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 240
def matt():
    """Mattress Flopper: left out for collection on Tuesday. It is Thursday. It is tired of waiting and just plain tired."""
    f = K.Fig("matt", 2.2); H = 1.86; N = 5; z0 = 0.24
    f.bone("root", (0, 0, 0.3), (0, 0, 0.5))
    for i in range(N): f.bone(f"s{i}", (0, 0.02, z0 + H * i / N), (0, 0.02, z0 + H * (i + 1) / N), "root" if i == 0 else f"s{i - 1}")
    S = [f"s{i}" for i in range(N)]
    cream, blue, wood, steel, white = f.mat("#f6ead2", "cloth"), f.mat("#3f74d8", "cloth"), f.mat("#8a5530", "skin"), f.mat("#c4ccd6", "chrome"), f.mat("#fffaf0", "cloth")
    # the mattress: quilted, with a button in every dip
    W, D, M, Q = 0.62, 0.17, 40, 20; rows = []
    for j in range(Q + 1):
        v = j / Q; r = []; edge = min(1, min(v, 1 - v) * 9) ** 0.5
        for i in range(M):
            x, y = squircle(2 * math.pi * (i + 0.5) / M, W * (0.965 + 0.035 * edge), D * (0.7 + 0.3 * edge), 0.34)
            puff = abs(math.sin((x / W * 1.5 + v * 4.5) * math.pi) * math.sin((x / W * 1.5 - v * 4.5) * math.pi)) ** 0.5
            r.append((x, y * (0.86 + 0.3 * puff * (abs(x) < W * 0.93)), z0 + H * v))
        rows.append(r)
    stack(f, cream, S, rows)
    for v in (0.012, 0.988):
        for sy in (-1, 1): f.tube(blue, S, [(x * W * 0.98, sy * D * (0.86 - 0.12 * abs(x) ** 6), z0 + H * v) for x in (-1, -0.94, -0.5, 0, 0.5, 0.94, 1)], 0.026, 6)
    for s in (-1, 1):
        for sy in (-1, 1): f.tube(blue, S, [(s * W * 0.985, sy * D * 0.8, z0 + H * q / 12) for q in range(13)], 0.026, 6)
        for q in range(2): f.box(blue, "s1" if q == 0 else "s3", (s * (W + 0.02), 0, z0 + H * (0.27 + 0.42 * q)), (0.03, 0.05, 0.26), bevel=0.012)   # handles
    for j in range(1, 9):
        for i in range(-1, 3):
            x = (i - 0.5 * (j % 2)) / 1.5; v = j / 9
            if abs(x) < 0.9:
                for sy in (-1, 1):
                    if not (sy < 0 and v > 0.5): f.ball(blue, S[min(N - 1, int(v * N))], (x * W, sy * D * 0.9, z0 + H * v), (0.028, 0.014, 0.028), seg=6)
    words(f, blue, ["s0", "s1"], "FREE", (0.0, -0.2, 0.72), 0.3, (90, -8, 0), 0.006); f.tube(blue, "s0", [(-0.3, -0.198, 0.53), (0.0, -0.2, 0.55), (0.32, -0.198, 0.6)], 0.012, 4)
    f.sheet(f.mat("#ffffff", "paper"), "s1", [[(W + 0.01, -0.06, 0.62), (W + 0.01, 0.06, 0.62)], [(W + 0.12, -0.07, 0.58), (W + 0.12, 0.05, 0.58)], [(W + 0.2, -0.05, 0.48), (W + 0.2, 0.07, 0.48)]], 0.01)   # the label you must not remove
    # its face: one eye almost open, a yawn full of springs, a night cap
    lidm = f.mat("#e7d3ae", "cloth")
    f.eye("s3", (-0.2, -0.2, 1.62), 0.145, "#5a86e8", (-0.05, -1, -0.05), 0.42, lid=lidm, lidcut=0.0, lidrot=-22); f.eye("s3", (0.2, -0.2, 1.62), 0.145, "#5a86e8", (-0.05, -1, -0.05), 0.42, lid=lidm, lidcut=0.32, lidrot=-36)
    for s in (-1, 1): f.tube(f.mat("#b59ad0", "cloth"), "s3", [(s * 0.09, -0.24, 1.47), (s * 0.2, -0.285, 1.445), (s * 0.31, -0.24, 1.48)], [0.01, 0.026, 0.01], 6, 0.7); f.tube(blue, "s3", [(s * 0.08, -0.25, 1.8 - 0.02 * s), (s * 0.2, -0.27, 1.85), (s * 0.33, -0.24, 1.82)], [0.014, 0.024, 0.01], 6)
    f.bone("jaw", (0, -0.14, 1.32), (0, -0.2, 1.1), "s2"); f.ball(f.mat("#6b1830", "skin"), "s2", (0, -0.165, 1.24), (0.24, 0.055, 0.155), seg=16); ring(blue, f, "s2", (0, -0.2, 1.24), 0.235, 0.032, (90, 0, 0), 18); bpy_last_scale(f, (1, 1, 0.66), (0, -0.2, 1.24))
    f.ball(f.mat("#ff7f92", "skin"), "jaw", (0.0, -0.21, 1.15), (0.13, 0.05, 0.06), seg=10)
    for x in (-0.12, 0.13): coil(f, steel, "s2", (x, -0.19, 1.34), (x * 1.05, -0.25, 1.2), 0.03, 3, 0.009, 5)
    f.bone("cap", (0.0, 0, 2.08), (0.3, 0.02, 2.35), "s4"); f.lathe(blue, "s4", [(0.3, 0), (0.31, 0.07), (0.24, 0.13)], (0, 0, 2.05), seg=14, scale=(1, 0.72, 1)); f.tube(blue, "cap", [(0, 0, 2.12), (0.06, 0, 2.3), (0.24, 0, 2.42), (0.44, -0.02, 2.34), (0.54, -0.04, 2.16)], [0.22, 0.17, 0.12, 0.08, 0.05], 10); f.ball(white, "cap", (0.55, -0.04, 2.1), 0.085, seg=10)
    for i in range(6): a = i / 6 * 2 * math.pi; f.ball(white, "s4", (math.cos(a) * 0.3, math.sin(a) * 0.22, 2.09), (0.1, 0.075, 0.06), (0, 0, math.degrees(a) + 90), seg=8)
    # sprung corners, sprung arms, pillows for fists
    coil(f, steel, "s4", (-0.5, 0, 2.06), (-0.64, 0.0, 2.32), 0.055, 4, 0.014); coil(f, steel, "s0", (0.52, 0.1, 0.42), (0.68, 0.24, 0.5), 0.045, 3, 0.012)
    for s, n in LR:
        b, h = "arm" + n, "hand" + n; f.bone(b, (s * 0.6, 0, 1.42), (s * 0.86, -0.1, 1.15), "s2"); f.bone(h, (s * 0.88, -0.12, 1.12), (s * 0.95, -0.26, 0.86), b)
        coil(f, steel, b, (s * 0.58, 0, 1.44), (s * 0.9, -0.13, 1.1), 0.068, 6, 0.018)
        P = Vector((s * 0.96, -0.24, 0.93)); rr = []
        for j in range(11):
            v = j / 10 * 2 - 1; e = max(0.0, 1 - abs(v) ** 3.2); rr.append([(P.x + squircle(2 * math.pi * i / 16, 0.175 * (0.8 + 0.2 * e) + 0.02 * abs(v) ** 4, 1, 0.42)[0], P.y - 0.16 * v * 0.55 + squircle(2 * math.pi * i / 16, 1, max(0.02, 0.125 * e ** 0.6), 0.6)[1], P.z - 0.26 * v) for i in range(16)])
        stack(f, white, h, rr); f.tube(blue, h, [(P.x + x * 0.165, P.y - 0.16 * 0.55 * 0.72 - 0.105, P.z - 0.19) for x in (-1, 0, 1)], [0.01, 0.014, 0.01], 5); f.tube(blue, h, [(P.x + x * 0.17, P.y + 0.16 * 0.55 * 0.72 - 0.095, P.z + 0.19) for x in (-1, 0, 1)], [0.01, 0.014, 0.01], 5)
        for j, y in enumerate((-0.09, 0.1)): b = f"leg{n}{j}"; f.bone(b, (s * 0.4, y, 0.28), (s * 0.42, y, 0.02), "root"); f.lathe(wood, b, [(0.035, 0), (0.05, 0.03), (0.075, 0.2), (0.085, 0.28)], (s * 0.4, y, 0), seg=9); f.lathe(steel, b, [(0.045, 0), (0.05, 0.03)], (s * 0.4, y, 0.02), seg=8)

    def bend(a, ph=0.0, t=0.0, k=1, tw=0.0): return {s: {"r": (a * sin(t, k, ph - 0.12 * i) if ph is not None else a, 0, tw)} for i, s in enumerate(S)}

    def arms(a, sp=0, b=0): return {"armL": {"r": (a, -sp, 0)}, "armR": {"r": (a, sp, 0)}, "handL": {"r": (b, 0, 0)}, "handR": {"r": (b, 0, 0)}}
    lg = lambda t, a: {f"leg{n}{j}": {"r": (a * sin(t, 1, 0.5 * ((n == "R") ^ j)), 0, 0)} for n in "LR" for j in (0, 1)}
    def yawn(k): return {"jaw": {"l": (0, 0, -0.05 * k)}}
    idle = lambda t: {**bend(3, 0, t), "cap": {"r": (0, 10 * sin(t, 1, 0.3), 8 * sin(t))}, **arms(6 * sin(t), 4 * sin(t, 2)), **yawn(max(0, sin(t)))}
    walk = lambda t: {"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (0, 7 * sin(t), 9 * sin(t))}, **bend(6, 0, t, 2), "cap": {"r": (0, 18 * sin(t, 1, 0.2), 0)}, **arms(16 * sin(t, 2, 0.2), 8), **lg(t, 34)}
    run = lambda t: {"root": {"l": (0, 0, 0.2 * max(0, sin(t))), "r": (8, 0, 0)}, **bend(15, 0.1, t), "cap": {"r": (-20, 20 * sin(t), 0)}, **arms(-30 + 26 * sin(t), 12), **lg(t, 20)}

    def atk(t):   # leans all the way back... and flops
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-10 * u + 16 * w, 0, 0), "l": (0, 0.1 * k, 0.05 * u)}, **{s: {"r": (-9 * u + 17 * w, 0, 0)} for s in S}, "cap": {"r": (30 * u - 40 * w, 0, 0)}, **arms(-110 * u - 40 * w, 14, -16 * u), **yawn(1.4 * abs(k))}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


def bpy_last_scale(f, s, about):
    """squash the last part about a point"""
    o = f.parts[-1]; c = Vector(about)
    for v in o.data.vertices: d = v.co - c; v.co = c + Vector((d.x * s[0], d.y * s[1], d.z * s[2]))


# ============================================================================================================ 250
def washer():
    """Spin Cyclone: fourteen hundred turns a minute and it has eaten one of every pair."""
    f = K.Fig("washer", 1.95)
    f.bone("root", (0, 0, 0.34), (0, 0, 0.6)); f.bone("body", (0, 0, 0.42), (0, 0, 1.4), "root"); f.bone("drum", (0, -0.3, 0.9), (0, -0.3, 1.1), "body"); f.bone("door", (-0.4, -0.47, 0.9), (-0.8, -0.6, 0.9), "body"); f.bone("foam", (0.1, 0.05, 1.5), (0.1, 0.05, 1.8), "body")
    enam, trim, dark, chrome, rub = f.mat("#eef3f6", "paint", 0, 0.5), f.mat("#59c4e8", "paint"), f.mat("#27303d", "plastic"), f.mat("#d9e1e8", "chrome"), f.mat("#8b96a3", "rubber")
    water, foam, pink, sock1, sock2 = f.mat("#2aa7ff", "glow", 0.55), f.mat("#ffffff", "food"), f.mat("#ff6fa5", "plastic"), f.mat("#ff4a3d", "cloth"), f.mat("#ffd23c", "cloth")
    # the cabinet, with a real hole in the front
    f.box(enam, "body", (0, 0.06, 0.94), (1.06, 0.78, 1.06), bevel=0.07, seg=2); f.box(enam, "body", (0, 0.04, 1.49), (1.12, 0.9, 0.07), bevel=0.025); f.box(trim, "body", (0, -0.365, 1.37), (0.96, 0.05, 0.17), bevel=0.02); f.box(trim, "body", (0, 0.06, 0.45), (1.0, 0.74, 0.08), bevel=0.02)
    f.box(dark, "body", (0.06, -0.395, 1.37), (0.34, 0.03, 0.11), bevel=0.012); words(f, f.mat("#6dffb0", "glow", 1), "body", "1400", (0.06, -0.415, 1.37), 0.1, (90, 0, 0), 0.004)
    f.lathe(chrome, "body", [(0.07, 0), (0.06, 0.05), (0, 0.055)], (-0.34, -0.39, 1.37), (90, 0, 0), 12); f.box(dark, "body", (-0.34, -0.45, 1.395), (0.014, 0.012, 0.05), bevel=0); [f.lathe((pink, sock2, trim)[i], "body", [(0.028, 0), (0.024, 0.03), (0, 0.032)], (0.32 + 0.0 * i, -0.39, 1.41 - 0.04 * i), (90, 0, 0), 8) for i in (0, 2)]
    ring(chrome, f, "body", (0, -0.36, 0.89), 0.4, 0.085, (90, 0, 0), 26, 0.1); ring(rub, f, "body", (0, -0.345, 0.89), 0.325, 0.05, (90, 0, 0), 22, 0.08)
    f.lathe(dark, "body", [(0.3, 0), (0.3, 0.03), (0, 0.035)], (0, -0.335, 0.89), (90, 0, 0), 20)
    # what turns in there: a whirl of water, somebody's socks
    for q in range(3):
        a0 = q * 2.094; f.sheet(water if q != 1 else foam, "drum", [[(math.cos(a0 + i * 0.36) * r, -0.375 - 0.05 * (1 - r / 0.3), 0.89 + math.sin(a0 + i * 0.36) * r) for r in (0.03 + 0.028 * i, 0.09 + 0.034 * i)] for i in range(6)], 0.02)
    for a, c in ((0.6, sock1), (3.4, sock2)): f.tube(c, "drum", [(math.cos(a + k * 0.32) * 0.2, -0.4, 0.89 + math.sin(a + k * 0.32) * 0.2) for k in range(5)], [0.05, 0.05, 0.046, 0.06, 0.03], 7, 0.6)
    for i in range(14):   # teeth round the rim, and longer ones where they count
        a = math.radians(90 + 360 * (i + 0.5) / 14); L = 0.13 if abs(math.sin(a)) > 0.75 else 0.085; f.lathe(foam, "body", [(0.042, 0), (0.028, L * 0.5), (0, L)], (math.cos(a) * 0.335, -0.42, 0.89 + math.sin(a) * 0.335), (0, -math.degrees(a) - 90, 0), 5)
    # the door hangs open: a glass eye patch on a hinge
    tor(f, chrome, "door", [(0.3, -0.03), (0.38, -0.035), (0.4, 0), (0.38, 0.035), (0.3, 0.03)], (-0.62, -0.79, 0.89), (90, 0, 58), 22); f.lathe(f.mat("#8fd8f2", "eye"), "door", [(0, -0.07), (0.17, -0.055), (0.31, 0), (0.17, 0.02), (0, 0.022)], (-0.62, -0.79, 0.89), (90, 0, 58), 18)
    for z in (0.79, 0.99): f.box(chrome, "door", (-0.42, -0.46, z), (0.07, 0.08, 0.06), bevel=0.015)
    f.box(dark, "door", (-0.79, -1.09, 0.89), (0.05, 0.05, 0.17), (0, 0, 58), 0.015)
    # eyes up on the lid, like a frog
    for s in (-1, 1): f.fuse(enam, "body", [f.ball(enam, "body", (s * 0.25, -0.24, 1.56), (0.19, 0.17, 0.12)), f.ball(enam, "body", (s * 0.25, -0.2, 1.64), (0.165, 0.15, 0.13))], 0.03, 3, 130); f.eye("body", (s * 0.25, -0.29, 1.7), 0.17, "#19b5d8" if s < 0 else "#ff7a2e", (s * 0.1, -1, -0.12), 0.36, lid=trim, lidcut=0.2, lidrot=-32)
    f.tube(dark, "body", [(-0.42, -0.36, 1.94), (-0.25, -0.44, 1.88), (-0.1, -0.44, 1.81)], [0.014, 0.028, 0.02], 6); f.tube(dark, "body", [(0.42, -0.36, 1.94), (0.25, -0.44, 1.88), (0.1, -0.44, 1.81)], [0.014, 0.028, 0.02], 6)
    # suds boiling over
    f.fuse(foam, "foam", [f.ball(foam, "foam", (x, y, z), r) for x, y, z, r in ((0.0, 0.16, 1.58, 0.17), (0.26, 0.2, 1.57, 0.15), (-0.27, 0.18, 1.57, 0.15), (0.1, 0.26, 1.72, 0.13), (-0.12, 0.2, 1.7, 0.11), (0.46, 0.12, 1.53, 0.11), (0.52, 0.0, 1.45, 0.09), (0.0, 0.3, 1.84, 0.075))], 0.035, 5, 700)
    for x, y, z, r in ((0.32, 0.1, 1.9, 0.06), (-0.2, 0.24, 1.98, 0.045), (0.12, 0.2, 2.06, 0.035)): f.ball(f.mat("#bfefff", "eye"), "foam", (x, y, z), r, seg=8)
    f.tube(sock1, "body", [(-0.4, 0.0, 1.53), (-0.56, -0.02, 1.52), (-0.6, -0.04, 1.36), (-0.6, -0.12, 1.24), (-0.61, -0.26, 1.2)], [0.05, 0.06, 0.062, 0.07, 0.045], 8, 0.55); f.tube(foam, "body", [(-0.602, -0.04, 1.4), (-0.6, -0.06, 1.35)], 0.068, 8, 0.6)
    # hoses for arms, pink rubber gloves
    for s, n in LR:
        a, h = "arm" + n, "hand" + n; f.bone(a, (s * 0.52, 0, 1.1), (s * 0.78, -0.1, 0.86), "body"); f.bone(h, (s * 0.8, -0.12, 0.84), (s * 0.84, -0.3, 0.55), a)
        f.lathe(chrome, "body", [(0.12, 0), (0.12, 0.04), (0.09, 0.07)], (s * 0.52, 0, 1.12), (0, 90 * s, 0), 12); ribbed(f, rub, [a, h], [(s * 0.55, 0, 1.12), (s * 0.72, -0.02, 1.02), (s * 0.81, -0.12, 0.84), (s * 0.835, -0.24, 0.66)], 0.082, 9); f.tube(pink, h, [(s * 0.83, -0.2, 0.72), (s * 0.84, -0.27, 0.62)], [0.115, 0.095], 9); glove(f, pink, h, (s * 0.85, -0.32, 0.54), s, 0.135)
        b = "leg" + n; f.bone(b, (s * 0.27, 0.02, 0.44), (s * 0.29, 0, 0.05), "root"); f.lathe(chrome, b, [(0.07, 0.1), (0.07, 0.44)], (s * 0.28, 0.02, 0), seg=8); f.fuse(dark, b, [f.ball(dark, b, (s * 0.29, -0.06, 0.09), (0.17, 0.24, 0.1)), f.ball(dark, b, (s * 0.29, -0.2, 0.09), (0.15, 0.12, 0.09))], 0.03, 3, 130); f.box(trim, b, (s * 0.29, -0.05, 0.03), (0.34, 0.5, 0.05), bevel=0.02)
    ribbed(f, rub, "body", [(0.3, 0.45, 0.7), (0.36, 0.66, 0.6), (0.3, 0.86, 0.36), (0.12, 0.98, 0.1)], 0.055, 9, 7)

    def drum(t, k): return {"drum": {"r": (0, 360 * k * t, 0)}}
    def arms(a, b=0, sp=0): return {"armL": {"r": (a, 0, -sp)}, "armR": {"r": (a, 0, sp)}, "handL": {"r": (b, 0, 0)}, "handR": {"r": (b, 0, 0)}}
    jit = lambda t, a, k: (a * sin(t, k), a * 0.6 * sin(t, k, 0.3), 0)
    idle = lambda t: {"body": {"l": jit(t, 0.012, 7), "r": (0, 1.6 * sin(t, 5), 0)}, "door": {"r": (0, 0, 10 * sin(t))}, "foam": {"s": 1 + 0.06 * sin(t, 2)}, **arms(6 * sin(t), 4 * sin(t, 1, 0.2)), **drum(t, 2)}
    walk = lambda t: {"root": {"l": (0.05 * sin(t), 0, 0.05 * abs(sin(t))), "r": (3, 9 * sin(t), 10 * sin(t))}, "body": {"r": (0, 3 * sin(t, 2, 0.2), 0)}, "door": {"r": (0, 0, 16 * sin(t, 1, 0.3))}, "foam": {"r": (0, -10 * sin(t), 0)}, "legL": {"r": (28 * sin(t), 0, 0), "l": (0, 0, 0.07 * max(0, cos(t)))}, "legR": {"r": (-28 * sin(t), 0, 0), "l": (0, 0, 0.07 * max(0, -cos(t)))}, "armL": {"r": (-22 * sin(t), 0, 0)}, "armR": {"r": (22 * sin(t), 0, 0)}, **drum(t, 2)}
    run = lambda t: {"root": {"l": (0, 0, 0.1 * abs(sin(t))), "r": (12, 11 * sin(t), 12 * sin(t))}, "door": {"r": (0, 0, 26 * sin(t, 1, 0.3))}, "foam": {"r": (-16, -12 * sin(t), 0)}, "legL": {"r": (44 * sin(t), 0, 0), "l": (0, 0, 0.1 * max(0, cos(t)))}, "legR": {"r": (-44 * sin(t), 0, 0), "l": (0, 0, 0.1 * max(0, -cos(t)))}, **arms(-46, -14, 8), **drum(t, 2)}

    def atk(t):   # swells, shakes, spits
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-14 * u + 16 * w, 0, 0), "l": (0.03 * sin(t, 7) * u, 0.08 * k, 0)}, "body": {"s": (1 + 0.12 * u, 1 + 0.1 * u, 1 - 0.08 * u + 0.08 * w), "r": (0, 4 * sin(t, 6) * u, 0)}, "door": {"r": (0, 0, -30 * u + 40 * w)}, "foam": {"s": 1 + 0.3 * w}, **arms(-60 * u - 70 * w, -20 * k, 20 * u), **drum(t, 3)}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 260
def boom():
    """Boom-Gate Samurai: nobody has ever left its car park. Its blade goes up only for honour, and a valid ticket."""
    f = K.Fig("boom", 2.45)
    f.bone("root", (0, 0, 0.95), (0, 0, 1.1)); f.bone("chest", (0, 0, 1.05), (0, 0, 1.65), "root"); f.bone("head", (0, -0.02, 1.68), (0, -0.02, 2.1), "chest")
    red, white, blk, gold, steel, blue = f.mat("#d9282f", "paint"), f.mat("#f7f3e8", "paint"), f.mat("#23252e", "paint"), f.mat("#f0b429", "chrome"), f.mat("#8c96a2", "metal"), f.mat("#1f63d6", "paint")
    cloth, amber, conc = f.mat("#2b3a67", "cloth"), f.mat("#ffb01f", "glow", 1), f.mat("#a9a49a", "asphalt")
    # the cabinet is its breastplate
    f.box(red, "chest", (0, 0, 1.37), (0.68, 0.46, 0.62), bevel=0.06, seg=2, taper=(1.12, 1.05)); f.box(blk, "chest", (0, -0.24, 1.4), (0.42, 0.04, 0.36), bevel=0.015)
    f.box(f.mat("#5df2ff", "glow", 0.9), "chest", (0, -0.263, 1.5), (0.32, 0.015, 0.11), bevel=0); words(f, blk, "chest", "NO EXIT", (0, -0.274, 1.5), 0.072, (90, 0, 0), 0.003)
    f.box(steel, "chest", (0, -0.263, 1.33), (0.24, 0.02, 0.05), bevel=0.008); f.sheet(f.mat("#fff6df", "paper"), "chest", [[(x, -0.27 - 0.05 * i, 1.33 - 0.055 * i ** 1.4) for x in (-0.09, 0.09)] for i in range(4)], 0.008); f.lathe(f.mat("#38e07b", "glow", 0.9), "chest", [(0.035, 0), (0.03, 0.02), (0, 0.024)], (0.14, -0.262, 1.27), (90, 0, 0), 10)
    for z in (1.12, 1.62): f.box(gold, "chest", (0, 0, z), (0.72, 0.5, 0.04), bevel=0.015)
    # the skirt: rows of plates, striped like the gate
    f.fuse(cloth, "root", [f.ball(cloth, "root", (0, 0, 0.98), (0.31, 0.24, 0.2))], 0.04, 2, 120); f.tube(gold, "root", [(math.cos(a) * 0.35, math.sin(a) * 0.27, 1.07) for a in [i / 14 * 2 * math.pi for i in range(15)]], 0.035, 6)
    for i in range(8):
        a = math.radians(45 * i + 22.5); b = "skL" if math.cos(a) < 0 else "skR"
        if b not in f.bones: f.bone(b, (0.2 * math.copysign(1, math.cos(a)), 0, 1.05), (0.25 * math.copysign(1, math.cos(a)), 0, 0.7), "root")
        for j in range(3): f.box((red, white, red)[j], b, (math.cos(a) * (0.36 + 0.045 * j), math.sin(a) * (0.28 + 0.05 * j), 0.99 - 0.115 * j), (0.27 + 0.02 * j, 0.03, 0.125), (17, 0, 45 * i + 112.5), 0.012)
    # the helmet: a dome, a flared neck guard, a parking sign for a crest and two gold arrows for horns
    f.ball(blk, "head", (0, 0.0, 1.88), (0.235, 0.24, 0.23), seg=14); f.lathe(red, "head", [(0.29, 0), (0.285, 0.05), (0.27, 0.16), (0.2, 0.28), (0.08, 0.345), (0, 0.35)], (0, 0.01, 1.98), seg=16)
    for i in range(8): a = math.pi * 2 * i / 8; f.tube(gold, "head", [(math.cos(a) * r, 0.01 + math.sin(a) * r, z) for r, z in ((0.292, 2.02), (0.27, 2.15), (0.195, 2.268), (0.07, 2.33))], 0.013, 4)
    f.ball(gold, "head", (0, 0.01, 2.345), (0.07, 0.07, 0.045), seg=10)
    for j in range(3): f.sheet((blk, red, blk)[j], "head", [[(math.cos(a) * r, 0.02 + math.sin(a) * r, z) for a in [math.radians(-28 + 236 * i / 12) for i in range(13)]] for r, z in ((0.285 + 0.06 * j, 2.0 - 0.085 * j), (0.37 + 0.06 * j, 1.9 - 0.085 * j))], 0.02)
    f.sheet(blk, "head", [[(math.cos(a) * r, 0.0 + math.sin(a) * r * 1.05, z) for a in [math.radians(-150 + 120 * i / 8) for i in range(9)]] for r, z in ((0.27, 2.03), (0.4, 1.985))], 0.022)
    f.lathe(blue, "head", [(0.135, 0), (0.135, 0.03), (0, 0.032)], (0, -0.34, 2.2), (82, 0, 0), 16); ring(white, f, "head", (0, -0.355, 2.2), 0.14, 0.02, (82, 0, 0), 16); f.tube(white, "head", [(-0.045, -0.383, 2.115), (-0.045, -0.375, 2.2), (-0.045, -0.365, 2.275), (0.01, -0.365, 2.275), (0.05, -0.368, 2.255), (0.058, -0.371, 2.23), (0.05, -0.374, 2.205), (0.01, -0.376, 2.187), (-0.04, -0.376, 2.187)], 0.016, 5)
    for s in (-1, 1):
        f.sheet(gold, "head", [[(s * (0.1 + 0.06 * i + 0.012 * i * i), -0.31 + 0.02 * i, 2.16 + 0.115 * i + w * (0.05 - 0.009 * i)) for w in (-1, 1)] for i in range(5)], 0.02)
        f.eye("head", (s * 0.095, -0.2, 1.93), 0.075, "#ffab1a", (s * 0.05, -1, 0), 0.3, "#fff0b8", glow=0.95, lid=blk, lidcut=0.12, lidrot=-26)
        f.tube(white, "head", [(s * 0.03, -0.27, 1.835), (s * 0.12, -0.28, 1.83), (s * 0.2, -0.24, 1.76), (s * 0.24, -0.2, 1.66)], [0.025, 0.03, 0.02, 0.005], 6)   # a moustache of two brushes
    f.fuse(red, "head", [f.ball(red, "head", (0, -0.2, 1.78), (0.17, 0.09, 0.1)), f.ball(red, "head", (0, -0.27, 1.87), (0.04, 0.05, 0.05))], 0.025, 2, 160); f.box(blk, "head", (0, -0.285, 1.775), (0.17, 0.03, 0.05), bevel=0.012); teeth(f, white, "head", [(x, -0.302, 1.8) for x in (-0.06, -0.02, 0.02, 0.06)], 0.045)
    # arms, shoulder plates; the right hand holds the gate
    for s, n in LR:
        a, h = "arm" + n, "hand" + n; f.bone(a, (s * 0.42, 0, 1.56), (s * 0.58, -0.02, 1.2), "chest"); f.bone(h, (s * 0.6, -0.04, 1.18), (s * 0.58, -0.3, 0.98), a)
        f.tube(cloth, a, [(s * 0.38, 0, 1.56), (s * 0.54, 0.02, 1.38), (s * 0.6, -0.03, 1.17)], [0.13, 0.115, 0.085], 9); f.tube(steel, h, [(s * 0.6, -0.03, 1.18), (s * 0.59, -0.19, 1.07), (s * 0.58, -0.32, 0.97)], [0.085, 0.09, 0.065], 9); glove(f, blk, h, (s * 0.578, -0.385, 0.92), s, 0.105)
        for j in range(3): f.box((red, white, red)[j], a, (s * (0.5 + 0.05 * j), 0.0, 1.6 - 0.12 * j), (0.05, 0.4 + 0.02 * j, 0.15), (0, s * -28, 0), 0.015)
        f.ball(gold, a, (s * 0.45, 0, 1.69), (0.06, 0.06, 0.04), seg=8)
        b = "leg" + n; f.bone(b, (s * 0.18, 0, 0.9), (s * 0.22, 0, 0.1), "root"); f.tube(cloth, b, [(s * 0.17, 0, 0.92), (s * 0.22, -0.03, 0.62), (s * 0.23, 0, 0.42)], [0.15, 0.15, 0.1], 9); f.tube(steel, b, [(s * 0.23, 0, 0.46), (s * 0.23, 0, 0.2)], [0.085, 0.075], 9); f.box(red, b, (s * 0.23, -0.085, 0.36), (0.15, 0.04, 0.26), (-4, 0, 0), 0.02)
        f.fuse(conc, b, [f.box(conc, b, (s * 0.24, -0.06, 0.1), (0.29, 0.46, 0.2), bevel=0.05, taper=(0.8, 0.75))], 0.035, 2, 150, 0.03, 8); f.box(f.mat("#ffc21a", "paint"), b, (s * 0.24, -0.272, 0.1), (0.24, 0.03, 0.06), bevel=0.01)
    # the blade
    f.bone("gate", (0.578, -0.385, 0.92), (0.55, -0.6, 2.2), "handR"); G0, G1 = Vector((0.53, -0.35, 0.6)), Vector((0.93, -0.72, 2.95)); L = lambda q: tuple(G0 + (G1 - G0) * q)
    f.tube(blk, "gate", [L(0), L(0.235)], 0.042, 7)
    for i in range(5): f.tube(gold, "gate", [L(0.02 + 0.045 * i), L(0.032 + 0.045 * i)], 0.049, 7)
    q = f.lathe(gold, "gate", [(0.05, -0.02), (0.15, -0.015), (0.15, 0.015), (0.05, 0.02)], L(0.245), (9, 9.7, 0), 8)
    for i in range(7):
        a, b = 0.26 + 0.1 * i, 0.26 + 0.1 * (i + 1); m = white if i % 2 else red; e = 0.055 - 0.003 * i; f.tube(m, "gate", [L(a), L(b)], [e, e - 0.003], 4, 1.5)
    f.lathe(amber, "gate", [(0.045, 0), (0.05, 0.05), (0.03, 0.1), (0, 0.11)], L(0.965), (9, 9.7, 0), 8)

    def limbs(t, a): return {"legL": {"r": (a * sin(t), 0, 0), "l": (0, 0, 0.08 * max(0, cos(t)))}, "legR": {"r": (-a * sin(t), 0, 0), "l": (0, 0, 0.08 * max(0, -cos(t)))}, "skL": {"r": (a * 0.45 * sin(t), 0, 0)}, "skR": {"r": (-a * 0.45 * sin(t), 0, 0)}}
    idle = lambda t: {"chest": {"r": (2 * sin(t), 0, 0), "s": (1, 1 + 0.015 * sin(t), 1)}, "head": {"r": (2 * sin(t, 1, 0.2), 0, 9 * sin(t))}, "armL": {"r": (4 * sin(t), 0, 0)}, "armR": {"r": (-8 + 3 * sin(t, 1, 0.1), 0, 0)}, "gate": {"r": (3 * sin(t, 1, 0.2), 0, 0)}}
    walk = lambda t: {"root": {"l": (0, 0, 0.04 * abs(sin(t)))}, "chest": {"r": (3, 0, 6 * sin(t))}, "head": {"r": (0, 0, -6 * sin(t))}, "armL": {"r": (-20 * sin(t), 0, 0)}, "armR": {"r": (-14, 0, 0)}, "gate": {"r": (4 * sin(t, 2), 0, 0)}, **limbs(t, 26)}
    run = lambda t: {"root": {"l": (0, 0, 0.09 * abs(sin(t))), "r": (16, 0, 0)}, "chest": {"r": (6, 0, 9 * sin(t))}, "head": {"r": (-16, 0, -6 * sin(t))}, "armL": {"r": (34 + 10 * sin(t), 0, 0)}, "armR": {"r": (30, 0, 0)}, "handR": {"r": (10, 0, 0)}, "gate": {"r": (42, 0, 0)}, **limbs(t, 44)}

    def atk(t):   # both hands over its head, and the barrier comes down
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-6 * u + 8 * w, 0, 0), "l": (0, 0.06 * k, -0.05 * w)}, "chest": {"r": (-14 * u + 24 * w, 0, 0)}, "head": {"r": (8 * u - 14 * w, 0, 0)}, "armR": {"r": (-128 * u - 40 * w, 0, 6 * u)}, "armL": {"r": (-120 * u - 40 * w, 0, -14 * u)}, "handR": {"r": (-12 * u, 0, 0)}, "gate": {"r": (18 * u + 74 * w, 0, 0)}, "legL": {"r": (-22 * abs(k), 0, 0)}, "legR": {"r": (18 * abs(k), 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 270
def blower():
    """Leaf-Blower Banshee: 6 a.m., Sunday. She moves the leaves to your side, and wails until you wake up."""
    f = K.Fig("blower", 2.15); rn = random.Random(8)
    f.bone("root", (0, 0, 1.0), (0, 0, 1.3)); f.bone("skirt", (0, 0.03, 0.95), (0, 0.12, 0.55), "root"); f.bone("hem", (0, 0.14, 0.52), (0, 0.4, 0.12), "skirt"); f.bone("head", (0, -0.04, 1.52), (0, -0.06, 2.0), "root"); f.bone("hair", (0, 0.08, 1.86), (0, 0.6, 1.5), "head"); f.bone("horn", (0, -0.22, 1.66), (0, -0.7, 1.62), "head")
    ora, blk, steel, pale = f.mat("#ff7a14", "paint"), f.mat("#23252c", "rubber"), f.mat("#aab3bd", "metal"), f.mat("#d9efd0", "skin")
    twig, moss, glow = f.mat("#6b4a2c", "skin"), f.mat("#5b5a2a", "cloth"), f.mat("#9dff5a", "glow", 1)
    leafs = [f.mat(c, "paper") for c in ("#e8641c", "#f2a51f", "#c7331d", "#ffd042", "#a94b1c", "#8a9a2c")]

    def leaf(bone, p, out, size, droop=0.6):
        p = Vector(p); o = Vector(out).normalized(); d = (o * (1 - droop) + Vector((rn.uniform(-0.3, 0.3), rn.uniform(-0.3, 0.3), -droop))).normalized(); x = d.cross(o)
        x = (x.normalized() if x.length > 1e-3 else Vector((1, 0, 0))); u = x.cross(d).normalized()
        if u.dot(o) < 0: u = -u
        rows = [[p + d * size * q + x * size * w * k + u * size * (0.16 * math.sin(q * 3) - 0.1 * abs(k) * -1 * w * 2) for k in (-1, 0, 1)] for q, w in ((0, 0.05), (0.38, 0.4), (0.72, 0.27), (1.05, 0.02))]
        f.sheet(rn.choice(leafs), bone, rows, size * 0.05)
    # the gown: a heap of leaves that got up. Narrow at the shoulders, wide and ragged low down, never touching the ground
    prof = [(1.56, 0.12, 0.0), (1.42, 0.21, 0.0), (1.2, 0.23, 0.01), (0.98, 0.25, 0.04), (0.75, 0.31, 0.08), (0.52, 0.38, 0.14), (0.34, 0.33, 0.24), (0.22, 0.2, 0.36), (0.16, 0.06, 0.46)]
    n = 14; stack(f, moss, ["root", "skirt", "hem"], [[(math.cos(2 * math.pi * i / n) * r * (1 + 0.07 * math.sin(i * 2.4 + z * 9)), y + math.sin(2 * math.pi * i / n) * r * 0.85, z) for i in range(n)] for z, r, y in prof[::-1]])
    for j in range(9):
        z = 0.2 + 0.152 * j; k = next(i for i in range(len(prof) - 1) if prof[i + 1][0] <= z); (za, ra, ya), (zb, rb, yb) = prof[k], prof[k + 1]; w = (za - z) / (za - zb); r, y = ra + (rb - ra) * w, ya + (yb - ya) * w; m = round(8 + 14 * r)
        for i in range(m): a = 2 * math.pi * (i + 0.5 * (j % 2) + rn.uniform(-0.2, 0.2)) / m; leaf("hem" if z < 0.5 else "skirt" if z < 0.98 else "root", (math.cos(a) * r, y + math.sin(a) * r * 0.85, z + 0.05), (math.cos(a), math.sin(a), 0.1), rn.uniform(0.18, 0.25) * (1.35 if z < 0.5 else 1), 0.72)
    # the machine on her back
    f.box(ora, "root", (0, 0.31, 1.3), (0.44, 0.28, 0.46), bevel=0.07, seg=2); f.lathe(blk, "root", [(0.17, 0), (0.17, 0.05), (0.07, 0.06), (0, 0.06)], (0, 0.45, 1.33), (-90, 0, 0), 14); [f.box(ora, "root", (0, 0.512, 1.25 + 0.05 * i), (0.22 - 0.03 * abs(i - 1.6), 0.02, 0.018), bevel=0) for i in range(4)]
    f.lathe(steel, "root", [(0.07, 0), (0.075, 0.1), (0.04, 0.16), (0.04, 0.24)], (0.15, 0.3, 1.52), seg=9); f.box(f.mat("#ffffff", "plastic"), "root", (-0.13, 0.33, 1.56), (0.13, 0.16, 0.1), bevel=0.03); f.box(f.mat("#ff2a2a", "plastic"), "root", (-0.13, 0.33, 1.63), (0.07, 0.07, 0.05), bevel=0.015)
    for s in (-1, 1): f.tube(blk, "root", [(s * 0.17, 0.2, 1.5), (s * 0.18, 0.0, 1.55), (s * 0.18, -0.19, 1.4), (s * 0.19, -0.19, 1.2), (s * 0.2, 0.0, 1.1), (s * 0.18, 0.2, 1.12)], 0.028, 5, 1.6)
    # her face: hollow eyes, and where the scream comes out, a nozzle
    f.fuse(pale, "head", [f.ball(pale, "head", (0, -0.06, 1.78), (0.22, 0.2, 0.25)), f.ball(pale, "head", (0, -0.12, 1.62), (0.14, 0.13, 0.14)), f.ball(pale, "head", (-0.12, -0.15, 1.7), 0.075), f.ball(pale, "head", (0.12, -0.15, 1.7), 0.075)], 0.028, 4, 480)
    f.tube(pale, "head", [(0, 0, 1.45), (0, -0.03, 1.62)], [0.08, 0.075], 8)
    for s in (-1, 1): f.ball(f.mat("#1b2a1c", "skin"), "head", (s * 0.1, -0.225, 1.82), (0.075, 0.045, 0.095), (0, -14 * s, 0), seg=10); f.ball(glow, "head", (s * 0.098, -0.262, 1.815), (0.034, 0.018, 0.046), (0, -14 * s, 0), seg=8); f.tube(f.mat("#3b3524", "skin"), "head", [(s * 0.2, -0.2, 1.9), (s * 0.12, -0.27, 1.95), (s * 0.03, -0.26, 2.01)], [0.008, 0.02, 0.008], 5)
    f.tube(blk, "horn", [(0, -0.2, 1.63), (0, -0.33, 1.63)], [0.1, 0.09], 12); f.lathe(ora, "horn", [(0.1, 0), (0.115, 0.03), (0.1, 0.06)], (0, -0.3, 1.63), (90, 0, 0), 12); f.lathe(blk, "horn", [(0.085, 0), (0.085, 0.16), (0.16, 0.33), (0.175, 0.33), (0.15, 0.31), (0.07, 0.17), (0, 0.16)], (0, -0.34, 1.63), (90, 0, 0), 14); tor(f, ora, "horn", [(0.15, 0), (0.17, -0.005), (0.185, 0.015), (0.165, 0.035)], (0, -0.655, 1.63), (90, 0, 0), 14)
    for i in range(5): a = i * 1.257; f.sheet(leafs[i % 4], "horn", [[(math.cos(a) * r + math.cos(a + 1.57) * w, -0.72 - 0.09 * q, 1.63 + math.sin(a) * r + math.sin(a + 1.57) * w) for w in (-0.035 * v, 0.035 * v)] for q, r, v in ((0, 0.05, 0.3), (0.8, 0.12, 1.2), (1.7, 0.17, 0.2))], 0.008)
    # hair of long leaves, streaming
    for i in range(22):
        a = math.radians(-5 + 190 * i / 21); r0 = 0.2; p = (math.cos(a) * r0, 0.02 + 0.06 * math.sin(a), 1.84 + 0.17 * math.sin(a)); L = rn.uniform(0.42, 0.72); c = rn.choice(leafs)
        q = [(p[0] * (1 + 0.55 * u) + rn.uniform(-0.02, 0.02), p[1] + L * u, p[2] + 0.1 * math.sin(u * 3) - 0.42 * L * u * u) for u in (0, 0.33, 0.66, 1)]; f.tube(c, "hair" if i % 21 else "head", q, [0.05, 0.06, 0.045, 0.004], 5, 0.35)
    for i in range(11): a = math.radians(18 * i); leaf("head", (math.cos(a) * 0.17, -0.09 + 0.03 * math.sin(a), 1.86 + 0.18 * math.sin(a)), (math.cos(a), -0.2, math.sin(a) + 0.3), 0.17, 0.05)
    # arms of twigs, long fingers
    for s, n in LR:
        a, h = "arm" + n, "hand" + n; f.bone(a, (s * 0.22, 0, 1.42), (s * 0.52, -0.12, 1.22), "root"); f.bone(h, (s * 0.54, -0.14, 1.22), (s * 0.66, -0.5, 1.4), a)
        f.tube(twig, a, [(s * 0.17, 0, 1.44), (s * 0.36, -0.02, 1.36), (s * 0.54, -0.13, 1.22)], [0.06, 0.045, 0.042], 7); f.tube(twig, h, [(s * 0.54, -0.13, 1.22), (s * 0.6, -0.28, 1.27), (s * 0.63, -0.42, 1.34)], [0.042, 0.036, 0.045], 7)
        for i in range(4): u = (i - 1.5); f.tube(twig, h, [(s * 0.63, -0.42, 1.34), (s * 0.63 + u * 0.05, -0.53, 1.4 + 0.012 * i), (s * 0.63 + u * 0.075, -0.6, 1.5 - 0.02 * abs(u)), (s * 0.63 + u * 0.08, -0.7, 1.52)], [0.026, 0.02, 0.016, 0.003], 5)
        for i in range(4): leaf(a, (s * (0.22 + 0.09 * i), -0.02 - 0.03 * i, 1.42 - 0.05 * i), (s * 0.4, -0.2, 0.6), 0.2, 0.55)
        leaf(h, (s * 0.58, -0.22, 1.26), (s, 0, 0.3), 0.18, 0.5)

    def arms(a, b=0, sp=0): return {"armL": {"r": (a, 0, -sp)}, "armR": {"r": (a, 0, sp)}, "handL": {"r": (b, 0, 0)}, "handR": {"r": (b, 0, 0)}}
    fl = lambda t, a, b, k=1: {"skirt": {"r": (a + b * sin(t, k), 0.5 * b * cos(t, k), 0)}, "hem": {"r": (a * 1.3 + 1.6 * b * sin(t, k, -0.18), b * cos(t, k, -0.2), 0)}}
    idle = lambda t: {"root": {"l": (0.03 * sin(t), 0, 0.06 * sin(t, 1, 0.25)), "r": (0, 3 * sin(t), 5 * sin(t))}, "head": {"r": (4 * sin(t, 2), 8 * sin(t), 0)}, "hair": {"r": (8 * sin(t, 2, 0.2), 0, 8 * sin(t))}, "horn": {"s": 1 + 0.05 * sin(t, 4)}, **arms(8 * sin(t), 8 * sin(t, 1, 0.2), 6), **fl(t, 4, 7)}
    walk = lambda t: {"root": {"l": (0.05 * sin(t), 0, 0.05 * sin(t, 2)), "r": (12, 5 * sin(t), 0)}, "head": {"r": (-8, -5 * sin(t), 0)}, "hair": {"r": (10 + 9 * sin(t, 2), 0, 0)}, **arms(-18 + 8 * sin(t), 6), **fl(t, 18, 9)}
    run = lambda t: {"root": {"l": (0, 0, 0.05 * sin(t)), "r": (30, 6 * sin(t), 0)}, "head": {"r": (-26, 0, 0)}, "hair": {"r": (18 + 8 * sin(t, 2), 0, 0)}, **arms(-46, -6, 10), **fl(t, 26, 8)}

    def atk(t):   # breathes in until she bends over backwards, then WAILS
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-22 * u + 14 * w, 0, 0), "l": (0, 0.1 * k, 0.12 * u), "s": (1 + 0.1 * u, 1 + 0.12 * u, 1)}, "head": {"r": (-20 * u + 10 * w, 0, 0)}, "horn": {"s": (1 - 0.2 * u + 0.55 * w, 1 - 0.1 * u + 0.4 * w, 1 - 0.2 * u + 0.55 * w)}, "hair": {"r": (-10 * u + 40 * w, 0, 0)}, **arms(-30 * u + 30 * w, -30 * u + 10 * w, 30 * abs(k)), **fl(t, 20 * u - 24 * w, 4, 2)}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 280
def revolve():
    """The Revolving Doorman: good evening, good evening, good evening, good evening. Nobody has ever made it inside."""
    f = K.Fig("revolve", 2.5)
    f.bone("root", (0, 0, 0.24), (0, 0, 0.5)); f.bone("door", (0, 0, 0.3), (0, 0, 1.5), "root"); f.bone("head", (0, 0, 1.62), (0, 0, 2.2), "root"); f.bone("cap", (0, 0.02, 2.02), (0, 0.02, 2.4), "head")
    wine, brass, brassD, wood, glass, white, blk = f.mat("#8e1b3a", "cloth"), f.mat("#ffc84a", "chrome"), f.mat("#a9762a", "metal"), f.mat("#5d3420", "skin"), f.mat("#9fe3f5", "eye"), f.mat("#fffaf0", "cloth"), f.mat("#20202a", "plastic")
    skin = f.mat("#c98a55", "skin")
    # the drum: a brass sill, posts, a wooden crown
    f.lathe(brassD, "root", [(0.6, 0), (0.64, 0.04), (0.62, 0.1), (0, 0.1)], (0, 0, 0.2), seg=26); f.lathe(brass, "root", [(0.6, 0), (0.625, 0.02), (0.6, 0.04)], (0, 0, 0.3), seg=26)
    f.lathe(wood, "head", [(0, 0), (0.62, 0), (0.66, 0.04), (0.64, 0.12), (0.64, 0.4), (0.68, 0.45), (0.6, 0.5), (0, 0.52)], (0, 0, 1.55), seg=26)
    for z in (1.585, 2.0): f.lathe(brass, "head", [(0.65, -0.018), (0.672, 0), (0.65, 0.018)], (0, 0, z), seg=26)
    for s in (-1, 1):   # the curved side walls
        for a in (-34, 34): f.tube(brass, "root", [(s * math.cos(math.radians(a)) * 0.6, math.sin(math.radians(a)) * 0.6, z) for z in (0.3, 1.56)], 0.034, 7)
        A = [math.radians(-34 + 68 * i / 5) for i in range(6)]; f.sheet(glass, "root", [[(s * math.cos(a) * 0.59, math.sin(a) * 0.59, z) for a in A] for z in (0.52, 1.52)], 0.014); f.sheet(wine, "root", [[(s * math.cos(a) * 0.6, math.sin(a) * 0.6, z) for a in A] for z in (0.32, 0.54)], 0.03); f.tube(brass, "root", [(s * math.cos(a) * 0.605, math.sin(a) * 0.605, 0.55) for a in A], 0.018, 5)
        f.tube(white, "root", [(s * 0.605, -0.12, 1.3), (s * 0.612, 0.02, 1.44)], 0.008, 4)
    # four leaves that never stop
    f.tube(brass, "door", [(0, 0, 0.3), (0, 0, 1.56)], 0.045, 9)
    for i in range(4):
        a = math.radians(45 + 90 * i); c, sn = math.cos(a), math.sin(a); P = lambda r, z: (c * r, sn * r, z)
        f.sheet(glass, "door", [[P(0.06, z), P(0.52, z)] for z in (0.6, 1.48)], 0.016); f.sheet(wine, "door", [[P(0.06, z), P(0.52, z)] for z in (0.36, 0.6)], 0.03)
        f.tube(brass, "door", [P(0.53, 0.34), P(0.53, 1.52)], 0.022, 5); f.tube(brass, "door", [P(0.05, 0.6), P(0.53, 0.6)], 0.018, 5); f.tube(brass, "door", [P(0.05, 1.5), P(0.53, 1.5)], 0.02, 5); f.tube(brass, "door", [P(0.05, 0.36), P(0.53, 0.36)], 0.02, 5)
        o = Vector((-sn, c, 0)) * 0.05; f.tube(brass, "door", [tuple(Vector(P(0.14, 0.95)) + o), tuple(Vector(P(0.46, 0.95)) + o)], 0.016, 5); f.tube(white, "door", [P(0.2, 1.12), P(0.36, 1.36)], 0.009, 4)
    # the face on the crown: heavy eyes, a nose for tips, a moustache worth two of yours
    for s in (-1, 1):
        f.eye("head", (s * 0.2, -0.6, 1.88), 0.135, "#3f8f5a", (s * 0.06, -1, -0.05), 0.42, lid=skin, lidcut=0.05, lidrot=-24); f.tube(blk, "head", [(s * 0.07, -0.74, 2.0), (s * 0.2, -0.76, 2.06), (s * 0.36, -0.66, 2.02)], [0.02, 0.035, 0.014], 7)
        f.fuse(blk, "head", [f.ball(blk, "head", (s * 0.09, -0.74, 1.68), (0.11, 0.06, 0.055), (0, 10 * s, 0)), f.ball(blk, "head", (s * 0.23, -0.72, 1.68), (0.1, 0.05, 0.042), (0, -14 * s, 0)), f.ball(blk, "head", (s * 0.34, -0.68, 1.74), (0.055, 0.035, 0.04), (0, -50 * s, 0)), f.ball(blk, "head", (s * 0.37, -0.67, 1.8), (0.025, 0.025, 0.035))], 0.024, 2, 210)
    f.fuse(skin, "head", [f.ball(skin, "head", (0, -0.75, 1.78), (0.09, 0.09, 0.075)), f.ball(skin, "head", (0, -0.67, 1.86), (0.05, 0.07, 0.08))], 0.022, 3, 170); f.ball(f.mat("#6b1024", "skin"), "head", (0, -0.655, 1.6), (0.11, 0.03, 0.04), seg=10)
    # the cap
    f.lathe(wine, "cap", [(0.4, 0), (0.42, 0.05), (0.42, 0.13), (0.5, 0.26), (0.46, 0.31), (0, 0.35)], (0, 0.02, 2.04), seg=22); f.lathe(brass, "cap", [(0.425, 0), (0.435, 0.025), (0.425, 0.05)], (0, 0.02, 2.09), seg=22); f.sheet(blk, "cap", [[(math.cos(a) * r, 0.02 + math.sin(a) * r, z) for a in [math.radians(-155 + 130 * i / 9) for i in range(10)]] for r, z in ((0.4, 2.075), (0.5, 2.05), (0.6, 1.99))], 0.022)
    f.lathe(brass, "cap", [(0.075, 0), (0.07, 0.02), (0, 0.03)], (0, -0.455, 2.24), (70, 0, 0), 6); words(f, wine, "cap", "24h", (0, -0.483, 2.252), 0.06, (70, 0, 0), 0.004); f.ball(brass, "cap", (0, 0.02, 2.4), 0.04, seg=8)
    # sleeves with gold cuffs, white gloves, polished shoes
    for s, n in LR:
        a, h = "arm" + n, "hand" + n; f.bone(a, (s * 0.64, 0, 1.42), (s * 0.88, -0.06, 1.1), "root"); f.bone(h, (s * 0.9, -0.08, 1.08), (s * 0.9, -0.36, 0.86), a)
        f.tube(wine, a, [(s * 0.6, 0, 1.46), (s * 0.79, 0.02, 1.32), (s * 0.9, -0.07, 1.08)], [0.1, 0.12, 0.1], 10); f.tube(wine, h, [(s * 0.9, -0.06, 1.09), (s * 0.9, -0.2, 0.98), (s * 0.9, -0.31, 0.89)], [0.1, 0.095, 0.1], 10); f.lathe(brass, h, [(0.1, -0.02), (0.118, 0), (0.118, 0.05), (0.1, 0.06)], (s * 0.9, -0.265, 0.925), (128, 0, 0), 12); glove(f, white, h, (s * 0.9, -0.41, 0.81), s, 0.125)
        f.ball(brass, a, (s * 0.63, 0, 1.51), (0.13, 0.13, 0.05), seg=12); [f.tube(brass, a, [(s * 0.63 + 0.11 * math.cos(q), 0.11 * math.sin(q), 1.5), (s * 0.63 + 0.125 * math.cos(q), 0.125 * math.sin(q), 1.41)], [0.018, 0.012], 4) for q in [i * math.pi / 4 for i in range(8)]]
        b = "leg" + n; f.bone(b, (s * 0.24, 0, 0.26), (s * 0.25, -0.05, 0.04), "root"); f.tube(blk, b, [(s * 0.26, -0.05, 0.4), (s * 0.26, -0.05, 0.1)], 0.1, 9); f.fuse(blk, b, [f.ball(blk, b, (s * 0.27, -0.14, 0.09), (0.135, 0.22, 0.09)), f.ball(blk, b, (s * 0.28, -0.36, 0.085), (0.125, 0.15, 0.08))], 0.026, 3, 130); f.box(white, b, (s * 0.27, -0.12, 0.155), (0.2, 0.2, 0.07), bevel=0.03)

    for o in f.parts:
        if not o.vertex_groups[0].name.startswith("leg"):
            for v in o.data.vertices: v.co.z += 0.13
    f.bones = {b: (h, t, p) if b.startswith("leg") else (h + Vector((0, 0, 0.13)), t + Vector((0, 0, 0.13)), p) for b, (h, t, p) in f.bones.items()}

    def turn(t, k): return {"door": {"r": (0, 0, 90 * k * t)}}   # a quarter turn looks like none, so any number of them loops
    def arms(a, b=0, sp=0): return {"armL": {"r": (a, 0, -sp)}, "armR": {"r": (a, 0, sp)}, "handL": {"r": (b, 0, 0)}, "handR": {"r": (b, 0, 0)}}
    idle = lambda t: {"root": {"r": (0, 1.5 * sin(t), 0)}, "head": {"r": (2 * sin(t, 1, 0.2), 0, 10 * sin(t))}, "cap": {"r": (3 * sin(t, 2), 0, 0), "l": (0, 0, 0.02 * max(0, sin(t, 2)))}, **arms(5 * sin(t), 5 * sin(t, 1, 0.2)), **turn(t, 3)}
    walk = lambda t: {"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (4, 8 * sin(t), 0)}, "head": {"r": (0, -4 * sin(t), 0)}, "cap": {"r": (0, -6 * sin(t), 0)}, "legL": {"r": (30 * sin(t), 0, 0), "l": (0, 0, 0.08 * max(0, cos(t)))}, "legR": {"r": (-30 * sin(t), 0, 0), "l": (0, 0, 0.08 * max(0, -cos(t)))}, "armL": {"r": (-24 * sin(t), 0, 0)}, "armR": {"r": (24 * sin(t), 0, 0)}, **turn(t, 4)}
    run = lambda t: {"root": {"l": (0, 0, 0.09 * abs(sin(t))), "r": (14, 9 * sin(t), 0)}, "head": {"r": (-8, -4 * sin(t), 0)}, "cap": {"r": (-10, 0, 0), "l": (0, 0, 0.05 * abs(sin(t)))}, "legL": {"r": (44 * sin(t), 0, 0), "l": (0, 0, 0.1 * max(0, cos(t)))}, "legR": {"r": (-44 * sin(t), 0, 0), "l": (0, 0, 0.1 * max(0, -cos(t)))}, **arms(-50, -10, 14), **turn(t, 5)}

    def atk(t):   # after you... (a bow, and both hands shove)
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-10 * u + 20 * w, 0, 0), "l": (0, 0.1 * k, 0)}, "head": {"r": (6 * u + 6 * w, 0, 0)}, "cap": {"l": (0, -0.05 * w, 0.22 * w), "r": (20 * w, 0, 0)}, **arms(40 * u - 78 * w, -50 * u + 0 * w, 18 * u), **turn(t, 9)}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 290
def adboard():
    """Adzilla: a folding sign that was told to stand out. TODAY ONLY, it says. It has said so since spring."""
    f = K.Fig("adboard", 2.35)
    f.bone("root", (0, 0.12, 0.85), (0, 0.1, 1.2)); f.bone("chest", (0, 0.02, 1.2), (0, -0.08, 1.65), "root"); f.bone("head", (0, -0.12, 1.72), (0, -0.6, 1.95), "chest"); f.bone("jaw", (0, -0.2, 1.78), (0, -0.6, 1.68), "head"); f.bone("front", (0, -0.24, 1.62), (0, -0.55, 0.6), "chest"); f.bone("back", (0, 0.3, 1.6), (0, 0.62, 0.7), "chest")
    for i, (y, z, y2, z2) in enumerate(((0.38, 0.72, 0.8, 0.45), (0.8, 0.45, 1.2, 0.26), (1.2, 0.26, 1.62, 0.24))): f.bone(f"t{i}", (0, y, z), (0, y2, z2), "root" if i == 0 else f"t{i - 1}")
    grn, grnD, belly, wood, board, chalk = f.mat("#39b56a", "skin"), f.mat("#1f7d52", "skin"), f.mat("#e8e29a", "skin"), f.mat("#c98645", "skin"), f.mat("#2a3138", "asphalt"), f.mat("#fdfdf4", "paper")
    pinkc, yelc, bluec, ivory, brass = f.mat("#ff7fb2", "paper"), f.mat("#ffe14a", "paper"), f.mat("#7fdcff", "paper"), f.mat("#fff7e2", "food"), f.mat("#d9a63a", "chrome"); B = f.ball
    # a dinosaur of the old school: hips, tail, a chest like a barrel
    f.fuse(grn, ["root", "chest", "t0", "t1", "t2"], [B(grn, "root", (0, 0.16, 0.86), (0.36, 0.36, 0.36)), B(grn, "root", (0, 0.08, 1.12), (0.33, 0.3, 0.32)), B(grn, "chest", (0, 0.0, 1.42), (0.31, 0.27, 0.3)), B(grn, "chest", (0, -0.08, 1.68), (0.2, 0.2, 0.2)), B(grn, "t0", (0, 0.52, 0.66), (0.27, 0.33, 0.24)), B(grn, "t1", (0, 0.9, 0.43), (0.19, 0.32, 0.17)), B(grn, "t2", (0, 1.25, 0.28), (0.12, 0.28, 0.11)), B(grn, "t2", (0, 1.53, 0.24), (0.06, 0.2, 0.06))], 0.05, 5, 900, 0.03, 7)
    f.fuse(grn, "head", [B(grn, "head", (0, -0.2, 1.97), (0.25, 0.26, 0.21)), B(grn, "head", (0, -0.5, 1.94), (0.2, 0.26, 0.12)), B(grn, "head", (0, -0.68, 1.92), (0.17, 0.12, 0.1)), B(grn, "head", (-0.14, -0.27, 2.12), 0.1), B(grn, "head", (0.14, -0.27, 2.12), 0.1)], 0.034, 4, 620, 0.02, 9)
    f.fuse(grnD, "jaw", [B(grnD, "jaw", (0, -0.28, 1.74), (0.19, 0.2, 0.09)), B(grnD, "jaw", (0, -0.54, 1.71), (0.155, 0.2, 0.065))], 0.03, 4, 260); f.ball(f.mat("#ff6b86", "skin"), "jaw", (0, -0.46, 1.775), (0.1, 0.2, 0.04), seg=10)
    teeth(f, ivory, "head", [(s * (0.165 - 0.02 * max(0, i - 2) ** 1.5), -0.32 - 0.1 * i, 1.875) for s in (-1, 1) for i in range(5)] + [(-0.04, -0.77, 1.87), (0.04, -0.77, 1.87)], 0.09); teeth(f, ivory, "jaw", [(s * (0.14 - 0.02 * max(0, i - 1)), -0.38 - 0.1 * i, 1.76) for s in (-1, 1) for i in range(4)], 0.075, False)
    for s in (-1, 1): f.eye("head", (s * 0.155, -0.32, 2.12), 0.105, "#ff9d1a", (s * 0.4, -1, 0.0), 0.3, "#fff6cf", lid=grnD, lidcut=0.2, lidrot=-34, slit=0.55); f.ball(grnD, "head", (s * 0.07, -0.79, 1.965), (0.03, 0.02, 0.025), seg=6)
    # the spines are price tags
    for i, (b, y, z, h, a, c) in enumerate((("head", 0.03, 2.12, 0.2, -30, 0), ("chest", 0.14, 1.86, 0.26, -45, 1), ("chest", 0.3, 1.66, 0.3, -58, 2), ("t0", 0.72, 0.8, 0.26, -40, 1), ("t1", 1.02, 0.56, 0.2, -30, 2), ("t2", 1.3, 0.37, 0.15, -24, 0))):
        m = (f.mat("#ff4038", "paint"), f.mat("#ffcf1f", "paint"), f.mat("#ff7ac0", "paint"))[c]; ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda u, v: (0, y + v * ca - u * sa * 1, z + v * -sa * 0 + u * ca + v * 0.0)
        f.sheet(m, b, [[(0.0, y + v * w - u * sa, z + u * ca) for v in (-1, 0, 1)] for u, w in ((-0.05, h * 0.42), (h * 0.6, h * 0.42), (h, h * 0.04))], 0.035)
        ring(brass, f, b, (0, y - h * 0.72 * sa, z + h * 0.72 * ca), 0.026, 0.012, (0, 90, 0), 8, 0.06)
        if h > 0.22:
            for s in (-1, 1): words(f, ivory, b, "-50%" if c != 1 else "SALE", (s * 0.022, y - h * 0.3 * sa, z + h * 0.3 * ca), h * 0.26, (90, 0, 90 * s), 0.004)
    # the boards, on two straps
    def panel(bone, y0, z0, y1, z1, sgn):
        L = math.hypot(y1 - y0, z1 - z0); tilt = math.degrees(math.atan2((y1 - y0) * -sgn, z0 - z1)); r = (tilt if sgn < 0 else -tilt, 0, 0); c = (0, (y0 + y1) / 2, (z0 + z1) / 2); n = Vector((0, sgn * math.cos(math.radians(tilt)), abs(math.sin(math.radians(tilt))))); d = Vector((0, (y1 - y0) / L, (z1 - z0) / L))
        P = lambda x, q, o=0.0: tuple(Vector((x, y0, z0)) + d * L * q + n * o)
        f.box(board, bone, c, (0.86, 0.05, L), r, 0.015)
        for s in (-1, 1): f.box(wood, bone, P(s * 0.44, 0.52), (0.075, 0.085, L * 1.12), r, 0.02)
        for q in (0.0, 1.0): f.box(wood, bone, P(0, q), (0.95, 0.08, 0.08), r, 0.02)
        return P, r
    P, r = panel("front", -0.36, 1.58, -0.62, 0.52, -1); rt = (90 + r[0], 0, 0)
    words(f, yelc, "front", "ROAR!", P(0, 0.2, 0.03), 0.25, (rt[0], -5, 0), 0.006); words(f, chalk, "front", "ALL", P(-0.2, 0.42, 0.03), 0.13, rt, 0.005); words(f, chalk, "front", "MUST GO", P(0.0, 0.57, 0.03), 0.17, rt, 0.005); words(f, pinkc, "front", "50%", P(-0.17, 0.79, 0.03), 0.22, (rt[0], 6, 0), 0.006); words(f, bluec, "front", "of you", P(0.21, 0.8, 0.03), 0.11, (rt[0], -4, 0), 0.005)
    f.tube(pinkc, "front", [P(x, 0.675 + 0.008 * math.sin(x * 30), 0.032) for x in [-0.33 + 0.066 * i for i in range(11)]], 0.009, 4); f.tube(bluec, "front", [P(0.24 + 0.1 * math.cos(a), 0.4 + 0.075 * math.sin(a), 0.032) for a in [i * 0.698 for i in range(10)]], 0.01, 4)
    P2, r2 = panel("back", 0.34, 1.56, 0.74, 0.78, 1); words(f, yelc, "back", "TODAY", P2(0, 0.28, 0.03), 0.2, (90 - r2[0], 0, 180), 0.006); words(f, chalk, "back", "ONLY", P2(0, 0.62, 0.03), 0.24, (90 - r2[0], 0, 180), 0.006)
    for s in (-1, 1): f.tube(brass, "chest", [(s * 0.27, -0.35, 1.6), (s * 0.27, -0.16, 1.73), (s * 0.27, 0.12, 1.74), (s * 0.27, 0.34, 1.58)], 0.026, 6)
    # small arms with a piece of chalk, big feet
    for s, n in LR:
        a = "arm" + n; f.bone(a, (s * 0.28, -0.12, 1.5), (s * 0.5, -0.5, 1.4), "chest"); f.tube(grn, a, [(s * 0.24, -0.06, 1.52), (s * 0.47, -0.2, 1.42), (s * 0.52, -0.42, 1.42), (s * 0.52, -0.56, 1.44)], [0.1, 0.075, 0.055, 0.06], 8)
        for q in (-1, 0, 1): f.lathe(ivory, a, [(0.022, 0), (0, 0.09)], (s * 0.52 + q * 0.035, -0.6, 1.44), (100, 0, 0), 5)
        if s > 0: f.tube(chalk, a, [(0.52, -0.6, 1.36), (0.52, -0.66, 1.58)], 0.03, 7)
        b = "leg" + n; f.bone(b, (s * 0.27, 0.14, 0.86), (s * 0.32, 0.05, 0.1), "root"); f.fuse(grn, b, [B(grn, b, (s * 0.29, 0.12, 0.7), (0.21, 0.27, 0.3)), B(grn, b, (s * 0.32, 0.16, 0.38), (0.13, 0.15, 0.2)), B(grn, b, (s * 0.33, 0.0, 0.12), (0.17, 0.26, 0.12))], 0.04, 4, 300, 0.02, 7)
        for q in (-1, 0, 1): f.lathe(ivory, b, [(0.05, 0), (0.035, 0.07), (0, 0.13)], (s * 0.33 + q * 0.105, -0.2 - 0.03 * (q == 0), 0.09), (96, 0, 0), 6)

    def tail(t, a, k=1, up=0): return {f"t{i}": {"r": (up, 0, a * (0.7 + 0.3 * i) * sin(t, k, -0.12 * i))} for i in range(3)}
    def limbs(t, a): return {"legL": {"r": (a * sin(t), 0, 0), "l": (0, 0, 0.1 * max(0, cos(t)))}, "legR": {"r": (-a * sin(t), 0, 0), "l": (0, 0, 0.1 * max(0, -cos(t)))}}
    idle = lambda t: {"chest": {"r": (2 * sin(t), 0, 0), "s": (1 + 0.012 * sin(t), 1 + 0.015 * sin(t), 1)}, "head": {"r": (4 * sin(t, 1, 0.2), 0, 12 * sin(t))}, "jaw": {"r": (8 + 6 * sin(t, 1, 0.4), 0, 0)}, "front": {"r": (-2 * abs(sin(t)), 0, 0)}, "armL": {"r": (8 * sin(t, 3), 0, 0)}, "armR": {"r": (8 * sin(t, 3, 0.4), 0, 0)}, **tail(t, 9)}
    walk = lambda t: {"root": {"l": (0.05 * sin(t), 0, 0.06 * abs(sin(t))), "r": (4, 6 * sin(t), 6 * sin(t))}, "head": {"r": (4 * sin(t, 2), 0, -8 * sin(t))}, "jaw": {"r": (10, 0, 0)}, "front": {"r": (-7 * abs(sin(t)), 0, 0)}, "back": {"r": (6 * abs(sin(t)), 0, 0)}, "armL": {"r": (10 * sin(t, 2), 0, 0)}, "armR": {"r": (-10 * sin(t, 2), 0, 0)}, **tail(t, 12), **limbs(t, 26)}
    run = lambda t: {"root": {"l": (0, 0, 0.11 * abs(sin(t))), "r": (16, 6 * sin(t), 7 * sin(t))}, "head": {"r": (-12, 0, -6 * sin(t))}, "jaw": {"r": (30, 0, 0)}, "front": {"r": (-14 * abs(sin(t)), 0, 0)}, "back": {"r": (12 * abs(sin(t)), 0, 0)}, **tail(t, 12, 1, -6), **limbs(t, 42)}

    def atk(t):   # the sign folds up... and claps
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-14 * u + 14 * w, 0, 0), "l": (0, 0.12 * k, 0.06 * u)}, "chest": {"r": (-10 * u + 14 * w, 0, 0)}, "head": {"r": (-22 * u + 8 * w, 0, 0)}, "jaw": {"r": (44 * u + 10 * w, 0, 0)}, "front": {"r": (-52 * u + 6 * w, 0, 0)}, "back": {"r": (30 * u, 0, 0)}, "armL": {"r": (-40 * u, 0, -20 * u)}, "armR": {"r": (-40 * u, 0, 20 * u)}, **tail(t, 10, 2, 14 * u - 10 * w)}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


# ============================================================================================================ 300
def crane():
    """The Crane Crane: a crane that is a crane. It nests on building sites and lays hard hats."""
    f = K.Fig("crane", 3.0)
    f.bone("root", (0, 0.1, 1.42), (0, 0.1, 1.7)); f.bone("n0", (0, -0.28, 1.62), (0, -0.5, 2.1), "root"); f.bone("n1", (0, -0.5, 2.1), (0, -0.42, 2.62), "n0"); f.bone("head", (0, -0.42, 2.64), (0, -0.9, 2.66), "n1"); f.bone("jaw", (0, -0.56, 2.6), (0, -1.2, 2.45), "head"); f.bone("tail", (0, 0.55, 1.6), (0, 1.1, 1.6), "root"); f.bone("cable", (0, 0.98, 1.66), (0, 0.98, 1.2), "tail")
    yel, blk, steel, white, red, conc = f.mat("#ffb914", "paint", 0, 0.8), f.mat("#23252e", "paint"), f.mat("#8f99a5", "metal"), f.mat("#f6f2e6", "paint"), f.mat("#ff4a22", "paint"), f.mat("#a9a49a", "asphalt")
    glass, amber = f.mat("#7fd6ee", "eye"), f.mat("#ff9d1a", "glow", 1)
    # the machine house is its body; counterweights where a bird keeps its tail
    f.box(yel, "root", (0, 0.12, 1.56), (0.6, 0.92, 0.46), bevel=0.11, seg=3); f.fuse(yel, "root", [f.ball(yel, "root", (0, -0.2, 1.52), (0.27, 0.3, 0.27)), f.ball(yel, "root", (0, 0.0, 1.42), (0.28, 0.38, 0.2))], 0.045, 4, 340); f.box(blk, "root", (0, 0.16, 1.795), (0.44, 0.62, 0.03), bevel=0.01)
    for i in range(5): f.box(blk, "root", (0.302, 0.0 + 0.09 * i, 1.62), (0.012, 0.045, 0.18), (18, 0, 0), 0)
    words(f, blk, "root", "MAX 5 T", (-0.305, 0.14, 1.63), 0.13, (90, 0, -90), 0.004); f.lathe(steel, "root", [(0.055, 0), (0.055, 0.2), (0.04, 0.22)], (0.16, 0.34, 1.79), (-8, 0, 0), 8); f.lathe(amber, "root", [(0.07, 0), (0.075, 0.07), (0.04, 0.12), (0, 0.125)], (-0.14, 0.05, 1.81), seg=10)
    truss(f, yel, "tail", (0, 0.5, 1.6), (0, 1.1, 1.66), 0.26, 0.2, 3, 0.024); [f.box(conc, "tail", (0, 0.76 + 0.135 * i, 1.52), (0.42, 0.115, 0.34), bevel=0.02) for i in range(3)]; f.box(red, "tail", (0, 0.895, 1.71), (0.44, 0.4, 0.04), bevel=0.012)
    f.tube(steel, "cable", [(0, 0.98, 1.4), (0, 0.98, 1.02)], 0.014, 4); f.tube(steel, "cable", [(0, 0.98, 1.04), (0, 0.98, 0.94), (0, 0.9, 0.88), (0, 0.9, 0.8), (0, 0.98, 0.76), (0, 1.05, 0.82)], [0.03, 0.04, 0.04, 0.04, 0.034, 0.01], 7); f.box(red, "cable", (0, 0.98, 1.05), (0.12, 0.08, 0.1), bevel=0.02)
    # wings: folded girders with panels for feathers
    for s, n in LR:
        w = "wing" + n; f.bone(w, (s * 0.32, -0.12, 1.72), (s * 0.55, 0.6, 1.6), "root"); f.tube(steel, w, [(s * 0.3, -0.14, 1.72), (s * 0.4, -0.12, 1.72)], 0.07, 9); truss(f, yel, w, (s * 0.41, -0.14, 1.72), (s * 0.46, 0.62, 1.74), 0.13, 0.08, 4, 0.02, 0.011)
        for i in range(6): L = 0.4 - 0.018 * i; f.box((yel, white, blk)[i % 3] if i % 3 != 2 else blk, w, (s * (0.43 + 0.006 * i), -0.03 + 0.135 * i, 1.69 - L * 0.5), (0.028, 0.125, L), (-24 - 4 * i, 0, 0), 0.01)
    # the neck in two girders
    ring(blk, f, "n0", (0, -0.26, 1.66), 0.17, 0.05, (24, 0, 0), 14, 0.08); truss(f, yel, "n0", (0, -0.26, 1.62), (0, -0.52, 2.12), 0.22, 0.17, 4, 0.024); f.lathe(blk, "n1", [(0.1, -0.12), (0.115, -0.1), (0.115, 0.1), (0.1, 0.12)], (0, -0.52, 2.13), (0, 90, 0), 12); truss(f, yel, "n1", (0, -0.52, 2.13), (0, -0.42, 2.62), 0.17, 0.14, 4, 0.022)
    f.tube(blk, ["n0", "n1"], [(0.05, -0.1, 1.72), (0.06, -0.2, 2.05), (0.05, -0.28, 2.4), (0.03, -0.32, 2.62)], 0.018, 5)
    # the head: the driver's cab, a hard hat, a beak like a grab
    f.box(yel, "head", (0, -0.46, 2.72), (0.34, 0.42, 0.3), bevel=0.08, seg=2); f.box(blk, "head", (0, -0.5, 2.61), (0.29, 0.36, 0.08), bevel=0.03)
    for s in (-1, 1): f.eye("head", (s * 0.16, -0.58, 2.77), 0.125, "#2b8cff", (s * 0.42, -1, 0.0), 0.36, "#ffffff", lid=yel, lidcut=0.24, lidrot=-36); f.lathe(steel, "head", [(0.04, 0), (0.04, 0.03)], (s * 0.17, -0.36, 2.7), (0, 90 * s, 0), 8)
    f.lathe(red, "head", [(0.235, 0), (0.24, 0.03), (0.2, 0.05), (0.185, 0.13), (0.11, 0.2), (0, 0.22)], (0, -0.44, 2.86), (4, 0, 0), 18, (1, 1.12, 1)); f.box(red, "head", (0, -0.7, 2.875), (0.26, 0.14, 0.022), (10, 0, 0), 0.01); f.box(white, "head", (0, -0.45, 3.0), (0.05, 0.36, 0.16), (4, 0, 0), 0.02); f.lathe(amber, "head", [(0.045, 0), (0.05, 0.03), (0, 0.045)], (0, -0.68, 2.95), (68, 0, 0), 10)
    f.tube(steel, "head", [(0, -0.62, 2.69), (0, -0.86, 2.67), (0, -1.1, 2.6), (0, -1.26, 2.47), (0, -1.29, 2.36)], [0.105, 0.085, 0.06, 0.04, 0.006], 8, 0.8); f.tube(blk, "head", [(0, -0.8, 2.735), (0, -1.02, 2.69)], [0.03, 0.022], 6)
    f.tube(steel, "jaw", [(0, -0.6, 2.6), (0, -0.84, 2.56), (0, -1.05, 2.5), (0, -1.17, 2.42)], [0.08, 0.06, 0.04, 0.006], 8, 0.7); [f.box(yel if i % 2 else blk, "head", (0, -0.665 - 0.05 * i, 2.69 - 0.004 * i), (0.215 - 0.012 * i, 0.05, 0.19 - 0.012 * i), (3, 0, 0), 0.02) for i in range(3)]
    for s in (-1, 1): f.tube(steel, "jaw", [(s * 0.09, -0.55, 2.62), (s * 0.075, -0.75, 2.56)], 0.02, 5)
    # legs: lattice, joint, lattice, and outriggers for toes
    for s, n in LR:
        a, b, c = "leg" + n, "shin" + n, "toe" + n; f.bone(a, (s * 0.2, 0.08, 1.38), (s * 0.24, 0.24, 0.8), "root"); f.bone(b, (s * 0.24, 0.24, 0.78), (s * 0.25, 0.02, 0.12), a); f.bone(c, (s * 0.25, 0.02, 0.12), (s * 0.25, -0.3, 0.04), b)
        f.lathe(blk, a, [(0.13, -0.06), (0.14, 0), (0.13, 0.06)], (s * 0.27, 0.08, 1.38), (0, 90, 0), 12); truss(f, yel, a, (s * 0.21, 0.09, 1.36), (s * 0.24, 0.23, 0.8), 0.17, 0.11, 4, 0.021, 0.012); f.lathe(red, a, [(0.085, -0.075), (0.095, 0), (0.085, 0.075)], (s * 0.24, 0.24, 0.79), (0, 90, 0), 11); truss(f, yel, b, (s * 0.24, 0.24, 0.79), (s * 0.25, 0.02, 0.14), 0.11, 0.08, 5, 0.019, 0.011); f.tube(steel, b, [(s * 0.24, 0.12, 0.72), (s * 0.25, 0.0, 0.3)], [0.03, 0.02], 6)
        for ang in (-32, 0, 32, 180): L = 0.36 if ang != 180 else 0.22; x, y = math.sin(math.radians(ang)) * L, -math.cos(math.radians(ang)) * L; f.tube(yel, c, [(s * 0.25, 0.02, 0.13), (s * 0.25 + x * 0.6, 0.02 + y * 0.6, 0.12), (s * 0.25 + x, 0.02 + y, 0.06)], [0.045, 0.036, 0.03], 6); f.lathe(blk, c, [(0.075, 0), (0.08, 0.02), (0.045, 0.05)], (s * 0.25 + x, 0.02 + y, 0), seg=9)

    def step(t, a, p): k = sin(t, 1, p); up = max(0, cos(t, 1, p)); return (a * k - 10 * up, 0, 0), (a * 1.5 * up, 0, 0), (-a * k * 0.6 - a * 0.7 * up, 0, 0), 0.05 * up
    def legs(t, a):
        d = {}
        for n, p in (("L", 0), ("R", 0.5)): x, y, z, h = step(t, a, p); d["leg" + n] = {"r": x, "l": (0, 0, h)}; d["shin" + n] = {"r": y}; d["toe" + n] = {"r": z}
        return d
    cb = lambda t, a, k=1: {"cable": {"r": (a * sin(t, k, 0.2), a * 0.7 * sin(t, k), 0)}}
    def wings(a, b=0): return {"wingL": {"r": (b, -a, -a * 0.6)}, "wingR": {"r": (b, a, a * 0.6)}}
    idle = lambda t: {"root": {"l": (0, 0, 0.015 * sin(t))}, "n0": {"r": (4 * sin(t), 0, 5 * sin(t, 1, 0.1))}, "n1": {"r": (-5 * sin(t, 1, 0.1), 0, 8 * sin(t))}, "head": {"r": (4 * sin(t, 2), 0, 14 * sin(t, 1, 0.1))}, "jaw": {"r": (5 * max(0, sin(t, 3)), 0, 0)}, **wings(3 * sin(t)), **cb(t, 8)}
    walk = lambda t: {"root": {"l": (0.05 * sin(t), 0, 0.05 * abs(sin(t))), "r": (2, 4 * sin(t), 0)}, "n0": {"r": (13 * sin(t, 2), 0, 0)}, "n1": {"r": (-15 * sin(t, 2), 0, 0)}, "head": {"r": (4 * sin(t, 2), 0, 0)}, **wings(4 + 4 * sin(t, 2)), **cb(t, 16), **legs(t, 26)}
    run = lambda t: {"root": {"l": (0, 0, 0.12 * abs(sin(t))), "r": (10, 4 * sin(t), 0)}, "n0": {"r": (24 + 6 * sin(t, 2), 0, 0)}, "n1": {"r": (-10 - 8 * sin(t, 2), 0, 0)}, "head": {"r": (-20, 0, 0)}, "jaw": {"r": (18, 0, 0)}, **wings(34 + 20 * sin(t, 2), 0), **cb(t, 28), **legs(t, 40)}

    def atk(t):   # the neck goes up, up... and drops
        k = STRIKE(t); u, w = max(0, k), max(0, -k); return {"root": {"r": (-14 * u + 24 * w, 0, 0), "l": (0, 0.06 * k, 0)}, "n0": {"r": (-20 * u + 48 * w, 0, 0)}, "n1": {"r": (-14 * u + 30 * w, 0, 0)}, "head": {"r": (26 * u - 20 * w, 0, 0)}, "jaw": {"r": (30 * u, 0, 0)}, **wings(56 * u + 30 * w), **cb(t, 30, 2), "legL": {"r": (14 * u - 24 * w, 0, 0)}, "legR": {"r": (14 * u - 24 * w, 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


MODELS = {k: globals()[k] for k in ("scoot", "hornet", "brella", "matt", "washer", "boom", "blower", "revolve", "adboard", "crane")}
if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    shots, outdir = None, os.path.abspath(ASSETS)
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    if "--out" in a: i = a.index("--out"); outdir = a[i + 1]; del a[i:i + 2]
    for n in a or list(MODELS):
        try: MODELS[n]().finish(outdir, 1024, shots)
        except Exception as e:   # the others still get made
            import traceback; traceback.print_exc(); print("FAILED", n, e)
