"""What you ride and what the traffic carries, modelled in Blender (2026-12-28; the user: "better and more detailed versions of
pretty much all low poly assets").

    python -I tools/slots.py blender tools/models_rides.py

Writes theme/assets/mod-rides.glb (raise its number in PACKS, cft-world.js, afterwards). z up, the front is +y (the game's -z):
    board, scoot, bike, moped            the rides (W.vehicle), sizes, wheels, grips and saddles as RIDE_FIT there: the rider's hands and feet go to them
    scoot_wheel, bike_wheel, moped_wheel, bike_crank   what turns, each round x at its own origin (bike_crank: the left pedal is up)
    car_taxi, car_police, car_truck, car_bus  + _glow  what sits on those four bodies (origin = the car's; CAR_SPEC / car_models.py SPEC)
    load_<silly>                          the silly roof loads (W.SILLY_CARS), origin = the middle of the roof, 6 cm over it; each with its own roof bars
Paint (the ride's colour) = surface class 1, modelled white. The Kit class and the helpers are also what models_street.py builds with.
"""
import bmesh, bpy, math, os, random, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
import prop_models as pm
from prop_models import Prop, srgb
OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-rides.glb")
T, Rot, PI = Matrix.Translation, Matrix.Rotation, math.pi
TURN = Rot(PI / 2, 4, "Y")     # a lathe axis (z) -> +x
FWD = Rot(-PI / 2, 4, "X")     # -> +y
W, DARK, RUB, CHROME, STEEL, LEATHER = 0xffffff, 0x25272c, 0x1c1d20, 0xd3d8dd, 0x8f969e, 0x8a5230
MATTE, PAINT, GLASS, METAL, SKIN, WET, CLOTH, HAIR, LEAF, PLASTIC, WOOD, BARK = range(12)


def mix(a, b, t): a, b = srgb(a) if isinstance(a, int) else a, srgb(b) if isinstance(b, int) else b; return tuple(x + (y - x) * t for x, y in zip(a, b))
def grad(c0, c1, a, b, ax=2): return lambda v: mix(c0, c1, max(0, min(1, (v[ax] - a) / (b - a))))   # a colour that changes along an axis


class Kit(Prop):
    """Prop with soft shapes; a colour may be a function of the point."""
    Q = 1     # detail: x the segments of everything round (set per piece, budgets in docs/dev/models.md)

    def __init__(self, name, m=None): super().__init__(name); self.m = m
    def lathe(self, prof, col, k, seg=20, mat=None, flute=None): return super().lathe(prof, col, k, max(4 if seg > 4 else seg, round(seg * self.Q)), mat, flute)
    def tube(self, pts, r, col, k, seg=6): return super().tube(pts, r, col, k, max(3, round(seg * (self.Q + 1) / 2 - .01)))

    def obj(self, me, col, k, smooth=True, bevel=0, mat=None):
        fn = col if callable(col) else None
        o = super().obj(me, 0xffffff if fn else col, k, smooth, bevel, mat); o["fn"] = 0
        if self.m is not None: me.transform(self.m)
        if bevel and self.Q < 1: o.modifiers["b"].segments = 1
        if fn: self.parts[-1] = (o, fn, k)
        return o

    def soft(self, me, col, k, angle=.7):
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = self.obj(me, col, k, True); me.set_sharp_from_angle(angle=angle); return o

    def loft(self, rings, col, k, cap=True, loop=False, angle=.8):
        """Rings of points (all the same number) skinned; cap closes the ends; loop joins the last ring to the first."""
        n = len(rings[0]); vs = [tuple(v) for r in rings for v in r]; fs = []; m = len(rings)
        for j in range(m if loop else m - 1):
            for i in range(n): a, b, q = j * n + i, j * n + (i + 1) % n, ((j + 1) % m) * n; fs.append((a, b, q + (i + 1) % n, q + i))
        if cap and not loop: fs += [tuple(range(n)), tuple((m - 1) * n + i for i in range(n))]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); return self.soft(me, col, k, angle)

    def sheet(self, grid, col, k, thick=0, angle=.8, col2=None):
        """A grid of points as a surface with a back side `thick` away (along its normals)."""
        n, m = len(grid[0]), len(grid); P = [Vector(v) for r in grid for v in r]; N = []
        for j in range(m):
            for i in range(n):
                a = P[j * n + min(i + 1, n - 1)] - P[j * n + max(i - 1, 0)]; b = P[min(j + 1, m - 1) * n + i] - P[max(j - 1, 0) * n + i]; q = a.cross(b); N.append(q.normalized() if q.length > 1e-9 else Vector((0, 0, 1)))
        q = len(P); vs = P + [p - nn * (thick or .001) for p, nn in zip(P, N)]; f1 = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(m - 1) for i in range(n - 1)]
        f2 = [tuple(q + i for i in reversed(f)) for f in f1]
        rim = [i for i in range(n)] + [j * n + n - 1 for j in range(1, m)] + [(m - 1) * n + i for i in range(n - 2, -1, -1)] + [j * n for j in range(m - 2, 0, -1)]
        f3 = [(rim[i], q + rim[i], q + rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)]) for i in range(len(rim))] if thick else []
        for fs, c in ((f1 + f3, col), (f2, col2 if col2 is not None else col)):
            me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); bm.to_mesh(me); bm.free()
            self.obj(me, c, k, True); me.set_sharp_from_angle(angle=angle)

    def band(self, prof, col, k, seg=20, mat=None, a0=0, a1=2 * PI):
        """(radius, along) points turned round the axis without caps; a0..a1 = only a part of the turn."""
        seg = max(5, round(seg * self.Q)); full = abs(a1 - a0 - 2 * PI) < 1e-6; n = seg if full else seg + 1; m = len(prof); vs = []; fs = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg; vs += [(math.cos(a) * r, math.sin(a) * r, z) for r, z in prof]
        for i in range(seg):
            for j in range(m - 1): a, b = i * m + j, ((i + 1) % n) * m + j; fs.append((a, b, b + 1, a + 1))
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); o = self.obj(me, col, k, True, 0, mat); me.set_sharp_from_angle(angle=.8); return o

    def ball(self, x, y, z, rx, ry, rz, col, k, seg=12, rings=7, rot=None):
        m = T((x, y, z)) @ (rot or Matrix()) @ Matrix.Diagonal((rx, ry, rz, 1)); rings = max(3, round(rings * self.Q))
        return self.lathe([(max(1e-5, math.sin(PI * i / rings)), -math.cos(PI * i / rings)) for i in range(rings + 1)], col, k, seg, m)

    def pill(self, x, y, z, rx, ry, rz, col, k, e=.5, seg=16, rings=8, rot=None, e2=None):
        """A box with very round edges (superellipsoid): e .2 = nearly a box, 1 = a ball."""
        seg, rings = max(12 if seg > 12 else 8, round(seg * self.Q / 4) * 4), max(3, round(rings * self.Q)); s = lambda v, p: math.copysign(abs(v) ** p, v); e2 = e if e2 is None else e2; m = T((x, y, z)) @ (rot or Matrix()); R = []
        for j in range(rings + 1):
            t = -PI / 2 + PI * j / rings; c, h = max(1e-4, abs(math.cos(t)) ** e2), s(math.sin(t), e2)
            R.append([m @ Vector((s(math.cos(a), e) * c * rx, s(math.sin(a), e) * c * ry, h * rz)) for a in [(i + .5) / seg * 2 * PI for i in range(seg)]])
        return self.loft(R, col, k, False)

    def rod(self, a, b, r, col, k, seg=6): return self.tube([a, b], r, col, k, seg)
    def cyl(self, x, y, z, r, h, col, k, seg=10, r2=None, rot=None): return self.lathe([(1e-5, 0), (r, 0), (r if r2 is None else r2, h), (1e-5, h)], col, k, seg, T((x, y, z)) @ (rot or Matrix()))

    def flat(self, pts, m, col, k, t=.004):
        """An outline (x, z points) lying on a plane that faces +y, t thick."""
        n = len(pts); vs = [(x, t, z) for x, z in pts] + [(x, 0, z) for x, z in pts]; fs = [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); a = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
        if a > 0: me.flip_normals()
        return self.obj(me, col, k, False, 0, m)

    def disc(self, m, r, col, k, seg=12, t=.004, rz=None): return self.flat([(math.cos(i / seg * 2 * PI) * r, math.sin(i / seg * 2 * PI) * (rz or r)) for i in range(seg)], m, col, k, t)

    def text(self, s, size, m, col, k, depth=.004, res=1):
        cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = cu.align_y = "CENTER"; cu.resolution_u = res; cu.offset = size * .025
        o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        return self.obj(me, col, k, False, 0, m @ Rot(PI, 4, "Z") @ Rot(PI / 2, 4, "X"))   # reads from +y

    def join(self):
        fns = [(o, c) for o, c, k in self.parts if callable(c)]; self.parts = [(o, (1, 1, 1) if callable(c) else c, k) for o, c, k in self.parts]
        spans, at = [], 0   # base join keeps the parts' order only for the first object: colour functions are written per object before it
        for o, c, k in self.parts:
            f = next((q for p, q in fns if p is o), None); o["n"] = 1; spans.append(f)
        for (o, c, k), f in zip(self.parts, spans):
            bpy.context.view_layer.objects.active = o
            for m in list(o.modifiers):
                with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=m.name)
            me = o.data; a = me.attributes.new("_COL", "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", [q for v in me.vertices for q in f(v.co)] if f else list(c) * len(me.vertices))
            b = me.attributes.new("_MK", "FLOAT", "POINT"); b.data.foreach_set("value", [float(k)] * len(me.vertices))
        bpy.ops.object.select_all(action="DESELECT")
        for o, _, _ in self.parts: o.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0][0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = self.name; return o


# ------------------------------------------------------------------ parts of rides
def tyre(p, R, r, w, side=None, seg=28, rim=CHROME):
    """A tyre round x: R outside, r inside, w half width; side = the colour of a painted sidewall."""
    m = (R + r) / 2; p.band([(r, -w * .6), (m, -w), (R - w * .45, -w * .86), (R, -w * .3), (R, w * .3), (R - w * .45, w * .86), (m, w), (r, w * .6)], RUB, PLASTIC, seg, TURN)
    if side is not None:
        for s in (-1, 1): q = [(r + (m - r) * .25, s * w * .8), (r + (m - r) * .5, s * w * .93), (m, s * (w + .0025)), (m + (R - m) * .42, s * w * .985)]; p.band(q[::-1] if s > 0 else q, side, PLASTIC, seg, TURN)
    p.band([(r, w * .6), (r - .018, w * .5), (r - .018, -w * .5), (r, -w * .6)], rim, METAL, seg, TURN)


def fender(p, y, z, r, w, a0, a1, col, k, n=12, deep=.02, tk=.004):
    """A mudguard over a wheel at (y, z): angles from +y over the top."""
    g = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n); t = min(1, 4 * min(i, n - i) / n + .55)
        g.append([(x * w * t, y + math.cos(a) * (r - d), z + math.sin(a) * (r - d)) for x, d in ((-1, deep), (-.6, deep * .25), (0, 0), (.6, deep * .25), (1, deep))])
    p.sheet(g[::-1], col, k, tk)


