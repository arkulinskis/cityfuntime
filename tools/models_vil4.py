"""The book, row v4 (docs/dev/villain-models.md): Don Quixote (lance, Rocinante), the Tin Man (heart, axe), Baba Yaga (broom, mortar), the
Blank Page and the Great Blot, the windmill giant and his sails, the hut on chicken legs.

    python -I tools/slots.py blender tools/models_vil4.py [-- quixote tin ... [--shots DIR] [--fast]]     (sets named = only looked at, nothing written)

Writes theme/assets/mod-vil4.glb; then raise PACKS_LATE.vil4 in cft-world.js. Every piece s_tl_<name> takes the place of shape('<name>') in
cft-tale.js; its joints are the numbers of FIG there: ...B body (from the hips), H head (from the neck), A upper arm (from the shoulder), F forearm
and hand (from the elbow; -1 / 1 = side), L thigh (from the hip), S shin and foot (from the knee), E closed lids (in the head).
Our own designs after the words of Cervantes, Baum and Afanasyev. Blender's axes: the front is +y (the game's -z).
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *
import models_boss4 as B4

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets"); OUT = os.path.join(ASSETS, "mod-vil4.glb")
sin, cos, exp = math.sin, math.cos, math.exp
FAST = "--fast" in sys.argv
V = Vector


class Pen(B):
    def patch(self, on, pts, col, k, off=.03, d=None, rings=(1, .72, .38), **kw):   # finer: a patch follows every fold under it
        q = [V(a) for a in pts]; return super().patch(on, [q[i].lerp(q[(i + 1) % len(q)], j / 3) for i in range(len(q)) for j in range(3)], col, k, off, d, rings, **kw)


    def cloth(self, *a, **kw):   # a sheet folded over itself can come out inside out
        o = super().cloth(*a, **kw); bm = bmesh.new(); bm.from_mesh(o.data)
        if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(o.data)
        bm.free(); a, k = args_(a, kw); nx, ny, fn = a[:3]; t = BVHTree.FromPolygons([self.M @ V(fn(i / nx, j / ny)) for j in range(ny + 1) for i in range(nx + 1)], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)])
        for v in o.data.vertices:   # no spikes where the sheet is folded sharply
            q, _, _, d = t.find_nearest(v.co)
            if d is not None and d > k * 1.7: v.co = q + (v.co - q) * (k / d)
        return o


def args_(a, kw): return a, kw.get("thick", a[5] if len(a) > 5 else .03)


def N(name): return Pen("s_tl_" + name)


def mottle(c, amp=.1, s=8, dark=None, z0=0, z1=1, seed=0):
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s, seed))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .85) if dark is not None else q
    return f


def plate(c, rust=.5, s=7, seed=0, dirt=0x8f8a82, rc=0x96522a):
    """Old sheet metal: clouds, dull hollows, rust that has settled in patches."""
    def f(co, no):
        n, m = fbm(co, s, seed), fbm(co, s * .55, seed + 5); a = rgb(c)[None] * (1 + .16 * n)[:, None]; a = mix(a, rgb(dirt)[None], .45 * ss(.05, .5, m))
        a = mix(a, rgb(0xf2f4f2)[None], .28 * ss(.45, 1, no[:, 2]))
        return mix(a, rgb(rc)[None] * (1 + .3 * n)[:, None], rust * ss(.16, .40, m + .35 * n))
    return f


def skin(c, blush, spots=(), amp=.07, s=14, dark=None):
    """Skin with warm places: spots = (x, y, z, r, k)."""
    def f(co, no):
        a = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        for x, y, z, r, k in spots:
            for q in ((x, -x) if x else (0,)): d = np.sqrt((co[:, 0] - q) ** 2 + (co[:, 1] - y) ** 2 + (co[:, 2] - z) ** 2); a = mix(a, rgb(blush)[None], k * ss(r, r * .2, d))
        return a if dark is None else mix(a, rgb(dark)[None], .4 * ss(-.2, -.9, no[:, 2]))
    return f


def dents(*q):
    """Bumps pushed in: (x, y, z, r, depth) with a soft rim."""
    def f(co, no):
        o = np.zeros(len(co))
        for x, y, z, r, h in q: t = np.sqrt(((co - np.array([x, y, z])) ** 2).sum(1)) / r; o -= h * np.exp(-(t * 1.5) ** 2) - h * .25 * np.exp(-((t - 1.15) * 4) ** 2)
        return o
    return f


def sockets(qs, d=.02):
    """Hollows for the eyes, pushed straight back: (x, z, rx, rz)."""
    def f(co):
        for x, z, a, b in qs: t = np.hypot((co[:, 0] - x) / a, (co[:, 2] - z) / b); co[:, 1] -= d * ss(1.25, .45, t) * (co[:, 1] > .03)
        return co
    return f


def band(p, on, z, w, col, k, off=.006, n=16, tilt=0, r=5):
    """A hoop round something upright; its rivets are placed with on.round too."""
    return p.ribbon(on, [on.round(i / n * TAU, z + tilt * cos(i / n * TAU), r)[0] for i in range(n + 1)], w, col, k, off, 1, True, soft=False)


def keep(p, n=1):
    """The last n parts are left alone when the piece is slimmed (thin sheets would collapse)."""
    for o, _, _ in p.parts[-n:]: p.pat[o.name] = -1


def push(o, f):
    co, no = arr(o.data); co = co + no * np.asarray(f(co, no))[:, None]; o.data.vertices.foreach_set("co", co.ravel()); o.data.update(); return o


def lids(name, eyes, col, lash, k=SKIN, big=1.17):
    """The blink: both eyes closed, a crease where the lids meet."""
    p = N(name)
    for m in eyes:
        p.at(m); p.cap_(1.55, big, (0, 1, 0), col, k, 12, 4); n = 7; pts = [(sin(a) * .97, cos(a) * .97, -.30 + .22 * (a / 1.0) ** 2) for a in [-1.15 + 2.3 * i / (n - 1) for i in range(n)]]
        p.tube([V(q).normalized() * big * 1.01 for q in pts], [.02] + [.055] * (n - 2) + [.02], lash, MATTE, 3); p.at()
    return p


def blade(p, pts, w, col, k, seg=6, flat=.45, tip=.12, n=3, up=(0, 1, 0)):
    """A lock of hair: thick in the middle, pointed at the end."""
    q = smooth(pts, n); m = len(q) - 1; return p.tube(q, [w * (.65 + .6 * sin(PI * min(1, i / m * 1.15)) * .6) * (1 - (i / m) ** 3) + w * tip * (i / m) for i in range(m + 1)], col, k, seg)


# ================================================================== Don Quixote
IRON, IRON2, LEATH, WINE, GOLDB, GREY = 0xe2e4e2, 0xb4b8ba, 0x7a4a28, 0x8a3428, 0xe6b648, 0xd8d2c4
QS, QS2 = 0xe2b189, 0xcf7f5c
QEYES = [T((s * .060, .104, .205)) @ rz(-s * .16) @ D(.0385) for s in (-1, 1)]


def quixoteB():
    p = N("quixoteB")
    def cu(q):
        q.lathe([(1e-5, -.05), (.152, -.05), (.158, .02), (.146, .09), (.170, .20), (.205, .32), (.210, .42), (.185, .52), (.12, .60), (1e-5, .61)], 0, 0, 32, D(1, .80, 1)); q.ball(0, .060, .27, .125, .118, .18, seg=16, rings=10)
        q.tube([(0, .135, .03), (0, .172, .16), (0, .182, .28), (0, .158, .44), (0, .10, .55)], [.012, .020, .022, .018, .01], 0, 0, 8)
    c = p.clay(cu, plate(0x9aa6ac, .6, 6, 2), PLASTIC, 1050, .0165, 2, dents((.10, .14, .40, .055, .020), (-.12, .13, .22, .05, .018), (-.07, .15, .47, .035, .012), (.13, -.10, .3, .07, .02), (.15, .08, .16, .04, .014))); on = Skin(c)
    for z, r, y in ((-.045, .160, .80), (.075, .152, .80)): p.ring(r, .009, IRON2, METAL, 26, 4, T((0, 0, z)) @ D(1, y, 1))
    for s in (-1, 1):   # the edges of the arm holes, the seam at the side, its straps
        p.ribbon(on, [(s * (.13 + .05 * sin(a)), .16 * cos(a) * 1.0, .43 + .115 * sin(a + .9)) for a in [i / 8 * PI for i in range(9)]], .018, IRON2, METAL, .010, 2, True)
        for z in (.16, .27):
            p.ribbon(on, [(s * .3, .09, z), (s * .3, .0, z + .004), (s * .3, -.09, z)], .026, LEATH, PLASTIC, .009, 3, True); q, no = on.near((s * .3, .035, z)); p.at(T(q + no * .012) @ aim(no)); p.ring(.018, .0042, GOLDB, METAL, 4, 4, rz(PI / 4) @ D(1, 1.25, 1)); p.at()
        for i in range(5): p.stud(on, (s * .125, .17, .11 + i * .082), .0095, .009, 0xc9ccca, METAL, 7)
    for i, (x, z, r) in enumerate(((.09, .355, .030), (-.135, .19, .026), (-.05, .10, .018), (.16, .47, .022))): p.blot(on, (x, .2, z), r, 0x8e4a24, MATTE, .003, 9, i)
    # a favour of Dulcinea's, pinned over his heart
    q, no = on.front(.095, .455); p.at(T(q + no * .012) @ rz(-.45)); PK = 0xd8708a
    for s in (-1, 1): p.ball(s * .024, 0, .004, .026, .010, .017, PK, CLOTH, 9, 5, ry(s * -.35)); p.cloth(2, 4, lambda u, v, s=s: (s * (.006 + v * .022) + (u - .5) * .026, .004 + .006 * sin(v * 5), -.006 - v * .075), PK, CLOTH, .004)
    p.ball(0, .008, .002, .010, .008, .010, 0xf0b8c0, CLOTH, 7, 4); p.at()
    # the lames of the skirt, two thigh plates on straps
    for i in range(3): z, r = -.040 - i * .040, .160 + i * .011; o = p.lathe([(r - .004, .014), (r + .013, -.026), (r + .017, -.034), (r + .006, -.036), (r - .01, -.004)], plate((0x9aa6ac, 0x87939a, 0x9aa6ac)[i], .6, 7, 10 + i), PLASTIC, 26, T((0, 0, z)) @ D(1, .82, 1)); o.data.set_sharp_from_angle(angle=.8)
    for s in (-1, 1):
        def ta(u, v, s=s): a = (u - .5) * 1.15; w = (1 - .30 * v ** 3) * .125; return (s * .098 + sin(a) * w, .128 + .055 * cos(a) + .018 * v, -.150 - v * .135 - .012 * cos((u - .5) * PI) * v)
        p.cloth(6, 5, ta, plate(IRON, .8, 7, 20 + s), METAL, .010); on2 = Skin(p.parts[-1][0]); p.ribbon(on2, [V(ta(u, .93)) + V((0, .05, 0)) for u in (.06, .3, .5, .7, .94)], .012, IRON2, METAL, .007, 2, True)
        p.tube([(s * .098, .150, -.105), (s * .098, .178, -.13), (s * .098, .190, -.165)], .013, LEATH, PLASTIC, 5); p.stud(on2, (s * .098, .25, -.168), .012, .009, GOLDB, METAL, 7)
    # belt, purse, the book he should not have read
    p.ring(.158, .017, LEATH, PLASTIC, 26, 5, T((0, 0, .015)) @ rx(.05) @ D(1, .84, 1.25)); p.at(T((.0, .136, .02))); p.ring(.028, .006, GOLDB, METAL, 4, 4, rx(PI / 2) @ rz(PI / 4)); p.at(T((-.165, .055, -.055)) @ rz(.95))
    p.box(.085, .034, .115, 0, .02, 0, 0x6e2c24, PLASTIC, .006); p.box(.078, .028, .118, .006, .02, 0, 0xe9dcb8, MATTE, .003); p.box(.012, .037, .117, -.040, .02, 0, 0x541f1a, PLASTIC, .004); p.ball(.006, .040, .01, .017, .004, .022, GOLDB, METAL, 8, 4); p.at()
    # the ruff, starched once
    n = 13
    def ruff(u, v): a = u * TAU; r = .066 + v * .088; return (sin(a) * r * 1.06, cos(a) * r * .98 + .012, .634 - .020 * v + .026 * sin(a * n) * (.25 + v) + .020 * v * cos(a) * -1)
    for lay in (0, 1): p.cloth(n * 4, 2, lambda u, v, l=lay: V(ruff(u + l * .5 / n, v * (1 - .12 * l))) + V((0, 0, -.022 * l)), lambda co, no: mix(rgb(0xb9ab8e)[None], rgb(0xf4ecd8)[None], ss(.05, .15, np.hypot(co[:, 0], co[:, 1]))), CLOTH, .005)
    p.lathe([(.105, .565), (.092, .60), (.082, .645), (.074, .65)], plate(IRON2, .5, 8), METAL, 20, D(1, .9, 1))
    # the cape: moth and weather
    def cape(u, v):
        a = (u - .5) * 2.75; w = v ** .8; r = .150 + .075 * w; fold = .020 * sin(u * 23 + v * 1.5) * (.25 + w); z = .60 - .035 * abs(a) ** 2.0 * (1 - v) - v * (1.02 - .03 * sin(u * 31) - .05 * sin(u * 12 + 1) - .10 * abs(u - .5))
        return (sin(a) * (r + .055 + fold) * (1 - .1 * w), -.012 - cos(a) * (r + fold) * .88 - .06 * w, z)
    p.cloth(26, 11, cape, mottle(WINE, .20, 7, 0x5b2119, -.42, .05), CLOTH, .010); on3 = Skin(p.parts[-1][0])
    for (u, v), c, r in (((.33, .62), 0x4f6b64, .050), ((.66, .80), 0xb98a3c, .042)):
        b, no = on3.ray(V(cape(u, v)) + V((0, -.4, 0)), (0, 1, 0)); P = [b + V((x * r, 0, z * r)) for x, z in ((-1, -.9), (.9, -1), (1.05, .85), (-.85, 1))]; p.patch(on3, P, c, CLOTH, .009, (0, 1, 0))
        for i in range(4):
            for t in (.25, .7): e = P[i].lerp(P[(i + 1) % 4], t); d = (e - b).normalized() * .011; p.ribbon(on3, [e - d, e + d], .006, 0xe9dcb8, CLOTH, .016, 1, soft=False)
    p.rope([(-.155, .055, .545), (-.07, .145, .515), (.05, .160, .512), (.150, .07, .545)], .009, GOLDB, METAL, 5, 3)
    for s in (-1, 1): p.lathe([(.026, 0), (.024, .008), (.012, .013), (1e-5, .014)], GOLDB, METAL, 10, T((s * .152, .062, .545)) @ aim((s * .7, .6, .35)))
    return p


def quixoteH():
    p = N("quixoteH")
    def head(q):
        q.ball(0, -.012, .255, .130, .148, .150, seg=16, rings=12); q.ball(0, .030, .145, .098, .112, .135, seg=14, rings=10); q.ball(0, .098, .040, .050, .050, .046, seg=12)
        q.tube([(0, -.01, -.06), (0, .0, .02), (0, .01, .10)], [.047, .044, .058], 0, 0, 12); q.ball(0, .046, .0, .013, .014, .018)
        for s in (-1, 1):
            q.ball(s * .080, .082, .152, .040, .042, .030, rot=ry(s * .3)); q.tube([(s * .012, .140, .248), (s * .062, .140, .262), (s * .116, .092, .250)], [.018, .021, .014], 0, 0, 8)
            q.ball(s * .138, -.008, .185, .018, .032, .046, seg=10, rot=rz(-s * .35)); q.ball(s * .022, .196, .134, .0165, .020, .0135)
        q.tube([(0, .125, .240), (0, .168, .222), (0, .206, .188), (0, .222, .152), (0, .212, .130)], [.016, .0205, .024, .0235, .017], 0, 0, 10); q.ball(0, .124, .098, .046, .036, .030, seg=12); q.ball(0, .147, .056, .030, .015, .010, seg=10)
    def hollow(co, no): x = np.abs(co[:, 0]); return -.012 * np.exp(-((x - .085) / .030) ** 2 - ((co[:, 2] - .100) / .030) ** 2) * (co[:, 1] > 0) - .003 * ss(.006, 0, np.abs(co[:, 2] - .288 - .004 * np.cos(co[:, 0] * 40))) * (co[:, 1] > .08) - .004 * ss(.007, 0, np.abs(x - .052 - (.135 - co[:, 2]) * .35)) * ss(.09, .11, co[:, 2]) * ss(.15, .135, co[:, 2]) * (co[:, 1] > .08)
    h = p.clay(head, skin(QS, QS2, ((.078, .11, .150, .055, .75), (0, .215, .150, .05, .85), (.14, 0, .18, .06, .6), (.06, .13, .175, .03, .35)), dark=0xa8694a), SKIN, 1250, .0095, 2, hollow, warp=sockets([(-.060, .205, .042, .036), (.060, .205, .042, .036)], .020)); on = Skin(h)
    for m, s in zip(QEYES, (-1, 1)): p.eye(m, (-s * .06, .10), iris=0x6a4a26, lid=0xd79f78, lidk=SKIN, up=.56, low=.72, slant=-s * .30, seg=14, ir=.55, pupil=.29)
    HAI = lambda co, no: mix(rgb(0xa9a294)[None], rgb(0xf0eadc)[None], .5 + .5 * np.sin(co[:, 0] * 190 + co[:, 2] * 160))
    for s in (-1, 1):   # brows with a life of their own; the moustache, thin and hopeful
        for q, w in (([(s * .016, .150, .280), (s * .052, .158, .288), (s * .096, .134, .274), (s * .140, .112, .240)], .0130), ([(s * .020, .152, .270), (s * .060, .158, .274), (s * .104, .134, .254), (s * .130, .124, .236)], .0095), ([(s * .03, .156, .284), (s * .070, .160, .300), (s * .118, .140, .290)], .009)): blade(p, q, w, HAI, HAIR)
        for q, w in (([(s * .004, .172, .102), (s * .040, .182, .096), (s * .085, .160, .088), (s * .130, .130, .104), (s * .158, .118, .142), (s * .150, .118, .166)], .0135), ([(s * .006, .168, .110), (s * .040, .172, .108), (s * .080, .150, .102), (s * .118, .126, .118)], .010)): blade(p, q, w, HAI, HAIR, 7, n=4)
        for i in range(5): a = 1.45 + i * .33; blade(p, [(s * sin(a) * .128, cos(a) * .135, .265), (s * sin(a) * .150, cos(a) * .155, .19), (s * sin(a) * .155, cos(a) * .165 - .01, .11 - .02 * i % .03), (s * sin(a) * .178, cos(a) * .19 - .01, .075 - .012 * (i % 2))], .024, HAI, HAIR, 6)
    def beard(q): q.tube([(0, .130, .052), (0, .140, .022), (0, .148, -.020), (.003, .156, -.070), (.010, .176, -.130)], [.030, .037, .031, .020, .004], 0, 0, 10); q.ball(0, .148, .050, .020, .014, .014)
    p.clay(beard, HAI, HAIR, 230, .0095, 1, lambda co, no: .0035 * np.sin(np.arctan2(co[:, 0], co[:, 1] - .13) * 9 + co[:, 2] * 22))
    # Mambrino's helmet: a barber's basin with the bite for the customer's neck, much hit
    H = T((0, .004, .318)) @ rx(-.10) @ ry(.06); G = plate(GOLDB, .22, 7, 4, 0x8a5f1e, 0x6d5a24); n = 34; prof = [(.146, -.010), (.185, .002), (.285, -.002), (.300, -.006), (.310, .003), (.304, .015), (.290, .013), (.200, .017), (.170, .030), (.160, .070), (.140, .118), (.100, .150), (.045, .165)]
    def rim(a, r, z):
        k = max(0, (r - .16) / .14); f = r - max(0, k) * .128 * float(ss(.66, .52, abs(math.remainder(a - .10, TAU)))); return V((sin(a) * f * .96, cos(a) * f * 1.03, z + .016 * k * sin(a * 2 + .7) + .007 * k * sin(a * 5) - .012 * k * exp(-((math.remainder(a - 2.2, TAU)) * 3) ** 2)))
    vs = [rim(i / n * TAU, r, z) for r, z in prof for i in range(n)] + [V((0, 0, .168))]; L = len(prof); fs = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n)[::-1] for j in range(L - 1) for i in range(n)] + [((L - 1) * n + i, (L - 1) * n + (i + 1) % n, len(vs) - 1)[::-1] for i in range(n)]
    b = p.mesh(vs, fs, G, METAL, H, True, None, True); keep(p); push(b, dents((.09, .12, .42, .05, .016), (-.11, -.02, .43, .055, .018), (-.02, -.12, .47, .05, .012))); bon = Skin(b)
    p.ring(.158, .0065, 0xf0cf70, METAL, 30, 4, H @ T((0, 0, .040)) @ D(.985, 1.04, 1))
    for i in range(9): a = i / 9 * TAU + .3; p.stud(bon, H @ (V((sin(a) * .205, cos(a) * .205, .032))), .010, .008, 0xf6dc92, METAL, 6)
    for s in (-1, 1): p.ribbon(on, [(s * .150, .03, .285), (s * .152, .050, .19), (s * .120, .070, .085), (s * .055, .085, .012), (0, .10, -.004)], .014, LEATH, PLASTIC, .007, 3, True)
    return p


def quixoteE(): return lids("quixoteE", QEYES, 0xd79f78, 0x8a5a44)


SLEV = lambda co, no: mix(rgb(0xb98a3c)[None], rgb(0x7a4426)[None], (np.sin(np.arctan2(co[:, 0], co[:, 1]) * 6) > .35) * .85) * (1 + .1 * fbm(co, 9))[:, None]
def quixoteA():
    p = N("quixoteA")
    p.clay(lambda q: (q.ball(0, 0, -.005, .058, .062, .062), q.tube([(0, 0, 0), (0, 0, -.08), (0, 0, -.16), (0, 0, -.25)], [.055, .060, .050, .042], 0, 0, 12), q.ball(0, 0, -.25, .043, .043, .043)), SLEV, CLOTH, 190, .015, 1, lambda co, no: .005 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 6))
    for i in range(3): r = .083 - i * .006; o = p.lathe([(r + .004, -.034), (r + .006, -.028), (r, -.004), (r * .90, .030), (r * .62, .058), (r * .3, .069), (1e-5, .071)] if i == 0 else [(r - .006, .012), (r, -.012), (r + .005, -.022), (r + .001, -.028), (r - .010, -.010)], plate((IRON, IRON2, IRON)[i], .6, 9, 30 + i), METAL, 16, T((0, 0, -.004 - i * .030)) @ D(.95, 1.04, 1)); o.data.set_sharp_from_angle(angle=.9)
    for a in (0, PI / 2, PI, -PI / 2): p.stud(Skin(p.parts[1][0]), (sin(a) * .1, cos(a) * .1, -.022), .008, .008, GOLDB, METAL, 6)
    return p


def quixoteF(s):
    def f():
        p = N("quixoteF%d" % s); o = p.lathe([(.030, .045), (.048, .038), (.060, .012), (.062, -.008), (.054, -.030), (.046, -.036)], plate(IRON, .6, 9, 40), METAL, 16); p.lathe([(.010, 0), (.028, .003), (.032, .010), (.012, .016), (1e-5, .018)], IRON2, METAL, 10, T((0, -.052, .0)) @ rx(PI / 2))
        v = p.lathe([(.040, -.028), (.047, -.036), (.050, -.075), (.044, -.125), (.047, -.138), (.044, -.143), (.036, -.140)], plate(IRON, .7, 9, 41 + s), METAL, 16); push(v, dents((s * .05, .02, -.08, .03, .007))); on = Skin(v)
        for z in (-.058, -.112): band(p, on, z, .012, LEATH, PLASTIC, .005, 11); p.stud(on, (s * .1, 0, z), .008, .010, GOLDB, METAL, 6)
        GL = mottle(0x94602f, .15, 14); p.lathe([(.036, -.138), (.040, -.142), (.060, -.128), (.063, -.133), (.050, -.156), (.036, -.172)], GL, PLASTIC, 14); p.hand(T((0, 0, -.165)), s, GL, PLASTIC, .37, "fist", 420); return p
    f.__name__ = "quixoteF%d" % s; return f


def quixoteL():
    p = N("quixoteL")
    def br(q): q.ball(0, 0, -.02, .078, .082, .075, seg=14); q.tube([(0, 0, 0), (0, .004, -.07), (0, .002, -.14), (0, 0, -.18)], [.075, .092, .082, .052], 0, 0, 14); q.tube([(0, 0, -.16), (0, 0, -.38)], [.052, .043], 0, 0, 12); q.ball(0, 0, -.38, .043, .043, .043)
    p.clay(br, lambda co, no: np.where((co[:, 2] < -.185)[:, None], rgb(0x6b5a48)[None], SLEV(co, no)), CLOTH, 330, .017, 1, lambda co, no: .009 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 6) * ss(-.18, -.12, co[:, 2]))
    c = p.lathe([(.050, -.360), (.060, -.355), (.062, -.33), (.068, -.24), (.072, -.215), (.069, -.21), (.058, -.22)], plate(IRON, .7, 8, 50), METAL, 16); push(c, dents((.03, .06, -.29, .03, .008))); return p


def quixoteS():
    p = N("quixoteS"); k = p.clay(lambda q: (q.ball(0, .012, 0, .060, .060, .056, seg=14), q.ball(0, .045, .004, .034, .034, .042), q.ball(.0, -.0, .0, .05, .05, .05)), plate(IRON, .6, 9, 60), METAL, 170, .012, 2)
    for s in (-1, 1): p.lathe([(.034, 0), (.032, .008), (.012, .014), (1e-5, .016)], IRON2, METAL, 10, T((s * .054, .004, 0)) @ ry(s * PI / 2) @ D(1.2, 1, 1))
    def gr(q): q.tube([(0, 0, -.03), (0, -.012, -.13), (0, -.004, -.26), (0, 0, -.40)], [.050, .061, .047, .042], 0, 0, 14); q.tube([(0, .050, -.06), (0, .050, -.2), (0, .042, -.36)], [.008, .010, .008], 0, 0, 6)
    g = p.clay(gr, plate(IRON, .75, 7, 61), METAL, 260, .014, 1, dents((.035, .04, -.17, .03, .009))); on = Skin(g)
    for z in (-.055, -.375): band(p, on, z, .013, IRON2, METAL, .006, 12)
    band(p, on, -.23, .015, LEATH, PLASTIC, .006, 12)
    # a long pointed shoe of steel, in scales
    for i in range(5): t = i / 4; y = .01 + t * .155; r = .060 - .016 * t ** 2; p.ball(0, y, -.438 + (.0 if i else .012), r, .056 - .008 * t, .046 - .012 * t, plate((IRON, IRON2)[i % 2], .6, 9, 70 + i), METAL, 12, 6, rx(.25 - .1 * t))
    p.tube([(0, .19, -.446), (0, .235, -.440), (0, .262, -.422)], [.034, .018, .004], plate(IRON, .6, 9, 77), METAL, 9); p.ball(0, -.038, -.436, .044, .04, .044, plate(IRON2, .6, 9), METAL, 10, 6)
    n = 14; P = [(sin(i / n * TAU) * (.050 if cos(i / n * TAU) > 0 else .042), .075 + cos(i / n * TAU) * (.150 if cos(i / n * TAU) > 0 else .145)) for i in range(n)]
    p.mesh([(x, y, z) for z in (-.48, -.462) for x, y in P], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], 0x3a2a20, MATTE, None, True, .8, True)
    p.lathe([(.016, 0), (.016, .004), (1e-5, .004)], GOLDB, METAL, 8, T((0, -.088, -.415)) @ rx(PI / 2)); return p


def lance():   # a curtain pole with ambitions
    p = N("lance"); q = [(0, 0, -.70), (.004, .003, -.3), (-.002, 0, .1), (.004, 0, .6), (0, .004, 1.1), (.003, 0, 1.75)]
    p.tube(smooth(q, 2), [.026] * 3 + [.022] * 4 + [.019] * 4, lambda co, no: rgb(0x94603a)[None] * (1 + .16 * np.sin(co[:, 2] * 5 + np.arctan2(co[:, 0], co[:, 1]) * 2) * np.sin(co[:, 2] * 37))[:, None], MATTE, 8)
    p.lathe([(.020, -.02), (.036, -.01), (.044, .02), (.036, .05), (.020, .062)], 0xb98a3c, METAL, 12, T((0, 0, -.72)) @ rx(PI)); p.lathe([(.024, 1.70), (.032, 1.71), (.030, 1.76), (.022, 1.765), (.040, 1.80), (.026, 1.86), (.0, 1.955)], plate(0xc9ced2, .3, 8), METAL, 10)
    g = p.lathe([(.024, .20), (.032, .185), (.046, .13), (.082, .075), (.108, .055), (.112, .046), (.104, .046), (.06, .064), (.024, .08)], plate(IRON, .5, 8, 3), METAL, 18); push(g, dents((.08, .05, .07, .04, .012)))
    for z in (-.10, -.055, -.01, .035): p.ring(.026, .007, LEATH, PLASTIC, 10, 4, T((0, 0, z)) @ rx(.2))
    def flag(u, v): return (.022 + u * .30, .016 * sin(u * 9 + v) * (.3 + u), 1.665 - v * (.165 - .10 * u) - .02 * u - .05 * u * (abs(v - .5) < .2) * (u > .95))
    p.cloth(9, 5, flag, mottle(0xc23a2c, .15, 9), CLOTH, .006); fo = Skin(p.parts[-1][0])
    for d in (-1, 1): m = V((.115, d * .3, 1.60)); P = [m + V((cos(a) * r, 0, sin(a) * r)) for i in range(10) for a, r in ((i / 10 * TAU, .034 if i % 2 else .018),)]; p.patch(fo, P, 0xe9bd4c, CLOTH, .006, (0, -d, 0))
    for z in (1.655, 1.51): p.ring(.024, .006, 0xe9dcb8, CLOTH, 8, 4, T((0, 0, z)))
    return p


COAT, MANE = 0xdccdb0, 0x6b4a30
def rocinante():   # half a horse on a stick, all of it noble
    p = N("rocinante"); st = [(0, -.64, -.63), (0, -.1, -.215), (0, .30, .09), (0, .43, .20)]; p.tube(smooth(st, 3), .021, mottle(0x8f5c34, .2, 9), MATTE, 8)
    def coat(co, no): n = fbm(co, 9); a = rgb(COAT)[None] * (1 + .12 * n)[:, None]; a = mix(a, rgb(0xb39a78)[None], ss(.05, .3, fbm(co, 5, 3)) * .5); return mix(a, rgb(0xb58a7a)[None], ss(.80, .90, co[:, 1]) * .8)
    def hd(q):
        q.tube([(0, .355, .07), (0, .375, .16), (0, .405, .28), (0, .455, .40), (0, .515, .49)], [.078, .096, .083, .074, .078], 0, 0, 14); q.ball(0, .555, .515, .078, .095, .082, seg=14, rings=10)
        q.tube([(0, .57, .53), (0, .68, .470), (0, .80, .400), (0, .865, .365)], [.072, .057, .048, .055], 0, 0, 14); q.ball(0, .885, .372, .058, .044, .044, seg=12); q.tube([(0, .60, .455), (0, .72, .395), (0, .83, .335), (0, .865, .325)], [.055, .036, .031, .036], 0, 0, 10)
        for s in (-1, 1): q.ball(s * .048, .625, .545, .030, .042, .026); q.ball(s * .058, .565, .465, .030, .062, .056); q.ball(s * .030, .905, .392, .022, .020, .022)
    e = [T((s * .066, .634, .522)) @ rz(-s * 1.02) @ rx(.05) @ D(.034) for s in (-1, 1)]
    h = p.clay(hd, coat, CLOTH, 1000, .013, 2, lambda co, no: -.007 * ss(.006, 0, np.abs(co[:, 2] - (.352 - .15 * (co[:, 1] - .865)))) * (co[:, 1] > .78) - .008 * np.exp(-((np.abs(co[:, 0]) - .03) / .012) ** 2 - ((co[:, 1] - .918) / .014) ** 2 - ((co[:, 2] - .392) / .011) ** 2)); on = Skin(h)
    for m, s in zip(e, (-1, 1)): p.eye(m, (s * .25, -.05), iris=0x5a3a1e, lid=0xcdb994, lidk=CLOTH, up=.02, low=.70, slant=-s * .10, seg=12, ir=.68, pupil=.42)
    for s in (-1, 1):
        p.ball(s * .031, .924, .394, .010, .006, .013, 0x6e4a40, MATTE, 7, 4, rz(-s * .4)); m = T((s * .052, .520, .580)) @ ry(s * .42) @ rx(.30)   # ears, one not listening
        p.at(m @ rx(-.35 if s < 0 else .1)); p.cloth(5, 5, lambda u, v: ((u - .5) * .066 * sin(PI * min(1, v * .82 + .18)) ** .8, .020 * (4 * (u - .5) ** 2) * (1 - v), v * .13 - .01), coat, CLOTH, .010); keep(p); p.cloth(3, 4, lambda u, v: ((u - .5) * .036 * sin(PI * min(1, v * .82 + .18)), .012 + .010 * (4 * (u - .5) ** 2) * (1 - v), v * .10 + .005), 0xc9958a, CLOTH, .004); keep(p); p.at()
    MC = lambda co, no: rgb(MANE)[None] * (1 + .35 * np.sin(co[:, 0] * 160 + co[:, 2] * 90))[:, None]
    for i in range(11):   # the mane: what the moths left
        t = i / 10; b = V((0, .50, .60)).lerp(V((0, .290, .13)), t) + V((0, -.012 * sin(t * PI), .0)); s = -1 if i % 2 else 1; blade(p, [b + V((0, .02, .0)), b + V((s * .035, -.022, .012)), b + V((s * .070, -.030, -.045)), b + V((s * (.076 + .012 * sin(i * 3)), -.012, -.115 - .02 * (i % 3)))], .022, MC, HAIR, 6)
    for i in range(4): blade(p, [(.0 + .012 * (i - 1.5), .535, .600), (.022 * (i - 1.5), .590, .618), (.030 * (i - 1.5), .650, .580), (.030 * (i - 1.5) + .008, .672, .535 + .012 * (i % 2))], .016, MC, HAIR, 6)
    for i in range(6): a = i * 1.05; blade(p, [(0, -.62, -.615), (cos(a) * .035, -.70, -.62 + sin(a) * .03), (cos(a) * .055, -.78, -.70 + sin(a) * .03), (cos(a) * .04, -.80, -.80 + .02 * (i % 3))], .017, MC, HAIR, 5)
    p.ring(.032, .009, WINE, CLOTH, 10, 4, T((0, -.625, -.62)) @ rx(.9))
    # bridle, reins, a patch, big square teeth
    for pts in ([(cos(a) * .1, .795 + .03 * sin(a) * -.5, .375 + sin(a) * .1) for a in [i / 12 * TAU for i in range(13)]], [(cos(a) * .15, .560 - .03 * sin(a), .52 + sin(a) * .15) for a in [i / 14 * TAU for i in range(15)]]): p.ribbon(on, pts, .017, WINE, PLASTIC, .007, 1, True)
    for s in (-1, 1):
        p.ribbon(on, [(s * .1, .79, .385), (s * .1, .70, .43), (s * .1, .60, .475)], .014, WINE, PLASTIC, .008, 3, True); q, no = on.near((s * .1, .795, .375)); p.lathe([(.017, 0), (.015, .007), (1e-5, .011)], GOLDB, METAL, 9, T(q + no * .006) @ aim(no)); p.rope([q + no * .008, (s * .125, .66, .30), (s * .115, .48, .245), (s * .07, .375, .275), (s * .02, .325, .30)], .0075, WINE, PLASTIC, 5, 3)
        p.box(.018, .012, .024, s * .0105, .894, .340, 0xe8dcba, WET, .003, rx(.35))
    q, _ = on.near((.1, .40, .22)); p.patch(on, [q + V((0, y * .034, z * .038)) for y, z in ((-1, -.9), (.9, -1), (1, .9), (-.9, 1.05))], 0x5f7f78, CLOTH, .008)
    for y, z, dy, dz in ((-1, 0, 1, 0), (1, 0, 1, 0), (0, -1, 0, 1), (0, 1, 0, 1), (-1, .7, 1, 0), (1, -.7, 1, 0)): c = q + V((0, y * .034, z * .038)); p.ribbon(on, [c - V((0, dy, dz)) * .009, c + V((0, dy, dz)) * .009], .005, 0xf0e2c0, CLOTH, .013, 1, soft=False)
    return p


# ================================================================== the Tin Man
TIN, TIN2, TIN3 = 0xe6eeee, 0xb3bfc2, 0xf4f8f6
FACE = 0xa9b8be   # his face is brushed, not polished: polished metal mirrors the dark street and hides it
TEYES = [T((s * .072, .138, .222)) @ rz(-s * .20) @ D(.040) for s in (-1, 1)]


def crumple(amp=.006, s=9, seed=0, more=None):
    """Sheet metal that has been bent and beaten straight again: flat places between creases."""
    def f(co, no):
        n = np.array([noise.noise(V((c[0] * s + seed, c[1] * s, c[2] * s * .8))) for c in co]); o = amp * (1 - 5 * np.minimum(.3, np.abs(n))); return o + (more(co, no) if more else 0)
    return f


def hoop(on, z, n, a0=0): return [on.round(a0 + i / n * TAU, z)[0] for i in range(n)]


def rivets(p, on, pts, r=.0075, col=TIN3):
    for q in pts: p.stud(on, q, r, r * .9, col, METAL, 6)


def tinB():
    p = N("tinB"); n = 40; pr = [(1e-5, -.05), (.17, -.05), (.196, -.046), (.206, -.03), (.207, -.005), (.200, .004), (.212, .05), (.228, .12), (.236, .20), (.236, .28), (.231, .36), (.226, .44), (.221, .50), (.226, .508), (.226, .528), (.214, .538), (.185, .575), (.13, .610), (.075, .632), (.070, .64)]
    b = p.lathe(pr, plate(TIN, .35, 6, 1), METAL, n, D(1, .92, 1)); push(b, lambda co, no: crumple(.011, 7, 2, dents((-.13, .17, .17, .06, .018), (.17, .10, .42, .05, .014), (-.15, -.13, .35, .07, .02), (.08, .19, .10, .035, .010)))(co, no) * ss(.0, .06, co[:, 2]) * ss(.51, .45, co[:, 2])); b.data.set_sharp_from_angle(angle=.85); on = Skin(b)
    for z in (-.018, .518): band(p, on, z, .024, TIN2, METAL, .007, 28); rivets(p, on, hoop(on, z, 18, .1), .009)
    for a0 in (-2.0, 2.6):   # lapped seams, one with stitches of wire
        p.ribbon(on, [on.round(a0, z)[0] for z in (.02, .12, .22, .32, .42, .50)], .020, TIN2, METAL, .006, 2, True); rivets(p, on, [on.round(a0, z)[0] for z in (.05, .13, .21, .29, .37, .45)], .008)
    # the little door over his heart, open so that everybody can hear
    c, no = on.front(.045, .32); DOOR = [(-.092, .225), (.0, .218), (.045, .216), (.137, .225)]
    m = T((.045, .206, .32)); p.at(m); p.box(.170, .040, .180, 0, -.004, 0, 0x2a2024, MATTE, .010); fr = [(-.098, -.105), (.098, -.105), (.100, .055), (.060, .100), (0, .114), (-.060, .100), (-.100, .055)]
    p.tube([V((x, .014 - .55 * x * x, z)) for x, z in fr + fr[:1]], .012, TIN3, METAL, 5); [p.lathe([(.008, 0), (.006, .006), (1e-5, .008)], TIN3, METAL, 6, T((x, .022 - .55 * x * x, z)) @ rx(-PI / 2)) for x, z in fr]
    p.box(.150, .006, .150, .0, .017, -.005, 0x4a1f26, CLOTH, .004)   # red velvet, padded
    for x in (-.05, 0, .05):
        for z in (-.05, .0, .05): p.ball(x + (.025 if z == 0 else 0) - .008, .018, z - .004, .027, .008, .027, 0x7a2a34, CLOTH, 7, 4)
    d = T((-.108, .012, 0)) @ rz(-1.0); p.at(m @ d); o = p.poly([(-x * .92 - .098, z * .94) for x, z in fr], .008, I4, plate(TIN, .3, 9, 4), METAL); keep(p); [p.cyl(0, -.004, z - .012, .007, .024, TIN2, METAL, 8) for z in (-.06, .04)]; p.ring(.014, .004, GOLDB, METAL, 8, 4, T((-.165, .012, 0)) @ rx(PI / 2)); p.at()
    # a brass tap on his side, the collar
    t, no = on.near((-.3, .06, .08)); p.at(T(t) @ aim(no)); p.lathe([(.024, -.005), (.024, .006), (.012, .010), (.012, .045), (1e-5, .046)], GOLDB, METAL, 9); p.at(T(t + no * .042)); p.tube([(0, 0, .0), (-.018, .006, -.004), (-.024, .008, -.028)], [.011, .011, .009], GOLDB, METAL, 7); p.ball(0, 0, .022, .007, .007, .016, GOLDB, METAL, 6, 4); p.ball(0, 0, .034, .024, .008, .008, 0xc23a2c, PLASTIC, 8, 4, rz(.5)); p.at()
    for i in range(3): p.ring(.066 - .003 * i, .012, plate(TIN2, .3, 9), METAL, 18, 5, T((0, 0, .640 + i * .018)))
    p.at(); NK = lambda co, no: rgb(0xc2402f)[None] * (1 + .12 * fbm(co, 14))[:, None]   # a red neckerchief, knotted at the side, so that the wind does not whistle
    def nk(u, v): a = u * TAU; r0 = .078 + .070 * v; return (sin(a) * r0, cos(a) * r0 * .95 + .004, .660 - .052 * v - (.055 + .02 * sin(u * 40)) * v * max(0, cos(a - .15)) ** 3 + .006 * sin(a * 7) * v)
    p.cloth(26, 4, nk, NK, CLOTH, .009); p.ball(.075, .108, .634, .024, .021, .022, NK, CLOTH, 9, 6)
    for a, b in ((.9, .0), (.35, .02)): p.cloth(2, 5, lambda u, v: (.080 + .012 * v * a + (u - .5) * (.022 + .045 * v), .118 + .055 * v - .030 * v * v + b * v, .628 - .110 * v * (.8 + b * 8) + .01 * sin(v * 6 + a)), NK, CLOTH, .006)
    for i in range(9): a = i * .7 + .3; q = V(nk(a / TAU, .55)); p.ball(q.x, q.y, q.z + .009, .009, .009, .004, 0xf4ecd8, CLOTH, 6, 3)
    p.at()
    # an oil can on a string at his hip
    p.at(T((.225, -.03, .02)) @ rz(-1.5)); p.lathe([(.045, -.085), (.048, -.08), (.048, -.03), (.040, -.018), (.014, .004), (.008, .010), (1e-5, .011)], plate(0xc88a34, .3, 9, 8), METAL, 14, T((0, .045, 0))); p.tube([(0, .045, .0), (.0, .055, .04), (.01, .080, .075)], [.009, .006, .004], GOLDB, METAL, 6); p.tube([(0, .010, -.03), (0, -.010, -.045), (0, .0, -.075)], .005, GOLDB, METAL, 5); p.at()
    return p


def tinH():
    p = N("tinH"); pr = [(1e-5, .03), (.10, .03), (.140, .034), (.152, .045), (.158, .08), (.164, .16), (.167, .25), (.166, .33), (.160, .36), (.162, .366), (.160, .376), (.13, .392), (1e-5, .400)]
    b = p.lathe(pr, plate(FACE, .22, 8, 3), PLASTIC, 36, D(1, .96, 1)); push(b, lambda co, no: crumple(.0045, 11, 5, dents((-.12, .10, .33, .04, .012), (.15, -.04, .28, .05, .014)))(co, no) * ss(.06, .1, co[:, 2]) * ss(.36, .33, co[:, 2])); b.data.set_sharp_from_angle(angle=.85); on = Skin(b)
    p.lathe([(.052, -.04), (.050, .02), (.060, .035)], plate(TIN2, .3, 9), METAL, 14)
    band(p, on, .366, .016, TIN2, METAL, .005, 24); p.ribbon(on, [on.round(PI, z)[0] for z in (.05, .14, .24, .35)], .018, TIN2, METAL, .006, 2, True); rivets(p, on, [on.round(PI, z)[0] for z in (.08, .15, .22, .29)], .006)
    # the jaw: a plate of its own on two bolts
    J = plate(0xc4d0d4, .25, 9, 9)
    def jaw(q): q.ball(0, .060, .046, .130, .118, .050, seg=18, rings=10); q.ball(0, .150, .038, .055, .034, .034, seg=12); [q.tube([(s * .120, .070, .055), (s * .150, .030, .09), (s * .158, .0, .13)], [.030, .024, .022], 0, 0, 8) for s in (-1, 1)]
    j = p.clay(jaw, J, PLASTIC, 420, .0105, 2, lambda co, no: crumple(.003, 14, 3)(co, no)); jon = Skin(j); [p.hexbolt(T((s * .168, .0, .135)) @ ry(s * PI / 2), .017, TIN3, METAL, TIN2) for s in (-1, 1)]
    rivets(p, jon, [jon.front(x, .052)[0] for x in (-.105, -.080, .080, .105)], .007)
    # a mouth like a letter box, with the corners up
    bj = Skin(b, j); X = (-.092, -.075, -.045, 0, .045, .075, .092); mz = lambda x: .076 + 3.6 * x * x
    p.ribbon(bj, [bj.front(x, mz(x))[0] for x in X], [.004, .010, .013, .014, .013, .010, .004], 0x4b2f33, MATTE, .004, 3)
    for up in (1, -1): p.tube(smooth([bj.front(x, mz(x) + up * (.011 - .8 * x * x))[0] + V((0, .003, 0)) for x in X], 2), .0055 if up > 0 else .0075, J, METAL, 6)
    for m, s in zip(TEYES, (-1, 1)):
        p.eye(m, (-s * .05, .12), iris=0x3f86b4, lid=0xb4c2c8, lidk=PLASTIC, up=.72, low=.80, slant=-s * .28, seg=14, ir=.60, pupil=.32)
        p.ring(1.22, .15, TIN2, METAL, 18, 5, m @ T((0, .25, 0)) @ rx(PI / 2)); [p.stud(on, m @ (V((cos(a) * 1.24, .4, sin(a) * 1.24))), .0048, .012, TIN3, METAL, 5) for a in [i / 8 * TAU + .2 for i in range(8)]]
        BR = [(s * .028, .172, .292), (s * .072, .176, .316), (s * .118, .146, .306), (s * .140, .120, .286)]; p.tube(smooth(BR, 3), [.006, .010, .012, .012, .012, .011, .010, .009, .008, .004], 0x59666b, METAL, 6)
        q, no = on.near((s * .125, .14, .128)); p.lathe([(.032, 0), (.030, .004), (.018, .008), (1e-5, .009)], lambda co, no: rgb(0xd98774)[None] * (1 + .15 * fbm(co, 20))[:, None], PAINT, 12, T(q) @ aim(no))
        # ears: the keys he was wound up with
        p.at(T((s * .160, -.005, .200)) @ ry(s * PI / 2)); p.lathe([(.030, 0), (.030, .010), (.016, .014), (.013, .040), (1e-5, .042)], TIN2, METAL, 10); p.at(T((s * .212, -.005, .200)) @ rx(.35 * s))
        for t in (-1, 1): p.ring(.020, .0062, GOLDB, METAL, 10, 4, T((0, 0, t * .026)) @ ry(PI / 2) @ D(1, .9, 1))
        p.at()
    p.lathe([(.034, -.012), (.030, .006), (.020, .035), (.013, .066), (.016, .070), (.012, .076), (1e-5, .077)], plate(TIN2, .5, 9, 2), METAL, 12, T((0, .158, .172)) @ rx(-PI / 2 - .12))
    # the hat: a funnel that has been sat on, a daisy in its spout
    H = T((.010, -.004, .388)) @ ry(.13) @ rx(.06); F = plate(TIN2, .4, 7, 11); f = p.lathe([(.196, .004), (.212, -.004), (.218, .004), (.212, .014), (.196, .016), (.150, .070), (.105, .118), (.066, .152), (.042, .172), (.038, .180)], F, METAL, 32, H); push(f, crumple(.005, 10, 8, dents((.10, .10, .47, .055, .022), (-.13, .02, .44, .05, .014)))); f.data.set_sharp_from_angle(angle=.6)
    p.ring(.044, .008, TIN3, METAL, 14, 4, H @ T((0, 0, .180))); sp = smooth([H @ V(q) for q in ((0, 0, .172), (.0, 0, .235), (.012, 0, .285), (.045, .006, .325))], 3); p.tube(sp, [.036, .035, .034, .033, .032, .031, .030, .029, .028, .031], F, METAL, 12); p.ring(.206, .0065, TIN3, METAL, 30, 4, H @ T((0, 0, .006)))
    e = sp[-1]; d = (sp[-1] - sp[-3]).normalized(); p.at(T(e) @ aim(d)); p.tube([(0, 0, -.02), (.004, 0, .03), (.0, .004, .058)], .005, 0x4f7a3a, LEAF, 5)
    for i in range(9): a = i / 9 * TAU; p.ball(cos(a) * .026, sin(a) * .026, .062, .019, .009, .004, 0xf4f0e4, LEAF, 7, 4, rz(a) @ ry(-.25))
    p.ball(0, 0, .064, .013, .013, .009, 0xeab33a, LEAF, 8, 4); p.at(); return p


def tinE(): return lids("tinE", TEYES, plate(0xb4c2c8, .2, 9), 0x4b575c, PLASTIC)


def pipe(p, pts, r, col, seg=14): o = p.tube(pts, r, col, METAL, seg); o.data.set_sharp_from_angle(angle=.6); return o


def tinA():
    p = N("tinA"); p.ball(0, 0, 0, .064, .066, .064, plate(TIN2, .5, 9, 1), METAL, 14, 8); p.ring(.050, .008, TIN3, METAL, 14, 4, T((0, 0, -.040)))
    o = pipe(p, [(0, 0, z) for z in (-.030, -.07, -.11, -.15, -.19, -.222)], [.047, .050, .048, .050, .048, .047], plate(TIN, .4, 8, 5)); push(o, crumple(.005, 15, 2)); on = Skin(o); p.ribbon(on, [on.round(PI, z)[0] for z in (-.05, -.13, -.21)], .013, TIN2, METAL, .005, 2, True); rivets(p, on, [on.round(PI, z)[0] for z in (-.07, -.12, -.17)], .005)
    for i in range(3): p.ring(.043, .0085, plate(TIN2, .4, 9), METAL, 14, 4, T((0, 0, -.226 - i * .014)))
    return p


def tinF(s):
    def f():
        p = N("tinF%d" % s); p.ball(0, 0, 0, .042, .044, .042, plate(TIN2, .5, 9, 2), METAL, 12, 7); p.hexbolt(T((s * .036, 0, 0)) @ ry(s * PI / 2), .018, TIN3, METAL, TIN2)
        o = pipe(p, [(0, 0, z) for z in (-.026, -.05, -.09, -.13, -.165)], [.040, .045, .048, .052, .056], plate(TIN, .35, 8, 6 + s)); push(o, crumple(.0045, 15, 6)); on = Skin(o); band(p, on, -.158, .014, TIN2, METAL, .005, 12); rivets(p, on, hoop(on, -.158, 6), .006)
        p.lathe([(.055, -.166), (.036, -.168), (.030, -.180)], 0x555f63, METAL, 14); G = plate(0xc6d2d4, .25, 12, 3); p.hand(T((0, 0, -.172)), s, G, METAL, .37, "fist" if s > 0 else "open", 460)
        for i in range(4):   # knuckle joints
            y = (.115 - i * .23 / 3) * .37; p.ring(.0190, .0034, TIN3, METAL, 9, 3, T((s * (.030 if s > 0 else .012), y * 1.05, -.172 - (.165 if s > 0 else .185) * .37)) @ rx((.42 - i * .27) * (0 if s > 0 else 1)))
        return p
    f.__name__ = "tinF%d" % s; return f


def tinL():
    p = N("tinL"); p.ball(0, 0, -.005, .078, .078, .070, plate(TIN2, .5, 9, 3), METAL, 14, 8); o = pipe(p, [(0, 0, z) for z in (-.03, -.08, -.14, -.20, -.26)], [.066, .070, .067, .066, .063], plate(TIN, .45, 7, 8)); push(o, crumple(.006, 12, 9)); on = Skin(o)
    p.ribbon(on, [on.round(PI, z)[0] for z in (-.05, -.15, -.25)], .015, TIN2, METAL, .005, 2, True); rivets(p, on, [on.round(PI, z)[0] for z in (-.07, -.13, -.19)], .0055); [p.ring(.056, .010, plate(TIN2, .4, 9), METAL, 16, 4, T((0, 0, -.268 - i * .016))) for i in range(3)]; return p


def tinS():
    p = N("tinS"); p.ball(0, .006, 0, .058, .062, .055, plate(TIN2, .5, 9, 4), METAL, 14, 8); [p.hexbolt(T((s * .050, 0, 0)) @ ry(s * PI / 2), .022, TIN3, METAL, TIN2) for s in (-1, 1)]
    o = pipe(p, [(0, 0, z) for z in (-.035, -.09, -.15, -.21, -.262)], [.056, .060, .064, .068, .073], plate(TIN, .55, 7, 12)); push(o, crumple(.006, 12, 4)); on = Skin(o); band(p, on, -.250, .016, TIN2, METAL, .006, 14); rivets(p, on, hoop(on, -.250, 7), .007)
    # shoes like two sardine tins
    def sh(q): q.ball(0, .075, -.345, .080, .145, .060, seg=18, rings=10); q.ball(0, .130, -.335, .078, .085, .062, seg=16, rings=10); q.tube([(0, 0, -.25), (0, .01, -.34)], [.060, .072], 0, 0, 14)
    k = p.clay(sh, plate(0xc6d2d4, .5, 8, 13), METAL, 330, .0145, 2, crumple(.004, 12, 1)); on = Skin(k); p.tube([V((sin(a) * .0815, .078 + cos(a) * .147, -.350)) for a in [i / 20 * TAU for i in range(21)]], .0055, TIN2, METAL, 5)
    n = 18; P = [(sin(i / n * TAU) * .084, .078 + cos(i / n * TAU) * .150) for i in range(n)]; p.mesh([(x, y, z) for z in (-.400, -.376) for x, y in P], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], TIN2, METAL, None, True, .8, True)
    p.at(T((.0, .165, -.283)) @ rx(-.4)); p.tube([(-.02, 0, 0), (.02, 0, 0)], .009, TIN3, METAL, 6); p.ring(.014, .004, TIN3, METAL, 8, 4, T((.026, 0, 0)) @ ry(PI / 2)); p.at(); return p


def tinheart():
    p = N("tinheart")
    def h(q):
        for s in (-1, 1): q.ball(s * .024, 0, .020, .0335, .017, .032, seg=12, rings=8); q.tube([(s * .030, 0, .012), (s * .014, 0, -.030), (0, 0, -.058)], [.026, .021, .006], 0, 0, 8)
        q.ball(0, 0, -.006, .030, .017, .032)
    p.clay(h, 0xffffff, MATTE, 260, .0062, 3); return p


def tinaxe():
    p = N("tinaxe"); W0 = lambda co, no: rgb(0x9a6436)[None] * (1 + .18 * np.sin(co[:, 2] * 6 + np.arctan2(co[:, 0], co[:, 1]) * 2) * np.sin(co[:, 2] * 41))[:, None]
    p.tube(smooth([(0, .0, -.35), (.012, 0, -.28), (0, 0, -.12), (-.004, 0, .15), (.002, 0, .40), (0, 0, .62)], 3), [.029, .027, .022, .021, .021, .021, .021, .020, .020, .020, .020, .019, .019, .019, .019, .019], W0, MATTE, 9)
    # the head: x is the blade's way
    pr = [(-.055, .045, .021), (-.03, .050, .026), (.0, .052, .029), (.03, .046, .024), (.075, .050, .017), (.12, .070, .012), (.158, .100, .006), (.182, .118, .0008)]; vs, fs = [], []; m = 6
    for x, h, t in pr: vs += [(x + (.022 * -((k / 1.0) ** 2) if x > .1 else 0), sg * t * (1 if abs(k) < .9 else .5), .53 + k * h - (x * .10 if k < 0 else -.02 * x)) for sg, k in ((1, -1), (1, 0), (1, 1), (-1, 1), (-1, 0), (-1, -1))]
    for i in range(len(pr) - 1): fs += [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for j in range(m)]
    fs += [tuple(reversed(range(m))), tuple((len(pr) - 1) * m + j for j in range(m))]; o = p.mesh(vs, fs, lambda co, no: mix(plate(0x76848a, .35, 11, 2)(co, no), rgb(0xe6ecec)[None], ss(.135, .150, co[:, 0])), METAL, None, True, .7, True)
    p.ball(0, 0, .625, .020, .020, .012, 0xb98a54, WOOD, 8, 4); p.ring(.024, .006, 0x5a3a20, PLASTIC, 10, 4, T((0, 0, .455)))
    for z in (-.06, -.035, -.01, .015, .04): p.ring(.0235, .006, 0x7a2f2a, CLOTH, 9, 4, T((0, 0, z)) @ rx(.18))
    p.box(.034, .006, .034, .035, .030, .53, 0xd06a5a, PAINT, .002, ry(.8)); return p


SETS = dict(quixote=[quixoteB, quixoteH, quixoteE, quixoteA, quixoteF(-1), quixoteF(1), quixoteL, quixoteS, lance, rocinante],
            tin=[tinB, tinH, tinE, tinA, tinF(-1), tinF(1), tinL, tinS, tinheart, tinaxe])
MOST = dict(quixoteB=2580, quixoteH=2700, **{'quixoteF1': 700, 'quixoteF-1': 700, 'tinF1': 720, 'tinF-1': 720}, tinaxe=620, quixoteA=330, lance=520, rocinante=1700, quixoteS=560, quixoteL=420, tinB=2000, tinH=2300, tinA=360, tinL=360, tinS=560)

# ================================================================== Baba Yaga
YS, YS2, CARD, SHAWL, PLUM, SCARF, CREAM, OCHRE = 0xdbb08a, 0xcb7a5c, 0x5f7d4e, 0x83303f, 0x4d3a62, 0xc4332b, 0xf0e4c8, 0xe0aa42
YEYES = [T((s * .076, .128, .205)) @ rz(-s * .16) @ D(.046 if s > 0 else .040) for s in (-1, 1)]


def flower(p, on, q, r, c, mid=OCHRE, leaf=0x5f8a4a, d=None, n=5, off=.004):
    """A folk flower laid on cloth."""
    c0, no = on.ray(V(q) - V(d) * 3, d) if d else on.near(q); p.at(T(c0 + no * off) @ aim(no))
    for i in range(n): a = i / n * TAU + .3; p.ball(cos(a) * r * .60, sin(a) * r * .60, 0, r * .44, r * .36, r * .13, c, CLOTH, 7, 3, rz(a))
    p.ball(0, 0, .001, r * .28, r * .28, r * .20, mid, CLOTH, 7, 3)
    if leaf is not None: [p.ball(cos(a) * r * 1.25, sin(a) * r * 1.25, -.001, r * .42, r * .19, r * .09, leaf, CLOTH, 6, 3, rz(a)) for a in (.0, 2.2, 4.2)]
    p.at()


SK = [(.16, .150), (.10, .205), (.0, .245), (-.10, .280), (-.20, .312), (-.29, .333), (-.36, .345)]
def skirt(a, z, off=0):
    r = np.interp(-z, [-q[0] for q in SK], [q[1] for q in SK]); f = ss(.10, -.34, z); return V((sin(a) * (r + off + .017 * f * cos(a * 15) + .008 * f * cos(a * 7 + 1)), -.02 + cos(a) * (r + off + .017 * f * cos(a * 15) + .008 * f * cos(a * 7 + 1)), z))


def yagaB():
    p = N("yagaB"); n = 60; zs = [q[0] for q in SK]; m = len(zs)
    def plum(co, no): a = np.arctan2(co[:, 0], co[:, 1] + .02); return mix(rgb(PLUM)[None] * (1 + .10 * fbm(co, 9))[:, None], rgb(0x7d62a0)[None], ss(-.2, 1, np.cos(a * 15)) * ss(.05, -.3, co[:, 2]) * .5)
    p.mesh([skirt(i / n * TAU, z) for z in zs for i in range(n)], [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m - 1) for i in range(n)], plum, CLOTH, fix=True)
    p.mesh([skirt(i / n * TAU, -.36, -.004 - .05 * k) for k in (0, 1) for i in range(n)], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], 0x2a2036, CLOTH)
    def hem(z, w, off, c, k=n): p.mesh([skirt(i / k * TAU, z + t, o) for t, o in ((-w, .001), (-w * .7, off), (w * .7, off), (w, .001)) for i in range(k)], [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(3) for i in range(k)], c, CLOTH, fix=True)
    hem(-.300, .034, .006, 0xb8322c); hem(-.345, .008, .008, OCHRE); hem(-.255, .006, .008, OCHRE)
    for i in range(30):   # cross-stitch: lozenges and dots
        a = i / 30 * TAU; q = skirt(a, -.300, .009); nrm = V((sin(a), cos(a), .25)).normalized(); h, w = (.024, .019) if i % 2 == 0 else (.010, .008); t = V((cos(a), -sin(a), 0)); u = nrm.cross(t).normalized()
        p.mesh([q + t * w, q + u * h, q - t * w, q - u * h, q + nrm * .005], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], CREAM if i % 2 == 0 else OCHRE, CLOTH, fix=False); o = p.parts[-1][0]; p._out(o, nrm)
    hem(-.374, .014, -.003, CREAM)   # a white petticoat
    # the back of somebody who has carried a lot
    def tor(q):
        q.ball(0, -.015, .225, .215, .205, .215, seg=18, rings=12, rot=rx(-.30)); q.ball(0, -.085, .335, .165, .135, .140, seg=14, rings=10); q.ball(0, .060, .400, .125, .115, .100, seg=14); q.ball(0, .085, .19, .175, .125, .105, seg=14)
        for s in (-1, 1): q.ball(s * .160, .005, .395, .085, .085, .080)
    c = p.clay(tor, mottle(CARD, .16, 11, 0x46603c, .05, .3), CLOTH, 560, .019, 2, lambda co, no: .0035 * np.sin(co[:, 2] * 150) * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 26)); on = Skin(c)
    # shawl: crossed in front, a point behind, fringe, roses
    def shw(u, v, off=0):
        a = (u - .5) * 2 * 2.98 + PI; back = .5 + .5 * cos(a - PI); L = .17 + .19 * back ** 3 + .05 * (1 - back); top = V((sin(a) * .092, .070 + cos(a) * .085, .485 - .012 * back)); low, _ = on.ray((sin(a) * .9, cos(a) * .9, .475 - L), (-sin(a), -cos(a), -.05))
        q, no = on.near(top.lerp(low, v) + V((sin(a) * .16, cos(a) * .16, .15)) * sin(PI * v)); return q + no * (.013 + off + .005 * v + .008 * v * sin(u * 34) + (.008 if u > .93 else 0))
    p.cloth(32, 7, lambda u, v: shw(u, v), mottle(SHAWL, .16, 12), CLOTH, .009)
    p.tube([shw(i / 34, .90, .010) for i in range(35)], .0065, OCHRE, CLOTH, 4)
    for i in range(27): u = (i + .5) / 27; q = V(shw(u, 1.0)); a = (u - .5) * 5.96 + PI; o = V((sin(a), cos(a), 0)); blade(p, [q, q + o * .014 + V((0, 0, -.030)), q + o * .014 + V((.004 * sin(i * 3), 0, -.066))], .0105, OCHRE if i % 3 else CREAM, CLOTH, 4, n=2)
    for u, v, r, cc in ((.50, .62, .040, 0xe8b9a8), (.36, .60, .030, OCHRE), (.64, .60, .030, OCHRE), (.22, .58, .026, 0xe8b9a8), (.78, .58, .026, 0xe8b9a8)):
        q, q2, q3 = V(shw(u, v, .006)), V(shw(u + .02, v, .006)), V(shw(u, v + .08, .006)); no = (q2 - q).cross(q3 - q).normalized(); no = no if no.dot(V((q.x, q.y, .1))) > 0 else -no; p.at(T(q) @ aim(no)); [p.ball(cos(a) * r * .6, sin(a) * r * .6, 0, r * .46, r * .38, r * .16, cc, CLOTH, 7, 3, rz(a)) for a in [i / 5 * TAU for i in range(5)]]; p.ball(0, 0, .002, r * .28, r * .28, r * .2, 0x6a8f4e, CLOTH, 6, 3); p.at()
    p.at(T((0, .180, .345)) @ rx(-.35)); p.lathe([(.034, 0), (.034, .006), (.024, .013), (.017, .010), (1e-5, .016)], GOLDB, METAL, 12, rx(-PI / 2)); p.ball(0, .014, 0, .014, .009, .014, 0x3f8f6a, WET, 8, 5); p.at()
    # apron with a pocket: herbs, a wooden spoon
    def ap(u, v): a = (u - .5) * (1.02 + .22 * v); z = .085 - v * .335; q = skirt(a, z, .018 + .006 * v); return q + V((0, .012 * sin(v * PI) + .004 * sin(u * 19) * v, 0))
    p.cloth(10, 8, ap, mottle(0xe6dbc2, .08, 12, 0xcdbd9c, -.26, -.1), CLOTH, .007)
    for v, w, cc in ((.93, .013, 0xc4332b), (.84, .005, 0xc4332b), (.76, .005, 0x3f6f8a)): p.mesh([V(ap(i / 12, v + t)) + V((0, .009, 0)) for t in (w * 2.2, -w * 2.2) for i in range(13)], [(i, i + 1, 14 + i, 13 + i) for i in range(12)], cc, CLOTH); p._out(p.parts[-1][0], (0, 1, 0))
    for i in range(7): q = V(ap((i + .5) / 7, .93)) + V((0, .013, 0)); p.mesh([q + V((.011, 0, 0)), q + V((0, 0, .013)), q - V((.011, 0, 0)), q - V((0, 0, .013))], [(0, 1, 2, 3)], CREAM, CLOTH); p._out(p.parts[-1][0], (0, 1, 0))
    P = [V(ap(u, v)) + V((0, .012, 0)) for u, v in ((.52, .24), (.90, .24), (.88, .50), (.72, .55), (.55, .50))]; p.mesh(P + [sum(P, V()) / 5 + V((0, .018, 0))], [(i, (i + 1) % 5, 5) for i in range(5)], 0x3f6f8a, CLOTH); p._out(p.parts[-1][0], (0, 1, 0)); p.tube([P[0] + V((0, .003, 0)), (P[0] + P[1]) / 2 + V((0, .018, -.006)), P[1] + V((0, .003, 0))], .006, CREAM, CLOTH, 5)
    q = (P[0] + P[1]) / 2; p.tube([q + V((.02, .0, -.05)), q + V((.032, .008, .03)), q + V((.038, .012, .055))], .0055, 0xb07a44, WOOD, 6); p.ball(*(q + V((.042, .014, .078))), .017, .008, .025, 0xb07a44, WOOD, 9, 5, ry(.15))
    for i in range(5): e = q + V((-.045 + i * .011, .010, .045 + .012 * (i % 2))); p.tube([q + V((-.025, 0, -.04)), e], .0028, 0x4f7a3a, LEAF, 4); [p.ball(e.x + t * .009, e.y, e.z - .006 * j, .010, .004, .006, 0x6a9a4a, LEAF, 6, 3, ry(t * -.6)) for j, t in enumerate((-1, 1, 0))]
    p.tube([skirt(i / 22 * TAU, .088, .020) for i in range(23)], .011, 0xc4332b, CLOTH, 5)
    for s in (-1, 1): k = skirt(-.95, .08, .035); blade(p, [k, k + V((s * .030 - .02, .02, -.05)), k + V((s * .036 - .03, .02, -.13))], .013, 0xc4332b, CLOTH, 5)
    for i in range(9): a = (i - 4) * .30; p.ball(sin(a) * .100, .085 + cos(a) * .095, .425 - .035 * cos(a), .0145, .0145, .0145, 0xd98a2a if i % 2 else 0xb8501e, WET, 8, 5)
    return p


def yagaH():
    p = N("yagaH")
    def head(q):
        q.ball(0, -.005, .205, .165, .155, .170, seg=16, rings=12); q.ball(0, .060, .085, .118, .105, .085, seg=14, rings=10); q.tube([(0, .05, .035), (0, .125, .012), (0, .172, .020)], [.070, .052, .034], 0, 0, 10); q.tube([(0, -.03, -.06), (0, .0, .06)], [.06, .07], 0, 0, 10)
        for s in (-1, 1):
            q.ball(s * .098, .118, .118, .052, .046, .042, seg=12); q.tube([(s * .018, .152, .250), (s * .070, .158, .268), (s * .128, .112, .254)], [.018, .021, .014], 0, 0, 8); q.ball(s * .030, .238, .104 + .004 * s, .019, .022, .016)
        q.tube([(0, .135, .245), (.003, .180, .222), (.012, .218, .185), (.004, .246, .140), (-.007, .268, .100), (-.008, .270, .072)], [.021, .028, .031, .034, .031, .019], 0, 0, 10); q.ball(0, .195, .118, .026, .050, .024)
        q.ball(0, .150, .030, .050, .026, .013); q.ball(0, .140, .074, .058, .030, .016)
    def lines(co, no):
        x, z = np.abs(co[:, 0]), co[:, 2]; f = co[:, 1] > .08; o = -.006 * f * ss(.006, 0, np.abs(x - .056 - (.115 - z) * .55 - 2.2 * np.maximum(0, .1 - z) ** 2)) * ss(.03, .05, z) * ss(.135, .115, z)
        for k in range(3): o -= .0035 * f * ss(.005, 0, np.abs(z - .283 - k * .017 - .006 * np.cos(x * 45))) * ss(.10, .06, x)
        return o - .003 * f * ss(.004, 0, np.abs(np.hypot(x - .076, (z - .205) * 1.1) - .066)) * (z < .19)
    h = p.clay(head, skin(YS, YS2, ((.098, .150, .118, .060, .95), (-.007, .270, .092, .050, .85), (0, .165, .02, .04, .5)), dark=0xa8694a), SKIN, 1250, .0098, 2, lines, warp=sockets([(-.076, .205, .046, .040), (.076, .205, .050, .045)], .018)); on = Skin(h)
    for m, s in zip(YEYES, (-1, 1)): p.eye(m, (-s * .08, .06), iris=0x86ad3c, lid=0xcf9c78, lidk=SKIN, up=.62 if s > 0 else .40, low=.62, slant=s * .10, seg=14, ir=.58, pupil=.27)
    for q, r in (((.034, .250, .150), .012), ((-.072, .15, .058), .009)): c0, no = on.near(q); p.ball(*c0, r, r, r, 0xa8604a, SKIN, 8, 5); [p.tube([c0 + no * r * .7, c0 + no * r * 2.0 + V((d, 0, .006))], .0014, 0x6a5a50, HAIR, 3) for d in (-.005, .005)] if r > .01 else None
    HC = lambda co, no: mix(rgb(0x9a958c)[None], rgb(0xe8e4da)[None], .5 + .5 * np.sin(co[:, 0] * 170 + co[:, 2] * 130))
    for s in (-1, 1):   # brows like two old brushes, one always asking
        u = .016 if s > 0 else 0
        for i in range(5): t = i / 4; b = V((s * (.028 + .085 * t), .168 - .030 * t * t, .262 + u + .022 * sin(t * PI))); blade(p, [b, b + V((s * .022, .018, .012 - .008 * t)), b + V((s * .048, .012, .006 - .026 * t))], .0135, HC, HAIR, 5)
        for q in ([(s * .040, .128, .318), (s * .100, .138, .302), (s * .146, .114, .240), (s * .158, .100, .160), (s * .168, .104, .120)], [(s * .12, .10, .290), (s * .162, .096, .20), (s * .166, .100, .11), (s * .150, .116, .062)]): blade(p, q, .013, HC, HAIR, 6)
    X = (-.066, -.050, -.026, 0, .026, .050, .066); mz = lambda x: .047 + 5.5 * x * x + .10 * x
    p.ribbon(on, [on.front(x, mz(x))[0] for x in X], [.003, .009, .012, .013, .012, .009, .003], 0x5a2028, MATTE, .004, 3); q, no = on.front(.022, mz(.022)); p.box(.013, .009, .019, q.x, q.y + .004, q.z - .003, 0xf4ecd2, WET, .003, ry(.12))
    p.tube(smooth([on.front(x, mz(x) - .011 + 1.2 * x * x)[0] + V((0, .002, 0)) for x in X[1:-1]], 2), [.003, .005, .006, .007, .007, .007, .006, .005, .003], 0xc4705c, SKIN, 6)
    # the headscarf
    def sc(q):
        q.ball(0, -.050, .225, .212, .182, .210, seg=20, rings=14); q.ball(0, -.150, .120, .130, .095, .130, seg=14, rings=10); q.ball(0, -.02, .30, .175, .150, .135, seg=16, rings=10)
        E = [(0, .096, .400), (s_ := .095, .088, .385), (.168, .056, .305), (.192, .034, .205), (.178, .042, .105), (.120, .072, .015), (.045, .100, -.040)]; q.tube(smooth(E + [(-x, y, z) for x, y, z in E[::-1]][:], 3)[:19], .024, 0, 0, 8); q.tube(smooth([(-x, y, z) for x, y, z in E], 3), .024, 0, 0, 8)
    def fold(co, no):
        a = np.arctan2(np.abs(co[:, 0]), co[:, 2] + .06); r = np.hypot(co[:, 1] - .10, co[:, 2] + .05); return .0065 * np.sin(np.arctan2(co[:, 1] - .10, co[:, 2] + .05) * 13 + 2 * np.sin(co[:, 0] * 9)) * ss(.02, .10, np.abs(co[:, 0])) * ss(.45, .1, r) + .004 * np.sin(co[:, 2] * 60 + co[:, 0] * 25) * ss(-.05, -.15, co[:, 1])
    k = p.clay(sc, mottle(SCARF, .16, 11, 0x952219, -.05, .15), CLOTH, 800, .0135, 2, fold); son = Skin(k)
    # hide what the scarf's own balls cover of the face: the hood is open in front
    p.tube(smooth([(0, .113, .412), (.098, .106, .394), (.180, .070, .308), (.205, .046, .205), (.190, .055, .102), (.130, .088, .010)], 3), .0068, OCHRE, CLOTH, 5); p.tube(smooth([(0, .113, .412), (-.098, .106, .394), (-.180, .070, .308), (-.205, .046, .205), (-.190, .055, .102), (-.130, .088, .010)], 3), .0068, OCHRE, CLOTH, 5)
    for i, (a, z, r) in enumerate(((.0 + .55, .375, .034), (-.55, .375, .034), (1.25, .29, .036), (-1.25, .29, .036), (1.75, .15, .032), (-1.75, .15, .032), (2.45, .30, .040), (-2.45, .30, .040), (PI, .38, .036), (PI, .20, .044), (2.5, .08, .030), (-2.5, .08, .030), (0, .425, .028))): flower(p, son, son.round(a, z)[0], r, (CREAM, OCHRE, 0xf0b8a0)[i % 3], 0x3f6f8a if i % 2 else 0x7a2a4a)
    p.at(T((0, .118, -.045)) @ rx(.25)); p.ball(0, .010, 0, .028, .022, .024, SCARF, CLOTH, 10, 6)
    for s in (-1, 1): p.cloth(4, 5, lambda u, v, s=s: (s * (.012 + v * .095) + (u - .5) * .02 * (1 - v), .012 + .018 * sin(v * 3) + .006 * cos(u * 9), (u - .5) * (.022 + .060 * v) - .050 * v * v - .01), SCARF, CLOTH, .006); p.tube([(s * .108, .016, -.10), (s * .108, .022, -.06), (s * .106, .018, -.022)], .0055, OCHRE, CLOTH, 4)
    p.at(); return p


def yagaE(): return lids("yagaE", YEYES, 0xcf9c78, 0x8a5a48)


def yagaA():
    p = N("yagaA"); on = sleeve(p, .074, .066, .20, mottle(CARD, .16, 11), 230); return p


def sleeve(p, r0, r1, L, col, n, bend=0):
    def f(q): q.ball(0, 0, 0, r0 * 1.05, r0 * 1.08, r0, seg=14, rings=10); q.tube([(0, 0, 0), (0, -.004, -L * .4), (0, 0, -L * .8), (0, bend, -L)], [r0, r0 * .98, r1 * 1.05, r1], 0, 0, 14); q.ball(0, bend, -L, r1, r1, r1 * .95, seg=12, rings=8)
    return Skin(p.clay(f, col, CLOTH, n, .0145, 1, lambda co, no: .0055 * np.sin(co[:, 2] * 85 + 2 * np.sin(np.arctan2(co[:, 0], co[:, 1]) + 1)) * ss(-L * .25, -L * .5, co[:, 2])))


def yagaF(s):
    def f():
        p = N("yagaF%d" % s); c = mottle(CARD, .16, 11)
        o = p.clay(lambda q: (q.ball(0, 0, 0, .065, .066, .063, seg=14, rings=10), q.tube([(0, 0, 0), (0, 0, -.05), (0, .002, -.115)], [.064, .061, .070], 0, 0, 14)), c, CLOTH, 170, .0145, 1, lambda co, no: .005 * np.sin(co[:, 2] * 90 + co[:, 0] * 20)); on = Skin(o)
        p.lathe([(.040, -.118), (.071, -.116), (.078, -.105), (.078, -.090), (.070, -.084)], mottle(0x4a653e, .2, 40), CLOTH, 14)
        if s < 0: q, no = on.near((-.02, -.2, -.01)); p.patch(on, [q + V((x * .030, 0, z * .030)) for x, z in ((-1, -.9), (1, -1), (.9, 1), (-1, .9))], OCHRE, CLOTH, .006)
        SC = skin(YS, YS2, ((0, .0, -.27, .06, .5),)); p.lathe([(.030, -.095), (.024, -.125), (.025, -.145)], SC, SKIN, 10)
        p.at(T((0, 0, -.142)) @ D(.92, .86, 1.12)); p.hand(I4, s, SC, SKIN, .32, "fist" if s > 0 else "open", 470)
        if s < 0:
            for i in range(4): y = .115 - i * .23 / 3; a = .42 - i * .27; q = V((-s * .012, y + sin(a) * .172, -.425 + abs(i - 1.3) * .03)) * .32; p.ball(*q, .0085, .009, .014, 0xe8c9a8, SKIN, 6, 4, rx(a))
        p.at(); return p
    f.__name__ = "yagaF%d" % s; return f


def yagaLm():   # felt boot
    p = N("yagaL-1"); [p.lathe([(.050, z - .034), (.056, z - .017), (.050, z)], CREAM if i % 2 else 0xb8322c, CLOTH, 12) for i, z in enumerate((-.04, -.074, -.108, -.142, -.176, -.21))]
    F = mottle(0x8b7a66, .2, 16, 0x5f5040, -.5, -.40)
    k = p.clay(lambda q: (q.tube([(0, -.01, -.20), (0, -.01, -.30), (0, -.005, -.43)], [.078, .074, .078], 0, 0, 14), q.ball(0, .070, -.445, .084, .150, .058, seg=16), q.ball(0, .11, -.43, .080, .10, .062, seg=14), q.ball(0, -.02, -.44, .076, .085, .06)), F, CLOTH, 300, .0165, 2, lambda co, no: .004 * np.sin(co[:, 2] * 60) * ss(-.40, -.33, co[:, 2])); on = Skin(k)
    p.lathe([(.060, -.205), (.082, -.205), (.090, -.195), (.088, -.180), (.074, -.176)], 0xb8322c, CLOTH, 16, T((0, -.01, 0))); flower(p, on, (-.2, .02, -.30), .030, CREAM); flower(p, on, (.2, .02, -.30), .030, CREAM); q, no = on.near((.06, .20, -.40)); p.patch(on, [q + V((x * .026, z * .026, 0)) for x, z in ((-1, -.9), (1, -1), (.9, 1), (-1, .9))], 0x5f7f78, CLOTH, .006, (0, 0, -1))
    n = 16; P = [(sin(i / n * TAU) * .086, .055 + cos(i / n * TAU) * .170) for i in range(n)]; p.mesh([(x, y, z) for z in (-.50, -.482) for x, y in P], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], 0x3a2e26, MATTE, None, True, .8, True); return p


def yagaLp():   # one leg of bone, as everybody knows; she polishes it and puts a bow on
    p = N("yagaL1"); BN = lambda co, no: mix(rgb(0xf1e8d2)[None] * (1 + .06 * fbm(co, 12))[:, None], rgb(0xc4b08a)[None], ss(.1, .4, fbm(co, 9, 3)) * .6)
    def b(q):
        q.tube([(0, 0, -.02), (0, 0, -.10), (0, .004, -.25), (0, 0, -.38)], [.034, .026, .022, .027], 0, 0, 10); q.tube([(.022, -.016, -.10), (.032, -.018, -.24), (.020, -.012, -.38)], [.012, .010, .012], 0, 0, 8)
        for s in (-1, 1): q.ball(s * .022, 0, -.085, .026, .030, .026); q.ball(s * .024, 0, -.405, .025, .030, .024)
        q.ball(0, -.045, -.455, .034, .045, .034); q.ball(0, .03, -.435, .040, .060, .030)
        for i in range(4): x = -.040 + i * .027; q.tube([(x * .6, .05, -.440), (x * 1.05, .105, -.452), (x * 1.25, .150 + .012 * (1.5 - abs(i - 1)), -.475)], [.0135, .0105, .013], 0, 0, 7)
        q.tube([(0, -.04, -.465), (0, .02, -.482)], [.024, .012], 0, 0, 8)
    p.clay(b, BN, PLASTIC, 430, .0085, 1); p.ring(.030, .008, SCARF, CLOTH, 12, 4, T((.004, 0, -.18)))
    for s in (-1, 1): p.ball(s * .024 + .004, .034, -.180, .024, .010, .015, SCARF, CLOTH, 8, 4, ry(s * -.3)); blade(p, [(s * .006, .034, -.185), (s * .016, .038, -.215), (s * .026, .034, -.245)], .008, SCARF, CLOTH, 4)
    p.ball(.004, .038, -.18, .009, .008, .010, OCHRE, CLOTH, 6, 4); return p


yagaLm.__name__, yagaLp.__name__ = "yagaL-1", "yagaL1"


def broom():
    p = N("broom"); W0 = lambda co, no: rgb(0x855a36)[None] * (1 + .2 * np.sin(co[:, 2] * 9 + np.arctan2(co[:, 0], co[:, 1]) * 3) * np.sin(co[:, 2] * 33))[:, None]; q = smooth([(.010, 0, -.60), (-.012, .008, -.38), (.008, 0, -.12), (.002, -.004, .12), (.022, .006, .40), (.012, 0, .75)], 3)
    p.tube(q, [.025 - .004 * (i / 15) + .003 * (i % 4 == 1) for i in range(len(q))], W0, MATTE, 7); p.tube([(-.010, .006, -.36), (-.034, .01, -.32), (-.040, .012, -.30)], [.014, .011, .009], W0, MATTE, 6); p.ball(.022, .02, .40, .015, .010, .018, 0x6a4528, MATTE, 6, 4)
    rd = random.Random(5)
    for i in range(24):
        a = i * 2.39996; r = .018 + .030 * ((i % 6) / 5); R0 = .040 + .072 * ((i * 7 % 24) / 23) ** .7; x, y = cos(a), sin(a); L = 1.02 + rd.uniform(-.04, .05); p.tube([(.012 + x * r, y * r, .69 + rd.uniform(-.02, .0)), (.012 + x * (r + .016), y * (r + .016), .80), (.012 + x * R0, y * R0, .92), (.012 + x * R0 * 1.16 + rd.uniform(-.02, .02), y * R0 * 1.16, L)], [.012, .013, .009, .002], (0xc89c48, 0xa97e3a, 0xdab05c)[i % 3], WOOD, 4)
    p.lathe([(.022, .70), (.044, .715), (.050, .76), (.058, .82), (.060, .87), (1e-5, .90)], 0xa07838, MATTE, 10, T((.012, 0, 0)))
    for z, r in ((.735, .053), (.750, .055), (.805, .064)): p.ring(r, .0075, SCARF, CLOTH, 12, 4, T((.012, 0, z)))
    for s in (-1, 1): blade(p, [(.012 + s * .01, .055, .745), (.012 + s * .03, .075, .72), (.012 + s * .036, .07, .68)], .008, SCARF, CLOTH, 4)
    return p


def mortar():
    p = N("mortar"); W0 = lambda co, no: mix(rgb(0x93704a)[None] * (1 + .16 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 21 + 3 * np.sin(co[:, 2] * 8)))[:, None], rgb(0x5f4229)[None], ss(.1, .5, fbm(co, 5)) * .6)
    o = p.lathe([(1e-5, -.445), (.305, -.445), (.335, -.42), (.335, -.375), (.300, -.350), (.285, -.32), (.300, -.24), (.340, -.12), (.385, .0), (.418, .11), (.445, .135), (.452, .165), (.435, .182), (.405, .165), (.385, .10), (.345, -.03), (.290, -.12), (1e-5, -.14)], W0, WOOD, 28); push(o, lambda co, no: .006 * fbm(co, 5)); on = Skin(o)
    for z, w in ((-.285, .030), (.055, .034)): band(p, on, z, w, plate(0x6e6a66, .5, 9), METAL, .009, 26); rivets(p, on, hoop(on, z, 9, .2), .012, 0xb8b2a4)
    for i in range(10):
        a = i / 10 * TAU; c0, no = on.round(a, -.115); t = V((cos(a), -sin(a), 0)); u = no.cross(t); p.mesh([c0 + (t * x * .058 + u * z * .072) + no * h for x, z, h in ((1, 0, .001), (0, 1, .001), (-1, 0, .001), (0, -1, .001), (0, 0, .016))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 0xb8382c if i % 2 else OCHRE, PAINT, None, False); p._out(p.parts[-1][0], no)
        c0, no = on.round(a + PI / 10, -.115); p.lathe([(.020, -.002), (.016, .008), (1e-5, .011)], CREAM, PAINT, 8, T(c0) @ aim(no))
    p.vein(on, on.round(.5, .15)[0], (.1, 0, -1), .16, .012, 0x3a2818, MATTE, 3, 6, .003, .6); return p


# ================================================================== the Blank Page, and what got out of the bottle
PAPER, INK, INK2, RULE = 0xfaf5e6, 0x252c66, 0x3d4aa0, 0xa9bfdc
def trim(p, o, back=.0):
    """Cut away what would stick out behind the page."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < sheetp(v.co.x, v.co.z).y + back], context="VERTS"); bm.to_mesh(o.data); bm.free()


