"""The second half of tools/models_vil5.py: what the Tax Man's powers are made of, and what the Marble Mayor, Percy and Barkimedes throw or leave.
Same names, sizes, origins and fronts (+y here) as the shapes in cft-taxman.js, cft-grudge.js and cft-payback.js. The Mayor's cans are in mod-boss3."""
from vil5_kit import *
from models_boss3 import marble, boot, MARB, MARB2, MOSS, VEIN

RED, LEATH, LEATH2, WOODC, WOOD2, PAPERC = 0xc4182a, 0x8c4a22, 0x552a12, 0x8a5226, 0x5a3014, 0xd9d4c4
UPR = rx(PI / 2)      # letters that lie on the ground, or on a lid
PLUS = [(-.5, -.16), (-.16, -.16), (-.16, -.5), (.16, -.5), (.16, -.16), (.5, -.16), (.5, .16), (.16, .16), (.16, .5), (-.16, .5), (-.16, .16), (-.5, .16)]


def leather(z0, z1):
    return lambda co, no: mix(mix(rgb(LEATH)[None] * (1 + .16 * fbm(co, 1.6))[:, None], rgb(LEATH2)[None], ss(z1, z0, co[:, 2]) * .5), rgb(0xc07a40)[None], ss(.25, .5, fbm(co, 3, 4)) * .3)


# ---------------------------------------------------------------- the Tax Man's
def opencase():
    p = V("s_tax_opencase"); hide = leather(-.2, .5)
    p.soft(3.2, 2.3, .50, .13, hide, CLOTH, T((0, 0, .255)), (3, 2, 1), .03); a = p.parts[-1][0]; p.firm.append(a); on = Skin(a)
    n = 32; vs = []      # the lip of the mouth, a soft gum inside it
    def rim(i, k, z): t = i / n * TAU; c, s = cos(t), sin(t); q = (abs(c) ** 4.5 + abs(s) ** 4.5) ** (-1 / 4.5); return (c * q * (1.65 - k), s * q * (1.20 - k), z)
    P = [(0, .43), (-.02, .50), (.0, .57), (.10, .625), (.19, .60), (.24, .55)]; m = len(P); p.mesh([rim(i, k, z) for i in range(n) for k, z in P], [(i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)], mottle(LEATH2, .2, 4), CLOTH, None, True, None, True)
    p.mesh([rim(i, k, z) for i in range(n) for k, z in ((.20, .56), (.34, .575), (.6, .53))] + [(0, 0, .50)], [(i * 3 + j, (i + 1) % n * 3 + j, (i + 1) % n * 3 + j + 1, i * 3 + j + 1) for i in range(n) for j in range(2)] + [(i * 3 + 2, (i + 1) % n * 3 + 2, 3 * n) for i in range(n)], mottle(0x9a2434, .15, 5), WET, None, True, None, True)
    L = T((0, -1.3, 1.55)) @ rx(-.2)      # the lid, thrown back
    p.soft(3.2, .40, 2.2, .13, hide, CLOTH, L, (3, 1, 2), .03); p.firm.append(p.parts[-1][0]); p.soft(2.92, .10, 1.94, .045, mottle(0x7a1626, .14, 3), WET, L @ T((0, .185, .0)), (3, 1, 2), .03)
    for i in range(4): p.tube([L @ Vector((x, .235 + .03 * cos(x * 1.1), -.86 + i * .155 + .05 * x * x)) for x in (-1.1, -.6, 0, .6, 1.1)], [.02, .045, .05, .045, .02], 0x942034, WET, 5)      # ridges of its palate
    for x in (-1, 1):
        for q, z in ((L, 1.0), (I4, .10)): p.soft(.42, .56 if z > .5 else 2.44, .42 if z > .5 else .34, .10, BRASS, METAL, q @ T((x * 1.44, 0, .95 if z > .5 else .16)), warp=(lambda v, x=x: (v.x + (-x * .12 if v.x * x < 0 and v.z < 0 else 0), v.y, v.z)) if z > .5 else None)
    for s in (-1, 1): p.stitches(on, [(s * .1, 1.3, .40), (s * 1.15, 1.3, .40)], 9, .085, .022, 0xd8b070, CLOTH, .008); p.ring(.10, .03, BRASS, METAL, 12, 5, T((s * .62, 1.19, .30)) @ rx(PI / 2) @ D(1, 1.5, 1))
    p.soft(.52, .09, .30, .035, BRASS, METAL, T((0, 1.185, .30))); p.lathe([(.055, 0), (1e-5, .006)], INK, METAL, 9, T((0, 1.232, .33)) @ rx(-PI / 2)); p.box(.045, .012, .11, 0, 1.232, .27, INK, METAL, 0)
    # it sees you
    for s in (-1, 1):
        r = .40 if s < 0 else .33; m = L @ T((s * .68, .20, .30)); p.lathe([(r * 1.02, .0), (r * 1.26, .03), (r * 1.28, .09), (r * 1.10, .13)], BRASS, METAL, 20, m @ rx(-PI / 2)); p.eye(m @ rx(-.10) @ D(r, r * .9, r), (-s * .18, -.22), white=0xe6dec8, iris=0xd89a1c, lid=LEATH, lidk=CLOTH, up=.55, low=.80, slant=s * .40, pupil=.24, ir=.54, seg=12)
        p.clay(lambda q: q.worm([(s * .26, .30, .60), (s * .60, .36, .76 - .03 * s), (s * 1.02, .28, .80)], [.07, .11, .04], 4), LEATH2, CLOTH, 100, .05, 2); p.parts[-1][0].data.transform(L)
    for s in (-1, 1): p.box(.24, .03, 2.0, s * .85, 0, 0, mottle(LEATH2, .2, 4), CLOTH, .01, None); p.parts[-1][0].data.transform(L @ T((0, -.235, 0)))
    p.text("C.D.", .55, L @ T((0, -.238, .1)) @ rz(PI), GOLD, METAL, 0, 1)
    for i in range(10):
        x = (i - 4.5) * .31; h = .40 + .06 * ((i * 7) % 3 - 1)
        if i not in (6, 7): p.fang((x, 1.06, .56), (x + .02 * ((i % 3) - 1), .97, .60 + h), .125, mottle(0xe2d8ba, .08, 5), bend=(0, .07, 0))
        g = i == 3; a = L @ Vector((x, .10, 1.06)); p.fang(a, a + Vector((0, .40 + .08 * (i % 2), -.10)), .125, GOLD if g else mottle(0xe2d8ba, .08, 5), METAL if g else PLASTIC, bend=(0, .02, .08))
    def tg(q): q.worm([(.62, .55, .50), (.62, .92, .62), (.64, 1.20, .62), (.68, 1.36, .44), (.72, 1.40, .20)], [.20, .24, .25, .24, .17], 5, (1.15, .45, .62), 10)
    p.clay(tg, lambda co, no: mix(rgb(0xd04c5c)[None] * (1 + .08 * fbm(co, 5))[:, None], rgb(0x8a2034)[None], ss(.05, 0, np.abs(co[:, 0] - .66))), WET, 260, .05, 2, lambda co, no: -.03 * ss(.06, 0, np.abs(co[:, 0] - .66))); return p


