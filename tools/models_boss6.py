"""Three bosses from the rubble, sculpted (2027-01-01, docs/dev/boss-models.md): Judge Bench, Duke Detour and the Spokesman, and what they throw:
gavel, law book, jury bench · traffic cone, sign, road roller, barrier · wheel.

    python -I tools/slots.py blender tools/models_boss6.py -- [judge duke spoke small] [--shots DIR]
        no names = all of them, writes theme/assets/mod-boss6.glb; names = only those, nothing written; --shots = sheets per boss, quickly

A piece s_rb_<n> takes the place of K.shape('rb_<n>') in theme/assets/cft-rubble.js: same origin, size and front (+y here = the game's -z).
Limbs hang from their joint at 0. Judge and Spokesman have a head of their own (origin = the neck, NECK below); all three have closed lids
(rb_<id>lids) and an open mouth (rb_<id>mouth) that lie over the open eyes and the closed mouth; origin: the neck, for the Duke his body.
The Duke's lamp (r .16 at 3.72) and the Spokesman's wheel are meshes of their own: the wheel turns round x, so his feet stand on the pegs of
its axle, the one place that stays where it is. Everything is built where it stands on the body and moved to its origin last (`moved`).
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boss3_kit
from boss3_kit import *
import models_boss3 as M3
from models_boss4 import cull
from models_boss3 import mottle, rrect, SNOW, INK, GOLD, GOLD2, BRASS, STEEL

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-boss6.glb")
sin, cos = math.sin, math.cos
IRON, OAK, OAK2 = 0x2c3038, 0xa06a34, 0x6e4219
NECK = dict(judge=Vector((0, 0, 2.6)), spoke=Vector((0, .05, 2.9)), duke=Vector((0, 0, 0)))
FINE = 1.0   # 1.4 while a boss is built: rounder turnings, twice the clay


class P(boss3_kit.B):
    """The pen of boss3_kit, finer where FINE says so."""
    def lathe(self, prof, col, k, seg=20, *a, **kw): return super().lathe(prof, col, k, int(seg * FINE) if seg >= 9 else seg, *a, **kw)
    def tube(self, pts, r, col, k, seg=6): return super().tube(pts, r, col, k, seg + 2 if FINE > 1 and seg >= 5 else seg)
    def ring(self, R0, r, col, k, seg=18, ts=5, *a, **kw): return super().ring(R0, r, col, k, int(seg * FINE), ts + (1 if FINE > 1 else 0), *a, **kw)
    def clay(self, fn, col, k, n, vox=.04, *a, **kw): return super().clay(fn, col, k, int(n * FINE * FINE), vox / FINE ** .8, *a, **kw)


lerp = lambda a, b, t: a + (b - a) * t
bell = lambda x, w: math.exp(-(x / w) ** 2)
step = lambda a, b, x: float(ss(a, b, x))


# ------------------------------------------------------------------ what more than one of them needs
def hull(p, fn, na, nz, col, k, sharp=None):
    """A closed skin round z: fn(a, t) -> point, a = 0 in front and growing towards +x, t = 0 below."""
    vs = [tuple(fn(i / na * TAU, j / nz)) for j in range(nz + 1) for i in range(na)]
    fs = [(j * na + i, j * na + (i + 1) % na, (j + 1) * na + (i + 1) % na, (j + 1) * na + i) for j in range(nz) for i in range(na)] + [tuple(range(na)), tuple(nz * na + i for i in range(na))]
    return p.mesh(vs, fs, col, k, None, True, sharp, True)


def slab(p, pts, a, b, col, k, sharp=.8, mat=None, way=lambda u, v, h: (u, v, h)):
    """An outline (u, v) from height a to height b; way puts it in space."""
    n = len(pts); return p.mesh([way(u, v, h) for h in (a, b) for u, v in pts], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], col, k, mat, True, sharp, True)


def wood(c=OAK, c2=OAK2, seed=0, ax=0):
    """Grain along the axis ax."""
    def f(co, no):
        q = co.copy(); q[:, ax] *= .22; n = fbm(q, 9, seed); return mix(rgb(c)[None] * (1 + .16 * fbm(co, 1.5, seed + 5))[:, None], rgb(c2)[None], ss(-.02, .30, n) * .8)
    return f


def plank(p, L, h, t, m, seed=0, n=12, c=OAK, c2=OAK2, grain=3, r=1):
    """A board along x, h high, t thick, its edges worn round; grain laid on its front and its back."""
    sec = rrect(t, h, min(t, h) * .32, r); rd = random.Random(seed); w = len(sec); vs = []; wob = lambda x: .012 * sin(x / L * 10 + seed * 2)
    for i in range(n + 1): u = i / n * 2 - 1; e = 1 - .10 * max(0, abs(u) - .93) / .07; vs += [(u * L / 2, y * e, z * e + wob(u * L / 2)) for y, z in sec]
    p.mesh(vs, [(i * w + j, (i + 1) * w + j, (i + 1) * w + (j + 1) % w, i * w + (j + 1) % w) for i in range(n) for j in range(w)] + [tuple(range(w)), tuple(n * w + j for j in range(w))], wood(c, c2, seed), WOOD, m, True, .8, True)
    for s in (-1, 1):
        for g in range(grain):
            x0 = rd.uniform(-.44, .1) * L; x1 = x0 + rd.uniform(.25, .45) * L; z = rd.uniform(-.3, .3) * h; a = rd.uniform(-.06, .06) * h; ww = h * .035; vs = []
            for i in range(5): x = lerp(x0, x1, i / 4); zz = z + a * sin(i * 1.4) + wob(x); vs += [(x, s * (t / 2 + .003), zz + q * ww * sin(PI * (i + .25) / 4.5)) for q in (-1, 1)]
            o = p.mesh(vs, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(4)], c2, WOOD, m); p._out(o, (p.M @ m).to_3x3() @ Vector((0, s, 0)))


def strip(p, L, h, t, m, n, cols, shear=.8, k=PLASTIC, r=1):
    """A rounded board along x with n slanting stripes."""
    sec = rrect(t, h, min(t, h) * .42, r); w = len(sec); q = abs(shear) * h / 2; e = lambda i, z: max(-L / 2, min(L / 2, -L / 2 - q + (L + 2 * q) * i / n + shear * z)) if 0 < i < n else (-L / 2 if i == 0 else L / 2)
    for i in range(n):
        vs = [(e(j, z), y, z) for j in (i, i + 1) for y, z in sec]; fs = [(j, w + j, w + (j + 1) % w, (j + 1) % w) for j in range(w)] + ([tuple(range(w))] if i == 0 else []) + ([tuple(w + j for j in range(w))] if i == n - 1 else [])
        o = p.mesh(vs, fs, cols[i % len(cols)], k, m, True, .9); c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices); ax = (p.M @ m).to_3x3() @ Vector((1, 0, 0)); s = 0
        for f in o.data.polygons: d = f.center - c; d = d - ax * d.dot(ax); s += f.normal.dot(d)
        if s < 0: o.data.flip_normals()


def words(p, on, s, size, x, z, col, k=PLASTIC, off=.008, side=1, res=2, tilt=0):
    """Letters pressed onto a skin, read from the front (side = -1: from behind)."""
    t = p.text(s, size, I4, col, k, 0, res); r = ry(tilt)
    for v in t.data.vertices: q = r @ v.co; c, no = on.front(x + side * q.x, z + q.z, side); v.co = c + no * off
    p._out(t, (0, side, 0)); return t


def moved(name, q, by):
    """The pen q with all its parts shifted to the piece's own origin."""
    p = P("s_rb_" + name); adopt(p, q, T(-by)); return p


def adopt(p, q, m):
    """The parts of another pen, put where m says (their colours are functions of the old place)."""
    inv = np.array(m.inverted())
    for o, c, k in q.parts:
        o.data.transform(m); p.parts.append((o, (lambda co, no, c=c: c(co @ inv[:3, :3].T + inv[:3, 3], no)) if callable(c) else c, k))


def skinof(fn):
    """The skin a head is made on, without keeping it."""
    q = P("tmp"); h = fn(q); s = Skin(h); [bpy.data.objects.remove(o) for o, _, _ in q.parts]; return s


def dense(pts, n=4):
    """More points along an outline, so that it lies on a curved skin."""
    return [tuple(Vector(a).lerp(Vector(b), i / n)) for a, b in zip(pts, pts[1:] + pts[:1]) for i in range(n if (Vector(a) - Vector(b)).length > .05 else 1)]


def brow(p, pts, r, col, n=200, hair=.014, f=70):
    m = len(pts) * 2 - 1; p.clay(lambda q: q.tube(smooth(pts, 2), [r * (.30 + .70 * sin(PI * (i + .6) / (m + .2)) ** .6) for i in range(m)], 0, 0, 9), col, HAIR, n, .020, 1, lambda co, no: hair * np.sin((co[:, 2] - np.abs(co[:, 0]) * .6) * f))


def lids(name, by, eyes, col, lash, k=SKIN, seg=20):
    """Closed eyes: a shell over each eyeball (eyes = their frames), a line of lashes on its edge, a crease."""
    q = P("tmp")
    for m in eyes:
        r = m @ rx(-1.16); q.lathe([(1.0, -.03), (1.12, -.05), (1.185, 0), (1.175, .12)] + [(1.175 * cos(a), 1.175 * sin(a)) for a in (.3, .55, .85, 1.15, 1.4)] + [(1e-5, 1.175)], col, k, seg, r)
        q.tube([r @ Vector((cos(t) * 1.17, sin(t) * 1.20, -.02)) for t in [PI * (.05 + .9 * i / 12) for i in range(13)]], [.012 * (.4 + .6 * sin(PI * (.05 + .9 * i / 12))) for i in range(13)], lash, HAIR, 5)
        for i in range(5): t = PI * (.22 + .14 * i); a = Vector((cos(t) * 1.19, sin(t) * 1.20, -.02)); q.tube([r @ a, r @ (a * 1.10 + Vector((0, 0, -.10))), r @ (a * 1.22 + Vector((cos(t) * .1, 0, -.10)))], [.010, .008, .002], lash, HAIR, 4)
        q.tube([r @ (Vector((cos(t) * cos(.55), sin(t) * cos(.55), sin(.55))) * 1.18) for t in [PI * (.15 + .7 * i / 8) for i in range(9)]], [.002, .006, .008, .009, .009, .009, .008, .006, .002], lambda co, no: mix(rgb(col)[None].repeat(len(co), 0), rgb(lash)[None], np.full(len(co), .35)), k, 4)
    return moved(name, q, by)


def talk(name, by, on, x0, z0, w, h, lip, off, r=.026, curve=.0, teeth=6, low=2, gone=None, tongue=0xc8505e):
    """An open mouth laid over the closed one: lips, the dark, a tongue, teeth. w, h = half its size, off = how far in front of the skin."""
    q = P("tmp"); n = 32
    def at(u, v, o): c, no = on.front(x0 + u * w, z0 + v * h * (1.12 if v < 0 else .9) + curve * u * u); return c + no * o
    rim = [(cos(i / n * TAU), sin(i / n * TAU)) for i in range(n)]; sh = [(1, 0), (.86, -.012), (.6, -.020), (.3, -.022)]
    vs = [at(u * f, v * f, off + d) for f, d in sh for u, v in rim] + [at(0, 0, off - .022)]; o = q.on_(vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)] + [(3 * n + i, 3 * n + (i + 1) % n, 4 * n) for i in range(n)], lambda co, no: mix(rgb(0x6a1822)[None].repeat(len(co), 0), rgb(0x26060c)[None], ss(1.0, .5, np.hypot((co[:, 0] - x0) / w, (co[:, 2] - z0) / h))), MATTE); q._out(o, (0, 1, 0))
    o = q.on_([at(u * f, v * f, off + d) for f, d in ((1.0, .004), (1.10, -.02), (1.06, -off - .01)) for u, v in rim], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(2) for i in range(n)], lip, SKIN); q._out(o, (0, 1, 0)) if sum(f.normal.dot(f.center - Vector((x0, 0, z0))) for f in o.data.polygons) > 0 else o.data.flip_normals()
    c = [at(u, v, off + .004) for u, v in rim]; m = len(c); vs = []   # the lips, fuller below
    for i, a in enumerate(c):
        t = (c[(i + 1) % m] - c[i - 1]).normalized(); no = Vector((0, 1, 0)); s = t.cross(no).normalized(); rr = r * (.80 + .45 * max(0, -rim[i][1]) + .15 * max(0, rim[i][1]) * abs(rim[i][0]) * 2); vs += [a + s * cos(b) * rr + no * sin(b) * rr for b in [j / 9 * TAU for j in range(9)]]
    q.mesh(vs, [(i * 9 + j, (i + 1) % m * 9 + j, (i + 1) % m * 9 + (j + 1) % 9, i * 9 + (j + 1) % 9) for i in range(m) for j in range(9)], lip, SKIN, None, True, None, True)
    tc = at(0, -.52, off - .004); q.clay(lambda g: [g.ball(tc.x - .22 * w, tc.y, tc.z, .36 * w, .030, .40 * h, seg=14), g.ball(tc.x + .22 * w, tc.y, tc.z, .36 * w, .030, .40 * h, seg=14)], tongue, WET, 130, .013, 1)
    for s, cnt, v, hh in ((1, teeth, .70, .30), (-1, low, -.80, .20)):
        for i in range(cnt):
            if s > 0 and i == gone: continue
            u = (i - (cnt - 1) / 2) * (1.36 / max(teeth, 1)); e = at(u, v * math.sqrt(max(0, 1 - u * u * .8)), off + .004); q.ball(*e, .60 * w / teeth * 1.10, .018, hh * h * (1 - .25 * abs(u)), 0xe4dfcc, WET, 9, 6)
    return moved(name, q, by)


