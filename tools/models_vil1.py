"""Villain models, row v1 (docs/dev/villain-models.md): the Department of Careful's cones, bubble wrap and boxes, the Greeners' rented lawn,
hedge and doormats.

    python -I tools/slots.py blender tools/models_vil1.py -- [cone hedge bigcone wrap box lawn mat] [--shots DIR]
        no names = all of them, writes theme/assets/mod-vil1.glb; names = only those, nothing written; --shots = sheets, quickly

A piece s_<n> takes the place of shape('<n>') in theme/assets/cft-rogues.js: same origin, size and front (+y here = the game's -z).
Hangs from its joint at 0: s_coneleg, s_hedgeleg (one for both sides), s_conearm0 (x < 0) and s_conearm1. s_conelid / s_hedgelid = the closed
eyes, shown for a blink; they stand in the body's place. s_bubblewrap wears a see-through material without colours: only its shape counts.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *
from boss3_kit import slim as pm_slim

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-vil1.glb")
sin, cos, exp = math.sin, math.cos, math.exp
OR, OR2, OR3, RUB, INK = 0xf0620c, 0xb83c06, 0xff8a34, 0x34333c, 0x1d1a2c
BAND, SNOW, GOLD, STEEL = 0xd2d0c8, 0xdedad0, 0xe0a126, 0x9aa3ad


def mottle(c, amp=.1, s=3, dark=None, z0=0, z1=1, seed=0):
    """One colour, uneven; darker (or another colour) from z1 down to z0."""
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s, seed))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .8) if dark is not None else q
    return f


def press_on(p, o, on, off, d=(0, -1, 0)):
    """Flat things (letters) bent onto a skin."""
    for v in o.data.vertices: c, no = on.ray(v.co - Vector(d) * 3, d); v.co = c + no * off
    p._out(o, -Vector(d)); return o


# ================================================================== cones
class Cone:
    """The skin of a traffic cone: at(a, z) with a = 0 in front; dents = (a, z, depth, width), the tip leans."""
    def __init__(self, z0, z1, r0, r1, dents=(), lean=(0, 0)): self.z0, self.z1, self.r0, self.r1, self.d, self.lean = z0, z1, r0, r1, dents, lean
    def r(self, z): t = (z - self.z0) / (self.z1 - self.z0); return self.r0 + (self.r1 - self.r0) * t + self.r0 * .22 * max(0, 1 - t / .07) ** 2
    def at(self, a, z, off=0):
        r = self.r(z); t = max(0, (z - self.z0) / (self.z1 - self.z0)); q = 0
        for da, dz, dp, w in self.d:
            e = math.hypot(((a - da + PI) % TAU - PI) * r, z - dz) / w; q += -dp * exp(-e * e) + dp * .38 * exp(-((e - 1.55) / .45) ** 2)
        k = max(0, t - .45) / .55; return Vector((sin(a) * (r + q + off) + self.lean[0] * k * k, cos(a) * (r + q + off) + self.lean[1] * k * k, z))

    def skin(self, p, col, seg, rings, k=PLASTIC):
        z = [self.z0 + (self.z1 - self.z0) * (i / rings) for i in range(rings + 1)]; z[1:1] = [self.z0 + (self.z1 - self.z0) * f for f in (.012,)]
        vs = [self.at(-i / seg * TAU, h) for h in z for i in range(seg)]
        return p.mesh(vs, [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(z) - 1) for i in range(seg)], col, k)

    def band(self, p, za, zb, seg, off, col, k=PLASTIC, wave=0):
        """A sleeve of reflecting foil, its edges turned in, a stitched rim at the top and at the bottom."""
        prof = [(za, -.004), (za + off * .4, off), (za + (zb - za) * .33, off * 1.1), (za + (zb - za) * .66, off * 1.1), (zb - off * .4, off), (zb, -.004)]
        vs = [self.at(-i / seg * TAU, z + wave * sin(i / seg * TAU * 2 + 1), o) for z, o in prof for i in range(seg)]
        o = p.mesh(vs, [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(prof) - 1) for i in range(seg)], col, k); o.data.set_sharp_from_angle(angle=.8); return o


def orange(z0, z1, seed=0):
    """Safety orange after some winters: dirt from below, bleached at the top, dark in the noise."""
    def f(co, no):
        n = fbm(co, 5, seed); c = mix(rgb(OR)[None] * (1 + .10 * n)[:, None], rgb(OR3)[None], ss(z0 + .55 * (z1 - z0), z1, co[:, 2]) * .5)
        c = mix(c, rgb(OR2)[None], ss(.05, .5, fbm(co, 2.2, seed + 9)) * .30); return mix(c, rgb(0x5a3222)[None], ss(z0 + .22 * (z1 - z0), z0, co[:, 2] + .10 * n) * .62)
    return f


def foil(seed=0):
    def f(co, no):
        a = np.arctan2(co[:, 0], co[:, 1]); n = fbm(co, 4, seed); c = rgb(BAND)[None] * (1 + .05 * n)[:, None]
        return mix(c, rgb(0x8f8a80)[None], np.clip(ss(.12, .5, fbm(co, 3, seed + 5)) * .7, 0, 1))
    return f


def square(p, prof, col, k, seg=44, n=7, curl=0, chips=(), wob=0):
    """A soft-cornered slab turned like a lathe: prof = (half width, height); curl lifts the corners; chips = angles where a bite is gone."""
    vs, m = [], len(prof)
    for h, z in prof:
        for i in range(seg):
            a = (i + .5) / seg * TAU; c, s = cos(a), sin(a); r = (abs(c) ** n + abs(s) ** n) ** (-1 / n); f = h * r; corner = max(0, r - 1.06) / .22
            for b, w in chips: f -= w * exp(-(((a - b + PI) % TAU - PI) / .07) ** 2) * (h / prof[1][0])
            vs.append((c * f, s * f, z + curl * corner ** 2 + wob * sin(a * 3 + 1) * corner))
    fs = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(m - 1) for i in range(seg)] + [tuple(reversed(range(seg)))]
    if prof[-1][0] > .01: fs.append(tuple((m - 1) * seg + i for i in range(seg)))
    return p.mesh(vs, fs, col, k, None, True, .7)


def rubber(co, no): n = fbm(co, 6); c = rgb(RUB)[None] * (1 + .22 * n)[:, None]; return mix(c, rgb(0x8a7d6c)[None], ss(.15, .55, n) * ss(.2, 1, no[:, 2]) * .55)


def plaster(p, on, c, L, w, turn, d, col=0xe0a878):
    """A sticking plaster with a gauze pad and little holes."""
    c = Vector(c); d = Vector(d).normalized(); u = Vector((0, 0, 1)).cross(d).normalized(); v = d.cross(u); e, f = u * cos(turn) + v * sin(turn), v * cos(turn) - u * sin(turn); n = 5
    o = [(L * .5 - w * .5 + cos(a) * w * .5, sin(a) * w * .5) for a in [(-.5 + i / n) * PI for i in range(n + 1)]]; o += [(-x, -y) for x, y in o]
    p.patch(on, [c + e * x + f * y for x, y in o], col, CLOTH, .012, -d, (.94,)); p.patch(on, [c + e * x + f * y for x, y in ((-w * .5, -w * .4), (w * .5, -w * .4), (w * .5, w * .4), (-w * .5, w * .4))], 0xf0d2b0, CLOTH, .020, -d, (.85,))
    for s in (-1, 1):
        for x, y in ((.30, .2), (.30, -.2), (.38, 0)): h = on.near(c + e * (s * x * L) + f * (y * w)); p.lathe([(w * .06, .010), (w * .05, .0155), (1e-5, .0155)], 0x9a6440, MATTE, 5, T(h[0]) @ aim(h[1]))


MC = Cone(.45, 1.745, .395, .055, ((1.72, .98, .035, .10), (-1.35, 1.22, .024, .075), (3.7, .66, .035, .11), (1.0, .56, .02, .08)), (.045, -.02))
EY = dict(x=.112, y=.182, z=1.085, r=(.108, .096, .122))
def coneeye(s): return T((s * EY["x"], EY["y"], EY["z"])) @ rz(-s * .16) @ D(*EY["r"])


def megacone():
    p = B("s_megacone"); base = square(p, [(.44, .375), (.492, .38), (.502, .395), (.502, .432), (.488, .452), (.462, .458), (.448, .449), (.42, .452), (.36, .468), (.2, .47)], rubber, MATTE, 52, 7, .022, ((.62, .014), (3.55, .022), (4.2, .010)), .006); bon = Skin(base)
    for i in range(4):   # the moulded lugs in the corners, a rib along each side
        a = PI / 4 + i * PI / 2; p.lathe([(.052, -.01), (.050, .010), (.036, .018), (.030, .008), (1e-5, .008)], rubber, MATTE, 10, T((cos(a) * .52, sin(a) * .52, .458)))
        m = rz(i * PI / 2)
        for x in (-.2, 0, .2): p.box(.10, .030, .022, *(m @ Vector((x, .452, .458))), 0x45444e, MATTE, .008, m)
    t = p.text("HANDLE WITH CAREFUL", .060, T((0, .5, .414)), 0xf08a3c, PLASTIC, 0, 1); press_on(p, t, bon, .006)
    t = p.text("NOT A TOY", .064, T((0, -.5, .414)) @ rz(PI), 0xf08a3c, PLASTIC, 0, 1); press_on(p, t, bon, .006, (0, 1, 0))
    body = MC.skin(p, orange(.45, 1.75), 46, 34); on = Skin(body)
    lo = MC.band(p, .565, .765, 46, .012, foil(1)); up = MC.band(p, 1.325, 1.475, 34, .010, foil(3), wave=.004); lon = Skin(lo)
    for z, w in ((.560, 1), (.770, 1), (1.320, 1), (1.480, 1)): seg = 40 if z < 1 else 28; vs = [MC.at(i / seg * TAU, z, .004) for i in range(seg)]; p.tube(vs + [vs[0]], .0075, 0xb0b6bc, METAL, 4)
    # a loose corner of the foil, curling
    q = [MC.at(-.98 + u * .20, .765 - .0 * v, 0) for u in range(1) for v in range(1)]
    def curl(u, v): b = MC.at(-1.0 + u * .30, .745 + .02 * (1 - v), .012 + .055 * sin(v * 2.4)); return b + Vector((0, 0, .045 * v * (1 - u * .8) - .05 * v * v * (1 - u)))
    p.cloth(4, 4, curl, 0xbdb7a8, PLASTIC, .004)
    # the tip: a rolled lip and a hole that goes down into the dark
    c = MC.at(0, 1.745); mid = Vector((MC.lean[0], MC.lean[1], 1.745)); p.ring(.053, .014, OR2, PLASTIC, 18, 6, T(mid)); p.lathe([(.05, .004), (.03, -.03), (1e-5, -.035)][::-1], 0x2a1410, MATTE, 14, T(mid))
    p.ring(.070, .008, OR2, PLASTIC, 18, 4, T(Vector((MC.lean[0] * .85, MC.lean[1] * .85, 1.69))))
    # ------ the face: it has read the statistics
    for s in (-1, 1):
        p.eye(coneeye(s), (-s * .16, .10), lid=0xe05a10, lidk=PLASTIC, up=.66, low=.62, slant=s * .34, iris=0x3f9a86, pupil=.20, ir=.42, seg=18)
        p.clay(lambda q: q.tube([(s * .045, .262, 1.292), (s * .10, .275, 1.285), (s * .165, .235, 1.248), (s * .222, .165, 1.190)], [.017, .025, .023, .010], 0, 0, 8), mottle(0x5a2a14, .2, 12), HAIR, 170, .010, 1, lambda co, no: .004 * np.sin((np.abs(co[:, 0]) * .9 + co[:, 2] * .6) * 150))
        c, no = on.ray((s * .222, 3, .955), (0, -1, 0)); p.lathe([(.047, -.012), (.043, .004), (.030, .010), (1e-5, .013)], 0xf27048, PLASTIC, 14, T(c) @ aim(no) @ D(1, .75, 1))
        for k in (0, 1): a, z = s * (.62 + k * .13), 1.17 + k * .015   # worry lines beside the eyes
        p.ribbon(on, [MC.at(s * .95, 1.17), MC.at(s * 1.06, 1.12), MC.at(s * 1.08, 1.06)], [.003, .012, .003], OR2, PLASTIC, .007, 2)
        p.ribbon(on, [MC.at(s * .10, 1.222), MC.at(s * .16, 1.250), MC.at(s * .13, 1.285)], [.003, .010, .003], OR2, PLASTIC, .006, 2)
    p.clay(lambda q: (q.ball(0, .262, 1.015, .042, .046, .036, seg=12), [q.ball(s * .032, .245, 1.004, .022, .026, .020) for s in (-1, 1)]), 0xf5764e, PLASTIC, 150, .012, 1)
    # a mouth that would rather not: a wavy grimace with every tooth clenched
    n = 25; wv = lambda u: .0085 * sin(u * 8.2 + .6); H = lambda u: .034 * (1 - abs(u) ** 4) ** .5
    top = [(u * .135, .912 + wv(u) + H(u)) for u in [i / (n - 1) * 2 - 1 for i in range(n)]]; bot = [(u * .135, .912 + wv(u) - H(u)) for u in [1 - i / (n - 1) * 2 for i in range(1, n - 1)]]
    out = [on.front(x, z)[0] for x, z in top + bot]; p.patch(on, out, 0x5a1620, WET, .006, (0, -1, 0), (.9,)); lip = [a + Vector((0, .010, 0)) for a in out]; p.tube(lip + [lip[0]], .0105, 0xc84a10, PLASTIC, 5)
    for i in range(6):   # teeth
        u0, u1 = -.80 + i * .267 + .014, -.80 + (i + 1) * .267 - .014; pt = [(u * .135, .912 + wv(u) + g * (H(u) - .007)) for u, g in ((u0, 1), (u1, 1), (u1, -1), (u0, -1))]; p.patch(on, [on.front(x, z)[0] for x, z in pt], (0xe2dccb, 0xd8d0b8)[i % 2], WET, .015, (0, -1, 0), (.85,))
    # a drop of sweat
    c, no = on.near(MC.at(-1.02, 1.26)); p.lathe([(1e-5, -.030), (.018, -.024), (.026, -.006), (.020, .016), (.008, .040), (1e-5, .056)], 0x8fd4ee, WET, 10, T(c + no * .018)); p.ball(*(c + no * .018 + Vector((.004, .0235, -.004))), .006, .004, .008, 0xffffff, WET, 5, 3)
    # ------ the lanyard and the pass with its own picture on it
    L = [MC.at(a, .855 - .0 * a, .006) for a in ()]; bel = Skin(body, lo)
    P = [bel.near(MC.at(a, .845 - .115 * (1 - min(1, abs(a) / 1.35)) ** 1.3, .02))[0] for a in [-PI + i / 26 * TAU for i in range(27)]]
    p.ribbon(bel, P, .024, 0x1f6fc0, CLOTH, .012, 1, True, soft=False)
    for i in range(3, 25, 3): c, no = bel.near(P[i]); p.ball(*(c + no * .012), .006, .004, .006, 0xe8e2d2, CLOTH, 5, 3, rz(-math.atan2(no.x, no.y)))
    c, no = lon.front(.0, .722); C = T((0, c.y + .022, .735)) @ rx(.27) @ ry(.05)
    p.at(C); p.ring(.014, .004, STEEL, METAL, 10, 4, T((0, 0, .0)) @ rx(PI / 2)); p.box(.020, .010, .030, 0, .002, -.024, STEEL, METAL, .003)
    p.box(.168, .010, .206, 0, .0, -.142, 0xe9e5da, PLASTIC, .010); p.box(.150, .004, .040, 0, .0065, -.062, 0x1f6fc0, PLASTIC, 0); p.text("CAREFUL", .031, T((0, .0100, -.062)), 0xf4f0e4, PLASTIC, 0, 1); p.text("VERY", .036, T((0, .0070, -.222)), 0xc22a20, PLASTIC, 0, 1)
    p.poly([(-.052, -.200), (.052, -.200), (.052, -.092), (-.052, -.092)], .004, T((0, .0065, 0)), 0x9ed0e4, PLASTIC, False)   # the photo: worried there too
    p.poly([(-.042, -.196), (.042, -.196), (.030, -.186), (.009, -.106), (-.009, -.106), (-.030, -.186)], .004, T((0, .0095, 0)), OR, PLASTIC, False); p.poly([(-.0215, -.160), (.0215, -.160), (.0175, -.145), (-.0175, -.145)], .004, T((0, .0118, 0)), SNOW, PLASTIC, False)
    for s in (-1, 1): p.ball(s * .009, .013, -.132, .0085, .004, .010, 0xffffff, WET, 7, 4); p.ball(s * .009, .0165, -.133, .004, .002, .005, INK, WET, 5, 3)
    p.at()
    # ------ what the street has done to it
    plaster(p, on, MC.at(1.72, 1.06), .17, .055, .5, MC.at(1.72, 1.06) * 1 - Vector((0, 0, 1.06))); plaster(p, on, MC.at(1.72, 1.06, .012), .17, .055, -.8, MC.at(1.72, 1.06) - Vector((0, 0, 1.06)))
    for i, (a, z, L_, w) in enumerate(((-1.5, .95, .11, .010), (-1.62, .90, .08, .008), (1.35, 1.24, .09, .009), (1.7, .50, .10, .012), (-.75, .52, .08, .010), (3.0, 1.60, .07, .008), (-2.4, 1.12, .12, .010), (1.25, .86, .06, .008))): p.vein(on, MC.at(a, z), (cos(i * 2.1) * .8, sin(i * 2.1) * .8, -.6), L_, w, (0x4a2a22, 0xf8b888)[i % 2], PLASTIC, i, 5, .004, .25)
    for i, (a, z, r) in enumerate(((-1.2, .50, .035), (2.7, .53, .045), (.55, .515, .030), (-2.2, 1.55, .024), (1.8, 1.42 - .16, .022), (-2.9, .92, .034))): p.blot(on, MC.at(a, z), r, (0x6a3a26, 0xf6b07c)[i % 2], PLASTIC, .004, 9, i, 1.3, .8)
    # the back: somebody drove over it, and it has a sticker
    for i in range(9):   # a tyre's print, going up at a slant
        z = .50 + i * .043; a0 = PI + .62 - i * .028
        for s in (-1, 1): p.ribbon(bel, [MC.at(a0 + s * .045, z + .018, .02), MC.at(a0 + s * .15, z, .02), MC.at(a0 + s * .20, z - .012, .02)], .017, 0x2b2730, MATTE, .004, 1, True)
    q = [on.front(x, z, -1)[0] for x, z in [(-.125 + i * .05, 1.125) for i in range(6)] + [(.140 - i * .056, .990) for i in range(6)]]; p.patch(on, q, 0xf0c430, PLASTIC, .006, (0, 1, 0), (.97, .5)); st = Skin(body)
    for s_, z, h in (("HOW IS MY", 1.083, .042), ("CONING?", 1.030, .050)): t = p.text(s_, h, T((0, -.4, z)) @ rz(PI), INK, PLASTIC, 0, 1); press_on(p, t, on, .012, (0, 1, 0))
    return p


def lidpair(name, eye, col, k, lash=None, slant=0, crease=None):
    """Both eyes closed: domes over the eyes with a line (and lashes) where the lids meet."""
    p = B(name)
    for s in (-1, 1):
        m = eye(s); p.at(m); p.ball(0, 0, 0, 1.17, 1.20, 1.17, col, k, 16, 7)
        arc = [(cos(t) * 1.19, 0, 0) for t in ()]; q = []
        for i in range(9): a = PI * (.08 + .84 * i / 8); q.append(Vector((cos(a) * 1.20, sin(a) * 1.23, -.30 * sin(a) - s * slant * cos(a) * .3)))
        p.tube(q, [.04] + [.10] * 7 + [.04], crease or INK, HAIR, 5)
        if lash:
            for i in range(5): a = PI * (.5 + s * (-.36 + i * .13)); c = Vector((cos(a) * 1.20, sin(a) * 1.23, -.30 * sin(a))); d = Vector((cos(a) * .9, sin(a), -.45)); p.tube([c, c + d * .30, c + d * .50 + Vector((0, 0, .14))], [.065, .05, .004], INK, HAIR, 4)
        p.at()
    return p


def conelid(): return lidpair("s_conelid", coneeye, 0xe05a10, PLASTIC, slant=.6, crease=0x3a1206)


def glove(p, m, size, col=0xd8d4c8):
    """A little white glove; the hand goes on along m's +z (in line with the forearm), its palm looks to +y, the thumb lies over what it holds."""
    keep = p.M; p.M = keep @ m @ D(size)
    def f(q):
        q.tube([(0, 0, -.02), (0, .0, .10)], [.075, .085], 0, 0, 10); q.ball(0, -.015, .15, .105, .058, .105, seg=12)
        for i in range(4): x = -.083 + i * .055; q.tube([(x * .9, -.02, .18), (x * 1.18, -.030, .29), (x * 1.28, -.014, .385 - abs(i - 1.6) * .022)], [.034, .035, .027], 0, 0, 8)
    p.clay(f, mottle(col, .06, 8), CLOTH, 330, .016, 1)
    p.ring(.082, .022, col, CLOTH, 12, 5, T((0, 0, .015))); p.ring(.080, .010, 0xb0aca0, CLOTH, 14, 4, T((0, 0, .052)))
    for x in (-.035, 0, .035): p.tube([(x, -.070, .115), (x * 1.1, -.074, .185)], .0055, 0xa49f92, CLOTH, 4)   # the three lines on the back of a cartoon glove
    p.M = keep


