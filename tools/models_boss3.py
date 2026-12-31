"""Four bosses of the grudge fights, sculpted (2026-12-31, docs/dev/boss-models.md, row b3): Captain Pressure, the Marble Mayor, Vendetta and
Quackzilla, and the marble head, pigeon, duckling and three cans they throw.

    python -I tools/slots.py blender tools/models_boss3.py -- [press mayor vend duck small] [--shots DIR]
        no names = all of them, writes theme/assets/mod-boss3.glb; names = only those, nothing written; --shots = a sheet per boss, quickly

A piece s_gr_<n> takes the place of K.shape('gr_<n>') in theme/assets/cft-grudge.js: same origin, size and front (+y here = the game's -z).
Limbs hang from their joint at 0; the soles stand on the ground (hip height below it). s_gr_duckbody is in the park duck's measures (3.74 high).
The game's light is strong: white here is 0xc9c4b8, not 0xffffff.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-boss3.glb")
WHITE, SNOW, INK, GOLD, GOLD2, BRASS, STEEL = 0xc9c4b8, 0xdedad0, 0x1d1a2c, 0xe0a126, 0xa86f14, 0xc98a2a, 0x9aa3ad


def mottle(c, amp=.1, s=3, dark=None, z0=0, z1=1):
    """One colour, uneven; darker (or another colour) from z1 down to z0."""
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .8) if dark is not None else q
    return f


# ================================================================== Captain Pressure
RED, RED2, NAVY, NAVY2 = 0xc8241a, 0x8a130e, 0x23407c, 0x16274f


def press():
    p = B("s_gr_press")
    def enamel(co, no):
        n = fbm(co, 2.6); c = mix(rgb(RED)[None] * (1 + .10 * n)[:, None], rgb(RED2)[None], ss(1.15, .7, co[:, 2]) * .55)
        return mix(c, rgb(0x7d3a18)[None], ss(.10, .34, n + .30 * ss(.98, .66, co[:, 2])) * ss(1.1, .7, co[:, 2]) * .9)
    bar = p.lathe([(1e-5, .655), (.62, .655), (.84, .665), (.872, .69), (.872, .80), (.85, .825), (.765, .835), (.732, .89), (.722, 1.10), (.752, 1.12), (.752, 1.20), (.72, 1.22), (.69, 2.44)], enamel, PAINT, 28)
    bar.data.set_sharp_from_angle(angle=.9)
    for i in range(12): a = (i + .5) / 12 * TAU; p.hexbolt(T((math.sin(a) * .80, math.cos(a) * .80, .82)) @ rz(a), .048, BRASS)
    # the collar flange he wears like a ruff
    col = p.lathe([(.60, 2.385), (.84, 2.39), (.872, 2.415), (.872, 2.50), (.85, 2.525), (.70, 2.535)], enamel, PAINT, 28); col.data.set_sharp_from_angle(angle=.9)
    for i in range(12):
        a = (i + .5) / 12 * TAU
        if abs(math.sin(a)) < .9: p.hexbolt(T((math.sin(a) * .785, math.cos(a) * .785, 2.52)) @ rz(a), .048, GOLD)
    # his head: the bonnet of the hydrant
    dome = p.lathe([(.70, 2.52), (.69, 2.62), (.682, 2.78), (.665, 2.92), (.635, 3.05), (.59, 3.17), (.50, 3.29), (.3, 3.36), (1e-5, 3.38)], enamel, PAINT, 28); on = Skin(bar, dome)
    # ------ outlets left and right with their caps on chains
    for s in (-1, 1):
        m = T((s * .62, 0, 1.36)) @ ry(s * PI / 2)
        p.lathe([(.21, 0), (.21, .17), (.275, .18), (.285, .20), (.285, .24), (.27, .255), (.225, .26)], enamel, PAINT, 20, m).data.set_sharp_from_angle(angle=.9)
        p.lathe([(.235, .25), (.245, .265), (.245, .35), (.225, .375), (.11, .385), (1e-5, .385)], BRASS, METAL, 20, m)
        for i in range(6): a = i / 6 * TAU; p.box(.045, .03, .095, *(m @ Vector((math.cos(a) * .247, math.sin(a) * .247, .308))), GOLD2, METAL, 0, ry(s * PI / 2) @ rz(a))
        p.hexbolt(m @ T((0, 0, .37)), .085, GOLD)
        p.chain([(s * .98, .23, 1.30), (s * .99, .36, 1.05), (s * .84, .52, .98), (s * .66, .42, 1.14)], .040, STEEL, METAL, 5, .3, 6); p.stud(on, (s * .62, .40, 1.15), .04, .03, STEEL, METAL)
    # ------ the stub the wheel sits on
    m = T((0, .60, 1.7)) @ rx(-PI / 2); p.lathe([(.33, 0), (.33, .10), (.395, .11), (.405, .13), (.405, .165), (.39, .18), (.20, .185), (.185, .28), (1e-5, .28)], enamel, PAINT, 24, m).data.set_sharp_from_angle(angle=.9)
    for i in range(8): a = i / 8 * TAU; p.hexbolt(m @ T((math.cos(a) * .32, math.sin(a) * .32, .175)), .032, BRASS)
    # ------ the jacket: short, double-breasted, open over the ironwork
    W0 = lambda z: .42 + .05 * ss(2.0, 1.6, z)
    def cut(co, no):
        a = np.arctan2(co[:, 0], co[:, 1]); o = ss(.05, -.02, np.abs(co[:, 0]) - W0(co[:, 2])) * (co[:, 1] > 0) * ss(.99, .97, np.abs(co[:, 0]))
        return -.17 * o + (1 - o) * (.014 * np.sin(a * 13 + co[:, 2] * 3) * ss(2.1, 1.7, co[:, 2]) + .018 * ss(.72, .85, np.abs(co[:, 0])) * np.sin(co[:, 2] * 30 + np.abs(co[:, 1]) * 9))
    def coat(q):
        q.lathe([(1e-5, 1.58), (.80, 1.58), (.815, 1.62), (.80, 1.8), (.785, 2.1), (.79, 2.3), (.74, 2.405), (1e-5, 2.405)], 0, 0, 36)
        for s in (-1, 1): q.ball(s * .84, 0, 2.245, .225, .25, .20, seg=16, rings=10)
    def navy(co, no): c = mix(rgb(NAVY)[None] * (1 + .10 * fbm(co, 4))[:, None], rgb(0x3560a8)[None], ss(.3, 1, no[:, 2]) * .4); return mix(c, rgb(NAVY2)[None], ss(1.75, 1.58, co[:, 2]) * .5)
    jk = p.clay(coat, navy, CLOTH, 1500, .032, 2, cut); jon = Skin(jk)
    for s in (-1, 1):
        e = [(s * (W0(z) + .055), z) for z in (1.60, 1.7, 1.85, 2.0, 2.12)]
        p.tube([jon.front(x, z)[0] + Vector((0, .012, 0)) for x, z in e], .017, GOLD, METAL, 5)
        L = [(.505, 2.375), (.61, 2.365), (.70, 2.26), (.715, 2.18), (.62, 2.02), (.535, 1.88), (.515, 2.13)]; P = [jon.front(s * x, z)[0] for x, z in L]
        p.patch(jon, P, 0x3a66b8, CLOTH, .045, (0, -1, 0)); Pr = [jon.front(s * x, z)[0] + Vector((0, .040, 0)) for x, z in L[1:6]]; p.tube(smooth(Pr, 2), .014, GOLD, METAL, 4)
        for z in (2.02, 1.88, 1.74):   # buttons with an anchor's worth of shine
            c, no = jon.round(s * .86, z); m = T(c) @ aim(no); p.lathe([(.05, -.01), (.05, .02), (1e-5, .036)], GOLD, METAL, 10, m)
        p.ribbon(jon, [(math.sin(a) * .82 * s, math.cos(a) * .82, 1.655) for a in (.62, .9, 1.2, 1.57, 2.0, 2.5, 3.0, PI + .02)], .05, GOLD, METAL, .024, 3, True)
        # epaulettes: a board, a crescent, and the fringe
        m = T((s * .86, 0, 2.44)) @ ry(s * .20)
        p.lathe([(1e-5, -.06), (.20, -.05), (.225, -.02), (.215, .015), (.16, .04), (1e-5, .055)], GOLD, METAL, 16, m @ D(1, 1.12, 1)); p.ring(.165, .026, GOLD2, METAL, 16, 4, m @ T((0, 0, .035)) @ D(1, 1.12, 1)); p.box(.24, .17, .04, s * .72, 0, 2.50, GOLD, METAL, .012, ry(s * .1))
        p.lathe([(.075, .04), (.07, .065), (1e-5, .09)], SNOW, METAL, 10, m)
        for i in range(15): a = (i - 7) / 7 * 1.95; x, y = math.cos(a) * .212, math.sin(a) * .237; p.tube([m @ Vector((x * s, y, -.03)), m @ Vector((x * s * 1.10, y * 1.10, -.165))], [.022, .026], GOLD if i % 2 else 0xb87a14, METAL, 5)
        # the tails behind
        def tail(u, v, s=s): a = PI - s * (.05 + u * (.62 - .16 * v)); r = .825 + .10 * v + .022 * math.sin(u * 9) * v; return (math.sin(a) * r, math.cos(a) * r, 1.62 - v * (.72 - .16 * u) )
        p.cloth(7, 6, tail, navy, CLOTH, .028); p.tube([Vector(tail(0, i / 6)) * 1.0 for i in range(7)] + [Vector(tail(i / 5, 1)) for i in range(1, 6)], .014, GOLD, METAL, 4)
        p.stud(jon, (s * .13, -.8, 1.80), .045, .035, GOLD, METAL, 10)
    # medals: for bravery against dogs
    for i, (x, c) in enumerate(((-.60, 0x2b8a5a), (-.70, 0xc8a020))):
        a0 = -(.78 + i * .22); P = [jon.round(a0 + da, z)[0] for da, z in ((-.07, 2.19), (.07, 2.19), (.06, 2.06), (0, 2.03), (-.06, 2.06))]; p.patch(jon, P, c, CLOTH, .02); c0, no = jon.round(a0, 1.99); p.lathe([(.055, 0), (.055, .015), (.04, .024), (.035, .016), (1e-5, .02)], GOLD if i else STEEL, METAL, 12, T(c0 + no * .01) @ aim(no))
    # ------ the face
    for s in (-1, 1):
        p.eye(T((s * .205, .585, 2.865)) @ rz(-s * .20) @ D(.165, .14, .175), (-s * .10, .0), lid=0xa81a12, up=.42, low=.80, slant=s * .42, iris=0x3f8fd0, seg=16)
        p.clay(lambda q: q.tube([(s * .065, .755, 2.925), (s * .16, .775, 2.975), (s * .29, .725, 3.055), (s * .42, .61, 3.06), (s * .50, .50, 2.98)], [.045, .068, .070, .050, .015], 0, 0, 9), WHITE, HAIR, 230, .021, 1, lambda co, no: .012 * np.sin((co[:, 2] - np.abs(co[:, 0]) * .5) * 95))
        p.ball(s * .40, .515, 2.70, .115, .07, .075, 0xe04a34, PAINT, 12, 7, rz(-s * .62))
    nz = T((0, .64, 2.765)) @ rx(-PI / 2 + .12); p.lathe([(.15, -.04), (.145, .04), (.12, .09)], enamel, PAINT, 18, nz); p.lathe([(.135, .07), (.14, .09), (.14, .15), (.12, .18), (1e-5, .185)], 0xe0452e, PAINT, 6, nz @ rz(.52)).data.set_sharp_from_angle(angle=.6); p.lathe([(.085, .18), (.075, .20), (1e-5, .205)], 0xf07a5a, PAINT, 12, nz)
    def tache(q):
        for s in (-1, 1): q.tube([(0, .755, 2.665), (s * .12, .80, 2.645), (s * .27, .765, 2.585), (s * .42, .655, 2.56), (s * .55, .53, 2.63), (s * .605, .46, 2.75), (s * .56, .48, 2.835)], [.075, .115, .135, .105, .065, .04, .014], 0, 0, 12)
    def strands(co, no): a = np.abs(co[:, 0]); return .017 * np.sin((co[:, 2] + .62 * a * ss(.0, .45, a) - .25 * ss(.35, .6, a)) * 62 + a * 6) * ss(.0, .06, a) - .03 * ss(.03, 0, a)
    p.clay(tache, lambda co, no: mix(rgb(WHITE)[None] * (1 + .12 * fbm(co, 5))[:, None], rgb(0xb9a47e)[None], ss(.12, .0, np.abs(co[:, 0])) * .5), HAIR, 800, .021, 1, strands)
    # ------ the cap
    c = T((0, .02, 3.29)) @ rx(.08)
    p.lathe([(.585, -.13), (.60, -.12), (.60, .10), (.59, .12)], navy, CLOTH, 30, c)
    for z, r in ((-.095, .013), (.075, .013)): p.ring(.602, r, GOLD, METAL, 26, 3, c @ T((0, 0, z)))
    for i in range(16):   # oak leaves round the band
        a = .42 + i * (TAU - .84) / 15; p.ball(*(c @ Vector((math.sin(a) * .606, math.cos(a) * .606, .0 + (.028 if i % 2 else -.028)))), .060, .016, .026, GOLD, METAL, 5, 3, rz(-a) @ ry(.6 if i % 2 else -.6))
    def crown(q): q.lathe([(1e-5, .08), (.585, .08), (.68, .17), (.715, .225), (.70, .275), (.60, .305), (1e-5, .315)], 0, 0, 36, c); q.ball(0, .42, 3.54, .26, .2, .055)
    p.clay(crown, lambda co, no: mix(rgb(0xb0aca2)[None] * (1 + .08 * fbm(co, 3))[:, None], rgb(0x8d897f)[None], ss(.0, -.6, no[:, 2]) * .5), CLOTH, 520, .035, 2, lambda co, no: .012 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 15) * ss(.3, -.3, no[:, 2]))
    p.ring(.712, .014, NAVY, CLOTH, 28, 3, c @ T((0, 0, .232)))
    def visor(u, v): a = (u - .5) * 2.35; r = .585 + v * .30 * math.cos(a * .62) ** .8; return c @ Vector((math.sin(a) * r, math.cos(a) * r, -.10 - .02 * v - .045 * v * v - .02 * math.cos(a) * v))
    p.cloth(16, 3, visor, INK, PLASTIC, .025); p.tube([Vector(visor(i / 16, 1)) for i in range(17)], .018, GOLD, METAL, 4)
    for s in (-1, 1):
        for i in range(4): u = .5 + s * (.10 + i * .085); q, r = Vector(visor(u, .72)), Vector(visor(u + s * .02, .25)); p.ball(*(q.lerp(r, .4) + Vector((0, .012, .012))), .042, .062, .010, GOLD, METAL, 5, 3, rz(-s * (.35 + i * .22)) @ rx(-.2))   # scrambled eggs
        p.stud(Skin(p.parts[-1][0]), (s * .57, .24, 3.17), .04, .03, GOLD, METAL, 9)
    p.rope([c @ Vector((math.sin(a) * .615, math.cos(a) * .615, -.105)) for a in (-1.15, -.6, 0, .6, 1.15)], .021, GOLD, METAL, 6, 4)
    b = c @ T((0, .615, .06)) @ rx(.16)   # the badge: a wreath and an anchor
    p.lathe([(.135, 0), (.13, .02), (1e-5, .024)], NAVY2, CLOTH, 16, b @ rx(-PI / 2)); p.ring(.128, .020, GOLD, METAL, 16, 5, b @ T((0, .015, 0)) @ rx(-PI / 2))
    y = .04; p.tube([b @ Vector((0, y, .062)), b @ Vector((0, y, -.085))], .015, GOLD, METAL, 5); p.ring(.024, .009, GOLD, METAL, 8, 4, b @ T((0, y, .085)) @ rx(PI / 2)); p.tube([b @ Vector((-.045, y, .04)), b @ Vector((.045, y, .04))], .011, GOLD, METAL, 5); p.tube([b @ Vector((x, y, z)) for x, z in ((-.082, -.02), (-.06, -.066), (0, -.088), (.06, -.066), (.082, -.02))], [.006, .014, .017, .014, .006], GOLD, METAL, 5)
    # ------ a hard life at sea level: chips, drips, a number
    for i, (a, z, r, d) in enumerate(((.62, 1.05, .07, .2), (-.45, 1.38, .06, .16), (-.95, .98, .085, .10), (2.4, 1.30, .09, .25), (3.4, 1.05, .07, .15), (.95, 2.95, .075, .18), (-1.25, 2.86, .06, .22), (2.7, 2.9, .10, .2), (-2.5, 1.2, .08, .2), (.30, 1.33, .035, .1))):
        c0, _ = on.round(a, z); p.chip(on, c0, r, i, drip=d)
    for i, (a, z) in enumerate(((.5, .75), (1.9, .74), (-1.4, .75), (-2.7, .74))): c0, _ = on.round(a, z); p.chip(on, c0, .045, 20 + i)
    t = p.text("H2O", .20, T((0, .735, 1.02)), SNOW, PLASTIC, 0, 2)
    for v in t.data.vertices: q, no = on.front(v.co.x, v.co.z); v.co = q + no * .007
    return p


def valve():
    p = B("s_gr_valve"); m = rx(-PI / 2); Y = 0xe8a514   # the wheel turns round y; hub from -.05 to .15 in front
    vs = []; n, ts = 36, 6
    for i in range(n):
        a = i / n * TAU; R = .41
        for j in range(ts): b = j / ts * TAU; vs.append((math.cos(a) * (R + math.cos(b) * .082), math.sin(a) * (R + math.cos(b) * .082), math.sin(b) * .072))
    w = p.mesh(vs, [(i * ts + j, (i + 1) % n * ts + j, (i + 1) % n * ts + (j + 1) % ts, i * ts + (j + 1) % ts) for i in range(n) for j in range(ts)], mottle(Y, .12, 5), PAINT, m)
    for i in range(5):
        a = i / 5 * TAU + PI / 2; d = Vector((math.cos(a), 0, math.sin(a))); p.tube([d * .08 + Vector((0, .05, 0)), d * .2 + Vector((0, .055, 0)), d * .37], [.055, .036, .046], mottle(0xd08d10, .12, 5), PAINT, 7)
    p.lathe([(.10, -.16), (.13, -.15), (.13, .02), (.12, .07), (.085, .085), (1e-5, .085)], mottle(0xd08d10, .1, 5), PAINT, 16, m); p.hexbolt(m @ T((0, 0, .08)), .062, STEEL, METAL, 0x8a6a2a)
    on = Skin(w); [p.chip(on, (math.cos(a) * .41, .08, math.sin(a) * .41), .035, i) for i, a in enumerate((.5, 2.2, 3.7, 5.1))]; return p


def pleg():
    p = B("s_gr_pleg")
    def tr(q): q.tube([(0, 0, .10), (0, 0, 0), (0, 0, -.14), (0, .0, -.30), (0, 0, -.44)], [.10, .172, .175, .165, .17], 0, 0, 14)
    k = p.clay(tr, mottle(NAVY, .12, 5), CLOTH, 330, .03, 1, lambda co, no: .012 * np.sin(co[:, 2] * 44 + np.sin(np.arctan2(co[:, 0], co[:, 1]) * 2) * 1.4) * ss(-.05, -.2, co[:, 2])); on = Skin(k)
    for s in (-1, 1): p.ribbon(on, [(s * .2, 0, z) for z in (.02, -.12, -.27, -.40)], .05, GOLD, CLOTH, .010, 2, True)
    boot(p, -.72, .335, .19, .175, 0x24222e); p.lathe([(.165, -.33), (.205, -.325), (.215, -.35), (.205, -.42), (.18, -.43)], 0x3a3746, PLASTIC, 18); return p


def boot(p, z0, L, W, r, c, k=PLASTIC, top=None):
    """A sturdy round boot standing on z0: L = how far the toe is in front, W = half its width, r = the shaft."""
    top = top if top is not None else z0 + .36
    def f(q): q.tube([(0, 0, top), (0, 0, z0 + .16)], [r, r * 1.02], 0, 0, 14); q.ball(0, L * .42, z0 + .135, W, L * .66, .125, seg=16); q.ball(0, L * .72, z0 + .15, W * .92, L * .36, .125, seg=14); q.ball(0, -.04, z0 + .12, W * .88, .17, .12, seg=14)
    p.clay(f, mottle(c, .15, 6), k, 360, .028, 2, lambda co, no: .010 * np.sin(co[:, 2] * 60) * ss(z0 + .24, z0 + .28, co[:, 2]) - .012 * ss(.02, 0, np.abs(co[:, 1] - L * .42)) * ss(.2, .8, no[:, 2]))
    n = 20; pts = []
    for i in range(n): a = i / n * TAU; y = math.sin(a); pts.append((math.cos(a) * W * (1.04 if y > 0 else .92), (L * 1.10 if y > 0 else .215) * y * 1.0, 0))
    vs = [(x, y, z0 + z) for z in (0, .055) for x, y, _ in pts]; p.mesh(vs, [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0x15131c, MATTE, None, True, .8)


def sleeve(p, c, r0, r1, L, k=CLOTH, bend=.03, amp=.014, n=420, col=None):
    """A sleeve from the shoulder at 0 down to -L, with a round top and folds at the elbow."""
    def f(q): q.ball(0, 0, 0, r0 * 1.04, r0 * 1.04, r0 * 1.0, seg=16, rings=10); q.tube([(0, 0, 0), (0, -.01, -L * .28), (0, -.015, -L * .5), (0, bend * .5, -L * .78), (0, bend, -L)], [r0, r0 * .94, r1 * 1.08, r1, r1 * 1.04], 0, 0, 14)
    def folds(co, no): a = np.arctan2(co[:, 0], co[:, 1]); return amp * np.sin(co[:, 2] * 46 + np.sin(a + .8) * 2.2) * (ss(-L * .22, -L * .4, co[:, 2]) * ss(-L * .85, -L * .6, co[:, 2]) + .5 * ss(-L * .8, -L * .95, co[:, 2]))
    return Skin(p.clay(f, col or mottle(c, .12, 4), k, n, .028, 1, folds))


def parm(s):
    def f():
        p = B("s_gr_parm" + ("h" if s > 0 else "")); on = sleeve(p, NAVY, .178, .135, .70)
        p.lathe([(.13, -.60), (.158, -.605), (.172, -.63), (.176, -.74), (.165, -.76), (.12, -.755)], mottle(0x2f55a0, .1, 5), CLOTH, 20, T((0, .028, 0)))
        for z in (-.655, -.70): p.ring(.177, .014, GOLD, METAL, 16, 3, T((0, .028, z)))
        for i in range(3): p.stud(on, (s * .2, -.05, -.40 - i * .07), .022, .02, GOLD, METAL, 7)
        p.lathe([(.10, -.74), (.125, -.75), (.128, -.79), (.10, -.80)], WHITE, CLOTH, 14, T((0, .028, 0))); p.hand(T((0, .03, -.755)), s, mottle(WHITE, .06, 6), CLOTH, .95, "fist" if s > 0 else "closed", 420)
        for i in (-1, 0, 1): p.tube([(s * .098, .03 + i * .055, -.82), (s * .112, .03 + i * .058, -.90)], .008, 0x9a958a, CLOTH, 4)
        if s < 0: return p
        # the fire hose in his right hand, coupled to nothing at all
        z = -.965; H = 0xcdbf9a
        h = p.rope([(0, .42, z), (0, .1, z), (0, -.18, z), (.03, -.36, z - .05), (.10, -.42, z - .20), (.16, -.30, z - .33), (.17, -.10, z - .33), (.10, .02, z - .22)], .088, lambda co, no: mix(rgb(H)[None] * (1 + .1 * fbm(co, 6))[:, None], rgb(0xb8342a)[None], (np.abs(no[:, 0] - .0) < .30) * (no[:, 2] > -.2) * .85), CLOTH, 9, 3)
        p.lathe([(.10, 0), (.112, .01), (.112, .13), (.10, .14), (1e-5, .14)], BRASS, METAL, 14, T((.10, .02, z - .22)) @ aim((-.35, .6, .5)))
        m = T((0, .38, z)) @ rx(-PI / 2)
        p.lathe([(.095, 0), (.125, .01), (.125, .06), (.112, .07), (.112, .10), (.128, .11), (.128, .16), (.115, .175), (.105, .30), (.088, .46), (.072, .58), (.070, .66), (.105, .675), (.115, .70), (.115, .76), (.095, .785), (.07, .785), (.06, .70), (1e-5, .70)], BRASS, METAL, 16, m).data.set_sharp_from_angle(angle=.7)
        for i in range(8): a = i / 8 * TAU; p.ball(*(m @ Vector((math.cos(a) * .128, math.sin(a) * .128, .135))), .016, .028, .016, GOLD, METAL, 5, 4)
        p.rope([m @ Vector((.0, .10, .20)), m @ Vector((0, .24, .24)), m @ Vector((0, .25, .36)), m @ Vector((0, .085, .44))], .022, 0xb8342a, PLASTIC, 6, 3)
        return p
    return f


# ================================================================== the Marble Mayor
MARB, MARB2, VEIN, MOSS, POO = 0xa7a297, 0x857f70, 0x57555c, 0x5f7a35, 0xeeebe0


def marble(c=MARB, moss=0.0, veins=1.0, seed=0, z0=None):
    """Polished stone: clouds, soft grey veins, dirt where rain does not reach, moss where it lies."""
    def f(co, no):
        n = fbm(co, 2.2, seed); w = np.array([noise.noise(Vector((q[0] * 1.5 + seed, q[1] * 1.5 + 4, q[2] * 1.1)) + Vector((0, 0, 0))) for q in co + .25 * n[:, None]]); a = rgb(c)[None] * (1 + .10 * n)[:, None]
        a = mix(a, rgb(0x6c6c74)[None], veins * .75 * ss(.055, .0, np.abs(w - .06))); a = mix(a, rgb(0xa58f6c)[None], .30 * ss(.05, .4, fbm(co, 1.3, seed + 9)))
        a = mix(a, rgb(0x7a7568)[None], .45 * ss(-.2, -.9, no[:, 2]))
        if moss: a = mix(a, rgb(MOSS)[None] * (1 + .3 * fbm(co, 9))[:, None], moss * ss(.35, .8, no[:, 2]) * ss(-.02, .16, fbm(co, 3.1, seed + 3)))
        return a
    return f


def mayorhead(p, m, hat=.86, fine=1.0, nest=True):
    """His head round its own middle: jowls, side whiskers, a monocle, a very tall hat (hat = how tall)."""
    keep = p.M; p.at(keep @ m)
    def head(q):
        q.ball(0, -.01, .08, .40, .41, .42, seg=18, rings=12); q.ball(0, .10, -.17, .35, .33, .24, seg=16, rings=10); q.ball(0, .27, -.33, .155, .135, .11); q.ball(0, .13, -.40, .27, .22, .13, seg=14)
        for s in (-1, 1): q.ball(s * .235, .17, -.21, .19, .20, .17, seg=14); q.ball(s * .22, .295, -.03, .135, .12, .11, seg=12); q.ball(s * .425, -.02, .02, .06, .10, .145, seg=12); q.ball(s * .085, .43, -.045, .062, .065, .05); q.tube([(s * .05, .395, .235), (s * .20, .365, .275 + .02 * s), (s * .36, .22, .20)], [.055, .062, .035], 0, 0, 8)
        q.tube([(0, .38, .20), (0, .455, .08)], [.055, .075], 0, 0, 10); q.ball(0, .485, -.005, .105, .115, .09, seg=14); q.ball(0, .405, -.305, .105, .055, .035, seg=12)
    def lines(co, no):
        x, z, f = np.abs(co[:, 0]), co[:, 2], ss(.15, .25, co[:, 1]); e = np.hypot((x - .18) / .125, (z - .125) / .10)
        return f * (-.045 * ss(1.15, .6, e)) - .02 * f * ss(.018, .0, np.abs(z + .262 + x * .10)) * ss(.17, .12, x) + .010 * ss(.38, .42, x) * np.sin(np.hypot(co[:, 1] * 1.3, z) * 60) + .020 * ss(-.02, -.14, co[:, 1]) * ss(.36, .2, z) * ss(-.42, -.3, z) * np.sin(co[:, 0] * 34 + 2.2 * np.sin(z * 9))   # hair at the back, carved in waves
    h = p.clay(head, marble(MARB, 0, .9, 2), PLASTIC, int(1150 * fine), .028, 2, lines); on = Skin(h)
    for s in (-1, 1):
        p.eye(T((s * .178, .285, .125)) @ rz(-s * .16) @ D(.112, .10, .118), (0, -.06), white=0xc6c2b6, iris=0x8d8878, lid=0xa39d90, lidk=PLASTIC, up=.40, low=.80, slant=-s * .12, pupil=.27, ir=.50, seg=12 if fine > .7 else 8, k=PLASTIC, dark=0x3b3732)
        p.clay(lambda q: q.tube([(s * .045, .455, .255 + .015 * s), (s * .17, .455, .325 + .02 * s), (s * .31, .36, .335 + .035 * s), (s * .41, .22, .275 + .03 * s)], [.030, .048, .044, .014], 0, 0, 8), marble(MARB2, 0, 0), PLASTIC, int(190 * fine), .02, 1, lambda co, no: .010 * np.sin((co[:, 2] - np.abs(co[:, 0]) * .8) * 90))
        def chops(q): q.tube([(s * .405, .06, .17), (s * .44, .10, .0), (s * .455, .15, -.17), (s * .40, .26, -.29), (s * .285, .38, -.265), (s * .15, .475, -.165), (s * .03, .505, -.13)], [.04, .085, .125, .120, .085, .070, .045], 0, 0, 10); q.tube([(s * .44, .11, -.18), (s * .50, .10, -.36), (s * .485, .15, -.47)], [.10, .062, .015], 0, 0, 8)
        p.clay(chops, marble(0xa8a192, 0, .4, 5), PLASTIC, int(540 * fine), .026, 1, lambda co, no: .022 * np.sin((co[:, 2] * .55 + co[:, 1] * 1.0 + np.abs(co[:, 0]) * .5) * 66))
    # the monocle is real gold, the budget was not
    e = T((.18, .405, .125)) @ rz(-.16) @ rx(-PI / 2); p.ring(.128, .016, GOLD, METAL, 18, 4, e)
    p.rope([(.30, .37, .06), (.36, .40, -.12), (.44, .33, -.34), (.40, .26, -.52)], .008, GOLD, METAL, 4, 4)
    # the hat; a piece of its brim lies somewhere downtown
    def brim(co, no): a = np.arctan2(co[:, 0], co[:, 1]); r = np.hypot(co[:, 0], co[:, 1]); return np.zeros(len(co)) - .26 * ss(.46, .60, r) * ss(.20, .13, np.abs(a - .72) + .02 * np.sin(co[:, 0] * 80)) * (co[:, 2] < .6)
    def hatf(q):
        q.lathe([(1e-5, .40), (.44, .40), (.52, .395), (.60, .41), (.665, .455), (.675, .485), (.645, .50), (.58, .465), (.50, .455), (.43, .475), (.418, .60), (.42, .40 + hat * .55), (.455, .40 + hat - .04), (.45, .40 + hat), (.40, .415 + hat), (1e-5, .405 + hat)], 0, 0, 36)
    ht = p.clay(hatf, marble(MARB, .9, 1.0, 11), PLASTIC, int(1000 * fine), .028, 1, None); me = ht.data; inv = p.M.inverted(); f = p.M
    co = np.array([(inv @ v.co)[:] for v in me.vertices]); d = brim(co, None)
    for v, c, q in zip(me.vertices, co, d):
        if q < 0: r = math.hypot(c[0], c[1]); g = max(.44, r + q) / r; v.co = f @ Vector((c[0] * g, c[1] * g, c[2]))
    hon = Skin(ht); at = lambda a, z: f @ Vector((math.sin(a) * .7, math.cos(a) * .7, z))
    p.lathe([(.428, .485), (.442, .49), (.442, .605), (.428, .61)], marble(0x7c8a84, 0, .8, 3), PLASTIC, 28); p.box(.11, .03, .15, -.24, .372, .548, 0x7c8a84, PLASTIC, .01, rz(.58))
    p.vein(hon, at(.35, .39 + hat), (.10, 0, -1), hat * .72, .020, 0x4d4a46, PLASTIC, 4, 9, .005, .9); p.vein(hon, at(.30, .40 + hat * .62), (-.8, 0, -.5), .20, .014, 0x4d4a46, PLASTIC, 9, 5)
    for i, (a, z, dx, L) in enumerate(((-.6, .9, .5, .4), (2.2, .75, -.4, .5), (3.6, 1.0, .5, .4))): p.vein(hon, at(a, z), (dx * math.cos(a), -dx * math.sin(a), -.7), L, .03, VEIN, PLASTIC, 20 + i, 7, .004)
    if fine > .7: p.vein(on, f @ Vector((.12, .5, .33)), (.3, 0, 1), .16, .02, VEIN, PLASTIC, 31, 5, .004); p.vein(on, f @ Vector((-.33, .4, .02)), (.5, 0, -1), .28, .022, VEIN, PLASTIC, 33, 6, .004); p.vein(on, f @ Vector((.2, -.4, .3)), (-.5, 0, -1), .5, .03, VEIN, PLASTIC, 35, 7, .004)
    # opinions of the pigeons
    for a, z, r, L in ((-.42, .33 + hat, .060, .30), (-.30, .36 + hat, .045, .16), (2.6, .35 + hat, .05, .22)):
        c, _ = hon.near(at(a, z)); g = f.to_3x3() @ Vector((0, 0, 1)); s = f.to_scale()[0]; p.blot(hon, c, r * s, POO, PLASTIC, .010, 9, 3); p.ribbon(hon, [c, c - g * L * .6 * s, c - g * L * s], [r * .8 * s, r * .55 * s, r * .75 * s], POO, PLASTIC, .012); p.blot(hon, c + Vector((0, 0, .004)), r * .4 * s, 0x5b6048, PLASTIC, .018, 7, 5)
    if nest:   # and one that moved in
        rd = random.Random(4); c = Vector((-.50, .20, .50))
        for i in range(15): a = rd.uniform(0, TAU); R = rd.uniform(.085, .115); z = rd.uniform(-.01, .05); p.tube([c + Vector((math.cos(a + d) * R, math.sin(a + d) * R, z + rd.uniform(-.012, .012))) for d in (-.75, -.25, .25, .75)], .011, rd.choice((0x7a5630, 0x94703e, 0x5f4428)), WOOD, 3)
        p.ball(c.x, c.y, c.z, .10, .10, .035, 0x6b4c2a, MATTE, 10, 4)
        for x, y, q in ((-.03, .02, .3), (.035, -.02, -.5)): p.ball(c.x + x, c.y + y, c.z + .048, .036, .046, .036, 0xb8d0cc, PLASTIC, 9, 6, rz(q))
    p.at(keep); return on


def mayor():
    p = B("s_gr_mayor")
    def belly(q): q.ball(0, .10, 1.60, .60, .60, .56, seg=20, rings=12); q.ball(0, .06, 2.08, .56, .42, .44, seg=18, rings=10); q.tube([(0, 0, 2.35), (0, .02, 2.78)], [.30, .235], 0, 0, 14); q.ball(0, 0, 1.08, .52, .44, .22, seg=16)
    def vest(co, no): x, z, f = np.abs(co[:, 0]), co[:, 2], ss(.2, .35, co[:, 1]); return f * (-.022 * ss(.014, .0, np.abs(co[:, 0] - .035)) * ss(1.1, 1.2, z) + .012 * np.sin(z * 24 + x * 10) * ss(.05, .3, x) * ss(2.0, 1.7, z)) + .03 * ss(.02, 0, np.abs(z - 1.21 + x * .15) - .012) * f
    b = p.clay(belly, marble(0xaaa598, 0, .9, 21), PLASTIC, 1000, .042, 2, vest); bon = Skin(b)
    for i in range(5): p.lathe([(.045, -.01), (.045, .016), (.03, .038), (1e-5, .042)], GOLD, METAL, 10, T(bon.front(-.01, 1.36 + i * .17)[0]) @ aim(bon.front(-.01, 1.36 + i * .17)[1]))
    # the frock coat, cut away in front
    W0 = lambda z: .13 + .27 * ss(2.35, 1.75, z) + .30 * ss(1.55, .8, z)
    def coat(q):
        q.lathe([(1e-5, .60), (.76, .60), (.79, .64), (.76, .85), (.70, 1.15), (.665, 1.42), (.665, 1.70), (.69, 2.0), (.67, 2.25), (.52, 2.45), (.30, 2.58), (.27, 2.66), (1e-5, 2.66)], 0, 0, 40, D(1, .92, 1))
        q.ball(0, .12, 1.65, .66, .565, .50, seg=22, rings=12)
        for s in (-1, 1): q.ball(s * .70, 0, 2.36, .215, .24, .20, seg=16, rings=10)
    def cut(co, no):
        x, y, z = co.T; a = np.arctan2(x, y); o = ss(.045, -.02, np.abs(x) - W0(z)) * (y > 0); k = ss(1.45, .8, z)
        return -.20 * o + (1 - o) * (k * (.045 * np.sin(a * 11 + .6 * np.sin(z * 3)) + .015 * np.sin(a * 23)) + .02 * ss(1.35, 1.45, z) * ss(1.75, 1.5, z) * np.sin(a * 9 + z * 20) + .018 * ss(.55, .75, np.abs(x)) * ss(1.9, 2.2, z) * np.sin(z * 34 + y * 12)) - .030 * ss(.02, 0, np.abs(x)) * (y < -.2) * ss(1.6, 1.4, z) - .035 * ss(.030, .0, np.abs(z - 1.50)) * (1 - o)
    def legroom(co):   # below the waistcoat the opening is deep: his legs stand in it
        x, y, z = co.T; o = ss(.05, -.02, np.abs(x) - W0(z)) * (y > -.1) * ss(1.22, 1.05, z); co = co.copy(); co[:, 1] = y * (1 - o) - .30 * o; co[:, 2] = z + .22 * o * ss(.8, .6, z); return co
    c = p.clay(coat, marble(MARB, .55, 1.0, 1), PLASTIC, 2350, .036, 2, cut, warp=legroom); on = Skin(c)
    for s in (-1, 1):
        L = [(.15, 2.60), (.33, 2.56), (.52, 2.26), (.42, 2.17), (.50, 2.10), (.33, 1.74), (.30, 1.95), (.20, 2.25)]; p.patch(on, [on.front(s * x, z)[0] for x, z in L], marble(MARB2, 0, .6, 8), PLASTIC, .05, (0, -1, 0))
        [p.stud(on, on.front(s * x, z)[0], .04, .035, marble(MARB2, 0, 0), PLASTIC, 10) for x, z in ((.50, 1.72), (.52, 1.50))]; p.stud(on, (s * .15, -.7, 1.52), .045, .04, GOLD, METAL, 10)
        p.patch(on, [on.round(s * a, z)[0] for a, z in ((1.22, 1.32), (1.72, 1.30), (1.72, 1.17), (1.47, 1.13), (1.22, 1.18))], marble(MARB2, 0, .5, 4), PLASTIC, .035)   # pockets
    for i in range(3):   # the jabot: three ruffles of carved lace
        def ruff(u, v, i=i): x = (u - .5) * 2; w = .10 + .055 * i + .045 * v; return (x * w, .37 + .045 * i + .055 * v + (.022 * math.cos(x * 9.5) + .0) * (.3 + v) - .05 * x * x, 2.60 - .105 * i - .15 * v + .035 * x * x)
        p.cloth(12, 2, ruff, marble(0xc6c2b6, 0, 0), PLASTIC, .022)
    p.ball(0, .43, 2.62, .085, .075, .07, marble(0xc6c2b6, 0, 0), PLASTIC, 12, 7); p.ball(0, .50, 2.62, .032, .025, .032, 0xa8282c, WET, 8, 5)
    p.lathe([(.27, 2.52), (.31, 2.55), (.30, 2.76), (.27, 2.77)], marble(0xc6c2b6, 0, .3), PLASTIC, 20, T((0, .01, 0)))
    # the chain of office: the only thing here that was ever polished
    both = Skin(b, c); N = 19; prev = None
    for i in range(N):
        a = -1.42 + i * 2.84 / (N - 1); x, z = math.sin(a) * .60, 2.62 - math.cos(a / 1.05) * .80 - .06; q, no = both.front(x, z) if abs(a) < 1.35 else both.near((x, .0 if abs(a) > 1.5 else .15, 2.62)); q = q + no * .03
        if i % 3 == 1: p.lathe([(.075, -.012), (.075, .014), (.055, .022), (1e-5, .022)], GOLD, METAL, 10, T(q) @ aim(no)); p.ball(*(q + no * .024), .022, .022, .022, (0xa8282c, 0x2b6cb0, 0x2f8a5a)[i // 3 % 3], WET, 7, 4)
        else: p.ring(.044, .016, GOLD, METAL, 8, 4, T(q) @ aim(no) @ rz(a) @ D(1.35, 1, 1))
    q, no = both.front(0, 1.655); m = T(q + no * .035) @ aim(no)
    p.lathe([(.19, -.02), (.195, .01), (.175, .035), (.155, .025), (.15, .015), (1e-5, .03)], GOLD, METAL, 22, m)
    for i in range(12): a = i / 12 * TAU; p.ball(*(m @ Vector((math.cos(a) * .20, math.sin(a) * .20, .005))), .032, .032, .02, GOLD, METAL, 5, 3)
    p.poly([(math.sin(i * PI / 5) * (.115 if i % 2 == 0 else .055), math.cos(i * PI / 5) * (.115 if i % 2 == 0 else .055)) for i in range(10)], .035, m @ T((0, 0, .03)) @ rx(-PI / 2) @ rz(PI), 0xf0c050, METAL, False)
    mayorhead(p, T((0, .0, 3.12)))
    # age: veins, cracks, chips, moss, pigeons
    for i, (a, z, dx, L) in enumerate(((1.0, 2.25, -.6, .6), (-1.2, 1.9, .5, .7), (2.5, 2.2, .5, .8), (3.8, 1.7, -.6, .7), (-1.9, 1.2, .4, .5), (1.7, 1.05, -.3, .4), (.55, 1.75, -.7, .5), (-.35, 1.55, .6, .45), (.75, 2.35, .4, .4))): q, _ = both.round(a, z); p.vein(both, q, (dx * math.cos(a), -dx * math.sin(a), -.8), L, .05, VEIN, PLASTIC, 40 + i, 9, .004)
    for q, d, L, sd in (((-.58, .45, 1.95), (.3, 0, -1), .75, 5), ((-.60, .42, 1.62), (-.7, 0, -.4), .3, 6), ((.45, -.55, 2.3), (-.3, 0, -1), .8, 7)): p.vein(on, q, d, L, .028, 0x46433f, PLASTIC, sd, 10, .006, .9)
    for i, (a, z, r) in enumerate(((.95, .80, .10), (-1.25, .72, .09), (2.9, .75, .11), (1.35, 1.75, .06), (-.80, 1.35, .05))): q, _ = on.round(a, z); p.blot(on, q, r, 0xd0ccc0, MATTE, .008, 8, i); p.blot(on, q, r * .6, 0x9c968a, MATTE, .014, 6, i + 5)   # fresh stone where it broke
    rd = random.Random(3)
    for i in range(16): q, no = on.near((-.56 + rd.gauss(0, .07), -.12 + rd.gauss(0, .09), 2.75)); r = rd.uniform(.03, .06); p.ball(*(q + no * -.004), r, r, r * .55, rd.choice((0x5f7a35, 0x4e6a2c, 0x7c9440)), MATTE, 7, 3, aim(no))
    for x, y, L in ((.72, .04, .42), (.60, .10, .30)): q, _ = on.near((x, y, 2.6)); p.blot(on, q, .07, POO, PLASTIC, .012, 9, 2); p.ribbon(on, [q, q + Vector((.03, .05, -L * .5)), q + Vector((.03, .06, -L))], [.06, .035, .05], POO, PLASTIC, .012)
    return p


def mayleg():
    p = B("s_gr_mayleg")
    def f(q): q.tube([(0, 0, .12), (0, 0, 0), (0, .02, -.3), (0, 0, -.55), (0, 0, -.70)], [.12, .215, .19, .165, .18], 0, 0, 14); q.ball(0, .13, -.74, .175, .30, .105, seg=16); q.ball(0, .30, -.75, .15, .16, .09); q.ball(0, -.06, -.745, .15, .15, .10)
    on = Skin(p.clay(f, lambda co, no: marble(MARB, .0, 1, 6)(co, no) * np.where(co[:, 2] < -.655, .72, 1)[:, None], PLASTIC, 720, .03, 1, lambda co, no: .016 * np.sin(co[:, 2] * 40 + np.sin(np.arctan2(co[:, 0], co[:, 1]) * 2) * 1.5) * ss(-.15, -.35, co[:, 2]) * ss(-.66, -.62, co[:, 2]) - .015 * ss(.012, 0, np.abs(co[:, 2] + .655))))
    q, no = on.ray((0, .27, 0), (0, 0, -1)); p.ring(.065, .017, GOLD, METAL, 4, 4, T(q + no * .012) @ aim(no) @ D(1.25, 1, 1) @ rz(PI / 4)); p.vein(on, (.1, .2, -.1), (.1, 0, -1), .4, .03, VEIN, PLASTIC, 3); p.vein(on, (-.1, -.2, -.2), (-.1, 0, -1), .35, .03, VEIN, PLASTIC, 8)
    # he took a piece of the pedestal with him on each foot
    rd = random.Random(12); n = 13; ring = [(math.cos(i / n * TAU) * rd.uniform(.86, 1.12) * .245, math.sin(i / n * TAU) * rd.uniform(.88, 1.1) * .37 + .10) for i in range(n)]
    vs = [(x * q, (y - .1) * q + .1, z + (rd.uniform(-.02, .015) if j == 1 else 0)) for j, (q, z) in enumerate(((.94, -.95), (1.05, -.87), (.97, -.815))) for x, y in ring] + [(0, .1, -.81)]
    p.mesh(vs, [tuple(reversed(range(n)))] + [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(2) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)], mottle(0x857d6e, .25, 6), MATTE, None, True, .35)
    for x, y in ((.2, .3), (-.21, .0), (-.1, .42)): p.ball(x, y, -.815, .05, .045, .02, MOSS, LEAF, 7, 4)
    return p


def mayarm(s):
    def f():
        p = B("s_gr_mayarm" + ("s" if s > 0 else "")); on = sleeve(p, MARB, .205, .155, .74, PLASTIC, .04, .020, 500, marble(MARB, .35, 1, 14 + s))
        p.lathe([(.14, -.62), (.178, -.625), (.195, -.65), (.20, -.76), (.185, -.78), (.12, -.775)], marble(MARB2, 0, .5, 3), PLASTIC, 20, T((0, .035, 0))); [p.stud(Skin(p.parts[-1][0]), (s * .25, -.03 + i * .09, -.70), .026, .025, GOLD, METAL, 7) for i in (0, 1)]
        p.lathe([(.11, -.77), (.14, -.78), (.15, -.815), (.10, -.82)], marble(0xc6c2b6, 0, 0), PLASTIC, 16, T((0, .035, 0)))
        p.hand(T((0, .035, -.785)), s, marble(MARB, 0, .7, 9), PLASTIC, 1.0, "fist" if s > 0 else "closed", 460)
        p.vein(on, (.2, .1, -.1), (.1, .1, -1), .5, .03, VEIN, PLASTIC, 5); p.vein(on, (-.2, -.1, -.2), (-.1, .1, -1), .4, .022, 0x46433f, PLASTIC, 6)
        if s < 0: return p
        m = T((0, .035, -1.0)) @ rx(-PI / 2)   # the mace of office, along +y
        p.lathe([(1e-5, -.60), (.05, -.59), (.07, -.55), (.05, -.50), (.036, -.49), (.036, -.20), (.05, -.19), (.05, -.16), (.036, -.15), (.036, .20), (.055, .21), (.06, .24), (.04, .26), (.036, .28), (.04, .72), (.075, .74), (.08, .78), (.05, .81), (.06, .86), (.125, .95), (.145, 1.03), (.15, 1.07)], GOLD, METAL, 14, m)
        p.lathe([(.15, 1.06), (.165, 1.07), (.165, 1.10), (.15, 1.11), (1e-5, 1.12)], 0xa8282c, CLOTH, 14, m)
        for i in range(6): a = i / 6 * TAU; d = lambda r, z, a=a: m @ Vector((math.cos(a) * r, math.sin(a) * r, z)); p.tube([d(.15, 1.08), d(.185, 1.15), d(.14, 1.22), d(.03, 1.245)], [.020, .026, .022, .02], GOLD, METAL, 5); p.ball(*d(.165, 1.085), .024, .024, .024, (0x2b6cb0, 0x2f8a5a)[i % 2], WET, 6, 4)
        p.ball(*(m @ Vector((0, 0, 1.275))), .045, .045, .045, GOLD, METAL, 9, 6); return p
    return f


# ================================================================== Vendetta
PINK, ROSE, LIPS, SATIN = 0xe58a9c, 0xc93e62, 0xb3122f, 0xc98210


def rrect(w, h, r, n=5):
    return [(sx * (w / 2 - r) + math.cos(a) * r, sz * (h / 2 - r) + math.sin(a) * r) for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in [(q + i / n) * PI / 2 for i in range(n + 1)]]


def vendface():
    p = B("s_gr_vendface"); W, H, y0 = 1.24, .90, -.08
    # the front plate: soft pink enamel in a chrome frame, a little cushioned
    rings = [(1.0, y0 - .04, .0), (1.0, .0, .0), (.985, .02, .0)]; out = rrect(W, H, .16); n = len(out); vs = [(x * k, y, z * k) for k, y, _ in rings for x, z in out]; N, M = 22, 16
    pl = p.mesh(vs, [tuple(range(n))] + [(r * n + i, (r + 1) * n + i, (r + 1) * n + (i + 1) % n, r * n + (i + 1) % n) for r in range(2) for i in range(n)], PINK, PAINT, None, True, .7, True)
    g = p.mesh([(math.copysign(abs(u) ** .9, u) * W * .49 * (1 - .035 * abs(v) ** 5), .02 + .035 * (1 - u * u) * (1 - v * v), v * H * .49 * (1 - .035 * abs(u) ** 5)) for j in range(M + 1) for i in range(N + 1) for u, v in [(i / N * 2 - 1, j / M * 2 - 1)]], [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(M) for i in range(N)],
               lambda co, no: mix(mix(rgb(0xe99aa8)[None] * (1 + .05 * fbm(co, 3))[:, None], rgb(0xd2607c)[None], ss(.30, -.45, co[:, 2]) * .55), rgb(0xe0506e)[None], .75 * ss(.17, .03, np.hypot(np.abs(co[:, 0]) - .47, (co[:, 2] + .17) * 1.35))), PAINT, None, True, None, True); on = Skin(g)
    p.mesh([(x * (1 + math.cos(b) * .030 / math.hypot(x, z)), .015 + math.sin(b) * .036, z * (1 + math.cos(b) * .030 / math.hypot(x, z))) for x, z in out for b in [j / 6 * TAU for j in range(6)]], [(i * 6 + j, (i + 1) % n * 6 + j, (i + 1) % n * 6 + (j + 1) % 6, i * 6 + (j + 1) % 6) for i in range(n) for j in range(6)], 0xc4ccd4, METAL, None, True, None, True)
    for x in (-1, 1): [p.hexbolt(T((x * .535, .028, z * .365)) @ rx(-PI / 2), .018, STEEL) for z in (-1, 1)]
    for s in (-1, 1):
        e = T((s * .255, .035, .115)) @ rz(-s * .10); R = D(.185, .135, .215)
        p.eye(e @ R, (-s * .10, -.17), iris=0x7a45b8, lid=0x9a4fae, up=.46, low=1.02, slant=-s * .16, seg=18, ir=.56, pupil=.33)
        # lashes that have seen every sad film, thick and swept up
        for i in range(6):
            t = i / 5; a = s * (-.55 + 1.75 * t); L = .10 + .075 * t; b = Vector((math.sin(a) * .195, .115 + .035 * math.cos(a), .115 * math.cos(a) * .55 + .030 + .015 * t)); d = Vector((math.sin(a) * .85 + s * .30, .55, .75)).normalized()
            p.tube([e @ (b - d * .02), e @ (b + d * L * .5 + Vector((0, .02, 0))), e @ (b + d * L + Vector((s * .02, -.01, .045)))], [.019, .014, .002], INK, PLASTIC, 5)
        p.rope([e @ Vector((math.sin(a) * .212, .10 + .06 * math.cos(a), .045 + .085 * math.cos(a))) for a in (-1.35, -.7, 0, .7, 1.35)], .018, INK, PLASTIC, 5, 3)   # the liner
        for i in range(3): a = s * (.1 + i * .42); b = Vector((math.sin(a) * .185, .09, -.17 * math.cos(a) - .02)); p.tube([e @ b, e @ (b + Vector((math.sin(a) * .05 + s * .01, .02, -.055)))], [.010, .002], INK, PLASTIC, 4)
        # brows: sorrow and revenge at once
        p.clay(lambda q: q.tube([(s * .085, .075, .385 - .035), (s * .20, .09, .425), (s * .36, .08, .405), (s * .50, .055, .315)], [.026, .036, .030, .010], 0, 0, 8), 0x5a1838, HAIR, 150, .016, 1)
        # the mascara did not survive the break-up
        for x, w, L in ((.17, .045, .22 + .05 * s), (.27, .06, .36 - .06 * s), (.36, .035, .19)): p.ribbon(on, [(s * x, .05, -.05), (s * (x + .022), .05, -.06 - L * .35), (s * (x + .004), .05, -.06 - L * .7), (s * (x + .018), .05, -.06 - L)], [w, w * .45, w * .55, w * .35, w * .75, .006], 0x54405e, PLASTIC, .006, 3)
    p.lathe([(1e-5, .055), (.012, .025), (.030, -.01), (.032, -.03), (.020, -.055), (1e-5, -.062)], 0x9fd4ee, GLASS, 9, T((.302, .075, -.30))); p.ball(-.40, .045, -.30, .020, .014, .026, 0x9fd4ee, GLASS, 8, 5)   # a tear
    # sulky lips: the lower one sticks out
    def lips(q): q.tube([(-.155, .05, -.305), (-.08, .085, -.245), (-.03, .10, -.232), (0, .10, -.245), (.03, .10, -.232), (.08, .085, -.245), (.155, .05, -.305)], [.012, .038, .044, .036, .044, .038, .012], 0, 0, 10); q.tube([(-.145, .05, -.315), (-.07, .11, -.330), (0, .125, -.334), (.07, .11, -.330), (.145, .05, -.315)], [.012, .050, .058, .050, .012], 0, 0, 10)
    p.clay(lips, lambda co, no: mix(rgb(LIPS)[None], rgb(0xd8385a)[None], ss(.1, .9, no[:, 2] * .5 + no[:, 1] * .6) * .6), WET, 620, .0125, 1); p.ball(.045, .172, -.318, .024, .008, .010, 0xf0b8c4, WET, 7, 4)
    p.stud(on, (-.21, .05, -.235), .017, .014, 0x3a1626, PLASTIC, 7)   # a beauty spot
    # a heart that is no longer whole, and what the technician wrote
    h = lambda s: [(0, -.075)] + [(s * x, z) for x, z in ((.055, -.02), (.085, .03), (.075, .065), (.045, .075), (.015, .055))] + [(0, .038), (s * .014, .01), (-s * .008, -.02), (s * .01, -.045)]
    for s in (-1, 1): p.poly([(x, z) for x, z in h(s)], .03, T((.505 + s * .012, .045, -.33)) @ ry(s * .16), 0xc01c3c, PAINT)
    return p


def vendbow():
    p = B("s_gr_vendbow")
    def shade(co, no): return mix(rgb(SATIN)[None] * (1 + .06 * fbm(co, 5))[:, None], rgb(0x9c5c08)[None], ss(.30, .06, np.abs(co[:, 0])) * .55)
    for s in (-1, 1):
        def loop(q): q.ball(s * .36, 0, .035, .27, .125, .19, seg=18, rings=10, rot=ry(-s * .32)); q.tube([(s * .06, 0, 0), (s * .22, 0, .02)], [.075, .15], 0, 0, 12)
        def pleat(co, no): x = np.abs(co[:, 0]); a = np.arctan2(co[:, 2] - .10 * x, x + .02); return .030 * np.sin(a * 13) * ss(.60, .12, x) + .008 * np.sin(a * 27) * ss(.4, .1, x) - .05 * ss(.10, .02, np.abs(co[:, 2] - .14 * x)) * ss(.42, .60, x)
        p.clay(loop, shade, PAINT, 560, .02, 1, pleat)
        def tail(u, v):   # over the front edge of the machine's top (which is .07 below and .27 in front of the bow), then down
            d = (u - .5) * 2; w = .06 + .065 * v; y = .04 + .31 * min(1, v / .45) + (.018 * math.cos(d * 5 + s) * v); z = -.02 - .035 * min(1, v / .4) - .36 * max(0, v - .42) / .58; x = .05 + v * .17 + .03 * math.sin(v * 6); return (s * x + d * w, y, z + .18 * s * x * 0 + .05 * (1 - abs(d)) * (v > .95))
        p.cloth(6, 10, tail, lambda co, no: mix(rgb(SATIN)[None], rgb(0xb06a08)[None], ss(-.12, -.04, co[:, 2]) * .5), PAINT, .012)
        p.tube([Vector(tail(0, i / 10)) for i in range(11)], .007, 0xf2cf72, PAINT, 3); p.tube([Vector(tail(1, i / 10)) for i in range(11)], .007, 0xf2cf72, PAINT, 3)
    p.clay(lambda q: q.ball(0, .025, 0, .115, .125, .125, seg=16, rings=10), shade, PAINT, 260, .018, 1, lambda co, no: .012 * np.sin(co[:, 0] * 95)); p.lathe([(.05, 0), (.052, .02), (.03, .045), (1e-5, .05)], 0xc01c3c, WET, 12, T((0, .145, 0)) @ rx(-PI / 2)); p.ring(.052, .010, GOLD, METAL, 14, 4, T((0, .15, 0)) @ rx(-PI / 2)); return p


def vleg():
    p = B("s_gr_vleg"); H = -.62   # a stocking, and little boots with a heel
    p.lathe([(1e-5, .13), (.10, .11), (.145, .05), (.155, -.02), (.135, -.10), (.115, -.13)], 0xb01c26, PAINT, 16); p.ring(.118, .024, 0x1a1626, CLOTH, 16, 5, T((0, 0, -.135)))
    k = p.tube([(0, 0, -.08), (0, .005, -.2), (0, .0, -.32), (0, 0, -.42)], [.098, .092, .082, .078], 0x2a2440, CLOTH, 14); on = Skin(k)
    def f(q): q.tube([(0, 0, -.31), (0, 0, -.40), (0, .02, -.47)], [.098, .090, .10], 0, 0, 12); q.tube([(0, .0, -.46), (0, .12, -.52), (0, .25, -.555)], [.105, .11, .075], 0, 0, 12); q.ball(0, .235, -.555, .115, .125, .062, seg=14)
    c = p.clay(f, mottle(0xd88c10, .1, 6), PAINT, 460, .019, 2); bn = Skin(c)
    p.lathe([(.045, H), (.042, H + .05), (.052, H + .11), (.085, H + .17)], 0x7a2414, PLASTIC, 12, T((0, -.055, 0))); p.lathe([(1e-5, H), (.045, H)], 0x1a1626, PLASTIC, 12, T((0, -.055, 0)))
    n = 16; pts = [(math.cos(i / n * TAU) * .108, .225 + math.sin(i / n * TAU) * .150) for i in range(n)]; p.mesh([(x, y, z) for z in (H, H + .032) for x, y in pts], [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 0x7a2414, PLASTIC, None, True, .8)
    p.lathe([(.096, -.325), (.118, -.31), (.124, -.33), (.118, -.365), (.095, -.375)], 0xf0b840, PAINT, 16)
    for z in (-.385, -.425, -.465): y = bn.front(0, z)[0].y; p.tube([(-.045, y - .006, z + .014), (0, y + .010, z), (.045, y - .006, z - .014)], .008, 0x7a2414, CLOTH, 4); p.tube([(-.045, y - .006, z - .014), (0, y + .012, z), (.045, y - .006, z + .014)], .008, 0x7a2414, CLOTH, 4)
    for s in (-1, 1): p.ball(s * .045, .13, -.375, .045, .018, .026, 0x7a2414, CLOTH, 8, 5, ry(s * .4))
    p.ribbon(on, [(0, -.12, z) for z in (-.14, -.2, -.26, -.31)], .012, 0x0e0b18, CLOTH, .006, 1); return p


def varm():
    p = B("s_gr_varm"); G = 0xcbc6ba
    # a puffed satin sleeve, a slim arm, an opera glove
    p.clay(lambda q: q.ball(0, 0, -.01, .185, .185, .165, seg=18, rings=12), lambda co, no: mix(rgb(0xc4233a)[None], rgb(0x7c0f22)[None], ss(.0, -.16, co[:, 2]) * .6), PAINT, 420, .024, 1, lambda co, no: .014 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 11)); p.ring(.112, .024, 0x7c0f22, PAINT, 16, 5, T((0, 0, -.165)))
    p.tube([(0, 0, -.12), (0, -.005, -.28), (0, -.01, -.42)], [.088, .080, .074], 0x2a2440, CLOTH, 12)
    def sl(q): q.tube([(0, 0, -.22), (0, -.01, -.42), (0, .01, -.62), (0, .025, -.78)], [.100, .090, .080, .070], 0, 0, 14)
    k = p.clay(sl, mottle(G, .05, 5), CLOTH, 420, .02, 1, lambda co, no: .008 * np.sin(co[:, 2] * 70 + np.sin(np.arctan2(co[:, 0], co[:, 1])) * 2) * ss(-.28, -.38, co[:, 2])); on = Skin(k)
    for i in range(14): a = i / 14 * TAU; p.ball(math.cos(a) * .100, math.sin(a) * .100, -.215, .034, .034, .024, 0xdcd8cc, CLOTH, 5, 3)
    p.ring(.078, .018, GOLD, METAL, 16, 5, T((0, .022, -.73))); [p.ball(math.cos(a) * .088, .022 + math.sin(a) * .088, -.73, .020, .020, .020, 0xc01c3c, WET, 6, 4) for a in (PI / 2, 0, PI)]
    p.hand(T((0, .028, -.765)) @ rx(.16), .001, mottle(G, .05, 6), CLOTH, .86, "open", 440, 4, None, .019); p.ring(.036, .010, GOLD, METAL, 10, 4, T((0, .062, -.975)) @ rx(.3)); return p


# ================================================================== Quackzilla (the park duck's measures: 3.74 high, front +y)
YEL, YEL2, ORG, ORG2 = 0xbd7f0a, 0x874e06, 0xc4520a, 0x8c3306


def duckbody():
    p = B("s_gr_duckbody")
    def body(q):
        q.ball(0, -.28, 1.12, 1.42, 1.78, 1.12, seg=26, rings=16); q.ball(0, .62, 1.42, 1.16, 1.02, 1.08, seg=22, rings=14); q.tube([(0, .72, 1.9), (0, .95, 2.6)], [.90, .74], 0, 0, 18); q.ball(0, 1.0, 2.9, .88, .88, .84, seg=26, rings=16)
        q.tube([(0, -1.45, 1.4), (0, -1.95, 1.75), (0, -2.12, 2.20), (0, -2.05, 2.42)], [.80, .50, .22, .06], 0, 0, 16)
        for s in (-1, 1): q.ball(s * .56, 1.42, 2.72, .32, .28, .27, seg=16)
    def skin(co, no):   # a toy's seam, a belly with plates, hide with bumps, sore wrinkles round the neck
        x, y, z = co.T; be = ss(.62, .45, np.abs(x) - .10 * ss(2.0, 1.0, z)) * ss(.9, 1.2, y) * ss(2.3, 2.15, z) * ss(.1, .3, z)
        s = -.055 * be * ss(.18, .0, np.abs((z * 4.2 + .35 * np.cos(x * 2.2)) % 1 - .5) * 1) + .030 * be
        cell = np.array([noise.cell_vector(Vector((0, 0, 0))).x * 0 + noise.voronoi(Vector((q[0] * 3.4, q[1] * 3.4, q[2] * 3.4)))[0][0] for q in co])
        hide = (1 - be) * ss(1.4, .6, y) * ss(2.9, 2.4, z) * .020 * ss(.50, .15, cell)
        return s + hide + .035 * ss(.45, .30, np.abs(z - 2.18)) * ss(1.25, .7, y) * np.sin(z * 26) - .03 * ss(.03, 0, np.abs(x)) * ss(-.9, -1.2, y)
    def col(co, no):
        x, y, z = co.T; n = fbm(co, 1.6); c = mix(rgb(YEL)[None] * (1 + .10 * n)[:, None], rgb(YEL2)[None], ss(1.1, .0, z) * .75); c = mix(c, rgb(0x935a08)[None], .85 * ss(.10, .35, fbm(co, 2.6, 5)) * ss(1.2, .3, y))
        be = ss(.62, .50, np.abs(x) - .10 * ss(2.0, 1.0, z)) * ss(.95, 1.2, y) * ss(2.3, 2.15, z) * ss(.1, .3, z); c = mix(c, rgb(0xcfa440)[None], be * .85); return mix(c, rgb(0x8f4a0a)[None], .5 * be * ss(.16, .02, np.abs((z * 4.2 + .35 * np.cos(x * 2.2)) % 1 - .5)))
    b = p.clay(body, col, PLASTIC, 4600, .055, 4, skin); on = Skin(b)
    # wings like a bat's older sister: three layers of rubber feathers, pointed
    for s in (-1, 1):
        def wing(q):
            q.ball(s * 1.36, .02, 1.62, .20, .52, .46, seg=16, rings=10, rot=rx(-.25))
            for i in range(5): t = i / 4; q.tube([(s * 1.38, .20 - t * .25, 1.86 - t * .34), (s * (1.52 - .02 * i), -.45 - t * .02, 1.80 - t * .36), (s * (1.50 - .04 * i), -1.18 + t * .22, 1.98 - t * .42)], [.20, .185, .03], 0, 0, 10)
        p.clay(wing, lambda co, no: mix(rgb(0xb27608)[None] * (1 + .12 * fbm(co, 3))[:, None], rgb(ORG2)[None], ss(-.55, -1.15, co[:, 1]) * .8), PLASTIC, 700, .05, 2, lambda co, no: .022 * np.sin((co[:, 2] + co[:, 1] * .22) * 38) * ss(-.0, -.4, co[:, 1]))
    # the kaiju's plates down the back: one big row, two small ones
    def plate(c, dr, h, w, yaw=0, lean=0):
        o = [(-.50, -.12), (-.62, .22), (-.40, .20), (-.46, .56), (-.20, .52), (-.06, 1.0), (.10, .60), (.34, .66), (.30, .30), (.56, .34), (.50, -.12)]; m = T(c) @ rz(yaw) @ aim(dr, (0, 1, 0)) if False else None
        z = Vector(dr).normalized(); xx = Vector((1, 0, 0)); xx = (xx - z * xx.dot(z)).normalized() if yaw == 0 else (Vector((math.cos(yaw), math.sin(yaw), 0)) - z * Vector((math.cos(yaw), math.sin(yaw), 0)).dot(z)).normalized(); yy = z.cross(xx); M = Matrix((( *(yy * w), ), (*(xx * 1.0),), (*(z * h),))).transposed().to_4x4(); M.translation = Vector(c)
        n = len(o); vs = [(x * .86, sg * .085, 0 + z_ * .9) for sg in (1, -1) for x, z_ in o] + [(x * 1.0, 0, z_) for x, z_ in o] + [(-.02, .13, .22), (-.02, -.13, .22)]; F = []
        for i in range(n): j = (i + 1) % n; F += [(i, j, 3 * n), (n + j, n + i, 3 * n + 1), (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 2 * n + j, 2 * n + i)]
        lo, hi = Vector(c), h; p.mesh(vs, F, lambda co, no: mix(mix(rgb(ORG2)[None], rgb(ORG)[None], ss(0, .45 * hi, (co - np.array(lo)) @ np.array(z))), rgb(0xf0b030)[None], ss(.5 * hi, .95 * hi, (co - np.array(lo)) @ np.array(z))), PLASTIC, M, True, .55, True)
    for y, z, dy, dz, h, w in ((.66, 3.66, -.55, 1, .34, .30), (.28, 3.40, -.9, .75, .46, .40), (.02, 2.92, -1, .45, .58, .48), (-.16, 2.36, -.9, .75, .74, .62), (-.78, 2.14, -.35, 1, .82, .72), (-1.42, 1.98, -.35, 1, .64, .60), (-1.90, 2.06, -.9, .6, .40, .40)): c, _ = on.near((0, y, z)); d = Vector((0, dy, dz)).normalized(); plate(c - d * .05, d, h, w)
    for s in (-1, 1):
        for y, z, h in ((.10, 2.55, .30), (-.40, 2.2, .38), (-1.02, 2.05, .36)): c, no = on.near((s * .62, y, z)); d = (no + Vector((0, -.35, .2))).normalized(); plate(c - d * .04, d, h, h * .9, 0)
    # the upper beak, wide open below; the lower one is s_gr_duckjaw
    def beak(q): q.ball(0, 1.82, 2.86, .50, .46, .17, seg=20, rings=10); q.ball(0, 2.22, 2.84, .47, .46, .105, seg=20, rings=10); q.ball(0, 2.50, 2.82, .34, .24, .09, seg=16); q.ball(0, 1.80, 3.02, .22, .32, .16, seg=14); q.ball(0, 2.64, 2.77, .12, .09, .10)
    p.clay(beak, lambda co, no: mix(rgb(ORG)[None] * (1 + .10 * fbm(co, 4))[:, None], rgb(0xb84406)[None], ss(2.72, 2.60, co[:, 1]) * -0 + ss(.1, -.6, no[:, 2]) * .6), PLASTIC, 700, .038, 3, lambda co, no: -.022 * ss(.035, .0, np.abs(np.abs(co[:, 0]) - .30 + .06 * (co[:, 1] - 2))) * ss(.3, .8, no[:, 2]))
    for i in range(9):   # teeth: rubber, round, quite unnecessary
        a = -1.28 + i * .32; x, y = math.sin(a) * .40, 2.06 + math.cos(a) * .56; r = .055 - .008 * abs(i % 2); p.lathe([(r, 0), (r * .9, .05), (r * .45, .12), (1e-5, .135)], 0xd8d0bc, PLASTIC, 8, T((x, y, 2.79)) @ rx(PI))
    for s in (-1, 1): p.ball(s * .12, 2.36, 2.955, .035, .065, .022, 0x5c1e06, PLASTIC, 9, 5, rz(s * .3)); p.rope([(s * .07, 2.24, 2.945), (s * .13, 2.30, 2.975), (s * .19, 2.38, 2.96)], [.02, .032, .016], ORG, PLASTIC, 6, 2)
    p.ball(0, 1.72, 2.60, .43, .34, .22, 0x5c1216, WET, 16, 8)   # the throat
    # eyes that have been woken up
    for s in (-1, 1):
        p.eye(T((s * .40, 1.60, 3.17)) @ rz(-s * .38) @ D(.245, .19, .265), (-s * .16, -.02), white=0xe2dcc6, iris=0xc23a10, lid=0xb87408, lidk=PLASTIC, up=.34, low=.66, slant=s * .42, pupil=.24, ir=.55, seg=18)
        p.rope([(s * .16, 1.76, 2.97), (s * .33, 1.80, 2.915), (s * .52, 1.70, 2.93)], [.012, .024, .010], 0x9a5a08, PLASTIC, 5, 3)
        p.ball(s * .70, 1.56, 2.74, .16, .10, .11, 0xe07058, PLASTIC, 14, 7, rz(-s * .80))
        # webbed feet, with claws of the softest rubber
        def foot(q):
            q.tube([(s * .50, .70, .55), (s * .60, 1.02, .30), (s * .66, 1.30, .14)], [.30, .25, .17], 0, 0, 10)
            for a in (-.50, 0, .50): q.tube([(s * .66, 1.25, .13), (s * .66 + math.sin(a) * .42, 1.25 + math.cos(a) * .46, .10), (s * .66 + math.sin(a) * .62, 1.25 + math.cos(a) * .72, .075)], [.13, .105, .085], 0, 0, 10)
            q.poly([(-.10, 0), (-.36, .60), (-.18, .60), (0, .74), (.18, .60), (.36, .60), (.10, 0)], .12, T((s * .66, 1.22, .085)) @ rx(-PI / 2) , 0, 0)
        p.clay(foot, lambda co, no: mix(rgb(ORG)[None] * (1 + .1 * fbm(co, 4))[:, None], rgb(ORG2)[None], ss(.12, .0, co[:, 2]) * .6), PLASTIC, 420, .042, 2)
        for a in (-.50, 0, .50): c = Vector((s * .66 + math.sin(a) * .66, 1.25 + math.cos(a) * .77, .085)); d = Vector((math.sin(a), math.cos(a), -.10)); p.lathe([(.075, -.03), (.065, .05), (.025, .14), (1e-5, .155)], 0xd8d0bc, PLASTIC, 9, T(c) @ aim(d))
    # a toy's life: a bicycle patch, a plaster, scratches, the plug
    c, no = on.near((1.35, .85, 1.55)); q = [on.near(c + aim(no) @ Vector((math.cos(a) * .24, math.sin(a) * .24, 0)))[0] for a in [i / 14 * TAU for i in range(14)]]; p.patch(on, q, 0xb8342a, MATTE, .022, None, (1, .6)); p.blot(on, c, .12, 0xb8b09c, MATTE, .062, 10, 1)
    for sg in (-1, 1):
        c, no = on.near((-.62, 1.32, 1.95)); m = aim(no) @ rz(.8 * sg); q = [(m @ Vector((x, y, 0))) + c for x, y in rrect(.42, .13, .06, 3)]; p.patch(on, q, 0xd2a27c, CLOTH, .018 + .010 * (sg > 0), None, (1, .5))
    for i in range(3): p.ribbon(on, [(-1.18 + i * .10, .92 + i * .09, 1.55 - i * .02), (-1.12 + i * .10, 1.02 + i * .09, 1.32), (-1.10 + i * .10, 1.02 + i * .09, 1.10)], [.004, .045, .004], 0x7a3c06, MATTE, .006, 3)
    c, no = on.near((0, -1.75, .85)); m = T(c) @ aim(no); p.lathe([(.20, -.02), (.21, .02), (.18, .05), (.13, .05), (.12, .03), (1e-5, .03)], 0xb8bcc0, METAL, 16, m); p.lathe([(.075, .03), (.08, .09), (.06, .12), (1e-5, .125)], 0x33343c, PLASTIC, 12, m)   # the squeaker
    return p


def duckcrest():
    p = B("s_gr_duckcrest")   # brows at 0, the crest on the head behind them (z .4 .. 1.3, y -.75)
    for s in (-1, 1):
        def brow(q): q.tube([(s * .09, .20, -.09), (s * .30, .22, .06), (s * .56, .13, .22), (s * .80, -.10, .27)], [.10, .125, .105, .03], 0, 0, 10); q.ball(s * .12, .20, -.06, .11, .10, .10)
        p.clay(brow, lambda co, no: mix(rgb(0x7a3608)[None] * (1 + .15 * fbm(co, 6))[:, None], rgb(0xb85c10)[None], ss(.2, .9, no[:, 2]) * .7), PLASTIC, 330, .032, 2, lambda co, no: .018 * np.sin((np.abs(co[:, 0]) * 1.0 - co[:, 2] * .4) * 32))
    for x, y, h, r, le in ((0, -.62, .92, .19, .0), (.24, -.70, .70, .155, .42), (-.24, -.70, .70, .155, -.42), (.42, -.84, .46, .12, .75), (-.42, -.84, .46, .12, -.75), (0, -.34, .52, .13, .0)):
        z = .36 - abs(x) * .22; f = lambda q: q.rope([(x, y, z), (x + le * .22, y - .04, z + h * .35), (x + le * .50, y - .22, z + h * .72), (x + le * .62, y - .46, z + h * .98)], 0, 0, 0) if False else q.tube(smooth([(x, y, z), (x + le * .22, y + .02, z + h * .35), (x + le * .50, y - .12, z + h * .74), (x + le * .66, y - .38, z + h * .98)], 2), [r * a for a in (1, 1.1, 1.05, .85, .55, .32, .05)], 0, 0, 10)
        p.clay(f, lambda co, no, z=z, h=h: mix(mix(rgb(ORG2)[None], rgb(ORG)[None], ss(z, z + h * .5, co[:, 2])), rgb(0xf0b030)[None], ss(z + h * .45, z + h, co[:, 2])), PLASTIC, 260, .034, 1, lambda co, no: .012 * np.sin(np.arctan2(co[:, 0] - x, co[:, 1] - y) * 6))
    return p


def duckjaw():
    p = B("s_gr_duckjaw")
    def jaw(q): q.ball(0, .02, .0, .42, .36, .13, seg=18, rings=9); q.ball(0, .36, -.01, .43, .46, .095, seg=20, rings=9); q.ball(0, .60, .0, .32, .22, .085, seg=16)
    p.clay(jaw, lambda co, no: mix(rgb(0xc8500a)[None] * (1 + .1 * fbm(co, 4))[:, None], rgb(0x8a1c20)[None], ss(.5, .85, no[:, 2]) * ss(.42, .34, np.hypot(co[:, 0], (co[:, 1] - .25) * .72))), PLASTIC, 620, .036, 2, lambda co, no: -.05 * ss(.5, .9, no[:, 2]) * ss(.42, .30, np.hypot(co[:, 0], (co[:, 1] - .25) * .72)))
    p.clay(lambda q: [q.tube([(0, -.05, .06), (0, .25, .085), (0, .50, .075), (0, .62, .10)], [.16, .20, .17, .09], 0, 0, 12)], mottle(0xe0566a, .1, 5), WET, 300, .03, 2, lambda co, no: -.03 * ss(.03, 0, np.abs(co[:, 0])) * ss(.3, .8, no[:, 2]))
    for i in range(8): a = -1.12 + i * .32; x, y = math.sin(a) * .36, .30 + math.cos(a) * .46; r = .048; p.lathe([(r, 0), (r * .9, .045), (r * .45, .10), (1e-5, .112)], 0xd8d0bc, PLASTIC, 8, T((x, y, .055)))
    return p


# ================================================================== what they throw (many at once: small)
def head():
    p = B("s_gr_head"); mayorhead(p, T((0, 0, .82)) @ D(1.68), .52, .5, False)
    on = Skin(p.parts[0][0]); p.lathe([(1e-5, -.03), (.34, -.02), (.40, .04), (.42, .16), (.40, .24)], marble(0x9c968a, 0, 0), MATTE, 10, T((0, .02, .0)))   # where it came off
    p.vein(on, (-.5, .6, 1.3), (.4, 0, -1), .8, .04, 0x46433f, PLASTIC, 3, 7); return p


def pigeon():
    p = B("s_gr_pigeon"); G = 0x7d8698
    def f(q): q.ball(0, -.02, .54, .285, .46, .27, G, seg=14, rings=9, rot=rx(.30)); q.ball(0, .18, .66, .22, .22, .24, 0x6a7a86); q.tube([(0, .22, .70), (0, .34, .98)], [.19, .14], 0x4f8a78, 0, 10); q.ball(0, .37, 1.02, .175, .185, .185, 0x55617c, seg=12); q.tube([(0, -.38, .52), (0, -.82, .50)], [.15, .06], 0x565f74, 0, 8); q.ball(0, -.72, .50, .17, .22, .035, 0x3f4659)
    p.clay(f, None, PLASTIC, 420, .032, 2)
    for s in (-1, 1):
        w = s * .30; p.clay(lambda q: [q.ball(w, -.05, .60, .07, .34, .20, 0x8d96a8, seg=12, rot=rx(.30)), q.tube([(w, -.25, .58), (s * .24, -.66, .56)], [.12, .02], 0x3f4659, 0, 8)], None, PLASTIC, 110, .03, 1); p.ribbon(Skin(p.parts[-1][0]), [(s * .4, .10, .50), (s * .4, -.10, .52), (s * .4, -.28, .55)], .05, 0x3a4054, HAIR, .01, 2)
        p.eye(T((s * .115, .475, 1.07)) @ rz(-s * .62) @ D(.075, .06, .08), (0, 0), white=0xd8761a, iris=None, lid=0x55617c, lidk=HAIR, up=.42, slant=s * .35, pupil=.5, seg=8)
        p.tube([(s * .12, .02, .32), (s * .13, .06, .02)], .026, 0xd86478, SKIN, 5); [p.tube([(s * .13, .05, .025), (s * .13 + math.sin(a) * .12, .05 + math.cos(a) * .15, .018)], [.026, .014], 0xd86478, SKIN, 4) for a in (-.6, 0, .6)]
    p.lathe([(.062, -.02), (.052, .06), (.022, .15), (1e-5, .17)], 0x3c3a44, PLASTIC, 8, T((0, .52, 1.0)) @ aim((0, 1, -.28))); p.ball(0, .555, 1.055, .05, .04, .03, 0xd8d4c8, PLASTIC, 7, 4); return p


def duckling():
    p = B("s_gr_duckling"); Y = 0xc48a10
    def f(q): q.ball(0, -.05, .42, .37, .45, .33, seg=14, rings=9); q.ball(0, .28, .98, .295, .29, .29, seg=14, rings=9); q.tube([(0, .12, .6), (0, .24, .85)], [.24, .22], 0, 0, 10); q.tube([(0, -.40, .48), (0, -.58, .68)], [.17, .03], 0, 0, 8); [q.ball(s * .36, -.10, .47, .07, .24, .15, rot=rx(-.35)) for s in (-1, 1)]
    p.clay(f, lambda co, no: mix(rgb(Y)[None] * (1 + .1 * fbm(co, 4))[:, None], rgb(0xb06a0c)[None], ss(.35, .08, co[:, 2]) * .6), PLASTIC, 360, .035, 2)
    p.clay(lambda q: [q.ball(0, .60, .955, .135, .19, .042), q.ball(0, .56, .895, .11, .14, .035)], ORG, PLASTIC, 80, .022, 1)
    for s in (-1, 1): p.eye(T((s * .135, .49, 1.075)) @ rz(-s * .35) @ D(.085, .06, .095), (-s * .1, 0), iris=None, lid=0xb87408, lidk=HAIR, up=.46, slant=s * .38, pupil=.62, seg=8); p.poly([(-.03, -.08), (-.11, .16), (0, .22), (.11, .16), (.03, -.08)], .05, T((s * .20, .10, .03)) @ rx(-PI / 2), ORG, PLASTIC); p.tube([(s * .17, .02, .16), (s * .19, .08, .04)], .035, ORG, PLASTIC, 5)
    for a in (-.4, .05, .45): p.tube([(0, .24, 1.24), (a * .16, .18, 1.35), (a * .42, .10, 1.42)], [.03, .022, .004], Y, HAIR, 5)
    return p


def can(i):
    C, C2, name = ((0xc4281c, 0xe0b030, "GRRR"), (0x1f8a56, 0xe0c020, "SOUR"), (0x2358a8, 0x8fc4e8, "SNIFF"))[i]
    def f():
        p = B("s_gr_can%d" % i); m = rx(-PI / 2) @ T((0, 0, -.52)); A = 0xb4bac2   # it lies along y, 1.0 long
        p.lathe([(1e-5, .03), (.19, .03), (.215, .0), (.235, .015), (.285, .075)], A, METAL, 14, m)
        for a, b, c, r in ((.075, .19, C2, .30), (.19, .80, C, .30), (.80, .935, C2, .30)): p.lathe([(.285 if a < .1 else r, a), (r, a + (.025 if a < .1 else 0)), (r, b - (.025 if b > .9 else 0)), (.285 if b > .9 else r, b)], c, PAINT, 18, m)
        p.lathe([(.285, .935), (.24, .985), (.245, 1.03), (.232, 1.04), (.21, 1.0), (1e-5, 1.0)], A, METAL, 14, m); p.lathe([(.07, 1.0), (.07, 1.012), (1e-5, 1.015)], 0x23242c, PLASTIC, 7, m @ T((0, .10, 0))); p.ring(.045, .014, 0xd0d4da, METAL, 6, 3, m @ T((0, -.03, 1.018)) @ D(1, 1.5, 1))
        for s in (1, -1):   # a face on either side: the drink feels what its name says
            on = lambda y, z, off=.012, s=s: Vector((s * math.sqrt(max(0, .303 ** 2 - z * z)) + s * off, y, z)); n = 14
            q = [on(-.03 + .27 * math.cos(a), .175 * math.sin(a), .006) for a in [j / n * TAU for j in range(n)]]; p._out(p.mesh(q + [on(-.03, 0, .010)], [(j, (j + 1) % n, n) for j in range(n)], 0xd2cdbf, PLASTIC), (s, 0, 0))
            t = p.text(name, .15 if i < 2 else .13, I4, (0x8a160e, 0x14603a, 0x183c78)[i], PLASTIC, 0, 1)
            for v in t.data.vertices: v.co = on(-.03 - s * v.co.x, v.co.z - .055, .020)
            p._out(t, (s, 0, 0))
            for e in (-1, 1): c = on(-.03 + e * .075, .065, .012); p.ball(*c, .012, .032, .038, 0x1d1a2c, WET, 7, 4); p.tube([on(-.03 + e * .125, .115 if i == 0 else .10, .018), on(-.03 + e * .03, .095 if i == 0 else .13, .018)], .010, 0x1d1a2c, PLASTIC, 3)
        return p
    return f


# ------------------------------------------------------------------ all of them, and how they stand together (joints as in cft-grudge.js)
SETS = dict(press=(press, valve, pleg, parm(-1), parm(1)), mayor=(mayor, mayleg, mayarm(-1), mayarm(1)), vend=(vendface, vendbow, vleg, varm), duck=(duckbody, duckcrest, duckjaw), small=(head, pigeon, duckling, can(0), can(1), can(2)))
MOST = {"s_gr_press": 10000, "s_gr_pleg": 760, "s_gr_parm": 1050, "s_gr_parmh": 1850, "s_gr_mayor": 9400, "s_gr_mayleg": 800, "s_gr_mayarm": 1050, "s_gr_mayarms": 1850, "s_gr_vendface": 3500, "s_gr_vendbow": 1600,
        "s_gr_vleg": 1050, "s_gr_varm": 1500, "s_gr_duckbody": 7300, "s_gr_duckcrest": 1500, "s_gr_duckjaw": 900, "s_gr_can0": 560, "s_gr_can1": 560, "s_gr_can2": 560, "s_gr_head": 1700, "s_gr_pigeon": 900, "s_gr_duckling": 760}
DIST = {"s_gr_press": .45, "s_gr_mayor": .5, "s_gr_duckbody": .8, "s_gr_vendface": .25, "s_gr_vendbow": .25}


def stand(k, o):
    """[(object, matrix)] of a boss, arms a little out."""
    g = lambda n: o["s_gr_" + n]; A = lambda s, x, z, a=.24, b=.22: T((s * x, 0, z)) @ ry(-s * b) @ rx(a)
    if k == "press": return [(g("press"), I4), (g("valve"), T((0, .92, 1.7)))] + [(g("pleg"), T((s * .36, 0, .72)) @ rx(.2 * s)) for s in (-1, 1)] + [(g("parm"), A(-1, 1.0, 2.3)), (g("parmh"), A(1, 1.0, 2.3, .6))]
    if k == "mayor": return [(g("mayor"), I4)] + [(g("mayleg"), T((s * .32, 0, .95))) for s in (-1, 1)] + [(g("mayarm"), A(-1, .82, 2.4)), (g("mayarms"), A(1, .82, 2.4, .5))]
    if k == "vend":
        if "box" not in o: q = B("box"); q.box(1.45, 1.17, 2.95, 0, 0, 2.05, 0xb8202a, PAINT, .04); o["box"] = q.join()
        return [(o["box"], I4), (g("vendface"), T((0, .74, 2.75))), (g("vendbow"), T((.35, .35, 3.72)) @ ry(.2))] + [(g("vleg"), T((s * .42, 0, .62))) for s in (-1, 1)] + [(g("varm"), A(s, .9, 2.2, .5 if s > 0 else .1)) for s in (-1, 1)]
    if k == "duck": return [(g("duckbody"), I4), (g("duckcrest"), T((0, 1.62, 3.28)) @ D(.95)), (g("duckjaw"), T((0, 2.05, 2.42)) @ rx(-.05))]
    return [(g(n), T((x, 0, .4 if "can" in n else 0)) @ (rz(.7) if "can" in n else I4)) for n, x in (("head", -2.6), ("pigeon", -1.1), ("duckling", 0), ("can0", 1.1), ("can1", 2.0), ("can2", 2.9))]


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    bake(objs, DIST, low=.42)
    for o in objs:
        if o.name in MOST: slim(o, MOST[o.name])
    if not want: write(OUT, objs)
    else: [print("PIECE", o.name, tris(o)) for o in objs]
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        for k in want or SETS:
            s = stand(k, o); W, H, M = dict(press=(3.2, 4, 1.85), mayor=(3.0, 4.7, 2.2), vend=(3.0, 4.4, 2.05), duck=(5.4, 5, 2.3), small=(6.6, 2.6, 1.1))[k]
            sheet(os.path.join(shots, k + ".png"), s, (0, 35, 90, 180) if k != "small" else (0, 40, 180), H, W, M, 620 if k != "small" else 800)
            fz, fw = dict(press=(2.95, 1.9), mayor=(3.35, 1.9), vend=(2.8, 1.7), duck=(2.95, 2.8), small=(.7, 6.6))[k]
            if k != "small": sheet(os.path.join(shots, k + "-face.png"), s, (0, 40), fw, fw * 1.15, fz, 760)


if __name__ == "__main__": main()
