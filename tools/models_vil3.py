"""The book people of cft-tale.js, sculpted (2026-12-31, docs/dev/villain-models.md row v3): Alice, Mr. Toad and his motor car, the honey
bear and his pot, Holmes, Pinocchio and his nose. Own designs from the public-domain books (docs/dev/storybook-rights.md).

    python -I tools/slots.py blender tools/models_vil3.py -- [alice toad pooh holmes pinocchio car] [--shots DIR]      nobody named = all, writes mod-vil3.glb

Pieces: s_tl_<who> + B body, H head, A upper arm, F forearm with its hand (made for the right side, the game mirrors it), L leg or thigh,
S shin, E closed eyelids, W0.. what swings (hair, scarf, cape). Joints = FIG in cft-tale.js; Blender: z up, front +y, x as in the game.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *
from boss3_kit import B as Pen

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-vil3.glb")
sin, cos = math.sin, math.cos
# the joints, as in FIG: h hips, n neck, s shoulders, l legs, e elbow, kn knee, sw = [(on, place)] what swings
RIG = dict(alice=dict(h=.62, n=.56, s=(.17, .47), l=.08, e=-.19, kn=-.25, sw=[("H", (0, -.06, .26))]),
           toad=dict(h=.5, n=.6, s=(.27, .46), l=.13, e=-.2, sw=[("B", (.06, -.16, .54))]),
           pooh=dict(h=.34, n=.62, s=(.235, .5), l=.14, e=-.16, sw=[("B", (.12, .16, .54))]),
           holmes=dict(h=.84, n=.66, s=(.2, .56), l=.1, e=-.23, kn=-.37, sw=[("B", (0, 0, .62))]),
           pinocchio=dict(h=.48, n=.46, s=(.155, .39), l=.085, e=-.165, kn=-.2))


def lerp(a, b, t): return a + (b - a) * t
def rgbm(a, b, t): return lerp(rgb(a), rgb(b), max(0, min(1, t)))
def nz(x, y=0, z=0): return noise.noise(Vector((x, y, z)))


def eyeat(el, x, z, r, out=.010, turn=.8):
    """The frame of an eye on the egg el = (rx, ry, rz, its middle z): looking out of the face, its lids standing `out` proud of the skin."""
    a, b, c, z0 = el; y = b * math.sqrt(max(.01, 1 - (x / a) ** 2 - ((z - z0) / c) ** 2)); n = Vector((x / a ** 2, y / b ** 2, 0)).normalized(); return T(Vector((x, y, z)) - n * (r[1] * 1.12 - out)) @ rz(-math.atan2(n.x, n.y) * turn) @ D(*r)


def bump(v, w): return math.exp(-(v / w) ** 2)


KEEP = {}


class P(Pen):
    def hold(self): self.held = getattr(self, "held", []) + [self.parts[-1][0]]   # the last part keeps all its corners, see thin()

    def join(self):
        at, k = 0, []
        for o, _, _ in self.parts:
            n = len(o.data.vertices); k += range(at, at + n) if o in getattr(self, "held", []) else []; at += n
        KEEP[self.name] = k; return super().join()

    def lips(self, on, z0, w, up, dark, rose, lean=.0):
        """A closed, smiling mouth on a face: the line, a bow above it, a fuller lip below; w = half its width, up = how far the corners rise."""
        z = lambda x: z0 + up * (x / w) ** 2 + lean * x; at = lambda x, h=0: on.front(x, z(x) + h)[0]
        self.ribbon(on, [at(x * w, .0065 * (1 - abs(x)) * (.75 if x == 0 else 1)) for x in (-.8, -.4, -.15, 0, .15, .4, .8)], [.001, .008, .010, .008, .010, .008, .001], rose, SKIN, .0035, 1, soft=False); self.ribbon(on, [at(x * w, -.0085 * (1 - x * x)) for x in (-.7, -.35, 0, .35, .7)], [.001, .010, .012, .010, .001], rose, SKIN, .0045, 2)
        self.ribbon(on, [at(x * w) for x in (-1.05, -.8, -.4, 0, .4, .8, 1.05)], [.0015, .0045, .005, .005, .005, .0045, .0015], dark, SKIN, .0055, 1, soft=False)

    def visage(self, el, shape, col, k=SKIN, nu=42, nv=30, neck=None):
        """A face: an egg with finer meshes in front; shape(q) -> what to add along the normal and to the point."""
        a_, b_, c_, z0 = el
        def f(u, v):
            t = u * 2 - 1; a = PI * t - .62 * sin(PI * t); b = lerp(-.5 * PI + .20, .5 * PI, v - .045 * sin(TAU * v)); q = Vector((sin(a) * cos(b) * a_, cos(a) * cos(b) * b_, z0 + sin(b) * c_)); n = Vector((q.x / a_ ** 2, q.y / b_ ** 2, (q.z - z0) / c_ ** 2)).normalized(); d, e = shape(q, max(0, min(1, (q.y - .01) / .07))); return q + n * d + Vector(e)
        o = self.surf(nu, nv, f, 0xffffff, k, True, c=(0, 0, z0)); self.parts[-1] = (o, col, k); return o

    def surf(self, nu, nv, fn, col, k, closed=False, c=None, d=None, sharp=None, inside=False):
        """A sheet fn(u, v) -> point (u 0..1 across or round, v 0..1 along); col = a colour or f(u, v, point) -> rgb. It looks away from the axis (or the point c), or along d."""
        w = nu if closed else nu + 1; vs = [Vector(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(w)]
        fs = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
        if callable(col): C = np.array([col(i / nu, j / nv, vs[j * w + i]) for j in range(nv + 1) for i in range(w)]); q = lambda co, no: C
        else: q = col
        o = self.mesh(vs, fs, q, k, None, True, sharp); s = 0
        for f in o.data.polygons: a = Vector(d) if d else f.center - (Vector(c) if c else Vector((0, 0, f.center.z))); s += f.normal.dot(a) * f.area
        if (s < 0) != inside: o.data.flip_normals()
        return o

    def lock(self, pts, w, c0, c1=None, seg=6, n=3, k=HAIR, prof=(.55, 1, 1, .8, .08)):
        """A lock of hair: thick in the middle, thin at the end, darker at the root."""
        q = smooth(pts, n); m = len(q) - 1; r = []
        for i in range(m + 1): f = i / m * (len(prof) - 1); j = min(len(prof) - 2, int(f)); r.append(max(.0012, w * lerp(prof[j], prof[j + 1], f - j)))
        C = [rgbm(c0, c0 if c1 is None else c1, i / m) * (.93 + .12 * ((j * 2) % 3 == 0)) for i in range(m + 1) for j in range(seg)]
        o = self.tube(q, r, 0xffffff, k, seg); L = len(o.data.vertices); C = np.array((C + [C[-1]] * L)[:L]); self.parts[-1] = (o, lambda co, no: C, k); return o

    def stitch(self, on, pts, n, col, L=.016, w=.005, across=False, off=.004):
        """Dashes along a way over the skin (or across it: a mended tear)."""
        q = smooth(pts, 6); m = len(q) - 1
        for i in range(n):
            f = (i + .5) / n * m; j = min(m - 1, int(f)); c = q[j].lerp(q[j + 1], f - j); c, no = on.near(c); t = (q[j + 1] - q[j]).normalized(); t = no.cross(t).normalized() if across else t
            self.ribbon(on, [c - t * L / 2, c + t * L / 2], w, col, CLOTH, off, 1, soft=False)

    def fur(self, on, o, n, L, w, c0, c1, down=(0, 0, -1), lift=.22, keep=None, seed=1):
        """Tufts combed along `down` all over the skin of o; keep(p) -> how much (0 = bald). They take the skin's own normals: soft, no thorns."""
        rd = random.Random(seed); fc = list(o.data.polygons); W = np.cumsum([f.area for f in fc]); vs, fs, C, N = [], [], [], []
        for i in range(n):
            f = fc[min(len(fc) - 1, int(np.searchsorted(W, rd.random() * W[-1])))]; v = [o.data.vertices[a].co for a in f.vertices]; a, b = rd.random(), rd.random()
            if a + b > 1: a, b = 1 - a, 1 - b
            q = v[0] + (v[1] - v[0]) * a + (v[2] - v[0]) * b; g = keep(q) if keep else 1
            if rd.random() > g: continue
            c, no = on.near(q); D_ = Vector(down(q)) if callable(down) else Vector(down); t = D_ - no * D_.dot(no)
            if t.length < .12: t = no.orthogonal()
            t = Matrix.Rotation(rd.uniform(-.5, .5), 3, no) @ t.normalized(); x = no.cross(t); l = L * rd.uniform(.7, 1.25) * (.5 + .5 * g); h = rd.random(); k = len(vs); ww = w * rd.uniform(.8, 1.2)
            vs += [c - x * ww / 2 - no * .002, c + x * ww / 2 - no * .002, c + t * l * .45 + no * (.004 + ww * .16), c + t * l + no * l * lift * rd.uniform(.3, 1)]; fs += [(k, k + 2, k + 3), (k + 2, k + 1, k + 3)]
            if (vs[k + 2] - vs[k]).cross(vs[k + 3] - vs[k]).dot(no) < 0: fs[-2:] = [f_[::-1] for f_ in fs[-2:]]
            C += [rgbm(c0, c1, .30 + h * .25)] * 2 + [rgbm(c0, c1, .40 + h * .35), rgbm(c0, c1, .55 + h * .45)]; N += [(no - x * .35).normalized(), (no + x * .35).normalized(), no, (no + t * .3).normalized()]
        C = np.array(C); me = self.on_(vs, fs, lambda co, no: C, HAIR); me.data.normals_split_custom_set_from_vertices([tuple(a) for a in N]); return me

    def strand(self, pts, w, th, c0, c1, mid, n=2, prof=(.35, .95, 1, .8, .05), k=HAIR):
        """A flat lock of hair with grooves in it; mid = the place it lies round (its broad side looks away from there)."""
        q = smooth(pts, n); m = len(q) - 1; vs, fs, C = [], [], []; X = ((-1, -.1, .55), (-.62, .70, 1), (-.22, .42, .5), (.18, 1, 1), (.60, .62, .8), (1, -.1, .5))
        for i, c in enumerate(q):
            t = (q[min(m, i + 1)] - q[max(0, i - 1)]).normalized(); o = c - Vector(mid); o = (o - t * o.dot(t)).normalized(); x = t.cross(o); f = i / m * (len(prof) - 1); j = min(len(prof) - 2, int(f)); r = lerp(prof[j], prof[j + 1], f - j)
            for a, b, g in X: vs.append(c + x * (a * w * r) + o * (b * th * min(1, r * 1.3))); C.append(rgbm(c0, c1, .25 + .55 * i / m) * (.62 + .42 * g))
        for i in range(m):
            for j in range(6): fs.append((i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j))
        C = np.array(C); return self.mesh(vs, fs, lambda co, no: C, k, None, True, None, True)

    def peep(self, m, look, iris, lid, up=.5, low=1.0, slant=0, white=0xd2cec4, pupil=.32, ir=.60, k=SKIN, seg=14, rim=0x1c1620, glow=None):
        """An eye of radius 1 in the frame m, looking along +y, set flush in the face: iris lighter below, two lights, lids with an edge."""
        keep = self.M; self.M = keep @ m; dr = Vector((look[0], 1, look[1])).normalized(); g = m.inverted(); z = lambda co: np.array([(g @ Vector(q)).z for q in co])
        self.cap_(1.5, 1.0, (0, 1, 0), lambda co, no: mix(rgb(white)[None], rgb(0x7e7884)[None], ss(.05, .75, z(co)) * .8), WET, seg, 4)
        if iris is not None: self.cap_(ir * 1.10, 1.010, dr, rim, WET, 14, 1); self.cap_(ir, 1.022, dr, lambda co, no: mix(rgb(iris)[None] * .55, rgb(iris)[None] * 1.5, ss(.35, -.45, z(co) - look[1])), WET, 14, 2)
        self.cap_(pupil, 1.036, dr, 0x120d16, WET, 12, 1); self.cap_(.15, 1.055, (dr + Vector((-.24, 0, .26))).normalized(), 0xf4f2ee, WET, 8, 1); self.cap_(.07, 1.05, (dr + Vector((.22, 0, -.24))).normalized(), 0xd8d6d2, WET, 6, 1)
        pr = [(1.01, -.02), (1.08, -.05), (1.12, .03), (1.08, .20), (.86, .66), (.45, .98), (1e-5, 1.10)]
        self.lathe(pr, lid, k, seg, ry(slant) @ rx(up)); self.lathe([(a * .985, -b) for a, b in pr][::-1], lid, k, seg, ry(-slant * .5) @ rx(-low)); self.M = keep

    def paw(self, m, col, k, size, n=380, fat=1, fingers=4, curl=1, vox=.017):
        """A relaxed right hand hanging down -z from the wrist at 0: the palm looks to -x, the thumb is in front, the fingers a little bent."""
        def f(q):
            q.ball(0, 0, -.10, .050 * fat, .105, .11); q.tube([(0, 0, .03), (0, 0, -.07)], [.052 * fat, .066], 0, 0, 8); ln = (.90, 1, .94, .78) if fingers == 4 else (.95, 1, .85)
            for i in range(fingers):
                y = (.082 if fingers == 4 else .072) - i * (.164 if fingers == 4 else .144) / (fingers - 1); l = ln[i]; r = (.031 if fingers == 4 else .040) * fat; g = y * 1.22
                q.tube([(.004, y, -.14), (.008, g, -.15 - .11 * l), (-.012 * curl, g * 1.05, -.15 - .20 * l), (-.044 * curl, g * 1.02, -.15 - .275 * l)], [r * 1.05, r * 1.05, r, r * .82], 0, 0, 8)
            q.tube([(-.005, .070, -.045), (-.016, .135, -.10), (-.030, .162, -.175), (-.050, .158, -.235)], [.036 * fat, .036 * fat, .033 * fat, .024 * fat], 0, 0, 8)
        keep = self.M; self.M = keep @ m @ D(size); o = self.clay(f, col, k, n, vox, 1); self.M = keep; return o

    def lids(self, frames, col, lash, k=SKIN, big=1.20):
        """The closed eyes: a round lid with its crease and lashes."""
        for m in frames:
            keep = self.M; self.M = m; self.lathe([(max(1e-5, sin(a) * big), cos(a) * big) for a in (1.75, 1.4, 1.05, .7, .35, 0)], col, k, 16, aim((0, 1, 0)))
            self.tube([(sin(a) * .98 * big, cos(a) * .80 * big + .05, -.42 * big - .30 * cos(a) + .12) for a in (-1.2, -.8, -.4, 0, .4, .8, 1.2)], [.02, .06, .07, .075, .07, .06, .02], lash, HAIR, 5); self.M = keep


def tint(c, amp=.07, s=9, low=None, z0=0, z1=1, e=.6):
    """A colour with life in it; low = another one towards z0."""
    def f(co, no):
        a = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        return a if low is None else mix(a, rgb(low)[None], ss(z1, z0, co[:, 2]) * e)
    return f


def face(base, blush, spots, deep=None, neck=0):
    """Skin with rosy places: spots = [(x, z, radius, how much)] on both sides of the front."""
    def f(co, no):
        c = rgb(base)[None] * (1 + .03 * fbm(co, 9))[:, None]
        for x, z, r, k in spots: c = mix(c, rgb(blush)[None], k * np.exp(-((np.abs(co[:, 0]) - x) ** 2 + (co[:, 2] - z) ** 2) / r ** 2) * ss(-.02, .06, co[:, 1]))
        return mix(c, rgb(deep or blush)[None], .35 * ss(neck + .03, neck - .03, co[:, 2]))
    return f


def sockets(eyes, r, d, more=None):
    """Pushes the skin in round the eyes. eyes = [(x, z)]"""
    def f(co, no):
        s = np.zeros(len(co))
        for x, z in eyes: q = np.hypot(co[:, 0] - x, (co[:, 2] - z) * .9) / r; s -= d * np.exp(-q ** 4) * ss(0, .06, co[:, 1])
        return s + (more(co, no) if more else 0)
    return f


# ================================================================== Alice
SK, BL = 0xd9a683, 0xcc6f58
YEL, YELD, WHT, WHTD, BLU, BLUD, HA, HB = 0xc68e14, 0x8a5608, 0xc9c2b4, 0x9a94a0, 0x2468a0, 0x143f6c, 0xc8942e, 0x8e5e16
AEL = (.186, .172, .190, .218)
AEYE = [eyeat(AEL, s * .080, .200, (.046, .036, .056), .009) for s in (-1, 1)]


def skirt(a, t, off=0):   # a = 0 is the front
    f = cos(a * 9 + .9 * sin(a * 2 + .5)); r = (.120 + .262 * sin(min(1, t) * PI / 2) ** .92) * (1 + .115 * t ** 1.3 * f) + off + .020 * max(0, t - .8) / .2; return Vector((sin(a) * r, cos(a) * r * .93, .235 - .435 * t - .014 * f * t))


def bodice(a, z, off=0):
    q = ((.20, .124, .108), (.26, .121, .106), (.34, .138, .120), (.42, .150, .122), (.48, .152, .108), (.52, .120, .088), (.555, .068, .062), (.60, .052, .05)); i = next((i for i in range(len(q) - 1) if z <= q[i + 1][0]), len(q) - 2); f = (z - q[i][0]) / (q[i + 1][0] - q[i][0]); f = f * f * (3 - 2 * f) * .5 + f * .5
    x, y = lerp(q[i][1], q[i + 1][1], f), lerp(q[i][2], q[i + 1][2], f); g = 1 + .02 * cos(a * 14) * max(0, 1 - abs(z - .28) / .1); return Vector((sin(a) * (x * g + off), cos(a) * (y * g + off), z))


