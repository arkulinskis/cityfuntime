"""Street furniture modelled in Blender (2026-12-15; the user: "replace placeholder shapes like simple spheres/sticks in
planters or flat blockouts with higher-detail meshes").

    blender -b -P tools/prop_models.py [-- preview.png]

Writes theme/assets/props.glb: one mesh per prop, real bevels and turned profiles, ambient occlusion baked with Cycles
into the colours. The game draws hundreds of them as instances with one shared material (cft-gfx pbr), so instead of one
texture set per prop each vertex carries
    _COL  its colour as the game uses it (display sRGB) x the baked occlusion
    _MK   its surface class (cft-gfx: 0 stone / matte, 3 metal, 8 leaves, 9 plastic / enamel, 10 wood ...), which picks the
          roughness, metalness and the Blender-rendered detail texture + bump (mat-*.jpg, tools/material_render.py)
cft-world loadProps() swaps these shapes into PROP / DECOR once the file is in; without it (or on low quality) the simple
coded shapes stay. Everything faces +Y here (= -z in the game) and stands on z = 0. Sizes must match the coded shapes:
collisions, the lamp's light point (0, 5.15, -1.35) and the smashing code use those. Bump ?v= in loadProps afterwards.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "theme", "assets", "props.glb")
random.seed(5)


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


IRON, IRON2, STONE = 0x30343a, 0x24272c, 0xffffff


def lamp():
    p = Prop("lamp")
    p.lathe([(0.20, 0), (0.20, 0.05), (0.17, 0.09), (0.175, 0.30), (0.15, 0.36), (0.155, 0.42), (0.115, 0.52), (0.095, 0.72), (0.105, 0.76), (0.082, 0.82)], IRON, 3, 16)
    p.lathe([(0.076, 0.8), (0.07, 2.2), (0.06, 4.1), (0.052, 4.75)], IRON, 3, 16, flute=(8, 0.008, 0.9, 4.7))
    p.lathe([(0.052, 4.7), (0.085, 4.74), (0.085, 4.79), (0.05, 4.84), (0.045, 5.45), (0.06, 5.48), (0.062, 5.54), (0.03, 5.6), (0.012, 5.72), (0.0, 5.74)], IRON, 3, 14)
    arm = [(0, 1.35 * (1 - math.cos(a)) / 1.0 * 0.5 + 0.0, 4.95 + 0.62 * math.sin(a)) for a in [i / 10 * math.pi for i in range(11)]]
    arm = [(0, y, max(z, 5.36) if y > 1.2 else z) for _, y, z in arm]
    p.tube(arm, 0.026, IRON, 3, 8)
    p.tube([(0, 0.03 + 0.17 * t * (1.6 - t) * 2.2, 4.86 + 0.48 * t + 0.07 * math.sin(t * 6)) for t in [i / 8 for i in range(9)]], 0.014, IRON, 3, 6)   # scroll bracket
    at = Matrix.Translation((0, 1.35, 0))
    p.lathe([(0.0, 5.47), (0.035, 5.46), (0.05, 5.40), (0.08, 5.385), (0.11, 5.34), (0.21, 5.27), (0.30, 5.19), (0.325, 5.14), (0.315, 5.135), (0.29, 5.18), (0.20, 5.25), (0.10, 5.31)], IRON2, 3, 20, at)
    return p


def bench():
    p = Prop("bench")
    for s in (-0.75, 0.75):
        seat = [(s, 0.27, 0.0), (s, 0.235, 0.12), (s, 0.18, 0.26), (s, 0.20, 0.40), (s, 0.24, 0.445), (s, 0.0, 0.43), (s, -0.2, 0.435), (s, -0.255, 0.60), (s, -0.31, 0.80), (s, -0.36, 1.0)]
        p.tube(seat, 0.024, IRON, 3, 6)
        p.tube([(s, -0.30, 0.0), (s, -0.25, 0.14), (s, -0.17, 0.28), (s, -0.19, 0.42)], 0.024, IRON, 3, 6)
        p.tube([(s, 0.18, 0.25), (s, 0.0, 0.19), (s, -0.17, 0.27)], 0.016, IRON, 3, 6)
        p.tube([(s, 0.235, 0.44), (s, 0.26, 0.56), (s, 0.20, 0.645), (s, 0.0, 0.655), (s, -0.26, 0.65)], 0.02, IRON, 3, 6)   # armrest
        for y in (0.27, -0.30):
            p.box(0.07, 0.09, 0.02, s, y, 0.01, IRON, 3, 0.006)
    for i, y in enumerate((0.225, 0.135, 0.045, -0.045, -0.135)):
        p.box(1.66, 0.075, 0.032, 0, y, 0.47, (0x8d6238, 0x9b6f43, 0x84592f)[i % 3], 10, 0.007)
    for i, (y, z) in enumerate(((-0.225, 0.60), (-0.262, 0.705), (-0.298, 0.81), (-0.334, 0.915))):
        p.box(1.66, 0.028, 0.085, 0, y, z, (0x9b6f43, 0x84592f, 0x8d6238)[i % 3], 10, 0.007, Matrix.Rotation(0.33, 4, "X"))
    for s in (-0.75, 0.75):
        for y in (0.225, 0.045, -0.135):
            p.lathe([(0.011, 0.486), (0.011, 0.491), (0.0, 0.493)], 0x9aa0a6, 3, 6, Matrix.Translation((s, y, 0)))
    return p


def hydrant():
    p = Prop("hydrant")
    R, Y = 0xb4332a, 0xd9a032
    p.lathe([(0.20, 0), (0.20, 0.035), (0.145, 0.045), (0.14, 0.10), (0.125, 0.12), (0.122, 0.50), (0.165, 0.51), (0.165, 0.55), (0.135, 0.56), (0.14, 0.62), (0.12, 0.70), (0.08, 0.76), (0.045, 0.785), (0.045, 0.80), (0.032, 0.80), (0.032, 0.85), (0.0, 0.852)], R, 9, 20)
    for i in range(8):
        a = i / 8 * math.tau
        for r, z in ((0.175, 0.035), (0.148, 0.55)):
            p.lathe([(0.014, z), (0.014, z + 0.016), (0.0, z + 0.018)], 0x6a2a24, 3, 6, Matrix.Translation((math.cos(a) * r, math.sin(a) * r, 0)))
    for ax, r, l in ((0, 0.055, 0.20), (math.pi, 0.055, 0.20), (math.pi / 2, 0.075, 0.21)):
        m = Matrix.Rotation(ax, 4, "Z") @ Matrix.Translation((0, 0, 0.42)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
        p.lathe([(r * 0.8, 0.08), (r * 0.8, l - 0.07), (r * 1.12, l - 0.065), (r * 1.12, l - 0.012), (r * 0.95, l), (0.022, l + 0.002), (0.022, l + 0.028), (0.0, l + 0.03)], Y, 9, 12, m)
    return p


def bin_():
    p = Prop("bin")
    G, D = 0x2c4a3e, 0x1d2f29
    for i in range(20):
        a = i / 20 * math.tau
        c, s = math.cos(a), math.sin(a)
        rot = Matrix.Rotation(a, 4, "Z")
        p.box(0.012, 0.055, 0.80, c * 0.262, s * 0.262, 0.47, G, 3, 0.003, rot)
    for z in (0.07, 0.46, 0.86):
        p.lathe([(0.25, z), (0.278, z), (0.278, z + 0.035), (0.25, z + 0.035)], D, 3, 20)
    p.lathe([(0.235, 0.05), (0.24, 0.9)], 0x15181b, 9, 16)
    p.lathe([(0.285, 0.895), (0.30, 0.91), (0.30, 0.945), (0.27, 0.985), (0.185, 1.03), (0.175, 1.02), (0.17, 0.97)], G, 3, 24)
    p.lathe([(0.17, 0.965), (0.0, 0.94)], 0x0c0e10, 9, 16)
    for i in range(3):
        a = i / 3 * math.tau + 0.4
        p.box(0.05, 0.05, 0.06, math.cos(a) * 0.2, math.sin(a) * 0.2, 0.03, D, 3, 0.006)
    p.box(0.16, 0.012, 0.11, 0, 0.272, 0.62, 0xd9d6cc, 9, 0.003)
    return p


def box():
    p = Prop("box")
    B, D = 0x23548a, 0x1a3f69
    vs = []
    n = 10
    prof = [(-0.22, 0.16), (0.22, 0.16), (0.22, 0.86)] + [(0.22 * math.cos(i / n * math.pi), 0.86 + 0.22 * math.sin(i / n * math.pi)) for i in range(1, n)] + [(-0.22, 0.86)]
    for x in (-0.25, 0.25):
        vs += [(x, y, z) for y, z in prof]
    m = len(prof)
    fs = [tuple(reversed(range(m))), tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    p.obj(me, B, 9, True, 0.012)
    me.set_sharp_from_angle(angle=0.6)
    p.box(0.38, 0.03, 0.16, 0, 0.205, 0.92, D, 9, 0.01, Matrix.Rotation(0.25, 4, "X"))       # the flap
    p.tube([(-0.12, 0.235, 0.90), (-0.12, 0.265, 0.90), (0.12, 0.265, 0.90), (0.12, 0.235, 0.90)], 0.008, 0xb9c0c8, 3, 6)
    p.box(0.40, 0.012, 0.42, 0, 0.222, 0.48, D, 9, 0.006)
    p.box(0.22, 0.006, 0.12, 0, 0.231, 0.58, 0xe9e6dc, 9, 0.002)
    p.lathe([(0.02, 0.0), (0.02, 0.012), (0.0, 0.014)], 0xb9c0c8, 3, 8, Matrix.Translation((0.14, 0.229, 0.40)) @ Matrix.Rotation(-math.pi / 2, 4, "X"))
    for x in (-0.2, 0.2):
        for y in (-0.17, 0.17):
            p.box(0.05, 0.05, 0.18, x, y, 0.09, IRON, 3, 0.006)
            p.box(0.09, 0.09, 0.015, x, y, 0.008, IRON, 3, 0.003)
    return p


def pot():
    p = Prop("planter_a")       # drawn white: the game tints each one (DECOR_TINTS.planter: stone, terracotta, slate)
    p.lathe([(0.30, 0.0), (0.33, 0.015), (0.33, 0.07), (0.30, 0.10), (0.29, 0.13), (0.40, 0.26), (0.51, 0.42), (0.575, 0.58), (0.585, 0.66), (0.625, 0.675), (0.64, 0.70), (0.64, 0.745), (0.625, 0.765), (0.56, 0.765), (0.54, 0.74), (0.53, 0.66)], STONE, 0, 32)
    p.lathe([(0.553, 0.50), (0.572, 0.515), (0.578, 0.54), (0.572, 0.56)], STONE, 0, 32)
    return p


def plants():
    p = Prop("planter_b")
    p.lathe([(0.545, 0.68), (0.3, 0.72), (0.0, 0.735)], 0x3a2a1e, 0, 20)
    greens = (0x3f6b34, 0x4c7a3a, 0x35602f, 0x5d8a45, 0x6f9650)
    r = random.random
    # broad arching leaves (hosta-like) in three rings, then grassy blades in the middle
    for ring, (n, L, W, lift, dr) in enumerate(((11, 0.50, 0.17, 0.22, 0.36), (9, 0.42, 0.14, 0.40, 0.34), (7, 0.30, 0.10, 0.48, 0.22))):
        for i in range(n):
            a = (i + r() * 0.7) / n * math.tau
            q = 0.22 - ring * 0.07
            p.leaf((math.cos(a) * q, math.sin(a) * q, 0.72), a, L * (0.8 + 0.4 * r()), W * (0.8 + 0.4 * r()), lift * (0.8 + 0.4 * r()), dr * (0.8 + 0.4 * r()), random.choice(greens))
    for i in range(16):
        a = r() * math.tau
        p.leaf((math.cos(a) * 0.08, math.sin(a) * 0.08, 0.72), a, 0.22 + 0.2 * r(), 0.022, 0.62 + 0.25 * r(), 0.22 * r(), random.choice(greens[3:]), 8, 4, 0.1)
    # ivy trailing over the rim
    for i in range(9):
        a = (i + r() * 0.6) / 9 * math.tau
        L = 0.28 + 0.34 * r()
        pts = [(0.46, 0.75), (0.60, 0.79), (0.67, 0.745), (0.685, 0.745 - L * 0.5), (0.665, 0.745 - L)]
        path = [(math.cos(a + j * 0.05) * q, math.sin(a + j * 0.05) * q, z) for j, (q, z) in enumerate(pts)]
        p.tube(path, 0.005, 0x4a4a2a, 8, 3)
        for j in range(13):
            t = j / 12 * (len(path) - 1.001)
            b = Vector(path[int(t)]).lerp(Vector(path[int(t) + 1]), t % 1)
            p.leaf(b, a + (r() - 0.5) * 2.4, 0.075 + 0.04 * r(), 0.07, 0.03, 0.05 + 0.04 * r(), random.choice(greens[:4]), 8, 2)
    # lilies: six petals curling back, on stems
    for i in range(6):
        a = (i + 0.5 * r()) / 6 * math.tau
        x, y, z = math.cos(a) * 0.2, math.sin(a) * 0.2, 1.12 + 0.2 * r()
        p.tube([(x * 0.3, y * 0.3, 0.72), (x * 0.7, y * 0.7, 0.95), (x, y, z)], 0.007, 0x4c7a3a, 8, 5)
        col = (0xf3efe6, 0xf3c9c0, 0xf0a868)[i % 3]
        for k in range(6):
            p.leaf((x, y, z), k / 6 * math.tau + r() * 0.2, 0.115, 0.05, 0.10, 0.075, col, 6, 4, 0.3)
        for k in range(3):
            q = k / 3 * math.tau
            p.tube([(x, y, z), (x + math.cos(q) * 0.02, y + math.sin(q) * 0.02, z + 0.075)], 0.003, 0xc9862f, 0, 3)
    return p


def manhole():
    p = Prop("manhole")
    p.lathe([(0.40, -0.02), (0.40, 0.006), (0.352, 0.006), (0.348, -0.004), (0.338, -0.004), (0.334, 0.004), (0.0, 0.004)], 0x4a4c50, 3, 32)
    for i in range(-5, 6):
        for j in range(-5, 6):
            x, y = i * 0.056, j * 0.056
            if math.hypot(x, y) < 0.30:
                p.box(0.036, 0.012, 0.005, x, y, 0.0065, 0x5c5f63, 3, 0, Matrix.Rotation(0.785 if (i + j) % 2 else -0.785, 4, "Z"))
    for s in (-1, 1):
        p.box(0.05, 0.02, 0.004, s * 0.31, 0, 0.0045, 0x101214, 3, 0)
    return p


# ---- the denser street (2026-12-15; the user: "street furniture, signs, planters and detailed props... richer and denser").
# Names d_<kind> become DECOR[<kind>].b in cft-world (own colours), da_<kind> its tinted part (.a, modelled white).
def turn(x, y, z, ax=0, ay=0, az=0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(az, 4, "Z") @ Matrix.Rotation(ay, 4, "Y") @ Matrix.Rotation(ax, 4, "X")


def ring(p, c, R, r, col, k, seg=24, plane="xz", tseg=6):
    pts = []
    for i in range(seg + 1):
        a = i / seg * math.tau
        u, v = math.cos(a) * R, math.sin(a) * R
        pts.append((c[0] + u, c[1], c[2] + v) if plane == "xz" else (c[0] + u, c[1] + v, c[2]))
    p.tube(pts, r, col, k, tseg)


def bags():
    p = Prop("d_bags")
    for i, (x, y, q, h) in enumerate(((0, 0, 0.33, 0.62), (0.52, 0.1, 0.29, 0.52), (-0.45, 0.16, 0.27, 0.48), (0.2, 0.42, 0.25, 0.42), (0.1, 0.1, 0.24, 0.95))):
        base = 0.46 if i == 4 else 0.0
        n, m = 14, 9
        vs, fs = [], []
        for j in range(m + 1):
            t = j / m
            rr = q * (math.sin(math.pi * min(1, 0.16 + t * 0.80)) ** 0.62) * (1 if t < 0.86 else 0.55)
            for a in range(n):
                g = a / n * math.tau
                f = 1 + 0.10 * math.sin(g * 5 + i * 2 + t * 4) + 0.07 * math.sin(g * 9 - t * 9 + i) * t
                vs.append((x + math.cos(g) * rr * f, y + math.sin(g) * rr * f, base + t * (h - base)))
        for j in range(m):
            for a in range(n):
                b, c = j * n + a, j * n + (a + 1) % n
                fs.append((b, c, c + n, b + n))
        fs.append(tuple(m * n + a for a in range(n)))
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
        p.obj(me, (0x1c1e22, 0x22252a, 0x2c3a30, 0x1c1e22, 0x24262b)[i], 1)
        p.lathe([(0.035, h - 0.02), (0.02, h + 0.02), (0.06, h + 0.085), (0.0, h + 0.07)], 0x26292e, 1, 8, Matrix.Translation((x, y, 0)))
    p.box(0.5, 0.36, 0.3, -0.75, -0.12, 0.15, 0x9a7448, 0, 0.006, Matrix.Rotation(0.3, 4, "Z"))          # a cardboard box
    p.box(0.34, 0.05, 0.004, -0.75, -0.12, 0.302, 0xc9b184, 0, 0, Matrix.Rotation(0.3, 4, "Z"))
    return p


def bikes():
    p = Prop("d_bikes")
    for x in (-0.55, 0.0, 0.55):                                                                           # three steel hoops
        p.tube([(x, -0.32, 0), (x, -0.32, 0.6)] + [(x, -0.32 * math.cos(a), 0.6 + 0.2 * math.sin(a)) for a in [i / 8 * math.pi for i in range(1, 8)]] + [(x, 0.32, 0.6), (x, 0.32, 0)], 0.026, 0x9aa0a6, 3, 8)
    for bx, col in ((-0.43, 0x2f7f8f), (0.13, 0xb4332a)):
        W1, W2, R = (bx, -0.52, 0.34), (bx, 0.52, 0.34), 0.325
        for c in (W1, W2):
            pts = [(c[0], c[1] + math.cos(i / 22 * math.tau) * R, c[2] + math.sin(i / 22 * math.tau) * R) for i in range(23)]
            p.tube(pts, 0.019, 0x17181b, 6, 6)
            p.tube([(q[0], c[1] + (q[1] - c[1]) * 0.93, c[2] + (q[2] - c[2]) * 0.93) for q in pts], 0.008, 0xb9c0c8, 3, 4)
            for i in range(8):
                a = i / 8 * math.pi
                p.tube([(c[0], c[1] - math.cos(a) * R * 0.92, c[2] - math.sin(a) * R * 0.92), (c[0], c[1] + math.cos(a) * R * 0.92, c[2] + math.sin(a) * R * 0.92)], 0.0022, 0xb9c0c8, 3, 3)
        bb, seat, head = (bx, -0.08, 0.30), (bx, -0.21, 0.80), (bx, 0.36, 0.83)
        for a, b, r in ((bb, seat, 0.017), (bb, (bx, 0.385, 0.74), 0.02), ((bx, -0.19, 0.74), head, 0.017), (W1, bb, 0.011), (W1, (bx, -0.19, 0.74), 0.010), ((bx, 0.345, 0.90), (bx, 0.41, 0.68), 0.02), ((bx, 0.41, 0.68), W2, 0.013)):
            p.tube([a, b], r, col, 1, 7)
        p.tube([seat, (bx, -0.235, 0.92)], 0.013, 0xb9c0c8, 3, 6)
        p.box(0.13, 0.25, 0.05, bx, -0.23, 0.945, 0x1d1c1b, 9, 0.02)
        p.tube([(bx - 0.27, 0.22, 0.99), (bx - 0.25, 0.33, 1.0), (bx, 0.36, 0.97), (bx + 0.25, 0.33, 1.0), (bx + 0.27, 0.22, 0.99)], 0.012, 0xb9c0c8, 3, 6)
        for s in (-1, 1):
            p.tube([(bx + s * 0.272, 0.24, 0.99), (bx + s * 0.27, 0.13, 0.985)], 0.017, 0x1d1c1b, 9, 6)
            p.tube([(bx, -0.08, 0.30), (bx + s * 0.06, -0.08 + s * 0.11, 0.30 - s * 0.12)], 0.008, 0x9aa0a6, 3, 5)
            p.box(0.08, 0.09, 0.018, bx + s * 0.10, -0.08 + s * 0.11, 0.30 - s * 0.12, 0x24262b, 9, 0.004)
        p.lathe([(0.095, -0.003), (0.095, 0.003), (0.0, 0.004)], 0x6b7076, 3, 16, turn(bx + 0.03, -0.08, 0.30, 0, math.pi / 2))
    return p


def news():
    p = Prop("d_news")
    for i, col in enumerate((0xb4332a, 0x23548a, 0xd9a032)):
        x = (i - 1) * 0.52
        p.box(0.46, 0.40, 0.52, x, 0, 0.80, col, 9, 0.018)
        p.box(0.47, 0.30, 0.10, x, -0.045, 1.09, col, 9, 0.03)
        p.box(0.36, 0.012, 0.30, x, 0.2, 0.86, 0x15181b, 2, 0.004)
        p.box(0.30, 0.008, 0.24, x, 0.207, 0.85, 0xe4dfd0, 0, 0)                                            # the front page
        p.box(0.24, 0.004, 0.035, x, 0.213, 0.94, 0x24262b, 0, 0)
        p.box(0.12, 0.004, 0.10, x - 0.05, 0.213, 0.85, 0x8a8f96, 0, 0)
        p.box(0.16, 0.03, 0.02, x, 0.225, 0.68, 0xb9c0c8, 3, 0.006)
        p.box(0.10, 0.10, 0.5, x, 0, 0.29, IRON, 3, 0.01)
        p.box(0.36, 0.32, 0.04, x, 0, 0.02, IRON, 3, 0.008)
    return p


def aframe():
    p = Prop("d_aframe")
    for s in (-1, 1):
        rot = Matrix.Rotation(s * 0.24, 4, "X")
        y = s * 0.135
        p.box(0.60, 0.022, 0.86, 0, y, 0.55, 0x24282c, 0, 0.003, rot)
        for x in (-0.30, 0.30):
            p.box(0.045, 0.035, 1.06, x, y, 0.515, 0x8d6238, 10, 0.006, rot)
        for z in (0.12, 0.98):
            p.box(0.60, 0.034, 0.05, 0, y - s * (z - 0.55) * 0.245, z, 0x8d6238, 10, 0.006, rot)
        for j, (w, h, o, c) in enumerate(((0.40, 0.05, 0.84, 0xf3efe6), (0.30, 0.026, 0.74, 0xf0c060), (0.36, 0.018, 0.66, 0xe9e6dc), (0.28, 0.018, 0.61, 0xe9e6dc), (0.34, 0.018, 0.56, 0xe9e6dc), (0.16, 0.12, 0.40, 0xe08a6a))):
            p.box(w, 0.004, h, (j % 2) * 0.03 - 0.015, y + s * 0.0125 - s * (o - 0.55) * 0.245, o, c, 0, 0, rot)      # chalk lines
    return p


def meter():
    p = Prop("d_meter")
    p.lathe([(0.06, 0), (0.06, 0.02), (0.032, 0.03), (0.03, 1.08), (0.05, 1.09), (0.05, 1.13)], 0x7d838a, 3, 12)
    p.box(0.19, 0.12, 0.22, 0, 0, 1.25, 0x4a5058, 3, 0.03)
    p.lathe([(0.095, -0.058), (0.095, 0.058)], 0x4a5058, 3, 18, turn(0, 0, 1.36, math.pi / 2))
    p.lathe([(0.075, 0.0), (0.075, 0.006), (0.0, 0.007)], 0x9fb8bf, 2, 18, turn(0, 0.06, 1.37, -math.pi / 2))
    p.box(0.10, 0.008, 0.05, 0, 0.062, 1.23, 0x15181b, 9, 0.003)
    p.box(0.05, 0.01, 0.012, 0, 0.065, 1.18, 0xb9c0c8, 3, 0.002)
    p.box(0.12, 0.006, 0.16, 0, 0.032, 0.85, 0x2f6b4a, 9, 0.002)
    return p


def bollards():
    p = Prop("d_bollards")
    for x in (-0.85, 0, 0.85):
        m = Matrix.Translation((x, 0, 0))
        p.lathe([(0.125, 0), (0.125, 0.04), (0.10, 0.07), (0.10, 0.14), (0.075, 0.17), (0.068, 0.74), (0.088, 0.76), (0.088, 0.80), (0.066, 0.82), (0.072, 0.88), (0.05, 0.95), (0.02, 0.985), (0.0, 0.99)], IRON, 3, 16, m)
        p.lathe([(0.071, 0.60), (0.072, 0.66)], 0xd8d4c8, 9, 16, m)
    for a in (-0.85, 0.0):                                                                                   # chains between them
        n = 14
        for i in range(n):
            t = (i + 0.5) / n
            x, z = a + 0.07 + 0.71 * t, 0.78 - 0.62 * t * (1 - t)
            p.tube([(x - 0.028, 0, z), (x, 0.012 if i % 2 else 0, z + (0 if i % 2 else 0.012)), (x + 0.028, 0, z), (x, -0.012 if i % 2 else 0, z - (0 if i % 2 else 0.012)), (x - 0.028, 0, z)], 0.005, IRON2, 3, 4)
    return p


def barrier():
    p = Prop("d_barrier")
    for x in (-0.65, 0.65):
        for s in (-1, 1):
            p.box(0.045, 0.045, 1.08, x, s * 0.16, 0.52, 0xb9b4a8, 3, 0.005, Matrix.Rotation(s * 0.3, 4, "X"))
        p.lathe([(0.075, 1.08), (0.085, 1.10), (0.085, 1.22), (0.05, 1.25), (0.0, 1.255)], 0xf09a2c, 2, 14, Matrix.Translation((x, 0, 0)))
    for z, y in ((0.86, 0.085), (0.48, 0.20)):
        p.box(1.55, 0.025, 0.24, 0, y, z, 0xe9e4d8, 9, 0.006)
        for i in range(6):
            x = -0.64 + i * 0.256
            for f in (-1, 1):
                p.box(0.10, 0.006, 0.30, x, y + f * 0.0135, z, 0xd8662a, 9, 0, Matrix.Rotation(0.7, 4, "Y") @ Matrix.Diagonal((1, 1, 0.86, 1)))
    for x in (-0.65, 0.65):
        p.box(0.34, 0.24, 0.10, x, -0.1, 0.06, 0x8a7a5c, 6, 0.04)                                           # sandbags
    return p


def boxplanter_a():
    p = Prop("da_boxplanter")
    p.box(1.9, 0.62, 0.50, 0, 0, 0.31, STONE, 0, 0.03)
    p.box(2.0, 0.72, 0.09, 0, 0, 0.60, STONE, 0, 0.02)
    p.box(1.96, 0.68, 0.07, 0, 0, 0.035, STONE, 0, 0.012)
    return p


def boxplanter():
    p = Prop("d_boxplanter")
    r = random.random
    p.box(1.8, 0.54, 0.04, 0, 0, 0.635, 0x3a2a1e, 0, 0)
    greens = (0x3f6b34, 0x4c7a3a, 0x35602f, 0x5d8a45, 0x6f9650)
    for c in range(5):                                                                                       # shrubs: a ball of small leaves each
        cx, R = -0.72 + c * 0.36, 0.20 + 0.06 * r()
        for i in range(46):
            a, e = r() * math.tau, math.asin(r())
            b = (cx + math.cos(a) * math.cos(e) * R, math.sin(a) * math.cos(e) * R * 0.95, 0.68 + math.sin(e) * R * 1.5)
            p.leaf(b, a + (r() - 0.5), 0.13 + 0.05 * r(), 0.075, 0.06 * math.sin(e) + 0.02, 0.05, random.choice(greens), 8, 2)
        p.lathe([(0.0, 0.64), (R * 0.8, 0.70), (R * 0.9, 0.85), (R * 0.5, 0.64 + R * 1.45), (0, 0.66 + R * 1.5)], 0x2c4a26, 8, 9, Matrix.Translation((cx, 0, 0)))
    for i in range(12):                                                                                      # trailing ivy + a few blossoms
        x, s = -0.9 + 1.8 * r(), random.choice((-1, 1))
        L = 0.2 + 0.28 * r()
        for j in range(8):
            t = j / 7
            p.leaf((x + 0.05 * math.sin(j), s * (0.30 + 0.08 * min(1, t * 3)), 0.67 - L * max(0, t - 0.2)), (math.pi / 2) * s + (r() - 0.5) * 2, 0.07, 0.065, 0.02, 0.05, random.choice(greens[:4]), 8, 2)
    for i in range(14):
        a = r() * math.tau
        b = (-0.8 + 1.6 * r(), 0.12 * math.sin(a), 0.98 + 0.1 * r())
        for k in range(5):
            p.leaf(b, k / 5 * math.tau, 0.05, 0.035, 0.015, 0.02, (0xf3efe6, 0xe8a0b0, 0xc9a0dc)[i % 3], 6, 2)
    return p


def crates():
    p = Prop("d_crates")
    W = (0x9b6f43, 0x8d6238, 0xa87c4e)
    def crate(x, y, z, rot, fill, col):
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, "Z")
        def b(sx, sy, sz, px_, py_, pz, c):
            me_ = m @ Matrix.Translation((px_, py_, pz))
            p.box(sx, sy, sz, *me_.translation, c, 10, 0.004, Matrix.Rotation(rot, 4, "Z"))
        for s in (-1, 1):
            for j in range(3):
                b(0.60, 0.016, 0.075, 0, s * 0.20, 0.05 + j * 0.095, W[j])
                b(0.016, 0.40, 0.075, s * 0.295, 0, 0.05 + j * 0.095, W[(j + 1) % 3])
            for t in (-1, 1):
                b(0.035, 0.035, 0.29, s * 0.27, t * 0.175, 0.145, W[1])
        b(0.58, 0.39, 0.016, 0, 0, 0.02, W[0])
        if fill:
            for i in range(5):
                for j in range(3):
                    q = m @ Vector((-0.22 + i * 0.11 + random.uniform(-.01, .01), -0.12 + j * 0.12, 0.235 + random.uniform(0, .03)))
                    p.lathe([(0.0, -0.052), (0.038, -0.036), (0.054, 0.0), (0.04, 0.036), (0.008, 0.044), (0.0, 0.04)], col, 1, 8, Matrix.Translation(q))
    crate(-0.33, 0, 0, 0.05, False, 0)
    crate(0.34, 0.03, 0, -0.08, True, 0xd9802c)
    crate(-0.30, 0.0, 0.30, 0.12, True, 0xb4332a)
    return p


def cabinet():
    p = Prop("d_cabinet")
    G, D = 0x7f8a80, 0x5a635c
    p.box(1.05, 0.46, 0.10, 0, 0, 0.05, 0x8d8a83, 0, 0.012)
    p.box(0.98, 0.40, 1.25, 0, 0, 0.725, G, 9, 0.012)
    p.box(1.04, 0.47, 0.05, 0, 0, 1.375, G, 9, 0.012)
    for s in (-1, 1):
        p.box(0.46, 0.014, 1.14, s * 0.24, 0.203, 0.73, G, 9, 0.005)
        for j in range(7):
            p.box(0.30, 0.012, 0.012, s * 0.24, 0.213, 1.10 + j * 0.026, D, 9, 0.002)
        for z in (0.35, 1.1):
            p.box(0.02, 0.022, 0.08, s * 0.465, 0.21, z, D, 3, 0.003)
    p.box(0.03, 0.03, 0.14, 0.05, 0.222, 0.74, 0xb9c0c8, 3, 0.006)
    p.box(0.14, 0.004, 0.13, -0.24, 0.213, 0.86, 0xd9a032, 9, 0.002)                                         # the warning plate
    p.box(0.20, 0.004, 0.26, 0.26, 0.213, 0.62, 0xe4dfd0, 0, 0)                                              # flyers somebody glued on
    p.box(0.15, 0.005, 0.20, 0.16, 0.214, 0.50, 0xd98a9a, 0, 0, Matrix.Rotation(0.12, 4, "Y"))
    p.tube([(0.30, -0.1, 1.40), (0.30, -0.1, 1.46)], 0.03, D, 3, 8)
    return p


STREET = (bags, bikes, news, aframe, meter, bollards, barrier, boxplanter_a, boxplanter, crates, cabinet)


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


# triangles each piece may keep (2026-12-24: a street holds dozens of them, and nobody counts the spokes)
SLIM = {"lamp": 520, "bench": 900, "hydrant": 700, "bin": 700, "box": 800, "planter_a": 500, "planter_b": 1300, "d_bags": 1300, "d_bikes": 2300, "d_news": 1100, "d_boxplanter": 1700,
        "d_crates": 1200, "d_meter": 500, "d_bollards": 600, "d_barrier": 500, "d_aframe": 500, "d_cabinet": 600, "da_boxplanter": 400}


def slim(o, most):
    """Collapse the smallest details until `most` triangles are left (the baked colours ride along)."""
    n = sum(len(f.vertices) - 2 for f in o.data.polygons)
    if n > most:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = most / n
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="d")
    print("SLIM", o.name, n, "->", sum(len(f.vertices) - 2 for f in o.data.polygons))


def main():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import glb_pack
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = [f().join() for f in (lamp, bench, hydrant, bin_, box, pot, plants, manhole) + STREET]
    bake(objs)
    lo = objs[0].copy(); lo.data = objs[0].data.copy(); lo.name = "lamp_lo"; bpy.context.scene.collection.objects.link(lo); slim(lo, 90)   # the same lamp a block away
    for o in objs:
        slim(o, SLIM.get(o.name, 10 ** 9))
    print("WROTE", OUT, glb_pack.write(OUT, {o.name: glb_pack.from_blender(o) for o in objs + [lo]}) // 1024, "KB")


if __name__ == "__main__":
    main()