def sheetp(x, z, off=0):
    """The page: bowed, creased where it was folded in four, corners that want to roll up."""
    y = .080 * cos(x * 2.6) - .050 - .020 * sin(z * 3) - .008 * exp(-abs(z - .47) * 45) - .007 * exp(-abs(x) * 45); c = max(0, abs(x) - .20) / .11; b = max(0, .30 - z) / .30; t = max(0, z - .74) / .18
    y += .105 * c * c * b * b - (.120 * c * c * t if x < 0 else 0) + .010 * sin(z * 9 + x * 4) * c; return V((x * (1 - .05 * c * c * b), y + off, z + (.020 * c * c * b * b)))
BEYES = [T(sheetp(s * .108, .560, .004)) @ rz(-s * .12) @ D(.058, .036, .066) for s in (-1, 1)]
BCORN = T(sheetp(.243, .852, .002)) @ ry(PI / 4)
top = lambda x: .92 - max(0, x - .178)


def blankB():
    p = N("blankB"); PC = lambda co, no: mix(rgb(PAPER)[None] * (1 + .035 * fbm(co, 7))[:, None], rgb(0xe2d5b4)[None], .6 * ss(.24, .32, np.abs(co[:, 0]) + .03 * fbm(co, 9)) + .35 * ss(.05, .3, fbm(co, 4, 7)))
    p.cloth(20, 20, lambda u, v: sheetp((u - .5) * .62, v * top((u - .5) * .62), 0), PC, CLOTH, .010)
    def line(x0, x1, z, w, c, off=.0125, n=12): q = [sheetp(x0 + (x1 - x0) * i / n, z, off) for i in range(n + 1)]; p.mesh([v + V((0, 0, t)) for v in q for t in (-w, w)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], c, MATTE); p._out(p.parts[-1][0], (0, 1, 0))
    for i in range(10): z = .145 + i * .075; line(-.300, min(.300, .178 + .92 - z - .02), z, .0024, RULE); keep(p)
    q = [sheetp(-.232, .10 + i * .067, .0135) for i in range(13)]; p.mesh([v + V((t, 0, 0)) for v in q for t in (-.0022, .0022)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(12)], 0xe39a9a, MATTE); keep(p); p._out(p.parts[-1][0], (0, 1, 0))
    for z in (.20, .47, .74):   # punched holes, one with a ring to mend it
        c0 = sheetp(-.268, z, .0135); [p.mesh([c0 + V((cos(a) * r, o, sin(a) * r)) for a in [i / 12 * TAU for i in range(12)]], [tuple(range(12))], c, MATTE) and (keep(p), p._out(p.parts[-1][0], (0, 1, 0))) for r, c, o in (((.026, 0xffffff, 0),) if z == .47 else ()) + ((.015, 0x5a5f78, .001),)]
    # someone began a story and thought better of it
    for x0, z, L in ((-.20, .305, .17), (-.20, .232, .10)): q = [sheetp(x0 + L * i / 22, z + .012 * sin(i * 1.35) * (1 if i % 5 else .3), .013) for i in range(23)]; p.tube(q, .0030, INK2, MATTE, 3); keep(p)
    p.tube([sheetp(-.205 + .18 * i / 8, .307 + .006 * sin(i * 2), .015) for i in range(9)], .0034, INK, MATTE, 3); keep(p)
    # ink, soaking up from the bottom and dripping off again
    def ink(q):
        P = [sheetp(-.305 + .61 * i / 14, .018, .0) for i in range(15)]; q.tube(P, [.020 + .007 * sin(i * 2.3) for i in range(15)], 0, 0, 8)
        for x, h, r in ((-.27, .075, .026), (-.19, .045, .022), (-.08, .105, .028), (.03, .055, .022), (.13, .085, .026), (.22, .125, .030), (.285, .060, .020)): a, b = sheetp(x, .01, .0), sheetp(x + .01, h, .002); q.tube([a, a.lerp(b, .6), b], [r * 1.2, r * .8, r * .35], 0, 0, 8)
        for x, h, r in ((-.235, .060, .018), (-.02, .095, .021), (.10, .045, .015), (.265, .080, .018)): a = sheetp(x, .01, .0); q.tube([a, a + V((0, 0, -h * .5)), a + V((0, 0, -h))], [r * 1.1, r * .55, r * .95], 0, 0, 8); q.ball(a.x, a.y, a.z - h, r, r, r * 1.2)
    p.clay(ink, lambda co, no: mix(rgb(INK)[None], rgb(INK2)[None], ss(.3, 1, no[:, 2]) * .8 + ss(.06, .13, co[:, 2]) * .4), PLASTIC, 620, .0115, 2)
    for x, z, r in ((.255, .30, .014), (.235, .345, .007), (-.10, .80, .010), (.275, .52, .006)): c0 = sheetp(x, z, .010); p.ball(*c0, r, .005, r, INK, PLASTIC, 9, 4)
    return p