def grip(p, a, b, col, r=.018):
    a, b = Vector(a), Vector(b); p.tube([a.lerp(b, t) for t in (0, .08, .3, .5, .7, .92, 1)], [r * q for q in (.8, 1.15, .95, 1.1, .95, 1.15, .9)], col, PLASTIC, 8)


def bell(p, x, y, z, s=1): p.lathe([(.022 * s, 0), (.024 * s, .008 * s), (.018 * s, .02 * s), (.006 * s, .026 * s), (.006 * s, .031 * s), (1e-5, .033 * s)], 0xe7b93c, METAL, 10, T((x, y, z)))


def bike():
    p = Kit("bike"); bb, s, ht, hb = Vector((0, -.04, .40)), Vector((0, -.18, .85)), Vector((0, .375, .915)), Vector((0, .425, .725)); tb = lambda a, b, r, c=W, k=PAINT: p.rod(a, b, r, c, k, 8)
    tb(bb, s, .0165); tb(bb, hb + Vector((0, -.012, .02)), .0195); tb(s + Vector((0, .015, -.055)), ht + Vector((0, 0, -.04)), .0165); tb(ht, hb, .023)
    for q in (ht, hb): p.lathe([(1e-5, -.008), (.027, -.008), (.027, .008), (1e-5, .008)], CHROME, METAL, 10, T(q))
    p.cyl(-.04, -.04, .40, .026, .08, 0xe6e6e6, PAINT, 10, None, TURN)
    for sx in (-1, 1):
        p.tube([(sx * .022, -.05, .40), (sx * .042, -.2, .38), (sx * .05, -.52, .34)], .0105, W, PAINT, 6); p.tube([(sx * .014, -.18, .82), (sx * .043, -.3, .66), (sx * .05, -.52, .34)], .0095, W, PAINT, 6)
        p.tube([(sx * .02, .43, .715), (sx * .044, .452, .69), (sx * .047, .485, .5), (sx * .047, .52, .34)], [.016, .015, .012, .009], CHROME, METAL, 7)
        for y in (-.52, .52): p.cyl(sx * .045, y, .34, .014, sx * .018, STEEL, METAL, 6, None, TURN)
        # bars swept back, grips, brake levers
        p.tube([(0, .392, 1.0), (sx * .07, .405, 1.012), (sx * .16, .415, 1.022), (sx * .215, .395, 1.022), (sx * .3, .335, 1.014)], .0115, CHROME, METAL, 7); grip(p, (sx * .225, .388, 1.022), (sx * .315, .325, 1.013), LEATHER)
        p.tube([(sx * .185, .42, 1.012), (sx * .22, .435, 1.0), (sx * .29, .385, .992)], .006, CHROME, METAL, 5)
        p.tube([(sx * .185, .425, 1.01), (sx * .13, .47, .98), (sx * .05, .45, .86), (sx * .015, .43, .74)], .0035, DARK, PLASTIC, 4)
    p.lathe([(.02, .67), (.02, .72), (1e-5, .72)], CHROME, METAL, 8, T((0, .43, 0))); p.tube([ht, (0, .37, .985), (0, .39, 1.002)], [.013, .015, .017], CHROME, METAL, 8)
    # saddle on springs
    p.rod(s + Vector((0, .006, -.02)), (0, -.196, .905), .011, CHROME, METAL, 7); sec = [(-.335, .02, .925, .006), (-.32, .068, .935, .02), (-.27, .083, .94, .028), (-.21, .066, .938, .028), (-.14, .032, .936, .026), (-.08, .02, .936, .022), (-.055, .008, .93, .008)]
    p.loft([[(math.cos(a) * w, y, z + (math.sin(a) * h if math.sin(a) > 0 else math.sin(a) * h * .7)) for a in [i / 10 * 2 * PI for i in range(10)]] for y, w, z, h in sec], grad(0x6d3c20, 0xa9683a, .92, .965), CLOTH)
    for sx in (-1, 1):
        q = [(sx * .045 + math.cos(i * 1.57) * .011, -.285 + math.sin(i * 1.57) * .011, .888 + i * .0036) for i in range(11)]; p.tube(q, .0032, CHROME, METAL, 3); p.rod((sx * .045, -.285, .887), (sx * .012, -.2, .893), .0045, CHROME, METAL, 4)
    # mudguards, chain, chain guard, lamp, reflector
    fender(p, -.52, .34, .368, .034, 60, 192, W, PAINT, 12); fender(p, .52, .34, .368, .034, 38, 150, W, PAINT, 11)
    for sx in (-1, 1): p.rod((sx * .032, -.862, .40), (sx * .05, -.52, .34), .0032, CHROME, METAL, 3); p.rod((sx * .032, .79, .565), (sx * .05, .52, .34), .0032, CHROME, METAL, 3)
    p.tube([(.062, -.04, .478), (.062, -.52, .378)], .0055, 0x5d6066, METAL, 4); p.tube([(.062, -.04, .322), (.062, -.52, .302)], .0055, 0x5d6066, METAL, 4); p.lathe([(1e-5, -.004), (.038, -.004), (.038, .004), (1e-5, .004)], STEEL, METAL, 12, T((.062, -.52, .34)) @ TURN)
    p.flat([(-y, z) for y, z in ((.05, .515), (-.02, .53), (-.2, .487), (-.52, .4), (-.56, .375), (-.52, .372), (-.2, .43), (.02, .472))], T((.076, 0, 0)) @ Rot(-PI / 2, 4, "Z"), W, PAINT, .005)
    p.lathe([(1e-5, -.055), (.02, -.05), (.036, -.02), (.041, .01), (.041, .018)], CHROME, METAL, 12, T((0, .5, .785)) @ FWD); p.ball(0, .518, .785, .037, .014, .037, 0xfff3c4, WET, 10, 5); p.rod((0, .44, .74), (0, .47, .775), .007, CHROME, METAL, 5)
    p.disc(T((0, -.888, .42)) @ Rot(PI, 4, "Z") @ Rot(.15, 4, "X"), .025, 0xe0261c, WET, 10, .01); bell(p, -.15, .413, 1.032)
    # the basket: woven, with a baguette, a leek and a daisy going for a ride
    B = lambda t, x, y: (x * (.115 + .03 * t), .585 + y * (.075 + .022 * t), .82 + .15 * t); ring = [(1, -.6), (1, .6), (.7, 1), (-.7, 1), (-1, .6), (-1, -.6), (-.7, -1), (.7, -1)]
    for j, c in enumerate((0xb07a3e, 0xd09a58, 0xb98546, 0xd6a263)): p.loft([[B(t, x, y) for x, y in ring] for t in (j / 4, j / 4 + .125, j / 4 + .25)], c, WOOD, False)
    p.loft([[B(t, x * .93, y * .93) for x, y in reversed(ring)] for t in (1, .1)], 0x7b5228, WOOD, False); p.flat([(B(.08, x, y)[0], -B(.08, x, y)[1]) for x, y in ring], T((0, 0, B(.08, 0, 0)[2])) @ Rot(PI / 2, 4, "X"), 0x8f6434, WOOD)
    p.tube([B(1, x, y) for x, y in ring + ring[:1]], .009, 0xe0b173, WOOD, 5); p.rod((0, .43, .89), (0, .5, .87), .008, CHROME, METAL, 5)
    p.tube([(-.06, .6, .86), (-.075, .59, 1.0), (-.095, .575, 1.115), (-.1, .57, 1.145)], [.024, .031, .028, .008], grad(0xc98540, 0xe9b469, .95, 1.12), MATTE, 8)
    for i in range(3): p.rod((-.1 - i * .001, .605 - i * .003, 1.0 + i * .04), (-.062, .617 - i * .005, 1.015 + i * .04), .0045, 0xf3d79c, MATTE, 3)
    p.ball(.05, .6, .955, .055, .05, .045, 0xe5452f, WET, 9, 6); p.ball(.0, .625, .95, .045, .04, .04, 0xf2a531, MATTE, 8, 5); p.rod((.085, .57, .95), (.1, .555, 1.08), .004, 0x4f8c37, LEAF, 4)
    for i in range(6): a = i / 6 * 2 * PI; p.ball(.1 + math.cos(a) * .021, .56, 1.085 + math.sin(a) * .021, .012, .005, .012, 0xfdfbf2, MATTE, 5, 3)
    p.ball(.1, .565, 1.085, .012, .008, .012, 0xf2b322, MATTE, 6, 4); return p


def bike_wheel():
    p = Kit("bike_wheel"); tyre(p, .34, .302, .021, 0xd8b98a, 30); p.lathe([(1e-5, -.034), (.019, -.034), (.019, -.026), (.011, -.02), (.011, .02), (.019, .026), (.019, .034), (1e-5, .034)], CHROME, METAL, 8, TURN)
    for i in range(16):
        a = i / 16 * 2 * PI; b = a + (.35 if i % 4 < 2 else -.35); s = (i % 2 * 2 - 1) * .028; m = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        p.rod((s, math.cos(b) * .017, math.sin(b) * .017), (0, math.cos(a) * .288, math.sin(a) * .288), .0021, 0xc9ced4, METAL, 3)
    p.ball(.013, 0, .16, .008, .03, .02, 0xff8a1a, WET, 6, 4); p.ball(-.013, 0, -.16, .008, .03, .02, 0xff8a1a, WET, 6, 4); return p


