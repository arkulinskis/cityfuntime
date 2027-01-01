"""Three bosses from the rubble, sculpted (2027-01-01, docs/dev/boss-models.md): the Wrecking Belle (an opera house with a voice), the
Chairman of the Boards (an oak gentleman in a sandwich board) and General Delivery (an old soldier in a red mailbox), and what they throw.

    python -I tools/slots.py blender tools/models_boss5.py -- [belle chair post small] [--shots DIR]
        no names = all of them, writes theme/assets/mod-boss5.glb; names = only those, nothing written; --shots = a sheet per boss, quickly

A piece s_rb_<n> takes the place of K.shape('rb_<n>') in theme/assets/cft-rubble.js: same origin, size and front (+y here = the game's -z).
Limbs hang from their joint at 0; the soles stand on the ground (hip height below it). s_rb_postarm and the legs are used on both sides.
Faces move: s_rb_bellehead (and her lids and mouth) turn round the neck, 2.9 above the ground = their origin; s_rb_<id>lids = eyes shut, laid
over the open ones; s_rb_<id>mouth = an open mouth, laid over the closed one. chair and post: origin of the body.
The game's light is strong: white here is 0xc9c4b8, not 0xffffff. Seen from the front, x > 0 is on the LEFT. Q = how fine a piece is made.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-boss5.glb")
WHITE, SNOW, INK, GOLD, GOLD2, STEEL, IRON = 0xc9c4b8, 0xdedad0, 0x1d1a2c, 0xe0a126, 0xa86f14, 0x9aa3ad, 0x343944
sin, cos, V = math.sin, math.cos, Vector
SKINS, NECK = {}, 2.9     # the skins of the faces, for the lids and mouths that lie on them


class P(B):
    """The pen, finer: clay, turned and woven things get Q times as many triangles. end = a last move of the finished piece."""
    def __init__(self, name, q=2.1, end=None): super().__init__("s_rb_" + name); self.Q = q; self.end = end
    def clay(self, fn, col, k, tris, vox=.04, *a, **kw): return super().clay(fn, col, k, int(tris * self.Q), vox / self.Q ** .45, *a, **kw)
    def lathe(self, prof, col, k, seg=20, *a, **kw): return super().lathe(prof, col, k, round(seg * self.Q ** .5) if seg >= 12 else seg, *a, **kw)
    def ring(self, R0, r, col, k, seg=18, ts=5, *a, **kw): return super().ring(R0, r, col, k, round(seg * self.Q ** .5) if seg >= 12 else seg, ts + (self.Q > 1.5), *a, **kw)
    def cloth(self, nx, ny, *a, **kw): f = self.Q ** .5 if nx >= 7 else 1; return super().cloth(round(nx * f), ny if ny < 3 else round(ny * f), *a, **kw)


def mottle(c, amp=.1, s=3, dark=None, z0=0, z1=1):
    """One colour, uneven; another colour from z1 down to z0."""
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .8) if dark is not None else q
    return f


def grain(c, c2, axis=2, f=9, amp=.5):
    """Wood: long streaks along an axis."""
    def g(co, no):
        q = np.array(co) * f; q[:, axis] *= .12; n = np.array([noise.noise(Vector(a)) for a in q]); return mix(rgb(c)[None], rgb(c2)[None], np.clip(.35 + n * amp * 1.6, 0, 1))
    return g


def rbox(p, sx, sy, sz, m, col, k, r=.04, n=2):
    """A box with round edges: the six faces stay flat, the edges are smooth."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, .49 * min(sx, sy, sz)), segments=n, profile=.5, affect="EDGES"); me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free()
    es = {e for f in me.polygons if max(abs(a) for a in f.normal) > .9999 for e in f.edge_keys}; es = [tuple(sorted(e.vertices)) in es for e in me.edges]
    o = p.obj(me, col, k, True, 0, m); a = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE"); a.data.foreach_set("value", es); return o


class Tiles:
    """Many small pillows (bricks, stones) in one mesh: c = the middle, t = along, n = out."""
    def __init__(self): self.v, self.f, self.c = [], [], []
    def add(self, c, t, n, w, h, lift, col, sink=.02, inset=.022):
        t, n = V(t).normalized(), V(n).normalized(); b = n.cross(t); i = len(self.v); q = ((-1, -1), (1, -1), (1, 1), (-1, 1))
        for d, e in ((0, -sink * .4), (inset, lift)): self.v += [V(c) + t * (x * (w / 2 - d)) + b * (y * (h / 2 - d)) + n * e for x, y in q]
        self.f += [(i + j, i + (j + 1) % 4, i + 4 + (j + 1) % 4, i + 4 + j) for j in range(4)] + [(i + 4, i + 5, i + 6, i + 7)]
        a = rgb(col); self.c += [a * .82] * 4 + [a] * 4
    def done(self, p, k=MATTE): c = np.array(self.c); return p.mesh(self.v, self.f, lambda co, no: c, k)


BRICKS = (0xa8462c, 0xb9543a, 0x983c26, 0xc2644a, 0xad4a34, 0x8e3a2a)
def brickcol(rd): return rd.choice(BRICKS) if rd.random() > .05 else 0xd09a72


def strand(p, pts, r, col, hi, k=HAIR, turns=2.5, n=4, seg=8, deep=.22, lobes=2, end=.05):
    """A twisted curl along points: thick in the middle, light on its ridges."""
    seg = round(seg * p.Q ** .5); q = smooth(pts, n); m = len(q); vs, cs = [], []; up = None; a0, a1 = rgb(col), rgb(hi)
    for i, c in enumerate(q):
        t = (q[min(m - 1, i + 1)] - q[max(0, i - 1)]).normalized(); up = (t.orthogonal() if up is None else up - t * up.dot(t)).normalized(); s = t.cross(up); f = i / (m - 1)
        R0 = (r if not isinstance(r, (list, tuple)) else np.interp(f, np.linspace(0, 1, len(r)), r)) * (1 if i < m - 1 else end)
        for j in range(seg): a = j / seg * TAU; w = cos(lobes * a - f * turns * TAU); vs.append(c + (up * cos(a) + s * sin(a)) * (R0 * (1 + deep * w))); cs.append(a0 + (a1 - a0) * (.5 + .5 * w) ** 1.5)
    fs = [(i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg) for i in range(m - 1) for j in range(seg)] + [tuple(range(seg)), tuple(reversed(range((m - 1) * seg, m * seg)))]; cs = np.array(cs)
    return p.mesh(vs, fs, lambda co, no: cs, k, fix=True)


def loop(p, pts, r, col, k, seg=5):
    """A closed ring along points."""
    q = [V(a) for a in pts]; m = len(q); c0 = sum(q, V()) / m; vs = []
    for i, c in enumerate(q):
        t = (q[(i + 1) % m] - q[i - 1]).normalized(); o = (c - c0); o = (o - t * o.dot(t)).normalized(); u = t.cross(o); rr = r[i % len(r)] if isinstance(r, (list, tuple)) else r; vs += [c + (o * cos(j / seg * TAU) + u * sin(j / seg * TAU)) * rr for j in range(seg)]
    return p.mesh(vs, [(i * seg + j, (i + 1) % m * seg + j, (i + 1) % m * seg + (j + 1) % seg, i * seg + (j + 1) % seg) for i in range(m) for j in range(seg)], col, k, fix=True)


def rrect(w, h, r, n=3):
    return [(sx * (w / 2 - r) + cos(a0 + a / n * PI / 2) * r, sz * (h / 2 - r) + sin(a0 + a / n * PI / 2) * r) for sx, sz, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for a in range(n + 1)]
def oval(a, b, n=12): return [(cos(i / n * TAU) * a, sin(i / n * TAU) * b) for i in range(n)]
def star(r, n=5, q=.45): return [(sin(i * PI / n) * r * (1 if i % 2 == 0 else q), cos(i * PI / n) * r * (1 if i % 2 == 0 else q)) for i in range(2 * n)]
def line(p, pts, w, m, col, k=MATTE, th=.004): return p.tube([m @ V((x, th, z)) for x, z in pts], w * .5, col, k, 3)
def pearl(p, c, r, col=SNOW, k=WET, seg=8): return p.ball(*c, r, r, r, col, k, seg, 5 if seg > 6 else 4)


def envelope(p, m, w, h, seal=True, t=.03, col=0xd8ccb0):
    """A letter standing in the frame m, its back with the flap to +y."""
    rbox(p, w, t, h, m, mottle(col, .06, 4), CLOTH, t * .4, 1); e = t / 2
    p.poly([(-w / 2 + .01, h / 2 - .01), (0, -h * .08), (w / 2 - .01, h / 2 - .01)], t * .5, m @ T((0, e, 0)), 0xe6dcc4, CLOTH, False)
    for s in (-1, 1): line(p, [(s * w * .47, -h * .45), (s * w * .1, -h * .04)], t * .3, m @ T((0, e, 0)), 0xa89874)
    if seal: p.lathe([(w * .1, 0), (w * .095, t * .8), (w * .06, t * .9), (w * .055, t * .6), (1e-5, t * .7)], 0xb8281e, WET, 9, m @ T((0, e, -h * .04)) @ rx(-PI / 2))


def shut(p, m, lid, k, slant=0, lash=None, down=.62, w=.10):
    """An eye that is closed: a lid pulled down over the whole eye m, a crease, lashes (colour)."""
    f = m @ ry(slant) @ rx(-down); p.lathe([(1.02, -.10), (1.14, -.10), (1.20, -.02)] + [(1.20 * cos(a), 1.20 * sin(a)) for a in (.25, .55, .85, 1.15)] + [(1e-5, 1.20)], lid, k, 20, f)
    arc = lambda r, z, a: f @ V((sin(a) * r, cos(a) * r, z)); A = [-1.35 + i * .27 for i in range(11)]
    p.tube([arc(1.17, -.07, a) for a in A], [w * .25 * m.to_scale().x * 2] * 11, lash if lash is not None else lid, HAIR if lash is not None else k, 5)


def openmouth(p, on, c, rx_, rz_, lip, lipr, lipk, d=(0, -1, 0), off=.05, n=28, teeth=.34, tongue=True, sq=1.0, up=(0, 0, 1), deep=0x3c0a14, lipr2=None, clear=.068):
    """An open mouth laid over a closed one: a dark bowl, fat lips round it, teeth above, a tongue. c = (x, z) as seen along d; sq < 1 = squarer."""
    c3 = V(c); d = V(d).normalized(); U = V(up); S = U.cross(d).normalized(); at = lambda x, z, o: (lambda q: q[0] - d * o)(on.ray(c3 + S * x + U * z - d * 3, d))
    sp = lambda a: (math.copysign(abs(sin(a)) ** sq, sin(a)) * rx_, math.copysign(abs(cos(a)) ** sq, cos(a)) * rz_); rim = [sp(i / n * TAU) for i in range(n)]
    lev = min(at(x * t, z * t, 0).dot(d) for x, z in rim for t in (0, .5)) - clear   # the bowl bulges less than the face behind it
    pt = lambda x, z, o: (lambda q: q - d * (max(0, q.dot(d) - lev) + o))(at(x, z, off))
    vs = [pt(x * t, z * t, h) for t, h in ((1, .012), (.72, .0), (.4, -.004)) for x, z in rim] + [pt(0, 0, -.004)]; fs = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in (0, 1) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
    cs = np.array([rgb(0x7a1a26)] * n + [rgb(deep)] * n + [rgb(0x1a0408)] * (n + 1)); p._out(p.mesh(vs, fs, lambda co, no: cs, WET), -d)
    sk = [pt(x * 1.04, z * 1.04, 0) for x, z in rim] + [at(x * 1.10, z * 1.10, -.02) for x, z in rim]; p.mesh(sk, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], lip, lipk, fix=True)
    loop(p, [pt(x, z, .012) for x, z in rim], [lipr * (1 + .22 * cos(2 * i / n * TAU)) if lipr2 is None else lipr + (lipr2 - lipr) * (.5 - .5 * cos(i / n * TAU)) for i in range(n)], lip, lipk, 9)
    if teeth:
        m = 8
        for i in range(m):
            x0, x1 = [(-1 + 2 * (i + e) / m) * rx_ * .80 for e in (.06, .94)]; top = lambda x: rz_ * (1 - min(1, abs(x / rx_)) ** (2 / sq)) ** (sq / 2) * .92; h = rz_ * teeth * (1.15 if i in (3, 4) else 1)
            q = [(x0, top(x0)), (x1, top(x1)), (x1 - (x1 - x0) * .12, min(top(x0), top(x1)) - h), (x0 + (x1 - x0) * .12, min(top(x0), top(x1)) - h)]; v = [pt(x, z, o) for o in (.0, .030) for x, z in q]; v += [pt((x - (x0 + x1) / 2) * .7 + (x0 + x1) / 2, z + (.012 if j > 1 else -.006), .038) for j, (x, z) in enumerate(q)]
            p.mesh(v, [(r + j, r + (j + 1) % 4, r + 4 + (j + 1) % 4, r + 4 + j) for r in (0, 4) for j in range(4)] + [(8, 9, 10, 11)], 0xe4ddcc, WET, fix=True)
    if tongue: q = pt(0, -rz_ * .56, .010); fr = Matrix((S, -d, U)).transposed().to_4x4(); p.ball(*q, rx_ * .56, .028, rz_ * .34, 0xd2505c, WET, 14, 7, fr); p.tube([pt(0, -rz_ * .34, .040), pt(0, -rz_ * .75, .036)], [.006, .004], 0xa83442, WET, 4)


# ================================================================== the Wrecking Belle
VEL, VEL2, SKB, SKB2, CREAM = 0x9c2036, 0x5a1020, 0xf0b68e, 0xd07a5c, 0xc8b48c
R_ = lambda z: float(np.interp(z, [0, .25, .7, 1.15, 1.6, 1.9], [1.33, 1.23, 1.02, .82, .625, .50]))


