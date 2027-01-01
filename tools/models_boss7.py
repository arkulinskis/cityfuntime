"""Four of the bosses who come out of the rubble, sculpted (2027-01-01, docs/dev/boss-models.md): the Editor in Grief, the Couch Potentate, the
Deep Friar, the Game Ogre, and all they throw.

    python -I tools/slots.py blender tools/models_boss7.py -- [editor couch friar ogre news sofa fryer arcade] [--shots DIR]
        no names = all of them, writes theme/assets/mod-boss7.glb; names = only those, nothing written; --shots = sheets, quickly

A piece s_rb_<n> takes the place of K.shape('rb_<n>') in theme/assets/cft-rubble.js: same origin, size and front (+y here = the game's -z).
Limbs hang from their joint at 0; the soles stand on the ground (hip height below it). A head (<boss>head), its closed eyelids (<boss>lids) and
its open, talking mouth (<boss>mouth) turn round the neck (PIV): they are sculpted in the body's measures and moved there at the end.
The Ogre's glowing screen (y = .672), the glow of the television (y = .42) and the Editor's open newspaper are meshes of their own in the code:
what is behind them here stays behind them. The game's light is strong: white here is 0xc9c4b8, not 0xffffff.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss3_kit import *
import models_boss4 as M4

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "theme", "assets", "mod-boss7.glb")
WHITE, SNOW, INK, GOLD, GOLD2, STEEL = 0xc9c4b8, 0xdedad0, 0x1d1a2c, 0xe0a126, 0xa86f14, 0x9aa3ad
F0 = (0, -1, 0)
PIV = dict(editor=2.5, couch=2.3, friar=2.5, ogre=2.75)   # height of the neck


class S(B):
    """The pen with a knob: fine = how much smoother than the numbers in the code (bosses are seen from close by)."""
    def __init__(self, name, fine=1.0): super().__init__("s_rb_" + name); self.fine = fine
    def _s(self, n): return n if n < 7 else int(round(n * self.fine))
    def clay(self, fn, col, k, tris, vox=.04, smooth=4, *a, **kw): f = self.fine; return super().clay(fn, col, k, int(tris * f ** 2), vox / f ** .8, smooth + (1 if f > 1.2 else 0), *a, **kw)
    def lathe(self, prof, col, k, seg=20, *a, **kw): return super().lathe(prof, col, k, self._s(seg), *a, **kw)
    def tube(self, pts, r, col, k, seg=6):
        """As Prop.tube, its frame carried along (no pinch where the bar turns upright)."""
        seg = seg if seg < 5 else int(round(seg * self.fine)); P = [Vector(a) for a in pts]; n = len(P); vs = []; u = None
        for i, c in enumerate(P):
            d = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); u = (u - d * u.dot(d)).normalized() if u is not None else (Vector((0, 0, 1)).cross(d) if abs(d.z) < .9 else Vector((0, 1, 0)).cross(d)).normalized(); w = d.cross(u); q = r[i] if isinstance(r, (list, tuple)) else r
            vs += [c + u * math.cos(j / seg * TAU) * q + w * math.sin(j / seg * TAU) * q for j in range(seg)]
        return self.mesh(vs, [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)] + [tuple(reversed(range(seg))), tuple((n - 1) * seg + j for j in range(seg))], col, k)
    def patch(self, on, pts, *a, **kw):
        """Corners cut round before it is pressed onto the skin."""
        P = [Vector(q) for q in pts]
        if len(P) < 17:
            for c in (.16, .25): P = [q for i in range(len(P)) for q in (P[i].lerp(P[(i + 1) % len(P)], c), P[i].lerp(P[(i + 1) % len(P)], 1 - c))]
        return super().patch(on, P, *a, **kw)
    def ring(self, R0, r, col, k, seg=18, ts=5, *a, **kw): return super().ring(R0, r, col, k, self._s(seg), ts if ts < 5 else int(round(ts * self.fine)), *a, **kw)
    def cloth(self, nx, ny, *a, **kw): return super().cloth(int(round(nx * self.fine)), int(round(ny * self.fine)), *a, **kw)


def mottle(c, amp=.1, s=3, dark=None, z0=0, z1=1):
    """One colour, uneven; darker (or another colour) from z1 down to z0."""
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .8) if dark is not None else q
    return f


def under(c, c2, amp=.08, s=4, f=.6):
    """Lit from above: c on top, c2 on what looks down."""
    return lambda co, no: mix(rgb(c)[None] * (1 + amp * fbm(co, s))[:, None], rgb(c2)[None], ss(.25, -.8, no[:, 2]) * f)


def folds(f, amp, seed=0, lean=1.2):
    """Creases in cloth: soft ridges that wander, run together and fade out."""
    def g(co, no=None):
        n = fbm(co, 2.1, seed); a = np.arctan2(co[:, 0], co[:, 1]); s = np.sin(co[:, 2] * f + 6 * n + lean * np.sin(a + seed)); return amp * ((1 - np.abs(s)) ** 1.6 * 1.9 - .5) * (.25 + .75 * ss(-.22, .22, fbm(co, 1.6, seed + 5)))
    return g


def rd(prof, n=2):
    """A profile with its corners rounded off."""
    for _ in range(n): prof = [prof[0]] + [q for a, b in zip(prof, prof[1:]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))] + [prof[-1]]
    return prof


def splat(p, on, x, z, r, col, seed=0, back=1, off=.007, k=WET):
    """A wet spot with arms and a few drops flung out."""
    a0 = seed * 1.7; n = 22; q = [(x + math.cos(a) * r * w, z + math.sin(a) * r * w) for a, w in [(i / n * TAU, 1 + .20 * math.sin(3 * i / n * TAU + a0) + .13 * math.sin(5 * i / n * TAU - a0 * 2) + .07 * math.sin(8 * i / n * TAU + a0)) for i in range(n)]]
    p.patch(on, [on.front(a, b, back)[0] for a, b in q], col, k, off, (0, -back, 0), rings=(1, .6), lift=.0, puff=.006)
    for i in range(3): a = a0 + i * 2.2; c = on.front(x + math.cos(a) * r * 1.45, z + math.sin(a) * r * 1.45, back)[0]; p.ball(*c, r * .15, .008, r * .15, col, k, 8, 5)


def decal(p, on, pts, col, k, off=.02, back=1):
    """A flat cut-out of any outline (x, z), laid on a nearly flat skin."""
    o = p.poly(pts, .016, I4, col, k)
    for v in o.data.vertices: v.co.y = on.front(v.co.x, v.co.z, back)[0].y + back * (off if (v.co.y > 0) == (back > 0) else -.004)
    if back < 0: o.data.flip_normals(); o.data.update(); p._face(o, on)
    return o


def rough(a, s): return lambda co, no: a * np.array([noise.noise(Vector(c * s)) for c in co])


# ------------------------------------------------------------------ small tools
def rbox(p, sx, sy, sz, m, col, k, r=.04, seg=2, skip=()):
    """A block with round edges; its flat sides stay flat. skip = sides nobody sees: '+x' '-z' ..."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, .49 * min(sx, sy, sz)), segments=seg, profile=.5, affect="EDGES")
    bm.normal_update()
    for f in bm.faces: f.smooth = max(abs(a) for a in f.normal) < .999
    if skip: bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(f.normal["xyz".index(s[1])] * (1 if s[0] == "+" else -1) > .999 for s in skip)], context="FACES")
    me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free(); fl = [f.use_smooth for f in me.polygons]; o = p.obj(me, col, k, True, 0, m)
    for f, s in zip(o.data.polygons, fl): f.use_smooth = s
    return o


def loop(p, pts, r, col, k, seg=5):
    """A closed bar."""
    pts = [Vector(a) for a in pts]; n = len(pts); vs = []; seg = seg if seg < 5 else int(round(seg * p.fine))
    nn = sum(((pts[i] - pts[0]).cross(pts[(i + 1) % n] - pts[0]) for i in range(n)), Vector()).normalized()
    for i in range(n):
        t = (pts[(i + 1) % n] - pts[i - 1]).normalized(); s = t.cross(nn).normalized(); u = s.cross(t)
        vs += [pts[i] + s * math.cos(j / seg * TAU) * r + u * math.sin(j / seg * TAU) * r for j in range(seg)]
    return p.mesh(vs, [(i * seg + j, (i + 1) % n * seg + j, (i + 1) % n * seg + (j + 1) % seg, i * seg + (j + 1) % seg) for i in range(n) for j in range(seg)], col, k, None, True, None, True)


def twist(p, pts, R0, r, col, col2, k=CLOTH, turns=8, n=48, closed=False, seg=4):
    """A rope of two strands."""
    q = [Vector(a) for a in pts]; L = [0]
    for i in range(1, len(q)): L.append(L[-1] + (q[i] - q[i - 1]).length)
    def at(s):
        j = next((j for j in range(1, len(L)) if L[j] >= s - 1e-6), len(L) - 1); return q[j - 1].lerp(q[j], (s - L[j - 1]) / max(1e-9, L[j] - L[j - 1])), (q[j] - q[j - 1]).normalized()
    for w, c in ((0, col), (PI, col2)):
        out = []
        for i in range(n + (0 if closed else 1)):
            f = i / n; a, t = at(f * L[-1]); u = Vector((0, 0, 1)); u = (u - t * u.dot(t)).normalized() if abs(t.z) < .9 else (Vector((1, 0, 0)) - t * t.x).normalized(); v = t.cross(u); b = f * turns * TAU + w; out.append(a + u * math.cos(b) * R0 + v * math.sin(b) * R0)
        if closed: loop(p, out, r, c, k, seg)
        else: p.tube(out, r, c, k, seg)


def print_(p, on, s, size, x, z, col, k=PLASTIC, off=.012, back=1, rot=0, res=1):
    """Letters that lie on a skin; back = -1: on its other side."""
    t = p.text(s, size, T((x, 0, z)) @ (rz(PI) if back < 0 else I4) @ ry(rot), col, k, 0, res); bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for _ in range(4):   # big triangles would sink into a round skin
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); e = [q for q in bm.edges if q.calc_length() > max(.07, size * .34)]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(t.data); bm.free()
    for v in t.data.vertices: c, n = on.front(v.co.x, v.co.z, back); v.co = c + Vector((0, back * off, 0))
    return t


def sheet_on(p, on, nx, nz, half, z0, z1, col, k=CLOTH, off=.03, thick=.02, low=None, wave=.0, back=1, x0=0):
    """A cloth that hangs on the front of a skin from z1 down to z0; below `low` it falls freely."""
    def f(u, v):
        z = z1 + (z0 - z1) * v; x = (u * 2 - 1) * half(z); c, _ = on.front(x0 + x, max(z, low) if low else z, back); fr = max(0, (low - z) / (low - z0)) if low and z < low else 0
        return (x0 + x * (1 + .06 * fr), c.y + back * (off + fr * .03 + wave * (.25 + fr) * math.sin(u * 15 + 1)), z)
    o = p.cloth(nx, nz, f, col, k, thick); return o, f


def mouth(p, on, x, z, w, h, bend, lip, lipr=.02, teeth=0, low=0, tongue=0xc8505a, off=.012, lipk=SKIN, n=24, tk=0xd8d2c0):
    """An open mouth on a face: bend > 0 = a smile, < 0 = misery."""
    q = [(x + w * math.cos(a), z + h * math.sin(a) + bend * math.cos(a) ** 2) for a in [i / n * TAU for i in range(n)]]; P = [on.front(a, b)[0] for a, b in q]
    p.patch(on, P, lambda co, no: mix(rgb(0x1c060c)[None], rgb(0x5a1822)[None], ss(.3, 1.0, np.hypot((co[:, 0] - x) / w, (co[:, 2] - z - bend * ((co[:, 0] - x) / w) ** 2) / h))), WET, off, F0, rings=(1, .75, .5, .25), lift=.0); y = lambda a, b: on.front(a, b)[0].y
    if tongue: tx = p.ball(x, y(x, z - h * .5) + off * .8, z - h * .46, w * .50, .030, h * .44, tongue, WET, 14, 8); p.tube([(x, y(x, z - h * b) + off + .027, z - h * b) for b in (.14, .30, .48)], [.004, .007, .004], 0x9a3040, WET, 4)
    for cnt, sg in ((teeth, 1), (low, -1)):
        for i in range(cnt):
            u = ((i + .5) / cnt * 2 - 1) * .78; a = x + u * w; b = z + sg * h * math.sqrt(1 - u * u) * .80 + bend * u * u; t = w * .78 / cnt; rbox(p, t * 1.9, .040, h * .46, T((a, y(a, b) + off + .006, b)) @ rz(-u * .5), tk, WET, min(t * .7, h * .18, .018), 2)
    loop(p, [c + Vector((0, off * .5, 0)) for c in P], lipr, lip, lipk, 7)


def lips(p, on, pts, r, lip, wob=0, k=SKIN):
    """A closed mouth: a dark line between two lips."""
    q = smooth([on.front(x, z)[0] + Vector((0, .006, 0)) for x, z in pts], 3); n = len(q) - 1; f = lambda i: math.sin(PI * (.06 + .88 * i / n)) ** .6
    for s, e in ((1, .85), (-1, 1.15)): p.tube([a + Vector((0, 0, s * r * .75 * f(i) + wob * math.sin(i * 1.7))) for i, a in enumerate(q)], [r * e * f(i) for i in range(n + 1)], lip, k, 8)
    p.tube([a + Vector((0, r * .72, wob * math.sin(i * 1.7))) for i, a in enumerate(q)], [r * .30 * f(i) for i in range(n + 1)], 0x42141a, MATTE, 5)


def eyes(p, k, **kw):
    """Both eyes of a boss; what differs left and right is a function of the side."""
    for s in (-1, 1): p.eye(EYE[k][0](s), **{n: (v(s) if callable(v) else v) for n, v in kw.items()})


def lids(k, col, col2, lash=0x3a2018):
    """Closed upper eyelids, just in front of the open eyes: a dome with a fold and lashes."""
    def f():
        p = S(k + "lids", FINE)
        for s in (-1, 1):
            keep = p.M; p.M = keep @ EYE[k][0](s); w = p.M.inverted(); p.cap_(1.72, 1.20, (0, 1, 0), lambda co, no, w=w: mix(rgb(col)[None], rgb(col2)[None], ss(.1, .9, np.abs(np.array([(w @ Vector(c)).z for c in co]) + .0)) * .55), SKIN, 22, 9)
            at = lambda a, e: Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))) * 1.215
            p.tube([at(a, -.46 + .16 * a * a) for a in [(-1.25 + i / 14 * 2.5) for i in range(15)]], [.02] + [.055] * 13 + [.02], lash, HAIR, 6); p.tube([at(a, .48 - .18 * a * a) for a in [(-1.1 + i / 10 * 2.2) for i in range(11)]], [.01] + [.032] * 9 + [.01], col2, SKIN, 5)
            for i in range(4): a = s * (.35 + i * .27); b = at(a, -.46 + .16 * a * a); p.tube([b, b * 1.10 + Vector((s * .05, 0, -.10)), b * 1.17 + Vector((s * .13, 0, -.13))], [.035, .026, .004], lash, HAIR, 4)
            p.M = keep
        return p
    return f


def talk(k, *a, **kw):
    """The open mouth of a speaking boss, in front of his closed one: laid on the same head."""
    def f(): q = S("tmp"); on = Skin(HEAD[k](q)); [bpy.data.objects.remove(o) for o, _, _ in q.parts]; p = S(k + "mouth", 1.3); mouth(p, on, *a, **kw); return p
    return f


def drops(p, on, x, z, L, w, col, s=1, off=.016, k=WET):
    """A tear that runs over the skin and ends in a fat drop."""
    P = [(x, z), (x + s * .012, z - L * .35), (x - s * .006, z - L * .7), (x + s * .004, z - L)]; p.ribbon(on, [on.front(a, b)[0] for a, b in P], [w, w * .55, w * .5, w * .8], col, k, off, 3, False, .003)
    c, no = on.front(P[-1][0], P[-1][1]); p.ball(c.x, c.y + .012, c.z - w * .3, w * .62, w * .5, w * .95, col, k, 10, 7)


def pages(p, W, D_, H, n, m, seed=0, cols=(0xc9c2b0, 0xa9a290), r=.03, jit=.03, seg=2):
    """A pile of folded newspapers, H high."""
    rd = random.Random(seed); h = H / n
    for i in range(n):
        a = m @ T((rd.uniform(-jit, jit), rd.uniform(-jit, jit), h * (i + .5))) @ rz(rd.uniform(-jit, jit) * 1.2); rbox(p, W, D_, h * .96, a, mottle(cols[i % 2], .08, 4), MATTE, min(r, h * .45), seg, () if i in (0, n - 1) else ("+z", "-z"))
        p.tube([a @ Vector((-W / 2 + .02, D_ / 2 - h * .3, 0)), a @ Vector((W / 2 - .02, D_ / 2 - h * .3, 0))], h * .5, mottle(cols[i % 2], .08, 4), MATTE, 8)


def qd(p, f, x0, x1, z0, z1, col, k=MATTE, n=1, side=1):
    """A printed bar on a sheet; f(x, z) -> point."""
    q = [f(x0 + (x1 - x0) * i / n, z) for z in (z0, z1) for i in range(n + 1)]; o = p.mesh(q, [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], col, k); p._out(o, (0, side, 0)); return o


def sole(p, z0, n, half, y, L0, L1, h, col):
    """A shoe's sole with a round edge: half = its half width, y = its middle, L0 behind and L1 in front."""
    n = int(n * 1.4); P = [(math.cos(a) * half * (1.05 if math.sin(a) > 0 else .9), (L1 if math.sin(a) > 0 else L0) * math.sin(a)) for a in [i / n * TAU for i in range(n)]]
    R_ = ((.94, 0), (1, .22), (1, .78), (.94, 1)); return p.mesh([(x * q, y + b * q, z0 + h * t) for q, t in R_ for x, b in P], [tuple(reversed(range(n))), tuple(range(3 * n, 4 * n))] + [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(3) for i in range(n)], col, PLASTIC, None, True, .8)


def sleeve(p, c, r0, r1, L, k=CLOTH, bend=.03, amp=.014, n=420, col=None, vox=.028):
    """A sleeve from the shoulder at 0 down to -L, with a round top and folds at the elbow."""
    def f(q): q.ball(0, 0, 0, r0 * 1.04, r0 * 1.04, r0 * 1.0, seg=20, rings=12); q.tube([(0, 0, 0), (0, -.01, -L * .28), (0, -.015, -L * .5), (0, bend * .5, -L * .78), (0, bend, -L)], [r0, r0 * .94, r1 * 1.08, r1, r1 * 1.04], 0, 0, 18)
    fo = folds(5.2 / L, amp * 1.25, r0 * 9); crease = lambda co, no: fo(co) * (.35 + .65 * ss(-L * .18, -L * .42, co[:, 2])) * ss(.0, -L * .12, co[:, 2])
    return Skin(p.clay(f, col or mottle(c, .12, 4), k, n, vox, 1, crease))


