"""Toy props in code (2026-12-28), for what hands hold (tools/models_hand.py). Unlike prop_models.py everything is written in the GAME's
axes (x right, y up, -z forward, the grip at 0), so the numbers are those of the JS stand-ins, and normals and colours are made here:

    p = P("h_rake"); p.lathe([(r, a)...], col, k, ax="z", at=...)   p.tube  p.rbox  p.ball  p.slab  p.patch  p.sheet  p.text  p.screw
    pack(path, [p, ...], ao=0.2)       bakes occlusion (Cycles, metres) and writes a mod-*.glb (glb_pack)

col = 0xrrggbb, fn(x, y, z) -> rgb per corner (soft: gradients, spots) or Face(fn) (hard: stripes; asked at the middle of each face),
always in the part's own coordinates. k = surface class (docs/dev/models.md). rot = degrees (x, then y, then z).
Labels: patch / sheet / text lie in x-y and face +z; cyl=R bends them round the x axis, cylx=R round the y axis (then `at` = the axis).
    right side of a barrel (seen from +x): rot (0, 90, 0)   left: (0, -90, 0)   top, read from behind: (-90, 0, 0)   front: (0, 180, 0)
"""
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glb_pack  # noqa: E402

TAU = math.tau


def hx(h):
    return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255) if isinstance(h, int) else h


def mix(a, b, t):
    a, b, t = hx(a), hx(b), max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def sst(a, b, x):
    x = max(0.0, min(1.0, (x - a) / (b - a)))
    return x * x * (3 - 2 * x)


def noise(x, y, z, f=1.0):
    """Smooth, cheap, always the same: -1..1."""
    x, y, z = x * f, y * f, z * f
    return (math.sin(x * 2.3 + y * 1.1 + 1.7) * math.sin(y * 2.9 + z * 1.7) * math.sin(z * 2.1 + x * 2.7 + 0.6) + 0.45 * math.sin(x * 5.3 - z * 4.1 + y * 3.7)) / 1.45


def grad(a, b, ax, lo, hi):
    """Soft change from a to b along an axis (0, 1, 2)."""
    return lambda *q: mix(a, b, sst(lo, hi, q[ax]))


def worn(a, b, f=9, amt=0.5):
    """Colour a with patches of b."""
    return lambda x, y, z: mix(a, b, amt * sst(-0.1, 0.8, noise(x, y, z, f)))


class Face:
    def __init__(self, fn):
        self.fn = fn


def mat(at=(0, 0, 0), rot=None, scale=None):
    m = Matrix.Translation(at)
    if rot:
        m = m @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
    if scale:
        m = m @ Matrix.Diagonal((*(scale if isinstance(scale, (tuple, list)) else (scale,) * 3), 1))
    return m


def smooth(pts, n, closed=False):
    """Catmull-Rom through pts, n points."""
    q, c = [Vector(p) for p in pts], len(pts)
    out = []
    for j in range(n):
        t = j / n * c if closed else j / (n - 1) * (c - 1)
        i = min(int(t), c - 1 if closed else c - 2)
        t -= i
        g = (lambda k: q[k % c]) if closed else (lambda k: q[max(0, min(c - 1, k))])
        a, b, d, e = g(i - 1), g(i), g(i + 1), g(i + 2)
        out.append(0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t))
    return out


