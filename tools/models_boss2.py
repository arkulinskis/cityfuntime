"""Two of the bosses, modelled (2026-12-31, docs/dev/boss-models.md row b2): Sir Watts-a-Lot, a street lantern turned knight, and Baron
von Bin, a raccoon of standing; the lamp posts of the knight's yard, the Baron's raccoons, bin lids and bags.

    python -I tools/slots.py blender tools/models_boss2.py         writes theme/assets/mod-boss2.glb; then raise PACKS_LATE.boss2 in cft-world.js

A piece s_gr_<n> takes the place of the shape gr_<n> in cft-grudge.js: same size, same origin (limbs hang from their joint), front to +y
(the game's -z). The glowing bulbs and the panes of glass stay coded (materials of their own).
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import *

OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-boss2.glb")
sin, cos, exp = math.sin, math.cos, math.exp
I4 = Matrix.Identity(4)


# ------------------------------------------------------------------ helpers
class Kit(Kit):
    """With parts that the slimmer leaves alone: everything made while `keep` is on (eyes, masks, badges)."""
    keep = False

    def __init__(self, name): super().__init__(name); self.kept = {}

    def obj(self, *a, **k):
        o = super().obj(*a, **k); self.kept[o.name] = self.keep; return o

    def join(self):
        for o, _, _ in self.parts:
            for m in list(o.modifiers):
                with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
            g = o.vertex_groups.new(name="slim"); g.add(range(len(o.data.vertices)), 0.0 if self.kept[o.name] else 1.0, "REPLACE")
        return super().join()


def slim(o, most):
    n = sum(len(f.vertices) - 2 for f in o.data.polygons)
    if n > most:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = most / n; m.vertex_group = "slim"; m.vertex_group_factor = 1
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d")
    print("SLIM", o.name, n, "->", sum(len(f.vertices) - 2 for f in o.data.polygons))


pm.slim = slim


def bump(x, w): return exp(-(x / w) ** 2)


def mixc(a, b, t):
    t = max(0, min(1, t)); return tuple(p + (q - p) * t for p, q in zip(pm.srgb(a) if isinstance(a, int) else a, pm.srgb(b) if isinstance(b, int) else b))


def step(a, b, x):
    t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def along(pts, t):
    """A point of a polyline, t = 0..1 by index."""
    f = t * (len(pts) - 1); i = min(int(f), len(pts) - 2); return Vector(pts[i]).lerp(Vector(pts[i + 1]), f - i)


def skin(p, nu, nv, fn, col, k, close=True, sharp=None, out=None, inv=False):
    """A surface round something: fn(a, v), a = 0 at the front and growing to +x, v = 0..1. Turned so that it looks away from `out` (a point) or its middle."""
    w = nu if close else nu + 1
    vs = [Vector(fn((i / nu) * TAU if close else i / nu, j / nv)) for j in range(nv + 1) for i in range(w)]
    fs = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.normal_update()
    c = Vector(out) if out else sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    if sum(f.normal.dot(f.calc_center_median() - c) * f.calc_area() for f in bm.faces) * (-1 if inv else 1) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); o = p.obj(me, col, k)
    if sharp: me.set_sharp_from_angle(angle=sharp)
    return o


def zones(p, d):
    """Painted places: every part of colour `key` gets its colours from d[key](co)."""
    keys = [(Vector(pm.srgb(h)), f) for h, f in d.items()]
    def paint(co, c, k):
        for q, f in keys:
            if (c - q).length < .004: r = f(co); return pm.srgb(r) if isinstance(r, int) else r
    p.paint = paint


def tuft(p, a, d, L, w, col, bend=(0, 0, -.25), flat=.55, seg=5, k=HAIR):
    """A lock of fur from a, in direction d, bending, thin at its end."""
    a, d, b = Vector(a), Vector(d).normalized(), Vector(bend); pts = [a + d * L * t + b * L * t * t for t in (0, .35, .7, 1)]
    return p.tube(pts, [w, w * 1.02, w * .62, .003], col, k, seg)


def lock(p, a, d, n, L, w, col, bend=(0, 0, .2), k=HAIR):
    """A flat lock of fur lying on a surface that looks to n: many of them overlap."""
    a, d, n, b = Vector(a), Vector(d).normalized(), Vector(n).normalized(), Vector(bend); s = d.cross(n).normalized(); n = s.cross(d); vs = []
    for t, f in ((0, .8), (.4, 1), (.75, .74), (1, .02)):
        c = a + d * L * t + b * L * t * t; vs += [c - s * w * f, c + n * w * .30 * f, c + s * w * f, c - n * w * .25 * f]
    fs = [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for j in range(3) for i in range(4)] + [(12, 13, 14, 15)]
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return p.obj(me, col, k)


def scroll(cx, cz, r0, r1, a0, a1, n=12, y=0):
    """A curl of wrought iron in the x-z plane."""
    return [(cx + cos(a0 + (a1 - a0) * i / n) * (r0 + (r1 - r0) * i / n), y, cz + sin(a0 + (a1 - a0) * i / n) * (r0 + (r1 - r0) * i / n)) for i in range(n + 1)]


def strip(p, pts, r, col, k, seg=6, n=3): return p.tube(smooth(pts, n), r, col, k, seg)


def bushy(p, pts, R, cols, seg=14, rows=3, jag=.05, k=HAIR):
    """A bushy tail: one skirt of fur per ring of colour, each coming out from under the one before; the last is the tip."""
    q = smooth(pts, 6); n = len(cols)
    def frame(t):
        t = max(0, min(1, t)); c = along(q, t); d = (along(q, min(1, t + .03)) - along(q, max(0, t - .03))).normalized(); s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((0, 1, 0))).normalized(); return c, d, s, s.cross(d)
    for i, col in enumerate(cols):
        t0, t1, last = i / n, (i + 1) / n, i == n - 1
        def f(a, v, t0=t0, t1=t1, last=last, i=i):
            t = t0 - .02 + (t1 - t0 + .035) * v; c, d, s, u = frame(t); r = R(min(1, t)) * (.86 + .22 * v)
            if last: r = R(t0) * math.sqrt(max(0, 1 - v * v)) * (1 + .1 * v)
            z = (1 if round(a / TAU * seg) % 2 else -1) * jag * (v if not last else v * (1 - v) * 2)
            return c + (s * cos(a) + u * sin(a)) * r + d * z
        skin(p, seg, rows + (1 if last else 0), f, col, k, True)


def drop(p, x, y, z, r, col=GOLD, k=METAL, seg=8, s=1.0):
    """A turned finial, r wide."""
    return p.lathe([(r * .9, 0), (r, r * .25 * s), (r * .5, r * .5 * s), (r * .55, r * .8 * s), (r * .95, r * 1.4 * s), (r * .7, r * 2.1 * s), (r * .22, r * 2.7 * s), (1e-5, r * 3.3 * s)], col, k, seg, T((x, y, z)), None, 2)


# ------------------------------------------------------------------ Sir Watts-a-Lot
IRON, IRONL, IRONH, IROND, BRASS, BRASSD, REDP = 0x7080a8, 0x94a3c8, 0xbcc8e2, 0x3a4460, 0xf2b52e, 0xc4861c, 0xe8453c
CH = smooth([(0, .455, 1.40), (0, .47, 1.50), (0, .60, 1.72), (0, .735, 2.02), (0, .76, 2.28), (0, .68, 2.52), (0, .50, 2.70), (0, .36, 2.80)], 4)


def chest(a, v, out=0.0):
    c = along(CH, v); r = c.y; fa = abs((a + PI) % TAU - PI)
    r += out + (.050 * bump(fa, .13) * step(.05, .35, v) * (1 - step(.75, 1, v)))           # and a keel
    return (sin(a) * r, cos(a) * r * .84, c.z)


def bolt_shape(p, m, s, col, k, t=.03):
    return p.poly([(x * s, z * s) for x, z in ((-.10, 1), (.42, 1), (.12, .28), (.46, .28), (-.26, -1), (-.04, -.12), (-.42, -.12))], t, m, col, k, .006)


def watts():
    p = Kit("s_gr_watts")
    skin(p, 40, 11, lambda a, v: chest(a, v), IRON, METAL)
    # a belly plate that ends in a point, one at the back too; ribs that fan out above them
    for b in (0, PI):
        top = lambda f: .50 - .20 * abs(f) ** 1.1 + .07 * bump(f, .22)
        pl = lambda u, v, b=b: chest(b + (u - .5) * 2.5, .02 + (top((u - .5) * 2.5) - .02) * v, .012 + .016 * (1 if v > 0 else 0))
        skin(p, 24, 4, pl, IRONL, METAL, False, out=(0, 0, 1.8)); p.tube([Vector(pl(i / 24, 1)) for i in range(25)], .016, BRASS, METAL, 5)
        for i in range(-3, 4):
            if b == 0 and i == 0: continue
            fa = [b + i * (.17 + .13 * t) for t in (0, .33, .66, 1)]; vt = top(i * .17) + .01
            p.tube([chest(a, vt + (.80 - .035 * abs(i) - vt) * t, .004) for a, t in zip(fa, (0, .33, .66, 1))], [.010, .020, .020, .004], IRONH, METAL, 5)
        for i in (-2, -1, 1, 2): c = Vector(pl(.5 + i * .19, .82)); p.bolt(c.x, c.y, c.z, .020, BRASS, R(z=-(b + i * .19 * 2.5)))
    p.keep = True
    # rims: neck, waist, arm holes; the edge of the back plate; rivets
    for v, r, c in ((.0, .030, BRASS), (.955, .026, BRASS), (.17, .016, IRONH)): p.tube([chest(i / 30 * TAU, v, .006) for i in range(31)], r, c, METAL, 5)
    for q in (-1, 1):
        p.tube([chest(q * 1.52, v, .010) for v in [.03 + .8 * i / 10 for i in range(11)]], .017, IRONH, METAL, 5)
        for i in range(5): v = .12 + i * .13; c = Vector(chest(q * 1.40, v, .0)); p.bolt(*c, .024, BRASS, R(z=-q * 1.40))
        strip(p, [chest(q * a, v, .016) for a, v in ((1.16, .34), (1.20, .50), (1.14, .62), (1.02, .72), (1.0, .84))], .013, BRASS, METAL, 4, 3)
        strip(p, [chest(q * a, v, .016) for a, v in ((1.02, .70), (.86, .72), (.80, .66), (.86, .62), (.91, .655))], [.013] * 8 + [.018], BRASS, METAL, 4, 2)
    # the badge: a bolt in a riveted brass ring
    m = T((0, .655, 2.24)) @ R(.10)
    p.at(m @ R(-PI / 2)); p.lathe([(.235, -.06), (.235, .02), (.215, .045), (.185, .045), (.175, .02), (1e-5, .03)], BRASS, METAL, 20, None, None, .9); p.lathe([(.176, .021), (.12, .036), (1e-5, .042)], 0x263c78, WET, 16, None, None, 2)
    for i in range(8): a = i / 8 * TAU; p.ball(cos(a) * .21, sin(a) * .21, .046, .012, .012, .010, IRONL, METAL, 5, 3)
    p.at(); bolt_shape(p, m @ T((0, .055, 0)), .135, 0xffd84a, PLASTIC, .03)
    p.keep = False
    # belt; its buckle is a light switch
    p.lathe([(.50, 1.33), (.515, 1.345), (.515, 1.455), (.50, 1.47)], 0x7a4a2c, CLOTH, 20, Matrix.Diagonal((1, .86, 1, 1)))
    for i in range(14):
        a = (i + .5) / 14 * TAU
        if abs((a + PI) % TAU - PI) > .4: p.bolt(sin(a) * .513, cos(a) * .441, 1.40, .022, BRASS, R(z=-a))
    p.keep = True; p.box(.25, .05, .25, 0, .452, 1.395, 0xf4efe2, PLASTIC, .02); p.box(.11, .02, .15, 0, .478, 1.395, 0xd8d0bd, PLASTIC, .008); p.box(.075, .05, .075, 0, .495, 1.415, 0xffffff, PLASTIC, .012, R(.5)); [p.bolt(0, .478, 1.395 + s * .095, .012, STEEL) for s in (-1, 1)]
    p.keep = False
    # mail: rows of scales over a dark skirt, plates in front of it
    p.lathe([(.60, .86), (.57, 1.05), (.49, 1.36)], IROND, METAL, 20, Matrix.Diagonal((1, .86, 1, 1)))
    for j in range(4):
        z, r, n = 1.29 - j * .115, .505 + j * .032, 16
        for i in range(n):
            a = (i + .5 * (j % 2)) / n * TAU; m = T((sin(a) * r, cos(a) * r * .86, z)) @ R(z=-a) @ R(.16)
            p.poly([(-.100, .06), (-.100, -.025), (0, -.090), (.100, -.025), (.100, .06)], .026, m, (IRONH, IRONL)[(i + j) % 2], METAL)
    for q in (-1, 1):
        for w, sx, zt in ((.42, .30, 1.33), (1.30, .27, 1.31)):
            for l in range(3):
                a = q * w; R0 = .555 + l * .035
                m = T((sin(a) * R0, cos(a) * R0 * .88, zt - .075 - l * .115)) @ R(z=-a) @ R(.20)
                e = p.cloth(5, 2, lambda u, v, sx=sx, l=l: ((u - .5) * (sx + l * .025), -.10 * (2 * u - 1) ** 2 + .02, .075 - v * (.150 + (.05 * (1 - (2 * u - 1) ** 2) if l == 2 else 0))), (IRON, IRONL, IRON)[l], METAL, -.022, m)
            hem = [m @ Vector(((u - .5) * (sx + .05), -.10 * (2 * u - 1) ** 2 + .025, .075 - .150 - .05 * (1 - (2 * u - 1) ** 2))) for u in [i / 8 for i in range(9)]]; p.tube(hem, .014, BRASS, METAL, 5)
            for s in (-1, 1): p.bolt(*(m @ Vector((s * .10, -.018, .24))), .017, BRASS, R(z=-a))
    # a flex at the back, with its plug: he has pulled himself out of the wall
    strip(p, [(.10, -.42, 1.30), (.14, -.66, 1.18), (.20, -.74, .80), (.10, -.70, .52), (-.06, -.78, .42), (-.12, -.84, .56), (.02, -.86, .66), (.10, -.86, .52), (.10, -.85, .40)], .026, 0x20242f, PLASTIC, 6, 3)
    p.at(T((.10, -.85, .42)) @ R(PI)); p.lathe([(.035, 0), (.05, .03), (.085, .07), (.09, .15), (.07, .165), (1e-5, .165)], 0xf4efe2, PLASTIC, 10); [p.pbox(.012, .03, .09, s * .035, 0, .205, BRASS, METAL) for s in (-1, 1)]; p.at()
    # shoulders: four lames each, a turned finial
    for q in (-1, 1):
        p.at(T((q * .90, 0, 2.60)) @ R(y=q * .42) @ Matrix.Diagonal((1, 1.06, 1, 1)))
        for j in range(4):
            a0, a1 = (.0, .55, .95, 1.32)[j], (.68, 1.08, 1.45, 1.78)[j]; r = .345 + j * .020; n = 4 if j == 0 else 2
            pr = [(max(1e-5, sin(a1 + (a0 - a1) * i / n) * r), cos(a1 + (a0 - a1) * i / n) * r) for i in range(n + 1)]
            p.lathe([(pr[0][0] - .03, pr[0][1] + .002)] + pr, (IRONL, IRON, IRONL, IRON)[j], METAL, 20, None, None, .9)
            p.keep = j in (0, 3)
            if p.keep: p.ring(0, 0, cos(a1) * r, sin(a1) * r + .001, .016, BRASS, METAL, 20, 4)
            p.keep = False
        for j in range(8): a = j / 8 * TAU; p.at(T((q * .90, 0, 2.60)) @ R(y=q * .42) @ R(z=a)); p.bolt(0, sin(1.22) * .385, cos(1.22) * .385, .017, BRASS, R(.35))
        p.at(T((q * .90, 0, 2.60)) @ R(y=q * .42)); drop(p, 0, 0, .335, .065, BRASS, s=1.25)
        for j in range(6): p.at(T((q * .90, 0, 2.60)) @ R(y=q * .42) @ R(z=j / 6 * TAU)); p.tube([(0, sin(t) * .352, cos(t) * .352) for t in (.24, .36, .5, .6)], [.010, .018, .018, .006], IRONH, METAL, 4)
        p.at()
        # brackets that hold the lantern
        s = scroll(q * .50, 2.92, .02, .105, PI / 2 - q * 4.6, PI / 2 - q * .0, 12); p.tube(s + [(q * .36, 0, 3.06), (q * .22, 0, 3.05)], .022, IRONL, METAL, 6)
    # neck and lantern: a six-sided glass house with the flat side in front
    p.lathe([(.36, 2.72), (.37, 2.76), (.30, 2.80), (.29, 2.84), (.25, 2.86), (.245, 2.92), (.30, 2.95), (.36, 2.99), (.52, 3.02)], IRONL, METAL, 18, None, None, .8)
    for z, r in ((2.83, .295), (2.925, .262)): p.ring(0, 0, z, r, .020, BRASS, METAL, 18, 5)
    H = R(z=PI / 6); six = lambda r, i: (sin((i + .5) / 6 * TAU) * r, cos((i + .5) / 6 * TAU) * r)
    def hexa(pr, col, k=METAL, sharp=.5): p.lathe(pr, col, k, 6, I4, None, sharp)
    hexa([(.50, 3.01), (.60, 3.03), (.615, 3.06), (.60, 3.09), (.55, 3.10), (.54, 3.13), (1e-5, 3.13)], IRON); hexa([(.545, 3.128), (.56, 3.14), (.545, 3.155), (.50, 3.156)], BRASS)
    for i in range(6):
        x, y = six(.535, i); p.lathe([(.026, 3.18), (.024, 3.88)], IRON, METAL, 6, T((x, y, 0))); [p.lathe([(.030, z), (.044, z + .02), (.044, z + .05), (.030, z + .07)], BRASS, METAL, 6, T((x, y, 0)), None, 2) for z in (3.13, 3.86)]
        a = i / 6 * TAU; Q = R(z=-a)   # the frame round each pane, its corners filled with little fans
        p.at(Q); ap = .535 * cos(PI / 6)
        for z in (3.165, 3.90): p.pbox(.52, .030, .030, 0, ap, z, IRONL, METAL)
        p.at()
    # roof: curved like a pagoda, with vents, curls at the corners
    hexa([(1e-5, 3.92), (.54, 3.92), (.66, 3.935), (.675, 3.965), (.655, 3.985)], IRON); hexa([(.655, 3.985), (.56, 4.02), (.44, 4.10), (.33, 4.22), (.26, 4.33)], IRONL, METAL, .45); hexa([(.27, 4.32), (.28, 4.35), (.25, 4.36)], BRASS)
    p.lathe([(.18, 4.35), (.18, 4.44), (.25, 4.445), (.255, 4.465), (.16, 4.52), (.07, 4.56), (1e-5, 4.56)], IRON, METAL, 14)
    for i in range(6):
        a = (i + .5) / 6 * TAU; p.at(R(z=-a)); p.tube([(0, .655, 3.99), (0, .56, 4.03), (0, .44, 4.11), (0, .33, 4.23), (0, .265, 4.34)], .020, BRASS, METAL, 5)
        pts = [(0, y, z) for y, _, z in [(.62, 0, 3.97)] + scroll(.73, 4.075, .095, .022, -PI / 2 - .3, PI + .9, 9)]; p.tube(pts, [.024] * 5 + [.020] * 5 + [.028], BRASS, METAL, 5); p.at()
        p.at(R(z=-i / 6 * TAU)); p.box(.055, .012, .055, 0, .177, 4.395, 0x171b26, MATTE, 0); p.ball(0, .60, 3.955, .020, .016, .020, BRASS, METAL, 6, 4); p.at()
    drop(p, 0, 0, 4.54, .075, BRASS, s=.9)
    # the plume: a socket behind the finial, three feathers falling back
    p.lathe([(.035, 0), (.055, .04), (.045, .12), (.06, .15), (1e-5, .15)], BRASS, METAL, 9, T((0, -.11, 4.47)) @ R(.35))
    for yaw, L, c1 in ((-1.0, .80, 0xa81a18), (1.0, .80, 0xa81a18), (-.5, .98, 0xc4261f), (.5, .98, 0xc4261f), (0, 1.14, 0xd9342a)):   # ostrich: narrow arched blades, their edges in locks
        sp = smooth([(0, 0, 0), (0, -.02, .24 * L), (0, -.16, .47 * L), (0, -.42, .56 * L), (0, -.68, .44 * L), (0, -.82, .18 * L), (0, -.78, -.04 * L), (0, -.68, -.10 * L)], 3); p.at(T((0, -.15, 4.58)) @ R(z=yaw)); N = 12
        def blade(u, v, sp=sp, L=L):
            c = along(sp, v); d = (along(sp, min(1, v + .04)) - along(sp, max(0, v - .04))).normalized(); s = Vector((1, 0, 0)); n = s.cross(d); e = 2 * u - 1; j = round(v * N)
            w = .150 * L * math.sin(PI * min(1, .10 + v * .86)) ** .6 * (1 if j % 2 else (.62 if abs(e) > .9 else 1)); return c + s * e * w - n * (-.55 * w * e * e) + d * (.075 * abs(e) * (1 if j % 2 else .2))
        p.cloth(4, N, blade, c1, HAIR, .026)
        p.tube([blade(.5, i / 8) for i in range(9)], [.026 - .0024 * i for i in range(9)], 0xf0907a, HAIR, 4)
        for i in range(1, 5):
            for s in (-1, 1): v = i / 6; lock(p, blade(.5, v), blade(.5 + s * .45, min(1, v + .09)) - blade(.5, v), blade(.5, v) - blade(.5 + s * .5, v) + Vector((0, 0, .1)), .15 * L * sin(PI * min(1, .15 + v * .8)), .030, 0xe8503f if i % 2 else tone(c1, 1.12), bend=(0, 0, -.12))
        p.at()
    return p


def wattsface():
    """His looks: eyes on a bar across the pane, shutters for lids, brass brows, a moustache from the smithy."""
    p = Kit("s_gr_wattsface"); y = .50; p.keep = True
    p.tube([(-.27, .475, 3.50), (0, .49, 3.485), (.27, .475, 3.50)], .016, IRONL, METAL, 6)
    for q in (-1, 1):
        x, z = q * .165, 3.60; p.at(T((x, y, z)))
        p.ball(0, 0, 0, .138, .085, .160, 0xf7f5ee, WET, 14, 8)
        p.ball(-q * .028, .058, -.018, .074, .036, .084, 0x3f8fd6, WET, 12, 6); p.ball(-q * .030, .074, -.020, .046, .026, .056, 0x14131f, WET, 10, 6); p.ball(-q * .030 + .022, .096, .012, .015, .009, .018, 0xffffff, WET, 6, 4)
        p.ring(0, -.012, 0, .143, .016, BRASS, METAL, 18, 4, R(PI / 2), 1, 1.15)
        # the lid: half a shell, tipped towards the nose
        def lidf(u, v):
            a = (u - .5) * PI; b = v * 1.28; r = 1.11; X, Y, Z = sin(a) * cos(b), cos(a) * cos(b), sin(b)
            return (X * .138 * r, Y * .085 * r + .004, (Z + .06 - q * X * -.30) * .160 * r)
        p.cloth(10, 4, lidf, IRONL, METAL, .012); p.tube([tuple(Vector(lidf(i / 12, 0)) + Vector((0, .004, 0))) for i in range(13)], .012, IRON, METAL, 5)
        # brow: a hammered brass bar with a curl at its end
        b = [(-q * .115, .085, .105), (-q * .03, .11, .165), (q * .09, .095, .245), (q * .17, .06, .27), (q * .205, .03, .235), (q * .185, .03, .205), (q * .165, .035, .222)]
        p.tube(smooth(b, 3), [.040, .042, .042, .041, .039, .036, .033, .030, .027, .024, .021, .019, .018, .017, .016, .015, .014, .013, .016], BRASS, METAL, 6)
        p.at()
        # moustache: two curls
        c = [(q * .012, y + .045, 3.385), (q * .085, y + .06, 3.40), (q * .175, y + .045, 3.36), (q * .265, y + .015, 3.315), (q * .345, y - .015, 3.34), (q * .365, y - .025, 3.41), (q * .315, y - .015, 3.445), (q * .275, y - .01, 3.41), (q * .295, y - .01, 3.385)]
        p.keep = False; n = 25; p.tube(smooth(c, 3), [.030 + .024 * sin(PI * min(1, i / 11)) if i < 11 else max(.013, .030 - .0013 * (i - 11)) for i in range(n)], IRON, METAL, 7)
        strip(p, [(q * .04, y + .10, 3.405), (q * .11, y + .108, 3.405), (q * .19, y + .085, 3.365)], [.004, .009, .010, .010, .009, .007, .004], IRONH, METAL, 4)
    p.ball(0, y + .055, 3.455, .050, .052, .062, BRASS, METAL, 10, 7)                                                    # nose: a thumb screw
    p.box(.014, .03, .075, 0, y + .105, 3.455, BRASSD, METAL, .004)
    p.tube(smooth([(-.085, y + .02, 3.275), (-.03, y + .035, 3.262), (.04, y + .035, 3.268), (.10, y + .02, 3.295)], 3), .014, 0x7a2a2a, PLASTIC, 5)
    drop(p, 0, 0, 0, .001); p.parts.pop()
    p.lathe([(1e-5, 0), (.014, .02), (.034, .07), (.040, .11), (.022, .14)], IRON, METAL, 8, T((0, y + .02, 3.115)))     # a small beard
    return p


def plate(p, prof, col, seg=18, sy=1.0, flutes=0, m=I4, amp=.014, nv=10):
    """A piece of tube armour: prof (r, z) from below, fluted at its front."""
    pr = smooth([(0, r, z) for r, z in prof], 3)
    return skin(p, seg, nv, lambda a, v: m @ Vector((sin(a) * (along(pr, v).y + amp * cos(a * flutes) * sin(PI * v) * (1 if flutes else 0)), cos(a) * (along(pr, v).y + amp * cos(a * flutes) * sin(PI * v) * (1 if flutes else 0)) * sy, along(pr, v).z)), col, METAL)


def wleg():
    p = Kit("s_gr_wleg")
    p.ball(0, 0, .0, .185, .185, .19, IRON, METAL, 14, 8)
    plate(p, [(.145, -.44), (.165, -.34), (.185, -.18), (.180, -.02)], IRON, 24, 1.0, 6, nv=5); p.ring(0, 0, -.405, .152, .014, BRASS, METAL, 18, 5); p.ring(0, 0, -.06, .186, .012, IRONH, METAL, 18, 5)
    # knee: a cup with a rib and side wings
    p.ball(0, .035, -.465, .155, .165, .135, IRONL, METAL, 16, 10); p.tube([(0, sin(t) * .172 + .035, -.465 + cos(t) * .143) for t in (.5, .9, 1.3, 1.7, 2.1, 2.5)], [.008, .018, .022, .022, .018, .008], BRASS, METAL, 6)
    for q in (-1, 1): p.at(T((q * .150, .02, -.465)) @ R(y=q * PI / 2)); p.lathe([(.105, -.01), (.112, .005), (.075, .022), (.035, .03), (.03, .045), (1e-5, .055)], IRONL, METAL, 14, None, None, .8); p.ring(0, 0, .002, .108, .010, BRASS, METAL, 14, 4); p.at()
    plate(p, [(.120, -.90), (.128, -.82), (.158, -.66), (.140, -.53)], IRON, 24, 1.06, 6, nv=5); p.ring(0, 0, -.545, .147, .012, IRONH, METAL, 18, 5); p.ring(0, 0, -.865, .130, .014, BRASS, METAL, 18, 5)
    for q in (-1, 1): p.box(.018, .07, .035, q * .152, -.02, -.70, 0x7a4a2c, CLOTH, .006); p.bolt(q * .155, .02, -.70, .012, BRASS, R(z=-q * PI / 2))
    # the iron shoe: lames, a round toe, a sole
    sole = lambda s: [(sin(a) * (.150 + .028 * max(0, cos(a))) * s, .145 + cos(a) * .335 * s) for a in [i / 18 * TAU for i in range(18)]]
    skin(p, 18, 1, lambda a, v: (sin(a) * (.156 + .028 * max(0, cos(a))), .145 + cos(a) * .345, -1.035 + v * .05), IROND, METAL); p.poly([(x, z) for x, z in sole(1.0)], .012, T((0, 0, -.987)) @ R(-PI / 2), IROND, METAL)
    for j in range(5):
        y0 = .02 + j * .085; h = .150 - j * .016; w = .150 + .014 * sin(j * .8)
        if j < 4:
            f = lambda u, v, y0=y0, h=h, w=w: (sin((u - .5) * PI) * (w + .010 * v), y0 + v * .125 - .02 * abs(2 * u - 1), -.99 + cos((u - .5) * PI) ** .8 * (h - .022 * v) if 0 < u < 1 else -.99)
            p.cloth(10, 1, f, (IRONL, IRON)[j % 2], METAL, .012); p.tube([Vector(f(i / 10, 1)) + Vector((0, 0, .003)) for i in range(11)], .008, IRONH, METAL, 4)
    p.ball(0, .37, -.955, .160, .120, .085, IRONL, METAL, 14, 8); p.ball(0, .475, -.965, .034, .034, .034, BRASS, METAL, 8, 6); p.ball(0, -.03, -.93, .135, .150, .105, IRON, METAL, 14, 8)
    return p


def warm(q, lance):
    """An arm of plate down to an iron fist; q = the side it is on (its outside), lance = he carries a lamp post."""
    p = Kit("s_gr_warm" + ("l" if lance else "")); G = R(z=0)
    p.ball(0, 0, 0, .165, .165, .165, IRON, METAL, 14, 8)
    plate(p, [(.118, -.44), (.130, -.30), (.150, -.12), (.140, .0)], IRON, 18, 1.0, 0, nv=4); p.ring(0, 0, -.41, .124, .013, BRASS, METAL, 16, 5); p.ring(0, 0, -.20, .148, .011, IRONH, METAL, 16, 5)
    p.ball(0, -.02, -.485, .132, .142, .120, IRONL, METAL, 14, 9); p.at(T((q * .125, 0, -.485)) @ R(y=q * PI / 2))
    skin(p, 24, 2, lambda a, v: (sin(a) * (.03 + .115 * v) * (1 + .10 * v * abs(cos(a * 3))), cos(a) * (.03 + .115 * v) * (1 + .10 * v * abs(cos(a * 3))), .045 - .030 * v), IRONL, METAL, out=(0, 0, -1)); p.ball(0, 0, .035, .036, .036, .028, BRASS, METAL, 8, 5); p.at()
    plate(p, [(.105, -.86), (.112, -.74), (.138, -.60), (.122, -.53)], IRON, 18, 1.0, 0, nv=4); p.ring(0, 0, -.555, .130, .011, IRONH, METAL, 16, 5)
    p.lathe([(.108, -.955), (.112, -.95), (.120, -.90), (.165, -.79), (.172, -.775), (.160, -.775), (.105, -.88)], IRONL, METAL, 18); p.ring(0, 0, -.778, .168, .013, BRASS, METAL, 18, 5)
    for j in range(6): a = (j + .5) / 6 * TAU; p.bolt(sin(a) * .146, cos(a) * .146, -.84, .013, BRASS, R(z=-a))
    z = -1.05   # the fist
    p.ball(q * .03, 0, z + .01, .105, .150, .120, IRON, METAL, 12, 8); p.box(.05, .23, .13, q * .112, 0, z + .035, IRONL, METAL, .02, R(y=q * .15))
    for i in range(4):
        y = -.102 + i * .068; f = [(q * .120, y, z + .02), (q * .150, y, z - .055), (q * .105, y, z - .140), (q * .010, y, z - .160), (-q * .080, y, z - .120), (-q * .100, y, z - .045)]
        p.tube(f, [.036, .042, .040, .038, .034, .024], (IRONL, IRONH)[i % 2], METAL, 6); p.ball(q * .152, y, z - .045, .024, .024, .026, BRASS, METAL, 6, 4)
    p.tube(smooth([(-q * .05, .10, z + .06), (-q * .115, .135, z + .01), (-q * .115, .125, z - .07), (-q * .06, .115, z - .115)], 2), [.040, .042, .040, .037, .034, .030, .022], IRONL, METAL, 7)
    if not lance: return p
    p.at(T((0, 0, z - .045)) @ R(-PI / 2))   # from here on z is along the lance
    p.lathe([(1e-5, -.62), (.05, -.60), (.075, -.56), (.05, -.52), (.045, -.50), (.150, -.48), (.158, -.44), (.150, -.40), (.115, -.37), (.120, -.33), (.075, -.26), (.066, -.20)], IRON, METAL, 14, None, None, .8); p.ring(0, 0, -.44, .156, .012, BRASS, METAL, 16, 5); p.ring(0, 0, -.345, .118, .012, BRASS, METAL, 14, 5)
    p.lathe([(.062, -.22), (.062, .22)], 0x7a4a2c, CLOTH, 10); [p.ring(0, 0, h, .064, .010, 0x5c3520, CLOTH, 10, 4) for h in (-.17, .17)]
    p.lathe([(.07, .20), (.28, .24), (.31, .26), (.29, .285), (.18, .34), (.10, .44), (.085, .50)], IRONL, METAL, 20, None, None, .8); p.ring(0, 0, .262, .305, .018, BRASS, METAL, 20, 5)
    for i in range(8): a = i / 8 * TAU; p.ball(cos(a) * .235, sin(a) * .235, .315, .018, .018, .016, BRASS, METAL, 6, 4)
    p.lathe([(.088, .48), (.082, .9), (.066, 2.30)], IRON, METAL, 20, None, (10, .012, .5, 2.4), 2)                        # the fluted pole
    for h, r in ((.50, .098), (1.02, .092), (1.74, .084), (2.28, .082)): p.lathe([(r - .02, h - .035), (r + .012, h - .02), (r + .016, h), (r + .012, h + .02), (r - .02, h + .035)], BRASS, METAL, 14, None, None, 2)
    # a crook on each side, the small lantern, the point
    for a in range(4): p.at(T((0, 0, z - .045)) @ R(-PI / 2) @ R(z=a * PI / 2 + PI / 4)); p.tube([(.07, 0, 2.02)] + scroll(.15, 2.20, .115, .022, -PI / 2 - .5, PI * .95, 8), .017, IRONL, METAL, 5)
    p.at(T((0, 0, z - .045)) @ R(-PI / 2)); hx = lambda pr, c, k=METAL, s=.5: p.lathe(pr, c, k, 6, None, None, s)
    hx([(.06, 2.30), (.17, 2.36), (.185, 2.38), (.17, 2.40), (.14, 2.40)], IRON); hx([(.130, 2.40), (.165, 2.68)], 0xffd84a, PLASTIC); hx([(.10, 2.67), (.20, 2.68), (.215, 2.70), (.20, 2.72), (.12, 2.79), (.07, 2.86)], IRON)
    for i in range(6): a = i / 6 * TAU; p.tube([(cos(a) * .140, sin(a) * .140, 2.39), (cos(a) * .176, sin(a) * .176, 2.70)], .012, IRON, METAL, 4)
    p.lathe([(.07, 2.85), (.095, 2.875), (.095, 2.895), (.06, 2.92), (.075, 2.95), (.055, 3.02), (.035, 3.25), (1e-5, 3.52)], BRASS, METAL, 12, None, None, .7)
    # a pennant
    p.at(T((0, 0, z - .045))); w = lambda u, v: (.028 * sin(u * 9 + v * 2) * u, 1.12 + (.56 if v < 2 else 0) * v, -.085 - u * .42 + (.20 * u * (1 - abs(2 * v - 1)) if True else 0))
    p.cloth(6, 6, w, REDP, CLOTH, .012); p.tube([w(0, i / 6) for i in range(7)], .016, BRASS, CLOTH, 5); bolt_shape(p, T((.034, 1.40, -.20)) @ R(z=-PI / 2), .085, 0xffd84a, CLOTH, .014); bolt_shape(p, T((-.012, 1.40, -.20)) @ R(z=PI / 2), .085, 0xffd84a, CLOTH, .014)
    p.at(); return p


def post():
    """One of the four lamp posts round his yard; the bulb (at 4.12) is coded."""
    p = Kit("s_gr_post")
    p.lathe([(.45, 0), (.46, .05), (.43, .09), (.36, .11), (.37, .17), (.33, .21)], IRON, METAL, 8, None, None, .5); p.lathe([(.30, .20), (.27, .30), (.20, .52), (.17, .66), (.21, .70), (.21, .76), (.15, .80), (.13, .86)], IRON, METAL, 14, None, None, .8); p.ring(0, 0, .73, .205, .022, BRASS, METAL, 14, 5)
    p.lathe([(.125, .84), (.115, 1.6), (.095, 3.45)], IRON, METAL, 16, None, (8, .016, .8, 3.5), 2)
    for z in (1.55, 3.42): p.lathe([(.10, z - .05), (.15, z - .025), (.155, z), (.15, z + .025), (.10, z + .05)], BRASS if z > 3 else IRONL, METAL, 12, None, None, 2)
    p.lathe([(.09, 3.45), (.13, 3.62), (.20, 3.74), (.34, 3.80), (.36, 3.84), (.34, 3.88), (1e-5, 3.88)], IRON, METAL, 12, None, None, .7)
    for q in (-1, 1): p.tube(scroll(q * .22, 3.55, .11, .02, PI / 2 + q * .9, PI / 2 - q * 4.6, 9), .017, IRONL, METAL, 5); p.tube([(q * .03, 0, 3.22), (q * .60, 0, 3.22)], .022, IRONL, METAL, 5); p.ball(q * .62, 0, 3.22, .045, .045, .045, BRASS, METAL, 7, 5)
    for i in range(6): a = i / 6 * TAU; p.tube([(cos(a) * .30, sin(a) * .30, 3.86), (cos(a) * .39, sin(a) * .39, 4.42)], .015, IRON, METAL, 4)
    p.lathe([(1e-5, 4.40), (.44, 4.40), (.47, 4.42), (.45, 4.45), (.30, 4.53), (.18, 4.66), (.10, 4.70)], IRONL, METAL, 6, None, None, .5); drop(p, 0, 0, 4.68, .065, BRASS, s=1.0, seg=7)
    return p


# ------------------------------------------------------------------ Baron von Bin
GREY, GREYL, GREYD, INKF, PALE, WINE, WINEL, WINED, HATC = 0x858b99, 0xa3a9b6, 0x666c7a, 0x2e303a, 0xeeeae2, 0x7a1a40, 0xa82c5c, 0x561030, 0x2a2547
HEADK, BODYK = 0x818283, 0x848586   # marks: painted by place (zones)
HC = Vector((0, .05, 2.33))


def dirv(a, th):
    """A direction: th from straight ahead (+y), a round it from the top."""
    return Vector((sin(th) * sin(a), cos(th), sin(th) * cos(a)))


def headp(d, big=1.0):
    """The Baron's head: wide cheeks, a pointed muzzle, a stop between the eyes. d = direction from its middle."""
    v = Vector((d.x * .585, d.y * .485, d.z * .475))
    g = lambda q, w: exp(-(d - Vector(q).normalized()).length_squared / (w * w))
    v += Vector((0, .345, -.055)) * g((0, 1, -.24), .42) + Vector((0, .06, .02)) * g((0, 1, .30), .35)
    for s in (-1, 1): v += Vector((s * .110, .015, -.055)) * g((s, .28, -.42), .48) + Vector((s * .02, -.045, .0)) * g((s * .46, 1, .20), .25) + Vector((s * .05, .05, -.02)) * g((s * .20, 1, -.38), .22)
    return HC + v