def blankC():   # the dog-ear: hinged along x, it hangs down in front
    p = N("blankC")
    def f(u, v): w = .100 * (1 - v); a = v * 1.9; return ((u - .5) * 2 * w, .006 + .036 * sin(a) * (1 - .15 * v), -.092 * v + .006 * sin(a))
    p.cloth(6, 6, f, lambda co, no: mix(rgb(0xe4d9bd)[None], rgb(PAPER)[None], ss(-.09, -.01, co[:, 2])), CLOTH, .008); return p


def blankH():
    p = N("blankH"); fr = lambda x, z, o=.012: sheetp(x, z, o)
    for m, s in zip(BEYES, (-1, 1)):
        n0 = len(p.parts); p.eye(m, (-s * .10, .10), white=0xfffdf4, iris=0x3d55b8, lid=0xefe6cf, lidk=CLOTH, up=.98, low=.90, slant=-s * .16, seg=16, ir=.74, pupil=.46, dark=0x161a40); [trim(p, q[0]) for q in p.parts[n0:]]
        p.at(m); p.tube([V((sin(a) * 1.16 * cos(.55 + .0), .72 * cos(a) + .14, .93 - .62 * abs(sin(a)) ** 2.4 - s * sin(a) * .10)) for a in [-1.35 + 2.7 * i / 8 for i in range(9)]], [.02, .07, .10, .11, .11, .11, .10, .07, .02], INK, PLASTIC, 5); p.at()
        q = smooth([fr(s * .050, .700), fr(s * .095, .706, .017), fr(s * .150, .672)], 4); p.tube(q, [.004, .009, .013, .014, .013, .011, .009, .006, .003], INK, PLASTIC, 6)   # brush strokes, a little worried
        for r, c in ((.046, 0xf6d3c8), (.030, 0xf0b0a4)): c0 = fr(s * .195, .468, .0130 if r > .04 else .0145); n = 12; w = [fr(c0.x + cos(a) * r * 1.15, c0.z + sin(a) * r * .72, .0130 if r > .04 else .0145) for a in [i / n * TAU for i in range(n)]]; p.mesh(w + [c0], [(i, (i + 1) % n, n) for i in range(n)], c, MATTE); p._out(p.parts[-1][0], (0, 1, 0))
    p.tube(smooth([fr(-.030, .398), fr(-.004, .376), fr(.032, .378), fr(.064, .412)], 4), [.002, .005, .006, .0065, .007, .0075, .008, .0085, .008, .0075, .006, .005, .003], INK, PLASTIC, 6); p.tube([fr(.052, .424), fr(.066, .414), fr(.078, .418)], [.002, .004, .002], INK, PLASTIC, 5)
    return p