# ================================================================== Judge Bench
ROBE, ROBE2, SCARLET, FACE, WIG, WIG2 = 0x3b3256, 0x1f1a30, 0xa81830, 0xe2a880, 0xd6cdb8, 0x9a8d74
JEYE = [T((s * .185, .315, 3.05)) @ rz(-s * .24) for s in (-1, 1)]
JE = D(.135, .115, .135)


def curl(p, m, L, r, n=30):
    """A roll of the wig along m's z: a sausage with a snail at its end."""
    p.lathe([(1e-5, -L / 2), (r * .68, -L / 2 + r * .16), (r * .92, -L / 2 + r * .36), (r, -L / 2 + r * .7), (r * .95, -L * .08), (r * 1.03, L * .1), (r, L / 2 - r * .45), (r * .84, L / 2 - r * .06), (r * .3, L / 2 - r * .10), (1e-5, L / 2 - r * .10)],
            lambda co, no: mix(rgb(WIG)[None] * (1 + .10 * fbm(co, 7))[:, None], rgb(WIG2)[None], ss(.10, .5, fbm(co * 1.0, 11, 3)) * .55), HAIR, 15, m)
    s = 1; p.tube([m @ Vector((cos(a) * q, sin(a) * q, s * (L / 2 - r * .06))) for i in range(n) for a, q in [(i / (n - 1) * 2.1 * TAU, r * (.10 + .74 * i / (n - 1)))]], r * .115, 0xe4dcc8, HAIR, 4)
    for a in (.3, 1.7, 3.4, 4.9): p.tube([m @ Vector((cos(a + t * .5) * r * 1.0, sin(a + t * .5) * r * 1.0, lerp(-L * .38, L / 2 - r * .5, t))) for t in (0, .25, .5, .75, 1)], [.002, r * .05, r * .06, r * .05, .002], WIG2, HAIR, 3)


def robe(p):
    K0 = [(0, 1.02), (.12, .97), (.30, .86), (.45, .80), (.62, .74), (.80, .64), (.92, .55), (1, .42)]
    def f(a, t):
        z = .03 + t * 2.22; r = float(np.interp(t, [q for q, _ in K0], [q for _, q in K0])); w = step(.95, .25, t)
        fo = sin(a * 12 + 1.5 * sin(t * 4)); r *= 1 + .066 * w * (fo if fo < 0 else fo ** 1.5) + .03 * w * sin(a * 5 + 1)
        r += .17 * bell(z - .92, .26) * (bell(a - .42, .34) + bell(a - TAU + .42, .34)) + .10 * bell(z - 1.35, .35) * max(0, cos(a)) ** 2   # knees under the cloth, a good lunch above them
        x, y = sin(a) * r, cos(a) * r; return (x, max(y, -.57 + .012 * sin(a * 9)), z)
    def col(co, no):
        c = mix(rgb(ROBE)[None] * (1 + .14 * fbm(co, 2.4))[:, None], rgb(0x5d4f86)[None], ss(.2, .9, no[:, 2]) * .5); return mix(c, rgb(ROBE2)[None], ss(.75, .0, co[:, 2]) * .6)
    b = hull(p, f, 120, 26, col, CLOTH)
    sh = p.clay(lambda q: [q.ball(0, -.02, 2.13, .68, .42, .33, seg=26, rings=14)] + [q.ball(s * .60, -.01, 2.16, .22, .25, .22, seg=16, rings=10) for s in (-1, 1)], col, CLOTH, 700, .035, 2, lambda co, no: .014 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 16) * ss(2.35, 2.1, co[:, 2]))
    return Skin(b, sh)


def judge():
    p = P("s_rb_judge"); on = robe(p)
    # ------ the bench he has grown together with: cast iron ends, seat and back
    for i, z in enumerate((1.90, 2.12, 2.34)): plank(p, 2.60, .175, .085, T((0, -.655, z)) @ rx(.05), i, 16, (OAK, 0xb07a40, 0x94602c)[i], r=2)
    for i, y in enumerate((-.10, -.32, -.54)): plank(p, 2.52, .175, .075, T((0, y, .74)) @ rx(-PI / 2), 5 + i, 8, (OAK, 0x94602c, 0xb07a40)[i], OAK2, 1)
    for s in (-1, 1):
        x = s * 1.05
        p.rope([(x, -.76, .03), (x, -.70, .30), (x, -.66, .70), (x, -.74, 1.20), (x, -.745, 1.75), (x, -.745, 2.42)], [.050, .045, .050, .045, .048, .045], IRON, METAL, 7, 3)
        p.rope([(x, -.66, .67), (x, -.30, .66), (x, .02, .67), (x, .10, .56), (x, .03, .32), (x, .10, .03)], [.045, .042, .045, .05, .042, .05], IRON, METAL, 7, 3)
        p.rope([(x, .05, .44), (x, -.12, .30), (x, -.33, .30), (x, -.40, .42), (x, -.31, .50), (x, -.25, .43)], [.030, .032, .030, .028, .026, .024], IRON, METAL, 5, 3); p.rope([(x, -.68, .46), (x, -.56, .28), (x, -.44, .30)], .026, IRON, METAL, 5, 3)
        for y in (-.76, .10): p.lathe([(.085, 0), (.085, .03), (.05, .055)], IRON, METAL, 10, T((x, y, .0)))
        p.lathe([(.055, 0), (.07, .02), (.045, .05), (.085, .09), (.105, .15), (.085, .21), (.03, .245), (1e-5, .25)], GOLD, METAL, 14, T((x, -.72, 2.40)))
        for z in (1.90, 2.12, 2.34): p.lathe([(.032, 0), (.030, .018), (1e-5, .026)], BRASS, METAL, 7, T((x, -.606, z)) @ rx(-PI / 2)); p.lathe([(.032, 0), (.030, .018), (1e-5, .026)], BRASS, METAL, 7, T((x, -.785, z)) @ rx(PI / 2))
    # the little plate on the back of every bench
    q = slab(p, rrect(.86, .17, .03, 2), -.700, -.722, GOLD, METAL, .5, None, lambda u, v, h: (u, h, 2.12 + v)); words(p, Skin(q), "THE COURT IS SITTING", .078, 0, 2.12, 0x3a2410, PLASTIC, .004, -1, 1)
    # ------ the scarlet stole, its fringes, the white bands
    for s in (-1, 1):
        e = [on.front(s * x, z)[0] for x, z in ((.33, 2.36), (.285, 2.20), (.24, 1.95), (.19, 1.6), (.18, 1.2), (.20, .85), (.21, .55), (.22, .36))]
        p.ribbon(on, e, [.17, .17, .18, .20, .21], SCARLET, CLOTH, .030, 4, True)
        for d in (-1, 1): p.ribbon(on, [a + Vector((d * .068, 0, 0)) for a in e], .022, GOLD, METAL, .044, 4)
        for i in range(7): c, no = on.front(s * .22 + (i - 3) * .029, .36); p.tube([c + no * .02, c + no * .035 + Vector((0, 0, -.05)), c + no * .035 + Vector((0, 0, -.10))], [.012, .016, .018], GOLD if i % 2 else GOLD2, METAL, 5)
        P4 = [on.front(x, z)[0] for x, z in ((s * .03, 2.42), (s * .15, 2.40), (s * .245, 1.93), (s * .05, 1.90))]; q = smooth(P4[:2] + [P4[2]], 4)[:-1] + smooth([P4[2], P4[3]], 4)[:-1] + smooth([P4[3], P4[0]], 4)[:-1]
        p.patch(on, q, SNOW, CLOTH, .060, (0, -1, 0), (1, .8, .5)); bo = Skin(p.parts[-1][0])
        for t in (.30, .62): p.ribbon(bo, [P4[0].lerp(P4[1], t) + Vector((0, .1, -.05)), P4[3].lerp(P4[2], t) + Vector((0, .1, .04))], .014, 0xa8a294, CLOTH, .006, 4)
        p.ribbon(bo, [P4[3].lerp(P4[2], t) + Vector((0, .1, .03)) for t in (.08, .5, .92)], .010, 0xa8a294, CLOTH, .006, 3)
    c, no = on.front(0, 1.52); p.chain([on.front(x, z)[0] + Vector((0, .035, 0)) for x, z in ((-.30, 2.16), (-.20, 1.82), (0, 1.62), (.20, 1.82), (.30, 2.16))], .030, GOLD, METAL, 15, .3, 7)
    p.lathe([(.13, -.02), (.135, .01), (.115, .03), (.10, .02), (1e-5, .025)], GOLD, METAL, 18, T(c + Vector((0, .05, 0))) @ rx(-PI / 2 + .1)); w = lambda x, z: c + Vector((x, .087, z))   # the scales of justice, a little to one side
    p.tube([w(0, -.06), w(0, .06)], .010, INK, METAL, 5); p.tube([w(-.065, .030), w(.065, .050)], .009, INK, METAL, 5); [p.ball(*w(x, z), .030, .010, .014, INK, METAL, 9, 5) for x, z in ((-.06, -.015), (.06, .005))]
    # ------ slippers under the hem: this is his living room
    for s in (-1, 1):
        tart = lambda co, no: mix(rgb(0xb43038)[None] * (1 + .1 * fbm(co, 5))[:, None], rgb(0x5a1420)[None], ss(.06, .02, co[:, 2]))
        p.clay(lambda q: [q.ball(s * .30, .98, .105, .155, .24, .10, seg=16), q.ball(s * .30, 1.02, .13, .13, .17, .10, seg=16)], tart, CLOTH, 480, .022, 2); p.clay(lambda q: q.ball(s * .30, 1.14, .235, .055, .055, .05, seg=10), 0xe0c060, HAIR, 190, .013, 2, lambda co, no: .007 * np.sin(co[:, 0] * 110) * np.sin(co[:, 2] * 110 + co[:, 1] * 70))
    # ------ a friend from the park
    adopt(p, M3.pigeon(), T((-1.05, -.70, 2.585)) @ rz(.55) @ D(.56)); ow = Skin(*[o for o, _, k in p.parts if k == WOOD])
    for i, q in enumerate(((-.86, -.60, 2.40), (-.92, -.30, .80), (1.16, -.5, .80))): p.blot(ow, q, .07 - i * .010, SNOW, MATTE, .010, 11, i)
    return p


def jface(p):
    def head(q):
        q.ball(0, -.02, 3.02, .42, .41, .44, seg=24, rings=14); q.ball(0, .13, 2.74, .30, .27, .22, seg=18)
        for s in (-1, 1): q.ball(s * .245, .20, 2.76, .165, .17, .19, seg=16); q.ball(s * .22, .30, 2.93, .13, .09, .09, seg=14)
        q.ball(0, .25, 2.60, .15, .13, .10, seg=14); q.tube([(0, -.02, 2.72), (0, -.04, 2.32)], [.24, .27], 0, 0, 16)
    def skin(co, no):
        c = rgb(FACE)[None] * (1 + .05 * fbm(co, 4))[:, None]; c = mix(c, rgb(0xc8604c)[None], ss(.20, .06, np.hypot(np.abs(co[:, 0]) - .25, co[:, 2] - 2.83)) * ss(0, .2, co[:, 1]) * .55); return mix(c, rgb(0xa86a52)[None], ss(2.62, 2.45, co[:, 2]) * .5)
    return p.clay(head, skin, SKIN, 1100, .034, 3)


