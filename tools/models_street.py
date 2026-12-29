"""Things that stand in the street, modelled in Blender (2026-12-28; the user: "better and more detailed versions of pretty much
all low poly assets").

    python -I tools/slots.py blender tools/models_street.py

Writes theme/assets/mod-street.glb (raise its number in PACKS, cft-world.js, afterwards). z up, the front is +y (the game's -z):
    sig_pole, sig_lamp        a traffic signal (PROP.sigPole / sigLamp, instanced): lamps at 4.7, 4.2, 3.7 m, 0.2 in front; the lens is its own piece, coloured by the game
    banner                    the cloth on lamp posts (PROP.banner, tinted): hangs along -y, 2.75 to 4.75 m
    awning                    1 m wide, stretched to the shop (paint = its stripes); origin = the middle of the old sheet, 0.6 out of the wall
    sign_bracket, sign_posts  what the round blade sign and a park's board hang on
    metro_pit (unlit, shaft below z = 0), metro_top, metro_glass (see-through)   the station entrance; its mouth is at -y
The Kit class and the helpers live in models_rides.py.
"""
import bpy, math, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import models_rides as R
from models_rides import (Kit, T, Rot, PI, TURN, FWD, W, DARK, CHROME, STEEL, MATTE, PAINT, GLASS, METAL, WET, CLOTH, LEAF, PLASTIC, WOOD, grad, mix)
OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-street.glb")
GOLD, PLUM, PLUM2 = 0xffc21f, 0x3b3560, 0x574e8c


# ------------------------------------------------------------------ traffic signal
def sig_pole():
    p = Kit("sig_pole"); I, H, Y = 0x343941, 0x23262c, 0xf2b134
    p.lathe([(.235, 0), (.235, .05), (.2, .08), (.15, .1), (.135, .3), (.15, .33), (.15, .37), (.1, .41), (.088, 1.0), (.07, 5.02), (.095, 5.05), (.095, 5.09), (.05, 5.14), (.055, 5.18), (.03, 5.23), (1e-5, 5.24)], grad(0x2a2e35, 0x474d57, 0, 3.2), METAL, 10)
    for i in range(4): a = i / 4 * 2 * PI + .78; p.cyl(math.cos(a) * .195, math.sin(a) * .195, .07, .02, .035, STEEL, METAL, 6)
    for z in (4.86, 3.42): p.rod((0, 0, z), (0, .1, z), .03, I, METAL, 6); p.lathe([(.085, -.03), (.1, -.03), (.1, .03), (.085, .03)], I, METAL, 10, T((0, 0, z)))
    # a yellow board with a pale edge behind three round housings with hoods
    rr = lambda w, h, r: [(sx * (w - r) + math.cos(a) * r, sz * (h - r) + math.sin(a) * r) for sx, sz, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in ((a0 + q) * PI / 2 for q in (0, .5, 1))]
    m = T((0, .075, 4.2)); p.flat(rr(.345, .855, .11), m, 0xfdf3d2, PLASTIC, .02); p.flat(rr(.315, .825, .09), m @ T((0, .02, 0)), Y, PLASTIC, .004)
    for k in range(3):
        z = 4.7 - k * .5; c = T((0, .1, z)); p.loft([[(x * .225 * s, y, z + q * .235 * s) for x, q in ((1, .55), (.55, 1), (-.55, 1), (-1, .55), (-1, -.55), (-.55, -1), (.55, -1), (1, -.55))] for y, s in ((.08, 1), (.165, 1), (.185, .93))], H, PLASTIC)
        a0, a1 = -.22, PI + .22; n = 10; g = [[(math.cos(a0 + (a1 - a0) * i / n) * .212, .18 + d * (.35 + .65 * max(0, math.sin(a0 + (a1 - a0) * i / n)) ** .6), z + math.sin(a0 + (a1 - a0) * i / n) * .212) for i in range(n + 1)] for d in (0, .235)]; p.sheet(g, 0x2b2f36, PLASTIC, .012, 2, 0x15171b)
        p.band([(.2, 0), (.212, .012), (.198, .02)], 0x3a3f47, PLASTIC, 14, T((0, .178, z)) @ FWD)
    # the button box: a hand that says wait, a big button, a sticker somebody left
    m = T((0, .085, 1.08)); p.box(.15, .06, .27, 0, .105, 1.12, Y, PLASTIC, .012); p.lathe([(.042, 0), (.042, .012), (.03, .02), (1e-5, .022)], CHROME, METAL, 10, T((0, .134, 1.055)) @ FWD); p.lathe([(.026, .02), (.02, .03), (1e-5, .032)], 0xe0261c, WET, 8, T((0, .134, 1.055)) @ FWD)
    p.box(.105, .004, .085, 0, .137, 1.185, 0x1f2a44, PLASTIC, 0); p.flat([(-.018, -.028), (.018, -.028), (.024, .005), (.018, .03), (-.018, .03), (-.024, .0)], T((0, .139, 1.185)), 0xffffff, PLASTIC, .002)
    p.disc(T((.0, .083, 1.62)) @ Rot(0, 4, "Z"), .055, 0xff7fb0, PLASTIC, 10, .006); [p.disc(T((s * .02, .089, 1.635)), .008, DARK, PLASTIC, 5, .002) for s in (-1, 1)]; p.box(.03, .003, .007, 0, .09, 1.605, DARK, PLASTIC, 0)
    return p


