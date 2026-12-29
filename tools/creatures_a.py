"""Animal neighbours, modelled in code (2026-12-28): squirrel, frog, capybara, crab, snail, duck, duckling, cow.
Players photograph them from close by. Written to theme/assets/mon-c-<id>.glb (clips Idle, Walk, Run).

    python -I tools/slots.py blender tools/creatures_a.py -- [ids...] [--shots DIR] [--out DIR]

Crit = tools/figment_kit.py plus what fur and feathers need: zones (soft-edged patches painted by place, so markings are as sharp
as the atlas), streaky fur, eyelids that blink, features laid on the surface by ray. --shots: a sheet of eight views of each.
"""
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Quaternion, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import figment_kit as K  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
R = math.radians
sin = lambda t, k=1, p=0.0: math.sin(2 * math.pi * (k * t + p))
cos = lambda t, k=1, p=0.0: math.cos(2 * math.pi * (k * t + p))
up = lambda x: max(0.0, x)


def curve(t, *ks):   # (time, value) keys, eased
    if t <= ks[0][0]: return ks[0][1]
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b: u = (t - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u)
    return ks[-1][1]


def blink(t, secs, *at):   # 0 open, 1 shut; at = seconds in the clip
    return max([up(1 - abs(t * secs - a) / 0.13) ** 0.5 for a in at] + [0])


def tw(t, secs, a, b, k=2):   # a flick: k wiggles between seconds a and b, dying out
    u = (t * secs - a) / (b - a)
    return math.sin(u * math.pi * 2 * k) * (1 - u) if 0 <= u <= 1 else 0.0


def merge(*ds):   # poses added together
    o = {}
    for d in ds:
        for b, v in d.items():
            q = o.setdefault(b, {})
            for k, x in v.items():
                if k == "s": q[k] = x
                else: q[k] = tuple(i + j for i, j in zip(q.get(k, (0, 0, 0)), x))
    return o


# kind: roughness, bump recipe, bump strength
KIND = {"fur": (0.86, "fur", 0.95), "short": (0.8, "fur", 0.3), "feather": (0.7, "feather", 0.55), "skin": (0.5, "skin", 0.3), "slick": (0.24, "skin", 0.22), "hen": (0.7, "feather", 0.55), "shell": (0.3, "shell", 0.3),
        "horn": (0.42, "horn", 0.3), "wet": (0.14, None, 0), "eye": (0.06, None, 0), "matte": (0.75, None, 0), "fruit": (0.4, "peel", 0.5), "metal": (0.3, "horn", 0.1)}


LIGHT = 0.78


class Crit(K.Fig):
    def __init__(self, name, height, tex=1.0, flow=(0, 0.85, -0.5), dirt=0.25):
        super().__init__("c-" + name, height)
        self.tex, self.flow, self.dirt, self.ex, self.lidax = tex, Vector(flow).normalized(), dirt, {}, {}

    def mat(self, color, kind="fur", glow=0.0, wear=None, zones=(), vary=1.0, flow=None):
        """zones, painted in order, each (colour, what, soft, wobble, strength):
        what = ("ball", centre, radii[, both sides]) | ("grad", direction, from, to) | ("under", from, to) | ("spots", size, share) | ("rings", direction, width, share)"""
        if color.startswith("#") is False: return color
        key = f"{color}-{kind}-{glow}-{len(self.mats) if zones else 0}-{vary}-{flow}"
        if key not in self.mats:
            m = bpy.data.materials.new(key); m.use_nodes = True
            self.mats[key] = (m, K.lin(color), kind, glow, wear); self.ex[key] = (zones, vary, Vector(flow or self.flow).normalized())
        return key

    def _folds(self, o, S=1024):
        """how many texels two faces of the unwrapped part o both claim (there one place shows the paint of another), and those faces"""
        n = len(o.data.polygons); uv = np.empty(n * 6, np.float32); o.data.uv_layers.active.data.foreach_get("uv", uv); T = uv.reshape(n, 3, 2) * S; own = np.full((S, S), -1, np.int32); hit, bad = set(), 0
        for i, (a, b, c) in enumerate(T):
            x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(D) < 1e-6: continue
            X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1, S)) + 0.5, np.arange(max(y0, 0), min(y1, S)) + 0.5); u = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / D; v = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / D
            m = (u > 0.02) & (v > 0.02) & (u + v < 0.98); w = own[max(y0, 0):min(y1, S), max(x0, 0):min(x1, S)]; k = w[m]; k = k[k >= 0]
            if len(k): hit.update(k.tolist()); hit.add(i); bad += len(k)
            w[m] = i
        return bad, hit

    def _unwrap(self):   # the kit has just unwrapped the lot; islands that fold over themselves are taken apart, the rest stay whole
        o = bpy.context.view_layer.objects.active; bpy.context.scene.tool_settings.use_uv_select_sync = True; n, F = self._folds(o); was = n
        for a in (48, 36, 26, 18):
            if n < 5: break
            bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.mode_set(mode="OBJECT")
            for i in F: o.data.polygons[i].select = True
            bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_linked(delimit={"UV"}); bpy.ops.uv.smart_project(angle_limit=R(a), island_margin=0.0035, scale_to_bounds=False)
            bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=0.0035, rotate=True); bpy.ops.object.mode_set(mode="OBJECT"); n, F = self._folds(o)
        print("FOLDS", self.name, was, "->", n)

    def _nodes(self, key):
        if not getattr(self, "flat", 0): self.flat = 1; self._unwrap()
        m, col, kind, glow, _ = self.mats[key]; zones, vary, flow = self.ex[key]
        rough, bump, bstr = KIND.get(kind, KIND["matte"]); S = self.tex
        nt = m.node_tree; nt.nodes.clear(); N, link = nt.nodes.new, nt.links.new
        P = N("ShaderNodeTexCoord").outputs["Object"]

        def put(sock, x):
            if isinstance(x, (int, float, tuple, Vector)): sock.default_value = tuple(x) if isinstance(x, Vector) else x
            else: link(x, sock)

        def mt(op, a, b=0.0, c=0.0, clampit=False):
            n = N("ShaderNodeMath"); n.operation = op; n.use_clamp = clampit
            for i, x in enumerate((a, b, c)): put(n.inputs[i], x)
            return n.outputs[0]

        def vm(op, a, b=(0, 0, 0), out=0):
            n = N("ShaderNodeVectorMath"); n.operation = op; put(n.inputs[0], a); put(n.inputs[1], b); return n.outputs[out]

        def noise(s, d=4, r=0.55, dist=0.0, vec=P, col_=False):
            n = N("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = s; n.inputs["Detail"].default_value = d; n.inputs["Roughness"].default_value = r; n.inputs["Distortion"].default_value = dist
            link(vec, n.inputs["Vector"]); return n.outputs["Color" if col_ else "Fac"]

        def vor(s, f="F1", vec=P, rnd=1.0):
            n = N("ShaderNodeTexVoronoi"); n.feature = f; n.inputs["Scale"].default_value = s; n.inputs["Randomness"].default_value = rnd; link(vec, n.inputs["Vector"]); return n.outputs["Distance"]

        def mix(f, a, b, mode="MIX"):
            n = N("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = mode; put(n.inputs[0], f); put(n.inputs[6], a); put(n.inputs[7], b); return n.outputs[2]

        def ramp(x, a, b):   # smoothstep from a (0) to b (1)
            n = N("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"; put(n.inputs[0], x); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]

        geo = N("ShaderNodeNewGeometry"); out, hgt, ro = col, None, rough
        # the coat's grain: a noise pulled out along the lie of the hair
        q = flow.rotation_difference(Vector((0, 1, 0))); rows = [q @ Vector(e) for e in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
        ax = [Vector((rows[0][i], rows[1][i], rows[2][i])) for i in range(3)]
        cx = N("ShaderNodeCombineXYZ")
        for i, sc in enumerate((1, 0.13, 1)): link(mt("MULTIPLY", vm("DOT_PRODUCT", P, ax[i], 1), sc), cx.inputs[i])
        G = cx.outputs[0]
        for z in zones:
            c, what, soft, wob, k = (tuple(z) + (0.25, 0.1, 1.0))[:5] if len(z) == 2 else (tuple(z) + (0.1, 1.0))[:5] if len(z) == 3 else (tuple(z) + (1.0,))[:5]
            p = P
            if wob:
                n = vm("SUBTRACT", noise(5.5 * S, 4, 0.62, 0.0, P if kind not in ("fur", "short", "feather") else G, True), (0.5, 0.5, 0.5)); n = vm("MULTIPLY", n, (wob,) * 3)
                n2 = vm("MULTIPLY", vm("SUBTRACT", noise(2.4 * S, 1, 0.5, 0, P, True), (0.5, 0.5, 0.5)), (wob,) * 3); p = vm("ADD", vm("ADD", P, n), n2)
            if what[0] == "ball":
                if len(what) > 3 and what[3]: p = vm("ABSOLUTE", vm("MULTIPLY", p, (1, 0, 0))); p = vm("ADD", p, vm("MULTIPLY", P, (0, 1, 1)))
                d = vm("LENGTH", vm("DIVIDE", vm("SUBTRACT", p, tuple(what[1])), tuple(what[2]) if isinstance(what[2], (tuple, list)) else (what[2],) * 3), out=1); f = ramp(d, 1 + soft / 2, 1 - soft / 2)
            elif what[0] == "grad": f = ramp(vm("DOT_PRODUCT", p, tuple(Vector(what[1]).normalized()), 1), what[2], what[3])
            elif what[0] == "under": sx = N("ShaderNodeSeparateXYZ"); link(vm("ADD", geo.outputs["Normal"], vm("SUBTRACT", p, P)), sx.inputs[0]); f = ramp(sx.outputs[2], what[1], what[2])
            elif what[0] == "spots": f = ramp(vor(1 / what[1], "F1", p, 0.9), what[2] + soft * 0.3, what[2] - soft * 0.3)
            elif what[0] == "rings": f = ramp(mt("PINGPONG", vm("DOT_PRODUCT", p, tuple(Vector(what[1]).normalized()), 1), what[2]), what[2] * (1 - what[3]) - soft * 0.02, what[2] * (1 - what[3]) + soft * 0.02)
            out = mix(mt("MULTIPLY", f, k), out, K.lin(c) if isinstance(c, str) else c)
        if not glow and kind != "eye":
            v = noise(2.6 * S, 3); g = noise(34 * S, 4, 0.6, 0.4, G) if bump in ("fur", "feather") else noise(15 * S, 4, 0.6)
            k = mt("MULTIPLY_ADD", mt("SUBTRACT", v, 0.5), 0.55 * vary, mt("MULTIPLY_ADD", mt("SUBTRACT", g, 0.5), (1.35 if bump == "fur" else 0.6) * vary, 1.0))
            cb = N("ShaderNodeCombineColor"); [link(k, cb.inputs[i]) for i in range(3)]; out = mix(1.0, out, cb.outputs[0], "MULTIPLY")
            hs = N("ShaderNodeHueSaturation"); link(mt("MULTIPLY_ADD", v, 0.05, 0.475), hs.inputs["Hue"]); link(out, hs.inputs["Color"]); hs.inputs["Saturation"].default_value = 1.1; out = hs.outputs[0]
        if bump == "fur": hgt = mt("ADD", noise(34 * S, 4, 0.6, 0.4, G), mt("MULTIPLY", noise(9 * S, 2, 0.5, 0.5, G), 0.8))
        elif bump == "feather": e = vor((22 if kind == "hen" else 15) * S, "F1", vm("MULTIPLY", G, (1, 3.2, 1))); hgt = mt("ADD", mt("MULTIPLY", e, 0.9), mt("MULTIPLY", noise(40 * S, 2, 0.5, 0, G), 0.35)); out = mix(ramp(e, 0.42, 0.75), out, mix(1.0, out, (0.62, 0.6, 0.62, 1), "MULTIPLY")) if kind == "feather" else mix(mt("MULTIPLY", ramp(e, 0.5, 0.28), 0.8), out, mix(1.0, out, (0.3, 0.24, 0.22, 1), "MULTIPLY"))
        elif bump == "skin": e = vor(22 * S, "F1"); hgt = mt("SUBTRACT", noise(8 * S, 5, 0.6), mt("MULTIPLY", e, 0.5)); ro = mt("MULTIPLY_ADD", noise(7 * S, 3), 0.3, rough - 0.12)
        elif bump == "shell": hgt = noise(24 * S, 3, 0.5, 0.6, G); ro = mt("MULTIPLY_ADD", noise(7 * S, 3), 0.3, rough - 0.12)
        elif bump == "horn": hgt = noise(26 * S, 3, 0.5, 0.2, G); ro = mt("MULTIPLY_ADD", noise(9 * S, 3), 0.3, rough - 0.12)
        elif bump == "peel": hgt = mt("MULTIPLY", vor(40 * S), -1.0)
        if self.dirt and not glow and kind != "eye":
            sx = N("ShaderNodeSeparateXYZ"); link(P, sx.inputs[0]); d = mt("MULTIPLY", mt("SUBTRACT", 1.0, mt("DIVIDE", sx.outputs[2], self.h * 0.16)), mt("MULTIPLY", noise(6 * S, 4), 1.4), clampit=True); out = mix(mt("MULTIPLY", d, self.dirt), out, K.lin("#5a4532"))
        if not glow: out = mix(1.0, out, (LIGHT,) * 3 + (1,), "MULTIPLY")   # the game's sun and bloom are strong
        em = N("ShaderNodeEmission"); mo = N("ShaderNodeOutputMaterial"); pb = N("ShaderNodeBsdfPrincipled"); link(em.outputs[0], mo.inputs[0])
        if hgt is not None: b = N("ShaderNodeBump"); b.inputs["Strength"].default_value = bstr; b.inputs["Distance"].default_value = 0.014 / S; link(hgt, b.inputs["Height"]); link(b.outputs[0], pb.inputs["Normal"])
        img = N("ShaderNodeTexImage")

        def use(what, image):
            img.image = image
            for n in nt.nodes: n.select = False
            img.select = True; nt.nodes.active = img
            if what in ("nrm", "ao"): link(pb.outputs[0], mo.inputs[0]); return
            link(em.outputs[0], mo.inputs[0]); s = em.inputs[0]; x = {"col": out, "glow": tuple(c * min(1, glow) for c in col[:3]) + (1,), "rough": ro, "metal": 0.8 if kind == "metal" else 0.0}[what]
            for l in list(s.links): nt.links.remove(l)
            if isinstance(x, (int, float)): x = (x, x, x, 1.0)
            put(s, x)
        return use

    # ---- what animals need
    def cast(self, o, a, d):
        """where the ray from a along d first meets part o: (place, normal)"""
        bm = bmesh.new(); bm.from_mesh(o.data); t = BVHTree.FromBMesh(bm); bm.free(); p, n, _, _ = t.ray_cast(Vector(a), Vector(d).normalized())
        if p is None: raise ValueError(f"{self.name}: ray from {a} along {d} misses")
        return p, n

    def line(self, mat, bone, o, starts, d, rad, seg=5, lift=0.0, flat=1.0):
        """a line drawn on part o: rays from each start along d, or towards the point d = ("to", point)"""
        P = []
        for s in starts: p, n = self.cast(o, s, Vector(d[1]) - Vector(s) if d[0] == "to" else d); P.append(p + n * lift)
        r = rad if isinstance(rad, (list, tuple)) else [rad * (0.35 if i in (0, len(P) - 1) else 1) for i in range(len(P))]
        return self.tube(mat, bone, P, r, seg, flat)

    def dot(self, mat, bone, o, a, d, size, seg=8, sink=0.3):
        """a flat button lying on part o where the ray lands; size = (wide, high, thick)"""
        p, n = self.cast(o, a, d); X = Vector((0, 0, 1)).cross(n).normalized() if abs(n.z) < 0.95 else Vector((1, 0, 0)); Y = n.cross(X)
        from mathutils import Matrix
        e = Matrix((X, Y, n)).transposed().to_euler(); return self.ball(mat, bone, p - n * size[2] * sink, size, [math.degrees(v) for v in e], seg=seg)

    def lock(self, mat, bone, a, b, r, bend=(0, 0, 0), seg=5, n=4):
        """one pointed lock of hair from a to b"""
        a, b, k = Vector(a), Vector(b), Vector(bend); w = [r * (0.75, 1.0, 0.72, 0.42, 0.06)[int(i * 4 / (n - 1))] for i in range(n)]
        return self.tube(mat, bone, [a.lerp(b, i / (n - 1)) + k * math.sin(math.pi * i / (n - 1)) for i in range(n)], w, seg)

    def peeper(self, n, head, loc, r, look, iris, rim, lid, pupil=0.62, white="#fffaf0", open_=34, slit=1.0, seg=14, wide=46, tilt=0, lower=None):
        """an eye with depth and a lid that blinks (bone lid<n>); open_ = degrees between the look and the lid's edge"""
        L = Vector(look).normalized(); X = L.cross(Vector((0, 0, 1))).normalized(); X = Quaternion(L, R(tilt)) @ X; p = Vector(loc)
        self.ball(self.mat(white, "eye"), head, loc, r, seg=seg)
        self.cap(self.mat(rim, "eye"), head, loc, r * 1.008, L, wide, seg=seg); self.cap(self.mat(iris, "eye"), head, loc, r * 1.02, L, wide * 0.86, seg=seg)
        self.cap(self.mat("#0a0810", "eye"), head, loc, r * 1.032, L, wide * pupil, slit, seg=seg)
        U = X.cross(L)
        g = self.mat("#ffffff", "eye")
        self.cap(g, head, loc, r * 1.045, L + U * 0.36 - X * 0.3, 11, seg=10, rows=1); self.cap(g, head, loc, r * 1.045, L - U * 0.3 + X * 0.28, 6, seg=6, rows=1)
        b = "lid" + n; self.bone(b, loc, p + L * r, head); self.lidax[b] = (X, 90 + open_)
        pole = Quaternion(X, R(90 + open_)) @ L; e = Vector((0, 0, 1)).rotation_difference(pole).to_euler()
        self.ball(lid, b, loc, r * 1.1, [math.degrees(v) for v in e], seg=seg, rings=8, cut=0.0)
        if lower: pole = Quaternion(X, R(-90 - lower)) @ L; e = Vector((0, 0, 1)).rotation_difference(pole).to_euler(); self.ball(lid, head, loc, r * 1.08, [math.degrees(v) for v in e], seg=seg, rings=8, cut=0.0)

    def rigid(self, o, bone, at, size, keep=()):
        """the vertices of part o inside this egg follow one bone only (bones whose names start with keep hold what they have)"""
        g = o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone); names = {x.index: x.name for x in o.vertex_groups}
        for v in o.data.vertices:
            d = math.sqrt(sum(((v.co[i] - at[i]) / size[i]) ** 2 for i in range(3))); k = max(0, min(1, (1.25 - d) / 0.35))
            if not k: continue
            free = 0
            for x in list(v.groups):
                if x.group != g.index and not names[x.group].startswith(tuple(keep) or ("?",)): free += x.weight * k; o.vertex_groups[x.group].add([v.index], x.weight * (1 - k), "REPLACE")
            if free: g.add([v.index], free, "ADD")

    def stick(self, part, body):
        """a line drawn on a soft place moves with the skin under it"""
        from mathutils.kdtree import KDTree
        t = KDTree(len(body.data.vertices)); [t.insert(v.co, v.index) for v in body.data.vertices]; t.balance(); part.vertex_groups.clear()
        for v in part.data.vertices:
            for g in body.data.vertices[t.find(v.co)[1]].groups: n = body.vertex_groups[g.group].name; (part.vertex_groups.get(n) or part.vertex_groups.new(name=n)).add([v.index], g.weight, "REPLACE")

    def sources(self, objs):   # what a lump is about to be melted from, for reskin
        t = []
        for o in objs: bm = bmesh.new(); bm.from_mesh(o.data); t.append(BVHTree.FromBMesh(bm)); bm.free()
        return t

    def reskin(self, o, parts):
        """limbs that lie folded against each other: every vertex follows the bones of the part it was made from; parts = [(sources, bones)...]"""
        o.vertex_groups.clear(); G = {b: o.vertex_groups.new(name=b) for _, bs in parts for b in bs if b not in o.vertex_groups}
        for v in o.data.vertices:
            w = {}
            for src, bs in parts:
                d = min(t.find_nearest(v.co)[3] for t in src); k = 1 / (0.012 + d) ** 4; seg = []
                for b in bs: a, e = self.bones[b][:2]; ab = e - a; u = max(0, min(1, (v.co - a).dot(ab) / ab.length_squared)); seg.append(1 / (0.0004 + (v.co - a - ab * u).length ** 4))
                for b, x in zip(bs, seg): w[b] = w.get(b, 0) + k * x / sum(seg)
            top = sorted(w.items(), key=lambda x: -x[1])[:4]; tot = sum(x for _, x in top)
            for b, x in top:
                if x / tot > 0.02: G[b].add([v.index], x / tot, "REPLACE")

    def aim(self, want, k=1.0):
        """pose by direction: {bone: the way it should point | degrees about x}, parents before children, k of the way there"""
        o, w = {}, {}
        for b, d in want.items():
            h, t, p = self.bones[b]; q = Quaternion((1, 0, 0), R(d)) if isinstance(d, (int, float)) else (t - h).rotation_difference(Vector(d))
            w[b] = Quaternion().slerp(q, max(0, min(1, k))); q = w.get(p, Quaternion()).inverted() @ w[b]; o[b] = {"r": tuple(math.degrees(v) for v in q.to_euler())}
        return o

    def lids(self, k, only=None):
        """pose: k 0 as built, 1 shut"""
        o = {}
        for b, (X, a) in self.lidax.items():
            if only and b not in only: continue
            e = Quaternion(X, -R(a - 6) * k).to_euler(); o[b] = {"r": tuple(math.degrees(v) for v in e)}
        return o

    def _shots(self, o, rig, folder):
        sc = bpy.context.scene; os.makedirs(folder, exist_ok=True); h = self.h; w = sc.world; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.55, 0.66, 0.85, 1); bg.inputs[1].default_value = 0.75
        s = bpy.data.lights.new("s", "SUN"); s.energy = 3.2; s.angle = 0.1; s.color = (1, 0.95, 0.86); so = bpy.data.objects.new("s", s); so.rotation_euler = (R(48), 0, R(-35)); sc.collection.objects.link(so)
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30); me = bpy.data.meshes.new("g"); bm.to_mesh(me); g = bpy.data.objects.new("g", me); gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.13, 0.13, 0.14, 1); me.materials.append(gm); sc.collection.objects.link(g)
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
        S = 440; sc.render.resolution_x = sc.render.resolution_y = S; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "Standard"; sc.render.image_settings.file_format = "PNG"
        co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3); co = co[np.abs(co[:, 1]) < getattr(self, "far", 9)]; mid = (co.min(0) + co.max(0)) / 2; reach = np.linalg.norm(co - mid, axis=1).max()
        F = Vector(getattr(self, "face", (0, mid[1], h * 0.7))); fr = getattr(self, "facer", h * 0.4)
        V = getattr(self, "views", None) or ((28, 12, "Idle", 0.02, 0), (24, 6, "Idle", 0.02, 1), (90, 8, "Walk", 0.0, 0), (90, 8, "Walk", 0.5, 0), (155, 22, "Idle", 0.5, 0), (-50, 24, "Idle", 0.62, 0), (90, 8, "Run", 0.25, 0), (60, 8, "Run", 0.75, 0))
        sheet = np.zeros((S * 2, S * 4, 4), np.float32)
        for i, (a, el, clip, t, close) in enumerate(V):
            self.pose(rig, clip, t); g.location.z = -getattr(self, "air", lambda c, t: 0)(clip, t); c, D = (F, fr * 4.4) if close else (Vector(mid), reach * 4.0)
            cam.location = c + Vector((math.sin(R(a)) * math.cos(R(el)), -math.cos(R(a)) * math.cos(R(el)), math.sin(R(el)))) * D; cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
            f = os.path.join(folder, f"_{self.name}.png"); sc.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f, check_existing=False); px = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(px)
            r, cc = 1 - i // 4, i % 4; sheet[r * S:(r + 1) * S, cc * S:(cc + 1) * S] = px.reshape(S, S, 4); bpy.data.images.remove(im)
        im = bpy.data.images.new("sheet", S * 4, S * 2); im.pixels.foreach_set(sheet.ravel()); im.filepath_raw = os.path.join(folder, f"{self.name}.png"); im.file_format = "PNG"; im.save(); os.remove(f)


