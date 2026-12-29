"""The sets of the city's stories, modelled (2026-12-28): the ten weird rooftop things (cft-roofs.js, r_*), the villains' streets
(cft-story.js, s_*), the stash in a gap (cft-camp.js, c_stash), the spring and the ramps' flags (cft-stunt.js, t_*), the props of the little
collecting games (cft-snag.js, n_*), bread and legs of the wacky events (cft-wacky.js, w_*).

    python -I tools/slots.py blender tools/models_sets.py         writes theme/assets/mod-roofs.glb (r_*) and mod-sets.glb; then raise PACKS.roofs / .sets in cft-world.js

A piece takes the place of the coded shape of the same name: same size, same origin, front to +y (the game's -z). What glows or has a
material of its own (flames, dance tiles, the TV picture, the glass dome) stays coded.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import random
from set_kit import *
from models_build import duckling, mirrorball, W1, W2, W3, W4, RED, YEL, BLU, GRN, PUR, PNK

OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-%s.glb")


# ------------------------------------------------------------------ the hot tub
def flamingo(p, x, y, yaw, s, look=0):
    k = p.M; p.M = k @ T((x, y, 0)) @ R(z=yaw) @ Matrix.Scale(s, 4); A, B, C = 0xf57fb4, 0xe85a98, 0xfab0cf
    p.ball(0, -.05, .94, .17, .28, .16, A, HAIR, 11, 7, R(.12)); p.ball(0, -.30, .97, .10, .16, .08, B, HAIR, 8, 5, R(-.5))
    for q in (-1, 1): p.ball(q * .13, -.08, .97, .05, .22, .12, B, HAIR, 8, 5, R(.15)); p.ball(q * .15, -.20, .94, .035, .14, .06, C, HAIR, 7, 4, R(-.1))
    p.tube(smooth([(0, .16, .98), (0, .30, 1.06), (0, .28, 1.24), (0, .17, 1.38), (0, .20, 1.50), (0, .29, 1.53)], 2), [.07, .062, .055, .05, .045, .042, .04, .04, .042, .045, .05], A, HAIR, 7)
    p.ball(0, .31, 1.53, .062, .085, .065, A, HAIR, 9, 6); p.tube([(0, .36, 1.53), (0, .45, 1.51), (0, .49, 1.44)], [.042, .034, .012], 0xf3e6d6, PLASTIC, 6); p.tube([(0, .455, 1.505), (0, .495, 1.43)], [.036, .008], 0x2a2430, PLASTIC, 6)
    for q in (-1, 1): p.ball(q * .052, .34, 1.555, .018, .02, .022, 0x17141f, WET, 6, 4)
    p.tube([(.04, -.03, .82), (.045, -.05, .42), (.04, -.02, .0)], .016, B, SKIN, 5); p.ball(.045, -.05, .42, .026, .026, .03, B, SKIN, 5, 4); p.tube([(-.04, -.03, .82), (-.045, .14, .58), (-.04, -.09, .50)], .016, B, SKIN, 5)
    for a in (-.5, 0, .5): p.tube([(.04, -.02, .012), (.04 + math.sin(a) * .11, -.02 + math.cos(a) * .11, .008)], .011, B, SKIN, 4)
    p.M = k


def tub():
    p = Kit("r_tub"); n = 24
    for i in range(n): p.at(R(z=i / n * TAU)); p.box(.35, .10, .60, 0, 1.30, .30, (0x9a6238, 0x84502c, 0xa8703f, 0x8f5930)[(i * 7) % 4], WOOD, .02)
    p.at(); p.lathe([(1.25, .05), (1e-5, .07)], 0x3a6f7a, PLASTIC, 24)
    for z in (.12, .44): p.lathe([(1.36, z - .035), (1.38, z - .03), (1.38, z + .03), (1.36, z + .035)], 0x4a4f58, METAL, 28)
    p.at(T((0, 0, 0)))
    for i in range(12): p.at(R(z=(i + .5) / 12 * TAU)); p.box(.70, .24, .06, 0, 1.275, .625, (0xc08a54, 0xb57d48, 0xcc9862)[i % 3], WOOD, .018)
    p.at()
    # steps, a towel, slippers, a drink, the control nobody dares to touch
    p.box(.80, .22, .12, 0, -1.76, .06, 0x84502c, WOOD, .02); p.box(.80, .24, .05, 0, -1.76, .14, 0xa9703f, WOOD, .015); p.box(.80, .26, .25, 0, -1.53, .125, 0x84502c, WOOD, .02); p.box(.84, .30, .05, 0, -1.54, .27, 0xb57d48, WOOD, .015)
    for i in range(6): p.at(R(z=2.45 + (i - 2.5) * .055)); p.box(.075, .30, .02, 0, 1.29, .665, (0x59b7cf, 0xeae6dc)[i % 2], CLOTH, 0); p.box(.075, .02, .34, 0, 1.43, .50, (0x59b7cf, 0xeae6dc)[i % 2], CLOTH, 0)
    p.at()
    for q in (-1, 1): p.at(T((.62 + q * .10, -1.78 + q * .04, 0)) @ R(z=.3 + q * .2)); p.ball(0, 0, .025, .06, .13, .025, 0xf59ac0, CLOTH, 9, 4); p.tube([(-.06, .02, .03), (-.03, .05, .09), (.03, .05, .09), (.06, .02, .03)], .022, 0xe0608f, CLOTH, 5)
    p.at(R(z=-1.25) @ T((0, 1.27, .655))); p.lathe([(.05, 0), (.05, .01), (.008, .02), (.008, .10), (.075, .18), (.07, .19), (1e-5, .155)], 0xf2b04a, GLASS, 10); p.tube([(.02, 0, .15), (.07, 0, .30)], .006, RED, PLASTIC, 4); p.disc(-.05, 0, .19, .05, 0xf0d040, WET, 9, .012)
    p.at(R(z=2.0)); p.box(.34, .12, .28, 0, 1.42, .30, 0x3a3f47, PLASTIC, .025); p.at(R(z=2.0) @ T((0, 1.485, .33)));
    for i, c in enumerate((GRN, YEL, RED)): p.bolt(-.09 + i * .09, 0, .05, .03, c, None, PLASTIC)
    p.box(.22, .008, .05, 0, 0, -.06, 0x9fe6d0, GLASS, 0)
    p.at(); p.lathe([(.17, 0), (.18, .02), (.17, .05), (.12, .05)], 0xeae6dc, CLOTH, 12, T((1.60, -1.15, 0))); p.lathe([(.16, .05), (.17, .08), (.15, .11), (1e-5, .115)], 0xf27aa0, CLOTH, 12, T((1.60, -1.15, 0)))
    flamingo(p, -1.75, .9, .7, 1.05); flamingo(p, 1.8, .7, -.9, .9); flamingo(p, -1.5, -1.25, 2.2, .8)
    return p


def tubwater():
    p = Kit("r_tubwater"); rnd = random.Random(4)
    p.lathe([(1.25, .0), (1.0, .012), (.7, .0), (.4, .012), (1e-5, .004)], 0x3fbcd0, WET, 28, None, None, 3); p.lathe([(1.25, .004), (1.18, .016), (1.12, .006)], 0xbdeef2, WET, 28)
    for i in range(34):
        a, q = i * 2.4 + rnd.random() * .5, .55 + .62 * math.sqrt(rnd.random()); r = .05 + .10 * rnd.random(); p.dome(math.cos(a) * q, math.sin(a) * q, .0, r, r, r * .75, (0xf1fbfc, 0xdff5f8)[i % 2], WET, 7, 3)
    for a in (.7, 2.9, 4.6):
        for i in range(4): b = a + i * .16; p.dome(math.cos(b) * (1.05 - .07 * (i % 2)), math.sin(b) * (1.05 - .07 * (i % 2)), .03, .12, .12, .13, 0xf6fdfd, WET, 8, 3)
    return p


def duck():
    p = Kit("r_duck"); duckling(p, 0, 0, .0, .98); p.at(T((0, .20, .84)) @ R(.12)); p.lathe([(.19, 0), (.20, .015), (.125, .03), (.12, .13), (.10, .14), (1e-5, .14)], 0x2b2740, CLOTH, 12); p.lathe([(.126, .03), (.124, .065)], RED, CLOTH, 12); p.at(); return p


# ------------------------------------------------------------------ the pigeon parliament
def house():
    p = Kit("r_house")
    for k in range(3):
        for s in (-1, 1):
            for i in range(3):
                a, r, h = s * (.28 + i * .4), 1.62 + k * .42 - .42, .2 + k * .34; w = .60 + k * .12
                p.at(T((math.sin(a) * r, -(math.cos(a) * r - .75), 0)) @ R(z=a))                       # (its back is to the outside, -y)
                p.box(w, .34, h - .03, 0, 0, (h - .03) / 2, (0x6d4326, 0x74492a)[i % 2], WOOD, .02); p.box(w * .8, .02, h * .55, 0, .17, h * .45, 0x8a5730, WOOD, .008) if k == 0 else p.box(w * .8, .02, .16, 0, .17, h - .14, 0x8a5730, WOOD, .008)
                p.box(w + .02, .37, .045, 0, 0, h, 0x2f7a4c, CLOTH, .015); p.box(w * .96, .06, .02, 0, .165, h + .012, GOLD, METAL, 0)
    p.at(T((0, 1.5, 0)))                                                                                # the speaker's desk, seen from the front
    p.box(.80, .58, .10, 0, 0, .05, 0x54341c, WOOD, .02); p.box(.70, .48, .58, 0, 0, .38, 0x7a4b2a, WOOD, .02); p.box(.84, .62, .07, 0, 0, .715, 0x9a6238, WOOD, .02)
    for s in (-1, 1): p.box(.09, .54, .60, s * .31, 0, .38, 0x643d20, WOOD, .015)
    p.at(T((0, 1.5, 0)) @ R(z=PI)); p.lathe([(.155, 0), (.15, .02), (.12, .03), (1e-5, .03)], GOLD, METAL, 18, T((0, .245, .41)) @ R(-PI / 2)); p.ball(-.01, .28, .40, .075, .02, .05, 0x8a93a3, HAIR, 8, 5); p.ball(.055, .28, .455, .035, .02, .035, 0x8a93a3, HAIR, 7, 4); p.poly([(.08, .46), (.12, .45), (.08, .44)], .02, T((0, .28, 0)), 0xe8a34a, PLASTIC)
    p.box(.30, .20, .02, .18, -.12, .76, 0xf4f1ea, MATTE, 0, R(z=.2)); p.at(T((-.27, 1.40, .75)) @ R(z=.7)); p.cyl(0, 0, 0, .07, .03, 0x54341c, WOOD, 10); p.at(T((-.27, 1.42, .82)) @ R(0, PI / 2, .7)); p.cyl(0, 0, -.06, .036, .12, 0x9a6238, WOOD, 8); p.tube([(0, 0, 0), (.03, -.18, 0)], .013, 0xb57d48, WOOD, 5)
    # their flag: a slice of bread on a noble field
    p.at(T((.9, 1.6, 0))); p.lathe([(.16, 0), (.15, .05), (.06, .08), (.05, .14)], 0x5c6270, METAL, 12); p.cyl(0, 0, .1, .025, 1.92, 0xb8bcc4, METAL, 8); p.ball(0, 0, 2.06, .05, .05, .05, GOLD, METAL, 8, 6)
    w = lambda x: .06 * math.sin(x * 6) * min(1, x * 3)
    p.cloth(10, 3, lambda u, v: (.03 + u * .74, w(u * .74), 1.52 + v * .44 - .02 * u), 0x2f6fb4, CLOTH, .016); p.cloth(8, 1, lambda u, v: (.03 + u * .74, w(u * .74), 1.505 + v * .05 - .02 * u), GOLD, CLOTH, .026)
    for s in (-1, 1): p.poly([(-.11, -.10), (.11, -.10), (.11, .04), (.13, .08), (.09, .125), (-.09, .125), (-.13, .08), (-.11, .04)], .012, T((.40, w(.37) + s * .022, 1.74)), 0xc98a4a, CLOTH); p.poly([(-.085, -.075), (.085, -.075), (.085, .04), (.10, .075), (.07, .10), (-.07, .10), (-.10, .075), (-.085, .04)], .012, T((.40, w(.37) + s * .029, 1.74)), 0xf2dba8, CLOTH)
    p.at()
    for i in range(9): a = i * 2.4; p.lump(math.cos(a) * .5, .5 + math.sin(a) * .5, .012, .025, .02, .015, 0xe0b878, MATTE, 5, 3, .2, i)
    return p


def bird():
    p = Kit("r_bird"); p.Q = .8; A, B, C = 0x8b95a5, 0x6a7482, 0x4a5260
    p.ball(0, -.02, .20, .10, .17, .098, A, HAIR, 11, 7, R(.25)); p.ball(0, .08, .235, .085, .085, .10, 0x9aa3b2, HAIR, 9, 6)
    p.lathe([(.078, .24), (.072, .29), (.058, .335), (.05, .37)], 0x4c8474, HAIR, 9, T((0, .115, 0)), None, 2); p.lathe([(.082, .235), (.080, .262)], 0x77689c, HAIR, 9, T((0, .113, 0)), None, 2); p.ball(0, .135, .415, .062, .07, .062, B, HAIR, 10, 7)
    p.tube([(0, .19, .412), (0, .235, .40), (0, .25, .385)], [.02, .013, .004], 0x3a3540, PLASTIC, 5); p.ball(0, .195, .425, .018, .016, .01, 0xf4f1ea, PLASTIC, 6, 4)
    for s in (-1, 1):
        p.ball(s * .05, .155, .43, .020, .02, .022, 0xf58a3a, WET, 7, 5); p.ball(s * .062, .162, .431, .011, .012, .013, 0x17141f, WET, 5, 4)
        p.ball(s * .088, -.05, .215, .032, .155, .075, B, HAIR, 8, 5, R(.22)); p.ball(s * .102, -.09, .205, .02, .05, .055, C, HAIR, 6, 4, R(.22))
        p.tube([(s * .045, 0, .13), (s * .048, .01, .01)], .010, 0xe06a5a, SKIN, 4)
        for a in (-.5, 0, .5): p.tube([(s * .048, .01, .008), (s * .048 + math.sin(a) * .05, .01 + math.cos(a) * .05, .006)], .007, 0xe06a5a, SKIN, 3)
    p.poly([(-.045, 0), (.045, 0), (.065, -.17), (.02, -.185), (-.02, -.185), (-.065, -.17)], .018, T((0, -.14, .195)) @ R(-PI / 2 + .25) @ R(z=PI) @ R(y=PI), C, HAIR)
    return p


# ------------------------------------------------------------------ the living room
def sofa():
    p = Kit("r_sofa"); S, L, D = 0xc05a3c, 0xd87350, 0x9c4530
    for i, (r, c) in enumerate(((1, 0x2e5f7a), (.86, 0xe3d3aa), (.70, 0x2e5f7a), (.46, 0xb9563e), (.34, 0x2e5f7a))): p.lathe([(1.95 * r, .002), (1.93 * r, .014 + i * .005), (1e-5, .014 + i * .005)], c, CLOTH, 36, Matrix.Diagonal((1, .872, 1, 1)))
    for i in range(30): a = i / 30 * TAU; p.at(T((math.cos(a) * 1.95, math.sin(a) * 1.70, .008)) @ R(z=math.atan2(math.sin(a) * 1.7, math.cos(a) * 1.95))); p.pbox(.10, .05, .012, .03, 0, 0, 0xe3d3aa, CLOTH)
    p.at(T((0, -1.05, 0)))                                                                              # the sofa looks to +y
    p.box(1.90, .78, .20, 0, 0, .20, S, CLOTH, .04)
    for s in (-1, 1):
        p.box(.82, .68, .16, s * .42, .06, .355, L, CLOTH, .055); p.at(T((0, -1.05, 0)) @ T((s * .42, -.27, .62)) @ R(.17)); p.box(.80, .20, .48, 0, 0, 0, L, CLOTH, .07)
        for x in (-.18, .18): p.bolt(x, .10, .03, .025, D, None, CLOTH)
        p.at(T((0, -1.05, 0))); p.box(.20, .82, .42, s * .98, 0, .30, S, CLOTH, .03); p.at(T((s * .98, -1.05, .53)) @ R(PI / 2)); p.cyl(0, 0, -.42, .135, .84, S, CLOTH, 14, None, None, .03); p.at(T((s * .98, -.625, .53)) @ R(-PI / 2)); p.lathe([(.10, 0), (.06, .012), (1e-5, .014)], D, CLOTH, 12); p.at(T((0, -1.05, 0)))
        for y in (-.3, .3): p.cyl(s * .85, y, 0, .035, .11, 0x54341c, WOOD, 7, .05)
    p.box(1.96, .16, .50, 0, -.37, .50, S, CLOTH, .05)
    p.at(T((-.62, -1.20, .60)) @ R(.35, .7)); p.box(.36, .11, .36, 0, 0, 0, YEL, CLOTH, .05); p.star(.10, T((0, .06, 0)) @ R(y=-.7), 0xf4e6b8, CLOTH, .015)
    p.at(T((.62, -.80, .445))); p.box(.44, .40, .02, .06, -.05, 0, 0x5f9a8c, CLOTH, 0); p.box(.44, .02, .30, .06, .14, -.14, 0x5f9a8c, CLOTH, 0)
    for i in range(3): p.pbox(.05, .404, .022, -.08 + i * .14, -.05, .002, CREAM, CLOTH); p.pbox(.05, .024, .30, -.08 + i * .14, .141, -.14, CREAM, CLOTH)
    # the TV on its cabinet
    p.at(T((0, 1.35, 0)) @ R(z=PI)); p.box(1.10, .46, .28, 0, 0, .21, 0x6d4326, WOOD, .025)
    for s in (-1, 1): p.box(.48, .02, .20, s * .26, .235, .21, 0x8a5730, WOOD, .01); p.bolt(s * .06, .245, .21, .02, GOLD)
    for x in (-.45, .45):
        for y in (-.15, .15): p.cyl(x, y, 0, .025, .08, 0x3a2414, WOOD, 6, .035)
    p.box(.94, .36, .62, 0, -.03, .67, 0x8a5a34, WOOD, .05); p.box(.90, .04, .58, 0, .155, .67, 0x2b2622, PLASTIC, .02)
    # the picture itself is a plane of the game's at x = -.06 (its own frame of reference), 0.02 in front of this glass
    for x0, x1, z0, z1 in ((-.33, .45, .92, .945), (-.33, .45, .415, .44)): p.box(x1 - x0, .03, z1 - z0, (x0 + x1) / 2, .19, (z0 + z1) / 2, 0xb9bdc4, METAL, .006)
    for x in (-.315, .435): p.box(.025, .03, .53, x, .19, .68, 0xb9bdc4, METAL, .006)
    for z in (.82, .70): p.bolt(-.385, .175, z, .035, 0xc8ccd2)
    for i in range(4): p.pbox(.07, .01, .012, -.385, .178, .56 + i * .03, 0xc8ccd2, METAL)
    p.lathe([(.09, .97), (.08, 1.0), (.03, 1.03), (1e-5, 1.035)], 0x2b2622, PLASTIC, 10)
    for s in (-1, 1): p.tube([(0, 0, 1.0), (s * .30, .04, 1.45)], .010, 0xc8ccd2, METAL, 5); p.ball(s * .30, .04, 1.45, .02, .02, .02, 0xc8ccd2, METAL, 6, 4)
    p.lump(.30, .02, 1.01, .10, .07, .05, 0x4f7f35, LEAF, 7, 4, .3, 2)
    # a lamp, the pizza, remote and slippers
    p.at(T((1.5, -.9, 0))); p.lathe([(.18, 0), (.17, .03), (.05, .05), (.03, .10)], 0x5c6270, METAL, 14); p.cyl(0, 0, .05, .018, 1.25, GOLD, METAL, 7); p.lathe([(.30, 1.27), (.165, 1.61), (.155, 1.61), (.285, 1.275)], 0xf6dfa8, CLOTH, 16, None, (8, 0, 0, 0)); p.lathe([(.302, 1.265), (.302, 1.295)], 0xd9a050, CLOTH, 16); p.lathe([(.168, 1.585), (.168, 1.615)], 0xd9a050, CLOTH, 16); p.tube([(.12, 0, 1.28), (.12, 0, 1.10)], .006, GOLD, METAL, 3); p.ball(.12, 0, 1.09, .02, .02, .02, GOLD, METAL, 6, 4); p.ball(0, 0, 1.38, .07, .07, .09, 0xfff3cf, WET, 8, 5)
    p.at(T((-.50, -.10, .035)) @ R(z=.3)); p.box(.50, .50, .035, 0, 0, .018, 0xd9c49a, MATTE, .006); p.box(.50, .03, .48, 0, .30, .20, 0xd9c49a, MATTE, .006, R(-.35)); p.text("PIZZA", .13, T((0, .282, .22)) @ R(-.35) @ R(z=PI), 0xb5402c, MATTE, .004)
    p.lathe([(.205, .036), (.215, .06), (.19, .068), (.18, .055), (1e-5, .056)], 0xd99a4c, MATTE, 16); p.poly([(math.cos(.4 + i / 13 * (TAU - .7)) * .183, math.sin(.4 + i / 13 * (TAU - .7)) * .183) for i in range(14)] + [(0, 0)], .01, T((0, 0, .058)) @ R(PI / 2), 0xf0c04a, WET)
    for x, y in ((.08, .10), (-.10, .05), (.03, -.10), (-.05, .13), (-.09, -.08)): p.cyl(x, y, .06, .035, .012, 0xb93a2c, WET, 8)
    p.at(T((.32, .02, .04)) @ R(z=-.5)); p.box(.07, .20, .03, 0, 0, .015, 0x2b2740, PLASTIC, .01); p.bolt(0, .06, .032, .014, RED, R(PI / 2), PLASTIC)
    for i in range(6): p.pbox(.014, .014, .006, (i % 2) * .03 - .015, .02 - i // 2 * .03, .033, 0xb9bdc4, PLASTIC)
    for q in (-1, 1): p.at(T((.35 + q * .09, -.52, .035)) @ R(z=q * .18)); p.ball(0, 0, .03, .055, .12, .03, 0x7a5aa8, CLOTH, 9, 4); p.ball(0, .04, .06, .055, .075, .045, 0x9a7ac8, CLOTH, 9, 5)
    p.at(); return p


def cushion():
    p = Kit("r_cushion"); A, B, C = 0xe8567f, 0xc13a66, 0xf59ab4; n = 32
    vs, fs = [], []; prof = [(0, .02), (.6, 0), (1.15, .04), (1.42, .16), (1.50, .30), (1.42, .44), (1.15, .575), (.75, .65), (.35, .675), (0, .68)]
    for r, z in prof:
        for i in range(n): a = i / n * TAU; k = 1 + (.022 * math.cos(a * 16) if .5 < r < 1.45 else 0); vs.append((math.cos(a) * max(r, 1e-5) * k, math.sin(a) * max(r, 1e-5) * k, z))
    for j in range(len(prof) - 1): fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); p.obj(me, A, PLASTIC)
    p.ring(0, 0, .30, 1.50, .05, B, PLASTIC, 40, 6)
    # the neck: a flat rubber mouth with frilled lips
    p.lathe([(.38, -.10), (.30, .20), (.28, .45), (.34, .62), (.42, .76), (.40, .80), (.30, .70), (1e-5, .60)], A, PLASTIC, 16, T((0, 1.42, .30)) @ R(-PI / 2) @ Matrix.Diagonal((1, .32, 1, 1)), None, 2); p.ring(0, 2.18, .30, .41, .035, B, PLASTIC, 20, 5, R(PI / 2) @ Matrix.Diagonal((1, .32, 1, 1))); p.ring(0, 1.70, .30, .30, .03, B, PLASTIC, 16, 5, R(PI / 2) @ Matrix.Diagonal((1, .34, 1, 1)))
    # what is written on it, and a face that knows
    zt = lambda r: .685 - .05 * r * r
    for s, y in (("PUSH", .62),): p.at(T((0, y, zt(y) - .012)) @ R(PI / 2 - .10)); p.text(s, .46, Matrix.Identity(4), 0xfbe3ea, PAINT, .012)
    p.at()
    for q in (-1, 1): p.lathe([(.105, 0), (.09, .03), (1e-5, .04)], 0xfbe3ea, PLASTIC, 12, T((q * .30, -.10, .672))); p.ball(q * .28, -.14, .71, .05, .065, .02, 0x2b1a30, PLASTIC, 8, 4); p.tube([(q * .16, .07, .69), (q * .30, .13, .69), (q * .44, .09, .68)], .024, B, PLASTIC, 5); p.ball(q * .58, -.36, .655, .12, .08, .02, C, PLASTIC, 9, 4)
    p.tube([(-.34, -.42, .672), (-.18, -.54, .67), (0, -.58, .67), (.18, -.54, .67), (.38, -.36, .672)], .034, 0x7a1f40, PLASTIC, 6); p.poly([(-.10, 0), (.10, 0), (.07, .13), (0, .16), (-.07, .13)], .03, T((.10, -.60, .675)) @ R(PI / 2) @ R(y=PI) @ R(z=PI), 0xf07a90, WET)
    p.at(T((-1.02, .62, .575)) @ R(0, -.42, .6)); p.box(.30, .10, .02, 0, 0, .02, 0xe0b58a, CLOTH, .006); p.box(.10, .102, .024, 0, 0, .021, 0xf0d0a8, CLOTH, 0); p.at()       # patched: it has seen things
    return p


# ------------------------------------------------------------------ gnomes, and their fire
def gfire():
    p = Kit("r_fire"); g = (0x8b8f98, 0x70757f, 0x9c9689); p.lathe([(.36, 0), (.30, .02), (1e-5, .03)], 0x35302f, MATTE, 12)
    for i in range(9): a = i / 9 * TAU; p.lump(math.cos(a) * .40, math.sin(a) * .40, .06, .115, .09, .085, g[i % 3], MATTE, 7, 5, .22, i * 1.9, True)
    for i in range(4):
        a = i / 4 * TAU + .4; c, s = math.cos(a), math.sin(a); p.tube([(c * .30, s * .30, .05), (c * .08, s * .08, .19)], [.045, .042], 0x7a4f2e, BARK, 6); p.tube([(c * .08, s * .08, .19), (-c * .06, -s * .06, .27)], [.042, .03], 0x2a2320, BARK, 6)
    for i in range(5): a = i * 2.2; p.lump(math.cos(a) * .17, math.sin(a) * .17, .04, .04, .035, .028, (0xe0581e, 0xff8a2a)[i % 2], MATTE, 5, 4, .25, i, True)
    p.tube([(.56, .1, .02), (.36, .06, .24), (.18, .02, .42)], .009, 0x8a5c36, WOOD, 4); p.limb((.20, .025, .40), (.10, .0, .48), .032, .032, 0xc0583c, WET, 7)    # a gnome-sized sausage
    return p


def gnome():
    p = Kit("r_gnome"); p.Q = .85; C, S, H, Bd = 0x2f66b0, 0xf0b690, 0xd0382c, 0xece6da
    for s in (-1, 1):
        p.ball(s * .10, .07, .05, .075, .125, .055, 0x4a3020, SKIN, 9, 5); p.ball(s * .10, .01, .10, .06, .06, .06, 0x3a2a1a, SKIN, 7, 4)
        p.limb((s * .17, .02, .40), (s * .235, .10, .26), .07, .055, C, CLOTH, 8); p.ring(s * .235, .105, .25, .042, .017, 0xeae6dc, CLOTH, 8, 4, R(-.5)); p.ball(s * .235, .13, .205, .045, .05, .05, S, SKIN, 7, 5)
    p.lathe([(.15, .10), (.205, .17), (.212, .27), (.18, .38), (.12, .46)], C, CLOTH, 14, Matrix.Diagonal((1, .88, 1, 1)), None, 2); p.lathe([(.216, .205), (.219, .21), (.219, .255), (.216, .26)], 0x3a2a1a, SKIN, 14, Matrix.Diagonal((1, .90, 1, 1))); p.box(.08, .03, .075, 0, .195, .232, GOLD, METAL, .01)
    p.ball(0, .0, .56, .145, .135, .14, S, SKIN, 12, 7)
    # the beard: a big soft drop with curls, the moustache on top
    p.lathe([(1e-5, .20), (.05, .24), (.11, .33), (.145, .43), (.14, .52), (.10, .56)], Bd, HAIR, 11, T((0, .075, 0)) @ Matrix.Diagonal((1, .62, 1, 1)), None, 2)
    for s in (-1, 1): p.ball(s * .06, .150, .505, .07, .035, .033, 0xf6f2e8, HAIR, 8, 5, R(0, s * .35)); p.ball(s * .055, .125, .612, .030, .02, .033, 0xf4f1ea, WET, 8, 5); p.ball(s * .050, .143, .610, .015, .01, .018, 0x17141f, WET, 6, 4); p.ball(s * .058, .125, .655, .042, .025, .016, Bd, HAIR, 7, 4, R(0, s * -.3)); p.ball(s * .145, 0, .57, .025, .03, .04, S, SKIN, 6, 4)
    p.ball(0, .150, .555, .042, .042, .038, 0xe5886c, SKIN, 8, 6)
    p.lathe([(.175, .645), (.182, .67), (.165, .70)], 0xb52c22, CLOTH, 14, None, None, 2); p.tube(smooth([(0, 0, .68), (0, 0, .82), (0, -.02, .95), (.03, -.07, 1.05), (.08, -.10, 1.08)], 2), [.165, .142, .115, .092, .072, .05, .036, .024, .012], H, CLOTH, 12)
    return p


# ------------------------------------------------------------------ a hole of golf
def green():
    p = Kit("r_green"); A, B = 0x46a052, 0x3c9048
    for i in range(11): p.pbox(2.0, 5.3 / 11, .05, 0, -2.65 + (i + .5) * 5.3 / 11, .025, (A, B)[i % 2], CLOTH)
    for s in (-1, 1):
        for i in range(5): p.box(.12, 1.09, .17, s * 1.05, -2.18 + i * 1.09, .085, (0xd4483c, 0xeae6dc)[i % 2], PAINT if 0 else PLASTIC, .02)
        for i in range(3): p.box(.74, .12, .17, -.74 + i * .74, s * 2.72, .085, (0xeae6dc, 0xd4483c)[i % 2], PLASTIC, .02)
    p.at(T((0, 2.1, 0))); p.lathe([(.165, .05), (.155, .056), (.135, .052)], 0xf4f1ea, PLASTIC, 18); p.lathe([(.137, .0525), (1e-5, .0525)], 0x0d1510, MATTE, 18); p.cyl(0, 0, .05, .016, 1.46, 0xf4f1ea, PLASTIC, 7)
    for i in range(3): p.lathe([(.0175, .3 + i * .4), (.0175, .42 + i * .4)], RED, PLASTIC, 7)
    p.cloth(6, 3, lambda u, v: (.01 + u * .44, .035 * math.sin(u * 5), 1.36 + (v - .5) * .30 * (1 - u)), YEL, CLOTH, .012); p.text("1", .15, T((.12, .03, 1.36)), INK, CLOTH, .004)
    # the windmill: it stands on two feet, the ball rolls between them (|x| < 0.28)
    p.at(T((0, .5, 0)))
    for s in (-1, 1): p.box(.34, .60, .62, s * .45, 0, .31, 0xe9e1cd, MATTE, .03); p.box(.38, .64, .10, s * .45, 0, .05, 0x9a8f7c, MATTE, .02)
    p.box(1.24, .60, .16, 0, 0, .66, 0xe9e1cd, MATTE, .02); p.box(1.30, .66, .06, 0, 0, .75, 0x8a5730, WOOD, .015); p.box(1.16, .56, .34, 0, 0, .92, 0xefe8d6, MATTE, .03)
    p.poly([(-.28, .28), (-.28, .60), (.28, .60), (.28, .28), (.21, .45), (.10, .52), (-.10, .52), (-.21, .45)], .61, Matrix.Identity(4), 0xe9e1cd, MATTE)
    for x, y, z in ((-.50, .305, .40), (.44, .305, .22), (.52, .305, .48), (-.42, .305, .20)): p.box(.13, .02, .07, x, y, z, 0xc9b79a, MATTE, .01)
    H = [(-.70, 1.05), (.70, 1.05), (.40, 1.46), (-.40, 1.46)]
    for j in range(4):                                                                                  # a shingled roof
        z0, z1 = 1.06 + j * .145, 1.06 + (j + 1) * .145 + .03; k0, k1 = 1 - j * .24, 1 - (j + 1) * .24 + .04
        p.lathe([(.98 * k0, z0), (1.0 * k0, z0 + .03), (.98 * max(.02, k1), z1)], (0x2b6cb0, 0x3478bd)[j % 2], WOOD, 4, Matrix.Diagonal((1.0, .56, 1, 1)) @ R(z=PI / 4))
    p.ball(0, 0, 1.72, .05, .05, .05, GOLD, METAL, 8, 5); p.cyl(0, .28, 1.0, .075, .10, 0x5c6270, METAL, 10, None, R(-PI / 2))
    for s in (-1, 1): p.box(.17, .02, .17, s * .40, .285, .92, 0x3a4a58, GLASS, .008); p.box(.21, .03, .03, s * .40, .295, .82, 0x8a5730, WOOD, .006); p.pbox(.02, .03, .17, s * .40, .29, .92, 0xeae6dc, WOOD); p.lump(s * .40, .31, .86, .10, .04, .035, (0xef6a9c, YEL)[s > 0], LEAF, 7, 4, .3, s)
    p.at()
    p.at(T((.86, -2.30, .05))); p.lump(0, 0, 0, .10, .16, .03, 0xe9d59a, MATTE, 8, 4, .1, 2); p.at(T((-1.05, -2.0, .17))); p.lathe([(.03, 0), (.045, .03), (.03, .06), (1e-5, .065)], 0xf4f1ea, PLASTIC, 8)     # a spare ball on the edge
    p.at(); return p


def gfan():
    p = Kit("r_fan"); w = 0xf0eadc                                                                      # turns round the game's z, faces +y
    for i in range(4):
        p.at(R(y=i * PI / 2)); p.box(.045, .03, .94, 0, 0, .47, 0x8a5730, WOOD, .008)
        c = (0xd8402f, w)[i % 2]; p.box(.17, .012, .62, .095, 0, .60, c, CLOTH, .004)
        for z in (.31, .46, .61, .76, .90): p.pbox(.20, .022, .018, .09, .0, z, 0xa9703f, WOOD)
        p.pbox(.018, .022, .62, .185, 0, .60, 0xa9703f, WOOD)
    p.at(); p.lathe([(.10, -.03), (.10, .03), (.06, .06), (1e-5, .065)], GOLD, METAL, 12, R(-PI / 2)); return p


def gball():
    p = Kit("r_gball"); p.ball(0, 0, 0, .065, .065, .065, 0xf4f1ea, PLASTIC, 14, 9); p.ring(0, 0, 0, .0645, .0035, RED, PLASTIC, 14, 3); return p


# ------------------------------------------------------------------ the rooftop disco
def stage():
    p = Kit("r_stage"); p.box(4.5, 4.5, .05, 0, 0, .025, 0x1d1a2b, PLASTIC, .012)
    for a in range(4): p.at(R(z=a * PI / 2)); p.box(4.56, .10, .085, 0, 2.23, .043, 0x5a5468, METAL, .015); [p.bolt(-1.9 + i * .95, 2.285, .043, .025, (0xffd36a, 0xff7ac0, 0x7ae0ff)[i % 3], None, WET) for i in range(5)]
    p.at()
    for s in (-1, 1):
        p.at(T((s * 1.95, 1.95, 0)) @ R(z=PI)); p.box(.62, .50, .92, 0, 0, .50, 0x2f2c3c, WOOD, .03); p.box(.54, .02, .84, 0, .25, .50, 0x191722, CLOTH, .01)
        for z, r in ((.33, .205), (.72, .115)): p.at(T((s * 1.95, 1.95, z)) @ R(z=PI) @ T((0, .262, 0)) @ R(-PI / 2)); p.lathe([(r, 0), (r * 1.02, .02), (r * .88, .025), (r * .80, .008), (r * .35, -.004), (r * .32, .02), (1e-5, .035)], (0x8a86a0, 0xc9a24a)[z > .5], PLASTIC, 18)
        p.at(T((s * 1.95, 1.95, 0)) @ R(z=PI)); [p.bolt(-.2 + i * .1, .262, .90, .018, c, None, WET) for i, c in enumerate((0x7dff9a, 0x7dff9a, 0xffe27a, 0xff6a5a, 0xff6a5a))]
        for x in (-.24, .24): p.cyl(x, .16, 0, .04, .05, 0x17141f, PLASTIC, 6); p.cyl(x, -.16, 0, .04, .05, 0x17141f, PLASTIC, 6)
        # a truss leg each, and the arm to the ball
        p.at(T((s * 2.15, -2.15, 0))); p.box(.34, .34, .04, 0, 0, .07, 0x5c6270, METAL, .01)
        for x, y in ((-.06, -.06), (.06, -.06), (0, .06)): p.cyl(x, y, .05, .018, 2.98, 0xb4bcc9, METAL, 5)
        for i in range(12): z = .1 + i * .245; q = -1 if i % 2 else 1; p.tube([(-.06 * q, -.06, z), (.06 * q, -.06, z + .245)], .008, 0x8a94a4, METAL, 3); p.tube([(.06 * q, -.06, z), (0, .06, z + .245)], .008, 0x8a94a4, METAL, 3)
        p.at(); p.tube([(s * 2.15, -2.15, 3.0), (s * 1.1, -1.1, 3.17), (0, 0, 3.27)], .028, 0xb4bcc9, METAL, 6); p.tube([(s * 2.15, -2.15, 2.86), (s * 1.1, -1.1, 3.05), (0, 0, 3.17)], .018, 0x8a94a4, METAL, 5)
        for i in range(5): t = (i + .5) / 5; x, y = s * 2.15 * (1 - t), -2.15 * (1 - t); z = 3.0 + .27 * t; p.lathe([(.05, -.06), (.075, -.16), (.065, -.16), (1e-5, -.12)], (RED, YEL, GRN, BLU, PNK)[i], METAL, 8, T((x, y, z)))
        p.tube(sag((s * 1.95, 1.72, .06), (s * 2.12, -2.1, .06), 4, 0), .014, 0x17141f, PLASTIC, 4)
    p.at(); p.lathe([(.05, 3.12), (.07, 3.16), (.07, 3.28), (.03, 3.32), (1e-5, 3.33)], 0x5c6270, METAL, 10); p.cyl(0, 0, 2.94, .012, .20, 0xb4bcc9, METAL, 5)
    return p


def orb():
    p = Kit("r_orb"); mirrorball(p, .315, 12, 22); p.lathe([(.07, .30), (.055, .335), (.02, .345), (.02, .37)], GOLD, METAL, 9); return p


# ------------------------------------------------------------------ the badly parked saucer
def saucer():
    p = Kit("r_saucer"); M, D, L = 0xaab6c6, 0x6f7b8c, 0xc7d2de; n = 30
    prof = [(1e-5, .66), (.45, .66), (.62, .70), (.80, .80), (1.20, .90), (1.47, .95), (1.555, .99), (1.555, 1.02), (1.46, 1.06), (1.12, 1.17), (.78, 1.27), (.60, 1.31), (.56, 1.29), (1e-5, 1.29)]
    p.lathe(prof[:5], D, METAL, n, None, None, .5); p.lathe(prof[4:9], L, METAL, n, None, None, .5); p.lathe(prof[8:12], M, METAL, n, None, None, .5); p.lathe(prof[11:], 0x3a4454, PLASTIC, 24)
    for i in range(10): p.at(R(z=(i + .5) / 10 * TAU)); p.pbox(.60, .014, .012, 1.12, 0, 1.175, D, METAL, R(y=.27)); p.box(.20, .16, .02, .98, .0, .868, 0x4a5464, METAL, .01, R(y=-.25)); p.bolt(1.40, 0, 1.095, .022, 0x5c6878, R(PI / 2 - .0))
    p.at(); p.ring(0, 0, 1.30, .565, .045, D, METAL, 26, 6); p.lathe([(.40, .665), (.36, .60), (.20, .57), (1e-5, .57)], 0x8af0c0, WET, 18)
    for i in range(3):
        a = i / 3 * TAU + .5; c, s = math.cos(a), -math.sin(a); p.tube([(c * .70, s * .70, .80), (c * 1.0, s * 1.0, .36)], .055, D, METAL, 8); p.tube([(c * .96, s * .96, .42), (c * 1.15, s * 1.15, .08)], .035, 0xc7ccd4, METAL, 7); p.tube([(c * .85, s * .85, .78), (c * 1.02, s * 1.02, .34)], .018, 0x3a4454, METAL, 5)
        p.lathe([(.18, 0), (.18, .03), (.09, .07), (.05, .10), (1e-5, .10)], 0x4a5260, METAL, 12, T((c * 1.15, s * 1.15, 0)))
    # the pilot, not amused; a steering wheel, a cone for a hat, the ticket under the wiper
    G = 0x74cf6c; p.lathe([(.17, 1.27), (.15, 1.34), (.09, 1.40)], 0x7d5fe0, CLOTH, 12); p.ball(0, 0, 1.57, .195, .18, .17, G, WET, 14, 8); p.ball(0, .02, 1.46, .12, .12, .09, G, WET, 10, 5)
    for q in (-1, 1):
        p.ball(q * .085, .135, 1.575, .068, .045, .085, 0x0f1416, WET, 9, 6, R(0, q * .5)); p.ball(q * .068, .176, 1.60, .016, .01, .02, 0xffffff, WET, 5, 4); p.tube([(q * .15, .15, 1.665), (q * .03, .19, 1.645)], .012, 0x3f8f42, WET, 4); p.tube([(q * .08, 0, 1.70), (q * .13, .02, 1.84)], [.014, .009], G, WET, 5); p.ball(q * .135, .02, 1.85, .028, .028, .028, YEL, WET, 7, 5); p.limb((q * .13, .04, 1.36), (q * .11, .26, 1.40), .03, .028, G, WET, 6)
    p.tube([(-.05, .165, 1.468), (0, .172, 1.478), (.05, .165, 1.468)], .010, 0x2f6f34, WET, 4); p.ring(0, .29, 1.40, .10, .014, 0x17141f, PLASTIC, 14, 5, R(.6)); p.tube([(0, .30, 1.40), (0, .38, 1.29)], .014, 0x5c6270, METAL, 5)
    p.at(T((.40, .82, 1.262)) @ R(-.27, .13, -.35)); p.pbox(.30, .22, .008, 0, 0, .016, 0xf7e58a, MATTE); p.pbox(.24, .035, .004, 0, .06, .022, RED, MATTE); [p.pbox(.20, .012, .004, 0, .01 - i * .03, .022, 0x6a6350, MATTE) for i in range(3)]; p.tube([(-.20, -.16, .02), (.14, .02, .035)], .010, 0x17141f, PLASTIC, 4)
    p.at(R(z=2.4) @ T((0, 1.30, 1.10)) @ R(-.27)); p.text("L", .22, T((0, 0, .02)) @ R(-PI / 2) @ R(y=PI), RED, PAINT, .006); p.at()                                       # a learner
    return p


def clamp_():
    p = Kit("r_clamp"); a = .5; x, z = math.cos(a) * 1.15, math.sin(a) * 1.15; p.at(T((x, -z, 0)) @ R(z=-a))
    for s in (-1, 1): p.box(.52, .12, .28, 0, s * .20, .16, YEL, METAL, .03); p.box(.14, .124, .05, -.12, s * .20, .20, INK, PAINT, 0, R(y=.7)); p.box(.14, .124, .05, .10, s * .20, .20, INK, PAINT, 0, R(y=.7))
    p.box(.12, .52, .10, -.20, 0, .06, YEL, METAL, .02); p.at(T((x, -z, 0)) @ R(z=-a) @ T((.27, 0, .22)) @ R(y=PI / 2)); p.lathe([(.19, -.04), (.19, .03), (.15, .06), (1e-5, .065)], 0xd8402f, METAL, 18); p.lathe([(.10, .062), (.09, .07), (1e-5, .07)], 0xf4f1ea, METAL, 14)
    p.at(T((x, -z, 0)) @ R(z=-a)); p.box(.13, .07, .15, 0, .30, .14, GOLD, METAL, .02); p.tube([(-.04, .30, .21), (-.04, .30, .29), (.04, .30, .29), (.04, .30, .21)], .014, 0xb9c0c8, METAL, 5); p.at(); return p


# ------------------------------------------------------------------ the enormous cat
CF, CS, CC = 0xdf9246, 0xb4642a, 0xf3dfc0


def mat():
    p = Kit("r_mat"); p.Q = .9
    vs, fs, n = [], [], 40; prof = [(1.70, 0), (1.95, .06), (2.02, .18), (1.93, .30), (1.76, .33), (1.60, .24), (1.45, .13), (.8, .10), (1e-5, .12)]
    for j, (r, z) in enumerate(prof):
        for i in range(n): a = i / n * TAU; k = 1 + (.018 * math.cos(a * 14) if 0 < j < 6 else 0); vs.append((math.cos(a) * r * k, math.sin(a) * r * .895 * k, z))
    for col, lo, hi in ((0x7d4a86, 0, 5), (0xc9a0c4, 5, 8)):
        f2 = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(lo, hi) for i in range(n)]; me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], f2); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); bm.to_mesh(me); bm.free(); p.obj(me, col, CLOTH)
    for i in range(14): a = (i + .5) / 14 * TAU; p.ball(math.cos(a) * 1.99, math.sin(a) * 1.78, .19, .035, .035, .035, YEL, CLOTH, 6, 4)
    p.at(T((0, 1.795, .17)) @ R(.10)); p.box(.66, .05, .20, 0, 0, 0, YEL, CLOTH, .02); p.text("MITTENS", .115, T((0, .028, 0)), 0x4a2a50, CLOTH, .004)
    p.at(T((1.35, .95, .20))); p.ball(0, 0, .12, .15, .15, .15, 0x59b7cf, CLOTH, 12, 7); [p.ring(0, 0, .12, .148, .012, 0x3f8fa8, CLOTH, 14, 3, R(b, c)) for b, c in ((.4, .3), (1.2, -.5), (-.9, .8), (1.7, .4))]; p.tube(smooth([(.12, .05, .03), (.28, .16, .10), (.42, .10, .02), (.55, .22, -.17)]), .012, 0x59b7cf, CLOTH, 4)
    p.at(); return p


def cat():
    p = Kit("r_cat")
    # one body, curled up: a fat bean; its stripes are painted on (they fade out towards the belly)
    p.ball(.12, -.14, .56, 1.26, .92, .56, CF, HAIR, 46, 16, R(z=-.2)); p.ball(.80, -.12, .60, .66, .80, .56, CF, HAIR, 30, 14); p.ball(-.55, .16, .52, .62, .62, .44, CF, HAIR, 24, 12)
    dark = Vector(pm.srgb(CS))
    def stripes(c, col, k):
        if k != HAIR or c.z < .44 or math.hypot((c.x - .15) / 1.30, (c.y + .12) / 1.10) > 1.0 or (c.y > .22 and c.x > .5) or c.y > .60: return None
        u = (c.x + .16 * math.cos(c.y * 2.2) + .05 * math.sin(c.y * 7)) * 1.75 % 1; w = .56 * min(1, (c.z - .44) / .42)
        t = max(0, min(1, (w / 2 - abs(u - .5)) / .11 + .5)); return Vector(col).lerp(dark, t)
    p.paint = stripes
    # the haunch, and the tail wrapped all the way to the nose
    p.ball(.92, .30, .42, .50, .46, .36, CF, HAIR, 14, 8, R(z=.4)); p.ball(.70, .74, .22, .30, .20, .14, CC, HAIR, 11, 6, R(z=.15))
    for q in (-.10, 0, .10): p.ball(.46, .77 + q * .55, .22 + abs(q) * -.2, .07, .055, .06, CC, HAIR, 7, 5)
    N = 22; pts = []
    for i in range(N + 1): a = .35 - i * .115; pts.append((.15 + math.cos(a) * 1.38, -.12 - math.sin(a) * 1.19, .28))
    for i in range(N): col = CC if i > N - 5 else (CS if i % 4 < 2 else CF); r0, r1 = (.195 - .0025 * i), (.195 - .0025 * (i + 1)); r1 = .16 if i == N - 1 else r1; p.tube([pts[i], pts[i + 1]], [r0, r1], col, HAIR, 10)
    p.ball(*pts[-1], .15, .15, .15, CC, HAIR, 10, 6)
    return p


def cathead():
    p = Kit("r_cathead"); F, S, C = CF, CS, CC
    p.ball(0, 0, 0, .54, .46, .43, F, HAIR, 22, 13)
    for s in (-1, 1):
        p.ball(s * .34, .10, -.10, .22, .26, .20, F, HAIR, 12, 7)                                       # cheeks
        # ears with a hollow, pink inside, a tuft
        p.at(T((s * .33, -.05, .32)) @ R(0, s * .30, s * -.15)); p.lathe([(.20, -.04), (.19, .08), (.12, .24), (.035, .36), (1e-5, .38)], F, HAIR, 11, Matrix.Diagonal((1, .55, 1, 1)), None, 2); p.lathe([(.13, .0), (.115, .10), (.06, .22), (1e-5, .30)], 0xe99c98, SKIN, 9, T((0, .055, .0)) @ Matrix.Diagonal((1, .5, 1, 1)), None, 2); p.limb((-.03 * s, .10, .02), (0, .10, .14), .022, .006, C, HAIR, 5); p.at()
        p.ball(s * .115, .39, -.15, .155, .12, .115, C, HAIR, 12, 7); [p.ball(s * (.12 + .05 * (k % 2)), .505 - .01 * (k % 2), -.13 - .03 * k, .010, .008, .010, 0x9a5a34, HAIR, 4, 3) for k in range(3)]
        for k, (x, y, z, r) in enumerate(((.42, .20, .10, .5), (.46, .16, -.03, .2), (.45, .16, -.16, -.15))): p.ball(s * x, y, z, .11, .055, .028, S, HAIR, 8, 4, R(0, s * r, s * -.95))
        for k in (-1, 0, 1): p.tube(smooth([(s * .20, .47, -.14 + k * .03), (s * .45, .50, -.10 + k * .07), (s * .74, .42, -.13 + k * .12)], 2), [.008, .008, .007, .006, .004], 0xf7f3ea, HAIR, 3)
    for x, r, l in ((0, 0, .19), (-.13, .22, .15), (.13, -.22, .15)): p.ball(x, .27, .315, .035, l, .032, S, HAIR, 8, 5, R(-.72, 0, r))
    p.lathe([(1e-5, -.045), (.035, -.02), (.062, .02), (.05, .035), (1e-5, .042)], 0xdf6d78, WET, 9, T((0, .492, -.06)) @ Matrix.Diagonal((1, .6, 1, 1)), None, 2)
    p.tube([(0, .512, -.10), (0, .512, -.15)], .008, 0x7a3a28, HAIR, 4); [p.tube([(0, .512, -.15), (s * .05, .505, -.185), (s * .12, .49, -.17)], .008, 0x7a3a28, HAIR, 4) for s in (-1, 1)]
    p.ball(0, .36, -.25, .10, .09, .06, C, HAIR, 9, 5)
    return p


def lids():
    p = Kit("r_lids")
    for s in (-1, 1): p.tube([(s * .24 + math.sin(a) * .125, .435 - abs(a) * .025 - (.018 if a * s > .5 else 0), .13 - math.cos(a) * .062) for a in (-1.15, -.75, -.35, 0, .35, .75, 1.15)], [.008, .015, .018, .018, .018, .015, .008], 0x3a2414, HAIR, 5); [p.tube([(s * .24 + s * math.sin(a) * .125, .42, .13 - math.cos(a) * .062), (s * .24 + s * math.sin(a) * .19, .425, .095 - math.cos(a) * .062)], [.008, .003], 0x3a2414, HAIR, 3) for a in (.7, 1.1)]
    return p


def eyes():
    p = Kit("r_eyes")
    for s in (-1, 1): p.ball(s * .24, .375, .10, .135, .055, .115, 0x3a2414, HAIR, 12, 7); p.ball(s * .24, .385, .10, .12, .06, .10, 0xb8de5c, WET, 14, 8); p.ball(s * .24, .425, .10, .045, .03, .085, 0x14121a, WET, 9, 6); p.ball(s * .24 + .03, .452, .135, .018, .01, .02, 0xffffff, WET, 6, 4)
    return p


def paws():
    p = Kit("r_paws")
    for x, y in ((-1.25, .98), (-.72, 1.2)):
        p.at(T((x, y, 0)) @ R(z=-.45)); p.ball(0, -.02, .20, .20, .27, .13, CC, HAIR, 13, 7); p.ball(0, -.22, .22, .18, .22, .14, CF, HAIR, 11, 6)
        for q in (-.11, 0, .11): p.ball(q, .19 - abs(q) * .35, .165, .062, .075, .075, CC, HAIR, 8, 5)
        for q in (-.055, .055): p.tube([(q, .235, .20), (q, .20, .245)], .006, 0xc99a6a, HAIR, 3)
    p.at(); return p


# ------------------------------------------------------------------ the toaster you can stand on
def toaster():
    p = Kit("r_toaster"); M, M2, K = 0xb9c3d0, 0x8c97a6, 0x26272f
    p.box(2.02, 1.12, .10, 0, 0, .10, K, PLASTIC, .03)
    for x in (-.8, .8):
        for y in (-.4, .4): p.cyl(x, y, 0, .08, .07, K, PLASTIC, 9)
    # the body: a rounded loaf of steel, extruded along x (its top is flat enough to stand on)
    prof = [(-.52, .15), (-.54, .30), (-.54, .85), (-.51, 1.02), (-.42, 1.14), (-.30, 1.20), (.30, 1.20), (.42, 1.14), (.51, 1.02), (.54, .85), (.54, .30), (.52, .15)]
    xs = [(-1.02, .86), (-.99, .95), (-.92, 1.0), (.92, 1.0), (.99, .95), (1.02, .86)]; vs, fs, n = [], [], len(prof)
    for x, k in xs: vs += [(x, y * k, .15 + (z - .15) * (1 - (1 - k) * .55)) for y, z in prof]
    for j in range(len(xs) - 1): fs += [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for i in range(n)]
    fs += [tuple(range(n)), tuple(reversed(range((len(xs) - 1) * n, len(xs) * n)))]; me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); p.obj(me, M, METAL); me.set_sharp_from_angle(angle=.75)
    p.box(1.50, .78, .05, 0, 0, 1.205, M2, METAL, .015)
    for s in (-1, 1):
        p.pbox(1.24, .21, .012, 0, s * .20, 1.232, 0x100e10, MATTE)
        for y in (-.115, .115): p.box(1.32, .03, .035, 0, s * .20 + y, 1.235, 0xdde3ea, METAL, .008)
        for x in (-.655, .655): p.box(.03, .20, .035, x, s * .20, 1.235, 0xdde3ea, METAL, .008)
        p.box(1.70, .02, .05, 0, s * .543, .34, M2, METAL, .006); p.box(1.70, .02, .05, 0, s * .543, .25, M2, METAL, .006)
        for i in range(4): p.at(); p.bolt(-.86 + i * .573, s * .55 if s > 0 else -.55, .295, .018, 0x5c6878, None if s > 0 else R(z=PI))
    # front: a dial with marks, a crumb tray, the toast who smiles
    p.at(T((.62, .54, .56)) @ R(-PI / 2)); p.lathe([(.17, 0), (.165, .02), (.13, .025)], K, PLASTIC, 18); p.lathe([(.12, .02), (.11, .085), (.095, .10), (1e-5, .10)], RED, PLASTIC, 16); p.at(T((.62, .645, .56))); p.pbox(.028, .012, .10, .0, 0, .045, 0xf4f1ea, PLASTIC)
    p.at(T((.62, .548, .56)))
    for i in range(7): a = -2.2 + i * .733; p.disc(math.sin(a) * .215, 0, math.cos(a) * .215, .010 + .003 * i, (0xf0d9a0, 0xe8b860, 0xd99a40, 0xb97a30, 0x8a5424, 0x5a3418, 0x2a1a10)[i], PLASTIC, 7, .012)
    p.at(); p.box(.70, .03, .09, -.30, .552, .21, K, PLASTIC, .012); p.box(.20, .04, .03, -.30, .575, .21, 0xdde3ea, METAL, .01)
    p.at(T((-.35, .545, .73))); O = [(-.17, -.17), (.17, -.17), (.17, .05), (.205, .09), (.19, .17), (.11, .205), (-.11, .205), (-.19, .17), (-.205, .09), (-.17, .05)]
    p.poly(O, .05, Matrix.Identity(4), 0xb9742f, MATTE, .012); p.poly([(x * .84, z * .84 + .003) for x, z in O], .05, T((0, .012, 0)), 0xf0cd8c, MATTE)
    for s in (-1, 1): p.ball(s * .065, .04, .055, .02, .012, .03, 0x2a1a10, WET, 7, 5); p.ball(s * .115, .038, -.005, .026, .008, .018, 0xf0957c, PLASTIC, 6, 4)
    p.tube([(-.05, .042, -.01), (-.02, .042, -.04), (.02, .042, -.04), (.05, .042, -.01)], .009, 0x2a1a10, WET, 4)
    p.at(); p.box(.03, .10, .74, 1.02, 0, .70, 0x100e10, MATTE, 0); p.box(.012, .16, .78, 1.024, 0, .70, M2, METAL, 0)                                                                           # the lever's slot
    p.tube(smooth([(-.98, -.30, .22), (-1.14, -.36, .12), (-1.18, -.52, .03), (-1.02, -.72, .025), (-.70, -.74, .025), (-.52, -.62, .025)], 3), .026, K, PLASTIC, 6); p.box(.11, .09, .06, -.47, -.59, .035, K, PLASTIC, .015, R(z=.6)); [p.box(.05, .012, .02, -.40, -.565 + q, .035, 0xdde3ea, METAL, 0, R(z=.6)) for q in (-.02, .025)]
    for x, y in ((.2, .8), (.5, .75), (-.1, .78), (.33, .92)): p.lump(x, y, .012, .025, .02, .014, 0xc98a44, MATTE, 5, 3, .3, x)
    return p


def lever():
    p = Kit("r_lever"); p.box(.20, .34, .12, .02, 0, 0, RED, PLASTIC, .035); p.box(.10, .10, .06, -.10, 0, 0, 0x5c6878, METAL, .01)
    for i in range(3): p.pbox(.012, .24, .10, .117, 0, 0, 0xb5302a, PLASTIC, None) if i == 0 else p.pbox(.14, .30, .008, .02, 0, .06 if i == 1 else -.06, 0xe86a5a, PLASTIC)
    return p


def toast():
    p = Kit("r_toast"); O = [(-.44, .02), (-.40, 0), (.40, 0), (.44, .02), (.445, .56), (.50, .66), (.505, .78), (.44, .88), (.30, .935), (.12, .925), (0, .90), (-.12, .925), (-.30, .935), (-.44, .88), (-.505, .78), (-.50, .66), (-.445, .56)]
    p.poly(O, .13, Matrix.Identity(4), 0xb06f30, MATTE, .025)
    for s in (-1, 1):
        q = [(x * .89, .455 + (z - .455) * .89) for x, z in O]; p.poly(q, .012, T((0, s * .066, 0)), 0xefc983, MATTE); p.poly([(x * .72, .455 + (z - .455) * .72) for x, z in O], .012, T((0, s * .069, 0)), 0xe0ac62, MATTE)
        for x, z, r in ((-.2, .3, .03), (.15, .55, .035), (.25, .25, .022), (-.05, .7, .025), (-.28, .6, .02), (.05, .15, .02)): p.disc(x, s * .073, z, r, 0xc98f48, MATTE, 6, .008)
    p.box(.22, .02, .18, .06, .083, .52, 0xf7dc6a, WET, .008, R(y=.3)); p.ball(-.02, .075, .40, .04, .012, .07, 0xf7dc6a, WET, 7, 4)                            # butter
    return p


# ------------------------------------------------------------------ the villains' streets
BG, BG2, BG3 = 0xb8a37a, 0xc7b38c, 0xa28c64


def sheet():
    """Something with a beige sheet over it. Whatever it was, it is Fine now."""
    p = Kit("s_sheet")
    for s in (-1, 1):
        p.lathe([(.05, 0), (.045, 1.2), (.045, 2.44)], 0xa99878, METAL, 8, T((s * 1.05, 0, 0))); p.ball(s * 1.05, 0, 2.56, .055, .055, .055, 0xd9c9a6, METAL, 8, 5); p.box(.10, .42, .05, s * 1.05, 0, .03, 0x8d7c5e, METAL, .015); [p.cyl(s * 1.05, y, 0, .035, .05, 0x5c5240, PLASTIC, 7) for y in (-.18, .18)]
    p.tube([(-1.12, 0, 2.50), (1.12, 0, 2.50)], .035, 0xa99878, METAL, 7)
    def sh(u, v, f=1):
        x = -.98 + 1.96 * u; k = 1 - v; return (x * (1 + .02 * k), (.050 * math.sin(x * 15 + .7) + .025 * math.sin(x * 7.3)) * (.35 + .65 * k) - .01 * k, .42 + 2.0 * v + .045 * math.sin(x * 5.1) * k)
    o = p.cloth(44, 6, sh, BG2, CLOTH, .02)
    for i in range(9): x = -.96 + i * .24; p.ring(x, 0, 2.475, .055, .010, 0x8d7c5e, METAL, 8, 3, R(0, PI / 2))
    # whatever it was: two shoes and a bit of colour peep out below
    for s in (-1, 1): p.at(T((.42 + s * .13, -.02, 0)) @ R(z=s * .25)); p.ball(0, .06, .06, .07, .14, .06, RED, WET, 9, 5); p.box(.12, .26, .025, 0, .02, .013, 0xeae6dc, PLASTIC, .008); p.cyl(0, -.03, .06, .045, .42, 0x3b97d8, CLOTH, 8)
    p.at(); p.ball(-.45, -.02, .17, .17, .12, .17, 0xe2416a, PLASTIC, 12, 7); p.ball(-.45, .085, .22, .05, .02, .04, 0xf59ab4, PLASTIC, 6, 4)
    p.at(T((.80, .075, .62)) @ R(0, .12)); p.pbox(.20, .012, .13, 0, 0, 0, 0xf4eddc, MATTE); p.pbox(.14, .016, .012, 0, 0, .025, 0x8a7a5c, MATTE); p.pbox(.14, .016, .012, 0, 0, -.005, 0x8a7a5c, MATTE); p.at()   # form 27b, stapled on
    return p


def lamp():
    """A tanning lamp the size of a tree. The hot ball and its halo are the game's (centre 2.95 high, 0.48 round)."""
    p = Kit("s_lamp"); W_, P_, G = 0xc9b8b0, 0xe88aa6, 0xd9a84a
    p.lathe([(.52, 0), (.52, .06), (.46, .12), (.40, .14), (.20, .17), (.12, .24)], W_, PLASTIC, 24); p.ring(0, 0, .12, .465, .022, G, METAL, 24, 5)
    p.lathe([(.075, .2), (.065, .9), (.055, 2.34)], P_, PLASTIC, 12)
    for z in (.42, 1.25, 2.1): p.lathe([(.065, z - .06), (.095, z - .045), (.095, z + .045), (.065, z + .06)], G, METAL, 12)
    for i in range(3): p.at(R(z=i / 3 * TAU + .5)); p.tube(smooth([(.05, 0, 2.18), (.34, 0, 2.26), (.62, 0, 2.62), (.60, 0, 3.12)], 2), .024, G, METAL, 6)
    p.at(); p.lathe([(.76, 3.06), (.80, 3.05), (.80, 3.09), (.70, 3.18), (.48, 3.36), (.26, 3.55), (.18, 3.62), (.17, 3.70), (.08, 3.74), (.05, 3.82), (1e-5, 3.86)], W_, PLASTIC, 28, None, None, .9); p.lathe([(.76, 3.06), (.60, 3.17), (.30, 3.33), (1e-5, 3.40)], 0xffd9a0, METAL, 24)
    for i in range(14): a = i / 14 * TAU; p.ball(math.cos(a) * .80, math.sin(a) * .80, 3.06, .035, .035, .035, P_, PLASTIC, 6, 4)
    for i in range(7): p.at(R(z=i / 7 * TAU) @ T((.51, 0, 3.342)) @ R(y=.69)); p.pbox(.42, .05, .01, 0, 0, .012, P_, PLASTIC)
    # a dial (crispy), a folded towel, goggles on a hook
    p.at(T((0, .06, 1.25))); p.box(.30, .10, .40, 0, .05, 0, W_, PLASTIC, .03); p.lathe([(.10, 0), (.095, .02), (1e-5, .025)], 0xfff3e0, PLASTIC, 14, T((0, .10, .08)) @ R(-PI / 2)); [p.disc(math.sin(a) * .07, .128, .08 + math.cos(a) * .07, .016, c, PLASTIC, 7, .008) for a, c in ((-1.4, 0xf3d9a0), (-.7, 0xeeb060), (0, 0xd8803a), (.7, 0xa8502a), (1.4, 0x5a2418))]; p.pbox(.016, .012, .075, .02, .135, .10, RED, PLASTIC, R(y=.9)); p.text("RARE", .055, T((0, .103, -.09)), 0xa8502a, PAINT, .004)
    p.at(); p.tube([(0, -.06, 1.72), (0, -.16, 1.72), (0, -.18, 1.77)], .014, G, METAL, 5); p.box(.34, .05, .46, 0, -.17, 1.52, 0xf6cfd8, CLOTH, .02); p.pbox(.345, .055, .05, 0, -.17, 1.36, W_, CLOTH)
    return p