def bike_crank():
    p = Kit("bike_crank"); n = 16; p.band([(.083, -.004), (.083, .004)], STEEL, METAL, n * 2, T((.062, 0, 0)) @ TURN); m = T((.062, 0, 0)) @ TURN
    p.band([(.083, .004), (.066, .004), (.066, -.004), (.083, -.004)], CHROME, METAL, n * 2, m); p.lathe([(1e-5, -.006), (.026, -.006), (.026, .008), (1e-5, .01)], CHROME, METAL, 10, m)
    for i in range(5): a = i / 5 * 2 * PI + .3; p.rod((.062, math.cos(a) * .02, math.sin(a) * .02), (.062, math.cos(a) * .072, math.sin(a) * .072), .006, CHROME, METAL, 4)
    for s in (-1, 1):   # left (-x) up, right (+x) down; round pedals, so they never look tipped
        p.rod((s * .045, 0, 0), (s * .082, 0, 0), .014, STEEL, METAL, 7); p.tube([(s * .082, 0, 0), (s * .086, 0, -s * .08), (s * .088, 0, -s * .155)], [.015, .0115, .013], CHROME, METAL, 6); p.rod((s * .085, 0, -s * .155), (s * .19, 0, -s * .155), .008, STEEL, METAL, 6)
        p.pill(s * .142, 0, -s * .155, .043, .036, .017, 0x34363c, PLASTIC, .45, 12, 5)
        for q in (-1, 1): p.ball(s * .142, q * .037, -s * .155, .022, .004, .009, 0xffa628, WET, 6, 3)
    return p


def scoot():
    p = Kit("scoot"); R = lambda y, w, z0, z1: [(w, y, z0 + .008), (w, y, z1 - .008), (w * .86, y, z1), (-w * .86, y, z1), (-w, y, z1 - .008), (-w, y, z0 + .008), (-w * .8, y, z0), (w * .8, y, z0)]
    p.loft([R(-.335, .035, .085, .108), R(-.31, .058, .082, .112), R(-.26, .07, .08, .118), R(.18, .07, .08, .118), R(.25, .056, .085, .122), R(.30, .03, .10, .135)], W, PAINT)
    p.sheet([[(x * w, y, .1195) for x in (-1, 0, 1)] for y, w in ((-.25, .055), (-.2, .06), (.15, .06), (.2, .05))], 0x2b2d33, MATTE, .002)
    st = [(0, .05), (.012, .016), (.05, .016), (.02, -.006), (.032, -.045), (0, -.022), (-.032, -.045), (-.02, -.006), (-.05, .016), (-.012, .016)]; p.flat([(x * .9, z * .9) for x, z in st], T((0, .1, .1198)) @ Rot(PI / 2, 4, "X") @ Rot(PI, 4, "Y"), 0xffd23f, PLASTIC, .001)
    for i in range(3): p.box(.1, .012, .002, 0, -.16 - i * .03, .1208, (0xffd23f, 0xff8a3d, 0xff5c8a)[i], PLASTIC, 0)
    p.pill(0, .30, .135, .032, .045, .036, 0xdcdcdc, PAINT, .6, 10, 6); p.cyl(-.045, .30, .15, .012, .09, STEEL, METAL, 8, None, TURN); p.tube([(.045, .3, .15), (.06, .29, .165), (.062, .26, .17)], .006, 0xff5a3c, PLASTIC, 5)
    p.tube([(0, .357, .185), (0, .377, .5), (0, .398, .86)], .0215, CHROME, METAL, 10); p.tube([(0, .398, .84), (0, .42, 1.05)], .0165, CHROME, METAL, 9); p.pill(0, .398, .845, .03, .032, .028, W, PAINT, .7, 10, 5); p.tube([(.028, .4, .845), (.05, .39, .85), (.055, .36, .855)], .006, DARK, PLASTIC, 5)
    for s in (-1, 1):
        p.tube([(s * .012, .357, .19), (s * .036, .375, .165), (s * .036, .4, .08)], [.013, .011, .01], W, PAINT, 6); p.box(.012, .13, .022, s * .032, -.335, .088, W, PAINT, .004)
        p.tube([(0, .42, 1.05), (s * .1, .421, 1.053), (s * .26, .405, 1.05)], .0125, CHROME, METAL, 7); grip(p, (s * .165, .417, 1.052), (s * .272, .403, 1.05), 0xff5c8a, .0195)
        for i, c in enumerate((0xffd23f, 0x38bdf8, 0xf4f1ea, 0x35c26a, 0xff8a3d)):   # streamers in the ends of the grips
            a = i / 5 * 2 * PI; q = Vector((math.cos(a) * .016, math.sin(a) * .016)); p.tube([(s * .272, .403, 1.05), (s * .3, .395 + q.x, 1.045 + q.y), (s * .315, .37 + q.x * 2, .99 + q.y * 2), (s * .318, .35 + q.x * 3, .915 + q.y * 2)], [.005, .0055, .005, .003], c, PLASTIC, 3)
    fender(p, -.36, .08, .098, .03, 75, 178, 0xb9bec5, METAL, 7, .012); bell(p, -.09, .421, 1.066, 1.1)
    p.pill(.0, .425, .74, .055, .012, .04, 0xffd23f, PLASTIC, .5, 10, 5); p.disc(T((-.02, .436, .75)), .008, DARK, PLASTIC, 6, .003); p.disc(T((.02, .436, .75)), .008, DARK, PLASTIC, 6, .003); p.tube([(-.025, .438, .73), (0, .44, .719), (.025, .438, .73)], .003, DARK, PLASTIC, 4)   # a smiling plate
    return p


def scoot_wheel():
    p = Kit("scoot_wheel"); p.band([(.05, -.016), (.066, -.024), (.08, -.012), (.08, .012), (.066, .024), (.05, .016)], 0x2b2d33, PLASTIC, 20, TURN); p.band([(.05, .016), (.046, .018), (.046, -.018), (.05, -.016)], 0xffd23f, PLASTIC, 20, TURN)
    p.lathe([(1e-5, -.026), (.016, -.026), (.016, .026), (1e-5, .026)], STEEL, METAL, 8, TURN)
    for i in range(5): a = i / 5 * 2 * PI; p.rod((0, math.cos(a) * .012, math.sin(a) * .012), (0, math.cos(a) * .048, math.sin(a) * .048), .007, 0xffd23f, PLASTIC, 4)
    return p


def board():
    p = Kit("board"); N, M = 20, 6
    def pt(j, i, dz=0, e=1):
        t = -1 + 2 * j / N; t = math.copysign(1 - (1 - abs(t)) ** 1.35, t); y = t * .48; w = .122 * max(.02, 1 - abs(t) ** 7) ** .5 * e; x = (-1 + 2 * i / M) * w; k = max(0, abs(y) - .32); return (x, y * e if e < 1 else y, .118 + k * k * 2.6 + .05 * x * x * 12 * (1 if abs(y) < .36 else .5) + dz)
    g = lambda dz, e=1: [[pt(j, i, dz, e) for i in range(M + 1)] for j in range(N + 1)]
    top, bot = g(.0145), g(0); p.sheet(top, grad(0x2a2c33, 0x3a3d47, -.4, .4, 1), MATTE, .003)
    rim = lambda q: [q[0][i] for i in range(M + 1)] + [q[j][M] for j in range(1, N + 1)] + [q[N][i] for i in range(M - 1, -1, -1)] + [q[j][0] for j in range(N - 1, 0, -1)]
    a, b = rim(bot), rim(g(.012))
    for z0, z1, c, k in ((0, .33, 0xe8c48e, WOOD), (.33, .66, W, PAINT), (.66, 1.0, 0xd9ae74, WOOD)): p.loft([[Vector(u).lerp(Vector(v), z) for u, v in zip(a, b)] for z in (z0, z1)], c, k, False)
    p.sheet([r[::-1] for r in bot], W, PAINT, .002)
    # on the grip tape: a big bolt and "OOPS"
    up = lambda y, z=.1335: T((0, y, z)) @ Rot(PI / 2, 4, "X") @ Rot(PI, 4, "Y"); bolt = [(-.02, .1), (.05, .1), (.02, .025), (.06, .025), (-.035, -.12), (-.008, -.02), (-.05, -.02)]
    p.flat([(x * 1.2, z * 1.1) for x, z in bolt], up(-.02), 0xffd23f, PLASTIC, .0012); p.flat([(x * .8, z * .8 + .002) for x, z in bolt], up(-.02, .1346), W, PAINT, .0012)
    for y in (.17, .19, -.19, -.21): p.box(.17, .009, .0016, 0, y, .1345, W, PAINT, 0)
    # underneath: a cat face for the moment you fall off
    dn = lambda x, y, z=.1165: T((x, y, z)) @ Rot(-PI / 2, 4, "X"); p.disc(dn(0, 0), .085, 0xfff1d0, PLASTIC, 16, .001); p.flat([(-.08, .03), (-.075, .11), (-.03, .075)], dn(0, 0), 0xfff1d0, PLASTIC, .001); p.flat([(.08, .03), (.075, .11), (.03, .075)], dn(0, 0), 0xfff1d0, PLASTIC, .001)
    for s in (-1, 1): p.disc(dn(s * .03, .012 * 0, .1155) @ T((0, 0, .015)), .012, DARK, PLASTIC, 8, .001, .018)
    p.flat([(-.01, 0), (.01, 0), (0, -.012)], dn(0, 0, .1155), 0xff7a9c, PLASTIC, .001)
    for y in (-.28, .28):   # trucks and wheels
        s = 1 if y > 0 else -1; p.box(.062, .085, .012, 0, y, .108, STEEL, METAL, .003); p.lathe([(.017, .068), (.021, .078), (.017, .088), (.021, .098), (.016, .104)], 0xff5a3c, PLASTIC, 8, T((0, y - s * .012, 0)))
        p.tube([(-.075, y, .042), (-.045, y, .05), (-.02, y - s * .006, .068), (.02, y - s * .006, .068), (.045, y, .05), (.075, y, .042)], [.009, .012, .016, .016, .012, .009], 0xb9bfc6, METAL, 7); p.rod((-.118, y, .04), (.118, y, .04), .0045, CHROME, METAL, 5)
        for q in (-1, 1):
            m = T((q * .09, y, .038)) @ TURN; p.lathe([(1e-5, -.02), (.024, -.022), (.034, -.016), (.0365, 0), (.034, .016), (.024, .022), (1e-5, .02)], 0xfff0cf, PLASTIC, 14, m); p.lathe([(1e-5, -.0235), (.016, -.0235), (.016, .0235), (1e-5, .0235)], 0x38bdf8, PLASTIC, 9, m)
        for x in (-.018, .018):
            for q in (-.03, .03): p.disc(up(y + q, .1335) @ T((x, 0, 0)), .004, CHROME, METAL, 5, .0012)
    return p


