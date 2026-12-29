"""Street decor, modelled in Blender: cafe, cones, gnome, flamingo, vend, balloons, couch, potty, cart, mushroom, floatduck, floatring, flag.

    python -I tools/slots.py blender tools/models_decor1.py -- [kind,kind...]      (kinds = only print those; nothing is written)

Writes theme/assets/mod-decor1.glb: da_<kind> (tinted per instance, white here), dc_<kind> (own colours), dg_<kind> (unlit). Same size,
origin and front (+y here, -z in the game) as the shapes in cft-world's DECOR. After a re-run raise decor1 in PACKS. See docs/dev/models.md.
"""
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
import prop_models as pm
OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-decor1.glb")
PI, TAU = math.pi, math.tau
W, IRON, GOLD, BLACK, CREAM, PALE = 0xffffff, 0x33373f, 0xe0b03a, 0x17191c, 0xe9dfca, 0xe8e4da
RAIN = (0xff5c8a, 0xffc21f, 0x35d46a, 0x38bdf8, 0x9b5cf6, 0xff8a3d)
MATTE, PAINT, GLASS, METAL, SKIN, WET, CLOTH, FUR, LEAF, PLAST, WOOD = range(11)


def T(x, y, z): return Matrix.Translation((x, y, z))
def R(a, ax): return Matrix.Rotation(a, 4, ax)
def rgb(c): return pm.srgb(c) if isinstance(c, int) else tuple(c)
def mix(a, b, t): a, b, t = rgb(a), rgb(b), max(0, min(1, t)); return tuple(p + (q - p) * t for p, q in zip(a, b))
def mul(c, f): return tuple(min(1, v * f) for v in rgb(c))


class Prop(pm.Prop):
    """A Prop whose parts may have a paint: fx[object] = fn(position, normal) -> colour."""
    def __init__(self, name): super().__init__(name); self.fx = {}

    def paint(self, o, fn): self.fx[o.name] = fn; return o

    def grad(self, o, lo, hi, z0, z1, axis=2):
        """From colour lo at z0 to hi at z1."""
        return self.paint(o, lambda v, n: mix(lo, hi, (v[axis] - z0) / (z1 - z0)))

    def join(self):
        parts = []
        for o, col, k in self.parts:
            bpy.context.view_layer.objects.active = o
            for m in list(o.modifiers):
                with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=m.name)
            me, fn = o.data, self.fx.get(o.name); c = []
            for v in me.vertices: c += list(fn(v.co, v.normal)) if fn else list(col)
            me.attributes.new("_COL", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", c)
            me.attributes.new("_MK", "FLOAT", "POINT").data.foreach_set("value", [float(k)] * len(me.vertices)); parts.append(o)
        bpy.ops.object.select_all(action="DESELECT")
        for o in parts: o.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = self.name
        return o


# ------------------------------------------------------------------ shapes that do not waste triangles
def mesh(p, vs, fs, col, k, smooth=True, m=None, fix=True, sharp=None):
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
    if fix: bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if m is not None and m.to_3x3().determinant() < 0: me.flip_normals()
    o = p.obj(me, col, k, smooth, 0, m)
    if sharp: me.set_sharp_from_angle(angle=sharp)
    return o


def loft(p, rings, col, k, seg=10, m=None, sharp=.9, mod=None, cap=False, a0=0):
    """rings = (cx, cy, z, rx, ry): ellipses above each other; a radius of 0 at either end is a pole. mod(angle, ring) scales the radius."""
    vs, fs, at = [], [], []
    for j, (cx, cy, z, rx, ry) in enumerate(rings):
        pole = rx < 1e-4 and j in (0, len(rings) - 1); at.append((len(vs), pole))
        for i in range(1 if pole else seg):
            a = a0 + i / seg * TAU; f = mod(a, j) if mod else 1; vs.append((cx + math.cos(a) * rx * f, cy + math.sin(a) * ry * f, z))
    for (a, pa), (b, pb) in zip(at, at[1:]):
        for i in range(seg):
            n = (i + 1) % seg
            fs.append((a, b + n, b + i) if pa else (a + i, a + n, b) if pb else (a + i, a + n, b + n, b + i))
    if cap:
        for (a, pole), rev in ((at[0], True), (at[-1], False)):
            if not pole: fs.append(tuple(a + i for i in (reversed(range(seg)) if rev else range(seg))))
    return mesh(p, vs, fs, col, k, True, m, False, sharp)


def rev(p, prof, col, k, seg=10, m=None, **o): return loft(p, [(0, 0, z, r, r) for r, z in prof], col, k, seg, m, **o)


def ball(p, x, y, z, rx, ry, rz, col, k, seg=8, rings=5, rot=None):
    return loft(p, [(0, 0, -math.cos(PI * i / rings), math.sin(PI * i / rings) if 0 < i < rings else 0, math.sin(PI * i / rings)) for i in range(rings + 1)], col, k, seg,
                T(x, y, z) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((rx, ry, rz, 1)), None)


def curve(pts, n):
    """n steps between each two points, smooth (Catmull-Rom)."""
    q = [Vector(a) for a in pts]; q = [q[0] * 2 - q[1]] + q + [q[-1] * 2 - q[-2]]; out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        for i in range(n): t = i / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [q[-2]]


def bar(p, pts, r, col, k, seg=4, cap=True, m=None, flat=1, closed=False):
    """A round bar along points; r = radius or a list (0 at an end = a tip); flat < 1 squashes it."""
    pts = [Vector(q) for q in pts]; n = len(pts); vs, fs, at = [], [], []; s = None
    for j, q in enumerate(pts):
        t = (pts[(j + 1) % n] - pts[j - 1]).normalized() if closed else (pts[min(j + 1, n - 1)] - pts[max(j - 1, 0)]).normalized()
        if s is None: s = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))).normalized()
        s = (s - t * s.dot(t)).normalized(); u = t.cross(s); rr = r[j] if isinstance(r, (list, tuple)) else r; tip = rr < 1e-5; at.append((len(vs), tip))
        for i in range(1 if tip else seg): a = (i + .5) / seg * TAU; vs.append(q + s * math.cos(a) * rr + u * math.sin(a) * rr * flat)
    pairs = list(zip(at, at[1:])) + ([(at[-1], at[0])] if closed else [])
    for (a, pa), (b, pb) in pairs:
        for i in range(seg): e = (i + 1) % seg; fs.append((a, b + e, b + i) if pa else (a + i, a + e, b) if pb else (a + i, a + e, b + e, b + i))
    if cap and not closed:
        if not at[0][1]: fs.append(tuple(reversed(range(seg))))
        if not at[-1][1]: fs.append(tuple(at[-1][0] + i for i in range(seg)))
    return mesh(p, vs, fs, col, k, True, m, False, 1.2 if seg > 4 else None)


def pad(p, sx, sy, sz, x, y, z, col, k, n=(4, 3, 3), e=5, rot=None, sag=None):
    """A pillow: a box with everything rounded (e: the bigger, the boxier)."""
    vs, fs, ids = [], [], {}
    def vert(q):
        key = tuple(round(c, 4) for c in q)
        if key not in ids:
            c = [math.copysign(abs(v) ** .75, v) for v in q]; l = sum(abs(v) ** e for v in c) ** (1 / e); w = Vector((c[0] / l * sx / 2, c[1] / l * sy / 2, c[2] / l * sz / 2))
            if sag: w.z += sag(c[0], c[1], c[2])
            ids[key] = len(vs); vs.append(w)
        return ids[key]
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        for s in (-1, 1):
            for i in range(n[u]):
                for j in range(n[v]):
                    f = []
                    for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)): q = [0, 0, 0]; q[ax] = s; q[u] = -1 + 2 * (i + a) / n[u]; q[v] = -1 + 2 * (j + b) / n[v]; f.append(vert(q))
                    fs.append(tuple(f if s > 0 else reversed(f)))
    return mesh(p, vs, fs, col, k, True, T(x, y, z) @ (rot or Matrix.Identity(4)), False)


def box(p, sx, sy, sz, x, y, z, col, k, b=0, rot=None):
    """12 triangles, or 44 with soft edges b wide."""
    o = p.box(sx, sy, sz, x, y, z, col, k, 0, rot)
    if b:
        q = o.modifiers.new("b", "BEVEL"); q.width, q.segments, q.limit_method = b, 1, "NONE"
        for f in o.data.polygons: f.use_smooth = True
        w = o.modifiers.new("w", "WEIGHTED_NORMAL"); w.mode = "FACE_AREA"; w.weight = 100
    return o


