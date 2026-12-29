"""What hands hold (2026-12-28, the user: "better and more detailed versions of pretty much all low poly assets"): the silly weapons, the
off-hand shields, what is shot, the jetpack, the fire extinguisher, what passers-by carry. Modelled here in code (toy_kit.py), no outside models.

    python -I tools/slots.py blender tools/models_hand.py -- [hand] [gear] [crowd] [only=h_rake,h_cup]

Writes theme/assets/mod-hand.glb (weapons), mod-gear.glb (noodle, straw, plunger, shields, shots, jetpack, extinguisher), mod-crowd.glb (street things, passers-by); raise their
numbers in PACKS (cft-world.js) after a run. only= writes just those into <pack>-try.glb, to see the numbers quickly.
The axes are the game's: -z forward, y up, the grip at 0; lengths and origins are those of the stand-ins in cft-world.js (W.propMesh, W.shieldMesh),
cft-chaos.js (projMesh, jetMesh) and cft-crowd.js (MAKE): reach, muzzle flash and hand poses count on them. White parts of class 1 take a colour.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402
from toy_kit import P, Face, TAU, fit, grad, hx, mix, noise, pack, smooth, sst, worn  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(os.path.dirname(HERE), "theme", "assets")
W, INK, RUB, STEEL, STEEL2, CARD, TAPE = 0xffffff, 0x1f1a3d, 0x2b2540, 0xc3cad2, 0x7f8893, 0xc99a60, 0xaab0b8
RED, YEL, GRN, BLU, PNK, ORG, VIO, TEA = 0xe23c30, 0xf7b916, 0x2fb457, 0x2f9fe8, 0xf0508a, 0xf27a1e, 0x8a4fe0, 0x35b9a8
R90, L90, TOP, FRONT = (0, 90, 0), (0, -90, 0), (-90, 0, 0), (0, 180, 0)
SIDES = ((1, R90), (-1, L90))


# ------------------------------------------------------------------ parts several of them share
def grip(p, col, y0=0.05, y1=-0.13, z=0.0, trig=0xffc21f, dark=0.6, w=0.036):
    """A fat toy pistol grip through the fist (0): finger waves, a butt plate, a big round trigger in its guard."""
    d = mix(col, 0x000000, 1 - dark)
    pts = [(0, y0, z - 0.012), (0, 0.0, z), (0, -0.05, z + 0.012), (0, y1, z + 0.034)]
    p.tube(pts, lambda t: w * (1 + 0.09 * math.sin(t * 19)), grad(col, d, 1, 0.02, y1), 9, 10, n=9, flat=1.25, up=(0, 0, 1))
    p.rbox((w * 2.1, 0.022, w * 2.75), 0.01, d, 9, (0, y1 - 0.004, z + 0.036), (14, 0, 0), s=0)
    p.tube([(0, 0.02, z - 0.045), (0, -0.045, z - 0.06), (0, -0.062, z - 0.1), (0, -0.04, z - 0.135), (0, 0.03, z - 0.14)], 0.009, d, 9, 6, n=9)
    p.tube([(0, 0.03, z - 0.082), (0, -0.01, z - 0.074), (0, -0.035, z - 0.088)], [0.014, 0.012, 0.01], trig, 9, 7)


def fore(p, col, y, z, r=0.034, l=0.13, k=9):
    """The front hand's handle: a ribbed knob hanging under the barrel."""
    p.lathe([(r * 0.7, 0), (r * 0.8, -l * 0.18), (r * 1.1, -l * 0.3), (r * 0.95, -l * 0.45), (r * 1.15, -l * 0.6), (r * 1.0, -l * 0.74), (r * 1.15, -l * 0.9), (r * 0.7, -l)], col, k, 10, "y", (0, y, z), crease=80)


def band(p, r, z, w, col, k=3, y=0.0, x=0.0, seg=16, t=0.006, bolt=True):
    """A hose clamp round a barrel."""
    p.lathe([(r, z - w / 2), (r + t, z - w / 2), (r + t, z + w / 2), (r, z + w / 2)], col, k, seg, "z", (x, y, 0), crease=40)
    if bolt: p.rbox((0.022, 0.018, w * 1.1), 0.004, col, k, (x + r * 0.72, y + r * 0.8, z), (0, 0, -42), s=0)


def eye(p, at, r, look=(0, 0, -1), pup=0.5, lid=None, white=0xfffdf5):
    """A round eye: its pole looks at `look`, the pupil is the tip of it, a glint on top."""
    d = Vector(look).normalized(); e = d.to_track_quat("Z", "Y").to_euler(); rot = [math.degrees(a) for a in e]
    a = 1.15 * pup; pr = [(r * math.sin(t), r * math.cos(t)) for t in (0, a * 0.99, a, 0.95, 1.5, 2.2, math.pi)]
    p.lathe(pr, Face(lambda x, y, z: 0x17141f if z > r * math.cos(a * 0.98) else white), 5, 11, at=at, rot=rot, crease=180)
    s = (d + Vector((0.3, 0.45, 0))).normalized(); p.ball([at[i] + s[i] * r * 0.93 for i in range(3)], r * 0.17, W, 5, 5, 4)


# ------------------------------------------------------------------ the weapons
def blower():
    """A garden leaf blower: fan housing with a grille, pull cord, fuel cap, a taped tube, and the leaves it has met."""
    p = P("h_blower"); O, D = 0xf5921b, 0x2c2f36
    q = p.inside((0, -0.135, -0.13))
    q.lathe([(0.10, -0.095), (0.128, -0.085), (0.142, -0.055), (0.146, 0), (0.142, 0.055), (0.128, 0.085), (0.10, 0.095)], grad(0xffa52b, 0xd9700f, 1, 0.12, -0.14), 9, 22, "x")
    q.lathe([(0.149, -0.012), (0.153, -0.008), (0.153, 0.008), (0.149, 0.012)], D, 9, 22, "x")
    for s, rot in SIDES:   # the grilles: a dark well, a hub, ribs in two rings
        g = q.inside((s * 0.095, 0, 0), rot)
        g.disc(0.094, 0x15161a, 0, (0, 0, 0.0), None, 18)
        g.ring(0.095, 0.009, D, 9, 18, 6); g.ring(0.058, 0.0055, D, 9, 14, 4, (0, 0, 0.004))
        for i in range(8):
            a = i / 8 * TAU; g.tube([(math.cos(a) * 0.02, math.sin(a) * 0.02, 0.006), (math.cos(a + 0.35) * 0.06, math.sin(a + 0.35) * 0.06, 0.008), (math.cos(a + 0.5) * 0.094, math.sin(a + 0.5) * 0.094, 0.003)], 0.0055, D, 9, 4, ends=False)
        g.lathe([(0.026, 0), (0.026, 0.012), (0.016, 0.018)], RED if s > 0 else D, 9, 10)
    # the engine block at the back, its muffler, the fuel cap and the cord nobody can start it with
    q.rbox((0.15, 0.17, 0.12), 0.028, D, 9, (0, 0.0, 0.135))
    for i in range(4): q.rbox((0.158, 0.012, 0.09), 0.004, 0x474c56, 3, (0, -0.045 + i * 0.03, 0.142), s=0)
    q.lathe([(0.03, 0), (0.034, 0.008), (0.034, 0.026), (0.026, 0.032)], RED, 9, 10, "y", (0.03, 0.085, 0.15), crease=40)
    q.lathe([(0.024, 0), (0.024, 0.05), (0.015, 0.05), (0.015, 0.03)], STEEL2, 3, 10, "z", (-0.04, -0.03, 0.19))
    q.tube([(0.072, 0.06, 0.13), (0.1, 0.03, 0.15), (0.1, -0.04, 0.18), (0.085, -0.1, 0.17)], 0.0055, 0xf4efe2, 6, 5, n=7)
    q.tube([(0.085, -0.108, 0.135), (0.085, -0.108, 0.205)], 0.013, D, 9, 7)
    # the handle through the fist, with its throttle
    p.tube([(0, -0.02, -0.215), (0, 0.012, -0.175), (0, 0.02, -0.1), (0, 0.006, -0.02), (0, -0.004, 0.045), (0, -0.05, 0.085), (0, -0.1, 0.09)], [0.026, 0.025, 0.022, 0.024, 0.024, 0.024, 0.026], grad(0x3a3e47, 0x22242a, 1, 0.03, -0.08), 9, 10, n=13)
    for i in range(4): p.ring(0.0245, 0.004, 0x1a1b20, 9, 10, 4, (0, 0.012 - i * 0.004, -0.06 + i * 0.022))
    p.rbox((0.018, 0.026, 0.05), 0.007, RED, 9, (0, -0.012, -0.09), (12, 0, 0), s=0)
    # the tube: ribbed root, an orange collar, two lengths with a taped joint, a flat duck's bill of a nozzle
    axis = lambda z: -0.115 + (-0.2 - z) * 0.085
    q = p.inside((0, -0.115, -0.2), (5, 0, 0))
    q.lathe([(0.088, 0.03), (0.09, -0.03), (0.082, -0.05), (0.088, -0.062), (0.079, -0.076), (0.085, -0.09), (0.077, -0.104), (0.082, -0.118), (0.075, -0.135)], D, 9, 16, crease=30)
    q.lathe([(0.086, -0.125), (0.09, -0.135), (0.09, -0.165), (0.084, -0.172)], O, 9, 16)
    q.lathe([(0.076, -0.15), (0.074, -0.42), (0.072, -0.62)], grad(0x3b3f48, 0x23262c, 1, 0.07, -0.07), 9, 16)
    q.lathe([(0.0775, -0.48), (0.078, -0.51), (0.0775, -0.54)], Face(lambda x, y, z: 0xb9bfc7 if noise(x, y, z, 30) > -0.2 else 0x9aa1ab), 6, 14, crease=20)
    q.patch(0.05, 0.034, 0xb9bfc7, 6, (0.0, 0, -0.528), R90, cyl=0.078, off=0.003)
    q.lathe([(0.072, -0.6), (0.078, -0.62), (0.074, -0.64), (0.07, -0.76), (0.07, -0.895), (0.061, -0.9), (0.06, -0.72)], grad(0x3b3f48, 0x23262c, 1, 0.07, -0.07), 9, 16, warp=lambda x, y, z: (x * (1 + 0.5 * sst(-0.64, -0.88, z)), y * (1 - 0.42 * sst(-0.64, -0.88, z)), z))
    for s, rot in SIDES: q.text("WHOOSH", 0.058, 0xffc21f, 9, (0, 0, -0.32), rot, cyl=0.0765)
    # leaves: one on the bill, one under the tape, one in the grille
    lf = [(0, -0.05), (0.022, -0.028), (0.04, -0.03), (0.034, -0.004), (0.05, 0.016), (0.026, 0.018), (0.016, 0.042), (0, 0.062), (-0.016, 0.042), (-0.026, 0.018), (-0.05, 0.016), (-0.034, -0.004), (-0.04, -0.03), (-0.022, -0.028)]
    for at, rot, c in (((0.03, 0.045, -0.8), (-80, 20, 30), 0xe0572a), ((-0.074, 0.02, -0.51), (0, -84, 70), 0xf0a52a), ((0.108, -0.17, -0.06), (8, 80, 120), 0x8fae35)):
        g = (q if at[2] < -0.3 else p).inside(at, rot); g.slab(lf, 0.0025, c, 8, warp=lambda x, y, z: (x, y, z + abs(x) * 0.35 - y * y * 2.5)); g.tube([(0, -0.05, 0.002), (0.004, -0.075, 0.0), (0.012, -0.09, 0.004)], 0.003, 0x7a4a22, 8, 4)
    return p


def rake():
    """A fan rake for leaves: springy tines, a green enamel head, tape where it broke once, three leaves it would not let go of."""
    p = P("h_rake")
    p.lathe([(0.012, 0.012), (0.021, 0.004), (0.0235, -0.03), (0.021, -0.3), (0.0225, -0.7), (0.02, -1.1), (0.0215, -1.36)], lambda x, y, z: mix(mix(0xc68a4a, 0x96602c, 0.5 + 0.5 * math.sin(z * 9 + math.atan2(y, x) * 2)), 0xe0b27a, sst(-0.24, -0.05, z) * 0.6), 10, 10)
    p.lathe([(0.0255, 0.006), (0.027, 0), (0.027, -0.05), (0.0245, -0.06)], RED, 9, 10)
    p.ring(0.03, 0.003, 0xe9e0c8, 6, 12, 4, (0, -0.045, 0.004), ax="x")
    for z in (-0.86, -0.89, -0.92): p.lathe([(0.0245, z + 0.018), (0.0262, z), (0.0245, z - 0.018)], 0xb9bfc7, 6, 10, rot=(0, 0, z * 900))
    G = 0x2f9a50
    p.lathe([(0.026, -1.26), (0.029, -1.27), (0.029, -1.35), (0.024, -1.4)], mix(G, 0, 0.25), 1, 10); p.screw((0, 0.028, -1.3), TOP, 0.008)
    n, tip = 13, []
    for i in range(n):
        u = (i / (n - 1) - 0.5) * 2; X = u * 0.288
        pts = [(u * 0.016, 0.004, -1.37), (X * 0.42, 0.012, -1.5), (X * 0.86, 0.006, -1.63 + 0.02 * u * u), (X, -0.012, -1.695 + 0.05 * u * u), (X * 1.02, -0.06, -1.722 + 0.055 * u * u), (X * 1.02, -0.15, -1.708 + 0.055 * u * u)]
        p.tube(pts, [0.008, 0.0075, 0.007, 0.0068, 0.006, 0.0045], lambda x, y, z: mix(mix(G, 0x1d6e38, sst(-1.4, -1.6, z)), 0xc9ced4, sst(-0.05, -0.12, y)), 1, 5, ends=False, up=(0, 1, 0), flat=0.7); tip.append(pts)
    for t, r in ((-1.505, 0.128), (-1.615, 0.228)):
        p.tube([(u * r, 0.021 - 0.006 * u * u, t + 0.02 * u * u) for u in (-1, -0.5, 0, 0.5, 1)], 0.0085, mix(G, W, 0.18), 1, 6, up=(0, 1, 0), flat=0.6)
    lf = [(0, -0.05), (0.022, -0.028), (0.04, -0.03), (0.034, -0.004), (0.05, 0.016), (0.026, 0.018), (0.016, 0.042), (0, 0.062), (-0.016, 0.042), (-0.026, 0.018), (-0.05, 0.016), (-0.034, -0.004), (-0.04, -0.03), (-0.022, -0.028)]
    for at, rot, c in (((-0.17, 0.03, -1.6), (-75, 15, 40), 0xe0572a), ((0.12, -0.1, -1.715), (0, 170, 20), 0xf0a52a), ((0.02, 0.03, -1.55), (-100, -12, 160), 0xb5402a), ((0.23, -0.08, -1.69), (20, 200, 80), 0xd9822b)):
        p.inside(at, rot).slab(lf, 0.0025, c, 8, warp=lambda x, y, z: (x, y, z + abs(x) * 0.4 - y * y * 3))
    p.tube([(-0.02, -0.15, -1.71), (0.05, -0.155, -1.72), (0.09, -0.13, -1.7), (0.05, -0.145, -1.68)], 0.0075, lambda x, y, z: 0xe08a86, 5, 6, n=8)   # a worm, surprised
    return p


def tether():
    """A tetherball on its rope, wound round your hand; the ball has seen things."""
    p = P("h_tether"); c, R = (0, 0, -1.28), 0.15
    line = lambda t: (0.012 * math.sin(t * 7), -0.02 * math.sin(t * math.pi) + 0.006 * math.sin(t * 9), 0.0 - t * 1.13)
    for s in range(3):   # three strands, twisted
        p.tube([(lambda q, a: (q[0] + math.cos(a) * 0.0085, q[1] + math.sin(a) * 0.0085, q[2]))(line(j / 34), j * 0.95 + s * TAU / 3) for j in range(35)], 0.0098, (0xf1e8d2, 0xe3d3b0, 0xf6efe0)[s], 6, 5)
    p.tube([(0, 0.03, 0.02), (0, -0.01, 0.045), (0, -0.05, 0.02), (0, -0.045, -0.04), (0, 0.0, -0.055), (0, 0.032, -0.025)], 0.0125, 0xefe4ca, 6, 7, n=16, closed=True)   # the loop in your fist
    for i in range(4): p.ring(0.021, 0.0075, RED, 6, 10, 5, (0, -0.004, -0.07 - i * 0.014), (10, 0, 0))
    p.tube([(0.01, -0.02, -0.07), (0.03, -0.06, -0.06), (0.02, -0.1, -0.075)], [0.008, 0.007, 0.011], 0xf1e8d2, 6, 5, n=6)   # the loose end
    # the ball: eight panels, dark seams, a scuffed face
    def pan(x, y, z):
        a = math.atan2(y, x) / TAU * 8 % 1; e = min(a, 1 - a)
        base = mix(0xffcf2a, 0xf59a12, sst(0.6, -1, y)); return mix(base, 0xd98a10, 0.5 * sst(0.2, 0.9, noise(x, y, z, 3)))
    p.ball(c, R, pan, 9, 24, 14, ax="z")
    for i in range(4):
        a = i * math.pi / 4 + 0.2; p.ring(R * 1.001, 0.0042, 0x5b3a12, 9, 28, 4, c, (0, 0, math.degrees(a)), ax="x", flat=0.6)
    p.lathe([(0.03, 0), (0.03, -0.012), (0.014, -0.02), (0.012, -0.03)], STEEL2, 3, 10, at=(0, 0, -1.105), rot=(180, 0, 0)); p.ring(0.02, 0.006, STEEL, 3, 12, 5, (0, 0, -1.125), ax="x")
    q = p.inside(c, (24, 0, 0))   # the face looks up and back at you
    f = lambda a, b, r=R: (math.sin(a) * math.cos(b) * r, math.sin(b) * r, -math.cos(a) * math.cos(b) * r)
    for g in (p.inside(c, (52, 180, 0)),):
        for s in (-1, 1):
            g.ball((s * 0.05, 0.035, -0.132), (0.034, 0.038, 0.022), 0xfffdf5, 5, 12, 8); g.ball((s * 0.043, 0.028, -0.152), (0.014, 0.017, 0.008), 0x17141f, 5, 8, 6)
            g.tube([(s * 0.018, 0.062, -0.143), (s * 0.05, 0.082, -0.131), (s * 0.092, 0.092, -0.107)], [0.007, 0.0085, 0.005], 0x3a2208, 9, 6)
        g.tube([(-0.05, -0.05, -0.138), (-0.02, -0.035, -0.149), (0.02, -0.036, -0.149), (0.052, -0.055, -0.135)], 0.0065, 0x3a2208, 9, 6, n=7)
        for a in (35, -35): g.rbox((0.075, 0.022, 0.004), 0.002, 0xf0c9a0, 6, (0.092, -0.012, -0.12), (0, -40, a), s=0)   # a plaster
    return p


def bubble():
    """The bubble blaster is a small pink whale; the soap hangs under its chin and a bubble is always on the way out."""
    p = P("h_bubble"); K, D = 0xf4609a, 0xc93a74
    grip(p, TEA, 0.06, -0.125, trig=YEL)
    prof = smooth([(0.03, 0.055, 0), (0.07, 0.02, 0), (0.104, -0.08, 0), (0.112, -0.2, 0), (0.1, -0.32, 0), (0.078, -0.41, 0)], 10)
    p.lathe([(v.x, v.y) for v in prof] + [(0.07, -0.425)], lambda x, y, z: mix(mix(K, D, sst(0.08, -0.02, y) * 0.35), 0xffd9e6, sst(-0.035, -0.06, y)), 9, 20, at=(0, 0.095, 0), scale=(0.95, 0.92, 1))
    for i in range(4): p.tube([(math.sin(a) * 0.1, 0.095 - math.cos(a) * 0.099, -0.13 - i * 0.05 - 0.02 * abs(a)) for a in (-0.7, -0.35, 0, 0.35, 0.7)], 0.0035, 0xe79ab8, 9, 4)   # belly grooves
    p.tube([(0, 0.105, 0.03), (0, 0.15, 0.085), (0, 0.205, 0.105)], [0.032, 0.022, 0.018], K, 9, 8, n=5)   # the tail, up behind
    for s in (-1, 1):
        p.slab([(0, 0), (s * 0.03, 0.03), (s * 0.08, 0.05), (s * 0.095, 0.035), (s * 0.075, 0.0), (s * 0.035, -0.02)], 0.011, K, 9, (0, 0.205, 0.105), (-20, 0, 0), 0.006, n=12)
        p.slab([(0, 0.02), (0.05, 0.015), (0.095, -0.02), (0.085, -0.045), (0.04, -0.045), (0, -0.03)], 0.01, D, 9, (s * 0.092, 0.06, -0.17), (0, 0 if s > 0 else 180, -25 * 1), 0.006, n=12)
        eye(p, (s * 0.078, 0.135, -0.315), 0.027, (s * 0.8, 0.25, -0.6))
        p.tube([(s * 0.066, 0.063, -0.4), (s * 0.088, 0.066, -0.35), (s * 0.103, 0.085, -0.3)], 0.0045, 0x8c1f4c, 9, 5, n=5)   # a smile
        p.disc(0.016, 0xff9dbf, 9, (s * 0.1005, 0.098, -0.275), (0, s * 80, 0), 10)
    p.lathe([(0.02, 0), (0.026, 0.02), (0.018, 0.028), (0.014, 0.02)], D, 9, 10, "y", (0, 0.192, -0.2))
    for i, (x, y, r) in enumerate(((0.0, 0.235, 0.012), (0.014, 0.262, 0.016), (-0.012, 0.29, 0.01))): p.ball((x, y, -0.2 + i * 0.006), r, 0xcdf3ff, 5, 8, 6)   # the spout blows too
    # the soap bottle with its label
    p.lathe([(0.03, 0.03), (0.032, 0.0), (0.03, -0.012), (0.052, -0.03), (0.056, -0.05), (0.056, -0.13), (0.048, -0.142)], lambda x, y, z: mix(0x5fd6e6, 0x1f9dc4, sst(-0.05, -0.12, y)), 5, 14, "y", (0, -0.012, -0.27))
    p.lathe([(0.036, 0.012), (0.038, 0.008), (0.038, -0.01), (0.036, -0.014)], YEL, 9, 12, "y", (0, -0.012, -0.27), crease=30)
    for s, rot in SIDES: p.patch(0.075, 0.05, W, 9, (0, -0.1, -0.27), rot, nx=5, cylx=0.0565); p.text("SOAP", 0.03, 0x1f6fb4, 9, (0, -0.1, -0.27), rot, cylx=0.0565, off=0.004)
    # the wand: a flower ring, the film in it, the next bubble
    p.lathe([(0.07, -0.41), (0.085, -0.42), (0.085, -0.435), (0.07, -0.44), (0.06, -0.43)], YEL, 9, 18, at=(0, 0.095, 0))
    p.tube([(math.cos(a) * (0.088 + 0.013 * math.cos(a * 8)), 0.095 + math.sin(a) * (0.088 + 0.013 * math.cos(a * 8)), -0.455) for a in [i / 48 * TAU for i in range(48)]], 0.0085, 0xffd23f, 9, 5, closed=True)
    film = lambda x, y, z: mix(mix(0x86d8f4, 0xe79adf, 0.5 + 0.5 * math.sin(x * 34 + y * 22)), 0xf2dc8a, 0.8 * sst(0.3, 1.0, math.sin(x * 21 - y * 30 + 1)))
    p.ball((0, 0.095, -0.5), (0.072, 0.072, 0.08), film, 5, 16, 10)
    p.ball((0.075, 0.165, -0.505), 0.026, film, 5, 10, 7); p.ball((-0.07, 0.03, -0.525), 0.02, film, 5, 9, 6)
    p.sheet([(-0.012, -0.03), (0.0, -0.012), (0.004, 0.012), (0.0, 0.03), (0.012, 0.012), (0.012, -0.012)], W, 5, (-0.035, 0.135, -0.545), (25, 200, 30))
    return p