def moped():
    p = Kit("moped"); n = 14; sc = lambda y, w, z0, z1, e=.62: [(math.copysign(abs(math.cos(a)) ** e, math.cos(a)) * w, y, (z0 + z1) / 2 + math.copysign(abs(math.sin(a)) ** e, math.sin(a)) * (z1 - z0) / 2) for a in [i / n * 2 * PI for i in range(n)]]
    L = lambda s, *a, **k: p.loft([sc(*q) for q in s], *a, **k)
    L([(-.835, .03, .52, .60), (-.82, .085, .46, .655), (-.74, .15, .40, .70), (-.6, .175, .36, .735), (-.38, .18, .335, .75), (-.18, .165, .31, .745), (-.05, .14, .285, .72), (.0, .11, .28, .69)], grad(0xd2d2d2, 0xffffff, .34, .62), PAINT)
    for s in (-1, 1):   # the round cowls with a chrome strip and vents
        q = [(-.83, .015), (-.8, .055), (-.7, .085), (-.55, .1), (-.4, .095), (-.27, .065), (-.2, .015)]
        p.loft([[(s * (.115 + max(0, math.cos(a)) * w + min(0, math.cos(a)) * .01), y, .52 + math.sin(a) * w * 1.62) for a in [i / 12 * 2 * PI for i in range(12)]] for y, w in q], grad(0xe0e0e0, 0xffffff, .42, .6), PAINT)
        p.tube([(s * .172, -.79, .53), (s * .2, -.7, .545), (s * .216, -.55, .555), (s * .212, -.4, .56), (s * .182, -.27, .56)], .0075, CHROME, METAL, 5)
        for i in range(3): p.box(.012, .02, .075, s * .211, -.45 - i * .042, .475, DARK, PLASTIC, 0, Rot(.35, 4, "X"))
    # seat for two, stitched
    ss = [(-.67, .075, .765, .80), (-.655, .125, .745, .835), (-.58, .15, .735, .86), (-.44, .15, .735, .85), (-.34, .148, .735, .826), (-.2, .142, .735, .815), (-.07, .12, .725, .81), (.0, .085, .715, .795), (.02, .04, .72, .765)]
    L(ss, grad(0x7a452a, 0xa8653c, .74, .84), CLOTH); L([(y, w + .006, z0 - .012, z0 + .012) for y, w, z0, z1 in ss], 0xf3e6cc, PLASTIC, cap=True)
    for y, w, z in ((-.5, .13, .857), (-.4, .13, .842), (-.27, .125, .821), (-.15, .115, .816)): p.tube([(-w, y, z - .016), (-w * .6, y, z), (0, y, z + .003), (w * .6, y, z), (w, y, z - .016)], .0045, 0xf3e6cc, CLOTH, 4)
    # floor with rubber ribs, the leg shield
    L([(-.04, .15, .275, .325, .3), (.1, .2, .275, .32, .3), (.34, .205, .275, .32, .3), (.46, .17, .28, .345, .3)], W, PAINT)
    for i in range(6): p.box(.012, .36, .01, -.13 + i * .052, .16, .324, 0x33353b, PLASTIC, 0)
    g = []
    for z, w, y in ((.29, .17, .47), (.36, .205, .488), (.48, .222, .492), (.62, .226, .484), (.76, .22, .472), (.87, .195, .458), (.95, .14, .446), (.985, .07, .44)): g.append([(x * w, y - abs(x) ** 2.4 * .1, z) for x in (-1, -.75, -.4, 0, .4, .75, 1)])
    p.sheet(g[::-1], W, PAINT, .014, 1.2, 0xf1ead9); p.tube([r[0] for r in g] + [r[-1] for r in g[::-1]], .0085, CHROME, METAL, 5)
    p.loft([sc(.50, .055, .33, .93), sc(.53, .045, .34, .92), sc(.545, .012, .37, .9)], W, PAINT); p.pill(0, .425, .63, .13, .05, .09, 0xf1ead9, PLASTIC, .4, 14, 6); p.box(.18, .012, .012, 0, .374, .66, CHROME, METAL, .004); p.ball(0, .372, .635, .013, .01, .013, CHROME, METAL, 8, 4)   # horn cover, glove box
    p.flat([(-.03, .02), (-.02, .035), (0, .026), (.02, .035), (.03, .02), (.0, -.03)], T((0, .551, .8)), 0xe7b93c, METAL, .005)
    # front end: fork, mudguard
    p.tube([(0, .47, .9), (0, .53, .55)], .022, STEEL, METAL, 8); p.tube([(.075, .545, .5), (.082, .59, .37), (.082, .62, .25)], [.02, .017, .015], STEEL, METAL, 7); p.cyl(-.06, .62, .25, .02, .15, STEEL, METAL, 8, None, TURN)
    g = []
    for i in range(11):
        a = math.radians(8 + 158 * i / 10); t = math.sin(PI * (i + .9) / 11.8) ** .45; g.append([(x * .1 * t, .62 + math.cos(a) * (.285 - d), .25 + math.sin(a) * (.285 - d)) for x, d in ((-1, .11), (-1, .055), (-.78, .015), (0, 0), (.78, .015), (1, .055), (1, .11))])
    p.sheet(g[::-1], W, PAINT, .006, 1.0, 0x33353b); p.tube([(0, .62 + math.cos(math.radians(a)) * .292, .25 + math.sin(math.radians(a)) * .292) for a in (22, 45, 70, 95)], .006, CHROME, METAL, 5)
    # handlebar head: lamp, speedometer, grips, levers, mirrors, indicators
    p.pill(0, .445, 1.075, .115, .085, .07, W, PAINT, .75, 14, 8); p.tube([(0, .45, .93), (0, .445, 1.03)], [.05, .055], W, PAINT, 10)
    m = T((0, .505, 1.085)) @ FWD; p.lathe([(.058, -.02), (.066, .015), (.066, .03), (.056, .034), (.054, .026)], CHROME, METAL, 16, m); p.ball(0, .533, 1.085, .054, .016, .054, 0xfff4c8, WET, 14, 5); m = T((0, .4, 1.135)) @ Rot(.65, 4, "X"); p.lathe([(.04, -.01), (.042, .008), (.036, .012), (1e-5, .012)], CHROME, METAL, 12, m); p.lathe([(.034, .0125), (1e-5, .0135)], 0xf6f1e2, PLASTIC, 12, m); p.rod(m @ Vector((0, 0, .015)), m @ Vector((.018, .018, .015)), .0025, 0xe0261c, PLASTIC, 3)
    for s in (-1, 1):
        p.tube([(s * .09, .445, 1.08), (s * .18, .43, 1.09), (s * .325, .385, 1.088)], [.026, .019, .015], W, PAINT, 8); grip(p, (s * .215, .421, 1.09), (s * .335, .382, 1.088), 0x33353b, .0205); p.tube([(s * .19, .455, 1.088), (s * .23, .465, 1.08), (s * .32, .432, 1.074)], .0065, CHROME, METAL, 5)
        p.tube([(s * .15, .44, 1.105), (s * .185, .425, 1.2), (s * .215, .415, 1.255)], .006, CHROME, METAL, 5); mm = T((s * .23, .41, 1.29)) @ Rot(PI, 4, "Z") @ FWD; p.lathe([(1e-5, -.018), (.035, -.012), (.047, .0), (.044, .004)], CHROME, METAL, 14, mm); p.lathe([(.042, .003), (1e-5, .0045)], 0x9fc4dc, GLASS, 14, mm)
        p.ball(s * .135, .495, 1.02, .02, .022, .02, 0xff9b28, WET, 8, 5); p.ball(s * .115, -.80, .60, .018, .026, .02, 0xff9b28, WET, 8, 5)
    # the back: lamp, plate, rack with a lunch box, exhaust, stand
    p.pill(0, -.838, .60, .038, .02, .028, 0xe0261c, WET, .6, 10, 5); p.box(.13, .008, .085, 0, -.846, .505, 0xf6f1e2, PLASTIC, .004, Rot(-.1, 4, "X")); p.text("MEOW", .042, T((0, -.852, .505)) @ Rot(-.1, 4, "X") @ Rot(PI, 4, "Z"), 0x2b4d8c, PLASTIC, .001)
    for s in (-1, 1): p.tube([(s * .08, -.62, .80), (s * .085, -.74, .85), (s * .085, -.92, .852), (0, -.94, .852)], .0075, CHROME, METAL, 5); p.rod((s * .085, -.86, .85), (s * .06, -.80, .66), .006, CHROME, METAL, 4)
    p.pill(0, -.825, .925, .115, .085, .068, 0xf6d04a, PLASTIC, .3, 16, 8); p.pill(0, -.825, .945, .118, .088, .008, 0xe8453c, PLASTIC, .3, 16, 4); p.tube([(-.035, -.825, .99), (-.03, -.825, 1.015), (.03, -.825, 1.015), (.035, -.825, .99)], .007, 0xe8453c, PLASTIC, 5)
    q = T((0, -.909, .915)) @ Rot(PI, 4, "Z"); p.disc(q, .034, 0xfdfbf2, PLASTIC, 12, .003)
    for s in (-1, 1): p.disc(q @ T((s * .012, .002, .008)), .005, DARK, PLASTIC, 6, .002)
    p.tube([q @ Vector((x, .004, z)) for x, z in ((-.016, -.006), (0, -.015), (.016, -.006))], .003, DARK, PLASTIC, 4)
    p.tube([(.09, -.18, .29), (.13, -.3, .2), (.145, -.42, .185), (.15, -.72, .215), (.15, -.78, .222)], [.014, .016, .036, .038, .02], CHROME, METAL, 9); p.pill(-.03, -.3, .29, .11, .12, .07, 0x5b6068, METAL, .6, 10, 6); p.tube([(-.07, -.12, .28), (-.15, -.2, .1), (-.19, -.22, .035)], .01, STEEL, METAL, 5); p.cyl(-.085, -.55, .25, .02, .17, STEEL, METAL, 8, None, TURN)
    return p