def conearm(s):
    """Shoulder at 0, elbow out and down, the forearm up and forward; the clipboard stands in the hand. s = the side."""
    def f():
        p = B("s_conearm%d" % (s > 0)); E, W_ = Vector((s * .165, .030, -.140)), Vector((s * .222, .058, -.030)); d = (W_ - E).normalized()
        def arm(q): q.tube(smooth([(-s * .05, 0, .02), (s * .06, .0, -.035), E, W_ + d * .012], 5), [.047, .044, .040, .036, .034, .034, .034, .035, .036, .036, .034, .033, .032, .032, .032, .032], 0, 0, 12)
        def ribs(co, no): e = np.linalg.norm(co - np.array(E)[None], axis=1); return .005 * np.sin(e * 230) * ss(.075, .04, e)
        p.clay(arm, mottle(OR, .10, 8), PLASTIC, 340, .0095, 1, ribs)
        y = Vector((0, 1, 0)); x = y.cross(d).normalized(); y2 = d.cross(x); m = Matrix(((x.x, y2.x, d.x, W_.x), (x.y, y2.y, d.y, W_.y), (x.z, y2.z, d.z, W_.z), (0, 0, 0, 1))); glove(p, m, .46)
        # the clipboard, resting on the palm: tilted with the hand, its face to the front
        h = m @ Vector((0, .026, .085)); C = T(h) @ rx(-.20) @ ry(s * .16) @ T((s * .015, .006, .105)); p.at(C); w, hh = .205, .262
        p.box(w, .012, hh, 0, 0, 0, 0x8a5426, WOOD, .012); p.box(w - .026, .006, hh - .045, .0, .008, -.010, 0xe6e2d6, PLASTIC, .002); p.box(w - .030, .003, hh - .052, .004, .0055, -.014, 0xc8c4b8, PLASTIC, 0, ry(.03))
        p.box(.080, .012, .026, 0, .012, hh / 2 - .012, STEEL, METAL, .004); p.tube([(-.026, .012, hh / 2), (-.022, .014, hh / 2 + .022), (.022, .014, hh / 2 + .022), (.026, .012, hh / 2)], .006, STEEL, METAL, 5)
        Y = .0118
        if s > 0:   # the list of everything
            p.text("RULES", .036, T((0, Y, .068)), INK, PLASTIC, 0, 1)
            for i in range(5):
                z = .034 - i * .030; p.poly([(-.078, z - .009), (-.060, z - .009), (-.060, z + .009), (-.078, z + .009)], .002, T((0, Y - .001, 0)), 0x8a8f98, PLASTIC, False); L = (.105, .085, .110, .070, .095)[i]
                p.poly([(-.048, z - .0035), (-.048 + L, z - .0035), (-.048 + L, z + .0035), (-.048, z + .0035)], .002, T((0, Y - .001, 0)), 0x6a707c, PLASTIC, False)
                for g in (-1, 1): p.tube([(-.081, Y + .001, z + g * .012), (-.057, Y + .001, z - g * .012)], .003, 0xc8241a, PLASTIC, 3)
        else:   # and the answer
            p.ring(.060, .0085, 0xc8241a, PLASTIC, 20, 4, T((0, Y, .004)) @ rx(PI / 2) @ D(1, 1, .4)); p.text("NO", .066, T((0, Y + .001, .002)) @ ry(-.12), 0xc8241a, PLASTIC, 0, 1); p.text("SEE OTHER BOARD", .0165, T((0, Y, .0835)), 0x4a4e5a, PLASTIC, 0, 1)
        # a pencil on a string
        a = Vector((s * .118, .010, -.02)); p.tube([a + Vector((0, 0, -.055)), a + Vector((0, 0, .055))], .0085, 0xe8b020, PAINT, 6); p.lathe([(.0085, 0), (.003, .018), (1e-5, .024)], 0xe8c898, WOOD, 6, T(a + Vector((0, 0, -.055))) @ rx(PI)); p.lathe([(.0095, 0), (.0095, .016), (1e-5, .020)], 0xe07a80, MATTE, 6, T(a + Vector((0, 0, .055)))); p.rope([(s * .03, .016, hh / 2 + .005), (s * .085, .02, hh / 2 - .015), (s * .122, .014, .07), a + Vector((0, .002, .045))], .003, 0xc8b890, CLOTH, 4)
        p.at()   # the thumb, over the edge
        p.at(m @ D(.46)); p.clay(lambda q: q.tube([(-s * .060, .0, .09), (-s * .092, .062, .130), (-s * .060, .118, .200), (-s * .030, .122, .250)], [.036, .038, .036, .025], 0, 0, 8), 0xd8d4c8, CLOTH, 110, .014, 1); p.at(); return p
    f.__name__ = "conearm%d" % (s > 0); return f