def stand():
    p = Kit("s_stand"); K, K2, D = 0xb98f5c, 0xa67c4b, 0x8a6238                                         # corrugated cardboard: two faces and the wavy edge
    p.box(.92, .52, .02, 0, 0, .012, K2, MATTE, 0); p.box(.90, .50, .02, 0, 0, .045, K, MATTE, 0)
    for i in range(22):
        for s in (-1, 1): p.pbox(.018, .02, .018, -.43 + i * .041, s * .245, .028, D, MATTE)
    p.at(T((0, -.02, 0))); p.poly([(-.42, .055), (.0, .055), (.0, .76), (-.07, .76)], .03, T((.0, 0, 0)) @ R(z=PI / 2), K, MATTE); p.poly([(-.36, .10), (-.08, .10), (-.08, .56)], .034, R(z=PI / 2), K2, MATTE); p.at()
    p.star(.09, T((.32, .19, .058)) @ R(PI / 2), YEL, PLASTIC, .012); p.box(.36, .02, .08, 0, .255, .045, YEL, MATTE, 0)
    for x, r in ((-.30, .5), (.36, -.4)): p.box(.20, .05, .008, x, -.12, .058, 0xd9cda8, PLASTIC, 0, R(z=r))
    return p


def kiosk():
    p = Kit("s_kiosk")
    p.box(2.56, 1.46, .12, 0, 0, .06, 0x7d6c4e, WOOD, .02); p.box(2.50, 1.40, .95, 0, 0, .58, BG, WOOD, .02)
    for i in range(9): p.box(.25, .04, .80, -1.08 + i * .27, .71, .59, (BG2, 0xbfa981, BG)[i % 3], WOOD, .012)                                                                        # panelled front
    for s in (-1, 1):
        for i in range(5): p.box(.04, .25, .80, s * 1.26, -.55 + i * .27, .59, (BG2, BG)[i % 2], WOOD, .012)
    p.box(2.84, 1.80, .07, 0, 0, 1.115, 0xb79f74, WOOD, .02); p.box(2.60, .06, .05, 0, .74, .17, BG3, WOOD, .01)
    for x in (-1.25, 1.25):
        for y in (-.65, .65): p.box(.10, .10, 1.42, x, y, 1.85, 0xa99878, WOOD, .02)
    p.box(2.46, .06, 1.36, 0, -.68, 1.85, BG2, WOOD, .01); [p.pbox(.015, .07, 1.36, -1.0 + i * .33, -.675, 1.85, BG3, WOOD) for i in range(7)]
    # the awning: every stripe a slightly different beige
    for i in range(12):
        x = -1.375 + i * .25; c = (0xd8c8a4, 0xb39d74)[i % 2]; p.box(.25, 1.98, .05, x, 0, 2.60, c, CLOTH, 0); p.poly([(-.125, .02), (.125, .02), (.125, -.10), (.06, -.17), (-.06, -.17), (-.125, -.10)], .03, T((x, .985, 2.58)), c, CLOTH); p.poly([(-.125, .02), (.125, .02), (.125, -.10), (.06, -.17), (-.06, -.17), (-.125, -.10)], .03, T((x, -.985, 2.58)), c, CLOTH)
    p.box(3.06, .06, .10, 0, .99, 2.63, BG3, WOOD, .015); p.box(3.06, .06, .10, 0, -.99, 2.63, BG3, WOOD, .015); p.box(.06, 2.0, .10, 1.52, 0, 2.63, BG3, WOOD, .015); p.box(.06, 2.0, .10, -1.52, 0, 2.63, BG3, WOOD, .015)
    # on the counter: forms, more forms, the bell, a stamp, a mug, the only thing that is alive
    p.at(T((-.55, .36, 1.15)) @ R(z=-.2)); [p.box(.42, .30, .03, .01 * (i % 3), .008 * (i % 2), .015 + i * .032, (0xf4eddc, 0xe8dfc8)[i % 2], MATTE, 0) for i in range(5)]; p.pbox(.20, .03, .004, 0, .06, .162, 0x8a7a5c, MATTE); [p.pbox(.32, .010, .004, 0, .02 - i * .04, .162, 0xb9a98c, MATTE) for i in range(4)]; p.tube([(-.10, -.12, .18), (.12, .02, .19)], .011, 0x3a4a78, PLASTIC, 5)
    p.at(T((.08, .52, 1.15))); p.lathe([(.10, 0), (.10, .02), (.085, .025), (.08, .06), (.045, .09), (.015, .10), (.015, .125), (1e-5, .13)], GOLD, METAL, 14)
    p.at(T((.70, .34, 1.15))); p.lathe([(.065, 0), (.07, .02), (.07, .17), (.06, .175), (.058, .13), (1e-5, .13)], 0xe9dfca, PLASTIC, 12); p.ring(.095, 0, .09, .045, .012, 0xe9dfca, PLASTIC, 10, 5, R(PI / 2)); p.lathe([(.058, .135), (1e-5, .137)], 0x5a3a20, WET, 10); p.text("ok", .08, T((0, .072, .08)), 0x8a7a5c, PAINT, .004)
    p.at(T((.36, .20, 1.15))); p.box(.17, .11, .04, 0, 0, .02, 0x3a3550, PLASTIC, .01); p.lathe([(.05, .04), (.02, .08), (.035, .14), (.03, .17), (1e-5, .18)], 0x8a5730, WOOD, 9, T((0, 0, 0)))
    p.at(T((1.02, .10, 1.15))); p.lathe([(.085, 0), (.11, .15), (.12, .15), (.12, .18), (.10, .18), (1e-5, .15)], 0xb96a48, MATTE, 11); p.tube(smooth([(0, 0, .15), (.02, .01, .30), (-.02, .04, .42), (.05, .09, .43)], 2), .012, 0x7d8a4a, LEAF, 4); [p.leaf((-.01, .02, z), a, .14, .07, .02, .07, c) for z, a, c in ((.26, .3, 0x8a9a4a), (.32, 2.4, 0x9aa050), (.38, 4.2, 0x7d8a4a))]; p.ball(.06, .10, .40, .035, .035, .03, 0xe2416a, LEAF, 7, 5)
    # now serving: number four. It has been a while
    p.at(T((-.95, -.62, 2.14))); p.box(.56, .06, .40, 0, 0, 0, 0x4a4438, PLASTIC, .02); p.text("0004", .19, T((0, .035, -.05)), 0xff9a5a, WET, .004); p.pbox(.34, .008, .03, 0, .034, .12, 0xd8c8a4, PLASTIC)
    p.at(T((.40, -.63, 2.02))); [p.pbox(.24, .012, .32, i * .34, 0, .02 * (i % 2), 0xf4eddc, MATTE, R(y=.03 * (-1) ** i)) for i in range(3)]; [p.pbox(.16, .016, .012, i * .34, 0, .10 - j * .05, 0xb9a98c, MATTE) for i in range(3) for j in range(4)]
    p.at(); return p