def judgehead():
    """Long, soft, and nearly asleep."""
    p = P("tmp"); hs = Skin(jface(p))
    def nose(q): q.tube([(0, .36, 3.10), (0, .44, 2.98), (0, .52, 2.87), (0, .53, 2.79)], [.055, .075, .105, .10], 0, 0, 14); q.ball(0, .54, 2.82, .125, .12, .115, seg=16); [q.ball(s * .09, .46, 2.80, .065, .075, .055) for s in (-1, 1)]
    p.clay(nose, lambda co, no: mix(rgb(FACE)[None] * 1.02, rgb(0xc4483c)[None], ss(.2, .02, np.hypot(co[:, 1] - .62, co[:, 2] - 2.82)) * .75), SKIN, 480, .022, 2)
    for s, e in zip((-1, 1), JEYE):
        p.eye(e @ JE, (-s * .05, -.42), iris=0x6a8a5a, lid=0xc07e5c, lidk=SKIN, up=.16 if s < 0 else -.06, low=.62, slant=-s * .22, seg=18)
        for i, (w, d) in enumerate(((.14, .145), (.15, .195))): p.rope([e @ Vector((a * w, .085 - .05 * a * a, -d + .05 * a * a)) for a in (-1, -.4, .4, 1)], [.008, .022 - i * .004, .022 - i * .004, .006], 0xb06c50, SKIN, 6, 3)   # bags under the eyes: two each
        brow(p, [(s * .06, .46, 3.20), (s * .16, .50, 3.265), (s * .29, .45, 3.265), (s * .40, .34, 3.19), (s * .45, .30, 3.09)], .055, SNOW, 300, .016, 80)
        for i, (x, z, L) in enumerate(((.12, 3.27, .09), (.22, 3.30, .11), (.32, 3.28, .12), (.41, 3.19, .12))): a = Vector((s * x, .47 - .5 * max(0, x - .2), z)); p.rope([a, a + Vector((s * .03, .05, L * .5)), a + Vector((s * .09, .06, L * .62))], [.016, .012, .002], SNOW, HAIR, 5, 2)
        # half moon glasses, far down the nose
        g = T((s * .150, .590, 2.955)) @ rz(-s * .26) @ rx(-PI / 2 - .10); p.ring(.125, .012, GOLD, METAL, 14, 6, g, 0, PI); p.tube([g @ Vector((-.125, 0, 0)), g @ Vector((.125, 0, 0))], .012, GOLD, METAL, 6); p.rope([g @ Vector((s * .125, 0, 0)), (s * .38, .38, 2.99), (s * .47, .12, 3.02)], .010, GOLD, METAL, 5, 3)
        p.ribbon(hs, [hs.front(s * x, z)[0] for x, z in ((.14, 2.80), (.20, 2.75), (.235, 2.68), (.24, 2.61))], [.005, .018, .005], 0xa8654a, SKIN, .006, 4)
    for i, z in enumerate((3.235, 3.285)): p.ribbon(hs, [hs.front(x, zz)[0] for x, zz in ((-.13, z), (0, z + .012), (.13, z))], [.004, .013, .004], 0xa8654a, SKIN, .005, 5)
    p.rope([(-.035, .605, 2.945), (0, .635, 2.965), (.035, .605, 2.945)], .012, GOLD, METAL, 6, 3)
    c = [hs.front(x, z)[0] for x, z in ((-.20, 2.615), (-.11, 2.655), (0, 2.665), (.11, 2.655), (.20, 2.615))]; p.ribbon(hs, c, [.012, .034, .040, .034, .012], 0x5a1a20, SKIN, .010, 4); p.rope([a + Vector((0, .010, -.030)) for a in c[1:4]], [.014, .026, .014], 0xc0604e, SKIN, 8, 5)
    # ------ the wig: a parting, and curls that were last done in eighteen ninety
    def cap(q):
        q.ball(0, -.07, 3.28, .555, .50, .365, seg=28, rings=16)
        for s in (-1, 1): q.tube([(s * .20, .30, 3.43), (s * .40, .20, 3.32), (s * .47, .10, 3.10), (s * .49, .0, 2.80), (s * .50, -.05, 2.45)], [.10, .125, .12, .11, .09], 0, 0, 14)
        q.ball(0, -.24, 2.86, .47, .28, .48, seg=20, rings=14)
    def carve(co):
        f = ss(.02, .10, co[:, 1]) * ss(3.36, 3.30, co[:, 2] + .35 * np.abs(co[:, 0])) * ss(.42, .28, np.abs(co[:, 0])); co = co.copy(); co[:, 1] -= f * .22; return co
    wave = lambda co: np.sin(co[:, 1] * 52 + np.abs(co[:, 0]) * 14 + co[:, 2] * 8)
    p.clay(cap, lambda co, no: mix(rgb(WIG)[None] * (1 + .10 * fbm(co, 6))[:, None], rgb(WIG2)[None], ss(-.15, -.9, wave(co)) * .6), HAIR, 2000, .026, 1, lambda co, no: .013 * wave(co) * ss(.03, .10, np.abs(co[:, 0])) * ss(.36, .22, co[:, 1]) - .040 * ss(.045, .0, np.abs(co[:, 0])) * ss(3.3, 3.4, co[:, 2]), warp=carve)
    for s in (-1, 1):
        for i in range(4): curl(p, T((s * (.500 + i * .035), .05 + .012 * i, 3.14 - i * .235)) @ rz(-s * .18) @ rx(-PI / 2), .48, .132 + .004 * i)
        for i in range(3): curl(p, T((s * .23, -.46, 3.10 - i * .25)) @ rz(s * .30) @ ry(s * PI / 2), .46, .128, 16)
        p.clay(lambda q: [q.ball(s * .10, -.58, 2.49, .10, .035, .065, seg=14, rot=ry(-s * .3))], 0x2a2440, CLOTH, 120, .016, 1); p.ribbon(Skin(p.parts[-1][0]), [(s * .05, -.7, 2.49), (s * .17, -.7, 2.51)], .012, 0x14101e, CLOTH, .006, 3)
    p.lathe([(.05, 0), (.085, -.06), (.095, -.16), (.06, -.27), (1e-5, -.33)], WIG, HAIR, 12, T((0, -.54, 2.48)) @ rx(-.25)); p.ball(0, -.59, 2.48, .045, .04, .045, INK, CLOTH, 10, 6)
    return moved("judgehead", p, NECK["judge"])


judgelids = lambda: lids("judgelids", NECK["judge"], [e @ JE for e in JEYE], 0xd29470, 0x6a3c2a)
judgemouth = lambda: talk("judgemouth", NECK["judge"], skinof(jface), 0, 2.630, .150, .092, 0xc0604e, .052, .024, -.02, 6, 2, 1)


def judgearm(s):
    def f():
        p = P("s_rb_judgearm" + ("g" if s > 0 else ""))
        def sl(q): q.tube([(0, 0, .03), (0, 0, -.12), (0, -.01, -.35), (0, -.02, -.56), (0, -.03, -.74)], [.17, .195, .185, .215, .262], 0, 0, 20); q.ball(0, 0, .0, .20, .20, .17, seg=16)
        p.clay(sl, lambda co, no: mix(rgb(ROBE)[None] * (1 + .14 * fbm(co, 4))[:, None], rgb(ROBE2)[None], ss(-.45, -.75, co[:, 2]) * .6), CLOTH, 620, .030, 1, lambda co, no: .016 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 9) * ss(-.25, -.6, co[:, 2]) + .010 * np.sin(co[:, 2] * 38 + co[:, 0] * 8) * ss(-.5, -.2, co[:, 2]))
        p.lathe([(.10, -.70), (.20, -.735), (.268, -.77), (.285, -.755), (.285, -.71), (.262, -.685)], SCARLET, CLOTH, 22, T((0, -.03, 0))); p.ring(.284, .012, GOLD, METAL, 20, 4, T((0, -.03, -.698)))
        p.lathe([(.11, -.72), (.155, -.73), (.165, -.79), (.15, -.845), (.11, -.85)], SNOW, CLOTH, 16); p.stud(Skin(p.parts[-1][0]), (s * .2, 0, -.80), .018, .016, GOLD, METAL, 8)
        p.hand(T((0, .0, -.76 if s < 0 else -.735)), s, mottle(FACE, .08, 6), SKIN, .95, "fist" if s > 0 else "open", 560)
        if s < 0: return p
        z = -.944; p.lathe([(.03, -.16), (.062, -.14), (.066, -.09), (.045, -.05), (.05, .15), (.042, .5), (.05, .76), (.07, .80), (.07, .85)], wood(0x7e4a22, 0x4a2610, 2, 1), WOOD, 11, T((0, 0, z)) @ rx(-PI / 2)); gavelhead(p, T((0, 1.05, z)) @ ry(PI / 2), .225, .40, 20); return p   # the small gavel
    return f


def gavelhead(p, m, r, h, seg):
    """The hammer along m's z, h to either side."""
    q = [(1e-5, -1), (.72, -1), (.86, -.975), (.92, -.90), (.92, -.66), (.80, -.62), (.76, -.56), (.84, -.42), (.90, 0), (.84, .42), (.76, .56), (.80, .62), (.92, .66), (.92, .90), (.86, .975), (.72, 1), (1e-5, 1)]
    p.lathe([(a * r, b * h) for a, b in q], wood(0x82481f, 0x4a2610, 4, 0), WOOD, seg, m)
    for s in (-1, 1): p.lathe([(.90 * r, h * (s * .78 - .085)), (r, h * (s * .78 - .07)), (r, h * (s * .78 + .07)), (.90 * r, h * (s * .78 + .085))], GOLD, METAL, seg, m)


def gavel():
    p = P("s_rb_gavel"); gavelhead(p, T((0, 0, 1.0)) @ ry(PI / 2), 1.05, 1.5, 24); on = Skin(p.parts[0][0])
    p.lathe([(.30, .80), (.30, .98), (.17, 1.10), (.15, 1.6), (.19, 2.5), (.17, 3.3), (.22, 3.8), (.24, 4.0), (.16, 4.16), (1e-5, 4.2)], wood(0x7e4a22, 0x4a2610, 2, 1), WOOD, 12, T((0, 0, 1.2)) @ rx(PI / 2)); p.lathe([(.31, .88), (.345, .92), (.345, 1.02), (.30, 1.06)], GOLD, METAL, 12, T((0, 0, 1.2)) @ rx(PI / 2))
    for s in (-1, 1): p.eye(T((s * .33, .82, 1.24)) @ rz(-s * .1) @ D(.20, .13, .22), (-s * .25, -.35), iris=None, lid=0x6a3816, lidk=WOOD, up=.50, slant=s * .40, pupil=.5, seg=11)   # it does not want to do this either
    p.ribbon(on, [(-.28, 1, .70), (-.10, 1, .80), (.10, 1, .80), (.28, 1, .70)], [.02, .085, .085, .02], 0x2c120a, MATTE, .02, 3); return p


def book():
    p = P("s_rb_book"); n = 6; sec = [(.47, -.135)] + [(.47 - .05 * sin(PI * i / n), -.135 + .27 * i / n) for i in range(1, n)] + [(.47, .135), (-.46, .135), (-.46, -.135)]; way = lambda x, z, y: (x, y, z)   # the leaves, hollow at the edge
    slab(p, sec, -.62, .62, 0xcfc3a0, MATTE, .7, None, way)
    for z in (-.09, -.045, .0, .045, .09):
        for y in (-.623, .623): p._out(p.mesh([(-.44, y, z - .006), (.43, y, z - .006), (.43, y, z + .006), (-.44, y, z + .006)], [(0, 1, 2, 3)], 0x9c8c62, MATTE), (0, y, 0))
    for s in (-1, 1): p.box(1.05, 1.35, .06, 0, 0, s * .165, mottle(0x8c1c2c, .16, 5), CLOTH, .022)
    sp = [(-.46 - .085 * sin(PI * i / 8) ** .7, -.19 + .38 * i / 8) for i in range(9)]; slab(p, sp + [(-.44, .14), (-.44, -.14)], -.67, .67, 0x5a0f1c, CLOTH, .8, None, way)   # the round spine with its ribs
    for y in (-.45, -.15, .15, .45): p.tube([(x - .012, y, z) for x, z in sp], .024, GOLD, METAL, 5)
    for s in (-1, 1):
        on = lambda x, y: (x, y, s * .199)
        for x, y in ((-.47, -.62), (.47, -.62), (.47, .62), (-.47, .62)): a, b = math.copysign(.17, -x), math.copysign(.17, -y); p._out(p.mesh([on(x + math.copysign(.045, x), y + math.copysign(.045, y)), on(x + math.copysign(.045, x), y + b), on(x + a, y + math.copysign(.045, y))], [(0, 1, 2)], GOLD, METAL), (0, 0, s))
        q = rrect(.74, 1.0, .05, 2); w = len(q); p._out(p.mesh([on(x * f, y * (1 - (1 - f) * .74)) for f in (1, .95) for x, y in q], [(i, (i + 1) % w, w + (i + 1) % w, w + i) for i in range(w)], GOLD, METAL), (0, 0, s))
        for t, size, y in (("THE LAW", .175, .25), ("VOL. 9", .13, .02), ("(heavy)", .105, -.22)):
            o = p.text(t, size, I4, 0xf0c050, METAL, 0, 1)
            for v in o.data.vertices: v.co = Vector((-v.co.x * s, y + v.co.z, s * .201))   # text() faces +y with its left at +x
            p._out(o, (0, 0, s))
    p.rope([(.12, -.60, .0), (.12, -.74, -.02), (.15, -.82, -.10)], [.022, .022, .03], 0xd0a030, CLOTH, 5, 2); return p


def bench():
    """One of twelve good benches and true: a juror."""
    p = P("s_rb_bench")
    for i, y in enumerate((.20, .0, -.20)): plank(p, 1.90, .175, .085, T((0, y, .555)) @ rx(-PI / 2), i, 6, (0xb07a40, OAK, 0x94602c)[i], OAK2, 1)
    for i, z in enumerate((.82, 1.08)): plank(p, 1.90, .22, .085, T((0, -.27 - .05 * i, z)) @ rx(.15), 4 + i, 6, (0x94602c, OAK)[i], OAK2, 1)
    for s in (-1, 1):
        x = s * .80; p.rope([(x, -.36, .02), (x, -.29, .25), (x, -.25, .50), (x, -.33, .85), (x, -.40, 1.17)], .042, IRON, METAL, 6, 2); p.rope([(x, -.25, .49), (x, .10, .48), (x, .25, .42), (x, .21, .22), (x, .29, .02)], .042, IRON, METAL, 6, 2)
        p.rope([(x, -.28, .80), (x, .05, .84), (x, .25, .80), (x, .24, .70), (x, .16, .72)], [.035, .04, .04, .03, .02], IRON, METAL, 6, 2)
        p.eye(T((s * .27, -.235, 1.06)) @ rx(.10) @ D(.135, .085, .135), (-s * .2, -.10), iris=None, lid=0x8a5526, lidk=WOOD, up=.40, slant=s * .45, pupil=.44, seg=11)
    p.rope([(-.20, -.205, .79), (-.07, -.200, .825), (.07, -.200, .825), (.20, -.205, .79)], [.010, .024, .024, .010], 0x2c160c, MATTE, 5, 2); return p