def flat(p, pts, m, col, k, t=0):
    """A flat shape, (x, z) points as seen in the game's x, facing +y; t = thickness (0: a decal, front only)."""
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) > 0: pts = pts[::-1]
    n = len(pts); vs = [(x, t / 2, z) for x, z in pts]; fs = [tuple(range(n))]
    if t: vs += [(x, -t / 2, z) for x, z in pts]; fs += [tuple(n + i for i in reversed(range(n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    return mesh(p, vs, fs, col, k, False, m, False)


def circle(r, n=10, rz=None, a0=0): return [(math.cos(a0 + i / n * TAU) * r, math.sin(a0 + i / n * TAU) * (rz or r)) for i in range(n)]


def text(p, s, size, m, col, k):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = 1; cu.offset = size * .025
    o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return p.obj(me, col, k, False, 0, m @ R(PI, "Z") @ R(PI / 2, "X"))


def eye(p, x, y, z, r, look=(0, 0), lid=None, seg=8):
    """White, pupil, glint, looking +y; lid = the colour of a sleepy eyelid."""
    ball(p, x, y, z, r, r * .7, r * 1.1, 0xffffff, WET, seg, 5); px, pz = x + look[0] * r, z + look[1] * r
    ball(p, px, y + r * .48, pz, r * .52, r * .34, r * .6, BLACK, WET, 6, 4); ball(p, px + r * .2, y + r * .8, pz + r * .25, r * .16, r * .1, r * .16, 0xffffff, WET, 4, 2)
    if lid is not None: ball(p, x, y - r * .02, z + r * .5, r * 1.12, r * .86, r * .72, lid, SKIN, seg, 4)


def tiny(p): mesh(p, [(0, 0, .1), (.001, 0, .1), (0, 0, .101)], [(0, 1, 2)], W, 0, fix=False)


def grass(p, x, y, n=5, h=.16, r=.05):
    for i in range(n):
        a = i * 2.4 + x * 7; q = Vector((x + math.cos(a) * r, y + math.sin(a) * r, 0)); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)) * h * .11; hh = h * (.7 + .3 * math.sin(i * 5))
        o = mesh(p, [q - s, q + s, q + d * h * .1 + Vector((0, 0, 0)), q + d * h * .45 + Vector((0, 0, hh))], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], 0x5da03c, LEAF); p.grad(o, 0x3f7a2c, 0x8ac552, 0, hh)


# ------------------------------------------------------------------ the pieces
def cafe():
    a, p = Prop("da_cafe"), Prop("dc_cafe"); rad, top, low = 1.34, 2.62, 2.10
    def at(g, u, t):   # on the canopy: gore g, u across it, t from the top to the rim; the cloth hangs a little between the ribs
        q = [Vector((math.cos(b) * rad * t, math.sin(b) * rad * t, top - (top - low) * (.75 * t + .25 * t * t))) for b in ((g / 8) * TAU, ((g + 1) / 8) * TAU)]; h = math.sin(PI * u) * t
        v = q[0].lerp(q[1], u); return Vector((v.x * (1 + .045 * h), v.y * (1 + .045 * h), v.z - .02 * h))
    for g in range(8):
        q, c = ((a, mul(W, .9)), (p, 0xd6cab2))[g % 2]; ts = (.33, .68, 1)
        for inner in (0, 1):
            dz = Vector((0, 0, -.018 * inner)); vs = [Vector((0, 0, top)) + dz] + [at(g, u / 3, t) + dz for t in ts for u in range(4)]
            fs = [(0, 1 + u, 2 + u) for u in range(3)] + [(1 + 4 * r + u, 5 + 4 * r + u, 6 + 4 * r + u, 2 + 4 * r + u) for r in range(2) for u in range(3)]
            o = mesh(q, vs, [f[::-1] for f in fs] if inner else fs, mul(c, .66) if inner else c, CLOTH, True, None, False)
            if not inner: q.paint(o, lambda v, n, c=c: mix(mul(c, .84), c, (math.hypot(v.x, v.y) - .1) / .9))
            rim = [at(g, u / 4, 1) + dz * .5 for u in range(5)]; low_ = [v * 1.0 + Vector((v.x * .008, v.y * .008, -.10 - .06 * math.sin(PI * u / 4))) for u, v in enumerate(rim)]
            fs = [(u, u + 1, u + 6, u + 5) for u in range(4)]; mesh(q, rim + low_, fs if inner else [f[::-1] for f in fs], mul(c, .7) if inner else mul(c, .93), CLOTH, True, None, False)
        b = g / 8 * TAU; bar(p, [(math.cos(b) * .1, math.sin(b) * .1, 2.52), (math.cos(b) * rad * .97, math.sin(b) * rad * .97, low - .01)], .012, 0xb98a55, WOOD, 3, False)
        bar(p, [(math.cos(b) * .05, math.sin(b) * .05, 2.06), (math.cos(b) * .62, math.sin(b) * .62, 2.37)], .010, 0xb98a55, WOOD, 3, False)
    rev(p, [(.03, .3), (.03, 2.6)], 0xc79a62, WOOD, 7); rev(p, [(.055, 2.0), (.06, 2.03), (.06, 2.1), (.04, 2.13)], 0x8a6238, WOOD, 7); rev(p, [(.15, 2.585), (.13, 2.625), (.03, 2.65), (.055, 2.7), (.04, 2.75), (0, 2.77)], GOLD, METAL, 8)
    o = rev(p, [(.24, 0), (.24, .05), (.1, .11), (.055, .2), (.045, .6), (.16, .71)], 0x2f3a38, METAL, 10)
    rev(p, [(.36, .715), (.405, .73), (.41, .755), (.395, .775), (0, .776)], 0xc9c2b6, MATTE, 15); rev(p, [(.412, .735), (.418, .745), (.412, .757)], GOLD, METAL, 15)
    for s in (-1, 1): chair(p, T(s * .66, -.04, 0) @ R(s * PI / 2 + s * .12, "Z"), 0xe9b84a if s > 0 else 0x4fa8a0)
    M = T(.2, .1, .776) @ Matrix.Scale(1.3, 4); rev(p, [(.05, .004), (.095, .016), (.09, .018), (0, .01)], W, PLAST, 10, M); rev(p, [(.032, .012), (.055, .045), (.06, .085), (.053, .083), (0, .075)], W, PLAST, 10, M); rev(p, [(.052, .079), (0, .081)], 0x9a5f35, WET, 8, M)
    flat(p, [(0, -.028), (.026, .004), (.02, .022), (.006, .02), (0, .01), (-.006, .02), (-.02, .022), (-.026, .004)], M @ T(0, 0, .0835) @ R(PI / 2, "X"), 0xfff4dc, WET)
    bar(p, curve([(.055, 0, .075), (.095, 0, .065), (.085, 0, .035), (.045, 0, .03)], 1), .009, W, PLAST, 4, False, M)
    M = T(-.2, .08, .776) @ Matrix.Scale(1.35, 4); rev(p, [(.06, .003), (.11, .014), (.105, .017), (0, .008)], 0x8fd0d8, PLAST, 11, M)   # a croissant
    c = [(math.cos(t) * .062, math.sin(t) * .062 - .02, .032) for t in [.15 + i * .47 for i in range(7)]]
    o = bar(p, c, [.007, .022, .031, .035, .031, .022, .007], 0xd98d3a, MATTE, 6, True, M); p.paint(o, lambda v, n: mix(0xf0b765, 0xa8571c, n.z))
    # the regular: a sparrow, who has found the crumbs
    M = T(-.01, .25, .776) @ R(.9, "Z") @ Matrix.Scale(1.4, 4); o = ball(p, 0, 0, .07, .048, .068, .052, 0x9a6a42, FUR, 8, 5, None); o.data.transform(M @ T(0, 0, 0)); p.paint(o, lambda v, n: mix(0xf1dfc4, 0x8f5f3a, n.z * .9 + .35))
    for q in ((0, .05, .122, .038, .038, .036, 0x7d4e2e, 8, 5), (0, .068, .112, .027, .027, .022, 0xf1dfc4, 6, 4), (.022, .078, .13, .007, .007, .008, BLACK, 4, 3), (-.022, .078, .13, .007, .007, .008, BLACK, 4, 3)): o = ball(p, *q[:6], q[6], FUR, q[7], q[8]); o.data.transform(M)
    bar(p, [(0, .083, .122), (0, .112, .117)], [.011, 0], 0xe8a23a, PLAST, 4, False, M); bar(p, [(0, -.05, .075), (0, -.13, .1)], [.02, .022], 0x6b4226, FUR, 4, True, M, .3)
    for s in (-1, 1): bar(p, [(s * .016, 0, 0), (s * .016, 0, .03)], .005, 0xe8a23a, PLAST, 3, False, M); o = ball(p, s * .045, -.012, .075, .012, .055, .03, 0x6b4226, FUR, 6, 3); o.data.transform(M)
    for x, y in ((-.07, .28), (-.09, .21), (.05, .33)): ball(p, x, y, .782, .009, .009, .007, 0xd98d3a, MATTE, 4, 2)
    return a, p


def chair(p, M, c):
    """A bistro chair facing its own +y: a wire heart in the back."""
    rev(p, [(.18, .425), (.205, .44), (.2, .46), (0, .462)], IRON, METAL, 10, M); o = rev(p, [(.185, .455), (.195, .485), (.15, .515), (0, .51)], c, CLOTH, 10, M)
    for x, y in ((-.14, .13), (.14, .13), (-.14, -.13), (.14, -.13)): bar(p, [(x, y, .44), (x * 1.25, y * 1.3, 0)], .014, IRON, METAL, 3, False, M)
    bar(p, [(math.cos(t) * .165, math.sin(t) * .155, .2) for t in [i / 6 * TAU for i in range(6)]], .008, IRON, METAL, 3, False, M, closed=True)
    bar(p, curve([(-.17, -.13, .44), (-.19, -.19, .7), (-.11, -.225, .89), (.11, -.225, .89), (.19, -.19, .7), (.17, -.13, .44)], 2), .014, IRON, METAL, 4, False, M)
    bar(p, curve([(0, -.195, .56), (-.1, -.2, .7), (-.085, -.215, .8), (0, -.21, .75), (.085, -.215, .8), (.1, -.2, .7), (0, -.195, .56)], 2), .009, IRON, METAL, 3, False, M)


def cone(p, x, y, s, tilt=None, seg=12, dirt=0):
    """A traffic cone: rounded foot, two reflective bands, hollow at the top."""
    M = T(x, y, 0) @ (tilt or Matrix.Identity(4)) @ Matrix.Scale(s, 4); O, D = 0xff7418, 0xd9540c
    o = box(p, .5, .5, .055, 0, 0, .0275, D, PLAST, .018); o.data.transform(M @ Matrix.Identity(4))
    r = lambda z: .185 - (z - .05) * .2
    o = rev(p, [(.21, .05), (.185, .075), (r(.26), .26)], O, PLAST, seg, M); p.paint(o, lambda v, n: mix(0xc94f10, O, ((M.inverted() @ v).z - .05) / .12))
    rev(p, [(r(.26) + .004, .26), (r(.42) + .004, .42)], 0xf6f4ee, WET, seg, M); rev(p, [(r(.42), .42), (r(.54), .54)], O, PLAST, seg, M); rev(p, [(r(.54) + .004, .54), (r(.62) + .004, .62)], 0xf6f4ee, WET, seg, M)
    rev(p, [(r(.62), .62), (r(.74), .745), (.042, .772), (.03, .77), (0, .7)], 0xff8a2e, PLAST, seg, M)
    return M


def cones():
    p = Prop("dc_cones"); M = cone(p, 0, 0, 1); cone(p, .55, -.3, .85, R(.35, "Z")); cone(p, -.45, -.35, .9, R(-.3, "Z"))
    # the smallest one has had enough: it lies on its side, dark and hollow underneath
    F = T(.16, -.78, .15) @ R(2.2, "Z") @ R(PI / 2 - .13, "X"); n = len(p.parts); cone(p, 0, 0, .75, None, 10); rev(p, [(.17, -.001), (0, -.0008)], 0x4a1f0c, MATTE, 10)
    for o, _, _ in p.parts[n:]: o.data.transform(F); p.fx.pop(o.name, None)
    # tape between the two at the back and the big one, with a sag and a twist
    for a, b, d in (((.5, -.27, .5), (.03, .05, .59), .1), ((-.03, .05, .59), (-.42, -.31, .53), .08)):
        a, b = Vector(a), Vector(b); n = 9; L = []
        for i in range(n + 1):
            t = i / n; c = a.lerp(b, t) + Vector((0, .05 * math.sin(t * PI), -d * 4 * t * (1 - t))); w = Vector((0, .02 * math.sin(t * 7), .032)); L.append((c - w, c + w))
        for i in range(n):
            vs = [L[i][0], L[i + 1][0], L[i + 1][1], L[i][1]]; mesh(p, vs + [v + Vector((0, -.003, 0)) for v in vs], [(0, 1, 2, 3), (7, 6, 5, 4)], (0xffd21f, 0x22242a)[i % 2], PLAST, False, None, False)
    # and a snail with all the time in the world
    S = T(-.02, .152, .2) @ R(PI, "Z") @ R(PI / 2 - .2, "X") @ R(-.35, "Z") @ Matrix.Scale(1.25, 4)
    o = bar(p, curve([(0, -.07, .005), (0, 0, .015), (0, .06, .016), (0, .088, .035)], 2), [.006, .018, .02, .02, .019, .02, .015], 0xd9b98a, WET, 5, True, S)
    for s in (-1, 1): bar(p, [(s * .01, .088, .04), (s * .022, .105, .068)], .004, 0xd9b98a, WET, 3, False, S); o = ball(p, s * .022, .107, .072, .008, .008, .008, BLACK, WET, 5, 3); o.data.transform(S)
    o = loft(p, [(0, 0, -.026, 0, 0), (0, 0, -.022, .03, .03), (0, 0, 0, .05, .05), (0, 0, .022, .03, .03), (0, 0, .026, 0, 0)], 0x8a4fd0, WET, 9, S @ T(0, -.01, .058) @ R(PI / 2, "Y"))
    for s in (-1, 1): bar(p, [(s * .028, -.01 + math.cos(t) * q, .058 + math.sin(t) * q) for t, q in [(i * .9, .006 + i * .0042) for i in range(8)]], .0045, 0xf0c8ff, WET, 3, False, S)
    return None, p


def gnome():
    a, p = Prop("da_gnome"), Prop("dc_gnome"); SK, G, BL, BR = 0xf0bd94, 0x3f9f58, 0x2f62b0, 0x5a3a24
    for s in (-1, 1):   # boots with curly toes
        o = loft(p, [(0, -.1, 0, .06, .05), (0, -.02, .0, .07, .12), (0, -.02, .05, .068, .115), (0, -.05, .1, .055, .07), (0, -.06, .15, .06, .062), (0, -.06, .17, .066, .068), (0, -.06, .185, .05, .052)], BR, PLAST, 7, T(s * .1, .07, 0) @ R(-s * .22, "Z"), cap=True)
        p.grad(o, 0x3b2416, 0x7a5233, 0, .17); bar(p, [(s * .118, .14, .035), (s * .13, .2, .045), (s * .135, .215, .085), (s * .132, .19, .1)], [.045, .03, .018, .008], 0x6a4429, PLAST, 6)
    for s in (-1, 1): loft(p, [(s * .1, .005, .16, .062, .064), (s * .095, 0, .24, .085, .085), (s * .07, 0, .34, .1, .12)], BL, PLAST, 7)
    o = loft(p, [(0, 0, .285, .212, .18), (0, 0, .30, .222, .19), (0, .01, .4, .232, .21), (0, .005, .62, .195, .175), (0, 0, .72, .12, .12)], G, PLAST, 12); p.grad(o, 0x2b7a42, 0x57b86a, .28, .66)
    loft(p, [(0, 0, .278, .205, .175), (0, 0, .272, .232, .2), (0, 0, .306, .235, .204)], PALE, FUR, 12)
    loft(p, [(0, .01, .41, .236, .215), (0, .01, .413, .245, .224), (0, .012, .463, .245, .225), (0, .012, .466, .234, .214)], 0x33241a, PLAST, 12); box(p, .085, .02, .07, 0, .236, .438, GOLD, METAL, .008); box(p, .045, .012, .034, 0, .243, .438, 0x33241a, PLAST)
    o = ball(p, 0, 0, .82, .155, .148, .145, SK, SKIN, 10, 6)
    for s in (-1, 1):
        ball(p, s * .158, 0, .82, .024, .035, .048, 0xe8a883, SKIN, 5, 3); ball(p, s * .088, .112, .798, .04, .032, .034, 0xf08a80, SKIN, 6, 3)
        eye(p, s * .06, .13, .853, .037, (-s * .1, 0), None, 6)
        bar(p, [(s * .02, .168, .89), (s * .06, .172, .903), (s * .108, .14, .886)], [.012, .018, .006], W, FUR, 5)
    ball(p, 0, .17, .822, .05, .05, .046, 0xe57f74, SKIN, 8, 5)
    ball(p, 0, -.045, .8, .164, .132, .09, 0xe6e0d6, FUR, 9, 4)   # what is left of his hair
    # the beard: a wavy bib, thick locks over it, a moustache with ambitions
    o = loft(p, [(0, .10, .83, .13, .06), (0, .12, .76, .15, .085), (0, .15, .67, .135, .1), (0, .175, .58, .1, .085), (0, .2, .5, .05, .05), (.01, .215, .44, 0, 0)], W, FUR, 10); p.grad(o, 0xbdb9b2, 0xe6e2da, .45, .78)
    for i in range(5):
        u = (i - 2) / 2; o = bar(p, curve([(u * .125, .15 - abs(u) * .055, .765), (u * .12 + .015, .222 - abs(u) * .065, .66), (u * .075, .262 - abs(u) * .06, .56 + abs(u) * .03), (u * .055 + .02, .268 - abs(u) * .05, .455 + abs(u) * .06)], 1), [.03, .038, .028, 0], W, FUR, 5); p.grad(o, 0xc2beb6, 0xf2eee6, .46, .7)
    for s in (-1, 1): bar(p, curve([(0, .185, .782), (s * .055, .195, .77), (s * .115, .165, .775), (s * .15, .145, .82)], 1), [.02, .034, .02, 0], 0xf2eee6, FUR, 5)
    # arms: the spade, and the doughnut he calls lunch
    for s, el, ha in ((1, (.285, .0, .5), (.262, .15, .5)), (-1, (-.285, .03, .53), (-.215, .2, .6))):
        o = bar(p, curve([(s * .15, -.01, .665), el, ha], 2), [.055, .066, .062, .054, .046], G, PLAST, 6); q, h = Vector(el), Vector(ha); d = (h - q).normalized()
        bar(p, [h - d * .02, h + d * .012], [.056, .052], PALE, FUR, 6); ball(p, *(h + d * .035), .043, .043, .043, SK, SKIN, 6, 3)
    bar(p, [(.262, .185, .13), (.262, .185, .68)], .014, 0xb07a45, WOOD, 6); bar(p, [(.215, .185, .685), (.309, .185, .685)], .017, 0x8a5a30, WOOD, 6)
    flat(p, [(-.055, .17), (.055, .17), (.058, .07), (.03, .015), (0, 0), (-.03, .015), (-.058, .07)], T(.262, .185, 0), 0xb9c2c9, METAL, .016); bar(p, [(.262, .185, .07), (.262, .185, .2)], .02, 0x98a2aa, METAL, 5)
    D = T(-.215, .245, .685) @ R(.35, "Z") @ R(PI / 2, "X")
    for r, c, w in ((.026, 0xd99a50, 0), (.0265, 0xff7fae, .006)): o = bar(p, [(math.cos(t) * .046, math.sin(t) * .046, -w) for t in [i / 8 * TAU for i in range(8)]], r, c, MATTE, 4, False, D, closed=True)
    for i in range(6): t = i * 1.05; o = box(p, .016, .006, .006, math.cos(t) * .046, math.sin(t) * .046, -.032, RAIN[(i * 2 + 1) % 6], PLAST, 0, R(t * 2, "Z")); o.data.transform(D)
    # the hat: folds, a tired tip, a bell
    loft(a, [(0, 0, .915, .15, .145), (0, 0, .903, .196, .19), (0, 0, .922, .216, .209), (0, 0, .95, .202, .195), (0, 0, .962, .17, .165)], W, PLAST, 12, sharp=None)
    H = [((0, 0, .945), .178), ((0, -.004, 1.03), .156), ((.006, -.012, 1.1), .146), ((.01, -.018, 1.125), .124), ((.016, -.026, 1.215), .104), ((.008, -.034, 1.285), .088), ((-.004, -.036, 1.315), .068), ((-.045, -.034, 1.372), .05), ((-.095, -.03, 1.385), .034), ((-.135, -.025, 1.36), .016)]
    o = bar(a, [q for q, _ in H], [r for _, r in H], W, PLAST, 10); a.paint(o, lambda v, n: mul(W, (.84 + .16 * min(1, (v.z - .93) / .1)) * (.86 if 1.1 < v.z < 1.14 or 1.27 < v.z < 1.33 else 1)))
    ball(p, -.145, -.022, 1.345, .034, .034, .034, GOLD, METAL, 7, 4); box(p, .034, .008, .006, -.145, -.022, 1.32, BLACK, MATTE)
    P = T(-.075, .115, 1.03) @ R(.5, "Z") @ R(.2, "X"); flat(p, [(-.04, -.035), (.04, -.04), (.036, .036), (-.038, .034)], P @ T(0, .016, 0), 0xf2d45a, PLAST, .02)   # mended once
    for x, z in ((-.04, 0), (.04, 0), (0, -.038), (0, .036)): o = box(p, .02 if x else .005, .006, .005 if x else .02, x, .027, z, 0x5a3a24, CLOTH); o.data.transform(P)
    return a, p


def flamingo():
    p = Prop("dc_flamingo"); P, D, L = 0xf5599c, 0xc92d74, 0xff86b8
    o = loft(p, [(0, 0, -.33, 0, 0), (0, .05, -.29, .06, .05), (0, .03, -.2, .135, .115), (0, 0, -.06, .2, .165), (0, -.01, .08, .205, .17), (0, .01, .19, .155, .14), (0, .05, .27, .08, .085), (0, .08, .3, .05, .055)], P, PLAST, 14, T(0, -.05, .95) @ R(-PI / 2, "X") @ Matrix.Diagonal((1, -1, 1, 1)))
    p.paint(o, lambda v, n: mix(D, L, (v.z - .78) / .3))
    N = curve([(0, .19, 1.0), (0, .33, 1.1), (0, .335, 1.26), (0, .235, 1.4), (0, .185, 1.53), (0, .215, 1.63)], 3); n = len(N)
    o = bar(p, N, [.092 - .045 * min(1, i / (n * .55)) for i in range(n)], P, PLAST, 9); p.paint(o, lambda v, n: mix(P, L, n.y * .5 + .2))
    ball(p, 0, .225, 1.655, .07, .092, .072, P, PLAST, 11, 7)
    bar(p, curve([(0, .28, 1.652), (0, .345, 1.638), (0, .395, 1.6)], 2), [.045, .043, .038, .035, .031], 0xeeddc6, PLAST, 8); bar(p, curve([(0, .39, 1.606), (0, .415, 1.575), (0, .41, 1.53)], 2), [.0315, .03, .026, .018, 0], 0x23242a, WET, 8)
    bar(p, [(0, .33, 1.625), (0, .372, 1.6)], [.02, .012], 0xe8879c, PLAST, 4)
    # wings: three rows of feathers
    for s in (-1, 1):
        for r, (cnt, y0, z0, ln, wd, c) in enumerate(((3, -.23, .965, .15, .062, D), (4, -.09, .98, .13, .06, P), (4, .05, .99, .105, .056, L))):
            for i in range(cnt):
                u = i / (cnt - 1) - .5; q = ball(p, s * (.198 + .012 * r - .10 * abs(u) ** 1.5 - (.045 if r == 0 else 0)), y0 + abs(u) * .06, z0 - u * .2, .02, ln, wd, c, PLAST, 6, 4, R(s * (.24 - .1 * r), "Z") @ R(-.32 + u * .5, "X"))
                p.paint(q, lambda v, n, c=c, y=y0, l=ln: mix(mul(c, .72), mix(c, W, .15), (y + l - v.y) / (2 * l)))
    for i in range(3): ball(p, (i - 1) * .05, -.37 - .02 * (i == 1), 1.06 + .03 * (i == 1), .035, .1, .022, (D, L, D)[i], PLAST, 6, 4, R((i - 1) * -.35, "Z") @ R(-.55, "X"))
    # heart sunglasses, always
    H = [(0, -.05), (.028, -.022), (.05, .008), (.046, .034), (.026, .045), (.008, .037), (0, .024), (-.008, .037), (-.026, .045), (-.046, .034), (-.05, .008), (-.028, -.022)]
    for s in (-1, 1): G = T(s * .054, .30, 1.685) @ R(-s * .5, "Z"); flat(p, [(x * 1.18, z * 1.18) for x, z in H], G, 0xffd23f, PLAST, .016); flat(p, [(x * .86, z * .86) for x, z in H], G @ T(0, .0095, 0), 0x2a2140, GLASS); flat(p, [(-.03, .022), (-.012, .03), (-.03, -.004)], G @ T(0, .0105, 0), 0xd8c8ff, GLASS); bar(p, [(s * .098, .27, 1.695), (s * .078, .17, 1.69)], .007, 0xffd23f, PLAST, 4)
    bar(p, [(-.018, .316, 1.695), (.018, .316, 1.695)], .007, 0xffd23f, PLAST, 4)
    # wire legs in flip-flops
    for s, x, c in ((-1, -.055, 0x38bdf8), (1, .06, 0x38bdf8)):
        bar(p, [(s * .04, -.03, .82), (x, -.03, .03)], .012, 0xb9bfc6, METAL, 6); y = .0 if s < 0 else .03
        o = loft(p, [(0, y, .0, .045, .09), (0, y, .024, .048, .094)], c, PLAST, 10, T(x + s * .012, .02, 0) @ R(-s * .25, "Z"), cap=True, sharp=.6); flat(p, circle(.041, 10, .086), T(x + s * .012 + 0, .02, .0255) @ R(-s * .25, "Z") @ T(0, y, 0) @ R(PI / 2, "X"), 0xffe27a, PLAST)
        for q in (-1, 1): bar(p, [(q * .042, y - .02, .02), (q * .02, y + .035, .052), (0, y + .055, .024)], .008, 0xff5c8a, PLAST, 4, False, T(x + s * .012, .02, 0) @ R(-s * .25, "Z"))
    grass(p, .13, -.06, 5, .15, .03); grass(p, -.12, -.06, 5, .13, .03); return None, p


def vend():
    a, p, g = Prop("da_vend"), Prop("dc_vend"), Prop("dg_vend"); L, H = (-.43, .235), (.74, 1.72)   # the window: x, z
    mid = lambda q: (q[0] + q[1]) / 2; wd = lambda q: q[1] - q[0]
    box(a, .07, .8, 1.98, -.465, 0, 1.01, W, PAINT, .02); box(a, .265, .8, 1.98, .3675, 0, 1.01, W, PAINT, .02); box(a, .97, .06, 1.96, 0, -.376, 1.01, W, PAINT)
    box(a, .67, .8, .7, -.0975, 0, .39, W, PAINT); box(a, 1.04, .84, .13, 0, 0, 2.045, W, PAINT, .03); box(a, .67, .8, .27, -.0975, 0, 1.86, mul(W, .95), PAINT)
    box(p, .98, .78, .06, 0, 0, .03, 0x2a2c31, MATTE)
    # inside: a bright back wall, shelves, and everything you should not have for dinner
    o = box(g, wd(L), .01, wd(H), mid(L), .15, mid(H), 0xdff4ff, 0); g.grad(o, 0xa9dcf4, 0xffffff, *H)
    for x, s in ((L[0] + .004, 1), (L[1] - .004, -1)): o = mesh(g, [(x, .14, H[0]), (x, .39, H[0]), (x, .39, H[1]), (x, .14, H[1])], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], 0x9fcbe0, 0, False, None, False)
    box(g, wd(L), .4, .012, mid(L), .19, H[1] - .008, 0xffffff, 0); box(g, wd(L) - .06, .03, .02, mid(L), .33, H[1] - .025, 0xfffbe0, 0)
    lit = lambda q, o, c: q.paint(o, lambda v, n: mix(mul(c, .62), mix(c, W, .3), .45 + .55 * n.dot(Vector((-.45, .5, .74)))))
    dz = (wd(H) - .05) / 4
    for r in range(4):
        z = H[0] + r * dz; o = box(g, wd(L), .22, .018, mid(L), .26, z + .009, 0x8fb3c4, 0); box(g, wd(L), .008, .035, mid(L), .374, z + .006, 0xf4f7f9, 0)
        for c in range(4):
            x = L[0] + .09 + c * .162; C = RAIN[(r * 3 + c * 2) % 6]; D = RAIN[(r * 3 + c * 2 + 3) % 6]; b = z + .02
            flat(g, [(-.025, -.01), (.025, -.01), (.025, .01), (-.025, .01)], T(x, .3795, z + .006), (0xffd23f, 0xff6a6a)[(r + c) % 2], 0)
            if r == 0:   # fat little bottles
                M = T(x, .26, b); lit(g, rev(g, [(.052, 0), (.054, .06)], C, 0, 6, M), C); rev(g, [(.0555, .06), (.0555, .115)], 0xffffff, 0, 6, M); lit(g, rev(g, [(.054, .115), (.045, .145), (.02, .175), (.02, .19)], C, 0, 6, M), C); lit(g, rev(g, [(.025, .186), (.025, .205), (0, .206)], D, 0, 6, M), D); flat(g, circle(.02, 6), M @ T(0, .0565, .087), D, 0)
            elif r == 1:   # cans, two deep
                for y in (.27,): M = T(x, y, b); lit(g, rev(g, [(.05, 0), (.052, .05)], C, 0, 6, M), C); lit(g, rev(g, [(.052, .05), (.052, .09)], D, 0, 6, M), D); lit(g, rev(g, [(.052, .09), (.052, .14), (.043, .155), (0, .156)], C, 0, 6, M), C)
            elif r == 2 or (r == 3 and c % 2):   # crisps, blown up like cushions
                tl = R(.16 if (r, c) == (2, 2) else 0, "Y"); M = T(x, .27, b + .095) @ tl
                o = pad(g, .135, .075, .19, 0, 0, 0, C, 0, (2, 1, 3), 3.4); o.data.transform(M); g.paint(o, lambda v, n, C=C, z=b + .095: mix(mul(C, .6), mix(C, W, .25), .4 + .6 * n.z + .25 * n.y) if abs(v.z - z) < .075 else mul(C, 1.25))
                flat(g, circle(.036, 8, .03), M @ T(0, .0385, .012), 0xfff6d8, 0); flat(g, circle(.022, 6, .018), M @ T(.004, .0395, .012), D, 0)
            else:   # chocolate bars in a rack
                for i in (0, 1, 2): c3 = (C, D, 0x8a4a2a)[i]; o = flat(g, [(-.019, 0), (.019, 0), (.019, .15), (-.019, .15)], T(x - .043 + i * .043, .28, b), c3, 0); g.grad(o, mul(c3, .7), mix(c3, W, .15), b, b + .15); flat(g, [(-.018, -.025), (.018, -.025), (.018, .025), (-.018, .025)], T(x - .043 + i * .043, .281, b + .085), 0xfff6d8, 0)
    # the steel frame round the pane
    for sx, sz, x, z in ((wd(L) + .06, .03, mid(L), H[0]), (wd(L) + .06, .03, mid(L), H[1]), (.03, wd(H), L[0], mid(H)), (.03, wd(H), L[1], mid(H))): box(p, sx, .035, sz, x, .398, z, 0xc9ced4, METAL)
    # the shop sign
    box(g, .9, .02, .2, 0, .405, 1.865, 0xfff3c4, 0); flat(g, [(-.45, -.1), (.45, -.1), (.45, -.05), (-.45, -.075)], T(0, .4165, 1.865), 0xffb347, 0); text(g, "YUM YUM", .165, T(0, .4175, 1.873), 0xe8336a, 0)
    for z in (1.76, 1.97): box(p, .95, .03, .018, 0, .405, z, 0xc9ced4, METAL)
    B = R(PI, "Z"); flat(p, [(-.3, .25), (.3, .25), (.3, .75), (-.3, .75)], B @ T(0, .4085, 0), 0x2a2c31, MATTE)   # the back: a grille, a warning nobody reads
    for i in range(5): flat(p, [(-.27, 0), (.27, 0), (.27, .04), (-.27, .04)], B @ T(0, .4105, .3 + i * .09), 0x5b616b, METAL)
    flat(p, [(-.12, -.1), (.12, -.1), (0, .11)], B @ T(0, .4085, 1.4), 0xffd23f, PLAST); text(p, "!", .14, B @ T(0, .4105, 1.36), BLACK, PLAST)
    # what you talk to: display, keys, coin slot, card, change
    X = .365; box(p, .19, .02, .88, X, .402, 1.24, 0x2c2f36, PLAST, .008); box(g, .14, .008, .075, X, .415, 1.6, 0x0f2f22, 0); text(g, "6.7", .07, T(X, .4205, 1.6), 0x7dffb0, 0)
    for i in range(12): x, z = X - .046 + (i % 3) * .046, 1.485 - (i // 3) * .046; flat(p, [(-.018, -.018), (.018, -.018), (.018, .018), (-.018, .018)], T(x, .413, z), 0x15171a, PLAST); flat(p, [(-.015, -.015), (.015, -.015), (.015, .015), (-.015, .015)], T(x, .417, z), 0xe8453c if i == 9 else 0xe6e2d8, PLAST)
    rev(p, [(.04, 0), (.036, .014), (0, .015)], 0xc9ced4, METAL, 10, T(X, .411, 1.235) @ R(-PI / 2, "X")); box(p, .008, .008, .045, X, .426, 1.235, BLACK, MATTE); box(p, .11, .022, .035, X, .415, 1.14, 0xc9ced4, METAL); box(p, .08, .006, .007, X, .428, 1.14, BLACK, MATTE); box(g, .012, .006, .012, X + .068, .414, 1.14, 0x5dff8a, 0)
    box(p, .1, .02, .08, X, .405, .9, 0xc9ced4, METAL); box(p, .07, .012, .055, X, .412, .895, BLACK, MATTE); rev(p, [(.016, -.006), (.016, .006)], GOLD, METAL, 8, T(X + .01, .425, .879) @ R(1.2, "X"), cap=True)
    # the hatch, and somebody who has been in there since Tuesday
    box(p, .56, .03, .27, -.1, .398, .36, 0xc9ced4, METAL, .01); box(p, .49, .012, .2, -.1, .412, .36, 0x101114, MATTE); box(p, .49, .014, .1, -.1, .432, .432, 0x3a3e46, PLAST, .005, R(-.35, "X")); text(p, "PUSH", .06, T(-.1, .448, .43) @ R(-.35, "X"), 0xf0ede4, PLAST)
    for s in (-1, 1): Q = T(s * .042 - .02, .4195, .325); flat(p, circle(.033, 10, .037), Q, 0xf4f1ea, WET); flat(p, circle(.018, 8, .023), Q @ T(-.005, .001, 0), BLACK, WET); flat(p, circle(.006, 5), Q @ T(-.011, .002, .01), W, WET)
    bar(p, curve([(-.24, .4, .3), (-.25, .47, .29), (-.25, .49, .24)], 1), [.03, .032, .034], 0x7f8690, FUR, 6)
    for i in (-1, 0, 1): bar(p, [(-.25 + i * .02, .49, .245), (-.25 + i * .03, .497, .195)], [.013, .009], 0x33363d, SKIN, 4)
    # an orange slice and its fizz on both sides
    for s in (-1, 1):
        M = T(s * .5025, 0, 0) @ R(-s * PI / 2, "Z"); q = lambda x, z, r, c, d, n=16: flat(p, circle(r, n), M @ T(x, d, z), c, PLAST)
        q(0, .95, .3, 0xff9a2e, 0, 18); q(0, .95, .265, 0xfff0cf, .002, 18)
        for i in range(8): t = i * TAU / 8 + .2; flat(p, [(math.cos(t + b) * r, .95 + math.sin(t + b) * r) for b, r in ((0, .04), (.32, .225), (0, .24), (-.32, .225))], M @ T(0, .004, 0), 0xffac42, PLAST)
        for x, z, r in ((.2, 1.36, .06), (.05, 1.5, .085), (-.15, 1.42, .045), (-.03, 1.68, .055)): q(x, z, r, 0xffffff, .001, 10)
        for i in range(4): flat(p, [(-.25, 0), (.25, 0), (.25, .022), (-.25, .022)], M @ T(0, .001, .19 + i * .05), 0x2a2c31, MATTE)
    return a, p, g


def balloons():
    p = Prop("dc_balloons")
    # a sack of sand that takes the job seriously
    o = loft(p, [(0, 0, 0, .13, .13), (0, 0, .03, .155, .15), (0, 0, .1, .15, .145), (0, 0, .16, .1, .1), (0, 0, .19, .04, .04), (0, 0, .215, .06, .06), (0, 0, .235, .075, .075)], 0xb98a55, CLOTH, 10, mod=lambda a, j: 1 + .06 * math.sin(a * 5) * (j > 2)); p.grad(o, 0x8a6238, 0xd9ac74, 0, .2)
    rev(p, [(.05, .178), (.056, .19), (.05, .202)], 0xe8453c, CLOTH, 8)
    for s in (-1, 1): bar(p, curve([(0, .05, .19), (s * .07, .08, .235), (s * .11, .075, .19), (s * .06, .07, .17), (0, .05, .19)], 1), [.008, .022, .026, .018, .008], 0xe8453c, CLOTH, 4, True, None, .4); bar(p, [(0, .055, .19), (s * .035, .13, .14), (s * .05, .15, .08)], [.008, .016, .018], 0xd0352f, CLOTH, 4, True, None, .3)
    flat(p, circle(.05, 10), T(0, .152, .085), CREAM, CLOTH); text(p, "1t", .06, T(0, .1535, .085), 0x33241a, CLOTH)
    for k in range(7):
        a, r = k * .9, .44 if k else 0; x, y, z = math.cos(a) * r, -math.sin(a) * r, 2.7 + (k % 3) * .32; C = RAIN[k % 6]; lean = R(.16 * (y / .44 if r else 0) * -1, "X") @ R(.16 * (x / .44 if r else 0), "Y"); M = T(x, y, z) @ lean
        C = {5: 0xffc21f, 1: 0xff8a3d, 6: 0x35c9b8}.get(k, C)
        s = curve([(0, 0, .2), (x * .25 + .05 * math.sin(k * 2), y * .25, 1.0), (x * .72 + .06 * math.sin(k * 3 + 1), y * .72, 1.8), tuple(M @ Vector((0, 0, -.4)))], 2); bar(p, s, .007, 0xf4f1ea, CLOTH, 3, False)
        if k == 2:   # a foil heart
            hp = [(math.copysign(abs(math.sin(t)) ** 3, math.sin(t)) * .31, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16.5 * .33) for t in [i / 18 * TAU for i in range(18)]]
            vs = [(u, 0, w) for u, w in hp] + [(u * .72, .1, w * .72 + .01) for u, w in hp] + [(u * .72, -.1, w * .72 + .01) for u, w in hp] + [(0, .135, .03), (0, -.135, .03)]; n = 18; fs = []
            for i in range(n): j = (i + 1) % n; fs += [(i, j, n + j, n + i), (j, i, 2 * n + i, 2 * n + j), (n + i, n + j, 3 * n), (2 * n + j, 2 * n + i, 3 * n + 1)]
            o = mesh(p, vs, fs, 0xe8264e, WET, True, M @ R(PI / 2 - .9, "Z")); p.paint(o, lambda v, n, z=z: mix(0xb0123a, 0xff5c7c, n.z * .5 + .5)); continue
        o = rev(p, [(0, -.37), (.05, -.345), (.15, -.26), (.255, -.11), (.31, .06), (.29, .21), (.19, .33), (0, .375)], C, WET, 12, M, sharp=None); p.paint(o, lambda v, n, C=C: mix(mul(C, .72), mix(C, W, .22), n.z * .55 + .45))
        rev(p, [(.012, -.365), (.045, -.405), (.0, -.395)], mul(C, .75), WET, 6, M)
        G = M @ R(.75, "Z") @ R(.5, "X"); flat(p, circle(.035, 8, .075), G @ T(0, .309, .05), mix(C, W, .8), WET)   # the shine every balloon has
        if k == 5:   # and one is very happy to be here
            for s in (-1, 1): b = ball(p, s * .085, .293, .12, .03, .02, .05, BLACK, WET, 7, 4); b.data.transform(M)
            bar(p, [(math.sin(t) * .16, .306 - .05 * abs(math.sin(t)) ** 2, -math.cos(t) * .11 + .06) for t in [-1.2 + i * .4 for i in range(7)]], .015, BLACK, WET, 4, True, M)
    return None, p


def couch():
    a, p = Prop("da_couch"), Prop("dc_couch")
    fab = lambda q, o, z0, z1: q.paint(o, lambda v, n: mul(W, .8 + .2 * max(0, min(1, (v.z - z0) / (z1 - z0))) + (.04 if n.z > .7 else 0) - .02))
    fab(a, box(a, 1.86, .84, .3, 0, .0, .34, W, CLOTH, .04), .2, .5); fab(a, pad(a, 2.02, .27, .98, 0, -.325, .735, W, CLOTH, (4, 2, 3), 9), .3, 1.1)
    for s in (-1, 1):
        fab(a, pad(a, .9, .7, .23, s * .445, .09, .625, W, CLOTH, (4, 3, 2), 5, None, lambda x, y, z: -.045 * math.exp(-(x * x + y * y) * 2.2) * (z > 0)), .5, .75)   # sat in for years
        fab(a, pad(a, .9, .2, .5, s * .445, -.19, .95, W, CLOTH, (4, 2, 4), 4.5, R(.13, "X") @ R(-s * .03, "Y")), .7, 1.2)
        box(a, .22, .86, .46, s * 1.0, .0, .42, W, CLOTH, .03); rev(a, [(0, -.455), (.1, -.455), (.135, -.43), (.135, .43), (.1, .455)], W, CLOTH, 10, T(s * 1.0, 0, .755) @ R(-PI / 2, "X"), sharp=None)
        rev(a, [(.1, .452), (.075, .462), (.07, .452)], mul(W, .72), CLOTH, 11, T(s * 1.0, 0, .755) @ R(-PI / 2, "X")); rev(p, [(.024, .45), (.02, .468), (0, .47)], GOLD, METAL, 7, T(s * 1.0, 0, .755) @ R(-PI / 2, "X"))
        for u in (-.2, .2): ball(a, s * .445 + u, -.083, .985, .028, .02, .028, mul(W, .6), CLOTH, 5, 2)
    # legs: three of its own and one of literature
    for x, y in ((-.92, .34), (-.92, -.34), (.92, -.34)): rev(p, [(.028, 0), (.045, .16), (.055, .2)], 0x4a2f1e, WOOD, 7, T(x, y, 0))
    for i, (c, r) in enumerate(((0xb4332a, .1), (0x2b6cb0, -.25), (0xe0a02e, .3), (0x3f7a4a, 0))): Q = T(.92, .33, .025 + i * .05) @ R(r, "Z"); o = box(p, .26, .19, .044, 0, 0, 0, c, PLAST); o.data.transform(Q); o = box(p, .264, .17, .032, .006, .004, 0, 0xf1e8d2, MATTE); o.data.transform(Q)
    # the arm gave way once: stuffing, and a spring with opinions
    for q in ((-.98, .3, .885, .1, .1, .04), (-.93, .22, .9, .07, .08, .045), (-1.05, .22, .89, .06, .07, .035)): ball(p, *q, 0xddd5c2, FUR, 6, 3)
    bar(p, [(-.0 + math.cos(t) * .042, .33 + math.sin(t) * .038, .69 + t * .0085) for t in [i * 1.05 for i in range(18)]], .008, 0xaab2ba, METAL, 3, False)
    # a crocheted blanket over the other arm and the seat
    cs = (0xff8fa3, 0xfff1d0, 0x5cc0b0, 0xfff1d0, 0xf2b84a, 0xfff1d0)
    prof = [(1.158, .42), (1.156, .60), (1.15, .78), (1.095, .885), (1.0, .915), (.9, .88), (.85, .79), (.81, .765)]
    for i in range(6):
        y0, y1 = -.2 + i * .09, -.2 + (i + 1) * .09; vs = [(x, y + .012 * math.sin(j * 1.7 + (i + e)), z - (.03 * math.sin((i + e) * 2) if j == 0 else 0)) for j, (x, z) in enumerate(prof) for e, y in ((0, y0), (1, y1))]
        o = mesh(p, vs, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(7)], cs[i], CLOTH, True, None, False); vs2 = 0
        for e in (.25, .75): y = y0 + (y1 - y0) * e; mesh(p, [(1.158, y - .012, .43), (1.158, y + .012, .43), (1.166, y, .33)], [(0, 1, 2)], cs[i], CLOTH, False, None, False)
    # FREE, says the cardboard. The new owner has already moved in
    S = T(.5, -.36, 1.35) @ R(.12, "X") @ R(.09, "Y"); flat(p, [(-.27, -.16), (.26, -.17), (.27, .06), (.235, .15), (-.26, .165)], S, 0xc99a5f, MATTE, .02); text(p, "FREE", .2, S @ T(0, .0115, 0), 0x33241a, MATTE); bar(p, [(-.21, .0125, -.105), (.2, .0125, -.12)], .008, 0xd0352f, MATTE, 3, False, S)
    cat(p, T(.47, .08, .715) @ R(.2, "Z") @ Matrix.Scale(1.2, 4)); popcorn(p); return a, p


