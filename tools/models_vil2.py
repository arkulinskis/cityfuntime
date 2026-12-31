"""Buzz's things and the Odd Machine (2026-12-31, docs/dev/villain-models.md, row v2).

    python -I tools/slots.py blender tools/models_vil2.py -- [mast mach pole small] [--shots DIR]
        no names = all of them, writes theme/assets/mod-vil2.glb; names = only those, nothing written; --shots = a sheet per set, quickly

A piece s_<n> takes the place of shape('<n>') in theme/assets/cft-rogues.js: same origin, size and front (+y here = the game's -z).
What moves is a piece of its own and is hung up by the code there: the mast's ears, antennas, lids, brows, arms, thighs and shins; the
machine's lids, feet and pane. Class PAINT of s_oddmachine / s_oddlid is white here: the code dyes it (W.usePiece with a colour).
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-vil2.glb")
sin, cos = math.sin, math.cos
WHITE, SNOW, INK, STEEL, CHROME, CREAM = 0xc9c4b8, 0xdedad0, 0x1d1a2c, 0x9aa3ad, 0xc6ced6, 0xd8cba8
VIO, VIO2, VIO3, LILAC, PLUM, RED, RED2, YEL, YEL2 = 0x6a48b4, 0x4d3190, 0x8f70d8, 0xc4aef0, 0x32254f, 0xd8301f, 0x96180f, 0xe8a81c, 0xa86c0c
FRONT = rx(-PI / 2)   # takes +z to the front


def mottle(c, amp=.08, s=4, dark=None, z0=0, z1=1):
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .8) if dark is not None else q
    return f


def rrect(w, h, r, n=4, mx=0, mz=0):
    """A rectangle with round corners, counter-clockwise in (x, z); mx, mz = points in between on the straight sides."""
    out = []; cs = ((1, 1), (-1, 1), (-1, -1), (1, -1))
    for q, (sx, sz) in enumerate(cs):
        a = [(sx * (w / 2 - r) + cos(t) * r, sz * (h / 2 - r) + sin(t) * r) for t in [(q + i / n) * PI / 2 for i in range(n + 1)]]; out += a
        nx = cs[(q + 1) % 4]; b = (nx[0] * (w / 2 - r) + cos((q + 1) * PI / 2) * r, nx[1] * (h / 2 - r) + sin((q + 1) * PI / 2) * r); m = mx if q % 2 == 0 else mz
        out += [(a[-1][0] + (b[0] - a[-1][0]) * i / (m + 1), a[-1][1] + (b[1] - a[-1][1]) * i / (m + 1)) for i in range(1, m + 1)]
    return out


def slab(p, w, h, d, r, col, k, m=I4, e=.012, n=4, puff=0, back=True, sharp=.9):
    """A rounded plate facing +y, its front edge rolled over; from y = 0 to d; puff = the front swells."""
    rings = [(0, 0), (d - e, 0), (d - e * .3, e * .3), (d, e)]; vs = []; o = rrect(w, h, r, n); N = len(o)
    for y, i in rings:
        fx, fz = (w - 2 * i) / w, (h - 2 * i) / h; vs += [(x * fx, y, z * fz) for x, z in o]
    fs = [(j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N) for j in range(3) for i in range(N)]
    if puff:
        for t in (.72, .38): vs += [(x * (w - 2 * e) / w * t, d + puff * (1 - t * t), z * (h - 2 * e) / h * t) for x, z in o]
        fs += [(j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N) for j in (3, 4) for i in range(N)]; vs.append((0, d + puff, 0)); fs += [(5 * N + i, len(vs) - 1, 5 * N + (i + 1) % N) for i in range(N)]
    else: fs.append(tuple(3 * N + i for i in range(N)))
    if back: fs.append(tuple(range(N)))
    return p.mesh(vs, fs, col, k, m, True, sharp, True)


def frame(p, w, h, r, t, col, k, m=I4, n=4, ts=6, ty=None):
    """A round bar bent into a frame, facing +y."""
    o = rrect(w, h, r, n); N = len(o); vs = []
    for i, (x, z) in enumerate(o):
        a, b = o[i - 1], o[(i + 1) % N]; tx, tz = b[0] - a[0], b[1] - a[1]; l = math.hypot(tx, tz); nx, nz = tz / l, -tx / l
        vs += [(x + nx * cos(q) * t, sin(q) * (ty or t), z + nz * cos(q) * t) for q in [j / ts * TAU for j in range(ts)]]
    return p.mesh(vs, [(i * ts + j, (i + 1) % N * ts + j, (i + 1) % N * ts + (j + 1) % ts, i * ts + (j + 1) % ts) for i in range(N) for j in range(ts)], col, k, m, True, None, True)


def cut(o, *boxes):
    """Openings: every box = the points of a rounded rectangle, from y0 to y1."""
    for pts, y0, y1, m in boxes:
        n = len(pts); me = bpy.data.meshes.new("k"); me.from_pydata([(x, y, z) for y in (y0, y1) for x, z in pts], [], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); me.update(); me.transform(m)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        c = bpy.data.objects.new("k", me); bpy.context.scene.collection.objects.link(c); q = o.modifiers.new("b", "BOOLEAN"); q.operation = "DIFFERENCE"; q.solver = "EXACT"; q.object = c
        r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = r; bpy.data.objects.remove(c)
    for f in o.data.polygons: f.use_smooth = True
    o.data.set_sharp_from_angle(angle=.6); return o


def helix(p, r, L, turns, t, col, m, seg=9):
    n = int(turns * seg); p.tube([m @ Vector((cos(i / seg * TAU) * r, i / n * L, sin(i / seg * TAU) * r)) for i in range(n + 1)], t, col, METAL, 3)


def heart(s, n=7):
    return [(16 * sin(t) ** 3 / 16 * s, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16 * s) for t in [i / (2 * n) * TAU for i in range(2 * n)]]


def one(p, h, m, col, k):   # the font's own 1 is a bare stroke
    p.poly([(-x * h, z * h) for x, z in ((.11, .5), (-.02, .5), (-.24, .30), (-.24, .13), (-.07, .24), (-.07, -.34), (-.22, -.34), (-.22, -.5), (.26, -.5), (.26, -.34), (.11, -.34))], .004, m, col, k, False)


# ================================================================== the Odd Machine
CAB = [(.19, .475, .315), (.205, .52, .355), (.24, .545, .378), (.32, .556, .388), (.45, .560, .391), (.62, .562, .392), (.82, .563, .393), (1.05, .563, .393), (1.28, .563, .393), (1.5, .562, .392), (1.7, .560, .391), (1.85, .556, .388), (1.95, .545, .380), (2.04, .522, .362), (2.11, .485, .332), (2.17, .425, .288), (2.215, .345, .230), (2.245, .24, .155), (2.262, .12, .075)]
DENTS = [((.56, .05, .98), .17, .055), ((-.56, -.12, 1.52), .15, .045), ((-.50, .30, .52), .10, .030), ((.30, -.02, 2.24), .15, .050), ((.1, -.39, 1.3), .2, .035), ((.52, .33, 1.76), .09, .026)]


def cab(p, z0, z1, col, k, off=0, cap=True):
    """The cabinet's skin between two heights, with the dents of sixty years."""
    zs = [q for q in CAB if z0 < q[0] < z1]
    def at(z):
        for a, b in zip(CAB, CAB[1:]):
            if a[0] <= z <= b[0]: t = (z - a[0]) / (b[0] - a[0]); return (z, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)
    zs = ([at(z0)] if z0 > CAB[0][0] else [CAB[0]]) + zs + ([at(z1)] if z1 < CAB[-1][0] else [CAB[-1]]); vs = []
    for z, a, b in zs:
        r = min(.17, b * .8); vs += [(x + off * x / a, y + off * y / b, z) for x, y in rrect(2 * a, 2 * b, r, 4, 4, 2)]
    N = len(vs) // len(zs); fs = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(len(zs) - 1) for i in range(N)]
    if z1 >= CAB[-1][0]: vs.append((0, 0, 2.27)); fs += [((len(zs) - 1) * N + i, (len(zs) - 1) * N + (i + 1) % N, len(vs) - 1) for i in range(N)]
    elif cap: fs.append(tuple((len(zs) - 1) * N + i for i in range(N)))
    if cap: fs.append(tuple(reversed(range(N))))
    out = []
    for v in vs:
        q = Vector(v); c = Vector((0, 0, min(q.z, 1.9)))
        for d, r, h in DENTS: q = q + (c - Vector(v)).normalized() * h * math.exp(-((Vector(v) - Vector(d)).length / r) ** 2 * 1.4)
        out.append(q)
    return p.mesh(out, fs, col, k, None, True, .7, True)


WX, WZ, WW, WH = -.15, 1.29, .66, .78          # the window: middle, size
EYE, ER = (.19, .322, 2.035), .137             # the eyes: x to each side; the lids turn round the line through both
TRAY = (-.13, .585, .50, .20)


def enamel(co, no):   # white: dyed by the code. Darker low down, chalky on top, soot in the folds
    c = np.ones((len(co), 3)) * .93 * (1 + .05 * fbm(co, 2.2))[:, None]; c = mix(c, np.array([[.62, .60, .60]]), ss(.75, .30, co[:, 2]) * .45)
    return np.clip(mix(c, np.array([[1.12, 1.12, 1.10]]), ss(1.9, 2.25, co[:, 2]) * .5), 0, 1)


def skin():
    q = B("tmp"); o = cab(q, .1, 9, 0, 0); s = Skin(o); bpy.data.objects.remove(o); return s


def bottle(p, m, h, col, cap, label):
    p.lathe([(1e-5, 0), (.036, 0), (.040, .012), (.040, h * .48), (.034, h * .60), (.016, h * .76), (.014, h * .92), (.018, h * .93), (.018, h * .95)], col, GLASS, 10, m); p.lathe([(.020, h * .92), (.021, h * .99), (1e-5, h)], cap, METAL, 8, m)
    p.lathe([(.0412, h * .14), (.0416, h * .16), (.0416, h * .40), (.0412, h * .42)], label, CLOTH, 10, m)


