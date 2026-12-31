"""The everyday things on the pavement, round two (2026-12-31; the user: "Add more detail to all sidewalk objects, like trashbags,
mailboxes, flower beds and so on. They look good but can look better"): lamp, bench, hydrant, bin, mailbox, planter, bags, bikes, news
boxes, chalk board, parking meter, bollards, barrier, box planter, crates, cabinet, and the ironwork of the road: manhole, storm drains.

    python -I tools/slots.py blender tools/models_pave.py -- [name,name...]      (names = only print their triangles; nothing is written)

Writes theme/assets/props.glb (took over from prop_models.py, which keeps the Prop class and the baking). Names: PROP pieces by their
own name; d_<kind> = DECOR[<kind>].b, da_<kind> = its tinted part (white here); planter_a / planter_b the round pot. +y is the front (the
road, -z in the game), z = 0 the pavement. Footprints, heights and the lamp's light point (0, 5.15, -1.35 in the game) are those of the
coded shapes in cft-world: collisions and smashing use them. After a re-run raise ?v= in loadProps. Beyond 13 to 45 m the game draws a
light version it welds itself (cft-world loGeo), so a piece may keep 1,000 to 4,000 triangles here.

Drains (drain0 slots, drain1 waves, drain2 round) lie in the gutter: x along the kerb, z = 0 the road, y = 0 the kerb's face, -y the road
side. Everything below z = 0 is really a shaft: MAT.drain (cft-world) draws it THROUGH the closed road, clipped to the opening.
"""
import bpy, math, os, random, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
import models_decor1 as d1
from models_decor1 import (Prop, T, R, rgb, mix, mul, mesh, loft, rev, ball, curve, bar, pad, box, flat, circle, text, PI, TAU, W,
                           MATTE, PAINT, GLASS, METAL, SKIN, WET, CLOTH, FUR, LEAF, PLAST, WOOD, GOLD, BLACK, CREAM)
OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "props.glb")
IRON, IRON2, STEEL, CHROME, STONE = 0x343941, 0x25282e, 0x9aa0a6, 0xc4cad0, 0xffffff
GREENS = (0x3f6b34, 0x4c7a3a, 0x35602f, 0x5d8a45, 0x6f9650)
rnd = random.Random(7)
u = rnd.uniform


# ------------------------------------------------------------------ helpers
class Soup:
    """Many tiny faces with a colour per corner in ONE mesh: leaves, petals, spokes."""
    def __init__(self): self.v, self.f, self.c = [], [], []

    def add(self, vs, cs, fs, two=True):
        a = len(self.v); self.v += [Vector(q) for q in vs]; self.c += [rgb(q) for q in cs]; self.f += [tuple(a + i for i in f) for f in fs]
        if two: self.add(vs, cs, [tuple(reversed(f)) for f in fs], False)

    def leaf(self, at, yaw, ln, wd, up, droop, col, tip=None, fold=.22):
        """Six triangles a side less: a folded blade that rises by `up` and bends down by `droop`, dark at its foot."""
        d, s, at = Vector((math.cos(yaw), math.sin(yaw), 0)), Vector((-math.sin(yaw), math.cos(yaw), 0)), Vector(at)
        mid = at + d * ln * .5 + Vector((0, 0, up * .5 - droop * .25)); end = at + d * ln * .92 + Vector((0, 0, up - droop)); q = Vector((0, 0, wd * fold))
        lo, hi = mul(col, .55), mix(col, tip or 0xa8c860, .35)
        self.add([at, mid - s * wd / 2 + q, mid, mid + s * wd / 2 + q, end], [lo, mix(lo, hi, .75), mix(lo, hi, .3), mix(lo, hi, .75), hi], [(0, 2, 1), (0, 3, 2), (1, 2, 4), (2, 3, 4)])

    def bloom(self, at, r, n, col, eye=0xf2b134, cup=.3, tilt=None, rows=1):
        """A flower: n petals (kites) round a small raised eye. cup 0 = flat, 1 = closed."""
        M = T(*at) @ (tilt or Matrix.Identity(4))
        for k in range(rows):
            q = r * (1 - .38 * k); c = cup + .35 * k
            for i in range(n):
                a = (i + .5 * k) / n * TAU; w = PI / n * 1.02; f = lambda t, b, z: M @ Vector((math.cos(a + b) * t, math.sin(a + b) * t, z))
                self.add([f(0, 0, .002 + .004 * k), f(q * .62, -w, q * c * .5), f(q, 0, q * c), f(q * .62, w, q * c * .5)], [mul(col, .62), mix(col, W, .1), mix(col, W, .28), mix(col, W, .1)], [(0, 1, 2, 3)], cup > .2)
        if eye is not None:
            e = r * .27; ring = [M @ Vector((math.cos(i / 5 * TAU) * e, math.sin(i / 5 * TAU) * e, r * .1)) for i in range(5)]
            self.add(ring + [M @ Vector((0, 0, r * .1 + e * .75))], [mul(eye, .75)] * 5 + [eye], [(i, (i + 1) % 5, 5) for i in range(5)], False)

    def stem(self, a, b, r=.005, col=0x4f8a3a):
        a, b = Vector(a), Vector(b); vs = [q + Vector((math.cos(t) * r, math.sin(t) * r, 0)) for q in (a, b) for t in (0, 2.1, 4.2)]
        self.add(vs, [mul(col, .6)] * 3 + [col] * 3, [(i, (i + 1) % 3, 3 + (i + 1) % 3, 3 + i) for i in range(3)], False)

    def rod(self, a, b, r, col):   # a thin three-sided wire in any direction
        a, b = Vector(a), Vector(b); t = (b - a).normalized(); s = t.cross(Vector((1, 0, 0)) if abs(t.x) < .8 else Vector((0, 1, 0))).normalized(); w = t.cross(s)
        self.add([q + s * math.cos(g) * r + w * math.sin(g) * r for q in (a, b) for g in (0, 2.1, 4.2)], [col] * 6, [(i, (i + 1) % 3, 3 + (i + 1) % 3, 3 + i) for i in range(3)], False)

    def done(self, p, k):
        me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in self.v], [], self.f); me.update(); o = p.obj(me, W, k, True); it = iter(self.c); return p.paint(o, lambda v, n: next(it))


def dirt(p, o, col, z0, z1, f=.6):
    """Splashed and darker towards the ground."""
    c = rgb(col); return p.paint(o, lambda v, n: mul(c, f + (1 - f) * max(0, min(1, (v.z - z0) / (z1 - z0)))))


def bolt(p, x, y, z, r=.012, col=STEEL, m=None, seg=6): rev(p, [(r, 0), (r, r * .7), (0, r * .95)], col, METAL, seg, (m or Matrix.Identity(4)) @ T(x, y, z), sharp=.6)


FWD, BACK, RIGHT, LEFT = R(-PI / 2, "X"), R(PI / 2, "X"), R(PI / 2, "Y"), R(-PI / 2, "Y")
def on(x, y, z, s=1): return T(x, y, z) @ (Matrix.Identity(4) if s > 0 else R(PI, "Z"))   # a plane for flat() / text() that looks to +y (s 1) or -y


def heart(r): return [(0, -r), (r * .55, -r * .45), (r, r * .15), (r * .92, r * .65), (r * .5, r * .88), (r * .15, r * .72), (0, r * .42), (-r * .15, r * .72), (-r * .5, r * .88), (-r * .92, r * .65), (-r, r * .15), (-r * .55, -r * .45)]


def bee(p, x, y, z, s=1, yaw=0):
    """She works here."""
    M = T(x, y, z) @ R(yaw, "Z") @ Matrix.Scale(s, 4)
    o = ball(p, 0, 0, 0, .017, .027, .017, 0xffc928, FUR, 7, 6); o.data.transform(M); I = M.inverted(); p.paint(o, lambda v, n: rgb(0x2a211a) if math.sin((I @ v).y * 260 + .6) > .25 else rgb(0xffc928))
    o = ball(p, 0, .029, .002, .012, .011, .012, 0x2a211a, FUR, 6, 4); o.data.transform(M)
    S = Soup()
    for q in (-1, 1): S.add([M @ Vector(v) for v in ((q * .006, .004, .014), (q * .04, .014, .034), (q * .046, -.012, .036), (q * .02, -.02, .026))], [0xdfeefa] * 4, [(0, 1, 2, 3)])
    S.done(p, WET)


def ladybird(p, x, y, z, s=1):
    o = ball(p, x, y, z, .016 * s, .02 * s, .013 * s, 0xe02d20, WET, 7, 4); p.paint(o, lambda v, n: rgb(BLACK) if abs(v.x - x) < .002 * s or v.y > y + .012 * s else rgb(0xe02d20))
    for a, b in ((-.007, .004), (.007, .004), (-.008, -.006), (.008, -.006)): ball(p, x + a * s, y + b * s, z + .0115 * s, .003 * s, .003 * s, .002 * s, BLACK, WET, 4, 2)


def sticker(p, M, r, bg, face=True, k=PLAST):
    flat(p, circle(r, 11), M, bg, k)
    if face:
        N = M @ T(0, .0015, 0)
        for s in (-1, 1): flat(p, circle(r * .13, 5), N @ T(s * r * .34, 0, r * .25), BLACK, k)
        flat(p, [(-.5 * r, -.12 * r), (-.3 * r, -.42 * r), (0, -.54 * r), (.3 * r, -.42 * r), (.5 * r, -.12 * r), (.28 * r, -.27 * r), (0, -.36 * r), (-.28 * r, -.27 * r)], N, BLACK, k)


def banana(p, x, y, z, yaw=0, s=1):
    """A peel, the classic: four strips and the brown stalk."""
    S = Soup(); M = T(x, y, z) @ R(yaw, "Z") @ Matrix.Scale(s, 4)
    for i in range(4):
        a = i / 4 * TAU + .3 * (i % 2); d, w = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)); L = [(.0, .085, .010), (.035, .075, .021), (.08, .035, .025), (.125, .012, .02), (.17, .02 + .01 * (i % 2), .004)]
        for (r0, z0, w0), (r1, z1, w1) in zip(L, L[1:]):
            vs = [M @ (d * r + w * q + Vector((0, 0, h))) for r, h, q in ((r0, z0, -w0), (r1, z1, -w1), (r1, z1, w1), (r0, z0, w0))]
            S.add(vs, [0xffd42a, 0xf2bd1c, 0xf2bd1c, 0xffd42a], [(0, 1, 2, 3)], False); S.add([v - Vector((0, 0, .003)) for v in vs], [0xfff0c0] * 4, [(3, 2, 1, 0)], False)
    S.done(p, PLAST); o = rev(p, [(.013, .07), (.011, .1), (.007, .125), (0, .127)], 0x8a6a1e, MATTE, 5); o.data.transform(M)


def cup(p, M, col=0xf4efe6, band=0xb4632d):
    """A paper cup with a sleeve and a lid."""
    o = rev(p, [(.027, 0), (.031, .035)], col, PLAST, 9, M); rev(p, [(.0325, .034), (.036, .075)], band, MATTE, 9, M); rev(p, [(.035, .075), (.038, .1)], col, PLAST, 9, M); rev(p, [(.041, .1), (.041, .108), (.034, .114), (.032, .122), (0, .12)], 0x2b2d31, PLAST, 9, M, sharp=.6)


def paper(p, x, y, z, r, col=0xeeeae0, seed=0):
    """A crumpled ball of paper."""
    q = random.Random(seed); o = ball(p, x, y, z, r, r, r * .85, col, MATTE, 7, 5)
    for v in o.data.vertices: d = v.co - Vector((x, y, z)); v.co += d * (q.random() * .55 - .28)
    for f in o.data.polygons: f.use_smooth = False


# ------------------------------------------------------------------ lamp post
def lamp():
    p = Prop("lamp"); I, H = 0x363b44, 0x272a30
    # the plinth: eight sides, sunk panels, bolts, a little door for the electrician
    o = loft(p, [(0, 0, 0, .215, .215), (0, 0, .05, .215, .215), (0, 0, .07, .19, .19), (0, 0, .12, .18, .18), (0, 0, .42, .16, .16), (0, 0, .46, .178, .178), (0, 0, .5, .17, .17), (0, 0, .56, .115, .115)], I, METAL, 8, sharp=.35, a0=PI / 8); dirt(p, o, I, 0, .35, .62)
    for i in range(8):
        a = i / 8 * TAU
        if i % 2: bolt(p, math.cos(a) * .172 / 1.0, math.sin(a) * .172, .05, .016, STEEL)
        elif i != 6: M = R(a - PI / 2, "Z") @ T(0, .16, .27) @ R(.06, "X"); flat(p, [(-.045, -.11), (.045, -.11), (.04, .11), (-.04, .11)], M @ T(0, .0065, 0), mul(I, .7), METAL, .008)
    M = R(PI, "Z") @ T(0, .166, .27) @ R(.06, "X"); flat(p, [(-.05, -.12), (.05, -.12), (.045, .12), (-.045, .12)], M @ T(0, .004, 0), 0x454b55, METAL, .014); o = rev(p, [(.012, 0), (.012, .006), (0, .008)], GOLD, METAL, 6, M @ T(.028, .012, 0) @ FWD)
    rev(p, [(.115, .55), (.1, .6), (.092, .74), (.108, .77), (.108, .8), (.085, .84)], I, METAL, 12, sharp=.5)
    p.lathe([(.078, .83), (.071, 2.2), (.0605, 4.1), (.052, 4.72)], I, METAL, 14, flute=(7, .009, .9, 4.65))
    for z, r in ((1.36, .078), (3.1, .068)): rev(p, [(r - .006, z - .035), (r + .012, z - .022), (r + .012, z + .022), (r - .006, z + .035)], H, METAL, 12, sharp=.5)
    rev(p, [(.052, 4.70), (.085, 4.73), (.09, 4.77), (.055, 4.83), (.045, 5.42), (.07, 5.46), (.072, 5.52), (.034, 5.57), (.026, 5.62), (.045, 5.665), (.03, 5.71), (0, 5.74)], I, METAL, 10, sharp=.7)
    # the arm, a scroll under it, a collar
    A = [(0, 1.35 * (1 - math.cos(a)) * .5, max(4.95 + .62 * math.sin(a), 5.36 if a > 2.2 else 0)) for a in [i / 10 * PI for i in range(11)]]
    bar(p, A, .026, I, METAL, 7); bar(p, [(0, .05, 4.93), (0, .22, 5.02), (0, .36, 5.16), (0, .46, 5.32), (0, .48, 5.42)], .013, I, METAL, 5)
    S = [(0, .2 + math.cos(t) * r, 5.24 + math.sin(t) * r) for t, r in [(2.6 - i * .72, .085 - i * .0085) for i in range(9)]]; bar(p, S, .011, I, METAL, 4); ball(p, 0, .2, 5.24, .02, .02, .02, GOLD, METAL, 6, 4)
    o = rev(p, [(0, 5.475), (.034, 5.465), (.05, 5.4), (.08, 5.385), (.11, 5.34), (.21, 5.27), (.3, 5.19), (.328, 5.14), (.318, 5.132), (.29, 5.17), (.18, 5.25), (.09, 5.31)], H, METAL, 18, T(0, 1.35, 0), sharp=.8)
    for i in range(3): a = i / 3 * TAU; bar(p, [(math.cos(a) * .31, 1.35 + math.sin(a) * .31, 5.15), (math.cos(a) * .24, 1.35 + math.sin(a) * .24, 5.075), (0, 1.35, 5.045)], .006, H, METAL, 3, False)
    # what a town leaves on a lamp post: LOST, one sock; a smile; a cable tie
    M = R(PI * .82, "Z") @ T(0, .083, 1.62) @ R(.03, "Z"); flat(p, [(-.075, -.105), (.075, -.105), (.075, .095), (.062, .105), (-.075, .105)], M, 0xf3efe2, MATTE, .003); N = M @ T(0, .0032, 0); text(p, "LOST", .047, N @ T(0, 0, .072), 0xc22a1c, MATTE)
    flat(p, [(-.02, .04), (.018, .04), (.018, -.012), (.045, -.03), (.043, -.05), (.018, -.056), (-.012, -.036), (-.022, -.012)], N, 0x3f86c8, MATTE); flat(p, [(-.02, .04), (.018, .04), (.018, .027), (-.021, .027)], N @ T(0, .001, 0), 0xf2f2f2, MATTE); flat(p, [(-.05, -.078), (.05, -.078), (.05, -.085), (-.05, -.085)], N, 0x6a6a6a, MATTE)
    for x in (-.06, .06): flat(p, [(x - .018, .1), (x + .018, .092), (x + .02, .112), (x - .016, .12)], N, 0xd8cfa0, WET)
    sticker(p, R(-.5, "Z") @ T(0, .077, 1.2), .04, 0xffd23f); return p