def coneleg():
    p = B("s_coneleg"); Z = -.402
    def leg(q): q.tube([(0, 0, .03), (0, .006, -.09), (0, .012, -.18), (0, 0, -.30)], [.062, .056, .050, .050], 0, 0, 12)
    k = p.clay(leg, mottle(OR, .1, 8, OR2, -.3, -.05), PLASTIC, 230, .013, 1, lambda co, no: .006 * np.sin(co[:, 2] * 190) * ss(.06, .03, np.abs(co[:, 2] + .15)))
    # a striped sock that has slipped, and a safety boot
    p.lathe([(.052, -.30), (.060, -.285), (.056, -.262), (.063, -.248), (.057, -.232), (.050, -.226)], lambda co, no: mix(rgb(0xd8d4c8)[None].repeat(len(co), 0), rgb(0x2f7ac0)[None], ((co[:, 2] * 38).astype(int) % 2 == 0) * 1.), CLOTH, 12)
    def boot(q): q.tube([(0, -.004, -.285), (0, -.002, -.34)], [.066, .070], 0, 0, 14); q.ball(0, .055, Z + .050, .086, .120, .050, seg=16); q.ball(0, .118, Z + .056, .082, .072, .052, seg=14); q.ball(0, -.035, Z + .050, .074, .070, .052, seg=12)
    b = p.clay(boot, mottle(0x4a3524, .18, 10), PLASTIC, 420, .0125, 2, lambda co, no: -.006 * ss(.010, 0, np.abs(co[:, 1] - .092)) * ss(.1, .6, no[:, 2])); on = Skin(b)
    p.lathe([(.064, -.292), (.073, -.288), (.074, -.274), (.066, -.268)], 0x2c2018, CLOTH, 14)
    n = 22; pts = [(cos(a) * (.093 if sin(a) > 0 else .080), (.200 if sin(a) > 0 else .112) * sin(a), 0) for a in [i / n * TAU for i in range(n)]]
    p.mesh([(x, y, Z + z) for z in (0, .024) for x, y, _ in pts], [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0x1c1a22, MATTE, None, True, .8)
    p.clay(lambda q: (q.ball(0, .135, Z + .058, .083, .066, .054, seg=16)), mottle(0x868c96, .08, 9), PLASTIC, 150, .012, 1)   # the toecap
    for i in range(4):   # laces
        z0, y0 = -.300 - i * .020, .055 + i * .012; L = [on.ray((x, y0 + .3, z0 + .3), (0, -.7, -.7))[0] for x in (-.034, 0, .034)]; p.ribbon(on, L, .010, 0xe8a020, CLOTH, .008, 2)
    for s in (-1, 1): p.tube([(0, .072, -.292), (s * .030, .088, -.276), (s * .048, .082, -.296), (s * .010, .074, -.296)], .0055, 0xe8a020, CLOTH, 4)
    return p


BC = Cone(.11, 2.01, .492, .075, ((2.4, 1.2, .05, .15), (-1.25, .55, .05, .16), (.95, 1.62, .025, .09)), (-.05, .03))
def bigcone():
    p = B("s_bigcone"); base = square(p, [(.62, 0), (.668, .008), (.676, .025), (.676, .085), (.655, .112), (.62, .120), (.60, .108), (.56, .112), (.3, .13)], rubber, MATTE, 36, 7, .03, ((.7, .06), (3.9, .05)), .01); bon = Skin(base)
    for i in range(4): a = PI / 4 + i * PI / 2; p.lathe([(.07, -.01), (.066, .014), (.045, .022), (.04, .010), (1e-5, .010)], rubber, MATTE, 8, T((cos(a) * .70, sin(a) * .70, .122)))
    t = p.text("PROPERTY OF CAREFUL", .072, T((0, .67, .055)), 0xf08a3c, PLASTIC, 0, 1); press_on(p, t, bon, .008)
    body = BC.skin(p, orange(.11, 2.0, 4), 32, 26); on = Skin(body)
    lo = BC.band(p, .55, .89, 32, .014, foil(7)); BC.band(p, 1.34, 1.60, 26, .012, foil(9)); mid = Vector((BC.lean[0], BC.lean[1], 2.01)); p.ring(.074, .020, OR2, PLASTIC, 14, 5, T(mid) @ rx(-.05)); p.lathe([(1e-5, -.05), (.04, -.04), (.07, .0)], 0x2a1410, MATTE, 12, T(mid)); p.ring(.098, .010, OR2, PLASTIC, 16, 4, T(Vector((BC.lean[0] * .85, BC.lean[1] * .85, 1.92))))
    # an opinion: half-closed eyes, one brow up, a mouth like a ruled line
    for s in (-1, 1):
        p.eye(T((s * .135, .232, 1.165)) @ rz(-s * .16) @ D(.112, .10, .112), (.12, -.12), lid=0xd8540e, lidk=PLASTIC, up=.12, low=.55, slant=s * .10, iris=0x7a5a2a, pupil=.27, ir=.46, seg=13)
        q = [(s * .035, .335, 1.275 + (.03 if s > 0 else 0)), (s * .13, .335, 1.300 + (.06 if s > 0 else -.012)), (s * .235, .245, 1.275 + (.02 if s > 0 else -.03))]; p.rope(q, [.014, .026, .010], 0x5a2a14, HAIR, 6, 3)
    p.ball(0, .345, 1.075, .042, .045, .036, 0xf5764e, PLASTIC, 9, 6)
    p.ribbon(on, [on.front(x, z)[0] for x, z in ((-.13, .945), (-.09, .968), (0, .974), (.09, .965), (.135, .935))], [.006, .030, .030, .030, .006], 0x5a1620, WET, .008, 2, True); p.ribbon(on, [on.front(x, z)[0] for x, z in ((-.06, .930), (0, .922), (.06, .930))], [.004, .018, .004], OR2, PLASTIC, .010, 2)
    for i, (a, z, L_, w) in enumerate(((1.4, 1.1, .18, .014), (-1.9, 1.75, .12, .011), (2.9, .42, .20, .016), (-.7, .32, .16, .014), (.6, 1.78, .1, .010))): p.vein(on, BC.at(a, z), (cos(i * 2.1), sin(i * 2.1), -.6), L_, w, (0x4a2a22, 0xf8b888)[i % 2], PLASTIC, i, 4, .006, .25)
    for i, (a, z, r) in enumerate(((-1.0, .24, .06), (2.5, .26, .07), (.75, .36, .04), (-2.4, 1.2, .05), (1.75, 1.72, .035))): p.blot(on, BC.at(a, z), r, (0x6a3a26, 0xf6b07c)[i % 2], PLASTIC, .006, 8, i, 1.3, .8)
    q = [on.front(x, z, -1)[0] for x, z in [(-.17 + i * .068, 1.24) for i in range(6)] + [(.19 - i * .076, 1.02) for i in range(6)]]; p.patch(on, q, 0xf0c430, PLASTIC, .008, (0, 1, 0), (.97, .5))
    for s_, z, h in (("DO NOT", 1.172, .080), ("ENJOY", 1.080, .084)): t = p.text(s_, h, T((0, -.4, z)) @ rz(PI), INK, PLASTIC, 0, 1); press_on(p, t, on, .016, (0, 1, 0))
    return p


# ================================================================== bubble wrap
def bubblewrap():
    p = B("s_bubblewrap"); PR = [(.19, .475), (.23, .445), (.45, .435), (.80, .425), (1.15, .440), (1.34, .455), (1.48, .425), (1.58, .355), (1.66, .335), (1.76, .345), (1.86, .315), (1.94, .215), (1.98, .10)]
    def R(z):
        for (z0, r0), (z1, r1) in zip(PR, PR[1:]):
            if z <= z1: t = max(0, (z - z0) / (z1 - z0)); t = t * t * (3 - 2 * t); return r0 + (r1 - r0) * t
        return PR[-1][1]
    turn = .40   # wound round and round: each layer covers the edge of the one below
    def at(a, z, off=0):
        w = ((z - .19) / turn - a / TAU) % 1; r = R(z) + .030 * (w - .5) * (z < 1.80) + .010 * sin(a * 3 + z * 6) + .006 * sin(a * 7 - z * 9); return Vector((sin(a) * (r + off), cos(a) * (r + off) * .97, z))
    seg, zs = 24, [.19 + (1.98 - .19) * i / 21 for i in range(22)]
    p.mesh([at(-i / seg * TAU, z) for z in zs for i in range(seg)] + [Vector((0, 0, 1.985))], [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(21) for i in range(seg)] + [(21 * seg + i, 21 * seg + (i + 1) % seg, 22 * seg) for i in range(seg)], 0xffffff, PLASTIC)
    # the bubbles, in rows like the real thing
    z, row = .285, 0
    while z < 1.93:
        r = R(z); n = max(5, round(r * TAU / .195)); s = .074 if z < 1.55 else .064
        for i in range(n):
            a = (i + (row % 2) / 2) / n * TAU; c = at(a, z); e = (at(a + .05, z) - at(a - .05, z)).normalized(); no = (at(a, z + .02) - at(a, z - .02)).cross(e).normalized(); no = no if no.dot(Vector((sin(a), cos(a), .2))) > 0 else -no
            p.lathe([(s * 1.06, -.010), (s * .76, s * .46), (1e-5, s * .72)], 0xffffff, PLASTIC, 7, T(c) @ aim(no)).data.set_sharp_from_angle(angle=PI)
        z += .165 if z < 1.5 else .140; row += 1
    # two strips of tape, a twist on top like a sweet
    for a0, z0 in ((.45, 1.18), (.42, .62)): p.cloth(5, 1, lambda u, v: at(a0 - .25 + u * .62, z0 + v * .075 + u * .02, .038 + .05 * max(0, u - .5)), 0xffffff, PLASTIC, .005)
    p.lathe([(.09, 1.96), (.048, 1.985), (.045, 2.0), (.085, 2.035), (.10, 2.045)], 0xffffff, PLASTIC, 9)
    for i in range(6): a = i / 6 * TAU; p.mesh([(sin(a) * .04, cos(a) * .04, 1.995), (sin(a + .5) * .125, cos(a + .5) * .125, 2.05), (sin(a) * .10, cos(a) * .10, 2.075), (sin(a - .5) * .125, cos(a - .5) * .125, 2.045)], [(0, 1, 2), (0, 2, 3), (2, 1, 0), (3, 2, 0)], 0xffffff, PLASTIC, None, False)
    return p


# ================================================================== boxes of confiscated things
def hazbox(k):
    KR = (0xb98548, 0xa87840, 0xc59556)[k]
    def f():
        p = B("s_hazbox%d" % k); W, H, D_ = .36, .50, .28; rd = random.Random(k + 3)
        def card(co, no): n = fbm(co, 5, k * 3); c = rgb(KR)[None] * (1 + .10 * n)[:, None]; c = c * (1 + .035 * np.sin(co[:, 0] * 170 + co[:, 1] * 170))[:, None]; return mix(c, rgb(0x6e4a28)[None], ss(.08, .0, co[:, 2] + .05 * n) * .35)
        N = 7   # four walls that have been dropped: each a grid with a belly, a dent and squashed corners
        dent = [(rd.choice((-1, 1)) * .27, rd.uniform(.06, .16), 0), (rd.choice((-1, 1)) * .27, .44, 2), (.08, .12, 1), (-.1, .42, 3)]
        for i in range(4):
            m = rz(i * PI / 2); hw, hd = (W, D_) if i % 2 == 0 else (D_, W); vs = []
            for b in range(5):
                for a in range(N + 1):
                    u, v = a / N * 2 - 1, b / 4; y = hd + .012 * (1 - u * u) * sin(v * PI) - .012 * (v < .01) * (abs(u) > .9)
                    for x, z, w in dent:
                        if w == i: y -= .016 * exp(-(((u * hw - x) / .08) ** 2 + ((v * H - z) / .07) ** 2))
                    vs.append((-u * hw, y, .006 + v * H))
            p.mesh(vs, [(b * (N + 1) + a, b * (N + 1) + a + 1, (b + 1) * (N + 1) + a + 1, (b + 1) * (N + 1) + a) for b in range(4) for a in range(N)], card, CLOTH, m)
        p.box(W * 2, D_ * 2, .01, 0, 0, .008, KR, CLOTH, 0); top = .505
        # the flaps: long ones nearly shut, one of them pushed up by what is inside
        lift = (.42, .30, .52)[k]
        for s, a in ((1, lift), (-1, .05)):
            def fl(u, v, s=s, a=a): d = v * .272; return ((u - .5) * W * 2 * .985, s * (D_ - cos(a) * d), top + sin(a) * d + .006 * sin(u * 5 + k) * v)
            p.cloth(6, 2, fl, card, CLOTH, .010)
        for s in (-1, 1): p.cloth(2, 2, lambda u, v, s=s: (s * (W - v * .17), (u - .5) * D_ * 1.9, top - .012 - v * .05), card, CLOTH, .010)
        p.box(W * 1.76, D_ * 1.70, .01, 0, 0, top - .10, 0x3a2618, MATTE, 0)
        # hazard tape all the way round, with stripes, a torn end
        n = 0
        for i in range(4):
            m = rz(i * PI / 2); hw, hd = (W, D_) if i % 2 == 0 else (D_, W); c = 9 if i % 2 == 0 else 7
            for j in range(c):
                x0, x1 = -hw - .010 + j * (2 * hw + .02) / c, -hw - .010 + (j + 1) * (2 * hw + .02) / c; y = lambda x: hd + .013 * (1 - (x / hw) ** 2) + .010; sk = .035
                a0, a1 = max(-hw - .01, x0 - sk), max(-hw - .01, x1 - sk); b0, b1 = min(hw + .01, x0 + sk), min(hw + .01, x1 + sk)
                p.mesh([(a0, y(a0), .235), (b0, y(b0), .345), (b1, y(b1), .345), (a1, y(a1), .235)], [(0, 1, 2, 3)], (0xf07414, 0xe4dfd2)[(j + n) % 2], PLASTIC, m, False)
            n += c
        p.cloth(3, 1, lambda u, v: (W + .012 - .02 * u, -D_ + .10 + u * .05, .235 + v * .10 - u * .07), 0xf07414, PLASTIC, .003)
        for i in (0, 2):   # the label, front and back
            m = rz(i * PI / 2); y = D_ + .030; q = [(-.155, .195), (.155, .195), (.155, .385), (-.155, .385)]; p.poly(q, .006, T((0, y, 0)) @ T((0, 0, .29)) @ ry((.05, -.06, .03)[k]) @ T((0, 0, -.29)) if i == 0 else m @ T((0, y, 0)), 0xe9e5da, PLASTIC, False); mm = m @ T((0, y + .005, 0))
            t1, t2 = (("CAREFUL!", "FUN INSIDE"), ("FRAGILE", "SO ARE YOU"), ("DANGER", "MAY BOUNCE"))[k]; p.text(t1, .066, mm @ T((0, 0, .325)), 0xc8241a, PLASTIC, 0, 1); p.text(t2, .040, mm @ T((0, 0, .245)), INK, PLASTIC, 0, 1)
        if k == 0:   # a skate that wants out
            for x in (-.12, -.03): p.ring(.034, .018, 0xe8485c, PLASTIC, 12, 5, T((x, .235, .565)) @ rx(PI / 2)); p.lathe([(.018, -.02), (.018, .02), (1e-5, .022)], STEEL, METAL, 8, T((x, .235, .565)) @ rx(-PI / 2))
            p.box(.20, .06, .022, -.075, .215, .612, 0x3f8fd0, PLASTIC, .008)
        elif k == 1:   # a squeaky duck under the flap
            p.ball(.10, .20, .575, .062, .058, .056, 0xf0c020, PLASTIC, 12, 7); p.ball(.10, .262, .562, .030, .030, .012, 0xf07a14, PLASTIC, 8, 4)
            for s in (-1, 1): p.ball(.10 + s * .026, .246, .597, .012, .008, .014, 0x17141f, WET, 7, 4)
        else:   # a ball, and a paper streamer
            p.lathe([(max(1e-5, sin(PI * i / 7) * .095), -cos(PI * i / 7) * .095) for i in range(8)], lambda co, no: np.where((np.arctan2(co[:, 0] + .1, co[:, 2] - .545) * 6 / TAU).astype(int)[:, None] % 2 == 0, rgb(0xe03848)[None], rgb(0xe8e2d2)[None]), PLASTIC, 14, T((-.10, .14, .545)) @ rx(1.2))
        c = [(.17 + .022 * cos(i * 1.1), D_ + .03 + .022 * sin(i * 1.1), .50 - i * .0085) for i in range(18)] if k != 1 else []
        if c: p.tube(c, .006, (0x3fae6a, 0, 0xf0b820)[k], PLASTIC, 4)
        return p
    f.__name__ = "hazbox%d" % k; return f


# ================================================================== leaves, blades, roses
def scatter(o, n, seed, gap, keep=None):
    """Points on the mesh o, at least `gap` apart: [(point, normal)]."""
    rd = random.Random(seed); me = o.data; me.calc_loop_triangles(); tr = [(tuple(me.vertices[i].co.copy() for i in t.vertices), t.area, tuple(me.vertices[i].normal.copy() for i in t.vertices)) for t in me.loop_triangles]; cum = np.cumsum([t[1] for t in tr]); out, grid = [], {}
    for _ in range(n * 14):
        if len(out) >= n: break
        t = tr[int(np.searchsorted(cum, rd.random() * cum[-1]))]; a, b = rd.random(), rd.random()
        if a + b > 1: a, b = 1 - a, 1 - b
        c = t[0][0] * (1 - a - b) + t[0][1] * a + t[0][2] * b; no = (t[2][0] * (1 - a - b) + t[2][1] * a + t[2][2] * b).normalized(); g = gap
        if keep: 
            g = keep(c, no)
            if g is None: continue
            g *= gap
        q = tuple(int(math.floor(v / gap)) for v in c)
        if any((c - e).length < g for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) for e in grid.get((q[0] + x, q[1] + y, q[2] + z), ())): continue
        grid.setdefault(q, []).append(c); out.append((c, no))
    return out