def blankE(): return lids("blankE", BEYES, 0xefe6cf, INK, CLOTH, 1.2)


INKC = lambda co, no: mix(rgb(INK)[None], rgb(INK2)[None], ss(.2, 1, no[:, 2]) * .7)
def blankA(): p = N("blankA"); p.tube(smooth([(0, -.006, .03), (0, 0, 0), (0, .002, -.07), (0, 0, -.13)], 3), [.026, .028, .026, .023, .021, .020, .019, .019, .019, .020], INKC, PLASTIC, 9); p.ball(0, 0, .012, .030, .028, .026, INKC, PLASTIC, 9, 6); p.ball(0, 0, -.13, .020, .020, .020, INKC, PLASTIC, 9, 6); return p


def blankF(s):
    def f(): p = N("blankF%d" % s); p.tube([(0, 0, .0), (0, 0, -.03), (0, 0, -.07), (0, 0, -.095)], [.020, .019, .018, .021], INKC, PLASTIC, 9); p.ball(0, 0, 0, .020, .020, .020, INKC, PLASTIC, 9, 6); p.hand(T((0, 0, -.078)), s, INKC, PLASTIC, .27, "open", 380); return p
    f.__name__ = "blankF%d" % s; return f


def blankL(): p = N("blankL"); p.tube(smooth([(0, 0, .035), (0, .003, -.08), (0, -.003, -.15), (0, 0, -.22)], 3), [.032, .028, .025, .022, .021, .021, .020, .020, .021, .022], INKC, PLASTIC, 9); p.ball(0, 0, -.22, .023, .023, .022, INKC, PLASTIC, 9, 6); return p
def blankS():
    p = N("blankS")
    def f(q): q.tube([(0, 0, .01), (0, 0, -.10), (0, .0, -.20)], [.022, .020, .026], 0, 0, 10); q.tube([(0, 0, -.18), (0, .008, -.245)], [.024, .034], 0, 0, 10); q.ball(0, .030, -.248, .046, .078, .030, seg=14); q.ball(0, .070, -.243, .050, .052, .034, seg=12); q.ball(0, -.030, -.250, .034, .034, .026); [q.ball(x, y, -.268, r, r * 1.2, .011) for x, y, r in ((.045, .09, .020), (-.045, .03, .018), (.02, -.05, .02))]
    p.clay(f, INKC, PLASTIC, 380, .0095, 2); p.ball(-.016, .088, -.217, .010, .014, .006, 0x8f9be0, PLASTIC, 6, 3, rx(-.5)); return p