def window(p, a, z, w, h, lit=True, rnd=False):
    """A window in the skirt: glass, a stone frame, bars, a sill, curtains."""
    r = R_(z); m = rz(-a) @ T((0, r, z)) @ rx(.42); H = h - w / 2; n = 7
    arc = oval(w / 2, w / 2, 16) if rnd else [(-w / 2, -h / 2), (w / 2, -h / 2)] + [(cos(b) * w / 2, -h / 2 + H + sin(b) * w / 2) for b in [i / n * PI for i in range(n + 1)]]
    p.poly(arc, .05, m @ T((0, .012, 0)), lambda co, no: mix(rgb(0xffd25a if lit else 0x3c5a78)[None], rgb(0xf09a2c if lit else 0x6f9ab8)[None], ss(z - h / 2, z + h / 2, co[:, 2])), WET, False)
    if rnd: loop(p, [m @ V((x * 1.08, .035, y * 1.08)) for x, y in arc], .028, CREAM, MATTE, 6)
    else:
        p.tube([m @ V((x * 1.1, .035, y)) for x, y in arc[1:] + arc[:1]], .027, CREAM, MATTE, 4); p.box(w * 1.5, .12, .045, 0, 0, 0, CREAM, MATTE, 0, m @ T((0, .045, -h / 2 - .015)) @ I4)
        p.poly([(-.025, -.04), (.025, -.04), (.04, .05), (-.04, .05)], .10, m @ T((0, .035, -h / 2 + H + w / 2 + .01)), 0xd8c6a0, MATTE, False)
        if lit:
            for s in (-1, 1): p.poly([(s * w * .47, h * .30), (s * w * .05, h * .36), (s * w * .18, h * .05), (s * w * .33, -h * .12), (s * w * .29, -h * .42), (s * w * .47, -h * .44)], .03, m @ T((0, .035, -.01)), 0xb02c42, CLOTH, False)
        else: pearl(p, m @ V((.0, .045, -h * .22)), .028, 0xc2683c, MATTE, 7); [p.ball(*(m @ V((dx, .05, -h * .08 + dz))), .035, .02, .035, 0x4f8a3a, LEAF, 6, 4) for dx, dz in ((-.025, 0), (.025, .01), (0, .035))]
    p.tube([m @ V((0, .04, -w / 2 if rnd else -h / 2)), m @ V((0, .04, w / 2 if rnd else h / 2))], .009, 0x5c3a22, WOOD, 4); p.tube([m @ V((-w / 2, .04, 0)), m @ V((w / 2, .04, 0))], .009, 0x5c3a22, WOOD, 4)


def belle():
    p = P("belle", 1.0); rd = random.Random(4)
    # ------ the skirt: four floors of an opera house
    p.lathe([(1e-5, .01), (1.31, .01), (1.29, .1), (1.215, .25), (1.005, .7), (.805, 1.15), (.61, 1.6), (.48, 1.9)], mottle(0xb8a684, .15, 5), MATTE, 30)
    st, br = Tiles(), Tiles(); DOOR = .36
    for i in range(20):
        a = (i + .5) / 20 * TAU; d = (a + PI) % TAU - PI
        if abs(d) > DOOR: st.add((sin(a) * 1.285, cos(a) * 1.285, .125), (-cos(a), sin(a), 0), (sin(a), cos(a), .35), .39, .225, .04, rd.choice((0xbfae88, 0xb3a17c, 0xcab992)), .03, .03)
    st.done(p)
    WIN = [(.49, .25, .27, [k * TAU / 9 for k in range(1, 9)]), (.93, .22, .26, [(k + .5) * TAU / 7 for k in range(1, 6)]), (1.38, .19, .19, [k * TAU / 5 for k in range(5)])]
    zs = [(f0 + (f1 - f0) * (j + .5) / 3, (f1 - f0) / 3) for f0, f1 in ((.285, .665), (.735, 1.115), (1.185, 1.565)) for j in range(3)] + [(1.68 + .125 * j, .125) for j in range(2)]
    for j, (z, h) in enumerate(zs):
        r = R_(z); w = .27; gaps = [(b * r, ww / 2 + .045) for wz, ww, wh, l in WIN for b in l if abs(z - wz) < wh / 2 + .05]   # where the windows and the door are
        if z < .7: gaps += [(0, .40)]
        elif z < 1.15: gaps += [(0, .47 if z < 1 else .30)]
        C = TAU * r; gaps = sorted((c % C, h_) for c, h_ in gaps); runs = [(c + h_, gaps[(i + 1) % len(gaps)][0] + (C if i == len(gaps) - 1 else 0) - gaps[(i + 1) % len(gaps)][1]) for i, (c, h_) in enumerate(gaps)] if gaps else [(w / 2 * (j % 2), C + w / 2 * (j % 2))]
        for x0, x1 in runs:
            n = max(1, round((x1 - x0) / w + .25 * (j % 2))); cut = [0] + [(i + (.5 if j % 2 and n > 1 else 0)) / n for i in range(1, n)] + [1]; cut = cut if not (j % 2 and n > 1) else [0] + [(i + .5) / n for i in range(n)] + [1]
            for u0, u1 in zip(cut, cut[1:]):
                a = (x0 + (x1 - x0) * (u0 + u1) / 2) / r; L = (x1 - x0) * (u1 - u0)
                if L > .05: br.add((sin(a) * r, cos(a) * r, z), (-cos(a), sin(a), 0), (sin(a), cos(a), .44), L - .018, h - .012, .030 + rd.uniform(-.008, .010), brickcol(rd))
    br.done(p)
    for f, (wz, ww, wh, l) in enumerate(WIN):
        for i, a in enumerate(l): window(p, a, wz, ww, wh, (i * 3 + f) % 4 != 1, f == 2)
    for i in range(4):   # the cornices
        z = .25 + i * .45; r = 1.275 - i * .21; p.lathe([(r - .09, z - .075), (r - .035, z - .03), (r, z - .02), (r - .002, z + .025), (r - .14, z + .05)], mottle(CREAM, .08, 6), MATTE, 30)
    dn = Tiles()
    for z, r, n in ((.70, 1.03, 28),):
        for i in range(n): a = i / n * TAU; dn.add((sin(a) * r, cos(a) * r, z - .062), (-cos(a), sin(a), 0), (sin(a), cos(a), 0), .07, .055, .028, CREAM, .01, .012)
    dn.done(p)
    for i in range(1, 11):   # gold swags under the cornice, a tassel between them
        a0, a1 = (i + .08) / 12 * TAU, (i + .92) / 12 * TAU; r = R_(1.06) + .07
        p.tube([(sin(a0 + (a1 - a0) * t / 7) * (r + .012 * sin(t / 7 * PI)), cos(a0 + (a1 - a0) * t / 7) * (r + .012 * sin(t / 7 * PI)), 1.065 - .075 * sin(t / 7 * PI)) for t in range(8)], [.010, .015, .019, .022, .022, .019, .015, .010], GOLD, METAL, 4)
        a = i / 12 * TAU; p.lathe([(.008, 0), (.022, -.02), (.014, -.035), (.026, -.10), (1e-5, -.10)], GOLD, METAL, 7, T((sin(a) * r, cos(a) * r, 1.07)))
    # ------ her front door: steps, a red carpet, two doors, the marquee with bulbs
    for w, y, z in ((.86, 1.265, .05), (.72, 1.215, .14)): rbox(p, w, .17, .10, T((0, y, z)), mottle(0xbfae88, .1, 6), MATTE, .02, 2)
    p.cloth(2, 5, lambda u, v: ((u - .5) * .30, float(np.interp(v, [0, .2, .4, .6, .8, 1], [1.355, 1.358, 1.28, 1.27, 1.22, 1.14])), float(np.interp(v, [0, .2, .4, .6, .8, 1], [.01, .105, .112, .195, .198, .20]))), 0xa81c2c, CLOTH, .012)
    dm = T((0, 1.10, .42)) @ rx(.28); arch = [(-.27, -.24), (.27, -.24)] + [(cos(b) * .27, sin(b) * .25) for b in [i / 12 * PI for i in range(13)]]
    p.poly(arch, .26, dm, 0x2c1410, MATTE, False); p.tube([dm @ V((x * 1.1, .13, z)) for x, z in arch[1:] + arch[:1]], .038, 0xd8c6a0, MATTE, 8)
    for s in (-1, 1):
        rbox(p, .23, .05, .40, dm @ T((s * .125, .14, -.04)), grain(0x6e3218, 0x8f4a26), WOOD, .02, 2); p.poly(oval(.065, .11, 14), .03, dm @ T((s * .125, .165, .03)), 0xffcf5a, WET, False); loop(p, [dm @ V((s * .125 + x, .18, .03 + z)) for x, z in oval(.068, .113, 14)], .010, GOLD, METAL, 5); pearl(p, dm @ V((s * .035, .19, -.10)), .02, GOLD, METAL)
        p.lathe([(.05, 0), (.045, .03), (.033, .05), (.036, .2), (.031, .42), (.05, .45), (.05, .48)], 0xd2c19a, MATTE, 12, dm @ T((s * .33, .15, -.24)))
    mm = T((0, 1.15, .845)) @ rx(.05)   # the marquee
    p.clay(lambda q: q.poly([(-.50, -.13), (.50, -.13), (.50, .09), (.26, .12), (.14, .20), (0, .235), (-.14, .20), (-.26, .12), (-.50, .09)], .30, mm, 0, 0), mottle(0x8c1a2c, .1, 5), PAINT, 220, .03, 2)
    rbox(p, .90, .05, .19, mm @ T((0, .145, -.02)), 0xe8dcbc, PLASTIC, .02, 2); p.text("OPERA", .185, mm @ T((0, .175, -.022)), 0xa01828, PLASTIC, 0, 2)
    for i in range(9): pearl(p, mm @ V((-.48 + i * .12, .15, -.135)), .022, 0xffdf80, WET, 6)
    for i in range(7): b = PI * (.06 + .88 * i / 6); pearl(p, mm @ V((cos(b) * .34, .14, .10 + sin(b) * .10)), .022, 0xffdf80, WET, 6)
    # ------ the bodice: a stage curtain, laced with gold
    def bod(q):
        q.lathe([(1e-5, 1.86), (.49, 1.86), (.475, 1.95), (.50, 2.1), (.56, 2.3), (.60, 2.5), (.56, 2.68), (.40, 2.82), (.2, 2.9), (1e-5, 2.9)], 0, 0, 32, D(1, .86, 1)); q.ball(0, .24, 2.56, .58, .40, .27, seg=24, rings=14)
        for s in (-1, 1): q.ball(s * .56, 0, 2.60, .19, .20, .19, seg=14, rings=9)
    pleat = lambda co: np.sin(np.arctan2(co[:, 0], co[:, 1]) * 22)
    bo = p.clay(bod, lambda co, no: mix(mix(rgb(VEL)[None], rgb(VEL2)[None], ss(.3, -1, pleat(co)) * ss(2.5, 2.3, co[:, 2]) * .9), rgb(0xc43850)[None], ss(.3, .9, no[:, 2]) * .5), CLOTH, 1150, .032, 3, lambda co, no: .018 * pleat(co) * ss(2.45, 2.25, co[:, 2]) * ss(1.9, 2.0, co[:, 2]) + .010 * np.sin(co[:, 0] * 9 + co[:, 2] * 26) * ss(2.45, 2.6, co[:, 2])); on = Skin(bo)
    p.ring(.515, .055, GOLD, METAL, 26, 6, T((0, 0, 1.92)) @ D(1, .92, 1), r2=.06); gm = T((0, .50, 1.925)) @ rx(-PI / 2); p.lathe([(.11, 0), (.11, .04), (.085, .055)], GOLD2, METAL, 14, gm); p.lathe([(.085, .05), (.07, .085), (.03, .10), (1e-5, .10)], 0x2f8f6a, WET, 10, gm).data.set_sharp_from_angle(angle=.3)
    for i in range(4):   # the lacing
        z = 2.03 + i * .075
        for s in (-1, 1): p.ribbon(on, [(s * .10, .6, z), (0, .62, z + .037), (-s * .10, .6, z + .075)], .022, GOLD, METAL, .022, 2)
    for s in (-1, 1): p.ribbon(on, [(s * .13, .6, 1.99), (s * .135, .6, 2.17), (s * .18, .7, 2.34)], .035, GOLD, METAL, .022, 4)
    p.ribbon(on, [(-.5, .4, 2.34), (-.3, .62, 2.36), (0, .7, 2.33), (.3, .62, 2.36), (.5, .4, 2.34)], .045, GOLD, METAL, .024, 5)
    # lace round her shoulders, pearls on it
    def ruff(u, v): a = u * TAU; k = .5 + .5 * cos(a * 20); r = .315 + .255 * v; return (sin(a) * r * 1.16, cos(a) * r * (1.0 + .16 * max(0, cos(a))) + .05, 2.895 - .13 * v * v - .028 * v + .05 * v * (k - .5) + .02 * max(0, cos(a)))
    p.cloth(58, 2, ruff, lambda co, no: mix(rgb(0xd8d0c0)[None], rgb(0xb89ca0)[None], ss(.45, .30, np.hypot(co[:, 0], co[:, 1]))), CLOTH, .016)
    for i in range(17): a = (i - 8) * .235; pearl(p, (sin(a) * (.25 + .02 * cos(a)), cos(a) * .285 + .055 * cos(a), 2.965 - .065 * max(0, cos(a)) ** 2), .044, 0xe6dfd0, WET, 7)
    bm_ = T((0, .385, 2.83)) @ rx(-PI / 2 + .2); p.lathe([(.06, 0), (.06, .025), (.045, .04)], GOLD, METAL, 12, bm_); p.lathe([(.045, .03), (.03, .06), (1e-5, .065)], 0xc01838, WET, 9, bm_)
    # ------ behind: a bustle with a velvet bow
    def bow(q):
        for s in (-1, 1): q.ball(s * .25, -.60, 1.99, .25, .10, .165, seg=16, rings=9, rot=ry(s * .25)); q.tube([(s * .05, -.64, 1.95), (s * .16, -.84, 1.70), (s * .24, -1.02, 1.42)], [.05, .09, .12], 0, 0, 10)
        q.ball(0, -.66, 1.97, .09, .09, .10)
    p.clay(bow, lambda co, no: mix(rgb(VEL)[None], rgb(0xc43850)[None], ss(.0, .9, no[:, 2]) * .6), CLOTH, 480, .032, 1, lambda co, no: .014 * np.sin(np.arctan2(co[:, 2] - 1.97, np.abs(co[:, 0])) * 9) * ss(.08, .2, np.abs(co[:, 0])))
    return p


EYEB = lambda s: T((s * .168, .305, 3.505)) @ rz(-s * .24) @ D(.118, .10, .128)
LIDB = 0x7a4fb8


def lashes(p, m, slant, up, n=7, k=(1.16, 1.66), lift=.22, r=.016):
    for i in range(n):
        b = -1.05 + i * 2.1 / (n - 1); d = V((sin(b), cos(b), 0)); q = m @ ry(slant) @ rx(up); a0, a1 = q @ (d * k[0]), q @ (d * k[1] + V((sin(b) * .12, 0, lift))); p.tube([a0, a0.lerp(a1, .5) - V((0, 0, .012)), a1], [r, r * .8, .002], INK, HAIR, 5)