# ================================================================== Duke Detour
ORG, ORG2, ORG3, CREAM, CAPE, CAPE2, TACHE = 0xfa7614, 0xdc5a0c, 0xff9a3c, 0xd6cab0, 0xa82420, 0x5f1014, 0x36200f
RUB = lambda co, no: mix(mix(rgb(ORG)[None] * (1 + .10 * fbm(co, 2.4))[:, None], rgb(ORG3)[None], ss(.3, 1, no[:, 2]) * .4), rgb(ORG2)[None], ss(.10, .42, fbm(co, 3, 9)) * .4)
CR = lambda z: .85 - .47 * (z - .85) / 2.6
DEYE = [T((s * .205, .485, 2.36)) @ rz(-s * .30) for s in (-1, 1)]
DE = D(.170, .130, .185)


def reflect(p, z, r0, h):
    """A band of reflecting foil: a soft glint, two seams."""
    def f(co, no): a = np.arctan2(co[:, 0], co[:, 1]); return mix(rgb(SNOW)[None].repeat(len(co), 0), rgb(0xb4c0c8)[None], ss(-.2, 1, np.sin(a * 5)) * .4)
    r = lambda q: r0 - .1808 * (q - z); e = h / 2
    return p.lathe([(r(z - e) - .02, z - e - .01), (r(z - e) + .022, z - e)] + [(r(z - e + h * i / 3) + .024, z - e + h * i / 3) for i in range(1, 3)] + [(r(z + e) + .022, z + e), (r(z + e) - .02, z + e + .01)], f, PLASTIC, 52)


def dcone(p):
    cone = p.lathe([(.90, .84), (.86, .90), (CR(1.05), 1.05)] + [(CR(z), z) for z in (1.115, 1.145, 1.30, 1.455, 1.485, 1.58, 1.66, 1.78, 1.84, 1.95, 2.08, 2.2, 2.32, 2.45, 2.58, 2.68, 2.74, 2.775, 2.9, 3.025, 3.06, 3.14, 3.24, 3.325)] + [(CR(3.38), 3.38), (.33, 3.47), (1e-5, 3.48)], RUB, PLASTIC, 46)
    for v in cone.data.vertices: a = math.atan2(v.co.x, v.co.y); f = 1 + .010 * sin(a * 3 + v.co.z * 4); v.co.x *= f; v.co.y *= f
    return cone


def frill(p, prof, N, wave, col, mat=None, th=.014):
    """A pleated ruff round z: prof = [(radius, height, how much it waves)]."""
    q = len(prof); vs = [(sin(a) * r, cos(a) * r, z + wave(a) * w + t) for t in (th, -th) for r, z, w in prof for a in [i / N * TAU for i in range(N)]]; ix = lambda s, j, i: (s * q + j) * N + i % N
    return p.mesh(vs, [(ix(s, j, i), ix(s, j, i + 1), ix(s, j + 1, i + 1), ix(s, j + 1, i)) for s in (0, 1) for j in range(q - 1) for i in range(N)] + [(ix(0, j, i), ix(0, j, i + 1), ix(1, j, i + 1), ix(1, j, i)) for j in (0, q - 1) for i in range(N)], col, CLOTH, mat, True, None, True)


def duke():
    p = P("s_rb_duke")
    # ------ the rubber foot he stands in, and the cone itself
    n = 60; sq = []
    for i in range(n): a = i / n * TAU; c, s = cos(a), sin(a); k = (abs(c) ** 7 + abs(s) ** 7) ** (-1 / 7); sq.append((c * k, s * k))
    lay = [(.70, .655), (.90, .655), (.935, .67), (.948, .70), (.950, .78), (.940, .815), (.915, .84), (.85, .858), (.70, .87)]
    p.mesh([(x * r, y * r, z) for r, z in lay for x, y in sq], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(lay) - 1) for i in range(n)] + [tuple(range(n)), tuple((len(lay) - 1) * n + i for i in range(n))], lambda co, no: mix(mix(rgb(ORG2)[None] * 1.15, rgb(ORG)[None], ss(.0, .9, no[:, 2])), rgb(0x3a2a24)[None], ss(.05, .40, fbm(co, 3.1, 4)) * .6), PLASTIC, None, True, .9, True)
    cone = dcone(p); w0 = Skin(cone); belly = reflect(p, 1.30, CR(1.30), .34); on = Skin(cone, belly); reflect(p, 2.90, CR(2.90), .28)
    # ------ the ruff: a yard of linen in a figure of eight
    for i in (0, 1): frill(p, [(.60, 1.735 - .055 * i, .02), (.76, 1.755 - .065 * i, .04), (.95 - .03 * i, 1.72 - .09 * i, .070)], 168, lambda a, i=i: sin(a * 28 + PI * i), lambda co, no: mix(rgb(SNOW)[None].repeat(len(co), 0), rgb(0xb0a48c)[None], ss(.86, .64, np.hypot(co[:, 0], co[:, 1])) * .7))
    p.lathe([(CR(1.66) - .03, 1.62), (CR(1.66) + .05, 1.66), (CR(1.76) + .05, 1.77), (CR(1.8) - .02, 1.80)], GOLD, METAL, 34)
    # ------ the chain of his office: its jewel is a traffic light
    p.chain([on.front(x, z)[0] + Vector((0, .05, 0)) for x, z in ((-.62, 1.56), (-.42, 1.30), (0, 1.16), (.42, 1.30), (.62, 1.56))], .050, GOLD, METAL, 15, .30, 8)
    c, no = on.front(0, 1.12); m = T(c + Vector((0, .075, -.08))) @ rx(.17)
    p.lathe([(1e-5, -.205), (.06, -.20), (.095, -.175), (.10, -.15), (.10, .15), (.095, .175), (.06, .20), (1e-5, .205)], 0x22252c, PLASTIC, 16, m @ D(1, .6, 1)); p.ring(.045, .014, GOLD, METAL, 10, 5, m @ T((0, 0, .235)) @ rx(PI / 2))
    for i, cc in enumerate((0xe03020, 0xf0a818, 0x30b050)): a = m @ T((0, .055, .115 - i * .115)) @ rx(-PI / 2); p.lathe([(.040, 0), (.034, .014), (1e-5, .024)], cc, WET, 12, a); p.ring(.046, .010, GOLD, METAL, 10, 4, a)
    # ------ the face: looks down on everybody, from a height of two metres
    for s, e in zip((-1, 1), DEYE):
        p.eye(e @ DE, (-s * .05, -.20), iris=0x3a8a6a, lid=0xbc4206, lidk=PLASTIC, up=.50 if s > 0 else .22, low=.72, slant=-s * .12, seg=20)
        u = .09 if s > 0 else 0; brow(p, [(s * .07, .60, 2.555 + u * .6), (s * .18, .61, 2.625 + u), (s * .32, .54, 2.625 + u), (s * .43, .42, 2.53 + u * .5)], .047, TACHE, 260, .012, 90)
        p.ball(s * .40, .435, 2.17, .10, .05, .07, 0xf08a50, PLASTIC, 14, 8, rz(-s * .72)); p.rope([e @ Vector((a * .15, .10 - .05 * a * a, -.215 + .05 * a * a)) for a in (-1, -.4, .4, 1)], [.005, .016, .016, .005], ORG2, PLASTIC, 6, 3)
    p.clay(lambda q: [q.tube([(0, .52, 2.44), (0, .62, 2.34), (0, .70, 2.22), (0, .68, 2.14)], [.05, .075, .095, .08], 0, 0, 14), q.ball(0, .70, 2.19, .095, .10, .085)] + [q.ball(s * .075, .64, 2.145, .06, .07, .05) for s in (-1, 1)], lambda co, no: mix(rgb(ORG3)[None].repeat(len(co), 0), rgb(0xc23a10)[None], ss(.25, .05, np.hypot(co[:, 1] - .78, co[:, 2] - 2.17)) * .6), PLASTIC, 460, .022, 2)
    def tache(q):
        for s in (-1, 1): q.tube(smooth([(0, .70, 2.075), (s * .13, .735, 2.06), (s * .28, .70, 2.01), (s * .42, .61, 2.01), (s * .53, .53, 2.10), (s * .55, .51, 2.21), (s * .47, .55, 2.25), (s * .43, .58, 2.18)], 2), [.05, .07, .085, .09, .09, .082, .07, .058, .05, .042, .036, .030, .026, .022, .016], 0, 0, 12)
    p.clay(tache, lambda co, no: mix(rgb(TACHE)[None] * (1 + .2 * fbm(co, 6))[:, None], rgb(0x6a4424)[None], ss(.3, .9, no[:, 2]) * .6), HAIR, 900, .018, 1, lambda co, no: .008 * np.sin((co[:, 2] + np.abs(co[:, 0]) * .35) * 95) - .02 * ss(.02, 0, np.abs(co[:, 0])))
    p.ribbon(w0, [(-.10, 1, 1.965), (0, 1, 1.945), (.10, 1, 1.965)], [.01, .034, .01], 0x54101a, SKIN, .010, 5); p.rope([w0.front(x, z)[0] + Vector((0, .008, 0)) for x, z in ((-.07, 1.930), (0, 1.915), (.07, 1.930))], [.012, .024, .012], 0xf08a50, PLASTIC, 8, 4)
    p.clay(lambda q: q.tube([(0, .665, 1.825), (0, .74, 1.765), (0, .81, 1.68), (0, .88, 1.60)], [.05, .062, .038, .008], 0, 0, 10), TACHE, HAIR, 180, .017, 1, lambda co, no: .008 * np.sin(co[:, 0] * 120))
    # his monocle, on a chain to a button
    g = T((.250, .655, 2.36)) @ rz(-.34) @ rx(-PI / 2); p.ring(.190, .020, GOLD, METAL, 26, 7, g); p.ring(.190, .010, 0xf0cc60, METAL, 26, 4, g @ T((0, 0, .016))); p.rope([g @ Vector((.19, .02, 0)), (.52, .58, 2.10), (.58, .62, 1.95), (.60, .74, 1.78)], .010, GOLD, METAL, 5, 5)
    # ------ the crown round his lamp (the lamp is a mesh of its own)
    C = T((0, 0, 3.45)); p.lathe([(.37, -.11), (.43, -.10), (.445, -.085), (.435, -.05), (.435, .05), (.445, .085), (.43, .10), (.38, .10)], GOLD, METAL, 34, C)
    for z in (-.088, .088): p.ring(.440, .018, 0xf0c244, METAL, 32, 5, C @ T((0, 0, z)))
    half = smooth([(-.17, .07), (-.10, .12), (-.045, .21), (-.085, .29), (0, .40)], 3); leaf = [(v.x, v.y) for v in [Vector((a[0], a[1], 0)) for a in half]] + [(-v[0], v[1]) for v in half[:-1][::-1]]
    for i in range(6):
        a = i / 6 * TAU; r = C @ rz(-a) @ T((0, .415, 0)); slab(p, leaf, .022, -.022, GOLD, METAL, .7, r @ rx(.10), lambda u, v, h: (u, h, v)); p.ball(*(r @ rx(.10) @ Vector((0, 0, .40))), .042, .042, .042, 0xf0c244, METAL, 10, 7)
        p.lathe([(.060, 0), (.052, .028), (1e-5, .042)], (0xc8202c, 0xf08a18)[i % 2], WET, 10, r @ T((0, .018, .0)) @ rx(-PI / 2)); p.ring(.062, .012, 0xf0c244, METAL, 10, 4, r @ T((0, .020, 0)) @ rx(-PI / 2)); p.ball(*(C @ rz(-a - PI / 6) @ Vector((0, .44, 0))), .030, .026, .030, SNOW, WET, 9, 6)
    p.lathe([(.38, .06), (.30, .12), (.15, .105), (1e-5, .10)], 0x8a1a24, CLOTH, 20, C); p.lathe([(.14, .06), (.15, .13), (.12, .16), (.05, .16)], 0x2c3038, METAL, 14, C)
    # ------ the cape: velvet, and ermine on every edge
    def cp(u, v):
        s = u * 2 - 1; z = lerp(2.28, .66, v); y = -lerp(.60, 1.03, min(1, v * 2.1) ** .7) + .33 * abs(s) ** 2.4 * (1 - .35 * v) * (1 - .8 * step(.5, .85, v)) + .036 * sin(s * 13) * (.15 + v); return Vector((s * lerp(.66, .92, v ** .7), y, z + .07 * s * s * v))
    p.cloth(40, 14, cp, lambda co, no: mix(mix(rgb(CAPE)[None] * (1 + .12 * fbm(co, 3))[:, None], rgb(CAPE2)[None], ss(.25, -.25, np.sin(co[:, 0] / .8 * 13)) * .55), rgb(CAPE2)[None], ss(1.1, .6, co[:, 2]) * .35), CLOTH, .035)
    fur = lambda co, no: rgb(SNOW)[None] * (1 + .10 * fbm(co, 9))[:, None]; nap = lambda co, no: .014 * np.sin(co[:, 0] * 60 + co[:, 2] * 50) * np.sin(co[:, 1] * 60 - co[:, 2] * 45)
    edge = [cp(0, t) for t in (.10, .3, .5, .7, .88)] + [cp(0, .985)] + [cp(t, 1.0) for t in (.12, .25, .38, .5, .62, .75, .88)] + [cp(1, .985)] + [cp(1, t) for t in (.88, .7, .5, .3, .10)]
    a = p.clay(lambda q: q.tube(smooth(edge, 2), .078, 0, 0, 10), fur, HAIR, 1050, .032, 1, nap)
    ck = [Vector((-.62, .02, 2.18))] + [cp(t, 0) + Vector((0, -.01, .02)) for t in (0, .12, .3, .5, .7, .88, 1)] + [Vector((.62, .02, 2.18))]
    b = p.clay(lambda q: q.tube(smooth(ck, 2), [.07] + [.125] * (2 * len(ck) - 3) + [.07], 0, 0, 12), fur, HAIR, 650, .034, 1, nap); fon = Skin(a, b); rd = random.Random(4)
    for a in [c + Vector((0, -.3, 0)) for c in edge[1:-1]] + [c + Vector((0, -.3, .03)) for c in ck[1:-1]]:
        c, no = fon.near(a); t = Vector((rd.uniform(-.15, .15), 0, -1)); t = (t - no * t.dot(no)).normalized(); p.tube([c + no * .004 - t * .035, c + no * .020, c + no * .008 + t * .065], [.020, .017, .003], INK, HAIR, 5)
    for s in (-1, 1): c = Vector((s * .60, .10, 2.16)); p.lathe([(.085, -.03), (.09, .01), (.06, .035), (1e-5, .05)], GOLD, METAL, 14, T(c) @ aim((s * .45, 1, .1))); p.ball(*(c + Vector((s * .02, .05, .005))), .035, .025, .035, 0xc8202c, WET, 10, 6)
    # ------ a life in the traffic: scrapes, a sticker on the back of the cone
    for i, (a, z, r) in enumerate(((-.75, 1.62, .07), (.95, 1.02, .08), (-1.1, 2.55, .06), (.62, 3.18, .05), (-.5, 1.02, .06), (-.35, 3.12, .045))): c, _ = on.round(a, z); p.blot(on, c, r, 0xb04006, MATTE, .005, 11, i, 1.5, .7)
    m = T((0, -CR(2.60) - .012, 2.60)) @ rz(PI) @ rx(.179); slab(p, rrect(.36, .18, .03, 3), -.05, .012, 0xe0b020, PLASTIC, .6, m, lambda u, v, h: (u, h, v)); p.text("GO ROUND", .060, m @ T((0, .016, 0)), INK, PLASTIC, 0, 2); return p