def office():
    """Eleven storeys of beige with feelings. The coded eyes, nose and door become a face; 'Fine.' is the game's own label."""
    p = Kit("s_office"); G, Lt = 0x7f8f98, 0xf6e2a0
    p.box(.78, .60, 1.20, 0, 0, 1.04, BG, MATTE, .025); p.box(.82, .64, .06, 0, 0, .44, BG3, MATTE, .015); p.box(.86, .68, .05, 0, 0, 1.665, 0xb09a72, MATTE, .015); p.box(.80, .62, .05, 0, 0, 1.70, BG2, MATTE, .012)
    for s in (-1, 1):
        for x in (-.35, .35): p.box(.05, .03, 1.18, x, s * .305, 1.05, BG2, MATTE, .008)
    rnd = random.Random(8)
    for z in range(8):
        zz = .52 + z * .135
        for i in range(5):
            x = -.28 + i * .14
            for s in (-1, 1):
                if s > 0 and ((z in (5, 6) and i in (0, 1, 3, 4)) or (i == 2 and z in (0, 2, 3, 4, 5)) or z == 7 or (z == 1 and i in (1, 2, 3))): continue
                c = Lt if rnd.random() < .26 else G; p.pbox(.092, .012, .082, x, s * .302, zz, c, GLASS); p.pbox(.104, .022, .012, x, s * .308, zz - .046, BG2, MATTE)
                if c == Lt and rnd.random() < .5: p.pbox(.092, .016, .03, x, s * .303, zz + .026, 0xe6d6b4, CLOTH)
        for s in (-1, 1):
            for i in range(3): c = Lt if rnd.random() < .22 else G; p.pbox(.012, .092, .082, s * .392, -.17 + i * .17, zz, c, GLASS); p.pbox(.022, .104, .012, s * .398, -.17 + i * .17, zz - .046, BG2, MATTE)
    # the face: tired eyes with lids, a long nose of a stairwell, a mouth that says "noted"
    for s in (-1, 1): p.ball(s * .17, .30, 1.30, .088, .05, .10, 0xf0ece2, WET, 13, 8); p.ball(s * .165, .345, 1.275, .036, .018, .044, 0x2a2438, WET, 8, 5); p.ball(s * .155, .362, 1.29, .010, .006, .011, 0xffffff, WET, 5, 3); p.ball(s * .17, .302, 1.345, .098, .062, .062, 0xb09a72, SKIN, 12, 6); p.box(.20, .04, .035, s * .17, .325, 1.425, 0x8a7550, HAIR, .012, R(y=s * .16)); p.ball(s * .17, .30, 1.215, .075, .03, .022, 0xa8946c, SKIN, 9, 4)
    p.box(.075, .07, .30, 0, .325, 1.02, BG3, MATTE, .025); p.ball(0, .355, .885, .055, .045, .042, 0xb09a72, SKIN, 9, 6); p.tube([(-.13, .312, .665), (-.05, .318, .675), (.06, .318, .672), (.13, .312, .645)], .014, 0x5a4a34, SKIN, 5)
    p.box(.52, .03, .17, 0, .325, 1.56, 0xf0e8d4, PLASTIC, .012); p.box(.56, .02, .21, 0, .318, 1.56, 0x8a7a5c, PLASTIC, .01)                                                       # the sign board
    p.box(.17, .03, .15, 0, .312, .50, 0x5a4c38, WOOD, .008); p.pbox(.075, .035, .11, -.04, .316, .50, 0x8fa0a8, GLASS); p.pbox(.075, .035, .11, .04, .316, .50, 0x8fa0a8, GLASS)
    # a tie, a comb-over of ducts, an aerial
    p.poly([(-.03, .60), (.03, .60), (.022, .575), (-.022, .575)], .03, T((0, .335, .0)), 0x7a4a4a, CLOTH); p.box(.30, .28, .10, .12, -.05, 1.77, 0xa99c84, METAL, .015); [p.pbox(.24, .012, .010, .12, .094, 1.74 + i * .022, 0x6f6654, METAL) for i in range(4)]; p.cyl(-.20, .04, 1.72, .07, .10, 0xa99c84, METAL, 10); p.lathe([(.08, 1.82), (.08, 1.835), (1e-5, 1.86)], 0x8d8270, METAL, 10, T((-.20, .04, 0)))
    p.tube([(-.28, -.18, 1.72), (-.28, -.18, 1.80)], .008, 0x5c5240, METAL, 4); p.at(); return p