BLE = [T((s * .40, .80, 2.02)) @ rz(-s * .30) @ D(.30, .25, .33 if s > 0 else .28) for s in (-1, 1)]
def blotc(co, no): n = fbm(co, 1.4); a = mix(rgb(0x1d2358)[None], rgb(0x3b47a8)[None], np.clip(.35 + .5 * n + .35 * no[:, 2], 0, 1)); return mix(a, rgb(0x5a3f9a)[None], .45 * ss(.1, .5, fbm(co, 1.1, 5)))


def blot():
    """The Great Blot: spilt, sulking, and as big as a garden shed; everything it swallowed is still in it."""
    p = N("blot"); rd = random.Random(3); lob = [(i / 11 * TAU + rd.uniform(-.12, .12), rd.uniform(1.25, 1.55), rd.uniform(.20, .32)) for i in range(11)]
    def body(q):
        q.lathe([(1e-5, 0), (1.18, 0), (1.22, .08), (1.08, .20), (.96, .45), (1.0, .9), (1.02, 1.35), (.93, 1.85), (.78, 2.25), (.50, 2.55), (1e-5, 2.68)], 0, 0, 36)
        for a, r, w in lob: q.tube([(sin(a) * .8, cos(a) * .8, .22), (sin(a) * r * .85, cos(a) * r * .85, .12), (sin(a) * r, cos(a) * r, .10)], [w * 1.2, w * .72, w], 0, 0, 10)
        q.ball(0, .26, 1.0, .86, .84, .62, seg=20, rings=12); q.ball(0, .30, 1.95, .74, .60, .55, seg=18, rings=12)
        for s in (-1, 1): q.ball(s * .82, .02, 1.45, .40, .40, .42, seg=14); q.ball(s * .56, .66, 1.62, .26, .22, .20, seg=12); q.tube([(s * .10, .90, 2.26), (s * .42, .93, 2.40 + .06 * s), (s * .78, .66, 2.46 + .10 * s)], [.13, .16, .06], 0, 0, 10)
        q.tube([(.0, .0, 2.3), (-.10, -.12, 2.72), (.12, -.16, 3.0), (.48, -.06, 3.08), (.72, .06, 2.90), (.70, .12, 2.70), (.58, .14, 2.66)], [.62, .42, .30, .22, .165, .115, .085], 0, 0, 14)   # a wave for a quiff
        q.tube([(-.35, -.1, 2.3), (-.62, -.05, 2.62), (-.86, .02, 2.62)], [.26, .14, .05], 0, 0, 10); q.ball(0, .92, 1.80, .13, .14, .11)
        q.tube([(-.52, .84, 1.30), (0, 1.02, 1.12), (.52, .84, 1.30)], [.10, .15, .10], 0, 0, 10)
    def mouth(co):   # a cave of a mouth
        t = np.hypot(co[:, 0] / .60, (co[:, 2] - 1.43 - .16 * (co[:, 0] / .6) ** 2) / .185); co[:, 1] -= .34 * ss(1.06, .72, t) * (co[:, 1] > .3); return co
    b = p.clay(body, blotc, PLASTIC, 3600, .046, 3, lambda co, no: .012 * np.sin(co[:, 2] * 7 + 3 * np.sin(co[:, 0] * 2.5)), warp=lambda co: mouth(sockets([(-.40, 2.02, .32, .30), (.40, 2.02, .32, .34)], .14)(co)))
    me = b.data; bc = blotc
    def withmouth(co, no): t = np.hypot(co[:, 0] / .60, (co[:, 2] - 1.43 - .16 * (co[:, 0] / .6) ** 2) / .185); return mix(bc(co, no), rgb(0x0d0f2a)[None], ss(1.0, .75, t) * (co[:, 1] > .2))
    p.parts[-1] = (b, withmouth, PLASTIC); on = Skin(b)
    for m, s in zip(BLE, (-1, 1)): p.eye(m, (-s * .12, -.04), white=0xf7f1de, iris=0x8a94e6, lid=0x2b3480, lidk=PLASTIC, up=.50, low=.74, slant=s * .34, seg=18, ir=.50, pupil=.26, dark=0x12143a)
    PT = mottle(0xf6efd9, .06, 4)   # teeth of torn paper, and a tongue
    for x, w, h, up in ((-.40, .15, .17, 1), (-.22, .17, .20, 1), (-.01, .19, .16, 1), (.20, .16, .21, 1), (.39, .14, .15, 1), (-.28, .16, .13, -1), (.10, .18, .15, -1), (.32, .13, .11, -1)):
        z0 = 1.43 + .16 * (x / .6) ** 2 + up * .165 * math.sqrt(max(0, 1 - (x / .6) ** 2)); y0 = on.front(x, z0 + up * .05)[0].y - .06
        p.cloth(3, 3, lambda u, v: (x + (u - .5) * w * (1 - .75 * v), y0 - .03 * v + .02 * sin(u * 5), z0 - up * (v * h * (1 - .25 * abs(u - .5)) - .03)), PT, CLOTH, .018)
    p.clay(lambda q: (q.ball(.04, .70, 1.30, .26, .24, .075, seg=14), q.ball(.05, .84, 1.30, .17, .14, .07)), 0xc4566a, SKIN, 130, .035, 2, lambda co, no: -.03 * ss(.03, 0, np.abs(co[:, 0] - .05)))
    # what it has swallowed: pages, letters, the pen that started it
    for (a, z, r0, t, tw) in ((2.2, 1.0, .34, .5, .3), (3.6, 1.7, .30, -.4, 1.1), (4.7, .75, .30, .3, .2), (.85, .55, .26, .5, -.4), (5.3, 1.95, .20, .2, .6)):
        q, no = on.round(a, z); m = T(q + no * .02) @ aim(no) @ rz(tw) @ rx(.45); w, h = r0 * .8, r0
        p.cloth(5, 5, lambda u, v: m @ V(((u - .5) * 2 * w, (v - .5) * 2 * h, .10 * sin(u * 4 + v * 3) + .16 * (v - .3) ** 2 + .02 * sin(u * 17))), PT, CLOTH, .016)
        for i in range(4): p.tube([m @ V((x * w * .75, h * (-.45 + i * .3), .10 * sin((x * .75 / 2 + .5) * 4 + (.275 + i * .15) * 3) + .16 * ((.275 + i * .15) - .3) ** 2 + .02 * sin((x * .75 / 2 + .5) * 17) + .014)) for x in (-1, -.5, 0, .5, 1 - .5 * (i == 0))], .009, 0x59639a, MATTE, 3)
    for ch, a, z, sz, rot in (("A", 1.15, 1.02, .42, .3), ("&", -1.05, .82, .46, -.3), ("?", 2.8, 1.25, .5, .2), ("g", -2.3, .85, .42, .5), (";", -.42, .72, .36, .1), ("R", .35, .80, .36, -.25), ("e", 4.1, 1.25, .36, -.3)):
        t = p.text(ch, sz, I4, 0x8f9cee, PLASTIC, 0, 2); q, no = on.round(a, z); m = T(q) @ rz(-a) @ ry(rot)
        for v in t.data.vertices: c0 = m @ v.co; u, nn = on.ray(c0 + V((sin(a), cos(a), 0)) * .5, (-sin(a), -cos(a), 0)); v.co = u + nn * .014
    Q = smooth([(-.30, -.22, 2.45), (-.50, -.34, 2.85), (-.72, -.42, 3.12)], 4); p.tube(Q, [.030] * 5 + [.022, .018, .012, .006], 0xe9dfc4, PLASTIC, 6)
    d = (Q[-1] - Q[0]).normalized(); sd = d.cross(V((0, 1, 0))).normalized()
    for s in (-1, 1):
        def vane(u, v, s=s): i = 2 + v * 6; a, b0 = Q[int(min(7, i))], Q[int(min(7, i)) + 1]; c0 = a.lerp(b0, i - int(min(7, i))); w = .17 * sin(PI * min(1, .15 + v * .85)) ** .7 * (1 if s > 0 else .7); return c0 + sd * s * u * w - d * u * .10 + V((0, .03 * u * u + .012 * sin(v * 22) * u, 0))
        p.cloth(3, 9, vane, lambda co, no: mix(rgb(0xd8573f)[None], rgb(0xf3d9a8)[None], ss(-.45, -.72, co[:, 0])), CLOTH, .012)
    for a, r, z in ((.55, 1.75, .06), (-.8, 1.72, .05), (2.0, 1.72, .06), (3.9, 1.74, .05)): p.ball(sin(a) * r, cos(a) * r, z * .8, .13, .11, z, blotc, PLASTIC, 10, 5)
    return p