def sig_lamp():
    p = Kit("sig_lamp"); p.lathe([(.196, -.02), (.185, .018), (.11, .055), (1e-5, .068)], 0xffffff, MATTE, 11, FWD); return p


def banner():
    p = Kit("banner"); n = 7
    for z in (4.75, 2.75):
        p.rod((0, .03, z), (0, -1.05, z), .024, 0x3a3f47, METAL, 7); p.ball(0, -1.07, z, .042, .042, .042, 0xc9a24a, METAL, 8, 5); p.lathe([(.075, -.05), (.1, -.05), (.1, .05), (.075, .05)], 0x3a3f47, METAL, 8, T((0, 0, z)))
    p.tube([(0, -.05, 4.42), (0, -.12, 4.6), (0, -.3, 4.72)], .013, 0x3a3f47, METAL, 5)
    f = lambda u, v: (.05 * math.sin(v * 3.1 + u * 2.2) * math.sin(PI * v) + .012 * math.sin(u * 9) * (.4 + v), -.16 - .86 * u, 4.71 - 1.92 * v)
    p.sheet([[f(i / 5, j / 9) for i in range(6)] for j in range(10)], lambda v: mix(0xffffff, 0xd9d9d9, 1 if v[2] > 4.5 or v[2] < 3.02 else 0), CLOTH, .012, 2)
    for i in range(5): p.band([(.03, -.03), (.036, .03)], 0xe9e9e9, CLOTH, 8, T((0, -.22 - i * .185, 4.75)) @ FWD)
    for sx in (1, -1):   # a goose with a crown: the city's bird
        x = .062 * sx; m = T((x, -.59, 3.83)) @ Rot(-sx * PI / 2, 4, "Z"); D = 0x55585e; body = [(-.3, .02), (-.17, .06), (-.02, .06), (.07, .12), (.09, .26), (.08, .36), (.12, .43), (.19, .43), (.23, .39), (.31, .36), (.23, .345), (.18, .31), (.18, .2), (.2, .08), (.17, -.06), (.08, -.14), (-.08, -.15), (-.2, -.08)]
        p.flat([(a * sx * -1, b) for a, b in body], m, D, CLOTH, .01); p.flat([(a * sx * -1, b) for a, b in ((.09, .46), (.08, .56), (.12, .51), (.155, .58), (.19, .51), (.23, .555), (.215, .46))], m, 0x8d9097, CLOTH, .012); p.disc(m @ T((-.16 * sx, .011, .385)), .014, 0xffffff, CLOTH, 6, .002)
        for a in (-.03, .06): p.flat([(-sx * (a - .012), -.14), (-sx * (a + .012), -.14), (-sx * (a + .012), -.27), (-sx * (a + .06), -.29), (-sx * (a - .012), -.29)], m, D, CLOTH, .01)
    return p


