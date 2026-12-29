"""City Fun Time's photo creatures, part C (2026-12-28): Polpo Cappuccino, Toiletto Turbino, Pizzaro Pigeonelli, Lampo Mothini,
Sushino Samurino, Capybara Supremo, and the street dog and cat. Modelled in code, baked, rigged, animated: theme/assets/mon-c-<id>.glb.

    python -I tools/slots.py blender tools/creatures_c.py -- [ids...] [--out DIR]

The kit is tools/figment_kit.py; Fig here adds painted layers (soft spots, gradients, freckles, stripes at full texture sharpness),
eyes that look about and blink, and smooth curves. Clips: Idle, Walk, Run (for the flyers: hover, fly, fly fast).
Dog and cat: the coat is painted in greys, and cft-world.js (coatOf) colours only what is grey: keep every other part warm or saturated.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import json  # noqa: E402
import struct  # noqa: E402

import bpy  # noqa: E402
import numpy as np  # noqa: E402
import figment_kit as K  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
R = math.radians
sin = lambda t, k=1, p=0.0: math.sin(2 * math.pi * (k * t + p))
cos = lambda t, k=1, p=0.0: math.cos(2 * math.pi * (k * t + p))
K.KINDS.update({"china": (0.14, 0.0, None, 0, 0), "gloss": (0.22, 0.0, "skin", 0.12, 0), "foam": (0.75, 0.0, "grain", 0.3, 0), "leaf": (0.55, 0.0, "weave", 0.2, 0),
                "gold": (0.22, 1.0, None, 0, 0), "coat": (0.85, 0.0, "fur", 0.8, 0), "crust": (0.75, 0.0, "crumple", 0.35, 0)})


def smooth(u): u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)


def hold(t, a, b, e=0.05):   # 0, eases to 1 between a and b, back to 0 (e = how long the easing takes, in clip time)
    return smooth((t - a) / e) * smooth((b - t) / e)


def blinks(t, *at, w=0.028):   # 1 = shut, around the given moments
    return max([0.0] + [max(0.0, 1 - abs(t - a) / w) ** 0.5 for a in at])


def curve(t, *ks):   # (time, value) keys, eased
    if t <= ks[0][0]: return ks[0][1]
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b: return x + (y - x) * smooth((t - a) / (b - a))
    return ks[-1][1]


def spline(pts, n):   # n points along a smooth curve through pts
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []; m = len(P) - 3
    for i in range(n):
        u = i / (n - 1) * m; k = min(int(u), m - 1); u -= k; a, b, c, d = P[k:k + 4]
        o.append(tuple(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)))
    return o


def lerps(ks, n):   # n values along a list of values
    o = []
    for i in range(n): u = i / (n - 1) * (len(ks) - 1); k = min(int(u), len(ks) - 2); o.append(ks[k] + (ks[k + 1] - ks[k]) * (u - k))
    return o


def shade(h, k): return "#" + "".join("%02x" % max(0, min(255, round(int(h[i:i + 2], 16) * k if k <= 1 else 255 - (255 - int(h[i:i + 2], 16)) / k))) for i in (1, 3, 5))


def turned(a, yaw):   # a turn of a degrees about the x axis of something that looks `yaw` degrees sideways
    e = (Matrix.Rotation(R(yaw), 3, "Z") @ Matrix.Rotation(R(a), 3, "X") @ Matrix.Rotation(R(-yaw), 3, "Z")).to_euler(); return tuple(math.degrees(x) for x in e)


class Fig(K.Fig):
    uvang, q, webp = 76, 95, 42   # webp = the quality of the colour picture in the file
    FAR = Vector((0, 0, 40))   # the eyelids are baked out there (or the dirt of being hidden sticks to them) and come home in _rig
    dirt = 0.35   # how far up the street's dirt reaches (1 = as the figments)

    def __init__(self, name, height): super().__init__("c-" + name, height); self.lay = {}; self.yaw = {}

    def mat(self, color, kind="paint", glow=0.0, wear=None, tag=""):
        key = f"{color}-{kind}-{glow}-{wear}{tag}"
        if key not in self.mats: super().mat(color, kind, glow, wear); k0 = f"{color}-{kind}-{glow}-{wear}"; m = self.mats.pop(k0); m[0].name = key; self.mats[key] = m
        return key

    # ---- painted layers on a material, in the figure's own coordinates; later ones lie on top
    def spot(self, mat, color, at, size, soft=0.35, amt=1.0, rough=0.0, scale=7.0): self.lay.setdefault(mat, []).append(("spot", color, Vector(at), size if isinstance(size, tuple) else (size,) * 3, soft, amt, rough, scale))
    def grad(self, mat, color, a, b, amt=1.0, rough=0.0, scale=7.0): self.lay.setdefault(mat, []).append(("grad", color, Vector(a), Vector(b), 0, amt, rough, scale))
    def dots(self, mat, color, scale, size, amt=1.0, soft=0.08): self.lay.setdefault(mat, []).append(("dots", color, size, None, soft, amt, 0, scale))
    def blot(self, mat, color, scale, above=0.55, soft=0.08, amt=1.0): self.lay.setdefault(mat, []).append(("blot", color, above, None, soft, amt, 0, scale))
    def hair(self, mat, dark, light, along=(5, 1, 3), fine=26, amt=0.4):   # strands: noise stretched along the body
        for c, a in ((dark, 0.53), (light, 0.56)): self.lay.setdefault(mat, []).append(("hair", c, a, Vector(along) * fine / 3 * (1 if c == dark else 1.2), 0.12, amt, 0, 1))
    def bars(self, mat, color, along, thr=0.3, soft=0.25, amt=1.0, rough=0.3, scale=5.0): self.lay.setdefault(mat, []).append(("bars", color, Vector(along), thr, soft, amt, rough, scale))

    def _nodes(self, key):
        h, self.h = self.h, self.h * self.dirt
        use = super()._nodes(key); self.h = h; L = self.lay.get(key)
        if not L: return use
        m, _, _, glow, _ = self.mats[key]; nt = m.node_tree; N, link = nt.nodes.new, nt.links.new
        em = next(n for n in nt.nodes if n.type == "EMISSION"); tc = N("ShaderNodeTexCoord").outputs["Object"]

        def mt(op, a, b=0.0, c=0.0, clamp=False):
            n = N("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
            for i, x in enumerate((a, b, c)):
                if isinstance(x, (int, float)): n.inputs[i].default_value = x
                else: link(x, n.inputs[i])
            return n.outputs[0]

        def noise(s): n = N("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = s; n.inputs["Detail"].default_value = 3; link(tc, n.inputs["Vector"]); return n.outputs["Fac"]

        def vec(op, a, b=None):
            n = N("ShaderNodeVectorMath"); n.operation = op; link(a, n.inputs[0])
            if b is not None: n.inputs[1].default_value = b
            return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT") else n.outputs[0]
        masks = []
        for kind, col, a, b, soft, amt, rough, scale in L:
            if kind == "spot": d = vec("LENGTH", vec("DIVIDE", vec("SUBTRACT", tc, a), b)); v = mt("DIVIDE", mt("SUBTRACT", 1.0, d), soft)
            elif kind == "grad": q = b - a; v = mt("DIVIDE", vec("DOT_PRODUCT", vec("SUBTRACT", tc, a), q), q.length_squared)
            elif kind == "dots": n = N("ShaderNodeTexVoronoi"); n.inputs["Scale"].default_value = scale; link(tc, n.inputs["Vector"]); v = mt("DIVIDE", mt("SUBTRACT", a, n.outputs["Distance"]), soft)
            elif kind == "hair": n = N("ShaderNodeVectorMath"); n.operation = "MULTIPLY"; link(tc, n.inputs[0]); n.inputs[1].default_value = b; q = N("ShaderNodeTexNoise"); q.inputs["Scale"].default_value = 1.0; q.inputs["Detail"].default_value = 2; q.inputs["Distortion"].default_value = 0.6; link(n.outputs[0], q.inputs["Vector"]); v = mt("DIVIDE", mt("SUBTRACT", q.outputs["Fac"], a), soft)
            elif kind == "blot": v = mt("DIVIDE", mt("SUBTRACT", noise(scale), a), soft)
            else: s = mt("SINE", mt("MULTIPLY_ADD", noise(scale), rough * 6, mt("MULTIPLY", vec("DOT_PRODUCT", tc, a), 2 * math.pi))); v = mt("DIVIDE", mt("SUBTRACT", s, b), soft)
            if rough and kind != "bars": v = mt("MULTIPLY_ADD", mt("SUBTRACT", noise(scale), 0.5), rough * 2 / max(soft, 0.3), v)
            masks.append((mt("MULTIPLY", mt("MAXIMUM", mt("MINIMUM", v, 1.0), 0.0), amt), K.lin(col)))

        def use2(what, image):
            use(what, image)
            if what != "col" and not (what == "glow" and glow): return
            s = em.inputs[0]; x = s.links[0].from_socket if s.links else tuple(s.default_value)
            for l in list(s.links): nt.links.remove(l)
            for f, c in masks:
                n = N("ShaderNodeMix"); n.data_type = "RGBA"; link(f, n.inputs[0]); n.inputs[7].default_value = c
                if isinstance(x, tuple): n.inputs[6].default_value = x
                else: link(x, n.inputs[6])
                x = n.outputs[2]
            link(x, s)
        return use2

    # ---- eyes with a life: bones eye<n> (they look about) and lid<n> (they blink). yaw = degrees they look outwards
    def eye2(self, n, parent, at, r, lid, iris="#38bdf8", yaw=0.0, pitch=0.0, pupil=0.55, size=46, rest=-35, tilt=0.0, white="#ece6da", lash="#2a1a2e", seg=14, low=None):
        p = Vector(at); self.bone("eye" + n, at, p + Vector((0, 0, r)), parent); self.bone("lid" + n, at, p + Vector((0, 0, r)), parent); self.yaw[n] = yaw
        e = "eye" + n; L = Euler((R(pitch), 0, R(yaw))).to_matrix() @ Vector((0, -1, 0))
        self.ball(self.mat(white, "eye"), e, at, r, seg=seg)
        self.cap(self.mat(shade(iris, 0.35), "eye"), e, at, r * 1.01, L, size * 1.12, seg=seg, rows=2)
        im = self.mat(iris, "eye", tag=n); self.spot(im, shade(iris, 2.4), p + L * r + Vector((0, 0, -r * 0.45)), r * 0.75, 0.8)
        self.cap(im, e, at, r * 1.022, L, size, seg=seg, rows=2); self.cap(self.mat("#0b0a12", "eye"), e, at, r * 1.034, L, size * pupil, seg=seg, rows=2)
        g = self.mat("#ffffff", "glow", 0.75); X = Vector((0, 0, 1)).cross(L).normalized()
        self.ball(g, e, p + (L * 0.86 + Vector((0, 0, 0.42)) - Vector((0.3, 0, 0))).normalized() * r * 0.89, r * 0.18, seg=6, rings=4)
        self.ball(g, e, p + (L * 0.9 + Vector((0, 0, -0.32)) + Vector((0.26, 0, 0))).normalized() * r * 0.98, r * 0.085, seg=5, rings=3)
        if lid:
            away = p + self.FAR; self.ball(lid, "lid" + n, away, r * 1.09, (rest, tilt, yaw), seg=seg, cut=0.0)
            m = self._m(away, (rest, tilt, yaw)); self.tube(self.mat(lash, "eye"), "lid" + n, [m @ Vector((math.cos(a) * r * 1.1, math.sin(a) * r * 1.1, 0)) for a in [-math.pi + math.pi * i / 10 for i in range(9)]], lerps([r * 0.03, r * 0.09, r * 0.03], 11), 4)
        if low: self.ball(low, parent, at, r * 1.075, (180 - 32, 0, yaw), seg=seg, cut=0.5)

    def look(self, shut=0.0, x=0.0, z=0.0, full=122, wide=0.0, only=None):
        """pose for all the eyes: shut 0-1, looking x degrees up and z to the side, wide = lids further open"""
        d = {}
        for n, yaw in self.yaw.items():
            s = shut if only in (None, n) else 0; d["eye" + n] = {"r": (x, 0, z)}; d["lid" + n] = {"r": turned(full * s - wide * (1 - s), yaw)}
        return d

    def curl(self, mat, bone, pts, rad, n=10, seg=8, flat=1.0): return self.tube(mat, bone, spline(pts, n), lerps(rad if isinstance(rad, list) else [rad, rad], n), seg, flat)

    def ring(self, mat, bone, loc, big, r, rot=(0, 0, 0), seg=20, n=6, scale=(1, 1, 1), flat=1.0, wave=None):
        """a torus round z; flat squashes its section in height, wave(a) lifts it"""
        import bmesh
        bm = bmesh.new(); V = [[bm.verts.new(((big + r * math.cos(b)) * math.cos(a), (big + r * math.cos(b)) * math.sin(a), r * flat * math.sin(b) + (wave(a) if wave else 0))) for b in [2 * math.pi * j / n for j in range(n)]] for a in [2 * math.pi * i / seg for i in range(seg)]]
        for i in range(seg):
            for j in range(n): bm.faces.new([V[i][j], V[(i + 1) % seg][j], V[(i + 1) % seg][(j + 1) % n], V[i][(j + 1) % n]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(self._m(loc, rot, scale)); return self._new(bm, mat, bone)

    def dish(self, mat, bone, prof, at, out, n=6):
        """a small open shape (no underside) standing on a surface: suckers, buttons. prof = [(radius, height)...]"""
        import bmesh
        q = Vector(out).to_track_quat("Z", "Y").to_matrix(); bm = bmesh.new(); rows = [[bm.verts.new(q @ Vector((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) + Vector(at)) for i in range(n if r > 1e-4 else 1)] for r, z in prof]
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                f = []
                for v in (a[i % len(a)], a[(i + 1) % n % len(a)], b[(i + 1) % n % len(b)], b[i % len(b)]):
                    if v not in f: f.append(v)
                if len(f) > 2: bm.faces.new(f)
        return self._new(bm, mat, bone)

    def tuft(self, mat, bone, at, to, r, flat=0.6, bend=(0, 0, -0.03), seg=5):   # one lick of fur
        a, b = Vector(at), Vector(to); return self.tube(mat, bone, [a, (a + b) / 2 - Vector(bend), b], [r, r * 0.75, 0.001], seg, flat)

    def words(self, mat, bone, txt, loc, size, rot=(90, 0, 0), depth=0.01):
        c = bpy.data.curves.new("t", "FONT"); c.body = txt; c.size = size; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = depth; c.resolution_u = 1; c.offset = size * 0.015
        o = bpy.data.objects.new("t", c); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        me.transform(self._m(loc, rot)); o = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(o); return self._add(o, mat, bone, False)

    def _join(self):
        n = {}
        for o in self.parts: k = o.data.materials[0].name; n[k] = n.get(k, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
        print("BY MATERIAL", self.name, " ".join(f"{k.split('-0.0')[0]}:{v}" for k, v in sorted(n.items(), key=lambda x: -x[1])[:14]))
        return self._bury(super()._join())

    def _bury(self, o):
        """drops the faces that lie inside another part (backs of eyeballs, ends of arms...): nobody sees them, the file shrinks by a fifth"""
        import bmesh
        from mathutils.bvhtree import BVHTree
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); T = BVHTree.FromBMesh(bm); layer = bm.verts.layers.deform.active; eyes = {g.index for g in o.vertex_groups if g.name.startswith("eye")}
        dirs = [Vector(d).normalized() for d in ((1, 0.13, 0.21), (-1, 0.17, -0.11), (0.12, 1, 0.19), (0.16, -1, 0.09), (0.11, -0.14, 1), (-0.13, 0.12, -1), (0.7, -0.6, 0.65), (-0.6, -0.7, 0.55))]

        def inside(p, n, room):   # counts skins on the way out: more leaving than entering = inside something; room = how deep at least
            for d in dirs:
                q, hits, far = p + n * 0.0015, [], 0.0
                for _ in range(24):
                    hit, hn, _, dist = T.ray_cast(q, d)
                    if hit is None: break
                    far += dist; hits.append((far, 1 if hn.dot(d) > 0 else -1)); q = hit + d * 1e-5
                lev = sum(x for _, x in hits)
                if lev <= 0: return False
                for dist, x in hits:
                    lev -= x
                    if lev <= 0:
                        if dist < room: return False
                        break
            return True
        flag = {v: inside(v.co, v.normal, self.h * (0.022 if any(g in eyes for g in v[layer].keys()) else 0.008)) for v in bm.verts}
        gone = [f for f in bm.faces if all(flag[v] for v in f.verts) and inside(f.calc_center_median(), f.normal, self.h * 0.006)]
        print("BY MATERIAL buried", len(gone), "of", len(bm.faces)); bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(o.data); bm.free(); return o

    def _rig(self, o):
        for v in o.data.vertices:
            if v.co.z > self.FAR.z / 2: v.co -= self.FAR
        return super()._rig(o)

    def _export(self, o, rig, out, maps, tmp):   # colour and glow as WebP: a third smaller, so there is room for shape
        for k in ("col", "glow"):
            if k not in maps: continue
            a = maps[k]; w = bpy.data.images.new("w" + k, *a.size, alpha=False); px = np.empty(a.size[0] * a.size[1] * 4, np.float32); a.pixels.foreach_get(px); w.pixels.foreach_set(px)
            w.filepath_raw = os.path.join(tmp, f"{self.name}-{k}.jpg"); w.file_format = "WEBP"; w.save(quality=self.webp)
        super()._export(o, rig, out, maps, tmp)
        p = os.path.join(out, f"mon-{self.name}.glb"); d = open(p, "rb").read(); n = struct.unpack("<I", d[12:16])[0]; g = json.loads(d[20:20 + n]); b = d[28 + n:]
        # places as shorts: the mesh node's scale brings them back for whoever measures the box, the bind matrices for the bones
        view = lambda a: g["bufferViews"][g["accessors"][a]["bufferView"]]; get = lambda v: b[v["byteOffset"]:v["byteOffset"] + v["byteLength"]]
        ap, ai = g["meshes"][0]["primitives"][0]["attributes"]["POSITION"], g["skins"][0]["inverseBindMatrices"]; P = np.frombuffer(get(view(ap)), np.float32).reshape(-1, 3); k = float(np.abs(P).max()) * 1.0001
        q = np.zeros((len(P), 4), np.int16); q[:, :3] = np.round(P / k * 32767); new = {g["accessors"][ap]["bufferView"]: q.tobytes()}
        M = np.frombuffer(get(view(ai)), np.float32).reshape(-1, 16).copy(); M[:, :12] *= k; new[g["accessors"][ai]["bufferView"]] = M.tobytes()
        g["accessors"][ap].update(componentType=5122, normalized=True, min=[int(x) for x in q[:, :3].min(0)], max=[int(x) for x in q[:, :3].max(0)]); view(ap)["byteStride"] = 8; next(x for x in g["nodes"] if x["name"] == "mesh")["scale"] = [k] * 3
        o2 = bytearray()
        for vi, v in enumerate(g["bufferViews"]):
            x = new.get(vi, get(v)); o2 += b"\0" * (-len(o2) % 4); v["byteOffset"], v["byteLength"] = len(o2), len(x); o2 += x
        o2 += b"\0" * (-len(o2) % 4); g["buffers"][0]["byteLength"] = len(o2); b = struct.pack("<II", len(o2), 0x004E4942) + bytes(o2)
        for i, im in enumerate(g["images"]):
            if im["name"] in ("col", "glow"): im["mimeType"] = "image/webp"; t = g["textures"][i]; t["extensions"] = {"EXT_texture_webp": {"source": t.pop("source")}}
        g["asset"]["generator"] = "City Fun Time creatures_c.py"
        for k in ("extensionsUsed", "extensionsRequired"): g[k].append("EXT_texture_webp")
        j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
        with open(p, "wb") as h: h.write(struct.pack("<III", 0x46546C67, 2, 20 + len(j) + len(b)) + struct.pack("<II", len(j), 0x4E4F534A) + j + b)
        print("GLB webp", self.name, round(os.path.getsize(p) / 1024), "KB")

    VIEWS = ((-28, 14, "Idle", 0.02), (0, 24, "Idle", 0.5), (62, 12, "Walk", 0.25), (155, 18, "Run", 0.4), (-60, 8, "Run", 0.75), (24, 10, "Walk", 0.7))

    def _shots(self, o, rig, folder):   # six quick pictures on one sheet (--shots DIR)
        n = self.VIEWS; sc = bpy.context.scene; S = 420; sc.view_settings.view_transform = "Standard"; h = self.h; os.makedirs(folder, exist_ok=True)
        w = sc.world; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.3, 0.38, 0.5, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
        for loc, e, s, c in (((-2, -3, 3.4), 170, 1.2, (1, 0.93, 0.82)), ((2.6, 1.6, 2.4), 140, 0.8, (0.6, 0.8, 1)), ((2.5, -2.5, 1.2), 40, 2, (1, 0.8, 0.9))):
            l = bpy.data.lights.new("l", "AREA"); l.energy = e * h * h / 3; l.size = s * h; l.color = c; lo = bpy.data.objects.new("l", l); lo.location = Vector(loc) * h * 0.6; lo.rotation_euler = (Vector((0, 0, h * 0.45)) - lo.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(lo)
        me = bpy.data.meshes.new("g"); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new("g", me); sc.collection.objects.link(g)
        gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.2, 0.22, 1); me.materials.append(gm)
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
        sc.render.resolution_x = sc.render.resolution_y = S; sc.cycles.samples = 20; sc.cycles.use_denoising = True; sc.render.image_settings.file_format = "PNG"
        xs = [v.co for v in o.data.vertices]; wd = max(max(abs(v.x) for v in xs), max(abs(v.y) for v in xs)); D = max(h, wd * 1.75) * 1.72; big = np.zeros((S * 2, S * 3, 4), np.float32)
        for i, (a, el, clip, t) in enumerate(n):
            self.pose(rig, clip, t); c = Vector((0, 0, h * 0.5)); cam.location = c + Vector((math.sin(R(a)) * math.cos(R(el)), -math.cos(R(a)) * math.cos(R(el)), math.sin(R(el)))) * D
            cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler(); fp = os.path.join(folder, "_v.png"); sc.render.filepath = fp; bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(fp, check_existing=False); px = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(px); big[S * (1 - i // 3):S * (2 - i // 3), S * (i % 3):S * (i % 3 + 1)] = px.reshape(S, S, 4); bpy.data.images.remove(im)
        im = bpy.data.images.new("sheet", S * 3, S * 2); im.pixels.foreach_set(big.ravel()); im.filepath_raw = os.path.join(folder, self.name + ".png"); im.file_format = "PNG"; im.save(); os.remove(fp)

    def three(self, idle, walk, run, secs=(6.0, 0.93, 0.6)): self.clip("Idle", secs[0], idle); self.clip("Walk", secs[1], walk); self.clip("Run", secs[2], run)


def add(*ds):   # poses on top of each other
    o = {}
    for d in ds:
        for b, p in d.items():
            q = o.setdefault(b, {})
            for k, v in p.items():
                if k == "s": v = v if isinstance(v, tuple) else (v,) * 3; q[k] = tuple(a * c for a, c in zip(q.get(k, (1, 1, 1)), v))
                else: q[k] = tuple(a + c for a, c in zip(q.get(k, (0, 0, 0)), v))
    return o


# ================================================================================================================= the creatures
def polpo():
    """Polpo Cappuccino: an octopus living in a giant coffee cup. Eight arms, zero sleep: one stirs, one holds the next espresso."""
    f = Fig("polpo", 2.0); rn = random.Random(7)
    f.bone("root", (0, 0, 0.12), (0, 0, 0.6)); f.bone("head", (0, 0, 1.05), (0, 0, 1.7), "root")
    cup, inside = f.mat("#d9cdb8", "china", tag="cup"), f.mat("#d9cdb8", "china")
    f.grad(cup, "#1fa7a0", (0, 0, 0.5), (0, 0, 0.44), 1, 0.9, 5); f.grad(cup, "#0f7480", (0, 0, 0.36), (0, 0, 0.14)); f.grad(cup, "#d98e4a", (0, 0, 0.975), (0, 0, 1.0), 0.9)
    f.lathe(cup, "root", [(0.3, 0.13), (0.36, 0.11), (0.38, 0.15), (0.46, 0.22), (0.555, 0.38), (0.605, 0.58), (0.63, 0.8), (0.64, 0.96), (0.665, 1.0), (0.65, 1.03), (0.61, 1.02), (0.595, 0.93)], seg=24)
    so = f.mat("#d9cdb8", "china", tag="so"); f.grad(so, "#1fa7a0", (0, 0, 0.108), (0, 0, 0.125)); f.lathe(so, "root", [(0.3, 0.05), (0.42, 0.055), (0.74, 0.115), (0.755, 0.13), (0.73, 0.14), (0.45, 0.09), (0.3, 0.1)], seg=22)
    h = lambda a, r, z: (math.sin(R(a)) * r, -math.cos(R(a)) * r, z)
    f.curl(cup, "root", [h(98, 0.6, 0.86), h(98, 0.82, 0.9), h(98, 0.93, 0.72), h(98, 0.86, 0.48), h(98, 0.56, 0.4)], [0.06, 0.06, 0.065, 0.055, 0.06], 12, 8)
    # the badge: a coffee bean in relief; and one long drip
    bean = f.mat("#7a4322", "gloss"); f.ball(bean, "root", (0, -0.612, 0.66), (0.085, 0.035, 0.125), (4, 24, 0), 12); f.curl(f.mat("#2e160b", "gloss"), "root", [(-0.045, -0.64, 0.76), (0.012, -0.655, 0.7), (-0.012, -0.65, 0.62), (0.045, -0.635, 0.56)], [0.006, 0.013, 0.013, 0.006], 8, 5)
    cof = f.mat("#8a4b22", "gloss"); f.curl(cof, "root", [h(-24, 0.63, 1.03), h(-24, 0.672, 0.99), h(-24, 0.655, 0.84), h(-24, 0.645, 0.74)], [0.03, 0.035, 0.02, 0.042], 8, 7, 0.6)
    # foam: a wreath in the cup, a dollop with cocoa on the head
    foam = f.mat("#dac7a5", "foam"); f.blot(foam, "#c98a4e", 4, 0.56, 0.1, 0.8); f.grad(foam, "#c07a3c", (0, 0, 1.05), (0, 0, 0.98), 0.9)
    f.fuse(foam, "root", [f.ball(foam, "root", h(i * 24, 0.5 + 0.03 * (i % 2), 1.0 + rn.uniform(0, 0.04)), rn.uniform(0.09, 0.14)) for i in range(15)] + [f.lathe(foam, "root", [(0, 0.93), (0.58, 0.93), (0.59, 1.01), (0, 1.03)], seg=20)], 0.035, 4, 480)
    top = f.mat("#dccdb2", "foam", tag="top"); f.dots(top, "#5a2a12", 20, 0.3, 0.95, 0.1); f.blot(top, "#a8683a", 6, 0.58, 0.12, 0.6)
    f.fuse(top, "head", [f.ball(top, "head", (0.02, 0.05, 1.93), (0.27, 0.26, 0.08)), f.ball(top, "head", (0.03, 0.04, 2.0), (0.18, 0.18, 0.09)), f.ball(top, "head", (0.02, 0.03, 2.08), (0.09, 0.09, 0.07)), f.ball(top, "head", (0.05, 0.0, 2.14), (0.04, 0.04, 0.05)), f.ball(top, "head", (-0.17, -0.12, 1.89), (0.08, 0.08, 0.08)), f.ball(top, "head", (0.2, -0.13, 1.86), (0.07, 0.07, 0.1))], 0.025, 3, 340)
    # the octopus
    pur = f.mat("#935fd6", "gloss"); f.grad(pur, "#ff8fc0", (0, 0, 1.32), (0, 0, 1.08), 0.75); f.grad(pur, "#6a3cc0", (0, 0, 1.6), (0, 0.1, 1.95), 0.75)
    for i in range(16): a = rn.uniform(-170, 170); z = rn.uniform(1.5, 1.86); r = 0.47 * math.sqrt(max(0.05, 1 - ((z - 1.5) / 0.45) ** 2)); s = rn.uniform(0.035, 0.085); f.spot(pur, "#c9a2ff", h(a, r, z), s, 0.25, 0.85)
    for s in (-1, 1): f.spot(pur, "#ff6fa8", (s * 0.33, -0.36, 1.22), (0.1, 0.12, 0.07), 0.7, 0.8)
    B = lambda *a: f.ball(pur, "head", *a)
    f.fuse(pur, "head", [B((0, 0.05, 1.54), (0.45, 0.43, 0.42)), B((0, 0.0, 1.22), (0.44, 0.4, 0.24)), B((-0.19, -0.27, 1.47), (0.19, 0.17, 0.18)), B((0.19, -0.27, 1.47), (0.19, 0.17, 0.18)), B((-0.3, -0.22, 1.24), (0.15, 0.16, 0.12)), B((0.3, -0.22, 1.24), (0.15, 0.16, 0.12))], 0.03, 6, 1150)
    lid = f.mat("#7040b8", "gloss"); bag = f.mat("#5a2a9c", "gloss")   # zero sleep: bags under the eyes
    for s, n in ((-1, "L"), (1, "R")): f.eye2(n, "head", (s * 0.185, -0.36, 1.47), 0.155, lid, "#ffb020", s * 6, 0, 0.42, 46, -52 if s < 0 else -34, 6 * s, low=bag, white="#f0e2d8")
    f.ball(f.mat("#3a0f35", "skin"), "head", (0, -0.395, 1.205), (0.13, 0.05, 0.07), (-12, 0, 0), 14)
    f.box(f.mat("#eee4d4", "china"), "head", (0, -0.432, 1.235), (0.17, 0.03, 0.045), (-12, 0, 0), 0.012); f.ball(f.mat("#ff6f91", "gloss"), "head", (0.01, -0.42, 1.17), (0.07, 0.035, 0.03), seg=8)
    ms = f.mat("#dccdb2", "foam")   # the foam moustache
    for s in (-1, 1): f.curl(ms, "head", [(0, -0.44, 1.3), (s * 0.09, -0.46, 1.315), (s * 0.17, -0.44, 1.28), (s * 0.235, -0.4, 1.32)], [0.035, 0.05, 0.036, 0.01], 7, 7)
    # eight arms: six walk, two are busy
    arm = f.mat("#9864da", "gloss"); suck = f.mat("#f0a9c6", "gloss")

    def suckers(P, rr, bones, pref, a=3):
        for i in range(a, len(P) - 1):
            t = (Vector(P[i + 1]) - Vector(P[i - 1])).normalized(); d = Vector(pref); d = (d - t * d.dot(t)).normalized(); r = rr[i] * 0.52
            f.dish(suck, bones, [(r * 1.08, -0.012), (r * 0.85, 0.014), (0, -0.004)], Vector(P[i]) + d * rr[i] * 0.97, d, 5)
    f.grad(arm, "#ff8fc0", (0, 0, 0.55), (0, 0, 0.02), 0.8); f.blot(arm, "#7642c6", 7, 0.56, 0.08, 0.7)
    WALK = [(-36, 0), (40, 1), (-132, 1), (140, 0), (-172, 0), (176, 1)][:5] + [(-88, 0)]
    for i, (a, ph) in enumerate(WALK):
        b = f"a{i}"; w = rn.uniform(-5, 5); f.bone(b, h(a, 0.6, 1.02), h(a, 0.75, 0.6), "root"); f.bone(b + "b", h(a, 0.76, 0.55), h(a, 0.86, 0.1), b)
        P = spline([h(a, 0.42, 1.0), h(a, 0.62, 1.11), h(a, 0.76, 1.0), h(a + w, 0.77, 0.7), h(a + w, 0.8, 0.36), h(a + 3 * w, 0.93, 0.07), h(a + 4 * w, 1.1, 0.05), h(a + 6 * w, 1.19, 0.16), h(a + 7 * w, 1.12, 0.23)], 14); rr = lerps([0.1, 0.115, 0.11, 0.09, 0.07, 0.045, 0.02], 14)
        f.tube(arm, [b, b + "b"], P, rr, 7); suckers(P, rr, [b, b + "b"], Vector(h(a, 0.5, 0)) + Vector((0, -0.8, 0)) if abs(a) < 100 else Vector(h(a, 1, 0)))
    for s, n, a in ((-1, "L", -62), (1, "R", 64)):
        b = "u" + n; el = h(a, 1.0, 1.08); hd = h(a * 0.8, 1.02, 1.42); f.bone(b, h(a, 0.6, 1.03), el, "root"); f.bone(b + "b", el, hd, b); f.bone(b + "c", hd, (hd[0], hd[1], hd[2] + 0.2), b + "b")
        P = spline([h(a, 0.4, 1.0), h(a, 0.62, 1.1), h(a, 0.86, 1.03), h(a, 1.02, 1.12), h(a * 0.9, 1.06, 1.3), hd, h(a * 0.72, 0.95, 1.5), h(a * 0.66, 0.9, 1.4), h(a * 0.72, 0.93, 1.35)], 14); rr = lerps([0.1, 0.11, 0.095, 0.08, 0.06, 0.045, 0.02], 14)
        f.tube(arm, [b, b + "b", b + "c"], P, rr, 7); suckers(P, rr, [b, b + "b", b + "c"], (0, -1, 0.1))
    ste = f.mat("#e4e8ee", "chrome"); x, y, z = h(64 * 0.72, 0.95, 1.45)   # the spoon
    f.curl(ste, "uRc", [(x, y - 0.02, z - 0.3), (x + 0.01, y - 0.03, z), (x + 0.03, y - 0.05, z + 0.2)], [0.022, 0.014, 0.016], 6, 6); f.ball(ste, "uRc", (x + 0.04, y - 0.06, z + 0.29), (0.075, 0.025, 0.11), (8, 6, 0), 10); f.ball(foam, "uRc", (x + 0.045, y - 0.085, z + 0.31), (0.055, 0.03, 0.07), seg=8)
    x, y, z = h(-62 * 0.72, 0.93, 1.42); ec = f.mat("#ff6a4d", "china")   # the next espresso
    f.lathe(ec, "uLc", [(0.05, 0), (0.06, 0), (0.095, 0.06), (0.11, 0.15), (0.118, 0.16), (0.1, 0.16), (0.092, 0.135)], (x, y - 0.08, z + 0.02), seg=14); f.lathe(cof, "uLc", [(0.0, 0.14), (0.095, 0.14), (0.0, 0.142)], (x, y - 0.08, z + 0.02), seg=12)
    f.curl(ec, "uLc", [(x - 0.09, y - 0.08, z + 0.14), (x - 0.17, y - 0.08, z + 0.12), (x - 0.09, y - 0.08, z + 0.06)], [0.015, 0.017, 0.015], 6, 5)

    def arms(t, a, k=1, lift=0.0):
        d = {}
        for i, (an, ph) in enumerate(WALK): q = ph * 0.5 + 0.08 * i; d[f"a{i}"] = {"r": (a * sin(t, k, q), a * 0.3 * cos(t, k, q), 0), "l": (0, 0, lift * max(0, cos(t, k, q)))}; d[f"a{i}b"] = {"r": (a * 1.1 * sin(t, k, q - 0.15), a * 0.5 * sin(t, k, q + 0.2), 0)}
        return d

    def idle(t):
        sip, jit = hold(t, 0.34, 0.6, 0.07), hold(t, 0.62, 0.78, 0.02); st = 1 - sip
        return add({"head": {"r": (2 * sin(t, 2) + 7 * sip, 0, 8 * sin(t, 1) * st - 16 * sip + 5 * jit * sin(t, 22)), "s": (1 + 0.018 * sin(t, 3), 1 + 0.018 * sin(t, 3), 1 - 0.025 * sin(t, 3) + 0.03 * jit)},
                    "uL": {"r": (0, -4 * sin(t, 2), 30 * sip)}, "uLb": {"r": (6 * sip, 10 * sin(t, 2) * st + 8 * sip, 38 * sip + 3 * jit * sin(t, 20))}, "uLc": {"r": (-38 * sip, 0, 0)},
                    "uR": {"r": (0, 5 * sin(t, 2, 0.2), 0)}, "uRb": {"r": (9 * sin(t, 6), 9 * cos(t, 6), 0)}, "uRc": {"r": (14 * sin(t, 6, 0.1), 14 * cos(t, 6, 0.1), 0)}},
                   arms(t, 2.2, 2), f.look(blinks(t, 0.12, 0.17, 0.62) + 0.2 * sip, 0, 10 * sin(t, 1, 0.1) * st - 8 * sip, wide=26 * jit), f.look(0))
    walk = lambda t: add({"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (4, 5 * sin(t), 0)}, "head": {"r": (4 * sin(t, 2, 0.2), -6 * sin(t, 1, -0.1), 0)}, "uLb": {"r": (0, 10 * sin(t), 0)}, "uRb": {"r": (0, 12 * sin(t, 1, 0.2), 0)}}, arms(t, 17, 1, 0.06), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.12 * abs(sin(t))), "r": (12, 6 * sin(t), 0)}, "head": {"r": (-9 + 7 * sin(t, 2, 0.2), -8 * sin(t, 1, -0.1), 0)}, "uL": {"r": (0, 14, 0)}, "uLb": {"r": (0, 18 * sin(t), 0)}, "uR": {"r": (0, -14, 0)}, "uRb": {"r": (0, 22 * sin(t, 1, 0.2), 0)}}, arms(t, 28, 1, 0.12), f.look(0, wide=18))
    f.three(idle, walk, run)
    return f


def toiletto():
    """Toiletto Turbino: a toilet with two rocket boosters, race number 2. The lid is a face, the seat a mouth, the paper a tongue."""
    f = Fig("toiletto", 2.05)
    f.bone("root", (0, 0.05, 0.95), (0, 0, 1.3)); f.bone("lid", (0, 0.2, 1.18), (0, 0.25, 1.9), "root"); f.bone("tongue", (0, -0.5, 1.2), (0, -0.62, 0.95), "root"); f.bone("tongue2", (0, -0.62, 0.95), (0, -0.62, 0.6), "tongue")
    f.bone("duck", (0.05, -0.1, 1.1), (0.05, -0.1, 1.3), "root"); f.bone("handle", (-0.36, 0.3, 1.62), (-0.2, 0.28, 1.62), "root")
    ch = f.mat("#d6d8d4", "china", tag="body"); red = f.mat("#d8372c", "china"); steel = f.mat("#c9d0d8", "chrome"); dark = f.mat("#33363f", "metal"); gold = f.mat("#e2a93a", "gold")
    f.grad(ch, "#b9d3da", (0, 0, 0.95), (0, 0, 0.5), 0.7); sc = (0.92, 1.12, 1)
    f.lathe(ch, "root", [(0.27, 0.4), (0.31, 0.42), (0.31, 0.47), (0.25, 0.53), (0.21, 0.63), (0.22, 0.73), (0.31, 0.85), (0.4, 0.98), (0.435, 1.09), (0.43, 1.15), (0.4, 1.165), (0.355, 1.14), (0.33, 1.03)], (0, -0.07, 0), seg=26, scale=sc)
    for s in (-1, 1): f.box(red, "root", (s * 0.055, -0.07 - 0.325, 0.76), (0.05, 0.03, 0.26), (-32, 0, 0), 0.008)   # racing stripes under the chin
    wa = f.mat("#35b4e8", "eye", tag="w"); f.spot(wa, "#c9f3ff", (0.1, -0.2, 1.08), (0.18, 0.2, 0.3), 0.5, 0.8); f.lathe(wa, "root", [(0.355, 1.075), (0.2, 1.085), (0, 1.075)], (0, -0.07, 0), seg=18, scale=sc)
    wood = f.mat("#a5562c", "gloss", tag="seat"); f.bars(wood, "#6f3215", (1.2, 9, 0), 0.2, 0.5, 0.7, 0.5, 4); f.ring(wood, "root", (0, -0.07, 1.19), 0.375, 0.085, (0, 0, 0), 26, 7, sc, 0.5)
    for s in (-1, 1): f.lathe(steel, "root", [(0.045, 0), (0.045, 0.14), (0.0, 0.15)], (s * 0.17 - 0.07, 0.31, 1.21), (0, 90, 0), 8)
    # the lid is the face
    lid = f.mat("#dcdcd6", "china", tag="lid"); f.spot(lid, "#f59aa6", (-0.3, 0.1, 1.42), (0.12, 0.3, 0.08), 0.8, 0.8); f.spot(lid, "#f59aa6", (0.3, 0.1, 1.42), (0.12, 0.3, 0.08), 0.8, 0.8)
    f.lathe(lid, "lid", [(0, -0.045), (0.36, -0.045), (0.41, -0.02), (0.41, 0.02), (0.36, 0.045), (0, 0.05)], (0, 0.225, 1.62), (82, 0, 0), 26, (0.95, 1.05, 1)); f.ring(lid, "lid", (0, 0.182, 1.625), 0.345, 0.028, (82, 0, 0), 26, 5, (0.95, 1.05, 1))
    f.ball(f.mat("#d8372c", "gloss"), "lid", (0, 0.13, 1.47), (0.07, 0.06, 0.055), seg=10)
    for s, n in ((-1, "L"), (1, "R")):
        f.eye2(n, "lid", (s * 0.165, 0.13, 1.66), 0.15, lid, "#2f9ad8", s * 3, -4, 0.5, 46, -48, -10 * s, lash="#33363f")
        f.curl(dark, "lid", [(s * 0.05, 0.02, 1.83), (s * 0.17, 0.0, 1.885), (s * 0.3, 0.06, 1.85)], [0.034, 0.045, 0.014], 6, 6)
    # tank, with cover, flush handle, a flying cap's goggles and a plate on the back
    tk = f.mat("#d4d6d2", "china", tag="tank"); f.grad(tk, "#b9d3da", (0, 0, 1.5), (0, 0, 1.15), 0.7)
    f.box(tk, "root", (0, 0.45, 1.44), (0.92, 0.3, 0.72), bevel=0.08, seg=2, taper=(1.06, 1.05)); f.box(red, "root", (0, 0.45, 1.835), (1.04, 0.37, 0.1), bevel=0.04, seg=2)
    f.lathe(gold, "handle", [(0.045, 0), (0.05, 0.03), (0.02, 0.06)], (-0.415, 0.3, 1.66), (90, 0, 0), 10); f.curl(gold, "handle", [(-0.415, 0.25, 1.66), (-0.47, 0.22, 1.665), (-0.55, 0.21, 1.64)], [0.018, 0.02, 0.03], 5, 6)
    lea = f.mat("#6b3d22", "gloss"); glass = f.mat("#3fd0c0", "eye", tag="g"); f.spot(glass, "#e8fff4", (0, 0.1, 2.05), (0.6, 0.4, 0.09), 0.8, 0.8)
    for s in (-1, 1): f.lathe(gold, "root", [(0.12, 0), (0.135, 0.03), (0.12, 0.075), (0.1, 0.08)], (s * 0.15, 0.3, 1.97), (70, 0, 0), 14); f.lathe(glass, "root", [(0.103, 0.06), (0.07, 0.09), (0, 0.1)], (s * 0.15, 0.3, 1.97), (70, 0, 0), 12)
    f.box(lea, "root", (0, 0.24, 1.99), (0.08, 0.05, 0.05), bevel=0.012); f.curl(lea, "root", [(-0.27, 0.29, 1.96), (-0.44, 0.4, 1.905), (-0.4, 0.62, 1.9), (0, 0.65, 1.905), (0.4, 0.62, 1.9), (0.44, 0.4, 1.905), (0.27, 0.29, 1.96)], 0.026, 14, 5, 1.6)
    f.box(gold, "root", (0, 0.612, 1.45), (0.56, 0.03, 0.22), bevel=0.012); f.words(dark, "root", "TURBO 2", (0, 0.632, 1.45), 0.12, (90, 0, 180), 0.008)
    # the paper tongue, and its roll at the side
    pap = f.mat("#d9cfbc", "paper", tag="p"); f.bars(pap, "#b9a98f", (0, 0, 5.5), 0.93, 0.08, 0.8, 0.0); f.grad(pap, "#ef8fa0", (0, -0.45, 0.8), (0, -0.62, 0.58), 0.8)
    path = spline([(0, -0.2, 1.1), (0, -0.4, 1.2), (0, -0.55, 1.225), (0, -0.62, 1.1), (0, -0.6, 0.92), (0, -0.66, 0.74), (0, -0.6, 0.6)], 15)
    f.sheet(pap, ["tongue", "tongue2"], [[(x * 0.115 * (1 - 0.5 * max(0, (i - 12) / 2) * abs(x)), y - 0.012 * (1 - x * x), z - (0.03 * abs(x) if i == 14 else 0)) for x in (-1, -0.33, 0.33, 1)] for i, (_, y, z) in enumerate(path)], 0.016)
    f.curl(steel, "root", [(0.46, 0.4, 1.32), (0.5, 0.18, 1.32), (0.44, 0.1, 1.32), (0.3, 0.1, 1.32)], 0.016, 8, 5)
    # duck in the pond
    yel = f.mat("#f6bd22", "plastic"); org = f.mat("#ef6a1c", "plastic"); blk = f.mat("#14121a", "eye")
    f.ball(yel, "duck", (0.1, -0.12, 1.12), (0.085, 0.11, 0.065), seg=10); f.ball(yel, "duck", (0.1, -0.18, 1.21), 0.062, seg=10); f.lathe(org, "duck", [(0.03, 0), (0.0, 0.05)], (0.1, -0.235, 1.2), (90, 0, 0), 6, (1.2, 1, 1)); f.tuft(yel, "duck", (0.1, -0.04, 1.13), (0.1, 0.03, 1.2), 0.04)
    for s in (-1, 1): f.ball(blk, "duck", (0.1 + s * 0.028, -0.232, 1.228), 0.011, seg=6, rings=4)
    # the pilot's scarf round the neck of the bowl
    sca = f.mat("#e04a2f", "cloth", tag="s"); f.bars(sca, "#f0d9a8", (0, 7, 0), 0.75, 0.15, 1, 0.0)
    f.ring(sca, "root", (0, -0.07, 0.66), 0.24, 0.065, (6, 0, 0), 20, 6, (0.95, 1.1, 1), 0.85, lambda a: 0.014 * math.sin(a * 5)); f.ball(sca, "root", (-0.17, -0.27, 0.66), (0.075, 0.065, 0.07), seg=8)
    for k, z in (("a", 0.0), ("b", -0.09)):
        b = "scarf" + k; f.bone(b, (-0.2, -0.24, 0.66), (-0.4, 0.2, 0.6), "root"); P = spline([(-0.19, -0.27, 0.66 + z * 0.3), (-0.33, -0.17, 0.66 + z), (-0.36, 0.06, 0.6 + z), (-0.33, 0.36, 0.66 + z), (-0.4, 0.68, 0.58 + z)], 8)
        f.sheet(sca, b, [[(x, y, q + w * (0.05 + 0.035 * i / 7)) for w in (-1, 0, 1)] for i, (x, y, q) in enumerate(P)], 0.018)
    # the boosters
    fl = f.mat("#ff7a1a", "glow", 1.0, tag="f"); f.grad(fl, "#ffe27a", (0, 0, 0.2), (0, 0, 0.44)); f.grad(fl, "#ff3d12", (0, 0, 0.18), (0, 0, 0.02)); core = f.mat("#e8fbff", "glow", 1.0); f.grad(core, "#ffd23c", (0, 0, 0.4), (0, 0, 0.2))
    bo = f.mat("#d2d2cc", "paint", 0, 0.5, "bo"); f.grad(bo, "#4a4643", (0, 0, 0.78), (0, 0, 0.56), 0.9, 0.5, 6); rb = f.mat("#d8372c", "paint", 0, 0.5); nav = f.mat("#24406e", "paint")
    for s, n in ((-1, "L"), (1, "R")):
        x, y = s * 0.7, 0.16
        f.lathe(bo, "root", [(0.15, 0.58), (0.185, 0.64), (0.195, 0.85), (0.195, 1.3), (0.19, 1.42)], (x, y, 0), seg=18); f.lathe(rb, "root", [(0.2, 1.4), (0.2, 1.44), (0.175, 1.56), (0.12, 1.69), (0.05, 1.78), (0.028, 1.8), (0.028, 1.84), (0, 1.86)], (x, y, 0), seg=18)
        for z in (0.8, 1.33): f.ring(steel, "root", (x, y, z), 0.196, 0.018, seg=18, n=5)
        f.lathe(dark, "root", [(0.12, 0.6), (0.1, 0.56), (0.14, 0.47), (0.165, 0.41), (0.15, 0.41), (0.09, 0.5)], (x, y, 0), seg=16)
        f.box(dark, "root", (s * 0.49, 0.32, 1.32), (0.16, 0.1, 0.08), bevel=0.02); f.box(dark, "root", (s * 0.44, 0.1, 0.8), (0.34, 0.08, 0.06), (0, -s * 14, 0), 0.02)
        for a in (0, 120, 240):   # fins
            c, q = math.cos(R(a - 90 + 60 * (s > 0) - 30)), math.sin(R(a - 90 + 60 * (s > 0) - 30)); f.sheet(nav, "root", [[(x + c * 0.18, y + q * 0.18, 0.92), (x + c * 0.19, y + q * 0.19, 0.62)], [(x + c * 0.27, y + q * 0.27, 0.76), (x + c * 0.27, y + q * 0.27, 0.55)], [(x + c * 0.36, y + q * 0.36, 0.58), (x + c * 0.35, y + q * 0.35, 0.47)]], 0.028)
        f.dish(f.mat("#e9e0d0", "plastic"), "root", [(0.115, -0.02), (0.112, 0.012), (0, 0.016)], (x + s * 0.02, y - 0.19, 1.08), (s * 0.1, -1, 0), 16); f.words(dark, "root", "2", (x + s * 0.02, y - 0.212, 1.08), 0.19, (90, 0, s * 6), 0.006)
        f.curl(gold, "root", [(s * 0.42, 0.5, 1.7), (s * 0.6, 0.56, 1.7), (s * 0.72, 0.5, 1.58), (s * 0.71, 0.36, 1.46)], 0.028, 8, 6)
        b = "fire" + n; f.bone(b, (x, y, 0.45), (x, y, 0.2), "root")
        f.lathe(fl, b, [(0.13, 0.44), (0.155, 0.34), (0.13, 0.22), (0.07, 0.1), (0, 0)], (x, y, 0), seg=10); f.lathe(core, b, [(0.1, 0.445), (0.155, 0.42), (0.0, 0.4)], (x, y, 0), seg=10)
        for k in range(3): a = R(k * 120 + 40); f.tuft(fl, b, (x + math.cos(a) * 0.1, y + math.sin(a) * 0.1, 0.34), (x + math.cos(a) * 0.19, y + math.sin(a) * 0.19, 0.1), 0.06, 0.8)

    def fire(t, k, big=1.0): return {"fire" + n: {"s": (0.95 + 0.1 * sin(t, k, p), 0.95 + 0.1 * cos(t, k, p), big * (1 + 0.22 * sin(t, k * 2 + 1, p)))} for n, p in (("L", 0), ("R", 0.37))}
    flap = lambda t, k, a, lift=0: {"scarfa": {"r": (lift * 0.4, a * sin(t, k), 12 + a * sin(t, k, 0.2))}, "scarfb": {"r": (lift * 0.4, a * sin(t, k, 0.3), 4 + a * sin(t, k, 0.55))}, "tongue": {"r": (lift * 0.35 + a * 0.4 * sin(t, k, 0.1), 0, 0)}, "tongue2": {"r": (lift * 0.7 + a * 0.9 * sin(t, k, -0.1), 0, a * 0.5 * sin(t, k, 0.4))}}

    def idle(t):
        fl_ = hold(t, 0.6, 0.76, 0.025); talk = max(0, sin(t, 9)) * hold(t, 0.22, 0.42, 0.03)   # it says something; then it flushes, and shakes
        return add({"root": {"l": (0.012 * fl_ * sin(t, 34), 0, 0.05 * sin(t, 3) + 0.12 * fl_), "r": (3 * sin(t, 1.0) + 2, 4 * sin(t, 2, 0.1), 6 * sin(t, 1, 0.3))}, "lid": {"r": (16 * talk + 14 * fl_ * abs(sin(t, 17)), 0, 0)},
                    "handle": {"r": (0, -40 * fl_, 0)}, "duck": {"l": (0, 0, 0.02 * sin(t, 4) + 0.1 * fl_), "r": (0, 9 * sin(t, 4), 25 * sin(t, 1) + 360 * smooth((t - 0.6) / 0.16))}},
                   fire(t, 13, 1 + 0.35 * fl_), flap(t, 4, 8), f.look(blinks(t, 0.1, 0.5, 0.88) + 0.6 * fl_, 0, 14 * sin(t, 1) * (1 - fl_)))
    walk = lambda t: add({"root": {"l": (0, 0, 0.05 * sin(t, 1)), "r": (20, 5 * sin(t), 0)}, "lid": {"r": (5 * sin(t, 2) - 4, 0, 0)}, "duck": {"r": (0, 12 * sin(t), 0)}}, fire(t, 4, 1.3), flap(t, 3, 13, -30), f.look(0))
    run = lambda t: add({"root": {"l": (0.01 * sin(t, 5), 0, 0.04 * sin(t, 1)), "r": (50, 7 * sin(t), 0)}, "lid": {"r": (-10 + 3 * sin(t, 4), 0, 0)}, "duck": {"r": (-20, 14 * sin(t, 2), 0)}}, fire(t, 4, 1.9), flap(t, 3, 16, -75), f.look(0, 25, wide=22))
    f.three(idle, walk, run)
    return f


def pizzaro():
    """Pizzaro Pigeonelli: a pigeon whose wings are two slices of pizza. Moustache, chef's hat, extra cheese."""
    f = Fig("pizzaro", 1.75); rn = random.Random(5)
    f.bone("root", (0, 0.1, 0.75), (0, 0, 1.0)); f.bone("neck", (0, -0.2, 0.95), (0, -0.3, 1.2), "root"); f.bone("head", (0, -0.3, 1.2), (0, -0.35, 1.5), "neck"); f.bone("hat", (0.03, -0.27, 1.45), (0.08, -0.2, 1.8), "head"); f.bone("tail", (0, 0.45, 0.72), (0, 0.9, 0.8), "root")
    gr = f.mat("#8f98ac", "feather", tag="b"); B = lambda b, *a: f.ball(gr, b, *a)
    f.grad(gr, "#cfd3da", (0, -0.1, 0.78), (0, -0.25, 0.5), 0.9); f.bars(gr, "#6d7890", (0, 6, 9), 0.5, 0.5, 0.35, 0.35, 5)
    for i in range(5): f.spot(gr, "#4c5670", (0, 0.42 + 0.07 * i, 0.92 - 0.02 * i), (0.4, 0.02, 0.2), 0.6, 0.5)
    f.grad(gr, "#5f7196", (0, -0.2, 1.16), (0, -0.3, 1.34), 1); f.spot(gr, "#2f9e83", (0, -0.28, 1.1), (0.4, 0.4, 0.13), 0.7, 0.95, 0.25, 8); f.spot(gr, "#a04b9e", (0, -0.26, 0.97), (0.4, 0.42, 0.09), 0.8, 0.85, 0.25, 8)
    f.fuse(gr, ["root", "neck", "head"], [B("root", (0, 0.14, 0.75), (0.32, 0.44, 0.31), (-12, 0, 0)), B("root", (0, -0.12, 0.79), (0.31, 0.29, 0.31)), B("neck", (0, -0.24, 1.03), (0.2, 0.19, 0.24)), B("head", (0, -0.31, 1.3), (0.205, 0.215, 0.205)), B("root", (0, 0.5, 0.74), (0.2, 0.24, 0.13), (-8, 0, 0))], 0.03, 5, 1150)
    pf = f.mat("#9aa3b6", "feather", tag="pf"); f.grad(pf, "#cfd3da", (0, 0, 0.85), (0, 0, 0.5), 0.9)
    for z, k in ((0.63, 4), (0.71, 5), (0.79, 4)):   # round feathers on the chest, lying like tiles
        for i in range(k):
            a = (i - (k - 1) / 2) * 27; q = lambda z_: 0.315 * math.sqrt(max(0.1, 1 - ((z_ - 0.79) / 0.36) ** 2)) + 0.012; w = lambda j: (0.075, 0.105, 0.06)[j]
            f.sheet(pf, "root", [[(math.sin(R(a) + c * w(j) / 0.31) * (q(z - 0.07 * j) + 0.012 * j), -0.12 - math.cos(R(a) + c * w(j) / 0.31) * (q(z - 0.07 * j) + 0.012 * j), z - 0.07 * j) for c in (-1, 0, 1)] for j in range(3)], 0.012)
    # face
    cer, bk = f.mat("#ece2d2", "gloss"), f.mat("#d9822b", "gloss"); f.grad(bk, "#8a4a18", (0, -0.6, 1.25), (0, -0.7, 1.2), 0.9)
    f.lathe(bk, "head", [(0.085, 0), (0.07, 0.08), (0.045, 0.16), (0, 0.22)], (0, -0.47, 1.29), (104, 0, 0), 9, (0.85, 0.9, 1)); f.bone("jaw", (0, -0.47, 1.24), (0, -0.6, 1.2), "head"); f.lathe(bk, "jaw", [(0.06, 0), (0.045, 0.08), (0, 0.15)], (0, -0.46, 1.23), (108, 0, 0), 8, (0.9, 0.6, 1))
    for s in (-1, 1): f.ball(cer, "head", (s * 0.038, -0.52, 1.335), (0.045, 0.05, 0.035), seg=8)
    mo = f.mat("#2a1a18", "gloss")
    for s, n in ((-1, "L"), (1, "R")):
        f.curl(mo, "head", [(s * 0.01, -0.565, 1.245), (s * 0.1, -0.56, 1.225), (s * 0.2, -0.52, 1.225), (s * 0.28, -0.48, 1.29), (s * 0.255, -0.48, 1.35), (s * 0.215, -0.5, 1.325)], [0.028, 0.048, 0.04, 0.022, 0.016, 0.01], 11, 6)
        f.eye2(n, "head", (s * 0.135, -0.435, 1.385), 0.1, f.mat("#5f7196", "feather"), "#ff7a1f", s * 22, 0, 0.45, 50, -40, -8 * s, white="#efe2c8"); f.curl(mo, "head", [(s * 0.07, -0.52, 1.5), (s * 0.15, -0.5, 1.54), (s * 0.23, -0.42, 1.5)], [0.018, 0.024, 0.008], 5, 5)
    # chef's hat, neckerchief in three colours
    wh = f.mat("#d5d1c8", "cloth"); f.lathe(wh, "hat", [(0.15, 0), (0.165, 0.02), (0.165, 0.13), (0.15, 0.15)], (0.02, -0.26, 1.45), (-14, 12, 0), 16)
    f.fuse(wh, "hat", [f.ball(wh, "hat", (0.06 + math.cos(i * 1.047) * 0.12, -0.21 + math.sin(i * 1.047) * 0.12, 1.67 + 0.02 * (i % 2)), (0.1, 0.1, 0.09)) for i in range(6)] + [f.ball(wh, "hat", (0.06, -0.22, 1.7), (0.15, 0.15, 0.1)), f.ball(wh, "hat", (0.05, -0.23, 1.6), (0.14, 0.14, 0.09))], 0.022, 2, 340); f.dish(f.mat("#d23a2a", "gloss"), "hat", [(0.05, -0.01), (0.045, 0.02), (0, 0.025)], (0.0, -0.424, 1.555), (0, -1, 0.25), 8)
    ker = [f.mat(c, "cloth") for c in ("#1f8f4c", "#e6e0d4", "#cf3527")]
    f.ring(ker[2], "neck", (0, -0.235, 1.0), 0.225, 0.05, (22, 0, 0), 18, 6, (1, 1, 1), 0.8, lambda a: 0.012 * math.sin(4 * a))
    for i, c in enumerate(ker): f.sheet(c, "neck", [[((i - 1.5 + k / 2) * 0.15 * (1 - q / 5.2), -0.48 - 0.035 * math.sin(q * 0.9) - 0.01 * q, 0.95 - 0.06 * q) for k in range(3)] for q in range(5)], 0.018)
    f.ball(ker[2], "neck", (0, -0.475, 0.955), (0.06, 0.045, 0.045), seg=8)
    # tail fan and feet
    tl = f.mat("#77829a", "feather", tag="t"); f.grad(tl, "#343c52", (0, 0.98, 0.8), (0, 1.06, 0.8), 0.95, 0.2)
    for i in range(7):
        a = (i - 3) * 13; f.sheet(tl, "tail", [[(math.sin(R(a)) * r + k * w * math.cos(R(a)), 0.5 + math.cos(R(a)) * r, 0.75 + 0.1 * r - 0.008 * abs(i - 3) - 0.015 * abs(k) + 0.006 * (i % 2)) for k in (-1, 0, 1)] for r, w in ((0.08, 0.035), (0.36, 0.07), (0.62, 0.085), (0.71, 0.045))], 0.014)
    ft = f.mat("#e0643c", "gloss")
    for s, n in ((-1, "L"), (1, "R")):
        b = "leg" + n; f.bone(b, (s * 0.13, 0.1, 0.5), (s * 0.13, 0.1, 0.1), "root"); f.ball(gr, b, (s * 0.13, 0.1, 0.5), (0.085, 0.1, 0.1), seg=8); f.curl(ft, b, [(s * 0.13, 0.1, 0.46), (s * 0.135, 0.14, 0.27), (s * 0.14, 0.09, 0.1)], [0.035, 0.026, 0.03], 5, 6)
        for a in (-32, 0, 32, 180): f.curl(ft, b, [(s * 0.14, 0.09, 0.1), (s * 0.14 + math.sin(R(a)) * 0.09, 0.09 - math.cos(R(a)) * 0.09, 0.075), (s * 0.14 + math.sin(R(a)) * 0.16, 0.09 - math.cos(R(a)) * 0.16, 0.02)], [0.026, 0.02, 0.008], 4, 5)
    # the wings
    dough = f.mat("#c98f4c", "crust", tag="d"); f.blot(dough, "#7a4218", 9, 0.57, 0.08, 0.85); crust = f.mat("#b87432", "crust", tag="c"); f.blot(crust, "#d9a864", 5, 0.52, 0.2, 0.7); f.blot(crust, "#5e2f12", 11, 0.6, 0.06, 0.9)
    ched = f.mat("#dd9422", "gloss", tag="ch"); f.blot(ched, "#eebb50", 5, 0.5, 0.15, 0.9); f.blot(ched, "#b85a18", 13, 0.62, 0.05, 0.8); sauce = f.mat("#c2321b", "food")
    pep = f.mat("#b8301f", "food", tag="p"); f.dots(pep, "#e5785a", 34, 0.16, 0.7, 0.1); rim = f.mat("#7d1a12", "food"); bas = f.mat("#2f8a3a", "leaf"); oli = f.mat("#2b2630", "gloss"); mus = f.mat("#e2cfae", "skin")
    Z = 0.98; X0, LEN = 0.36, 1.02; sag = lambda u, v: Z + 0.05 * math.sin(u * 3.1) - 0.05 * u * u + 0.02 * v * v * (1 - u)
    for s, n in ((-1, "L"), (1, "R")):
        w, tp = "wing" + n, "tip" + n; f.bone(w, (s * 0.24, 0.0, Z), (s * 0.75, 0, Z), "root"); f.bone(tp, (s * 0.8, 0, Z), (s * 1.4, 0, Z), w); bb = [w, tp]
        P = lambda u, v, up=0.0, k=1.0: (s * (X0 + LEN * u), 0.02 + v * k * 0.52 * (1 - u) ** 0.95 + 0.0 * u, sag(u, v) + up)
        f.sheet(dough, bb, [[P(u, v) if u < 1 else P(0.985, v) for v in (-1, -0.5, 0, 0.5, 1)] for u in [i / 7 for i in range(8)]], 0.05)
        f.sheet(sauce, bb, [[P(min(0.965, u), v * 0.97, 0.032) for v in (-1, 0, 1)] for u in [i / 5 for i in range(6)]], 0.03)
        f.sheet(ched, bb, [[P(min(0.975, 0.02 + u * 0.96), v * (0.93 + 0.09 * math.sin(i * 2.3 + v * 2)), 0.055 + 0.012 * math.sin(i * 1.7 + v * 3)) for v in (-1, -0.6, -0.2, 0.2, 0.6, 1)] for i, u in enumerate([i / 9 for i in range(10)])], 0.04)
        f.curl(crust, w, [(s * (X0 + 0.05), -0.57, Z + 0.02), (s * (X0 - 0.035), -0.3, Z + 0.045), (s * (X0 - 0.06), 0.02, Z + 0.05), (s * (X0 - 0.035), 0.34, Z + 0.045), (s * (X0 + 0.05), 0.61, Z + 0.02)], [0.06, 0.095, 0.085, 0.1, 0.09, 0.095, 0.06], 11, 8, 0.9)
        for u, v, r, tl_ in ((0.16, -0.5, 0.1, 5), (0.15, 0.42, 0.105, -6), (0.42, 0.02, 0.1, 4), (0.62, -0.28, 0.07, -5), (0.76, 0.2, 0.062, 3)):   # pepperoni, curled up at the rim, with a drop of oil
            x, y, z = P(u, v, 0.075); b = tp if u > 0.55 else w; f.lathe(rim, b, [(r * 0.93, -0.01), (r, 0.022), (r * 0.9, 0.026)], (x, y, z), (tl_, tl_, 0), 10); f.dish(pep, b, [(r * 0.92, 0.024), (r * 0.6, 0.006), (0, 0.004)], (x, y, z), (R(tl_), -R(tl_), 1), 10)
        for u, v, a in ((0.3, -0.35, 30), (0.52, 0.4, 100)):   # basil
            x, y, z = P(u, v, 0.09); ca, sa = math.cos(R(a)), math.sin(R(a)); f.sheet(bas, w if u < 0.5 else tp, [[(x + ca * l - sa * k * q, y + sa * l + ca * k * q, z + 0.03 * abs(k) + 0.03 * math.sin(l * 14)) for k in (-1, 0, 1)] for l, q in ((-0.1, 0.008), (-0.05, 0.05), (0.02, 0.055), (0.1, 0.006))], 0.012)
        for u, v in ((0.33, 0.72), (0.07, -0.05), (0.88, -0.05)): x, y, z = P(u, v, 0.09); f.ring(oli, w if u < 0.55 else tp, (x, y, z), 0.032, 0.016, (8, 5, 0), 8, 4)
        x, y, z = P(0.27, 0.05, 0.085); f.box(mus, w, (x, y, z), (0.035, 0.12, 0.022), (0, 0, 24), 0.01); f.ball(mus, w, (x + 0.025 * s, y - 0.06, z), (0.07, 0.035, 0.016), (0, 0, 24), 8)
        for u, v, L in ((0.3, -0.98, 0.16), (0.55, -0.97, 0.1), (0.97, 0, 0.2), (0.45, 0.98, 0.13)):   # cheese that has not finished
            x, y, z = P(u, v, 0.03); b = f"drip{n}{int(u * 100)}"; f.bone(b, (x, y, z), (x, y, z - 0.2), tp if u > 0.5 else w); f.tube(ched, b, [(x, y + 0.01, z + 0.03), (x, y - 0.014, z - 0.02), (x, y - 0.014, z - L * 0.6), (x, y - 0.014, z - L), (x, y - 0.014, z - L - 0.035)], [0.04, 0.028, 0.013, 0.024, 0.006], 6)

    def flap(t, a, k, tw=24, up=4):
        d = {}
        for s, n in ((-1, "L"), (1, "R")):
            d["wing" + n] = {"r": (tw + 10 * cos(t, k), -s * (up + a * sin(t, k)), 0)}; d["tip" + n] = {"r": (0, -s * a * 0.75 * sin(t, k, -0.2), 0)}
            for q in (30, 55, 97, 45): d[f"drip{n}{q}"] = {"s": (1, 1, 1 + 0.35 * sin(t, k, 0.1 + q * 0.01)), "r": (0, s * 14 * cos(t, k), 0)}
        return d
    legs = lambda t, a, k=2: {"legL": {"r": (a + 8 * sin(t, k), 0, 0)}, "legR": {"r": (a + 8 * sin(t, k, 0.4), 0, 0)}}

    def idle(t):   # hovers; coos; kisses the air like a chef
        coo = hold(t, 0.28, 0.44, 0.03); bob = sin(t, 12, 0.3); q = round(3 * sin(t, 1)) / 3
        return add({"root": {"l": (0, 0, 0.05 * bob), "r": (-8, 3 * sin(t, 1), 0)}, "neck": {"r": (6 + 5 * sin(t, 4) - 10 * coo, 0, 0), "s": (1 + 0.14 * coo, 1 + 0.14 * coo, 1)}, "head": {"r": (6 * coo * sin(t, 12), 16 * hold(t, 0.55, 0.75, 0.03), 26 * q)}, "jaw": {"r": (-16 * coo * abs(sin(t, 6)) * -1, 0, 0)}, "hat": {"r": (4 * sin(t, 12, 0.1), 3 * sin(t, 4), 0), "s": (1, 1, 1 + 0.06 * bob)}, "tail": {"r": (6 * sin(t, 12, 0.5), 0, 0)}},
                   flap(t, 32, 12), legs(t, 18), f.look(blinks(t, 0.07, 0.52, 0.56, 0.86), 0, 0))
    walk = lambda t: add({"root": {"l": (0, 0, 0.06 * sin(t, 2, 0.3)), "r": (14, 4 * sin(t), 0)}, "neck": {"r": (-6 + 5 * sin(t, 2), 0, 0)}, "head": {"r": (-8, 0, 0)}, "hat": {"r": (-6 + 5 * sin(t, 2, 0.1), 0, 0)}, "tail": {"r": (6 * sin(t, 2, 0.5), 0, 0)}}, flap(t, 36, 2, 14), legs(t, 45), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.07 * sin(t, 2, 0.3)), "r": (30, 0, 0)}, "neck": {"r": (4, 0, 0)}, "head": {"r": (-26, 0, 0)}, "hat": {"r": (-20 + 6 * sin(t, 2, 0.1), 0, 0)}, "tail": {"r": (-8 + 6 * sin(t, 2, 0.5), 0, 0)}}, flap(t, 44, 2, 6), legs(t, 66), f.look(0, wide=20))
    f.three(idle, walk, run)
    return f