# ============================================================================================================ squirrel
def squirrel():
    """Always in the middle of something. The acorn is held in both hands, and carried in the mouth when it has to run."""
    f = Crit("squirrel", 1.3, 1.0, (0, 0.75, -0.6)); B = f.ball; rn = random.Random(3)
    f.bone("root", (0, 0.16, 0.0), (0, 0.16, 0.1)); f.bone("hips", (0, 0.18, 0.28), (0, 0.05, 0.45), "root"); f.bone("chest", (0, 0.02, 0.48), (0, -0.08, 0.66), "hips"); f.bone("head", (0, -0.1, 0.75), (0, -0.36, 0.86), "chest")
    f.bone("t1", (0, 0.36, 0.2), (0, 0.6, 0.42), "hips"); f.bone("t2", (0, 0.62, 0.46), (0, 0.62, 0.85), "t1"); f.bone("t3", (0, 0.6, 0.9), (0, 0.66, 1.3), "t2")
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("ear" + n, (s * 0.11, -0.09, 1.0), (s * 0.14, -0.06, 1.14), "head"); f.bone("arm" + n, (s * 0.15, -0.1, 0.6), (s * 0.2, -0.18, 0.46), "chest"); f.bone("fore" + n, (s * 0.2, -0.18, 0.46), (s * 0.07, -0.37, 0.5), "arm" + n)
        f.bone("leg" + n, (s * 0.17, 0.2, 0.26), (s * 0.2, 0.02, 0.12), "root"); f.bone("foot" + n, (s * 0.2, 0.12, 0.05), (s * 0.2, -0.16, 0.04), "leg" + n)
    red, cream = "#c25a1c", "#fbe6c4"
    coat = f.mat(red, "fur", zones=[("#8e3a12", ("grad", (0, 1, 0.55), 0.18, 0.75), 0, 0.1, 0.55), (cream, ("ball", (0, -0.26, 0.5), (0.135, 0.2, 0.31)), 0.35, 0.03), (cream, ("ball", (0, -0.34, 0.77), (0.13, 0.13, 0.085)), 0.45, 0.04),
        (cream, ("ball", (0.125, -0.27, 0.905), (0.088, 0.09, 0.1), 1), 0.3, 0.015), ("#e98a3a", ("ball", (0.2, -0.17, 0.8), (0.08, 0.13, 0.1), 1), 0.9, 0.04, 0.8), ("#7a2f10", ("ball", (0, -0.12, 1.06), (0.09, 0.2, 0.08)), 0.9, 0.04, 0.6), ("#6e2c10", ("grad", (0, 0, -1), -0.1, -0.02), 0, 0.03, 0.7)])
    bones = ["hips", "chest", "head", "earL", "earR", "armL", "armR", "foreL", "foreR", "legL", "legR", "footL", "footR"]
    P = [B(coat, "hips", (0, 0.15, 0.3), (0.235, 0.27, 0.27)), B(coat, "hips", (0, 0.03, 0.47), (0.195, 0.2, 0.22)), B(coat, "hips", (0, -0.05, 0.62), (0.175, 0.16, 0.15)), B(coat, "hips", (0, -0.11, 0.74), (0.14, 0.14, 0.12)),
         B(coat, "hips", (0, -0.15, 0.89), (0.2, 0.2, 0.175), (12, 0, 0), 16), B(coat, "hips", (0, -0.33, 0.815), (0.085, 0.1, 0.07)), B(coat, "hips", (0, -0.27, 0.92), (0.1, 0.13, 0.08), (32, 0, 0))]
    for s in (-1, 1):
        P += [B(coat, "hips", (s * 0.14, -0.13, 0.5), (0.05, 0.07, 0.1)), B(coat, "hips", (s * 0.115, -0.25, 0.795), (0.105, 0.11, 0.085)), B(coat, "hips", (s * 0.185, 0.13, 0.23), (0.115, 0.215, 0.2), (18, 0, 0)), B(coat, "hips", (s * 0.2, 0.0, 0.05), (0.06, 0.17, 0.045)),
              f.tube(coat, "hips", [(s * 0.13, -0.08, 0.62), (s * 0.19, -0.13, 0.53), (s * 0.205, -0.19, 0.45), (s * 0.15, -0.29, 0.455), (s * 0.085, -0.35, 0.49)], [0.075, 0.07, 0.058, 0.045, 0.04], 9)]
        P += [f.tube(coat, "hips", [(s * 0.1, -0.08, 0.99), (s * 0.135, -0.075, 1.08), (s * 0.15, -0.06, 1.15)], [0.075, 0.06, 0.02], 9, 0.55)]
        P += [f.lock(coat, "hips", (s * 0.145, -0.06, 1.1), (s * (0.155 + 0.025 * k), -0.04 + 0.02 * k, 1.27 - 0.03 * abs(k)), 0.022) for k in (-1, 0, 1)]
        P += [f.lock(coat, "hips", (s * 0.17, -0.18, 0.79 - 0.03 * k), (s * (0.265 - 0.02 * k), -0.12, 0.74 - 0.055 * k), 0.04, (0, 0, -0.012)) for k in range(3)]   # cheek fluff
    P += [f.lock(coat, "hips", (x, -0.21 - 0.02 * (x == 0), 0.66), (x * 1.3, -0.245 - 0.02 * (x == 0), 0.53), 0.036, (0, -0.015, 0)) for x in (-0.08, 0, 0.08)]   # bib
    P += [f.lock(coat, "hips", (x, -0.16, 1.05), (x * 2.2, -0.1, 1.135 - abs(x)), 0.028, (0, -0.01, 0.01)) for x in (-0.03, 0.0, 0.035)]
    body = f.fuse(coat, bones, P, 0.0165, 4, 2550)
    f.rigid(body, "head", (0, -0.24, 0.9), (0.27, 0.27, 0.22), ("ear",))
    # the tail: a plume of locks along an S
    T = [(0, 0.32, 0.17), (0, 0.5, 0.19), (0, 0.65, 0.34), (0, 0.68, 0.57), (0, 0.6, 0.79), (0, 0.545, 1.0), (0, 0.6, 1.17), (0, 0.76, 1.23), (0, 0.88, 1.15)]; W = [0.05, 0.075, 0.115, 0.16, 0.195, 0.2, 0.17, 0.125, 0.06]
    fluff = f.mat("#b9541c", "fur", flow=(0, 0.1, 1), zones=[("#8e3a12", ("ball", (0, 0.5, 0.66), (0.1, 0.2, 0.7)), 0.8, 0.06, 0.75), ("#d98a48", ("ball", (0.24, 0.68, 0.8), (0.09, 0.4, 0.75), 1), 0.7, 0.08, 0.6), ("#ffe9c9", ("ball", (0, 0.93, 1.08), (0.22, 0.17, 0.17)), 0.8, 0.08)])
    Q = [f.tube(fluff, "t1", T, W, 12)]
    for i in range(1, 9):
        a, b = Vector(T[i - 1]), Vector(T[i]); d = (b - a).normalized(); X = Vector((1, 0, 0)); U = X.cross(d)
        for j in range(9):
            k = 2 * math.pi * (j + 0.5 * (i % 2)) / 9 + rn.uniform(-0.15, 0.15); o = X * math.cos(k) + U * math.sin(k); r = (W[i - 1] + W[i]) / 2; p = a.lerp(b, 0.4) + o * r * 0.82; Q.append(f.lock(fluff, "t1", p, p + d * rn.uniform(0.17, 0.23) + o * rn.uniform(0.03, 0.075), 0.05, o * 0.03))
    for j in range(5): k = j * 1.26; Q.append(f.lock(fluff, "t1", (0.03 * math.cos(k), 0.86 + 0.03 * math.sin(k), 1.17), (0.07 * math.cos(k), 0.98 + 0.05 * math.sin(k), 1.02 + 0.05 * math.sin(k)), 0.045))
    f.fuse(fluff, ["t1", "t2", "t3"], Q, 0.0165, 2, 1500)
    pink, nose, dark, claw = f.mat("#f29a86", "skin"), f.mat("#5a2a26", "wet"), f.mat("#3a1710", "matte"), f.mat("#3b2a24", "horn")
    for s, n in ((-1, "L"), (1, "R")):
        f.lathe(pink, "ear" + n, [(0.0, -0.05), (0.034, -0.02), (0.026, 0.03), (0.0, 0.075)], (s * 0.133, -0.108, 1.055), (-12, s * 10, s * 14), 8, (1, 0.4, 1))
        f.peeper(n, "head", (s * 0.125, -0.265, 0.905), 0.066, (s * 0.62, -1, 0.06), "#7a3d1a", "#1c0c08", coat, 0.7, open_=70, wide=54)
        for k in range(3): z = 0.8 - 0.018 * k; f.tube(dark, "head", [(s * 0.075, -0.4, z), (s * 0.2, -0.42 + 0.02 * k, z + 0.02 - 0.015 * k), (s * 0.33, -0.36 + 0.03 * k, z + 0.03 - 0.045 * k)], [0.0045, 0.0035, 0.0012], 3)
        for k in range(4): x = (k - 1.5) * 0.028; f.tube(pink, "foot" + n, [(s * 0.2 + x * 0.8, -0.13, 0.042), (s * 0.2 + x * 1.2, -0.185 + abs(k - 1.5) * 0.012, 0.04), (s * 0.2 + x * 1.5, -0.22 + abs(k - 1.5) * 0.015, 0.022)], [0.02, 0.019, 0.014], 6); f.lathe(claw, "foot" + n, [(0.009, 0), (0.0, 0.035)], (s * 0.2 + x * 1.5, -0.222 + abs(k - 1.5) * 0.015, 0.024), (105, 0, 0), 5)
        for k in range(4): z = 0.525 - 0.024 * k; f.tube(pink, "fore" + n, [(s * 0.082, -0.35, z - 0.008), (s * 0.072, -0.395, z), (s * 0.045, -0.43, z + 0.002)], [0.016, 0.015, 0.009], 5)
    f.ball(nose, "head", (0, -0.428, 0.838), (0.03, 0.02, 0.021), seg=10); f.ball(f.mat("#ffb8a8", "wet"), "head", (0, -0.438, 0.848), (0.012, 0.012, 0.005), seg=6)
    f.line(dark, "head", body, [(-0.055, -0.6, 0.79), (-0.03, -0.6, 0.776), (0, -0.6, 0.79), (0.03, -0.6, 0.776), (0.055, -0.6, 0.79)], (0, 1, 0), 0.0065); f.line(dark, "head", body, [(0, -0.6, 0.83), (0, -0.6, 0.81), (0, -0.6, 0.79)], (0, 1, 0), 0.005)
    for s in (-1, 1): f.box(f.mat("#fff2d0", "horn"), "head", (s * 0.0115, -0.405, 0.768), (0.021, 0.014, 0.042), bevel=0.005)

    def acorn(b, p, rot, k=1.0):
        f.lathe(f.mat("#cf8430", "wet", zones=[("#7a4214", ("rings", (1, 0, 0), 0.013, 0.35), 0.5, 0.01, 0.5)]), b, [(0.0, -0.125 * k), (0.01 * k, -0.105 * k), (0.045 * k, -0.075 * k), (0.062 * k, -0.02 * k), (0.06 * k, 0.02 * k)], p, rot, 12)
        f.lathe(f.mat("#7d4d26", "fruit"), b, [(0.068 * k, 0.0), (0.074 * k, 0.018 * k), (0.055 * k, 0.05 * k), (0.012 * k, 0.062 * k), (0.01 * k, 0.095 * k), (0.0, 0.097 * k)], p, rot, 12)
    f.bone("nut", (0, -0.41, 0.5), (0, -0.41, 0.6), "chest"); acorn("nut", (0, -0.415, 0.505), (12, 8, 0)); f.bone("nut2", (0, -1.1, 0.4), (0, -1.1, 0.5), "head"); acorn("nut2", (0, -1.1, 0.4), (0, 90, 8), 0.85)
    f.q = 34; f.face, f.facer, f.far = (0, -0.2, 0.88), 0.34, 0.98
    hold = {"nut2": {"s": 0.01, "l": (0, 0.8, 0.4)}}; I = 4.0

    def idle(t):
        br = sin(t, 2); nib = up(sin(t, 1, 0.02)) ** 0.5; q = nib * sin(t, 14)
        return merge(hold, {"hips": {"s": (1 + 0.012 * br, 1 + 0.02 * br, 1 + 0.008 * br)}, "chest": {"r": (3 * nib, 0, 0)}, "head": {"r": (13 * nib + 1.8 * q - 4 * (1 - nib), 5 * curve(t, (0.55, 0), (0.6, 1), (0.8, 1), (0.86, 0)), 34 * curve(t, (0.5, 0), (0.54, 1), (0.7, 1), (0.74, -1), (0.93, -1), (0.98, 0)))},
            "nut": {"l": (0, -0.012 * nib, 0.13 * nib), "r": (0, 0, 20 * q)}, "armL": {"r": (-20 * nib, 0, 0)}, "armR": {"r": (-20 * nib, 0, 0)}, "foreL": {"r": (-22 * nib + 3 * q, 0, 0)}, "foreR": {"r": (-22 * nib - 3 * q, 0, 0)},
            "t1": {"r": (3 * br, 0, 4 * sin(t))}, "t2": {"r": (5 * sin(t, 2, -0.1) + 9 * tw(t, I, 2.1, 3.0, 3), 0, 6 * sin(t, 1, -0.1))}, "t3": {"r": (-7 * sin(t, 2, -0.2) + 16 * tw(t, I, 2.2, 3.2, 3), 0, 9 * sin(t, 1, -0.2))},
            "earL": {"r": (12 * tw(t, I, 2.4, 2.8), 0, 0)}, "earR": {"r": (14 * tw(t, I, 3.1, 3.5), 0, 0)}}, f.lids(blink(t, I, 0.5, 2.15, 3.3)))
    # on all fours: the body tips over the hips, the arms become front legs, the tail streams behind
    low = {"nut2": {"l": (0, 0.668, 0.355)}, "nut": {"s": 0.01}, "hips": {"r": (46, 0, 0), "l": (0, 0.0, 0.03)}, "chest": {"r": (14, 0, 0)}, "head": {"r": (-52, 0, 0)}, "armL": {"r": (-40, 0, 0)}, "armR": {"r": (-40, 0, 0)}, "foreL": {"r": (86, 0, 0)}, "foreR": {"r": (86, 0, 0)}, "t1": {"r": (-62, 0, 0)}, "t2": {"r": (-34, 0, 0)}, "t3": {"r": (10, 0, 0)}}

    def walk(t):
        a = sin(t); c = cos(t)
        return merge(low, {"hips": {"r": (3 * sin(t, 2), 0, 5 * a), "l": (0, 0, 0.025 * abs(c))}, "head": {"r": (-3 * sin(t, 2), 0, -5 * a)}, "armL": {"r": (24 * a, 0, 0)}, "armR": {"r": (-24 * a, 0, 0)}, "foreL": {"r": (-26 * up(-c), 0, 0)}, "foreR": {"r": (-26 * up(c), 0, 0)},
            "legL": {"r": (-26 * a, 0, 0), "l": (0, 0, 0.05 * up(-c))}, "legR": {"r": (26 * a, 0, 0), "l": (0, 0, 0.05 * up(c))}, "footL": {"r": (18 * a, 0, 0)}, "footR": {"r": (-18 * a, 0, 0)}, "t1": {"r": (5 * sin(t, 2), 0, -8 * a)}, "t2": {"r": (9 * sin(t, 2, -0.15), 0, -10 * sin(t, 1, -0.12))}, "t3": {"r": (12 * sin(t, 2, -0.3), 0, -12 * sin(t, 1, -0.25))}})

    def run(t):   # bounding: hands together, then feet
        a = sin(t); c = cos(t)
        return merge(low, {"root": {"l": (0, 0, 0.11 * up(a)), "r": (-9 * c, 0, 0)}, "hips": {"r": (13 * c, 0, 0)}, "chest": {"r": (-14 * a, 0, 0)}, "head": {"r": (10 * a - 4 * c, 0, 0)}, "armL": {"r": (-34 * a, 0, 0)}, "armR": {"r": (-30 * sin(t, 1, 0.04), 0, 0)}, "foreL": {"r": (-22 * up(-c), 0, 0)}, "foreR": {"r": (-22 * up(-c), 0, 0)},
            "legL": {"r": (30 * a, 0, 0)}, "legR": {"r": (27 * sin(t, 1, -0.04), 0, 0)}, "footL": {"r": (-12 * a, 0, 0)}, "footR": {"r": (-12 * a, 0, 0)}, "t1": {"r": (14 * sin(t, 1, -0.15), 0, 0)}, "t2": {"r": (16 * sin(t, 1, -0.3), 0, 0)}, "t3": {"r": (18 * sin(t, 1, -0.45), 0, 0)}, "earL": {"r": (-22, 0, 0)}, "earR": {"r": (-22, 0, 0)}})
    f.clip("Idle", I, idle); f.clip("Walk", 0.6, walk); f.clip("Run", 0.45, run)
    return f