# ------------------------------------------------------------------ bench
def bench():
    p = Prop("bench"); I = 0x31363e
    for s in (-.75, .75):
        w = (.05, .05); Q = lambda pts, r, sg=6: bar(p, [(s, y, z) for y, z in pts], r, I, METAL, sg, True)
        Q([(q.y, q.z) for q in curve([(0, .29, .025), (0, .245, .1), (0, .175, .24), (0, .195, .38), (0, .235, .445)], 2)], .023)                         # front leg
        Q([(q.y, q.z) for q in curve([(0, .235, .445), (0, .05, .425), (0, -.19, .435), (0, -.25, .6), (0, -.305, .8), (0, -.37, 1.0)], 2)], [.023] * 10 + [.017])  # seat rail and back
        Q([(q.y, q.z) for q in curve([(0, -.325, .025), (0, -.265, .13), (0, -.18, .27), (0, -.19, .42)], 2)], .023)
        Q([(q.y, q.z) for q in curve([(0, .175, .25), (0, .02, .17), (0, -.17, .26)], 3)], .015, 5)
        Q([(.0 + math.cos(t) * r, .305 + math.sin(t) * r) for t, r in [(-PI / 2 + i * .78, .062 - i * .0045) for i in range(9)]], .011, 4)                          # the scroll between the legs
        Q([(q.y, q.z) for q in curve([(0, .225, .45), (0, .265, .55), (0, .235, .64), (0, .1, .672), (0, -.1, .655), (0, -.262, .64)], 2)], .018)                    # armrest
        o = pad(p, .058, .25, .03, s, .1, .69, 0x9b6f43, WOOD, (1, 3, 1), 4)
        Q([(.235 + math.cos(t) * r, .625 + math.sin(t) * r) for t, r in [(1.6 - i * .8, .042 - i * .005) for i in range(7)]], .010, 4)
        for y in (.285, -.32): box(p, .1, .1, .022, s, y, .011, I, METAL, .006); [bolt(p, s + q * .034, y, .022, .011) for q in (-1, 1)]
        ball(p, s, -.374, 1.012, .024, .024, .024, GOLD, METAL, 7, 5)
    for y, z in ((-.02, .19), (-.29, .78)): bar(p, [(-.75, y, z), (.75, y, z)], .012, I, METAL, 5, False)
    WD = (0x8d6238, 0xa1743f, 0x84592f, 0x9b6f43, 0x956839)
    for i, (y, z) in enumerate(((.228, .468), (.137, .456), (.046, .45), (-.045, .451), (-.136, .458))):    # seat: slats with round edges, each its own plank
        o = box(p, 1.66 + .02 * (i % 2), .078, .032, .004 * (i % 3 - 1), y, z + .012, WD[i], WOOD, .009, R((.06, .03, 0, -.03, -.06)[i], "X"))
        for s in (-.75, .75): bolt(p, s, y, z + .027, .0105, CHROME)
    B = []
    for i, (y, z) in enumerate(((-.222, .6), (-.26, .708), (-.293, .816), (-.33, .924))):
        M = R(.33, "X"); o = box(p, 1.66 + .02 * (i % 2), .03, .088, 0, y, z, WD[(i + 2) % 5], WOOD, .009, M); B.append((y, z))
        for s in (-.75, .75): bolt(p, 0, 0, 0, .0105, CHROME, T(s, y + .014, z + .005) @ M @ FWD, 5)
    y, z = B[2]; M = T(0, y + .0165, z + .005) @ R(.33, "X"); flat(p, [(-.12, -.026), (.12, -.026), (.128, 0), (.12, .026), (-.12, .026), (-.128, 0)], M, GOLD, METAL, .004); text(p, "SIT. BREATHE.", .024, M @ T(0, .003, 0), 0x4a3512, MATTE)
    y, z = B[1]; M = T(.47, y + .0158, z + .005) @ R(.33, "X"); flat(p, heart(.027), M, 0x5a3a1c, WOOD); flat(p, heart(.017), M @ T(0, .001, 0), 0xc79a62, WOOD)      # somebody's pocket knife
    # yesterday's news, half open, and a coffee somebody will miss
    N = T(-.42, .06, .487) @ R(.35, "Z"); o = mesh(p, [N @ Vector(v) for v in ((-.13, -.1, .004), (.0, -.1, .02), (.13, -.1, .004), (-.13, .1, .004), (0, .1, .022), (.13, .1, .004), (-.13, -.1, 0), (.13, -.1, 0), (-.13, .1, 0), (.13, .1, 0))], [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 5, 9, 8), (0, 6, 7, 2, 1), (0, 3, 8, 6), (2, 7, 9, 5)], 0xeae5d6, MATTE, False, None, True)
    for q, (a, b, w, h, c) in enumerate(((-.1, .072, .075, .022, 0x2a2a2c), (-.1, .03, .036, .045, 0x8b9197), (-.055, .042, .032, .006, 0x8a8a86), (-.055, .028, .032, .006, 0x8a8a86), (-.055, .014, .032, .006, 0x8a8a86), (-.1, -.03, .078, .006, 0x8a8a86), (-.1, -.046, .078, .006, 0x8a8a86), (.03, .06, .08, .03, 0xb8443a), (.03, .02, .08, .006, 0x8a8a86), (.03, .004, .08, .006, 0x8a8a86), (.03, -.012, .08, .006, 0x8a8a86))):
        zz = lambda x: .0052 + (.0165 * (1 - abs(x) / .13)); mesh(p, [N @ Vector(v) for v in ((a, b, zz(a)), (a + w, b, zz(a + w)), (a + w, b + h, zz(a + w) + .0008), (a, b + h, zz(a) + .0008))], [(0, 1, 2, 3)], c, MATTE, False, None, False)
    cup(p, T(.55, .03, .481) @ R(.0, "Z")); return p


# ------------------------------------------------------------------ hydrant
def hydrant():
    p = Prop("hydrant"); C, D, Y = 0xbd362b, 0x8f241d, 0xe3aa35
    o = rev(p, [(.205, 0), (.205, .035), (.185, .043), (.15, .05), (.142, .1), (.125, .125), (.121, .46), (.13, .48), (.17, .488), (.172, .5), (.172, .512), (.16, .518)], C, PLAST, 18, sharp=.6); dirt(p, o, C, 0, .22, .55)
    rev(p, [(.16, .524), (.172, .53), (.172, .552), (.14, .56), (.143, .6), (.137, .65), (.115, .71), (.08, .755), (.05, .775), (.047, .79)], C, PLAST, 18, sharp=.6)
    for i in range(6): a = i / 6 * TAU + .26; bar(p, [(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((.143, .585), (.139, .65), (.117, .712), (.082, .757), (.055, .777))], .008, mul(C, 1.1), PLAST, 4, False)   # ribs over the bonnet
    rev(p, [(.052, .785), (.052, .8), (.036, .806)], D, PLAST, 10, sharp=.5); loft(p, [(0, 0, .8, .034, .034), (0, 0, .846, .027, .027), (0, 0, .853, 0, 0)], Y, METAL, 5, sharp=.4)        # the pentagon nut
    for i in range(8):
        a = i / 8 * TAU + .2; bolt(p, math.cos(a) * .178, math.sin(a) * .178, .04, .014, 0x7d5a50); q = (math.cos(a) * .156, math.sin(a) * .156); bolt(p, *q, .55, .012, 0x9b8a84); bolt(p, 0, 0, 0, .012, 0x9b8a84, T(*q, .49) @ R(PI, "X"))
    rev(p, [(.1225, .2), (.124, .205), (.1235, .25), (.122, .255)], 0xf3efe2, WET, 18)                                                                                                          # the band that shines at night
    caps = []
    for ax, r, l in ((0, .055, .205), (PI, .055, .205), (PI / 2, .076, .215)):
        M = R(ax, "Z") @ T(0, 0, .39) @ RIGHT; rev(p, [(r * 1.25, .1), (r * 1.25, .122), (r * .85, .13), (r * .85, l - .07)], C, PLAST, 12, M, sharp=.5)
        rev(p, [(r * .9, l - .07), (r * 1.14, l - .063), (r * 1.14, l - .014), (r * .92, l), (.026, l + .003)], Y, PLAST, 12, M, sharp=.5); loft(p, [(0, 0, l, .024, .024), (0, 0, l + .03, .021, .021), (0, 0, l + .034, 0, 0)], Y, PLAST, 5, M, sharp=.4)
        for i in range(6): a = i / 6 * TAU; o = box(p, .012, .012, .046, math.cos(a) * r * 1.15, math.sin(a) * r * 1.15, l - .038, mul(Y, .85), PLAST); o.data.transform(M)
        caps.append(M @ Vector((-r * 1.15, 0, l - .03)))
    for q, s in ((caps[0], 1), (caps[1], -1)):                                                                                                                                                 # chains, so nobody walks off with a cap
        a, b = Vector((s * .05, .118, .47)), Vector(q) + Vector((0, .02, -.1)); n = 9
        for i in range(n):
            t = i / (n - 1); c = a.lerp(b, t) + Vector((0, .012, -.07 * 4 * t * (1 - t))); bar(p, [c + Vector(v) for v in (((-.011, 0, 0), (0, .006, .004), (.011, 0, 0), (0, -.006, -.004)) if i % 2 else ((-.011, 0, 0), (0, 0, .008), (.011, 0, 0), (0, 0, -.008)))], .0032, STEEL, METAL, 3, False, None, 1, True)
    flat(p, [(-.045, -.03), (.045, -.03), (.045, .03), (-.045, .03)], R(PI, "Z") @ T(0, .1245, .36), 0x2a5fa8, PLAST, .006); text(p, "H 67", .036, R(PI, "Z") @ T(0, .128, .36), W, PLAST)
    ball(p, .06, .205, .006, .11, .07, .006, 0x24272b, WET, 10, 3); ladybird(p, -.03, .07, .735, .9); return p


# ------------------------------------------------------------------ litter bin
def bin_():
    p = Prop("bin"); G, D = 0x2f5a49, 0x1d352c
    n = 18
    for i in range(n):   # steel slats that belly out a little and curl over at the top
        a = i / n * TAU; M = R(a, "Z"); L = [(.236, .055), (.262, .09), (.272, .45), (.268, .84), (.255, .885)]; w = .031; vs = []
        for r, z in L: vs += [(r, -w, z), (r, w, z), (r - .012, w, z), (r - .012, -w, z)]
        fs = [(j * 4 + q, j * 4 + (q + 1) % 4, j * 4 + 4 + (q + 1) % 4, j * 4 + 4 + q) for j in range(len(L) - 1) for q in (0, 1, 3)]; o = mesh(p, vs, fs, G, PAINT, True, M, False, .5); dirt(p, o, G, .03, .4, .55)
    for z, h in ((.075, .035), (.43, .03), (.845, .035)): rev(p, [(.262, z), (.283, z + .004), (.283, z + h - .004), (.262, z + h)], D, METAL, n, sharp=.6)
    rev(p, [(.225, .05), (.232, .5), (.236, .88)], 0x0f1113, MATTE, 12)
    for i in range(3): a = i / 3 * TAU + .4; box(p, .06, .06, .06, math.cos(a) * .2, math.sin(a) * .2, .03, D, METAL, .008, R(a, "Z"))
    # the hood: a raised ring, a rounded lip, bolts
    rev(p, [(.27, .888), (.302, .9), (.308, .925), (.302, .95), (.27, .985), (.205, 1.022), (.19, 1.026), (.182, 1.018), (.18, .97)], G, PAINT, 24, sharp=.7); [bolt(p, math.cos(a) * .245, math.sin(a) * .245, 1.0, .013, CHROME) for a in [i / 6 * TAU for i in range(6)]]
    # the sack inside hangs over the rim; the bin is full, as always
    fr = lambda a, j: 1 + (.05 + .04 * (j > 1)) * math.sin(a * 7 + j) + .03 * math.sin(a * 11 - j * 2); o = loft(p, [(0, 0, .97, .165, .165), (0, 0, 1.032, .176, .176), (0, 0, 1.034, .194, .194), (0, 0, 1.0, .218, .218), (0, 0, .972, .234, .234)], 0xdfe4e6, WET, 20, mod=fr, sharp=None); rev(p, [(.17, .975), (0, .955)], 0x1b1d20, MATTE, 10)
    cup(p, T(-.075, .035, .965) @ R(.35, "Y") @ R(-.25, "X") @ Matrix.Scale(1.15, 4)); paper(p, .02, -.08, 1.0, .065, 0xf0ece0, 3); paper(p, .1, .03, .985, .055, 0xf0b4a0, 5); banana(p, .055, .105, 1.0, .6, .85)
    bar(p, curve([(-.09, -.09, .97), (-.1, -.1, 1.05), (-.105, -.105, 1.09)], 1), [.027, .027, .012], 0x3f8f5a, GLASS, 8); rev(p, [(.012, 0), (.014, .03), (0, .031)], 0x3f8f5a, GLASS, 7, T(-.105, -.105, 1.085))
    # plates on both sides: please, throw it here
    for s in (1, -1):
        M = on(0, s * .276, .64, s); flat(p, [(-.095, -.075), (.095, -.075), (.1, -.07), (.1, .07), (.095, .075), (-.095, .075), (-.1, .07), (-.1, -.07)], M, 0xe9e5d8, PLAST, .014); N = M @ T(0, .0078, 0)
        flat(p, circle(.017, 8), N @ T(-.035, 0, .042), D, PLAST); flat(p, [(-.055, .02), (-.02, .02), (-.005, .01), (.02, .018), (.022, .008), (-.01, -.006), (-.02, 0), (-.02, -.055), (-.034, -.055), (-.038, -.015), (-.042, -.055), (-.055, -.055)], N, D, PLAST)
        flat(p, [(.028, -.005), (.072, -.005), (.066, -.055), (.034, -.055)], N, D, PLAST); flat(p, circle(.009, 5), N @ T(.048, 0, .02), 0xd8452e, PLAST); [bolt(p, 0, 0, 0, .006, STEEL, N @ T(x, 0, z) @ FWD, 5) for x in (-.088, .088) for z in (-.062, .062)]
    sticker(p, R(1.35, "Z") @ T(0, .275, .3), .038, 0xff7fb0); paper(p, .27, .2, .03, .035, 0xe8e2d2, 9); return p


# ------------------------------------------------------------------ mailbox
def mailbox():
    p = Prop("box"); B, D, L = 0x245a96, 0x183d69, 0x2f6fb4; n = 12
    prof = lambda r, zc=.86, lo=.17: [(-r, lo), (r, lo), (r, lo + .3), (r, zc)] + [(r * math.cos(i / n * PI), zc + r * math.sin(i / n * PI)) for i in range(1, n)] + [(-r, zc), (-r, lo + .3)]
    def shell(x0, x1, r, col, lo=.17, cap=True, sharp=.6):
        P = prof(r, .86, lo); m = len(P); vs = [(x, y, z) for x in (x0, x1) for y, z in P]; fs = ([tuple(reversed(range(m))), tuple(range(m, 2 * m))] if cap else []) + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)]
        return dirt(p, mesh(p, vs, fs, col, PAINT, True, None, True, sharp), col, .12, .5, .62)
    shell(-.235, .235, .212, B)
    for s in (-1, 1): shell(s * .232 - .016, s * .232 + .016, .222, L, .16)        # the raised seams at both ends, with rivets
    for s in (-1, 1):
        for i in range(11):
            y, z = [(-.215, .3), (-.215, .5), (-.215, .7)][i] if i < 3 else [(.215, .3), (.215, .5), (.215, .7)][i - 3] if i < 6 else (.215 * math.cos((i - 5.0) / 6 * PI), .86 + .215 * math.sin((i - 5.0) / 6 * PI)); q = .196
            bolt(p, 0, 0, 0, .0075, L, T(s * .248, y * .925, .86 + (z - .86) * .925 if z > .86 else z) @ (RIGHT if s > 0 else LEFT), 5)
    # the mouth: a dark gap, a flap on hinges with a pull, a letter that changed its mind
    M = T(0, .196, .945) @ R(.42, "X"); flat(p, [(-.19, -.075), (.19, -.075), (.19, .085), (-.19, .085)], M @ T(0, .008, 0), 0x0b0d10, MATTE, .02); o = box(p, .37, .018, .135, 0, 0, 0, D, PAINT, .006); o.data.transform(M @ T(0, .038, -.018) @ R(.16, "X"))
    F = M @ T(0, .049, -.018) @ R(.16, "X"); flat(p, [(-.15, -.045), (.15, -.045), (.15, .035), (-.15, .035)], F, B, PAINT, .004); bar(p, [(-.1, .0, -.01), (-.1, .03, -.012), (.1, .03, -.012), (.1, .0, -.01)], .0085, CHROME, METAL, 6, True, F)
    for x in (-.13, .13): bar(p, [(x - .03, 0, 0), (x + .03, 0, 0)], .011, D, METAL, 6, True, M @ T(0, .036, -.09))
    E = M @ T(.075, .03, .075) @ R(.35, "X") @ R(-.12, "Y"); flat(p, [(-.075, -.05), (.075, -.05), (.075, .055), (-.075, .055)], E, 0xf7f1e2, MATTE, .004); flat(p, [(.04, .02), (.066, .02), (.066, .048), (.04, .048)], E @ T(0, .0026, 0), 0xd8452e, MATTE); flat(p, [(.04, .02), (.066, .02), (.066, .048), (.04, .048)], R(0, "Z") @ E @ R(PI, "Z") @ T(-.1, .0026, 0), 0x3f9f58, MATTE)
    # front door: a panel, a lock, hinges, the plate with the hours
    flat(p, [(-.178, -.21), (.178, -.21), (.184, -.2), (.184, .2), (.178, .21), (-.178, .21), (-.184, .2), (-.184, -.2)], on(0, .218, .46), L, PAINT, .016); flat(p, [(-.165, -.19), (.165, -.19), (.165, .19), (-.165, .19)], on(0, .2265, .46), B, PAINT, .003)
    for z in (.32, .6): bar(p, [(-.182, .226, z - .035), (-.182, .226, z + .035)], .011, D, METAL, 6)
    N = on(-.03, .229, .54); flat(p, [(-.09, -.062), (.09, -.062), (.09, .062), (-.09, .062)], N, 0xf1ece0, PLAST, .005); N = N @ T(0, .003, 0); flat(p, [(-.09, .038), (.09, .038), (.09, .062), (-.09, .062)], N, 0xd8452e, PLAST)
    flat(p, circle(.022, 10), N @ T(-.058, 0, -.012), 0x2a2d33, PLAST); flat(p, circle(.018, 10), N @ T(-.058, .001, -.012), W, PLAST); flat(p, [(-.0015, 0), (.0015, 0), (.0015, .014), (-.0015, .014)], N @ T(-.058, .002, -.012), BLACK, PLAST); flat(p, [(0, -.0015), (.01, -.0015), (.01, .0015), (0, .0015)], N @ T(-.058, .002, -.012), BLACK, PLAST)
    for j in range(4): flat(p, [(-.026, 0), (.0, 0), (.0, .007), (-.026, .007)], N @ T(0, 0, .018 - j * .018), 0x3a3d44, PLAST); flat(p, [(.012, 0), (.076 - .02 * (j == 2), 0), (.076 - .02 * (j == 2), .007), (.012, .007)], N @ T(0, 0, .018 - j * .018), 0x9a9da2, PLAST)
    [bolt(p, 0, 0, 0, .0055, STEEL, N @ T(x, 0, z) @ FWD, 5) for x in (-.083, .083) for z in (-.055, .05)]
    rev(p, [(.021, 0), (.021, .008), (.013, .012), (0, .012)], CHROME, METAL, 9, T(.135, .226, .43) @ FWD, sharp=.5); flat(p, [(-.0025, -.008), (.0025, -.008), (.0025, .006), (-.0025, .006)], on(.135, .239, .43), BLACK, MATTE)
    # both cheeks: a white envelope with a heart for a seal, no crest and no crown; the back says what it is
    for s in (-1, 1):
        M = T(s * .249, 0, .66) @ R(-s * PI / 2, "Z"); flat(p, [(-.1, -.065), (.1, -.065), (.1, .065), (-.1, .065)], M, 0xf4efe2, PLAST, .004); Q = M @ T(0, .0028, 0)
        for a, b in (((-.1, .065), (0, -.012)), ((.1, .065), (0, -.012)), ((-.1, -.065), (-.03, .008)), ((.1, -.065), (.03, .008))): d = Vector((b[0] - a[0], b[1] - a[1])).normalized() * .0028; flat(p, [(a[0] - d.y, a[1] + d.x), (a[0] + d.y, a[1] - d.x), (b[0] + d.y, b[1] - d.x), (b[0] - d.y, b[1] + d.x)], Q, D, PLAST)
        flat(p, heart(.022), Q @ T(0, .001, -.008), 0xd8452e, PLAST)
    text(p, "LETTERS", .078, on(0, -.2135, .74, -1), 0xf4efe2, PLAST); text(p, "love ones too", .034, on(0, -.2135, .675, -1), 0xf4efe2, PLAST); sticker(p, on(.12, -.2135, .5, -1), .042, 0xffd23f)
    M = on(-.09, -.2135, .46, -1) @ R(.1, "Y"); flat(p, [(-.05, -.07), (.05, -.07), (.05, .07), (-.05, .07)], M, 0xbfe0c4, MATTE); [flat(p, [(-.036, 0), (.036 - .01 * (j % 2), 0), (.036 - .01 * (j % 2), .006), (-.036, .006)], M @ T(0, .001, .04 - j * .02), 0x4a5a4c, MATTE) for j in range(4)]
    for x in (-.2, .2):   # legs on feet, bolted down, rusty where the dogs go
        for y in (-.17, .17): o = loft(p, [(x, y, .012, .034, .034), (x, y, .1, .032, .032), (x, y, .175, .036, .036)], D, METAL, 4, a0=PI / 4, sharp=.4); p.paint(o, lambda v, n: mix(0x7a4a2c, D, v.z / .1)); box(p, .092, .092, .014, x, y, .007, IRON, METAL, .004); bolt(p, x + math.copysign(.031, x), y + math.copysign(.031, y), .014, .011)
    box(p, .44, .38, .025, 0, 0, .165, D, METAL, .006); return p


