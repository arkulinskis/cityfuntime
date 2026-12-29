"""The toys and the sky things of cft-chaos.js, modelled in Blender (2026-12-28; the user: "better and more detailed versions of
pretty much all low poly assets").

    python -I tools/slots.py blender tools/models_toys.py --        writes theme/assets/mod-toys.glb

Pieces by name (W.usePiece in cft-chaos.js): white parts of surface class 1 take the toy's own colour. Same size, origin and front
(+y here, -z in the game) as the simple shapes in cft-chaos.js, which stand in until the file is there. The kit is in models_decor2.py.
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models_decor2 import K, T, Rot, rx, ry, rz, PI, TAU, rgb, ss, mix, fbm, grad, arr, bake, write
W, INK, ROPE, WOOD = 0xffffff, 0x17191c, 0xc9b48a, 0x8a5a2b


def flat(pts, fs, col, p, k, m=None, smooth=False, sharp=None):
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in pts], [], fs); me.update(); return p.obj(me, col, k, smooth, 0, m, 0, sharp)


def gores(p, prof, n, sub, colf, bulge=.04, m=None, only=None):
    """A balloon skin sewn from n long panels (profile (r, z) bottom to top); colf(panel, row) = (colour, class). Panels swell between their seams."""
    by = {}
    for i in range(n):
        for j in range(len(prof) - 1):
            c = colf(i, j)
            if c is None: continue
            by.setdefault((c, i), []).append(j)
    for (c, i), rows in by.items():
        vs, fs, idx = [], [], {}
        def at(j, s):
            if (j, s) not in idx:
                r, z = prof[j]; a = (i + s / sub) / n * TAU; q = r * (1 - bulge + bulge * math.sin(PI * s / sub)); idx[j, s] = len(vs); vs.append((math.cos(a) * q, math.sin(a) * q, z))
            return idx[j, s]
        for j in rows:
            for s in range(sub): fs.append((at(j, s), at(j, s + 1), at(j + 1, s + 1), at(j + 1, s)))
        flat(vs, fs, c[0], p, c[1], m, True)


def crepe(p, path, rad, cols, seg=12, sq=.7, flare=.16, cap=True):
    """Layers of cut tissue paper round a path: rad = (half width, half height) at each point; one ruffled band per colour. cols: None = the toy's colour."""
    path = [Vector(v) for v in path]; n = len(cols); L = len(path) - 1
    def P(t): t *= L; i = min(int(t), L - 1); f = t - i; return path[i].lerp(path[i + 1], f), Vector(rad[i]).lerp(Vector(rad[i + 1]), f), (path[i + 1] - path[i]).normalized()
    def ring(t, grow, zig=0):
        c, r, d = P(min(1, max(0, t))); s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((1, 0, 0))).normalized(); u = s.cross(d); out = []
        for i in range(seg):
            a = i / seg * TAU; ca, sa = math.cos(a), math.sin(a); f = lambda v: math.copysign(abs(v) ** sq, v); out.append(c + (s * f(ca) * r[0] + u * f(sa) * r[1]) * grow + d * zig * (1 if i % 2 else -1))
        return out
    for b, c in enumerate(cols):
        a, e = ring(b / n, 1), ring((b + 1) / n, 1 + flare, (path[-1] - path[0]).length / n * .16); g = ring((b + 1) / n, 1 - .02); vs = a + e + e + g; fs = []
        for i in range(seg): j = (i + 1) % seg; fs += [(i, j, seg + j, seg + i), (2 * seg + i, 2 * seg + j, 3 * seg + j, 3 * seg + i)]
        if cap and b == n - 1: fs.append(tuple(3 * seg + i for i in range(seg)))
        if cap and b == 0: fs.append(tuple(reversed(range(seg))))
        o = flat(vs, fs, W if c is None else c, p, 1 if c is None else 6)
        import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()


def googly(p, x, y, z, r, n=(0, 1, 0), look=(0, 0), k=9):
    M = T((x, y, z)) @ Vector(n).to_track_quat("Y", "Z").to_matrix().to_4x4(); at = lambda a, b, c: tuple(M @ Vector((a, b, c))); q = M.to_3x3().to_4x4()
    p.ball(*at(0, 0, 0), r, r * .55, r, 0xf4f4f0, k, 10, 6, q); p.ball(*at(look[0] * r, r * .36, look[1] * r), r * .55, r * .3, r * .6, INK, 5, 8, 5, q); p.ball(*at(look[0] * r - r * .2, r * .62, look[1] * r + r * .25), r * .16, r * .1, r * .16, 0xffffff, 9, 5, 3, q)


# ------------------------------------------------------------------ on the street
COLS = [0xe04a78, 0xe8a812, 0x2fbf5c, 0x2f9fdc, 0x8850dc]