def launcher():
    """The water balloon launcher: a green pump tube with a funnel mouth, three balloons in the rack, a tank that sloshes."""
    p = P("h_launcher"); G, Y = 0.115, 0.115
    grip(p, 0x3d2f78, 0.05, -0.13, trig=ORG)
    p.lathe([(0.06, 0.055), (0.078, 0.045), (0.082, 0.02), (0.08, -0.55), (0.072, -0.56)], lambda x, y, z: mix(0x3ec46a, 0x1c8a45, sst(0.05, -0.08, y)), 9, 18, at=(0, Y, 0))
    for z in (-0.12, -0.52): band(p, 0.081, z, 0.03, YEL, 9, Y, seg=18, t=0.007, bolt=False)
    p.lathe([(0.03, 0.09), (0.05, 0.085), (0.06, 0.05), (0.06, 0.04)], YEL, 9, 14, at=(0, Y, 0))
    # the funnel and its balloon (0.13 wide, the front at -0.91)
    p.lathe([(0.08, -0.53), (0.084, -0.58), (0.104, -0.66), (0.127, -0.715), (0.135, -0.72), (0.135, -0.735), (0.124, -0.735), (0.1, -0.68)], lambda x, y, z: mix(0xffce2e, 0xf09a12, sst(0.08, -0.1, y)), 9, 20, at=(0, Y, 0))
    b = lambda x, y, z: mix(0x49b8f6, 0x1f78cf, sst(0.3, -0.9, y))
    p.ball((0, Y, -0.785), (0.118, 0.118, 0.126), b, 5, 18, 12, ax="z")
    p.sheet([(-0.03, -0.01), (-0.018, 0.018), (0.01, 0.034), (0.034, 0.03), (0.012, 0.018), (-0.006, 0.0), (-0.014, -0.016)], W, 5, (0.0, 0.192, -0.86), (-52, 0, 20), n=14)
    for x, y, z in ((0.105, 0.07, -0.815), (0.09, 0.05, -0.845), (-0.1, 0.06, -0.83)): p.ball((x, y, z), (0.008, 0.014, 0.008), 0xbfe9ff, 5, 6, 5)   # it sweats
    # the pump: a sliding sleeve for the left hand, its rod
    p.tube([(0, Y - 0.1, -0.18), (0, Y - 0.1, -0.52)], 0.012, STEEL, 3, 8)
    p.lathe([(0.034, -0.3)] + [(0.042 - 0.006 * (i % 2), -0.31 - i * 0.02) for i in range(9)] + [(0.034, -0.49)], ORG, 9, 12, at=(0, Y - 0.1, 0), crease=70)
    for z in (-0.2, -0.515): p.rbox((0.03, 0.04, 0.02), 0.006, 0x1c8a45, 9, (0, Y - 0.092, z), s=0)
    # the tank on the right, with a gauge line, its hose
    q = p.inside((0.105, Y + 0.012, -0.3), None)
    q.lathe([(0.02, 0.12), (0.034, 0.105), (0.04, 0.08), (0.04, -0.08), (0.034, -0.105), (0.02, -0.12)], lambda x, y, z: 0xd9f4ff if y > 0.012 else 0x36a9ea, 5, 12)
    for z in (0.07, -0.07): q.ring(0.041, 0.005, W, 9, 12, 5, (0, 0, z))
    q.tube([(0, 0, 0.12), (0, 0.0, 0.17), (-0.02, -0.02, 0.22), (-0.06, -0.03, 0.25)], 0.009, 0x33373f, 9, 6, n=8)
    # the rack with the next three
    p.rbox((0.05, 0.02, 0.29), 0.008, 0x3d2f78, 9, (0, Y + 0.085, -0.31), s=0)
    for i, c in enumerate((PNK, YEL, VIO)):
        z = -0.21 - i * 0.1
        p.ball((0, Y + 0.143, z), (0.046, 0.052, 0.046), grad(mix(c, W, 0.25), mix(c, 0, 0.2), 1, 0.7, -0.8), 5, 12, 8)
        p.lathe([(0.004, 0), (0.014, 0.012), (0.01, 0.014)], c, 9, 6, "y", (0, Y + 0.192, z)); p.disc(0.009, W, 5, (0.014, Y + 0.176, z + 0.034), (-35, 15, 0), 7, 0.014)
        for s in (-1, 1): p.tube([(s * 0.024, Y + 0.09, z), (s * 0.042, Y + 0.112, z)], 0.006, 0x3d2f78, 9, 5)
    p.patch(0.25, 0.07, W, 9, (0, Y, -0.36), L90, ny=3, cyl=0.0805); p.text("SPLOOSH", 0.056, BLU, 9, (0, Y, -0.36), L90, cyl=0.0805, off=0.004)
    return p


def cannon():
    """The T-shirt cannon of a very small stadium: a chrome air bottle, a gauge, rolled shirts on top and one in the mouth."""
    p = P("h_cannon"); Y, R = 0.125, 0.115
    grip(p, 0x2f3442, 0.05, -0.14, trig=YEL)
    p.lathe([(0.07, 0.1), (0.1, 0.09), (0.112, 0.06), (R, 0.03), (R, -0.8)], lambda x, y, z: mix(0xef4a3a, 0xa81f1c, sst(0.05, -0.11, y)), 1, 20, at=(0, Y, 0))
    p.lathe([(R, -0.79), (0.132, -0.8), (0.138, -0.82), (0.138, -0.9), (0.132, -0.92), (0.112, -0.925), (0.1, -0.91), (0.1, -0.8)], lambda x, y, z: mix(0xffc824, 0xe8930f, sst(0.05, -0.13, y)), 9, 22, at=(0, Y, 0))
    for z in (0.0, -0.62): band(p, R, z, 0.035, STEEL, 3, Y, seg=20)
    # a shirt in the mouth: a rolled bun with its spiral, a rubber band
    p.lathe([(0.094, -0.82), (0.095, -0.925), (0.085, -0.94)], W, 6, 18, at=(0, Y, 0))
    sp = [(math.cos(t) * (0.012 + 0.0115 * t), Y + math.sin(t) * (0.012 + 0.0115 * t), -0.94) for t in [i * 0.42 for i in range(17)]]
    p.tube(sp, 0.0055, 0x9fc4ea, 6, 4)
    # the rack: three rolled shirts, tied
    p.rbox((0.17, 0.018, 0.34), 0.008, 0x2f3442, 9, (0, Y + R + 0.002, -0.33), s=0)
    for i, (x, y, c) in enumerate(((-0.05, 0.05, BLU), (0.05, 0.05, GRN), (0, 0.13, PNK))):
        q = p.inside((x, Y + R + y - 0.004, -0.33))
        q.lathe([(0.036, 0.15), (0.046, 0.142), (0.047, 0.07), (0.043, 0.0), (0.047, -0.07), (0.046, -0.142), (0.036, -0.15)], grad(mix(c, W, 0.15), mix(c, 0, 0.25), 1, 0.04, -0.045), 6, 12)
        q.ring(0.0435, 0.005, YEL, 9, 12, 5)
        for s in (-1, 1): q.tube([(math.cos(t) * (0.004 + 0.0052 * t), math.sin(t) * (0.004 + 0.0052 * t), s * 0.15) for t in [j * 0.9 for j in range(7)]], 0.004, mix(c, W, 0.6), 6, 3, ends=False)
    p.tube([(-0.105, Y + R + 0.01, -0.24), (-0.09, Y + R + 0.12, -0.24), (0, Y + R + 0.182, -0.24), (0.09, Y + R + 0.12, -0.24), (0.105, Y + R + 0.01, -0.24)], 0.009, 0x2f3442, 6, 4, n=11, flat=0.4, up=(0, 0, 1))
    # the air bottle underneath, brass neck, a hose, the gauge deep in the red
    q = p.inside((0, Y - R - 0.05, -0.42))
    q.lathe([(0.02, 0.17), (0.022, 0.13), (0.045, 0.1), (0.052, 0.07), (0.052, -0.13), (0.043, -0.165), (0.02, -0.178)], grad(0xe6ecf2, 0x8b95a1, 1, 0.05, -0.05), 3, 14)
    q.lathe([(0.026, 0.13), (0.026, 0.17), (0.018, 0.18)], 0xd9a032, 1, 8, crease=30); q.ring(0.053, 0.004, GRN, 9, 14, 4, (0, 0, 0.03)); q.ring(0.053, 0.004, GRN, 9, 14, 4, (0, 0, 0.012))
    q.tube([(0, 0, 0.17), (0, -0.01, 0.21), (0.06, 0.03, 0.23), (0.1, 0.09, 0.2)], 0.01, 0x33373f, 9, 6, n=9)
    for z in (0.05, -0.1): q.tube([(0.05, 0.075, z), (0.058, 0.0, z), (0, -0.057, z), (-0.058, 0.0, z), (-0.05, 0.075, z)], 0.008, 0x33373f, 3, 4, n=11, flat=0.4, up=(0, 0, 1))
    g = p.inside((-0.05, Y + 0.115, 0.045), (-40, -14, 0))   # the gauge tilts back towards you
    g.lathe([(0.036, -0.02), (0.042, -0.014), (0.042, 0.012), (0.036, 0.016), (0.034, 0.008)], STEEL, 3, 14, crease=40); g.disc(0.035, 0xfffaf0, 9, (0, 0, 0.008), None, 14)
    g.sheet([(math.cos(a) * r, math.sin(a) * r) for a, r in ((-0.6, 0.032), (0, 0.032), (0.6, 0.032), (0.6, 0.02), (0, 0.02), (-0.6, 0.02))], RED, 9, (0, 0, 0.0085)); g.sheet([(-0.006, -0.005), (0.028, 0.004), (-0.006, 0.005)], INK, 9, (0, 0, 0.0105))
    for s, rot in SIDES: p.text("FREE MERCH", 0.088, 0xfff3d6, 9, (0, Y - 0.012, -0.31), rot, cyl=R, sx=0.82); p.star(0.042, YEL, 9, (0, Y, -0.7), rot, cyl=R, off=0.003)
    return p


def boomer():
    """A banana bent the wrong way, with racing stripes, tape and a sticker that says so."""
    p = P("h_boomer")
    path = smooth([(0.1, 0, 0.005), (0.035, 0.004, -0.1), (-0.05, 0.006, -0.25), (-0.088, 0.008, -0.4), (-0.04, 0.006, -0.53), (0.075, 0.003, -0.66), (0.185, 0, -0.745)], 25)
    rad = lambda t: 0.058 * min(1, 0.42 + 3.1 * min(t, 1 - t)) ** 0.8
    def skin(x, y, z):
        e = max(sst(-0.05, 0.02, z), sst(-0.7, -0.77, z)); c = mix(0xffdb34, 0xe8a514, sst(0.02, -0.05, y))
        c = mix(c, 0xa9c23a, 0.55 * e); return mix(c, 0x7a4a1c, 0.85 * sst(0.55, 0.85, noise(x, y, z, 24)))
    p.tube(path, rad, skin, 9, 10, flat=0.72, up=(0, 1, 0), crease=80)
    for s in (0.75, -0.75, 2.4, -2.4):   # the ridges of the peel
        p.tube([v + (path[min(i + 1, 24)] - path[max(i - 1, 0)]).normalized().cross((0, 1, 0)) * math.cos(s) * rad(i / 24) * 0.97 + type(v)((0, math.sin(s) * rad(i / 24) * 0.7, 0)) for i, v in enumerate(path) if 1 < i < 23][::2], 0.0055, 0xd99a18, 9, 4, ends=False)
    p.tube([(0.1, 0, 0.0), (0.12, 0.006, 0.02), (0.128, 0.014, 0.036)], [0.022, 0.015, 0.018], 0x6b4a22, 0, 7)
    p.lathe([(0.019, 0.0), (0.017, 0.02), (0.008, 0.028)], 0x3a2514, 0, 7, at=(0.178, 0, -0.742), rot=(0, 127, 0))
    def loop(i, w, col, k=9, grow=0.004):
        a, b = path[i], path[min(24, i + 1)]; d = (b - a).normalized(); r = rad(i / 24) + grow
        p.tube([a - d * w, a, a + d * w], r, col, k, 10, flat=0.72, up=(0, 1, 0), ends=False)
    for i, c in ((5, RED), (6, W), (7, BLU), (18, BLU), (19, W), (20, RED)): loop(i, 0.0135, c)
    loop(11, 0.022, 0xb9bfc7, 6, 0.005); loop(13, 0.02, 0xaab1ba, 6, 0.006)   # it broke once
    q = p.inside((path[9].x + 0.004, 0.0435, path[9].z), (-90, 0, 0)); q.disc(0.03, 0x2166c4, 9, seg=14, ry=0.024); q.disc(0.025, W, 9, seg=14, ry=0.0195, off=0.003); q.text("BACK", 0.018, 0x2166c4, 9, off=0.0045)
    return p


def sniper():
    """The mustard sniper: a squeezy bottle with a very long nozzle, a hot dog for a scope, fork and spoon for legs."""
    p = P("h_sniper"); Y = 0.105
    grip(p, 0xc22a24, 0.05, -0.13, trig=W)
    p.lathe([(0.05, 0.145), (0.072, 0.14), (0.08, 0.12), (0.078, 0.02), (0.07, -0.06), (0.07, -0.14), (0.079, -0.22), (0.08, -0.33), (0.072, -0.37), (0.05, -0.395)], lambda x, y, z: mix(0xffd02a, 0xe39a0c, sst(0.03, -0.08, y)), 9, 18, at=(0, Y, 0))
    p.lathe([(0.056, -0.385), (0.056, -0.43), (0.05, -0.44)], lambda x, y, z: RED, 9, 16, at=(0, Y, 0), crease=30, lump=lambda t, a: 1 + 0.03 * math.cos(t * 16))
    p.lathe([(0.046, -0.435), (0.03, -0.51), (0.024, -0.56), (0.02, -0.9), (0.017, -1.16), (0.009, -1.245), (0.005, -1.245), (0.005, -1.2)], lambda x, y, z: mix(0xf4483a, 0xb0221c, sst(0.02, -0.02, y)), 9, 12, at=(0, Y, 0))
    for z in (-0.62, -0.68, -0.74, -1.08): p.lathe([(0.02, z + 0.012), (0.029, z), (0.02, z - 0.012)], 0xffc21f, 9, 12, at=(0, Y, 0))
    p.ball((0, Y - 0.003, -1.262), (0.013, 0.013, 0.02), 0xf2b50e, 5, 9, 7); p.ball((0.003, Y - 0.026, -1.25), (0.0085, 0.017, 0.0085), 0xf2b50e, 5, 8, 6)   # never quite clean
    # the label
    for s, rot in SIDES:
        p.patch(0.15, 0.086, 0xfffaf0, 9, (0, Y, 0.04), rot, ny=4, cyl=0.0785); p.text("MUSTARD", 0.036, 0xc22a24, 9, (0, Y + 0.018, 0.04), rot, cyl=0.0785, off=0.004, sx=0.86); p.text("extra far", 0.024, 0x7a4a1c, 9, (0, Y - 0.02, 0.04), rot, cyl=0.0785, off=0.004)
        q = p.inside((s * 0.0795, Y + 0.004, -0.275), rot); q.disc(0.045, 0xffe88a, 9, seg=16)   # the smiling bottle
        for e in (-1, 1): q.disc(0.007, INK, 9, (e * 0.015, 0.012, 0), seg=8, ry=0.011, off=0.003)
        q.tube([(-0.022, -0.008, 0.002), (-0.012, -0.02, 0.002), (0.012, -0.02, 0.002), (0.022, -0.008, 0.002)], 0.003, INK, 9, 4, n=6)
    # the scope: a hot dog on two toothpick posts, its mustard line, an olive at the eye end
    q = p.inside((0, Y + 0.137, -0.29), None, 1.3)
    for z in (0.05, -0.07): q.tube([(0, -0.05, z), (0, 0.0, z)], 0.006, 0xd9b27c, 10, 5)
    for s in (-1, 1): q.ball((s * 0.021, -0.006, 0), (0.026, 0.028, 0.112), lambda x, y, z: mix(0xf0c178, 0xb8742e, sst(0.35, -0.8, y)), 0, 10, 10, ax="z")
    q.tube([(0, 0.013, 0.145), (0, 0.004, 0.09), (0, 0.002, 0.0), (0, 0.004, -0.09), (0, 0.013, -0.145)], 0.021, lambda x, y, z: mix(0xcf4a2c, 0x8f2a18, sst(0.02, -0.02, y)), 5, 9, n=9)
    q.tube([(0.01 * (1 if i % 2 else -1), 0.026, 0.1 - i * 0.025) for i in range(9)], 0.0055, 0xffc91f, 5, 5, n=17)
    q.lathe([(0.026, 0.0), (0.03, 0.006), (0.03, 0.026), (0.024, 0.03), (0.02, 0.02)], RUB, 9, 12, at=(0, 0.014, 0.135)); q.disc(0.02, 0x79d3f0, 5, (0, 0.014, 0.157), None, 10)
    
    # the legs, folded a little: a fork and a spoon
    p.lathe([(0.03, -0.555), (0.033, -0.56), (0.033, -0.585), (0.03, -0.59)], STEEL2, 3, 12, at=(0, Y, 0))
    q = p.inside((-0.016, Y - 0.026, -0.572), (38, 0, -14)); q.tube([(0, 0, 0), (0, -0.09, 0)], [0.0055, 0.0065], STEEL, 3, 6)
    q.slab([(-0.012, -0.09), (0.012, -0.09), (0.017, -0.115), (0.017, -0.125), (-0.017, -0.125), (-0.017, -0.115)], 0.003, STEEL, 3)
    for x in (-0.014, -0.0047, 0.0047, 0.014): q.tube([(x, -0.122, 0), (x, -0.162, 0)], [0.0032, 0.002], STEEL, 3, 4)
    q = p.inside((0.016, Y - 0.026, -0.572), (38, 0, 14)); q.tube([(0, 0, 0), (0, -0.1, 0)], [0.0055, 0.0065], STEEL, 3, 6); q.ball((0, -0.13, 0), (0.018, 0.034, 0.007), STEEL, 3, 10, 7)
    return p


def popper():
    """A party popper the size of a traffic cone, going off."""
    p = P("h_popper"); Y = 0.05; C = (YEL, BLU, GRN, VIO)
    N = 24; rs = [(0.042 + 0.1 * t, -0.06 - 0.44 * t) for t in [i / 9 for i in range(10)]]
    vs = [(math.cos(i / N * TAU) * r, Y + math.sin(i / N * TAU) * r, z) for r, z in rs for i in range(N)]
    fs, cs = [], {}
    for j in range(9):
        for i in range(N):
            fs.append((j * N + (i + j) % N, (j + 1) * N + (i + j + 1) % N, (j + 1) * N + (i + j + 2) % N, j * N + (i + j + 1) % N))
    for want, c, k in ((0, 0xee4d88, 9), (1, 0xffcf33, 1), (2, 0xfff4e2, 9)):   # the foil winds round it: six pink, a gold and a cream line
        p.mesh(vs, [f for n, f in enumerate(fs) if (0 if n % N % 6 < 4 else 1 if n % N % 6 == 4 else 2) == want], grad(c, mix(c, 0, 0.3), 1, Y + 0.05, Y - 0.12), k, crease=80, out=False)
    p.lathe([(0.143, -0.49), (0.152, -0.495), (0.154, -0.51), (0.15, -0.525), (0.138, -0.525), (0.115, -0.47)], 0xffcf33, 1, 24, at=(0, Y, 0))
    p.disc(0.118, 0x4a1530, 0, (0, Y, -0.475), FRONT, 20)
    p.lathe([(0.02, 0.022), (0.036, 0.02), (0.047, 0.0), (0.047, -0.05), (0.043, -0.066)], 0xffcf33, 1, 14, at=(0, Y, 0))
    grip(p, 0x4b2f9a, 0.03, -0.12, trig=YEL)
    p.tube([(0, Y, 0.02), (0.006, Y - 0.02, 0.045), (-0.004, Y - 0.05, 0.05)], 0.0045, 0xf6efe0, 6, 5, n=6); p.ring(0.02, 0.006, RED, 9, 12, 5, (-0.004, Y - 0.075, 0.05))
    # what comes out: curled streamers, stars, bits of paper
    for i, (a, c) in enumerate(((0.5, BLU), (1.9, YEL), (3.3, GRN), (4.4, VIO), (5.6, RED))):
        x0, y0 = math.cos(a) * 0.05, math.sin(a) * 0.05
        pts = [(x0 * (1 + t * 1.5) + math.cos(t * 13 + i) * 0.018 * (0.4 + t), Y + y0 * (1 + t * 1.5) + math.sin(t * 13 + i) * 0.018 * (0.4 + t), -0.47 - t * 0.165) for t in [j / 13 for j in range(14)]]
        p.tube(pts, 0.0095, c, 9, 4, flat=0.22, ends=False)
    for i in range(16):
        a, r = i * 2.4, 0.03 + 0.085 * ((i * 0.618) % 1); p.patch(0.026, 0.02, (YEL, BLU, GRN, VIO, RED, W)[i % 6], 9, (math.cos(a) * r, Y + math.sin(a) * r, -0.535 - 0.09 * ((i * 0.37) % 1)), (30 * math.sin(i), 180 + 35 * math.cos(i * 2), i * 50))
    for at, r, c in (((0.03, Y + 0.05, -0.62), 0.026, YEL), ((-0.055, Y + 0.0, -0.6), 0.022, W), ((0.02, Y - 0.06, -0.59), 0.022, PNK)):
        p.slab([(math.sin(i / 5 * math.pi) * r * (0.48 if i % 2 else 1), math.cos(i / 5 * math.pi) * r * (0.48 if i % 2 else 1)) for i in range(10)], 0.004, c, 3 if c == YEL else 9, at, (10, 200, 12), 0.0015)
    for s, rot in SIDES: p.text("PARTY", 0.062, W, 9, (s * 0.0935, Y + 0.004, -0.29), (0, s * 90 + 12.8 , 0), off=0.006, sx=0.9)
    return p


def grenade():
    """A whoopee cushion with a pin. Its face knows."""
    p = P("h_grenade"); Y, c = 0.05, (0, 0.05, -0.17)
    p.lathe([(0.0, -0.092), (0.06, -0.088), (0.115, -0.07), (0.148, -0.035), (0.156, 0), (0.148, 0.035), (0.115, 0.07), (0.06, 0.09), (0.0, 0.095)], lambda x, y, z: mix(mix(0xf4628f, 0xb82f64, sst(0.03, -0.09, y)), 0xff8fb0, 0.5 * sst(0.06, 0.1, y)), 9, 24, "y", c, crease=180, lump=lambda t, a: 1 + 0.012 * math.cos(t * 12) * (abs(a) < 0.05))
    p.ring(0.157, 0.0085, 0xc73a6c, 9, 28, 6, c, ax="y", flat=0.6)
    # the neck and its lips
    p.lathe([(0.05, 0.05), (0.034, 0.0), (0.03, -0.035), (0.034, -0.05), (0.03, -0.065), (0.04, -0.09), (0.048, -0.105), (0.04, -0.11), (0.028, -0.085)], lambda x, y, z: mix(0xef5a8c, 0xb82f60, sst(0.02, -0.03, y)), 9, 14, at=(0, Y, -0.33), scale=(1.15, 0.72, 1))
    # the lever and pin of the pretend grenade, gold
    p.lathe([(0.04, 0.0), (0.042, 0.004), (0.042, 0.02), (0.03, 0.03)], 0xe0a52c, 1, 12, "y", (0, Y + 0.082, -0.085)); 
    p.tube([(0, Y + 0.118, -0.12), (0, Y + 0.122, -0.06), (0, Y + 0.1, -0.012), (0, Y + 0.05, 0.004)], 0.016, 0xe0a52c, 1, 6, n=8, flat=0.35, up=(0, 1, 0))
    p.tube([(-0.05, Y + 0.108, -0.085), (0.05, Y + 0.108, -0.085)], 0.005, STEEL, 3, 6); p.ring(0.024, 0.005, STEEL, 3, 14, 5, (0.07, Y + 0.1, -0.085), (0, 0, 35))
    # a face on top, puffing
    q = p.inside((0, Y, -0.19), (-90, 0, 0))
    for s in (-1, 1):
        q.ball((s * 0.045, 0.025, 0.088), (0.017, 0.023, 0.011), 0x2a1020, 5, 10, 7); q.ball((s * 0.045 + 0.005, 0.034, 0.098), 0.005, W, 5, 6, 5)
        q.tube([(s * 0.022, 0.062, 0.09), (s * 0.05, 0.072, 0.084), (s * 0.075, 0.06, 0.08)], 0.0055, 0x8c1f4c, 9, 5, n=5)
        q.ball((s * 0.078, -0.022, 0.07), (0.03, 0.026, 0.02), 0xff4f86, 9, 10, 7)
    q.ring(0.013, 0.007, 0x8c1f4c, 9, 12, 6, (0, -0.028, 0.092))
    p.text("PFFT", 0.05, W, 9, (0, Y, -0.17), (90, 0, 180), off=0.0905)
    return p