def nails(p, m, s, size, col):
    """Nails for an open hand of K.hand."""
    keep = p.M; p.M = keep @ m @ D(size)
    for i in range(4): a = .42 - i * .27; y = .115 - i * .23 / 3; p.ball(s * .012, y + math.sin(a) * .172, -.418 + abs(i - 1.3) * .03, .024, .020, .030, col, WET, 8, 5, rx(a * .8))
    p.M = keep


FINE = 1.42
EYE = dict(editor=(lambda s: T((s * .158, .285, 3.00)) @ rz(-s * .16) @ D(.135, .125, .145),), couch=(lambda s: T((s * .175, .30, 2.825)) @ rz(-s * .20) @ D(.135, .12, .135),),
           friar=(lambda s: T((s * .185, .345, 3.075)) @ rz(-s * .18) @ D(.13, .12, .14),), ogre=(lambda s: T((s * .225, .415, 3.325)) @ rz(-s * .16) @ D(.145, .13, .135),))

# ================================================================== the Editor in Grief
SKE, SKE2, SHIRT, APR, TROU, INKB = 0xd8a880, 0xb8805f, 0xc4beae, 0x56689a, 0x4a4560, 0x1a2150


def editor():
    p = S("editor", FINE)
    def f(q):
        q.tube([(0, .0, 1.05), (0, .03, 1.35), (0, .05, 1.58), (0, .0, 1.92), (0, -.05, 2.2), (0, -.05, 2.42)], [.50, .55, .555, .47, .40, .24], 0, 0, 28)
        for s in (-1, 1): q.ball(s * .51, -.03, 2.235, .158, .165, .155, seg=16); q.tube([(0, -.05, 2.3), (s * .48, -.04, 2.24)], [.17, .15], 0, 0, 14)
    f1, f2 = folds(7, .026, 2, 2.5), folds(3, .020, 4, 7); fold = lambda co, no: f1(co) * ss(2.25, 2.05, co[:, 2]) * ss(1.2, 1.4, co[:, 2]) + f2(co) * ss(2.2, 1.9, co[:, 2])
    sh = p.clay(f, under(SHIRT, 0x9a93a0), CLOTH, 1300, .036, 2, fold); on = Skin(sh)
    p.clay(lambda q: [q.ball(0, .01, 1.16, .565, .535, .25, seg=24, rings=14), q.tube([(0, .01, 1.12), (0, .02, 1.36)], [.55, .57], 0, 0, 24)], mottle(TROU, .14, 4), CLOTH, 480, .04, 2)
    # the apron: bib, skirt, a pocket with the last edition in it
    half = lambda z: .27 + .21 * float(ss(1.95, 1.62, z)); base = Skin(sh, p.parts[-1][0])
    ap, af = sheet_on(p, base, 14, 15, half, .78, 2.10, lambda co, no: mix(rgb(APR)[None] * (1 + .12 * fbm(co, 4))[:, None], rgb(0x3a4870)[None], ss(1.2, .78, co[:, 2]) * .6), CLOTH, .035, .022, 1.18, .022); ao = Skin(ap, sh)
    for s in (0, 1): p.tube([Vector(af(s, i / 16)) + Vector((0, .008, 0)) for i in range(17)], .013, 0x8a98c4, CLOTH, 5)
    for v in (0, 1): p.tube([Vector(af(i / 16, v)) + Vector((0, .008, 0)) for i in range(17)], .016, 0x8a98c4, CLOTH, 5)
    for s in (-1, 1): p.ribbon(on, [(s * .25, .35, 2.10), (s * .25, .18, 2.27), (s * .22, -.05, 2.42), (s * .12, -.3, 2.36), (0, -.4, 2.28)], .05, 0x8a98c4, CLOTH, .018, 4, True)
    ws = [on.round(a, 1.60)[0] for a in [.95 + i / 26 * (TAU - 1.9) for i in range(27)]]; p.ribbon(on, ws, .055, 0x8a98c4, CLOTH, .02, 1, True, soft=False)
    b, _ = on.round(PI, 1.60)
    for s in (-1, 1): loop(p, [b + Vector((s * (.02 + .24 * math.sin(a) ** 2), -.05 - .03 * math.sin(a), .13 * math.sin(a * 2) * .7 + .05 * math.sin(a))) for a in [i / 14 * PI for i in range(14)]], .020, 0x8a98c4, CLOTH, 5); p.tube(smooth([b + Vector((0, -.04, 0)), b + Vector((s * .07, -.07, -.18)), b + Vector((s * .12, -.03, -.40))], 4), .024, 0x8a98c4, CLOTH, 5)
    p.ball(b.x, b.y - .045, b.z, .05, .045, .045, 0x7684b0, CLOTH, 10, 7)
    P = lambda l, o=.0: [ao.front(x, z)[0] for x, z in l]
    m = T((.17, ao.front(.17, 1.32)[0].y + .05, 1.36)) @ ry(.16) @ rx(.06); rbox(p, .26, .05, .44, m, mottle(WHITE, .06, 5), MATTE, .02); p.text("SOB", .115, m @ T((0, .028, .145)), INK, MATTE); [p.box(.20, .004, .014, *(m @ Vector((0, .027, .07 - i * .035))), 0x77728a, MATTE, 0, ry(.16)) for i in range(2)]
    p.patch(ao, P([(-.02, 1.33), (.17, 1.335), (.36, 1.33), (.36, 1.22), (.355, 1.12), (.32, 1.06), (.17, 1.055), (.02, 1.06), (-.015, 1.12), (-.02, 1.22)]), 0x4a5a88, CLOTH, .075, F0); q = P([(-.02, 1.33), (.10, 1.335), (.24, 1.335), (.36, 1.33)]); p.tube([a + Vector((0, .07, 0)) for a in q], .016, 0x8a98c4, CLOTH, 5)
    def hank(u, v): a = (u - .5) * 2.2; c = ao.front(-.20, 1.30)[0]; return c + Vector((math.sin(a) * (.05 + .13 * v), .05 + .02 * math.cos(a * 5) * v, .05 - .30 * v + .05 * math.cos(a * 3) * v))
    p.cloth(12, 5, hank, lambda co, no: mix(rgb(SNOW)[None], rgb(INKB)[None], ss(.0, .25, fbm(co, 8)) * .75), CLOTH, .015)
    p.tube([a + Vector((0, .05, 0)) for a in P([(-.32, 1.33), (-.20, 1.335), (-.08, 1.33)])], .018, 0x8a98c4, CLOTH, 5)
    # ink: spots, and the print of a hand that was wiped here
    for i, (x, z, r) in enumerate(((.17, 1.72, .065), (-.35, 1.58, .06), (.40, 1.47, .05), (-.05, .96, .085), (.32, .92, .05), (-.38, 1.02, .05))): splat(p, ao, x, z, r, 0x10142e, i)
    hx, hz = -.10, 1.86; p.patch(ao, [ao.front(hx + math.cos(i / 20 * TAU) * .058, hz + math.sin(i / 20 * TAU) * .066)[0] for i in range(20)], 0x10142e, WET, .007, F0, rings=(1, .6), lift=.0)
    for i in range(5): a = -.9 + i * .42 + (.0 if i < 4 else .35); p.ribbon(ao, [ao.front(hx + math.sin(a) * r, hz + math.cos(a) * r)[0] for r in (.075, .11, .145 - .025 * abs(i - 1.5))], [.030, .036, .016], 0x10142e, WET, .010, 3)
    # collar, and a tie nobody has tightened since the last edition
    for s in (-1, 1): p.patch(on, [on.front(s * x, z)[0] for x, z in ((.03, 2.35), (.10, 2.42), (.18, 2.41), (.24, 2.38), (.27, 2.26), (.16, 2.20))], SNOW, CLOTH, .05, F0)
    p.ribbon(on, [(math.sin(a) * .22, -.05 + math.cos(a) * .22, 2.42) for a in [1.0 + i * .43 for i in range(11)]], .09, SNOW, CLOTH, .045, 2, True)
    tie = Skin(sh, ap); K_ = tie.front(.02, 2.25)[0]; p.clay(lambda q: q.ball(K_.x, K_.y + .05, 2.25, .068, .05, .075, seg=14), 0x5a3cc8, PAINT, 90, .02, 1)
    p.patch(tie, [tie.front(x, z)[0] for x, z in ((0, 2.21), (.05, 2.21), (.10, 2.09), (.14, 1.98), (.20, 1.84), (.11, 1.74), (.04, 1.84), (.03, 2.0), (.01, 2.1))], 0x5a3cc8, PAINT, .045, F0, puff=.012); ts = Skin(p.parts[-1][0])
    for a, b in (((.05, 2.08), (.12, 2.02)), ((.05, 1.95), (.16, 1.88))): p.ribbon(ts, [(a[0], .6, a[1]), (b[0], .6, b[1])], .03, 0xe0b040, PAINT, .008, 2)
    return p


def editorskull(p):
    def head(q):
        q.tube([(0, -.05, 2.33), (0, -.02, 2.62)], [.155, .16], 0, 0, 16); q.ball(0, -.03, 3.10, .375, .375, .345, seg=24, rings=14); q.ball(0, .05, 2.80, .30, .30, .26, seg=20, rings=12); q.ball(0, .17, 2.62, .17, .15, .12, seg=16)
        for s in (-1, 1): q.ball(s * .20, .19, 2.76, .125, .125, .145, seg=14); q.ball(s * .385, -.03, 2.99, .05, .09, .125, seg=12); q.tube([(s * .04, .33, 3.20), (s * .15, .32, 3.17), (s * .29, .20, 3.10)], [.05, .055, .04], 0, 0, 10)
    def sk(co, no):
        c = mix(rgb(SKE)[None] * (1 + .07 * fbm(co, 4))[:, None], rgb(SKE2)[None], ss(.1, -.9, no[:, 2]) * .5); r = np.hypot((np.abs(co[:, 0]) - .22) / .14, (co[:, 2] - 2.78) / .12); return mix(c, rgb(0xc86a58)[None], .55 * ss(1.1, .3, r) * (co[:, 1] > .1))
    return p.clay(head, sk, SKIN, 1300, .026, 2, lambda co, no: -.016 * ss(.02, 0, np.abs(co[:, 2] - 2.70 + .5 * np.abs(np.abs(co[:, 0]) - .20))) * (co[:, 1] > .1) * (np.abs(co[:, 0]) > .12) - .007 * ss(.012, 0, np.abs(((co[:, 2] - 3.22) * 14) % 1 - .5) / 14) * ss(3.19, 3.23, co[:, 2]) * (co[:, 1] > .2))


def editorhead():
    """Long, tired, soaked."""
    p = S("editorhead", FINE); on = Skin(editorskull(p))
    p.clay(lambda q: [q.tube([(0, .33, 3.05), (0, .44, 2.95), (0, .49, 2.87)], [.05, .065, .09], 0, 0, 12), q.ball(0, .50, 2.845, .115, .105, .095, seg=14)] + [q.ball(s * .085, .44, 2.83, .05, .06, .045) for s in (-1, 1)], lambda co, no: mix(rgb(SKE)[None], rgb(0xd0483c)[None], ss(3.0, 2.86, co[:, 2]) * .9), SKIN, 260, .019, 2)
    eyes(p, "editor", look=lambda s: (s * .05, .28), white=0xe2d2c8, iris=0x6a8a98, lid=0xb98468, lidk=SKIN, up=.52, low=.62, slant=lambda s: s * .40, seg=18)
    for s in (-1, 1):
        p.tube(smooth([on.front(s * x, z)[0] + Vector((0, -.004, 0)) for x, z in ((.06, 2.84), (.15, 2.815), (.25, 2.845))], 4), [.004, .010, .014, .017, .018, .017, .014, .010, .004], 0xb87f6c, SKIN, 8)   # a bag for the whole night shift
        p.clay(lambda q: q.tube([(s * .055, .40, 3.27), (s * .14, .395, 3.215), (s * .27, .30, 3.13), (s * .345, .21, 3.06)], [.030, .046, .040, .014], 0, 0, 10), mottle(0x77718c, .2, 12), HAIR, 170, .018, 1, lambda co, no: .005 * np.sin(co[:, 0] * 70 + co[:, 2] * 70))
        drops(p, on, s * .13, 2.90, .27 + .04 * s, .085, INKB, s); drops(p, on, s * .25, 2.90, .17 - .04 * s, .065, INKB, -s)
        p.ribbon(on, [on.front(s * .17, 2.86)[0], on.front(s * .30, 2.84)[0]], [.05, .03], INKB, WET, .01, 3)
        p.tube(smooth([(s * .425, .03, 3.06), (s * .44, -.03, 3.07), (s * .44, -.08, 3.01), (s * .43, -.04, 2.95), (s * .42, .0, 2.97)], 3), .012, SKE2, SKIN, 6)
        # a storm of grey hair over each ear, held back by nothing
        def tufts(q, s=s):
            for i in range(9): a = i / 8; q.tube([(s * .33, .06 - a * .30, 3.13 + .05 * math.sin(i * 2)), (s * (.43 + .03 * math.sin(i * 3)), .03 - a * .33, 3.14 + .06 * math.cos(i * 2.4)), (s * (.53 + .03 * math.cos(i)), .0 - a * .38, 3.15 + .11 * math.sin(i * 1.7 + 1))], [.070, .062, .016], 0, 0, 9)
            q.tube([(s * .30, -.24, 2.98), (s * .15, -.36, 2.92), (0, -.38, 2.90)], [.08, .07, .06], 0, 0, 10); q.tube([(s * .34, -.20, 3.10), (s * .18, -.35, 3.06), (0, -.40, 3.05)], [.09, .08, .075], 0, 0, 10)
        p.clay(tufts, mottle(0x8c879c, .25, 9), HAIR, 620, .024, 1, lambda co, no: .012 * np.sin(np.abs(co[:, 0]) * 20 + co[:, 2] * 75))
    for a in (-.5, .1, .6): p.tube(smooth([(a * .1, -.08, 3.42), (a * .3, -.10, 3.49), (a * .55, -.05, 3.475)], 3), [.012, .012, .011, .010, .008, .006, .003], 0x8c879c, HAIR, 5)
    lips(p, on, ((-.125, 2.575), (-.07, 2.625), (0, 2.645), (.07, 2.625), (.125, 2.575)), .026, 0xb0645a, .004)
    for x in (-.05, 0, .05): p.tube([on.front(x, 2.555)[0] + Vector((0, .004, 0)), on.front(x * 1.2, 2.535)[0] + Vector((0, .004, 0))], .006, 0xa86a5a, SKIN, 4)   # the chin trembles
    def tache(q):
        for s in (-1, 1): q.tube([(0, .435, 2.775), (s * .09, .45, 2.755), (s * .19, .38, 2.69), (s * .245, .30, 2.58), (s * .255, .27, 2.50)], [.045, .062, .058, .038, .010], 0, 0, 12)
    p.clay(tache, mottle(0x7d788e, .2, 9), HAIR, 480, .019, 1, lambda co, no: .010 * np.sin(np.abs(co[:, 0]) * 95 + co[:, 2] * 30))
    # ------ the visor: a band, and green light on a grey face
    m = T((0, -.05, 3.325)) @ rx(.20) @ D(.90)
    o = p.lathe([(.372, -.055), (.398, -.055), (.405, -.04), (.405, .04), (.398, .055), (.366, .055)], mottle(0x1c6a3a, .1, 5), CLOTH, 30, m @ D(1, 1.02, 1)); o.data.set_sharp_from_angle(angle=.9)
    for z in (-.035, .035): p.ring(.407, .005, 0x58b070, CLOTH, 30, 4, m @ D(1, 1.02, 1) @ T((0, 0, z)))
    def brim(u, t): a = (u - .5) * 2.5; r = .385 + t * .46 * max(0, math.cos(a * .60)) ** .7; return m @ Vector((math.sin(a) * r, math.cos(a) * r * 1.02, -.02 - .05 * t * t - .05 * math.sin(a) ** 2 * t))
    p.cloth(20, 5, brim, lambda co, no: mix(rgb(0x2aa85a)[None], rgb(0x157a3c)[None], ss(.30, .72, co[:, 1])), PLASTIC, .016); p.tube([Vector(brim(i / 30, 1)) for i in range(31)], .015, 0x125c30, PLASTIC, 6)
    print_(p, Skin(o), "PRESS", .085, 0, 3.325, SNOW, PLASTIC, .012, 1, 0, 2)
    # a pencil behind his ear
    m = T((.445, -.24, 3.11)) @ rz(.10) @ rx(-PI / 2 + .12); p.lathe([(.033, .06), (.033, .47)], 0xe0a020, PAINT, 6, m).data.set_sharp_from_angle(angle=.4); p.lathe([(.033, .47), (.011, .56)], 0xcaa070, WOOD, 6, m); p.lathe([(.012, .555), (1e-5, .595)], 0x17141f, MATTE, 6, m); p.lathe([(.036, .0), (.036, .065)], STEEL, METAL, 10, m); p.lathe([(1e-5, -.05), (.028, -.045), (.032, -.02), (.032, .0)], 0xd8607a, MATTE, 10, m)
    return p


def edleg():
    p = S("edleg", FINE)
    def f(q): q.ball(0, 0, 0, .165, .17, .15, seg=16); q.tube([(0, 0, 0), (0, .01, -.3), (0, .02, -.48), (0, -.01, -.72), (0, 0, -.90)], [.165, .15, .145, .14, .165], 0, 0, 16)
    k = p.clay(f, mottle(TROU, .14, 4, 0x353048, -.95, -.4), CLOTH, 460, .028, 1, lambda co, no, g=folds(9, .020, 3): g(co) * ss(-.12, -.35, co[:, 2])); p.ring(.163, .020, 0x3a3550, CLOTH, 16, 5, T((0, 0, -.895)))
    on = Skin(k); p.patch(on, [on.front(x, z)[0] for x, z in ((-.075, -.42), (0, -.415), (.075, -.42), (.08, -.56), (0, -.565), (-.08, -.56))], 0x6a6488, CLOTH, .018, F0); [p.tube([on.front(x, z + .018)[0] + Vector((0, .02, 0)), on.front(x, z - .018)[0] + Vector((0, .012, 0))], .006, SNOW, CLOTH, 4) for x in (-.05, 0, .05) for z in (-.42, -.56)]
    def shoe(q): q.ball(0, .05, -.955, .125, .19, .085, seg=16); q.ball(0, .24, -.965, .135, .135, .085, seg=16); q.tube([(0, 0, -.86), (0, 0, -.95)], [.12, .12], 0, 0, 14)
    c = p.clay(shoe, mottle(0x2a2440, .15, 6), PLASTIC, 320, .020, 2, lambda co, no: -.012 * ss(.014, 0, np.abs(co[:, 1] - .20)) * ss(.0, .5, no[:, 2])); on = Skin(c); sole(p, -1.05, 18, .135, .09, .25, .295, .045, 0x15121c)
    top = lambda y: on.ray((0, y, 0), (0, 0, -1))[0].z
    for y in (.10, .14, .18): z = top(y); p.tube([(-.05, y - .012, z - .006), (0, y, z + .008), (.05, y + .012, z - .006)], .009, 0x77718c, CLOTH, 5)
    for s in (-1, 1): loop(p, [(s * (.012 + .06 * math.sin(a)), .13 + .03 * math.sin(a), top(.13) + .016 + .03 * math.sin(a * 2)) for a in [i / 9 * PI for i in range(9)]], .008, 0x77718c, CLOTH, 5)
    return p