def moped_wheel():
    p = Kit("moped_wheel"); tyre(p, .25, .158, .055, 0xf4efe2, 26, CHROME)
    for s in (-1, 1): q = [(.142, s * .03), (.12, s * .012), (.07, s * .03), (.045, s * .034), (.04, s * .05), (1e-5, s * .052)]; p.lathe(q, W, PAINT, 18, TURN)
    for s in (-1, 1):
        for i in range(6): a = i / 6 * 2 * PI; p.lathe([(.013, 0), (1e-5, .001)], DARK, PLASTIC, 6, T((s * .024, math.cos(a) * .098, math.sin(a) * .098)) @ (TURN if s > 0 else TURN @ Rot(PI, 4, "X")))
    return p


DETAIL = dict(board=.7, scoot=.75, scoot_wheel=.8, bike=.66, bike_wheel=.72, bike_crank=.6, moped=.62, moped_wheel=.62, duck=.8, mattress=.55, sofa=.6, xmas=.75, canoe=.6, suitcases=.55, taxi=.8, police=.7, truck=.65, bus=.7)
def made(f): Kit.Q = DETAIL.get(f.__name__, 1); return f()


RIDES = (board, scoot, scoot_wheel, bike, bike_wheel, bike_crank, moped, moped_wheel)


# ------------------------------------------------------------------ what sits on cars
def bars(p, w=.58):
    """Two roof bars with feet; z = 0 is 6 cm over the roof."""
    for y in (-.3, .3):
        p.pill(0, y, -.005, w + .05, .024, .016, 0x3a3d44, METAL, .4, 10, 4)
        for s in (-1, 1): p.pill(s * w, y, -.045, .035, .04, .035, DARK, PLASTIC, .5, 8, 5)


def strap(p, y, pts, col=0xe8453c):
    """A flat strap over a load: (x, z) points from one bar end to the other."""
    pts = [Vector((x, y, z)) for x, z in pts]; g = [[v + Vector((0, d, 0)) for d in (-.022, .022)] for v in pts]; p.sheet(g, col, CLOTH, .008, 2)
    v = pts[1].lerp(pts[2], .5); p.box(.03, .06, .07, *v, CHROME, METAL, .006, Rot(math.atan2(pts[2].x - pts[1].x, pts[2].z - pts[1].z), 4, "Y"))


def oval(y, z, w, h, n=16, e=1): return [(math.copysign(abs(math.cos(a)) ** e, math.cos(a)) * w, y, z + math.copysign(abs(math.sin(a)) ** e, math.sin(a)) * h) for a in [i / n * 2 * PI for i in range(n)]]


def duck():
    p = Kit("load_duck"); bars(p); Y, Y2 = grad(0xf0a81e, 0xffd93b, .05, .5), grad(0xf5b526, 0xffe14d, .4, .9)
    p.loft([oval(*q) for q in ((.70, .42, .05, .05), (.66, .42, .24, .19), (.5, .42, .42, .31), (.2, .42, .53, .38), (-.12, .42, .54, .38), (-.4, .45, .43, .32), (-.6, .56, .27, .22), (-.74, .72, .14, .12), (-.82, .86, .05, .04))], Y, PLASTIC, angle=2)
    p.loft([oval(y, z, w, w * .96, 14) for y, z, w in ((.79, 1.06, .04), (.76, 1.06, .15), (.66, 1.07, .27), (.5, 1.08, .335), (.33, 1.08, .32), (.18, 1.06, .22), (.1, 1.04, .06))], Y2, PLASTIC, angle=2); p.lathe([(.36, .66), (.27, .78), (.26, .9)], Y, PLASTIC, 14, T((0, .4, 0)))
    for z, d, c, up in ((1.0, .03, 0xff8a1f, 1), (.945, .024, 0xe8701a, -1)):   # a bill that smiles
        p.sheet([[(x * w, .70 + y, z + up * d * (1 - x * x) + abs(x) ** 2 * .035 * (y / .3) + t) for x in (-1, -.5, 0, .5, 1)] for y, w, t in ((0, .17, 0), (.12, .185, 0), (.22, .16, .012), (.29, .09, .025))], c, PLASTIC, .02 * up, 2)
    for s in (-1, 1):
        p.ball(s * .155, .755, 1.17, .062, .035, .08, 0xfdfdfb, WET, 10, 6, Rot(-s * .35, 4, "Z")); p.ball(s * .15, .78, 1.165, .04, .025, .056, 0x17151d, WET, 8, 5, Rot(-s * .35, 4, "Z")); p.ball(s * .138, .803, 1.19, .013, .01, .017, 0xffffff, WET, 5, 4); p.ball(s * .25, .67, 1.02, .05, .03, .035, 0xff9d6b, PLASTIC, 8, 4, Rot(-s * .7, 4, "Z"))
        p.loft([[(s * (.46 + .1 * math.sin(a) * h + b), y, .47 + z + math.cos(a) * h * 1.0) for a in [i / 8 * 2 * PI for i in range(8)]] for y, h, z, b in ((.3, .03, 0, .02), (.22, .16, 0, .04), (0, .21, .02, .05), (-.25, .16, .06, .01), (-.42, .08, .13, -.06), (-.52, .02, .19, -.12))], Y2, PLASTIC, angle=2)
    # a sailor's hat, worn at an angle
    m = Kit("x", T((-.05, .44, 1.375)) @ Rot(.22, 4, "Y") @ Rot(.12, 4, "X")); m.lathe([(.19, -.02), (.255, .03), (.27, .10), (.25, .105), (.2, .06)], 0xfafafa, CLOTH, 16); m.lathe([(.2, .05), (.17, .13), (.09, .17), (1e-5, .18)], 0xf0f2f6, CLOTH, 14); m.band([(.262, .055), (.274, .085)], 0x2b5fb0, CLOTH, 16); p.parts += m.parts
    strap(p, -.12, [(-.6, .0), (-.6, .28), (-.555, .45), (-.42, .69), (-.2, .795), (0, .81), (.2, .795), (.42, .69), (.555, .45), (.6, .28), (.6, 0)]); return p


def teddy(p, x, y, z, s, m=None, c=0xb87a45):
    was, Kit.Q = Kit.Q, .8; q = Kit("x", (T((x, y, z)) @ (m or Matrix()) @ Matrix.Scale(s, 4))); L = mix(c, 0xfff0d8, .5); q.ball(0, 0, .16, .15, .13, .17, c, CLOTH, 10, 6); q.ball(0, .055, .15, .1, .09, .12, L, CLOTH, 8, 5); q.ball(0, .02, .42, .145, .13, .13, c, CLOTH, 10, 6); q.ball(0, .13, .385, .065, .05, .05, L, CLOTH, 8, 5); q.ball(0, .18, .4, .022, .015, .017, 0x2a1a14, WET, 6, 4)
    for s_ in (-1, 1): q.ball(s_ * .11, 0, .53, .05, .035, .05, c, CLOTH, 7, 5); q.ball(s_ * .055, .135, .45, .015, .012, .02, 0x17151d, WET, 5, 4); q.ball(s_ * .16, .06, .22, .05, .1, .05, c, CLOTH, 7, 5, Rot(-.5, 4, "X")); q.ball(s_ * .1, .15, .05, .06, .12, .06, c, CLOTH, 7, 5); q.ball(s_ * .1, .265, .06, .042, .01, .045, L, CLOTH, 7, 4)
    p.parts += q.parts; Kit.Q = was


def mattress():
    p = Kit("load_mattress"); bars(p); nx, ny = 9, 11; hx, hy = .74, 1.0
    def P(i, j, top):   # quilted: a dimple in the middle of every second cell, corners round, both ends hanging
        x, y = -1 + 2 * i / nx, -1 + 2 * j / ny; c = 1 - max(0, abs(x) + abs(y) - 1.72) * .5; f = .5 + .5 * math.cos(x * PI * 3) * math.cos(y * PI * 3.5); d = -.13 * max(0, abs(y) - .45) ** 1.6 * 2
        e = max(abs(x), abs(y)) > .999; return (x * hx * c, y * hy * c, .13 + d + ((.105 if e else .115 + .035 * f) if top else -.1))
    top = [[P(i, j, True) for i in range(nx + 1)] for j in range(ny + 1)]; bot = [[P(i, j, False) for i in range(0, nx + 1, 3)] for j in range(0, ny + 1, 2)]
    dim = lambda v: mix(0xdfe9f3, 0xffffff, max(0, min(1, (v[2] + .13 * max(0, abs(v[1]) - .45) ** 1.6 * 2 - .245) / .03))); p.sheet(top, dim, CLOTH, .004, 2); p.sheet([r[::-1] for r in bot], 0xcfd6de, CLOTH, .004, 2)
    rim = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(i, ny) for i in range(nx, 0, -1)] + [(0, j) for j in range(ny, 0, -1)]; a = [Vector(P(i, j, True)) for i, j in rim]; b = [Vector(P(i, j, False)) for i, j in rim]
    out = lambda v, t: Vector((v.x * (1 + .025 * t), v.y * (1 + .02 * t), v.z))
    for t0, t1, c in ((0, .2, 0xf4efe4), (.2, .5, 0x7fa8d6), (.5, .8, 0x7fa8d6), (.8, 1, 0xf4efe4)): p.loft([[out(u.lerp(v, t), math.sin(PI * t)) for u, v in zip(a, b)] for t in (t0, t1)], c, CLOTH, False, angle=2)
    for r in (a, b): p.tube(r + r[:1], .013, 0x4f7fb8, CLOTH, 4)
    p.pill(-.3, .62, .3, .3, .19, .075, 0xffe3ec, CLOTH, .7, 14, 6, Rot(.2, 4, "Z") @ Rot(-.12, 4, "X")); teddy(p, .25, -.05, .30, 1.0, Rot(-.9, 4, "Z") @ Rot(.2, 4, "X")); p.flat([(-.05, .07), (.05, .07), (.05, -.05), (0, -.085), (-.05, -.05)], T((.5, 1.02, .12)), 0xffd23f, PLASTIC, .004)
    for y in (-.42, .44): strap(p, y, [(-.61, 0), (-.775, .02), (-.778, .22), (-.7, .3), (-.3, .29), (.3, .29), (.7, .3), (.778, .22), (.775, .02), (.61, 0)])
    return p


