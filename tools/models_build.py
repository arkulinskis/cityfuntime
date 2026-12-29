"""Everything you can build (cft-build.js), modelled (2026-12-28; the user: "better and more detailed versions of pretty much all low
poly assets").

    python -I tools/slots.py blender tools/models_build.py        writes theme/assets/mod-build.glb; then raise PACKS.build in cft-world.js

A piece b_<part> takes the place of SHAPES[<part>] in cft-build.js: same size, same origin, front to +y (the game's -z). The parts with _t
turn by themselves (TOPY = how high they sit on their base). The grid is 2 m: collisions and stacking count on these sizes.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import random
from set_kit import *

OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-build.glb")
W1, W2, W3, W4 = 0xc98d52, 0xa86f3c, 0xdba869, 0xb97c45
RED, YEL, BLU, GRN, PUR, PNK = 0xdb4438, 0xf5b92a, 0x3b6fd4, 0x3fae5c, 0x7d5fe0, 0xef6a9c


def block():
    p = Kit("b_block")
    p.pbox(1.84, 1.84, 1.86, 0, 0, 1.0, 0x5c3a20, WOOD)                                       # the dark between the boards
    for s in range(4):
        p.at(R(z=s * PI / 2))
        for i in range(5): p.pbox(1.74, .05, .335, -.01, .915, .30 + i * .35, (W1, W3, W4, W1, 0xd29a5e)[(i + s * 2) % 5], WOOD)
        for z in (.13, 1.87): p.box(1.98, .1, .24, 0, .94, z, W2, WOOD, .02)
        p.box(.24, .12, 1.98, .87, .93, 1.0, tone(W2, .92), WOOD, .025)
        a = math.atan2(1.5, 1.3); p.box(1.95, .05, .2, 0, .955, 1.0, W3 if s % 2 else 0xd29a5e, WOOD, .015, R(y=a if s % 2 else -a))
        for x, z in ((-.58, .33), (.58, 1.67), (-.88, .13), (.88, .13), (.88, 1.87)): p.bolt(x if s % 2 == 0 or abs(x) > .6 else -x, .978 if abs(x) < .6 else .988, z, .035, 0x6d7078)
    p.at()
    for i in range(5): p.pbox(.33, 1.6, .04, -.69 + i * .345, 0, 1.95, (W3, W1, 0xd29a5e, W4, W3)[i], WOOD)
    for s in (-1, 1): p.box(1.98, .2, .05, 0, s * .89, 1.965, W2, WOOD, .012); p.box(.2, 1.58, .05, s * .89, 0, 1.965, W2, WOOD, .012)
    # the label on the front: this way up, roughly
    p.at(T((.42, .945, .74)) @ R(y=.1)); p.pbox(.52, .012, .42, 0, 0, 0, CREAM, MATTE)
    for x in (-.13, .13): p.poly([(x - .04, -.13), (x + .04, -.13), (x + .04, .02), (x + .1, .02), (x, .15), (x - .1, .02), (x - .04, .02)], .012, T((0, .008, 0)), RED, MATTE)
    p.pbox(.4, .008, .02, 0, .008, -.165, INK, MATTE); p.at()
    return p


def wall():
    p = Kit("b_wall"); rnd = random.random; cs = (0xc4533c, 0xb04a35, 0xd2694c, 0x9f4431, 0xc96048)
    p.pbox(1.96, .40, 2.34, 0, 0, 1.18, 0xcabfa9, MATTE)
    for r in range(6):
        z, x = .20 + r * .392, -.985
        lens = [.49] * 4 if r % 2 else [.245, .49, .49, .49, .245]
        for i, L in enumerate(lens):
            out = .012 * ((r * 5 + i * 3) % 4); c = cs[(r * 3 + i * 2 + (r * i) % 3) % 5]
            if (r, i) != (3, 1): p.box(L - .03, .50 + out, .355, x + L / 2, 0, z, c, MATTE, .028)
            else: p.pbox(L - .03, .30, .355, x + L / 2, 0, z, 0x6b5a4c, MATTE)                  # a brick is missing
            x += L
    for i, L in enumerate((.68, .66, .66)): p.box(L - .015, .58, .13, -.68 + i * .675, 0, 2.435, (0xd8cdb6, 0xe2d8c2, 0xd2c6ae)[i], MATTE, .03)
    # who lives in the hole
    x, u = -.985 + .49 * 1.5, -.29                                     # (row 3 is one of whole bricks)
    p.at(T((0, 0, u + .102)))
    p.ball(x + .03, .24, 1.50, .10, .07, .11, 0xd98f4a, PLASTIC, 9, 6); p.ring(x + .03, .30, 1.50, .055, .022, 0xb56d30, PLASTIC, 10, 4, R(PI / 2)); p.limb((x - .13, .26, 1.415), (x + .10, .26, 1.41), .032, .03, 0xe8c79a, SKIN, 6)
    for s in (-.03, .02): p.limb((x - .14, .265 + s, 1.43), (x - .185, .275 + s, 1.55), .012, .011, 0xe8c79a, SKIN, 4); p.ball(x - .187, .28 + s, 1.56, .024, .024, .024, 0x17141f, WET, 6, 4)
    p.at()
    for sx, sz, q in ((.62, .03, .13), (.80, .04, .10), (-.78, .03, .11)):                                       # moss at the foot, and on top
        p.lump(sx, .24, sz + .03, q * 1.4, .07, q * .8, 0x6f8f3c, LEAF, 7, 4, .2, sx); p.lump(-sx, -.24, sz + .03, q * 1.4, .07, q * .8, 0x5f8034, LEAF, 7, 4, .2, sx)
    p.lump(.55, .16, 2.49, .2, .12, .035, 0x6f8f3c, LEAF, 8, 4, .2, 3)
    for s in (1, -1):                                                                                              # chalk: somebody was here
        p.at(R(z=0 if s > 0 else PI) @ T((.42, .272, 1.0)))
        p.ring(0, 0, 0, .19, .012, WHITE, MATTE, 14, 3, R(PI / 2)); p.disc(-.065, 0, .05, .024, WHITE, MATTE, 6, .012); p.disc(.065, 0, .05, .024, WHITE, MATTE, 6, .012)
        p.tube([(math.cos(a) * .1, 0, math.sin(a) * .1) for a in (-2.7, -2.2, -1.57, -.9, -.4)], .011, WHITE, MATTE, 3); p.at()
    return p


def ramp():
    p = Kit("b_ramp"); a = math.atan2(2, 4); L = math.hypot(4, 2); S = T((0, 0, .94)) @ R(a)
    p.at(S)
    for i in range(11): p.box(1.9, L / 11 - .02, .1, 0, -L / 2 + (i + .5) * L / 11, .02, (0x2f7fc0, 0x3a8ccc, 0x2874b2)[i * 2 % 3], WOOD, .02)
    for i in range(3):                                                                          # chevrons up the slope
        y = -1.35 + i * 1.2; p.at(S @ T((0, y, .078)) @ R(-PI / 2)); p.poly([(-.62, .22), (0, -.32), (.62, .22), (.62, -.06), (0, -.6), (-.62, -.06)][::-1], .016, R(y=PI) @ T((0, 0, .15)) @ R(y=PI), 0xeae6dc, PAINT)
    p.at(S)
    for s in (-1, 1):
        for i in range(8): p.pbox(.13, L / 8, .3, s * .98, -L / 2 + (i + .5) * L / 8, .05, YEL if i % 2 else INK, WOOD)
        p.box(.1, L - .1, .16, s * .62, 0, -.10, W2, WOOD, .0)
    p.at()
    for s in (-1, 1):
        p.box(.17, .17, 1.70, s * .8, 1.72, .85, W2, WOOD, .025); p.box(.17, .17, .74, s * .8, 0, .37, W2, WOOD, .025); p.box(.3, .3, .06, s * .8, 1.72, .03, 0x6d7078, METAL, .012); p.box(.3, .3, .06, s * .8, 0, .03, 0x6d7078, METAL, .012)
        q = math.atan2(1.1, 1.6); p.box(.08, 1.98, .13, s * .87, .86, .68, W3, WOOD, .015, R(q)); p.box(.07, 1.72, .12, s * .77, .86, .30, W4, WOOD, 0, R(-.05))
        for y, z in ((1.72, 1.26), (0, .16)): p.bolt(s * .92, y, z, .045, 0x9aa0a8, R(z=-s * PI / 2))
    p.box(1.6, .1, .14, 0, 1.74, .34, W4, WOOD, .015)
    # the sign under the lip
    p.box(1.34, .06, .46, 0, 1.84, 1.18, CREAM, WOOD, .02); p.text("WHEE", .4, T((0, 1.875, 1.17)), RED, PAINT, .008)
    for s in (-1, 1): p.bolt(s * .6, 1.87, 1.34, .03, 0x6d7078); p.bolt(s * .6, 1.87, 1.02, .03, 0x6d7078)
    return p


def bridge():
    p = Kit("b_bridge"); c = (0xe2416a, 0xee8433, 0xf0c033, 0x45b86a, 0x3b97d8, 0x8261e0); h = lambda y: .18 * math.cos(max(-1, min(1, y / 4)) * PI / 2)
    for i in range(16):
        y = -3.75 + i * .5; sl = math.atan2(h(y + .25) - h(y - .25), .5); p.box(1.88, .455, .13, 0, y, .1 + h(y), c[i % 6], WOOD, .035, R(sl))
        for s in (-1, 1):
            if i % 4 == 0: p.bolt(s * .72, y, .165 + h(y), .035, 0xeae6dc, R(PI / 2))
    for s in (-1, 1):
        ys = [-3.8 + i * 1.9 for i in range(5)]
        p.tube([(s * .80, y, .0 + h(y)) for y in (-3.95, -2, 0, 2, 3.95)], .05, 0xb98a55, WOOD, 5)
        for i, y in enumerate(ys):
            p.lathe([(.065, 0), (.05, .12), (.04, .5), (.055, .72), (.04, .80)], 0xeae6dc, PLASTIC, 7, T((s * .95, y, .1 + h(y)))); p.star(.11, T((s * .95, y, .98 + h(y))), YEL, PAINT, .05, 5, .5)
        for a, b in zip(ys, ys[1:]):
            p.tube(sag((s * .95, a, .84 + h(a)), (s * .95, b, .84 + h(b)), 4, .1), .026, 0xf3b7cf, CLOTH, 4); p.tube(sag((s * .95, a, .5 + h(a)), (s * .95, b, .5 + h(b)), 3, .07), .018, 0xb7d8f3, CLOTH, 3)
    for e in (-1, 1):                                                                           # a dream: it rests on clouds
        for i, (x, dy, r) in enumerate(((-.72, .02, .24), (-.18, .10, .28), (.38, .05, .24), (.80, .02, .20))): p.lump(x, e * (3.76 + dy), .02, r * 1.2, r * .75, r * .62, 0xe4eaf4, CLOTH, 8, 4, .08, i)
    return p


def tramp():
    p = Kit("b_tramp")
    p.ring(0, 0, .52, .875, .085, 0, PLASTIC, 32, 6, None, 1, 1, [0xd83a5e, 0xd9d3c6] * 4)
    for i in range(16):
        a = (i + .5) / 16 * TAU; p.at(R(z=a)); p.tube([(.69, 0, .555), (.75, .012, .565), (.81, 0, .55)], .013, 0xc5ccd6, METAL, 3)
    p.at(); p.lathe([(.70, .53), (.70, .555), (.66, .568), (.44, .56), (1e-5, .556)], 0x2f2b48, CLOTH, 28)
    p.lathe([(.66, .5735), (.60, .5715)], 0xe0a01c, CLOTH, 28)
    # the face you land on
    p.at(T((0, 0, .572)) @ R(PI / 2))
    p.disc(0, 0, 0, .43, 0x2f7fc0, CLOTH, 24, .008)
    for s in (-1, 1): p.disc(s * .15, .004, .10, .055, 0xf4f1ea, CLOTH, 10, .012, .085); p.disc(s * .15, .008, .09, .026, 0x17141f, CLOTH, 8, .014, .045)
    n = 9; q = [(math.cos(-PI * (i / n)) * .27, math.sin(-PI * (i / n)) * .25 - .03) for i in range(n + 1)]; p.poly(q, .012, T((0, .004, 0)), 0xf4f1ea, CLOTH)
    p.at()
    for i in range(6):
        a = i / 6 * TAU + .3; p.at(R(z=a)); p.tube([(.86, 0, .5), (.90, 0, .3), (.90, 0, .04)], .036, STEEL, METAL, 7); p.cyl(.90, 0, 0, .062, .06, INK, PLASTIC, 8, .05); p.box(.09, .13, .06, .875, 0, .44, 0x6d7685, METAL, .012)
    p.at(); p.box(.26, .05, .14, 0, .965, .52, YEL, PLASTIC, .015); p.text("UP", .13, T((0, .994, .52)), INK, PAINT, .004)
    return p


def fan():
    p = Kit("b_fan"); Y = 0xf0b32b
    p.lathe([(.62, .02), (.92, .02), (.96, .06), (.96, .12), (.90, .15), (.90, .34), (.96, .37), (.97, .43), (.93, .47), (.84, .47), (.80, .40), (.76, .12), (1e-5, .10)], Y, PLASTIC, 28)
    for i in range(14):
        a = i / 14 * TAU
        if i not in (3, 4): p.at(R(z=a)); p.pbox(.03, .24, .045, .90, 0, .215, 0x8a6a1c, PLASTIC); p.pbox(.03, .24, .045, .90, 0, .29, 0x8a6a1c, PLASTIC)
    p.at()
    for i in range(3): a = i / 3 * TAU + .5; p.cyl(math.cos(a) * .8, math.sin(a) * .8, -.0, .13, .05, INK, PLASTIC, 9)
    # the cage
    p.ring(0, 0, .49, .87, .04, STEEL, METAL, 28, 5)
    for r, z in ((.62, .755), (.36, .785)): p.ring(0, 0, z, r, .014, STEEL, METAL, 20, 4)
    for i in range(8): a = i / 8 * TAU; p.at(R(z=a)); p.tube([(.87, 0, .5), (.80, 0, .70), (.62, 0, .755), (.36, 0, .785), (.1, 0, .79)], .014, STEEL, METAL, 4)
    p.at(); p.lathe([(.13, .775), (.13, .80), (.10, .815), (1e-5, .82)], RED, PLASTIC, 12)
    # the knob: high, higher
    p.at(T((0, .905, .24))); p.box(.50, .10, .25, 0, 0, 0, INK, PLASTIC, .02); p.at(T((-.12, .955, .24)) @ R(-PI / 2)); p.lathe([(.075, 0), (.07, .05), (.055, .06), (1e-5, .06)], RED, PLASTIC, 10); p.at(T((-.12, 1.02, .27))); p.pbox(.016, .008, .06, 0, 0, 0, 0xf4f1ea, PLASTIC)
    p.at(T((0, .957, .24)))
    for i, c in enumerate((GRN, YEL, RED)): p.bolt(.06 + i * .07, 0, .035, .026, c, None, PLASTIC); p.pbox(.045, .006, .025 + .02 * i, .06 + i * .07, 0, -.055 + .01 * i, 0xf4f1ea, PLASTIC)
    p.at(); return p


def fan_t():
    p = Kit("b_fan_t"); n = 5
    for i in range(n):
        p.at(R(z=i / n * TAU))
        def f(u, v):
            r = .09 + u * .68; w = (.10 + .20 * math.sin(min(1, u * 1.15) * PI * .62)); s = v - .5
            return (r * math.cos(.30 * u) , s * w * 2 + r * .32 * u, -s * (.20 - .06 * u) + .02 * math.cos(s * PI))
        p.cloth(5, 3, f, (0x59c4e0, 0x4ab4d2)[i % 2], PLASTIC, .016)
        p.pbox(.06, .12, .02, .15, .0, .0, 0x3c93ae, PLASTIC)
    p.at(); p.lathe([(.15, -.05), (.15, .05), (.11, .10), (1e-5, .12)], RED, PLASTIC, 12); p.lathe([(1e-5, -.10), (.09, -.10), (.09, -.04)], STEEL, METAL, 8)
    p.star(.075, T((0, 0, .118)) @ R(PI / 2), 0xf4f1ea, PAINT, .02)
    return p


def cannon():
    p = Kit("b_cannon"); p.Q = 0.8; B, G = 0x3563c4, 0xf0b32b
    # the carriage: two cheeks, a bed, a step
    for s in (-1, 1): p.poly([(-.80, .18), (.72, .18), (.76, .42), (.46, .92), (.12, .98), (-.18, .70), (-.80, .50)], .12, T((s * .60, 0, 0)) @ R(z=PI / 2), W1 if s > 0 else W4, WOOD, .025)
    for y in (-.6, .1, .62): p.box(1.10, .26, .12, 0, y, .28, W2, WOOD, .02)
    p.box(.9, .34, .06, 0, -.76, .53, W3, WOOD, .02)
    p.at(T((0, -.1, .48)) @ R(y=PI / 2)); p.cyl(0, 0, -.98, .07, 1.96, 0x6d7078, METAL, 8)
    for s in (-1, 1):
        p.at(T((s * .84, -.1, .48)) @ R(y=PI / 2 * s))
        p.lathe([(.36, -.07), (.475, -.06), (.475, .06), (.36, .07), (.36, -.07)], RED, WOOD, 20); p.lathe([(1e-5, -.08), (.13, -.08), (.13, .07), (.09, .12), (1e-5, .13)], G, METAL, 12)
        for i in range(6): a = i / 6 * TAU; p.at(T((s * .84, -.1, .48)) @ R(y=PI / 2 * s) @ R(z=a)); p.pbox(.28, .08, .075, .24, 0, 0, 0xc23a30, WOOD)
    # the barrel, up and forward
    m = T((0, .25, 1.0)) @ R(-.85); p.at(m)
    p.lathe([(1e-5, -1.06), (.10, -1.06), (.13, -1.0), (.09, -.93), (.20, -.90), (.42, -.84), (.56, -.66), (.58, -.45), (.545, -.40), (.54, -.1), (.50, .5), (.49, .74), (.56, .78), (.62, .86), (.62, .95), (.55, .99), (.45, .98), (.43, .9), (.42, .3), (1e-5, .28)], B, PAINT and PLASTIC, 24)
    p.ring(0, 0, .90, .575, .085, G, METAL, 24, 7); p.ring(0, 0, -.44, .575, .04, G, METAL, 24, 5); p.ring(0, 0, .30, .515, .028, G, METAL, 24, 4); p.lathe([(.424, .5), (.424, .35), (1e-5, .35)], 0x1b1828, MATTE, 16)
    for i in range(7):                                                                          # stars round it, and one that peeled
        a = i / 7 * TAU + .2; p.at(m @ R(z=a) @ T((0, .537 - .02 * (i % 2), .10 - .28 * (i % 2)))); p.star(.13 if i % 2 else .10, R(y=.3 * i), 0xf4e3a4, PLASTIC, .03)
    p.at(m @ T((0, 0, .985))); p.ring(0, 0, 0, .47, .05, 0xd9d3c6, CLOTH, 18, 5)               # a padded edge, for comfort
    p.at(); p.tube([(0, -.42, 1.02), (.02, -.62, 1.16), (.10, -.74, 1.10), (.16, -.80, 1.22)], .022, 0xcdb98f, CLOTH, 5); p.lump(.165, -.81, 1.25, .05, .05, .06, 0xff8a2a, MATTE, 7, 5, .25, 2)
    p.at(T((-.70, .42, .98)) @ R(0, -.25, .3)); p.dome(0, 0, -.02, .17, .20, .19, WHITE, PLASTIC, 12, 4); p.pbox(.05, .37, .03, 0, 0, .162, RED, PLASTIC); p.tube([(-.14, .0, -.02), (-.10, .02, -.18), (.08, .02, -.19), (.14, .0, -.02)], .012, INK, CLOTH, 4)   # the crash helmet
    p.at(); return p


def zapper():
    p = Kit("b_zapper"); p.Q = .85; V, V2 = 0x7f63d8, 0x5e47ae
    p.lathe([(.66, 0), (.66, .10), (.60, .15), (.52, .17), (.50, .27), (.42, .31), (1e-5, .31)], INK, METAL, 20)
    for i in range(8): a = i / 8 * TAU; p.bolt(math.cos(a) * .58, math.sin(a) * .58, .155, .035, 0x9aa0a8, R(PI / 2))
    # ceramic discs, then the copper winding
    for i in range(3): p.lathe([(.18, .30 + i * .13), (.34 - i * .03, .33 + i * .13), (.34 - i * .03, .37 + i * .13), (.18, .42 + i * .13)], 0xe5ddcf, PLASTIC, 16)
    pr = [(.20, .68)]
    for i in range(8): z = .71 + i * .124; r = .245 - i * .008; pr += [(r - .035, z), (r, z + .035), (r, z + .085)]
    p.lathe(pr, 0xd98445, METAL, 14, None, None, 2)
    p.lathe([(.27, .66), (.29, .68), (.29, .71), (.24, .73)], V, PLASTIC, 14); p.lathe([(.18, 1.70), (.25, 1.72), (.25, 1.78), (.14, 1.82), (.10, 1.90)], V, PLASTIC, 14)
    p.ring(0, 0, 1.93, .33, .115, 0xaeb8c9, METAL, 22, 8); p.lathe([(.24, 1.90), (.12, 1.97), (.10, 2.05)], 0xaeb8c9, METAL, 12)
    p.ball(0, 0, 2.31, .29, .29, .29, 0x9fe6f2, WET, 16, 9)                                     # the ball, held by four prongs
    for i in range(4): p.at(R(z=i / 4 * TAU + .4)); p.tube([(.10, 0, 2.02), (.27, 0, 2.08), (.335, 0, 2.28), (.28, 0, 2.44)], [.03, .03, .024, .012], YEL, METAL, 6)
    p.at(); p.lathe([(.05, 2.58), (.04, 2.64), (1e-5, 2.68)], YEL, METAL, 8)
    # cables, a meter, the sign everybody ignores
    for s in (-1, 1): p.tube([(s * .50, -.12, .22), (s * .60, -.1, .36), (s * .46, -.06, .62), (s * .24, -.02, .70)], .034, (RED, 0x3b97d8)[s > 0], PLASTIC, 6)
    p.at(T((0, .47, .40)) @ R(.35)); p.poly([(-.26, -.17), (.26, -.17), (0, .27)], .04, Matrix.Identity(4), YEL, PLASTIC, .015); p.poly([(.05, .14), (-.075, -.02), (-.01, -.02), (-.05, -.13), (.075, .03), (.01, .03)], .02, T((0, .022, 0)), INK, PLASTIC)
    p.at(); p.tube([(0, .42, .16), (0, .45, .32)], .025, 0x6d7078, METAL, 6)
    return p


def pie():
    p = Kit("b_pie")
    for i in range(14):
        p.at(R(z=i / 14 * TAU)); p.box(.35, .10, .40, 0, .73, .20, (W1, W4, W3, W2)[(i * 3) % 4], WOOD, .02)
    p.at(); p.cyl(0, 0, .02, .74, .36, W2, WOOD, 14)
    for z in (.09, .31): p.lathe([(.785, z - .03), (.80, z - .025), (.80, z + .025), (.785, z + .03)], 0x5c6270, METAL, 14)
    for i in range(7): p.at(R(z=(i + .5) / 7 * TAU)); p.bolt(0, .79, .31, .025)
    p.at(); p.lathe([(.60, .38), (.60, .42), (.56, .46), (.30, .47), (1e-5, .47)], INK, METAL, 20)
    p.lump(.42, .52, .42, .13, .10, .05, 0xf2ead8, WET, 8, 4, .15, 1); p.lump(-.55, .38, .41, .08, .08, .04, 0xf2ead8, WET, 7, 4, .15, 4)      # yesterday's cream
    return p


def pie_t():
    """A frog with one job. It throws with the spoon on its back."""
    p = Kit("b_pie_t"); p.Q = 0.74; G, G2, B = 0x4bab55, 0x36883f, 0xd9e3a2
    p.lathe([(.40, .0), (.46, .06), (.44, .12), (.30, .16)], 0x6d4326, WOOD, 14)
    p.ball(0, -.06, .34, .46, .50, .30, G, WET, 16, 9); p.ball(0, .10, .30, .38, .42, .24, B, WET, 14, 7); p.ball(0, .20, .50, .42, .34, .22, G, WET, 16, 8)
    p.tube([(-.37, .33, .52), (-.24, .47, .455), (0, .535, .44), (.24, .47, .455), (.37, .33, .52)], .018, 0x1f5a2a, WET, 5)                      # a wide, sure mouth
    for s in (-1, 1):
        p.ball(s * .22, .30, .70, .155, .15, .15, G, WET, 12, 7); p.eye(s * .22, .37, .725, .115, (-s * .12, .08), None, 0xe8b13a); p.ball(s * .22, .37, .79, .13, .125, .075, G2, WET, 10, 5, R(.35))
        p.limb((s * .34, -.22, .28), (s * .56, .10, .20), .15, .10, G, WET, 9); p.limb((s * .56, .10, .18), (s * .50, .30, .04), .085, .06, G, WET, 8)
        for q in (-.09, 0, .09): p.limb((s * .50, .30, .035), (s * .50 + q, .46 - abs(q) * .4, .03), .035, .032, G2, WET, 5)
        p.ball(s * .33, .42, .53, .06, .03, .04, 0xe58a7a, WET, 7, 4)
        p.ball(s * .06, .52, .53, .014, .01, .018, 0x1f5a2a, WET, 5, 3)
    for x, y, z, r in ((-.2, -.35, .56, .07), (.12, -.44, .5, .09), (.3, -.2, .57, .05)): p.ball(x, y, z, r, r, r * .45, G2, WET, 8, 4, R(-.7))
    # the chef's hat? no: a bandana, and the throwing spoon strapped on
    p.tube([(-.30, -.32, .50), (0, -.38, .64), (.30, -.32, .50)], .045, 0x8a4a2c, CLOTH, 6); p.box(.2, .12, .2, 0, -.34, .62, 0x5c6270, METAL, .025)
    p.tube([(0, .16, .66), (0, -.05, .72), (0, -.34, .90), (0, -.70, 1.24), (0, -.80, 1.34)], [.05, .055, .06, .055, .05], W3, WOOD, 7)
    m = T((0, -.86, 1.42)) @ R(-.5 + 1.0 * 0) @ Matrix.Identity(4); m = T((0, -.86, 1.42)) @ R(.5)
    p.at(m); p.lathe([(1e-5, -.10), (.22, -.09), (.36, -.03), (.42, .05), (.39, .055), (.32, 0), (1e-5, -.04)], W1, WOOD, 16)
    p.lathe([(.24, -.03), (.34, .06), (.385, .085), (.36, .12), (.30, .12)], 0xd99a4c, MATTE, 18, None, None, 2)
    for i in range(12): a = i / 12 * TAU; p.ball(math.cos(a) * .365, math.sin(a) * .365, .10, .055, .055, .035, 0xe3ab5e, MATTE, 6, 4)            # crimped crust
    p.lathe([(.33, .10), (.30, .17), (.22, .20), (.20, .25), (.12, .28), (.09, .34), (1e-5, .37)], 0xf0eadc, WET, 14, None, None, 2); p.ball(.0, 0, .40, .07, .07, .065, 0xd8303a, WET, 9, 6); p.tube([(0, 0, .45), (.02, 0, .52), (.06, 0, .55)], .009, 0x4a7a2a, LEAF, 4)
    p.at(); return p


def decoy():
    """You, but full of air."""
    p = Kit("b_decoy"); p.Q = 0.78; S, Y, B = 0xf0bf96, 0xf2b632, 0x3b6fd4
    p.lathe([(.50, 0), (.52, .04), (.52, .11), (.46, .16), (.30, .18)], INK, PLASTIC, 20); p.text("YOU", .12, T((0, .522, .075)), 0xf4f1ea, PAINT, .006)
    p.lathe([(.24, .16), (.34, .22), (.41, .34), (.42, .46), (.41, .52)], B, PLASTIC, 16, None, None, 2)                                              # legs? one blob in jeans
    p.lathe([(.41, .52), (.455, .58), (.47, .70)], Y, PLASTIC, 16, None, None, 2); p.lathe([(.47, .70), (.465, .80)], 0xf4f1ea, PLASTIC, 16, None, None, 2); p.lathe([(.465, .80), (.45, .92)], Y, PLASTIC, 16, None, None, 2); p.lathe([(.45, .92), (.42, 1.01)], 0xf4f1ea, PLASTIC, 16, None, None, 2); p.lathe([(.42, 1.01), (.36, 1.14), (.25, 1.24), (.18, 1.27)], Y, PLASTIC, 16, None, None, 2)
    p.ring(0, 0, .52, .405, .022, 0x274d9c, PLASTIC, 16, 4)
    p.ball(0, 0, 1.60, .37, .34, .37, S, PLASTIC, 18, 10); p.ring(0, 0, 1.28, .19, .035, tone(S, .85), PLASTIC, 12, 4)
    for s in (-1, 1):
        p.limb((s * .38, 0, 1.04), (s * .66, .04, 1.24), .115, .10, Y, PLASTIC, 9); p.limb((s * .66, .04, 1.24), (s * .78, .06, 1.50), .09, .075, S, PLASTIC, 9); p.ball(s * .80, .07, 1.60, .10, .08, .11, S, PLASTIC, 9, 6); p.limb((s * .74, .08, 1.62), (s * .69, .10, 1.68), .035, .03, S, PLASTIC, 5)
        p.eye(s * .135, .28, 1.68, .095, (s * -.18, -.1)); p.ball(s * .36, 0, 1.60, .06, .05, .09, S, PLASTIC, 8, 5); p.ball(s * .22, .275, 1.53, .055, .025, .04, 0xe8907c, PLASTIC, 7, 4)
        p.tube([(s * .06, .345, 1.825), (s * .14, .325, 1.85), (s * .21, .28, 1.82)], .018, 0x5a3820, HAIR, 5)
    p.ball(0, .35, 1.605, .045, .04, .04, tone(S, .92), PLASTIC, 7, 5)
    n = 8; p.poly([(math.cos(-PI * i / n) * .14, math.sin(-PI * i / n) * .10) for i in range(n + 1)], .03, T((0, .325, 1.515)) @ R(-.25), 0x9c2f3a, PLASTIC); p.box(.18, .02, .03, 0, .345, 1.50, 0xf4f1ea, PLASTIC, 0)
    # the party hat, the valve and the repair
    p.lathe([(.20, 1.90), (.205, 1.92), (.155, 2.03)], RED, PAINT, 12); p.lathe([(.155, 2.03), (.12, 2.105)], YEL, PAINT, 12); p.lathe([(.12, 2.105), (.06, 2.235), (1e-5, 2.33)], RED, PAINT, 12); p.lump(0, 0, 2.31, .065, .065, .065, 0xf4f1ea, CLOTH, 8, 5, .2, 1)
    p.at(T((.32, .32, .60)) @ R(z=-.78) @ R(PI / 2 * -1)); p.lathe([(.055, 0), (.05, .03), (.03, .035), (.03, .08), (.04, .085), (1e-5, .09)], 0xe5ddcf, PLASTIC, 9)
    p.at(T((-.20, .408, .86)) @ R(z=.45)); p.box(.18, .02, .06, 0, 0, 0, 0xe0b58a, CLOTH, .008, R(y=.7)); p.box(.18, .02, .06, 0, .006, 0, 0xe8c49c, CLOTH, .008, R(y=-.8)); p.at()
    return p


def glue():
    p = Kit("b_glue"); G, L = 0x3cc064, 0x8fe6a4; n = 40
    w = lambda a: 1.10 + .13 * math.sin(a * 3 + .6) + .10 * math.sin(a * 5 - 1) + .06 * math.sin(a * 8 + 2)
    vs, fs = [], []; prof = ((1.0, 0), (1.03, .03), (.99, .07), (.92, .095), (.70, .10), (.35, .105))
    for r, z in prof: vs += [(math.cos(i / n * TAU) * w(i / n * TAU) * r, math.sin(i / n * TAU) * w(i / n * TAU) * r, z + .012 * math.sin(i * 1.3) * (r < .95)) for i in range(n)]
    for j in range(len(prof) - 1): fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    fs.append(tuple((len(prof) - 1) * n + i for i in range(n))); me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); p.obj(me, G, WET)
    for x, y, r in ((.45, .35, .19), (-.5, .12, .14), (-.15, -.72, .12), (.66, -.42, .13), (-.68, .62, .10), (.05, .62, .09)): p.dome(x, y, .085, r, r, r * .7, L, WET, 12, 4)
    for x, y, r in ((.28, .56, .05), (-.34, .34, .06), (.82, -.2, .05), (-.05, -.5, .05), (-.82, -.12, .05), (.5, -.72, .04)): p.dome(x, y, .09, r, r, r * .8, 0xc6f5cf, WET, 7, 3)
    for a, d in ((.4, 1.36), (2.3, 1.38), (4.4, 1.32)): p.dome(math.cos(a) * d * .98, math.sin(a) * d * .93, 0, .10, .08, .05, G, WET, 9, 3)
    # what is still in it: somebody's boot, and a coin
    p.at(T((-.22, -.10, .08)) @ R(-.22, .16, .7)); p.lathe([(.125, .10), (.13, .22), (.145, .44), (.165, .47), (.165, .52), (.135, .52), (.12, .30), (1e-5, .28)], 0xe0463a, WET, 12, T((0, -.10, 0))); p.ball(0, .08, .10, .13, .23, .115, 0xe0463a, WET, 12, 6); p.box(.25, .24, .06, 0, -.10, .02, 0xeae6dc, PLASTIC, .02); p.ball(0, .09, .02, .145, .25, .045, 0xeae6dc, PLASTIC, 12, 4)
    p.lathe([(.169, .47), (.169, .52)], 0xeae6dc, PLASTIC, 12, T((0, -.10, 0))); p.at()
    for a, h in ((.2, .26), (2.2, .20), (3.9, .24)): x, y = -.18 + math.cos(a) * .24, -.12 + math.sin(a) * .24; p.tube([(x, y, .09), (x * .9 - .018, y * .9 - .012, .09 + h * .5), (-.18 + math.cos(a) * .14, -.12 + math.sin(a) * .14, .09 + h)], [.07, .03, .04], G, WET, 6)
    p.at(T((.42, -.22, .11)) @ R(.5, .4)); p.cyl(0, 0, 0, .10, .025, GOLD, METAL, 14); p.at(); return p


def fire():
    p = Kit("b_fire"); g = (0x8b8f98, 0x70757f, 0x9c9689, 0x7f848e)
    p.lathe([(.66, 0), (.60, .035), (.3, .05), (1e-5, .06)], 0x35302f, MATTE, 16)
    for i in range(10): a = i / 10 * TAU + .1; p.lump(math.cos(a) * .72, math.sin(a) * .72, .10, .20 + .03 * (i % 3), .15, .13 + .03 * (i % 2), g[i % 4], MATTE, 7, 5, .22, i * 1.7, True)
    for i in range(5):                                                                          # logs that lean on each other, burnt at the tip
        a = i / 5 * TAU + .3; c, s = math.cos(a), math.sin(a); b = Vector((c * .52, s * .52, .09)); t = Vector((-c * .02, -s * .02, .47)); mid = b.lerp(t, .62)
        p.tube([b, mid], [.085, .08], 0x7a4f2e, BARK, 7); p.tube([mid, t], [.08, .06], 0x2a2320, BARK, 7); p.at(T(b) @ (b - t).to_track_quat("Z", "Y").to_matrix().to_4x4()); p.cyl(0, 0, -.004, .066, .012, 0xd9b07a, WOOD, 7); p.at()
    for i in range(6): a = i * 2.2; p.lump(math.cos(a) * .3, math.sin(a) * .3, .07, .07, .06, .045, (0xe0581e, 0xff8a2a)[i % 2], MATTE, 6, 4, .25, i, True)
    for s in (-1, 1):                                                                           # two stumps to sit on
        x = s * 1.2; p.lathe([(.30, 0), (.27, .05), (.245, .16), (.25, .34), (.26, .40), (.235, .42)], 0x7a5234, BARK, 12, T((x, 0, 0)), (12, .018, .0, .41)); p.lathe([(.235, .42), (.15, .424)], 0xd8ae78, WOOD, 12, T((x, 0, 0))); p.lathe([(.15, .424), (.075, .427)], 0xc3935c, WOOD, 12, T((x, 0, 0))); p.lathe([(.075, .427), (1e-5, .43)], 0xd8ae78, WOOD, 12, T((x, 0, 0)))
    p.lump(1.02, .2, .06, .10, .06, .05, 0x6f8f3c, LEAF, 7, 4, .2, 1); p.cyl(-1.42, .16, .0, .022, .09, 0xeadfcb, SKIN, 6); p.dome(-1.42, .16, .075, .065, .065, .055, RED, PLASTIC, 9, 3)
    p.tube([(1.0, -.22, .02), (.72, -.10, .32), (.42, .0, .60)], .014, 0x8a5c36, WOOD, 5); p.at(T((.42, 0, .60)) @ R(0, -.9)); p.cyl(0, 0, -.05, .055, .11, 0xf0eadc, CLOTH, 9, None, None, .015); p.pbox(.05, .05, .03, .02, 0, .05, 0xb98552, CLOTH); p.at()    # supper
    return p


def fire_t():
    """Tongues of flame (it sways and stretches by itself)."""
    p = Kit("b_fire_t")
    def tongue(x, y, z0, r, h, lean, col, tw=0, seg=9):
        vs, fs, n = [], [], 8
        for j in range(n + 1):
            t = j / n; q = r * (math.sin(PI * min(1, .18 + .82 * t) ** .75) if t < 1 else 0) ; q = r * (1 - t) ** .75 * (.62 + 1.25 * t) if t < 1 else 1e-4
            cx, cy = x + math.cos(lean) * h * .16 * math.sin(t * PI * 1.3), y + math.sin(lean) * h * .16 * math.sin(t * PI * 1.3)
            for i in range(seg): a = i / seg * TAU + tw * t; k = 1 + .16 * math.cos(3 * a) * (1 - t); vs.append((cx + math.cos(a) * q * k, cy + math.sin(a) * q * k, z0 + h * t))
        for j in range(n): fs += [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for i in range(seg)]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); p.obj(me, col, MATTE)
    tongue(0, 0, .12, .27, 1.05, .6, 0xf46a1e, 1.2, 11)
    for i in range(5): a = i / 5 * TAU + .4; tongue(math.cos(a) * .21, math.sin(a) * .21, .10, .14 + .02 * (i % 2), .52 + .13 * (i % 3), a, (0xf2561a, 0xf98a24)[i % 2], .8)
    for i in range(4): a = i / 4 * TAU + 1.0; tongue(math.cos(a) * .30, math.sin(a) * .30, .10, .085, .28 + .08 * (i % 2), a, 0xffc338, .5, 7)
    for x, y, z in ((.16, .1, 1.12), (-.14, -.05, 1.0)): p.ball(x, y, z, .028, .028, .05, 0xffb52e, MATTE, 6, 4)
    return p


def siren():
    p = Kit("b_siren"); Rr, Wt = 0xd8402f, 0xeae6dc
    p.lathe([(.80, 0), (.80, .10), (.74, .15), (.60, .17), (.56, .28), (.44, .32), (1e-5, .32)], INK, METAL, 24)
    for i in range(24):
        if i % 2 == 0: p.at(R(z=i / 24 * TAU)); p.pbox(.12, .02, .06, 0, .79, .055, YEL, PAINT)      # hazard marks
    p.at()
    for i in range(9): z = .30 + i * .235; p.lathe([(.155, z), (.155, z + .235)], (Rr, Wt)[i % 2], PLASTIC, 14)
    for z in (.32, 1.30, 2.36): p.lathe([(.155, z - .03), (.19, z - .02), (.19, z + .03), (.155, z + .05)], 0x5c6270, METAL, 14)
    p.lathe([(.12, 2.38), (.12, 2.48), (.20, 2.50), (.20, 2.54)], 0x5c6270, METAL, 14)
    # the box with the crank nobody should turn
    p.box(.44, .24, .52, 0, .24, .92, 0x5f6b7d, METAL, .03); p.box(.36, .02, .22, 0, .365, 1.02, YEL, PLASTIC, .008); p.text("NO.", .17, T((0, .378, 1.02)), INK, PAINT, .005); p.bolt(-.12, .36, .78, .045, RED, None, PLASTIC); p.bolt(0, .36, .78, .035, GRN, None, PLASTIC)
    p.at(T((.22, .24, .92)) @ R(y=PI / 2)); p.cyl(0, 0, 0, .035, .10, 0x9aa0a8, METAL, 7); p.at(); p.tube([(.32, .24, .92), (.33, .24, .74), (.42, .24, .74)], .022, 0x9aa0a8, METAL, 6); p.limb((.40, .24, .74), (.48, .24, .74), .036, .036, RED, PLASTIC, 7)
    p.tube([(-.12, .30, .66), (-.16, .42, .45), (-.10, .50, .25)], .03, INK, PLASTIC, 6)
    return p


def siren_t():
    p = Kit("b_siren_t"); p.Q = 0.9; Y, D = 0xf0b32b, 0xb87f16
    p.lathe([(1e-5, -.15), (.17, -.14), (.20, -.05), (.20, .09), (.15, .15), (1e-5, .16)], 0xd8402f, METAL, 14); p.lathe([(.10, .15), (.095, .25), (.06, .31), (1e-5, .33)], 0xff7a4a, WET, 12); p.ring(0, 0, .17, .11, .02, 0x5c6270, METAL, 12, 4)
    for s in (-1, 1):
        p.at(R(y=s * PI / 2))
        p.lathe([(.10, .10), (.13, .16), (.12, .30), (.17, .48), (.26, .68), (.37, .84), (.43, .92), (.445, .95), (.42, .965), (.36, .88), (.24, .70), (.14, .50), (1e-5, .42)], Y, METAL, 20)
        p.ring(0, 0, .945, .43, .024, D, METAL, 20, 5); p.ring(0, 0, .30, .125, .02, D, METAL, 12, 4); p.lathe([(.05, .42), (.07, .62), (.04, .72), (1e-5, .74)], INK, METAL, 9)
        for i in range(3): p.at(R(y=s * PI / 2) @ R(z=i / 3 * TAU)); p.pbox(.30, .016, .03, .16, 0, .60, D, METAL, R(y=-.0))
    p.at(); return p


WAVE = lambda x: .13 * math.sin(x * 3.1 - .15) * min(1, x * 1.6)


def flag():
    p = Kit("b_flag"); g = (0x8b8f98, 0x70757f, 0x9c9689)
    p.lathe([(.60, 0), (.58, .08), (.50, .12), (.46, .22), (.36, .28), (1e-5, .30)], 0x7b808a, MATTE, 14)
    for i in range(9): a = i / 9 * TAU; p.lump(math.cos(a) * .44, math.sin(a) * .44, .12, .17, .13, .13, g[i % 3], MATTE, 7, 5, .22, i * 2.1, True)
    p.lathe([(.10, .24), (.10, .40), (.07, .44)], GOLD, METAL, 10); p.lathe([(.062, .40), (.055, 2.2), (.045, 4.24)], 0xe8e2d4, PLASTIC, 10)
    for z in (1.2, 2.2, 3.15): p.lathe([(.066, z), (.070, z + .02), (.070, z + .07), (.066, z + .09)], 0xb9563e, CLOTH, 10)
    p.lathe([(.05, 4.22), (.09, 4.25), (.06, 4.28), (.14, 4.36), (.15, 4.42), (.11, 4.49), (1e-5, 4.52)], GOLD, METAL, 12)
    p.tube([(.05, .06, 4.22), (.075, .065, 3.0), (.07, .07, 1.4), (.06, .075, 1.12)], .012, 0xd9c49a, CLOTH, 4); p.box(.05, .10, .16, 0, .075, 1.1, 0x5c6270, METAL, .012); p.ring(.01, .13, 1.02, .07, .013, 0xd9c49a, CLOTH, 10, 4, R(PI / 2), .8, 1.3)
    p.at(T((.16, .33, .27)) @ R(-.5, 0, -.3)); p.box(.34, .03, .22, 0, 0, .05, W3, WOOD, .012); p.text("MINE", .115, T((0, .018, .05)), INK, PAINT, .004); p.at()
    return p


def flag_t():
    p = Kit("b_flag_t"); A, B = 0x6a4fe0, 0x5a40c8
    top, bot = (lambda x: .55 - .03 * x - .03 * math.sin(x * 4)), (lambda x: -.55 + .05 * x + .03 * math.sin(x * 5) + (.05 * (int(x * 22) % 2) if x > 1.72 else 0))
    X = 1.80
    p.cloth(18, 6, lambda u, v: (.06 + u * (X - .06) + (.05 * (int(v * 6 + .5) % 2) if u > .99 else 0), WAVE(u * X), bot(u * X) + (top(u * X) - bot(u * X)) * v), A, CLOTH, .02)
    p.tube([(.05, 0, .60), (.05, 0, -.60)], .03, 0xe8e2d4, CLOTH, 5)
    for v0, v1 in ((.80, .92), (.08, .20)): p.cloth(14, 1, lambda u, v: (.10 + u * 1.66, WAVE(.10 + u * 1.66) + .024, bot(.1 + u * 1.66) + (top(.1 + u * 1.66) - bot(.1 + u * 1.66)) * (v0 + (v1 - v0) * v)), 0xf0b32b, CLOTH, .068)
    # the badge follows the cloth: a crowned smile on both sides
    def bend(o):
        for v in o.data.vertices: v.co.y += WAVE(v.co.x)
    for s in (1, -1):
        y = s * .030; m = lambda x, z, d=0: T((x, y + s * d, z))
        p.cloth(4, 18, lambda u, v: (.95 + math.cos(v * TAU) * .27 * u, WAVE(.95 + math.cos(v * TAU) * .27 * u) + s * .016, -.02 + math.sin(v * TAU) * .27 * u), 0xf4f1ea, CLOTH, .02)
        for o in [p.poly([(-.19, 0), (.19, 0), (.23, .20), (.11, .10), (0, .23), (-.11, .10), (-.23, .20)], .03, m(.95, .20, .004), GOLD, CLOTH)] + [p.disc(.95 + q * .10, y + s * .010, .04, .042, INK, CLOTH, 10, .024, .06) for q in (-1, 1)] + [p.poly([(math.cos(-PI * i / 8) * .15, math.sin(-PI * i / 8) * .13) for i in range(9)], .024, m(.95, -.08, .010), INK, CLOTH), p.pbox(.10, .03, .05, .95, y + s * .012, -.105, 0xf4f1ea, CLOTH)]: bend(o)
    o = p.box(.22, .06, .20, 1.50, 0, -.16, 0xd86a8c, CLOTH, .01, R(y=.2)); bend(o)                 # it was mended once
    return p


def mirrorball(p, r, n, m, z=0, cols=(0xc9d2e0, 0xe3e8ef, 0xaeb9cc, 0xd6dce6, 0x9fd3ea, 0xe6a6d0, 0xf0d58a, 0xb9a6ee), seed=3, gap=.07):
    """A ball of little mirrors: n rows, m round the middle; every mirror is one flat tile in its own shade."""
    rnd = random.Random(seed); p.ball(0, 0, z, r * .955, r * .955, r * .955, 0x5a6070, METAL, 14, 9)
    by = {}
    for j in range(n):
        e0, e1 = PI * (j + gap) / n, PI * (j + 1 - gap) / n; k = max(4, round(m * math.sin((e0 + e1) / 2)))
        for i in range(k):
            a0, a1 = (i + gap + (j % 2) * .5) / k * TAU, (i + 1 - gap + (j % 2) * .5) / k * TAU; P = lambda e, a: (math.sin(e) * math.cos(a) * r, math.sin(e) * math.sin(a) * r, z + math.cos(e) * r)
            by.setdefault(cols[rnd.randrange(4) if rnd.random() < .74 else 4 + rnd.randrange(len(cols) - 4)], []).append((P(e0, a0), P(e1, a0), P(e1, a1), P(e0, a1)))
    for c, q in by.items():
        vs = [v for f in q for v in f]; me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], [tuple(range(i * 4, i * 4 + 4)) for i in range(len(q))]); me.update(); p.obj(me, c, METAL, False)


def disco():
    p = Kit("b_disco")
    p.lathe([(.60, 0), (.60, .10), (.56, .14), (.50, .16), (1e-5, .17)], INK, PLASTIC, 24)
    for i in range(12): a = i / 12 * TAU; p.dome(math.cos(a) * .565, math.sin(a) * .565, .12, .035, .035, .035, (0xff7ac0, 0x7ae0ff, 0xffe27a)[i % 3], WET, 7, 3)
    for i, c in enumerate((0xd05a9c, 0x4aa6c8, 0xd8b23e, 0x7a5fd0, 0x4aa6c8, 0xd05a9c, 0x7a5fd0, 0xd8b23e)): a = i / 8 * TAU; p.at(R(z=a) @ T((0, 0, .166)) @ R(PI / 2)); p.poly([(.08, .06), (.08, .40), (-.13, .38), (-.03, .05)], .012, Matrix.Identity(4), c, PLASTIC)
    p.at(); p.tube([(.55, 0, .10), (.55, 0, 2.55), (.50, 0, 2.78), (.36, 0, 2.90), (.0, 0, 2.93)], .045, 0xb4bcc9, METAL, 9); p.lathe([(.085, .14), (.085, .20), (.055, .24)], GOLD, METAL, 10, T((.55, 0, 0))); p.lathe([(.05, 2.86), (.05, 2.98), (1e-5, 3.0)], GOLD, METAL, 9)
    # a speaker and a pair of shoes: somebody is dancing in socks
    p.box(.30, .26, .52, -.24, -.24, .42, 0x3a3550, WOOD, .025); p.at(T((-.24, -.105, 0))); p.at(T((-.24, -.11, .34)) @ R(-PI / 2)); p.lathe([(.105, 0), (.10, .015), (.03, -.005), (1e-5, .01)], 0x8a90a0, PLASTIC, 12); p.at(T((-.24, -.11, .56)) @ R(-PI / 2)); p.lathe([(.055, 0), (.05, .012), (1e-5, .004)], GOLD, METAL, 9)
    for s in (0, 1): p.at(T((.02 + s * .16, .30 - s * .05, .17)) @ R(z=.4 + s * .5)); p.box(.10, .24, .03, 0, 0, .015, 0xeae6dc, PLASTIC, .008); p.ball(0, .06, .04, .055, .075, .05, RED, WET, 8, 5); p.box(.10, .12, .09, 0, -.05, .06, RED, WET, .02)
    p.at(); return p


def disco_t():
    p = Kit("b_disco_t"); mirrorball(p, .55, 12, 22); p.lathe([(.12, .52), (.10, .57), (.03, .60), (.03, .63)], GOLD, METAL, 10); p.lathe([(1e-5, -.57), (.06, -.55), (.09, -.52)], GOLD, METAL, 8); return p


def duckling(p, x, y, z, s, Y=0xf5c431):
    """A rubber duck, s = its length."""
    k = p.M; p.M = k @ T((x, y, z)) @ Matrix.Scale(s, 4)
    p.ball(0, -.04, .27, .30, .40, .25, Y, WET, 14, 8); p.ball(0, -.40, .36, .13, .17, .10, Y, WET, 9, 5, R(-.7)); p.ball(0, .20, .64, .22, .22, .21, Y, WET, 13, 8)
    p.ball(0, .42, .60, .11, .11, .035, 0xee7a22, WET, 9, 5, R(.12)); p.ball(0, .40, .565, .085, .08, .025, 0xd8641a, WET, 8, 4)
    for q in (-1, 1): p.ball(q * .28, -.06, .32, .07, .22, .14, tone(Y, .9), WET, 9, 5, R(.25, q * .15)); p.eye(q * .105, .36, .70, .055, (0, 0), None, None, 8)
    p.M = k


def trophy():
    p = Kit("b_trophy"); p.Q = .72; G, G2 = 0xffd154, 0xe8a42a
    p.box(.80, .80, .14, 0, 0, .07, 0x3a2a3a, WOOD, .025); p.box(.66, .66, .30, 0, 0, .29, 0x54384a, WOOD, .02); p.box(.74, .74, .08, 0, 0, .47, 0x3a2a3a, WOOD, .02)
    p.box(.46, .02, .20, 0, .335, .29, G, METAL, .008); p.text("BEST EVER", .078, T((0, .348, .325)), 0x4a3210, METAL, .003); p.pbox(.30, .008, .012, 0, .347, .265, 0x4a3210, METAL); p.pbox(.20, .008, .012, 0, .347, .235, 0x4a3210, METAL)
    p.lathe([(.25, .51), (.25, .55), (.20, .59), (.10, .64), (.065, .72), (.11, .78), (.115, .82), (.065, .87), (.09, .95), (.22, 1.02), (.34, 1.14), (.42, 1.32), (.45, 1.50), (.455, 1.60), (.50, 1.64), (.50, 1.67), (.44, 1.67), (.42, 1.55), (1e-5, 1.45)], G, METAL, 24)
    p.ring(0, 0, 1.50, .455, .016, G2, METAL, 24, 4)
    for i in range(12): p.at(R(z=i / 12 * TAU)); p.tube([(.13, 0, .955), (.28, 0, 1.055), (.385, 0, 1.19)], [.022, .035, .012], G2, METAL, 5)
    p.at()
    for s in (-1, 1): p.tube(smooth([(s * .44, 0, 1.52), (s * .60, 0, 1.62), (s * .76, 0, 1.58), (s * .80, 0, 1.42), (s * .70, 0, 1.24), (s * .54, 0, 1.14), (s * .42, 0, 1.18), (s * .46, 0, 1.26)], 2), .036, G, METAL, 7)
    p.star(.17, T((0, .45, 1.33)) @ R(.18), 0xfff0b8, METAL, .06, 5, .48)
    p.lathe([(.43, 1.60), (1e-5, 1.63)], 0x6fbfe0, WET, 16); duckling(p, 0, .02, 1.56, .42)                                                                  # the best thing that ever happened on this roof
    return p


ALL = (block, wall, ramp, bridge, tramp, fan, fan_t, cannon, zapper, pie, pie_t, decoy, glue, fire, fire_t, siren, siren_t, flag, flag_t, disco, disco_t, trophy)

if __name__ == "__main__":
    pack(OUT, ALL, {"b_wall": 1850, "b_bridge": 2300, "b_pie_t": 2100, "b_decoy": 1900, "b_fire": 1850})