def aliceB():
    p = P("s_tl_aliceB")
    p.surf(22, 8, lambda u, v: bodice(u * TAU, .20 + .38 * v), lambda u, v, q: rgbm(YEL, YELD, .5 * max(0, .32 - q.z) / .12), CLOTH, True)
    def sc(u, v, q):
        f = .5 - .5 * cos(u * TAU * 9 + .9 * sin(u * TAU * 2 + .5)); c = rgbm(YEL, YELD, f * v * .75 + .1 * nz(u * 20, v * 6)); return rgbm(0x7a3f1a, 0x5a2c10, f) if .74 < v < .80 or .84 < v < .88 else c
    sk = p.surf(54, 14, lambda u, v: skirt(u * TAU, v), sc, CLOTH, True)
    p.hold()
    def lace(u, v): a = u * TAU; q = skirt(a, .96, -.028 + .02 * v); q.z -= .046 * v + (.012 * (int(round(u * 60)) % 2) if v > .9 else 0); return q
    p.surf(60, 2, lace, lambda u, v, q: rgbm(WHTD, WHT, v), CLOTH, True); p.surf(27, 2, lambda u, v: skirt(u * TAU, .98 - .5 * v, -.035) + Vector((0, 0, -.035 * (1 - v))), 0x8a8494, CLOTH, True, inside=True)
    # the pinafore: skirt, frill, bib, straps with wings, a pocket
    ED = .98
    def ap(u, v, off=.010): return skirt(lerp(-ED, ED, u) * (1 - .10 * (1 - v)), .02 + v * .74, off)
    shade = lambda u, v, q: rgbm(WHT, WHTD, (.5 - .5 * cos(math.atan2(q.x, q.y) * 9 + .9 * sin(math.atan2(q.x, q.y) * 2 + .5))) * v * .85)
    apr = p.surf(20, 9, ap, shade, CLOTH)
    way = [ap(0, j / 10) for j in range(10)] + [ap(i / 18, 1) for i in range(19)] + [ap(1, 1 - j / 10) for j in range(1, 11)]; N = len(way) - 1
    def frill(u, v):
        f = u * N; i = min(N - 1, int(f)); q = way[i].lerp(way[i + 1], f - i); t = (way[i + 1] - way[i]).normalized(); n = Vector((q.x, q.y, .1)).normalized(); o = t.cross(n); return q + o * (.040 * v) * -1 + n * (.006 + .011 * v * sin(f * 2.6))
    if (frill(.5, 1) - frill(.5, 0)).z > 0: fr = lambda u, v: frill(u, 0) * 2 - frill(u, v) + Vector((0, 0, 0))
    else: fr = frill
    p.surf(84, 1, fr, lambda u, v, q: rgbm(WHTD, WHT, .3 + v * .7), CLOTH); p.surf(42, 1, lambda u, v: Vector((fr(u, v).x * .982, fr(u, v).y * .982, fr(u, v).z)), 0x8a8494, CLOTH, inside=True)
    bib = p.surf(10, 5, lambda u, v: bodice(lerp(-1, 1, u) * (.66 - .06 * v), .23 + .235 * v, .009), lambda u, v, q: rgbm(WHT, WHTD, .3 * (1 - v)), CLOTH); on = Skin(p.parts[0][0], bib)
    p.ribbon(on, [bodice(a, .462, .01) for a in (-.6, -.3, 0, .3, .6)], .022, BLU, CLOTH, .008, 2, flat=True)
    for i in (-1, 0, 1): p.ribbon(on, [bodice(i * .26, z, .01) for z in (.26, .34, .44)], .007, WHTD, CLOTH, .006, 2)
    for s in (-1, 1):
        st = smooth([bodice(s * .60, .455, .008), bodice(s * .95, .50, .012), (s * .118, .0, .533), bodice(s * 2.2, .50, .012), bodice(s * 2.5, .40, .008), bodice(s * 2.75, .25, .008)], 4); on2 = Skin(p.parts[0][0], bib)
        p.ribbon(on2, st, .040, WHT, CLOTH, .010, 1, flat=True, soft=False); m = len(st) - 1
        def wing(u, v): f = u * m; i = min(m - 1, int(f)); q = st[i].lerp(st[i + 1], f - i); b = sin(PI * min(1, u * 1.05)) ** .6; return q + Vector((s * .058 * v * b, 0, .020 * v * b)) + Vector((0, 0, .010 * v * sin(u * 34) * b))
        for ins in (0, 1): p.surf(28, 2, (lambda u, v: wing(u, v)) if not ins else (lambda u, v: wing(u, v) - Vector((0, 0, .004))), lambda u, v, q: rgbm(WHTD, WHT, .35 + .65 * v), CLOTH, d=(0, 0, 1), inside=bool(ins))
        # collar
        p.patch(on, [bodice(s * a, z) for a, z in ((.03, .555), (.05, .520), (.35, .488), (.85, .495), (1.3, .515), (1.3, .550), (.7, .562))], WHT, CLOTH, .012, None, (1, .6))
    pk = Skin(apr); c = lambda a, t: skirt(a, t, .012); p.patch(pk, [c(.28, .30), c(.68, .30), c(.70, .52), c(.60, .60), c(.36, .60), c(.27, .52)], WHT, CLOTH, .012, None, (1, .8)); p.ribbon(pk, [c(.27, .31), c(.48, .315), c(.69, .31)], .016, BLU, CLOTH, .018, 2, flat=True)
    q = c(.46, .27); m = T(q + Vector((0, .006, .012))) @ rz(-.46) @ ry(.16) @ rx(.28); p.box(.062, .005, .090, 0, 0, 0, 0xc9c0a8, MATTE, .003, m); p.poly([(0, -.020), (.017, .003), (.012, .015), (.0, .008), (-.012, .015), (-.017, .003)], .003, m @ T((0, .004, .008)), 0xb0202c, MATTE)   # a playing card
    # sash, bow at the back, brooch
    p.surf(28, 3, lambda u, v: Vector((sin(u * TAU) * (.128 + .012 * sin(v * PI)), cos(u * TAU) * (.113 + .012 * sin(v * PI)), .205 + .052 * v)), lambda u, v, q: rgbm(BLU, BLUD, .5 * abs(sin(v * 9 + u * 20))), CLOTH, True)
    for s in (-1, 1):
        def loop(q): q.ball(s * .080, -.150, .255, .078, .030, .050, rot=ry(-s * .35)); q.tube([(0, -.14, .235), (s * .05, -.148, .245)], [.022, .036], 0, 0, 8)
        p.clay(loop, tint(BLU, .1, 14, BLUD, .20, .26), CLOTH, 170, .010, 1, lambda co, no: .005 * np.sin(np.arctan2(co[:, 2] - .235, np.abs(co[:, 0])) * 15))
        def tail(u, v): b = skirt(PI - s * (.10 + .20 * v), .05 + .68 * v, .014 + .010 * v); return b + Vector(((u - .5) * (.045 + .035 * v), 0, -.022 * (1 - abs(u * 2 - 1)) * (v > .95) + .0))
        p.surf(4, 8, tail, lambda u, v, q: rgbm(BLU, BLUD, .55 * (.5 + .5 * sin(u * 9 + v * 5))), CLOTH, d=(0, -1, .3))
    p.ball(0, -.150, .238, .026, .022, .030, BLUD, CLOTH, 9, 6); p.stud(on, (0, .13, .512), .021, .014, 0xc09028, METAL, 10); p.ball(0, .118, .514, .010, .008, .010, 0x2f8f6a, WET, 8, 4)
    return p


def aliceH():
    p = P("s_tl_aliceH")
    def sh(q, f):
        x, z = q.x, q.z; ax = abs(x); d = f * (-.007 * math.exp(-(math.hypot(ax - .080, z - .200) / .056) ** 4) + .010 * bump(math.hypot(ax - .098, z - .122), .045) + .012 * bump(x, .040) * bump(z - .052, .024) + .007 * bump(x, .040) * bump(z - .097, .018))
        n = f * (.030 * bump(x, .0175) * bump(z - .150, .0165) + .008 * bump(x, .013) * max(0, 1 - abs(z - .185) / .05)); t = max(0, min(1, (.17 - z) / .14)); return d, (-x * .20 * t * t, n, .012 * t * f)
    h = p.visage(AEL, sh, face(SK, BL, [(.104, .128, .036, .55), (0, .150, .015, .40)], 0xb06a50)); p.lathe([(.046, -.06), (.045, 0), (.052, .05)], tint(SK, .03, 9, 0xb87a5c, .06, -.03), SKIN, 12); on = Skin(h)
    for s, m in zip((-1, 1), AEYE):
        p.peep(m, (-s * .10, -.02), 0x2f8a5c, 0xcc9672, .56, 1.02, s * .10, pupil=.34, ir=.64)
        p.rope([m @ Vector((s * x, y, z)) for x, y, z in ((-1.0, .50, .32), (-.55, .98, .74), (.05, 1.10, .86), (.7, .92, .68), (1.12, .52, .34), (1.40, .36, .46))], [.002, .0048, .006, .006, .005, .0008], 0x4a2a14, HAIR, 5, 2)
        for x, z in ((.62, .80), (.95, .58)): p.tube([m @ Vector((s * x, .86, z)), m @ Vector((s * (x + .30), .90, z + .30))], [.0032, .0006], 0x4a2a14, HAIR, 3)
        q = [on.front(s * x, z)[0] + Vector((0, .002, 0)) for x, z in ((.044, .272), (.076, .286), (.108, .283), (.132, .268))]; p.rope(q, [.004, .0075, .0065, .0015], 0x9a6a24, HAIR, 5, 2)
        for i in range(3): p.blot(on, (s * (.074 + .017 * i), .16, .143 + .009 * (i % 2)), .0032, 0xc08460, SKIN, .0012, 5, i)
    # lips: closed, one corner higher (she has just thought of something)
    p.lips(on, .0935, .043, .0125, 0x8a3a34, 0xc0665c, .06)
    # hair: a cap combed from the parting, a fringe swept to one side, locks in front of the ears; the long hair is W0
    def cap(q): q.ball(0, -.030, .252, .206, .192, .182, seg=26, rings=16); q.ball(0, -.075, .20, .198, .152, .17, seg=20)
    def groove(co, no): a = np.arctan2(co[:, 0] - .02, co[:, 2] - .16 + .4 * (co[:, 1] + .03)); return .0035 * np.sin(a * 23 + 6 * co[:, 1]) - .05 * ss(.0, .05, co[:, 1] - .055 - .30 * (co[:, 2] - .26)) * ss(.335, .29, co[:, 2])
    c0 = p.clay(cap, lambda co, no: mix(rgb(HB)[None], rgb(HA)[None], ss(-.6, .5, np.sin(np.arctan2(co[:, 0] - .02, co[:, 2] - .16 + .4 * (co[:, 1] + .03)) * 23 + 6 * co[:, 1])) * .6 + .4 * ss(.2, .42, co[:, 2])), HAIR, 900, .011, 1, groove); cs = Skin(c0); M0 = (0, -.02, .21); HC_ = 0xd8a848
    for i in range(10):   # the fringe
        t = i / 9; a = lerp(-1.15, 1.02, t); x1 = sin(a) * .186; z1 = .284 + .034 * cos(a * 1.35) - .010 * (i % 2); y1 = cos(a) * .172 + .010; r0 = Vector((.022 - .03 * t, .055, .425)); r1 = Vector((x1, y1, z1)); m1 = r0.lerp(r1, .5); m1 = Vector(M0) + (m1 - Vector(M0)).normalized() * .222
        p.strand([r0, m1, r1 + Vector((0, .002, .030)), r1 + Vector((.012 if a > -.2 else -.010, -.006, -.012))], .030, .013, HB, HC_ if i % 2 else HA, M0, 3)
    for s in (-1, 1):
        for i, (y, w, L) in enumerate(((.100, .024, .0), (.062, .032, -.05), (.012, .034, -.09))): p.strand([(s * .160, y * .7, .345), (s * .203, y, .25), (s * (.200 + .006 * i), y + .008, .12), (s * .186, y + .020, .00 + L * .5), (s * .204, y + .030, -.08 + L * .6), (s * .178, y + .040, -.15 + L * .6)], w, .015, HB, HC_ if i != 1 else HA, (0, -.02, .1), 2)
    # the blue ribbon and its bow, a little off centre
    band = [cs.ray((sin(a) * .6, .015 + .03 * abs(sin(a)), .235 + cos(a) * .6), (-sin(a), 0, -cos(a)))[0] for a in [lerp(-1.62, 1.62, i / 14) for i in range(15)]]; p.ribbon(cs, band, .036, BLU, CLOTH, .012, 1, flat=True, soft=False); c = Vector((.055, .015, .452))
    for s in (-1, 1):
        p.clay(lambda q: (q.ball(s * .058, 0, .018, .052, .026, .034, rot=ry(-s * .4)), q.tube([(0, 0, 0), (s * .035, 0, .010)], [.014, .026], 0, 0, 8)), tint(BLU, .1, 18, BLUD, -.01, .02), CLOTH, 190, .008, 2, lambda co, no: .0035 * np.sin(np.arctan2(co[:, 2], np.abs(co[:, 0])) * 17)).data.transform(T(c) @ ry(.18))
        p.surf(3, 4, lambda u, v: c + Vector((s * (.012 + .055 * v) + (u - .5) * .030 * (.7 + v * .6), -.020 - .040 * v, .004 - .040 * v ** 1.6)), BLU, CLOTH, d=(0, -.3, 1))
    p.ball(*c, .017, .019, .019, BLUD, CLOTH, 8, 5, ry(.18)); return p


def aliceW0():   # the long hair: origin at the back of the head; a dark core, two layers of wavy locks
    p = P("s_tl_aliceW0"); M0 = lambda z: (0, .10, z)
    p.surf(16, 8, lambda u, v: (lambda a, k: Vector((sin(a) * .172 * k, .02 - max(0, -cos(a)) * .115 * k + max(0, cos(a)) * .05 * k, lerp(.05, -.44, v))))(u * TAU, (.75, .92, .98, 1.0, .98, .93, .85, .70, .45)[int(round(v * 8))]), lambda u, v, q: rgbm(HB, HA, .25 + .3 * (int(round(u * 16)) % 2)), HAIR, True, c=(0, 0, -.2))
    for lay, n in ((0, 7), (1, 6)):
        for i in range(n):
            a = lerp(-1.5, 1.5, i / (n - 1)) * (1 if lay == 0 else .84); x, y = sin(a) * .166, .008 - cos(a) * .122; L = (-.52 if lay == 0 else -.43) + .08 * abs(a) + .03 * (i % 2); k = .016 * (1 if (i + lay) % 2 else -1); o = Vector((sin(a), -cos(a), 0)) * (.010 + .014 * lay); z0 = .10 - .02 * lay
            p.strand([Vector((x * .86, y * .75 + .02, z0)), Vector((x, y, -.03)) + o * .6, Vector((x * 1.06 + k, y, L * .36)) + o, Vector((x * 1.0 - k, y, L * .66)) + o, Vector((x * .90 + k * .8, y + .008, L * .88)) + o, Vector((x * .80 - k * .6, y + .004, L)) + o * 1.6], .040 if lay == 0 else .036, .018, HB, (0xd8a848, HA)[(i + lay) % 2], (0, .08, (L + z0) / 2), 2, prof=(.55, .95, 1, .95, .7, .05))
    return p


def aliceA():
    p = P("s_tl_aliceA")
    p.clay(lambda q: (q.ball(0, 0, -.022, .080, .082, .076, seg=18, rings=12), q.tube([(-.05, 0, .01), (0, 0, 0)], [.05, .06], 0, 0, 10)), lambda co, no: mix(rgb(YEL)[None], rgb(YELD)[None], (.5 - .5 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 13)) * .5 * ss(.05, -.07, co[:, 2]) + .3 * ss(-.05, -.09, co[:, 2])), CLOTH, 520, .010, 1, lambda co, no: .006 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 13) * ss(.06, -.05, co[:, 2]))
    p.surf(40, 2, lambda u, v: Vector((sin(u * TAU), cos(u * TAU), 0)) * (.050 + .012 * v + .004 * v * sin(u * TAU * 13)) + Vector((0, 0, -.088 - .022 * v)), lambda u, v, q: rgbm(WHTD, WHT, v), CLOTH, True); p.ring(.052, .009, BLU, CLOTH, 16, 5, T((0, 0, -.088)))
    p.lathe([(.046, -.06), (.041, -.10), (.037, -.15), (.036, -.19), (.032, -.215), (.018, -.228), (1e-5, -.231)], tint(SK, .03, 9), SKIN, 12); return p


def aliceF():
    p = P("s_tl_aliceF"); p.lathe([(1e-5, .036), (.020, .031), (.034, .012), (.036, -.01), (.035, -.05), (.030, -.10), (.0255, -.145), (.024, -.16)], tint(SK, .03, 9), SKIN, 12); p.paw(T((0, .0, -.150)) @ rx(.05), face(SK, BL, [], 0xc87a5c, -.24), SKIN, .29, 440); return p


def aliceL():
    p = P("s_tl_aliceL"); p.lathe([(.075, .03), (.078, -.06), (.080, -.14), (.072, -.20), (.056, -.225)], tint(WHT, .05, 9), CLOTH, 14)
    p.surf(36, 2, lambda u, v: Vector((sin(u * TAU), cos(u * TAU), 0)) * (.056 + .014 * v + .005 * v * sin(u * TAU * 11)) + Vector((0, 0, -.222 - .024 * v)), lambda u, v, q: rgbm(WHTD, WHT, v), CLOTH, True); p.lathe([(.050, -.20), (.049, -.25), (.040, -.285), (1e-5, -.295)], BLU, CLOTH, 12); return p