# ------------------------------------------------------------------ the round pot
def pot():
    p = Prop("planter_a"); q = (0, 0)
    o = rev(p, [(.31, 0), (.345, .012), (.35, .055), (.335, .085), (.295, .105), (.285, .135), (.33, .18), (.415, .27), (.5, .39), (.548, .49), (.57, .57), (.578, .635), (.6, .65), (.632, .66), (.648, .69), (.648, .735), (.632, .762), (.58, .77), (.555, .75), (.535, .66)], STONE, MATTE, 28, sharp=.5)
    p.paint(o, lambda v, n: mul(W, (.62 + .38 * min(1, v.z / .3)) * (1 if v.z > .14 else .92)))
    # leaves stand up round its foot, a rope runs under the lip, garlands hang between four roses
    for i in range(14):
        a = i / 14 * TAU; M = R(a, "Z"); o = mesh(p, [M @ Vector(v) for v in ((.31, -.045, .16), (.31, .045, .16), (.418, -.058, .265), (.44, 0, .265), (.418, .058, .265), (.505, -.035, .365), (.525, 0, .365), (.505, .035, .365), (.555, 0, .43))], [(0, 3, 2), (0, 1, 3), (1, 4, 3), (2, 3, 6, 5), (3, 4, 7, 6), (5, 6, 8), (6, 7, 8)], mul(W, .97), MATTE, True, None, False)
    n = 26
    for i in range(n): a = i / n * TAU; ball(p, math.cos(a) * .583, math.sin(a) * .583, .612, .03, .021, .017, W, MATTE, 5, 3, R(a + PI / 2, "Z") @ R(.5, "Y"))
    for i in range(4):
        a = i * PI / 2 + PI / 4; c = lambda b, z, r: Vector((math.cos(b) * r, math.sin(b) * r, z)); G = [c(a + t * PI / 2, .555 - .085 * 4 * t * (1 - t), .566 - .055 * 4 * t * (1 - t) + .008) for t in [j / 7 for j in range(8)]]; bar(p, G, [.012, .02, .026, .03, .03, .026, .02, .012], W, MATTE, 5)
        M = R(a - PI / 2, "Z") @ T(0, .565, .56) @ FWD; rev(p, [(.044, 0), (.044, .014), (.03, .024), (.02, .018), (.012, .03), (0, .034)], W, MATTE, 8, M, sharp=.5)
    return p


def soil(p, seed, spots, z, col=0x4a3424):
    q = random.Random(seed)
    for x, y in spots: s = q.uniform(.012, .026); ball(p, x, y, z, s * 1.3, s, s * .8, mix(col, (0x2c1e14, 0x6a5038)[q.random() < .5], .5), MATTE, 5, 3, R(q.random() * 6, "Z"))


def tulip(S, x, y, z0, h, col, r=.035):
    top = Vector((x + u(-.02, .02), y + u(-.02, .02), z0 + h)); S.stem((x, y, z0), top, .0055)
    for k in range(6):   # an egg of six petals
        a = k / 6 * TAU + (k % 2) * .1; f = lambda b, rr, z: top + Vector((math.cos(a + b) * rr, math.sin(a + b) * rr, z)); q = 1 if k % 2 else .86
        S.add([f(0, .003, 0), f(-.55, r * q, r * .85), f(0, r * .72, r * 2.1), f(.55, r * q, r * .85)], [mul(col, .6), col, mix(col, W, .3), col], [(0, 1, 2, 3)])
    for k in range(2): S.leaf((x, y, z0), u(0, TAU), .11, .045, h * .75, .02, 0x5a8f48, 0xa8cf7c)


def spike(S, x, y, z0, h, col):   # lavender
    top = Vector((x + u(-.05, .05), y + u(-.05, .05), z0 + h)); a = Vector((x, y, z0)); S.stem(a, top, .004, 0x7a9a68)
    for j in range(5):
        c = a.lerp(top, .58 + j * .105); r = .017 - .0022 * j
        for k in range(3): g = k / 3 * TAU + j; d = Vector((math.cos(g), math.sin(g), 0)); w = Vector((-d.y, d.x, 0)); S.add([c, c + d * r - w * r * .7 + Vector((0, 0, .012)), c + d * r * .8 + Vector((0, 0, .032)), c + d * r + w * r * .7 + Vector((0, 0, .012))], [mul(col, .6), col, mix(col, W, .25), col], [(0, 1, 2, 3)])


def plants():
    p = Prop("planter_b"); S, F = Soup(), Soup()
    o = rev(p, [(.555, .7), (.42, .728), (.2, .745), (0, .755)], 0x4a3424, MATTE, 14); soil(p, 2, [(math.cos(a) * r, math.sin(a) * r) for a, r in [(i * 2.4, .3 + .035 * (i % 6)) for i in range(12)]], .738)
    # low cushions of pansies and marigolds round the edge, each on its own tuft
    for i in range(13):
        a = i / 13 * TAU + u(-.08, .08); r = .42 + u(-.03, .03); x, y = math.cos(a) * r, math.sin(a) * r
        for k in range(6): S.leaf((x, y, .73), a + k / 6 * TAU, .125, .062, .085, .03, GREENS[(i + k) % 4])
        kind = i % 3; M = R(a, "Z") @ R(.55, "Y")
        for k in range(2):
            q = (x + math.cos(a + k * 2.2) * .05, y + math.sin(a + k * 2.2) * .05, .83 + .035 * k)
            if kind == 0: F.bloom(q, .058, 8, (0xff9a1f, 0xffb52e)[k], 0xb8560f, .35, M, 2)                    # marigold
            elif kind == 1: F.bloom(q, .06, 5, (0x7a4fd0, 0x9a6ae0)[k], 0xffd23f, .12, M)                      # pansy
            else: F.bloom(q, .052, 9, 0xfaf6ec, 0xffc21f, .08, M)                                              # daisy
    # broad leaves, then tulips and lavender in the middle
    for i in range(12): a = i / 12 * TAU + u(-.1, .1); S.leaf((math.cos(a) * .16, math.sin(a) * .16, .74), a, u(.26, .34), u(.1, .14), u(.2, .28), u(.12, .2), GREENS[i % 5])
    for i in range(7): a = i / 7 * TAU + .2; r = .2 + .06 * (i % 2); tulip(F, math.cos(a) * r, math.sin(a) * r, .745, u(.33, .43), (0xe0392f, 0xff6f9c, 0xffc62e)[i % 3], .036)
    for i in range(9): a = i * 2.4; r = .035 + .012 * i; spike(F, math.cos(a) * r, math.sin(a) * r, .75, u(.46, .62), (0x8a63d6, 0x7450c4)[i % 2])
    # ivy over the lip
    for i in range(7):
        a = (i + u(0, .5)) / 7 * TAU; ln = u(.2, .46); path = [(.5, .755), (.6, .8), (.665, .765), (.68, .745 - ln * .5), (.655, .745 - ln)]; P = [Vector((math.cos(a + j * .06) * q, math.sin(a + j * .06) * q, z)) for j, (q, z) in enumerate(path)]
        for c, d in zip(P, P[1:]): S.rod(c, d, .004, 0x5a5a34)
        for j in range(10): t = j / 9 * 3.99; b = P[int(t)].lerp(P[int(t) + 1], t % 1); S.leaf(b, a + (1 if j % 2 else -1) * u(.5, 1.2), .085, .075, .03, .05, GREENS[(i + j) % 4])
    S.done(p, LEAF); F.done(p, CLOTH); bee(p, .3, .3, .93, 1.25, .8); bee(p, -.1, -.03, 1.4, 1.25, 2.4)
    M = T(.02, .5, .74) @ R(.12, "Y"); bar(p, [(0, 0, 0), (0, 0, .15)], .006, 0xc9a26a, WOOD, 4, True, M); flat(p, [(-.075, .14), (.075, .14), (.075, .21), (-.075, .21)], M @ T(0, .007, 0), 0xf3e2b8, WOOD, .01); text(p, "SMELL ME", .026, M @ T(0, .0125, .175), 0x7a3f1c, MATTE); return p