def bellehead():
    """From the neck up; made where it stands on her, then moved so that the neck is the origin."""
    p = P("bellehead", 1.0, T((0, 0, -NECK)))
    def head(q):
        q.tube([(0, -.02, 2.8), (0, .0, 3.1)], [.20, .18], 0, 0, 14); q.ball(0, -.01, 3.46, .415, .385, .42, seg=24, rings=14); q.ball(0, .10, 3.16, .30, .27, .21, seg=18, rings=12); q.ball(0, .11, 3.0, .24, .20, .11, seg=16, rings=9)
        for s in (-1, 1): q.ball(s * .22, .20, 3.24, .17, .15, .15, seg=14, rings=9); q.ball(s * .415, -.03, 3.36, .05, .07, .10)
        q.ball(0, .40, 3.335, .066, .075, .062, seg=12, rings=8); q.tube([(0, .36, 3.47), (0, .39, 3.36)], [.035, .05], 0, 0, 10)
        for s in (-1, 1): q.ball(s * .052, .375, 3.318, .038, .042, .034)
    def hollow(co):   # the eye sockets pushed in
        co = np.array(co)
        for s in (-1, 1): d = np.hypot((co[:, 0] - s * .165) / .13, (co[:, 2] - 3.50) / .13); co[:, 1] -= .035 * ss(1.1, .4, d) * (co[:, 1] > .1)
        return co
    def face(co, no):
        c = rgb(SKB)[None] * (1 + .04 * fbm(co, 4))[:, None]
        for s in (-1, 1): c = mix(c, rgb(0xe05a5a)[None], .75 * ss(.17, .05, np.hypot(co[:, 0] - s * .285, co[:, 2] - 3.275)) * (co[:, 1] > 0))
        return mix(c, rgb(SKB2)[None], .6 * ss(.08, .02, np.hypot(co[:, 0], co[:, 2] - 3.33)) * (co[:, 1] > .38))
    hd = p.clay(head, face, SKIN, 1650, .024, 3, warp=hollow); on = SKINS["belle"] = Skin(hd)
    # the mouth, shut: a cupid's bow with opinions
    f = lambda x, z, o: on.ray((x, 2, z), (0, -1, 0))[0] + V((0, o, 0))
    p.rope([f(x, z, o) for x, z, o in ((-.135, 3.135, .0), (-.085, 3.145, .012), (-.035, 3.165, .018), (0, 3.150, .016), (.035, 3.165, .018), (.085, 3.145, .012), (.135, 3.135, .0))], [.006, .024, .032, .024, .032, .024, .006], 0xc4182c, WET, 9, 3)
    p.rope([f(x, z, o) for x, z, o in ((-.115, 3.120, .0), (-.06, 3.098, .012), (0, 3.088, .018), (.06, 3.098, .012), (.115, 3.120, .0))], [.006, .028, .036, .028, .006], 0xd42438, WET, 9, 4)
    p.rope([f(x, z, o) for x, z, o in ((-.15, 3.140, .012), (-.07, 3.122, .030), (0, 3.126, .038), (.07, 3.122, .030), (.15, 3.140, .012))], [.004, .008, .008, .008, .004], 0x5a0c18, WET, 5, 3)
    for s in (-1, 1):
        em = EYEB(s); p.eye(em, (-s * .05, .10), white=0xe8e4da, iris=0x2f9a78, lid=LIDB, lidk=SKIN, up=.50, low=1.0, slant=-s * .20, seg=20)
        fl = em @ ry(-s * .20) @ rx(.50); p.tube([fl @ V((s * sin(b) * 1.15, cos(b) * 1.15, -.01)) for b in [-1.3 + i * .29 for i in range(10)]], [.004, .007, .010, .012, .014, .016, .018, .020, .018, .012], INK, HAIR, 6)
        for b, k_, z_ in ((.72, 1.50, .16), (1.0, 1.62, .26), (1.28, 1.66, .40)): a0, a1 = (fl @ V((s * sin(b) * e, cos(b) * e, y_)) for e, y_ in ((1.14, 0), (k_, z_))); p.tube([a0, a0.lerp(a1, .55) - V((0, 0, .008)), a1], [.017, .013, .002], INK, HAIR, 6)   # a line of ink with wings
        p.rope([on.near(a)[0] + V(b) for a, b in (((s * .05, .42, 3.665), (0, .012, 0)), ((s * .15, .42, 3.735), (0, .016, 0)), ((s * .27, .36, 3.72), (0, .016, 0)), ((s * .345, .26, 3.63), (s * .01, .01, 0)))], [.012, .024, .021, .005], 0x8a2a14, HAIR, 7, 4)
        # an earring: her ball again, in gold and iron
        p.chain([(s * .455, .01, 3.28), (s * .46, .02, 3.17)], .020, GOLD, METAL, 3, .32, 8); p.ball(s * .46, .02, 3.085, .072, .072, .072, IRON, METAL, 14, 9); p.ring(.073, .012, GOLD, METAL, 12, 4, T((s * .46, .02, 3.085)))
    c, no = on.near((-.215, .40, 3.16)); p.stud(on, c, .018, .012, 0x3a1410, SKIN, 9)
    # ------ the hair: rolls, ringlets and a tower of a bun, all copper
    H0, H1 = 0x8e2e12, 0xd8622a
    twist = lambda co: np.sin(np.arctan2(co[:, 0], co[:, 1] + .10) * 7 + (co[:, 2] - 3.7) * 19)
    def mass(q): q.ball(0, -.12, 3.62, .47, .40, .36, seg=20, rings=12); q.ball(0, -.06, 3.80, .42, .38, .22, seg=20, rings=10); q.ball(0, -.30, 3.36, .36, .22, .32, seg=16, rings=10)
    p.clay(mass, lambda co, no: mix(rgb(H0)[None], rgb(H1)[None], ss(-.7, .9, twist(co)) * .85), HAIR, 800, .034, 2, lambda co, no: .022 * twist(co))
    p.clay(lambda q: [q.ball(0, -.12, 4.05, .345, .33, .22, seg=20, rings=12), q.ball(0, -.11, 4.22, .25, .24, .165, seg=16, rings=10), q.ball(.02, -.10, 4.33, .12, .12, .085)], lambda co, no: mix(rgb(H0)[None], rgb(0xe07436)[None], ss(-.8, .9, twist(co))), HAIR, 800, .029, 1, lambda co, no: .028 * twist(co))
    for i in range(7):   # rolls over the forehead
        a = (i - 3) * .36; x, y = sin(a) * .40, cos(a) * .33 - .04; z = 3.80 - .03 * abs(i - 3) ** 1.3; t = V((cos(a), -sin(a), 0)); u = V((sin(a), cos(a), .1)).normalized(); w = V((0, 0, 1)); s = 1 if i >= 3 else -1
        q = [V((x, y, z)) + t * (s * (e - 1.0) * .05) + (u * sin(e * 2.6) + w * cos(e * 2.6)) * (.088 - .018 * e) for e in (0, .5, 1, 1.5, 2, 2.5, 3.0)]; strand(p, q, [.045, .068, .072, .068, .060, .050, .035], H0, H1, turns=1.5, n=2, seg=8, deep=.14, lobes=3)
    for s in (-1, 1):   # ringlets
        for (x, y, z), L, r in (((.43, -.08, 3.62), .74, .085), ((.36, -.25, 3.58), .86, .09), ((.14, -.40, 3.52), .80, .095)):
            q = [(s * x, y, z), (s * (x + .07), y - .01, z - L * .3), (s * (x + .075), y - .01, z - L * .65), (s * (x + .02), y, z - L)]; strand(p, q, [r * .7, r, r * 1.05, r * .9, r * .5], H0 if y > -.3 else 0x7a2810, H1, turns=3.2, n=5, seg=8, deep=.24)
    # a chimney in the bun: it is a house, after all
    rd = random.Random(5); cm = T((.235, -.13, 4.14)) @ ry(.32); ch = Tiles(); rbox(p, .15, .15, .32, cm @ T((0, 0, .06)), 0xb8a684, MATTE, .015, 1)
    for j in range(4):
        for f_ in range(4):
            m = cm @ rz(f_ * PI / 2); n, t = m.to_3x3() @ V((0, 1, 0)), m.to_3x3() @ V((-1, 0, 0))
            for x, w in ((-.038, .07), (.038, .07)) if (j + f_) % 2 else ((0, .145),): ch.add(m @ V((x, .075, -.05 + j * .068)), t, n, w, .060, .012, brickcol(rd), .01, .01)
    ch.done(p); rbox(p, .20, .20, .045, cm @ T((0, 0, .235)), CREAM, MATTE, .015, 2); p.lathe([(.05, .25), (.045, .31), (.058, .32), (.04, .325), (.035, .28), (1e-5, .28)], 0xa85a38, MATTE, 12, cm)
    # the tiara: a theatre front in gold
    tm = T((0, .345, 3.97)) @ rx(.16); arc = lambda x, z, y=0: tm @ V((x, y - 1.0 * x * x, z))
    def tia(u, v): x = (u - .5) * .70; top = .06 + .17 * (1 - abs(u - .5) * 2) ** .8 + .035 * abs(cos(u * PI * 5)); return arc(x, -.10 + v * (top + .10))
    p.cloth(20, 2, tia, lambda co, no: mix(rgb(GOLD2)[None], rgb(0xf0b83a)[None], ss(3.86, 4.05, co[:, 2])), METAL, .035); p.tube([arc((i / 14 - .5) * .72, -.10) for i in range(15)], .028, GOLD, METAL, 8)
    for i in range(5):
        x = (i - 2) * .14; z = .09 - .055 * abs(i - 2); b = tm @ T((x, .028 - x * x, z - .03)) @ rz(-1.6 * x) @ rx(-PI / 2) @ D(1, 1.3, 1); g = .016 * (i == 2); p.lathe([(.052 + g, 0), (.050 + g, .018), (.038 + g, .020)], GOLD2, METAL, 11, b); p.lathe([(.040 + g, 0), (.034 + g, .03), (1e-5, .042)], (0x2f8fd0, 0xc01838, 0x2f9a6a, 0xc01838, 0x2f8fd0)[i], WET, 10, b); pearl(p, arc(x, .205 - .07 * abs(i - 2)), .026, 0xe6dfd0)
    # a rose behind her ear
    rm = T((.40, .17, 3.72)) @ rz(-.9) @ rx(-PI / 2 + .25); p.ball(*(rm @ V((0, 0, .02))), .05, .05, .05, 0x8c1020, CLOTH, 10, 6)
    for j, (n, r) in enumerate(((5, .075), (4, .050), (3, .026))):
        for i in range(n): a = i / n * TAU + j; p.lathe([(1e-5, -.01), (.045, .012), (.05, .03), (.035, .028), (1e-5, .008)], (0xa81428, 0xc8203a, 0xe0405a)[j], CLOTH, 7, rm @ rz(a) @ T((r, 0, j * .032)) @ ry(-.5 - .3 * j) @ D(1 - .2 * j))
    for a in (1.0, 2.4): p.ball(*(rm @ V((cos(a) * .15, sin(a) * .15, -.01))), .075, .035, .012, 0x3f7a34, LEAF, 9, 4, rm.to_3x3().to_4x4() @ rz(a))
    return p


def bellelids():
    p = P("bellelids", 1.2, T((0, 0, -NECK)))
    for s in (-1, 1): em = EYEB(s); shut(p, em, LIDB, SKIN, -s * .12, INK, .58); lashes(p, em, -s * .12, -.64, 7, (1.17, 1.58), .02)
    return p


def bellemouth():
    p = P("bellemouth", 1.4, T((0, 0, -NECK))); openmouth(p, SKINS["belle"], (0, 0, 3.10), .135, .135, 0xc4182c, .034, WET, off=.050, teeth=.26); return p


def belarm(chain):
    def f():
        s = 1 if chain else -1; p = P("bellearm" + ("c" if chain else ""), 1.0)
        puff = lambda co: np.sin(np.arctan2(co[:, 1], co[:, 0]) * 9)
        p.clay(lambda q: [q.ball(0, 0, -.02, .215, .215, .20, seg=18, rings=12), q.tube([(0, 0, -.1), (0, 0, -.22)], [.19, .13], 0, 0, 16)], lambda co, no: mix(rgb(VEL2)[None], rgb(0xb02a42)[None], ss(-.7, .6, puff(co))), CLOTH, 360, .03, 2, lambda co, no: .018 * puff(co))
        p.ring(.132, .026, GOLD, METAL, 14, 5, T((0, 0, -.225))); p.lathe([(.118, -.22), (.128, -.30), (.118, -.40)], mottle(SKB, .05, 5), SKIN, 14)
        p.clay(lambda q: q.lathe([(1e-5, -.36), (.118, -.36), (.118, -.42), (.108, -.55), (.090, -.72), (.072, -.86), (1e-5, -.88)], 0, 0, 18), mottle(WHITE, .05, 6), CLOTH, 300, .024, 1, lambda co, no: .007 * np.sin(co[:, 2] * 62 + co[:, 0] * 9))
        p.ring(.122, .020, 0xe0d9ca, CLOTH, 14, 5, T((0, 0, -.375))); p.hand(T((0, 0, -.84)), s, mottle(WHITE, .05, 6), CLOTH, .84, "fist" if chain else "open", 560)
        for i in range(9): a = i / 9 * TAU; pearl(p, (cos(a) * .088, sin(a) * .088, -.80), .028, GOLD if chain else 0xe6dfd0, METAL if chain else WET)
        if chain: p.chain([(0, 0, -1.08), (.01, .01, -1.4), (0, 0, -1.71)], .058, STEEL, METAL, 6, .33, 12); p.chain([(0, .02, -.97), (-.02, -.14, -1.02), (.0, -.17, -1.18), (.02, -.14, -1.34)], .050, 0x6f7886, METAL, 4, .33, 10)
        else: p.ring(.036, .009, GOLD, METAL, 12, 5, T((-.012, .045, -1.02)) @ rx(.25)); p.lathe([(.022, 0), (.03, .02), (.018, .038), (1e-5, .04)], 0x2f8fd0, WET, 9, T((.030, .05, -1.02)) @ ry(PI / 2))
        return p
    return f