def sofa():
    p = Kit("load_sofa"); bars(p); C, C2 = grad(0x5c369c, 0x8a5fd6, .05, .75), grad(0x7244bb, 0x9a70e4, .3, .5); p.pill(0, 0, .16, .82, .4, .1, C, CLOTH, .25, 20, 6)
    for s in (-1, 1): p.pill(s * .375, .05, .30, .355, .34, .085, C2, CLOTH, .4, 16, 6); p.pill(s * .375, -.27, .57, .36, .12, .24, C2, CLOTH, .45, 16, 7, Rot(-.16, 4, "X"))
    p.pill(0, -.35, .46, .8, .11, .38, C, CLOTH, .3, 18, 7, Rot(-.12, 4, "X"))
    for s in (-1, 1):   # rolled arms with a button of piping
        p.pill(s * .8, .01, .27, .085, .39, .2, C, CLOTH, .4, 14, 6); m = T((s * .81, -.36, .47)) @ FWD; p.lathe([(1e-5, 0), (.09, 0), (.112, .02), (.115, .1), (.115, .68), (.112, .74), (.09, .765), (1e-5, .77)], C2, CLOTH, 14, m); p.lathe([(.075, .766), (.07, .775), (1e-5, .776)], 0x5c369c, CLOTH, 12, m); p.ball(s * .81, .418, .47, .016, .01, .016, 0xffd23f, METAL, 6, 4)
        for y in (-.32, .32): p.cyl(s * .7, y, .0, .022, .075, 0x6b4327, WOOD, 7, .034)
    for i in range(3):
        for s in (-1, 1): p.ball(s * (.18 + i * .19), -.15 - (i % 2) * .01, .62 + (i % 2) * .07, .013, .01, .013, 0x4d2d86, CLOTH, 5, 3)
    p.pill(.5, .02, .47, .16, .065, .15, 0xffd23f, CLOTH, .6, 12, 6, Rot(.35, 4, "Z") @ Rot(-.45, 4, "X")); p.box(.05, .15, .02, .1, .2, .39, DARK, PLASTIC, .005, Rot(.5, 4, "Z")); p.ball(.1, .24, .402, .008, .008, .004, 0xe0261c, PLASTIC, 5, 3)
    # the cat did not want to get off
    G, g2 = 0xe8913a, 0xfbe3c0; p.ball(-.4, .06, .455, .2, .15, .09, grad(0xf0a24b, 0xd87a26, .4, .53), HAIR, 12, 7); p.ball(-.25, .16, .475, .085, .08, .072, G, HAIR, 10, 6); p.ball(-.235, .235, .455, .034, .025, .025, g2, HAIR, 7, 4); p.ball(-.233, .258, .463, .01, .007, .007, 0xe0607a, WET, 5, 3)
    for s in (-1, 1): p.cyl(-.25 + s * .048, .155, .525, .03, .055, G, HAIR, 4, .004, Rot(s * .25, 4, "Y")); p.tube([(-.25 + s * .055, .232, .49), (-.25 + s * .038, .238, .483), (-.25 + s * .022, .24, .49)], .004, 0x3a2116, HAIR, 3)
    p.tube([(-.58, .03, .43), (-.62, .14, .42), (-.52, .23, .42), (-.38, .235, .42), (-.33, .23, .425)], [.035, .034, .032, .028, .015], G, HAIR, 7)
    for i in range(3): p.tube([(-.35 - i * .065, .06 - .14 * .7, .515 - i * .004), (-.35 - i * .065, .06, .548 - i * .008), (-.35 - i * .065, .06 + .14 * .7, .508 - i * .004)], .009, 0xb85c17, HAIR, 3)
    strap(p, .3, [(-.61, 0), (-.92, .1), (-.935, .45), (-.81, .6), (-.65, .41), (.65, .41), (.81, .6), (.935, .45), (.92, .1), (.61, 0)]); return p


def xmas():
    p = Kit("load_xmas"); bars(p); m = T((0, 1.1, .33)) @ Rot(PI / 2, 4, "X") @ Rot(.0, 4, "X"); rnd = random.Random(4)   # it lies on its side: the trunk to the front, the star hanging out at the back
    q = Kit("x", m); q.cyl(0, 0, -.32, .065, .5, 0x7a5232, BARK, 9, .05); q.lathe([(.066, -.321), (.05, -.324), (1e-5, -.325)], 0xe4bd85, WOOD, 9)
    for j in range(6):   # skirts of branches with ragged ends
        z, r, h = .0 + j * .335, .42 - j * .062, .5; n = 18; R = []
        for t, k in ((0, 1.0), (.25, .82), (.62, .42), (1, .05)): R.append([(math.cos(a) * r * k * (1 + (.17 if i % 2 else -.12) * (1 - t) + (rnd.uniform(-.05, .05) if t == 0 else 0)), math.sin(a) * r * k * (1 + (.17 if i % 2 else -.12) * (1 - t)) * .92, z + h * t - (.07 if i % 2 and t == 0 else 0)) for i, a in enumerate([i / n * 2 * PI + j * .3 for i in range(n)])])
        q.loft([[(0, 0, z + .13)] * n] + R, (lambda z: lambda v: mix(0x7fc65e, 0x1f6238, .1 if ragged(v, z) else .95))(z), LEAF, False, angle=2)
    cols = (0xe8453c, 0xffc93f, 0x3f8fe0, 0xff7fb0, 0xf4f1ea)
    for i in range(16):
        t = (i + .5) / 16; a = i * 2.4; r = .40 * (1 - t) + .05; q.ball(math.cos(a) * r, math.sin(a) * r * .92, .1 + t * 1.75, .04, .04, .04, cols[i % 5], WET, 7, 5)
    st = [((.13 if i % 2 == 0 else .055) * math.sin(i / 10 * 2 * PI), (.13 if i % 2 == 0 else .055) * math.cos(i / 10 * 2 * PI)) for i in range(10)]; q.flat(st, T((0, -.018, 2.27)), 0xffd23f, METAL, .036); p.parts += q.parts
    pts = [(math.cos(a) * r, 1.1 - z, .33 + math.sin(a) * r * .92) for z, r, a in [(.1 + i * .042, (.43 - i * .042 * .21), i * .55) for i in range(44)]]; p.tube(pts, .009, 0xfff3cf, PLASTIC, 3)
    for y, r in ((.5, .335), (-.35, .20)): strap(p, y, [(-.6, 0), (-r * 1.05, .12), (-r * 1.02, .4), (-r * .7, .33 + r * .78), (0, .33 + r * 1.0), (r * .7, .33 + r * .78), (r * 1.02, .4), (r * 1.05, .12), (.6, 0)])
    return p


def rr(v): return math.hypot(v[0], v[2] - .33)
def ragged(v, z): return abs((1.1 - v[1]) - z) < .1 and rr(v) > .1   # the light tips of a skirt


def canoe():
    p = Kit("load_canoe"); bars(p); N, n = 18, 8; hull, inn = [], []
    for j in range(N + 1):
        t = -1 + 2 * j / N; y = t * 2.2; w = .375 * max(.012, 1 - abs(t) ** 2.6) ** .75; sh = .30 + .16 * abs(t) ** 3; k = .02 + .10 * max(0, abs(t) - .86) / .14
        hull.append([(math.sin(a) * w * (1 if abs(math.sin(a)) < .98 else .97), y * (1 - (.02 * math.cos(a) if abs(t) > .95 else 0)), k + (sh - k) * (1 - max(0, math.cos(a)) ** .75)) for a in [-PI / 2 + PI * i / n for i in range(n + 1)]])
        inn.append([(x * .93, yy * .985, z * .96 + .022) for x, yy, z in hull[-1]])
    red = lambda v: mix(0xb8281f, 0xef4a3a, max(0, min(1, v[2] / .3))); p.sheet([r[::-1] for r in hull], red, PLASTIC, 0, 1.2); p.sheet(inn, grad(0xb98a52, 0xe6bf84, .03, .3), WOOD, 0, 1.2)
    for s in (0, -1): p.tube([Vector(r[s]).lerp(Vector(i[s]), .5) + Vector((0, 0, .008)) for r, i in zip(hull, inn)], .02, 0x7a4a26, WOOD, 5); p.sheet([[Vector(r[1 if s == 0 else -2]).lerp(Vector(r[s]), q) * 1.0 + Vector(((-.006 if s == 0 else .006), 0, 0)) for q in ((.25, .55) if s else (.55, .25))] for r in hull[2:-2]], 0xf7efdc, PLASTIC, 0, 2)
    for j in range(3, N - 2, 2): p.tube([Vector(v) + Vector((0, 0, .008)) for v in inn[j]], .012, 0xa8743d, WOOD, 3)
    for y in (-1.15, 1.2): p.box(.5, .2, .024, 0, y, .27, 0xc98f4e, WOOD, .006); [p.box(.5, .012, .004, 0, y + d, .284, 0x8a5c2c, WOOD, 0) for d in (-.05, 0, .05)]
    p.tube([(-.33, .35, .285), (0, .35, .27), (.33, .35, .285)], .018, 0x7a4a26, WOOD, 6)
    p.rod((-.17, -.95, .335), (.05, .55, .345), .016, 0xe0b173, WOOD, 6); p.pill(-.21, -1.22, .335, .085, .28, .012, 0xffc93f, WOOD, .8, 12, 4, Rot(-.145, 4, "Z")); p.rod((.0, .555, .345), (.1, .54, .345), .017, 0xe0b173, WOOD, 6)
    # the beaver came with it
    q = Kit("x", T((0, -.38, .17)) @ Matrix.Scale(1.12, 4)); B, L = 0x7d4b28, 0xc59463; q.ball(0, 0, .2, .17, .16, .22, grad(0x643a1e, 0x8f5930, .15, .6), HAIR, 12, 7); q.ball(0, .07, .18, .115, .1, .16, L, HAIR, 10, 6); q.ball(0, .03, .5, .15, .14, .135, B, HAIR, 12, 7); q.ball(0, .14, .465, .085, .06, .06, L, HAIR, 10, 5); q.ball(0, .195, .49, .034, .02, .025, 0x241510, WET, 8, 4); q.box(.075, .016, .075, 0, .196, .395, 0xfff8e4, PLASTIC, .006); q.box(.005, .018, .075, 0, .197, .395, 0xa8987a, PLASTIC, 0)
    for s in (-1, 1): q.ball(s * .125, -.01, .585, .03, .02, .03, B, HAIR, 7, 4); q.ball(s * .06, .145, .54, .02, .015, .026, 0x17151d, WET, 7, 5); q.ball(s * .055, .158, .55, .006, .005, .007, 0xffffff, WET, 4, 3); q.ball(s * .165, .08, .27, .042, .11, .042, B, HAIR, 7, 5, Rot(-.35, 4, "X"))
    q.pill(0, .02, .22, .175, .165, .12, 0xff7a1f, CLOTH, .8, 14, 6); q.box(.035, .02, .2, 0, .183, .22, 0xffd23f, CLOTH, .004); q.pill(0, -.33, .26, .13, .24, .025, 0x4f3422, PLASTIC, .8, 12, 4, Rot(-.75, 4, "X")); p.parts += q.parts
    for y in (-.3, .3): strap(p, y, [(-.6, 0), (-.5, .06), (-.42, .24), (-.385, .325), (0, .335), (.385, .325), (.42, .24), (.5, .06), (.6, 0)], 0x2b6cb0)
    return p