# ------------------------------------------------------------------ rubbish bags
def bag(p, x, y, z, q, h, col, seed, tie=0xe0b03a, neck=.0, lean=(0, 0), k=PAINT, ears=False):
    """Tied by hand: a heavy bottom, folds that run together at the neck, a frill (or rabbit ears) above the knot."""
    r = random.Random(seed); ph = [r.uniform(0, TAU) for _ in range(6)]; L = [(0, .55), (.02, .8), (.09, .97), (.22, 1.04), (.38, .98), (.55, .84), (.7, .62), (.82, .38), (.9, .2), (.95, .115)]
    def f(a, j):
        t = L[j][0]; lump = .07 * math.sin(2 * a + ph[0] + t * 2) + .05 * math.sin(3 * a + ph[1] - t * 3); fold = math.sin(8 * a + ph[2] + math.sin(3 * a) * .8) * (.018 + .15 * t * t) + math.sin(13 * a + ph[3] + 4 * t) * (.012 + .05 * t); return 1 + lump * (1 - t) + fold
    n = 20; M = T(x, y, z); sx, sy = lean; H = h * .84
    o = loft(p, [(sx * t * t, sy * t * t, t * H, q * w, q * w) for t, w in L], col, k, n, M, None, f); c, lo, hi = rgb(col), mul(col, .55), mix(col, W, .16)
    p.paint(o, lambda v, m: mix(lo, hi, .25 + .55 * m.z + .35 * min(1, (v.z - z) / (h * .5)) - .2))
    tx, ty, tz = sx * .95, sy * .95, H * .955
    rev(p, [(q * .115, -.014), (q * .165, 0), (q * .115, .014)], tie, PLAST, 8, M @ T(tx, ty, tz), sharp=None)
    if ears:
        for s in (-1, 1): bar(p, curve([(0, 0, .0), (s * .035, .01, .04), (s * .085, .0, .055), (s * .12, -.01, .02)], 2), [.02, .03, .036, .037, .032, .018, .0], col, k, 6, True, M @ T(tx, ty, tz), .4)
        ball(p, x + tx, y + ty, z + tz + .012, .03, .03, .024, col, k, 7, 4)
    else:
        g = lambda a, j: 1 + (0, .12, .22, .3)[j] * math.sin(6 * a + ph[4]) + (0, .05, .12, .16)[j] * math.sin(11 * a + ph[5]); o = loft(p, [(0, 0, 0, q * .11, q * .11), (0, 0, h * .06, q * .19, q * .19), (0, 0, h * .13, q * .32, q * .32), (0, 0, h * .15, q * .39, q * .39)], hi, k, 14, M @ T(tx, ty, tz), None, g)
        o = loft(p, [(0, 0, h * .149, q * .385, q * .385), (0, 0, h * .125, q * .3, q * .3), (0, 0, h * .05, 0, 0)], mul(col, .7), k, 14, M @ T(tx, ty, tz), None, lambda a, j: g(a, 3 - j) if j < 2 else 1)
    return (x + tx, y + ty, z + tz)


def bags():
    p = Prop("d_bags"); K, K2, GR = 0x24262c, 0x2c2f37, 0x2f4a3a
    n1 = bag(p, 0, 0, 0, .33, .66, K, 1, 0xf2b134, lean=(.02, -.02)); bag(p, .52, .08, 0, .285, .54, GR, 2, 0xe8e4da, lean=(.03, 0), ears=True); bag(p, -.43, .14, 0, .27, .5, 0xd9dee2, 3, 0xd8452e, k=WET, lean=(-.02, .02)); bag(p, .1, .06, .43, .23, .5, K2, 4, 0xf2b134, lean=(-.06, .02), ears=True)
    # the torn one: a ragged hole and everything it knew
    x, y, q = .2, .43, .245; bag(p, x, y, 0, q, .45, K2, 5, 0xe8452e, lean=(.05, -.03)); H = T(x + .02, y + q * .93, .15) @ R(.12, "X"); r = random.Random(8); n = 13; ring = [(math.cos(i / n * TAU) * (.085 + .03 * (i % 2) + r.random() * .012), math.sin(i / n * TAU) * (.07 + .022 * (i % 2) + r.random() * .01)) for i in range(n)]
    flat(p, ring, H @ T(0, .008, 0), 0x0c0d0f, MATTE, .03)
    for i in range(n): a, b = ring[i], ring[(i + 1) % n]; c = ((a[0] + b[0]) * .78, (a[1] + b[1]) * .78); vs = [(a[0], .022, a[1]), (b[0], .022, b[1]), (c[0], .05, c[1])]; mesh(p, vs + vs, [(0, 1, 2), (5, 4, 3)], 0x4a4e58, k := PAINT, False, H, False)
    banana(p, x + .2, y + .27, 0, .5, 1.15); paper(p, x - .02, y + .29, .035, .045, 0xf0ece0, 2); paper(p, x - .16, y + .24, .03, .036, 0xf0c8a0, 4)
    o = rev(p, [(.036, 0), (.038, .004), (.035, .008), (.035, .088), (.038, .092), (.034, .096), (.031, .085), (0, .083)], CHROME, METAL, 10, T(x - .27, y + .2, .037) @ R(.5, "Z") @ RIGHT, sharp=.5); rev(p, [(.0357, .016), (.0357, .08)], 0xd8452e, MATTE, 10, T(x - .27, y + .2, .037) @ R(.5, "Z") @ RIGHT)
    A = T(x + .09, y + .3, .03) @ R(1.2, "Z") @ RIGHT; rev(p, [(.0, -.035), (.022, -.032), (.03, -.02), (.013, -.008), (.012, .008), (.028, .022), (.02, .033), (0, .031)], 0xf2e2b0, MATTE, 8, A); [rev(p, [(.0305, -s * .02), (.0228, -s * .0325), (0, -s * .036)], 0xc8322a, WET, 8, A) for s in (-1, 1)]   # an apple core
    # the mouse who lives here
    m = H @ T(-.012, .05, -.018); o = ball(p, 0, 0, 0, .034, .045, .034, 0x9a9087, FUR, 8, 5); o.data.transform(m); ball_ = lambda a, b, c, rr, col, kk=WET: ball(p, a, b, c, rr, rr, rr, col, kk, 6, 4).data.transform(m)
    ball_(0, .046, -.004, .009, 0xf07a8a)
    for s in (-1, 1): ball_(s * .015, .034, .014, .0062, BLACK); o = ball(p, s * .03, -.004, .034, .021, .007, .021, 0xd99aa0, FUR, 7, 4); o.data.transform(m); [bar(p, [(s * .008, .042, -.004), (s * .045, .036, -.002 + e * .012)], .0012, 0xe8e2da, FUR, 3, False, m) for e in (-1, 1)]
    # the tag nobody reads
    a = Vector(n1); b = a + Vector((-.13, .24, -.13)); bar(p, [a + Vector((0, .03, 0)), a + Vector((-.06, .13, -.03)), b], .003, 0xe8e2d2, CLOTH, 3, False); M = T(*b) @ R(.5, "Z") @ R(-.75, "X") @ R(.3, "Y"); flat(p, [(-.045, -.115), (.045, -.115), (.045, -.02), (.02, 0), (-.02, 0), (-.045, -.02)], M, 0xf6e6b0, MATTE, .004); flat(p, heart(.022), M @ T(0, .0028, -.055), 0xd8452e, MATTE); flat(p, [(-.03, -.1), (.03, -.1), (.03, -.094), (-.03, -.094)], M @ T(0, .0028, 0), 0x6a5a3a, MATTE)
    # a cardboard box with its flaps up: tape, an arrow, a poster and one tired teddy ear
    M = T(-.74, -.12, 0) @ R(.3, "Z"); C, C2 = 0xb98c58, 0xcfa56e
    for sx, sy, xx, yy in ((.5, .012, 0, .174), (.5, .012, 0, -.174), (.012, .36, .244, 0), (.012, .36, -.244, 0)): o = box(p, sx, sy, .3, xx, yy, .15, C, MATTE); o.data.transform(M); I = M.inverted(); p.paint(o, lambda v, n: mix(0x7d5a36, C2, .25 + v.z / .34))
    o = box(p, .48, .35, .01, 0, 0, .07, 0x4a3420, MATTE); o.data.transform(M)
    for ax, s, w, d, an in (("X", 1, .5, .15, -.9), ("X", -1, .5, .15, .5), ("Y", 1, .35, .17, .75), ("Y", -1, .35, .17, -1.0)):
        F = M @ (T(0, s * .176, .3) @ R(an, "X") if ax == "X" else T(s * .246, 0, .3) @ R(an, "Y")); o = box(p, *((w, .009, d) if ax == "X" else (.009, w, d)), 0, 0, d / 2, C2, MATTE); o.data.transform(F)
    flat(p, [(-.03, -.15), (.03, -.15), (.03, .15), (-.03, .15)], M @ T(0, .1812, .15), 0xe6d3a0, WET); flat(p, [(-.02, -.05), (.02, -.05), (.02, .0), (.045, .0), (0, .055), (-.045, .0), (-.02, .0)], M @ T(.14, .1812, .16), 0x7a2f22, MATTE)
    bar(p, [(.08, -.03, .08), (.16, -.1, .56)], .027, 0xe4ecf2, MATTE, 8, True, M); rev(p, [(.029, 0), (.029, .025)], 0xd8452e, PLAST, 8, M @ T(.128, -.072, .37) @ R(-.14, "X") @ R(.16, "Y")); ball(p, *(M @ Vector((-.1, .0, .26))), .09, .085, .085, 0xb07844, FUR, 9, 6)
    for s in (-1, 1): q = M @ Vector((-.1 + s * .072, .0, .335)); ball(p, *q, .034, .018, .034, 0x9a6436, FUR, 7, 4); ball(p, *(M @ Vector((-.1 + s * .032, .078, .285))), .01, .008, .01, BLACK, WET, 5, 3)
    ball(p, *(M @ Vector((-.1, .083, .255))), .035, .026, .026, 0xdcb584, FUR, 7, 4); ball(p, *(M @ Vector((-.1, .108, .262))), .011, .008, .008, BLACK, WET, 5, 3); return p


# ------------------------------------------------------------------ bikes at their hoops
def bikes():
    p = Prop("d_bikes"); S = Soup()
    for x in (-.55, 0, .55):
        P = [(x, -.32, .012), (x, -.32, .58)] + [(x, -.32 * math.cos(a), .58 + .22 * math.sin(a)) for a in [i / 7 * PI for i in range(1, 7)]] + [(x, .32, .58), (x, .32, .012)]; bar(p, P, .025, STEEL, METAL, 7, False)
        for y in (-.32, .32): rev(p, [(.062, 0), (.062, .01), (.034, .016), (.026, .03)], STEEL, METAL, 9, T(x, y, 0), sharp=.5); [bolt(p, x + q * .045, y, .01, .008, CHROME, None, 5) for q in (-1, 1)]
        box(p, .006, .55, .045, x, 0, .36, 0xd8d4c8, PLAST)
    for bx, col, hi in ((-.43, 0x2b8a99, 1), (.13, 0xc23b30, 0)):
        W1, W2, RR = Vector((bx, -.52, .335)), Vector((bx, .52, .335)), .315
        for c in (W1, W2):
            C = lambda r, n: [c + Vector((0, math.cos(i / n * TAU) * r, math.sin(i / n * TAU) * r)) for i in range(n)]
            bar(p, C(RR, 18), .020, 0x1b1c1f, CLOTH, 5, False, None, 1, True); bar(p, C(RR - .024, 18), .010, CHROME, METAL, 3, False, None, 1, True); bar(p, [c - Vector((.035, 0, 0)), c + Vector((.035, 0, 0))], [.012, .012], STEEL, METAL, 6)
            for i in range(12): a = i / 12 * TAU; s = 1 if i % 2 else -1; S.rod(c + Vector((s * .022, math.cos(a + .5 * s) * .016, math.sin(a + .5 * s) * .016)), c + Vector((0, math.cos(a) * (RR - .03), math.sin(a) * (RR - .03))), .0016, CHROME)
            f0, f1 = (.5, 2.9) if c is W1 else (.1, 2.2)                                                         # mudguards
            bar(p, [c + Vector((0, math.cos(a) * (RR + .034), math.sin(a) * (RR + .034))) for a in [f0 + (f1 - f0) * i / 9 for i in range(10)]], .027, mul(col, 1.05), PAINT, 4, True, None, .35)
        bb, seat, head = Vector((bx, -.08, .29)), Vector((bx, -.21, .8)), Vector((bx, .36, .85)); low = Vector((bx, .385, .72))
        for a, b, r in ((bb, seat, .017), (bb, low, .021), ((bx, -.17, .64) if hi else (bx, -.19, .75), (bx, .37, .8) if not hi else (bx, .385, .74), .018), ((bx, .345, .92), (bx, .408, .66), .023)): bar(p, [a, b], r, col, PAINT, 7, False)
        for s in (-1, 1): o = Vector((s * .032, 0, 0)); bar(p, [W1 + o, bb + o * .8], .010, col, PAINT, 5, False); bar(p, [W1 + o, Vector((bx, -.19, .75)) + o * .4], .009, col, PAINT, 5, False); bar(p, [Vector((bx, .41, .67)) + o * .7, Vector((bx, .445, .55)) + o * 1.1, W2 + o * 1.1], .012, CHROME, METAL, 5, False)
        bar(p, [seat, (bx, -.235, .93)], .0125, CHROME, METAL, 6, False); o = loft(p, [(0, -.12, -.01, .085, .05), (0, -.12, .02, .09, .055), (0, -.12, .034, .07, .04)], 0x5a3420 if hi else 0x1f2023, PLAST, 9, T(bx, -.21, .93), cap=True); bar(p, [(bx, -.3, .945), (bx, -.2, .95), (bx, -.08, .948)], [.055, .04, .02], 0x5a3420 if hi else 0x1f2023, PLAST, 7, True, None, .42)
        rev(p, [(.1, -.004), (.104, 0), (.1, .004), (.06, .004), (.055, 0)], STEEL, METAL, 16, T(bx + .036, -.08, .29) @ RIGHT, sharp=.4); [S.rod(Vector((bx + .038, -.08, .29 + s * .098)), W1 + Vector((.034, 0, s * .03)), .0045, 0x4a4540) for s in (-1, 1)]
        for s in (-1, 1): e = Vector((bx + s * .062, -.08 + s * .115, .29 - s * .12)); bar(p, [bb + Vector((s * .05, 0, 0)), e], .009, CHROME, METAL, 5); box(p, .085, .085, .022, e.x + s * .045, e.y, e.z, 0x24262b, PLAST, .005); [box(p, .06, .004, .012, e.x + s * .045, e.y + q * .045, e.z, 0xffa21f, WET) for q in (-1, 1)]
        bar(p, [(bx, .35, .9), (bx, .33, .98)], .014, CHROME, METAL, 6, False); bar(p, curve([(bx - .27, .16, 1.0), (bx - .25, .3, 1.02), (bx, .335, .985), (bx + .25, .3, 1.02), (bx + .27, .16, 1.0)], 2), .0115, CHROME, METAL, 6)
        for s in (-1, 1): bar(p, [(bx + s * .2655, .22, 1.008), (bx + s * .271, .11, .995)], .0185, 0x5a3420 if hi else 0x24262b, PLAST, 7); S.rod((bx + s * .245, .3, 1.01), (bx + s * .235, .2, .985), .005, CHROME); bar(p, curve([(bx + s * .23, .31, 1.01), (bx + s * .1, .43, .97), (bx, .4, .82)], 3), .0035, 0x1b1c1f, PLAST, 3, False)
        ball(p, bx + .12, .325, 1.025, .022, .022, .018, GOLD, METAL, 8, 4); rev(p, [(.02, -.03), (.03, .01), (.028, .018), (0, .024)], CHROME, METAL, 9, T(bx, .42, .9) @ FWD); rev(p, [(.024, .019), (0, .026)], 0xfff4c8, WET, 9, T(bx, .42, .9) @ FWD); box(p, .035, .015, .045, bx, -.262, .84, 0xe02d20, WET, .004)
        # a lock with an opinion about theft
        q = Vector((bx - .06 if hi else bx - .065, -.27, .54)); o = bar(p, [q + Vector((math.cos(a) * .1, math.sin(a) * .06, math.sin(a * 2) * .012)) for a in [i / 10 * TAU for i in range(10)]], .0125, 0xffc21f if hi else 0x7a4fd0, PLAST, 5, False, None, 1, True); box(p, .035, .04, .05, q.x - .09, q.y, q.z, 0x2a2c31, PLAST, .006)
        if hi:   # the good one has a basket: bread, and flowers for somebody
            M = T(bx, .5, .84); rim = lambda z, a, b: [Vector((sx * a, sy * b, z)) for sx, sy in ((1, .6), (.7, 1), (-.7, 1), (-1, .6), (-1, -.7), (-.7, -1), (.7, -1), (1, -.7))]; Bk = 0xb98448
            for z, a, b in ((0, .11, .075), (.05, .12, .083), (.1, .13, .09), (.155, .142, .1)): bar(p, rim(z, a, b), .0075 if z < .15 else .012, Bk, WOOD, 4, False, M, 1, True)
            for e, f in zip(rim(0, .11, .075), rim(.155, .142, .1)): S.rod(M @ e, M @ f, .006, 0x9a6a36); m = (e + f) / 2
            flat(p, [(x, y) for x, y in ((-.1, -.07), (.1, -.07), (.1, .07), (-.1, .07))], M @ T(0, 0, .004) @ R(PI / 2, "X"), 0x7a5228, WOOD, .006); bar(p, [(-.06, -.02, .02), (-.1, -.03, .15), (-.145, -.04, .3)], [.026, .03, .014], 0xd9984a, MATTE, 7, True, M); F = Soup()
            for i in range(5): c = M @ Vector((.05 + .035 * math.cos(i * 1.3), .01 + .035 * math.sin(i * 1.3), .21 + .02 * (i % 3))); F.stem(M @ Vector((.05, 0, .05)), c, .004); F.bloom(c, .032, 7, (0xff6f9c, 0xffffff, 0xffc62e)[i % 3], 0xf2b134, .25)
            F.done(p, CLOTH); rev(p, [(.02, .04), (.062, .2)], 0xf4efe2, MATTE, 8, M @ T(.05, .0, 0)); 
        else: rev(p, [(.034, 0), (.036, .01), (.036, .13), (.02, .155), (.02, .17), (.024, .172), (.024, .19), (0, .192)], 0xe8e4da, PLAST, 8, T(bx, .1, .42) @ R(-.78, "X") @ T(0, .045, 0), sharp=.5)
    S.done(p, METAL); return p