def ball():
    p = P("ball", 1.1); R0 = .95
    o = p.ball(0, 0, 0, R0, R0, R0, 0xffffff, METAL, 24, 15); me = o.data; dents = [(V(d).normalized(), a) for d, a in (((.7, .6, .2), .30), ((-.8, .5, -.3), .36), ((.2, -.9, .3), .33), ((-.3, -.5, .8), .25), ((.5, -.2, -.8), .32), ((-.2, .8, -.55), .22))]
    for v in me.vertices:
        u = v.co.normalized(); k = 1.0
        for d, a in dents: k -= .055 * max(0, 1 - (u.angle(d) / a) ** 2)
        v.co = u * R0 * k
    def iron(co, no):
        u = co / np.linalg.norm(co, axis=1)[:, None]; c = rgb(IRON)[None] * (1 + .25 * fbm(co, 2.5))[:, None]; c = mix(c, rgb(0xa04a30)[None], ss(-.45, -.85, u[:, 2] + .25 * fbm(co, 4)) * .8)   # brick dust underneath
        for d, a in dents: e = np.arccos(np.clip(u @ np.array(d), -1, 1)); c = mix(c, rgb(0x6d7682)[None], .6 * ss(a * 1.1, a * .8, e) * ss(a * .5, a * .9, e))
        return c
    p.parts[-1] = (o, iron, METAL); on = Skin(o)
    p.ring(.935, .035, GOLD, METAL, 30, 4, T((0, 0, .08)), r2=.075)
    for i in range(10): a = (i + .5) / 10 * TAU; p.stud(on, (sin(a), cos(a), .08), .045, .065, 0xf0b83a, METAL, 8)
    p.lathe([(.36, .86), (.37, .93), (.30, .965), (.20, .99), (.19, 1.03), (1e-5, 1.03)], 0x6f7b8f, METAL, 16); p.ring(.115, .038, 0x8a94a4, METAL, 12, 6, T((0, 0, 1.06)) @ rx(PI / 2))
    for i in range(4): a = i / 4 * TAU + .4; p.hexbolt(T((cos(a) * .27, sin(a) * .27, .955)), .04, 0xa9b2bf)
    # a kiss from the star in front, her best note behind
    lip = lambda pts: p.patch(on, [on.ray((x, 3, z - .40), (0, -1, 0))[0] for x, z in pts], 0xd0203c, PAINT, .012, (0, -1, 0), (1, .5))
    lip([(-.25, .01), (-.13, .10), (-.05, .135), (0, .105), (.05, .135), (.13, .10), (.25, .01), (.10, .035), (0, .02), (-.10, .035)]); lip([(-.23, -.015), (-.10, .005), (0, -.01), (.10, .005), (.23, -.015), (.12, -.115), (0, -.15), (-.12, -.115)])
    t = p.text("HIGH C", .30, rz(PI) @ T((0, 1, .47)), 0xd8ccb0, PAINT, 0, 1)
    for v in t.data.vertices: a = on.ray((v.co.x, -3, v.co.z), (0, 1, 0)); v.co = a[0] + a[1] * .010
    return p


def brick():
    p = P("brick", 1.5)
    def bite(co):
        co = np.array(co); d = np.linalg.norm(co - np.array((.36, .62, .22)), axis=1); co = co - ss(.30, .12, d)[:, None] * np.array((.10, .13, .09)); d = np.linalg.norm(co - np.array((-.36, -.6, -.2)), axis=1); return co + ss(.22, .08, d)[:, None] * np.array((.07, .08, .05))
    o = p.clay(lambda q: rbox(q, .69, 1.19, .41, I4, 0, 0, .05, 2), lambda co, no: mix(rgb(0xb04a30)[None] * (1 + .28 * fbm(co, 5))[:, None], rgb(0xd87a54)[None], ss(.30, .16, np.linalg.norm(co - np.array((.28, .50, .14)), axis=1)) * .9), MATTE, 300, .035, 1, lambda co, no: .010 * fbm(co, 7), warp=bite); on = Skin(o)
    def mort(q):   # the mortar it came out of the wall with
        q.ball(0, .0, .20, .30, .52, .045, seg=14); q.ball(.10, -.34, .22, .20, .20, .05); q.ball(-.12, .26, .215, .18, .22, .055); q.tube([(-.28, .20, .21), (-.365, .22, .12), (-.365, .22, -.02)], [.07, .05, .03], 0, 0, 7); q.tube([(.25, -.3, .21), (.36, -.32, .13), (.365, -.32, .04)], [.08, .055, .035], 0, 0, 7)
    p.clay(mort, mottle(0xc8bda6, .14, 7), MATTE, 220, .032, 2, lambda co, no: .012 * fbm(co, 9))
    for s in (-1, 1):   # a crescendo and one note pressed into both long sides
        m = rz(-s * PI / 2); f = lambda x, z: on.ray(m @ V((x, 2, z)), m.to_3x3() @ V((0, -1, 0)))[0]
        for q in ([(.42, -.02), (.05, .08)], [(.42, -.02), (.05, -.12)], [(-.16, -.09), (-.16, .11), (-.30, .07)]): p.ribbon(on, [f(x, z) for x, z in q], .035, 0x5e2012, MATTE, .006, 2, soft=len(q) < 3)
        p.blot(on, f(-.115, -.095), .065, 0x5e2012, MATTE, .008, 9, 2)
    return p


def wall():
    """A piece of somebody's house: brick in front, the wallpaper of the room behind."""
    p = P("wall", 1.4); rd = random.Random(9); tl = Tiles(); W, H = 2.08, 2.28; rows = 10; h = H / rows; edge = [.10, .0, .12, .03, .16, .05, .0, .10, .06, .12]
    L, R = lambda j: -W / 2 + edge[(j + 4) % 10] * 1.1, lambda j: W / 2 - edge[j] * 1.1
    q = [(R(j) - .03, (j + e) * h) for j in range(rows) for e in (0, 1)][:-1] + [(W / 2 - .28, H - .05), (.6, H - .10), (.35, H - .03), (.05, H - .17), (-.3, H - .02), (-.62, H - .13), (-W / 2 + .25, H - .04)] + [(L(j) + .03, (j + e) * h) for j in range(rows) for e in (0, 1)][::-1][1:]
    p.poly(q, .30, I4, lambda co, no: np.where((co[:, 1] < 0)[:, None], rgb(0x4f9a8c)[None], rgb(0xb0a288)[None]), MATTE)
    for j in range(rows):
        z = (j + .5) * h; n = 6; w = W / n; x = -W / 2 - (w / 2 if j % 2 else 0)
        while x < W / 2:
            a, b = max(x, L(j)), min(x + w, R(j)); x += w
            for a, b in ([(a, min(b, -.37)), (max(a, .37), b)] if .84 < z < 1.80 else [(a, b)]):
                if b - a > .10: tl.add(((a + b) / 2, .15, z), (-1, 0, 0), (0, 1, 0), b - a - .025, h - .028, .068 + rd.uniform(-.014, .005), brickcol(rd), .01, .028)
    tl.done(p)
    wm = T((0, .0, 1.32)); rbox(p, .74, .44, .90, wm, 0xcfc4a4, MATTE, .03, 1); p.poly(rrect(.56, .70, .05, 2), .02, wm @ T((0, .225, 0)), lambda co, no: mix(rgb(0x4f8fb4)[None], rgb(0xa8dcec)[None], ss(1.0, 1.7, co[:, 2] + co[:, 0] * .5)), WET, False); rbox(p, .04, .04, .72, T((0, .235, 1.32)), 0x8c3a2a, WOOD, .01, 1); rbox(p, .58, .04, .04, T((0, .235, 1.36)), 0x8c3a2a, WOOD, .01, 1)
    rbox(p, .86, .19, .08, T((0, .205, .86)), 0xd8ccb0, MATTE, .02, 2)
    for s in (-1, 1): p.lathe([(.055, 0), (.075, .10), (.08, .11), (.06, .115), (1e-5, .11)], 0xc2683c, MATTE, 10, T((s * .22, .262, .895)) @ D(1, .6, 1)); p.ball(s * .22, .265, 1.05, .09, .05, .07, 0x4f8a3a, LEAF, 9, 5); [p.ball(s * .22 + dx, .31, 1.06 + dz, .035, .02, .035, (0xe04a5a, 0xf0b83a)[s > 0], LEAF, 7, 4) for dx, dz in ((.03, .03), (-.045, 0))]
    b = rz(PI) @ T((0, .15, 0))   # the room behind: stripes and a picture that hangs crooked
    for i in range(6): x = -.82 + i * .33; z = 2.0 if abs(x) > .40 else .84; p.poly([(x - .06, .06), (x + .06, .06), (x + .06, z), (x - .06, z)], .012, b, 0xd8c48c, CLOTH, False)
    rbox(p, 1.84, .05, .16, b @ T((0, .01, .085)), 0xc9b890, WOOD, .015, 1)
    f = b @ T((.68, .01, 1.42)) @ ry(.20); rbox(p, .42, .05, .50, f, GOLD2, METAL, .02, 2); p.poly(rrect(.30, .38, .02, 1), .02, f @ T((0, .025, 0)), 0xc8a078, MATTE, False); p.ball(*(f @ V((0, .035, .03))), .07, .012, .09, 0xe0b890, SKIN, 10, 5); p.ball(*(f @ V((0, .035, -.12))), .12, .012, .07, 0x35406a, CLOTH, 10, 4); p.ball(*(f @ V((0, .04, .11))), .08, .014, .04, 0x8a3a1a, HAIR, 8, 4)
    return p


def link():
    p = P("link", 1.5); loop(p, [(sin(i / 24 * TAU) * .195, cos(i / 24 * TAU) * .215 + (.012 if cos(i / 24 * TAU) > 0 else -.012), 0) for i in range(24)], .066, mottle(0x7c8798, .2, 9), METAL, 9)
    p.ring(.068, .014, 0xa9b2bf, METAL, 9, 4, T((.195, 0, 0)) @ rx(PI / 2)); [p.ring(.066, .010, 0x4a515e, METAL, 9, 3, T((.193, y, 0)) @ rx(PI / 2)) for y in (-.035, .035)]; return p


# ================================================================== the Chairman of the Boards
OAK, OAK2, FR, FR2, SLATE, SUIT, SUIT2, CHALK = 0xe8b074, 0xc48248, 0x94602c, 0x6a3f1a, 0x24302a, 0x343a58, 0x20243a, 0xd6d4c4
FRONT = T((0, .42, 1.9)) @ rx(.3); BACK = rz(PI) @ FRONT; FACE = FRONT @ T((0, 0, .42))
EYEC = lambda s: FACE @ T((s * .19, .165, .135)) @ rz(-s * .16) @ D(.125, .10, .125)


def plank(p, m, w, h, d, r=.05):   # a frame of four rails, pegged
    for s in (-1, 1): rbox(p, .15, d, h, m @ T((s * (w / 2 - .075), 0, 0)), grain(FR, FR2), WOOD, r, 3)
    for z in (h / 2 - .08, -h / 2 + .08): rbox(p, w - .26, d * .9, .16, m @ T((0, 0, z)), grain(0x9c6832, FR2, 0), WOOD, r * .7, 3)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for dz in (-.03, .03): p.lathe([(.020, 0), (.018, .010), (1e-5, .014)], 0xc79250, WOOD, 9, m @ T((sx * (w / 2 - .075), d / 2, sz * (h / 2 - .08) + dz)) @ rx(-PI / 2))


def slate(co, no):
    st = np.array([noise.noise(Vector((c[0] * 3 + c[2] * 2, c[1], c[2] * 3.4 - c[0]))) for c in co]); return mix(rgb(SLATE)[None], rgb(0x4d5c54)[None], ss(-.05, .45, st) * .6)