def bigstamp():
    p = V("s_tax_bigstamp"); w = grain(0x7a4520, 0x44220c, 0, 1.6, .8); w2 = grain(0x9a5c2a, 0x5e3414, 2, 2.2, .8)
    p.soft(5.2, 3.4, .34, .10, mottle(RED, .14, 1.4), PLASTIC, T((0, 0, .17)), (3, 2, 1)); p.soft(4.7, 3.0, .60, .11, w, WOOD, T((0, 0, .62)), (3, 2, 1)); p.soft(4.86, 3.16, .10, .04, BRASS, METAL, T((0, 0, .40))); p.soft(4.2, 2.6, .24, .10, w, WOOD, T((0, 0, .99)), (1, 1, 1))
    p.lathe([(.98, 1.08), (.96, 1.16), (.74, 1.22), (.58, 1.40), (.45, 1.75), (.41, 2.02), (.46, 2.42), (.62, 2.68), (.80, 2.86), (.88, 3.05), (.86, 3.25), (.70, 3.47), (.42, 3.61), (1e-5, 3.66)], w2, WOOD, 26); p.lathe([(.52, 1.27), (.70, 1.30), (.74, 1.36), (.70, 1.44), (.50, 1.47)], BRASS, METAL, 24)
    for z in (2.52, 2.60): p.ring(.55 + (z - 2.52) * .9, .022, BRASS, METAL, 22, 4, T((0, 0, z)))
    for s in (1, -1): f = T((0, s * 1.50, .64)) @ (I4 if s > 0 else rz(PI)); p.soft(2.3, .06, .40, .025, 0xd8ceb4, METAL, f); p.text("OVERDUE", .34, f @ T((0, .036, 0))  , RED, PLASTIC, 0, 1)
    for x in (-1, 1):
        for y in (-1, 1): p.box(.5, .5, .30, x * 2.16, y * 1.31, .74, BRASS, METAL, .07); p.lathe([(.07, 0), (.05, .035), (1e-5, .045)], GOLD2, METAL, 7, T((x * 2.16, y * 1.31, .885)))
    return p


def percent():
    p = V("s_tax_percent"); ST = lambda co, no: mix(rgb(0x98a2b2)[None] * (1 + .10 * fbm(co, 4))[:, None], rgb(0xdfe5ee)[None], ss(1.05, 1.34, np.hypot(co[:, 0], co[:, 1])))
    N = 12; O = []      # the saw: one plate with hooked teeth
    for i in range(N):
        a = i / N * TAU
        for da, r in ((0, 1.02), (.06, 1.36), (.20, 1.22), (.36, 1.08)): O.append((cos(a + da) * r, sin(a + da) * r))
    m = len(O); I = [(x / math.hypot(x, y) * .93, y / math.hypot(x, y) * .93) for x, y in O]; vs = [(x, y, h) for x, y in O for h in (.012,)] + [(x * .93, y * .93, .055) for x, y in O] + [(x, y, .045) for x, y in I] + [(x, y, -.045) for x, y in I] + [(x * .93, y * .93, -.055) for x, y in O]
    p.mesh(vs, [(r * m + i, r * m + (i + 1) % m, (r + 1) % 5 * m + (i + 1) % m, (r + 1) % 5 * m + i) for r in range(5) for i in range(m)], ST, METAL, None, True, .6, True)
    for s in (-1, 1):
        c = T((s * .5, -s * .42, 0)); col = RED if s < 0 else 0xe8a51c; p.ring(.36, .135, mottle(col, .10, 3), PAINT if s < 0 else METAL, 20, 7, c); p.ring(.36, .03, 0xf2c0b0 if s < 0 else 0xf6dc92, PAINT if s < 0 else METAL, 20, 3, c @ T((0, 0, .125)))
    b = rz(math.atan2(.814, -.581) - PI / 2 + PI) ; p.soft(.21, 2.02, .21, .07, mottle(0xc9ccd4, .06, 3), METAL, b, (1, 3, 1))
    for y in (-.90, .90): p.hexbolt(b @ T((0, y, .10)), .065, STEEL)
    return p


def minus():
    p = V("s_tax_minus"); p.soft(2.42, .30, .74, .13, 0xd8d3c6, PLASTIC, T((0, -.02, 0)), (2, 1, 1), .01); p.soft(2.30, .45, .62, .13, mottle(RED, .12, 2), PAINT, None, (3, 1, 1), .02)
    for s in (-1, 1):      # it is as cross as it is red
        for f in (1, -1): e = T((s * .42, .235 * f, .03)); p.lathe([(.105, 0), (.10, .02), (1e-5, .045)], 0xe6e0d2, WET, 12, e @ D(1, 1, .92) @ rx(-f * PI / 2)); p.lathe([(.045, .03), (1e-5, .055)], INK, WET, 9, e @ T((-s * .03, 0, -.02)) @ rx(-f * PI / 2)); p.tube([(s * .27, .25 * f, .09), (s * .42, .275 * f, .15), (s * .57, .25 * f, .20)], [.03, .038, .02], 0x6a0812, PAINT, 6)
    for f in (1, -1): p.tube([(-.16, .245 * f, -.17), (-.06, .262 * f, -.12), (.06, .262 * f, -.12), (.16, .245 * f, -.17)], .018, 0x5a0610, PAINT, 5)
    return p


def coin(p, m, r=.17, h=.035, col=GOLD, seg=10, face=False):
    p.lathe([(r, -h), (r, h * .8), (r * .84, h), (r * .78, h * .5), (1e-5, h * .5)], col, METAL, seg, m)