def leaves(p, pts, L, W, fn, seed=0, stand=.55, up=.5, k=LEAF):
    """Folded leaves on a skin, two triangles each: fn(c, no, rd) -> (tip colour, size)."""
    rd = random.Random(seed); vs, fs, cs = [], [], []
    for c, no in pts:
        col, z = fn(c, no, rd); r = Vector((rd.gauss(0, 1), rd.gauss(0, 1), rd.gauss(0, 1) + up)); d = (r - no * r.dot(no)); d = d.normalized() if d.length > 1e-3 else no.orthogonal().normalized(); s = no.cross(d).normalized(); e = stand * rd.uniform(.5, 1.45); d = d * cos(e) + no * sin(e); u = s.cross(d); u = u if u.dot(no) > 0 else -u
        l, w = L * z * rd.uniform(.85, 1.2), W * z * .5; n = len(vs); vs += [c - no * .006, c + d * l * .45 + s * w + u * w * .45, c + d * l - u * l * .10, c + d * l * .45 - s * w + u * w * .45]
        q = rgb(col); cs += [q * .50, q * .92, q * 1.12, q * .84]; f = [(n, n + 1, n + 2), (n, n + 2, n + 3)]
        a = (vs[n + 1] - vs[n]).cross(vs[n + 2] - vs[n]); fs += f if a.dot(no) > 0 else [x[::-1] for x in f]
    cs = np.array(cs); return p.on_(vs, fs, lambda co, no: cs, k)


