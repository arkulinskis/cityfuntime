"""The modelling kit of the sets packs (2026-12-28): what models_build.py and models_sets.py share.

Prop (prop_models.py) with rounder boxes, limbs, eyes, ropes, planks and drapes. Numbers are Blender's: z up, the front is +y (the
game's -z), so a point (x, y, z) of the coded stand-in is (x, -z, y) here. Colours 0xrrggbb, k = surface class (docs/dev/models.md).
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
import prop_models as pm

T, PI, TAU = Matrix.Translation, math.pi, math.tau
MATTE, PAINT, GLASS, METAL, SKIN, WET, CLOTH, HAIR, LEAF, PLASTIC, WOOD, BARK = range(12)
INK, WHITE, CREAM, STEEL, DARK, GOLD = 0x2b2740, 0xeae6dc, 0xf1e3c4, 0x9aa5b5, 0x33363d, 0xf0b429


def R(x=0, y=0, z=0): return Matrix.Rotation(z, 4, "Z") @ Matrix.Rotation(y, 4, "Y") @ Matrix.Rotation(x, 4, "X")


def tone(c, k):
    """The same colour lighter (k > 1) or darker."""
    f = lambda v: max(0, min(255, round(v * k + (max(0, k - 1) * 40))))
    return f(c >> 16 & 255) << 16 | f(c >> 8 & 255) << 8 | f(c & 255)


def sag(a, b, n, drop):
    a, b = Vector(a), Vector(b)
    return [tuple(a.lerp(b, i / n) - Vector((0, 0, drop * 4 * (i / n) * (1 - i / n)))) for i in range(n + 1)]


class Kit(pm.Prop):
    paint = None             # colours by place: fn(co, colour, k) -> factor, colour or None, once it is joined (stripes)
    Q = 1.0                  # how finely round things are cut (1 = as asked)
    M = Matrix.Identity(4)   # everything made while it is set is moved by it (p.at(matrix))

    def at(self, m=None):
        self.M = m or Matrix.Identity(4); return self

    def obj(self, me, col, k, smooth=True, bevel=0, mat=None):
        o = super().obj(me, col, k, smooth, 0, self.M @ mat if mat is not None else self.M)
        if bevel:   # one soft step, shaded as if it were round
            m = o.modifiers.new("b", "BEVEL"); m.width, m.segments, m.limit_method, m.angle_limit, m.harden_normals = bevel, 1, "ANGLE", 0.6, True
            for f in me.polygons: f.use_smooth = True
        return o

    def lathe(self, prof, col, k, seg=16, mat=None, flute=None, sharp=0.8):
        o = super().lathe(prof, col, k, seg if flute else max(min(seg, 5), round(seg * self.Q)), mat, flute); me = o.data
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=4e-5); bm.to_mesh(me); bm.free()   # poles are one point
        me.set_sharp_from_angle(angle=sharp); return o

    def pbox(self, sx, sy, sz, x, y, z, col, k, rot=None):
        """A plain box, 12 triangles."""
        return self.box(sx, sy, sz, x, y, z, col, k, 0, rot)

    def ball(self, x, y, z, rx, ry, rz, col, k, seg=12, rings=7, rot=None):
        rings = max(3, round(rings * (1 + self.Q) / 2))
        m = T((x, y, z)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((rx, ry, rz, 1))
        return self.lathe([(max(1e-5, math.sin(PI * i / rings)), -math.cos(PI * i / rings)) for i in range(rings + 1)], col, k, seg, m, None, 2)

    def dome(self, x, y, z, rx, ry, rz, col, k, seg=12, rings=4, rot=None):
        m = T((x, y, z)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((rx, ry, rz, 1))
        return self.lathe([(max(1e-5, math.cos(PI / 2 * i / rings)), math.sin(PI / 2 * i / rings)) for i in range(rings + 1)], col, k, seg, m, None, 2)

    def cyl(self, x, y, z, r, h, col, k, seg=12, r2=None, rot=None, soft=0.0):
        r2 = r if r2 is None else r2
        pr = [(1e-5, 0), (r, 0), (r2, h), (1e-5, h)] if not soft else [(1e-5, 0), (r - soft, 0), (r, soft), (r2, h - soft), (r2 - soft, h), (1e-5, h)]
        return self.lathe(pr, col, k, seg, T((x, y, z)) @ (rot or Matrix.Identity(4)))

    def limb(self, a, b, r0, r1, col, k, seg=8):
        """A rounded limb from a to b."""
        a, b = Vector(a), Vector(b); L = (b - a).length; m = T(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
        pr = [(1e-5, -r0), (r0 * .7, -r0 * .7), (r0, 0), (r1, L), (r1 * .7, L + r1 * .7), (1e-5, L + r1)]
        return self.lathe(pr, col, k, seg, m, None, 2)

    def ring(self, x, y, z, R0, r, col, k, seg=20, ts=6, rot=None, sx=1, sy=1, cols=None):
        """A torus lying flat; cols = colours that take turns round it (parts of it)."""
        m = T((x, y, z)) @ (rot or Matrix.Identity(4)); n = len(cols) if cols else 1
        if self.Q < 1 and n == 1: seg, ts = max(8, round(seg * self.Q)), max(4, round(ts * self.Q))
        for q in range(n):
            vs, fs, s = [], [], seg // n
            for i in range(s + (1 if n > 1 else 0)):
                a = (q * s + i) / seg * TAU
                for j in range(ts):
                    b = j / ts * TAU; c = R0 + math.cos(b) * r; vs.append((math.cos(a) * c * sx, math.sin(a) * c * sy, math.sin(b) * r))
            m2 = len(vs) // ts
            for i in range(s):
                for j in range(ts): a, b = i * ts, ((i + 1) % m2) * ts; fs.append((a + j, b + j, b + (j + 1) % ts, a + (j + 1) % ts))
            me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); self.obj(me, cols[q] if cols else col, k, True, 0, m)

    def poly(self, pts, thick, m, col, k, bevel=0):
        """A flat shape (x, z points) facing +y, `thick` deep."""
        n = len(pts); vs = [(x, thick / 2, z) for x, z in pts] + [(x, -thick / 2, z) for x, z in pts]
        fs = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        return self.obj(me, col, k, False, bevel, m)

    def disc(self, x, y, z, r, col, k, seg=14, t=.02, rz=None, rot=None):
        return self.poly([(math.cos(i / seg * TAU) * r, math.sin(i / seg * TAU) * (rz or r)) for i in range(seg)], t, T((x, y, z)) @ (rot or Matrix.Identity(4)), col, k)

    def star(self, r, m, col, k, t=.02, n=5, q=.45):
        return self.poly([(math.sin(i / (2 * n) * TAU) * (r if i % 2 == 0 else r * q), math.cos(i / (2 * n) * TAU) * (r if i % 2 == 0 else r * q)) for i in range(2 * n)], t, m, col, k)

    def text(self, s, size, m, col, k, depth=.01):
        """Letters standing up, read from the front (+y)."""
        cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = cu.align_y = "CENTER"; cu.resolution_u = 2; cu.offset = size * .02
        o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        return self.obj(me, col, k, False, 0, m @ Matrix.Rotation(PI, 4, "Z") @ Matrix.Rotation(PI / 2, 4, "X"))

    def eye(self, x, y, z, r, look=(0, 0), rot=None, iris=None, seg=10):
        """An eye looking to +y."""
        m = T((x, y, z)) @ (rot or Matrix.Identity(4)); keep = self.M; self.M = keep @ m
        self.ball(0, 0, 0, r, r * .8, r * 1.08, WHITE, WET, seg, 6)
        lx, lz = look[0] * r, look[1] * r
        if iris: self.ball(lx, r * .5, lz, r * .62, r * .36, r * .68, iris, WET, seg, 5)
        self.ball(lx, r * (.64 if iris else .60), lz, r * .42, r * .30, r * .5, 0x17141f, WET, 10, 6); self.ball(lx + r * .16, r * .88, lz + r * .22, r * .12, r * .08, r * .13, 0xffffff, WET, 5, 4)
        self.M = keep

    def grid(self, nx, ny, fn, col, k, mat=None, smooth=True, close=False):
        """A sheet of nx x ny quads: fn(u, v) -> point. Two-sided if it is not a closed thing: make it thick with fn's help."""
        vs = [fn(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]; w = nx + 1
        fs = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(ny) for i in range(nx)]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); return self.obj(me, col, k, smooth, 0, mat)

    def cloth(self, nx, ny, fn, col, k, thick=.012, mat=None):
        """The same with a back side."""
        o = self.grid(nx, ny, fn, col, k, mat); me = o.data; bm = bmesh.new(); bm.from_mesh(me)
        r = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        for f in me.polygons: f.use_smooth = True
        me.set_sharp_from_angle(angle=1.2); return o

    def lump(self, x, y, z, rx, ry, rz, col, k, seg=9, rings=6, amt=.12, seed=0, flat=False):
        """A stone, a cloud, a dough ball: a ball with bumps."""
        o = self.ball(0, 0, 0, 1, 1, 1, col, k, seg, rings); me = o.data; inv = self.M.inverted()
        me.transform(inv)
        for v in me.vertices:
            c = v.co; n = 1 + amt * (math.sin(c.x * 3.1 + seed * 1.7) + math.sin(c.y * 3.7 - seed * 2.3) + math.sin(c.z * 3.3 + seed)) * .6; v.co = (c.x * n * rx, c.y * n * ry, c.z * n * rz)
        me.transform(self.M @ T((x, y, z)))
        if flat:
            for f in me.polygons: f.use_smooth = False
        return o

    def bolt(self, x, y, z, r, col=0xb9c0c8, rot=None, k=METAL):
        """A small round head sticking out to +y."""
        return self.lathe([(r, 0), (r * .8, r * .5), (1e-5, r * .65)], col, k, 6, T((x, y, z)) @ (rot or Matrix.Identity(4)) @ R(-PI / 2), None, 2)

    def rag(self, pts, r, col, k, seg=5): return self.tube(pts, r, col, k, seg)