def headcol(co):
    d = co - HC; x, z = abs(d.x), d.z; y = d.y
    if y < .02: base = mixc(GREY, GREYD, step(.0, -.4, y)) ; return base
    c = mixc(GREY, GREYL, step(.1, .45, z) * .6)
    c = mixc(c, PALE, step(.05, .015, abs(z - (.235 + .10 * x)) - .055) * step(.05, .14, x) * step(.10, .25, y))                    # pale brows
    ex, ez = x - .27, z - (.075 - .16 * max(0, x - .25)); m = (ex / .31) ** 2 + (ez / (.150)) ** 2
    c = mixc(c, INKF, 1 - step(.80, 1.05, m))                                                                                  # the mask
    c = mixc(c, INKF, step(.075, .045, x) * step(.02, .08, z) * step(.42, .34, z) * .9)                                       # stripe up the forehead
    mz = step(-.035, -.075, z - .10 * step(.3, .6, y) + .25 * max(0, x - .2)); c = mixc(c, PALE, mz * step(.20, .32, y))                             # muzzle
    return mixc(c, INKF, step(.052, .032, x) * step(.62, .70, y) * step(-.03, .02, z) * .8)


def eye_sly(p, x, y, z, r, q, iris, lidc, drop_=.10, yaw=.22):
    """Half shut, looking at you from the corner."""
    k = p.M; p.M = k @ T((x, y, z)) @ R(z=-q * yaw); p.ball(0, 0, 0, r, r * .8, r * 1.02, 0xf9f6ea, WET, 12, 7)
    lx = -q * r * .12 + r * .10; p.ball(lx, r * .50, -r * .10, r * .60, r * .34, r * .64, iris, WET, 12, 6); p.ball(lx, r * .70, -r * .12, r * .32, r * .20, r * .42, 0x14131f, WET, 10, 6); p.ball(lx + r * .2, r * .88, r * .08, r * .12, r * .07, r * .13, 0xffffff, WET, 6, 4)
    def lid(u, v, up=1):
        a = (u - .5) * PI * 1.06; b = v * 1.4; X, Y, Z = sin(a) * cos(b), cos(a) * cos(b), sin(b); s = 1.13
        return (X * r * s, Y * r * .8 * s, (up * Z + (drop_ - q * X * -.20 if up > 0 else -.62 + .1 * X * X)) * r * (1.02 if up > 0 else .55) * s)
    p.cloth(10, 4, lid, lidc, HAIR, r * .08); p.tube([Vector(lid(i / 12, 0)) + Vector((0, .003, 0)) for i in range(13)], r * .085, tone(lidc, .6), HAIR, 5)
    lo = lambda u, v: lid(u, v, -1); p.cloth(8, 2, lo, tone(lidc, 1.05), HAIR, r * .06); p.M = k


