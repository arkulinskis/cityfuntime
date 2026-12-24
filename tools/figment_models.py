"""City Fun Time's own figments, modelled in code (2026-12-24): city absurdities, sculpted, painted, rigged and animated in
headless Blender, written to theme/assets/mon-<name>.glb (one 1024 or 512 atlas each, about 5k triangles at most).

    "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python tools/figment_models.py -- [names...] [--shots DIR]

--shots renders four pictures of each (idle from the front, walking from the side, attacking, running from behind).
The sculpting kit is tools/figment_kit.py. Clips: Idle, Walk, Run, Punch, HitReact, Death (cft-world.js loadMonsters plays them).
Sizes in the game are MON_H there, whatever the size here.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import figment_kit as K  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
sin = lambda t, k=1, p=0.0: math.sin(2 * math.pi * (k * t + p))
cos = lambda t, k=1, p=0.0: math.cos(2 * math.pi * (k * t + p))


def curve(t, *ks):   # (time, value) keys, eased
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b: u = max(0, min(1, (t - a) / (b - a))); return x + (y - x) * u * u * (3 - 2 * u)
    return ks[-1][1]


STRIKE = lambda t: curve(t, (0, 0), (0.38, 1), (0.5, 1.1), (0.62, -1.15), (0.8, -0.8), (1, 0))   # wind up, hold, WHAM, back
FLINCH = lambda t: curve(t, (0, 0), (0.14, 1), (0.4, -0.25), (0.7, 0.08), (1, 0))


def basics(f, root, idle, walk, run=None, hit=None, atk=None, float_=0.0):
    """the six clips from a few functions; HitReact and Death lean the root"""
    f.clip("Idle", 2.0, idle); f.clip("Walk", 0.93, walk); f.clip("Run", 0.6, run or walk); f.clip("Punch", 0.93, atk)

    def h(t):
        k = FLINCH(t); d = {root: {"r": (-24 * k, 0, 10 * k), "s": (1 + 0.12 * k, 1 + 0.12 * k, 1 - 0.2 * k)}}
        if hit: d.update(hit(t, k))
        return d

    def die(t):
        k = curve(t, (0, 0), (0.25, 0.15), (0.7, 1), (1, 1)); return {root: {"r": (-85 * k, 0, 25 * k), "l": (0, 0.2 * k, -f.h * 0.12 * k), "s": 1 - 0.12 * k}}
    f.clip("HitReact", 0.53, h); f.clip("Death", 0.93, die)


def words(f, mat, bone, txt, loc, size, rot=(90, 0, 0), depth=0.012):
    import bpy
    c = bpy.data.curves.new("t", "FONT"); c.body = txt; c.size = size; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = depth; c.resolution_u = 1; c.offset = size * 0.015
    o = bpy.data.objects.new("t", c); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    me.transform(K.Fig._m(loc, rot)); p = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(p)
    return f._add(p, mat, bone, False)


# ============================================================================================================ the new eight
def meter():
    """Meter Mantis: a parking meter that has been waiting for you to be one minute late. Its tongue is your ticket."""
    f = K.Fig("meter", 2.0)
    f.bone("root", (0, 0.1, 0.72), (0, 0, 1.0)); f.bone("neck", (0, -0.05, 1.0), (0, -0.18, 1.42), "root"); f.bone("head", (0, -0.18, 1.42), (0, -0.2, 1.9), "neck")
    f.bone("tail", (0, 0.2, 0.75), (0, 0.95, 0.95), "root"); f.bone("tongue", (0, -0.34, 1.5), (0, -0.6, 1.2), "head")
    steel, dark, green, lime = f.mat("#8f9aa6", "metal"), f.mat("#2a2f38", "paint"), f.mat("#2f9e62", "skin"), f.mat("#a6d84a", "skin")
    yel, black = f.mat("#ffc21f", "paint"), f.mat("#20222a", "paint")
    # the post, and a fat green belly behind
    f.lathe(steel, ["root", "neck"], [(0.13, 0), (0.15, 0.05), (0.1, 0.12), (0.085, 0.4), (0.12, 0.72), (0.09, 0.76)], (0, 0.13, 0.66), (19, 0, 0), 12)
    f.fuse(green, ["root", "tail"], [f.ball(green, "root", (0, 0.12, 0.72), (0.19, 0.24, 0.17)), f.ball(green, "tail", (0, 0.42, 0.78), (0.23, 0.26, 0.2)), f.ball(green, "tail", (0, 0.7, 0.88), (0.2, 0.24, 0.17)), f.ball(green, "tail", (0, 0.95, 1.02), (0.11, 0.16, 0.1))], 0.035, 5, 620)
    for y, z, r in ((0.32, 0.77, 0.232), (0.57, 0.84, 0.225), (0.8, 0.94, 0.17)): f.tube(lime, "tail", [(math.cos(a) * r, y + 0.03 * math.sin(a), z + math.sin(a) * r * 0.86) for a in [i * math.pi / 7 for i in range(8)]], 0.022, 5)
    for s in (-1, 1): f.sheet(f.mat("#b9f07a", "plastic"), "tail", [[(s * (0.03 + 0.12 * j * math.sin(0.5 + i * 0.62)), 0.18 + 0.26 * i, 1.0 + 0.09 * i - 0.05 * j * j) for j in range(3)] for i in range(5)], 0.014)
    # the head: a proper old parking meter
    f.box(steel, "head", (0, -0.2, 1.6), (0.44, 0.27, 0.36), bevel=0.05)
    f.lathe(steel, "head", [(0.0, -0.135), (0.2, -0.135), (0.225, -0.1), (0.225, 0.1), (0.2, 0.135), (0.0, 0.135)], (0, -0.2, 1.78), (90, 0, 0), 20)
    f.lathe(dark, "head", [(0.0, 0), (0.175, 0), (0.175, 0.03), (0.0, 0.03)], (0, -0.33, 1.79), (90, 0, 0), 18)
    red = f.mat("#ff3524", "glow", 1.0)
    words(f, red, "head", "EXPIRED", (0, -0.368, 1.845), 0.085)
    f.box(red, "head", (0.035, -0.368, 1.77), (0.016, 0.012, 0.13), (0, 38, 0), bevel=0)
    f.box(dark, "head", (0, -0.335, 1.555), (0.27, 0.04, 0.05), bevel=0.012); f.box(yel, "head", (0.13, -0.335, 1.64), (0.05, 0.03, 0.05), bevel=0.01)
    f.lathe(dark, "head", [(0.13, 0), (0.15, 0.05), (0.09, 0.1)], (0, -0.2, 1.36), seg=10)
    paper = f.mat("#fff6e0", "paper")
    f.sheet(paper, ["head", "tongue"], [[(x, -0.33 - 0.09 * i - 0.02 * i * (i % 2), 1.55 - 0.075 * i ** 1.25 / 1.2) for x in (-0.1, 0, 0.1)] for i in range(6)], 0.012)
    words(f, f.mat("#e0322b", "plastic"), "tongue", "$$$", (0, -0.6, 1.375), 0.1, (52, 0, 0), 0.006)
    for s in (-1, 1): f.eye("head", (s * 0.255, -0.27, 1.77), 0.135, "#ffb300", (s * 0.42, -1, 0.05), 0.34, "#e9ff9e", lid=green, lidcut=0.32, lidrot=-38, slit=0.7)
    for s in (-1, 1): f.tube(dark, "head", [(s * 0.09, -0.2, 1.98), (s * 0.16, -0.26, 2.12), (s * 0.27, -0.36, 2.18)], [0.02, 0.014, 0.01], 5); f.ball(red, "head", (s * 0.28, -0.37, 2.185), 0.035, seg=8)
    # scythes with hazard paint
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("arm" + n, (s * 0.13, -0.12, 1.28), (s * 0.42, -0.3, 1.05), "neck"); f.bone("saw" + n, (s * 0.42, -0.32, 1.06), (s * 0.36, -0.8, 1.5), "arm" + n)
        f.tube(green, "arm" + n, [(s * 0.1, -0.1, 1.28), (s * 0.3, -0.16, 1.2), (s * 0.43, -0.32, 1.05)], [0.07, 0.075, 0.06], 8)
        P = [(s * 0.42, -0.32, 1.04), (s * 0.43, -0.42, 1.26), (s * 0.42, -0.56, 1.42), (s * 0.4, -0.74, 1.47), (s * 0.37, -0.92, 1.4), (s * 0.34, -1.06, 1.24)]
        rr = [0.06, 0.085, 0.09, 0.08, 0.055, 0.004]
        for i in range(5): f.tube(yel if i % 2 == 0 else black, "saw" + n, [P[i], tuple((a + b) / 2 for a, b in zip(P[i], P[i + 1])), P[i + 1]], [rr[i], (rr[i] + rr[i + 1]) / 2, rr[i + 1]], 7, 0.5)
        for i in range(1, 5): f.lathe(steel, "saw" + n, [(0.026, 0), (0.0, 0.09)], (P[i][0], P[i][1] + 0.02, P[i][2] - rr[i] * 0.8), (155 + i * 14, 0, 0), 5)
        for j, y in enumerate((0.02, 0.26)):
            b = f"leg{n}{j}"; f.bone(b, (s * 0.1, y, 0.72), (s * 0.45, y, 0.1), "root"); o = 0.14 if j else -0.16
            f.tube(green, b, [(s * 0.08, y, 0.72), (s * 0.34, y + o * 0.6, 0.94), (s * 0.44, y + o, 0.68)], [0.055, 0.045, 0.034], 6)
            f.tube(dark, b, [(s * 0.44, y + o, 0.68), (s * 0.53, y + o * 1.7, 0.3), (s * 0.6, y + o * 2.3, 0.02)], [0.034, 0.024, 0.03], 6); f.ball(yel, b, (s * 0.6, y + o * 2.3, 0.03), (0.05, 0.07, 0.03), seg=8)

    def legs(t, a, k=1): return {f"leg{n}{j}": {"r": (a * sin(t, k, 0.5 * ((j + (n == "R")) % 2)), a * 0.7 * max(0, cos(t, k, 0.5 * ((j + (n == "R")) % 2))) * (1 if n == "L" else -1), 0)} for n in "LR" for j in (0, 1)}

    def arms(a, b, sp=0): return {"armL": {"r": (a, 0, -sp)}, "armR": {"r": (a, 0, sp)}, "sawL": {"r": (b, 0, -sp)}, "sawR": {"r": (b, 0, sp)}}
    idle = lambda t: {"root": {"l": (0, 0, 0.02 * sin(t))}, "head": {"r": (4 * sin(t, 1, 0.2), 0, 14 * sin(t, 1))}, "neck": {"r": (3 * sin(t), 0, 0)}, "tail": {"r": (5 * sin(t, 1, 0.3), 0, 0)}, "tongue": {"r": (10 * sin(t, 2), 0, 0)}, **arms(6 * sin(t, 2), 8 * sin(t, 2, 0.2))}
    walk = lambda t: {"root": {"l": (0, 0, 0.03 * abs(sin(t))), "r": (4, 0, 5 * sin(t))}, "head": {"r": (0, 0, -9 * sin(t))}, "tail": {"r": (4 * sin(t, 2), 0, -8 * sin(t))}, "tongue": {"r": (14 * sin(t, 2), 0, 0)}, **legs(t, 24), **arms(5 * sin(t, 2), 6 * sin(t, 2, 0.2))}
    run = lambda t: {"root": {"l": (0, 0, 0.07 * abs(sin(t))), "r": (14, 0, 6 * sin(t))}, "head": {"r": (-10, 0, 0)}, "tongue": {"r": (-40 + 14 * sin(t, 2), 0, 0)}, **legs(t, 38), **arms(-18, -14)}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-12 * k, 0, 0), "l": (0, 0.1 * k, 0)}, "neck": {"r": (-14 * k, 0, 0)}, **arms(-55 * k if k > 0 else -40 * k, -30 * k, 16 * k), "head": {"r": (10 * k, 0, 0)}, "tongue": {"r": (-20 * k, 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


def pothole():
    """Pothole Chomper: a slab of road that opens. The yellow line is its tongue; it has already eaten a wheel."""
    f = K.Fig("pothole", 1.15)
    f.bone("root", (0, 0, 0.25), (0, 0, 0.5)); f.bone("low", (0, 0.55, 0.3), (0, -0.7, 0.3), "root"); f.bone("up", (0, 0.6, 0.42), (0, -0.7, 0.8), "root"); f.bone("tongue", (0, 0.1, 0.42), (0, -0.9, 0.35), "low")
    tar, tar2, line = f.mat("#4b4d55", "asphalt"), f.mat("#383a44", "asphalt"), f.mat("#ffc814", "paint", 0, 0.5)
    pit, tooth = f.mat("#8a1730", "skin"), f.mat("#f1e6cc", "food")
    import random; rn = random.Random(4)

    def slab(bone, z, top):
        o = []
        for i in range(11):
            a = 2 * math.pi * i / 11; r = 0.66 + rn.uniform(-0.05, 0.07); o.append(f.box(tar, bone, (math.cos(a) * r, math.sin(a) * r, z + rn.uniform(-0.02, 0.02)), (0.44, 0.36, 0.2 + rn.uniform(0, 0.07)), (rn.uniform(-9, 9), rn.uniform(-9, 9), math.degrees(a) + rn.uniform(-20, 20)), 0.05))
        o.append(f.lathe(tar, bone, [(0.66, -0.09), (0.7, 0.0), (0.62, 0.1)], (0, 0, z + (0.03 if top else -0.03)), seg=16))
        return f.fuse(tar, bone, o, 0.035, 2, 950, 0.05, 6)
    slab("low", 0.3, False); up = slab("up", 0.55, True)
    f.lathe(pit, "low", [(0.0, 0.0), (0.3, 0.005), (0.55, 0.06), (0.6, 0.12)], (0, 0, 0.33), seg=16); f.lathe(pit, "up", [(0.6, -0.1), (0.52, -0.05), (0.0, 0.0)], (0, 0, 0.49), seg=16)
    f.ball(f.mat("#ff5a1f", "glow", 0.9), "low", (0, 0.12, 0.35), (0.26, 0.26, 0.05), seg=12)   # something is burning down there
    for i in range(3): f.box(line, "up", (0.0, 0.42 - i * 0.42, 0.655), (0.13, 0.28, 0.05), (2 - 2 * i, 0, 4), 0.012)
    for b, z, sgn in (("low", 0.42, 1), ("up", 0.47, -1)):
        for i in range(9):
            a = math.radians(-180 + 22.5 * i + (11 if sgn < 0 else 0)); r = 0.68; L = rn.uniform(0.16, 0.27)
            f.lathe(tooth, b, [(0.085, 0), (0.06, L * 0.5), (0.0, L)], (math.cos(a) * r, math.sin(a) * r, z), (0 if sgn > 0 else 180, rn.uniform(-10, 10), rn.uniform(0, 90)), 5, (1, 0.8, 1))
    T = [(0, 0.25, 0.4), (0, -0.15, 0.46), (0, -0.55, 0.52), (0, -0.88, 0.46), (0, -1.08, 0.28), (0, -1.12, 0.1)]
    f.tube(tar2, ["low", "tongue"], T, [0.16, 0.17, 0.17, 0.16, 0.15, 0.1], 8, 0.3)
    for i in range(1, 5): p, q = T[i], T[i + 1] if i < 5 else T[i]; f.box(line, "tongue", (0, (p[1] * 0.6 + q[1] * 0.4) - (0.03 if i > 2 else 0), p[2] * 0.6 + q[2] * 0.4 + (0.045 if i < 3 else 0.03)), (0.08, 0.2, 0.02), (math.degrees(math.atan2(q[2] - p[2], q[1] - p[1])) + 180, 0, 0), 0)
    for s, h, r in ((-1, 0.34, 0.165), (1, 0.24, 0.13)):   # eyes on stalks, one bigger
        b = "eye" + "LR"[s > 0]; f.bone(b, (s * 0.3, -0.2, 0.62), (s * 0.34, -0.3, 0.9), "up")
        f.tube(tar2, b, [(s * 0.28, -0.2, 0.6), (s * 0.31, -0.24, 0.62 + h * 0.5), (s * 0.33, -0.3, 0.62 + h)], [0.07, 0.045, 0.05], 7)
        f.eye(b, (s * 0.33, -0.32, 0.66 + h), r, "#ff7a1a", (s * 0.08, -1, -0.08), 0.42, lid=tar2, lidcut=0.2, lidrot=-30 + 8 * s)
    # a wheel stuck in the back teeth, a cone on top of the rim
    f.lathe(f.mat("#1c1d22", "rubber"), "low", [(0.13, -0.07), (0.24, -0.08), (0.27, 0), (0.24, 0.08), (0.13, 0.07)], (0.72, 0.28, 0.42), (70, 0, 60), 16); f.lathe(f.mat("#c4c9d1", "chrome"), "low", [(0.0, 0.05), (0.13, 0.03), (0.13, -0.03), (0, -0.05)], (0.72, 0.28, 0.42), (70, 0, 60), 12)
    f.lathe(f.mat("#ff6a13", "plastic"), "up", [(0.13, 0), (0.09, 0.02), (0.06, 0.13)], (-0.5, 0.3, 0.66), (0, -18, 0), 10); f.lathe(f.mat("#fff8ee", "plastic"), "up", [(0.061, 0.13), (0.042, 0.2)], (-0.5, 0.3, 0.66), (0, -18, 0), 10); f.lathe(f.mat("#ff6a13", "plastic"), "up", [(0.042, 0.2), (0.018, 0.29)], (-0.5, 0.3, 0.66), (0, -18, 0), 10)
    for i in range(6):
        s = -1 if i < 3 else 1; y = (-0.45, 0.0, 0.45)[i % 3]; b = f"leg{i}"; f.bone(b, (s * 0.5, y, 0.26), (s * 0.7, y, 0), "root")
        f.tube(tar2, b, [(s * 0.48, y, 0.26), (s * 0.7, y, 0.24), (s * 0.78, y, 0.06)], [0.1, 0.085, 0.09], 6); f.ball(tar2, b, (s * 0.8, y - 0.04, 0.05), (0.11, 0.14, 0.055), seg=8)

    def legs(t, a): return {f"leg{i}": {"r": (a * sin(t, 1, 0.5 * (i % 2)), 0, 0), "l": (0, 0, 0.05 * max(0, cos(t, 1, 0.5 * (i % 2))))} for i in range(6)}
    ey = lambda t: {"eyeL": {"r": (8 * sin(t, 2), 6 * sin(t), 0)}, "eyeR": {"r": (8 * sin(t, 2, 0.3), -6 * sin(t, 1, 0.2), 0)}}
    idle = lambda t: {"up": {"r": (-20 - 5 * sin(t), 0, 0)}, "tongue": {"r": (0, 0, 12 * sin(t))}, "root": {"l": (0, 0, 0.012 * sin(t))}, **ey(t)}
    walk = lambda t: {"up": {"r": (-16 - 12 * abs(sin(t)), 0, 0)}, "tongue": {"r": (6 * sin(t, 2), 0, 14 * sin(t))}, "root": {"r": (0, 4 * sin(t), 4 * sin(t)), "l": (0, 0, 0.04 * abs(cos(t)))}, **legs(t, 32), **ey(t)}
    run = lambda t: {"up": {"r": (-18 - 26 * abs(sin(t)), 0, 0)}, "tongue": {"r": (-8 + 10 * sin(t, 2), 0, 20 * sin(t))}, "root": {"r": (5 * sin(t, 2), 0, 0), "l": (0, 0, 0.09 * abs(cos(t)))}, **legs(t, 45), **ey(t)}

    def atk(t): k = STRIKE(t); return {"up": {"r": (-20 - 50 * k if k > 0 else -20 - 22 * k, 0, 0)}, "root": {"r": (-20 * k, 0, 0), "l": (0, 0.12 * k, 0.12 * max(0, k))}, "tongue": {"r": (18 * k, 0, 0)}, "eyeL": {"r": (20 * k, 0, 0)}, "eyeR": {"r": (20 * k, 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk, hit=lambda t, k: {"up": {"r": (-20 + 20 * k, 0, 0)}})
    return f


def jelly():
    """Bagfish: a shopping bag that learned to swim. THANK YOU THANK YOU THANK YOU."""
    f = K.Fig("jelly", 1.95)
    f.bone("root", (0, 0, 1.3), (0, 0, 1.6)); f.bone("bell", (0, 0, 1.05), (0, 0, 1.75), "root")
    white, red = f.mat("#cdc4f5", "paper"), f.mat("#ff2e4d", "plastic")
    prof = [(0.45, 0.98), (0.5, 1.08), (0.5, 1.25), (0.47, 1.42), (0.42, 1.56), (0.31, 1.67), (0.12, 1.7)]
    se = lambda a, r, w: (math.copysign(abs(math.cos(a)) ** 0.62, math.cos(a)) * r * 1.02, math.copysign(abs(math.sin(a)) ** 0.62, math.sin(a)) * r * 0.78)
    grid = []
    for j, (r, z) in enumerate(prof):
        row = []
        for i in range(29):
            a = 2 * math.pi * i / 28; w = 0.05 * math.sin(a * 7) * max(0, 1 - j / 2) + 0.012 * math.sin(a * 11 + j * 2); x, y = se(a, r + w, 0); row.append((x, y, z + (0.05 * math.sin(a * 7 + 1) if j == 0 else 0)))
        grid.append(row)
    f.sheet(white, "bell", grid, 0.02)
    f.ball(white, "bell", (0, 0, 1.655), (0.33, 0.25, 0.07), seg=14)
    f.ball(f.mat("#ff7ad9", "glow", 0.75), "bell", (0, 0, 1.12), (0.36, 0.27, 0.16), seg=14)   # it glows from inside
    for s in (-1, 1): f.tube(white, "bell", [(s * 0.36, 0.0, 1.6), (s * 0.36, 0.0, 1.86), (s * 0.27, 0, 1.97), (s * 0.15, 0, 1.94), (s * 0.12, 0, 1.8), (s * 0.13, 0, 1.64)], [0.07, 0.05, 0.05, 0.05, 0.05, 0.07], 6, 0.45)
    for i in range(3): words(f, red, "bell", "THANK YOU", (0, (0.372, 0.4, 0.412)[i], 1.5 - i * 0.13), 0.13, (78 + 5 * i, 0, 180), 0.03)
    for s in (-1, 1): f.eye("bell", (s * 0.18, -0.38, 1.36), 0.115, "#17d3ff", (s * 0.12, -1, 0.0), 0.5, seg=12); f.ball(f.mat("#ff9ab8", "plastic"), "bell", (s * 0.32, -0.36, 1.22), (0.06, 0.025, 0.035), seg=8)
    f.tube(red, "bell", [(-0.1, -0.41, 1.2), (-0.05, -0.425, 1.165), (0, -0.43, 1.15), (0.05, -0.425, 1.165), (0.1, -0.41, 1.2)], [0.012, 0.022, 0.026, 0.022, 0.012], 6)
    rec, pink = f.mat("#fdfbf2", "paper"), f.mat("#ff86c8", "skin")
    n = 7
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n; x, y = math.cos(a) * 0.3, math.sin(a) * 0.23; b = f"t{i}"; f.bone(b, (x, y, 1.08), (x * 1.1, y * 1.1, 0.62), "root"); f.bone(b + "b", (x * 1.1, y * 1.1, 0.62), (x * 1.3, y * 1.3, 0.1), b)
        L = 0.95 if i % 2 else 0.78
        if i % 2: # till receipts
            tx, ty = -math.sin(a) * 0.075, math.cos(a) * 0.075
            f.sheet(rec, [b, b + "b"], [[(x * (1 + 0.32 * q / 8) + k * tx + 0.05 * math.sin(q * 1.1) * math.cos(a), y * (1 + 0.32 * q / 8) + k * ty + 0.05 * math.sin(q * 1.1) * math.sin(a), 1.08 - L * q / 8) for k in (-1, 1)] for q in range(9)], 0.012)
            for q in (2, 3, 5, 6): f.box(f.mat("#5b5f73", "plastic"), b if q < 4 else b + "b", (x * (1 + 0.32 * q / 8) + (0.012 + 0.05 * math.sin(q * 1.1)) * math.cos(a), y * (1 + 0.32 * q / 8) + (0.012 + 0.05 * math.sin(q * 1.1)) * math.sin(a), 1.08 - L * q / 8), (0.012, 0.1, 0.014), (0, 0, math.degrees(a)), 0)
        else: f.tube(pink, [b, b + "b"], [(x * (1 + 0.3 * q / 7) + 0.045 * math.sin(q * 1.4 + i), y * (1 + 0.3 * q / 7) + 0.045 * math.cos(q * 1.4 + i), 1.1 - L * q / 7) for q in range(8)], [0.06, 0.05, 0.045, 0.04, 0.034, 0.028, 0.03, 0.006], 6)

    def tent(t, a, k=1, lean=0): return {**{f"t{i}": {"r": (lean + a * sin(t, k, i * 0.17), a * 0.7 * cos(t, k, i * 0.13), 0)} for i in range(n)}, **{f"t{i}b": {"r": (lean * 0.6 + a * 1.5 * sin(t, k, i * 0.17 - 0.2), a * cos(t, k, i * 0.13 - 0.2), 0)} for i in range(n)}}
    puff = lambda t, a: (1 + a * sin(t), 1 + a * sin(t), 1 - a * 0.8 * sin(t))
    idle = lambda t: {"root": {"l": (0, 0, 0.07 * sin(t, 1, 0.3)), "r": (0, 3 * sin(t), 0)}, "bell": {"s": puff(t, 0.05)}, **tent(t, 9)}
    walk = lambda t: {"root": {"l": (0, 0, 0.1 * sin(t, 1, 0.3)), "r": (10, 4 * sin(t), 0)}, "bell": {"s": puff(t, 0.12)}, **tent(t, 13, 1, -14)}
    run = lambda t: {"root": {"l": (0, 0, 0.1 * sin(t, 1, 0.3)), "r": (26, 0, 0)}, "bell": {"s": puff(t, 0.16)}, **tent(t, 12, 1, -30)}

    def atk(t): k = STRIKE(t); return {"root": {"l": (0, 0, 0.18 * k), "r": (-14 * k, 0, 0)}, "bell": {"s": (1 - 0.16 * k, 1 - 0.16 * k, 1 + 0.2 * k)}, **{f"t{i}": {"r": (-math.sin(2 * math.pi * (i + 0.5) / n) * (28 * k - 62 * max(0, -k)), -math.cos(2 * math.pi * (i + 0.5) / n) * (45 * max(0, -k)) + 14 * k * math.cos(2 * math.pi * (i + 0.5) / n), 0)} for i in range(n)}}
    basics(f, "root", idle, walk, run, atk=atk, hit=lambda t, k: tent(t, 30 * k, 2))
    return f


def stairs():
    """Escalapede: twelve steps, forty legs, one emergency-stop button for a nose. Mind the gap."""
    f = K.Fig("stairs", 1.5); f.q = 60   # the widest unwrap of them all
    N = 5; ys = [-0.3 + 0.44 * i for i in range(N)]; zs = [0.66, 0.5, 0.37, 0.28, 0.22]
    f.bone("root", (0, 0.4, 0.4), (0, 0.4, 0.8)); steel, dark, yel = f.mat("#b4bcc6", "metal"), f.mat("#474d59", "metal"), f.mat("#ffcc00", "paint", 0, 0.8)
    rubber, rail, red = f.mat("#17181d", "rubber"), f.mat("#d3202f", "rubber"), f.mat("#ff2424", "glow", 0.65)
    for i in range(N):
        b = f"s{i}"; f.bone(b, (0, ys[i], zs[i]), (0, ys[i] + 0.3, zs[i]), "root"); w = 1.0 - 0.08 * i; y, z = ys[i], zs[i]
        f.box(dark, b, (0, y, z), (w * 0.86, 0.46, 0.2), bevel=0.05); f.box(steel, b, (0, y, z + 0.13), (w * 0.9, 0.44, 0.09), bevel=0.02)
        for k in range(5): f.box(dark, b, ((k - 2) * w * 0.16, y, z + 0.185), (0.06, 0.4, 0.035), bevel=0)
        f.box(yel, b, (0, y - 0.215, z + 0.18), (w * 0.9, 0.045, 0.045), bevel=0)
        for s in (-1, 1): f.box(yel, b, (s * w * 0.435, y, z + 0.18), (0.045, 0.43, 0.045), bevel=0)
        for s in (-1, 1):
            for j in (0, 1):
                L = f"l{i}{'LR'[s > 0]}{j}"; yy = y - 0.11 + 0.22 * j; f.bone(L, (s * w * 0.4, yy, z), (s * w * 0.62, yy, 0), b)
                f.tube(rubber, L, [(s * w * 0.4, yy, z), (s * w * 0.6, yy, z * 0.72 + 0.1), (s * (w * 0.66 + 0.02), yy, 0.03)], [0.04, 0.034, 0.03], 5); f.ball(yel, L, (s * (w * 0.66 + 0.03), yy - 0.02, 0.03), (0.05, 0.07, 0.035), seg=6)
    # the moving handrails along its back
    for s in (-1, 1): f.tube(rail, [f"s{i}" for i in range(N)], [(s * (0.47 - 0.04 * i), ys[i] + 0.05, zs[i] + 0.36 - 0.03 * i) for i in range(N)] + [(s * 0.26, ys[-1] + 0.3, zs[-1] + 0.1)], [0.05] * N + [0.03], 6); [f.box(steel, f"s{i}", (s * (0.45 - 0.04 * i), ys[i] + 0.05, zs[i] + 0.24), (0.03, 0.26, 0.2), bevel=0) for i in range(N)]
    # head: the comb plate at the top of the stairs is a mouth
    f.bone("head", (0, -0.42, 0.85), (0, -0.8, 1.1), "s0"); f.bone("jaw", (0, -0.45, 0.74), (0, -0.9, 0.68), "head")
    f.fuse(steel, "head", [f.box(steel, "head", (0, -0.62, 1.02), (0.98, 0.56, 0.34), (-6, 0, 0), 0.12, 2), f.ball(steel, "head", (0, -0.5, 1.14), (0.44, 0.3, 0.2)), f.ball(steel, "head", (-0.3, -0.8, 1.1), 0.2), f.ball(steel, "head", (0.3, -0.8, 1.1), 0.2)], 0.035, 4, 620)
    f.box(dark, "jaw", (0, -0.66, 0.7), (0.86, 0.5, 0.1), (6, 0, 0), 0.04); f.box(f.mat("#7a1526", "skin"), "jaw", (0, -0.62, 0.765), (0.7, 0.42, 0.04), (6, 0, 0), 0.015)
    for i in range(8): x = (i - 3.5) * 0.112; f.box(yel, "head", (x, -0.87, 0.835), (0.07, 0.07, 0.17), (0, 0, 0), 0.012, taper=(1, 1)); f.box(yel, "jaw", (x + 0.05 * (i < 7), -0.88, 0.76), (0.06, 0.06, 0.13), (6, 0, 0), 0.012)
    f.lathe(yel, "head", [(0.13, 0), (0.13, 0.04), (0.1, 0.06)], (0, -0.86, 1.09), (90, 0, 0), 14); f.lathe(red, "head", [(0.095, 0), (0.1, 0.05), (0.06, 0.09), (0, 0.1)], (0, -0.9, 1.09), (90, 0, 0), 14)
    for s in (-1, 1): f.eye("head", (s * 0.3, -0.78, 1.25), 0.15, "#7dff5a", (s * 0.1, -1, 0.0), 0.36, lid=dark, lidcut=0.12, lidrot=-22, slit=0.6)
    for s in (-1, 1): b = "an" + "LR"[s > 0]; f.bone(b, (s * 0.3, -0.45, 1.25), (s * 0.5, -0.5, 1.6), "head"); f.tube(rail, b, [(s * 0.3, -0.45, 1.22), (s * 0.38, -0.5, 1.45), (s * 0.5, -0.66, 1.58), (s * 0.6, -0.84, 1.52), (s * 0.58, -0.86, 1.42)], [0.035, 0.03, 0.03, 0.035, 0.03], 6)

    def wave(t, a, k=1): return {**{f"s{i}": {"r": (0, 0, a * sin(t, k, -i * 0.18)), "l": (a * 0.006 * sin(t, k, -i * 0.18 + 0.2), 0, 0.03 * max(0, sin(t, k, -i * 0.2)))} for i in range(N)}, **{f"l{i}{n}{j}": {"r": (30 * min(1, a / 6) * sin(t, k * 2, i * 0.23 + 0.5 * j + 0.5 * (n == "R")), 0, 0)} for i in range(N) for n in "LR" for j in (0, 1)}}
    an = lambda t, a=10: {"anL": {"r": (a * sin(t, 2), a * sin(t), 0)}, "anR": {"r": (a * sin(t, 2, 0.3), -a * sin(t, 1, 0.1), 0)}}
    idle = lambda t: {**wave(t, 2.2), "head": {"r": (3 * sin(t), 0, 8 * sin(t, 1, 0.2))}, "jaw": {"r": (8 + 6 * sin(t, 2), 0, 0)}, **an(t)}
    walk = lambda t: {**wave(t, 9), "head": {"r": (0, 0, 9 * sin(t, 1, 0.1))}, "jaw": {"r": (8 + 8 * sin(t, 2), 0, 0)}, **an(t, 14)}
    run = lambda t: {**wave(t, 14), "head": {"r": (-6, 0, 0)}, "jaw": {"r": (22 + 8 * sin(t, 2), 0, 0)}, **an(t, 18)}

    def atk(t): k = STRIKE(t); d = {**{f"s{i}": {"r": (-(16 - 4 * i) * k if i < 3 else 0, 0, 0), "l": (0, 0.05 * k, max(0, (0.34 - 0.13 * i)) * max(0, k))} for i in range(N)}}; d["head"] = {"r": (-16 * k, 0, 0)}; d["jaw"] = {"r": (12 + 34 * max(0, k), 0, 0)}; d.update(an(t, 20)); return d
    basics(f, "root", idle, walk, run, atk=atk)
    return f


def squeeze():
    """Accordion Bat: hangs under bridges, knows one song."""
    f = K.Fig("squeeze", 1.6)
    f.bone("root", (0, 0, 0.9), (0, 0, 1.2)); f.bone("mid", (0, 0, 0.9), (0, 0, 1.0), "root")
    for s, n in ((-1, "L"), (1, "R")): f.bone("end" + n, (s * 0.3, 0, 0.9), (s * 0.55, 0, 0.9), "root")
    pearl, gold, black, ivory = f.mat("#c8123a", "plastic"), f.mat("#ffcf4a", "chrome"), f.mat("#1b1822", "plastic"), f.mat("#fff7e2", "plastic")
    fold, foldin = f.mat("#33204f", "cloth"), f.mat("#ff9f2e", "cloth")
    # bellows: pleats from end to end that follow both end blocks
    n = 9; W = 0.3; se = lambda a, r: (math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)) * r * 0.62, math.copysign(abs(math.sin(a)) ** 0.45, math.sin(a)) * r)
    rows = []
    for i in range(n * 2 + 1):
        x = -W + 2 * W * i / (n * 2); r = (0.42 if i % 2 else 0.335) + 0.02 * math.cos(x * 5); rows.append([(x, se(2 * math.pi * k / 20, r)[0], 0.9 + se(2 * math.pi * k / 20, r)[1]) for k in range(21)])
    import bpy
    o = f.sheet(fold, "mid", rows, 0.012); o.vertex_groups.clear(); gl, gr = o.vertex_groups.new(name="endL"), o.vertex_groups.new(name="endR")
    for v in o.data.vertices: w = max(0, min(1, (v.co.x + W) / (2 * W))); gl.add([v.index], 1 - w, "REPLACE"); gr.add([v.index], w, "REPLACE")
    for s, b in ((-1, "endL"), (1, "endR")):
        f.box(pearl, b, (s * 0.4, 0, 0.9), (0.24, 0.56, 0.86), bevel=0.07, seg=2); f.box(gold, b, (s * 0.29, 0, 0.9), (0.04, 0.58, 0.88), bevel=0.015)
        for i in range(3): f.lathe(gold, b, [(0.05, 0), (0.05, 0.02), (0.0, 0.03)], (s * 0.52, -0.1, 0.72 + i * 0.17), (0, 90 * s, 0), 8)
        # ears with bat points
        f.lathe(pearl, b, [(0.13, 0), (0.1, 0.16), (0.0, 0.36)], (s * 0.4, 0.0, 1.29), (0, 14 * s, 0), 7, (0.8, 0.5, 1)); f.lathe(foldin, b, [(0.08, 0), (0.06, 0.12), (0.0, 0.26)], (s * 0.4, -0.05, 1.3), (0, 14 * s, 0), 6, (0.7, 0.3, 1))
        # the wing: three fingers and skin between, folded at the wrist
        w1, w2 = "wing" + b[-1], "tip" + b[-1]; f.bone(w1, (s * 0.52, 0.08, 1.05), (s * 0.95, 0.12, 1.3), b); f.bone(w2, (s * 0.95, 0.12, 1.3), (s * 1.6, 0.16, 1.1), w1)
        el, tip = (s * 0.95, 0.12, 1.36), (s * 1.72, 0.2, 1.24); hx = [(s * 0.5, 0.08, 0.62), (s * 0.78, 0.12, 0.6), (s * 1.12, 0.16, 0.62), (s * 1.42, 0.2, 0.8), tip]; top = [(s * 0.5, 0.08, 1.08), (s * 0.73, 0.1, 1.22), el, (s * 1.35, 0.17, 1.36), tip]
        g = [[tuple(a + (c - a) * q / 4 + (0.07 * math.sin(math.pi * q / 4) if k == 1 else 0) for k, (a, c) in enumerate(zip(top[i], hx[i]))) for q in range(5)] for i in range(5)]
        f.sheet(foldin, [w1, w2], g, 0.016)
        f.tube(fold, [w1, w2], top, [0.055, 0.05, 0.05, 0.035, 0.008], 6)
        for i in (1, 2, 3): f.tube(fold, [w1, w2], [g[i][0], g[i][2], g[i][4]], [0.026, 0.022, 0.008], 5)
        f.lathe(ivory, w1, [(0.03, 0), (0.0, 0.13)], el, (0, 10 * s, 0), 5)
        f.tube(gold, "root", [(s * 0.2, 0, 0.5), (s * 0.2, -0.03, 0.38), (s * 0.2, -0.12, 0.3)], [0.03, 0.025, 0.015], 5)
        for k in (-1, 0, 1): f.lathe(gold, "root", [(0.018, 0), (0, 0.1)], (s * 0.2 + k * 0.05, -0.12, 0.31), (120, 0, k * -20), 4)
    # the face: round eyes and a grin of piano keys
    for s in (-1, 1): f.eye("mid", (s * 0.155, -0.29, 1.12), 0.15, "#ffd21f", (s * 0.06, -1, -0.03), 0.3, lid=pearl, lidcut=0.2, lidrot=-30 + 0 * s)
    f.box(black, "mid", (0, -0.31, 0.84), (0.6, 0.06, 0.25), bevel=0.03)
    for i in range(7): x = (i - 3) * 0.078; f.box(ivory, "mid", (x, -0.345, 0.85), (0.07, 0.035, 0.19 - 0.012 * abs(i - 3)), bevel=0.012)
    for i in (0, 1, 3, 4, 5): f.box(black, "mid", ((i - 2.5) * 0.078, -0.365, 0.9), (0.036, 0.035, 0.11), bevel=0.008)
    for s in (-1, 1): f.lathe(ivory, "mid", [(0.036, 0), (0.0, 0.15)], (s * 0.2, -0.36, 0.76), (180, 0, 0), 6)

    def sq(k): return {"endL": {"l": (0.17 * k, 0, 0), "r": (0, -6 * k, 0)}, "endR": {"l": (-0.17 * k, 0, 0), "r": (0, 6 * k, 0)}}

    def flap(t, a, k=1): return {"wingL": {"r": (0, a * sin(t, k), 0)}, "wingR": {"r": (0, -a * sin(t, k), 0)}, "tipL": {"r": (0, a * 0.9 * sin(t, k, -0.16), 0)}, "tipR": {"r": (0, -a * 0.9 * sin(t, k, -0.16), 0)}}
    idle = lambda t: {"root": {"l": (0, 0, 0.09 * sin(t, 2, 0.5))}, **sq(0.5 * sin(t, 1)), **flap(t, 30, 2)}
    walk = lambda t: {"root": {"l": (0, 0, 0.1 * sin(t, 2, 0.5)), "r": (12, 5 * sin(t), 0)}, **sq(0.8 * sin(t, 1)), **flap(t, 36, 2)}
    run = lambda t: {"root": {"l": (0, 0, 0.09 * sin(t, 2, 0.5)), "r": (28, 0, 0)}, **sq(-0.3), **flap(t, 42, 2)}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-16 * k, 0, 0), "l": (0, 0.1 * k, 0.14 * k)}, **sq(-1.5 * k if k > 0 else -1.25 * k), "mid": {"s": 1 + 0.16 * max(0, -k)}, "wingL": {"r": (0, 34 * k, 0)}, "wingR": {"r": (0, -34 * k, 0)}, "tipL": {"r": (0, 24 * k, 0)}, "tipR": {"r": (0, -24 * k, 0)}}
    basics(f, "root", idle, walk, run, atk=atk, hit=lambda t, k: sq(1.2 * k))
    return f


def stoplight():
    """Stoplight Cyclops: three eyes, uses one at a time, and the colour is a promise."""
    f = K.Fig("stoplight", 2.45)
    f.bone("root", (0, 0, 0.75), (0, 0, 1.1)); f.bone("chest", (0, 0, 1.0), (0, 0, 1.6), "root"); f.bone("head", (0, -0.05, 1.45), (0, -0.05, 2.2), "chest")
    yel, black, steel, conc = f.mat("#ffb700", "paint"), f.mat("#23252d", "paint"), f.mat("#6d7682", "metal"), f.mat("#a9a49a", "asphalt")
    # the housing, with visors like heavy eyebrows
    f.box(yel, "head", (0, 0.0, 1.88), (0.66, 0.5, 1.12), bevel=0.09, seg=2); f.box(black, "head", (0, -0.25, 1.88), (0.78, 0.06, 1.24), bevel=0.028)
    for i, (z, c) in enumerate(((2.23, "#a80f1c"), (1.88, "#8a5a00"), (1.53, "#0c7a3c"))):
        f.lathe(f.mat(c, "glow", 0.35), "head", [(0.155, 0), (0.13, 0.045), (0.07, 0.075), (0, 0.085)], (0, -0.285, z), (90, 0, 0), 14)
        f.lathe(steel, "head", [(0.17, 0), (0.185, 0.03), (0.158, 0.035)], (0, -0.275, z), (90, 0, 0), 16)
        f.ball(f.mat("#08080c", "eye"), "head", (0, -0.35, z), (0.045, 0.03, 0.09), seg=8)
        n = 9; f.sheet(black, "head", [[(math.cos(a) * r, -0.27 - d, z + math.sin(a) * r - d * 0.35) for a in [R0 * math.pi / 180 for R0 in range(-12, 193, 25)]] for d, r in ((0, 0.19), (0.13, 0.2), (0.25, 0.185))], 0.022)
    f.tube(black, "head", [(0.1, 0.1, 2.42), (0.16, 0.12, 2.56), (0.05, 0.05, 2.66), (0.2, -0.04, 2.74)], [0.03, 0.022, 0.02, 0.016], 5); f.ball(f.mat("#6ff3ff", "glow", 1), "head", (0.2, -0.04, 2.75), 0.04, seg=6)
    f.tube(steel, "head", [(-0.12, 0.05, 2.42), (-0.14, 0.05, 2.5)], [0.09, 0.05], 8)
    # a barrel chest of bolted steel, a concrete belly
    f.fuse(steel, ["root", "chest"], [f.ball(steel, "chest", (0, 0.02, 1.2), (0.42, 0.3, 0.3)), f.ball(steel, "root", (0, 0.0, 0.88), (0.36, 0.3, 0.26)), f.ball(steel, "chest", (-0.42, 0, 1.3), 0.19), f.ball(steel, "chest", (0.42, 0, 1.3), 0.19)], 0.04, 5, 720)
    f.lathe(yel, "root", [(0.37, -0.05), (0.385, 0), (0.37, 0.06)], (0, 0, 0.98), seg=18, scale=(1, 0.82, 1)); f.box(black, "root", (0, -0.32, 0.98), (0.17, 0.05, 0.15), bevel=0.02)
    walkc, dont = f.mat("#f4fbff", "glow", 0.85), f.mat("#ff6a13", "glow", 0.95)
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("arm" + n, (s * 0.44, 0, 1.32), (s * 0.68, 0, 0.98), "chest"); f.bone("hand" + n, (s * 0.7, -0.02, 0.95), (s * 0.76, -0.2, 0.55), "arm" + n)
        f.tube(steel, ["arm" + n], [(s * 0.42, 0, 1.34), (s * 0.62, 0.03, 1.2), (s * 0.7, 0.0, 0.95)], [0.13, 0.1, 0.1], 9); f.ball(yel, "arm" + n, (s * 0.47, 0, 1.38), (0.19, 0.19, 0.15), seg=12, cut=-0.3)
        for i in range(3): f.tube(yel if i % 2 == 0 else black, "hand" + n, [(s * (0.7 + 0.015 * i), -0.02 - 0.05 * i, 0.95 - 0.09 * i), (s * (0.715 + 0.015 * i), -0.07 - 0.05 * i, 0.86 - 0.09 * i)], [0.1 + 0.02 * i, 0.12 + 0.02 * i], 9)
        # fists: pedestrian signal boxes. Left: don't walk. Right: walk.
        c = (s * 0.76, -0.22, 0.58); f.box(black, "hand" + n, c, (0.36, 0.34, 0.38), (-14, 0, 0), 0.05); f.box(f.mat("#0d0e12", "plastic"), "hand" + n, (c[0], c[1] - 0.172, c[2] + 0.04), (0.28, 0.02, 0.3), (-14, 0, 0), 0.01)
        fy = lambda z: c[1] - 0.195 + (z - 0.04) * -0.25
        if s < 0:
            f.box(dont, "hand" + n, (c[0], fy(-0.02), c[2] - 0.0), (0.13, 0.02, 0.11), (-14, 0, 0), 0.01)
            for k in range(4): f.box(dont, "hand" + n, (c[0] - 0.05 + k * 0.034, fy(0.1), c[2] + 0.11), (0.025, 0.02, 0.12), (-14, 0, 0), 0)
            f.box(dont, "hand" + n, (c[0] + 0.09, fy(0.02), c[2] + 0.04), (0.03, 0.02, 0.09), (-14, 25, 0), 0)
        else:
            f.ball(walkc, "hand" + n, (c[0], fy(0.14), c[2] + 0.145), (0.033, 0.015, 0.033), seg=8)
            for dx, dz, w, h, a in ((0, 0.05, 0.045, 0.12, 8), (-0.035, -0.055, 0.03, 0.13, 28), (0.035, -0.055, 0.03, 0.13, -24), (0.05, 0.06, 0.024, 0.1, -50), (-0.05, 0.05, 0.024, 0.1, 45)): f.box(walkc, "hand" + n, (c[0] + dx, fy(dz), c[2] + dz), (w, 0.02, h), (-14, a, 0), 0)
        f.bone("leg" + n, (s * 0.2, 0, 0.7), (s * 0.24, 0, 0.1), "root"); f.tube(steel, "leg" + n, [(s * 0.19, 0, 0.74), (s * 0.24, -0.04, 0.45), (s * 0.24, 0, 0.2)], [0.14, 0.11, 0.1], 9)
        f.fuse(conc, "leg" + n, [f.box(conc, "leg" + n, (s * 0.25, -0.06, 0.12), (0.34, 0.46, 0.24), bevel=0.05, taper=(0.75, 0.7))], 0.035, 2, 160, 0.03, 8); f.lathe(yel, "leg" + n, [(0.125, 0), (0.13, 0.03), (0.12, 0.06)], (s * 0.24, 0, 0.27), seg=10)

    def limbs(t, a): return {"legL": {"r": (a * sin(t), 0, 0), "l": (0, 0, 0.09 * max(0, cos(t)))}, "legR": {"r": (-a * sin(t), 0, 0), "l": (0, 0, 0.09 * max(0, -cos(t)))}, "armL": {"r": (-a * 0.8 * sin(t), 0, 0)}, "armR": {"r": (a * 0.8 * sin(t), 0, 0)}, "handL": {"r": (-8, 0, 0)}, "handR": {"r": (-8, 0, 0)}}
    idle = lambda t: {"chest": {"r": (2 * sin(t), 0, 0), "s": (1 + 0.015 * sin(t), 1 + 0.02 * sin(t), 1)}, "head": {"r": (3 * sin(t, 1, 0.2), 0, 12 * sin(t))}, "armL": {"r": (4 * sin(t), 6, 0)}, "armR": {"r": (4 * sin(t, 1, 0.1), -6, 0)}}
    walk = lambda t: {"root": {"l": (0.04 * sin(t), 0, 0.05 * abs(sin(t))), "r": (4, 5 * sin(t), 5 * sin(t))}, "head": {"r": (2 * sin(t, 2), -5 * sin(t), -4 * sin(t))}, **limbs(t, 28)}
    run = lambda t: {"root": {"l": (0, 0, 0.1 * abs(sin(t))), "r": (14, 4 * sin(t), 7 * sin(t))}, "head": {"r": (-8, 0, -6 * sin(t))}, **limbs(t, 44)}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-6 * k, 0, 0)}, "chest": {"r": (-14 * k, 0, 0)}, "head": {"r": (-10 * k, 0, 0), "s": 1 + 0.05 * max(0, k)}, "armL": {"r": (-125 * max(0, k) + 45 * min(0, k), 0, -10 * k)}, "armR": {"r": (-125 * max(0, k) + 45 * min(0, k), 0, 10 * k)}, "handL": {"r": (-20 * k, 0, 0)}, "handR": {"r": (-20 * k, 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


def hermit():
    """Hot-Dog Hermit: a crab that moved into a hot-dog cart. The rent was good."""
    f = K.Fig("hermit", 1.9)
    f.bone("root", (0, 0.1, 0.45), (0, 0, 0.7)); f.bone("cart", (0, 0.25, 0.6), (0, 0.25, 1.4), "root"); f.bone("umb", (0.12, 0.42, 1.2), (0.12, 0.42, 1.9), "cart")
    red, steel, white, crab, crabd = f.mat("#e6262e", "paint"), f.mat("#ccd3db", "chrome"), f.mat("#fff4e0", "paint"), f.mat("#ff7a33", "skin"), f.mat("#d9481c", "skin")
    yel, bun, saus = f.mat("#ffc61a", "food"), f.mat("#e2a35a", "food"), f.mat("#b5331f", "food")
    f.box(red, "cart", (0, 0.32, 0.84), (0.98, 0.78, 0.5), bevel=0.06, seg=2); f.box(steel, "cart", (0, 0.32, 1.11), (1.08, 0.88, 0.07), bevel=0.02); f.box(white, "cart", (0, 0.32, 0.76), (1.0, 0.8, 0.12), bevel=0.015)
    words(f, yel, "cart", "HOT DOGS", (0, 0.735, 0.92), 0.17, (90, 0, 180), 0.02)
    for s in (-1, 1): words(f, yel, "cart", "$2", (s * 0.5, 0.32, 0.93), 0.2, (90, 0, 90 * s), 0.02)
    for s in (-1, 1): f.lathe(f.mat("#1d1e24", "rubber"), "cart", [(0.17, -0.04), (0.25, -0.045), (0.27, 0), (0.25, 0.045), (0.17, 0.04)], (s * 0.56, 0.4, 0.47), (0, 90, 0), 16); f.lathe(steel, "cart", [(0, 0.05), (0.06, 0.04), (0.17, 0.02), (0.17, -0.02), (0, -0.05)], (s * 0.56, 0.4, 0.47), (0, 90, 0), 12)
    # the sign on top: a hot dog with a perfect squiggle
    f.tube(bun, "cart", [(-0.36, 0.13, 1.27), (-0.28, 0.13, 1.25), (0, 0.13, 1.24), (0.28, 0.13, 1.25), (0.36, 0.13, 1.27)], [0.07, 0.125, 0.135, 0.125, 0.07], 9); f.tube(saus, "cart", [(-0.5, 0.12, 1.38), (-0.44, 0.12, 1.34), (0, 0.12, 1.32), (0.44, 0.12, 1.34), (0.5, 0.12, 1.38)], [0.045, 0.085, 0.09, 0.085, 0.045], 9)
    f.tube(yel, "cart", [(-0.38 + 0.076 * i, 0.12 + 0.05 * (1 if i % 2 else -1), 1.425 - 0.012 * (5 - abs(i - 5))) for i in range(11)], 0.02, 5)
    f.tube(steel, "umb", [(0.12, 0.42, 1.1), (0.12, 0.42, 1.98)], 0.024, 6)
    for i in range(8):
        a0, a1 = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8; g = [[(0.12 + math.cos(a) * r * k, 0.42 + math.sin(a) * r * k, z) for a, k in ((a0, 1), ((a0 + a1) / 2, 0.97), (a1, 1))] for r, z in ((0.012, 2.02), (0.3, 1.94), (0.56, 1.78), (0.66, 1.62))]; f.sheet(red if i % 2 else white, "umb", g, 0.016)
    f.ball(yel, "umb", (0.12, 0.42, 2.04), 0.04, seg=8)
    # the crab
    f.fuse(crab, "root", [f.ball(crab, "root", (0, -0.16, 0.5), (0.46, 0.36, 0.25)), f.ball(crab, "root", (-0.24, -0.32, 0.52), 0.18), f.ball(crab, "root", (0.24, -0.32, 0.52), 0.18), f.ball(crab, "root", (0, -0.4, 0.46), (0.22, 0.14, 0.15))], 0.035, 6, 560, 0.02, 9)
    f.tube(f.mat("#5e0f18", "skin"), "root", [(-0.15, -0.5, 0.43), (-0.07, -0.545, 0.4), (0.07, -0.545, 0.4), (0.15, -0.5, 0.43)], [0.015, 0.04, 0.04, 0.015], 6); [f.lathe(white, "root", [(0.026, 0), (0, 0.07)], (x, -0.565, 0.425), (180, 0, 0), 5) for x in (-0.05, 0.05)]
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("eye" + n, (s * 0.17, -0.36, 0.66), (s * 0.22, -0.44, 0.95), "root"); f.tube(crab, "eye" + n, [(s * 0.17, -0.34, 0.62), (s * 0.19, -0.4, 0.8), (s * 0.21, -0.43, 0.93)], [0.055, 0.04, 0.045], 7); f.eye("eye" + n, (s * 0.215, -0.45, 1.0), 0.12, "#2f7bff", (s * 0.08, -1, 0), 0.42, lid=crabd, lidcut=0.25)
        f.bone("arm" + n, (s * 0.4, -0.3, 0.52), (s * 0.7, -0.55, 0.6), "root"); f.bone("claw" + n, (s * 0.72, -0.58, 0.64), (s * 0.66, -1.0, 0.85), "arm" + n); f.bone("pin" + n, (s * 0.76, -0.76, 0.72), (s * 0.74, -1.1, 0.8), "claw" + n)
        f.tube(crabd, "arm" + n, [(s * 0.36, -0.28, 0.5), (s * 0.62, -0.38, 0.52), (s * 0.73, -0.58, 0.63)], [0.09, 0.08, 0.09], 8); k = 1.15 if s > 0 else 0.92
        f.fuse(crab, "claw" + n, [f.ball(crab, "claw" + n, (s * 0.74, -0.74, 0.74), (0.17 * k, 0.21 * k, 0.17 * k)), f.ball(crab, "claw" + n, (s * 0.68, -0.96, 0.9), (0.09 * k, 0.17 * k, 0.09 * k), (25, 0, 0)), f.ball(crab, "claw" + n, (s * 0.64, -1.12, 0.88), (0.05 * k, 0.1 * k, 0.05 * k), (-10, 0, 0))], 0.03, 3, 300)
        f.fuse(crabd, "pin" + n, [f.ball(crabd, "pin" + n, (s * 0.8, -0.92, 0.7), (0.075 * k, 0.17 * k, 0.065 * k)), f.ball(crabd, "pin" + n, (s * 0.74, -1.08, 0.75), (0.045 * k, 0.09 * k, 0.04 * k), (30, 0, 0))], 0.025, 3, 160)
        for j in range(3): b = f"leg{n}{j}"; y = -0.18 + 0.24 * j; f.bone(b, (s * 0.38, y, 0.42), (s * 0.8, y, 0.05), "root"); f.tube(crabd, b, [(s * 0.34, y, 0.42), (s * 0.62, y - 0.06 + 0.06 * j, 0.5), (s * 0.8, y - 0.1 + 0.1 * j, 0.26), (s * 0.9, y - 0.13 + 0.13 * j, 0.02)], [0.065, 0.06, 0.045, 0.012], 6)

    def legs(t, a, k=1): return {f"leg{n}{j}": {"r": (0, (a * 0.5) * max(0, sin(t, k, 0.33 * j + 0.5 * (n == "R"))) * (1 if n == "L" else -1), a * sin(t, k, 0.33 * j + 0.5 * (n == "R") + 0.25))} for n in "LR" for j in range(3)}
    snap = lambda t, a=1: {"pinL": {"r": (18 * a * max(0, sin(t, 3)), 0, 0)}, "pinR": {"r": (18 * a * max(0, sin(t, 3, 0.4)), 0, 0)}}
    idle = lambda t: {"root": {"l": (0, 0, 0.02 * sin(t))}, "cart": {"r": (0, 1.5 * sin(t), 0)}, "umb": {"r": (3 * sin(t, 1, 0.2), 4 * sin(t), 0)}, "eyeL": {"r": (6 * sin(t, 2), 8 * sin(t), 0)}, "eyeR": {"r": (6 * sin(t, 2, 0.3), 8 * sin(t, 1, 0.2), 0)}, "armL": {"r": (6 * sin(t), 0, 0)}, "armR": {"r": (6 * sin(t, 1, 0.4), 0, 0)}, **snap(t)}
    walk = lambda t: {"root": {"l": (0, 0, 0.04 * abs(sin(t, 2))), "r": (0, 4 * sin(t), 0)}, "cart": {"r": (3 * sin(t, 2), -6 * sin(t), 0)}, "umb": {"r": (6 * sin(t, 2, 0.2), -9 * sin(t, 1, -0.1), 0)}, "eyeL": {"r": (8 * sin(t, 2), 0, 0)}, "eyeR": {"r": (8 * sin(t, 2, 0.2), 0, 0)}, **legs(t, 24, 2), **snap(t)}
    run = lambda t: {"root": {"l": (0, 0, 0.07 * abs(sin(t, 2))), "r": (6, 6 * sin(t), 0)}, "cart": {"r": (6 * sin(t, 2), -9 * sin(t), 0)}, "umb": {"r": (-12 + 8 * sin(t, 2, 0.2), -10 * sin(t, 1, -0.1), 0)}, "armL": {"r": (-28, 0, 0)}, "armR": {"r": (-28, 0, 0)}, **legs(t, 34, 2), **snap(t)}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-9 * k, 0, 0), "l": (0, 0.1 * k, 0.05 * k)}, "cart": {"r": (7 * k, 0, 0)}, "armL": {"r": (-45 * k, 0, 24 * k)}, "armR": {"r": (-45 * k, 0, -24 * k)}, "clawL": {"r": (-20 * k, 0, 0)}, "clawR": {"r": (-20 * k, 0, 0)}, "pinL": {"r": (34 * max(0, k), 0, 0)}, "pinR": {"r": (34 * max(0, k), 0, 0)}, "eyeL": {"r": (14 * k, 0, 0)}, "eyeR": {"r": (14 * k, 0, 0)}, "umb": {"r": (12 * k, 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


def plow():
    """Snowplough Rhino: comes out at the first snowflake, buries your car, does not apologise."""
    f = K.Fig("plow", 2.1)
    f.bone("root", (0, 0.3, 1.0), (0, 0.3, 1.5)); f.bone("chest", (0, -0.2, 1.1), (0, -0.7, 1.2), "root"); f.bone("head", (0, -0.72, 1.15), (0, -1.3, 0.8), "chest"); f.bone("tail", (0, 1.0, 1.1), (0, 1.3, 0.8), "root")
    ora, dk, steel, yel, blk = f.mat("#f26a12", "skin"), f.mat("#a93f0a", "skin"), f.mat("#8b949f", "metal"), f.mat("#ffc400", "paint"), f.mat("#1f2128", "paint")
    amber, snow = f.mat("#ffae1a", "glow", 1), f.mat("#f4f9ff", "paper")
    B = f.ball
    f.fuse(ora, ["root", "chest"], [B(ora, "root", (0, 0.55, 1.05), (0.52, 0.55, 0.5)), B(ora, "root", (0, 0.05, 1.15), (0.55, 0.55, 0.52)), B(ora, "chest", (0, -0.4, 1.2), (0.5, 0.42, 0.5)), B(ora, "chest", (-0.33, -0.35, 0.95), 0.27), B(ora, "chest", (0.33, -0.35, 0.95), 0.27), B(ora, "root", (-0.33, 0.7, 0.88), 0.28), B(ora, "root", (0.33, 0.7, 0.88), 0.28)], 0.05, 5, 1000, 0.035, 5)
    f.fuse(ora, "head", [B(ora, "head", (0, -0.82, 1.2), (0.33, 0.36, 0.33)), B(ora, "head", (0, -1.12, 1.0), (0.26, 0.34, 0.25)), B(ora, "head", (0, -1.36, 0.92), (0.22, 0.17, 0.2))], 0.04, 5, 560, 0.02, 6)
    # armour: road-works plates bolted on
    f.box(yel, "chest", (0, -0.3, 1.66), (0.72, 0.6, 0.08), (8, 0, 0), 0.03); f.box(yel, "root", (0, 0.42, 1.6), (0.76, 0.62, 0.08), (-6, 0, 0), 0.03)
    for i in range(4): f.box(blk, "root", (-0.27 + 0.18 * i, 0.42, 1.645), (0.07, 0.6, 0.012), (-6, 0, 28), 0); f.box(blk, "chest", (-0.27 + 0.18 * i, -0.3, 1.703), (0.07, 0.58, 0.012), (8, 0, 28), 0)
    for s in (-1, 1): f.lathe(blk, "chest", [(0.09, 0), (0.09, 0.05)], (s * 0.22, -0.3, 1.7), seg=10); f.lathe(amber, "chest", [(0.075, 0), (0.08, 0.1), (0.05, 0.16), (0, 0.17)], (s * 0.22, -0.3, 1.75), seg=10)
    for s in (-1, 1): f.tube(f.mat("#d7dde4", "chrome"), "root", [(s * 0.5, 0.1, 1.2), (s * 0.58, 0.14, 1.5), (s * 0.58, 0.2, 1.86), (s * 0.6, 0.28, 1.95)], [0.055, 0.055, 0.06, 0.05], 8)
    f.lathe(steel, "root", [(0.16, 0), (0.34, 0.3), (0.36, 0.34), (0.3, 0.34)], (0, 0.78, 1.48), seg=4, rot=(0, 0, 45)); f.ball(snow, "root", (0, 0.78, 1.8), (0.24, 0.24, 0.11), seg=10)
    # the horn, and the blade it pushes the street with
    f.tube(f.mat("#efe6d2", "skin"), "head", [(0, -1.3, 1.08), (0, -1.46, 1.28), (0, -1.5, 1.5), (0, -1.42, 1.72)], [0.115, 0.09, 0.06, 0.008], 9); f.tube(f.mat("#efe6d2", "skin"), "head", [(0, -1.05, 1.22), (0, -1.12, 1.36), (0, -1.09, 1.48)], [0.07, 0.045, 0.006], 7)
    f.bone("blade", (0, -1.35, 0.7), (0, -1.6, 0.4), "head"); W = 0.98
    blade = lambda q: (-1.42 - 0.2 * math.cos(q * math.pi * 0.75 + 0.35) * 0.5, 0.08 + 0.72 * q)
    f.sheet(steel, "blade", [[(x * W, blade(q / 6)[0] - 0.26 * (1 - x * x) + (0.1 if q == 6 else 0) - 0.1 * (q / 6) ** 2, blade(q / 6)[1]) for x in [i / 5 - 1 for i in range(11)]] for q in range(7)], 0.05)
    for i in range(8): x = (i - 3.5) / 4; f.box(yel if i % 2 else blk, "blade", (x * W, blade(0)[0] - 0.26 * (1 - x * x) - 0.02, 0.1), (0.25, 0.06, 0.13), (0, 0, 28 * x), 0.01)
    f.fuse(snow, "blade", [B(snow, "blade", (x, -1.84 + 0.2 * abs(x), z), r) for x, z, r in ((-0.6, 0.18, 0.2), (-0.25, 0.22, 0.25), (0.15, 0.17, 0.22), (0.5, 0.2, 0.24), (0.8, 0.12, 0.15), (0.0, 0.42, 0.14))], 0.045, 3, 320, 0.05, 6)
    for s in (-1, 1): f.tube(blk, "blade", [(s * 0.2, -1.1, 0.82), (s * 0.34, -1.36, 0.5)], 0.045, 6)
    for s in (-1, 1): f.eye("head", (s * 0.27, -1.0, 1.24), 0.1, "#ff2a1a", (s * 0.4, -1, 0), 0.4, "#ffe9b0", lid=dk, lidcut=0.05, lidrot=-24); f.lathe(dk, "head", [(0.04, 0), (0.1, 0.1), (0.07, 0.24), (0, 0.32)], (s * 0.25, -0.66, 1.42), (-10, 30 * s, 0), 7, (1, 0.45, 1)); f.ball(blk, "head", (s * 0.1, -1.51, 0.98), (0.035, 0.03, 0.025), seg=6)
    f.tube(dk, "tail", [(0, 1.02, 1.2), (0, 1.2, 1.05), (0, 1.26, 0.8)], [0.06, 0.035, 0.02], 6); f.ball(blk, "tail", (0, 1.27, 0.75), (0.05, 0.05, 0.09), seg=6)
    for s, n in ((-1, "L"), (1, "R")):
        for j, y in enumerate((-0.38, 0.72)):
            b = f"leg{n}{j}"; f.bone(b, (s * 0.34, y, 0.9), (s * 0.36, y, 0.1), "chest" if j == 0 else "root"); f.tube(ora, b, [(s * 0.33, y, 0.95), (s * 0.37, y, 0.6), (s * 0.37, y - 0.02, 0.32)], [0.24, 0.2, 0.17], 10)
            f.lathe(f.mat("#1a1b20", "rubber"), b, [(0.19, 0), (0.24, 0.04), (0.25, 0.14), (0.23, 0.26), (0.17, 0.32)], (s * 0.37, y - 0.03, 0), seg=12)   # snow tyres for shoes
            for k in range(3): f.lathe(f.mat("#d7dde4", "chrome"), b, [(0.05, 0), (0.05, 0.04), (0, 0.06)], (s * 0.37 + (k - 1) * 0.12, y - 0.24 + 0.03 * abs(k - 1), 0.07), (90, 0, 0), 6)

    def legs(t, a, g=0.25): return {f"leg{n}{j}": {"r": (a * sin(t, 1, 0.5 * (n == "R") + g * j), 0, 0), "l": (0, 0, 0.1 * max(0, cos(t, 1, 0.5 * (n == "R") + g * j)))} for n in "LR" for j in (0, 1)}
    idle = lambda t: {"chest": {"s": (1 + 0.02 * sin(t), 1, 1 + 0.02 * sin(t))}, "head": {"r": (4 * sin(t), 0, 6 * sin(t, 1, 0.3))}, "blade": {"r": (3 * sin(t, 2), 0, 0)}, "tail": {"r": (0, 24 * sin(t, 2), 0)}}
    walk = lambda t: {"root": {"l": (0, 0, 0.04 * abs(sin(t))), "r": (2 * sin(t, 2), 4 * sin(t), 0)}, "head": {"r": (4 * sin(t, 2, 0.2), -3 * sin(t), 0)}, "tail": {"r": (0, 26 * sin(t, 2), 0)}, **legs(t, 24)}
    run = lambda t: {"root": {"l": (0, 0, 0.13 * abs(sin(t))), "r": (7 * sin(t), 0, 0)}, "head": {"r": (10 - 8 * sin(t), 0, 0)}, "tail": {"r": (-40, 0, 0)}, **legs(t, 40, 0.42)}

    def atk(t): k = STRIKE(t); return {"root": {"r": (-9 * k, 0, 0), "l": (0, 0.16 * k, 0.05 * max(0, k))}, "chest": {"r": (-6 * k, 0, 0)}, "head": {"r": (-26 * k if k < 0 else 14 * k, 0, 0)}, "blade": {"r": (-20 * max(0, -k), 0, 0)}, "legL0": {"r": (-20 * k, 0, 0)}, "legR0": {"r": (14 * sin(t, 5) * max(0, k), 0, 0)}, "tail": {"r": (-40 * k, 0, 0)}}
    basics(f, "root", idle, walk, run, atk=atk)
    return f


SIZES = {}
MODELS = {k: v for k, v in list(globals().items()) if k in ("meter", "pothole", "jelly", "stairs", "squeeze", "stoplight", "hermit", "plow")}
if __name__ == "__main__":
    sys.modules["figment_models"] = sys.modules["__main__"]
    import figment_classics as FC  # noqa: E402
    MODELS.update(FC.MODELS); SIZES.update({k: 512 for k in FC.MODELS})
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    shots = None
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    outdir = os.path.abspath(ASSETS)
    if "--out" in a: i = a.index("--out"); outdir = a[i + 1]; del a[i:i + 2]
    for n in a or list(MODELS): MODELS[n]().finish(outdir, SIZES.get(n, 1024), shots)