# ------------------------------------------------------------------ shops
def awning():
    """1 m wide: the game stretches it, so nothing round lies along x but the bars."""
    p = Kit("awning"); y0, y1, z0, z1 = -.585, .585, .22, -.22; n = 8; F = [(y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + .055 * math.sin(PI * t)) for t in (0, .3, .65, 1)]
    for i in range(n):
        x0, x1 = -.5 + i / n, -.5 + (i + 1) / n; c, k = ((W, PAINT), (0xfdf6e8, CLOTH))[i % 2]; p.sheet([[(x, y, z) for x in (x0, x1)] for y, z in F], c, k, .014, 2, mix(0xffffff if i % 2 == 0 else 0xfdf6e8, 0x000000, .25)); c, k = ((0xfdf6e8, CLOTH), (W, PAINT))[i % 2]
        w = .5 / n * .97; p.flat([(-w, .02), (w, .02)] + [(math.cos(a) * w, -.1 - math.sin(a) * .08) for a in [PI * j / 6 for j in range(7)]], T(((x0 + x1) / 2, y1 + .004, z1)), c, k, .012)
    p.rod((-.5, y1, z1 + .012), (.5, y1, z1 + .012), .018, 0xd8dbdf, METAL, 6); p.rod((-.5, y0, z0 + .01), (.5, y0, z0 + .01), .03, 0x3a3f47, METAL, 6)
    for s in (-1, 1): p.box(.008, 1.16, .02, s * .485, 0, -.20, 0xb9bec5, METAL, 0); p.box(.008, .02, .42, s * .485, y0 + .01, 0, 0xb9bec5, METAL, 0); p.loft([[(s * .4985, y, z) for y, z in F + [(y1, z1 - .02), (y0, z1 - .02)]], [(s * .494, y, z) for y, z in F + [(y1, z1 - .02), (y0, z1 - .02)]]], 0xe9dfcc, CLOTH)
    return p


def sign_bracket():
    """Out of the wall at y = 0 (the board's plane): an arm under the round blade sign, whose middle is at (0, 0.85, 0)."""
    p = Kit("sign_bracket"); I = 0x2a2d33; z = -.68; p.box(.10, .03, .34, 0, -.1, z - .02, I, METAL, .008); p.tube([(0, -.1, z), (0, .5, z), (0, .87, z)], .02, I, METAL, 6); p.ball(0, .9, z, .035, .035, .035, 0xc9a24a, METAL, 7, 5)
    p.tube([(0, .85, z), (0, .85, z + .12)], .018, I, METAL, 6); q = [(0, .12 + math.cos(a) * r, z - .12 - math.sin(a) * r) for a, r in [(i / 9 * 5.2 + 1.2, .115 - i * .010) for i in range(10)]]; p.tube([(0, -.09, z - .17), (0, .02, z - .22)] + q[::-1][-1:] + q, .011, I, METAL, 4); p.tube([(0, .24, z - .15), (0, .42, z - .1), (0, .6, z - .015)], .012, I, METAL, 4); return p


