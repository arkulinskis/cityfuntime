"""The little sculpting kit behind tools/figment_models.py (runs inside Blender): parts -> one skinned, baked, animated GLB.

A figment is built from parts (balls, bevelled boxes, turned profiles, tubes, fused lumps) that each follow a bone, or
blend between several. finish() joins them, unwraps, bakes one atlas (colour x ambient occlusion x edge wear, normals from
procedural bumps, glow, roughness + metal), keys the clips the game plays and writes a small quantised GLB.
Blender axes: +z up, the figment looks towards -y (glTF +z, like the Quaternius models).
"""
import json
import math
import os
import struct

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

R = math.radians
FPS = 15


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


# kind: (roughness, metal, bump recipe, bump strength, edge wear 0-1)
KINDS = {
    "paint": (0.38, 0.0, "paint", 0.12, 0.75), "metal": (0.3, 0.85, "brushed", 0.1, 0.35), "chrome": (0.12, 1.0, None, 0, 0),
    "rubber": (0.8, 0.0, "grain", 0.15, 0.25), "plastic": (0.3, 0.0, None, 0, 0.2), "skin": (0.5, 0.0, "skin", 0.35, 0.0),
    "asphalt": (0.95, 0.0, "asphalt", 0.9, 0.35), "cloth": (0.9, 0.0, "weave", 0.35, 0.0), "paper": (0.85, 0.0, "crumple", 0.4, 0.0),
    "fur": (0.85, 0.0, "fur", 0.5, 0.0), "eye": (0.08, 0.0, None, 0, 0), "glow": (0.4, 0.0, None, 0, 0), "food": (0.42, 0.0, "skin", 0.2, 0.0),
    "feather": (0.8, 0.0, "fur", 0.3, 0.0),
}


EXTRA = {}   # more bump recipes from a script of its own (tools/figments_late.py): name -> fn(N, link, P, noise, mt, mix, out, col) -> (height, colour)