def cat(p, M):
    """A ginger loaf, asleep, chin on its paws, tail round the front."""
    O, D, C = 0xf0983a, 0xb85a1c, 0xf6e4c6; Mi = M.inverted()
    def fur(o): p.paint(o, lambda v, n: mix(mul(O, .72), O, n.z * .6 + .6) if n.z < .15 or math.sin((Mi @ v).x * 58 + 1.5) < .35 else rgb(D))
    def b(x, y, z, rx, ry, rz, c=O, sg=6, r=3, f=False):
        o = ball(p, x, y, z, rx, ry, rz, c, FUR if c not in (BLACK, 0xf07a8a) else WET, sg, r); o.data.transform(M); fur(o) if f else None
    b(-.05, -.03, .095, .19, .125, .115, O, 11, 6, True); b(-.15, .0, .075, .1, .125, .085, O, 8, 4, True)
    bar(p, curve([(-.2, -.06, .05), (-.235, .06, .04), (-.12, .135, .035), (.0, .135, .035)], 2), [.03, .034, .036, .036, .034, .03, .02], O, FUR, 6, True, M)
    b(.1, .09, .13, .088, .08, .075, O, 10, 5, True)
    for s in (-1, 1):
        x = .1 + s * .052; o = bar(p, [(x, .075, .17), (x + s * .014, .072, .245)], [.034, 0], O, FUR, 4, False, M); bar(p, [(x, .096, .178), (x + s * .012, .09, .226)], [.02, 0], 0xf59aa8, FUR, 3, False, M)
        b(.1 + s * .024, .158, .112, .03, .022, .021, C); b(.1 + s * .045, .15, .03, .03, .055, .026, C)
        bar(p, [(.1 + s * .058, .148, .142), (.1 + s * .04, .163, .134), (.1 + s * .02, .167, .144)], .0055, 0x4a2a18, WET, 3, True, M); bar(p, [(.1 + s * .04, .17, .112), (.1 + s * .12, .15, .118)], .003, W, PLAST, 3, False, M)
    b(.1, .18, .126, .011, .008, .008, 0xf07a8a, 5, 3)