def rose(p, m, r, col, dark, seed=0, seg=6):
    """An open rose looking along m's z: a coiled heart, cupped petals round it, two green leaves."""
    keep = p.M; p.M = keep @ m; rd = random.Random(seed); vs, fs, cs = [], [], []; A, Z = rgb(col), rgb(dark)
    for n, R0, R1, h0, h1, w in ((5, .48, 1.04, .06, .32, .88), (4, .32, .78, .20, .54, 1.02), (3, .16, .50, .36, .72, 1.30)):
        for i in range(n):
            a0 = (i + rd.uniform(-.12, .12)) / n * TAU + n; b = len(vs); g = []
            for v in range(3):
                for u in range(4):
                    q, t = u / 1.5 - 1, v / 2; a = a0 + q * w * (.55 + .45 * sin(min(1, t * 1.2) * PI * .6)); rr = R0 + (R1 - R0) * t ** .85 - .14 * q * q * t * R1; z = h0 + (h1 - h0) * sin(t * PI * .62) + .03 * q * q - .05 * (t > .9) * (1 - q * q); vs.append(Vector((cos(a) * rr, sin(a) * rr, z)) * r); cs.append(Z + (A * 1.08 - Z) * (.25 + .75 * t))
            f = [(b + v * 4 + u, b + (v + 1) * 4 + u, b + (v + 1) * 4 + u + 1, b + v * 4 + u + 1) for v in range(2) for u in range(3)]; fs += f
    cs = np.array(cs); n = len(vs); vs2 = vs + [v - Vector((v.x * .03, v.y * .03, .02 * r)) for v in vs]; fs2 = [q[::-1] for q in fs] + [tuple(n + i for i in q) for q in fs]; cc = np.r_[cs, cs * .85]
    o = p.mesh(vs2, fs2, lambda co, no: cc, SKIN)
    co = [(cos(i * 1.1) * r * (.03 + .017 * i), sin(i * 1.1) * r * (.03 + .017 * i), r * (.82 - .016 * i)) for i in range(12)]; p.tube(co, [r * .07] * 12, col, SKIN, 3); p.lathe([(r * .26, r * .12), (r * .25, r * .62), (r * .14, r * .74), (1e-5, r * .74)], dark, SKIN, 9)
    for a in (rd.uniform(0, 2), rd.uniform(3, 5)):
        d = Vector((cos(a), sin(a), 0)); s = Vector((-sin(a), cos(a), 0)); q = [d * r * .5, d * r * 1.0 + s * r * .34 + Vector((0, 0, r * .10)), d * r * 1.62 - Vector((0, 0, r * .05)), d * r * 1.0 - s * r * .34 + Vector((0, 0, r * .10)), d * r * 1.02 + Vector((0, 0, -.02 * r))]; p.mesh(q, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 0x3f8a34, LEAF, None, False, fix=False); p._out(p.parts[-1][0], (p.M.to_3x3() @ Vector((0, 0, 1))))
    p.M = keep


# ================================================================== the hedge
HE = dict(x=.205, y=.285, z=1.115, r=(.142, .125, .148))
def hedgeeye(s): return T((s * HE["x"], HE["y"], HE["z"])) @ rz(-s * .10) @ D(*HE["r"])
G0, G1, G2, G3 = 0x173f1c, 0x2a7a30, 0x46a03a, 0x86c848