dukelids = lambda: lids("dukelids", NECK["duke"], [e @ DE for e in DEYE], 0xcc4c0a, 0x4a1c06, PLASTIC, 22)
dukemouth = lambda: talk("dukemouth", NECK["duke"], skinof(dcone), 0, 1.920, .145, .085, 0xff9a5c, .080, .022, .01, 6, 3)


def dukeleg():
    """Both sides are this one: pumpkin breeches, a stocking, a shoe with a buckle. He stands on -.75."""
    p = P("s_rb_dukeleg"); G = -.75
    def puff(a, t): z = lerp(-.36, .02, t); w = sin(PI * (.12 + .80 * t)) ** .55; r = (.10 + .145 * w) * (1 + .055 * abs(sin(a * 5)) - .03); return (sin(a) * r, cos(a) * r, z)
    hull(p, puff, 50, 10, lambda co, no: mix(rgb(ORG)[None].repeat(len(co), 0), rgb(CREAM)[None], ss(.55, .80, np.abs(np.sin(np.arctan2(co[:, 0], co[:, 1]) * 5)))), CLOTH)
    p.lathe([(.11, -.395), (.137, -.385), (.137, -.345), (.11, -.335)], GOLD, CLOTH, 16); p.lathe([(.085, -.66), (.082, -.60), (.100, -.50), (.108, -.44), (.10, -.37)], CREAM, CLOTH, 14)
    for s in (-1, 1): p.clay(lambda q: q.ball(s * .175, .0, -.365, .035, .055, .045, seg=10), ORG, CLOTH, 50, .016, 1)   # a bow at the garter
    def shoe(q): q.tube([(0, 0, G + .20), (0, 0, G + .12)], [.100, .108], 0, 0, 14); q.ball(0, .15, G + .115, .125, .25, .085, seg=16); q.ball(0, .27, G + .105, .115, .15, .078, seg=14); q.ball(0, -.03, G + .12, .11, .13, .09, seg=14)
    sh = p.clay(shoe, mottle(0x4a2c18, .2, 6), PLASTIC, 340, .024, 2); on = Skin(sh)
    slab(p, [(cos(a) * .128 * (1 if sin(a) > 0 else .9), sin(a) * (.40 if sin(a) > 0 else .155) + .015) for a in [i / 24 * TAU for i in range(24)]], G, G + .04, 0x1c120c, MATTE); p.box(.16, .10, .06, 0, -.09, G + .03, 0xa02018, PLASTIC, .01)   # red heels: only for the nobility
    c, no = on.near((0, .16, G + .5)); m = T(c + no * .012) @ aim(no, (0, 1, 0)); q = rrect(.13, .11, .02, 2); p.tube([m @ Vector((x, y, .01)) for x, y in q + q[:1]], .014, GOLD, METAL, 5); p.tube([m @ Vector((0, -.05, .012)), m @ Vector((0, .05, .012))], .010, GOLD, METAL, 5)
    p.cloth(6, 3, lambda u, v: Vector(((u - .5) * .15, .105 + .05 * v - .06 * (2 * u - 1) ** 2, G + .20 + .10 * v)), 0x4a2c18, PLASTIC, .02); return p


def dukearm(s):
    def f():
        p = P("s_rb_dukearm" + ("s" if s > 0 else ""))
        def puff(a, t): z = lerp(-.36, .17, t); w = sin(PI * (.10 + .80 * t)) ** .6; r = (.06 + .175 * w) * (.98 + .055 * abs(sin(a * 5))); return (sin(a) * r, cos(a) * r, z)
        hull(p, puff, 50, 12, lambda co, no: mix(rgb(ORG)[None] * (1 + .08 * fbm(co, 4))[:, None], rgb(CREAM)[None], ss(.55, .80, np.abs(np.sin(np.arctan2(co[:, 0], co[:, 1]) * 5)))), CLOTH)
        p.lathe([(.10, -.385), (.135, -.375), (.135, -.335), (.10, -.325)], GOLD, METAL, 16)
        path = [(0, 0, -.33), (0, -.01, -.52), (0, .0, -.76)] if s < 0 else [(0, 0, -.33), (0, -.06, -.50), (0, -.05, -.66), (0, .06, -.82)]
        sl = p.clay(lambda q: q.tube(smooth(path, 3), [.125, .125, .12, .118, .112, .105, .10] if s < 0 else [.125, .125, .123, .12, .12, .117, .113, .108, .104, .10], 0, 0, 14), RUB, CLOTH, 300, .024, 1, lambda co, no: .008 * np.sin(co[:, 2] * 52 + co[:, 0] * 9)); on = Skin(sl)
        for i in range(3): p.stud(on, (s * .2, path[1][1], -.44 - i * .075), .020, .018, GOLD, METAL, 8)
        d = (Vector(path[-1]) - Vector(path[-2])).normalized(); frill(p, [(.09, .0, 0), (.15, -.005, .5), (.205, -.035, 1)], 80, lambda a: .030 * sin(a * 10), SNOW, T(path[-1]) @ aim(-d), .008)   # lace at the wrist
        hm = T((0, .0, -.765)) if s < 0 else T((0, .085, -.855)) @ rx(1.30); h = p.hand(hm, s, mottle(CREAM, .06, 6), CLOTH, 1.0, "open" if s < 0 else "fist", 580); hs = Skin(h)
        for i in (-1, 0, 1): p.ribbon(hs, [hm @ Vector((-s * -.20, i * .055, -.07)), hm @ Vector((-s * -.20, i * .060, -.15))], [.004, .013, .004], 0xa2977c, CLOTH, .006, 4)   # seams on the back of the glove
        if s < 0: return p
        # the sign he carries like a sceptre
        keep = p.M; p.M = T((0, .30, -.86)) @ ry(.20) @ T((0, -.30, .86)); S0 = T((0, .30, 0));   # it leans away from his own head
        p.lathe([(.05, -1.65), (.055, -1.62), (.040, -1.58), (.040, .22)], 0xa4adb6, METAL, 11, S0); p.lathe([(1e-5, -1.66), (.05, -1.65), (.058, -1.55), (.045, -1.52)], INK, PLASTIC, 11, S0)
        for z in (-1.35, -1.20, -1.05, -.60, -.45): p.lathe([(.040, z), (.0445, z + .01), (.0445, z + .07), (.040, z + .08)], ORG if z < -1 else GOLD, PLASTIC, 11, S0)
        octagon(p, T((0, .30, .65)) @ rx(-PI / 2), .50, .045, "NOPE", .27, 1)
        for z in (.45, .85): p.box(.16, .05, .05, 0, .235, z, STEEL, METAL, .01); p.hexbolt(T((0, .345, z + (.06 if z > .6 else -.06))) @ rx(-PI / 2), .022, STEEL)
        p.M = keep; return p
    return f


def octagon(p, m, R, t, s, size, sides=2):
    """A road sign, its face along m's z (its top along -y of m): red, a white line, a word."""
    R = R / cos(PI / 8) * .985; q = [(cos(a) * R, sin(a) * R) for a in [PI / 8 + i * PI / 4 for i in range(8)]]; out = []   # corners rounded
    for i, c in enumerate(q):
        a, b = Vector(q[i - 1]), Vector(q[(i + 1) % 8]); c = Vector(c); d = .13 * R; out += [c + (a - c).normalized() * d, c * .972, c + (b - c).normalized() * d]
    n = len(out); lay = [(.95, -t), (1, -t * .5), (1, t * .5), (.95, t)]; red = mottle(0xb81c24, .08, 3); ax = np.array(m.to_3x3() @ Vector((0, 0, 1)))
    p.mesh([(v.x * f, v.y * f, z) for f, z in lay for v in out], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)] + [tuple(range(n)), tuple(3 * n + i for i in range(n))], red if sides == 2 else lambda co, no: mix(red(co, no), rgb(0x8a939c)[None], (no @ ax < -.5) * 1.0), PAINT, m, True, .5, True)
    for g in ((1, -1) if sides == 2 else (1,)):
        r = m @ ry(0 if g > 0 else PI); o = p.mesh([(v.x * f, v.y * f, t + h) for f, h in ((.90, .001), (.885, .008), (.825, .008), (.81, .001)) for v in out], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)], SNOW, PLASTIC, r); p._out(o, r.to_3x3() @ Vector((0, 0, 1)))
        keep = p.M; p.M = I4; w = p.text(s, size, I4, SNOW, PLASTIC, 0, 2); p.M = keep
        for v in w.data.vertices: v.co = keep @ r @ Vector((v.co.x, -v.co.z, t + .007)) if sides == 1 else keep @ r @ Vector((-v.co.x, v.co.z, t + .007))
        p._out(w, r.to_3x3() @ Vector((0, 0, 1)))


def tcone():
    p = P("s_rb_tcone"); n = 28; sq = []
    for i in range(n): a = (i + .5) / n * TAU; c, s = cos(a), sin(a); k = (abs(c) ** 6 + abs(s) ** 6) ** (-1 / 6); sq.append((c * k, s * k))
    lay = [(.55, 0), (.55, .085), (.535, .11), (.50, .125)]; p.mesh([(x * r, y * r, z) for r, z in lay for x, y in sq], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)] + [tuple(range(n)), tuple(3 * n + i for i in range(n))], ORG2, PLASTIC, None, True, .9, True)
    r = lambda z: .40 - .345 * (z - .12) / 1.38
    p.lathe([(.45, .11), (.405, .135), (r(.20), .20), (r(.58), .58)], RUB, PLASTIC, 20); p.lathe([(r(.58), .58), (r(.58) + .012, .585), (r(.86) + .012, .855), (r(.86), .86)], SNOW, PLASTIC, 20); p.lathe([(r(.86), .86), (r(1.2), 1.2), (.060, 1.48), (.045, 1.54), (1e-5, 1.55)], RUB, PLASTIC, 20)
    for s in (-1, 1): p.eye(T((s * .105, .165, .985)) @ rz(-s * .35) @ D(.095, .075, .11), (-s * .1, -.1), iris=None, lid=0xb84408, lidk=PLASTIC, up=.50, slant=s * .42, pupil=.52, seg=10)
    p.rope([(-.10, .300, .70), (0, .325, .745), (.10, .300, .70)], [.008, .022, .008], 0x3a1408, MATTE, 5, 3); return p


def sign():
    p = P("s_rb_sign"); octagon(p, I4, .75, .06, "NO!", .56); return p