def officeleg():
    p = Kit("s_officeleg"); p.lathe([(.085, .02), (.078, -.16), (.088, -.30)], 0x7a6f5c, CLOTH, 10); p.lathe([(.092, -.29), (.092, -.325), (.07, -.33)], 0x6a604e, CLOTH, 10); p.cyl(0, 0, -.36, .055, .05, 0xd9d3c6, CLOTH, 9)   # origin at the hip
    p.ball(0, .11, -.375, .092, .14, .062, 0x4a3426, WET, 11, 6); p.box(.17, .18, .08, 0, -.045, -.378, 0x4a3426, WET, .025); p.box(.19, .345, .025, 0, .06, -.418, 0x2a1e16, PLASTIC, .008)
    [p.pbox(.07, .010, .008, 0, .03 + i * .032, -.322 - i * .008, 0xc9b79a, CLOTH, R(-.3)) for i in range(3)]; return p


def helmet():
    p = Kit("s_helmet"); p.dome(0, 0, -.05, .18, .20, .20, 0xd6c6a8, PLASTIC, 16, 5); p.lathe([(.18, -.055), (.215, -.05), (.21, -.035), (.18, -.03)], 0xc0ad88, PLASTIC, 18, T((0, .02, 0)) @ Matrix.Diagonal((1, 1.16, 1, 1)))
    for x in (-.07, 0, .07): k = math.sqrt(1 - (x / .18) ** 2) * .198; p.tube([(x, math.cos(a) * k, -.05 + math.sin(a) * k) for a in [.12 + i * .29 for i in range(11)]], .011, 0xc0ad88, PLASTIC, 4)
    p.box(.10, .014, .05, 0, .199, .012, 0xe4d8bc, MATTE, .005, R(.3)); return p