def pile(n):
    def f():
        p = V("s_tax_pile%d" % n); W, H = .34 + n * .13, .46 + n * .22; rd = random.Random(n + 2)
        h = p.lathe([(W * 1.04, 0), (W * .98, H * .16), (W * .78, H * .45), (W * .50, H * .74), (W * .22, H * .94), (1e-5, H)], mottle(0xc98a18, .35, 9), METAL, 14); on = Skin(h)
        for i in range(8 + n * 4):
            f_ = (i + .5) / (8 + n * 4); a = i * 2.39996; c, no = on.round(a, H * (.03 + .93 * f_)); d = (no + Vector((rd.uniform(-.5, .5), rd.uniform(-.5, .5), rd.uniform(.3, 1.1)))).normalized(); coin(p, T(c + no * .012) @ aim(d), .165, .030, (0xe8a51c, 0xd08a14, 0xf0bc3c)[i % 3], 9)
        # the fattest coin is their spokesman
        R = .235 + n * .035; z = .34 + n * .17; y = .30 + n * .085; m = T((0, y, z)) @ rx(-PI / 2 + .12); p.lathe([(R * .97, -.045), (R, -.02), (R, .03), (R * .94, .05), (R * .84, .05), (R * .80, .028), (1e-5, .034)], mottle(0xf0b428, .08, 6), METAL, 20, m); F = m @ rx(PI / 2)
        for s in (-1, 1): p.eye(F @ T((s * R * .36, .035, R * .20)) @ D(R * (.30 if s < 0 else .25)), (-s * .2, -.05), white=0xe8e2d2, iris=None, lid=0xc07c10, lidk=METAL, up=.45, slant=s * .5, pupil=.42, seg=9)
        q = [(cos(t) * R * .56, sin(t) * R * .40 * (1 if sin(t) < 0 else .15) - R * .22) for t in [i / 14 * TAU for i in range(14)]]; o = p.mesh([F @ Vector((x, .042, zz)) for x, zz in q], [tuple(range(14))], 0x3a0c10, WET); p._out(o, (0, 1, 0))
        for i in range(5): x = (i - 2) * R * .20; p.tooth(F @ T((x, .040, -R * .185)), R * .18, R * (.19 - .02 * abs(i - 2)), .012, 0xe8dfc6)
        return p
    return f


def calcu():
    p = V("s_tax_calcu"); BODY = mottle(0x2c3146, .12, 2, 0x191c2a, 0, 1.2)
    p.soft(1.5, .50, 2.1, .13, BODY, PLASTIC, T((0, 0, 1.05)), (2, 1, 3), .02); p.soft(1.56, .56, .13, .05, 0x14161f, PLASTIC, T((0, 0, .055))); p.soft(1.32, .10, .60, .045, 0x10121a, PLASTIC, T((0, .245, 1.70)))
    p.soft(1.20, .05, .48, .02, lambda co, no: mix(rgb(0x8fe29c)[None] + 0 * co, rgb(0x55b070)[None], ss(1.9, 1.5, co[:, 2])), WET, T((0, .285, 1.70))); D_ = 0x103a1c; g = lambda pts: p._out(p.mesh([(x, .316, z) for x, z in pts], [tuple(range(len(pts)))], D_, PLASTIC), (0, 1, 0))
    for s in (-1, 1):      # eyes, brows and a mouth of liquid crystal
        g([(s * .24, 1.60), (s * .27, 1.57), (s * .33, 1.57), (s * .36, 1.60), (s * .36, 1.74), (s * .33, 1.77), (s * .27, 1.77), (s * .24, 1.74)]); g([(s * .12, 1.79), (s * .15, 1.755), (s * .46, 1.87), (s * .44, 1.91)])
    Z = [(-.22, 1.50), (-.11, 1.57), (0, 1.50), (.11, 1.57), (.22, 1.50)]
    for a, b in zip(Z, Z[1:]): g([(a[0], a[1]), (b[0], b[1]), (b[0], b[1] + .045), (a[0], a[1] + .045)])
    signs = "÷×-+"
    for r in range(4):
        for c in range(4):
            x, z = -.45 + c * .30, 1.16 - r * .29; o = c == 3; red = r == 3 and not c; p.key(T((x, .235, z)), .255, .225, .105, 0xe0641c if o else RED if red else 0xc2c4cb); t = signs[r] if o else "C" if red else (".", "0")[c - 1 if c < 3 and r == 3 else 0] if r == 3 else str(r * 3 + 3 - c); p.text(t, .17, T((x, .345, z)), 0xf0e4d0 if o or red else 0x33364a, PLASTIC, 0, 1)
    p.soft(1.0, .30, .10, .03, 0x14161f, PLASTIC, T((-.0, -.02, 2.08))); p.cloth(1, 9, lambda u, v: (-.05 + (u - .5) * .78, .02 - .05 + .30 * sin(v * 4.6) * v, 2.08 + .42 * sin(v * 2.6)), PAPERC, CLOTH, .012)
    for s in (-1, 1): p.tube([(s * .74, 0, .95), (s * .92, .02, .84), (s * .95, .16, .98)], [.055, .05, .045], 0x9aa3ad, METAL, 7); p.clay(lambda q: (q.ball(s * .955, .20, 1.04, .085, .10, .10, seg=8), q.ball(s * .955, .28, 1.06, .055, .075, .06, seg=8), q.worm([(s * .90, .16, 1.07), (s * .86, .20, 1.15)], [.04, .035], 3)), WHITE, CLOTH, 90, .03, 2)      # small fists
    return p


def calcleg():
    p = V("s_tax_calcleg"); p.lathe([(.11, .05), (.13, .0), (.10, -.05), (.05, -.06)], 0x6a7284, METAL, 12)
    for i in range(6): p.ring(.066, .020, 0xaab2be, METAL, 12, 4, T((0, 0, -.09 - i * .062)))
    p.tube([(0, 0, 0), (0, 0, -.5)], .045, 0x5a6274, METAL, 6)
    def f(q): q.worm([(0, 0, -.44), (0, 0, -.62)], [.105, .11], 3); q.ball(0, .11, -.695, .155, .25, .10, seg=14); q.ball(0, .24, -.685, .145, .14, .105, seg=12)
    p.clay(f, mottle(RED, .12, 5), PLASTIC, 220, .032, 2); p.soft(.33, .60, .05, .02, 0xd4d0c4, PLASTIC, T((0, .115, -.775)))
    for i in range(3): p.tube([(-.07, .05 + i * .055, -.545 - i * .028), (.07, .05 + i * .055, -.545 - i * .028)], .012, WHITE, CLOTH, 4)
    return p


