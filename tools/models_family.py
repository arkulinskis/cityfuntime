"""The baby's things, sculpted (2027-01-01, docs/dev/boss-models.md): a crib at home, a pram outside, and the baby, awake and asleep.

    python -I tools/slots.py blender tools/models_family.py -- [crib stroller babyup babyzz] [--shots DIR]
        no names = all of them, writes theme/assets/mod-family.glb; names = only those, nothing written; --shots = sheets

A piece s_fam_<n> takes the place of the simple shape <n> in theme/assets/cft-doing.js: same origin, size and front (+y here = the game's -z).
The baby lies on its back on z = 0, its head towards +y, and is laid on the crib's mattress (z = .50) or in the pram (z = .78).
The game's light is strong: white here is 0xc9c4b8, not 0xffffff.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *
import models_boss4 as M4
from models_boss7 import S, rbox, rd, folds, loop

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-family.glb")
CREAM, SKINC, GOLD, BLUE, BLUE2, PINK, YEL, CHROME = 0xc9c4b8, 0xe0a885, 0xdca032, 0x4c8fb4, 0x35708f, 0xd98496, 0xd9b04e, 0xa9b0b8
sin, cos = math.sin, math.cos
LIE = 0.78   # where the baby lies in the pram
bump = lambda x, a, b, c, r: np.exp(-((x[:, 0] - a) ** 2 + (x[:, 1] - b) ** 2 + (x[:, 2] - c) ** 2) / r ** 2)
pw = lambda v, e: math.copysign(abs(v) ** e, v)


class F(S):
    def __init__(self, name): super().__init__(name); self.name = "s_fam_" + name; self.on = set()

    def grid(self, fn, nu, nv, col, k, close=False, c=None, sg=1, sharp=None, us=None):
        """A skin through fn(u, v), u and v from 0 to 1; its faces look away from the point c (sg = -1: towards it)."""
        us = us or [i / nu for i in range(nu + (0 if close else 1))]; w = len(us); V = [Vector(fn(u, j / nv)) for j in range(nv + 1) for u in us]
        Fs = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(nv) for i in range(w if close else w - 1)]
        o = self.mesh(V, Fs, col, k, None, True, sharp); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.to_mesh(o.data); bm.free()
        if c is not None:
            q = Vector(c)
            if sum(f.normal.dot(f.center - q) * f.area for f in o.data.polygons) * sg < 0: o.data.flip_normals()
        return o

    def star(self, on, p, r, col, k=CLOTH, off=.003, turn=0.0, d=None, puff=.0015, pts=5, inner=.5):
        """A puffy star laid on a skin."""
        c, no = on.ray(Vector(p) - Vector(d) * .5, d) if d else on.near(p); a = no.orthogonal().normalized(); b = no.cross(a)
        q = [c + (a * cos(t) + b * sin(t)) * r * (1 if i % 2 == 0 else inner) for i, t in [(i, turn + i / (2 * pts) * TAU) for i in range(2 * pts)]]
        return self.thin(B.patch(self, on, q, col, k, off, d, (.92,), -.002, puff))

    def keep(self, o): self.pat[o.name] = -1; return o   # never thinned out: its colours and folds live in its points

    def thin(self, o): self.on.add(o.name); return o   # lies flat on a skin: baked on its own, so it leaves no smudge in the skin under it

    def split(self):
        """What is laid on, as a second pen."""
        q = F("x"); q.name = self.name + "_on"; q.pat = self.pat; q.parts = [a for a in self.parts if a[0].name in self.on]; self.parts = [a for a in self.parts if a[0].name not in self.on]; return [self] + ([q] if q.parts else [])

    def since(self, n, m):
        """Everything made after part n moves together."""
        for o, _, _ in self.parts[n:]: o.data.transform(m)


def wood(c, dark, s=1.0, ax=2):
    """Oiled wood: long grain along an axis, a few darker years."""
    def f(co, no):
        q = co * 9.0 * s; q[:, ax] *= .10; n = np.array([noise.noise(Vector(a)) for a in q]); g = np.sin(n * 15)
        return mix(rgb(c)[None] * (1 + .05 * g + .05 * fbm(co, 4))[:, None], rgb(dark)[None], ss(.3, 1, g) * .30)
    return f


def slim(o, most):
    """Collapse small details until `most` triangles are left, but never in what is marked keep, nor in eyes."""
    n = tris(o)
    if n <= most: return
    a = o.data.attributes; stay = {i for i in range(len(o.data.vertices)) if a["_PT"].data[i].value < 0 or round(a["_MK"].data[i].value) == WET}; k = sum(1 for f in o.data.polygons if f.vertices[0] in stay); w = o.copy(); w.data = o.data.copy(); bpy.context.scene.collection.objects.link(w)
    for q, inv in ((o, False), (w, True)): bm = bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.index in stay) != inv], context="VERTS"); bm.to_mesh(q.data); bm.free()
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = (most - k - 4) / (n - k); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d"); w.select_set(True); bpy.ops.object.join(); print("SLIM", o.name, n, "->", tris(o), "kept", k, "thinned to %.2f" % ((most - k) / (n - k)))


# ------------------------------------------------------------------ the baby
def head(p, asleep, M):
    """Face +y, crown +z, its middle at 0; then moved to where it lies (M)."""
    n0 = len(p.parts); inv = np.array(M.inverted())[:3]; loc = lambda co: co @ inv[:, :3].T + inv[:, 3]
    HAIR1, HAIR2 = 0x7b4b2b, 0x9a663c
    def hairy(c): return ss(-.008, .012, c[:, 2] - .040 - .52 * c[:, 1] + .014 * fbm(c, 22))
    def strands(c): return np.sin(np.arctan2(c[:, 0], c[:, 1] - .02) * 15 + 5 * fbm(c, 9))
    def clay(q):
        q.ball(0, -.010, .018, .101, .106, .099, seg=32, rings=20); q.ball(0, .018, -.026, .090, .082, .070, seg=28, rings=16); q.ball(0, .060, -.071, .034, .028, .024, seg=16, rings=10)
        for s in (-1, 1): q.ball(s * .044, .042, -.038, .046, .044, .042, seg=24, rings=14)
        q.ball(0, .0995, -.0155, .0145, .0125, .0115, seg=14, rings=10); q.ball(0, .090, -.045, .022, .012, .013, seg=12, rings=8)
        for s in (-1, 1): q.ball(s * .0105, .0955, -.0175, .0075, .008, .007, seg=10, rings=6)
        q.tube([(0, -.02, -.06), (0, -.02, -.115)], [.05, .048], 0, 0, 18)
    def disp(c, no):
        e = sum(bump(c, s * .041, .088, .006, .022) for s in (-1, 1))
        return .0035 * hairy(c) * (1 + .45 * strands(c)) - (.002 if asleep else .0040) * e + .0016 * sum(bump(c, s * .036, .092, .046, .020) for s in (-1, 1))
    def skin(co, no):
        c = loc(co); q = rgb(SKINC)[None] * (1 + .03 * fbm(c, 14))[:, None]
        for s in (-1, 1): q = mix(q, rgb(0xd9776a)[None], .55 * bump(c, s * .060, .078, -.034, .026)); q = mix(q, rgb(0xcb8c6c)[None], .35 * bump(c, s * .041, .085, .010, .026))
        q = mix(q, rgb(0xd98a72)[None], .45 * bump(c, 0, .110, -.016, .013)); h = hairy(c); hc = mix(rgb(HAIR1)[None], rgb(HAIR2)[None], .5 + .5 * strands(c)); return q * (1 - .86 * h)[:, None] + hc * (.86 * h)[:, None]
    face = p.keep(p.clay(clay, skin, SKIN, 3500, .0050, 9, disp)); on = Skin(face)
    for s in (-1, 1):   # ears
        m = T((s * .097, -.006, -.006)) @ rz(s * -.42) @ ry(s * .12)
        def ear(q):
            q.ball(0, 0, 0, .0065, .017, .022, seg=14, rings=10); q.tube([(s * .004, .012, -.012), (s * .006, .014, .006), (s * .008, .008, .019), (s * .009, -.006, .022), (s * .009, -.017, .012), (s * .008, -.016, -.004), (s * .006, -.006, -.018), (s * .004, .004, -.023)], [.004, .0042, .0046, .005, .005, .0046, .0055, .006], 0, 0, 8)
        p.at(m); iv = np.array((M @ m).inverted())[:3]
        p.clay(ear, lambda co, no: (lambda c: mix(rgb(0xdb9a7a)[None] * np.ones((len(c), 1)), rgb(0xb86a54)[None], .7 * np.exp(-((c[:, 1] + .002) ** 2 + (c[:, 2] - .002) ** 2) / .0085 ** 2)))(co @ iv[:, :3].T + iv[:, 3]), SKIN, 260, .0028, 2); p.at()
    for s in (-1, 1):   # eyes
        m = T((s * .0415, .0715, .004)) @ rz(-s * .34) @ rx(.04) @ D(.0218, .0210, .0250) if not asleep else T((s * .0415, .0720, .002)) @ rz(-s * .36) @ rx(.10) @ D(.0235, .0190, .0205)
        if not asleep:
            p.eye(m, (-s * .20, .05), 0xe2ddd2, 0x6b4022, SKINC, SKIN, .86, .80, 0, .40, .66, 18, WET)
            rl = lambda a, k=1.16, z=-.02: m @ (rx(.86) @ Vector((sin(a) * k, cos(a) * k, z))); L = [rl(a) for a in [(-1.25 + 2.5 * i / 10) for i in range(11)]]; p.rope(L, [.0004, .0015, .0018, .0015, .0004], 0x4a2c1c, HAIR, 5, 1)
            for a in (.62, .98): b = s * a; q = rl(b); e = rl(b * 1.08, 1.44, .10); p.tube([q, q.lerp(e, .6) + Vector((0, .0005, -.0004)), e], [.0013, .0009, .0003], 0x4a2c1c, HAIR, 4)
        else:
            p.ball(0, 0, 0, 1.12, 1.10, 1.08, lambda co, no: rgb(0xd59a79)[None] * np.ones((len(co), 1)), SKIN, 18, 12, m)
            at = lambda a, dz=0, r=1.135: m @ Vector((sin(a) * cos(.34) * r, cos(a) * cos(.34) * r, (-.30 - .16 * cos(a * 1.25) + dz) * r))
            p.rope([at(-1.15 + 2.3 * i / 8) for i in range(9)], [.0007, .0017, .0021, .0019, .0007], 0x4a2c1c, HAIR, 5, 1)
            for a in (-.75, -.25, .25, .75): q, e = at(a), at(a * 1.22 + s * .06, -.25, 1.25); p.tube([q, q.lerp(e, .55) + Vector((0, .0008, -.0008)), e], [.0013, .0010, .0003], 0x4a2c1c, HAIR, 4)
        z = .044 if not asleep else .034; p.thin(p.ribbon(on, [on.front(s * x, z + dz)[0] for x, dz in ((.026, .0), (.037, .0045), (.050, .004), (.060, -.002))], [.002, .0052, .0045, .001], 0x8a5c3a, HAIR, .0018, 3, lift=.0003))
    if not asleep:   # a small happy mouth
        up = [(-.0215, -.0415), (-.012, -.0458), (0, -.0472), (.012, -.0458), (.0215, -.0415)]; dn = [(.0150, -.0535), (.007, -.0590), (0, -.0604), (-.007, -.0590), (-.0150, -.0535)]
        P = [on.front(x, z)[0] for x, z in up + dn]; c = on.front(0, -.051)[0]; p._out(p.mesh([q + Vector((0, .0022, 0)) for q in P] + [c + Vector((0, .0022, 0))], [(i, (i + 1) % 10, 10) for i in range(10)], 0x6e2426, WET), (0, 1, 0))
        t = [on.front(x, z)[0] + Vector((0, .0030, 0)) for x, z in ((-.0095, -.0545), (-.005, -.0520), (0, -.0528), (.005, -.0520), (.0095, -.0545), (.005, -.0578), (0, -.0588), (-.005, -.0578))]; p._out(p.mesh(t, [tuple(range(8))], 0xd06a70, WET), (0, 1, 0))
        p.ribbon(on, [on.front(*a)[0] for a in up], [.0016, .0042, .0038, .0042, .0016], 0xc56a5e, SKIN, .0036, 3, lift=.0001); p.ribbon(on, [on.front(*a)[0] for a in [up[-1]] + dn + [up[0]]], [.0012, .0036, .0046, .0036, .0012], 0xcc7468, SKIN, .0040, 3, lift=.0001)
        for s in (-1, 1): p.ribbon(on, [on.front(s * .0230, -.0375)[0], on.front(s * .0247, -.0410)[0], on.front(s * .0235, -.0445)[0]], [.0006, .0022, .0006], 0xb9705c, SKIN, .0008, 2, lift=.0002)   # dimples
    else:   # a dummy
        c, _ = on.front(0, -.049); m = T(c + Vector((0, .006, 0))) @ rx(-PI / 2 + .12); n = 24
        sh = lambda a: (.0235 * pw(cos(a), .9) * (1 - .18 * sin(a) ** 2), .0165 * pw(sin(a), .9) * (1 - .20 * math.exp(-(cos(a) / .35) ** 2)))
        V = [m @ Vector((x * k, y * k, h + abs(x) * abs(x) * -6)) for k, h in ((.90, -.002), (1, 0), (.95, .0028), (.55, .0040)) for x, y in [sh(i / n * TAU) for i in range(n)]]
        p._out(p.mesh(V + [m @ Vector((0, 0, .0042))], [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(3) for i in range(n)] + [(3 * n + i, 3 * n + (i + 1) % n, 4 * n) for i in range(n)], 0x5fa6c8, PLASTIC), (0, 1, 0))
        p.lathe([(.0085, .003), (.0085, .007), (.0070, .0090), (1e-5, .0096)], YEL, PLASTIC, 16, m); p.ring(.0105, .0019, 0xd9b04e, PLASTIC, 20, 6, m @ T((0, -.0085, .0095)) @ rx(.22))
    for j, (x, k, a, b) in enumerate(((.001, 1.0, .25, 0), (-.012, .70, -.75, 1.2), (.014, .62, .95, 2.2))):   # the curl
        c = T((x, .046, .104)) @ rz(-a) @ rx(-.42); q = [c @ Vector((0, -.018 * k, -.004))] + [c @ Vector((.006 * k * i / 11 - .003, (.010 + cos(t) * r) * k, (.016 + sin(t) * r) * k)) for i, t, r in [(i, PI * 1.15 - i / 11 * TAU * 1.05, .0165 - .0108 * i / 11) for i in range(12)]]
        p.rope(q, [.0050 * k, .0088 * k, .0084 * k, .0060 * k, .0012], lambda co, no, j=j: mix(rgb(HAIR1)[None], rgb(HAIR2)[None], .35 + .2 * j + .3 * fbm(co, 60)), HAIR, 7, 2)
    p.since(n0, M); return Skin(face)


def fist(p, m, s, size=1.0):
    """A chubby closed hand: the wrist at 0, the knuckles along +z, the palm looks to +y, the thumb on the side s."""
    def f(q):
        q.ball(0, .001, .022, .0215, .0155, .0200, seg=16, rings=10); q.ball(0, .0105, .034, .0195, .0095, .0105, seg=14, rings=8); q.tube([(0, 0, -.012), (0, 0, .010)], [.0150, .0150], 0, 0, 12)
        for i in range(4):
            x = -s * (-.0165 + .011 * i); r = .0069 - .0005 * abs(i - 1.2); h = .001 * (1.5 - abs(i - 1.5)); q.tube([(x, -.004, .030), (x, -.001, .041 + h), (x, .010, .0465 + h), (x * .97, .0195, .0400), (x * .95, .0190, .0300), (x * .95, .011, .0250)], [r, r * 1.03, r, r, r * .96, r * .9], 0, 0, 10)
        q.tube([(s * .0170, .002, .012), (s * .0235, .010, .0215), (s * .0190, .0215, .0295), (s * .0075, .0265, .0335)], [.0078, .0078, .0072, .0066], 0, 0, 10)
    p.at(m @ D(size)); iv = np.array((m @ D(size)).inverted())[:3]
    def col(co, no): c = co @ iv[:, :3].T + iv[:, 3]; return mix(rgb(SKINC)[None] * np.ones((len(c), 1)), rgb(0xd98470)[None], .42 * ss(.030, .046, c[:, 2]))
    p.clay(f, col, SKIN, 520, .0021, 2); p.at()


def arm(p, pts, s, hand, roll=0.0, cloth=0xa9c6d2, size=1.12):
    """A sleeve with creases and a knitted cuff, a fist at its end that looks along `hand`."""
    P = smooth(pts, 5); n = len(P); rr = [.036 - .011 * (i / (n - 1)) + .0022 * sin(i * 2.4) * (i > 1) for i in range(n)]
    p.tube(P, rr, lambda co, no: rgb(cloth)[None] * (1 + .10 * fbm(co, 22))[:, None], CLOTH, 11); w = P[-1]; m = T(w) @ aim(hand)
    p.lathe([(.016, -.005), (.0235, -.004), (.0262, .002), (.0255, .009), (.0205, .0125), (.0150, .010)], CREAM, CLOTH, 16, m); p.ring(.0258, .0016, 0xb9b3a4, CLOTH, 16, 4, m @ T((0, 0, .003))); fist(p, m @ T((0, 0, .018)) @ rz(roll), s, size)


def baby(asleep):
    p = F("babyzz" if asleep else "babyup"); KY, KY2 = 0xd6b060, 0xb98a30
    M = T((.004 if asleep else 0, .184, .107)) @ rx(.26 if asleep else .40) @ rz(PI) @ rx(PI / 2) @ rz(.46 if asleep else 0) @ ry(.0 if asleep else -.05)
    on = head(p, asleep, M)
    # the romper: chest, shoulders, collar
    def chest(q):
        q.ball(0, .005, .066, .100, .085, .062, seg=20, rings=12); q.ball(0, .075, .068, .052, .035, .045, seg=16, rings=10)
        for s in (-1, 1): q.ball(s * .070, .040, .064, .044, .040, .042, seg=16, rings=10)
    c0 = p.clay(chest, lambda co, no: mix(rgb(0xa9c6d2)[None] * np.ones((len(co), 1)), rgb(0x7fa9bb)[None], .5 * ss(.2, .6, np.sin(co[:, 1] * 420))), CLOTH, 520, .007, 3); ch = Skin(c0)
    def ruff(u, v):   # a round collar with a scalloped pink edge, open at the throat
        a = -PI / 2 + .10 + (TAU - .20) * u; r = .040 + (.034 - .0045 * (1 - abs(sin(a * 5.5 + .5)))) * v; q = ch.ray((cos(a) * r * 1.16, .074 + sin(a) * r, 1), (0, 0, -1))[0]; return q + Vector((0, 0, .0045 + .0035 * sin(v * PI) - .0025 * v))
    cl = p.grid(ruff, 44, 3, CREAM, CLOTH, False, (0, .07, -.2)); p.rope([ruff(i / 44, 1) for i in range(45)], .0021, PINK, CLOTH, 5, 1)
    p.lathe([(.0062, 0), (.0062, .002), (.0045, .0036), (1e-5, .0036)], GOLD, PLASTIC, 12, T(ch.ray((0, .020, 1), (0, 0, -1))[0] + Vector((0, 0, .004))) @ rx(.25))
    # the blanket
    fo = folds(17, 1.0, 3 if asleep else 1, 2.0)
    def prof(tab, t):
        for (a, v), (b, w) in zip(tab, tab[1:]):
            if t <= b: f = (t - a) / (b - a); f = f * f * (3 - 2 * f); return v + (w - v) * f
        return tab[-1][1]
    HW, ZT = ((0, .124), (.25, .139), (.5, .136), (.78, .116), (1, .104)), ((0, .146), (.25, .166), (.5, .154), (.8, .126), (1, .112))
    def wrap(a, t, off=0.0):
        """a = the angle round the body, 0 = on top; t = 0 at the chest, 1 at the feet."""
        h, zt = prof(HW, t), prof(ZT, t); e = 1 if t < .80 else max(0, 1 - ((t - .80) / .20) ** 2.3) ** (1 / 2.3); zc = zt * .44; s, c = sin(a), cos(a); x = h * pw(s, .80); z = (zt - zc) * pw(c, .82) if c > 0 else -zc * abs(c) ** .45
        y = .006 - .402 * t + (.012 * cos(a) if t < .05 else 0); v = Vector((x * e, y, zc + z * e if e > 0 else zc * .8)); side = ss(.012, .05, np.array([v.z]))[0]; n = Vector((x / h ** 2, 0, z / (zt - zc) ** 2)); n = n.normalized() if n.length > 1e-6 else Vector((0, -1, 0))
        if t > .85: n = (n * e + Vector((0, -1, 0)) * (1 - e)).normalized()
        w = float(fo(np.array([[v.x * 1.5, v.z * 1.5 + v.y * .25, v.y * 3.1 + v.x * 1.1]]))[0]) * .0052 * side * min(1, .35 + t * 2) * min(1, (1 - t) * 9)
        w += side * (.016 * sum(math.exp(-((v.x - q * .048) / .030) ** 2 - ((t - .84) / .085) ** 2) for q in (-1, 1)) + .009 * sum(math.exp(-((v.x - q * .055) / .034) ** 2 - ((t - .52) / .11) ** 2) for q in (-1, 1)))
        return v + n * (w + off)
    us = [-PI + TAU * i / 40 for i in range(40)]; us = [a + .32 * sin(a) * -1 for a in us]   # closer together on top
    def knit(co, no):
        y = co[:, 1]; rows = np.sin(y * TAU / .0158); q = rgb(KY)[None] * (1 + .055 * rows + .07 * fbm(co, 11))[:, None]
        for y0, c in ((-.346, 0x5f9fbe), (-.319, PINK)): q = mix(q, rgb(c)[None], ss(.0135, .0065, np.abs(y - y0)))
        return q
    main_ = p.grid(lambda a, t: wrap(a, t), 40, 45, knit, CLOTH, True, (0, -.18, .07), us=us)
    mir = -1 if asleep else 1; edge = lambda t: 1.02 - 1.95 * t ** 1.15   # the corner folded across the tummy
    def flap(u, t): t *= .80; a0 = -2.35; a = a0 + (edge(t) - a0) * u; return wrap(mir * a, t, .0015 + .0085 * min(1, u * 5) ** .5 * min(1, (.80 - t) * 14 + .1))
    fl = p.grid(flap, 15, 24, lambda co, no: rgb(KY)[None] * (1.06 + .055 * np.sin((co[:, 1] + mir * co[:, 0] * .8) * TAU / .0158) + .06 * fbm(co, 11))[:, None], CLOTH, False, (0, -.18, .0))
    p.rope([wrap(mir * edge(t * .80), t * .80, .0045 * min(1, (1 - t) * 6)) for t in [i / 16 for i in range(17)]], [.0052] * 16 + [.0035], 0x4f93b4, CLOTH, 7, 2)
    hem = [wrap(a, 0, .002) + Vector((0, .002 + .003 * sin(a * 5), 0)) for a in [-PI + TAU * i / 36 for i in range(36)]]; [setattr(v, 'z', max(v.z, .0075)) for v in hem]; loop(p, hem, .0078, 0x4f93b4, CLOTH, 6)
    p.grid(lambda a, t: wrap(a * TAU, 0, .0) * 1.0 + Vector((0, -.05 * t, .004 * t)), 24, 1, KY2, CLOTH, True, (0, -.02, .07), -1)   # its inside
    p.keep(main_); p.keep(fl); sk = Skin(main_, fl); cs = (PINK, CREAM, 0x5f9fbe)
    for i, (a, t) in enumerate(((-.55, .10), (.15, .17), (-1.05, .24), (-.35, .30), (.85, .36), (-.85, .44), (.30, .44), (1.25, .20), (.72, .56), (-.12, .58), (-.72, .66), (1.28, .48), (.42, .72), (-1.22, .58), (1.15, .68))):
        if abs(a - edge(t)) < .24 and t < .8: continue
        p.star(sk, wrap(mir * a, t, .012), .0150 if i % 3 else .0185, cs[i % 3], CLOTH, .0030, i * 1.3)
    if asleep:
        arm(p, [(.070, .040, .070), (.126, .014, .072), (.146, .052, .066), (.134, .086, .070)], -1, (-.30, .80, .42), 2.4)
        arm_ = [(-.070, .040, .068), (-.112, .018, .070), (-.116, -.020, .078)]; p.tube(smooth(arm_, 4), .034, 0xa9c6d2, CLOTH, 12)
    else:
        for s in (-1, 1): arm(p, [(s * .070, .038, .070), (s * .116, .008, .084), (s * .143, .006, .110), (s * .144, .026, .134)] if s > 0 else [(s * .070, .038, .070), (s * .118, .018, .080), (s * .145, .026, .098), (s * .146, .050, .116)], -s, (s * .02, .62, .78) if s > 0 else (s * .10, .80, .60), s * -.5 + PI)
    return p


# ------------------------------------------------------------------ the crib
WOOD1, WOOD2 = 0xb98a52, 0x8a5a2c


def moon(R, n=14):
    """A crescent's outline."""
    a = [(cos(t) * R, sin(t) * R) for t in [(.62 + (TAU - 1.24) * i / n) for i in range(n + 1)]]; cx, r = R * .52, R * .70; e = math.atan2(a[0][1], a[0][0] - cx)
    return a + [(cx + cos(t) * r, sin(t) * r) for t in [(-e - (TAU - 2 * e) * i / n) for i in range(1, n)]]