def sign_posts():
    """A park's board (3 x 0.75 m, its middle at z = 2.5, 14 cm thick) between two turned posts, with a bed of tulips at each foot."""
    p = Kit("sign_posts"); WD, WD2 = grad(0x6f4a2c, 0xa87446, .1, 2.6), 0x8a5c36
    for s in (-1, 1):
        x = s * 1.61; p.lathe([(.075, .1), (.075, .5), (.095, .53), (.06, .6), (.08, .95), (.062, 1.4), (.085, 1.46), (.085, 1.52), (.07, 1.6), (.07, 2.95), (.095, 2.98), (.095, 3.02), (.045, 3.05), (.05, 3.08)], WD, WOOD, 9, T((x, 0, 0))); p.ball(x, 0, 3.14, .078, .078, .078, 0xf2b134, PLASTIC, 9, 6)
        p.lathe([(.25, -.4), (.26, 0), (.27, .1), (.24, .17), (.2, .16), (1e-5, .15)], 0xa8a196, MATTE, 11, T((x, 0, 0)))
        for i, c in enumerate((0xe8453c, 0xffd23f, 0xff7fb0, 0xe8453c, 0xffd23f)):
            a = i / 5 * 2 * PI + .4; q = Vector((x + math.cos(a) * .165, math.sin(a) * .165, .15)); e = q + Vector((math.cos(a) * .03, math.sin(a) * .03, .2 + .05 * (i % 2))); p.rod(q, e, .008, 0x4f8c37, LEAF, 3); p.lathe([(1e-5, -.03), (.032, -.005), (.03, .03), (.012, .045), (1e-5, .03)], c, PLASTIC, 6, T(e)); p.leaf(tuple(q), a + .5, .16, .04, .14, .05, 0x5a9a40, 8, 2)
        p.tube([(x, 0, 1.75), (x - s * .18, 0, 1.95), (x - s * .36, 0, 2.08)], .028, WD2, WOOD, 5)
    for z in (2.93, 2.075): p.box(3.12, .09, .075, 0, 0, z, WD2, WOOD, .012)
    return p


# ------------------------------------------------------------------ the metro
H, L = .95, 1.75