# ------------------------------------------------------------------ the stash in the gap
def stash():
    """A box somebody hid: taped, labelled 'NOT HERE', its lid not quite shut on what shines inside."""
    p = Kit("c_stash"); C, C2, C3 = 0xb07d48, 0x9a6a3a, 0xc8965c
    for s in (-1, 1): p.box(.62, .022, .40, 0, s * .22, .20, C, MATTE, .006); p.box(.022, .44, .40, s * .30, 0, .20, C2, MATTE, .006)
    p.pbox(.58, .42, .02, 0, 0, .012, C2, MATTE); p.pbox(.58, .42, .01, 0, 0, .30, 0x3a2412, MATTE)
    for i in range(16): a = i * 2.4; r = .20 * math.sqrt(i / 16); p.at(T((math.cos(a) * r * 1.25, math.sin(a) * r * .85, .325 + .035 * ((i * 7) % 3) / 2)) @ R(.35 * math.sin(i * 2.0), .35 * math.cos(i * 3.0))); p.cyl(0, 0, 0, .062, .018, (0xffcf4a, 0xf0b52e)[i % 2], METAL, 10)
    p.at(T((.10, -.03, .39)) @ R(.3, .3)); p.lathe([(1e-5, -.09), (.075, .0), (.055, .035), (1e-5, .038)], 0xff6aa0, WET, 7, None, None, .2); p.at(T((-.17, .06, .37)) @ R(-.4, .2)); p.lathe([(1e-5, -.07), (.055, .0), (.04, .028), (1e-5, .03)], 0x6ad8ff, WET, 6, None, None, .2)
    # flaps: two open wide, two tired
    p.at(T((0, .225, .40)) @ R(-.95)); p.box(.60, .02, .22, 0, 0, .10, C3, MATTE, .006); p.at(T((0, -.225, .40)) @ R(.70)); p.box(.60, .02, .22, 0, 0, .10, C3, MATTE, .006)
    for s in (-1, 1): p.at(T((s * .30, 0, .40)) @ R(0, s * (1.15 if s > 0 else .85))); p.box(.02, .42, .19, 0, 0, .09, (C, C3)[s > 0], MATTE, .006)
    p.at(); p.pbox(.11, .464, .012, 0, 0, .006, 0xe0cfa0, PLASTIC); [p.box(.11, .006, .15, 0, s * .234, .10, 0xe0cfa0, PLASTIC, 0) for s in (-1, 1)]; p.box(.11, .006, .13, 0, .234, .335, 0xe0cfa0, PLASTIC, 0)
    p.text("NOT HERE", .088, T((0, .236, .225)) @ R(0, .06), 0x4a2a18, MATTE, .003); p.at(T((-.235, .236, .09))); p.poly([(-.022, -.04), (.022, -.04), (.022, .0), (.045, 0), (0, .05), (-.045, 0), (-.022, 0)], .006, Matrix.Identity(4) @ R(y=PI), 0x4a2a18, MATTE); p.at(); return p