def edarm(s):
    def f():
        p = S("edarm" + ("p" if s > 0 else ""), FINE)
        def sl(q): q.ball(0, 0, 0, .155, .155, .15, seg=16); q.tube([(0, 0, 0), (0, -.01, -.2), (0, -.015, -.34), (0, -.01, -.48)], [.155, .15, .125, .15], 0, 0, 16)
        on = Skin(p.clay(sl, under(SHIRT, 0x9a93a0), CLOTH, 460, .024, 1, lambda co, no, g=folds(11, .018, 6): g(co) * ss(-.05, -.15, co[:, 2])))
        for z, r in ((-.475, .146), (-.52, .138)): p.ring(r, .030, SHIRT, CLOTH, 18, 6, T((0, -.01, z)))
        p.ribbon(on, [on.round(a, -.315)[0] for a in [i / 22 * TAU for i in range(23)]], .055, 0x17141f, CLOTH, .016, 1, True, soft=False); p.stud(on, on.round(0, -.315)[0], .022, .03, GOLD, METAL, 10)
        p.clay(lambda q: q.tube([(0, -.01, -.45), (0, .0, -.6), (0, .02, -.78)], [.098, .092, .066], 0, 0, 14), mottle(SKE, .08, 5), SKIN, 130, .022, 1)
        p.hand(T((0, .025, -.735)), s, lambda co, no: mix(rgb(SKE)[None] * (1 + .06 * fbm(co, 8))[:, None], rgb(INKB)[None], ss(.02, .22, fbm(co, 9, 3)) * ss(-.85, -.95, co[:, 2]) * .85), SKIN, .96, "fist" if s > 0 else "closed", 520)
        if s < 0:   # a handkerchief, wrung out
            def h(u, v): a = u * TAU; r = (.03 + .10 * v) * (1 + .25 * math.cos(a * 4) * v); return Vector((math.cos(a) * r, .03 + math.sin(a) * r, -1.00 - .25 * v))
            p.cloth(22, 4, h, lambda co, no: mix(rgb(SNOW)[None], rgb(INKB)[None], ss(-.05, .25, fbm(co, 8)) * .8), CLOTH, .012); return p
        m = T((0, -.12, -.95)) @ rx(-PI / 2)   # the green pencil: he corrects everything with it, people too
        p.lathe([(.052, .05), (.052, .74)], mottle(0x1f8a48, .1, 6), PAINT, 6, m).data.set_sharp_from_angle(angle=.4); p.lathe([(.054, .735), (.050, .76), (.018, .90)], 0xcaa070, WOOD, 6, m).data.set_sharp_from_angle(angle=.4); p.lathe([(.019, .895), (1e-5, .96)], 0x125c30, MATTE, 6, m)
        p.lathe([(.056, -.03), (.060, -.02), (.054, .0), (.060, .02), (.056, .05)], GOLD, METAL, 14, m); p.lathe([(1e-5, -.12), (.040, -.11), (.050, -.08), (.050, -.03)], 0xd8607a, MATTE, 14, m); return p
    return f


NEWS, NEWS2, TXT = 0xc6bfac, 0xa8a08c, 0x8a8698


def paper():
    """He hides behind it: front page outside (+y), two sheets, a fold in the middle."""
    p = S("paper"); W, H = 1.14, .85; n = 16; cir = lambda cx, cz, a, b: [(cx + a * math.cos(i / n * TAU), cz + b * math.sin(i / n * TAU)) for i in range(n)]
    def Y(x, z): u = abs(x) / W; return -.13 + .27 * u ** 1.15 + .022 * math.sin(u * 7 + z * 2) * u + .012 * math.sin(z * 7 + x * 3)
    for s in (-1, 1):
        for j, (dy, k) in enumerate(((0, 1), (-.035, .985))): p.cloth(10, 8, lambda u, v, s=s: (s * W * u * k, Y(s * W * u, 0) + dy + .012 * math.sin((v * 2 - 1) * 6) - .05 * max(0, u - .8) * j, -(H * k) + 2 * H * k * v + .012 * math.sin(u * 11 + j)), mottle(NEWS if j == 0 else NEWS2, .07, 3), MATTE, .014)
    sk = Skin(*[o for o, _, _ in p.parts])
    for sd in (1, -1):
        g = lambda x, z, sd=sd: sk.front(x, z, sd)[0] + Vector((0, sd * .010, 0))
        for w, x in ((("SAD", .58), ("NEWS", -.57)) if sd > 0 else (("BOO", -.57), ("HOO!", .58))): print_(p, sk, w, .47 if len(w) < 4 else .40, x, .46, INK, MATTE, .012, sd)
        for x0, x1 in ((.06, 1.06), (-1.06, -.06)): qd(p, g, x0, x1, .70, .725, INK, MATTE, 5, sd); qd(p, g, x0, x1, .205, .22, INK, MATTE, 5, sd)
        a = .08 if sd > 0 else -1.02   # a photograph of the writer
        o = p.cloth(4, 5, lambda u, v: g(a + .5 * u, -.72 + .84 * v), 0x4a465c, MATTE, .006); f = lambda x, z, d=.0: g(a + .25 + x, -.33 + z) + Vector((0, sd * (.010 + d), 0))
        for P_, c, d in ((cir(0, 0, .17, .24), 0xb0aaa4, 0), (cir(0, .10, .20, .06), 0x2c293c, .004), ([(x, z - 8 * x * x) for x, z in cir(0, -.14, .07, .035)], 0x2c293c, .004), (cir(-.07, 0, .025, .035), 0x2c293c, .004), (cir(.07, 0, .025, .035), 0x2c293c, .004)): p._out(p.mesh([f(x, z, d) for x, z in P_], [tuple(range(n))], c, MATTE, None, False), (0, sd, 0))
        for x0, x1 in (((.64, 1.04), (-.50, -.08), (-1.04, -.60)) if sd > 0 else ((-.46, -.08), (.08, .50), (.60, 1.04))):
            for i in range(8): z = .10 - i * .105; qd(p, g, x0, x1 - (.13 if i % 4 == 3 else 0), z - .045, z, TXT if i else INK, MATTE, 2, sd)
    for i, (x, z) in enumerate(((.9, -.55), (-.3, .2), (-.9, -.2))): splat(p, sk, x, z, .06 + .02 * (i == 0), 0x10142e, i, 1, .012)
    return p


def plane():
    """A dart folded from the sports page."""
    p = S("plane")
    for s in (-1, 1):
        def wing(u, v, s=s): w = v ** .9; x = .025 + u * .475 * w; return (s * x, .71 - 1.40 * v + .10 * u * v ** 3, .03 + .13 * u * w + .03 * math.sin(u * PI) * w)
        o = p.cloth(6, 9, wing, mottle(NEWS, .07, 4), MATTE, .012, None, .6); sk = Skin(o)
        for i in range(5):
            y = .12 - i * .15; w = (.71 - y) / 1.4; q = [sk.ray((s * x, y_, 2), (0, 0, -1))[0] + Vector((0, 0, .007)) for y_ in (y, y - .05) for x in [.07 + (.36 * w - .02) * j / 3 for j in range(4)]]; p._out(p.mesh(q, [(j, j + 1, j + 5, j + 4) for j in range(3)], TXT if i else INK, MATTE), (0, 0, 1))
        p.tube([Vector(wing(0, v)) + Vector((0, 0, .004)) for v in (.0, .25, .5, .75, 1)], .010, NEWS2, MATTE, 5); p.tube([Vector(wing(1, v)) for v in (.05, .25, .5, .75, 1)], .009, NEWS, MATTE, 5)
        q = [sk.ray((s * (.24 + .05 * math.cos(a)), -.52 + .05 * math.sin(a), 2), (0, 0, -1))[0] + Vector((0, 0, .010)) for a in [i / 10 * TAU for i in range(10)]]; p._out(p.mesh(q, [tuple(range(10))], 0x0e1230, WET), (0, 0, 1))
    p.cloth(2, 6, lambda u, v: (.012 * (1 - u), .71 - 1.38 * v + .06 * u, .03 - u * (.05 + .20 * v)), NEWS2, MATTE, .03, None, .6)
    p.ball(0, .665, .03, .024, .06, .022, 0xb8322a, PAINT, 8, 6); return p   # the tip, corrected in red


def headline():
    """The front page that falls from the sky."""
    p = S("headline"); W, D_, H = 4.16, 2.96, .47
    for i in range(3): h = H / 3; rbox(p, W - .05 * (i % 2), D_ - .06 * (i % 2), h * .97, T((.02 * (i - 1), -.02 * (i % 2), h * (i + .5))) @ rz((i - 1) * .006), mottle((NEWS, NEWS2, NEWS)[i], .06, 1.5), MATTE, .06, 3, () if i != 1 else ("+z", "-z")); p.tube([(-W / 2 + .05, D_ / 2 - .05, h * (i + .5)), (W / 2 - .05, D_ / 2 - .05, h * (i + .5))], h * .52, mottle(NEWS, .06, 2), MATTE, 10)
    m = T((0, 0, H - .004)) @ rx(PI / 2); t = lambda s, size, x, z, c=INK, res=3: p.text(s, size, m @ T((x, .010, z)), c, MATTE, 0, res)
    bar = lambda x, z, w, h, c=INK: p._out(p.mesh([m @ Vector((a, .010, b)) for a, b in ((x - w / 2, z - h / 2), (x + w / 2, z - h / 2), (x + w / 2, z + h / 2), (x - w / 2, z + h / 2))], [(3, 2, 1, 0)], c, MATTE), (0, 0, 1))
    t("THE DAILY SOB", .34, 0, 1.18); bar(0, .97, 3.8, .035); t("EXTRA!", .98, 0, .50, 0xa8241c); bar(0, .05, 3.8, .035)
    bar(1.18, -.68, 1.4, 1.24, 0x3c3850); c = lambda x, z, rx_, rz_, col, n=20, dy=.014: p._out(p.mesh([m @ Vector((1.18 + x + rx_ * math.cos(i / n * TAU), dy, -.68 + z + rz_ * math.sin(i / n * TAU))) for i in range(n)], [tuple(range(n))], col, MATTE, None, False), (0, 0, 1))
    c(0, -.02, .40, .50, 0xb0aaa4); c(0, .26, .50, .11, 0x23202f, dy=.018); c(-.15, .0, .06, .09, 0x23202f, 12, .018); c(.15, .0, .06, .09, 0x23202f, 12, .018); c(0, -.30, .15, .08, 0x23202f, 12, .018); c(0, -.37, .16, .08, 0xb0aaa4, 12, .022); c(-.17, -.20, .035, .09, INKB, 10, .018); c(.17, -.17, .035, .11, INKB, 10, .018)
    for x in (-1.42, -.28):
        for i in range(7): bar(x + (.14 if i % 4 == 3 else 0), -.10 - i * .18, .98 - (.28 if i % 4 == 3 else 0), .085, TXT if i else INK)
    return p


def bundle():
    """Twelve kilos of bad news, tied with string."""
    p = S("bundle", 1.2); pages(p, 1.26, .92, .94, 6, T((0, 0, .03)), 5, r=.045, jit=.025, seg=3); m = T((0, 0, .965)) @ rx(PI / 2)
    p.text("WEEP", .30, m @ T((.02, .010, .20)), INK, MATTE, 0, 2)
    for x in (-.40, .42):
        for i in range(4): p._out(p.mesh([m @ Vector((x + a, .010, -.03 - i * .095 + b)) for a, b in ((-.16, -.05), (.16, -.05), (.16, 0), (-.16, 0))], [(3, 2, 1, 0)], TXT, MATTE), (0, 0, 1))
    T_ = 0x7a5430; cord = lambda l: loop(p, [(a[0] + 0, a[1], a[2]) for a in l], .022, T_, CLOTH, 6)
    cord([(.03, y, z) for y, z in ((.47, .03), (.49, .08), (.50, .5), (.49, .93), (.46, .985), (.2, .99), (-.2, .99), (-.45, .985), (-.475, .93), (-.475, .5), (-.475, .07), (-.45, .01), (0, .01))]); cord([(x, .02, z) for x, z in ((.63, .03), (.655, .08), (.67, .5), (.655, .93), (.62, .985), (.25, .99), (-.25, .99), (-.62, .985), (-.655, .93), (-.67, .5), (-.655, .07), (-.62, .01), (0, .01))])
    for s in (-1, 1): loop(p, [(.03 + s * (.01 + .17 * math.sin(a)), .02 + .07 * math.sin(2 * a), 1.0 + .05 * math.sin(a)) for a in [i / 12 * PI for i in range(12)]], .016, T_, CLOTH, 5); p.tube([(.03, .02, 1.0), (.03 + s * .10, .10, 1.0), (.03 + s * .14, .20, .985)], .016, T_, CLOTH, 5)
    p.ball(.03, .02, 1.005, .045, .045, .035, T_, CLOTH, 9, 6); return p


def ink():
    """A bottle that cries what it holds."""
    p = S("ink", 1.25); b = p.lathe([(1e-5, .05), (.44, .05), (.49, .09), (.50, .17), (.485, .32), (.44, .50), (.34, .62), (.22, .68), (.20, .72)], lambda co, no: mix(rgb(0x202a66)[None], rgb(0x3c4fa0)[None], ss(.3, 1, no[:, 2]) * .6 + .25 * ss(.3, .05, co[:, 2])), GLASS, 22); on = Skin(b)
    p.lathe([(.20, .70), (.245, .71), (.25, .75), (.20, .77)], 0x202a66, GLASS, 18); p.lathe([(.19, .76), (.21, .775), (.205, .95), (.18, .98), (1e-5, .985)], lambda co, no: mix(rgb(0x9a6a3c)[None], rgb(0x6a4424)[None], ss(-.1, .3, fbm(co, 14))), WOOD, 14)
    P = lambda l: [on.front(x, z)[0] for x, z in l]; p.patch(on, P([(.25 * math.copysign(abs(math.cos(a)) ** .5, math.cos(a)), .33 + .17 * math.copysign(abs(math.sin(a)) ** .5, math.sin(a))) for a in [i / 24 * TAU for i in range(24)]]), SNOW, MATTE, .018, F0, rings=(1, .8, .55, .3)); lb = Skin(p.parts[-1][0])
    for s in (-1, 1):   # the label feels it too
        e, _ = lb.front(s * .085, .385); p.ball(*e, .028, .018, .042, INK, WET, 9, 6); p.tube([lb.front(s * x, z)[0] + Vector((0, .012, 0)) for x, z in ((.04, .475), (.09, .455), (.14, .425))], .010, INK, PLASTIC, 5); drops(p, lb, s * .095, .33, .12, .034, 0x2a3c9a, s, .01)
    p.tube(smooth([lb.front(x, z)[0] + Vector((0, .010, 0)) for x, z in ((-.07, .225), (-.035, .255), (0, .265), (.035, .255), (.07, .225))], 2), .011, INK, PLASTIC, 5)
    for a, L in ((2.2, .34), (-1.5, .25), (1.25, .2), (3.6, .28)): p.ribbon(on, [on.round(a, z)[0] for z in (.68, .60, .60 - L * .6, .60 - L)], [.11, .07, .05, .075], 0x0e1230, WET, .022, 4)
    p.ring(.225, .035, 0x0e1230, WET, 18, 6, T((0, 0, .735))); return p


# ================================================================== the Couch Potentate
PLUM, PLUM2, PINKC, TEAL, TEAL2, SKC, HAIRC = 0x8a3f86, 0x5a2458, 0xd07aa4, 0x3f8f92, 0x256466, 0xdc9f74, 0x6b3f1c


def diamond(x, z, a=.28, b=.30, z0=2.40):
    """Buttoned upholstery: 0 on a button, 1 in the middle of a diamond."""
    u, v = (x / a + (z - z0) / b) / 2, (x / a - (z - z0) / b) / 2; return (np.abs(np.sin(PI * u)) * np.abs(np.sin(PI * v))) ** .42


def rosette(p, m, r, col, col2, n=14, gold=.28):
    """The pleated round end of an armrest, looking along m's z."""
    vs = [(0, 0, .03)]; N = n * 4
    for rr, h, w in ((.25, .03, .004), (.45, .045, .012), (.68, .052, .017), (.90, .045, .016), (1.0, .0, .0)): vs += [(math.cos(i / N * TAU) * r * rr, math.sin(i / N * TAU) * r * rr, h + w * math.cos(i / N * TAU * n)) for i in range(N)]
    fs = [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)] + [(1 + j * N + i, 1 + (j + 1) * N + i, 1 + (j + 1) * N + (i + 1) % N, 1 + j * N + (i + 1) % N) for j in range(4) for i in range(N)]
    w = (p.M @ m).inverted(); p.mesh(vs, fs, lambda co, no: mix(rgb(col)[None], rgb(col2)[None], ss(r, r * .2, np.array([(w @ Vector(c)).xy.length for c in co])) * .7), CLOTH, m); p.ring(r * .97, r * .07, GOLD, METAL, 26, 6, m); p.lathe([(r * gold, .03), (r * gold, .06), (r * gold * .7, .09), (1e-5, .10)], GOLD, METAL, 14, m)


def pop(q, c, r, sd): rd = random.Random(sd); [q.ball(*(Vector(c) + Vector([rd.uniform(-1, 1) for _ in range(3)]) * r * .55), r * .55, r * .55, r * .5) for _ in range(5)]
def corn(co, no): return mix(rgb(0xd8cfae)[None], rgb(0xd89a20)[None], ss(.05, .35, fbm(co, 11)) * .8)


