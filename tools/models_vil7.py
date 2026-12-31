"""Creatures and sets of the new missions, sculpted (2026-12-31, docs/dev/villain-models.md, last table, row v7; the code is cft-encore.js).

    python -I tools/slots.py blender tools/models_vil7.py -- [whatif gift front pots plants beast laundry mug envelope knob] [--shots DIR]
        no names = all of them, writes theme/assets/mod-vil7.glb; names = only those, nothing written; --shots = a sheet per group, quickly

Pieces are called s_en_<name>. Front +y here = the game's -z, z up; seen from the front +x is on the LEFT. Origins and sizes are the table's.
The game's light is strong: white here is 0xc9c4b8, not 0xffffff.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *
from models_boss3 import mottle

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-vil7.glb")
WHITE, SNOW, INK, GOLD, STEEL = 0xc9c4b8, 0xdedad0, 0x1d1a2c, 0xe0a126, 0x9aa3ad
RED, CREAM, LEAFG, STEM = 0xc8321f, 0xd8c9a2, 0x4f9a3a, 0x5c9a3c
sin, cos, V = math.sin, math.cos, Vector


class B(B):
    def obj(self, me, col, k, smooth=True, bevel=0, *a, **kw):   # a box with one soft step, shaded as if it were round: half the corners to store
        o = super().obj(me, col, k, smooth, bevel, *a, **kw)
        if bevel: o.modifiers["b"].harden_normals = True; [setattr(q, "use_smooth", True) for q in o.data.polygons]
        return o


# ------------------------------------------------------------------ helpers
def loft(p, rows, col, k, a=False, b=False, mat=None, sharp=None, fix=True):
    """Closed rings joined to a skin; a, b = close the first / last one."""
    n = len(rows[0]); vs = [q for r in rows for q in r]; m = len(rows)
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    for on, r0 in ((a, 0), (b, m - 1)):
        if on: vs.append(sum((V(q) for q in rows[r0]), V()) / n); fs += [(r0 * n + i, r0 * n + (i + 1) % n, len(vs) - 1)[::1 if r0 else -1] for i in range(n)]
    return p.mesh(vs, fs, col, k, mat, True, sharp, fix)


def rr(hx, hy, r, z, side=3, corner=3):
    """A rounded rectangle at height z: `side` steps along each side, `corner` round each corner."""
    out = []
    for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        c = V((sx * (hx - r), sy * (hy - r), z)); a0 = q * PI / 2
        arc = [c + V((cos(a0 + i / corner * PI / 2) * r, sin(a0 + i / corner * PI / 2) * r, 0)) for i in range(corner + 1)]; out += arc
        nx = (((-1, 1), (-1, -1), (1, -1), (1, 1))[q]); a1 = a0 + PI / 2
        e = V((nx[0] * (hx - r), nx[1] * (hy - r), z)) + V((cos(a1) * r, sin(a1) * r, 0)); out += [arc[-1].lerp(e, i / side) for i in range(1, side)]
    return out


def bands(p, pts, radii, cols, k, seg=9, n=3, per=2, sx=1.0):
    """A limb in rings of colour (a striped sock): cols take turns every `per` steps; both ends closed."""
    q = smooth(pts, n); m = len(q) - 1; rows = []; R = lambda f: radii[min(len(radii) - 1, int(f * (len(radii) - 1)))] * (1 - f * (len(radii) - 1) % 1) + radii[min(len(radii) - 1, int(f * (len(radii) - 1)) + 1)] * (f * (len(radii) - 1) % 1)
    s0 = None
    for j, c in enumerate(q):
        t = (q[min(m, j + 1)] - q[max(0, j - 1)]).normalized(); s0 = (t.cross(V((0, 1, 0)) if abs(t.y) < .9 else V((1, 0, 0))) if s0 is None else s0 - t * s0.dot(t)).normalized(); u = t.cross(s0); r = R(j / m)
        rows.append([c + s0 * cos(i / seg * TAU) * r * sx + u * sin(i / seg * TAU) * r for i in range(seg)])
    j, i = 0, 0
    while j < m:
        e = min(m, j + per); w = i
        while e < m and cols[(w + 1) % len(cols)] == cols[i % len(cols)]: w += 1; e = min(m, e + per)
        o = loft(p, rows[j:e + 1], cols[i % len(cols)], k, j == 0, e == m, fix=False)
        f = o.data.polygons[0]; c = q[j].lerp(q[min(m, j + 1)], .5)
        if (p.M.inverted() @ f.center - c).dot(p.M.inverted().to_3x3() @ f.normal) < 0: o.data.flip_normals()
        j, i = e, w + 1


def leaf(p, m, L, W, col, curl=.3, fold=.25, n=5, k=LEAF, tip=1.0, shape=None, col2=None):
    """A leaf from the frame's origin along its y, its top to +z; curl = how far the tip droops, fold = how deep the middle lies."""
    top, bot = [], []; sh = shape or (lambda t: sin(PI * min(1, t * .93 + .07)) ** .8 * (1 - .25 * t))
    for i in range(n + 1):
        t = i / n; w = W * max(0, sh(t)) if i < n else 0; y = L * (t - .18 * curl * t * t); z = L * curl * (.55 * t - 1.25 * t * t)
        top += [(-w, y, z + w * fold), (0, y, z), (w, y, z + w * fold)]; bot.append((0, y, z - .012 * L - .004))
    vs = top + bot; b = len(top); fs = []
    for i in range(n):
        a, c = i * 3, (i + 1) * 3; fs += [(a, a + 1, c + 1, c), (a + 1, a + 2, c + 2, c + 1), (b + i, a, c, b + i + 1), (a + 2, b + i, b + i + 1, c + 2)]
    cc = rgb(col); lo = rgb(col2) if col2 is not None else cc * 1.35; inv = (p.M @ m).inverted()
    def f(co, no):
        q = np.array([inv @ V(a) for a in co]); return mix(mix(np.repeat(cc[None], len(co), 0), lo[None], ss(W * .22, 0, np.abs(q[:, 0])) * .7), cc[None] * .7, ss(L * .25, 0, q[:, 1]) * .5)
    return p.mesh(vs, fs, f, k, m, True, None, False)


def txt(p, s, size, m, col, k=MATTE, depth=0):
    """Letters lying in the frame's xy plane, looking along its z."""
    return p.text(s, size, m @ (rz(PI) @ rx(PI / 2)).inverted(), col, k, depth)


def mouth(p, on, pts, lip, dark=0x3a1420, w=.03, off=.03, k=PAINT, tongue=None, n=3):
    """An open mouth on a skin: outline (x, z) seen from the front, a lip round it."""
    q = [on.front(x, z)[0] for x, z in pts]; loop = smooth(q + [q[0]], n)
    p.patch(on, loop[:-1], dark, WET, .006, (0, -1, 0), (1,), .0)
    if tongue: c = sum(q, V()) / len(q); x, z, a, b = tongue; c, no = on.front(c.x + x, c.z + z); p.ball(c.x, c.y - .3 * b, c.z, a, b * .8, b, 0xc4485a, WET, 10, 6)
    m = len(loop); vs, fs = [], []; cen = sum(q, V()) / len(q)
    for i in range(m - 1):
        c, no = on.front(loop[i].x, loop[i].z); t = (loop[(i + 1) % (m - 1)] - loop[(i - 1) % (m - 1)]).normalized(); s = no.cross(t).normalized()
        for j in range(5): a = j / 4 * PI; vs.append(c + s * cos(a) * w + no * (sin(a) * off - .004))
    for i in range(m - 1):
        for j in range(4): a, b = i * 5 + j, (i + 1) % (m - 1) * 5 + j; fs.append((a, b, b + 1, a + 1))
    o = p.on_(vs, fs, lip, k); p._face(o, on); return o


def flower(p, m, r, col, mid=0xe0a126, n=5, k=LEAF, back=True):
    """A small blossom looking along the frame's z."""
    vs, fs = [(0, 0, r * .05)], []
    for i in range(n):
        a = i / n * TAU; b = TAU / n
        for t, q, h in ((-.40, .62, .20), (-.22, 1.0, .26), (.22, 1.0, .26), (.40, .62, .20)): vs.append((cos(a + b * t) * r * q, sin(a + b * t) * r * q, r * h))
        j = 1 + i * 4; fs += [(0, j, j + 1, j + 2, j + 3)]; fs += [(0, j + 3, j + 2, j + 1, j)]
    nv = len(vs); vs2 = vs + [(x * .98, y * .98, z - r * .10) for x, y, z in vs] if back else vs; fs = [f if i % 2 == 0 else tuple(nv + a for a in f) for i, f in enumerate(fs) if back or i % 2 == 0]
    p.mesh(vs2, fs, lambda co, no: mix(np.repeat(rgb(col)[None], len(co), 0), rgb(col)[None] * .6, ss(r * .5, 0, np.linalg.norm(co - np.array(p.M @ m @ V((0, 0, 0))), axis=1))), k, m); p.lathe([(r * .26, r * .04), (r * .2, r * .22), (1e-5, r * .28)], mid, MATTE, 6 if back else 4, m)


def dot(p, on, c, r, col, k=MATTE, off=.004, n=12):
    """A round spot printed on a skin."""
    c, no = on.near(c); m = T(c) @ aim(no); q = [on.near(m @ V((cos(i / n * TAU) * r, sin(i / n * TAU) * r, 0))) for i in range(n)]; o = p.on_([c + no * off] + [a + b * off for a, b in q], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], col, k); p._face(o, on)


def brow(p, pts, r, col, k=HAIR, seg=7, n=3): return p.rope(pts, r, col, k, seg, n)


# ================================================================== the What-If
def whatif():
    p = B("s_en_whatif"); A, C, D2 = 0x949cbe, 0xa9aec8, 0x848cb4
    def body(q):
        for x, y, z, a, b, c in ((0, 0, 0, .27, .20, .20), (-.235, 0, -.02, .165, .15, .15), (.235, 0, -.03, .165, .15, .145), (-.13, -.01, .145, .15, .14, .13), (.10, -.01, .17, .165, .15, .14), (.255, -.03, .085, .11, .11, .10), (-.27, -.03, .075, .10, .10, .09),
                                 (-.10, .02, -.15, .14, .13, .10), (.11, .02, -.15, .14, .13, .10), (0, -.10, .06, .22, .15, .17), (.16, -.12, -.06, .13, .11, .12), (-.15, -.12, -.05, .14, .11, .12)): q.ball(x, y, z, a, b, c, seg=16, rings=10)
        q.tube(smooth([(.06, -.01, .27), (.05, 0, .345), (-.02, .01, .375), (-.055, .01, .335), (-.03, .01, .315)], 3), [.07, .062, .056, .05, .045, .04, .036, .032, .028, .024, .02, .016, .012], 0, 0, 8)
    def sky(co, no):
        q = mix(mix(np.repeat(rgb(D2)[None], len(co), 0), rgb(A)[None], ss(-.24, .02, co[:, 2])), rgb(C)[None], ss(.02, .30, co[:, 2] + .06 * fbm(co, 6)))
        for s in (-1, 1): q = mix(q, rgb(0xc87f9c)[None], .75 * ss(.085, .02, np.hypot(co[:, 0] - s * .215, (co[:, 2] + .045) * 1.3)) * (co[:, 1] > 0))
        return q
    b = p.clay(body, sky, CLOTH, 1750, .017, 2, lambda co, no: .008 * fbm(co, 11)); on = Skin(b)
    for s in (-1, 1):
        c, _ = on.front(s * .10, .035); p.eye(T((s * .100, c.y - .030, .040)) @ rz(-s * .14) @ D(.090, .075, .102), (s * -.16, .10), iris=0x4a86b8, lid=0x7d86ac, lidk=CLOTH, up=.80, low=.92, slant=s * .34, pupil=.36, ir=.62, seg=14)
        f = lambda x, z: on.front(s * x, z)[0] + V((0, .016, 0))
        brow(p, [f(.035, .205), f(.075, .200), f(.125, .172), f(.175, .128)], [.012, .021, .020, .007], 0x3d4470)
    # the wobbly mouth
    w = [(-.062, -.088), (-.040, -.070), (-.018, -.088), (.004, -.071), (.026, -.088), (.046, -.072), (.064, -.090)]
    p.rope([on.front(x, z)[0] + V((0, .003, 0)) for x, z in w], [.005, .0105, .0105, .0105, .005], 0x2b2a4c, WET, 6, 3); c, _ = on.front(0, -.116); p.ball(0, c.y - .004, -.114, .030, .014, .010, 0x7078a4, CLOTH, 8, 4)
    # two stubby hands that wring each other
    H = 0xa9aecb
    for s in (-1, 1): p.rope([(s * .235, .10, -.115), (s * .215, .20, -.175), (s * .12, .262, -.200), (s * .045, .275, -.198)], [.046, .042, .036, .038], H, CLOTH, 8, 3)
    def paws(q):
        for s in (-1, 1): q.ball(s * .032, .275 + s * .012, -.198 - s * .006, .050, .042, .046, seg=12, rings=8, rot=rz(s * .3))
    p.clay(paws, H, CLOTH, 220, .011, 1)
    for i in range(3): z = -.172 - i * .022; p.rope([(-.030, .285, z), (.004, .322, z - .002), (.044, .314, z - .006), (.066, .284, z - .008)], [.012, .0135, .0135, .011], 0xb7bbd4, CLOTH, 6, 2)
    p.rope([(.040, .290, -.160), (.008, .306, -.148), (-.030, .296, -.150)], [.014, .0145, .010], 0xb7bbd4, CLOTH, 6, 2)
    # nerves: one drop on the brow, two that got away below
    c, no = on.front(.268, .09); drop = [(1e-5, -.030), (.017, -.023), (.022, -.008), (.016, .010), (.006, .028), (1e-5, .038)]; p.lathe(drop, 0x7cc4e8, WET, 9, T(c + V((0, .010, 0))))
    for x, y, z, k in ((-.13, .03, -.262, .9), (.10, -.02, -.268, 1.05)): p.lathe(drop, 0x6ab4dc, WET, 8, T((x, y, z)) @ D(k))
    return p


# ================================================================== the present
PAPER, PAPER2, GILT = 0xd9d9d9, 0xb4b4b4, 0xe2ab33