def blotA():
    p = N("blotA")   # x > 0 side; the code mirrors the other
    def f(q):
        q.tube([(-.20, 0, .06), (.12, .02, .0), (.42, .10, -.28), (.56, .30, -.62)], [.36, .29, .20, .22], 0, 0, 14); q.ball(.58, .38, -.74, .27, .24, .22, seg=14)
        for i in range(4): a = -.95 + i * .62; q.tube([(.58 + sin(a) * .14, .46, -.80), (.60 + sin(a) * .40, .58, -.92 - .12 * cos(a)), (.60 + sin(a) * .50, .62, -1.12 - .14 * cos(a))], [.100, .078, .092], 0, 0, 9)
        q.tube([(.44, .42, -.62), (.28, .58, -.60), (.22, .66, -.72)], [.10, .082, .085], 0, 0, 9); q.tube([(.36, .02, -.30), (.38, -.02, -.52), (.38, -.02, -.66)], [.12, .05, .085], 0, 0, 9); q.tube([(.12, -.05, -.18), (.12, -.06, -.42)], [.12, .06], 0, 0, 9)
    p.clay(f, blotc, PLASTIC, 1000, .036, 2); return p


def blotE(): return lids("blotE", BLE, 0x2b3480, 0x12143a, PLASTIC, 1.17)


# ================================================================== the giant that was a windmill, or the other way round
PLAS, WOODC, STRAW = 0xe6dfcb, 0x8a5c36, 0xd0a550
def wood(c, s=1.0, k=.18): return lambda co, no: rgb(c)[None] * (1 + k * np.sin((co[:, 0] + co[:, 1]) * 40 * s + 2 * np.sin(co[:, 2] * 5 * s)) * np.sin(co[:, 2] * 17 * s + co[:, 0] * 9) + .12 * fbm(co, 3))[:, None]
def straw(co, no): return mix(rgb(0xa67c32)[None], rgb(0xe6c270)[None], np.clip(.5 + .5 * np.sin(co[:, 0] * 31 + co[:, 1] * 27 + co[:, 2] * 6) * .8 + .3 * fbm(co, 3), 0, 1))
GEYES = [T((s * .215, .455, 2.80)) @ rz(-s * .22) @ D(.140, .12, .135) for s in (-1, 1)]