def metro_pit():
    """The shaft, drawn unlit: the steps go down from the mouth (-y) to a lit door. Everything below z = 0."""
    p = Kit("metro_pit"); n = 11; d = 2 * L / n; dark = lambda c, z: mix(c, 0x141026, min(.82, max(0, -z / 2.1)))
    for i in range(n):
        y, z = -L + (i + .5) * d, -(i + 1) * .15; p.box(2 * H, d + .01, .06, 0, y, z - .03, dark(0xb9b3a8, z), MATTE, 0); p.box(2 * H, .012, .16, 0, y + d / 2 - .002, z - .10, dark(0x8d867c, z), MATTE, 0); p.box(2 * H, .036, .012, 0, y + d / 2 - .02, z + .004, dark(0xf0b429, z * .7), MATTE, 0)
        for x in (-.55, -.18, .18, .55): p.box(.012, d - .09, .006, x, y - .02, z + .002, dark(0x9c958a, z), MATTE, 0)
    for s in (-1, 1):   # tiled walls: cream with a violet band that follows the stairs, a gold line, a handrail
        for i in range(14):
            for j in range(9):
                y0 = -L + i * 2 * L / 14; y = y0 + L / 14; zt = -.03 - j * .235; st = -((y + L) / d) * .15 - .02
                if zt < st - .15: continue
                q = zt - .11 - st; c = 0x7a63e8 if .55 < q < .86 else GOLD if .86 <= q < 1.0 else (0xf1e9d8, 0xe6dcc8, 0xefe4cf)[(i * 5 + j * 3) % 3]; p.box(.03, 2 * L / 14 - .012, .223, s * (H - .012), y, zt - .115, dark(c, zt * .85), MATTE, 0)
        p.box(.02, 2 * L, 2.1, s * (H + .004), 0, -1.06, 0x3a3350, MATTE, 0); p.tube([(s * (H - .10), -L + .1, -.03), (s * (H - .10), L - .15, -.95)], .025, lambda v: dark(0xffd76a, v[2] * .7), METAL, 6)
    # posters with a frame: a fish, a sun
    for s, y, c, c2 in ((-1, -.1, 0x38bdf8, 0xff8a3d), (1, .15, 0xff7fb0, 0xffd23f)):
        m = T((s * (H - .03), y, -.42 - .12)) @ Rot(s * PI / 2, 4, "Z"); q = lambda c: mix(c, 0x141026, .12); p.flat([(-.25, -.33), (.25, -.33), (.25, .33), (-.25, .33)], m, 0x2b2646, MATTE, .012); p.flat([(-.22, -.30), (.22, -.30), (.22, .30), (-.22, .30)], m @ T((0, .012, 0)), q(c), MATTE, .004); p.disc(m @ T((0, .018, .06)), .12, q(c2), MATTE, 12, .003, .09 if s < 0 else .12)
        if s < 0: p.flat([(.1, .06), (.19, .13), (.19, -.01)], m @ T((0, .018, 0)), q(c2), MATTE, .003); p.disc(m @ T((-.06, .022, .08)), .014, 0x1f1a3d, MATTE, 6, .002)
        p.box(.012, .3, .035, s * (H - .055), y, -.75, q(0xfdf6e8), MATTE, 0); p.box(.012, .2, .02, s * (H - .055), y, -.80, q(0xfdf6e8), MATTE, 0)
    # the end: an arch over glowing doors, a lamp, and somebody waiting behind the glass
    y = L - .04; p.box(2 * H, .03, 2.1, 0, y + .03, -1.05, 0x2a2448, MATTE, 0)
    for j in range(5):
        for i in range(8): p.box(2 * H / 8 - .012, .02, .1, -H + (i + .5) * 2 * H / 8, y + .008, -.06 - j * .11, dark((0xf1e9d8, 0xe6dcc8)[(i + j) % 2], -.3 - j * .1), MATTE, 0)
    p.box(1.42, .05, 1.12, 0, y - .01, -1.2, 0x6a5cc0, MATTE, 0)
    for s in (-1, 1): p.box(.6, .02, 1.0, s * .325, y - .045, -1.2, lambda v: mix(0xffc766, 0xfff3cf, max(0, min(1, (v[2] + 1.7)))), MATTE, 0); p.box(.03, .03, .36, s * .06, y - .07, -1.2, 0x6b5320, MATTE, 0); p.box(.6, .012, .03, s * .325, y - .06, -1.36, 0xb98f45, MATTE, 0)
    p.box(1.25, .02, .16, 0, y - .04, -.60, 0x1f1a3d, MATTE, 0); p.text("TRAINS", .13, T((0, y - .055, -.60)) @ Rot(PI, 4, "Z"), 0xffd76a, MATTE, .003)
    p.ball(.30, y - .058, -1.12, .07, .004, .08, 0x7d6038, MATTE, 9, 5); p.ball(.30, y - .058, -1.38, .12, .004, .2, 0x7d6038, MATTE, 10, 5); [p.cyl(.30 + q * .045, y - .06, -1.07, .025, .06, 0x7d6038, MATTE, 4, .004) for q in (-1, 1)]   # it has ears
    return p