def auditeye():
    p = V("s_tax_auditeye"); p.lathe([(.66, -.10), (.76, -.13), (.86, -.08), (.885, 0), (.86, .08), (.76, .13), (.66, .10)], BRASS, METAL, 30); p.ring(.80, .025, GOLD, METAL, 28, 4, T((0, 0, -.135)))
    p.ball(0, 0, 0, .675, .675, .40, lambda co, no: mix(rgb(0xe8e2d4)[None] + 0 * co, rgb(0xd07a72)[None], ss(-.25, .1, co[:, 2]) * .5), WET, 24, 10); on = Skin(p.parts[-1][0])
    for i in range(6): a = i * 1.05 + .3; p.vein(on, (cos(a) * .62, sin(a) * .62, -.14), (-cos(a), -sin(a), -.2), .26, .022, 0xc04a48, WET, i, 5, .004)
    p.lathe([(.36, -.31), (.355, -.365), (.32, -.385), (.17, -.415), (1e-5, -.42)], lambda co, no: mix(rgb(0x1f6e4e)[None] + 0 * co, rgb(0x5cc48c)[None], ss(.33, .16, np.hypot(co[:, 0], co[:, 1]))), WET, 20); p.lathe([(.175, -.415), (.165, -.435), (1e-5, -.44)], 0x100c18, WET, 16)
    p.lathe([(.06, -.445), (1e-5, -.447)], 0xffffff, WET, 8, T((-.09, .10, .006)))
    for s in (-1, 1): p.cloth(8, 2, lambda u, v, s=s: Vector((sin((u - .5) * 2.5) * (.70 - .02 * v), s * cos((u - .5) * 2.5) * (.70 - .24 * v), -.10 - .235 * v)), mottle(0xa07a96, .1, 4), CLOTH, .03)      # tired lids
    m = ry(PI / 2); p.lathe([(.12, .82), (.15, .85), (.15, .93), (.11, .96), (.11, 1.02)], BRASS, METAL, 14, m); p.lathe([(.085, 1.0), (.10, 1.10), (.085, 1.22), (.10, 1.50), (.115, 1.78), (.10, 1.95), (.115, 2.0), (.10, 2.08), (1e-5, 2.10)], grain(WOODC, WOOD2, 0, 5), WOOD, 12, m); p.ring(.10, .02, BRASS, METAL, 12, 4, m @ T((0, 0, 1.95))); return p


# ---------------------------------------------------------------- the Marble Mayor's
def plinth():
    p = V("s_gr_plinth"); mb = marble(MARB, .5, 1.0, 3); mb2 = marble(MARB2, .7, .8, 7)
    p.soft(2.2, 2.2, .24, .05, mb2, PLASTIC, T((0, 0, .12)), (2, 2, 1)); p.soft(1.98, 1.98, .16, .07, mb, PLASTIC, T((0, 0, .29)), (2, 2, 1)); p.soft(1.70, 1.70, 1.28, .05, mb, PLASTIC, T((0, 0, .99)), (3, 3, 3)); on = Skin(p.parts[-1][0])
    p.soft(1.84, 1.84, .12, .05, mb, PLASTIC, T((0, 0, 1.62)), (2, 2, 1)); p.soft(2.0, 2.0, .19, .05, mb2, PLASTIC, T((0, 0, 1.78)), (3, 3, 1))
    p.soft(1.16, .07, .54, .03, 0x7a5418, METAL, T((0, .87, 1.02))); p.soft(1.06, .05, .44, .02, 0xd0a034, METAL, T((0, .895, 1.02))); p.text("ME", .30, T((0, .923, 1.08)), 0x4a300a, METAL, 0, 1); p.text("BEST MAYOR EVER", .088, T((0, .923, .885)), 0x4a300a, METAL, 0, 1)
    for x in (-1, 1):
        for z in (-1, 1): p.lathe([(.028, 0), (1e-5, .018)], GOLD, METAL, 6, T((x * .47, .92, 1.02 + z * .17)) @ rx(-PI / 2))
        p.ribbon(on, [(x * 1.0, y, z) for y, z in ((-.62, 1.40), (-.35, 1.24), (0, 1.18), (.35, 1.24), (.62, 1.40))], [.03, .12, .15, .12, .03], mb2, PLASTIC, .05, 3)      # carved garlands
        for y in (-.62, .62): p.lathe([(.08, 0), (.07, .04), (1e-5, .05)], mb2, PLASTIC, 9, T((x * .85, y, 1.42)) @ ry(x * PI / 2))
    p.vein(on, (.5, .9, .55), (-.4, 0, 1), .45, .03, 0x4d4a46, PLASTIC, 4, 7); p.vein(on, (-.9, .3, 1.5), (0, -.4, -1), .9, .035, 0x4d4a46, PLASTIC, 9, 8); p.vein(on, (.9, -.4, .5), (0, .5, 1), .8, .03, 0x4d4a46, PLASTIC, 12, 8)
    top = Skin(p.parts[4][0])      # the marks of his feet, and of the pigeons
    for s in (-1, 1): p.patch(top, [(s * .26 + cos(a) * .15, sin(a) * .33 + .02, 1.9) for a in [i / 12 * TAU for i in range(12)]], 0x6c675c, PLASTIC, .006, (0, 0, -1), (1,), .001)
    for x, y, r in ((.62, .55, .10), (-.70, -.2, .08), (.1, -.7, .09)): p.blot(top, (x, y, 1.88), r, 0xeeebe0, PLASTIC, .014, 9, 3); p.blot(top, (x, y, 1.89), r * .4, 0x5b6048, PLASTIC, .024, 6, 5)
    for i, a in enumerate((.3, 1.9, 2.8, 4.4, 5.5)): x, y = cos(a) * 1.08, sin(a) * 1.08; k = 1.02 / max(abs(cos(a)), abs(sin(a))); p.clay(lambda q: [q.ball(cos(a) * k + rr * .5, sin(a) * k + rr * .3, .04, .10, .10, .06, seg=7) for rr in (-.14, 0, .14)], mottle(MOSS, .3, 8), LEAF, 44, .035, 1)
    return p


