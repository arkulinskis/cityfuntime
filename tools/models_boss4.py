"""Boss models, row b4 (docs/dev/boss-models.md): the Gnome King (himself, crown, cape, staff), Percy's briefcase and umbrella, Barkimedes
the tree (body, arm, leaves, winter twigs) and the three fairies.

    python -I tools/slots.py blender tools/models_boss4.py [-- name,name]      (names = only count those; nothing is written)

Writes theme/assets/mod-boss4.glb; then raise PACKS_LATE.boss4 in cft-world.js. Every piece s_<name> takes the place of K.shape('<name>')
in cft-payback.js: same origin, size and front (+y here, -z in the game). s_oakarm: +x is away from the trunk (the code mirrors the left one).
s_oakleaf: the leaves are class 1, white: the code dyes them per season.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import random
from models_decor1 import *
import models_decor1 as D1

OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-boss4.glb")
BARK = 11
sin, cos, exp = math.sin, math.cos, math.exp
I4 = Matrix.Identity(4)
FURW, GOLD2, GOLD3 = 0xdcd4c4, 0xffc63e, 0xd0901e


class P(Prop):
    """Prop with a frame: all that is made while M is set stands in it."""
    def __init__(self, name): super().__init__("s_" + name); self.M = I4
    def at(self, m=None): self.M = m if m is not None else I4; return self

    def obj(self, me, col, k, smooth=True, bevel=0, mat=None):
        if self.M.to_3x3().determinant() < 0: me.flip_normals()
        return super().obj(me, col, k, smooth, bevel, self.M @ mat if mat is not None else self.M)


def ring(p, x, y, z, R0, r, col, k, seg=16, ts=5, rot=None, sx=1, sy=1):
    """A torus lying flat."""
    return bar(p, [(cos(i / seg * TAU) * R0 * sx, sin(i / seg * TAU) * R0 * sy, 0) for i in range(seg)], r, col, k, ts, False, T(x, y, z) @ (rot or I4), 1, True)


def shell(p, r, col, k, m, seg=12, n=4, lip=.0):
    """Half a ball, open below, its rim turned in: an eyelid."""
    return rev(p, [(r * .9, -.02 * r), (r * 1.02, 0)] + [(r * cos(PI / 2 * i / n), r * sin(PI / 2 * i / n)) for i in range(1, n)] + [(0, r)], col, k, seg, m, sharp=None)


def peep(p, x, y, z, r, iris=0x5a3a1c, lid=0xd99a78, up=35, low=30, look=(0, 0), slant=0, seg=12, yaw=0, lash=None, white=0xf2eee4, pr=.36):
    """An eye that looks to +y, with an upper and a lower lid. up / low = how far (degrees) each is open; slant < 0 = angry on the +x side."""
    keep = p.M; p.M = keep @ T(x, y, z) @ R(yaw, "Z"); a, b = look
    ball(p, 0, 0, 0, r, r * .94, r, white, WET, seg + 2, 8)
    q = R(-a, "Z") @ R(b, "X"); f = R(-PI / 2, "X"); dome = lambda y, r0, h, c, sg: p.paint(rev(p, [(r0, 0), (r0 * .94, h * .34), (r0 * .62, h * .78), (0, h)], c, WET, sg, q @ T(0, y, 0) @ f, sharp=None), lambda v, _: rgb(c))
    dome(r * .72, r * .62, r * .30, iris, 14); dome(r * .80, r * pr, r * .27, 0x15121a, 12)
    ball(p, 0, 0, 0, r * .13, r * .06, r * .13, 0xffffff, WET, 6, 3, q @ T(-r * .2, r * 1.03, r * .22)); ball(p, 0, 0, 0, r * .07, r * .04, r * .07, 0xffffff, WET, 5, 3, q @ T(r * .2, r * 1.02, -r * .18))
    m = R(slant, "Y") @ R(math.radians(up), "X"); shell(p, r * 1.1, lid, SKIN, m, seg)
    if lash is not None: bar(p, [m @ Vector((cos(t) * r * 1.12, sin(t) * r * 1.12, 0)) for t in [PI * (.04 + .92 * i / 8) for i in range(9)]], [r * .03] + [r * .075] * 7 + [r * .03], lash, FUR, 4)
    if low < 90: shell(p, r * 1.08, lid, SKIN, R(-math.radians(low), "X") @ R(PI, "Y"), seg)
    p.M = keep


def tuft(p, a, d, l, r, c0, c1, k=FUR, droop=.3, seg=5, n=3, flat=.7, side=0):
    """A lock of hair or moss from a along d, tip hanging."""
    a, d = Vector(a), Vector(d).normalized(); w = Vector((0, 0, 1)).cross(d); w = w.normalized() if w.length > 1e-4 else Vector((1, 0, 0))
    pts = [a + d * l * (i / n) + Vector((0, 0, -droop * l * (i / n) ** 2)) + w * side * l * sin(PI * i / n) for i in range(n + 1)]
    o = bar(p, pts, [r * v for v in ((.7, 1, .72, 0) if n == 3 else (.8, 1, .95, .6, 0))][:n + 1], c0, k, seg, False, None, flat); q = p.M @ a
    return p.paint(o, lambda v, _: mix(c0, c1, (v - q).length / l))


def gem(p, m, r, col, set_=GOLD2, seg=8, tall=1.2):
    """A cut stone in its setting, facing +y."""
    m = m @ R(-PI / 2, "X"); s = Matrix.Diagonal((1, tall, 1, 1))
    rev(p, [(r * 1.25, -r * .2), (r * 1.3, r * .12), (r * 1.02, r * .2)], set_, METAL, seg, m @ s); rev(p, [(r * 1.02, r * .1), (r * .95, r * .4), (r * .55, r * .72), (0, r * .74)], col, WET, seg, m @ s, sharp=.3)


def spin(pts, f):   # radii along a bar
    n = len(pts) - 1; return [f(i / n) for i in range(n + 1)]


def noise(v, s=0): return sin(v.x * 7.1 + s) * sin(v.y * 6.3 - s * 1.7 + v.z * 2.1) * .5 + sin(v.z * 9.7 + v.x * 4 + s * 3) * .5


# ------------------------------------------------------------------ King Gnorbert
ROBE = [(.12, .02, .57, .50), (.20, .02, .585, .515), (.45, .03, .565, .52), (.70, .04, .54, .515), (.90, .035, .485, .455), (1.05, .02, .42, .375), (1.18, .01, .33, .285), (1.27, .01, .2, .18)]
def robe(a, z, off=0):
    for (z0, c0, x0, y0), (z1, c1, x1, y1) in zip(ROBE, ROBE[1:]):
        if z <= z1 or z1 == ROBE[-1][0]: t = max(0, min(1, (z - z0) / (z1 - z0))); break
    f = 1 + .03 * cos(a * 11 + .6) * max(0, min(1, (.75 - z) / .6))
    return Vector((cos(a) * ((x0 + (x1 - x0) * t) * f + off), c0 + (c1 - c0) * t + sin(a) * ((y0 + (y1 - y0) * t) * f + off), z))


def ermine(p, pts, r, closed=False, every=3, seg=7, n0=0, out=None):
    """A fat roll of white fur with black tails on it."""
    pts = [Vector(q) for q in pts]; n = len(pts)
    o = bar(p, pts, [r * (1 + .13 * sin(i * 2.2) + .07 * sin(i * 5.1)) for i in range(n)], FURW, FUR, seg, True, None, 1, closed); p.paint(o, lambda v, m: mix(0xbfb6a8, 0xf0eadc, .55 + m.z * .5))
    for i in range(n0, n, every):
        d = (pts[(i + 1) % n] - pts[i - 1]).normalized() if 0 < i < n - 1 or closed else Vector((1, 0, 0)); u = out(pts[i]) if out else Vector((pts[i].x, pts[i].y, 0)).normalized()
        c = pts[i] + u * r * .92; tuft(p, c + Vector((0, 0, r * .55)), Vector((0, 0, -1)) + u * .25, r * 1.25, r * .27, 0x2a2430, 0x15121a, FUR, 0, 5)


def gnomeking():
    p = P("gnomeking"); SK, SK2, G1, G2, RED = 0xeeb48c, 0xdf9070, 0x1f7a48, 0x49b368, 0xc8242e
    # boots with curly toes and a bell
    for s in (-1, 1):
        p.at(T(s * .24, .30, 0) @ R(-s * .25, "Z"))
        o = loft(p, [(0, .02, 0, .125, .21), (0, .02, .03, .145, .235), (0, .02, .09, .145, .23), (0, -.02, .16, .12, .16), (0, -.05, .24, .11, .12)], 0x6a3d22, PLAST, 14, None, None, None, True); p.grad(o, 0x482715, 0x8a5631, 0, .2)
        loft(p, [(0, .02, 0, .14, .23), (0, .02, .025, .158, .25), (0, .02, .05, .152, .243)], 0x33211a, PLAST, 14)
        c = curve([(0, .2, .07), (0, .33, .09), (0, .40, .19), (0, .34, .27), (0, .27, .23)], 2); bar(p, c, spin(c, lambda t: .085 * (1 - t) + .022), 0x7a4a2a, PLAST, 7)
        ball(p, 0, .265, .225, .038, .038, .038, GOLD2, METAL, 8, 5); bar(p, [(-.03, .265, .21), (.03, .265, .21)], .006, GOLD3, METAL, 4)
    p.at()
    # the robe: velvet with folds, a gold hem, an embroidered front
    n = 44; zs = [.12, .2, .32, .45, .58, .70, .80, .90, .98, 1.05, 1.12, 1.18, 1.27]
    o = mesh(p, [robe(i / n * TAU, z) for z in zs for i in range(n)], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(n)] + [tuple(reversed(range(n)))], G1, CLOTH, True, None, False)
    p.paint(o, lambda v, m: mul(mix(0x175e38, 0x3f9f5c, .35 + .3 * (v.z / 1.2) + .28 * cos(math.atan2(v.y, v.x) * 11 + .6) * max(0, .75 - v.z)), 1 + .06 * noise(v)))
    ermine(p, [robe(i / 34 * TAU, .165, .02) for i in range(34)], .062, True, 3, 6, 1)
    for z, r in ((.265, .014), (.315, .008)): bar(p, [robe(i / 40 * TAU, z, .008) for i in range(40)], r, GOLD2, METAL, 4, False, None, 1, True)
    w = .30; g = lambda i, j: robe(PI / 2 + (i / 6 * 2 - 1) * w * (1.05 - .35 * j / 8), .24 + j / 8 * .80, .013)
    o = mesh(p, [g(6 - i, j) for j in range(9) for i in range(7)], [(j * 7 + i + 7, j * 7 + i + 8, j * 7 + i + 1, j * 7 + i) for j in range(8) for i in range(6)], 0xeadfc2, CLOTH, True, None, False); p.grad(o, 0xcdbd94, 0xf0e6cc, .2, .8)
    for s in (-1, 1):
        bar(p, [robe(PI / 2 + s * w * (1.05 - .35 * j / 8), .24 + j / 8 * .80, .016) for j in range(9)], .016, GOLD2, METAL, 5)
        for z in (.40, .60):   # curls of gold thread on both sides
            q = [(.0, 0), (.10, .02), (.17, .08), (.15, .15), (.09, .14), (.10, .09)]; c = curve([robe(PI / 2 + s * (w + .09 + a * 1.5), z + b, .010) for a, b in q], 2); bar(p, c, spin(c, lambda t: .017 - .007 * t), GOLD2, METAL, 5)
            v = robe(PI / 2 + s * (w + .34), z + .10, .012); ball(p, v.x, v.y, v.z, .022, .022, .022, 0xd84a5a, WET, 6, 4)
    for i, z in enumerate((.34, .50)):   # toadstools sewn on it
        b = robe(PI / 2, z, .018); p.at(T(*b)); ball(p, 0, 0, -.012, .024, .010, .045, 0xfaf4e4, CLOTH, 7, 4); ball(p, 0, .002, .035, .066, .014, .036, RED, CLOTH, 10, 4)
        for x, y in ((-.035, .03), (.0, .05), (.036, .03)): ball(p, x, .013, y, .010, .006, .009, 0xffffff, CLOTH, 5, 3)
    p.at()
    # belt and buckle
    bar(p, [robe(-.12 + i / 20 * (PI + .24), .735, .018) for i in range(21)], .042, 0x4a2a18, PLAST, 6, False, None, .5)   # not under the cape
    p.at(T(0, robe(PI / 2, .735, .05).y, .735)); pad(p, .23, .04, .17, 0, 0, 0, GOLD2, METAL, (4, 1, 3), 5); pad(p, .16, .03, .10, 0, .012, 0, 0x4a2a18, PLAST, (3, 1, 2), 5); gem(p, T(0, .02, 0), .034, 0xd32f45); p.at()
    # head, ears, face
    H = T(0, .05, 1.46)
    p.at(H); o = loft(p, [(0, 0, -.27, 0, 0), (0, .02, -.24, .17, .16), (0, .02, -.14, .27, .25), (0, .01, 0, .305, .28), (0, 0, .12, .30, .275), (0, -.01, .24, .26, .24), (0, -.01, .31, .12, .12)], SK, SKIN, 20, None, None)
    p.paint(o, lambda v, m: mix(SK, SK2, .3 + .3 * noise(v)) if v.z < 1.5 else mix(SK, 0xf6c8a2, .5))
    for s in (-1, 1):   # big ears, a ring in one
        p.at(H @ T(s * .29, -.02, .0) @ R(s * -.5, "Z") @ R(s * .55, "Y")); o = ball(p, s * .05, 0, .03, .095, .035, .125, SK, SKIN, 10, 6); p.paint(o, lambda v, m: mix(SK, SK2, .5 - v.z + 1.4)); ball(p, s * .055, .024, .03, .056, .02, .08, 0xcf7c62, SKIN, 8, 5)
        tuft(p, (s * .04, .035, .0), (s * .5, 1, .3), .10, .016, 0xd8d0c4, 0xf4eee2)
    p.at(H); o = ball(p, 0, -.075, -.06, .325, .245, .20, FURW, FUR, 22, 8); p.paint(o, lambda v, m: mix(0xb0a89c, 0xe9e1d3, .5 + .45 * cos(math.atan2(v.y, v.x) * 11) + .2 * m.z))   # what is left of his hair
    p.at(H @ T(.36, .0, -.12)); ring(p, 0, 0, 0, .035, .010, GOLD2, METAL, 10, 5, R(PI / 2, "Y")); p.at(H)
    for s in (-1, 1):
        ball(p, s * .185, .215, -.055, .095, .075, .08, 0xe8856c, SKIN, 10, 6)
        peep(p, s * .115, .225, .085, .078, 0x3c7fb0, 0xe0a07c, 24, 34, (-s * .10, -.05), s * .04, 12, s * -.12)
        bar(p, [(s * .04, .295, -.0), (s * .10, .30, -.022), (s * .17, .275, .0)], [.004, .013, .004], 0xd2886a, SKIN, 5)
        for i in range(7):   # brows that need a gardener
            t = i / 6; tuft(p, (s * (.035 + .16 * t), .285 - .05 * t * t, .165 + .045 * sin(t * PI * .8)), (s * (.35 + t * .9), .75, .35 - .3 * t), .12 + .03 * sin(i * 2.1), .032, 0xcfc8bc, 0xf4efe4, FUR, .55)
    o = ball(p, 0, .33, .0, .115, .125, .105, 0xe07862, SKIN, 14, 9); p.paint(o, lambda v, m: mix(0xe88f74, 0xcf4e48, (v.y - .36) * 6))
    for s in (-1, 1): ball(p, s * .085, .30, -.025, .052, .058, .048, 0xdb7460, SKIN, 9, 6); ball(p, s * .045, .395, -.075, .022, .018, .014, 0x7a2f2c, SKIN, 6, 4)
    ball(p, .045, .43, .05, .016, .012, .016, 0xb8443e, SKIN, 6, 4)
    ball(p, 0, .285, -.185, .085, .045, .032, 0x5a1f22, WET, 10, 5); ball(p, 0, .312, -.215, .075, .035, .024, 0xd4706a, SKIN, 10, 5)   # a pout
    for s in (-1, 1):   # the moustache, waxed
        for q, r, c in (([(.0, .37, -.10), (.10, .385, -.13), (.22, .34, -.15), (.33, .27, -.09), (.36, .25, .01), (.305, .27, .04), (.285, .28, -.01)], .052, 0xf2ece0), ([(.02, .37, -.13), (.12, .37, -.175), (.24, .31, -.20), (.32, .25, -.17)], .040, 0xdcd4c6)):
            c2 = curve([(s * a, b, e) for a, b, e in q], 2); bar(p, c2, spin(c2, lambda t: r * (.75 + 1.1 * t * (1 - t) * 2) * (1 - t ** 3) + .004), c, FUR, 7)
    p.at()
    # the beard: a body, locks on it, three plaits with rings
    o = loft(p, [(0, .10, 1.44, .31, .20), (0, .14, 1.32, .33, .245), (0, .18, 1.18, .30, .275), (0, .24, 1.04, .24, .26), (0, .33, .92, .16, .20), (0, .40, .84, .08, .12), (0, .42, .80, 0, 0)], FURW, FUR, 20, None, None, lambda a, j: 1 + .05 * cos(a * 13)); p.paint(o, lambda v, m: mix(0xb0a89c, 0xe6dfd2, .45 + .45 * cos(math.atan2(v.y - .15, v.x) * 13)))
    for i in range(13):
        u = i / 12 * 2 - 1; z0 = 1.27 - .03 * (1 - u * u); a = PI / 2 - u * 1.25; r0 = .30 if abs(u) > .5 else .27
        q = [(cos(a) * .325, .14 + sin(a) * .265, z0 + .07 * abs(u)), (cos(a) * .325, .17 + sin(a) * .29, z0 - .12), (cos(a) * .26 + .02 * sin(i * 2), .23 + sin(a) * .29, z0 - .25), (cos(a) * .19 + .03 * sin(i * 3), .30 + sin(a) * .25, z0 - .37 + .08 * abs(u))]
        o = bar(p, curve(q, 2), [.03, .046, .052, .05, .042, .026, 0], FURW, FUR, 6, True, None, .8); lo = q[-1][2]; p.grad(o, 0xb9b1a4 if i % 2 else 0xcfc7ba, 0xf3ede1, lo, lo + .35)
    for x, z0, L, k in ((-.135, 1.0, .46, 1.25), (.135, 1.0, .46, 1.25)):
        front = lambda z: max(robe(PI / 2 - x * 1.6, z, .055).y, .43 if z > .85 else 0)
        for e in range(3):
            c = [(x + .040 * k * sin(t * 21 + e * TAU / 3) * (1 - .25 * t), front(z0 - L * t) + .012 + .020 * k * sin(2 * (t * 21 + e * TAU / 3)), z0 - L * t) for t in [w / 26 for w in range(27)]]
            o = bar(p, c, [.034 * k * (1 - .25 * w / 26) for w in range(27)], FURW, FUR, 6); p.paint(o, lambda v, m, e=e: mix((0xb4aa9a, 0xc0b6a6, 0xa89e8e)[e], (0xe6dece, 0xeee7d8, 0xdcd3c3)[e], .5 + .5 * m.y))
        z = z0 - L - .01; y = front(z) + .01
        rev(p, [(.030 * k, -.03), (.046 * k, -.027), (.050 * k, 0), (.046 * k, .027), (.030 * k, .03)], GOLD2, METAL, 12, T(x, y, z - .01)); gem(p, T(x, y + .046 * k, z - .01), .016 * k, (0x3f8fd8, 0xd83a50)[x > 0], GOLD3, 6)
        for q in (-1, 0, 1): tuft(p, (x + q * .014, y, z - .03), (q * .35, .15, -1), .11 * k, .024 * k, 0xd6cec0, 0xf4eee2, FUR, 0)
    # the pointed hat: felt, a bent tip with a bell, a patch
    hat = [(0, .03, 1.66, .335, .30), (0, .03, 1.675, .37, .335), (0, .03, 1.72, .375, .34), (0, .03, 1.76, .355, .325), (0, .02, 1.88, .325, .30), (.005, .0, 2.00, .27, .255), (.012, -.01, 2.10, .225, .215)]
    o = loft(p, hat, RED, CLOTH, 22, None, None, lambda a, j: 1 + (.02 * sin(a * 3 + j * 1.3) if j > 3 else 0)); fn = lambda v, m: mul(mix(0x96161f, 0xd8333a, .35 + .25 * noise(v, 2) + .3 * (v.z - 1.7)), 1); p.paint(o, fn)
    c = curve([(.008, -.005, 2.04), (.03, -.045, 2.23), (.07, -.07, 2.38), (.17, -.06, 2.47), (.28, -.02, 2.46), (.34, .02, 2.38)], 3); o = bar(p, c, spin(c, lambda t: .238 * (1 - t) ** .95 + .018), RED, CLOTH, 18); p.paint(o, fn)
    ring(p, .004, .003, 2.045, .262, .020, 0xa81c26, CLOTH, 20, 5, None, 1, .96); ball(p, .35, .03, 2.335, .052, .052, .052, GOLD2, METAL, 10, 7); ring(p, .35, .03, 2.335, .052, .008, GOLD3, METAL, 12, 4); ball(p, .35, .045, 2.295, .016, .016, .016, 0x3a2410, METAL, 6, 4)
    p.at(T(-.10, .225, 2.02) @ R(.32, "Z") @ R(.42, "X") @ R(.2, "Y")); pad(p, .13, .02, .13, 0, .0, 0, 0x3f79c4, CLOTH, (3, 1, 3), 6)
    for i in range(8): a = i / 8 * TAU; c, d = cos(a), sin(a); l = max(abs(c), abs(d)); pad(p, .012, .012, .034, c / l * .062, .012, d / l * .062, 0xf0e0b0, CLOTH, (1, 1, 1), 5, R(0 if abs(d) > abs(c) else PI / 2, "Y"))
    p.at()
    # arms: wide sleeves with fur; the right hand round the staff, the left carries his snail
    def arm(q, cuff, d):
        c = curve(q, 4); o = bar(p, c, spin(c, lambda t: .125 + .015 * sin(t * PI) + .075 * t ** 3), G1, CLOTH, 14); p.paint(o, lambda v, m: mul(mix(0x175e38, 0x43a463, .45 + .4 * m.z), 1 + .08 * noise(v, 1)))
        d = Vector(d).normalized(); m = T(*cuff) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4(); p.at(m); ermine(p, [(cos(i / 14 * TAU) * .165, sin(i / 14 * TAU) * .165, 0) for i in range(14)], .052, True, 4, 6); ring(p, 0, 0, -.07, .178, .012, GOLD2, METAL, 16, 4); rev(p, [(.16, -.01), (0, -.03)], 0x123d26, CLOTH, 12); bar(p, [(0, 0, -.05), (0, 0, .10)], [.062, .058], SK, SKIN, 9); p.at()
    arm([(.30, .0, 1.13), (.52, -.03, 1.04), (.66, .02, .92), (.80, .07, .97)], (.80, .07, .97), (.6, .15, .25))
    p.at(T(.95, .10, 1.02)); ball(p, -.055, -.015, 0, .075, .07, .095, SK, SKIN, 10, 7)
    for i in range(4):
        z = -.075 + i * .048; c = [(cos(a) * .072, sin(a) * .072, z + .006 * sin(a)) for a in [PI * 1.02 - j * .62 for j in range(6)]]; bar(p, c, [.026, .029, .030, .029, .028, .020], (SK, 0xe9a981)[i % 2], SKIN, 7)
        if i in (0, 2): a = PI * 1.02 - 1.5; q = Vector((cos(a) * .072, sin(a) * .072, z)); m = T(*q) @ R(a - PI / 2, "Z"); ring(p, 0, 0, 0, .031, .008, GOLD2, METAL, 10, 4, m @ R(PI / 2, "Y")); gem(p, m @ T(0, .036, 0), .020, (0x35b46a, 0, 0x8a4fd0)[i], GOLD2, 6, 1)
    bar(p, [(-.06, -.06, .05), (.0, -.09, .085), (.055, -.055, .10)], [.030, .030, .021], SK, SKIN, 7); p.at()
    arm([(-.30, .0, 1.13), (-.54, .0, 1.02), (-.66, .10, .88), (-.64, .30, .85)], (-.64, .30, .85), (.05, 1, -.1))
    p.at(T(-.63, .50, .86) @ R(.15, "Z")); ball(p, 0, -.01, 0, .088, .105, .036, SK, SKIN, 11, 6)
    for i in range(4): x = -.062 + i * .042; bar(p, [(x, .06, .0), (x * 1.25, .13, .004), (x * 1.35, .18, .035)], [.025, .026, .018], (SK, 0xe9a981)[i % 2], SKIN, 7)
    bar(p, [(.06, -.04, .01), (.115, .02, .03), (.12, .07, .055)], [.030, .028, .020], SK, SKIN, 7); ring(p, -.045, .12, .008, .029, .008, GOLD2, METAL, 10, 4, R(PI / 2, "X"))
    # the snail, who also has a crown
    p.at(T(-.63, .50, .895) @ R(.5, "Z")); c = curve([(0, -.13, .01), (0, -.03, .03), (0, .08, .03), (0, .13, .07), (0, .145, .125)], 2); o = bar(p, c, spin(c, lambda t: .012 + .028 * min(1, t * 3)), 0xd9b65a, SKIN, 8); ball(p, 0, .15, .135, .036, .036, .034, 0xe2c06a, SKIN, 9, 6)
    for i, (r, off) in enumerate(((.075, .0), (.052, .035), (.028, .058))):
        for s in (-1, 1): ball(p, s * off * .55, -.03, .105, .045 - i * .008, r, r, (0xc2563f, 0xe08a4f, 0xf4c878)[i], WET, 12, 7)
    for s in (-1, 1): bar(p, [(s * .012, .15, .155), (s * .03, .165, .205)], .007, 0xd9b65a, SKIN, 5); ball(p, s * .031, .168, .215, .017, .017, .017, 0xfaf6ea, WET, 8, 5); ball(p, s * .031, .182, .216, .008, .006, .009, 0x15121a, WET, 6, 4)
    bar(p, [(-.016, .180, .128), (0, .186, .120), (.016, .180, .128)], .004, 0x7a4a24, SKIN, 4)
    p.at(p.M @ T(0, .148, .168)); rev(p, [(.018, 0), (.020, .0), (.021, .018)], GOLD2, METAL, 10)
    for i in range(5): a = i / 5 * TAU; bar(p, [(cos(a) * .020, sin(a) * .020, .015), (cos(a) * .024, sin(a) * .024, .038)], [.008, 0], GOLD2, METAL, 4)
    return p


def gnomecrown():   # the band at 0, r .4
    p = P("gnomecrown"); n = 7
    rev(p, [(.372, -.115), (.392, -.12), (.402, -.10), (.392, -.08), (.398, .08), (.412, .10), (.402, .12), (.382, .115), (.376, -.06), (.372, -.115)], GOLD2, METAL, 36)
    o = p.parts[-1][0]; p.paint(o, lambda v, m: mix(0xe09a22, 0xffd45a, .6 + .35 * m.z + .25 * sin(math.atan2(v.y, v.x) * 5)))
    for i in range(28): a = i / 28 * TAU; ball(p, cos(a) * .404, sin(a) * .404, -.10, .017, .017, .017, 0xf3e6c8, PLAST, 6, 4)
    for i in range(n):
        a = i / n * TAU + PI / 2; p.at(R(a - PI / 2, "Z"))   # a point of the crown: a leaf of gold with two curls, a stone on top
        q = [(-.150, .08), (-.105, .13), (-.075, .20), (-.045, .245), (0, .30), (.045, .245), (.075, .20), (.105, .13), (.150, .08)]
        vs = [(x, sgn + math.sqrt(max(0, .40 ** 2 - x * x)) + (z - .1) * .18, z) for sgn in (.0, -.022) for x, z in q]; m = len(q); o = mesh(p, vs, [tuple(range(m)), tuple(reversed(range(m, 2 * m)))] + [(i2, i2 + m, i2 + m + 1, i2 + 1) for i2 in range(m - 1)], GOLD2, METAL, False); p.grad(o, 0xe29c20, 0xffdc68, .08, .28)
        bar(p, [(x * .86, .408 + (z - .1) * .18 - x * x * 1.3, .085 + (z - .08) * .84) for x, z in q], .009, 0xfad868, METAL, 4)
        for s in (-1, 1): c = curve([(s * .135, .39, .10), (s * .175, .392, .16), (s * .15, .405, .195), (s * .125, .405, .17)], 2); bar(p, c, .012, GOLD2, METAL, 4)
        c = (0xe83a68, 0x2f9fe0, 0x2fbf62)[i % 3]; ball(p, 0, .437, .335, .044, .044, .044, c, WET, 10, 7); ring(p, 0, .435, .300, .027, .012, GOLD3, METAL, 10, 4)
        gem(p, T(0, .425, .165), .030, (0xf4eee0, 0xffd9f0, 0xe8f4ff)[i % 3], GOLD3, 6, 1.1); gem(p, T(0, .392, 0), .058, (0x2f7fd0, 0xd42a48, 0x8a48c8)[i % 3], GOLD3, 10, .8)
        p.at(R(a - PI / 2 + PI / n, "Z")); gem(p, T(0, .394, 0), .032, (0x35b46a, 0xf07a30)[i % 2], GOLD3, 4, 1.1)
    p.at(); return p


def gnomecape():   # on his back: collar at 1.4, hem on the floor
    p = P("gnomecape"); C0, C1 = 0x8c1022, 0xc8203a
    def at(u, t, off=0):   # u -1..1 round his back, t 0 collar .. 1 hem
        w = 1.72 - .30 * t; a = -PI / 2 + u * w; f = 1 + .055 * t ** 1.3 * sin(u * 21 + 1.1 * sin(t * 2)) + .02 * t * sin(u * 9 + 2)
        rx, ry = .40 + .30 * t ** .7, .34 + .33 * t ** .7; z = 1.36 - 1.29 * t + .10 * (1 - t) * abs(u) ** 2 * -1
        return Vector((cos(a) * (rx * f + off), .02 + sin(a) * (ry * f + off), z))
    nu, nt = 52, 12
    for off, rev_, c0, c1 in ((0, False, C0, C1), (-.018, True, 0xb8842c, 0xe8bc58)):
        fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nt) for i in range(nu)]
        o = mesh(p, [at(i / nu * 2 - 1, j / nt, off) for j in range(nt + 1) for i in range(nu + 1)], fs if rev_ else [tuple(reversed(f)) for f in fs], c0, CLOTH, True, None, False)
        def col(v, m, c0=c0, c1=c1):
            a = math.atan2((v.y - .02) / 1.0, v.x); a = a if a < 0 else (a - TAU if a > PI / 2 else a); t = max(0, min(1, (1.36 - v.z) / 1.29)); u = (a + PI / 2) / (1.72 - .30 * t); return mix(c0, c1, .5 + .5 * t * sin(u * 21 + 1.1 * sin(t * 2)) + .1 * noise(v))
        p.paint(o, col)
    ermine(p, [at(i / 40 * 2 - 1, 1, .012) for i in range(41)], .062, False, 3, 7, 1)
    for s in (-1, 1): ermine(p, [at(s, j / 14, .0) for j in range(15)], .046, False, 3, 6, 2, lambda q, s=s: Vector((s, .8, 0)).normalized())
    # gold toadstools sewn on the back
    for u, t in ((0, .52), (-.42, .74), (.42, .74), (-.40, .42), (.40, .42), (0, .86)):
        q = at(u, t, .012); a = -PI / 2 + u * (1.72 - .30 * t); p.at(T(*q) @ R(a - PI / 2, "Z") @ Matrix.Scale(1.25, 4)); ball(p, 0, 0, -.018, .014, .006, .030, GOLD2, METAL, 6, 4); ball(p, 0, .002, .018, .046, .010, .026, GOLD2, METAL, 9, 4)
    p.at()
    # the collar: a wide roll of ermine over the shoulders
    o = loft(p, [(0, .0, 1.38, .235, .20), (0, .0, 1.41, .27, .235), (0, .0, 1.385, .335, .29), (0, 0, 1.31, .425, .375), (0, 0, 1.21, .515, .455), (0, 0, 1.165, .525, .465), (0, 0, 1.15, .47, .41)][::-1], FURW, FUR, 34, None, None, lambda a, j: 1 + .025 * sin(a * 13 + j)); p.paint(o, lambda v, m: mix(0xc2b9aa, 0xf0eadc, .5 + .4 * m.z + .15 * noise(v)))
    for i in range(15):
        a = i / 15 * TAU + .2; z = 1.32 if i % 2 else 1.25; r = 1.03 if i % 2 else 1.18; tuft(p, (cos(a) * .405 * r, sin(a) * .36 * r, z), (cos(a) * .5, sin(a) * .5, -1), .085, .019, 0x2a2430, 0x15121a, FUR, 0)
    return p


def gnomestick():   # a staff grown for the job
    p = P("gnomestick"); c = [(.012 * sin(z * 6), .012 * cos(z * 4.4) - .012, z) for z in [i / 14 * 1.86 for i in range(15)]]
    o = bar(p, c, [(.052 if i % 4 != 2 else .062) - .008 * i / 14 for i in range(15)], 0x8a5a2b, WOOD, 9); p.paint(o, lambda v, m: mul(mix(0x5c3616, 0xa9713a, .5 + .5 * sin(math.atan2(m.y, m.x) * 3 + v.z * 9)), 1))
    for i, z in enumerate((.46, .74, 1.32)): a = i * 2.3 + 2; ball(p, cos(a) * .045, sin(a) * .045, z, .028, .028, .036, 0x7a4c22, WOOD, 7, 5); ball(p, cos(a) * .066, sin(a) * .066, z, .014, .014, .018, 0x4a2a12, WOOD, 6, 4)
    v = [(cos(t * 9) * .062, sin(t * 9) * .062, .10 + t * 1.55) for t in [i / 34 for i in range(35)] if t < .52]; bar(p, v, .011, 0x4f8a35, LEAF, 5)
    for i in range(3, len(v), 4): a = Vector((v[i][0], v[i][1], 0)).normalized(); o = ball(p, v[i][0] + a.x * .045, v[i][1] + a.y * .045, v[i][2] + .02, .045, .012, .030, (0x5fae3f, 0x4a9436)[i % 2], LEAF, 7, 4, R(math.atan2(a.y, a.x), "Z") @ R(-.4, "Y"))
    rev(p, [(.045, 1.555), (.066, 1.56), (.072, 1.59), (.066, 1.62), (.045, 1.625)], GOLD2, METAL, 14); rev(p, [(.05, -.0), (.062, .01), (.060, .09), (.05, .10)], GOLD3, METAL, 12)
    # the toadstool: stem, frill, gills, a cap with warts, and an opinion
    o = rev(p, [(.04, 1.62), (.080, 1.66), (.088, 1.73), (.075, 1.82), (.066, 1.90)], 0xeadcc0, SKIN, 14); p.grad(o, 0xf0e6d0, 0xcdb990, 1.66, 1.86)
    loft(p, [(0, 0, 1.845, .070, .070), (0, 0, 1.825, .125, .125), (0, 0, 1.805, .135, .135), (0, 0, 1.835, .068, .068)][::-1], 0xf2e8d2, SKIN, 20, None, None, lambda a, j: 1 + (.08 * cos(a * 10) if j in (1, 2) else 0))
    o = rev(p, [(.065, 1.900), (.15, 1.885), (.245, 1.880), (.262, 1.893)], 0xd9c49a, SKIN, 40, None, mod=lambda a, j: 1); p.paint(o, lambda v, m: mix(0xa98a5a, 0xf0dfb8, .5 + .5 * cos(math.atan2(v.y, v.x) * 20)))
    o = rev(p, [(.262, 1.893), (.272, 1.915), (.262, 1.955), (.225, 2.01), (.165, 2.062), (.085, 2.092), (0, 2.10)], 0xd8342f, WET, 24, None, sharp=None); p.grad(o, 0xb01c22, 0xee4a38, 1.89, 2.08)
    for i in range(12):
        a = i * 2.4 + 1; e = (.35, .75, 1.15)[i % 3]; q = Vector((cos(a) * sin(e) * .262, sin(a) * sin(e) * .262, 1.905 + cos(e) * .185)); d = Vector((cos(a) * sin(e), sin(a) * sin(e), cos(e) * 1.3)).to_track_quat("Z", "Y").to_matrix().to_4x4(); r = (.036, .028, .022, .040, .026)[i % 5]; ball(p, *q, r, r, r * .5, 0xf6efe0, SKIN, 8, 4, d)
    for s in (-1, 1): ball(p, s * .034, .078, 1.752, .017, .012, .022, 0x17141f, WET, 8, 5); ball(p, s * .034 - .005, .089, 1.760, .005, .004, .006, 0xffffff, WET, 5, 3); bar(p, [(s * .055, .068, 1.792), (s * .02, .085, 1.778)], .006, 0x8a6a40, SKIN, 4)
    bar(p, [(-.022, .083, 1.708), (0, .088, 1.716), (.022, .083, 1.708)], .006, 0x7a3a34, SKIN, 4)
    return p


# ------------------------------------------------------------------ Percy Premium
def percybag():
    p = P("percybag"); L0, L1, L2, ST = 0x5a3016, 0x9a5c2c, 0x7a4520, 0xf0d49a; LE = PLAST
    o = pad(p, .60, .165, .40, 0, 0, -.02, L1, LE, (8, 3, 6), 9); p.paint(o, lambda v, m: mul(mix(L0, 0xa4662f, .55 + .9 * v.z + .25 * noise(v, 3)), 1))
    bar(p, [(-.302, 0, .17), (-.302, 0, -.19), (-.28, 0, -.215), (.28, 0, -.215), (.302, 0, -.19), (.302, 0, .17)], .014, L0, LE, 5)   # piping
    for s in (-1, 1): bar(p, [(s * .285, .078, .13), (s * .285, .084, -.17), (s * .265, .083, -.195), (0, .087, -.20)], .009, L0, LE, 4)
    o = pad(p, .625, .035, .27, 0, .085, .07, L2, LE, (8, 1, 5), 8, None, None); p.grad(o, 0x74401c, 0xa8692f, -.06, .2)   # the flap
    pad(p, .625, .19, .04, 0, .008, .195, L2, LE, (8, 3, 1), 7)
    st = lambda a, b, n: [pad(p, .021, .008, .007, a[0] + (b[0] - a[0]) * (i + .5) / n, a[1], a[2] + (b[2] - a[2]) * (i + .5) / n, ST, CLOTH, (1, 1, 1), 5, R(-math.atan2(b[2] - a[2], b[0] - a[0]), "Y")) for i in range(n)]
    st((-.275, .1035, -.045), (.275, .1035, -.045), 15); st((-.288, .1035, -.03), (-.288, .1035, .17), 6); st((.288, .1035, -.03), (.288, .1035, .17), 6); st((-.25, .087, -.17), (.25, .087, -.17), 13)
    for s in (-1, 1):   # straps with buckles
        x = s * .175; pad(p, .062, .022, .37, x, .100, .02, 0xd89a20, LE, (2, 1, 6), 7); pad(p, .062, .19, .020, x, .008, .216, 0xd89a20, LE, (2, 3, 1), 7); ball(p, x, .100, -.175, .031, .011, .022, 0xd89a20, LE, 8, 4)
        for i in range(5): pad(p, .005, .006, .02, x - .023, .112, .155 - i * .05, 0xfbe3a0, CLOTH, (1, 1, 1), 5); pad(p, .005, .006, .02, x + .023, .112, .155 - i * .05, 0xfbe3a0, CLOTH, (1, 1, 1), 5)
        p.at(T(x, .118, -.055)); bar(p, [(-.045, 0, -.035), (.045, 0, -.035), (.045, 0, .035), (-.045, 0, .035)], .0095, GOLD2, METAL, 6, False, None, 1, True); bar(p, [(0, .006, .035), (0, .010, -.04)], .006, 0xfad868, METAL, 5); p.at(); [ball(p, x, .111, -.11 - i * .025, .005, .003, .005, 0x3a2008, LE, 5, 3) for i in range(2)]
    # the lock, corners, the handle
    p.at(T(0, .112, -.03)); pad(p, .10, .03, .11, 0, 0, 0, GOLD2, METAL, (3, 1, 3), 5); ring(p, 0, .015, .012, .022, .006, 0xfad868, METAL, 12, 5, R(PI / 2, "X")); ball(p, 0, .014, .013, .009, .005, .009, 0x2a1a0c, METAL, 7, 4); pad(p, .008, .006, .03, 0, .0145, -.008, 0x2a1a0c, METAL, (1, 1, 1), 5); p.at()
    for sx in (-1, 1):
        for z in (-.185, .185):
            for y in (-1, 1): ball(p, sx * .275, y * .060, z, .042, .036, .040, GOLD2, METAL, 9, 6); ball(p, sx * .262, y * .090, z - .012 * (1 if z > 0 else -1), .007, .005, .007, 0xfae08a, METAL, 5, 3)
    c = curve([(-.10, 0, .205), (-.098, 0, .255), (-.07, 0, .285), (0, 0, .292), (.07, 0, .285), (.098, 0, .255), (.10, 0, .205)], 2); bar(p, c, spin(c, lambda t: .013 + .011 * sin(PI * t)), 0x3f2110, LE, 8)
    for s in (-1, 1): ring(p, s * .10, 0, .218, .024, .008, GOLD2, METAL, 10, 5, R(PI / 2, "X"))
    # policies trying to escape, a claim denied, a bandage
    for i, (x, a, c) in enumerate(((-.05, .12, 0xf0ead8), (.05, -.10, 0xe6dcc0), (.0, .03, 0xf6f1e4))):
        p.at(T(x, -.035 - i * .012, .215) @ R(a, "Y")); pad(p, .22, .006, .11, 0, 0, .02, c, MATTE, (2, 1, 2), 9)
        for j in range(3): pad(p, .15 - .03 * (j % 2), .003, .006, 0, .004, .058 - j * .016, 0x5a6070, MATTE, (1, 1, 1), 6); pad(p, .15 - .03 * (j % 2), .003, .006, 0, -.004, .058 - j * .016, 0x5a6070, MATTE, (1, 1, 1), 6)
    p.at(T(0, -.086, .02)); pad(p, .30, .010, .20, 0, 0, 0, 0xf0e6cc, MATTE, (3, 1, 3), 9); m = T(0, -.008, .0) @ R(PI, "Z") @ R(.14, "Y"); text(p, "DENIED", .062, m, 0xc8202e, MATTE)
    for a, b in (((-.115, -.040), (.115, -.040)), ((.115, -.040), (.115, .045)), ((.115, .045), (-.115, .045)), ((-.115, .045), (-.115, -.040))): bar(p, [m @ Vector((a[0], 0, a[1])), m @ Vector((b[0], 0, b[1]))], .005, 0xc8202e, MATTE, 4)
    p.at(T(.309, .0, -.06) @ R(-PI / 2, "Z") @ R(.6, "Y")); pad(p, .13, .010, .045, 0, 0, 0, 0xe8a878, CLOTH, (4, 1, 2), 5); pad(p, .042, .012, .036, 0, .002, 0, 0xf4dcc0, CLOTH, (1, 1, 1), 6); p.at()
    return p


def percybrolly():   # the hand is at 0
    p = P("percybrolly"); Y1, B1 = 0xf2b61c, 0x2a55b8; top, low, rad = 1.66, 1.10, 1.15
    def at(g, u, t, off=0):
        a = (g + u) / 8 * TAU + PI / 8; h = sin(PI * u); r = rad * sin(t * 1.35) / sin(1.35) * (1 - .085 * h * t ** 2); z = low + (top - low) * (cos(t * 1.35) - cos(1.35)) / (1 - cos(1.35)) + .05 * h * t ** 2 - .035 * h * sin(PI * min(1, t)); return Vector((cos(a) * r, sin(a) * r, z + off))
    nu, nt = 5, 7
    for g in range(8):
        for off, back in ((0, False), (-.014, True)):
            fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nt) for i in range(nu)]; c = (Y1, B1)[g % 2]
            o = mesh(p, [at(g, i / nu, max(.02, j / nt), off) for j in range(nt + 1) for i in range(nu + 1)], fs if back else [tuple(reversed(f)) for f in fs], c, CLOTH, True, None, False)
            p.paint(o, lambda v, m, c=c, back=back, g=g: mul(c, (.62 if back else 1.0) * (.80 + .22 * abs(sin((math.atan2(v.y, v.x) - PI / 8) * 4)) + .05 * noise(v))))
        bar(p, [at(g, i / nu, 1, -.007) for i in range(nu + 1)], .012, (0xc88a10, 0x1c3f94)[g % 2], CLOTH, 5)
        bar(p, [at(g, 0, t, .004) for t in (.04, .2, .4, .6, .8, 1)], .009, 0xfaf0d8, CLOTH, 4)   # the seam
        bar(p, [at(g, 0, t, -.024) for t in (.04, .25, .5, .75, 1.0)], .010, 0xaeb6c2, METAL, 4); q = at(g, 0, 1, -.012); d = Vector((q.x, q.y, 0)).normalized(); ball(p, *(q + d * .02), .024, .024, .024, GOLD2, METAL, 7, 5)
        a = math.atan2(q.y, q.x); bar(p, [(cos(a) * .03, sin(a) * .03, 1.0), at(g, 0, .52, -.03)], .008, 0x8b94a2, METAL, 4)
    # an umbrella with a face on it, for morale; pole, runner, spike, hooked handle
    bar(p, [(0, 0, -.02), (0, 0, 1.64)], .017, 0x4a2c16, WOOD, 8); rev(p, [(.018, .955), (.036, .96), (.036, 1.03), (.026, 1.06), (.018, 1.065)], 0x33363d, PLAST, 10); rev(p, [(.017, 1.56), (.04, 1.57), (.04, 1.61), (.017, 1.63)], 0x33363d, PLAST, 10)
    rev(p, [(.085, 1.650), (.080, 1.668), (.035, 1.685), (.022, 1.72), (.017, 1.80), (0, 1.815)], GOLD2, METAL, 12)
    c = curve([(0, 0, .16), (0, 0, .02), (0, 0, -.10), (0, .025, -.17), (0, .085, -.20), (0, .145, -.17), (0, .165, -.10)], 3); o = bar(p, c, spin(c, lambda t: .030 - .004 * t), 0x8a4a1e, WOOD, 10); p.paint(o, lambda v, m: mix(0x5a2c10, 0xb06a30, .5 + .5 * sin(v.z * 60 + v.y * 40)))
    ball(p, 0, .165, -.092, .033, .033, .03, GOLD2, METAL, 9, 6); rev(p, [(.024, .15), (.037, .155), (.037, .19), (.02, .20)], GOLD2, METAL, 12)
    c = curve([(.0, .03, .17), (.03, .06, .08), (.05, .05, -.02), (.02, .05, -.05)], 2); bar(p, c, .006, 0xc8202e, CLOTH, 4)
    for i in range(5): a = i / 5 * TAU; bar(p, [(.02, .05, -.05), (.02 + cos(a) * .018, .05 + sin(a) * .018, -.12)], [.008, .006], 0xd8303e, CLOTH, 4)
    return p


# ------------------------------------------------------------------ Barkimedes
D0, D1c, D2, D3 = 0x2e1b10, 0x6a452a, 0x8f6440, 0xa97c52
MOSS0, MOSS1, MOSS2 = 0x34612a, 0x5a9440, 0x8abf55
def sm(a, b, v): t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t)


def plate(a, z, n=16, s=0):
    """Bark: 1 on a plate, 0 deep in a crack. n = plates round the trunk."""
    w = a * n / 2 + .9 * sin(z * 1.35 + s) + .45 * sin(z * 3.2 + a * 2 + s); c = min(1, abs(sin(w)) * 1.75); i = math.floor(w / PI) % n; h = min(1, abs(sin(z * 1.75 + i * 1.93 + .3 * sin(a * n))) * 5)
    return c ** .8 * (.55 + .45 * h)


def trunk(a, z):
    """-> radius, face 0..1 (carved wood), dark 0..1 (a hole), plate"""
    r = .80 + .06 * (3.7 - z) + .16 * max(0, 1.25 - z) ** 2 + (.42 * max(0, 1 - z / .95) ** 1.7) * max(0, .5 + .5 * cos(7 * (a - ROOT0))) ** 1.5
    x = cos(a) * .95; fr = sm(.0, .35, sin(a)); X = abs(x); g = lambda x0, z0, sx, sz: exp(-((X - x0) / sx) ** 2 - ((z - z0) / sz) ** 2)
    face = fr * sm(1.05, 1.35, z) * (1 - sm(3.2, 3.45, z)) * (1 - sm(.62, .85, X)); q = plate(a, z); d = .085 * (q - 1) * (1 - .72 * face); dark = 0
    if fr > 0:
        zb = 2.98 + .34 * (X - .15); brow = exp(-((z - zb) / (.115 if z < zb else .17)) ** 2) * (1 - sm(.62, .86, X)) * (1 - .55 * exp(-(X / .10) ** 2))
        zm = 1.61 - .55 * X * X; mo = 1 - sm(.75, 1.08, math.hypot(x / .46, (z - zm) / .155))
        d += fr * (.20 * brow - .20 * g(.37, 2.72, .23, .20) + .15 * g(.56, 2.26, .22, .22) + .17 * g(0, 2.62, .15, .32) + .13 * exp(-((z - zm + .235) / .085) ** 2) * (1 - sm(.35, .58, X)) + .10 * g(0, 1.16, .30, .15) - .06 * g(.30, 2.0, .10, .25) + .05 * exp(-((z - zm - .21) / .07) ** 2) * (1 - sm(.4, .6, X)) - .34 * mo)
        d += fr * .022 * face * (sin(z * 34 + 3 * X * X) if z > 3.02 else 0) * (1 - sm(.4, .7, X)); dark = mo * fr
    b = (a - OWL[0] + PI) % TAU - PI; h = 1 - sm(.80, 1.12, math.hypot(b * 1.0 / .27, (z - OWL[1]) / .30)); lip = exp(-((math.hypot(b / .27, (z - OWL[1]) / .30) - 1.22) / .22) ** 2)
    return r + d - .36 * h + .09 * lip, face, max(dark, h), q


ROOT0, OWL = .22, (.50, 1.42)
def on(a, z, off=0):
    """A frame on the trunk: +y out, z up."""
    r = trunk(a, z)[0] + off; return T(cos(a) * r, sin(a) * r, z) @ R(a - PI / 2, "Z")


def knotty(p, pts, r, seg=9, amp=.13, s=0, c0=D0, c1=D2, tip=False):
    """A branch or root: a bar with ridges of bark along it."""
    pts = [Vector(q) for q in pts]; n = len(pts); vs, fs, cols, sd = [], [], [], None
    for j, q in enumerate(pts):
        t = (pts[min(j + 1, n - 1)] - pts[max(j - 1, 0)]).normalized()
        if sd is None: sd = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized()
        sd = (sd - t * sd.dot(t)).normalized(); u = t.cross(sd); rr = r(j / (n - 1)) if callable(r) else r[j]
        for i in range(seg):
            a = i / seg * TAU; h = (1 if i % 2 else -1) * (.75 + .5 * sin(j * 1.7 + i * 2.1 + s)); f = 1 + amp * h; vs.append(q + (sd * cos(a) + u * sin(a)) * rr * f); cols.append(mix(c0, c1, .52 + .42 * h + .1 * sin(j * 2.3 + i)))
    for j in range(n - 1): fs += [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for i in range(seg)]
    fs += [tuple(reversed(range(seg))), tuple((n - 1) * seg + i for i in range(seg))]; me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); o = p.obj(me, c1, BARK, True); keep = {tuple(round(c, 4) for c in v.co): cols[i] for i, v in enumerate(me.vertices)}
    return p.paint(o, lambda v, m: keep.get(tuple(round(c, 4) for c in v), rgb(D1c)))


def toad(p, m, h, r, c0=0xb01c22, c1=0xee4a38, spots=5):
    k = p.M; p.M = k @ m; rev(p, [(r * .36, 0), (r * .30, h * .5), (r * .24, h)], 0xeadcc0, SKIN, 8); rev(p, [(r * .24, h), (r * .92, h - r * .10), (r, h + r * .02)], 0xd9c49a, SKIN, 14)
    o = rev(p, [(r, h + r * .02), (r * .94, h + r * .30), (r * .62, h + r * .60), (r * .28, h + r * .73), (0, h + r * .76)], c1, WET, 14, None, sharp=None); z0 = (p.M @ Vector((0, 0, h))).z; p.grad(o, c0, c1, z0, z0 + r * .7)
    for i in range(spots): a = i * 2.4 + .6; e = .55 + .35 * (i % 2); ball(p, cos(a) * sin(e) * r * .92, sin(a) * sin(e) * r * .92, h + cos(e) * r * .74, r * .15, r * .15, r * .09, 0xf6efe0, SKIN, 6, 3, R(a, "Z") @ R(e, "Y"))
    p.M = k


def oakbody():
    p = P("oakbody"); na = 132; an = []
    for i in range(na): t = i / na * TAU; an.append(t - .30 * sin(t - PI / 2 + PI) * -1 if False else t + .32 * cos(t))   # closer together at the front
    zs = [-.05, .06, .16, .27, .38, .5, .63, .76, .9, 1.03, 1.14, 1.24, 1.32] + [1.38 + i * .043 for i in range(44)] + [3.32, 3.4, 3.5, 3.6, 3.7]
    info = {}; vs = []
    for z in zs:
        for a in an: r, f, d, q = trunk(a, z); v = (cos(a) * r, sin(a) * r, z); info[len(vs)] = (a, f, d, q); vs.append(v)
    n = len(zs); fs = [(j * na + i, j * na + (i + 1) % na, (j + 1) * na + (i + 1) % na, (j + 1) * na + i) for j in range(n - 1) for i in range(na)]; vs.append((0, 0, 3.82)); fs += [((n - 1) * na + i, (n - 1) * na + (i + 1) % na, n * na) for i in range(na)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); o = p.obj(me, D1c, BARK, True); cols = {}
    for i, v in enumerate(vs[:-1]):
        a, f, d, q = info[i]; V = Vector(v); c = mix(D0, mix(D1c, D2, .5 + .5 * noise(V, 1)), sm(.1, .85, q)); w = mix(D1c, D3, .62 + .22 * sin(v[2] * 21 + 4 * noise(V * .4)) + .25 * (q - .6)); c = mix(c, w, f * .8)
        ms = sm(.25, .75, .55 * noise(V * .55, 5) + .75 * max(0, 1 - v[2] / 1.1) + (.35 if sin(a) < -.2 else 0)) * (1 - f) * sm(.35, .7, q); c = mix(c, mix(MOSS0, MOSS1, .5 + .5 * noise(V, 7)), ms * .85); c = mix(c, 0x1c0f0a, d); cols[tuple(round(x, 4) for x in me.vertices[i].co)] = c
    p.paint(o, lambda v, m: cols.get(tuple(round(x, 4) for x in v), rgb(D1c)))
    # roots like feet with toes
    for i in range(7):
        a = ROOT0 + i / 7 * TAU; L = 2.15 + .25 * sin(i * 2.7); b = .30 * sin(i * 1.9); d = lambda q, z: (cos(a + b * (q - 1)) * q, sin(a + b * (q - 1)) * q, z)
        c = curve([d(.62, .98), d(1.02, .60), d(1.32, .36), d(1.58, .24 + .05 * sin(i)), d(1.88, .15), d(L, .02)], 2); knotty(p, c, lambda t: .05 + .27 * min(1, .45 + t * 2.6) * (1 - t) ** .75 + .025 * sin(t * 14 + i), 10, .11, i)
        for s in (-1, 1): e = a + b * .7; q = d(1.62, .17); knotty(p, curve([q, (q[0] + cos(e + s * .7) * .26, q[1] + sin(e + s * .7) * .26, .13), (q[0] + cos(e + s * .55) * .55, q[1] + sin(e + s * .55) * .55, .0)], 2), lambda t: .13 * (1 - t) + .03, 7, .10, i + s)
        if i % 2 == 0: q = d(1.35, .60); [ball(p, q[0] + .12 * cos(j * 2.4), q[1] + .12 * sin(j * 2.4), .56 - .03 * j, .16, .16, .06, (MOSS0, MOSS1)[j % 2], LEAF, 8, 4) for j in range(3)]
    # eyes: amber, heavy lids of wood
    for s in (-1, 1):
        peep(p, s * .365, .84, 2.72, .235, 0xd8961c, 0x9a6c45, 30, 38, (-s * .12, -.06), s * .26, 18, s * -.18, None, 0xf0e4c0, .34)
        for j in range(3): r = .29 + j * .05; bar(p, [(s * (.365 + cos(t) * r), .93 - .05 * j - .20 * abs(cos(t)) ** 2 - (.10 if cos(t) > 0 else 0) * cos(t), 2.70 + sin(t) * r * .86) for t in [PI + .45 + i * .37 for i in range(7)]], [.006, .020, .026, .028, .026, .020, .006], (0x9a6e47, 0x7d5535, 0x8f6440)[j], BARK, 5)
        # moss brows: thick, low in the middle
        for i in range(22):
            t = (i % 11) / 10; row = i // 11; x = .07 + .66 * t; z = 3.03 + .22 * t - .42 * max(0, t - .55) + .10 * row; y = 1.09 - .30 * t * t - .03 * row
            tuft(p, (s * x, y - .06, z), (s * (.25 + .9 * t), .8, .5 - .55 * t), .27 + .07 * sin(i * 2.7), .085, (MOSS0, 0x3f7430)[row], (MOSS1, MOSS2)[row], LEAF, .75, 5)
    # the nose: a stub of a branch that broke off long ago
    c = curve([(0, .84, 2.72), (0, 1.02, 2.58), (.01, 1.20, 2.42), (.0, 1.29, 2.28)], 2); knotty(p, c, [.12, .145, .165, .19, .205, .20, .15], 14, .06, 3, 0x5a3a24, 0xa97a50)
    for s in (-1, 1): ball(p, s * .15, 1.12, 2.25, .10, .12, .085, 0x94663f, BARK, 10, 6); ball(p, s * .075, 1.27, 2.155, .040, .035, .025, 0x24140c, BARK, 7, 4)
    ring(p, .0, 1.375, 2.33, .075, .018, 0x7a5030, BARK, 12, 5, R(PI / 2 - .5, "X")); ring(p, 0, 1.385, 2.335, .035, .014, 0x7a5030, BARK, 10, 5, R(PI / 2 - .5, "X"))
    # mouth: teeth like pegs
    for x, w, h in ((-.21, .115, .13), (-.075, .12, .17), (.12, .12, .12), (.25, .09, .10)): pad(p, w, .10, h, x, .87 - x * x * .6, 1.745 - x * x * .55 - h * .35, 0xe4cf9c, WOOD, (2, 1, 2), 5, R(x * .4, "Y"))
    ball(p, .02, .72, 1.51, .24, .12, .055, 0xa8524a, WET, 10, 5)
    # the moustache of moss: from under the nose out and down, two layers
    for s in (-1, 1):
        for i in range(26):
            row, t = i // 13, (i % 13) / 12; x = .03 + .60 * t; z = 2.17 - .08 * t ** 2 - .06 * row; y = 1.12 - .30 * t * t + .03 * row; l = .20 + .30 * t ** 1.4 + .05 * sin(i * 2.9)
            tuft(p, (s * x, y - .05, z), (s * (.45 + .75 * t), .42 - .1 * t, -.40 + .40 * t), l, .078, (MOSS0, 0x43793a)[row], (MOSS1, MOSS2)[row], LEAF, .55, 5, 4)
    # the owl who rents a room
    p.at(on(*OWL, -.22)); m0 = p.M; o = ball(p, 0, .02, -.03, .185, .15, .23, 0x8a6a4c, FUR, 14, 9); p.paint(o, lambda v, m: mix(0x6e5038, 0xb8946a, .5 + .5 * sin(v.z * 60) * sin(math.atan2(v.y, v.x) * 22)))
    for s in (-1, 1):
        ball(p, s * .078, .125, .065, .088, .035, .092, 0xe4d2ae, FUR, 11, 5); peep(p, s * .076, .135, .065, .052, 0xf0a81e, 0xa9845c, (8, 60)[s > 0], (40, 70)[s > 0], (0, 0), s * .1, 10, 0, None, 0xf6ecd0, .40); bar(p, [(s * .02, .14, .135), (s * .09, .13, .175), (s * .16, .07, .235)], [.022, .026, 0], 0x6a4c34, FUR, 5)
    bar(p, [(0, .15, .045), (0, .20, .015), (0, .185, -.03)], [.022, .020, 0], 0xf0a030, PLAST, 6); [ball(p, x, .150, z, .020, .010, .016, 0xcfae80, FUR, 6, 3) for x, z in ((-.05, -.09), (.0, -.10), (.05, -.09), (-.026, -.125), (.026, -.125))]
    p.at(m0 @ T(0, .24, -.27)); [bar(p, [(x - .02, -.05, .0), (x, .05, .02), (x + .01, .10, -.04)], [.012, .013, .007], 0xf0a030, PLAST, 5) for x in (-.09, -.06, -.03, .03, .06, .09)]
    # brackets of fungus on the other side, toadstools on a root, a plaster where an axe has been
    for a, z, r in ((2.66, 1.02, .30), (2.48, 1.32, .24), (2.74, 1.58, .19)):
        p.at(on(a, z, -.06)); o = loft(p, [(0, 0, -.045, r * .6, r * .55), (0, 0, -.02, r, r * .95), (0, 0, .02, r * .98, r * .93), (0, 0, .06, r * .7, r * .66), (0, 0, .085, 0, 0)], 0xe08a3c, SKIN, 18, None, None); b = p.M.translation.copy(); p.paint(o, lambda v, m, b=b, r=r: mix(0xf4dfb0, 0xc85a24, .5 + .5 * cos(((v - b).length / r) * 11)) if m.z > -.1 else rgb(0xeedcb4))
    p.at(); 
    for x, y, h, r, yw in ((.62, 1.32, .26, .15, .2), (.82, 1.20, .17, .10, -.3), (.47, 1.46, .13, .085, .4)): toad(p, T(x, y, .22) @ R(yw * .5, "Y") @ R(-.12, "X"), h, r)
    p.at(on(2.02, .98, .02) @ R(.5, "Y")); pad(p, .42, .035, .14, 0, 0, 0, 0xe6a878, CLOTH, (6, 1, 2), 4); pad(p, .14, .04, .115, 0, .006, 0, 0xf6e4cc, CLOTH, (2, 1, 2), 6); [ball(p, x, .018, z, .008, .004, .008, 0xb87850, CLOTH, 5, 3) for s in (-1, 1) for x, z in ((s * .11, .03), (s * .11, -.03), (s * .15, 0), (s * .18, .03), (s * .18, -.03))]
    p.at(); return p


def leafy(p, m, l, col, k, seg=0):
    """An oak leaf: lobes, folded along its rib, lying along +z, both sides."""
    q = [(0, .05), (.10, .16), (.20, .22), (.13, .32), (.28, .42), (.17, .52), (.30, .64), (.17, .74), (.17, .88), (0, 1)]
    vs = [(0, .06 * sin(z * PI), z) for z in (.02, .22, .42, .64, .82, 1)]; nr = len(vs); side = {}
    for s in (-1, 1): side[s] = len(vs); vs += [(s * x, .06 * sin(z * PI) + x * .32, z) for x, z in q[1:-1]]
    fs = []
    near = [0, 1, 1, 2, 3, 3, 4, 4]
    for s in (-1, 1):
        b = side[s]; prev = 0
        for i in range(8):
            c = near[i]
            if c != prev: fs.append((prev, b + i - 1, c)); prev = c
            if i < 7: fs.append((c, b + i, b + i + 1))
        fs.append((4, b + 7, 5)); fs.append((0, b, 1)) if False else None
    vs2 = [Vector(v) * l for v in vs]; n = len(vs2); full = [f for f in fs if f] ; me_f = full + [tuple(n + i for i in reversed(f)) for f in full]
    o = mesh(p, vs2 + [v - Vector((0, l * .012, 0)) for v in vs2], me_f, col, k, True, m, False); b = (p.M @ m).translation.copy(); c1, c2 = mul(col, .92 if k == PAINT else .74), mul(col, 1.12); return p.paint(o, lambda v, _: mix(c1, c2, (v - b).length / l * 1.1))


def oakarm():   # the shoulder at 0, hanging down; +x is outward, +y the front
    p = P("oakarm"); c = curve([(-.06, -.02, .22), (.0, 0, -.10), (.07, -.05, -.85), (.02, -.03, -1.55), (-.02, .02, -2.05), (.0, .20, -2.65), (.02, .46, -3.32)], 4)
    def rad(t): return .36 - .20 * min(1, t / .5) + .10 * exp(-((t - .60) / .055) ** 2) - .045 * max(0, t - .6) / .4 + .035 * sin(t * 19) + (.05 * sm(.88, 1, t))
    knotty(p, c, rad, 14, .13, 1)
    for x, y, z, r in ((.17, .10, -.55, .11), (-.12, .14, -1.35, .09), (.10, -.12, -2.35, .08)):   # knots
        d = Vector((x, y, 0)).normalized(); m = T(x * 1.05, y * 1.15, z) @ d.to_track_quat("Y", "Z").to_matrix().to_4x4(); ring(p, 0, .03, 0, r, r * .32, 0x7d5535, BARK, 10, 5, m @ R(PI / 2, "X"), 1, 1); ball(p, 0, 0, 0, r * .8, r * .35, r * .8, 0x3a2214, BARK, 9, 5, m)
    for i in range(9): a = i * .7 - 1; tuft(p, (.05 + .24 * cos(a), .22 * sin(a), .10 - .03 * (i % 3)), (cos(a), sin(a), .1), .28, .10, MOSS0, (MOSS1, MOSS2)[i % 2], LEAF, .9, 5)   # moss on the shoulder
    for i in range(5): tuft(p, (-.02 + .05 * (i - 2), .02 - .05 * abs(i - 2), -2.16), (.3 * (i - 2), -.6, -.6), .24, .06, MOSS0, MOSS1, LEAF, .5, 5)
    # the side twig that carries the leaves
    c = curve([(.10, -.02, -1.62), (.30, .0, -1.50), (.50, .02, -1.28), (.58, .05, -1.05)], 2); knotty(p, c, lambda t: .085 * (1 - t) + .02, 7, .10); knotty(p, [(.38, .01, -1.42), (.56, -.05, -1.44), (.72, -.06, -1.36)], [.04, .03, .015], 6, .1)
    # a hand: palm, four fingers with knuckles, a thumb
    ball(p, .02, .50, -3.38, .21, .15, .19, 0x7a5233, BARK, 11, 7, R(-.3, "X"))
    for i in range(4): u = i - 1.5; l = .62 - .07 * abs(u); q = [(.02 + u * .095, .50, -3.42), (.02 + u * .17, .60, -3.42 - l * .42), (.02 + u * .19 + .02 * sin(i * 3), .60, -3.42 - l * .75), (.02 + u * .17, .50, -3.42 - l * 1.08)]; knotty(p, curve(q, 3), [.075, .070, .064, .074, .060, .052, .060, .042, .028, .008], 7, .10, i, 0x3a2416, 0x8a5f3b)
    q = curve([(-.10, .52, -3.34), (-.27, .60, -3.44), (-.31, .66, -3.62), (-.25, .66, -3.76)], 3); knotty(p, q, [.075, .072, .064, .070, .055, .048, .052, .036, .022, .008], 7, .10, 5, 0x3a2416, 0x8a5f3b)
    leafy(p, T(.34, .62, -3.62) @ R(1.2, "Y") @ R(.3, "X"), .20, 0x5fa23f, LEAF)
    return p


def oakleaf():   # leaves on the side twig, dyed by the season; acorns
    p = P("oakleaf"); rnd = random.Random(5); c = Vector((.56, .02, -1.22))
    for i in range(17):
        a, e = i * 2.4, -.5 + 1.9 * ((i * 7) % 17) / 17; d = Vector((cos(a) * cos(e) + .25, sin(a) * cos(e), sin(e) + .1)).normalized(); b = c + Vector((.10 * sin(i), .06 * cos(i * 2), .14 * sin(i * 1.7))) + d * .03
        m = T(*b) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4() @ R(rnd.uniform(-1, 1), "Z"); leafy(p, m, .34 + .07 * sin(i * 3), mul(0xe2e2e2, .82 + .18 * sin(i * 1.3)), PAINT)
    for x, y, z in ((.47, .14, -1.42), (.58, .17, -1.45), (.70, .08, -1.46)):
        bar(p, [(x, y - .02, z + .14), (x, y, z + .05)], .010, 0x6a452a, BARK, 4); rev(p, [(0, -.105), (.028, -.09), (.055, -.03), (.055, .015)], 0xc98a3c, WET, 10, T(x, y, z)); ball(p, x, y, z + .02, .066, .066, .042, 0x7a5230, BARK, 10, 5)
    return p


def oaktwigs():   # winter: bare branches, snow, and one who stayed
    p = P("oaktwigs"); rnd = random.Random(11); snow = lambda v, m: mix(0xb9cbe0, 0xeef3f8, .4 + .6 * m.z)
    def snowon(c, r, a, b):
        q = [v + Vector((0, 0, r(i / (len(c) - 1)) * .75)) for i, v in enumerate(c)][a:b]; p.paint(bar(p, q, [.35 * r(.3) if j in (0, len(q) - 1) else max(.04, r((a + j) / (len(c) - 1)) * .85) for j in range(len(q))], 0xeef3f8, MATTE, 7, True, None, .75), snow)
    def grow(a0, yaw, tilt, L, r0, lev, s):
        a0 = Vector(a0); d = Vector((cos(yaw) * sin(tilt), sin(yaw) * sin(tilt), cos(tilt))); side = Vector((-sin(yaw), cos(yaw), 0)); n = (4, 3, 2)[lev]
        q = [a0, a0 + d * L * .36 + side * L * .05 * (s % 3 - 1), a0 + d * L * .68 - side * L * .04 * (s % 3 - 1) + Vector((0, 0, .06 * L)), a0 + d * L + Vector((0, 0, .16 * L))]; c = curve(q, n); f = lambda t: r0 * (1 - t) ** .85 + (.022 if lev else .03); knotty(p, c, f, (10, 7, 5)[lev], .11, s + lev)
        if lev < 2 and tilt > .5: snowon(c, f, len(c) // 4, len(c) * 3 // 4)
        if lev < 2:
            for j, t in enumerate((.42, .66, .88)[: 3 if lev == 0 else 2]): i = int(t * (len(c) - 1)); sg = 1 if (j + s) % 2 else -1; grow(c[i], yaw + sg * (.50 + .25 * rnd.random()), min(1.25, tilt + .28 * sg), L * (.50, .42)[lev] * (1 - .12 * j), f(t) * .72, lev + 1, s + j + 1)
    for i in range(6): a = i / 6 * TAU; grow((cos(a) * .42, sin(a) * .42, 3.45), a, (.82, .50, .88, .60, .80, .55)[i], (2.6, 3.0, 2.5, 3.1, 2.7, 3.0)[i], .24, 0, i)
    o = loft(p, [(0, 0, 3.58, .80, .80), (0, 0, 3.66, .92, .90), (0, 0, 3.78, .84, .82), (0, 0, 3.90, .52, .50), (0, 0, 3.96, 0, 0)], 0xeef3f8, MATTE, 22, None, None, lambda a, j: 1 + .07 * sin(a * 5 + j) + .04 * sin(a * 9)); p.paint(o, snow)
    for i in range(9): a = PI / 2 + (i - 4) * .30; h = (.20, .34, .16, .28, .22, .38, .18, .30, .2)[i]; bar(p, [(cos(a) * .86, sin(a) * .85, 3.68), (cos(a) * .87, sin(a) * .86, 3.68 - h)], [.035, 0], 0xc6e2f2, GLASS, 6)   # icicles over his forehead
    # a nest with a robin in a scarf
    N = Vector((.02, .60, 4.02)); p.at(T(*N) @ Matrix.Scale(1.35, 4)); o = loft(p, [(0, 0, -.12, .10, .10), (0, 0, -.06, .20, .20), (0, 0, .04, .25, .25), (0, 0, .07, .23, .23), (0, 0, .03, .17, .17), (0, 0, -.02, 0, 0)], 0x8a6238, WOOD, 16); p.paint(o, lambda v, m: mix(0x5c3d20, 0xb08850, .5 + .5 * sin(v.z * 90 + math.atan2(v.y - N.y, v.x - N.x) * 5)))
    for i in range(16): a = i * 2.4; z = -.04 + .10 * ((i * 5) % 16) / 16; bar(p, [(cos(a + t) * .245, sin(a + t) * .245, z + t * .05) for t in (-.5, -.15, .2, .62)], .009, (0xc09a5c, 0x6a4826, 0x9a7440)[i % 3], WOOD, 4)
    p.at(p.M @ T(0, .0, .10) @ Matrix.Scale(1.15, 4)); ball(p, 0, -.01, .02, .10, .12, .10, 0x7a5a40, FUR, 12, 8); ball(p, 0, .055, .025, .078, .07, .085, 0xe0602a, FUR, 11, 7); ball(p, 0, .035, .135, .073, .072, .068, 0x7a5a40, FUR, 12, 8); ball(p, 0, .070, .120, .055, .045, .048, 0xe0602a, FUR, 10, 6); ring(p, 0, .03, .085, .070, .024, 0x2f8ac8, CLOTH, 14, 6, R(.2, "X")); bar(p, [(.04, .09, .08), (.06, .125, .03), (.055, .13, -.03)], [.022, .024, .024], 0x2f8ac8, CLOTH, 6, True, None, .5)
    for s in (-1, 1): ball(p, s * .040, .092, .155, .014, .010, .016, 0x15121a, WET, 7, 5); ball(p, s * .037, .101, .161, .004, .003, .004, 0xffffff, WET, 4, 3); ball(p, s * .10, -.02, .025, .022, .085, .055, 0x5f4430, FUR, 8, 5, R(.2, "X"))
    bar(p, [(0, .10, .135), (0, .142, .128)], [.013, 0], 0xf0b030, PLAST, 5); bar(p, [(0, -.10, .03), (0, -.22, .09)], [.035, .022], 0x5f4430, FUR, 5, True, None, .4); o = ball(p, 0, .02, .20, .055, .055, .022, 0xeef3f8, MATTE, 10, 4)
    p.at(); return p


# ------------------------------------------------------------------ the fairies
def fairy(i):
    def make():
        p = P("fairy%d" % i); SK, SK2 = ((0xf0bc96, 0xe39a78), (0xc98a5e, 0xa9693f), (0xf4c8a4, 0xe8a07c))[i]; H0, H1 = ((0xd98e12, 0xfad25a), (0x5a2590, 0xa866dc), (0xb83a0a, 0xf07422))[i]; C0, C1, C2 = ((0xc82f86, 0xf37ec0, 0x6fbf4c), (0x2c7fc0, 0x7fd0f2, 0x4fae8a), (0xd98a08, 0xf8d23c, 0x7fbf3c))[i]
        hz = .655; r = .168
        # legs, striped socks, slippers with a leaf
        for s in (-1, 1):
            k = (s * .058, (.0, .02, -.0)[i] * s); bar(p, [(s * .05, 0, .24), (k[0], k[1] + .008, .14), (k[0], k[1], .055)], [.034, .027, .024], SK, SKIN, 8)
            for j in range(2): ring(p, k[0], k[1] + .004, .085 + j * .026, .025, .009, (C1, 0xf4ede0)[j], CLOTH, 9, 5)
            o = ball(p, k[0], k[1] + .025, .030, .036, .060, .030, C0, CLOTH, 10, 6); c = curve([(k[0], k[1] + .06, .035), (k[0], k[1] + .095, .045), (k[0], k[1] + .095, .075)], 2); bar(p, c, [.022, .018, .014, .010, .006], C0, CLOTH, 6); ball(p, k[0], k[1] + .092, .082, .013, .013, .013, 0xf4d060, WET, 7, 5)
        # the dress: two rings of petals, a bodice, a leaf collar
        def petal(a, L, w, z0, r0, lift, c0, c1, tip):
            nl, vs = 6, []
            for q in range(nl + 1):
                t = q / nl; ww = w * (sin(PI * (.16 + .80 * t)) ** .8 if tip == 0 else sin(PI * (.20 + .795 * t) ** (1, 1, 1.25)[tip]) ** .75); rr = r0 + L * lift * sin(t * 1.45) + (.022 * sm(.7, 1, t)); z = z0 - L * (t - .06 * t * t) * .94
                for u in (-1, -.5, 0, .5, 1): e = a + u * ww / max(.07, rr); rr2 = rr - .010 * u * u + (.006 if u == 0 else 0); vs.append(Vector((cos(e) * rr2, sin(e) * rr2, z + .012 * abs(u) * t)))
            fs = [(q * 5 + u, q * 5 + u + 1, q * 5 + u + 6, q * 5 + u + 5) for q in range(nl) for u in range(4)]; n = len(vs); inn = [Vector((v.x * .965, v.y * .965, v.z - .002)) for v in vs]
            o = mesh(p, vs + inn, [tuple(reversed(f)) for f in fs] + [tuple(n + e for e in f) for f in fs], c0, CLOTH, True, None, False); p.paint(o, lambda v, m: mul(mix(c0, c1, (z0 - v.z) / L), 1.0))
        np_ = (8, 7, 9)[i]
        for q in range(np_): petal((q + .5) / np_ * TAU, .275, .082, .425, .065, .62, C0, mix(C0, C1, .55), i)
        for q in range(np_): petal(q / np_ * TAU + .01, .215, .078, .435, .060, .66, mix(C0, C1, .45), mix(C1, 0xffffff, .12), i)
        o = loft(p, [(0, 0, .40, .066, .060), (0, .004, .435, .074, .068), (0, .006, .475, .078, .070), (0, 0, .505, .062, .052), (0, 0, .52, .036, .034)], C0, CLOTH, 14); p.grad(o, C0, C1, .40, .52); ring(p, 0, 0, .425, .072, .011, C2, LEAF, 14, 5, None, 1, .93)
        for q in range(7): a = q / 7 * TAU + .2; o = ball(p, cos(a) * .056, sin(a) * .050, .503, .036, .021, .008, C2, LEAF, 7, 4, R(a, "Z") @ R(.55, "Y"))
        bar(p, [(0, 0, .49), (0, 0, .55)], .030, SK, SKIN, 8)
        # arms: the wand, and attitude (a hip, a wave, a peace sign)
        def hand(b, d, wave):
            b, d = Vector(b), Vector(d).normalized(); ball(p, *b, .027, .023, .030, SK, SKIN, 9, 6); sd = d.cross(Vector((0, 1, 0))).normalized()
            for q in range(3): e = b + sd * (q - 1) * .015 + d * .018; bar(p, [e, e + (d + sd * (q - 1) * .35).normalized() * .032], [.0105, .008], SK, SKIN, 6)
            bar(p, [b - sd * .018, b - sd * .038 + d * .018], [.011, .008], SK, SKIN, 6)
        def sleeve(x): o = ball(p, x, 0, .492, .043, .040, .038, C1, CLOTH, 11, 7); p.grad(o, C0, C1, .46, .52)
        sleeve(.080); sleeve(-.080)
        c = curve([(.085, 0, .487), (.19, .0, .455), (.255, .03, .52), (.325, .05, .575)], 2); bar(p, c, spin(c, lambda t: .024 - .005 * t), SK, SKIN, 8); ball(p, .337, .05, .588, .030, .028, .030, SK, SKIN, 9, 6)
        for q in range(3): z = .572 + q * .015; bar(p, [(.34 + cos(a) * .021, .05 + sin(a) * .021, z) for a in (PI, PI * .7, PI * .4, PI * .1, -.3)], .0095, SK, SKIN, 5)
        bar(p, [(.352, .05, .44), (.34, .05, .60), (.336, .05, .80)], [.010, .009, .007], (0xf4e6ee, 0x6a4a9a, 0x8a5a30)[i], WOOD, 6); ball(p, .352, .05, .436, .015, .015, .015, GOLD2, METAL, 7, 5)
        s5 = [((.076 if q % 2 == 0 else .038) * sin(q / 10 * TAU), (.076 if q % 2 == 0 else .038) * cos(q / 10 * TAU)) for q in range(10)]   # a puffy star
        vs = [(x, 0, z) for x, z in s5] + [(0, .028, 0), (0, -.028, 0)]; mesh(p, vs, [(q, 10, (q + 1) % 10) for q in range(10)] + [((q + 1) % 10, 11, q) for q in range(10)], GOLD2, WET, False, T(.335, .05, .845) @ R(.15, "Y")); 
        c = curve([(.337, .05, .775), (.36, .08, .74), (.35, .09, .69), (.375, .10, .645)], 2); bar(p, c, .007, C1, CLOTH, 4); c = curve([(.337, .05, .775), (.31, .08, .745), (.315, .10, .70)], 2); bar(p, c, .007, C0, CLOTH, 4)
        if i == 0: c = curve([(-.085, 0, .487), (-.20, -.015, .45), (-.185, .02, .39), (-.10, .055, .405)], 2); h = (-.095, .055, .405), (1, .2, -.2)
        elif i == 1: c = curve([(-.085, 0, .487), (-.19, .0, .44), (-.27, .03, .50), (-.30, .05, .575)], 2); h = (-.305, .052, .60), (-.15, 0, 1)
        else: c = curve([(-.085, 0, .487), (-.19, .01, .50), (-.27, .02, .56), (-.335, .03, .62)], 2); h = (-.35, .032, .64), (-.6, 0, 1)
        bar(p, c, spin(c, lambda t: .024 - .005 * t), SK, SKIN, 8); hand(*h, i)
        # the head, a little turned
        p.at(T(0, .012, hz) @ R((.0, .10, -.08)[i], "Y") @ Matrix.Scale(1.0, 4)); m0 = p.M
        o = loft(p, [(0, 0, -.150, 0, 0), (0, .012, -.142, .055, .055), (0, .012, -.115, .108, .105), (0, .008, -.065, .152, .143), (0, 0, 0, .168, .156), (0, 0, .06, .160, .150), (0, 0, .115, .118, .112), (0, 0, .150, 0, 0)], SK, SKIN, 20, None, None); p.paint(o, lambda v, m: mix(SK, SK2, .15 + .1 * noise(v * 3)))
        for s in (-1, 1): ball(p, s * .104, .098, -.048, .042, .028, .034, mix(SK, 0xf0605c, .30), SKIN, 10, 6); o = bar(p, curve([(s * .150, .0, -.02), (s * .198, -.01, .012), (s * .232, -.02, .058)], 2), [.030, .036, .032, .020, 0], SK, SKIN, 7, True, None, .55); ball(p, s * .185, .008, .004, .018, .010, .022, SK2, SKIN, 6, 4)
        ball(p, 0, .165, -.022, .020, .020, .017, mix(SK, 0xf0706a, .35), SKIN, 9, 6)
        up = ((40, 40), (18, 52), (52, 46))[i]; ir = (0x3f9fd0, 0x4fb06a, 0x8a5a20)[i]; lk = ((-.12, 0), (.14, .05), (.0, -.05))[i]
        for s in (-1, 1): peep(p, s * .064, .108, .024, .054, ir, mix(SK, SK2, .2), up[s > 0], 58, lk, s * .08, 12, -s * .28, 0x3a2030, 0xf6f2ea, .40)
        for s in (-1, 1): z = .102 + ((0, .006), (-.014, .012), (.004, .0))[i][s > 0]; bar(p, [(s * .034, .150, z + .008), (s * .066, .146, z + .016), (s * .100, .124, z - .004)], [.003, .0065, .002], H0, FUR, 5)
        if i == 0:   # a smirk, up on one side
            bar(p, curve([(-.050, .147, -.058), (-.018, .157, -.074), (.024, .157, -.074), (.066, .136, -.042)], 3), [.003, .0045, .0055, .006, .006, .006, .0055, .005, .004, .003], 0x9a3a40, WET, 5); ball(p, .068, .131, -.041, .009, .007, .009, SK2, SKIN, 6, 4)
        else:   # a big grin, a gap; the last one sticks her tongue out
            g = [(-.058, -.056), (-.030, -.066), (0, -.069), (.030, -.066), (.058, -.056), (.046, -.088), (.024, -.106), (0, -.111), (-.024, -.106), (-.046, -.088)]; y = lambda x, z: .1575 - x * x * 2.1 - max(0, -.05 - z) * .30
            mesh(p, [(x, y(x, z) + .004, z) for x, z in g] + [(0, y(0, -.085) + .005, -.085)], [(10, (q + 1) % 10, q) for q in range(10)], 0x5a1822, WET, True)
            for x in ((-.026, .012) if i == 1 else (-.034, -.012, .012, .034)): pad(p, .019, .008, .018, x, y(x, -.072) + .006, -.075 + abs(x) * .12, 0xfaf4e8, WET, (1, 1, 1), 5)
            ball(p, 0, y(0, -.1) + (.004, .004, .012)[i], (-.100, -.100, -.108)[i], .026, (.006, .006, .014)[i], (.012, .012, .024)[i], 0xe8606c, WET, 9, 5); bar(p, [(x, y(x, z) + .005, z) for x, z in g[5:] + g[:1]] if False else [(g[q % 10][0], y(*g[q % 10]) + .004, g[q % 10][1]) for q in range(10)], .0045, mix(SK2, 0xb04040, .5), SKIN, 4, False, None, 1, True)
        for s in (-1, 1): [ball(p, s * x, y_, z, .0055, .003, .005, mix(SK2, 0x9a4a20, .35), WET, 5, 3) for x, y_, z in ((.085, .141, -.022), (.102, .128, -.030), (.095, .131, -.008))]
        # hair
        def cap(n=16, low=(-.03, .06), amp=.05, k=1.0):   # a skullcap, higher over the face
            vs, fs = [], []; m = 6
            for j in range(m + 1):
                for q in range(n):
                    a = q / n * TAU; f = .5 + .5 * sin(a); lo = low[0] + (low[1] - low[0]) * f ** 1.4; e0 = math.acos(max(-1, min(1, lo / .172))); e = e0 * (1 - j / m); g = 1 + amp * (q % 2) * (j < m); vs.append((cos(a) * sin(e) * .186 * g * k, -.006 + sin(a) * sin(e) * .176 * g * k, cos(e) * .182 * k))
            fs = [(j * n + q, j * n + (q + 1) % n, (j + 1) * n + (q + 1) % n, (j + 1) * n + q) for j in range(m) for q in range(n)]; o = mesh(p, vs, fs, H0, FUR, True, None, False); w = p.M.inverted(); p.paint(o, lambda v, _: mix(H0, H1, .35 + .35 * sin(math.atan2((w @ v).y, (w @ v).x) * n / 2) + (w @ v).z * 1.8))
        def lock(q, r0, n=2, k=.75, seg=7): c = curve(q, n); o = bar(p, c, spin(c, lambda t: r0 * (.55 + 1.5 * t * (1 - t) + .45 * (1 - t)) * (1 - t ** 4) + .001), H0, FUR, seg, True, None, k); b = p.M @ Vector(q[0]); L = (Vector(q[0]) - Vector(q[-1])).length; p.paint(o, lambda v, m: mix(H0, H1, .15 + .8 * abs(sin((v - b).length / L * 2.4 + m.x * .8))))
        if i == 0:   # two buns, a fringe, flowers
            cap(24, (-.115, .06))
            for s in (-1, 1):
                ball(p, s * .130, -.02, .165, .075, .072, .070, H0, FUR, 14, 9); o = p.parts[-1][0]; p.paint(o, lambda v, m: mix(H0, H1, .5 + .5 * sin(m.z * 9 + m.x * 5))); ring(p, s * .100, -.015, .122, .043, .013, C0, CLOTH, 12, 5, R(s * .7, "Y"))
                c = [(s * (.13 + .055 * cos(t) * (1 - t / 14)), -.02 + .055 * sin(t) * (1 - t / 14), .170 + t * .0062) for t in [q * .62 for q in range(20)]]; bar(p, c, spin(c, lambda t: .016 * (1 - t * .5)), H1, FUR, 5); lock([(s * .150, .06, .05), (s * .182, .07, -.02), (s * .172, .075, -.09), (s * .200, .08, -.125)], .024)
            for q in range(6): u = (q - 2.5) / 2.5; lock([(u * .06, .11, .148), (u * .10, .158, .115), (u * .118 + .010, .168 - abs(u) * .03, .068 + abs(u) * -.012)], .030)
            for q, (x, y, z) in enumerate(((.075, .115, .148), (-.115, .10, .125))): p.at(m0 @ T(x, y, z) @ R(-x * 5, "Z") @ R(.6, "X")); [ball(p, cos(a) * .020, .004, sin(a) * .020, .015, .006, .015, 0xfaf4ec, CLOTH, 7, 4) for a in [w * TAU / 5 for w in range(5)]]; ball(p, 0, .010, 0, .010, .008, .010, 0xf2b61c, WET, 6, 4)
            p.at(m0)
        elif i == 1:   # a long swept bob, a bluebell for a hat
            cap(24, (-.10, .07))
            for q in range(15): a = PI * .84 + q / 14 * PI * 1.32; lock([(cos(a) * .155, -.01 + sin(a) * .145, .075), (cos(a) * .198, -.012 + sin(a) * .185, -.02), (cos(a) * .200, -.012 + sin(a) * .188, -.115), (cos(a) * .218, -.012 + sin(a) * .205, -.175 + .012 * sin(q * 2)), (cos(a) * .243, -.012 + sin(a) * .228, -.165)], .040)
            for q in range(7): t = q / 6; lock([(.075 - .03 * t, .08, .160), (.06 - .11 * t, .150, .128 - .01 * t), (.02 - .165 * t, .165 - .05 * t * t, .082 - .035 * t), (-.02 - .165 * t, .150 - .10 * t * t, .064 - .075 * t)], .030)
            p.at(m0 @ T(.045, -.01, .165) @ R(.22, "Y")); o = loft(p, [(0, 0, -.022, .120, .115), (0, 0, -.012, .112, .108), (0, 0, .03, .088, .085), (0, 0, .085, .072, .070), (0, 0, .125, .040, .040), (0, 0, .138, 0, 0)], C1, CLOTH, 24, None, None, lambda a, j: 1 + (.13, .09, .02, 0, 0, 0)[j] * cos(a * 6)); z0 = p.M.translation.z; p.grad(o, C1, C0, z0 - .02, z0 + .13); bar(p, curve([(0, 0, .13), (.01, 0, .17), (.04, 0, .19)], 2), [.012, .010, .009, .008, .006], C2, LEAF, 6); [ball(p, cos(a) * .026, sin(a) * .026, .128, .028, .012, .007, C2, LEAF, 6, 3, R(a, "Z") @ R(.35, "Y")) for a in (0, 1.57, 3.14, 4.71)]; p.at(m0)
        else:   # a storm of curls and a ladybird
            cap(20, (-.08, .128), .0, 1.02); p.parts[-1] = (p.parts[-1][0], p.parts[-1][1], SKIN); rnd = random.Random(3)
            for q in range(60):   # a cloud of small round curls, lighter outside
                e = math.acos(1 - 1.46 * (q + .5) / 60); a = q * 2.39996; d = Vector((cos(a) * sin(e), sin(a) * sin(e), cos(e)))
                if d.y > .30 and d.z < .66: continue
                c = d * (.196 + .020 * sin(q * 1.9)) + Vector((0, -.014, .012)); r1 = .047 + .009 * sin(q * 2.7); o = ball(p, *c, r1, r1, r1, H0, SKIN, 9, 6, d.to_track_quat("Z", "Y").to_matrix().to_4x4()); w = p.M.translation.copy(); p.paint(o, lambda v, _, w=w, f=.5 + .5 * sin(q * 1.3): mix(H0, H1, .10 + .25 * f + ((v - w).length - .175) * 11))
            for s in (-1, 1): c = [(s * (.172 + .017 * cos(t)), .085 + .017 * sin(t), .045 - t * .0088) for t in [w * .75 for w in range(20)]]; bar(p, c, spin(c, lambda t: .013 * (1 - .4 * t)), H1, SKIN, 6)   # a corkscrew by each ear
            p.at(m0 @ T(.10, .135, .185) @ R(-.6, "Z") @ R(-.5, "X")); ball(p, 0, 0, .006, .034, .040, .027, 0xd8262e, WET, 11, 6); ball(p, 0, .036, .006, .018, .015, .016, 0x1c1820, WET, 8, 5); bar(p, [(0, -.040, .010), (0, 0, .034), (0, .030, .024)], .0035, 0x1c1820, WET, 4); [ball(p, x, y, z, .008, .008, .004, 0x1c1820, WET, 6, 3) for x, y, z in ((.016, .010, .029), (-.016, .010, .029), (.019, -.016, .025), (-.019, -.016, .025))]; p.at(m0)
        p.at(); return p
    make.__name__ = "fairy%d" % i; return make


ALL = (gnomeking, gnomecrown, gnomecape, gnomestick, percybag, percybrolly, oakbody, oakarm, oakleaf, oaktwigs, fairy(0), fairy(1), fairy(2))
MOST = {"gnomeking": 8400, "gnomecrown": 2400, "gnomecape": 2500, "gnomestick": 1300, "percybag": 2300, "percybrolly": 1900, "oakbody": 8400, "oakarm": 1500, "oakleaf": 700, "oaktwigs": 4000, "fairy0": 3400, "fairy1": 3500, "fairy2": 4300}


def cull(o):
    """Drop the faces nobody can ever see: inside other parts."""
    from mathutils.bvhtree import BVHTree
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); V = [v.co.copy() for v in me.vertices]; tree = BVHTree.FromPolygons(V, [tuple(f.vertices) for f in me.polygons]); dirs = [Vector((cos(i * 2.39996) * math.sqrt(1 - z * z), sin(i * 2.39996) * math.sqrt(1 - z * z), z)) for i, z in [(i, 1 - 2 * (i + .5) / 60) for i in range(60)]]; dead = []
    for f in me.polygons:
        n = f.normal; go = [d for d in dirs if d.dot(n) > .12]; vis = False
        for q in [f.center] + [f.center.lerp(V[i], .85) for i in f.vertices]:
            if any(tree.ray_cast(q + n * 2e-4, d)[0] is None for d in go): vis = True; break
        if not vis: dead.append(f.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); n0 = len(bm.faces); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in dead], context="FACES"); print("CULL", o.name, len(dead), "of", n0, "faces"); bm.to_mesh(me); bm.free()


NEAR = {"oakleaf": (.2, .85), "fairy": (.10, .74), "oak": (.55, .58), "percy": (.16, .66), "gnome": (.28, .62)}   # how far a shadow in a corner reaches, how dark


def bake(o):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 64; sc.render.bake.target = "VERTEX_COLORS"; far, low = next(v for k, v in NEAR.items() if o.name[2:].startswith(k))
    w = sc.world or bpy.data.worlds.new("w"); sc.world = w; w.light_settings.distance = far; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    for q in bpy.context.scene.objects: q.hide_render = q is not o
    me = o.data; me.materials.clear(); me.materials.append(bpy.data.materials.new("m")); n = len(me.vertices); me.color_attributes.active_color = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT"); bpy.ops.object.bake(type="AO"); ao, col = [0.0] * n * 4, [0.0] * n * 3
    me.color_attributes["AO"].data.foreach_get("color", ao); me.attributes["_COL"].data.foreach_get("vector", col)
    for i in range(n):
        f = low + (1 - low) * max(0, min(1, ao[i * 4])) ** .75
        for k in range(3): col[i * 3 + k] *= f
    me.attributes["_COL"].data.foreach_set("vector", col); me.color_attributes.remove(me.color_attributes["AO"])


def slim(o, most):
    """Collapse the smallest details, but never in eyes, teeth, gems and other wet things."""
    n = len(o.data.polygons)
    if n <= most: return
    mk = o.data.attributes["_MK"].data; keep = {i for i in range(len(mk)) if round(mk[i].value) == WET}; k = sum(1 for f in o.data.polygons if f.vertices[0] in keep)
    if k and k < most * .5:
        w = o.copy(); w.data = o.data.copy(); bpy.context.scene.collection.objects.link(w)
        for q, inv in ((o, False), (w, True)): bm = bmesh.new(); bm.from_mesh(q.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.index in keep) != inv], context="VERTS"); bm.to_mesh(q.data); bm.free()
        pm.slim(o, most - k); bpy.ops.object.select_all(action="DESELECT"); w.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    else: pm.slim(o, most)
    print("SLIM", o.name, n, "->", len(o.data.polygons), "of which kept", k)


def main():
    want = sys.argv[sys.argv.index("--") + 1].split(",") if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else None
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for f in ALL:
        if want and f.__name__ not in want: continue
        o = f().join(); objs.append(o); c = [v.co for v in o.data.vertices]; print("PIECE", o.name, "tris", sum(len(x.vertices) - 2 for x in o.data.polygons), "box", [round(min(v[k] for v in c), 2) for k in range(3)], [round(max(v[k] for v in c), 2) for k in range(3)]); cull(o)
    if want: return
    for o in objs: bake(o); slim(o, MOST[o.name[2:]])
    print("WROTE", glb_pack.write(OUT, {o.name: glb_pack.from_blender(o) for o in objs}) // 1024, "KB")


if __name__ == "__main__":
    main()
