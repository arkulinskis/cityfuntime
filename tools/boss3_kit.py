"""The pen of tools/models_boss3.py: the sculpting kit K of models_decor2.py (clay = balls and tubes melted into one skin, colours as
functions of the place) and what a character needs on top: things laid ON a skin (ribbon, patch, blot, stud, crack), eyes with lids, hands,
sheets of cloth, a quick picture of a whole boss in Blender (sheet).

Blender's axes: z up, the front is +y, x as in the game (x > 0 = the game's x > 0).
"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models_decor2 import K, T, PI, TAU, rx, ry, rz, rgb, ss, mix, fbm, arr, tris, bake
import glb_pack
from prop_models import slim

I4 = Matrix.Identity(4)
MATTE, PAINT, GLASS, METAL, SKIN, WET, CLOTH, HAIR, LEAF, PLASTIC, WOOD, BARK = range(12)
D = lambda a, b=None, c=None: Matrix.Diagonal((a, a if b is None else b, a if c is None else c, 1))


def smooth(pts, n=3):
    """A soft curve through the points."""
    q = [Vector(a) for a in pts]; out = []
    for i in range(len(q) - 1):
        a, b, c, d = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]
        for j in range(n): t = j / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [q[-1]]


def aim(d, up=(0, 0, 1)):
    """A turn that takes +z to the direction d."""
    return Vector(d).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()


class Skin:
    """The surface of some parts: near(p) -> the closest point and its normal; front(x, z) -> seen from +y (s = -1: from behind)."""
    def __init__(self, *objs):
        vs, fs = [], []
        for o in objs: n = len(vs); vs += [v.co.copy() for v in o.data.vertices]; fs += [tuple(n + i for i in f.vertices) for f in o.data.polygons]
        self.t = BVHTree.FromPolygons(vs, fs)

    def near(self, p): c, n, _, _ = self.t.find_nearest(Vector(p)); return c, n
    def ray(self, a, d):
        c, n, _, _ = self.t.ray_cast(Vector(a), Vector(d).normalized())
        if c is None: return self.near(a)
        return c, (n if n.dot(Vector(d)) < 0 else -n)
    def front(self, x, z, s=1): return self.ray((x, 5 * s, z), (0, -s, 0))
    def round(self, a, z, r=5): return self.ray((math.sin(a) * r, math.cos(a) * r, z), (-math.sin(a), -math.cos(a), 0))   # a = 0: the front, a > 0: towards +x


class B(K):
    M = I4

    def at(self, m=None): self.M = m or I4; return self

    def obj(self, me, col, k, smooth=True, bevel=0, mat=None, pat=0, sharp=None):
        o = super().obj(me, col, k, smooth, bevel, self.M @ (mat if mat is not None else I4), pat, sharp)
        if (self.M.determinant() < 0) != (mat is not None and mat.determinant() < 0): o.data.flip_normals()
        return o

    def lathe(self, prof, *a, **kw):   # drawn downwards it would be inside out
        if sum((a_[0] + b[0]) * (b[1] - a_[1]) for a_, b in zip(prof, prof[1:])) < 0: prof = prof[::-1]
        return super().lathe(prof, *a, **kw)

    def clay(self, *a, warp=None, **kw):
        """As K.clay; warp(points) -> points moves the finished skin (an opening pushed in)."""
        keep = self.M; self.M = I4; o = super().clay(*a, **kw); self.M = keep
        if warp: co, _ = arr(o.data); o.data.vertices.foreach_set("co", np.asarray(warp(co)).ravel()); o.data.update()
        o.data.transform(keep); 
        if keep.determinant() < 0: o.data.flip_normals()
        return o

    def mesh(self, vs, fs, col, k, mat=None, smooth=True, sharp=None, fix=False):
        me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
        if fix: bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        return self.obj(me, col, k, smooth, 0, mat, 0, sharp)

    def ring(self, R0, r, col, k, seg=18, ts=5, mat=None, a0=0, a1=TAU, r2=None):
        """A torus round z; r2 = its height radius; a piece of it from a0 to a1."""
        full = abs(a1 - a0 - TAU) < 1e-6; n = seg if full else seg + 1; vs = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg
            for j in range(ts): b = j / ts * TAU; c = R0 + math.cos(b) * r; vs.append((math.cos(a) * c, math.sin(a) * c, math.sin(b) * (r2 or r)))
        fs = [(i * ts + j, (i + 1) % n * ts + j, (i + 1) % n * ts + (j + 1) % ts, i * ts + (j + 1) % ts) for i in range(seg) for j in range(ts)]
        if not full: fs += [tuple(reversed(range(ts))), tuple((n - 1) * ts + j for j in range(ts))]
        return self.mesh(vs, fs, col, k, mat)

    def cloth(self, nx, ny, fn, col, k, thick=.03, mat=None, sharp=1.2):
        """A sheet with a back: fn(u, v) -> point."""
        w = nx + 1; me = bpy.data.meshes.new("m"); me.from_pydata([tuple(fn(i / nx, j / ny)) for j in range(ny + 1) for i in range(w)], [], [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(ny) for i in range(nx)]); me.update()
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        return self.obj(me, col, k, True, 0, mat, 0, sharp)

    def rope(self, pts, r, col, k, seg=6, n=3): 
        q = smooth(pts, n)
        if isinstance(r, (list, tuple)): m = len(r) - 1; r = [r[min(m, int(i / (len(q) - 1) * m))] + (r[min(m, int(i / (len(q) - 1) * m) + 1)] - r[min(m, int(i / (len(q) - 1) * m))]) * (i / (len(q) - 1) * m % 1) for i in range(len(q))]
        return self.tube(q, r, col, k, seg)

    # ---- laid on a skin
    def ribbon(self, on, pts, w, col, k, off=.012, n=3, flat=False, lift=.002, soft=True):
        """A strip along points, pressed onto the skin; w = width or widths; flat = a raised band, else a ridge. on.near does the pressing."""
        q = [on.near(a) for a in (smooth(pts, n) if soft else pts)]; m = len(q); vs, fs = [], []
        for i, (c, no) in enumerate(q):
            t = q[min(m - 1, i + 1)][0] - q[max(0, i - 1)][0]; s = no.cross(t).normalized(); f = i / (m - 1)
            ww = w if not isinstance(w, (list, tuple)) else w[min(len(w) - 1, int(f * (len(w) - 1)))] * (1 - f * (len(w) - 1) % 1) + w[min(len(w) - 1, int(f * (len(w) - 1)) + 1)] * (f * (len(w) - 1) % 1)
            row = [(-.5, lift - .006), (-.42, off), (.42, off), (.5, lift - .006)] if flat else [(-.5, lift), (0, off), (.5, lift)]
            vs += [c + s * (a * ww) + no * h for a, h in row]
        r = 4 if flat else 3
        for i in range(m - 1):
            for j in range(r - 1): fs.append((i * r + j, (i + 1) * r + j, (i + 1) * r + j + 1, i * r + j + 1)[::-1])
        o = self.on_(vs, fs, col, k); self._face(o, on); return o

    def on_(self, *a, **kw):   # what is laid on a skin is already in its final place
        keep = self.M; self.M = I4; o = self.mesh(*a, **kw); self.M = keep; return o

    def _face(self, o, on):   # all faces look away from the skin
        s = 0
        for f in o.data.polygons: c, no = on.near(f.center); s += f.normal.dot(no) * f.area
        if s < 0: o.data.flip_normals()

    def _out(self, o, d):   # all faces look along d
        if sum(f.normal.dot(Vector(d)) * f.area for f in o.data.polygons) < 0: o.data.flip_normals()

    def patch(self, on, pts, col, k, off=.03, d=None, rings=(1, .55), lift=-.01, puff=.0):
        """A flat piece with thick edges (outline = points in space), pressed onto the skin. d = the direction to look along."""
        pr = (lambda a: on.ray(Vector(a) - Vector(d) * 3, d)) if d else on.near
        pts = [Vector(a) for a in pts]; n = len(pts); c = sum(pts, Vector()) / n; vs, fs = [], []
        for t, h in [(1.0, lift)] + [(t, off + puff * (1 - t)) for t in rings]:
            for a in pts: q, no = pr(c + (a - c) * (t if h != lift else 1.0)); vs.append(q + no * h)
        q, no = pr(c); vs.append(q + no * (off + puff)); m = len(rings)
        for r in range(m):
            for i in range(n): j = (i + 1) % n; fs.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
        for i in range(n): fs.append((m * n + i, m * n + (i + 1) % n, len(vs) - 1))
        o = self.on_(vs, fs, col, k, sharp=.9); self._face(o, on); return o

    def blot(self, on, p, r, col, k, off=.006, n=9, seed=0, sx=1, sz=1):
        """An uneven spot: a chip in the enamel, moss, what a pigeon left."""
        c, no = on.near(p); s = no.orthogonal().normalized() if abs(no.z) > .9 else Vector((0, 0, 1)).cross(no).normalized(); u = no.cross(s); rd = random.Random(seed + int(r * 999)); vs, fs = [c + no * off * 1.6], []
        for i in range(n): a = i / n * TAU; q = r * rd.uniform(.72, 1.12); e, en = on.near(c + s * math.cos(a) * q * sx + u * math.sin(a) * q * sz); vs.append(e + en * off * .6)
        for i in range(n): fs.append((0, 1 + i, 1 + (i + 1) % n))
        o = self.on_(vs, fs, col, k); self._face(o, on); return o

    def chip(self, on, p, r, seed=0, rust=0x7d3a18, iron=0x5a4a46, drip=0):
        """Enamel gone: a rusty rim, bare iron in it, and the rust that has run down."""
        c, _ = on.near(p)
        if drip: self.ribbon(on, [c + Vector((0, 0, -r * .5)), c + Vector((.01, 0, -drip * .5)), c + Vector((0, 0, -drip))], [r * .7, r * .4, .004], 0x8f3d17, MATTE, .007)
        self.blot(on, p, r, rust, MATTE, .007, 9, seed); self.blot(on, p, r * .62, iron, METAL, .012, 7, seed + 3)

    def stud(self, on, p, r, h, col, k, seg=8, d=None, off=0):
        """A round button on the skin."""
        c, no = on.ray(Vector(p) - Vector(d) * 3, d) if d else on.near(p)
        return self.lathe([(r, -.01), (r, h * .4), (r * .72, h * .85), (1e-5, h)], col, k, seg, T(c + no * off) @ aim(no))

    def vein(self, on, p, d, L, w, col, k, seed=0, n=7, off=.005, wild=.7):
        """A vein or a crack that wanders over the skin."""
        rd = random.Random(seed); c, no = on.near(p); d = Vector(d); pts = [c]
        for i in range(n):
            t = (d - no * d.dot(no)).normalized(); t = Matrix.Rotation(rd.uniform(-wild, wild), 3, no) @ t; c, no = on.near(c + t * L / n); pts.append(c)
        return self.ribbon(on, pts, [w * .4, w, w * .7, .002], col, k, off, 1, soft=False)

    # ---- small ironware and faces
    def hexbolt(self, m, r, col, k=METAL, washer=None):
        """A bolt sticking out along m's z."""
        if washer is not None: self.lathe([(r * 1.45, 0), (r * 1.4, r * .25), (1e-5, r * .25)], washer, k, 10, m)
        self.lathe([(r, 0), (r, r * .9), (r * .82, r * 1.12), (1e-5, r * 1.15)], col, k, 6, m)

    def chain(self, pts, r, col, k=METAL, n=8, th=.3, seg=8):
        """Links along a path, every other one turned."""
        q = smooth(pts, 6); L = [0]
        for i in range(1, len(q)): L.append(L[-1] + (q[i] - q[i - 1]).length)
        for i in range(n):
            s = (i + .5) / n * L[-1]; j = next(j for j in range(1, len(L)) if L[j] >= s - 1e-9); c = q[j - 1].lerp(q[j], (s - L[j - 1]) / (L[j] - L[j - 1])); t = q[j] - q[j - 1]
            self.ring(r, r * th, col, k, seg, 4, T(c) @ aim(t) @ rz(PI / 2 * (i % 2) + .3) @ rx(PI / 2) @ D(1, 1.45, 1))

    def cap_(self, th, R, dr, col, k, seg=12, rings=3):
        """A bit of a ball's skin (half angle th, radius R) round the direction dr."""
        return self.lathe([(max(1e-5, math.sin(th * (1 - i / rings)) * R), math.cos(th * (1 - i / rings)) * R) for i in range(rings + 1)], col, k, seg, aim(dr))

    def eye(self, m, look=(0, 0), white=0xf6f2ea, iris=0x4a90c8, lid=None, lidk=PAINT, up=.35, low=None, slant=0, pupil=.30, ir=.52, seg=14, k=WET, dark=0x17121c):
        """An eye of radius 1 in the frame m, looking along +y. up = how high the front of the upper lid is lifted (radians), low = the lower lid."""
        keep = self.M; self.M = keep @ m; dr = Vector((look[0], 1, look[1])).normalized()
        self.ball(0, 0, 0, 1, 1, 1, white, k, seg, 8)
        if iris is not None: self.cap_(ir, 1.02, dr, iris, k, 14, 2); self.cap_(ir * 1.12, 1.012, dr, 0x2a2030, k, 14, 1)
        self.cap_(pupil, 1.036, dr, dark, k, 12, 2); h = (dr + Vector((-.24, 0, .27))).normalized(); self.cap_(.13, 1.05, h, 0xffffff, k, 7, 1)
        h = (dr + Vector((.2, 0, -.2))).normalized(); self.cap_(.06, 1.05, h, 0xffffff, k, 5, 1)
        pr = [(1.0, -.03), (1.1, -.05), (1.15, .02), (1.13, .12)] + [(1.13 * math.cos(a), 1.13 * math.sin(a)) for a in (.45, .95)] + [(1e-5, 1.13)]
        if lid is not None: self.lathe(pr, lid, lidk, seg, ry(slant) @ rx(up))
        if low is not None: self.lathe([(a * .985, -b) for a, b in pr][::-1], lid, lidk, seg, ry(-slant * .5) @ rx(-low))
        self.M = keep

    def hand(self, m, s, col, k, size=1.0, pose="fist", n=420, fingers=4, sharp=None, vox=.021):
        """A cartoon hand hanging down -z from the wrist at 0; the palm looks to -s * x, the thumb is at the front. A fist can hold a rod along y at z = -.22."""
        def f(q):
            if pose == "closed": q.ball(0, 0, -.22, .075, .125, .08)
            q.ball(s * .035, 0, -.10, .075, .125, .11, 0, 0); q.tube([(0, 0, .03), (.01 * s, 0, -.06)], [.075, .085], 0, 0, 8)
            for i in range(fingers):
                y = .115 - i * .23 / (fingers - 1); r = .049 - .004 * abs(i - 1.2)
                if pose != "open": q.tube([(s * .06, y, -.12), (s * .095, y * 1.05, -.21), (s * .06, y * 1.05, -.295), (-s * .02, y * 1.02, -.315), (-s * .085, y, -.27), (-s * .08, y, -.19)], [r, r * 1.08, r * 1.05, r * 1.05, r, r * .9], 0, 0, 8)
                else:   # spread, a little bent
                    a = .42 - i * .27; q.tube([(s * .03, y * .9, -.13), (s * .035, y + math.sin(a) * .09, -.23), (s * .02, y + math.sin(a) * .15, -.33), (-s * .02, y + math.sin(a) * .17, -.41 + abs(i - 1.3) * .03)], [r, r, r * .92, r * .7], 0, 0, 8)
            if pose != "open": q.tube([(0, .10, -.06), (-s * .04, .175, -.13), (-s * .09, .16, -.23), (-s * .125, .08, -.25)], [.052, .053, .049, .042], 0, 0, 8)
            else: q.tube([(0, .09, -.05), (-s * .01, .19, -.10), (-s * .02, .25, -.18)], [.052, .050, .040], 0, 0, 8)
        keep = self.M; self.M = keep @ m @ D(size); o = self.clay(f, col, k, n, vox, 2, None, 0, False, sharp); self.M = keep; return o