def lampo():
    """Lampo Mothini: a moth that finally caught a lamp: the bulb in its arms, the shade on its head. Do not separate them."""
    f = Fig("lampo", 2.1); f.VIEWS = Fig.VIEWS[:4] + ((-20, 12, "Idle", 0.27), (0, 10, "Idle", 0.6)); rn = random.Random(3); f.dirt = 0.1
    f.bone("root", (0, 0.2, 0.95), (0, 0.2, 1.3)); f.bone("head", (0, 0.16, 1.28), (0, 0.1, 1.7), "root"); f.bone("abd", (0, 0.32, 0.9), (0, 0.38, 0.4), "root"); f.bone("bulb", (0, -0.14, 0.75), (0, -0.14, 1.1), "root"); f.bone("shade", (0, 0.12, 1.62), (0, 0.12, 1.95), "head")
    # the lamp
    gl = f.mat("#f08a1c", "glow", 1.0, tag="b"); c = (0, -0.16, 0.93); f.spot(gl, "#f0ad34", (0, -0.4, 0.95), (0.42, 0.42, 0.42), 0.9); f.spot(gl, "#f7c653", (0, -0.5, 0.95), (0.25, 0.3, 0.25), 0.9); f.grad(gl, "#b8500e", (0, 0, 0.72), (0, 0, 0.56), 0.9)
    f.lathe(gl, "bulb", [(0.13, 0.55), (0.15, 0.61), (0.235, 0.7), (0.31, 0.81), (0.335, 0.93), (0.315, 1.05), (0.25, 1.16), (0.14, 1.235), (0, 1.255)], (0, c[1], 0), seg=22)
    fi = f.mat("#ffffff", "glow", 1.0); H = [(0, 0.80), (0.08, 0.88), (0.135, 0.97), (0.105, 1.045), (0.04, 1.04), (0, 0.975), (-0.04, 1.04), (-0.105, 1.045), (-0.135, 0.97), (-0.08, 0.88), (0, 0.80)]   # the filament has made up its mind
    f.curl(fi, "bulb", [(x, c[1] - 0.012 - math.sqrt(max(0.01, 0.335 ** 2 - x * x - (z - 0.93) ** 2 * 0.9)), z) for x, z in H], 0.014, 17, 4)
    br = f.mat("#d9a441", "gold"); dk = f.mat("#2b2833", "rubber"); f.lathe(br, "bulb", [(0.1, 0.3), (0.145, 0.33), (0.13, 0.36), (0.15, 0.39), (0.135, 0.42), (0.155, 0.45), (0.14, 0.48), (0.158, 0.51), (0.145, 0.54), (0.15, 0.585)], (0, c[1], 0), seg=13); f.lathe(dk, "bulb", [(0.05, 0.25), (0.09, 0.28), (0.1, 0.31)], (0, c[1], 0), seg=12)
    f.bone("cord", (0, -0.16, 0.27), (0, 0.0, 0.1), "bulb"); f.curl(dk, "cord", [(0, -0.16, 0.28), (0.02, -0.14, 0.16), (0.12, -0.05, 0.1), (0.2, 0.08, 0.16), (0.28, 0.2, 0.08)], 0.018, 9, 4); f.box(f.mat("#d9d2c2", "plastic"), "cord", (0.31, 0.24, 0.06), (0.08, 0.1, 0.07), (20, 0, -30), 0.02)
    for s in (-1, 1): f.box(br, "cord", (0.335 + s * 0.02, 0.29 + s * 0.012, 0.045), (0.012, 0.06, 0.02), (20, 0, -30), 0)
    # the moth: cream, cocoa and rose, lit from the front by what it loves
    fur = f.mat("#d9b482", "coat", tag="fur"); warm = "#ffb648"
    f.bars(fur, "#8a5a3c", (0, 0.6, 6.5), 0.25, 0.5, 0.85, 0.25, 6); f.grad(fur, "#efdcbb", (0, 0.2, 0.93), (0, 0.2, 1.02), 1); f.spot(fur, "#b98a5c", (0, 0.1, 1.45), (0.5, 0.5, 0.26), 0.5, 0.9); f.spot(fur, "#b8705c", (0, 0.24, 1.62), (0.4, 0.4, 0.16), 0.8, 0.7); f.spot(fur, warm, (0, -0.1, 1.1), (0.42, 0.34, 0.4), 0.8, 0.5)
    B = lambda b, *a: f.ball(fur, b, *a)
    f.fuse(fur, ["root", "abd"], [B("root", (0, 0.27, 1.06), (0.27, 0.23, 0.24)), B("abd", (0, 0.33, 0.8), (0.23, 0.22, 0.2)), B("abd", (0, 0.36, 0.6), (0.2, 0.2, 0.18)), B("abd", (0, 0.4, 0.42), (0.15, 0.15, 0.16)), B("abd", (0, 0.42, 0.28), (0.08, 0.08, 0.1))], 0.03, 3, 480)
    f.fuse(fur, "head", [B("head", (0, 0.13, 1.45), (0.27, 0.23, 0.22)), B("head", (-0.17, 0.02, 1.36), (0.12, 0.13, 0.1)), B("head", (0.17, 0.02, 1.36), (0.12, 0.13, 0.1))], 0.03, 4, 400)
    mane = f.mat("#dcc296", "coat", tag="m"); f.spot(mane, warm, (0, -0.15, 1.1), (0.5, 0.34, 0.4), 0.9, 0.45)
    for k, (n, z, r, L) in enumerate(((13, 1.24, 0.22, 0.17), (13, 1.13, 0.25, 0.17))):   # the collar every moth is proud of
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * k) / n; x, y = math.sin(a), -math.cos(a) * 0.85; f.tuft(mane, "root", (x * r * 0.75, 0.25 + y * r * 0.75, z + 0.03), (x * (r + L * 0.8), 0.25 + y * (r + L * 0.7), z - L * 0.55 + rn.uniform(-0.03, 0.03)), 0.08, 0.6, (0, 0, -0.03), 4)
    for s, n in ((-1, "L"), (1, "R")):
        f.eye2(n, "head", (s * 0.145, -0.045, 1.47), 0.145, f.mat("#a87a50", "coat"), "#5a2a6e", s * 9, -8, 0.72, 58, -50, 8 * s, white="#e4d2b0")
        for k, (dx, dz, r) in enumerate(((-0.022, -0.02, 10), (0.022, -0.02, 10), (0, -0.045, 11.5))): f.cap(f.mat("#ffc24a", "glow", 1.0), "eye" + n, (s * 0.145, -0.045, 1.47), 0.145 * (1.045 + 0.006 * k), (s * 0.02 + dx, -0.14, dz), r, seg=8, rows=1)   # a lamp-lit heart in each eye
        f.ball(f.mat("#ee7f7a", "gloss"), "head", (s * 0.255, -0.05, 1.355), (0.05, 0.03, 0.035), (0, 0, s * 35), 8)
        # feather antennae, from under the shade
        b = "ant" + n; f.bone(b, (s * 0.12, 0.0, 1.64), (s * 0.5, -0.1, 1.8), "head"); P = spline([(s * 0.11, 0.0, 1.62), (s * 0.27, -0.12, 1.68), (s * 0.45, -0.17, 1.82), (s * 0.58, -0.12, 2.0)], 9); an = f.mat("#a5714c", "coat")
        f.tube(an, b, P, lerps([0.022, 0.018, 0.006], 9), 5); P = spline(P, 19); G = []
        for i, q in enumerate(P[2:]):   # a plume: a serrated blade on the stalk
            u = i / 16; w = (0.115 * math.sin(math.pi * min(1, u * 1.06 + 0.04)) ** 0.7 + 0.012) * (1.0 if i % 2 else 0.62); G.append([Vector(q) + Vector((s * -0.5 * k, 0.05 * abs(k), 0.62 * k)) * w for k in (-1, 0, 1)])
        f.sheet(an, b, G, 0.012)
        # arms hug, legs dangle
        ar = f.mat("#7a4d36", "coat")
        for j, (z, zz) in enumerate(((1.08, 1.02), (0.86, 0.78))):
            b = f"arm{n}{j}"; f.bone(b, (s * 0.2, 0.18, z), (s * 0.3, -0.2, zz), "root"); f.curl(ar, b, [(s * 0.17, 0.2, z), (s * 0.36, 0.08, z), (s * (0.385 - 0.02 * j), -0.18, (z + zz) / 2), (s * (0.27 - 0.03 * j), -0.42, zz), (s * 0.13, -0.5 + 0.035 * j, zz - 0.01)], [0.05, 0.05, 0.042, 0.036, 0.042], 8, 6); f.ball(mane, b, (s * 0.12, -0.5 + 0.035 * j, zz - 0.01), (0.055, 0.04, 0.045), seg=7)
        b = "leg" + n; f.bone(b, (s * 0.12, 0.28, 0.62), (s * 0.15, 0.1, 0.3), "abd"); f.curl(ar, b, [(s * 0.12, 0.28, 0.64), (s * 0.24, 0.1, 0.55), (s * 0.2, 0.06, 0.36), (s * 0.21, -0.04, 0.29)], [0.045, 0.04, 0.032, 0.04], 7, 6)
    f.curl(f.mat("#5a2f24", "eye"), "head", [(-0.075, -0.1, 1.335), (-0.035, -0.118, 1.31), (0, -0.122, 1.305), (0.035, -0.118, 1.31), (0.075, -0.1, 1.335)], 0.012, 7, 5)
    # wings: scalloped, with eyes on them
    wg = f.mat("#bd8f62", "coat", tag="w")
    f.grad(wg, "#deb888", (0, 0, 1.15), (0, 0, 1.0), 0.6); f.blot(wg, "#8f5f3c", 6, 0.52, 0.12, 0.75)
    for s in (-1, 1):
        f.spot(wg, "#d9826f", (s * 0.42, 0.4, 1.2), (0.36, 0.5, 0.3), 0.9, 0.75)
        for (x, z, k) in ((s * 0.93, 1.5, 1.0), (s * 0.68, 0.68, 0.82)):
            for r, col in ((0.215, "#5a3626"), (0.18, "#f2dfb4"), (0.14, "#37658f"), (0.095, "#1c1420")): f.spot(wg, col, (x, 0.4, z), (r * k, 0.6, r * k), 0.12)
            f.spot(wg, "#fff4d8", (x - 0.035, 0.4, z + 0.045), (0.035, 0.6, 0.035), 0.2)
    edge = f.mat("#6b4430", "coat")
    for s, n in ((-1, "L"), (1, "R")):
        for nm, at, a0, a1, rad, par in (("fw", (0.1, 0.4, 1.16), 74, -8, (0.72, 0.98, 1.22, 1.3, 1.2, 1.08, 0.86), "root"), ("hw", (0.1, 0.43, 1.02), -2, -78, (0.78, 0.9, 0.97, 0.95, 0.92, 0.84, 0.62), "root")):
            b = nm + n; o = Vector((s * at[0], at[1], at[2])); f.bone(b, o, o + Vector((s * 0.5, 0, 0)), par); rr = lerps(list(rad), 13); G = []
            for i in range(13): a = R(a0 + (a1 - a0) * i / 12); q = rr[i] * (1 + 0.02 * math.cos(i * math.pi)); G.append([o + Vector((s * math.cos(a) * q * u, 0.1 * u * u - 0.05 * math.sin(u * 3) + 0.016 * math.cos(i * math.pi) * u, math.sin(a) * q * u)) for u in (0.08, 0.36, 0.68, 1)])
            f.sheet(wg, b, G, 0.022); f.tube(edge, b, [g[3] for g in G], lerps([0.018, 0.024, 0.018], 13), 5); f.tube(edge, b, [G[0][0], G[0][1], G[0][2], G[0][3]], [0.045, 0.04, 0.032, 0.02], 6)
            for i in (3, 6, 9): f.tube(edge, b, [g_ + Vector((0, -0.012, 0)) for g_ in G[i][:3]], [0.016, 0.012, 0.005], 4)
    # the shade, worn as a hat
    sh = f.mat("#c95a34", "cloth", tag="s"); f.grad(sh, "#e8a45c", (0, 0, 1.8), (0, 0, 1.6), 0.8); f.bars(sh, "#a04426", (3.2, 0, 0), 0.75, 0.3, 0.5, 0.0)
    T = (-9, 7, 0); f.lathe(sh, "shade", [(0.355, 0.0), (0.33, 0.06), (0.27, 0.2), (0.215, 0.36), (0.2, 0.36), (0.25, 0.2), (0.33, 0.02)], (0, 0.13, 1.6), T, 20); f.ring(mane, "shade", (0, 0.13, 1.6), 0.35, 0.022, T, 20, 4); M = f._m((0, 0.13, 1.6), T); f.ring(br, "shade", M @ Vector((0, 0, 0.36)), 0.208, 0.018, T, 14, 4)
    f.lathe(br, "shade", [(0.2, 0.345), (0.03, 0.36), (0.03, 0.42), (0.045, 0.45), (0.02, 0.49), (0, 0.5)], (0, 0.13, 1.6), T, 10)
    for i in range(14): a = 2 * math.pi * i / 14; q = M @ Vector((math.cos(a) * 0.35, math.sin(a) * 0.35, -0.012)); f.tube(mane if i % 2 else br, "shade", [q, q + Vector((0, 0, -0.035)), q + Vector((0, 0, -0.07))], [0.01, 0.017, 0.004], 4)
    f.bone("pull", M @ Vector((0.27, -0.2, 0)), M @ Vector((0.27, -0.2, -0.3)), "shade"); q = M @ Vector((0.27, -0.2, 0.02)); f.tube(br, "pull", [q, q + Vector((0, 0, -0.26))], 0.007, 4); f.ball(br, "pull", q + Vector((0, 0, -0.28)), (0.024, 0.024, 0.032), seg=7)

    def wings(t, a, k, back=18): return {b + n: {"r": (0, 0, s * (back + a * sin(t, k, p)))} for s, n in ((-1, "L"), (1, "R")) for b, p in (("fw", 0), ("hw", -0.12))}
    def soft(t, k, a): return {"antL": {"r": (a * sin(t, k), a * 0.8 * sin(t, k, 0.2), 0)}, "antR": {"r": (a * sin(t, k, 0.15), -a * 0.8 * sin(t, k, 0.3), 0)}, "pull": {"r": (a * sin(t, k), a * 1.6 * sin(t, k, 0.3), 0)}, "cord": {"r": (a * 1.5 * sin(t, k, 0.4), a * sin(t, k, 0.1), 0)}, "legL": {"r": (a * sin(t, k, 0.5), 0, 0)}, "legR": {"r": (a * sin(t, k, 0.8), 0, 0)}}

    def idle(t):   # hovers and adores; then somebody might want to take it away: a tight squeeze and a look round
        sq, sus = hold(t, 0.16, 0.36, 0.05), hold(t, 0.52, 0.8, 0.03); side = curve(t, (0.52, 0), (0.58, 1), (0.66, 1), (0.71, -1), (0.77, -1), (0.8, 0))
        arms = {f"arm{n}{j}": {"r": (0, 0, s * -7 * (sq + sus)), "l": (0, -0.012 * (sq + sus), 0)} for s, n in ((-1, "L"), (1, "R")) for j in (0, 1)}
        return add({"root": {"l": (0, 0, 0.05 * sin(t, 12, 0.25) + 0.03 * sin(t, 1)), "r": (3 * sin(t, 1), 3 * sin(t, 2, 0.2), 0)}, "head": {"r": (7 * sq - 4 * sus, 9 * sq + 3 * sin(t, 2) * (1 - sus), 34 * side * sus)}, "abd": {"r": (5 * sin(t, 4), 0, 0)}, "bulb": {"r": (0, -5 * sq, 0), "s": 1 + 0.02 * sin(t, 6) - 0.03 * sq}, "shade": {"r": (3 * sin(t, 12, 0.1), 0, 0), "l": (0, 0, 0.012 * sin(t, 12, 0.4))}},
                   wings(t, 26, 12), soft(t, 6, 5), arms, f.look(blinks(t, 0.08, 0.46, 0.9) + 0.75 * sq, -4 * (1 - sus), 16 * side * sus, wide=14 * sus))
    walk = lambda t: add({"root": {"l": (0, 0, 0.06 * sin(t, 2, 0.25)), "r": (16, 4 * sin(t), 0)}, "head": {"r": (-8, 4 * sin(t), 0)}, "abd": {"r": (12 + 6 * sin(t, 2), 0, 0)}, "shade": {"r": (-5 + 4 * sin(t, 2), 0, 0)}}, wings(t, 34, 2, 24), soft(t, 2, 10), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.07 * sin(t, 2, 0.25)), "r": (42, 5 * sin(t), 0)}, "head": {"r": (-28, 0, 0)}, "abd": {"r": (14 + 6 * sin(t, 2), 0, 0)}, "shade": {"r": (-14 + 5 * sin(t, 2), 0, 0)}}, wings(t, 40, 2, 30), soft(t, 2, 16), f.look(0, wide=16))
    f.three(idle, walk, run)
    return f