def roller():
    p = P("s_rb_roller"); Y = 0xe0a012; A = T((0, 0, .75)) @ ry(PI / 2)
    dr = p.lathe([(1e-5, -.97), (.16, -.97), (.17, -.93), (.58, -.93), (.62, -1.04), (.72, -1.05), (.75, -1.02), (.75, -.5), (.75, 0), (.75, .5), (.75, 1.02), (.72, 1.05), (.62, 1.04), (.58, .93), (.17, .93), (.16, .97), (1e-5, .97)], lambda co, no: mix(rgb(0x7d8894)[None] * (1 + .12 * fbm(co, 2))[:, None], rgb(0x33343a)[None], ss(.10, .36, fbm(co, 3, 2)) * .75), METAL, 36, A); on = Skin(dr)
    for s in (-1, 1):
        for i in range(4): a = i / 4 * TAU + .4; p.lathe([(.09, 0), (.08, .02), (1e-5, .02)], 0x23262c, MATTE, 8, T((s * .935, cos(a) * .37, .75 + sin(a) * .37)) @ ry(s * PI / 2))
        strip(p, 1.62, .33, .13, T((s * 1.115, -.50, .80)) @ rz(PI / 2), 6, (Y, 0x23262c), .7, PAINT, 2); p.hexbolt(T((s * 1.17, 0, .76)) @ ry(s * PI / 2), .10, STEEL)
    strip(p, 2.34, .40, .30, T((0, -1.2, .90)), 7, (Y, 0x23262c), .6, PAINT, 2); p.box(1.9, .05, .10, 0, -.80, .62, STEEL, METAL, .01, rx(.5))
    # somebody was in the way: a flat cone is still on the drum
    at = lambda u, v: Vector((.25 + u * 1.3, cos(.72 + v * 1.2) * .75, .75 + sin(.72 + v * 1.2) * .75)); p.patch(on, [at(u, v) for u, v in ((-.27, -.44), (0, -.45), (.27, -.44), (.21, -.34), (.13, .06), (.06, .46), (-.06, .46), (-.13, .06), (-.21, -.34))], ORG, PLASTIC, .018, None, (1, .7, .4)); p.patch(on, [at(u, v) for u, v in ((-.145, -.09), (0, -.10), (.145, -.09), (.115, .12), (0, .11), (-.115, .12))], SNOW, PLASTIC, .030, None, (1, .5)); return p


def fence():
    p = P("s_rb_fence")
    for i, z in enumerate((.55, 1.05)): strip(p, 2.04, .30, .11, T((0, 0, z)) @ ry((.02, -.03)[i]), 8, (SNOW, 0xd04a0a), .9 * (1 - 2 * i), PLASTIC, 2)
    for s in (-1, 1):
        x = s * .90; p.lathe([(.055, .04), (.050, .3), (.050, 1.26), (1e-5, 1.29)], IRON, METAL, 9, T((x, -.005, 0))); p.rope([(x, .27, .03), (x, .10, .10), (x, -.10, .10), (x, -.27, .03)], [.05, .045, .045, .05], IRON, METAL, 7, 2)
        p.lathe([(.07, 1.25), (.09, 1.27), (.09, 1.31), (.07, 1.32)], 0x30343c, PLASTIC, 12, T((x, 0, 0))); p.ball(x, 0, 1.405, .125, .095, .125, 0xf0a51a, WET, 14, 9); p.ring(.128, .014, 0x30343c, PLASTIC, 16, 4, T((x, 0, 1.405)) @ rx(PI / 2))
        for z in (.55, 1.05): p.lathe([(.036, 0), (.032, .02), (1e-5, .024)], STEEL, METAL, 8, T((x, .055, z)) @ rx(-PI / 2))
    q = p.box(.62, .035, .30, .05, .075, .80, 0xe0b020, PLASTIC, .012, ry(.10)); words(p, Skin(q), "CLOSED", .145, .05, .80, INK, PLASTIC, .006, 1, 1, .10); return p


# ================================================================== the Spokesman
LYCRA, LYCRA2, SK, HELM, LEMON, TACH2 = 0x24895c, 0x125a3c, 0xd59c68, 0xc8302a, 0xe0b41c, 0x3a2010
SEYE = [T((s * .135, .285, 3.385)) @ rz(-s * .20) for s in (-1, 1)]
SE = D(.118, .105, .135)


def spoke():
    p = P("s_rb_spoke"); TL = T((0, 0, 1.82)) @ rx(-.13) @ T((0, 0, -1.82))
    # ------ the body, tight in its jersey
    def tor(q):
        for a in (q.ball(0, .03, 2.56, .385, .285, .33, seg=24, rings=14), q.ball(0, .06, 2.20, .335, .295, .27, seg=22, rings=14), q.ball(0, -.05, 1.98, .315, .30, .20, seg=20, rings=12), q.tube([(0, .02, 2.7), (0, .05, 2.90)], [.20, .135], 0, 0, 16)): a.data.transform(TL)
        for s in (-1, 1): q.ball(s * .35, .04, 2.67, .15, .15, .13, seg=16).data.transform(TL)
    def jersey(co, no):
        a = np.abs(co[:, 0]); h = co[:, 2] + .3 * a; c = rgb(LYCRA)[None] * (1 + .08 * fbm(co, 4))[:, None]; c = mix(c, rgb(LEMON)[None], ss(.245, .265, a) * ss(2.62, 2.58, h)); return mix(c, rgb(0x23202e)[None], ss(2.03, 2.01, co[:, 2] + .15 * np.abs(co[:, 1])))
    on = Skin(p.clay(tor, jersey, CLOTH, 2100, .026, 2, lambda co, no: .007 * np.sin(co[:, 2] * 46 + co[:, 0] * 10) * ss(2.35, 2.1, co[:, 2]) + .006 * np.sin(np.abs(co[:, 0]) * 50 - co[:, 2] * 34) * ss(.22, .34, np.abs(co[:, 0])) * ss(2.4, 2.6, co[:, 2])))
    p.ribbon(on, [on.round(i / 30 * TAU, 2.62 - .10 * abs(sin(i / 30 * TAU)), 2)[0] for i in range(31)], .045, SNOW, CLOTH, .010, 1, True, soft=False)
    p.ring(.158, .034, LYCRA2, CLOTH, 20, 7, T((0, .085, 2.835)) @ rx(-.22), r2=.045); p.ribbon(on, [(0, 1, 2.80), (0, 1, 2.66)], .020, STEEL, METAL, .014, 5)
    # his number, which is an answer
    bo = Skin(p.patch(on, [on.front(x, 2.425 + z)[0] for x, z in dense(rrect(.48, .40, .03, 3), 6)], SNOW, CLOTH, .020, (0, -1, 0), (1, .75, .5, .25))); words(p, bo, "NO", .20, 0, 2.505, 0xb02020, PLASTIC, .006); words(p, bo, "COMMENT", .092, 0, 2.335, INK, PLASTIC, .006)
    for x in (-.205, .205):
        for z in (2.265, 2.585): c, no = bo.front(x, z); p.ring(.020, .006, STEEL, METAL, 8, 4, T(c + no * .008) @ aim(no))
    # a tie, because he is at work; it has the wind in it
    t0 = Vector((.01, .275, 2.80)); p.clay(lambda q: q.ball(*t0, .062, .045, .060), 0xb02030, CLOTH, 80, .016, 1)
    ti = smooth([t0, (.12, .31, 2.82), (.26, .25, 2.89), (.40, .07, 2.93), (.52, -.16, 2.90), (.60, -.36, 2.96), (.74, -.52, 2.93)], 5); n = len(ti); w = [.040 + .060 * i / n for i in range(n)]; w[-1] = .004; w[-2] = .035; w[-3] = .070; vs = []
    for i, a in enumerate(ti): d = (ti[min(n - 1, i + 1)] - ti[max(0, i - 1)]).normalized(); s = (Vector((0, 0, 1)) - d * d.z + Vector((0, -.35 * sin(i * .5), 0))).normalized(); u = s.cross(d); vs += [a + s * w[i], a + u * .016, a - s * w[i], a - u * .016]
    p.mesh(vs, [(i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4) for i in range(n - 1) for j in range(4)] + [(0, 1, 2, 3), tuple((n - 1) * 4 + j for j in range(4))], lambda co, no: mix(rgb(0xb02030)[None].repeat(len(co), 0), rgb(LEMON)[None], (np.sin((co[:, 0] - co[:, 1]) * 30) > .35) * .9), CLOTH, None, True, .9, True)
    # ------ legs: shorts, calves, socks, shoes; the shoes stand on the axle
    for s in (-1, 1):
        hip, kn, an = Vector((s * .17, .0, 1.93)), Vector((s * .385, .44, 1.56)), Vector((s * .385, .02, 1.10))
        p.clay(lambda q: [q.tube([hip, hip.lerp(kn, .5) + Vector((s * .02, .02, .03)), hip.lerp(kn, .86)], [.17, .155, .125], 0, 0, 16)], lambda co, no: mix(rgb(0x23202e)[None] * (1 + .1 * fbm(co, 5))[:, None], rgb(LYCRA)[None], ss(.05, .03, np.abs(np.abs(co[:, 0]) - .33 - .1 * (co[:, 1] - .2))) * ss(.0, .5, np.abs(no[:, 0])) * .9), CLOTH, 380, .028, 1)
        p.ring(.126, .016, LEMON, CLOTH, 18, 5, T(hip.lerp(kn, .86)) @ aim(kn - hip))
        p.clay(lambda q: [q.tube([hip.lerp(kn, .8), kn, kn.lerp(an, .30) + Vector((0, -.035, -.01)), kn.lerp(an, .65), an], [.105, .112, .108, .080, .064], 0, 0, 14), q.ball(kn.x, kn.y + .02, kn.z + .01, .095, .085, .095)], lambda co, no: rgb(SK)[None] * (1 + .07 * fbm(co, 5))[:, None], SKIN, 400, .024, 2)
        if s > 0:   # a plaster on his knee: he looks at you, not at the road
            k_ = Skin(p.parts[-1][0]); c, no = k_.near(kn + Vector((0, .3, .05)))
            for a in (.7, -.8): p.patch(k_, [c + (aim(no) @ rz(a)) @ Vector((x, y, 0)) for x, y in rrect(.17, .05, .022, 3)], 0xdcb08a, CLOTH, .012 + .005 * (a > 0), None, (1, .6))
        d = (an - kn).normalized(); m = T(kn.lerp(an, .70)) @ aim(-d); p.lathe([(.07, -.20), (.080, -.10), (.088, -.02), (.098, .0), (.098, .035), (.08, .04)], SNOW, CLOTH, 16, m)
        for z in (-.035, -.075): p.lathe([(.083, z), (.0895, z + .008), (.0895, z + .024), (.084, z + .03)], HELM, CLOTH, 16, m)
        def shoe(q): q.ball(an.x, .02, 1.055, .078, .125, .070, seg=16); q.ball(an.x, .15, 1.030, .088, .165, .056, seg=16); q.tube([(an.x, .01, 1.12), (an.x, .02, 1.05)], [.075, .08], 0, 0, 14)
        son = Skin(p.clay(shoe, lambda co, no: mix(rgb(SNOW)[None].repeat(len(co), 0), rgb(HELM)[None], ss(.02, .0, np.abs(co[:, 1] + co[:, 2] * .5 - .58) - .028)), PLASTIC, 330, .020, 2)); slab(p, [(an.x + cos(a) * .082, .085 + sin(a) * .235) for a in [i / 22 * TAU for i in range(22)]], .972, .998, INK, MATTE)
        for y in (.09, .135, .18): p.ribbon(son, [(an.x - .05, y, 1.3), (an.x, y, 1.3), (an.x + .05, y, 1.3)], .016, INK, CLOTH, .010, 3)
    # ------ the machine: fork, crown, mudguard, saddle, bars, bell, and the microphones of the whole press
    for s in (-1, 1):
        p.rope([(s * .205, 0, .92), (s * .205, .01, 1.35), (s * .19, .02, 1.74), (s * .10, .03, 1.915)], [.034, .036, .042, .046], HELM, PAINT, 9, 4); p.lathe([(1e-5, -.024), (.075, -.022), (.085, -.012), (.085, .012), (.075, .022), (1e-5, .024)], STEEL, METAL, 14, T((s * .205, 0, .92)) @ ry(s * PI / 2)); p.ring(.037, .009, SNOW, PAINT, 10, 4, T((s * .205, .005, 1.25)))
    def guard(u, v): a = lerp(-1.25, .98, v); e = (u - .5) * 2; r = .985 - .035 * e * e; return Vector((e * .125, sin(a) * r, .92 + cos(a) * r))
    p.cloth(6, 30, guard, HELM, PAINT, .014)
    p.clay(lambda q: [q.ball(0, -.20, 1.90, .285, .20, .085, seg=18), q.tube([(0, -.15, 1.91), (0, .10, 1.915), (0, .24, 1.90)], [.13, .075, .055], 0, 0, 14)], mottle(0x4a2a18, .15, 6), PLASTIC, 360, .028, 2)
    for s in (-1, 1): p.rope([(s * .15 + cos(t * .9) * .038, -.20 + sin(t * .9) * .038, 1.84 - t * .0085) for t in range(14)], .010, STEEL, METAL, 5, 2)   # saddle springs
    no = Vector((0, -sin(1.15), cos(1.15))); p.lathe([(.055, 0), (.055, .03), (.04, .045), (1e-5, .05)], 0xd01c1c, WET, 14, T(Vector((0, 0, .92)) + no * .985) @ aim(no))   # the tail light
    p.rope([(0, .08, 1.90), (0, .30, 1.90), (0, .405, 1.92)], [.040, .032, .034], STEEL, METAL, 8, 4); p.rope([(-.455, .22, 1.87), (-.36, .33, 1.90), (-.16, .41, 1.92), (0, .415, 1.92), (.16, .41, 1.92), (.36, .33, 1.90), (.455, .22, 1.87)], .024, STEEL, METAL, 8, 4)
    for s in (-1, 1):
        a, d = Vector((s * .455, .22, 1.87)), Vector((s * .095, -.11, -.03)).normalized(); p.lathe([(.034, -.10), (.040, -.09), (.036, -.06), (.040, -.03), (.036, 0), (.040, .03), (.036, .06), (.044, .075), (.04, .09), (1e-5, .095)], INK, PLASTIC, 10, T(a) @ aim(d))
        for i in range(5): e = a + d * .09; p.rope([e, e + Vector((s * (.02 + .02 * i), -.05, -.06)), e + Vector((s * (.01 + .035 * i), -.10 - .02 * i, -.17 + .02 * i))], [.011, .010, .005], (HELM, LEMON, 0x3a80c0, SNOW, 0x35a05a)[i], PLASTIC, 5, 3)
    m = T((.25, .385, 1.945)) @ rx(-.2); p.lathe([(.03, 0), (.03, .02), (.068, .025), (.070, .035), (.058, .068), (.03, .085), (1e-5, .088)], GOLD, METAL, 16, m); p.ball(*(m @ Vector((0, 0, .095))), .014, .014, .014, GOLD2, METAL, 8, 5); p.rope([m @ Vector((.02, .05, .01)), m @ Vector((.07, .085, .02)), m @ Vector((.10, .08, .045))], [.010, .010, .016], GOLD2, METAL, 6, 3)
    for i, (x, le, cc) in enumerate(((-.13, -.34, 0x2f6fb8), (0, .0, 0xd06a18), (.125, .34, 0x7a3fa0))):
        m = T((x, .43, 1.93)) @ ry(le) @ rx(-.10 + .02 * i); p.lathe([(.020, 0), (.024, .02), (.030, .13), (.036, .15)], INK, METAL, 10, m); p.clay(lambda q: q.ball(0, 0, .205, .064, .064, .074, seg=14).data.transform(m), cc, MATTE, 170, .018, 1, lambda co, no: .004 * np.sin(co[:, 0] * 200) * np.sin(co[:, 2] * 200))
        slab(p, rrect(.098, .098, .018, 2), .065, .135, SNOW, PLASTIC, .8, m); p.text("?!A"[i], .07, m @ T((0, .052, .10)), cc, PLASTIC, 0, 1)
    p.ring(.045, .016, 0x8a8f96, CLOTH, 10, 5, T((0, .42, 1.95)) @ D(3.0, 1.2, 1))   # gaffer tape
    # three pockets on his back: a banana, a speech, and the rest of the speech
    p.patch(on, [on.front(x, z, -1)[0] for x, z in ((-.26, 2.10), (-.09, 2.09), (.09, 2.09), (.26, 2.10), (.27, 2.33), (.09, 2.32), (-.09, 2.32), (-.27, 2.33))], LYCRA2, CLOTH, .030, (0, 1, 0), (1, .7, .35)); [p.ribbon(on, [on.front(x, z, -1)[0] for z in (2.32, 2.12)], .012, LEMON, CLOTH, .040, 4) for x in (-.09, .09)]
    p.rope([on.front(-.18, 2.28, -1)[0], on.front(-.17, 2.40, -1)[0] + Vector((0, -.05, 0)), on.front(-.12, 2.50, -1)[0] + Vector((0, -.05, 0))], [.040, .042, .014], 0xe8c020, PLASTIC, 8, 4)
    for x in (.0, .17): c = on.front(x, 2.38, -1)[0]; p.cloth(5, 4, lambda u, v: c + Vector(((u - .5) * .12, -.035 - .02 * sin(u * 5), (v - .3) * .22)), SNOW, MATTE, .016)
    return p