def gift():
    p = B("s_en_gift"); hw = lambda z: .300 + .010 * sin((z - .2) / .5 * PI)
    R = [(.285, .200), (.296, .206), (.302, .22)] + [(hw(z), z) for z in (.27, .34, .41, .48, .55, .62, .67)] + [(.303, .694), (.297, .700), (.287, .700), (.282, .694), (.280, .60), (.276, .40), (.270, .275)]
    rows = [rr(r, r, .030, z, 5, 3) for r, z in R]
    for j, (r, z) in enumerate(R):   # crinkled paper
        if .22 < z < .69 and j < 11:
            for i, q in enumerate(rows[j]): d = V((q.x, q.y, 0)).normalized(); q += d * (.006 * noise.noise(V((q.x * 9, q.y * 9, z * 9))) + .004 * abs(noise.noise(V((q.x * 23, q.y * 23, z * 17)))))
    def paper(co, no):
        n = fbm(co, 5); c = np.repeat(rgb(PAPER)[None], len(co), 0) * (1 + .05 * n)[:, None]; ins = (np.maximum(np.abs(co[:, 0]), np.abs(co[:, 1])) < .2885) & (co[:, 2] > .21)
        return np.where(ins[:, None], rgb(0x241c30)[None] * (.6 + .8 * ss(.45, .7, co[:, 2]))[:, None], mix(c, rgb(PAPER2)[None], ss(.34, .2, co[:, 2]) * .6))
    b = loft(p, rows, paper, PAINT, True, True, sharp=.9); on = Skin(b)
    # dots, a few, where the face leaves room
    for i, (a, z, r) in enumerate(((-.62, .62, .028), (.60, .60, .024), (-.55, .33, .026), (.62, .36, .028), (0, .655, .020), (-.16, .245, .020), (.22, .240, .022), (1.05, .5, .03), (1.2, .28, .024), (2.05, .32, .028), (2.2, .58, .026), (2.75, .42, .03), (-1.05, .46, .03), (-1.2, .27, .025), (-2.0, .55, .03), (-2.2, .30, .025), (-2.75, .60, .028))):
        c, no = on.round(a, z); dot(p, on, c, r, CREAM)
    for a in (PI / 2, -PI / 2, PI):   # the ribbon
        p.ribbon(on, [on.round(a, z)[0] for z in (.695, .6, .5, .4, .3, .215)], .075, GILT, CLOTH, .011, 1, True)
    # the back: a taped flap, folded in a hurry
    p.patch(on, [(-.20, -.31, .215), (.20, -.31, .215), (.06, -.31, .40), (-.06, -.31, .40)], PAPER, PAINT, .010, (0, 1, 0)); p.patch(on, [(.055, -.32, .44), (.125, -.32, .43), (.115, -.32, .34), (.045, -.32, .35)], 0xc9d4c8, GLASS, .016, (0, 1, 0))
    # tissue paper peeping out at the edges
    inside = lambda q: V((max(-.274, min(.274, q.x)), max(-.274, min(.274, q.y)), q.z))
    for i in range(12):
        a = i / 12 * TAU + .13; x, y = max(-.250, min(.250, cos(a) * .36)), max(-.250, min(.250, sin(a) * .36)); u = V((-y, x, 0)).normalized(); o = V((x, y, 0)).normalized(); h = .035 + .03 * (i * 7 % 5) / 5
        if y > .1: h *= .6
        p.cloth(3, 2, lambda s, t: inside(V((x, y, .655)) + u * (s - .5) * .18 * (1 - (.55 + .3 * (i % 3) / 2) * t) + o * (.012 * sin(s * 9 + i) + .012 * t) + V((0, 0, t * (h * .5 + .035) * (.75 + .5 * abs(sin(s * 4 + i)))))), 0xf0e0ff if i % 2 else 0xfff6e8, CLOTH, .004)
    # ------ the face: cross, and it has no idea why it is here
    for s, r, up, sl in ((-1, .074, .62, .30), (1, .062, .26, .42)):
        p.eye(T((s * .108, .272, .508)) @ rz(-s * .10) @ D(r, r * .82, r * 1.08), (-s * .10, .06 if s < 0 else -.04), iris=0x7a5428, lid=PAPER2, up=up, low=.80, slant=-s * sl, seg=14, pupil=.32, ir=.56)
    F = lambda x, z, d=.014: on.front(x, z)[0] + V((0, d, 0))
    p.rope([F(-.022, .580), F(-.075, .618, .02), F(-.135, .650, .02), F(-.198, .640)], [.013, .022, .021, .006], 0x3a2416, HAIR, 7, 3)
    p.rope([F(.020, .562), F(.070, .572, .02), F(.125, .592, .02), F(.182, .588)], [.013, .023, .021, .006], 0x3a2416, HAIR, 7, 3)
    p.rope([F(-.020, .545, .0), F(-.004, .535, .004), F(.010, .548, .0)], [.003, .006, .003], 0x8d8d8d, PAINT, 5, 2)   # the frown between
    p.ball(0, .318, .462, .026, .026, .022, 0xc2c2c2, PAINT, 10, 6)
    mouth(p, on, [(-.088, .352), (-.050, .400), (.006, .412), (.062, .398), (.082, .366), (.046, .374), (.004, .372), (-.044, .356)], 0xb8b8b8, 0x35121c, .010, .013, PAINT, (.0, -.012, .035, .012), 3)
    # the tag on its string
    c, no = on.round(.86, .665); t = c + no * .012; p.rope([t, t + V((.022, .012, -.04)), t + V((.020, .016, -.085))], .004, 0x8a5a2a, CLOTH, 4, 2)
    m = T(t + V((.020, .020, -.085))) @ rz(-.75) @ ry(.18); p.poly([(-.022, .0), (.022, .0), (.042, -.028), (.042, -.115), (-.042, -.115), (-.042, -.028)], .007, m, CREAM, MATTE); p.text("TO ?", .036, m @ T((0, .0045, -.070)), 0x8a2a20, MATTE)
    return p


def bow(p, m, k=1.0, col=GILT, dark=0xa8741a):
    """A big soft bow standing on the frame's z: two loops, two tails, the knot."""
    keep = p.M; p.M = keep @ m @ D(k); f = lambda co, no: mix(np.repeat(rgb(col)[None], len(co), 0), rgb(dark)[None], .55 * ss(.35, 1, np.abs(np.sin(co[:, 1] * 60 / k + co[:, 0] * 8))))
    for s in (-1, 1):
        def loop(u, v, s=s): a = u * TAU; r = V((s * (.025 + .125 * (1 - cos(a))), 0, .035 + .085 * sin(a) + .045 * (1 - cos(a)))); w = (.045 + .032 * (1 - cos(a)) / 2) * (1 + .1 * sin(a)); return r + V((0, (v - .5) * 2 * w, .010 * sin(v * PI * 3) * (1 - cos(a)) / 2))
        p.cloth(14, 4, loop, f, CLOTH, .008)
        def tail(u, v, s=s): w = .032 + .022 * u; return V((s * (.02 + .20 * u), (v - .5) * 2 * w + .13 * u, .030 + .025 * sin(u * 5) - .012 * u + (.0 if u < 1 else 0))) + V((s * -.035 * (1 - abs(v - .5) * 2) * (u > .99), 0, 0))
        p.cloth(6, 2, tail, f, CLOTH, .007)
    p.clay(lambda q: q.ball(0, 0, .055, .038, .048, .036, seg=12, rings=8), f, CLOTH, 110, .010, 1); p.M = keep


def giftlid():
    p = B("s_en_giftlid"); R = [(.306, .036), (.308, -.056), (.314, -.062), (.324, -.062), (.330, -.056), (.331, 0), (.329, .046), (.318, .058)]
    b = loft(p, [rr(.294, .294, .028, .036, 4, 3)] + [rr(r, r, .034, z, 4, 3) for r, z in R] + [rr(q, q, .03 + (.3 - q) * .1, .060 + .004 * (1 - q / .3), 4, 3) for q in (.25, .12)], lambda co, no: np.where(((no[:, 2] < -.5) & (co[:, 2] > 0))[:, None], rgb(0x3a3048)[None], rgb(PAPER)[None] * (1 + .05 * fbm(co, 6))[:, None]), PAINT, True, True, sharp=.9); on = Skin(b)
    for i in range(8): a = i / 8 * TAU + .39; c, no = on.near((cos(a) * .23, sin(a) * .23, .07)); dot(p, on, c, .026, CREAM)
    for a in (0, PI / 2):
        d = V((sin(a), cos(a), 0)); P = [d * .335 + V((0, 0, -.058)), d * .335 + V((0, 0, .0)), d * .333 + V((0, 0, .040)), d * .312 + V((0, 0, .063)), d * .15 + V((0, 0, .065)), d * -.15 + V((0, 0, .065)), d * -.312 + V((0, 0, .063)), d * -.333 + V((0, 0, .040)), d * -.335, d * -.335 + V((0, 0, -.058))]
        p.ribbon(on, P, .075, GILT, CLOTH, .010 + a * .002, 1, True, soft=False)
    bow(p, T((0, 0, .062)) @ rz(.25), 1.12); return p


def giftleg():
    p = B("s_en_giftleg")
    bands(p, [(0, 0, .022), (0, -.002, -.04), (0, .004, -.09), (0, 0, -.150)], [.036, .036, .032, .034], (0xd8d0c0, 0x3f8fb0), CLOTH, 10, 3, 1)
    def shoe(q): q.ball(0, -.018, -.150, .048, .052, .040, seg=14, rings=8); q.ball(0, .060, -.158, .046, .070, .034, seg=14, rings=8); q.ball(0, .102, -.156, .043, .040, .035, seg=12, rings=8)
    def cut(co): co[:, 2] = np.maximum(co[:, 2], -.186); return co
    p.clay(shoe, lambda co, no: mix(np.repeat(rgb(0xb01f3a)[None], len(co), 0), rgb(0x6e1024)[None], ss(-.15, -.19, co[:, 2])), PLASTIC, 300, .010, 2, warp=cut)
    P = [(x * 1.07, y + .035, z) for x, y, z in [(cos(a) * .046 * (1 - .10 * sin(a)), sin(a) * .108, 0) for a in [i / 18 * TAU for i in range(18)]]]; loft(p, [[V((x, y, -.200)) for x, y, _ in P], [V((x * 1.03, y * 1.02 - .001, -.192)) for x, y, _ in P], [V((x, y, -.182)) for x, y, _ in P]], 0x3a2420, WOOD, True, True, sharp=.8)
    p.rope([(-.046, .012, -.140), (-.026, .030, -.112), (.026, .030, -.112), (.046, .012, -.140)], .0085, 0x7e1428, PLASTIC, 5, 3); p.stud(Skin(p.parts[-1][0]), (.044, .04, -.125), .011, .008, GOLD, METAL, 7)
    keep = p.M; p.M = T((0, .078, -.126)) @ rx(-.35) @ D(.30); bow(p, I4, 1.0, 0xe2ab33); p.M = keep; return p


