"""THE goose (2027-01-02, the user: "he is central to the app, so he needs a more detailed design"): theme/assets/mon-goose.glb.
He is the Furious goose, Honkzilla, a member of the cast (cft-story.js) and the live giant on the landing page (cft-honk.js).

    python -I tools/slots.py blender tools/figment_goose.py -- [--shots DIR] [--out DIR] [--quick]

Same kit as tools/figments_old1.py (its Fig). New here: every feather knows where its edge and its tip are (the point attribute FU =
across -1..1, along 0..1), so shaft, barbs, pale rims and the shade under the row above are painted exactly; the neck's furrows are cut
into the skin; one skin from tail to forehead.
Clips: Idle Walk Run Punch HitReact Death, and Honk (played when he honks: W.animateMonster, userData.act 'honk').
Names other files use: n1 > head > beak, wingL, wingR (cft-honk.js moves these itself: `head` must stay a child of `n1`; n2 and n3, the middle
of the neck, are its brothers and are placed between the two).
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bmesh  # noqa: E402
import bpy  # noqa: E402
import figment_kit as K  # noqa: E402
import figments_old1 as O  # noqa: E402
from figments_old1 import LR, R, STRIKE, FLINCH, add, blinks, cos, curve, hold, lerps, sin, smooth, spline, up  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

V = Vector
clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))


def _fu(N, link): a = N("ShaderNodeAttribute"); a.attribute_name = "FU"; s = N("ShaderNodeSeparateXYZ"); link(a.outputs["Vector"], s.inputs[0]); return s.outputs


def _step(mt, x, a, b): u = mt("DIVIDE", mt("SUBTRACT", x, a), b - a, clampit=True); return mt("MULTIPLY", mt("MULTIPLY", u, u), mt("SUBTRACT", 3.0, mt("MULTIPLY", u, 2.0)))


def _quill(dark, rim, barb=0.10, edge=(0.66, 0.96)):
    """a feather: in the shade where the row above lies on it, a pale rim, a shaft, fine barbs"""
    def fn(N, link, P, noise, mt, mix, out, col):
        x, u, _ = _fu(N, link); v = mt("ABSOLUTE", x); e = mt("MAXIMUM", _step(mt, v, *edge), _step(mt, u, 0.86, 0.98)); b = mt("SINE", mt("MULTIPLY", mt("SUBTRACT", mt("MULTIPLY", u, 2.4), v), 46.0))
        out = mix(mt("MULTIPLY", mt("SUBTRACT", 1.0, _step(mt, u, 0.05, 0.72)), dark), out, K.lin("#6f6a86")); out = mix(mt("MULTIPLY", mt("MULTIPLY_ADD", b, 0.5, 0.5), barb), out, tuple(q * 0.35 for q in col[:3]) + (1,))
        out = mix(mt("MULTIPLY", e, rim), out, K.lin("#eae3d4")); sh = mt("SUBTRACT", 1.0, _step(mt, v, 0.03, 0.10)); out = mix(mt("MULTIPLY", sh, 0.4), out, K.lin("#fff8e6"))
        return mt("ADD", mt("ADD", mt("MULTIPLY", b, 0.25), sh), mt("MULTIPLY", noise(40, 4), 0.3)), out
    return fn


def _skin(N, link, P, noise, mt, mix, out, col):   # the down on him: soft little locks, and the furrows of the neck (FU x = how deep)
    g, _, _ = _fu(N, link); s = N("ShaderNodeVectorMath"); s.operation = "MULTIPLY"; link(P, s.inputs[0]); s.inputs[1].default_value = (1, 1, 0.5)
    n = N("ShaderNodeTexVoronoi"); n.inputs["Scale"].default_value = 15; n.inputs["Randomness"].default_value = 0.7; link(s.outputs[0], n.inputs["Vector"]); d = n.outputs["Distance"]
    out = mix(mt("MULTIPLY", mt("SUBTRACT", mt("MULTIPLY", d, 1.7), 0.5, clampit=True), 0.22), out, K.lin("#8d88a0")); out = mix(mt("MULTIPLY", _step(mt, g, 0.25, 1.0), 0.62), out, K.lin("#8a8297"))
    return mt("SUBTRACT", noise(34, 5, 0.7, 1.2), mt("MULTIPLY", d, 0.7)), out


def _scales(N, link, P, noise, mt, mix, out, col):   # the skin of his legs
    n = N("ShaderNodeTexVoronoi"); n.feature = "DISTANCE_TO_EDGE"; n.inputs["Scale"].default_value = 44; link(P, n.inputs["Vector"]); d = mt("MULTIPLY", n.outputs["Distance"], 5.0, clampit=True)
    return d, mix(mt("MULTIPLY", mt("SUBTRACT", 1.0, d), 0.5), out, K.lin("#a8400c"))


def _bandana(N, link, P, noise, mt, mix, out, col):   # FU: across, down the cloth; z = 1 where it is printed
    x, u, w = _fu(N, link); v = mt("ABSOLUTE", x); band = lambda a, b: mt("MULTIPLY", mt("MULTIPLY", _step(mt, v, a, a + 0.02), mt("SUBTRACT", 1.0, _step(mt, v, b, b + 0.02))), w)
    out = mix(mt("MULTIPLY", mt("MAXIMUM", band(0.68, 0.80), band(0.87, 0.93)), 0.95), out, K.lin("#ffeecb"))
    a = N("ShaderNodeTexWave"); a.inputs["Scale"].default_value = 40; link(P, a.inputs["Vector"]); return mt("ADD", a.outputs["Fac"], noise(20, 3)), out


K.EXTRA.update(quill=_quill(0.62, 0.50), soft=_quill(0.50, 0.42, 0.07, (0.55, 1.0)), prim=_quill(0.45, 0.5, 0.25, (0.80, 1.0)), gskin=_skin, scaly=_scales, bandana=_bandana)
K.KINDS.update(quill=(0.78, 0.0, "quill", 0.5, 0), soft=(0.82, 0.0, "soft", 0.4, 0), prim=(0.7, 0.0, "prim", 0.5, 0), gskin=(0.85, 0.0, "gskin", 0.45, 0), scaly=(0.48, 0.0, "scaly", 0.5, 0), bandana=(0.85, 0.0, "bandana", 0.25, 0), bill=(0.3, 0.0, "skin", 0.10, 0))

# ---- the neck: its line, its thickness, its joints
NECK = [V(p) for p in spline([(0, -0.19, 0.86), (0, -0.325, 1.03), (0, -0.365, 1.18), (0, -0.305, 1.33), (0, -0.285, 1.46), (0, -0.37, 1.575)], 60)]
THICK = [0.245, 0.172, 0.126, 0.108, 0.113, 0.13]
J = {"n1": V((0, -0.245, 0.91)), "n2": V((0, -0.362, 1.14)), "n3": V((0, -0.318, 1.31)), "head": V((0, -0.285, 1.45))}
LEN = [0.0]
for _a, _b in zip(NECK, NECK[1:]): LEN.append(LEN[-1] + (_b - _a).length)


def along(p):
    i = min(range(len(NECK)), key=lambda k: (NECK[k] - p).length_squared); return LEN[i]


CUTS = [along(J[n]) for n in ("n1", "n2", "n3", "head")]


def weights(p):
    """who moves this bit of skin: the body, the four bones of the neck, the tail"""
    s = along(p); c = [1.0] + [smooth((s - k + 0.075) / 0.15) for k in CUTS] + [0.0]; w = {n: c[i] - c[i + 1] for i, n in enumerate(("body", "n1", "n2", "n3", "head"))}
    t = smooth((p.y - 0.46) / 0.2) * w["body"]; w["body"] -= t; w["tail"] = t; return {k: x for k, x in w.items() if x > 0.02}


def furrow(p):
    """0..1: how deep in a furrow of the neck; they run down and forward on both sides"""
    m = smooth((p.z - 1.03) / 0.08) * smooth((1.45 - p.z) / 0.07)
    if m <= 0: return 0.0
    yc = min(NECK, key=lambda q: abs(q.z - p.z)).y; a = abs(math.atan2(p.x, -(p.y - yc))); q = 0.5 + 0.5 * math.cos(2 * math.pi * (a / math.pi * 5.5 - p.z * 7.5)); return m * q ** 2.2


class Goose(O.Fig):
    webp, reach, aofill = 27, 0.26, 0.5
    loose = ("wing", "hand", "sec", "leg", "shin", "foot", "knot", "medal", "bagel", "tail")
    VIEWS = ((-26, 8, "Idle", 0.0, 1, None), (0, 6, "Idle", 0.66, 1, None), (90, 6, "Idle", 0.0, 1, None), (180, 14, "Idle", 0.0, 1, None), (30, 10, "Walk", 0.2, 1, None), (-40, 8, "Run", 0.3, 1, None), (-14, 6, "Punch", 0.44, 1, None), (60, 6, "Punch", 0.63, 1, None),
             (-24, 2, "Idle", 0.0, 0.36, 0.83), (0, 0, "Honk", 0.45, 1, None), (70, 0, "Idle", 0.0, 0.36, 0.83), (-10, 8, "Idle", 0.0, 0.45, 0.45), (20, 8, "HitReact", 0.15, 1, None), (30, 20, "Death", 0.95, 1, None), (-90, 4, "Walk", 0.7, 1, None), (200, 10, "Punch", 0.44, 1, None))

    def _shots(self, o, rig, folder):   # a big sheet, sixteen views
        import numpy as np
        import figments_old2 as O2
        f2 = type("S", (), {})(); f2.VIEWS = [(a, e, c, t, z, at and "face") for a, e, c, t, z, at in self.VIEWS]; f2.h, f2.name, f2.pose = self.h, self.name, self.pose; f2.face = 0.86; O2.Fig._shots(f2, o, rig, folder)

    def fu(self, o, fn):
        a = o.data.attributes.get("FU") or o.data.attributes.new("FU", "FLOAT_VECTOR", "POINT")
        for v, d in zip(o.data.vertices, a.data): d.vector = fn(v.co)
        return o

    def grid(self, mat, bone, rows, uv, closed_back=0.0):
        """a skin through rows of points that knows its own across and along; closed_back > 0: a second face behind it, that deep in the middle"""
        bm = bmesh.new(); la = bm.verts.layers.float_vector.new("FU"); n = len(rows[0]); Vs = []; fs = []
        for r, q in zip(rows, uv): Vs.append([bm.verts.new(p) for p in r]); [v.__setitem__(la, V(x)) for v, x in zip(Vs[-1], q)]
        for a, b in zip(Vs, Vs[1:]):
            for i in range(n - 1): fs.append(bm.faces.new([a[i], a[i + 1], b[i + 1], b[i]]))
        bm.normal_update(); return bm, Vs, la, fs

    def quill(self, mat, bone, a, b, w, out, camber=0.10, two=False, n=4, curl=0.0):
        """one feather from a to b, w wide, its face towards out. two = it has a back as well. bone = a name or {name: weight}"""
        a, b, D = V(a), V(b), V(out); d = (b - a).normalized(); D = (D - d * D.dot(d)).normalized(); X = d.cross(D); L = (b - a).length
        U, W = ([0, 0.3, 0.68, 0.9, 1.0], [0.62, 0.96, 1.0, 0.66, 0.16]) if n == 4 else ([0, 0.45, 0.80, 1.0], [0.80, 1.0, 0.82, 0.30])
        P = lambda u, k, v, q: a + d * L * u + X * v * w * k / 2 + D * (q * camber * w * (1 - v * v) + curl * L * u * u)
        rows = [[P(u, k, v, 1) for v in (-1, 0, 1)] for u, k in zip(U, W)]; bm, Vs, la, fs = self.grid(mat, bone, rows, [[(v, u, 1) for v in (-1, 0, 1)] for u in U])
        if sum(f.normal.dot(D) for f in fs) < 0: bmesh.ops.reverse_faces(bm, faces=fs)
        if two:
            back = []
            for (u, k), r in zip(zip(U, W), Vs): m = bm.verts.new(P(u, k, 0, 1) - D * max(0.006, 0.05 * w)); m[la] = V((0, u, 1)); back.append([r[0], m, r[2]])
            fb = [bm.faces.new([r[i], r[i + 1], s[i + 1], s[i]]) for r, s in zip(back, back[1:]) for i in (0, 1)]; bm.normal_update()
            if sum(f.normal.dot(D) for f in fb) > 0: bmesh.ops.reverse_faces(bm, faces=fb)
        o = self._new(bm, mat, bone if isinstance(bone, str) else next(iter(bone))); self.flat(o, lambda u: w * W[min(range(len(U)), key=lambda i: abs(U[i] - u))], L, len(fs))
        if not isinstance(bone, str): self.give(o, lambda p: bone)
        return o

    def give(self, o, fn):   # weights from a function of the place
        o.vertex_groups.clear(); G = {}
        for v in o.data.vertices:
            w = fn(v.co); t = sum(w.values())
            for k, x in w.items():
                if x > 0.01: (G.get(k) or G.setdefault(k, o.vertex_groups.new(name=k))).add([v.index], x / t, "REPLACE")
        return o

    def melt(self, mat, objs, voxel, soft, tris):
        """fuse, with the furrows cut in while the skin is still fine"""
        for o in objs: self.parts.remove(o); o.select_set(False)
        for o in bpy.context.view_layer.objects: o.select_set(False)
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = objs[0]
        m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel; m = o.modifiers.new("s", "SMOOTH"); m.factor = 0.5; m.iterations = soft
        ev = lambda: bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me = ev(); o.modifiers.clear(); o.data = me
        nn = [v.normal.copy() for v in me.vertices]
        for v, n in zip(me.vertices, nn):
            q = furrow(v.co)
            if q: v.co -= n * q * 0.0135
        me.update(); m = o.modifiers.new("c", "DECIMATE"); m.ratio = min(1, tris / (len(me.polygons) * 2)); bpy.context.view_layer.update(); o = self._add(o, mat, "body"); o.pop("cut", None); self.give(o, weights); return self.fu(o, lambda p: (furrow(p), 0, 0))

    # ---- the picture is cut by hand: a feather, a roll, an eye is one piece each (smart project made 2,000 crumbs of him)
    def uv(self, o, fn):   # fn(face, vertex) -> metres
        la = (o.data.uv_layers.active or o.data.uv_layers.new(name="UVMap")).data
        for q in o.data.polygons:
            for l in q.loop_indices: la[l].uv = fn(q.index, o.data.loops[l].vertex_index)
        o["cut"] = 1; return o

    def strip(self, o, n, m, closed=False, polar=False):
        """a skin of n rows of m points, unrolled; polar = from its first row outwards, like a flower"""
        P = [v.co.copy() for v in o.data.vertices]; row = lambda i: [P[(i % n) * m + j] for j in range(m)]; C = []; W = []
        for i in range(n): r = row(i); C.append(sum(r, V()) / m); W.append(sum((r[j] - r[j - 1]).length for j in range(m)))
        H = [0.0]
        for i in range(n): a, b = row(i), row(i + 1); H.append(H[-1] + sum((x - y).length for x, y in zip(a, b)) / m)
        w = lambda i: max(W[i % n], max(W) * 0.25)

        def at(f, v):
            i, j = divmod(f, m)
            if i >= n - (0 if closed else 1): c = C[v // m]; d = P[v] - c; k = v % m; q = W[v // m] / (2 * math.pi); t = 2 * math.pi * k / m; return (5 + i + math.cos(t) * q, math.sin(t) * q)   # the lids
            a = i if v // m == i else i + 1; b = j if v % m == j else j + 1
            if polar: t = 2 * math.pi * b / m; q = H[a] + W[0] / (2 * math.pi); return (math.cos(t) * q, math.sin(t) * q)
            return ((b / m - 0.5) * w(a), H[a])
        return self.uv(o, at)

    def tube(self, mat, bone, pts, rad, seg=8, flat=1.0): return self.strip(super().tube(mat, bone, pts, rad, seg, flat), len(pts), seg)
    def ring(self, mat, bone, loc, big, r, rot=(0, 0, 0), seg=20, n=6, *a): return self.strip(super().ring(mat, bone, loc, big, r, rot, seg, n, *a), seg, n, True)
    def sweep(self, mats, bone, rows, caps=(True, True), closed=False, inside=False): return self.strip(super().sweep(mats, bone, rows, caps, closed, inside), len(rows), len(rows[0]), closed, str(bone).startswith("eye"))

    def fuse(self, *a, **k):
        o = super().fuse(*a, **k); o.pop("cut", None); return o

    def flat(self, o, width, length, front):   # a cloth or a feather: FU is the cut already; the back is a second piece
        F = [d.vector.copy() for d in o.data.attributes["FU"].data]; return self.uv(o, lambda f, v: (F[v].x * width(F[v].y) / 2 + (9 if f >= front else 0), F[v].y * length))

    def _join(self):
        for o in self.parts:
            if o.get("cut"): continue
            for x in bpy.context.view_layer.objects: x.select_set(False)
            o.select_set(True); bpy.context.view_layer.objects.active = o
            if not o.data.uv_layers.active: o.data.uv_layers.new(name="UVMap")
            bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=R(66), island_margin=0.001); bpy.ops.object.mode_set(mode="OBJECT")
        o = super()._join(); self.spread(o, 1); return o

    def spread(self, o, k):   # while the shadows are baked the wings are a hand's width off him, or his flanks go black under them
        G = {g.index: (-1 if g.name[-1] == "L" else 1) for g in o.vertex_groups if g.name[:-1] in ("wing", "hand", "sec")}
        for v in o.data.vertices:
            s = next((G[g.group] for g in v.groups if g.group in G and g.weight > 0.02), 0); v.co.x += s * 0.07 * k

    def _rig(self, o): self.spread(o, -1); return super()._rig(o)

    def _unwrap(self, o):   # all to one scale, then the face gets more of the picture than its size
        big = {}
        for i, m in enumerate(o.data.materials): n = m.name if m else ""; big[i] = 2.3 if "-eye-" in n and "#2b2030" not in n else 1.5 if any(k in n for k in ("-bill-", "tooth", "brow", "one")) else 1.2 if any(k in n for k in ("cloth", "cap", "rib", "bagel")) else 0.8 if any(k in n for k in ("leg", "claw")) else 1.0
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT"); uv = o.data.uv_layers.active.data
        for q in o.data.polygons:
            for i in q.loop_indices: uv[i].uv = uv[i].uv * big[q.material_index]
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(margin=0.0025, rotate=True, shape_method="CONCAVE"); bpy.ops.object.mode_set(mode="OBJECT")


def goose():
    f = Goose("goose", 1.78); f.dirt = 0.10; B = f.ball
    b = f.bone; b("root", (0, 0.05, 0.42), (0, 0.05, 0.6)); b("body", (0, 0.05, 0.45), (0, 0.05, 0.8), "root"); b("n1", J["n1"], J["n2"], "body"); b("n2", J["n2"], J["n3"], "n1"); b("n3", J["n3"], J["head"], "n1"); b("head", J["head"], (0, -0.4, 1.6), "n1")
    b("beak", (0, -0.49, 1.495), (0, -0.8, 1.47), "head"); b("tongue", (0, -0.55, 1.485), (0, -0.78, 1.49), "beak"); b("crest", (0, -0.37, 1.70), (0, -0.34, 1.82), "head"); b("tail", (0, 0.52, 0.76), (0, 0.9, 0.86), "body")

    # ---- one skin from tail to forehead
    wh = f.mat("#cac5bb", "gskin", tag="body"); f.grad(wh, "#8f8ca3", (0, 0, 0.62), (0, 0, 0.36), 0.8); f.spot(wh, "#d2bd98", (0, -0.40, 0.80), (0.34, 0.24, 0.30), 0.9, 0.6); f.grad(wh, "#aaa7b6", (0, 0.1, 0.8), (0, 0.62, 0.8), 0.6); f.grad(wh, "#b3aeb8", (0, 0, 1.28), (0, 0, 1.04), 0.6); f.spot(wh, "#d6ba96", (0, -0.52, 1.545), (0.17, 0.10, 0.09), 0.8, 0.65)
    P = [B(wh, "body", (0, 0.13, 0.68), (0.35, 0.45, 0.315), seg=26), B(wh, "body", (0, 0.07, 0.575), (0.345, 0.39, 0.235), seg=26), B(wh, "body", (0, -0.17, 0.79), (0.300, 0.280, 0.28), seg=24), B(wh, "body", (0, -0.14, 0.64), (0.300, 0.290, 0.25), seg=24), B(wh, "body", (0, 0.48, 0.75), (0.205, 0.26, 0.165), (18, 0, 0), 20), f.curl(wh, "body", [NECK[i] for i in (0, 12, 24, 36, 48, 59)], THICK, 20, 20),
         B(wh, "head", (0, -0.41, 1.585), (0.15, 0.185, 0.145), seg=22)]
    for s in (-1, 1): P += [B(wh, "head", (s * 0.072, -0.455, 1.53), (0.088, 0.105, 0.082), seg=14), B(wh, "head", (s * 0.07, -0.49, 1.665), (0.075, 0.075, 0.05), (0, s * 14, 0), 12), B(wh, "body", (s * 0.155, 0.075, 0.41), (0.120, 0.14, 0.12), seg=16)]
    for s in (-1, 1):   # feather bloomers, ruffled cheeks
        for i in range(8): a = R(45 * i); p = V((s * 0.155 + math.sin(a) * 0.075, 0.08 + math.cos(a) * 0.09, 0.345)); P.append(f.tuft(wh, "body", p, p + V((math.sin(a) * 0.035, math.cos(a) * 0.045, -0.085 - 0.03 * (i % 2))), 0.056, 0.7, (0, 0, 0), 6))
        for i in range(3): P.append(f.tuft(wh, "head", (s * 0.10, -0.38 + 0.03 * i, 1.525 - 0.02 * i), (s * 0.168, -0.30 + 0.035 * i, 1.478 - 0.022 * i), 0.050, 0.6, (0, 0, 0), 6))
    for i in range(7): a = R(-60 + 20 * i); p = V((math.sin(a) * 0.17, 0.36 + math.cos(a) * 0.14, 0.58)); P.append(f.tuft(wh, "body", p, p + V((math.sin(a) * 0.05, 0.10, -0.06)), 0.06, 0.6, (0, 0, 0), 6))
    skin = f.melt(wh, P, 0.0135, 4, 3150)
    for s, n in LR: b("leg" + n, (s * 0.15, 0.08, 0.40), (s * 0.155, 0.13, 0.235), "root"); f.pull([skin], "leg" + n, (s * 0.155, 0.08, 0.34), (0.17, 0.19, 0.16), 0.7)
    bm = bmesh.new(); bm.from_mesh(skin.data); from_ = O.BVHTree.FromBMesh(bm); bm.free()

    def on(at, d):   # the skin seen from `at` along d
        h = from_.ray_cast(V(at), V(d).normalized()); h = h if h[0] else from_.find_nearest(V(at)); return h[0], h[1]
    # small feathers lying on him: the breast, the flanks, the back
    sm = [f.mat(c, "soft", tag="small") for c in ("#ccc5ba", "#bcb6ae", "#d2cabb")]; rn = random.Random(4)
    half = lambda z: 80 * (1 - clamp((0.955 - z) / 0.38) ** 1.09) ** 0.85   # the neckerchief lies there

    def shell(at, d, flow, l, w, m, lift=0.010):
        p, n = on(at, d); t = V(flow) + V((rn.uniform(-0.14, 0.14), rn.uniform(-0.1, 0.1), 0)); t = (t - n * t.dot(n)).normalized(); l *= rn.uniform(0.92, 1.12); q, n2 = on(p + t * l + n * 0.15, -n)
        if (q - p).length > 1.7 * l or max(p.z, q.z) > 1.06: return   # (behind his head: no)
        f.quill(m, weights((p + q) / 2), p - n * 0.004, q + n2 * lift, w * rn.uniform(0.9, 1.1), n + n2, 0.10, n=3)
    for r0, z in enumerate((0.94, 0.855, 0.77, 0.685, 0.60, 0.515)):
        for i in range(-7, 8):
            a = (i + 0.5 * (r0 % 2)) * 15.0
            if abs(a) < half(z - 0.06) - 4 or abs(a) > (100 if r0 < 5 else 62): continue
            shell((math.sin(R(a)) * 1.2, -0.10 - math.cos(R(a)) * 1.2, z), (-math.sin(R(a)), math.cos(R(a)), 0), (0, 0.1, -1), 0.118, 0.140, sm[(i + r0 * 2) % 3])
    for r0, y in enumerate((0.44, 0.33, 0.22, 0.11, 0.0)):
        for i in range(-3, 4):
            x = (i + 0.5 * (r0 % 2)) * 0.085
            if abs(x) < 0.27: shell((x, y, 2), (0, 0, -1), (x * 0.5, 1, 0), 0.14, 0.12, sm[(i + r0) % 3])

    # ---- the face
    og = "#ea6a10"; bill = f.mat(og, "bill", tag="bill"); f.grad(bill, "#c8430a", (0, -0.64, 0), (0, -0.52, 0), 0.75); f.spot(bill, "#fb9a32", (0, -0.72, 1.56), (0.05, 0.16, 0.035), 0.9, 0.6); nail = f.mat("#f2c887", "bill", tag="nail")
    UP = [(-0.50, 0.108, 1.60, 1.480), (-0.56, 0.108, 1.596, 1.487), (-0.62, 0.101, 1.576, 1.499), (-0.69, 0.090, 1.553, 1.508), (-0.76, 0.084, 1.541, 1.508), (-0.82, 0.082, 1.531, 1.498), (-0.865, 0.070, 1.518, 1.486), (-0.895, 0.044, 1.503, 1.474), (-0.908, 0.012, 1.490, 1.472)]

    def up_ring(y, w, t, e): return [V((math.copysign(abs(math.cos(a)) ** 0.8, math.cos(a)) * w, y, e + (t - e) * math.sin(a) ** 0.85)) for a in [math.pi * i / 10 for i in range(11)]] + [V((w * k, y, e + 0.012)) for k in (-0.82, -0.3, 0.3, 0.82)]
    f.sweep(bill, "head", [up_ring(*r) for r in UP])
    DN = [(-0.50, 0.092, 1.484, 1.425), (-0.58, 0.089, 1.488, 1.436), (-0.66, 0.079, 1.494, 1.449), (-0.74, 0.071, 1.495, 1.456), (-0.81, 0.067, 1.487, 1.457), (-0.855, 0.052, 1.477, 1.455), (-0.878, 0.018, 1.468, 1.455)]
    f.sweep(bill, "beak", [[V((math.cos(a) * w, y, t + (lo - t) * math.sin(a) ** 0.8)) for a in [math.pi * i / 8 for i in range(9)]] + [V((-w * 0.7, y, t - 0.010)), V((0, y, t - 0.016)), V((w * 0.7, y, t - 0.010))] for y, w, t, lo in DN])
    B(nail, "head", (0, -0.886, 1.497), (0.034, 0.030, 0.022), (24, 0, 0), 12)
    bm_ = lambda rows, y, k: next(a[k] + (c[k] - a[k]) * (a[0] - y) / (a[0] - c[0]) for a, c in zip(rows, rows[1:]) if a[0] >= y >= c[0])
    tooth = f.mat("#fff4d2", "gloss", tag="tooth")
    for s in (-1, 1):   # yes, geese have these
        for i in range(10): y = -0.585 - 0.0272 * i; r0 = 0.0125 - 0.0004 * i; f.lathe(tooth, "head", [(r0, -0.004), (0, 0.031)], (s * bm_(UP, y, 1) * 0.935, y, bm_(UP, y, 3) + 0.002), (180, s * 8, 0), 5)
        for i in range(7): y = -0.60 - 0.032 * i; f.lathe(tooth, "beak", [(0.011, -0.005), (0, 0.023)], (s * bm_(DN, y, 1) * 0.84, y, bm_(DN, y, 2) - 0.002), (0, s * -6, 0), 4)
    B(f.mat("#5a1226", "wetdark"), "head", (0, -0.50, 1.487), (0.090, 0.13, 0.060), seg=14); f.sheet(f.mat("#8f2036", "wetdark"), "head", [[(x * bm_(UP, y, 1) * 0.84, y, bm_(UP, y, 3) + 0.006) for x in (-1, 0, 1)] for y in (-0.56, -0.68, -0.80, -0.87)], 0.006)
    tg = f.mat("#f0637e", "gloss", tag="tongue"); f.curl(tg, "tongue", [(0, -0.54, 1.478), (0, -0.64, 1.487), (0, -0.74, 1.492), (0, -0.815, 1.489)], [0.040, 0.046, 0.040, 0.010], 9, 10, 0.36)
    for s in (-1, 1):
        for i in range(6): f.lathe(tooth, "tongue", [(0.0065, 0), (0, 0.016)], (s * (0.041 - 0.0015 * i), -0.60 - 0.031 * i, 1.489), (0, s * 62, 0), 4)
        B(f.mat("#6b240c", "wetdark"), "head", (s * 0.050, -0.648, 1.5575), (0.011, 0.026, 0.0085), (10, s * 42, s * 6), 10)
        f.ring(bill, "head", (s * 0.050, -0.648, 1.557), 0.020, 0.0065, (10, s * 42, 0), 10, 4, (0.72, 1.5, 1))
    f.fuse(bill, "head", [B(bill, "head", (0, -0.575, 1.598), (0.062, 0.062, 0.050), (24, 0, 0), 16), B(bill, "head", (0, -0.55, 1.57), (0.085, 0.06, 0.05), seg=14)], 0.0115, 3, 280)   # the knob
    lid, rim_, brow = f.mat("#bdb6ae", "gskin", tag="lid"), f.mat("#ee5f0c", "bill", tag="rim"), f.mat("#332f42", "feather", tag="brow"); f.grad(brow, "#6d6880", (0, 0, 1.70), (0, 0, 1.80), 0.8)
    for s, n in LR:
        at = V((s * 0.104, -0.520, 1.618)); r = 0.080; f.eye2(n, "head", at, r, lid, "#2b9bf0", s * 27, -2, 0.42, 47, -52, -s * 20, white="#fffaf0", lash="#2b2030", seg=20)
        f.ring(rim_, "head", at + V((s * 0.006, -0.008, 0)), r * 0.985, 0.0155, (90, 0, s * 27), 20, 5)
        b("brow" + n, (s * 0.09, -0.57, 1.70), (s * 0.09, -0.57, 1.8), "head"); f.fuse(brow, "brow" + n, [f.curl(brow, "brow" + n, [(s * 0.022, -0.603, 1.648 + 0.006 * i), (s * 0.085, -0.606, 1.697 + 0.010 * i), (s * 0.155, -0.545, 1.738 + 0.014 * i), (s * (0.222 + 0.018 * i), -0.445 + 0.03 * i, 1.752 + 0.032 * i)], [0.018, 0.027, 0.021, 0.002], 9, 7) for i in (-1.5, -0.5, 0.5, 1.5)], 0.0088, 1, 250)
    f.hair(brow, "#1f1c2c", "#7d788f", (6, 2, 2), 30, 0.6)
    for x, y, l, bx in ((0.0, -0.43, 0.10, 0.02), (-0.022, -0.405, 0.14, -0.05), (0.022, -0.39, 0.155, 0.045), (-0.008, -0.365, 0.17, -0.015), (-0.030, -0.345, 0.115, -0.08), (0.032, -0.34, 0.125, 0.085)):   # he slept on it
        f.curl(wh, "crest", [(x, y, 1.700), (x + bx * 0.25, y + 0.002, 1.710 + l * 0.55), (x + bx * 0.7, y + 0.035, 1.710 + l), (x + bx * 1.2, y + 0.085, 1.700 + l * 0.9)], [0.022, 0.024, 0.016, 0.001], 6, 4, 0.7)

    # ---- the neckerchief: two rolls, a cloth with a printed hem over the breast, a knot at the side with two ends
    red = f.mat("#c5182a", "bandana", tag="cloth"); f.dots(red, "#ffeecb", 10, 0.27, 0.95, 0.04); f.spot(red, "#a3101f", (0, -0.3, 1.04), (0.3, 0.3, 0.05), 0.9, 0.5); roll = f.mat("#c5182a", "bandana", tag="roll"); f.bars(roll, "#8f0f1e", (3, 2, 16), 0.45, 0.5, 0.5, 0.5, 4)
    c0, M = V((0, -0.265, 0.965)), Euler((R(27), 0, 0)).to_matrix()

    def neckring(h, lift, wob=0.0, N=22):
        o = []
        for i in range(N): a = 2 * math.pi * i / N; d = M @ V((math.sin(a), -math.cos(a), 0)); p, n = on(c0 + M @ V((0, 0, h)) + d * 0.45, -d); o.append(p + d * (lift + wob * math.sin(5 * a + h * 40)) + M @ V((0, 0, wob * 1.6 * math.sin(3 * a + h * 50))))
        return o
    low = neckring(0.0, 0.020, 0.004); f.loop(roll, "n1", low, 0.043, 7); f.loop(roll, "n1", neckring(0.052, 0.018, 0.005), 0.033, 6); f.loop(roll, "n1", neckring(-0.045, 0.012, 0.004), 0.026, 5)
    rows, uv, NI, NJ = [], [], 12, 8
    for j in range(NJ + 1):
        k = j / NJ; r, q = [], []
        for i in range(NI + 1):
            v = i / NI * 2 - 1; a = v * 80 * (1 - k) ** 0.85 + v * 2; d = V((math.sin(R(a)), -math.cos(R(a)), 0)); z0 = 0.93 + 0.075 * (1 - math.cos(R(v * 80))); z = z0 + (0.575 - z0) * k ** 0.92 * (1 - 0.18 * abs(v)); p, n = on(V((0, -0.14, z)) + d * 1.2, -d)
            r.append(p + n * (0.034 + 0.016 * k + 0.012 * math.sin(v * 7.5 + 0.6) * (0.35 + k) * (1 - 0.5 * k)) + V((0, -0.012 * k * k, 0))); q.append((v, k, 1))
        rows.append(r); uv.append(q)
    bm, Vs, la, fs = f.grid(red, "body", rows, uv); bm.normal_update()
    if sum(x.normal.dot(V((0, -1, 0))) for x in fs) < 0: bmesh.ops.reverse_faces(bm, faces=fs)
    cloth = f._new(bm, red, "body"); f.flat(cloth, lambda u: 0.60 * (1 - u) ** 0.85 + 0.02, 0.44, 10 ** 6); f.give(cloth, lambda p: weights(on(p + V((0, -0.3, 0)), (0, 1, 0))[0]))
    ka = R(58); kd = M @ V((math.sin(ka), -math.cos(ka), 0)); kp = min(low, key=lambda p: (p - (c0 + kd * 0.2)).length) + kd * 0.045; side = M @ V((math.cos(ka), math.sin(ka), 0))
    f.fuse(roll, "n1", [B(roll, "n1", kp, (0.050, 0.046, 0.056), (20, 20, 58), 12), f.curl(roll, "n1", [kp - side * 0.06, kp + kd * 0.030 + V((0, 0, 0.01)), kp + side * 0.065], [0.030, 0.036, 0.030], 7, 8), B(roll, "n1", kp + V((0, 0, 0.036)), (0.04, 0.035, 0.03), seg=10)], 0.0105, 2, 240)
    for i, (dx, l) in enumerate(((0.10, 0.25), (-0.045, 0.22))):
        n = "knot%d" % (i + 1); b(n, kp, kp + V((0, 0, -0.1)), "n1"); sp_ = [V(p) for p in spline([kp + kd * 0.012, kp + kd * 0.055 + side * dx * 0.5 + V((0, 0, -l * 0.28)), kp + kd * 0.050 + side * dx * 0.95 + V((0, 0, -l * 0.68)), kp + kd * 0.085 + side * dx * 1.35 + V((0, 0, -l))], 8)]
        W = [0.016, 0.040, 0.056, 0.064, 0.068, 0.066, 0.052, 0.012]; ac = (side + V((0, 0, 0.35 * (1 if dx > 0 else -1)))).normalized(); rw = [[p + ac * W[j] * v + kd * 0.016 * math.sin(v * 3.2 + j * 0.9) for v in (-1, -0.5, 0, 0.5, 1)] for j, p in enumerate(sp_)]
        bm, Vs, la, fs = f.grid(red, n, rw, [[(v, j / 7, 1) for v in (-1, -0.5, 0, 0.5, 1)] for j in range(8)])
        if sum(x.normal.dot(kd) for x in fs) < 0: bmesh.ops.reverse_faces(bm, faces=fs)
        dup = bmesh.ops.duplicate(bm, geom=fs + list({v for x in fs for v in x.verts})); bmesh.ops.reverse_faces(bm, faces=[x for x in dup["geom"] if isinstance(x, bmesh.types.BMFace)]); [setattr(x, "co", x.co - kd * 0.006) for x in dup["geom"] if isinstance(x, bmesh.types.BMVert)]; f.flat(f._new(bm, red, n), lambda u: 2 * W[round(u * 7)], l * 1.1, len(fs))

    # ---- the medal he awarded himself: a bottle cap on a bit of ribbon. First prize, in everything
    a = R(-35); d = V((math.sin(a), -math.cos(a), 0)); mp, _ = on(V((0, -0.14, 0.775)) + d * 1.2, -d); _, mn = on(V((0, -0.14, 0.69)) + d * 1.2, -d); mn = (mn + V((0, 0, 0.10))).normalized(); mt_ = V((0, 0, 1)).cross(mn).normalized(); b("medal", mp + mn * 0.03, mp + mn * 0.03 + V((0, 0, 0.1)), "body"); dn = mn.cross(mt_).normalized(); dn = dn if dn.z < 0 else -dn
    for col, x0, x1 in (("#2457c9", -1, -0.34), ("#ffd23a", -0.34, 0.34), ("#2457c9", 0.34, 1)): f.sheet(f.mat(col, "cloth", tag="rib"), "medal", [[mp + mn * (0.034 + 0.010 * math.sin(k * 3.1)) + dn * (0.135 * k - 0.02) + mt_ * x * 0.040 * (1 - 0.28 * k) for x in (x0, x1)] for k in (0, 0.33, 0.66, 1)], 0.007)
    B(f.mat("#e9b93c", "goldy"), "medal", mp + mn * 0.042 - dn * 0.018, (0.045, 0.013, 0.013), (0, 0, math.degrees(a)), 10)
    cap = f.mat("#f2b632", "paint", 0, 0.35, tag="cap"); cm = Matrix((mt_, -dn, mn)).transposed(); cc = mp + mn * 0.038 + dn * 0.163; cr = 0.078   # fourteen flutes
    f.sweep(cap, "medal", [[cc + cm @ V((math.cos(q) * cr * rr * (1 + fl * math.cos(14 * q)), math.sin(q) * cr * rr * (1 + fl * math.cos(14 * q)), cr * z)) for q in [2 * math.pi * i / 28 for i in range(28)]] for rr, z, fl in ((1.03, 0, 0.08), (0.97, 0.22, 0.05), (0.84, 0.44, 0.0), (0.72, 0.47, 0.0), (0.69, 0.42, 0.0))])
    f.words(f.mat("#7c1420", "plastic", tag="one"), "medal", "1", cc + mn * cr * 0.45, 0.115, tuple(math.degrees(q) for q in cm.to_euler()), 0.005)

    # ---- wings: a fan round the wrist, folded. hand = the long ones, sec = the lower ones, wing = the lot
    cov, gre2, gre, sec, prim, prim2 = [f.mat(c, "quill", tag="w") for c in ("#cac3b7", "#b2aeb1", "#9b99a9")] + [f.mat("#858aa0", "quill", tag="sec"), f.mat("#535a74", "prim", tag="p"), f.mat("#434a63", "prim", tag="p")]
    for s, n in LR:
        w, h, e = "wing" + n, "hand" + n, "sec" + n; W0, C = V((s * 0.325, -0.09, 0.80)), V((s * 0.40, 0.07, 0.735)); b(w, W0, W0 + V((s * 0.3, 0, 0)), "body"); b(h, C, C + V((0, 0.3, 0)), w); b(e, C, C + V((0, 0.3, -0.1)), w)
        wm = f.mat("#c4beb4", "gskin", tag="wing"); f.fuse(wm, w, [B(wm, w, (s * 0.342, -0.020, 0.765), (0.044, 0.160, 0.145), (-12, 0, s * 10), 16), B(wm, w, (s * 0.345, 0.13, 0.735), (0.045, 0.22, 0.140), (-6, 0, s * -4), 16)], 0.0165, 3, 170)
        wx = lambda y, z: 0.436 - 0.285 * smooth((y + 0.0) / 0.92) - 0.55 * max(0, abs(z - 0.74) - 0.06) ** 1.4 - 0.55 * max(0.0, 0.02 - y) ** 1.6
        def row(m, k, y, z0, z1, p0, p1, l0, l1, wd, lift, two=False, rows=4, lag=0.0, who=None, **kw):
            """k feathers under each other: where they begin (from the wrist), which way they point (degrees up from straight back), how long"""
            for i in range(k):
                u = i / (k - 1); ph = R(p0 + (p1 - p0) * u); l = l0 + (l1 - l0) * u; g = V((0, C.y + y + lag * u, C.z + z0 + (z1 - z0) * u)); t = g + V((0, math.cos(ph) * l, math.sin(ph) * l)); put = lambda q, e: V((s * (wx(q.y, q.z) + e), q.y, q.z))
                f.quill(m[i % len(m)], (who or fold)(u), put(g, lift - 0.006), put(t, lift + 0.003 * (i % 2)), wd, (s, 0.30 if t.y > 0.45 else 0.06, 0.10), 0.10, two, rows, **kw)
        fold = lambda u: {h: clamp(1 - 2 * u), e: clamp(2 * u - 1), w: 1 - abs(2 * u - 1)}   # how the fan shares out: up, stays, down
        row((prim, prim2), 9, 0.08, 0.085, -0.045, 5, -7, 0.78, 0.56, 0.112, -0.008, True, who=lambda u: {h: 1 - 0.95 * u, w: 0.95 * u})
        row((sec,), 6, 0.06, 0.0, -0.125, -5, -17, 0.54, 0.38, 0.125, 0.004, True, lag=-0.03, who=lambda u: {w: 0.9 - 0.9 * u, e: 0.1 + 0.9 * u})
        row((gre,), 7, 0.05, 0.10, -0.145, 1, -20, 0.37, 0.27, 0.105, 0.018, lag=-0.03)
        row((gre2,), 7, -0.01, 0.125, -0.150, 1, -20, 0.27, 0.20, 0.100, 0.030, rows=3, lag=-0.03)
        row((cov,), 6, -0.05, 0.115, -0.135, 2, -18, 0.20, 0.16, 0.098, 0.042, rows=3, lag=-0.02)
        for r0, (y, k) in enumerate(((-0.055, 4), (-0.125, 4), (-0.19, 3))):   # the small ones over the shoulder
            for i in range(k): z = 0.880 - 0.072 * i - 0.03 * (r0 % 2) - 0.03 * (r0 == 2); x = lambda yy: s * (wx(yy, z) + 0.040 - 0.95 * max(0, 0.03 - yy) ** 1.5); f.quill(cov, w, (x(y) - s * 0.014, y, z + 0.018), (x(y + 0.098), y + 0.098, z - 0.060), 0.100, (s, -0.25 - 0.45 * r0, 0.1), 0.14, n=3)
        for i in range(6): u = i / 5; g = V((0, C.y - 0.17, C.z + 0.09 - 0.19 * u)); t = g + V((0, 0.50 - 0.06 * u, -0.12 * u)); f.quill(gre, fold(u), (s * (0.300), g.y, g.z), (s * (wx(t.y, t.z) - 0.045), t.y, t.z), 0.115, (-s, 0, 0), 0.06, n=3)   # the lining
    for i in (-4, -2, 0, 2, 4, -3, -1, 1, 3):   # the tail
        x = i / 4; f.quill(gre if i % 2 else sm[0], "tail", (x * 0.10, 0.58, 0.84 - 0.03 * abs(x)), (x * 0.40, 0.93 - 0.10 * abs(x), 1.085 - 0.13 * abs(x)), 0.155, (x * 0.45, -0.7, 1), 0.12, True, curl=0.05)
    for i in range(5): x = (i - 2) / 2; f.quill(sm[i % 3], "tail", (x * 0.10, 0.50, 0.90 - 0.03 * abs(x)), (x * 0.22, 0.72, 1.00 - 0.06 * abs(x)), 0.135, (x * 0.4, -0.3, 1), 0.14, n=3)
    for i in range(5): x = (i - 2) / 2; f.quill(sm[i % 3], "tail", (x * 0.09, 0.56, 0.69), (x * 0.24, 0.80, 0.89 - 0.03 * abs(x)), 0.145, (x * 0.3, 0.4, -1), 0.12, n=3)

    # ---- legs with scales, feet to stamp with, and somebody's bagel
    lg, web, claw = f.mat("#e3650f", "scaly", tag="leg"), f.mat("#f4892a", "scaly", tag="web"), f.mat("#4a2a1c", "gloss", tag="claw"); f.grad(web, "#d2520a", (0, 0, 0.0), (0, 0, 0.045), 0.6)
    for s, n in LR:
        L_, S_, F_ = "leg" + n, "shin" + n, "foot" + n; kn, an = V((s * 0.155, 0.125, 0.235)), V((s * 0.16, 0.055, 0.055)); b(S_, kn, an, L_); b(F_, an, an + V((0, -0.2, 0)), S_)
        f.curl(lg, L_, [(s * 0.15, 0.08, 0.40), (s * 0.153, 0.11, 0.31), kn], [0.060, 0.046, 0.040], 6, 10); B(lg, S_, kn, (0.044, 0.046, 0.044), seg=12); f.curl(lg, S_, [kn, kn.lerp(an, 0.5) + V((0, 0.004, 0)), an], [0.038, 0.031, 0.038], 7, 10)
        for i in range(3): q = kn.lerp(an, 0.25 + 0.22 * i); f.tube(lg, S_, [q + V((math.sin(R(x)) * 0.034, -math.cos(R(x)) * 0.035, 0.004)) for x in (-75, -25, 25, 75)], [0.005, 0.012, 0.012, 0.005], 4)
        t3 = []
        for k, (x, l) in enumerate(((-36, 0.265), (0, 0.315), (36, 0.265))):
            x = R(x + s * 9); d = V((math.sin(x), -math.cos(x), 0)); t3.append((d, l)); g = lambda q, z: an + d * l * q + V((0, 0, z - an.z)); f.tube(lg, F_, [g(0, 0.050), g(0.25, 0.052), g(0.42, 0.038), g(0.62, 0.043), g(0.80, 0.031), g(1.0, 0.028)], [0.036, 0.029, 0.023, 0.027, 0.019, 0.016], 6); f.tube(claw, F_, [g(0.96, 0.034), g(1.08, 0.032), g(1.17, 0.010)], [0.016, 0.012, 0.002], 6)
        cols = []
        for k in range(9):
            u = k / 4; i = min(1, int(u)); v = u - i; d = t3[i][0].lerp(t3[i + 1][0], v).normalized(); l = (t3[i][1] + (t3[i + 1][1] - t3[i][1]) * v) * (1 - 0.34 * math.sin(math.pi * v)); cols.append((d, l))
        f.sheet(web, F_, [[an + d * l * q + V((0, 0, 0.034 - 0.014 * q - an.z - 0.006 * (k % 4 == 2))) for k, (d, l) in enumerate(cols)] for q in (0.10, 0.45, 0.78, 0.96)], 0.012)
        f.tube(lg, F_, [an, an + V((s * -0.012, 0.055, -0.012)), an + V((s * -0.015, 0.095, -0.035))], [0.024, 0.018, 0.009], 7); f.tube(claw, F_, [an + V((s * -0.015, 0.088, -0.030)), an + V((s * -0.016, 0.120, -0.045))], [0.011, 0.002], 5)
    bg = V((-0.158, 0.080, 0.135)); dough = f.mat("#a8692f", "food", tag="bagel"); f.grad(dough, "#e6c183", bg + V((0, 0, 0.005)), bg + V((0, 0, -0.035)), 0.95); b("bagel", bg, bg + V((0, 0, 0.1)), "shinL"); rb = (-20, 14, 0); f.ring(dough, "bagel", bg, 0.080, 0.046, rb, 20, 8, (1, 1, 1), 0.92, lambda a: 0.003 * math.sin(4 * a)); m = f._m(bg, rb); ses = f.mat("#fff0c8", "food", tag="seed")
    for i in range(16): a, t = i * 2.4, R(25 + (i * 37) % 70); B(ses, "bagel", m @ V((math.cos(a) * (0.080 + 0.047 * math.cos(t)), math.sin(a) * (0.080 + 0.047 * math.cos(t)), 0.0435 * math.sin(t))), (0.0155, 0.0090, 0.0070), (0, 0, math.degrees(a) + 60 * (i % 3)), 4, 3)

    # ------------------------------------------------------------------------------------------------------------ how he moves
    E = lambda x=0, y=0, z=0: Euler((R(x), R(y), R(z))).to_matrix(); deg = lambda m: tuple(math.degrees(q) for q in m.to_euler()); Id = (0, 0, 0)

    def act(body=Id, bl=Id, neck=(0, 0, 0), turn=0.0, head=Id, st=1.0, puff=1.0, jaw=0.0, tongue=Id, wing=(0, 0, 0), flat=None, tail=Id, brow=0.0, crest=0.0, root=Id, rl=Id, kn=(0, 0), medal=Id, side=(0, 0), lidk=None):
        """neck = how far each of its three bones leans forward; head = where the bill points, seen from the street; wing = (open 0..1, raised, fanned 0..1)"""
        Bm = E(*body); N1 = E(neck[0], 0, turn * 0.45) @ E(0, side[0], 0); N2 = E(neck[1], 0, turn * 0.25) @ E(0, side[1], 0); N3 = E(neck[2], 0, 0); H = E(0, 0, head[2]) @ E(head[0], 0, 0) @ E(0, head[1], 0)
        o3 = (J["n2"] - J["n1"]) * st + N2 @ (J["n3"] - J["n2"]) * st; oh = o3 + N2 @ N3 @ (J["head"] - J["n3"]) * st; d = {"root": {"r": root, "l": rl}, "body": {"r": body, "l": bl, "s": puff}, "n1": {"r": deg(N1)}, "n2": {"r": deg(N2), "l": tuple((J["n2"] - J["n1"]) * (st - 1))}, "n3": {"r": deg(N2 @ N3), "l": tuple(o3 - (J["n3"] - J["n1"]))}, "head": {"r": deg((Bm @ N1).inverted() @ H), "l": tuple(oh - (J["head"] - J["n1"]))},
             "beak": {"r": (jaw, 0, 0)}, "tongue": {"r": tongue}, "tail": {"r": tail}, "crest": {"r": (crest, 0, 0)}, "browL": {"l": (0, 0, -brow)}, "browR": {"l": (0, 0, -brow)}, "medal": {"r": (min(1.5, medal[0]), medal[1], medal[2])}, "knot1": {"r": (kn[0], 0, kn[0] * 0.6)}, "knot2": {"r": (kn[1], 0, kn[1] * 0.5)}}
        for s, n in LR:
            op, ra, fa = wing[0], wing[1], wing[2]; lag = wing[3] if len(wing) > 3 else 0.0
            d["wing" + n] = {"r": deg(E(0, -s * ra, 0) @ E(0, 0, -s * 84 * op)), "l": (s * 0.035 * op, 0.0, 0.015 * op)}; d["hand" + n] = {"r": (44 * fa, 0, s * lag)}; d["sec" + n] = {"r": (-40 * fa, 0, s * lag * 0.7)}
        return d
    lk = lambda shut=0.0, x=0.0, z=0.0, wide=0.0: f.look(shut, x, z, wide=wide)

    def legs(t, a, lift, bend=1.25, turn=0.0):   # two legs; the feet stay level until they push off
        d = {}
        for n, p in (("L", 0), ("R", 0.5)): k = up(cos(t, 1, p)); th = a * sin(t, 1, p) - 16 * k; sh = a * bend * k + 3; d["leg" + n] = {"r": (th, 0, turn), "l": (0, 0, lift * k)}; d["shin" + n] = {"r": (sh, 0, 0)}; d["foot" + n] = {"r": (-(th + sh) + 30 * k - 16 * up(-cos(t, 1, p + 0.16)) * 0, 0, 0)}
        return d

    def idle(t):   # looks you over with one eye, then the other, comes closer and says what he thinks, and shakes it off
        g = curve(t, (0, 0), (0.04, 1), (0.20, 1), (0.235, -1), (0.42, -1), (0.47, 0)); y = curve(t, (0.49, 0), (0.56, 1), (0.74, 1), (0.81, 0)); sh = hold(t, 0.83, 0.95, 0.03); q = sin(t, 30); br = sin(t, 4); v = y * sin(t, 40); op = y * (20 + 9 * sin(t, 12)) + 5 * hold(t, 0.06, 0.12, 0.02) + 5 * hold(t, 0.28, 0.34, 0.02)
        st = up(math.sin(math.pi * (t - 0.60) / 0.045)) * (0.60 < t < 0.645) + up(math.sin(math.pi * (t - 0.67) / 0.045)) * (0.67 < t < 0.715)
        d = act(body=(1.2 * br + 9 * y, 3.2 * g + 5 * sh * q, 5 * g + 3 * sh * q), bl=(0.022 * g, -0.02 * y, 0.006 * br), neck=(-2 * br + 20 * y - 5 * abs(g), 3 * br + 12 * y, 4 * abs(g) - 2 * y), turn=46 * g, head=(2 + 7 * y + 3 * abs(g), 11 * g + 9 * sh * sin(t, 30, 0.15), 48 * g + 2.0 * v), st=1 + 0.05 * y, puff=(1 + 0.012 * br, 1 + 0.012 * br, 1 + 0.008 * br), jaw=op, tongue=(-10 * y + 6 * v, 0, 0), wing=(0.10 * y + 0.05 * sh * abs(q), 2 + 1.5 * br + 9 * y + 8 * sh * abs(q), 0.10 * y), tail=(4 * br - 10 * y, 0, 22 * sh * q + 3 * g), brow=0.010 * y + 0.003 * br, crest=-14 * y + 12 * sh * q, kn=(4 * br + 10 * sh * q, -4 * br + 12 * sh * q), medal=(2 * br, 0, 8 * sh * q), side=(-4 * g, 5 * g))
        return add(d, {"legR": {"r": (-32 * st, 0, 0), "l": (0, 0, 0.05 * st)}, "footR": {"r": (10 * st, 0, 0)}, "bagel": {"r": (4 * sh * q, 3 * sh * q, 0)}}, lk(max(blinks(t, 0.222, 0.445, 0.80, w=0.018), 0.55 * sh), 0, 9 * g, 5 * y))

    def walk(t):   # all of him goes from side to side; the head stays level, falls behind and catches up
        c, s1 = cos(t), sin(t); hb = (t * 2 + 0.1) % 1.0; h = curve(hb, (0, 1), (0.6, -1), (1, 1))
        return add(act(body=(3 + 2 * sin(t, 2), 11.5 * c, 7 * s1), bl=(0.040 * c, 0, 0.018 * abs(s1)), neck=(4 - 9 * h, -3 + 5 * h, 2), turn=0, head=(3 + 2.5 * h, -3 * c, -3 * s1), jaw=2 + 2 * up(h), wing=(0.02, 4 + 3 * abs(c), 0.03), tail=(5 * sin(t, 2), 0, -17 * s1), crest=12 * h, kn=(9 * sin(t, 2), 9 * sin(t, 2, 0.15)), medal=(6 * sin(t, 2, 0.1), 8 * c, 0), side=(-7 * c, -3 * c)), legs(t, 30, 0.055), {"bagel": {"r": (12 * sin(t, 1, 0.1), 8 * s1, 0), "l": (0, 0, 0.012 * up(sin(t)))}}, lk(0, 2))

    def run(t):   # head down, neck out like a spear, wings going, tongue flying
        fl = sin(t, 1, 0.1); return add(act(body=(15, 7 * cos(t), 4 * sin(t)), bl=(0.02 * cos(t), 0, 0.045 * abs(sin(t))), neck=(50 + 2 * sin(t, 2), 20, -4), head=(7 + 3 * sin(t, 2), 3 * sin(t), 0), st=1.10, jaw=27 + 6 * sin(t, 2), tongue=(-12 + 10 * sin(t, 2, 0.2), 0, 9 * sin(t)), wing=(0.92, 16 + 34 * fl, 0.85, 12 * cos(t, 1, 0.1)), tail=(-12 + 8 * sin(t, 2), 0, 9 * sin(t)), brow=0.008, crest=34 + 8 * sin(t, 2), kn=(30 + 14 * sin(t, 2), 34 + 14 * sin(t, 2, 0.2)), medal=(-22 + 10 * sin(t, 2), 0, 0)), legs(t, 46, 0.085), {"bagel": {"r": (20 * sin(t, 1, 0.1), 10 * sin(t), 0)}}, lk(0, 3, 0, 7))

    def punch(t):   # up he goes, twice as wide, neck drawn like a bow... and the bill arrives
        k = STRIKE(t); u, w = up(min(k, 1.05)), up(-k); jaw = curve(t, (0, 0), (0.25, 30), (0.5, 46), (0.585, 48), (0.635, 1), (0.72, 0), (0.80, 14), (1, 0)); sh = hold(t, 0.64, 0.84, 0.03) * sin(t, 16)
        return add(act(body=(-20 * u + 20 * w, 0, 0), bl=(0, 0.05 * u - 0.17 * w, 0.03 * u - 0.03 * w), neck=(-26 * u + 50 * w, 30 * u + 14 * w, 22 * u - 14 * w), head=(2 * u + 14 * w, 7 * sh, 8 * sh), st=1 - 0.03 * u + 0.15 * w, puff=1 + 0.05 * u, jaw=jaw, tongue=(-16 * u, 0, 0), wing=(1.0 * u + 0.72 * w, 30 * u - 4 * w + 5 * sin(t, 8) * u, 1.0 * u + 0.5 * w, -10 * u + 16 * w), tail=(-22 * u + 18 * w, 0, 8 * sh), brow=0.014 * u + 0.006 * w, crest=-24 * u + 34 * w, kn=(-18 * u + 34 * w, -14 * u + 30 * w), medal=(14 * u - 24 * w, 0, 0)), {"legL": {"r": (-8 * w, 0, 0)}, "legR": {"r": (10 * w, 0, 0)}, "footR": {"r": (-10 * w, 0, 0)}, "footL": {"r": (8 * w, 0, 0)}}, lk(0.9 * hold(t, 0.62, 0.72, 0.02), 0, 0, 10 * u))

    def honk(t):   # a breath, and then everything he has
        a = curve(t, (0, 0), (0.2, 1), (0.3, 0)); k = curve(t, (0.18, 0), (0.3, 1), (0.78, 1), (1, 0)); v = k * sin(t, 22)
        return add(act(body=(6 * a - 8 * k + 1.2 * v, 0, 0), bl=(0, 0.02 * k, -0.02 * a + 0.03 * k), neck=(10 * a + 6 * k, 14 * a - 12 * k, 10 * a - 2 * k), head=(12 * a + 3 * k + 1.5 * v, 3 * v, 0), st=1 - 0.05 * a + 0.13 * k, puff=1 + 0.07 * a + 0.02 * k, jaw=46 * k + 4 * v, tongue=(-18 * k + 9 * v, 0, 0), wing=(0.10 * a + 0.62 * k, 6 * a + 22 * k + 4 * v, 0.55 * k), tail=(-20 * k + 3 * v, 0, 5 * v), brow=0.012 * k, crest=-22 * k + 8 * v, kn=(14 * k + 8 * v, 14 * k - 8 * v), medal=(-8 * k, 0, 5 * v)), lk(0.62 * k))

    def hit(t):
        k = FLINCH(t); q = curve(t, (0, 0), (0.1, 1), (0.55, 1), (0.9, 0)); return add(act(body=(-15 * k, 5 * k, 9 * k), bl=(0, 0.05 * k, 0), neck=(-26 * k, -14 * k, 20 * k), turn=-16 * k, head=(-24 * k, 16 * k, -28 * k), puff=(1 + 0.07 * k, 1 + 0.07 * k, 1 - 0.09 * k), jaw=40 * q, tongue=(-24 * q, 0, 14 * k), wing=(0.55 * up(k) + 0.1 * q, 30 * up(k), 0.5 * up(k)), tail=(24 * k, 0, 0), brow=-0.016 * q, crest=-40 * k, kn=(-26 * k, -20 * k), medal=(-26 * abs(k), 0, 0)), {"legL": {"r": (-10 * k, 0, 0)}}, lk(curve(t, (0, 0), (0.08, 0), (0.16, 1), (0.6, 1), (0.85, 0)), 0, 0, 12 * up(k)))

    def die(t):   # over backwards, feet in the air, an actor to the end
        k = curve(t, (0, 0), (0.18, 0.1), (0.60, 1), (0.72, 0.9), (0.84, 1), (1, 1)); kick = sin(t, 5) * (1 - t) * k
        return add(act(root=(-88 * k, 0, 14 * k), rl=(0, 0.16 * k, 0), neck=(-30 * k, -16 * k, -4 * k), head=(-112 * k, 0, 24 * k), jaw=34 * k, tongue=(-34 * k, 0, 22 * k), wing=(0.95 * k, 4 * k, 0.8 * k), tail=(20 * k, 0, 0), brow=-0.014 * k, crest=-30 * k, kn=(-40 * k, -30 * k), medal=(-30 * k, 0, 0)), {"legL": {"r": (-34 * k + 18 * kick, 0, 0)}, "legR": {"r": (-20 * k - 18 * kick, 0, 0)}, "footL": {"r": (30 * k, 0, 0)}, "footR": {"r": (26 * k, 0, 0)}}, lk(smooth(k * 1.3)))
    f.six(idle, walk, run, punch, hit, die, (5.6, 0.93, 0.56)); f.clip("Honk", 0.93, honk); return f


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; arg = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    goose().finish(os.path.abspath(arg("--out", O.ASSETS)), 768 if "--quick" in a else int(arg("--size", 1024)), arg("--shots"), 16 if "--quick" in a else 200)