def panel(p, m, w, h, y):   # a slate with enough points for the smears of old chalk
    nx, nz = 12, 18; return p.mesh([m @ V(((i / nx - .5) * w, y, (j / nz - .5) * h)) for j in range(nz + 1) for i in range(nx + 1)], [(j * (nx + 1) + i + 1, j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], slate, MATTE)


def chair():
    p = P("chair", 1.4); F, BK, G = FRONT, BACK, FACE
    for m in (F, BK): plank(p, m, 1.5, 2.3, .11); rbox(p, 1.28, .05, 2.04, m, 0x1e2823, MATTE, .01, 1); panel(p, m, 1.24, 2.0, .031)
    # ------ the man between: a pin-striped suit
    def suit(q):
        q.lathe([(1e-5, .78), (.50, .78), (.56, .95), (.58, 1.2), (.60, 1.6), (.62, 2.0), (.62, 2.3), (.50, 2.55), (.30, 2.8), (.2, 2.98), (1e-5, 2.98)], 0, 0, 28, D(1, .5, 1))
        for s in (-1, 1): q.ball(s * .70, 0, 2.28, .17, .175, .17, seg=16, rings=10); q.ball(s * .36, 0, .90, .19, .20, .17, seg=14)
        q.ball(0, 0, 1.15, .60, .42, .30, seg=20, rings=10)
    su = p.clay(suit, mottle(SUIT, .1, 5, SUIT2, .8, 1.3), CLOTH, 560, .045, 3, lambda co, no: .012 * np.sin(co[:, 2] * 22 + co[:, 1] * 7) * ss(.4, .6, np.abs(co[:, 0]))); on = Skin(su)
    for s in (-1, 1):
        for y in (-.14, 0, .14): p.ribbon(on, [on.ray((s * 3, y, z), (-s, 0, 0))[0] for z in (1.0, 1.35, 1.7, 2.05)], .014, 0x8088a8, CLOTH, .008, 3)
        # straps of leather over the shoulder, a brass hinge on top, a chain from board to board
        p.cloth(2, 9, lambda u, v, s=s: (s * (.44 + .15 * u), cos(v * PI) * .17, 2.93 + .09 * sin(v * PI) - .40 * abs(v - .5) ** 2), 0x5a2e16, PLASTIC, .03)
        for m in (F, BK):
            h = m @ T(((s if m is F else -s) * .56, .065, .98)); p.poly(rrect(.20, .26, .05, 3), .03, h, GOLD, METAL, False); [p.lathe([(.022, 0), (.018, .014), (1e-5, .018)], 0xf0b83a, METAL, 8, h @ T((dx, .015, dz)) @ rx(-PI / 2)) for dx, dz in ((-.05, .07), (.05, .07), (0, -.07))]
        p.chain([(s * .745, .58, 1.28), (s * .80, .25, 1.10), (s * .80, -.25, 1.10), (s * .745, -.58, 1.28)], .042, GOLD, METAL, 12, .30, 9)
    for m in (F, BK): p.clay(lambda q: q.poly([(-.60, -.05), (.60, -.05), (.44, .03), (.22, .09), (0, .11), (-.22, .09), (-.44, .03)], .10, m @ T((0, 0, 1.15)), 0, 0), grain(FR, FR2, 0), WOOD, 130, .03, 1)   # a pediment: he is an institution
    # ------ his face, turned out of the same oak as the rest
    p.at(G); Gi = G.inverted()
    def head(q):
        q.ball(0, .03, .07, .45, .20, .44, seg=24, rings=14); q.ball(0, .12, -.22, .40, .20, .23, seg=20, rings=12); q.ball(0, .13, -.40, .31, .17, .14, seg=18, rings=10)
        for s in (-1, 1): q.ball(s * .27, .19, -.10, .17, .14, .16, seg=16, rings=10); q.tube([(s * .05, .22, .27), (s * .22, .22, .31), (s * .36, .13, .24)], [.05, .065, .04], 0, 0, 10); q.ball(s * .47, .02, .06, .075, .05, .12)
        q.tube([(0, .20, .20), (0, .30, .05)], [.07, .10], 0, 0, 12); q.ball(0, .36, -.02, .125, .125, .115, seg=16, rings=10)
        for s in (-1, 1): q.ball(s * .10, .30, -.055, .07, .075, .06)
    g0 = grain(OAK, OAK2, 2, 12, .55)
    def oak(co, no):
        q = np.array([Gi @ V(c) for c in co]); c = g0(q, no)
        for s in (-1, 1): c = mix(c, rgb(0xd0583a)[None], .6 * ss(.17, .04, np.hypot(q[:, 0] - s * .30, q[:, 2] + .08)))
        return mix(c, rgb(0xd0583a)[None], .65 * ss(.15, .04, np.hypot(q[:, 0], q[:, 2] + .03)) * (q[:, 1] > .33))
    fo = p.clay(head, oak, WOOD, 1700, .026, 3); SKINS["chair"] = Skin(fo)
    for s in (-1, 1):
        p.at(); p.eye(EYEC(s), (-s * .06, -.10), white=0xe4dfd2, iris=0x5a7fa8, lid=0xd4945a, lidk=WOOD, up=.16, low=.86, slant=s * .16, seg=20); p.at(G)
        p.clay(lambda q: q.tube([(s * .035, .29, .275), (s * .14, .31, .335), (s * .28, .26, .385), (s * .42, .13, .36), (s * .47, .06, .29)], [.035, .062, .066, .05, .012], 0, 0, 10), WHITE, HAIR, 260, .020, 1, lambda co, no: .012 * np.sin((co[:, 2] - np.abs(co[:, 0]) * .6) * 95))   # brows that have seconded many motions
        p.clay(lambda q: q.tube([(s * .48, .03, .16), (s * .52, .05, -.06), (s * .47, .11, -.26), (s * .36, .17, -.36)], [.045, .10, .125, .05], 0, 0, 12), lambda co, no: rgb(WHITE)[None] * (1 + .10 * fbm(co, 8))[:, None], HAIR, 340, .024, 1, lambda co, no: .018 * np.sin(co[:, 2] * 70 + np.abs(co[:, 0]) * 30))
    def tache(q):
        for s in (-1, 1): q.tube([(0, .335, -.145), (s * .10, .375, -.165), (s * .22, .35, -.215), (s * .33, .27, -.245), (s * .42, .20, -.19), (s * .445, .18, -.11)], [.05, .085, .095, .07, .04, .012], 0, 0, 12)
    p.clay(tache, lambda co, no: rgb(SNOW)[None] * (1 + .10 * fbm(co, 6))[:, None], HAIR, 760, .021, 1, lambda co, no: .014 * np.sin((co[:, 2] + .5 * np.abs(co[:, 0])) * 75 + np.abs(co[:, 0]) * 8) * ss(0, .05, np.abs(co[:, 0])) - .025 * ss(.03, 0, np.abs(co[:, 0])))
    p.rope([(-.13, .26, -.275), (-.06, .305, -.292), (.06, .305, -.292), (.13, .26, -.275)], [.006, .012, .012, .006], 0x4a1c14, WOOD, 6, 4); p.rope([(-.11, .265, -.315), (-.05, .31, -.335), (.05, .31, -.335), (.11, .265, -.315)], [.012, .034, .034, .012], 0xb8643e, WOOD, 9, 4)   # a mouth about to object
    # the monocle and its chain
    mc = T((.19, .285, .125)) @ rz(-.16); p.ring(.155, .019, GOLD, METAL, 22, 6, mc @ rx(PI / 2))
    for a, b in (((-.07, .07), (-.02, .11)), ((-.085, .035), (0, .085))): p.tube([mc @ V((x, .012, z)) for x, z in (a, b)], .005, 0xf4f4ee, WET, 3)
    p.rope([mc @ V((.15, 0, -.03)), (.50, .17, -.12), (.56, .12, -.42), (.47, .08, -.66), (.30, .09, -.74)], .011, GOLD, METAL, 5, 6)
    p.at()
    # ------ wing collar, the red tie with a pin, all on the slate
    X = F @ T((0, .05, -.06))
    for s in (-1, 1): p.poly([(s * .02, .03), (s * .20, .09), (s * .24, -.06), (s * .09, -.10)], .05, X @ T((0, .09, 0)) @ rx(-.15), SNOW, CLOTH)
    def tie(q): q.poly([(-.07, 0), (.07, 0), (.155, -.50), (0, -.68), (-.155, -.50)], .07, X @ T((0, .05, -.10)), 0, 0); q.ball(*(X @ V((0, .07, -.05))), .085, .07, .07)
    p.clay(tie, lambda co, no: mix(rgb(0xb02420)[None], rgb(0x7a1214)[None], ss(.3, .6, np.sin((co[:, 2] + co[:, 0]) * 42)) * .8), CLOTH, 360, .024, 1); p.lathe([(.035, 0), (.03, .02), (1e-5, .03)], GOLD, METAL, 12, X @ T((0, .085, -.28)) @ rx(-PI / 2))
    # ------ chalk: in front the agenda, behind his opinion of himself
    c = F @ T((0, .036, 0)); p.text("AGENDA", .115, c @ T((0, 0, .925)), CHALK, MATTE, 0, 2)
    for i, s in enumerate(("1. ME", "2. ME", "3. YOU")): p.text(s, .125, c @ T((.36, 0, -.43 - i * .17)) @ ry(.04), CHALK if i < 2 else 0xf0b83a, MATTE, 0, 2)
    line(p, [(-.20, -.42), (-.20, -.84), (-.60, -.84)], .016, c, CHALK); line(p, [(-.24, -.78), (-.33, -.66), (-.40, -.70), (-.53, -.46)], .022, c, 0xe06a5a); line(p, [(-.45, -.475), (-.535, -.45), (-.545, -.54)], .022, c, 0xe06a5a); p.text("MY EGO", .075, c @ T((-.40, 0, -.90)), CHALK, MATTE, 0, 1)
    c = BK @ T((0, .036, 0))
    for s, z, h in (("I AGREE", .60, .255), ("WITH", .33, .17), ("MYSELF", .06, .27)): p.text(s, h, c @ T((0, 0, z)) @ ry(-.03), CHALK, MATTE, 0, 2)
    line(p, [(.42, -.12), (.0, -.15), (-.44, -.115)], .022, c, 0xf0b83a); p.poly(rrect(.34, .30, .02, 2), .02, c @ T((-.34, .0, -.50)) @ ry(.12), 0xe0c040, CLOTH, False); p.text("VOTES: 1", .075, c @ T((-.34, .016, -.50)) @ ry(.12), INK, MATTE, 0, 1); pearl(p, c @ V((-.34, .03, -.38)), .03, 0xc02c28, PLASTIC)
    envelope(p, c @ T((.32, .01, -.52)) @ ry(-.15), .42, .28)
    rbox(p, .5, .09, .05, c @ T((0, .03, -.93)), grain(FR, FR2, 0), WOOD, .015, 2); [p.lathe([(.018, 0), (.018, .12), (1e-5, .125)], q, MATTE, 8, c @ T((x, .05, -.895)) @ ry(PI / 2)) for x, q in ((-.18, CHALK), (.05, 0xe0867a))]
    # ------ the hat, with a dent from the last annual meeting
    hm = T((0, 0, 3.045)) @ rz(.2); sil = lambda co, no: mix(rgb(0x1a1830)[None], rgb(0x4a4a72)[None], ss(.55, .95, np.sin(np.arctan2(co[:, 0], co[:, 1]) * 2 + 1.0)) * .7)
    a = p.lathe([(1e-5, -.02), (.50, -.02), (.66, .015), (.70, .055), (.695, .085), (.66, .08), (.50, .045), (.46, .07)], sil, CLOTH, 34, hm)
    for v in a.data.vertices: v.co.z += .11 * (v.co.x / .7) ** 2 * ss(.3, .5, abs(v.co.x)) - .05 * (v.co.y / .7) ** 2
    p.clay(lambda q: q.lathe([(1e-5, 0), (.435, 0), (.425, .2), (.43, .5), (.475, .74), (.475, .80), (.45, .835), (1e-5, .82)], 0, 0, 36, hm), sil, CLOTH, 560, .035, 1, warp=lambda co: co - ss(.24, .05, np.linalg.norm(co - np.array((-.33, .32, 3.74)), axis=1))[:, None] * np.array((-.07, .07, .03)))
    p.lathe([(.445, .05), (.452, .06), (.446, .20), (.436, .21)], GOLD, METAL, 30, hm); p.lathe([(.12, 0), (.11, .03), (.06, .035), (.05, .02), (1e-5, .03)], 0xb02420, CLOTH, 14, hm @ rz(-.75) @ T((0, .44, .15)) @ rx(-PI / 2)); p.poly(star(.055), .02, hm @ rz(-.75) @ T((0, .475, .15)), GOLD, METAL, False)
    p.lathe([(.024, 0), (.024, .36), (.006, .43), (1e-5, .44)], 0xe0b030, WOOD, 6, hm @ rz(PI / 2 - .55) @ T((.0, .462, .06)) @ ry(.35))   # a pencil for the minutes
    return p


def chairlids():
    p = P("chairlids", 1.5)
    for s in (-1, 1): shut(p, EYEC(s), 0xd4945a, WOOD, s * .10, 0x7a4420, .60)
    return p


def chairmouth():
    p = P("chairmouth", 1.5); n = FACE.to_3x3(); openmouth(p, SKINS["chair"], FACE @ V((0, .3, -.335)), .165, .105, 0xb8643e, .024, WOOD, n @ V((0, -1, 0)), off=.045, teeth=.30, sq=.85, up=n @ V((0, 0, 1)), lipr2=.040); return p


def shoe(p, L, col, hi, w=.16):
    def f(q): q.ball(0, .10, -L + .10, w * 1.08, .215, .095, seg=16, rings=9); q.ball(0, .22, -L + .095, w * 1.05, .15, .10, seg=16, rings=9); q.ball(0, -.06, -L + .13, w * .86, .14, .12, seg=14); q.lathe([(1e-5, -L), (w * .9, -L), (w * .9, -L + .05), (1e-5, -L + .05)], 0, 0, 12, T((0, -.08, 0)))
    p.clay(f, lambda co, no: mix(rgb(col)[None], rgb(hi)[None], ss(.55, .95, no[:, 2]) * .7), PLASTIC, 300, .026, 2, warp=lambda co: np.c_[co[:, :2], np.maximum(co[:, 2], -L + .03)])
    p.poly([(cos(a) * w * (1.16 if sin(a) > 0 else .98), .09 + sin(a) * .30) for a in [i / 20 * TAU for i in range(20)]], .05, T((0, 0, -L + .025)) @ rx(-PI / 2) @ D(-1, 1, 1), 0x3a2a22, PLASTIC)


def chairleg():
    p = P("chairleg", 1.5); L, r = .85, .15
    p.clay(lambda q: [q.ball(0, 0, 0, r * 1.12, r * 1.15, r * 1.12, seg=16, rings=9), q.tube([(0, 0, 0), (0, .0, -L * .5), (0, .01, -L + .20)], [r * 1.05, r * .98, r * 1.1], 0, 0, 16)], mottle(SUIT, .1, 6, SUIT2, -L + .15, -L * .5), CLOTH, 360, .032, 2, lambda co, no: .010 * np.sin(co[:, 2] * 34) * ss(-L * .55, -L + .2, co[:, 2])); on = Skin(p.parts[-1][0])
    for i in range(6): a = (i + .5) / 6 * TAU; p.ribbon(on, [on.round(a, z)[0] for z in (-.10, -.3, -.5, -L + .22)], .012, 0x8088a8, CLOTH, .008, 3)
    shoe(p, L, 0x17152a, 0x5a5880); p.lathe([(.175, -L + .135), (.165, -L + .20), (.145, -L + .27), (.13, -L + .275)], mottle(WHITE, .05, 6), CLOTH, 16, D(1, 1.12, 1))   # spats
    for s in (-1, 1): [p.ball(s * .165, .035, -L + z, .014, .016, .016, GOLD, METAL, 7, 4) for z in (.165, .21, .25)]
    return p


def chairarm(gav):
    def f():
        s = 1 if gav else -1; p = P("chairarm" + ("g" if gav else ""), 1.5)
        p.clay(lambda q: [q.ball(0, 0, 0, .145, .155, .145, seg=16, rings=9), q.tube([(0, 0, 0), (0, -.01, -.38), (0, .015, -.72)], [.14, .118, .122], 0, 0, 16)], mottle(SUIT, .1, 6, SUIT2, -.75, -.2), CLOTH, 360, .028, 2, lambda co, no: .012 * np.exp(-((co[:, 2] + .38) / .1) ** 2) * np.sin(co[:, 2] * 60)); on = Skin(p.parts[-1][0])
        for i in range(5): a = (i + .5) / 5 * TAU; p.ribbon(on, [on.round(a, z)[0] for z in (-.08, -.28, -.5, -.68)], .012, 0x8088a8, CLOTH, .008, 3)
        for i in range(3): p.stud(on, (s * .2, -.07, -.50 - i * .07), .02, .016, GOLD, METAL, 8)
        c = p.lathe([(.115, -.70), (.128, -.705), (.13, -.80), (.112, -.81), (.08, -.80)], WHITE, CLOTH, 16); p.stud(Skin(c), (s * .2, .0, -.755), .024, .02, GOLD, METAL, 9)
        g = grain(OAK, OAK2, 2, 12, .5); p.hand(T((0, 0, -.79)), s, lambda co, no: mix(g(co, no), rgb(0xd07a4a)[None], ss(-.95, -1.1, co[:, 2]) * .4), WOOD, .88, "fist" if gav else "open", 600)
        if gav:   # the gavel: 1 long, its head across in front
            z = -.985; p.lathe([(1e-5, -.06), (.035, -.055), (.058, -.02), (.05, .03), (.036, .10), (.046, .25), (.036, .45), (.034, .70), (.055, .76), (.055, .80)], grain(0x6a3a1a, 0x4a240e, 1), WOOD, 12, T((0, 0, z)) @ rx(-PI / 2))
            h = T((0, .95, z)) @ ry(PI / 2); p.lathe([(1e-5, -.35), (.15, -.35), (.185, -.33), (.19, -.27), (.19, -.20), (.165, -.18), (.15, -.12), (.155, 0), (.15, .12), (.165, .18), (.19, .20), (.19, .27), (.185, .33), (.15, .35), (1e-5, .35)], grain(0x9a5c2c, 0x6e3a18, 0), WOOD, 20, h)
            for q in (-1, 1): p.ring(.192, .016, GOLD, METAL, 18, 4, h @ T((0, 0, q * .235)), r2=.03)
            p.lathe([(.058, 0), (.05, .018), (1e-5, .02)], GOLD, METAL, 12, T((0, 1.135, z)) @ rx(-PI / 2))
        return p
    return f


def board():
    p = P("board", 1.4)
    for i, (w, sz, c) in enumerate((("NO!", .31, 0xe07a5a), ("NEXT!", .20, 0xf0b83a))):
        m = rz(PI * i) @ T((0, .25, .70)) @ rx(.34)
        for s in (-1, 1): rbox(p, .13, .085, 1.38, m @ T((s * .41, 0, 0)), grain(FR, FR2), WOOD, .03, 2); p.lathe([(.025, 0), (.02, .012), (1e-5, .015)], 0xd09a58, WOOD, 7, m @ T((s * .41, .042, .58)) @ rx(-PI / 2))
        for z in (.60, -.50): rbox(p, .72, .075, .13, m @ T((0, 0, z)), grain(0x9c6832, FR2, 0), WOOD, .025, 1)
        rbox(p, .74, .03, 1.02, m @ T((0, .0, .05)), slate, MATTE, .01, 1); k = m @ T((0, .018, 0)); p.text(w, sz, k @ T((0, 0, .20)) @ ry(.07), CHALK, MATTE, 0, 1)
        line(p, [(.28, -.02), (.0, -.045), (-.28, -.01)], .018, k, c); [line(p, [(.28, z), (-.28 + .12 * j, z + .008)], .012, k, CHALK) for j, z in enumerate((-.15, -.25, -.35))]
    for s in (-1, 1): p.lathe([(.03, -.07), (.03, .07), (1e-5, .07)], GOLD, METAL, 10, T((s * .30, 0, 1.365)) @ ry(PI / 2)); p.chain([(s * .465, .36, .42), (s * .475, .15, .33), (s * .475, -.15, .33), (s * .465, -.36, .42)], .035, STEEL, METAL, 9, .30, 5)
    return p


def papers():
    p = P("papers", 1.4); rd = random.Random(2)
    def sheets(i, z, a, x):
        sg = rd.random() * 6; W, H = .98, 1.33; c, s = cos(a), sin(a)
        def f(u, v): X, Y = (u - .5) * W, (v - .5) * H; e = max(0, abs(u - .5) * 2 - .4) * max(0, abs(v - .5) * 2 - .4); return (x + X * c - Y * s, X * s + Y * c, z + .012 * sin(u * 5 + sg) + .14 * e * (1 if sin(sg + (u > .5) * 2 + (v > .5) * 3) > 0 else -.25))
        p.cloth(6, 6, f, (0xd8d2c2, 0xcdc19f, 0xdedad0, 0xb9c6cc, 0xd8d2c2, 0xdedad0)[i], CLOTH, .062)
    for i in range(6): sheets(i, .05 + i * .112, i * .12, (i % 3) * .05)
    on = Skin(p.parts[-1][0]); m = T((.10, 0, 0)) @ rz(.60)   # written so that whoever stands in front can read it
    t = p.text("MINUTES", .18, I4, 0x23305c, MATTE, 0, 1)
    for v in t.data.vertices: q = m @ V((v.co.x, -v.co.z - .36, 1)); v.co = on.ray((q.x, q.y, 3), (0, 0, -1))[0] + V((0, 0, .008))
    p._out(t, (0, 0, 1))
    for i in range(5): y = -.18 + i * .11; p.ribbon(on, [m @ V((x, y, .7)) for x in (.38, 0, -.38 + .2 * (i == 4) + .06 * (i % 2))], .030, 0x6c7288, MATTE, .010, 1)
    p.ribbon(on, [m @ V((-.22 + cos(a) * .15, .36 + sin(a) * .15, .7)) for a in [i / 14 * 5.6 for i in range(15)]], .022, 0x8a5a30, MATTE, .009, 1)   # a coffee was had
    c = T((.03, .50, .64)) @ rz(.30); rbox(p, .46, .12, .16, c, 0xc02c28, PAINT, .04, 3)   # the clip
    for s in (-1, 1): p.rope([c @ V(a) for a in ((-.16 * s, -.02, .06), (-.10 * s, -.10, .10), (-.05 * s, -.17, .115), (0, -.18, .115))], .016, STEEL, METAL, 6, 2)
    return p


# ================================================================== General Delivery
RED, RED2, BLUE, BLUE2 = 0xc4241c, 0x84120e, 0x27447e, 0x182a54
EYEP = lambda s: T((s * .215, .545, 2.735)) @ rz(-s * .12) @ rx(.18) @ D(.145, .115, .15)


def post():
    p = P("post", 1.4)
    def prof(i):   # the outline seen from the side, i metres smaller
        y, z0, r, n = .60 - i, .90 + i, .10, 20; q = [(y - r + cos(a) * r, z0 + r + sin(a) * r) for a in (-PI / 2, -PI / 3, -PI / 6, 0)] + [(y, z) for z in (1.15, 1.3, 1.45, 1.6, 1.75, 1.9, 2.05, 2.2, 2.33, 2.46)]
        q += [(cos(a) * y, 2.6 + sin(a) * y) for a in [j / n * PI for j in range(n + 1)]] + [(-y, z) for z in (2.46, 2.33, 2.2, 2.05, 1.9, 1.75, 1.6, 1.45, 1.3, 1.15)] + [(-y + r - cos(a) * r, z0 + r + sin(a) * r) for a in (0, -PI / 6, -PI / 3, -PI / 2)]; return q
    st = [(-.715, .19), (-.725, .155), (-.75, .14), (-.75, .05), (-.742, .022), (-.725, .006), (-.70, 0), (-.56, 0), (-.42, 0), (-.28, 0), (-.14, 0), (0, 0)]; st += [(-x, i) for x, i in st[-2::-1]]; n = len(prof(0)); k = len(st) - 1
    vs = [(x, y, z) for x, i in st for y, z in prof(i)]; m0 = len(vs); vs += [(-.715, 0, 1.9), (.715, 0, 1.9)]; fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k) for i in range(n)] + [((i + 1) % n, i, m0) for i in range(n)] + [(k * n + i, k * n + (i + 1) % n, m0 + 1) for i in range(n)]
    def enamel(co, no): a = fbm(co, 2.4); c = mix(rgb(RED)[None] * (1 + .10 * a)[:, None], rgb(RED2)[None], ss(1.5, .9, co[:, 2]) * .6); return mix(c, rgb(0xe0503c)[None], ss(.5, 1, no[:, 2]) * .25)
    bx = p.mesh(vs, fs, enamel, PAINT, None, True, .6, True); on = SKINS["post"] = Skin(bx); fr = lambda x, z, o=0: on.front(x, z)[0] + V((0, o, 0))
    for s in (-1, 1): p.tube([(s * .70, y, z) for y, z in prof(-.006)[3:-3]], .020, RED2, PAINT, 6)   # the seams
    rbox(p, 1.42, 1.12, .10, T((0, 0, .90)), IRON, METAL, .03, 2)
    p.clay(lambda q: [q.ball(0, 0, .86, .55, .32, .12, seg=18)] + [q.ball(s * .38, 0, .90, .19, .20, .16, seg=12) for s in (-1, 1)], mottle(BLUE, .1, 5), CLOTH, 180, .045, 2)
    # ------ the face on the dome
    def nose(q):
        q.ball(0, .68, 2.555, .125, .135, .115, seg=16, rings=10); q.tube([(0, .58, 2.76), (0, .66, 2.60)], [.06, .09], 0, 0, 12)
        for s in (-1, 1): q.ball(s * .095, .645, 2.53, .068, .075, .06)
    p.clay(nose, lambda co, no: mix(rgb(0xd8402c)[None], rgb(0xf0826a)[None], ss(.68, .82, co[:, 1]) * .8), PAINT, 340, .021, 2)
    for s in (-1, 1):
        p.eye(EYEP(s), (-s * .08, .0), white=0xe4dfd2, iris=0x3f7a9a, lid=0xa81c14, up=.34, low=.72, slant=-s * .10, seg=20)
        p.rope([(s * .09, .655, 2.60), (s * .22, .68, 2.565), (s * .36, .625, 2.60)], [.01, .030, .008], 0xa01a12, PAINT, 8, 5)   # bags: many years of early rounds
        p.clay(lambda q: q.tube([(s * .05, .655, 2.905), (s * .17, .68, 2.96), (s * .33, .64, 2.955), (s * .47, .55, 2.87), (s * .53, .50, 2.78)], [.04, .074, .078, .058, .014], 0, 0, 10), WHITE, HAIR, 290, .021, 1, lambda co, no: .014 * np.sin((co[:, 2] + np.abs(co[:, 0]) * .5) * 88))
        p.ball(s * .46, .575, 2.52, .12, .05, .085, 0xe45a44, PAINT, 16, 8, rz(-s * .22))
    def tache(q):
        for s in (-1, 1): q.tube([(0, .69, 2.43), (s * .13, .745, 2.415), (s * .28, .73, 2.365), (s * .43, .68, 2.345), (s * .57, .62, 2.41), (s * .64, .60, 2.52), (s * .60, .60, 2.60), (s * .55, .61, 2.58)], [.06, .105, .115, .092, .074, .062, .052, .036], 0, 0, 14)
    p.clay(tache, lambda co, no: mix(rgb(SNOW)[None] * (1 + .10 * fbm(co, 6))[:, None], rgb(0xb0a890)[None], ss(.0, -.9, no[:, 2]) * .5), HAIR, 900, .021, 1, lambda co, no: .016 * np.sin((co[:, 2] + .5 * np.abs(co[:, 0]) * ss(0, .4, np.abs(co[:, 0]))) * 66 + np.abs(co[:, 0]) * 7) * ss(0, .05, np.abs(co[:, 0])) - .03 * ss(.03, 0, np.abs(co[:, 0])))
    # ------ the slot is his mouth; shut: the flap is down and a corner of a letter shows
    loop(p, [fr(x, 2.09 + z, .020) for x, z in rrect(1.16, .25, .11, 5)], .034, RED2, PAINT, 8)
    p.cloth(14, 4, lambda u, v: ((u - .5) * 1.06, .618 + .030 * sin(v * PI) + .012 * v, 2.185 - .185 * v), 0xb4bac2, METAL, .022); p.tube([(-.54, .625, 2.19), (.54, .625, 2.19)], .018, STEEL, METAL, 8); p.tube([(-.50, .640, 2.005), (.50, .640, 2.005)], .015, 0xc8ced6, METAL, 7)
    p.text("LETTERS", .115, T((0, .666, 2.092)), 0x565e6c, METAL, 0, 2); p.poly([(.30, .02), (.17, -.075), (.10, .02)], .02, T((0, .625, 1.99)), 0xd8ccb0, CLOTH)
    for s in (-1, 1): p.stud(on, (s * .635, .7, 2.09), .032, .025, GOLD, METAL, 9)
    # ------ on his chest: the plate with the hours, the medals, a belt
    pl = T((.33, .605, 1.56)); rbox(p, .62, .035, .50, pl, 0xd8d2c0, PAINT, .015, 2); loop(p, [pl @ V((x, .02, z)) for x, z in rrect(.60, .48, .05, 3)], .014, GOLD, METAL, 5)
    for s, z, h, c in (("COLLECTION", .145, .088, 0x8a1610), ("05:00", .03, .125, INK), ("SHARP!", -.11, .125, 0x8a1610)): p.text(s, h, pl @ T((0, .019, z)), c, PAINT, 0, 2)
    for i, (c, c2) in enumerate(((0x2b6cb0, 0xd8d2c0), (0x2b8a5a, 0xe0b030), (0xe0b030, 0x8a1610))):
        x = -.15 - i * .185; z = 1.74 - .02 * (i % 2); p.poly([(-.07, .0), (.07, .0), (.06, -.16), (0, -.20), (-.06, -.16)], .03, T((x, .608, z)), c, CLOTH, False); p.poly([(-.02, .0), (.02, .0), (.018, -.19), (-.018, -.19)], .012, T((x, .626, z)), c2, CLOTH, False); rbox(p, .16, .03, .035, T((x, .622, z + .01)), GOLD, METAL, .01, 2)
        mm = T((x, .612, z - .255))
        if i != 1: p.lathe([(.075, 0), (.075, .02), (.066, .030), (.058, .022), (1e-5, .024)], (GOLD, 0, 0xb87038)[i], METAL, 14, mm @ rx(-PI / 2))
        else: p.poly(star(.095), .035, mm @ T((0, .012, 0)), GOLD, METAL, False)
        p.poly(star(.04), .012, mm @ T((0, .032, 0)), GOLD2, METAL, False)
    def belt(a): x, y = sin(a), cos(a); k = 1 / (abs(x / .775) ** 8 + abs(y / .625) ** 8) ** (1 / 8); return x * k, y * k
    N = 56; vs = [(belt(i / N * TAU)[0] * (1 + e), belt(i / N * TAU)[1] * (1 + e), z) for z, e in ((1.02, 0), (1.03, .022), (1.15, .022), (1.16, 0)) for i in range(N)]
    p.mesh(vs, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(3) for i in range(N)], 0x3a2016, PLASTIC, None, True, .8, True)
    rbox(p, .26, .05, .19, T((0, .645, 1.09)), GOLD, METAL, .03, 3); envelope(p, T((0, .675, 1.09)), .17, .11, True, .015)
    # ------ epaulettes with a fringe, the post horn on his sides
    for s in (-1, 1):
        m = T((s * .86, 0, 2.53)) @ ry(s * .16)
        p.lathe([(1e-5, -.06), (.20, -.05), (.225, -.02), (.215, .015), (.16, .04), (1e-5, .055)], GOLD, METAL, 18, m @ D(1, 1.5, 1)); p.ring(.165, .024, GOLD2, METAL, 16, 4, m @ T((0, 0, .035)) @ D(1, 1.5, 1)); p.poly(star(.085), .03, m @ T((0, 0, .06)) @ rx(PI / 2), SNOW, METAL)
        for i in range(15): a = (i - 7) / 7 * 1.75; x, y = cos(a) * .208, sin(a) * .315; p.tube([m @ V((x * s, y, -.03)), m @ V((x * s * 1.06, y * 1.03, -.10)), m @ V((x * s * 1.08, y * 1.05, -.17))], [.018, .022, .024], GOLD if i % 2 else 0xb87a14, METAL, 6)
        h = T((s * .722, 0, 1.56)) @ rz(-s * PI / 2); p.rope([h @ V(q) for q in ((-.30, .0, .16), (-.10, .012, .13), (.12, .016, .10), (.20, .018, -.02), (.10, .02, -.13), (-.06, .02, -.12), (-.11, .022, -.01), (-.02, .03, .09), (.16, .03, .11), (.27, .02, .13))], [.014, .018, .02, .022, .022, .024, .026, .03, .034, .05], GOLD, METAL, 8, 4); p.lathe([(.05, 0), (.07, .05), (.115, .09), (.10, .09), (1e-5, .03)], GOLD, METAL, 14, h @ T((.27, .03, .13)) @ ry(1.35))
    # ------ behind: the door for emptying him, a lock, a card, stamps stuck on by admirers
    b = rz(PI) @ T((0, .60, 1.62)); rbox(p, 1.06, .05, .82, b, lambda co, no: enamel(co, no) * .92, PAINT, .05, 3)
    for z in (-.25, .25): p.lathe([(.035, -.08), (.035, .08), (1e-5, .085)], IRON, METAL, 10, b @ T((.55, .01, z)))
    p.lathe([(.075, 0), (.07, .025), (1e-5, .03)], GOLD, METAL, 14, b @ T((-.38, .025, 0)) @ rx(-PI / 2)); p.poly([(-.012, -.045), (.012, -.045), (.012, .0), (.022, .025), (0, .04), (-.022, .025), (-.012, .0)], .01, b @ T((-.38, .058, 0)), INK, MATTE, False)
    cd = b @ T((.08, .03, .14)) @ ry(-.07); rbox(p, .58, .02, .34, cd, 0xd8ccb0, CLOTH, .008, 1); [p.text(s, h, cd @ T((0, .012, z)), c, MATTE, 0, 2) for s, h, z, c in (("YOU WERE", .085, .09, INK), ("OUT", .13, -.035, 0x8a1610))]; pearl(p, cd @ V((0, .015, .15)), .025, GOLD, METAL)
    def sticker(m, w, h, c, mark):
        e = lambda x, z, i: (x * (1 + .05 * (i % 2)), z * (1 + .05 * (i % 2))); t = [e(x, z, i) for i, (x, z) in enumerate([(-w / 2 + w * i / 7, -h / 2) for i in range(7)] + [(w / 2, -h / 2 + h * i / 7) for i in range(7)] + [(w / 2 - w * i / 7, h / 2) for i in range(7)] + [(-w / 2, h / 2 - h * i / 7) for i in range(7)])]
        p.poly(t, .012, m, SNOW, CLOTH, False); p.poly(rrect(w * .78, h * .8, .01, 1), .008, m @ T((0, .006, 0)), c, CLOTH, False); p.poly(mark, .008, m @ T((0, .011, 0)), 0xe6dcc4, CLOTH, False)
    sticker(b @ T((-.20, .03, -.24)) @ ry(.2), .22, .26, 0x2b6cb0, star(.07)); sticker(b @ T((.10, .03, -.25)) @ ry(-.12), .20, .25, 0x2b8a5a, oval(.05, .07, 12)); sticker(T((-.53, .603, 1.30)) @ ry(.25), .19, .23, 0x7a4fb8, star(.06, 4))
    # ------ the cap: blue cloth, gold cord, a winged letter
    c = T((0, .02, 3.26)) @ rx(.05)
    p.lathe([(.52, -.20), (.565, -.20), (.575, -.18), (.575, .05), (.56, .07)], mottle(BLUE, .1, 5), CLOTH, 30, c @ D(1, .92, 1))
    for z in (-.165, .035): p.ring(.577, .014, GOLD, METAL, 26, 4, c @ T((0, 0, z)) @ D(1, .92, 1))
    def crown(q): q.lathe([(1e-5, .02), (.56, .02), (.68, .11), (.745, .175), (.74, .225), (.62, .275), (1e-5, .30)], 0, 0, 40, c @ D(1, .90, 1)); q.ball(0, .36, 3.50, .24, .18, .06)
    p.clay(crown, lambda co, no: mix(rgb(BLUE)[None] * (1 + .10 * fbm(co, 4))[:, None], rgb(0x4068b0)[None], ss(.4, 1, no[:, 2]) * .5), CLOTH, 620, .036, 2, lambda co, no: .012 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 15) * ss(.3, -.3, no[:, 2]))
    p.ring(.742, .015, 0xb02420, CLOTH, 28, 4, c @ T((0, 0, .195)) @ D(1, .90, 1))
    def visor(u, v): a = (u - .5) * 2.2; r = .565 + v * .32 * max(0, cos(a * .68)) ** .8; return c @ V((sin(a) * r, cos(a) * r * .94, -.17 - .02 * v - .07 * v * v * cos(a)))
    p.cloth(20, 3, visor, INK, PLASTIC, .028); p.tube([V(visor(i / 28, 1)) for i in range(29)], .018, GOLD, METAL, 6)
    for s in (-1, 1):
        for i in range(3): u = .5 + s * (.10 + i * .09); q, r = V(visor(u, .72)), V(visor(u + s * .02, .25)); p.ball(*(q.lerp(r, .4) + V((0, .012, .014))), .045, .066, .010, GOLD, METAL, 8, 4, rz(-s * (.35 + i * .22)) @ rx(-.25))
    strand(p, [c @ V((sin(a) * .60, cos(a) * .555, -.15 + .02 * abs(sin(a)))) for a in (-1.2, -.6, 0, .6, 1.2)], .020, GOLD2, 0xf0b83a, METAL, 12, 9, 6, .2, end=1)
    bd = c @ T((0, .56, .02)) @ rx(.10); envelope(p, bd, .24, .16, True, .035, SNOW)
    for s in (-1, 1):
        for i in range(3): p.ball(*(bd @ V((s * (.20 - i * .012), -.01, .045 - i * .045))), .11 - i * .02, .014, .026, GOLD, METAL, 10, 5, ry(-s * (.45 - i * .30)) @ rz(-s * .15))
    # ------ weather: chips and rust
    for i, (x, z, r, d, s) in enumerate(((.66, .99, .05, .0, 1), (-.66, 2.28, .045, .12, 1), (.62, 1.22, .04, .10, 1), (-.02, 1.27, .045, .08, 1), (.6, 2.3, .07, .2, -1), (-.55, 1.12, .07, .1, -1), (-.45, 2.45, .05, .15, -1))): p.chip(on, on.front(x, z, s)[0], r, i, drip=d)
    for i, (s, y, z, r) in enumerate(((1, .35, 1.15, .07), (1, -.30, 2.2, .06), (-1, -.30, 1.2, .08), (-1, .30, 2.1, .05))): p.chip(on, on.ray((s * 3, y, z), (-s, 0, 0))[0], r, 30 + i, drip=.14)
    return p