def tin(p, m, col, band, face=None):
    p.lathe([(1e-5, .004), (.034, 0), (.042, .012), (.042, .148), (.034, .162), (.031, .157), (1e-5, .157)], col, METAL, 12, m); p.lathe([(.0428, .045), (.0432, .05), (.0432, .115), (.0428, .12)], band, CLOTH, 12, m)
    if face == "eyes":
        for s in (-1, 1): p.ball(s * .015, .042, .088, .012, .006, .014, SNOW, WET, 7, 4, None) if m is None else p.lathe([(.013, 0), (.010, .005), (1e-5, .006)], SNOW, WET, 8, m @ T((s * .015, .040, .088)) @ FRONT); p.lathe([(.006, 0), (1e-5, .003)], INK, WET, 6, m @ T((s * .013, .046, .086)) @ FRONT)
    if face == "moon": p.poly([(cos(a) * .026, sin(a) * .026) for a in [math.radians(60 + i * 30) for i in range(9)]] + [(cos(a) * .020 + .009, sin(a) * .021) for a in [math.radians(285 - i * 35) for i in range(6)]], .008, m @ T((0, .043, .083)), YEL, CLOTH, False)
    if face == "heart": p.poly(heart(.024), .008, m @ T((0, .043, .083)), SNOW, CLOTH, False)


def chips(p, on, q, r, i, drip):   # flat, so that nothing sticks out of the outline
    c, _ = on.near(q)
    if drip: p.ribbon(on, [c + Vector((0, 0, -r * .5)), c + Vector((.01, 0, -drip * .5)), c + Vector((0, 0, -drip))], [r * .7, r * .4, .004], 0x8f3d17, MATTE, .003)
    p.blot(on, c, r, 0x7d3a18, MATTE, .0022, 9, i); p.blot(on, c, r * .62, 0x5a4a46, METAL, .0042, 7, i + 3)


def machine():
    p = B("s_oddmachine"); on = skin(); win = rrect(WW, WH, .07, 4); tr = rrect(TRAY[2], TRAY[3], .05, 3)
    # the cabinet: dyed enamel above, a cream skirt below, a chrome belt between them
    o = cab(p, .415, 9, enamel, PAINT); cut(o, (win, .09, .8, T((WX, 0, WZ))), (tr, .13, .8, T((TRAY[0], 0, TRAY[1]))))
    cab(p, .1, .415, mottle(CREAM, .08, 5, 0x8d7a58, .2, .36), PLASTIC, .004)
    def belt(z, r, col=CHROME, h=1.6, off=0, n=44):
        q = [on.round(i / n * TAU, z) for i in range(n)]; q = [c + no * off for c, no in q]; vs = []
        for c in q: d = Vector((c.x, c.y, 0)).normalized(); vs += [c + d * cos(b) * r + Vector((0, 0, sin(b) * r * h)) for b in [j / 5 * TAU for j in range(5)]]
        p.mesh(vs, [(i * 5 + j, (i + 1) % n * 5 + j, (i + 1) % n * 5 + (j + 1) % 5, i * 5 + (j + 1) % 5) for i in range(n) for j in range(5)], col, METAL, None, True, None, True)
    belt(.415, .013); belt(.222, .012, STEEL, 1.2)
    for i in range(18):   # rivets above the belt, not behind the scratch
        a = (i + .5) / 18 * TAU; c, no = on.round(a, .455)
        if not (c.y > .2 and c.x > .2): p.lathe([(.013, -.004), (.012, .005), (1e-5, .009)], CHROME, METAL, 6, T(c) @ aim(no))
    # speed lines round the sides, as they were fashionable then
    for s in (-1, 1):
        for z, a0, a1 in ((1.62, .95, 2.35), (1.56, 1.02, 2.2), (1.50, 1.09, 2.05)): p.ribbon(on, [on.round(s * (a0 + (a1 - a0) * i / 7), z)[0] for i in range(8)], [.004, .022, .022, .004], CHROME, METAL, .011, 1)
        for z in (.72, .80, .88, .96): p.ribbon(on, [on.round(s * (1.35 + .5 * i / 3), z)[0] for i in range(4)], [.010, .024, .024, .010], 0x2a2a34, PLASTIC, .005, 1)   # it breathes through these
    # ---- the window
    p.at(T((WX, 0, WZ))); yf = .394
    p.mesh([(x, y, z) for y in (yf, .105) for x, z in rrect(WW - .008, WH - .008, .066, 3)], [tuple(range(16, 32))] + [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)], lambda co, no: mix(rgb(0xf2e6c0)[None], rgb(0xf8f4e6)[None], ss(.15, .35, co[:, 1])), WET, None, True, .5)
    inner = p.parts[-1][0]
    if sum((f.normal.dot(Vector((WX, .30, WZ)) - f.center)) * f.area for f in inner.data.polygons) < 0: inner.data.flip_normals()
    frame(p, WW + .012, WH + .012, .075, .026, CHROME, METAL, T((0, yf, 0)), 4, 7, .022); frame(p, WW - .035, WH - .035, .055, .011, 0x25252e, PLASTIC, T((0, yf - .008, 0)), 3, 4)
    rows = [-.365, -.105, .150]
    for j, z in enumerate(rows):
        p.box(WW - .03, .20, .014, 0, .235, z - .012, STEEL, METAL, .003); slab(p, WW - .05, .034, .012, .008, CREAM, PLASTIC, T((0, .335, z - .014)), .004, 2)
        for i, x in enumerate((-.205, 0, .205)): slab(p, .052, .022, .004, .004, (RED, YEL, 0x3f9a78)[(i + j) % 3], PLASTIC, T((x, .347, z - .014)), .002, 1)
    F = lambda i, j, y=.275: T(((-.205, 0, .205)[i], y, rows[j]))
    for j, i, L in ((2, 0, 2), (2, 1, 2), (2, 2, 2), (1, 0, 2), (1, 2, 2), (0, 1, 2)): helix(p, .064, .14, 2.3, .0045, 0xd4dbe2, F(i, j, .17) @ T((0, 0, .064)))
    keep = p.M
    p.M = keep @ F(0, 2); bottle(p, I4, .20, 0x4fae54, YEL, SNOW); p.M = keep @ F(1, 2) @ ry(.08); bottle(p, I4, .195, 0xe0589a, SNOW, YEL); p.M = keep @ F(2, 2); bottle(p, I4, .20, 0x3a8ad0, RED, 0xf0b0d0)
    p.M = keep @ F(0, 1); tin(p, I4, 0xe8a81c, 0x7a3fb0, "moon"); p.M = keep @ F(1, 1) @ rz(.1); tin(p, I4, 0x35a892, SNOW, "eyes"); p.M = keep @ F(2, 1) @ ry(-.07); tin(p, I4, 0xd8301f, 0x96180f, "heart")
    # the odd shelf: a rubber duck, one sock (left), a boiled egg with a spoon
    p.M = keep @ F(0, 0, .28)
    p.clay(lambda q: (q.ball(0, -.01, .045, .052, .062, .042, YEL), q.tube([(0, -.05, .05), (0, -.088, .085)], [.035, .006], YEL, 0, 8), q.ball(0, .022, .108, .038, .038, .036, YEL)), mottle(0xf0b41c, .05, 9), PLASTIC, 300, .011, 1); p.ball(0, .064, .100, .021, .020, .009, 0xe8641a, PLASTIC, 8, 4)
    for s in (-1, 1): p.ball(s * .016, .050, .120, .010, .007, .012, SNOW, WET, 7, 4); p.ball(s * .015, .056, .119, .005, .004, .007, INK, WET, 5, 3)
    p.M = keep @ F(1, 0, .28) @ rz(-.35)
    p.clay(lambda q: (q.tube([(-.01, 0, .165), (-.01, 0, .10), (-.005, 0, .05)], [.032, .031, .033], 0, 0, 10), q.tube([(-.005, 0, .045), (.035, 0, .034), (.066, 0, .032)], [.036, .034, .026], 0, 0, 10)), lambda co, no: np.where((np.sin(co[:, 2] * 210) > 0)[:, None], rgb(0xd84a78)[None], rgb(0xe8dcc8)[None]), CLOTH, 320, .009, 1); p.ring(.031, .008, 0x5a3fb0, CLOTH, 12, 4, T((-.01, 0, .165)))
    p.M = keep @ F(2, 0, .28)
    p.lathe([(1e-5, 0), (.034, 0), (.030, .010), (.014, .022), (.014, .036), (.034, .052), (.041, .075), (.036, .075), (1e-5, .055)], 0x3a8ad0, WET, 12); p.ball(0, 0, .095, .033, .033, .044, 0xe2c8a6, WET, 12, 7); p.lathe([(.0335, .098), (.036, .105), (.030, .125), (.016, .137), (1e-5, .140)], SNOW, WET, 9); p.ball(0, 0, .139, .015, .015, .007, YEL, WET, 7, 4)
    p.at()
    # ---- the right-hand column: THE button, the coin slot, the way your coin comes back
    B0 = T((.37, .386, 1.45)) @ FRONT
    slab(p, .30, .72, .010, .06, mottle(CREAM, .05, 8), PLASTIC, T((.372, .384, 1.36)), .005, 4); frame(p, .30, .72, .06, .007, CHROME, METAL, T((.372, .390, 1.36)), 4, 4)
    p.lathe([(.150, .0), (.152, .022), (.140, .034), (.122, .030), (.118, .012)], CHROME, METAL, 24, B0); p.lathe([(.114, .010), (.114, .062), (.108, .074), (.096, .080), (1e-5, .080)], lambda co, no: mix(rgb(0xe03222)[None], rgb(0x8a150c)[None], ss(.45, .40, co[:, 1]) * .8), PLASTIC, 24, B0)
    p.text("YES", .092, T((.37, .4675, 1.45)), SNOW, PLASTIC, .001, 2)
    p.text("ONE BUTTON", .036, T((.372, .3965, 1.665)), 0x9a2018, PLASTIC); [p.poly([(x + .012 * cos(a), .012 * sin(a)) for a in [i / 5 * TAU * 2 + PI / 2 for i in range(5)]][::1], .004, T((.372, .396, 1.255)), 0x9a2018, PLASTIC, False) for x in ()]
    slab(p, .125, .150, .022, .024, STEEL, METAL, T((.372, .390, 1.125)), .006, 3); slab(p, .020, .092, .005, .009, 0x14121c, PLASTIC, T((.372, .4105, 1.135)), .002, 3); frame(p, .036, .108, .017, .006, CHROME, METAL, T((.372, .413, 1.135)), 3, 4)
    p.lathe([(.034, 0), (.035, .007), (1e-5, .008)], YEL, METAL, 14, T((.372, .410, 1.215)) @ ry(PI / 2) @ rx(-PI / 2) @ T((0, 0, -.004)))   # a coin somebody was too shy to push in
    p.text("COIN PLEASE", .021, T((.372, .3965, 1.032)), 0x3a3444, PLASTIC)
    # ---- the flap, chewed at one corner, and a can that did not quite make it
    p.at(T((TRAY[0], 0, TRAY[1])))
    q = rrect(TRAY[2] - .006, TRAY[3] - .006, .047, 3); n = len(q); p.mesh([(x, y, z) for y in (.392, .14) for x, z in q], [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0x2c2a38, PLASTIC, None, True, .5)
    if sum(f.normal.dot(Vector((TRAY[0], .3, TRAY[1])) - f.center) * f.area for f in p.parts[-1][0].data.polygons) < 0: p.parts[-1][0].data.flip_normals()
    frame(p, TRAY[2] + .012, TRAY[3] + .012, .056, .020, CHROME, METAL, T((0, .392, 0)), 3, 7, .020)
    p.at(T((TRAY[0], .388, TRAY[1] + .088)) @ rx(.62)); slab(p, TRAY[2] - .04, .15, .014, .03, mottle(STEEL, .1, 9), METAL, T((0, -.007, -.075)), .005, 3); p.tube([(-.10, .022, -.118), (-.085, .034, -.118), (.085, .034, -.118), (.10, .022, -.118)], .009, CHROME, METAL, 5); p.at(T((TRAY[0], 0, TRAY[1])))
    p.at(T((TRAY[0] + .10, .335, TRAY[1] - .055)) @ rz(-.5) @ rx(-PI / 2 + .1)); tin(p, T((0, 0, -.05)), 0x7a3fb0, YEL); p.at()
    # ---- the face: headlights for eyes, heavy visors, a pout
    for s in (-1, 1):
        x, y, z = s * EYE[0], EYE[1], EYE[2]; E = T((x, y, z))
        p.lathe([(.150, -.16), (.170, -.12), (.182, .050), (.183, .078), (.174, .088), (.164, .080), (.160, .040), (.158, -.05)], CHROME, METAL, 24, E @ FRONT); p.lathe([(.159, .0), (1e-5, -.01)], 0x2a2433, PLASTIC, 16, E @ FRONT)
        p.eye(E @ D(ER), (-s * .16, -.06), iris=0x9a5a24, lid=None, seg=18, ir=.50, pupil=.30)
        p.lathe([(a * .985 * ER, -b * ER) for a, b in [(1.0, -.03), (1.1, -.05), (1.15, .02), (1.13, .12)] + [(1.13 * cos(a), 1.13 * sin(a)) for a in (.45, .95)] + [(1e-5, 1.13)]][::-1], enamel, PAINT, 18, E @ ry(s * .10) @ rx(-.62))
        # visors: thick at the nose, down over the inner corner; it has decided, and that is that
        f = lambda t: Vector((x + cos(t) * .188, 0, z + sin(t) * .176 + .010 - s * (cos(t)) * -.028))
        ts = [PI * (.06 + .88 * i / 10) for i in range(11)]; vs = []
        for t in ts:
            c = f(t); inn = .5 - .5 * s * cos(t); d = Vector((cos(t), 0, sin(t))); dep = .075 + .035 * inn; th = .014 + .016 * inn
            c = c + Vector((0, 0, -.045 * inn ** 2)); vs += [c + Vector((0, y - .03, 0)), c + d * th + Vector((0, y - .03, 0)), c + d * th + Vector((0, y + dep - .012, 0)), c + d * th * .5 + Vector((0, y + dep, 0)), c + Vector((0, y + dep - .008, 0))]
        p.mesh(vs, [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + (j + 1) % 5, i * 5 + (j + 1) % 5) for i in range(10) for j in range(5)] + [tuple(range(5)), tuple(range(50, 55))], enamel, PAINT, None, True, .9, True)
    def lips(q): q.tube([(-.170, .378, 1.728), (-.10, .394, 1.780), (0, .400, 1.798), (.10, .394, 1.784), (.170, .378, 1.738)], [.008, .019, .021, .019, .008], 0, 0, 8); q.tube([(-.125, .382, 1.742), (-.06, .404, 1.757), (0, .410, 1.760), (.06, .404, 1.758), (.125, .382, 1.747)], [.008, .024, .029, .024, .008], 0, 0, 8)
    p.clay(lips, lambda co, no: mix(np.array([[.50, .47, .50]]), np.array([[1.0, .97, .97]]), ss(-.5, .8, no[:, 2])), PAINT, 420, .0095, 1)
    p.tube([(-.172, .388, 1.728), (-.12, .409, 1.757), (-.05, .424, 1.774), (.05, .424, 1.776), (.12, .409, 1.761), (.172, .388, 1.737)], [.003, .006, .007, .007, .006, .003], 0x3a2430, PLASTIC, 5)
    p.ribbon(on, [(-.07, .4, 1.700), (0, .4, 1.712), (.07, .4, 1.701)], [.003, .012, .003], np.array([.45, .43, .46]), PAINT, .004, 2)
    for s in (-1, 1): p.patch(on, [(s * .335 + .055 * cos(a), .4, 1.800 + .034 * sin(a)) for a in [i / 18 * TAU for i in range(18)]], 0xe8908a, PLASTIC, .003, (0, -1, 0), (1, .5), -.002)   # it blushes easily
    # ---- sixty years: plaster, chips, stickers
    for i, (q, r) in enumerate((((.56, .12, .80), .028), ((-.56, .10, 1.30), .024), ((-.53, .32, .75), .02), ((.50, -.30, 1.95), .03), ((-.40, .39, .47), .018), ((.1, -.39, .62), .03), ((-.47, .33, 1.86), .017), ((.18, .2, 2.24), .022))): chips(p, on, q, r, i, (.10, .07, 0, .12, 0, .11, 0, 0)[i])
    p.at(); w = [on.round(1.25 + .62 * i / 5, 1.20 + .11 * i / 5)[0] for i in range(6)]; p.ribbon(on, w, .075, 0xdcae88, CLOTH, .008, 1, True); p.ribbon(on, w[2:4], .05, 0xe8ccb0, CLOTH, .012, 2, True)   # a plaster on the big dent
    c, no = on.near((-.57, -.05, 1.12)); p.patch(on, [c + Vector((0, a * 1.0, b)) for a, b in heart(.085, 8)], 0xd83a5a, PLASTIC, .006, None, (1, .5)); c, no = on.near((-.57, .13, .62)); p.patch(on, [c + Vector((0, cos(i / 14 * TAU) * .065, sin(i / 14 * TAU) * .065)) for i in range(14)], YEL, PLASTIC, .006, None, (1, .5))
    for s in (-1, 1): p.blot(on, c + Vector((0, s * .022, .016)), .009, INK, PLASTIC, .009, 7)
    p.ribbon(on, [c + Vector((0, .035 * t, -.012 - .020 * (1 - t * t))) for t in (-1, -.5, 0, .5, 1)], .010, INK, PLASTIC, .010, 1)
    # ---- behind: a hatch, a grille, the lead it carries like a tail
    slab(p, .62, .62, .014, .05, enamel, PAINT, T((0, -.382, .93)) @ rz(PI), .006, 3)
    for sx in (-1, 1): [p.hexbolt(T((sx * .27, -.394, .93 + sz * .27)) @ rx(PI / 2), .014, STEEL) for sz in (-1, 1)]
    for i in range(7): p.box(.40, .018, .022, 0, -.398, .80 + i * .045, 0x3a3a46, PLASTIC, .006, rx(-.5))
    p.text("THIS WAY ROUND PLEASE", .036, T((0, -.399, 1.17)) @ rz(PI), 0x3a3444, PLASTIC)
    p.rope([(.20, -.37, .52), (.21, -.43, .50), (.16, -.455, .40), (.02, -.450, .34), (-.12, -.450, .40), (-.13, -.455, .52), (-.02, -.460, .56), (.05, -.470, .48), (.0, -.485, .38)], .014, 0x2a2834, PLASTIC, 6, 3); p.lathe([(.022, 0), (.030, .03), (.032, .06), (1e-5, .062)], RED, PLASTIC, 10, T((0, -.486, .385)) @ rx(PI - .1)); [p.cyl(s * .013, -.482, .30, .005, .03, CHROME, METAL, 6) for s in (-1, 1)]
    slab(p, .10, .08, .02, .02, STEEL, METAL, T((.20, -.383, .52)) @ rz(PI), .005, 3)
    return p


