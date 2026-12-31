"""Villain models, row v5 (docs/dev/villain-models.md): Mr. Cuthbert Decimal, the Tax Man, his powers' things, and what four other bosses throw.

    python -I tools/slots.py blender tools/models_vil5.py -- [man things small] [--shots DIR]
        no names = all of them, writes theme/assets/mod-vil5.glb; names = only those, nothing written; --shots = sheets, quickly

s_tax_<n> takes the place of part('<n>') in theme/assets/cft-taxman.js (make): each piece hangs from its joint at 0, front +y (the game's -z).
All of his head is modelled in one place (HEAD: the middle of his skull at 0) and then moved to each part's joint (V.joint); the numbers of the
joints are the ones in make(): change both. The game's light is strong: white is 0xcfcabd here.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vil5_kit import *
import vil5_things as TH

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-vil5.glb")
SUIT, SUIT2, DARK, MINT, SKINC, HAIRC, HAIR2, VEST, RED = 0x3d2f68, 0x231a42, 0x1f173a, 0x7fd8b4, 0xd49a72, 0xd4541c, 0xf08034, 0x23876a, 0xc4182a
LEATH, LEATH2, WOODC, WOOD2, PAPERC = 0x8c4a22, 0x552a12, 0x8a5226, 0x5a3014, 0xd9d4c4
CACHE = {}


def cloth(c=SUIT, c2=SUIT2, z0=None, z1=None):
    def f(co, no):
        q = rgb(c)[None] * (1 + .10 * fbm(co, 4))[:, None]; q = mix(q, rgb(0x6a55a4)[None], ss(.35, 1, no[:, 2]) * .35)
        return mix(q, rgb(c2)[None], ss(z1, z0, co[:, 2]) * .6) if z0 is not None else q
    return f


# ================================================================== the head
EYES = {-1: (-.190, .30, .11, .148), 1: (.180, .30, .11, .108)}      # x, y, z, radius
MOUTH = T((0, .34, -.29)) @ rx(.1); TACHE = T((0, .42, -.15)); CHIN = T((0, .0, -.22)); JOWL = {s: T((s * .30, .12, -.14)) for s in (-1, 1)}; HAT = T((.03, -.02, .37))


def skin(co, no):
    """His complexion: high blood pressure on nose, cheeks, ears and jowls; a five o'clock shadow."""
    x, y, z = np.abs(co[:, 0]), co[:, 1], co[:, 2]; c = rgb(SKINC)[None] * (1 + .06 * fbm(co, 4))[:, None]
    c = mix(c, rgb(0xb98a78)[None], .45 * ss(-.24, -.40, z) * ss(.0, .2, y))
    for a, b, d, r, t in ((.27, .33, -.09, .15, .75), (0, .52, -.05, .15, .9), (.45, -.02, .0, .14, .55), (.33, .24, -.36, .16, .5)): e = np.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2) / r; c = mix(c, rgb(0xd8583e)[None], t * ss(1, .2, e))
    for s in (-1, 1): e = np.hypot(co[:, 0] - EYES[s][0], z - EYES[s][2] + .02) / (EYES[s][3] * 1.5); c = mix(c, rgb(0xa8687a)[None], .55 * ss(1.0, .75, e) * (y > .1))
    return c


def headclay(p, hollow):
    def f(q):
        q.ball(0, -.03, .13, .335, .345, .33, seg=20, rings=12); q.ball(0, .0, -.14, .40, .34, .29, seg=20, rings=12); q.ball(0, .14, -.34, .24, .215, .165, seg=16, rings=10); q.ball(0, .24, -.25, .22, .155, .15, seg=16, rings=10)
        for s in (-1, 1):
            q.ball(s * .245, .20, -.095, .155, .15, .125, seg=14, rings=9); q.ball(s * .17, .20, .265, .15, .10, .06, seg=12)
            q.ball(s * .075, .415, -.065, .058, .07, .048, seg=10)
            q.ball(s * .440, -.055, .005, .042, .115, .155, seg=14, rot=rz(s * .75)); q.ball(s * .405, .0, -.125, .045, .055, .055)
        q.tube([(0, .29, .20), (0, .365, .09), (0, .43, -.01)], [.045, .055, .075], 0, 0, 10); q.ball(0, .455, -.062, .108, .095, .088, seg=16, rings=10)
        q.tube([(-.2, .23, -.42), (0, .30, -.44), (.2, .23, -.42)], [.05, .06, .05], 0, 0, 8)
    def lines(co, no):
        x, y, z = np.abs(co[:, 0]), co[:, 1], co[:, 2]; d = np.zeros(len(co))
        for s in (-1, 1):
            ex, ey, ez, er = EYES[s]; e = np.hypot(co[:, 0] - ex, z - ez) / er; d += (y > .1) * (-.05 * ss(1.15, .7, e) + .014 * ss(1.12, 1.28, e) * ss(1.6, 1.35, e) * ss(.05, -.05, z - ez))   # sockets, and the bags under them
        d += -.022 * ss(.055, .02, np.abs(np.hypot((y + .03) * 1.35, z - .005) - .085)) * ss(.40, .43, x)                                                                     # the ear's hollow
        for zz in (.30, .345): d += -.010 * ss(.016, .0, np.abs(z - zz - .02 * np.cos(co[:, 0] * 9))) * (y > .1) * ss(.26, .2, x)                                              # he frowns
        for s in (-1, 1): d += -.016 * ss(.022, .0, np.abs(x - .155 - (-.08 - z) * .55)) * (y > .2) * ss(-.02, -.08, z) * ss(-.27, -.2, z)                                      # from the nose to the mouth
        if hollow: e = np.hypot(co[:, 0] / .150, (z + .325) / .072); d += -.16 * ss(1.0, .45, e) * (y > .1)
        return d
    return p.clay(f, skin, SKIN, 1900, .019, 3, lines)


def face():
    """(the face without its mouth, the face with the hollow behind it) as skins."""
    if "face" not in CACHE:
        r = []
        for h in (0, 1): q = V("ref"); r.append(Skin(headclay(q, h))); [bpy.data.objects.remove(o) for o, _, _ in q.parts]
        CACHE["face"] = r
    return CACHE["face"]


def hair(co, no): return mix(rgb(HAIRC)[None], rgb(HAIR2)[None], ss(-.1, .35, fbm(co * np.array([1, 1, 2.5]), 9)) * .8)


def head():
    p = V("s_tax_head"); headclay(p, True); hs, hh = face()
    # ginger tufts over the ears, and a fringe round the back
    def tufts(q):
        for s in (-1, 1):
            for a, b, c, r in (((.33, -.02, .16), (.44, -.02, .22), (.50, .03, .30), .075), ((.35, -.07, .10), (.47, -.10, .14), (.535, -.10, .20), .075), ((.33, -.14, .08), (.44, -.21, .09), (.49, -.24, .13), .08), ((.31, .06, .20), (.40, .08, .26), (.43, .12, .33), .05)):
                q.worm([(s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), (s * c[0], c[1], c[2])], [r, r * .92, r * .30], 4)
        q.tube([(sin(a) * .335, cos(a) * .355 - .03, .07 - .03 * cos(a * 2)) for a in [PI * .58 + i * PI * .84 / 8 for i in range(9)]], [.06] + [.075] * 7 + [.06], 0, 0, 8)
        q.tube([(sin(a) * .335, cos(a) * .345 - .03, -.03) for a in [PI * .64 + i * PI * .72 / 8 for i in range(9)]], [.03] + [.055] * 7 + [.03], 0, 0, 8)
    p.clay(tufts, hair, HAIR, 560, .024, 2, lambda co, no: .010 * np.sin((co[:, 2] * 1.2 + np.arctan2(co[:, 0], co[:, 1]) * .35 - np.abs(co[:, 0]) * .8) * 55))
    # the glasses: one big, one small, both brass, bent at the bridge
    for s in (-1, 1):
        ex, ey, ez, er = EYES[s]; R = er * 1.20; y = ey + er * (1.16 if s < 0 else 1.08); m = T((ex, y, ez)) @ rz(-s * .10) @ rx(-PI / 2); p.ring(R, .017, BRASS, METAL, 24, 4, m); p.firm.append(p.parts[-1][0]); a = Vector((ex + s * R * .99, y - s * 0 - .02, ez + .015))
        p.stud(Skin(p.parts[-1][0]), a, .024, .02, GOLD, METAL, 6); p.rope([a, (s * .372, .20, .115), (s * .405, .02, .105), (s * .42, -.07, .07)], .011, BRASS, METAL, 5, 2)
    p.rope([(EYES[-1][0] + .176, .462, .125), (.01, .478, .158), (EYES[1][0] - .128, .412, .125)], .015, BRASS, METAL, 5, 2)
    c, n = hs.front(.30, -.02); p.ball(*(c), .022, .014, .022, 0x7c4030, SKIN, 7, 4)      # a wart with an opinion
    return p