def postlids():
    p = P("postlids", 1.5)
    for s in (-1, 1): shut(p, EYEP(s), 0xa81c14, PAINT, -s * .06, 0x5c0c08, .60)
    return p


def postmouth():
    """The flap is up and he has a great deal to say; the tongue is a letter."""
    p = P("postmouth", 1.5); openmouth(p, SKINS["post"], (0, .6, 2.075), .572, .145, RED2, .046, PAINT, off=.066, n=40, teeth=.46, tongue=False, sq=.55, clear=.088)
    for x, a, w, c in ((.19, .12, .34, 0xd8ccb0), (-.13, -.15, .36, 0xb8cfd8)): envelope(p, T((x, .765, 2.00 - .01 * (x > 0))) @ rx(-.95) @ ry(a), w, .22, x > 0, .022, c)
    return p


def postleg():
    p = P("postleg", 1.5); L = .95
    p.clay(lambda q: [q.ball(0, 0, 0, .165, .17, .165, seg=16, rings=9), q.ball(0, 0, -.22, .185, .18, .20, seg=16, rings=10), q.tube([(0, 0, -.3), (0, .0, -.52)], [.15, .125], 0, 0, 14)], mottle(BLUE, .1, 6, BLUE2, -.5, -.1), CLOTH, 340, .032, 2, lambda co, no: .010 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 10) * ss(-.2, -.36, co[:, 2])); on = Skin(p.parts[-1][0])
    for s in (-1, 1): p.ribbon(on, [(s * .3, 0, z) for z in (.02, -.15, -.3, -.45)], .045, 0xb02420, CLOTH, .012, 4, True)
    def boot(q): q.tube([(0, -.01, -.42), (0, -.01, -.62), (0, 0, -L + .12)], [.160, .135, .125], 0, 0, 16); q.ball(0, .06, -L + .11, .165, .20, .10, seg=16, rings=9); q.ball(0, .21, -L + .10, .165, .145, .10, seg=16, rings=9); q.ball(0, -.08, -L + .10, .135, .12, .10)
    p.clay(boot, lambda co, no: mix(rgb(0x1b1826)[None], rgb(0x66627e)[None], ss(.5, .95, no[:, 2]) * .6 + .35 * ss(.8, .95, np.sin(np.arctan2(co[:, 0], co[:, 1] + .01) * 2 + .6))), PLASTIC, 440, .028, 2, warp=lambda co: np.c_[co[:, :2], np.maximum(co[:, 2], -L + .04)])
    p.ring(.158, .026, 0x6a3a22, PLASTIC, 16, 5, T((0, -.01, -.42))); p.poly([(cos(a) * .18, .09 + sin(a) * .29) for a in [i / 20 * TAU for i in range(20)]], .055, T((0, 0, -L + .028)) @ rx(-PI / 2) @ D(-1, 1, 1), 0x4a2c1c, PLASTIC)
    loop(p, [T((0, .155, -L + .24)) @ rx(-.55) @ V((x, 0, z)) for x, z in rrect(.12, .09, .02, 2)], .012, GOLD, METAL, 5); p.ring(.140, .018, 0x3a3448, PLASTIC, 14, 4, T((0, .03, -L + .23)) @ rx(.30) @ D(1, 1.1, 1)); return p