def potato():
    """Plumbing with ambition: a pipe, a chamber, a barbecue lighter and a potato that has read the instructions."""
    p = P("h_potato"); Y = 0.12; C, D = 0xe9e4d6, 0xb9b2a0
    grip(p, 0x3b404b, 0.06, -0.13, trig=RED)
    pipe = lambda x, y, z: mix(mix(C, D, sst(0.04, -0.09, y)), 0xa79c80, 0.45 * sst(0.3, 0.9, noise(x, y, z, 11)))
    p.lathe([(0.075, 0.06), (0.075, -0.9), (0.077, -0.91), (0.077, -0.96), (0.066, -0.965), (0.064, -0.85)], pipe, 9, 18, at=(0, Y, 0))
    p.lathe([(0.076, -0.17), (0.09, -0.16), (0.122, -0.115), (0.13, -0.1), (0.13, -0.09), (0.12, -0.085), (0.12, 0.1), (0.13, 0.105), (0.132, 0.12), (0.132, 0.165), (0.12, 0.18), (0.07, 0.195)], pipe, 9, 20, at=(0, Y, 0), crease=40)
    p.lathe([(0.06, 0.18), (0.055, 0.2), (0.03, 0.203)], 0x9d9684, 9, 8, at=(0, Y, 0), crease=20)   # the end cap's nut
    p.lathe([(0.076, -0.5), (0.087, -0.505), (0.088, -0.52), (0.088, -0.6), (0.087, -0.615), (0.076, -0.62)], pipe, 9, 18, at=(0, Y, 0), crease=40)
    for z in (-0.175, -0.49, -0.632): p.lathe([(0.0765, z + 0.012), (0.078, z), (0.0765, z - 0.012)], 0x8a5fd0, 9, 18, at=(0, Y, 0))   # purple primer, too much of it
    for z in (-0.31, -0.83): band(p, 0.076, z, 0.026, STEEL, 3, Y, seg=18)
    # tape, the igniter with its wires, a warning
    p.lathe([(0.078, -0.36), (0.0795, -0.4), (0.0785, -0.44)], Face(lambda x, y, z: 0xb9bfc7 if noise(x, y, z, 25) > 0 else 0x9ea5ae), 6, 16, at=(0, Y, 0))
    p.patch(0.06, 0.05, 0xb9bfc7, 6, (0, Y, -0.425), (30, 90, 0), cyl=0.079, ny=2, off=0.004)
    q = p.inside((0, Y + 0.133, 0.02)); q.rbox((0.045, 0.035, 0.1), 0.01, 0x23262e, 9); q.lathe([(0.015, 0), (0.017, 0.006), (0.016, 0.02), (0.01, 0.026)], RED, 9, 10, "y", (0, 0.016, 0.018))
    for s, c in ((-1, RED), (1, YEL)): q.tube([(s * 0.013, 0.0, -0.05), (s * 0.03, 0.02, -0.085), (s * 0.05, 0.005, -0.11), (s * 0.055, -0.035, -0.125)], 0.0048, c, 9, 5, n=8); q.lathe([(0.009, 0), (0.009, 0.012), (0.005, 0.018)], STEEL, 3, 7, "y", (s * 0.055, -0.045, -0.13))
    for s, rot in SIDES:
        p.sheet([(-0.055, -0.045), (0.055, -0.045), (0, 0.05)], YEL, 9, (0, Y, 0.005), rot, cyl=0.1205); p.text("!", 0.075, INK, 9, (0, Y - 0.012, 0.005), rot, cyl=0.1205, off=0.004)
        p.text("KA-SPUD", 0.052, 0x26345e, 9, (0, Y, -0.735), rot, cyl=0.0755, sx=0.72)
    fore(p, 0xa86a35, Y - 0.07, -0.4, 0.032, 0.14, 10)
    # the potato
    skin = lambda x, y, z: mix(mix(0xdcae66, 0xa8743a, sst(0.4, -0.8, y)), 0x7d5226, 0.7 * sst(0.45, 0.9, noise(x, y, z, 5)))
    p.ball((0, Y, -1.0), (0.085, 0.078, 0.12), skin, 0, 16, 11, warp=lambda x, y, z: (x * (1 + 0.08 * noise(x, y, z, 1.3)), y * (1 + 0.08 * noise(y, z, x, 1.5)), z))
    q = p.inside((0, Y, -1.0), (42, 0, 0))
    for s in (-1, 1): eye(q, (s * 0.033, 0.026, -0.082), 0.024, (s * -0.15, 0.35, -1), 0.45); q.tube([(s * 0.012, 0.065, -0.082), (s * 0.05, 0.053, -0.075)], 0.005, 0x6b4320, 0, 5)
    q.ball((0, -0.026, -0.086), (0.016, 0.02, 0.01), 0x4a2414, 5, 10, 7)   # oh no
    p.tube([(0.05, Y + 0.055, -0.97), (0.064, Y + 0.09, -0.965), (0.055, Y + 0.108, -0.975)], [0.007, 0.006, 0.008], 0x9fc45a, 8, 5, n=5)
    return p


def chickenl():
    """The rubber chicken launcher is a chicken. The next chicken is already on its way up."""
    p = P("h_chickenl"); Y = 0.12; A, B = 0xffd02c, 0xe39a10
    yel = lambda x, y, z: mix(mix(A, B, sst(0.04, -0.12, y)), 0xffe57a, 0.35 * sst(0.2, 0.8, noise(x, y, z, 14)))
    grip(p, 0xd2622a, 0.05, -0.13, trig=RED)
    prof = smooth([(0.045, 0.09, 0), (0.09, 0.055, 0), (0.122, -0.04, 0), (0.13, -0.16, 0), (0.12, -0.3, 0), (0.095, -0.44, 0), (0.08, -0.56, 0), (0.079, -0.68, 0), (0.088, -0.76, 0)], 14)
    p.lathe([(v.x, v.y) for v in prof], yel, 9, 18, at=(0, Y, 0))
    p.lathe([(0.086, -0.665), (0.092, -0.67), (0.092, -0.69), (0.086, -0.695)], RED, 9, 18, at=(0, Y, 0)); p.text("BAWK", 0.03, 0x8a2a10, 9, (0, Y, -0.62), TOP, cyl=0.0805)
    # the head: beak wide open, comb, wattles, eyes on stalks of surprise
    p.ball((0, Y + 0.012, -0.82), (0.118, 0.115, 0.118), yel, 9, 18, 12, ax="z")
    for s, up in ((1, 1), (1, -1)):
        q = p.inside((0, Y + 0.0, -0.885), (24 * up, 0, 0))
        pr = [(0.092, 0.03), (0.088, -0.05), (0.068, -0.12), (0.032, -0.172), (0.0, -0.186)]
        vs, fs, n = [], [], 9
        for r, z in pr:
            for i in range(n): a = math.pi * i / (n - 1); vs.append((math.cos(a) * r, up * math.sin(a) * r * 0.72, z))
        for r, z in pr[::-1]:
            for i in range(n): a = math.pi * i / (n - 1); vs.append((math.cos(a) * r * 0.86, up * math.sin(a) * r * 0.56, z * 0.96 + 0.003))
        for j in range(len(pr) * 2 - 1):
            for i in range(n - 1): a = j * n + i; fs.append((a, a + 1, a + n + 1, a + n))
        for j in range(4):   # the two cut edges
            for i, turn in ((0, 1), (n - 1, 0)): a, b, c, d = j * n + i, (j + 1) * n + i, (8 - j) * n + i, (9 - j) * n + i; fs.append((a, b, c, d) if turn else (d, c, b, a))
        q.mesh(vs, fs, Face(lambda x, y, z: mix(0xf47c18, 0xc9520c, sst(0.0, -0.06, y * up)) if abs(y) > 0 else 0xf47c18), 9, crease=60, out=True)
    p.disc(0.09, 0x5a1420, 0, (0, Y, -0.922), FRONT, 16)
    # the passenger: a small beak and two eyes in the throat
    p.ball((0, Y - 0.004, -0.93), (0.06, 0.056, 0.045), 0xffe05a, 9, 12, 8); p.lathe([(0.02, 0), (0.0, -0.05)], ORG, 9, 8, at=(0, Y - 0.012, -0.965))
    for s in (-1, 1):
        p.ball((s * 0.024, Y + 0.022, -0.962), 0.013, W, 5, 8, 6); p.ball((s * 0.023, Y + 0.023, -0.973), 0.006, 0x17141f, 5, 6, 5)
        eye(p, (s * 0.076, Y + 0.088, -0.845), 0.036, (s * 0.35, 0.55, -0.6), 0.42)
        p.ball((s * 0.03, Y - 0.12, -0.86), (0.018, 0.042, 0.022), RED, 9, 9, 7)
        # wings held back, tail feathers, feet for the left hand
        for i, (l, dy) in enumerate(((0.2, 0.0), (0.17, -0.035), (0.13, -0.066))):
            p.slab([(0, 0.02), (l * 0.5, 0.035), (l, 0.014), (l * 1.02, -0.004), (l * 0.6, -0.022), (0, -0.022)], 0.011, mix(A, B, 0.25 + i * 0.3), 9, (s * (0.123 - i * 0.004), Y + 0.03 + dy, -0.25 + i * 0.012), (0, -90 - s * 9, -4 - i * 7), 0.005, n=12)
        p.tube([(s * 0.035, Y - 0.1, -0.36), (s * 0.045, Y - 0.17, -0.375), (s * 0.045, Y - 0.215, -0.385)], [0.016, 0.0125, 0.012], ORG, 9, 7)
        for a in (-0.5, 0, 0.5): p.tube([(s * 0.045, Y - 0.215, -0.385), (s * 0.045 + math.sin(a) * 0.05, Y - 0.228, -0.385 - math.cos(a) * 0.055)], [0.011, 0.0075], ORG, 9, 5)
        p.tube([(s * 0.045, Y - 0.215, -0.385), (s * 0.045, Y - 0.224, -0.35)], [0.01, 0.007], ORG, 9, 5)
    for z, r in ((-0.765, 0.024), (-0.805, 0.032), (-0.85, 0.028), (-0.89, 0.02)): p.ball((0, Y + 0.118 + r * 0.45, z), (0.014, r, r * 0.9), RED, 9, 9, 7)
    for i in range(5): a = (i - 2) * 0.42; p.slab([(0, 0), (0.022, 0.05), (0.018, 0.12), (0, 0.145), (-0.018, 0.12), (-0.022, 0.05)], 0.007, (A, W, B, W, A)[i], 9, (math.sin(a) * 0.012, Y + 0.05 - abs(a) * 0.02, 0.05), (52, 0, -math.degrees(a)), 0.003, n=10)
    return p


def gnomezooka():
    """A mossy green tube with a gnome in it. He volunteered."""
    p = P("h_gnomezooka"); Y, R = 0.135, 0.12
    grip(p, 0x5a3a22, 0.045, -0.14, trig=RED)
    tube = lambda x, y, z: mix(mix(0x3f9e58, 0x1f6236, sst(0.05, -0.12, y)), 0x86b53c, 0.75 * sst(0.25, 0.8, noise(x, y, z, 9)) * sst(-0.06, 0.08, y))
    p.lathe([(0.1, 0.25), (R, 0.2), (R, -0.78), (0.128, -0.79), (0.14, -0.81), (0.14, -0.865), (0.128, -0.88), (0.108, -0.87), (0.106, -0.7)], tube, 1, 20, at=(0, Y, 0))
    p.lathe([(0.09, 0.2), (0.112, 0.225), (0.14, 0.29), (0.156, 0.345), (0.146, 0.35), (0.11, 0.27), (0.09, 0.24)], lambda x, y, z: mix(0xf0c04a, 0xb87a1c, sst(0.05, -0.14, y)), 1, 18, at=(0, Y, 0)); p.disc(0.1, 0x16181c, 0, (0, Y, 0.245), None, 14)
    for z in (0.09, -0.6): band(p, R, z, 0.04, 0xd9a032, 1, Y, seg=20)
    fore(p, 0x9a6233, Y - R + 0.015, -0.4, 0.034, 0.14, 10)
    p.rbox((0.12, 0.035, 0.2), 0.015, 0x7a4a2a, 6, (0, Y - R - 0.004, 0.13))   # the shoulder pad
    # the gnome, lying on his back up the pipe
    q = p.inside((0, Y, -0.955), (0, 0, 0))
    q.ball((0, 0.0, -0.005), (0.1, 0.098, 0.08), lambda x, y, z: mix(0xf6b98e, 0xe08f68, sst(0.2, -0.6, y)), 4, 14, 10)
    beard = lambda x, y, z: mix(W, 0xcfd3e2, sst(0.0, -0.9, y) + 0.3 * noise(x, y, z, 3))
    hat = lambda x, y, z: mix(mix(0xe8392e, 0x9e1a18, sst(0.05, -0.1, y)), 0xff7a5e, 0.5 * sst(0.3, 0.9, noise(x, y, z, 12)))
    q.lathe([(0.112, -0.045), (0.12, -0.055), (0.118, -0.075), (0.1, -0.1), (0.083, -0.155), (0.062, -0.22), (0.04, -0.28), (0.018, -0.325), (0.006, -0.337)], hat, 6, 18, warp=lambda x, y, z: (x + 0.03 * sst(-0.15, -0.34, z), y + 0.03 * sst(-0.15, -0.34, z), z))
    q.ring(0.114, 0.014, 0xfff6e6, 6, 18, 6, (0, 0, -0.05))
    f = q.inside((0, 0, 0), (90, 180, 0))   # his own frame: -z = out of his face (up), +y = towards his hat (forward)
    for s in (-1, 1):
        eye(f, (s * 0.035, 0.018, -0.092), 0.02, (s * 0.1, 0.1, -1), 0.5)
        f.tube([(s * 0.015, 0.037, -0.103), (s * 0.04, 0.047, -0.098), (s * 0.062, 0.034, -0.086)], [0.008, 0.011, 0.006], W, 7, 6, n=5)
        f.ball((s * 0.058, -0.012, -0.076), (0.022, 0.018, 0.014), 0xf08a74, 4, 9, 6)
        f.ball((s * 0.034, -0.032, -0.108), (0.038, 0.016, 0.017), W, 7, 10, 7, (0, 0, s * -18))   # moustache
        f.ball((s * 0.1, 0.0, -0.01), (0.018, 0.026, 0.02), 0xeaa27c, 4, 8, 6)
        # his mittens on the rim
        q.ball((s * 0.125, 0.068, 0.075), (0.036, 0.03, 0.04), 0x2f6fc4, 6, 10, 7); q.ball((s * 0.103, 0.097, 0.06), (0.014, 0.014, 0.022), 0x2f6fc4, 6, 7, 5)
    f.ball((0, -0.008, -0.108), (0.025, 0.022, 0.024), 0xf08a6a, 4, 10, 7)
    q.ball((0, 0.112, 0.09), (0.08, 0.05, 0.075), beard, 7, 14, 9); q.ball((0, 0.132, 0.16), (0.045, 0.034, 0.06), beard, 7, 10, 7)
    # what grew on the tube: two mushrooms, a daisy for a sight, moss
    for x, z, s, c in ((0.05, -0.18, 1.0, 0xe23c30), (0.015, -0.115, 0.68, 0xe8542f)):
        g = p.inside((x, Y + math.sqrt(R * R - x * x) - 0.005, z), (0, 0, -math.degrees(math.asin(x / R)) * 0.6), s)
        g.lathe([(0.016, 0), (0.011, 0.025), (0.012, 0.045)], 0xf6ead2, 0, 8, "y"); g.lathe([(0.014, 0.038), (0.04, 0.036), (0.043, 0.044), (0.034, 0.065), (0.016, 0.077), (0.0, 0.08)], c, 9, 12, "y")
        for a in range(5): g.disc(0.007, W, 9, (math.cos(a * 1.257) * 0.026, 0.0705, math.sin(a * 1.257) * 0.026), (-90 + 38 * math.sin(a * 1.257), 0, -38 * math.cos(a * 1.257)), 6)
        g.disc(0.008, W, 9, (0, 0.079, 0), TOP, 6)
    g = p.inside((-0.045, Y + 0.105, -0.66)); g.tube([(0, 0, 0), (0.004, 0.04, 0), (0, 0.075, 0.004)], 0.0045, 0x4c9a3a, 8, 5)
    for i in range(6): a = i / 6 * TAU; g.ball((math.cos(a) * 0.022, 0.078 + math.sin(a) * 0.022, 0.006), (0.013, 0.0075, 0.004), W, 8, 6, 5, (0, 0, math.degrees(a)))
    g.ball((0, 0.078, 0.009), (0.012, 0.012, 0.007), 0xffc21f, 8, 8, 5)
    for x, z, r in ((-0.06, -0.06, 0.035), (0.07, -0.33, 0.03), (-0.075, -0.3, 0.025), (0.085, 0.02, 0.026)):
        p.ball((x, Y + math.sqrt(R * R - x * x) - 0.004, z), (r, 0.011, r * 1.3), 0x6f9c34, 8, 9, 5, (0, 0, -math.degrees(math.asin(x / R))))
    for s, rot in SIDES:
        p.patch(0.36, 0.085, 0xf3e6c4, 10, (0, Y - 0.005, -0.27), rot, ny=3, cyl=R); p.text("THIS WAY UP", 0.05, 0x5a2a16, 9, (0, Y - 0.005, -0.27), rot, cyl=R, off=0.0045, sx=0.86)
        for e in (-0.165, 0.165): p.screw((s * (R + 0.003), Y - 0.005, -0.27 + e), rot, 0.007)
    return p


# ------------------------------------------------------------------ four of cft-strike.js's (HELD) that were still plain
def yoyo():
    """A yo-yo the size of a dinner plate, its loop on your finger."""
    p = P("h_yoyo"); c = (0.03, 0, -0.08)
    for s, rot in SIDES:
        q = p.inside(c, rot)
        q.lathe([(0.03, 0.006), (0.108, 0.009), (0.127, 0.014), (0.131, 0.026), (0.126, 0.042), (0.112, 0.056), (0.098, 0.061)], lambda x, y, z: mix(0xf84a86, 0xb81f5c, sst(0.05, -0.12, y)), 1, 28)
        q.lathe([(0.1, 0.058), (0.099, 0.064), (0.09, 0.066), (0.0, 0.07)], 0xfff6e6, 1, 28, crease=30)
        q.ring(0.099, 0.0055, 0xffc21f, 1, 28, 5, (0, 0, 0.061))
        q.slab([(math.sin(i / 5 * math.pi) * (0.078 if i % 2 == 0 else 0.037), math.cos(i / 5 * math.pi) * (0.078 if i % 2 == 0 else 0.037)) for i in range(10)], 0.006, lambda x, y, z: mix(0xffd63c, 0xf0a010, sst(0.04, -0.07, y)), 1, (0, 0, 0.07), None, 0.004)
        for e in (-1, 1): q.disc(0.0065, INK, 9, (e * 0.016, 0.012, 0.0765), None, 8, 0.0105)
        q.tube([(-0.018, -0.01, 0.0775), (0, -0.021, 0.0775), (0.018, -0.01, 0.0775)], 0.0032, INK, 9, 4, n=6)
        for i in range(10): a = (i + 0.5) / 10 * TAU; q.ball((math.cos(a) * 0.1165, math.sin(a) * 0.1165, 0.052), 0.006, 0xfff6e6, 1, 6, 5)
    for i in range(3): p.ring(0.055 + i * 0.009, 0.0072, (0xf4efe2, 0xe4d8bd, 0xf4efe2)[i], 6, 18, 5, (c[0] + (i - 1) * 0.006, 0, c[2]), ax="x")
    p.lathe([(0.05, -0.02), (0.05, 0.02)], STEEL2, 3, 12, "x", c)
    p.tube([(0.03, 0.066, -0.08), (0.02, 0.075, -0.04), (0.008, 0.052, 0.0), (0.0, 0.044, 0.0)], 0.0045, 0xf4efe2, 6, 5, n=8); p.ring(0.0265, 0.0055, 0xf4efe2, 6, 14, 5, (0, 0.018, 0), ax="x"); p.ball((0, 0.046, 0), 0.008, 0xe4d8bd, 6, 7, 5)
    return p


def noodle():
    """A pool noodle with two colours twisted together; somebody took a bite, the shop's tag is still on."""
    p = P("h_noodle"); n, seg = 34, 16
    line = lambda t: (0.0, 0.03 * math.sin(t * 3.1), 0.1 - t * 1.5)
    path = [line(j / n) for j in range(n + 1)]
    vs, fs, kind = [], [], []
    bite = lambda t, a: 0.028 * sst(0.035, 0.0, abs(math.hypot((t - 0.8) * 1.6, (a - 1.75) * 0.075) - 0.0) - 0.02) if abs(t - 0.8) < 0.06 and 0.6 < a < 2.9 else 0
    for j, c in enumerate(path):
        t = j / n
        for i in range(seg):
            a = i / seg * TAU; w = a + j * 0.2; r = (0.0735 if 0 < j < n else 0.066) * (1 - 0.055 * (i % 4 == 0)) - bite(t, w % TAU); vs.append((c[0] + math.cos(w) * r, c[1] + math.sin(w) * r, c[2]))
    for j in range(n):
        for i in range(seg): fs.append((j * seg + i, (j + 1) * seg + i, (j + 1) * seg + (i + 1) % seg, j * seg + (i + 1) % seg)); kind.append(i < 5)
    dark = lambda a, b: lambda x, y, z: mix(a, b, sst(0.05, -0.07, y - 0.02))
    for w, col in ((False, dark(0x38cf62, 0x178a42)), (True, dark(0xffd23a, 0xe08f12))): p.mesh(vs, [f for f, k in zip(fs, kind) if k == w], col, 9, out=False, crease=80)
    for t, rot in ((0, None), (1, FRONT)):
        q = p.inside(line(t), rot)
        q.lathe([(0.066, -0.002), (0.058, 0.006), (0.034, 0.006), (0.028, 0.0), (0.026, -0.03)], 0x9df0a6, 9, 16); q.disc(0.0265, 0x0d4a24, 0, (0, 0, -0.02), None, 12)
    p.lathe([(0.075, 0.02), (0.078, 0.017), (0.078, -0.017), (0.075, -0.02)], RED, 9, 16, at=line(0.13), rot=(-3, 0, 0)); p.text("DEEP END ONLY", 0.034, W, 9, (0, line(0.32)[1], line(0.32)[2]), R90, cyl=0.076, sx=0.9)
    p.tube([(0, 0.09, -0.12), (0.02, 0.105, -0.14), (0.045, 0.09, -0.155)], 0.002, W, 9, 4, n=6); p.slab([(-0.022, -0.035), (0.022, -0.035), (0.022, 0.025), (0.01, 0.038), (-0.01, 0.038), (-0.022, 0.025)], 0.0016, 0xfff4d8, 6, (0.075, 0.062, -0.165), (-20, 60, 30)); p.text("2.50", 0.02, RED, 9, (0.076, 0.062, -0.164), (-20, 60, 30), off=0.003)
    return p


def straw():
    """A paper straw as big as a flute: red and white, a frilled mouthpiece, the next spitball half out."""
    p = P("h_straw"); n, seg = 26, 12; y = 0.02; vs, fs, kind = [], [], []
    for j in range(n + 1):
        for i in range(seg): a = (i + j) / seg * TAU; vs.append((math.cos(a) * 0.03, y + math.sin(a) * 0.03, 0.09 - j / n * 0.735))
    for j in range(n):
        for i in range(seg): fs.append((j * seg + i, (j + 1) * seg + i, (j + 1) * seg + (i + 1) % seg, j * seg + (i + 1) % seg)); kind.append(i % 6 < 3)
    for w, a, b in ((False, 0xfffaf0, 0xd8cfd0), (True, 0xe8322c, 0xa01a1c)): p.mesh(vs, [f for f, k in zip(fs, kind) if k == w], grad(a, b, 1, 0.03, -0.01), 9, out=False, crease=80)
    p.lathe([(0.03, -0.64), (0.034, -0.642), (0.034, -0.652), (0.026, -0.655), (0.023, -0.6)], 0xfff4e2, 9, 14, at=(0, y, 0))
    p.lathe([(0.023, 0.08), (0.026, 0.1), (0.034, 0.098), (0.035, 0.085), (0.031, 0.075)], 0xffc21f, 9, 14, at=(0, y, 0)); p.disc(0.024, 0x3a1218, 0, (0, y, 0.088), None, 10)
    p.ball((0, y + 0.002, -0.652), (0.02, 0.02, 0.021), lambda x, yy, z: mix(0xf6f3ea, 0xb9c6a8, 0.5 + 0.5 * noise(x, yy, z, 3)), 5, 9, 7, warp=lambda x, yy, z: tuple(v * (1 + 0.12 * noise(x, yy, z, 2.2)) for v in (x, yy, z)))
    for i in range(9): a = i / 9 * TAU; p.tube([(math.cos(a) * 0.031, y + math.sin(a) * 0.031, -0.09), (math.cos(a + 0.3) * 0.05, y + math.sin(a + 0.3) * 0.05, -0.1), (math.cos(a + 0.5) * 0.058, y + math.sin(a + 0.5) * 0.058, -0.125)], [0.008, 0.007, 0.005], (YEL, BLU, PNK)[i % 3], 6, 4, flat=0.3)   # a party frill where the fingers end
    p.lathe([(0.031, -0.075), (0.034, -0.082), (0.034, -0.095), (0.031, -0.102)], YEL, 9, 12, at=(0, y, 0))
    p.slab([(-0.014, -0.02), (0.014, -0.02), (0.016, 0.0), (0.012, 0.018), (-0.012, 0.018), (-0.016, 0.0)], 0.002, 0xf6f3ea, 6, (0, y + 0.032, -0.38), (-90, 0, 0))
    return p