# four legs: bones <q>1 (hip to knee), <q>2 (knee to ankle), <q>3 (foot) for q in FL FR HL HR
QUAD = ("FL", "FR", "HL", "HR")


def legbones(f, fr, hi, parent=("chest", "root")):
    """fr / hi = the joints of the right front and hind leg: hip, knee, ankle, toe"""
    for q in QUAD:
        s = -1 if q[1] == "L" else 1; J = [Vector((s * a[0], a[1], a[2])) for a in (fr if q[0] == "F" else hi)]
        for i in range(3): f.bone(f"{q}{i + 1}", J[i], J[i + 1], f"{q}{i}" if i else parent[q[0] == "H"])


def gait(f, t, amp, bend, lift=0.0, ph=None, k=1, hind=1.0):
    """a stride: each foot swings amp degrees, folds by bend on its way forward; the ankle keeps its height, plus lift; ph = when each foot goes"""
    ph = ph or {"FL": 0.0, "HR": 0.12, "FR": 0.5, "HL": 0.62}; o = {}
    for q in QUAD:
        h = hind if q[0] == "H" else 1; a = amp * h * sin(t, k, ph[q]); w = up(-cos(t, k, ph[q])) * bend
        A = a - w * (0.35 if q[0] == "F" else 0.5); z = lambda v, e: v.y * math.sin(R(e)) + v.z * math.cos(R(e)); h, n, m = (f.bones[q + i][0] for i in "123")
        o[q + "1"] = {"r": (A, 0, 0), "l": (0, 0, lift * w / max(bend, 1) + (m - h).z - z(n - h, A) - z(m - n, A + w))}; o[q + "2"] = {"r": (w, 0, 0)}; o[q + "3"] = {"r": (-A - w + 0.7 * w, 0, 0)}
    return o


# ============================================================================================================ frog
def frog():
    """Sits. Judges. One hop of the Walk clip is one arc of the game's hop (cft-chaos.js keeps them in step)."""
    f = Crit("frog", 0.95, 1.25, (0, 1, 0), 0.12); B = f.ball
    f.bone("root", (0, 0.2, 0.0), (0, 0.2, 0.1)); f.bone("body", (0, 0.26, 0.24), (0, 0.0, 0.42), "root"); f.bone("head", (0, -0.12, 0.44), (0, -0.4, 0.52), "body"); f.bone("sac", (0, -0.4, 0.37), (0, -0.5, 0.34), "head")
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("leg" + n, (s * 0.2, 0.3, 0.22), (s * 0.46, 0.05, 0.27), "body"); f.bone("shin" + n, (s * 0.47, 0.03, 0.27), (s * 0.38, 0.37, 0.08), "leg" + n); f.bone("foot" + n, (s * 0.39, 0.38, 0.06), (s * 0.55, 0.0, 0.03), "shin" + n)
        f.bone("arm" + n, (s * 0.23, -0.12, 0.34), (s * 0.35, -0.16, 0.2), "body"); f.bone("hand" + n, (s * 0.35, -0.17, 0.18), (s * 0.31, -0.32, 0.03), "arm" + n)
    G, D, Y = "#55b82e", "#22701f", "#f6eb9c"
    sk = f.mat(G, "slick", zones=[("#3b9a2a", ("grad", (0, 0.5, 1), 0.35, 0.75), 0, 0.1, 0.6), (D, ("spots", 0.17, 0.33), 0.25, 0.05, 0.85), ("#b6e24a", ("ball", (0, 0.1, 0.72), (0.035, 0.6, 0.3)), 0.6, 0.03, 0.9), ("#a9dc48", ("ball", (0.3, -0.3, 0.44), (0.18, 0.4, 0.04), 1), 0.8, 0.03),
        (Y, ("under", -0.25, -0.65), 0, 0.12), (Y, ("ball", (0, -0.36, 0.3), (0.29, 0.3, 0.165)), 0.35, 0.03), ("#ff9a3a", ("ball", (0.52, 0.04, 0.02), (0.2, 0.22, 0.05), 1), 0.9, 0.05, 0.9)])
    bones = ["body", "head"] + [b + n for b in ("leg", "shin", "foot", "arm", "hand") for n in "LR"]
    P = [B(sk, "body", (0, 0.13, 0.31), (0.31, 0.34, 0.22), (24, 0, 0), 16), B(sk, "body", (0, -0.06, 0.4), (0.31, 0.27, 0.2), (18, 0, 0), 16), B(sk, "body", (0, -0.24, 0.5), (0.335, 0.25, 0.145), (4, 0, 0), 18), B(sk, "body", (0, -0.28, 0.44), (0.32, 0.23, 0.115), (0, 0, 0), 18), B(sk, "body", (0, -0.44, 0.52), (0.14, 0.09, 0.075))]
    for s in (-1, 1):
        P += [B(sk, "body", (s * 0.185, -0.22, 0.65), (0.135, 0.14, 0.125)), B(sk, "body", (s * 0.12, 0.2, 0.44), (0.05, 0.16, 0.05), (28, 0, 0)),
              f.tube(sk, "body", [(s * 0.17, 0.31, 0.22), (s * 0.31, 0.21, 0.27), (s * 0.43, 0.1, 0.29), (s * 0.47, 0.03, 0.27)], [0.13, 0.13, 0.1, 0.066], 10), f.tube(sk, "body", [(s * 0.47, 0.03, 0.26), (s * 0.48, 0.16, 0.18), (s * 0.44, 0.3, 0.1), (s * 0.39, 0.38, 0.065)], [0.075, 0.078, 0.06, 0.05], 9),
              f.tube(sk, "body", [(s * 0.39, 0.39, 0.055), (s * 0.46, 0.24, 0.045), (s * 0.51, 0.09, 0.04)], [0.05, 0.048, 0.055], 8),
              f.tube(sk, "body", [(s * 0.2, -0.1, 0.36), (s * 0.31, -0.13, 0.27), (s * 0.355, -0.17, 0.18), (s * 0.33, -0.25, 0.09), (s * 0.31, -0.31, 0.035)], [0.1, 0.08, 0.06, 0.05, 0.05], 9)]
        for k in range(4): x = (k - 1.5) * 0.075; e = (s * 0.525 + x * 1.5, -0.13 + 0.05 * abs(k - 1.3), 0.02); P += [f.tube(sk, "body", [(s * 0.51 + x * 0.4, 0.09, 0.035), (s * 0.52 + x, -0.02, 0.035), e], [0.032, 0.02, 0.02], 7), B(sk, "body", e, (0.037, 0.037, 0.022), seg=10)]
        for k in range(4): x = (k - 1.5) * 0.06; e = (s * 0.285 + x * 1.4, -0.44 + 0.035 * abs(k - 1.5), 0.02); P += [f.tube(sk, "body", [(s * 0.305 + x * 0.3, -0.31, 0.035), e], [0.028, 0.017], 7), B(sk, "body", e, (0.034, 0.034, 0.021), seg=10)]
    own = [(f.sources(P[:5]), ["body", "head"])]; m = (len(P) - 5) // 2
    for i, n in enumerate("LR"):
        Q = P[5 + i * m:5 + (i + 1) * m]; own += [(f.sources(Q[:2]), ["body", "head"]), (f.sources(Q[2:3]), ["leg" + n]), (f.sources(Q[3:4]), ["shin" + n]), (f.sources([Q[4]] + Q[6:14]), ["foot" + n]), (f.sources([Q[5]] + Q[14:]), ["arm" + n, "hand" + n])]
    body = f.fuse(sk, bones, P, 0.0135, 4, 4000); f.reskin(body, own); f.rigid(body, "head", (0, -0.32, 0.57), (0.38, 0.26, 0.26))
    web = f.mat("#e8862e", "slick")
    for s, n in ((-1, "L"), (1, "R")):
        f.sheet(web, "foot" + n, [[(s * 0.515 + (k - 1.5) * 0.075 * (0.4 + 0.95 * j / 2), 0.09 - 0.075 * j * (1.0 if k % 1 == 0 else 0.86) + (0.05 * abs(k - 1.3)) * j / 2, 0.026) for k in (0, 0.5, 1, 1.5, 2, 2.5, 3)] for j in range(3)], 0.008)
        f.peeper(n, "head", (s * 0.2, -0.262, 0.695), 0.108, (s * 0.5, -1, 0.1), "#f7b718", "#8a4a08", sk, 0.5, "#fff3c0", 44, 1.55, 16, 56)
        f.dot(f.mat("#1f4a18", "wet"), "head", body, (s * 0.05, -1, 0.555), (0, 1, 0), (0.016, 0.01, 0.006), 8)
        f.dot(f.mat("#3f8f2c", "slick"), "head", body, (s * 1, -0.13, 0.565), (-s, 0, -0.05), (0.04, 0.044, 0.007), 12)
    f.line(f.mat("#1d3d14", "matte"), "head", body, [(0.62 * math.sin(a), -0.25 - 0.62 * math.cos(a), 0.462 + 0.028 * math.cos(a * 2.6) - 0.02) for a in [R(x) for x in range(-66, 67, 11)]], ("to", (0, -0.22, 0.462)), 0.011, 5)
    sac = f.mat(Y, "slick", zones=[("#f3d76a", ("spots", 0.1, 0.25), 0.4, 0.03, 0.6)]); B(sac, "sac", (0, -0.44, 0.33), (0.235, 0.19, 0.15), seg=18)
    f.face, f.facer = (0, -0.25, 0.52), 0.4; I = 4.0

    def idle(t):
        g = lambda a: curve(t, (a, 0), (a + 0.05, 1), (a + 0.12, 0.85), (a + 0.19, 0)); k = g(0.28) + g(0.46)
        th = 0.62 + 0.02 * sin(t, 8) + 0.42 * k
        return merge({"body": {"s": (1 + 0.012 * sin(t, 2) + 0.02 * k,) * 3}, "sac": {"s": (th + 0.1, th, th * 0.95), "l": (0, 0.085 * (1 - k), 0.02 * (1 - k))}, "head": {"r": (-7 * k + 4 * curve(t, (0.75, 0), (0.8, 1), (0.9, 1), (0.95, 0)), 7 * curve(t, (0.72, 0), (0.76, 1), (0.9, 1), (0.95, 0)), 13 * curve(t, (0.0, 0), (0.06, 1), (0.2, 1), (0.25, 0)))},
            "handL": {"r": (-10 * up(tw(t, I, 2.9, 3.3, 1)), 0, 0)}}, f.lids(0.32 * curve(t, (0.72, 0), (0.76, 1), (0.9, 1), (0.95, 0)) + blink(t, I, 0.4, 2.5, 3.85) * 0.68))

    def hop(t):   # t = one arc: push off, stretch, tuck, reach, land
        p = curve(t, (0, 0), (0.16, 1), (0.42, 0.9), (0.72, 0.15), (1, 0)); a = curve(t, (0, 0), (0.2, 1), (0.5, 0.75), (0.8, -0.55), (0.93, -0.3), (1, 0)); sq = curve(t, (0, 1), (0.1, 0), (0.88, 0), (1, 1)); w = curve(t, (0, 0), (0.4, 1), (0.75, 0.9), (0.97, 0), (1, 0))
        return merge({"body": {"r": (-30 * curve(t, (0, 0), (0.15, 1), (0.45, 0.5), (0.78, -0.55), (1, 0)), 0, 0), "l": (0, 0, -0.045 * sq + 0.03 * p), "s": (1 + 0.05 * sq, 1 + 0.07 * p, 1 - 0.07 * sq)}, "head": {"r": (12 * a, 0, 0)}, "sac": {"s": 0.6, "l": (0, 0.085, 0.02)}},
            f.aim({"legL": (-0.45, 1, -0.3), "shinL": (-0.12, 1, -0.45), "footL": 125}, p), f.aim({"legR": (0.45, 1, -0.3), "shinR": (0.12, 1, -0.45), "footR": 125}, p), {"armL": {"r": (62 * a, 0, 0)}, "armR": {"r": (62 * a, 0, 0)}, "handL": {"r": (32 * w, 0, 0)}, "handR": {"r": (32 * w, 0, 0)}}, f.lids(0.25 * sq))
    f.clip("Idle", I, idle); f.clip("Walk", 0.66, hop); f.clip("Run", 0.66, hop)
    f.air = lambda c, t: 1.0 * math.sin(math.pi * t) if c == "Walk" else 0
    f.views = ((28, 12, "Idle", 0.02, 0), (14, 6, "Idle", 0.02, 1), (60, 8, "Walk", 0.2, 0), (90, 8, "Walk", 0.5, 0), (155, 30, "Idle", 0.5, 0), (-50, 24, "Idle", 0.34, 0), (90, 8, "Walk", 0.8, 0), (20, 40, "Idle", 0.82, 0))
    return f