def slab():
    p = V("s_gr_slab"); mb = marble(MARB, .3, 1.0, 5); rd = random.Random(5); N = 11; ang = [i / N * TAU + rd.uniform(-.10, .10) for i in range(N)]      # a broken plate of marble, its shards tipped up
    for i in range(N):
        a, b = ang[i], ang[(i + 1) % N] + (TAU if i == N - 1 else 0); r = rd.uniform(1.52, 1.70); c = (a + b) / 2; g = .035; tilt = rd.uniform(.04, .17); L = [(cos(a + g) * .34, sin(a + g) * .34), (cos(a + g * .6) * r, sin(a + g * .6) * r), (cos(c) * r * rd.uniform(.9, 1.04), sin(c) * r * rd.uniform(.9, 1.04)), (cos(b - g * .6) * r * .97, sin(b - g * .6) * r * .97), (cos(b - g) * .34, sin(b - g) * .34)]; n = len(L); h = lambda x, y: math.hypot(x, y) * tilt
        cx, cy = sum(x for x, _ in L) / n, sum(y for _, y in L) / n; vs = [(x, y, -.05) for x, y in L] + [(x, y, .17 + h(x, y)) for x, y in L] + [(cx + (x - cx) * .90, cy + (y - cy) * .90, .22 + h(x, y)) for x, y in L]; p.mesh(vs, [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for k in range(2) for j in range(n)] + [tuple(range(2 * n, 3 * n))], mb, PLASTIC, None, True, .5, True)
    for i in range(6):      # rubble: a nose, an ear and some corners of an earlier mayor
        x, y = cos(i) * 1.1, -sin(i) * 1.1; s = rd.uniform(.22, .30); m = T((x, y, .36)) @ rz(i * 1.7) @ rx(i * .8); p.soft(s * 2, s * 1.6, s * 1.5, s * .42, marble((MARB, MARB2)[i % 2], .2, 1, i), PLASTIC, m, (1, 1, 1), 0, lambda v, i=i: v + Vector((noise.noise(v * 4 + Vector((i, 0, 0))), noise.noise(v * 4 + Vector((0, i, 3))), noise.noise(v * 4 + Vector((5, 0, i))))) * .12)
    def nose(q): q.worm([(.0, -.10, .36), (.0, .06, .47), (0, .20, .56)], [.10, .13, .15], 4); q.ball(-.11, .16, .48, .08, .09, .08); q.ball(.11, .16, .48, .08, .09, .08)
    p.clay(nose, mb, PLASTIC, 130, .045, 2, lambda co, no: -.04 * ss(.05, .0, np.hypot(np.abs(co[:, 0]) - .08, co[:, 1] - .24)) * (no[:, 1] > .2)); return p


def ribbon():
    p = V("s_gr_ribbon"); SILK = lambda co, no: mix(rgb(0xd0281e)[None] * (1 + .10 * fbm(co, 3))[:, None], rgb(0xf0705a)[None], ss(.2, .9, no[:, 2]) * .5)
    zz = lambda x: 1.0 - .10 * (1 - (x / 2) ** 2) + .012 * sin(x * 9); w = lambda x: .20 * (1 - .32 * math.exp(-(x / .22) ** 2) - .22 * ss(1.75, 1.98, abs(x)))
    p.cloth(20, 4, lambda u, v: ((u - .5) * 4, .035 * sin((u - .5) * 26) * (1 - .4 * v) + .02 * sin(v * 9 + u * 7), zz((u - .5) * 4) + (v - .5) * 2 * w((u - .5) * 4)), SILK, CLOTH, .022)
    for e in (-.82, .82): p.tube([((u - .5) * 4, .035 * sin((u - .5) * 26) * .8 + .015, zz((u - .5) * 4) + e * w((u - .5) * 4)) for u in [i / 14 for i in range(15)]], .010, GOLD, METAL, 3)
    for s in (-1, 1):      # the bow: two loops with a hollow, two tails
        def lp(u, v): t = u * TAU; r = Vector((s * (.33 - .33 * cos(t)), .06, .17 * sin(t) * (1 - .15 * cos(t)))); k = (v - .5) * .26 * (.35 + .65 * sin(u * PI)); return Vector((r.x, r.y + k + .10 * sin(u * PI), .92 + r.z + .06 * sin(u * PI)))
        p.cloth(12, 2, lp, SILK, CLOTH, .018); p.cloth(2, 5, lambda u, v: (s * (.05 + .30 * v + (u - .5) * .16 * (.6 + v * .6)), .10 + .05 * sin(v * 5), .88 - .52 * v + (.05 if abs(u - .5) < .1 else 0) * (v > .9) - (u - .5) * s * -.06), SILK, CLOTH, .016)
    p.soft(.15, .16, .19, .05, 0xb01c14, CLOTH, T((0, .08, .92)))
    P = [(.17, .0), (.19, .02), (.18, .05), (.10, .075), (.05, .11), (.042, .2), (.05, .5), (.042, .86), (.06, .89), (.06, .93), (.045, .96), (.05, 1.06), (.085, 1.09), (.10, 1.14), (.085, 1.20), (.04, 1.225), (1e-5, 1.23)]; p.lathe(P, 0xd8a02c, METAL, 14, T((2.0, 0, 0))); p.ring(.075, .018, GOLD, METAL, 10, 4, T((1.95, .0, 1.0)) @ rx(PI / 2)); return p


# ---------------------------------------------------------------- Percy's
def percystamp():
    p = V("s_percystamp"); w = grain(0x7a4a24, 0x44240e, 0, 1.6, .8); w2 = grain(0x6a3e1c, 0x3a200c, 2, 2.2, .8)
    p.soft(4.0, 4.0, .46, .10, mottle(0xb4142a, .14, 1.4), PLASTIC, T((0, 0, .23)), (2, 2, 1)); p.soft(3.4, 3.4, .70, .16, w, WOOD, T((0, 0, .79)), (2, 2, 1)); p.soft(3.56, 3.56, .09, .035, 0xb8bcc4, METAL, T((0, 0, .50)))
    p.lathe([(.86, 1.12), (.84, 1.20), (.62, 1.27), (.50, 1.45), (.42, 1.85), (.40, 2.15), (.46, 2.45), (.60, 2.60), (.74, 2.78), (.76, 3.02), (.70, 3.26), (.50, 3.46), (.25, 3.54), (1e-5, 3.56)], w2, WOOD, 24); p.lathe([(.46, 1.30), (.66, 1.32), (.68, 1.40), (.64, 1.47), (.44, 1.49)], 0xb8bcc4, METAL, 22)
    for q in range(2): f = rz(q * PI) @ T((0, 1.70, .82)); p.soft(2.1, .06, .42, .025, 0xd8ceb4, METAL, f); p.text("DENIED", .36, f @ T((0, .036, 0)), 0xb4142a, PLASTIC, 0, 1)
    p.cloth(4, 3, lambda u, v: (-1.0 + u * .7, .9 + v * .5, 1.155 + .05 * sin(u * 5 + v)), 0xe8d868, CLOTH, .01); p.text("SORRY", .16, T((-.65, 1.15, 1.225)) @ UPR, 0x4a4468, CLOTH, 0, 1)      # a small yellow note
    return p