def aliceS():
    p = P("s_tl_aliceS"); n = 11; rr = lambda t: .049 + .006 * sin(PI * min(1, t * 1.7)) - .016 * t
    for i in range(n): a, b = i / n, (i + 1) / n; p.lathe([(rr(a) - .001, .03 - a * .315), (rr(a) + .002, .027 - a * .315), (rr(b) + .002, .033 - b * .315), (rr(b) - .001, .03 - b * .315)], BLU if i % 2 else WHT, CLOTH, 13)
    K = 0x1f1a26
    def shoe(q): q.tube([(0, -.018, -.300), (0, -.012, -.318)], [.043, .047], 0, 0, 12); q.ball(0, -.018, -.325, .045, .050, .030); q.ball(0, .070, -.328, .050, .070, .028, seg=16); q.ball(0, .03, -.325, .043, .06, .026)
    s = p.clay(shoe, tint(K, .1, 9), WET, 420, .0085, 2, lambda co, no: -.03 * ss(.4, .9, no[:, 2]) * np.exp(-(((co[:, 1] - .025) / .028) ** 2 + (co[:, 0] / .028) ** 2))); on = Skin(s)
    o = [(sin(a) * (.050 if cos(a) > 0 else .046), .030 + (cos(a) * (.112 if cos(a) > 0 else .100))) for a in [i / 18 * TAU for i in range(18)]]; p.mesh([(x, y, z) for z in (-.370, -.350) for x, y in o], [tuple(range(18)), tuple(reversed(range(18, 36)))] + [(i, (i + 1) % 18, 18 + (i + 1) % 18, 18 + i) for i in range(18)], 0x6a4020, PLASTIC, None, True, .8, True)
    p.box(.066, .052, .018, 0, -.045, -.361, 0x3a2414, PLASTIC, .004); p.tube([(.048 * cos(a), .008 + .010 * sin(a), -.312 + .030 * sin(a)) for a in [PI * i / 6 for i in range(7)]], .0075, K, WET, 5); p.ball(.049, .012, -.310, .009, .009, .009, 0xc09028, METAL, 7, 5)
    for x in (-1, 1): p.ball(x * .016, .100, -.300, .017, .010, .008, BLU, CLOTH, 7, 4, rz(x * .4))
    p.ball(0, .100, -.298, .007, .007, .007, 0xc09028, METAL, 6, 4); return p


def aliceE(): p = P("s_tl_aliceE"); p.lids(AEYE, face(0xd29670, BL, [], None, -9), 0x4a2a14); return p


# ================================================================== Mr. Toad
TG, TG2, TGD, CO, COD, CO2, RED, REDD, GLV = 0x5a8a34, 0x86a850, 0x35561e, 0xb07c34, 0x74491a, 0x8a5a24, 0xae221e, 0x6e1014, 0x5a3418
TEYE = [T((s * .152, .118, .352)) @ rz(-s * .26) @ D(.084, .072, .084) for s in (-1, 1)]


def coat(a, z, off=0):   # Toad's: a = 0 the front
    q = ((-.26, .352, .325), (-.18, .352, .322), (-.06, .358, .330), (.08, .366, .345), (.22, .348, .330), (.36, .306, .282), (.46, .264, .230), (.53, .200, .172), (.59, .15, .14)); i = next((i for i in range(len(q) - 1) if z <= q[i + 1][0]), len(q) - 2); f = (z - q[i][0]) / (q[i + 1][0] - q[i][0])
    x, y = lerp(q[i][1], q[i + 1][1], f), lerp(q[i][2], q[i + 1][2], f); w = max(0, min(1, (.02 - z) / .28)); g = 1 + .075 * w * cos(a * 8 + 1.2 * sin(a)) + .12 * w * w; ax = abs(sin(a)); g -= .016 * math.exp(-((z - .30 + .10 * cos(a)) / .022) ** 2) * ax ** 2 + .013 * math.exp(-((z - .21 + .12 * cos(a)) / .02) ** 2) * ax ** 2 + .013 * math.exp(-((z - .10 - .16 * cos(a)) / .02) ** 2) * max(0, -cos(a)) ** .5; return Vector((sin(a) * (x * g + off), cos(a) * (y * g + off), z))


def toadB():
    p = P("s_tl_toadB")
    def cc(u, v, q): a = u * TAU; w = max(0, min(1, (.02 - q.z) / .28)); return rgbm(CO, COD, .55 * w * (.5 - .5 * cos(a * 8 + 1.2 * sin(a))) + .25 * max(0, nz(q.x * 7, q.y * 7, q.z * 7)) + .25 * (abs(sin(a)) > .97))
    c = p.surf(48, 15, lambda u, v: coat(u * TAU, -.26 + .85 * v), cc, CLOTH, True); on = Skin(c); p.surf(24, 1, lambda u, v: coat(u * TAU, -.258 + .12 * v, -.02), 0x4a2c14, CLOTH, True, inside=True)
    p.tube([coat(a, -.258, .002) for a in [i / 48 * TAU for i in range(49)]], .011, CO2, CLOTH, 5)
    # the fine figure under it: a waistcoat with a check, a watch chain
    ve = [coat(a, z) for a, z in ((-.52, .50), (-.44, .34), (-.30, .14), (0, -.02), (.30, .14), (.44, .34), (.52, .50), (0, .54))]
    n = 9; vv = lambda u, v: coat(lerp(-1, 1, u) * lerp(.03, .56, min(1, v * 1.15) ** .8), lerp(-.03, .53, v), .012)
    p.surf(n * 2, 13, vv, lambda u, v, q: rgbm(0xb09a58, 0x7a3626, .8 * (int(round(v * 13)) % 3 == 0) + .5 * (int(round(u * 18)) % 4 == 2)), CLOTH); p.hold(); wc = Skin(p.parts[-1][0], c)
    for i in range(4): p.stud(wc, coat(0, .37 - i * .105, .02), .017, .014, 0x6a3218, PLASTIC, 9)
    p.chain([wc.near(coat(.03, .16))[0] + Vector((0, .010, 0)), wc.near(coat(.18, .10))[0] + Vector((0, .016, -.01)), wc.near(coat(.34, .16))[0] + Vector((0, .014, 0))], .012, 0xc09028, METAL, 9, .3, 6)
    for s in (-1, 1):   # lapels, edge, buttons, pockets, seams
        p.patch(on, [coat(s * a, z) for a, z in ((.50, .55), (.95, .50), (1.02, .40), (.80, .385), (.86, .33), (.50, .13), (.10, -.02), (.33, .20), (.46, .36))], tint(0x9c6a2a, .1, 9), CLOTH, .026, None, (1, .75))
        p.stitch(on, [coat(s * a, z, .03) for a, z in ((.90, .47), (.95, .41))], 2, 0xd8b878, .014, .004, off=.031); p.stitch(on, [coat(s * a, z, .03) for a, z in ((.78, .32), (.48, .15), (.16, .0))], 9, 0xd8b878, .016, .004, off=.031)
        for i in range(3): p.stud(on, coat(s * (.30 + .05 * (i == 0)), .02 - i * .095 - .02, .01), .026, .020, 0x4a2410, PLASTIC, 12, None, .004); p.stud(on, coat(s * (.30 + .05 * (i == 0)), .02 - i * .095 - .02, .01), .012, .022, 0x8a5028, PLASTIC, 6, None, .005)
        pk = [coat(s * a, z) for a, z in ((.72, .05), (1.22, .07), (1.24, -.01), (.98, -.035), (.72, -.03))]; p.patch(on, pk, tint(0x9c6a2a, .1, 9), CLOTH, .022, None, (1, .8)); p.stitch(on, [coat(s * a, z) for a, z in ((.75, -.015), (.98, -.02), (1.21, .0))], 8, 0xd8b878, .014, .004, off=.024); p.stud(on, coat(s * .98, .0, .02), .014, .012, 0x4a2410, PLASTIC, 8, None, .02)
        p.ribbon(on, [coat(s * 1.62, z) for z in (.44, .25, .05, -.12, -.25)], .012, COD, CLOTH, .005, 3); p.stitch(on, [coat(s * 1.55, z) for z in (.42, .1, -.24)], 14, 0xd8b878, .018, .004)
    p.ribbon(on, [coat(PI, z) for z in (.46, .2, -.02, -.25)], .014, COD, CLOTH, .006, 3); p.ribbon(on, [coat(a, .11) for a in (2.5, 2.8, PI, 3.48, 3.78)], .075, tint(0x9c6a2a, .1, 9), CLOTH, .022, 3, flat=True); [p.stud(on, coat(a, .11, .02), .018, .014, 0x4a2410, PLASTIC, 9, None, .02) for a in (2.66, 3.62)]
    # the scarf, wound twice; the tails are W0
    def sc(q): q.tube([(cos(a) * .185, sin(a) * .165 + .01, .535 + .02 * sin(a * 2)) for a in [i / 20 * TAU for i in range(21)]], .058, 0, 0, 10); q.tube([(cos(a) * .165, sin(a) * .15 + .012, .592 - .03 * sin(a)) for a in [i / 20 * TAU for i in range(21)]], .048, 0, 0, 10); q.ball(.07, -.185, .535, .055, .045, .055)
    p.clay(sc, lambda co, no: mix(rgb(RED)[None], rgb(REDD)[None], ss(0, .8, np.sin(np.arctan2(co[:, 0], co[:, 1]) * 3 + co[:, 2] * 105)) * .65), CLOTH, 900, .014, 1, lambda co, no: .007 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 3 + co[:, 2] * 105)); return p


def toadW0():
    p = P("s_tl_toadW0")
    for x, dx, L, c, y0 in ((.02, .10, .37, RED, 0), (-.03, -.035, .29, 0xc02c24, -.022)):
        def t(u, v, o=0): f = .02 * sin(v * 7 + x * 40); return Vector((x + dx * v + (u - .5) * (.075 + .040 * v), y0 - .035 - .145 * v ** .8 - .012 * sin(u * PI * 3) * (.4 + v) + f + o, -L * v + .01))
        st = lambda u, v, q: rgbm(c, 0xc9b890, 1) if .80 < v < .88 or .66 < v < .72 else rgbm(c, REDD, .55 * abs(sin(u * PI * 1.5)))
        p.surf(6, 14, t, st, CLOTH, d=(0, -1, .2)); p.hold(); p.surf(6, 14, lambda u, v: t(u, v, .010), st, CLOTH, d=(0, -1, .2), inside=True)
        for i in range(7): a = t(i / 6, 1); p.tube([a + Vector((0, .005, .01)), a + Vector((dx * .02, -.01, -.030)), a + Vector((dx * .05 + (i - 3) * .002, -.012, -.058))], [.0075, .0065, .003], c if i % 2 else REDD, CLOTH, 4)
    return p


def toadH():
    p = P("s_tl_toadH")
    def f(q):
        q.ball(0, 0, .175, .325, .275, .185, seg=30, rings=18); q.ball(0, .03, .085, .298, .245, .120, seg=26, rings=14); q.tube([(0, 0, -.06), (0, 0, .06)], [.13, .17], 0, 0, 14); q.ball(0, .10, .22, .20, .175, .10, seg=18)
        for s in (-1, 1): q.ball(s * .15, .075, .325, .112, .108, .108, seg=18, rings=12); q.ball(s * .255, .06, .115, .070, .090, .055, seg=14); q.ball(s * .042, .262, .218, .024, .020, .017)
    def mouthz(x, y=None): a = np.abs(np.arctan2(x, np.sqrt(np.maximum(.0004, 1 - (x / .33) ** 2)) * .28)); return .100 + .052 * a ** 2 + .004 * a * np.sign(x)
    def bump(co, no):
        x, y, z = co.T; m = z - mouthz(x); front = ss(-.02, .10, y); cell = np.array([noise.voronoi(Vector((q[0] * 21, q[1] * 21, q[2] * 21)))[0][0] for q in co]); back = ss(.10, -.10, y)
        return -.009 * np.exp(-(m / .013) ** 2) * front + .008 * np.exp(-((m - .030) / .018) ** 2) * front + .007 * np.exp(-((m + .030) / .020) ** 2) * front + .006 * ss(.45, .12, cell) * np.clip(back, 0, 1) - .006 * ss(.06, .0, z) * np.sin(z * 90) 
    def col(co, no):
        x, y, z = co.T; m = z - mouthz(x); n = fbm(co, 7); c = rgb(TG)[None] * (1 + .10 * n)[:, None]; c = mix(c, rgb(TG2)[None], .75 * ss(.0, .5, no[:, 2] * .3 + no[:, 1] * .6) * ss(.02, .16, y)); c = mix(c, rgb(TGD)[None], .75 * ss(.10, .30, fbm(co, 9, 4)) * ss(.16, -.02, y)); c = mix(c, rgb(0xb4b070)[None], ss(.006, -.012, m) * ss(-.16, .02, y) * .92)
        c = mix(c, rgb(0xc07a50)[None], .45 * np.exp(-((np.abs(x) - .235) ** 2 + (z - .20) ** 2) / .045 ** 2) * ss(0, .1, y)); return mix(c, rgb(0x33451a)[None], .85 * np.exp(-(m / .0085) ** 2) * ss(-.02, .06, y))
    h = p.clay(f, col, WET, 2500, .0115, 3, bump, sym=True); on = Skin(h); rd = random.Random(3); [p.blot(on, on.front(s * .042, .226)[0], .011, 0x26330f, WET, .0015, 8, 1, 1.2, .7) for s in (-1, 1)]
    way = [on.ray((sin(a) * .6, cos(a) * .6, .100 + .052 * a * a + .004 * a), (-sin(a), -cos(a), 0))[0] for a in [lerp(-1.32, 1.32, i / 22) for i in range(23)]]; p.tube([a + (a - Vector((0, 0, a.z))).normalized() * .001 for a in way], [.0015] + [.0062] * 21 + [.0015], 0x26330f, WET, 5)
    for i in range(30):   # warts, big and small, where a toad has them
        a = rd.uniform(1.25, TAU - 1.25); z = rd.uniform(.12, .33) if 1.9 < a < TAU - 1.9 else rd.uniform(.24, .33); c, no = on.round(a, z); r = (.012, .022, .015, .027, .011)[i % 5]; p.lathe([(r * 1.25, -.004), (r * .85, r * .34), (r * .42, r * .60), (1e-5, r * .66)], tint(rgbm(TG, 0x9ab05a, .25 + .6 * rd.random()), 0), WET, 8, T(c) @ aim(no))
    for s in (-1, 1):
        for x, z, r in ((.235, .275, .013), (.262, .232, .010), (.09, .268, .008), (.285, .175, .009)): c, no = on.front(s * x, z); p.lathe([(r * 1.2, -.003), (r * .8, r * .4), (1e-5, r * .7)], 0x7c9a48, WET, 7, T(c) @ aim(no))
    for s, m in zip((-1, 1), TEYE):
        p.peep(m, (-s * .10, -.02), 0xc88410, 0x6c9a40, .92, .90, -s * .06, white=0xcfc49a, pupil=.36, ir=.70, k=WET, seg=18); p.rope([m @ Vector((sin(a) * 1.12, cos(a) * 1.04, .40 - .10 * a * s)) for a in (-1.3, -.7, 0, .7, 1.3)], [.003, .007, .008, .007, .003], TGD, WET, 5, 2)
    # the motoring cap: eight panels, a button, a peak; goggles up on it
    CP = T((0, -.110, .374)) @ rx(.27)
    def capf(u, v): a = u * TAU; r = (.262, .284, .296, .278, .212, .115, .004)[min(6, int(round(v * 6)))]; z = (0, .028, .070, .118, .158, .180, .186)[min(6, int(round(v * 6)))]; pu = 1 + .035 * abs(sin(a * 4)) * sin(v * PI); return CP @ Vector((sin(a) * r * pu * 1.03, cos(a) * r * pu * .92, z))
    CK = 0x86582a; p.surf(40, 6, capf, lambda u, v, q: rgbm(CK, 0x4e2e14, .85 * (int(round(u * 40)) % 5 == 0) + .35 * (int(round(v * 6)) % 2) + .25 * nz(q.x * 16, q.y * 16, q.z * 16)), CLOTH, True, c=(0, -.075, .36)); p.ring(.268, .017, 0x5e3818, CLOTH, 30, 6, CP @ T((0, 0, .004)) @ D(1.03, .92, 1)); p.stud(Skin(p.parts[-2][0]), CP @ Vector((0, 0, .2)), .024, .022, 0x5e3818, CLOTH, 10)
    def peak(u, v): a = lerp(-.92, .92, u); r = .262 + .120 * v * cos(a * 1.25) ** .5; return CP @ Vector((sin(a) * r * 1.03, cos(a) * r * .92 + .012 * v, .004 - .012 * v * v - .02 * abs(a) * v))
    p.cloth(14, 3, peak, tint(0x5e3818, .1, 12), CLOTH, .012); GG = CP @ T((0, .282, .080)) @ rx(.30); cu = Skin(next(o for o, c, k in p.parts[::-1] if len(o.data.vertices) == 280))
    for s in (-1, 1):
        m = GG @ T((s * .082, 0, 0)) @ rz(-s * .28) @ rx(-PI / 2); p.lathe([(.060, -.03), (.079, -.012), (.082, .012), (.073, .026), (.062, .026), (.060, .016)], 0xb58628, METAL, 18, m); p.lathe([(.062, .014), (.035, .025), (1e-5, .028)], 0x5a94a8, GLASS, 16, m); p.ring(.078, .012, 0x3a2010, CLOTH, 18, 5, m @ T((0, 0, -.022)))
        p.ribbon(cu, [CP @ Vector((s * sin(a) * .33, cos(a) * .30, .080)) for a in (.42, .8, 1.2, 1.6, 2.0, 2.4, 2.8, PI)], .036, 0x3a2010, CLOTH, .010, 2, flat=True)
    p.rope([GG @ Vector((-.022, .012, .008)), GG @ Vector((0, .022, .016)), GG @ Vector((.022, .012, .008))], .008, 0xb58628, METAL, 6, 2); return p