# ------------------------------------------------------------------ news boxes
def news():
    p = Prop("d_news")
    for i, (col, head, pic) in enumerate(((0xb8352b, "HONK!", 0xf6f1e4), (0x245a96, "OOPS", 0xbfe0f2), (0xd99a2b, "DUCK!", 0xf7d9a8))):
        x = (i - 1) * .52; D = mul(col, .62); B = lambda *a, **k: box(p, *a, **k); wall = lambda *a: dirt(p, B(*a, col, PAINT), col, .4, .9, .72)
        wall(.46, .025, .54, x, -.1875, .8); [wall(.025, .4, .54, x + s * .2175, 0, .8) for s in (-1, 1)]; B(.44, .37, .025, x, 0, .545, D, PAINT); wall(.46, .03, .1, x, .185, .58); wall(.46, .03, .08, x, .185, 1.03)
        # a roof that throws the rain off, a coin head in the middle of it
        vs = [(x + a * .24, y, z) for a in (-1, 1) for y, z in ((-.205, 1.065), (.215, 1.045), (.215, 1.075), (.11, 1.115), (-.205, 1.13))]; dirt(p, mesh(p, vs, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(j, 5 + j, 5 + (j + 1) % 5, (j + 1) % 5) for j in range(5)], col, PAINT, False, None, True), col, .6, 1.1, .9)
        B(.17, .1, .085, x, .06, 1.125, D, PAINT, .012); flat(p, [(-.004, -.022), (.004, -.022), (.004, .022), (-.004, .022)], on(x - .04, .1115, 1.13), BLACK, MATTE); flat(p, [(-.016, -.03), (.016, -.03), (.016, .03), (-.016, .03)], on(x - .04, .1108, 1.13), CHROME, METAL); rev(p, [(.013, 0), (.013, .008), (0, .01)], CHROME, METAL, 7, T(x + .035, .11, 1.13) @ FWD)
        # the pile behind the window: today's front page has news
        for j in range(4): B(.36, .28, .03, x + .004 * (j % 2), .02, .575 + j * .031, (0xe9e3d2, 0xd8d1bd)[j % 2], MATTE)
        M = T(x, .168, .795) @ R(-.03, "X"); flat(p, [(-.17, -.17), (.17, -.17), (.17, .17), (-.17, .17)], M, 0xf4eedd, MATTE, .004); N = M @ T(0, .003, 0); text(p, head, .098, N @ T(0, 0, .112), 0x1d1d20, MATTE); flat(p, [(-.15, .054), (.15, .054), (.15, .06), (-.15, .06)], N, 0x1d1d20, MATTE); flat(p, [(-.15, -.1), (.04, -.1), (.04, .04), (-.15, .04)], N, pic, MATTE)
        for j in range(6): flat(p, [(.06, 0), (.15 - .02 * (j % 3 == 2), 0), (.15 - .02 * (j % 3 == 2), .009), (.06, .009)], N @ T(0, 0, .03 - j * .024), 0x8f8a7e, MATTE)
        Q = N @ T(-.055, .001, -.04)   # a goose, a spill, a duck
        if i == 1: flat(p, [(-.05, -.04), (.055, -.045), (.07, -.03), (.02, -.02), (-.03, -.022)], Q, 0x5a3a24, MATTE); flat(p, [(-.045, -.02), (-.005, -.012), (.0, .04), (-.05, .035)], Q @ R(.9, "Y"), 0xd8452e, MATTE)
        else: flat(p, [(-.05, -.02), (-.02, -.045), (.035, -.045), (.06, -.015), (.025, .0), (-.01, .0), (-.022, .02), (-.03, .05), (-.05, .055), (-.056, .035), (-.046, .015)], Q, 0x6b6f76 if i == 0 else 0xffc21f, MATTE); flat(p, [(-.055, .05), (-.083, .038), (-.055, .036)], Q, 0xf07a1f, MATTE); flat(p, circle(.004, 5), Q @ T(-.046, .001, .044), BLACK, MATTE)
        # the door: a steel frame, a pull, hinges, scratches of glare on the glass
        for w, h, a, b in ((.4, .022, 0, .185), (.4, .022, 0, -.185), (.022, .39, .19, 0), (.022, .39, -.19, 0)): B(w, .02, h, x + a, .2, .81 + b, CHROME, METAL, .004)
        F = on(x, .1985, .81); [flat(p, [(a, -.17), (a + w, -.17), (a + w + .1, .17), (a + .1, .17)], F, 0xffffff, WET) for a, w in ((.03, .004), (.045, .009))]; bar(p, [(x - .07, .21, .655), (x - .07, .238, .655), (x + .07, .238, .655), (x + .07, .21, .655)], .009, CHROME, METAL, 6); [bar(p, [(x + s * .15 - .025, .212, .612), (x + s * .15 + .025, .212, .612)], .009, STEEL, METAL, 6) for s in (-1, 1)]
        # one leg on a plate
        o = loft(p, [(x, 0, .03, .065, .065), (x, 0, .3, .06, .06), (x, 0, .54, .075, .075)], IRON, METAL, 4, a0=PI / 4, sharp=.4); dirt(p, o, IRON, 0, .3, .6); B(.36, .32, .035, x, 0, .0175, IRON, METAL, .008); [bolt(p, x + a * .145, b * .125, .035, .013) for a in (-1, 1) for b in (-1, 1)]
        if i == 0: sticker(p, T(x - .2305, .04, .8) @ R(PI / 2, "Z"), .06, 0xffd23f)
        if i == 2: M = T(x + .2305, 0, .84) @ R(-PI / 2, "Z"); flat(p, [(-.08, -.1), (.08, -.1), (.08, .1), (-.08, .1)], M, 0xbfe6d0, MATTE); text(p, "YARD", .05, M @ T(0, .001, .055), 0x20503a, MATTE); text(p, "SALE", .05, M @ T(0, .001, 0), 0x20503a, MATTE); flat(p, [(-.05, -.045), (.02, -.045), (.02, -.058), (.055, -.038), (.02, -.018), (.02, -.031), (-.05, -.031)], M @ T(0, .001, 0), 0xc8322a, MATTE)
        text(p, ("FREE", "DAILY", "WEEKLY")[i], .062, on(x, -.2015, .93, -1), 0xf4efe2, PLAST)
    cup(p, T(-.68, -.09, 1.12)); M = T(.05, -.1, 1.125) @ R(.3, "Z"); [box(p, .2, .14, .008, *(M @ Vector((0, 0, j * .009))), (0xf0eada, 0xddd6c4)[j % 2], MATTE, 0, R(.3 + j * .1, "Z")) for j in range(3)]; return p


# ------------------------------------------------------------------ chalk board
def aframe():
    p = Prop("d_aframe"); WD = (0x9b6f43, 0x8a5e34)
    for s in (1, -1):
        # the plane of one board: x across, z up along the board, +y outwards
        M = T(0, s * .255, .0) @ R(s * .24, "X") @ (Matrix.Identity(4) if s > 0 else R(PI, "Z")); A = lambda sx, sy, sz, x, y, z, c, k, b=0: box(p, sx, sy, sz, x, y, z, c, k, b).data.transform(M)
        A(.56, .016, .86, 0, 0, .56, 0x262b2e, MATTE); [A(.05, .034, 1.075, x, 0, .5375, WD[0], WOOD, .007) for x in (-.29, .29)]; [A(.54, .032, .055, 0, 0, z, WD[1], WOOD, .007) for z in (.15, 1.01)]
        for x in (-.29, .29): [bolt(p, 0, 0, 0, .008, CHROME, M @ T(x, .017, z) @ FWD, 5) for z in (.15, 1.01)]; A(.054, .04, .03, x, 0, .015, 0x1d1e20, PLAST, .005)
        N = M @ T(0, .0095, 0); Q = lambda pts, c, x=0, z=0, m=N: flat(p, pts, m @ T(x, 0, z), c, MATTE)
        # a ghost of last week's menu, wiped off
        o = flat(p, circle(.17, 12, .1), N @ T(.04, -.0004, .5), 0x343a3d, MATTE)
        if s > 0:
            text(p, "SOUP", .165, N @ T(-.02, 0, .86), 0xf6f1e4, MATTE); text(p, "of the day:", .066, N @ T(-.03, 0, .752), 0xffc95a, MATTE); text(p, "COFFEE", .1, N @ T(0, 0, .655), 0xff9fb6, MATTE)
            Q([(-.09, .1), (.09, .1), (.07, .0), (.045, -.03), (-.045, -.03), (-.07, .0)], 0xf6f1e4, -.02, .385); Q([(-.075, .092), (.075, .092), (.07, .075), (-.07, .075)], 0x8a5a34, -.02, .385, N @ T(0, .001, 0)); Q([(-.11, -.045), (.11, -.045), (.09, -.058), (-.09, -.058)], 0xf6f1e4, -.02, .385)
            bar(p, [(.065, .001, .46), (.115, .001, .455), (.112, .001, .4), (.05, .001, .39)], .007, 0xf6f1e4, MATTE, 3, False, N, .3); [bar(p, [(x + math.sin(t * 5) * .012, .001, .505 + t * .085) for t in (0, .2, .4, .6, .8, 1)], .0055, 0x9fd8ea, MATTE, 3, False, N, .3) for x in (-.065, -.02, .025)]
            Q(heart(.02), 0xff9fb6, -.02, .41, N @ T(0, .0012, 0)); text(p, "$3", .1, N @ T(.185, 0, .3), 0x9ee8a4, MATTE); [Q([(math.cos(j * 1.257 + e) * r, math.sin(j * 1.257 + e) * r) for j in range(5) for e, r in ((1.57, .026), (2.2, .011))], 0xffe27a, x, z) for x, z in ((-.2, .3), (.2, .6), (-.215, .655))]
        else:
            text(p, "YOU LOOK", .1, N @ T(0, 0, .87), 0xf6f1e4, MATTE); text(p, "NICE", .19, N @ T(0, 0, .735), 0xffc95a, MATTE); text(p, "TODAY", .1, N @ T(0, 0, .605), 0x9fd8ea, MATTE); C = N @ T(0, 0, .37)
            for j in range(12): a = j / 12 * TAU; Q([(math.cos(a) * .125, math.sin(a) * .125), (math.cos(a + .1) * .125, math.sin(a + .1) * .125), (math.cos(a + .05) * .165, math.sin(a + .05) * .165)], 0xffe27a, 0, 0, C)
            Q(circle(.105, 16), 0xffe27a, 0, 0, C); Q(circle(.09, 16), 0x2c3134, 0, 0, C @ T(0, .0008, 0)); [Q(circle(.012, 6, .02), 0xffe27a, x, .025, C @ T(0, .0016, 0)) for x in (-.033, .033)]; Q([(-.05, -.02), (-.03, -.045), (0, -.055), (.03, -.045), (.05, -.02), (.028, -.034), (0, -.042), (-.028, -.034)], 0xffe27a, 0, 0, C @ T(0, .0016, 0))
        A(.2, .035, .012, .12, .026, .185, WD[0], WOOD); bar(p, [(.06, .03, .197), (.115, .034, .197)], .007, 0xf6f1e4, MATTE, 5, True, M); bar(p, [(.14, .026, .197), (.18, .032, .197)], .007, 0xff9fb6, MATTE, 5, True, M)
    for x in (-.2, .2): box(p, .07, .07, .016, x, 0, 1.012, GOLD, METAL, .003); bar(p, [(x - .038, 0, 1.023), (x + .038, 0, 1.023)], .0085, GOLD, METAL, 6)
    for x in (-.29, .29):
        for i in range(9): t = (i + .5) / 9; c = Vector((x, -.155 + .31 * t, .40 - .05 * 4 * t * (1 - t))); bar(p, [c + Vector(v) for v in (((0, -.021, 0), (.007, 0, 0), (0, .021, 0), (-.007, 0, 0)) if i % 2 else ((0, -.021, 0), (0, 0, .007), (0, .021, 0), (0, 0, -.007)))], .003, CHROME, METAL, 3, False, None, 1, True)
    return p


