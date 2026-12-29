"""City Fun Time's Dex creatures, part B: possum, sharkini, bananito, frigo, toastito, croissanto, gnomo -> theme/assets/mon-c-<id>.glb

    python -I tools/slots.py blender tools/creatures_b.py -- [ids...] [--shots DIR] [--quick]

Kit: tools/figment_kit.py. What is added here (class Crit): painted gradients (tint), eyes that look about and blink (eyes, bone "lids"),
lofted shapes (loft, limb), surface finding (hit) so that small things sit ON the body, and a strip of poses (--shots).
Clips: Idle (long, with a small gag), Walk, Run; the possum also HitReact = playing dead (cft-chaos.js plays it).
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import figment_kit as K  # noqa: E402

ASSETS = os.path.abspath(os.path.join(HERE, "..", "theme", "assets"))
QUICK = "--quick" in sys.argv
R, pi, V = math.radians, math.pi, Vector
sin = lambda t, k=1, p=0.0: math.sin(2 * pi * (k * t + p))
cos = lambda t, k=1, p=0.0: math.cos(2 * pi * (k * t + p))
SIDES = ((-1, "L"), (1, "R"))
K.KINDS.update({
    "hide": (0.42, 0.0, "grain", 0.1, 0.0), "knit": (0.9, 0.0, "weave", 0.5, 0.25), "enamel": (0.22, 0.0, None, 0, 0.12), "wet": (0.16, 0.0, None, 0, 0),
    "crust": (0.5, 0.0, "fur", 0.45, 0.35), "crumb": (0.9, 0.0, "asphalt", 0.35, 0.0), "peel": (0.4, 0.0, "grain", 0.1, 0.0), "steel": (0.24, 0.9, "brushed", 0.05, 0.1), "fuzz": (0.9, 0.0, "fur", 0.7, 0.0),
})


def curve(t, *ks):   # (time, value) keys, eased
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b: u = max(0, min(1, (t - a) / (b - a))); return x + (y - x) * u * u * (3 - 2 * u)
    return ks[-1][1]


def bump(t, a, b, e=0.05):   # 0 -> 1 between a and b -> 0, eased over e
    return curve(t, (0, 0), (a, 0), (a + e, 1), (b - e, 1), (b, 0), (1, 0))


def blink(t, *at): return max([max(0.0, 1 - abs(t - a) / 0.022) for a in at] + [0]) ** 0.6


def spline(P, n):   # Catmull-Rom through tuples of any length
    out, m = [], len(P) - 1; P = [np.array(p, float) for p in P]
    for i in range(n):
        x = i / (n - 1) * m; k = min(int(x), m - 1); u = x - k; a, b, c, d = P[max(k - 1, 0)], P[k], P[k + 1], P[min(k + 2, m)]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return out


def smooth(a, b, x): x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x)


class Crit(K.Fig):
    deep = 1.18   # the game's daylight bleaches: darker middles, so that colours stay rich out there
    dirt = 0.1   # how much street dirt settles low down (the figments have 0.55)
    q = 50

    # ---- painted gradients: a colour per point, laid over the material's own
    def _add(self, o, mat, bone, smooth=True):
        o = super()._add(o, mat, bone, smooth)
        if "tint" not in o.data.attributes: o.data.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.zeros(len(o.data.vertices) * 4, np.float32))
        return o

    def tint(self, o, color, fn):
        """fn(point, normal) -> 0..1: how much of the colour goes there"""
        c = V(K.lin(color)[:3]); at = o.data.attributes["tint"].data
        for v in o.data.vertices:
            w = max(0, min(1, fn(v.co, v.normal)))
            if w <= 0: continue
            q = at[v.index].color; a = w + q[3] * (1 - w); rgb = (c * w + V(q[:3]) * q[3] * (1 - w)) / a; at[v.index].color = (*rgb, a)
        return o

    def _nodes(self, key):
        use = super()._nodes(key); nt = self.mats[key][0].node_tree; N = nt.nodes.new
        for n in nt.nodes:
            if n.type == "MATH" and n.operation == "MULTIPLY" and abs(n.inputs[1].default_value - 0.55) < 1e-4 and n.inputs[0].is_linked: n.inputs[1].default_value = self.dirt
        at = N("ShaderNodeAttribute"); at.attribute_name = "tint"; tc = N("ShaderNodeTexCoord")
        no = N("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 9; no.inputs["Detail"].default_value = 5; nt.links.new(tc.outputs["Object"], no.inputs["Vector"])
        mm = N("ShaderNodeMath"); mm.operation = "MULTIPLY_ADD"; mm.inputs[1].default_value = 0.4; mm.inputs[2].default_value = 0.8; nt.links.new(no.outputs["Fac"], mm.inputs[0])
        sc = N("ShaderNodeVectorMath"); sc.operation = "SCALE"; nt.links.new(at.outputs["Color"], sc.inputs[0]); nt.links.new(mm.outputs[0], sc.inputs["Scale"])
        mx = N("ShaderNodeMix"); mx.data_type = "RGBA"; nt.links.new(at.outputs["Alpha"], mx.inputs[0]); nt.links.new(sc.outputs[0], mx.inputs[7])
        em = next(n for n in nt.nodes if n.type == "EMISSION"); gm = N("ShaderNodeGamma"); gm.inputs[1].default_value = self.deep; hs = N("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 1.06; hs.inputs["Value"].default_value = 0.86; nt.links.new(gm.outputs[0], hs.inputs["Color"])

        def use2(what, image):
            use(what, image)
            if what == "col" and em.inputs[0].links: s = em.inputs[0].links[0].from_socket; nt.links.new(s, mx.inputs[6]); nt.links.new(mx.outputs[2], gm.inputs[0]); nt.links.new(hs.outputs[0], em.inputs[0])
        return use2

    # ---- shapes
    def _grid(self, mat, bone, rows, M=None, caps=(True, True), soft=False):
        """a skin over rings of points (a ring of one = a pole) with its own flat picture strip: one seam, half the split points of smart_project"""
        import bmesh
        bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap"); seg = max(len(r) for r in rows); P = [[V(p) for p in r] for r in rows]
        if M is not None: P = [[M @ p for p in r] for r in P]
        VV = [[bm.verts.new(p) for p in r] for r in P]; circ = [sum((r[k] - r[k - 1]).length for k in range(len(r))) if len(r) > 1 else 0.0 for r in P]
        mid = [sum(r, V()) / len(r) for r in P]; y = [0.0]
        for a, b in zip(P, P[1:]): y.append(y[-1] + max(1e-4, sum((a[k % len(a)] - b[k % len(b)]).length for k in range(seg)) / seg))
        at = lambda r, k: ((k / seg - 0.5) * circ[r], y[r])
        for r in range(len(P) - 1):
            a, b = VV[r], VV[r + 1]
            for k in range(seg):
                q = [(a[k % len(a)], at(r, k)), (a[(k + 1) % len(a)], at(r, k + 1)), (b[(k + 1) % len(b)], at(r + 1, k + 1)), (b[k % len(b)], at(r + 1, k))]; f, seen = [], set()
                for v, u in q:
                    if v not in seen: seen.add(v); f.append((v, u))
                if len(f) < 3: continue
                fc = bm.faces.new([v for v, _ in f])
                for l, (_, u) in zip(fc.loops, f): l[uv].uv = u
        for r, want in ((0, caps[0]), (len(P) - 1, caps[1])):
            if not want or len(VV[r]) < 3: continue
            fc = bm.faces.new(VV[r]); X = (P[r][0] - mid[r]).normalized(); nn = (P[r][0] - mid[r]).cross(P[r][1] - mid[r]); Y = nn.cross(X).normalized() if nn.length > 1e-9 else V((0, 0, 1))
            for l in fc.loops: d = l.vert.co - mid[r]; l[uv].uv = (d.dot(X) + 50, d.dot(Y) + 50 * (r > 0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        o = self._new(bm, mat, bone); return self._soft(o) if soft else o

    def ball(self, mat, bone, loc, size, rot=(0, 0, 0), seg=12, rings=None, cut=None):
        s = size if isinstance(size, (tuple, list)) else (size,) * 3; n = rings or max(3, round(seg * 0.55)); lo = pi if cut is None else math.acos(max(-1, min(1, cut))); n = n if cut is None else max(2, round(n * lo / pi)); rows = []
        for i in range(n + 1):
            a = lo * i / n; r, z = math.sin(a), math.cos(a); rows.append([(0, 0, z)] if r < 1e-5 else [(r * math.cos(2 * pi * k / seg), r * math.sin(2 * pi * k / seg), z) for k in range(seg)])
        return self._grid(mat, bone, rows, self._m(loc, rot, s), (False, False))

    def lathe(self, mat, bone, prof, loc=(0, 0, 0), rot=(0, 0, 0), seg=14, scale=(1, 1, 1)):
        return self._grid(mat, bone, [[(0, 0, z)] if r < 1e-4 else [(r * math.cos(2 * pi * i / seg), r * math.sin(2 * pi * i / seg), z) for i in range(seg)] for r, z in prof], self._m(loc, rot, scale), soft=True)

    def tube(self, mat, bone, pts, rad, seg=8, flat=1.0):
        P = [V(p) for p in pts]; n = len(P); rs = rad if isinstance(rad, (list, tuple)) else [rad] * n; rows = []; side = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
            if side is None: side = t.cross(V((0, 0, 1)) if abs(t.z) < 0.9 else V((0, 1, 0))).normalized()
            side = (side - t * side.dot(t)).normalized(); nn = side.cross(t)
            rows.append([p + (side * math.cos(a) + nn * math.sin(a) * flat) * max(rs[i], 1e-3) for a in [2 * pi * k / seg for k in range(seg)]])
        return self._grid(mat, bone, rows)

    def _unwrap(self, o):
        """the strips keep their own picture, the rest (boxes, melted lumps, letters) is projected; then all are packed together"""
        uv = o.data.uv_layers.active.data; bpy.context.scene.tool_settings.use_uv_select_sync = True
        A = np.empty(len(uv) * 2, np.float32); uv.foreach_get("uv", A); A = A.reshape(-1, 2)
        for p in o.data.polygons: q = A[p.loop_start:p.loop_start + p.loop_total]; p.select = bool((np.ptp(q, 0) < 1e-9).all())
        for e in o.data.edges: e.select = False
        for v in o.data.vertices: v.select = False
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE")
        bpy.ops.uv.smart_project(angle_limit=R(70), island_margin=0.0, scale_to_bounds=False)
        bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=0.0035, shape_method="CONVEX", scale=True)
        bpy.ops.object.mode_set(mode="OBJECT")

    def loft(self, mat, bone, secs, seg=12, sq=1.0, n=0):
        """a skin over rings: secs = (centre, half-width vector, half-height vector); sq < 1 = squarer rings; n = resample smoothly"""
        S = [tuple(a) + tuple(b) + tuple(c) for a, b, c in secs]
        if n: S = [tuple(x) for x in spline(S, n)]
        pw = lambda x: math.copysign(abs(x) ** sq, x); rows = []
        for s in S: c, A, B = V(s[:3]), V(s[3:6]), V(s[6:9]); rows.append([c + A * pw(math.cos(a)) + B * pw(math.sin(a)) for a in [2 * pi * k / seg for k in range(seg)]])
        return self._grid(mat, bone, [[sum(rows[0], V()) / seg]] + rows + [[sum(rows[-1], V()) / seg]])

    def limb(self, mat, bone, pts, n=8, seg=9, flat=1.0, ends=True):
        """a smooth tube through (x, y, z, radius) points, rounded at both ends"""
        P = [list(p) for p in spline(pts, n)]
        if ends:
            for at, nxt, ins in ((P[0], P[1], 0), (P[-1], P[-2], len(P))):
                d = (V(at[:3]) - V(nxt[:3])).normalized(); r = at[3]; ex = [list(V(at[:3]) + d * r * k) + [r * q] for k, q in (((0.55, 0.8), (0.88, 0.42)) if seg > 7 else ((0.7, 0.62),))]
                P = ex[::-1] + P if ins == 0 else P + ex
        return self.tube(mat, bone, [p[:3] for p in P], [p[3] for p in P], seg, flat)

    def hit(self, o, p, d):
        """where a ray from p along d meets the part: (point, normal)"""
        bvh = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [tuple(q.vertices) for q in o.data.polygons]); d = V(d).normalized()
        a, n, _, _ = bvh.ray_cast(V(p), d)
        if a is None: a, n, _, _ = bvh.find_nearest(V(p)); print("  (no hit, nearest)", tuple(round(x, 2) for x in p))
        return a, (n if n.dot(d) < 0 else -n)

    def aim(self, n):   # euler degrees that turn +z to n
        return tuple(math.degrees(a) for a in V(n).to_track_quat("Z", "Y").to_euler())

    def eyes(self, parent, x, y, z, r, iris="#4a2f1a", lid=None, look=(0.15, -1, 0.03), openn=28, low=44, pupil=0.62, white="#fffdf6", seg=14, rim=None, irisdeg=48):
        """two glossy eyes with their own bones (eyeL, eyeR) and one pair of lids (bone "lids": +x turns them shut)"""
        for s, n in SIDES:
            b = "eye" + n; c = V((s * x, y, z)); L = V((s * look[0], look[1], look[2])).normalized(); self.bone(b, c, c + V((0, 0, r)), parent)
            self.ball(self.mat(white, "eye"), b, c, r, (90, 0, 0), seg=seg, cut=-0.25)
            if rim: self.cap(self.mat(rim, "eye"), b, c, r * 1.008, L, irisdeg + 7, seg=16)
            self.cap(self.mat(iris, "eye"), b, c, r * 1.032, L, irisdeg, seg=14, rows=3); self.cap(self.mat("#0b0910", "eye"), b, c, r * 1.05, L, irisdeg * pupil, seg=12, rows=3)
            w = self.mat("#ffffff", "glow", 0.8); X = L.cross(V((0, 0, 1))).normalized(); U = X.cross(L)
            for u, v, q in ((-0.33, 0.4, 0.17), (0.3, -0.26, 0.08)): d = (L + X * u + U * v).normalized(); self.ball(w, b, c + d * r * 1.02, r * q, seg=6, rings=4)
        if lid:
            self.bone("lids", (0, y, z), (0, y, z + r), parent)
            for s, n in SIDES:
                self.ball(lid, "lids", (s * x, y, z), r * 1.13, (-openn, 0, 0), seg=seg, cut=0.0)
                if low is not None: self.ball(lid, parent, (s * x, y, z), r * 1.1, (180 + low, 0, 0), seg=seg, cut=0.0)
        self.lidturn = openn + 30

    def move(self, bones, fn):
        """bends finished parts and their bones: fn(point) -> point, for everything that hangs on these bones"""
        for o in self.parts:
            if any(o.vertex_groups[0].name == b for b in bones):
                for v in o.data.vertices: v.co = fn(v.co)
        for b in bones: h, t, p = self.bones[b]; self.bones[b] = (V(fn(h)), V(fn(t)), p)

    def grow(self, bones, at, k): self.move(bones, lambda p: V(at) + (V(p) - V(at)) * k)

    def shut(self, k): return {"lids": {"r": (self.lidturn * k, 0, 0)}}

    def words(self, mat, bone, txt, loc, size, rot=(90, 0, 0), depth=0.008):
        c = bpy.data.curves.new("t", "FONT"); c.body = txt; c.size = size; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = depth; c.resolution_u = 1; c.offset = size * 0.015
        o = bpy.data.objects.new("t", c); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
        me.transform(K.Fig._m(loc, rot)); p = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(p)
        return self._add(p, mat, bone, False)

    def _join(self):
        if "--count" in sys.argv:
            c = {}
            for o in self.parts: k = (o.data.materials[0].name, o.vertex_groups[0].name); c[k] = c.get(k, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
            for k, n in sorted(c.items(), key=lambda x: -x[1])[:60]: print("  COUNT", n, *k)
        return super()._join()

    # ---- pictures: a strip of poses, self.poses = [(turn, height, clip, t)...]
    def _shots(self, o, rig, folder):
        import bmesh
        poses = getattr(self, "poses", None) or [(0, 6, "Idle", 0), (-35, 14, "Idle", 0.3), (35, 10, "Idle", 0.55), (90, 6, "Walk", 0.25), (90, 6, "Run", 0.1), (150, 14, "Run", 0.6)]
        sc = bpy.context.scene; os.makedirs(folder, exist_ok=True); h, S = self.h, 460; ctr = V((0, 0, h * 0.5))
        w = sc.world; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.42, 0.5, 0.62, 1); bg.inputs[1].default_value = 0.8
        for loc, e, s, c in (((-2, -3, 3.4), 260, 1.2, (1, 0.93, 0.82)), ((2.6, 1.6, 2.4), 200, 0.8, (0.6, 0.8, 1)), ((2.5, -2.5, 1.2), 60, 2, (1, 0.8, 0.9))):
            l = bpy.data.lights.new("l", "AREA"); l.energy = e * h * h / 3; l.size = s * h; l.color = c; lo = bpy.data.objects.new("l", l); lo.location = V(loc) * h * 0.6; lo.rotation_euler = (ctr - lo.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(lo)
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30); me = bpy.data.meshes.new("g"); bm.to_mesh(me); g = bpy.data.objects.new("g", me); gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.2, 0.22, 1); me.materials.append(gm); sc.collection.objects.link(g)
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
        sc.render.resolution_x = sc.render.resolution_y = S; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "Standard"; sc.render.image_settings.file_format = "PNG"
        reach = max(math.hypot(v.co.x, v.co.y) for v in o.data.vertices); D = max(h, reach * 1.75) * 1.95; A = []; f = os.path.join(folder, "_one.png")
        for p in poses:
            turn, el, clip, t = p[:4]; zoom = p[4] if len(p) > 4 else 1; c = V((0, 0, h * p[5])) if len(p) > 5 else ctr; self.pose(rig, clip, t)
            cam.location = c + V((math.sin(R(turn)) * math.cos(R(el)), -math.cos(R(turn)) * math.cos(R(el)), math.sin(R(el)))) * D / zoom; cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
            sc.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f, check_existing=False); a = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(a); A.append(a.reshape(S, S, 4)); bpy.data.images.remove(im)
        os.remove(f)
        while len(A) % 3: A.append(np.zeros((S, S, 4), np.float32))
        big = np.concatenate([np.concatenate(A[i:i + 3], 1) for i in range(0, len(A), 3)][::-1], 0); im = bpy.data.images.new("strip", big.shape[1], big.shape[0]); im.pixels.foreach_set(big.ravel()); im.filepath_raw = os.path.join(folder, self.name + ".png"); im.file_format = "PNG"; im.save()


def two(t, a, k, lift=0.0, foot=0.0):
    """two legs walking: thigh +-a degrees, knee k, foot kept flat by `foot`"""
    d = {}
    for (s, n), p in zip(SIDES, (0, 0.5)): th, kn = a * sin(t, 1, p), k * max(0, -cos(t, 1, p + 0.04)); d["leg" + n] = {"r": (th, 0, 0), "l": (0, 0, lift * max(0, -cos(t, 1, p)))}; d["shin" + n] = {"r": (kn, 0, 0)}; d["foot" + n] = {"r": (-(th + kn) * foot, 0, 0)}
    return d


# ================================================================================================================ sharkini
def sharkini():
    """Sharkini Sneakerini: stands up straight, wears jeans, cannot stop looking at its new sneakers"""
    f = Crit("c-sharkini", 2.4)
    f.bone("root", (0, 0, 0.92), (0, 0, 1.2)); f.bone("chest", (0, 0.02, 1.25), (0, 0, 1.7), "root"); f.bone("head", (0, 0, 1.72), (0, -0.3, 2.1), "chest"); f.bone("jaw", (0, 0.02, 1.83), (0, -0.5, 1.72), "head"); f.bone("tail", (0, 0.3, 0.95), (0, 0.9, 0.8), "root")
    grey, white = f.mat("#4a749f", "hide"), f.mat("#f6f2e8", "hide"); B = f.ball
    # one body: belly, chest, a big head that ends in a snout
    body = f.fuse(grey, ["root", "chest", "head"], [B(grey, "root", (0, 0.03, 1.02), (0.4, 0.36, 0.36)), B(grey, "root", (0, 0.0, 1.32), (0.45, 0.41, 0.42)), B(grey, "root", (0, 0.03, 1.7), (0.42, 0.38, 0.36)), B(grey, "root", (0, 0.04, 2.02), (0.41, 0.38, 0.34)),
        B(grey, "root", (0, -0.26, 2.05), (0.34, 0.34, 0.2)), B(grey, "root", (0, -0.52, 2.05), (0.22, 0.26, 0.14)), B(grey, "root", (0, -0.72, 2.06), (0.12, 0.14, 0.085))], 0.032, 7, 960)
    for v in body.data.vertices:   # the snout and skull belong to the head only
        if v.co.z > 1.86 or (v.co.y < -0.42 and v.co.z > 1.7): f.skin_one(body, v.index, "head")
    f.tint(body, "#f8f4ea", lambda p, n: smooth(-0.02, -0.2, p.y + 0.35 * abs(p.x)) * smooth(1.98, 1.86, p.z) + smooth(0.0, -0.6, n.z) * smooth(-0.3, -0.4, p.y))
    f.tint(body, "#3d5f86", lambda p, n: 0.75 * smooth(0.12, 0.36, p.y) + 0.5 * smooth(2.12, 2.3, p.z))
    rn = random.Random(3)
    for i in range(7): a, z = rn.uniform(-2.2, 2.2), rn.uniform(1.75, 2.3); q, n = f.hit(body, (0, 0, z), (math.sin(a), math.cos(a) * 0.9 + 0.3, 0.2)); f.ball(f.mat("#416a94", "hide"), "head" if z > 1.86 else "chest", q, (0.03 * rn.uniform(0.6, 1.5), 0.03, 0.006), f.aim(-n), seg=6, rings=3)
    # the mouth: jaw, gum, tongue, two rows of teeth
    red, gum, tooth = f.mat("#7c1630", "wet"), f.mat("#e2697c", "wet"), f.mat("#fffaf0", "enamel")
    jaw = f.fuse(white, "jaw", [B(white, "jaw", (0, -0.2, 1.735), (0.33, 0.36, 0.1)), B(white, "jaw", (0, -0.36, 1.725), (0.24, 0.26, 0.08))], 0.028, 5, 300)
    f.ball(red, "jaw", (0, -0.22, 1.8), (0.285, 0.33, 0.055), seg=14); f.ball(red, "head", (0, -0.2, 1.885), (0.3, 0.36, 0.05), seg=14); f.ball(red, "head", (0, 0.03, 1.84), (0.3, 0.12, 0.12), seg=12)
    f.ball(gum, "jaw", (0, -0.3, 1.83), (0.15, 0.22, 0.045), (-6, 0, 0), seg=12)
    for i in range(11):
        a = R(-78 + 15.6 * i); x, y = 0.29 * math.sin(a), -0.21 - 0.35 * math.cos(a); L = 0.1 if i % 2 else 0.075
        f.lathe(tooth, "head", [(0.034, 0), (0.026, 0.045), (0, L)], (x, y, 1.9), (180, 0, 90 - math.degrees(a)), 5, (1, 0.6, 1))
        if i < 10: a += R(7.8); f.lathe(tooth, "jaw", [(0.03, 0), (0.022, 0.035), (0, L * 0.85)], (0.275 * math.sin(a), -0.2 - 0.33 * math.cos(a), 1.785), (0, 0, 90 - math.degrees(a)), 5, (1, 0.6, 1))
    # eyes with heavy, pleased lids; brows; nostrils; gills
    f.eyes("head", 0.265, -0.27, 2.16, 0.115, "#f0a020", grey, (0.42, -1, 0.02), openn=33, low=50, rim="#8a4a08", pupil=0.66)
    for s, n in SIDES:
        f.limb(f.mat("#2f4d70", "hide"), "head", [(s * 0.15, -0.375, 2.285, 0.018), (s * 0.25, -0.35, 2.31, 0.034), (s * 0.37, -0.25, 2.265, 0.016)], 6, 6)
        q, nn = f.hit(body, (s * 0.07, -1.2, 2.09), (0, 1, 0)); f.ball(f.mat("#22364f", "wet"), "head", q, (0.022, 0.014, 0.008), f.aim(nn), seg=7, rings=4)
        for i in range(3):
            pts = []
            for j in range(5): q, nn = f.hit(body, (s * 1.2, 0.06 + i * 0.07 + 0.03 * math.sin(j / 4 * pi), 1.79 - j * 0.055 + i * 0.012), (-s, 0, 0)); pts.append((*(q + nn * 0.002), 0.012 * math.sin((j + 0.6) / 5.2 * pi)))
            f.tube(f.mat("#24405e", "wet"), ["chest", "head"], [p[:3] for p in pts], [p[3] for p in pts], 5)
    # fins: back, arms, tail out of the jeans
    fin = lambda b, secs, m=grey, n=9: f.loft(m, b, secs, 10, n=n)
    d = fin("chest", [((0, 0.3, 1.72), (0, 0.06, 0.24), (0.07, 0, 0)), ((0, 0.5, 1.76), (0, 0.06, 0.18), (0.045, 0, 0)), ((0, 0.68, 1.72), (0, 0.05, 0.11), (0.028, 0, 0)), ((0, 0.82, 1.6), (0, 0.012, 0.012), (0.008, 0, 0))]); f.tint(d, "#3d5f86", lambda p, n: smooth(0.4, 0.8, p.y))
    for s, n in SIDES:
        b = "arm" + n; f.bone(b, (s * 0.38, 0.0, 1.55), (s * 0.7, -0.05, 1.2), "chest")
        a = fin(b, [((s * 0.36, 0.0, 1.55), (0, 0.12, 0.05), (s * 0.05, 0, 0.05)), ((s * 0.52, -0.03, 1.42), (0, 0.145, 0.03), (s * 0.035, 0, 0.04)), ((s * 0.66, -0.04, 1.22), (0, 0.12, 0), (s * 0.025, 0, 0.02)), ((s * 0.72, -0.0, 1.0), (0, 0.035, 0), (s * 0.012, 0, 0.006))]); f.tint(a, "#3d5f86", lambda p, n: smooth(1.3, 1.02, p.z)); f.tint(a, "#f8f4ea", lambda p, n, s=s: smooth(-0.1, -0.7, n.x * s))
    f.limb(grey, ["root", "tail"], [(0, 0.2, 0.98, 0.2), (0, 0.42, 0.88, 0.15), (0, 0.62, 0.86, 0.09), (0, 0.76, 0.9, 0.05)], 8, 10)
    for up in (1, -1): fin("tail", [((0, 0.74, 0.9), (0, 0.12, 0), (0.05, 0, 0)), ((0, 0.86, 0.9 + 0.17 * up), (0, 0.13, 0.02 * up), (0.034, 0, 0)), ((0, 1.02, 0.9 + (0.38 if up > 0 else -0.27)), (0, 0.03, 0.01), (0.012, 0, 0))], f.mat("#4b739b", "hide"), 6)
    # jeans, belt, pockets, seams
    jean, seam, dark = f.mat("#2c5fa8", "knit"), f.mat("#ffb347", "cloth"), f.mat("#1d437e", "knit")
    hip = f.lathe(jean, "root", [(0.24, 0.6), (0.36, 0.68), (0.425, 0.82), (0.44, 0.96), (0.43, 1.03)], (0, 0.02, 0), seg=20, scale=(1, 0.95, 1))
    f.tint(hip, "#7fa9de", lambda p, n: 0.5 * smooth(-0.1, -0.35, p.y) * smooth(0.95, 0.8, p.z))
    f.lathe(f.mat("#7a4522", "skin"), "root", [(0.425, 0.985), (0.45, 0.99), (0.452, 1.055), (0.425, 1.06)], (0, 0.02, 0), seg=22, scale=(1, 0.95, 1))
    f.box(f.mat("#ffcf4a", "steel"), "root", (0, -0.42, 1.02), (0.15, 0.035, 0.105), bevel=0.02); f.box(f.mat("#5a3016", "skin"), "root", (0, -0.436, 1.02), (0.085, 0.02, 0.05), bevel=0.01)
    for a in (-50, 50, -125, 125, 180): f.box(dark, "root", (0.452 * math.sin(R(a)), 0.02 - 0.43 * math.cos(R(a)), 1.02), (0.035, 0.02, 0.12), (0, 0, a), 0.008)
    for s in (-1, 1): f.tube(seam, "root", [tuple(V((0.452 * math.sin(R(a)) * s * (1 - 0.0 * i), 0.02 - 0.432 * math.cos(R(a)), z))) for i, (a, z) in enumerate(((22, 0.98), (27, 0.9), (38, 0.855), (56, 0.84)))], 0.007, 4)
    f.tube(seam, "root", [(0, -0.4, 0.97), (0, -0.405, 0.85), (0, -0.36, 0.72)], 0.007, 4); f.ball(f.mat("#ffcf4a", "steel"), "root", (0.05, -0.41, 0.945), (0.018, 0.012, 0.018), seg=8)
    for s in (-1, 1): f.box(dark, "root", (s * 0.2, 0.405, 0.84), (0.19, 0.03, 0.17), (14, 0, s * 25), 0.02)
    for s, n in SIDES:
        lg, sh, ft, x = "leg" + n, "shin" + n, "foot" + n, s * 0.215
        f.bone(lg, (x, 0.02, 0.76), (x, 0, 0.45), "root"); f.bone(sh, (x, 0, 0.47), (x, 0, 0.2), lg); f.bone(ft, (x, 0.02, 0.2), (x, -0.2, 0.05), sh)
        o = f.lathe(jean, [lg, sh], [(0.12, 0.78), (0.2, 0.72), (0.19, 0.6), (0.172, 0.5), (0.182, 0.46), (0.168, 0.41), (0.175, 0.36), (0.165, 0.3)], (x, 0.02, 0), seg=14); f.tint(o, "#8fb6e8", lambda p, nn: 0.7 * smooth(-0.05, -0.18, p.y) * smooth(0.16, 0.0, abs(p.z - 0.5)))
        f.lathe(f.mat("#a9c6ec", "knit"), sh, [(0.16, 0.2), (0.196, 0.205), (0.2, 0.3), (0.185, 0.31), (0.16, 0.305)], (x, 0.02, 0), (0, 0, 0), 14)
        f.tube(seam, [lg, sh], [(x + s * 0.198, 0.02, 0.7), (x + s * 0.18, 0.02, 0.5), (x + s * 0.17, 0.02, 0.32)], 0.007, 4)
        if s > 0: f.box(f.mat("#e8553c", "cloth"), lg, (x, -0.165, 0.56), (0.12, 0.03, 0.11), (4, 8, 0), 0.012); [f.box(seam, lg, (x + a, -0.183, 0.56 + b), (0.03 if b else 0.008, 0.01, 0.008 if b else 0.03), (4, 8, 0), 0) for a, b in ((-0.06, 0), (0.06, 0), (0, 0.055), (0, -0.055))]
        sneaker(f, ft, x, 0.0, s)

    def pose(t, breathe=0.0): return {"chest": {"s": (1 + breathe, 1 + breathe, 1)}}

    def idle(t):
        br = 0.014 * sin(t, 3); down = bump(t, 0.3, 0.62, 0.07); proud = bump(t, 0.68, 0.94, 0.06); tap = down * max(0, sin(t, 16)) * (0.42 < t < 0.58)
        side = 16 * bump(t, 0.06, 0.26, 0.05); d = {"root": {"l": (0.02 * down, 0, 0.012 * sin(t, 3)), "r": (0, 2.5 * down, 0)}, "chest": {"s": (1 + br, 1 + br, 1), "r": (9 * down - 7 * proud, 0, -6 * down)}, "head": {"r": (24 * down - 8 * proud, 6 * proud * sin(t, 4), side - 12 * down)},
             "jaw": {"r": (6 + 3 * sin(t, 3) + 15 * proud + 6 * down, 0, 0)}, "tail": {"r": (0, 0, 14 * sin(t, 2) + 16 * proud * sin(t, 10))}, "armL": {"r": (6 * sin(t, 3), 8 + 40 * proud, 0)}, "armR": {"r": (6 * sin(t, 3, 0.1), -8 - 40 * proud, 0)}, **f.shut(max(blink(t, 0.05, 0.28, 0.65), 0.3 * down, 0.25 * proud))}
        g = {"r": (14 * down - 6 * proud, 0, -6 * down)}; d["eyeL"] = d["eyeR"] = g
        d["legR"] = {"r": (-16 * down, 0, 0)}; d["footR"] = {"r": (12 * down - 24 * tap, 0, 10 * down)}
        return d
    walk = lambda t: {"root": {"l": (0.03 * sin(t, 1, 0.25), 0, 0.045 * abs(cos(t))), "r": (3, 4 * sin(t, 1, 0.25), 7 * sin(t))}, "chest": {"r": (0, -4 * sin(t, 1, 0.25), -10 * sin(t))}, "head": {"r": (3 * cos(t, 2), 0, 4 * sin(t))}, "jaw": {"r": (8 + 4 * sin(t, 2), 0, 0)}, "tail": {"r": (0, 0, -22 * sin(t))},
                      "armL": {"r": (-28 * sin(t), 14, 0)}, "armR": {"r": (28 * sin(t), -14, 0)}, **two(t, 27, 42, 0, 0.75)}
    run = lambda t: {"root": {"l": (0, 0, 0.1 * abs(cos(t))), "r": (14, 3 * sin(t, 1, 0.25), 9 * sin(t))}, "chest": {"r": (4, 0, -14 * sin(t))}, "head": {"r": (-12 + 4 * cos(t, 2), 0, 5 * sin(t))}, "jaw": {"r": (20 + 7 * sin(t, 2), 0, 0)}, "tail": {"r": (-10, 0, -28 * sin(t))},
                     "armL": {"r": (10 - 30 * sin(t), 62, 0)}, "armR": {"r": (10 + 30 * sin(t), -62, 0)}, **two(t, 44, 75, 0, 0.6)}
    f.clip("Idle", 5.0, idle); f.clip("Walk", 0.8, walk); f.clip("Run", 0.55, run)
    return f


def sneaker(f, b, x, y, s):
    """one red high-top, laces and all; the toes point a little outwards"""
    red, rub, sole, lace, dark = f.mat("#ef3b33", "knit"), f.mat("#fffaf0", "plastic"), f.mat("#f3efe4", "rubber"), f.mat("#ffffff", "cloth"), f.mat("#ffc629", "plastic")
    n0 = len(f.parts)
    f.loft(sole, b, [((x, y0, z), (w, 0, 0), (0, 0, h)) for y0, w, z, h in ((0.2, 0.05, 0.055, 0.04), (0.185, 0.105, 0.052, 0.05), (0.05, 0.125, 0.052, 0.052), (-0.12, 0.14, 0.052, 0.052), (-0.28, 0.15, 0.055, 0.052), (-0.38, 0.115, 0.062, 0.05), (-0.43, 0.05, 0.07, 0.04))], 12, 0.55)
    f.loft(f.mat("#ef3b33", "rubber"), b, [((x, y0, 0.062), (w, 0, 0), (0, 0, 0.012)) for y0, w in ((0.205, 0.05), (0.19, 0.112), (0.05, 0.131), (-0.28, 0.156), (-0.385, 0.121), (-0.438, 0.05))], 8, 0.5)
    up = f.loft(red, b, [((x, y0, z), (w, 0, 0), (0, 0, h)) for y0, w, z, h in ((0.175, 0.05, 0.17, 0.09), (0.15, 0.105, 0.17, 0.13), (0.03, 0.118, 0.175, 0.15), (-0.08, 0.122, 0.15, 0.115), (-0.2, 0.13, 0.12, 0.08), (-0.3, 0.115, 0.105, 0.06), (-0.36, 0.06, 0.1, 0.04))], 12, 0.8, n=9)
    f.lathe(red, b, [(0.1, 0.0), (0.125, 0.02), (0.128, 0.1), (0.115, 0.12), (0.1, 0.11)], (x, y + 0.06, 0.2), (-6, 0, 0), 14)
    f.loft(rub, b, [((x, y0, z), (w, 0, 0), (0, 0, h)) for y0, w, z, h in ((-0.24, 0.128, 0.105, 0.072), (-0.3, 0.13, 0.1, 0.075), (-0.37, 0.095, 0.095, 0.055), (-0.41, 0.03, 0.09, 0.03))], 12, 0.8, n=6)
    for i in range(4):   # laces across, over the tongue
        yy = -0.08 - 0.045 * i; pts = []
        for j in range(5): q, nn = f.hit(up, (x + (j - 2) * 0.034, yy, 0.6), (0, 0, -1)); pts.append(tuple(q + V((0, 0, 0.008))))
        f.tube(lace, b, pts, 0.012, 4)
        for j in (0, 4): f.box(dark, b, pts[j], (0.028, 0.028, 0.012), (0, (j - 2) * 14, 0), 0)
    bow = f.hit(up, (x, -0.075, 0.6), (0, 0, -1))[0] + V((0, 0, 0.02)); f.ball(lace, b, bow, 0.02, seg=6, rings=4)
    for k in (-1, 1):
        f.tube(lace, b, [tuple(bow + V(p)) for p in ((0, 0, 0), (k * 0.05, -0.02, 0.035), (k * 0.095, -0.03, 0.02), (k * 0.085, -0.04, -0.012), (k * 0.03, -0.02, 0.0))], 0.009, 4)
        f.tube(lace, b, [tuple(bow + V(p)) for p in ((0, 0, 0), (k * 0.035, -0.05, 0.005), (k * 0.055, -0.09, -0.03))], [0.009, 0.009, 0.007], 4)
    for k in (-1, 1):   # a shark's tooth on each side instead of a brand
        q, nn = f.hit(up, (x + k * 0.5, -0.03, 0.165), (-k, 0, 0)); f.lathe(rub, b, [(0.05, 0), (0.036, 0.04), (0, 0.11)], q + V((0, 0, 0.045)), (180, 0, 0), 5, (0.25, 1, 1))
    f.box(rub, b, (x, y + 0.178, 0.19), (0.05, 0.02, 0.14), (-4, 0, 0), 0.008)
    T = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(R(9 * s), 4, "Z") @ Matrix.Translation((-x, -y, 0))
    for o in f.parts[n0:]: o.data.transform(T)


def _skin_one(self, o, i, bone):
    for g in o.vertex_groups: g.remove([i])
    (o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)).add([i], 1.0, "REPLACE")


Crit.skin_one = _skin_one

def tuft(f, m, b, p, d, L, r, seg=4, bend=0.25):
    """one lock of fur: a bent, flattened spike at p along d"""
    p, d = V(p), V(d).normalized(); q = p + d * L * 0.5 + V((0, 0, L * 0.05)); e = p + d * L + V((0, 0, -L * bend))
    return f.tube(m, b, [tuple(p - d * r * 0.4), tuple(q), tuple(e)], [r * 0.8, r * 0.62, 0.002], seg, 0.8)


def patch(f, m, b, o, outline, lift=0.006, d=(0, 1, 0), off=3.0):
    """a flat shape laid on a part: outline = points (their depth along d is found on the surface)"""
    d = V(d); c = sum((V(p) for p in outline), V()) / len(outline); put = lambda p: (lambda q: tuple(q[0] + q[1] * lift))(f.hit(o, V(p) - d * off, d))
    ring = [V(p) for p in outline]; rows = [[put(p) for p in ring], [put(c + (p - c) * 0.55) for p in ring], [put(c)]]
    g = f._grid(m, b, rows, caps=(False, False)); return g


def smile(f, o, b, c, w, h, lip, dip=0.25, teeth=True, lift=0.006, low=False, n=18):
    """an open cartoon mouth painted on a body: dark inside, tongue, teeth, lips. c = its middle, w x h; dip = how far the corners turn up"""
    c = V(c); top = lambda x: dip * h * x * x; bot = lambda x: -h * math.sqrt(max(0, 1 - x * x)) + dip * h * x * x
    P = [(x, top(x)) for x in [math.cos(pi * i / (n // 2)) for i in range(n // 2)]] + [(x, bot(x)) for x in [-math.cos(pi * i / (n // 2)) for i in range(n // 2)]]
    out = [c + V((x * w, 0, z)) for x, z in P]; patch(f, f.mat("#6d1024", "wet"), b, o, out, lift)
    T = [(0.62 * math.cos(a), -h * 0.62 + 0.3 * h * math.sin(a)) for a in [2 * pi * k / 12 for k in range(12)]]; patch(f, f.mat("#f2647c", "wet"), b, o, [c + V((x * w, 0, max(z, bot(x) + 0.015 * h))) for x, z in T], lift * 2)
    if teeth: xs = [-0.8 + 0.2 * i for i in range(9)]; patch(f, f.mat("#fff8e8", "glow", 0.2), b, o, [c + V((x * w, 0, top(x) - 0.01)) for x in xs] + [c + V((x * w, 0, max(top(x) - 0.3 * h, bot(x) + 0.03))) for x in xs[::-1]], lift * 4)
    R_ = [f.hit(o, p - V((0, 3, 0)), (0, 1, 0)) for p in out]; f.tube(lip, b, [tuple(q + nn * lift) for q, nn in R_ + R_[:2]], w * 0.05, 5)


def four(t, a, k, pairs=((("FL", 0), ("BR", 0.05), ("FR", 0.5), ("BL", 0.55))), foot=0.6):
    d = {}
    for n, p in pairs: th, kn = a * sin(t, 1, p), k * max(0, -cos(t, 1, p + 0.04)); d["leg" + n] = {"r": (th, 0, 0)}; d["shin" + n] = {"r": (kn, 0, 0)}; d["foot" + n] = {"r": (-(th + kn) * foot, 0, 0)}
    return d


# ================================================================================================================ possum
def possum():
    """Possum: scruffy, polite, carries its baby on its back. When you come close it dies, loudly; one eye checks if you believe it."""
    f = Crit("c-possum", 1.3); f.dirt = 0.2
    f.bone("root", (0, 0.1, 0.55), (0, 0, 0.8)); f.bone("chest", (0, -0.2, 0.62), (0, -0.5, 0.7), "root"); f.bone("head", (0, -0.52, 0.78), (0, -1, 0.85), "chest"); f.bone("jaw", (0, -0.74, 0.745), (0, -1.1, 0.7), "head"); f.bone("tongue", (0, -0.94, 0.735), (0, -1.1, 0.6), "jaw")
    f.bone("tail1", (0, 0.66, 0.6), (0, 1, 0.6), "root"); f.bone("tail2", (0, 1.05, 0.55), (0, 1.3, 0.8), "tail1"); f.bone("tail3", (0, 1.34, 0.85), (0, 1.2, 1.2), "tail2")
    fur, face, dark, pink = f.mat("#8d8b96", "fuzz"), f.mat("#f7f1e6", "fuzz"), f.mat("#37323f", "fuzz"), f.mat("#f29aa6", "skin"); B = f.ball
    body = f.fuse(fur, ["root", "chest"], [B(fur, "root", (0, 0.36, 0.62), (0.33, 0.36, 0.32)), B(fur, "root", (0, 0.02, 0.62), (0.31, 0.36, 0.29)), B(fur, "root", (0, -0.28, 0.63), (0.26, 0.3, 0.26)), B(fur, "root", (0, -0.48, 0.73), (0.19, 0.18, 0.2)), B(fur, "root", (-0.2, 0.42, 0.45), (0.15, 0.2, 0.2)), B(fur, "root", (0.2, 0.42, 0.45), (0.15, 0.2, 0.2))], 0.03, 5, 560, 0.03, 5)
    f.tint(body, "#5a5664", lambda p, n: 0.8 * smooth(0.72, 0.9, p.z)); f.tint(body, "#ded8d2", lambda p, n: 0.85 * smooth(0.5, 0.34, p.z) + 0.8 * smooth(-0.3, -0.5, p.y) * smooth(0.75, 0.6, p.z))
    head = f.fuse(face, "head", [B(face, "head", (0, -0.68, 0.87), (0.225, 0.22, 0.21)), B(face, "head", (-0.12, -0.72, 0.8), (0.12, 0.14, 0.12)), B(face, "head", (0.12, -0.72, 0.8), (0.12, 0.14, 0.12)), B(face, "head", (0, -0.9, 0.82), (0.12, 0.17, 0.095)), B(face, "head", (0, -1.05, 0.805), (0.075, 0.12, 0.062))], 0.022, 5, 560)
    f.tint(head, "#8d8b96", lambda p, n: smooth(-0.62, -0.5, p.y) + 0.8 * smooth(0.95, 1.06, p.z) * smooth(0.12, 0.0, abs(p.x))); f.tint(head, "#4a4452", lambda p, n: 0.9 * smooth(0.13, 0.06, (p - V((math.copysign(0.13, p.x), -0.85, 0.94))).length)); f.tint(head, "#f29aa6", lambda p, n: 0.75 * smooth(-1.0, -1.12, p.y) + 0.35 * smooth(0.1, 0.03, (p - V((math.copysign(0.2, p.x), -0.8, 0.8))).length))
    B(f.mat("#ef7d8e", "wet"), "head", (0, -1.165, 0.825), (0.05, 0.042, 0.04), seg=10); [B(f.mat("#8a3445", "wet"), "head", (s * 0.024, -1.2, 0.822), (0.011, 0.009, 0.013), seg=6) for s in (-1, 1)]
    # the jaw, the awkward grin, the tongue (tucked in until it dies)
    red, tooth = f.mat("#7c1a30", "wet"), f.mat("#fffaee", "enamel")
    f.fuse(face, "jaw", [B(face, "jaw", (0, -0.86, 0.735), (0.105, 0.16, 0.04)), B(face, "jaw", (0, -1.0, 0.735), (0.06, 0.09, 0.03))], 0.016, 4, 180); B(red, "jaw", (0, -0.9, 0.76), (0.09, 0.17, 0.022)); B(red, "head", (0, -0.9, 0.768), (0.09, 0.18, 0.025))
    for s in (-1, 1):
        for i in range(6): y = -1.11 + i * 0.045; x = s * (0.036 + 0.063 * math.sqrt(i / 5)); f.lathe(tooth, "head", [(0.013, 0), (0, 0.055 if i == 1 else 0.036)], (x, y, 0.775), (180, 0, 0), 4); f.lathe(tooth, "jaw", [(0.011, 0), (0, 0.03)], (x * 0.93, y + 0.022, 0.752), (0, 0, 0), 4)
    f.loft(f.mat("#f2647c", "wet"), "tongue", [((0, -0.92, 0.765), (0.045, 0, 0), (0, 0, 0.012)), ((0, -1.02, 0.762), (0.05, 0, 0), (0, 0.0, 0.012)), ((0.0, -1.07, 0.7), (0.052, 0, 0), (0, 0.012, 0)), ((0, -1.08, 0.6), (0.05, 0, 0), (0, 0.012, 0)), ((0, -1.075, 0.55), (0.025, 0, 0), (0, 0.01, 0))], 8, n=7)
    f.eyes("head", 0.118, -0.865, 0.945, 0.07, "#3a2418", dark, (0.42, -1, 0.12), openn=40, low=52, irisdeg=62, pupil=0.75)
    for s, n in SIDES:
        e = f.loft(dark, "ear" + n if f.bone("ear" + n, (s * 0.15, -0.6, 1.03), (s * 0.3, -0.6, 1.3), "head") is None else "", [((s * 0.14, -0.6, 1.0), (0.05, 0, 0.02 * s), (0, 0.03, 0)), ((s * 0.2, -0.61, 1.1), (0.115, 0, 0.03 * s), (0, 0.03, 0)), ((s * 0.235, -0.6, 1.19), (0.13, 0, 0.03 * s), (0, 0.024, 0)), ((s * 0.255, -0.585, 1.26), (0.085, 0, 0.02 * s), (0, 0.014, 0)), ((s * 0.262, -0.58, 1.285), (0.03, 0, 0.0), (0, 0.006, 0))], 10, n=8)
        f.tint(e, "#f29aa6", lambda p, nn: 0.9 * smooth(1.225, 1.27, p.z)); B(f.mat("#d9788a", "skin"), "ear" + n, (s * 0.215, -0.632, 1.14), (0.075, 0.02, 0.08), (8, s * 12, 0), seg=12)
        for i in range(3): f.tube(f.mat("#2a2530", "plastic"), "head", [(s * 0.07, -1.03, 0.82 - i * 0.012), (s * 0.2, -1.05 + i * 0.03, 0.86 - i * 0.05), (s * 0.34, -0.99 + i * 0.05, 0.86 - i * 0.09)], [0.005, 0.004, 0.0015], 3)
        for i, (z, L) in enumerate(((0.86, 0.13), (0.79, 0.16), (0.72, 0.13))): q, nn = f.hit(head, (s, -0.66, z), (-s, 0, 0)); tuft(f, face, "head", q - nn * 0.02, nn + V((0, 0.9, -0.25)), L, 0.05)
    for i in range(3): tuft(f, dark, "head", (-0.05 + 0.05 * i, -0.7, 1.05), (0.4 * (i - 1), 0.35, 1), 0.13, 0.03)
    rn = random.Random(7)
    for i in range(76):   # shaggy coat, two greys
        a, y = -2.1 + 4.2 * ((i * 0.618) % 1), -0.42 + 1.1 * (i + 0.5) / 76; q, nn = f.hit(body, (0, y, 0.62), (math.sin(a), 0.15 * (y > 0.4), math.cos(a))); nn = -nn
        tuft(f, f.mat(rn.choice(("#7c7986", "#8d8b96", "#a5a2ad", "#6a6674") if abs(a) < 1.5 else ("#b9b5bb", "#a5a2ad")), "fuzz"), ["root", "chest"], q - nn * 0.022, nn * 0.42 + V((nn.x * 0.2, 1, -0.3 * abs(nn.x) - 0.05)), rn.uniform(0.17, 0.26), rn.uniform(0.036, 0.05), 4, 0.08)
    # hands and feet
    for s, n in SIDES:
        for fb, y, up in (("F", -0.3, "chest"), ("B", 0.42, "root")):
            b, sh, ft, x = "leg" + fb + n, "shin" + fb + n, "foot" + fb + n, s * 0.19; f.bone(b, (x, y, 0.5), (x, y, 0.3), up); f.bone(sh, (x, y + 0.02, 0.28), (x, y, 0.1), b); f.bone(ft, (x, y, 0.08), (x, y - 0.1, 0.03), sh)
            l = f.limb(f.mat("#6b6774", "fuzz"), [b, sh], [(x * 0.9, y, 0.52, 0.15), (x, y + 0.02, 0.36, 0.115), (x * 1.05, y + 0.03, 0.22, 0.078), (x * 1.05, y, 0.1, 0.058)], 6, 8); f.tint(l, "#2f2b36", lambda p, nn: smooth(0.3, 0.12, p.z))
            B(pink, ft, (x * 1.05, y - 0.03, 0.045), (0.058, 0.075, 0.036), seg=8)
            for k in range(4): a = R(-42 + 28 * k); f.limb(pink, ft, [(x * 1.05 + 0.03 * math.sin(a), y - 0.06, 0.045, 0.02), (x * 1.05 + 0.09 * math.sin(a), y - 0.06 - 0.055 * math.cos(a), 0.038, 0.018), (x * 1.05 + 0.13 * math.sin(a), y - 0.06 - 0.1 * math.cos(a), 0.018, 0.014)], 3, 4)
    # the tail: bare, pink, ringed
    tl = f.limb(pink, ["root", "tail1", "tail2", "tail3"], [(0, 0.6, 0.66, 0.1), (0, 0.82, 0.62, 0.08), (0, 1.05, 0.56, 0.066), (0, 1.26, 0.68, 0.056), (0, 1.34, 0.9, 0.047), (0, 1.24, 1.12, 0.039), (0, 1.06, 1.16, 0.032), (0, 0.99, 1.04, 0.026), (0, 1.07, 0.98, 0.016)], 22, 8)
    vs = tl.data.vertices; f.tint(tl, "#c96a7c", lambda p, nn: 0.0); at = tl.data.attributes["tint"].data; c1, c2 = K.lin("#c4627a"), K.lin("#6b6774")
    for v in vs: k = smooth(0.95, 0.72, v.co.y) * (v.co.z < 0.85); at[v.index].color = (*c2[:3], k) if k > 0 else (*c1[:3], 0.55 * ((v.index // 8) % 2))
    # the baby on its back
    f.bone("baby", (0, 0.12, 0.9), (0, 0, 1.1), "root"); lf = f.mat("#b3b0ba", "fuzz"); bb = f.fuse(lf, "baby", [B(lf, "baby", (0, 0.2, 0.97), (0.115, 0.16, 0.1)), B(lf, "baby", (0, 0.03, 1.04), (0.105, 0.11, 0.1)), B(lf, "baby", (0, -0.075, 1.02), (0.05, 0.07, 0.045))], 0.02, 4, 260); f.tint(bb, "#fbf6ec", lambda p, n: smooth(0.07, 0.0, p.y))
    B(f.mat("#ef7d8e", "wet"), "baby", (0, -0.145, 1.028), 0.02, seg=6)
    for s in (-1, 1):
        B(f.mat("#0d0a10", "eye"), "baby", (s * 0.055, -0.045, 1.085), 0.03, seg=8); B(f.mat("#ffffff", "glow", 0.8), "baby", (s * 0.062, -0.07, 1.098), 0.009, seg=5); B(dark, "baby", (s * 0.095, 0.05, 1.14), (0.052, 0.014, 0.055), (0, s * 20, 0), seg=8)
        f.limb(pink, "baby", [(s * 0.09, 0.1, 0.96, 0.028), (s * 0.16, 0.06, 0.92, 0.024), (s * 0.19, 0.0, 0.88, 0.022)], 3, 5)
    f.limb(pink, "baby", [(0, 0.34, 0.97, 0.024), (0.06, 0.44, 1.0, 0.018), (0.12, 0.46, 1.08, 0.012)], 5, 5)

    legs = [a + b for a in ("leg", "shin", "foot") for b in ("FL", "FR", "BL", "BR")]; hd = ["head", "jaw", "tongue", "earL", "earR", "eyeL", "eyeR", "lids"]   # low-slung, big-headed
    f.move([b for b in f.bones if b not in legs], lambda p: V((p[0], p[1], p[2] - 0.13))); f.move(legs, lambda p: V((p[0], p[1], p[2] if p[2] < 0.1 else 0.1 + (p[2] - 0.1) * 0.69))); f.grow(hd, (0, -0.5, 0.62), 1.16)

    def tail(t, a, k=1): return {f"tail{i}": {"r": (4 * sin(t, k, -0.1 * i), 0, a * sin(t, k, -0.12 * i))} for i in (1, 2, 3)}
    tuck = {"tongue": {"s": 0.05, "l": (0, 0.1, 0.02)}}

    def idle(t):
        br = 0.016 * sin(t, 3); up = bump(t, 0.1, 0.36, 0.05); grin = bump(t, 0.62, 0.9, 0.04); sn = 3 * sin(t, 25) * bump(t, 0.36, 0.6, 0.06)
        return {"root": {"l": (0, 0, 0.008 * sin(t, 3))}, "chest": {"s": (1 + br, 1, 1 + br), "r": (-7 * up, 0, 0)}, "head": {"r": (-12 * up + sn + 5 * grin, 5 * grin, 26 * up * sin(t, 4, -0.1) - 6 * grin)}, "jaw": {"r": (5 + 9 * grin + 2 * abs(sn) / 3, 0, 0)}, **tuck, **tail(t, 12, 2),
                "earL": {"r": (0, 14 * bump(t, 0.2, 0.26, 0.02) + 10 * grin, 0)}, "earR": {"r": (0, -14 * bump(t, 0.3, 0.37, 0.02) - 10 * grin, 0)}, "baby": {"r": (3 * sin(t, 3), 0, 18 * sin(t, 2, 0.3)), "l": (0, 0, 0.03 * bump(t, 0.7, 0.8, 0.04))}, **f.shut(max(blink(t, 0.07, 0.4, 0.58, 0.93), 0.12))}
    walk = lambda t: {"root": {"l": (0, 0, 0.02 * abs(cos(t, 1, 0.12))), "r": (0, 5 * sin(t, 1, 0.2), 5 * sin(t))}, "chest": {"r": (0, 0, -9 * sin(t))}, "head": {"r": (5 * cos(t, 2), 0, 6 * sin(t))}, "jaw": {"r": (3, 0, 0)}, **tuck, **tail(t, 16), "baby": {"r": (5 * sin(t, 2), 8 * sin(t), 0), "l": (0, 0, 0.012 * abs(sin(t, 1)))}, **four(t, 30, 45)}
    run = lambda t: {"root": {"l": (0, 0, 0.09 * max(0, sin(t))), "r": (10 * sin(t, 1, 0.2), 0, 0)}, "chest": {"r": (-12 * sin(t, 1, 0.3), 0, 0)}, "head": {"r": (-6 * sin(t, 1, 0.2) - 6, 0, 0)}, "jaw": {"r": (16, 0, 0)}, **tuck, "tail1": {"r": (-14 + 14 * sin(t), 0, 0)}, "tail2": {"r": (16 * sin(t, 1, -0.15), 0, 0)}, "tail3": {"r": (16 * sin(t, 1, -0.3), 0, 0)}, "earL": {"r": (-25, 0, 0)}, "earR": {"r": (-25, 0, 0)},
                     "baby": {"r": (-22 + 10 * sin(t), 0, 0), "l": (0, 0, 0.04 * abs(sin(t, 1, 0.1)))}, **four(t, 48, 60, (("FL", 0), ("FR", 0.1), ("BL", 0.5), ("BR", 0.6)))}

    def dead(t):   # the game lays it on its side; the figment slides over so that it lies ON the street, goes stiff, and peeks
        k = curve(t, (0, 0), (0.07, 1), (0.93, 1), (1, 0.5)); tw = bump(t, 0.24, 0.3, 0.02) * sin(t, 40); peek = bump(t, 0.52, 0.74, 0.04); st = {}
        for i, n in enumerate(("FL", "FR", "BL", "BR")): a = (-34, -22, 30, 18)[i] * k; st["leg" + n] = {"r": (a + (8 * tw if n == "BL" else 0), 0, 0)}; st["shin" + n] = {"r": (-8 * k, 0, 0)}; st["foot" + n] = {"r": (38 * k, 0, 0)}
        return {"root": {"l": (-0.27 * k, 0, 0)}, "head": {"r": (-26 * k, -8 * k, 12 * peek)}, "jaw": {"r": (24 * k, 0, 0)}, "tongue": {"s": max(0.05, k), "l": (0, 0.1 * (1 - k), 0.02 * (1 - k)), "r": (0, 24 * k, 0)}, **st, "tail1": {"r": (24 * k, 0, 0)}, "tail2": {"r": (24 * k, 0, 0)}, "tail3": {"r": (18 * k, 0, 0)},
                "baby": {"r": (0, 0, 14 * k + 20 * peek), "l": (0.02 * k, 0, 0)}, "lids": {"r": (92 * k * (1 - 0.75 * peek), 0, 0)}, "eyeL": {"r": (0, 0, 26 * peek * sin(t, 9))}, "eyeR": {"r": (0, 0, 26 * peek * sin(t, 9))}}
    f.clip("Idle", 5.0, idle); f.clip("Walk", 0.7, walk); f.clip("Run", 0.45, run); f.clip("HitReact", 4.0, dead)
    f.poses = [(0, 8, "Idle", 0), (-38, 14, "Idle", 0.2), (35, 12, "Idle", 0.72), (90, 6, "Walk", 0.25), (90, 6, "Run", 0.3), (150, 24, "HitReact", 0.3), (-20, 10, "HitReact", 0.62, 1.8, 0.6), (-30, 10, "Idle", 0.45, 2, 0.65), (180, 20, "Idle", 0)]
    return f


# ================================================================================================================ bananito
def bananito():
    """Bananito Copterino: a banana that is a helicopter: rotor on the stem, tail rotor on the tip, skids, goggles, scarf, arms of peel"""
    f = Crit("c-bananito", 2.05); f.dirt = 0.0
    yel, dy, br, cream, st = f.mat("#ffcf1f", "peel"), f.mat("#e09a12", "peel"), f.mat("#5b3a20", "skin"), f.mat("#fff0c0", "food"), f.mat("#a9b2bd", "steel"); B = f.ball
    f.bone("root", (0, 0, 1.0), (0, 0, 1.3)); f.bone("top", (0, 0, 1.45), (0.1, 0.2, 1.8), "root"); f.bone("low", (0, 0, 0.72), (0.2, 0.2, 0.3), "root")
    C = [(0.13, 0.27, 1.72, 0.055), (0.115, 0.215, 1.66, 0.085), (0.085, 0.13, 1.56, 0.19), (0.02, 0.02, 1.38, 0.285), (-0.05, -0.05, 1.12, 0.325), (-0.05, -0.05, 0.86, 0.31), (0.03, 0.03, 0.62, 0.255), (0.17, 0.16, 0.42, 0.165), (0.28, 0.26, 0.31, 0.08), (0.33, 0.3, 0.27, 0.05)]
    S = spline(C, 17); rows = []
    for i, s in enumerate(S):
        t = (V(S[min(i + 1, 16)][:3]) - V(S[max(i - 1, 0)][:3])).normalized(); X = V((1, 0, 0)); X = (X - t * X.dot(t)).normalized(); Y = X.cross(t)
        rows.append([V(s[:3]) + (X * math.cos(a) + Y * math.sin(a)) * s[3] * (1 + 0.075 * math.cos(5 * a - pi / 2) * (0.055 < s[3])) for a in [2 * pi * k / 20 for k in range(20)]])
    body = f._grid(yel, ["root", "top", "low"], rows)
    for v in body.data.vertices:
        if v.index < 340 and math.cos(5 * 2 * pi * (v.index % 20) / 20 - pi / 2) > 0.9: body.data.attributes["tint"].data[v.index].color = (*K.lin("#b97608")[:3], 0.7)
    f.tint(body, "#8fbf2f", lambda p, n: 0.9 * smooth(1.48, 1.7, p.z)); f.tint(body, "#5b3a20", lambda p, n: smooth(0.36, 0.29, p.z)); f.tint(body, "#fff0a0", lambda p, n: 0.35 * smooth(-0.5, -1, n.y))
    rn = random.Random(11)
    for i in range(17):
        z = rn.uniform(0.5, 1.55); a = rn.uniform(0, 6.28)
        if 0.75 < z < 1.4 and math.sin(a) < -0.35: continue
        c = V(min(S, key=lambda s: abs(s[2] - z))[:3]); q, n = f.hit(body, c, (math.cos(a), math.sin(a), 0)); X_ = n.cross(V((0, 0, 1))).normalized(); Y_ = X_.cross(n); a_, b_ = 0.032 * rn.uniform(0.35, 1.0), 0.04 * rn.uniform(0.4, 1.4); patch(f, f.mat(rn.choice(("#7a4a14", "#a06a16")), "peel"), "low" if z < 0.7 else "root", body, [q + X_ * a_ * math.cos(w) * rn.uniform(0.8, 1.15) + Y_ * b_ * math.sin(w) * rn.uniform(0.8, 1.15) for w in [2 * pi * k / 8 for k in range(8)]], 0.0035, n, 0.2)
    # face
    f.eyes("root", 0.135, -0.315, 1.17, 0.12, "#2f9e8f", yel, (0.08, -1, 0.02), openn=48, low=56, pupil=0.6, rim="#12594f")
    smile(f, body, "root", (-0.04, 0, 0.965), 0.17, 0.17, dy, 0.35)
    for s in (-1, 1): f.limb(br, "root", [(s * 0.07 - 0.0, -0.33, 1.345, 0.014), (s * 0.15, -0.325, 1.375, 0.024), (s * 0.23, -0.27, 1.34, 0.012)], 5, 6); q, n = f.hit(body, (-0.04 + s * 0.23, -3, 1.0), (0, 1, 0)); B(f.mat("#ff9b5c", "peel"), "root", q, (0.05, 0.035, 0.008), f.aim(n), seg=9, rings=3)
    # leather cap band with goggles pushed up
    lea = f.mat("#8a4b25", "skin"); ring = lambda z, tilt, m, r, g=0.012: f.tube(m, "top", [tuple(V((lambda q, n: q - n * g)(*f.hit(body, (0.04, 0.06, z + tilt * -math.cos(a)), (math.sin(a), -math.cos(a), 0))))) for a in [2 * pi * k / 16 for k in range(17)]], r, 6, 1.0)
    ring(1.44, 0.03, lea, 0.032)
    for s in (-1, 1):
        q, n = f.hit(body, (0.035 + s * 0.095, -3, 1.47), (0, 1, 0)); r = f.aim(n + V((s * 0.25, 0, 0.15)))
        f.lathe(f.mat("#d9a441", "steel"), "top", [(0.07, -0.02), (0.088, 0.02), (0.088, 0.055), (0.066, 0.06)], q, r, 14); f.lathe(f.mat("#5fd0ff", "glow", 0.35), "top", [(0.07, 0.045), (0.045, 0.062), (0, 0.07)], q, r, 12)
    f.limb(f.mat("#d9a441", "steel"), "top", [(-0.01, -0.235, 1.49, 0.013), (0.08, -0.235, 1.49, 0.013)], 2, 5)
    # scarf
    red, wh = f.mat("#e8353f", "knit"), f.mat("#fff4e2", "knit"); ring2 = [f.hit(body, (-0.01, 0, 0.72 + 0.03 * math.cos(a)), (math.sin(a), -math.cos(a), 0)) for a in [2 * pi * k / 16 for k in range(17)]]; f.tube(red, "root", [tuple(q - n * 0.02) for q, n in ring2], [0.052 + 0.008 * (k % 2) for k in range(17)], 7)
    f.bone("scarf", (0.2, 0.2, 0.74), (0.4, 0.8, 0.7), "root"); f.bone("scarf2", (0.3, 0.52, 0.76), (0.4, 0.9, 0.7), "scarf"); B(red, "scarf", (0.19, 0.2, 0.75), 0.07, seg=8)
    for k, (dx, dz, m) in enumerate(((0.0, 0.02, red), (0.16, -0.12, red))):
        P = [((0.19 + dx * u + 0.02 * math.sin(u * 7), 0.22 + 0.62 * u, 0.75 + dz * u * 1.6 + 0.05 * math.sin(u * 6 + k)), (0.02, 0, 0.055 + 0.025 * u), (0.012, 0, 0)) for u in [i / 7 for i in range(8)]]; o = f.loft(m, ["scarf", "scarf2"], P, 6)
        f.tint(o, "#fff4e2", lambda p, n: float(0.62 < p.y < 0.72 or p.y > 0.8))
    # arms: two strips of peel, cream inside, hands of three points
    for s, n in SIDES:
        b = "arm" + n; f.bone(b, (s * 0.3 - 0.04, -0.02, 1.02), (s * 0.6, 0, 0.9), "root"); x0 = -0.045
        P = [((x0 + s * 0.27, -0.03, 0.98), (0, 0.1, 0), (s * 0.01, 0, 0.022)), ((x0 + s * 0.42, -0.06, 1.03), (0, 0.085, 0), (0, 0, 0.022)), ((x0 + s * 0.56, -0.1, 0.96), (0, 0.065, 0), (s * 0.014, 0, 0.016)), ((x0 + s * 0.63, -0.14, 0.83), (0, 0.045, 0.01), (s * 0.018, 0, 0.004)), ((x0 + s * 0.68, -0.18, 0.74), (0, 0.012, 0), (s * 0.008, 0, 0.004))]
        o = f.loft(yel, b, P, 10, n=9); f.tint(o, "#fff0c0", lambda p, nn, s=s: smooth(0.2, -0.3, nn.z + 0.5 * nn.x * s)); f.tint(o, "#5b3a20", lambda p, nn, s=s: smooth(0.6, 0.68, (p.x - x0) * s))
        q, nn = f.hit(body, (s * 3, -0.04, 0.88), (-s, 0, 0)); B(cream, "root", q, (0.075, 0.12, 0.014), f.aim(nn), seg=10, rings=4)
    # skids
    f.bone("skid", (0, 0, 0.55), (0, 0, 0.1), "root")
    for s in (-1, 1):
        x = s * 0.27; f.limb(st, "skid", [(x, -0.42, 0.13, 0.022), (x, -0.36, 0.05, 0.026), (x, -0.1, 0.03, 0.026), (x, 0.36, 0.03, 0.026)], 7, 7); f.limb(f.mat("#e8353f", "rubber"), "skid", [(x, 0.3, 0.03, 0.034), (x, 0.4, 0.03, 0.034)], 2, 7)
        for y in (-0.14, 0.16): f.limb(st, "skid", [(x, y, 0.04, 0.02), (x * 0.92, y, 0.3, 0.019), (x * 0.45, y * 0.7, 0.62, 0.02)], 5, 6); B(st, "skid", (x, y, 0.04), 0.034, seg=7)
    f.limb(st, "skid", [(-0.26, -0.14, 0.27, 0.014), (0.26, -0.14, 0.27, 0.014)], 2, 5); f.limb(st, "skid", [(-0.26, 0.16, 0.27, 0.014), (0.26, 0.16, 0.27, 0.014)], 2, 5)
    # rotor: mast, hub, two long blades and a cap; the tail rotor on the tip
    H = (0.135, 0.28, 1.95); f.limb(st, "top", [(0.13, 0.275, 1.68, 0.045), (0.135, 0.28, 1.9, 0.032)], 3, 8, ends=False); f.lathe(br, "top", [(0.075, 0), (0.08, 0.05), (0.05, 0.07)], (0.13, 0.27, 1.69), seg=10)
    f.bone("prop", H, (H[0], H[1], 2.1), "top"); f.lathe(f.mat("#e8353f", "enamel"), "prop", [(0.05, -0.05), (0.085, -0.03), (0.09, 0.03), (0.06, 0.075), (0, 0.095)], H, seg=12)
    for k in range(4):
        M = Matrix.Translation(H) @ Matrix.Rotation(k * pi / 2, 4, "Z"); w = lambda *p: M @ V(p); d = lambda *p: M.to_3x3() @ V(p); L = 0.92
        o = f.loft(f.mat("#3d4450", "plastic"), "prop", [(w(r, 0, 0.012), d(0, wd, 0.028), d(0, -0.005, 0.012)) for r, wd in ((0.06, 0.03), (0.16, 0.055), (0.5, 0.078), (L - 0.08, 0.085), (L, 0.05))], 8); f.tint(o, "#ffcf1f", lambda p, n: float((p - V(H)).length > 0.8))
    T = (0.365, 0.33, 0.25); f.bone("trotor", T, (T[0] + 0.1, T[1], T[2]), "low"); f.limb(st, "low", [(0.32, 0.3, 0.27, 0.03), (0.36, 0.33, 0.25, 0.02)], 2, 6); B(f.mat("#e8353f", "enamel"), "trotor", (0.385, 0.335, 0.25), 0.036, seg=8)
    for k in range(3): a = k * 2 * pi / 3; f.loft(f.mat("#3d4450", "plastic"), "trotor", [((0.385, 0.335 + math.cos(a) * r, 0.25 + math.sin(a) * r), (0.012, -math.sin(a) * w_, math.cos(a) * w_), (0.006, 0, 0)) for r, w_ in ((0.02, 0.015), (0.09, 0.034), (0.16, 0.03), (0.175, 0.012))], 6)
    spin = lambda t, n: {"prop": {"r": (0, 0, 360 * n * t)}, "trotor": {"r": (360 * n * t, 0, 0)}}

    def idle(t):
        lk = 24 * bump(t, 0.08, 0.4, 0.07) * sin(t, 3); wob = bump(t, 0.55, 0.82, 0.05)
        return {"root": {"l": (0.05 * sin(t, 2), 0.03 * sin(t, 1), 0.07 * sin(t, 3) - 0.16 * wob), "r": (3 * sin(t, 3), 5 * sin(t, 2) + 11 * wob * sin(t, 8), 0.55 * lk)}, "top": {"r": (0, -3 * sin(t, 2) - 5 * wob * sin(t, 8), 0.3 * lk)}, "low": {"r": (8 * sin(t, 3, 0.2), 0, 6 * sin(t, 2))}, "skid": {"r": (6 * sin(t, 3, 0.15), 0, 0)}, "scarf": {"r": (10 * sin(t, 5), 0, 10 * sin(t, 4))}, "scarf2": {"r": (14 * sin(t, 5, -0.2), 0, 16 * sin(t, 4, -0.2))},
                "armL": {"r": (0, 12 * sin(t, 3) + 52 * wob * abs(sin(t, 10)), 0)}, "armR": {"r": (0, -12 * sin(t, 3) - 52 * wob * abs(sin(t, 10)) - 0, 0)}, "eyeL": {"r": (10 * wob, 0, lk * 0.7)}, "eyeR": {"r": (10 * wob, 0, lk * 0.7)}, **f.shut(blink(t, 0.05, 0.43, 0.86)), **spin(t, 25)}
    fly = lambda lean, sw, n: lambda t: {"root": {"l": (0, 0, 0.05 * sin(t)), "r": (lean + 2 * sin(t), 4 * sin(t, 1, 0.25), 0)}, "top": {"r": (-lean * 0.25, 0, 0)}, "low": {"r": (lean * 0.5 + 6 * sin(t, 1, 0.2), 0, 0)}, "skid": {"r": (lean * 0.6 + 4 * sin(t, 1, 0.3), 0, 0)}, "scarf": {"r": (-6 + sw * sin(t, 2), 0, sw * sin(t, 1))}, "scarf2": {"r": (sw * 1.4 * sin(t, 2, -0.2), 0, sw * 1.3 * sin(t, 1, -0.2))},
                                         "armL": {"r": (lean * 1.2, 40 + 8 * sin(t, 2), 25)}, "armR": {"r": (lean * 1.2, -40 - 8 * sin(t, 2, 0.1), -25)}, **spin(t, n)}
    f.clip("Idle", 5.0, idle); f.clip("Walk", 0.8, fly(17, 10, 4)); f.clip("Run", 0.6, fly(32, 16, 3))
    f.poses = [(0, 4, "Idle", 0.0), (-35, 10, "Idle", 0.2, 1.9, 0.52), (40, 8, "Idle", 0.62), (90, 4, "Walk", 0.25), (90, 4, "Run", 0.1), (155, 16, "Run", 0.6)]
    return f


# ================================================================================================================ frigo
def frigo():
    """Frigorifero Camelo: a camel's legs, neck and hump round an old fridge. Tail = power cable. Opens its own door to see if there is milk."""
    f = Crit("c-frigo", 3.1); f.dirt = 0.15; f.q = 38
    f.bone("root", (0, 0, 1.0), (0, 0, 1.4)); f.bone("door", (-0.47, -0.42, 1.3), (-0.4, -0.5, 1.8), "root"); f.bone("hump", (0, 0.12, 2.12), (0, 0.12, 2.5), "root"); f.bone("neck", (0, -0.2, 2.1), (0, -0.7, 2.3), "root"); f.bone("neck2", (0, -0.62, 2.3), (0, -0.75, 2.8), "neck"); f.bone("head", (0, -0.72, 2.8), (0, -1.1, 2.9), "neck2"); f.bone("jaw", (0, -0.86, 2.76), (0, -1.3, 2.7), "head")
    f.bone("tail1", (0, 0.44, 1.35), (0, 0.8, 1.3), "root"); f.bone("tail2", (0.05, 0.8, 1.2), (0, 1, 0.8), "tail1")
    mint, mint2, tan, dtan, lt, chrome = f.mat("#8fd8cc", "enamel"), f.mat("#79c4b8", "enamel"), f.mat("#d3a05c", "fuzz"), f.mat("#9c6a34", "fuzz"), f.mat("#f0d3a0", "fuzz"), f.mat("#d3d9e0", "chrome"); B, X = f.ball, f.box
    # the cabinet: back, sides, top, bottom, the part behind the freezer; a lit inside
    X(mint, "root", (0, 0.36, 1.53), (0.98, 0.12, 1.26), bevel=0.05)
    for s in (-1, 1): X(mint, "root", (s * 0.455, 0.0, 1.53), (0.09, 0.78, 1.26), bevel=0.035)
    X(mint, "root", (0, 0, 2.09), (0.98, 0.8, 0.14), bevel=0.06, seg=2); X(mint2, "root", (0, 0, 0.94), (0.98, 0.8, 0.12), bevel=0.04); X(mint2, "root", (0, 0.0, 1.735), (0.86, 0.76, 0.06), bevel=0)
    lit = f.mat("#dff6ff", "glow", 0.45); X(lit, "root", (0, 0.285, 1.36), (0.82, 0.03, 0.72), bevel=0); X(lit, "root", (0, -0.05, 1.012), (0.82, 0.66, 0.02), bevel=0); X(lit, "root", (0, -0.05, 1.692), (0.82, 0.66, 0.02), bevel=0)
    for s in (-1, 1): X(lit, "root", (s * 0.4, -0.05, 1.35), (0.02, 0.66, 0.7), bevel=0)
    B(f.mat("#fff2b0", "glow", 1.0), "root", (0, 0.0, 1.67), (0.07, 0.07, 0.03), seg=6, rings=2)
    X(f.mat("#bfe6f5", "glow", 0.35), "root", (0, -0.03, 1.33), (0.8, 0.6, 0.02), bevel=0)
    g = lambda c, k=0.3: f.mat(c, "glow", k)   # the shopping: lit from inside
    X(g("#fffaf0"), "root", (-0.2, -0.16, 1.15), (0.17, 0.17, 0.24), (0, 0, 12), 0); X(g("#3a7fe0"), "root", (-0.2, -0.163, 1.13), (0.176, 0.176, 0.08), (0, 0, 12), 0); f.lathe(g("#fffaf0"), "root", [(0.115, 0), (0.0, 0.1)], (-0.2, -0.16, 1.27), (0, 0, 57), 4); X(g("#fffaf0"), "root", (-0.2, -0.16, 1.35 - 0.02), (0.16, 0.02, 0.03), (0, 0, 12), 0)
    f.loft(g("#ffc021"), "root", [((0.06, -0.28, 1.09), (0, 0.005, 0), (0, 0, 0.07)), ((0.3, -0.12, 1.09), (-0.08, 0.12, 0), (0, 0, 0.07))], 4, 1); B(g("#e23b3b"), "root", (0.05, -0.02, 1.09), 0.07, seg=10); B(g("#5fae3a"), "root", (0.26, 0.1, 1.1), 0.08, seg=8)
    f.lathe(g("#38a860"), "root", [(0.055, 0), (0.06, 0.14), (0.022, 0.2), (0.022, 0.27), (0, 0.27)], (-0.24, -0.1, 1.345), seg=9); f.lathe(g("#e0483c"), "root", [(0.07, 0), (0.075, 0.13), (0.05, 0.15), (0, 0.15)], (-0.06, -0.12, 1.345), seg=10); f.lathe(g("#ffe3b0"), "root", [(0.17, 0), (0.18, 0.05), (0.12, 0.09), (0, 0.1)], (0.2, -0.1, 1.345), seg=12); B(g("#e23b3b"), "root", (0.2, -0.1, 1.465), 0.035, seg=8)
    # freezer lid with a badge, frost and icicles
    X(mint, "root", (0, -0.42, 1.915), (0.96, 0.1, 0.34), bevel=0.05, seg=2); X(chrome, "root", (0, -0.475, 1.755), (0.94, 0.02, 0.022), bevel=0)
    ice = f.mat("#e9fbff", "wet"); rn = random.Random(5)
    f.fuse(ice, "root", [B(ice, "root", (x, -0.445, 1.775 + 0.01 * (k % 2)), (0.09, 0.045, 0.03)) for k, x in enumerate((-0.4, -0.27, -0.14, 0.0, 0.13))], 0.02, 3, 110)
    for k, x in enumerate((-0.42, -0.36, -0.28, -0.19, -0.1, 0.0, 0.1)): L = (0.1, 0.17, 0.08, 0.14, 0.07, 0.11, 0.06)[k]; f.lathe(ice, "root", [(0.022, 0), (0.012, L * 0.5), (0, L)], (x, -0.485, 1.775), (180, 0, 0), 4)
    handle = lambda b, x, z, h: (f.limb(chrome, b, [(x, -0.465, z + h, 0.02), (x, -0.54, z + h * 0.86, 0.022), (x, -0.55, z, 0.022), (x, -0.54, z - h * 0.86, 0.022), (x, -0.465, z - h, 0.02)], 7, 6), None)
    handle("root", 0.38, 1.92, 0.1)
    # the main door (built shut, baked open so that its inside and the shelves are not black)
    n0 = len(f.parts); D = "door"; X(mint, D, (0, -0.425, 1.36), (0.96, 0.11, 0.74), bevel=0.05, seg=2); X(f.mat("#eef4f4", "plastic"), D, (0, -0.362, 1.36), (0.8, 0.03, 0.6), bevel=0); X(f.mat("#d5e6ea", "plastic"), D, (0.0, -0.32, 1.2), (0.72, 0.08, 0.1), bevel=0); f.lathe(f.mat("#ffb02e", "plastic"), D, [(0.04, 0), (0.045, 0.14), (0.02, 0.2), (0.02, 0.23), (0, 0.23)], (-0.12, -0.325, 1.2), seg=8); f.lathe(f.mat("#d6402f", "plastic"), D, [(0.04, 0), (0.045, 0.12), (0.02, 0.17), (0, 0.17)], (0.12, -0.325, 1.2), seg=8)
    X(f.mat("#5e6a70", "rubber"), D, (0, -0.372, 1.36), (0.92, 0.012, 0.7), bevel=0); handle(D, 0.38, 1.5, 0.13)
    pap, ylw = f.mat("#fff9e6", "paper"), f.mat("#ffe36b", "paper"); f.sheet(pap, D, [[(-0.32 + 0.26 * u - 0.015 * v, -0.489 - 0.012 * v * v, 1.62 - 0.26 * v + 0.02 * u) for u in (0, 0.5, 1)] for v in (0, 0.33, 0.66, 1)], 0.006)
    ink = f.mat("#1f2a5a", "plastic"); f.words(ink, D, "GOT", (-0.195, -0.502, 1.555), 0.075, (88, -4, 0), 0.003); f.words(f.mat("#e0322b", "plastic"), D, "MILK?", (-0.2, -0.508, 1.47), 0.075, (85, -4, 0), 0.003)
    f.sheet(ylw, D, [[(0.06 + 0.15 * u, -0.489 - 0.014 * v * v, 1.36 - 0.15 * v - 0.02 * u) for u in (0, 1)] for v in (0, 0.5, 1)], 0.006); [f.tube(ink, D, [(0.085, -0.495 - 0.005 * i, 1.315 - 0.035 * i), (0.12, -0.497 - 0.005 * i, 1.325 - 0.035 * i), (0.15, -0.495 - 0.005 * i, 1.31 - 0.035 * i), (0.185 - 0.03 * (i == 2), -0.497 - 0.005 * i, 1.315 - 0.035 * i)], 0.004, 3) for i in range(3)]
    mg = lambda c, x, z, r=0.028: f.lathe(f.mat(c, "enamel"), D, [(r, 0), (r, 0.012), (r * 0.6, 0.02), (0, 0.022)], (x, -0.488, z), (90, 0, 0), 9)
    mg("#e8353f", -0.19, 1.61); mg("#38a860", 0.135, 1.35)
    for i in range(3): mg(("#ffd23f", "#ff8a1a", "#e8353f")[i], -0.3 + 0.05 * i, 1.2 - 0.03 * (i % 2), 0.022)
    f.loft(f.mat("#ffcf1f", "enamel"), D, [((x, -0.495, z), (0.0, 0.012, 0), (0.0, 0, w)) for x, z, w in ((-0.36, 1.33, 0.004), (-0.33, 1.3, 0.02), (-0.27, 1.285, 0.026), (-0.21, 1.3, 0.02), (-0.18, 1.33, 0.004))], 6)
    f.lathe(f.mat("#38bdf8", "enamel"), D, [(0.05, 0), (0.05, 0.012), (0.03, 0.02), (0, 0.02)], (0.02, -0.488, 1.13), (90, 0, 0), 5); f.lathe(f.mat("#ff7ab8", "enamel"), D, [(0.045, 0), (0.045, 0.012), (0.03, 0.02), (0, 0.02)], (0.2, -0.488, 1.14), (90, 20, 0), 6)
    OPEN = 105; T = Matrix.Translation(f.bones["door"][0]) @ Matrix.Rotation(R(-OPEN), 4, "Z") @ Matrix.Translation(-f.bones["door"][0])
    for o in f.parts[n0:]: o.data.transform(T)
    door = lambda k: {"door": {"r": (0, 0, OPEN * (1 - k))}}
    # the back: a black grille, a compressor; the cable is the tail
    blk = f.mat("#2b2f36", "metal")
    for i in range(5): f.limb(blk, "root", [(-0.36, 0.45, 1.25 + 0.15 * i, 0.014), (0.36, 0.45, 1.25 + 0.15 * i, 0.014)], 2, 4, ends=False)
    for s in (-1, 1): f.limb(blk, "root", [(s * 0.37, 0.45, 1.2, 0.017), (s * 0.37, 0.45, 1.88, 0.017)], 2, 4, ends=False)
    f.limb(f.mat("#3a3f48", "metal"), "root", [(-0.12, 0.44, 1.07, 0.09), (0.14, 0.44, 1.07, 0.09)], 2, 8)
    f.limb(f.mat("#2b2f36", "rubber"), ["root", "tail1", "tail2"], [(0, 0.42, 1.4, 0.034), (0, 0.6, 1.44, 0.032), (0.02, 0.78, 1.28, 0.03), (0.03, 0.84, 1.02, 0.03), (0, 0.93, 0.82, 0.03), (-0.02, 1.02, 0.8, 0.032)], 12, 6)
    pl = f.mat("#f4f1ea", "plastic"); f.lathe(pl, "tail2", [(0.03, 0), (0.075, 0.04), (0.085, 0.13), (0.075, 0.15), (0, 0.15)], (-0.02, 1.0, 0.8), (-100, 0, 0), 12); [f.limb(f.mat("#ffcf4a", "steel"), "tail2", [(-0.02 + s * 0.035, 1.14, 0.775, 0.013), (-0.02 + s * 0.035, 1.24, 0.757, 0.013)], 2, 6) for s in (-1, 1)]
    # the hump: fur boils over the top edge like dough
    H = [B(tan, "hump", (0, 0.16, 2.24), (0.36, 0.3, 0.24)), B(tan, "hump", (0, 0.18, 2.42), (0.25, 0.22, 0.2)), B(tan, "hump", (0, -0.16, 2.17), (0.3, 0.2, 0.11))]
    for i in range(16): a = 2 * pi * i / 16; H.append(B(tan, "hump", (0.49 * max(-0.93, min(0.93, 1.25 * math.cos(a))), 0.38 * max(-0.95, min(0.95, 1.25 * math.sin(a))), 2.15 - 0.03 * (i % 3)), (0.1, 0.1, 0.075 + 0.035 * (i % 2))))
    hump = f.fuse(tan, "hump", H, 0.035, 4, 560, 0.03, 4); f.tint(hump, "#8a5a28", lambda p, n: 0.85 * smooth(2.42, 2.6, p.z)); f.tint(hump, "#f0d3a0", lambda p, n: 0.7 * smooth(2.2, 2.08, p.z))
    for i in range(9): a = R(-40 * i); r = 0.05 * (i % 3); tuft(f, dtan, "hump", (r * math.cos(a), 0.18 + r * math.sin(a), 2.59), V((0.5 * math.cos(a), 0.5 * math.sin(a), 1)), 0.15, 0.04, 4, 0.1)
    # neck, scarf, head
    nk = f.limb(tan, ["neck", "neck2"], [(0, -0.12, 2.08, 0.17), (0, -0.42, 2.12, 0.185), (0, -0.66, 2.28, 0.165), (0, -0.74, 2.52, 0.135), (0, -0.74, 2.82, 0.125)], 9, 11); f.tint(nk, "#f0d3a0", lambda p, n: 0.7 * smooth(0.1, -0.7, n.y) + 0.0); f.tint(nk, "#9c6a34", lambda p, n: 0.55 * smooth(0.4, 0.9, n.y))
    for i in range(8):   # a mane down the back of the neck, a beard down its front
        z = 2.34 + 0.065 * i; q, nn = f.hit(nk, (0.035 * (-1) ** i, 2, z), (0, -1, 0)); tuft(f, dtan, ["neck", "neck2"], q + nn * 0.015, (0.25 * (-1) ** i, 1, 0.35), 0.13, 0.05, 4, 0.3)
        if i < 6: x = 0.05 * (i % 3 - 1); q, nn = f.hit(nk, (x, -2, 2.06 + 0.055 * i), (0, 1, 0)); tuft(f, lt, ["neck", "neck2"], q + nn * 0.03, (x * 2, -0.55, -1), 0.15, 0.055, 4, 0.0)
    red, crm = f.mat("#d8343c", "knit"), f.mat("#fff0d8", "knit")
    f.tube(red, "neck2", [(0.175 * math.sin(a), -0.72 - 0.17 * math.cos(a), 2.47 + 0.02 * math.cos(a)) for a in [2 * pi * k / 12 for k in range(13)]], [0.062 + 0.008 * (k % 2) for k in range(13)], 6); f.bone("scarf", (0.13, -0.86, 2.45), (0.16, -0.95, 2.1), "neck2"); B(red, "neck2", (0.12, -0.87, 2.45), 0.075, seg=9)
    for k, (dx, L) in enumerate(((-0.03, 0.36), (0.07, 0.27))):
        for j in range(4): z = 2.44 - L * j / 4; f.box(crm if j % 2 else red, "scarf", (0.13 + dx * (0.6 + j * 0.4), -0.92 - 0.012 * j - 0.02 * k, z - L / 8), (0.12, 0.03, L / 4 + 0.004), (6, 0, -8 + 16 * k), 0)
        for j in range(3): f.tube(crm, "scarf", [(0.13 + dx * 2.0 + (j - 1) * 0.04, -0.96 - 0.02 * k, 2.44 - L + 0.01), (0.13 + dx * 2.1 + (j - 1) * 0.045, -0.965 - 0.02 * k, 2.39 - L)], [0.012, 0.007], 3)
    hd = f.fuse(tan, "head", [B(tan, "head", (0, -0.78, 2.9), (0.185, 0.2, 0.175)), B(tan, "head", (0, -0.96, 2.86), (0.15, 0.2, 0.13)), B(tan, "head", (0, -1.16, 2.83), (0.145, 0.15, 0.115)), B(tan, "head", (-0.07, -1.25, 2.8), (0.085, 0.09, 0.09)), B(tan, "head", (0.07, -1.25, 2.8), (0.085, 0.09, 0.09))], 0.025, 5, 460)
    f.tint(hd, "#f3dcb2", lambda p, n: smooth(-1.05, -1.2, p.y)); f.tint(hd, "#9c6a34", lambda p, n: 0.7 * smooth(3.0, 3.08, p.z))
    jw = f.fuse(lt, "jaw", [B(lt, "jaw", (0, -1.0, 2.74), (0.1, 0.2, 0.05)), B(lt, "jaw", (0, -1.2, 2.725), (0.105, 0.1, 0.06))], 0.022, 4, 180); B(f.mat("#7c2a35", "wet"), "jaw", (0, -1.14, 2.775), (0.095, 0.15, 0.022)); [X(f.mat("#fff6dc", "enamel"), "jaw", (x, -1.265, 2.79), (0.045, 0.03, 0.06), (-8, 0, 0), 0.01) for x in (-0.027, 0.027)]
    for s, n in SIDES:
        q, nn = f.hit(hd, (s * 0.055, -2, 2.87), (0, 1, 0)); B(f.mat("#5a2f22", "wet"), "head", q, (0.018, 0.034, 0.01), (90, 0, s * 25), seg=8)
        f.bone("ear" + n, (s * 0.15, -0.72, 3.0), (s * 0.3, -0.7, 3.05), "head"); e = f.loft(tan, "ear" + n, [((s * 0.13, -0.7, 2.98), (0, 0.03, 0), (0, 0, 0.03)), ((s * 0.22, -0.71, 3.03), (0, 0.022, 0.0), (0, 0.0, 0.055)), ((s * 0.3, -0.7, 3.05), (0, 0.014, 0), (0, 0, 0.04)), ((s * 0.35, -0.69, 3.06), (0, 0.004, 0), (0, 0, 0.008))], 7, n=5); f.tint(e, "#7a4c20", lambda p, m: smooth(-0.1, 0.5, m.y)); f.tint(e, "#f2b9a0", lambda p, m: 0.8 * smooth(-0.5, -0.9, m.y))
    f.eyes("head", 0.135, -0.9, 2.985, 0.085, "#5b3417", tan, (0.3, -1, -0.02), openn=16, low=46, pupil=0.62)
    for s in (-1, 1):
        for i in range(3): a = R(s * (-14 + 28 * i)); f.tube(f.mat("#2a1a12", "plastic"), "lids", [(s * 0.135 + 0.09 * math.sin(a), -0.9 - 0.09 * math.cos(a), 3.01), (s * 0.135 + 0.145 * math.sin(a), -0.9 - 0.14 * math.cos(a), 3.035)], [0.009, 0.002], 4)
    for i in range(7): a = R(51 * i); tuft(f, dtan, "head", (0.05 * math.sin(a), -0.76 - 0.06 * math.cos(a), 3.055), (0.6 * math.sin(a), -0.7 * math.cos(a) - 0.2, 1), 0.13, 0.042, 4, 0.25)
    # legs with knobbly knees and two toes
    for s, n in SIDES:
        for fb, y in (("F", -0.24), ("B", 0.24)):
            b, sh, ft, x = "leg" + fb + n, "shin" + fb + n, "foot" + fb + n, s * 0.31; f.bone(b, (x, y, 0.95), (x, y, 0.5), "root"); f.bone(sh, (x, y, 0.5), (x, y, 0.1), b); f.bone(ft, (x, y, 0.14), (x, y - 0.1, 0.05), sh)
            l = f.limb(tan, [b, sh], [(x, y, 0.85, 0.135), (x, y, 0.74, 0.122), (x, y - 0.01, 0.6, 0.082), (x, y - 0.02, 0.5, 0.1), (x, y, 0.4, 0.07), (x, y, 0.24, 0.058), (x, y, 0.12, 0.075)], 9, 7); f.tint(l, "#9c6a34", lambda p, m: 0.7 * smooth(0.09, 0.03, abs(p.z - 0.5))); f.tint(l, "#f0d3a0", lambda p, m: 0.7 * smooth(0.4, 0.2, p.z))
            for k in range(5): a = R(72 * k + 20); tuft(f, tan, b, (x + 0.108 * math.sin(a), y + 0.108 * math.cos(a), 0.88), (math.sin(a) * 0.12, math.cos(a) * 0.12, -1), 0.17, 0.075, 4, 0.0)
            for k in (-1, 1): B(lt, ft, (x + k * 0.05, y - 0.05, 0.055), (0.062, 0.115, 0.055), (0, 0, -k * 10), seg=8); B(f.mat("#4a3020", "enamel"), ft, (x + k * 0.062, y - 0.15, 0.045), (0.03, 0.022, 0.028), seg=6)

    chew = lambda t, k: {"jaw": {"r": (5 + 5 * abs(sin(t, k)), 0, 9 * sin(t, k)), "l": (0.015 * sin(t, k), 0, 0)}}

    def idle(t):
        br = 0.03 * sin(t, 3); op = curve(t, (0, 0), (0.34, 0), (0.44, 1.02), (0.66, 0.95), (0.72, 0), (1, 0)); look = bump(t, 0.38, 0.7, 0.07); hum = 0.4 * sin(t, 42) * (1 - look); sad = bump(t, 0.74, 0.92, 0.05); side = 22 * bump(t, 0.06, 0.3, 0.06)
        return {"root": {"r": (0, hum, 0), "l": (0, 0, 0.006 * sin(t, 3))}, "hump": {"s": (1 + br * 0.4, 1 + br * 0.4, 1 + br), "r": (0, 6 * bump(t, 0.7, 0.8, 0.03) * sin(t, 20), 0)}, "neck": {"r": (2 * sin(t, 3) + 16 * look, 0, side * 0.3 - 10 * look)}, "neck2": {"r": (18 * look - 2 * sin(t, 3), 0, side * 0.3)}, "head": {"r": (30 * look + 6 * sad, 0, side * 0.6 + 14 * sad * sin(t, 12))}, "scarf": {"r": (-30 * look + 3 * sin(t, 3), 4 * sin(t, 2), 0)},
                **chew(t, 10 if look < 0.05 else 10), "earL": {"r": (0, 14 * sin(t, 3) - 24 * sad, 0)}, "earR": {"r": (0, -14 * sin(t, 3) + 24 * sad, 0)}, "tail1": {"r": (5 * sin(t, 3), 0, 14 * sin(t, 2))}, "tail2": {"r": (0, 0, 18 * sin(t, 2, -0.12))}, **door(op), "eyeL": {"r": (16 * look, 0, side * 0.6)}, "eyeR": {"r": (16 * look, 0, side * 0.6)}, **f.shut(max(blink(t, 0.04, 0.32, 0.56, 0.96), 0.35 * sad))}
    walk = lambda t: {"root": {"l": (0.03 * sin(t, 1, 0.25), 0, 0.035 * abs(cos(t))), "r": (2 * sin(t, 2), 4.5 * sin(t, 1, 0.25), 3 * sin(t))}, "hump": {"r": (4 * sin(t, 2, -0.1), -6 * sin(t, 1, 0.2), 0)}, "neck": {"r": (7 * sin(t, 2), 0, -3 * sin(t))}, "neck2": {"r": (-6 * sin(t, 2, -0.08), 0, 0)}, "head": {"r": (-3 * sin(t, 2, -0.1), 0, 0)}, "scarf": {"r": (12 * sin(t, 2, -0.2), 0, 0)}, **chew(t, 2), "tail1": {"r": (6 * sin(t, 2), 0, 18 * sin(t))}, "tail2": {"r": (0, 0, 22 * sin(t, 1, -0.12))}, **door(0.05 * abs(sin(t))), **four(t, 25, 42, (("FL", 0), ("BL", 0.08), ("FR", 0.5), ("BR", 0.58)))}
    run = lambda t: {"root": {"l": (0, 0, 0.12 * abs(cos(t))), "r": (4 + 4 * sin(t, 2), 5 * sin(t, 1, 0.25), 0)}, "hump": {"s": (1, 1, 1 + 0.1 * sin(t, 2, -0.2)), "r": (6 * sin(t, 2, -0.1), 0, 0)}, "neck": {"r": (16 + 9 * sin(t, 2), 0, 0)}, "neck2": {"r": (8 - 8 * sin(t, 2, -0.08), 0, 0)}, "head": {"r": (-22 - 4 * sin(t, 2, -0.1), 0, 0)}, "jaw": {"r": (18, 0, 8 * sin(t))}, "earL": {"r": (0, 0, -40)}, "earR": {"r": (0, 0, 40)}, "scarf": {"r": (-50 + 14 * sin(t, 2), 0, 0)}, "tail1": {"r": (30 + 8 * sin(t, 2), 0, 14 * sin(t))}, "tail2": {"r": (30, 0, 20 * sin(t, 1, -0.15))}, **door(0.28 * abs(sin(t, 1, 0.1))), **four(t, 42, 70, (("FL", 0), ("BL", 0.08), ("FR", 0.5), ("BR", 0.58)))}
    f.clip("Idle", 6.0, idle); f.clip("Walk", 0.95, walk); f.clip("Run", 0.6, run)
    f.poses = [(0, 6, "Idle", 0.0), (-35, 10, "Idle", 0.2), (28, 12, "Idle", 0.55), (90, 6, "Walk", 0.25), (90, 6, "Run", 0.1), (150, 14, "Run", 0.6)]
    return f