# ============================================================================================================ capybara
def capybara():
    """Unbothered. The orange has been up there since Tuesday."""
    f = Crit("capybara", 1.28, 1.0, (0, 0.8, -0.6), 0.35); B = f.ball; rn = random.Random(5)
    f.bone("root", (0, 0.35, 0.62), (0, 0.6, 0.62)); f.bone("chest", (0, 0.02, 0.62), (0, -0.28, 0.64), "root"); f.bone("neck", (0, -0.32, 0.7), (0, -0.5, 0.76), "chest"); f.bone("head", (0, -0.5, 0.78), (0, -0.86, 0.76), "neck"); f.bone("jaw", (0, -0.62, 0.66), (0, -0.85, 0.62), "head"); f.bone("fruit", (0, -0.6, 0.99), (0, -0.6, 1.2), "head")
    for s, n in ((-1, "L"), (1, "R")): f.bone("ear" + n, (s * 0.15, -0.47, 0.96), (s * 0.18, -0.44, 1.05), "head")
    legbones(f, ((0.2, -0.2, 0.46), (0.21, -0.17, 0.25), (0.21, -0.18, 0.08), (0.21, -0.32, 0.04)), ((0.21, 0.55, 0.46), (0.235, 0.47, 0.24), (0.22, 0.6, 0.09), (0.22, 0.42, 0.04)))
    c = "#85593a"
    coat = f.mat(c, "fur", zones=[("#6f4321", ("grad", (0, 0.35, 1), 0.72, 1.12), 0, 0.14, 0.75), ("#b08a62", ("under", 0.0, -0.8), 0, 0.2, 0.8), ("#a87a4e", ("ball", (0.2, -0.62, 0.72), (0.1, 0.2, 0.13), 1), 0.9, 0.06, 0.8), ("#5a3a24", ("ball", (0, -0.98, 0.8), (0.17, 0.16, 0.15)), 0.7, 0.05, 0.85),
        ("#e0b57c", ("ball", (0.18, -0.71, 0.9), (0.06, 0.1, 0.07), 1), 0.8, 0.02, 0.8), ("#4b2f1d", ("grad", (0, 0, -1), -0.2, -0.05), 0, 0.05, 0.85)])
    P = [B(coat, "root", (0, 0.42, 0.62), (0.34, 0.42, 0.335), (0, 0, 0), 18), B(coat, "root", (0, 0.1, 0.6), (0.345, 0.42, 0.33), (0, 0, 0), 18), B(coat, "root", (0, -0.2, 0.62), (0.29, 0.3, 0.29), (0, 0, 0), 16), B(coat, "root", (0, 0.68, 0.58), (0.25, 0.22, 0.25)),
         B(coat, "root", (0, -0.4, 0.72), (0.225, 0.26, 0.235), (20, 0, 0)), B(coat, "root", (0, -0.58, 0.8), (0.205, 0.24, 0.2), (0, 0, 0), 16), B(coat, "root", (0, -0.79, 0.785), (0.165, 0.2, 0.155), (0, 0, 0), 16), B(coat, "root", (0, -0.88, 0.75), (0.14, 0.14, 0.115)), B(coat, "root", (-0.06, -0.93, 0.79), (0.085, 0.085, 0.085)), B(coat, "root", (0.06, -0.93, 0.79), (0.085, 0.085, 0.085)), B(coat, "root", (0, -0.93, 0.83), (0.12, 0.08, 0.075))]
    for s in (-1, 1):
        P += [B(coat, "root", (s * 0.12, -0.6, 0.7), (0.115, 0.19, 0.11)), B(coat, "root", (s * 0.13, -0.68, 0.905), (0.075, 0.12, 0.05), (4, 0, 0)), B(coat, "root", (s * 0.15, -0.465, 0.985), (0.06, 0.032, 0.065), (-20, s * 18, s * -30), 12), B(coat, "root", (s * 0.2, 0.52, 0.45), (0.16, 0.25, 0.23)), B(coat, "root", (s * 0.19, -0.2, 0.48), (0.13, 0.17, 0.2)),
              f.tube(coat, "root", [(s * 0.21, -0.2, 0.44), (s * 0.215, -0.17, 0.26), (s * 0.21, -0.18, 0.1), (s * 0.21, -0.24, 0.055)], [0.13, 0.095, 0.072, 0.075], 10), B(coat, "root", (s * 0.212, -0.25, 0.045), (0.088, 0.1, 0.042)), B(coat, "root", (s * 0.215, 0.49, 0.045), (0.08, 0.11, 0.042)), f.tube(coat, "root", [(s * 0.21, 0.55, 0.42), (s * 0.24, 0.48, 0.25), (s * 0.225, 0.58, 0.12), (s * 0.22, 0.52, 0.055)], [0.16, 0.11, 0.075, 0.075], 10)]
    for i in range(46):   # a coat that has never met a brush
        a = rn.uniform(-2.0, 2.0); y = rn.uniform(-0.3, 0.8); q = 0.335 * math.sqrt(max(0.12, 1 - ((y - 0.25) / 0.68) ** 2)); d = Vector((math.sin(a), 0, math.cos(a))); p = Vector((0, y, 0.61)) + d * q * 0.93
        P.append(f.lock(coat, "root", p, p + Vector((0, 0.13, -0.05)) + d * 0.022, 0.034, d * 0.012))
    for i in range(9): a = -1.3 + i * 0.325; d = Vector((math.sin(a), 0, math.cos(a))); p = Vector((0, -0.38, 0.75)) + d * 0.215; P.append(f.lock(coat, "root", p, p + Vector((0, 0.14, 0.0)) + d * 0.03, 0.036))
    body = f.fuse(coat, ["root", "chest", "neck", "head", "earL", "earR", "jaw"] + [q + str(i) for q in QUAD for i in (1, 2, 3)], P, 0.0215, 3, 4600); f.rigid(body, "head", (0, -0.8, 0.82), (0.25, 0.3, 0.22), ("ear", "jaw"))
    for q in QUAD: f.rigid(body, q + "3", (-0.215 if q[1] == "L" else 0.215, -0.25 if q[0] == "F" else 0.5, 0.0), (0.12, 0.2, 0.1))
    dark, wet, claw, pink = f.mat("#2a1a14", "matte"), f.mat("#38241c", "wet"), f.mat("#3a2c26", "horn"), f.mat("#7a4b3a", "skin")
    for s, n in ((-1, "L"), (1, "R")):
        f.peeper(n, "head", (s * 0.158, -0.7, 0.89), 0.06, (s * 1, -0.72, 0.02), "#5a3418", "#1c0e08", coat, 0.68, open_=16, wide=60)
        f.ball(pink, "ear" + n, (s * 0.156, -0.492, 0.985), (0.038, 0.014, 0.042), (-20, s * 18, s * -30), 10)
        f.dot(wet, "head", body, (s * 0.055, -1.5, 0.865), (0, 1, 0), (0.03, 0.019, 0.01), 10, 0.5)
        for k in range(4): a = (k - 1.5) * 0.045; f.tube(dark, "head", [(s * 0.125, -0.93, 0.76 + a * 0.6), (s * 0.24, -0.96, 0.75 + a), (s * 0.31, -0.93, 0.71 + a * 1.5)], [0.004, 0.003, 0.001], 3)
        for q, y, m in (("F", -0.29, 4), ("H", 0.44, 3)):
            for k in range(m): x = (k - (m - 1) / 2) * 0.05; b = q + n + "3"; f.ball(coat, b, (s * 0.212 + x, y - 0.02 + abs(x) * 0.5, 0.04), (0.03, 0.06, 0.036), seg=8); f.lathe(claw, b, [(0.0, -0.01), (0.021, 0.0), (0.017, 0.025), (0.0, 0.045)], (s * 0.212 + x * 1.08, y - 0.065 + abs(x) * 0.5, 0.036), (100, 0, 0), 7, (1, 0.7, 1))
    f.line(dark, "head", body, [(0, -1.5, 0.83), (0, -1.5, 0.79), (0, -1.5, 0.75), (0, -1.5, 0.722)], (0, 1, 0), 0.0045, lift=0.001)
    f.stick(f.line(dark, "head", body, [(0.45 * math.sin(a), -0.72 - 0.45 * math.cos(a), 0.752 - 0.035 * math.cos(a * 2.2)) for a in [R(x) for x in range(-66, 67, 11)]], ("to", (0, -0.72, 0.74)), 0.008, lift=0.002), body)
    # what it is chewing, and what it is balancing
    gr = f.mat("#6fae3a", "matte"); f.tube(gr, "jaw", [(0.05, -0.93, 0.745), (0.09, -1.03, 0.76), (0.16, -1.12, 0.73), (0.2, -1.17, 0.66)], [0.008, 0.009, 0.007, 0.002], 4, 0.4); f.tube(gr, "jaw", [(0.04, -0.93, 0.74), (0.05, -1.04, 0.72), (0.08, -1.11, 0.66)], [0.007, 0.008, 0.002], 4, 0.4)
    top, _ = f.cast(body, (0, -0.6, 2), (0, 0, -1)); z = top.z + 0.098
    f.ball(f.mat("#f07d10", "fruit", zones=[("#ffb02e", ("ball", (-0.05, -0.7, z + 0.05), 0.12), 1.2, 0.03, 0.7), ("#c9c23a", ("ball", (0, -0.6, z + 0.115), 0.045), 0.9, 0.01, 0.7)]), "fruit", (0, -0.6, z), (0.112, 0.112, 0.1), (4, -5, 0), 20)
    f.tube(f.mat("#5b6b2a", "horn"), "fruit", [(0, -0.6, z + 0.08), (0.004, -0.6, z + 0.115), (0.014, -0.595, z + 0.135)], [0.011, 0.008, 0.01], 6)
    f.sheet(f.mat("#3f8f34", "skin"), "fruit", [[(0.008 + 0.13 * u + 0.0 * v, -0.6 + v * 0.042 * math.sin(math.pi * (0.08 + 0.9 * u)) + 0.05 * u, z + 0.118 + 0.045 * math.sin(2.4 * u) - 0.012 * abs(v)) for v in (-1, 0, 1)] for u in (0, 0.25, 0.5, 0.75, 1)], 0.007)
    f.face, f.facer = (0, -0.75, 0.88), 0.4; I = 6.0
    chew = lambda t, k=9: {"jaw": {"r": (5 * up(sin(t, k)), 3 * sin(t, k, 0.2), 5 * cos(t, k)), "l": (0.012 * cos(t, k), 0, -0.012 * up(sin(t, k)))}}

    def idle(t):
        b = sin(t, 2); ch = curve(t, (0, 1), (0.55, 1), (0.6, 0), (0.88, 0), (0.93, 1)); z = curve(t, (0.6, 0), (0.7, 1), (0.88, 1), (0.93, 0)); tl = sin(t, 1, 0.1)
        return merge({"root": {"s": (1 + 0.014 * b, 1, 1 + 0.01 * b)}, "neck": {"r": (2 * b, 0, 0)}, "head": {"r": (4 * z + 1.5 * sin(t, 2, 0.1), 3 * tl, 7 * curve(t, (0.1, 0), (0.2, 1), (0.4, 1), (0.5, 0)))}, "fruit": {"r": (1.5 * sin(t, 2, 0.3), -3.5 * tl, 0)},
            "earL": {"r": (0, 0, -34 * tw(t, I, 1.2, 1.9, 2))}, "earR": {"r": (0, 0, 34 * tw(t, I, 4.3, 5.0, 2))}}, {k: {q: tuple(x * ch for x in v2) for q, v2 in v.items()} for k, v in chew(t).items()}, f.lids(max(z, blink(t, I, 1.5, 2.9))))

    def walk(t, amp=17, bob=0.012, j=0.0):
        return merge(gait(f, t, amp, 26 + j * 14, 0.03 + 0.03 * j), {"root": {"l": (0, 0, bob * sin(t, 2)), "r": (1.2 * sin(t, 2, 0.1), 3.4 * sin(t), 2 * sin(t))}, "chest": {"r": (0, -2 * sin(t), -3 * sin(t))}, "neck": {"r": (2.5 * sin(t, 2, 0.2), 0, 0)}, "head": {"r": (-3 * sin(t, 2, 0.25), -1.4 * sin(t), 0)}, "fruit": {"r": (3 * sin(t, 2, 0.1), 6 * sin(t, 1, 0.1), 0)}, "earL": {"r": (6 * sin(t, 2), 0, 0)}, "earR": {"r": (6 * sin(t, 2), 0, 0)}})
    f.clip("Idle", I, idle); f.clip("Walk", 1.1, walk); f.clip("Run", 0.6, lambda t: walk(t, 30, 0.035, 1))
    return f