def oddlid():   # the upper lids: turned round x by the code (0 = open, -.3 = half shut, -.92 = shut)
    p = B("s_oddlid")
    for s in (-1, 1): p.lathe([(a * ER, b * ER) for a, b in [(1.0, -.03), (1.1, -.05), (1.15, .02), (1.13, .12)] + [(1.13 * cos(a), 1.13 * sin(a)) for a in (.4, .8, 1.2)] + [(1e-5, 1.13)]], enamel, PAINT, 20, T((s * EYE[0], 0, 0)) @ ry(-s * .14) @ rx(.30))
    return p


def oddfoot():   # from the joint under the cabinet (z = 0 there is .24 above the ground): a short iron leg in a boot that has been resoled twice
    p = B("s_oddfoot"); p.lathe([(.058, .03), (.060, -.02), (.044, -.05), (.040, -.10)], STEEL, METAL, 12); H = -.24
    c = p.clay(lambda q: (q.tube([(0, -.01, -.075), (0, -.01, -.13), (0, 0, -.17)], [.066, .064, .070], 0, 0, 12), q.tube([(0, 0, -.175), (0, .07, -.185), (0, .105, -.188)], [.070, .070, .058], 0, 0, 12), q.ball(0, .10, -.186, .076, .072, .050)), mottle(0x8a4f28, .16, 14, 0x4a2814, -.235, -.12), PLASTIC, 420, .0135, 1); on = Skin(c)
    n = 14; pts = [(cos(i / n * TAU) * (.080 - .012 * (sin(i / n * TAU) < -.3)), .055 + sin(i / n * TAU) * .130) for i in range(n)]; p.mesh([(x * k, .055 + (y - .055) * k, z) for z, k in ((H, .96), (H + .008, 1), (H + .030, 1), (H + .034, .94)) for x, y in pts], [tuple(reversed(range(n))), tuple(range(3 * n, 4 * n))] + [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(3) for i in range(n)], 0x2c2220, PLASTIC, None, True, .9)
    p.ring(.066, .013, 0xb0713c, CLOTH, 14, 5, T((0, -.01, -.075)))
    for z, y in ((-.105, .0), (-.128, .01), (-.150, .03)): c, _ = on.front(0, z); p.tube([(-.030, c.y - .008, z + .010), (0, c.y + .004, z), (.030, c.y - .008, z - .010)], .0055, CREAM, CLOTH, 4)
    c, _ = on.front(0, -.095)
    for s in (-1, 1): p.ring(.017, .0045, CREAM, CLOTH, 8, 4, T((s * .020, c.y + .004, -.098)) @ ry(s * .5) @ rx(PI / 2 - .2) @ D(1.2, .8, 1))
    return p