def eye(s):
    def f():
        p = V("s_tax_eye%d" % s); r = EYES[s][3]
        p.lathe([(max(1e-5, r * sin(a)), r * cos(a)) for a in (2.0, 1.65, 1.3, .95, .6, .3, 0)], lambda co, no: mix(rgb(0xe4ded0)[None] + 0 * co, rgb(0xd88078)[None], ss(.55, .0, no[:, 1]) * .55), WET, 16, rx(-PI / 2))
        on = Skin(p.parts[0][0])
        for i in range(2): a = 2.7 + i * 3.3; p.vein(on, (cos(a) * r * .93, r * .35, sin(a) * r * .93), (-cos(a), .6, -sin(a)), r * .45, r * .035, 0xc04a48, WET, i, 4, .0015)
        p.lathe([(r * 1.02, .06 * r), (r * 1.12, .03 * r), (r * 1.13, -.10 * r)] + [(1.10 * r * cos(a), -1.10 * r * sin(a)) for a in (.4, .85)] + [(1e-5, -r * 1.1)], 0xd08c78, SKIN, 16, ry(-s * .10) @ rx(-.66))
        return p
    return f


def pupil(s):
    def f():
        p = V("s_tax_pupil%d" % s); r = EYES[s][3]; p.at(D(r)); y = Vector((0, 1, 0)); p.cap_(.60, 1.008, y, 0x1b4d3c, WET, 14, 1); p.cap_(.545, 1.022, y, lambda co, no: mix(rgb(0x2f9a72)[None] + 0 * co, rgb(0xa8d860)[None], ss(.42 * r, .20 * r, np.hypot(co[:, 0], co[:, 2]))), WET, 14, 2)
        p.cap_(.27 if s < 0 else .22, 1.045, y, 0x100c18, WET, 12, 1)
        for d, a in (((-.26, 1, .28), .13), ((.22, 1, -.22), .065)): p.cap_(a, 1.06, Vector(d).normalized(), 0xffffff, WET, 7, 1)
        return p
    return f


def lid(s):
    def f():   # half a shell over the eye; the code turns it: 0 = down to the middle, up = open
        p = V("s_tax_lid%d" % s); r = EYES[s][3]; col = lambda co, no: mix(rgb(0xc98a78)[None] + 0 * co, rgb(0xa06078)[None], ss(.2 * r, 1.1 * r, co[:, 2]) * .6)
        p.lathe([(r * 1.03, -.04 * r), (r * 1.13, -.07 * r), (r * 1.19, 0), (r * 1.17, .12 * r)] + [(1.16 * r * cos(a), 1.16 * r * sin(a)) for a in (.5, 1.0)] + [(1e-5, 1.16 * r)], col, SKIN, 14)
        p.rope([(cos(a) * r * 1.155, sin(a) * r * 1.155, -.045 * r) for a in [PI * (.10 + .8 * i / 6) for i in range(7)]], [r * .02, r * .06, r * .06, r * .02], 0x7a2c18, HAIR, 3, 2); return p
    return f


def brow(s):
    def f():
        p = V("s_tax_brow%d" % s); w = 1 if s < 0 else .86      # local: over the eye, on the bone; the code lifts and turns it
        def g(q):
            q.worm([(-s * .145 * w, .01, -.030), (-s * .08 * w, .03, .0), (s * .02 * w, .025, .022), (s * .11 * w, -.02, .012), (s * .185 * w, -.075, -.030)], [.036, .054, .052, .040, .018], 3)
            for x, z, l in ((-.10, .02, .05), (-.01, .045, .045), (.08, .035, .04)): q.worm([(s * x * w, .03, z), (s * (x + .03) * w, .04, z + l * .6), (s * (x + .065) * w, .03, z + l * .8)], [.030, .024, .014], 3)
        p.clay(g, hair, HAIR, 230, .016, 2, lambda co, no: .006 * np.sin((s * co[:, 0] - co[:, 2] * .9) * 80)); return p
    return f


def tache():
    p = V("s_tax_tache"); p.joint = TACHE; hs, _ = face()
    def f(q):
        for s in (-1, 1):
            P = []
            for x, z, o in ((0, -.150, .035), (.075, -.172, .045), (.17, -.205, .040), (.27, -.205, .035), (.355, -.150, .05), (.395, -.075, .075), (.37, -.015, .10), (.325, -.02, .10), (.32, -.055, .085)):
                c, _ = hs.front(min(x, .30), max(z, -.2)); P.append((s * x, c.y + o - (max(0, x - .30) * .9), z))
            q.worm(P, [.048, .072, .070, .054, .042, .034, .029, .025, .018], 4)
    p.clay(f, hair, HAIR, 600, .0155, 3, lambda co, no: .007 * np.sin((co[:, 2] + .45 * np.abs(co[:, 0])) * 70) * ss(.0, .04, np.abs(co[:, 0])) - .02 * ss(.018, 0, np.abs(co[:, 0]))); return p


def jowl(s):
    def f():
        p = V("s_tax_jowl%d" % s); p.joint = JOWL[s]
        def g(q): q.worm([(s * .28, .13, -.10), (s * .305, .14, -.20), (s * .310, .14, -.31), (s * .285, .15, -.39), (s * .25, .16, -.42)], [.085, .115, .138, .115, .085], 3, (1, 1.12, 1), 14)
        p.clay(g, skin, SKIN, 200, .025, 3, lambda co, no: -.010 * ss(.02, 0, np.abs(co[:, 2] + .37 + .25 * (.30 - np.abs(co[:, 0])))) * ss(.12, .2, co[:, 1])); return p
    return f


def chin():
    p = V("s_tax_chin"); p.joint = CHIN
    def g(q): q.ball(0, .285, -.480, .115, .095, .078, seg=16, rings=10); q.ball(0, .11, -.50, .27, .19, .10, seg=18, rings=10); q.ball(0, .09, -.565, .21, .19, .075, seg=16)
    p.clay(g, skin, SKIN, 210, .023, 2, lambda co, no: -.016 * ss(.022, 0, np.abs(co[:, 0])) * ss(.30, .36, co[:, 1])); return p


LIP = 0xb8483e


def mouth(p, w, up, lo, ru, rl, n=20):
    """Lips round an opening, the dark behind them; gives back a function (t, z) -> place and normal on the face."""
    hs, hh = face(); E = [];
    for i in range(n): a = i / n * TAU; t = cos(a); E.append((t * w, up(t) if sin(a) >= 0 else lo(t), sin(a)))
    P = [hs.front(x, z) for x, z, _ in E]; p.loop([c + no * .008 for c, no in P], [mixf(rl, ru, .5 + .5 * a) * (.55 + .45 * (1 - abs(x / w) ** 3)) for x, z, a in E], mottle(LIP, .1, 9), SKIN, 4)
    cx, cz = 0, sum(z for _, z, _ in E) / n; vs = []; R = (1, .75, .45)
    for r in R: vs += [(lambda c, no: c + Vector((0, .004 + .022 * (1 - r), 0)))(*hh.front(cx + (x - cx) * r, cz + (z - cz) * r)) for x, z, _ in E]
    c, _ = hh.front(cx, cz); vs.append(c + Vector((0, .024, 0))); m = len(R); o = p.mesh(vs, [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(m - 1) for i in range(n)] + [((m - 1) * n + i, (m - 1) * n + (i + 1) % n, len(vs) - 1) for i in range(n)], lambda co, no: mix(rgb(0x5a1018)[None] + 0 * co, rgb(0x24060c)[None], ss(.38, .27, co[:, 1])), WET); p._out(o, (0, 1, 0))
    return hs