def metro_top():
    """Kerb, railing, a glass roof on curved ribs, two lamps, a map of the lines on the back. The board hangs on the front posts."""
    p = Kit("metro_top"); xr = H + .06; I, I2 = grad(0x322c54, 0x4d4582, 0, 2.6), PLUM2; ST = grad(0x7d7a84, 0xa5a2ab, -.3, .2)
    for s in (-1, 1): p.box(.24, 2 * L + .24, .5, s * xr, 0, -.08, ST, MATTE, .025)
    p.box(2 * H + .3, .24, .5, 0, L + .06, -.08, ST, MATTE, .025); p.box(2 * H - .06, .12, .03, 0, -L - .03, .012, GOLD, PLASTIC, .006)
    for i in range(9): p.ball(-.8 + i * .2, -L - .03, .028, .028, .028, .01, 0xe0a512, PLASTIC, 6, 3)
    def panel(a, b, m):   # a railing with rings: from a to b along the local x
        for z, r in ((.26, .016), (.88, .016)): p.rod(m @ Vector((a, 0, z)), m @ Vector((b, 0, z)), r, I2, METAL, 5)
        n = max(1, round((b - a) / .29)); w = (b - a) / n
        for i in range(n):
            c = a + (i + .5) * w; p.band([(.104, -.01), (.127, 0), (.104, .01), (.104, -.01)], I2, METAL, 14, m @ T((c, 0, .57)) @ FWD); p.rod(m @ Vector((c, 0, .26)), m @ Vector((c, 0, .455)), .011, I2, METAL, 4); p.rod(m @ Vector((c, 0, .685)), m @ Vector((c, 0, .88)), .011, I2, METAL, 4)
            if i: p.rod(m @ Vector((a + i * w, 0, .26)), m @ Vector((a + i * w, 0, .88)), .013, I2, METAL, 4)
            p.ball(*(m @ Vector((c, 0, .57))), .032, .032, .032, GOLD, METAL, 6, 4)
    ys = [-L, -L / 3, L / 3, L]
    for s in (-1, 1):
        m = T((s * xr, 0, 0)) @ Rot(PI / 2, 4, "Z"); [panel(ys[i] + .07, ys[i + 1] - .07, m) for i in range(3)]
        p.tube([(s * xr, -L - .06, .98), (s * xr, -L, 1.05), (s * xr, L, 1.05)], .042, GOLD, PLASTIC, 8)
        for y in ys: p.lathe([(.085, .17), (.085, .22), (.055, .26), (.05, .98), (.07, 1.01), (.07, 1.1), (.045, 1.13), (.04, 2.2), (.055, 2.24), (.03, 2.3)] if y > -L else [(.1, .17), (.1, .24), (.07, .29), (.06, .98), (.08, 1.01), (.08, 1.1), (.058, 1.14), (.05, 2.98), (.075, 3.0), (.075, 3.05), (.03, 3.1)], I, METAL, 9, T((s * xr, y, 0)))
        p.rod((s * xr, -L, 2.27), (s * xr, L + .12, 2.27), .035, PLUM2, METAL, 7)
        # a lamp on each front post
        p.tube([(s * xr, -L, 1.98), (s * (xr + .13), -L - .02, 2.06), (s * (xr + .2), -L - .03, 2.0)], .016, I2, METAL, 5); p.ball(s * (xr + .2), -L - .03, 1.87, .095, .095, .105, 0xfff0bf, WET, 10, 7); p.lathe([(.07, 1.945), (.05, 1.985), (.02, 2.02), (1e-5, 2.03)], GOLD, METAL, 9, T((s * (xr + .2), -L - .03, 0)))
    m = T((0, L + .05, 0)); panel(-H, H, m); p.rod((-xr, L + .05, 1.05), (xr, L + .05, 1.05), .042, GOLD, PLASTIC, 8)
    # ribs of the roof and its ridge; the first one stands behind the board
    F = -L + .16
    for y in [F] + ys[1:] + [L + .12]: p.tube([(math.cos(a) * xr, y, 2.27 + math.sin(a) * .42) for a in [PI * i / 10 for i in range(11)]], .024, PLUM2, METAL, 5)
    p.rod((0, F - .03, 2.70), (0, L + .2, 2.70), .026, GOLD, METAL, 6)
    for y in (L + .2,): p.ball(0, y, 2.70, .045, .045, .045, GOLD, METAL, 8, 5)
    p.tube([(-xr, -L, 2.42), (xr, -L, 2.42)], .022, PLUM2, METAL, 5)
    # the map on the back: five lines, stations, "you are here"
    m = T((0, L + .13, 1.02)); p.box(1.34, .06, .98, 0, L + .13, 1.02, PLUM, METAL, .02); p.box(1.22, .012, .86, 0, L + .162, 1.02, 0xfdf8ea, PLASTIC, 0); y = L + .172
    for c, pts in ((0xe8453c, [(-.52, .1), (-.2, .1), (0, -.08), (.5, -.08)]), (0x35a05a, [(-.4, -.3), (-.4, .0), (-.1, .28), (.3, .28), (.45, .15)]), (0x2f7fe0, [(-.5, -.18), (-.1, -.18), (.12, .04), (.12, .3)]), (0xffb21f, [(-.05, -.32), (.2, -.32), (.36, -.15), (.36, .24)]), (0xb65ad8, [(-.52, .27), (-.3, .27), (-.3, -.32)])):
        p.tube([(-a, y, 1.02 + b) for a, b in pts], .02, c, PLASTIC, 4)
        for a, b in pts: p.disc(T((-a, y + .008, 1.02 + b)), .024, 0x2b2646, PLASTIC, 8, .005); p.disc(T((-a, y + .013, 1.02 + b)), .014, 0xffffff, PLASTIC, 6, .003)
    p.lathe([(1e-5, 0), (.014, .03), (.045, .085), (.036, .12), (1e-5, .135)], 0xe0261c, PLASTIC, 8, T((-.12, y + .03, 1.06))); p.box(1.4, .13, .03, 0, L + .15, 1.535, GOLD, PLASTIC, .008)
    # flower boxes on the outside, a bird on the ridge
    for s in (-1, 1):
        p.pill(s * (xr + .11), 0, .76, .075, .42, .075, 0x8a5c36, WOOD, .3, 12, 4)
        for i in range(8): y = -.35 + i * .1; p.ball(s * (xr + .11), y, .86 + .02 * (i % 2), .07, .075, .06, (0x4f8c37, 0x5fa044)[i % 2], LEAF, 7, 4); p.ball(s * (xr + .13 + .02 * (i % 2)), y + .02, .92 + .02 * (i % 3), .04, .04, .032, (0xff7fb0, 0xffffff, 0xffd23f)[i % 3], PLASTIC, 6, 3)
    q = Kit("x", T((0, .55, 2.72)) @ Rot(.5, 4, "Z")); q.ball(0, 0, .09, .07, .12, .075, 0x9aa0b0, PLASTIC, 9, 6, Rot(.3, 4, "X")); q.ball(0, .09, .19, .05, .052, .052, 0x6d7f9c, PLASTIC, 8, 5); q.cyl(0, .13, .185, .014, .045, 0xf0a030, PLASTIC, 5, .002, FWD); q.pill(0, -.15, .075, .035, .08, .01, 0x7d8392, PLASTIC, .6, 8, 3); [(q.ball(s * .042, .11, .2, .011, .011, .011, 0x17151d, WET, 5, 3), q.rod((s * .025, 0, .03), (s * .025, .01, -.01), .006, 0xe0663a, PLASTIC, 3)) for s in (-1, 1)]; p.parts += q.parts
    return p