def postarm():
    p = P("postarm", 1.5)
    o = p.clay(lambda q: [q.ball(0, 0, 0, .155, .165, .155, seg=16, rings=9), q.tube([(0, 0, 0), (0, -.01, -.38), (0, .01, -.66)], [.15, .125, .125], 0, 0, 16)], mottle(BLUE, .1, 6, BLUE2, -.7, -.1), CLOTH, 360, .028, 2, lambda co, no: .012 * np.exp(-((co[:, 2] + .38) / .1) ** 2) * np.sin(co[:, 2] * 60)); on = Skin(o)
    cu = Skin(p.lathe([(.125, -.56), (.155, -.565), (.158, -.72), (.14, -.735), (.10, -.72)], 0xb02420, CLOTH, 16))
    for z in (-.575, -.705): p.ring(.157, .013, GOLD, METAL, 16, 4, T((0, 0, z)))
    for s in (-1, 1): [p.stud(cu, (s * .3, y, -.64), .022, .018, GOLD, METAL, 8) for y in (-.05, .05)]; [p.ribbon(on, [(s * .1, .2, -.30 - i * .07), (s * .2, .0, -.37 - i * .07), (s * .1, -.2, -.30 - i * .07)], .028, GOLD, METAL, .014, 4) for i in range(2)]
    def fist(q):   # the same from both sides: four rolls of fingers, the thumb on top in front
        q.tube([(0, 0, -.70), (0, 0, -.84)], [.085, .10], 0, 0, 14); q.ball(0, 0, -.95, .10, .13, .11)
        for i in range(4): y = .108 - i * .070; q.tube([(cos(a) * .102, y, -.965 + sin(a) * (.098 - .006 * abs(i - 1.3))) for a in [j / 14 * TAU for j in range(15)]], .046, 0, 0, 9)
        q.tube([(0, .10, -.80), (0, .175, -.87), (0, .185, -.97)], [.05, .052, .040], 0, 0, 10)
    p.clay(fist, mottle(WHITE, .05, 6), CLOTH, 680, .019, 1); p.ring(.092, .020, 0xe0d9ca, CLOTH, 14, 5, T((0, 0, -.745))); return p


def flag():
    p = P("flag", 1.6); p.lathe([(.075, -.04), (.08, -.02), (.08, .02), (.06, .04), (.03, .045), (1e-5, .05)], GOLD2, METAL, 12, ry(PI / 2)); rbox(p, .045, .07, .76, T((0, 0, .42)), 0xb4bac2, METAL, .018, 2)
    f = [(-.05, .50), (.445, .50), (.38, .65), (.445, .80), (-.05, .80)]; o = p.clay(lambda q: q.poly([(y, z) for y, z in f], .075, rz(PI / 2), 0, 0), lambda co, no: mix(rgb(GOLD)[None], rgb(0xf4c040)[None], ss(.5, .8, co[:, 2])), PAINT, 200, .022, 1)
    for s in (-1, 1): p.poly(star(.085), .014, T((s * .040, .15, .65)) @ rz(-s * PI / 2), 0xb02420, PAINT, False); p.stud(Skin(o), (s * .1, 0, .76), .014, .012, GOLD2, METAL, 8)
    return p