def megahedge():
    p = B("s_megahedge"); rd = random.Random(5)
    PR = [(.315, .30, .13), (.325, .44, .21), (.37, .515, .265), (.50, .550, .300), (.75, .510, .270), (.95, .500, .265), (1.15, .515, .275), (1.27, .530, .285), (1.30, .580, .325), (1.40, .590, .335), (1.47, .560, .305), (1.51, .49, .24), (1.53, .30, .12)]
    sup = lambda a, hx, hy, n=5: (abs(cos(a)) ** n + abs(sin(a)) ** n) ** (-1 / n)
    seg = 36; zs = PR; vs = []
    def lump(v): return .022 * noise.noise(v * 7.5) + .012 * noise.noise(v * 15)
    prof = []
    for (z0, x0, y0), (z1, x1, y1) in zip(PR, PR[1:]):
        k = max(1, round((z1 - z0) / .10)); prof += [(z0 + (z1 - z0) * i / k, x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k) for i in range(k)]
    prof.append(PR[-1])
    for z, x, y in prof:
        for i in range(seg):
            a = i / seg * TAU; f = sup(a, x, y); v = Vector((cos(a) * x * f, sin(a) * y * f, z)); d = Vector((cos(a), sin(a), 0)); vs.append(v + d * lump(v) * (1 if z > .33 else 0))
    m = len(prof); fs = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(m - 1) for i in range(seg)] + [tuple(reversed(range(seg))), tuple((m - 1) * seg + i for i in range(seg))]
    def under(co, no): n = fbm(co, 9); return mix(rgb(0x12331a)[None].repeat(len(co), 0), rgb(0x2a6a2c)[None], ss(-.3, .5, n) * .8)
    bodyo = p.mesh(vs, fs, under, LEAF); parts = [bodyo]
    # the hairdo: a bun like whipped cream, cut with great care, a little to one side
    bun = [(.235 + cos(t * TAU * 2.1) * .125 * (1 - t) ** .8, -.02 + sin(t * TAU * 2.1) * .125 * (1 - t) ** .8, 1.535 + t * .195) for t in [i / 30 for i in range(31)]]
    bn = p.tube(bun, [.064 * (1 - i / 30) ** .55 + .008 for i in range(31)], under, LEAF, 6); parts.append(bn)
    # leaves everywhere but where the make-up goes
    M = Vector((0, .3, .845))
    def face(c, no):
        if no.z < -.75: return None
        if c.y > .1:
            for s in (-1, 1):
                if ((c.x - s * HE["x"]) / .150) ** 2 + ((c.z - HE["z"]) / .158) ** 2 < 1: return None
            if (c.x / .150) ** 2 + ((c.z - M.z) / .070) ** 2 < 1: return None
            if abs(c.x) < .44 and .74 < c.z < 1.27: return .74   # clipped shorter on the face
        return 1
    def tint(c, no, rd):
        n = noise.noise(c * 6.5) * .6 + noise.noise(c * 14) * .4; t = max(0, min(1, .42 + n * 1.1 + .22 * no.z + rd.uniform(-.14, .14))); q = rgb(G0) + (rgb(G1) - rgb(G0)) * min(1, t * 2.4) if t < .42 else rgb(G1) + (rgb(G2) - rgb(G1)) * (t - .42) / .58
        if rd.random() < .10 + .18 * max(0, no.z): q = q + (rgb(G3) - q) * rd.uniform(.4, .9)
        small = 1.0
        if c.y > .1 and abs(c.x) < .46 and .74 < c.z < 1.27:
            small = .80; q = q + (rgb(0x5cb648) - q) * .38
            b = min(((abs(c.x) - .335) / .085) ** 2 + ((c.z - .925) / .062) ** 2, 1); q = q + (rgb(0xe87a94) - q) * .85 * (1 - b) ** .5   # rouge
        return q, small
    pts = scatter(bodyo, 2050, 3, .0315, face); leaves(p, pts, .084, .062, tint, 4)
    pb = scatter(bn, 280, 8, .022); leaves(p, pb, .052, .038, lambda c, no, r: (tint(c, no, r)[0] * 1.12, 1), 9, .5, .9)
    # the fringe: longer leaves that hang over the forehead
    q = []
    for i in range(74): x = (i / 73 * 2 - 1) * .50; z = 1.305 + .012 * sin(i * 2.3) + .02 * (i % 2); y = .322 + .012 * (i % 3) - .05 * max(0, abs(x) - .42) / .08; q.append((Vector((x, y, z)), Vector((0, 1, .10)).normalized()))
    leaves(p, q, .098, .054, lambda c, no, r: (rgb(G1) + (rgb(G3) - rgb(G1)) * r.uniform(0, .75), 1), 11, .30, -7)
    on = Skin(bodyo)
    # ------ the face
    for s in (-1, 1):
        LID = 0xa878d0; m = hedgeeye(s); p.eye(m, (-s * .10, .05), lid=LID, lidk=SKIN, up=.46, low=.70, slant=s * .10, iris=0x58b848, pupil=.29, ir=.52, seg=20); p.at(m); q = ry(s * .10) @ rx(.46)
        p.tube([q @ Vector((cos(t) * 1.16, sin(t) * 1.16, -.02)) for t in [PI * (.03 + .94 * i / 10) for i in range(11)]], [.02] + [.055] * 9 + [.02], INK, HAIR, 5)
        for i in range(6):   # lashes, sweeping out and up
            t = PI * (.5 - s * (-.30 + i * .145)); c = q @ Vector((cos(t) * 1.16, sin(t) * 1.16, 0)); d = Vector((cos(t) * 1.05 + s * .30, sin(t) * .75, .42 + .10 * i)).normalized(); l = .42 + .085 * i; p.tube([c, c + d * l * .55, c + d * l + Vector((s * .03, 0, .20 + .03 * i))], [.062, .050, .003], INK, HAIR, 5)
        for i in range(3): t = PI * (.5 - s * (.12 + i * .12)); c = rx(-.70) @ Vector((cos(t) * 1.12, sin(t) * 1.12, 0)); d = Vector((cos(t) + s * .2, sin(t) * .6, -.75)); p.tube([c, c + d * .24], [.045, .003], INK, HAIR, 4)
        p.at()
        # brows: two clipped leaves in an arch, one higher than the other
        dz = .035 if s > 0 else 0; p.clay(lambda q: q.tube([(s * .09, .375, 1.268 + dz * .5), (s * .17, .392, 1.310 + dz), (s * .27, .385, 1.316 + dz), (s * .365, .35, 1.262 + dz * .6)], [.012, .021, .018, .006], 0, 0, 8), 0x20401c, HAIR, 130, .010, 1)
    # lips
    y = .318
    def lips(q):
        for s in (-1, 1):
            q.tube([(0, y + .018, M.z + .026), (s * .035, y + .026, M.z + .040), (s * .085, y + .006, M.z + .022), (s * .128, y - .025, M.z + .006)], [.024, .029, .021, .008], 0, 0, 10); q.tube([(0, y + .024, M.z - .030), (s * .05, y + .018, M.z - .027), (s * .100, y - .006, M.z - .008), (s * .128, y - .025, M.z + .004)], [.036, .034, .021, .008], 0, 0, 10)
    p.clay(lips, lambda co, no: mix(rgb(0xc81430)[None].repeat(len(co), 0), rgb(0xf0405a)[None], ss(.2, .9, no[:, 2]) * .7), WET, 560, .010, 1)
    p.tube([(-.118, y + .002, M.z + .008), (-.05, y + .038, M.z + .006), (0, y + .044, M.z - .001), (.05, y + .038, M.z + .006), (.118, y + .002, M.z + .008)], [.004, .007, .008, .007, .004], 0x5a0a18, WET, 4); p.ball(.040, y + .054, M.z - .024, .020, .005, .008, 0xffd8dc, WET, 7, 4, ry(.2))
    rose(p, T((0, .325, .985)) @ rx(-PI / 2 + .15), .050, 0xffb8c8, 0xf080a0, 31)   # a rosebud for a nose
    # a ladybird for a beauty spot
    c, no = on.front(.245, .800); m = T(c + no * .038) @ aim(no) @ rz(.6); p.at(m); p.lathe([(.030, -.006), (.031, .004), (.022, .020), (1e-5, .027)], 0xd42a20, WET, 11); p.ball(0, .030, .006, .017, .014, .013, INK, WET, 7, 4); p.tube([(0, .030, .017), (0, 0, .029), (0, -.030, .006)], .0025, INK, WET, 4)
    for x, y_ in ((.014, .010), (-.014, .010), (.014, -.012), (-.014, -.012)): p.ball(x, y_, .0205, .0055, .0055, .004, INK, WET, 5, 3)
    p.at()
    # ------ roses: one behind the ear, some on the dress, more at the back
    RS = [(-.44, 1.36, .098, 1), (-.345, .585, .080, 1), (.415, .560, .088, 1), (.09, .500, .066, 1), (.33, 1.20, .085, -1), (-.26, .72, .095, -1)]
    for i, (x, z, r, s) in enumerate(RS):
        c, no = on.front(x, z, s); no = (no + Vector((0, 0, .25))).normalized(); rose(p, T(c + no * .030) @ aim(no) @ rz(i), r, (0xf87cb0, 0xffa8c4, 0xf4507e)[i % 3], (0xc83c74, 0xe0709c, 0xb42454)[i % 3], i)
    for s in (-1, 1): c, no = on.ray((s * 3, -.02, .98 if s > 0 else .80), (-s, 0, 0)); rose(p, T(c + no * .03) @ aim(no), .080, 0xf87cb0, 0xc83c74, 20 + s)
    # ------ a nest for a fascinator, and who lives in it
    N = T((-.265, .05, 1.565)); p.at(N); rn = random.Random(2)
    p.lathe([(.075, -.02), (.108, .010), (.112, .036), (.088, .046), (.066, .024), (1e-5, .012)], mottle(0x7a5430, .3, 20), BARK, 14)
    for i in range(15): a = rn.uniform(0, TAU); b = a + rn.uniform(.7, 1.3); z = rn.uniform(.0, .046); p.tube([(cos(a) * .100, sin(a) * .100, z), (cos((a + b) / 2) * .122, sin((a + b) / 2) * .122, z + .010), (cos(b) * .108, sin(b) * .108, z + rn.uniform(-.01, .022))], .0055, (0x9a7040, 0x6a4626, 0xb89058)[i % 3], BARK, 3)
    def bird(q): q.ball(0, 0, .062, .052, .062, .046, seg=12); q.ball(0, .030, .110, .040, .040, .038, seg=12); q.tube([(0, -.05, .07), (0, -.115, .105)], [.026, .012], 0, 0, 7)
    p.clay(bird, lambda co, no: mix(rgb(0x3f8fd8)[None].repeat(len(co), 0), rgb(0xf0a050)[None], ss(.02, .06, (co[:, 1] - .02)) * ss(1.665, 1.64, co[:, 2])), HAIR, 260, .011, 1)
    p.lathe([(.014, 0), (.009, .014), (1e-5, .030)], 0xf0b020, PLASTIC, 6, T((0, .066, .108)) @ rx(-PI / 2 - .1))
    for s in (-1, 1): p.ball(s * .022, .060, .121, .0115, .008, .013, 0xf4f0e6, WET, 8, 5); p.ball(s * .022, .067, .121, .006, .004, .008, INK, WET, 6, 4); p.ball(s * .050, -.010, .066, .012, .040, .026, 0x2a68b0, HAIR, 7, 4, rx(-.3))
    p.at()
    # ------ the price tag, and the shears of the last person who tried
    c, no = on.front(.12, .665); p.tube(smooth([c + Vector((-.02, .02, .03)), c + Vector((.03, .060, .015)), c + Vector((.10, .068, -.010))], 3), .004, 0xd8c890, CLOTH, 4); p.at(T(c + Vector((.185, .072, -.018))) @ ry(.12) @ rx(-.05))
    p.poly([(-.100, 0), (-.075, .042), (.085, .042), (.085, -.042), (-.075, -.042)], .008, I4, 0xe8d8a8, PLASTIC); p.ring(.010, .004, GOLD, METAL, 8, 4, T((-.080, .005, 0)) @ rx(PI / 2)); p.text("LOOK", .036, T((.010, .0055, .018)), 0xb01c50, PLASTIC, 0, 1); p.text("AT ME", .034, T((.010, .0055, -.018)), 0xb01c50, PLASTIC, 0, 1); p.at()
    S = T((.02, -.37, 1.0)) @ rx(-.35) @ ry(.35) @ D(1.5)
    for s in (-1, 1):
        p.at(S @ T((0, 0, 0)) @ rx(PI / 2 + .25) @ ry(s * .28) @ rx(0)); p.box(.030, .008, .16, s * .006, 0, .0 - .05, STEEL, METAL, .004); p.tube([(0, 0, .02), (s * .010, 0, .08)], .011, STEEL, METAL, 6); p.tube([(s * .010, 0, .07), (s * .012, 0, .19)], [.018, .021], 0xd8301c, PLASTIC, 8); p.ball(s * .012, 0, .192, .022, .022, .012, 0xd8301c, PLASTIC, 8, 4)
    p.at(S); p.lathe([(.016, -.012), (.016, .012), (1e-5, .016)], GOLD, METAL, 8, rx(PI / 2)); p.at()
    # the wood it stands on: branches under the skirt
    for i in range(8): a = i / 8 * TAU + .2; p.tube([(cos(a) * .30, sin(a) * .13, .42), (cos(a) * .24, sin(a) * .10, .325), (cos(a) * .12, sin(a) * .06, .290)], [.020, .024, .016], 0x6a4a2c, BARK, 5)
    return p


def hedgelid(): return lidpair("s_hedgelid", hedgeeye, 0xa878d0, SKIN, lash=True, slant=.2)