def tint(o, fn):
    """Change the finished piece's colours by place: fn(co, colour, k) -> factor or colour."""
    me = o.data; C, K = me.attributes["_COL"].data, me.attributes["_MK"].data
    for i, v in enumerate(me.vertices):
        c = C[i].vector; r = fn(v.co, c, K[i].value)
        if r is not None: C[i].vector = c * r if isinstance(r, float) else r



def grime(o, h=.35, dark=.86):
    """A little darker towards the ground and unevenly bright all over: nothing is one flat colour."""
    def f(c, col, k):
        n = 1 + .045 * math.sin(c.x * 7.1 + c.z * 3.3) * math.sin(c.y * 6.3 - c.z * 5.1) + .03 * math.sin(c.x * 17 + c.y * 13 + c.z * 11)
        return float(n * (dark + (1 - dark) * min(1, max(0, c.z) / h)))
    tint(o, f)


def smooth(pts, n=3):
    """A soft curve through the points."""
    q = [Vector(a) for a in pts]; out = []
    for i in range(len(q) - 1):
        a, b, c, d = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]
        for j in range(n): t = j / n; out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + [tuple(q[-1])]


def pack(out, makers, most=None, usual=10 ** 9):
    """makers: functions that return a Kit. Bake, write, count."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = []
    for f in makers:
        random.seed(7); q = f(); objs.append(q.join())
        if q.paint: tint(objs[-1], q.paint)
    pm.bake(objs)
    for o in objs: grime(o); pm.slim(o, (most or {}).get(o.name, usual))
    d = {o.name: glb_pack.from_blender(o) for o in objs}
    for k, m in d.items(): print("PIECE", k, "tris", len(m["i"]) // 3, "verts", len(m["p"]), "box", [round(float(v), 2) for v in list(m["p"].min(0)) + list(m["p"].max(0))])
    print("WROTE", out, glb_pack.write(out, d) // 1024, "KB")