def percytape():
    p = V("s_percytape"); n = 40; L = 24.0
    def g(u, v): y = u * L; e = 1 - ss(.0, .04, u) * .0; return Vector(((v - .5) * 1.5 * e + .05 * sin(y * .9), y - (.10 * ((int(round(v * 4)) % 2)) if u == 1 or u == 0 else 0) * (1 if u else -1), .50 + .07 * sin(y * 1.3 + v * 1.2) + .035 * (abs(v - .5) * 2) ** 2))
    p.cloth(4, n, lambda u, v: g(v, u), lambda co, no: mix(rgb(0xc8182a)[None] * (1 + .10 * fbm(co, 1.5))[:, None], rgb(0x8e0c1c)[None], ss(.62, .75, np.abs(co[:, 0]))), CLOTH, .03)
    up = lambda x, y: g(y / L, x / 1.5 + .5) + Vector((0, 0, .036))
    for i in range(7):
        y = 1.2 + i * 3.4; t = p.text("DENIED" if i % 2 == 0 else "FORM 27B", .52 if i % 2 == 0 else .42, I4, 0xd8d3c6, CLOTH, 0, 1); M_ = T((0, y + .1, 0)) @ rz(PI / 2)
        for v in t.data.vertices: q = M_ @ Vector((-v.co.x, v.co.z, 0)); v.co = up(q.x, min(L - .05, max(.05, q.y)))
        p._out(t, (0, 0, 1))
    for s in (-1, 1): o = p.mesh([up(s * x, i / 24 * (L - .2) + .1) for i in range(25) for x in (.60, .64)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(24)], 0xd8d3c6, CLOTH); p._out(o, (0, 0, 1))
    return p


def percylens():
    p = V("s_percylens"); m = rx(PI / 2); p.ring(.80, .095, BRASS, METAL, 34, 8, m, r2=.085)
    for y in (-.075, .075): p.ring(.80, .022, GOLD, METAL, 30, 4, m @ T((0, 0, y)))
    p.ring(.71, .014, 0x6a4410, METAL, 30, 3, m)
    p.lathe([(.07, -.98), (.11, -.96), (.11, -.90), (.075, -.87), (.085, -.80)], BRASS, METAL, 14); p.lathe([(1e-5, -1.735), (.07, -1.72), (.095, -1.66), (.08, -1.56), (.072, -1.40), (.088, -1.15), (.075, -1.02), (.06, -.96)], grain(0x7a4a24, 0x44240e, 2, 7), WOOD, 14); p.ring(.083, .014, GOLD, METAL, 12, 4, T((0, 0, -1.57)))
    for a0, a1, r in ((1.95, 2.75, .60), (2.95, 3.15, .60)):      # light on the glass
        n = 7; vs = [(-cos(a) * (r + d * sin((i / n) * PI)), .02, sin(a) * (r + d * sin((i / n) * PI))) for i in range(n + 1) for a in (a0 + (a1 - a0) * i / n,) for d in (-.035, .035)]; o = p.mesh(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], 0xf4fbff, WET); p._out(o, (0, 1, 0))
    return p


def percyfile():
    p = V("s_percyfile"); MAN = mottle(0xd4bd84, .10, 2.2, 0xb49a60, 0, 1.0)
    p.soft(1.5, .045, 2.1, .02, MAN, CLOTH, T((0, -.045, 1.05)), (2, 1, 2), .0, lambda v: (v.x, v.y - .015 * sin(v.x * 2), v.z)); p.cloth(4, 4, lambda u, v: ((u - .5) * 1.5, .075 + .05 * sin(u * 3.1) * v + .02 * u, v * 1.98 + .02), MAN, CLOTH, .025)
    p.soft(.62, .045, .22, .03, MAN, CLOTH, T((-.40, -.045, 2.13))); p.text("PERCY", .13, T((-.40, -.02, 2.155)), 0x6a4a20, CLOTH, 0, 1)
    for x, z, a, c in ((.10, 1.09, .05, 0xd9d4c4), (-.06, 1.07, -.04, 0xc9d4dc), (.16, 1.05, .10, 0xe0d8c8)): p.cloth(2, 2, lambda u, v, x=x, z=z, a=a: (T((x, .012 + .022 * a * 10, z)) @ ry(a) @ Vector(((u - .5) * 1.30, .01 * sin(u * 4), (v - .5) * 2.10))), c, CLOTH, .008)
    fr = lambda x, z: Vector((x, .105 + .05 * sin((x / 1.5 + .5) * 3.1) * z / 2 + .02 * (x / 1.5 + .5), z)); R_ = ry(.22)
    q = [(-.52, -.17), (.52, -.17), (.52, .17), (-.52, .17)]; P = [fr(*(R_ @ Vector((x, 0, z)))[::2]) + Vector((0, .008, 1.18)) for x, z in q]; P = [fr(v.x, v.z) + Vector((0, .004, 0)) for v in P]; p.loop(P, .020, RED, PAINT, 4); t = p.text("DENIED", .25, T((0, 0, 1.18)) @ R_, RED, PAINT, 0, 1)
    for v in t.data.vertices: v.co = fr(v.co.x, v.co.z) + Vector((0, .006, 0))
    for i in range(3): z = .62 - i * .14; p.box(1.0 - .25 * (i == 2), .012, .035, -.12 * (i == 2), fr(0, z).y - .002, z, 0x8a7a50, CLOTH, 0)
    p.tube([fr(.50, 1.98) + Vector((0, .02, .10)), fr(.50, 1.70) + Vector((0, .014, 0)), fr(.57, 1.66) + Vector((0, .014, 0)), fr(.62, 1.70) + Vector((0, .014, 0)), fr(.62, 1.95) + Vector((0, .02, .08))], .016, STEEL, METAL, 5); return p


# ---------------------------------------------------------------- Barkimedes'
def bark(co, no):
    n = fbm(co * np.array([1, 1, .45]), 5); c = mix(rgb(0x80593a)[None] * (1 + .25 * n)[:, None], rgb(0x402a14)[None], ss(.0, .4, n) * .7); return mix(c, rgb(0x6c8038)[None], ss(.55, .95, no[:, 2]) * ss(.05, .3, fbm(co, 1.8, 7)) * .8)


def oakleaf(p, c, yaw, l, tilt, col):
    """An oak leaf, lobed and folded along its rib."""
    m = T(c) @ rz(yaw) @ rx(tilt); W = (.03, .17, .12, .25, .16, .27, .15, .12, 0); n = len(W); vs = []
    for i, w in enumerate(W): t = i / (n - 1); z = .10 * sin(t * 3) ; vs += [(-w * l, t * l, z * l + w * l * .35), (0, t * l, z * l), (w * l, t * l, z * l + w * l * .35)]
    vs += [Vector(v) - Vector((0, 0, .012)) for v in vs]; k = 3 * n; f = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(n - 1) for j in range(2)]
    p.mesh(vs, f + [tuple(k + a for a in reversed(q)) for q in f], mottle(col, .22, 4), LEAF, m)