def sushi():
    """Sushino Samurino: a sushi roll with a headband, salmon armour, a chopstick for a sword, and an unshakeable sense of honour."""
    f = Fig("sushi", 1.45); rn = random.Random(11); f.dirt = 0.2
    f.bone("root", (0, 0, 0.3), (0, 0, 0.6)); f.bone("body", (0, 0, 0.32), (0, 0, 0.9), "root")
    nori = f.mat("#24493a", "leaf", tag="n"); f.blot(nori, "#122a22", 7, 0.5, 0.12, 0.85); f.blot(nori, "#4f8a5c", 16, 0.6, 0.08, 0.6); f.grad(nori, "#0f231d", (0, 0, 0.35), (0, 0, 0.2), 0.7)
    f.lathe(nori, "body", [(0.34, 0.2), (0.4, 0.205), (0.44, 0.26), (0.465, 0.45), (0.47, 0.65), (0.455, 0.85), (0.435, 0.965), (0.405, 0.97), (0.39, 0.9)], seg=22)
    f.sheet(nori, "body", [[(math.sin(a) * r, -math.cos(a) * r, z + 0.012 * math.sin(a * 23)) for z, r in ((0.24, 0.46), (0.45, 0.482), (0.68, 0.486), (0.93, 0.458))] for a in [R(112 + i * 6) for i in range(6)]], 0.016)   # the loose end
    rice = f.mat("#c4b89e", "food", tag="r"); f.grad(rice, "#b5a98e", (0, 0, 0.98), (0, 0, 0.9), 0.8)
    f.lathe(rice, "body", [(0.42, 0.9), (0.415, 0.98), (0.36, 1.02), (0.18, 1.025), (0, 1.02)], seg=20)

    def grain(at, out, k=1.0):
        rc = f.mat("#eae3d4", "food"); d = Vector(out).normalized(); q = d.cross(Vector((rn.uniform(-1, 1), rn.uniform(-1, 1), rn.uniform(-1, 1)))).to_track_quat("Z", "Y").to_euler(); f.ball(rc, "body", at, (0.022 * k, 0.022 * k, 0.045 * k), [math.degrees(x) for x in q], 5, 4)
    for i in range(44): a = i * 2.39996; r = 0.2 + 0.2 * math.sqrt(rn.random()); grain((math.cos(a) * r, math.sin(a) * r, 1.03 + (0.0 if r < 0.37 else -0.018)), (math.cos(a) * 0.35, math.sin(a) * 0.35, 1))
    # the filling
    sal = f.mat("#dd5a38", "gloss", tag="s"); f.bars(sal, "#f2b698", (7, 5, 3), 0.78, 0.25, 0.85, 0.2, 5); avo = f.mat("#9cc455", "gloss", tag="a"); f.grad(avo, "#e3e08a", (0.2, 0, 0), (0.02, 0, 0), 0.7); cuc = f.mat("#d3e8a4", "gloss"); ck = f.mat("#2f7a35", "gloss"); egg = f.mat("#f2c33c", "food")
    f.box(sal, "body", (-0.075, -0.04, 1.03), (0.17, 0.2, 0.12), (0, 0, 14), 0.045, 2); f.box(avo, "body", (0.09, -0.07, 1.03), (0.12, 0.15, 0.11), (0, 0, -20), 0.045, 2); f.box(egg, "body", (0.075, 0.08, 1.03), (0.13, 0.12, 0.115), (0, 0, 30), 0.02); f.lathe(ck, "body", [(0.072, 0.96), (0.072, 1.085), (0.06, 1.092)], (-0.07, 0.115, 0), seg=10); f.dish(cuc, "body", [(0.062, 0), (0, 0.004)], (-0.07, 0.115, 1.092), (0, 0, 1), 10)
    roe = f.mat("#ff6a1f", "eye", tag="roe")
    for i in range(11): a = rn.uniform(0, 6.28); r = rn.uniform(0.0, 0.07); f.ball(roe, "body", (0.3 * math.cos(2.5) + math.cos(a) * r, 0.3 * math.sin(2.5) + math.sin(a) * r, 1.055 + 0.03 * (i % 3) * (1 - r * 8)), 0.034, seg=6, rings=4)
    # topknot: pickled ginger folded like a rose, two chopsticks through it
    gin = f.mat("#f2a0a0", "gloss", tag="g"); f.bars(gin, "#ffd9cf", (0, 0, 16), 0.3, 0.6, 0.7); f.bone("knot", (0, 0.2, 1.05), (0, 0.24, 1.3), "body")
    for k, (r, h, n0) in enumerate(((0.12, 0.13, 0.0), (0.085, 0.17, 2.1), (0.045, 0.2, 4.0))): f.sheet(gin, "knot", [[(math.cos(a) * (r + 0.05 * j * j - 0.01 * math.sin(a * 5)), 0.2 + math.sin(a) * (r + 0.05 * j * j), 1.04 + h * j + 0.014 * math.sin(a * 5) * j) for j in (0, 0.55, 1)] for a in [n0 + i * 5.6 / 8 for i in range(11)]], 0.014)
    red = f.mat("#cf2b26", "gloss"); gold = f.mat("#e2a93a", "gold"); blk = f.mat("#221d28", "gloss")
    for s in (-1, 1): f.tube(red, "knot", [(s * -0.27, 0.2, 1.05), (s * 0.1, 0.21, 1.2), (s * 0.4, 0.22, 1.34)], [0.012, 0.018, 0.023], 7); f.tube(gold, "knot", [(s * 0.34, 0.218, 1.312), (s * 0.41, 0.222, 1.345)], [0.0245, 0.026], 7)
    # the face: the rice looks out through a window in the seaweed
    fc = f.mat("#ddd4c2", "food", tag="f")
    for s in (-1, 1): f.spot(fc, "#f08f86", (s * 0.25, -0.44, 0.49), (0.075, 0.12, 0.05), 0.8, 0.9)
    f.ball(fc, "body", (0, -0.23, 0.58), (0.335, 0.27, 0.235), (0, 0, 0), 18); f.ring(nori, "body", (0, -0.385, 0.58), 0.265, 0.032, (90, 0, 0), 20, 5, (1.15, 1, 0.86), 1.2)
    for s, n in ((-1, "L"), (1, "R")):
        f.eye2(n, "body", (s * 0.125, -0.415, 0.605), 0.098, fc, "#7a3d1c", s * 7, 0, 0.55, 48, -34, -20 * s)
        f.curl(blk, "body", [(s * 0.035, -0.525, 0.665), (s * 0.11, -0.53, 0.715), (s * 0.2, -0.49, 0.765), (s * 0.27, -0.42, 0.765)], [0.02, 0.036, 0.03, 0.006], 7, 6, 1.0)
        f.curl(blk, "body", [(s * 0.012, -0.502, 0.52), (s * 0.06, -0.507, 0.512), (s * 0.105, -0.495, 0.478), (s * 0.112, -0.48, 0.43)], [0.008, 0.012, 0.008, 0.002], 6, 5)
    f.curl(blk, "body", [(-0.06, -0.495, 0.452), (-0.02, -0.502, 0.462), (0.03, -0.502, 0.458), (0.065, -0.49, 0.44)], [0.007, 0.01, 0.01, 0.006], 5, 5); f.tuft(blk, "body", (0, -0.49, 0.42), (0, -0.485, 0.355), 0.018)
    # headband
    hb = f.mat("#d8322b", "cloth", tag="h"); f.ring(hb, "body", (0, 0, 0.845), 0.458, 0.05, (4, 0, 0), 24, 6, (1, 1, 1), 1.15); f.dish(gold, "body", [(0.075, -0.01), (0.07, 0.016), (0, 0.018)], (0, -0.505, 0.875), (0, -1, 0.05), 16)
    f.ball(blk, "body", (-0.008, -0.524, 0.876), (0.04, 0.006, 0.02), seg=8); f.sheet(blk, "body", [[(0.024, -0.525, 0.876), (0.024, -0.525, 0.876)], [(0.055, -0.523, 0.899), (0.055, -0.523, 0.853)]], 0.008)   # a little gold fish on it
    f.ball(hb, "body", (0, 0.51, 0.815), (0.07, 0.05, 0.055), seg=8)
    for k, x in (("a", -0.05), ("b", 0.05)):
        b = "tie" + k; f.bone(b, (x * 0.6, 0.53, 0.81), (x * 3, 0.85, 0.65), "body"); f.bone(b + "2", (x * 2.4, 0.72, 0.72), (x * 4, 1, 0.55), b); P = spline([(x * 0.6, 0.52, 0.81), (x * 1.8, 0.64, 0.82), (x * 3, 0.78, 0.7), (x * 4.4, 0.95, 0.68)], 7)
        f.sheet(hb, [b, b + "2"], [[(q[0], q[1], q[2] + w * (0.028 + 0.02 * i / 6) + (0.03 * w if i == 6 else 0)) for w in (-1, 0, 1)] for i, q in enumerate(P)], 0.014)
    # armour of salmon, laced with gold
    for i in range(9):
        a = R(-150 + i * 300 / 8 + 0); a = R(i * 40); c, s_ = math.cos(a), math.sin(a); G = []
        for j, (r, z) in enumerate(((0.455, 0.36), (0.5, 0.27), (0.535, 0.18))): G.append([(math.sin(a + w * (0.3 + 0.02 * j)) * (r + 0.012 * (1 - abs(w))), -math.cos(a + w * (0.3 + 0.02 * j)) * (r + 0.012 * (1 - abs(w))), z - 0.02 * (1 - abs(w)) * (j == 2) + 0.01 * (i % 2)) for w in (-1, 0, 1)])
        f.sheet(sal, "body", G, 0.032)
    f.ring(blk, "body", (0, 0, 0.375), 0.465, 0.028, seg=22, n=4, flat=1.1); f.box(gold, "body", (0, -0.495, 0.375), (0.09, 0.03, 0.075), bevel=0.014)
    wood = f.mat("#b9793f", "crust"); geta = f.mat("#7d4522", "gloss")
    for s, n in ((-1, "L"), (1, "R")):
        for j in range(3): f.sheet(sal if j != 1 else red, "arm" + n if False else "body", [[(s * (0.49 + 0.05 * j + 0.05 * u), v * (0.14 - 0.01 * j), 0.78 - 0.075 * j - 0.085 * u - 0.03 * v * v) for v in (-1, -0.4, 0.4, 1)] for u in (0, 0.5, 1)], 0.026)
        f.ball(gold, "body", (s * 0.49, -0.06, 0.785), 0.022, seg=6, rings=4)
        b = "arm" + n; f.bone(b, (s * 0.45, -0.02, 0.6), (s * 0.62, -0.1, 0.42), "body"); f.bone("hand" + n, (s * 0.64, -0.16, 0.44), (s * 0.66, -0.3, 0.44), b)
        f.curl(nori, b, [(s * 0.42, 0.0, 0.62), (s * 0.57, -0.02, 0.54), (s * 0.64, -0.14, 0.45)], [0.065, 0.06, 0.05], 6, 8); f.ring(gold, b, (s * 0.625, -0.115, 0.468), 0.052, 0.014, (50, 0, s * 25), 10, 5); f.ball(fc, "hand" + n, (s * 0.65, -0.19, 0.43), (0.075, 0.08, 0.07), seg=8); f.ball(fc, "hand" + n, (s * 0.6, -0.235, 0.46), 0.03, seg=6)
        b = "leg" + n; f.bone(b, (s * 0.17, 0, 0.24), (s * 0.17, 0, 0.05), "root"); f.lathe(nori, b, [(0.08, -0.05), (0.095, 0.02), (0.1, 0.25)], (s * 0.17, 0, 0), seg=10); f.ball(fc, b, (s * 0.17, -0.09, -0.045), (0.085, 0.125, 0.05), seg=10)
        f.box(geta, b, (s * 0.17, -0.08, -0.09), (0.19, 0.31, 0.03), bevel=0.012); [f.box(geta, b, (s * 0.17, y, -0.12), (0.17, 0.045, 0.045), bevel=0.008) for y in (-0.15, 0.0)]
        for q in (-1, 1): f.curl(red, b, [(s * 0.17, -0.195, -0.075), (s * 0.17 + q * 0.05, -0.15, -0.01), (s * 0.17 + q * 0.09, -0.05, -0.07)], 0.013, 5, 5)
    # the sword: a lacquered chopstick, guard: a slice of cucumber
    sx, sy, sz = 0.65, -0.21, 0.44; Q = lambda k, dx=0.0: (sx + 0.03 * k + dx, sy - 0.32 * k, sz + 0.86 * k)
    f.tube(red, "handR", [Q(-0.2), Q(0.0), Q(0.14)], [0.03, 0.029, 0.027], 8); [f.ring(gold, "handR", Q(k), 0.03, 0.007, (20, 2, 0), 8, 4) for k in (-0.18, -0.12, 0.09)]
    f.lathe(ck, "handR", [(0.09, -0.015), (0.098, 0), (0.09, 0.015)], Q(0.15), (20.4, 2, 0), 14); [f.lathe(cuc, "handR", [(0.084, 0), (0.0, 0.004)], Q(0.15 + e * 0.019), (20.4 + (180 if e < 0 else 0), 2, 0), 14) for e in (-1, 1)]
    f.tube(blk, "handR", [Q(0.16), Q(0.6), Q(1.02)], [0.028, 0.022, 0.011], 7); f.tube(gold, "handR", [Q(0.93), Q(1.04)], [0.0145, 0.012], 7)
    # soy sauce in a little fish at the belt
    fi = f.mat("#e3dccb", "gloss", tag="fish"); f.grad(fi, "#5a2412", (0, 0, 0.36), (0, 0, 0.33), 1); f.ball(fi, "body", (-0.3, -0.47, 0.3), (0.05, 0.035, 0.085), (0, 12, -30), 9); f.lathe(f.mat("#d8322b", "plastic"), "body", [(0.026, 0), (0.026, 0.035), (0.018, 0.045)], (-0.318, -0.47, 0.375), (0, -12, 0), 8); f.sheet(fi, "body", [[(-0.285, -0.475, 0.235), (-0.27, -0.48, 0.235)], [(-0.3, -0.485, 0.18), (-0.225, -0.49, 0.19)]], 0.014)

    ties = lambda t, k, a, up=0: {b + e: {"r": (up * (0.6 if e else 1) + a * sin(t, k, p + (0.2 if e else 0)), 0, a * 0.8 * sin(t, k, p + 0.3))} for b, p in (("tiea", 0), ("tieb", 0.3)) for e in ("", "2")}

    def idle(t):   # stands to attention, tries the sword, and bows
        sw = hold(t, 0.22, 0.42, 0.04); cut = smooth((t - 0.29) / 0.035) * sw; bow = hold(t, 0.6, 0.78, 0.06); br = sin(t, 3)
        return add({"body": {"s": (1 + 0.012 * br, 1 + 0.012 * br, 1 - 0.018 * br), "r": (24 * bow - 5 * sw + 12 * cut, 0, 7 * sin(t, 1) * (1 - bow) * (1 - sw) - 14 * sw + 30 * cut)}, "knot": {"r": (4 * sin(t, 3, 0.1) + 6 * cut, 0, 0)},
                    "armR": {"r": (-62 * sw + 92 * cut - 18 * bow, 0, 12 * bow)}, "handR": {"r": (-38 * sw + 66 * cut + 14 * bow, 0, 0)}, "armL": {"r": (4 * br - 34 * bow - 20 * sw, 0, -34 * bow - 14 * sw)}, "legR": {"r": (-14 * sw, 0, 0), "l": (0, -0.05 * sw, 0)}, "legL": {"r": (10 * sw, 0, 0), "l": (0, 0.05 * sw, 0)}},
                   ties(t, 3, 7, 6 * sw), f.look(blinks(t, 0.1, 0.48, 0.93) + 0.95 * bow, 0, 8 * sin(t, 1), wide=16 * sw))
    leg = lambda t, a, L=0.06: {"legL": {"r": (a * sin(t), 0, 0), "l": (0, 0, L * max(0, cos(t)))}, "legR": {"r": (-a * sin(t), 0, 0), "l": (0, 0, L * max(0, -cos(t)))}}
    walk = lambda t: add({"root": {"l": (0, 0, 0.03 * abs(sin(t, 1, 0.25))), "r": (3, 6 * sin(t, 1, 0.25), 0)}, "body": {"r": (0, -3 * sin(t), 7 * sin(t))}, "armL": {"r": (-26 * sin(t), 0, 0)}, "armR": {"r": (10 * sin(t), 0, 0)}, "knot": {"r": (5 * sin(t, 2), 0, 0)}}, leg(t, 34), ties(t, 2, 12, 14), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.08 * abs(sin(t, 1, 0.25))), "r": (18, 5 * sin(t, 1, 0.25), 0)}, "body": {"r": (4 * sin(t, 2), 0, 10 * sin(t))}, "armR": {"r": (-52 + 8 * sin(t, 2), 0, 0)}, "handR": {"r": (-20, 0, 0)}, "armL": {"r": (55 + 8 * sin(t, 2), 0, -10)}, "knot": {"r": (-10 + 7 * sin(t, 2), 0, 0)}}, leg(t, 58, 0.1), ties(t, 2, 16, 34), f.look(0, wide=14))
    f.three(idle, walk, run)
    return f