def ear(p, m, w, h, back, inner, rim):
    """A cupped, rounded ear, open to +y."""
    k = p.M; p.M = k @ m
    out = lambda s, dy: (lambda u, v: ((u - .5) * 2 * w * s * (1 - v ** 2.2) ** .55, dy + .30 * w * (2 * u - 1) ** 2 + .10 * h * v, h * (v if s == 1 else .06 + v * .84)))
    p.cloth(8, 5, out(1, 0), back, HAIR, w * .30); _in = out(.70, .34 * w); p.grid(8, 5, lambda u, v: _in(1 - u, v), inner, SKIN)
    skin_pts = [out(1, w * .06)(0 if s < 0 else 1, v) for s, v in [(-1, j / 6) for j in range(6)] + [(1, 1)] + [(1, 1 - (j + 1) / 6) for j in range(6)]]
    p.tube(skin_pts, w * .13, rim, HAIR, 5)
    for i in range(3): tuft(p, ((i - 1) * w * .38, w * .30, h * .02), ((i - 1) * .35, .35, 1), h * .52, w * .13, PALE, bend=(0, .15, 0), seg=4)
    p.M = k


def fishbone(p, m, s, col=0xf6efdc):
    """What is left of a fish: head at the bottom, tail at the top (x-z plane, facing +y)."""
    k = p.M; p.M = k @ m; p.tube([(0, 0, 0), (0, 0, s)], s * .035, col, PLASTIC, 5)
    for i in range(4): z = s * (.24 + i * .155); w = s * (.24 - i * .035); p.tube([(-w, 0, z + s * .07), (0, 0, z), (w, 0, z + s * .07)], [s * .014, s * .034, s * .014], col, PLASTIC, 4)
    p.poly([(-s * .19, s * 1.22), (0, s * 1.10), (s * .19, s * 1.22), (s * .05, s * .95), (-s * .05, s * .95)], s * .05, I4, col, PLASTIC, .004)
    p.ball(0, 0, -s * .04, s * .13, s * .06, s * .23, col, PLASTIC, 9, 6); [p.disc(e * s * .058, s * .058, s * .05, s * .044, 0x2b2740, WET, 7, .008) for e in (-1, 1)]; p.M = k