def metro_glass():
    p = Kit("metro_glass"); xr = H + .06; ys = [-L + .16, -L / 3, L / 3, L, L + .12]
    for j in range(3): p.sheet([[(math.cos(a) * xr, y, 2.27 + math.sin(a) * .42) for a in [PI * i / 10 for i in range(11)]] for y in (ys[j + 1] - .02, ys[j] + .02)], (0xbfe6f2, 0xd9c8ff, 0xbfe6f2)[j], GLASS, .008, 2)
    p.flat([(math.cos(a) * xr, 2.27 + math.sin(a) * .42) for a in [PI * i / 10 for i in range(11)]], T((0, L + .06, 0)), 0xffe2a8, GLASS, .008); return p


PIECES = (sig_pole, sig_lamp, banner, awning, sign_bracket, sign_posts, metro_pit, metro_top, metro_glass)
DETAIL = dict(sig_pole=.9, banner=.9, sign_posts=.9, metro_top=.75, metro_pit=.8)
SLIM = dict(sig_pole=690, banner=420, sign_posts=1100, metro_top=6000)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for f in PIECES: Kit.Q = DETAIL.get(f.__name__, 1); objs.append(f().join())
    flat = [o for o in objs if o.name in ("metro_glass", "sig_lamp")]
    R.write([o for o in objs if o not in flat], flat, OUT, None, SLIM)


if __name__ == "__main__":
    main()