# ------------------------------------------------------------------ parking meter in a jumper somebody knitted
def meter():
    p = Prop("d_meter"); G, D = 0x535b66, 0x3a4048
    rev(p, [(.075, 0), (.075, .016), (.045, .03), (.034, .05), (.0315, .07), (.03, 1.08), (.052, 1.095), (.055, 1.13)], 0x868d95, METAL, 12, sharp=.6); [bolt(p, math.cos(a) * .06, math.sin(a) * .06, .016, .01) for a in (.8, 2.36, 3.9, 5.5)]
    prof = [(-.095, 1.125), (.095, 1.125), (.105, 1.2), (.108, 1.36)] + [(.108 * math.cos(i / 9 * PI), 1.36 + .108 * math.sin(i / 9 * PI)) for i in range(1, 9)] + [(-.108, 1.36), (-.105, 1.2)]; m = len(prof)
    for y0, y1, k, c in ((-.062, .062, 1, G), (-.022, .022, 1.07, D)):
        P = [(x * k, 1.3 + (z - 1.3) * k) for x, z in prof]; ring = lambda y, q: [(x * q, y, 1.3 + (z - 1.3) * q) for x, z in P]; vs = ring(y0 - .008, .9) + ring(y0, 1) + ring(y1, 1) + ring(y1 + .008, .9); mesh(p, vs, [tuple(range(m)), tuple(reversed(range(3 * m, 4 * m)))] + [(j * m + i, j * m + (i + 1) % m, j * m + m + (i + 1) % m, j * m + m + i) for j in range(3) for i in range(m)], c, PAINT, True, None, True, .9)
    for s in (1, -1):
        M = on(0, s * .0715, 1.375, s); flat(p, [(math.cos(i / 10 * PI) * .078, math.sin(i / 10 * PI) * .072 - .008) for i in range(11)] + [(-.078, -.03), (.078, -.03)], M, 0xf4efe2, PLAST, .004); N = M @ T(0, .003, 0)
        for i in range(9): a = PI * (.12 + .76 * i / 8); d, w = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a))) * .0022; e, f = d * .062, d * (.05 if i % 2 else .043); flat(p, [(e.x + w.x, e.y + w.y - .008), (e.x - w.x, e.y - w.y - .008), (f.x - w.x, f.y - w.y - .008), (f.x + w.x, f.y + w.y - .008)], N, 0x2a2d33, PLAST)
        flat(p, [(-.074, -.027), (-.03, -.027), (-.03, -.008), (-.074, -.008)], N, 0xd8452e, PLAST); flat(p, [(-.002, -.02), (.004, -.02), (-.034, .042)], N @ T(0, .001, 0), 0xd8452e, PLAST); rev(p, [(.007, 0), (0, .006)], 0x2a2d33, PLAST, 6, N @ T(0, 0, -.018) @ FWD)
        flat(p, [(.025, -.02), (.034, -.02), (.055, .042), (.046, .046)], N @ T(0, .002, 0), W, WET); bar(p, [(math.cos(i / 10 * PI) * .083, .001, math.sin(i / 10 * PI) * .078 - .008) for i in range(11)] + [(-.083, .001, -.035), (.083, .001, -.035)], .006, CHROME, METAL, 4, False, M, 1, True)
        N = on(0, s * .0705, 1.245, s)
        if s > 0: flat(p, [(-.06, -.04), (.06, -.04), (.06, .042), (-.06, .042)], N, 0xc9ced4, METAL, .004); flat(p, [(-.03, -.003), (.004, -.003), (.004, .003), (-.03, .003)], N @ T(0, .003, .02), BLACK, MATTE); rev(p, [(.016, 0), (.016, .01), (.01, .014), (0, .014)], CHROME, METAL, 8, N @ T(.034, .002, .016) @ FWD, sharp=.5); box(p, .036, .012, .009, .034, .092, 1.261, CHROME, METAL, .003); [flat(p, circle(.0055, 6), N @ T(x, .003, -.016), c, PLAST) for x, c in ((-.03, 0x35a05a), (-.012, 0xffc21f), (.006, 0xd8452e))]; text(p, "2 MIN = 1 COIN", .011, N @ T(0, .003, -.031), 0x2a2d33, PLAST)
        else: sticker(p, N, .042, 0xff9fc4)
    # knitted in stripes, one button, a loose thread
    RB = (0xe8452e, 0xff9a2e, 0xffd23f, 0x4fae5a, 0x3f86d8, 0x8a5fd0); z0, z1, n = .5, .86, 12
    for i in range(n): z = z0 + (z1 - z0) * i / n; h = (z1 - z0) / n; o = loft(p, [(0, 0, z, .037, .037), (0, 0, z + h * .5, .047, .047), (0, 0, z + h, .037, .037)], RB[i // 2 % 6], CLOTH, 10, None, None, lambda a, j: 1 + .035 * math.sin(a * 5))
    for z in (z0, z1): rev(p, [(.036, z - .016), (.054, z - .012), (.057, z), (.054, z + .012), (.036, z + .016)], 0xf4efe2, CLOTH, 10)
    rev(p, [(.015, 0), (.016, .006), (0, .007)], 0x8a5a34, PLAST, 8, T(0, .045, .72) @ FWD); bar(p, curve([(.03, .035, .49), (.06, .05, .43), (.045, .07, .37), (.075, .06, .33)], 2), .004, 0xf4efe2, CLOTH, 3, False)
    flat(p, [(-.045, -.035), (.045, -.035), (.045, .035), (-.045, .035)], on(0, .034, .97), 0x2f6b4a, PLAST, .006); text(p, "P 067", .029, on(0, .0375, .97), W, PLAST); return p


# ------------------------------------------------------------------ bollards and their chain
def bollards():
    p = Prop("d_bollards")
    for i, x in enumerate((-.85, 0, .85)):
        M = T(x, 0, 0); o = rev(p, [(.128, 0), (.128, .03), (.11, .05), (.1, .07), (.098, .14), (.08, .165), (.074, .19), (.066, .72), (.082, .735), (.092, .755), (.092, .785), (.082, .8), (.064, .81), (.06, .83), (.074, .855), (.076, .885), (.06, .925), (.034, .95), (.018, .955)], IRON, METAL, 14, M, sharp=.6); dirt(p, o, IRON, 0, .25, .6)
        ball(p, x, 0, .967, .023, .023, .023, IRON, METAL, 7, 4); rev(p, [(.0705, .56), (.0705, .57), (.0695, .615), (.069, .625)], 0xf6f1e4, WET, 14, M); rev(p, [(.0688, .635), (.068, .66)], 0xd8452e, WET, 14, M)
        for j in range(6): a = j / 6 * TAU + .3; bolt(p, x + math.cos(a) * .115, math.sin(a) * .115, .045, .011, STEEL, None, 5); bar(p, [(x + math.cos(a) * .0735, math.sin(a) * .0735, .22), (x + math.cos(a) * .071, math.sin(a) * .071, .53)], .009, mul(IRON, 1.18), METAL, 3, False)
        for s in ((1,) if i == 0 else (-1,) if i == 2 else (-1, 1)): bar(p, [(x + s * .1 + math.cos(t) * .02, 0, .77 + math.sin(t) * .02) for t in [j / 7 * TAU for j in range(7)]], .006, STEEL, METAL, 4, False, None, 1, True)
    # the one in the middle feels the cold: a bobble hat
    o = loft(p, [(0, 0, .84, .086, .086), (0, 0, .85, .094, .094), (0, 0, .885, .094, .094), (0, 0, .895, .084, .084), (0, 0, .94, .076, .076), (0, 0, .975, .05, .05), (0, 0, .99, 0, 0)], 0xe8452e, CLOTH, 14, None, .9, lambda a, j: 1 + (.03 if j < 4 else .02) * math.sin(a * 7)); p.paint(o, lambda v, n: rgb(0xd6d0c2 if v.z < .893 or .92 < v.z < .95 else 0xc4301e)); b = ball(p, 0, 0, 1.0, .036, .036, .034, 0xd6d0c2, FUR, 8, 5)
    for v in b.data.vertices: v.co += v.normal * u(-.005, .006)
    for a in (-.85, 0):
        n = 15; A, B = Vector((a + .12, 0, .765)), Vector((a + .73, 0, .765))
        for i in range(n):
            t = (i + .5) / n; c = A.lerp(B, t) + Vector((0, 0, -.17 * 4 * t * (1 - t))); sl = -.17 * 4 * (1 - 2 * t) / .61; d = Vector((1, 0, sl)).normalized() * .0275; w = Vector((0, .013, 0)) if i % 2 else Vector((-d.z, 0, d.x)).normalized() * .013
            bar(p, [c - d, c - d * .5 + w, c + d * .5 + w, c + d, c + d * .5 - w, c - d * .5 - w], .0052, STEEL, METAL, 3, False, None, 1, True)
    return p


# ------------------------------------------------------------------ barrier
def barrier():
    p = Prop("d_barrier"); Wh, Or = 0xcfcabc, 0xd24a12
    for x in (-.65, .65):
        for s in (-1, 1):
            M = T(x, s * .325, 0) @ R(s * .3, "X"); o = box(p, .05, .045, 1.1, 0, 0, .55, 0xb9b4a8, METAL, .006); o.data.transform(M); dirt(p, o, 0xb9b4a8, 0, .5, .6); box(p, .075, .11, .03, x, s * .325, .015, 0x26282c, PLAST, .008)
        bar(p, [(x, -.21, .4), (x, .21, .4)], .011, STEEL, METAL, 5); bolt(p, 0, 0, 0, .016, CHROME, T(x + math.copysign(.028, x), 0, 1.05) @ (RIGHT if x > 0 else LEFT)); box(p, .085, .085, .035, x, 0, 1.075, 0x26282c, PLAST, .008)
        # the amber lamp: ribs in the lens, a little cage
        rev(p, [(.06, 1.09), (.074, 1.1), (.074, 1.115), (.066, 1.12)], 0x26282c, PLAST, 12, T(x, 0, 0), sharp=.5); o = rev(p, [(.066, 1.12), (.072, 1.135), (.066, 1.15), (.072, 1.165), (.066, 1.18), (.068, 1.195), (.05, 1.232), (.02, 1.248), (0, 1.25)], 0xffa62e, WET, 12, T(x, 0, 0)); p.paint(o, lambda v, n: mix(0xf07a12, 0xffd06a, (v.z - 1.11) / .13))
        for a in (.6, 2.17, 3.74, 5.31): bar(p, [(x + math.cos(a) * r, math.sin(a) * r, z) for r, z in ((.078, 1.11), (.082, 1.18), (.055, 1.245), (0, 1.264))], .004, 0x3a3e44, METAL, 3, False)
    def board(y, z, tilt, hh=.12, L=.8):   # white, with stripes that stop at its edge
        M = T(0, y, z) @ R(tilt, "X"); box(p, 2 * L - .02, .024, 2 * hh, 0, 0, 0, Wh, MATTE, .006).data.transform(M)
        for s in (1, -1):
            N = M @ (T(0, .0128, 0) if s > 0 else R(PI, "Z") @ T(0, .0128, 0)); h = hh - .008
            for i in range(6):
                c = -.66 + i * .264; q = [(c - .06 - h * .6, -h), (c + .06 - h * .6, -h), (c + .06 + h * .6, h), (c - .06 + h * .6, h)]; flat(p, [(max(-L + .02, min(L - .02, a)), b) for a, b in q], N, Or, MATTE)
            [bolt(p, 0, 0, 0, .013, STEEL, N @ T(x, 0, z) @ FWD, 6) for x in (-.65, .65) for z in (-.055, .055)]
        return M
    board(.12, .86, .3); board(.235, .48, .3)
    # what is this about, then? and who forgot their hat
    M = T(0, .196, .665) @ R(.3, "X"); flat(p, [(-.23, -.085), (.23, -.085), (.23, .085), (-.23, .085)], M, 0xffc21f, PLAST, .012); N = M @ T(0, .0065, 0); [flat(p, q, N, BLACK, PLAST) for q in ([(-.22, .07), (.22, .07), (.22, .076), (-.22, .076)], [(-.22, -.076), (.22, -.076), (.22, -.07), (-.22, -.07)])]; text(p, "NOTHING", .068, N @ T(0, 0, .032), BLACK, PLAST); text(p, "TO SEE HERE", .05, N @ T(0, 0, -.036), BLACK, PLAST)
    H = T(.33, .06, 1.0) @ R(.12, "Y") @ R(-.12, "X"); rev(p, [(.155, -.012), (.158, 0), (.125, .012), (.122, .04), (.108, .085), (.07, .118), (0, .13)], 0xe0a81c, MATTE, 14, H, sharp=.6); bar(p, [(0, y, z) for y, z in ((-.12, .05), (-.085, .108), (0, .138), (.085, .108), (.12, .05))], .012, 0xd08f10, MATTE, 4, True, H); flat(p, circle(.024, 8), H @ T(0, .121, .055) @ R(.35, "X"), 0xe8452e, PLAST, .006)
    for x in (-.65, .65):   # sandbags, tied, one leaking
        o = pad(p, .36, .25, .13, x, -.12, .068, 0xa8916a, CLOTH, (5, 4, 2), 3, R(.12 * (1 if x > 0 else -1), "Z"), lambda a, b, c: -.02 * abs(a) + .008 * math.sin(a * 7 + b * 3)); dirt(p, o, 0xb39c74, 0, .1, .62); bar(p, [(x + math.copysign(.18, x), -.12, .068), (x + math.copysign(.215, x), -.125, .075), (x + math.copysign(.25, x), -.12, .07)], [.02, .012, .034], 0xb39c74, CLOTH, 6, True)
    ball(p, -.42, -.05, .0, .11, .08, .03, 0xe0c890, MATTE, 9, 4); return p


# ------------------------------------------------------------------ the long flower bed
def boxplanter_a():
    p = Prop("da_boxplanter"); S = lambda f, o: p.paint(o, lambda v, n: mul(W, f * (.66 + .34 * min(1, v.z / .35))))
    ring = lambda sx, sy, c: [(x, y) for x, y in ((sx - c, sy), (-sx + c, sy), (-sx, sy - c), (-sx, -sy + c), (-sx + c, -sy), (sx - c, -sy), (sx, -sy + c), (sx, sy - c))]
    def body(L, col=1):   # an outline with cut corners, lofted
        vs = [(x, y, z) for sx, sy, c, z in L for x, y in ring(sx, sy, c)]; fs = [(j * 8 + i, j * 8 + (i + 1) % 8, j * 8 + 8 + (i + 1) % 8, j * 8 + 8 + i) for j in range(len(L) - 1) for i in range(8)]; S(col, mesh(p, vs, fs, STONE, MATTE, True, None, True, .4))
    body([(.975, .335, .04, .03), (.985, .345, .04, .045), (.985, .345, .04, .085), (.955, .315, .04, .115), (.94, .30, .04, .125), (.95, .31, .04, .52), (.96, .32, .04, .54), (1.0, .36, .045, .555), (1.005, .365, .045, .575), (1.005, .365, .045, .625), (.995, .355, .045, .642), (.92, .28, .03, .645), (.905, .265, .03, .63), (.9, .26, .03, .55)])
    for x in (-.82, .82): [S(.9, box(p, .2, .16, .05, x, y, .025, STONE, MATTE, .01)) for y in (-.22, .22)]
    for s in (1, -1):   # three framed panels on each long side with a shell in the middle one
        for c in (-.61, 0, .61):
            M = on(c, s * .306, .32, s); w, h = .265, .15
            for a, b, x, z in ((2 * w, .022, 0, h), (2 * w, .022, 0, -h), (.022, 2 * h, w, 0), (.022, 2 * h, -w, 0)): o = box(p, a, .02, b, x, .002, z, STONE, MATTE, .005); o.data.transform(M)
            if c == 0:
                for j in range(7): a = PI * (.08 + .84 * j / 6); bar(p, [(0, .002, -.07), (math.cos(a) * .1, .016, -.05 + math.sin(a) * .1), (math.cos(a) * .125, .008, -.05 + math.sin(a) * .13)], [.008, .02, .012], W, MATTE, 5, True, M)
                ball(p, *(M @ Vector((0, .006, -.075))), .03, .014, .02, W, MATTE, 7, 4)
            else: flat(p, [(-.09, 0), (0, -.05), (.09, 0), (0, .05)], M @ T(0, .006, 0), W, MATTE, .016)
    return p


def boxplanter():
    p = Prop("d_boxplanter"); S, F = Soup(), Soup()
    vs = [(x, y, .618 + .022 * math.sin(x * 9) * math.cos(y * 14) + (.02 if abs(y) < .2 else 0)) for x in [-.9 + i * .18 for i in range(11)] for y in (-.262, -.12, .02, .14, .262)]; o = mesh(p, vs, [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1) for i in range(10) for j in range(4)], 0x4a3424, MATTE, True, None, True); soil(p, 4, [(u(-.85, .85), u(-.22, .22)) for _ in range(14)], .645)
    # from the left: tulips, daisies, a clipped ball with a robin, marigolds, lavender. White alyssum foams along both edges
    for i in range(11): x, y = -.78 + .11 * (i % 4) + u(-.02, .02), -.16 + .13 * (i // 4) + u(-.02, .02); tulip(F, x, y, .635, u(.27, .38), (0xe0392f, 0xffc62e, 0xff7fa8, 0xe0392f)[i % 4], .036)
    for i in range(15):
        a = i * 2.4; r = .036 * math.sqrt(i) * 1.15; x, y = -.3 + math.cos(a) * r * 1.05, math.sin(a) * r * 1.4; h = u(.16, .27); S.stem((x, y, .63), (x, y, .63 + h)); S.leaf((x, y, .64), a, .11, .04, .09, .02, GREENS[i % 5]); S.leaf((x, y, .66), a + 2.5, .1, .035, .1, .02, GREENS[(i + 2) % 5])
        F.bloom((x, y, .63 + h), .046, 9, (0xfaf6ec, 0xfaf6ec, 0xf7b8d0)[i % 3], 0xffc21f, .12, R(u(-.35, .35), "X") @ R(u(-.35, .35), "Y"))
    R0 = .185; C = Vector((.08, 0, .82)); o = ball(p, *C, R0 * .93, R0 * .93, R0 * .93, 0x2f5528, LEAF, 10, 7)
    for i in range(105):   # the ball: small leaves all over, lighter on top
        z = 1 - 2 * (i + .5) / 105; a = i * 2.39996; r = math.sqrt(1 - z * z); d = Vector((math.cos(a) * r, math.sin(a) * r, z))
        if z < -.72: continue
        s = Vector((-math.sin(a), math.cos(a), 0)); v = d.cross(s); q = C + d * R0 * .95; g = mix(GREENS[i % 5], 0x9cc860, .3 * max(0, z)); ln = .05; S.add([q - s * .014, q + v * ln * .5 + d * .02 - s * .02, q + v * ln + d * .035, q + v * ln * .5 + d * .02 + s * .02], [mul(g, .6), g, mix(g, W, .12), g], [(0, 1, 2, 3)], False)
    bar(p, [(.08, 0, .62), (.08, 0, .68)], .02, 0x6a4a2c, WOOD, 6, False)
    for i in range(14):
        x, y = .42 + .085 * (i % 4) + u(-.02, .02), -.15 + .1 * (i // 4) + u(-.02, .02); z = u(.76, .82); [S.leaf((x, y, .64), i + k * 1.57, .12, .055, .1, .02, GREENS[(i + k) % 4]) for k in range(4)]; F.bloom((x, y, z), .05, 8, (0xff8a1f, 0xffb52e, 0xf2641c)[i % 3], 0xa84a0c, .4, None, 2)
    for i in range(12): a = i * 2.4; r = .033 * math.sqrt(i); spike(F, .8 + math.cos(a) * r * .8, math.sin(a) * r * 1.6, .635, u(.3, .46), (0x8a63d6, 0x7450c4, 0xa07ae0)[i % 3])
    for i in range(12): a = i / 12 * TAU; S.leaf((.8, 0, .635), a, .16, .02, .16, .02, 0x8aa87a)
    for s in (-1, 1):
        for i in range(17):
            x = -.88 + i * .11 + u(-.025, .025); y = s * u(.215, .245); [S.leaf((x, y, .635), s * PI / 2 + (k - .5) * 1.2, .1, .045, .045, .05, GREENS[(i + k) % 5]) for k in range(2)]
            for k in range(2): F.bloom((x + u(-.03, .03), y + s * u(.0, .06), .69 + .015 * k), .024, 5, (0xfaf8f2, 0xfaf8f2, 0xd9c4f4)[i % 3], 0xffe27a, .15)
        for i in range(5):   # and ivy down the stone
            x = -.75 + .37 * i + u(-.06, .06); ln = u(.12, .36)
            for j in range(8): t = j / 7; S.leaf((x + .035 * math.sin(j * 1.7), s * (.3 + .075 * min(1, t * 4)), .66 - ln * max(0, t - .15)), s * PI / 2 + (1 if j % 2 else -1) * u(.4, 1.1), .078, .068, .02, .045, GREENS[(i + j) % 4])
    S.done(p, LEAF); F.done(p, CLOTH)
    # a robin on the ball, bees at work, a label from the gardener
    M = T(.08, .02, 1.0) @ R(.5, "Z"); q = lambda *a: ball(p, *a).data.transform(M); o = ball(p, 0, 0, .045, .034, .048, .038, 0x8a6a4c, FUR, 8, 6); o.data.transform(M); I = M.inverted(); p.paint(o, lambda v, n: rgb(0xe8632a) if (I @ v).y > .012 and (I @ v).z < .066 else mix(0xf0e6d6, 0x8a6a4c, n.z + .6)); q(0, .03, .088, .025, .026, .024, 0x8a6a4c, FUR, 8, 5); q(0, .042, .08, .02, .018, .019, 0xe8632a, FUR, 7, 4); [q(s * .018, .046, .094, .0042, .0042, .0048, BLACK, WET, 5, 3) for s in (-1, 1)]; bar(p, [(0, .054, .088), (0, .072, .086)], [.006, 0], 0x3a3026, PLAST, 4, False, M); bar(p, [(0, -.04, .05), (0, -.085, .062)], [.012, .016], 0x6a4e36, FUR, 4, True, M, .35)
    bee(p, -.3, .1, .97, 1.25, .5); bee(p, .52, -.1, .9, 1.25, 2.2); M = T(-.52, .235, .63) @ R(-.1, "Y"); bar(p, [(0, 0, 0), (0, 0, .12)], .005, 0xc9a26a, WOOD, 4, True, M); flat(p, [(-.08, .11), (.08, .11), (.08, .17), (-.08, .17)], M @ T(0, .006, 0), 0xf3e2b8, WOOD, .01); text(p, "PLEASE LOOK", .022, M @ T(0, .0115, .14), 0x7a3f1c, MATTE); return p


# ------------------------------------------------------------------ crates of fruit
def fruit(p, c, r, col, kind, seed):
    q = random.Random(seed); M = T(*c) @ R(q.random() * 6, "Z") @ R(q.uniform(-.35, .35), "X"); f = q.uniform(.9, 1.08)
    if kind == "orange": o = ball(p, 0, 0, 0, r, r, r * .94, col, PLAST, 8, 5); o.data.transform(M); p.paint(o, lambda v, n: mix(mul(col, .72 * f), mul(col, 1.05 * f), n.z * .5 + .6)); o = rev(p, [(.007, r * .92), (.004, r * .97), (0, r * .98)], 0x4c7a3a, MATTE, 5); o.data.transform(M)
    else: o = rev(p, [(0, -.72 * r), (.55 * r, -.9 * r), (.96 * r, -.3 * r), (r * 1.02, .22 * r), (.68 * r, .82 * r), (.22 * r, .8 * r), (0, .58 * r)], col, WET, 8, None, sharp=None); o.data.transform(M); y = q.random() * 6; p.paint(o, lambda v, n: mix(mul(col, .8 * f), 0xe8c23a, max(0, math.sin(math.atan2(n.y, n.x) + y) * .75 - .15))); bar(p, [(0, 0, r * .6), (.006, 0, r * 1.12)], .0035, 0x5a3a1c, WOOD, 3, True, M)


def crates():
    p = Prop("d_crates"); WD = (0xa87c4e, 0x8d6238, 0x9b6f43, 0xb58a5a)
    def crate(x, y, z, a, tag, tc):
        M = T(x, y, z) @ R(a, "Z"); b = lambda sx, sy, sz, px, py, pz, c, bv=0, t=0: box(p, sx, sy, sz, px, py, pz, c, WOOD, bv, R(t, "X") if t else None).data.transform(M)
        for s in (-1, 1):
            for j in range(3): b(.6, .014, .078, 0, s * .2, .052 + j * .095, WD[(j + (s > 0)) % 4]); b(.014, .386, .078 if j < 2 else .05, s * .293, 0, .052 + j * .095 + (0 if j < 2 else .014), WD[(j + 1 + (s > 0)) % 4]); [bolt(p, 0, 0, 0, .0055, STEEL, M @ T(e * .27, s * .207, .052 + j * .095 + h) @ (FWD if s > 0 else BACK), 4) for e in (-1, 1) for h in (-.02, .02)]
            [b(.036, .036, .295, s * .268, t * .174, .1475, WD[1]) for t in (-1, 1)]
        for j in range(4): b(.58, .085, .012, 0, -.144 + j * .096, .012, WD[j], 0)
        if tag: N = M @ T(-.05, .2095, .15) @ R(.06, "Y"); flat(p, [(-.12, -.05), (.12, -.05), (.12, .05), (-.12, .05)], N, tc, MATTE, .005); text(p, tag, .058, N @ T(0, .003, 0), 0x2a2420, MATTE)
        return M
    M = crate(-.33, 0, 0, .05, None, 0); M = crate(.34, .03, 0, -.08, "3 for 2", 0xfff0b8)
    for i in range(5):   # oranges, stacked properly
        for j in range(3): fruit(p, M @ Vector((-.22 + i * .11, -.115 + j * .115, .225)), .055, 0xf08a24, "orange", i * 3 + j)
    for i in range(4):
        for j in range(2): fruit(p, M @ Vector((-.165 + i * .11, -.058 + j * .115, .298)), .054, 0xf0922c, "orange", 40 + i * 3 + j)
    S = Soup(); q = M @ Vector((-.165, .06, .35)); [S.leaf(q, a, .08, .04, .02, .02, 0x4c8a3a) for a in (.4, 2.4)]
    for a, b in ((-.26, .15), (.27, -.12), (.26, .16)): c = M @ Vector((a, b, .245)); [S.leaf(c, k * 1.5 + a, .09, .045, .03, .03, GREENS[k % 5]) for k in range(4)]
    M = crate(-.30, 0, .30, .12, "APPLES", 0xd8f0c8)
    o = mesh(p, [M @ Vector((-.28 + i * .07, y, .2 + (.03 if abs(y) > .1 else 0) + .012 * ((i * 7) % 3))) for i in range(9) for y in (-.185, 0, .185)], [(i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j) for i in range(8) for j in range(2)], 0x9a86c8, MATTE, False, None, True)
    for i in range(5):
        for j in range(3):
            if (i, j) != (4, 2): fruit(p, M @ Vector((-.215 + i * .108, -.115 + j * .115, .25 + .004 * (i % 2))), .054, (0xc8322a, 0xd8402e, 0x9cc04a)[(i + j) % 3 if j else 0], "apple", 80 + i * 3 + j)
    c = M @ Vector((-.1, .05, .335)); fruit(p, c, .052, 0xc8322a, "apple", 200); o = M @ Vector((.12, .0, .333)); fruit(p, o, .052, 0xd8402e, "apple", 203)
    W0 = M @ Vector((.245, .125, .27)); bar(p, curve([W0, W0 + Vector((.02, .03, .05)), W0 + Vector((.06, .05, .055)), W0 + Vector((.1, .045, .025))], 2), [.012, .014, .014, .014, .013, .012, .009], 0x9ed05a, WET, 6); [ball(p, *(W0 + Vector((.1, .045 + s * .008, .036))), .005, .005, .005, BLACK, WET, 4, 3) for s in (-1, 1)]   # and who ate the last one
    q = Vector((.33, .3, .045)); fruit(p, q, .05, 0xf08a24, "orange", 77); S.done(p, LEAF); return p


# ------------------------------------------------------------------ the cabinet nobody has a key for
def cabinet():
    p = Prop("d_cabinet"); G, D = 0x7d9084, 0x55645b
    o = loft(p, [(0, 0, 0, .75, .335), (0, 0, .085, .75, .335), (0, 0, .1, .735, .32)], 0x9a968d, MATTE, 4, a0=PI / 4, sharp=.3, cap=True); p.paint(o, lambda v, n: mix(0x5a6a42, 0x9a968d, v.z / .07))
    A = lambda *a, b=0: box(p, *a, b); o = loft(p, [(0, 0, .1, .692, .283), (0, 0, .35, .692, .283), (0, 0, 1.35, .692, .283)], G, PAINT, 4, a0=PI / 4, sharp=.3); dirt(p, o, G, .05, .55, .62)
    vs = [(x, y, z) for x in (-.525, .525) for y, z in ((-.24, 1.345), (.245, 1.345), (.245, 1.375), (0, 1.415), (-.24, 1.39))]; mesh(p, vs, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(j, 5 + j, 5 + (j + 1) % 5, (j + 1) % 5) for j in range(5)], G, PAINT, False, None, True); box(p, 1.0, .43, .02, 0, 0, 1.335, D, PAINT)
    for s in (-1, 1):
        c = s * .24; o = box(p, .455, .02, 1.16, c, .206, .73, mul(G, 1.06), PAINT, .006); dirt(p, o, mul(G, 1.06), .05, .55, .68)
        for a, b, w, h in ((c, 1.12, .33, .19), (c, .27, .33, .13)):   # louvres: slats that lean out over the dark
            flat(p, [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], on(a, .2168, b), 0x23292a, MATTE); n = int(h / .032)
            for j in range(n): z = b - h / 2 + (j + .7) * h / n; mesh(p, [(a - w / 2, .217, z + .012), (a + w / 2, .217, z + .012), (a + w / 2, .235, z - .011), (a - w / 2, .235, z - .011), (a + w / 2, .217, z - .013), (a - w / 2, .217, z - .013)], [(3, 2, 1, 0), (5, 4, 2, 3)], mul(G, 1.1), PAINT, False, None, False)
        for z in (.25, .72, 1.2): bar(p, [(s * .47, .222, z - .045), (s * .47, .222, z + .045)], .011, D, METAL, 6); [bolt(p, 0, 0, 0, .006, STEEL, T(s * .445, .216, z + q) @ FWD, 4) for q in (-.025, .025)]
        for j in range(3): flat(p, [(-.12, -.008), (.12, -.008), (.12, .008), (-.12, .008)], T(s * .4965, 0, 1.2 - j * .04) @ R(-s * PI / 2, "Z"), 0x23292a, MATTE)
    box(p, .024, .03, .2, .035, .226, .74, STEEL, METAL, .006); bar(p, [(.035, .24, .8), (.035, .262, .79), (.035, .262, .7), (.035, .24, .69)], .008, CHROME, METAL, 6)
    bar(p, [(-.005 + math.cos(t) * .018, .243, .655 + math.sin(t) * .028) for t in [i / 6 * PI for i in range(7)]], .005, CHROME, METAL, 5); box(p, .055, .024, .045, -.005, .243, .632, GOLD, METAL, .006); flat(p, [(-.003, -.01), (.003, -.01), (.003, .006), (-.003, .006)], on(-.005, .2558, .632), BLACK, MATTE)
    # the plate: a bolt of lightning, and a surprised person
    M = on(-.24, .2175, .88); flat(p, [(0, .1), (-.1, -.07), (.1, -.07)], M, 0x1d1f22, PLAST, .006); flat(p, [(0, .08), (-.082, -.06), (.082, -.06)], M @ T(0, .0035, 0), 0xffc21f, PLAST); flat(p, [(.014, .05), (-.028, -.004), (-.004, -.004), (-.016, -.05), (.028, .008), (.004, .008)], M @ T(0, .0045, 0), 0x1d1f22, PLAST)
    # paper: a concert, a missing sock, a layer torn off
    M = on(.235, .2175, .72) @ R(.05, "Y"); flat(p, [(-.115, -.15), (.115, -.15), (.115, .11), (.08, .15), (-.115, .15)], M, 0xff8fae, MATTE); text(p, "GEESE", .066, M @ T(0, .001, .095), 0x3a1d5a, MATTE); text(p, "LIVE!", .08, M @ T(0, .001, .03), W, MATTE); flat(p, [(-.05, -.02), (-.02, -.045), (.035, -.045), (.06, -.015), (.025, .0), (-.01, .0), (-.022, .02), (-.03, .05), (-.05, .055), (-.056, .035), (-.046, .015)], M @ T(0, .001, -.075) @ Matrix.Scale(1.2, 4), 0x3a1d5a, MATTE); mesh(p, [M @ Vector(v) for v in ((.115, .0, .11), (.08, .0, .15), (.075, .03, .1))] * 2, [(0, 1, 2), (5, 4, 3)], 0xf4efe2, MATTE, False, None, False)
    M = on(.12, .2172, .5) @ R(-.12, "Y"); flat(p, [(-.08, -.09), (-.02, -.075), (.03, -.095), (.08, -.08), (.08, .09), (-.08, .09)], M, 0xe9e2cc, MATTE); [flat(p, [(-.06, 0), (.06 - .02 * (j % 2), 0), (.06 - .02 * (j % 2), .008), (-.06, .008)], M @ T(0, .001, .06 - j * .026), 0x8a857a, MATTE) for j in range(5)]; sticker(p, on(-.36, .2172, .6), .045, 0x8fd6f2); sticker(p, on(-.27, .2172, .52), .035, 0xffd23f, False); flat(p, heart(.02), on(-.27, .2182, .52), 0xe8452e, PLAST)
    # painted on the back by somebody with talent: a wave and a sun
    M = on(0, -.2015, .72, -1); flat(p, [(-.47, -.52), (.47, -.52), (.47, .52), (-.47, .52)], M, 0xffd9a0, PLAST); flat(p, circle(.15, 16), M @ T(.2, .001, .24), 0xff8a4a, PLAST)
    for i, (z, c) in enumerate(((.05, 0x5fb8d8), (-.13, 0x2f86c0), (-.3, 0x235a9a))): flat(p, [(-.47, -.52), (.47, -.52)] + [(.47 - j * .094, z + .055 * math.sin(j * 1.35 + i * 1.6)) for j in range(11)], M @ T(0, .002 + i * .001, 0), c, PLAST)
    flat(p, [(-.09, 0), (.09, 0), (.065, -.045), (-.065, -.045)], M @ T(-.18, .0025, .115), 0xf6f1e4, PLAST); flat(p, [(-.005, .01), (-.005, .16), (.085, .02)], M @ T(-.18, .0025, .115), 0xd8452e, PLAST)
    # a pipe up its side, weeds at its feet, a coffee on its head
    bar(p, [(.51, -.1, .1), (.51, -.1, 1.0), (.49, -.1, 1.04)], .022, D, METAL, 7); [box(p, .012, .07, .025, .5, -.1, z, STEEL, METAL) for z in (.35, .8)]; S = Soup()
    for x, y in ((-.5, .24), (.42, .25), (.53, .1), (-.53, -.1)): [S.leaf((x, y, 0), k * 1.1, u(.06, .1), .02, u(.12, .22), .03, 0x5f8f3c) for k in range(6)]
    S.done(p, LEAF); cup(p, T(.3, -.02, 1.405)); [flat(p, [(-.04, 0), (0, -.02), (.045, 0), (0, .02)], T(x, y, 1.418 - abs(y) * .16) @ R(a, "Z") @ R(PI / 2, "X"), c, LEAF) for x, y, a, c in ((-.3, .05, .5, 0xd98a2e), (-.12, -.06, 2.0, 0xc2562a), (.05, .08, 1.1, 0xe0b03a))]; return p


# ------------------------------------------------------------------ ironwork of the road
def manhole():
    """0.4 m round, lies in its lane: a worn frame, a ring of letters, a goose in the middle, studs that shine where tyres pass."""
    p = Prop("manhole"); C, L, K = 0x4d5056, 0x868a90, 0x17181b
    rev(p, [(.415, -.03), (.415, .005), (.405, .009), (.362, .009), (.358, .004)], C, MATTE, 32, sharp=.5); rev(p, [(.36, .0015), (.342, .0015)], K, MATTE, 32); rev(p, [(.344, .002), (.341, .0075), (.0, .0075)], C, MATTE, 32, sharp=.5)
    for r0, r1 in ((.332, .322), (.222, .212)): rev(p, [(r0, .0076), (r0 - .002, .011), (r1 + .002, .011), (r1, .0076)], L, MATTE, 32, sharp=.6)
    for i, ch in enumerate("CITY FUN TIME * UNDERGROUND * "):
        if ch != " ": a = -i / 30 * TAU + PI / 2; o = text(p, ch, .062, T(math.cos(a) * .271, math.sin(a) * .271, .0095) @ R(a + PI / 2, "Z") @ R(PI / 2, "X"), L, MATTE)
    n = 0
    for i in range(-4, 5):
        for j in range(-4, 5):
            x, y = i * .043 + (.0215 if j % 2 else 0), j * .038
            if .13 < math.hypot(x, y) < .197: loft(p, [(x, y, .0076, .013, .013), (x, y, .012, .008, .008), (x, y, .012, 0, 0)], L, MATTE, 4, sharp=.4)
    G = [(-.05, -.03), (-.02, -.05), (.04, -.05), (.075, -.015), (.03, .0), (-.005, .0), (-.018, .03), (-.024, .07), (-.045, .08), (-.06, .068), (-.086, .056), (-.056, .048), (-.05, .02), (-.058, -.005)]; flat(p, [(x * 1.25, z * 1.25 - .01) for x, z in G], T(0, 0, .0105) @ R(PI / 2, "X"), L, MATTE, .006)
    for s in (-1, 1): flat(p, [(-.022, -.009), (.022, -.009), (.022, .009), (-.022, .009)], T(s * .165, 0, .0082) @ R(PI / 2, "X"), K, MATTE)
    return p


def shaft(p, outline, deep, silt=True):
    """The hole itself: walls that go dark, a glint of water; faces look inwards. Never lit from outside: colours carry the depth."""
    n = len(outline); zs = (0, -.05, -.16, -deep); vs = [(x, y, z) for z in zs for x, y in outline]; fs = []
    ccw = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1])) > 0
    for j in range(len(zs) - 1):
        for i in range(n): f = (j * n + i, j * n + n + i, j * n + n + (i + 1) % n, j * n + (i + 1) % n); fs.append(f if ccw else f[::-1])
    o = mesh(p, vs, fs, 0x5a5650, MATTE, False, None, False); p.paint(o, lambda v, m: mix(0x050607, 0x6b665e, max(0, 1 + v.z / .2) ** 1.6)); bot = [(x, y, -deep) for x, y in outline]; mesh(p, bot, [tuple(range(n)) if ccw else tuple(reversed(range(n)))], 0x0a1014, WET, False, None, False)
    cx, cy = sum(x for x, _ in outline) / n, sum(y for _, y in outline) / n; g = [(cx + (x - cx) * .5 + .05, cy + (y - cy) * .35, -deep + .004) for x, y in outline]; mesh(p, g, [tuple(range(n)) if ccw else tuple(reversed(range(n)))], 0x33505a, WET, False, None, False)