def letter():
    """It lies flat, and it glares. Its head is away from the front, so that whoever it flies at can read its face."""
    p = P("letter", 1.4, rz(PI)); rbox(p, 1.08, .74, .05, I4, mottle(0xd8ccb0, .07, 4), CLOTH, .02, 2)
    def lay(q, z, col, k, t=.012, s=1):   # a flat piece lying at z, s = -1 underneath
        n = len(q); return p.mesh([(x, y, s * (z + t)) for x, y in q] + [(x, y, s * (z - .004)) for x, y in q], [tuple(range(n))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], col, k, None, False, None, True)
    lay([(-.53, -.35), (.53, -.35), (0, .07)], .024, 0xcdbf9e, CLOTH, .006); lay([(-.53, .36), (.53, .36), (.06, -.05), (0, -.075), (-.06, -.05)], .026, 0xe6dcc4, CLOTH, .012)
    for s in (-1, 1):
        p.eye(T((s * .135, .165, .042)) @ rx(-PI / 2) @ rz(PI) @ D(.085, .035, .075), (s * .12, -.1), white=0xe8e4da, iris=None, lid=0xc0b08a, lidk=CLOTH, up=.30, slant=-s * .45, pupil=.52, seg=10); p.rope([(s * .035, .215, .085), (s * .13, .262, .09), (s * .235, .30, .07)], [.014, .022, .008], 0x3a2418, HAIR, 6, 2)
        for i in range(4): x = s * .53; y = -.30 + i * .17; lay([(x - .012, y), (x + .012, y), (x + .012, y + .08), (x - .012, y + .08)], .022, (0xc02c28, 0x2b6cb0)[i % 2], CLOTH, .006)
    p.lathe([(.115, 0), (.12, .018), (.10, .028), (.078, .030), (.07, .020), (1e-5, .022)], 0xb8281e, WET, 14, T((0, -.07, .034))); p.rope([(-.035, -.095, .060), (0, -.06, .066), (.035, -.095, .060)], .009, 0x6a100c, WET, 5, 2)
    lay([(.26, .10), (.48, .10), (.48, .32), (.26, .32)], .024, 0x2b8a5a, CLOTH, .010, -1); lay([(.30, .14), (.44, .14), (.44, .28), (.30, .28)], .033, 0xe6dcc4, CLOTH, .006, -1)   # the address side: a stamp, three lines
    for i in range(3): y = .05 - i * .10; lay([(-.34, y), (.10 - .08 * i, y), (.10 - .08 * i, y + .025), (-.34, y + .025)], .022, 0x35406a, MATTE, .006, -1)
    return p


def parcel():
    p = P("parcel", 1.5); W = 1.08
    dent = lambda co: co - ss(.34, .08, np.linalg.norm(co - np.array((.56, .56, .86)), axis=1))[:, None] * np.array((.07, .07, .07))
    o = p.clay(lambda q: rbox(q, W, W, .84, T((0, 0, .425)), 0, 0, .06, 2), lambda co, no: mix(rgb(0xb88a4e)[None] * (1 + .12 * fbm(co, 3))[:, None], rgb(0x8e6432)[None], ss(.16, .0, co[:, 2]) * .5), CLOTH, 300, .05, 1, lambda co, no: .010 * fbm(co, 3), warp=dent); on = Skin(o)
    for a in (0, PI / 2): r = rz(a); p.ribbon(on, [r @ V((0, y, z)) for y, z in ((.56, .0), (.56, .2), (.56, .45), (.56, .78), (.40, .87), (.2, .87), (0, .87), (-.2, .87), (-.40, .87), (-.56, .78), (-.56, .45), (-.56, .2), (-.56, .0))], .15, lambda co, no: mix(rgb(0xc02c28)[None], rgb(0xe05a4a)[None], ss(.3, 1, no[:, 2]) * .4), CLOTH, .020, 1, True, soft=False)
    def bow(q):
        for i in range(4): a = PI / 4 + i * PI / 2; q.ball(cos(a) * .19, sin(a) * .19, .905, .17, .085, .040, rot=rz(a))
        q.ball(0, 0, .915, .07, .07, .045)
    p.clay(bow, 0xd03a30, CLOTH, 190, .026, 1)
    lb = T((-.31, .550, .62)) @ ry(-.05); p.poly(rrect(.38, .25, .02, 2), .02, lb, 0xd8ccb0, CLOTH, False); p.text("YOU", .15, lb @ T((0, .012, 0)), INK, MATTE, 0, 1)
    for x in (-.30, .30): p.poly([(-.09, .02), (0, .16), (.09, .02), (.035, .02), (.035, -.14), (-.035, -.14), (-.035, .02)], .020, rz(PI) @ T((x, .548, .40)), 0x7a1612, MATTE, False)
    p.text("FRAGILE", .16, rz(-PI / 2) @ T((-.31, .556, .22)) @ D(.62, 1, 1), 0x7a1612, MATTE, 0, 1)
    g = rz(PI / 2) @ T((.30, .545, .55)); p.poly(rrect(.22, .26, .01, 2), .020, g, SNOW, CLOTH, False); p.poly(rrect(.17, .21, .01, 1), .008, g @ T((0, .011, 0)), 0x2b6cb0, CLOTH, False); p.poly(star(.065), .008, g @ T((0, .016, 0)), 0xe6dcc4, CLOTH, False)
    for sg in (-1, 1): c, no = on.near((.30, .6, .24)); p.patch(on, [T(c) @ aim(no) @ rz(.6 * sg) @ V((x, y, 0)) for x, y in rrect(.26, .09, .04, 3)], 0xd2a27c, CLOTH, .012 + .008 * (sg > 0), None, (1, .5))
    return p


def stamp():
    p = P("stamp", 1.0); S = 3.8; q = []; h = S / 2 - .10; n = 13
    for i in range(4):   # the edge of a postage stamp
        for j in range(n): a = i * PI / 2; t = -h + 2 * h * j / n; r = h + (.10 if j % 2 else -.02) * (j > 0); q.append((t * cos(a) + r * sin(a), t * sin(a) - r * cos(a)))
    p.poly(q, .22, T((0, 0, .11)) @ rx(-PI / 2), mottle(0xa81c22, .12, 1.2), PLASTIC); rbox(p, 3.34, 3.34, .30, T((0, 0, .35)), grain(0x9a6232, 0x6e3e1c, 0, 2.5, .6), WOOD, .07, 2)
    p.lathe([(.80, .48), (.82, .56), (.70, .62), (.46, .68), (.36, .85), (.34, 1.1), (.44, 1.40), (.47, 1.6), (.40, 1.82), (.36, 1.95), (.46, 2.02), (.64, 2.12), (.72, 2.22), (.745, 2.32), (.74, 2.48), (.70, 2.58), (.62, 2.68), (.52, 2.76), (.38, 2.81), (1e-5, 2.85)], grain(0x8a5026, 0x5a2e12, 2, 4, .6), WOOD, 24)
    for z, r in ((.60, .70), (1.97, .40)): p.ring(r, .05, GOLD, METAL, 22, 5, T((0, 0, z)))
    for i in range(4):   # a brass plate on each side, readable wherever it lands
        m = rz(i * PI / 2) @ T((0, 1.66, .345)); rbox(p, 1.9, .05, .23, m, GOLD, METAL, .02, 1); p.text(("FIRST CLASS", "WITH A THUMP")[i % 2], (.20, .16)[i % 2], m @ T((0, .028, -.005)), 0x4a2008, MATTE, 0, 1); p.lathe([(.12, 0), (.11, .05), (1e-5, .07)], GOLD, METAL, 10, rz(i * PI / 2 + PI / 4) @ T((0, 2.05, .50)))
    for a in (.4, 2.2, 4.4): p.ball(cos(a) * 1.3, sin(a) * 1.25, .50, .22, .15, .012, 0xa81c22, WET, 12, 4, rz(a * 2))   # ink
    return p


def mailbag():
    p = P("mailbag", 1.5); an = lambda co: np.arctan2(co[:, 0], co[:, 1])
    def sack(q): q.ball(0, 0, .50, .70, .65, .50, seg=24, rings=14); q.ball(0, .03, .74, .56, .52, .36, seg=18); q.tube([(0, 0, .95), (0, 0, 1.08), (0, 0, 1.13), (0, 0, 1.25)], [.36, .22, .22, .34], 0, 0, 16); q.ball(.42, .30, .30, .25, .28, .24); q.ball(-.40, -.28, .34, .26, .28, .26)
    o = p.clay(sack, lambda co, no: mix(rgb(0xa87c46)[None] * (1 + .12 * fbm(co, 4))[:, None], rgb(0x70491f)[None], ss(.2, -.9, np.sin(an(co) * 9)) * ss(.7, 1.0, co[:, 2]) * .8 + .4 * ss(.18, 0, co[:, 2])), CLOTH, 560, .04, 2, lambda co, no: .030 * np.sin(an(co) * 9) * ss(.70, .98, co[:, 2]) + .012 * fbm(co, 4), warp=lambda co: np.c_[co[:, :2], np.maximum(co[:, 2], .01)]); on = Skin(o)
    p.ring(.235, .045, 0xd0bc88, CLOTH, 14, 5, T((0, 0, 1.10))); p.rope([(.06, .24, 1.10), (.12, .36, .98), (.09, .50, .84)], [.035, .032, .028], 0xd0bc88, CLOTH, 6, 3); p.ball(.09, .51, .81, .05, .05, .055, 0xd0bc88, CLOTH, 9, 5)
    for x, y, a, b, c in ((.10, .0, .25, .2, 0xd8ccb0), (-.12, .04, -.35, -.5, 0xb8cfd8), (.0, -.10, .05, 1.0, 0xe0c0b0)): envelope(p, T((x, y, 1.24)) @ rz(b) @ ry(a), .26, .22, False, .025, c)
    t = p.text("POST", .30, T((0, 1, .48)), 0x24386e, CLOTH, 0, 1)
    for v in t.data.vertices: q = on.front(v.co.x, v.co.z); v.co = q[0] + q[1] * .012
    c, no = on.near((-.1, -.8, .55)); f = T(c) @ aim(no); p.patch(on, [on.near(f @ V((x, y, 0)))[0] for x, y in rrect(.36, .32, .05, 3)], 0x8a3a30, CLOTH, .020, None, (1, .6))
    for i in range(12): a = (i + .5) / 12 * TAU; x, y = cos(a), sin(a); l = max(abs(x), abs(y)); p.ribbon(on, [f @ V((x / l * .17 * k, y / l * .155 * k, 0)) for k in (.82, 1.22)], .024, 0xe0cfa0, CLOTH, .034, 1, soft=False)
    return p


# ------------------------------------------------------------------ all of them, and how they stand together (joints as in cft-rubble.js)
SETS = dict(belle=(belle, bellehead, bellelids, bellemouth, belarm(0), belarm(1), ball), chair=(chair, chairlids, chairmouth, chairleg, chairarm(0), chairarm(1)), post=(post, postlids, postmouth, postleg, postarm, flag), small=(brick, wall, link, board, papers, letter, parcel, stamp, mailbag))
DIST = {"s_rb_belle": .35, "s_rb_bellehead": .16, "s_rb_chair": .22, "s_rb_post": .16, "s_rb_stamp": .8, "s_rb_letter": .15, "s_rb_link": .15}


def stand(k, o, say=0, nap=0):
    """[(object, matrix)] of a boss, arms a little out; say = the open mouth, nap = the eyes shut."""
    g = lambda n: o["s_rb_" + n]; A = lambda s, x, z, a=.12, b=.22: T((s * x, 0, z)) @ ry(-s * b) @ rx(a); N = T((0, 0, NECK)) if k == "belle" else I4; face = ([(g(k + "mouth"), N)] if say else []) + ([(g(k + "lids"), N)] if nap else [])
    if k == "belle": return face + [(g("belle"), I4), (g("bellehead"), N), (g("bellearm"), A(-1, .72, 2.6, 1.2)), (g("bellearmc"), A(1, .72, 2.6)), (g("ball"), T((1.55, .35, .62)) @ D(.62))]
    if k == "chair": return face + [(g("chair"), I4)] + [(g("chairleg"), T((s * .36, 0, .85)) @ rx(.15 * s)) for s in (-1, 1)] + [(g("chairarm"), A(-1, .85, 2.3)), (g("chairarmg"), A(1, .85, 2.3, .5))]
    if k == "post": return face + [(g("post"), I4), (g("flag"), T((.8, -.2, 2.0)))] + [(g("postleg"), T((s * .38, 0, .95)) @ rx(.15 * s)) for s in (-1, 1)] + [(g("postarm"), A(s, .92, 2.25, .9 if s > 0 else .12)) for s in (-1, 1)]
    return [(g(n), T((x, 0, z)) @ m) for n, x, z, m in (("wall", -5.2, 0, I4), ("brick", -3.3, .8, rx(.5) @ rz(.6)), ("link", -3.3, 2.0, rx(1.0)), ("board", -2.1, 0, I4), ("papers", -.8, .2, rx(.6)), ("letter", .6, 1.2, rx(.9)), ("parcel", 1.9, 0, I4), ("mailbag", 3.3, 0, I4), ("stamp", 5.9, 0, I4))]


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]:
            random.seed(7); q = f(); o = q.join(); objs.append(o)
            if q.end is not None: o.data.transform(q.end)
    bake(objs, DIST, low=.42)
    if not want: write(OUT, objs)
    else: [print("PIECE", o.name, tris(o), " ".join("%.2f..%.2f" % (min(v.co[i] for v in o.data.vertices), max(v.co[i] for v in o.data.vertices)) for i in range(3))) for o in objs]
    if shots:
        o = {q.name: q for q in objs}; os.makedirs(shots, exist_ok=True)
        for k in want or SETS:
            s = stand(k, o)
            if k == "small":
                sheet(os.path.join(shots, "small.png"), s, (0,), 3.4, 15.4, 1.45, 2200)
                for n, x in (("wall", 0), ("letter", 1.0), ("papers", .9), ("brick", .5), ("parcel", .2), ("mailbag", 0), ("board", 0)): sheet(os.path.join(shots, "small-%s.png" % n), [(o["s_rb_" + n], rx(x))], (0, 40, 180), *((2.7, 2.5, 1.15) if n == "wall" else (1.9, 1.8, .6)), 500)
                continue
            W, H, M = dict(belle=(4.3, 5.0, 2.3), chair=(3.0, 4.4, 2.05), post=(3.2, 4.2, 1.9))[k]; sheet(os.path.join(shots, k + ".png"), s, (0, 35, 90, 180), H, W, M, 620)
            fz, fw = dict(belle=(3.5, 1.7), chair=(2.6, 1.9), post=(2.6, 1.9))[k]; sheet(os.path.join(shots, k + "-face.png"), s, (0, 40), fw, fw * 1.1, fz, 800); sheet(os.path.join(shots, k + "-talk.png"), stand(k, o, 1, 1), (0, 40), fw, fw * 1.1, fz, 800)


if __name__ == "__main__": main()