# ================================================================== the perfect house, from the front
def front():
    p = B("s_en_front"); G = [(2.14, 0), (2.14, 2.72), (1.36, 3.92), (0, 4.52)]
    def half(z):
        for (x0, z0), (x1, z1) in zip(G, G[1:]):
            if z <= z1 and z1 > z0: return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
        return 0
    WX, W0, W1 = .5, 2.85, 3.95
    WALL, TRIM = 0x9cc4b4, 0xd2ccbe
    # clapboards on the smart side
    vs, fs = [], []; H = .155; z = .30
    while z < 4.50:
        z1 = min(z + H, 4.50); runs = [(-1, 1)]; hole = z1 > W0 - .01 and z < W1 + .01
        for sd in ((-1, 1) if hole else (0,)):
            n = 3 if hole else 8
            for i in range(n):
                q = []
                for zz in (z, z1):
                    h = half(zz); a, b = (-h, h) if not hole else ((-h, -WX) if sd < 0 else (WX, h)); q.append([a + (b - a) * j / n for j in (i, i + 1)])
                (a0, b0), (a1, b1) = q; j = len(vs); vs += [(a0, .040, z), (b0, .040, z), (a0, .068, z + .004), (b0, .068, z + .004), (a1, .046, z1), (b1, .046, z1)]; fs += [(j, j + 1, j + 3, j + 2)[::-1], (j + 2, j + 3, j + 5, j + 4)[::-1]]
        z = z1
    o = p.mesh(vs, fs, mottle(WALL, .06, 1.4, 0x7ba898, .3, 1.6), PLASTIC, None, False); p._out(o, (0, 1, 0))
    # the bare back: plywood sheets on a frame of battens
    ply = lambda co, no: mix(rgb(0xb98a52)[None] * (1 + .10 * np.sin(co[:, 2] * 3 + 5 * fbm(co, .7)) + .06 * fbm(co, 3))[:, None], rgb(0x8f6434)[None], ss(.4, .0, co[:, 2]) * .5)
    pts = lambda s: [[(0 + s * a, b) for a, b in q] for q in ([(0, 0), (2.14, 0), (2.14, 1.40), (0, 1.40)], [(0, 1.415), (2.14, 1.415), (2.14, 2.72), (0, 2.72)], [(0, 2.735), (2.13, 2.735), (2.06, 2.85), (0, 2.85)], [(.5, 2.85), (2.055, 2.85), (1.36, 3.92), (1.30, 3.95), (.5, 3.95)], [(0, 3.95), (1.292, 3.95), (0, 4.52)])]
    for s in (-1, 1):
        for q in pts(s): p.poly([(x, z) for x, z in q], .03, T((0, .018, 0)), ply, WOOD)
    bat = lambda co, no: rgb(0xcfa468)[None] * (1 + .12 * np.sin(co[:, 0] * 9 + co[:, 2] * 7) * .6 + .08 * fbm(co, 5))[:, None]
    def beam(x0, y0, z0, x1, y1, z1, w=.075, d=.055, up=(0, 1, 0)):
        a, b = V((x0, y0, z0)), V((x1, y1, z1)); t = (b - a).normalized(); s = t.cross(V(up)).normalized(); u = s.cross(t); m = Matrix((s, t, u)).transposed().to_4x4(); c = (a + b) / 2; p.box(w, (b - a).length, d, 0, 0, 0, bat, WOOD, 0, T(c) @ m)
    B0 = -.025
    for x in (-2.08, 2.08): beam(x, B0, 0, x, B0, 2.70)
    for z in (.06, 1.41, 2.72): beam(-2.04, B0, z, 2.04, B0, z)
    for s in (-1, 1): beam(s * 2.08, B0, 2.72, s * 1.32, B0, 3.88); beam(s * 1.34, B0, 3.90, s * .03, B0, 4.47); beam(s * .55, B0, 2.76, s * .55, B0, 4.18); beam(s * 1.95, B0 - .004, .12, s * 1.15, B0 - .004, 1.36, .06)
    beam(-.52, B0, 3.99, .52, B0, 3.99)
    for s in (-1, 1):   # the props that hold it up, with a sandbag on each foot
        beam(s * 1.45, -.06, 1.95, s * 1.45, -.62, .05, .07, .05, (1, 0, 0)); beam(s * 1.45, -.05, .035, s * 1.45, -.70, .035, .08, .05, (0, 0, 1)); p.box(.13, .05, .16, s * 1.45, -.065, 1.93, 0x8d949c, METAL, 0)
        def bag(q, s=s): q.ball(s * 1.45, -.53, .13, .20, .13, .085, seg=14, rings=8); q.ball(s * 1.62, -.53, .15, .06, .07, .05); q.ball(s * 1.28, -.53, .15, .06, .07, .05)
        p.clay(bag, mottle(0x8c8a5a, .14, 7), CLOTH, 170, .03, 1, lambda co, no: .008 * np.sin(co[:, 0] * 40))
        for z in (1.41, 2.72):
            p.hexbolt(T((s * 1.45, B0 - .028, z)) @ rx(PI / 2), .022, STEEL)
    for i, (t, z) in enumerate((("PROPERTY OF", 2.36), ("GREENER", 2.02))): p.text(t, .30 if i == 0 else .40, T((0, .0005, z)) @ rz(PI), 0x3a3428, MATTE)
    p.text("THIS SIDE BACK", .11, T((-.0, .0005, 1.72)) @ rz(PI) @ ry(.04), 0x9a3a26, MATTE)
    for x, z, L in ((.92, 2.70, .34), (1.02, 2.70, .20), (-1.52, 1.38, .30)): p.rope([(x, -.001, z), (x + .01, -.002, z - L * .6), (x, -.002, z - L)], [.016, .012, .018], WALL, PLASTIC, 4, 1)   # paint that ran over
    # trims
    TR = lambda co, no: rgb(TRIM)[None] * (1 + .04 * fbm(co, 3))[:, None]
    def bar(x0, z0, x1, z1, w, y0=.03, y1=.095, col=TR, k=PLASTIC, bev=.010, ext=0):
        a, b = V((x0, 0, z0)), V((x1, 0, z1)); L = (b - a).length + ext; an = math.atan2(b.z - a.z, b.x - a.x); p.box(L, y1 - y0, w, *(V(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))), col, k, bev, ry(-an))
    for s in (-1, 1):
        bar(s * 2.13, .0, s * 2.13, 2.70, .14, -.03); bar(s * 2.17, 2.66, s * 1.335, 3.94, .13, -.05, .10, ext=.04); bar(s * 1.36, 3.90, 0, 4.50, .13, -.05, .10, ext=.03)
        for i in range(7): t = (i + .5) / 7; x, z = s * (2.03 - .80 * t), 2.64 + 1.22 * t; p.cyl(x, .045, z, .042, .035, TRIM, PLASTIC, 8, None, rx(-PI / 2))   # a row of beads under the eaves
    p.lathe([(1e-5, .075), (.10, .075), (.12, .10), (.10, .115), (.045, .125), (1e-5, .125)], GOLD, METAL, 14, T((0, 0, 4.42)) @ rx(-PI / 2) @ T((0, .07, 0)) @ D(.85))
    # a stone foot
    for i in range(9):
        for r in range(2):
            x0 = -2.12 + i * .4711 + (.0 if r else -.0); w = .455; xx = x0 + .2355
            if abs(xx) < .30: continue
            p.box(w - (.1 if (i + r) % 3 == 0 else 0), .06, .138, xx, .062 + .008 * ((i * 5 + r * 3) % 3), .075 + r * .15, mottle((0xa39a8c, 0x938a7e, 0xb0a593)[(i + 2 * r) % 3], .10, 5), MATTE, .016)
    # ------ the door
    p.box(1.16, .04, 2.30, 0, .075, 1.15, TR, PLASTIC, .012); DR = mottle(0xb8302a, .07, 3, 0x8c1f1c, .1, 1.0); p.box(.86, .03, 2.02, 0, .10, 1.09, DR, PLASTIC, .008)
    for z, h in ((.45, .58), (1.62, .72)):
        for s in (-1, 1): p.box(.32, .03, h, s * .20, .118, z, DR, PLASTIC, .014); p.box(.22, .02, h - .12, s * .20, .135, z, 0xc83c32, PLASTIC, .008)
    p.box(.26, .02, .07, 0, .125, .93, GOLD, METAL, .008); p.box(.18, .012, .014, 0, .138, .93, 0x5a3a10, METAL, 0)
    p.lathe([(.045, 0), (.045, .012), (.018, .02), (.018, .045), (.04, .06), (.042, .08), (.025, .098), (1e-5, .10)], GOLD, METAL, 12, T((-.34, .112, 1.08)) @ rx(-PI / 2))
    for s in (-1, 1): p.box(.14, .07, 2.14, s * .57, .10, 1.17, TR, PLASTIC, .016); p.box(.18, .09, .10, s * .57, .105, .15, TR, PLASTIC, .014); p.box(.18, .09, .08, s * .57, .105, 2.21, TR, PLASTIC, .014)
    p.box(1.42, .10, .10, 0, .10, 2.29, TR, PLASTIC, .016); p.poly([(-.76, 2.34), (.76, 2.34), (0, 2.70)], .08, T((0, .09, 0)), TR, PLASTIC); p.poly([(-.54, 2.385), (.54, 2.385), (0, 2.635)], .02, T((0, .135, 0)), WALL, PLASTIC)
    for s in (-1, 1): bar(s * .80, 2.33, 0, 2.725, .055, .05, .15)
    p.lathe([(.075, 0), (.07, .015), (.05, .02), (1e-5, .022)], GOLD, METAL, 12, T((0, .145, 2.485)) @ rx(-PI / 2)); p.box(1.34, .13, .10, 0, .125, .05, mottle(0xa8a094, .08, 6), MATTE, .02)
    # the wreath
    w = T((0, .150, 1.60)); p.ring(.185, .040, 0x2f6a30, LEAF, 16, 5, w @ rx(-PI / 2))
    for i in range(26):
        a = i / 26 * TAU; r = .185 + (.028 if i % 2 else -.020); d = a + PI / 2 + (.75 if i % 2 else -.65) * 1; q = w @ T((cos(a) * r, .020, sin(a) * r)) @ ry(-d) @ rz(-PI / 2); leaf(p, q, .11, .026, (0x3f8a38, 0x2f7034, 0x5aa045)[i % 3], .35, .2, 2)
    for a in (.5, .75, 2.4, 2.65, 3.9, 5.2, 5.45): p.ball(cos(a) * .19, .205, 1.60 + sin(a) * .19, .020, .020, .020, 0xd02a2a, WET, 7, 5)
    keep = p.M; p.M = T((0, .190, 1.415)) @ rx(-PI / 2) @ rz(PI) @ D(.62, .62, .5); bow(p, I4, 1.0, 0xd8a62c); p.M = keep
    # ------ windows left and right: painted on, curtains, glint and all
    def box_flowers(x, z, w, seed, y=.16):
        p.box(w, .13, .14, x, y, z, mottle(0xb8302a, .06, 4), PLASTIC, .014); p.box(w + .05, .15, .03, x, y, z + .075, TR, PLASTIC, .008); rd = random.Random(seed); n = int(w / .085)
        for i in range(n):
            xx = x - w / 2 + (i + .5) * w / n; h = rd.uniform(.08, .15); leaf(p, T((xx, y + .01, z + .07)) @ rz(rd.uniform(-1, 1)) @ rx(1.0), .15, .035, 0x3f8a38 if i % 2 else 0x5aa045, .5, .2, 2)
            flower(p, T((xx, y + .045 + .02 * (i % 2), z + .10 + h * .7)) @ rx(-1.0) @ ry(rd.uniform(-.3, .3)), .062, (0xe0607a, 0xe8c040, 0xd8d0e0, 0xc85ab0)[i % 4], 0xe0a126 if i % 4 != 1 else 0x8a4a1a, back=False)
    for s in (-1, 1):
        x = s * 1.36; p.box(.74, .04, 1.10, x, .080, 1.62, TR, PLASTIC, .012)
        g = p.mesh([(x + (i / 6 - .5) * .60, .104, 1.62 + (j / 8 - .5) * .96) for j in range(9) for i in range(7)], [(j * 7 + i, j * 7 + i + 1, j * 7 + i + 8, j * 7 + i + 7) for j in range(8) for i in range(6)], lambda co, no: mix(np.repeat(rgb(0x3f7ea8)[None], len(co), 0), rgb(0x9cd0e4)[None], ss(1.2, 2.1, co[:, 2] - (co[:, 0]) * .25)), PLASTIC); p._out(g, (0, 1, 0))
        for t in (-1, 1):   # curtains, tied back
            p.poly([(x + t * .30, 2.10), (x + t * .02, 2.10), (x + t * .10, 1.86), (x + t * .235, 1.62), (x + t * .19, 1.40), (x + t * .15, 1.14), (x + t * .30, 1.14)], .012, T((0, .106, 0)), lambda co, no: rgb(0xe0c890)[None] * (1 + .12 * np.sin(co[:, 0] * 60))[:, None], CLOTH, False); p.box(.09, .018, .035, x + t * .262, .112, 1.62, 0xb8302a, CLOTH, 0)
        for a, b in ((-.10, -.02), (-.04, .0)): p.poly([(x + a, 1.38), (x + a + .025, 1.38), (x + a + .13, 1.56), (x + a + .105, 1.56)], .006, T((0, .108, 0)), 0xd4e4e8, PLASTIC, False)
        p.box(.035, .035, .98, x, .115, 1.62, TR, PLASTIC, 0); p.box(.62, .035, .035, x, .115, 1.68, TR, PLASTIC, 0); p.box(.86, .10, .06, x, .10, 2.20, TR, PLASTIC, .012); p.box(.82, .09, .05, x, .10, 1.06, TR, PLASTIC, .010)
        for t in (-1, 1):   # shutters
            sx = x + t * .485; p.box(.20, .035, 1.08, sx, .085, 1.62, 0x2f5f7c, PLASTIC, .010)
            for i in range(8): p.box(.145, .022, .075, sx, .103, 1.18 + i * .125, 0x3f7796, PLASTIC, 0, rx(.35))
        box_flowers(x, .97, .78, 5 + s)
    c = V((-1.32, .112, 1.20))   # somebody painted a cat in one of them
    p.poly([(-1.44, 1.14), (-1.46, 1.24), (-1.43, 1.32), (-1.44, 1.42), (-1.40, 1.385), (-1.345, 1.385), (-1.305, 1.42), (-1.315, 1.32), (-1.28, 1.24), (-1.30, 1.14)], .008, T((0, .110, 0)), 0x3a3440, PLASTIC, False)
    for t in (-1, 1): p.poly([(-1.372 + t * .028 + cos(a) * .013, 1.345 + sin(a) * .016) for a in [i / 6 * TAU for i in range(6)]], .004, T((0, .116, 0)), 0xe8c040, PLASTIC, False)
    # ------ the attic window: a real hole, its frame, two casements standing open
    for s in (-1, 1): p.box(.09, .17, 1.18, s * .545, .015, 3.40, TR, PLASTIC, .012)
    p.box(1.26, .19, .09, 0, .022, 3.995, TR, PLASTIC, .014); p.box(1.30, .23, .07, 0, .040, 2.815, TR, PLASTIC, .014)
    for s in (-1, 1):
        keep = p.M; p.M = T((s * .59, .10, 3.40)) @ rz(s * .16); p.box(.25, .03, 1.02, s * .13, 0, 0, 0x2f5f7c, PLASTIC, .010); [p.box(.185, .022, .08, s * .13, .016, -.40 + i * .134, 0x3f7796, PLASTIC, 0, rx(.35)) for i in range(7)]; p.M = keep
    box_flowers(0, 2.70, .98, 11, .165)
    # painted plywood bushes on both sides of the step
    for s in (-1, 1):
        for x, r, y, c in ((1.72, .34, .118, 0x3f7f3a), (1.12, .27, .128, 0x558f3e)):
            P = [(s * x + cos(a) * (r + .025 * sin(a * 9)) * 1.1, max(.02, .20 + sin(a) * (r + .025 * sin(a * 9)))) for a in [i / 27 * TAU for i in range(27)]]; p.poly(P, .018, T((0, y, 0)), mottle(c, .16, 7, 0x2c5a30, .05, .45), LEAF); on = Skin(p.parts[-1][0])
            for i in range(5): a = i * 2.4 + x; q, _ = on.front(s * x + cos(a) * r * .55, .24 + sin(a) * r * .5); flower(p, T(q) @ rx(-PI / 2), .055, (0xe0607a, 0xd8d0c0)[i % 2], n=5, back=False)
    return p


# ================================================================== pots and plants
TERRA, TERRA2 = 0xb8623a, 0x7e3c22


def terracotta(co, no):
    n = fbm(co, 6); return mix(mix(rgb(TERRA)[None] * (1 + .10 * n)[:, None], rgb(0xcfa98c)[None], ss(.12, .45, fbm(co, 4, 9)) * .55), rgb(TERRA2)[None], ss(.12, .0, co[:, 2]) * .5)


def pot():
    p = B("s_en_pot"); prof = [(.155, .0), (.166, .010), (.180, .08), (.198, .17), (.213, .26), (.219, .295), (.238, .300), (.248, .310), (.250, .345), (.248, .400), (.240, .416), (.228, .420), (.216, .412), (.212, .385), (.205, .36)]
    b = p.lathe([(1e-5, 0)] + prof, terracotta, MATTE, 30); b.data.set_sharp_from_angle(angle=.9); on = Skin(b)
    p.lathe([(.210, .355), (.15, .372), (.07, .383), (1e-5, .380)], lambda co, no: rgb(0x4a3020)[None] * (1 + .5 * fbm(co, 22))[:, None], MATTE, 18)
    for i in range(9): a = i * 2.4; r = .05 + .015 * (i * 5 % 9); p.ball(cos(a) * r, sin(a) * r, .378, .014, .012, .009, (0x6a4a30, 0x8f8574, 0x3c2618)[i % 3], MATTE, 5, 3)
    for s in (-1, 1):
        c, _ = on.front(s * .078, .185); p.eye(T((s * .078, c.y - .012, .188)) @ rz(-s * .32) @ D(.052, .044, .058), (s * .06, .22), iris=0x4d8a4a, lid=0xa4552f, lidk=MATTE, up=.72, low=.86, slant=s * .36, seg=13, pupil=.34, ir=.58)
        F = lambda x, z, d=.004: on.front(s * x, z)[0] + V((0, d, 0)); p.rope([F(.018, .283), F(.055, .281), F(.095, .262), F(.130, .232)], [.007, .013, .012, .004], TERRA2, MATTE, 6, 3)
    p.ball(0, on.front(0, .135)[0].y, .140, .020, .018, .015, 0xc46a40, MATTE, 9, 6)
    mouth(p, on, [(-.036, .066), (-.020, .092), (.0, .098), (.022, .091), (.036, .064), (.012, .075), (-.012, .074)], 0x9c4a2a, 0x3a1410, .006, .008, MATTE, None, 2)
    # wear: a crack from the rim, a plaster over it, moss
    p.vein(on, (.17, .19, .40), (.1, .1, -1), .17, .009, 0x54230f, MATTE, 4, 6, .002)
    c, no = on.round(.86, .335); t = V((0, 0, 1)).cross(no).normalized(); u = no.cross(t); P = lambda a, b: c + t * a + u * b; p.patch(on, [P(cos(a) * .010 + (.034 if cos(a) > 0 else -.034), sin(a) * .017) for a in [(i + .5) / 10 * TAU for i in range(10)]], 0xd8a884, CLOTH, .006); p.blot(on, c, .012, 0xe6c4a8, CLOTH, .010, 8)
    for i, (a, z, r) in enumerate(((-1.0, .02, .05), (-1.35, .05, .035), (2.4, .025, .06), (-2.2, .41, .035), (-1.9, .38, .028))): q, _ = on.round(a, z); p.blot(on, q, r, 0x6f8a3e, LEAF, .010, 10, i, 1.4, .8)
    return p


def bloomface(p, m, r, lid, brows, mood="kind", iris=0x6a4320, lk=LEAF):
    """Eyes, brows and mouth for a flower's round face of radius r in the frame m, looking along +y."""
    keep = p.M; p.M = keep @ m; up, low, sl = dict(kind=(.62, .72, .18), smug=(.02, .60, -.10))[mood]
    for s in (-1, 1):
        p.eye(T((s * .36 * r, 0, .16 * r)) @ rz(-s * .1) @ D(.23 * r, .18 * r, .27 * r), (0, -.02 if mood == "kind" else -.25), iris=iris, lid=lid, lidk=lk, up=up, low=low, slant=s * sl, seg=12, pupil=.34, ir=.6)
        z = .56 if mood == "kind" else .66; p.rope([(s * .16 * r, .16 * r, (z - .04) * r), (s * .36 * r, .19 * r, (z + .05) * r), (s * .58 * r, .10 * r, (z - .08) * r)], [.03 * r, .05 * r, .015 * r], brows, HAIR, 6, 3)
    if mood == "kind": p.rope([(-.36 * r, .13 * r, -.24 * r), (-.2 * r, .20 * r, -.40 * r), (0, .22 * r, -.46 * r), (.2 * r, .20 * r, -.40 * r), (.36 * r, .13 * r, -.24 * r)], [.02 * r, .05 * r, .055 * r, .05 * r, .02 * r], 0x4a1c14, WET, 6, 3)
    else: p.rope([(-.30 * r, .16 * r, -.26 * r), (-.05 * r, .22 * r, -.36 * r), (.20 * r, .19 * r, -.30 * r), (.34 * r, .13 * r, -.14 * r)], [.02 * r, .05 * r, .05 * r, .02 * r], 0x4a1420, WET, 6, 3)
    for s in (-1, 1): p.ball(s * .60 * r, .04 * r, -.16 * r, .14 * r, .07 * r, .10 * r, 0xd8704a, MATTE, 9, 5)
    p.M = keep


def stemcol(a=STEM, b=0x3c6e2c, z=1.0): return lambda co, no: mix(np.repeat(rgb(b)[None], len(co), 0), rgb(a)[None], ss(0, z, co[:, 2])) * (1 + .10 * fbm(co, 9))[:, None]