def oddglass():   # the pane, a little cushioned, and the light on it (a second layer of the same see-through stuff)
    p = B("s_oddglass"); N, M = 6, 6; w, h = WW - .05, WH - .05; y = .384; f = lambda u, v, o=0: (WX + u * w / 2, y + .012 * (1 - u * u) * (1 - v * v) + o, WZ + v * h / 2)
    p.mesh([f(i / N * 2 - 1, j / M * 2 - 1) for j in range(M + 1) for i in range(N + 1)], [(j * 7 + i + 1, j * 7 + i, (j + 1) * 7 + i, (j + 1) * 7 + i + 1) for j in range(M) for i in range(N)], 0xffffff, GLASS)
    for a, b in ((.10, .30), (.40, .47)):   # leaning streaks
        q = [(a + (.0 if t < 0 else .62) - 1 + (.0), t) for t in (-.93, .93)]; g = lambda u, v: f(max(-.95, min(.95, u)), v, .003)
        k = 6; vs = [g(e - .75 + (j / k) * .75, -.9 + 1.8 * j / k) for j in range(k + 1) for e in (a, b + .08)]; p.mesh(vs, [(j * 2 + 1, j * 2, j * 2 + 2, j * 2 + 3) for j in range(k)], 0xffffff, GLASS)
    return p


def scratch():   # four gouges under the button, bare metal in them and the paint curled up at the edges; pressed onto the cabinet
    p = B("s_scratch"); on = skin()
    for i in range(4):
        x, z, L, a = .27 + i * .068, .72 + i * .03, .46 - i * .055, .45 + i * .05; pt = lambda t, d=0: (x - sin(-a) * -t * L + d * cos(a), .5, z + cos(a) * t * L + d * sin(a) * 1)
        q = [on.front(*pt(t + 0, .010 * sin(t * 9 + i))[::2])[0] for t in (-.5, -.3, -.1, .1, .3, .5)]
        p.ribbon(on, q, [.006, .030, .036, .030, .022, .003], 0x4a3f3c, MATTE, .003, 2); p.ribbon(on, q, [.003, .017, .021, .018, .012, .002], 0xe8e6e0, METAL, .007, 2)
        for d in (-1, 1): e = [on.front(*pt(t, d * .017 + .010 * sin(t * 9 + i))[::2])[0] for t in (-.34, -.1, .1, .3)]; p.ribbon(on, e, [.002, .009, .007, .002], 0xd6d2c6, PLASTIC, .009, 1)
    return p


# ================================================================== the Big One: a phone mast that would like a word
def mast():
    p = B("s_megamast"); rd = random.Random(5)
    # ---- the deck on the hips
    p.lathe([(1e-5, .490), (.10, .490), (.20, .505), (.285, .520), (.312, .535), (.318, .560), (.312, .588), (.295, .598), (.262, .598), (.255, .590), (1e-5, .590)], mottle(PLUM, .1, 8), METAL, 32)
    for i in range(16): a = i / 16 * TAU; p.ring(.316, .010, YEL if i % 2 else INK, PAINT, 2, 5, T((0, 0, .560)), a, a + TAU / 16, .022)
    p.ring(.10, .012, STEEL, METAL, 20, 5, T((0, 0, .592))); [p.hexbolt(T((cos(a) * .225, sin(a) * .225, .588)), .013, STEEL) for a in [(i + .5) / 9 * TAU for i in range(9)]]
    for i in range(3): a = -(i / 3 * TAU + .5); p.ball(cos(a) * .235, sin(a) * .235, .515, .068, .068, .055, VIO2, PAINT, 12, 7); p.ring(.060, .010, STEEL, METAL, 14, 4, T((cos(a) * .245, sin(a) * .245, .487)))
    # ---- the lattice: round tubes with sleeves, braces, gussets
    P0 = lambda i, z: Vector((cos(i * PI / 2 + PI / 4), sin(i * PI / 2 + PI / 4), 0)) * (.205 - .085 * (z - .58) / .64) + Vector((0, 0, z))
    lv = [.59, .75, .91, 1.07, 1.215]
    for i in range(4):
        p.tube([P0(i, z) for z in (.585, .9, 1.225)], [.021, .019, .017], VIO3, PAINT, 8)
        for z in lv: p.lathe([(.026, -.018), (.029, -.010), (.029, .010), (.026, .018)], VIO2, PAINT, 8, T(P0(i, z)))
        j = (i + 1) % 4
        for a, b in zip(lv, lv[1:]): p.tube([P0(i, a), P0(j, b)], .0095, LILAC, PAINT, 5); p.tube([P0(j, a), P0(i, b)], .0095, LILAC, PAINT, 5); c = (P0(i, a) + P0(j, b)) / 2; d = Vector((c.x, c.y, 0)).normalized(); p.lathe([(.019, -.006), (.019, .012), (.012, .018), (1e-5, .018)], STEEL, METAL, 6, T((P0(i, (a + b) / 2) + P0(j, (a + b) / 2)) / 2) @ aim(d))
        for z in lv[1:]: p.tube([P0(i, z), P0(j, z)], .012, VIO3, PAINT, 6)
    # its battery, in the middle of its chest, nearly flat
    p.lathe([(1e-5, .62), (.066, .62), (.074, .632), (.074, .70)], RED, WET, 16); p.lathe([(.0745, .70), (.074, 1.0), (.066, 1.012), (.030, 1.014), (.030, 1.045), (1e-5, 1.047)], mottle(0x4a4460, .08, 9), WET, 16)
    for z in (.70, .775, .85, .925, 1.0): p.ring(.074, .006, CHROME, METAL, 16, 4, T((0, 0, z)))
    p.poly(heart(.042), .012, T((0, .078, .875)), 0xf04a6a, WET, False)
    # panels and drums on the outside, their leads
    for a, z, h in ((2.35, .86, .25), (-2.2, .90, .27), (-.75, .80, .23)):   # angle from the front, clockwise from above
        m = T((sin(a) * .185, cos(a) * .185, z)) @ rz(-a); slab(p, .085, h, .046, .020, mottle(SNOW, .04, 9, 0x9a94a8, z - h * .5, z - h * .2), PLASTIC, m, .010, 3); [p.box(.03, .05, .018, 0, -.015, q * h, STEEL, METAL, .004) if False else p.obj(_cube(.03, .05, .018), STEEL, METAL, False, .003, m @ T((0, -.015, q * h))) for q in (-.32, .32)]
        for x in (-.018, .018): p.rope([m @ Vector((x, .02, -h / 2)), m @ Vector((x * 1.5, .01, -h / 2 - .045)), m @ Vector((x, -.06, -h / 2 - .06)), m @ Vector((0, -.10, -h / 2 - .02))], .0065, INK, PLASTIC, 5, 3)
    for s in (-1, 1): p.rope([(s * .07, -.10, 1.24), (s * .15, -.14, 1.12), (s * .11, -.13, .98), (s * .16, -.13, .84), (s * .10, -.10, .72), (s * .13, -.14, .60)], .011, (INK, 0x3a7ac0)[s > 0], PLASTIC, 6, 4)
    for i in range(9): p.tube([(-.045, -.135 - .0 + (z := .62 + i * .066) * .0 - .055 * (1.2 - z), z), (.045, -.135 - .055 * (1.2 - z), z)], .0065, YEL, PAINT, 5)   # a ladder up its back
    for s in (-1, 1): p.tube([(s * .048, -.170, .60), (s * .048, -.133, 1.22)], .008, YEL, PAINT, 5)
    # the sign on its chest
    m = T((.0, .185, .690)) @ rx(-.10); tri = [(0, .085), (-.082, -.055), (.082, -.055)]; rt = [Vector(tri[i]).lerp(Vector(tri[(i + d) % 3]), t)[:] for i in range(3) for d, t in ((2, .2), (2, .08), (1, .08), (1, .2))]
    p.poly(rt, .014, m, YEL, PAINT); p.poly([(x * .8, z * .8) for x, z in rt], .004, m @ T((0, .0085, 0)), INK, PAINT, False); p.poly([(x * .70, z * .70) for x, z in rt], .004, m @ T((0, .010, 0)), YEL, PAINT, False); p.poly([(x, z - .010) for x, z in heart(.026)], .006, m @ T((0, .012, 0)), RED, PAINT, False)
    # a nest somebody has built on the deck, and nobody has the heart to move it
    p.at(T((-.215, .115, .605))); [p.ring(.050 - .004 * i, .011, (0x8a6236, 0x6d4a26, 0xa67c48)[i % 3], WOOD, 12, 4, T((rd.uniform(-.004, .004), rd.uniform(-.004, .004), .004 + .010 * i)) @ rx(rd.uniform(-.1, .1))) for i in range(4)]; p.lathe([(1e-5, .005), (.045, .010)], 0x5a3d20, WOOD, 10)
    for x, y in ((-.016, -.008), (.018, -.004), (.0, .020)): p.ball(x, y, .030, .015, .015, .021, 0x9cc8d0, WET, 8, 6)
    for i in range(7): a = rd.uniform(0, TAU); p.tube([(cos(a) * .045, sin(a) * .045, .02), (cos(a + .4) * .080, sin(a + .4) * .080, .035 + rd.uniform(0, .02))], .0035, 0xa67c48, WOOD, 3)
    p.at()
    # ---- shoulders for the arms, a bellows for the neck
    p.tube([(-.150, .0, 1.09), (.150, .0, 1.09)], .026, VIO2, PAINT, 10)
    for s in (-1, 1): p.ball(s * .160, 0, 1.09, .044, .044, .044, VIO, PAINT, 12, 7); p.ring(.036, .009, STEEL, METAL, 12, 4, T((s * .128, 0, 1.09)) @ ry(PI / 2))
    p.lathe([(.125, 1.200), (.128, 1.218), (.095, 1.226), (.070, 1.230), (.085, 1.238), (.070, 1.246), (.085, 1.254), (.070, 1.262), (.085, 1.270)], PLUM, PLASTIC, 18)
    # ---- the head: a soft case with a screen let into it
    HC = T((0, 0, 1.445)); W, H = .60, .44
    vs = []; o = rrect(W, H, .125, 5, 2, 1); N = len(o); prof = [(-.105, .60), (-.095, .78), (-.070, .92), (-.02, .995), (.05, 1.0), (.115, .985), (.150, .955), (.163, .915), (.158, .880), (.140, .868)]
    for y, k in prof: vs += [(x - (1 - k) * .5 * W * math.copysign(1, x) * min(1, abs(x) / (.3 * W)), y, z - (1 - k) * .5 * W * math.copysign(1, z) * min(1, abs(z) / (.3 * H))) for x, z in o]
    fs = [(j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N) for j in range(len(prof) - 1) for i in range(N)] + [tuple(range(N))]
    head = p.mesh(vs, fs, lambda co, no: mix(mix(rgb(VIO)[None] * (1 + .07 * fbm(co, 5))[:, None], rgb(VIO3)[None], ss(.2, 1, no[:, 2]) * .5), rgb(VIO2)[None], ss(1.33, 1.22, co[:, 2]) * .6), PAINT, HC, True, .9, True); on = Skin(head)
    def scr(u, v): a = abs(u) ** 4 + abs(v) ** 4; return Vector((u * W * .425 * (1 - .10 * v * v * u * u), .142 + .034 * (1 - u * u) * (1 - v * v), v * (H * .5 - .045) * (1 - .14 * u * u * v * v)))
    n, mm = 18, 14; g = lambda i: math.copysign(abs(i) ** .9, i)
    sc = p.mesh([scr(g(i / n * 2 - 1), g(j / mm * 2 - 1)) for j in range(mm + 1) for i in range(n + 1)], [(j * (n + 1) + i + 1, j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1) for j in range(mm) for i in range(n)],
                lambda co, no: mix(mix(rgb(0xe4d8ff)[None], rgb(0xb49cf0)[None], ss(1.56, 1.28, co[:, 2]) * .9), rgb(0xf48ab8)[None], .75 * ss(.060, .015, np.hypot(np.abs(co[:, 0]) - .195, (co[:, 2] - 1.372) * 1.3))), WET, HC, True, None, False); face = Skin(sc)
    # eyes that have been waiting for you all day (the lids are a piece of their own)
    for s in (-1, 1):
        E = T((s * .105, .128, 1.495)); p.eye(E @ D(.088), (-s * .06, .14), iris=0x7a3fd0, lid=None, seg=20, ir=.60, pupil=.38)
        p.ribbon(face, [E @ Vector((cos(a) * .080, .05, sin(a) * .085)) for a in [i / 14 * TAU for i in range(15)]], .012, 0x8a70c8, WET, .004, 1)
        p.ribbon(face, [(s * (.105 + t * .045), .2, 1.394 - .007 * (1 - t * t)) for t in (-1, -.4, .4, 1)], [.002, .009, .009, .002], 0x8a70c8, WET, .004, 1)   # the bags under them
    # a smile that is a little too hopeful
    up, lo = lambda t: 1.358 + .022 * t * t, lambda t: 1.358 + .022 * t * t - .085 * (1 - abs(t) ** 2.4); X = .108
    ring_ = [(X * t, .2, up(t)) for t in [i / 8 * 2 - 1 for i in range(9)]] + [(X * t, .2, lo(t)) for t in [1 - i / 8 * 2 for i in range(1, 8)]]
    p.patch(face, ring_, 0x4a1030, WET, .003, (0, -1, 0), (1, .55), -.004); p.patch(face, [(X * .90 * t, .2, up(t) - .003) for t in [i / 6 * 2 - 1 for i in range(7)]] + [(X * .84 * t, .2, max(lo(t) + .006, up(t) - .024)) for t in [1 - i / 6 * 2 for i in range(7)]], SNOW, WET, .009, (0, -1, 0), (1, .6), -.002)
    p.patch(face, [(.05 * cos(a), .2, 1.296 + .017 * sin(a)) for a in [i / 12 * TAU for i in range(12)]], 0xe8587a, WET, .008, (0, -1, 0), (1, .5), -.002, .004)
    q = ring_ + [ring_[0]]; p.ribbon(face, q, .013, 0x6a3f9a, WET, .010, 1, soft=False)
    # signal, clock and battery along the top of the screen
    for i in range(4): x = .205 - i * .015; p.patch(face, [(x - .005, .2, 1.598), (x + .005, .2, 1.598), (x + .005, .2, 1.607 + i * .007), (x - .005, .2, 1.607 + i * .007)], PLUM, WET, .003, (0, -1, 0), (1,), -.001)
    frame(p, .045, .020, .005, .0025, PLUM, WET, T((-.185, .158, 1.610)) @ rx(-.12), 1, 3); p.patch(face, [(-.169, .2, 1.603), (-.177, .2, 1.603), (-.177, .2, 1.617), (-.169, .2, 1.617)], RED, WET, .003, (0, -1, 0), (1,), -.001)
    # round the case: seams, screws, ear mounts, a grille for its voice, the badge
    frame(p, W + .004, H + .004, .127, .007, VIO2, PAINT, HC @ T((0, .02, 0)), 5, 4)
    for sx in (-1, 1): [p.hexbolt(T((sx * .238, .150, 1.445 + sz * .176)) @ FRONT, .010, STEEL) for sz in (-1, 1)]; p.lathe([(.056, 0), (.056, .016), (.040, .028), (.034, .050), (1e-5, .052)], VIO2, PAINT, 14, T((sx * .285, .035, 1.455)) @ ry(sx * PI / 2)); p.ring(.045, .007, STEEL, METAL, 14, 4, T((sx * .312, .035, 1.455)) @ ry(PI / 2))
    for i in range(6): p.obj(_cube(.26 - abs(i - 2.5) * .02, .014, .014), INK, PLASTIC, False, .004, T((0, -.108, 1.36 + i * .034)))
    p.lathe([(.042, 0), (.042, .010), (.030, .016), (.028, .022)], VIO2, PAINT, 14, T((.14, 0, 1.655))); p.lathe([(.042, 0), (.042, .010), (.030, .016), (.028, .022)], VIO2, PAINT, 14, T((-.14, 0, 1.655)))
    p.lathe([(.046, 0), (.046, .014), (.036, .020)], STEEL, METAL, 14, T((0, 0, 1.658))); p.lathe([(.034, .018), (.034, .040), (.026, .058), (.012, .066), (1e-5, .067)], 0xf04030, GLASS, 14, T((0, 0, 1.658)))
    for a in (0, PI / 2): p.ring(.041, .0045, STEEL, METAL, 10, 4, T((0, 0, 1.685)) @ rz(a) @ rx(PI / 2), 0, PI, None)
    B1 = T((-.262, .130, 1.625)) @ rz(.12) @ FRONT; p.lathe([(.066, -.01), (.072, .012), (.066, .028), (.050, .036), (1e-5, .038)], 0xf03a2a, PAINT, 20, B1); one(p, .070, T((-.267, .1705, 1.625)) @ rz(.12), SNOW, PAINT)
    # love, in sticker form, on the back
    c, _ = on.near((.16, -.11, 1.55)); p.poly(heart(.045), .008, T((.17, -.106, 1.52)) @ rz(PI) @ ry(.2), 0xf04a6a, PLASTIC, False); p.text("LOOK AT ME", .042, T((0, -.1075, 1.590)) @ rz(PI), LILAC, PAINT)
    return p