def pinata():
    """A paper donkey facing -x, hanging from its back."""
    p = K("pinata"); N = None; A, B, C, D = COLS[0], COLS[1], COLS[2], COLS[3]
    crepe(p, [(-.5, 0, .02), (-.2, 0, -.03), (.2, 0, -.02), (.5, 0, .03)], [(.2, .2), (.26, .26), (.26, .26), (.18, .19)], [N, A, N, B, N, C, N, D], 14)
    crepe(p, [(-.42, 0, .1), (-.6, 0, .36), (-.68, 0, .52)], [(.17, .17), (.14, .13), (.13, .12)], [N, B, N], 12)
    crepe(p, [(-.54, 0, .62), (-.72, 0, .56), (-.98, 0, .48)], [(.15, .16), (.16, .16), (.11, .11)], [N, D, N], 12); crepe(p, [(-.95, 0, .49), (-1.05, 0, .46)], [(.12, .11), (.1, .09)], [0xe9dcc4], 12, flare=.05)
    for x in (-.33, .33):
        for y in (-.15, .15): crepe(p, [(x, y, -.18), (x * 1.06, y, -.53)], [(.08, .08), (.07, .07)], [N, A if x < 0 else C, 0x4a3a5a], 8, flare=.22)
    for s in (-1, 1):
        p.ball(-.6, s * .1, .84, .07, .03, .19, W, 1, 8, 5, rx(-s * .28) @ ry(.12)); p.ball(-.625, s * .108, .84, .035, .022, .13, 0xe88aa4, 6, 6, 4, rx(-s * .28) @ ry(.12)); googly(p, -.77, s * .165, .63, .07, (-.35, s, .1), (-.15, -.1)); p.ball(-1.07, s * .045, .5, .012, .018, .018, INK, 5, 5, 3)
        p.tube([(-.7, s * .16, .71), (-.78, s * .17, .725), (-.85, s * .155, .695)], [.008, .016, .008], INK, 6, 4)
    p.tube([(-1.02, .1, .43), (-1.07, .05, .395), (-1.08, 0, .385), (-1.07, -.05, .395), (-1.02, -.1, .43)], .01, INK, 6, 4); p.box(.02, .05, .035, -1.082, .015, .37, 0xf4f4f0, 9, 0)   # one tooth
    for i in range(7): t = i / 6; x, z = -.52 + .06 * t + (.13 * t if t > .6 else 0) - .1 * math.sin(t * 3), .74 - .5 * t; p.lathe([(.05, 0), (.045, .06), (1e-5, .15)], COLS[i % 5], 6, 5, T((x + .06, 0, z)) @ ry(.9 + .3 * t))   # the mane
    for i in range(6): a = i / 6 * TAU; p.tube([(.52, 0, .1), (.64 + .03 * math.cos(a), .03 * math.sin(a), .1), (.72 + .05 * math.cos(a), .08 * math.sin(a), -.04 - .03 * (i % 3)), (.7 + .06 * math.cos(a), .1 * math.sin(a), -.2 - .05 * (i % 2))], [.03, .022, .02, .012], COLS[i % 5], 6, 4)
    # somebody has had a go already: a taped crack, a lollipop looking out
    for s in (-1, 1): p.box(.2, .012, .055, .12, .318, .04, 0xcfc6ae, 9, 0, ry(s * .7))
    p.tube([(-.08, .2, .2), (-.1, .36, .32)], .01, 0xf4f1ea, 9, 4); p.ball(-.108, .4, .36, .06, .035, .06, 0xd8362c, 5, 9, 5, rx(.7)); p.tube([(-.1 + math.cos(a) * a * .0075, .437, .365 + math.sin(a) * a * .0075) for a in [i * .8 for i in range(9)]], .006, 0xffffff, 9, 3)
    p.tube([(-.02, 0, .22), (0, .0, .34), (.0, 0, .62)], .014, ROPE, 6, 5); p.ball(0, 0, .35, .035, .035, .03, ROPE, 6, 6, 4)   # up to the rope of the gallows
    return p


def post(name, top):
    p = K(name); p.lathe([(.2, 0), (.2, .05), (.17, .07), (.1, .09), (.07, .13), (.068, top + .06), (.05, top + .1), (1e-5, top + .11)], WOOD, 10, 10); p.ball(0, 0, top + .16, .075, .075, .075, 0xe8a812, 9, 9, 6)
    n = int(top * 9); p.tube([(math.cos(i * .62) * .074, math.sin(i * .62) * .074, .2 + (top - .3) * i / n) for i in range(n + 1)], .017, 0xd8406c, 6, 4)   # a ribbon wound round it
    p.box(1.62, .1, .1, .74, 0, top, 0x9a6a3c, 10, .015); p.tube([(.05, 0, top - .55), (.55, 0, top - .05)], .035, WOOD, 10, 6); p.lathe([(.075, 0), (.085, .02), (.085, .1), (.075, .12)], 0x3a3d44, 3, 10, T((0, 0, top - .62)))
    for i in range(3): p.tube([(1.4 + .058 * math.cos(a), .0 + .025 * (i - 1), top + .058 * math.sin(a)) for a in ()] or [(1.4 + .02 * (i - 1), y, z) for y, z in ((-.06, top - .06), (-.06, top + .06), (.06, top + .06), (.06, top - .06), (-.06, top - .06))], .012, ROPE, 6, 4)
    p.tube([(1.4, 0, top - .04), (1.4, 0, top - .48), (1.4, 0, top - .9)], .013, ROPE, 6, 5)
    for i in range(6):   # cut paper flags
        x = .2 + i * .19; pts = [(-.075, 0), (.075, 0), (.075, -.13), (.04, -.1), (0, -.15), (-.04, -.1), (-.075, -.13)]; p.poly(pts, .006, T((x, .056, top - .05)) @ rz(.1 * (-1) ** i) @ rx(.12), COLS[i % 5], 6); p.poly([(math.cos(a) * .022, -.06 + math.sin(a) * .022) for a in [k / 6 * TAU for k in range(6)]], .008, T((x, .056, top - .05)) @ rz(.1 * (-1) ** i) @ rx(.12), 0xf4f1ea, 6)
    return p


def beachball():
    p = K("beachball"); C = [0xc83460, 0xc6c1b4, 0x1c80bc, 0xc6c1b4, 0xd8940c, 0xc6c1b4]; n = 16; prof = [(max(1e-4, math.sin(PI * i / n)), -math.cos(PI * i / n)) for i in range(n + 1)]
    gores(p, prof[1:-1], 6, 6, lambda i, j: (C[i], 9), .012)
    for s in (-1, 1): p.lathe([(.215, .974), (.205, .99), (.1, 1.004), (1e-5, 1.006)], 0xc6c1b4, 9, 18, Matrix.Diagonal((1, 1, 1, 1)) if s > 0 else rx(PI))
    p.lathe([(.075, 1.0), (.07, 1.018), (.035, 1.02), (.03, 1.045), (1e-5, 1.047)], 0x2a4f94, 9, 12); p.poly([(-.1, -.02), (.1, -.02), (.1, .02), (-.1, .02)], .012, T((.12, 0, 1.008)) @ rx(-PI / 2), 0x2f5fa8, 9)
    for a in (-.75, .75): M = rz(.52) @ rx(-.35); p.box(.3, .02, .085, *(M @ Vector((0, .995, 0))), 0xc9c4b4, 9, 0, M @ ry(a))   # it has been to the beach before
    q = rz(PI + .5); p.text("BOING", .3, q @ T((0, 1.0, .1)), 0x1f3a5a, 9); o = p.parts[-1][0]; co, _ = arr(o.data); co *= (1.006 / np.linalg.norm(co, axis=1))[:, None]; o.data.vertices.foreach_set("co", co.ravel())
    return p