def sleeve(p, z0, z1, r0, r1, col, dark, folds, k=CLOTH, seg=16, n=9, cap=True):
    """A sleeve with creases (deepest where folds = z)."""
    def f(u, v):
        z = lerp(z0, z1, v); a = u * TAU; r = lerp(r0, r1, v) * (min(1, .30 + 3.2 * v) if cap else 1); g = sum(.10 * r * math.exp(-((z - c + .02 * cos(a)) / .03) ** 2) * (1 if i % 2 else -1) for i, c in enumerate(folds)); return Vector((sin(a) * (r + g), cos(a) * (r + g), z))
    return p.surf(seg, n, f, lambda u, v, q: rgbm(col, dark, .6 * sum(math.exp(-((q.z - c + .02 * cos(u * TAU)) / .022) ** 2) for i, c in enumerate(folds) if i % 2 == 0) + .15 * nz(q.x * 20, q.y * 20, q.z * 20)), k, True)


def toadA():
    p = P("s_tl_toadA"); p.clay(lambda q: (q.ball(0, 0, -.005, .094, .096, .088), q.tube([(-.04, 0, 0), (0, 0, -.05), (0, 0, -.19)], [.08, .092, .084], 0, 0, 14), q.ball(0, 0, -.2, .082, .082, .07)), lambda co, no: mix(rgb(CO)[None] * (1 + .1 * fbm(co, 9))[:, None], rgb(COD)[None], .6 * ss(.2, .9, np.sin(co[:, 2] * 95 + co[:, 0] * 14))), CLOTH, 480, .013, 2, lambda co, no: -.006 * ss(.1, .9, np.sin(co[:, 2] * 95 + co[:, 0] * 14)) * ss(-.06, -.12, co[:, 2])); return p


def toadF():
    p = P("s_tl_toadF"); p.clay(lambda q: (q.ball(0, 0, -.005, .080, .080, .070), q.tube([(0, 0, 0), (0, 0, -.085)], [.080, .078], 0, 0, 14)), lambda co, no: mix(rgb(CO)[None], rgb(COD)[None], .5 * ss(.2, .9, np.sin(co[:, 2] * 110 + co[:, 0] * 12))), CLOTH, 260, .013, 2)
    p.lathe([(.074, -.045), (.092, -.05), (.094, -.10), (.086, -.106), (.06, -.10)], tint(0x9c6a2a, .1, 9), CLOTH, 16); p.ring(.0935, .004, 0xd8b878, CLOTH, 18, 4, T((0, 0, -.060))); p.box(.05, .012, .024, .02, .094, -.078, 0x74491a, CLOTH, .004); p.ball(.03, .102, -.078, .011, .007, .011, 0x4a2410, PLASTIC, 8, 4)
    p.lathe([(.058, -.085), (.068, -.10), (.054, -.135), (.05, -.15)], tint(GLV, .1, 9), WET, 12); p.paw(T((0, 0, -.128)) @ rx(.05), tint(GLV, .12, 12), WET, .40, 420, 1.30, 3); [p.ribbon(Skin(p.parts[-1][0]), [(.05, y, -.165), (.05, y * 1.1, -.205)], .007, 0x2e180a, WET, .004, 1) for y in (-.022, 0, .022)]; return p


def toadL():
    p = P("s_tl_toadL")
    def tr(u, v): a = u * TAU; z = lerp(.02, -.335, v); r = lerp(.10, .098, v) + .022 * sin(PI * v ** 1.6) - (.035 if v > .95 else 0); r *= 1 + .05 * cos(a * 7) * v; return Vector((sin(a) * r, cos(a) * r, z))
    p.surf(21, 9, tr, lambda u, v, q: rgbm(0x5a4632, 0x2f2018, .75 * (int(round(u * 21)) % 3 == 0) + .55 * (int(round(v * 9)) % 3 == 1)), CLOTH, True)
    p.lathe([(.068, -.32), (.070, -.355), (.080, -.40), (.085, -.43)], tint(WHT, .05, 9, WHTD, -.44, -.36), CLOTH, 16); [p.ball(.078, .012, z, .009, .009, .009, 0x3a2414, PLASTIC, 7, 4) for z in (-.355, -.383, -.411)]
    s = p.clay(lambda q: (q.ball(0, -.02, -.445, .083, .085, .045), q.ball(0, .125, -.450, .092, .125, .046, seg=16), q.tube([(0, 0, -.40), (0, .06, -.43)], [.06, .06], 0, 0, 10)), tint(0x241a20, .1, 9), WET, 440, .013, 2); on = Skin(s)
    p.surf(24, 1, lambda u, v: Vector((sin(u * TAU) * (.098 if cos(u * TAU) > -.2 else .088), .06 + cos(u * TAU) * (.196 if cos(u * TAU) > 0 else .170), -.478 - .020 * v)), 0x5a3418, PLASTIC, True, c=(0, .06, -.48)); p.surf(24, 1, lambda u, v: Vector((sin(u * TAU) * (.098 if cos(u * TAU) > -.2 else .088), .06 + cos(u * TAU) * (.196 if cos(u * TAU) > 0 else .170), -.478)) * 1 if v < .5 else Vector((0, .06, -.476)), 0x5a3418, PLASTIC, True, d=(0, 0, 1))
    for i in range(3): p.ribbon(on, [(-.032, .055 + i * .028, -.40), (0, .06 + i * .028, -.39), (.032, .055 + i * .028, -.40)], .009, 0x7a6a58, CLOTH, .006, 2)
    p.ribbon(on, [(-.075, .15, -.44), (-.04, .172, -.41), (0, .180, -.40), (.04, .172, -.41), (.075, .15, -.44)], .007, 0x4a3a40, WET, .004, 2); return p


def toadE(): p = P("s_tl_toadE"); p.lids(TEYE, tint(0x6c9a40, .08, 20), 0x35521c, WET, 1.17); return p


# ================================================================== the motor car (origin: the ground under the driver)
CR, CRD, BR, LE = 0xa81c18, 0x5a0c10, 0xb58628, 0x4a2412


def toadcar():
    p = P("s_tl_toadcar")
    def plan(a, off=0):   # the tub, seen from above
        x, y = sin(a), cos(a); k = (abs(x) ** 3.2 + abs(y) ** 3.2) ** (-1 / 3.2); return x * k * (.385 + off), -.375 + y * k * (.47 + off)
    top = lambda y: lerp(.73, .98, float(ss(-.22, -.62, y))) + .05 * float(ss(-.02, .10, y))
    def side(u, v, off=0): x, y = plan(u * TAU, off - .05 * (1 - v) ** 2 + .018 * sin(v * PI)); return Vector((x, y, lerp(.30, top(y), v)))
    line = lambda u, v, q: rgbm(CR, CRD, .5 * (1 - v)) if not .62 < v < .74 else rgb(0xc09a4a)
    p.surf(44, 9, side, line, WET, True, c=(0, -.375, .5)); p.surf(32, 3, lambda u, v: side(u, .35 + .65 * v, -.045), LE, CLOTH, True, c=(0, -.375, .7), inside=True); p.tube([side(i / 44, 1, -.02) + Vector((0, 0, .006)) for i in range(45)], .030, tint(LE, .1, 12), CLOTH, 7)
    # the seat, buttoned
    def tuft(co, no): x, z = co[:, 0] * 9.5, co[:, 2] * 9.5; d = np.minimum(np.hypot((x + .5) % 1 - .5, (z + .5) % 1 - .5), np.hypot(x % 1 - .5, z % 1 - .5)); return -.022 * np.exp(-(d / .20) ** 2) * ss(.2, .8, no[:, 1])
    p.clay(lambda q: q.box(.62, .10, .44, 0, -.70, .82, 0, 0, .04), tint(0x6e3418, .12, 9), WET, 760, .017, 3, tuft); p.clay(lambda q: q.box(.62, .40, .10, 0, -.45, .52, 0, 0, .03), tint(0x6e3418, .1, 9), WET, 120, .03, 2)
    # the bonnet with louvres and two straps, the scuttle, the radiator
    def bon(u, v, off=0):
        a = lerp(-2.05, 2.05, u); y = lerp(.03, 1.10, v); w = lerp(.355, .255, v ** .8) + off; h = lerp(.335, .275, v ** .7) + off; x, z = sin(a), cos(a); k = (abs(x) ** 2.7 + abs(z) ** 2.7) ** (-1 / 2.7); return Vector((x * k * w, y, .50 + z * k * h * (1 if z > 0 else .62)))
    b = p.surf(26, 9, bon, lambda u, v, q: rgbm(CR, CRD, .45 * max(0, .5 - q.z) / .2), WET, c=(0, .5, .5)); on = Skin(b); p.surf(13, 1, lambda u, v: bon(u, v) if v > 2 else Vector((bon(u, 0).x, .035, bon(u, 0).z)) if v < .5 else Vector((0, .035, .6)), CRD, WET, d=(0, -1, 0))
    for s in (-1, 1):
        for i in range(7): c, no = on.near((s * .5, .36 + i * .075, .55)); m = T(c) @ aim(no) @ rx(.45); q = c + no * .004; p.box(.012, .026, .150, s * abs(q.x), q.y, q.z, 0x7e1412, WET, .005, rz(s * .5))
        c = on.near((s * .5, .10, .6))[0]; p.box(.010, .05, .05, c.x, c.y + .02, c.z, BR, METAL, .004)
        p.box(.05, 1.92, .075, s * .235, -.02, .285, 0x2a1c18, PLASTIC, .012)   # the frame
    p.tube([bon(.5, i / 9, .006) for i in range(10)], .009, BR, METAL, 5)
    for v in (.22, .80): p.surf(20, 1, lambda u, w: bon(u, v + (w - .5) * .042, .011), LE, CLOTH, c=(0, .5, .5)); c = bon(.62, v, .02); p.box(.045, .055, .012, *c, BR, METAL, .004, ry(.55))
    R0 = lambda u, off, y: (lambda q: Vector((q.x, y, q.z)))(bon(u, 1, off)); p.surf(26, 5, lambda u, v: R0(u, (.0, .034, .042, .034, -.012, -.030)[int(round(v * 5))], (1.09, 1.095, 1.13, 1.17, 1.178, 1.16)[int(round(v * 5))]), BR, METAL, c=(0, 1.1, .5)); z0 = bon(0, 1).z; p.box(.44, .10, .055, 0, 1.13, z0 - .02, BR, METAL, .015)
    p.surf(12, 2, lambda u, v: (lambda x: Vector((x, 1.140, lerp(z0 - .03, .505 + .262 * max(0, 1 - (abs(x) / .262) ** 2.7) ** (1 / 2.7), v))))(lerp(-.255, .255, u)), 0x1c1a1a, MATTE, d=(0, 1, 0)); p.hold()
    for i in range(-5, 6): x = i * .040; h = .245 * (1 - (abs(x) / .27) ** 3) ** .4; p.box(.007, .010, h + .5 - z0 - .01, x, 1.156, (.5 + h + z0) / 2, 0x8a6a30, METAL, 0); p.hold()
    for j in range(4): p.box(.42, .008, .006, 0, 1.160, z0 + .06 + j * .085, 0x8a6a30, METAL, 0); p.hold()
    p.lathe([(.045, 0), (.047, .02), (.030, .03), (.030, .05), (.040, .06), (.040, .08), (1e-5, .092)], BR, METAL, 14, T((0, 1.13, .795))); [p.tube([(0, 1.13, .87), (s * .05, 1.12, .905), (s * .105, 1.09, .915)], [.016, .013, .003], BR, METAL, 6) for s in (-1, 1)]
    # lamps, horn, crank, number plate
    for s in (-1, 1):
        m = T((s * .37, 1.02, .70)) @ rx(-PI / 2); p.lathe([(1e-5, -.115), (.028, -.110), (.050, -.09), (.090, -.045), (.108, .01), (.112, .055), (.120, .062), (.120, .085), (.104, .092), (.100, .070)], BR, METAL, 20, m); p.lathe([(.104, .074), (.06, .098), (1e-5, .108)], 0xb8a878, GLASS, 16, m); p.ball(s * .37, 1.10, .70, .022, .014, .030, 0xd8b048, WET, 8, 5)
        p.lathe([(.030, 0), (.034, .02), (.018, .04), (1e-5, .045)], BR, METAL, 10, T((s * .37, 1.0, .80))); p.tube([(s * .37, 1.02, .60), (s * .36, 1.0, .50), (s * .24, .98, .40)], .016, BR, METAL, 7)
        p.lathe([(1e-5, -.03), (.03, -.03), (.036, .03), (.045, .04), (1e-5, .045)], BR, METAL, 10, T((s * .40, .06, .80)) @ rx(-PI / 2)); p.ball(s * .40, .095, .80, .030, .012, .030, 0x9a3018, WET, 9, 5)
        def fen(u, v): q = FN[int(round(u * 30))]; return Vector((s * lerp(.395, .625, v), q[0], q[1] + .022 * sin(v * PI) - .012))
        FN = smooth([(1.16, .40, 0), (1.06, .62, 0), (.80, .755, 0), (.55, .66, 0), (.42, .40, 0), (.28, .285, 0), (-.05, .28, 0), (-.30, .285, 0), (-.40, .42, 0), (-.52, .66, 0), (-.76, .745, 0), (-1.02, .61, 0), (-1.10, .44, 0)], 3)[:37]; FN = [FN[int(round(i * 36 / 30))] for i in range(31)]
        p.cloth(30, 3, fen, lambda co, no: np.where((np.abs(co[:, 1] + .0) < .30)[:, None], rgb(0x4a3020)[None], mix(rgb(CR)[None], rgb(CRD)[None], ss(.60, .35, co[:, 2]) * .5)), WET, .020); [p.box(.21, .014, .010, s * .51, -.22 + i * .075, .300, BR, METAL, 0) for i in range(6)]
    m = T((.45, .12, .78)) @ rz(-.12); p.lathe([(.020, -.10), (.022, 0), (.028, .10), (.045, .17), (.085, .215), (.088, .222), (.06, .20), (1e-5, .15)], BR, METAL, 14, m @ rx(-PI / 2)); p.ball(.462, -.02, .78, .044, .062, .044, 0x1f1a1c, PLASTIC, 10, 7)
    p.tube([(0, 1.14, .30), (0, 1.27, .30), (.0, 1.275, .20), (0, 1.36, .20)], .013, 0x55565c, METAL, 6); p.tube([(0, 1.34, .20), (0, 1.42, .20)], .020, LE, WOOD, 7); p.box(.30, .014, .085, 0, 1.225, .325, 0x1c1a20, PLASTIC, .004); p.text("TOAD 1", .066, T((0, 1.234, .325)), 0xc9c2b4, PLASTIC)
    # the windscreen, folded half down, and the wheel
    W0 = T((0, .44, .80)) @ rx(.22); p.tube([W0 @ Vector(a) for a in ((-.33, 0, -.06), (-.335, 0, .15), (-.29, 0, .20), (.29, 0, .20), (.335, 0, .15), (.33, 0, -.06))], .015, BR, METAL, 7); p.box(.63, .010, .115, 0, 0, 0, 0x6fa4b4, GLASS, .003, W0); p.box(.65, .018, .014, 0, 0, 0, BR, METAL, .003, W0 @ T((0, 0, .062)))
    S0 = T((0, .22, .96)) @ rx(.95); p.ring(.150, .019, 0x4a2c16, WOOD, 26, 7, S0); [p.tube([S0 @ Vector((0, 0, -.02)), S0 @ Vector((cos(a) * .145, sin(a) * .145, 0))], .010, BR, METAL, 5) for a in (.5, 2.6, 4.71)]; p.lathe([(.038, -.03), (.036, .0), (.02, .015), (1e-5, .018)], BR, METAL, 12, S0); p.tube([S0 @ Vector((0, 0, -.02)), S0 @ Vector((0, 0, -.34))], .017, BR, METAL, 7)
    p.tube([(.33, -.05, .60), (.42, -.02, .74), (.43, -.02, .95)], .012, BR, METAL, 6); p.ball(.43, -.02, .965, .022, .022, .026, 0x1f1a1c, PLASTIC, 8, 5)
    # a trunk on the back, strapped, with labels of places he was asked to leave
    p.clay(lambda q: q.box(.56, .24, .30, 0, -1.0, .60, 0, 0, .02), tint(0x7a4a22, .14, 7), WET, 160, .022, 1); tk = Skin(p.parts[-1][0]); [p.surf(1, 12, lambda u, v, x=x: (lambda a: Vector((x + (u - .5) * .04, -1.0 + sin(a) * (abs(sin(a)) ** 6 + abs(cos(a)) ** 6) ** (-1 / 6) * .127, .60 + cos(a) * (abs(sin(a)) ** 6 + abs(cos(a)) ** 6) ** (-1 / 6) * .158)))(v * TAU), 0x3a1c0c, CLOTH, c=(0, -1.0, .6)) for x in (-.17, .17)]
    for x in (-.17, .17): p.box(.055, .014, .040, x, -1.132, .64, BR, METAL, .004)
    for x, z, c, r in ((0, .62, 0xc09a4a, .2), (-.05, .54, 0x3a7a78, -.15), (.045, .53, 0xb8b09c, .1)): p.box(.085, .006, .055, x, -1.127, z, c, MATTE, 0, ry(r))
    [p.tube([(s * .20, -.80, .40), (s * .21, -.95, .425), (s * .21, -1.14, .425)], .015, BR, METAL, 6) for s in (-1, 1)]; [p.tube([(s * .24, y, .315), (s * .40, y, .33)], .028, 0x33303a, METAL, 6) for s in (-1, 1) for y in (.78, -.72)]
    p.ball(.0, -1.16, .36, .035, .02, .035, 0xb02018, WET, 9, 5); return p