def couch():
    p = S("couch", 1.22)
    # ------ the throne: a camel back with buttons, a seat, two rolled arms
    roll = [(-1.30, -.56, 2.40), (-1.0, -.56, 2.50), (-.55, -.56, 2.62), (0, -.56, 2.70), (.55, -.56, 2.62), (1.0, -.56, 2.50), (1.30, -.56, 2.40)]
    def back(q): q.box(2.66, .42, 1.55, 0, -.56, 1.78, 0, 0, 0); q.tube(smooth(roll, 3), .17, 0, 0, 14); q.box(1.7, .36, .3, 0, -.56, 2.5, 0, 0, 0)
    def tuft(co, no): f = ss(.1, .6, no[:, 1]) * ss(1.5, 1.65, co[:, 2]); return f * (.085 * (diamond(co[:, 0], co[:, 2]) - .75) * ss(2.72, 2.60, co[:, 2] + .16 * np.abs(co[:, 0]) ** 1.3)) + .012 * ss(-.1, -.6, no[:, 1]) * np.sin(co[:, 0] * 9)
    def velvet(co, no): c = rgb(PLUM)[None] * (1 + .10 * fbm(co, 3))[:, None]; t = ss(.1, .6, no[:, 1]) * ss(1.5, 1.65, co[:, 2]); c = mix(c, rgb(PLUM2)[None], .75 * t * ss(.75, .1, diamond(co[:, 0], co[:, 2]))); return mix(c, rgb(0xb060a8)[None], ss(.5, 1, no[:, 2]) * .45)
    bk = p.clay(back, velvet, CLOTH, 2500, .040, 2, tuft); on = Skin(bk)
    for i in range(-4, 5):
        for j in (0, -1):
            x, z = i * .28, 2.40 + j * .30
            if (i + j) % 2 == 0 and abs(x) < 1.14: p.stud(on, on.front(x, z)[0], .045, .040, GOLD, METAL, 9)
    for y in (.135, -.135): p.tube([Vector(a) + Vector((0, y, .115)) for a in smooth(roll, 4)], .026, GOLD, METAL, 6)
    for s in (-1, 1): p.lathe(rd([(.09, -.05), (.11, 0), (.06, .04), (.05, .07), (.10, .12), (.115, .18), (.08, .25), (1e-5, .275)]), GOLD, METAL, 14, T((s * 1.27, -.56, 2.50)))
    # a shell on top of it all, and a crown stitched on behind
    c = T((0, -.60, 2.80))
    for i in range(-3, 4): a = i * .36; p.ball(*(c @ Vector((math.sin(a) * .17, 0, math.cos(a) * .15))), .055, .055, .13 - .008 * abs(i), GOLD if i % 2 else 0xc98a1c, METAL, 9, 7, ry(a))
    P = lambda l: [on.front(x, z, -1)[0] for x, z in l]; cr = [(-.5, 1.62), (.5, 1.62), (.62, 2.18), (.30, 1.93), (0, 2.30), (-.30, 1.93), (-.62, 2.18)]
    for h, c, k_ in ((.018, 0xb07c18, 1.10), (.030, GOLD, 1.0)): decal(p, on, [(x * k_, 1.92 + (z - 1.92) * k_) for x, z in cr], c, CLOTH, h, -1)
    [p.stud(on, on.front(x, z, -1)[0], .06, .06, 0xc01c3c if x else 0x3f8fd0, WET, 10) for x, z in ((-.62, 2.24), (.62, 2.24), (0, 2.37))]
    for x in (-.3, 0, .3): p.stud(on, on.front(x, 1.73, -1)[0], .05, .065, 0xc01c3c if x else 0x3f8fd0, WET, 9)
    p.patch(on, P([(.86, 1.42), (1.0, 1.43), (1.14, 1.46), (1.12, 1.6), (1.10, 1.72), (.95, 1.71), (.82, 1.68), (.84, 1.55)]), 0xd0a030, CLOTH, .018, (0, 1, 0)); [p.tube([on.front(x - .02, z, -1)[0] + Vector((0, -.022, 0)), on.front(x + .03, z + .03, -1)[0] + Vector((0, -.022, 0))], .008, SNOW, CLOTH, 4) for x, z in ((.84, 1.5), (.83, 1.6), (1.12, 1.52), (1.11, 1.63), (.95, 1.71), (1.0, 1.43))]
    st = p.clay(lambda q: q.box(2.72, 1.22, .62, 0, .02, .93, 0, 0, 0), velvet, CLOTH, 620, .045, 3, lambda co, no: .030 * (np.abs(np.sin(co[:, 0] * PI / .34)) ** .5 - .6) * ss(.3, .8, no[:, 1])); sn = Skin(st)
    for i in range(-3, 5): p.stud(sn, sn.front((i - .5) * .34, 1.09)[0], .032, .03, GOLD, METAL, 9)
    for s in (-1, 1):
        ar = p.clay(lambda q: [q.box(.40, 1.30, .9, s * 1.40, -.02, 1.05, 0, 0, 0), q.tube([(s * 1.40, -.70, 1.45), (s * 1.40, .68, 1.45)], .30, 0, 0, 24)], velvet, CLOTH, 520, .045, 2, lambda co, no: .016 * np.sin(co[:, 1] * 19) * ss(1.5, 1.7, co[:, 2])); rosette(p, T((s * 1.40, .675, 1.45)) @ rx(-PI / 2), .31, PLUM, PLUM2)
        an = Skin(ar); p.tube(smooth([an.front(s * 1.40 + d, z)[0] + Vector((0, .01, 0)) for d, z in ((-.15, 1.16), (-.17, .9), (-.15, .70), (0, .665), (.15, .70), (.17, .9), (.15, 1.16))], 3), .020, GOLD, METAL, 5)
        # a seat cushion that gave up years ago
        cu = lambda co: np.arctan2(co[:, 1] - .12, co[:, 0] - s * .62)
        p.clay(lambda q: q.ball(s * .62, .12, 1.40, .60, .56, .22, seg=28, rings=14), under(PINKC, 0x94446c), CLOTH, 420, .04, 2, lambda co, no: .03 * np.cos(cu(co) * 4) + .010 * np.sin(cu(co) * 21))
        loop(p, [(s * .62 + math.cos(a) * .605 * (1 + .05 * math.cos(4 * a)), .12 + math.sin(a) * .565 * (1 + .05 * math.cos(4 * a)), 1.39) for a in [i / 40 * TAU for i in range(40)]], .024, 0xe8b0c8, CLOTH, 5)
    # the fringe below
    path = [(-1.60, -.74), (-1.60, .65), (1.60, .65), (1.60, -.74)]; pts = []
    for (x0, y0), (x1, y1), n in ((path[0], path[1], 18), (path[1], path[2], 44), (path[2], path[3], 18), (path[3], path[0], 44)): pts += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    N = len(pts); g = lambda i, r, z: (pts[i % N][0] * (1 + r / 1.6), pts[i % N][1] * (1 + r / .65), z); w = lambda i: (1, .5, 0, .5)[i % 4]
    p.mesh([g(i, .012 + .033 * w(i) + .02 * j, (.70, .64, .585 + .03 * (1 - w(i)))[j]) for j in (0, 1, 2) for i in range(N)], [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in (0, 1) for i in range(N)], lambda co, no: mix(rgb(GOLD)[None], rgb(GOLD2)[None], ss(.70, .58, co[:, 2]) * .8), CLOTH, None, True, None, True); loop(p, [g(i, .035, .71) for i in range(0, N, 2)], .026, GOLD, METAL, 5)
    # ------ the man: a dressing gown over striped pyjamas, over everything he ever ate
    def body(q):
        q.ball(0, .10, 1.78, .72, .545, .62, seg=28, rings=18); q.ball(0, .0, 2.12, .56, .38, .34, seg=20, rings=12); q.ball(0, .16, 1.55, .66, .50, .40, seg=22, rings=12); q.ball(0, -.02, 2.30, .32, .27, .16, seg=18, rings=10)
        for s in (-1, 1): q.ball(s * .75, .0, 2.05, .195, .20, .19, seg=16); q.tube([(0, 0, 2.20), (s * .72, 0, 2.05)], [.24, .19], 0, 0, 14)
    bd = p.clay(body, under(TEAL, TEAL2), CLOTH, 1150, .042, 2, lambda co, no, g=folds(5, .022, 1, 3): g(co) * ss(.45, .6, np.abs(co[:, 0])) * ss(.80, .68, np.abs(co[:, 0]))); bn = Skin(bd)
    hw = lambda z: .17 + .27 * float(ss(2.25, 1.75, z)); pj, pf = sheet_on(p, bn, 10, 10, hw, 1.30, 2.24, under(0xcfc8b4, 0xa8a08c), CLOTH, .016, .02); pn = Skin(pj)
    for i in (-2, 2, -3.2, 3.2, -1, 1): p.ribbon(pn, [pn.front(i * .27 * hw(z), z)[0] for z in (2.18, 2.0, 1.8, 1.6, 1.42)], .035, 0x4a74b8, CLOTH, .012, 3, True)
    p.ribbon(pn, [pn.front(.0, z)[0] for z in (2.22, 2.0, 1.8, 1.6, 1.36)], .035, 0x9a927e, CLOTH, .010, 3); [p.stud(pn, pn.front(0, z)[0], .034, .028, 0x4a74b8, PLASTIC, 10) for z in (2.06, 1.86, 1.66)]; splat(p, pn, .19, 1.90, .06, 0xb0441c, 3, 1, .014, MATTE); splat(p, pn, -.13, 1.74, .035, 0xc8a020, 5, 1, .014, MATTE)
    for s in (-1, 1):   # ermine, as a king should
        pth = [bn.front(s * (hw(z) + .03), z)[0] + Vector((0, .02, 0)) for z in (1.36, 1.55, 1.75, 1.95, 2.12)] + [Vector((s * .25, .20, 2.33)), Vector((s * .22, -.18, 2.42)), Vector((0, -.29, 2.42))]
        p.clay(lambda q: q.tube(smooth(pth, 2), [.072, .08] * 7 + [.08], 0, 0, 12), under(SNOW, 0xa8a294), HAIR, 520, .03, 1, rough(.012, 17)); en = Skin(p.parts[-1][0])
        for a in pth[:7]: c, no = en.near(a + Vector((-s * .02, .1, 0))); p.tube([c + Vector((0, .005, .03)), c + Vector((0, .014, -.01)), c + Vector((0, .004, -.065))], [.010, .017, .003], INK, HAIR, 5)
        # his feet are up, naturally; one sock has had enough
        p.clay(lambda q: q.tube([(s * .34, .20, 1.44), (s * .46, .48, 1.49), (s * .51, .63, 1.50)], [.20, .165, .155], 0, 0, 16), under(0xcfc8b4, 0x9a927e), CLOTH, 200, .032, 2); p.ring(.145, .028, 0x4a74b8, CLOTH, 16, 5, T((s * .515, .635, 1.50)) @ rx(-PI / 2) @ ry(s * .2))
        ft = T((s * .53, .70, 1.55)) @ ry(s * .22) @ rx(-.12)
        def foot(q): q.ball(0, .015, -.04, .105, .10, .12, seg=14); q.ball(0, .03, .13, .115, .075, .13, seg=14); q.tube([(0, -.08, -.05), (0, .0, -.05)], [.10, .11], 0, 0, 12)
        keep = p.M; p.at(ft); S1, S2 = (0xe0a126, 0xc0392b); fi = ft.inverted(); big = 4 if s < 0 else 0
        p.clay(foot, lambda co, no: np.where((np.sin(np.array([(fi @ Vector(c)).z for c in co]) * 46) > 0)[:, None], rgb(S1)[None], rgb(S2)[None]), CLOTH, 460, .020, 1)
        for i in range(5): u = (i - 2) / 2; p.ball(u * .085, .045, .235 - .03 * abs(u + s * .5), *((.034, .038, .034) if i != big else (.046, .046, .05)), S2 if i != big or s < 0 else SKC, CLOTH, 10, 7)
        if s > 0: p.ring(.048, .014, S2, CLOTH, 12, 5, T((-.085, .045, .215))); p.ball(-.085, .083, .25, .020, .012, .018, 0xf0c0a0, WET, 8, 5)
        p.at(keep)
    # popcorn within reach, and out of it
    b = T((-1.40, .18, 1.735)); n = 16; rr = ((.155, .0), (.215, .36))
    for w, c in ((0, 0xb8281e), (1, SNOW)):
        vs, fs = [], []
        for i in range(n):
            if i % 2 == w:
                a = len(vs); vs += [b @ Vector((math.cos((i + d / 2) / n * TAU) * rr[j][0], math.sin((i + d / 2) / n * TAU) * rr[j][0], rr[j][1] + (.025 * math.sin(d / 2 * PI) if j else 0))) for j in (0, 1) for d in (0, 1, 2)]; fs += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        p.mesh(vs, fs, c, PLASTIC)
    def heap(q): [pop(q, b @ Vector((math.cos(i * 2.4) * .13 * (i > 0), math.sin(i * 2.4) * .13 * (i > 0), .37 + .05 * (i == 0))), .085, i) for i in range(7)]; q.ball(*(b @ Vector((0, 0, .31))), .19, .19, .07)
    p.clay(heap, corn, MATTE, 420, .020, 1)
    for i, (x, y, z) in enumerate(((-1.06, .38, 1.60), (1.0, .40, 1.58), (-.95, .55, 1.55), (.30, .36, 2.05), (1.34, .30, 1.765))): c = Vector((x, y, z)); c = (pn.near(c)[0] + Vector((0, .03, .02)) if i == 3 else c); p.clay(lambda q: pop(q, c, .055, i + 3), corn, MATTE, 60, .016, 1)
    return p


def couchskull(p):
    def head(q):
        q.tube([(0, -.02, 2.14), (0, .0, 2.4)], [.24, .27], 0, 0, 16); q.ball(0, .0, 2.78, .43, .39, .40, seg=24, rings=14); q.ball(0, .08, 2.52, .44, .36, .24, seg=24, rings=12); q.ball(0, .12, 2.38, .38, .29, .13, seg=20)
        for s in (-1, 1): q.ball(s * .25, .24, 2.58, .17, .15, .15, seg=14); q.ball(s * .44, -.02, 2.72, .05, .085, .11, seg=12)
        q.ball(0, .36, 2.47, .11, .08, .08, seg=12)
    def sk(co, no): c = mix(rgb(SKC)[None] * (1 + .06 * fbm(co, 4))[:, None], rgb(0xb87850)[None], ss(.0, -.9, no[:, 2]) * .55); r = np.hypot((np.abs(co[:, 0]) - .27) / .13, (co[:, 2] - 2.60) / .11); return mix(c, rgb(0xd8644c)[None], .6 * ss(1.1, .2, r) * (co[:, 1] > .1))
    return p.clay(head, sk, SKIN, 1300, .028, 2, lambda co, no: -.026 * ss(.045, 0, np.abs(co[:, 2] - 2.425 - .25 * co[:, 0] ** 2)) * ss(-.1, .12, co[:, 1]))


def couchhead():
    p = S("couchhead", 1.3); hn = Skin(couchskull(p))
    p.clay(lambda q: [q.tube([(0, .36, 2.84), (0, .43, 2.75)], [.05, .07], 0, 0, 12), q.ball(0, .455, 2.705, .105, .10, .085, seg=14)] + [q.ball(s * .08, .41, 2.69, .05, .06, .045) for s in (-1, 1)], lambda co, no: mix(rgb(SKC)[None], rgb(0xd8604a)[None], ss(2.80, 2.70, co[:, 2]) * .6), SKIN, 240, .02, 2)
    eyes(p, "couch", look=lambda s: (-s * .02, -.10), iris=0x5a8a3a, lid=0xc48860, lidk=SKIN, up=lambda s: .10 if s < 0 else .24, low=.62, slant=lambda s: s * .10, seg=18)
    for s in (-1, 1):
        z = .07 * (s > 0); p.clay(lambda q: q.tube([(s * .06, .43, 2.985 + z * .3), (s * .17, .415, 3.02 + z), (s * .30, .32, 2.985 + z)], [.030, .040, .014], 0, 0, 10), mottle(HAIRC, .2, 12), HAIR, 130, .018, 1, lambda co, no: .005 * np.sin(co[:, 0] * 75))
        p.tube(smooth([(s * .48, .03, 2.79), (s * .495, -.03, 2.80), (s * .495, -.07, 2.74), (s * .485, -.04, 2.68)], 3), .012, 0xb87850, SKIN, 6)
        def curl(q, s=s):
            for i in range(9): a = .88 + i * .26; q.ball(s * math.sin(a) * .44, math.cos(a) * .40, 2.90 + .05 * math.sin(i * 2.3), .095, .095, .095); q.ball(s * math.sin(a) * .45, math.cos(a) * .41 - .02, 2.77 + .05 * math.cos(i * 1.9) - (.05 if i > 3 else -.08 if i < 2 else 0), .085, .085, .085)
        p.clay(curl, lambda co, no: mix(rgb(HAIRC)[None], rgb(0xa86a34)[None], ss(-.1, .4, fbm(co, 7)) * .7), HAIR, 720, .026, 1, lambda co, no: .012 * np.sin(co[:, 2] * 60 + np.arctan2(co[:, 0], co[:, 1]) * 14))
    lips(p, hn, ((-.13, 2.545), (-.06, 2.515), (0, 2.512), (.07, 2.525), (.14, 2.575)), .026, 0xb85a48)
    def tache(q):
        for s in (-1, 1): q.tube([(0, .46, 2.615), (s * .10, .475, 2.60), (s * .22, .43, 2.585), (s * .33, .335, 2.62), (s * .385, .27, 2.70), (s * .35, .27, 2.755)], [.040, .058, .050, .034, .022, .008], 0, 0, 12)
    p.clay(tache, mottle(HAIRC, .2, 8), HAIR, 520, .018, 1, lambda co, no: .008 * np.sin(np.abs(co[:, 0]) * 30 + co[:, 2] * 110)); p.clay(lambda q: q.tube([(0, .44, 2.43), (0, .44, 2.38), (0, .41, 2.32)], [.045, .035, .008], 0, 0, 10), mottle(HAIRC, .2, 8), HAIR, 90, .016, 1)
    p.clay(lambda q: pop(q, (.20, .475, 2.64), .034, 9), corn, MATTE, 50, .011, 1)   # saved for later
    # the crown, worn the way one wears a crown at four in the afternoon
    m = T((.10, -.02, 3.15)) @ ry(.20); n = 48; R_ = .345; vs = []
    for j in range(4):
        for i in range(n): a = i / n * TAU; t = .5 + .5 * math.cos(a * 6); h = (-.10, .0, .07, .10 + .15 * t ** 1.3)[j]; r = R_ + (.0, .0, .01, .035 + .03 * t)[j]; vs.append((math.sin(a) * r, math.cos(a) * r, h))
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.028); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); p.obj(me, mottle(GOLD, .1, 6), METAL, True, 0, m, 0, .9)
    for z in (-.09, .045): p.ring(R_ + .008, .018, 0xf0bc40, METAL, 30, 5, m @ T((0, 0, z)))
    for i in range(6): a = i / 6 * TAU; p.ball(*(m @ Vector((math.sin(a) * .415, math.cos(a) * .415, .275))), .036, .036, .036, SNOW, WET, 10, 7); a += PI / 6; d = Vector((math.sin(a), math.cos(a), 0)); p.lathe([(.042, 0), (.034, .025), (1e-5, .032)], (0xc01c3c, 0x2f8fd0, 0x2a9a50)[i % 3], WET, 10, m @ T(d * (R_ + .006) + Vector((0, 0, -.022))) @ aim(d)); p.ring(.045, .009, GOLD2, METAL, 12, 4, m @ T(d * (R_ + .006) + Vector((0, 0, -.022))) @ aim(d))
    p.lathe([(.33, -.02), (.34, .06), (.27, .15), (.14, .185), (1e-5, .17)], mottle(0xa01c34, .15, 7), CLOTH, 20, m); return p


