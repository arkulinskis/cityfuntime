"""What tools/models_vil5.py adds to the pen of boss3_kit.py: soft boxes, pinstripes, stitches, teeth, keys, a part moved to its joint."""
from boss3_kit import *
import boss3_kit as B3

WHITE, INK, GOLD, GOLD2, BRASS, STEEL = 0xcfcabd, 0x1d1a2c, 0xe0a126, 0xa86f14, 0xd8962a, 0x9aa3ad
sin, cos = math.sin, math.cos


def mottle(c, amp=.1, s=3, dark=None, z0=0, z1=1):
    """One colour, uneven; darker (or another colour) from z1 down to z0."""
    def f(co, no):
        q = rgb(c)[None] * (1 + amp * fbm(co, s))[:, None]
        return mix(q, rgb(dark)[None], ss(z1, z0, co[:, 2]) * .8) if dark is not None else q
    return f


def grain(c, c2, axis=2, f=9, s=1.6):
    """Turned, polished wood: long dark streaks along an axis."""
    def g(co, no):
        q = np.array(co) * f; q[:, axis] *= .12; n = np.array([noise.noise(Vector(v)) for v in q]); return mix(rgb(c)[None] * (1 + .10 * fbm(co, s))[:, None], rgb(c2)[None], ss(.05, .35, n) * .75)
    return g


def worm(self, pts, r, n=3, sq=(1, 1, 1), seg=8):
    """For clay: balls along a soft path (a tube twists where the path turns upwards)."""
    q = smooth(pts, n)
    for i, c in enumerate(q):
        f = i / (len(q) - 1) * (len(r) - 1); j = min(len(r) - 2, int(f)); R = r[j] + (r[j + 1] - r[j]) * (f - j); self.ball(c.x, c.y, c.z, R * sq[0], R * sq[1], R * sq[2], seg=seg, rings=6)


K.worm = worm      # clay's pen is a plain K