def mixf(a, b, t): return a + (b - a) * t


def teeth(p, hs, w, edge, n, h, up, gold=None, sz=.92, back=.016):
    """A row along edge(t); up = 1: they hang from it, -1: they stand on it."""
    for i in range(n):
        t = (i + .5) / n * 2 - 1; t *= .90; x = t * w; z = edge(t); c, no = hs.front(x, z); a = math.atan2(no.x, no.y); hh = h(t) if callable(h) else h; d = (edge(t + .05) - edge(t - .05)) / (.1 * w)
        p.tooth(T(c + Vector((0, -back, 0))) @ rz(-a) @ ry(-math.atan(d) * .7) @ (I4 if up > 0 else ry(PI)), 2 * w * .90 / n * sz / max(.6, cos(a)), hh, .024, GOLD if i == gold else mottle(0xe6ddc2, .06, 12), METAL if i == gold else WET)


def grin():
    p = V("s_tax_grin"); p.joint = MOUTH; w = .205; up = lambda t: -.268 + .052 * t * t; lo = lambda t: -.395 + .179 * abs(t) ** 2.3
    hs = mouth(p, w, up, lo, .014, .026); teeth(p, hs, w * .97, lambda t: up(t) + .004, 8, lambda t: .070 - .040 * t * t, 1, 5); teeth(p, hs, w * .80, lambda t: lo(t) - .002, 7, lambda t: .052 - .025 * t * t, -1, None); return p


def shout():
    p = V("s_tax_shout"); p.joint = MOUTH; w = .155; up = lambda t: -.330 + .095 * math.sqrt(max(0, 1 - t * t)); lo = lambda t: -.330 - .128 * math.sqrt(max(0, 1 - t * t))
    hs = mouth(p, w, up, lo, .020, .030); teeth(p, hs, w * .88, lambda t: up(t * .88) + .004, 6, lambda t: .062 - .022 * t * t, 1, 4); teeth(p, hs, w * .66, lambda t: lo(t * .66) - .002, 5, .034, -1)
    c, _ = hs.front(0, -.41); y = c.y - .035
    def g(q): q.ball(0, y - .02, -.425, .092, .06, .042, seg=12); q.ball(.0, y + .015, -.408, .070, .045, .036, seg=12)
    p.clay(g, lambda co, no: mix(rgb(0xd0505c)[None] + 0 * co, rgb(0x8a2434)[None], ss(.012, 0, np.abs(co[:, 0]))), WET, 130, .013, 2, lambda co, no: -.008 * ss(.018, 0, np.abs(co[:, 0]))); return p


def sad():
    p = V("s_tax_sad"); p.joint = MOUTH; hs, _ = face(); n, R = 20, (1, .82, .55, .28); vs = []
    for r in R:
        for i in range(n): a = i / n * TAU; c, no = hs.front(cos(a) * .195 * r, -.325 + sin(a) * .100 * r); vs.append(c + no * (.002 + .014 * (1 - r * r) ** 1.5 if r < 1 else -.004))
    c, no = hs.front(0, -.325); vs.append(c + no * .016); m = len(R); o = p.mesh(vs, [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(m - 1) for i in range(n)] + [((m - 1) * n + i, (m - 1) * n + (i + 1) % n, len(vs) - 1) for i in range(n)], skin, SKIN); p._out(o, (0, 1, 0))
    F = lambda x: -.292 - 2.6 * x * x + .006 * math.sin(x * 55); on = lambda x, z, o: hs.front(x, z)[0] + Vector((0, o, 0))
    p.rope([on(x, F(x), .024) for x in (-.135, -.10, -.05, 0, .05, .10, .135)], [.006, .014, .016, .016, .016, .014, .006], mottle(LIP, .1, 9), SKIN, 6, 2); p.rope([on(x, F(x) - .016, .024) for x in (-.135, -.10, -.05, 0, .05, .10, .135)], .008, 0x3a0a12, WET, 4, 2)
    p.rope([on(x, F(x) - .040 + abs(x) * .16, .032) for x in (-.13, -.08, -.03, .03, .08, .13)], [.008, .024, .030, .030, .024, .008], mottle(0xc8584c, .1, 9), SKIN, 7, 2)
    a = on(.095, F(.095) - .01, .035)      # his tongue has given up
    def g(q): q.tube([a, a + Vector((.012, .035, -.03)), a + Vector((.02, .035, -.085)), a + Vector((.022, .02, -.125))], [.028, .036, .040, .026], 0, 0, 10)
    p.clay(g, 0xd0505c, WET, 110, .013, 2, lambda co, no: -.010 * ss(.012, 0, np.abs(co[:, 0] - a.x - .018))); m = T(on(-.055, F(-.055) - .022, .040)) @ ry(PI); p.tooth(m, .034, .036, .016, GOLD, METAL); return p


def hat():
    p = V("s_tax_hat"); FELT = 0x231a40
    felt = lambda co, no: mix(rgb(FELT)[None] * (1 + .12 * fbm(co, 5))[:, None], rgb(0x5a4a8c)[None], ss(.5, 1, no[:, 2]) * .35)
    cr = p.lathe([(.318, .02), (.326, .10), (.323, .19), (.305, .27), (.262, .333), (.195, .368), (.10, .384), (1e-5, .386)], felt, CLOTH, 26)
    for v in cr.data.vertices: v.co.z -= .034 * float(ss(.17, .0, math.hypot(v.co.x + .03, v.co.y / 1.9))) * float(ss(.25, .32, v.co.z)); v.co.y -= .022 * float(ss(.11, .0, math.hypot(v.co.x - .20, v.co.z - .24))) * (v.co.y > 0)
    p.firm.append(cr); p.lathe([(.322, .016), (.20, .075), (1e-5, .09)], 0x2a1420, CLOTH, 14); p.firm.append(p.parts[-1][0])      # the lining: no sky between hat and head
    # the brim curls up at the sides; its edge is bound with ribbon
    n = 26; prof = [(.300, .012), (.345, -.004), (.385, .004), (.412, .030), (.405, .050), (.380, .030), (.345, .020), (.300, .034)]
    def pt(i, r, z): a = i / n * TAU; s = abs(sin(a)); return (sin(a) * r * .985, cos(a) * r * 1.02, z + ss(.30, .41, np.array(r)) * (.050 * s ** 2 - .030 * (1 - s)))
    m = len(prof); p.mesh([pt(i, r, z) for i in range(n) for r, z in prof], [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)], felt, CLOTH, None, True, None, True); p.firm.append(p.parts[-1][0])
    p.loop([pt(i, .409, .040) for i in range(n)], .021, 0x55458c, CLOTH, 5, (0, 0, 1)); p.firm.append(p.parts[-1][0])
    p.lathe([(.318, .028), (.336, .032), (.337, .105), (.322, .112)], mottle(RED, .12, 5), CLOTH, 22); on = Skin(p.parts[-1][0]); p.firm.append(p.parts[-1][0])
    m = T((-.337 * sin(1.15), .337 * cos(1.15), .07)) @ rz(1.15)      # the bow at the side
    for s in (-1, 1): p.patch(Skin(p.parts[0][0]), [m @ Vector((s * x, .1, z)) for x, z in ((.0, .018), (.085, .055), (.10, 0), (.085, -.055), (0, -.018))], mottle(RED, .15, 9), CLOTH, .036, None, (1, .6), .008, .012)
    p.box(.036, .03, .05, 0, 0, 0, 0x8a0e1c, CLOTH, .008, m @ T((0, .030, 0)))
    # last year's receipt, tucked into the ribbon
    m = T((.337 * sin(.52), .337 * cos(.52) + .006, .06)) @ rz(-.52) @ rx(.10) @ ry(-.20); p.cloth(2, 5, lambda u, v: ((u - .5) * .165, .012 + .018 * math.sin(v * 5) * v, v * .27 - .03), PAPERC, CLOTH, .006, m)
    for z, w in ((.215, .10), (.185, .12), (.160, .09)): p.poly([(-w / 2, z), (w / 2, z), (w / 2, z + .010), (-w / 2, z + .010)], .002, m @ T((0, .030, 0)), 0x6a6480, CLOTH, False)
    p.text("50%", .075, m @ T((0, .034, .115)), RED, CLOTH, 0, 1); return p