def couchleg():
    """One wooden leg of the throne, in its own bunny slipper."""
    p = S("couchleg", 1.05); H = -.60
    p.lathe([(1e-5, .09), (.15, .08), (.175, .03), (.165, -.04), (.11, -.09), (.095, -.13), (.13, -.18), (.145, -.24), (.12, -.31), (.085, -.38), (.085, -.44)], lambda co, no: mix(rgb(0x7a4522)[None], rgb(0x4a2610)[None], ss(-.1, .3, fbm(co * np.array([3, 3, .6]), 6))), WOOD, 18)
    for z, r in ((-.095, .112), (-.365, .098)): p.ring(r, .020, GOLD, METAL, 18, 6, T((0, 0, z)))
    Pk = 0xd86a98
    def f(q): q.ball(0, .02, H + .10, .175, .22, .11, seg=16); q.ball(0, .20, H + .125, .185, .20, .125, seg=16)
    p.clay(f, under(Pk, 0xa03c68), HAIR, 460, .022, 1, rough(.022, 19)); p.clay(lambda q: [q.ball(math.sin(a) * .115, -.0 + math.cos(a) * .115, H + .19, .052, .052, .045) for a in [i / 9 * TAU for i in range(9)]], SNOW, HAIR, 220, .022, 1, rough(.016, 19))
    for s in (-1, 1):
        p.eye(T((s * .075, .335, H + .185)) @ rz(-s * .25) @ D(.042, .032, .046), (0, .1), iris=None, lid=Pk, lidk=HAIR, up=.50, pupil=.60, seg=9)
        p.clay(lambda q: q.tube([(s * .07, .22, H + .24), (s * .12, .16, H + .33), (s * .19, .10, H + .31), (s * .22, .07, H + .22)], [.035, .055, .055, .022], 0, 0, 10), under(Pk, 0xa03c68), HAIR, 130, .02, 1); p.ribbon(Skin(p.parts[-1][0]), [(s * .09, .22, H + .33), (s * .15, .17, H + .37), (s * .21, .14, H + .33)], .05, 0xf0b8cc, CLOTH, .008, 3)
    p.ball(0, .405, H + .145, .030, .020, .022, 0x8a2848, WET, 9, 6); p.tube([(-.035, .395, H + .095), (0, .400, H + .115), (.035, .395, H + .095)], .007, 0x8a2848, MATTE, 4); rbox(p, .034, .016, .040, T((0, .392, H + .083)), SNOW, WET, .005); sole(p, H, 16, .165, .10, .28, .30, .025, 0x8a2848); return p


def coucharm(s):
    def f():
        p = S("coucharm" + ("r" if s > 0 else ""), FINE); sleeve(p, TEAL, .195, .185, .52, CLOTH, .02, .016, 520, under(TEAL, TEAL2))
        p.clay(lambda q: [q.ball(math.sin(a) * .135, .02 + math.cos(a) * .135, -.535, .075, .075, .07) for a in [i / 9 * TAU for i in range(9)]] + [q.tube([(0, .02, -.49), (0, .02, -.58)], [.15, .15], 0, 0, 14)], under(SNOW, 0xa8a294), HAIR, 380, .026, 1, rough(.012, 17))
        for i in range(5): a = .5 + i * 1.25; p.tube([(math.sin(a) * .205, .02 + math.cos(a) * .205, -.50), (math.sin(a) * .215, .02 + math.cos(a) * .215, -.535), (math.sin(a) * .205, .02 + math.cos(a) * .205, -.58)], [.010, .016, .003], INK, HAIR, 5)
        hm = T((0, .03, -.575)) @ (rx(.1) if s < 0 else I4); p.hand(hm, s, under(SKC, 0xb87850), SKIN, 1.06, "fist" if s > 0 else "open", 560)
        if s < 0: nails(p, hm, s, 1.06, 0xf0c8b0); p.ring(.062, .016, GOLD, METAL, 12, 5, T((-.03, .085, -.765)) @ rx(.2)); p.lathe([(.035, 0), (.028, .03), (1e-5, .04)], 0xc01c3c, WET, 9, T((.045, .11, -.77)) @ ry(PI / 2)); return p
        # the sceptre of the house: the remote
        m = T((0, .36, -.80)); rbox(p, .17, .60, .11, m, mottle(0x2c2a38, .1, 6), PLASTIC, .035, 3); rbox(p, .135, .54, .02, m @ T((0, 0, .052)), 0x4a4860, PLASTIC, .008, 1)
        p.lathe([(.042, 0), (.040, .03), (1e-5, .038)], 0xc8281e, PLASTIC, 12, m @ T((0, .19, .055))); [p.lathe([(.022, 0), (.020, .018), (1e-5, .024)], c, PLASTIC, 8, m @ T((x, y, .058))) for y, r in ((.09, (0x2aa84a, 0xe0a126, 0x2f8fd0)), (.02, (SNOW,) * 3), (-.05, (SNOW,) * 3)) for x, c in zip((-.042, 0, .042), r)]
        p.ball(0, .665, -.80, .05, .02, .035, 0x8a1a2a, WET, 10, 6); return p
    return f


def cushion(i):
    C, C2, CP = ((0xcf6f9c, 0x94406c, 0xf0c0d4), (0x3a8c90, 0x1f5c60, 0xe0a126), (0xe0a020, 0xa06c0c, 0xb8322a))[i]
    def f():
        p = S("cushion%d" % i); n = 40   # square with tassels; round and pleated; a fat star for the good guests
        def R_(a): c, s = abs(math.cos(a)), abs(math.sin(a)); return .585 * (1 / (c ** 3.6 + s ** 3.6) ** (1 / 3.6) * .92 if i == 0 else 1.0 if i == 1 else .86 + .14 * math.cos(5 * (a - PI / 2)))
        rows = [(1.0, 0), (.95, .07), (.84, .13), (.66, .18), (.45, .205), (.22, .185), (.05, .15)]
        def pt(r, h, a): q = R_(a); pl = (.013 * math.cos(a * 12) if i == 1 else .012 * math.cos(a * 8)) * math.sin(min(1, (1 - r) * 2.2) * PI); return (math.cos(a) * q * r, math.sin(a) * q * r, h + math.copysign(pl, h or 1))
        top = [[pt(r, h, j / n * TAU) for j in range(n)] for r, h in rows]; bot = [[pt(r, -h, j / n * TAU) for j in range(n)] for r, h in rows[1:]]; allr = bot[::-1] + top; m = len(allr)
        p.mesh([v for r in allr for v in r], [(r * n + j, r * n + (j + 1) % n, (r + 1) * n + (j + 1) % n, (r + 1) * n + j) for r in range(m - 1) for j in range(n)] + [tuple(reversed(range(n))), tuple((m - 1) * n + j for j in range(n))], lambda co, no: mix(rgb(C)[None] * (1 + .08 * fbm(co, 5))[:, None], rgb(C2)[None], .7 * ss(.30, .05, np.hypot(co[:, 0], co[:, 1])) + .35 * ss(.1, -.6, no[:, 2])), CLOTH, None, True, None, True)
        loop(p, [pt(1.012, 0, j / 40 * TAU) for j in range(40)], .026, CP, CLOTH, 5)
        for s in (-1, 1): p.lathe([(.085, .145), (.085, .18), (.05, .215), (1e-5, .22)], CP, CLOTH if i else METAL, 12, I4 if s > 0 else rx(PI))
        if i == 0:
            for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4): q = Vector(pt(1, 0, a)); d = q.normalized(); p.ball(*(q + d * .01), .035, .035, .035, GOLD, CLOTH, 8, 6); p.lathe([(.018, 0), (.045, .09), (1e-5, .085)], GOLD2, CLOTH, 9, T(q + d * .02) @ aim(d))
        return p
    return f


def popcorn():
    """One popped corn, the size of a football: petals, butter, and the husk it came from."""
    p = S("popcorn", 1.3); L = [(0, 0, .60, .30)] + [(math.cos(a) * .375, math.sin(a) * .375, .56 + .15 * math.sin(a * 2 + 1), .255 + .03 * math.sin(a * 3)) for a in [i / 5 * TAU for i in range(5)]] + [(.13, .10, .86, .22), (-.16, -.08, .88, .20), (.05, -.16, .36, .19), (-.10, .14, .38, .18)]
    def f(q): [q.ball(x, y, z, r, r * .97, r * .93, seg=18, rings=12) for x, y, z, r in L]
    def c(co, no): d = np.stack([np.linalg.norm(co - np.array(l[:3]), axis=1) / l[3] for l in L]).min(0); return mix(mix(rgb(0xd6cca8)[None], rgb(0xd89018)[None], ss(.0, .32, fbm(co, 3.2, 5)) * .85), rgb(0xa8701c)[None], ss(.95, .78, d) * .7)
    on = Skin(p.clay(f, c, MATTE, 620, .036, 1, rough(.022, 6)))
    for a, z in ((.3, .36), (2.5, .40), (4.4, .34)): q, no = on.round(a, z); p.patch(on, [q + Vector((math.cos(b) * .10 * math.cos(a), -math.cos(b) * .10 * math.sin(a), math.sin(b) * .075)) for b in [j / 12 * TAU for j in range(12)]], 0x8a4210, PLASTIC, .03, None, (1, .6), .0, .015)
    return p


def tv():
    """A set from before the remote. The glow (y = .42) is a mesh of its own, in front of this screen."""
    p = S("tv"); wd = lambda co, no: mix(rgb(0x85502a)[None] * (1 + .10 * np.sin(co[:, 2] * 46 + 5 * fbm(co * np.array([.5, 1, 2.2]), 2)))[:, None], rgb(0x4a2812)[None], ss(.1, -.9, no[:, 2]) * .6)
    rbox(p, 1.98, .80, 1.44, T((0, -.10, 1.25)), wd, WOOD, .13, 4); fr = T((-.15, .31, 1.30)); n = 36
    se = lambda a, w, h, e=.42: (w * math.copysign(abs(math.cos(a)) ** e, math.cos(a)), h * math.copysign(abs(math.sin(a)) ** e, math.sin(a)))
    rings = [(.80, .59, -.03), (.79, .58, .085), (.755, .55, .115), (.715, .51, .095), (.695, .495, .05)]; vs = [fr @ Vector((x, y, z)) for w, h, y in rings for x, z in [se(j / n * TAU, w, h) for j in range(n)]]
    p.mesh(vs, [(r * n + j, (r + 1) * n + j, (r + 1) * n + (j + 1) % n, r * n + (j + 1) % n) for r in range(4) for j in range(n)], mottle(0xc9a050, .1, 5), METAL, None, True, .8, True)
    S_ = [fr @ Vector((x, y, z)) for w, h, y in ((.70, .50, .05), (.45, .32, .072)) for x, z in [se(j / n * TAU, w, h) for j in range(n)]]; p._out(p.mesh(S_ + [fr @ Vector((0, .080, 0))], [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [(n + j, n + (j + 1) % n, 2 * n) for j in range(n)], 0x1a2430, WET), (0, 1, 0))
    for z, a in ((1.55, .6), (1.20, -.5)): m = T((.80, .30, z)) @ rx(-PI / 2); p.lathe([(.125, 0), (.125, .03), (.11, .045), (1e-5, .045)], 0x3a2412, PLASTIC, 18, m); p.lathe([(.088, .04), (.085, .11), (.06, .125), (1e-5, .125)], GOLD, METAL, 14, m).data.set_sharp_from_angle(angle=.5); p.box(.020, .02, .085, .80 + math.sin(a) * .03, .435, z + math.cos(a) * .03, INK, PLASTIC, 0, ry(a))
    for i in range(4): p.tube([(.70, .305, .92 - i * .06), (.90, .305, .92 - i * .06)], .017, 0x3a2412, MATTE, 5)
    for sx in (-1, 1):
        for sy in (.14, -.34): p.lathe([(.075, .57), (.085, .52), (.05, .10), (.055, .0), (1e-5, .0)], 0x5a3014, WOOD, 11, T((sx * .78, sy, 0))); p.ring(.056, .016, GOLD, METAL, 11, 5, T((sx * .78, sy, .10)))
        d = Vector((sx * .48, 0, .88)).normalized(); a = Vector((sx * .05, -.10, 1.99)); p.tube([a, a + d * .45], .022, 0xb0b6c0, METAL, 7); p.tube([a + d * .44, a + d * .92], .014, 0xd0d4da, METAL, 6); p.ball(*(a + d * .94), .045, .045, .045, 0xc8281e, PLASTIC, 12, 8)
    p.lathe([(.20, 1.955), (.19, 2.0), (.12, 2.05), (1e-5, 2.06)], 0x3a2412, PLASTIC, 18, T((0, -.10, 0)))
    rbox(p, 1.5, .10, 1.0, T((0, -.50, 1.25)), 0x3a2618, MATTE, .04, 2); [p.box(.9, .02, .035, 0, -.552, 1.0 + i * .12, 0x17100c, MATTE, 0) for i in range(4)]; p.rope([(.45, -.53, .85), (.6, -.60, .6), (.5, -.58, .2), (.75, -.53, .03)], .020, INK, PLASTIC, 5, 4); return p


def pause():
    """The button he presses on the whole street."""
    p = S("pause", 1.2); rbox(p, 1.48, .12, 1.38, T((0, -.10, 0)), mottle(0x3a2f78, .08, 3), PLASTIC, .055, 4); n = 44; se = lambda a, w, h, e=.36: (w * math.copysign(abs(math.cos(a)) ** e, math.cos(a)), h * math.copysign(abs(math.sin(a)) ** e, math.sin(a)))
    loop(p, [(x, -.035, z) for x, z in [se(i / n * TAU, .665, .615) for i in range(n)]], .032, GOLD, METAL, 6)
    for s in (-1, 1): rbox(p, .30, .15, .98, T((s * .30, .01, 0)), lambda co, no: mix(rgb(SNOW)[None], rgb(0xa9a6bc)[None], ss(.3, -.55, co[:, 2]) * .7), PLASTIC, .07, 4)
    X, Z = (-.68, -.42, -.18, .18, .42, .68), (-.64, -.44, .44, .64)   # the face, cut round the bars: one big piece counts as hidden behind them
    for i in range(5):
        for j in range(3):
            if not (i in (1, 3) and j == 1): qd(p, lambda x, z: Vector((x, -.0385, z)), X[i], X[i + 1], Z[j], Z[j + 1], 0x5a48c0, PLASTIC)
    for x in (-1, 1): [p.lathe([(.045, 0), (.04, .02), (1e-5, .025)], GOLD2, METAL, 10, T((x * .60, -.04, z * .55)) @ rx(-PI / 2)) for z in (-1, 1)]
    return p


# ================================================================== the Deep Friar
ROBE, ROBE2, ROPE, ROPE2, FRY, FRY2, SKF = 0x85502a, 0x4e2c14, 0xd8bc80, 0xa8884e, 0xf4b62a, 0xc07410, 0xe09a70


def onefry(p, m, L, w, bend=.0, seg=3):
    """A crispy fry from 0 along m's z: square with soft edges, a little bent, brown at its ends."""
    vs = []; K8 = ((-1, -.80), (-.80, -1), (.80, -1), (1, -.80), (1, .80), (.80, 1), (-.80, 1), (-1, .80))
    for j in range(seg + 1):
        t = j / seg; r = w * (.5 if 0 < j < seg else .42); vs += [(x * r + bend * L * t * t, y * r, L * t) for x, y in K8]
    fs = [(j * 8 + i, j * 8 + (i + 1) % 8, (j + 1) * 8 + (i + 1) % 8, (j + 1) * 8 + i) for j in range(seg) for i in range(8)] + [tuple(reversed(range(8))), tuple(seg * 8 + i for i in range(8))]
    w_ = (p.M @ m).inverted(); return p.mesh(vs, fs, lambda co, no: mix(rgb(FRY)[None] * (1 + .12 * fbm(co, 9))[:, None], rgb(FRY2)[None], ss(.55, 1.0, np.abs(np.array([(w_ @ Vector(c)).z for c in co]) / L * 2 - 1)) * .75), MATTE, m, True, .7)


def friar():
    p = S("friar", FINE); wv = lambda a: np.sin(a * 13 + .6 * np.sin(a * 3))
    def f(q):
        q.lathe([(1e-5, .09), (1.03, .09), (1.06, .16), (1.0, .42), (.93, .8), (.88, 1.2), (.80, 1.5), (1e-5, 1.5)], 0, 0, 48); q.ball(0, .09, 1.74, .86, .76, .68, seg=32, rings=18); q.ball(0, -.02, 2.15, .62, .48, .30, seg=22, rings=12)
        for s in (-1, 1): q.ball(s * .75, 0, 2.15, .21, .215, .205, seg=16); q.tube([(s * .3, 0, 2.15), (s * .72, 0, 2.15)], [.26, .21], 0, 0, 14)
    def drape(co, no): a = np.arctan2(co[:, 0], co[:, 1]); return .040 * wv(a) * ss(1.30, .5, co[:, 2]) + .015 * np.sin(a * 15 + co[:, 2] * 5) * ss(1.45, 1.7, co[:, 2]) * ss(2.1, 1.8, co[:, 2]) - .045 * ss(.10, .0, np.abs(co[:, 2] - 1.42))
    def wool(co, no): c = mix(rgb(ROBE)[None] * (1 + .13 * fbm(co, 4))[:, None], rgb(ROBE2)[None], ss(.9, .05, co[:, 2]) * .55); return mix(c, rgb(ROBE2)[None], .45 * ss(.2, -1, wv(np.arctan2(co[:, 0], co[:, 1]))) * ss(1.3, .6, co[:, 2]))
    rb = p.clay(f, wool, CLOTH, 2300, .048, 2, drape); on = Skin(rb)
    loop(p, [h + h.normalized() * .005 for h in [on.round(a, .17)[0] for a in [i / 72 * TAU for i in range(72)]]], .030, ROBE2, CLOTH, 5)
    p.patch(on, [on.round(a, z)[0] for a, z in ((-1.05, .75), (-.92, .77), (-.80, .78), (-.79, .64), (-.78, .50), (-.90, .48), (-1.02, .47), (-1.04, .61))], 0xa87444, CLOTH, .024); [p.tube([on.round(a, z)[0] * 1.03, on.round(a + da, z + dz)[0] * 1.03], .010, ROPE, CLOTH, 4) for a, z, da, dz in ((-1.0, .80, .0, -.07), (-.90, .81, .0, -.07), (-.74, .70, -.08, 0), (-.74, .58, -.08, 0), (-1.0, .44, 0, .07), (-.88, .45, 0, .07), (-1.10, .68, .08, 0), (-1.08, .55, .08, 0))]
    # the apron and the week's menu on it
    half = lambda z: .36 + .10 * float(ss(1.9, 1.3, z)); ap, af = sheet_on(p, on, 14, 16, half, .62, 2.06, lambda co, no: mix(rgb(0xcac5b6)[None] * (1 + .05 * fbm(co, 4))[:, None], rgb(0xb89a5c)[None], ss(.05, .35, fbm(co, 2.6, 7)) * .5), CLOTH, .030, .022, None, .010); ao = Skin(ap, rb)
    for u in (0, 1): p.tube([Vector(af(u, i / 20)) + Vector((0, .006, 0)) for i in range(21)], .014, 0xa8281e, CLOTH, 5)
    for v in (0, 1): p.tube([Vector(af(i / 16, v)) + Vector((0, .006, 0)) for i in range(17)], .016, 0xa8281e, CLOTH, 5)
    print_(p, ao, "FRY", .27, 0, 1.87, 0xa8281e, CLOTH, .018, 1, 0, 2); print_(p, ao, "DAY", .21, 0, 1.66, 0xa8281e, CLOTH, .018, 1, 0, 2)
    for i, (x, z, r, c) in enumerate(((.26, 1.18, .085, 0xb8221a), (.31, 1.06, .04, 0xb8221a), (-.27, 1.62, .05, 0xc8921c), (-.22, .95, .09, 0xc09a40), (.12, .82, .05, 0xb8221a))): p.blot(ao, ao.front(x, z)[0], r, c, WET, .016, 14, i)
    p.ribbon(ao, [ao.front(.25, z)[0] for z in (1.14, 1.02, .93)], [.05, .035, .045], 0xb8221a, WET, .018, 3)
    for s in (-1, 1): p.ribbon(on, [(s * .35, .6, 2.05), (s * .36, .40, 2.28), (s * .33, .1, 2.42)], .06, 0xcac5b6, CLOTH, .018, 4, True)
    # the rope: two strands, three knots, and the salt he swears by
    belt = Skin(rb, ap); ring = [belt.round(a, 1.42)[0] * 1.0 + Vector((math.sin(a) * .035, math.cos(a) * .035, 0)) for a in [i / 40 * TAU for i in range(41)]]; twist(p, ring, .036, .038, ROPE, ROPE2, CLOTH, 19, 114, True, 5)
    k = belt.round(.34, 1.42)[0] + Vector((.03, .08, 0)); p.clay(lambda q: [q.ball(*k, .085, .07, .075), q.tube([k + Vector((-.08, 0, .04)), k + Vector((.08, .02, -.04))], .045, 0, 0, 10)], mottle(ROPE, .15, 9), CLOTH, 150, .020, 1, lambda co, no: .008 * np.sin(co[:, 2] * 90 + co[:, 0] * 60))
    for s, L in ((-1, .58), (1, .74)):
        e = [k + Vector((s * .03, 0, 0)), k + Vector((s * .06, .035, -L * .4)), k + Vector((s * .05, .03, -L))]; twist(p, smooth(e, 5), .022, .024, ROPE, ROPE2, CLOTH, 5, 28, False, 5)
        for t in ((.5, .78) if s > 0 else (.7,)): q = e[1].lerp(e[2], (t - .4) / .6); p.ball(*q, .050, .050, .042, ROPE, CLOTH, 10, 7)
        p.lathe([(.030, .03), (.045, 0), (.060, -.11), (1e-5, -.10)], ROPE2, CLOTH, 10, T(e[2])); p.ring(.036, .012, ROPE, CLOTH, 10, 5, T(e[2]))
    h = belt.round(-.85, 1.42)[0] * 1.0; h += Vector((h.x, h.y, 0)).normalized() * .11; h.z = 1.34; m = T(h) @ ry(-.12); p.rope([h + Vector((0, 0, .12)), h + Vector((-.02, .03, .05)), h], .014, ROPE2, CLOTH, 5, 3); p.lathe([(1e-5, -.32), (.085, -.32), (.095, -.29), (.075, -.10), (.07, -.09)], 0xb8c4cc, GLASS, 12, m); p.lathe([(.075, -.10), (.080, -.08), (.075, -.02), (.04, .0), (1e-5, .005)], STEEL, METAL, 12, m)
    # the cowl round his neck, its point behind
    def cowl(q):
        pts = [(math.sin(a) * .43, .03 + math.cos(a) * .36, 2.44 - .09 * math.cos(a)) for a in [i / 28 * TAU for i in range(29)]]; q.tube(pts, [.155 + .02 * math.cos(i * 1.9) for i in range(29)], 0, 0, 12); q.tube([(0, -.30, 2.56), (0, -.50, 2.44), (0, -.62, 2.14), (0, -.64, 1.90)], [.26, .25, .17, .03], 0, 0, 16); q.ball(0, 0, 2.40, .36, .32, .10, seg=18)
    p.clay(cowl, lambda co, no: mix(rgb(0x9a6034)[None] * (1 + .12 * fbm(co, 4))[:, None], rgb(ROBE2)[None], ss(.1, -.9, no[:, 2]) * .7), CLOTH, 860, .036, 2, lambda co, no: .016 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 11 + co[:, 2] * 12)); return p