def _cube(x, y, z):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free(); me.transform(Matrix.Diagonal((x, y, z, 1))); return me


def mastear():   # the ear on the +x side, from its ball joint: a dish that turns towards whoever might be talking about it
    p = B("s_mastear"); p.ball(0, 0, 0, .026, .026, .026, STEEL, METAL, 10, 6); p.tube([(0, 0, 0), (.035, .0, .0), (.062, .004, 0)], [.016, .014, .020], STEEL, METAL, 8)
    m = T((.088, .012, 0)) @ rz(-.45) @ FRONT @ D(1); R = .140
    p.lathe([(1e-5, -.026), (.040, -.022), (.085, -.004), (.122, .026), (R, .052), (.146, .058), (.144, .066), (R - .006, .066), (.120, .042), (.084, .014), (.040, -.002), (1e-5, -.006)], lambda co, no: mix(rgb(SNOW)[None], rgb(0xb9a6e0)[None], ss(.13, .02, np.linalg.norm(co - np.array([.10, .03, 0]), axis=1)) * .75), PLASTIC, 28, m)
    p.ring(.145, .008, VIO, PAINT, 28, 5, m @ T((0, 0, .062)))
    for i in range(6): a = i / 6 * TAU; p.tube([m @ Vector((cos(a) * .035, sin(a) * .035, -.022)), m @ Vector((cos(a) * .090, sin(a) * .090, -.004)), m @ Vector((cos(a) * .138, sin(a) * .138, .046))], .007, VIO2, PAINT, 5)   # ribs behind
    p.lathe([(.034, -.040), (.040, -.030), (.040, -.018)], VIO2, PAINT, 12, m)
    for i in range(3): a = i / 3 * TAU + .5; p.tube([m @ Vector((cos(a) * .118, sin(a) * .118, .042)), m @ Vector((0, 0, .135))], .0045, STEEL, METAL, 4)
    p.lathe([(1e-5, .108), (.016, .110), (.020, .128), (.016, .146), (1e-5, .152)], RED, WET, 10, m); return p


def mastant():   # an antenna from its socket: a spring, a rod, a red knob
    p = B("s_mastant"); n = 34; p.tube([(cos(i / 9 * TAU) * .017, sin(i / 9 * TAU) * .017, .004 + .058 * i / n) for i in range(n + 1)], .0055, STEEL, METAL, 4)
    p.tube([(0, 0, .0), (0, 0, .10), (0, 0, .20)], [.010, .0085, .007], RED, PAINT, 8); [p.ring(.0095, .004, SNOW, PAINT, 8, 4, T((0, 0, z))) for z in (.09, .125, .16)]
    p.ball(0, 0, .208, .034, .034, .034, lambda co, no: mix(rgb(0xb81a10)[None], rgb(0xff5038)[None], ss(-.6, .8, no[:, 2])), WET, 14, 9); return p


def mastlid():   # both upper lids; the code turns them round x (0 = open, -1.5 = shut)
    p = B("s_mastlid"); r = .088
    for s in (-1, 1): p.lathe([(a * r, b * r) for a, b in [(1.0, -.02), (1.06, -.03), (1.09, .03), (1.07, .12)] + [(1.07 * cos(a), 1.07 * sin(a)) for a in (.4, .8, 1.2)] + [(1e-5, 1.07)]], lambda co, no: mix(rgb(VIO)[None], rgb(VIO3)[None], ss(.0, .09, co[:, 2]) * .8), PAINT, 20, T((s * .105, 0, 0)) @ ry(s * .16) @ rx(.62))
    return p


def mastbrow():   # up in the middle: please, please, please
    p = B("s_mastbrow")
    for s in (-1, 1): p.clay(lambda q: q.tube([(s * .040, .0, .030), (s * .085, .008, .026), (s * .135, .002, .004), (s * .170, -.012, -.022)], [.012, .018, .015, .006], 0, 0, 9), lambda co, no: mix(rgb(PLUM)[None], rgb(0x5a4390)[None], ss(0, 1, no[:, 2])), HAIR, 170, .0075, 1)
    return p