def sface(p):
    def head(q): q.ball(0, .04, 3.34, .335, .335, .36, seg=24, rings=14); q.ball(0, .11, 3.12, .265, .255, .19, seg=18); [q.ball(s * .20, .22, 3.19, .13, .12, .115, seg=14) for s in (-1, 1)]; q.ball(0, .21, 2.99, .13, .12, .085, seg=14); q.tube([(0, .05, 3.1), (0, .05, 2.80)], [.14, .135], 0, 0, 16)
    return p.clay(head, lambda co, no: mix(rgb(SK)[None] * (1 + .05 * fbm(co, 4))[:, None], rgb(0xc25a3c)[None], ss(.19, .05, np.hypot(np.abs(co[:, 0]) - .24, co[:, 2] - 3.16)) * ss(0, .2, co[:, 1]) * .55), SKIN, 1000, .028, 2)


def spokehead():
    """Always in the middle of a sentence."""
    p = P("tmp"); hs = Skin(sface(p))
    p.ribbon(hs, [(x, 1, z) for x, z in ((-.155, 3.105), (-.08, 3.070), (0, 3.060), (.08, 3.070), (.155, 3.105))], [.010, .022, .026, .022, .010], 0x5a1a20, SKIN, .008, 4); p.rope([hs.front(x, z)[0] + Vector((0, .006, 0)) for x, z in ((-.08, 3.040), (0, 3.026), (.08, 3.040))], [.010, .022, .010], 0xc06a50, SKIN, 8, 4)
    for s, e in zip((-1, 1), SEYE):
        p.eye(e @ SE, (-s * .12, .02), iris=0x3f7fc0, lid=0xb47a4c, lidk=SKIN, up=.82, low=.95, slant=s * .10, seg=18); brow(p, [(s * .05, .40, 3.515), (s * .13, .42, 3.560), (s * .22, .38, 3.560), (s * .30, .30, 3.50)], .032, TACH2, 180, .008, 110)
        p.clay(lambda q: [q.ball(s * .345, .0, 3.27, .055, .075, .095, rot=rz(-s * .5), seg=12)], SK, SKIN, 130, .020, 1, lambda co, no: -.022 * ss(.06, .02, np.hypot(co[:, 1] - .02, co[:, 2] - 3.27)))
        p.ribbon(hs, [hs.front(s * x, z)[0] for x, z in ((.18, 3.16), (.205, 3.10), (.19, 3.03))], [.004, .014, .004], 0xa4683e, SKIN, .005, 4)
    p.clay(lambda q: [q.tube([(0, .34, 3.37), (0, .43, 3.28), (0, .47, 3.235)], [.040, .058, .065], 0, 0, 12), q.ball(0, .47, 3.245, .078, .07, .066)] + [q.ball(s * .055, .42, 3.225, .042, .05, .036) for s in (-1, 1)], lambda co, no: mix(rgb(SK)[None].repeat(len(co), 0), rgb(0xc8523a)[None], ss(.13, .03, np.hypot(co[:, 1] - .52, co[:, 2] - 3.25)) * .6), SKIN, 300, .019, 2)
    def tache(q):   # handlebars, of course
        for s in (-1, 1): q.tube(smooth([(0, .43, 3.175), (s * .10, .455, 3.185), (s * .22, .43, 3.160), (s * .34, .37, 3.105), (s * .435, .33, 3.11), (s * .465, .33, 3.20), (s * .405, .36, 3.24), (s * .365, .37, 3.20)], 2), [.036, .048, .058, .062, .062, .056, .050, .044, .039, .034, .030, .027, .024, .021, .018], 0, 0, 12)
    p.clay(tache, lambda co, no: mix(rgb(TACH2)[None] * (1 + .2 * fbm(co, 8))[:, None], rgb(0x7a4a24)[None], ss(.3, .9, no[:, 2]) * .6), HAIR, 760, .015, 1, lambda co, no: .006 * np.sin((co[:, 2] + np.abs(co[:, 0]) * .4) * 130) - .012 * ss(.015, 0, np.abs(co[:, 0])))
    # ------ the helmet
    HC = T((0, -.02, 3.56)) @ rx(.06)
    def rim(co): c = co.copy(); c[:, 2] = np.maximum(c[:, 2], 3.485 + .10 * ss(.0, .45, co[:, 1]) - .05 * ss(.0, -.4, co[:, 1])); return c
    ribs = lambda co: ss(3.52, 3.64, co[:, 2])
    hl = p.clay(lambda q: q.ball(0, 0, .02, .445, .52, .275, seg=32, rings=18).data.transform(HC), lambda co, no: mix(rgb(HELM)[None] * (1 + .06 * fbm(co, 3))[:, None], rgb(0x2a2a30)[None], ss(-.5, -.8, no[:, 2])), PLASTIC, 1900, .024, 1, lambda co, no: .022 * ribs(co) * ss(-.25, .25, np.cos(co[:, 0] * 30)) - .010 * ribs(co), warp=rim); ho = Skin(hl)
    for x, w, e in ((0, .075, .47), (.205, .060, .40), (-.205, .060, .40)): p.ribbon(ho, [ho.ray((x, lerp(-e, e, i / 22), 5), (0, 0, -1))[0] for i in range(23)], [w * .4] + [w] * 9 + [w * .4], SNOW, PLASTIC, .010, 1, True, soft=False)
    for s in (-1, 1):
        for x, y0, y1 in ((.118, .10, .36), (.118, -.32, -.02), (.305, .02, .24), (.305, -.30, -.10)):   # air slots
            n = 18; dn = lambda x, y: ho.ray((x, y, 5), (0, 0, -1)); my = lerp(y0, y1, .5); q = [dn(s * x + cos(a) * .040, my + sin(a) * (y1 - y0) / 2)[0] for a in [i / n * TAU for i in range(n)]]; c, no = dn(s * x, my)
            p._out(p.on_([a + no * .006 for a in q] + [c + no * .007], [(i, (i + 1) % n, n) for i in range(n)], 0x1a1a20, MATTE), (0, 0, 1)); p.tube([a + no * .004 for a in q + q[:1]], .009, 0x8e1e1a, PLASTIC, 4)
        p.ribbon(hs, [(s * .36, .16, 3.48), (s * .345, .12, 3.25), (s * .25, .16, 3.03), (s * .10, .24, 2.91), (0, .26, 2.895)], .036, INK, CLOTH, .024, 6, True); p.ribbon(hs, [(s * .37, -.10, 3.46), (s * .35, .05, 3.22)], .032, INK, CLOTH, .022, 5, True)
    p.box(.085, .05, .055, 0, .318, 2.905, 0x3a3a44, PLASTIC, .012); p.rope([(.40, .12, 3.52), (.50, .28, 3.50), (.52, .32, 3.44)], .010, INK, METAL, 5, 3); p.lathe([(1e-5, -.012), (.055, -.012), (.060, 0), (.055, .012), (1e-5, .012)], STEEL, METAL, 14, T((.52, .33, 3.41)) @ rx(PI / 2)); c, no = ho.near((0, .5, 3.60)); p.lathe([(.05, -.01), (.05, .02), (.035, .035), (1e-5, .04)], 0xf0e8b0, WET, 14, T(c) @ aim(no))
    return moved("spokehead", p, NECK["spoke"])


spokelids = lambda: lids("spokelids", NECK["spoke"], [e @ SE for e in SEYE], 0xca9060, 0x4a2c18)
spokemouth = lambda: talk("spokemouth", NECK["spoke"], skinof(sface), 0, 3.055, .150, .088, 0xc06a50, .040, .020, .02, 7, 4)