def plant0():
    """The one that leans, and is proud of it (a first prize, for leaning)."""
    p = B("s_en_plant0"); t = math.tan(math.radians(35)); S = [(-.05, 0, -.06), (0, 0, 0), (.24, 0, .36), (.50, 0, .74), (.76, .01, 1.10), (.90, .02, 1.32)]
    p.rope(S, [.050, .046, .040, .036, .033, .030], stemcol(z=1.2), PLASTIC, 9, 3); q = smooth(S, 3)
    for i in (5, 8, 11): p.ring(.036, .010, 0x7fae4a, PLASTIC, 9, 4, T(q[i]) @ aim(q[i + 1] - q[i - 1]))
    for i, (j, a, L, el) in enumerate(((3, .5, .42, .5), (4, 3.6, .46, .7), (6, -.5, .44, .55), (7, 2.7, .50, .75), (9, .9, .38, .6), (10, 3.9, .40, .8), (12, 2.3, .30, .9))): leaf(p, T(q[j]) @ rz(a - PI / 2) @ rx(el), L, .105 * L / .42, (0x4f9a3a, 0x3f8636, 0x6aa844)[i % 3], .55, .28, 6)
    # the bloom: chin up
    h = T((.93, .05, 1.47)) @ ry(-.20) @ rx(.16)
    keep = p.M; p.M = h; p.ball(0, 0, 0, .150, .115, .155, lambda co, no: mix(np.repeat(rgb(0xd8709a)[None], len(co), 0), rgb(0xb04474)[None], ss(1.52, 1.34, co[:, 2])), PLASTIC, 18, 10)
    for i in range(9): a = (i - 4) / 4 * 2.0; leaf(p, ry(a) @ T((0, -.04, .10)) @ rx(PI / 2 - .30), .155, .058, (0xe08a3a, 0xe0a03c)[i % 2], .30, .25, 3)
    for i in range(6): a = i / 6 * TAU; leaf(p, T((0, -.01, -.115)) @ rz(a) @ rx(-.25), .11, .034, 0x4f9a3a, .5, .2, 3)
    bloomface(p, T((0, .085, -.005)), .150, 0xc05a88, 0x5a1c3c, "smug", 0x4d8a4a, PLASTIC); p.M = keep
    # its rosette
    m = T(q[7] + V((-.02, .062, .02))) @ ry(.55); 
    for s in (-1, 1): p.poly([(s * .005, -.03), (s * .055, -.03), (s * .075, -.19), (s * .048, -.165), (s * .022, -.19)], .008, m @ T((0, -.006, 0)), 0x2f5fa8, CLOTH)
    n = 14; loft(p, [[m @ V((cos(i / (2 * n) * TAU) * r, y + (.008 if i % 2 else -.004) * (r > .05), sin(i / (2 * n) * TAU) * r)) for i in range(2 * n)] for r, y in ((.03, -.006), (.082, -.004), (.084, .004), (.046, .016))], 0x3f76c8, CLOTH, True, True); p.lathe([(.046, 0), (.046, .018), (.038, .024), (1e-5, .024)], GOLD, METAL, 14, m @ rx(-PI / 2)); p.text("1", .062, m @ T((0, .0255, 0)), 0x6a3a08, MATTE); return p


def plant1():
    """The kind sunflower."""
    p = B("s_en_plant1"); S = [(0, 0, -.06), (.01, 0, .1), (-.03, .01, .45), (.02, 0, .85), (0, .0, 1.08), (0, .03, 1.17)]; p.rope(S, [.036, .034, .030, .028, .027, .030], stemcol(z=1), PLASTIC, 9, 3)
    for i, (z, a, L, el) in enumerate(((.26, .5, .36, .45), (.40, 3.5, .40, .55), (.62, -.3, .36, .6), (.78, 3.0, .30, .7))): leaf(p, T((-.01, 0, z)) @ rz(a - PI / 2) @ rx(el), L, .115 * L / .36, (0x4f9a3a, 0x64a640)[i % 2], .55, .25, 5, shape=lambda t: (sin(PI * (t * .9 + .1)) ** .6) * (1 - .45 * t))
    h = T((0, .045, 1.235)) @ rx(.10); keep = p.M; p.M = h
    for row, (n, L, y, off, c) in enumerate(((17, .150, -.012, 0, 0xe0a01e), (17, .138, .012, .5, 0xf0b82c))):
        for i in range(n): a = (i + off) / n * TAU; k = 1 + .08 * sin(i * 5.1); leaf(p, T((0, y, 0)) @ ry(a) @ T((0, 0, .112)) @ rx(PI / 2 - .14 - .1 * row), L * k, .034, c, .22, .3, 3, col2=0xc87414)
    p.lathe([(1e-5, -.05), (.10, -.045), (.145, -.02), (.148, .010), (.135, .034), (.10, .052), (.05, .062), (1e-5, .064)], lambda co, no: mix(mix(np.repeat(rgb(0xb87a3a)[None], len(co), 0), rgb(0x5a3418)[None], ss(.095, .135, np.hypot(co[:, 0], co[:, 2] - 1.235))), rgb(0x4f8a34)[None], (no[:, 1] < -.2) * 1.0), MATTE, 22, rx(-PI / 2))
    for i in range(26): a = i / 26 * TAU; r = .121 + .010 * (i % 2); p.ball(cos(a) * r, .040, sin(a) * r, .0085, .008, .0085, 0x3c2210, MATTE, 5, 3)
    for i in range(7): leaf(p, T((0, -.045, 0)) @ ry(i / 7 * TAU) @ T((0, 0, .07)) @ rx(PI / 2 + .15), .10, .035, 0x4f8a34, .2, .2, 2)
    bloomface(p, T((0, .058, .0)), .125, 0xa86c32, 0x3c2210, "kind", 0x4a7a3a, MATTE); p.M = keep; return p


def plant2():
    """The curly one: is it a plant? (seen from the front: a question mark; the pot is its dot)"""
    p = B("s_en_plant2"); C = V((0, 0, 1.06)); S = [(0, 0, -.06), (0, 0, .10), (.03, .0, .34), (.0, .01, .56), (-.10, .01, .74)]
    for i in range(9): a = -.75 + i / 8 * (PI + 1.35); r = .285 - .012 * i; S.append((C.x - cos(a) * r, .012 + .010 * i, C.z + sin(a) * r))
    e = V(S[-1]); S += [tuple(e + V((-.045, .01, -.055))), tuple(e + V((-.115, .01, -.045))), tuple(e + V((-.125, .01, .025))), tuple(e + V((-.075, .01, .040)))]; n = len(S)
    p.rope(S, [.044, .042, .040, .038, .037, .036, .036, .035, .034, .033, .031, .029, .026, .023, .020, .016, .012, .007], stemcol(0x6cb04a, 0x35702f, 1.3), PLASTIC, 9, 3); q = smooth(S, 3)
    for i, (j, s) in enumerate(((5, 1), (8, -1), (12, 1), (15, 1), (18, 1), (21, 1), (24, 1), (27, 1), (30, 1), (34, 1))):
        t = (q[j + 1] - q[j - 1]).normalized(); o = t.cross(V((0, 1, 0))) * -s if i < 2 else (q[j] - C).normalized(); 
        d = (o + t * .55 + V((0, .25, 0))).normalized(); z = (V((0, 1, 0)) - d * d.y).normalized(); m = Matrix((d.cross(z), d, z)).transposed().to_4x4(); leaf(p, T(q[j] + o * .02) @ m, .19 - .008 * i, .058 - .002 * i, (0x4f9a3a, 0x7ab64c)[i % 2], .35, .25, 4)
    for j in (3, 10, 20, 31): p.rope([q[j] + V((0, .02, 0)), q[j] + V((.03, .06, .02)), q[j] + V((.055, .055, .05)), q[j] + V((.04, .05, .075)), q[j] + V((.022, .05, .06))], [.007, .006, .005, .004, .002], 0x9ac85a, PLASTIC, 4, 3)
    # a sleepy ladybird walks the question
    c = q[17] + V((0, .033, .012)); m = T(c) @ rx(-PI / 2) @ rz(.8); p.lathe([(.026, 0), (.027, .006), (.020, .018), (1e-5, .024)], 0xc8281e, PLASTIC, 10, m @ D(1, 1.2, 1)); p.lathe([(.015, 0), (.014, .010), (1e-5, .015)], INK, PLASTIC, 8, m @ T((0, .030, 0)))
    for x, y in ((.012, .008), (-.012, .010), (.013, -.014), (-.012, -.012)): p.lathe([(.006, .014), (.005, .021), (1e-5, .022)], INK, PLASTIC, 6, m @ T((x, y, 0)))
    return p


def plant3():
    """The fat cactus with the moustache."""
    p = B("s_en_plant3"); N = 13
    def ribs(prof, m, seg, n):
        rows = []
        for r, z in prof: rows.append([m @ V((cos(a) * r * (1 + .075 * cos(n * a)), sin(a) * r * (1 + .075 * cos(n * a)), z)) for a in [i / seg * TAU + PI / 2 for i in range(seg)]])
        return loft(p, rows, lambda co, no: mix(np.repeat(rgb(0x5aa050)[None], len(co), 0), rgb(0x2c6838)[None], ss(.30, .0, co[:, 2]) * .6) * (1 + .08 * fbm(co, 8))[:, None], PLASTIC, False, True)
    P = [(.10, -.05), (.17, .0), (.222, .09), (.245, .20), (.250, .32), (.238, .44), (.205, .56), (.150, .66), (.085, .715), (.035, .728)]; b = ribs(P, I4, N * 4, N); on = Skin(b)
    for s in (-1, 1):   # stubby arms, one up, one asking
        z = .30 if s > 0 else .24; bpts = [(s * .20, 0, z), (s * .30, .01, z + .005), (s * .355, .02, z + .06), (s * .365, .02, z + (.17 if s > 0 else .12))]
        q = smooth(bpts, 3); rows = []; u0 = V((0, 1, 0))
        for j, c in enumerate(q):
            t = (q[min(len(q) - 1, j + 1)] - q[max(0, j - 1)]).normalized(); w = t.cross(u0).normalized(); f = j / (len(q) - 1); r = .066 * (1 if f < .85 else .80); rows.append([c + (w * cos(a) + u0 * sin(a)) * r * (1 + .08 * cos(6 * a)) for a in [i / 18 * TAU for i in range(18)]])
        c = q[-1]; rows.append([c + V((0, 0, .035)) + (v - c) * .55 for v in rows[-1]]); loft(p, rows, lambda co, no: rgb(0x64a856)[None] * (1 + .08 * fbm(co, 8))[:, None], PLASTIC, False, True)
        for i in range(10): a = i * 2.4; j = 3 + i * 6 // 10; d = (rows[j][int(a / TAU * 18) % 18] - q[j]).normalized(); b0 = rows[j][int(a / TAU * 18) % 18]; p.lathe([(.004, -.004), (1e-5, .032)], CREAM, HAIR, 3, T(b0) @ aim(d))
    for i in range(N):   # spines in threes along the ribs
        a = i / N * TAU
        for j, z in enumerate((.10, .22, .34, .46, .57, .66)):
            if j % 2 == i % 2: continue
            c, no = on.round(a, z)
            if c.y > .16 and abs(c.x) < .17 and .24 < z < .60: continue
            for d in (-.5, .5): p.lathe([(.0035, -.003), (1e-5, .036)], CREAM, HAIR, 3, T(c) @ aim(no + V((-no.y, no.x, 0)) * d + V((0, 0, .25))))
    # the face
    for s in (-1, 1):
        p.eye(T((s * .082, .195, .455)) @ rz(-s * .28) @ rx(.10) @ D(.056, .048, .060), (-s * .04, .0), iris=0x7a5428, lid=0x4a9046, lidk=PLASTIC, up=.40, low=.74, slant=s * .10, seg=13, pupil=.34, ir=.58)
        p.rope([(s * .030, .240, .538), (s * .075, .236, .556), (s * .130, .200, .532)], [.008, .014, .005], 0x2c5a2c, HAIR, 6, 3)
        for i in range(13):   # moustache: a fan of spines, combed
            t = i / 12; d = V((s * (.35 + t * .9), .30 - .18 * t, -.75 + 1.05 * t)).normalized(); L = .072 + .062 * sin(PI * (.15 + .75 * t)); r0 = V((s * (.012 + .010 * (i % 3)), .252 + .006 * (i % 2), .350 + .010 * t)); mid = r0 + d * L * .55 + V((0, .004, -.008)); p.tube([r0, mid, r0 + d * L + V((s * .010, 0, .022 * t))], [.0065, .0075, .0008], (CREAM, 0xe6dcc0, 0xc4b284)[i % 3], HAIR, 4)
    p.ball(0, .262, .385, .030, .026, .025, 0x7ab868, PLASTIC, 10, 6); p.rope([(-.030, .254, .285), (0, .262, .278), (.030, .254, .285)], [.004, .008, .004], 0x1f3c22, WET, 5, 2)
    m = T((.030, .05, .712)) @ rx(-.75) @ ry(.15); p.lathe([(.020, 0), (.024, .015), (.014, .026)], 0x4a9046, PLASTIC, 8, m); flower(p, m @ T((0, 0, .022)), .058, 0xe05a9a, 0xe8c040, 7); return p


def plant4():
    """Somebody planted a shoe."""
    p = B("s_en_plant4"); m = T((0, -.06, -.02)) @ rx(.16)
    def boot(q): q.ball(0, .185, .075, .080, .115, .066, seg=16, rings=10); q.ball(0, .06, .085, .074, .13, .078, seg=16, rings=10); q.ball(0, -.055, .085, .070, .080, .082, seg=16, rings=10); q.tube([(0, -.045, .08), (0, -.050, .17), (0, -.058, .275)], [.078, .072, .082], 0, 0, 16)
    def flat(co): co[:, 2] = np.maximum(co[:, 2], .022); return co
    leather = lambda co, no: mix(mix(rgb(0x8a5428)[None] * (1 + .16 * fbm(co, 7))[:, None], rgb(0xb98350)[None], ss(.10, .22, co[:, 1]) * .55), rgb(0x54301a)[None], ss(.05, .0, co[:, 2]) * .6)
    keep = p.M; p.M = m; b = p.clay(boot, leather, CLOTH, 620, .015, 2, lambda co, no: .004 * np.sin(co[:, 2] * 85 + co[:, 1] * 30) * ss(.11, .15, co[:, 2]) * ss(.02, -.02, co[:, 1]), warp=flat); p.M = I4; on = Skin(b); inv = m.inverted()
    O = [(cos(a) * (.080 + .012 * sin(a) - .012 * ss(.0, -.4, sin(a)) * 1), .075 + sin(a) * .222) for a in [i / 22 * TAU for i in range(22)]]
    for z0, z1, g, c in ((-.012, .026, 1.10, 0x2e2220), (.022, .036, 1.13, 0xc8a878)): loft(p, [[m @ V((x * g * f, .075 + (y - .075) * g * .985 * f, z)) for x, y in O] for z, f in ((z0, .97), ((z0 + z1) / 2, 1.0), (z1, .97))], c, PLASTIC, True, True, sharp=.9)
    p.box(.135, .10, .03, 0, 0, 0, 0x2e2220, PLASTIC, .008, m @ T((0, -.085, -.025))); W = lambda x, y, z: m @ V((x, y, z))
    p.ring(.083, .012, 0x6e4020, CLOTH, 18, 5, m @ T((0, -.058, .275)) @ rx(-.05)); p.lathe([(.080, 0), (.04, .008), (1e-5, .010)], 0x3c2618, MATTE, 14, m @ T((0, -.058, .270)))
    for i in range(5):   # eyelets and a lace in a cross
        y, z = .128 - .030 * i - .022 * min(i, 3), .150 + .026 * i
        for s in (-1, 1): c, no = on.near(W(s * .040, y, z)); p.stud(on, c, .009, .006, GOLD, METAL, 7)
        if i < 4: y2, z2 = .128 - .030 * (i + 1) - .022 * min(i + 1, 3), .150 + .026 * (i + 1); [p.ribbon(on, [W(s * .040, y, z), W(0, (y + y2) / 2 + .03, (z + z2) / 2 + .01), W(-s * .040, y2, z2)], .011, CREAM, CLOTH, .008, 2) for s in (-1, 1)]
    t = V(W(.03, .045, .25)); [p.rope([t, t + V((s * .04 + .02, .05, .02)), t + V((s * .075 + .02, .06, -.03)), t + V((s * .035 + .02, .055, -.055))], .005, CREAM, CLOTH, 4, 3) for s in (-1, 1)]
    c, no = on.near(W(-.085, .17, .09)); p.patch(on, [c + V((0, a, b)) for a, b in ((-.035, -.028), (.035, -.024), (.032, .026), (-.030, .030))], 0x4a7a9a, CLOTH, .006, None)   # patched
    for a, b in ((-.03, 0), (0, .028), (.03, 0), (0, -.026)): q, no = on.near(c + V((0, a, b))); p.ribbon(on, [q + V((0, a * .25, b * .25)), q - V((0, a * .25, b * .25))], .005, CREAM, CLOTH, .010, 1)
    top = W(0, -.058, .27)
    for i in range(11): a = i * 2.4; L = .30 - .008 * i; leaf(p, T(top + V((cos(a) * .025, sin(a) * .025, 0))) @ rz(a - PI / 2) @ rx(1.28 - .07 * i), L, .046, (0x4f9a3a, 0x6aaa44, 0x3c8038)[i % 3], .55 + .03 * i, .25, 5)
    S = [tuple(top), (top.x + .01, top.y + .01, .44), (top.x - .01, top.y + .035, .535)]; p.rope(S, [.009, .008, .006], 0x7ab64c, PLASTIC, 5, 3); flower(p, T(S[-1]) @ rx(-.8), .062, 0xd8d0e0, n=7); return p