# ================================================================== the body
TAIL = {s: T((s * .19, -.32, -.02)) for s in (-1, 1)}; CHAIN = T((.115, .53, .42)); WATCH = T((.275, .43, .335))
W0 = lambda z: np.interp(z, [-.15, .0, .3, .6, .85, 1.05, 1.2], [.355, .36, .335, .26, .19, .15, .13])


def coatclay(p, open_=True):
    def f(q):
        q.lathe([(1e-5, -.13), (.41, -.13), (.455, -.08), (.468, .05), (.462, .22), (.448, .42), (.475, .68), (.525, .92), (.50, 1.08), (.37, 1.20), (.2, 1.28), (1e-5, 1.29)], 0, 0, 40, D(1, .80, 1)); q.ball(0, .075, .27, .455, .365, .36, seg=24, rings=14)
        for s in (-1, 1): q.ball(s * .465, 0, 1.05, .215, .215, .175, seg=16, rings=10)
    def cut(co, no):
        x, z = np.abs(co[:, 0]), co[:, 2]; a = np.arctan2(co[:, 0], co[:, 1]); o = ss(.045, -.01, x - W0(z)) * (co[:, 1] > .1) * open_
        return -.12 * o + (1 - o) * (.012 * np.sin(a * 11 + z * 5) * ss(.25, -.05, z) - .016 * ss(.05, 0, np.abs(z - .47 - .05 * np.cos(a * 2))) + .012 * ss(.36, .5, x) * ss(.7, .85, z) * ss(1.1, .95, z) * np.sin((z + x) * 46) - .012 * ss(.02, 0, x) * (co[:, 1] < 0) * ss(.0, .1, z) * ss(1.1, 1.0, z))
    return p.clay(f, cloth(z0=-.1, z1=.35), CLOTH, 1250, .032, 2, cut)


def torso():
    p = V("s_tax_torso"); on = Skin(coatclay(p)); q0 = V("ref"); on0 = Skin(coatclay(q0, False)); bpy.data.objects.remove(q0.parts[0][0])
    # shirt, and the waistcoat that has seen many expense lunches
    p.clay(lambda q: (q.ball(0, .075, .90, .235, .275, .34, seg=16, rings=10), q.lathe([(1e-5, 1.1), (.165, 1.1), (.15, 1.5), (1e-5, 1.5)], 0, 0, 14)), mottle(WHITE, .05, 5), CLOTH, 200, .04, 2)
    vee = lambda x, z: x - np.maximum(0, z - .60) * .50
    def vest(q): q.ball(0, .125, .29, .405, .455, .41, seg=22, rings=14); q.ball(0, .10, .72, .30, .285, .33, seg=18, rings=12); q.ball(0, .08, .02, .34, .31, .16, seg=16)
    def vcol(co, no): c = rgb(VEST)[None] * (1 + .10 * fbm(co, 5) + .10 * np.sign(np.sin(co[:, 0] * 46) * np.sin(co[:, 2] * 46)))[:, None]; return mix(c, rgb(0x124a3c)[None], ss(.12, -.08, co[:, 2]) * .6)
    q0 = V("ref"); von0 = Skin(q0.clay(vest, VEST, CLOTH, 640, .030, 2)); bpy.data.objects.remove(q0.parts[0][0])
    ve = p.clay(vest, vcol, CLOTH, 640, .030, 2, lambda co, no: -.075 * ss(.02, -.02, vee(np.abs(co[:, 0]), co[:, 2])) * (co[:, 2] > .60) * (co[:, 1] > 0) - .012 * ss(.014, 0, np.abs(co[:, 0] + .045)) * (co[:, 1] > .1) * ss(.56, .50, co[:, 2]) + .007 * np.sin(co[:, 2] * 60 + np.abs(co[:, 0]) * 22) * ss(.22, .08, np.abs(co[:, 0])) * ss(.55, .4, co[:, 2])); von = Skin(ve)
    for s in (-1, 1): p.rope([von0.front(s * (.004 + max(0, z - .60) * .50), z)[0] + Vector((0, -.004, 0)) for z in (.585, .68, .78, .87, .93)], .012, 0x155c48, CLOTH, 5, 2)
    for i, z in enumerate((.58, .455, .335, .10)):      # one button could not take it any more
        c, no = von.front(-.01, z); m = T(c) @ aim(no); p.lathe([(.036, -.01), (.036, .010), (.026, .020), (1e-5, .016)], GOLD, METAL, 9, m)
        for q in (-1, 1): p.stripe(von, [von.front(-.01 + q * .035, z)[0], von.front(-.01 + q * .075, z + .012)[0], von.front(-.01 + q * .12, z + .006)[0]], .007, 0x0f4032, CLOTH)
    P = [von.front(-.01 + x, .215 + z)[0] for x, z in ((0, .058), (.030, .02), (.034, -.01), (0, -.058), (-.034, -.012), (-.030, .02))]; p.patch(von, P, WHITE, CLOTH, .016, None, (1,), .004); c, no = von.front(-.01, .215); p.tube([c + no * .006, c + no * .03 + Vector((.012, 0, -.015)), c + no * .028 + Vector((.018, 0, -.045))], .0035, GOLD2, CLOTH, 3)
    # the tie, tucked in, with a pin
    sh = Skin(p.parts[1][0]); T1 = [sh.front(x, z)[0] + Vector((0, .0, 0)) for x, z in ((-.030, 1.10), (.030, 1.10), (.062, .80), (.0, .66), (-.062, .80))]; p.patch(sh, T1, mottle(RED, .14, 7), CLOTH, .030, (0, -1, 0), (1, .7), -.01, .010); c, _ = sh.front(0, 1.13)
    p.soft(.10, .07, .075, .022, mottle(0xa81022, .1, 9), CLOTH, T(c + Vector((0, .018, 0))) @ rx(-.2), warp=lambda v: (v.x * (1 + v.z * 5), v.y, v.z)); c, _ = sh.front(0, .86); p.text("%", .085, T(c + Vector((0, .047, 0))) @ rx(.16), GOLD, METAL, .004, 1)
    for s in (-1, 1): p.patch(sh, [sh.front(s * x, z)[0] for x, z in ((.02, 1.20), (.13, 1.20), (.16, 1.09), (.055, 1.08))], WHITE, CLOTH, .040, None, (1, .6))
    # lapels: satin, peaked, with a notch; one sheet from the collar to the waist
    satin = mottle(0x2a1f50, .16, 6); Z = [1.235, 1.16, 1.105, 1.075, 1.045, .95, .84, .70, .54, .38, .24]; IN = [.10, .125, .135, .14, .145, .165, .19, .225, .27, .315, .345]; OUT = [.20, .30, .335, .275, .455, .43, .405, .385, .37, .368, .358]
    for s in (-1, 1):
        def lap(u, v, s=s): i = int(round(v * 10)); x = IN[i] + (OUT[i] - IN[i]) * u; c = on0.front(s * x, min(Z[i], 1.16))[0]; return Vector((s * x, c.y + .020 + .022 * sin(PI * min(1, u * 1.25)) - max(0, Z[i] - 1.16) * 1.4, Z[i] - (.02 * u if i == 4 else 0) + (.035 * u if i == 4 else 0)))
        p.cloth(3, 10, lap, lambda co, no: mix(rgb(0x2a1f50)[None] * (1 + .16 * fbm(co, 6))[:, None], rgb(SUIT)[None], ss(1.06, 1.075, co[:, 2])), CLOTH, .020)
        F = lambda x, z, s=s: Vector((s * x, on0.front(s * x, z)[0].y, z)); p.stitches(FLATY(on0, .030), [F(.40, .95), F(.372, .84), F(.348, .70), F(.33, .54)], 10, .022, .006, 0x8a78c8, CLOTH, .0)
        # hip pockets: too full
        A = lambda a, z, s=s: on0.round(s * a, z)[0]
        p.cloth(2, 3, lambda u, v, s=s: A(.92 + u * .22, .12) + Vector((s * (.012 + .03 * v), .018 + .02 * math.sin(v * 4 + s), .03 + v * .16)), PAPERC if s > 0 else 0xc8b4c8, CLOTH, .006)
        p.patch(on0, [A(.80, .185), A(1.24, .185), A(1.23, .10), A(1.02, .085), A(.81, .10)], cloth(SUIT2), CLOTH, .034, None, (1, .75))
    # breast pocket left: pens. right: the silk square
    A = lambda x, z: on0.front(x, z)[0]
    for x0 in (.415, -.415): p.patch(on0, [A(x0 - .05, .66), A(x0 + .052, .68), A(x0 + .052, .625), A(x0 - .05, .605)], cloth(SUIT2), CLOTH, .034, None, (1, .8))
    for i, c in enumerate((RED, 0x2b6cb0, 0xe0a126)): b, no = on0.front(.382 + i * .034, .66); d = b + no * .022; p.lathe([(.013, -.02), (.013, .095), (.010, .108), (1e-5, .112)], c, PLASTIC, 7, T(d) @ rx(-.06)); p.tube([d + no * .016 + Vector((0, 0, .10)), d + no * .018 + Vector((0, 0, .03))], .005, GOLD, METAL, 3)
    for i, (x, h, w) in enumerate(((-.372, .10, .036), (-.452, .095, .036), (-.412, .15, .042))): b, no = on0.front(x, .655); m = T(b + no * (.012 + .010 * (i == 2))) @ rz(-(i - .5) * .1) @ ry((-.25, .25, 0)[i]); p.cloth(2, 3, lambda u, v: ((u - .5) * 2 * w * (1.1 - v) , .014 * (1 - abs(u - .5) * 2) + .01 * v, v * h - .012), mottle(MINT, .12, 14), CLOTH, .007, m)
    # pinstripes, round the back too
    for i in range(24):
        a = -PI + (i + .5) / 24 * TAU
        if abs(a) < .80: continue
        top = 1.0 if abs(a) > 2.0 else .84 if abs(a) > 1.2 else .56; z0 = .22 if .82 < abs(a) < 1.26 else -.10; n = 9 if top > .9 else 7; p.stripe(on, [on.round(a, z0 + (top - z0) * j / n)[0] for j in range(n + 1)], .012, MINT, CLOTH, .007)
    for s in (-1, 1): c, no = on.round(PI - s * .22, .02); p.lathe([(.038, -.01), (.038, .012), (.022, .024), (1e-5, .024)], GOLD, METAL, 9, T(c) @ aim(no))
    # all your receipts, twice round his neck
    def band(a, i): R = .245 + .018 * math.sin(a * 3 + i); return Vector((sin(a) * R * 1.0, cos(a) * R * 1.12, 1.335 + i * .075 + (.045 if i else -.035) * cos(a + i * 2.4)))
    for i in range(2):
        n = 22; vs = []
        for j in range(n):
            a = j / n * TAU; c = band(a, i); o = Vector((sin(a), cos(a), 0))
            for u, v in ((-.055, -.012), (-.060, .020), (.0, .042), (.060, .020), (.055, -.012)): vs.append(c + Vector((0, 0, u)) + o * v)
        r = p.mesh(vs, [(j * 5 + q, (j + 1) % n * 5 + q, (j + 1) % n * 5 + q + 1, j * 5 + q + 1) for j in range(n) for q in range(4)], mottle(PAPERC, .06, 7), CLOTH, None, True, None, True); rn = Skin(r)
        for u in (-.030, .030): p.stripe(rn, [rn.near(band(-1.3 + j * .26, i) + Vector((sin(-1.3 + j * .26) * .08, cos(-1.3 + j * .26) * .08, u)))[0] for j in range(11)], .010, 0x7a7490 if u < 0 else 0xb04450, CLOTH)
    m = T((-.17, .30, 1.30)) @ rz(.45) @ ry(.12)
    p.cloth(2, 6, lambda u, v: ((u - .5) * .15, .05 + .03 * math.sin(v * 4.2), -v * .33 + (.018 if abs(u - .5) < .1 else 0) * (v > .9)), mottle(PAPERC, .06, 7), CLOTH, .007, m)
    for i in range(4): v = .25 + i * .17; p.poly([(-.055, 0), (.055 - .02 * (i % 2), 0), (.055 - .02 * (i % 2), .010), (-.055, .010)], .002, m @ T((0, .058 + .03 * math.sin(v * 4.2), -v * .33)), 0x7a7490 if i < 3 else RED, CLOTH, False)
    return p


