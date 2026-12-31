"""What every modelling script of the street shares (2026-12-15): the Prop class, the baked occlusion and a slimmer. The pieces it used
to model itself (lamp, bench, bins, bags...) are in models_pave.py since 2026-12-31, which writes theme/assets/props.glb.

The game draws hundreds of pieces as instances with one shared material (cft-gfx pbr), so instead of one texture set per prop each
vertex carries
    _COL  its colour as the game uses it (display sRGB) x the baked occlusion
    _MK   its surface class (cft-gfx: 0 stone / matte, 3 metal, 8 leaves, 9 plastic / enamel, 10 wood ...), which picks the
          roughness, metalness and the Blender-rendered detail texture + bump (mat-*.jpg, tools/material_render.py)
Everything faces +Y here (= -z in the game) and stands on z = 0.
"""
import bpy, bmesh, math
from mathutils import Matrix, Vector


def srgb(h):
    return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)


class Prop:
    """Parts with a colour and a surface class, joined into one mesh at the end."""
    def __init__(self, name):
        self.name, self.parts = name, []

    def obj(self, me, col, k, smooth=True, bevel=0, mat=None):
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        if mat is not None:
            me.transform(mat)
        if bevel:
            m = o.modifiers.new("b", "BEVEL")
            m.width, m.segments, m.limit_method, m.angle_limit = bevel, 2, "ANGLE", 0.6
        for p in me.polygons:
            p.use_smooth = smooth
        self.parts.append((o, srgb(col) if isinstance(col, int) else col, k))
        return o

    def box(self, sx, sy, sz, x, y, z, col, k, bevel=0.008, rot=None):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free()
        m = Matrix.Translation((x, y, z)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((sx, sy, sz, 1))
        me.transform(m)
        return self.obj(me, col, k, False, bevel)

    def lathe(self, prof, col, k, seg=20, mat=None, flute=None):
        """prof = [(radius, height)...] turned round z. flute = (count, depth, z0, z1): grooves down a column."""
        vs, fs = [], []
        for r, z in prof:
            for i in range(seg):
                a = i / seg * math.tau
                q = r
                if flute and flute[2] <= z <= flute[3] and i % 2:
                    q = r - flute[1]
                vs.append((math.cos(a) * q, math.sin(a) * q, z))
        for j in range(len(prof) - 1):
            for i in range(seg):
                a, b = j * seg + i, j * seg + (i + 1) % seg
                fs.append((a, b, b + seg, a + seg))
        if prof[-1][0] > 1e-4:
            fs.append(tuple((len(prof) - 1) * seg + i for i in range(seg)))
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
        o = self.obj(me, col, k, True, 0, mat)
        me.set_sharp_from_angle(angle=0.7)
        return o

    def tube(self, pts, r, col, k, seg=6):
        """A round bar along points (smooth path); r = radius or a list of radii."""
        pts = [Vector(p) for p in pts]
        vs, fs = [], []
        up = Vector((0, 0, 1))
        for j, p in enumerate(pts):
            t = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized()
            s = t.cross(up if abs(t.z) < 0.95 else Vector((1, 0, 0))).normalized()
            u = s.cross(t)
            rr = r[j] if isinstance(r, (list, tuple)) else r
            for i in range(seg):
                a = i / seg * math.tau
                vs.append(p + s * math.cos(a) * rr + u * math.sin(a) * rr)
        for j in range(len(pts) - 1):
            for i in range(seg):
                a, b = j * seg + i, j * seg + (i + 1) % seg
                fs.append((a, b, b + seg, a + seg))
        fs.append(tuple(reversed(range(seg)))); fs.append(tuple((len(pts) - 1) * seg + i for i in range(seg)))
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        return self.obj(me, col, k)

    def leaf(self, base, yaw, length, width, lift, droop, col, k=8, seg=5, fold=0.25):
        """An arching leaf blade: up by `lift`, bending down by `droop`, folded along its midrib; both sides."""
        d, s = Vector((math.cos(yaw), math.sin(yaw), 0)), Vector((-math.sin(yaw), math.cos(yaw), 0))
        vs, fs = [], []
        for j in range(seg + 1):
            t = j / seg
            c = Vector(base) + d * length * (t - 0.12 * t * t) + Vector((0, 0, lift * t - droop * t * t))
            w = width * math.sin(math.pi * min(1, 0.12 + 0.88 * t) ** 0.8) * 0.5
            vs += [c - s * w + Vector((0, 0, w * fold)), c, c + s * w + Vector((0, 0, w * fold))]
        for j in range(seg):
            a = j * 3
            fs += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        n = len(vs)
        vs += [v - Vector((0, 0, 0.0015)) for v in vs]
        fs += [tuple(n + i for i in reversed(f)) for f in fs]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
        return self.obj(me, col, k)

    def join(self):
        deps = []
        for o, col, k in self.parts:
            bpy.context.view_layer.objects.active = o
            for m in list(o.modifiers):
                with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
                    bpy.ops.object.modifier_apply(modifier=m.name)
            me = o.data
            c = me.attributes.new("_COL", "FLOAT_VECTOR", "POINT"); c.data.foreach_set("vector", list(col) * len(me.vertices))
            a = me.attributes.new("_MK", "FLOAT", "POINT"); a.data.foreach_set("value", [float(k)] * len(me.vertices))
            deps.append(o)
        bpy.ops.object.select_all(action="DESELECT")
        for o in deps:
            o.select_set(True)
        bpy.context.view_layer.objects.active = deps[0]
        bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = o.data.name = self.name
        return o


def bake(objs):
    """Cycles ambient occlusion into each vertex, multiplied into _COL."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 64
    sc.render.bake.target = "VERTEX_COLORS"
    w = bpy.data.worlds.new("w"); sc.world = w
    w.light_settings.distance = 0.5
    mat = bpy.data.materials.new("m")
    for o in objs:
        for q in objs:
            q.hide_render = q is not o
        o.data.materials.clear(); o.data.materials.append(mat)
        ca = o.data.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
        o.data.color_attributes.active_color = ca
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="AO")
        me, n = o.data, len(o.data.vertices)
        ao, col = [0.0] * (n * 4), [0.0] * (n * 3)
        me.color_attributes["AO"].data.foreach_get("color", ao)
        me.attributes["_COL"].data.foreach_get("vector", col)
        low = 0.45 if o.name != "manhole" else 0.7
        for i in range(n):
            a = low + (1 - low) * max(0.0, min(1.0, ao[i * 4])) ** 0.8
            for k in range(3):
                col[i * 3 + k] *= a
        me.attributes["_COL"].data.foreach_set("vector", col)
        me.color_attributes.remove(me.color_attributes["AO"])
        print("PROP", o.name, "tris", sum(len(p.vertices) - 2 for p in me.polygons))
    for q in objs:
        q.hide_render = False


def slim(o, most):
    """Collapse the smallest details until `most` triangles are left (the baked colours ride along)."""
    n = sum(len(f.vertices) - 2 for f in o.data.polygons)
    if n > most:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = most / n
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="d")
    print("SLIM", o.name, n, "->", sum(len(f.vertices) - 2 for f in o.data.polygons))