def plunger():
    """The plunger of destiny: a turned handle, a golden collar with a jewel, a red bell with a few battles behind it."""
    p = P("h_plunger")
    p.lathe([(0.016, 0.135), (0.03, 0.128), (0.036, 0.105), (0.03, 0.08), (0.023, 0.068), (0.026, 0.0), (0.0285, -0.06), (0.026, -0.14), (0.024, -0.5), (0.026, -0.76)], lambda x, y, z: mix(mix(0xd79a55, 0xa56a30, 0.5 + 0.5 * math.sin(z * 11 + math.atan2(y, x) * 2)), 0x7a4a20, 0.6 * sst(0.4, 0.9, noise(x, y, z, 12))), 10, 12)
    for i in range(5): p.lathe([(0.0275, -0.03 - i * 0.022 + 0.009), (0.0315, -0.03 - i * 0.022), (0.0275, -0.03 - i * 0.022 - 0.009)], (0x2f5fb8, 0x3c74d6)[i % 2], 6, 12)
    G = grad(0xffd45a, 0xb87a14, 1, 0.05, -0.05)
    p.lathe([(0.026, -0.7), (0.036, -0.705), (0.038, -0.72), (0.031, -0.735), (0.032, -0.76), (0.046, -0.785), (0.052, -0.81), (0.046, -0.83)], G, 1, 14)
    for i in range(6): a = i / 6 * TAU + TAU / 4; p.lathe([(0.011, 0), (0.008, 0.02), (0, 0.034)], 0xffcf4a, 1, 5, at=(math.cos(a) * 0.035, math.sin(a) * 0.035, -0.715), scale=1)
    p.ball((0, 0.036, -0.75), (0.013, 0.01, 0.016), 0x2fb0ff, 5, 6, 5, None)
    red = lambda x, y, z: mix(mix(0xe8392c, 0x9a1c18, sst(0.08, -0.16, y)), 0xf0705c, 0.5 * sst(0.3, 0.9, noise(x, y, z, 10)))
    p.lathe([(0.044, -0.815), (0.056, -0.83), (0.062, -0.85), (0.058, -0.865), (0.09, -0.882), (0.128, -0.905), (0.155, -0.94), (0.168, -0.975), (0.174, -0.982), (0.174, -0.992), (0.166, -0.996)], red, 9, 22, crease=35, caps=False)
    p.lathe([(0.166, -0.995), (0.15, -0.955), (0.122, -0.915), (0.08, -0.89), (0.03, -0.88), (0.0, -0.88)], lambda x, y, z: mix(0x7c1512, 0xb0241c, sst(-0.88, -1.0, z)), 9, 22, crease=60, caps=False, inv=True)
    for a in (55, -35): p.inside((0, 0, -0.91), (0, 0, 20)).rbox((0.075, 0.02, 0.004), 0.002, 0xf0c9a0, 6, (0, 0.121, 0), (-52, 0, 0), s=0) if a > 0 else p.inside((0, 0, -0.91), (0, 0, 20)).rbox((0.02, 0.075, 0.004), 0.002, 0xf4d2aa, 6, (0, 0.123, 0), (-52, 0, 0), s=0)
    return p


# ------------------------------------------------------------------ off-hand shields: facing -z, centred; class 1 in white = the rarity colour
def strap(p, y=0.0, z=0.045, w=0.1):
    """The arm strap at the back: two loops of webbing with a buckle."""
    for s in (-1, 1): p.tube([(s * w, y - 0.07, z - 0.02), (s * w, y - 0.045, z + 0.028), (s * w, y + 0.045, z + 0.028), (s * w, y + 0.07, z - 0.02)], 0.019, 0x3a3f4a, 6, 4, n=8, flat=0.25, up=(0, 0, 1))
    p.rbox((0.045, 0.03, 0.008), 0.003, STEEL, 3, (w, y, z + 0.032), s=0)


def s_pizza():
    """A pizza box held like a buckler, the pizza printed on the lid, some of the real one coming out."""
    p = P("h_s_pizza"); H = 0.31
    card = lambda x, y, z: mix(mix(0xd9ac70, 0xb98448, sst(0.1, -0.3, y)), 0x9a6a36, 0.6 * sst(0.45, 0.9, noise(x, y, z, 6)))
    p.rbox((0.62, 0.62, 0.062), 0.01, card, 0, (0, 0, 0.004), s=0)
    p.rbox((0.632, 0.632, 0.02), 0.006, lambda x, y, z: mix(W, 0xd8d8d8, sst(0.1, -0.35, y)), 1, (0, 0, -0.027), s=0)
    for s in (-1, 1): p.rbox((0.012, 0.13, 0.045), 0.004, card, 0, (s * 0.316, 0.12, -0.002), s=0); p.rbox((0.012, 0.13, 0.045), 0.004, card, 0, (s * 0.316, -0.14, -0.002), s=0)
    q = p.inside((0, 0.035, -0.037), FRONT)
    q.disc(0.205, 0xfff3d6, 9, seg=28, off=0.0015); q.disc(0.19, 0xd58a34, 9, seg=28, off=0.003); q.disc(0.168, 0xffce5a, 9, seg=26, off=0.0045)
    for i in range(8):
        a = i / 8 * TAU; q.sheet([(math.cos(a + 0.03) * 0.01, math.sin(a + 0.03) * 0.01), (math.cos(a) * 0.19, math.sin(a) * 0.19 - 0.002), (math.cos(a) * 0.19 - math.sin(a) * 0.006, math.sin(a) * 0.19 + math.cos(a) * 0.006)], 0xb0681e, 9, off=0.0055)
        r = 0.115 if i % 2 else 0.075; b = a + 0.39; q.lathe([(0.03, 0), (0.03, 0.004), (0.024, 0.0075)], (0xd13a2a, 0xc02e24)[i % 2], 9, 10, at=(math.cos(b) * r, math.sin(b) * r, 0.005)); q.disc(0.005, 0x8f1f18, 9, (math.cos(b) * r + 0.008, math.sin(b) * r + 0.006, 0.0125), None, 6)
        if i % 2: q.ball((math.cos(a) * 0.142, math.sin(a) * 0.142, 0.006), (0.014, 0.006, 0.003), 0x3f8f3a, 9, 6, 4, (0, 0, i * 50))
    q.text("HOT!", 0.088, W, 9, (0, -0.268, 0), off=0.003); q.text("HOT!", 0.088, 0xb0261e, 9, (0.004, -0.272, 0), off=0.002)
    # the cheese that got away
    for x, l, w in ((-0.2, 0.05, 0.03), (-0.13, 0.095, 0.022), (-0.075, 0.04, 0.025), (0.15, 0.07, 0.024)): p.tube([(x, -0.3, 0.002), (x, -0.312, 0.0), (x, -0.31 - l * 0.6, -0.002), (x, -0.31 - l, 0)], [w, w * 0.8, w * 0.42, w * 0.6], lambda a, b, c: mix(0xffd766, 0xf0a92c, sst(-0.3, -0.4, b)), 5, 7, flat=0.5, up=(0, 0, 1))
    p.lathe([(0.026, 0), (0.026, 0.008), (0.02, 0.012)], 0xc02e24, 5, 9, at=(-0.13, -0.4, -0.012), rot=(0, 180, 0))
    for x, y, r in ((0.2, -0.05, 0.05), (-0.15, 0.2, 0.035), (0.05, -0.22, 0.028)): p.disc(r, 0xa87436, 5, (x, y, 0.0355), seg=12, ry=r * 0.8)   # grease
    strap(p, 0.0, 0.045, 0.12); return p


def s_pan():
    """A cast-iron pan as a shield: dents, a painted ring, and somebody's egg on the front."""
    p = P("h_s_pan"); IR = 0x3a3d47
    iron = lambda x, y, z: mix(mix(0x4b4f5b, 0x282a31, sst(0.2, -0.28, y)), 0x6b707c, 0.5 * sst(0.4, 0.9, noise(x, y, z, 8)))
    p.lathe([(0.245, -0.045), (0.258, -0.04), (0.288, 0.03), (0.296, 0.042), (0.29, 0.048), (0.278, 0.042), (0.245, -0.022)], iron, 3, 30, crease=40, caps=True)
    p.lathe([(0.2, -0.0455), (0.2, -0.051), (0.236, -0.051), (0.236, -0.0455)], lambda x, y, z: mix(W, 0xcccccc, sst(0.1, -0.24, y)), 1, 28, crease=30)
    p.disc(0.2, lambda x, y, z: mix(0xf2f2f2, 0xbdbdbd, sst(0.15, -0.2, y)), 1, (0, 0, -0.0455), FRONT, 26)
    for r in (0.075, 0.125, 0.17): p.ring(r, 0.0035, 0x8d93a0, 3, 24, 4, (0, 0, -0.047), flat=0.5)
    p.tube([(0, -0.27, 0.03), (0, -0.33, 0.026), (0, -0.42, 0.018), (0, -0.56, 0.008), (0, -0.65, 0.004), (0, -0.675, 0.004)], [0.044, 0.03, 0.026, 0.029, 0.033, 0.024], iron, 3, 9, n=14, flat=0.5, up=(0, 0, 1))
    p.tube([(0, -0.44, 0.017), (0, -0.55, 0.0085), (0, -0.62, 0.0055)], [0.032, 0.035, 0.036], lambda x, y, z: mix(0xb0713a, 0x7a4a22, 0.5 + 0.5 * math.sin(y * 60 + x * 30)), 10, 9, n=7, flat=0.56, up=(0, 0, 1)); p.ring(0.017, 0.005, STEEL, 3, 12, 5, (0, -0.683, 0.004))
    for x in (-0.02, 0.02): p.screw((x, -0.3, 0.005), FRONT, 0.008)
    # the egg, sliding
    q = p.inside((0.035, 0.03, -0.05), FRONT)
    q.slab([(0.1, 0.01), (0.07, 0.075), (0.0, 0.085), (-0.06, 0.07), (-0.11, 0.02), (-0.08, -0.05), (-0.05, -0.12), (-0.02, -0.165), (0.01, -0.12), (0.05, -0.07), (0.085, -0.045)], 0.008, lambda x, y, z: mix(0xfffdf2, 0xe8c486, sst(0.075, 0.125, math.hypot(x, y * 0.8))), 5, (0, 0, 0.002), None, 0.006, n=22)
    q.ball((0, 0.012, 0.01), (0.045, 0.043, 0.03), lambda x, y, z: mix(0xffc022, 0xf08a10, sst(0.3, -0.8, y)), 5, 14, 9); q.ball((-0.014, 0.03, 0.034), (0.01, 0.007, 0.004), W, 5, 7, 5)
    strap(p, 0.02, 0.0, 0.1); return p


def s_deck():
    """A skateboard deck: grip tape with a painted bolt towards the danger, the wheels towards you."""
    p = P("h_s_deck")
    out = []
    for i in range(9): a = math.pi * i / 8; out.append((math.cos(a) * 0.14, 0.29 + math.sin(a) * 0.14))
    for i in range(9): a = math.pi + math.pi * i / 8; out.append((math.cos(a) * 0.14, -0.29 + math.sin(a) * 0.14))
    kick = lambda x, y, z: (x, y, z + 0.055 * sst(0.27, 0.43, abs(y)) - 0.012 * (1 - (x / 0.14) ** 2) * 0)
    ins = lambda k: [(x * k, y * (1 - (1 - k) * 0.33)) for x, y in out]
    def layer(pts, z, col, k, face):   # a flat, finely cut disc so that it can bend: rings towards the middle line
        n = len(pts); vs, fs = [], []
        for t in (1, 0.55, 0.0):
            for x, y in pts: vs.append((x * t, y, z))
        for j in range(2):
            for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; fs.append((a, b, b + n, a + n))
        p.mesh(vs, [f if face > 0 else f[::-1] for f in fs], col, k, crease=80, out=False, warp=kick)
    # subdivide the long sides so the kicks stay smooth
    dense = []
    for i in range(len(out)):
        a, b = out[i], out[(i + 1) % len(out)]; m = 6 if math.dist(a, b) > 0.3 else 1
        for j in range(m): dense.append((a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m))
    out = dense; n = len(out)
    ply = [(-0.018, W, 1), (-0.012, 0xd9a866, 10), (-0.004, 0xb5763a, 10), (0.004, 0xd9a866, 10), (0.012, W, 1), (0.018, W, 1)]
    for (z0, c, k), (z1, _, _) in zip(ply, ply[1:]):
        p.mesh([(x, y, z) for z in (z0, z1) for x, y in out], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], c, k, crease=60, out=False, warp=kick)
    layer(out, 0.018, lambda x, y, z: mix(W, 0xc4c4c4, sst(0.1, -0.4, y)), 1, 1); layer(out, -0.018, 0xe8e8e8, 1, -1)
    grit = lambda x, y, z: mix(0x2b2740, 0x5a5570, 0.8 * sst(0.2, 0.9, noise(x, y, z, 18)) * sst(0.1, 0.35, abs(y)))
    layer(ins(0.92), -0.0195, grit, 0, -1)
    q = p.inside((0, 0, -0.0195), FRONT)
    q.sheet([(0.035, 0.22), (-0.075, -0.02), (-0.012, -0.02), (-0.045, -0.23), (0.075, 0.035), (0.012, 0.035)], W, 1, off=0.002)
    # the graphic on the belly: a grinning star
    b = p.inside((0, 0, 0.018)); b.star(0.095, 0xffd23f, 9, (0, 0.0, 0)); 
    for e in (-1, 1): b.disc(0.009, INK, 9, (e * 0.022, 0.012, 0), None, 8, 0.015, off=0.004)
    b.tube([(-0.026, -0.018, 0.004), (0, -0.036, 0.004), (0.026, -0.018, 0.004)], 0.004, INK, 9, 4, n=6)
    for y in (-0.235, 0.235):   # trucks and wheels
        t = p.inside((0, y, 0.02)); t.rbox((0.055, 0.085, 0.012), 0.004, STEEL2, 3, (0, 0, 0.005), s=0); t.lathe([(0.02, 0.008), (0.016, 0.03), (0.018, 0.04)], ORG, 9, 9); t.tube([(-0.085, 0, 0.04), (0.085, 0, 0.04)], 0.011, STEEL, 3, 7)
        for s in (-1, 1):
            t.lathe([(0.012, -0.022), (0.03, -0.02), (0.036, -0.012), (0.036, 0.012), (0.03, 0.02), (0.012, 0.022)], lambda x, y, z: 0xf6efdc, 9, 14, "x", (s * 0.105, 0, 0.04)); t.lathe([(0.014, 0), (0.014, 0.004), (0.006, 0.006)], RED, 9, 8, "x", (s * 0.105 + s * 0.021, 0, 0.04), scale=(s, 1, 1))
            for d in (-0.03, 0.03): p.screw((s * 0.018, y + d, -0.02), FRONT, 0.0065)
    return p


def s_tray():
    """A canteen tray after lunch: a fork, a jelly that will not let go, peas, a ring from a cup."""
    p = P("h_s_tray"); X, H = 0.36, 0.26
    def rr(w, h, r, n=5): return [(sx * (w - r) + math.cos(a) * r, sy * (h - r) + math.sin(a) * r) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [(a0 + i / (n - 1)) * math.pi / 2 for i in range(n)]]
    lay = [((X, H, 0.07), -0.045), ((X - 0.004, H - 0.004, 0.068), -0.052), ((X - 0.018, H - 0.018, 0.06), -0.046), ((X - 0.036, H - 0.036, 0.05), -0.004), ((X - 0.05, H - 0.05, 0.045), 0.0)]
    vs, fs = [], []
    for (w, h, r), z in lay: vs += [(x, y, z) for x, y in rr(w, h, r)]
    n = 20
    for j in range(len(lay) - 1): fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    fs.append(tuple(range((len(lay) - 1) * n, len(lay) * n)))
    b = len(vs)
    for (w, h, r), z in (((X, H, 0.07), -0.045), ((X - 0.03, H - 0.03, 0.06), 0.012), ((X - 0.045, H - 0.045, 0.05), 0.016)): vs += [(x, y, z) for x, y in rr(w, h, r)]
    for j in range(2): fs += [(b + j * n + (i + 1) % n, b + j * n + i, b + (j + 1) * n + i, b + (j + 1) * n + (i + 1) % n) for i in range(n)]
    fs.append(tuple(reversed(range(b + 2 * n, b + 3 * n))))
    col = lambda x, y, z: mix(mix(W, 0xc9c9c9, sst(0.1, -0.26, y)), 0xf4f4f4, 0.3)
    front = p.inside((0, 0, 0), None)
    front._ngon(vs, [f[::-1] for f in fs], col, 1, None, 40, None)
    q = p.inside((0, 0, 0.0), FRONT)   # q: +z out of the front, x to the viewer's right
    q.patch(0.012, 0.34, 0xd8d8d8, 1, (0.1, 0, 0), off=0.002); q.patch(0.2, 0.012, 0xd8d8d8, 1, (0.205, 0.02, 0), off=0.002)
    q.ring(0.045, 0.0035, 0x9a6a3c, 9, 18, 4, (0.21, 0.105, 0.002), flat=0.3)
    # the jelly
    q.lathe([(0.082, 0.0), (0.078, 0.02), (0.064, 0.036), (0.06, 0.05), (0.044, 0.062), (0.02, 0.066)], lambda x, y, z: mix(0xf0405a, 0x9a1230, sst(0.03, -0.07, y)), 5, 18, at=(-0.13, 0.055, 0), rot=(8, 0, 0), lump=lambda t, a: 1 + 0.07 * math.cos(t * 8), crease=60)
    q.ball((-0.13, 0.047, 0.074), (0.024, 0.022, 0.018), 0xfff6ea, 5, 9, 6); q.ball((-0.13, 0.045, 0.094), 0.013, 0xc01a2a, 5, 8, 6)
    q.ball((-0.158, 0.088, 0.048), (0.008, 0.014, 0.005), W, 5, 6, 5, (0, 0, 40))
    # peas, gravy, the fork under a strip of tape
    q.slab([(-0.075, 0.01), (-0.02, 0.045), (0.06, 0.03), (0.085, -0.01), (0.03, -0.04), (-0.05, -0.035)], 0.004, 0x9a6028, 5, (-0.13, -0.12, 0.002), None, 0.003, n=14)
    for i in range(9): a = i * 2.4; r = 0.017 * math.sqrt(i); q.ball((-0.12 + math.cos(a) * r * 1.35, -0.115 + math.sin(a) * r * 0.8, 0.012 + (0.011 if i < 3 else 0)), 0.0125, 0x58b53a, 5, 8, 6)
    f = q.inside((0.235, -0.085, 0.01), (0, 0, 74)); f.tube([(0, -0.12, 0), (0, -0.05, 0), (0, 0.03, 0.003)], [0.0085, 0.0055, 0.006], STEEL, 3, 7, flat=0.6, up=(0, 0, 1))
    f.slab([(-0.012, 0.03), (0.012, 0.03), (0.018, 0.055), (0.018, 0.066), (-0.018, 0.066), (-0.018, 0.055)], 0.003, STEEL, 3, (0, 0, 0.003)); 
    for x in (-0.015, -0.005, 0.005, 0.015): f.tube([(x, 0.063, 0.003), (x, 0.105, 0.005)], [0.0035, 0.002], STEEL, 3, 4)
    f.rbox((0.075, 0.034, 0.006), 0.002, 0xf4eac8, 6, (0, -0.05, 0.004), (0, 0, 8), s=0)
    strap(p, 0.0, 0.035, 0.13); return p


def s_lid():
    """A dustbin lid: ribs, a dent, a handle, a painted ring, a fish bone and a paw print from its last owner."""
    p = P("h_s_lid")
    tin = lambda x, y, z: mix(mix(0xc3cad2, 0x838c97, sst(0.2, -0.32, y)), 0x9a7a58, 0.55 * sst(0.55, 0.95, noise(x, y, z, 7)))
    dent = lambda x, y, z: (x, y, z + 0.03 * math.exp(-((x - 0.17) ** 2 + (y - 0.17) ** 2) / 0.004))
    p.lathe([(0.0, -0.075), (0.06, -0.074), (0.115, -0.066), (0.125, -0.058), (0.13, -0.058)], tin, 3, 28, warp=dent)
    p.lathe([(0.125, -0.0585), (0.14, -0.062), (0.24, -0.042), (0.252, -0.034)], lambda x, y, z: mix(W, 0xbfbfbf, sst(0.1, -0.24, y)), 1, 28, warp=dent, lump=None)
    p.lathe([(0.25, -0.036), (0.27, -0.034), (0.285, -0.02), (0.305, -0.018), (0.322, -0.01), (0.331, 0.002), (0.329, 0.026), (0.32, 0.03), (0.316, 0.01), (0.25, -0.012), (0.0, -0.045)], tin, 3, 28, warp=dent, crease=40)
    for i in range(12):   # the ribs
        a = (i + 0.5) / 12 * TAU
        if 0.4 < a < 1.2: continue
        p.tube([(math.cos(a) * 0.145, math.sin(a) * 0.145, -0.062), (math.cos(a) * 0.235, math.sin(a) * 0.235, -0.044)], 0.007, 0xf0f0f0, 1, 5, flat=0.8, up=(0, 0, 1))
    for s in (-1, 1): p.rbox((0.034, 0.05, 0.008), 0.003, STEEL2, 3, (s * 0.075, 0, -0.075), (0, s * 6, 0), s=0); p.screw((s * 0.075, 0.014, -0.08), FRONT, 0.006); p.screw((s * 0.075, -0.014, -0.08), FRONT, 0.006)
    p.tube([(-0.075, 0, -0.078), (-0.066, 0, -0.105), (-0.03, 0, -0.12), (0.03, 0, -0.12), (0.066, 0, -0.105), (0.075, 0, -0.078)], 0.011, grad(0xd9dfe6, 0x7c8590, 1, 0.01, -0.01), 3, 7, n=11)
    q = p.inside((-0.06, -0.175, -0.062), (0, 180, 0)).inside((0, 0, 0), (0, 8, -28))   # the fish bone
    q.tube([(-0.07, 0, 0.004), (0.05, 0, 0.008)], 0.005, 0xfff6e2, 9, 5)
    for i in range(5): x = -0.045 + i * 0.02; l = 0.018 + 0.008 * math.sin(i); q.tube([(x - 0.008, l, 0.006), (x, 0, 0.007), (x - 0.008, -l, 0.006)], [0.0025, 0.004, 0.0025], 0xfff6e2, 9, 4)
    q.slab([(0.045, 0.02), (0.085, 0.0), (0.045, -0.022), (0.05, 0)], 0.007, 0xfff6e2, 9, (0, 0, 0.008), None, 0.003); q.disc(0.006, INK, 9, (0.06, 0.004, 0.016), None, 7); q.slab([(-0.065, 0.0), (-0.095, 0.022), (-0.088, 0.0), (-0.095, -0.022)], 0.004, 0xfff6e2, 9, (0, 0, 0.005))
    m = p.inside((0.09, 0.185, -0.0525), (0, 180, 0)).inside((0, 0, 0), (-10, -5, 20)); m.disc(0.024, 0x5b4030, 0, seg=10, ry=0.019, off=0.002)
    for i in range(4): a = 0.5 + i * 0.7; m.disc(0.0095, 0x5b4030, 0, (math.cos(a) * 0.035, math.sin(a) * 0.033, 0), None, 7, off=0.002)
    strap(p, 0.0, 0.01, 0.1); return p


# ------------------------------------------------------------------ what is shot: centred, 150 to 700 triangles
def p_spit():
    p = P("h_p_spit"); G = lambda x, y, z: mix(0x9cf58a, 0x3fae52, sst(0.6, -0.9, y))
    p.ball((0, 0, 0), 0.15, G, 5, 16, 11, warp=lambda x, y, z: (x * (1 + 0.1 * noise(x, y, z, 1.6)), y * (1 + 0.1 * noise(z, x, y, 1.6)), z * (1.05 + 0.1 * noise(y, z, x, 1.6)) + 0.12 * max(0, z) ** 2))
    for x, y, z, r in ((0.05, -0.05, 0.2, 0.04), (-0.04, 0.04, 0.25, 0.026), (0.12, 0.09, 0.08, 0.03)): p.ball((x, y, z), r, G, 5, 8, 6)
    p.ball((0.05, 0.09, -0.09), (0.035, 0.022, 0.022), W, 5, 7, 5, (0, 0, -30)); p.ball((-0.06, 0.05, -0.115), 0.02, 0xd8ffd0, 5, 7, 5)
    return p


def p_balloon():
    p = P("h_p_balloon"); B = lambda x, y, z: mix(mix(0x52c0fa, 0x1c74cc, sst(0.5, -0.9, y)), 0x8fe0ff, 0.4 * sst(0.4, 1, z))
    p.ball((0, 0.0, 0), (0.275, 0.3, 0.275), B, 5, 18, 13, warp=lambda x, y, z: (x * (1 - 0.12 * sst(0, -1, y)), y, z * (1 - 0.12 * sst(0, -1, y))))
    p.lathe([(0.022, 0.0), (0.02, -0.02), (0.05, -0.055), (0.056, -0.06), (0.04, -0.05)], 0x2487dd, 5, 10, "y", (0, -0.29, 0)); p.ring(0.024, 0.01, 0x1c74cc, 5, 10, 5, (0, -0.305, 0), ax="y")
    p.sheet([(-0.075, -0.05), (-0.07, 0.0), (-0.035, 0.05), (0.02, 0.075), (0.0, 0.045), (-0.035, 0.0), (-0.05, -0.05)], W, 5, (0, 0, 0), (-30, 200, 0), n=12, warp=lambda x, y, z: tuple(v * 0.283 / math.sqrt(x * x + y * y + 0.08) for v in (x, y * 1.06, 0.283)))
    for a, y in ((0.5, -0.1), (2.2, 0.05), (4, -0.05)): p.ball((math.cos(a) * 0.27, y, math.sin(a) * 0.27), (0.016, 0.026, 0.016), 0xc8efff, 5, 6, 5)
    return p