def popcorn(p):
    M = T(-.62, .2, .73) @ R(.12, "Y"); n = 10
    for i in range(n):
        b = [(math.cos(t) * r, math.sin(t) * r, z) for t in (i / n * TAU, (i + 1) / n * TAU) for r, z in ((.058, 0), (.085, .15))]; mesh(p, b, [(0, 2, 3, 1)], (0xe8352f, 0xfff6e6)[i % 2], PLAST, False, M, False)
    for i in range(7): t, r = i * 2.4, .062 * math.sqrt(i / 7); o = ball(p, math.cos(t) * r, math.sin(t) * r, .158 + .022 * (i % 3) - r * .25, .03, .03, .026, (0xe9deb8, 0xf0cf78)[i % 2], MATTE, 5, 3); o.data.transform(M)
    for x, y in ((-.4, .28), (-.33, .16)): ball(p, x, y, .742, .024, .022, .018, 0xfff4cf, MATTE, 5, 3)


def potty():
    a, p = Prop("da_potty"), Prop("dc_potty"); w = .575
    box(p, 1.2, 1.2, .1, 0, 0, .05, 0x4a4f57, PLAST, .02); box(p, .7, .14, .05, 0, .62, .045, 0x3a3e45, PLAST, .012)
    for x in (-w + .06, w - .06):
        for y in (-w + .06, w - .06): box(a, .13, .13, 2.02, x, y, 1.11, W, PLAST, .025)
    g = lambda o: a.paint(o, lambda v, n: mix(mul(W, .8), W, (v.z - .1) / 1.2))
    for s in (-1, 1): g(box(a, .05, .95, 2.0, s * .525, 0, 1.1, W, PLAST)); g(box(a, .1, .1, 2.0, s * .46, .535, 1.1, W, PLAST))
    g(box(a, .95, .05, 2.0, 0, -.525, 1.1, W, PLAST)); box(a, .9, .1, .16, 0, .535, 2.04, W, PLAST); box(a, 1.17, 1.17, .07, 0, 0, 2.1, W, PLAST, .02)
    for k in range(3):   # moulded walls: a raised frame, ribs, a grille
        M = R((k + 1) * PI / 2, "Z")
        for x in (-.27, -.09, .09, .27): o = box(a, .07, .035, 1.0, x, .56, .78, W, PLAST); o.data.transform(M)
        for z in (.22, 1.36, 1.98): o = box(a, .9, .04, .05, 0, .558, z, W, PLAST); o.data.transform(M)
        flat(p, [(-.33, -.23), (.33, -.23), (.33, .22), (-.33, .22)], M @ T(0, .553, 1.7), 0x101216, MATTE)
        for i in range(5): o = box(a, .66, .03, .018, 0, .566, 1.53 + i * .085, W, PLAST, 0, R(.5, "X")); o.data.transform(M)
    # the lid: milky, domed, with its chimney
    o = pad(p, 1.34, 1.34, .3, 0, 0, 2.225, 0xf4f1ea, PLAST, (4, 4, 2), 10); p.grad(o, 0x8fa0a6, 0xc4ccca, 2.08, 2.34)
    for x in (-.3, 0, .3): box(p, .05, .9, .03, x, 0, 2.37, 0xccd2d0, PLAST)
    rev(p, [(.055, 2.25), (.055, 2.44), (.085, 2.45), (.085, 2.475), (0, 2.51)], 0x5b616b, PLAST, 9, T(-.38, -.38, 0))
    # the door, not quite down to the floor, and what you see below it
    box(p, .84, .02, .3, 0, .5, .24, 0x15171b, MATTE); o = box(p, .8, .06, 1.62, 0, .57, 1.14, 0xfaf8f2, PLAST, .02); p.grad(o, 0xc2beb2, 0xe6e3da, .33, 1.0)
    for z, h in ((.67, .5), (1.24, .42)): box(p, .58, .02, h, 0, .602, z, 0xd6d2c6, PLAST, .012)
    for z in (.55, 1.75): rev(p, [(.022, -.06), (.022, .06)], 0x8d949c, METAL, 6, T(-.41, .6, z), cap=True)
    for s in (-1, 1):
        x = s * .1 - .06; Q = T(x, .56, .1) @ R(-s * .3, "Z"); o = loft(p, [(0, 0, 0, .05, .105), (0, 0, .025, .052, .108)], 0xffffff, PLAST, 9, Q, cap=True, sharp=.6); loft(p, [(0, 0, .025, .047, .1), (0, -.005, .055, .044, .088), (0, -.04, .09, .036, .045), (0, -.05, .12, .034, .038)], 0xe8453c, CLOTH, 9, Q)
        for i in range(2): box(p, .05, .01, .008, 0, .035 - i * .03, .068 + i * .014, W, CLOTH).data.transform(Q)
        loft(p, [(0, -.055, .1, .062, .06), (0, -.055, .13, .078, .07), (0, -.055, .16, .06, .058), (0, -.055, .19, .074, .066), (0, -.055, .22, .055, .05)], 0x3f6fb5, CLOTH, 8, Q)
    moon = [(math.cos(t) * .1, math.sin(t) * .1) for t in [.75 + i * (TAU - 1.5) / 9 for i in range(10)]] + [(.045 + math.cos(t) * .074, math.sin(t) * .074) for t in [TAU - 1.13 - i * (TAU - 2.26) / 7 for i in range(8)]]
    flat(p, circle(.15, 16), T(0, .603, 1.68), 0x2c3a5e, PLAST, .016); flat(p, moon, T(.0, .613, 1.68) @ R(-.4, "Y"), 0xffd84a, PLAST); flat(p, [(math.cos(i * PI / 5) * (.03 if i % 2 else .012), math.sin(i * PI / 5) * (.03 if i % 2 else .012)) for i in range(10)], T(-.07, .613, 1.715), 0xffd84a, PLAST)
    box(p, .19, .02, .075, .27, .607, 1.52, 0x33373f, PLAST, .006); box(p, .165, .006, .052, .27, .618, 1.52, 0xe8352f, PLAST); text(p, "BUSY", .05, T(.27, .622, 1.52), 0xffffff, PLAST)
    box(p, .1, .02, .16, .3, .607, 1.02, 0x8d949c, METAL, .006); bar(p, [(.3, .61, 1.04), (.3, .665, 1.04), (.2, .67, 1.04)], .015, 0x33373f, METAL, 6)
    # the queue sign: legs crossed
    flat(p, [(-.11, -.15), (.11, -.15), (.11, .15), (-.11, .15)], T(-.02, .616, 1.24), 0x2b6cb0, PLAST); S = T(-.02, .6185, 1.24); flat(p, circle(.03, 9), S @ T(0, 0, .095), W, PLAST); flat(p, [(-.045, .055), (.045, .055), (.03, -.03), (-.03, -.03)], S, W, PLAST); flat(p, [(-.03, -.03), (-.004, -.03), (.045, -.12), (.018, -.12)], S, W, PLAST); flat(p, [(.03, -.03), (.004, -.03), (-.045, -.12), (-.018, -.12)], S @ T(0, .001, 0), W, PLAST)
    for s in (-1, 1): flat(p, [(s * .045, .055), (s * .075, .0), (s * .02, -.012), (s * .022, .006), (s * .05, .005), (s * .03, .04)], S @ T(0, .001, 0), W, PLAST)
    # paper, making a run for it
    P = curve([(.26, .53, .108), (.27, .66, .105), (.27, .72, .06), (.29, .79, .008), (.35, .9, .02), (.33, .985, .02)], 2); vs = [v + Vector((q, 0, 0)) for v in P for q in (-.05, .05)]
    mesh(p, vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(P) - 1)], 0xffffff, CLOTH, True, None, False); rev(p, [(.02, -.05), (.06, -.05), (.06, .05), (.02, .05), (.02, -.05)], 0xffffff, CLOTH, 11, T(.33, .985, .062) @ R(PI / 2, "Y")); rev(p, [(.021, -.051), (.021, .051)], 0xb98a55, MATTE, 6, T(.33, .985, .062) @ R(PI / 2, "Y"))
    return a, p