def hedgeleg():
    p = B("s_hedgeleg"); Z = -.302
    def bark(co, no): a = np.arctan2(co[:, 0], co[:, 1]); t = np.sin(a * 5 + co[:, 2] * 14 + 3 * fbm(co, 8)); return mix(rgb(0x5a3c22)[None].repeat(len(co), 0), rgb(0x9a7044)[None], ss(-.6, .8, t))
    p.clay(lambda q: (q.tube([(0, 0, .05), (.004, .008, -.06), (0, .004, -.13), (0, -.002, -.21)], [.054, .043, .045, .036], 0, 0, 12), q.ball(0, .036, -.105, .020, .014, .022)), bark, BARK, 260, .011, 1, lambda co, no: .005 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 6 + co[:, 2] * 20))
    for i, (a, z) in enumerate(((1.2, -.05), (-1.3, -.10), (2.9, -.07))):   # a twig with leaves
        d = Vector((sin(a), cos(a), .5)); c = Vector((sin(a) * .035, cos(a) * .035, z)); p.tube([c, c + d * .035], [.007, .004], 0x7a5630, BARK, 4); leaves(p, [(c + d * .032, Vector((sin(a + g), cos(a + g), .6)).normalized()) for g in (-.6, 0, .6)], .046, .032, lambda c, no, r: (rgb(G2), 1), i, .9, 1)
    # the shoe: brown, polished, a small heel, a bow
    def shoe(q): q.ball(0, .060, Z + .042, .066, .108, .036, seg=16); q.ball(0, .118, Z + .038, .060, .064, .032, seg=14); q.ball(0, -.022, Z + .060, .054, .054, .044, seg=14); q.tube([(0, -.012, Z + .07), (0, -.012, Z + .108)], [.050, .046], 0, 0, 12)
    s_ = p.clay(shoe, lambda co, no: mix(rgb(0x7a4520)[None] * (1 + .12 * fbm(co, 9))[:, None], rgb(0xb8743a)[None], ss(.5, 1, no[:, 2]) * ss(.02, .10, co[:, 1]) * .7), PLASTIC, 380, .0105, 2, lambda co, no: -.005 * ss(.008, 0, np.abs(co[:, 1] - .098)) * ss(0, .5, no[:, 2])); on = Skin(s_)
    p.ring(.047, .009, 0x4a2812, PLASTIC, 16, 5, T((0, -.012, Z + .110)))
    n = 20; pts = [(cos(a) * (.070 if sin(a) > 0 else .058), .035 + (.150 if sin(a) > 0 else .108) * sin(a)) for a in [i / n * TAU for i in range(n)]]; p.mesh([(x, y, Z + z) for z in (.010, .024) for x, y in pts], [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0x2c1a10, MATTE, None, True, .8)
    p.box(.092, .070, .022, 0, -.040, Z + .010, 0x2c1a10, MATTE, .006); p.box(.105, .09, .010, 0, .10, Z + .006, 0x2c1a10, MATTE, .003)
    c, no = on.ray((0, .30, Z + .33), (0, -.72, -.70)); p.at(T(c + no * .010) @ aim(no))
    for s in (-1, 1): p.clay(lambda q: q.tube([(0, 0, .004), (s * .024, .004, .013), (s * .044, .0, .008)], [.007, .014, .017], 0, 0, 8), 0xc82850, CLOTH, 60, .007, 1); p.tube([(0, 0, .004), (s * .016, .026, .002)], [.006, .008], 0xa81c40, CLOTH, 4)
    p.ball(0, 0, .010, .009, .010, .009, 0xe04870, CLOTH, 7, 4); p.at(); return p


# ================================================================== the rented lawn
def blades(p, pts, h, w, fn, seed=0):
    """Tufts of two blades, each seen from both sides."""
    rd = random.Random(seed); vs, fs, cs = [], [], []
    for x, y, z in pts:
        t = rd.uniform(0, TAU); q = rgb(fn(x, y, rd))
        for i in range(2):
            a = t + i * TAU / 2 + rd.uniform(-.4, .4); d = Vector((cos(a), sin(a), 0)); s = Vector((-sin(a), cos(a), 0)) * w * .5; l = h * rd.uniform(.6, 1.2); c = Vector((x, y, z)) + d * w * .3; tip = c + d * l * rd.uniform(.25, .6) + Vector((0, 0, l))
            for g in (1, -1): n = len(vs); vs += [c - s, c + s, tip]; cs += [q * .75, q * .75, q * 1.25]; fs.append((n, n + 1, n + 2)[::g])
    cs = np.array(cs); return p.mesh(vs, fs, lambda co, no: cs, LEAF)


def flamingo(p, m):
    """Lawn plastic, one leg up, very pleased; beak to +y."""
    keep = p.M; p.M = keep @ m; PK, PK2 = 0xf0708c, 0xd84468
    def body(q): q.ball(0, 0, .40, .115, .165, .105, seg=14, rot=rx(.15)); q.ball(0, -.15, .43, .055, .10, .055, rot=rx(-.35)); q.tube(smooth([(0, .12, .42), (0, .215, .50), (0, .20, .62), (0, .125, .70), (0, .14, .795), (0, .215, .815)], 3), list(np.interp(np.linspace(0, 5, 16), range(6), [.062, .046, .038, .035, .036, .040])), 0, 0, 10); q.ball(0, .215, .812, .052, .062, .050, seg=12)
    p.clay(body, lambda co, no: mix(rgb(PK)[None].repeat(len(co), 0), rgb(PK2)[None], ss(.2, -.8, no[:, 2]) * .6), PLASTIC, 480, .015, 4)
    for s in (-1, 1):
        for i in range(3): p.ball(s * (.105 - i * .004), -.03 - i * .045, .425 - i * .022, .022, .095 - i * .014, .050 - i * .007, (0xf890a8, 0xe85a7c, 0xf890a8)[i], PLASTIC, 9, 5, rx(-.28 - i * .1))
        p.ball(s * .040, .235, .825, .017, .014, .019, 0xf4f0e4, WET, 8, 5); p.ball(s * .047, .243, .824, .008, .008, .011, INK, WET, 6, 4); p.ball(s * .042, .235, .840, .021, .018, .011, PK2, PLASTIC, 7, 4)
    p.rope([(0, .255, .812), (0, .305, .798), (0, .325, .755)], [.030, .024, .006], 0xf0e2c8, PLASTIC, 7, 3); p.rope([(0, .306, .790), (0, .326, .762), (0, .327, .738)], [.0225, .017, .003], INK, PLASTIC, 7, 2)
    p.tube([(.02, .01, .32), (.02, .015, .05)], .011, 0xe0804c, METAL, 5); p.tube([(-.035, .01, .32), (-.04, .10, .22), (-.03, .02, .17)], [.011, .014, .010], 0xe0804c, METAL, 5); p.M = keep


def rentlawn():
    p = B("s_rentlawn"); rd = random.Random(4); X, Y = 1.25, .95
    # turf in strips, brown underneath, the front corner still rolled up like a carpet
    def turf(co, no):
        n = fbm(co, 3); s = np.sin(co[:, 0] * TAU / .83); c = mix(rgb(0x2f8a2c)[None].repeat(len(co), 0), rgb(0x55b838)[None], np.clip(.5 + .5 * s + .5 * n, 0, 1)); return mix(rgb(0x6a4526)[None].repeat(len(co), 0) * (1 + .3 * n)[:, None], c, ss(.045, .062, co[:, 2]))
    nx, ny = 18, 12; vs = []
    H = lambda x, y: .074 + .012 * sin(x * 3.1 + y * 2) * cos(y * 4)
    for z in (0, 1):
        for j in range(ny + 1):
            for i in range(nx + 1): x, y = (i / nx * 2 - 1) * X, (j / ny * 2 - 1) * Y; e = .012 * noise.noise(Vector((x * 9, y * 9, 3))) * (i in (0, nx) or j in (0, ny)); vs.append((x - abs(e) * (1 if x > 0 else -1), y - abs(e) * (1 if y > 0 else -1), H(x, y) if z else .006))
    w = nx + 1; b = w * (ny + 1); edge = [i for i in range(w)] + [j * w + nx for j in range(1, ny + 1)] + [ny * w + i for i in range(nx - 1, -1, -1)] + [j * w for j in range(ny - 1, 0, -1)]
    p.mesh(vs, [(b + j * w + i, b + j * w + i + 1, b + (j + 1) * w + i + 1, b + (j + 1) * w + i) for j in range(ny) for i in range(nx)] + [(edge[i], edge[(i + 1) % len(edge)], b + edge[(i + 1) % len(edge)], b + edge[i]) for i in range(len(edge))], turf, LEAF, None, True, .8)
    ro = [(1.12 - .0 * t, 0, 0) for t in ()]; sp = []
    for i in range(23): t = i / 22; a = -PI / 2 + t * 10.5; r = .135 - .095 * t; sp.append((1.095 + cos(a) * r, .078 + .135 + sin(a) * r))   # the spiral of the rolled end, along +x
    for a0, a1, y0, y1 in ((0, 22, .28, .93),):
        vs = [(x, y, z) for y in (y0, y1) for x, z in sp] + [(x + (.022 * cos(-PI / 2 + i / 22 * 10.5)) * -1, y, z - .022 * sin(-PI / 2 + i / 22 * 10.5)) for y in (y0, y1) for i, (x, z) in enumerate(sp)]; n = 23
        fs = [(i, i + 1, n + i + 1, n + i) for i in range(22)] + [(2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1) for i in range(22)] + [(i, 2 * n + i, 2 * n + i + 1, i + 1) for i in range(22)] + [(n + i, n + i + 1, 3 * n + i + 1, 3 * n + i) for i in range(22)]
        p.mesh(vs, fs, lambda co, no: mix(rgb(0x8a6038)[None].repeat(len(co), 0), rgb(0x58b03c)[None], (np.arange(len(co)) >= 2 * n) * 1.), MATTE, None, True, .9, fix=True)
    pts = [(x, y, H(x, y) - .008) for x, y in [(rd.uniform(-1.22, 1.22), rd.uniform(-.92, .92)) for _ in range(135)] if not (x > .92 and y > .24)]
    blades(p, pts, .135, .034, lambda x, y, r: r.choice((0x58b844, 0x74d050, 0x98e060, 0x62c04c)), 6)
    # white fence behind: rounded pickets, two rails, one picket has let go
    for i in range(9):
        x = -1.16 + i * .29; q = [(-.056, .06), (.056, .06), (.056, .46), (.040, .515), (0, .565), (-.040, .515), (-.056, .46)]; m = T((x, -.90, 0)) @ (T((.0, .02, .3)) @ ry(.24) @ T((0, 0, -.33)) if i == 6 else ry((.03, -.02, .01)[i % 3])); p.poly(q, .030, m, mottle(0xd8d4c8, .08, 6, 0x8f9a78, .05, .22), PAINT)
        p.ball(*(m @ Vector((0, .018, .395))), .010, .006, .010, STEEL, METAL, 5, 3)
    for z in (.20, .395): p.box(2.46, .026, .048, 0, -.925, z, 0xc8c4b8, PAINT, .008)
    flamingo(p, T((-.75, .24, .07)))
    # daisies, a sprinkler, and the small print
    for i, (x, y) in enumerate(((-.25, .55), (.15, -.45), (.55, .25), (-1.05, -.35), (.95, -.55), (-.35, -.6), (.3, .7))):
        z = H(x, y); h = .14 + .03 * (i % 3); p.tube([(x, y, z), (x + .012, y + .01, z + h)], .006, 0x3f8a34, LEAF, 3); m = T((x + .012, y + .01, z + h)) @ rx(-.35) @ rz(i); p.mesh([(cos(a) * r, sin(a) * r, .008 * (r > .03)) for a, r in [(j / 14 * TAU, .048 if j % 2 else .024) for j in range(14)]] + [(0, 0, 0)], [(j, (j + 1) % 14, 14) for j in range(14)] + [((j + 1) % 14, j, 14) for j in range(14)], (0xe4e0d4, 0xf0b8c8)[i % 2], LEAF, m, False); p.ball(*(m @ Vector((0, 0, .006))), .017, .017, .010, 0xe8b020, MATTE, 7, 4)
    p.at(T((.42, .0, 0)) @ rz(.3)); p.lathe([(.075, .07), (.07, .095), (.03, .105), (.022, .17), (.034, .18), (.034, .205), (1e-5, .212)], 0x2f7ac0, PLASTIC, 12); p.tube([(-.10, 0, .195), (0, 0, .205), (.10, 0, .195)], [.010, .014, .010], GOLD, METAL, 6); p.at()
    p.at(T((.72, .62, 0)) @ rz(-.12) @ rx(-.10)); p.box(.040, .024, .40, 0, -.012, .24, 0x9a6a38, WOOD, .005); p.box(.42, .024, .21, 0, .010, .40, 0xe4dfd2, PAINT, .010); p.text("RENTED", .092, T((0, .0235, .435)), 0x2a8a34, PLASTIC, 0, 1); p.text("KEEP ENVYING", .044, T((0, .0235, .350)), INK, PLASTIC, 0, 1); p.at()
    return p


# ================================================================== doormats
def doormat(k):
    C, C2, words = ((0x2c8432, 0x1c5a26, ("NICER", "THAN HIS")), (0xd09410, 0x9a640c, ("NICER", "THAN HERS")))[k]
    def f():
        p = B("s_doormat%d" % k)   # a round rug of plaited rope, a cream field, the mat on it
        def rug(co, no):
            r, a = np.hypot(co[:, 0], co[:, 1]), np.arctan2(co[:, 1], co[:, 0]); t = np.sin(a * 30 + r * 40); c = np.where((r > .98)[:, None], mix(rgb(C2)[None].repeat(len(co), 0), rgb(C)[None], .55 + .45 * t), mix(rgb(0x948a78)[None].repeat(len(co), 0), rgb(0xb8ae9a)[None], .6 + .4 * t)); return c * (1 + .06 * fbm(co, 5))[:, None]
        pr = [(1.262, .0), (1.275, .02)]
        for i in range(5): r = 1.24 - i * .13; pr += [(r, .058), (r - .065, .040)]
        pr += [(.58, .052), (1e-5, .052)]; o = p.lathe(pr, rug, CLOTH, 40)
        n = 44   # the fringe
        for i in range(n): a = (i + .5) / n * TAU; d = Vector((cos(a), sin(a), 0)); s = Vector((-sin(a), cos(a), 0)) * .026; w = .03 * sin(i * 2.7); p.mesh([d * 1.255 - s + Vector((0, 0, .03)), d * 1.255 + s + Vector((0, 0, .03)), d * 1.305 + s * (1.3 + w) + Vector((0, 0, .006)), d * 1.305 - s * 1.3 + Vector((0, 0, .006))], [(0, 3, 2, 1)] , (C, 0xd8d2c4)[i % 2], CLOTH, None, False); p._out(p.parts[-1][0], (0, 0, 1))
        # coir: a stubby pile with a border, words, a worn spot where the feet go
        X, Y = .50, .30
        def coir(co, no): q = np.maximum(np.abs(co[:, 0]) / X, np.abs(co[:, 1]) / Y); n = fbm(co, 14); c = rgb(0x9a6830)[None] * (1 + .28 * n)[:, None]; e = (np.abs(np.minimum(X - np.abs(co[:, 0]), Y - np.abs(co[:, 1])) - .050) < .018); return np.where(e[:, None], rgb(C2)[None] * (1 + .2 * n)[:, None], c)
        nx, ny = 24, 14; vs = []; rn = random.Random(k)
        for j in range(ny + 1):
            for i in range(nx + 1): x, y = (i / nx * 2 - 1) * X, (j / ny * 2 - 1) * Y; ed = i in (0, nx) or j in (0, ny); vs.append((x * (1.0 if not ed else 1 + rn.uniform(-.004, .012)), y * (1.0 if not ed else 1 + rn.uniform(-.006, .016)), .052 if ed else .088 + rn.uniform(-.005, .005)))
        w = nx + 1; p.mesh(vs, [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(ny) for i in range(nx)], coir, CLOTH, None, True, .7)
        for t, y, h in ((words[0], -.090, .19), (words[1], .100, .150)): p.text(t, h, T((0, y, .0965)) @ rx(PI / 2), (0x0e2c14, 0x3a1a06)[k], CLOTH, 0, 1)
        # what stands beside it: her clogs, his wellingtons
        for s in (-1, 1):
            m = T((.74 + s * .085, .10 + (.03 if s > 0 else 0), .055)) @ rz(-s * .10 - .12); p.at(m)
            if k == 0:
                p.clay(lambda q: (q.ball(0, .055, .050, .062, .100, .046, seg=12), q.ball(0, -.055, .040, .054, .070, .036, seg=12), q.ball(0, .150, .070, .026, .045, .026)), 0xd84870, PLASTIC, 170, .018, 1); p.ball(0, -.050, .070, .038, .052, .012, 0x5a1c30, MATTE, 9, 4); p.ball(0, .085, .096, .017, .017, .008, 0xf0c838, PLASTIC, 6, 3)
                for i in range(5): a = i / 5 * TAU; p.ball(cos(a) * .026, .085 + sin(a) * .026, .093, .015, .015, .006, 0xe8e2d2, PLASTIC, 5, 3)
            else:
                p.clay(lambda q: (q.tube([(0, -.03, .28), (0, -.03, .12)], [.060, .054], 0, 0, 12), q.ball(0, .045, .050, .060, .105, .048, seg=12), q.ball(0, -.03, .060, .054, .056, .058)), 0x2a5a8a, PLASTIC, 190, .018, 1); p.lathe([(.060, .262), (.068, .266), (.068, .292), (.052, .294), (.045, .24), (1e-5, .235)], 0xd8d2c4, PLASTIC, 12, T((0, -.03, 0))); p.lathe([(.064, .0), (.066, .018), (.058, .020)], 0x1c1a22, MATTE, 12, T((0, .02, 0)) @ D(1, 1.95, 1))
            p.at()
        return p
    f.__name__ = "doormat%d" % k; return f


# ------------------------------------------------------------------ all of them, and how they stand together (joints as in cft-rogues.js)
SETS = dict(cone=(megacone, conelid, conearm(-1), conearm(1), coneleg), hedge=(megahedge, hedgelid, hedgeleg), bigcone=(bigcone,), wrap=(bubblewrap,), box=(hazbox(0), hazbox(1), hazbox(2)), lawn=(rentlawn,), mat=(doormat(0), doormat(1)))
MOST = {"s_megacone": 8700, "s_coneleg": 1050, "s_conelid": 800, "s_hedgeleg": 760, "s_bigcone": 3500}
DIST = {"s_megacone": .09, "s_megahedge": .12, "s_coneleg": .1, "s_hedgeleg": .1, "s_conearm0": .08, "s_conearm1": .08, "s_bigcone": .3, "s_rentlawn": .2, "s_doormat0": .1, "s_doormat1": .1, "s_hazbox0": .06, "s_hazbox1": .06, "s_hazbox2": .06}


def slim(o, most):
    """Collapse the smallest details, but never in eyes, teeth and lips (the wet things)."""
    if tris(o) <= most: return
    mk = o.data.attributes["_MK"].data; keep = {i for i in range(len(mk)) if round(mk[i].value) == WET}; k = sum(len(f.vertices) - 2 for f in o.data.polygons if f.vertices[0] in keep); n = tris(o)
    if k and k < most * .5:
        w = o.copy(); w.data = o.data.copy(); bpy.context.scene.collection.objects.link(w)
        for q, inv in ((o, False), (w, True)): bm = bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.index in keep) != inv], context="VERTS"); bm.to_mesh(q.data); bm.free()
        pm_slim(o, most - k); bpy.ops.object.select_all(action="DESELECT"); w.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    else: pm_slim(o, most)
    print("SLIM", o.name, n, "->", tris(o), "kept", k)