def p_confetti():
    p = P("h_p_confetti"); C = (W, YEL, BLU, GRN, W, PNK, VIO)
    for i in range(7):
        a = i * 2.4; r = 0.02 + 0.03 * math.sqrt(i); q = p.inside((math.cos(a) * r, 0.035 * math.sin(i * 1.7), math.sin(a) * r), (40 * math.sin(i * 2), i * 51, 30 * math.cos(i * 3)))
        q.slab([(-0.045, -0.03), (0.045, -0.03), (0.045, 0.03), (-0.045, 0.03)] if i % 3 else [(math.cos(t / 9 * TAU) * 0.04, math.sin(t / 9 * TAU) * 0.04) for t in range(9)], 0.003, C[i], 1 if i in (0, 4) else 9, rot=TOP)
    p.tube([(math.cos(t * 0.7) * 0.026 - 0.05 + t * 0.012, math.sin(t * 0.7) * 0.026 + 0.03, -0.08 + t * 0.012) for t in range(14)], 0.011, YEL, 9, 4, flat=0.25)
    return p


def p_whoopee():
    p = P("h_p_whoopee")
    p.lathe([(0.0, -0.1), (0.13, -0.095), (0.23, -0.065), (0.285, -0.025), (0.292, 0), (0.285, 0.025), (0.23, 0.07), (0.13, 0.105), (0.0, 0.11)], lambda x, y, z: mix(0xf4628f, 0xb82f64, sst(0.04, -0.09, y)), 9, 22, "y", crease=180)
    p.ring(0.295, 0.013, 0xc73a6c, 9, 24, 5, ax="y", flat=0.6)
    p.lathe([(0.06, 0.04), (0.042, -0.02), (0.05, -0.05), (0.065, -0.09), (0.05, -0.09), (0.03, -0.05)], 0xdf4a80, 9, 12, at=(0, 0, -0.33), scale=(1.1, 0.7, 1))
    for s in (-1, 1): p.ball((s * 0.075, 0.103, -0.08), (0.026, 0.013, 0.036), 0x2a1020, 5, 8, 6); p.ball((s * 0.13, 0.085, 0.0), (0.045, 0.02, 0.04), 0xff4f86, 9, 8, 5)
    p.ring(0.026, 0.012, 0x8c1f4c, 9, 12, 5, (0, 0.108, 0.02), ax="y")
    return p


def p_tshirt():
    """Free merch in flight: white parts take the colour."""
    p = P("h_p_tshirt")
    o = [(-0.12, 0.27), (-0.3, 0.2), (-0.46, 0.03), (-0.36, -0.06), (-0.27, 0.02), (-0.26, -0.28), (0.26, -0.28), (0.27, 0.02), (0.36, -0.06), (0.46, 0.03), (0.3, 0.2), (0.12, 0.27), (0.06, 0.225), (-0.06, 0.225)]
    wave = lambda x, y, z: (x, y, z + 0.035 * math.sin(x * 7 + y * 6) + 0.03 * sst(0.25, 0.46, abs(x)))
    n = []   # (denser outline, so that it flutters)
    for i in range(len(o)):
        a, b = o[i], o[(i + 1) % len(o)]; m = max(1, int(math.dist(a, b) / 0.1))
        n += [(a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m) for j in range(m)]
    q = p.inside(rot=(-90, 0, 0))
    q.slab(n, 0.02, lambda x, y, z: mix(W, 0xb8b8b8, sst(0.0, 0.8, noise(x, y, z, 5))), 1, bev=0.012, warp=wave, cut=0.15, crease=60)
    q.tube([(0.125, 0.27, 0.012), (0.065, 0.215, 0.014), (0, 0.2, 0.014), (-0.065, 0.215, 0.014), (-0.125, 0.27, 0.012)], 0.014, W, 6, 5, n=9, flat=0.8)
    q.star(0.11, 0xfff2c8, 6, (0, -0.02, 0), warp=lambda x, y, z: wave(x, y, 0.036), cut=0.06)
    for e in (-1, 1): q.disc(0.012, INK, 9, (0, 0, 0), None, 7, warp=lambda x, y, z, e=e: wave(x + e * 0.026, y * 1.5 - 0.0, 0.04))
    q.tube([wave(x, y, 0.038) for x, y in ((-0.035, -0.035), (-0.015, -0.052), (0.015, -0.052), (0.035, -0.035))], 0.006, INK, 9, 4, n=6)
    for s in (-1, 1): q.tube([wave(s * 0.445, 0.035, 0.0), wave(s * 0.365, -0.045, 0.0)], 0.022, W, 6, 5, flat=0.9)
    return p


def p_mustard():
    p = P("h_p_mustard"); M = lambda x, y, z: mix(0xffcb24, 0xd98a08, sst(0.4, -0.8, y))
    p.tube([(0.0, 0, 0.36), (0.02, 0.01, 0.24), (-0.02, 0.0, 0.12), (0.015, -0.006, 0.0), (0, 0, -0.12), (0, 0, -0.24), (0, 0, -0.32)], [0.012, 0.03, 0.045, 0.07, 0.095, 0.09, 0.045], lambda x, y, z: mix(0xffcb24, 0xd98a08, sst(0.05, -0.08, y)), 5, 11, n=15)
    for x, y, z, r in ((0.09, 0.03, 0.1, 0.03), (-0.08, -0.03, 0.2, 0.024), (0.04, -0.06, 0.32, 0.018)): p.ball((x, y, z), (r, r, r * 1.5), M, 5, 7, 6)
    p.ball((0.02, 0.07, -0.2), (0.018, 0.012, 0.05), 0xfff3b0, 5, 7, 5)
    return p


def p_potato():
    p = P("h_p_potato")
    p.ball((0, 0, 0), (0.24, 0.205, 0.3), lambda x, y, z: mix(mix(0xdcae66, 0xa36e36, sst(0.4, -0.8, y)), 0x7d5226, 0.8 * sst(0.45, 0.9, noise(x, y, z, 5))), 0, 16, 12, warp=lambda x, y, z: (x * (1 + 0.1 * noise(x, y, z, 1.3)), y * (1 + 0.1 * noise(y, z, x, 1.5)), z * (1 + 0.05 * noise(z, x, y, 1.2))))
    q = p.inside((0, 0.02, 0), (0, 0, 0))
    for s in (-1, 1): eye(q, (s * 0.075, 0.09, -0.225), 0.052, (s * -0.1, 0.05, -1), 0.42); q.tube([(s * 0.03, 0.17, -0.215), (s * 0.12, 0.14, -0.2)], 0.012, 0x6b4320, 0, 5)
    q.ball((0, -0.045, -0.272), (0.045, 0.05, 0.03), 0x4a2414, 5, 10, 7); q.ball((0, -0.068, -0.29), (0.026, 0.018, 0.016), 0xe8606a, 5, 7, 5)
    p.tube([(0.12, 0.13, 0.12), (0.15, 0.21, 0.13), (0.13, 0.25, 0.12)], [0.014, 0.012, 0.018], 0x9fc45a, 8, 5, n=5)
    return p


def p_tomato():
    p = P("h_p_tomato")
    p.lathe([(0.0, -0.215), (0.09, -0.21), (0.18, -0.16), (0.242, -0.05), (0.248, 0.03), (0.21, 0.13), (0.13, 0.19), (0.05, 0.185), (0.0, 0.155)], lambda x, y, z: mix(mix(0xf0402e, 0xa8181a, sst(0.05, -0.2, y)), 0xff8a4a, 0.5 * sst(0.1, 0.19, y)), 5, 20, "y", lump=lambda t, a: 1 + 0.045 * math.cos(t * 6) * sst(-0.2, 0.15, a), crease=180)
    for i in range(6): a = i / 6 * TAU + 0.3; c, s = math.cos(a), math.sin(a); p.tube([(0, 0.17, 0), (c * 0.07, 0.205, s * 0.07), (c * 0.14, 0.195, s * 0.14), (c * 0.185, 0.225, s * 0.185)], [0.02, 0.026, 0.018, 0.004], 0x3f9a42, 8, 5, flat=0.3, up=(0, 1, 0))
    p.tube([(0, 0.17, 0), (0.01, 0.235, 0), (0.035, 0.27, 0.01)], [0.02, 0.014, 0.017], 0x2f7a34, 8, 6)
    p.ball((0.09, 0.1, -0.185), (0.05, 0.026, 0.02), 0xffd8cc, 5, 8, 5, (-30, 25, -20))
    return p


def p_poop():
    """The pigeon's present, a polite cartoon swirl."""
    p = P("h_p_poop"); prof = [(0.0, -0.32), (0.17, -0.315), (0.235, -0.27), (0.245, -0.215), (0.215, -0.16), (0.17, -0.135), (0.19, -0.095), (0.185, -0.045), (0.145, 0.0), (0.115, 0.015), (0.13, 0.05), (0.115, 0.095), (0.075, 0.135), (0.05, 0.185), (0.03, 0.245), (0.0, 0.29)]
    p.lathe(prof, lambda x, y, z: mix(0xa86a36, 0x6b3d1a, sst(0.05, -0.3, y)), 5, 18, "y", crease=180, warp=lambda x, y, z: (x + 0.055 * sst(0.12, 0.29, y) ** 2, y + 0.16 * x * sst(-0.3, -0.12, y) * sst(0.3, 0.1, y), z))
    for s in (-1, 1): eye(p, (s * 0.062, -0.035, -0.17), 0.045, (s * -0.05, 0.1, -1), 0.45)
    p.tube([(-0.075, -0.17, -0.212), (-0.035, -0.205, -0.232), (0.035, -0.205, -0.232), (0.075, -0.17, -0.212)], 0.012, 0xfff3e0, 5, 5, n=7)
    return p


def p_lag():
    """Bad wifi made solid: a loading ring that never closes round a very small signal."""
    p = P("h_p_lag"); V = 0xa070ff
    for i in range(10):
        a = i / 10 * TAU; t = i / 9; p.ball((math.cos(a) * 0.33, math.sin(a) * 0.33, 0), 0.04 + 0.042 * t, mix(0x5a4a86, 0xc9a6ff, t), 5, 9, 7)
    q = p.inside((0, -0.07, 0))
    q.ball((0, 0, 0), 0.042, W, 5, 9, 7)
    for i, r in enumerate((0.1, 0.17)): q.ring(r, 0.022, (W, 0x8a80a6)[i], 5, 8, 6, (0, 0, 0), a=math.radians(48), b=math.radians(132))
    p.rbox((0.27, 0.036, 0.036), 0.012, 0xff4a5e, 9, (0.0, 0.01, -0.02), (0, 0, 45), s=0)
    return p


HAND = [blower, rake, tether, bubble, launcher, cannon, boomer, sniper, popper, grenade, potato, chickenl, gnomezooka, yoyo]
HAND2 = [noodle, straw, plunger]   # (with the gear: a pack stays under 900 KB)
SHIELD = [s_pizza, s_pan, s_deck, s_tray, s_lid]
SHOT = [p_spit, p_balloon, p_confetti, p_whoopee, p_tshirt, p_mustard, p_potato, p_tomato, p_poop, p_lag]


# ------------------------------------------------------------------ mod-crowd: the things of the street (W.propMesh)
def sign():
    p = P("h_sign"); board = lambda x, y, z: mix(mix(0xd6a869, 0xb98448, sst(0.1, -0.22, y)), 0x9a6d3a, 0.6 * sst(0.45, 0.9, noise(x, y, z, 7)))
    p.lathe([(0.024, -0.15), (0.027, -0.14), (0.024, 0.2), (0.026, 0.5), (0.023, 0.72), (0.02, 0.73)], lambda x, y, z: mix(0xb07a45, 0x7c5128, 0.5 + 0.5 * math.sin(y * 14 + x * 60)), 10, 7, "y", (0, 0, 0.022))
    o = [(-0.35, -0.21), (-0.2, -0.225), (0.05, -0.215), (0.3, -0.225), (0.35, -0.2), (0.345, 0.05), (0.35, 0.2), (0.3, 0.225), (0.27, 0.19), (0.1, 0.222), (-0.15, 0.215), (-0.345, 0.225), (-0.35, 0.0)]
    q = p.inside((0, 0.9, 0), (0, 0, -2)); bend = lambda x, y, z: (x, y, z + 0.07 * x * x - 0.01)
    q.slab(o, 0.014, board, 0, bev=0.003, warp=bend)
    f = q.inside((0, 0, -0.0285), FRONT); f.text("TELL ME", 0.145, 0x26202e, 9, (0, 0.105, 0), off=0.0, sx=0.88); f.text("A STORY", 0.145, 0x26202e, 9, (0, -0.03, 0), off=0.0, sx=0.86)
    f.tube([(-0.26, -0.115, 0.001), (-0.1, -0.105, 0.001), (0.1, -0.115, 0.001)], 0.007, RED, 9, 4, flat=0.3, up=(0, 0, 1))
    f.disc(0.045, 0xffc21f, 9, (0.21, -0.14, 0), off=0.0, seg=14)
    for e in (-1, 1): f.disc(0.006, INK, 9, (0.21 + e * 0.015, -0.13, 0), None, 6, 0.01, off=0.002)
    f.tube([(0.188, -0.15, 0.002), (0.21, -0.166, 0.002), (0.232, -0.15, 0.002)], 0.004, INK, 9, 4, n=6)
    b = q.inside((0, 0, 0.0165)); b.sheet([(0, -0.11), (0.11, 0.0), (0.105, 0.06), (0.055, 0.075), (0, 0.035), (-0.055, 0.075), (-0.105, 0.06), (-0.11, 0.0)], 0xe0455a, 9, (-0.17, 0, 0), off=0.0, warp=lambda x, y, z: (x, y, z + 0.07 * (x - 0.17) ** 2 - 0.008))
    for y, a in ((0.08, 6), (-0.12, -8)): q.rbox((0.17, 0.05, 0.006), 0.002, 0xd9cfb0, 6, (0, y, 0.043), (0, 0, a), s=0); 
    for s in (-1, 1): q.rbox((0.05, 0.045, 0.004), 0.001, 0xd9cfb0, 6, (s * 0.33, s * 0.19, -0.02), (0, 0, 45), s=0)
    p.ao = 0.15; return p


def tin():
    """The tin mug with a few coins in it."""
    p = P("h_cup")
    p.lathe([(0.07, 0.0), (0.076, 0.006), (0.077, 0.05), (0.079, 0.15), (0.084, 0.174), (0.085, 0.18), (0.08, 0.178), (0.074, 0.15), (0.072, 0.09), (0.0, 0.088)], lambda x, y, z: mix(mix(0xf2f0e8, 0xc9c6bb, sst(0.1, 0.0, y)), 0x3b6cc0, 1.0 * (y > 0.17)), 9, 18, "y", lump=lambda t, a: 1 - 0.06 * math.exp(-((t - 2.2) ** 2 * 4 + ((a - 0.07) * 30) ** 2)))
    p.tube([(0.076, 0.145, 0), (0.115, 0.145, 0), (0.125, 0.1, 0), (0.108, 0.055, 0), (0.077, 0.045, 0)], 0.0085, 0xe4e1d6, 9, 6, n=9, flat=0.7, up=(0, 0, 1))
    for i in range(7): a = i * 2.4; p.lathe([(0.021, -0.002), (0.0215, 0.0), (0.021, 0.002)], (0xffc21f, STEEL, 0xc77a3a)[i % 3], 3, 10, "y", (math.cos(a) * 0.045, 0.094 + i * 0.003, math.sin(a) * 0.045), (14 * math.sin(i * 2), 0, 14 * math.cos(i * 3)))
    for y, x, z in ((0.045, 0.3, 0.6), (0.12, 2.8, 0.4)): p.disc(0.009, 0x4a4650, 3, (0, y, 0), (0, math.degrees(x), 0), 7, cylx=0.0785, off=0.001)   # chips in the enamel
    p.ao = 0.08; return p


def blanket():
    """A patchwork blanket with fringes, not quite flat."""
    p = P("h_blanket"); nx, nz, C = 9, 13, (0x7b52c7, 0xf2b134, 0x9a72dd, 0xd9556f, 0x3aa6a0, 0x5d3aa6)
    X = lambda i: (i / nx - 0.5) * 0.88; Z = lambda j: (j / nz - 0.5) * 1.2
    up = lambda x, z: 0.045 + 0.012 * math.sin(x * 9 + z * 4) + 0.009 * math.sin(z * 11 - x * 3)
    vs = [(X(i), up(X(i), Z(j)), Z(j)) for j in range(nz + 1) for i in range(nx + 1)]; n = nx + 1
    edge = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(nz)] + [(i, nz) for i in range(nx, 0, -1)] + [(0, j) for j in range(nz, 0, -1)]
    b = len(vs); vs += [(X(i) * 1.01, 0.004, Z(j) * 1.01) for i, j in edge]
    top = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(nz) for i in range(nx)]
    def cloth(x, y, z):
        i, j = int((x / 0.88 + 0.5) * nx), int((z / 1.2 + 0.5) * nz)
        if j in (0, nz - 1): return hx(0x4b2f8f)
        if i in (0, nx - 1): return hx(0xf2b134)
        return hx(C[(i * 5 + j * 3 + (i * j) % 4) % 6])
    p.mesh(vs, top, Face(cloth), 6, crease=80, out=False)
    m = len(edge); p.mesh(vs, [(edge[k][1] * n + edge[k][0], edge[(k + 1) % m][1] * n + edge[(k + 1) % m][0], b + (k + 1) % m, b + k) for k in range(m)], 0xd9992a, 6, crease=80, out=False)
    for i in range(1, nx):   # seams
        p.tube([(X(i), up(X(i), Z(j)) + 0.002, Z(j)) for j in range(0, nz + 1, 2)] + [(X(i), up(X(i), Z(nz)) + 0.002, Z(nz))], 0.003, 0xf7ead0, 6, 3, ends=False) if i in (3, 6) else None
    for s in (-1, 1):
        for i in range(15): x = (i / 14 - 0.5) * 0.86; p.tube([(x, 0.03, s * 0.6), (x + 0.006 * math.sin(i * 3), 0.012, s * 0.628), (x + 0.01 * math.sin(i * 5), 0.006, s * 0.655)], [0.008, 0.008, 0.012], 0xf7ead0, 6, 4)
    p.ao = 0.12; return p


def cart():
    """The Duchess's shopping cart: everything she owns, tied down."""
    p = P("h_cart"); S = 0xb4bcc6
    def rim(y, w, d, z0): return [(-w, y, z0 - d), (w, y, z0 - d), (w, y, z0 + d), (-w, y, z0 + d)]
    lo, hi = rim(0.52, 0.27, 0.42, -0.02), rim(0.98, 0.34, 0.5, 0.0)
    for r, t in ((lo, 0.012), (hi, 0.016)): p.tube([q for a, b in zip(r, r[1:] + r[:1]) for q in (a, tuple((a[i] + b[i]) / 2 for i in range(3)))], t, S, 3, 5, closed=True)
    for e in range(4):   # the wire sides
        a0, a1, b0, b1 = lo[e], lo[(e + 1) % 4], hi[e], hi[(e + 1) % 4]; n = 6 if e % 2 == 0 else 9
        for i in range(n + 1): t = i / n; p.tube([tuple(a0[k] + (a1[k] - a0[k]) * t for k in range(3)), tuple(b0[k] + (b1[k] - b0[k]) * t for k in range(3))], 0.0055, S, 3, 3, ends=False)
        for h in (0.35, 0.68): A, B = [[u[k] + (v[k] - u[k]) * h for k in range(3)] for u, v in ((a0, b0), (a1, b1))]; p.tube([A, B], 0.0055, S, 3, 3, ends=False)
    p.rbox((0.54, 0.012, 0.84), 0.004, 0x8b939e, 3, (0, 0.52, -0.02), s=0)
    for s in (-1, 1):
        p.tube([(s * 0.34, 0.98, 0.5), (s * 0.33, 1.05, 0.58)], 0.014, S, 3, 6); p.tube([(s * 0.27, 0.52, 0.38), (s * 0.29, 0.3, 0.43), (s * 0.3, 0.19, 0.4), (s * 0.27, 0.185, 0.0), (s * 0.22, 0.2, -0.42)], 0.014, S, 3, 6, n=9); p.tube([(s * 0.27, 0.52, -0.3), (s * 0.27, 0.19, -0.1)], 0.012, S, 3, 5)
        for z, x, a in ((-0.42, 0.22, 18), (0.4, 0.3, -8)):
            w = p.inside((s * x, 0.075, z), (0, a, 0)); w.lathe([(0.03, -0.018), (0.068, -0.02), (0.075, -0.012), (0.075, 0.012), (0.068, 0.02), (0.03, 0.018)], 0x2a2c32, 9, 12, "x"); w.tube([(0.028, 0.0, 0), (0.028, 0.08, 0), (0, 0.105, 0), (-0.028, 0.08, 0), (-0.028, 0, 0)], 0.009, STEEL2, 3, 4, flat=0.6)
    p.tube([(-0.36, 1.05, 0.6), (0.36, 1.05, 0.6)], 0.023, RED, 9, 8)
    # what is in it: bin bags, a teddy, a radio, a plant, a rolled mat, a lampshade
    bag = lambda c: (lambda x, y, z: mix(c, mix(c, 0, 0.5), sst(0.5, -0.8, y)))
    lump = lambda x, y, z: (x * (1 + 0.13 * noise(x, y, z, 2.1)), y * (1 + 0.1 * noise(z, x, y, 2)), z * (1 + 0.13 * noise(y, z, x, 2.3)))
    for at, r, c in (((-0.12, 0.78, -0.2), (0.21, 0.25, 0.23), 0x34406a), ((0.14, 0.76, 0.16), (0.18, 0.24, 0.25), 0x6a3f8f), ((-0.14, 0.8, 0.26), (0.17, 0.22, 0.18), 0xe0d6c0)):
        p.ball(at, r, bag(c), 9, 11, 8, warp=lump); p.lathe([(0.02, 0), (0.028, 0.03), (0.06, 0.06), (0.03, 0.055)], c, 9, 7, "y", (at[0], at[1] + r[1] * 0.93, at[2]))
    t = p.inside((0.15, 1.05, -0.32), (-8, 14, -6)); fur = lambda x, y, z: mix(0xc08a50, 0x8f5f30, sst(0.3, -0.8, y))
    t.ball((0, 0, 0), (0.095, 0.11, 0.085), fur, 6, 10, 7); t.ball((0, 0.15, -0.01), 0.08, fur, 6, 10, 7); t.ball((0, 0.135, -0.075), (0.036, 0.03, 0.03), 0xe8c79a, 6, 8, 5); t.ball((0, 0.15, -0.105), (0.012, 0.009, 0.008), INK, 5, 6, 4)
    for s in (-1, 1): t.ball((s * 0.06, 0.215, 0), (0.03, 0.03, 0.02), fur, 6, 7, 5); t.ball((s * 0.03, 0.17, -0.075), 0.009, INK, 5, 6, 4); t.ball((s * 0.1, 0.03, -0.04), (0.03, 0.055, 0.03), fur, 6, 7, 5, (30, 0, s * 35))
    r = p.inside((-0.08, 1.09, -0.02), (0, 20, 0)); r.rbox((0.3, 0.17, 0.1), 0.02, 0xd9402f, 9)
    for s in (-1, 1): r.disc(0.05, 0x24262c, 9, (s * 0.085, -0.015, -0.05), FRONT, 12); r.ring(0.05, 0.006, STEEL, 3, 12, 4, (s * 0.085, -0.015, -0.051))
    r.tube([(-0.13, 0.08, 0), (-0.12, 0.13, 0), (0.12, 0.13, 0), (0.13, 0.08, 0)], 0.009, 0x24262c, 9, 5); r.tube([(0.12, 0.085, 0.03), (0.2, 0.33, 0.03)], 0.004, STEEL, 3, 4)
    m = p.inside((0.27, 1.05, 0.08), (0, 4, 0)); m.lathe([(0.065, -0.42), (0.07, -0.4), (0.07, 0.4), (0.065, 0.42)], Face(lambda x, y, z: 0x3aa6b9), 6, 10); m.ring(0.072, 0.008, YEL, 6, 10, 4, (0, 0, -0.2)); m.ring(0.072, 0.008, YEL, 6, 10, 4, (0, 0, 0.2))
    g = p.inside((-0.22, 0.98, 0.36)); g.lathe([(0.055, 0), (0.075, 0.11), (0.082, 0.11), (0.08, 0.13), (0.06, 0.125)], 0xc06a40, 0, 10, "y")
    for i in range(7): a = i * 0.9; c, s = math.cos(a), math.sin(a); g.tube([(0, 0.1, 0), (c * 0.05, 0.22, s * 0.05), (c * 0.12, 0.27, s * 0.12), (c * 0.17, 0.23, s * 0.17)], [0.01, 0.022, 0.022, 0.004], mix(0x4fa03a, 0x2f7a34, (i % 3) / 2), 8, 4, flat=0.25, up=(0, 1, 0))
    f = p.inside((0, 0.86, -0.51), (-8, 180, 0)); f.rbox((0.34, 0.17, 0.012), 0.004, CARD, 0, s=0); f.text("HER GRACE", 0.062, 0x26202e, 9, (0, -0.01, 0.007), off=0.002, sx=0.85); f.sheet([(-0.04, 0.03), (-0.045, 0.07), (-0.02, 0.05), (0, 0.078), (0.02, 0.05), (0.045, 0.07), (0.04, 0.03)], 0xf0a818, 9, (0, 0.005, 0.007), off=0.002)
    p.ao = 0.3; return p