# ============================================================================================================ crab
def crab():
    """Walks sideways, on purpose, towards its own right (-x): that is where the game takes it."""
    f = Crit("crab", 0.86, 1.15, (0, 1, 0), 0.15); B = f.ball; rn = random.Random(8)
    f.bone("root", (0, 0, 0.34), (0, 0, 0.5)); red, dk, cream = "#e0402a", "#8f1c14", "#ffd9a8"
    sh = f.mat(red, "shell", zones=[("#f77a3a", ("grad", (0, -0.4, -1), -0.38, -0.2), 0, 0.06, 0.8), (cream, ("under", -0.45, -0.8), 0, 0.1), (dk, ("ball", (0, 0.1, 0.56), (0.34, 0.24, 0.12)), 1.0, 0.1, 0.65), ("#ffb36b", ("spots", 0.085, 0.19), 0.2, 0.03, 0.85), (dk, ("ball", (0.11, -0.02, 0.55), (0.03, 0.1, 0.1), 1), 0.5, 0.02, 0.8)])
    P = [B(sh, "root", (0, 0.02, 0.37), (0.46, 0.33, 0.165), (0, 0, 0), 20), B(sh, "root", (0, -0.06, 0.41), (0.36, 0.26, 0.15), (0, 0, 0), 16), B(sh, "root", (0, 0.12, 0.42), (0.27, 0.2, 0.135)), B(sh, "root", (0, 0.03, 0.27), (0.34, 0.26, 0.1), seg=16)]
    for s in (-1, 1):
        P += [B(sh, "root", (s * 0.2, -0.1, 0.475), (0.12, 0.13, 0.075)), B(sh, "root", (s * 0.22, 0.14, 0.455), (0.12, 0.1, 0.075))]
        for k in range(5): a = R(-58 + 20 * k); p = (s * 0.44 * math.cos(a), 0.0 + 0.32 * math.sin(a), 0.385); P.append(f.tube(sh, "root", [p, (p[0] + s * 0.075 * math.cos(a) , p[1] + 0.05 * math.sin(a) - 0.035, 0.41)], [0.045, 0.004], 7))   # the saw edge
    P += [f.tube(sh, "root", [(x, -0.27, 0.41), (x * 1.15, -0.355, 0.405 + 0.01 * (x == 0))], [0.04, 0.008], 7) for x in (-0.05, 0.05, -0.27, 0.27)]
    body = f.fuse(sh, "root", P, 0.0125, 2, 1900)
    joint, tip, white, bk = f.mat("#ff9a55", "shell"), f.mat("#3a1512", "horn"), f.mat("#fff2dc", "horn"), f.mat("#2a0f12", "matte")
    limb = f.mat("#d63a26", "shell", zones=[("#ff8a4a", ("spots", 0.06, 0.2), 0.25, 0.03, 0.7), (dk, ("grad", (0, 0, -1), -0.2, -0.05), 0, 0.03, 0.7)])
    # face: stalked eyes, feelers, a mouth with little doors that never stops
    for s, n in ((-1, "L"), (1, "R")):
        f.bone("eye" + n, (s * 0.12, -0.24, 0.47), (s * 0.13, -0.28, 0.72), "root"); f.tube(joint, "eye" + n, [(s * 0.115, -0.22, 0.44), (s * 0.122, -0.26, 0.56), (s * 0.13, -0.275, 0.665)], [0.045, 0.031, 0.04], 9); f.tube(limb, "eye" + n, [(s * 0.121, -0.25, 0.54), (s * 0.123, -0.258, 0.565), (s * 0.124, -0.262, 0.59)], [0.034, 0.041, 0.034], 9)
        f.peeper(n, "eye" + n, (s * 0.132, -0.29, 0.745), 0.088, (s * 0.12, -1, -0.04), "#ffb02a", "#8a3a08", limb, 0.58, "#fffaf0", 30 if s < 0 else 44, 1.0, 14, 52, s * 9)
        f.bone("fee" + n, (s * 0.05, -0.31, 0.45), (s * 0.12, -0.5, 0.6), "root"); f.tube(joint, "fee" + n, [(s * 0.045, -0.3, 0.44), (s * 0.06, -0.38, 0.47), (s * 0.1, -0.46, 0.55), (s * 0.17, -0.5, 0.6)], [0.016, 0.012, 0.007, 0.002], 5)
        f.bone("mou" + n, (s * 0.09, -0.29, 0.32), (0, -0.34, 0.3), "root"); f.box(limb, "mou" + n, (s * 0.034, -0.318, 0.31), (0.06, 0.03, 0.08), (12, 0, s * 8), 0.014, 2); f.tube(limb, "mou" + n, [(s * 0.075, -0.325, 0.27), (s * 0.05, -0.352, 0.3), (s * 0.018, -0.35, 0.29)], [0.015, 0.013, 0.006], 5)
    f.line(bk, "root", body, [(x, -1, 0.402 - 0.035 * math.cos(x * 9)) for x in (-0.17, -0.13, -0.08, -0.03, 0.03, 0.08, 0.13, 0.17)], (0, 1, 0), 0.0075, lift=0.002)
    # the claws: one for work, one for show
    for s, n in ((-1, "L"), (1, "R")):
        k = 1.28 if s > 0 else 0.92; S = Vector((s * 0.36, -0.2, 0.33)); E = Vector((s * 0.6, -0.32, 0.36)); W = Vector((s * 0.56, -0.5, 0.42)); C = "claw" + n; b = "arm" + n
        k *= 1.12
        f.bone(b, S, E, "root"); f.bone(C, W, W + Vector((-s * 0.02, -0.3, 0.12)), b); f.bone("pin" + n, W + Vector((s * 0.05 * k, -0.15 * k, 0.015)), W + Vector((-s * 0.05, -0.4 * k, 0.1)), C)
        f.fuse(limb, b, [f.tube(limb, b, [S, S.lerp(E, 0.6) + Vector((0, 0, 0.02)), E], [0.055, 0.07, 0.075], 9), f.tube(limb, b, [E, E.lerp(W, 0.5) + Vector((s * 0.02, 0, 0.02)), W], [0.072, 0.075, 0.05], 9), f.tube(limb, b, [E + Vector((s * 0.02, 0.02, 0.03)), E + Vector((s * 0.09, 0.0, 0.08))], [0.03, 0.003], 6)], 0.0125, 2, 260)
        q = lambda x, y, z: tuple(W + Vector((s * x, y, z)) * k)
        f.fuse(limb, C, [B(limb, C, q(0.02, -0.11, 0.035), (0.105 * k, 0.13 * k, 0.115 * k), (-12, 0, 0), 14), f.tube(limb, C, [q(-0.0, -0.16, 0.07), q(-0.02, -0.27, 0.115), q(-0.045, -0.37, 0.105), q(-0.06, -0.43, 0.06)], [0.075 * k, 0.062 * k, 0.04 * k, 0.012 * k], 9), B(limb, C, q(0.04, -0.06, 0.12), 0.03 * k), B(limb, C, q(0.07, -0.13, 0.115), 0.026 * k)], 0.0125, 2, 520)
        f.fuse(limb, "pin" + n, [f.tube(limb, "pin" + n, [q(0.045, -0.14, -0.005), q(0.05, -0.25, 0.0), q(0.015, -0.36, 0.01), q(-0.03, -0.425, 0.035)], [0.05 * k, 0.05 * k, 0.034 * k, 0.01 * k], 9)], 0.0125, 1, 240)
        for j in range(3): f.lathe(white, C, [(0.017 * k, 0), (0.012 * k, 0.014 * k), (0, 0.026 * k)], q(-0.012 - 0.012 * j, -0.235 - 0.06 * j, 0.063 + 0.0 * j), (180, 0, 0), 6); f.lathe(white, "pin" + n, [(0.015 * k, 0), (0.01 * k, 0.012 * k), (0, 0.024 * k)], q(0.04 - 0.018 * j, -0.21 - 0.06 * j, 0.036 + 0.002 * j), (0, 0, 0), 6)
        f.tube(tip, C, [q(-0.044, -0.366, 0.106), q(-0.055, -0.415, 0.078), q(-0.063, -0.445, 0.042)], [0.042 * k, 0.026 * k, 0.004 * k], 8); f.tube(tip, "pin" + n, [q(0.012, -0.362, 0.01), q(-0.018, -0.41, 0.026), q(-0.04, -0.442, 0.05)], [0.036 * k, 0.022 * k, 0.004 * k], 8)
        for j in range(4):   # walking legs
            y = -0.09 + 0.115 * j; fan = (-0.16, -0.03, 0.1, 0.24)[j]; H = Vector((s * 0.34, y * 0.9, 0.29)); Kn = Vector((s * 0.6, y + fan * 0.55, 0.43 - 0.012 * j)); An = Vector((s * 0.75, y + fan * 0.95, 0.23)); T = Vector((s * 0.8, y + fan * 1.2, 0.0)); u, l = f"u{n}{j}", f"l{n}{j}"
            f.bone(u, H, Kn, "root"); f.bone(l, Kn, T, u)
            f.tube(limb, u, [H, H.lerp(Kn, 0.5) + Vector((0, 0, 0.03)), Kn], [0.042, 0.052, 0.036], 7, 0.8); f.ball(joint, u, Kn, 0.035, seg=8); f.tube(limb, l, [Kn, Kn.lerp(An, 0.45) + Vector((s * 0.015, 0, 0.012)), An], [0.033, 0.04, 0.028], 7, 0.8); f.tube(tip, l, [An, An.lerp(T, 0.5) + Vector((s * 0.012, 0, 0)), T], [0.027, 0.018, 0.003], 6)
    for x, y, r in ((0.2, 0.2, 0.034), (0.255, 0.165, 0.025), (0.22, 0.14, 0.02)):   # barnacles: permanent guests
        p, m = f.cast(body, (x, y, 2), (0, 0, -1)); e = Vector((0, 0, 1)).rotation_difference(m).to_euler(); e = [math.degrees(v) for v in e]; f.lathe(f.mat("#e9e2d2", "horn"), "root", [(r, -0.008), (r * 0.9, r * 0.4), (r * 0.55, r * 0.95), (r * 0.42, r * 0.95)], p, e, 9); f.lathe(bk, "root", [(r * 0.45, r * 0.8), (0, r * 0.75)], p, e, 9)
    f.face, f.facer = (0, -0.25, 0.55), 0.34; I = 4.0

    def legs(t, a, k=1):   # a wave from front to back; the feet travel along x
        o = {}
        for s, n in ((-1, "L"), (1, "R")):
            for j in range(4):
                p = 0.25 * j + (0.5 if s > 0 else 0); w = up(-cos(t, k, p)); x = -sin(t, k, p)
                o[f"u{n}{j}"] = {"r": (0, -s * a * 0.75 * w + 0.12 * a * x, 0)}; o[f"l{n}{j}"] = {"r": (0, a * x + s * a * 0.3 * w, 0)}
        return o
    # held up, the flat of the hand to you, half open
    snap = lambda t, k, a: {"clawL": {"r": (-62, 0, 72)}, "clawR": {"r": (-62, 0, -72)}, "pinL": {"r": (24 - a * up(sin(t, k)), 0, 0)}, "pinR": {"r": (24 - a * up(sin(t, k, 0.5)), 0, 0)}}
    mouth = lambda t, k: {"mouL": {"r": (0, 0, 9 * sin(t, k))}, "mouR": {"r": (0, 0, -9 * sin(t, k))}}

    def idle(t):
        g = curve(t, (0.5, 0), (0.56, 1), (0.8, 1), (0.88, 0)); q = sin(t, 12) * g
        return merge({"root": {"l": (0, 0, 0.012 * sin(t, 2)), "r": (0, 3 * q, 0)}, "eyeL": {"r": (7 * sin(t, 2, 0.1), 8 * sin(t), 0)}, "eyeR": {"r": (7 * sin(t, 2, 0.35), 8 * sin(t, 1, 0.12), 0)}, "feeL": {"r": (14 * sin(t, 4), 0, 12 * sin(t, 3))}, "feeR": {"r": (14 * sin(t, 4, 0.3), 0, 12 * sin(t, 3, 0.4))},
            "armL": {"r": (5 * sin(t, 2) - 20 * g, -20, 8 - 8 * q)}, "armR": {"r": (5 * sin(t, 2, 0.3) - 20 * g, 20, -8 - 8 * q)}, "uR1": {"r": (0, -16 * up(tw(t, I, 0.8, 1.6, 2)), 0)}}, snap(t, 8, 8 + 18 * g), mouth(t, 8), f.lids(blink(t, I, 0.9), ("lidL",)), f.lids(blink(t, I, 1.05, 3.6), ("lidR",)))

    def walk(t, a=20, b=0.014):
        return merge(legs(t, a), {"root": {"l": (0, 0, b * sin(t, 2)), "r": (0, 2.5 * sin(t, 2, 0.2), 2 * sin(t))}, "eyeL": {"r": (5 * sin(t, 2), 10 + 4 * sin(t, 2, 0.1), 0)}, "eyeR": {"r": (5 * sin(t, 2, 0.2), 10 + 4 * sin(t, 2, 0.2), 0)}, "armL": {"r": (5 * sin(t, 2) - 4, -18, 8)}, "armR": {"r": (5 * sin(t, 2, 0.4) - 4, 18, -8)}, "feeL": {"r": (8 * sin(t, 2), 0, 0)}, "feeR": {"r": (8 * sin(t, 2, 0.3), 0, 0)}}, snap(t, 1, 16), mouth(t, 2))
    f.clip("Idle", I, idle); f.clip("Walk", 0.7, walk); f.clip("Run", 0.45, lambda t: merge(walk(t, 28, 0.03), {"armL": {"r": (-14, 0, 0)}, "armR": {"r": (-14, 0, 0)}}))
    f.views = ((24, 18, "Idle", 0.02, 0), (12, 8, "Idle", 0.02, 1), (0, 8, "Walk", 0.0, 0), (0, 8, "Walk", 0.35, 0), (155, 30, "Idle", 0.5, 0), (-40, 34, "Idle", 0.68, 0), (0, 8, "Walk", 0.7, 0), (75, 14, "Run", 0.5, 0))
    return f