def tail(s):
    def f():
        p = V("s_tax_tail%d" % s); p.joint = TAIL[s]
        def g(u, v): x = .015 + u * (.36 - .06 * v); y = -.80 * math.sqrt(max(0, .475 ** 2 - x * x)) - .012 - .10 * v ** 1.3 - .022 * math.sin(u * 10) * v; return Vector((s * x, y, .02 - v * (.70 - .16 * u ** 1.5)))
        c = p.cloth(5, 5, g, cloth(z0=-.7, z1=-.2), CLOTH, .024); on = Skin(c)
        for u in (.2, .5, .8): p.stripe(on, [g(u, .04 + v / 5 * .92) - Vector((0, .05, 0)) for v in range(6)], .012, MINT, CLOTH, .006)
        p.tube([g(0, v / 5) for v in range(6)] + [g(u / 5, 1) for u in range(1, 6)] + [g(1, 1 - v / 3) for v in range(1, 3)], .013, MINT, CLOTH, 3); return p
    return f


def chain():
    p = V("s_tax_chain"); p.joint = CHAIN; a, b = Vector((-.01, .582, .42)), Vector((.262, .460, .385)); q = [a, a.lerp(b, .25) + Vector((0, .025, -.075)), a.lerp(b, .55) + Vector((0, .035, -.105)), a.lerp(b, .82) + Vector((0, .02, -.07)), b]
    p.chain(q, .0225, GOLD, METAL, 9, .30, 6); p.ring(.026, .008, GOLD, METAL, 7, 3, T(a) @ rx(PI / 2)); return p


def watch():
    p = V("s_tax_watch"); p.joint = WATCH; m = T((.275, .470, .245)) @ rz(-.35) @ rx(-PI / 2)
    p.chain([(.275, .445, .345), (.275, .463, .325), (.275, .470, .305)], .013, GOLD, METAL, 2, .36, 5); p.lathe([(1e-5, -.022), (.040, -.022), (.060, -.010), (.064, .004), (.058, .016), (.048, .017), (.047, .011), (1e-5, .012)], GOLD, METAL, 14, m); p.lathe([(.047, .012), (1e-5, .013)], WHITE, PLASTIC, 14, m)
    for a, l in ((.0, .036), (1.9, .026)): p.poly([(-.0035, 0), (.0035, 0), (.0, l)], .002, m @ rx(PI / 2) @ T((0, .016, 0)) @ ry(a), INK, PLASTIC, False)
    p.lathe([(.010, 0), (.013, .008), (.010, .018), (1e-5, .018)], GOLD, METAL, 7, m @ rx(PI / 2) @ T((0, 0, .062))); return p


# ================================================================== arms and legs
def sleeve(p, c, r0, r1, L, n, bend=.02, top=True):
    def f(q):
        if top: q.ball(0, 0, 0, r0 * 1.06, r0 * 1.06, r0, seg=16, rings=10)
        else: q.ball(0, .0, 0, r0, r0, r0, seg=14, rings=9)
        q.tube([(0, 0, 0), (0, -.008, -L * .3), (0, -.008, -L * .55), (0, bend * .5, -L * .8), (0, bend, -L)], [r0, r0 * .95, (r0 + r1) / 2, r1, r1 * 1.03], 0, 0, 16)
    def folds(co, no): a = np.arctan2(co[:, 0], co[:, 1]); return .011 * np.sin(co[:, 2] * 40 + np.sin(a + .8) * 2.2) * (ss(-L * .3, -L * .5, co[:, 2]) * ss(-L * 1.02, -L * .8, co[:, 2]) + (.8 * ss(-L * .3, -.02, co[:, 2]) if not top else 0))
    o = p.clay(f, cloth(c), CLOTH, n, .028, 1, folds); on = Skin(o)
    for i in range(7): a = (i + .5) / 7 * TAU; p.stripe(on, [on.round(a, z)[0] for z in np.linspace(-.03 if not top else -.08, -L * .97, 7)], .011, MINT, CLOTH, .007)
    return on