def peel():
    """A banana peel, face down, waiting."""
    p = P("h_peel"); A = lambda x, y, z: mix(mix(0xffd93a, 0xe2a61a, sst(0.1, 0.0, y)), 0x7a4a1c, 0.8 * sst(0.5, 0.85, noise(x, y, z, 17)) + 0.7 * sst(0.2, 0.25, math.hypot(x, z)))
    for i, (a, l) in enumerate(((0.2, 0.22), (1.75, 0.18), (3.2, 0.215), (4.75, 0.185))):
        c, s = math.cos(a), math.sin(a); L = smooth([(0.012, 0.128, 0), (0.05, 0.12, 0), (0.095, 0.065, 0), (0.14, 0.018, 0), (l * 0.92, 0.012, 0), (l, 0.026, 0)], 10)
        for up, col, k, sg in ((0.006, A, 9, 1), (-0.004, 0xf6e6b0, 0, -1)):
            vs = []
            for j, v in enumerate(L):
                w = 0.047 * math.sin(math.pi * min(1, 0.22 + 0.76 * j / 9)) ** 0.7
                for q in (-1, -0.4, 0.4, 1): vs.append((v.x * c - s * w * q, max(0.003, v.y + up - 0.012 * q * q), v.x * s + c * w * q))
            fs = [(j * 4 + i, j * 4 + i + 1, (j + 1) * 4 + i + 1, (j + 1) * 4 + i) for j in range(9) for i in range(3)]
            p.mesh(vs, [f if sg > 0 else f[::-1] for f in fs], col, k, crease=80, out=False)
    p.tube([(0, 0.11, 0), (0.004, 0.15, 0.004), (0.016, 0.176, 0.008)], [0.034, 0.016, 0.017], lambda x, y, z: mix(0xf2c42c, 0x6b4a22, sst(0.13, 0.165, y)), 9, 8, n=6)
    p.disc(0.017, 0x2166c4, 9, (0.08, 0.098, 0.02), (-48, 75, 0), 9, off=0.0)
    p.ao = 0.1; return p


def pad():
    """The bounce pad: a rubber ring, springs, a padded pink drum with a star that begs to be jumped on."""
    p = P("h_pad")
    p.lathe([(0.98, 0.0), (1.0, 0.03), (0.985, 0.1), (0.95, 0.14), (0.9, 0.15), (0.86, 0.12)], lambda x, y, z: mix(0x2b2547, 0x14122a, sst(0.12, 0.0, y)), 9, 36, "y")
    for i in range(12): a = i / 12 * TAU; p.rbox((0.11, 0.05, 0.05), 0.012, YEL if i % 2 else TEA, 9, (math.cos(a) * 0.93, 0.15, math.sin(a) * 0.93), (0, -math.degrees(a), 0), s=0)
    for i in range(18):   # springs
        a = (i + 0.5) / 18 * TAU; r = 0.875; c, s = math.cos(a) * r, math.sin(a) * r; p.lathe([(0.02, 0.1)] + [((0.03, 0.018)[j % 2], 0.112 + j * 0.018) for j in range(7)], STEEL, 3, 6, "y", (c, 0, s), crease=30)
    p.lathe([(0.8, 0.12), (0.85, 0.15), (0.875, 0.2), (0.86, 0.245), (0.82, 0.265), (0.74, 0.262), (0.72, 0.25), (0.0, 0.25)], lambda x, y, z: mix(0xff6fa0, 0xc7356c, sst(0.26, 0.14, y)), 9, 36, "y", crease=40)
    for i in range(12): a = i / 12 * TAU; p.ball((math.cos(a) * 0.79, 0.264, math.sin(a) * 0.79), (0.018, 0.008, 0.018), 0xffd9e6, 9, 6, 4)
    p.lathe([(0.7, 0.25), (0.695, 0.262), (0.56, 0.262), (0.555, 0.25)], 0xfff3e4, 9, 32, "y", crease=30)
    for i in range(8): a = (i + 0.5) / 8 * TAU; p.inside((math.cos(a) * 0.63, 0.263, math.sin(a) * 0.63), (0, 90 - math.degrees(a), 0)).sheet([(-0.055, -0.04), (0, 0.045), (0.055, -0.04), (0, -0.012)], RED, 9, rot=TOP, off=0.003)
    p.slab([(math.sin(i / 5 * math.pi) * (0.47 if i % 2 == 0 else 0.25), math.cos(i / 5 * math.pi) * (0.47 if i % 2 == 0 else 0.25)) for i in range(10)], 0.024, lambda x, y, z: mix(0xffd63c, 0xf0a010, sst(0.1, 0.45, math.hypot(x, y))), 9, (0, 0.272, 0), TOP, 0.014)
    f = p.inside((0, 0.296, 0), TOP)
    for e in (-1, 1): f.ball((e * 0.085, 0.05, 0), (0.032, 0.05, 0.012), INK, 5, 9, 5); f.ball((e * 0.085 + 0.01, 0.07, 0.01), (0.01, 0.014, 0.005), W, 5, 5, 4)
    f.tube([(-0.11, -0.05, 0), (-0.05, -0.105, 0), (0.05, -0.105, 0), (0.11, -0.05, 0)], 0.014, INK, 9, 5, n=8, flat=0.6, up=(0, 0, 1))
    p.ao = 0.25; return p


def ufo():
    """The saucer that borrows cows: riveted panels, a dent, landing lights, a glass dome with its driver, a sticker."""
    p = P("h_ufo"); T = lambda x, y, z: mix(mix(0xcdd5df, 0x77818f, sst(0.4, -0.4, y)), 0x9fb0d8, 0.35 * sst(0.2, 0.8, noise(x, y, z, 1.4)))
    dent = lambda x, y, z: (lambda d: (x * (1 - 0.05 * d), y - 0.12 * d, z * (1 - 0.05 * d)))(math.exp(-((x - 1.5) ** 2 + (z - 0.9) ** 2) / 0.12) * (y > 0))
    p.lathe([(0.0, -0.46), (0.5, -0.47), (0.62, -0.42), (0.95, -0.4), (1.5, -0.32), (2.0, -0.2), (2.35, -0.09), (2.48, -0.02), (2.5, 0.03), (2.46, 0.09), (2.3, 0.14), (1.8, 0.27), (1.35, 0.38), (1.14, 0.45), (1.12, 0.52), (1.02, 0.54), (0.0, 0.54)], T, 3, 40, "y", crease=28, warp=dent)
    for i in range(20): a = i / 20 * TAU; c, s = math.cos(a), math.sin(a); p.tube([(c * 1.2, 0.435, s * 1.2), (c * 1.8, 0.275, s * 1.8), (c * 2.36, 0.125, s * 2.36)], 0.014, 0x5f6875, 3, 3, ends=False) if i != 2 else None
    for i in range(10): a = (i + 0.5) / 10 * TAU; c, s = math.cos(a), math.sin(a); p.ball((c * 1.62, 0.335, s * 1.62), (0.13, 0.05, 0.1), 0x223048, 5, 9, 5, (0, -math.degrees(a), -14))   # portholes
    for i in range(16):
        a = i / 16 * TAU; c, s = math.cos(a), math.sin(a); col = (0xff4f86, 0xffc21f, 0x3fe07a, 0x4fc0ff)[i % 4]; p.lathe([(0.13, 0), (0.13, 0.03), (0.1, 0.04)], 0x4a525e, 3, 9, "y", (c * 2.14, -0.145, s * 2.14), (0, 0, 0), (1, -1, 1)); p.ball((c * 2.14, -0.2, s * 2.14), (0.1, 0.09, 0.1), lambda x, y, z, q=col: mix(q, W, 0.6 * sst(0.2, -1, y)), 5, 9, 6)
    for r, y, t in ((0.5, -0.47, 0.05), (0.32, -0.49, 0.035)): p.ring(r, t, 0x59f0c8, 5, 22, 6, (0, y, 0), ax="y")
    p.disc(0.27, 0xd8fff0, 5, (0, -0.49, 0), (90, 0, 0), 14)
    p.ring(1.08, 0.055, YEL, 9, 30, 6, (0, 0.55, 0), ax="y")
    # the dome: bars, glass tinted, and the driver as a shape behind it
    gl = lambda x, y, z: mix(mix(0x7fe0d0, 0xd6fff4, sst(0.3, 1, y)), 0x3aa08f, sst(0.35, 0.0, y) * 0.7)
    p.lathe([(1.0, 0.53), (0.99, 0.68), (0.9, 0.92), (0.72, 1.12), (0.45, 1.25), (0.2, 1.295), (0.0, 1.3)], lambda x, y, z: gl(x, (y - 0.5) / 0.8, z), 5, 24, "y", crease=180)
    for a in (0.0, 2.094, 4.189): c, s = math.cos(a + 1.57), math.sin(a + 1.57); p.tube([(c * r, y, s * r) for r, y in ((1.01, 0.55), (0.995, 0.7), (0.905, 0.93), (0.72, 1.135), (0.45, 1.265), (0.1, 1.315))], 0.028, 0xaab4c0, 3, 5)
    fr = p.inside((0, 0.84, 0), FRONT); on = lambda x, y, z: (lambda R: (x, y, math.sqrt(max(0.01, R * R - x * x))))(0.965 if y < 0 else 0.965 - 0.36 * y)
    fr.sheet([(math.cos(i / 16 * TAU) * 0.27 * (1 if math.sin(i / 16 * TAU) > 0 else 0.72), math.sin(i / 16 * TAU) * 0.26 + 0.02) for i in range(16)], 0x4fae4f, 5, warp=on)
    for e in (-1, 1): fr.sheet([(e * 0.115 + math.cos(i / 10 * TAU) * 0.085, 0.04 + math.sin(i / 10 * TAU) * 0.1 + math.cos(i / 10 * TAU) * e * 0.03) for i in range(10)], 0x10131a, 5, warp=lambda x, y, z: (lambda v: (v[0], v[1], v[2] + 0.012))(on(x, y, z))); fr.sheet([(e * 0.115 - 0.02 + math.cos(i / 6 * TAU) * 0.022, 0.09 + math.sin(i / 6 * TAU) * 0.022) for i in range(6)], W, 5, warp=lambda x, y, z: (lambda v: (v[0], v[1], v[2] + 0.022))(on(x, y, z)))
    p.tube([(0, 1.29, 0), (0.05, 1.45, 0), (0.0, 1.58, 0.02)], 0.018, STEEL2, 3, 5, n=6); p.ball((0, 1.62, 0.02), 0.06, 0xff4f86, 5, 9, 6)
    st = p.inside((0, 0.215, 1.99), (-72.5, 0, 0)).inside((0, 0, 0), (0, 0, 180)); st.patch(0.8, 0.26, 0xfff6e0, 9, off=0.02); st.text("I     COWS", 0.17, INK, 9, off=0.03, sx=0.9); st.sheet([(0, -0.06), (0.06, 0.0), (0.055, 0.035), (0.03, 0.042), (0, 0.02), (-0.03, 0.042), (-0.055, 0.035), (-0.06, 0.0)], RED, 9, (-0.2, 0.01, 0), off=0.03)
    p.ao = 0.8; return p


def crate():
    """The parcel that falls from the sky: planks, a red ribbon with a bow, stamps nobody read."""
    p = P("h_crate"); C = (0xcf9f63, 0xc08d50, 0xd8ab70, 0xb98448)
    p.rbox((0.8, 0.8, 0.8), 0.01, 0x7a5630, 10, (0, 0.45, 0), s=0)
    for f, rot in enumerate(((0, 0, 0), (0, 90, 0), (0, 180, 0), (0, 270, 0), (-90, 0, 0))):
        q = p.inside((0, 0.45, 0), rot)
        for i in range(5): x = -0.352 + i * 0.176; q.rbox((0.168, 0.88, 0.035), 0.007, lambda a, b, c, k=C[(i * 3 + f) % 4]: mix(k, 0x8a5f34, 0.45 * sst(0.2, 0.9, noise(a * 5, b, c, 9))), 0, (x, 0, 0.418), (0, 0, 0.6 * math.sin(i * 5 + f)), s=0)
        if f < 4:
            for y in (-0.385, 0.385): q.rbox((0.9, 0.11, 0.035), 0.008, C[(f + (y > 0)) % 4], 0, (0, y, 0.44), s=0)
            for sx in (-1, 1):
                for sy in (-1, 1): q.screw((sx * 0.34, sy * 0.385, 0.459), None, 0.014, 0x6b7079, slot=False)
            q.patch(0.13, 0.9, lambda x, y, z: mix(0xf04438, 0xb82420, sst(0.1, -0.4, y)), 6, (0, 0, 0.0), ny=1, off=0.462)
        else: q.patch(0.13, 0.93, RED, 6, (0, 0, 0), off=0.44); q.patch(0.93, 0.13, RED, 6, (0, 0, 0), off=0.443)
    for y in (0.45,): 
        for rot in (0, 90, 180, 270): p.inside((0, y, 0), (0, rot, 0)).patch(0.88, 0.13, lambda x, yy, z: mix(0xf04438, 0xc42a24, 0.5), 6, off=0.4395)
    b = p.inside((0, 0.905, 0))
    for s in (-1, 1):
        b.tube([(0, 0.02, 0), (s * 0.1, 0.1, 0.02), (s * 0.22, 0.11, 0.03), (s * 0.24, 0.05, 0.02), (s * 0.12, 0.015, 0), (0, 0.02, 0)], 0.055, lambda x, y, z: mix(0xff5648, 0xb82420, sst(0.02, -0.05, y)), 9, 6, n=14, flat=0.16, up=(0, 0, 1), ends=False)
        b.tube([(0, 0.02, 0), (s * 0.1, 0.02, 0.13), (s * 0.17, 0.008, 0.26), (s * 0.24, 0.012, 0.36)], 0.05, 0xe23c30, 9, 5, n=8, flat=0.14, up=(0, 1, 0))
    b.ball((0, 0.035, 0), (0.05, 0.042, 0.05), 0xe83c30, 6, 10, 6)
    for rot, s in ((0, 1), (180, 1), (90, 0), (270, 0)):
        q = p.inside((0, 0.45, 0), (0, rot, 0)); q.text("OOPS" if s else "THIS WAY", 0.13 if s else 0.085, 0xf2e4c4, 9, (-0.255, 0.22, 0.437) if s else (-0.25, 0.2, 0.437), off=0.002, sx=0.7); 
        q.sheet([(0, 0.09), (0.07, 0.0), (0.03, 0.0), (0.03, -0.09), (-0.03, -0.09), (-0.03, 0.0), (-0.07, 0.0)], 0xf2e4c4, 9, (0.24, -0.2, 0.437), (0, 0, 180 if s else 0), off=0.002)
    p.ao = 0.3; return p