K.KINDS.update({"goldfur": (0.5, 0.3, "fur", 0.8, 0), "velvet": (0.95, 0.0, "grain", 0.2, 0)})


def capy():
    """Capybara Supremo: golden, crowned, robed in velvet, an orange where others keep their worries. Unbothered."""
    f = Fig("capy", 1.75); rn = random.Random(2); f.dirt = 0.12
    f.bone("root", (0, 0.2, 0.55), (0, 0.2, 0.9)); f.bone("neck", (0, -0.28, 0.8), (0, -0.45, 1.05), "root"); f.bone("head", (0, -0.48, 1.05), (0, -0.7, 1.1), "neck"); f.bone("jaw", (0, -0.62, 0.98), (0, -0.9, 0.93), "head"); f.bone("crown", (0, -0.5, 1.28), (0, -0.48, 1.6), "head")
    fur = f.mat("#cf8a2a", "goldfur", tag="b"); B = lambda b, *a: f.ball(fur, b, *a)
    f.grad(fur, "#ecb858", (0, 0, 0.62), (0, 0, 0.3), 0.6, 0.2); f.blot(fur, "#d9962a", 5, 0.56, 0.2, 0.35); f.grad(fur, "#dc9a2c", (0, 0, 0.95), (0, 0, 1.12), 0.3)
    f.spot(fur, "#9c5a1c", (0, -0.98, 1.05), (0.24, 0.17, 0.2), 0.7, 0.9); f.spot(fur, "#f3cf80", (0, -0.45, 0.72), (0.24, 0.3, 0.26), 0.8, 0.9)
    f.grad(fur, "#8a5018", (0, 0, 0.2), (0, 0, 0.05), 0.9, 0.2); f.hair(fur, "#a86a1c", "#efb848", (5, 1.4, 3), 26, 0.22)
    LEG = [("FL", -0.18, -0.2), ("FR", 0.18, -0.2), ("BL", -0.2, 0.52), ("BR", 0.2, 0.52)]; lo = []
    for n, x, y in LEG: back = y > 0; f.bone("leg" + n, (x, y, 0.42), (x, y, 0.1), "root"); lo.append(f.curl(fur, "root", [(x, y + 0.02, 0.48), (x * 1.04, y + (0.05 if back else 0.0), 0.3), (x * 1.04, y + (0.03 if back else 0.0), 0.12), (x * 1.04, y - 0.02, 0.04)], [0.16 if back else 0.135, 0.115 if back else 0.1, 0.082, 0.1], 8, 12))
    f.fuse(fur, ["root", "neck", "head"] + ["leg" + q[0] for q in LEG], lo + [B("root", (0, 0.24, 0.62), (0.355, 0.46, 0.32)), B("root", (0, 0.52, 0.6), (0.33, 0.27, 0.32)), B("root", (0, -0.16, 0.66), (0.3, 0.3, 0.31)), B("neck", (0, -0.35, 0.88), (0.22, 0.22, 0.27), (-20, 0, 0)), B("head", (0, -0.55, 1.12), (0.195, 0.24, 0.18)),
           f.box(fur, "head", (0, -0.79, 1.1), (0.29, 0.34, 0.25), (6, 0, 0), 0.09, 2), B("head", (-0.1, -0.86, 1.05), (0.09, 0.12, 0.1)), B("head", (0.1, -0.86, 1.05), (0.09, 0.12, 0.1)), B("head", (-0.13, -0.6, 1.2), (0.075, 0.1, 0.06)), B("head", (0.13, -0.6, 1.2), (0.075, 0.1, 0.06))], 0.024, 4, 1450)
    f.fuse(fur, "jaw", [f.box(fur, "jaw", (0, -0.77, 0.965), (0.23, 0.27, 0.1), (4, 0, 0), 0.045, 2), B("jaw", (0, -0.86, 0.96), (0.09, 0.07, 0.055))], 0.025, 3, 160)
    # the face: eyes that have seen everything and minded none of it
    dk = f.mat("#3a1f16", "eye"); lid = f.mat("#b97722", "goldfur"); nose = f.mat("#5a3020", "gloss")
    for s, n in ((-1, "L"), (1, "R")):
        f.eye2(n, "head", (s * 0.158, -0.675, 1.18), 0.08, lid, "#6b3a16", s * 42, 0, 0.62, 62, -27, 0, white="#e8d6ac", low=lid); f.ball(fur, "head", (s * 0.15, -0.63, 1.252), (0.05, 0.085, 0.022), (0, s * 22, s * -8), 8)
        e = "ear" + n; f.bone(e, (s * 0.17, -0.37, 1.2), (s * 0.23, -0.36, 1.3), "head"); f.ball(fur, e, (s * 0.2, -0.36, 1.235), (0.06, 0.035, 0.07), (0, s * 30, s * -25), 9); f.ball(f.mat("#a8603a", "gloss"), e, (s * 0.213, -0.388, 1.238), (0.038, 0.016, 0.047), (0, s * 30, s * -25), 8)
        f.ball(nose, "head", (s * 0.052, -0.972, 1.135), (0.034, 0.02, 0.022), (0, s * -28, 0), 8); f.curl(dk, "head", [(0, -0.985, 1.02), (s * 0.05, -0.972, 1.0), (s * 0.115, -0.9, 1.005), (s * 0.15, -0.79, 1.03)], [0.006, 0.009, 0.009, 0.004], 7, 5)
        for i in range(3): f.ball(dk, "head", (s * (0.1 + 0.028 * (i % 2)), -0.955 + 0.015 * i, 1.06 + 0.024 * (i - 1)), 0.008, seg=5, rings=4); f.tube(f.mat("#f4dfae", "gloss"), "head", [(s * 0.115, -0.95, 1.06 + 0.024 * (i - 1)), (s * 0.24, -0.95, 1.065 + 0.05 * (i - 1)), (s * 0.33, -0.9, 1.03 + 0.065 * (i - 1))], [0.004, 0.0035, 0.001], 3)
    f.curl(dk, "head", [(0, -0.988, 1.11), (0, -0.99, 1.06), (0, -0.985, 1.02)], 0.007, 4, 5); f.box(f.mat("#efe0b8", "china"), "jaw", (0, -0.925, 1.005), (0.075, 0.025, 0.05), (0, 0, 0), 0.008)
    gs = f.mat("#6fae3a", "leaf"); f.bone("straw", (0.09, -0.92, 1.0), (0.3, -1.1, 1.0), "jaw"); f.curl(gs, "straw", [(0.06, -0.88, 1.0), (0.17, -1.02, 1.0), (0.29, -1.12, 1.05), (0.36, -1.17, 1.02)], [0.009, 0.008, 0.007, 0.005], 7, 4)
    for i in range(4): q = Vector((0.3 + 0.022 * i, -1.125 - 0.013 * i, 1.05 - 0.004 * i * i)); f.ball(f.mat("#e9cf6a", "leaf"), "straw", q + Vector((0, 0, 0.012 * (-1) ** i)), (0.022, 0.011, 0.011), (0, 20, -30), 5, 4)
    # legs
    hoof = f.mat("#6b3d1c", "gloss"); sock = f.mat("#cf8c26", "goldfur", tag="k"); f.grad(sock, "#7a4416", (0, 0, 0.26), (0, 0, 0.08), 0.9)
    for n, x, y in LEG:
        b = "leg" + n; back = y > 0
        for k in (-1, 0, 1): f.ball(sock, b, (x * 1.04 + k * 0.046, y - 0.085 + 0.018 * abs(k), 0.04), (0.034, 0.065, 0.04), (0, 0, -k * 14), 6); f.ball(hoof, b, (x * 1.04 + k * 0.055, y - 0.142 + 0.022 * abs(k), 0.03), (0.022, 0.032, 0.024), (0, 0, -k * 14), 5, 4)
        f.ring(f.mat("#ffc83a", "gold"), b, (x * 1.04, y + (0.035 if back else 0.0), 0.14), 0.08, 0.017, seg=11, n=4)
    # crown: nine points, stones, velvet, and an orange
    go = f.mat("#ffc83a", "gold"); vel = f.mat("#7c0c28", "velvet", tag="v"); C = (0, -0.47, 1.27); T = (-6, 0, 0); M = f._m(C, T)
    f.lathe(go, "crown", [(0.165, 0.0), (0.185, 0.0), (0.19, 0.025), (0.178, 0.04), (0.183, 0.09), (0.172, 0.09), (0.165, 0.04)], C, T, 18); f.ring(go, "crown", M @ Vector((0, 0, 0.012)), 0.186, 0.018, T, 18, 4)
    ruby, sap, eme, pearl = f.mat("#e0183c", "eye"), f.mat("#2367e0", "eye"), f.mat("#12a562", "eye"), f.mat("#efe6d8", "china")
    for i in range(9):
        a = 2 * math.pi * i / 9 + math.pi / 2 * 3; c, q = math.cos(a), math.sin(a); d = 2 * math.pi / 9 * 0.46; H = 0.235 if i % 3 == 0 else 0.185
        W = lambda da, z, r: M @ Vector((math.cos(a + da) * r, math.sin(a + da) * r, z)); f.sheet(go, "crown", [[W(-d, 0.075, 0.178), W(0, 0.075, 0.181), W(d, 0.075, 0.178)], [W(-d * 0.75, 0.115, 0.183), W(0, 0.115, 0.187), W(d * 0.75, 0.115, 0.183)], [W(-d * 0.18, H, 0.205), W(0, H, 0.208), W(d * 0.18, H, 0.205)]], 0.014)
        f.ball(pearl if i % 3 else ruby, "crown", W(0, H + 0.02, 0.208), 0.026 if i % 3 else 0.033, seg=7, rings=5); f.ball((ruby, sap, eme)[i % 3], "crown", W(0, 0.062, 0.184), (0.024, 0.024, 0.02), seg=6, rings=4)
    f.fuse(vel, "crown", [f.ball(vel, "crown", M @ Vector((0, 0, 0.09)), (0.16, 0.16, 0.075))] + [f.ball(vel, "crown", M @ Vector((math.cos(i * 1.256) * 0.08, math.sin(i * 1.256) * 0.08, 0.12)), (0.075, 0.075, 0.05)) for i in range(5)], 0.025, 2, 160)
    ora = f.mat("#f58a1f", "food", tag="o"); f.dots(ora, "#d96a10", 45, 0.12, 0.6, 0.1); f.ball(ora, "crown", M @ Vector((0, 0, 0.245)), (0.108, 0.108, 0.1), seg=12); gr = f.mat("#3f8f34", "leaf"); q = M @ Vector((0, 0, 0.335)); f.curl(f.mat("#6b4a22", "gloss"), "crown", [q, q + Vector((0.005, 0, 0.03)), q + Vector((0.02, 0, 0.055))], 0.009, 4, 5)
    for sx in (-1, 1): f.sheet(gr, "crown", [[q + Vector((sx * u, -0.25 * u + k * w * 0.9, 0.018 + 0.045 * math.sin(u * 22) - 0.012 * abs(k))) for k in (-1, 0, 1)] for u, w in ((0.0, 0.006), (0.04, 0.03), (0.085, 0.028), (0.13, 0.003))], 0.009)
    # the robe, with an ermine edge, a chain and an order
    f.dots(vel, "#e8b030", 8, 0.24, 0.95, 0.05); f.grad(vel, "#5e0a24", (0, 0, 0.6), (0, 0, 0.3), 0.6); f.bone("robe", (0, 0.45, 0.95), (0, 0.9, 0.7), "root"); G = []
    for i in range(9):
        y = -0.3 + i * 1.22 / 8; u = i / 8; rx = curve(y, (-0.32, 0.27), (-0.1, 0.345), (0.3, 0.4), (0.6, 0.385), (0.92, 0.37)); top = curve(y, (-0.32, 1.03), (-0.1, 0.985), (0.3, 0.965), (0.6, 0.93), (0.78, 0.8), (0.95, 0.52)); low = curve(y, (-0.32, 0.86), (0.0, 0.6), (0.4, 0.44), (0.95, 0.24)); row = []
        for k in range(11): v = k / 5 - 1; a = v * R(98); w = 0.02 * math.sin(k * 2.2 + i * 0.5) * abs(v); row.append((math.sin(a) * (rx + w + 0.03 * abs(v) ** 4), y + (0.05 * (1 - v * v) if i == 8 else 0), top + (low - top) * (1 - math.cos(a)) / (1 - math.cos(R(98)))))
        G.append(row)
    f.sheet(vel, ["root", "robe"], G, 0.026)
    er = f.mat("#dbd2c0", "coat", tag="er"); f.dots(er, "#1f1a22", 9, 0.27, 0.95, 0.05); edge = [g[0] for g in G] + G[-1][2:-2:2] + [g[-1] for g in reversed(G)]; f.tube(er, ["root", "robe"], edge, 0.05, 5)
    f.tube(er, "root", spline([G[0][k] for k in range(0, 11, 2)], 11), [0.06] + [0.075] * 9 + [0.06], 8)
    P = spline([(-0.27, -0.3, 0.86), (-0.17, -0.47, 0.72), (0, -0.53, 0.64), (0.17, -0.47, 0.72), (0.27, -0.3, 0.86)], 13)
    for i, q in enumerate(P): f.ring(go, "root", q, 0.03, 0.0095, (90 if i % 2 else 20, 0, (i - 6) * 9), 6, 3, (1, 1, 1))
    f.bone("order", (0, -0.54, 0.62), (0, -0.55, 0.45), "root"); f.lathe(go, "order", [(0, -0.018), (0.075, -0.018), (0.085, 0), (0.075, 0.016), (0.06, 0.01), (0, 0.012)], (0, -0.555, 0.545), (82, 0, 0), 16)
    f.ball(ora, "order", (0, -0.572, 0.548), (0.036, 0.018, 0.036), seg=8); f.ball(gr, "order", (0.02, -0.578, 0.587), (0.018, 0.008, 0.009), (0, -30, 0), 6)
    # glints that come and go round the crown
    sp = f.mat("#fff0b0", "glow", 1.0); ST = [(-0.3, -0.62, 1.5), (0.31, -0.5, 1.42), (0.1, -0.68, 1.66), (-0.16, -0.3, 1.7), (0.42, 0.1, 1.1)]
    for i, q in enumerate(ST):
        b = f"glint{i}"; f.bone(b, q, Vector(q) + Vector((0, 0, 0.1)), "crown" if i < 4 else "root")
        for e in range(2): f.lathe(sp, b, [(0, -0.06), (0.011, 0), (0, 0.06)], q, (0, 90 * e, 0), 4)

    gl = lambda t, k: {f"glint{i}": {"s": max(0.02, sin(t, k, i * 0.23)) ** 2 * (1.25 if i % 2 else 0.95) + 0.01, "r": (0, 60 * t if k == 1 else 0, 0)} for i in range(5)}
    legs = lambda t, a, L, tr=0.25: {"leg" + n: {"r": (a * sin(t, 1, p), 0, 0), "l": (0, 0, L * max(0, cos(t, 1, p)))} for n, p in (("FL", 0), ("BR", 0.02 + tr * 0), ("FR", 0.5), ("BL", 0.52))}

    def idle(t):   # chews with authority; one ear deals with a fly; a slow look at you
        chew = 1 - hold(t, 0.44, 0.68, 0.04); look = hold(t, 0.42, 0.7, 0.09); fly = hold(t, 0.2, 0.32, 0.01); br = sin(t, 2)
        return add({"root": {"s": (1 + 0.012 * br, 1, 1 + 0.01 * br)}, "neck": {"r": (-3 * look, 0, 6 * sin(t, 1) * (1 - look))}, "head": {"r": (2 * sin(t, 2, 0.2) - 7 * look, 7 * look, 8 * sin(t, 1, -0.04) * (1 - look) - 20 * look)}, "jaw": {"r": (3 * chew * (1 + sin(t, 10)), 0, 0), "l": (0.012 * chew * cos(t, 10), 0, 0)}, "straw": {"r": (0, 9 * chew * sin(t, 10, 0.1), 7 * chew * cos(t, 10))},
                    "earL": {"r": (0, 0, -34 * fly * abs(sin(t, 18)))}, "earR": {"r": (0, 0, 24 * hold(t, 0.8, 0.88, 0.01) * abs(sin(t, 20)))}, "robe": {"r": (1.5 * br, 0, 1.5 * sin(t, 1))}, "order": {"r": (3 * br, 0, 0)}}, f.look(max(blinks(t, 0.1, 0.36, 0.9, w=0.045), 0), 0, 0, full=88), gl(t, 3))
    walk = lambda t: add({"root": {"l": (0, 0, 0.022 * abs(sin(t, 1, 0.1))), "r": (0, 3.5 * sin(t), 2 * sin(t))}, "neck": {"r": (3 * sin(t, 2, 0.1), -2 * sin(t), 0)}, "head": {"r": (-3 - 3 * sin(t, 2, 0.05), -1.5 * sin(t), 0)}, "robe": {"r": (3 * sin(t, 2), 0, 4 * sin(t, 1, 0.2))}, "order": {"r": (8 * sin(t, 2), 8 * sin(t), 0)}, "straw": {"r": (0, 8 * sin(t, 2), 0)}}, legs(t, 24, 0.045), f.look(0), gl(t, 1))
    run = lambda t: add({"root": {"l": (0, 0, 0.09 * abs(sin(t))), "r": (6 * sin(t), 0, 0)}, "neck": {"r": (-4 - 5 * sin(t, 1, 0.1), 0, 0)}, "head": {"r": (2, 0, 0)}, "crown": {"l": (0, 0, 0.02 * abs(cos(t)))}, "robe": {"r": (22 + 9 * sin(t), 0, 5 * sin(t, 1, 0.3))}, "order": {"r": (-25 + 14 * sin(t), 0, 0)}, "earL": {"r": (0, 0, -20)}, "earR": {"r": (0, 0, 20)}}, {"leg" + n: {"r": (42 * sin(t, 1, p), 0, 0), "l": (0, 0, 0.07 * max(0, cos(t, 1, p)))} for n, p in (("FL", 0), ("FR", 0.12), ("BL", 0.5), ("BR", 0.62))}, f.look(0), gl(t, 1))
    f.three(idle, walk, run, (7.0, 1.1, 0.6))
    return f