def hoop(p, x, w, d, h, col, k, round_=.05):
    """A band round a case, across x: a rounded rectangle in y, z."""
    q = [(d, h - round_), (d - round_, h), (round_ - d, h), (-d, h - round_), (-d, round_ - h), (round_ - d, -h), (d - round_, -h), (d, round_ - h)]; p.loft([[(x + s * w, y, z) for y, z in q] for s in (-1, 1)], col, k, False)


def suitcases():
    p = Kit("load_suitcases"); bars(p); cs = [(0x2f6fb8, 0x1f4f8c), (0xe8503f, 0xb8342a), (0x2f9e6e, 0x207350), (0xf2b134, 0xc4841c), (0x8458cf, 0x5f3aa3)]; st = (0xffd23f, 0xf4f1ea, 0xff7fb0, 0x38bdf8)
    for k in range(5):
        w, d, h = .375 - k * .04, .25, .152; z = .17 + k * .32; q = Kit("x", T((.08 if k % 2 else -.06, -(k % 3 - 1) * .08, z)) @ Rot(.25 if k % 2 else -.2, 4, "Z")); a, b = cs[k]; wd = k in (0, 3)
        q.pill(0, 0, 0, w, d, h, grad(b, a, -.1 + z, .08 + z), CLOTH if wd else PLASTIC, .22, 20, 8); q.pill(0, 0, 0, w + .006, d + .006, .012, 0xe9e2d0 if wd else DARK, METAL if wd else PLASTIC, .22, 20, 3)
        if wd:   # an old leather one: belts, brass corners
            for x in (-.5, .5): hoop(q, x * w, .025, d + .007, h + .006, 0x7a4a26, CLOTH); q.box(.06, .014, .05, x * w, d + .006, .045, 0xe7b93c, METAL, .004)
            for sx in (-1, 1):
                for sz in (-1, 1): q.ball(sx * (w - .035), d - .035, sz * (h - .035), .044, .044, .044, 0xe7b93c, METAL, 9, 5)
        else:    # a hard shell: ribs, wheels
            for i in range(5): hoop(q, (i - 2) * w * .36, .013, d + .006, h + .006, a, PLASTIC)
            for sx in (-1, 1): q.lathe([(1e-5, -.02), (.032, -.02), (.032, .02), (1e-5, .02)], DARK, PLASTIC, 8, T((-w - .01, sx * d * .7, -h * .7)) @ TURN)
        q.tube([(-.07, d, .0), (-.065, d + .05, .0), (.065, d + .05, .0), (.07, d, .0)], .012, 0x4a2c18 if wd else DARK, PLASTIC, 6); q.disc(T((w * .45, d + .003, -.05)), .045, st[k % 4], PLASTIC, 10, .005); q.box(.09, .008, .055, -w * .55, d + .004, .05, st[(k + 1) % 4], PLASTIC, .002, Rot(.2, 4, "Y"))
        p.parts += q.parts
    p.tube([(.30, .22, .46), (.36, .27, .46), (.37, .29, .39), (.365, .30, .31)], [.03, .036, .034, .038], 0xf4f1ea, CLOTH, 7); p.tube([(.365, .30, .345), (.365, .30, .325)], .041, 0xe8453c, CLOTH, 7)   # a sock that nearly stayed at home
    p.lathe([(.23, 0), (.24, .008), (.11, .02), (.1, .09), (.06, .115), (1e-5, .105)], 0xe9c98c, CLOTH, 16, T((-.04, .02, 1.60)) @ Rot(.12, 4, "Y")); p.band([(.113, .022), (.106, .05)], 0xe8453c, CLOTH, 16, T((-.04, .02, 1.60)) @ Rot(.12, 4, "Y"))
    strap(p, .0, [(-.6, 0), (-.52, .1), (-.47, .45), (-.42, .85), (-.34, 1.3), (-.29, 1.58), (-.2, 1.615), (.2, 1.615), (.27, 1.55), (.34, 1.2), (.44, .8), (.45, .45), (.5, .12), (.6, 0)]); return p


LOADS = (duck, mattress, sofa, xmas, canoe, suitcases)


def car(kind):
    import car_models
    return car_models.Car(kind)


def skin(p, c, d0, d1, u0, u1, col, nd=1, nu=1, off=.006):
    """A sticker on both body sides, following their curve (d = metres from the nose, u = height 0..1)."""
    for sx in (1, -1):
        g = []
        for j in range(nd + 1):
            row = []
            for i in range(nu + 1): q, n = c.at(d0 + (d1 - d0) * j / nd, u0 + (u1 - u0) * i / nu); v = q + n * off; row.append(Vector((v.x * sx, v.y, v.z)))
            g.append(row)
        n = (g[0][1] - g[0][0]).cross(g[1][0] - g[0][0]); p.sheet(g if n.x * sx > 0 else g[::-1], col, PLASTIC, 0, 2)


def checks(p, c, d0, d1, u0, u1, n):
    for r in range(2):
        for i in range(n):
            if (i + r) % 2 == 0: skin(p, c, d0 + (d1 - d0) * i / n, d0 + (d1 - d0) * (i + 1) / n, u0 + (u1 - u0) * r / 2, u0 + (u1 - u0) * (r + 1) / 2, 0x1f1a24)


def taxi():
    p, g = Kit("car_taxi"), Kit("car_taxi_glow"); c = car("sedan"); y, z = -.475, 1.475; checks(p, c, 1.42, 3.1, .52, .72, 16)
    p.pill(0, y, z, .33, .15, .025, 0x2b2d33, PLASTIC, .4, 16, 4); p.loft([[(x * w, y + q * d, h) for x, q in ((1, -.8), (1, .8), (.92, 1), (-.92, 1), (-1, .8), (-1, -.8), (-.92, -1), (.92, -1))] for w, d, h in ((.30, .115, z + .015), (.30, .11, z + .04), (.27, .07, z + .2), (.255, .05, z + .215))], 0xffc21f, PLASTIC)
    for s in (1, -1):
        m = T((0, y + s * .092, z + .115)) @ (Matrix() if s > 0 else Rot(PI, 4, "Z")) @ Rot(.245, 4, "X"); g.flat([(-.235, -.055), (.235, -.055), (.215, .06), (-.215, .06)], m @ T((0, -.004, 0)), 0xfff4bf, MATTE, .012); p.text("TAXI", .125, m @ T((0, .012, 0)), 0x1f1a24, PLASTIC, .002)
    for i in range(8): p.box(.034, .012, .02, -.27 + i * .077, y + .118, z + .027, (0x1f1a24, 0xf4f1ea)[i % 2], PLASTIC, 0)
    p.tube([(.0, -1.35, 1.40), (.0, -1.42, 1.62), (0, -1.5, 1.86)], [.006, .004, .002], DARK, PLASTIC, 4); p.ball(0, -1.5, 1.87, .03, .03, .03, 0xff7fb0, PLASTIC, 7, 5); return p, g


def police():
    p, g = Kit("car_police"), Kit("car_police_glow"); c = car("sedan"); y, z = -.475, 1.47; skin(p, c, 1.42, 3.1, .26, .66, 0x24406e, 8, 3, .005); skin(p, c, 1.42, 3.1, .685, .725, 0xffc21f, 8, 1, .006)
    for sx in (1, -1):   # a star on each front door
        q, n = c.at(1.72, .47); m = T((sx * (q.x + .012), q.y, q.z)) @ Rot(-sx * PI / 2, 4, "Z") @ Rot(math.asin(n.z), 4, "X"); p.flat([((.12 if i % 2 == 0 else .052) * math.sin(i / 10 * 2 * PI), (.12 if i % 2 == 0 else .052) * math.cos(i / 10 * 2 * PI)) for i in range(10)], m, 0xffd23f, METAL, .006); p.disc(m, .036, 0xfdfbf2, PLASTIC, 10, .009)
        q, n = c.at(2.55, .45); m = T((sx * (q.x + .02), q.y, q.z)) @ Rot(-sx * PI / 2, 4, "Z") @ Rot(math.asin(n.z), 4, "X"); p.text("POLICE", .16, m, 0xfdfbf2, PLASTIC, .003)
    p.pill(0, y, z + .02, .56, .13, .022, 0x2b2e34, PLASTIC, .35, 18, 4); p.pill(0, y, z + .085, .085, .115, .06, CHROME, METAL, .45, 12, 6)
    for s in (-1, 1): p.box(.03, .16, .06, s * .5, y, z - .012, DARK, PLASTIC, .006); p.pill(s * .545, y, z + .08, .018, .115, .055, DARK, PLASTIC, .4, 10, 5)
    for i in range(5): p.box(.10, .006, .008, 0, y + .115, z + .055 + i * .014, DARK, PLASTIC, 0)
    for s, c1, c2 in ((-1, 0xff3b30, 0xffb0a6), (1, 0x3b82f6, 0xb5d2ff)):
        g.pill(s * .31, y, z + .09, .215, .115, .062, grad(c1, mix(c1, 0xffffff, .25), z + .05, z + .16), MATTE, .35, 16, 7)
        for i in range(3): g.pill(s * (.17 + i * .14), y + .112, z + .09, .045, .012, .032, c2, MATTE, .5, 8, 4)
    return p, g