def spring():
    """The big spring you run over (cft-stunt.js): 1.9 round, its top 0.57 high."""
    p = Kit("t_spring"); K = 0x3a3358
    p.lathe([(1.62, 0), (1.62, .05), (1.52, .08), (1.1, .08), (1e-5, .07)], K, METAL, 28); [p.bolt(math.cos(i / 8 * TAU) * 1.55, math.sin(i / 8 * TAU) * 1.55, .07, .05, 0xb9c0c8, R(PI / 2)) for i in range(8)]
    n = 64; p.tube([(math.cos(i / n * TAU * 2.5) * (1.36), math.sin(i / n * TAU * 2.5) * 1.36, .12 + .32 * i / n) for i in range(n + 1)], .065, 0xef5f8c, METAL, 6)
    for i in range(6): a = i / 6 * TAU; p.cyl(math.cos(a) * .7, math.sin(a) * .7, .06, .09, .38, 0x9aa5b5, METAL, 8)
    p.lathe([(1e-5, .42), (1.80, .42), (1.90, .46), (1.90, .53), (1.82, .57), (1.52, .575)], 0x2a8f78, PLASTIC, 36)
    p.lathe([(1.52, .57), (1.50, .583), (1.36, .583), (1.35, .57), (1e-5, .57)], 0xc09a2e, PLASTIC, 36); p.lathe([(1.36, .58), (1.35, .588), (.7, .588), (1e-5, .588)], 0x23826c, PLASTIC, 36)
    for i in range(18): p.at(R(z=i / 18 * TAU)); p.pbox(.012, .17, .075, 1.888, 0, .495, (YEL, K)[i % 2], PLASTIC)
    for i in range(3): a = i / 3 * TAU + PI / 2; p.at(R(z=a - PI / 2) @ T((0, -.36, .592)) @ R(PI / 2)); p.poly([(-.36, .12), (0, .48), (.36, .12), (.36, .42), (0, .80), (-.36, .42)], .03, Matrix.Identity(4), 0xd6d0c0, PLASTIC)
    p.at(); p.star(.24, T((0, 0, .592)) @ R(PI / 2), YEL, PLASTIC, .03); return p