class P:
    q = 1.0   # how finely round things are cut; fit() lowers it until a piece fits its budget

    @classmethod
    def cut(cls, n, r, least):
        return n if cls.q >= 1 else max(min(n, least), round(n * (max(cls.q, 0.72) if r > 0.06 else cls.q if r > 0.03 else cls.q * 0.88)))   # what makes the outline stays round

    def __init__(self, name):
        self.name, self.base, self.co, self.no, self.cl, self.mk = name, Matrix.Identity(4), [], [], [], []

    def inside(self, at=(0, 0, 0), rot=None, scale=None):
        """A copy of this pen whose parts all move together: q = p.inside((0, .1, 0)); q.ball(...)"""
        q = P.__new__(P)
        q.__dict__.update(self.__dict__)
        q.base = self.base @ mat(at, rot, scale)
        return q

    # ---- everything ends here
    def mesh(self, vs, fs, col, k, m=None, crease=50, out=True, warp=None):
        vs = [Vector(v) for v in vs]
        M = self.base @ m if m is not None else self.base
        W = [M @ (Vector(warp(v.x, v.y, v.z)) if warp else v) for v in vs]
        tris, src = [], []
        for j, f in enumerate(fs):
            t = [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)] if len(f) < 5 else [tuple(f[i] for i in q) for q in tessellate_polygon([[vs[i] for i in f]])]
            for a, b, c in t:
                n = (W[b] - W[a]).cross(W[c] - W[a])
                if n.length > 1e-10:
                    tris.append((a, b, c, n)); src.append(j)
        flip = M.determinant() < 0
        if out:
            flip = sum(W[a].dot(W[b].cross(W[c])) for a, b, c, n in tris) < 0
        if flip:
            tris = [(a, c, b, -n) for a, b, c, n in tris]
        key = {}
        ids = [key.setdefault((round(w.x, 5), round(w.y, 5), round(w.z, 5)), len(key)) for w in W]
        near = {}
        for i, (a, b, c, n) in enumerate(tris):
            for v in (a, b, c):
                near.setdefault(ids[v], []).append(i)
        lim, unit = math.cos(math.radians(crease)), [n.normalized() for a, b, c, n in tris]
        fc = {}
        for i, (a, b, c, n) in enumerate(tris):
            if isinstance(col, Face) and src[i] not in fc:
                f = fs[src[i]]; mid = sum((vs[v] for v in f), Vector()) / len(f); fc[src[i]] = hx(col.fn(*mid))
            for v in (a, b, c):
                s = Vector()
                for q in near[ids[v]]:
                    if unit[q].dot(unit[i]) >= lim:
                        s += tris[q][3]
                s = s.normalized() if s.length > 1e-12 else unit[i]
                self.co.append(tuple(W[v])); self.no.append(tuple(s)); self.mk.append(k)
                self.cl.append(fc[src[i]] if isinstance(col, Face) else hx(col(*vs[v])) if callable(col) else hx(col))
        return self

    @staticmethod
    def split(vs, fs, ax, step):
        """Cut a flat shape along an axis every `step`, so that it can be bent."""
        bm = bmesh.new(); v = [bm.verts.new(q) for q in vs]
        for f in fs:
            try: bm.faces.new([v[i] for i in f])
            except ValueError: pass
        lo, hi = min(q[ax] for q in vs), max(q[ax] for q in vs); n = int((hi - lo) / step); no = [0, 0, 0]; no[ax] = 1
        for i in range(1, n + 1):
            co = [0, 0, 0]; co[ax] = lo + (hi - lo) * i / (n + 1)
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-5)
        bm.verts.index_update(); out = [tuple(q.co) for q in bm.verts], [tuple(q.index for q in f.verts) for f in bm.faces]; bm.free(); return out

    # ---- shapes
    def lathe(self, prof, col, k, seg=16, ax="z", at=(0, 0, 0), rot=None, scale=None, crease=50, warp=None, a0=0.0, lump=None, caps=None, inv=False):
        """Turned round an axis: prof = [(radius, along)...]; open ends are closed (caps=False: not; a narrow band's never are;
        inv = seen from the inside). lump(angle, along) -> radius factor."""
        if k == 10 and max(r for r, a in prof) < 0.045: k = 0
        pr = list(prof); e0, e1 = pr[0], pr[-1]
        auto = caps is None
        if caps is None: caps = not (min(e0[0], e1[0]) >= 0.045 and abs(e0[1] - e1[1]) < 0.045)
        drop = (0 if caps or e0[0] <= 1e-5 else seg, 0 if caps or e1[0] <= 1e-5 else seg)
        if not isinstance(col, Face) and not lump: seg = self.cut(seg, max(r for r, a in pr), 6)
        if pr[0][0] > 1e-5: pr.insert(0, (0, pr[0][1]))
        if pr[-1][0] > 1e-5: pr.append((0, pr[-1][1]))
        vs, fs = [], []
        for r, a in pr:
            for i in range(seg):
                t = i / seg * TAU + a0
                q = r * (lump(t, a) if lump else 1)
                c, s = math.cos(t) * q, math.sin(t) * q
                vs.append((c, s, a) if ax == "z" else (c, a, s) if ax == "y" else (a, c, s))
        drop = [seg if d else 0 for d in drop]
        for j in range(len(pr) - 1):
            for i in range(seg):
                a, b = j * seg + i, j * seg + (i + 1) % seg
                f = (a, b, b + seg, a + seg)
                fs.append(f if pr[j][0] > 1e-5 and pr[j + 1][0] > 1e-5 else (a, b + seg, a + seg) if pr[j][0] <= 1e-5 else (a, b, a + seg))
        m = mat(at, rot, scale)
        if drop[0] or drop[1]:   # which way is out: as if it were closed
            M = self.base @ m; w = [M @ Vector(v) for v in vs]; v6 = sum(w[f[0]].dot(w[f[i]].cross(w[f[i + 1]])) for f in fs for i in range(1, len(f) - 1))
            fs = fs[drop[0]:len(fs) - drop[1]]
            if auto:   # a narrow band: its cross-section closes on itself, like a tyre
                e = (len(pr) - 2) * seg; loop = fs + [(e + i, e + (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
                v6 = sum(w[f[0]].dot(w[f[i]].cross(w[f[i + 1]])) for f in loop for i in range(1, len(f) - 1))
            if (v6 < 0) != (M.determinant() < 0): fs = [f[::-1] for f in fs]
            if inv: fs = [f[::-1] for f in fs]
            return self.mesh(vs, fs, col, k, m, crease, False, warp)
        return self.mesh(vs, fs, col, k, m, crease, True, warp)

    def tube(self, pts, r, col, k, seg=8, n=None, closed=False, flat=1.0, ends=True, up=None, crease=60, at=(0, 0, 0), rot=None):
        """A bar along points; r = number, list or fn(t); flat squashes it across `up`; ends rounded a little."""
        rm = max(r) if isinstance(r, (list, tuple)) else r(0.5) if callable(r) else r
        if k == 3 and rm < 0.011: k = 9
        if k == 10 and rm < 0.03: k = 0
        if n: n = self.cut(n, 1, 5)
        if not isinstance(col, Face): seg = self.cut(seg, rm, 4)
        pts = smooth(pts, n, closed) if n else [Vector(p) for p in pts]
        c = len(pts)
        def rad(t):   # a list of radii is spread over the length
            if callable(r): return r(t)
            if not isinstance(r, (list, tuple)): return r
            i = min(int(t * (len(r) - 1)), len(r) - 2); return r[i] + (r[i + 1] - r[i]) * (t * (len(r) - 1) - i)
        rr = [rad(j / (c - 1)) for j in range(c)]
        tan = [(pts[(j + 1) % c] - pts[j - 1] if closed else pts[min(j + 1, c - 1)] - pts[max(j - 1, 0)]).normalized() for j in range(c)]
        u = Vector(up) if up else (Vector((0, 1, 0)) if abs(tan[0].y) < 0.9 else Vector((1, 0, 0)))
        rings = []
        for j in range(c):
            u = (u - tan[j] * u.dot(tan[j])).normalized() if (u - tan[j] * u.dot(tan[j])).length > 1e-6 else Vector((1, 0, 0))
            if up:
                w = Vector(up); w = w - tan[j] * w.dot(tan[j]); u = w.normalized() if w.length > 1e-3 else u
            s = tan[j].cross(u)
            rings.append((pts[j], s, u, rr[j]))
        if ends and not closed:
            a, b = rings[0], rings[-1]
            e = 0.45
            rings = [(a[0] - tan[0] * a[3] * e * min(1, flat * 2), a[1], a[2], a[3] * 0.55)] + rings + [(b[0] + tan[-1] * b[3] * e * min(1, flat * 2), b[1], b[2], b[3] * 0.55)]
        vs, fs, c = [], [], len(rings)
        for q, s, w, rad in rings:
            for i in range(seg):
                t = (i + 0.5) / seg * TAU
                vs.append(q + s * math.cos(t) * rad + w * math.sin(t) * rad * flat)
        for j in range(c if closed else c - 1):
            for i in range(seg):
                a, b, d = j * seg + i, j * seg + (i + 1) % seg, (j + 1) % c * seg
                fs.append((a, b, d + (i + 1) % seg, d + i))
        if not closed:
            vs += [rings[0][0], rings[-1][0]]
            for i in range(seg):
                fs += [(len(vs) - 2, (i + 1) % seg, i), (len(vs) - 1, (c - 1) * seg + i, (c - 1) * seg + (i + 1) % seg)]
        return self.mesh(vs, fs, col, k, mat(at, rot), crease)

    def ring(self, R, r, col, k, seg=20, sides=6, at=(0, 0, 0), rot=None, ax="z", flat=1.0, a=0.0, b=TAU):
        """A hoop (or an arc from angle a to b) round an axis."""
        full = b - a > TAU - 1e-3
        seg = self.cut(seg, R, 8)
        n = seg if full else seg + 1
        pts = []
        for i in range(n):
            t = a + (b - a) * i / seg
            c, s = math.cos(t) * R, math.sin(t) * R
            pts.append((c, s, 0) if ax == "z" else (c, 0, s) if ax == "y" else (0, c, s))
        return self.tube(pts, r, col, k, sides, closed=full, flat=flat, up=(0, 0, 1) if ax == "z" else (0, 1, 0) if ax == "y" else (1, 0, 0), at=at, rot=rot)

    def rbox(self, size, r, col, k, at=(0, 0, 0), rot=None, s=1, warp=None, crease=50):
        """A box with round edges (s = 1: 108 triangles, 0: bevelled, 44). warp(x, y, z) bends it afterwards."""
        h = [max(1e-4, a / 2) for a in size]
        r = min(r, *h)
        if s == 0:
            vs, fs = [], []
            idx = {}
            for x in (-1, 1):
                for y in (-1, 1):
                    for z in (-1, 1):
                        for ax in range(3):
                            v = [(h[i] - (0 if i == ax else r)) * (x, y, z)[i] for i in range(3)]
                            idx[(x, y, z, ax)] = len(vs); vs.append(v)
                        fs.append(tuple(idx[(x, y, z, a)] for a in range(3)))
            for ax in range(3):
                o = [i for i in range(3) if i != ax]
                for sg in (-1, 1):
                    q = []
                    for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        c = [0, 0, 0]; c[ax] = sg; c[o[0]] = u; c[o[1]] = v; q.append(idx[(*c, ax)])
                    fs.append(tuple(q))
                for u in (-1, 1):
                    for v in (-1, 1):
                        q = []
                        for w, a in ((-1, o[0]), (1, o[0]), (1, o[1]), (-1, o[1])):
                            c = [0, 0, 0]; c[ax] = w; c[o[0]] = u; c[o[1]] = v; q.append(idx[(*c, a)])
                        fs.append(tuple(q))
            # each face the right way round
            fs = [f if (Vector(vs[f[1]]) - Vector(vs[f[0]])).cross(Vector(vs[f[2]]) - Vector(vs[f[0]])).dot(sum((Vector(vs[i]) for i in f), Vector())) > 0 else tuple(reversed(f)) for f in fs]
            return self.mesh(vs, fs, col, k, mat(at, rot), crease, True, warp)
        ang = [i * (math.pi / 4) / s for i in range(s + 1)]
        ln = [(-1, -math.tan(a)) for a in reversed(ang)] + [(1, math.tan(a)) for a in ang]   # (which half, slope)
        vs, fs = [], []
        n = len(ln)
        for ax in range(3):
            o = [(ax + 1) % 3, (ax + 2) % 3]
            for sg in (-1, 1):
                b = len(vs)
                for su, tu in ln:
                    for sv, tv in ln:
                        d = [0, 0, 0]; d[ax] = sg; d[o[0]] = tu; d[o[1]] = tv
                        l = math.sqrt(sum(q * q for q in d)); half = [0, 0, 0]; half[ax] = sg; half[o[0]] = su; half[o[1]] = sv
                        vs.append([half[i] * (h[i] - r) + d[i] / l * r for i in range(3)])
                for i in range(n - 1):
                    for j in range(n - 1):
                        a = b + i * n + j; f = (a, a + n, a + n + 1, a + 1); fs.append(f if sg > 0 else tuple(reversed(f)))
        return self.mesh(vs, fs, col, k, mat(at, rot), crease, True, warp)

    def ball(self, at, size, col, k, seg=12, rings=8, rot=None, warp=None, ax="y", a0=0.0):
        """An egg: half sizes (or one number)."""
        size = size if isinstance(size, (tuple, list)) else (size,) * 3
        rings = self.cut(rings, max(size), 4)
        pr = [(math.sin(math.pi * i / rings), -math.cos(math.pi * i / rings)) for i in range(rings + 1)]
        pr[0], pr[-1] = (0, -1), (0, 1)
        return self.lathe(pr, col, k, seg, ax, at, rot, size, 180, warp, a0)

    def slab(self, pts, h, col, k, at=(0, 0, 0), rot=None, bev=0.0, n=None, warp=None, crease=50, cut=None):
        """A flat shape in x-y, 2 h thick along z, with a bevelled edge."""
        if n: pts = [(v.x, v.y) for v in smooth([(x, y, 0) for x, y in pts], n, True)]
        if sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts))) < 0: pts = pts[::-1]
        c = len(pts); ins = []
        for i in range(c):
            a, b, d = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % c])
            e, f = (b - a).normalized(), (d - b).normalized(); nn = Vector((-(e.y + f.y), e.x + f.x)); l = nn.length
            nn = nn / l if l > 1e-6 else Vector((-e.y, e.x)); ins.append(b + nn * bev / max(0.5, nn.dot(Vector((-e.y, e.x)))))
        lay = [(ins, -h), (pts, -h + bev), (pts, h - bev), (ins, h)] if bev else [(pts, -h), (pts, h)]
        vs = [(q[0], q[1], z) for l, z in lay for q in l]
        fs = [(j * c + i, j * c + (i + 1) % c, (j + 1) * c + (i + 1) % c, (j + 1) * c + i) for j in range(len(lay) - 1) for i in range(c)]
        fs += [tuple(reversed(range(c))), tuple((len(lay) - 1) * c + i for i in range(c))]
        # (n-gons are cut up by tessellate_polygon, whose winding follows the outline)
        if cut:
            vs, fs = self.split(vs, fs, 0, cut); vs, fs = self.split(vs, fs, 1, cut)
        return self._ngon(vs, fs, col, k, mat(at, rot), crease, warp)

    def _ngon(self, vs, fs, col, k, m, crease, warp):
        out = []
        for f in fs:
            if len(f) < 5: out.append(f); continue
            v3 = [Vector(vs[i]) for i in f]; n = Vector()
            for i in range(len(f)): n += v3[i - 1].cross(v3[i])
            for a, b, c in tessellate_polygon([v3]):
                t = (f[a], f[b], f[c]); out.append(t if (v3[b] - v3[a]).cross(v3[c] - v3[a]).dot(n) > 0 else t[::-1])
        return self.mesh(vs, out, col, k, m, crease, False, warp)

    # ---- labels and marks: no thickness, a hair above the surface
    def _bend(self, cyl, cylx, off):
        if cyl: return lambda x, y, z: (x, (cyl + off) * math.sin(y / cyl), (cyl + off) * math.cos(y / cyl))
        if cylx: return lambda x, y, z: ((cylx + off) * math.sin(x / cylx), y, (cylx + off) * math.cos(x / cylx))
        return lambda x, y, z: (x, y, z + off)

    def patch(self, w, h, col, k, at=(0, 0, 0), rot=None, nx=1, ny=1, cyl=None, cylx=None, off=0.0015, warp=None):
        if cyl: ny = max(ny, math.ceil(h / cyl / 0.3))
        if cylx: nx = max(nx, math.ceil(w / cylx / 0.3))
        vs = [((i / nx - 0.5) * w, (j / ny - 0.5) * h, 0) for j in range(ny + 1) for i in range(nx + 1)]
        fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
        return self.mesh(vs, fs, col, k, mat(at, rot), 80, False, warp or self._bend(cyl, cylx, off))

    def sheet(self, pts, col, k, at=(0, 0, 0), rot=None, cyl=None, cylx=None, off=0.002, n=None, warp=None, cut=None):
        if n: pts = [(v.x, v.y) for v in smooth([(x, y, 0) for x, y in pts], n, True)]
        if sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts))) < 0: pts = pts[::-1]
        vs, fs = [(x, y, 0) for x, y in pts], [tuple(range(len(pts)))]
        if cyl or cylx or cut:
            v3 = [Vector(v) for v in vs]; fs = [t if (v3[t[1]] - v3[t[0]]).cross(v3[t[2]] - v3[t[0]]).z > 0 else t[::-1] for t in tessellate_polygon([v3])]
            if cyl or cut: vs, fs = self.split(vs, fs, 1, cut or cyl * (0.45 if self.q < 0.8 else 0.3))
            if cylx or cut: vs, fs = self.split(vs, fs, 0, cut or cylx * (0.45 if self.q < 0.8 else 0.3))
        return self._ngon(vs, fs, col, k, mat(at, rot), 80, warp or self._bend(cyl, cylx, off))

    def disc(self, r, col, k, at=(0, 0, 0), rot=None, seg=12, ry=None, **kw):
        return self.sheet([(math.cos(i / seg * TAU) * r, math.sin(i / seg * TAU) * (ry or r)) for i in range(seg)], col, k, at, rot, **kw)

    def star(self, r, col, k, at=(0, 0, 0), rot=None, n=5, r2=0.45, **kw):
        return self.sheet([(math.sin(i / n * math.pi) * r * (r2 if i % 2 else 1), math.cos(i / n * math.pi) * r * (r2 if i % 2 else 1)) for i in range(n * 2)], col, k, at, rot, **kw)

    def text(self, s, size, col, k, at=(0, 0, 0), rot=None, cyl=None, cylx=None, off=0.003, res=2, bold=0.03, sx=1.0, warp=None, cut=None):
        cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.size = size; cu.align_x = cu.align_y = "CENTER"; cu.resolution_u = min(res, 2); cu.offset = size * bold
        o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        vs = [(v.co.x * sx, v.co.y, 0) for v in me.vertices]
        fs = [tuple(f.vertices) if f.normal.z > 0 else tuple(reversed(f.vertices)) for f in me.polygons]
        bpy.data.meshes.remove(me)
        if cyl or cut: vs, fs = self.split(vs, fs, 1, cut or cyl * (0.45 if self.q < 0.8 else 0.3))
        if cylx or cut: vs, fs = self.split(vs, fs, 0, cut or cylx * (0.45 if self.q < 0.8 else 0.3))
        return self._ngon(vs, fs, col, k, mat(at, rot), 80, warp or self._bend(cyl, cylx, off))

    def screw(self, at, rot, r=0.009, col=0xb9c0c8, slot=True):
        """A round head that looks along its +z."""
        q = self.inside(at, rot)
        q.lathe([(r, -r * 0.3), (r, r * 0.25), (r * 0.6, r * 0.6)], col, 3, 7)
        if slot: q.patch(r * 1.2, r * 0.3, 0x33373f, 3, (0, 0, r * 0.6), off=0.0006)
        return self

    def tris(self):
        return len(self.co) // 3