def oakslam():
    p = V("s_oakslam"); rd = random.Random(3); path = [(.0 + .28 * sin(y * .75) * min(1, y / 3), y, .50 + .14 * sin(y * 1.1 + 1)) for y in [i * 14 / 16 for i in range(17)]]; rr = [.55 - .39 * i / 16 + .05 * sin(i * 2.1) for i in range(17)]; rr[-1] = .13
    def f(q):
        q.worm(path, rr, 3, (1, 1.2, 1), 10)
        for i in range(9): s = 1 if i % 2 else -1; y = 2.2 + i * 1.25; x0 = .28 * sin(y * .75); q.worm([(x0, y, .5), (x0 + s * .42, y + .28, .62), (x0 + s * .82, y + .50, .86), (x0 + s * 1.05, y + .55, 1.15)], [.22, .17, .11, .05], 4)
    p.clay(f, bark, BARK, 1050, .085, 2, lambda co, no: .045 * np.sin(np.arctan2(co[:, 0], co[:, 2] - .5) * 6 + np.sin(co[:, 1] * 1.6) * 1.5)); on = Skin(p.parts[-1][0])
    for i in range(9):
        s = 1 if i % 2 else -1; y = 2.5 + i * 1.25; x0 = .28 * sin(y * .75) + s * .9
        for j in range(1 + i % 2): oakleaf(p, (x0 - s * .05 * j, y + .3, .95 + .08 * j), -s * (1.2 - j * 1.3), .72 + .1 * (i % 3), -.25 + .4 * j, (0x5a9a40, 0x7a9a34, 0x9a7a2a)[(i + j) % 3])
    for i in range(5): y = 1.3 + i * 2.6; c, no = on.near((.28 * sin(y * .75) + rd.uniform(-.2, .2), y, 1.5)); p.lathe([(.05, -.03), (.045, .06), (.12, .08), (.10, .13), (1e-5, .17)], mottle((0xc84a2a, 0xd8a040)[i % 2], .15, 8), MATTE, 9, T(c) @ aim(no + Vector((0, 0, .6))))
    return p


def oakacorn():
    p = V("s_oakacorn"); NUT = lambda co, no: mix(rgb(0xb0702e)[None] * (1 + .14 * fbm(co * np.array([1, 1, .2]), 9))[:, None], rgb(0xe0b060)[None], ss(.45, .1, co[:, 2]) * .6)
    p.lathe([(1e-5, -.07), (.05, .02), (.10, .06), (.25, .16), (.42, .36), (.525, .62), (.55, .86), (.53, 1.05)], NUT, PLASTIC, 22)
    n = 22; vs = []; Z = [(.50, .93), (.62, .95), (.655, 1.05), (.645, 1.18), (.585, 1.33), (.46, 1.46), (.28, 1.55), (.10, 1.58)]; m = len(Z)      # the cup, scale by scale
    for j, (r, z) in enumerate(Z):
        for i in range(n): a = (i + (j % 2) * .5) / n * TAU; k = 1 + (.045 if i % 2 else -.03) * (0 < j < 6); vs.append((cos(a) * r * k, sin(a) * r * k, z))
    p.mesh(vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)] + [tuple((m - 1) * n + i for i in range(n))], lambda co, no: mix(rgb(0x6a4826)[None] * (1 + .5 * fbm(co, 9))[:, None], rgb(0x3a2512)[None], ss(1.1, .95, co[:, 2]) * .6), BARK, None, True, None, True)
    p.tube([(0, 0, 1.54), (.02, 0, 1.70), (.08, .02, 1.90)], [.10, .07, .085], 0x4a3220, BARK, 7); oakleaf(p, (.04, 0, 1.70), -1.1, .55, .15, 0x5a9a40)
    for s in (-1, 1): p.eye(T((s * .20, .44, .74)) @ rz(-s * .35) @ D(.125), (-s * .15, -.5), white=0xe8e2d2, iris=None, lid=0x8a5422, lidk=PLASTIC, up=.35, slant=-s * .35, pupil=.45, seg=10); p.ball(s * .33, .42, .56, .07, .03, .05, 0xd0603a, PLASTIC, 8, 5, rz(-s * .6))
    p.lathe([(.075, -.01), (.06, .015), (1e-5, .008)], 0x3a1208, WET, 10, T((0, .515, .55)) @ rx(-PI / 2 - .25)); return p


def oaksquirrel():
    p = V("s_oaksquirrel"); C, L_ = 0xa85424, 0xe4c294
    def fur(co, no):
        c = mix(rgb(C)[None] * (1 + .16 * fbm(co, 8))[:, None], rgb(0x7a3814)[None], ss(.3, .9, no[:, 2]) * ss(.2, -.3, co[:, 1]) * .6); belly = ss(.20, .10, np.abs(co[:, 0])) * ss(.05, .2, co[:, 1]) * ss(.66, .55, co[:, 2]); chops = ss(.14, .08, np.hypot(co[:, 0], co[:, 2] - .70)) * ss(.36, .44, co[:, 1]); return mix(c, rgb(L_)[None], np.clip(belly + chops, 0, 1))
    def body(q):
        q.ball(0, -.08, .40, .205, .30, .235, seg=14, rings=9, rot=rx(.45)); q.ball(0, .12, .52, .165, .17, .19, seg=12); q.ball(0, .29, .80, .195, .20, .175, seg=14, rings=9); q.ball(0, .43, .745, .095, .10, .075, seg=10)
        for s in (-1, 1):
            q.ball(s * .115, .38, .755, .085, .085, .075, seg=10); q.ball(s * .155, -.12, .26, .10, .17, .17, seg=10); q.ball(s * .15, .08, .06, .065, .15, .055, seg=8); q.worm([(s * .13, .17, .56), (s * .19, .30, .47), (s * .09, .40, .50)], [.065, .05, .045], 3); q.worm([(s * .13, .22, .93), (s * .155, .20, 1.05), (s * .165, .19, 1.13)], [.06, .05, .02], 3)
    p.clay(body, fur, HAIR, 460, .030, 1)
    def tail(q): q.worm([(0, -.28, .30), (0, -.52, .38), (0, -.62, .65), (0, -.56, .95), (0, -.60, 1.20), (0, -.78, 1.33), (0, -.90, 1.22)], [.09, .15, .19, .20, .19, .14, .07], 4, (.95, 1, 1), 10)
    p.clay(tail, lambda co, no: mix(rgb(0xc8702e)[None] * (1 + .25 * fbm(co, 10))[:, None], rgb(0xf0c890)[None], ss(.0, .5, fbm(co, 7, 3)) * .6), HAIR, 260, .045, 1, lambda co, no: .016 * np.sin(co[:, 2] * 40 + co[:, 1] * 22))
    for s in (-1, 1): p.eye(T((s * .105, .425, .845)) @ rz(-s * .30) @ D(.062, .055, .068), (0, .05), white=0xe8e2d2, iris=None, lid=0x8a4218, lidk=HAIR, up=.45, slant=-s * .30, pupil=.62, seg=8)
    p.ball(0, .525, .765, .032, .026, .024, 0x1f1a14, WET, 7, 4); p.key(T((0, .505, .682)), .055, .05, .012, 0xe8dfc6, WET)
    p.lathe([(.195, .905), (.215, .90), (.215, .925), (.185, .945), (.180, 1.02), (.14, 1.09), (.07, 1.12), (1e-5, 1.125)], mottle(0x7c8490, .15, 7), METAL, 14, T((0, .28, .0)) @ rx(-.0)); p.tube([(-.19, .29, .92), (-.13, .33, .70), (0, .37, .645), (.13, .33, .70), (.19, .29, .92)], .012, 0x4a3018, CLOTH, 4); p.lathe([(.045, 0), (.03, .012), (1e-5, .014)], 0xc4281c, PAINT, 8, T((0, .455, 1.01)) @ rx(-PI / 2 + .3)); return p