def toadwheel():   # axis = x, made for the right side
    p = P("s_tl_toadwheel"); X = ry(PI / 2); p.ring(.272, .074, 0x24222a, PLASTIC, 26, 10, X, r2=.066); p.ring(.292, .0075, 0xb8b09c, PLASTIC, 26, 4, X @ T((0, 0, .062))); p.ring(.205, .014, 0x8a1814, WET, 24, 6, X, r2=.052)
    for i in range(10): a = i / 10 * TAU; d = Vector((0, sin(a), cos(a))); p.tube([d * .04, d * .10, d * .20], [.018, .012, .015], 0xb08a4a, WOOD, 6)
    p.lathe([(1e-5, .098), (.030, .094), (.036, .075), (.036, .05), (.062, .040), (.066, .0), (.062, -.040), (1e-5, -.05)], BR, METAL, 14, X); [p.ball(.043, sin(a) * .050, cos(a) * .050, .008, .007, .007, 0x6a5020, METAL, 5, 3) for a in [i / 6 * TAU for i in range(6)]]; return p


# ================================================================== the honey bear: brown, worn, much mended
BE, BED, BEL, FELT, TEAL, TEALD, ORA, THR = 0x9a6432, 0x5c3416, 0xc08c50, 0xb8925c, 0x3f766c, 0x22443e, 0xb0602c, 0x3a1e10
PEYE = [T((s * .100, .190, .238)) @ rz(-s * .42) @ D(.034, .030, .036) for s in (-1, 1)]


def worn(co, no):   # the pile: rubbed pale on top of the round places, dark in the hollows
    n = fbm(co, 9); return mix(mix(rgb(BE)[None] * (1 + .16 * n)[:, None], rgb(BED)[None], .5 * ss(.05, .35, fbm(co, 5, 7))), rgb(BEL)[None], .5 * ss(.10, .32, fbm(co, 4, 2)))


def pile(co, no): return .0035 * fbm(co, 45)


def poohB():
    p = P("s_tl_poohB")
    b = p.clay(lambda q: (q.ball(0, 0, .135, .325, .300, .265, seg=28, rings=16), q.ball(0, -.01, .36, .245, .225, .235, seg=24, rings=14), q.tube([(0, 0, .5), (0, 0, .60)], [.17, .13], 0, 0, 14), q.ball(0, .055, .13, .27, .27, .22, seg=22), q.ball(0, -.30, .02, .065, .055, .060)), worn, MATTE, 1000, .015, 3, lambda co, no: pile(co, no) - .012 * np.exp(-(co[:, 0] / .012) ** 2) * ss(.0, .15, -co[:, 1]), sym=True); on = Skin(b)
    F = lambda x, z: on.front(x, z)[0]; G = lambda a, z: on.round(a, z)[0]
    tum = [F(sin(a) * .185, .15 + cos(a) * .215) for a in [i / 26 * TAU for i in range(26)]]; p.patch(on, tum, tint(FELT, .10, 14, 0x9a7440, -.05, .3), CLOTH, .012, None, (1, .82, .55, .28), puff=.006); fe = Skin(p.parts[-1][0], b)
    p.stitch(fe, [fe.front(sin(a) * .170, .15 + cos(a) * .198)[0] for a in [i / 12 * TAU for i in range(13)]], 40, THR, .018, .006); p.ribbon(fe, [fe.front(0, z)[0] for z in (.34, .25, .14, .03, -.04)], .008, 0x6a4a22, CLOTH, .002, 3); p.stitch(fe, [fe.front(0, z)[0] for z in (.33, .15, -.03)], 9, THR, .042, .008, True, .006)
    def pat(pts, c, dots, tr):
        q = [G(a, z) for a, z in pts]; p.patch(on, q, c, CLOTH, .016, None, (1, .8, .4)); s = Skin(p.parts[-1][0]); cc = sum(q, Vector()) / len(q); e = [cc + (a - cc) * .97 for a in q]; [p.stitch(s, [e[i], e[(i + 1) % len(e)]], 4, tr, .026, .0065, True, .006) for i in range(len(e))]
        for i, (a, z) in enumerate(dots): c2, no = s.round(a, z); p.blot(s, c2, .014, tr, CLOTH, .004, 7, i)
    pat(((.98, .30), (1.52, .33), (1.60, .13), (1.02, .10)), tint(TEAL, .1, 12), [(1.12, .26), (1.38, .27), (1.24, .20), (1.10, .14), (1.42, .16)], 0xc8b88c); pat(((-2.62, .40), (-2.02, .43), (-1.90, .24), (-2.30, .16), (-2.70, .22)), tint(ORA, .1, 12), [(-2.45, .35), (-2.15, .36), (-2.30, .27), (-2.10, .26)], 0xd0b070)
    p.stitch(on, [on.front(0, z, -1)[0] for z in (.50, .35, .2, .08)], 11, THR, .046, .008, True, .005); p.stitch(on, [G(-.95, .36), G(-1.12, .26), G(-1.05, .19)], 5, THR, .05, .008, True, .006); p.ribbon(on, [G(-.95, .37), G(-1.12, .26), G(-1.05, .18)], .010, BED, CLOTH, .002, 3)
    bald = lambda q: 0 if q.z > .53 or (q.y > .1 and (q.x / .195) ** 2 + ((q.z - .15) / .225) ** 2 < 1.05) or (q.x > .22 and .08 < q.z < .35 and q.y > -.03) or (-.30 < q.x < -.05 and .15 < q.z < .45 and q.y < -.10) or (abs(q.x) < .03 and q.y < 0 and q.z > .06) else .95
    p.fur(on, b, 500, .050, .022, BED, BEL, lambda q: (q.x * .3, 0, -1), .24, bald, 5)
    # the scarf: knitted, too long; the end in front is W0
    ring = lambda a: (cos(a) * .172, sin(a) * .160, .552 + .018 * sin(a + .6)); p.clay(lambda q: (q.tube([ring(i / 20 * TAU) for i in range(21)], .054, 0, 0, 10), q.ball(.115, .150, .545, .052, .045, .052)), lambda co, no: mix(rgb(TEAL)[None], rgb(TEALD)[None], .7 * ss(-.2, .8, np.sin(np.arctan2(co[:, 0], co[:, 1]) * 34 + 60 * co[:, 2]))), CLOTH, 420, .013, 1, lambda co, no: .005 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 34 + 60 * co[:, 2])); return p


def poohW0():
    p = P("s_tl_poohW0")
    def t(u, v, o=0): return Vector((.012 + .070 * v + (u - .5) * (.080 + .030 * v), .025 + .150 * v ** .55 + .016 * sin(u * PI) + o - .015 * v * v, -.310 * v + .01))
    st = lambda u, v, q: rgbm(0xc0b088, 0x9a8858, .6 * (int(round(u * 8)) % 2)) if int(round(v * 18)) in (10, 11, 14, 15) else rgbm(TEAL, TEALD, .65 * (int(round(u * 8)) % 2) + .15)
    p.surf(8, 18, lambda u, v: t(u, v, .004 * (int(round(u * 8)) % 2 == 0)), st, CLOTH, d=(0, 1, 0)); p.surf(4, 9, lambda u, v: t(u, v, -.014), TEALD, CLOTH, d=(0, 1, 0), inside=True); [p.tube([t(u, v / 9, -.006) for v in range(10)], .009, TEALD, CLOTH, 5) for u in (0, 1)]
    for i in range(7): a = t(i / 6, 1); p.tube([a + Vector((0, -.004, .008)), a + Vector((.004, .002, -.024)), a + Vector((.008 + (i - 3) * .003, 0, -.052))], [.0075, .0065, .003], TEAL if i % 2 else 0xc0b088, CLOTH, 4)
    return p


def poohH():
    p = P("s_tl_poohH")
    h = p.clay(lambda q: (q.ball(0, 0, .225, .248, .222, .218, seg=28, rings=16), q.ball(0, .035, .125, .215, .175, .120, seg=22), q.tube([(0, 0, -.03), (0, 0, .08)], [.12, .15], 0, 0, 14), [q.ball(s * .115, .095, .135, .095, .100, .085, seg=16) for s in (-1, 1)]), worn, MATTE, 900, .0125, 3, sockets([(s * .1, .238) for s in (-1, 1)], .045, .016, pile), sym=True)
    m = p.clay(lambda q: (q.ball(0, .165, .125, .118, .125, .090, seg=22, rings=14), q.ball(0, .215, .150, .070, .072, .052, seg=16)), tint(FELT, .08, 14, 0xa07a48, .04, .12), CLOTH, 380, .0105, 2, lambda co, no: -.007 * np.exp(-(co[:, 0] / .006) ** 2) * ss(.14, .11, co[:, 2]) * ss(.2, .24, co[:, 1]), sym=True); on, mu = Skin(h), Skin(m, h)
    p.clay(lambda q: (q.ball(0, .278, .186, .044, .026, .028, seg=16), q.ball(0, .284, .170, .024, .020, .022)), tint(0x2a1510, .1, 20), WET, 130, .006, 1, None); p.ribbon(mu, [mu.front(0, z)[0] for z in (.158, .130, .104)], .009, THR, CLOTH, .004, 2)
    for s in (-1, 1): p.ribbon(mu, [mu.front(s * x, z)[0] for x, z in ((0, .104), (.028, .082), (.060, .078), (.088, .094))], [.009, .010, .009, .005], THR, CLOTH, .005, 3); p.stitch(mu, [mu.front(s * .080, .098)[0], mu.front(s * .098, .094)[0]], 1, THR, .022, .007, True)
    p.stitch(mu, [mu.front(sin(a) * .105, .125 + cos(a) * .078)[0] for a in (-2.0, -1.3, -.7)], 5, THR, .022, .006, True, .005)
    # one bead, one button that isn't the first, both under heavy brows
    e = PEYE[0]; p.peep(e, (.10, .04), None, 0x86562a, .80, .95, -.04, white=0x1a1218, pupil=.5, k=MATTE, seg=14)
    e = PEYE[1] @ D(1.08, 1, 1.02) @ rx(-PI / 2) @ T((0, 0, .30)); p.lathe([(1.0, -.4), (1.12, 0), (1.12, .30), (.95, .46), (.78, .40), (.70, .26), (1e-5, .24)], 0x4a2c1a, PLASTIC, 20, e); [p.ball(x * .24, y * .24, .27, .11, .11, .05, 0x140a06, PLASTIC, 6, 4, None) .data.transform(e) for x in (-1, 1) for y in (-1, 1)]
    for a in (1, -1): p.tube([e @ Vector((-.24, -.24 * a, .22)), e @ Vector((0, 0, .40)), e @ Vector((.24, .24 * a, .22))], .0045, 0xc09a5c, CLOTH, 5)
    p.surf(12, 3, lambda u, v: PEYE[1] @ Vector((sin(lerp(-1.5, 1.5, u)) * (1.32 - .12 * v), .15 + .75 * v, .42 + .82 * cos(lerp(-1.5, 1.5, u)) * (1 - .30 * v))), 0x86562a, MATTE, c=PEYE[1] @ Vector((0, 0, -.6)))
    for s in (-1, 1): p.lock([on.front(s * .060, .305 + .01 * s)[0], on.front(s * .095, .322 + .01 * s)[0] + Vector((0, .006, 0)), on.front(s * .135, .306)[0]], .013, THR, 0x4a2816, 6, 3, prof=(.4, 1, .9, .3))
    # ears: one its own, one from a friend
    for s in (-1, 1):
        E = T((s * .196, -.005, .402)) @ ry(s * .52) @ rz(-s * .28); p.clay(lambda q: q.ball(0, 0, .01, .098, .046, .094, seg=20, rings=12), (lambda co, no: worn(co, no)) if s < 0 else tint(ORA, .12, 15), MATTE if s < 0 else CLOTH, 170, .010, 1, lambda co, no: -.020 * np.exp(-((co[:, 0] / .055) ** 2 + ((co[:, 2] - .008) / .052) ** 2) ** 2) * (co[:, 1] > 0)).data.transform(E)
        eo = p.parts[-1][0]; ea = Skin(eo); q = [ea.near(E @ Vector((sin(a) * .058, .06, .010 + cos(a) * .056)))[0] for a in [i / 14 * TAU for i in range(14)]]; p.patch(ea, q, tint(FELT if s < 0 else TEAL, .1, 15), CLOTH, .006, None, (1, .6)); p.stitch(ea, q + [q[0]], 14, THR if s < 0 else 0xc8b88c, .013, .005, off=.010)
        p.fur(ea, eo, 130, .034, .018, BED if s < 0 else 0x7a3c18, BEL if s < 0 else 0xc07a40, lambda q, s=s: (s * .5, -.2, .8), .22, lambda q, E=E: 1 if (E.inverted() @ q).y < .02 and (E.inverted() @ q).z > -.05 else 0, 21)
        if s > 0: p.stitch(Skin(p.parts[0][0], ), [on.near(E @ Vector((x, .035, -.075)))[0] for x in (-.075, 0, .075)], 6, 0xc8b88c, .036, .008, True, .012)
    p.ribbon(on, [on.near((0, y, z))[0] for y, z in ((.215, .30), (.17, .40), (.05, .46), (-.1, .45), (-.22, .30), (-.2, .12))], .010, BED, CLOTH, .002, 3); p.stitch(on, [on.near((0, y, z))[0] for y, z in ((.17, .38), (.05, .46), (-.1, .45), (-.2, .33))], 13, THR, .036, .0075, True, .006)
    keep = lambda q: 0 if (q.y > .10 and .14 < q.z < .30 and abs(q.x) < .15) or (q.y > .10 and abs(q.x) < .125 and q.z < .22) or abs(q.x) < .022 or q.z < .02 or math.hypot(abs(q.x) - .196, q.z - .40) < .075 else .95
    p.fur(on, h, 500, .042, .019, BED, BEL, lambda q: (q.x * 1.2, -.4 if q.z > .3 else -.1, -.5 if q.z > .3 else -1), .26, keep, 8)
    for s in (-1, 1): p.fur(on, h, 210, .052, .020, BED, BEL, lambda q, s=s: (s * 1, -.1, -.7), .42, lambda q, s=s: 1 if s * q.x > .17 and -.02 < q.z < .19 and q.y > -.06 else 0, 11)
    for i in range(6): a = i * 1.1; p.lock([(sin(a) * .018, -.01 + cos(a) * .018, .430), (sin(a) * .030, .0 + cos(a) * .03, .465), (sin(a) * .058, .02 + cos(a) * .045, .490)], .011, BE, BEL, 5, 2)
    return p


def poohA():
    p = P("s_tl_poohA"); o = p.clay(lambda q: (q.ball(0, 0, 0, .095, .095, .092), q.tube([(-.03, 0, .0), (0, 0, -.05), (0, 0, -.16)], [.085, .092, .084], 0, 0, 14), q.ball(0, 0, -.165, .084, .084, .075)), worn, MATTE, 240, .0125, 2, pile); on = Skin(o); p.fur(on, o, 200, .046, .021, BED, BEL, (0, -.1, -1), .24, lambda q: .95 if q.z > -.17 else .3, 3); p.stitch(on, [on.near((.1, .02, z))[0] for z in (.05, -.05, -.14)], 6, THR, .032, .007, True, .008); return p


def poohF():   # a soft paw: a mitten with three stitched claws and a felt palm
    p = P("s_tl_poohF"); o = p.clay(lambda q: (q.ball(0, 0, 0, .083, .083, .075), q.tube([(0, 0, 0), (0, .005, -.10), (0, .012, -.17)], [.083, .080, .078], 0, 0, 14), q.ball(0, .012, -.185, .072, .090, .070), q.tube([(-.01, .055, -.125), (-.035, .098, -.165)], [.036, .030], 0, 0, 10)), worn, MATTE, 300, .012, 2, pile); on = Skin(o)
    q = [on.ray((-.4, .012 + sin(a) * .058, -.18 + cos(a) * .052), (1, 0, 0))[0] for a in [i / 14 * TAU for i in range(14)]]; p.patch(on, q, tint(FELT, .1, 15), CLOTH, .008, None, (1, .6)); p.stitch(on, q + [q[0]], 16, THR, .014, .0055, off=.011)
    for y in (-.032, .008, .048): p.ribbon(on, [on.near((x, y * 1.1, z))[0] for x, z in ((.075, -.19), (.055, -.235), (.01, -.262))], .009, THR, CLOTH, .006, 2)
    p.fur(on, o, 200, .042, .020, BED, BEL, (0, 0, -1), .24, lambda q: .95 if q.z > -.17 and q.x > -.045 else 0, 4); return p


def poohL():
    p = P("s_tl_poohL"); o = p.clay(lambda q: (q.tube([(0, 0, .02), (0, .01, -.12), (0, .02, -.24)], [.120, .122, .108], 0, 0, 16), q.ball(0, .03, -.265, .105, .115, .075, seg=18), q.ball(0, .135, -.262, .100, .105, .078, seg=18), q.ball(0, .185, -.225, .080, .055, .075)), worn, MATTE, 420, .0145, 2, lambda co, no: pile(co, no) - ss(-.325, -.345, co[:, 2]) * 0); on = Skin(o)
    q = [on.ray((sin(a) * .066, .6, -.245 + cos(a) * .062), (0, -1, 0))[0] for a in [i / 16 * TAU for i in range(16)]]; p.patch(on, q, tint(FELT, .1, 14), CLOTH, .010, None, (1, .65)); p.stitch(on, q + [q[0]], 18, THR, .015, .006, off=.013)
    for x in (-.04, 0, .04): p.ribbon(on, [on.near((x, y, z))[0] for y, z in ((.13, -.14), (.18, -.135), (.225, -.165))], .010, THR, CLOTH, .006, 2)
    p.fur(on, o, 240, .048, .022, BED, BEL, (0, .15, -1), .24, lambda q: .95 if q.z > -.27 and q.y < .14 else 0, 6); return p