BODY = smooth([(0, .30, .56), (0, .50, .66), (0, .63, .92), (0, .655, 1.18), (0, .60, 1.45), (0, .52, 1.70), (0, .42, 1.90), (0, .33, 2.04)], 4)


def bodyp(a, z, out=0.0):
    r = BODY[0].y if hasattr(BODY[0], "y") else BODY[0][1]
    for i in range(len(BODY) - 1):
        if BODY[i][2] <= z <= BODY[i + 1][2]: r = BODY[i][1] + (BODY[i + 1][1] - BODY[i][1]) * (z - BODY[i][2]) / (BODY[i + 1][2] - BODY[i][2]); break
    else: r = BODY[-1][1] if z > BODY[-1][2] else BODY[0][1]
    r += out; f = max(0, cos(a)); return Vector((sin(a) * r, cos(a) * r * (.86 + .10 * f * bump(z - 1.12, .45)), z))


def baron():
    p = Kit("s_gr_baron")
    # the body under it all; fur hangs out below the waistcoat in two jagged skirts
    skin(p, 24, 5, lambda a, v: bodyp(a, .56 + .50 * v), BODYK, HAIR); p.ball(0, 0, .60, .36, .32, .14, GREYD, HAIR, 12, 5)
    for z, o, h, c in ((.86, .015, .22, BODYK), (.96, .030, .20, BODYK)):
        def fringe(a, v, z=z, o=o, h=h): j = round(a / TAU * 44); return bodyp(a, z - h * v * (1 if j % 2 else .52), o + .030 * v)
        skin(p, 44, 2, fringe, c, HAIR, out=(0, 0, 1.0))
    # waistcoat: velvet, two points, straining at the buttons
    def vest(u, v, o=.030):
        a = -PI + TAU * u; f = abs((a + PI) % TAU - PI); lo = .90 - .085 * bump(f - .20, .17) + .02 * bump(f - PI, .6); hi = 1.62 + .30 * step(.10, .75, f)
        z = lo + (hi - lo) * v; c = bodyp(a, z, o + .010 * bump(f, .2) + .008 * sin(f * 26) * bump(f - .30, .28) * sin(PI * min(1, v * 1.2))); return c
    skin(p, 52, 7, lambda a, v: vest((a / TAU + .5) % 1, v), WINE, CLOTH); p.tube([vest(i / 40, 0, .034) for i in range(41)], .018, BRASS, CLOTH, 5)
    p.tube([vest(.5, v, .036) for v in [i / 8 for i in range(9)]], .010, WINED, CLOTH, 4)
    for i in range(4): c = bodyp(0, 1.00 + i * .165, .052); p.at(T(c) @ R(-PI / 2 + .1)); p.lathe([(.046, -.01), (.052, .008), (.044, .024), (.030, .020), (1e-5, .016)], BRASS, METAL, 10, None, None, .9); p.at()
    for i in range(4):   # small pulls either side of each button
        for q in (-1, 1): z = 1.00 + i * .165; p.tube([bodyp(q * .10, z, .036), bodyp(q * .19, z + .022, .040), bodyp(q * .30, z + .06, .032)], [.013, .010, .002], WINED, CLOTH, 4)
    # shirt front, a ruffled cravat with a pin, lapels
    p.cloth(8, 5, lambda u, v: bodyp((u - .5) * 1.2, 1.64 + .38 * v, .016), 0xf4f0e6, CLOTH, .012)
    cy = bodyp(0, 1.70, .02).y
    for j in range(3):   # the cravat: three falls of lace, each out from under the one above
        w, z = (.225, .185, .140)[j], (1.72, 1.80, 1.88)[j]
        skin(p, 30, 2, lambda a, v, w=w, z=z, j=j: (sin(a) * w * (.30 + .70 * v), cy - .02 + j * .022 + (1.90 - z) * .20 + max(-.02, cos(a) * (.05 + .05 * v)) + .020 * v * cos(a * 10 + j), z - .17 * v - .018 * v * cos(a * 10 + j) + .05 * v * abs(sin(a)) ** 3), (0xf1ece0, 0xf8f4ea, 0xffffff)[j], CLOTH, out=(0, cy - .1, z))
    c = bodyp(0, 1.915, .115); p.ball(c.x, c.y, c.z, .085, .06, .060, 0xfbf8f0, CLOTH, 10, 6); p.at(T((0, c.y + .045, 1.915)) @ R(-PI / 2)); p.lathe([(.042, 0), (.046, .012), (.030, .022), (1e-5, .024)], BRASS, METAL, 10); p.ball(0, 0, .022, .024, .024, .018, 0x35b87a, WET, 8, 5); p.at()
    for q in (-1, 1):
        L = [bodyp(q * a, z, .050) for a, z in ((.05, 1.60), (.20, 1.66), (.44, 1.74), (.62, 1.86), (.72, 1.94))]; M = [bodyp(q * a, z, .062) for a, z in ((.06, 1.585), (.40, 1.60), (.72, 1.68), (.86, 1.80), (.92, 1.94))]
        p.cloth(8, 2, lambda u, v: along(L, u).lerp(along(M, u), v) + Vector((0, .018 * sin(PI * v), 0)), WINEL, CLOTH, .016)
        p.cloth(5, 1, lambda u, v: bodyp(q * (.62 + .36 * u), 1.17 - .035 * v + .02 * u, .046), WINED, CLOTH, .014)      # pockets
    # watch chain: links, a watch half out of its pocket
    ch = sag(bodyp(-.10, 1.165, .075), bodyp(-.78, 1.17, .060), 12, .13)
    for i, c in enumerate(ch): b = math.atan2(c[0], c[1]); d = bodyp(b, c[2], .066); p.ring(*d, .024, .0085, BRASS, METAL, 6, 3, R(z=-b) @ (R(PI / 2, 0, 0) if i % 2 else R(PI / 2, .9, 0)), 1.25, 1)
    c = bodyp(-.80, 1.215, .070); p.at(T(c) @ R(z=.80) @ R(-PI / 2)); p.lathe([(.088, -.02), (.098, .0), (.088, .02), (.078, .022), (1e-5, .024)], BRASS, METAL, 16, None, None, .9); p.disc(0, 0, .026, .072, 0xfaf6ea, PLASTIC, 14, .004, None, R(PI / 2)); [p.tube([(0, 0, .030), (sin(a) * l, cos(a) * l, .030)], .006, 0x2b2740, PLASTIC, 4) for a, l in ((.5, .035), (-1.1, .052))]; p.at()
    # ---- the head
    skin(p, 44, 22, lambda a, v: headp(dirv(a, PI * (v ** 1.25))), HEADK, HAIR); p.keep = True; zones(p, {HEADK: headcol, BODYK: lambda c: mixc(GREY, PALE, step(.05, .30, c.y) * step(.62, .30, abs(c.x)))})
    # the mask: a patch of dark fur round each eye, its edge in locks, drawn out to the cheek
    for q in (-1, 1):
        def patch(a, v, q=q):
            j = round(a / TAU * 28); e = (1 + .11 * (1 if j % 2 else -1)) * v; ca, sa = sin(a) * q, cos(a); X = .50 + e * (ca * (1.05 if ca > 0 else .34)); Z = .13 + e * sa * (.36 if sa > 0 else .34) - .26 * max(0, X - .5)
            c = headp(Vector((q * X, 1, Z)).normalized()); return HC + (c - HC) * (1.022 - .016 * v)
        skin(p, 28, 4, patch, INKF, HAIR, out=tuple(HC))
        # cheek ruffs: flat locks in three rows, fanned out from the muzzle; dark ones carry the mask on
        for row, (n, L, w, y0) in enumerate(((8, .36, .125, .06), (7, .28, .115, .34))):
            for i in range(n):
                b = -1.30 + i * (1.62 / (n - 1)); d = Vector((q * cos(b), y0, sin(b) * .95 - .06)).normalized(); c = headp(d); nn = c - HC; c = HC + nn * .96
                col = GREYL if b > .12 else PALE if b < -.28 else INKF; col = (GREY if b > -.28 else GREYL) if row == 0 else col
                lock(p, c, (q * cos(b) * 1.0, -.42 + row * .06, sin(b) * .8 - .34), nn, L, w, col, bend=(0, -.10, .26))
        # ears; whiskers
        ear(p, T((q * .425, -.02, 2.665)) @ R(z=-q * .25) @ R(y=q * .50), .155, .30, INKF, 0xd98f98, PALE)
        for i in range(3): s = Vector((q * .115, .71, 2.215 - i * .032)); p.tube([s, s + Vector((q * .20, .02, .035 - i * .045)), s + Vector((q * .42, -.05, .07 - i * .10)), s + Vector((q * .60, -.15, .055 - i * .14))], [.0085, .008, .006, .0025], 0xffffff, HAIR, 4);
        for i in range(3): c = headp(Vector((q * (.13 + .05 * i), 1, -.27 - .04 * (i % 2)))); p.ball(c.x, c.y, c.z, .011, .008, .011, 0x5a5560, HAIR, 5, 3)
        eye_sly(p, q * .225, .475, 2.430, .138, q, 0x8fd04a, 0x4a4e5c, .16 if q < 0 else .34)
        # brows: thick tufts, one up (he does not believe you)
        up = .060 if q > 0 else .0
        for i in range(5): t = i / 4; lock(p, (q * (.085 + .22 * t), .560 - .13 * t, 2.545 + up + .085 * t), (q, -.25, .45 - .15 * t), (0, 1, .3), .17, .042, 0xffffff if i % 2 else PALE, bend=(0, 0, .15))
    # nose, mouth, a gold tooth
    n = headp(Vector((0, 1, -.12))); p.ball(0, n.y + .005, n.z + .012, .088, .062, .064, 0x1b1a22, WET, 14, 9); p.ball(-.026, n.y + .045, n.z + .045, .026, .012, .012, 0x8c8a9c, WET, 7, 4)
    for q in (-1, 1): p.ball(q * .042, n.y + .045, n.z - .008, .016, .012, .012, 0x08080b, MATTE, 6, 4)
    ms = lambda q: [headp(Vector((x * q, 1, z))) + Vector((0, .004, 0)) for x, z in ((0, -.33), (.06, -.46), (.17, -.49), (.29, -.42), (.38, -.29), (.42, -.22))]
    p.tube([(0, n.y + .02, n.z - .04), ms(1)[0]], .009, 0x3a1c28, WET, 5)
    for q in (-1, 1): p.tube(smooth(ms(q), 2), [.013] * 8 + [.010, .008, .006], 0x3a1c28, WET, 4)
    c = ms(1)[2]; p.poly([(-.024, .02), (.024, .02), (.016, -.035), (-.016, -.035)], .02, T(c + Vector((0, .005, -.012))) @ R(z=-.25), BRASS, METAL, .004)
    # the monocle on his left... on +x, its chain to the lapel
    p.at(T((.250, .625, 2.425)) @ R(z=-.30) @ R(.10)); p.ring(0, 0, 0, .168, .016, BRASS, METAL, 22, 5, R(PI / 2), 1, 1.03); p.ball(.172, 0, -.03, .022, .02, .026, BRASS, METAL, 7, 4); p.tube([(-.10, .012, .085), (-.055, .014, .115)], .010, 0xffffff, WET, 4); p.at()
    p.tube(sag((.415, .575, 2.39), (.43, .42, 1.80), 9, .10), .009, BRASS, METAL, 4)
    p.keep = False
    # ---- the hat: tipped, dented, with a fish bone for a feather
    H = T((.12, -.03, 2.80)) @ R(.06, .16); p.at(H)
    skin(p, 28, 3, lambda a, v: ((.27 + .225 * v) * sin(a), (.27 + .205 * v) * cos(a), .02 + (.105 * abs(sin(a)) ** 3 - .035 * abs(cos(a)) ** 2) * v * v), HATC, CLOTH, out=(0, 0, -3)); skin(p, 28, 3, lambda a, v: ((.27 + .225 * v) * sin(a), (.27 + .205 * v) * cos(a), -.010 + (.105 * abs(sin(a)) ** 3 - .035 * abs(cos(a)) ** 2) * v * v), tone(HATC, .8), CLOTH, out=(0, 0, 3))
    p.tube([(.495 * sin(a), .475 * cos(a), .005 + .105 * abs(sin(a)) ** 3 - .035 * cos(a) ** 2) for a in [i / 30 * TAU for i in range(31)]], .020, WINE, CLOTH, 5)
    def crown(a, v):
        v2 = min(1, v / .72); z = .01 + .60 * v2; r = .285 - .020 * sin(PI * v2) + .035 * v2 ** 2; r -= .085 * bump((a - .75 + PI) % TAU - PI, .42) * bump(v2 - .62, .20)
        if v > .72: w = (v - .72) / .28; r *= 1 - w; z = .61 + .022 * sin(PI * min(1, w * 1.6)) - .035 * w * w
        lean = .05 * v2 * v2; return (sin(a) * r + lean, cos(a) * r, z - .035 * v2 * max(0, sin(a + .6)))
    skin(p, 28, 12, crown, HATC, CLOTH, sharp=1.0); band = lambda a, v: Vector(crown(a, .03 + .19 * v)) + Vector((sin(a), cos(a), 0)) * .012; skin(p, 30, 2, band, WINEL, CLOTH); [p.tube([band(i / 30 * TAU, v) for i in range(31)], .009, BRASS, CLOTH, 4) for v in (0, 1)]
    p.tube([Vector(crown(i / 24 * TAU, .72)) + Vector((0, 0, .004)) for i in range(25)], .016, tone(HATC, 1.35), CLOTH, 5)
    p.keep = True; fishbone(p, T((-.18, .24, .16)) @ R(z=.55) @ R(-.05, -.42), .40)
    pm_ = [Vector(crown(-.05 + s * .20, v)) + Vector((0, .008, 0)) for s, v in ((-1, .36), (1, .36), (1, .54), (-1, .54))]; p.cloth(2, 2, lambda u, v: pm_[0].lerp(pm_[1], u).lerp(pm_[3].lerp(pm_[2], u), v) + Vector((0, .02 * (1 - (2 * u - 1) ** 2), 0)), 0x6a5fa8, CLOTH, .008)   # a patch
    for i in range(8): t = (i % 4 + .5) / 4; a, b = ((pm_[0], pm_[1]), (pm_[3], pm_[2]))[i // 4]; c = a.lerp(b, t) + Vector((0, .02 * (1 - (2 * t - 1) ** 2) + .008, 0)); p.tube([c + Vector((0, 0, -.018)), c + Vector((0, 0, .018))], .005, CREAM, CLOTH, 3)
    p.at()
    p.keep = False
    # ---- the cape: swept back, folds, a gold hem, lifted on one side by the tail
    def cape(u, v, o=0.0):
        th = (u - .5) * 2 * 1.32; t = v; r = .40 + .60 * t ** .85 + o; r += (.060 * sin(th * 8.5 + .6) + .022 * sin(th * 17)) * t ** .8; hem = .20 + .42 * bump(th - .62, .34) + .03 * sin(th * 9); z = 1.98 + (hem - 1.98) * t
        r += .10 * t * t * bump(th - .62, .4); sh = bump(t - .10, .16) * .16 * step(.4, 1.25, abs(th)); return Vector((sin(th) * (r + sh), -cos(th) * r * .96 - .10, z))
    skin(p, 40, 9, lambda u, v: cape(u, v), WINED, CLOTH, False, out=(0, 0, 1.2)); skin(p, 40, 9, lambda u, v: cape(u, v, -.022), WINEL, CLOTH, False, out=(0, 0, 1.2), inv=True)
    p.tube([cape(i / 40, 1, -.011) for i in range(41)], .020, BRASS, CLOTH, 4)
    for u in (0, 1): p.tube([cape(u, i / 13, -.011) for i in range(14)], .018, BRASS, CLOTH, 5)
    # collar: high, its points at his cheeks
    def collar(u, v, o=0.0):
        th = (u - .5) * 2 * 1.80; r = .40 + .50 * v ** 1.2 + o; h = .62 - .14 * bump(th, .7) + .05 * step(1.3, 1.8, abs(th)); return Vector((sin(th) * r * 1.04, -cos(th) * r * .80 - .12, 1.86 + h * v))
    skin(p, 26, 4, lambda u, v: collar(u, v), WINED, CLOTH, False, out=(0, 0, 2)); skin(p, 26, 4, lambda u, v: collar(u, v, -.024), WINEL, CLOTH, False, out=(0, 0, 2), inv=True)
    p.tube([collar(0, i / 5, -.012) for i in range(5)] + [collar(i / 30, 1, -.012) for i in range(31)] + [collar(1, 1 - i / 5, -.012) for i in range(1, 6)], .017, BRASS, CLOTH, 5)
    for q in (-1, 1): c = bodyp(q * .80, 1.88, .085); p.at(T(c) @ R(z=-q * .80) @ R(-PI / 2)); p.lathe([(.06, -.02), (.066, .01), (.045, .03), (1e-5, .038)], BRASS, METAL, 12); p.at()
    # ---- the tail
    p.keep = True; bushy(p, [(.22, -.42, .72), (.42, -.76, .56), (.70, -1.05, .60), (.96, -1.22, .86), (1.06, -1.24, 1.18), (.96, -1.22, 1.46), (.78, -1.20, 1.58)], lambda t: .10 + .165 * sin(PI * min(1, .10 + t * .86)) ** .8, [GREYL, INKF] * 4, 20, 2, .055)
    return p


def bleg():
    """A short dark leg in a buttoned spat and a shiny shoe."""
    p = Kit("s_gr_bleg"); p.ball(0, 0, -.02, .185, .185, .16, GREYD, HAIR, 14, 8)
    p.lathe([(.120, -.30), (.140, -.20), (.170, -.08), (.165, .02)], GREYD, HAIR, 14)
    bushy(p, [(0, 0, .02), (0, 0, -.12), (0, 0, -.30)], lambda t: .150, [GREY, GREYD], 18, 1, .035)
    p.lathe([(.158, -.47), (.150, -.42), (.128, -.32), (.128, -.25), (.115, -.245)], 0xf1ece0, CLOTH, 18, T((0, .03, 0)) @ Matrix.Diagonal((1, 1.12, 1, 1))); p.ring(0, .03, -.255, .125, .013, WINEL, CLOTH, 16, 5, None, 1, 1.1)
    for q in (-1, 1):
        for i in range(3): p.bolt(q * (.130 + .010 * i), .055, -.31 - i * .055, .016, BRASS, R(z=-q * 1.45))
    skin(p, 20, 8, lambda a, v: (sin(a) * sin(PI * v * .5) * (.158 + .012 * cos(a)), .135 + cos(a) * sin(PI * v * .5) * .275, -.545 + cos(PI * v * .5) ** .75 * (.155 if cos(a) < .2 else .155 - .015 * cos(a))), 0x2a2338, WET)
    skin(p, 20, 1, lambda a, v: (sin(a) * (.170 + .012 * cos(a)), .135 + cos(a) * .290, -.592 + v * .048), 0x17131f, PLASTIC); p.poly([(sin(i / 20 * TAU) * (.170 + .012 * cos(i / 20 * TAU)), .135 + cos(i / 20 * TAU) * .290) for i in range(20)], .004, T((0, 0, -.545)) @ R(-PI / 2), 0x3a3150, PLASTIC)
    p.tube([(-.13, .25, -.465), (-.07, .272, -.425), (0, .28, -.412), (.07, .272, -.425), (.13, .25, -.465)], .009, 0x4a4060, WET, 4); return p


def lidshape(p, R0, m, seg=28, crest=False, dents=((.55, .45, .035), (2.6, .62, .045), (4.4, .30, .03))):
    """A dented dustbin lid, its middle at 0, top to +z of m."""
    k = p.M; p.M = k @ m
    prof = [(0, .13), (.30, .125), (.42, .105), (.47, .128), (.52, .128), (.57, .095), (.74, .070), (.78, .088), (.82, .080), (.86, .042), (1.0, .015), (1.0, -.05)]
    if seg < 24: prof = [prof[i] for i in (0, 1, 2, 3, 4, 5, 6, 10, 11)]
    def f(a, v):
        r, z = prof[min(len(prof) - 1, round(v * (len(prof) - 1)))]; r *= R0; z *= R0 / .85 * 1.0
        for da, dr, h in dents: z -= h * R0 / .7 * exp(-((sin(a) * r / R0 - sin(da) * dr) ** 2 + (cos(a) * r / R0 - cos(da) * dr) ** 2) / .022)
        w = 1 - .022 * bump((a - 2.6 + PI) % TAU - PI, .25) * (r / R0); return (sin(a) * r * w, cos(a) * r * w, z)
    was = p.keep; p.keep = True; skin(p, seg, len(prof) - 1, f, 0xc3ccda, METAL, sharp=.9, out=(0, 0, -.5)); p.lathe([(1e-5, -.03), (R0 * .96, .025)], 0x6f7b8f, METAL, seg, R(PI)); p.keep = was; p.ring(0, 0, -.022, R0 * .995, R0 * .026, 0xc6cfdd, METAL, seg, 5)
    for q in (-1, 1): p.box(R0 * .10, R0 * .13, .03, q * R0 * .27, 0, R0 * .155, 0x7d889c, METAL, .006)
    p.tube(smooth([(-R0 * .27, 0, R0 * .16), (-R0 * .25, 0, R0 * .27), (-R0 * .13, 0, R0 * .31), (R0 * .13, 0, R0 * .31), (R0 * .25, 0, R0 * .27), (R0 * .27, 0, R0 * .16)], 2), R0 * .032, 0x4a5366, METAL, 6)
    p.M = k


def barm(q, shield):
    """A furry arm, a ruffled cuff, a white glove; the one with the shield holds his dustbin lid."""
    p = Kit("s_gr_barm" + ("l" if shield else "")); p.ball(0, 0, 0, .155, .150, .150, GREY, HAIR, 14, 8)
    p.lathe([(.105, -.58), (.118, -.45), (.130, -.28), (.140, -.08), (.135, .02)], GREY, HAIR, 14)
    bushy(p, [(0, 0, .02), (0, 0, -.26), (0, 0, -.54)], lambda t: .142 - .012 * t, [GREYL, GREY, GREY], 18, 1, .045)
    for j in range(2): skin(p, 28, 2, lambda a, v, j=j: (sin(a) * (.110 + .055 * v + .018 * v * cos(a * 7 + j)), cos(a) * (.110 + .055 * v + .018 * v * cos(a * 7 + j)), -.56 - .035 * j - .05 * v), 0xfbf8f0 if j else 0xece6d8, CLOTH, out=(0, 0, -.8 if False else -.40));
    p.ring(0, 0, -.555, .118, .018, WINEL, CLOTH, 16, 5)
    z = -.80; W_ = 0xf7f4ec; Wd = 0xdcd6c8
    p.lathe([(.10, z + .06), (.112, z + .12), (.122, z + .165), (.105, z + .17)], W_, CLOTH, 14); p.ball(0, 0, z + .01, .115, .135, .125, W_, CLOTH, 14, 9)
    if shield:
        for i in range(3): y = -.075 + i * .080; p.tube(smooth([(q * .08, y, z + .03), (q * .135, y, z - .05), (q * .085, y, z - .135), (-q * .015, y, z - .145), (-q * .085, y, z - .085)], 2), [.050, .054, .053, .052, .050, .049, .046, .044, .034], W_, CLOTH, 7)
        p.tube(smooth([(-q * .05, .10, z + .06), (-q * .12, .125, z), (-q * .10, .12, z - .08)], 2), [.045, .050, .048, .044, .034], W_, CLOTH, 7)
        p.tube([(q * .02, -.12, z - .06), (q * .02, .14, z - .06)], .030, 0x7a4a2c, CLOTH, 6)
        lidshape(p, .70, T((0, .215, z)) @ R(-PI / 2) @ R(z=.0), 28)
        # his coat of arms: a painted field, a fish bone, crossed... that is all there was room for
        fishbone(p, T((-.40, .305, z + .10)) @ R(.12, -.5), .26, 0xf6d878)
        p.disc(.40, .290, z - .22, .085, 0xe8c23a, PAINT if False else PLASTIC, 12, .012, None, R(-.10, 0, -.12)); p.star(.055, T((.402, .299, z - .22)) @ R(-.10, 0, -.12), 0x6b1238, PLASTIC, .012)
    else:
        for i in range(3): y = -.075 + i * .078; p.tube(smooth([(q * .035, y, z - .02), (q * .075, y * 1.15, z - .12), (q * .045, y * 1.2, z - .20), (-q * .02, y * 1.2, z - .235)], 2), [.050, .054, .053, .051, .048, .045, .030], W_, CLOTH, 7)
        p.tube(smooth([(-q * .03, .10, z + .05), (-q * .05, .17, z - .01), (-q * .05, .19, z - .09)], 2), [.046, .052, .050, .046, .032], W_, CLOTH, 7)
    for i in range(3): y = -.062 + i * .062; p.tube([(q * .100, y, z + .065), (q * .120, y, z + .02), (q * .112, y, z - .03)], .008, Wd, CLOTH, 4)
    return p


# ------------------------------------------------------------------ what he sends
def raccoon():
    """A small thief: a mask tied at the back, a coin between its teeth."""
    p = Kit("s_gr_raccoon"); K_ = 0x838485; hc = Vector((0, .40, .86))
    def hp(d):
        g = lambda q, w: exp(-(d - Vector(q).normalized()).length_squared / (w * w)); v = Vector((d.x * .315, d.y * .25, d.z * .245)) + Vector((0, .17, -.03)) * g((0, 1, -.28), .42)
        for s in (-1, 1): v += Vector((s * .06, 0, -.03)) * g((s, .2, -.4), .5)
        return hc + v
    def hcol(co):
        d = co - hc; x = abs(d.x); c = mixc(GREY, GREYL, step(.0, .2, d.z)); c = mixc(c, PALE, step(-.03, -.07, d.z + .10 * x) * step(.02, .14, d.y)); return mixc(c, PALE, step(.10, .13, d.z - .1 * x) * step(.19, .16, d.z) * step(.05, .14, d.y))
    skin(p, 16, 9, lambda a, v: hp(dirv(a, PI * v ** 1.15)), K_, HAIR); zones(p, {K_: hcol})
    skin(p, 9, 6, lambda a, v: (sin(a) * sin(PI * v) * (.27 + .05 * v), .36 - .86 * v + 0, .52 + cos(a) * sin(PI * v) * (.24 + .05 * v)), GREY, HAIR); p.ball(0, .10, .42, .21, .30, .19, PALE, HAIR, 8, 4); p.limb((0, .16, .60), (0, .32, .80), .22, .17, GREY, HAIR, 6); p.keep = True
    # the mask and its knot
    skin(p, 12, 2, lambda u, v: hp(Vector((sin((u - .5) * 3.6), cos((u - .5) * 3.6), .02 + (.50 - .12 * abs(2 * u - 1)) * (v - .32)))) * 1.0 + Vector((sin((u - .5) * 3.6), cos((u - .5) * 3.6), 0)) * .016, 0x24252e, CLOTH, False, out=tuple(hc))
    p.ball(0, .140, .89, .045, .035, .04, 0x24252e, CLOTH, 6, 4); [p.tube([(0, .14, .89), (q * .08, .06, .92), (q * .15, -.04, .86)], [.018, .036, .010], 0x24252e, CLOTH, 4) for q in (-1, 1)]
    for q in (-1, 1):
        c = hp(Vector((q * .42, 1, .10))); p.ball(c.x, c.y + .004, c.z, .068, .030, .074, 0xffffff, WET, 8, 4); p.ball(c.x - q * .012, c.y + .016, c.z - .004, .043, .022, .052, 0x17141f, WET, 6, 4); p.ball(c.x - q * .012 + .014, c.y + .036, c.z + .020, .013, .006, .014, 0xffffff, WET, 4, 3)
        m = T((q * .205, .38, 1.035)) @ R(y=q * .45); p.ball(0, 0, 0, .092, .040, .115, INKF, HAIR, 7, 5, m); p.ball(0, .024, -.004, .056, .026, .076, 0xd98f98, SKIN, 5, 3, m)
        for y in (.22, -.36): p.tube([(q * .17, y, .42), (q * .195, y + .01, .20), (q * .20, y + .02, .05)], [.095, .068, .060], INKF, HAIR, 6); p.ball(q * .20, y + .055, .042, .068, .095, .042, 0x24252e, HAIR, 6, 3)
    n = hp(Vector((0, 1, -.16))); p.ball(0, n.y, n.z + .006, .046, .034, .034, 0x17181c, WET, 6, 4)
    p.at(T((0, n.y - .055, n.z - .125)) @ R(-PI / 2 + .2)); p.lathe([(1e-5, -.014), (.102, -.014), (.102, .014), (1e-5, .014)], BRASS, METAL, 11, None, None, .6); p.at()
    bushy(p, [(0, -.42, .56), (0, -.62, .62), (0, -.84, .80), (0, -.98, 1.04), (0, -1.00, 1.26)], lambda t: .075 + .085 * sin(PI * min(1, .12 + t * .8)), [GREYL, INKF, GREYL, INKF, GREYL, INKF], 10, 1, .02)
    return p


def lid():
    p = Kit("s_gr_lid"); lidshape(p, .85, T((0, 0, .0)), 22); return p


def bag():
    """A full bag: gathered at the neck, a yellow tie, a fish bone and a banana skin looking out."""
    p = Kit("s_gr_bag"); C = 0x343849; p.keep = True
    def f(a, v):
        t = v; r = .70 * sin(PI * min(1, .16 + t * .84)) ** .62 if t < .9 else 0; z = 1.17 * (1 - cos(PI * t * .92)) / 1.97
        r = max(.085, r) if t > .3 else r
        if t == 0: r = 0
        r *= 1 + .06 * sin(a * 3 + 1 + t * 5) + .045 * sin(a * 5 + 2 - t * 6) + .11 * step(.35, .9, t) * cos(a * 9); return (sin(a) * r, cos(a) * r * .93, z + .03 * sin(a * 3) * sin(PI * t))
    skin(p, 27, 9, f, C, WET); p.keep = False
    p.lathe([(.085, 1.13), (.12, 1.15), (.12, 1.20), (.085, 1.22)], 0xffc21f, PLASTIC, 10); [p.tube(smooth([(0, .10, 1.18), (q * .10, .17, 1.26), (q * .22, .18, 1.20), (q * .12, .15, 1.14), (0, .11, 1.17)], 2), .018, 0xffc21f, PLASTIC, 4) for q in (-1, 1)]
    skin(p, 14, 3, lambda a, v: (sin(a) * (.075 + .20 * v ** 1.2) * (1 + .22 * v * cos(a * 7)), cos(a) * (.075 + .16 * v ** 1.2) * (1 + .22 * v * cos(a * 7)), 1.20 + .36 * v - .05 * v * v + .05 * v * cos(a * 2)), C, WET, out=(0, 0, 1.2)); skin(p, 14, 2, lambda a, v: (sin(a) * (.26 - .20 * v) * (1 + .20 * (1 - v) * cos(a * 7)), cos(a) * (.22 - .16 * v) * (1 + .20 * (1 - v) * cos(a * 7)), 1.505 - .27 * v + .05 * (1 - v) * cos(a * 2)), 0x1c1e29, WET, out=(0, 0, 1.4), inv=True)
    fishbone(p, T((-.40, .42, .78)) @ R(z=.6) @ R(-.5, -.5), .34)
    p.at(T((.42, .50, .58)) @ R(z=-.7) @ R(-.35)); p.tube([(0, .02, .10), (0, .05, .0)], [.022, .055], 0xe0b030, PLASTIC, 6)
    for b in (-1.1, 0, 1.1): p.tube(smooth([(0, .05, .02), (sin(b) * .10, .13, -.03), (sin(b) * .20, .13, -.16), (sin(b) * .25, .10, -.28)], 2), [.05, .052, .05, .046, .04, .028, .006], (0xffd84a, 0xffe27a)[b == 0], PLASTIC, 5)
    p.at(); return p


ALL = (watts, wattsface, wleg, lambda: warm(-1, False), lambda: warm(1, True), post, baron, bleg, lambda: barm(1, False), lambda: barm(-1, True), raccoon, lid, bag)
MOST = {"s_gr_watts": 8250, "s_gr_wattsface": 1700, "s_gr_wleg": 1150, "s_gr_warm": 1000, "s_gr_warml": 2230, "s_gr_post": 1100, "s_gr_baron": 11600, "s_gr_bleg": 850, "s_gr_barm": 900, "s_gr_barml": 1800, "s_gr_raccoon": 1300, "s_gr_lid": 640, "s_gr_bag": 1050}

if __name__ == "__main__":
    pack(OUT, ALL, MOST)