def rampflag():
    """At both corners of a stunt ramp's lip: a striped post, a chequered flag, a lamp on top. 1.7 m from its foot (which reaches .5 below)."""
    p = Kit("t_flag"); K = 0x3a3358; p.box(.22, .22, .16, 0, 0, .02, K, METAL, .03)
    for i in range(7): z = -.5 + i * .30; p.lathe([(.055, z), (.055, z + .30)], (0xd83a5e, 0xe4ded0)[i % 2], PLASTIC, 9)
    p.lathe([(.055, 1.60), (.085, 1.62), (.085, 1.66), (.05, 1.68)], K, METAL, 10); p.ball(0, 0, 1.74, .08, .08, .085, 0xffc23a, WET, 10, 6)
    w = lambda x: .07 * math.sin(x * 6.5) * min(1, x * 3)
    for i in range(6):
        for j in range(4): x0, z0 = .05 + i * .12, .98 + j * .135; p.cloth(1, 1, lambda u, v: (x0 + u * .12, w(x0 + u * .12), z0 + v * .135 - .03 * (x0 + u * .12)), (0x2b2740, 0xe4ded0)[(i + j) % 2], CLOTH, .014)
    return p


# ------------------------------------------------------------------ the little collecting games
def leg():
    p = Kit("n_leg"); p.tube([(0, 0, .02), (0, .012, -.15), (0, 0, -.27)], [.040, .034, .030], 0x3a3358, CLOTH, 8); p.lathe([(.036, -.27), (.040, -.26), (.040, -.21), (.036, -.20)], 0xeae6dc, CLOTH, 8); p.lathe([(.0405, -.245), (.0405, -.228)], 0xef5f8c, CLOTH, 8)
    p.ball(0, .075, -.305, .056, .080, .042, 0xef5f8c, WET, 10, 5); p.ball(0, -.012, -.298, .052, .062, .050, 0xef5f8c, WET, 10, 6); p.ball(0, .075, -.338, .062, .088, .016, 0xe4ded0, PLASTIC, 12, 5); p.ball(0, -.012, -.338, .057, .068, .016, 0xe4ded0, PLASTIC, 12, 5); [p.pbox(.05, .008, .007, 0, .03 + i * .022, -.268 - i * .006, 0xf0eadc, CLOTH, R(-.35)) for i in range(3)]; return p