def upper():
    p = V("s_tax_upper"); on = sleeve(p, SUIT, .168, .138, .66, 270)
    p.lathe([(.140, -.445), (.172, -.438), (.176, -.41), (.170, -.385), (.140, -.38)], mottle(MINT, .12, 8), CLOTH, 14, T((0, .004, 0))); return p


def forearm(p, s, wrist):
    on = sleeve(p, SUIT, .138, .118, .50, 220, .0, False); p.lathe([(.112, -.44), (.132, -.445), (.140, -.47), (.137, -.515), (.12, -.52)], cloth(SUIT2), CLOTH, 14)
    p.lathe([(.10, -.50), (.124, -.505), (.130, -.53), (.128, -.575), (.112, -.585)], mottle(WHITE, .05, 6), CLOTH, 14); return on


def hammer(p, z):
    """The rubber stamp he hits with: handle along y through his fist, two faces, one red, one gold."""
    m = T((0, 0, z)) @ rx(-PI / 2); wood = grain(WOODC, WOOD2, 1)
    p.lathe([(1e-5, -.52), (.050, -.51), (.066, -.465), (.045, -.40), (.052, -.36), (.046, 0), (.056, .36), (.046, .40), (.062, .45), (.046, .50), (.056, .75), (.060, 1.15)], wood, WOOD, 10, m)
    p.lathe([(.058, 1.12), (.092, 1.14), (.080, 1.18), (.080, 1.22), (.104, 1.26), (.118, 1.46)], BRASS, METAL, 12, m)
    for i in range(3): p.ring(.0535, .007, 0x3a1c0c, WOOD, 10, 3, m @ T((0, 0, .11 - i * .11)))      # string round the grip, worn by joy
    h = T((0, 1.62, z)); p.lathe([(.216, -.325), (.222, -.24), (.197, -.09), (.197, .09), (.222, .24), (.216, .325)], grain(0x74411c, 0x42210c, 2, 8), WOOD, 16, h); p.firm.append(p.parts[-1][0])
    for q in (-1, 1):
        f = h @ (I4 if q > 0 else rx(PI)); p.lathe([(.19, .30), (.300, .325), (.316, .36), (.312, .41), (.27, .425)], grain(WOODC, WOOD2, 0, 7) if q < 0 else BRASS, WOOD if q < 0 else METAL, 20, f); p.lathe([(.29, .41), (.328, .425), (.330, .50), (.312, .520), (1e-5, .522)], mottle(RED, .12, 5) if q < 0 else GOLD, PLASTIC if q < 0 else METAL, 20, f); p.ring(.222, .016, BRASS, METAL, 16, 3, f @ T((0, 0, .245))); p.text("TAX" if q > 0 else "NO!", .24, f @ T((0, 0, .527)) @ (rx(PI / 2) if q < 0 else rx(PI / 2)), 0x7a4a08 if q > 0 else 0x6a0812, PLASTIC, 0, 1)


class FLATY:
    """A skin that keeps x and z of what is laid on it and gives y (+ off)."""
    def __init__(self, on, off): self.on, self.off = on, off
    def near(self, p): c, _ = self.on.front(p[0], p[2]); return Vector((p[0], c.y + self.off, p[2])), Vector((0, 1, 0))


def foreR():
    p = V("s_tax_foreR"); on = forearm(p, 1, -.49); p.hand(T((0, 0, -.485)), 1, mottle(WHITE, .05, 7), CLOTH, 1.07, "fist", 460)
    hammer(p, -.72)
    # the calculator he wears like armour
    p.soft(.44, .15, .52, .045, mottle(0x2c3144, .1, 5), PLASTIC, T((0, .185, -.27))); p.box(.385, .03, .145, 0, .258, -.105, 0x12141f, PLASTIC, .010); p.box(.345, .02, .110, 0, .270, -.105, lambda co, no: mix(rgb(0x7fd890)[None] + 0 * co, rgb(0x4fa870)[None], ss(-.05, -.16, co[:, 2])), WET, .006)
    p.text("-50%", .105, T((0, .283, -.105)), 0x0e3a1c, PLASTIC, 0, 1)
    for r in range(3):
        for c in range(4): p.key(T((-.135 + c * .09, .255, -.235 - r * .093)), .074, .074, .034, 0xe0641c if c == 3 else RED if r == 2 and not c else 0xc4c6cc)
    for z in (-.10, -.40): p.lathe([(.12, -.024), (.146, -.018), (.146, .018), (.12, .024)], LEATH, CLOTH, 14, T((0, 0, z))); p.key(T((0, -.146, z)) @ rz(PI), .055, .062, .018, BRASS, METAL)
    p.cloth(1, 8, lambda u, v: (-.10 + (u - .5) * .13, .20 + .10 * math.sin(v * 5.2) + .05 * v, .0 + .15 * math.sin(v * 3.6) + .02 * v), PAPERC, CLOTH, .006)      # its paper roll
    return p


def foreL():
    p = V("s_tax_foreL"); on = forearm(p, -1, -.46); p.hand(T((0, 0, -.455)) @ rz(PI / 2), 1, mottle(WHITE, .05, 7), CLOTH, 1.0, "fist", 440)
    p.lathe([(.030, 0), (.034, .012), (.026, .026), (1e-5, .028)], GOLD, METAL, 7, T((-.127, .02, -.545)) @ ry(-PI / 2)); return p


def thigh():
    p = V("s_tax_thigh")
    def f(q): q.ball(0, 0, .0, .185, .19, .15, seg=16); q.tube([(0, 0, .04), (0, 0, -.25), (0, .0, -.55), (0, 0, -.84)], [.185, .186, .172, .160], 0, 0, 16); q.ball(0, 0, -.84, .160, .162, .155, seg=14)
    def d(co, no): a = np.arctan2(co[:, 0], co[:, 1]); return .010 * np.sin(co[:, 2] * 44 + np.sin(a) * 2.5) * ss(-.55, -.75, co[:, 2]) + .010 * ss(.16, 0, np.abs(a)) + .008 * np.sin(co[:, 2] * 30 + a * 2) * ss(-.2, -.05, co[:, 2])
    on = Skin(p.clay(f, cloth(), CLOTH, 260, .032, 1, d))
    for i in range(8): a = (i + .5) / 8 * TAU; p.stripe(on, [on.round(a, z)[0] for z in np.linspace(-.06, -.86, 6)], .011, MINT, CLOTH, .007)
    return p