def slab(p, sx, sy, x, y, z0, z1, col, k, b=.004, rot=0):
    """A bar: top and four sides, no bottom."""
    M = T(x, y, 0) @ R(rot, "Z"); vs = [(a * (sx - 2 * e) / 2, c * (sy - 2 * e) / 2, z) for z, e in ((z0, 0), (z1 - b, 0), (z1, b)) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; fs = [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for j in range(2) for i in range(4)] + [(8, 9, 10, 11)]
    o = mesh(p, vs, fs, col, k, False, M, False); c = rgb(col); return p.paint(o, lambda v, m: mix(mul(c, .28), mix(c, 0xa8adb3, .35 * (m.z > .5)), 1 + v.z / .06) if v.z < 0 else mix(c, 0xa8adb3, .3 * (m.z > .5)))


def litter(p, spots):
    """Fallen leaves that got stuck."""
    for i, (x, y, a, c) in enumerate(spots):
        S = Soup(); M = T(x, y, .021) @ R(a, "Z") @ Matrix.Scale(.72 + .2 * (i % 3), 4); L = [(-.045, 0, .002), (-.022, -.017, .008), (.006, -.021, .010), (.046, 0, .004), (.006, .021, .012), (-.022, .017, .009)]
        S.add([M @ Vector(v) for v in L + [(0, 0, .002)]], [mul(c, .7), mul(c, .9), c, mul(c, 1.1), c, mul(c, .9), mul(c, .62)], [(j, (j + 1) % 6, 6) for j in range(6)]); S.rod(M @ Vector((-.045, 0, .002)), M @ Vector((-.066, .006, .002)), .0016, 0x6a4a2a); S.done(p, LEAF)


def frame(p, x0, x1, y0, y1, w, col):
    """The iron frame round an opening, set in a collar of concrete that slopes to the road."""
    for a, b, c, d in ((x0 - w, x1 + w, y0 - w, y0), (x0 - w, x1 + w, y1, y1 + w), (x0 - w, x0, y0, y1), (x1, x1 + w, y0, y1)): slab(p, b - a, d - c, (a + b) / 2, (c + d) / 2, -.05, .016, col, MATTE, .004)
    t = .055; X0, X1, Y0, Y1 = x0 - w, x1 + w, y0 - w, y1 + w; q = [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)]; e = [(X0 - t, Y0 - t), (X1 + t, Y0 - t), (X1 + t, Y1), (X0 - t, Y1)]; o = mesh(p, [(x, y, .013) for x, y in q] + [(x, y, -.006) for x, y in e], [(4, 5, 1, 0), (5, 6, 2, 1), (7, 4, 0, 3)], 0x77756f, MATTE, False, None, False); p.paint(o, lambda v, m: mix(0x4c4c4c, 0x8d8a82, (v.z + .006) / .019))