def cart():
    p = Prop("dc_cart"); S = 0xc9d0d7; f = lambda s, y, z: (s * (.27 + .08 * (z - .5) / .5) * (1 - .10 * (y + .5)), (y if y < 0 else y + .06 * (z - .5) / .5), z)   # a point on the basket's side
    w = lambda pts, r=.0055, seg=3: bar(p, pts, r, S, METAL, seg, False)
    for s in (-1, 1):
        for i in range(10): y = -.48 + i * .1067; w([f(s, y, .5), f(s, y, 1.0)])
        for z in (.625, .75, .875): w([f(s, -.48, z), f(s, .48, z)])
    for y in (-.48, .48):
        for i in range(1, 7): u = -1 + i * 2 / 7; w([f(u, y, .5), f(u, y, 1.0)])
        for z in (.625, .75, .875): w([f(-1, y, z), f(1, y, z)])
    for i in range(1, 6): u = -1 + i / 3; w([f(u, -.48, .5), f(u, .48, .5)])
    for i in range(3): y = -.27 + i * .27; w([f(-1, y, .5), f(1, y, .5)])
    for z, r in ((1.0, .015), (.5, .011)): bar(p, [f(-1, -.48, z), f(1, -.48, z), f(1, .48, z), f(-1, .48, z)], r, S, METAL, 5, closed=True)
    # frame, wheels (one of them always wants to go home)
    for s in (-1, 1):
        bar(p, curve([(s * .3, -.6, 1.06), (s * .3, -.49, .98), (s * .28, -.44, .5), (s * .28, -.38, .25), (s * .25, .38, .235)], 2), .017, S, METAL, 4); bar(p, [(s * .25, .3, .24), (s * .24, .36, .5)], .014, S, METAL, 5)
        for y in (-.4, .4):
            Q = T(s * .28, y, 0) @ R(.7 if (s, y) == (1, .4) else 0, "Z"); rev(p, [(.092, -.022), (.1, 0), (.092, .022)], 0x2a2c31, PLAST, 11, Q @ T(0, 0, .1) @ R(PI / 2, "Y"), cap=True); rev(p, [(.045, -.03), (.045, .03)], 0xe8453c, PLAST, 6, Q @ T(0, 0, .1) @ R(PI / 2, "Y"), cap=True)
            for q in (-1, 1): o = box(p, .008, .05, .13, q * .038, -.01, .15, 0x9aa2aa, METAL); o.data.transform(Q)
            o = box(p, .09, .07, .014, 0, -.01, .218, 0x9aa2aa, METAL); o.data.transform(Q)
    for y in (-.2, .1): bar(p, [(-.26, y, .235), (.26, y, .235)], .011, S, METAL, 3, False)
    bar(p, [(-.35, -.6, 1.06), (.35, -.6, 1.06)], .024, 0xe8352f, PLAST, 8)
    flat(p, [(-.12, -.05), (.12, -.05), (.12, .05), (-.12, .05)], T(0, .565, .76) @ R(-.12, "X"), 0xffd23f, PLAST, .012); text(p, "MINE", .085, T(0, .5725, .76) @ R(-.12, "X"), 0x33241a, PLAST)
    # the haul. A blanket to begin with
    o = pad(p, .5, .84, .2, 0, 0, .6, 0x7a5cc0, PLAST, (3, 3, 1), 5); p.grad(o, 0x4a3590, 0x9a7ae0, .5, .7)
    teddy(p, T(-.07, -.14, .68) @ R(.12, "Z"))
    # toaster, mid-toast
    Q = T(.05, .28, .8) @ R(.5, "Z") @ R(.08, "Y"); o = pad(p, .3, .17, .2, 0, 0, 0, 0x5cc8b8, PAINT, (3, 2, 3), 6); o.data.transform(Q); p.paint(o, lambda v, n: mix(0x3a9a8c, 0x8ae8d8, n.z * .5 + .5))
    for y in (-.035, .035): flat(p, [(-.09, .0), (.09, .0), (.09, .05), (.105, .075), (.085, .105), (-.085, .105), (-.105, .075), (-.09, .05)], Q @ T(0, y, .11 + (y > 0) * .02), 0xd9a05a, MATTE, .028)
    flat(p, [(-.07, -.0), (.07, -.0), (.07, .05), (.08, .072), (.07, .088), (-.07, .088), (-.08, .072), (-.07, .05)], Q @ T(0, .0505, .13), 0xf4d49a, MATTE); o = box(p, .025, .03, .03, .16, 0, .03, BLACK, PLAST); o.data.transform(Q)
    # baguettes and a plunger, like swords in a stand
    for x, y, tx, ty, L in ((.2, -.16, .1, .16, .8), (.2, -.04, .24, -.02, .68)):
        Q = T(x, y, .6) @ R(tx, "Y") @ R(ty, "X"); o = bar(p, [(0, 0, L * h) for h in (0, .1, .3, .6, .88, 1)], [.02, .042, .047, .047, .04, .012], 0xd9963f, MATTE, 5, True, Q); p.paint(o, lambda v, n: mix(0xc9822f, 0xe9bd72, .5 + .5 * n.x))
        for h in (.56, .7, .84): bar(p, [(-.026, .035, L * h - .025), (0, .047, L * h), (.026, .035, L * h + .025)], .009, 0xf6dcaa, MATTE, 3, True, Q)
    Q = T(-.2, -.36, .6) @ R(-.2, "Y") @ R(.12, "X"); bar(p, [(0, 0, 0), (0, 0, .52)], .015, 0xd9ac74, WOOD, 6, True, Q); rev(p, [(.02, .47), (.035, .5), (.055, .53), (.095, .56), (.105, .61), (.05, .56), (0, .55)], 0xd0352f, PLAST, 9, Q)
    return None, p