def oakroot(n):
    def f():
        p = V("s_oakroot%d" % n); rd = random.Random(n)
        def g(q):
            for i in range(n):
                a = i * 2.4; r = .35 + (i % 3) * .4 if n > 1 else 0; h = 1.9 - (i % 3) * .35; x, y = cos(a) * r, -sin(a) * r; o = Vector((cos(a), -sin(a), 0)) * .36 * h * .5 if n > 1 else Vector((.12, 0, 0)); t = Vector((-o.y, o.x, 0)) * .5; z0 = .7 - h / 2
                b = Vector((x, y, 0)); q.worm([b - o + Vector((0, 0, z0 - .1)), b - o * .5 + t + Vector((0, 0, z0 + h * .3)), b + o * .2 - t * .6 + Vector((0, 0, z0 + h * .6)), b + o * .9 + t * .5 + Vector((0, 0, z0 + h * .86)), b + o * 1.5 + t + Vector((0, 0, z0 + h))], [.29, .235, .17, .105, .035], 4, (1, 1, 1.3), 9)
                for k in range(2): c = a + 1.5 + k * 2.6; w = b - o * .4 + Vector((0, 0, z0 + h * (.30 + .2 * k))); d = Vector((cos(c), sin(c), .75)); q.worm([w, w + d * .24, w + d * .36 + Vector((0, 0, .16))], [.10, .07, .025], 3)
        p.clay(g, bark, BARK, 330 if n == 1 else 200 * n, .045, 1, lambda co, no: .022 * np.sin(np.arctan2(no[:, 0], no[:, 1]) * 6 + co[:, 2] * 5)); on = Skin(p.parts[-1][0])
        for i in range(2 + n): a = i * 2.1; c, no = on.near((cos(a) * .5, sin(a) * .5, .55 + .12 * i)); p.blot(on, c, .07, 0x7a9038, LEAF, .02, 7, i)
        for i in range(2): c, no = on.near((cos(i * 3 + 1), sin(i * 3 + 1), 1.0)); oakleaf(p, c, i * 3 + 1 - PI / 2, .34, .3, (0x5a9a40, 0x9a7a2a)[i])
        return p
    return f


THINGS = [opencase, bigstamp, percent, minus, pile(0), pile(1), pile(2), pile(3), calcu, calcleg, auditeye]
SMALL = [plinth, slab, ribbon, percystamp, percytape, percylens, percyfile, oakslam, oakacorn, oaksquirrel, oakroot(1), oakroot(4), oakroot(5)]
WIDE = {"s_tax_opencase": .5, "s_tax_bigstamp": .7, "s_percystamp": .7, "s_oakslam": .6}


def show(o, shots, k):
    g = lambda n: o["s_" + n]; j = os.path.join
    if k == "things":
        sheet(j(shots, "opencase.png"), [(g("tax_opencase"), I4)], (0, 45, 160), 3.6, 4.4, 1.3, 760); sheet(j(shots, "stamps.png"), [(g("tax_bigstamp"), T((-2.9, 0, 0)))] + ([(g("percystamp"), T((2.9, 0, 0)))] if "s_percystamp" in o else []), (0, 35), 4.6, 12, 1.8, 1100)
        c = [(g("tax_calcu"), T((0, 0, .75)))] + [(g("tax_calcleg"), T((s * .42, 0, .80))) for s in (-1, 1)]; sheet(j(shots, "calcu.png"), c, (0, 40, 180), 3.2, 2.6, 1.5, 760)
        sheet(j(shots, "bits.png"), [(g("tax_pile%d" % i), T((-3.6 + i * 1.5, 0, 0))) for i in range(4)] + [(g("tax_percent"), T((2.7, 0, 1.3)) @ rx(PI / 2)), (g("tax_minus"), T((0, 0, 2.0))), (g("tax_auditeye"), T((-2.6, 0, 2.3)) @ rx(PI / 2))], (0, 30), 3.6, 9, 1.4, 1200)
    else:
        sheet(j(shots, "mayor.png"), [(g("gr_plinth"), T((-3.2, 0, 0))), (g("gr_slab"), I4), (g("gr_ribbon"), T((3.6, 0, 0)))], (0, 30), 2.6, 11, .9, 1300); sheet(j(shots, "percy.png"), [(g("percyfile"), T((-1.2, 0, 0))), (g("percylens"), T((1.0, 0, 1.8))), (g("percytape"), T((3.4, -24, 0)))], (0, 30), 3, 7, 1.2, 1100)
        sheet(j(shots, "oak.png"), [(g("oakacorn"), T((-3.4, 0, 0))), (g("oaksquirrel"), T((-1.9, 0, 0)) @ D(1.3)), (g("oakroot1"), T((-.4, 0, .2))), (g("oakroot4"), T((1.3, 0, .2))), (g("oakroot5"), T((3.6, 0, .2)))], (0, 60), 2.7, 9, 1.0, 1200); sheet(j(shots, "slam.png"), [(g("oakslam"), T((0, -7, 0)))], (90,), 3, 15, .7, 1700)