def manhole():
    """The lid of the sewer launcher. The spring underneath shows when it goes up."""
    p = K("manhole"); I, I2 = 0x565b64, 0x3a3d44
    p.lathe([(1e-5, -.035), (.7, -.035), (.7, .02), (.68, .032), (.6, .034), (.59, .022), (1e-5, .022)], I2, 3, 28)
    for i in range(24): a0, a1 = i / 24 * TAU, (i + .96) / 24 * TAU; flat([(math.cos(a) * r, math.sin(a) * r, .037) for a, r in ((a0, .605), (a0, .672), (a1, .672), (a1, .605))], [(0, 1, 2, 3)], 0xd9a012 if i % 2 else 0x222428, p, 9)
    for i in range(16):
        a = i / 16 * TAU; p.box(.09, .045, .014, math.cos(a) * .53, math.sin(a) * .53, .029, I, 3, 0, rz(a))
    for s in (-1, 1): p.poly([(-.05, -.02), (.05, -.02), (.05, .02), (-.05, .02)], .004, T((s * .4, 0, .0235)) @ rx(PI / 2), 0x0c0e10, 0)   # pick holes
    U = lambda x, y, s=0: T((x, y, .032 + s)) @ rx(PI / 2)
    p.poly([(-.32, -.055), (.32, -.055), (.32, .07), (-.32, .07)], .012, U(0, .2, -.006), 0xd9a012, 9, False); p.text("STAND HERE", .1, U(0, .195, .002), 0x17191c, 9); p.text("(DO NOT)", .07, U(0, .36, -.006), 0xd8d4c4, 9)
    for dy, w in ((-.3, 1), (-.12, .8)): p.poly([(x * w, z * w) for x, z in ((-.17, -.06), (0, .1), (.17, -.06), (.17, -.12), (0, .03), (-.17, -.12))], .014, U(0, dy, -.004), 0xd9a012, 9, False)
    p.tube([(math.cos(i * TAU / 9) * .36, math.sin(i * TAU / 9) * .36, -.05 - .75 * i / 32) for i in range(33)], .035, 0xc23a30, 3, 5); p.lathe([(1e-5, -.86), (.4, -.86), (.42, -.8), (1e-5, -.8)], I2, 3, 14)
    p.ball(-.36, -.3, .03, .1, .07, .012, 0x6f9a34, 5, 8, 3); p.ball(-.42, -.16, .03, .05, .05, .01, 0x6f9a34, 5, 7, 3)   # something it burped up
    return p


def cushion():
    p = K("cushion"); P, P2 = 0xc44a74, 0xa02a4c; n = 7; top = lambda r: .1 + .105 * max(0, 1 - (r / .49) ** 3.2) ** .5; up = [(.49 * math.sin(PI / 2 * i / n) ** .8 if i else 1e-5, 0) for i in range(n + 1)][::-1]
    prof = [(1e-5, .012), (.3, .012), (.44, .045), (.485, .085), (.53, .092), (.53, .108), (.485, .115)] + [(r, top(r)) for r, _ in up[1:-1]] + [(1e-5, top(0))]
    def skin(co, no): r = np.hypot(co[:, 0], co[:, 1]); return mix(mix(rgb(P)[None], rgb(P2)[None], ss(.47, .52, r)), rgb(0xd86a90)[None], ss(.45, .1, r) * .6)
    o = p.lathe(prof, skin, 9, 32); co, _ = arr(o.data); a = np.arctan2(co[:, 1], co[:, 0]); w = ss(.6, .1, np.abs(a - PI / 2)) * ss(.2, .45, np.hypot(co[:, 0], co[:, 1])); co[:, 2] += w * .014 * np.sin(a * 24); o.data.vertices.foreach_set("co", co.ravel())   # gathered towards the neck
    p.lathe([(.12, 0), (.08, .05), (.065, .1), (.085, .15), (.12, .19), (.115, .2), (.075, .15), (1e-5, .1)], P2, 9, 12, T((0, .46, .1)) @ rx(-PI / 2) @ Matrix.Diagonal((1, .75, 1, 1))); p.lathe([(.075, -.012), (.085, 0), (.075, .012)], 0xe8a812, 9, 12, T((0, .555, .1)) @ rx(-PI / 2) @ Matrix.Diagonal((1, .75, 1, 1)))
    def drape(o, d): c, _ = arr(o.data); c[:, 2] = [top(min(.48, math.hypot(q[0], q[1]))) + d for q in c]; o.data.vertices.foreach_set("co", c.ravel())
    U = lambda x, y: T((x, y, .2)) @ rx(PI / 2); drape(p.text("WHOOPEE", .15, U(0, -.07), 0x6c1030, 9), .005); drape(p.text("CUSHION", .09, U(0, .06), 0x6c1030, 9), .005)
    for x, y, r in ((-.07, .205, .055), (.0, .19, .07), (.075, .21, .05)): drape(p.poly([(math.cos(i / 9 * TAU) * r, math.sin(i / 9 * TAU) * r) for i in range(9)], .002, U(x, y), 0xf6e4c0, 9, False), .004 + r * .02)   # a small printed cloud
    return p