def teddy(p, M):
    """Second hand, first class: a button eye and a cone for a hat."""
    F, D, C = 0xc08a55, 0x8f5f35, 0xf0d3a4
    def b(x, y, z, rx, ry, rz, c=F, s=7, r=4, k=FUR):
        o = ball(p, x, y, z, rx, ry, rz, c, k, s, r); o.data.transform(M)
        if k == FUR: p.paint(o, lambda v, n: mix(mul(c, .7), mul(c, 1.1), n.z * .5 + .55))
        return o
    b(0, 0, .16, .145, .125, .17, F, 8, 5); b(0, .075, .16, .095, .065, .115, C, 7); b(0, .02, .41, .135, .12, .12, F, 10, 6); b(0, .115, .385, .062, .05, .045, C, 7, 4); b(0, .16, .4, .022, .016, .016, BLACK, 6, 3, WET)
    for s in (-1, 1): b(s * .115, 0, .505, .05, .03, .05, F, 7, 3); b(s * .115, .02, .505, .03, .02, .03, C, 6, 2); b(s * .165, .05, .24, .05, .06, .095, F, 6, 4); b(s * .1, .17, .07, .06, .09, .06, F, 7, 4); b(s * .1, .25, .08, .04, .02, .042, C, 6, 2)
    b(.05, .118, .44, .018, .012, .02, BLACK, 6, 3, WET); rev(p, [(.027, 0), (.027, .01), (0, .011)], 0x38a0e8, PLAST, 8, M @ T(-.05, .122, .44) @ R(-PI / 2, "X")); bar(p, [(-.062, .134, .428), (-.038, .134, .452)], .004, W, CLOTH, 3, False, M)
    bar(p, [(-.03, .158, .37), (0, .163, .36), (.035, .155, .378)], .006, 0x4a2a18, FUR, 3, True, M); flat(p, [(-.04, -.03), (.035, -.035), (.04, .035), (-.035, .03)], M @ T(.06, .142, .12) @ R(-.3, "Z"), 0x4f9ad0, CLOTH, .008)
    Q = M @ T(.02, 0, .5) @ R(.16, "Y"); rev(p, [(.1, 0), (.1, .012), (.066, .016), (.05, .08)], 0xff7418, PLAST, 9, Q); rev(p, [(.051, .08), (.036, .14)], 0xf6f4ee, WET, 9, Q); rev(p, [(.035, .14), (.014, .225), (0, .228)], 0xff7418, PLAST, 10, Q)