# ================================================================== the shadow that is a cushion at heart
NIGHT, NIGHT2, DUSK = 0x2c3570, 0x181c46, 0x5560a8
BEASTY = [0]   # where the eyes sit, for beastglow


def beast():
    p = B("s_en_beast"); BT = [(-.40, 2.12), (.40, 2.12), (0, 1.12), (-.62, 1.08), (.62, 1.08)]
    def body(q):   # one big cushion, slumped; its two upper corners are the ears
        q.lathe([(1e-5, .03), (1.0, .05), (1.26, .20), (1.40, .55), (1.44, 1.0), (1.41, 1.5), (1.34, 2.0), (1.24, 2.5), (1.11, 2.95), (.94, 3.35), (.69, 3.64), (.36, 3.79), (1e-5, 3.82)], 0, 0, 32, D(1, .72, 1)); q.ball(0, .12, 2.9, .90, .80, .78, seg=20, rings=12)
        for s in (-1, 1):
            q.ball(s * .56, .74, .20, .44, .60, .24, seg=18, rings=10); q.tube(smooth([(s * .55, 0, 3.45), (s * .74, 0, 3.76), (s * .84, .0, 3.90), (s * .86, .0, 3.96)], 3), [.40, .37, .34, .31, .28, .26, .25, .24, .23, .22], 0, 0, 12); q.ball(s * .87, 0, 3.96, .25, .20, .225, seg=16, rings=10)
            q.tube(smooth([(s * 1.02, .10, 2.35), (s * 1.18, .48, 2.02), (s * 1.02, .86, 1.70), (s * .74, 1.02, 1.60)], 3), [.26, .27, .27, .265, .26, .255, .25, .25, .245, .24], 0, 0, 14); q.ball(s * .62, 1.03, 1.60, .27, .20, .24, seg=16, rings=10)
    def soft(co, no):
        d = .015 * fbm(co, 2.2)
        for x, z in BT: r = np.hypot(co[:, 0] - x, co[:, 2] - z); a = np.arctan2(co[:, 2] - z, co[:, 0] - x); f = (co[:, 1] > .3) * (co[:, 1] < .97); d -= f * (.13 * np.exp(-(r / .14) ** 2) + .020 * ss(.44, .14, r) * (.5 + .5 * np.cos(a * 6)))
        return d
    def night(co, no):
        q = mix(mix(np.repeat(rgb(NIGHT)[None], len(co), 0), rgb(NIGHT2)[None], ss(1.5, 0, co[:, 2] + .4 * fbm(co, 1.5)) * .8), rgb(DUSK)[None], ss(2.2, 4.2, co[:, 2] + .5 * no[:, 2]) * .75); return q * (1 + .10 * fbm(co, 6))[:, None]
    b = p.clay(body, night, CLOTH, 3300, .05, 3, soft); on = Skin(b)
    for x, z in BT: c, no = on.front(x, z); p.lathe([(.085, -.03), (.088, .02), (.055, .05), (1e-5, .058)], 0x6a74c0, CLOTH, 10, T(c + no * .01) @ aim(no))
    for s in (-1, 1):   # three fat fingers each, politely folded
        for d, x in ((-.145, .44), (.0, .39), (.145, .43)): p.ball(s * x, 1.12, 1.60 + d, .125, .095, .082, lambda co, no: rgb(0x3a4488)[None] * (1 + .08 * fbm(co, 6))[:, None], CLOTH, 11, 7, rz(s * .25))
    # piping round the whole seam, over the ears, as on a good sofa
    P = []
    for i in range(56): e = math.radians(-30 + i * 240 / 55); d = V((cos(e), 0, sin(e))); P.append(on.ray(V((0, 0, 2.0)) + d * 5, -d)[0])
    for _ in range(3): P = [P[0]] + [on.near((P[i - 1] + P[i] * 2 + P[i + 1]) / 4)[0] for i in range(1, len(P) - 1)] + [P[-1]]
    p.tube([on.near(c)[0] + on.near(c)[1] * .010 for c in P], .048, 0x7a84cc, CLOTH, 5)
    # a pleated valance round the hem, with its braid
    n = 84; vs = []; H_ = lambda a, k, z: V((sin(a) * 1.425 * k, cos(a) * 1.03 * k, z))
    for i in range(n): a = i / n * TAU; o_ = i % 2; vs += [H_(a, 1.0, .44), H_(a, 1.015 + .022 * o_, .24), H_(a, 1.035 + .045 * o_, .03 - .02 * o_ + .012)]
    p.mesh(vs, [(i * 3 + t, (i + 1) % n * 3 + t, (i + 1) % n * 3 + t + 1, i * 3 + t + 1) for i in range(n) for t in (0, 1)], lambda co, no: np.where((np.hypot(co[:, 0] / 1.425, co[:, 1] / 1.03) > 1.03)[:, None], rgb(0x8a7ab8)[None], rgb(0x5a508c)[None]), CLOTH, None, True, None, True)
    p.tube([H_(i / 40 * TAU, 1.0, .44) for i in range(41)], .036, 0x7a84cc, CLOTH, 5)
    # ------ eyes like two lamps; brows that try to look fierce, and do not
    for s in (-1, 1):
        c, _ = on.front(s * .39, 3.02); BEASTY[0] = c.y - .12 if s < 0 else BEASTY[0]; p.eye(T((s * .39, BEASTY[0], 3.02)) @ rz(-s * .16) @ D(.350, .27, .365), (-s * .13, -.03), white=0xffe98a, iris=None, lid=0x3a4488, lidk=CLOTH, up=.95, low=1.05, slant=s * .16, seg=20, pupil=.34, dark=0x14142c)
        F = lambda x, z: on.front(s * x, z)[0] + V((0, .03, 0)); p.rope([F(.16, 3.60), F(.38, 3.62), F(.64, 3.48)], [.040, .066, .018], NIGHT2, HAIR, 7, 3)
    p.ball(0, on.front(0, 2.74)[0].y, 2.74, .095, .08, .068, 0x7a84cc, CLOTH, 12, 7)
    # a patch, and a label nobody may cut off
    P = [on.front(x, z)[0] for x, z in ((.70, .82), (1.00, .84), (.98, .52), (.72, .50))]; p.patch(on, P, 0x8a4a78, CLOTH, .03, (0, -1, 0)); cc = sum(P, V()) / 4
    for i in range(8): j = i // 2; c = P[j].lerp(P[(j + 1) % 4], .28 + .44 * (i % 2)); q, no = on.front(c.x, c.z); d = (q - cc).normalized(); p.ribbon(on, [q - d * .05, q + d * .05], .022, 0xd8c890, CLOTH, .045, 1)
    c, no = on.round(-1.05, .78); k = T(c + no * .05) @ rz(1.05) @ rx(math.asin(max(-1, min(1, no.z)))); p.poly([(-.15, -.12), (.15, -.11), (.145, .11), (-.145, .12)], .016, k, SNOW, CLOTH)
    p.text("DO NOT", .070, k @ T((0, .011, .035)), 0x3a3a5a, MATTE); p.text("FEAR", .070, k @ T((0, .011, -.048)), 0x3a3a5a, MATTE); return p


# ================================================================== the laundry
def crumple(co, no, seed, amp=.05, f=7):
    d = np.array([math.sin(seed * 2.1), math.cos(seed * 1.3), math.sin(seed + 1) * 1.2]); d /= np.linalg.norm(d); w = fbm(co, 1.8, seed) * 5; s = np.sin((co @ d) * f + w); return amp * (s - .35 * np.abs(s) ** 3 - .3) + amp * .4 * fbm(co, 6, seed)


JEANS, TEAL, MUST, LILAC, CORAL, NAVYC, MINT = 0x3f5f8c, 0x2f8f8c, 0xd09a2c, 0x9a7cb8, 0xc85a48, 0x2f3f6e, 0x86b89a


def laundry():
    p = B("s_en_laundry"); E = []; objs = []   # below: what fell down, in crumpled heaps; above: sheets of cloth thrown over
    for a, c in zip((.0, .95, 1.85, 2.75, 3.6, 4.5, 5.4), (JEANS, CORAL, MINT, NAVYC, MUST, LILAC, TEAL)): E.append((V((sin(a) * .70, cos(a) * .66, .25)), V((.44, .42, .30)), c))
    def fold(co, n):   # sharp valleys that wander over the heap, 0..1
        d = V((sin(n * 2.1), cos(n * 1.3), sin(n + 1) * .9)).normalized(); ph = co @ np.array(d) * 13 + 2.6 * fbm(co, 1.7, n); return np.exp(-(np.sin(ph) / .42) ** 2)
    for i, (c, r, col) in enumerate(E):
        def tone(co, no, i=i, col=col): return mix(rgb(col)[None] * (1.08 + .12 * fbm(co, 5))[:, None], rgb(col)[None] * .5, fold(co, i * 1.7) * .75)
        o = p.clay(lambda q: q.ball(*c, *r, seg=20, rings=12), tone, CLOTH, 460, .034, 1, lambda co, no, i=i: .020 + .03 * fbm(co, 3, i) - .055 * fold(co, i * 1.7))
        bm = bmesh.new(); bm.from_mesh(o.data); hs = set(v.index for v in bm.verts if v.co.z < .0 or any(j != i and sum(((v.co[k] - e[0][k]) / (e[1][k] * .85)) ** 2 for k in range(3)) < 1 for j, e in enumerate(E)))
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.index in hs for v in f.verts)], context="FACES"); bm.to_mesh(o.data); bm.free(); co, _ = arr(o.data); co[:, 2] = np.maximum(co[:, 2], .0); o.data.vertices.foreach_set("co", co.ravel()); o.data.update(); objs.append(o)
    q2 = B("t"); q2.lathe([(1.06, .2), (1.02, .5), (.95, .75), (.86, 1.0), (.76, 1.25), (.68, 1.45), (.62, 1.60), (.50, 1.80), (.30, 1.98), (1e-5, 2.06)], 0, 0, 24); h2 = q2.parts[0][0]; hs = Skin(h2)
    p.lathe([(.80, .05), (.90, .45), (.91, .75), (.82, 1.0), (.72, 1.25), (.64, 1.45), (.58, 1.60), (.46, 1.80), (.26, 1.96), (1e-5, 2.02)], 0x2a2440, CLOTH, 20)
    R = lambda a, z, d=0: (lambda c, n: c + n * d)(*hs.round(a, z))
    # clothes thrown over the heap, one on the other
    for n, (a0, a1, z0, z1, d, c, hem) in enumerate(((.70, 2.35, 1.10, .40, .02, LILAC, WHITE), (2.15, 4.15, 1.12, .34, .03, TEAL, 0xd8c890), (3.95, 5.60, 1.08, .42, .02, CORAL, NAVYC), (.72, 2.55, 1.62, .86, .06, MUST, None), (2.35, 3.95, 1.66, .80, .08, JEANS, 0xd09a4a), (3.75, 5.56, 1.60, .90, .06, MINT, WHITE), (1.15, 5.10, 2.02, 1.36, .10, CORAL, SNOW))):
        N_ = 12 if n < 6 else 20
        def sheet_(u, v, n=n, a0=a0, a1=a1, z0=z0, z1=z1, d=d): w = sin(u * (a1 - a0) * 7.5 + n * 2 + v * 1.5); return R(a0 + (a1 - a0) * u, z0 - (z0 - z1) * v * (1 + .16 * sin(u * 5 + n * 1.9)) + .04 * sin(u * 8 + n), d + .02 + .062 * (1 - abs(w)) * (.15 + .85 * v) + .02 * v - .05 * abs(u * 2 - 1) ** 8)
        o = p.cloth(N_, 5, sheet_, mottle(c, .10, 6), CLOTH, .030)
        if hem is not None: p.ribbon(Skin(o), [V(sheet_(i / N_, .86)) for i in range(N_ + 1)], .035 if n != 4 else .014, hem, CLOTH, .026, 1, True, .016)
    for a, z, d, c, s in ((1.75, 1.40, .15, MUST, 1),):   # a jumper's sleeve hanging out
        P = [R(a, z, d), R(a + s * .06, z - .22, d + .03), R(a - s * .03, z - .46, d - .01), R(a + s * .04, z - .64, d - .02)]; p.rope(P, [.080, .088, .080, .074], mottle(c, .12, 8), CLOTH, 8, 3); m = T(P[-1]) @ aim(P[-1] - P[-2]); p.lathe([(.070, -.03), (.082, -.02), (.082, .05), (.070, .06), (1e-5, .03)], tuple(rgb(c) * .7), CLOTH, 10, m)
    # the towel under the eyes, hanging in folds, striped
    def tz(u, v): return 1.19 - .10 * abs(u) ** 2 - v * (.74 + .10 * sin(u * 4)) + .03 * sin(u * 7)
    def towel(a, b): u = a * 2 - 1; return R(u * .88, tz(u, b), .015 + .030 * sin(u * 11 + b * 2) * (.2 + .8 * b) + .045 * math.exp(-(b / .10) ** 2))
    tcol = lambda co, no: rgb(0x4a9ac0)[None] * (1 + .08 * fbm(co, 8))[:, None]; tw = p.cloth(18, 6, towel, tcol, CLOTH, .030); ton = Skin(tw)
    for b0, w in ((.62, .055), (.74, .025), (.86, .055)): p.ribbon(ton, [V(towel(i / 18, b0)) for i in range(19)], w, SNOW, CLOTH, .016, 1, True)
    for i in range(19): c = V(towel(i / 18, 1.0)); no = (V((c.x, c.y, 0))).normalized(); p.tube([c + V((0, 0, .01)), c + no * .010 + V((0, 0, -.07))], [.017, .012], SNOW, CLOTH, 4)
    # ------ the eyes in the dark between
    F = lambda a, z, d: R(a, z, d)
    p.patch(hs, [R(a, z) for a, z in ((-.80, 1.22), (-.40, 1.17), (0, 1.18), (.40, 1.17), (.80, 1.22), (.70, 1.52), (.30, 1.60), (-.30, 1.60), (-.70, 1.52))], 0x2a2440, CLOTH, .012, None)
    for s in (-1, 1): c = R(s * .345, 1.385, -.055); p.eye(T(c) @ rz(-s * .30) @ D(.152, .125, .158), (-s * .16, -.10), iris=0x7a9a3a, lid=0x5a4a78, lidk=CLOTH, up=.24, low=.66, slant=-s * .34, seg=16, pupil=.32, ir=.56)
    # the shirt over them: its sleeves are the brows
    def shirt(a, b): u = a * 2 - 1; z = 1.93 - b * (.40 - .16 * abs(u) ** 1.5 - .05 * math.exp(-(u / .22) ** 2)); return R(u * 1.35, z, .035 + .022 * sin(u * 13 + b * 3) * b + .02 * b)
    scol = lambda co, no: rgb(0xd0ccc4)[None] * (1 + .05 * fbm(co, 8))[:, None]; sh = p.cloth(20, 5, shirt, scol, CLOTH, .028); son = Skin(sh)
    for i in range(9): u = .06 + i * .11; p.ribbon(son, [V(shirt(u, b / 5)) for b in range(6)], .020, 0x6f8fc0, CLOTH, .010, 1)
    for z in (.30, .75): c, no = son.near(shirt(.5, z)); p.lathe([(.032, 0), (.032, .012), (.02, .009), (1e-5, .010)], 0x6a5a4a, PLASTIC, 9, T(c + no * .004) @ aim(no))
    for s in (-1, 1):
        P = [son.near(shirt(.5 + s * a, b))[0] for a, b in ((.015, .0), (.17, .0), (.20, .30), (.085, .56))]; p.patch(son, P, 0xdcd8d0, CLOTH, .040, None)
        B1 = [R(s * .06, 1.50, .075), R(s * .28, 1.555, .105), R(s * .58, 1.62, .10), R(s * .92, 1.60, .08), R(s * 1.18, 1.42, .06), R(s * 1.30, 1.18, .06)]
        p.rope(B1, [.060, .088, .092, .088, .080, .075], lambda co, no: rgb(0xd0ccc4)[None] * (1 + .08 * np.sin(co[:, 0] * 45 + co[:, 2] * 25))[:, None], CLOTH, 9, 3); c = B1[-1]; p.lathe([(.075, -.02), (.092, .0), (.096, .08), (.085, .09)], 0xdcd8d0, CLOTH, 10, T(c) @ aim(B1[-1] - B1[-2])); p.lathe([(.082, .085), (1e-5, .06)], 0x4a4660, CLOTH, 10, T(c) @ aim(B1[-1] - B1[-2]))
    # a mouth: a fold of the towel that disapproves
    def lipy(x, z): c, no = ton.front(x, z); return c
    M = [(-.30, .870), (-.17, .965), (0, .995), (.17, .965), (.30, .870)]; p.rope([lipy(x, z) + V((0, .008, 0)) for x, z in M], [.012, .034, .040, .034, .012], 0x22304a, WET, 6, 3); p.rope([lipy(x * .72, z - .070) + V((0, .006, 0)) for x, z in M], [.014, .034, .038, .034, .014], 0x5cacd0, CLOTH, 7, 3); p.rope([lipy(x * 1.08, z + .050) + V((0, .004, 0)) for x, z in M], [.012, .028, .030, .028, .012], 0x5cacd0, CLOTH, 7, 3)
    # spotted shorts for a hat
    def shorts(q):
        q.ball(0, 0, 2.02, .33, .30, .17, seg=20, rings=12); q.tube([(-.10, .02, 2.08), (-.30, .06, 2.05), (-.44, .10, 1.90)], [.17, .165, .16], 0, 0, 14); q.tube([(.10, .02, 2.10), (.26, .0, 2.13), (.38, -.02, 2.02)], [.17, .165, .155], 0, 0, 14)
    st = p.clay(shorts, mottle(0xe0b8c0, .06, 6), CLOTH, 520, .030, 1, lambda co, no: crumple(co, no, 3.3, .018, 16)); so = Skin(st)
    for i, (x, y, z) in enumerate(((0, .3, 2.1), (.14, .3, 2.0), (-.15, .3, 2.12), (-.33, .3, 2.0), (.30, .2, 2.13), (.0, 0, 2.4), (-.25, -.05, 2.4), (.22, -.1, 2.4), (.1, -.4, 2.05), (-.12, -.4, 2.1), (-.4, -.2, 1.95))): dot(p, so, (x, y, z), .042, 0xc83a4a, CLOTH, .008, 9)
    p.ring(.158, .018, 0xc83a4a, CLOTH, 14, 4, T((-.445, .102, 1.885)) @ aim((-.14, .04, -.15))); p.ring(.152, .018, 0xc83a4a, CLOTH, 14, 4, T((.385, -.021, 2.012)) @ aim((.12, -.02, -.11)))
    # sock arms, longer than they need be, no two alike
    for s, c1, c2, heel in ((-1, 0xc84a3a, SNOW, 0xe0a126), (1, 0x3f8a5a, 0xe0c070, 0x2f3f6e)):
        A = [(s * .62, .10, 1.10), (s * .86, .26, 1.12), (s * 1.05, .48, 1.03), (s * 1.12, .69, .97), (s * 1.10, .80, 1.07), (s * 1.04, .84, 1.20), (s * .98, .87, 1.33), (s * .955, .875, 1.385), (s * .95, .875, 1.42)]
        bands(p, A, [.100, .108, .112, .150, .138, .118, .114, .085, .02], (c1, c2, c1, c2, c1, c2, c1, c2, heel, heel, heel, heel, c1, c1, c1, c1, c1, c1, c1, heel, heel, heel, heel, heel), CLOTH, 12, 3, 1)
    # odds and ends: a lost sock, pegs
    bands(p, [R(-2.9, 1.86, .10), R(-2.95, 1.62, .17), R(-2.9, 1.36, .20), R(-2.80, 1.22, .22), R(-2.62, 1.17, .24)], [.075, .078, .080, .075, .055], (0x9a5ab0, SNOW, 0xe0a126), CLOTH, 9, 2, 2)
    for c, a in ((V(towel(.09, .0)) + V((0, .0, .02)), .2), (V(shirt(.80, .95)), -.3)):
        m = T(c + V((c.x, c.y, 0)).normalized() * .055) @ rz(-math.atan2(c.x, c.y)) @ ry(a)
        for t in (-1, 1): p.poly([(t * .004, -.085), (t * .036, -.085), (t * .034, .02), (t * .046, .085), (t * .016, .085), (t * .004, .02)], .034, m, 0xc89a58, WOOD)
        p.ring(.018, .006, STEEL, METAL, 8, 4, m @ rx(PI / 2) @ T((0, 0, 0)))
    bpy.data.objects.remove(h2)
    return p