def mouth(p, w):
    """The opening in the kerb: 7 cm of darkness behind two posts, under a cast-iron lid that lies on the kerb stone (whose top is
    8.4 cm over the gutter here). y = 0 is the stone's face, +y goes in under the pavement."""
    H, z1 = w / 2, .068; o = mesh(p, [(x, -.004, z) for x, z in ((-H, 0), (H, 0), (H, .022), (H, z1), (-H, z1), (-H, .022))], [(0, 1, 2, 5), (5, 2, 3, 4)], W, MATTE, False, None, False); p.paint(o, lambda v, m: rgb(0x57534c if v.z < .001 else 0x08090b))
    C = 0x4a5058; L = [(-.004, z1), (-.024, z1 + .003), (-.03, z1 + .010), (-.024, z1 + .022), (.0, z1 + .028), (.205, z1 + .028), (.215, z1 + .018)]; X = H + .035; vs = [(x, y, z) for x in (-X, X) for y, z in L]; n = len(L)
    o = mesh(p, vs, [(j, n + j, n + j + 1, j + 1) for j in range(n - 1)] + [tuple(range(n)), tuple(reversed(range(n, 2 * n)))], C, MATTE, True, None, True, .5); p.paint(o, lambda v, m: mix(0x33383f, mix(C, 0xa8adb3, .32), (v.z - z1) / .024))
    for s in (-1, 1): slab(p, .035, .026, s * (H + .0175), -.010, -.02, z1 + .004, C, MATTE, .003); slab(p, .02, .014, s * w / 6, -.010, -.005, z1 + .004, C, MATTE, .002)
    U = lambda x, y: T(x, y, z1 + .0285) @ R(PI, "Z") @ R(PI / 2, "X"); K = 0x8f959c   # raised on the lid, to be read from the road: who lives below
    text(p, "FISH LIVE HERE" if w > .6 else "FISH HOME", .058, U(.075 if w > .6 else .07, .09), K, MATTE); F = [(-.055, 0), (-.02, .026), (.02, .022), (.045, .004), (.07, .026), (.066, 0), (.07, -.026), (.045, -.004), (.02, -.022), (-.02, -.026)]; flat(p, F, U(-H + .05 if w > .6 else -H + .045, .09), K, MATTE)
    for x in (-X + .03, X - .03): bolt(p, x, .175, z1 + .028, .012, STEEL)


def drain0():
    """Long slots across the wheel, iron with a shine, and a mouth in the kerb."""
    p = Prop("drain0"); C = 0x4d525a; x0, x1, y0, y1 = -.36, .36, -.46, -.10; shaft(p, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], .42); frame(p, x0, x1, y0, y1, .04, C); n = 9
    for i in range(1, n): slab(p, .036, y1 - y0, x0 + (x1 - x0) * i / n, (y0 + y1) / 2, -.045, .0145, C, MATTE, .005)
    slab(p, x1 - x0, .03, 0, (y0 + y1) / 2, -.05, .0125, mul(C, .85), MATTE, .004); mouth(p, .74); litter(p, ((-.2, -.36, .6, 0xd98a2e), (-.27, -.16, 2.2, 0xc2562a), (.3, -.5, 4.0, 0xe0b03a))); [bolt(p, x, y, .016, .012, STEEL) for x in (-.38, .38) for y in (-.44, -.12)]; return p


def drain1():
    """Waves, so a bicycle never falls in."""
    p = Prop("drain1"); C = 0x565047; x0, x1, y0, y1 = -.34, .34, -.47, -.09; shaft(p, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], .42); frame(p, x0, x1, y0, y1, .045, C); n, m = 7, 9
    for i in range(1, n):   # a bar that snakes from the kerb to the road
        c = x0 + (x1 - x0) * i / n; L = [(c + .02 * math.sin(j / (m - 1) * TAU), y0 + (y1 - y0) * j / (m - 1)) for j in range(m)]; vs, w = [], .02
        for x, y in L: vs += [(x - w, y, -.045), (x - w, y, .0105), (x - w + .004, y, .0145), (x + w - .004, y, .0145), (x + w, y, .0105), (x + w, y, -.045)]
        o = mesh(p, vs, [(j * 6 + k, j * 6 + 6 + k, j * 6 + 7 + k, j * 6 + 1 + k) for j in range(m - 1) for k in range(5)], C, MATTE, True, None, False, .5)
        if o.data.polygons[2].normal.z < 0: o.data.flip_normals()
        p.paint(o, lambda v, q: mix(mul(C, .28), C, 1 + v.z / .05) if v.z < 0 else mix(C, 0xb0aaa0, .35))
    mouth(p, .7); litter(p, ((.17, -.2, 1.0, 0xe0b03a), (.26, -.33, 3.0, 0xb84a26), (-.38, -.52, .2, 0xd98a2e))); ball(p, -.14, -.3, .022, .026, .02, .004, GOLD, MATTE, 8, 3); return p


def drain2():
    """The old round one."""
    p = Prop("drain2"); C = 0x4f555c; cy, r = -.30, .19; n = 20; ring = [(math.cos(i / n * TAU) * r, cy + math.sin(i / n * TAU) * r) for i in range(n)]; shaft(p, ring, .42); I = T(0, cy, 0)
    o = rev(p, [(r + .057, 0), (r + .057, .011), (r + .052, .016), (r + .005, .016), (r, .012), (r, -.05)], C, MATTE, 24, I, sharp=.5); p.paint(o, lambda v, m: mix(mul(C, .3), mix(C, 0xa8adb3, .3 * (m.z > .5)), 1 + min(0, v.z) / .05)); o = rev(p, [(r + .1, -.005), (r + .055, .012)], 0x77756f, MATTE, 24, I); p.paint(o, lambda v, m: mix(0x4c4c4c, 0x8d8a82, (v.z + .005) / .017))
    for i in range(8): a = i / 8 * TAU; slab(p, r - .045, .026, math.cos(a) * (r + .045) / 2, cy + math.sin(a) * (r + .045) / 2, -.045, .0135, C, MATTE, .004, a)
    o = rev(p, [(.046, -.045), (.05, .008), (.046, .014), (.03, .0145), (.026, .009), (0, .009)], C, MATTE, 12, I, sharp=.5); o = rev(p, [(.132, -.045), (.132, .01), (.128, .0135), (.112, .0135), (.108, .01), (.108, -.045)], C, MATTE, 20, I, sharp=.5); p.paint(o, lambda v, m: mix(mul(C, .28), mix(C, 0xa8adb3, .3), 1 + min(0, v.z) / .05))
    mouth(p, .56); litter(p, ((.1, -.42, .9, 0xc2562a), (-.16, -.24, 2.6, 0xe0b03a), (.3, -.2, 5.0, 0x8a9a3a))); return p


PIECES = {"lamp": (lamp,), "bench": (bench,), "hydrant": (hydrant,), "bin": (bin_,), "box": (mailbox,), "planter": (pot, plants), "bags": (bags,), "bikes": (bikes,), "news": (news,), "aframe": (aframe,), "meter": (meter,), "bollards": (bollards,),
          "barrier": (barrier,), "boxplanter": (boxplanter_a, boxplanter), "crates": (crates,), "cabinet": (cabinet,), "manhole": (manhole,), "drain0": (drain0,), "drain1": (drain1,), "drain2": (drain2,)}
FLAT = ("manhole", "drain0", "drain1", "drain2")   # these carry their own shade: no occlusion baked in


def main():
    want = sys.argv[sys.argv.index("--") + 1].split(",") if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else None
    bpy.ops.wm.read_factory_settings(use_empty=True); groups = {}
    for k, fs in PIECES.items():
        if want and k not in want: continue
        g = groups[k] = [f().join() for f in fs]; bpy.context.view_layer.update()
        for o in g: v = [q.co for q in o.data.vertices]; print("PIECE", o.name, sum(len(q.vertices) - 2 for q in o.data.polygons), "tris", " ".join("%.2f..%.2f" % (min(c[i] for c in v), max(c[i] for c in v)) for i in range(3)))
    if want: return
    d1.bake([g for k, g in groups.items() if k not in FLAT])
    print("WROTE", glb_pack.write(OUT, {o.name: glb_pack.from_blender(o) for g in groups.values() for o in g}) // 1024, "KB")


if __name__ == "__main__":
    main()