def poohE(): p = P("s_tl_poohE"); p.lids([PEYE[0], PEYE[1] @ D(1.12, 1.15, 1.1)], tint(0x86562a, .1, 30), THR, MATTE, 1.24); return p


def honeypot():
    p = P("s_tl_honeypot"); TC, TD = 0x9a4e28, 0x5e2a14; H, HD = 0xd08a10, 0x9a5406
    prof = [(1e-5, 0), (.135, 0), (.152, .008), (.178, .035), (.212, .095), (.229, .165), (.226, .215), (.205, .275), (.176, .312), (.160, .328), (.158, .342), (.176, .356), (.182, .375), (.174, .394), (.150, .398), (.140, .380)]
    b = p.lathe(prof, lambda co, no: mix(mix(rgb(TC)[None] * (1 + .12 * fbm(co, 9))[:, None], rgb(TD)[None], .4 * (np.sin(co[:, 2] * 150) > .55)), rgb(0x3f6f68)[None], .85 * ss(-.03, .01, co[:, 2] - .245 - .022 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 5) - .012 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 11))), WET, 30); on = Skin(b)
    for s in (-1, 1): p.rope([(s * .150, 0, .335), (s * .225, 0, .335), (s * .262, 0, .285), (s * .222, 0, .225)], [.020, .019, .019, .024], TC, WET, 8, 3)
    def hon(q):
        q.ball(0, 0, .392, .158, .158, .040, seg=20); q.ball(.03, -.02, .418, .09, .08, .03)
        for a, z, w in ((.42, .215, .026), (-.62, .285, .021), (1.6, .305, .018), (2.9, .20, .024), (4.3, .29, .018)): c = [on.round(a, z_)[0] for z_ in (.372, .33)] + [on.round(a, lerp(.31, z, t))[0] for t in (.0, .5, 1)]; q.tube([(sin(a) * .13, cos(a) * .13, .395), (sin(a) * .180, cos(a) * .180, .388)] + c, [w * .9, w, w, w * .8, w * .75, w * .8, w * 1.15], 0, 0, 8)
    p.clay(hon, lambda co, no: mix(rgb(H)[None], rgb(HD)[None], ss(.38, .22, co[:, 2]) * .6), WET, 620, .0105, 1)
    q = [on.round(a, z)[0] for a, z in ((-.50, .215), (0, .222), (.36, .215), (.40, .165), (.36, .110), (0, .100), (-.46, .108), (-.52, .165))]; p.patch(on, q, tint(0xc0b48e, .1, 12), MATTE, .006, None, (1, .7, .35)); t = p.text("HONEY", .062, I4, 0x4a2210, MATTE, 0, 1)
    for v in t.data.vertices: a = -v.co.x / .235 * -1 - .05; c, no = on.round(a, .166 + v.co.z + .010 * sin(a * 9)); v.co = c + no * .013
    p._out(t, (0, 1, 0)); p.tube([on.round(i / 28 * TAU, .318 + .003 * sin(i))[0] + Vector((sin(i / 28 * TAU), cos(i / 28 * TAU), 0)) * .003 for i in range(29)], .006, 0xb09860, CLOTH, 5)
    D0 = T((.05, -.02, .40)) @ ry(.42) @ rx(-.25); p.tube([D0 @ Vector((0, 0, 0)), D0 @ Vector((0, 0, .21))], [.012, .010], 0xa8783c, WOOD, 7); p.ball(0, 0, 0, .017, .017, .020, 0x8a5a28, WOOD, 7, 5).data.transform(D0 @ T((0, 0, .215))); return p   # a dipper standing in it


# ================================================================== Holmes
TW, TWD, TWL, HSK, HBL, HHA = 0x7a6040, 0x33241a, 0xae9266, 0xd2a07e, 0xb06850, 0x2a1c16
HEL = (.146, .160, .200, .212)
HEYE = [eyeat(HEL, s * .064, .206, (.036, .030, .038), .008, .7) for s in (-1, 1)]


def plaid(i, j, a=6, b=4):   # tweed: a dark check, a red-brown overcheck
    if i % a == 0 or j % b == 0: return rgbm(TW, TWD, .9 if i % a == 0 and j % b == 0 else .55)
    if i % a == a // 2 or j % b == b // 2: return rgbm(TW, TWL, .75)
    return rgb(TW)


def hcoat(a, z, off=0):
    q = ((-.52, .262, .235), (-.40, .248, .220), (-.20, .220, .192), (-.02, .186, .160), (.10, .172, .146), (.24, .186, .156), (.38, .200, .162), (.50, .196, .146), (.57, .130, .108), (.62, .078, .076)); i = next((i for i in range(len(q) - 1) if z <= q[i + 1][0]), len(q) - 2); f = (z - q[i][0]) / (q[i + 1][0] - q[i][0]); x, y = lerp(q[i][1], q[i + 1][1], f), lerp(q[i][2], q[i + 1][2], f); w = max(0, min(1, (.0 - z) / .5)); g = 1 + .10 * w * cos(a * 7 + .8 * sin(a)); return Vector((sin(a) * (x * g + off), cos(a) * (y * g + off), z))


def holmesB():
    p = P("s_tl_holmesB"); c = p.surf(48, 26, lambda u, v: hcoat(u * TAU, -.52 + 1.14 * v), lambda u, v, q: plaid(int(round(u * 48)), int(round(v * 26))) * (1 - .30 * max(0, -.1 - q.z) * (1 - cos(u * TAU * 7 + .8 * sin(u * TAU)))), CLOTH, True); on = Skin(c); p.hold(); p.surf(24, 1, lambda u, v: hcoat(u * TAU, -.518 + .14 * v, -.018), 0x2a1c14, CLOTH, True, inside=True); p.tube([hcoat(i / 48 * TAU, -.518, .002) for i in range(49)], .009, TWD, CLOTH, 5)
    # shirt, waistcoat and a plum cravat in the opening
    p.surf(8, 7, lambda u, v: hcoat(lerp(-1, 1, u) * lerp(.02, .62, v), lerp(.26, .60, v), .006), lambda u, v, q: rgb(WHT) if v > .40 else rgb(0x5a3040), CLOTH, d=(0, 1, 0)); wv = Skin(p.parts[-1][0], c)
    p.clay(lambda q: (q.ball(0, .118, .555, .034, .024, .026), q.tube([(-.01, .125, .545), (-.018, .160, .47), (-.008, .172, .39)], [.022, .034, .020], 0, 0, 10), q.tube([(.01, .125, .545), (.028, .160, .48), (.022, .170, .42)], [.02, .032, .018], 0, 0, 10)), tint(0x4e2450, .14, 16, 0x2a1030, .38, .55), WET, 330, .008, 1, lambda co, no: .003 * np.sin(co[:, 0] * 260)); p.ball(-.006, .196, .495, .010, .008, .010, 0xc09028, METAL, 8, 5)
    for s in (-1, 1):
        p.patch(wv, [(s * .015, .10, .585), (s * .062, .10, .555), (s * .080, .06, .600), (s * .076, .02, .645), (s * .045, .07, .635)], WHT, CLOTH, .010, None, (1, .7))   # wing collar
        p.patch(on, [hcoat(s * a, z) for a, z in ((.62, .60), (1.0, .585), (1.02, .50), (.78, .475), (.84, .43), (.42, .30), (.06, .20), (.30, .36), (.52, .48))], tint(0x5e4629, .12, 12), CLOTH, .018, None, (1, .7))
        p.patch(on, [hcoat(s * a, z) for a, z in ((.75, -.06), (1.35, -.04), (1.35, -.11), (.75, -.13))], tint(0x5e4629, .12, 12), CLOTH, .016, None, (1, .8)); p.stitch(on, [hcoat(s * a, z) for a, z in ((.78, -.118), (1.33, -.098))], 7, TWL, .014, .004, off=.018)
    p.ribbon(on, [hcoat(.10, z) for z in (.20, 0, -.2, -.35, -.51)], .013, TWD, CLOTH, .006, 4); [p.stud(on, hcoat(-.03, z, .01), .021, .015, 0x2e1a10, PLASTIC, 11, None, .002) for z in (.13, .0, -.13, -.26)]; [p.ribbon(on, [hcoat(PI + s * .02, z) for z in (-.08, -.3, -.51)], .012, TWD, CLOTH, .006, 3) for s in (0,)]
    p.patch(on, [hcoat(a, z) for a, z in ((2.72, .125), (3.56, .125), (3.60, .10), (3.56, .075), (2.72, .075), (2.68, .10))], tint(0x5e4629, .12, 12), CLOTH, .016, None, (1, .8)); [p.stud(on, hcoat(a, .10, .015), .014, .012, 0x2e1a10, PLASTIC, 8, None, .014) for a in (2.80, 3.48)]
    # the coat's own collar, turned up at the back
    def cl(u, v): a = lerp(.72, TAU - .72, u); b = -cos(a); r = .098 + .022 * v; return Vector((sin(a) * r * 1.02, cos(a) * r * .92 - .005, .585 + (.080 + .045 * max(0, b)) * v))
    p.cloth(20, 3, cl, tint(0x5e4629, .1, 12, TWD, .58, .66), CLOTH, .014); p.ball(-.105, .105, .62 - .115, .02, .012, .02, 0x9a2430, CLOTH, 7, 4); return p


def holmesW0():   # the cape: origin at the neck (z .62 over the hips)
    p = P("s_tl_holmesW0"); O = .80
    def cp(u, v, off=0):
        a = lerp(O - .10 * (1 - v), TAU - O + .10 * (1 - v), u); r = lerp(.112, .325, v ** .62) + off; f = .055 * v * v * cos(a * 9 + 1.1 * sin(a * 2)); sh = .085 * abs(sin(a)) ** 2.5 * sin(PI * min(1, .08 + v * 1.02)) ** .7; z = -.010 - .47 * v ** 1.75 - .012 * v * cos(a * 9); return Vector((sin(a) * (r * (1 + f) + sh) * 1.02, cos(a) * (r * (1 + f)) * .82, z))
    p.surf(54, 15, cp, lambda u, v, q: plaid(int(round(u * 54)) + 3, int(round(v * 15)), 6, 5) * (1 - .25 * v * (1 - cos(lerp(O, TAU - O, u) * 9 + 1.1 * sin(lerp(O, TAU - O, u) * 2)))), CLOTH, c=(0, 0, -.35)); p.hold(); p.surf(27, 6, lambda u, v: cp(u, .15 + .85 * v, -.014), lambda u, v, q: rgbm(0x5a2430, 0x34141c, .5 * (1 - v)), CLOTH, c=(0, 0, -.35), inside=True)
    e = [cp(0, i / 8) for i in range(9)] + [cp(i / 54, 1) for i in range(1, 54)] + [cp(1, 1 - i / 8) for i in range(9)]; p.tube(e, .008, TWD, CLOTH, 4); on = Skin(p.parts[0][0])
    for s in (0, 1): p.stitch(on, [cp(abs(s - .025), i / 8) for i in range(1, 9)], 12, TWL, .016, .0045); p.stud(on, cp(abs(s - .02), .13), .017, .014, 0xb58628, METAL, 9, None, .003)
    p.chain([cp(.0, .13) + Vector((0, .01, 0)), Vector((0, .165, -.105)), cp(1, .13) + Vector((0, .01, 0))], .0095, 0xb58628, METAL, 11, .3, 6); return p


def holmesH():
    p = P("s_tl_holmesH")
    def sh(q, f):
        x, z = q.x, q.z; ax = abs(x); d = f * (-.008 * math.exp(-(math.hypot(ax - .064, z - .206) / .044) ** 4) + .008 * bump(ax - .090, .026) * bump(z - .150, .022) - .007 * bump(ax - .088, .026) * bump(z - .098, .030) + .016 * bump(x, .034) * bump(z - .040, .024) + .005 * bump(x, .042) * bump(z - .083, .016) + .007 * bump(z - .252, .014) * (ax < .12))
        t = max(0, min(1, (.245 - z) / .10)); n = f * (.014 + .042 * t ** .8 + .006 * bump(t - .45, .2)) * bump(x, .0125 + .006 * t) * (1 if z > .145 else math.exp(-((z - .145) / .011) ** 2)) * max(0, min(1, (.262 - z) / .02)) + f * .013 * bump(ax - .017, .008) * bump(z - .148, .010)
        t = max(0, min(1, (.15 - z) / .13)); return d, (-x * .24 * t * t, n, 0)
    h = p.visage(HEL, sh, face(HSK, HBL, [(.088, .130, .034, .30), (0, .150, .016, .40)], 0xa8664c), nu=46, nv=34); p.lathe([(.056, -.07), (.050, -.02), (.054, .05)], tint(HSK, .03, 9, 0xa8664c, .06, -.04), SKIN, 12); on = Skin(h)
    for s in (-1, 1): p.clay(lambda q: q.ball(s * .146, -.014, .188, .018, .034, .048, seg=12), tint(HSK, .03, 9), SKIN, 110, .008, 1, lambda co, no: -.007 * np.exp(-(((co[:, 1] + .004) / .017) ** 2 + ((co[:, 2] - .192) / .026) ** 2)) * (s * no[:, 0] > .3))
    for s, m in zip((-1, 1), HEYE):
        p.peep(m, (.12, .0), 0x4a7c94, 0xc08c6a, .48, .86, -s * .10, pupil=.34, ir=.64); p.rope([m @ Vector((s * x, y, z)) for x, y, z in ((-1.0, .56, .30), (-.5, 1.0, .64), (.1, 1.10, .74), (.7, .92, .58), (1.12, .56, .28))], [.001, .0036, .0042, .0038, .001], 0x2a1a14, HAIR, 5, 2)
        up = .012 if s > 0 else -.002   # one brow is ahead of the other
        q = [on.front(s * x, z + up * k)[0] + Vector((0, .002, 0)) for x, z, k in ((.026, .243, .3), (.050, .258, .8), (.082, .264, 1.2), (.112, .250, 1))]; p.strand(q, .0095, .008, HHA, 0x4a3226, (0, 0, .25), 2, prof=(.7, 1, .9, .15))
        for i in range(4): p.strand([(s * .128, .052 - i * .034, .30), (s * (.150 + .003 * i), .050 - i * .034, .235), (s * (.150 + .003 * i), .052 - i * .036, .170 - .004 * i), (s * .140, .060 - i * .038, .118 + .008 * i)], .021, .011, HHA, 0x5a3e2e, (0, 0, .2), 2, prof=(.7, 1, .9, .1))
    for i in range(9): a = lerp(2.15, TAU - 2.15, i / 8); p.strand([(sin(a) * .140, cos(a) * .155 - .01, .29), (sin(a) * .160, cos(a) * .178 - .008, .20), (sin(a) * .142, cos(a) * .162 - .010, .11), (sin(a) * .122, cos(a) * .146 - .012, .050 + .012 * (i % 2))], .034, .014, HHA, 0x5a3e2e, (0, 0, .18), 2, prof=(.8, 1, .9, .12))
    p.lips(on, .0745, .044, .009, 0x6a2c24, 0xb06a58, .09)
    for q in (-1, 1): p.ribbon(on, [on.front(q * x, z)[0] for x, z in ((.028, .140), (.046, .122), (.056, .100))], [.001, .006, .001], 0xb07050, SKIN, .0012, 2)
    # the travelling cap: six panels, a bill before and behind, the flaps tied on top
    HC = T((0, -.006, .292)) @ rx(.07)
    def crown(u, v): j = int(round(v * 8)); r = (.174, .182, .184, .174, .152, .118, .078, .036, .003)[j]; z = (0, .028, .060, .096, .130, .158, .177, .187, .190)[j]; a = u * TAU; g = 1 + .030 * abs(sin(a * 3)) * sin(PI * v); return HC @ Vector((sin(a) * r * g * .97, cos(a) * r * g * 1.05, z))
    p.surf(36, 8, crown, lambda u, v, q: rgbm(0x7c6340, TWD, .8 * (int(round(u * 36)) % 6 == 0) + .45 * (int(round(v * 8)) % 3 == 1) + .2 * nz(q.x * 30, q.y * 30, q.z * 30)), CLOTH, True, c=HC @ Vector((0, 0, .02))); p.ring(.177, .0115, 0x4e3a20, CLOTH, 30, 6, HC @ D(.98, 1.05, 1))
    for s in (1, -1): p.cloth(14, 3, lambda u, v: HC @ Vector((sin(lerp(-1.0, 1.0, u)) * (.180 + .035 * v), s * (cos(lerp(-1.0, 1.0, u)) * (.186 + .035 * v) + .078 * v * cos(lerp(-1.0, 1.0, u)) ** .7), .002 - .024 * v ** 1.5 - .022 * v * lerp(-1, 1, u) ** 2)), lambda co, no: mix(rgb(0x6e5638)[None] * (1 + .1 * fbm(co, 20))[:, None], rgb(TWD)[None], .5 * (np.sin(co[:, 0] * 130) > .8)), CLOTH, .011)
    cr = Skin(p.parts[-4][0])
    for s in (-1, 1): q = [cr.near(HC @ Vector(a))[0] for a in ((s * .19, .068, .018), (s * .165, .090, .070), (s * .105, .072, .140), (s * .040, .034, .180), (s * .040, -.034, .180), (s * .105, -.072, .140), (s * .165, -.090, .070), (s * .19, -.068, .018))]; p.patch(cr, q, tint(0x8a7048, .14, 18), CLOTH, .015, None, (1, .8, .4)); p.stitch(Skin(p.parts[-1][0]), [a + (sum(q, Vector()) / 8 - a) * .12 for a in q[1:7]], 13, 0x3a2a18, .013, .004)
    c = HC @ Vector((0, 0, .200))
    for s in (-1, 1): p.rope([c, c + Vector((s * .030, .006, .020)), c + Vector((s * .058, .004, .010)), c + Vector((s * .040, .0, -.002)), c], [.006, .007, .008, .007, .005], 0x3a2a18, CLOTH, 5, 3); p.rope([c, c + Vector((s * .022, .030, .0)), c + Vector((s * .036, .060, -.018))], [.006, .006, .005], 0x3a2a18, CLOTH, 5, 2)
    p.ball(*c, .012, .012, .010, 0x2a1c10, CLOTH, 7, 5); return p