def friarskull(p):
    def head(q):
        q.tube([(0, .0, 2.34), (0, .04, 2.65)], [.30, .34], 0, 0, 18); q.ball(0, -.01, 3.03, .475, .45, .43, seg=26, rings=16); q.ball(0, .06, 2.74, .45, .40, .25, seg=24, rings=12); q.ball(0, .12, 2.60, .36, .31, .14, seg=18)
        for s in (-1, 1): q.ball(s * .27, .29, 2.83, .175, .15, .145, seg=16); q.ball(s * .485, -.02, 2.94, .06, .10, .125, seg=12)
        q.ball(0, .41, 2.66, .12, .085, .085, seg=12)
    def sk(co, no): c = mix(rgb(SKF)[None] * (1 + .06 * fbm(co, 4))[:, None], rgb(0xbc7048)[None], ss(.0, -.9, no[:, 2]) * .55); r = np.hypot((np.abs(co[:, 0]) - .30) / .15, (co[:, 2] - 2.85) / .12); c = mix(c, rgb(0xe0503c)[None], .75 * ss(1.1, .2, r) * (co[:, 1] > .1)); return mix(c, rgb(0xf0c0a0)[None], .6 * ss(3.38, 3.46, co[:, 2]))
    return p.clay(head, sk, SKIN, 1400, .030, 2, lambda co, no: -.026 * ss(.045, 0, np.abs(co[:, 2] - 2.655 - .25 * co[:, 0] ** 2)) * ss(-.1, .12, co[:, 1]) * ss(.10, .2, np.abs(co[:, 0])))


def friarhead():
    """A face that has never turned down a second helping."""
    p = S("friarhead", FINE); hn = Skin(friarskull(p))
    p.clay(lambda q: [q.tube([(0, .40, 3.05), (0, .48, 2.97)], [.05, .075], 0, 0, 12), q.ball(0, .515, 2.92, .125, .115, .10, seg=14)] + [q.ball(s * .095, .46, 2.90, .055, .065, .05) for s in (-1, 1)], lambda co, no: mix(rgb(SKF)[None], rgb(0xd8402e)[None], ss(3.04, 2.92, co[:, 2]) * .8), SKIN, 270, .021, 2)
    eyes(p, "friar", look=lambda s: (-s * .06, .05), iris=0x4a7ab0, lid=0xc98058, lidk=SKIN, up=.50, low=.28, slant=lambda s: s * .16, seg=18)
    for s in (-1, 1):
        p.clay(lambda q: q.tube([(s * .07, .46, 3.235), (s * .18, .44, 3.30), (s * .33, .33, 3.25), (s * .37, .29, 3.20)], [.030, .046, .038, .012], 0, 0, 10), mottle(0xb06a1c, .2, 12), HAIR, 150, .018, 1, lambda co, no: .005 * np.sin(co[:, 0] * 75))
        [p.tube([hn.front(s * x, z)[0] + Vector((0, .002, 0)) for x, z in l], [.002, .007, .002], 0xa85838, SKIN, 5) for l in (((.335, 3.12), (.365, 3.14), (.395, 3.15)), ((.34, 3.075), (.37, 3.078), (.40, 3.075)))]
        p.tube(smooth([(s * .525, .03, 3.02), (s * .545, -.03, 3.03), (s * .545, -.08, 2.96), (s * .53, -.04, 2.89)], 3), .014, 0xbc7048, SKIN, 6)
    mouth(p, hn, .0, 2.775, .175, .040, .055, 0xb8604a, .017, 7, 0, None, .012)   # a grin full of teeth
    # his ring of hair, freshly fried
    rd = random.Random(11)
    for row, (r0, L0, tl, cnt) in enumerate(((.455, .46, .42, 24), (.40, .52, .16, 18))):
        for i in range(cnt):
            a = .72 + (i + .5 * (row % 2)) / (cnt - 1 + .5 * (row % 2)) * (TAU - 1.44); x, y = math.sin(a), math.cos(a); L = L0 * rd.uniform(.78, 1.22); d = Vector((x * (tl + rd.uniform(-.14, .14)), y * (tl + rd.uniform(-.14, .14)), 1)).normalized(); z = 3.06 if row == 0 else 3.16
            onefry(p, T((x * r0 * 1.02, y * r0 * .97 - .01, z)) @ aim(d) @ rz(rd.uniform(-.5, .5)), L, .105, rd.uniform(-.13, .13))
    c = [Vector((.03 + math.cos(w) * .075, .29 + .010 * w + math.sin(w) * .075, 3.37 + .0135 * w)) for w in [i * .42 for i in range(40)]]; p.tube([Vector((.06, .24, 3.30))] + c, [.024] + [.030 - .0003 * i for i in range(40)], lambda co, no: rgb(FRY)[None] * (1 + .15 * fbm(co, 12))[:, None], MATTE, 6); return p   # one of them is curly


def friarleg():
    """A bare foot in a sandal; the robe hides the rest."""
    p = S("friarleg", FINE); H = -.35; tx = ((-.10, .036), (-.05, .042), (0, .046), (.05, .042), (.10, .036))
    def f(q): q.tube([(0, 0, .12), (0, 0, -.12), (0, .0, -.24)], [.14, .115, .10], 0, 0, 14); q.ball(0, .03, H + .095, .115, .17, .075, seg=14); q.ball(0, .17, H + .085, .135, .12, .060, seg=14); [q.ball(x, .29 - abs(x) * .35, H + .075, r, r * 1.25, r, seg=10, rings=8) for x, r in tx]
    c = p.clay(f, under(SKF, 0xbc7048), SKIN, 560, .018, 1); on = Skin(c); sole(p, H, 20, .165, .09, .23, .27, .05, 0x5a3418); [p.ball(x, .335 - abs(x) * .35 + r * .2, H + .092, .018, .012, .014, 0xf0c8b0, WET, 8, 5) for x, r in tx]
    L = 0x6a3c1a
    for y, w in ((.19, .05), (.10, .05)): p.ribbon(on, [on.near((x, y, H + .25 - abs(x) * .9))[0] for x in (-.15, -.09, 0, .09, .15)], w, L, CLOTH, .022, 3, True)
    p.ribbon(on, [on.round(a, H + .175)[0] for a in [i / 20 * TAU for i in range(21)]], .045, L, CLOTH, .020, 1, True, soft=False); p.ribbon(on, [(0, .28, H + .15), (0, .16, H + .22), (0, .1, H + .25)], .035, L, CLOTH, .030, 3, True); p.stud(on, (0, .2, H + .24), .030, .045, GOLD, METAL, 10); return p


def friararm(s):
    def f():
        p = S("friararm" + ("l" if s > 0 else ""), FINE)
        def sl(q): q.ball(0, 0, 0, .215, .215, .205, seg=20); q.tube([(0, 0, 0), (0, -.01, -.28), (0, -.02, -.48), (0, -.04, -.68)], [.215, .20, .205, .265], 0, 0, 20)
        p.clay(sl, mottle(ROBE, .14, 4, ROBE2, -.75, -.3), CLOTH, 640, .030, 1, lambda co, no, g=folds(8, .026, 8): .020 * np.sin(np.arctan2(co[:, 0], co[:, 1] + .03) * 8 + co[:, 2] * 5) * ss(-.35, -.6, co[:, 2]) + g(co) * ss(-.08, -.2, co[:, 2]) * ss(-.55, -.4, co[:, 2]))
        p.ring(.245, .030, 0x9a6034, CLOTH, 24, 6, T((0, -.04, -.68))); p.clay(lambda q: q.tube([(0, -.02, -.55), (0, .02, -.76)], [.10, .085], 0, 0, 14), under(SKF, 0xbc7048), SKIN, 100, .024, 1)
        hm = T((0, .025, -.68)) @ (rx(.08) if s < 0 else I4); p.hand(hm, s, under(SKF, 0xbc7048), SKIN, 1.04, "fist" if s > 0 else "open", 560)
        if s < 0: nails(p, hm, s, 1.04, 0xf0c8b0); return p
        # the basket, straight from the oil
        z = -.90; p.tube([(0, -.13, z), (0, .5, z), (0, .97, z)], [.036, .034, .030], 0x3a2412, WOOD, 9); p.tube([(0, .45, z), (0, .98, z)], .042, STEEL, METAL, 9); p.ring(.036, .012, STEEL, METAL, 10, 5, T((0, -.15, z)) @ ry(PI / 2))
        b = T((0, 1.20, z)); W_ = 0xb4bac2; p.lathe([(1e-5, -.15), (.19, -.15), (.215, -.10), (.235, .10)], 0x77642e, METAL, 16, b)
        for zz, r in ((-.145, .20), (-.06, .228), (.03, .240), (.125, .255)): p.ring(r, .012 if zz < .1 else .020, W_, METAL, 20, 5 if zz > .1 else 4, b @ T((0, 0, zz)))
        for i in range(16): a = i / 16 * TAU; p.tube([b @ Vector((math.cos(a) * r, math.sin(a) * r, h)) for r, h in ((.19, -.15), (.228, -.06), (.25, .125))], .009, W_, METAL, 4)
        rd = random.Random(5)
        for i in range(13): a = i * 2.4; r = .17 * math.sqrt(i / 13); d = Vector((math.cos(a) * .35 * (r / .12), math.sin(a) * .35 * (r / .12), 1)).normalized(); onefry(p, b @ T((math.cos(a) * r, math.sin(a) * r, -.03)) @ aim(d) @ rz(i), rd.uniform(.20, .31), .062, rd.uniform(-.1, .1), 2)
        return p
    return f


def fry():
    """Two metres of potato, crinkle cut."""
    p = S("fry"); n = 28; vs = []; L = 1.03
    for j in range(n + 1):
        t = j / n * 2 - 1; e = (.80 if j in (0, n) else 1) * (.160 + .013 * math.cos(j * PI / 2 * 2 / 1.0)); dx, dz = .035 * math.sin(t * 2.4), .030 * math.cos(t * 2.0) - .015
        vs += [(x * e + dx, t * L, z * e + dz) for x, z in ((-1, -.72), (-.72, -1), (.72, -1), (1, -.72), (1, .72), (.72, 1), (-.72, 1), (-1, .72))]
    def c(co, no): q = mix(rgb(FRY)[None] * (1 + .12 * fbm(co, 5))[:, None], rgb(FRY2)[None], ss(.62, 1.03, np.abs(co[:, 1])) * .75); return mix(q, rgb(0xf0c860)[None], .45 * (np.round((co[:, 1] / L + 1) / 2 * n) % 2 == 0))
    p.mesh(vs, [(j * 8 + i, (j + 1) * 8 + i, (j + 1) * 8 + (i + 1) % 8, j * 8 + (i + 1) % 8) for j in range(n) for i in range(8)] + [tuple(range(8)), tuple(n * 8 + i for i in reversed(range(8)))], c, MATTE, None, True, .75, True); on = Skin(p.parts[-1][0])
    rd = random.Random(2)
    for i in range(14): y = rd.uniform(-.9, .9); q, no = on.ray((rd.uniform(-.11, .11), y, 1), (0, 0, -1)); rbox(p, .030, .030, .022, T(q + no * .006) @ rz(i), SNOW, WET, .006, 1, ("-z",)) if i < 10 else p.blot(on, q, .06, 0xa8560c, MATTE, .008, 9, i)
    return p


def pot():
    """Boiling oil, straight off his stove."""
    p = S("pot"); I_ = 0x3c414e
    b = p.lathe([(1e-5, .0), (.56, .0), (.645, .04), (.685, .14), (.695, .35), (.685, .70), (.72, .74), (.725, .79), (.69, .81), (.645, .79), (.64, .72)], lambda co, no: mix(rgb(I_)[None] * (1 + .12 * fbm(co, 4))[:, None], rgb(0x23262f)[None], ss(.3, .0, co[:, 2]) * .7), METAL, 30); b.data.set_sharp_from_angle(angle=.9); on = Skin(b)
    p.lathe([(.66, .735), (.45, .765), (.2, .772), (1e-5, .775)], lambda co, no: mix(rgb(0xe8980e)[None], rgb(0xf8c038)[None], ss(.0, .3, fbm(co, 4))), WET, 26)
    for i, (x, y, r) in enumerate(((.2, .25, .12), (-.3, .1, .09), (.05, -.3, .11), (-.15, .42, .07), (.43, -.1, .08), (-.42, -.25, .07))): p.ball(x, y, .765, r, r, r * .8, 0xf8cc58, WET, 12, 8)
    for x, y, a, t in ((-.05, .05, .5, .5), (.3, .0, 2.0, .6), (-.25, -.12, 3.9, .45)): onefry(p, T((x, y, .66)) @ aim((math.cos(a) * t, math.sin(a) * t, 1)), .42, .10, .05)
    for s in (-1, 1): p.tube(smooth([(s * .66, .13, .60), (s * .88, .14, .62), (s * 1.02, .08, .62), (s * 1.02, -.08, .62), (s * .88, -.14, .62), (s * .66, -.13, .60)], 3), .045, 0x23262f, METAL, 7); [p.stud(on, (s * .7, y, .60), .045, .04, STEEL, METAL, 9) for y in (-.13, .13)]
    for a, L in ((.75, .34), (2.6, .25), (-1.1, .42), (-2.2, .2)): c = [on.round(a, z)[0] for z in (.79, .68, .70 - L * .6, .70 - L)]; p.ribbon(on, c, [.15, .08, .06, .10], 0xe89a14, WET, .035, 4)
    for s in (-1, 1): e = on.front(s * .17, .42)[0]; p.eye(T(e) @ rz(-s * .24) @ D(.095, .05, .10), (0, .15), iris=None, white=SNOW, lid=0x4c5262, lidk=METAL, up=.45, slant=-s * .45, pupil=.45, seg=10)
    p.tube(smooth([on.front(x, z)[0] + Vector((0, .01, 0)) for x, z in ((-.17, .20), (-.09, .25), (0, .22), (.09, .25), (.17, .20))], 2), .018, 0x15161c, MATTE, 5); return p