def truck():
    """The ice cream van: a hatch with a counter, a scalloped awning, the price list and the giant cone."""
    p, g = Kit("car_truck"), Kit("car_truck_glow"); x0 = .985; y0 = -.75; top = 2.06; C = lambda dx, y, z: (x0 + dx, y, z)
    p.box(.03, 1.44, .66, x0 - .005, y0, 1.58, 0xf4f1ea, PLASTIC, .008); g.box(.012, 1.28, .5, x0 + .008, y0, 1.6, 0xffe9b8, MATTE, 0); p.pill(x0 + .11, y0, 1.265, .14, .74, .018, 0xf7efe0, PLASTIC, .25, 14, 4)
    for y in (-.5, .5): p.tube([C(.0, y0 + y, 1.12), C(.1, y0 + y, 1.18), C(.17, y0 + y, 1.25)], .012, CHROME, METAL, 5)
    for i, (y, c, k) in enumerate(((.45, 0xff8fb8, 1.0), (.3, 0x9fe3d0, 1.1), (.15, 0xfff0b8, .95))): p.cyl(x0 + .02, y0 + y, 1.4, .008, .13, 0xc98f4e, WOOD, 4, .04); p.ball(x0 + .02, y0 + y, 1.565, .055, .055, .055 * k, c, MATTE, 8, 5)
    p.cyl(x0 + .14, y0 - .5, 1.283, .035, .13, 0xe8453c, PLASTIC, 9, .042); [p.rod((x0 + .14, y0 - .5, 1.4), (x0 + .14 + dx, y0 - .5 + dy, 1.52), .006, c, PLASTIC, 4) for dx, dy, c in ((.02, .02, 0xffd23f), (-.02, .02, 0x38bdf8), (0, -.03, 0xf4f1ea))]
    a, b = Vector(C(.0, 0, 2.0)), Vector(C(.5, 0, 1.80)); n = 10; F = [a.lerp(b, t) + Vector((0, 0, .05 * math.sin(PI * t))) for t in (0, .33, .67, 1)]
    for i in range(n):
        c = (0xff8fb8, 0xfdf6ec)[i % 2]; s0, s1 = y0 - .8 + i * .16, y0 - .64 + i * .16; p.sheet([[f + Vector((0, y, 0)) for y in (s1, s0)] for f in F], c, CLOTH, .006, 2); mid = (s0 + s1) / 2
        p.flat([(math.cos(q) * .08, math.sin(q) * .09 - .02) for q in [PI + PI * j / 6 for j in range(7)]] + [(.08, .02), (-.08, .02)], T((b.x, mid, b.z - .01)) @ Rot(-PI / 2, 4, "Z"), (0xfdf6ec, 0xff8fb8)[i % 2], CLOTH, .006)
    for y in (-.8, .8): p.rod(C(.0, y0 + y, 1.72), (b.x - .02, y0 + y, b.z), .01, CHROME, METAL, 5)
    m = T((x0 + .002, -1.72, 1.55)) @ Rot(-PI / 2, 4, "Z"); p.box(.012, .3, .5, x0 + .004, -1.72, 1.55, 0x2e4a4a, PLASTIC, .004); [p.disc(m @ T((-.08, .008, .16 - i * .13)), .035, c, PLASTIC, 8, .005) for i, c in enumerate((0xff8fb8, 0x9fe3d0, 0xfff0b8, 0x8a5a3c))]; [p.box(.004, .11, .018, x0 + .013, -1.77, 1.71 - i * .13, 0xf4f1ea, PLASTIC, 0) for i in range(4)]
    for s in (-1, 1): p.text("BRRR!", .4, T((s * .984, -.7, .86 if s > 0 else 1.55)) @ Rot(-s * PI / 2, 4, "Z") @ Matrix.Scale(.8 if s > 0 else 1.25, 4), 0xe0307a, PLASTIC, .01)
    # the cone on the roof
    q = Kit("x", T((0, -.6, top)) @ Rot(.1, 4, "X") @ Rot(.07, 4, "Y")); q.lathe([(.2, -.02), (.21, .03), (.16, .06), (.12, .1)], 0x9fe3d0, PLASTIC, 14); N = 16; R = lambda t: .075 + .20 * t
    for j in range(7):   # waffle: alternate squares lie deeper
        for i in range(N):
            a0, a1, t0, t1 = i / N * 2 * PI + j * .2, (i + 1) / N * 2 * PI + j * .2, j / 7, (j + 1) / 7; d = -.012 if (i + j) % 2 else .004; pp = lambda a, t: Vector((math.cos(a) * (R(t) + d), math.sin(a) * (R(t) + d), .06 + t * .82))
            me = bpy.data.meshes.new("m"); me.from_pydata([pp(a0, t0), pp(a1, t0), pp(a1, t1), pp(a0, t1)], [], [(0, 1, 2, 3)]); me.update(); q.obj(me, 0xc07f3a if d < 0 else 0xe6ad63, MATTE, False)
    q.lathe([(.285, .85), (.31, .87), (.31, .91), (.27, .93)], 0xd99a4e, MATTE, 16)
    drip = lambda r0, h, c, z, n=16, s=0: q.loft([[(math.cos(a) * r * (1 + .03 * math.sin(a * 5 + s)), math.sin(a) * r * (1 + .03 * math.sin(a * 5 + s)), z + zz - (dd * (.5 + .5 * math.sin(a * 5 + s)))) for a in [i / n * 2 * PI for i in range(n)]] for r, zz, dd in ((r0 * .86, -.02, .09), (r0 * 1.02, .03, .08), (r0 * 1.0, h * .4, 0), (r0 * .8, h * .74, 0), (r0 * .42, h * .95, 0), (.01, h, 0))], c, WET, False, angle=2)
    drip(.33, .40, grad(0xff7fae, 0xffb3cd, top + .9, top + 1.2), .91); drip(.25, .32, grad(0x86d9c2, 0xc6f3e6, top + 1.2, top + 1.45), 1.2, 14, 2); q.ball(.02, 0, 1.56, .08, .08, .075, 0xd9263f, WET, 10, 6); q.tube([(.02, 0, 1.62), (.04, 0, 1.7), (.1, 0, 1.75)], .008, 0x5a8f3a, LEAF, 4); q.rod((-.13, .02, 1.36), (-.3, .05, 1.72), .032, 0xc98548, MATTE, 7)
    r = random.Random(2)
    for i in range(16): a, h = r.uniform(0, 6.28), r.uniform(.12, .3); w = .335 * math.sqrt(max(.05, 1 - (h / .42) ** 2)); v = Vector((math.cos(a) * w, math.sin(a) * w, .92 + h)); d = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.4, .4))).normalized() * .025; q.rod(v - d, v + d, .009, (0xffd23f, 0x38bdf8, 0xe8453c, 0x35c26a)[i % 4], PLASTIC, 4)
    p.parts += q.parts; return p, g


def bus():
    p, g = Kit("car_bus"), Kit("car_bus_glow"); L = 3.8; z = 2.70; p.pill(0, L + .005, z, .68, .035, .15, 0x1f2229, PLASTIC, .25, 14, 5); g.text("LOST 67", .19, T((0, L + .036, z)), 0xffb020, MATTE, .006); x = 1.156
    for y in (3.2, -1.0):   # two folding doors: frames, glass, handles, a yellow step (the front one between the wheel and the corner)
        for d in (-.18, .18): p.box(.02, .35, 1.98, x, y + d, 1.52, 0x33363d, PLASTIC, .006); p.box(.012, .27, 1.5, x + .008, y + d, 1.65, 0x27333f, GLASS, .004); p.rod((x + .035, y + d * .25, 1.15), (x + .035, y + d * .25, 1.75), .012, 0xffc21f, METAL, 6)
        p.box(.05, .74, .05, x + .005, y, .50, 0xffc21f, PLASTIC, .01)
    for s in (-1, 1): p.tube([(s * 1.0, L - .1, 2.72), (s * 1.18, L + .2, 2.70), (s * 1.2, L + .25, 2.5)], .018, DARK, METAL, 6); p.pill(s * 1.2, L + .25, 2.32, .1, .05, .19, 0x2b2d33, PLASTIC, .45, 12, 6); p.box(.15, .006, .29, s * 1.2, L + .198, 2.32, 0x9fc4dc, GLASS, .0)
    for y in (-2.1, .5): p.pill(0, y, 3.03, .62, .62, .11, 0xe4e4e0, PLASTIC, .3, 18, 5); [p.box(.9, .03, .01, 0, y - .3 + i * .15, 3.142, 0x8f969e, PLASTIC, 0) for i in range(5)]
    return p, g


CARS = (taxi, police, truck, bus)
SLIM = dict(board=1300, scoot=1300, scoot_wheel=300, bike=1900, bike_wheel=620, bike_crank=340, moped=3000, moped_wheel=620, load_duck=1500, load_mattress=1800, load_sofa=1800, load_xmas=1800, load_canoe=1800, load_suitcases=1800, car_truck=1800, car_police=900, car_bus=1100, car_police_glow=300)


def tris(o): return sum(len(f.vertices) - 2 for f in o.data.polygons)


def write(lit, glow, out, after=None, slim=None):
    pm.bake(lit)
    for o in lit: pm.slim(o, (slim or {}).get(o.name, 10 ** 9))
    if after: after(lit)
    d = {o.name: glb_pack.from_blender(o) for o in lit + glow}
    for k, m in d.items(): print("PIECE %-22s tris %5d verts %5d" % (k, len(m["i"]) // 3, len(m["p"])))
    print("WROTE", out, glb_pack.write(out, d) // 1024, "KB")


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lit, glow = [made(f).join() for f in RIDES + LOADS], []
    for f in CARS: a, b = made(f); lit.append(a.join()); glow.append(b.join())
    write(lit, glow, OUT, None, SLIM)


if __name__ == "__main__":
    main()