def chute():
    """A parachute sewn from eight scalloped panels, with its lines."""
    p = P("h_chute"); n = 8; m = 4; prof = [(0.0, 0.66), (0.3, 0.64), (0.62, 0.55), (0.9, 0.38), (1.1, 0.16), (1.2, -0.06)]
    def at(i, j, off=0.0):
        a = i / (n * m) * TAU; r, y = prof[j]; f = abs(math.sin(i / m * math.pi)); k = j / 5
        return (math.cos(a) * r * (1 - 0.05 * k * (1 - f)) * (1 + off), 2.6 + y + 0.05 * f * k + (0.1 * f if j == 5 else 0) + off * 0.4, math.sin(a) * r * (1 - 0.05 * k * (1 - f)) * (1 + off))
    N = n * m
    for w, c in ((0, 0xf4508a), (1, 0xfff3e2)):
        for off, sg in ((0.0, 1), (-0.02, -1)):
            vs = [at(i, j, off) for j in range(6) for i in range(N)]; fs = [(j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N) for j in range(5) for i in range(N) if i // m % 2 == w]
            p.mesh(vs, [f if sg < 0 else f[::-1] for f in fs], (lambda x, y, z, c=c: mix(c, mix(c, 0x5a2050, 0.35), sst(3.1, 2.5, y))) if sg > 0 else mix(c, 0x3a1540, 0.35), 6, crease=80, out=False)
    p.lathe([(0.1, 3.24), (0.12, 3.26), (0.1, 3.29), (0.03, 3.31)], YEL, 6, 12, "y")
    for i in range(n):
        x, y, z = at(i * m, 5); a = (x * 0.1, 1.42, z * 0.1); p.tube([(x, y, z), tuple((u + v) / 2 + (0, -0.03, 0)[k] for k, (u, v) in enumerate(zip((x, y, z), a))), a], 0.009, 0xf4efe2, 6, 4, ends=False)
    for s in (-1, 1): p.tube([(0, 1.42, 0), (s * 0.05, 1.25, 0), (s * 0.12, 0.98, 0)], 0.022, 0xe0a52c, 6, 5, flat=0.4)
    p.ring(0.045, 0.016, STEEL, 3, 12, 6, (0, 1.42, 0)); p.ao = 0.6; return p


def pin():
    """The baker's rolling pin: floury, well used, taken off the hook in anger."""
    p = P("h_pin"); wood = lambda x, y, z: mix(mix(0xdca868, 0xb57c3e, 0.5 + 0.5 * math.sin(math.atan2(y, x) * 3 + z * 7)), 0xfff8ea, 0.8 * sst(0.1, 0.7, noise(x, y, z, 9)) * sst(-0.02, 0.05, y))
    p.lathe([(0.03, -0.092), (0.055, -0.096), (0.062, -0.11), (0.063, -0.4), (0.062, -0.69), (0.055, -0.704), (0.03, -0.708)], wood, 10, 16)
    for s in (0, 1):
        q = p.inside((0, 0, -0.8 * s), FRONT if s else None); q.lathe([(0.014, -0.1), (0.017, -0.085), (0.026, -0.05), (0.027, -0.02), (0.023, 0.02), (0.027, 0.045), (0.029, 0.06), (0.02, 0.078)], lambda x, y, z: mix(0xa8623a, 0x7a4022, 0.5 + 0.5 * math.sin(z * 50)), 10, 11)
        q.lathe([(0.03, -0.094), (0.032, -0.09), (0.03, -0.086)], STEEL, 3, 10)
    for z, a in ((-0.2, 20), (-0.55, -50), (-0.42, 140)): p.sheet([(-0.012, -0.02), (0.014, -0.012), (0.018, 0.012), (0, 0.022), (-0.016, 0.01)], 0xf0dcb0, 0, (0, 0, z), (-90, 0, 0) if a == 20 else (0, a, 0), cyl=0.063, off=0.0015)
    p.ao = 0.12; return p


# ------------------------------------------------------------------ on your back and in your fire drill
def jetpack():
    """The Bean jetpack: two tins of beans, some plumbing, no paperwork."""
    p = P("h_jetpack")
    for s in (-1, 1):
        q = p.inside((s * 0.14, 0, 0))
        q.lathe([(0.105, -0.25), (0.117, -0.255), (0.121, -0.245), (0.117, -0.235), (0.117, -0.2)] + [(0.117 + 0.003 * (i % 2), -0.19 + i * 0.012) for i in range(5)] + [(0.117, -0.12), (0.117, 0.17)] + [(0.117 + 0.003 * (i % 2), 0.18 + i * 0.012) for i in range(4)] + [(0.117, 0.235), (0.121, 0.245), (0.117, 0.255), (0.108, 0.255), (0.105, 0.24), (0.0, 0.238)], grad(0xd3dae2, 0x8a94a0, 1, 0.2, -0.25), 3, 20, "y", crease=70)
        q.lathe([(0.1185, -0.125), (0.1195, -0.12), (0.1195, 0.165), (0.1185, 0.17)], lambda x, y, z: mix(0xe8622a, 0xb83c18, sst(0.1, -0.12, y)), 9, 20, "y", crease=30)
        q.lathe([(0.12, 0.055), (0.1207, 0.058), (0.1207, 0.125), (0.12, 0.128)], 0xffd23f, 9, 20, "y", crease=30)
        for a in (0,): q.text("BEANS", 0.062, 0x7a1a12, 9, (0, 0.092, 0), (0, a + s * 14, 0), cylx=0.1212, sx=0.86)
        f = q.inside((0, -0.035, 0), (0, s * 14, 0))   # the picture on the tin, on your back's outside (+z)
        f.sheet([(math.cos(i / 14 * TAU) * 0.062, math.sin(i / 14 * TAU) * 0.055) for i in range(14)], 0xfff3d6, 9, cylx=0.12)
        for x, y, a in ((-0.022, 0.012, 20), (0.022, 0.015, -30), (0.0, -0.018, 80)): f.ball((x, y, 0.1215), (0.02, 0.013, 0.007), lambda u, v, w: mix(0xb5532a, 0x7a2c14, sst(0.4, -0.8, v)), 5, 8, 5, (0, 0, a))
        # the lid, opened with a knife and pushed back
        l = q.inside((0, 0.25, 0.1), (-50, 0, 0)); l.lathe([(0.0, 0.0), (0.075, 0.002), (0.1, 0.0), (0.103, 0.006), (0.0, 0.007)], STEEL, 3, 16, "y", (0, 0, 0.095), crease=30)
        q.ball((0, 0.232, 0), (0.098, 0.03, 0.098), lambda x, y, z: mix(0xb5532a, 0x8a3416, 0.5 + 0.5 * noise(x, y, z, 9)), 5, 12, 6)
        for i in range(4): a = i * 1.6; q.ball((math.cos(a) * 0.05, 0.262, math.sin(a) * 0.05), (0.025, 0.015, 0.016), 0xc9662f, 5, 7, 5, (0, i * 50, 10))
        # nozzles
        q.lathe([(0.05, -0.25), (0.05, -0.27), (0.04, -0.29), (0.055, -0.33), (0.085, -0.4), (0.089, -0.41), (0.078, -0.405), (0.045, -0.33), (0.0, -0.31)], lambda x, y, z: mix(mix(0x6b727d, 0x3a3f48, sst(-0.28, -0.4, y)), 0xb06a3a, 0.7 * sst(-0.36, -0.4, y)), 3, 16, "y", crease=50)
        for i in range(4): a = i / 4 * TAU + 0.8; q.lathe([(0.009, 0), (0.009, 0.008), (0.005, 0.011)], 0x4a4f59, 3, 6, "y", (math.cos(a) * 0.075, -0.268, math.sin(a) * 0.075), (180, 0, 0))
        q.lathe([(0.05, -0.266), (0.088, -0.263), (0.09, -0.255), (0.05, -0.25)], 0x59606b, 3, 14, "y")
        for y in (0.14, -0.17): p.tube([(s * 0.262, y, -0.02), (s * 0.24, y, 0.085), (s * 0.14, y, 0.124), (s * 0.03, y, 0.09), (0, y, 0.075)], 0.017, 0x5b3a22, 6, 4, n=12, flat=0.25, up=(0, 1, 0)) if y < 0 else None
        p.tube([(s * 0.14, 0.03, -0.151), (s * 0.14, 0.12, -0.154), (s * 0.14, 0.19, -0.145), (s * 0.14, 0.225, -0.128)], 0.026, 0x7a4a2a, 6, 4, n=6, flat=0.2, up=(0, 0, 1)); p.rbox((0.066, 0.034, 0.01), 0.004, 0xffc21f, 1, (s * 0.14, 0.075, -0.158), s=0)
    p.rbox((0.5, 0.08, 0.04), 0.012, 0x33373f, 3, (0, 0.12, -0.13), s=0); p.rbox((0.4, 0.06, 0.035), 0.01, 0x33373f, 3, (0, -0.14, -0.13), s=0)
    for x in (-0.19, 0.19): p.screw((x, 0.12, -0.108), None, 0.012)
    # the plumbing between them, a valve, a gauge deep in the brown
    p.tube([(-0.03, 0.03, 0.06), (-0.02, 0.1, 0.12), (0.02, 0.1, 0.12), (0.03, 0.03, 0.06)], 0.014, 0xd08a4a, 3, 7, n=9); p.tube([(-0.09, 0.0, 0.115), (-0.03, -0.09, 0.135), (0.03, -0.09, 0.135), (0.09, 0.0, 0.115)], 0.012, 0xd08a4a, 3, 6, n=9)
    p.tube([(0, 0.1, 0.12), (0, 0.15, 0.13)], 0.008, STEEL, 3, 5); p.ring(0.036, 0.008, RED, 9, 14, 5, (0, 0.155, 0.13), ax="y"); p.tube([(-0.034, 0.155, 0.13), (0.034, 0.155, 0.13)], 0.005, RED, 9, 4)
    g = p.inside((0, -0.09, 0.145)); g.lathe([(0.034, 0), (0.04, 0.005), (0.04, 0.02), (0.034, 0.024), (0.032, 0.016)], 0xd9a032, 1, 14, crease=40); g.disc(0.032, 0xfffaf0, 9, (0, 0, 0.016), None, 12); g.sheet([(0.006, -0.006), (-0.022, 0.016), (-0.006, 0.006)], RED, 9, (0, 0, 0.0185))
    p.ao = 0.15; return p


def ext_tank():
    p = P("h_ext_tank"); red = lambda x, y, z: mix(0xe2342f, 0x99161c, sst(-0.1, -0.5, y))
    p.lathe([(0.08, -0.525), (0.094, -0.52), (0.098, -0.505), (0.098, -0.485), (0.092, -0.478)], 0x23262c, 9, 20, "y", caps=True)
    p.lathe([(0.09, -0.485), (0.095, -0.47), (0.095, -0.17), (0.09, -0.12), (0.075, -0.085), (0.05, -0.065), (0.036, -0.06)], red, 1, 20, "y")
    p.lathe([(0.036, -0.075), (0.036, -0.05), (0.03, -0.044), (0.03, -0.03), (0.022, -0.02)], 0xd2a544, 1, 12, "y", crease=35)
    p.patch(0.2, 0.17, 0xfff8ea, 9, (0, -0.33, 0), FRONT, nx=8, cylx=0.0955); p.patch(0.2, 0.04, YEL, 9, (0, -0.265, 0), FRONT, nx=8, cylx=0.0955, off=0.0025); p.text("FOAM", 0.036, INK, 9, (0, -0.266, 0), FRONT, cylx=0.0955, off=0.004)
    f = p.inside((0, -0.345, 0), FRONT); f.sheet([(0, -0.05), (0.03, -0.035), (0.036, 0.0), (0.02, 0.022), (0.014, 0.005), (0.002, 0.052), (-0.022, 0.022), (-0.036, -0.012), (-0.028, -0.038)], 0xf27a1e, 9, (-0.035, 0, 0), cylx=0.0955, off=0.003); f.sheet([(0, -0.045), (0.016, -0.03), (0.008, 0.008), (-0.014, -0.015), (-0.014, -0.036)], YEL, 9, (-0.035, 0, 0), cylx=0.0955, off=0.0045)
    for i in range(3): f.patch(0.06, 0.008, 0x4a4650, 9, (0, 0.025 - i * 0.022, 0), (0, 25, 0), cylx=0.0955, off=0.003)
    p.tube([(0, -0.09, 0.075), (0, -0.05, 0.06)], 0.006, STEEL, 3, 5)
    g = p.inside((0.032, -0.045, 0), (0, 90, 0)); g.lathe([(0.02, 0), (0.026, 0.004), (0.026, 0.016), (0.021, 0.019), (0.02, 0.013)], STEEL, 3, 12, crease=40); g.disc(0.02, 0xfffaf0, 9, (0, 0, 0.013), None, 10); g.sheet([(-0.016, 0.004), (0.0, 0.018), (0.016, 0.004), (0.008, 0.002), (0, 0.009), (-0.008, 0.002)], GRN, 9, (0, 0, 0.0145), off=0.001); g.sheet([(-0.003, -0.004), (0.003, 0.014), (0.004, -0.004)], INK, 9, (0, 0, 0.0165), off=0.001)
    p.tube([(0, -0.022, -0.055), (0, -0.012, -0.02), (0, -0.012, 0.06), (0, -0.02, 0.115)], [0.016, 0.017, 0.015, 0.012], 0x2c2f36, 3, 7, n=8, flat=0.7, up=(0, 1, 0))
    p.lathe([(0.013, 0), (0.013, 0.03), (0.01, 0.036)], 0xd2a544, 1, 8, at=(0, -0.045, -0.03), rot=(0, 180, 0)); p.ring(0.015, 0.0035, STEEL, 3, 10, 4, (-0.036, -0.008, -0.02), ax="z"); p.tube([(-0.024, -0.008, -0.02), (0.022, -0.008, -0.02)], 0.003, STEEL, 3, 4)
    p.ao = 0.12; return p


def ext_lever():
    p = P("h_ext_lever"); p.tube([(0, -0.004, -0.004), (0, 0.004, 0.03), (0, 0.004, 0.1), (0, -0.004, 0.155), (0, -0.014, 0.17)], [0.014, 0.017, 0.016, 0.015, 0.011], 0x2c2f36, 3, 7, n=9, flat=0.6, up=(0, 1, 0)); p.tube([(-0.02, 0, 0), (0.02, 0, 0)], 0.007, STEEL, 3, 6); return p


def ext_nozzle():
    p = P("h_ext_nozzle")
    p.lathe([(0.016, 0.07), (0.022, 0.06), (0.024, 0.045), (0.02, 0.035), (0.023, 0.02), (0.02, 0.01), (0.023, -0.005), (0.02, -0.015), (0.023, -0.03), (0.021, -0.045), (0.026, -0.06), (0.028, -0.085), (0.026, -0.1), (0.03, -0.13), (0.044, -0.22), (0.062, -0.295), (0.066, -0.305), (0.062, -0.312), (0.054, -0.3), (0.03, -0.18), (0.0, -0.17)], grad(0x33373f, 0x1c1e24, 1, 0.04, -0.06), 9, 16, crease=50)
    p.lathe([(0.0275, -0.065), (0.031, -0.068), (0.031, -0.084), (0.028, -0.088)], RED, 9, 12)
    for a in (1.6, 2.3, 4.4): p.ball((math.cos(a) * 0.058, math.sin(a) * 0.058, -0.304), (0.014, 0.012, 0.009), 0xf4fbff, 0, 7, 5)
    p.ao = 0.08; return p


# ------------------------------------------------------------------ what passers-by hold (cft-crowd.js MAKE): the palm at 0, upright, they look along -z
def c_phone():
    p = P("h_c_phone"); q = p.inside((0, 0.05, -0.028))
    q.rbox((0.08, 0.16, 0.014), 0.008, 0xf0508a, 9); q.patch(0.068, 0.142, 0x101218, 5, off=0.0075); q.patch(0.062, 0.118, grad(0x8fd0ff, 0xe9d8ff, 1, 0.05, -0.05), 5, off=0.0082)
    for i, (y, w, c) in enumerate(((0.035, 0.036, 0x4fb56a), (0.012, 0.03, W), (-0.01, 0.04, 0x4fb56a), (-0.034, 0.026, W))): q.patch(w, 0.014, c, 5, ((-1 if i % 2 else 1) * (0.026 - w / 2), y, 0), off=0.0088)
    q.rbox((0.03, 0.03, 0.006), 0.003, 0x2b2f38, 9, (-0.018, 0.055, -0.008), s=0)
    for y in (0.062, 0.048): q.disc(0.0055, 0x8fa8d0, 5, (-0.018, y, -0.0112), FRONT, 7, off=0.001)
    q.star(0.016, YEL, 9, (0.008, -0.02, -0.0072), FRONT, off=0.001); p.ao = 0.05; return p


def c_cup():
    """A coffee to go: cardboard sleeve, lid with a sip hole."""
    p = P("h_c_cup"); q = p.inside((0, 0.03, -0.03))
    q.lathe([(0.031, -0.065), (0.033, -0.063), (0.042, 0.058), (0.044, 0.06)], 0xfaf6ec, 9, 14, "y"); q.lathe([(0.0365, -0.03), (0.0375, -0.03), (0.0425, 0.03), (0.0415, 0.03)], lambda x, y, z: mix(0xb07a45, 0x8a5a2e, 0.5 + 0.5 * math.cos(math.atan2(z, x) * 14)), 0, 14, "y", crease=30)
    q.lathe([(0.046, 0.056), (0.0475, 0.06), (0.0465, 0.066), (0.042, 0.07), (0.041, 0.078), (0.036, 0.079), (0.034, 0.073), (0.0, 0.073)], 0x33302f, 9, 14, "y", crease=40); q.disc(0.006, 0x0f0c0a, 0, (0, 0.0735, -0.024), TOP, 6, 0.004)
    q.sheet([(0, -0.012), (0.012, 0.0), (0.011, 0.007), (0.006, 0.008), (0, 0.004), (-0.006, 0.008), (-0.011, 0.007), (-0.012, 0.0)], RED, 9, (0, 0, 0), FRONT, cylx=0.04, off=0.002); p.ao = 0.06; return p


def _leaves(p, w, h, th, cx, y, z, cover, page):
    """An open book: two covers and two swelling stacks of pages, spine at cx."""
    for s in (-1, 1):
        q = p.inside((cx, y, z), (0, s * 14, 0)); q.rbox((w + 0.008, h + 0.012, 0.006), 0.002, cover, 9, (s * (w / 2 + 0.003), 0, -0.005), s=0)
        n = 6; vs = []
        for yy in (-h / 2, h / 2): vs += [(s * w * i / n, yy, 0.004 + th * math.sin(math.pi * (0.12 + 0.75 * i / n)) ** 0.7) for i in range(n + 1)] + [(s * w * i / n, yy, -0.002) for i in range(n + 1)]
        m = 2 * n + 2; b = n + 1
        fs = [(i, i + 1, m + i + 1, m + i) for i in range(n)] + [(i, i + 1, b + i + 1, b + i) for i in range(n)] + [(m + b + i, m + b + i + 1, m + i + 1, m + i) for i in range(n)] + [(n, b + n, m + b + n, m + n)]
        fix = [f if s > 0 else f[::-1] for f in [fs[i] if i < n else fs[i][::-1] for i in range(len(fs) - 1)]] + [fs[-1] if s > 0 else fs[-1][::-1]]
        q.mesh(vs, fix, page, 0, crease=40, out=False)
        up = lambda x, yy, zz, s=s: (x, yy, 0.0052 + th * math.sin(math.pi * (0.12 + 0.75 * min(1, max(0, abs(x) / w)))) ** 0.7)
        yield s, q, up


def c_book():
    p = P("h_c_book"); red = 0xb4332a
    for s, q, up in _leaves(p, 0.155, 0.21, 0.018, -0.17, 0.08, -0.05, red, 0xf8f1de):
        for i in range(8 if s > 0 else 3): y = 0.075 - i * 0.02; q.patch(0.11 - 0.03 * (i % 4 == 3), 0.0055, 0x8d867c, 0, (0, 0, 0), nx=3, warp=lambda x, yy, z, y=y, s=s: up(x + s * 0.078, yy + y, 0))
        if s < 0: q.sheet([(-0.04, -0.03), (0.04, -0.03), (0.0, 0.03)], 0x5f9e6a, 9, warp=lambda x, y, z: up(x - 0.078, y - 0.03, 0)); q.disc(0.011, YEL, 9, warp=lambda x, y, z: up(x - 0.048, y + 0.012, 0))
        c = q.inside((s * 0.08, 0, -0.008), FRONT); c.star(0.04, 0xf2c14e, 9, (0, 0.02, 0)) if s < 0 else c.patch(0.09, 0.05, 0xf2c14e, 9, (0, 0.03, 0))
    p.tube([(-0.17, 0.185, -0.045), (-0.17, 0.08, -0.03), (-0.17, -0.05, -0.04), (-0.165, -0.075, -0.035)], 0.005, YEL, 6, 4, flat=0.3); p.ao = 0.08; return p


def c_news():
    p = P("h_c_news"); w, h = 0.25, 0.36
    for s in (-1, 1):
        q = p.inside((-0.175, 0.08, -0.05), (0, s * 17, 0)); bend = lambda x, y, z, s=s: (x, y, z + 0.018 * math.sin(abs(x) / w * 3.0) + 0.012 * sst(0.05, 0.18, y) * math.sin(x * 14) - 0.008)
        for off, face, col in ((0.002, 1, 0xefeade), (-0.002, -1, 0xe2dccd)):
            nx, ny = 6, 4; vs = [((s * w * i / nx), (j / ny - 0.5) * h, off) for j in range(ny + 1) for i in range(nx + 1)]; fs = [(j * 7 + i, j * 7 + i + 1, (j + 1) * 7 + i + 1, (j + 1) * 7 + i) for j in range(ny) for i in range(nx)]
            p_ = [f if s * face > 0 else f[::-1] for f in fs]; q.mesh(vs, p_, col, 0, crease=80, out=False, warp=bend)
        def lay(x, y, ww, hh, c, back=False):
            m = 3; d = 0.006; xs = [s * (x + ww * (i / m - 0.5)) for i in range(m + 1)]; vs = [(a, y + b * hh / 2, -d if back else d) for b in (-1, 1) for a in xs]; fs = [(i, i + 1, m + 2 + i, m + 1 + i) for i in range(m)]
            q.mesh(vs, [f if (s > 0) != back else f[::-1] for f in fs], c, 0, crease=80, out=False, warp=bend)
        lay(0.125, 0.145, 0.2, 0.03, 0x3a3a42)
        for c in range(2):
            for i in range(5): lay(0.07 + c * 0.11, 0.105 - i * 0.02 if (c or s > 0) else -0.07 - i * 0.018, 0.09, 0.007, 0x8b8a88)
        lay(0.17 if s > 0 else 0.07, -0.08 if s > 0 else 0.03, 0.095, 0.11, 0x7d8a94)
        lay(0.125, 0.14, 0.21, 0.05, 0x2f2f38, True); lay(0.125, 0.02, 0.19, 0.13, 0x6f8f7a if s > 0 else 0xa87a6a, True)
        for i in range(3): lay(0.125, -0.08 - i * 0.025, 0.2, 0.009, 0x8b8a88, True)
    p.ao = 0.15; return p


def c_map():
    """The town map, refolded wrongly at least twice."""
    p = P("h_c_map"); q = p.inside((-0.18, 0.06, -0.06), (-28.6, 0, 0)); nx, W2, H2 = 6, 0.42, 0.3; zig = lambda x: 0.012 * (1 - 2 * abs(((x / W2 + 0.5) * nx / 2) % 1 - 0.5) * 2)
    lift = lambda o: (lambda x, y, z: (x, y, zig(x) + o - 0.02 * sst(0.0, 0.15, y) * (x / W2)))
    vs = [((i / nx - 0.5) * W2, (j / 2 - 0.5) * H2, 0) for j in range(3) for i in range(nx + 1)]; fs = [(j * 7 + i, j * 7 + i + 1, (j + 1) * 7 + i + 1, (j + 1) * 7 + i) for j in range(2) for i in range(nx)]
    q.mesh(vs, fs, Face(lambda x, y, z: (0xf7eed4, 0xeadfbd)[int((x / W2 + 0.5) * nx) % 2]), 0, crease=20, out=False, warp=lift(0)); q.mesh(vs, [f[::-1] for f in fs], Face(lambda x, y, z: (0x2f86c0, 0x3f9ad4, 0xf2b43a, 0x2f86c0, 0x3f9ad4, 0x2f86c0)[int((x / W2 + 0.5) * nx)]), 0, crease=20, out=False, warp=lift(-0.002))
    back = lambda x0, y0: (lambda x, y, z: (x0 - x, y + y0, zig(x0 - x) - 0.005 - 0.02 * sst(0.0, 0.15, y + y0) * ((x0 - x) / W2)))
    q.text("MAP", 0.034, INK, 0, warp=back(-0.035, 0.09), sx=0.85); q.star(0.026, RED, 0, warp=back(-0.035, 0.03)); q.text("we are here", 0.0125, INK, 0, warp=back(-0.035, -0.02), res=1)
    for i in range(5): q.patch(0.05, 0.006, 0xdceefa, 0, warp=back(0.105, 0.09 - i * 0.02)); q.patch(0.05, 0.006, 0xdceefa, 0, warp=back(-0.175, 0.02 - i * 0.02))
    def road(pts, w, c, o=0.002):
        n = []
        for a, b in zip(pts, pts[1:]): m = max(2, int(abs(b[0] - a[0]) / 0.03)); n += [(a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m) for i in range(m)]
        n.append(pts[-1]); vs = []
        for i, (x, y) in enumerate(n):
            a, b = n[max(0, i - 1)], n[min(len(n) - 1, i + 1)]; l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx_, ny_ = -(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w; vs += [(x - nx_, y - ny_, 0), (x + nx_, y + ny_, 0)]
        q.mesh(vs, [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(len(n) - 1)], c, 0, crease=80, out=False, warp=lift(o))
    q.sheet([(-0.17, -0.12), (-0.09, -0.13), (-0.07, -0.05), (-0.12, 0.0), (-0.18, -0.03)], 0x9cc988, 0, warp=lift(0.0022)); q.sheet([(0.05, 0.03), (0.12, 0.02), (0.14, 0.1), (0.07, 0.12)], 0x9cc988, 0, warp=lift(0.0022))
    road([(0.02, -0.15), (0.05, -0.05), (0.0, 0.05), (0.04, 0.15)], 0.015, 0x8fc6ea, 0.0026); road([(-0.2, 0.06), (-0.05, 0.02), (0.2, -0.06)], 0.0075, 0xf2b84a, 0.0034); road([(-0.1, 0.14), (-0.06, -0.14)], 0.0055, 0xf2b84a, 0.0034); road([(0.1, 0.14), (0.15, -0.14)], 0.0055, 0xf2b84a, 0.0034)
    road([(-0.14, -0.06), (-0.075, -0.02), (-0.06, 0.025), (0.06, -0.012), (0.12, -0.05)], 0.004, RED, 0.0046)
    q.lathe([(0.0, 0.0), (0.012, 0.03), (0.012, 0.036), (0.0, 0.046)], RED, 9, 8, at=(0.12, -0.05, 0.01)); p.ao = 0.1; return p


def c_bags():
    p = P("h_c_bags")
    for z, c, d, lean in ((-0.095, 0xef6aa5, 0xfff0f5, 4), (0.085, 0x35a6b9, 0xffe9a8, -5)):
        q = p.inside((0.02, -0.36, z), (0, 0, lean)); g = lambda x, y, zz: (x * (1 - 0.22 * sst(0.0, 0.135, y)), y, zz)
        q.rbox((0.12, 0.27, 0.165), 0.006, grad(c, mix(c, 0, 0.25), 1, 0.1, -0.13), 9, s=0, warp=g); q.rbox((0.085, 0.012, 0.15), 0.002, mix(c, 0, 0.55), 0, (0, 0.13, 0), s=0)
        for s in (-1, 1):
            if s > 0: q.star(0.045, d, 9, (0.0615, -0.02, 0), R90)
            else: q.disc(0.042, d, 9, (-0.0615, -0.02, 0), L90, 12); q.disc(0.022, c, 9, (-0.0615, -0.02, 0), L90, 10, off=0.003)
            q.tube([(s * 0.035, 0.125, -0.045), (s * 0.022, 0.24, -0.03 - z * 0.3), (s * 0.012, 0.35, -z * 0.86), (s * 0.022, 0.24, 0.03 - z * 0.3), (s * 0.035, 0.125, 0.045)], 0.0055, 0x5b4636, 6, 4, n=11)
        t = q.inside((0, 0.135, 0))   # tissue paper, a baguette in the second
        for i in range(4): t.slab([(-0.03, -0.02), (0.03, -0.02), (0.022, 0.04), (0.0, 0.025), (-0.018, 0.05)], 0.0015, W if i % 2 else d, 6, ((i % 2 - 0.5) * 0.03, 0.01, -0.05 + i * 0.033), (10 - i * 8, 60 + i * 25, 0))
    p.inside((0.02, -0.17, 0.12), (24, 0, 0)).ball((0, 0, 0), (0.026, 0.13, 0.026), lambda x, y, z: mix(0xe0a052, 0xa8662a, 0.5 + 0.5 * math.sin(y * 18)), 0, 9, 9); p.ao = 0.12; return p


def c_camera():
    p = P("h_c_camera"); q = p.inside((-0.1, 0.05, -0.03)); D = 0x2a2e37
    q.rbox((0.17, 0.082, 0.062), 0.014, D, 9, (0, -0.014, 0)); q.rbox((0.172, 0.03, 0.064), 0.008, 0xc7ced6, 3, (0, 0.036, 0), s=0); q.rbox((0.062, 0.04, 0.055), 0.012, 0xc7ced6, 3, (0, 0.062, 0), s=0)
    q.rbox((0.035, 0.085, 0.075), 0.014, 0x3a3f4a, 9, (0.075, -0.008, -0.005), s=0)
    q.lathe([(0.044, -0.025), (0.046, -0.03), (0.046, -0.045), (0.042, -0.05), (0.044, -0.056), (0.044, -0.08), (0.041, -0.084), (0.043, -0.09), (0.043, -0.115), (0.038, -0.118), (0.034, -0.105), (0.0, -0.1)], 0x1d2027, 9, 16, crease=40); q.ring(0.0445, 0.0025, RED, 9, 16, 4, (0, 0, -0.086))
    q.ball((0, 0, -0.1), (0.033, 0.033, 0.012), grad(0x7a6fd0, 0x1f2f5a, 1, 0.6, -0.7), 5, 12, 6); q.disc(0.008, W, 5, (-0.011, 0.013, -0.1125), FRONT, 6)
    for x, r, c in ((0.055, 0.013, 0x2a2e37), (-0.055, 0.016, 0x2a2e37), (0.078, 0.007, RED)): q.lathe([(r, 0), (r, 0.01), (r * 0.8, 0.013)], c, 3 if c != RED else 9, 9, "y", (x, 0.05, 0))
    q.patch(0.1, 0.055, 0x79b8e0, 5, (0, -0.015, 0.031)); q.lathe([(0.02, 0.0), (0.02, 0.012), (0.014, 0.014)], 0x15171c, 9, 9, at=(0, 0.062, 0.028))
    q.tube([(-0.085, 0.03, 0), (-0.11, -0.03, 0.03), (-0.06, -0.13, 0.05), (0.04, -0.14, 0.05), (0.105, -0.04, 0.03), (0.085, 0.03, 0)], 0.009, lambda x, y, z: mix(RED, YEL, 0.5 + 0.5 * math.sin(x * 90)), 6, 4, n=14, flat=0.25); p.ao = 0.08; return p


def c_broom():
    p = P("h_c_broom")
    p.lathe([(0.012, -1.03), (0.0155, -1.0), (0.0165, -0.5), (0.0155, 0.2), (0.017, 0.4), (0.0165, 0.42), (0.008, 0.43)], lambda x, y, z: mix(0xb98350, 0x8a5a2e, 0.5 + 0.5 * math.sin(y * 13 + x * 90)), 10, 8, "y"); p.lathe([(0.0175, 0.3), (0.019, 0.31), (0.019, 0.42), (0.012, 0.436)], RED, 9, 8, "y")
    p.lathe([(0.022, -1.03), (0.024, -1.02), (0.02, -0.96), (0.017, -0.95)], STEEL, 3, 9, "y")
    p.rbox((0.36, 0.06, 0.085), 0.018, 0x7a4a26, 10, (0, -1.055, 0))
    for r in range(2):
        for i in range(8):
            x = -0.15 + i * 0.043; c = (0xe0b85c, 0xc99a3e, 0xd4a94c)[(i + r) % 3]; k = i / 7 - 0.5
            p.slab([(-0.02, 0.06), (0.02, 0.06), (0.026 + 0.012 * k, -0.075), (0.012, -0.09), (0.0, -0.078), (-0.012, -0.092), (-0.026 + 0.012 * k, -0.075)], 0.013, lambda a, b, d, c=c: mix(c, 0x7a5a2a, 0.55 * sst(-0.02, -0.09, b)), 7, (x, -1.142, (r - 0.5) * 0.04), ((r - 0.5) * -14, 0, k * 14), 0.006)
    p.ao = 0.15; return p


def c_can():
    """A watering can with a dent and a daisy."""
    p = P("h_c_can"); G = lambda x, y, z: mix(0x3cb87f, 0x1f7a52, sst(-0.08, -0.28, y))
    p.lathe([(0.095, -0.28), (0.103, -0.275), (0.1, -0.265), (0.097, -0.18), (0.093, -0.08), (0.099, -0.072), (0.096, -0.062), (0.085, -0.064), (0.083, -0.09), (0.0, -0.092)], G, 1, 18, "y", (0, 0, -0.05), crease=50); p.lathe([(0.0985, -0.2), (0.1, -0.196), (0.099, -0.165), (0.097, -0.16)], YEL, 9, 18, "y", (0, 0, -0.05))
    p.disc(0.082, 0x9fd8ee, 5, (0, -0.091, -0.05), TOP, 14, off=0.001)
    p.tube([(0, -0.235, -0.13), (0, -0.19, -0.2), (0, -0.09, -0.29), (0, -0.045, -0.35)], [0.03, 0.022, 0.016, 0.015], G, 1, 9, n=8); p.inside((0, -0.035, -0.365), (-38, 0, 0)).lathe([(0.016, 0.02), (0.045, -0.02), (0.048, -0.03), (0.04, -0.04), (0, -0.044)], 0xd2a544, 1, 14)
    p.tube([(0, -0.09, -0.135), (0, -0.01, -0.12), (0, 0.004, -0.05), (0, 0.0, 0.015), (0, -0.04, 0.075), (0, -0.14, 0.085), (0, -0.2, 0.045)], 0.0125, 0x268058, 1, 7, n=14, flat=0.7, up=(1, 0, 0))
    for s, rot in SIDES:
        q = p.inside((s * 0.095, -0.215, -0.05), rot)
        for i in range(6): a = i / 6 * TAU; q.disc(0.012, W, 9, (math.cos(a) * 0.017, math.sin(a) * 0.017, 0.007), None, 6)
        q.disc(0.01, YEL, 9, (0, 0, 0.008), None, 7, off=0.003)
    p.ao = 0.12; return p


def c_brush():
    p = P("h_c_brush"); p.lathe([(0.003, 0.02), (0.006, 0.0), (0.009, -0.08), (0.007, -0.16), (0.0085, -0.19)], lambda x, y, z: mix(0xd9a45e, 0x2f6fc4, sst(-0.05, 0.0, z)), 10, 8); p.lathe([(0.0095, -0.185), (0.0115, -0.19), (0.0105, -0.2), (0.012, -0.215), (0.013, -0.222)], STEEL, 3, 9); p.lathe([(0.0125, -0.22), (0.0165, -0.235), (0.013, -0.252), (0.0, -0.268)], lambda x, y, z: mix(0xc98a4a, RED, sst(-0.225, -0.24, z)), 7, 9); p.ball((0.008, 0.008, -0.248), 0.006, RED, 5, 6, 4); p.ao = 0.05; return p


def c_brolly():
    """An open umbrella (white parts take the colour)."""
    p = P("h_c_brolly"); q = p.inside((0, 0, -0.02)); n, m = 8, 3; N = n * m; prof = [(0.0, 0.99), (0.16, 0.975), (0.33, 0.925), (0.48, 0.84), (0.6, 0.73)]
    def at(i, j, d=0.0): f = abs(math.sin(i / m * math.pi)); k = (j / 4) ** 2; r = prof[j][0] * (1 - 0.06 * k * f); a = i / N * TAU; return (math.cos(a) * r, prof[j][1] + 0.035 * k * f - d, math.sin(a) * r)
    for d, sg in ((0, 1), (0.006, -1)):
        for w in (0, 1):
            fs = [(j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N) for j in range(4) for i in range(N) if i // m % 2 == w]
            q.mesh([at(i, j, d) for j in range(5) for i in range(N)], [f[::-1] if sg > 0 else f for f in fs], (W, 0xd2d2d2)[w] if sg > 0 else 0x9a9a9a, 1, crease=80, out=False)
    for i in range(n): a = at(i * m, 4, 0.01); b = at(i * m, 2, 0.012); q.tube([a, b, (0, 0.965, 0)], 0.0035, STEEL, 3, 3, ends=False); q.ball(at(i * m, 4), 0.009, STEEL, 3, 5, 4)
    q.tube([(0, -0.02, 0), (0, 1.0, 0)], 0.008, STEEL2, 3, 6); q.lathe([(0.014, 0.985), (0.012, 1.0), (0.007, 1.05), (0.0, 1.06)], INK, 9, 7, "y")
    q.tube([(0, 0.07, 0), (0, -0.04, 0), (0, -0.085, 0.018), (0, -0.092, 0.05), (0, -0.065, 0.066)], 0.0145, lambda x, y, z: mix(0xa8642f, 0x7a4420, 0.5 + 0.5 * math.sin(y * 70)), 10, 7, n=12); p.ao = 0.4; return p


def c_guitar():
    """The busker's guitar, worn across the belly, neck to the player's left."""
    p = P("h_c_guitar"); q = p.inside((0, 0, 0), (0, 0, 163.3)).inside((0.0, 0, 0), None)   # q: +x along the neck, y across
    q = p.inside((-0.0, 0.03, 0), (0, 180, 16.7)); O = [(-0.26, 0.0), (-0.245, 0.11), (-0.16, 0.18), (-0.06, 0.165), (0.0, 0.118), (0.06, 0.122), (0.13, 0.135), (0.185, 0.095), (0.2, 0.0), (0.185, -0.095), (0.13, -0.135), (0.06, -0.122), (0.0, -0.118), (-0.06, -0.165), (-0.16, -0.18), (-0.245, -0.11)]
    top = lambda x, y, z: mix(0xf2b45c, 0x9a4c1c, sst(0.09, 0.2, math.hypot(x + 0.03, y * 1.15)))
    q.slab(O, 0.044, lambda x, y, z: top(x, y, z) if z > 0.035 else hx(0x8a4a22), 1, n=30, bev=0.007)
    q.disc(0.052, 0x24140c, 0, (0.06, 0, 0.044), None, 16); q.ring(0.054, 0.005, 0xf6ead2, 9, 18, 4, (0.06, 0, 0.044), flat=0.4)
    q.sheet([(0.03, -0.045), (0.09, -0.05), (0.08, -0.1), (0.02, -0.09)], 0x3a1c10, 9, (0, 0, 0.044), n=10); q.rbox((0.028, 0.11, 0.014), 0.004, 0x3a1c10, 10, (-0.12, 0, 0.047), s=0); q.rbox((0.006, 0.085, 0.008), 0.001, 0xf6ead2, 9, (-0.112, 0, 0.056), s=0)
    q.rbox((0.52, 0.046, 0.03), 0.01, 0x7a4a2a, 10, (0.42, 0, 0.022), s=0); q.rbox((0.56, 0.048, 0.008), 0.002, 0x2f1a10, 10, (0.4, 0, 0.041), s=0)
    for i in range(9): x = 0.665 - 0.053 * i * (1 - i * 0.012); q.patch(0.0045, 0.046, STEEL, 3, (x, 0, 0.045)); q.disc(0.006, 0xf6ead2, 9, (x - 0.022, 0, 0.045), None, 6) if i in (2, 4, 6, 8) else None
    q.slab([(0.67, -0.026), (0.7, -0.038), (0.82, -0.036), (0.83, -0.015), (0.82, 0.0), (0.83, 0.015), (0.82, 0.036), (0.7, 0.038), (0.67, 0.026)], 0.012, 0x3a1c10, 10, (0, 0, 0.02), bev=0.004)
    for i in range(3):
        for s in (-1, 1): q.lathe([(0.004, 0.0), (0.004, 0.018), (0.012, 0.02), (0.012, 0.034), (0.005, 0.037)], STEEL, 3, 6, "y", (0.72 + i * 0.038, s * 0.034, 0.02), scale=(1, s, 1))
    for i in range(6): y = -0.0175 + i * 0.007; q.tube([(-0.112, y * 1.4, 0.061), (0.3, y * 1.1, 0.056), (0.68, y, 0.049), (0.72 + (i % 3) * 0.038, y * 1.3, 0.036)], 0.0014, 0xe8e0c8, 3, 3, ends=False)
    q.star(0.03, RED, 9, (-0.19, 0.09, 0.044)); q.disc(0.024, BLU, 9, (-0.18, -0.1, 0.044), None, 10); p.ao = 0.12; return p


def c_kase():
    """The open guitar case, plush inside, with the day's takings."""
    p = P("h_c_kase"); O = [(-0.47, 0.0), (-0.45, 0.13), (-0.34, 0.18), (-0.22, 0.155), (-0.15, 0.12), (-0.04, 0.13), (0.03, 0.08), (0.12, 0.06), (0.42, 0.065), (0.47, 0.04), (0.47, -0.04), (0.42, -0.065), (0.12, -0.06), (0.03, -0.08), (-0.04, -0.13), (-0.15, -0.12), (-0.22, -0.155), (-0.34, -0.18), (-0.45, -0.13)]; K = 0x33302f
    def half(q):   # an open shell in x-y, 0.07 deep along +z, lined with red
        o = [(v.x, v.y) for v in smooth([(x, y, 0) for x, y in O], 30, True)]; n = 30; I = [(x * 0.965, y * 0.9) for x, y in o]
        vs = [(x, y, z) for l, z in ((o, 0.0), (o, 0.085), (I, 0.085), (I, 0.03)) for x, y in l]
        band_ = lambda j: [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for i in range(n)]
        sgn = 1 if sum(o[i - 1][0] * o[i][1] - o[i][0] * o[i - 1][1] for i in range(n)) > 0 else -1; fl = lambda f: f if sgn < 0 else f[::-1]
        q.mesh(vs, [fl(f) for f in band_(0)], K, 9, crease=50, out=False); q.mesh(vs, [fl(f) for f in band_(1)], 0xd2a544, 1, crease=50, out=False); q.mesh(vs, [fl(f) for f in band_(2)], 0xa82a3a, 6, crease=50, out=False)
        q._ngon(vs, [tuple(range(3 * n, 4 * n)) if sgn > 0 else tuple(reversed(range(3 * n, 4 * n)))], 0xc23a48, 6, None, 50, None); q._ngon(vs, [tuple(reversed(range(n))) if sgn > 0 else tuple(range(n))], K, 9, None, 50, None)
    half(p.inside((0, 0.0, 0), TOP)); half(p.inside((0, 0.09, 0.15), (-14, 180, 0)).inside((0, 0.17, 0), (0, 0, 180)))
    for x in (-0.25, 0.25): p.rbox((0.04, 0.03, 0.02), 0.005, 0xd2a544, 1, (x, 0.055, -0.155 if x < 0 else -0.07), s=0)
    for i in range(16): a = i * 2.4; r = 0.022 * math.sqrt(i); p.lathe([(0.019, -0.003), (0.02, 0), (0.019, 0.003)], (0xffc21f, 0xc9ccd2, 0xffc21f, 0xc77a3a)[i % 4], 3, 8, "y", (-0.3 + math.cos(a) * r * 1.6, 0.037 + (i % 3) * 0.004, math.sin(a) * r), (9 * math.sin(i), 0, 9 * math.cos(i * 2)))
    for x, z, a, c in ((-0.18, 0.05, 25, 0x7fb58a), (-0.38, -0.05, -40, 0x8fb0d8)): p.slab([(-0.05, -0.025), (0.05, -0.025), (0.05, 0.025), (-0.05, 0.025)], 0.0015, c, 6, (x, 0.05, z), (-82, 0, a))
    q = p.inside((0.12, 0.055, 0.0), (-62, 0, 0)); q.slab([(-0.11, -0.05), (0.11, -0.05), (0.11, 0.05), (-0.11, 0.05)], 0.004, CARD, 0); q.text("MERCI!", 0.06, INK, 9, (0, 0, 0.004), off=0.001, sx=0.9); p.ao = 0.15; return p


def c_easel():
    """An easel with a painting that is nearly good (white parts of class 1: the painted house's colour)."""
    p = P("h_c_easel"); wood = lambda x, y, z: mix(0xb98350, 0x8a5a2e, 0.5 + 0.5 * math.sin(y * 11 + x * 40))
    for s in (-1, 1): p.tube([(s * 0.3, 0.0, 0.11), (s * 0.24, 0.6, 0.03), (s * 0.12, 1.22, -0.02)], [0.018, 0.017, 0.014], wood, 10, 6)
    p.tube([(0, 0.0, -0.38), (0, 0.55, -0.22), (0, 1.12, -0.06)], [0.017, 0.016, 0.014], wood, 10, 6); p.rbox((0.4, 0.035, 0.03), 0.006, 0x9a6a3c, 10, (0, 1.15, -0.025), s=0); p.rbox((0.62, 0.03, 0.09), 0.007, 0x9a6a3c, 10, (0, 0.62, 0.06), s=0); p.rbox((0.62, 0.05, 0.015), 0.004, 0xb98350, 10, (0, 0.635, 0.1), s=0)
    p.rbox((0.62, 0.48, 0.028), 0.006, 0xf3ecdc, 6, (0, 0.88, 0.05), s=0); q = p.inside((0, 0.88, 0.064))
    q.patch(0.57, 0.43, lambda x, y, z: mix(0xffe2b0, 0x6fb4e6, sst(-0.03, 0.16, y)), 0, nx=8, ny=6)
    q.sheet([(-0.285, -0.215), (0.285, -0.215), (0.285, -0.04), (0.17, 0.0), (0.05, -0.035), (-0.08, 0.02), (-0.2, -0.02), (-0.285, 0.01)], 0x6c9a4e, 0, off=0.003); q.sheet([(-0.03, -0.215), (0.09, -0.215), (0.03, -0.09), (0.05, -0.04), (0.02, -0.04), (0.0, -0.09)], 0xe9d6a2, 0, off=0.0042)
    h = q.inside((-0.13, -0.03, 0)); h.patch(0.15, 0.14, W, 1, (0, 0, 0), off=0.005); h.sheet([(-0.095, 0.065), (0.095, 0.065), (0.0, 0.15)], 0xb4532a, 0, off=0.0056); h.patch(0.03, 0.06, 0x5b3a22, 0, (0, -0.04, 0), off=0.006)
    for x in (-0.045, 0.045): h.patch(0.028, 0.03, 0xbfe6ff, 0, (x, 0.02, 0), off=0.006)
    q.patch(0.02, 0.09, 0x6b4a2c, 0, (0.13, -0.05, 0), off=0.005)
    for x, y, r in ((0.13, 0.04, 0.055), (0.1, 0.015, 0.035), (0.165, 0.015, 0.038)): q.disc(r, 0x3f7f42, 0, (x, y, 0), None, 9, off=0.0055 + r * 0.02)
    q.disc(0.034, 0xffd23f, 0, (0.205, 0.145, 0), None, 12, off=0.004); q.ball((0.02, 0.13, 0.004), (0.05, 0.016, 0.003), W, 0, 8, 4)
    for i, c in enumerate((RED, BLU, YEL, GRN)): p.lathe([(0.013, 0), (0.014, 0.005), (0.013, 0.035), (0.008, 0.045), (0.008, 0.055)], c, 9, 7, "y", (0.12 + i * 0.038, 0.635, 0.075))
    for i, c in enumerate((RED, YEL, BLU)): q.tube([(-0.2 + i * 0.09, -0.235, 0.003), (-0.198 + i * 0.09, -0.27 - i * 0.012, 0.006)], [0.007, 0.009], c, 5, 5)
    p.ao = 0.25; return p


def c_mat():
    """A yoga mat, one end still wanting to roll up (white takes the colour)."""
    p = P("h_c_mat"); L = [(z, 0.012 + (0.05 * sst(0.7, 0.775, abs(z)) if z < 0 else 0.0)) for z in [-0.775 + i / 16 * 1.55 for i in range(17)]]
    for up, c, sg in ((0.009, W, 1), (0.0, 0x9a9a9a, -1)):
        vs = [(x, y + up - 0.009 * (sg < 0) + 0.0005, z) for z, y in L for x in (-0.31, -0.27, 0.27, 0.31)]
        p.mesh(vs, [(f if sg > 0 else f[::-1]) for f in [(j * 4 + i, (j + 1) * 4 + i, (j + 1) * 4 + i + 1, j * 4 + i + 1) for j in range(16) for i in range(3)]], Face(lambda x, y, z, c=c: c if abs(x) < 0.25 else 0xcfcfcf), 1, crease=60, out=False)
    p.rbox((0.62, 0.016, 0.02), 0.004, 0xe8e8e8, 1, (0, 0.014, 0.77), s=0)
    for x in (-0.31, 0.31): p.mesh([(x, y + d, z) for z, y in L for d in (0, 0.0095)], [(j * 2, j * 2 + 2, j * 2 + 3, j * 2 + 1) if x < 0 else (j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(16)], 0xb8b8b8, 1, out=False)
    for i in range(8): a = i / 8 * TAU; p.inside((math.cos(a) * 0.03, 0.0225, math.sin(a) * 0.03 + 0.05), (0, -math.degrees(a), 0)).sheet([(0, 0), (0.05, 0.03), (0.12, 0.0), (0.05, -0.03)], 0xf2f2f2, 6, rot=TOP, off=0.001)
    p.disc(0.03, 0xf2f2f2, 6, (0, 0.0225, 0.05), TOP, 10, off=0.0015); p.ao = 0.08; return p


def c_ball():
    """A beach ball."""
    p = P("h_c_ball"); C = (0xd9362c, 0xfaf4e6, 0xf2b01e, 0xfaf4e6, 0x2f7fd0, 0xfaf4e6); m = 12
    p.inside((0, 0, 0), (25, 0, 18)).lathe([(0.1 * math.sin(math.pi * i / m), -0.1 * math.cos(math.pi * i / m)) for i in range(m + 1)], Face(lambda x, y, z: 0xfaf4e6 if abs(y) > 0.094 else C[int((math.atan2(z, x) / TAU + 1) * 6) % 6]), 9, 24, "y", crease=180); p.ao = 0.05; return p


def c_jball():
    p = P("h_c_jball"); n = 12; p.lathe([(0.045 * math.sin(math.pi * i / 9), -0.045 * math.cos(math.pi * i / 9)) for i in range(10)], Face(lambda x, y, z: W if int((math.atan2(z, x) / TAU + 1) * 4) % 2 else 0xffe9a0), 1, n, "y", crease=180); p.ao = 0.05; return p


def c_basket():
    """The picnic: a woven basket with a checked cloth, a baguette, a plate, a sandwich, an apple with a bite."""
    p = P("h_c_basket")
    for i in range(6):   # the weave
        y = 0.035 + i * 0.034; k = 1 + 0.02 * i; n = 28; R = lambda j, k=k: (lambda a: (math.copysign(abs(math.cos(a)) ** 0.5, math.cos(a)) * 0.195 * k, y, math.copysign(abs(math.sin(a)) ** 0.5, math.sin(a)) * 0.128 * k))(j / n * TAU)
        p.tube([tuple(c * (1 + 0.018 * (1 if (j + i) % 2 else -1)) if a != 1 else c for a, c in enumerate(R(j))) for j in range(n)], 0.019, (0xd0a05c, 0xb07c40)[i % 2], 0, 4, closed=True, flat=0.6, up=(0, 1, 0))
    p.rbox((0.38, 0.02, 0.24), 0.006, 0x8a5f34, 10, (0, 0.03, 0), s=0); p.tube([(-0.2, 0.2, 0), (-0.17, 0.33, 0), (0, 0.39, 0), (0.17, 0.33, 0), (0.2, 0.2, 0)], 0.014, 0xa8743c, 10, 6, n=12)
    nx, nz = 10, 8; hh = lambda x, z: 0.222 + 0.02 * math.sin(x * 22) * math.cos(z * 25) - 0.05 * sst(0.16, 0.24, abs(x)) - 0.05 * sst(0.1, 0.16, abs(z)); vs = [((i / nx - 0.5) * 0.44, hh((i / nx - 0.5) * 0.44, (j / nz - 0.5) * 0.31), (j / nz - 0.5) * 0.31) for j in range(nz + 1) for i in range(nx + 1)]
    fs = [(j * 11 + i, (j + 1) * 11 + i, (j + 1) * 11 + i + 1, j * 11 + i + 1) for j in range(nz) for i in range(nx)]; chk = Face(lambda x, y, z: (W, 0xf08a80, 0xd9362c)[(int((x / 0.44 + 0.5) * nx) % 2) + (int((z / 0.31 + 0.5) * nz) % 2)]); p.mesh(vs, fs, chk, 6, crease=80, out=False); p.mesh(vs, [f[::-1] for f in fs], 0xf0c9c0, 6, crease=80, out=False)
    p.ball((0.05, 0.27, 0.06), (0.16, 0.034, 0.034), lambda x, y, z: mix(0xe0a052, 0xa8662a, 0.5 + 0.5 * math.sin(x * 16)), 0, 9, 9, (0, 14, 10), ax="x")
    p.lathe([(0.075, 0.04), (0.112, 0.052), (0.114, 0.056), (0.075, 0.046), (0, 0.046)], 0xfaf6ec, 9, 18, "y", (0.36, 0, -0.18)); q = p.inside((0.36, 0.05, -0.18), (0, 25, 0))
    for y, c, k in ((0.012, 0xe8c48c, 0), (0.024, 0x6fae46, 8), (0.032, 0xd9402f, 5), (0.044, 0xe8c48c, 0)): q.slab([(-0.06, -0.045), (0.06, -0.045), (-0.06, 0.055)], 0.006 if c == 0xe8c48c else 0.003, c, k, (0, y, 0), TOP, 0.002)
    p.lathe([(0.0, 0.055), (0.03, 0.044), (0.05, 0.075), (0.052, 0.1), (0.035, 0.13), (0.015, 0.132), (0.0, 0.12)], lambda x, y, z: 0xd9302a if x > -0.034 else 0xfbeec4, 5, 12, "y", (0.42, -0.044, 0.1), crease=180, warp=lambda x, y, z: (max(x, -0.036), y, z)); p.tube([(0.42, 0.075, 0.1), (0.425, 0.105, 0.1)], 0.004, 0x5b3a22, 10, 4)
    p.ao = 0.12; return p


def c_chalk():
    """Hopscotch on the pavement, drawn by somebody with ideas: numbers, a sun, a heart, the box of chalks."""
    p = P("h_c_chalk"); C = [0xffffff, 0xffd23f, 0xff8fb8, 0x8fd3ff, 0xa6e38a]; q = p.inside((0, 0.004, 0), (-90, 0, 0)); num = 0   # q: x right, y = forward (-z)
    def line(a, b, c, w=0.028):
        d = math.hypot(b[0] - a[0], b[1] - a[1]); m = max(2, int(d / 0.12)); vs = []; ux, uy = (b[0] - a[0]) / d, (b[1] - a[1]) / d
        for i in range(m + 1): t = i / m; j = 0.006 * noise(a[0] + t * 3, b[1] + t, 1, 5); ww = w * (0.75 + 0.35 * noise(t * 4, a[0], b[1], 3)) / 2; x, y = a[0] + ux * d * t - uy * j, a[1] + uy * d * t + ux * j; vs += [(x + uy * ww, y - ux * ww, 0), (x - uy * ww, y + ux * ww, 0)]
        q.mesh(vs, [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(m)], c, 0, crease=80, out=False)
    for k in range(7):
        w = 0.47 if k % 3 == 2 else 0.21; x = 0 if k % 3 == 2 else 0.26 if k % 3 else -0.26; y = k * 0.5; h = 0.21; c = C[k % 5]
        for a, b in (((-w, -h), (w, -h)), ((w, -h), (w, h)), ((w, h), (-w, h)), ((-w, h), (-w, -h))): line((x + a[0], y + a[1]), (x + b[0], y + b[1]), c)
        num += 1; q.text(str(num), 0.27, c, 0, (x, y, 0), off=0.0, bold=0.012)
    s = q.inside((-0.0, 3.45, 0)); s.ring(0.13, 0.013, 0xffd23f, 0, 16, 3, flat=0.1)
    for i in range(8): a = i / 8 * TAU; line((math.cos(a) * 0.17, 3.45 + math.sin(a) * 0.17), (math.cos(a) * 0.24, 3.45 + math.sin(a) * 0.24), 0xffd23f, 0.024)
    for e in (-1, 1): s.disc(0.014, 0xffd23f, 0, (e * 0.045, 0.03, 0), None, 6, off=0.0)
    line((-0.05, 3.4), (0.05, 3.4), 0xffd23f, 0.018)
    b = p.inside((0.62, 0.0, -0.35), (0, 24, 0)); b.rbox((0.15, 0.03, 0.1), 0.004, 0x3f6fc0, 0, (0, 0.018, 0), s=0)
    for i, c in enumerate(C): b.lathe([(0.011, -0.05), (0.012, 0.04), (0.009, 0.045)], c, 0, 7, at=(-0.054 + i * 0.027, 0.038, 0))
    p.lathe([(0.012, -0.045), (0.012, 0.04), (0.007, 0.045)], 0xff8fb8, 0, 7, at=(0.48, 0.013, -0.62), rot=(0, 60, 0)); p.ao = 0.05; return p


CROWD = [sign, tin, blanket, cart, peel, pad, ufo, crate, chute, pin,
         c_phone, c_cup, c_book, c_news, c_map, c_bags, c_camera, c_broom, c_can, c_brush, c_brolly, c_guitar, c_kase, c_easel, c_mat, c_ball, c_jball, c_basket, c_chalk]


# triangles a piece may have (others: weapons and shields 2,300, shots and what passers-by hold 600, the rest 1,600)
MOST = {"cart": 3400, "ufo": 2600, "tin": 700, "jetpack": 2600, "ext_lever": 200, "ext_nozzle": 600, "c_guitar": 900, "c_kase": 900, "c_easel": 900, "c_basket": 1000, "c_can": 700, "c_camera": 1250, "c_chalk": 900}


def main():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = next((a[5:].split(",") for a in args if a.startswith("only=")), None)
    for name, fns in (("hand", HAND), ("gear", HAND2 + SHIELD + SHOT + [jetpack, ext_tank, ext_lever, ext_nozzle]), ("crowd", CROWD)):
        if [a for a in args if a in ("hand", "gear", "crowd")] and name not in args:
            continue
        made = []
        for f in fns:
            p = fit(f, MOST.get(f.__name__, 2300 if f in HAND + HAND2 + SHIELD else 600 if f in SHOT or f.__name__[:2] == "c_" else 1600))
            if only and p.name not in only: continue
            made.append(p)
        if made: pack(os.path.join(ASSETS, "mod-%s%s.glb" % (name, "-try" if only else "")), made)


main()