def bun():
    """The burger that rolls."""
    p = S("bun"); B_, B2 = 0xc87828, 0x8a4410
    crust = lambda co, no: mix(mix(rgb(B_)[None] * (1 + .08 * fbm(co, 4))[:, None], rgb(B2)[None], ss(.6, 1.0, no[:, 2]) * .45), rgb(0xe8c890)[None], ss(.2, -.5, no[:, 2]) * .9)
    top = p.lathe([(1e-5, .78), (.66, .78), (.735, .83), (.745, .93), (.72, 1.01), (.69, 1.08), (.55, 1.22), (.33, 1.31), (1e-5, 1.34)], crust, MATTE, 26); p.lathe([(1e-5, .07), (.64, .07), (.715, .12), (.73, .24), (.69, .36), (1e-5, .38)], lambda co, no: mix(rgb(0xd89038)[None], rgb(0xe8c890)[None], ss(.2, .8, no[:, 2])), MATTE, 26)
    p.clay(lambda q: q.lathe([(1e-5, .35), (.70, .35), (.765, .41), (.765, .58), (.71, .65), (1e-5, .65)], 0, 0, 30), lambda co, no: mix(rgb(0x6a3418)[None], rgb(0x35170a)[None], ss(-.1, .3, fbm(co, 9))), MATTE, 300, .04, 1, rough(.028, 11))
    n = 48; w = lambda i: .045 * math.sin(i * 1.31) + .02 * math.sin(i * TAU / n * 5); p.mesh([(math.cos(i / n * TAU) * r, math.sin(i / n * TAU) * r, z + (w(i) if r > .7 else 0) - d) for r, z, d in ((.55, .76, 0), (.72, .745, 0), (.805, .70, 0), (.805, .70, .03), (.6, .70, .03)) for i in range(n)], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(4) for i in range(n)], lambda co, no: mix(rgb(0x3f8a2a)[None], rgb(0x8cc048)[None], ss(.68, .80, np.hypot(co[:, 0], co[:, 1])) * .8), LEAF, None, True, None, True)
    ch = [(math.cos(a) * r, math.sin(a) * r, z) for a, r, z in [(i / 8 * TAU + .2, (.70 if i % 2 else .90), (.685 if i % 2 else .53)) for i in range(8)]]; p._out(p.mesh(ch + [(0, 0, .69)], [(i, (i + 1) % 8, 8) for i in range(8)], 0xe89c14, WET), (0, 0, 1)); p.mesh([c for c in ch] + [(x * .97, y * .97, z - .035) for x, y, z in ch], [(i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8) for i in range(8)], 0xc87c0c, WET, None, True, None, True)
    for a in (.4, 1.9, 3.3, 5.0): p.lathe([(1e-5, .715), (.25, .715), (.265, .74), (.25, .77), (1e-5, .77)], 0xb8281e, WET, 14, T((math.cos(a) * .50, math.sin(a) * .50, .0)))
    on = Skin(top)
    for i in range(30): e = .22 + .78 * math.sqrt((i + .5) / 30); a = i * 2.39996; c, no = on.ray((math.cos(a) * e * .66, math.sin(a) * e * .66, 3), (0, 0, -1)); p.ball(*c, .030, .017, .013, 0xe8d8a8, MATTE, 5, 3, aim(no) @ rz(a * 3))
    return p


def bell():
    """Ring for service."""
    p = S("bell"); p.lathe([(1e-5, .0), (.70, .0), (.745, .03), (.75, .10), (.72, .15), (.64, .19), (1e-5, .20)], lambda co, no: mix(rgb(0x5a3014)[None], rgb(0x33180a)[None], ss(-.1, .3, fbm(co * np.array([1, 4, 4]), 3))), WOOD, 32); p.ring(.752, .017, GOLD, METAL, 32, 5, T((0, 0, .075)))
    d = p.lathe([(.60, .165), (.665, .17), (.68, .24), (.655, .28), (.64, .40), (.585, .57), (.53, .655), (.47, .72), (.39, .775), (.30, .815), (.14, .85), (1e-5, .855)], lambda co, no: mix(rgb(0xf0b428)[None] * (1 + .06 * fbm(co, 3))[:, None], rgb(0xb07410)[None], ss(.45, .2, co[:, 2]) * .6), METAL, 34); on = Skin(d); p.ring(.655, .018, 0xb07410, METAL, 32, 5, T((0, 0, .30)))
    p.lathe(rd([(.13, .83), (.12, .88), (.06, .90), (.055, 1.0), (.13, 1.02), (.155, 1.07), (.13, 1.13), (1e-5, 1.17)], 1), 0xd89a18, METAL, 18)
    for s in (-1, 1): e = on.front(s * .17, .55)[0]; p.eye(T(e) @ rx(.35) @ rz(-s * .25) @ D(.095, .06, .115), (0, .1), iris=None, white=SNOW, lid=0xc8881a, lidk=METAL, up=.55, slant=s * .1, pupil=.50, seg=10)
    mouth(p, on, 0, .335, .13, .045, .035, 0x9a6410, .014, 0, 0, 0xd05a60, .012, METAL, 18); return p


# ================================================================== the Game Ogre
GRN, GRN2, HOOD, HOOD2, TRK = 0x5f9a38, 0x3a6a20, 0x5636c0, 0x341e80, 0x38406a


def ogre():
    p = S("ogre", FINE); cot = under(HOOD, HOOD2, .10, 3, .7)
    def f(q):
        q.ball(0, -.02, 1.55, .90, .60, .60, seg=32, rings=18); q.ball(0, -.03, 2.10, .92, .58, .58, seg=32, rings=18); q.tube([(0, -.02, 1.10), (0, -.02, 1.4)], [.66, .74], 0, 0, 24); q.ball(0, -.08, 2.55, .72, .46, .26, seg=22, rings=12)
        for s in (-1, 1): q.ball(s * .985, -.0, 2.49, .262, .27, .262, seg=18); q.tube([(s * .4, -.03, 2.42), (s * .95, -.01, 2.48)], [.36, .27], 0, 0, 16)
        q.box(1.5, .6, 1.44, 0, .24, 1.87, 0, 0, 0)
    bd = p.clay(f, cot, CLOTH, 2000, .048, 3, lambda co, no, g=folds(4, .034, 5, 3): g(co) * ss(.45, .25, co[:, 1]) * ss(1.06, .95, np.abs(co[:, 0]))); on = Skin(bd)
    p.clay(lambda q: q.tube([(math.sin(a) * .74, -.02 + math.cos(a) * .55, 1.10) for a in [i / 32 * TAU for i in range(33)]], .085, 0, 0, 12), mottle(HOOD2, .1, 5), CLOTH, 620, .032, 1, lambda co, no: .014 * np.sin(np.arctan2(co[:, 0], co[:, 1]) * 34)); p.ball(0, -.02, 1.08, .68, .50, .10, TRK, CLOTH, 22, 8)
    print_(p, on, "GG", .66, 0, 1.95, GOLD, CLOTH, .020, -1, 0, 3); p.ribbon(on, [on.front(x, 1.48, -1)[0] for x in (-.5, -.25, 0, .25, .5)], .05, GOLD, CLOTH, .018, 4, True)
    # ------ the machine in his belly. The picture itself is a mesh of the code: 1.08 x .78 at (0, 2.08), y = .672
    Zc, yb = 2.07, .655; n = 48; se = lambda a, w, h, e=.30: (w * math.copysign(abs(math.cos(a)) ** e, math.cos(a)), h * math.copysign(abs(math.sin(a)) ** e, math.sin(a)))
    def frame(rings, col, k, z=Zc, sharp=.8):
        vs = [(x, y, z + b) for w, h, y in rings for x, b in [se(j / n * TAU, w, h) for j in range(n)]]; return p.mesh(vs, [(r * n + j, (r + 1) * n + j, (r + 1) * n + (j + 1) % n, r * n + (j + 1) % n) for r in range(len(rings) - 1) for j in range(n)], col, k, None, True, sharp, True)
    frame([(.72, .53, .45), (.735, .545, .70), (.72, .53, .755), (.66, .485, .765), (.605, .445, .74), (.575, .415, .66)], mottle(0x2c2640, .1, 4), PLASTIC); loop(p, [(x, .735, Zc + z) for x, z in [se(j / n * TAU, .735, .545) for j in range(n)]], .028, 0xe8a81c, PLASTIC, 6)
    p._out(p.mesh([(x, yb, Zc + z) for x, z in [se(j / n * TAU, .60, .44) for j in range(n)]], [tuple(range(n))], 0x10202a, WET), (0, 1, 0))
    for x0, x1, z0, z1 in ((.13, .29, 2.14, 2.28), (-.29, -.13, 2.14, 2.28), (-.25, .25, 1.86, 1.94)): p._out(p.mesh([(x0, yb + .004, z0), (x1, yb + .004, z0), (x1, yb + .004, z1), (x0, yb + .004, z1)], [(0, 1, 2, 3)], 0x2f7a58, PLASTIC), (0, 1, 0))   # the face of the set when the picture fails
    for s in (-1, 1): [p.hexbolt(T((s * .665, .755, Zc + z)) @ rx(-PI / 2), .026, STEEL) for z in (-.42, .42)]
    # where the sweater was cut for it: big stitches
    for i in range(24):
        a = (i + .5) / 24 * TAU; x, z = se(a, .80, .62, .35)
        if Zc + z < 1.52 or Zc + z > 2.55: continue
        x1, z1 = se(a, .735, .56, .35); c, c1 = on.front(x * 1.03, Zc + z)[0], Vector((x1, .69, Zc + z1)); p.tube([c, c.lerp(c1, .5) + Vector((0, .03, 0)), c1], .015, 0xe8d8b0, CLOTH, 5)
    # the marquee
    rbox(p, 1.16, .16, .18, T((0, .68, 2.675)) @ rx(-.10), 0xc8281e, PLASTIC, .04, 3); p.text("GAME OGRE", .150, T((0, .767, 2.675)) @ rx(-.10), 0xffe08a, PLASTIC, 0, 2)
    # the controls
    sh = T((0, .76, 1.375)) @ rx(-.30); rbox(p, 1.36, .50, .15, sh, mottle(0xe0a01c, .08, 4), PLASTIC, .05, 3); rbox(p, 1.22, .38, .02, sh @ T((0, -.01, .078)), 0x2c2640, PLASTIC, .008, 1)
    j = sh @ T((-.36, 0, .08)); p.lathe([(.115, 0), (.11, .025), (.05, .045), (1e-5, .045)], 0x17141f, PLASTIC, 16, j); p.tube([j @ Vector((0, 0, .03)), j @ Vector((.02, .03, .22))], .026, STEEL, METAL, 8); p.ball(*(j @ Vector((.024, .035, .27))), .095, .095, .095, 0xd8281e, PLASTIC, 18, 12); p.ball(*(j @ Vector((-.01, .075, .32))), .022, .018, .018, SNOW, WET, 7, 5)
    for i, c in enumerate((0xd8281e, 0x22b04a, 0x2a9ad8)):
        for r in (0, 1): m = sh @ T((.06 + i * .19 + r * .04, -.085 + r * .17, .085)); p.lathe([(.078, 0), (.078, .018), (.060, .022)], 0x17141f, PLASTIC, 14, m); p.lathe([(.058, .01), (.056, .045), (.04, .058), (1e-5, .060)], c if r == 0 else (0xe8c020, 0xe06a1c, 0xb848c8)[i], PLASTIC, 14, m)
    rbox(p, .74, .10, .22, T((0, .60, 1.19)), 0x4a4860, METAL, .03, 2)
    for s in (-1, 1):
        rbox(p, .17, .03, .13, T((s * .18, .655, 1.19)), 0xb8281e, PLASTIC, .02, 2); p.box(.018, .02, .075, s * .18, .668, 1.195, 0x120c14, MATTE, 0)
        a = Vector((s * .50, .36, 2.72)); a = on.near(a)[0]; e = [a, a + Vector((s * .13, .13, -.05)), a + Vector((s * .26, .22, -.22)), a + Vector((s * .27, .27, -.44))]; p.rope(e, .022, SNOW, CLOTH, 6, 4); p.lathe([(.020, .02), (.030, 0), (.032, -.09), (1e-5, -.10)], STEEL, METAL, 9, T(e[-1])); p.stud(on, a, .045, .03, STEEL, METAL, 12)
    return p


def ogreskull(p):
    def head(q):
        q.tube([(0, -.05, 2.58), (0, .0, 2.95)], [.34, .40], 0, 0, 18); q.ball(0, .02, 3.22, .58, .47, .46, seg=26, rings=16); q.ball(0, .16, 2.94, .54, .42, .25, seg=24, rings=12); q.ball(0, .36, 2.86, .36, .22, .14, seg=18)
        for s in (-1, 1): q.ball(s * .36, .32, 3.00, .18, .17, .15, seg=14); q.tube([(s * .04, .50, 3.43), (s * .20, .50, 3.47), (s * .40, .36, 3.43)], [.09, .10, .07], 0, 0, 12)
    def sk(co, no): c = mix(rgb(GRN)[None] * (1 + .10 * fbm(co, 4))[:, None], rgb(GRN2)[None], ss(.0, -.9, no[:, 2]) * .65); c = mix(c, rgb(0x86b848)[None], ss(.12, .4, fbm(co, 3, 8)) * .5); r = np.hypot((np.abs(co[:, 0]) - .37) / .14, (co[:, 2] - 3.03) / .11); return mix(c, rgb(0xb8744c)[None], .40 * ss(1.1, .2, r) * (co[:, 1] > .1))
    return p.clay(head, sk, SKIN, 1450, .034, 2)


def ogrehead():
    p = S("ogrehead", FINE); cot = under(HOOD, HOOD2, .10, 3, .7); hn = Skin(ogreskull(p))
    p.clay(lambda q: [q.tube([(0, .47, 3.36), (0, .58, 3.25)], [.07, .11], 0, 0, 12), q.ball(0, .62, 3.19, .145, .125, .105, seg=14)] + [q.ball(s * .12, .56, 3.17, .075, .08, .065) for s in (-1, 1)], lambda co, no: mix(rgb(GRN)[None], rgb(0x86a83c)[None], ss(3.3, 3.18, co[:, 2]) * .8), SKIN, 280, .024, 2)
    for s in (-1, 1): p.ball(s * .055, .715, 3.15, .026, .016, .018, 0x1f3a14, MATTE, 8, 5)
    eyes(p, "ogre", look=lambda s: (-s * .08, -.12), white=0xe8dcb0, iris=0xc87a14, lid=0x4a8028, lidk=SKIN, up=.16, low=.55, slant=lambda s: -s * .26, seg=18, pupil=.26)
    for s in (-1, 1):
        for i in range(2): z = 3.185 - i * .035; p.tube(smooth([hn.front(s * x, z + dz)[0] + Vector((0, .006, 0)) for x, dz in ((.15, .01), (.24, -.012), (.34, .018))], 3), [.004, .010, .015, .016, .012, .008, .004], 0x7a5a78, SKIN, 6)   # four in the morning, one more level
        p.clay(lambda q: q.tube([(s * .045, .58, 3.435), (s * .18, .585, 3.475), (s * .33, .49, 3.535), (s * .42, .38, 3.52)], [.040, .060, .052, .016], 0, 0, 10), mottle(0x2c4a1a, .2, 12), HAIR, 160, .022, 1, lambda co, no: .007 * np.sin(co[:, 0] * 62))
    for x, z, r in ((.43, 3.16, .030), (-.40, 2.87, .035), (-.47, 2.94, .022), (.10, 3.56, .028)): p.stud(hn, hn.front(x, z)[0], r, r * .9, 0x7fae44, SKIN, 9)
    lips(p, hn, ((-.27, 2.985), (-.14, 2.945), (0, 2.935), (.14, 2.945), (.27, 2.985)), .036, 0x3f6e24)
    for i in range(4): x = (i - 1.5) * .075; c = hn.front(x, 2.955)[0]; rbox(p, .052, .05, .058, T(c + Vector((0, .032, .008 + .006 * (i % 2)))), 0xd8cca4, WET, .016, 2)
    for s in (-1, 1): c = hn.front(s * .22, 2.93)[0] + Vector((0, .035, 0)); p.tube(smooth([c, c + Vector((s * .02, .035, .08)), c + Vector((s * .055, .02, .185))], 4), [.058, .060, .059, .056, .050, .042, .032, .020, .005], 0xd8cca4, WET, 10)
    # the hood: a shell with a thick seam, and two holes for the horns
    C = Vector((0, -.20, 3.28)); RX, RY, RZ = .775, .60, .66
    def hood(u, v): a = u * TAU; th = 1.02 + v * (PI - 1.06); return C + Vector((math.sin(a) * math.sin(th) * RX, math.cos(th) * RY, math.cos(a) * math.sin(th) * RZ + .05 * math.cos(a) * (1 - v))) * (1 + .010 * math.sin(a * 7) * math.sin(th) * v)
    nu, nv = 44, 14; vs = [hood(i / nu, jj / nv) for jj in range(nv + 1) for i in range(nu)]
    hd2 = p.mesh(vs, [(jj * nu + i, jj * nu + (i + 1) % nu, (jj + 1) * nu + (i + 1) % nu, (jj + 1) * nu + i) for jj in range(nv) for i in range(nu)] + [tuple(nv * nu + i for i in range(nu))], cot, CLOTH, None, True, None, True); hs = Skin(hd2)
    loop(p, [C + (hood(i / 44, 0) - C) * .99 for i in range(44)], .060, 0x6a48d8, CLOTH, 7); p.ribbon(hs, [C + Vector((0, math.cos(t) * RY, math.sin(t) * RZ)) for t in [1.15 + i * .24 for i in range(14)]], .035, HOOD2, CLOTH, .014, 3)
    for s in (-1, 1):
        b, no = hs.near((s * .50, -.10, 3.86)); d = (no + Vector((0, .15, .5))).normalized(); hp = smooth([b - d * .03, b + d * .20, Vector((s * .645, -.02, 4.03)), Vector((s * .60, .04, 4.24))], 8); m_ = len(hp) - 1
        p.tube(hp, [(.150 * (1 - i / m_) ** .75 + .004) * (1 + .055 * max(0, 1 - 1.6 * i / m_) * math.cos(i * 2.1)) for i in range(m_ + 1)], lambda co, no: mix(rgb(0xd8c890)[None], rgb(0x7a5c34)[None], ss(3.95, 4.25, co[:, 2]) * .8), WET, 14); p.ring(.158, .030, 0x6a48d8, CLOTH, 16, 6, T(b + no * .01) @ aim(no))
        # the headphones: cushions, a ring of light
        h = T((s * .69, .0, 3.14)) @ ry(s * PI / 2); p.lathe([(.14, -.06), (.235, -.05), (.265, .0), (.235, .05)], 0x17141f, CLOTH, 22, h); p.lathe([(.225, .03), (.235, .05), (.24, .09), (.235, .13), (.20, .17), (1e-5, .18)], mottle(0x33304a, .1, 5), PLASTIC, 22, h); p.ring(.185, .020, 0x20d8e0, PLASTIC, 22, 6, h @ T((0, 0, .17))); p.lathe([(.075, .17), (.07, .195), (1e-5, .20)], 0xe02890, PLASTIC, 12, h)
    nb = 30; band = [Vector((math.cos(a) * .795, -.02, 3.14 + math.sin(a) * .83)) for a in [.24 + i * (PI - .48) / nb for i in range(nb + 1)]]; q = [(c, (c - Vector((0, -.02, 3.14))).normalized()) for c in band]; vs = [c + no * h + Vector((0, y, 0)) for c, no in q for y, h in ((-.075, -.02), (-.065, .03), (.065, .03), (.075, -.02))]
    p.mesh(vs, [(i * 4 + jj, (i + 1) * 4 + jj, (i + 1) * 4 + (jj + 1) % 4, i * 4 + (jj + 1) % 4) for i in range(nb) for jj in range(4)] + [(3, 2, 1, 0), tuple(nb * 4 + i for i in range(4))], 0x23202f, PLASTIC, None, True, .8, True); p.tube([c + no * .034 for c, no in q], .016, 0x20d8e0, PLASTIC, 5)
    mp = smooth([(.80, .05, 3.0), (.78, .35, 2.86), (.60, .60, 2.80), (.42, .69, 2.82)], 4); p.tube(mp, .018, 0x17141f, PLASTIC, 6); p.ball(*mp[-1], .060, .050, .045, 0x17141f, CLOTH, 12, 8); p.ball(.45, .70, 2.86, .014, .014, .014, 0xe02890, WET, 7, 5); return p