def _paws(f, coat, legs, up, low, r):
    """four legs with a knee, to be melted into the body: (bones leg<n>, shin<n>; the lumps)"""
    bones, o = [], []
    for n, x, y, top in legs:
        back = y > 0; b, c = "leg" + n, "shin" + n; ky = y + (0.075 if back else -0.02) * up / 0.3; f.bone(b, (x, y, top), (x, ky, low), "root"); f.bone(c, (x, ky, low), (x, y, 0.05), b); bones += [b, c]
        o.append(f.curl(coat, c, [(x * 0.9, y, top + 0.02), (x, y - (0.02 if back else 0), (top + low) / 2 + 0.03), (x * 1.02, ky, low), (x * 1.02, y + (0.03 if back else 0.0), low * 0.5), (x * 1.02, y - 0.01, 0.05)], [r * (2.0 if back else 1.7), r * 1.6, r * 1.2, r * 1.05, r * 1.15], 9, 10))
        o.append(f.ball(coat, c, (x * 1.02, y - 0.03, 0.05), (r * 1.3, r * 1.55, 0.055), seg=12)); o += [f.ball(coat, c, (x * 1.02 + k * r * 0.78, y - 0.03 - r * (1.35 - 0.22 * abs(k)), 0.043), (r * 0.55, r * 0.7, 0.047), seg=10) for k in (-1, 0, 1)]
    return bones, o