def folded():
    p = B("s_en_folded"); z = 0; SPEC = ((.250, .200, .098, 0x4a9ac0), (.238, .195, .090, JEANS), (.232, .188, .084, CORAL), (.222, .186, .080, MUST), (.225, .182, .082, 0xd0ccc4))
    for i, (hx, hy, h, c) in enumerate(SPEC):   # a cloth folded over: a round fold at the front, two layers and one tucked in between
        m = T((.010 * sin(i * 2.2), .008 * cos(i * 3), z)) @ rz(.040 * sin(i * 1.9 + .6)); t = .022; rr_ = (h - t) / 2; top = lambda x, i=i: .004 * sin(x * 17 + i * 2)
        path = [(-hy, t / 2), (-hy * .3, t / 2), (hy * .55, t / 2)] + [(hy - rr_ + sin(a) * rr_ * 1.15, h / 2 - cos(a) * rr_) for a in [k / 6 * PI for k in range(7)]] + [(hy * .4, h - t / 2 + .003), (-hy * .3, h - t / 2 + .003), (-hy * .98, h - t / 2 - .004)]; M = len(path) - 1
        def sh(u, v): q = path[round(v * M)]; x = (u * 2 - 1) * hx * (1 - .015 * sin(q[1] * 60 + i)); return (x, q[0] + .006 * sin(u * 9 + i * 2.3) * (q[0] > 0), q[1] + top(x) * (q[1] > h / 2) - .006 * abs(u * 2 - 1) ** 4 * (q[1] > h * .6))
        o = p.cloth(8, M, sh, mottle(c, .10, 14), CLOTH, t, m); on = Skin(o)
        def inner(u, v): return ((u * 2 - 1) * hx * .985, -hy * .96 + v * hy * 1.62, h / 2 + .004 * sin(u * 8 + v * 3 + i))
        p.cloth(5, 2, inner, mottle(c, .10, 14), CLOTH, h - 2 * t - .008, m)
        F = lambda x, zz: on.front(x, z + zz)[0]
        if i == 0: [p.ribbon(on, [F(x, q) for q in (.012, .03, h / 2, h - .03, h - .010)], w, SNOW, CLOTH, .004, 1, True) for x, w in ((-.15, .030), (-.105, .014), (.14, .030))]
        if i == 1: [p.ribbon(on, [F(a, h * q) for a in np.linspace(-.22, .22, 9)], .005, 0xd09a4a, CLOTH, .004, 1) for q in (.62, .74)]
        if i == 2: [p.ribbon(on, [F(a, h * q) for a in np.linspace(-.215, .215, 9)], .016, SNOW, CLOTH, .004, 1, True) for q in (.36, .66)]
        z += h - .004
    # the shirt on top: collar, buttons, stripes
    for x in (-.165, -.115, .115, .165): p.ribbon(on, [(x, y, z + .05) for y in np.linspace(-.15, .15, 5)], .012, 0x6f8fc0, CLOTH, .005, 1)
    for s in (-1, 1): p.patch(on, [V((s * a, b, z + .04)) for a, b in ((.004, .030), (.070, -.055), (.105, .040), (.055, .110))], 0xdcd8d0, CLOTH, .015, None)
    for y in (.065, .115): c, no = on.near((0, y, z + .05)); p.lathe([(.011, 0), (.011, .005), (1e-5, .005)], 0x6a5a4a, PLASTIC, 8, T(c + no * .003) @ aim(no))
    # the socks, together again, rolled
    for x, c, d in ((-.044, 0xc84a3a, 0xe0a126), (.048, 0x3f8a5a, 0x2f3f6e)): bands(p, [(x + .004, -.185, z + .044), (x, -.16, z + .044), (x, -.10, z + .045), (x, -.05, z + .045), (x, -.02, z + .044), (x, -.010, z + .044)], [.018, .044, .050, .050, .042, .012], (d, d, d, c, c, SNOW, c, SNOW, c, c, d, d, d, d), CLOTH, 11, 3, 1)
    return p


# ================================================================== the mug
ENAM, COFF, COFF2 = 0x5a8fae, 0x4a2814, 0x2e180c


def wrap(o, r, z0, lift=.008):
    """Bends flat letters (made round x = 0, z = 0 at the back, y = 0) round a mug of radius r(z)."""
    co, _ = arr(o.data); a = PI - co[:, 0] / r(z0) * 1; z = co[:, 2] + z0; R = np.array([r(q) for q in z]) + lift; o.data.vertices.foreach_set("co", np.c_[np.sin(a) * R * 1, np.cos(a) * R, z].ravel()); o.data.update()
    if sum(f.normal.y * f.area for f in o.data.polygons) > 0: o.data.flip_normals()


def mug():
    p = B("s_en_mug"); rad = lambda z: .60 + .06 * math.sin(max(0, min(1, z / 1.9)) * PI * .8) + .02 * z / 2
    def enamel(co, no):
        n = fbm(co, 2.4); c = mix(rgb(ENAM)[None] * (1 + .07 * n)[:, None], rgb(0x3f6c8c)[None], ss(.7, .0, co[:, 2]) * .6); c = np.where((co[:, 2] > 1.86)[:, None], rgb(SNOW)[None], c); r = np.hypot(co[:, 0], co[:, 1]); return np.where(((r < .585) & (co[:, 2] > 1.0))[:, None], rgb(0xa88a68)[None], c)
    P = [(1e-5, .03), (.46, .03), (.48, .0), (.54, .0), (.575, .04)] + [(rad(z), z) for z in (.12, .3, .55, .8, 1.05, 1.3, 1.55, 1.75, 1.85)] + [(rad(1.88) + .012, 1.875), (rad(1.95) + .02, 1.95), (rad(1.98), 1.99), (.61, 2.0), (.582, 1.985), (.575, 1.93), (.570, 1.76)]
    b = p.lathe(P, enamel, PLASTIC, 36); on = Skin(b)
    p.lathe([(.575, 1.785), (.50, 1.775), (.30, 1.78), (1e-5, 1.785)], lambda co, no: mix(np.repeat(rgb(COFF)[None], len(co), 0), rgb(0xa8784a)[None], ss(.45, .56, np.hypot(co[:, 0], co[:, 1]) + .08 * fbm(co, 5))), WET, 24)
    for x, y, r in ((.1, -.2, .07), (.2, -.12, .045), (-.25, .1, .06), (-.16, .2, .035)): p.lathe([(r, 0), (r * .8, r * .4), (1e-5, r * .55)], 0xb88a5c, WET, 9, T((x, y, 1.775)))
    # what ran over and dried
    for i, (a, L, w) in enumerate(((-.95, .75, .10), (-.72, .38, .075), (.80, .50, .085), (1.02, .95, .10), (2.4, .62, .10), (2.75, 1.05, .11), (-2.2, .45, .09))):
        q = [on.round(a + .02 * sin(j * 2 + i), 1.955 - L * j / 5)[0] for j in range(6)]; p.ribbon(on, q, [w * 1.7, w, w * .72, w * .70, w * 1.05, w * .55], lambda co, no: mix(np.repeat(rgb(0x6a3c1e)[None], len(co), 0), rgb(COFF2)[None], ss(.2, -.2, fbm(co, 6)) * .7), WET, .030, 2)
        c, no = on.round(a + .02 * sin(10 + i), 1.955 - L); p.blot(on, c, w * .55, 0x54301a, WET, .034, 10, i, 1, 1.25)
    p.ring(.585, .018, 0x6a3c1e, MATTE, 30, 4, T((0, 0, 1.84)))
    for i, (a, z, r) in enumerate(((-.28, 1.93, .05), (.62, .10, .06), (-1.9, 1.2, .045), (1.75, .5, .05))): c, _ = on.round(a, z); p.chip(on, c, r, i, 0x3a3f46, 0x23252a)
    # the handle, on the hip like an elbow
    H = [(.60, 0, 1.52), (.80, 0, 1.60), (1.00, 0, 1.46), (1.06, 0, 1.12), (.98, 0, .80), (.80, 0, .62), (.60, 0, .56)]; q = smooth(H, 3); rows = []
    for j, c in enumerate(q): t = (q[min(len(q) - 1, j + 1)] - q[max(0, j - 1)]).normalized(); s = V((0, 1, 0)); u = t.cross(s); f = 1 + .35 * abs(j / (len(q) - 1) * 2 - 1) ** 4; rows.append([c + s * cos(a) * .115 * f + u * sin(a) * .068 * f for a in [i / 10 * TAU for i in range(10)]])
    loft(p, rows, enamel, PLASTIC)
    # ------ the face
    lid = 0x4a7c9a
    for s in (-1, 1):
        p.eye(T((s * .215, .555, 1.29)) @ rz(-s * .32) @ D(.158, .13, .162), (-s * .10, .0), iris=0xa8641e, lid=lid, lidk=PLASTIC, up=.20, low=.60, slant=-s * .44, seg=18, pupil=.30, ir=.52)
        F = lambda x, z, d: on.front(s * x, z)[0] + V((0, d, 0)); p.clay(lambda q: q.tube(smooth([F(.045, 1.40, .045), F(.16, 1.455, .075), F(.30, 1.535, .06), F(.42, 1.555, .015)], 3), [.055, .066, .074, .078, .078, .072, .062, .048, .03, .018], 0, 0, 9), 0x32566e, PLASTIC, 150, .022, 1)
        p.rope([F(.09, 1.095, .0), F(.20, 1.075, .012), F(.31, 1.105, .0)], [.008, .022, .008], lid, PLASTIC, 6, 3)   # bags: too little sleep
    p.clay(lambda q: (q.ball(0, .69, 1.08, .098, .085, .080, seg=14, rings=9), q.ball(-.075, .665, 1.06, .045, .05, .04), q.ball(.075, .665, 1.06, .045, .05, .04), q.tube([(0, .64, 1.24), (0, .68, 1.12)], [.03, .05], 0, 0, 8)), 0x6a9fbe, PLASTIC, 240, .022, 2)
    mouth(p, on, [(-.27, .70), (-.17, .825), (0, .870), (.17, .825), (.27, .70), (.13, .752), (0, .772), (-.13, .752)], 0x4a7c9a, 0x2a1018, .034, .042, PLASTIC, None, 3)
    def tooth(x, z, w, h): c, no = on.front(x, z); p.box(w, .03, h, c.x, c.y + .012, c.z, SNOW, WET, .010, rz(-x / .62))
    tooth(-.055, .822, .075, .055); tooth(.035, .825, .075, .05)
    # ------ the arm and the spoon it fences with
    sh, el, ha = V((-.60, .10, .98)), V((-.92, .34, .74)), V((-.86, .72, .92)); p.rope([sh, (sh + el) / 2 + V((-.03, 0, -.02)), el, (el + ha) / 2 + V((-.02, .02, -.01)), ha], [.085, .078, .075, .070, .075], enamel, PLASTIC, 10, 3)
    d = V((.10, .30, .95)).normalized(); d = V((-.12, .22, .97)).normalized(); g = ha + V((.01, .07, .03)); 
    def fist(q):
        q.ball(*(ha + V((0, .05, .02))), .115, .11, .125, seg=14, rings=9)
        for i in range(4): c = g + d * (.085 - i * .062); q.tube([c + V((-.10, -.02, 0)), c + V((-.095, .075, 0)), c + V((0, .115, 0)), c + V((.085, .07, 0)), c + V((.075, .0, 0))], [.037, .039, .039, .037, .034], 0, 0, 8)
        q.tube([ha + V((.06, 0, .10)), g + d * .15 + V((.05, .03, 0)), g + d * .155 + V((-.03, .075, 0))], [.045, .042, .034], 0, 0, 8)
    p.clay(fist, enamel, PLASTIC, 520, .021, 1)
    top = g + d * .74; p.rope([g - d * .34, g - d * .30, g + d * .1, g + d * .45, top], [.050, .042, .026, .023, .034], STEEL, METAL, 8, 3); p.ball(*(g - d * .34), .062, .038, .062, STEEL, METAL, 10, 6)
    m = T(top + d * .19) @ aim(d) @ rz(.0); vs, fs = [], []; n = 16   # the bowl
    prof = [(0, -.055), (.55, -.040), (.88, -.012), (1.0, .012), (.93, .018), (.80, .002), (.5, -.024)]; rows = [[m @ V((sin(a) * .135 * r * (1 - .10 * cos(a)), y, cos(a) * .215 * r)) for a in [i / n * TAU for i in range(n)]] for r, y in prof[1:]]; loft(p, rows, lambda co, no: rgb(0xa4adb6)[None] * (1 + .07 * fbm(co, 5))[:, None], METAL, True, True)
    p.blot(Skin(p.parts[-1][0]), m @ V((.02, .05, -.05)), .06, 0x5a3018, WET, .008, 10, 3)
    w = p.text("MONDAY", .30, T((0, 0, 0)) @ rz(PI), SNOW, PLASTIC); wrap(w, rad, .98); w = p.text("AGAIN", .17, T((0, 0, 0)) @ rz(PI), SNOW, PLASTIC); wrap(w, rad, .72)
    return p