def giant():
    p = N("giant")
    def tower(q):
        q.lathe([(1e-5, .10), (.74, .10), (.78, .30), (.76, .8), (.70, 1.4), (.60, 2.0), (.545, 2.5), (.545, 3.0), (.52, 3.34), (1e-5, 3.36)], 0, 0, 36); q.ball(0, .14, 1.05, .70, .72, .66, seg=20, rings=12); q.ball(0, .30, 2.38, .42, .36, .24, seg=16)
        for s in (-1, 1):
            q.ball(s * .50, .0, 2.02, .24, .26, .24, seg=14); q.tube([(s * .50, .0, 2.05), (s * .84, -.02, 1.82), (s * .98, .05, 1.52), (s * .86, .30, 1.36)], [.17, .155, .125, .105], 0, 0, 12); q.ball(s * .30, .50, 2.52, .17, .15, .13, seg=12)
            q.tube([(s * .05, .55, 2.98), (s * .24, .60, 3.03), (s * .46, .40, 3.10)], [.085, .10, .05], 0, 0, 10); q.ball(s * .115, .655, 2.60, .07, .07, .06)
        q.tube([(0, .52, 2.88), (0, .66, 2.74), (0, .72, 2.64)], [.075, .11, .135], 0, 0, 12); q.ball(0, .54, 2.19, .24, .13, .075, seg=14)
    def face(co, no): x = np.abs(co[:, 0]); g = 2.335 - .35 * x * x * 3; return -.05 * ss(.035, 0, np.abs(co[:, 2] - g)) * ss(.36, .28, x) * (co[:, 1] > .3) + .010 * fbm(co, 4) - .02 * ss(.03, 0, np.abs(np.hypot(x - .215, (co[:, 2] - 2.80) * 1.0) - .20)) * (co[:, 2] < 2.76) * (co[:, 1] > .3)
    def lime(co, no):
        n = fbm(co, 1.8); a = rgb(PLAS)[None] * (1 + .10 * n)[:, None]; a = mix(a, rgb(0xb5aa90)[None], .7 * ss(.08, .4, fbm(co, 1.2, 4)) + .4 * ss(.7, .1, co[:, 2])); a = mix(a, rgb(0x7f8a55)[None], .6 * ss(.45, .1, co[:, 2] + .3 * n))
        d = np.sqrt(np.minimum(np.abs(co[:, 0]) - .30, 9) ** 2 + (co[:, 2] - 2.52) ** 2 + (co[:, 1] - .6) ** 2); a = mix(a, rgb(0xd98a72)[None], .75 * ss(.24, .06, d)); return mix(a, rgb(0xd0705a)[None], .8 * ss(.24, .07, np.sqrt(co[:, 0] ** 2 + (co[:, 1] - .80) ** 2 + (co[:, 2] - 2.62) ** 2)))
    t = p.clay(tower, lime, MATTE, 2000, .042, 2, face, warp=sockets([(-.215, 2.80, .15, .13), (.215, 2.80, .15, .13)], .07)); on = Skin(t)
    for m, s in zip(GEYES, (-1, 1)): p.eye(m, (-s * .10, .02), iris=0x8a6a2e, lid=0xcfc2a4, lidk=MATTE, up=.34, low=.66, slant=s * .30, seg=16, ir=.52, pupil=.28)
    for s in (-1, 1):   # brows and a moustache of thatch
        for i in range(6): t0 = i / 5; b = V((s * (.05 + .36 * t0), .665 - .20 * t0 * t0, 3.00 + .14 * t0)); blade(p, [b, b + V((s * .05, .06, .05 + .02 * t0)), b + V((s * .16, .07, .03 + .05 * t0))], .055, straw, HAIR, 5)
        for i in range(6): t0 = i / 5; blade(p, [(s * .03, .74 - .02 * i, 2.52 - .012 * i), (s * (.15 + .04 * t0), .77 - .03 * t0, 2.47 - .05 * t0), (s * (.33 - .05 * t0), .66 - .02 * t0, 2.36 - .10 * t0), (s * (.44 - .13 * t0), .56 + .04 * t0, 2.30 - .13 * t0)], .058, straw, HAIR, 6)
        p.box(.085, .05, .10, s * .125, .60, 2.335, 0xe9dfbf, WET, .014, ry(s * .10))   # two teeth, from below
        # fists on his hips
        h = T((s * .84, .34, 1.35)) @ aim((s * .62, -.62, .30)) @ rz(s * .5); p.lathe([(.10, .03), (.135, .04), (.145, .0), (.13, -.03), (.10, -.02)], wood(WOODC, .5), WOOD, 14, h); p.hand(h @ T((0, 0, .02)), s, lime, MATTE, .72, "fist", 330)
        # boots of stone
        k = p.clay(lambda q: (q.ball(s * .40, .34, .17, .30, .50, .19, seg=16), q.ball(s * .42, .60, .18, .28, .27, .20, seg=14), q.ball(s * .38, .05, .28, .30, .34, .28)), stone_(0x8f897c), MATTE, 260, .055, 2, lambda co, no: .012 * fbm(co, 5)); kon = Skin(k)
        p.ribbon(kon, [(s * .12, .38, .5), (s * .40, .42, .6), (s * .68, .38, .5)], .07, 0x6b4a30, PLASTIC, .025, 3, True); q, no = kon.near((s * .40, .42, .6)); p.at(T(q + no * .03) @ aim(no)); p.ring(.055, .012, GOLDB, METAL, 4, 4, rz(PI / 4)); p.at()
    n = 26; p.lathe([(.80, .02), (.88, .04), (.90, .14), (.82, .22), (.72, .26)], stone_(0x9a9384), MATTE, n)   # what he stands on
    # bricks where the plaster has gone
    rd = random.Random(8)
    for a, z, w, h in ((-.62, 1.72, 3, 3), (.95, .72, 3, 4), (2.6, 2.3, 4, 3), (3.9, 1.1, 4, 4), (.42, 1.62, 2, 2)):
        for j in range(h):
            for i in range(w + (j % 2)):
                r0 = .62; aa = a + (i - (w + j % 2 - 1) / 2) * .15 / r0; zz = z + (j - (h - 1) / 2) * .088
                if rd.random() < .10: continue
                q, no = on.round(aa, zz); f = aim(no); p.box(.135, .072, .05, 0, 0, 0, (0xb5593c, 0xa34a32, 0xc46c4a)[rd.randrange(3)], MATTE, .010, None); o = p.parts[-1][0]; [setattr(q_, 'use_smooth', True) for q_ in o.data.polygons]; o.data.transform(T(q + no * .004) @ rz(-aa) @ rx(-PI / 2 + math.asin(max(-1, min(1, no.z))) * -1))
    # his cap of shingles, a cord with a tassel; the axle sits in it
    def cap(z): u = max(0, min(1, (z - 3.12) / .90)); return .66 * math.sqrt(max(0, 1 - u ** 2.3)) + .02
    p.lathe([(.50, 3.10), (.655, 3.10), (.665, 3.14)] + [(cap(z) - .02, z) for z in (3.25, 3.45, 3.65, 3.82, 3.94)] + [(1e-5, 4.0)], 0x5a3a24, WOOD, 20, D(1, .94, 1))
    for j in range(6):
        z0 = 3.13 + j * .135; r = cap(z0) + .012; r1 = cap(z0 + .17); n = max(6, int(r * 27))
        for i in range(n):
            a = (i + (j % 2) * .5) / n * TAU; w = TAU / n * .48; dz = rd.uniform(-.018, .014); f = lambda a_, r_, z_: V((sin(a_) * r_, cos(a_) * r_ * .94, z_))
            if abs(math.remainder(a, TAU)) < .24 and .2 < z0 - 3.13 < .5: continue
            c = (0x9a4a34, 0x86402e, 0xad5a3e, 0x7a4a38)[rd.randrange(4)]; vs = [f(a - w, r + .022, z0 + dz), f(a + w, r + .022, z0 + dz), f(a + w * .9, r1, z0 + .17), f(a - w * .9, r1, z0 + .17), f(a - w, r - .006, z0 + dz), f(a + w, r - .006, z0 + dz)]; p.mesh(vs, [(0, 1, 2, 3), (4, 5, 1, 0), (4, 0, 3), (1, 5, 2)], c, WOOD, None, True); p._out(p.parts[-1][0], (sin(a), cos(a), .3))
    p.ball(0, 0, 3.99, .075, .075, .055, GOLDB, METAL, 10, 6); p.ring(.655, .032, wood(WOODC, .5), WOOD, 26, 5, T((0, 0, 3.12)) @ D(1, .94, 1))
    m = T((0, .30, 3.55)) @ rx(-PI / 2); p.lathe([(.23, .10), (.23, .30), (.19, .34), (.135, .35), (.125, .56), (.10, .58)], wood(WOODC, .5), WOOD, 14, m); [p.ring(.133, .020, IRON2, METAL, 14, 4, m @ T((0, 0, z))) for z in (.40, .50)]
    # a door in his waistcoat, buttons, a rope for a belt with a flour sack on it
    q0 = on.front(0, .62)[0].y; p.at(T((0, q0 - .02, .62)) @ rx(.02))
    for i in range(5): x = -.17 + i * .085; p.box(.080, .06, .62 - .9 * x * x * 4, x, .02, -.02 - .45 * x * x * 4, wood((0x7a4a2c, 0x8a5634)[i % 2], .8), WOOD, .008)
    p.tube(smooth([(-.24, .02, -.33), (-.25, .03, .12), (-.17, .04, .29), (0, .045, .355), (.17, .04, .29), (.25, .03, .12), (.24, .02, -.33)], 3), .040, stone_(0x9a9384), MATTE, 6); [p.box(.34, .02, .04, 0, .055, z, 0x4a4a50, METAL, .004) for z in (-.20, .14)]; p.ring(.035, .010, GOLDB, METAL, 10, 4, T((.12, .075, -.03)) @ rx(PI / 2)); p.at()
    for z in (1.30, 1.92): q, no = on.front(0, z); p.lathe([(.062, -.02), (.062, .02), (.045, .034), (.03, .024), (1e-5, .024)], wood(WOODC, .6), WOOD, 12, T(q) @ aim(no))
    p.tube([on.round(i / 30 * TAU, 1.60 - .05 * cos(i / 30 * TAU))[0] + V((sin(i / 30 * TAU), cos(i / 30 * TAU), 0)) * .012 for i in range(31)], .040, lambda co, no: rgb(0xb48f55)[None] * (1 + .25 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 60 + co[:, 2] * 60))[:, None], CLOTH, 6)
    q, no = on.round(.55, 1.42); p.at(T(q + no * .10)); p.clay(lambda q: (q.ball(0, 0, -.10, .15, .11, .17, seg=12), q.tube([(0, 0, .02), (0, -.02, .12)], [.06, .05], 0, 0, 8), q.ball(0, -.01, .13, .085, .06, .035)), mottle(0xd9c9a0, .14, 7), CLOTH, 170, .034, 2); p.ring(.058, .014, 0x8a3428, CLOTH, 9, 4, T((0, -.01, .07))); p.at()
    q, no = on.round(-1.75, 2.25); p.at(T(q) @ rz(1.75)); p.box(.24, .06, .30, 0, .0, 0, wood(WOODC, .6), WOOD, .01); p.box(.17, .07, .22, 0, .004, 0, 0x2c3440, WET, .004); p.box(.022, .08, .22, 0, .006, 0, WOODC, WOOD, 0); p.box(.17, .08, .022, 0, .006, 0, WOODC, WOOD, 0); p.at()
    return p


def stone_(c): return lambda co, no: mix(rgb(c)[None] * (1 + .18 * fbm(co, 3))[:, None], rgb(0x6f7d4a)[None], .5 * ss(.05, .35, fbm(co, 2, 3)) * ss(-.2, .6, no[:, 2]))
def giantlid(): return lids("giantlid", GEYES, 0xcfc2a4, 0x6a5a40, MATTE, 1.17)


def giantsail():
    p = N("giantsail"); W0 = wood(WOODC, .7); CV = mottle(0xf2e8d0, .07, 3, 0xd8c8a2, -2, 2)
    p.at(rx(-PI / 2)); p.lathe([(.20, -.12), (.23, -.10), (.24, .04), (.20, .08)], W0, WOOD, 16); p.lathe([(.205, .06), (.215, .10), (.17, .17), (.10, .215), (1e-5, .235)], 0xc23a2c, PAINT, 18); [p.ring(.225, .020, IRON2, METAL, 18, 4, T((0, 0, z))) for z in (-.06, .02)]; p.ball(0, 0, .225, .05, .05, .035, GOLDB, METAL, 9, 5); p.at()
    for i in range(4):
        p.at(ry(i * PI / 2)); p.box(.095, .085, 1.0, 0, 0, .56, W0, WOOD, .012); p.box(.070, .062, 1.36, 0, 0, 1.62, W0, WOOD, .010); [p.box(.115, .10, .035, 0, 0, z, IRON2, METAL, .004) for z in (.98, 1.05)]; p.M = p.M @ T((0, 0, 0)) @ rz(.16)
        for k in range(6): z = .60 + k * .325; p.box(.62, .034, .040, .235, -.012, z, W0, WOOD, .006, ry(.03 * sin(k * 2 + i)))
        p.box(.034, .032, 1.72, .515, -.004, 1.42, W0, WOOD, .006); p.box(.030, .030, 1.72, .28, -.02, 1.42, W0, WOOD, 0)
        rip = i == 2
        def cv(u, v): z = .585 + v * (1.68 - (.34 * (1 - abs(u - .45) * 1.5) if rip else 0)); b = .085 * sin(u * PI) * (.55 + .45 * abs(sin(v * PI * 2.5))); return (.030 + u * .490, .028 + b, z + .012 * sin(u * 8 + i))
        p.cloth(5, 10, cv, CV, CLOTH, .012); con = Skin(p.parts[-1][0])
        for v in (.0, .2, .4, .6, .8): c0 = p.M @ V(cv(0, v)); p.ring(.045, .010, 0xb48f55, CLOTH, 8, 4, T((0, .0, .585 + v * 1.68 + .02)))
        if i in (0, 1, 3): x, z = ((.25, 1.75), (.30, 1.1), (.2, 1.45))[(0, 1, 9, 2)[i]]; P = [p.M @ V((x + a * .11, .5, z + b * .12)) for a, b in ((-1, -.9), (.9, -1), (1, .9), (-.9, 1))]; p.patch(con, P, (0xc8604a, 0x5f8f86, 0, 0xe0aa42)[i], CLOTH, .012, p.M.to_3x3() @ V((0, -1, 0)))
        p.at()
    return p