def _strides(t, a, L, gallop=False):
    d = {}
    for n, p in (("FL", 0), ("BR", 0.04), ("FR", 0.5), ("BL", 0.54)) if not gallop else (("FL", 0), ("FR", 0.12), ("BL", 0.5), ("BR", 0.6)):
        k = max(0, cos(t, 1, p)); d["leg" + n] = {"r": (a * sin(t, 1, p) - 8 * k, 0, 0), "l": (0, 0, L * k)}; d["shin" + n] = {"r": (a * 1.35 * k * (1 if n[0] == "B" else 1.1), 0, 0)}
    return d


def dog():
    """The street dog: a scruffy, delighted mutt. Greys are the coat (the game dyes them), cream markings stay."""
    f = Fig("dog", 1.4); f.dirt = 0.12; f.webp = 62; rn = random.Random(4)
    f.bone("root", (0, 0.1, 0.72), (0, 0.1, 1.0)); f.bone("chest", (0, -0.15, 0.75), (0, -0.4, 0.9), "root"); f.bone("neck", (0, -0.4, 0.88), (0, -0.5, 1.05), "chest"); f.bone("head", (0, -0.5, 1.05), (0, -0.7, 1.15), "neck"); f.bone("jaw", (0, -0.62, 1.0), (0, -0.85, 0.95), "head")
    f.bone("tongue", (0, -0.78, 0.985), (0.04, -0.9, 0.85), "jaw"); f.bone("tail", (0, 0.5, 0.86), (0, 0.68, 1.05), "root"); f.bone("tail2", (0, 0.68, 1.06), (0, 0.72, 1.3), "tail")
    co = f.mat("#b6b6b6", "coat", tag="c"); CR = "#f4d9a4"; DK = "#7c7c7c"
    f.spot(co, DK, (0, 0.18, 1.02), (0.3, 0.36, 0.2), 0.35, 0.9, 0.35, 6); f.spot(co, DK, (0.13, -0.6, 1.24), (0.13, 0.2, 0.14), 0.3, 0.9, 0.3, 7)   # a saddle, and a patch over one eye
    f.spot(co, CR, (0, -0.47, 0.72), (0.17, 0.2, 0.27), 0.4, 1, 0.3, 6); f.spot(co, CR, (0, -0.88, 1.03), (0.15, 0.2, 0.13), 0.4, 1, 0.2, 6); f.spot(co, CR, (0, -0.74, 1.24), (0.035, 0.18, 0.17), 0.5, 1, 0.1); f.spot(co, CR, (0, 0.05, 0.5), (0.18, 0.5, 0.12), 0.6, 0.9)
    f.grad(co, CR, (0, 0, 0.16), (0, 0, 0.1), 1, 0.3, 9)
    B = lambda b, *a: f.ball(co, b, *a)
    f.hair(co, "#8a8a8a", "#dcdcdc")
    lb, lo = _paws(f, co, (("FL", -0.125, -0.27, 0.6), ("FR", 0.125, -0.27, 0.6), ("BL", -0.14, 0.42, 0.62), ("BR", 0.14, 0.42, 0.62)), 0.3, 0.32, 0.055)
    P = spline([(0, 0.4, 0.82), (0, 0.6, 0.93), (0, 0.7, 1.08), (0, 0.69, 1.25), (0, 0.6, 1.37), (0, 0.54, 1.4)], 9); f.spot(co, CR, (0, 0.58, 1.38), (0.2, 0.2, 0.15), 0.4, 1, 0.3, 9)
    lo += [f.tube(co, "tail", P, lerps([0.055, 0.058, 0.072, 0.078, 0.06, 0.025], 9), 10)] + [f.tuft(co, "tail", (0, 0.7, 1.08 + 0.1 * i), (0, 0.82 - 0.04 * i, 1.1 + 0.14 * i), 0.06, 0.8) for i in range(2)]
    f.fuse(co, ["root", "chest", "neck", "tail", "tail2"] + lb, lo + [B("root", (0, 0.32, 0.76), (0.2, 0.25, 0.2)), B("root", (0, 0.08, 0.74), (0.2, 0.3, 0.2)), B("chest", (0, -0.2, 0.74), (0.225, 0.27, 0.25)), B("chest", (0, -0.4, 0.76), (0.16, 0.14, 0.2)), B("neck", (0, -0.44, 0.94), (0.14, 0.14, 0.2), (-25, 0, 0)), B("root", (0.13, 0.4, 0.68), (0.1, 0.16, 0.17)), B("root", (-0.13, 0.4, 0.68), (0.1, 0.16, 0.17))], 0.019, 4, 2150)
    f.fuse(co, "head", [B("head", (0, -0.57, 1.18), (0.205, 0.2, 0.185)), B("head", (0, -0.79, 1.085), (0.105, 0.17, 0.085)), B("head", (0.065, -0.83, 1.05), (0.07, 0.1, 0.065)), B("head", (-0.065, -0.83, 1.05), (0.07, 0.1, 0.065)), B("head", (0.13, -0.62, 1.09), (0.09, 0.12, 0.09)), B("head", (-0.13, -0.62, 1.09), (0.09, 0.12, 0.09))] + [f.tuft(co, "head", (s * 0.15, -0.6 + 0.07 * i, 1.12), (s * (0.27 - 0.03 * i), -0.47 + 0.08 * i, 0.98), 0.07, 0.7) for s in (-1, 1) for i in range(2)] + [f.tuft(co, "head", (x, y, 1.33), (x + dx, y + dy, 1.33 + dz), 0.055, 0.8) for x, y, dx, dy, dz in ((0, -0.62, 0.03, -0.1, 0.11), (0.05, -0.55, 0.08, -0.02, 0.11), (-0.045, -0.54, -0.07, -0.03, 0.1))], 0.018, 2, 860)
    mo = f.mat("#8e2f3c", "skin"); f.box(mo, "jaw", (0, -0.76, 1.0), (0.12, 0.24, 0.03), (8, 0, 0), 0.01); f.ball(co, "jaw", (0, -0.77, 0.975), (0.08, 0.15, 0.035), (8, 0, 0), 9)
    f.sheet(f.mat("#ef7f94", "gloss"), ["jaw", "tongue"], [[(0.02 + k * w + 0.01 * i, y, z - 0.012 * (1 - abs(k)) * (i > 0)) for k in (-1, 0, 1)] for i, (y, z, w) in enumerate(((-0.7, 1.02, 0.04), (-0.84, 1.012, 0.048), (-0.92, 0.965, 0.052), (-0.93, 0.89, 0.052), (-0.915, 0.84, 0.03)))], 0.016)
    nz = f.mat("#1d171a", "eye"); f.ball(nz, "head", (0, -0.955, 1.115), (0.052, 0.04, 0.04), seg=9); f.tube(nz, "head", [(0, -0.955, 1.085), (0, -0.948, 1.04)], 0.007, 4)
    ld = f.mat("#9c9c9c", "coat")
    for s, n in ((-1, "L"), (1, "R")):
        f.eye2(n, "head", (s * 0.092, -0.715, 1.2), 0.066, ld, "#7a4420", s * 14, 0, 0.62, 66, -46, 6 * s, white="#efe0c4", seg=12); f.ball(f.mat(CR, "coat") if s < 0 else f.mat("#b6b6b6", "coat"), "head", (s * 0.095, -0.735, 1.288), (0.034, 0.018, 0.015), (0, s * 16, 0), 6, 4)
        e = "ear" + n; f.bone(e, (s * 0.15, -0.54, 1.31), (s * 0.27, -0.56, 1.12), "head"); er = f.mat("#747474", "coat", tag="e"); f.hair(er, "#4e4e4e", "#9a9a9a", (5, 3, 1))   # ears: up, over, and down
        P = spline([(s * 0.12, -0.53, 1.31), (s * 0.2, -0.56, 1.375), (s * 0.265, -0.6, 1.3), (s * 0.285, -0.63, 1.17), (s * 0.27, -0.64, 1.09)], 7); W = (0.05, 0.075, 0.09, 0.095, 0.085, 0.06, 0.015)
        f.sheet(er, e, [[(q[0] - s * 0.018 * abs(k), q[1] + k * w, q[2] - 0.012 * abs(k)) for k in (-1, 0, 1)] for q, w in zip(P, W)], 0.028)
    red = f.mat("#d8322b", "plastic"); f.ring(red, "neck", (0, -0.44, 0.93), 0.15, 0.024, (24, 0, 0), 16, 5, (1, 1, 1), 1.3); go = f.mat("#e8b23a", "gold"); f.lathe(go, "neck", [(0, -0.008), (0.042, -0.008), (0.042, 0.006), (0, 0.01)], (0, -0.608, 0.815), (80, 0, 0), 10)

    ears = lambda t, k, a, up=0: {"earL": {"r": (0, up + a * sin(t, k), 0)}, "earR": {"r": (0, -up - a * sin(t, k, 0.06), 0)}}
    wag = lambda t, k, a: {"tail": {"r": (0, 0, a * sin(t, k))}, "tail2": {"r": (0, 0, a * 0.8 * sin(t, k, -0.12))}}

    def idle(t):   # pants, wags, cocks its head at you, has a sniff at the ground
        pant = 1 - hold(t, 0.38, 0.86, 0.03); cock = hold(t, 0.4, 0.56, 0.02); sn = hold(t, 0.62, 0.84, 0.05); hip = 3 * sin(t, 12) * (1 - 0.7 * cock)
        return add({"root": {"r": (0, 0, hip)}, "chest": {"r": (0, 0, -hip), "s": 1 + 0.012 * pant * sin(t, 18)}, "neck": {"r": (48 * sn, 0, 5 * sin(t, 2))}, "head": {"r": (12 * sn + 4 * sn * sin(t, 20) - 3 * cock, 24 * cock, 14 * sin(t, 1, 0.1) * (1 - cock) * (1 - sn))}, "jaw": {"r": (9 * pant * (0.6 + 0.4 * sin(t, 18)) - 7 * (1 - pant), 0, 0)}, "tongue": {"r": (5 * pant * sin(t, 18, 0.2), 0, 0), "s": 0.35 + 0.65 * pant}},
                   wag(t, 12, 30), ears(t, 2, 2, 10 * cock), f.look(blinks(t, 0.12, 0.33, 0.6, 0.93), 0, 0))
    walk = lambda t: add({"root": {"l": (0, 0, 0.018 * abs(sin(t))), "r": (0, 2 * sin(t), 3 * sin(t))}, "chest": {"r": (0, 0, -5 * sin(t))}, "neck": {"r": (4 * sin(t, 2), 0, 0)}, "head": {"r": (-3 * sin(t, 2, 0.1), 0, 3 * sin(t))}, "jaw": {"r": (6 + 3 * sin(t, 3), 0, 0)}, "tongue": {"r": (8 * sin(t, 2), 0, 0)}}, _strides(t, 26, 0.03), wag(t, 2, 26), ears(t, 2, 7), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.1 * abs(sin(t, 1, 0.05))), "r": (9 * sin(t), 0, 0)}, "chest": {"r": (-10 * sin(t, 1, 0.1), 0, 0)}, "neck": {"r": (8 - 6 * sin(t), 0, 0)}, "head": {"r": (-6, 0, 0)}, "jaw": {"r": (12, 0, 0)}, "tongue": {"r": (-30 + 14 * sin(t), 0, 20)}}, _strides(t, 48, 0.05, True), wag(t, 2, 16), ears(t, 1, 22, 26), f.look(0))
    f.three(idle, walk, run, (5.0, 0.8, 0.5))
    return f