def bigwheel():
    """It turns round x, its hub at 0; r .92. The pegs are where his feet stand."""
    p = P("s_rb_bigwheel"); A = ry(PI / 2); n, m = 64, 9; vs = []   # the tyre, knobs on its tread
    for i in range(n):
        a = i / n * TAU
        for j in range(m): b = (j + .5) / m * TAU; r = .100 * (1 + (.075 if cos(b) > .35 and (i // 2 + (1 if sin(b) > 0 else 0)) % 2 else 0)); R = .822 + cos(b) * r * .96; vs.append((sin(b) * r, cos(a) * R, sin(a) * R))
    p.mesh(vs, [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)], lambda co, no: mix(mix(rgb(0x2b2c33)[None] * (1 + .15 * fbm(co, 4))[:, None], rgb(0xc8b48a)[None], ss(.02, .005, np.abs(np.hypot(co[:, 1], co[:, 2]) - .775))), rgb(0x4a4640)[None], ss(.90, .93, np.hypot(co[:, 1], co[:, 2])) * .6), PLASTIC, None, True, None, True)
    sec = [(.735, -.045), (.752, -.055), (.765, -.045), (.765, .045), (.752, .055), (.735, .045), (.700, .020), (.700, -.020)]; w = len(sec); n = 56; p.mesh([(x, cos(a) * r, sin(a) * r) for a in [i / n * TAU for i in range(n)] for r, x in sec], [(i * w + j, (i + 1) % n * w + j, (i + 1) % n * w + (j + 1) % w, i * w + (j + 1) % w) for i in range(n) for j in range(w)], 0xb4bcc4, METAL, None, True, None, True)
    for s in (-1, 1):
        p.lathe([(.05, 0), (.115, .01), (.120, .03), (.095, .04), (.06, .04)], GOLD, METAL, 16, T((s * .085, 0, 0)) @ ry(s * PI / 2))
        for i in range(12):
            a = (i + (.5 if s > 0 else 0)) / 12 * TAU; b = a + (.42 if i % 2 else -.42); p.tube([(s * .115, cos(a) * .10, sin(a) * .10), (s * .012, cos(b) * .705, sin(b) * .705)], .0085, 0xc4ccd4, METAL, 4); p.tube([(s * .020, cos(b) * .67, sin(b) * .67), (s * .010, cos(b) * .705, sin(b) * .705)], .014, GOLD, METAL, 4) if i % 2 else None
        p.lathe([(.035, .10), (.035, .24), (.050, .25), (.046, .29), (.050, .33), (.046, .37), (.050, .41), (.046, .45), (.050, .49), (.035, .50), (1e-5, .50)], 0x8d969f, METAL, 12, ry(s * PI / 2))
    p.lathe([(.06, -.10), (.055, 0), (.06, .10)], GOLD, METAL, 14, A); p.tube([(0, .0, -.70), (0, 0, -.62)], [.012, .009], INK, PLASTIC, 5)
    for i, c in enumerate((0xf0801a, 0xd02020, 0xf0801a)): a = i / 3 * TAU + .3; p.lathe([(1e-5, -.032), (.06, -.030), (.070, -.02), (.070, .02), (.06, .030), (1e-5, .032)], c, WET, 14, rx(a) @ T((0, .50, 0)) @ A @ D(1.7, .75, 1))   # cat's eyes in the spokes
    a = 2.2; c = Vector((.03, cos(a) * .40, sin(a) * .40)); way = lambda u, v, x: tuple(c + Vector((x, cos(a) * v - sin(a) * u, sin(a) * v + cos(a) * u))); slab(p, rrect(.17, .25, .03, 3), 0, .012, SNOW, PLASTIC, .6, None, way)   # a playing card that rattles
    for x in (-.003, .015): p._out(p.mesh([way(u, v, x) for u, v in ((0, .06), (.045, 0), (0, -.06), (-.045, 0))], [(0, 1, 2, 3)], 0xc02028, PLASTIC), (x, 0, 0))
    return p


def spokearm(s):
    def f():
        p = P("s_rb_spokearm" + ("m" if s > 0 else "")); W = -.69
        p.clay(lambda q: [q.tube([(0, 0, .02), (0, 0, -.10), (0, 0, -.34)], [.115, .130, .108], 0, 0, 16), q.ball(0, 0, 0, .145, .140, .125, seg=16)], lambda co, no: mix(rgb(LYCRA)[None] * (1 + .08 * fbm(co, 5))[:, None], rgb(SNOW)[None], ss(.02, .0, np.abs(co[:, 2] + .22) - .025)), CLOTH, 340, .024, 1, lambda co, no: .006 * np.sin(co[:, 2] * 60 + co[:, 0] * 20))
        p.ring(.109, .017, LEMON, CLOTH, 18, 5, T((0, 0, -.345)))
        p.clay(lambda q: q.tube([(0, 0, -.30), (0, -.01, -.42), (0, .0, -.52), (0, 0, W - .02)], [.088, .088, .092, .066], 0, 0, 14), lambda co, no: rgb(SK)[None] * (1 + .07 * fbm(co, 5))[:, None], SKIN, 230, .022, 2)
        lea = mottle(0x2b2838, .15, 6); tip = lambda co, no: mix(lea(co, no), rgb(SK)[None], ss(W - .255, W - .275, co[:, 2]) if s < 0 else ss(-.02, -.05, co[:, 0]) * ss(W - .12, W - .15, co[:, 2]))   # mitts: the tips of the fingers are bare
        p.hand(T((0, 0, W)), s, tip, CLOTH, .92, "fist" if s > 0 else "open", 560); p.lathe([(.07, W - .05), (.082, W - .045), (.086, W + .0), (.078, W + .03), (.065, W + .03)], LEMON, CLOTH, 16)
        if s < 0:   # a watch: he is always on the air in one minute
            m = T((-.080, 0, -.58)) @ ry(-PI / 2); p.lathe([(.070, -.605), (.084, -.60), (.086, -.58), (.084, -.56), (.070, -.555)], INK, PLASTIC, 16); p.lathe([(.055, 0), (.055, .018), (.045, .026), (1e-5, .026)], GOLD, METAL, 14, m); p.lathe([(.042, .027), (1e-5, .029)], SNOW, PLASTIC, 14, m); p.tube([m @ Vector((0, 0, .031)), m @ Vector((.03, 0, .031))], .004, INK, PLASTIC, 4); p.tube([m @ Vector((0, 0, .031)), m @ Vector((.0, .022, .031))], .004, INK, PLASTIC, 4); return p
        # the megaphone, held round its neck
        z = W - .22 * .92; m = T((0, 0, z)) @ rx(-PI / 2); R = lambda co: np.hypot(co[:, 0], co[:, 2] - z)
        p.lathe([(1e-5, -.145), (.05, -.145), (.088, -.17), (.096, -.155), (.088, -.125), (.060, -.10), (.058, .10), (.078, .13)], INK, PLASTIC, 18, m)
        h = p.lathe([(.078, .13), (.100, .14), (.104, .30), (.118, .46), (.132, .54), (.150, .62), (.175, .70), (.205, .77), (.245, .84), (.285, .90), (.302, .925), (.302, .95), (.285, .955), (.265, .93), (.225, .85), (.19, .79), (.13, .62), (.10, .50), (1e-5, .49)],
                    lambda co, no: mix(mix(rgb(LEMON)[None] * (1 + .07 * fbm(co, 4))[:, None], rgb(HELM)[None], ss(.03, .0, np.abs(co[:, 1] - .58) - .055)), rgb(0x7a2018)[None], (R(co) < np.interp(co[:, 1], [.46, .62, .77, .90, .93], [.110, .140, .197, .276, .290])) * (co[:, 1] > .48)), PLASTIC, 30, m)
        p.ring(.300, .018, HELM, PLASTIC, 30, 6, m @ T((0, 0, .938))); p.lathe([(.055, .48), (.065, .52), (.045, .60), (1e-5, .62)], STEEL, METAL, 14, m)
        on = Skin(h); c, no = on.near((-.3, .36, z + .05)); p.lathe([(.035, -.01), (.035, .02), (1e-5, .03)], HELM, WET, 10, T(c) @ aim(no)); c, no = on.near((.3, .76, z + .1))
        for a in (.6, -.9): p.patch(on, [c + (aim(no) @ rz(a)) @ Vector((x, y, 0)) for x, y in rrect(.15, .045, .02, 3)], 0xd2a27c, CLOTH, .012 + .004 * (a > 0), None, (1, .5))
        return p
    return f


def wheel():
    """Thrown by the dozen, rolling: stands on the ground, turns round x."""
    p = P("s_rb_wheel"); n, m = 36, 7; C = T((0, 0, .8)); vs = []; wob = lambda a: .045 * sin(a * 2 + .6)   # it has met you before: buckled
    for i in range(n):
        a = i / n * TAU
        for j in range(m): b = (j + .5) / m * TAU; r = .088 * (1.10 if i % 2 and cos(b) > .2 else 1); vs.append((sin(b) * r + wob(a), cos(a) * (.72 + cos(b) * r), .8 + sin(a) * (.72 + cos(b) * r)))
    p.mesh(vs, [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)], lambda co, no: mix(rgb(0x2b2c33)[None].repeat(len(co), 0), rgb(0x5a554c)[None], ss(.76, .81, np.hypot(co[:, 1], co[:, 2] - .8)) * .7), PLASTIC, None, True, None, True)
    sec = [(-.045, .665), (0, .615), (.045, .665)]; p.mesh([(x + wob(a), cos(a) * r, .8 + sin(a) * r) for a in [i / n * TAU for i in range(n)] for x, r in sec], [(i * 3 + j, (i + 1) % n * 3 + j, (i + 1) % n * 3 + (j + 1) % 3, i * 3 + (j + 1) % 3) for i in range(n) for j in range(3)], 0xc0c8d0, METAL, None, True, .9, True)
    for i in range(16): a = i / 16 * TAU; b = a + (.35 if i % 4 < 2 else -.35); s = 1 if i % 2 else -1; p.tube([(s * .06, cos(a) * .06, .8 + sin(a) * .06), (wob(b), cos(b) * .63, .8 + sin(b) * .63)], .011, 0xd0d6dc, METAL, 4)
    p.lathe([(1e-5, -.15), (.035, -.15), (.04, -.09), (.095, -.08), (.095, -.05), (.05, -.03), (.05, .03), (.095, .05), (.095, .08), (.04, .09), (.035, .15), (1e-5, .15)], HELM, METAL, 12, C @ ry(PI / 2))
    for a in (.5, .5 + PI): p.lathe([(1e-5, -.03), (.07, -.022), (.07, .022), (1e-5, .03)], 0xf0801a, WET, 10, C @ rx(a) @ T((.01, .40, 0)) @ ry(PI / 2) @ D(1.5, .8, 1))
    return p


# ------------------------------------------------------------------ all of them, and how they stand together (joints as in cft-rubble.js)
SETS = dict(judge=(judge, judgehead, judgelids, judgemouth, judgearm(-1), judgearm(1)), duke=(duke, dukelids, dukemouth, dukeleg, dukearm(-1), dukearm(1)), spoke=(spoke, spokehead, spokelids, spokemouth, bigwheel, spokearm(-1), spokearm(1)), small=(gavel, book, bench, tcone, sign, roller, fence, wheel))
MOST = {"s_rb_" + k: v for k, v in dict(judge=9800, judgehead=11700, judgearm=2000, judgearmg=3000, duke=17800, dukeleg=1800, dukearm=2300, dukearms=3000, spoke=10400, spokehead=7600, bigwheel=3500, spokearm=2000, spokearmm=3200, gavel=1500, book=1000, bench=1700, tcone=1000, sign=700, roller=1600, fence=1500, wheel=1200).items()}
DIST = {"s_rb_judge": .45, "s_rb_duke": .28, "s_rb_spoke": .35, "s_rb_judgehead": .22, "s_rb_spokehead": .20, "s_rb_gavel": .9, "s_rb_roller": .7}
LOW = {"s_rb_duke": .70, "s_rb_judgehead": .55, "s_rb_spokehead": .60, "s_rb_judgemouth": .75, "s_rb_spokemouth": .75, "s_rb_dukemouth": .75}   # how dark a corner gets


def stand(k, o, talking=False):
    g = lambda n: o["s_rb_" + n]; A = lambda s, x, z, a=.24, b=.22: T((s * x, 0, z)) @ ry(-s * b) @ rx(a); N = T(NECK[k]) if k in NECK else I4; out = [(g(k + "lids"), N), (g(k + "mouth"), N)] if talking else []
    if k == "judge": return out + [(g("judge"), I4), (g("judgehead"), N), (g("judgearm"), A(-1, .8, 2.25)), (g("judgearmg"), A(1, .8, 2.25, .6))]
    if k == "duke":
        if "lamp" not in o: q = P("lamp"); q.ball(0, 0, 3.72, .16, .16, .16, 0xffa51f, WET, 12, 8); o["lamp"] = q.join()
        return out + [(g("duke"), I4), (o["lamp"], I4)] + [(g("dukeleg"), T((s * .4, 0, .75)) @ rx(.25 * s)) for s in (-1, 1)] + [(g("dukearm"), A(-1, .78, 2.0)), (g("dukearms"), A(1, .78, 2.0, .15))]
    if k == "spoke": return out + [(g("spoke"), I4), (g("spokehead"), N), (g("bigwheel"), T((0, 0, .92))), (g("spokearm"), A(-1, .52, 2.7)), (g("spokearmm"), A(1, .52, 2.7, .9))]
    return [(g(n), T((x, 0, z)) @ m) for n, x, z, m in (("gavel", -5.2, 0, D(.6)), ("book", -3.5, .8, rx(1.1)), ("bench", -2.0, 0, I4), ("tcone", -.45, 0, I4), ("sign", .9, .8, rx(1.2)), ("roller", 2.9, 0, D(.85)), ("fence", 5.1, 0, I4), ("wheel", 6.7, 0, rz(.9)))]


def main():
    global FINE
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        FINE = 1.0 if k == "small" else 1.4
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    for o in objs: cull(o)
    for o in objs:
        for q in objs: q.hide_render = True
        bake([o], DIST, low=LOW.get(o.name, .5))
    for o in objs:
        if o.name in MOST: slim(o, MOST[o.name])
    if not want: write(OUT, objs)
    else:
        for o in objs: c = [v.co for v in o.data.vertices]; print("PIECE", o.name, tris(o), " ".join("%.2f..%.2f" % (min(v[i] for v in c), max(v[i] for v in c)) for i in range(3)))
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True); pic = lambda n: os.path.join(shots, n + ".png")
        for k in want or SETS:
            s = stand(k, o)
            if k == "small": sheet(pic("small"), s, (0,), 3.6, 15, 1.1, 2000); sheet(pic("small2"), [(q, m @ rz(.7)) for q, m in s], (0,), 3.6, 15, 1.1, 2000); continue
            H, W, M = dict(judge=(4.2, 3.2, 1.85), duke=(4.4, 3.2, 1.95), spoke=(4.3, 2.9, 1.95))[k]; sheet(pic(k), s, (0, 35, 90, 180), H, W, M, 560)
            fz, fw = dict(judge=(2.95, 1.8), duke=(2.6, 2.3), spoke=(3.2, 1.7))[k]; sheet(pic(k + "-face"), s, (0, 40), fw, fw * 1.15, fz, 800); sheet(pic(k + "-talk"), stand(k, o, True), (0, 40), fw, fw * 1.15, fz, 800)


if __name__ == "__main__": main()