def mastarm():   # an arm of thick cable, from the shoulder; bent a little, the glove in line with it; the thumb in front
    p = B("s_mastarm"); q = smooth([(0, 0, 0), (.028, -.012, -.09), (.030, -.004, -.18), (.012, .022, -.265)], 7); n = len(q)
    p.tube(q, [.025 + .0055 * (i % 2) for i in range(n)], lambda co, no: mix(rgb(VIO2)[None], rgb(VIO3)[None], ss(.026, .032, np.min(np.linalg.norm(co[:, None] - arr3(q)[None], axis=2), axis=1))), PLASTIC, 10)
    d = q[-1] - q[-2]; m = T(q[-1]) @ (aim(-d)); p.lathe([(.030, .022), (.042, .016), (.046, -.004), (.043, -.022), (.030, -.026)], RED, CLOTH, 14, m); p.hand(m @ T((0, 0, -.012)), 1, mottle(SNOW, .05, 14), CLOTH, .43, "open", 560, 4, None, .017); return p


def arr3(q): return np.array([tuple(a) for a in q])


def mastleg():   # the thigh, from the hip to the knee at (0, 0, -.27)
    p = B("s_mastleg"); p.ball(0, 0, 0, .050, .050, .050, STEEL, METAL, 12, 7)
    p.lathe([(.034, -.03), (.046, -.045), (.050, -.075), (.046, -.15), (.036, -.215), (.040, -.225), (.038, -.24)], lambda co, no: mix(rgb(VIO)[None], rgb(VIO3)[None], ss(-.23, -.05, co[:, 2])), PAINT, 14); p.ring(.049, .008, YEL, PAINT, 14, 5, T((0, 0, -.085)))
    for s in (-1, 1): p.lathe([(.040, 0), (.040, .014), (.030, .020), (1e-5, .021)], VIO2, PAINT, 12, T((s * .022, 0, -.27)) @ ry(s * PI / 2)); p.hexbolt(T((s * .042, 0, -.27)) @ ry(s * PI / 2), .013, STEEL)
    p.rope([(.01, -.040, -.05), (.015, -.056, -.12), (.01, -.036, -.22)], .007, INK, PLASTIC, 5, 3); return p


def mastshin():   # from the knee; the sole is .28 below it: a strut in a big rubber boot
    p = B("s_mastshin"); p.lathe([(1e-5, -.030), (.030, -.026), (.034, 0), (.030, .026), (1e-5, .030)], STEEL, METAL, 14, ry(PI / 2)); p.tube([(0, 0, -.02), (0, 0, -.10), (0, 0, -.18)], [.026, .024, .024], STEEL, METAL, 10); p.lathe([(.032, -.045), (.036, -.055), (.036, -.085), (.032, -.095)], VIO, PAINT, 12); H = -.28
    c = p.clay(lambda q: (q.tube([(0, -.005, -.115), (0, -.005, -.17), (0, .0, -.215)], [.056, .052, .058], 0, 0, 14), q.tube([(0, 0, -.215), (0, .075, -.226), (0, .120, -.230)], [.060, .062, .054], 0, 0, 14), q.ball(0, .115, -.228, .074, .068, .046)), mottle(PLUM, .12, 14, 0x1d1530, -.28, -.16), PLASTIC, 520, .0125, 1)
    n = 18; pts = [(cos(i / n * TAU) * (.082 - .014 * (sin(i / n * TAU) < -.3)), .055 + sin(i / n * TAU) * .135) for i in range(n)]; p.mesh([(x * k, .055 + (y - .055) * k, z) for z, k in ((H, .95), (H + .007, 1), (H + .032, 1), (H + .037, .94)) for x, y in pts], [tuple(reversed(range(n))), tuple(range(3 * n, 4 * n))] + [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(3) for i in range(n)], LILAC, PLASTIC, None, True, .9)
    p.ring(.057, .013, LILAC, PLASTIC, 16, 5, T((0, -.005, -.115))); return p


# ================================================================== the buzzing pole
def buzzpole():
    p = B("s_buzzpole")
    p.lathe([(1e-5, 0), (.345, 0), (.352, .02), (.350, .07), (.325, .10), (.24, .125), (.17, .16), (.12, .23), (.095, .30), (.085, .31)], mottle(PLUM, .12, 6, 0x211838, 0, .16), METAL, 28); p.ring(.347, .013, YEL, PAINT, 28, 5, T((0, 0, .055))); [p.hexbolt(T((cos(a) * .27, sin(a) * .27, .112)) @ rx(-sin(a) * -.0), .024, STEEL) for a in [(i + .5) / 6 * TAU for i in range(6)]]
    pole = p.tube([(0, 0, z) for z in (.28, .9, 1.6, 2.2, 2.80)], [.066, .064, .062, .060, .058], mottle(VIO, .08, 5), PAINT, 16); on = Skin(pole)
    for q in range(2): p.ribbon(on, [(.2 * cos(a + q * PI), .2 * sin(a + q * PI), .40 + a / (1.5 * TAU) * .52) for a in [i / 26 * 1.5 * TAU for i in range(27)]], .075, YEL, PAINT, .005, 1, True, soft=False)
    for z in (.33, 1.52, 2.36, 2.74): p.lathe([(.064, -.022), (.078, -.016), (.080, .016), (.064, .022)], VIO2, PAINT, 18, T((0, 0, z)))
    # the button you came to press
    B0 = T((0, .055, 1.14)); slab(p, .23, .27, .050, .055, YEL, PAINT, B0, .012, 4); p.lathe([(.086, 0), (.088, .016), (.074, .024), (.070, .010)], CHROME, METAL, 20, B0 @ T((0, .048, .018)) @ FRONT); p.lathe([(.066, 0), (.066, .034), (.052, .048), (1e-5, .054)], lambda co, no: mix(rgb(RED)[None], rgb(0xff6a50)[None], ss(.13, .16, co[:, 1]) * .5), WET, 18, B0 @ T((0, .048, .018)) @ FRONT); p.text("PRESS ME", .036, B0 @ T((0, .0515, -.098)), PLUM, PAINT)
    # two telephones that want to show you something
    for s in (-1, 1):
        m = T((s * .30, 0, 1.955)) @ rz(-s * .25); p.tube([(s * .05, 0, 1.95), (s * .12, -.035, 1.95), (s * .22, -.045, 1.955)], .020, STEEL, METAL, 8)
        slab(p, .42, .62, .062, .062, mottle(PLUM, .06, 8), PLASTIC, m @ T((0, -.031, 0)), .014, 5); slab(p, .355, .52, .006, .040, lambda co, no: mix(rgb(0x9a7ae8 if s < 0 else 0xf08ab0)[None], rgb(0xe8dcff if s < 0 else 0xffe2c8)[None], ss(1.75, 2.15, co[:, 2])), WET, m @ T((0, .029, .008)), .003, 4)
        p.tube([m @ Vector((-.03, .033, .288)), m @ Vector((.03, .033, .288))], .005, 0x6a5a90, PLASTIC, 5); p.lathe([(.017, 0), (.015, .004), (1e-5, .004)], 0x6a5a90, PLASTIC, 10, m @ T((0, .030, -.280)) @ FRONT)
        f = m @ T((0, .036, 0))
        for q in (-1, 1):   # both screens have a face: one adores you, one has news
            p.eye(f @ T((q * .072, -.010, .085)) @ D(.056, .034, .064), (-q * .05, .1), iris=0x4a2a90 if s < 0 else 0xb03a60, lid=None, seg=12, ir=.62, pupil=.40); p.tube([f @ Vector((q * .035, .010, .178 if s < 0 else .160)), f @ Vector((q * .075, .014, .176)), f @ Vector((q * .115, .008, .152 if s < 0 else .172))], [.007, .010, .005], INK, HAIR, 6)
        if s < 0: p.poly([(.085 * t, .012 * t * t - .02) for t in (-1, -.6, -.2, .2, .6, 1)] + [(.085 * t, .012 * t * t - .02 - .062 * (1 - t * t)) for t in (.6, .2, -.2, -.6)], .006, f, 0x5a1440, WET, False); p.poly([(.060 * t, .008 * t * t - .022) for t in (-1, -.3, .3, 1)] + [(.050 * t, -.034) for t in (1, -1)], .006, f @ T((0, .003, 0)), SNOW, WET, False)
        else: p.lathe([(.030, 0), (.034, .006), (.026, .008), (.022, .003), (1e-5, .003)], 0x5a1440, WET, 14, f @ T((0, 0, -.045)) @ FRONT @ D(1, 1.25, 1))
        for i, (x, z, w, c) in enumerate(((-.05, -.135, .20, SNOW), (.055, -.195, .17, 0xf04a6a))): slab(p, w, .044, .008, .021, c, WET, f @ T((x * -s, -.004, z)), .004, 3); [p.obj(_cube(.026, .004, .008), 0x8a7ab0 if i == 0 else SNOW, WET, False, 0, f @ T((x * -s + (j - 1) * .040, .006, z))) for j in range(3)]
        p.lathe([(.045, 0), (.048, .010), (.036, .020), (1e-5, .022)], RED, WET, 14, m @ T((-s * -.185, .018, .285)) @ FRONT)
        for q in (-1, 1): p.lathe([(.030, 0), (.030, .010), (.022, .014), (1e-5, .010)], INK, GLASS, 12, m @ T((-.12, -.030, .22 + q * .036)) @ rx(PI / 2)); 
        p.poly(heart(.075), .010, m @ T((0, -.033, -.05)) @ rz(PI), YEL if s < 0 else LILAC, PAINT, False)
        p.rope([m @ Vector((0, -.02, -.31)), m @ Vector((0, -.02, -.40)), (s * .16, -.02, 1.46), (s * .062, -.01, 1.52)], .010, INK, PLASTIC, 6, 3)
    # the bell on top, and it has seen you
    bell = p.lathe([(.196, 2.800), (.204, 2.806), (.206, 2.826), (.190, 2.850), (.172, 2.90), (.160, 2.98), (.150, 3.08), (.128, 3.17), (.092, 3.235), (.050, 3.268), (.030, 3.275)], lambda co, no: mix(rgb(0xf0b020)[None] * (1 + .06 * fbm(co, 6))[:, None], rgb(YEL2)[None], ss(2.95, 2.80, co[:, 2]) * .55), METAL, 28); p.lathe([(.180, 2.815), (.150, 2.90), (1e-5, 2.95)][::-1], 0x5a3a0a, METAL, 20); p.ring(.200, .010, 0xf8d060, METAL, 28, 5, T((0, 0, 2.816))); p.ring(.170, .007, 0xf8d060, METAL, 24, 4, T((0, 0, 2.905)))
    p.tube([(0, 0, 2.95), (0, 0, 2.80)], .012, STEEL, METAL, 6); p.ball(0, .0, 2.782, .080, .080, .078, lambda co, no: mix(rgb(INK)[None], rgb(0x5a5470)[None], ss(.2, 1, no[:, 2])), METAL, 14, 8); p.lathe([(.034, 3.268), (.040, 3.285), (.036, 3.31), (.055, 3.335), (.060, 3.365), (.046, 3.392), (1e-5, 3.400)], 0xf0b020, METAL, 16); bs = Skin(bell)
    for s in (-1, 1): p.eye(T((s * .066, .125, 3.075)) @ rz(-s * .2) @ D(.056, .050, .062), (-s * .08, -.12), iris=0x7a3fd0, lid=0xd8961a, lidk=METAL, up=.62, low=.85, slant=s * .16, seg=14, ir=.58, pupil=.36); p.tube([(s * .030, .160, 3.168), (s * .075, .152, 3.166), (s * .118, .118, 3.138)], [.008, .013, .005], YEL2, HAIR, 6)
    p.patch(bs, [(.078 * t, .2, 2.990 + .012 * t * t) for t in (-1, -.5, 0, .5, 1)] + [(.074 * t, .2, 2.990 + .012 * t * t - .050 * (1 - t * t)) for t in (.7, .35, 0, -.35, -.7)], 0x5a1a10, WET, .004, (0, -1, 0), (1, .5), -.003); p.patch(bs, [(.030 * cos(a), .2, 2.957 + .011 * sin(a)) for a in [i / 8 * TAU for i in range(8)]], 0xe8587a, WET, .008, (0, -1, 0), (1, .5), -.002)
    for s in (-1, 1): p.blot(bs, (s * .125, .12, 3.0), .024, 0xe88a50, METAL, .003, 9, 3)
    # the arm that carries the violet lamp and its counter (both the code's): a cup under the ball at (.24, 3.42)
    p.rope([(.02, 0, 3.30), (.10, 0, 3.255), (.20, 0, 3.255), (.24, 0, 3.31)], .013, STEEL, METAL, 7, 3); p.lathe([(.014, 3.29), (.030, 3.302), (.062, 3.328), (.078, 3.356), (.072, 3.358), (.050, 3.335), (1e-5, 3.325)], VIO2, PAINT, 16, T((.24, 0, 0)))
    # what people have stuck on it
    c, _ = on.near((.0, -.07, 1.2)); slab(p, .10, .15, .003, .010, SNOW, CLOTH, T((0, -.064, 1.25)) @ rz(PI) @ ry(.08), .001, 1); p.text("LOST:", .030, T((0, -.0685, 1.295)) @ rz(PI) @ ry(.08), INK, CLOTH); p.text("my\nevening", .024, T((0, -.0685, 1.240)) @ rz(PI) @ ry(.08), RED, CLOTH); return p