def hoodlining():
    """Inside of the hood, whole (the game draws one side of a face); joined after cull, which would take holes out of it."""
    p = S("lining"); C = Vector((0, -.20, 3.28)); inn = [C + Vector((math.sin(a) * math.sin(h) * .775, math.cos(h) * .60, math.cos(a) * math.sin(h) * .66)) * .93 for h in [1.02 + k / 7 * (PI - 1.06) for k in range(8)] for a in [i / 22 * TAU for i in range(22)]]
    p._out(p.mesh(inn, [(jj * 22 + i, jj * 22 + (i + 1) % 22, (jj + 1) * 22 + (i + 1) % 22, (jj + 1) * 22 + i) for jj in range(7) for i in range(22)] + [tuple(7 * 22 + i for i in range(22))], HOOD2, CLOTH), (0, 1, 0)); return p


def ogreleg():
    p = S("ogreleg", FINE); H = -1.05
    def f(q): q.ball(0, 0, .0, .265, .27, .22, seg=20); q.tube([(0, 0, 0), (0, .01, -.3), (0, .02, -.48), (0, -.01, -.68)], [.265, .25, .235, .215], 0, 0, 20)
    k = p.clay(f, mottle(TRK, .13, 4, 0x242a4a, -.75, -.2), CLOTH, 520, .036, 1, lambda co, no, g=folds(7, .030, 7): g(co) * ss(-.1, -.3, co[:, 2])); on = Skin(k)
    for s in (-1, 1): p.ribbon(on, [(s * .4, 0, z) for z in (.10, -.12, -.34, -.52, -.66)], .07, SNOW, CLOTH, .014, 4, True)
    p.ring(.195, .045, 0x242a4a, CLOTH, 20, 7, T((0, -.01, -.70)))
    def shoe(q): q.tube([(0, -.01, -.70), (0, -.01, -.86)], [.19, .20], 0, 0, 16); q.ball(0, .02, H + .16, .205, .26, .13, seg=16); q.ball(0, .28, H + .155, .225, .23, .135, seg=16)
    sn = Skin(p.clay(shoe, lambda co, no: mix(rgb(0xc8261c)[None] * (1 + .08 * fbm(co, 5))[:, None], rgb(0x80120e)[None], ss(-.80, -1.0, co[:, 2]) * .5), PLASTIC, 460, .026, 2))
    sole(p, H, 22, .232, .13, .345, .405, .085, SNOW); sole(p, H + .030, 22, .237, .13, .350, .410, .020, 0x2a9ad8); p.patch(sn, [sn.ray((x, y, 0), (0, 0, -1))[0] for x, y in ((-.15, .36), (-.08, .345), (0, .34), (.08, .345), (.15, .36), (.14, .42), (.08, .47), (0, .485), (-.08, .47), (-.14, .42))], SNOW, PLASTIC, .022, None, (1, .6))
    for i in range(4): m = sn.near((0, .15 + i * .065, -.78 - i * .035))[0]; p.tube(smooth([m + Vector((-.085, -.02, -.012)), m + Vector((0, .016, .016)), m + Vector((.085, -.02, -.012))], 2), .015, SNOW, CLOTH, 5)
    for s in (-1, 1): p.ribbon(sn, [(s * .3, -.10, H + .13), (s * .3, .04, H + .21), (s * .3, .16, H + .13)], .045, 0xe8b01c, PLASTIC, .012, 4, True)
    p.rope([(0, -.20, -.70), (0, -.26, -.76), (0, -.215, -.83)], .022, 0xe8b01c, CLOTH, 6, 3); return p


def ogrearm(s):
    def f():
        p = S("ogrearm" + ("p" if s > 0 else ""), FINE); on = sleeve(p, HOOD, .265, .215, .74, CLOTH, .02, .020, 680, under(HOOD, HOOD2, .10, 3, .7), .034)
        for z in (-.25, -.35): p.ribbon(on, [on.round(a, z)[0] for a in [i / 26 * TAU for i in range(27)]], .055, GOLD if z < -.3 else SNOW, CLOTH, .018, 1, True, soft=False)
        p.clay(lambda q: q.tube([(0, .02, -.70), (0, .022, -.83)], [.195, .185], 0, 0, 22), HOOD2, CLOTH, 260, .028, 0, lambda co, no: .010 * np.sin(np.arctan2(co[:, 0], co[:, 1] - .02) * 22) * (np.abs(no[:, 2]) < .5))
        hm = T((0, .03, -.76)) @ (rx(.08) if s < 0 else I4); p.hand(hm, s, under(GRN, GRN2, .1, 5), SKIN, 1.42, "fist" if s > 0 else "open", 620, 4, None, .021)
        if s < 0: nails(p, hm, s, 1.42, 0x35511e); return p
        # the gamepad
        z = -1.05; b = T((0, .46, z))
        def pad(q): q.ball(0, .0, 0, .30, .155, .072, seg=22); [q.ball(t * .24, .0, 0, .145, .155, .078, seg=16) for t in (-1, 1)]; [q.tube([(t * .25, -.04, -.005), (t * .31, -.20, -.02)], [.10, .065], 0, 0, 12) for t in (-1, 1)]
        keep = p.M; p.at(b); g = p.clay(pad, lambda co, no: mix(rgb(0xb8bcc8)[None] * (1 + .05 * fbm(co, 5))[:, None], rgb(0x6a6e80)[None], ss(.1, -.7, no[:, 2]) * .8), PLASTIC, 560, .020, 2); p.at(keep); gn = Skin(g); up = lambda x, y: gn.ray((x, y, 0), (0, 0, -1))
        c = up(-.21, .50)[0]; [rbox(p, a, d, .035, T(c + Vector((0, 0, .008))), 0x23202f, PLASTIC, .010, 2) for a, d in ((.15, .05), (.05, .15))]
        for (x, y), cl in zip(((.045, 0), (-.045, 0), (0, .045), (0, -.045)), (0xd8281e, 0x2a9ad8, 0xe8c020, 0x22b04a)): c = up(.21 + x, .50 + y)[0]; p.lathe([(.028, -.01), (.026, .018), (1e-5, .026)], cl, PLASTIC, 9, T(c))
        for t in (-1, 1): c = up(t * .09, .40)[0]; p.lathe([(.050, -.01), (.045, .012), (.022, .02), (.022, .045), (.045, .055), (.040, .072), (1e-5, .066)], 0x23202f, PLASTIC, 12, T(c)); p.tube([(t * .30, .575, z + .03), (t * .23, .615, z + .035), (t * .15, .615, z + .035)], .026, 0x23202f, PLASTIC, 7)
        c = up(0, .52)[0]; p.ball(*c, .032, .032, .012, 0x20d8e0, WET, 10, 5); p.rope([(0, .60, z), (.05, .70, z - .04), (-.05, .74, z - .16), (.06, .68, z - .26), (.0, .60, z - .34)], .014, 0x17141f, PLASTIC, 5, 4); rbox(p, .05, .03, .07, T((0, .59, z - .37)), STEEL, METAL, .008, 1); return p
    return f


BITS = [[(0, 0), (1, 0), (2, 0), (3, 0)], [(0, 0), (1, 0), (0, 1), (1, 1)], [(0, 0), (1, 0), (2, 0), (1, 1)], [(0, 0), (0, 1), (1, 0), (2, 0)]]


def block(i):
    """A toy block out of his machine: soft edges, a cushioned plate on each side, a star for a stud, and one grumpy pixel face."""
    C, C2, L_ = ((0x2a9ad0, 0x17608c, 0x80ccf0), (0xe0a318, 0x9a6808, 0xf8d878), (0x7e48d0, 0x4a2490, 0xb890f0), (0xe0702a, 0x983c0c, 0xf8b078))[i]
    def f():
        p = S("block%d" % i); cells = BITS[i]; ox = (1.5, .5, 1, 1)[i]
        for n, (x, y) in enumerate(cells):
            X, Z = (x - ox) * .68, .03 + y * .68; has = lambda a, b: (x + a, y + b) in cells; skip = [d for d, q in (("+x", (1, 0)), ("-x", (-1, 0)), ("+z", (0, 1)), ("-z", (0, -1))) if has(*q)]
            rbox(p, .678, .66, .670, T((X, 0, Z + .335)), lambda co, no: mix(rgb(C)[None] * (1 + .05 * fbm(co, 4))[:, None], rgb(C2)[None], ss(.1, -.9, no[:, 2]) * .6), PLASTIC, .065, 3, skip)
            for s in (1, -1):
                m = T((X, s * .322, Z + .335)) @ (I4 if s > 0 else rz(PI)); fc = n == (1, 2, 1, 2)[i]; bar = lambda a, b, w, h, c=INK, d=.028: p._out(p.mesh([m @ Vector((a + u * w / 2, d, b + v * h / 2)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], c, PLASTIC), (0, s, 0))
                rbox(p, .44, .05, .44, m, L_ if not fc else 0xe4e0d4, PLASTIC, .024, 2, ("-y",))
                if fc:
                    for q in (-1, 1): bar(q * .10, .05, .085, .11); bar(q * .145, -.085 if i % 2 else -.155, .04, .04); bar(q * .10 - .02, .08, .03, .035, 0xffffff, .0295); p._out(p.mesh([m @ Vector((q * u, .029, v)) for u, v in ((.04, .125), (.17, .165), (.17, .205), (.04, .165))], [(0, 1, 2, 3)], INK, PLASTIC), (0, s, 0))
                    bar(0, -.12, .25, .045)
            if not has(0, 1):   # a star on top
                P = [(math.cos(a) * r, math.sin(a) * r) for a, r in [(j / 10 * TAU + PI / 2, .17 if j % 2 == 0 else .10) for j in range(10)]]; zt = Z + .66; p.mesh([(X + a * k, b * k, zt + h) for k, h in ((1, 0), (.95, .035), (.78, .055)) for a, b in P], [(r * 10 + j, r * 10 + (j + 1) % 10, (r + 1) * 10 + (j + 1) % 10, (r + 1) * 10 + j) for r in (0, 1) for j in range(10)] + [tuple(range(20, 30))], L_, PLASTIC, None, True, .6)
        return p
    return f


def token():
    p = S("token"); m = rx(-PI / 2); G1, G2 = 0xe8a81c, 0xa86c0c
    for t in (m, rx(PI / 2)): p.lathe([(.475, .0), (.475, .05), (.465, .07), (.43, .08), (.395, .078), (.375, .050), (1e-5, .050)], mottle(G1, .07, 5), METAL, 32, t)
    for i in range(28): a = i / 28 * TAU; p.box(.012, .085, .018, math.cos(a) * .474, 0, math.sin(a) * .474, G2, METAL, 0, ry(-a))
    for s in (1, -1):
        q = I4 if s > 0 else rz(PI); p.ring(.335, .012, G2, METAL, 30, 5, q @ T((0, .052, 0)) @ m)   # a joystick for a coat of arms
        rbox(p, .30, .05, .11, q @ T((0, .068, -.15)), 0xf8d060, METAL, .02, 2); p.tube([q @ Vector((0, .065, -.10)), q @ Vector((.04, .07, .06))], .028, 0xf8d060, METAL, 8); p.ball(*(q @ Vector((.05, .058, .115))), .085, .038, .085, 0xc8281e, PAINT, 14, 9); p.ball(*(q @ Vector((.025, .092, .145))), .018, .008, .018, SNOW, WET, 6, 4)
        for t in (-1, 1): p.poly([(t * .225 + math.cos(a) * r, .02 + math.sin(a) * r) for a, r in [(j / 10 * TAU + PI / 2, .052 if j % 2 == 0 else .024) for j in range(10)]], .03, q @ T((0, .056, 0)), 0xf8d060, METAL, False)
    return p


# ------------------------------------------------------------------ all of them, and how they stand together (joints as in cft-rubble.js)
HEAD = dict(editor=editorskull, couch=couchskull, friar=friarskull, ogre=ogreskull)
SETS = dict(editor=(editor, editorhead, lids("editor", 0xb98468, 0x8f5a48), talk("editor", 0, 2.600, .135, .085, -.030, 0xa85a50, .022, 4, 3, off=.066), edleg, edarm(-1), edarm(1)),
            couch=(couch, couchhead, lids("couch", 0xc48860, 0x9a6040), talk("couch", .0, 2.515, .165, .068, .030, 0xb85a48, .022, 5, 0, off=.045), couchleg, coucharm(-1), coucharm(1)),
            friar=(friar, friarhead, lids("friar", 0xc98058, 0xa05a38), talk("friar", 0, 2.745, .205, .095, .050, 0xb8604a, .020, 6, 4, off=.036), friarleg, friararm(-1), friararm(1)),
            ogre=(ogre, ogrehead, lids("ogre", 0x4a8028, 0x2f5a18, 0x1c3010), talk("ogre", 0, 2.930, .300, .100, .045, 0x3f6e24, .030, 5, 5, off=.060, tk=0xd8cca4), ogreleg, ogrearm(-1), ogrearm(1)),
            news=(paper, plane, headline, bundle, ink), sofa=(cushion(0), cushion(1), cushion(2), popcorn, tv, pause), fryer=(fry, pot, bun, bell), arcade=(block(0), block(1), block(2), block(3), token))
BOSS = ("editor", "couch", "friar", "ogre")
MOST = dict(editor=7900, couch=10300, friar=9500, ogre=8700, editorhead=8800, couchhead=7600, friarhead=8700, ogrehead=8700, paper=1800)
DIST = dict(editor=.35, couch=.28, friar=.4, ogre=.4, headline=.3, token=.15, paper=.15)


def most(n): return MOST.get(n) or (1250 if "lids" in n else 1300 if "mouth" in n else 3900 if n in ("friararml", "ogrearmp") else 3000 if "arm" in n else 2400 if "leg" in n else 1400)


def stand(k, o, act=False):
    """[(object, matrix)] of a boss, arms a little out; act = eyes closed, mouth open."""
    g = lambda n: o["s_rb_" + n]; A = lambda s, x, z, a=.24, b=.22: T((s * x, 0, z)) @ ry(-s * b) @ rx(a)
    J = dict(editor=((.26, 1.05), (.62, 2.25), "ed", "p"), couch=((.95, .6), (.85, 2.05), "couch", "r"), friar=((.35, .35), (.85, 2.15), "friar", "l"), ogre=((.45, 1.05), (1.1, 2.5), "ogre", "p"))
    if k in J: hip, sh, n, r = J[k]; N = T((0, 0, PIV[k])); return [(g(k), I4), (g(k + "head"), N)] + ([(g(k + "lids"), N), (g(k + "mouth"), N)] if act else []) + [(g(n + "leg"), T((s * hip[0], 0, hip[1])) @ rx(.12 * s)) for s in (-1, 1)] + [(g(n + "arm"), A(-1, *sh)), (g(n + "arm" + r), A(1, *sh, .55))]
    at = dict(news=(("paper", -3.6, .9), ("plane", -2.0, .5), ("headline", .7, 0), ("bundle", 3.6, 0), ("ink", 4.8, 0)), sofa=(("cushion0", -3.4, .6), ("cushion1", -2.0, .6), ("cushion2", -.6, .6), ("popcorn", .6, 0), ("tv", 2.2, 0), ("pause", 4.1, .8)), fryer=(("fry", -2.4, .3), ("pot", -1.0, 0), ("bun", .9, 0), ("bell", 2.6, 0)), arcade=(("block0", -3.6, 0), ("block1", -1.5, 0), ("block2", .2, 0), ("block3", 2.4, 0), ("token", 4.0, .5)))[k]
    tip = lambda n: rx(1.05) if "cushion" in n else rx(-.9) if n in ("plane", "headline") else rx(.45) if n == "fry" else rx(.18)
    return [(g(n), T((x, 0, z)) @ (rz(.9) if n == "fry" else I4) @ tip(n)) for n, x, z in at]


def main():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; shots = a[a.index("--shots") + 1] if "--shots" in a else None; want = [k for k in a if k in SETS]
    bpy.ops.wm.read_factory_settings(use_empty=True); objs = []
    for k in want or SETS:
        for f in SETS[k]:
            random.seed(7); o = f().join(); n = tris(o); M4.cull(o)
            if f is ogrehead: q = hoodlining().join(); bpy.ops.object.select_all(action="DESELECT"); q.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
            objs.append(o); print("MADE", o.name, n, "->", tris(o), flush=True)
            if o.name[5:] in [k + e for e in ("head", "lids", "mouth")]: o.data.transform(T((0, 0, -PIV[k])))
    bake(objs, {"s_rb_" + k: v for k, v in DIST.items()}, low=.42)
    for o in objs: M4.slim(o, most(o.name[5:]))
    if not want: write(OUT, objs)
    else:
        for o in objs: c = arr(o.data)[0]; print("PIECE", o.name, tris(o), "size", " ".join("%.2f..%.2f" % q for q in zip(c.min(0), c.max(0))))
    o = {q.name: q for q in objs}; [print("BOSS", k, sum(tris(q) for q, _ in stand(k, o))) for k in want or SETS if k in BOSS]
    if shots:
        os.makedirs(shots, exist_ok=True); bpy.context.scene.display.shading.show_backface_culling = True   # as the game draws
        for k in want or SETS:
            s = stand(k, o)
            if k in BOSS:
                W, H, M = dict(editor=(2.7, 3.9, 1.75), couch=(4.0, 3.9, 1.75), friar=(3.3, 4.1, 1.85), ogre=(3.6, 4.6, 2.1))[k]; sheet(os.path.join(shots, k + ".png"), s, (0, 35, 180), H, W, M, 640); fz, fw = dict(editor=(2.85, 1.7), couch=(2.6, 1.9), friar=(2.95, 1.9), ogre=(3.1, 2.5))[k]; sheet(os.path.join(shots, k + "-face.png"), s, (0, 40), fw, fw * 1.1, fz, 800); sheet(os.path.join(shots, k + "-talk.png"), stand(k, o, True), (0, 40), fw, fw * 1.1, fz, 800)
            else: W = dict(news=10.8, sofa=9.6, fryer=7.0, arcade=9.6)[k]; sheet(os.path.join(shots, k + ".png"), s, (0,), W * .34, W, 1.0, 1700); sheet(os.path.join(shots, k + "-back.png"), s, (180,), W * .34, W, 1.0, 1700)


if __name__ == "__main__": main()