def neyes():
    p = Kit("n_eyes"); [p.eye(s * .10, 0, 0, .088, (-s * .10, .05), None, None, 12) for s in (-1, 1)]; [p.box(.12, .02, .026, s * .105, .045, .098, 0x3a2440, HAIR, .008, R(y=-s * .28)) for s in (-1, 1)]; return p


def cup():
    """Upside down on the pavement; what you look for is under one of three."""
    p = Kit("n_cup"); A, B = 0xdd4a3c, 0xf0eadc
    P = lambda z: .375 - .15 * z / .74
    p.lathe([(.36, 0), (.40, .0), (.415, .03), (.40, .06), (P(.06), .06)], YEL, PLASTIC, 24)
    for z0, z1, c in ((.06, .20, A), (.20, .24, YEL), (.24, .46, B), (.46, .50, YEL), (.50, .68, A)): p.lathe([(P(z0) + (.006 if c == YEL else 0), z0), (P(z1) + (.006 if c == YEL else 0), z1)], c, PLASTIC, 24)
    p.lathe([(P(.68), .68), (P(.72), .72), (P(.74) - .03, .745), (P(.74) - .05, .73), (1e-5, .73)], 0xb8362c, PLASTIC, 24)
    for i in range(6): a = i / 6 * TAU + PI / 2; p.at(R(z=a - PI / 2) @ T((0, P(.35) + .002, .35)) @ R(.2)); p.star(.085, R(y=.2 * i), (A, YEL, 0x3b97d8)[i % 3], PLASTIC, .014)
    p.at(); p.lathe([(.05, .73), (.045, .76), (1e-5, .765)], YEL, PLASTIC, 12); return p


# ------------------------------------------------------------------ the wacky events: what the pigeon mob wants, and legs for cars
def loaf():
    """A baguette, 1.8 long, scored by somebody proud of it."""
    p = Kit("w_loaf"); A, B, C = 0xc98238, 0xa8602a, 0xf0d9a4; n = 16
    pr = []
    for i in range(n + 1): t = i / n; pr.append((max(1e-5, .205 * math.sin(PI * t) ** .34 * (1 - .05 * math.cos(t * PI * 10))), -.92 + 1.84 * t))
    p.lathe(pr, A, MATTE, 14, R(PI / 2) @ Matrix.Diagonal((1.05, .92, 1, 1)), None, 2)
    for i in range(5):
        y = -.58 + i * .29; p.at(T((0, y, .92 * .205 * math.sin(PI * (y + .92) / 1.84) ** .34 - .012)) @ R(z=.55)); p.ball(0, 0, 0, .050, .155, .036, C, MATTE, 10, 5); p.ball(.050, 0, -.004, .024, .15, .042, B, MATTE, 8, 5)
    p.at(T((0, -.30, 0)) @ R(PI / 2)); p.lathe([(.212, -.13), (.219, -.12), (.219, .12), (.212, .13)], 0xe8dcc0, MATTE, 14, Matrix.Diagonal((1.05, .92, 1, 1))); p.lathe([(.2205, -.085), (.2205, -.06)], RED, MATTE, 14, Matrix.Diagonal((1.05, .92, 1, 1))); p.lathe([(.2205, .06), (.2205, .085)], RED, MATTE, 14, Matrix.Diagonal((1.05, .92, 1, 1))); p.at()
    p.star(.05, T((0, -.30, .205)) @ R(PI / 2), RED, MATTE, .01); return p


def thigh():
    p = Kit("w_thigh"); S, J = 0xeeb088, 0x3b68c4                                                       # hip at 0, knee at -.92
    p.tube([(0, 0, .02), (0, .02, -.3), (0, .02, -.62), (0, .01, -.92)], [.24, .235, .195, .165], S, SKIN, 12); p.ball(0, .02, -.92, .172, .18, .17, S, SKIN, 12, 7); p.ball(0, .10, -.90, .10, .10, .11, tone(S, 1.05), SKIN, 9, 5)
    p.lathe([(.25, .10), (.285, .02), (.29, -.18), (.31, -.38), (.30, -.40), (.25, -.36)], J, CLOTH, 16, None, None, 2); p.dome(0, 0, .07, .26, .26, .16, J, CLOTH, 16, 3); p.lathe([(.312, -.30), (.318, -.37), (.312, -.41), (.29, -.415)], 0xeae6dc, CLOTH, 16)
    for s in (-1, 1): p.box(.02, .06, .32, s * .292, 0, -.13, 0xeae6dc, CLOTH, .008)
    p.at(T((.04, .185, -.70)) @ R(.1, .6)); p.box(.14, .02, .05, 0, 0, 0, 0xd99a70, CLOTH, .008); p.at(); return p


def shin():
    p = Kit("w_shin"); S, Wt, Rr = 0xeeb088, 0xeae6dc, 0xdb4438                                            # knee at 0, sole at -1.0
    p.tube([(0, 0, 0), (0, -.02, -.18), (0, -.025, -.34), (0, 0, -.60)], [.165, .172, .15, .115], S, SKIN, 12); p.ball(0, -.07, -.22, .12, .11, .20, S, SKIN, 10, 6)
    p.lathe([(.155, -.40), (.172, -.42), (.172, -.47), (.155, -.49)], Wt, CLOTH, 14); p.lathe([(.155, -.49), (.152, -.54)], Rr, CLOTH, 14); p.lathe([(.152, -.54), (.150, -.59)], Wt, CLOTH, 14); p.lathe([(.150, -.59), (.148, -.64)], Rr, CLOTH, 14); p.lathe([(.148, -.64), (.15, -.82)], Wt, CLOTH, 14)
    p.box(.40, .78, .07, 0, .13, -.965, Wt, PLASTIC, .03); p.ball(0, .13, -.93, .225, .41, .065, Wt, PLASTIC, 16, 5); p.ball(0, .13, -.85, .20, .37, .15, Rr, CLOTH, 16, 8); p.lathe([(.20, -.86), (.19, -.74), (.18, -.68), (.155, -.675), (.15, -.72)], Rr, CLOTH, 14, T((0, -.03, 0)) @ Matrix.Diagonal((1, 1.12, 1, 1)))
    p.ball(0, .36, -.89, .165, .16, .10, Wt, PLASTIC, 12, 6); p.at(T((0, .16, -.72)) @ R(-.55)); p.box(.15, .28, .03, 0, .03, .0, 0xc23a30, CLOTH, .012); [p.tube([(-.10, y, .01), (0, y + .01, .035), (.10, y, .01)], .016, 0xf4f1ea, CLOTH, 5) for y in (-.06, .02, .10)]
    p.at(T((0, -.07, -.60))); p.at(); [p.star(.07, T((s * .195, .10, -.85)) @ R(z=-s * PI / 2), Wt, CLOTH, .02) for s in (-1, 1)]; return p


def balloon(i):
    c, d = ((0xf0608c, 0xc93f6c), (0xf5b92a, 0xd19310), (0x43a4e6, 0x2a7cba))[i]
    def f():
        p = Kit("n_balloon%d" % i); p.lathe([(1e-5, -.475), (.06, -.45), (.18, -.35), (.31, -.17), (.385, .05), (.375, .22), (.28, .38), (.14, .46), (1e-5, .48)], c, WET, 18, None, None, 2); p.lathe([(.025, -.46), (.05, -.52), (.055, -.535), (1e-5, -.51)], d, WET, 9)
        p.ball(-.19, .27, .24, .05, .03, .09, tone(c, 1.25), WET, 8, 5, R(.3, -.4)); p.tube(smooth([(0, 0, -.52), (.03, .01, -.72), (-.03, -.01, -.95), (.02, .02, -1.15), (0, 0, -1.34)], 2), .008, 0xeae6dc, CLOTH, 4)
        for s in (-1, 1): p.ball(s * .10, .355, .06, .028, .02, .045, 0x2b1a30, WET, 7, 5); p.ball(s * .19, .315, -.03, .035, .02, .022, d, WET, 6, 4)
        p.tube([(-.06, .358, -.05), (-.02, .355, -.085), (.02, .355, -.085), (.06, .358, -.05)], .010, 0x2b1a30, WET, 4); return p
    return f


ALL = (tub, tubwater, duck, house, bird, sofa, cushion, gfire, gnome, green, gfan, gball, stage, orb, saucer, clamp_, mat, cat, cathead, lids, eyes, paws, toaster, lever, toast,
       sheet, lamp, stand, kiosk, office, officeleg, helmet, stash, spring, rampflag, leg, neyes, cup, loaf, thigh, shin, balloon(0), balloon(1), balloon(2))
MOST = {"r_tub": 5200, "r_house": 4200, "r_bird": 700, "r_gnome": 1500, "r_sofa": 5200, "r_stage": 3000, "r_green": 2600, "r_cat": 5200, "r_cathead": 2600, "r_saucer": 4200, "r_toaster": 2600, "r_cushion": 2600, "r_mat": 2600,
        "s_kiosk": 4200, "s_office": 3600, "s_lamp": 3000, "s_sheet": 1800, "c_stash": 1300, "t_spring": 9999, "n_eyes": 900, "s_helmet": 700}

if __name__ == "__main__":
    n = ALL.index(sheet); pack(OUT % "roofs", ALL[:n], MOST, 2600); pack(OUT % "sets", ALL[n:], MOST, 2600)