# ================================================================================================================ toastito
def toastito():
    """Toastito Flamingo: the body is a chrome toaster. It stands on one leg, dozes off, and its own toast wakes it up."""
    f = Crit("c-toastito", 2.55); f.dirt = 0.05
    f.bone("root", (0, 0, 1.25), (0, 0, 1.5)); f.bone("neck1", (0, -0.42, 1.36), (0, -0.7, 1.5), "root"); f.bone("neck2", (0, -0.73, 1.66), (0, -0.6, 2), "neck1"); f.bone("neck3", (0, -0.55, 2.02), (0, -0.55, 2.3), "neck2"); f.bone("head", (0, -0.6, 2.3), (0, -0.9, 2.3), "neck3"); f.bone("jaw", (0, -0.76, 2.26), (0, -1, 2.1), "head"); f.bone("tail", (0, 0.45, 1.42), (0, 0.8, 1.6), "root"); f.bone("lever", (0, 0.5, 1.5), (0, 0.6, 1.5), "root")
    pk, dp, lp, steel, dark, chrome = f.mat("#ff7fae", "feather"), f.mat("#ef4d8c", "feather"), f.mat("#ffc3d8", "feather"), f.mat("#dfe5ec", "steel"), f.mat("#2a2c34", "plastic"), f.mat("#e4e9ef", "chrome"); B, X = f.ball, f.box
    # the toaster: rounded chrome belly between two pink end caps, on a dark foot
    sec = lambda y, w, z, h: ((0, y, z), (w, 0, 0), (0, 0, h))
    f.loft(steel, "root", [sec(y, w, 1.28, h) for y, w, h in ((-0.4, 0.3, 0.265), (-0.38, 0.315, 0.28), (-0.2, 0.325, 0.288), (0.2, 0.325, 0.288), (0.38, 0.315, 0.28), (0.4, 0.3, 0.265))], 16, 0.55)
    for s in (-1, 1):
        o = f.loft(f.mat("#ff6fa3", "enamel"), "root", [sec(s * y, w, 1.28, h) for y, w, h in ((0.36, 0.33, 0.295), (0.4, 0.34, 0.305), (0.46, 0.325, 0.29), (0.51, 0.24, 0.21), (0.52, 0.12, 0.1))], 16, 0.6)
        X(chrome, "root", (s * 0.325, 0, 1.17), (0.012, 0.66, 0.018), bevel=0); X(chrome, "root", (s * 0.327, 0, 1.21), (0.012, 0.66, 0.018), bevel=0)
    f.loft(dark, "root", [sec(y, 0.29, 1.0, 0.035) for y in (-0.44, 0.44)], 12, 0.5)
    # slots with a red-hot inside, two slices of toast (modelled popped up; the clips push them down)
    hot = f.mat("#ff7a1a", "glow", 0.9)
    for s, n in SIDES:
        x = s * 0.125; X(dark, "root", (x, 0, 1.566), (0.135, 0.56, 0.02), bevel=0.008); X(hot, "root", (x, 0, 1.573), (0.1, 0.5, 0.012), bevel=0); [X(dark, "root", (x, y, 1.577), (0.1, 0.012, 0.012), bevel=0) for y in (-0.15, 0.0, 0.15)]
        b = "toast" + n; f.bone(b, (x, 0, 1.7), (x, 0, 1.9), "root"); out = [(-0.2, -0.24), (-0.215, -0.1), (-0.205, 0.05), (-0.235, 0.12), (-0.215, 0.2), (-0.12, 0.235), (0, 0.24), (0.12, 0.235), (0.215, 0.2), (0.235, 0.12), (0.205, 0.05), (0.215, -0.1), (0.2, -0.24), (0, -0.25)]
        if s > 0: out[8:10] = [(0.13, 0.17), (0.185, 0.1), (0.14, 0.06), (0.2, 0.03)]   # somebody had a bite
        ring = lambda dx, k: [(x + dx, y * k, 1.76 + z * k) for y, z in out]; o = f._grid(f.mat("#b8742c", "crust"), b, [ring(-0.043, 0.86), ring(-0.04, 0.94), ring(-0.022, 1), ring(0.022, 1), ring(0.04, 0.94), ring(0.043, 0.86)]); m = len(out)
        for v in o.data.vertices:
            if v.index < m or v.index >= 5 * m: o.data.attributes["tint"].data[v.index].color = (*K.lin("#f0c47a")[:3], 1)
        for k in (-1, 1):   # a heart toasted into each side
            H = [(0.075 * math.sin(a) ** 3 * 1.1, 0.075 * (0.81 * math.cos(a) - 0.31 * math.cos(2 * a) - 0.12 * math.cos(3 * a) - 0.06 * math.cos(4 * a))) for a in [2 * pi * i / 16 for i in range(16)]]; f._grid(f.mat("#8a4a18", "crust"), b, [[(x + k * 0.0455, y, 1.79 + z) for y, z in H], [(x + k * 0.0455, 0, 1.78)]], caps=(False, False))
    # lever at the back, dial and button on the sides
    X(dark, "root", (0, 0.515, 1.36), (0.035, 0.03, 0.3), bevel=0.01); f.limb(chrome, "lever", [(0, 0.5, 1.47, 0.02), (0, 0.6, 1.47, 0.02)], 2, 6); X(f.mat("#ffcf3a", "enamel"), "lever", (0, 0.62, 1.47), (0.17, 0.05, 0.06), bevel=0.02, seg=2)
    for s in (-1, 1): f.lathe(dark, "root", [(0.075, 0), (0.075, 0.02), (0.055, 0.045), (0, 0.045)], (s * 0.32, -0.25, 1.33), (0, s * 90, 0), 12); X(f.mat("#fff6e0", "plastic"), "root", (s * 0.366, -0.25, 1.36), (0.008, 0.012, 0.045), bevel=0)
    # wings: three rows of feathers on each side
    fea = lambda m, b, p, d, up, L, w, n=6: f.loft(m, b, [(V(p) + V(d) * L * u + V((0, 0, -0.05 * L * u * u)), V(up) * w * k, V(d).cross(V(up)).normalized() * 0.014 * (1 - 0.6 * u)) for u, k in ((0, 0.45), (0.3, 0.9), (0.65, 1), (0.88, 0.7), (1, 0.18))], n)
    for s, n in SIDES:
        b = "wing" + n; f.bone(b, (s * 0.34, -0.12, 1.42), (s * 0.5, 0.3, 1.3), "root"); B(pk, b, (s * 0.35, -0.06, 1.38), (0.07, 0.17, 0.13), (12, 0, 0), seg=12)
        for r, (m, k, L, y0) in enumerate(((dp, 5, 0.46, 0.0), (pk, 5, 0.33, -0.04), (lp, 4, 0.22, -0.06))):
            for i in range(k): a = R(-38 + 72 * i / (k - 1)); d = V((s * 0.1, math.cos(a), math.sin(a) * 0.75 - 0.12)).normalized(); fea(m, b, (s * (0.36 + 0.022 * r), y0, 1.38 + 0.05 * math.sin(a)), d, V((0, -math.sin(a), math.cos(a))), L * (1 - 0.1 * abs(i - k / 2 + 0.5)), 0.062)
    for i in range(7): a = R(-60 + 20 * i); d = V((math.sin(a) * 0.75, 0.8, 0.35 + 0.35 * math.cos(a))).normalized(); fea((dp, pk, lp)[i % 3], "tail", (0.08 * math.sin(a), 0.47, 1.46), d, V((math.cos(a), 0, -math.sin(a) * 0.6)).normalized(), 0.34 + 0.06 * math.cos(a), 0.06)
    B(pk, "tail", (0, 0.48, 1.46), (0.13, 0.08, 0.09), seg=10)
    # neck and head
    nb = ["neck1", "neck2", "neck3", "head"]; col = f.limb(pk, "neck1", [(0, -0.44, 1.38, 0.15), (0, -0.52, 1.38, 0.135)], 2, 12)
    nk = f.limb(pk, nb, [(0, -0.42, 1.37, 0.125), (0, -0.62, 1.42, 0.11), (0, -0.75, 1.58, 0.095), (0, -0.7, 1.8, 0.084), (0, -0.57, 1.98, 0.08), (0, -0.54, 2.18, 0.082), (0, -0.6, 2.33, 0.09)], 17, 10); f.tint(nk, "#ef4d8c", lambda p, n: 0.7 * smooth(1.75, 1.4, p.z)); f.tint(nk, "#ffd0e0", lambda p, n: 0.6 * smooth(0.2, -0.8, n.y) * smooth(1.6, 1.9, p.z))
    for i in range(8): a = R(45 * i); fea(dp if i % 2 else pk, "neck1", (0.09 * math.sin(a), -0.5, 1.38 + 0.09 * math.cos(a)), V((math.sin(a) * 0.8, 0.45, math.cos(a) * 0.8)).normalized(), V((math.cos(a), 0, -math.sin(a))), 0.17, 0.055, 5)
    hd = f.fuse(pk, "head", [B(pk, "head", (0, -0.64, 2.36), (0.16, 0.18, 0.155)), B(pk, "head", (0, -0.76, 2.33), (0.115, 0.13, 0.11))], 0.022, 4, 420); f.tint(hd, "#ffd0e0", lambda p, n: 0.8 * smooth(-0.68, -0.8, p.y))
    beak = f.loft(f.mat("#fff0e2", "enamel"), "head", [((0, -0.78, 2.35), (0.085, 0, 0), (0, 0.02, 0.075)), ((0, -0.9, 2.345), (0.08, 0, 0), (0, 0.035, 0.062)), ((0, -1.02, 2.29), (0.072, 0, 0), (0, 0.05, 0.045)), ((0, -1.09, 2.19), (0.055, 0, 0), (0, 0.05, 0.02)), ((0, -1.1, 2.09), (0.034, 0, 0), (0, 0.033, 0.0)), ((0, -1.085, 2.03), (0.012, 0, 0), (0, 0.012, 0))], 12, n=12); f.tint(beak, "#1f1a24", lambda p, n: smooth(2.235, 2.2, p.z)); f.tint(beak, "#ff9fc0", lambda p, n: 0.8 * smooth(-0.86, -0.79, p.y))
    lw = f.loft(f.mat("#ffe2d2", "enamel"), "jaw", [((0, -0.78, 2.265), (0.07, 0, 0), (0, 0.01, 0.035)), ((0, -0.9, 2.245), (0.068, 0, 0), (0, 0.02, 0.032)), ((0, -0.99, 2.19), (0.055, 0, 0), (0, 0.026, 0.02)), ((0, -1.03, 2.11), (0.03, 0, 0), (0, 0.02, 0.004)), ((0, -1.035, 2.07), (0.01, 0, 0), (0, 0.008, 0))], 10, n=8); f.tint(lw, "#1f1a24", lambda p, n: smooth(2.16, 2.12, p.z)); f.loft(f.mat("#e8506e", "wet"), "jaw", [((0, -0.8, 2.29), (0.045, 0, 0), (0, 0, 0.012)), ((0, -0.92, 2.27), (0.045, 0, 0), (0, 0.004, 0.012)), ((0, -0.99, 2.22), (0.025, 0, 0), (0, 0.006, 0.006))], 7)
    for s in (-1, 1): B(f.mat("#7c3a4a", "wet"), "head", (s * 0.05, -0.94, 2.375), (0.008, 0.022, 0.008), (30, 0, 0), seg=6); B(f.mat("#ff4f86", "feather"), "head", (s * 0.135, -0.73, 2.29), (0.018, 0.035, 0.026), (0, 0, -s * 12), seg=8)
    f.eyes("head", 0.103, -0.735, 2.41, 0.078, "#26a4a0", dp, (0.32, -1, 0.0), openn=30, low=50, pupil=0.6, rim="#0f5a5c")
    for s in (-1, 1):
        for i in range(3): a = R(s * (12 + 26 * i)); f.tube(dark, "lids", [(s * 0.103 + 0.084 * math.sin(a), -0.735 - 0.084 * math.cos(a) * 0.9, 2.45), (s * 0.103 + 0.14 * math.sin(a), -0.735 - 0.13 * math.cos(a), 2.485)], [0.009, 0.002], 4)
    for i in range(5): fea((dp, pk, lp)[i % 3], "head", (0.012 * (i - 2), -0.62 + 0.03 * abs(i - 2), 2.49), V((0.32 * (i - 2), 0.4, 1)).normalized(), V((1, 0, -0.32 * (i - 2))).normalized(), 0.2 - 0.025 * abs(i - 2), 0.032, 5)
    crumb = f.mat("#d99a45", "crust"); [X(crumb, "head", p, (0.02, 0.018, 0.016), (20 * i, 30 * i, 10), 0) for i, p in enumerate(((0.05, -1.03, 2.325), (-0.03, -0.98, 2.355), (0.0, -1.075, 2.27)))]; [X(crumb, "root", (x, y, 1.575), (0.03, 0.025, 0.016), (0, 0, 40 * i), 0) for i, (x, y) in enumerate(((0.0, -0.2), (0.02, 0.1), (-0.01, 0.24), (0.23, 0.02), (-0.23, -0.12)))]
    # legs: the knee points backwards
    leg = f.mat("#ff6f9f", "skin")
    for s, n in SIDES:
        lg, sh, ft, x = "leg" + n, "shin" + n, "foot" + n, s * 0.14; f.bone(lg, (x, 0.02, 1.02), (x, 0.06, 0.6), "root"); f.bone(sh, (x, 0.05, 0.56), (x, 0, 0.1), lg); f.bone(ft, (x, 0.0, 0.07), (x, -0.2, 0.02), sh)
        B(pk, lg, (x, 0.02, 0.97), (0.085, 0.1, 0.09), seg=10); f.limb(leg, lg, [(x, 0.02, 0.96, 0.045), (x, 0.04, 0.75, 0.032), (x, 0.05, 0.57, 0.036)], 5, 8, ends=False); B(f.mat("#ef4d8c", "skin"), lg, (x, 0.055, 0.56), (0.048, 0.052, 0.055), seg=9); f.limb(leg, sh, [(x, 0.05, 0.55, 0.034), (x, 0.03, 0.3, 0.028), (x, 0.0, 0.06, 0.034)], 5, 8)
        for i in range(3): f.tube(f.mat("#e85a8c", "skin"), sh, [(x + 0.031 * math.cos(a), 0.022 - 0.031 * math.sin(a), 0.2 + 0.07 * i) for a in [pi * k / 5 for k in range(6)]], 0.007, 4)
        toes = [(x + 0.15 * math.sin(R(a)), -0.02 - 0.19 * math.cos(R(a)), 0.014) for a in (-36, 0, 36)]
        for t_ in toes: f.limb(leg, ft, [(x, -0.01, 0.04, 0.026), tuple((V((x, -0.01, 0.045)) + V(t_)) / 2) + (0.021,), (*t_, 0.016)], 4, 6); B(f.mat("#5a2440", "enamel"), ft, V(t_) + V((0, -0.018, 0.002)), (0.012, 0.02, 0.01), seg=6)
        f.sheet(f.mat("#ff9dc0", "skin"), ft, [[tuple(V((x, -0.02, 0.026)).lerp(V((toes[0][0] * (1 - u) + toes[2][0] * u, -0.19 - 0.02 * math.cos((u - 0.5) * 6 * pi) - 0.02 * math.sin(u * pi), 0.012)), v)) for u in [i / 6 for i in range(7)]] for v in (0.15, 0.6, 1)], 0.008); f.limb(leg, ft, [(x, 0.0, 0.035, 0.02), (x, 0.08, 0.016, 0.012)], 3, 5)

    def lg(n, bend, th=0.0): return {"leg" + n: {"r": (th + 42 * bend, 0, 0)}, "shin" + n: {"r": (-118 * bend, 0, 0)}, "foot" + n: {"r": (70 * bend - th, 0, 0)}}

    def toast(h, sp=0.0): return {"toastL": {"l": (0, 0, h - 0.3), "r": (sp * 14, 0, 0)}, "toastR": {"l": (0, 0, h * 0.93 - 0.3), "r": (-sp * 18, 0, 0)}, "lever": {"l": (0, 0, -0.2 * (1 - min(1, h / 0.28)))}}

    def idle(t):   # on one leg; the head sinks (0.1-0.5), POP (0.52), eyes wide, a hop; the toast is pushed down again at the end
        doze = curve(t, (0, 0), (0.14, 0), (0.44, 1), (0.515, 1), (0.545, 0), (1, 0)); pop = curve(t, (0, 0), (0.515, 0), (0.56, 1.75), (0.61, 0.85), (0.64, 1.12), (0.67, 1), (0.84, 1), (0.93, 0), (1, 0)); wow = curve(t, (0, 0), (0.515, 0), (0.545, 1), (0.66, 0.75), (0.76, 0), (1, 0)); look = bump(t, 0.72, 0.9, 0.05); br = sin(t, 3)
        return {"root": {"l": (-0.09, 0, 0.012 * br - 0.04 * doze + 0.1 * bump(t, 0.52, 0.6, 0.035)), "r": (0, 2 * sin(t, 2), 0)}, "neck1": {"r": (14 * doze - 10 * wow + br, 0, -14 * look)}, "neck2": {"r": (10 * doze - 6 * wow - br, 0, -26 * look)}, "neck3": {"r": (12 * doze + 6 * wow, 3 * sin(t, 2), -34 * look)}, "head": {"r": (8 * doze - 8 * wow + 14 * look, 9 * doze * sin(t, 2, 0.1), -40 * look + 8 * sin(t, 2) * (1 - doze))}, "jaw": {"r": (3 + 26 * wow + 5 * doze * abs(sin(t, 5)), 0, 0)},
                **toast(0.28 * pop, 1 if 0.515 < t < 0.6 else 0), "wingL": {"r": (0, 60 * wow * abs(sin(t, 14)) + 2 * br, 14 * wow)}, "wingR": {"r": (0, -60 * wow * abs(sin(t, 14)) - 2 * br, -14 * wow)}, "tail": {"r": (6 * br - 16 * wow, 0, 12 * sin(t, 5) * (1 - doze))}, **lg("R", 1 - 0.25 * wow), "legL": {"r": (0, -4, 0)}, "footL": {"r": (0, 4, 0)}, "lids": {"r": (max(f.lidturn * blink(t, 0.05, 0.1, 0.8, 0.95), 58 * doze) - 22 * wow, 0, 0)}}

    def gait(a, b, lean, hop, h, wing):
        def go(t):
            d = {}
            for (s, n), p in zip(SIDES, (0, 0.5)): up = max(0, -cos(t, 1, p + 0.02)); d["leg" + n] = {"r": (a * sin(t, 1, p) + 14 * up, 0, 0)}; d["shin" + n] = {"r": (-b * up, 0, 0)}; d["foot" + n] = {"r": (-0.7 * a * sin(t, 1, p) + 0.7 * b * up, 0, 0)}
            q = sin(t, 2); return {"root": {"l": (0, 0, hop * abs(cos(t))), "r": (lean, 3 * sin(t, 1, 0.25), 3 * sin(t))}, "neck1": {"r": (lean * 0.8 + 9 * q, 0, 0)}, "neck2": {"r": (lean * 0.5 - 12 * q, 0, 0)}, "neck3": {"r": (-lean + 8 * q, 0, 0)}, "head": {"r": (-lean * 1.1 - 5 * q, 0, 0)}, "jaw": {"r": (h, 0, 0)}, **toast(0.05 + 0.02 * h * abs(sin(t, 1, 0.1))), "wingL": {"r": (0, wing * (1 + sin(t, 2)), 0)}, "wingR": {"r": (0, -wing * (1 + sin(t, 2)), 0)}, "tail": {"r": (0, 0, 14 * sin(t, 1))}, **d}
        return go
    f.clip("Idle", 6.0, idle); f.clip("Walk", 0.9, gait(24, 62, 2, 0.03, 3, 3)); f.clip("Run", 0.55, gait(42, 95, 12, 0.1, 16, 34))
    f.poses = [(0, 6, "Idle", 0.0), (-35, 14, "Idle", 0.58), (35, 10, "Idle", 0.45), (90, 6, "Walk", 0.25), (90, 6, "Run", 0.1), (150, 18, "Idle", 0.75)]
    return f