class Fig:
    def __init__(self, name, height):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.name, self.h, self.parts, self.bones, self.mats, self.clips = name, height, [], {}, {}, {}

    # ---- bones and materials
    def bone(self, name, head, tail, parent=None):
        self.bones[name] = (Vector(head), Vector(tail), parent)

    def mat(self, color, kind="paint", glow=0.0, wear=None):
        key = f"{color}-{kind}-{glow}-{wear}"
        if key not in self.mats:
            m = bpy.data.materials.new(key); m.use_nodes = True
            self.mats[key] = (m, lin(color), kind, glow, wear)
        return key

    # ---- parts
    def _new(self, bm, mat, bone, smooth=True, mods=None):
        me = bpy.data.meshes.new("p"); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new("p", me); bpy.context.scene.collection.objects.link(o)
        for add in mods or []: add(o)
        return self._add(o, mat, bone, smooth)

    def _add(self, o, mat, bone, smooth=True):
        if o.modifiers:
            dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        o.data.materials.clear(); o.data.materials.append(self.mats[mat][0])
        for p in o.data.polygons: p.use_smooth = smooth; p.material_index = 0
        self.skin(o, bone)
        self.parts.append(o)
        return o

    def skin(self, o, bone):
        o.vertex_groups.clear()
        if isinstance(bone, str):
            o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1.0, "REPLACE"); return
        gs = [(o.vertex_groups.new(name=b), *self.bones[b][:2]) for b in bone]
        for v in o.data.vertices:
            p, ws = o.matrix_world @ v.co, []
            for g, a, b in gs:
                ab = b - a; t = max(0, min(1, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
                ws.append((g, 1 / (0.0004 + (p - a - ab * t).length ** 4)))
            ws.sort(key=lambda x: -x[1]); ws = ws[:3]; tot = sum(w for _, w in ws)
            for g, w in ws:
                if w / tot > 0.03: g.add([v.index], w / tot, "REPLACE")

    @staticmethod
    def _m(loc, rot=(0, 0, 0), scale=(1, 1, 1)):
        return Matrix.LocRotScale(Vector(loc), Euler([R(a) for a in rot]), Vector(scale))

    def ball(self, mat, bone, loc, size, rot=(0, 0, 0), seg=12, rings=None, cut=None):
        """size = radii. cut = keep only z above this fraction (-1..1) of the ball (eyelids, domes), before turning"""
        s = size if isinstance(size, (tuple, list)) else (size,) * 3
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings or max(5, seg * 2 // 3), radius=1)
        if cut is not None: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, -1), clear_outer=True)
        bm.transform(self._m(loc, rot, s)); return self._new(bm, mat, bone)

    def box(self, mat, bone, loc, size, rot=(0, 0, 0), bevel=0.03, seg=1, taper=None):
        """size = full lengths. taper = (x, y) scale of the top face"""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        if taper:
            for v in bm.verts:
                if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        bm.transform(Matrix.Diagonal((*size, 1)))
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=seg, profile=0.6, affect="EDGES", clamp_overlap=True)
        bm.transform(self._m(loc, rot)); o = self._new(bm, mat, bone); return self._soft(o)

    def _soft(self, o):   # weighted normals: flat faces stay flat, the bevels carry the highlight
        o.modifiers.new("w", "WEIGHTED_NORMAL"); dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o

    def lathe(self, mat, bone, prof, loc=(0, 0, 0), rot=(0, 0, 0), seg=14, scale=(1, 1, 1)):
        """prof = [(radius, z)...] turned round z"""
        bm = bmesh.new(); rows = []
        for r, z in prof:
            if r < 1e-4: rows.append([bm.verts.new((0, 0, z))])
            else: rows.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                f = []
                for v in q:
                    if v not in f: f.append(v)
                if len(f) > 2: bm.faces.new(f)
        for row, flip in ((rows[0], True), (rows[-1], False)):
            if len(row) > 1: bm.faces.new(row[::-1] if flip else row)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.transform(self._m(loc, rot, scale)); o = self._new(bm, mat, bone); return self._soft(o)

    def tube(self, mat, bone, pts, rad, seg=8, flat=1.0):
        """a tube through pts; rad = one radius or one per point; flat squashes it sideways"""
        P = [Vector(p) for p in pts]; n = len(P); rs = rad if isinstance(rad, (list, tuple)) else [rad] * n
        bm = bmesh.new(); rows = []; up = Vector((0, 0, 1)); side = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
            if side is None: side = t.cross(up if abs(t.z) < 0.9 else Vector((0, 1, 0))).normalized()
            side = (side - t * side.dot(t)).normalized(); nn = side.cross(t)
            rows.append([bm.verts.new(p + (side * math.cos(a) + nn * math.sin(a) * flat) * max(rs[i], 1e-3)) for a in [2 * math.pi * k / seg for k in range(seg)]])
        for a, b in zip(rows, rows[1:]):
            for i in range(seg): bm.faces.new([a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]])
        bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self._new(bm, mat, bone)

    def sheet(self, mat, bone, grid, thick=0.02):
        """a skin through a grid of points (rows of equal length), given a thickness"""
        bm = bmesh.new(); V = [[bm.verts.new(p) for p in row] for row in grid]
        for a, b in zip(V, V[1:]):
            for i in range(len(a) - 1): bm.faces.new([a[i], a[i + 1], b[i + 1], b[i]])
        def sol(o): m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = thick; m.offset = 0
        return self._new(bm, mat, bone, mods=[sol])

    def fuse(self, mat, bone, objs, voxel=0.05, smooth=8, tris=900, rough=0.0, rscale=3.0):
        """melts parts into one sculpted lump: voxel remesh, smooth, optional lumps, decimate"""
        for o in objs: self.parts.remove(o)
        for o in bpy.context.view_layer.objects: o.select_set(False)
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = objs[0]
        m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel
        m = o.modifiers.new("s", "SMOOTH"); m.factor = 0.5; m.iterations = smooth
        if rough:
            t = bpy.data.textures.new("n", "CLOUDS"); t.noise_scale = 1 / rscale
            m = o.modifiers.new("d", "DISPLACE"); m.texture = t; m.strength = rough; m.texture_coords = "GLOBAL"
        dg = bpy.context.evaluated_depsgraph_get(); n = len(o.evaluated_get(dg).data.polygons) * 2
        m = o.modifiers.new("c", "DECIMATE"); m.ratio = min(1, tris / max(n, 1))
        return self._add(o, mat, bone)

    def cap(self, mat, bone, loc, r, look, deg, slit=1.0, seg=14, rows=3):
        """a round (or slit) patch lying on a ball: irises and pupils"""
        L = Vector(look).normalized(); X = L.cross(Vector((0, 0, 1))).normalized(); U = X.cross(L); bm = bmesh.new(); p = Vector(loc)
        ring = [[bm.verts.new(p + L * r)]]
        for j in range(1, rows + 1):
            a = R(deg) * j / rows; ring.append([bm.verts.new(p + (L * math.cos(a) + (X * math.cos(k) * slit + U * math.sin(k)) * math.sin(a)).normalized() * r) for k in [2 * math.pi * i / seg for i in range(seg)]])
        for i in range(seg):
            n = (i + 1) % seg; bm.faces.new([ring[0][0], ring[1][i], ring[1][n]])
            for j in range(1, rows): bm.faces.new([ring[j][i], ring[j + 1][i], ring[j + 1][n], ring[j][n]])
        bm.normal_update()
        if sum((f.normal.dot(L) for f in bm.faces)) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        return self._new(bm, mat, bone)

    def eye(self, bone, loc, r, iris="#38bdf8", look=(0, -1, 0), pupil=0.45, white="#fffdf5", glow=0.0, lid=None, lidcut=0.25, lidrot=-35, seg=12, slit=1.0):
        """a glossy eyeball looking along `look`, with an iris, a pupil, and a lid in the body's colour"""
        L = Vector(look).normalized(); p = Vector(loc)
        self.ball(self.mat(white, "glow" if glow else "eye", glow * 0.6), bone, loc, r, seg=seg)
        self.cap(self.mat(iris, "glow" if glow else "eye", glow), bone, loc, r * 1.012, L, 43, 1.0)
        self.cap(self.mat("#0b0a12", "eye"), bone, loc, r * 1.026, L, 43 * pupil * 1.25, slit)
        self.ball(self.mat("#ffffff", "glow", 0.7), bone, p + L * r * 0.98 + Vector((-r * 0.2, 0, r * 0.26)), r * 0.13, seg=6, rings=4)
        if lid: self.ball(lid, bone, loc, r * 1.13, (lidrot, 0, 0), seg=seg, cut=lidcut)

    # ---- the clips. fn(t 0-1) -> {bone: {"r": degrees about the figment's own x, y, z, "l": metres, "s": scale}}
    def clip(self, name, secs, fn): self.clips[name] = (secs, fn)

    # ------------------------------------------------------------------------------------------ joining, baking, keys
    def _nodes(self, key):
        m, col, kind, glow, wear = self.mats[key]
        rough, metal, bump, bstr, edge = KINDS[kind]; edge = edge if wear is None else wear
        nt = m.node_tree; nt.nodes.clear(); N, link = nt.nodes.new, nt.links.new
        tc = N("ShaderNodeTexCoord"); P = tc.outputs["Object"]

        def noise(s, d=4, r=0.55, dist=0.0):
            n = N("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = s; n.inputs["Detail"].default_value = d; n.inputs["Roughness"].default_value = r; n.inputs["Distortion"].default_value = dist
            link(P, n.inputs["Vector"]); return n.outputs["Fac"]

        def vor(s, f="F1"):
            n = N("ShaderNodeTexVoronoi"); n.feature = f; n.inputs["Scale"].default_value = s; link(P, n.inputs["Vector"]); return n.outputs["Distance"]

        def mt(op, a, b=0.0, c=0.0, clampit=False):
            n = N("ShaderNodeMath"); n.operation = op; n.use_clamp = clampit
            for i, x in enumerate((a, b, c)):
                if isinstance(x, (int, float)): n.inputs[i].default_value = x
                else: link(x, n.inputs[i])
            return n.outputs[0]

        def mix(f, a, b, mode="MIX"):
            n = N("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = mode
            for i, x in ((0, f), (6, a), (7, b)):
                if isinstance(x, (int, float, tuple)): n.inputs[i].default_value = x
                else: link(x, n.inputs[i])
            return n.outputs[2]
        out, hgt = col, None
        ro = rough
        if not glow:
            v = noise(3.2, 3); f = noise(17, 5, 0.65)
            k = mt("MULTIPLY_ADD", v, 0.42, mt("MULTIPLY_ADD", f, 0.26, 0.68))   # blotches + fine speckle, around 1
            cb = N("ShaderNodeCombineColor"); [link(k, cb.inputs[i]) for i in range(3)]
            out = mix(1.0, col, cb.outputs[0], "MULTIPLY")
            hs = N("ShaderNodeHueSaturation"); link(mt("MULTIPLY_ADD", v, 0.05, 0.475), hs.inputs["Hue"]); link(out, hs.inputs["Color"]); hs.inputs["Saturation"].default_value = 1.12; out = hs.outputs[0]
        if bump == "asphalt": g = vor(34); s = vor(70); hgt = mt("ADD", mt("MULTIPLY", g, 0.8), noise(9, 6)); out = mix(mt("LESS_THAN", s, 0.2), out, tuple(min(1, x * 2.6 + 0.05) for x in col[:3]) + (1,)); out = mix(mt("GREATER_THAN", noise(6, 5), 0.62), out, tuple(x * 0.45 for x in col[:3]) + (1,))
        elif bump == "skin": hgt = mt("SUBTRACT", noise(9, 6, 0.6, 0.4), mt("MULTIPLY", mt("LESS_THAN", vor(60), 0.2), 0.3)); out = mix(mt("MULTIPLY", mt("GREATER_THAN", noise(5, 1), 0.63), 0.35), out, tuple(x * 0.45 for x in col[:3]) + (1,))
        elif bump == "paint": hgt = noise(40, 3); ro = mt("MULTIPLY_ADD", noise(12, 4), 0.35, rough - 0.12)
        elif bump == "brushed": hgt = noise(60, 2); ro = mt("MULTIPLY_ADD", noise(9, 5), 0.45, rough - 0.15)
        elif bump == "grain": hgt = noise(70, 3)
        elif bump == "crumple": hgt = vor(11, "DISTANCE_TO_EDGE")
        elif bump == "fur": hgt = noise(26, 6, 0.7, 1.4)
        elif bump == "weave":
            a = N("ShaderNodeTexWave"); a.inputs["Scale"].default_value = 26; link(P, a.inputs["Vector"]); b = N("ShaderNodeTexWave"); b.bands_direction = "Z"; b.inputs["Scale"].default_value = 26; link(P, b.inputs["Vector"]); hgt = mt("ADD", a.outputs["Fac"], b.outputs["Fac"])
        elif bump in EXTRA: hgt, out = EXTRA[bump](N, link, P, noise, mt, mix, out, col)
        geo = N("ShaderNodeNewGeometry")
        met = metal
        if edge:   # chipped edges: bright bare metal on paint, lighter dust elsewhere
            bv = N("ShaderNodeBevel"); bv.samples = 6; bv.inputs["Radius"].default_value = self.h * 0.008
            dt = N("ShaderNodeVectorMath"); dt.operation = "DOT_PRODUCT"; link(bv.outputs[0], dt.inputs[0]); link(geo.outputs["Normal"], dt.inputs[1])
            e = mt("MULTIPLY", mt("SUBTRACT", 0.985, dt.outputs["Value"]), 9.0, clampit=True)
            e = mt("MULTIPLY", mt("MULTIPLY", e, mt("GREATER_THAN", noise(16, 6, 0.7), 0.6 - 0.12 * edge)), 0.85 * edge, clampit=True)
            out = mix(e, out, lin("#c9ccd2") if kind == "paint" else tuple(min(1, x * 1.9 + 0.04) for x in col[:3]) + (1,))
        if not glow and kind not in ("eye", "chrome"):   # dirt settles low down and in patches
            sx = N("ShaderNodeSeparateXYZ"); link(P, sx.inputs[0])
            d = mt("MULTIPLY", mt("SUBTRACT", 1.0, mt("DIVIDE", sx.outputs[2], self.h * 0.45)), mt("MULTIPLY", noise(7, 5), 0.75), clampit=True)
            out = mix(mt("MULTIPLY", d, 0.55), out, lin("#4a3b2e"))
        em = N("ShaderNodeEmission"); mo = N("ShaderNodeOutputMaterial"); link(em.outputs[0], mo.inputs[0])
        pb = N("ShaderNodeBsdfPrincipled")
        if hgt is not None:
            b = N("ShaderNodeBump"); b.inputs["Strength"].default_value = bstr; b.inputs["Distance"].default_value = 0.012; link(hgt, b.inputs["Height"]); link(b.outputs[0], pb.inputs["Normal"])

        def feed(sock, x):
            for l in list(sock.links): nt.links.remove(l)
            if isinstance(x, (int, float)): x = (x, x, x, 1.0) if sock.type == "RGBA" else x
            if isinstance(x, tuple): sock.default_value = x
            else: link(x, sock)
        img = N("ShaderNodeTexImage")

        def use(what, image):
            img.image = image
            for n in nt.nodes: n.select = False
            img.select = True; nt.nodes.active = img
            if what in ("nrm", "ao", "shot"): link(pb.outputs[0], mo.inputs[0])
            else: link(em.outputs[0], mo.inputs[0]); feed(em.inputs[0], {"col": out, "glow": tuple(x * min(1, glow) for x in col[:3]) + (1,), "rough": ro, "metal": met}[what])
        return use

    def _join(self):
        for o in bpy.context.view_layer.objects: o.select_set(False)
        for o in self.parts: o.select_set(True)
        o = self.parts[0]; bpy.context.view_layer.objects.active = o
        bpy.ops.object.join(); o.name = self.name
        t = o.modifiers.new("t", "TRIANGULATE"); t.keep_custom_normals = True
        bpy.ops.object.modifier_apply(modifier="t")
        return o

    def _unwrap(self, o):
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=R(getattr(self, "uvang", 62)), island_margin=0.0035, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")

    def finish(self, out, size=1024, shots=None, samples=48):
        o = self._join(); sc = bpy.context.scene
        sc.render.engine = "CYCLES"; prefs = bpy.context.preferences.addons["cycles"].preferences
        try:
            prefs.compute_device_type = "OPTIX"; prefs.get_devices()
            for d in prefs.devices: d.use = d.type == "OPTIX"
            sc.cycles.device = "GPU"
        except Exception as e: print("CPU bake", e)
        print("TRIS", self.name, len(o.data.polygons), "verts", len(o.data.vertices))
        self._unwrap(o)
        uses = [self._nodes(k) for k in self.mats]
        # the materials the join kept are all used; bake each channel
        w = bpy.data.worlds.new("w"); sc.world = w; w.light_settings.distance = self.h * 0.16
        got = {}
        for what, S, n in (("col", size, 12), ("ao", size, samples), ("nrm", size, 8), ("glow", size, 4), ("rough", size // 2, 4), ("metal", size // 2, 4)):
            im = bpy.data.images.new(what, S, S, float_buffer=False); im.colorspace_settings.name = "sRGB" if what in ("col", "glow") else "Non-Color"
            for u in uses: u(what, im)
            sc.cycles.samples = n
            bpy.ops.object.bake(type={"nrm": "NORMAL", "ao": "AO"}.get(what, "EMIT"), margin=5, use_clear=True)
            a = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(a); got[what] = a.reshape(S, S, 4)
        glow = got["glow"][..., :3].max(-1, keepdims=True)
        ao = got["ao"][..., :1]
        # aofill: what is wholly covered at rest (under a shoulder) gets some light, for when the limb swings away
        ao = ao + getattr(self, "aofill", 0.0) * np.clip(1 - ao / 0.07, 0, 1); ao = np.clip(0.22 + 0.95 * ao, 0, 1); ao = np.maximum(ao, np.clip(glow * 1.6, 0, 1))
        tint = np.stack([ao[..., 0] ** 0.85, ao[..., 0], ao[..., 0] ** 0.92], -1)   # shadows lean warm-violet, not black
        col = got["col"].copy(); col[..., :3] *= tint
        tmp = os.path.join(out, "_tex"); os.makedirs(tmp, exist_ok=True)

        def save(name, arr, S, q, srgb):
            im = bpy.data.images.new(name, S, S); im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
            arr = arr.copy(); arr[..., 3] = 1; im.pixels.foreach_set(arr.ravel()); im.filepath_raw = os.path.join(tmp, f"{self.name}-{name}.jpg"); im.file_format = "JPEG"; im.save(quality=q); return im
        half = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, 4).mean((1, 3))
        orm = np.ones((size // 2, size // 2, 4), np.float32); orm[..., 1] = got["rough"][..., 0]; orm[..., 2] = got["metal"][..., 0]
        maps = {"col": save("col", col, size, getattr(self, "q", 76 if size < 1024 else 58), True), "nrm": save("nrm", half(got["nrm"]), size // 2, 70 if size < 1024 else 60, False), "orm": save("orm", half(orm), size // 4, 70, False)}
        if glow.max() > 0.05: maps["glow"] = save("glow", half(got["glow"]), size // 2, 72, True)
        # one material for the export and the pictures
        m = bpy.data.materials.new(self.name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")

        def tex(k): t = nt.nodes.new("ShaderNodeTexImage"); t.image = maps[k]; return t.outputs[0]
        nt.links.new(tex("col"), b.inputs["Base Color"])
        nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(tex("nrm"), nm.inputs["Color"]); nt.links.new(nm.outputs[0], b.inputs["Normal"])
        sp = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(tex("orm"), sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs["Roughness"]); nt.links.new(sp.outputs[2], b.inputs["Metallic"])
        if "glow" in maps: nt.links.new(tex("glow"), b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.0
        o.data.materials.clear(); o.data.materials.append(m)
        for p in o.data.polygons: p.material_index = 0
        rig = self._rig(o)
        if shots: self._shots(o, rig, shots)
        self._export(o, rig, out, maps, tmp)

    def _rig(self, o):
        arm = bpy.data.armatures.new("rig"); rig = bpy.data.objects.new("rig", arm); bpy.context.scene.collection.objects.link(rig)
        for x in bpy.context.view_layer.objects: x.select_set(False)
        rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="EDIT")
        for n, (h, t, p) in self.bones.items():
            b = arm.edit_bones.new(n); b.head = h; b.tail = h + Vector((0, 0, 0.12)); b.roll = 0   # all upright: a turn means the same for each
            if p: b.parent = arm.edit_bones[p]
        bpy.ops.object.mode_set(mode="OBJECT")
        o.parent = rig; md = o.modifiers.new("a", "ARMATURE"); md.object = rig
        return rig

    def pose(self, rig, clip, t):
        P = self.clips[clip][1](t)
        for pb in rig.pose.bones:
            d = P.get(pb.name, {}); B = pb.bone.matrix_local.to_3x3()
            q = Euler([R(a) for a in d.get("r", (0, 0, 0))]).to_matrix()
            s = d.get("s", 1); s = s if isinstance(s, (tuple, list)) else (s, s, s)
            pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = (B.inverted() @ q @ B).to_quaternion()
            pb.location = B.inverted() @ Vector(d.get("l", (0, 0, 0))); pb.scale = (s[0], s[2], s[1])   # bone y = up

    def _shots(self, o, rig, folder):
        sc = bpy.context.scene; os.makedirs(folder, exist_ok=True); h = self.h
        w = sc.world; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.32, 0.4, 0.55, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.7
        for loc, e, s, c in (((-2, -3, 3.4), 260, 1.2, (1, 0.93, 0.82)), ((2.6, 1.6, 2.4), 240, 0.8, (0.6, 0.8, 1)), ((2.5, -2.5, 1.2), 60, 2, (1, 0.8, 0.9))):
            l = bpy.data.lights.new("l", "AREA"); l.energy = e * h * h / 3; l.size = s * h; l.color = c; lo = bpy.data.objects.new("l", l); lo.location = Vector(loc) * h * 0.6; lo.rotation_euler = (Vector((0, 0, h * 0.45)) - lo.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(lo)
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30); me = bpy.data.meshes.new("g"); bm.to_mesh(me); g = bpy.data.objects.new("g", me); gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.2, 0.22, 1); me.materials.append(gm); sc.collection.objects.link(g)
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
        sc.render.resolution_x = sc.render.resolution_y = 460; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "Standard"; sc.render.image_settings.file_format = "PNG"
        reach = max(max(abs(v.co.x), abs(v.co.y)) for v in o.data.vertices); D = max(h, reach * 1.7) * 2.1
        for i, (a, el, clip, t) in enumerate(((22, 14, "Idle", 0.1), (78, 10, "Walk", 0.25), (-32, 24, "Punch", 0.62), (165, 18, "Run", 0.4))):
            self.pose(rig, clip, t)
            c = Vector((0, 0, h * 0.48)); cam.location = c + Vector((math.sin(R(a)) * math.cos(R(el)), -math.cos(R(a)) * math.cos(R(el)), math.sin(R(el)))) * D
            cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
            sc.render.filepath = os.path.join(folder, f"{self.name}-{i}.png"); bpy.ops.render.render(write_still=True)

    # ------------------------------------------------------------------------------------------ the GLB, written by hand:
    # positions as floats, normals / weights as bytes, uvs and rotations as shorts: about a third of the exporter's size
    def _export(self, o, rig, out, maps, tmp):
        me = o.data; uv = me.uv_layers.active.data; names = list(self.bones); gi = {g.index: names.index(g.name) for g in o.vertex_groups if g.name in names}
        ax = lambda v: (v[0], v[2], -v[1])   # Blender -> glTF
        cn = me.corner_normals; idx, seen, rows = [], {}, []
        for p in me.polygons:
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index; n = cn[li].vector; u = uv[li].uv
                key = (vi, tuple(round(x * 127) for x in ax(n)), round(u.x * 65535), round((1 - u.y) * 65535))
                if key not in seen:
                    seen[key] = len(rows); v = me.vertices[vi]
                    g = sorted(((gi[x.group], x.weight) for x in v.groups if x.group in gi and x.weight > 0.01), key=lambda x: -x[1])[:4] or [(0, 1)]
                    tot = sum(w for _, w in g); w8 = [round(w / tot * 255) for _, w in g]; w8[0] += 255 - sum(w8)
                    rows.append((ax(v.co), key[1], key[2:], [j for j, _ in g] + [0] * (4 - len(g)), w8 + [0] * (4 - len(g))))
                idx.append(seen[key])
        buf, views, accs = bytearray(), [], []

        def acc(data, ct, typ, count, target=None, norm=False, mm=None, stride=None):
            while len(buf) % 4: buf.append(0)
            v = {"buffer": 0, "byteOffset": len(buf), "byteLength": len(data)}
            if target: v["target"] = target
            if stride: v["byteStride"] = stride
            views.append(v); buf.extend(data); a = {"bufferView": len(views) - 1, "componentType": ct, "count": count, "type": typ}
            if norm: a["normalized"] = True
            if mm: a["min"], a["max"] = mm
            accs.append(a); return len(accs) - 1
        n = len(rows); pos = np.array([r[0] for r in rows], np.float32)
        nor = np.zeros((n, 4), np.int8); nor[:, :3] = np.clip([r[1] for r in rows], -127, 127)
        at = {"POSITION": acc(pos.tobytes(), 5126, "VEC3", n, 34962, mm=(pos.min(0).tolist(), pos.max(0).tolist())),
              "NORMAL": acc(nor.tobytes(), 5120, "VEC3", n, 34962, True, stride=4),
              "TEXCOORD_0": acc(np.clip([r[2] for r in rows], 0, 65535).astype(np.uint16).tobytes(), 5123, "VEC2", n, 34962, True),
              "JOINTS_0": acc(np.array([r[3] for r in rows], np.uint8).tobytes(), 5121, "VEC4", n, 34962),
              "WEIGHTS_0": acc(np.array([r[4] for r in rows], np.uint8).tobytes(), 5121, "VEC4", n, 34962, True)}
        ind = acc(np.array(idx, np.uint16).tobytes(), 5123, "SCALAR", len(idx), 34963)
        # joints: rest turned nowhere, so a pose is simply a turn about the figment's own axes
        nodes = [{"name": "mesh", "mesh": 0, "skin": 0}, {"name": "rig", "children": []}]
        base = len(nodes); ibm = []
        for nm in names:
            h, _, p = self.bones[nm]; off = h - (self.bones[p][0] if p else Vector((0, 0, 0)))
            nodes.append({"name": nm, "translation": [round(x, 5) for x in ax(off)]}); H = ax(h)
            ibm.append([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -H[0], -H[1], -H[2], 1])
        for i, nm in enumerate(names):
            p = self.bones[nm][2]; par = nodes[base + names.index(p)] if p else nodes[1]; par.setdefault("children", []).append(base + i)
        ib = acc(np.array(ibm, np.float32).tobytes(), 5126, "MAT4", len(names))
        anims, times = [], {}
        A = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
        for cname, (secs, fn) in self.clips.items():
            k = max(2, round(secs * FPS) + 1); T = np.linspace(0, secs, k, dtype=np.float32)
            if k not in times or times[k][0] != secs: times[k] = (secs, acc(T.tobytes(), 5126, "SCALAR", k, mm=([0.0], [float(secs)])))
            tin = times[k][1]; poses = [fn(i / (k - 1)) for i in range(k)]; ch, sm = [], []
            for i, nm in enumerate(names):
                rs = [p.get(nm, {}).get("r", (0, 0, 0)) for p in poses]; ls = [p.get(nm, {}).get("l", (0, 0, 0)) for p in poses]; ss = [p.get(nm, {}).get("s", 1) for p in poses]
                off = Vector(self.bones[nm][0]) - (self.bones[self.bones[nm][2]][0] if self.bones[nm][2] else Vector((0, 0, 0)))

                def track(path, acci): sm.append({"input": tin, "output": acci}); ch.append({"sampler": len(sm) - 1, "target": {"node": base + i, "path": path}})
                if any(any(r) for r in rs):
                    qs, last = [], None
                    for r in rs:
                        q = (A @ Euler([R(a) for a in r]).to_matrix() @ A.inverted()).to_quaternion()
                        if last and q.dot(last) < 0: q.negate()
                        last = q; qs.append([round(c * 32767) for c in (q.x, q.y, q.z, q.w)])
                    track("rotation", acc(np.array(qs, np.int16).tobytes(), 5122, "VEC4", k, norm=True))
                if any(any(l) for l in ls): track("translation", acc(np.array([ax(off + Vector(l)) for l in ls], np.float32).tobytes(), 5126, "VEC3", k))
                if any(s != 1 for s in ss):
                    S = [(s, s, s) if isinstance(s, (int, float)) else (s[0], s[2], s[1]) for s in ss]
                    track("scale", acc(np.array(S, np.float32).tobytes(), 5126, "VEC3", k))
            anims.append({"name": cname, "channels": ch, "samplers": sm})
        images = []
        for k in maps:
            d = open(os.path.join(tmp, f"{self.name}-{k}.jpg"), "rb").read()
            while len(buf) % 4: buf.append(0)
            views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(d)}); buf.extend(d); images.append({"bufferView": len(views) - 1, "mimeType": "image/jpeg", "name": k})
        ti = {k: {"index": i} for i, k in enumerate(maps)}
        mat = {"name": self.name, "pbrMetallicRoughness": {"baseColorTexture": ti["col"], "metallicRoughnessTexture": ti["orm"]}, "normalTexture": ti["nrm"]}
        if "glow" in ti: mat["emissiveTexture"] = ti["glow"]; mat["emissiveFactor"] = [1, 1, 1]
        while len(buf) % 4: buf.append(0)
        g = {"asset": {"version": "2.0", "generator": "City Fun Time figment_models.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [1, 0]}],
             "nodes": nodes, "meshes": [{"primitives": [{"attributes": at, "indices": ind, "material": 0}]}], "skins": [{"joints": [base + i for i in range(len(names))], "inverseBindMatrices": ib, "skeleton": 1}],
             "materials": [mat], "textures": [{"source": i, "sampler": 0} for i in range(len(maps))], "samplers": [{"magFilter": 9729, "minFilter": 9987}], "images": images, "animations": anims,
             "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(buf)}]}
        js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
        f = os.path.join(out, f"mon-{self.name}.glb")
        with open(f, "wb") as h: h.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(buf), 0x004E4942) + buf)
        print("GLB", self.name, round(os.path.getsize(f) / 1024), "KB", len(idx) // 3, "tris", n, "verts")