def _final(p):
    """Corners that agree in place, normal, colour and class become one vertex."""
    co, no, cl, mk = np.array(p.co, np.float64), np.array(p.no), np.array(p.cl), np.array(p.mk, np.float64)
    row = np.concatenate([np.round(co * 20000), np.round(no * 30), np.round(cl * 100), mk[:, None]], 1)
    _, first, inv = np.unique(row, axis=0, return_index=True, return_inverse=True)
    t = np.asarray(inv).ravel().reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    _, one = np.unique(np.sort(t, 1), axis=0, return_index=True)   # (a doubled triangle makes Blender fall over)
    return co[first], no[first], cl[first], mk[first], t[np.sort(one)].ravel()


def _occlusion(name, co, no, idx, dist, samples):
    """Cycles ambient occlusion per vertex."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.render.bake.target = "VERTEX_COLORS"; sc.render.bake.margin = 0
    if not sc.world: sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = dist
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in co], [], [tuple(int(a) for a in t) for t in idx.reshape(-1, 3)]); me.update()
    for f in me.polygons: f.use_smooth = True
    me.normals_split_custom_set_from_vertices([tuple(v) for v in no])
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    me.materials.append(bpy.data.materials.get("ao") or bpy.data.materials.new("ao"))
    ca = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = ca
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="AO")
    a = np.zeros(len(co) * 4, np.float32); me.color_attributes["AO"].data.foreach_get("color", a)
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return a.reshape(-1, 4)[:, 0]


def pack(path, props, ao=0.2, low=0.42, samples=48):
    out, total = {}, 0
    for p in props:
        co, no, cl, mk, idx = _final(p)
        size = co.max(0) - co.min(0)
        a = np.clip(_occlusion(p.name, co, no, idx, getattr(p, "ao", ao), samples), 0, 1) ** 0.8
        cl = cl * (low + (1 - low) * a)[:, None]
        out[p.name] = {"p": co, "n": no, "c": cl, "k": mk, "i": idx}
        total += p.tris()
        print("PIECE %-16s %5d tris %5d verts  x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f" % (p.name, p.tris(), len(co), co[:, 0].min(), co[:, 0].max(), co[:, 1].min(), co[:, 1].max(), co[:, 2].min(), co[:, 2].max()), flush=True)
    print("WROTE", path, glb_pack.write(path, out) // 1024, "KB,", len(out), "pieces,", total, "triangles", flush=True)


def fit(fn, most):
    """Build a piece, cutting its round parts more coarsely until it has at most `most` triangles (or 0.4 of the finest cut)."""
    P.q = 1.0
    p = fn(); first = p.tris()
    for _ in range(6):
        if p.tris() <= most * 1.04 or P.q <= 0.41: break
        P.q = max(0.4, P.q * (most / p.tris()) ** 0.6); rnd.seed(7); p = fn()
    print("CUT %s %d -> %d (%.2f)" % (p.name, first, p.tris(), P.q), flush=True)
    P.q = 1.0
    return p


rnd = random.Random(7)