def stand(k, o):
    g = lambda n: o["s_" + n]
    if k == "cone": return [(g("megacone"), I4)] + [(g("conearm%d" % (s > 0)), T((s * .262, .03, .90))) for s in (-1, 1)] + [(g("coneleg"), T((s * .2, 0, .4)) @ rx(.15 * s)) for s in (-1, 1)]
    if k == "hedge": return [(g("megahedge"), I4)] + [(g("hedgeleg"), T((s * .26, 0, .3)) @ rx(.15 * s)) for s in (-1, 1)]
    if k == "box": return [(g("hazbox%d" % i), T(((i - 1) * .95, 0, 0))) for i in range(3)]
    if k == "mat": return [(g("doormat%d" % i), T(((i - .5) * 2.8, 0, 0)) @ rx(0)) for i in range(2)]
    return [(g({"bigcone": "bigcone", "wrap": "bubblewrap", "lawn": "rentlawn"}[k]), I4)]


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    bake(objs, DIST, {"s_hazbox%d" % i: .8 for i in range(3)}, low=.42)
    for o in objs:
        if o.name in MOST: slim(o, MOST[o.name])
    if not want: write(OUT, objs)
    else: [print("PIECE", o.name, tris(o)) for o in objs]
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        for k in want or SETS:
            s = stand(k, o); W, H, M = dict(cone=(1.7, 1.95, .88), hedge=(1.6, 1.95, .88), bigcone=(1.9, 2.3, 1.05), wrap=(1.3, 2.3, 1.05), box=(3.0, 1.1, .3), lawn=(3.2, 1.9, .5), mat=(6.0, 2.4, .1))[k]
            sheet(os.path.join(shots, k + ".png"), s, (0, 35, 90, 180) if k not in ("box", "lawn", "mat") else (0, 180) if k != "mat" else (0,), H, W, M, 560 if k not in ("box", "lawn", "mat") else 1100)
            if k in ("cone", "hedge"): sheet(os.path.join(shots, k + "-face.png"), s, (0, 40), .95, 1.05, 1.02, 900)
            if k == "cone": sheet(os.path.join(shots, "conelid.png"), s + [(o["s_conelid"], I4)], (0, 40), .7, .8, 1.05, 600)
            if k == "hedge": sheet(os.path.join(shots, "hedgelid.png"), s + [(o["s_hedgelid"], I4)], (0, 40), .7, .95, 1.05, 600)


if __name__ == "__main__": main()