# ================================================================== the small things
def phonesign():   # hangs over a head and turns; the red badge at (.15, .26)
    p = B("s_phonesign"); slab(p, .30, .52, .060, .050, mottle(VIO2, .06, 9), PLASTIC, T((0, -.030, 0)), .014, 5); slab(p, .252, .425, .006, .032, lambda co, no: mix(rgb(0x9a7ae8)[None], rgb(0xe8dcff)[None], ss(-.18, .16, co[:, 2])), WET, T((0, .028, .008)), .003, 4)
    for q in (-1, 1): p.eye(T((q * .055, .028, .085)) @ D(.046, .032, .054), (0, -.42), iris=0x4a2a90, lid=VIO, up=.50, low=1.1, slant=q * .14, seg=12, ir=.60, pupil=.38); p.tube([(q * .028, .050, .166), (q * .058, .054, .164), (q * .092, .046, .146)], [.005, .008, .004], INK, HAIR, 5)
    p.poly([(.060 * t, .010 * t * t - .004) for t in (-1, -.5, 0, .5, 1)] + [(.060 * t, .010 * t * t - .004 - .045 * (1 - t * t)) for t in (.6, .2, -.2, -.6)], .005, T((0, .036, 0)), 0x5a1440, WET, False)
    for x, z, w, c in ((-.03, -.085, .15, SNOW), (.035, -.135, .13, 0xf04a6a)): slab(p, w, .036, .007, .017, c, WET, T((x, .033, z)), .003, 3); [p.obj(_cube(.020, .003, .007), 0x8a7ab0 if c == SNOW else SNOW, WET, False, 0, T((x + (j - 1) * .032, .0412, z))) for j in range(3)]
    p.lathe([(.013, 0), (.012, .003), (1e-5, .003)], LILAC, PLASTIC, 10, T((0, .030, -.232)) @ FRONT)
    p.lathe([(.055, -.056), (.074, -.040), (.080, 0), (.074, .040), (.055, .056), (1e-5, .060)], 0xf03a2a, WET, 16, T((.150, 0, .260)) @ FRONT); one(p, .080, T((.150, .0605, .260)), SNOW, WET); one(p, .080, T((.150, -.0605, .260)) @ rz(PI), SNOW, WET)
    for i, z in enumerate((.17, .105)): p.lathe([(.030, 0), (.030, .010), (.022, .014), (.020, .009), (1e-5, .009)], INK, GLASS, 12, T((.085, -.030, z)) @ rx(PI / 2))
    p.poly(heart(.062), .008, T((0, -.033, -.06)) @ rz(PI), YEL, PAINT, False); return p


def flame():   # a streak: nine hundred days old, and it has never been alone
    p = B("s_streakflame")
    def body(q):
        q.ball(0, 0, .12, .265, .235, .235); q.tube([(0, 0, .15), (.03, 0, .38), (-.03, 0, .60), (.045, 0, .76), (.02, 0, .85)], [.235, .19, .115, .055, .010], 0, 0, 14)
        q.tube([(.17, 0, .18), (.235, -.01, .36), (.205, 0, .50), (.235, 0, .585)], [.13, .085, .048, .008], 0, 0, 10); q.tube([(-.17, 0, .16), (-.25, 0, .31), (-.215, 0, .43), (-.25, 0, .505)], [.13, .080, .045, .008], 0, 0, 10); q.tube([(.02, -.14, .20), (.05, -.20, .40), (.0, -.17, .56)], [.12, .075, .008], 0, 0, 9)
    col = lambda co, no: mix(mix(rgb(0xffa81e)[None], rgb(0xf4600e)[None], ss(.05, .42, co[:, 2] + .06 * np.sin(co[:, 0] * 16))), rgb(0xd8280c)[None], ss(.42, .82, co[:, 2]))
    b = p.clay(body, col, MATTE, 1150, .022, 2); on = Skin(b)
    p.patch(on, [(.150 * cos(a) * (1 - .25 * max(0, sin(a))), .3, .135 + (.175 if sin(a) > 0 else .145) * sin(a)) for a in [i / 20 * TAU for i in range(20)]], lambda co, no: mix(rgb(0xffc838)[None], rgb(0xfff2b0)[None], ss(.30, .02, co[:, 2])), MATTE, .010, (0, -1, 0), (1, .8, .4), -.01, .012); on = Skin(b, p.parts[-1][0])
    for s in (-1, 1):
        p.eye(T((s * .088, .195, .275)) @ rz(-s * .15) @ D(.066, .058, .078), (-s * .06, .10), iris=0x9a4a10, lid=0xf0780e, lidk=MATTE, up=.70, low=.95, slant=s * .14, seg=14, ir=.58, pupil=.38); p.clay(lambda q: q.tube([(s * .040, .245, .395), (s * .090, .240, .400), (s * .145, .205, .372)], [.010, .016, .007], 0, 0, 8), 0xa82a08, MATTE, 90, .0085, 1)
        p.blot(on, (s * .145, .21, .185), .030, 0xff8a5a, MATTE, .004, 10, 2)
        p.clay(lambda q: (q.tube([(s * .235, .04, .15), (s * .30, .09, .13), (s * .325, .13, .18)], [.034, .028, .032], 0, 0, 8), q.ball(s * .328, .135, .19, .040, .036, .040)), 0xf4700e, MATTE, 130, .014, 1)   # small warm fists
        p.ball(s * .10, .05, -.105, .072, .100, .040, 0xc83a0a, MATTE, 10, 6)
    p.patch(on, [(.062 * t, .4, .165 + .012 * t * t) for t in (-1, -.5, 0, .5, 1)] + [(.060 * t, .4, .165 + .012 * t * t - .062 * (1 - t * t)) for t in (.7, .35, 0, -.35, -.7)], 0x7a1a08, WET, .004, (0, -1, 0), (1, .5), -.003); p.patch(on, [(.028 * cos(a), .4, .125 + .012 * sin(a)) for a in [i / 9 * TAU for i in range(9)]], 0xf06a5a, WET, .009, (0, -1, 0), (1, .5), -.002)
    p.at(T((0, .02, .015))); return p