def shin():
    p = V("s_tax_shin")
    def f(q): q.ball(0, 0, 0, .152, .154, .14, seg=14); q.tube([(0, 0, 0), (0, -.01, -.25), (0, -.005, -.48), (0, 0, -.63)], [.152, .156, .166, .186], 0, 0, 16)
    def d(co, no): a = np.arctan2(co[:, 0], co[:, 1]); return .012 * np.sin(co[:, 2] * 46 + np.sin(a + .5) * 2.4) * (ss(-.12, .0, co[:, 2]) + ss(-.40, -.55, co[:, 2])) + .010 * ss(.16, 0, np.abs(a))
    on = Skin(p.clay(f, cloth(), CLOTH, 260, .032, 1, d))
    for i in range(8): a = (i + .5) / 8 * TAU; p.stripe(on, [on.round(a, z)[0] for z in np.linspace(-.02, -.59, 6)], .011, MINT, CLOTH, .007)
    p.lathe([(.165, -.565), (.198, -.57), (.206, -.61), (.200, -.68), (.165, -.67)], cloth(SUIT2), CLOTH, 16)
    # the shoe: patent leather, spats with buttons
    def shoe(q): q.ball(0, .30, -.785, .142, .195, .085, seg=18, rings=10); q.ball(0, .40, -.775, .118, .095, .078, seg=14); q.ball(0, .08, -.76, .128, .20, .105, seg=16); q.ball(0, -.055, -.775, .118, .115, .095, seg=14)
    p.clay(shoe, lambda co, no: mix(rgb(0x1c1530)[None] + 0 * co, rgb(0x5c4c94)[None], ss(.75, 1, no[:, 2]) * .6), PLASTIC, 200, .024, 2, lambda co, no: -.010 * ss(.014, 0, np.abs(co[:, 1] - .30)) * ss(.2, .6, no[:, 2]))
    def spat(q): q.tube([(0, .0, -.62), (0, .015, -.71)], [.125, .138], 0, 0, 16); q.ball(0, .10, -.745, .137, .185, .100, seg=18, rings=10); q.ball(0, -.02, -.755, .130, .125, .085, seg=14)
    def under(co, no): return -.045 * ss(-.775, -.80, co[:, 2])
    s = p.clay(spat, mottle(0xc6bfae, .07, 6, 0x9a907e, -.80, -.72), CLOTH, 200, .024, 2, under); so = Skin(s)
    for q in (-1, 1):
        for i in range(3): c, n = so.round(q * (1.05 + i * .02), -.70 - i * .034); p.lathe([(.015, -.005), (1e-5, .012)], INK, PLASTIC, 6, T(c) @ aim(n))
        p.stripe(so, [so.round(q * 1.32, z)[0] for z in (-.64, -.68, -.72, -.76)], .006, 0x8a8070)
    n = 18; prof = []      # welt and heel
    for i in range(n): a = i / n * TAU; y = sin(a); prof.append((cos(a) * (.150 + .012 * y), .175 + .335 * y if y > 0 else .175 + .355 * y))
    vs = [(x * k, .175 + (y - .175) * k, z) for z, k in ((-.885, .98), (-.845, 1.0), (-.836, .95)) for x, y in prof]; p.mesh(vs, [tuple(reversed(range(n)))] + [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(2) for i in range(n)], 0x120d20, PLASTIC, None, True, .8)
    return p


# ================================================================== the briefcase that bites. Its joint: the bar his fist holds
JAW = T((0, -.165, -.535))


def hide(co, no):
    c = rgb(LEATH)[None] * (1 + .16 * fbm(co, 3))[:, None]; e = np.maximum(np.abs(co[:, 0]) / .575, np.abs(co[:, 2] + .78) / .75); c = mix(c, rgb(LEATH2)[None], ss(.80, 1.0, e) * .55); return mix(c, rgb(0xc07a40)[None], ss(.25, .5, fbm(co, 6, 4)) * .35)


def corner(p, x, z, d=.375):
    """A brass corner round the leather, with rivets."""
    sx, sz = (1 if x > 0 else -1), (1 if z > -.78 else -1); p.soft(.17, d, .17, .045, BRASS, METAL, T((x - sx * .068, 0, z - sz * .068)), warp=lambda v: (v.x + (-sx * .055 if v.x * sx < 0 and v.z * sz < 0 else 0), v.y, v.z + (-sz * .0)))
    for f in (-1, 1): p.lathe([(.022, -.005), (1e-5, .015)], GOLD2, METAL, 6, T((x - sx * .07, f * d / 2, z - sz * .07)) @ rx(-f * PI / 2))


def case():
    p = V("s_tax_case"); o = p.soft(1.15, .335, .490, .075, hide, CLOTH, T((0, 0, -.278)), (3, 1, 2), .012); on = Skin(o)
    for s in (-1, 1): corner(p, s * .575, -.03); p.box(.13, .10, .07, s * .165, 0, -.020, BRASS, METAL, .015); p.ring(.030, .012, GOLD, METAL, 9, 5, T((s * .165, 0, .030)) @ rx(PI / 2))
    p.rope([(-.165, 0, .028), (-.150, 0, .085), (-.09, 0, .100), (0, 0, .102), (.09, 0, .100), (.150, 0, .085), (.165, 0, .028)], [.024, .034, .036, .038, .036, .034, .024], mottle(LEATH2, .15, 9), CLOTH, 8, 1)
    p.soft(1.165, .352, .055, .018, LEATH2, CLOTH, T((0, 0, -.500)))      # the frame of the upper jaw
    Fr = lambda x, z, y=1: (x, .2 * y, z)
    for y in (-1, 1): p.stitches(on, [Fr(-.40, -.075, y), Fr(.40, -.075, y)], 16, .034, .009, 0xd8b070); p.stitches(on, [Fr(-.53, -.20, y), Fr(-.53, -.45, y)], 5, .034, .009, 0xd8b070); p.stitches(on, [Fr(.53, -.20, y), Fr(.53, -.45, y)], 5, .034, .009, 0xd8b070)
    # the two locks: he looks out of them
    for s in (-1, 1):
        r = .108 if s < 0 else .088; m = T((s * .235, .150, -.265)); p.lathe([(r * 1.10, -.02), (r * 1.42, .0), (r * 1.46, .022), (r * 1.30, .040), (r * 1.08, .030)], BRASS, METAL, 16, m @ rx(-PI / 2)); p.eye(m @ D(r), (-s * .22, -.10), white=0xe4dcc4, iris=0xd8a020, lid=LEATH, lidk=CLOTH, up=.42, low=.70, slant=s * .34, pupil=.26, ir=.52, seg=9)
        p.clay(lambda q: q.tube([(s * .085, .215, -.150), (s * .22, .235, -.095 - .01 * s), (s * .36, .205, -.085)], [.022, .034, .014], 0, 0, 8), LEATH2, CLOTH, 90, .016, 1)
    # teeth, and the red roof of its mouth
    p.box(1.02, .27, .03, 0, 0, -.528, 0x7a1420, WET, 0)
    for i in range(9):
        x = -.49 + i * .1225
        if i == 5: continue      # there the tongue hangs out
        l = .155 + .035 * ((i * 7) % 3) / 2; p.fang((x, .150, -.500), (x + .012 * ((i % 3) - 1), .185, -.505 - l), .047, bend=(0, .022, 0), seg=5, k=METAL if i == 2 else PLASTIC, col=GOLD if i == 2 else mottle(0xe0d6b8, .08, 9))
    p.word(on, "C. DECIMAL", .125, T((0, -.3, -.19)) @ rz(PI), GOLD, METAL, .005, (0, 1, 0)); return p