def tubes():
    out = []; p = K("tube_base"); D, G = 0x3a3e46, 0x23262b
    p.box(.7, .7, .36, 0, 0, .24, D, 9, .04); p.box(.74, .74, .05, 0, 0, .06, G, 9, .012); p.lathe([(.36, .42), (.33, .455), (.25, .46), (.245, .5), (.215, .5), (.21, .44), (1e-5, .43)], G, 9, 18)
    for a in range(4):
        M = rz(a * PI / 2); p.poly([(math.cos(i / 14 * TAU) * .14, math.sin(i / 14 * TAU) * .14) for i in range(14)], .01, M @ T((0, .352, .24)), 0x101215, 9, False)
        for r in (.05, .1, .145): p.lathe([(r - .006, -.005), (r, .006), (r + .006, -.005)], 0x8a9098, 3, 12, M @ T((0, .36, .24)) @ rx(-PI / 2))
        for i in range(2): p.box(.29, .01, .014, *(M @ Vector((0, .362, .24))), 0x8a9098, 3, 0, M @ ry(i * PI / 2 + .78))
        p.box(.1, .1, .05, *(M @ Vector((.3, .3, .025))), 0x17191c, 9, 0)
    p.box(.16, .012, .1, .24, .355, .36, 0xe8a812, 9, 0); p.text("!", .1, T((.24, .3625, .36)), INK, 9); p.tube([(-.2, -.35, .12), (-.3, -.5, .03), (-.12, -.62, .015), (.1, -.52, .015)], .014, 0xd8662a, 9, 5); p.tube([(-.36, -.1, .3), (-.42, -.1, .34), (-.42, .1, .34), (-.36, .1, .3)], .014, 0x8a9098, 3, 5)
    out.append(p)
    rad = lambda k: .21 - .015 * k; random.seed(9)
    def skin(p, k, z0=-.04, z1=.94, seg=14, rows=9):   # a blown-up sleeve with creases running round it where it bends
        vs, fs = [], []; R = rad(k)
        for j in range(rows + 1):
            t = j / rows; z = z0 + (z1 - z0) * t; b = .9 + .13 * math.sin(PI * t) + (.045 if j % 2 else -.03) * abs(1 - 2 * t) ** 1.3
            for i in range(seg): a = i / seg * TAU; q = R * b * (1 + .03 * math.sin(a * 3 + j * 1.9)); vs.append((math.cos(a) * q, math.sin(a) * q, z + .014 * math.sin(a * 2 + j)))
        for j in range(rows):
            for i in range(seg): fs.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
        def seam(co, no): a = np.arctan2(co[:, 1], co[:, 0]); return mix(np.ones((len(co), 3)), np.full((1, 3), .72), (np.abs(np.abs(a) - PI / 2) > 1.45) * 1.0)
        flat(vs, fs, seam, p, 1, None, True)
    for k in range(4):
        p = K("tube_%d" % k); skin(p, k, z1=.94 if k < 3 else .9)
        if k < 3: p.lathe([(rad(k) * .97, .0), (rad(k) * 1.05, .03), (rad(k) * .97, .06)], (0xf0ece0, 0x2a2d33)[k % 2], 9, 14)
        if k == 1:
            for s in (-1, 1):
                a = [(s * .14, 0, .72), (s * .34, 0, .74), (s * .56, .02, .62), (s * .76, .03, .5), (s * .84, .03, .44)]; p.tube(a, [.09, .1, .095, .105, .08], W, 1, 9)
                for i in range(5): d = -.5 + i * .25; b = Vector((s * .83, .03, .45)); flat([b + Vector((0, d * .16 - .022, .02 - abs(d) * .06)), b + Vector((0, d * .16 + .022, .02 - abs(d) * .06)), b + Vector((s * .13, d * .34 + .02, .0 + .05 * (i % 2))), b + Vector((s * .13, d * .34 - .02, .0 + .05 * (i % 2))), b + Vector((s * .24, d * .5 + .016, -.09 + .04 * (i % 3))), b + Vector((s * .24, d * .5 - .016, -.09 + .04 * (i % 3)))], [(0, 1, 2, 3), (3, 2, 4, 5), (3, 2, 1, 0), (5, 4, 2, 3)], W, p, 1)
            o = p.text("SALE", .15, T((0, .2, .36)), 0xf6f2e6, 9); c, _ = arr(o.data); a = c[:, 0] / .2; o.data.vertices.foreach_set("co", np.stack([np.sin(a) * .222, np.cos(a) * .222, c[:, 2]], 1).ravel())
        if k == 3:
            p.lathe([(rad(3) * .91, .9), (rad(3) * .82, .96), (rad(3) * .45, 1.0), (1e-5, 1.01)], W, 1, 14)
            for s in (-1, 1): googly(p, s * .083, .15, .68, .078, (s * .28, 1, .08), (-s * .1, -.05)); p.tube([(s * .02, .18, .8), (s * .1, .165, .83), (s * .16, .11, .8)], .013, INK, 9, 4)
            mouth = [(math.cos(PI + i / 8 * PI) * .115, math.sin(PI + i / 8 * PI) * .15) for i in range(9)]; bend = lambda o: (lambda c: o.data.vertices.foreach_set("co", np.stack([np.sin(c[:, 0] / .17) * c[:, 1], np.cos(c[:, 0] / .17) * c[:, 1], c[:, 2]], 1).ravel()))(arr(o.data)[0])
            bend(p.poly(mouth, .012, T((0, .178, .53)), 0x5a1420, 9, False)); bend(p.poly([(x * .85, z * .28) for x, z in mouth], .012, T((0, .184, .525)), 0xf4f4f0, 9, False)); bend(p.poly([(math.cos(i / 7 * TAU) * .05, math.sin(i / 7 * TAU) * .03) for i in range(7)], .01, T((0, .184, .425)), 0xe0607a, 9, False))
            for i in range(9):   # hair that was meant to be ribbons
                a = i / 9 * TAU + .2; d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)); b = Vector((0, 0, .97)) + d * .07; h = .2 + .05 * (i % 3); v = [b - s * .025, b + s * .025, b + d * .09 + s * .028 + Vector((0, 0, h)), b + d * .09 - s * .028 + Vector((0, 0, h)), b + d * .22 + s * .02 + Vector((0, 0, h * .75)), b + d * .22 - s * .02 + Vector((0, 0, h * .75))]
                flat(v, [(0, 1, 2, 3), (3, 2, 4, 5), (3, 2, 1, 0), (5, 4, 2, 3)], (W if i % 2 else 0x2a2440), p, 1 if i % 2 else 9)
        out.append(p)
    return out