def cat():
    """The street cat: striped, socks, a bell, and an opinion. Greys are the coat (the game dyes them)."""
    f = Fig("cat", 1.15); f.dirt = 0.1; f.webp = 62
    f.bone("root", (0, 0.1, 0.55), (0, 0.1, 0.8)); f.bone("chest", (0, -0.12, 0.56), (0, -0.3, 0.7), "root"); f.bone("neck", (0, -0.32, 0.66), (0, -0.4, 0.8), "chest"); f.bone("head", (0, -0.4, 0.8), (0, -0.5, 1.0), "neck")
    for i, (a, b) in enumerate((((0, 0.4, 0.64), (0, 0.6, 0.72)), ((0, 0.6, 0.72), (0, 0.7, 0.95)), ((0, 0.7, 0.95), (0, 0.66, 1.15)))): f.bone("tail" + "abc"[i], a, b, "root" if not i else "tail" + "abc"[i - 1])
    co = f.mat("#bdbdbd", "coat", tag="c"); hd = f.mat("#bdbdbd", "coat", tag="h"); CR = "#f4d9a4"; DK = "#737373"
    f.bars(co, DK, (0, 5.2, 0.8), 0.45, 0.3, 0.9, 0.22, 5); f.spot(co, "#bdbdbd", (0, 0.05, 0.4), (0.3, 0.6, 0.12), 0.6); f.spot(co, CR, (0, -0.4, 0.55), (0.13, 0.16, 0.2), 0.4, 1, 0.3, 7); f.grad(co, CR, (0, 0, 0.15), (0, 0, 0.1), 1, 0.3, 9)
    for x in (-0.055, 0, 0.055): f.spot(hd, DK, (x, -0.5, 1.03 - abs(x) * 0.3), (0.016, 0.16, 0.085), 0.4, 0.95)   # the M on its forehead
    for s in (-1, 1): f.spot(hd, DK, (s * 0.2, -0.45, 0.87), (0.08, 0.16, 0.014), 0.5, 0.9); f.spot(hd, DK, (s * 0.2, -0.45, 0.815), (0.08, 0.16, 0.014), 0.5, 0.9)
    f.spot(hd, CR, (0, -0.64, 0.79), (0.095, 0.1, 0.065), 0.4, 1, 0.15)
    B = lambda b, *a: f.ball(co, b, *a); H = lambda *a: f.ball(hd, "head", *a)
    f.hair(co, "#939393", "#e0e0e0"); f.hair(hd, "#939393", "#e0e0e0", (5, 3, 2))
    lb, lo = _paws(f, co, (("FL", -0.08, -0.22, 0.46), ("FR", 0.08, -0.22, 0.46), ("BL", -0.095, 0.32, 0.46), ("BR", 0.095, 0.32, 0.46)), 0.24, 0.24, 0.04)
    lo.append(f.tube(co, "taila", spline([(0, 0.36, 0.6), (0, 0.55, 0.66), (0, 0.67, 0.8), (0, 0.69, 0.98), (0, 0.62, 1.1), (0, 0.55, 1.12)], 13), lerps([0.045, 0.045, 0.047, 0.05, 0.05, 0.03], 13), 10))
    f.fuse(co, ["root", "chest", "neck", "taila", "tailb", "tailc"] + lb, lo + [B("root", (0, 0.28, 0.56), (0.15, 0.19, 0.155)), B("root", (0, 0.05, 0.56), (0.135, 0.24, 0.14)), B("chest", (0, -0.2, 0.56), (0.145, 0.18, 0.155)), B("neck", (0, -0.35, 0.68), (0.1, 0.1, 0.15), (-25, 0, 0)), B("root", (0.095, 0.3, 0.5), (0.075, 0.12, 0.13)), B("root", (-0.095, 0.3, 0.5), (0.075, 0.12, 0.13))], 0.0145, 4, 1900)
    f.fuse(hd, "head", [H((0, -0.46, 0.885), (0.185, 0.165, 0.15)), H((0.105, -0.52, 0.83), (0.09, 0.09, 0.08)), H((-0.105, -0.52, 0.83), (0.09, 0.09, 0.08)), H((0.036, -0.605, 0.81), (0.047, 0.05, 0.04)), H((-0.036, -0.605, 0.81), (0.047, 0.05, 0.04)), H((0, -0.595, 0.785), (0.04, 0.045, 0.03))] + [f.tuft(hd, "head", (s * 0.12, -0.49, 0.86 - 0.05 * i), (s * (0.26 - 0.02 * i), -0.4, 0.83 - 0.075 * i), 0.055, 0.8) for s in (-1, 1) for i in range(2)], 0.0145, 2, 820)
    pk = f.mat("#e59a98", "skin"); dk = f.mat("#3a2024", "eye"); f.ball(pk, "head", (0, -0.652, 0.84), (0.02, 0.014, 0.013), seg=7, rings=5); ld = f.mat("#a4a4a4", "coat")
    for s, n in ((-1, "L"), (1, "R")):
        f.eye2(n, "head", (s * 0.08, -0.565, 0.9), 0.06, ld, "#7fc23a", s * 12, 0, 0.5, 74, -34, -12 * s, white="#e6e39a", seg=12)
        f.curl(dk, "head", [(0, -0.652, 0.828), (s * 0.006, -0.656, 0.806), (s * 0.03, -0.654, 0.79), (s * 0.055, -0.638, 0.8)], [0.004, 0.005, 0.005, 0.002], 5, 4)
        for i in range(3): f.tube(f.mat("#f4e6c8", "gloss"), "head", [(s * 0.055, -0.64, 0.815 + 0.01 * (i - 1)), (s * 0.16, -0.65, 0.815 + 0.03 * (i - 1)), (s * 0.24, -0.61, 0.79 + 0.045 * (i - 1))], [0.0035, 0.003, 0.001], 3)
        e = "ear" + n; f.bone(e, (s * 0.11, -0.44, 0.99), (s * 0.15, -0.43, 1.12), "head"); f.lathe(hd, e, [(0.072, 0), (0.062, 0.05), (0.036, 0.11), (0.006, 0.155)], (s * 0.105, -0.44, 0.975), (0, s * 17, s * -14), 8, (1, 0.55, 1)); f.lathe(pk, e, [(0.05, 0), (0.042, 0.04), (0.024, 0.085), (0, 0.115)], (s * 0.107, -0.463, 0.985), (6, s * 17, s * -14), 6, (1, 0.4, 1))
    f.ring(f.mat("#2f7fd0", "plastic"), "neck", (0, -0.36, 0.7), 0.108, 0.017, (24, 0, 0), 15, 5, (1, 1, 1), 1.3); go = f.mat("#e8b23a", "gold"); f.ball(go, "neck", (0, -0.475, 0.625), 0.034, seg=9); f.box(dk, "neck", (0, -0.5, 0.61), (0.045, 0.02, 0.008), bevel=0)

    tail = lambda t, k, a: {"tail" + c: {"r": (0, a * (0.5 + 0.4 * i) * sin(t, k, -0.12 * i), a * (0.7 + 0.35 * i) * sin(t, k, -0.12 * i))} for i, c in enumerate("abc")}

    def idle(t):   # looks through you, licks a paw, flicks an ear
        lick = hold(t, 0.4, 0.68, 0.04); st = 1 - lick; gaze = curve(t, (0.0, 0), (0.05, 1), (0.16, 1), (0.21, -1), (0.33, -1), (0.38, 0), (0.75, 0), (0.79, 0.7), (0.92, 0.7), (1, 0))
        return add({"root": {"s": (1 + 0.012 * sin(t, 3), 1, 1 + 0.01 * sin(t, 3))}, "neck": {"r": (16 * lick, 0, 6 * lick)}, "head": {"r": (14 * lick + 7 * lick * sin(t, 15), 0, 26 * gaze + 6 * lick)}, "legFR": {"r": (-52 * lick, 0, 0), "l": (0, 0, 0.02 * lick)}, "shinFR": {"r": (-62 * lick + 5 * lick * sin(t, 15), 0, 0)}, "earL": {"r": (0, 0, -32 * hold(t, 0.24, 0.29, 0.01))}, "earR": {"r": (0, 0, 30 * hold(t, 0.8, 0.86, 0.012))}},
                   tail(t, 2, 13), f.look(max(blinks(t, 0.12, 0.3, 0.86, w=0.035), 0.7 * lick), 0, 6 * gaze))
    walk = lambda t: add({"root": {"l": (0, 0, 0.012 * abs(sin(t))), "r": (0, 3 * sin(t), 5 * sin(t))}, "chest": {"r": (0, 0, -9 * sin(t))}, "head": {"r": (0, 0, 4 * sin(t))}}, _strides(t, 28, 0.02), tail(t, 1, 9), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.09 * abs(sin(t, 1, 0.05))), "r": (12 * sin(t), 0, 0)}, "chest": {"r": (-16 * sin(t, 1, 0.1), 0, 0)}, "neck": {"r": (18, 0, 0)}, "head": {"r": (-10, 0, 0)}, "taila": {"r": (-34, 0, 0)}, "earL": {"r": (-24, 0, 0)}, "earR": {"r": (-24, 0, 0)}}, _strides(t, 52, 0.04, True), tail(t, 1, 8), f.look(0, wide=20))
    f.three(idle, walk, run, (7.0, 0.8, 0.5))
    return f


SIZES = {"dog": 512, "cat": 512}
MODELS = {k: v for k, v in list(globals().items()) if k in ("polpo", "toiletto", "pizzaro", "lampo", "sushi", "capy", "dog", "cat")}
if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    outdir = os.path.abspath(ASSETS)
    if "--out" in a: i = a.index("--out"); outdir = a[i + 1]; del a[i:i + 2]
    shots = None
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    for n in a or list(MODELS): MODELS[n]().finish(outdir, SIZES.get(n, 1024), shots)