# ================================================================================================================ croissanto
def croissanto():
    """Croccodilo Croissanto: twenty-seven buttery layers, teeth, a pat of butter melting on its back, a beret"""
    f = Crit("c-croissanto", 1.2); f.dirt = 0.0; f.deep = 1.5
    f.bone("root", (0, 0.0, 0.45), (0, 0, 0.8)); f.bone("chest", (0, -0.25, 0.45), (0, -0.6, 0.45), "root"); f.bone("head", (0, -0.62, 0.52), (0, -1, 0.5), "chest"); f.bone("jaw", (0, -0.72, 0.44), (0, -1.4, 0.4), "head"); f.bone("tail1", (0.03, 0.45, 0.43), (0.1, 0.8, 0.4), "root"); f.bone("tail2", (0.14, 0.8, 0.38), (0.4, 1.1, 0.3), "tail1"); f.bone("tail3", (0.42, 1.1, 0.33), (0.8, 1.3, 0.3), "tail2")
    crust, dk, pale, but = f.mat("#e0963a", "crust"), f.mat("#a85a1c", "crust"), f.mat("#f6cf86", "crust"), f.mat("#ffe26a", "wet"); B, X = f.ball, f.box
    # the body: a rolled crescent; each wrap bulges over the next, slanted, with thin layers showing at its edges
    P = spline([(0, -0.66, 0.5, 0.17), (0, -0.42, 0.49, 0.27), (0, -0.12, 0.49, 0.36), (0.01, 0.2, 0.48, 0.375), (0.06, 0.52, 0.44, 0.31), (0.19, 0.82, 0.38, 0.225), (0.42, 1.08, 0.33, 0.15), (0.7, 1.24, 0.34, 0.085), (0.92, 1.27, 0.42, 0.035)], 81); bones = ["root", "chest", "tail1", "tail2", "tail3"]
    # inner end hidden under its neighbour (towards the middle), a big glossy bulge, then a stepped edge where the butter layers show: (u, radius, paint)
    E = [(0, 0.88, 0), (0.1, 1.0, 0), (0.28, 1.1, 1), (0.5, 1.16, 2), (0.7, 1.17, 2), (0.8, 1.14, 1), (0.835, 1.085, 3), (0.865, 1.11, 1), (0.9, 1.035, 3), (0.93, 1.05, 1), (0.96, 0.98, 3), (1, 0.84, 3)]
    M_ = [(0, 0.84, 3), (0.05, 1.0, 3), (0.08, 1.07, 1), (0.105, 1.045, 3), (0.13, 1.13, 1), (0.16, 1.11, 3), (0.2, 1.18, 1), (0.36, 1.22, 2), (0.64, 1.22, 2), (0.8, 1.18, 1), (0.84, 1.11, 3), (0.87, 1.13, 1), (0.895, 1.045, 3), (0.92, 1.07, 1), (0.95, 1.0, 3), (1, 0.84, 3)]
    wraps = [(9, 0, E), (17, 5, E), (27, 13, E), (24, 42, M_), (39, 53, E), (50, 63, E), (60, 72, E), (69, 80, E)]
    for w, (a, b, prof) in enumerate(wraps):
        rows = []; way = 1 if b > a else -1; mm = prof is M_; sg = 16 if w in (2, 3, 4) else 12
        for u, k, _ in prof:
            row = []
            for j in range(sg):
                an = 2 * pi * j / sg; q = a + (b - a) * u - way * 2.6 * math.sin(an) * ((2 * u - 1) if mm else (0 if w in (0, 7) else 1)); q = max(0, min(80, q)); i = min(int(q), 79); c = P[i] + (P[i + 1] - P[i]) * (q - i); t = V(P[min(i + 2, 80)][:3]) - V(P[max(i - 1, 0)][:3]); t.normalize(); Xv = t.cross(V((0, 0, 1))).normalized(); Y = Xv.cross(t)
                row.append(V(c[:3]) + (Xv * math.cos(an) * 1.02 + Y * math.sin(an) * (0.88 if math.sin(an) > 0 else 0.78)) * c[3] * k)
            rows.append(row)
        o = f._grid(crust, bones, rows); at = o.data.attributes["tint"].data
        for v in o.data.vertices:
            kind = prof[v.index // sg][2]; up = math.sin(2 * pi * (v.index % sg) / sg); col, m = (("#b8681f", 0.5), ("#cc7a26", 0.55), ("#8f4410", 0.2 + 0.6 * smooth(-0.2, 0.9, up)), ("#ffe6ac", 0.95))[kind]
            if up < -0.45 and kind != 3: col, m = "#f0bd6c", 0.7
            at[v.index].color = (*K.lin(col)[:3], m)
    # two rows of flaky scutes along the back: a crocodile after all
    for i in range(15):
        q = 13 + i * 4.3; j = int(q); c = P[j]; t = (V(P[min(j + 1, 80)][:3]) - V(P[j - 1][:3])).normalized(); Xv = t.cross(V((0, 0, 1))).normalized(); r_ = c[3]; L = 0.05 + 0.3 * r_
        for s in ((-1, 1) if i < 11 else (0,)):
            if s and 4 < i < 7 and s < 0: continue   # there is butter there
            p = V(c[:3]) + Xv * s * r_ * 0.4 + V((0, 0, r_ * (0.97 if s else 1.03))); o = f.loft(dk, bones, [(p + V((0, 0, -0.03)), t * L * 0.62, Xv * 0.035), (p + V((s * 0.01, 0, 0)) + t * L * 0.12 + V((0, 0, L * 0.32)), t * L * 0.4, Xv * 0.022), (p + Xv * s * 0.03 + t * L * 0.38 + V((0, 0, L * 0.72)), t * L * 0.05, Xv * 0.005)], 6); f.tint(o, "#f6cf86", lambda q_, n, z=p.z, L=L: smooth(z + L * 0.35, z + L * 0.75, q_.z))
    # the butter, and what became of its corner
    f.bone("butter", (-0.1, 0.1, 0.86), (-0.1, 0.1, 1), "root"); X(but, "butter", (-0.1, 0.1, 0.895), (0.24, 0.19, 0.085), (3, -12, 14), 0.02, 2)
    f.fuse(but, "root", [B(but, "root", (-0.1, 0.1, 0.845), (0.19, 0.17, 0.03), (0, -16, 0)), B(but, "root", (-0.24, 0.06, 0.8), (0.07, 0.06, 0.05)), B(but, "root", (-0.33, 0.05, 0.69), (0.035, 0.04, 0.08)), B(but, "root", (-0.372, 0.05, 0.58), (0.035, 0.036, 0.045)), B(but, "root", (-0.27, 0.17, 0.76), (0.04, 0.04, 0.07))], 0.018, 3, 260)
    # the head: long flat snout, bumps for nostrils, layers across it
    hd = f.fuse(crust, "head", [B(crust, "head", (0, -0.74, 0.565), (0.235, 0.21, 0.15)), B(crust, "head", (-0.13, -0.78, 0.65), (0.095, 0.12, 0.085)), B(crust, "head", (0.13, -0.78, 0.65), (0.095, 0.12, 0.085)), B(crust, "head", (0, -0.98, 0.535), (0.175, 0.22, 0.085)), B(crust, "head", (0, -1.22, 0.52), (0.145, 0.2, 0.068)), B(crust, "head", (0, -1.41, 0.52), (0.14, 0.1, 0.07)), B(crust, "head", (-0.06, -1.44, 0.57), 0.045), B(crust, "head", (0.06, -1.44, 0.57), 0.045)], 0.024, 4, 620)
    f.tint(hd, "#a8541a", lambda p, n: (0.3 + 0.5 * (0.5 + 0.5 * math.sin(p.y * 34))) * smooth(0.1, 0.7, n.z)); f.tint(hd, "#fbe0a6", lambda p, n: 0.9 * smooth(-0.1, -0.5, n.z) + 0.35 * smooth(0.5, 0.0, n.z))
    for i in range(4):
        y = -0.95 - 0.12 * i; pts = [(lambda q, nn: tuple(q + nn * 0.002))(*f.hit(hd, (x * (0.165 - 0.012 * i), y + 0.05 * (1 - x * x) * -1, 1.2), (0, 0, -1))) for x in (-0.72, -0.4, 0, 0.4, 0.72)]; f.tube(pale if i % 2 else dk, "head", pts, [0.006, 0.015, 0.019, 0.015, 0.006], 5)
    jw = f.fuse(pale, "jaw", [B(pale, "jaw", (0, -0.82, 0.42), (0.17, 0.16, 0.06)), B(pale, "jaw", (0, -1.06, 0.405), (0.15, 0.2, 0.05)), B(pale, "jaw", (0, -1.3, 0.405), (0.125, 0.15, 0.047))], 0.022, 4, 260); f.tint(jw, "#e0963a", lambda p, n: 0.75 * smooth(0.1, -0.6, n.z))
    jam = f.mat("#c22a44", "wet"); B(jam, "jaw", (0, -1.05, 0.443), (0.125, 0.33, 0.022), seg=12); B(jam, "head", (0, -1.06, 0.478), (0.13, 0.34, 0.024), seg=12); f.loft(f.mat("#f77f93", "wet"), "jaw", [((0, -0.8, 0.462), (0.07, 0, 0), (0, 0, 0.02)), ((0, -1.05, 0.468), (0.075, 0, 0), (0, 0, 0.02)), ((0, -1.22, 0.47), (0.05, 0, 0), (0, 0, 0.012)), ((0, -1.28, 0.47), (0.015, 0, 0), (0, 0, 0.005))], 8)
    tooth = f.mat("#fffaf0", "enamel")
    for i in range(17):
        u = i / 16 * 2 - 1; a = abs(u); s = 1 if u > 0 else -1; x, y = (s * (0.17 - 0.045 * min(1, (1 - a) / 0.75)), -0.9 - 0.52 * (1 - a) / 0.72) if a > 0.28 else (0.125 * u / 0.28, -1.475 + 0.045 * abs(u / 0.28)); L = (0.085, 0.055, 0.1, 0.06)[i % 4]
        f.lathe(tooth, "head", [(0.021, 0), (0.015, L * 0.45), (0, L)], (x, y, 0.5), (180 + 4 * s, 0, 0), 5); 
        if 1 < i < 15 and i % 2: f.lathe(tooth, "jaw", [(0.018, 0), (0.012, 0.03), (0, 0.07)], (x * 0.93, y + 0.035, 0.435), (0, 0, 0), 5)
    f.eyes("head", 0.13, -0.835, 0.73, 0.082, "#7fb52c", crust, (0.2, -1, 0.02), openn=26, low=50, pupil=0.55, rim="#3c6a12")
    for s, n in SIDES:
        B(f.mat("#5a2c10", "wet"), "head", (s * 0.062, -1.478, 0.585), (0.014, 0.014, 0.016), seg=7); f.limb(dk, "head", [(s * 0.045, -0.88, 0.8, 0.012), (s * 0.13, -0.885, 0.845, 0.03), (s * 0.22, -0.82, 0.81, 0.014)], 5, 6); B(f.mat("#ff9b6a", "crust"), "head", (s * 0.19, -0.9, 0.58), (0.02, 0.05, 0.03), (0, 0, -s * 14), seg=8)
    # a beret, worn at an angle
    f.bone("hat", (-0.04, -0.68, 0.72), (0, -0.7, 0.95), "head"); bl = f.mat("#2b4fa8", "knit"); f.lathe(bl, "hat", [(0.12, 0.0), (0.13, 0.03), (0.2, 0.05), (0.235, 0.085), (0.2, 0.13), (0.1, 0.155), (0, 0.16)], (-0.04, -0.66, 0.725), (6, -14, 0), 16); f.limb(bl, "hat", [(-0.075, -0.665, 0.875, 0.014), (-0.095, -0.67, 0.935, 0.012)], 2, 5); f.lathe(f.mat("#1d3672", "knit"), "hat", [(0.118, -0.01), (0.135, 0.0), (0.135, 0.03), (0.12, 0.035)], (-0.04, -0.66, 0.725), (6, -14, 0), 14)
    # legs like bread rolls, almonds for claws
    for s, n in SIDES:
        for fb, y, up in (("F", -0.34, "chest"), ("B", 0.42, "root")):
            b, sh, ft, x = "leg" + fb + n, "shin" + fb + n, "foot" + fb + n, s * (0.33 if fb == "F" else 0.36); f.bone(b, (x * 0.8, y, 0.4), (x, y, 0.2), up); f.bone(sh, (x * 1.1, y, 0.24), (x * 1.2, y, 0.08), b); f.bone(ft, (x * 1.2, y, 0.08), (x * 1.2, y - 0.1, 0.03), sh)
            for k in range(3): c0 = V((x * (0.86 + 0.16 * k), y, 0.36 - 0.115 * k)); o = B(crust if k != 1 else pale, b if k < 2 else sh, c0, (0.125 - 0.016 * k, 0.135 - 0.018 * k, 0.09 - 0.008 * k), (0, s * (50 - 14 * k), 0), seg=10); f.tint(o, "#a8541a", lambda p, nn: 0.7 * smooth(0.2, 0.9, nn.z))
            o = B(crust, ft, (x * 1.24, y - 0.04, 0.05), (0.095, 0.125, 0.05), seg=11); f.tint(o, "#a8541a", lambda p, nn: 0.6 * smooth(0.3, 0.9, nn.z))
            for k in (-1, 0, 1): f.loft(f.mat("#fbe9c8", "enamel"), ft, [((x * 1.24 + k * 0.055, y - 0.13, 0.035), (0.026, 0, 0), (0, 0, 0.018)), ((x * 1.24 + k * 0.066, y - 0.17, 0.032), (0.024, 0, 0), (0, 0, 0.012)), ((x * 1.24 + k * 0.072, y - 0.215, 0.018), (0.004, 0, 0), (0, 0, 0.003))], 6)
    # loose flakes, lifting off the crust
    rn = random.Random(2)
    for i in range(9): q = (15, 21, 30, 33, 36, 44, 47, 56, 65)[i]; c = P[q]; a = rn.uniform(0.35, 1.0) + (1.75 if i % 2 else 0); p = V(c[:3]) + V((math.cos(a) * 1.02, 0, math.sin(a) * 0.88)) * c[3] * 1.16; o_ = V((math.cos(a), 0, math.sin(a))); t_ = V((-math.sin(a), 0, math.cos(a))); f.sheet(f.mat(("#ffdf9e", "#c9752a")[i % 2], "crust"), bones, [[tuple(p + o_ * w_ + t_ * u * wd + V((0, v, 0))) for u in (-1, 0.1, 1)] for v, w_, wd in ((-0.045, -0.02, 0.028), (0.0, 0.0, 0.034), (0.04, 0.022, 0.012))], 0.006)

    def tail(t, a, k=1): return {f"tail{i}": {"r": (0, 0, a * sin(t, k, -0.13 * i))} for i in (1, 2, 3)}

    def idle(t):   # breathes, looks round, SNAP SNAP, then enjoys its own smell
        br = 0.018 * sin(t, 3); snap = max(bump(t, 0.4, 0.5, 0.045), bump(t, 0.5, 0.6, 0.045)); yum = bump(t, 0.68, 0.92, 0.06); side = 20 * bump(t, 0.06, 0.34, 0.07) * sin(t, 3, -0.05)
        return {"root": {"s": (1 + br, 1, 1 + br)}, "chest": {"r": (-5 * snap, 0, side * 0.3)}, "head": {"r": (-16 * snap - 13 * yum + 2 * sin(t, 3), 7 * yum * sin(t, 4), side)}, "jaw": {"r": (5 + 30 * snap + 2 * sin(t, 3), 0, 0)}, "butter": {"l": (-0.018 * sin(t, 1), 0, 0), "r": (0, 0, 6 * sin(t, 1))}, "hat": {"r": (-14 * snap, 0, 0)}, **tail(t, 9 + 9 * yum, 3), **f.shut(max(blink(t, 0.05, 0.36, 0.63), yum)), "eyeL": {"r": (0, 0, side * 0.7)}, "eyeR": {"r": (0, 0, side * 0.7)}, "legFL": {"r": (0, 0, 0)}, "footFR": {"r": (-22 * yum * max(0, sin(t, 12)), 0, 0)}}
    gaits = (("FL", 0), ("BR", 0.05), ("FR", 0.5), ("BL", 0.55))

    def go(a, sw, hop, jaw, lean):
        def fn(t):
            d = {}
            for n, p in gaits: s = -1 if n[1] == "L" else 1; up = max(0, -cos(t, 1, p + 0.03)); d["leg" + n] = {"r": (a * sin(t, 1, p), 0, 0), "l": (0, 0, 0.05 * up)}; d["shin" + n] = {"r": (a * 0.8 * up, 0, 0)}; d["foot" + n] = {"r": (-a * 0.8 * sin(t, 1, p) - a * 0.4 * up, 0, 0)}
            return {"root": {"l": (0, 0, hop * abs(cos(t))), "r": (lean, 3 * sin(t, 1, 0.25), sw * sin(t))}, "chest": {"r": (0, 0, -sw * 1.6 * sin(t))}, "head": {"r": (-lean * 1.5, 0, sw * 0.4 * sin(t))}, "jaw": {"r": (jaw + 0.4 * jaw * sin(t, 2), 0, 0)}, "hat": {"r": (3 * sin(t, 2), 0, 0), "l": (0, 0, 0.012 * abs(sin(t)))}, "butter": {"r": (0, 5 * sin(t), 0), "l": (0.02 * sin(t), 0, 0.01 * abs(sin(t, 1, 0.1)))}, **tail(t, sw * 2.4), **d}
        return fn
    f.clip("Idle", 5.0, idle); f.clip("Walk", 0.85, go(28, 6, 0.02, 6, 0)); f.clip("Run", 0.5, go(46, 9, 0.08, 20, -4))
    f.poses = [(0, 12, "Idle", 0.0), (-38, 20, "Idle", 0.2), (40, 18, "Idle", 0.45), (90, 8, "Walk", 0.25), (90, 8, "Run", 0.1), (150, 28, "Run", 0.6), (-30, 12, "Idle", 0.0, 1.8, 0.55), (-90, 14, "Idle", 0.8), (0, 80, "Idle", 0)]
    return f


# ================================================================================================================ gnomo
def gnomo():
    """Gnomo Rocketto: a garden gnome astride a home-made rocket; his beard flies, his daisy came along"""
    f = Crit("c-gnomo", 2.25); f.dirt = 0.0; f.q = 42
    f.bone("root", (0, 0, 0.62), (0, 0, 0.9)); f.bone("rider", (0, 0.12, 0.9), (0, 0.1, 1.3), "root"); f.bone("head", (0, 0.06, 1.38), (0, 0, 1.7), "rider"); f.bone("beard", (0, -0.14, 1.4), (0, -0.2, 1.0), "head"); f.bone("hat1", (0, 0.08, 1.72), (0, 0.2, 2), "head"); f.bone("hat2", (0, 0.2, 2.0), (0, 0.5, 2.2), "hat1"); f.bone("flame", (0, 1.0, 0.62), (0, 1.5, 0.62), "root"); f.bone("flame2", (0, 1.04, 0.62), (0, 1.5, 0.62), "flame"); f.bone("daisy", (0, 0.66, 1.05), (0, 0.7, 1.4), "root")
    cream, red, dred, steel, blk = f.mat("#fff3dc", "enamel"), f.mat("#e23a32", "enamel"), f.mat("#a9221f", "enamel"), f.mat("#aeb8c4", "steel"), f.mat("#33363f", "metal"); B, X = f.ball, f.box; RX = (90, 0, 0); Z = 0.62
    # the rocket: nose -y. lathe z = forward
    rk = lambda m, prof, seg=18, b="root", y=0.0: f.lathe(m, b, prof, (0, y, Z), RX, seg)
    hull = rk(cream, [(0.2, -0.88), (0.27, -0.7), (0.325, -0.4), (0.335, -0.1), (0.33, 0.25), (0.3, 0.52)]); nose = rk(red, [(0.312, 0.5), (0.318, 0.54), (0.29, 0.66), (0.22, 0.82), (0.12, 0.96), (0.05, 1.03), (0, 1.045)]); rk(f.mat("#ffc629", "enamel"), [(0.31, 0.47), (0.334, 0.475), (0.334, 0.53), (0.31, 0.535)]); rk(f.mat("#ffc629", "enamel"), [(0.28, -0.7), (0.302, -0.69), (0.31, -0.62), (0.29, -0.61)]); B(f.mat("#ffd84a", "steel"), "root", (0, -1.05, Z), 0.035, seg=8)
    rk(blk, [(0.12, -0.86), (0.2, -0.88), (0.17, -0.94), (0.235, -1.06), (0.215, -1.06), (0.14, -0.95), (0, -0.94)], 16)
    f.tint(hull, "#d9c49a", lambda p, n: 0.6 * smooth(-0.2, -0.9, n.z)); f.tint(nose, "#ff7a5c", lambda p, n: 0.5 * smooth(0.4, 0.95, n.z))
    rv = f.mat("#c9a24a", "steel")
    for y in (-0.3, 0.55):
        for i in range(6): a = 2 * pi * (i + 0.5) / 6; q, n = f.hit(hull, (0, y, Z), (math.cos(a), 0, math.sin(a))); B(rv, "root", q, (0.018, 0.018, 0.008), f.aim(-n), seg=5, rings=2)
    fins = [(0.95, 0, 0.3), (-0.95, 0, 0.3), (0, 0, -1), (0, 0, 1)]
    for d in fins:
        d = V(d).normalized(); y = V((0, 1, 0)); th = d.cross(y).normalized() * 0.03; c = V((0, 0, Z)); up = d.z == 1; L = 0.62 if up else 1
        o = f.loft(red, "root", [(c + d * 0.2 + y * 0.58, y * 0.27, th), (c + d * 0.36 + y * 0.68, y * 0.235, th), (c + d * (0.36 + 0.2 * L) + y * 0.86, y * 0.17, th * 0.8), (c + d * (0.36 + 0.27 * L) + y * 0.95, y * 0.12, th * 0.5)], 10, 0.8, n=6); f.tint(o, "#ffc629", lambda p, n, d=d, L=L: smooth(0.36 + 0.18 * L, 0.36 + 0.22 * L, (p - V((0, 0, Z))).dot(d)))
    # portholes, a sticking plaster, a painted daisy
    for s in (-1, 1):
        q, n = f.hit(hull, (s * 2, -0.36, Z + 0.06), (-s, 0, 0)); r = f.aim(n); f.lathe(f.mat("#d9a441", "steel"), "root", [(0.08, -0.01), (0.11, 0.0), (0.11, 0.022), (0.082, 0.026)], q, r, 14); f.lathe(f.mat("#7fe0ff", "glow", 0.4), "root", [(0.084, 0.012), (0.04, 0.026), (0, 0.03)], q, r, 12)
        q, n = f.hit(hull, (s * 2, 0.36, Z + 0.02), (-s, 0, 0)); r = f.aim(n); Mx = Matrix.LocRotScale(q, V(n).to_track_quat("Z", "Y"), None)
        for i in range(7): a = 2 * pi * i / 7; B(f.mat("#ffffff", "plastic"), "root", Mx @ V((0.05 * math.cos(a), 0.05 * math.sin(a), 0.003)), (0.034, 0.02, 0.006), tuple(math.degrees(x) for x in (Mx.to_3x3() @ Matrix.Rotation(a, 3, "Z")).to_euler()), seg=5, rings=2)
        B(f.mat("#ffc629", "plastic"), "root", Mx @ V((0, 0, 0.006)), (0.026, 0.026, 0.01), r, seg=8, rings=3)
    for k in (45, -45): q, n = f.hit(hull, (-0.8, -0.62 + 0.0, Z + 0.55), (0.8, 0, -0.55)); X(f.mat("#e8b98a", "cloth"), "root", q + n * 0.004, (0.17, 0.055, 0.012), tuple(math.degrees(x) for x in (V(n).to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(R(k), 3, "Z")).to_euler()), 0.005)
    # saddle, handlebar
    lea = f.mat("#8a4b25", "skin"); f.loft(lea, "root", [((0, -0.14, Z + 0.33), (0.13, 0, -0.0), (0, 0, 0.05)), ((0, 0.1, Z + 0.325), (0.2, 0, 0), (0, 0, 0.055)), ((0, 0.3, Z + 0.34), (0.21, 0, 0), (0, 0, 0.065)), ((0, 0.4, Z + 0.37), (0.15, 0, 0), (0, 0.03, 0.08))], 12, 0.8, n=7)
    f.bone("bar", (0, -0.42, 0.94), (0, -0.4, 1.2), "root"); f.limb(steel, "bar", [(0, -0.45, 0.9, 0.032), (0, -0.4, 1.14, 0.026)], 3, 8, ends=False); f.limb(steel, "bar", [(-0.27, -0.3, 1.2, 0.02), (-0.14, -0.39, 1.17, 0.02), (0, -0.41, 1.14, 0.022), (0.14, -0.39, 1.17, 0.02), (0.27, -0.3, 1.2, 0.02)], 7, 5); [f.limb(f.mat("#2a2c34", "rubber"), "bar", [(s * 0.17, -0.365, 1.18, 0.03), (s * 0.28, -0.29, 1.203, 0.03)], 3, 8) for s in (-1, 1)]
    B(f.mat("#ffd84a", "steel"), "bar", (0, -0.45, 1.16), (0.05, 0.04, 0.05), seg=10)   # a bicycle bell
    # flames and smoke
    rk(f.mat("#ff6a14", "glow", 1.0), [(0.12, 0), (0.2, -0.1), (0.19, -0.24), (0.11, -0.46), (0.05, -0.62), (0, -0.7)], 12, "flame", 1.0); rk(f.mat("#ffd23a", "glow", 1.0), [(0.1, 0), (0.215, -0.06), (0.1, -0.14)], 12, "flame2", 1.02)
    for i in range(5): a = 2 * pi * i / 5 + 0.3; f.tube(f.mat("#ffb01f", "glow", 1.0), "flame2", [(0.13 * math.cos(a), 1.02, Z + 0.13 * math.sin(a)), (0.2 * math.cos(a), 1.2, Z + 0.2 * math.sin(a)), (0.15 * math.cos(a), 1.48, Z + 0.15 * math.sin(a))], [0.07, 0.06, 0.004], 6)
    for i in range(3): b = f"puff{i}"; f.bone(b, (0, 1.2, Z), (0, 1.4, Z), "root"); sm = f.mat("#8f8a9e", "glow", 0.22); f.fuse(sm, b, [B(sm, b, (dx, 1.2 + dy, Z + dz), r) for dx, dy, dz, r in ((0, 0, 0, 0.13), (0.1, 0.05, 0.05, 0.09), (-0.09, 0.03, 0.06, 0.09), (0.02, 0.09, -0.08, 0.09))], 0.04, 2, 80)
    # the gnome: boots, trousers, coat, belt
    coat, trou, boot, skin, white = f.mat("#2f78c4", "knit"), f.mat("#6a4a2c", "knit"), f.mat("#4a2c18", "skin"), f.mat("#f2b48c", "skin"), f.mat("#fbf7ee", "fuzz")
    bd = f.lathe(coat, "rider", [(0.12, 0.9), (0.25, 0.93), (0.275, 1.03), (0.262, 1.16), (0.225, 1.3), (0.15, 1.4)], (0, 0.12, 0), seg=16, scale=(1, 0.92, 1)); f.tint(bd, "#1d4f8c", lambda p, n: 0.6 * smooth(1.05, 0.93, p.z)); f.lathe(f.mat("#2a1a10", "skin"), "rider", [(0.262, 1.02), (0.285, 1.025), (0.283, 1.09), (0.258, 1.095)], (0, 0.12, 0), seg=16, scale=(1, 0.92, 1)); X(f.mat("#ffcf4a", "steel"), "rider", (0, -0.145, 1.057), (0.11, 0.03, 0.09), (0, 0, 0), 0.015); X(f.mat("#2a1a10", "skin"), "rider", (0, -0.16, 1.057), (0.06, 0.012, 0.045), bevel=0)
    for s, n in SIDES:
        lg, ar = "leg" + n, "arm" + n; f.bone(lg, (s * 0.16, 0.08, 0.95), (s * 0.4, -0.1, 0.6), "rider"); f.limb(trou, lg, [(s * 0.14, 0.08, 0.96, 0.12), (s * 0.31, -0.06, 0.93, 0.105), (s * 0.375, -0.1, 0.78, 0.085), (s * 0.385, -0.07, 0.62, 0.078)], 6, 8)
        f.lathe(f.mat("#c58a2a", "knit"), lg, [(0.085, 0), (0.105, 0.015), (0.105, 0.05), (0.08, 0.06)], (s * 0.385, -0.07, 0.58), seg=11); f.limb(boot, lg, [(s * 0.385, -0.065, 0.57, 0.085), (s * 0.39, -0.08, 0.47, 0.083), (s * 0.4, -0.18, 0.43, 0.08), (s * 0.41, -0.29, 0.45, 0.07), (s * 0.415, -0.36, 0.51, 0.035)], 7, 8); X(f.mat("#221510", "rubber"), lg, (s * 0.395, -0.1, 0.378), (0.13, 0.24, 0.035), (0, 0, s * -4), 0.012)
        f.bone(ar, (s * 0.2, 0.06, 1.3), (s * 0.25, -0.28, 1.2), "rider"); f.limb(coat, ar, [(s * 0.17, 0.08, 1.31, 0.09), (s * 0.31, 0.02, 1.2, 0.085), (s * 0.31, -0.13, 1.16, 0.075), (s * 0.255, -0.24, 1.19, 0.07)], 5, 8); f.lathe(f.mat("#c58a2a", "knit"), ar, [(0.06, 0), (0.085, 0.01), (0.085, 0.04), (0.06, 0.05)], (s * 0.265, -0.215, 1.185), (75, 0, s * -22), 10)
        B(f.mat("#7a4a22", "skin"), ar, (s * 0.235, -0.315, 1.2), (0.06, 0.055, 0.055), seg=10); [f.limb(f.mat("#7a4a22", "skin"), ar, [(s * (0.2 + 0.033 * k), -0.345 + 0.012 * k, 1.235, 0.02), (s * (0.2 + 0.033 * k), -0.375 + 0.014 * k, 1.2, 0.02), (s * (0.2 + 0.033 * k), -0.35 + 0.012 * k, 1.165, 0.018)], 3, 4) for k in range(3)]
    # head
    hd = f.fuse(skin, "head", [B(skin, "head", (0, 0.05, 1.57), (0.215, 0.2, 0.21)), B(skin, "head", (-0.1, -0.06, 1.53), (0.1, 0.09, 0.085)), B(skin, "head", (0.1, -0.06, 1.53), (0.1, 0.09, 0.085))], 0.025, 4, 300); f.tint(hd, "#ee6a55", lambda p, n: 0.7 * smooth(0.1, 0.03, (p - V((math.copysign(0.125, p.x), -0.13, 1.53))).length))
    no = B(f.mat("#ee8b70", "skin"), "head", (0, -0.2, 1.565), (0.075, 0.075, 0.066), seg=12); f.tint(no, "#e2503f", lambda p, n: 0.7 * smooth(-0.22, -0.28, p.y))
    f.eyes("head", 0.09, -0.128, 1.655, 0.071, "#3a86d6", skin, (0.08, -1, 0.02), openn=42, low=40, pupil=0.62, rim="#1b4c8a", seg=12)
    for s in (-1, 1): B(skin, "head", (s * 0.215, 0.06, 1.57), (0.035, 0.05, 0.065), (0, s * 14, 0), seg=9); f.limb(white, "head", [(s * 0.03, -0.17, 1.735, 0.016), (s * 0.1, -0.185, 1.76, 0.032), (s * 0.19, -0.11, 1.735, 0.012)], 5, 6)
    B(f.mat("#6d1024", "wet"), "head", (0, -0.165, 1.44), (0.085, 0.04, 0.055), seg=12); X(f.mat("#fffdf4", "enamel"), "head", (0, -0.197, 1.468), (0.1, 0.016, 0.026), bevel=0.005); B(f.mat("#f2647c", "wet"), "head", (0, -0.188, 1.415), (0.045, 0.022, 0.022), seg=8)
    # beard: a big soft mass and locks; moustache
    be = f.fuse(white, ["beard", "head"], [B(white, "head", (s * 0.17, -0.03, 1.46), (0.07, 0.11, 0.1)) for s in (-1, 1)] + [B(white, "beard", (0, -0.13, 1.31), (0.17, 0.09, 0.1)), B(white, "beard", (s * 0.0, -0.17, 1.2), (0.125, 0.08, 0.12)), B(white, "beard", (-0.13, -0.1, 1.38), (0.08, 0.09, 0.08)), B(white, "beard", (0.13, -0.1, 1.38), (0.08, 0.09, 0.08))], 0.024, 4, 380); f.tint(be, "#cfd3e4", lambda p, n: 0.6 * smooth(-0.1, 0.1, p.y) + 0.3 * smooth(0, -0.8, n.z))
    for i, (x, z, L) in enumerate(((0, 1.12, 0.2), (-0.07, 1.16, 0.18), (0.07, 1.16, 0.18), (-0.13, 1.25, 0.16), (0.13, 1.25, 0.16), (-0.19, 1.37, 0.13), (0.19, 1.37, 0.13), (0.0, 1.22, 0.16))): y = -0.18 + 0.4 * abs(x); f.limb(white, "beard", [(x, y, z + 0.08, 0.045), (x * 1.25, y - 0.045, z, 0.045), (x * 1.6 + 0.02, y - 0.03, z - L * 0.6, 0.026), (x * 1.5 + 0.03, y - 0.05, z - L, 0.006)], 5, 5)
    for s in (-1, 1): f.limb(white, "head", [(s * 0.01, -0.225, 1.5, 0.028), (s * 0.08, -0.235, 1.49, 0.042), (s * 0.17, -0.18, 1.475, 0.032), (s * 0.24, -0.12, 1.515, 0.008)], 7, 7)
    # hat: bent back by the wind, with a patch and a band
    nh = len(f.parts); hr = f.mat("#e8352f", "knit"); h_ = f.loft(hr, ["head", "hat1", "hat2"], [((0, 0.05, 1.71), (0.245, 0, 0), (0, 0.235, -0.03)), ((0, 0.07, 1.8), (0.225, 0, 0), (0, 0.21, -0.03)), ((0.0, 0.13, 1.95), (0.165, 0, 0), (0, 0.15, -0.05)), ((0.01, 0.24, 2.08), (0.115, 0, 0), (0, 0.09, -0.07)), ((0.03, 0.4, 2.17), (0.07, 0, 0), (0, 0.035, -0.065)), ((0.05, 0.57, 2.17), (0.035, 0, 0), (0, 0.0, -0.035)), ((0.06, 0.66, 2.13), (0.012, 0, 0), (0, -0.004, -0.012))], 13, n=12); f.tint(h_, "#a01c22", lambda p, n: 0.7 * smooth(0.2, -0.8, n.z) + 0.3 * smooth(1.85, 1.74, p.z))
    f.tube(f.mat("#b5221f", "knit"), "head", [(0.243 * math.sin(a), 0.05 - 0.233 * math.cos(a), 1.715 + 0.03 * math.cos(a)) for a in [2 * pi * k / 16 for k in range(17)]], 0.034, 6)
    q, n = f.hit(h_, (-0.1, -2, 1.88), (0, 1, 0)); X(f.mat("#ffc629", "cloth"), "hat1", q + n * 0.002, (0.09, 0.085, 0.014), f.aim(n), 0.006)
    for o in f.parts[nh:]: o.data.transform(Matrix.Translation((0, 0.02, 0.055)))
    # the daisy in its pot, strapped on behind
    f.lathe(f.mat("#c8683a", "paper"), "root", [(0.07, 0.0), (0.105, 0.12), (0.125, 0.125), (0.125, 0.165), (0.1, 0.165), (0.095, 0.15), (0, 0.15)], (0, 0.62, Z + 0.27), (-6, 0, 0), 12); f.tube(lea, "root", [tuple((lambda q, n: q + n * 0.006)(*f.hit(hull, V((0, 0.42, Z)) + V((math.sin(R(a)), 0, math.cos(R(a)))) * 2, (-math.sin(R(a)), 0, -math.cos(R(a)))))) for a in range(-180, 181, 24)], 0.02, 4); B(f.mat("#ffcf4a", "steel"), "root", (0, 0.42, Z + 0.33), (0.035, 0.03, 0.02), seg=6)
    gr = f.mat("#4fa83a", "skin"); f.limb(gr, "daisy", [(0, 0.62, 1.04, 0.016), (0.02, 0.63, 1.2, 0.014), (0.0, 0.66, 1.36, 0.013)], 5, 5)
    for s in (-1, 1): f.loft(gr, "daisy", [((0, 0.62, 1.08), (0, 0.012, 0), (0, 0, 0.008)), ((s * 0.07, 0.62, 1.16), (0, 0.035, 0), (0, 0, 0.008)), ((s * 0.15, 0.63, 1.17), (0, 0.004, 0), (0, 0, 0.003))], 6, n=5)
    for i in range(9): a = 2 * pi * i / 9; B(f.mat("#ffffff", "plastic"), "daisy", (0.07 * math.cos(a), 0.655 - 0.02, 1.38 + 0.07 * math.sin(a)), (0.045, 0.01, 0.022), (0, -math.degrees(a), 0), seg=6, rings=3)
    B(f.mat("#ffc629", "crumb"), "daisy", (0, 0.632, 1.38), (0.036, 0.022, 0.036), seg=9)

    def fire(t, n, L=1.0):
        d = {"flame": {"s": (1 + 0.08 * sin(t, n), L * (1 + 0.16 * sin(t, n * 2 - 1)), 1 + 0.08 * sin(t, n))}, "flame2": {"s": (1, 0.85 + 0.2 * sin(t, n, 0.3), 1), "r": (0, 40 * sin(t, max(1, n // 2)), 0)}}
        m = max(1, round(n / 5))
        for i in range(3): u = (t * m + i / 3) % 1; d[f"puff{i}"] = {"l": (0.05 * math.sin(i * 2), 0.35 * L + 0.65 * u * (0.6 + 0.4 * L), 0.07 * u), "s": max(0.02, math.sin(pi * min(1, u * 1.02)) ** 0.7 * (0.5 + 0.55 * u))}
        return d

    def idle(t):   # hovers and wobbles, waves, then a barrel roll for the photograph
        roll = curve(t, (0, 0), (0.6, 0), (0.64, -12), (0.78, 372), (0.83, 360), (1, 360)); fun = bump(t, 0.58, 0.86, 0.04); wave = bump(t, 0.16, 0.42, 0.05); side = 20 * wave; h = sin(t, 3)
        return {"root": {"l": (0, 0.03 * sin(t, 2), 0.05 * h + 0.12 * fun), "r": (-5 + 2 * sin(t, 2), roll + 3 * sin(t, 2, 0.2), 4 * sin(t, 1))}, "rider": {"r": (3 * h - 8 * fun, -3 * sin(t, 2, 0.2), -6 * wave)}, "head": {"r": (4 - 8 * fun + 2 * h, 6 * wave * sin(t, 8), 10 * sin(t, 1) * (1 - fun) - side * 0.6)}, "hat1": {"r": (5 * sin(t, 3, -0.1), 0, 6 * sin(t, 2))}, "hat2": {"r": (12 * sin(t, 3, -0.2), 0, 14 * sin(t, 2, -0.15))}, "beard": {"r": (8 * sin(t, 3, -0.15) + 24 * fun, 0, 8 * sin(t, 2, -0.1))}, "daisy": {"r": (8 * sin(t, 3, -0.1) + 10 * fun, 10 * sin(t, 2, -0.1), 0)}, "bar": {"r": (0, 0, 5 * sin(t, 1))},
                "armL": {"r": (0, 0, 0)}, "armR": {"r": (-88 * wave, (-22 + 20 * sin(t, 12)) * wave, 0)}, "legL": {"r": (5 * h, 14 * fun, 0)}, "legR": {"r": (-5 * h, -14 * fun, 0)}, **f.shut(blink(t, 0.05, 0.12, 0.5, 0.93)), **fire(t, 25, 0.75 + 0.6 * fun)}
    fly = lambda lean, L, amp, n: lambda t: {"root": {"l": (0, 0, 0.04 * sin(t)), "r": (lean, amp * sin(t, 1, 0.25), 0.5 * amp * sin(t))}, "rider": {"r": (18 + 3 * sin(t, 2), -amp * 0.6 * sin(t, 1, 0.25), 0)}, "head": {"r": (-18 - lean, 0, 0)}, "hat1": {"r": (-16 - 6 * L + 5 * sin(t, 2), 0, 5 * sin(t))}, "hat2": {"r": (-10 + 12 * sin(t, 2, -0.15), 0, 14 * sin(t, 1, -0.1))}, "beard": {"r": (22 * L + 9 * sin(t, 2, -0.1), 0, 9 * sin(t))}, "armL": {"r": (-16, 0, 0)}, "armR": {"r": (-16, 0, 0)}, "daisy": {"r": (-24 * L + 8 * sin(t, 2), 0, 0)}, "legL": {"r": (9 + 3 * sin(t, 2), 0, 0)}, "legR": {"r": (9 - 3 * sin(t, 2), 0, 0)}, **fire(t, n, L)}
    f.clip("Idle", 6.0, idle); f.clip("Walk", 0.8, fly(4, 1.25, 7, 4)); f.clip("Run", 0.6, fly(8, 1.7, 11, 3))
    f.poses = [(0, 6, "Idle", 0.0), (-38, 12, "Idle", 0.3), (38, 10, "Idle", 0.69), (90, 6, "Walk", 0.25), (90, 6, "Run", 0.1), (150, 18, "Run", 0.6), (-25, 8, "Idle", 0.05, 2, 0.68), (-60, 10, "Idle", 0.9), (180, 14, "Idle", 0)]
    return f


MODELS = {k: globals()[k] for k in ("possum", "sharkini", "bananito", "frigo", "toastito", "croissanto", "gnomo") if k in globals()}
SIZES = {}
if __name__ == "__main__":
    a = [x for x in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []) if x not in ("--quick", "--count")]
    shots, outdir = None, ASSETS
    if "--shots" in a: i = a.index("--shots"); shots = os.path.abspath(a[i + 1]); del a[i:i + 2]
    for n in a or list(MODELS): MODELS[n]().finish(outdir, SIZES.get(n, 1024), shots, 16 if QUICK else 64)