# ------------------------------------------------------------------ in the air
def balloon():
    """A party balloon with a face; its ribbon hangs down to -1.8."""
    p = K("balloon"); n = 11; prof = [(max(1e-5, math.sin(PI * i / n) * (.45 - .035 * math.cos(PI * i / n) * -1 * (1 if i < n / 2 else -.6))), -math.cos(PI * i / n) * .525 - (.03 if i == 0 else 0)) for i in range(n + 1)]
    p.lathe(prof, grad(0xb4b4b4, 0xe4e4e4, -.5, .1), 1, 16); p.lathe([(.02, -.55), (.03, -.575), (.075, -.615), (.06, -.62), (1e-5, -.58)], 0xc9c9c9, 1, 8); p.ball(-.2, .3, .24, .075, .03, .05, 0xf4f4f0, 5, 8, 4, rz(.55) @ rx(.5) @ ry(-.5)); at = lambda x, z: math.sqrt(max(0, .45 ** 2 * (1 - (z / .525) ** 2) - x * x)) + .004
    for s in (-1, 1): p.ball(s * .12, at(.12, .07), .07, .038, .022, .062, INK, 5, 8, 5, rz(-s * .28)); p.ball(s * .12 - .012, at(.12, .09) + .018, .095, .012, .008, .014, W, 9, 5, 3); p.ball(s * .22, at(.22, -.02) - .004, -.02, .045, .015, .028, 0xe05a78, 9, 7, 4, rz(-s * .5))
    p.tube([(s * .13, at(s * .13, -.05 - .075 * (1 - s * s)), -.05 - .075 * (1 - s * s)) for s in (-1, -.6, 0, .6, 1)], .013, INK, 9, 4)
    r = [(.045 * math.sin(i * .9) * min(1, i / 5), .045 * math.cos(i * .9) * min(1, i / 5), -.6 - 1.2 * i / 20) for i in range(21)]; p.tube(r, .009, 0xf0ece0, 6, 3); return p


def waterballoon():
    """Full to bursting, and it knows what is coming."""
    p = K("waterballoon"); o = p.lathe([(1e-5, .31), (.09, .3), (.17, .255), (.235, .16), (.268, .04), (.268, -.06), (.23, -.17), (.13, -.255), (.045, -.285), (.028, -.305), (.06, -.34), (1e-5, -.33)][::-1], grad(0x125a9c, 0x2a90cc, -.25, .25), 5, 16)
    for s in (-1, 1): p.ball(s * .085, .243, .06, .05, .03, .06, 0xe9eef0, 9, 8, 5, rz(-s * .3)); p.ball(s * .08, .268, .055, .02, .014, .026, INK, 5, 6, 4)
    p.ball(0, .258, -.07, .035, .018, .045, 0x0c2c50, 9, 8, 4); return p