# ============================================================================================================ snail
def snail():
    """No relation. It just likes you."""
    f = Crit("snail", 0.98, 1.1, (0, 1, 0), 0.1); B = f.ball
    Y = (0.62, 0.36, 0.1, -0.16, -0.4); f.bone("root", (0, 0.1, 0.0), (0, 0.1, 0.1))
    for i, y in enumerate(Y): f.bone(f"b{i}", (0, y, 0.06), (0, y - 0.24, 0.08), "root")
    f.bone("neck", (0, -0.34, 0.14), (0, -0.5, 0.34), "root"); f.bone("head", (0, -0.52, 0.36), (0, -0.68, 0.4), "neck"); f.bone("shell", (0, 0.08, 0.2), (0, 0.12, 0.6), "root")
    sk = f.mat("#c3b27c", "slick", zones=[("#8d8a5c", ("grad", (0, 0.2, 1), 0.12, 0.5), 0, 0.06, 0.7), ("#6f6a48", ("spots", 0.06, 0.24), 0.4, 0.03, 0.5), ("#f3dfa6", ("ball", (0, -0.62, 0.3), (0.13, 0.16, 0.12)), 0.9, 0.04, 0.9), ("#ffb79a", ("ball", (0.12, -0.64, 0.37), (0.05, 0.07, 0.04), 1), 0.8, 0.01), ("#efd79a", ("grad", (0, 0, -1), -0.075, -0.03), 0, 0.03, 0.9)])
    P = [f.tube(sk, "root", [(0, 0.86, 0.02), (0, 0.66, 0.05), (0, 0.35, 0.085), (0, 0.02, 0.1), (0, -0.28, 0.1), (0, -0.46, 0.08)], [0.02, 0.09, 0.15, 0.17, 0.155, 0.12], 14, 0.55), f.tube(sk, "root", [(0, -0.12, 0.1), (0, -0.34, 0.16), (0, -0.47, 0.27), (0, -0.56, 0.36)], [0.13, 0.125, 0.115, 0.12], 12), B(sk, "root", (0, -0.61, 0.375), (0.135, 0.15, 0.115), (8, 0, 0), 16), B(sk, "root", (0, -0.69, 0.335), (0.09, 0.08, 0.07))]
    import mathutils
    for i in range(46):   # the frilled hem
        t = i / 45; s = -1 if i % 2 else 1; y = 0.72 - 1.2 * t; w = 0.17 * math.sin(math.pi * (0.13 + 0.77 * t)) ** 0.6 + 0.02; P.append(B(sk, "root", (0, y, 0.026), (w + 0.01, 0.06, 0.026), seg=12)); P.append(B(sk, "root", (s * w, y, 0.025), (0.036, 0.03, 0.028), seg=8))
    body = f.fuse(sk, ["b0", "b1", "b2", "b3", "b4", "neck", "head"], P, 0.0135, 3, 2600)
    # the shell: a tube wound up in the y-z plane, painted in bands that follow the coil
    cols = [f.mat(c, "shell", zones=[("#5d2a48", ("spots", 0.045, 0.16), 0.4, 0.02, 0.35)]) for c in ("#c9788c", "#ead8b8", "#86395a", "#d99a7c")]
    n, m, C = 84, 18, Vector((0, 0.17, 0.52)); turns = 2.85; bm = bmesh.new(); V = []
    for i in range(n + 1):
        u = i / n; a = -turns * 2 * math.pi * (1 - u) + R(-128); g = math.exp(-1.42 * (1 - u) * turns / 1.55); rad = 0.262 * g; tb = 0.164 * g; d = Vector((0, math.cos(a), math.sin(a))); c = C + d * rad + Vector((0.15 * (1 - g) ** 1.5, 0, 0)); row = []
        for j in range(m): k = 2 * math.pi * j / m; row.append(bm.verts.new(c + (d * math.cos(k) + Vector((1.12, 0, 0)) * math.sin(k)) * tb))
        V.append(row)
    band = [2, 1, 1, 0, 0, 1, 2, 3, 3, 3, 3, 3, 2, 1, 0, 0, 1, 1]
    for i in range(n):
        for j in range(m): bm.faces.new([V[i][j], V[i][(j + 1) % m], V[i + 1][(j + 1) % m], V[i + 1][j]]).material_index = band[j % len(band)]
    bm.faces.new(V[0]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); idx = [p.material_index for p in bm.faces]
    o = f._new(bm, cols[0], "shell")
    for c in cols[1:]: o.data.materials.append(f.mats[c][0])
    for p, q in zip(o.data.polygons, idx): p.material_index = q
    def ring(i): u = i / n; a = -turns * 2 * math.pi * (1 - u) + R(-128); g = math.exp(-1.42 * (1 - u) * turns / 1.55); return a, 0.262 * g, 0.15 * (1 - g) ** 1.5, 0.164 * g
    sut, per = [], n / turns
    for i in range(int(n - per) - 1, 6, -2):
        a, x1, y1, r1 = ring(i); _, x2, y2, r2 = ring(i + per); y1 /= 1.12; y2 /= 1.12; D = math.hypot(x2 - x1, y2 - y1); k = (r1 * r1 - r2 * r2 + D * D) / (2 * D); h = r1 * r1 - k * k
        if h <= 0: continue
        h = math.sqrt(h); ex, ey = (x2 - x1) / D, (y2 - y1) / D; q = max(((x1 + ex * k - ey * h * e, y1 + ey * k + ex * h * e) for e in (-1, 1)), key=lambda v: v[1]); sut.append((C + Vector((0, math.cos(a), math.sin(a))) * q[0] + Vector((q[1] * 1.12, 0, 0)), 0.0105 * (0.45 + 0.55 * i / n)))
    f.tube(cols[2], "shell", [q[0] for q in sut], [q[1] for q in sut], 5)
    a = R(-128); d = Vector((0, math.cos(a), math.sin(a))); lc = C + d * 0.262; lip = [lc + (d * math.cos(k) + Vector((1.12, 0, 0)) * math.sin(k)) * 0.168 for k in [2 * math.pi * j / 20 for j in range(21)]]
    f.tube(cols[1], "shell", lip, 0.02, 6); B(sk, "shell", lc + Vector((0, -0.02, 0.01)), (0.172, 0.05, 0.15), (-40, 0, 0), 14)
    dark = f.mat("#5a3a30", "matte")
    for s, q in ((-1, "L"), (1, "R")):
        P0 = [(s * 0.065, -0.61, 0.45), (s * 0.085, -0.635, 0.6), (s * 0.115, -0.66, 0.74), (s * 0.13, -0.67, 0.83)]
        f.bone("st" + q, P0[0], P0[1], "head"); f.bone("tip" + q, P0[1], P0[3], "st" + q); f.tube(sk, ["st" + q, "tip" + q], P0, [0.045, 0.03, 0.027, 0.036], 9)
        f.peeper(q, "tip" + q, (s * 0.133, -0.685, 0.885), 0.082, (s * 0.16, -1, -0.02), "#6b4a9a", "#2c1a4a", sk, 0.64, "#fffaf0", 40, 1.0, 14, 56)
        f.bone("fe" + q, (s * 0.06, -0.73, 0.33), (s * 0.09, -0.84, 0.27), "head"); f.tube(sk, "fe" + q, [(s * 0.055, -0.72, 0.335), (s * 0.075, -0.79, 0.31), (s * 0.09, -0.845, 0.27)], [0.026, 0.017, 0.018], 7)
    f.line(dark, "head", body, [(x, -1.2, 0.345 - 0.03 * math.cos(x * 17)) for x in (-0.085, -0.06, -0.03, 0, 0.03, 0.06, 0.085)], (0, 1, 0), 0.008)
    f.face, f.facer = (0, -0.6, 0.62), 0.4; I = 4.0
    wave = lambda t, a, k=1: {f"b{i}": {"l": (0, 0, a * up(sin(t, k, 0.2 * i))), "s": (1 + 0.05 * sin(t, k, 0.2 * i + 0.25), 1, 1 + a * 6 * sin(t, k, 0.2 * i))} for i in range(5)}
    stalk = lambda t, a, k=1, sp=0: {"stL": {"r": (a * sin(t, k), a * 0.9 * sin(t, k, 0.2) - sp, 0)}, "stR": {"r": (a * sin(t, k, 0.35), a * 0.9 * sin(t, k, 0.6) + sp, 0)}, "tipL": {"r": (a * 1.3 * sin(t, k, -0.2), a * sin(t, k, 0.0) - sp, 0)}, "tipR": {"r": (a * 1.3 * sin(t, k, 0.15), a * sin(t, k, 0.4) + sp, 0)}, "feL": {"r": (18 * sin(t, k * 2), 0, 0)}, "feR": {"r": (18 * sin(t, k * 2, 0.4), 0, 0)}}

    def idle(t):
        lk = curve(t, (0.35, 0), (0.42, 1), (0.62, 1), (0.7, 0)); g = curve(t, (0.74, 0), (0.78, 1), (0.84, 1), (0.92, 0))   # a tilt of the head; one eye pulled in and out again
        return merge(wave(t, 0.004), stalk(t, 6), {"neck": {"r": (-5 * sin(t), 0, 6 * sin(t, 1, 0.1))}, "head": {"r": (0, 16 * lk, 10 * lk)}, "shell": {"s": (1 + 0.012 * sin(t, 2),) * 3, "r": (1.5 * sin(t), 0, 0)}, "tipR": {"l": (-0.02 * g, 0, -0.13 * g)}}, f.lids(blink(t, I, 0.7, 2.1), ("lidL",)), f.lids(max(blink(t, I, 0.7, 2.1), 0.8 * g), ("lidR",)))
    walk = lambda t: merge(wave(t, 0.016, 2), stalk(t, 11), {"neck": {"r": (6 * sin(t, 1, 0.1), 0, 7 * sin(t)), "l": (0, -0.03 * sin(t), 0)}, "head": {"r": (-5 * sin(t, 1, 0.1), 0, -5 * sin(t))}, "shell": {"r": (4 * sin(t, 1, -0.15), 4 * sin(t), 0), "l": (0, 0.02 * sin(t, 1, 0.5), 0.006 * sin(t, 2))}})
    f.clip("Idle", I, idle); f.clip("Walk", 0.9, walk); f.clip("Run", 0.6, walk)
    return f