def mushroom():
    a, p = Prop("da_mushroom"), Prop("dc_mushroom"); prof = [(1.02, 1.17), (1.09, 1.21), (1.10, 1.32), (1.04, 1.5), (.9, 1.71), (.7, 1.89), (.45, 2.02), (.2, 2.09), (0, 2.105)]
    wob = lambda t, j: 1 + .02 * math.sin(3 * t + 1) * (j < 6) + .012 * math.sin(5 * t)
    o = rev(a, prof, W, WET, 22, sharp=None, mod=wob); a.paint(o, lambda v, n: mul(W, .78 + .22 * min(1, max(0, (v.z - 1.18) / .5))))
    def cap(t, u):   # a point and its frame on the cap: u = 0 rim .. 1 top
        s = u * (len(prof) - 2); j = min(int(s), len(prof) - 2); q = s - j; r0, z0 = prof[j]; r1, z1 = prof[j + 1]; r = (r0 + (r1 - r0) * q) * wob(t, j); d = Vector((z1 - z0, 0, r0 - r1)).normalized(); d = R(t, "Z") @ d; return Vector((math.cos(t) * r, math.sin(t) * r, z0 + (z1 - z0) * q)), d
    for i in range(12):
        t, u, r = ((1.95, .42, .19), (.95, .62, .16), (2.9, .66, .2), (4.0, .45, .2), (5.0, .68, .17), (5.9, .42, .2), (1.55, .8, .13), (.5, .28, .11), (2.55, .27, .1), (4.6, .25, .11), (3.4, .27, .09), (1.3, .25, .1))[i]
        c, d = cap(t, u); s = Vector((0, 0, 1)).cross(d).normalized(); e = d.cross(s); n = 8; vs, fs = [c + d * .045], []
        for q, h in ((.62, .036), (1, -.012)):
            for k in range(n): b = k / n * TAU; rr = r * q * (1 + .1 * math.sin(b * 2 + i)); v = c + s * math.cos(b) * rr + e * math.sin(b) * rr; v -= d * (rr * rr * (.42 if u < .75 else .3)); vs.append(v + d * h)
        for k in range(n): j = (k + 1) % n; fs += [(0, 1 + k, 1 + j), (1 + k, 1 + n + k, 1 + n + j, 1 + j)]
        o = mesh(p, vs, fs, 0xece6da, PLAST, True, None, False)
    # gills under the cap, light and dark
    n = 44; vs = [(math.cos(i / n * TAU) * r, math.sin(i / n * TAU) * r, z + (.03 if i % 2 else 0)) for r, z in ((1.03, 1.17), (.26, 1.29)) for i in range(n)]; o = mesh(p, vs, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], 0xf3dfb8, MATTE, False, None, False)
    lut = {tuple(round(c, 3) for c in v): i % n % 2 for i, v in enumerate(vs)}; p.paint(o, lambda v, q: rgb(0xb98f62) if lut.get(tuple(round(c, 3) for c in v)) else rgb(0xfaebca))
    o = rev(p, [(.36, 0), (.37, .1), (.33, .3), (.3, .6), (.28, .9), (.27, 1.1), (.31, 1.3)], CREAM, MATTE, 14, sharp=None, mod=lambda t, j: 1 + .05 * math.sin(4 * t + .6) * (j < 3)); p.grad(o, 0xd9c49a, 0xfff6e2, 0, .7)
    o = rev(p, [(.27, 1.12), (.36, 1.09), (.44, 1.0), (.47, .985), (.44, .975), (.28, 1.06)], 0xf3e6c6, MATTE, 16, mod=lambda t, j: 1 + (.07 * math.sin(8 * t) if j in (2, 3, 4) else 0))   # its ruff
    for s in (-1, 1): eye(p, s * .115, .262, .77, .075, (-s * .08, -.04), 0xf0d9ac, 9); ball(p, s * .19, .235, .66, .05, .035, .035, 0xff9a9a, SKIN, 8, 4)
    bar(p, [(math.sin(t) * .1, math.sqrt(.312 ** 2 - (math.sin(t) * .1) ** 2), .675 - math.cos(t) * .055) for t in [-1.2 + i * .4 for i in range(7)]], .012, 0x5a3422, WET, 5); ball(p, .02, .305, .617, .032, .018, .02, 0xf07a8a, WET, 6, 4)
    # its children, a ladybird on the way up, grass
    for x, y, h, c, l in ((.42, .16, .3, 0xffb347, .25), (.3, .36, .2, 0xffb347, -.2), (-.42, .2, .24, 0xffb347, -.3)):
        Q = T(x, y, 0) @ R(l, "Y"); rev(p, [(h * .16, 0), (h * .12, h * .75)], CREAM, MATTE, 7, Q); o = rev(p, [(h * .1, h * .66), (h * .46, h * .62), (h * .44, h * .78), (h * .25, h * .98), (0, h * 1.05)], c, WET, 9, Q, sharp=None); p.grad(o, 0xe8742e, 0xffc861, h * .6, h)
        for e in (-1, 1): o = ball(p, e * h * .05, h * .13, h * .42, h * .03, h * .02, h * .045, BLACK, WET, 4, 2); o.data.transform(Q)
    c, d = cap(1.42, .5); Q = Matrix.LocRotScale(c, d.to_track_quat("Z", "Y"), None) @ R(PI + .3, "Z"); o = ball(p, 0, 0, .012, .06, .072, .052, 0xe8261f, WET, 9, 5); o.data.transform(Q); o = ball(p, 0, .07, .015, .034, .026, .028, BLACK, WET, 7, 4); o.data.transform(Q); bar(p, [(0, .06, .046), (0, 0, .067), (0, -.065, .036)], .005, BLACK, WET, 3, True, Q)
    for x, y in ((.032, .02), (-.032, .02), (.03, -.03), (-.03, -.03)): o = ball(p, x, y, .05, .014, .014, .01, BLACK, WET, 5, 3); o.data.transform(Q)
    for x, y in ((.2, .42), (-.3, .36), (-.42, -.1), (.36, -.24), (-.1, -.42)): grass(p, x, y, 5, .2, .04)
    return a, p