def blimp():
    p = K("blimp"); S, S2, P, N = 0x9ea4ae, 0x868d9a, 0xc43860, 0x2f333b; H = rx(-PI / 2); sc = Matrix.Diagonal((1, 5 / 7, 1, 1)); n = 14   # long axis on y, the nose at +y
    prof = [(3.5 * max(1e-4, math.sin(PI * i / n)) ** .82, 9 * -math.cos(PI * i / n)) for i in range(n + 1)]
    def skin(i, j): return (P, 6) if j >= n - 2 or i in (0, 9, 10, 19) else ((S, 6) if i % 2 else (S2, 6))   # a pink stripe behind the banners, a pink nose
    gores(p, prof, 20, 2, skin, .018, H @ sc @ rz(TAU / 40 * 0))
    p.lathe([(.55, 8.72), (.5, 8.95), (.3, 9.05), (1e-5, 9.08)], N, 3, 12, H @ sc); [p.tube([H @ sc @ Vector((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((.5, 8.9), (1.45, 8.45), (2.0, 7.9))], .05, 0xd9dce2, 3, 4) for a in [i / 10 * TAU for i in range(10)]]
    for r, z in ((prof[4][0] * 1.004, prof[4][1]), (prof[10][0] * 1.004, prof[10][1])): p.lathe([(r, z - .12), (r + .03, z), (r, z + .12)], 0xe8a812, 9, 40, H @ sc)
    for a in range(4):   # tail fins with their rudders
        M = ry(a * PI / 2) @ T((0, 0, (1.15, 1.6, 1.15, 1.6)[a])); q = lambda y, z: (y, z); fin = [(-5.2, 0), (-7.3, 2.0), (-8.1, 2.15), (-8.1, -.2)]; rud = [(-8.18, -.1), (-8.18, 2.15), (-9.0, 1.9), (-9.0, .2)]
        p.poly([q(*v) for v in fin], .22, M @ rz(PI / 2), P, 9); p.poly([q(*v) for v in rud], .16, M @ Rot(PI / 2, 4, "Z"), 0xe8a812, 9)
    # the gondola: round windows, somebody at the wheel
    def cab(q): q.box(1.7, 3.4, 1.0, 0, 1.0, -2.95, 0, 0, 0); q.ball(0, 2.6, -2.95, .85, .8, .5, 0, 0, 14); q.ball(0, -.6, -2.9, .85, .7, .5, 0, 0, 14)
    p.clay(cab, 0xe6dcc4, 9, 260, .13, 3, sharp=.9); p.box(1.2, 4.2, .5, 0, 1.0, -2.45, N, 9, .05); p.box(1.3, 3.6, .14, 0, 1.0, -3.47, 0xd8446c, 9, .04)
    for s in (-1, 1):
        for i in range(4): p.lathe([(.27, 0), (.27, .07), (.2, .07), (.2, .03), (1e-5, .03)], 0xb98a3a, 3, 10, T((s * .8, -.2 + i * .75, -2.88)) @ ry(s * PI / 2)); p.lathe([(.2, .04), (1e-5, .045)], 0xffe2a0, 2, 8, T((s * .8, -.2 + i * .75, -2.88)) @ ry(s * PI / 2))
        p.tube([(s * .7, -.3, -2.7), (s * 1.5, -.5, -2.6)], .07, N, 3, 5); E = T((s * 1.6, -.5, -2.6)) @ H; p.lathe([(1e-5, -.55), (.2, -.5), (.3, -.1), (.3, .35), (.14, .5), (1e-5, .52)], 0xd9dce2, 3, 12, E); p.ball(s * 1.6, -1.12, -2.6, .1, .12, .1, 0xe8a812, 3, 7, 4)
        for b in range(3): p.box(.16, .04, .85, s * 1.6, -1.1, -2.6, 0x8a5a2b, 10, 0, T((0, 0, 0)) @ ry(b * TAU / 6 + .3) @ rz(.3))
        p.ball(s * 3.44, 0, 0, .12, .16, .12, 0xff4a3a if s < 0 else 0x3ae06a, 5, 7, 4)
    p.poly([(-.55, -.2), (.55, -.2), (.45, .22), (-.45, .22)], .06, T((0, 3.32, -2.8)) @ rx(.25), 0x9fd4f0, 2); p.clay(lambda q: [q.ball(0, 3.3, -2.62, .2, .16, .2, 0xe0a01c), q.ball(0, 3.5, -2.66, .13, .15, .04, 0xdc640c), q.ball(0, 3.28, -2.48, .23, .18, .1, 0x5a3a24)], None, 9, 110, .04, 1)   # a duck. Of course
    for s in (-1, 1): p.ball(s * .08, 3.45, -2.57, .035, .025, .045, INK, 5, 5, 3)
    p.tube([(0, 8.9, -.2), (.1, 8.6, -2.0), (-.1, 8.3, -3.6), (.1, 8.2, -4.6)], .045, ROPE, 6, 4)
    for x in (-.16, .16): p.tube([(x, -.6, -3.4), (x * 1.1, -.7, -5.2)], .03, ROPE, 6, 4)
    for i in range(6): p.box(.34, .06, .05, 0, -.61 - i * .016, -3.65 - i * .28, 0x9a6a3c, 10, 0)
    for a in (-.75, .75): p.box(.08, 1.1, .3, 2.88, 3.6, 1.12, 0xe0c9a0, 9, 0, rz(.1) @ ry(-.42) @ rx(a))   # a puncture, dealt with
    return p


def hab():
    """The hot-air balloon: two sets of panels in its two colours, then everything else."""
    a, b, c = K("hab_a"), K("hab_b"), K("hab_c")
    prof = [(1.35, -5.55), (1.85, -4.75), (2.6, -3.6), (3.45, -2.3), (4.2, -1.0), (4.75, .3), (5.0, 1.5), (4.92, 2.6), (4.45, 3.8), (3.6, 4.8), (2.4, 5.5), (1.0, 5.92)]
    SILK = 0xd2d2d2; flip = lambda i, j: (i + (1 if j in (5, 6) else 0)) % 2   # a chequered belt round its middle
    gores(a, prof, 16, 3, lambda i, j: (SILK, 1) if flip(i, j) == 0 else None, .05); gores(b, prof, 16, 3, lambda i, j: (SILK, 1) if flip(i, j) else None, .05)
    for j in (5, 7): r, z = prof[j]; c.lathe([(r * .99, z - .12), (r * 1.012, z), (r * .99, z + .12)], 0xb4ad9a, 6, 48)
    c.lathe([(1.02, 5.88), (.95, 5.98), (.3, 6.06), (.18, 6.2), (1e-5, 6.22)], 0xb4ad9a, 6, 16)
    n = 16; vs = [(math.cos(i / (2 * n) * TAU) * r, math.sin(i / (2 * n) * TAU) * r, z + (.16 if (i % 2 and z < -5.6) else 0)) for r, z in ((1.36, -5.5), (1.2, -5.95)) for i in range(2 * n)]; m = 2 * n; fs = [(m + i, m + (i + 1) % m, (i + 1) % m, i) for i in range(m)]; flat(vs + vs, fs + [tuple(2 * m + v for v in reversed(f)) for f in fs], 0xe6dcc4, c, 6)   # the scalloped skirt
    WK, WD = 0x9a6a34, 0x6f4a26; Z = -8.0
    for i in range(7): z = Z - .58 + i * .165; c.lathe([(.78, z), (.83, z + .08), (.78, z + .165)], (WK, 0x86592a)[i % 2], 10, 4 if 0 else 16, Matrix.Identity(4))
    sq = lambda o: (lambda q: o.data.vertices.foreach_set("co", np.stack([np.sign(q[:, 0]) * np.minimum(np.abs(q[:, 0]) * 1.28, .8), np.sign(q[:, 1]) * np.minimum(np.abs(q[:, 1]) * 1.28, .8), q[:, 2]], 1).ravel()))(arr(o.data)[0])
    for o, _, _ in c.parts[-7:]: sq(o)
    sq(c.lathe([(1e-5, Z - .6), (.8, Z - .6), (.8, Z - .56)], WD, 10, 16)); sq(c.lathe([(.8, Z + .55), (.86, Z + .58), (.86, Z + .66), (.8, Z + .69), (.72, Z + .66), (.72, Z - .2), (1e-5, Z - .2)], 0x7a3a24, 9, 16))   # a leather rim, the floor inside
    for x in (-.72, .72):
        for y in (-.72, .72): c.tube([(x, y, Z + .6), (x * .8, y * .8, Z + 1.55)], .035, 0xb9bdc4, 3, 5); c.tube([(x * .8, y * .8, Z + 1.55), (x * 1.25, y * 1.25, -5.55)], .02, ROPE, 6, 3); c.ball(x * 1.13, y * .45, Z - .02, .13, .13, .24, 0xb9a47a, 6, 7, 5); c.tube([(x * 1.13, y * .45, Z + .2), (x * 1.06, y * .45, Z + .62)], .015, ROPE, 6, 3)
    for s in (-1, 1): c.tube([(-.58, s * .58, Z + 1.55), (.58, s * .58, Z + 1.55)], .035, 0xb9bdc4, 3, 5); c.tube([(s * .58, -.58, Z + 1.55), (s * .58, .58, Z + 1.55)], .035, 0xb9bdc4, 3, 5); c.lathe([(.1, 0), (.14, .06), (.14, .36), (.1, .4), (1e-5, .4)], 0x8a9098, 3, 8, T((s * .2, 0, Z + 1.5)))
    c.tube([(-.58, 0, Z + 1.55), (.58, 0, Z + 1.55)], .03, 0xb9bdc4, 3, 5); c.lathe([(.12, Z + 1.92), (.26, Z + 2.2), (.2, Z + 2.55), (1e-5, Z + 3.05)], 0xff8a1a, 0, 8); c.lathe([(.08, Z + 1.92), (.29, Z + 2.12), (.12, Z + 2.4), (1e-5, Z + 2.55)], 0xffd84a, 0, 6, T((.01, .05, -.02)))
    # the crew: a sheep in flying goggles
    c.clay(lambda q: [q.ball(-.1 + .17 * math.cos(i * 1.05), .28 + .15 * math.sin(i * 1.05), Z + .62 + .06 * (i % 2), .19, .19, .19, 0xd8d2c4) for i in range(6)] + [q.ball(-.1, .34, Z + .92, .2, .19, .17, 0xd8d2c4)], 0xd2ccbe, 6, 190, .06, 1); c.ball(-.1, .52, Z + .86, .13, .17, .16, 0x3a3230, 7, 10, 6, rx(-.3))
    for s in (-1, 1): c.ball(-.1 + s * .19, .43, Z + .9, .1, .04, .05, 0x3a3230, 7, 7, 4, ry(s * .4)); c.lathe([(.075, 0), (.075, .04), (.05, .045), (1e-5, .04)], 0xb98a3a, 3, 8, T((-.1 + s * .075, .62, Z + .95)) @ rx(-PI / 2 + .1)); c.ball(-.1 + s * .075, .67, Z + .955, .05, .02, .05, 0x9fd4f0, 5, 7, 4); c.ball(-.1 + s * .2, .72, Z + .66, .07, .09, .06, 0x3a3230, 7, 7, 4)
    c.box(.5, .02, .3, .28, .84, Z + .1, 0xe6dcc4, 6, 0); c.text("BAA-LOON", .1, T((.28, .853, Z + .1)), 0x7a3a24, 6)
    return [a, b, c]


def whale():
    """It flies because of the beanie."""
    p = K("whale"); B, B2, L = 0x3f6fc0, 0x2a4f94, 0xc3cbd8
    def body(q):
        q.ball(0, 1.6, .1, 3.9, 7.6, 2.95, seg=26, rings=16); q.ball(0, 5.0, -.25, 3.5, 4.4, 2.75, seg=22, rings=14); q.tube([(0, -3.2, .2), (0, -6.5, .35), (0, -9.4, .75), (0, -11.8, .95)], [2.5, 1.6, .85, .5], 0, 0, 16)
        for s in (-1, 1):
            q.poly([(s * x, y) for x, y in ((-.3, -10.9), (.9, -11.3), (2.6, -12.1), (4.0, -13.3), (4.7, -14.75), (3.6, -14.35), (2.2, -13.9), (1.0, -13.6), (-.3, -13.0))], .62, T((0, 0, .95)) @ ry(-s * .13) @ rx(-PI / 2), 0, 0)
            q.poly([(s * x, y) for x, y in ((-.8, 1.3), (.9, 1.0), (2.2, .1), (3.0, -1.4), (3.2, -2.9), (2.3, -2.4), (1.2, -1.5), (-.8, -.9))], .6, T((s * 2.9, 2.5, -1.35)) @ ry(s * .42) @ rx(-PI / 2), 0, 0)
        q.tube([(0, -3.4, 2.5), (0, -4.6, 3.3), (0, -5.4, 3.5)], [.8, .4, .1], 0, 0, 10)
    def pleats(co, no):   # pleats under the chin; a jaw line
        t = np.zeros(len(co)); fp = ss(3.4, 4.0, np.abs(co[:, 0]))
        chin = ss(-.9, -1.3, co[:, 2]) * ss(-1.5, 0, co[:, 1]) * (1 - fp); t -= .17 * chin * ss(.2, 1, np.cos(co[:, 0] * 5.2)); return t
    jaw = lambda y: -.75 + .055 * (y - 3.5) ** 2 * (y < 3.5) + .02 * (y - 3.5) ** 2 * (y >= 3.5)
    def col(co, no):
        n = fbm(co, .45); c = mix(rgb(B)[None], rgb(B2)[None], ss(1.0, 3.2, co[:, 2] + n)); c = c * (1 + .1 * n)[:, None]; belly = ss(-.55, -1.05, co[:, 2] + .25 * n) * ss(-9, -5, co[:, 1]) * ss(4.6, 3.9, np.abs(co[:, 0]))
        c = mix(c, rgb(L)[None], belly); c = mix(c, rgb(0x7d92b4)[None], belly * ss(.35, 1, np.cos(co[:, 0] * 5.2)) * ss(-1.0, -1.5, co[:, 2]) * .8); return mix(c, rgb(0x9fb8e0)[None], .7 * ss(.34, .5, fbm(co, .9, 7)) * ss(.5, 1.6, co[:, 2]))
    o = p.clay(body, col, 9, 2100, .22, 5, pleats)
    from mathutils.bvhtree import BVHTree; bv = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [tuple(f.vertices) for f in o.data.polygons]); hit = lambda q, d: bv.ray_cast(Vector(q), Vector(d))
    def on(x, y, z, out=.0): c = Vector((0, min(y, 5.0), 0)); d = (Vector((x, y, z)) - c).normalized(); h, n, _, _ = bv.ray_cast(c + d * 14, -d); return (h or Vector((x, y, z))) + d * out, d
    sm = [on(math.sin(a) * 4, 4.6 + math.cos(a) * 4.6, -.55 + .75 * abs(a / 1.75) ** 3, .03)[0] for a in [-1.75 + i * .25 for i in range(15)]]; p.tube(sm, [.05] + [.11] * 13 + [.05], 0x1f2f58, 9, 5)
    for s in (-1, 1):
        e, d = on(s * 3.3, 7.5, .75); n = Vector((s * .8, .62, .1)).normalized(); googly(p, *(e - n * .1), .62, n, (-s * .12, 0)); M = T(e - n * .12) @ n.to_track_quat("Y", "Z").to_matrix().to_4x4(); p.ball(*(M @ Vector((0, .05, .32))), .7, .42, .4, B2, 9, 10, 5, M.to_3x3().to_4x4() @ rx(-.2))   # a sleepy lid
        c, d = on(s * 3.6, 6.6, -.15); p.ball(*c, .16, .5, .3, 0xe0809a, 9, 9, 5, Vector((s, .45, 0)).normalized().to_track_quat("X", "Z").to_matrix().to_4x4())
        for i, (y, z, r) in enumerate(((4.8, 1.4, .24), (4.2, 1.1, .17), (4.5, 1.9, .15), (-3.6, .9, .2), (-4.1, 1.2, .14))):   # barnacles
            c, d = on(s * 4, y + (i % 2) * .3 * s, z); M = T(c - d * .05) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(); p.lathe([(r, 0), (r * .6, r * .8), (r * .4, r * .8), (r * .3, r * .5), (1e-5, r * .5)], 0xcfc8b6, 0, 7, M)
    # a beanie with a propeller
    C = [0xd8362c, 0xe8a812, 0x2fa05a, 0xe6e2d8]; h, _ = on(0, 5.2, 8); M = T((0, 5.2, h.z - .38)) @ rx(-.2); gores(p, [(1.75, 0), (1.68, .5), (1.4, .95), (.85, 1.28), (.12, 1.42)], 8, 2, lambda i, j: (C[i % 4], 6), .03, M); p.lathe([(1.74, -.02), (1.88, .1), (1.74, .26)], 0x2a3f78, 6, 18, M)
    p.lathe([(.14, 1.38), (.1, 1.85), (.17, 1.9), (.17, 2.05), (1e-5, 2.1)], 0xe8a812, 3, 8, M)
    for s in (-1, 1): p.ball(*(M @ Vector((s * .75, 0, 1.96))), .72, .24, .05, 0xd8362c if s < 0 else 0x2a9fdc, 9, 9, 4, M.to_3x3().to_4x4() @ rx(s * .4))
    p.lathe([(.32, 0), (.26, .14), (.16, .14), (.12, .02), (1e-5, .02)], B2, 9, 10, T((0, 1.9, on(0, 1.9, 8)[0].z - .04)))   # blowhole
    # a gull that has fallen asleep on its back
    z = on(0, -1.2, 8)[0].z; p.clay(lambda q: [q.ball(0, -1.2, z + .25, .28, .48, .26, 0xb8b6b0), q.ball(0, -.82, z + .55, .19, .2, .19, 0xb8b6b0), q.ball(0, -1.65, z + .3, .16, .3, .07, 0x4a4e58)], None, 7, 120, .06, 2); p.lathe([(.07, 0), (1e-5, .24)], 0xe8a020, 9, 5, T((0, -.66, z + .54)) @ rx(-PI / 2 - .2))
    return p


def hoop():
    """Unlit, so it can be seen from far off: the light on the gold is painted on."""
    p = K("hoop"); L = Vector((-.35, .5, .8)).normalized(); R = 2.4
    def gold(lo, hi): return lambda co, no: mix(rgb(lo)[None], rgb(hi)[None], ss(-.75, .85, no @ np.array(L) + .25 * np.abs(no[:, 1])))
    n, m = 48, 10; vs, fs = [], []   # a rope of two strands of gold
    for i in range(n):
        a = i / n * TAU
        for j in range(m): b = j / m * TAU; r = .2 * (1 + .07 * math.cos(2 * b - a * 12)); q = R + r * math.cos(b); vs.append((math.cos(a) * q, r * math.sin(b), math.sin(a) * q))
    for i in range(n):
        for j in range(m): fs.append((i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j))
    o = flat(vs, [f[::-1] for f in fs], gold(0xb8690a, 0xffdc5a), p, 0, None, True)
    star = lambda r: [(math.sin(i * PI / 5) * (r if i % 2 == 0 else r * .46), math.cos(i * PI / 5) * (r if i % 2 == 0 else r * .46)) for i in range(10)]
    for i in range(8):
        a = i / 8 * TAU + PI / 8; M = T((math.cos(a) * R, 0, math.sin(a) * R)) @ ry(PI / 2 - a); big = i in (1, 2, 5, 6)
        for s in (-1, 1):
            c = Vector((0, s * .33, 0)); pts = [M @ Vector((x, s * .22, z)) for x, z in star(.34)]; f = [(10, k, (k + 1) % 10) for k in range(10)]; hue = (0xffffff, 0xf6c02a); v = [q for t in f for q in (M @ c, pts[t[1]], pts[t[2]])]; cs = np.array([rgb(hue[k % 2]) * (.93 if k % 2 else 1) for k in range(10) for _ in range(3)])
            flat(v, [(3 * k, 3 * k + 1, 3 * k + 2) if s > 0 else (3 * k, 3 * k + 2, 3 * k + 1) for k in range(10)], (lambda cs: lambda co, no: cs)(cs), p, 0)
    for s in (-1, 1):   # little wings
        for i in range(5):
            a = .75 - i * .27; l = .95 - i * .13; M = T((s * (R + .12), 0, .22 - i * .1)) @ ry(-s * a) ; q = [(0, -.05), (s * l * .5, -.11), (s * l, .03), (s * l * .55, .12), (0, .08)]; t = 1 - i * .06
            for f in (1, -1): p.poly(q, .05 - i * .006, M @ T((0, f * .03, 0)), tuple(rgb(0xffffff) * t * np.array((1, .98, .9))), 0, False)
    return p


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = [q.join() for q in [pinata(), post("pinata_post", 3.95), post("pinata_post_low", 2.55), beachball(), manhole(), cushion(), *tubes(), balloon(), waterballoon(), blimp(), *hab(), whale(), hoop()]]
    d = {"blimp": 2.5, "whale": 3, "hab_a": .8, "hab_b": .8, "hab_c": .8, "pinata": .16, "cushion": .15, "tube_0": .12, "tube_1": .15, "tube_2": .12, "tube_3": .15, "tube_base": .2, "manhole": .06, "beachball": .1, "balloon": .15, "waterballoon": .1}; least = {"blimp": .85, "hab_a": .85, "hab_b": .85}
    bake([o for o in objs if o.name != "hoop"], d, least); write("mod-toys.glb", objs)


if __name__ == "__main__": main()