# ============================================================================================================ ducks
def feather(f, mat, bone, a, b, w, out, camber=0.12, n=4, thin=False):
    """one feather lying from a to b, w wide, its face towards out"""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); O = Vector(out); O = (O - d * O.dot(d)).normalized(); X = d.cross(O)
    W = [0.55, 0.95, 1.0, 0.72, 0.1] if n == 4 else [0.6, 1.0, 0.8, 0.1]
    if thin:   # only its outer face: for rows that lie on a body
        bm = bmesh.new(); V = [[bm.verts.new(a.lerp(b, i / n) + X * v * w * W[i] / 2 + O * camber * w * (1 - v * v)) for v in (-1, 0, 1)] for i in range(n + 1)]
        for i in range(n):
            for j in (0, 1): bm.faces.new([V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]])
        bm.normal_update()
        if sum(q.normal.dot(O) for q in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        return f._new(bm, mat, bone)
    return f.sheet(mat, bone, [[a.lerp(b, i / n) + X * v * w * W[i] / 2 + O * (camber * w * (1 - v * v) + 0.04 * w * math.sin(math.pi * i / n)) for v in (-1, 0, 1)] for i in range(n + 1)], 0.008)


def webfoot(f, mat, claw, bone, x, y, k=1.0, turn=0):
    """three toes and the skin between them; the ankle at (x, y)"""
    rt = lambda dx, dy, z: (x + k * (dx * math.cos(R(turn)) - dy * math.sin(R(turn))), y + k * (dx * math.sin(R(turn)) + dy * math.cos(R(turn))), z * k)
    toes = [(-0.085, -0.17), (0.0, -0.205), (0.085, -0.17)]
    for a, b in toes: f.tube(mat, bone, [rt(0, 0, 0.03), rt(a * 0.55, b * 0.5, 0.03), rt(a, b, 0.014)], [0.022 * k, 0.018 * k, 0.012 * k], 6); f.lathe(claw, bone, [(0.009 * k, 0), (0, 0.028 * k)], rt(a, b, 0.016), (100, 0, math.degrees(math.atan2(a, -b)) + turn), 5)
    R3 = [toes[0], (-0.045, -0.165), toes[1], (0.045, -0.165), toes[2]]; f.sheet(mat, bone, [[rt(a * q, b * q, 0.02 - 0.006 * q) for a, b in R3] for q in (0.12, 0.55, 0.96)], 0.01 * k); f.tube(mat, bone, [rt(0, 0.0, 0.03), rt(0, 0.06, 0.012)], [0.016 * k, 0.005 * k], 5)


def duck():
    """A mallard mother: brown, tidy, a daisy behind the ear, and she has counted them twice."""
    f = Crit("duck", 1.0, 1.25, (0, 1, -0.12), 0.12); B = f.ball
    f.bone("root", (0, 0.05, 0.28), (0, 0.05, 0.4)); f.bone("body", (0, 0.35, 0.36), (0, -0.2, 0.36), "root"); f.bone("neck", (0, -0.24, 0.46), (0, -0.33, 0.72), "body"); f.bone("head", (0, -0.34, 0.76), (0, -0.5, 0.84), "neck"); f.bone("jaw", (0, -0.47, 0.79), (0, -0.7, 0.76), "head"); f.bone("tail", (0, 0.48, 0.42), (0, 0.75, 0.52), "body")
    buff, dk = "#b58a56", "#4a3222"
    hen = f.mat(buff, "hen", zones=[("#d9bb8a", ("grad", (0, -0.2, -1), -0.28, -0.14), 0, 0.05, 0.8), ("#c08a52", ("ball", (0, -0.3, 0.42), (0.25, 0.2, 0.2)), 0.9, 0.05, 0.8), ("#8a623a", ("grad", (0, 0.3, 1), 0.52, 0.72), 0, 0.06, 0.55)])
    hd = f.mat("#c9a26c", "feather", flow=(0, 0.5, -0.9), zones=[("#a57a48", ("grad", (0, 0, -1), -0.62, -0.5), 0, 0.05), (dk, ("ball", (0, -0.33, 0.965), (0.085, 0.2, 0.07)), 0.5, 0.03, 0.9), (dk, ("ball", (0.13, -0.36, 0.858), (0.06, 0.19, 0.02), 1), 0.6, 0.015, 0.95), ("#ecd2a2", ("ball", (0.13, -0.4, 0.9), (0.06, 0.11, 0.018), 1), 0.7, 0.01, 0.9), ("#ead0a4", ("ball", (0, -0.4, 0.72), (0.09, 0.1, 0.07)), 0.9, 0.03, 0.8)])
    body = f.fuse(hen, ["body", "neck", "tail"], [B(hen, "root", (0, 0.1, 0.37), (0.255, 0.42, 0.21), (-4, 0, 0), 18), B(hen, "root", (0, -0.17, 0.39), (0.225, 0.24, 0.215), seg=16), B(hen, "root", (0, 0.43, 0.42), (0.15, 0.24, 0.12), (12, 0, 0)), f.tube(hen, "root", [(0, -0.2, 0.42), (0, -0.28, 0.54), (0, -0.325, 0.65)], [0.19, 0.145, 0.115], 14), B(hen, "root", (-0.1, 0.1, 0.22), (0.1, 0.12, 0.09)), B(hen, "root", (0.1, 0.1, 0.22), (0.1, 0.12, 0.09))], 0.016, 5, 1300)
    P = [f.tube(hd, "head", [(0, -0.315, 0.6), (0, -0.335, 0.7), (0, -0.35, 0.8)], [0.126, 0.108, 0.11], 14), B(hd, "head", (0, -0.375, 0.86), (0.13, 0.15, 0.12), seg=18), B(hd, "head", (0, -0.47, 0.835), (0.075, 0.08, 0.07))] + [B(hd, "head", (s * 0.07, -0.42, 0.815), (0.08, 0.1, 0.075)) for s in (-1, 1)]
    for i in range(13):   # a ruff where the neck feathers lie over the breast
        k = 2 * math.pi * i / 13; d = Vector((math.cos(k), math.sin(k), 0)); p = Vector((0, -0.31, 0.63)) + d * 0.1; P.append(f.lock(hd, "head", p, p + d * (0.066 + 0.1 * up(d.y)) + Vector((0, 0.03, -0.115 - 0.02 * (i % 2) + 0.09 * up(d.y))), 0.042))
    P += [f.lock(hd, "head", (x, -0.27, 0.95), (x * 1.6, -0.17, 0.955 - abs(x)), 0.03) for x in (-0.03, 0, 0.03)]
    head = f.fuse(hd, ["neck", "head"], P, 0.0125, 3, 1450); f.rigid(head, "head", (0, -0.4, 0.88), (0.2, 0.22, 0.14))
    # the bill: a proper spoon, with a smile built in
    bill = f.mat("#e8791e", "horn", zones=[("#5d3a22", ("ball", (0, -0.6, 0.86), (0.05, 0.13, 0.05)), 0.7, 0.03, 0.85), ("#8a4a1c", ("spots", 0.05, 0.16), 0.5, 0.02, 0.6)])
    top = f.fuse(bill, "head", [B(bill, "head", (0, -0.5, 0.832), (0.074, 0.075, 0.046), (14, 0, 0)), B(bill, "head", (0, -0.6, 0.812), (0.066, 0.1, 0.027), (6, 0, 0)), B(bill, "head", (0, -0.685, 0.806), (0.083, 0.075, 0.02), (-3, 0, 0), 16)], 0.0085, 3, 420)
    B(f.mat("#5d3a22", "horn"), "head", (0, -0.75, 0.806), (0.02, 0.014, 0.013), (0, 0, 0), 8)
    f.line(f.mat("#6b3512", "matte"), "head", top, [(0.4 * math.sin(a), -0.56 - 0.4 * math.cos(a), 0.797 + 0.02 * (abs(a) / 1.5) ** 3) for a in [R(x) for x in range(-86, 87, 14)]], ("to", (0, -0.56, 0.797)), 0.0045)
    f.sheet(f.mat("#c9621a", "horn"), "jaw", [[(x * w, y, z - 0.02 * (1 - x * x)) for x in (-1, -0.5, 0, 0.5, 1)] for y, w, z in ((-0.47, 0.062, 0.797), (-0.56, 0.054, 0.79), (-0.66, 0.066, 0.785), (-0.71, 0.056, 0.79), (-0.735, 0.026, 0.796))], 0.01)
    f.ball(f.mat("#d9574a", "skin"), "jaw", (0, -0.6, 0.788), (0.036, 0.1, 0.01), seg=8)
    claw = f.mat("#4a2a18", "horn"); org = f.mat("#ee7a1c", "skin", zones=[("#a84a12", ("spots", 0.045, 0.2), 0.5, 0.02, 0.5)])
    wing, prim, blue, wh, blk = f.mat("#9a7044", "hen"), f.mat("#5e4530", "feather"), f.mat("#2f5fd0", "feather", zones=[("#5a3fc0", ("grad", (0, 1, 0.3), 0.3, 0.45), 0, 0.02)]), f.mat("#f3ead8", "feather"), f.mat("#2a2230", "feather")
    for s, n in ((-1, "L"), (1, "R")):
        f.peeper(n, "head", (s * 0.098, -0.42, 0.878), 0.047, (s * 1, -0.75, 0.06), "#5a3216", "#1a0d08", hd, 0.62, open_=58, wide=60, seg=14)
        f.dot(claw, "head", top, (s * 0.022, -0.575, 1.2), (0, 0, -1), (0.006, 0.013, 0.003), 6)
        w = "wing" + n; f.bone(w, (s * 0.2, -0.12, 0.48), (s * 0.24, 0.3, 0.44), "body"); O = (s, 0.05, 0.45)
        f.fuse(wing, w, [B(wing, w, (s * 0.215, 0.0, 0.42), (0.055, 0.21, 0.135), (0, s * -10, s * -4), 14), B(wing, w, (s * 0.212, 0.2, 0.43), (0.045, 0.2, 0.105), (6, s * -12, s * 5), 14)], 0.014, 3, 260)
        for i in range(4): feather(f, prim, w, (s * (0.205 - 0.012 * i), 0.26, 0.47 - 0.012 * i), (s * (0.075 + 0.025 * i), 0.7 - 0.055 * i, 0.545 - 0.03 * i), 0.085, (s, 0.4, 0.5))
        for i in range(5): y = 0.12 + 0.052 * i; feather(f, wh, w, (s * 0.262, y - 0.02, 0.41), (s * (0.243 - 0.012 * i), y + 0.155, 0.335 + 0.012 * i), 0.082, O, n=3, thin=True); feather(f, blk, w, (s * 0.267, y - 0.03, 0.413), (s * (0.25 - 0.012 * i), y + 0.128, 0.345 + 0.012 * i), 0.078, O, n=3, thin=True); feather(f, blue, w, (s * 0.273, y - 0.04, 0.415), (s * (0.256 - 0.012 * i), y + 0.108, 0.352 + 0.012 * i), 0.076, O, n=3, thin=True)
        for r0, (y0, z0, m) in enumerate(((0.03, 0.4, 5), (-0.07, 0.45, 5), (0.0, 0.515, 5))):
            for i in range(m): y = y0 + 0.068 * i; feather(f, wing, w, (s * (0.27 - 0.035 * r0 - 0.004 * i), y - 0.05, z0 + 0.03), (s * (0.27 - 0.03 * r0 - 0.012 * i), y + 0.105, z0 - 0.035 + 0.01 * i), 0.1, (s, 0, 0.3 + 0.5 * r0), n=3, thin=True)
        L = "leg" + n; f.bone(L, (s * 0.1, 0.08, 0.2), (s * 0.115, 0.1, 0.05), "root"); f.bone("foot" + n, (s * 0.115, 0.09, 0.045), (s * 0.12, -0.1, 0.02), L)
        f.tube(org, [L], [(s * 0.1, 0.08, 0.2), (s * 0.108, 0.1, 0.11), (s * 0.115, 0.085, 0.03)], [0.032, 0.024, 0.027], 8); webfoot(f, org, claw, "foot" + n, s * 0.115, 0.08, 1.05, s * 12)
    for i in range(7): x = (i - 3) / 3; feather(f, prim if i % 2 else wh, "tail", (x * 0.075, 0.5, 0.475 - 0.02 * abs(x)), (x * 0.17, 0.76 - 0.06 * abs(x), 0.56 - 0.035 * abs(x)), 0.08, (x * 0.5, -0.2, 1))
    f.bone("daisy", (0.1, -0.3, 0.95), (0.12, -0.28, 1.0), "head"); p, m = f.cast(head, (0.5, -0.33, 1.3), (-0.42, 0.03, -0.38)); m = (m + Vector((0.2, -0.75, 0.2))).normalized(); X = m.cross(Vector((0, 0, 1))).normalized(); Y = m.cross(X); p = p + m * 0.018
    pet = f.mat("#fbf6ee", "matte", zones=[("#f3d9e2", ("ball", tuple(p), 0.04), 0.9, 0.01, 0.8)])
    for i in range(9): k = 2 * math.pi * i / 9; d = X * math.cos(k) + Y * math.sin(k); feather(f, pet, "daisy", p + d * 0.012, p + d * 0.072 + m * 0.008, 0.034, m, 0.1, 3)
    f.dot(f.mat("#f2b41c", "fruit"), "daisy", head, p + m * 0.3, -m, (0.024, 0.024, 0.02), 9, -1.2)
    f.face, f.facer = (0, -0.42, 0.82), 0.27; I = 5.0
    quack = lambda t, *at: max(curve(t, (a, 0), (a + 0.025, 1), (a + 0.05, 0.9), (a + 0.08, 0)) for a in at)

    def idle(t):
        q = quack(t, 0.16, 0.25, 0.7); lk = curve(t, (0.32, 0), (0.37, 1), (0.48, 1), (0.53, -1), (0.64, -1), (0.69, 0)); rf = tw(t, I, 3.95, 4.7, 5); br = sin(t, 2)
        return merge({"body": {"s": (1 + 0.012 * br, 1, 1 + 0.012 * br), "r": (-1.5 * q, 0, 2.5 * rf)}, "neck": {"r": (3 * br * 0.5 - 7 * q, 0, 14 * lk), "l": (0, -0.012 * q, 0.012 * q)}, "head": {"r": (-5 * q, 9 * lk, 24 * lk)}, "jaw": {"r": (26 * q, 0, 0)}, "tail": {"r": (0, 0, 20 * tw(t, I, 2.6, 3.5, 4) + 16 * rf)},
            "wingL": {"r": (0, 12 * abs(rf), 5 * rf)}, "wingR": {"r": (0, -12 * abs(rf), 5 * rf)}}, f.lids(blink(t, I, 0.4, 2.3, 3.2)))

    def walk(t, a=24, w=8, sp=0):
        x, c = sin(t), cos(t)
        st = lambda p: {"r": (a * sin(t, 1, p), 0, 0), "l": (0, 0, 0.045 * up(-cos(t, 1, p)))}; ft = lambda p: {"r": (-a * sin(t, 1, p) + 26 * up(-cos(t, 1, p)), 0, 0)}
        return merge({"root": {"r": (0, w * c, 5 * x), "l": (0.02 * -c, 0, 0.012 * abs(c))}, "legL": st(0), "legR": st(0.5), "footL": ft(0), "footR": ft(0.5)}, {"legL": {"r": (0, -w * c, 0)}, "legR": {"r": (0, -w * c, 0)}},
            {"neck": {"r": (6 * sin(t, 2, 0.1), -w * 0.5 * c, -3 * x), "l": (0, -0.014 * sin(t, 2, 0.1), 0)}, "head": {"r": (-6 * sin(t, 2, 0.1), -w * 0.4 * c, -3 * x)}, "tail": {"r": (0, 0, -14 * sin(t, 1, 0.15))}, "wingL": {"r": (0, sp * (0.6 + 0.4 * sin(t, 2)), 0)}, "wingR": {"r": (0, -sp * (0.6 + 0.4 * sin(t, 2)), 0)}})
    f.clip("Idle", I, idle); f.clip("Walk", 0.62, walk); f.clip("Run", 0.4, lambda t: merge(walk(t, 32, 10, 34), {"neck": {"r": (14, 0, 0)}, "head": {"r": (-14, 0, 0)}, "jaw": {"r": (10 + 10 * sin(t), 0, 0)}}))
    return f


def duckling():
    """Follows mother. Is sure this is the way."""
    f = Crit("duckling", 0.62, 1.7, (0, 0.6, -0.8), 0.08); B = f.ball; rn = random.Random(2)
    f.bone("root", (0, 0.03, 0.15), (0, 0.03, 0.25)); f.bone("body", (0, 0.12, 0.2), (0, -0.05, 0.24), "root"); f.bone("head", (0, -0.07, 0.34), (0, -0.13, 0.46), "body"); f.bone("jaw", (0, -0.2, 0.408), (0, -0.3, 0.4), "head")
    dn = f.mat("#ffca45", "fur", zones=[("#6b4a26", ("ball", (0, 0.16, 0.36), (0.1, 0.24, 0.13)), 0.8, 0.05, 0.85), ("#6b4a26", ("ball", (0, -0.05, 0.56), (0.065, 0.16, 0.065)), 0.8, 0.03, 0.85), ("#6b4a26", ("ball", (0.13, -0.08, 0.45), (0.04, 0.12, 0.012), 1), 0.8, 0.01, 0.8), ("#ffe7a0", ("ball", (0, -0.14, 0.2), (0.13, 0.12, 0.13)), 0.9, 0.04, 0.9)], vary=0.7)
    P = [B(dn, "root", (0, 0.05, 0.21), (0.145, 0.18, 0.135), (-6, 0, 0), 16), B(dn, "root", (0, -0.05, 0.25), (0.12, 0.12, 0.12)), B(dn, "root", (0, -0.075, 0.33), (0.09, 0.09, 0.08)), B(dn, "root", (0, -0.1, 0.435), (0.142, 0.135, 0.125), seg=16)] + [B(dn, "root", (s * 0.075, -0.15, 0.4), (0.07, 0.065, 0.058)) for s in (-1, 1)]
    P += [f.lock(dn, "root", (x, -0.07, 0.53), (x * 2.2 + 0.01, -0.01, 0.605 - abs(x)), 0.022, (0, -0.012, 0.008)) for x in (-0.025, 0.0, 0.028)] + [f.lock(dn, "root", (x, 0.18, 0.25), (x * 1.5, 0.29, 0.3 - abs(x)), 0.035) for x in (-0.03, 0, 0.03)]
    for i in range(26):
        a = rn.uniform(0, 6.28); z = rn.uniform(-0.6, 0.75); q = math.sqrt(1 - z * z); d = Vector((q * math.cos(a), q * math.sin(a), z)); p = Vector((0, 0.05, 0.21)) + Vector((d.x * 0.138, d.y * 0.17, d.z * 0.125))
        if abs(p.x) > 0.085 and -0.08 < p.y < 0.17: continue   # the wings lie here
        P.append(f.lock(dn, "root", p, p + Vector((0, 0.05, -0.03)) + d * 0.014, 0.02))
    body = f.fuse(dn, ["body", "head"], P, 0.0105, 2, 1500); f.rigid(body, "head", (0, -0.12, 0.45), (0.16, 0.17, 0.13))
    bill = f.mat("#e07f2a", "horn", zones=[("#7a4a26", ("ball", (0, -0.24, 0.45), (0.03, 0.07, 0.03)), 0.8, 0.01, 0.6)])
    f.fuse(bill, "head", [B(bill, "head", (0, -0.225, 0.42), (0.044, 0.04, 0.026), (14, 0, 0)), B(bill, "head", (0, -0.262, 0.411), (0.036, 0.045, 0.014)), B(bill, "head", (0, -0.292, 0.41), (0.042, 0.03, 0.011))], 0.0055, 2, 200)
    f.sheet(f.mat("#c8641e", "horn"), "jaw", [[(x * w, y, 0.4 - 0.014 * (1 - x * x)) for x in (-1, 0, 1)] for y, w in ((-0.2, 0.036), (-0.26, 0.03), (-0.305, 0.022))], 0.007)
    org, claw = f.mat("#d8762a", "skin"), f.mat("#5a3218", "horn")
    for s, n in ((-1, "L"), (1, "R")):
        f.peeper(n, "head", (s * 0.092, -0.165, 0.452), 0.042, (s * 0.72, -1, 0.05), "#3a2010", "#120806", dn, 0.78, open_=60, wide=66, seg=12)
        f.bone("wing" + n, (s * 0.125, -0.02, 0.26), (s * 0.17, 0.1, 0.22), "body"); f.fuse(dn, "wing" + n, [B(dn, "root", (s * 0.133, 0.03, 0.235), (0.032, 0.08, 0.054), (-14, 0, s * -8)), f.lock(dn, "root", (s * 0.133, 0.05, 0.225), (s * 0.158, 0.16, 0.215), 0.03), f.lock(dn, "root", (s * 0.133, 0.04, 0.205), (s * 0.155, 0.13, 0.178), 0.024)], 0.008, 2, 180)
        f.bone("leg" + n, (s * 0.06, 0.02, 0.1), (s * 0.06, 0.02, 0.02), "root"); f.tube(org, "leg" + n, [(s * 0.055, 0.03, 0.11), (s * 0.06, 0.035, 0.02)], [0.017, 0.015], 6); webfoot(f, org, claw, "leg" + n, s * 0.06, 0.03, 0.6, s * 12)
    f.face, f.facer = (0, -0.14, 0.42), 0.2; I = 3.0

    def idle(t):
        p = max(curve(t, (a, 0), (a + 0.03, 1), (a + 0.08, 0)) for a in (0.2, 0.3, 0.8)); lk = curve(t, (0.42, 0), (0.47, 1), (0.6, 1), (0.66, 0))
        return merge({"body": {"s": (1 + 0.02 * sin(t, 3), 1, 1 + 0.02 * sin(t, 3))}, "head": {"r": (-14 * p, 20 * lk, 22 * lk), "l": (0, 0, 0.012 * p)}, "jaw": {"r": (30 * p, 0, 0)}, "wingL": {"r": (0, 26 * abs(tw(t, I, 0.6, 1.2, 3)), 0)}, "wingR": {"r": (0, -26 * abs(tw(t, I, 0.6, 1.2, 3)), 0)}}, f.lids(blink(t, I, 1.3, 2.6)))

    def walk(t, a=26, w=10, fl=10):
        c = cos(t); st = lambda p: {"r": (a * sin(t, 1, p), -w * c, 0), "l": (0, 0, 0.03 * up(-cos(t, 1, p)))}
        return {"root": {"r": (4, w * c, 7 * sin(t)), "l": (0, 0, 0.012 * abs(c))}, "legL": st(0), "legR": st(0.5), "head": {"r": (-4 + 6 * sin(t, 2), -w * 0.8 * c, -7 * sin(t))}, "wingL": {"r": (0, fl * (1 + sin(t, 2)), 0)}, "wingR": {"r": (0, -fl * (1 + sin(t, 2)), 0)}}
    f.clip("Idle", I, idle); f.clip("Walk", 0.42, walk); f.clip("Run", 0.3, lambda t: merge(walk(t, 42, 12, 36), {"head": {"r": (-8, 0, 0)}, "jaw": {"r": (14 + 10 * sin(t), 0, 0)}}))
    return f


# ============================================================================================================ cow
def cow():
    """Lives here, actually: there is a house key on the collar, next to the bell."""
    f = Crit("cow", 1.62, 0.8, (0, 0.6, -0.8), 0.45); B = f.ball
    f.bone("root", (0, 0.4, 0.95), (0, 0.75, 0.98)); f.bone("chest", (0, 0.1, 0.95), (0, -0.3, 0.98), "root"); f.bone("neck", (0, -0.4, 1.06), (0, -0.68, 1.22), "chest"); f.bone("head", (0, -0.72, 1.27), (0, -1.1, 1.14), "neck"); f.bone("jaw", (0, -0.86, 1.12), (0, -1.14, 1.03), "head")
    f.bone("t1", (0, 0.93, 1.12), (0, 1.02, 0.85), "root"); f.bone("t2", (0, 1.02, 0.82), (0, 1.04, 0.5), "t1"); f.bone("bell", (0, -0.64, 0.98), (0, -0.66, 0.85), "neck")
    for s, n in ((-1, "L"), (1, "R")): f.bone("ear" + n, (s * 0.15, -0.72, 1.35), (s * 0.4, -0.7, 1.33), "head")
    legbones(f, ((0.19, -0.22, 0.72), (0.195, -0.2, 0.42), (0.195, -0.19, 0.12), (0.195, -0.28, 0.04)), ((0.2, 0.72, 0.78), (0.215, 0.66, 0.46), (0.205, 0.77, 0.14), (0.205, 0.67, 0.04)))
    W, K_, pk = "#efe8da", "#2b2526", "#e8a096"
    pat = lambda c, r_, k=1.0: (K_, ("ball", c, r_), 0.12, 0.16, k)
    coat = f.mat(W, "short", vary=0.55, zones=[("#d8c8ae", ("under", -0.3, -0.9), 0, 0.1, 0.6), pat((0.3, 0.12, 1.12), (0.3, 0.27, 0.3)), pat((-0.3, 0.42, 1.08), (0.26, 0.32, 0.27)), pat((0.28, 0.72, 0.92), (0.2, 0.2, 0.3)), pat((-0.3, -0.16, 0.9), (0.2, 0.17, 0.25)), pat((0, 0.86, 1.2), (0.16, 0.16, 0.14)), pat((-0.21, 0.72, 0.5), (0.14, 0.14, 0.1)), pat((0.2, -0.2, 0.5), (0.14, 0.12, 0.09)), pat((0.05, -0.38, 1.28), (0.22, 0.2, 0.17)),
        (K_, ("ball", (0.17, -0.8, 1.33), (0.135, 0.24, 0.19), 1), 0.12, 0.045), (K_, ("ball", (0.36, -0.7, 1.34), (0.22, 0.12, 0.1), 1), 0.2, 0.02), (pk, ("ball", (0, -1.2, 1.08), (0.2, 0.135, 0.15)), 0.35, 0.04), ("#b86a60", ("ball", (0.07, -1.26, 1.145), (0.047, 0.08, 0.04), 1), 0.7, 0.01, 0.8), ("#2a1414", ("ball", (0.072, -1.26, 1.143), (0.029, 0.08, 0.021), 1), 0.25, 0.006)])
    Pp = [B(coat, "root", (0, 0.5, 0.98), (0.33, 0.45, 0.33), seg=18), B(coat, "root", (0, 0.2, 0.92), (0.36, 0.45, 0.345), seg=18), B(coat, "root", (0, -0.14, 0.95), (0.3, 0.33, 0.33), seg=16), B(coat, "root", (0, -0.28, 1.0), (0.24, 0.26, 0.29)), B(coat, "root", (0, 0.4, 1.24), (0.1, 0.5, 0.06)), B(coat, "root", (0, -0.16, 1.24), (0.13, 0.2, 0.09)), B(coat, "root", (0, 0.86, 1.12), (0.12, 0.12, 0.1)),
          f.tube(coat, "root", [(0, -0.24, 1.05), (0, -0.46, 1.13), (0, -0.7, 1.24)], [0.27, 0.215, 0.165], 14), f.tube(coat, "root", [(0, -0.34, 0.8), (0, -0.52, 0.94), (0, -0.68, 1.08)], [0.08, 0.075, 0.04], 9, 1.5),
          B(coat, "root", (0, -0.8, 1.3), (0.165, 0.19, 0.17), (20, 0, 0), 16), B(coat, "root", (0, -0.97, 1.2), (0.128, 0.2, 0.13), (28, 0, 0), 16), B(coat, "root", (0, -1.15, 1.105), (0.158, 0.115, 0.115), (10, 0, 0), 16), B(coat, "root", (0, -1.08, 1.02), (0.11, 0.13, 0.055)), B(coat, "root", (0, -0.74, 1.45), (0.1, 0.08, 0.05))]
    for s in (-1, 1):
        Pp += [B(coat, "root", (s * 0.2, 0.78, 1.17), (0.09, 0.11, 0.08)), B(coat, "root", (s * 0.18, 0.7, 0.8), (0.165, 0.23, 0.29)), B(coat, "root", (s * 0.19, -0.2, 0.84), (0.13, 0.17, 0.25)), B(coat, "root", (s * 0.1, -0.9, 1.37), (0.075, 0.085, 0.05)), B(coat, "root", (s * 0.085, -0.88, 1.15), (0.075, 0.15, 0.1)), B(coat, "root", (s * 0.075, -1.23, 1.135), (0.065, 0.05, 0.055)),
            f.tube(coat, "root", [(s * 0.19, -0.21, 0.76), (s * 0.196, -0.2, 0.58), (s * 0.196, -0.205, 0.42), (s * 0.196, -0.185, 0.25), (s * 0.196, -0.2, 0.09)], [0.125, 0.088, 0.08, 0.055, 0.07], 10), f.tube(coat, "root", [(s * 0.2, 0.7, 0.74), (s * 0.216, 0.65, 0.54), (s * 0.214, 0.72, 0.42), (s * 0.206, 0.765, 0.25), (s * 0.206, 0.745, 0.09)], [0.16, 0.1, 0.078, 0.056, 0.07], 10),
            f.tube(coat, "root", [(s * 0.13, -0.73, 1.36), (s * 0.23, -0.725, 1.37), (s * 0.33, -0.715, 1.345), (s * 0.41, -0.7, 1.31)], [0.042, 0.06, 0.056, 0.012], 9, 1.25)]
        for i in range(3): Pp.append(f.lock(coat, "root", (s * (0.27 + 0.04 * i), -0.73, 1.31), (s * (0.31 + 0.045 * i), -0.75, 1.235), 0.02))
    body = f.fuse(coat, ["root", "chest", "neck", "head", "jaw", "earL", "earR"] + [q + i for q in QUAD for i in "123"], Pp, 0.0245, 3, 3600); f.rigid(body, "head", (0, -1.0, 1.25), (0.27, 0.32, 0.26), ("ear", "jaw"))
    for q in QUAD: f.rigid(body, q + "3", (-0.2 if q[1] == "L" else 0.2, -0.2 if q[0] == "F" else 0.745, 0.02), (0.13, 0.16, 0.11))
    hoof, horn, pink, dark, hair = f.mat("#33291f", "horn"), f.mat("#e6d6b0", "horn", zones=[("#5a4634", ("grad", (0, 0, 1), 1.55, 1.62), 0, 0.02)]), f.mat(pk, "skin"), f.mat("#2a1a1a", "matte"), f.mat("#f4ead6", "fur", flow=(0, -0.3, -1))
    for s, n in ((-1, "L"), (1, "R")):
        f.peeper(n, "head", (s * 0.128, -0.945, 1.315), 0.064, (s * 0.85, -1, 0.0), "#5a3216", "#1a0d08", coat, 0.72, open_=36, wide=60, seg=14)
        L = Vector((s * 0.85, -1, 0)).normalized(); X = L.cross(Vector((0, 0, 1)))
        for k in range(4): q = Quaternion(X, R(38)) @ L; q = (q + X * (k - 1.5) * 0.42).normalized(); p = Vector((s * 0.128, -0.945, 1.315)) + q * 0.068; f.tube(dark, "lid" + n, [p, p + q * 0.03 + Vector((0, 0, 0.004)), p + q * 0.05 + Vector((0, 0, 0.022))], [0.007, 0.005, 0.0015], 4)
        f.ball(pink, "ear" + n, (s * 0.285, -0.772, 1.345), (0.085, 0.014, 0.036), (0, s * 14, s * 6), 10)
        f.tube(horn, "head", [(s * 0.085, -0.735, 1.44), (s * 0.15, -0.74, 1.485), (s * 0.19, -0.76, 1.545), (s * 0.19, -0.79, 1.61)], [0.038, 0.033, 0.023, 0.005], 9)
        for a in "FH":
            b = a + n + "3"; y = -0.215 if a == "F" else 0.73
            for k in (-1, 1): f.lathe(hoof, b, [(0.05, 0.0), (0.052, 0.012), (0.043, 0.085), (0.0, 0.09)], (s * 0.2 + k * 0.031, y - 0.02, 0.0), (0, 0, k * 8), 10, (0.72, 1.35, 1))
    for i in range(6): x = (i - 2.5) * 0.034; f.lock(hair, "head", (x * 0.8, -0.79, 1.49), (x * 1.7 + 0.01, -0.94 - 0.012 * (i % 2), 1.385 - 0.03 * (i % 3)), 0.03, (0, -0.03, 0.035))
    f.stick(f.line(dark, "head", body, [(0.4 * math.sin(a), -1.08 - 0.4 * math.cos(a), 1.056 - 0.012 * math.cos(2.4 * a)) for a in [R(x) for x in range(-66, 67, 6)]], ("to", (0, -1.08, 1.062)), 0.0075, lift=0.003), body)
    # udder, tail
    f.fuse(pink, "root", [B(pink, "root", (0, 0.46, 0.63), (0.16, 0.19, 0.12), seg=14)] + [f.tube(pink, "root", [(x, y, 0.56), (x * 1.15, y, 0.475)], [0.03, 0.02], 7) for x in (-0.07, 0.07) for y in (0.38, 0.53)], 0.016, 3, 420)
    f.tube(coat, ["t1", "t2"], [(0, 0.92, 1.14), (0, 0.99, 1.08), (0, 1.02, 0.92), (0, 1.025, 0.74), (0, 1.03, 0.58)], [0.04, 0.032, 0.024, 0.02, 0.022], 8); tf = f.mat(K_, "fur", flow=(0, 0, -1))
    f.fuse(tf, "t2", [f.lock(tf, "t2", (0.015 * math.cos(c), 1.03 + 0.015 * math.sin(c), 0.6), (0.05 * math.cos(c), 1.035 + 0.05 * math.sin(c), 0.37 + 0.03 * (i % 2)), 0.032, (0.03 * math.cos(c), 0.03 * math.sin(c), 0)) for i, c in enumerate([k * 1.257 for k in range(5)])], 0.012, 1, 260)
    # the collar, the bell, the key; the tag in the ear; breakfast
    red, gold = f.mat("#b8322a", "matte"), f.mat("#e0a52a", "metal"); ring = [f.cast(body, Vector((0, -0.57, 1.13)) + (Vector((1, 0, 0)) * math.cos(a) + Vector((0, 0.5, 0.86)) * math.sin(a)) * 0.6, (Vector((1, 0, 0)) * math.cos(a) + Vector((0, 0.5, 0.86)) * math.sin(a)) * -1)[0] for a in [2 * math.pi * k / 18 for k in range(19)]]
    f.tube(red, "neck", [Vector((0, -0.57, 1.13)) + (p - Vector((0, -0.57, 1.13))) * 1.015 for p in ring], 0.03, 7, 0.5); lo = min(ring, key=lambda p: p.z); y, z = lo.y - 0.02, lo.z - 0.03
    f.bones["bell"] = (Vector((0, y, z)), Vector((0, y, z - 0.1)), "neck"); f.tube(gold, "bell", [(0.02 * math.cos(a), y, z - 0.01 + 0.024 * math.sin(a)) for a in [k * math.pi / 5 for k in range(11)]], 0.006, 5)
    f.lathe(gold, "bell", [(0.0, -0.03), (0.032, -0.032), (0.044, -0.06), (0.05, -0.115), (0.068, -0.145), (0.06, -0.147), (0.0, -0.12)], (0, y, z), (0, 0, 0), 16); f.ball(dark, "bell", (0, y, z - 0.148), 0.02, seg=8)
    kx, st = -0.095, f.mat("#aeb6c2", "metal"); f.bone("key", (kx, y - 0.02, z + 0.005), (kx, y - 0.02, z - 0.1), "bell"); f.tube(st, "key", [(kx + 0.026 * math.cos(a), y - 0.03, z - 0.035 + 0.026 * math.sin(a)) for a in [k * math.pi / 5 for k in range(11)]], 0.008, 5); f.box(st, "key", (kx, y - 0.03, z - 0.105), (0.014, 0.01, 0.095), bevel=0.003); f.box(st, "key", (kx - 0.014, y - 0.03, z - 0.14), (0.024, 0.009, 0.012), bevel=0.002); f.box(st, "key", (kx - 0.012, y - 0.03, z - 0.117), (0.02, 0.009, 0.01), bevel=0.002)
    f.box(f.mat("#f2b81c", "matte"), "earR", (0.33, -0.785, 1.285), (0.07, 0.01, 0.085), (0, 10, 6), 0.012, 2); f.box(dark, "earR", (0.33, -0.792, 1.28), (0.036, 0.006, 0.01), (0, 10, 6), 0); f.box(dark, "earR", (0.33, -0.792, 1.3), (0.044, 0.006, 0.01), (0, 10, 6), 0)
    gr = f.mat("#5f9a34", "matte"); D0 = Vector((0.25, -1.36, 1.09)); f.tube(gr, "jaw", [(0.07, -1.2, 1.045), (0.13, -1.29, 1.04), (0.2, -1.345, 1.07), D0], [0.009, 0.008, 0.007, 0.006], 5); m = Vector((0.35, -1, 0.5)).normalized(); X = m.cross(Vector((0, 0, 1))).normalized(); Y = m.cross(X); pet = f.mat("#fbf6ee", "matte")
    for i in range(9): k = 2 * math.pi * i / 9; d = X * math.cos(k) + Y * math.sin(k); feather(f, pet, "jaw", D0 + d * 0.012, D0 + d * 0.07 + m * 0.01, 0.034, m, 0.1, 3)
    f.ball(f.mat("#f2b41c", "fruit"), "jaw", D0 + m * 0.01, 0.023, seg=9)
    f.q = 30; f.face, f.facer = (0, -0.95, 1.25), 0.42; I = 6.0

    def chew(t, k, a=1): return {"jaw": {"r": (6 * a * up(sin(t, k)), 0, 5 * a * cos(t, k)), "l": (0.016 * a * cos(t, k), 0, -0.012 * a * up(sin(t, k)))}}

    def idle(t):
        b = sin(t, 2); lk = curve(t, (0.42, 0), (0.48, 1), (0.66, 1), (0.74, 0)); c = 1 - curve(t, (0.4, 0), (0.43, 1), (0.68, 1), (0.72, 0))   # stops chewing to look at you
        return merge({"root": {"s": (1 + 0.012 * b, 1, 1 + 0.008 * b)}, "neck": {"r": (2 * b - 3 * lk, 0, 10 * lk)}, "head": {"r": (2 * sin(t, 2, 0.1), 12 * lk, 16 * lk)}, "bell": {"r": (3 * b, 7 * tw(t, I, 2.6, 4.2, 3), 0)}, "key": {"r": (4 * b, 12 * tw(t, I, 2.7, 4.5, 4), 0)},
            "earL": {"r": (0, 26 * tw(t, I, 0.9, 1.6, 2), 14 * tw(t, I, 0.9, 1.6, 2))}, "earR": {"r": (0, -26 * tw(t, I, 3.0, 3.7, 2), -14 * tw(t, I, 3.0, 3.7, 2))}, "t1": {"r": (3 * b, 12 * sin(t, 2) + 26 * tw(t, I, 4.4, 5.8, 2), 0)}, "t2": {"r": (0, 14 * sin(t, 2, -0.15) + 38 * tw(t, I, 4.55, 5.9, 2), 0)}}, chew(t, 9, c), f.lids(blink(t, I, 0.6, 2.75, 3.4, 5.3)))

    def walk(t, a=18, j=0.0):
        return merge(gait(f, t, a, 34 + 16 * j, 0.05 + 0.05 * j), chew(t, 1, 0.7), {"root": {"l": (0, 0, (0.014 + 0.03 * j) * sin(t, 2)), "r": (1.2 * sin(t, 2, 0.1), 2.6 * sin(t), 1.6 * sin(t))}, "chest": {"r": (0, -1.6 * sin(t), -2.4 * sin(t))}, "neck": {"r": (4.5 * sin(t, 2, 0.2) + 5, 0, 0)}, "head": {"r": (-3.5 * sin(t, 2, 0.25) - 3, -1 * sin(t), 0)}, "earL": {"r": (0, 7 * sin(t, 2), 0)}, "earR": {"r": (0, -7 * sin(t, 2), 0)},
            "bell": {"r": (9 * sin(t, 2, 0.1), 14 * sin(t), 0)}, "key": {"r": (8 * sin(t, 2, 0.3), 18 * sin(t, 1, 0.1), 0)}, "t1": {"r": (0, 12 * sin(t), 0)}, "t2": {"r": (0, 18 * sin(t, 1, -0.15), 0)}})
    f.clip("Idle", I, idle); f.clip("Walk", 1.15, walk); f.clip("Run", 0.62, lambda t: walk(t, 30, 1))
    return f


SIZES = {"duckling": 512}
MODELS = {k: v for k, v in list(globals().items()) if k in ("squirrel", "frog", "capybara", "crab", "snail", "duck", "duckling", "cow")}
if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    shots, outdir = None, os.path.abspath(ASSETS)
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    if "--out" in a: i = a.index("--out"); outdir = a[i + 1]; del a[i:i + 2]
    for n in a or list(MODELS):
        f = MODELS[n](); f.q = getattr(f, "q", 44); f.finish(outdir, SIZES.get(n, 1024), shots)