def crib():
    p = F("crib"); X, Y = .392, .592; WX, WY, WZ = wood(WOOD1, WOOD2, 1, 0), wood(WOOD1, WOOD2, 1, 1), wood(WOOD1, WOOD2, 1, 2)
    for sx in (-1, 1):
        for sy in (-1, 1):   # turned corner posts on bun feet
            p.lathe(([(1e-5, 0), (.020, 0), (.027, .018), (.024, .038), (.015, .050), (.019, .062), (.026, .075), (.026, .095), (.0245, .30), (.0245, .40), (.0265, .415), (.0265, .43), (.019, .445), (.0225, .55), (.0235, .70), (.0195, .83), (.0265, .845), (.0265, .86), (.0245, .87), (.0245, 1.010), (.0275, 1.02), (.0275, 1.032), (.014, 1.045), (.013, 1.052)]), WZ, WOOD, 12, T((sx * X, sy * Y, 0)))
            p.lathe([(.012, 1.048), (.022, 1.060), (.0275, 1.078), (.0265, 1.096), (.016, 1.114), (.006, 1.122), (1e-5, 1.124)], GOLD, PAINT, 14, T((sx * X, sy * Y, 0)))
    def bar(x, y, z0, z1, r=.0098):
        h = z1 - z0; p.lathe([(r * .85, z0), (r * .85, z0 + h * .16), (r * 1.35, z0 + h * .20), (r * .8, z0 + h * .24), (r * 1.22, z0 + h * .5), (r * .8, z0 + h * .76), (r * 1.35, z0 + h * .80), (r * .85, z1)], WZ, WOOD, 7, T((x, y, 0)))
    for s in (-1, 1):
        rbox(p, .036, 2 * Y - .04, .048, T((s * X, 0, .972)), WY, WOOD, .016, 3); rbox(p, .030, 2 * Y - .04, .060, T((s * X, 0, .345)), WY, WOOD, .010, 2)
        for i in range(9): bar(s * X, -Y + (i + 1) * 2 * Y / 10, .372, .952)
        for y in (-1, 1): p.lathe([(.0085, 0), (.0085, .003), (.006, .005), (1e-5, .005)], 0xb08a3a, METAL, 10, T((s * (X + .0245), y * Y, .345)) @ ry(s * PI / 2))
    # curved boards at the head (+y, a moon) and at the foot (a star)
    for s in (-1, 1):
        top = (lambda x: 1.005 + .135 * cos(x / X * PI / 2) ** 1.5) if s > 0 else (lambda x: .985 + .085 * cos(x / X * PI / 2) ** 1.5); low = lambda x: .800 - .050 * cos(x / X * PI) * (1 if abs(x) < X else 1)
        XS = [-X + .012 + (2 * X - .024) * i / 24 for i in range(25)]
        for d in (-1, 1): p._out(p.keep(p.grid(lambda u, v: (-X + .012 + (2 * X - .024) * u, s * Y + d * .010, (lambda x: low(x) + (top(x) - low(x)) * v)(-X + .012 + (2 * X - .024) * u)), 14, 6, WX, WOOD)), (0, d, 0))
        p.rope([(x, s * Y, top(x) + .004) for x in XS[::2]], .0185, WX, WOOD, 10, 2); p.rope([(x, s * Y, low(x)) for x in XS[::2]], .0125, WX, WOOD, 8, 2); rbox(p, 2 * X - .04, .030, .060, T((0, s * Y, .345)), WX, WOOD, .010, 2)
        for i in range(6): x = -X + (i + 1) * 2 * X / 7; bar(x, s * Y, .372, low(x) - .004)
        for d in (-1, 1):   # carved on both sides
            m = T((0, s * Y + d * .0100, 0)) @ (I4 if d > 0 else rz(PI)); big = .080 if s > 0 else .062; zc = (top(0) + low(0)) / 2 + .002
            p.ring(big, .0042, WOOD2, WOOD, 24, 5, m @ T((0, 0, zc)) @ rx(-PI / 2)); p.lathe([(big, .0), (big - .001, .0012), (1e-5, .0012)], lambda co, no: rgb(0x9a6c3a)[None] * (1 + .06 * fbm(co, 20))[:, None], WOOD, 24, m @ T((0, 0, zc)) @ rx(-PI / 2))
            def relief(P, c, x, z, h=.007):
                k = len(P); cx, cz = sum(a for a, _ in P) / k, sum(b for _, b in P) / k; V = [m @ Vector((x + cx + (a - cx) * f, g, z + cz + (b - cz) * f)) for f, g in ((1, 0), (1, h * .6), (.86, h)) for a, b in P]
                p.mesh(V, [(r * k + i, r * k + (i + 1) % k, (r + 1) * k + (i + 1) % k, (r + 1) * k + i) for r in (0, 1) for i in range(k)] + [tuple(range(2 * k, 3 * k))], c, PAINT, None, True, .5, True)
            st = lambda r, t=PI / 2: [(cos(t + i * PI / 5) * r * (1 if i % 2 == 0 else .48), sin(t + i * PI / 5) * r * (1 if i % 2 == 0 else .48)) for i in range(10)]
            if s > 0: relief(moon(.056), GOLD, -.006, zc); relief(st(.019), CREAM, .034, zc + .012); relief(st(.015), 0x6fa9c4, -.235, zc - .030); relief(st(.015), PINK, .235, zc - .030)
            else: relief(st(.046), GOLD, 0, zc); relief(st(.014), 0x6fa9c4, -.20, zc - .012); relief(st(.014), PINK, .20, zc - .012)
    # the base, the mattress in its fitted sheet
    for i in range(7): rbox(p, 2 * X - .05, .050, .014, T((0, -.48 + i * .16, .366)), WX, WOOD, .004, 1)
    def bed(u, v):
        a = u * TAU; R = [(.0, .372), (.90, .372), (.985, .382), (1.0, .405), (1.004, .440), (.995, .472), (.970, .490), (.92, .4975), (.5, .4995), (0, .500)]; i = min(8, int(v * 9)); f = v * 9 - i; k, z = (R[i][j] * (1 - f) + R[i + 1][j] * f for j in (0, 1)); e = .22
        g = .0035 * sin(a * 46) * max(0, 1 - abs(z - .405) / .035); return (.358 * pw(cos(a), e) * k * (1 + g), .556 * pw(sin(a), e) * k * (1 + g), z)
    sheet_ = lambda co, no: mix(rgb(0x93b9cc)[None] * (1 + .05 * fbm(co, 7))[:, None], rgb(0x7ba5ba)[None], ss(.47, .40, co[:, 2]) * .7)
    b = p.keep(p.grid(bed, 56, 9, sheet_, CLOTH, True, (0, 0, .44))); on = Skin(b)
    rn = random.Random(4)
    for i in range(14): x, y = -.24 + (i % 3) * .20 + (.09 if (i // 3) % 2 else 0), -.46 + (i // 3) * .18; p.star(on, (min(x, .30), y, .52), .024 if i % 2 else .019, (CREAM, 0xd9b04e)[i % 2], CLOTH, .0026, rn.random() * 6, (0, 0, -1), .0006)
    # the bumper: quilted pads, higher at the head, low at the sides so the baby shows; tied with bows
    def pad(a, b_, z0, z1, th, nrm, c, n):
        a, b_ = Vector(a), Vector(b_); nr = Vector(nrm)
        def f(u, v):
            q = a.lerp(b_, u); t = v * TAU; pf = .42 + .58 * abs(sin(u * n * PI)) ** .5; edge = min(1, min(u, 1 - u) * n * 5 + .25); h = (z1 - z0) / 2 * (.93 + .07 * abs(sin(u * n * PI)))
            return q + nr * (th * .5 * pf * edge * pw(cos(t), .8)) + Vector((0, 0, z0 + (z1 - z0) / 2 + h * pw(sin(t), .8)))
        p.grid(lambda v, u: f(u, v), 8, n * 4, c, CLOTH, True, (a + b_) / 2 + Vector((0, 0, (z0 + z1) / 2))); e = [f(i / (n * 3), .25) + Vector((0, 0, .001)) for i in range(n * 3 + 1)]; p.rope(e, .0042, GOLD, CLOTH, 5, 1)
    quilt = lambda c: (lambda co, no: rgb(c)[None] * (1 + .06 * fbm(co, 9))[:, None])
    pad((-.335, .548, 0), (.335, .548, 0), .492, .655, .042, (0, 1, 0), quilt(0xcfc7b4), 6); pad((-.335, -.548, 0), (.335, -.548, 0), .492, .610, .042, (0, 1, 0), quilt(0xcfc7b4), 6)
    for s in (-1, 1): pad((s * .355, -.535, 0), (s * .355, .535, 0), .490, .570, .034, (1, 0, 0), quilt(0xcfc7b4), 9)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m = T((sx * (X - .030), sy * (Y - .030), .575 if sy < 0 else .612)) @ rz(math.atan2(-sx, sy) if sy > 0 else math.atan2(-sx, sy)) @ rx(0)   # a bow in each corner, looks inwards
            m = T(m.to_translation()) @ rz(math.atan2(sx, -sy)) @ T((0, .006, 0))
            for q in (-1, 1): p.grid(lambda u, v, q=q: m @ Vector((q * (.004 + .030 * sin(v * PI / 2) + .004 * cos(u * TAU)), .006 * sin(v * PI) * cos(u * TAU) + .004, (.004 + .014 * sin(v * PI * .62)) * sin(u * TAU) + .004 * v)), 7, 4, PINK, CLOTH, True, m @ Vector((q * .018, .004, 0))); p.tube([m @ Vector((q * .003, .006, -.002)), m @ Vector((q * .012, .010, -.024)), m @ Vector((q * .017, .008, -.046))], [.0045, .0062, .0040], 0xc06f84, CLOTH, 6)
            p.ball(0, .008, 0, .0075, .0070, .0085, 0xc06f84, CLOTH, 10, 7, m)
    # a tiny pillow against the head end
    def pil(u, v):
        a, r = u * TAU, sin(v * PI / 2) if v <= 1 else 1; e = .62; x, y = .155 * pw(cos(a), e) * r, .092 * pw(sin(a), e) * r; return x, y, r
    P = T((0, .425, .503)) @ rx(.10); ht = lambda r: .036 * max(0, 1 - r ** 3.2) ** .62
    top_ = p.grid(lambda u, v: P @ Vector((lambda x, y, r: (x, y, .012 + ht(r) + .0016 * sin(u * TAU * 9) * r ** 3 * (1 - r) * 4))(*pil(u, v))), 30, 8, lambda co, no: rgb(CREAM)[None] * (1 + .04 * fbm(co, 12))[:, None], CLOTH, True, P @ Vector((0, 0, -.2)))
    p.grid(lambda u, v: P @ Vector((lambda x, y, r: (x, y, .012 - .4 * ht(r)))(*pil(u, v))), 30, 2, CREAM, CLOTH, True, P @ Vector((0, 0, .2)))
    loop(p, [P @ Vector((pil(i / 40, 1)[0], pil(i / 40, 1)[1], .012)) for i in range(40)], .0042, PINK, CLOTH, 6); p.star(Skin(top_), P @ Vector((0, 0, .06)), .030, 0xd9b04e, CLOTH, .003, PI / 2 + .2, (0, 0, -1))
    return p


# ------------------------------------------------------------------ the pram
def stroller():
    p = F("stroller"); HX, Y0, YH = .248, .02, .42
    # wheels
    for sx in (-1, 1):
        for y in (.28, -.30):
            m = T((sx * .283, y, .170)) @ ry(sx * PI / 2); p.ring(.1530, .0170, 0x2c3038, PLASTIC, 30, 8, m, r2=.0155); p.ring(.1360, .0062, CHROME, METAL, 28, 5, m)
            for i in range(12):
                a = i / 12 * TAU; d = .010 if i % 2 else -.010; p.tube([m @ Vector((cos(a - .16) * .018, sin(a - .16) * .018, d)), m @ Vector((cos(a) * .133, sin(a) * .133, 0))], .0023, 0xb9bfc6, METAL, 4)
            p.lathe(([(.010, -.024), (.021, -.022), (.021, -.006), (.014, -.002), (.014, .004), (.022, .007), (.022, .016), (.014, .023), (1e-5, .025)]), CHROME, METAL, 11, m); p.lathe([(.0135, .022), (.0125, .0275), (.006, .0295), (1e-5, .0298)], YEL, PAINT, 14, m)
    for y in (.28, -.30): p.tube([(-.283, y, .170), (.283, y, .170)], .0085, CHROME, METAL, 10)
    # chassis: a bow on each side, four coil springs, the long handle
    arms = []
    for s in (-1, 1):
        x = s * .212; bow = smooth([(x, .28, .172), (x, .235, .290), (x, .13, .368), (x, -.01, .392), (x, -.15, .368), (x, -.255, .290), (x, -.30, .172)], 4); p.tube(bow, .0105, 0xb6bcc4, METAL, 7)
        for y in (.28, -.30): p.lathe([(.0185, -.016), (.0200, -.012), (.0200, .012), (.0185, .016)], 0x39404a, PLASTIC, 14, T((x, y, .171)) @ ry(PI / 2)); p.lathe([(.0185, -.016), (1e-5, -.016)][::-1], 0x39404a, PLASTIC, 14, T((x, y, .171)) @ ry(PI / 2))
        for y in (.17, -.19):   # springs in their cups
            z0, z1 = .362, .548; cx = s * .176; n = 36; p.tube([(x, y, .352), (cx, y, .358)], .010, 0xb6bcc4, METAL, 8)
            p.tube([(cx + cos(i / n * TAU * 4) * .0190, y + sin(i / n * TAU * 4) * .0190, z0 + (z1 - z0) * i / n) for i in range(n + 1)], .0042, 0xc3c8ce, METAL, 4); p.tube([(cx, y, z0), (cx, y, z1)], .0075, 0x59616c, METAL, 8)
            p.lathe([(1e-5, -.012), (.024, -.010), (.027, .0), (.027, .010), (.020, .012)], 0x39404a, PLASTIC, 14, T((cx, y, z0))); p.lathe([(.022, -.014), (.027, -.010), (.028, .012)], 0x39404a, PLASTIC, 14, T((cx, y, z1)))
        h = smooth([(s * .226, .075, .386), (s * .248, -.02, .420), (s * .266, -.15, .510), (s * .272, -.28, .650), (s * .272, -.39, .795), (s * .270, -.49, .915), (s * .262, -.565, .995), (s * .236, -.612, 1.027), (s * .190, -.620, 1.030)], 4); p.tube(h, .0105, 0xb6bcc4, METAL, 7)
        for q, w in ((h[1], .0185), (h[13], .0165), (h[20], .0165)): i = h.index(q); p.lathe([(.0110, -.022), (w, -.019), (w, .019), (.0110, .022)], 0x39404a, PLASTIC, 14, T(q) @ aim(h[i + 1] - h[i - 1]))
        arms.append((h[13], s))
        p.lathe([(.016, 0), (.017, .004), (.012, .011), (1e-5, .012)], YEL, PAINT, 12, T(h[13] + Vector((s * .013, 0, 0))) @ ry(s * PI / 2))
        g = [(s * (.050 + .135 * i / 8), -.620, 1.030) for i in range(9)]; p.tube(g, [.0155, .0178, .0168, .0180, .0168, .0180, .0168, .0178, .0150], 0x33373f, PLASTIC, 12)   # grips
    p.tube([(-.20, -.620, 1.030), (.20, -.620, 1.030)], .0105, 0xb6bcc4, METAL, 10); p.lathe([(.0125, -.040), (.0165, -.036), (.0165, .036), (.0125, .040)], YEL, PAINT, 14, T((0, -.620, 1.030)) @ ry(PI / 2))
    for y, z in ((.235, .290), (-.255, .290)): p.tube([(-.212, y, z), (.212, y, z)], .0080, 0xb6bcc4, METAL, 8)
    # the tub
    pe = .74; plan = lambda a, k=1.0, kx=1.0: (HX * kx * k * pw(cos(a), pe), Y0 + (YH * k - (0 if kx == 1 else 0)) * pw(sin(a), pe)); rim = lambda a: .838 + .020 * ss(.55, 1.0, np.array([-sin(a)]))[0] + .012 * ss(.55, 1, np.array([sin(a)]))[0]
    HP = [(0, .500), (.45, .500), (.66, .510), (.80, .535), (.895, .580), (.95, .640), (.982, .710), (.998, .780), (1.0, .999)]
    def hull(u, v): a = u * TAU; v = v ** .8; i = min(7, int(v * 8)); f = v * 8 - i; k = HP[i][0] * (1 - f) + HP[i + 1][0] * f; z = HP[i][1] * (1 - f) + (HP[i + 1][1] if i < 7 else rim(a)) * f; x, y = plan(a, k); return x, y, z
    def paint(co, no): q = rgb(BLUE)[None] * (1 + .05 * fbm(co, 5))[:, None]; return mix(q, rgb(BLUE2)[None], ss(.64, .50, co[:, 2]) * .8)
    hl = p.keep(p.grid(hull, 48, 12, paint, CLOTH, True, (0, Y0, .68))); on = Skin(hl)
    for a, s in arms: c, no = on.near(a + Vector((-s * .03, .05, .01))); p.tube([a, c - no * .004], .0085, 0x59616c, METAL, 8); p.lathe([(.020, -.002), (.019, .005), (.010, .008)], 0x39404a, PLASTIC, 12, T(c) @ aim(no))   # hold the tub
    for z0, r, c in ((.790, .0045, CREAM),):   # piping, and a scalloped line
        loop(p, [Vector((*plan(a, .9985), z0)) for a in [i / 48 * TAU for i in range(48)]], r, c, CLOTH, 4)
    p.thin(loop(p, [on.near(Vector((*plan(a, .975), (.700 - .034 * abs(sin(a * 5)) ** .8))))[0] for a in [i / 120 * TAU for i in range(120)]], .0038, CREAM, CLOTH, 3))
    for s in (-1, 1):
        for i, y in enumerate((-.21, -.02, .17)): p.star(on, (s * .30, y, .735), .020, (GOLD, CREAM)[i % 2], CLOTH, .004, .3, (-s, 0, 0))
    p.star(on, (0, -.60, .735), .030, GOLD, CLOTH, .004, PI / 2, (0, 1, 0))
    roll = [Vector((*plan(a, .985), rim(a) + .004)) for a in [i / 48 * TAU for i in range(48)]]; loop(p, roll, .0165, lambda co, no: rgb(CREAM)[None] * (1 + .05 * fbm(co, 9) + .05 * np.sin(np.arctan2(co[:, 0], co[:, 1] * .6) * 48))[:, None], CLOTH, 7)   # soft edge
    def lining(u, v): a = u * TAU; k = .985 - .115 * ss(0, .8, np.array([v]))[0]; x, y = plan(a, k); q = .010 * abs(sin(a * 9)) * sin(v * PI); return x * (1 - q / .2), y - Y0 and Y0 + (y - Y0) * (1 - q / .4), rim(a) + (LIE - .020 - rim(a)) * v
    p.grid(lining, 54, 4, lambda co, no: rgb(0xd2b978)[None] * (1 + .06 * fbm(co, 8))[:, None], CLOTH, True, (0, Y0, .95), -1)
    def matt(u, v): a = u * TAU; r = sin(v * PI / 2); x, y = .228 * r * pw(cos(a), .70), .386 * r * pw(sin(a), .70); q = (abs(sin((x + y) * 24)) * abs(sin((x - y) * 24))) ** .4; return x, Y0 + y, LIE - .006 + .006 * q * (1 - r ** 6) - .016 * r ** 9
    mt = p.keep(p.grid(matt, 40, 9, lambda co, no: rgb(0xc4c9c4)[None] * (1 + .04 * fbm(co, 9))[:, None], CLOTH, True, (0, Y0, .3)))
    # the hood: a fan of ribs that turns round the knobs at the sides
    PV, R, NB = Vector((0, .135, .842)), .335, 5; A0, A1 = -.02, PI / 2 - .16; W = HX + .012
    def hood(t, s, off=0.0, sag=.045): a = A0 + (A1 - A0) * t; ph = s * PI / 2; f = (t * NB) % 1; k = 1 - sag * sin(f * PI) * (1 if 0 < t < 1 else 0) * abs(cos(ph)) ** .5; r = (R * k + off) * abs(cos(ph)) ** .74; return PV + Vector(((W * (1 - .3 * (1 - k)) + off) * pw(sin(ph), .74), cos(a) * r, sin(a) * r))
    def hc(co, no):
        a = (np.arctan2(co[:, 2] - PV.z, co[:, 1] - PV.y) - A0) / (A1 - A0) * NB; q = rgb(BLUE)[None] * (1 + .05 * fbm(co, 6))[:, None]; f = np.abs(a - np.round(a)); return mix(q, rgb(BLUE2)[None], ss(.16, .02, f) * .5)
    US = [.5 + .5 * sin((i / 26 - .5) * PI) * .6 + .5 * (i / 26 - .5) * 2 * .4 for i in range(27)]
    hd = p.keep(p.grid(lambda u, v: hood(v, u * 2 - 1), 26, 20, hc, CLOTH, False, PV - Vector((0, .05, .1)), us=US))
    p.grid(lambda u, v: hood(v, u * 2 - 1, -.009), 26, 10, lambda co, no: rgb(0xd6ad52)[None] * (1 + .05 * fbm(co, 6))[:, None], CLOTH, False, PV - Vector((0, .05, .1)), -1, us=US)
    for i in range(NB + 1): p.tube([hood(i / NB, (US[j] * 2 - 1) if 0 < j < 26 else j / 13 - 1, .002) for j in range(0, 27, 1)], .0064 if i in (0, NB) else .0052, CREAM, CLOTH, 5)
    def frill(u, v): q = hood(1, u * 2 - 1, .001 + .004 * sin(u * 64 * PI) * v); w = .040 * v * (1 - .22 * abs(sin(u * 11 * PI)) ** 3) * min(1, min(u, 1 - u) * 12 + .15); return q + Vector((0, -cos(A1 - PI / 2), -sin(A1 - PI / 2) - .05)) * w
    fr = [p.keep(p.grid(lambda u, v, o=o: frill(u, v) + Vector((0, 0, o)), 66, 2, YEL, CLOTH, False, PV + Vector((0, -.05, -.25)), g)) for o, g in ((0, 1), (-.0016, -1))]
    hk = Skin(hd)
    for i, (t, s) in enumerate(((.10, 0), (.30, -.28), (.30, .28), (.50, 0), (.50, -.52), (.50, .52), (.70, -.26), (.70, .26), (.90, 0), (.90, -.50), (.90, .50), (.10, -.45), (.10, .45))): p.star(hk, hood(t, s, .01), .021 if i % 2 else .026, (GOLD, CREAM)[i % 2], CLOTH, .0035, i * .9)
    for s in (-1, 1): m = T((s * (W + .007), PV.y, PV.z)) @ ry(s * PI / 2); p.lathe([(.031, -.020), (.034, -.016), (.034, .003), (.030, .009), (.014, .012), (1e-5, .012)], CREAM, PLASTIC, 20, m); p.lathe([(.014, .010), (.013, .018), (1e-5, .019)], GOLD, METAL, 12, m)
    # the basket with a rabbit in it
    bp = lambda a, k=1: (.168 * k * pw(cos(a), .6), -.01 + .205 * k * pw(sin(a), .6))
    def bask(u, v, d=0): a = u * TAU; k = (.90 + .10 * v) + .016 * sin(a * 22 + (int(v * 6 + .5) % 2) * PI) - d; x, y = bp(a, k); return x, y, .205 + .110 * v
    ang = lambda co: np.arctan2(np.sign(co[:, 1] + .01) * np.abs((co[:, 1] + .01) / .205) ** (1 / .6), np.sign(co[:, 0]) * np.abs(co[:, 0] / .168) ** (1 / .6))
    WK = lambda co, no: mix(rgb(0xc4985a)[None] * (1 + .10 * fbm(co, 20))[:, None], rgb(0x7a5426)[None], .85 * ss(.0, -.7, np.sin(ang(co) * 22 + (np.round((co[:, 2] - .205) / .110 * 6) % 2) * PI)))
    p.keep(p.grid(bask, 88, 6, WK, WOOD, True, (0, -.01, .26))); p.grid(lambda u, v: bask(u, v, .05), 32, 1, 0x8a6434, WOOD, True, (0, -.01, .26), -1)
    for z, s in ((.205, 1), (.230, -1)): p.mesh([(*bp(i / 32 * TAU, .90), z) for i in range(32)], [tuple(range(32))], 0x8a6434, WOOD); p._out(p.parts[-1][0], (0, 0, -s))
    for z, k in ((.316, 1.0), (.207, .905)): loop(p, [Vector((*bp(a, k), z + .0025 * sin(a * 24))) for a in [i / 40 * TAU for i in range(40)]], .0078, 0xbd9152, WOOD, 5)
    for sx in (-1, 1):
        for sy in (-1, 1): a = (sx * .150, sy * .150 - .01, .315); p.rope([a, (sx * .186, sy * .165 - .01, .350), (sx * .212, sy * .16 - .005, .362)], .0060, 0x7a4e2c, CLOTH, 6, 3)   # straps
    RB = 0xb9a58e
    def rab(q):
        q.ball(0, 0, .030, .052, .045, .050, seg=14, rings=9); q.ball(0, -.006, .098, .040, .038, .036, seg=16, rings=10); q.ball(0, -.038, .088, .020, .014, .014, seg=10, rings=7)
        for s in (-1, 1): q.tube([(s * .018, 0, .124), (s * .026, .002, .150), (s * .040, -.002, .170), (s * .056, -.010, .160)] if s > 0 else [(s * .018, 0, .124), (s * .023, .003, .155), (s * .024, .002, .184)], [.010, .014, .013, .008], 0, 0, 10); q.ball(s * .046, -.026, .050, .016, .022, .015, seg=10, rings=7)
    rm = T((.050, -.110, .225)) @ rz(.25) @ rx(.10); p.at(rm); p.clay(rab, lambda co, no: rgb(RB)[None] * (1 + .10 * fbm(co, 30))[:, None], CLOTH, 760, .0052, 3)
    for s in (-1, 1): p.ball(s * .016, -.0405, .106, .0052, .0040, .0060, 0x1d1a20, WET, 10, 7)
    p.ball(0, -.053, .093, .0060, .0040, .0045, 0xc46a78, CLOTH, 10, 6); p.lathe([(.032, .066), (.037, .070), (.036, .077), (.030, .080)], 0xc0504a, CLOTH, 16); p.at()
    for z, a, c, c2, w in ((.235, .03, PINK, CREAM, .215), (.279, -.06, 0x6fa9c4, 0xa9c6d2, .200), (.317, .05, CREAM, YEL, .185)):   # folded blankets
        m = T((0, .085, z)) @ rz(a); fold = lambda u, v, w=w: (lambda t: Vector(((v - .5) * w, .066 * pw(cos(t), .45) - .004 * (abs(v - .5) * 2) ** 8, .0205 * pw(sin(t), .6) * (1 - .25 * (abs(v - .5) * 2) ** 10) + .0016 * sin(v * 17 + t))))(u * TAU)
        p.grid(lambda u, v: m @ fold(u, v), 14, 8, lambda co, no, c=c, c2=c2: mix(rgb(c)[None] * (1 + .05 * fbm(co, 20))[:, None], rgb(c2)[None], ss(.45, .75, np.sin(co[:, 0] * 105)) * .85), CLOTH, True, m @ Vector((0, 0, 0)))
        for q in (0, 1): p.mesh([m @ fold(i / 14, q) for i in range(14)], [tuple(range(14))], c, CLOTH); p._out(p.parts[-1][0], m.to_3x3() @ Vector((q * 2 - 1, 0, 0)))
        p.rope([m @ fold(u, v) + Vector((0, -.001, 0)) for u, v in [(.5, i / 8) for i in range(9)]], .0030, c2, CLOTH, 5, 1)
    # the bottle in its holder on the handle
    m = T((.165, -.556, .905)) @ rx(.10); p.lathe(rd([(1e-5, .0), (.0235, .0), (.0250, .006), (.0250, .034), (.0228, .050), (.0250, .066), (.0250, .096), (.0200, .108)], 0), lambda co, no: mix(rgb(0xd8d4c8)[None] * np.ones((len(co), 1)), rgb(0xa9c4cf)[None], ss(.985, .990, co[:, 2])), PLASTIC, 18, m)
    p.lathe(rd([(.0215, .104), (.0235, .107), (.0235, .121), (.0190, .125), (.0120, .127)], 0), 0x5fa6c8, PLASTIC, 18, m); p.lathe([(.0150, .125), (.0120, .131), (.0068, .137), (.0062, .146), (.0035, .152), (1e-5, .153)], 0xd2a06a, PLASTIC, 14, m)
    for z in (.028, .078): p.ring(.0275, .0034, 0x39404a, PLASTIC, 20, 6, m @ T((0, 0, z)))
    p.tube(smooth([m @ Vector((.026, .002, .028)), m @ Vector((.046, -.006, .040)), m @ Vector((.046, -.020, .085)), (.150 + .030, -.612, 1.012)], 4), .0048, 0x39404a, PLASTIC, 7); p.lathe([(.0150, -.012), (.0190, -.010), (.0190, .010), (.0150, .012)], 0x39404a, PLASTIC, 14, T((.1795, -.620, 1.030)) @ ry(PI / 2))
    return p


# ------------------------------------------------------------------ all of them
MAKE = dict(crib=crib, stroller=stroller, babyup=lambda: baby(False), babyzz=lambda: baby(True))
MOST = dict(crib=14000, stroller=18000, babyup=12000, babyzz=12000)
DIST = dict(crib=.14, stroller=.14, babyup=.05, babyzz=.05)


def gallery(path, cells, w, h, mid, res=560):
    """cells = [(parts, yaw, tilt in degrees, zoom, point to look at)]: each in its own square of one picture."""
    P = []
    for i, (parts, yaw, tilt, zoom, c) in enumerate(cells):
        base = T((-(i - (len(cells) - 1) / 2) * w, 0, mid)) @ D(zoom) @ rx(-math.radians(tilt)) @ rz(math.radians(yaw)) @ T([-a for a in c]); P += [(o, base @ m) for o, m in parts]
    bpy.context.scene.view_settings.exposure = .55; sheet(path, P, (0,), h, w * len(cells), mid, res * len(cells))


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in MAKE]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or MAKE:
        random.seed(7); p = MAKE[k]()
        for q in p.split(): o = q.join(); n = tris(o); M4.cull(o); objs.append(o); print("MADE", o.name, n, "->", tris(o), flush=True)
    bake(objs, {"s_fam_" + k: v for k, v in DIST.items()}, low=.50)
    for a in [o for o in objs if o.name.endswith("_on")]:
        b = next(o for o in objs if o.name == a.name[:-3]); objs.remove(a); bpy.ops.object.select_all(action="DESELECT"); a.select_set(True); b.select_set(True); bpy.context.view_layer.objects.active = b; bpy.ops.object.join()
    for o in objs: slim(o, MOST[o.name[6:]])
    if not want: write(OUT, objs)
    else:
        for o in objs: c = arr(o.data)[0]; print("PIECE", o.name, tris(o), "size", " ".join("%.3f..%.3f" % q for q in zip(c.min(0), c.max(0))))
    if not shots: return
    os.makedirs(shots, exist_ok=True); bpy.context.scene.display.shading.show_backface_culling = True; o = {q.name[6:]: q for q in objs}; J = lambda n: os.path.join(shots, n + ".png")
    for k in ("babyup", "babyzz"):
        if k not in o: continue
        b = [(o[k], I4)]; gallery(J(k), [(b, 180, 55, 1, (0, -.03, .08)), (b, 140, 30, 1, (0, -.03, .08)), (b, 90, 8, 1, (0, -.03, .08)), (b, 0, 35, 1, (0, -.03, .08))], .80, .80, 1, 620)
        H = (0, .19, .10); gallery(J(k + "-face"), [(b, 180, 62, 1, H), (b, 145, 40, 1, H), (b, 235, 35, 1, H)], .34, .34, 1, 760)
        if "crib" in o: gallery(J("crib-" + k), [([(o["crib"], I4), (o[k], T((0, 0, .5)))], y, t, 1, (0, 0, .55)) for y, t in ((180, 55), (120, 22), (90, 5))], 1.5, 1.5, 1, 760)
        if "stroller" in o: gallery(J("stroller-" + k), [([(o["stroller"], I4), (o[k], T((0, .02, LIE)) @ rx(.12 * (1 if 1 else -1)))], y, t, 1, (0, 0, .6)) for y, t in ((180, 42), (140, 25), (90, 5))], 1.4, 1.4, 1, 760)
    for k, c in (("crib", (0, 0, .55)), ("stroller", (0, -.05, .6))):
        if k in o: b = [(o[k], I4)]; gallery(J(k), [(b, y, t, 1, c) for y, t in ((35, 12), (215, 30), (90, 3), (0, 3))], 1.5, 1.5, 1, 720)
    if "stroller" in o: gallery(J("stroller-near"), [([(o["stroller"], I4)], y, t, 1, c) for y, t, c in ((200, 40, (0, .1, .85)), (70, 10, (0, 0, .30)), (160, 15, (0, -.3, .75)))], .75, .75, 1, 760)
    if "crib" in o: gallery(J("crib-near"), [([(o["crib"], I4)], y, t, 1, c) for y, t, c in ((180, 40, (0, .45, .65)), (20, 5, (.1, .6, .95)), (150, 25, (-.3, -.5, .6)))], .75, .75, 1, 760)


if __name__ == "__main__": main()