class V(B):
    def __init__(self, name): super().__init__(name); self.firm = []
    joint = None      # what is made round a place of the whole figure goes back to its own joint at the end

    def join(self):
        for q, c, k in self.parts:      # small and thin things are not thinned out by lean()
            n = tris(q)
            if n < 130 or q in self.firm: q.vertex_groups.new(name="keep").add(range(len(q.data.vertices)), 1, "REPLACE")
        o = super().join()
        if self.joint is not None: o.data.transform(self.joint.inverted())
        return o

    def soft(self, w, d, h, r, col, k, m=None, n=(1, 1, 1), bulge=0, warp=None):
        """A box with round edges, puffed up by bulge; n = pieces per side."""
        H = (w / 2, d / 2, h / 2); L = []
        for a, c in zip(H, n): L.append([-a] + [-(a - r) + 2 * (a - r) * i / c for i in range(c + 1)] + [a])
        N = [len(q) - 1 for q in L]; ix, vs, fs = {}, [], []
        def v(i):
            if i not in ix:
                p = Vector(L[a][i[a]] for a in range(3)); c = Vector(max(-(H[a] - r), min(H[a] - r, p[a])) for a in range(3)); e = p - c
                if e.length > 1e-9: p = c + e.normalized() * r
                if bulge:
                    u = [p[a] / H[a] for a in range(3)]
                    for a in range(3): p[a] += (1 if u[a] > 0 else -1) * bulge * abs(u[a]) ** 3 * max(0, 1 - u[(a + 1) % 3] ** 2) * max(0, 1 - u[(a + 2) % 3] ** 2)
                if warp: p = Vector(warp(p))
                ix[i] = len(vs); vs.append(p)
            return ix[i]
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3
            for e in (0, N[a]):
                for i in range(N[b]):
                    for j in range(N[c]):
                        q = []
                        for x, y in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): t = [0, 0, 0]; t[a], t[b], t[c] = e, x, y; q.append(v(tuple(t)))
                        fs.append(tuple(q if e else q[::-1]))
        return self.mesh(vs, fs, col, k, m)

    def stripe(self, on, pts, w, col, k=CLOTH, off=.004, n=1, soft=False):
        """A thin line drawn on the skin (two triangles a step)."""
        q = [on.near(a) for a in (smooth(pts, n) if soft else pts)]; m = len(q); vs = []
        for i, (c, no) in enumerate(q): t = q[min(m - 1, i + 1)][0] - q[max(0, i - 1)][0]; s = no.cross(t).normalized() * w / 2; vs += [c + no * off - s, c + no * off + s]
        o = self.on_(vs, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(m - 1)], col, k); self._face(o, on); return o

    def stitches(self, on, pts, n, l, w, col, k=CLOTH, off=.005):
        """n stitches along a path, each a small flat thread."""
        q = smooth(pts, 4); L = [0]
        for i in range(1, len(q)): L.append(L[-1] + (q[i] - q[i - 1]).length)
        def at(s): j = next((j for j in range(1, len(L)) if L[j] >= s - 1e-9), len(L) - 1); return q[j - 1].lerp(q[j], (s - L[j - 1]) / max(1e-9, L[j] - L[j - 1]))
        vs, fs = [], []
        for i in range(n):
            s = (i + .5) / n * L[-1]; a, na = on.near(at(max(0, s - l / 2))); b, nb = on.near(at(min(L[-1], s + l / 2))); t = na.cross(b - a).normalized() * w / 2; j = len(vs); vs += [a + na * off - t, b + nb * off - t, b + nb * off + t, a + na * off + t]; fs.append((j, j + 1, j + 2, j + 3))
        o = self.on_(vs, fs, col, k); self._face(o, on); return o

    def loop(self, pts, r, col, k, ts=5, up=(0, 1, 0)):
        """A closed round bar; r = one radius or one for each point."""
        q = [Vector(p) for p in pts]; n = len(q); vs = []; u = Vector(up)
        for i, p in enumerate(q):
            t = (q[(i + 1) % n] - q[i - 1]).normalized(); s = t.cross(u).normalized(); w = s.cross(t); rr = r[i] if isinstance(r, (list, tuple)) else r
            for j in range(ts): a = j / ts * TAU; vs.append(p + s * cos(a) * rr + w * sin(a) * rr)
        return self.mesh(vs, [(i * ts + j, (i + 1) % n * ts + j, (i + 1) % n * ts + (j + 1) % ts, i * ts + (j + 1) % ts) for i in range(n) for j in range(ts)], col, k, None, True, None, True)

    def tooth(self, m, w, h, d, col, k=WET, tip=.8):
        """A blunt tooth, root at 0, standing along the frame's -z, its front to +y."""
        o = [(-.5, 0), (-.5, -.62), (-.40, -.9), (-.18, -1), (.18, -1), (.40, -.9), (.5, -.62), (.5, 0)]; vs = [(x * w * (1 if z > -.5 else 1.0), 0, z * h) for x, z in o] + [(x * w * .72, d, z * h * .88 if z else -.0) for x, z in o]
        return self.mesh(vs, [(i, i + 1, 8 + i + 1, 8 + i) for i in range(7)] + [tuple(range(8, 16))], col, k, m, True, None, True)

    def fang(self, a, b, r, col=0xe2d9bd, k=PLASTIC, bend=(0, 0, 0), seg=6):
        """A pointed tooth from a to b, bent a little."""
        a, b = Vector(a), Vector(b); return self.tube([a, a.lerp(b, .4) + Vector(bend) * .8, a.lerp(b, .75) + Vector(bend), b], [r, r * .86, r * .5, r * .06], col, k, seg)

    def key(self, m, w, h, d, col, k=PLASTIC, t=.76):
        """A button: wide at its foot, standing d out along y."""
        vs = [(x * w / 2, 0, z * h / 2) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x * w / 2 * .94, d * .7, z * h / 2 * .94) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x * w / 2 * t, d, z * h / 2 * t) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return self.mesh(vs, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4 + i, 4 + (i + 1) % 4, 8 + (i + 1) % 4, 8 + i) for i in range(4)] + [(8, 9, 10, 11)], col, k, m, True, .9, True)

    def word(self, on, s, size, m, col, k=PLASTIC, off=.006, d=None):
        """Flat letters laid on a skin (or, without one, left in their frame)."""
        t = self.text(s, size, m, col, k, 0, 1)
        if on is not None:
            for v in t.data.vertices: c, no = on.ray(v.co - Vector(d) * 2, d) if d else on.near(v.co); v.co = c + no * off
            self._face(t, on)
        return t


def lean(o, most):
    """slim(), but what join() marked as small and thin stays whole."""
    n = tris(o)
    if n <= most: return
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = most / n; m.vertex_group = "keep"; m.invert_vertex_group = True; m.vertex_group_factor = 50
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d"); print("LEAN", o.name, n, "->", tris(o))


def hide_faces(o, others=()):
    """Drop the faces nobody can ever see: inside other parts, or inside the pieces in others = [(object, matrix into o's frame)]."""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    V_ = [v.co.copy() for v in me.vertices]; F_ = [tuple(f.vertices) for f in me.polygons]
    for q, m in others: n = len(V_); V_ += [m @ v.co for v in q.data.vertices]; F_ += [tuple(n + i for i in f.vertices) for f in q.data.polygons]
    tree = BVHTree.FromPolygons(V_, F_); dirs = [Vector((math.sqrt(1 - z * z) * cos(i * 2.39996), math.sqrt(1 - z * z) * sin(i * 2.39996), z)) for i in range(90) for z in ((2 * i + 1) / 90 - 1,)]; dead = []
    for f in me.polygons:
        n = f.normal; go = [d for d in dirs if d.dot(n) > .10]
        if not any(tree.ray_cast(q + n * 3e-4, d)[0] is None for q in [f.center] + [f.center.lerp(V_[i], .85) for i in f.vertices] for d in go): dead.append(f.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); n0 = len(bm.faces); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in dead], context="FACES"); bm.to_mesh(me); bm.free(); print("HIDDEN", o.name, len(dead), "of", n0)