def holmesA():
    p = P("s_tl_holmesA"); p.clay(lambda q: (q.ball(0, 0, -.01, .055, .062, .052), q.tube([(-.03, 0, -.01), (0, 0, -.07), (0, 0, -.22)], [.045, .058, .056], 0, 0, 14), q.ball(0, 0, -.23, .056, .056, .05)), lambda co, no: mix(mix(rgb(TW)[None], rgb(TWD)[None], .5 * (np.sin(co[:, 2] * 130) > .7)), rgb(TWL)[None], .4 * (np.sin(np.arctan2(co[:, 0], co[:, 1]) * 5) > .7)), CLOTH, 420, .010, 2, lambda co, no: -.005 * ss(.2, .9, np.sin(co[:, 2] * 110 + co[:, 0] * 18)) * ss(-.12, -.18, co[:, 2])); return p


def holmesF(s):
    def f():
        p = P("s_tl_holmesF%d" % s); X = D(s, 1, 1)
        p.at(X); p.clay(lambda q: (q.ball(0, 0, 0, .055, .055, .052), q.tube([(0, 0, 0), (0, 0, -.17)], [.056, .050], 0, 0, 14)), lambda co, no: mix(mix(rgb(TW)[None], rgb(TWD)[None], .5 * (np.sin(co[:, 2] * 130) > .7)), rgb(TWL)[None], .4 * (np.sin(np.arctan2(co[:, 0], co[:, 1]) * 5) > .7)), CLOTH, 300, .010, 2)
        p.lathe([(.05, -.12), (.061, -.125), (.063, -.172), (.057, -.178), (.04, -.175)], tint(0x5e4629, .1, 12), CLOTH, 16); [p.ball(.058, -.02, z, .008, .008, .008, 0x2e1a10, PLASTIC, 6, 4) for z in (-.138, -.158)]; p.lathe([(.040, -.165), (.044, -.195), (.040, -.198), (.03, -.19)], WHT, CLOTH, 14); p.ball(.043, .0, -.186, .007, .006, .007, 0xc09028, METAL, 6, 4)
        sk = face(HSK, HBL, [], 0xb06c52, -.27)
        if s < 0: p.paw(T((0, 0, -.185)) @ rx(.05), sk, SKIN, .315, 440)
        else:   # his lens: the handle through the fist, along +y
            p.hand(T((0, 0, -.180)), 1, sk, SKIN, .33, "fist", 460, vox=.021); z = -.180 - .22 * .33; p.lathe([(1e-5, -.075), (.012, -.072), (.016, -.05), (.0125, -.01), (.014, .035), (.018, .06), (.013, .066)], tint(0x5a2c14, .2, 20), WOOD, 10, T((0, 0, z)) @ rx(-PI / 2)); p.lathe([(.015, .062), (.017, .078), (.010, .095)], 0xb58628, METAL, 10, T((0, 0, z)) @ rx(-PI / 2))
            p.ring(.080, .0095, 0xb58628, METAL, 28, 7, T((0, .175, z))); p.lathe([(1e-5, -.012), (.05, -.008), (.076, 0), (.05, .008), (1e-5, .012)], 0x86aeb8, GLASS, 20, T((0, .175, z)))
        p.at(); return p
    return f


def holmesL(): p = P("s_tl_holmesL"); p.lathe([(.082, .03), (.082, -.05), (.076, -.2), (.070, -.33), (.066, -.37), (.050, -.41), (1e-5, -.425)], tint(0x35303a, .12, 9), CLOTH, 14); return p


def holmesS():
    p = P("s_tl_holmesS")
    def tr(u, v): a = u * TAU; z = lerp(.045, -.395, v); r = lerp(.068, .066, v) * (1 + .05 * math.exp(-((z + .355 + .012 * cos(a)) / .02) ** 2) - .05 * math.exp(-((z + .32) / .02) ** 2)); c = 1 + .10 * max(0, cos(a)) ** 10; return Vector((sin(a) * r, cos(a) * r * c, z))
    p.surf(16, 12, tr, lambda u, v, q: rgbm(0x35303a, 0x1c1a22, .6 * (int(round(u * 16)) % 4 == 2) + .3 * max(0, nz(q.x * 9, q.y * 9, q.z * 9))), CLOTH, True); p.ball(0, 0, .02, .066, .066, .05, 0x35303a, CLOTH, 12, 7)
    p.lathe([(.058, -.37), (.060, -.40), (.066, -.43)], tint(0x9a917e, .06, 9), CLOTH, 14); [p.ball(.061, .010, z, .007, .007, .007, 0x2a1a14, PLASTIC, 6, 4) for z in (-.402, -.420)]
    s = p.clay(lambda q: (q.ball(0, -.02, -.437, .062, .066, .032), q.ball(0, .095, -.440, .062, .105, .031, seg=16), q.tube([(0, 0, -.40), (0, .06, -.425)], [.05, .045], 0, 0, 10)), tint(0x2a1814, .15, 9), WET, 380, .010, 2); on = Skin(s)
    o = [(sin(a) * (.066 if cos(a) > -.1 else .062), .045 + cos(a) * (.160 if cos(a) > 0 else .132)) for a in [i / 20 * TAU for i in range(20)]]; p.mesh([(x, y, z) for z in (-.470, -.455) for x, y in o], [tuple(range(20)), tuple(reversed(range(20, 40)))] + [(i, (i + 1) % 20, 20 + (i + 1) % 20, 20 + i) for i in range(20)], 0x140c0a, PLASTIC, None, True, .8, True)
    for i in range(3): p.ribbon(on, [(-.024, .045 + i * .022, -.41), (0, .05 + i * .022, -.40), (.024, .045 + i * .022, -.41)], .007, 0x6a5a48, CLOTH, .005, 2)
    p.ribbon(on, [(-.05, .115, -.44), (-.025, .132, -.42), (0, .137, -.41), (.025, .132, -.42), (.05, .115, -.44)], .006, 0x6a4a3a, WET, .004, 2); return p


def holmesE(): p = P("s_tl_holmesE"); p.lids(HEYE, tint(0xc08a68, .03, 20), 0x2a1a14, SKIN, 1.19); return p


# ================================================================== Pinocchio: pine, paper, bark and bread
WO, WOD, WOL, PAP, PAPD, FLW = 0xb87a3e, 0x7a4a1e, 0xd09a58, 0xc0b48e, 0x8a7a58, (0xa83428, 0x2c6494, 0xb87a14, 0x3f7a3a)
NEYE = [T((s * .094, .150, .238)) @ rz(-s * .32) @ D(.046, .038, .050) for s in (-1, 1)]


def grain(q, k=1.0, s=0):   # year rings of a trunk that leans a little: the eye reads it as wood from any side
    x, y, z = q[0] + s, q[1], q[2]; d = math.hypot(x * 1.0 + .12 * z + .30, y + .05 * z + .22) * 62 * k + 2.4 * nz(x * 5, y * 5, z * 2.2); g = (d % 1.0) if d % 2 < 1 else 1 - d % 1; return rgbm(WOL, WOD, .02 + .95 * g ** 2.0 + .15 * nz(x * 40, y * 40, z * 6))


def wood(co, no): return np.array([grain(q) for q in co])


def turned(p, prof, seg=14, m=None, s=0):
    """A turned wooden part: finer rows so that the grain shows."""
    pr = [prof[0]]
    for a, b in zip(prof, prof[1:]): n = max(1, int(abs(b[1] - a[1]) / .022)); pr += [(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)) for i in range(1, n + 1)]
    return p.lathe(pr, lambda co, no: np.array([grain((q[0] * 1.6, q[1] * 1.6, q[2] * .5), 1.5, s) for q in co]), WOOD, seg, m)


def flowers(p, on, spots):
    for i, (c, r) in enumerate(spots):
        c, no = on.near(c); m = T(c) @ aim(no) @ rz(i * 1.3); col = FLW[i % 4]; vs, fs = [m @ Vector((0, 0, .003))], []
        for k in range(10): a = k / 10 * TAU; q = r * (1.0 if k % 2 == 0 else .48); e, en = on.near(m @ Vector((cos(a) * q, sin(a) * q, 0))); vs.append(e + en * .0025)
        fs = [(0, 1 + k, 1 + (k + 1) % 10) for k in range(10)]; o = p.on_(vs, fs, col, MATTE); p._face(o, on); p.blot(on, c, r * .34, 0xc8a030 if i % 4 != 2 else 0x6a3a1a, MATTE, .004, 6, i)
        a = i * 2.1; p.blot(on, c + (m.to_3x3() @ Vector((cos(a), sin(a), 0))) * r * 1.45, r * .42, 0x4a7a3a, MATTE, .002, 5, i, 1.5, .6)


def jacket(a, z, off=0):
    q = ((-.02, .196, .168), (.05, .182, .158), (.12, .150, .130), (.20, .160, .138), (.30, .168, .142), (.37, .152, .124), (.42, .105, .092), (.47, .055, .055)); i = next((i for i in range(len(q) - 1) if z <= q[i + 1][0]), len(q) - 2); f = (z - q[i][0]) / (q[i + 1][0] - q[i][0]); x, y = lerp(q[i][1], q[i + 1][1], f), lerp(q[i][2], q[i + 1][2], f); w = max(0, (.12 - z) / .14); t = (a * 10 / TAU) % 1; g = 1 + .07 * w * (abs(t * 2 - 1) * 2 - 1); return Vector((sin(a) * (x * g + off), cos(a) * (y * g + off), z))


def pinocchioB():
    p = P("s_tl_pinocchioB")
    j = p.surf(40, 15, lambda u, v: jacket(u * TAU, -.02 + .49 * v) + Vector((0, 0, -.018 * (int(round(u * 40)) % 4 == 0) * (v < .01))), lambda u, v, q: rgbm(PAP, PAPD, .45 * (int(round(u * 40)) % 4 == 2) * max(0, .14 - q.z) / .14 + .4 * max(0, nz(q.x * 13, q.y * 13, q.z * 13))), MATTE, True, sharp=.5); on = Skin(j); p.surf(20, 1, lambda u, v: jacket(u * TAU, -.018 + .08 * v, -.012), 0x7a6c50, MATTE, True, inside=True)
    p.lathe([(.150, .045), (.158, .0), (.150, -.045), (.110, -.078), (1e-5, -.085)], tint(PAP, .1, 12, PAPD, -.08, 0), MATTE, 18)   # the seat of the trousers
    flowers(p, on, [(jacket(a, z), r) for a, z, r in ((.42, .335, .024), (-.52, .30, .026), (.78, .245, .022), (-.30, .195, .022), (-.95, .215, .020), (.40, .06, .026), (-.55, .055, .024), (1.15, .06, .024), (-1.25, .05, .026), (1.9, .30, .024), (2.6, .33, .026), (3.4, .29, .024), (4.1, .33, .022), (2.2, .20, .022), (3.0, .20, .024), (3.8, .20, .022), (2.0, .055, .026), (2.8, .06, .024), (3.6, .055, .026), (4.4, .06, .022))])
    p.ribbon(on, [jacket(.05, z) for z in (.42, .3, .18, .08, .0)], .012, PAPD, MATTE, .005, 3); [(p.stud(on, jacket(-.05, z, .005), .014, .013, 0x6a3c1a, WOOD, 8), p.stud(on, jacket(-.05, z, .005), .016, .006, 0x4a2a12, BARK, 8)) for z in (.355, .275, .195)]
    for s in (-1, 1): p.patch(on, [jacket(s * a, z) for a, z in ((.50, .125), (1.0, .13), (1.02, .06), (.76, .045), (.50, .055))], tint(0xa89a72, .1, 14), MATTE, .009, None, (1, .85)); p.stitch(on, [jacket(s * a, z) for a, z in ((.54, .065), (.76, .055), (.98, .070))], 5, 0x6a3a22, .013, .004, off=.012)
    # string for a belt, a ruff folded from a school paper
    for d in (0, .013): p.tube([jacket(i / 26 * TAU, .118 + d, .006) + Vector((0, 0, .003 * sin(i * 1.7 + d * 200))) for i in range(27)], .0068, 0x9a6a34, CLOTH, 5)
    for s in (-1, 1): c = jacket(.30, .124, .014); p.rope([c, c + Vector((s * .032, .012, .014)), c + Vector((s * .040, .012, -.012)), c], .0055, 0x9a6a34, CLOTH, 5, 3); p.rope([c, c + Vector((s * .010, .014, -.035)), c + Vector((s * .020, .010, -.075))], [.0055, .0055, .007], 0x9a6a34, CLOTH, 5, 2)
    def ruff(u, v, o=0): a = u * TAU; i = int(round(u * 44)) % 2; return Vector((sin(a) * lerp(.058, .150, v), cos(a) * lerp(.055, .140, v), .452 - .030 * v + (.022 if i else -.016) * v + o))
    for ins in (0, 1): p.surf(44, 2, lambda u, v: ruff(u, v, -.005 * ins), lambda u, v, q: rgbm(WHT, WHTD, .15 + .55 * (int(round(u * 44)) % 2 == 0)) if .3 < v < .8 or ins else rgb(WHT) * .95, MATTE, True, d=(0, 0, 1), sharp=.3, inside=bool(ins))
    return p