def mugclean():
    p = B("s_en_mugclean"); rad = lambda z: .090 + .009 * sin(max(0, min(1, z / .285)) * PI * .8) + .003 * z / .3
    en = lambda co, no: np.where((co[:, 2] > .279)[:, None], rgb(0xe6e2d8)[None], np.where(((np.hypot(co[:, 0], co[:, 1]) < .0875) & (co[:, 2] > .05))[:, None], rgb(0xdedad0)[None], mix(np.repeat(rgb(0x6fb4d8)[None], len(co), 0), rgb(0x4f94bc)[None], ss(.12, .0, co[:, 2]) * .5)))
    b = p.lathe([(1e-5, .005), (.068, .005), (.070, 0), (.080, 0), (.086, .007)] + [(rad(z), z) for z in (.03, .08, .13, .18, .23, .275)] + [(rad(.28) + .003, .282), (rad(.29) + .003, .293), (.094, .300), (.088, .297), (.0865, .28), (.084, .04), (.07, .022), (1e-5, .02)], en, WET, 24); on = Skin(b)
    H = [(.090, 0, .232), (.125, 0, .242), (.152, 0, .215), (.158, 0, .165), (.145, 0, .118), (.118, 0, .092), (.088, 0, .084)]; q = smooth(H, 2)
    loft(p, [[c + V((0, 1, 0)) * cos(a) * .017 + (q[min(len(q) - 1, j + 1)] - q[max(0, j - 1)]).normalized().cross(V((0, 1, 0))) * sin(a) * .010 for a in [i / 8 * TAU for i in range(8)]] for j, c in enumerate(q)], en, WET)
    F = lambda x, z, d=.002: on.front(x, z)[0] + V((0, d, 0))
    for s in (-1, 1):
        p.eye(T((s * .034, .084, .190)) @ rz(-s * .32) @ D(.021, .018, .026), (0, .06), iris=0xa8641e, lid=0x5ca2c8, lidk=WET, up=.72, low=.55, slant=s * .10, seg=11, pupil=.36, ir=.62); p.rope([F(s * .018, .228), F(s * .036, .236), F(s * .056, .226)], [.0025, .0045, .0015], 0x32566e, PLASTIC, 5, 3); c = F(s * .060, .145, -.006); p.ball(c.x, c.y, c.z, .014, .008, .010, 0xe08a80, PLASTIC, 8, 5, rz(-s * .6))
    mouth(p, on, [(-.036, .138), (0, .131), (.036, .138), (.024, .108), (0, .098), (-.024, .108)], 0x5ca2c8, 0x5a1a24, .0035, .0045, WET, (0, -.008, .016, .009), 3)
    # it shines
    for a, z, r in ((-.86, .240, .021), (-1.10, .205, .011)):
        c, no = on.round(a, z); p.poly([(sin(i / 8 * TAU) * r * (1 if i % 2 == 0 else .28), cos(i / 8 * TAU) * r * (1.25 if i % 2 == 0 else .28)) for i in range(8)], .003, T(c + no * .005) @ rz(-a), 0xf6f4ee, WET, False)
    return p


# ================================================================== the letter
def envelope():
    p = B("s_en_envelope"); PAP, PAP2, FLAP = 0xcdb98e, 0xa88f60, 0xd6c49c; W, H = 1.03, 1.47
    bulge = lambda x, z: .075 * max(0, (1 - (x / 1.05) ** 4)) ** .6 * max(0, (1 - ((z - .75) / .76) ** 4)) ** .6 + .035
    N, M = 18, 12; vs, fs = [], []; X = lambda i, j: ((i / N * 2 - 1) * W, .02 + j / M * H)
    for s in (1, -1): vs += [V((x, s * (bulge(x, z) + .010 * noise.noise(V((x * 3, s * 2, z * 3)))), z)) for j in range(M + 1) for i in range(N + 1) for x, z in [X(i, j)]]
    w = N + 1; off = w * (M + 1)
    for j in range(M):
        for i in range(N): a = j * w + i; fs += [(a, a + 1, a + w + 1, a + w), (off + a, off + a + w, off + a + w + 1, off + a + 1)]
    ed = [i for i in range(w)] + [j * w + N for j in range(1, M + 1)] + [M * w + i for i in range(N - 1, -1, -1)] + [j * w for j in range(M - 1, 0, -1)]
    fs += [(ed[i], ed[(i + 1) % len(ed)], off + ed[(i + 1) % len(ed)], off + ed[i]) for i in range(len(ed))]
    paper = lambda co, no: mix(rgb(PAP)[None] * (1 + .07 * fbm(co, 3))[:, None], rgb(PAP2)[None], np.maximum(ss(.80, 1.03, np.abs(co[:, 0])), np.maximum(ss(.16, .0, co[:, 2]), ss(1.38, 1.5, co[:, 2]))) * .55)
    b = p.mesh(vs, fs, paper, MATTE, None, True, 1.0, True); on = Skin(b)
    # the side and bottom folds, seen as raised edges
    for P in ([(-1.0, .06), (-.55, .42), (-.16, .70)], [(1.0, .06), (.55, .42), (.16, .70)]): p.ribbon(on, [on.front(x, z)[0] for x, z in P], .035, 0xb8a274, MATTE, .014, 4)
    # the flap: down, sealed, its fold a little up at the edges
    F0 = lambda x, z, d=0: on.front(x, z)[0] + V((0, d, 0)); TIP = .56
    def fl(u, v): x = (u * 2 - 1); z = 1.475 - v * (1.475 - TIP); xx = x * 1.02 * (1 - v ** 1.25 * .97) ; return F0(xx, z, .020 + .020 * abs(x) ** 3 + .012 * v)
    fp = p.cloth(16, 9, fl, lambda co, no: mix(rgb(FLAP)[None] * (1 + .06 * fbm(co, 4))[:, None], rgb(0xb49a66)[None], ss(1.36, 1.48, co[:, 2]) * .6), MATTE, .020, None, .9); fo = Skin(fp, b)
    # wax: a red nose
    c, no = fo.front(0, .66); m = T(c + V((0, .012, 0))) @ rx(-PI / 2); n = 20; rows = [[m @ V((cos(a) * r * (1 + .07 * sin(a * 3 + 1) + .05 * sin(a * 5)), sin(a) * r * (1 + .06 * cos(a * 4)), h)) for a in [i / n * TAU for i in range(n)]] for r, h in ((.135, -.02), (.142, .015), (.125, .042), (.100, .046), (.092, .030))]; loft(p, rows, mottle(0xb02228, .08, 9), WET, False, True)
    p.poly([(0, -.055), (.055, .0), (.052, .032), (.028, .046), (0, .026), (-.028, .046), (-.052, .032), (-.055, .0)], .016, m @ rx(PI / 2) @ T((0, .036, 0)), 0xd04a48, WET, False)
    # ------ eyes, squinting over the flap
    for s in (-1, 1):
        c, _ = fo.front(s * .275, 1.10); p.eye(T((s * .275, c.y - .035, 1.10)) @ rz(-s * .10) @ D(.165, .12, .150), (-s * .20, -.05), iris=0x4a78a8, lid=0xc4ae80, lidk=MATTE, up=.10, low=.36, slant=-s * .20, seg=18, pupil=.30, ir=.52)
        G = lambda x, z, d=.02: fo.front(s * x, z)[0] + V((0, d, 0)); p.clay(lambda q: q.tube(smooth([G(.075, 1.215), G(.19, 1.235, .035), G(.34, 1.315, .035), G(.48, 1.315, .015)], 3), [.035, .044, .050, .052, .052, .048, .042, .034, .022, .012], 0, 0, 8), 0x5a4024, HAIR, 140, .017, 1, lambda co, no: .008 * np.sin(co[:, 0] * 90 - co[:, 2] * 40))
        for z, L in ((.955, .11), (.925, .07)): p.rope([G(.275 - L, z + .012, .0), G(.275, z - .012, .006), G(.275 + L, z + .016, .0)], [.004, .010, .004], 0xa88f60, MATTE, 5, 3)
        for i in range(2): p.rope([G(.47 + .02 * i, 1.12 - .045 * i, .0), G(.53 + .02 * i, 1.125 - .06 * i, .003)], [.003, .008], 0xa88f60, MATTE, 5, 1)
    p.rope([F0(-.23, .375, .004), F0(-.10, .440, .010), (F0(.07, .430, .010)), F0(.24, .345, .004)], [.007, .023, .023, .007], 0x4a2a1c, WET, 6, 4); p.rope([F0(-.10, .350, .0), F0(0, .345, .008), F0(.12, .325, .0)], [.004, .018, .004], 0xb8a274, MATTE, 5, 3)
    # ------ URGENT-ISH, stamped by somebody in a hurry (seen from the front: right of the mouth)
    sx, sz, sa = -.605, .300, .16; m = ry(sa); TT = lambda x, z: F0(sx + (m @ V((x, 0, z))).x, sz + (m @ V((x, 0, z))).z)
    q = [(-.335, -.095), (.335, -.095), (.335, .095), (-.335, .095)]; loop = [V((q[i][0], 0, q[i][1])).lerp(V((q[(i + 1) % 4][0], 0, q[(i + 1) % 4][1])), t / 4) for i in range(4) for t in range(4)] + [V((q[0][0], 0, q[0][1]))]; p.ribbon(on, [TT(a.x, a.z) for a in loop], .020, 0xc02a22, MATTE, .009, 1, True, soft=False)
    o = p.text("URGENT-ISH", .112, I4, 0xc02a22, MATTE); co, _ = arr(o.data); co2 = np.array([TT(a[0], a[2]) + V((0, .009, 0)) for a in co]); o.data.vertices.foreach_set("co", co2.ravel()); o.data.update(); p._out(o, (0, 1, 0))
    # ------ paper arms: folded like a fan, hands cut out with scissors
    for s in (-1, 1):
        A = smooth([(s * .98, .03, .80), (s * 1.16, .16, .66), (s * 1.24, .36, .62), (s * 1.16, .58, .74)] if s > 0 else [(s * .98, .03, .80), (s * 1.17, .10, .92), (s * 1.26, .26, 1.08), (s * 1.24, .40, 1.24)], 5); n = len(A) - 1
        def arm(u, v, A=A, n=n): i = min(n, round(u * n)); t = (A[min(n, i + 1)] - A[max(0, i - 1)]).normalized(); w_ = t.cross(V((0, 1, 0)) if abs(t.y) < .7 else V((0, 0, 1))).normalized(); o_ = w_.cross(t); return A[i] + w_ * (v - .5) * .17 + o_ * (.034 if i % 2 else -.034)
        p.cloth(n, 1, arm, lambda co, no: rgb(FLAP)[None] * (1 + .05 * fbm(co, 5))[:, None], MATTE, .012, None, .4)
        t = (A[-1] - A[-3]).normalized(); f = V((0, 1, 0)); x_ = f.cross(t).normalized() * s; y_ = t.cross(x_).normalized(); m = Matrix((x_, y_, t)).transposed().to_4x4(); m = T(A[-1] - t * .02) @ m
        HP = [(-.055, 0), (.055, 0), (.085, .06), (.155, .085), (.175, .125), (.145, .150), (.085, .130), (.095, .190), (.090, .275), (.060, .300), (.035, .275), (.030, .215), (.015, .300), (-.015, .320), (-.040, .295), (-.040, .215), (-.060, .270), (-.090, .275), (-.105, .240), (-.095, .110)]; p.poly(HP, .030, m, 0xdccca6, MATTE)
    # ------ the back: an address, a stamp with a duck, a postmark
    Bk = lambda x, z, d=0: on.front(x, z, -1)[0] - V((0, d, 0))
    for z, a, c in ((.80, -.45, .35), (.64, -.45, .28), (.48, -.45, .05)): p.ribbon(on, [Bk(a + (c - a) * i / 14, z + .014 * sin(i * 2.3 + z * 9), .0) for i in range(15)], .022, 0x3a4a6a, MATTE, .007, 1)
    q = [(.60, 1.00), (.90, 1.00), (.90, 1.36), (.60, 1.36)]; pts = []
    for i in range(4):
        for t in range(6): a, c = V((q[i][0], 0, q[i][1])), V((q[(i + 1) % 4][0], 0, q[(i + 1) % 4][1])); e = a.lerp(c, t / 6); k = .012 if t % 2 else 0; o_ = (V((.75, 0, 1.18)) - e).normalized() * k; pts.append(Bk(e.x + o_.x, e.z + o_.z))
    p.patch(on, pts, SNOW, MATTE, .010, (0, 1, 0)); p.patch(on, [Bk(x, z) for x, z in ((.63, 1.035), (.87, 1.035), (.87, 1.325), (.63, 1.325))], 0x5aa0b8, MATTE, .016, (0, 1, 0), (1,)); 
    for x, z, a, c_, col in ((.76, 1.13, .075, .050, 0xe8c040), (.71, 1.20, .040, .040, 0xe8c040), (.662, 1.195, .022, .013, 0xd8702a)): c = Bk(x, z, .012); p.ball(c.x, c.y, c.z, a, .010, c_, col, MATTE, 12, 4)
    c = Bk(.71, 1.21, .024); p.ball(c.x, c.y, c.z, .006, .004, .007, INK, WET, 5, 3)
    for r in (.13, .095): p.ribbon(on, [Bk(.50 + cos(a) * r, 1.16 + sin(a) * r) for a in [i / 20 * TAU for i in range(21)]], .011, 0x4a4458, MATTE, .020, 1, soft=False)
    return p