# ---- pictures of a whole boss, quickly
def sheet(path, parts, views=(0, 35, 90, 180), h=4.6, w=3.4, mid=None, res=620):
    """parts = [(object, matrix)]: four copies next to each other, turned; Workbench with the baked colours."""
    sc = bpy.context.scene; made = []; mid = h / 2 - .1 if mid is None else mid
    for i, v in enumerate(views):
        base = T(((i - (len(views) - 1) / 2) * w, 0, 0)) @ rz(math.radians(v))
        for o, m in parts:
            me = o.data
            if "VC" not in me.color_attributes:
                a = np.empty(len(me.vertices) * 3); me.attributes["_COL"].data.foreach_get("vector", a); a = np.clip(a.reshape(-1, 3), 0, 1) ** 2.2; c = me.color_attributes.new("VC", "FLOAT_COLOR", "POINT"); c.data.foreach_set("color", np.c_[a, np.ones(len(a))].ravel())
            me.color_attributes.active_color = me.color_attributes["VC"]
            q = bpy.data.objects.new("v", me); q.matrix_world = base @ m; sc.collection.objects.link(q); made.append(q)
    hid = [o for o in sc.objects if o not in made]
    for o in hid: o.hide_render = True
    cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); cd.type = "ORTHO"; cd.ortho_scale = max(w * len(views), h); cam.location = (0, 30, mid + 5); cam.rotation_euler = (PI / 2 - math.atan(5 / 30), 0, PI); sc.camera = cam
    r = sc.render; r.engine = "BLENDER_WORKBENCH"; s = sc.display.shading; s.light = "STUDIO"; s.color_type = "VERTEX"; s.show_cavity = True; s.show_specular_highlight = True; s.show_shadows = False; r.resolution_x, r.resolution_y = int(res * len(views)), int(res * h / w); sc.view_settings.view_transform = "Standard"; r.film_transparent = False; s.background_type = "VIEWPORT"; s.background_color = (.18, .20, .23)
    r.image_settings.file_format = "PNG"; r.filepath = path; bpy.ops.render.render(write_still=True); print("SHEET", path)
    for q in made + [cam]: bpy.data.objects.remove(q)
    for o in hid: o.hide_render = False


def write(path, objs):
    out = {o.name: glb_pack.from_blender(o) for o in objs}; n = 0
    for k, m in out.items(): n += len(m["i"]) // 3; print("PIECE", k, "tris", len(m["i"]) // 3, "verts", len(m["p"]), "size", " ".join("%.2f..%.2f" % (a, b) for a, b in zip(m["p"].min(0), m["p"].max(0))))
    print("WROTE", path, glb_pack.write(path, out) // 1024, "KB", n, "triangles")