def floatduck():
    p = Prop("dc_floatduck"); Y, D, L, O = 0xf0b41c, 0xd98a10, 0xf4c638, 0xff8420
    # y forward: the body from the tail to the breast, tail up
    B = T(0, 0, 0) @ R(-PI / 2, "X") @ Matrix.Diagonal((1, -1, 1, 1))
    o = loft(p, [(0, 1.0, -1.2, 0, 0), (0, .93, -1.1, .13, .07), (0, .74, -.96, .34, .2), (0, .54, -.72, .6, .4), (0, .45, -.35, .77, .49), (0, .45, 0, .8, .5), (0, .47, .35, .74, .5), (0, .52, .62, .55, .43), (0, .56, .78, .3, .26), (0, .58, .84, 0, 0)], Y, PLAST, 16, B, None)
    p.paint(o, lambda v, n: mix(D, L, .5 + .5 * n.z + .15 * (v.z - .4)))
    o = ball(p, 0, .5, 1.24, .48, .47, .46, Y, PLAST, 14, 8); p.paint(o, lambda v, n: mix(D, L, .5 + .5 * n.z)); o = loft(p, [(0, .43, .82, .44, .42), (0, .46, .92, .36, .36), (0, .48, 1.0, .4, .4)], Y, PLAST, 14, None, None); p.paint(o, lambda v, n: mix(D, L, .5 + .5 * n.z))
    for s in (-1, 1):   # wings: three fat feathers each
        for i, (y, z, l, h) in enumerate(((-.16, .72, .52, .19), (-.1, .57, .42, .16), (-.03, .43, .31, .12))): o = ball(p, s * (.72 + .035 * i), y, z, .11, l, h, Y, PLAST, 8, 5, R(s * .1, "Z") @ R(-.32, "X")); p.paint(o, lambda v, n: mix(mul(D, .95), L, .5 + .5 * n.z))
        eye(p, s * .21, .87, 1.37, .115, (-s * .12, .02), None, 10); ball(p, s * .35, .8, 1.14, .09, .06, .055, 0xff9a7a, SKIN, 8, 4); bar(p, [(s * .11, .93, 1.545), (s * .22, .9, 1.585), (s * .32, .82, 1.54)], [.012, .02, .008], 0xb8720c, PLAST, 5)
    # the beak: two lips and a grin
    b = lambda z, h, c, ry, up: loft(p, [(0, 0, -h, .17, ry * .75), (0, 0, 0, .235, ry), (0, -.03, h, .16, ry * .72), (0, -.06, h * 1.5, 0, 0)] if up else [(0, -.03, -h, 0, 0), (0, 0, -h * .7, .13, ry * .7), (0, 0, 0, .19, ry)], c, PLAST, 12, T(0, .88, z) @ R(.12 if up else -.12, "X"), None)
    o = b(1.17, .07, O, .3, True); p.grad(o, 0xe8641a, 0xffa03c, 1.08, 1.26); b(1.115, .1, 0xf0701a, .27, False)
    for s in (-1, 1): ball(p, s * .06, 1.1, 1.225, .014, .02, .01, 0x9a4310, MATTE, 4, 3)
    # captain of the pond
    H = T(.04, .42, 1.62) @ R(-.14, "X") @ R(.1, "Y"); rev(p, [(.27, 0), (.275, .1)], 0x22325c, PLAST, 14, H); o = rev(p, [(.275, .1), (.37, .19), (.36, .225), (.2, .27), (0, .275)], PALE, PLAST, 14, H, sharp=None); bar(p, [(math.cos(i / 14 * TAU) * .28, math.sin(i / 14 * TAU) * .28, .055) for i in range(14)], .012, GOLD, METAL, 4, False, H, closed=True)
    vs = [(math.sin(t) * r, math.cos(t) * r2, z) for t in [-1.0 + i * .333 for i in range(7)] for r, r2, z in ((.27, .27, .02), (.31, .4, -.03))]; vs += [(x, y, z - .014) for x, y, z in vs]; n = 14
    mesh(p, vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(6)] + [(n + 2 * i, n + 2 * i + 2, n + 2 * i + 3, n + 2 * i + 1) for i in range(6)] + [(2 * i + 1, n + 2 * i + 1, n + 2 * i + 3, 2 * i + 3) for i in range(6)], 0x17203c, WET, True, H)
    A = H @ T(0, .315, .13) @ R(.5, "X"); bar(p, [(0, 0, .055), (0, 0, -.055)], .011, GOLD, METAL, 4, True, A); bar(p, [(-.05, 0, -.015), (-.03, 0, -.05), (0, 0, -.058), (.03, 0, -.05), (.05, 0, -.015)], .011, GOLD, METAL, 4, True, A); bar(p, [(-.028, 0, .03), (.028, 0, .03)], .009, GOLD, METAL, 4, True, A)
    return None, p


def floatring():
    a, p = Prop("da_floatring"), Prop("dc_floatring"); N = 24
    for s in range(12):   # twelve welded panels, every other one white, fat in the middle and pinched at the seams
        q, c = (a, W) if s % 2 else (p, 0xe9e4da); vs, fs, m = [], [], 9
        for j in range(4):
            t = (s + j / 3) / 12 * TAU; f = .9 + .1 * math.sin(j / 3 * PI) ** .6 if j % 3 else .915
            for i in range(m): b = i / m * TAU; r = 1 + math.cos(b) * .42 * f; vs.append((math.cos(t) * r, math.sin(t) * r, .3 + math.sin(b) * .336 * f))
        for j in range(3):
            for i in range(m): k = (i + 1) % m; fs.append((j * m + i, (j + 1) * m + i, (j + 1) * m + k, j * m + k))
        o = mesh(q, vs, fs, c, WET, True, None, False); q.paint(o, lambda v, n, c=c: mul(c, .74 + .26 * min(1, max(0, (v.z + .02) / .45))))
    # a rope round it, the valve, a drink that has not spilled yet
    for s in range(6):
        t0, t1 = [(s + e) / 6 * TAU + .26 for e in (.02, .98)]; r = 1.40; bar(p, [(math.cos(t) * (r + .05 * math.sin(PI * i / 4)), math.sin(t) * (r + .05 * math.sin(PI * i / 4)), .37 - .1 * math.sin(PI * i / 4)) for i, t in enumerate([t0 + (t1 - t0) * i / 4 for i in range(5)])], .017, 0xf2c14a, CLOTH, 4, False)
        t = s / 6 * TAU + .26; o = box(p, .035, .13, .1, 1.408, 0, .37, 0xe8a02e, CLOTH, .012); o.data.transform(R(t, "Z"))
    V = T(math.cos(2.35) * .83, math.sin(2.35) * .83, .585); rev(p, [(.05, 0), (.04, .02), (.022, .025), (.022, .065), (.03, .07), (.03, .085), (0, .088)], 0xe9edf0, PLAST, 8, V)
    C = T(0, 1.0, .6); rev(p, [(.17, .015), (.175, .045), (.15, .06), (.13, .05), (.125, .0)], 0x2f8fd0, PLAST, 14, C)
    o = rev(p, [(.06, .02), (.12, .06), (.145, .14), (.125, .23), (.11, .235), (.1, .2), (0, .195)], 0x7a4a2a, WOOD, 11, C, sharp=.8); p.paint(o, lambda v, n: mix(0x5a3218, 0x94602f, .5 + .5 * math.sin(v.x * 90)) if v.z < .82 else rgb(0xfff4e0)); rev(p, [(.1, .207), (0, .209)], 0xfff0f4, WET, 10, C)
    bar(p, [(.03, 0, .2), (.075, .02, .36), (.13, .03, .4)], .012, 0xff5c8a, PLAST, 5, True, C)
    U = C @ T(-.05, 0, .2) @ R(-.35, "Y"); bar(p, [(0, 0, 0), (0, 0, .21)], .006, 0xd9ac74, WOOD, 3, False, U)
    for i in range(8): t0, t1 = i / 8 * TAU, (i + 1) / 8 * TAU; v = [(0, 0, .225), (math.cos(t0) * .13, math.sin(t0) * .13, .165), (math.cos(t1) * .13, math.sin(t1) * .13, .165)]; mesh(p, v + v, [(0, 1, 2), (5, 4, 3)], (0xffc21f, 0xff5c8a)[i % 2], CLOTH, False, U, False)
    o = ball(p, .1, -.02, .245, .035, .035, .035, 0xe8261f, WET, 7, 5); o.data.transform(C)
    return a, p


def flag():
    """At most 60 triangles: there are streets full of them."""
    a, p = Prop("da_flag"), Prop("dc_flag"); wave = lambda x, z: .035 * math.sin(x * 9 + z * 5) + .03 * (z / .5)
    rows = ((-.02, .235), (-.27, .118), (-.52, 0)); pt = lambda u, z, h: Vector((u * h, wave(u * h, z), z))
    vs = [pt(u, z, h) for z, h in rows[:2] for u in (-1, 0, 1)] + [pt(0, *rows[2])]; fs = [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 6), (4, 5, 6)]
    for s in (1, -1): o = mesh(a, [v + Vector((0, .003 * s, 0)) for v in vs], fs if s > 0 else [f[::-1] for f in fs], W, PLAST, True, None, False); a.grad(o, mul(W, .84), W, -.4, -.06)
    for s in (1, -1): q = [pt(u, *rows[0]).lerp(pt(u, *rows[1]), (-.02 - z) / .25) + Vector((0, .007 * s, 0)) for z in (-.15, -.21) for u in (-1, 0, 1)]; f = [(0, 1, 4, 3), (1, 2, 5, 4)]; mesh(p, q, f if s > 0 else [g[::-1] for g in f], 0xf0eadc, PLAST, True, None, False)
    bar(p, [(-.31, 0, .0), (0, 0, -.012), (.31, 0, 0)], .013, 0xe6e0d2, PLAST, 3, False)
    for x in (-.2, .2): box(p, .022, .03, .06, x, .004, -.022, 0xd9a866, WOOD)
    return a, p


PIECES = (cafe, cones, gnome, flamingo, vend, balloons, couch, potty, cart, mushroom, floatduck, floatring, flag)


def bake(groups):
    """Occlusion into the colours; the parts of one piece shade each other (glowing ones only throw it)."""
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 64; sc.render.bake.target = "VERTEX_COLORS"; sc.world = bpy.data.worlds.new("w"); sc.world.light_settings.distance = .4; mat = bpy.data.materials.new("m"); every = [o for g in groups for o in g]
    for g in groups:
        for q in every: q.hide_render = q not in g
        for o in g:
            if o.name.startswith("dg_"): continue
            me = o.data; n = len(me.vertices); me.materials.clear(); me.materials.append(mat); me.color_attributes.active_color = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
            bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type="AO"); ao, col = [0.0] * n * 4, [0.0] * n * 3
            me.color_attributes["AO"].data.foreach_get("color", ao); me.attributes["_COL"].data.foreach_get("vector", col); low = .62 if o.name != "da_flag" else .85
            for i in range(n):
                f = low + (1 - low) * max(0, min(1, ao[i * 4])) ** .75
                for k in range(3): col[i * 3 + k] *= f
            me.attributes["_COL"].data.foreach_set("vector", col); me.color_attributes.remove(me.color_attributes["AO"])


def slim(g):
    """A piece may keep about 2,000 triangles: its untinted part loses the smallest details first. Not for flat panels and thin steel (vend, cart)."""
    most = {"dc_cart": 9999, "dc_vend": 9999}.get(g[-1].name if len(g) < 3 else g[1].name, 2000)
    n = lambda o: sum(len(f.vertices) - 2 for f in o.data.polygons); over = sum(map(n, g)) - most; o = max((q for q in g if q.name.startswith("dc_")), key=n)
    if over > 0:
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = 1 - over / n(o); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d"); print("SLIM", o.name, "by", over, "to", sum(map(n, g)))


def main():
    want = sys.argv[sys.argv.index("--") + 1].split(",") if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else None
    bpy.ops.wm.read_factory_settings(use_empty=True); groups = []
    for f in PIECES:
        if want and f.__name__ not in want: continue
        g = [q.join() for q in f() if q]; groups.append(g); t = [sum(len(x.vertices) - 2 for x in o.data.polygons) for o in g]; print("PIECE", f.__name__, sum(t), dict(zip([o.name[:2] for o in g], t)))
    if want: return
    bake(groups)
    for g in groups: slim(g)
    print("WROTE", glb_pack.write(OUT, {o.name: glb_pack.from_blender(o) for g in groups for o in g}) // 1024, "KB")


if __name__ == "__main__":
    main()