def letteropen():
    p = B("s_en_letteropen"); U = lambda u, v: (-u, -v)   # u to the reader's right, v up the page
    # the envelope it came in, below, flap open
    e = p.cloth(8, 6, lambda a, b: ((a - .5) * .33 + .015, (b - .5) * .23 - .085, .006 + .004 * sin(a * 5 + b * 3)), mottle(0xcdb98e, .08, 12), MATTE, .006); p.poly([(-.15, 0), (.18, 0), (.03, .085), (0, .085)], .004, T((0, -.198, .006)) @ rx(PI / 2) @ D(1, 1, 1), 0xb8a274, MATTE)
    p.lathe([(.020, 0), (.021, .004), (.015, .008), (1e-5, .006)], 0xb02228, WET, 11, T((.035, -.262, .008)) @ rz(.4))
    W, H = .40, .30; hz = lambda x, y: .017 + .017 * abs(sin((y / H + .5) * PI * 1.5)) ** 1.0 * .55 + .010 * (abs(x) / .2) ** 3
    sh = p.cloth(10, 12, lambda a, b: ((a - .5) * W, (b - .5) * H + .02, hz((a - .5) * W, (b - .5) * H)), lambda co, no: rgb(0xd6d0c0)[None] * (1 + .04 * fbm(co, 9))[:, None], MATTE, .005); on = Skin(sh)
    P = lambda u, v: V((-u, -v + .02, .2)); dn = (0, 0, -1)
    def flat(pts, col, off=.003, k=MATTE, puff=0): return p.patch(on, [P(u, v) for u, v in pts], col, k, off, dn, (1, .6) if puff else (1,), -.002, puff)
    def line(pts, w, col, n=3): return p.ribbon(on, [on.ray(P(u, v), dn)[0] for u, v in pts], w, col, MATTE, .003, n)
    # a tooth, very pleased
    c, d = -.098, .030; TO = [(-.050, .040), (-.028, .056), (0, .046), (.028, .056), (.050, .040), (.050, .005), (.040, -.030), (.026, -.058), (.014, -.050), (0, -.020), (-.014, -.050), (-.026, -.058), (-.040, -.030), (-.050, .005)]
    flat([(c + u * 1.14, d + v * 1.12) for u, v in TO], 0x5a8fae, .003); flat([(c + u, d + v) for u, v in TO], 0xf0ece2, .007, WET, .004)
    for s in (-1, 1): q, _ = on.ray(P(c + s * .017, d + .014), dn); p.ball(q.x, q.y, q.z + .011, .0055, .007, .003, INK, WET, 7, 4); q, _ = on.ray(P(c + s * .032, d + .000), dn); p.ball(q.x, q.y, q.z + .009, .006, .004, .002, 0xe08a80, MATTE, 7, 3)
    p.ribbon(on, [on.ray(P(c + u, d + v), dn)[0] for u, v in ((-.013, .000), (0, -.007), (.013, .000))], .005, 0x5a1a24, WET, .013, 2)
    # a birthday cake
    c, d = .092, .010; flat([(c + u, d + v) for u, v in ((-.066, -.052), (.066, -.052), (.074, -.043), (-.074, -.043))], 0x7ab0c8, .006); flat([(c + u, d + v) for u, v in ((-.056, -.044), (.056, -.044), (.056, .012), (-.056, .012))], 0xc88a4a, .006)
    flat([(c + u, d + v) for u, v in ((-.058, .018), (.058, .018), (.058, -.004), (.044, -.016), (.030, -.004), (.014, -.020), (0, -.004), (-.016, -.018), (-.030, -.004), (-.044, -.014), (-.058, -.004))], 0xe08aa4, .009); line([(c - .054, d - .030), (c + .054, d - .030)], .007, 0xf0ece2, 5)
    for i, u in enumerate((-.034, 0, .034)):
        flat([(c + u - .005, d + .017), (c + u + .005, d + .017), (c + u + .005, d + .048), (c + u - .005, d + .048)], (0x4a9ac0, 0xe0a126, 0x6aaa44)[i], .009); flat([(c + u - .006, d + .056), (c + u, d + .050), (c + u + .006, d + .056), (c + u, d + .072)], 0xf0a020, .009, WET)
    line([(-.012, .02), (.012, .02)], .006, 0xc83a4a, 2); line([(0, .008), (0, .032)], .006, 0xc83a4a, 2)   # tooth + cake = your dentist, happy birthday
    for v, a, b in ((.112, -.15, .06), (-.082, -.15, .13), (-.104, -.15, .10), (-.126, -.15, -.02)): line([(a + (b - a) * i / 8, v + .0025 * sin(i * 2.2 + v * 50)) for i in range(9)], .0055, 0x3a4a6a, 1)
    line([(.09, -.128), (.105, -.114), (.112, -.130), (.128, -.112), (.150, -.126)], .005, 0xb02228, 2); return p


# ================================================================== the volume knob
def knob():
    p = B("s_en_knob"); N = 64; R0 = 2.3
    rows = []
    for r, z, g in ((2.02, .0, 0), (2.20, .0, 0), (2.27, .05, .3), (2.29, .12, 1), (2.27, .62, 1), (2.24, .72, .6), (2.18, .80, 0), (2.10, .845, 0)): rows.append([V((sin(i / (2 * N) * TAU) * (r - .075 * g * (i % 2)), cos(i / (2 * N) * TAU) * (r - .075 * g * (i % 2)), z)) for i in range(2 * N)])
    loft(p, rows, lambda co, no: mix(rgb(0x34323e)[None] * (1 + .10 * fbm(co, 2))[:, None], rgb(0x5a5866)[None], ss(.45, .85, co[:, 2]) * .6), PLASTIC, False, False, None, .7, False); o = p.parts[-1][0]
    if sum(f.normal.dot(V((f.center.x, f.center.y, 0))) * f.area for f in o.data.polygons) < 0: o.data.flip_normals()
    brush = lambda co, no: rgb(0xa8acb4)[None] * (1 + .10 * np.array([noise.noise(V((r * 26, a * .8, 0))) for r, a in zip(np.hypot(co[:, 0], co[:, 1]), np.arctan2(co[:, 0], co[:, 1]))]) + .13 * np.cos(np.arctan2(co[:, 0], co[:, 1]) * 2 + .7))[:, None]
    p.lathe([(2.12, .83), (2.10, .875), (2.04, .900), (1.9, .900), (1.72, .899), (1.55, .898), (1.38, .897), (1.2, .896), (1.0, .895), (.8, .894), (.62, .893), (.58, .872), (.52, .868), (.3, .862), (1e-5, .860)], brush, METAL, 56).data.set_sharp_from_angle(angle=.5)
    for r, z in ((1.98, .900), (.60, .895)): p.ring(r, .016, 0x70747e, METAL, 48, 3, T((0, 0, z)))
    # the white line that says how loud
    p.box(.17, .98, .05, 0, 1.19, .905, 0xe6e2d8, PLASTIC, .018)
    p.poly([(-.085, -.10), (.085, -.10), (.085, .30), (-.085, .30)], .02, T((0, 2.262, .32)), 0xe6e2d8, PLASTIC)
    # push bars: clamps, a steel tube, a rubber grip with finger ridges
    for q in range(4):
        keep = p.M; p.M = rz(q * PI / 2); Z = .95
        p.tube([(0, 1.80, Z), (0, 2.5, Z), (0, 3.04, Z)], .048, 0xb0b6be, METAL, 10); p.lathe([(.048, 0), (.075, .012), (.080, .04)] + [(r, .06 + i * .045) for i in range(8) for r in [.080 if i % 2 else .068]] + [(.084, .42), (.084, .455), (.06, .47), (1e-5, .472)], (0xc8321f, 0xc8321f, 0xc8321f, 0xc8321f)[q], PLASTIC, 12, T((0, 2.628, Z)) @ rx(-PI / 2))
        for y in (1.90, 2.08): p.box(.26, .10, .03, 0, y, .912, 0x5a5e68, METAL, .010); p.box(.13, .10, .11, 0, y, .955, 0x5a5e68, METAL, .022); [p.hexbolt(T((s * .098, y, .925)), .020, 0xd0a04a) for s in (-1, 1)]
        p.lathe([(.052, 0), (.062, .01), (.062, .05), (.05, .06)], 0x5a5e68, METAL, 10, T((0, 2.24, Z)) @ rx(-PI / 2)); p.M = keep
    txt(p, "MAX?", .26, T((0, .10, .866)) @ rz(PI), 0xc8321f, PLASTIC); txt(p, "volume", .15, T((0, -.14, .866)) @ rz(PI), 0x4a4e58, PLASTIC)
    return p


def knobbase():
    p = B("s_en_knobbase"); N = 72
    p.lathe([(2.0, .02), (2.0, .100), (2.08, .115), (2.36, .115), (2.40, .100), (2.46, .100), (2.50, .120), (2.9, .120), (3.3, .120), (3.72, .120), (3.82, .108), (3.88, .070), (3.90, .02), (3.88, .0)], lambda co, no: mix(rgb(0x3f4654)[None] * (1 + .08 * fbm(co, 1.6))[:, None], rgb(0x2a2e3a)[None], ss(2.62, 2.4, np.hypot(co[:, 0], co[:, 1]))), PLASTIC, N).data.set_sharp_from_angle(angle=.5)
    p.ring(3.80, .022, GOLD, METAL, N, 4, T((0, 0, .112)))
    for k in range(12):
        a = math.radians(27.5 * k); m = rz(-a); c = mix(rgb(0x5ab84a)[None], rgb(0xe0b02a)[None], [min(1, k / 6)])[0]; c = mix(c[None], rgb(0xd0281c)[None], [max(0, (k - 6) / 5)])[0]; L = .34 if k % 11 else .46
        p.box(.10 if k < 11 else .14, L, .05, 0, 0, 0, tuple(c), PLASTIC, .014, m @ T((0, 3.02, .130))); txt(p, str(k), .30 if k < 11 else .40, m @ T((0, 3.46, .1235)), tuple(c), PLASTIC)
        if k < 11:
            for t in (1, 2, 3): p.box(.035, .14, .03, 0, 0, 0, 0xb8bcc4, PLASTIC, 0, rz(-(a + math.radians(27.5) * t / 4)) @ T((0, 2.94, .124)))
    # how quiet, how loud: a wedge that grows round the ring
    n = 44; A = math.radians(302.5); vs = [(sin(i / n * A) * r, cos(i / n * A) * r, .1225) for i in range(n + 1) for r in (2.60, 2.61 + .13 * i / n)]; o = p.mesh(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], lambda co, no: mix(mix(np.repeat(rgb(0x5ab84a)[None], len(co), 0), rgb(0xe0b02a)[None], ss(0, 2.6, np.arctan2(co[:, 0], co[:, 1]) % TAU)), rgb(0xd0281c)[None], ss(2.6, 5.2, np.arctan2(co[:, 0], co[:, 1]) % TAU)), PLASTIC, None, False); p._out(o, (0, 0, 1))
    for a in (315, 330, 345): p.hexbolt(rz(-math.radians(a)) @ T((0, 3.45, .118)), .055, GOLD, METAL, 0x5a5e68)
    return p


def beastglow():
    """The bright part of the beast's eyes alone, a hair in front of them, same origin: for a glowing material on top (optional)."""
    p = B("s_en_beastglow")
    for s in (-1, 1):
        dr = V((-s * .13, 1, -.03)).normalized(); p.lathe([(sin(t) * 1.012, cos(t) * 1.012) for t in (1.25, 1.0, .75, .55, .36)], 0xffe98a, WET, 18, T((s * .39, BEASTY[0], 3.02)) @ rz(-s * .16) @ D(.350, .27, .365) @ aim(dr))
    return p


SETS = dict(whatif=(whatif,), gift=(gift, giftlid, giftleg), front=(front,), pots=(pot,), plants=(plant0, plant1, plant2, plant3, plant4), beast=(beast, beastglow), laundry=(laundry, folded), mug=(mug, mugclean), envelope=(envelope, letteropen), knob=(knob, knobbase))
MOST = {"s_en_" + k: n for k, n in dict(whatif=3850, gift=3000, giftlid=1250, giftleg=950, front=5500, pot=2100, plant0=2050, plant1=2200, plant2=1450, plant3=2200, plant4=1700, beast=5100, beastglow=200, laundry=6300, folded=1750, mug=4500, mugclean=1450, envelope=3700, letteropen=1150, knob=3600, knobbase=2100).items()}
DIST = {"s_en_whatif": .12, "s_en_gift": .2, "s_en_giftlid": .15, "s_en_giftleg": .06, "s_en_front": .35, "s_en_pot": .12, "s_en_plant0": .15, "s_en_plant1": .12, "s_en_plant2": .12, "s_en_plant3": .12, "s_en_plant4": .1, "s_en_beast": .8, "s_en_laundry": .35, "s_en_folded": .08,
        "s_en_mug": .3, "s_en_mugclean": .05, "s_en_envelope": .2, "s_en_letteropen": .04, "s_en_knob": .5, "s_en_knobbase": .3}
# group: width of one copy, height, middle, turns
VIEW = dict(whatif=(.95, .85, 0, (0, 35, 90, 180)), gift=(1.0, 1.25, .5, (0, 35, 90, 180)), front=(5.0, 5.0, 2.3, (0, 35, 180, 215)), pots=(.62, .62, .22, (0, 35, 90, 180)), plants=(3.6, 2.2, 1.0, (0, 35, 180)), beast=(3.6, 4.6, 2.1, (0, 35, 90, 180)), laundry=(3.0, 2.7, 1.1, (0, 35, 90, 180)),
            mug=(3.0, 2.4, 1.0, (0, 35, 90, 180)), envelope=(3.2, 1.9, .75, (0, 35, 90, 180)), knob=(8.2, 5.0, .3, (0, 40)))


def stand(k, o):
    g = lambda n, m=I4: (o["s_en_" + n], m)
    if k == "gift": return [g("gift"), g("giftlid", T((0, -.04, .83)) @ rx(.18))] + [g("giftleg", T((s * .14, 0, .2))) for s in (-1, 1)]
    if k == "plants": return [g("plant%d" % i, T((x, 0, 0))) for i, x in enumerate((.35, 0, -.75, -1.35, 1.55))][:1] + [g("plant%d" % i, T((x, 0, 0))) for i, x in ((1, -.10), (2, -.62), (3, -1.35), (4, -.35 + .0))][:3] + [g("plant4", T((-.1, .9, 0)))]
    if k == "laundry": return [g("laundry"), g("folded", T((1.2, 1.2, 0)) @ D(1))]
    if k == "mug": return [g("mug"), g("mugclean", T((.9, .9, 0)))]
    if k == "envelope": return [g("envelope")]
    if k == "knob": return [g("knobbase"), g("knob", T((0, 0, .12)))]
    return [g(k if k != "pots" else "pot")]


def shade(objs):
    """bake(), but large flat faces with few corners get no smudges: a floor under the occlusion per surface class."""
    get = lambda o, n, w: (lambda a: (o.data.attributes[n].data.foreach_get("vector" if w == 3 else "value", a), a.reshape(-1, w))[1])(np.empty(len(o.data.vertices) * w)); was = [get(o, "_COL", 3) for o in objs]; bake(objs, DIST, low=.42)
    for o, c in zip(objs, was):
        k = get(o, "_MK", 1)[:, 0]; f = get(o, "_COL", 3).sum(1) / np.maximum(1e-6, c.sum(1)); lo = np.full(len(k), .45); lo[(k == PAINT) | (k == MATTE)] = .80; lo[k == WOOD] = .80; lo[(k == METAL) | (k == CLOTH) & (o.name in ("s_en_whatif", "s_en_gift"))] = .62; lo[k == PLASTIC] = .72; o.data.attributes["_COL"].data.foreach_set("vector", (c * np.maximum(f, lo)[:, None]).ravel())


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    shade(objs)
    for o in objs:
        if o.name in MOST: slim(o, MOST[o.name])
        if o.name in ("s_en_front", "s_en_knob", "s_en_knobbase", "s_en_giftlid"):   # flat things stay flat: the big faces decide
            m = o.modifiers.new("w", "WEIGHTED_NORMAL"); m.keep_sharp = True; m.weight = 90; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="w")
    if not want: write(OUT, objs)
    else: [print("PIECE", o.name, tris(o), "size", " ".join("%.2f..%.2f" % (min(v.co[i] for v in o.data.vertices), max(v.co[i] for v in o.data.vertices)) for i in range(3))) for o in objs]
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        for k in want or SETS: W, H, M, turns = VIEW[k]; sheet(os.path.join(shots, k + ".png"), stand(k, o), turns, H, W, M, 620)
        for n, W, H, M in (("folded", .7, .7, .22), ("mugclean", .42, .42, .15), ("letteropen", .6, .5, 0), ("giftleg", .4, .4, -.1)):
            if "s_en_" + n in o: sheet(os.path.join(shots, n + ".png"), [(o["s_en_" + n], rx(-.9) if n == "letteropen" else I4)], (0, 35, 180), H, W, M, 500)


if __name__ == "__main__": main()