def casejaw():
    p = V("s_tax_casejaw"); p.joint = JAW; o = p.soft(1.15, .335, .985, .075, hide, CLOTH, T((0, 0, -1.0375)), (3, 1, 3), .018); on = Skin(o)
    for s in (-1, 1): corner(p, s * .575, -1.53)
    p.soft(1.165, .352, .055, .018, LEATH2, CLOTH, T((0, 0, -.572))); p.box(1.02, .27, .035, 0, 0, -.548, 0x8a1826, WET, .01)
    Fr = lambda x, z, y=1: (x, .25 * y, z)
    for y in (-1, 1): p.stitches(on, [Fr(-.53, -.64, y), Fr(-.53, -1.38, y)], 14, .034, .009, 0xd8b070); p.stitches(on, [Fr(.53, -.64, y), Fr(.53, -1.38, y)], 14, .034, .009, 0xd8b070); p.stitches(on, [Fr(-.40, -1.485, y), Fr(.40, -1.485, y)], 16, .034, .009, 0xd8b070)
    for i in range(8):
        x = -.43 + i * .1225
        if i in (4, 5) and i == 4: continue
        p.fang((x, .135, -.560), (x - .008, .165, -.445 - .02 * (i % 2)), .040, bend=(0, .018, 0), seg=5, col=mottle(0xd8cca8, .08, 9))
    # two belts with buckles hold it together
    for s in (-1, 1):
        x = s * .33; p.box(.105, .372, .965, x, 0, -1.055, mottle(LEATH2, .2, 6), CLOTH, .012); b = T((x, .192, -.80)); q = [(-.075, -.055), (.075, -.055), (.075, .055), (-.075, .055)]
        p.loop([b @ Vector((a * .98, .004, c * .98)) for i in range(4) for a, c in ((q[i][0] * .7 + q[i - 1][0] * .3, q[i][1] * .7 + q[i - 1][1] * .3), q[i], (q[i][0] * .7 + q[(i + 1) % 4][0] * .3, q[i][1] * .7 + q[(i + 1) % 4][1] * .3))], .014, GOLD, METAL, 4); p.tube([b @ Vector((0, .006, .055)), b @ Vector((0, .018, -.02)), b @ Vector((0, .006, -.062))], .009, GOLD, METAL, 4)
        for i in range(3): p.lathe([(.013, 0), (1e-5, .001)], 0x1c0e06, MATTE, 6, T((x, .1875, -.93 - i * .06)) @ rx(-PI / 2))
    # the tongue
    def tg(q): q.tube([(.12, -.02, -.525), (.12, .12, -.515), (.12, .205, -.545), (.125, .235, -.63), (.135, .230, -.74), (.150, .215, -.80)], [.06, .075, .078, .085, .080, .045], 0, 0, 12)
    keep = p.M; p.clay(tg, lambda co, no: mix(rgb(0xcc4a58)[None] * (1 + .08 * fbm(co, 12))[:, None], rgb(0x8a2034)[None], ss(.016, 0, np.abs(co[:, 0] - .125))), WET, 180, .022, 2, lambda co, no: -.030 * (np.abs(no[:, 1]) + np.abs(no[:, 2])) * (np.abs(co[:, 0] - .125) < .2) * ss(.45, .9, np.hypot(no[:, 1], no[:, 2])) - .010 * ss(.02, 0, np.abs(co[:, 0] - .125)))
    c = (-.02, -1.18); w = p.lathe([(.150, 0), (.150, .004), (1e-5, .005)], 0xd8ccb0, CLOTH, 18, T((c[0], .190, c[1])) @ rx(-PI / 2)); p.ring(.135, .005, RED, CLOTH, 18, 3, T((c[0], .194, c[1])) @ rx(PI / 2)); p.text("ALL\nMINE", .088, T((c[0], .197, c[1] + .0)) @ ry(.18), RED, CLOTH, 0, 1); return p


MAN = [torso, tail(-1), tail(1), chain, watch, head, eye(-1), eye(1), pupil(-1), pupil(1), lid(-1), lid(1), brow(-1), brow(1), tache, jowl(-1), jowl(1), chin, grin, shout, sad, hat, upper, foreR, foreL, thigh, shin, case, casejaw]
SETS = dict(man=MAN, things=TH.THINGS, small=TH.SMALL)
MOST = {"s_tax_" + k: v for k, v in dict(torso=2750, head=2250, hat=1200, foreR=2550, thigh=310, upper=430, shin=780, chain=420, case=1800, casejaw=1480, bigstamp=1700, auditeye=1450).items()}


def stand(o, pose="rest"):
    g = lambda n: o["s_tax_" + n]; b = T((0, 0, 1.75)); h = b @ T((0, 0, 1.82)); r, l = ((.35, .22, .75, -.6), (.05, -.16, .1, 0)) if pose == "rest" else ((1.6, 1.25, .3, 0), (1.6, -1.25, .3, 0)); L = [(g("torso"), b), (g("chain"), b @ CHAIN), (g("watch"), b @ WATCH), (g("head"), h), (g("tache"), h @ TACHE), (g("chin"), h @ CHIN @ rx(0 if pose == "rest" else -.22)), (g("grin" if pose == "rest" else "shout"), h @ MOUTH), (g("hat"), h @ HAT @ ry(.13))]
    for s in (-1, 1): x, y, z, rr = EYES[s]; e = h @ T((x, y, z)); L += [(g("tail%d" % s), b @ TAIL[s]), (g("jowl%d" % s), h @ JOWL[s]), (g("eye%d" % s), e), (g("pupil%d" % s), e @ rz(s * .15)), (g("lid%d" % s), e @ ry(s * .22) @ rx(.62)), (g("brow%d" % s), h @ T((s * .185, .37, .30 + (.05 if s > 0 else -.0))) @ ry(-s * .32)), (g("thigh"), T((s * .22, 0, 1.72))), (g("shin"), T((s * .22, 0, .88)))]
    for s, a in ((1, r), (-1, l)): m = b @ T((s * .6, 0, 1.05)) @ rx(a[0]) @ ry(-a[1]); f = m @ T((0, 0, -.66)) @ rx(a[2]) @ rz(a[3]); L += [(g("upper"), m), (g("foreR" if s > 0 else "foreL"), f)]
    c = f @ T((0, 0, -.76)); return L + [(g("case"), c), (g("casejaw"), c @ JAW @ rx(-.05 if pose == "rest" else -.4))]


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    bake(objs, DIST, low=.42); tot = {}
    by = {o.name: o for o in objs}; near = {"s_tax_" + n: m for n, m in [("tache", TACHE), ("chin", CHIN), ("grin", MOUTH), ("shout", MOUTH), ("sad", MOUTH)] + [("jowl%d" % s, JOWL[s]) for s in (-1, 1)] + [("eye%d" % s, T(EYES[s][:3])) for s in (-1, 1)]}
    for o in objs: hide_faces(o, [(by["s_tax_head"], near[o.name].inverted())] if o.name in near else ())
    for o in objs:
        if o.name in MOST: lean(o, MOST[o.name])
    if not want: write(OUT, objs)
    print("TRIS", " ".join("%s:%d" % (o.name[2:], tris(o)) for o in objs)); g = {o.name: tris(o) for o in objs}
    if "s_tax_torso" in g: print("THE MAN", sum(g["s_tax_" + n] for n in "torso tail-1 tail1 chain watch head eye-1 eye1 pupil-1 pupil1 lid-1 lid1 brow-1 brow1 tache jowl-1 jowl1 chin grin shout sad hat foreR foreL case casejaw".split()) + 2 * sum(g["s_tax_" + n] for n in ("upper", "thigh", "shin")))
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        if "s_tax_torso" in o:
            s = stand(o); sheet(os.path.join(shots, "man.png"), s, (0, 35, 90, 180), 4.5, 3.0, 2.15, 620); sheet(os.path.join(shots, "face.png"), s, (0, -35, 40), 1.5, 1.5, 3.62, 900); sheet(os.path.join(shots, "body.png"), s, (0, -30, 150), 1.9, 1.9, 2.4, 900); sheet(os.path.join(shots, "open.png"), stand(o, "open"), (0, 30, -40), 4.6, 4.4, 2.2, 760); sheet(os.path.join(shots, "torso.png"), [(o["s_tax_torso"], I4)], (0, -40), 1.8, 1.6, .55, 1000); sheet(os.path.join(shots, "hammer.png"), [(o["s_tax_foreR"], T((0, 0, 1)))], (0, 60, 120), 2.4, 2.4, .5, 800); sheet(os.path.join(shots, "legs.png"), [(o["s_tax_shin"], T((0, 0, .9))), (o["s_tax_foreL"], T((.7, 0, .9)))], (0, 50, 180), 1.4, 1.6, .5, 800); sheet(os.path.join(shots, "case.png"), [(o["s_tax_case"], T((0, 0, 1.6))), (o["s_tax_casejaw"], T((0, 0, 1.6)) @ JAW @ rx(-.3))], (0, 40, 180), 2.0, 1.7, .9, 760)
            m = lambda n: [(o["s_tax_" + q], (I4 if q == "head" else {"tache": TACHE, "chin": CHIN}[q])) for q in ("head", "tache", "chin")] + [(o["s_tax_jowl%d" % q], JOWL[q]) for q in (-1, 1)] + [(o["s_tax_" + n], MOUTH)]
            for n in ("grin", "shout", "sad"): sheet(os.path.join(shots, "m-" + n + ".png"), m(n), (0, 40), .75, .9, -.2, 700)
        for k in want or SETS:
            if k != "man": TH.show(o, shots, k)


DIST = dict(TH.WIDE, s_tax_head=.3, s_tax_grin=.1, s_tax_shout=.1, s_tax_sad=.1)
if __name__ == "__main__": main()