def pinocchioH():
    p = P("s_tl_pinocchioH"); mz = lambda x: .088 + 1.6 * abs(x) ** 1.8
    def hd(u, v):
        a = u * TAU; b = lerp(-.5 * PI + .22, .5 * PI, v); x, y, z = sin(a) * cos(b), cos(a) * cos(b), sin(b); q = Vector((x * .205, y * .192, .212 + z * .198)); q.x *= 1 + .05 * math.exp(-((q.z - .14) / .07) ** 2); fr = max(0, min(1, (q.y - .02) / .08)); n = Vector((x, y, z))
        d = -.016 * sum(math.exp(-(math.hypot(q.x - s * .094, q.z - .238) / .055) ** 4) for s in (-1, 1)) * fr + .012 * sum(math.exp(-(math.hypot(q.x - s * .125, q.z - .140) / .045) ** 2) for s in (-1, 1)) * fr + .014 * math.exp(-((q.x / .07) ** 2 + ((q.z - .045) / .035) ** 2)) * fr + .008 * math.exp(-((q.z - .29) / .02) ** 2) * fr * (abs(q.x) < .16); return q + n * d
    def hc(u, v, q): c = grain(q, .62); k = max(math.exp(-(math.hypot(q.x - s * .128, q.z - .140) / .036) ** 4) for s in (-1, 1)) * (q.y > .05); return lerp(c, rgb(0xb04a34), .75 * k)
    h = p.surf(56, 34, hd, hc, WOOD, True, c=(0, 0, .21)); on = Skin(h); turned(p, [(.052, -.045), (.043, -.02), (.040, .01), (.044, .045)], 12); p.ring(.047, .007, WOD, WOOD, 14, 5, T((0, 0, -.015)))
    for s, m in zip((-1, 1), NEYE):
        p.peep(m, (-s * .10, .0), 0x7a4a20, 0xa86c34, .60, .92, s * .06, pupil=.36, ir=.64, k=WOOD, seg=16); p.rope([m @ Vector((sin(a) * 1.14, .75 * cos(a) + .30, .78 * cos(a) + .02)) for a in (-1.35, -.8, 0, .8, 1.35)], [.001, .005, .006, .005, .001], 0x3a1e0c, WOOD, 5, 2)
        p.clay(lambda q: q.tube([(s * .046, .184, .312), (s * .082, .180, .333), (s * .122, .158, .330), (s * .148, .132, .312)], [.007, .0115, .0105, .004], 0, 0, 8), 0x3a2010, HAIR, 90, .005, 1)
        p.clay(lambda q: (q.ball(s * .206, -.005, .205, .020, .036, .046, seg=14),), wood, WOOD, 130, .008, 1, lambda co, no: -.007 * np.exp(-(((co[:, 1] - .005) / .018) ** 2 + ((co[:, 2] - .208) / .024) ** 2)) * (s * no[:, 0] > .3)); p.stud(on, (s * .186, .055, .100), .011, .008, 0x4a3018, METAL, 9)
        p.ribbon(on, [on.front(s * x, z)[0] for x, z in ((.080, .104), (.074, .070), (.062, .035), (.054, .018))], .0065, 0x3a1e0c, WOOD, .001, 3)   # the hinged jaw
    p.ribbon(on, [on.front(x, mz(x))[0] for x in [lerp(-.080, .080, i / 10) for i in range(11)]], [.003, .008, .009, .008, .003], 0x4a1c10, WOOD, .002, 1, soft=False); p.ribbon(on, [on.front(x, mz(x) - .014)[0] for x in (-.036, 0, .036)], [.001, .008, .001], 0x9a4a30, WOOD, .004, 3); c, no = on.front(-.045, .375); p.ring(.020, .004, WOD, WOOD, 14, 4, T(c) @ aim(no))
    # carved hair: gouge marks, a fringe
    H0, H1 = 0x3a2010, 0x6a3e1c; g = lambda co: np.arctan2(co[:, 0], co[:, 2] - .12 + .25 * co[:, 1]) * 15
    p.clay(lambda q: (q.ball(0, -.035, .262, .212, .190, .165, seg=24, rings=14), q.ball(0, -.075, .165, .180, .130, .130, seg=18)), lambda co, no: mix(rgb(H0)[None], rgb(H1)[None], ss(-.4, .9, np.sin(g(co))) * .8), HAIR, 760, .0115, 1, lambda co, no: .006 * np.sin(g(co)) - .06 * ss(.0, .05, co[:, 1] - .07) * ss(.36, .33, co[:, 2]))
    for i in range(8): a = lerp(-1.12, 1.12, i / 7); x = sin(a) * .188; y = cos(a) * .180; z = .310 + .010 * cos(a * 2) - .012 * (i % 2); p.strand([(x * .93, y * .93, .352), (x * 1.02, y * 1.02 + .004, .338), (x * 1.04 - .004, y * 1.04 + .004, z + .010), (x * 1.02 - .014, y * 1.03, z - .014)], .026, .012, H0, H1, (0, 0, .24), 2, prof=(.8, 1, .85, .08))
    for s in (-1, 1): [p.strand([(s * .176, .085 - i * .040, .345), (s * .206, .082 - i * .040, .27), (s * .207, .080 - i * .044, .205 + .018 * i), (s * .196, .092 - i * .044, .165 + .022 * i)], .023, .012, H0, H1, (0, 0, .24), 2, prof=(.8, 1, .9, .08)) for i in range(2)]
    # the cap: a crust of bread, scored by the baker, floured, tipped to one side
    PC = T((0, .005, .352)) @ rx(-.10) @ ry(.16)
    p.clay(lambda q: (q.ball(0, 0, .030, .222, .212, .052, seg=26, rings=12), q.tube([(0, 0, .03), (0, -.005, .13), (.012, -.015, .235), (.035, -.03, .32), (.068, -.045, .365)], [.195, .160, .112, .062, .028], 0, 0, 20)), lambda co, no: mix(mix(rgb(0xb87c30)[None] * (1 + .22 * fbm(co, 14))[:, None], rgb(0x74400f)[None], .75 * ss(.02, .30, fbm(co, 8, 3)) + .5 * ss(.25, .36, co[:, 2]) + .4 * ss(.03, .0, co[:, 2])), rgb(0xccb48a)[None], .75 * ss(.05, .32, fbm(co, 16, 9)) * ss(.05, .5, no[:, 2])), MATTE, 900, .013, 2, lambda co, no: .004 * fbm(co, 30)).data.transform(PC); br = Skin(p.parts[-1][0])
    for i in range(4): z = .085 + i * .062; w = .085 - i * .014; q = [br.near(PC @ Vector((x * w + .012 * i, .25, z + x * .034 - .010 * x * x)))[0] for x in (-1, -.5, 0, .5, 1)]; p.ribbon(br, q, [.004, .030, .036, .030, .004], 0xc8a068, MATTE, .003, 3); p.ribbon(br, [a + Vector((0, 0, .017)) for a in q], [.002, .010, .013, .010, .002], 0x6a340c, MATTE, .010, 3)
    for i in range(16): a = i * 2.4; c, no = br.near(PC @ Vector((sin(a) * .25, cos(a) * .25, .03 + (i % 5) * .035))); p.ball(*c, .0055, .008, .0035, 0xc8b080, MATTE, 5, 3, aim(no))
    return p


def pinocchioA():
    p = P("s_tl_pinocchioA"); s = p.surf(16, 8, lambda u, v: (lambda a, r, z: Vector((sin(a) * r, cos(a) * r, z)))(u * TAU, (.004, .042, .062, .066, .062, .060, .066, .076, .080)[int(round(v * 8))] * (1 + (.09 * (1 if int(round(u * 16)) % 2 else -1) if v > .85 else 0)), (.060, .050, .025, -.005, -.030, -.055, -.080, -.105, -.122)[int(round(v * 8))]), lambda u, v, q: rgbm(PAP, PAPD, .4 * (int(round(u * 16)) % 2) * v), MATTE, True, c=(0, 0, -.02), sharp=.6); on = Skin(s); flowers(p, on, [((.08, .0, -.02), .020), ((.0, .08, -.06), .020), ((.02, -.08, -.05), .020)])
    turned(p, [(1e-5, -.06), (.046, -.07), (.036, -.10), (.032, -.125), (.024, -.138)], 12); p.ball(0, 0, -.165, .036, .036, .036, 0xffffff, WOOD, 14, 9); o = p.parts[-1][0]; p.parts[-1] = (o, wood, WOOD); [p.ball(x * .035, 0, -.165, .008, .012, .012, 0x4a3018, METAL, 8, 4) for x in (-1, 1)]; return p


def pinocchioF():
    p = P("s_tl_pinocchioF"); turned(p, [(1e-5, -.018), (.030, -.022), (.034, -.034), (.026, -.045), (.030, -.075), (.033, -.10), (.025, -.135), (.028, -.142), (.020, -.150)], 13, None, .1); p.ring(.0275, .0045, WOD, WOOD, 12, 4, T((0, 0, -.046))); p.ball(0, 0, -.162, .023, .023, .023, WOL, WOOD, 11, 7); p.paw(T((0, 0, -.163)) @ rx(.05), wood, WOOD, .285, 400, 1.08); return p


def pinocchioL():
    p = P("s_tl_pinocchioL"); s = p.surf(16, 7, lambda u, v: (lambda a, r, z: Vector((sin(a) * r, cos(a) * r, z)))(u * TAU, (.070, .080, .083, .080, .080, .084, .090, .092)[int(round(v * 7))] * (1 + (.06 * (1 if int(round(u * 16)) % 2 else -1) if v > .8 else 0)), lerp(.035, -.135, v)), lambda u, v, q: rgbm(PAP, PAPD, .4 * (int(round(u * 16)) % 2) * v + .2), MATTE, True, sharp=.6); on = Skin(s); flowers(p, on, [((.09, .02, -.05), .022), ((.0, .09, -.09), .022), ((-.09, .02, -.06), .020), ((.02, -.09, -.06), .022)]); p.surf(8, 1, lambda u, v: Vector((sin(u * TAU), cos(u * TAU), 0)) * .082 + Vector((0, 0, -.133 + .04 * v)), 0x7a6c50, MATTE, True, inside=True)
    turned(p, [(1e-5, -.05), (.046, -.07), (.042, -.12), (.034, -.155), (.026, -.170)], 12); p.ball(0, 0, -.2, .042, .042, .042, 0xffffff, WOOD, 14, 9); p.parts[-1] = (p.parts[-1][0], wood, WOOD); [p.ball(x * .041, 0, -.2, .009, .014, .014, 0x4a3018, METAL, 8, 4) for x in (-1, 1)]; return p


def pinocchioS():
    p = P("s_tl_pinocchioS"); turned(p, [(1e-5, -.022), (.036, -.028), (.040, -.042), (.030, -.056), (.037, -.09), (.034, -.13), (.026, -.175), (.030, -.183), (.022, -.195)], 13, None, .2); p.ring(.0315, .005, WOD, WOOD, 12, 4, T((0, 0, -.058)))
    s = p.clay(lambda q: (q.ball(0, -.01, -.230, .056, .060, .046), q.ball(0, .075, -.238, .064, .090, .040, seg=16), q.tube([(0, 0, -.17), (0, .0, -.21)], [.048, .050], 0, 0, 12)), lambda co, no: mix(rgb(0x5a3a22)[None] * (1 + .25 * fbm(co, 14))[:, None], rgb(0x2a180c)[None], .8 * ss(.1, .9, np.sin(co[:, 0] * 150 + 5 * np.sin(co[:, 1] * 30)))), BARK, 520, .009, 1, lambda co, no: -.006 * ss(.2, .9, np.sin(co[:, 0] * 150 + 5 * np.sin(co[:, 1] * 30))) * ss(-.27, -.25, co[:, 2])); on = Skin(s)
    p.lathe([(.050, -.165), (.057, -.172), (.055, -.186), (.046, -.186)], 0x9a7a50, BARK, 12); o = [(sin(a) * .068, .045 + cos(a) * (.128 if cos(a) > 0 else .112)) for a in [i / 18 * TAU for i in range(18)]]; p.mesh([(x, y, z) for z in (-.280, -.264) for x, y in o], [tuple(range(18)), tuple(reversed(range(18, 36)))] + [(i, (i + 1) % 18, 18 + (i + 1) % 18, 18 + i) for i in range(18)], 0x8a6438, WOOD, None, True, .8, True)
    for i in range(3): y = .030 + i * .024; [p.ribbon(on, [(-d * .026, y, -.18), (0, y + .012, -.17), (d * .026, y + .024, -.18)], .0075, 0xa87a40, CLOTH, .007, 2) for d in (1, -1)]
    return p


def pinocchioE(): p = P("s_tl_pinocchioE"); p.lids(NEYE, tint(0xa86c34, .06, 20), 0x3a1e0c, WOOD, 1.20); return p


def pnose():   # 1 long towards +y (the game stretches it)
    p = P("s_tl_pnose"); pr = [(.039, -.02), (.037, .05), (.034, .15), (.036, .20), (.032, .24), (.031, .40), (.033, .45), (.030, .49), (.029, .65), (.031, .70), (.028, .74), (.028, .88), (.030, .93), (.026, .975), (.014, .995), (1e-5, 1.0)]; q = []
    for a, b in zip(pr, pr[1:]): n = max(1, int((b[1] - a[1]) / .03)); q += [(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)) for i in range(n)]
    p.lathe(q + [pr[-1]], lambda co, no: np.array([rgbm(WOL, WOD, .15 + .6 * abs(sin(math.atan2(c[0], c[2]) * 2 + 1.5 * nz(c[1] * 5, c[0] * 30))) ** 3 + .35 * any(abs(c[1] - k) < .02 for k in (.2, .45, .7, .93))) for c in co]), WOOD, 13, rx(-PI / 2)); p.ball(.024, .33, .014, .012, .035, .012, WOD, WOOD, 8, 5); p.ball(-.018, .60, .020, .010, .030, .010, WOD, WOOD, 8, 5); return p


def pleaf():   # what grows on a very long lie
    p = P("s_tl_pleaf"); p.rope([(0, 0, 0), (.01, .02, .05), (.0, .05, .10)], [.009, .007, .005], WOD, WOOD, 6, 3)
    for a, L, c in ((.7, .15, 0x4a8a34), (-.8, .12, 0x6a9a3c), (.0, .09, 0x86ac4a)):
        m = T((0, .045, .09)) @ ry(a) @ rx(-.35); w = lambda v: .034 * sin(PI * v ** .8) * L / .13
        for ins in (0, 1): p.surf(4, 7, lambda u, v: m @ Vector(((u * 2 - 1) * w(v), -.012 * (1 - abs(u * 2 - 1)) - .03 * v * v - .004 * ins, L * v)), lambda u, v, q: rgbm(c, 0xb8c878, .6 * (abs(u - .5) < .1)), LEAF, d=m.to_3x3() @ Vector((0, 1, 0)), inside=bool(ins))
    return p


def talemouth():   # an open mouth, 1 across (the game squeezes it to the shape of the word): a thin dark edge (no lipstick: toad and bear wear it too), dark inside, tongue, teeth
    p = P("s_tl_talemouth"); el = lambda r, y, n=18: [Vector((sin(a) * r, y, cos(a) * r)) for a in [i / n * TAU for i in range(n)]]
    p.surf(20, 6, lambda u, v: (lambda a, r, y: Vector((sin(a) * r, y, cos(a) * r)))(u * TAU, (.455, .470, .462, .440, .410, .350, .002)[int(round(v * 6))], (-.35, .10, .30, .36, .30, .14, .10)[int(round(v * 6))]), lambda u, v, q: (rgb(0x4a221c) if v < .55 else rgb(0x3a0e16) if v < .8 else rgb(0x260810)), WET, True, d=(0, 1, 0))
    p.ball(0, .20, -.20, .26, .16, .15, 0xb0485a, WET, 12, 7); p.surf(10, 2, lambda u, v: (lambda a: Vector((sin(a) * .385, .38 + .05 * cos(a), cos(a) * .385 * (1 - .0 * v) - .17 * v * (1 - .3 * abs(a)))))(lerp(-1.0, 1.0, u)), 0xc4bca8, WET, d=(0, 1, 0)); return p


SETS = dict(alice=[aliceB, aliceH, aliceA, aliceF, aliceL, aliceS, aliceE, aliceW0], toad=[toadB, toadH, toadA, toadF, toadL, toadE, toadW0], car=[toadcar, toadwheel], pooh=[poohB, poohH, poohA, poohF, poohL, poohE, poohW0, honeypot],
            holmes=[holmesB, holmesH, holmesA, holmesF(-1), holmesF(1), holmesL, holmesS, holmesE, holmesW0], pinocchio=[pinocchioB, pinocchioH, pinocchioA, pinocchioF, pinocchioL, pinocchioS, pinocchioE, pnose, pleaf, talemouth])
MOST = dict(aliceB=3500, aliceH=3800, aliceW0=1200, aliceA=520, aliceF=430, aliceL=200, aliceS=760, toadB=3200, toadH=3800, toadA=360, toadF=700, toadL=780, toadW0=640, honeypot=1300, poohW0=460,
            holmesB=3300, holmesH=3700, holmesW0=2300, holmesA=300, holmesS=700, pinocchioB=2100, pinocchioH=4000, pinocchioA=480, pinocchioF=600, pinocchioL=520, pinocchioS=680, pnose=280, pleaf=240, talemouth=300, toadcar=5200, toadwheel=800)
MOST = {"s_tl_" + k: v for k, v in list(MOST.items()) + [("holmesF-1", 620), ("holmesF1", 1050)] + [(w + "E", 260) for w in RIG]}


def thin(o, most, keep=None):
    """As slim, but the corners in `keep` stay (cloth whose pattern is painted on them, P.hold): the small things pay for it."""
    n = tris(o)
    if n <= most: return
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = most / n
    if keep: g = o.vertex_groups.new(name="keep"); g.add(keep, 1, "REPLACE"); m.vertex_group = "keep"; m.invert_vertex_group = True; m.vertex_group_factor = 1000
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d"); print("THIN", o.name, n, "->", tris(o))


def stand(w, o, shut=False, ar=(.5, .16, .9), al=(.12, .14, .25), step=.0):
    """[(object, matrix)] of somebody: arms (forward, out, elbow)."""
    if w == "car": return [(o["s_tl_toadcar"], I4)] + [(o["s_tl_toadwheel"], T((s * .5, y, .335)) @ D(s, 1, 1)) for s in (-1, 1) for y in (.78, -.72)]
    r = RIG[w]; g = lambda n: o["s_tl_" + w + n]; H = T((0, 0, r["h"])); N = H @ T((0, 0, r["n"])); out = [(g("B"), H), (g("H"), N)]
    for s, a in ((1, ar), (-1, al)):
        m = H @ T((s * r["s"][0], 0, r["s"][1])) @ ry(-s * a[1]) @ rx(a[0]); X = D(s, 1, 1); f = m @ T((0, 0, r["e"])) @ rx(a[2]); out.append((g("A"), m @ X)); out.append((g("F1"), f) if w == "holmes" and s > 0 else (g("F-1"), f) if w == "holmes" else (g("F"), f @ X))
        l = H @ T((s * r["l"], 0, 0)) @ rx(s * step); out.append((g("L"), l @ X))
        if "kn" in r: out.append((g("S"), l @ T((0, 0, r["kn"])) @ rx(-max(0, -s * step)) @ X))
        if w == "pooh" and s < 0: out.append((o["s_tl_honeypot"], f @ T((.10, .10, -.12)) @ rx(-a[0] - a[2]) @ T((0, .02, -.14)) @ D(.62)))
    for i, (b, q) in enumerate(r.get("sw", [])): out.append((g("W%d" % i), (N if b == "H" else H) @ T(q)))
    if w == "pinocchio": out.append((o["s_tl_pnose"], N @ T((0, .185, .185)) @ D(1, .27, 1)))
    if shut: out.append((g("E"), N))
    return out


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]: random.seed(7); objs.append(f().join())
    bake(objs, {o.name: .30 if "car" in o.name else .10 for o in objs}, low=.45)
    for o in objs:
        if o.name in MOST: thin(o, MOST[o.name], KEEP.get(o.name))
    if not want: write(OUT, objs)
    else: [print("PIECE", o.name, tris(o)) for o in objs]
    o = {q.name: q for q in objs}
    for k in want or SETS:
        s = stand(k, o); print("FIGURE", k, sum(tris(q) for q, _ in s), "triangles as drawn")
        if shots:
            os.makedirs(shots, exist_ok=True); r = RIG.get(k); H, W, M = (2.0, 2.9, .75) if not r else (r["h"] + r["n"] + .62, 1.25, (r["h"] + r["n"] + .5) / 2)
            sheet(os.path.join(shots, k + ".png"), s, (0, 40, 90, 180) if r else (25, 90, 180), H, W, M, 560 if r else 800)
            if r: sheet(os.path.join(shots, k + "-face.png"), s, (0, 40), .72, .80, r["h"] + r["n"] + .2, 760); sheet(os.path.join(shots, k + "-shut.png"), stand(k, o, True, (1.2, .3, 1.0), (.3, .2, .9), .45), (0, -60), H, W, M, 620)


if __name__ == "__main__": main()