# ================================================================== the hut
LOG, LOG2, SHING = 0x966a40, 0x7a5231, 0x6e4a2e
def hut():
    p = N("hut"); rd = random.Random(12)
    def log(c0): return lambda co, no: mix(rgb(c0)[None] * (1 + .16 * np.sin((co[:, 0] + co[:, 1]) * 9 + np.sin(co[:, 2] * 40) * 2) * np.sin(co[:, 2] * 55) + .12 * fbm(co, 4))[:, None], rgb(0x74804a)[None], .55 * ss(.10, .4, fbm(co, 2.2, 5)) * ss(.0, .8, no[:, 2]))
    for i in range(6):
        z = .12 + i * .22
        for s in (-1, 1):
            for ax in (0, 1):
                L, e = ((.98, .72), (.90, .82))[ax]; r = .116 * rd.uniform(.94, 1.06); zz = z + (.0 if ax == 0 else .012) + rd.uniform(-.008, .008); P = [(t * L, s * e + .008 * sin(t * 5 + i), zz + .006 * sin(t * 4 + i * 2)) for t in (-1, -.45, .1, .55, 1)]; P = P if ax == 0 else [(s * e, x, z_) for x, y, z_ in P]
                p.tube(P, [r * .97, r, r * 1.03, r, r * .96], log((LOG, LOG2)[(i + ax) % 2]), WOOD, 9)
                for t in (-1, 1):   # sawn ends with rings
                    c = V(P[0] if t < 0 else P[-1]); d = V((t, 0, 0)) if ax == 0 else V((0, t, 0)); m = T(c) @ aim(d); p.lathe([(r * .96, -.004), (r * .90, .012), (r * .60, .010), (r * .56, .013), (r * .28, .011), (1e-5, .014)], lambda co, no, c=c, r=r: mix(rgb(0xd9b27a)[None], rgb(0xa67843)[None], .5 + .5 * np.cos(np.sqrt(((co - np.array(c)) ** 2).sum(1)) / r * 11)), WOOD, 9, m)
    p.box(1.56, 1.36, 1.34, 0, 0, .70, 0x54452e, MATTE, 0); p.box(1.66, 1.46, .14, 0, 0, 0, log(LOG2), WOOD, .03)
    # thatch: two shaggy slopes that overlap, and a fringe
    def sl(x, y, z0=0): a = abs(x); return 2.20 + .055 * cos(y * 2.2) - a * (.92 + .10 * a) - .035 * sin(y * 1.5 + x)
    def roof(q):
        for s in (-1, 1):
            for j in range(7): y = -.96 + j * .32; q.tube([(s * .02, y, sl(.02, y)), (s * .42, y, sl(.42, y) + .03), (s * .82, y, sl(.82, y) + .02), (s * 1.14, y, sl(1.14, y) - .02)], [.13, .15, .15, .10], 0, 0, 10)
    th = p.clay(roof, straw, HAIR, 1150, .045, 2, lambda co, no: .020 * np.sin(np.abs(co[:, 0]) * 21) + .012 * np.sin(co[:, 1] * 38 + 2 * np.sin(co[:, 0] * 9))); on = Skin(th)
    for s in (-1, 1):
        for i in range(15): y = -1.06 + i * .152; x = 1.10; z = sl(x, y); blade(p, [(s * .92, y, sl(.92, y) + .06), (s * 1.09, y + .02 * sin(i), z - .02), (s * (1.17 + .02 * sin(i * 2)), y + .03 * sin(i * 3), z - .17 - .04 * (i % 3))], .092, straw, HAIR, 5, n=2)
        for i in range(12): y = -1.0 + i * .182; blade(p, [(s * .42, y, sl(.42, y) + .16), (s * .60, y + .02, sl(.60, y) + .145), (s * .76, y + .03 * sin(i * 2), sl(.76, y) + .09)], .075, straw, HAIR, 5, n=2)
    for i in range(9): y = -.98 + i * .245; p.tube([(-.24, y, sl(.24, y) + .10), (-.10, y, 2.33), (.10, y, 2.33), (.24, y, sl(.24, y) + .10)], .085, straw, HAIR, 7)
    p.tube([(0, -1.06, 2.36), (0, 0, 2.38), (0, 1.06, 2.36)], .038, log(LOG2), WOOD, 7); [p.tube([(-.36, y, sl(.36, y) + .15), (0, y, 2.41), (.36, y, sl(.36, y) + .15)], .022, log(LOG), WOOD, 5) for y in (-.72, .0, .72)]
    # a carved red cockscomb on the ridge: it knows what it is
    C = [(-.05, 0), (.42, 0), (.40, .10), (.30, .20), (.27, .12), (.20, .27), (.13, .15), (.04, .24), (-.02, .12), (-.10, .14)]; p.at(T((0, .62, 2.38)) @ rz(PI / 2)); p.poly([(x, z) for x, z in C], .055, I4, 0xc23a2c, PAINT); keep(p); p.at()
    # gables: planks, bargeboards with scallops, a round window
    for s in (-1, 1):
        for i in range(9): x = -.76 + i * .19; h = sl(abs(x), .7) - 1.22 - .06; [(p.box(.190, .06, max(.05, h) / 6, x, s * .74, 1.20 + h * (j + .5) / 6, log((LOG, LOG2, 0x8a6038)[i % 3]), WOOD, 0), keep(p)) for j in range(6)]   # short pieces: cull() drops a long face whose middle is hidden
        for t in (-1, 1):
            P = []; n = 7
            for i in range(n): f = i / (n - 1); P.append((t * f * 1.12, sl(f * 1.12, 1.08 * s) + .12))
            low = []
            for i in range(2 * (n - 1) + 1): f = i / (2 * (n - 1)); low.append((t * f * 1.12, sl(f * 1.12, 1.08 * s) - (.02 if i % 2 else .085)))
            vs = [(x, s * 1.115 + d, z) for d in (-.02, .02) for x, z in P + low[::-1]]; k = len(P) + len(low); p.mesh(vs, [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)], 0xc9b083 if s > 0 else 0xa98c60, WOOD, None, False, None, True)
            [p.lathe([(.030, 0), (.026, .012), (1e-5, .016)], 0xc23a2c, PAINT, 8, T((t * f * 1.12, s * 1.137, sl(f * 1.12, 1.08 * s) + .055)) @ rx(-s * PI / 2)) for f in (.2, .5, .8)] if s > 0 else None
        p.lathe([(.15, 0), (.15, .05), (.115, .06), (.105, .02), (1e-5, .02)], 0xc9b083, WOOD, 16, T((0, s * .77, 1.74)) @ rx(-s * PI / 2)); p.lathe([(.108, .028), (1e-5, .032)], 0xf2c25a if s > 0 else 0x3a4450, WET, 14, T((0, s * .77, 1.74)) @ rx(-s * PI / 2)); [p.box(a, .02, b, 0, s * .815, 1.74, 0xc9b083, WOOD, 0) for a, b in ((.02, .22), (.22, .02))]
    # windows that look back at you
    for s in (-1, 1):
        x, z = s * .46, .86; p.box(.46, .07, .50, x, .855, z, 0xd9c08c, WOOD, .014); p.box(.36, .08, .40, x, .860, z, 0x9a3a2c, PAINT, .006); p.box(.32, .085, .36, x, .862, z, 0xffdc82, WET, .004)
        o = [(x - .27, z + .25), (x - .20, z + .33), (x - .10, z + .32), (x, z + .41), (x + .10, z + .32), (x + .20, z + .33), (x + .27, z + .25)]; p.poly(o, .07, T((0, .860, 0)), 0xd9c08c, WOOD); p.lathe([(.045, 0), (.04, .015), (1e-5, .02)], 0xc23a2c, PAINT, 9, T((x, .893, z + .30)) @ rx(-PI / 2)); p.box(.52, .13, .05, x, .885, z - .27, 0xd9c08c, WOOD, .012)
        e = T((x - s * .035, .895, z - .015)); p.lathe([(.108, 0), (.102, .018), (.07, .034), (1e-5, .040)], 0x5a3a22, WET, 18, e @ rx(-PI / 2) @ D(1, 1.18, 1)); p.lathe([(.066, .032), (.05, .046), (1e-5, .050)], 0x1a1218, WET, 14, e @ rx(-PI / 2) @ D(1, 1.18, 1)); p.ball(x - s * .035 - .035, .948, z + .035, .022, .010, .026, 0xffffff, WET, 7, 4)
        for i in range(5): b = V((x + (i - 2) * .095, .84, z + .245)); blade(p, [b, b + V((s * .01, .105, -.010)), b + V((s * .02, .150, -.080 - .02 * (i % 2) - .02 * s * (i - 2)))], .058, straw, HAIR, 5, n=2)   # sleepy straw lids
        for i in range(3): b = V((x + (i - 1) * .13, .92, z - .235)); p.tube([b + V((0, 0, -.02)), b + V((.01, .01, .045))], .008, 0x4f7a3a, LEAF, 4); [p.ball(b.x + .01 + cos(a) * .022, b.y + .015, b.z + .055 + sin(a) * .022, .016, .008, .016, (0xd8574a, 0xf0e4c8, 0xe0aa42)[i], LEAF, 6, 3) for a in (0, 1.57, 3.14, 4.71)]
    # the door is a beak: an awning above, a step below
    for i in range(5): x = -.15 + i * .075; p.box(.071, .06, .60 - 5.5 * x * x, x, .855, .39 - 2.7 * x * x, wood((0x5e8a84, 0x4f7a75)[i % 2], .8, .10), WOOD, .006)
    p.tube(smooth([(-.21, .86, .10), (-.21, .87, .50), (-.13, .88, .67), (0, .885, .73), (.13, .88, .67), (.21, .87, .50), (.21, .86, .10)], 3), .030, 0xd9c08c, WOOD, 6); p.lathe([(.022, 0), (.026, .02), (.018, .035), (1e-5, .038)], GOLDB, METAL, 9, T((.10, .885, .36)) @ rx(-PI / 2))
    def beak(q): q.ball(0, .88, .72, .27, .10, .05); q.tube([(0, .86, .74), (0, 1.02, .73), (0, 1.16, .66)], [.13, .095, .025], 0, 0, 10); q.tube([(-.24, .87, .69), (0, .96, .74), (.24, .87, .69)], [.05, .10, .05], 0, 0, 10)
    p.clay(beak, mottle(0xe8a83a, .12, 7), PAINT, 230, .028, 2); p.clay(lambda q: (q.ball(0, .93, .07, .24, .17, .045, seg=14), q.ball(0, 1.04, .07, .13, .09, .035)), mottle(0xd8962e, .14, 7), PAINT, 140, .028, 2)
    # the chimney, straight on the day it was built
    for i in range(5): w = .33 - .012 * i; p.box(w, w, .155, .45 + .018 * sin(i * 1.9), -.35 + .012 * cos(i * 2), 1.86 + i * .142, stone_((0x9a9086, 0x867d74, 0xa89c8c)[i % 3]), MATTE, .030, rz(.10 * sin(i * 2.3)) @ ry(.03 * i))
    p.lathe([(.13, 0), (.15, .02), (.12, .05), (.11, .10), (.125, .12), (.10, .125), (.085, .06)], 0xb5593c, MATTE, 12, T((.46, -.35, 2.50))); [p.ball(.45 + dx, -.35 + dy, 1.99 + dz, .05, .05, .02, 0x74804a, LEAF, 7, 4) for dx, dy, dz in ((.12, .10, .0), (-.1, .13, .14))]
    # mushrooms, a tail of straw, a lantern
    for x, y, r in ((-.62, .45, .075), (-.74, .30, .05), (.70, .70, .06)):
        q, no = on.near((x, y, sl(abs(x), y) + .3)); p.tube([q, q + no * r * .9], r * .36, 0xf0e4c8, PLASTIC, 7); p.lathe([(r * .4, -.01), (r, -.004), (r * .92, r * .35), (r * .55, r * .68), (1e-5, r * .78)], 0xc8322c, PLASTIC, 11, T(q + no * r * .85) @ aim(no)); [p.ball(*(q + no * r * 1.42 + (no.orthogonal().normalized() * cos(a) + no.cross(no.orthogonal().normalized()) * sin(a)) * r * .5), r * .13, r * .13, r * .08, 0xffffff, PLASTIC, 5, 3) for a in (0, 2.1, 4.2)]
    for i in range(9): a = (i - 4) * .20; blade(p, [(a * .35, -.78, .60), (a * .8, -1.04, .92 - abs(a) * .1), (a * 1.25, -1.22 - .03 * (i % 2), 1.14 - abs(a) * .28), (a * 1.45, -1.34 - .03 * (i % 2), 1.02 - abs(a) * .28)], .105, straw, HAIR, 6)
    p.lathe([(.09, 0), (.09, .05), (.07, .06)], 0xb8322c, CLOTH, 12, T((0, -.80, .62)) @ rx(PI / 2 - .7))
    p.tube([(.86, .86, 1.28), (.86, 1.02, 1.30), (.86, 1.04, 1.24)], .014, IRON2, METAL, 5); p.lathe([(.05, -.10), (.055, -.09), (.045, -.08), (.045, .0), (.058, .01), (.02, .045), (1e-5, .05)], lambda co, no: np.where((np.abs(co[:, 2] - 1.14) < .042)[:, None], rgb(0xffd46a)[None], rgb(0x4a4a50)[None]), METAL, 10, T((.86, 1.04, 1.18)))
    return p


def hutshut():   # one shutter, hinged at x = 0, open to the right
    p = N("hutshut"); [p.box(.120, .034, .44, .068 + i * .124, 0, 0, wood((0x5e8a84, 0x4f7a75, 0x5e8a84)[i], .8, .12), WOOD, .008) for i in range(3)]
    for z in (-.14, .14): p.box(.36, .022, .045, .19, .026, z, 0xd9c08c, WOOD, .006); p.box(.36, .022, .045, .19, -.026, z, 0xd9c08c, WOOD, .006); p.tube([(0, 0, z - .035), (0, 0, z + .035)], .016, IRON2, METAL, 6)
    for a in (0, PI): p.at(T((.19, 0, 0)) @ rz(a)); p.poly([(sin(i / 14 * TAU) ** 3 * .062, (.8125 * cos(i / 14 * TAU) - .3125 * cos(i / 7 * TAU) - .125 * cos(i * 3 / 14 * TAU) - .0625 * cos(i * 4 / 14 * TAU)) * .062) for i in range(14)], .02, T((0, .022, 0)), 0xc23a2c, PAINT); p.at()
    return p


FEA, SCAL = 0xb9772e, 0xe6ab3a
def hutleg():   # a drumstick in its feathers, from the hip to the hock
    p = N("hutleg"); F = lambda co, no: mix(rgb(0x8f5520)[None], rgb(0xdca04c)[None], np.clip(.5 + .45 * np.sin(co[:, 2] * 34 + 1.6 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 9)) + .3 * fbm(co, 5), 0, 1))
    p.clay(lambda q: (q.ball(0, 0, .0, .25, .275, .27, seg=16, rings=10), q.tube([(0, 0, -.08), (0, -.07, -.28), (0, -.155, -.48)], [.225, .165, .085], 0, 0, 14)), F, HAIR, 330, .038, 2, lambda co, no: .016 * np.sin(co[:, 2] * 34 + 1.6 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 9)))
    for i in range(9): a = i / 9 * TAU; b = V((sin(a) * .11, -.115 + cos(a) * .11, -.36)); blade(p, [b, b + V((sin(a) * .035, cos(a) * .035 - .02, -.08)), b + V((sin(a) * .02, cos(a) * .02 - .055, -.19))], .055, F, HAIR, 5, n=2)
    return p


def hutfoot():   # from the hock (the origin) to the claws
    p = N("hutfoot"); Y = lambda co, no: mix(rgb(0xb9781e)[None], rgb(SCAL)[None], .5 + .5 * np.sin(co[:, 2] * 85)) * (1 + .08 * fbm(co, 8))[:, None]
    A = V((0, .14, -.77)); q = smooth([(0, -.02, .05), (0, .0, -.02), (0, .06, -.36), A], 4); o = p.tube(q, [.080, .085, .088, .082, .074, .068, .066, .065, .066, .068, .072, .078, .080], Y, PLASTIC, 9); on = Skin(o)
    for i in range(9): t = .10 + i * .095; c = V((0, 0, 0)).lerp(A, t); p.ball(c.x, c.y + .058, c.z + .012, .058, .024, .046, (SCAL, 0xd2942c)[i % 2], PLASTIC, 8, 4, rx(-.18))   # the big scales in front
    p.ball(*A, .098, .100, .075, Y, PLASTIC, 10, 6)
    for a, L in ((-.55, .44), (0, .47), (.55, .44), (PI, .25)):
        d = V((sin(a), cos(a), 0)); T0 = [A + V((0, 0, -.01)), A + d * L * .38 + V((0, 0, .030)), A + d * L * .70 + V((0, 0, -.022)), A + d * L + V((0, 0, -.030))]; p.tube(smooth(T0, 2), [.064, .062, .058, .062, .050, .054, .044], Y, PLASTIC, 8)
        for j in range(3): c = T0[1].lerp(T0[3], j / 2.6); p.ball(c.x, c.y, c.z + .040, .042, .042, .022, (SCAL, 0xd2942c)[j % 2], PLASTIC, 7, 4)
        e = T0[3]; p.tube([e + V((0, 0, .008)), e + d * .055 + V((0, 0, .012)), e + d * .115 + V((0, 0, -.020))], [.036, .025, .003], 0x43302a, PLASTIC, 7)
    return p


def hutpuff():
    p = N("hutpuff"); p.clay(lambda q: [q.ball(x, y, z, r, r, r * .9) for x, y, z, r in ((0, 0, 0, .13), (.10, .03, .03, .09), (-.10, .0, .02, .095), (.02, -.08, .05, .09), (-.02, .07, .07, .085), (.03, 0, .11, .08))], lambda co, no: mix(rgb(0xb9b6ba)[None], rgb(0xf6f4f2)[None], ss(-.08, .12, co[:, 2])), MATTE, 190, .026, 2); return p


def mouth4():
    """An open mouth, radius .5 (the game stretches it): lips in the character's own colour, teeth, a tongue."""
    p = N("mouth4"); p.at(rx(-PI / 2)); p.ring(.44, .075, 0xffffff, PAINT, 16, 5, D(1, 1, 1.3)); p.lathe([(.43, .0), (.36, .14), (.2, .22), (1e-5, .25)], 0x3c0f1a, WET, 14); p.at()
    p.cloth(6, 1, lambda u, v: (sin((u - .5) * 1.9) * .40, .20 + .12 * cos((u - .5) * 1.9), .36 * cos((u - .5) * 1.75) - v * .17), 0xf6f0e0, WET, .05); p.ball(0, .21, -.20, .23, .10, .13, 0xd0606a, WET, 8, 4); return p


STAND = dict(giant=lambda o: [(o["s_tl_giant"], I4), (o["s_tl_giantsail"], T((0, .9, 3.55)) @ ry(.35))],
             hut=lambda o: [(o["s_tl_hut"], T((0, 0, 1.45)))] + [(o["s_tl_hutshut"], T((s * .70, .90, 2.31)) @ rz(s * .85) @ D(s, 1, 1)) for s in (-1, 1)] + [q for s in (-1, 1) for q in ((o["s_tl_hutleg"], T((s * .45, 0, 1.35))), (o["s_tl_hutfoot"], T((s * .45, -.16, .85))))] + [(o["s_tl_hutpuff"], T((.5, -.35, 4.25)))],
             blot=lambda o: [(o["s_tl_blot"], I4)] + [(o["s_tl_blotA"], T((s * .92, .10, 1.55)) @ D(s, 1, 1)) for s in (-1, 1)])
SETS.update(yaga=[yagaB, yagaH, yagaE, yagaA, yagaF(-1), yagaF(1), yagaLm, yagaLp, broom, mortar], blank=[blankB, blankC, blankH, blankE, blankA, blankF(-1), blankF(1), blankL, blankS],
            blot=[blot, blotA, blotE, mouth4], giant=[giant, giantlid, giantsail], hut=[hut, hutshut, hutleg, hutfoot, hutpuff])
MOST.update({"yagaB": 2700, "yagaH": 2800, "yagaF1": 700, "yagaF-1": 760, "yagaL-1": 430, "yagaL1": 480, "broom": 700, "mortar": 900, "blankB": 1700, "blot": 5300, "blotA": 800, "giant": 4450, "giantsail": 1500, "hut": 5500, "hutleg": 480, "hutfoot": 760, "hutshut": 260})


RIG = dict(quixote=dict(h=.86, n=.68, s=(.215, .56), l=.105, el=.25, kn=.38), tin=dict(h=.72, n=.66, s=(.265, .52), l=.12, el=.25, kn=.32), yaga=dict(h=.5, n=.5, nz=-.13, s=(.2, .42), l=.11, el=.2), blank=dict(h=.5, n=0, s=(.32, .38), l=.12, el=.13, kn=.22))


def slim_(o, most):
    """Collapse the smallest details, but nothing wet (eyes, teeth) and nothing marked with keep()."""
    me, n = o.data, tris(o)
    if n <= most: return
    mk, pt = np.empty(len(me.vertices)), np.empty(len(me.vertices)); me.attributes["_MK"].data.foreach_get("value", mk); me.attributes["_PT"].data.foreach_get("value", pt); kp = (np.round(mk) == WET) | (pt < 0); k = sum(len(f.vertices) - 2 for f in me.polygons if kp[f.vertices[0]])
    if not k: return slim(o, most)
    w = o.copy(); w.data = me.copy(); bpy.context.scene.collection.objects.link(w)
    for q, inv in ((o, False), (w, True)): bm = bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if bool(kp[v.index]) != inv], context="VERTS"); bm.to_mesh(q.data); bm.free()
    slim(o, max(most - k, 60)); bpy.ops.object.select_all(action="DESELECT"); w.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()


def stand(k, o, talk=False):
    """The figure put together as puppet() does it: [(object, matrix)]."""
    if k not in RIG: return STAND[k](o)
    f = RIG[k]; g = lambda n: o.get("s_tl_" + k + n); body = T((0, 0, f["h"])); out = [(g("B"), body), (g("H"), body @ T((0, -f.get("nz", 0), f["n"])) @ (rz(.2) if talk else I4))]
    if talk == 2: out.append((g("E"), out[1][1]))
    for s in (-1, 1):
        a = body @ T((s * f["s"][0], 0, f["s"][1])) @ rx(.25 if s > 0 else (.75 if talk else .1)) @ ry(-s * .12); e = a @ T((0, 0, -f["el"])) @ rx(1.2 if s > 0 else (.9 if talk else .3))
        out += [(g("A"), a), (g("F%d" % s), e), (g("L") or g("L%d" % s), T((s * f["l"], 0, f["h"])))]
        if "kn" in f: out.append((g("S"), T((s * f["l"], 0, f["h"] - f["kn"]))))
        if s > 0:
            hold = e @ T((0, 0, dict(quixote=-.246, tin=-.253, yaga=-.221).get(k, 0))) @ rx(-1.45); q = o.get({"quixote": "s_tl_lance", "tin": "s_tl_tinaxe", "yaga": "s_tl_broom"}.get(k, ""))
            if q: out.append((q, hold @ (rz(PI / 2) if k == "tin" else I4)))
    if k == "quixote": out.append((o["s_tl_rocinante"], body @ T((0, .04, .02))))
    if k == "tin": out.append((o["s_tl_tinheart"], body @ T((.045, .236, .32))))
    if k == "blank" and "s_tl_blankC" in o: out.append((o["s_tl_blankC"], body @ BCORN))
    return [q for q in out if q[0]]


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); o = f().join(); n0 = tris(o); B4.cull(o); objs.append(o); print("MADE", o.name, n0, "->", tris(o))
    if not FAST: bake(objs, {o.name: (.07 if o.name.endswith('H') else .16 if not o.name[5:].startswith(("giant", "hut", "blot")) or o.name == "s_tl_hutshut" else .5) for o in objs}, low=.45)
    for o in objs:
        n = o.name[5:]
        if n in MOST: slim_(o, MOST[n])
    if not want: write(OUT, objs)
    else: print("TOTAL", sum(tris(o) for o in objs), " ".join("%s:%d" % (o.name[5:], tris(o)) for o in objs))
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        for k in want or SETS:
            H, W, M, fz, fw = VIEW[k]; sheet(os.path.join(shots, k + ".png"), stand(k, o), (0, 35, 90, 180), H, W, M, 480); sheet(os.path.join(shots, k + "-face.png"), stand(k, o, 1), (0, -40, 75), fw, fw, fz, 640)


VIEW = dict(quixote=(2.4, 1.7, 1.1, 1.62, .85), tin=(2.0, 1.4, .95, 1.55, .85), yaga=(1.8, 1.4, .8, 1.15, .85), blank=(1.6, 1.2, .75, 1.0, 1.1), giant=(5.6, 5.0, 2.9, 2.9, 2.2), hut=(4.4, 3.4, 2.1, 2.4, 2.8), blot=(3.8, 4.2, 1.7, 1.7, 3.0))

if __name__ == "__main__": main()