def bigplug():   # a socket as big as a fridge and the plug that lives in it: the lead is its trunk
    p = B("s_bigplug")
    vs = []; o = rrect(.90, .50, .085, 4); N = len(o)
    for z, k in ((0, 1.03), (.05, 1.04), (.07, 1.0), (.50, .985), (.93, .97), (.975, .95)): vs += [(x * k, y * k, z) for x, y in o]
    p.mesh(vs, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(5) for i in range(N)] + [tuple(reversed(range(N))), tuple(5 * N + i for i in range(N))], mottle(PLUM, .10, 5, 0x1d1530, 0, .4), PAINT, None, True, .8)
    vs = [(x * k * 1.04, y * k * 1.04, z) for z, k in ((.965, .97), (.985, 1.0), (1.02, 1.0), (1.045, .95), (1.055, .80)) for x, y in o]
    p.mesh(vs, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(4) for i in range(N)] + [tuple(reversed(range(N))), tuple(4 * N + i for i in range(N))], lambda co, no: np.where((np.sin((co[:, 0] + co[:, 1]) * 26) > 0)[:, None], rgb(YEL)[None], rgb(0xf0b838)[None]), PAINT, None, True, .8)
    for i in range(7): x = -.36 + i * .12; p.mesh([(x - .03, .262, .975), (x + .02, .262, .975), (x + .05, .262, 1.03), (x, .262, 1.03)], [(0, 1, 2, 3)], INK, PAINT, None, False, None); p._out(p.parts[-1][0], (0, 1, 0))
    Y0 = .242; slab(p, .72, .72, .032, .09, mottle(SNOW, .05, 5, 0xa8a0b8, .25, .5), PLASTIC, T((0, Y0, .58)), .014, 5); frame(p, .735, .735, .095, .010, VIO3, PAINT, T((0, Y0 + .010, .58)), 5, 5)
    for sx in (-1, 1): [p.lathe([(.024, 0), (.022, .008), (1e-5, .010)], STEEL, METAL, 10, T((sx * .30, Y0 + .032, .58 + sz * .30)) @ FRONT) for sz in (-1, 1)]
    p.lathe([(.235, 0), (.240, .014), (.225, .020), (.212, .012), (.205, -.01), (1e-5, -.01)], 0xb4acc4, PLASTIC, 28, T((0, Y0 + .032, .58)) @ FRONT)
    # the plug itself: red rubber with grip rings, and it does not want to go
    vs = []; o = rrect(.40, .32, .12, 4); N = len(o); pr = [(.275, .90), (.29, .98), (.34, 1.0), (.355, .93), (.375, .93), (.39, 1.0), (.42, 1.0), (.435, .93), (.455, .93), (.47, 1.0), (.58, .97), (.63, .86), (.655, .66)]
    for y, k in pr: vs += [(x * k, y, .58 + z * k) for x, z in o]
    pl = p.mesh(vs, [(j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N, j * N + (i + 1) % N) for j in range(len(pr) - 1) for i in range(N)] + [tuple((len(pr) - 1) * N + i for i in range(N))], lambda co, no: mix(rgb(RED)[None] * (1 + .06 * fbm(co, 6))[:, None], rgb(RED2)[None], ss(.55, .42, co[:, 2]) * .6), PLASTIC, None, True, .9, True)
    p.lathe([(.090, 0), (.092, .02), (.070, .035), (.078, .05), (.062, .065), (.070, .08), (.056, .10)], RED2, PLASTIC, 14, T((0, .635, .545)) @ rx(-PI / 2 - .35))
    p.rope([(0, .70, .520), (0, .80, .46), (.01, .90, .33), (.0, .97, .17), (-.05, 1.00, .075), (-.17, 1.0, .055), (-.27, .93, .055), (-.24, .83, .055), (-.12, .82, .060)], [.052, .054, .056, .056, .055, .054, .052, .048, .044], INK, PLASTIC, 9, 3)
    p.lathe([(.046, 0), (.050, .01), (.046, .04), (1e-5, .042)], STEEL, METAL, 10, T((-.13, .82, .060)) @ ry(PI / 2))
    for s in (-1, 1):
        p.eye(T((s * .095, .600, .690)) @ rz(-s * .12) @ D(.072), (-s * .12, .10), iris=0x3a9a70, lid=0xc0281a, lidk=PLASTIC, up=.42, low=.72, slant=-s * .20, seg=16, ir=.54, pupil=.28); p.clay(lambda q: q.tube([(s * .030, .665, .762), (s * .095, .668, .790), (s * .170, .620, .792)], [.014, .021, .009], 0, 0, 8), 0x4a0a08, HAIR, 110, .010, 1)
        p.tube([(s * .115, .632, .500), (s * .150, .612, .510), (s * .172, .585, .535)], [.004, .011, .004], 0x6a0f0a, PLASTIC, 5)
        for z in (.545, .615): pass
    # a warning nobody has read
    m = T((.0, -.243, .56)) @ rz(PI); slab(p, .44, .30, .010, .03, YEL, PAINT, m, .004, 3); p.text("DO NOT PULL", .058, m @ T((0, .0125, .08)), INK, PAINT); p.text("(it tickles)", .046, m @ T((0, .0125, -.09)), INK, PAINT); p.poly([(.012, .055), (-.035, -.005), (-.005, -.005), (-.018, -.055), (.035, .012), (.003, .012)], .006, m @ T((0, .012, -.005)), RED, PAINT, False)
    for s in (-1, 1): p.ring(.05, .014, STEEL, METAL, 12, 5, T((s * .455, 0, .74)) @ ry(PI / 2), 0, PI); [p.hexbolt(T((s * .43, y, .05)), .022, STEEL) for y in (-.21, .21)] if False else None
    return p


def spanner():   # a ring at one end, a jaw at the other, held in the middle at 0
    p = B("s_spanner"); C = .42; n = 16; hx = lambda i: .066 / cos(((i / n * TAU + PI / 6) % (PI / 3)) - PI / 6)
    st = mottle(0xb4bcc6, .10, 12); d = .024; R = .128
    for i0 in (0,):
        vs = []
        for i in range(n): a = i / n * TAU; c, s = cos(a), sin(a); h = hx(i); vs += [(c * h, d, C + s * h), (c * (R - .012), d, C + s * (R - .012)), (c * R, d * .6, C + s * R), (c * R, -d * .6, C + s * R), (c * (R - .012), -d, C + s * (R - .012)), (c * h, -d, C + s * h)]
        p.mesh(vs, [(i * 6 + j, (i + 1) % n * 6 + j, (i + 1) % n * 6 + (j + 1) % 6, i * 6 + (j + 1) % 6) for i in range(n) for j in range(6)], st, METAL, None, True, .6, True)
    vs = []; zs = [(.315, .050, .020), (.25, .036, .017), (0, .031, .015), (-.18, .036, .017), (-.235, .060, .020)]
    for z, w, t in zs: vs += [(-w, -t * .5, z), (-w * .6, -t, z), (w * .6, -t, z), (w, -t * .5, z), (w, t * .5, z), (w * .6, t, z), (-w * .6, t, z), (-w, t * .5, z)]
    p.mesh(vs, [(j * 8 + i, j * 8 + (i + 1) % 8, (j + 1) * 8 + (i + 1) % 8, (j + 1) * 8 + i) for j in range(4) for i in range(8)], st, METAL, None, True, .8, True)
    jaw = [(-.050, -.215), (.050, -.215), (.100, -.250), (.118, -.300), (.098, -.350), (.066, -.362), (.050, -.350), (.050, -.290), (.028, -.268), (-.028, -.268), (-.050, -.290), (-.050, -.342), (-.068, -.352), (-.106, -.335), (-.118, -.290), (-.095, -.245)]
    o = p.poly(jaw, .046, ry(.16) @ T((.045, 0, .0)), st, METAL); b = o.modifiers.new("b", "BEVEL"); b.width, b.segments, b.limit_method, b.angle_limit = .006, 1, "ANGLE", .9
    for z0, z1, c in ((-.13, .15, RED), (-.155, -.135, YEL), (.155, .175, YEL)): vs = [(x * k * (.036 / .031), y * k * 1.12, z) for z, k in ((z0, .98), (z0 + .006, 1.10), (z1 - .006, 1.10), (z1, .98)) for x, y in ((-.033, -.009), (-.02, -.017), (.02, -.017), (.033, -.009), (.033, .009), (.02, .017), (-.02, .017), (-.033, .009))]; p.mesh(vs, [(j * 8 + i, j * 8 + (i + 1) % 8, (j + 1) * 8 + (i + 1) % 8, (j + 1) * 8 + i) for j in range(3) for i in range(8)], c, PLASTIC, None, True, .8, True)
    for s in (-1, 1): p.text("13", .040, T((0, s * .0185, .235)) @ (I4 if s > 0 else rz(PI)), 0x4a505a, METAL)
    return p


# ==================================================================
SETS = dict(mast=(mast, mastear, mastant, mastlid, mastbrow, mastarm, mastleg, mastshin), mach=(machine, oddlid, oddfoot, oddglass, scratch), pole=(buzzpole,), small=(phonesign, flame, bigplug, spanner))
DIST = dict(s_megamast=.12, s_oddmachine=.16, s_buzzpole=.25, s_phonesign=.08, s_streakflame=.15, s_bigplug=.25, s_spanner=.06, s_mastear=.08, s_mastarm=.06, s_mastleg=.08, s_mastshin=.08, s_oddfoot=.08, s_mastlid=.03, s_oddlid=.03, s_mastbrow=.03, s_scratch=.02, s_oddglass=.02, s_mastant=.05)
MOST = dict(s_megamast=8600, s_mastear=720, s_mastant=340, s_mastlid=360, s_mastarm=680, s_mastleg=430, s_mastshin=600, s_oddmachine=10400, s_oddfoot=560, s_oddlid=420, s_buzzpole=4600, s_phonesign=1100, s_streakflame=2300, s_bigplug=3500)
HIPS = [(cos(i / 3 * TAU + .5), -sin(i / 3 * TAU + .5)) for i in range(3)]


def stand(k, o):
    """The parts where the code hangs them."""
    X = D(1); MX = Matrix.Diagonal((-1, 1, 1, 1)); s = []
    if k == "mast":
        s = [(o["s_megamast"], X), (o["s_mastlid"], T((0, .128, 1.495))), (o["s_mastbrow"], T((0, .185, 1.600)))]
        for e in (I4, MX): s += [(o["s_mastear"], e @ T((.335, .035, 1.455))), (o["s_mastant"], e @ T((.14, 0, 1.675)) @ ry(.2)), (o["s_mastarm"], e @ T((.185, 0, 1.09)) @ rx(.7) @ ry(-.35))]
        for x, y in HIPS: th = .475; a = T((x * .245, y * .245, .52)) @ rx(y * th) @ ry(-x * th); s += [(o["s_mastleg"], a), (o["s_mastshin"], a @ T((0, 0, -.27)) @ ry(x * th) @ rx(-y * th))]
    if k == "mach": s = [(o["s_oddmachine"], X), (o["s_oddlid"], T((0, EYE[1], EYE[2])) @ rx(-.32)), (o["s_scratch"], X)] + [(o["s_oddfoot"], T((x, y, .24))) for x in (-.40, .40) for y in (-.22, .22)]
    if k == "pole": s = [(o["s_buzzpole"], X)]
    if k == "small": s = [(o["s_streakflame"], T((-1.6, 0, .15))), (o["s_phonesign"], T((-.85, 0, .4))), (o["s_bigplug"], T((.2, 0, 0))), (o["s_spanner"], T((1.3, 0, .5)))]
    return s


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    bake(objs, DIST, low=.46)
    for o in objs:
        if o.name in MOST: slim(o, MOST[o.name])
    if not want: write(OUT, objs)
    else: [print("PIECE", o.name, tris(o)) for o in objs]
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        for k in want or SETS:
            s = stand(k, o); W, H, M = dict(mast=(1.5, 2.1, .98), mach=(1.5, 2.5, 1.15), pole=(1.4, 3.7, 1.75), small=(4.2, 1.7, .7))[k]
            sheet(os.path.join(shots, k + ".png"), s, (0, 35, 90, 180) if k != "small" else (0, 40, 180), H, W, M, 620 if k != "small" else 800)
            if k != "small": z, w = dict(mast=(1.45, 1.1), mach=(1.95, 1.2), pole=(3.0, .9))[k]; sheet(os.path.join(shots, k + "-face.png"), s, (0, 40), w, w * 1.15, z, 760)


if __name__ == "__main__": main()
