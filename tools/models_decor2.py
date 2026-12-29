"""Monuments and big silly things for the decor layer, modelled in Blender (2026-12-28; the user: "better and more detailed versions
of pretty much all low poly assets").

    python -I tools/slots.py blender tools/models_decor2.py -- [kind ...]        no kinds = all of them, writes theme/assets/mod-decor2.glb

da_<kind> = the part each instance tints (white), dc_<kind> = its own colours, dg_<kind> = glowing. Front +y, stands on z = 0, sizes as
in the DECOR block of cft-world.js. Also the small sculpting kit (class K) that tools/models_toys.py uses:
    p.clay(fn, ...)   the balls and tubes fn makes, melted into one skin (voxel remesh), smoothed, brought down to `tris` triangles
    col               a colour, or f(points, normals) -> colours; None in clay = each spot takes the colour of the shape it came from
    pat=1             bronze: verdigris in the hollows and in streaks, bright metal where hands and weather rub it (bake)
"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.kdtree import KDTree

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
from prop_models import Prop, srgb
ASSETS = os.path.join(os.path.dirname(HERE), "theme", "assets")
T, Rot = Matrix.Translation, Matrix.Rotation
PI, TAU = math.pi, math.tau
rx, ry, rz = (lambda a: Rot(a, 4, "X")), (lambda a: Rot(a, 4, "Y")), (lambda a: Rot(a, 4, "Z"))


def rgb(c): return np.array(srgb(c) if isinstance(c, int) else c, float)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * np.asarray(t)[:, None]
def fbm(co, s, seed=0): return np.array([noise.noise(Vector((c[0] * s + seed, c[1] * s, c[2] * s))) * .65 + noise.noise(Vector((c[0] * s * 2.3, c[1] * s * 2.3 + seed, c[2] * s * 2.3))) * .35 for c in co])


def grad(c0, c1, z0, z1, amp=0, s=3):
    """From c0 at height z0 to c1 at z1, mottled by amp."""
    def f(co, no):
        c = mix(rgb(c0)[None], rgb(c1)[None], ss(z0, z1, co[:, 2]))
        return c * (1 + amp * fbm(co, s))[:, None] if amp else c
    return f


def stone(c, moss=.5, s=3):
    """Weathered stone: blotches, rain streaks, a little moss creeping up from the ground."""
    def f(co, no):
        n, st = fbm(co, s), np.array([noise.noise(Vector((q[0] * 7, q[1] * 7, q[2] * .8))) for q in co])
        a = rgb(c)[None] * (1 + .16 * n + .12 * st)[:, None]
        return mix(a, rgb(0x6f7d4a)[None], moss * ss(.35, .0, co[:, 2] + .25 * n))
    return f


class K(Prop):
    def __init__(self, name): super().__init__(name); self.pat = {}

    def obj(self, me, col, k, smooth=True, bevel=0, mat=None, pat=0, sharp=None):
        o = super().obj(me, col, k, smooth, bevel, mat)
        if bevel: o.modifiers["b"].segments = 1
        if sharp: o.data.set_sharp_from_angle(angle=sharp)
        if pat: self.pat[o.name] = pat
        return o

    def lathe(self, *a, **kw):   # as Prop's, its poles welded to one point (a quarter fewer triangles)
        o = super().lathe(*a, **kw); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=3e-5); bm.to_mesh(o.data); bm.free(); return o

    def m(self, o, pat=1): self.pat[o.name] = pat; return o      # mark a part as bronze

    def ball(self, x, y, z, a, b, c, col=0xffffff, k=0, seg=10, rings=6, rot=None):
        m = T((x, y, z)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((a, b, c, 1))
        return self.lathe([(max(1e-5, math.sin(PI * i / rings)), -math.cos(PI * i / rings)) for i in range(rings + 1)], col, k, seg, m)

    def cyl(self, x, y, z, r, h, col=0xffffff, k=0, seg=10, r2=None, rot=None):
        return self.lathe([(1e-5, 0), (r, 0), (r if r2 is None else r2, h), (1e-5, h)], col, k, seg, T((x, y, z)) @ (rot or Matrix.Identity(4)))

    def poly(self, pts, thick, m, col, k, back=True):
        """A flat shape (x, z points) facing +y, `thick` deep; back=False leaves its hidden back open."""
        if sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts))) < 0: pts = pts[::-1]
        n = len(pts); vs = [(x, thick / 2, z) for x, z in pts] + [(x, -thick / 2, z) for x, z in pts]
        fs = [tuple(reversed(range(n)))] + ([tuple(range(n, 2 * n))] if back else []) + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
        return self.obj(me, col, k, False, 0, m)

    def text(self, s, size, m, col, k, depth=0, res=1):
        """Letters that read from the front (+y); depth 0 = flat ones, a few triangles each."""
        cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = res; cu.offset = size * .015; cu.fill_mode = "FRONT"
        o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); me.materials.clear()
        return self.obj(me, col, k, False, 0, m @ rz(PI) @ rx(PI / 2))

    def clay(self, fn, col, k, tris, vox=.04, smooth=4, disp=None, pat=0, sym=False, sharp=None):
        q = K("tmp"); fn(q); vs, fs, src = [], [], []
        for o, c, _ in q.parts:
            n = len(vs); vs += [tuple(v.co) for v in o.data.vertices]; fs += [tuple(n + i for i in f.vertices) for f in o.data.polygons]; src += [c] * (len(vs) - n)
            bpy.data.objects.remove(o)
        me = bpy.data.meshes.new("c"); me.from_pydata(vs, [], fs); me.update()
        def run(me, *mods):
            o = bpy.data.objects.new("c", me); bpy.context.scene.collection.objects.link(o)
            for t, a in mods:
                m = o.modifiers.new(t, t)
                for key, v in a.items(): setattr(m, key, v)
            r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return r
        me = run(me, ("REMESH", dict(mode="VOXEL", voxel_size=vox)), ("SMOOTH", dict(factor=.5, iterations=smooth)))
        if disp:
            co, no = arr(me); co = co + no * np.asarray(disp(co, no))[:, None]; me.vertices.foreach_set("co", co.ravel()); me.update()
        n = sum(len(f.vertices) - 2 for f in me.polygons)
        if n > tris: me = run(me, ("DECIMATE", dict(ratio=tris / n, use_symmetry=sym, symmetry_axis="X")))
        if col is None:
            kd = KDTree(len(vs)); [kd.insert(v, i) for i, v in enumerate(vs)]; kd.balance(); cs = np.array([rgb(c) for c in src])
            col = lambda co, no: cs[[kd.find(c)[1] for c in co]]
        return self.obj(me, col, k, True, 0, None, pat, sharp)

    def join(self):
        for o, _, _ in self.parts:
            for m in list(o.modifiers):
                bpy.context.view_layer.objects.active = o
                with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=m.name)
            a = o.data.attributes.new("_PT", "FLOAT", "POINT"); a.data.foreach_set("value", [float(self.pat.get(o.name, 0))] * len(o.data.vertices))
        if os.environ.get("PARTS"): print("PARTS", self.name, " ".join("%s:%d" % ("text" if o.data.name.startswith("t") else c if isinstance(c, str) else k, tris(o)) for o, c, k in self.parts))
        cols = [c for _, c, _ in self.parts]; n = [len(o.data.vertices) for o, _, _ in self.parts]
        self.parts = [(o, (1, 1, 1) if callable(c) else c, k) for o, c, k in self.parts]
        o = super().join(); co, no = arr(o.data); full = np.empty(len(co) * 3); o.data.attributes["_COL"].data.foreach_get("vector", full); full = full.reshape(-1, 3); at = 0
        for c, m in zip(cols, n):   # join() keeps the parts in order
            if callable(c): full[at:at + m] = np.clip(c(co[at:at + m], no[at:at + m]), 0, 1)
            at += m
        o.data.attributes["_COL"].data.foreach_set("vector", full.ravel()); return o


def arr(me):
    n = len(me.vertices); co, no = np.empty(n * 3), np.empty(n * 3); me.vertices.foreach_get("co", co); me.vertices.foreach_get("normal", no); return co.reshape(-1, 3), no.reshape(-1, 3)


def tris(o): return sum(len(f.vertices) - 2 for f in o.data.polygons)


def bake(objs, dist=None, least=None, low=.45, verd=0x6fae94, rub=0xe8c078):
    """Occlusion from Cycles into the colours; the bronze parts get their verdigris and their rubbed edges here."""
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 64; sc.render.bake.target = "VERTEX_COLORS"; w = bpy.data.worlds.new("w"); sc.world = w; mat = bpy.data.materials.new("m")
    for o in objs:
        for q in objs: q.hide_render = q is not o
        w.light_settings.distance = (dist or {}).get(o.name, .5); me = o.data; me.materials.clear(); me.materials.append(mat)
        ca = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = ca
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type="AO")
        n = len(me.vertices); ao, col, pt = np.empty(n * 4), np.empty(n * 3), np.empty(n)
        me.color_attributes["AO"].data.foreach_get("color", ao); me.attributes["_COL"].data.foreach_get("vector", col); me.attributes["_PT"].data.foreach_get("value", pt); ao, col = np.clip(ao[::4], 0, 1), col.reshape(-1, 3)
        if o.name in (least or {}): mk = np.empty(n); me.attributes["_MK"].data.foreach_get("value", mk); ao = np.where((mk == 6) | (mk == 1), np.maximum(ao, least[o.name]), ao)   # blown-up silk: no smudges between its panels
        if pt.max() > 0:
            co, no = arr(me); e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get("vertices", e); a, b = e[::2], e[1::2]; d = co[b] - co[a]; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
            cv, ct = np.zeros(n), np.zeros(n); np.add.at(cv, a, (d * no[a]).sum(1)); np.add.at(cv, b, -(d * no[b]).sum(1)); np.add.at(ct, a, 1); np.add.at(ct, b, 1); cv /= np.maximum(ct, 1)   # < 0 on ridges
            streak = np.array([noise.noise(Vector((q[0] * 6, q[1] * 6, q[2] * 1.1))) for q in co]); t = np.clip(ss(.15, .75, 1 - ao) * .75 + ss(.0, .5, streak + .12) * .5 + ss(.05, .3, cv) * .35 + .2 * ss(.3, 1, no[:, 2]), 0, .92) * np.minimum(pt, 1)
            col = np.where(pt[:, None] > 0, mix(mix(col, rgb(rub)[None], ss(.12, .4, -cv) * .5 * (pt > 0)), rgb(verd)[None], t), col)
        col *= (low + (1 - low) * ao ** .8)[:, None]; me.attributes["_COL"].data.foreach_set("vector", col.ravel()); me.color_attributes.remove(me.color_attributes["AO"])
    for q in objs: q.hide_render = False


def write(name, objs):
    out = {o.name: glb_pack.from_blender(o) for o in objs}
    for k, m in out.items(): print("PIECE", k, "tris", len(m["i"]) // 3, "verts", len(m["p"]), "size", " ".join("%.2f..%.2f" % (a, b) for a, b in zip(m["p"].min(0), m["p"].max(0))))
    print("WROTE", name, glb_pack.write(os.path.join(ASSETS, name), out) // 1024, "KB")


# ------------------------------------------------------------------ the monuments
BRZ, GOLD, DARK = 0x8a6238, 0xd9a93a, 0x3a2c1e


def plinth(p, w, h, cap, top, c, c2):
    """A square stone plinth: footing, block with a sunk panel's worth of bevel, moulded cap; its top is at `top`."""
    p.box(w + .16, w + .16, .16, 0, 0, .08, stone(c2, .8), 0, .03); p.box(w, w, h - .1, 0, 0, .1 + (h - .1) / 2, stone(c), 0, .035)
    p.box(cap - .1, cap - .1, .08, 0, 0, top - .16, stone(c), 0, 0); p.box(cap, cap, .12, 0, 0, top - .06, stone(c2, 0), 0, .03)


def plaque(p, y, z, w, h, lines):
    p.box(w, .05, h, 0, y, z, DARK, 3, 0); p.box(w - .05, .05, h - .05, 0, y + .008, z, 0xa87a34, 3, 0)
    for s, size, dz in lines: p.text(s, size, T((0, y + .036, z + dz)), 0xf6dc92, 0)
    for x in (-1, 1): p.ball(x * (w / 2 - .04), y + .032, z + h / 2 - .045, .014, .008, .014, 0xf6dc92, 3, 5, 3)


def eyes(p, x, y, z, r, look=(0, 0), white=0xffffff, lid=None, k=9, seg=10):
    """Two round eyes with a dark pupil and a spark of light."""
    for s in (-1, 1):
        p.ball(s * x, y, z, r, r * .7, r * 1.12, white, k, seg, 6); p.ball(s * x + look[0] * r, y + r * .42, z + look[1] * r, r * .56, r * .4, r * .66, 0x17191c, 5, 8, 5); p.ball(s * x + look[0] * r - r * .2, y + r * .78, z + look[1] * r + r * .3, r * .17, r * .1, r * .17, 0xffffff, 9, 5, 3)


def statue():
    """The Hero of the Pond: a duck in an admiral's hat, one foot on a conquered loaf."""
    p = K("dc_statue"); plinth(p, 1.56, 1.16, 1.8, 1.34, 0xa9a294, 0x958d7f); plaque(p, .79, .74, 1.24, .4, [("HERO", .17, .085), ("OF THE POND", .12, -.085)])
    def body(q):
        q.ball(0, -.14, 2.26, .52, .76, .5, seg=16, rings=10, rot=rx(.42)); q.ball(0, .24, 2.42, .43, .37, .46, seg=16, rings=10); q.tube([(0, .28, 2.6), (0, .4, 2.82), (0, .46, 3.0)], [.3, .22, .24], 0, 0, 12); q.ball(0, .5, 3.02, .31, .34, .31, seg=16, rings=10)
        for s in (-1, 1):
            q.ball(s * .13, .7, 2.94, .15, .14, .13); q.ball(s * .46, -.16, 2.32, .1, .5, .32, seg=14, rings=8, rot=rx(.3)); q.ball(s * .42, -.68, 2.24, .07, .26, .13, rot=rx(.1)); q.ball(s * .2, .0, 1.84, .15, .2, .22)
        q.ball(0, -.86, 2.3, .26, .34, .1, seg=14, rot=rx(-.75)); q.tube([(0, -.8, 2.3), (0, -1.02, 2.56), (0, -.96, 2.7), (0, -.86, 2.68)], [.12, .08, .05, .02], 0, 0, 8)   # a drake's curl
    def feathers(co, no):   # rows of feathers on the wings, a ruffled breast
        w = ss(.4, .5, np.abs(co[:, 0])) * ss(.25, .1, co[:, 1]); return .022 * w * np.sin((co[:, 2] * 1.0 + co[:, 1] * .45) * 34) + .012 * ss(.4, .5, co[:, 1]) * ss(2.75, 2.6, co[:, 2]) * np.sin(co[:, 0] * 30) * np.sin(co[:, 2] * 26)
    p.clay(body, BRZ, 3, 660, .035, 5, feathers, 1)
    def beak(q): q.ball(0, .84, 2.97, .17, .26, .055, seg=14); q.ball(0, 1.02, 2.98, .16, .12, .045, seg=12); q.ball(0, .84, 2.9, .13, .2, .035, seg=12)
    p.clay(beak, 0xb8863c, 3, 90, .025, 2)
    for s in (-1, 1): p.ball(s * .19, .755, 3.1, .06, .045, .07, 0xe9dcb8, 3, 8, 5); p.ball(s * .2, .79, 3.095, .028, .022, .036, 0x201812, 5, 6, 4); p.tube([(s * .08, .83, 3.17), (s * .2, .79, 3.215), (s * .29, .69, 3.19)], [.015, .024, .012], BRZ, 3, 4)
    def hat(q):
        q.ball(0, .42, 3.3, .3, .3, .16, seg=14); f = [(-.62, 3.24), (-.4, 3.32), (-.2, 3.5), (0, 3.58), (.2, 3.5), (.4, 3.32), (.62, 3.24), (.4, 3.2), (0, 3.22), (-.4, 3.2)]
        for y, a in ((.62, -.14), (.24, .14)): q.poly(f, .1, T((0, y, 0)) @ T((0, 0, 3.24)) @ rx(-a) @ T((0, 0, -3.24)), 0, 0)
    p.clay(hat, 0x5d4430, 3, 160, .03, 2, None, 1)
    p.tube([(-.6, .665, 3.26), (-.4, .665, 3.345), (-.2, .69, 3.52), (0, .7, 3.6), (.2, .69, 3.52), (.4, .665, 3.345), (.6, .665, 3.26)], .022, GOLD, 3, 4); p.ball(0, .7, 3.42, .07, .03, .07, GOLD, 3, 8, 4); p.ball(0, .73, 3.42, .032, .02, .032, 0xb4332a, 9, 6, 3)
    for s in (-1, 1):   # epaulettes
        p.lathe([(.15, -.07), (.15, -.0), (.1, .045), (1e-5, .05)], GOLD, 3, 9, T((s * .44, .16, 2.66)) @ ry(s * .45) @ Matrix.Diagonal((1, 1.2, 1, 1)))
    p.tube([(-.12, .6, 2.66), (0, .645, 2.52), (.12, .6, 2.66)], .014, 0xb4332a, 6, 4); p.poly([(math.sin(i * PI / 5) * (.09 if i % 2 == 0 else .045), math.cos(i * PI / 5) * (.09 if i % 2 == 0 else .045)) for i in range(10)], .03, T((0, .66, 2.44)), GOLD, 3, False)
    LEG = 0xb8863c; p.tube([(-.2, .0, 1.8), (-.21, -.04, 1.55), (-.21, 0, 1.36)], [.075, .05, .055], LEG, 3, 6); p.tube([(.2, .08, 1.8), (.21, .36, 1.78), (.21, .46, 1.6)], [.08, .05, .055], LEG, 3, 6)
    web = [(-.02, -.08), (-.17, .24), (-.08, .2), (0, .29), (.08, .2), (.17, .24), (.02, -.08)]
    for x, y, z in ((-.21, 0, 1.36), (.21, .42, 1.6)): p.poly(web, .045, T((x, y, z)) @ rx(-PI / 2), LEG, 3)
    p.clay(lambda q: [q.ball(.21 + dx, .52, 1.42, .16, .15, .16, seg=10) for dx in (-.24, -.08, .08, .24)], 0xc98c44, 0, 130, .035, 3)   # the loaf
    for dx in (-.17, 0, .17): p.box(.03, .16, .02, .21 + dx, .55, 1.578, 0xf0d29a, 0, 0, rz(.6))
    return [p]


def statue2():
    """The mayor, waving, in a frock coat that has seen many lunches. A pigeon has views on the matter."""
    p = K("dc_statue2"); plinth(p, 1.26, .98, 1.5, 1.14, 0x958e82, 0x827b6f); plaque(p, .645, .62, 1.0, .36, [("THE MAYOR", .155, .06), ("PAID FOR BY YOU", .075, -.09)])
    def body(q):
        for s in (-1, 1): q.tube([(s * .17, .0, 1.2), (s * .175, .02, 1.6), (s * .17, .0, 2.1)], [.12, .115, .17], 0, 0, 10); q.ball(s * .18, .12, 1.21, .115, .23, .085, seg=12); q.ball(s * .32, -.0, 2.9, .17, .17, .14, seg=12)
        q.lathe([(1e-5, 1.72), (.47, 1.72), (.42, 1.95), (.38, 2.25), (.36, 2.5), (1e-5, 2.5)], 0, 0, 20, Matrix.Diagonal((1, .8, 1, 1)));
        q.ball(0, .1, 2.34, .35, .32, .38, seg=16, rings=10); q.ball(0, .02, 2.72, .38, .26, .34, seg=16, rings=10); q.tube([(0, .0, 2.9), (0, .03, 3.2)], [.17, .13], 0, 0, 10)
        q.tube([(.3, 0, 2.9), (.58, .02, 3.12), (.76, .04, 3.52)], [.15, .135, .115], 0, 0, 10); q.tube([(-.32, 0, 2.9), (-.56, -.06, 2.56), (-.5, .16, 2.26)], [.15, .13, .11], 0, 0, 10)
    def folds(co, no):
        a, z = np.arctan2(co[:, 1], co[:, 0]), co[:, 2]; r = np.hypot(co[:, 0], co[:, 1])
        return .022 * ss(2.25, 1.9, z) * ss(1.68, 1.75, z) * np.sin(a * 9) + .014 * ss(1.72, 1.6, z) * ss(1.28, 1.4, z) * np.sin(z * 34 + np.sin(a * 2)) + .014 * ss(.44, .52, r) * ss(2.3, 2.45, z) * np.sin((z + np.abs(co[:, 0])) * 30)
    p.clay(body, BRZ, 3, 540, .035, 3, folds, 1)
    HD = 0x9c7040
    def head(q):
        q.ball(0, .02, 3.33, .2, .22, .25, seg=14, rings=9); q.ball(0, .1, 3.2, .17, .16, .12, seg=12)
        for s in (-1, 1): q.ball(s * .1, .17, 3.29, .08, .07, .07); q.ball(s * .21, .0, 3.33, .035, .055, .07); q.tube([(s * .03, .26, 3.445), (s * .16, .2, 3.45)], .024, 0, 0, 6)
        q.ball(0, .28, 3.335, .055, .08, .055)
    p.clay(head, HD, 3, 180, .025, 2, None, .4, sharp=1.2)
    for s in (-1, 1):
        p.ball(s * .085, .222, 3.395, .034, .02, .026, 0xe9dcb8, 3, 6, 4); p.ball(s * .085, .238, 3.392, .014, .012, .018, 0x201812, 5, 5, 3)
        p.tube([(s * .01, .3, 3.265), (s * .1, .275, 3.25), (s * .2, .2, 3.27), (s * .24, .17, 3.33)], [.035, .042, .022, .008], 0x5d4430, 3, 4)
        p.poly([(0, .32), (.13, .3), (.17, .1), (.06, -.1)] if s > 0 else [(0, .32), (-.13, .3), (-.17, .1), (-.06, -.1)], .03, T((0, .285, 2.62)) @ rx(.14), 0x6e4e2e, 3)   # lapels
    p.poly([(-.1, .05), (-.1, -.05), (0, -.015), (.1, -.05), (.1, .05), (0, .015)], .06, T((0, .235, 3.05)), 0xb4332a, 6)   # bow tie
    for i in range(3): p.ball(0, [.4, .435, .425][i], 2.5 - i * .15, .025, .016, .025, GOLD, 3, 6, 3)
    p.tube([(-.27, .14, 2.98), (-.24, .28, 2.72), (0, .43, 2.56), (.24, .28, 2.72), (.27, .14, 2.98)], .02, GOLD, 3, 4)   # chain of office
    p.lathe([(1e-5, 0), (.08, 0), (.07, .03), (1e-5, .035)], GOLD, 3, 8, T((0, .43, 2.5)) @ rx(-PI / 2))
    H = 0x5d4430; p.m(p.lathe([(1e-5, 3.52), (.3, 3.53), (.375, 3.58), (.365, 3.6), (.24, 3.56), (.215, 3.72), (.245, 3.93), (1e-5, 3.945)], H, 3, 10, T((0, -.01, 0)))); p.lathe([(.234, 3.57), (.234, 3.65)], GOLD, 3, 10, T((0, -.01, 0)))
    p.cyl(.77, .042, 3.5, .09, .06, 0xb08040, 3, 8, .095, rx(-.05) @ ry(.4)); p.ball(.84, .05, 3.68, .085, .045, .1, HD, 3, 8, 5, ry(.25))
    for i in range(4): a = -.22 + i * .2 + .25; p.tube([(.8 + i * .035, .05, 3.74), (.8 + i * .035 + math.sin(a) * .15, .06, 3.74 + math.cos(a) * .17)], [.027, .02], HD, 3, 4)
    p.tube([(.79, .06, 3.65), (.68, .08, 3.73)], [.03, .02], HD, 3, 5)
    p.ball(-.5, .22, 2.2, .075, .09, .07, HD, 3, 8, 5); p.tube([(-.5, .25, 2.28), (-.53, .3, 1.14)], .022, 0x4a3524, 3, 6); p.ball(-.5, .25, 2.3, .05, .05, .045, GOLD, 3, 7, 4)
    PG = 0x8b93a0   # the pigeon, and its opinion
    p.clay(lambda q: [q.ball(-.36, -.0, 3.13, .075, .13, .08, PG, rot=rx(.3)), q.ball(-.36, .1, 3.22, .05, .055, .06, 0x5f7f78), q.ball(-.36, -.14, 3.1, .04, .1, .02, 0x5c636e)], None, 7, 90, .015, 2)
    p.lathe([(.016, 0), (1e-5, .05)], 0xe0a030, 9, 4, T((-.36, .15, 3.22)) @ rx(-PI / 2)); [p.ball(-.36 + s * .042, .12, 3.235, .013, .013, .013, 0xff7a2a, 5, 4, 3) for s in (-1, 1)]
    p.tube([(-.3, .11, 3.06), (-.31, .17, 2.98), (-.3, .19, 2.86)], [.022, .016, .01], 0xe9e6da, 9, 4); p.ball(.1, .06, 3.945, .07, .06, .015, 0xe9e6da, 9, 6, 3)
    return [p]


def statue3():
    """A very proud cat, in marble, with a laurel wreath it awarded itself."""
    p = K("dc_statue3"); S, G = 0x9a9180, 0xa7a297
    p.lathe([(.86, 0), (.86, .1), (.78, .15), (.74, .2), (.72, .78), (.78, .84), (.8, .88), (.85, .9), (.85, 1.0), (.82, 1.02), (1e-5, 1.02)], stone(S, .8), 0, 18)
    def marble(co, no):
        v = np.abs(np.array([noise.noise(Vector((c[0] * 1.7 + 4, c[1] * 1.7, c[2] * 1.7 + 1.2 * noise.noise(Vector(c) * 2.5)))) for c in co])); return mix(rgb(G)[None] * (1 + .06 * fbm(co, 3))[:, None], rgb(0x5f5e60)[None], .75 * ss(.12, .0, v))
    def cat(q):
        q.ball(0, -.2, 1.44, .46, .48, .42, seg=16, rings=10); q.tube([(0, -.18, 1.5), (0, -.02, 2.0), (0, .1, 2.45), (0, .16, 2.62)], [.44, .36, .26, .22], 0, 0, 16); q.ball(0, .2, 2.2, .27, .22, .3, seg=14); q.ball(0, .2, 2.8, .36, .31, .3, seg=18, rings=10)
        for s in (-1, 1):
            q.ball(s * .33, -.0, 1.36, .2, .37, .32, seg=14); q.tube([(s * .16, .22, 2.05), (s * .16, .33, 1.6), (s * .16, .38, 1.12)], [.15, .1, .09], 0, 0, 10); q.ball(s * .16, .47, 1.1, .11, .16, .085, seg=12); q.ball(s * .4, .28, 1.09, .1, .14, .08); q.ball(s * .11, .46, 2.7, .13, .1, .1); q.ball(s * .24, .3, 2.7, .14, .14, .13)
            q.lathe([(1e-5, 0), (.15, 0), (.1, .16), (.03, .33), (1e-5, .34)], 0, 0, 12, T((s * .21, .14, 2.98)) @ ry(s * .16) @ Matrix.Diagonal((1, .65, 1, 1)))
        q.ball(0, .5, 2.6, .07, .06, .05)
        q.tube([(.1, -.6, 1.13), (.42, -.5, 1.13), (.62, -.2, 1.13), (.64, .15, 1.13), (.5, .46, 1.13), (.24, .62, 1.12), (-.02, .66, 1.13), (-.16, .6, 1.2)], [.1, .11, .11, .11, .105, .1, .085, .04], 0, 0, 10)
    def fluff(co, no): return .03 * ss(.15, .3, co[:, 1]) * ss(1.85, 2.0, co[:, 2]) * ss(2.5, 2.35, co[:, 2]) * np.maximum(0, np.sin(co[:, 0] * 26)) + .012 * ss(.25, .35, np.abs(co[:, 0])) * ss(1.8, 1.6, co[:, 2]) * np.sin(co[:, 2] * 20)
    p.clay(cat, marble, 0, 960, .035, 3, fluff)
    INK = 0x4f4a44
    for s in (-1, 1):
        p.tube([(s * .26, .45, 2.84), (s * .2, .5, 2.805), (s * .13, .53, 2.805), (s * .075, .52, 2.835)], [.008, .018, .018, .008], INK, 0, 4)   # eyes shut in self-regard
        p.tube([(s * .24, .42, 2.93), (s * .14, .5, 2.95)], .012, INK, 0, 3); p.tube([(0, .585, 2.7), (s * .05, .575, 2.665), (s * .13, .55, 2.69)], [.01, .012, .006], INK, 0, 4)
        p.poly([(s * -.065, 0), (s * .065, 0), (s * .02, .2)], .02, T((s * .22, .225, 3.03)) @ ry(s * .16) @ rx(.1), 0xb59a8e, 0, False)
        for i in range(2): p.tube([(s * .2, .52, 2.7 - i * .05), (s * .46, .5, 2.72 - i * .09)], .007, GOLD, 3, 3)
        for i in range(6):   # the wreath
            a = .25 + i * .42; x, y = s * math.sin(a) * .335, .2 - math.cos(a) * .3; p.ball(x, y, 2.93 + .018 * (i % 2), .03, .1, .05, GOLD, 3, 5, 3, rz(s * a) @ rz(PI / 2) @ rx(.45 if i % 2 else -.35))
    p.ball(0, .575, 2.755, .045, .03, .032, GOLD, 3, 7, 4)
    p.lathe([(.25, -.035), (.275, 0), (.25, .035)], GOLD, 3, 14, T((0, .12, 2.5)) @ rx(-.18)); p.lathe([(1e-5, 0), (.085, 0), (.08, .03), (1e-5, .035)], GOLD, 3, 9, T((0, .43, 2.36)) @ rx(-PI / 2 + .1))
    f = [(-.05, 0), (-.01, .03), (.03, .012), (.055, .035), (.055, -.035), (.03, -.012), (-.01, -.03)]; p.poly(f, .02, T((0, .468, 2.36)), 0x7a5a20, 3, False)
    p.box(.62, .06, .34, 0, .725, .5, DARK, 3, 0); p.box(.56, .06, .28, 0, .735, .5, 0xa87a34, 3, 0); p.text("ME", .25, T((0, .768, .5)), 0xf6dc92, 0)
    for s in (-1, 1): p.poly([(x * 3.2 * s, z * 3.2) for x, z in f], .05, T((s * .5, .53, .5)) @ rz(-s * .75), GOLD, 3, False)
    return [p]


def duckbig():
    p = K("dc_duckbig"); Y, Y2, OR = 0xd99a10, 0xb8740a, 0xdc640c
    def body(q):
        q.ball(0, -.3, 1.12, 1.42, 1.8, 1.15, Y, seg=22, rings=14); q.ball(0, .55, 1.35, 1.12, 1.1, 1.05, Y, seg=18, rings=12); q.tube([(0, .75, 1.9), (0, .98, 2.6)], [.85, .7], Y, 0, 14); q.ball(0, 1.0, 2.9, .88, .88, .84, Y, seg=22, rings=14)
        q.tube([(0, -1.5, 1.5), (0, -1.98, 1.85), (0, -2.12, 2.25)], [.75, .45, .12], Y, 0, 12)
        for s in (-1, 1): q.ball(s * 1.3, -.35, 1.45, .24, .95, .56, Y, seg=16, rings=10, rot=rx(-.2)); q.ball(s * 1.24, -1.2, 1.72, .16, .4, .26, Y, seg=10, rot=rx(-.5))
    def groove(co, no): w = ss(1.3, 1.42, np.abs(co[:, 0])) * ss(.3, -.1, co[:, 1]); return .035 * w - .1 * w * ss(.55, 1, np.sin((co[:, 2] + co[:, 1] * .3) * 11)) - .03 * ss(.03, .0, np.abs(co[:, 0])) * ss(-.2, -.6, co[:, 1])
    p.clay(body, grad(Y2, Y, .0, 1.4, .05, 1.5), 9, 760, .085, 5, groove)
    def beak(q): q.ball(0, 1.86, 2.82, .46, .42, .13, seg=18); q.ball(0, 2.1, 2.88, .36, .26, .1, seg=14); q.ball(0, 1.75, 2.95, .2, .24, .13)
    p.clay(beak, OR, 9, 160, .045, 3); p.ball(0, 1.78, 2.66, .36, .38, .1, 0xc4500a, 9, 10, 5, rx(-.12)); p.ball(0, 1.84, 2.72, .36, .36, .05, 0x7c2418, 9, 10, 3)
    for s in (-1, 1): p.ball(s * .09, 2.08, 3.03, .03, .04, .02, 0x8c3a0a, 9, 5, 3); p.ball(s * .66, 1.62, 2.72, .17, .1, .12, 0xf58a8a, 9, 9, 5, rz(-s * .75)); p.tube([(s * .2, 1.66, 3.47), (s * .38, 1.6, 3.54), (s * .56, 1.47, 3.48)], [.02, .045, .02], 0xa8660c, 9, 5)
    for s in (-1, 1): M = rz(-s * .42); p.ball(s * .4, 1.68, 3.2, .21, .12, .25, 0xe9e9e4, 9, 11, 6, M); p.ball(s * .39, 1.77, 3.18, .125, .07, .165, 0x17191c, 5, 9, 5, M); p.ball(s * .39 - .05, 1.84, 3.26, .045, .025, .05, 0xffffff, 9, 6, 4)
    def bow(q):
        for s in (-1, 1): q.ball(s * .33, 1.6, 2.06, .3, .1, .19, rot=ry(-s * .25))
        q.ball(0, 1.68, 2.06, .1, .1, .11)
    p.clay(bow, 0xd8362c, 6, 150, .035, 2); p.tube([(0, 1.72, 1.98), (.12, 1.78, 1.76)], .012, 0xf4f1ea, 6, 3); p.box(.4, .025, .27, .14, 1.77, 1.62, 0xf4f1ea, 9, .012, rx(.2) @ ry(.15)); p.text("TUB?", .13, T((.14, 1.785, 1.62)) @ rx(.2) @ ry(.15), 0x2b6cb0, 0)
    # the little one that rides along
    def baby(q): q.ball(0, -.92, 2.48, .3, .36, .26, 0xeaa81c, seg=12); q.ball(0, -.72, 2.86, .23, .23, .22, 0xeaa81c, seg=12); q.tube([(0, -1.2, 2.55), (0, -1.36, 2.72)], [.12, .03], 0xeaa81c, 0, 8); q.tube([(0, -.75, 3.02), (.03, -.8, 3.16)], [.05, .015], 0xeaa81c, 0, 6)
    p.clay(baby, 0xe8a61c, 9, 170, .035, 3); p.ball(0, -.46, 2.82, .11, .11, .04, OR, 9, 8, 4)
    for s in (-1, 1): p.ball(s * .1, -.525, 2.92, .035, .025, .05, 0x17191c, 5, 6, 4)
    return [p]


def donut():
    a, b = K("da_donut"), K("dc_donut"); R, r, Z = 1.17, .455, 2.0; F = .8
    BITE = [(1.34, 3.0, .5), (.98, 3.33, .42), (1.56, 2.62, .36)]   # x, z, radius: somebody very large was here
    def inside(x, z): return any(math.hypot(x - bx, z - bz) < br for bx, bz, br in BITE)
    def ring(p, t0, t1, n, m, off, col, k, wavy=None):
        """A piece of torus skin (tube angle t0..t1, 0 = the front), without the bite; rows of (n + 1) points."""
        vs, fs = [], []
        ang = lambda i: i / n * TAU
        for i in range(n):
            e0, e1 = (wavy(ang(i)) if wavy else (t0, t1))
            for j in range(m + 1):
                t = e0 + (e1 - e0) * j / m; rr = r + off * (math.sin(PI * j / m) ** .35 if wavy else 1); q = R + rr * math.sin(t); vs.append((math.cos(ang(i)) * q, F * rr * math.cos(t), Z + math.sin(ang(i)) * q))
        bite = lambda v: inside(v[0], v[2])
        for i in range(n):
            for j in range(m): f = [i * (m + 1) + j, i * (m + 1) + j + 1, ((i + 1) % n) * (m + 1) + j + 1, ((i + 1) % n) * (m + 1) + j]; fs.append(f[::-1])
        me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); return p, me, col, k
    def put(p, me, col, k, cutter=True):
        o = p.obj(me, col, k)
        c = K("cut"); [c.lathe([(1e-5, -1), (br, -1), (br, 1), (1e-5, 1)], 0, 0, 14, T((bx, 0, bz)) @ rx(PI / 2)) for bx, bz, br in BITE]
        for q, _, _ in c.parts:
            m = o.modifiers.new("x", "BOOLEAN"); m.object = q; m.operation = "DIFFERENCE"; m.solver = "EXACT"; q.hide_render = True
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; me.set_sharp_from_angle(angle=.8); [bpy.data.objects.remove(q) for q, _, _ in c.parts]
    def dough(co, no):
        d = np.min([np.abs(np.hypot(co[:, 0] - bx, co[:, 2] - bz) - br) for bx, bz, br in BITE], 0); c = mix(rgb(0xc07a34)[None] * (1 + .12 * fbm(co, 2.5))[:, None], rgb(0xc8994e)[None], ss(.3, .12, np.abs(co[:, 1] + .03)) * .75); return mix(c, rgb(0xc49a5c)[None], d < .012)
    put(*ring(b, 0, TAU, 32, 11, 0, dough, 0)[0:4])
    drip = lambda t: (-1.45 - .2 * math.sin(t * 5 + 1) - .1 * math.sin(t * 9), 1.33 + .2 * math.sin(t * 7) + .14 * math.sin(t * 11 + 2))
    p, me, c, k = ring(a, 0, 0, 44, 9, .05, 0xffffff, 9, drip); put(p, me, c, k)
    RAIN = [0xff5c8a, 0xffc21f, 0x35c060, 0x2ea0e8, 0x9b5cf6, 0xfff6e4]; random.seed(8); n = 0; put_ = []
    while n < 34:
        t, u = random.random() * TAU, random.uniform(-.95, .85); q = R + (r + .055) * math.sin(u); x, z = math.cos(t) * q, Z + math.sin(t) * q
        if any(math.hypot(x - bx, z - bz) < br + .12 for bx, bz, br in BITE) or any(math.hypot(x - u_, z - v_) < .21 for u_, v_ in put_): continue
        put_.append((x, z))
        N = Vector((math.cos(t) * math.sin(u), math.cos(u) / F, math.sin(t) * math.sin(u))).normalized(); M = T((x, F * (r + .055) * math.cos(u), z)) @ N.to_track_quat("Z", "Y").to_matrix().to_4x4() @ rz(random.random() * PI) @ ry(PI / 2)
        b.lathe([(1e-5, -.12), (.04, -.095), (.04, .095), (1e-5, .12)], RAIN[n % 6], 9, 4, M); n += 1
    # the stand: a paper doily on a proper little pedestal
    b.box(1.24, 1.04, .1, 0, -.05, .05, stone(0x8a8d92, .5), 0, .025); b.lathe([(.5, .1), (.44, .16), (.2, .24), (.16, .34), (.24, .42), (.42, .46)], 0xb9bdc0, 3, 14, T((0, -.05, 0)))
    b.lathe([(1e-5, .46)] + [(.44, .46), (.62, .56), (.6, .57), (.43, .485), (1e-5, .485)], 0xf1ece0, 9, 18, T((0, -.05, 0)))
    for i in range(14): t = i / 14 * TAU; b.cyl(math.cos(t) * .6, -.05 + math.sin(t) * .6, .555, .075, .014, 0xf1ece0, 9, 6)
    b.box(.62, .03, .16, 0, .475, .2, 0xa87a34, 3, .01); b.text("DO NOT LICK", .085, T((0, .494, .2)), 0xfff2c8, 0)
    random.seed(3)
    for i in range(7): b.ball(random.uniform(-.5, .55), random.uniform(.2, .42), .11, .035, .03, .02, 0xd9a05b, 0, 5, 3)   # crumbs
    return [a, b]


def crystal():
    """Unlit: every facet carries its own light, from deep at the root to white-hot at the tip."""
    g = K("dg_crystal"); random.seed(21); L = Vector((-.45, .6, .65)).normalized()
    def shard(x, y, h, r, lean, yaw, col, tw):
        c, n = rgb(col), 6; M = T((x, y, -.04)) @ rz(yaw) @ ry(lean); vs, fs, cs = [], [], []
        rad = [r * random.uniform(.82, 1.15) for _ in range(n)]; top = [h * random.uniform(.66, .8) for _ in range(n)]; tip = Vector((random.uniform(-.25, .25) * r, random.uniform(-.25, .25) * r, h)); at = lambda i, z, k=1: Vector((math.cos(i / n * TAU + tw) * rad[i % n] * k, math.sin(i / n * TAU + tw) * rad[i % n] * k, z))
        def face(pts, tone):
            q = [M @ v for v in pts]; nn = (q[1] - q[0]).cross(q[2] - q[0]).normalized(); lit = .62 + .5 * max(-.35, nn.dot(L)) + tone; b = len(vs)
            for v, o in zip(q, pts): t = max(0, min(1, o.z / h)); vs.append(v); cs.append(np.clip(c * (.38 + .62 * t ** .6) * lit + max(0, lit - .8) * .55 + .16 * t ** 3, 0, 1))
            fs.append(tuple(range(b, b + len(q))))
        for i in range(n):
            a0, a1, b0, b1 = at(i, 0, .86), at(i + 1, 0, .86), at(i, top[i]), at(i + 1, top[(i + 1) % n]); e = .13
            face([a0.lerp(a1, e), a1.lerp(a0, e), b1.lerp(b0, e), b0.lerp(b1, e)], random.uniform(-.06, .08)); face([b0.lerp(b1, e), b1.lerp(b0, e), tip], random.uniform(.05, .2))
            face([a1.lerp(a0, e), at(i + 1, 0, .88), at(i + 1, top[(i + 1) % n], 1.01), b1.lerp(b0, e)], .38); c1 = at(i + 2, 0, .86); d1 = at(i + 2, top[(i + 2) % n])   # the bright worn edges
            face([at(i + 1, 0, .88), a1.lerp(c1, e), b1.lerp(d1, e), at(i + 1, top[(i + 1) % n], 1.01)], .38); face([b1.lerp(b0, e), at(i + 1, top[(i + 1) % n], 1.01), b1.lerp(d1, e), tip], .45)
        me = bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); arrc = np.array(cs); g.obj(me, lambda co, no: arrc, 0, False)
    C = [0xff62d2, 0x4fd8ff, 0xa06cff, 0x72f59a]
    shard(0, 0, 2.24, .23, .03, 0, C[0], .2)
    for k in range(6): a = k * 1.05 + .3; shard(math.cos(a) * .34, math.sin(a) * .34, 1.0 + .75 * ((k * 5) % 6) / 6, .165, .24 + .06 * (k % 2), a, C[(k + 1) % 4], k)
    for k in range(7): a = k * .9 + .1; shard(math.cos(a) * .5, math.sin(a) * .5, .34 + .1 * (k % 3), .085, .5, a, C[(k * 3) % 4], k)
    def rock(co, no): l = np.clip(no @ np.array(L), -.3, 1); return np.clip(rgb(0x4a3a78)[None] * (.75 + .6 * l)[:, None] + ss(.12, .2, co[:, 2])[:, None] * rgb(0x3a2f6a) * .5, 0, 1)
    me = bpy.data.meshes.new("m"); vs, fs, n = [(0, 0, .2)], [], 11
    for r, z in ((.38, .19), (.6, .0)): vs += [(math.cos(i / n * TAU) * r * random.uniform(.86, 1.06), math.sin(i / n * TAU) * r * random.uniform(.86, 1.06), z * random.uniform(.7, 1.2)) for i in range(n)]
    fs = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]
    tri = [t for f in fs for t in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])])]; me.from_pydata([vs[i] for t in tri for i in t], [], [(i * 3, i * 3 + 1, i * 3 + 2) for i in range(len(tri))]); me.update(); g.obj(me, rock, 0, False)
    return [g]


def sunflower():
    p = K("dc_sunflower"); random.seed(6); ST = 0x4f8a34
    def flower(x, y, h, R, tilt, yaw, face):
        base = Vector((x, y, h)); M = T(base) @ rz(yaw) @ rx(tilt)
        p.tube([(x * .72, y * .6 - .06, 0), (x * .8, y * .8 - .1, h * .35), (x * 1.02, y - .12, h * .75), (x, y - .1, h - .06), tuple(M @ Vector((0, -.02, 0)))], [.05, .042, .038, .04, .05], ST, 8, 6)
        for row, (n, r0, L, c0, c1, dy) in enumerate(((13, .1, R * 1.0, 0xc8700a, 0xe6a514, -.03), (13, .1, R * .84, 0xd0800c, 0xf0b828, .015))):
            for i in range(n):
                a = (i + row * .5) / n * TAU + random.uniform(-.06, .06); l = L * random.uniform(.93, 1.05); w = R * .2; lift = random.uniform(-.02, .07) + row * .02; pts = [(-.35 * w, r0), (.35 * w, r0), (w, l * .55), (0, l), (-w, l * .55)]
                vs = [(q[0], dy + lift * (q[1] / l) ** 2 - (0.03 if j in (2, 4) else 0), q[1]) for j, q in enumerate(pts)] + [(0, dy + lift * .3 + .012, l * .55)]
                fs = [(1, 0, 5), (2, 1, 5), (3, 2, 5), (4, 3, 5), (0, 4, 5)]; fs += [tuple(reversed(f)) for f in fs]
                me = bpy.data.meshes.new("m"); k = len(vs); me.from_pydata(vs + [(a_, b_ - .004, c_) for a_, b_, c_ in vs], [], fs[:5] + [tuple(k + i_ for i_ in f) for f in fs[5:]]); me.update(); G = np.array([mix(rgb(c0)[None], rgb(c1)[None], [min(1, (v[2] - r0) / (l * .5))])[0] for v in vs] * 2)
                p.obj(me, (lambda G: lambda co, no: G)(G), 6, False, 0, M @ ry(a))
        seeds = lambda co, no: np.where((np.arange(len(co)) % 2 == 0)[:, None], rgb(0x4a2a14), rgb(0x7a4a20)) * 1.0
        p.lathe([(R * .47, -.02), (R * .46, .03), (R * .36, .07), (R * .2, .085), (1e-5, .075)], seeds, 0, 14, M @ rx(-PI / 2)); p.lathe([(1e-5, -.09), (R * .3, -.07), (R * .42, -.02)], ST, 8, 9, M @ rx(-PI / 2))
        if face:   # it knows it is the tallest
            for s in (-1, 1): p.poly([(math.cos(t) * .085, math.sin(t) * .062) for t in [i / 8 * TAU for i in range(8)]], .03, M @ T((s * .1, .1, .035)), 0x15171c, 5); p.poly([(-.03, -.01), (-.005, -.02), (.02, .035), (-.005, .04)], .004, M @ T((s * .1 - .02, .118, .035)), 0x9fc4e8, 5, False)
            p.box(.06, .02, .02, *(M @ Vector((0, .1, .05))), 0x15171c, 5, 0, M.to_3x3().to_4x4()); p.tube([M @ Vector(v) for v in ((-.075, .092, -.055), (-.03, .1, -.09), (.04, .1, -.088), (.09, .092, -.04))], .011, 0xf6d9a0, 9, 4)
    flower(0, 0, 2.4, .42, .1, .1, True); flower(.6, -.3, 2.0, .38, .2, -.3, False); flower(-.5, -.25, 1.75, .36, .15, .35, False)
    for (b, yaw, l, w, lift, dr) in (((0, -.1, 1.15), .5, .52, .3, .3, .34), ((0, -.1, .85), 2.8, .52, .3, .28, .36), ((.52, -.3, .95), .1, .46, .27, .26, .32), ((.5, -.28, .7), 2.0, .4, .24, .2, .26), ((-.42, -.25, .85), 3.5, .46, .27, .26, .3), ((-.4, -.25, .55), 1.2, .4, .24, .2, .26)): p.leaf(b, yaw, l, w, lift, dr, 0x5f9a3a if yaw < 2 else 0x4f8a34, 8, 4)
    for x, y, r in ((0, -.06, .2), (.44, -.24, .17), (-.36, -.21, .17)): p.ball(x, y, 0, r, r, .07, 0x5a4030, 0, 8, 4)
    p.ball(.27, .16, 1.33, .045, .06, .04, 0xd8362c, 5, 8, 5); p.ball(.295, .215, 1.33, .022, .022, .022, 0x17191c, 5, 5, 3); [p.ball(.27 + s * .02, .15, 1.365, .01, .01, .006, 0x17191c, 5, 4, 3) for s in (-1, 1)]   # a ladybird on the leaf
    return [p]


def picnic():
    p = K("dc_picnic"); random.seed(12); n = 10; H = lambda x, y: .018 + .022 * (1 + noise.noise(Vector((x * 2.2, y * 2.2, 3)))) * ss1(max(abs(x), abs(y))) + (.05 * max(0, 1 - math.hypot(x + .95, y + .95) / .4))
    def ss1(t): return .35 + .65 * max(0, min(1, (t - .55) / .4))
    vs, fs, cs = [], [], []; at = lambda i, j: (-1 + 2 * i / n, -1 + 2 * j / n); R_, W_, M_ = rgb(0xac2820), rgb(0xc4bfb2), rgb(0xb8706a)
    for i in range(n):
        for j in range(n):
            c = R_ if i % 2 and j % 2 else W_ if not (i % 2 or j % 2) else M_; b = len(vs)   # proper gingham: red, white and the pink between
            for a, d in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): x, y = at(a, d); vs.append((x, y, H(x, y))); cs.append(c)
            fs.append((b, b + 1, b + 2, b + 3))
    for i in range(n):
        for a, d in (((i, 0), (i + 1, 0)), ((n, i), (n, i + 1)), ((i + 1, n), (i, n)), ((0, i + 1), (0, i))):
            b = len(vs); (x, y), (u, v) = at(*a), at(*d); vs += [(x, y, H(x, y)), (x, y, 0), (u, v, 0), (u, v, H(u, v))]; cs += [R_] * 4; fs.append((b, b + 1, b + 2, b + 3))
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); C = np.array(cs); p.obj(me, lambda co, no: C, 6, False)
    # the basket: woven bands, one lid open, a checked napkin and a baguette
    bx, by = .32, -.34; M = T((bx, by, .03)) @ rz(.25); WK, WD = 0xb98a4e, 0x8f6232
    prof = []; [prof.extend([(.2 + .008 * i, .02 + i * .05), (.222 + .008 * i, .045 + i * .05)]) for i in range(5)]; el = Matrix.Diagonal((1.25, .85, 1, 1))
    p.lathe([(1e-5, .0), (.19, .0)] + prof + [(.23, .28), (.215, .28), (.2, .2), (1e-5, .2)], lambda co, no: np.where((np.arange(len(co)) // 1 % 2 == 0)[:, None], rgb(WK), rgb(0xa27238)), 10, 18, M @ el)
    p.tube([M @ Vector(v) for v in ((0, .2, .2), (0, .2, .32), (0, .12, .41), (0, -.12, .41), (0, -.2, .32), (0, -.2, .2))], .016, WD, 10, 5)
    lid = [(.0, .0)] + [(math.cos(a) * .3, math.sin(a) * .2) for a in [-PI / 2 + i / 6 * PI for i in range(7)]]; p.poly(lid[1:], .025, M @ T((.0, 0, .295)) @ rx(-PI / 2), WK, 10); p.poly([(-x, z) for x, z in lid[1:]], .025, M @ T((-.03, 0, .3)) @ ry(.95) @ rx(-PI / 2), WK, 10)
    p.clay(lambda q: [q.ball(-.14, 0, .27, .1, .15, .07, 0, 0), q.ball(-.24, .06, .22, .07, .08, .09, 0, 0)], lambda co, no: np.where((np.floor(co[:, 0] * 22) + np.floor(co[:, 1] * 22) + np.floor(co[:, 2] * 22) % 2 > .5)[:, None] & (np.arange(len(co)) % 2 == 0)[:, None], rgb(0x2b6cb0), rgb(0xe9eef4)), 6, 60, .03, 1).data.transform(M)
    p.tube([M @ Vector(v) for v in ((-.1, -.04, .2), (-.2, -.07, .34), (-.3, -.1, .47))], [.045, .05, .025], 0xc98a40, 0, 7); [p.box(.06, .02, .012, *(M @ Vector((-.16 - i * .05, -.02 - i * .015, .315 + i * .055))), 0xf0d29a, 0, 0, M.to_3x3().to_4x4() @ ry(.5) @ rz(.6)) for i in range(2)]
    # watermelon: a wedge and the half it came from
    def melon(cx, cy, r, yaw, tilt, half):
        N = T((cx, cy, 0)) @ rz(yaw) @ rx(tilt); m = 10; arcs = [(math.cos(PI * i / m) * r, -math.sin(PI * i / m) * r) for i in range(m + 1)]; d = half
        for rr, y, c in ((1, 0, 0x2f7a3a), (.93, .003, 0xe9f0c8), (.86, .006, 0xe2433f)): q = [(x * rr, z * rr) for x, z in arcs]; [p.poly(q, .004, N @ T((0, s * (d + y), r)) @ (Matrix.Identity(4) if s > 0 else rz(PI)), c, 5 if c == 0xe2433f else 9, False) for s in (-1, 1)]
        vs = [(x, s * d, z) for s in (1, -1) for x, z in arcs]; me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], [(i, i + m + 1, i + m + 2, i + 1) for i in range(m)] + [(0, m, 2 * m + 1, m + 1)]); me.update(); G = lambda co, no: np.where((np.arange(len(co)) % 2 == 0)[:, None], rgb(0x2f7a3a), rgb(0x7db85a)); p.obj(me, G, 9, True, 0, N @ T((0, 0, r)), 0, .6)
        for x, z in ((-.45, -.25), (0, -.3), (.42, -.22), (-.2, -.55), (.22, -.58)): [p.ball(*(N @ Vector((x * r, s * (d + .008), r + z * r))), .01, .006, .016, 0x1d1512, 5, 4, 3) for s in (-1, 1)]
    melon(-.42, .32, .24, .5, .0, .05); melon(-.62, .02, .2, -.35, .0, .045)
    # plates, a sandwich with a bite in it, a cup, a thermos
    pl = lambda x, y: p.lathe([(1e-5, .045), (.1, .045), (.16, .07), (.165, .066), (.1, .035)], 0x9fd0e8, 9, 14, T((x, y, .01))); pl(.42, .42)
    S = T((.42, .42, .07)) @ rz(.6); tri = [(-.13, -.07), (.13, -.07), (.0, .12)]
    for z, th, c, g in ((.0, .03, 0xe8c48a, 1), (.024, .014, 0x6fae3a, 1.12), (.036, .012, 0xe2433f, 1.0), (.047, .012, 0xffcf4a, 1.08), (.066, .03, 0xe8c48a, 1)): p.poly([(x * g, y * g) for x, y in tri], th, S @ T((0, 0, z)) @ rx(-PI / 2), c, 0)
    p.tube([S @ Vector((0, 0, .07)), S @ Vector((0, 0, .16))], .005, 0xc9a26a, 10, 4); p.ball(*(S @ Vector((0, 0, .165))), .022, .022, .022, 0x6f8a2a, 5, 6, 4)
    p.lathe([(1e-5, .03), (.075, .03), (.078, .3), (.06, .33), (.06, .34), (1e-5, .34)], 0x2f7f8a, 1, 12, T((.78, .02, 0))); p.lathe([(.062, .33), (.066, .42), (.05, .435), (1e-5, .435)], 0xe9dcc0, 9, 10, T((.78, .02, 0))); p.lathe([(.08, .1), (.08, .14)], 0xf2b134, 9, 12, T((.78, .02, 0)))
    p.lathe([(1e-5, .03), (.04, .03), (.05, .12), (.045, .12), (.04, .1), (1e-5, .1)], 0xe8a030, 9, 9, T((.7, .24, 0))); p.lathe([(1e-5, .101), (.043, .101)], 0x7a4420, 5, 9, T((.7, .24, 0)))
    # the ants are leaving, with a strawberry
    p.clay(lambda q: [q.ball(-.66, .72, .1, .055, .045, .045, 0, 0), q.ball(-.71, .74, .1, .03, .03, .028, 0, 0)], 0xd8362c, 5, 60, .014, 1); [p.leaf((-.61, .7, .1), .4 + i * 1.5, .05, .03, .03, .01, 0x4f8a34, 8, 2) for i in range(4)]
    for i, (x, y) in enumerate(((-.71, .76), (-.62, .69), (-.46, .74), (-.3, .8), (-.14, .83))):
        a = 2.9; z = .045 + (.0 if i > 1 else .0); d = Vector((math.cos(a), math.sin(a), 0))
        for t, r in ((-.03, .019), (0, .012), (.026, .015)): p.ball(x + d.x * t, y + d.y * t, z + .012, r, r * .8, r * .8, 0x241a18, 5, 5, 3)
    return [p]


KINDS = dict(duckbig=duckbig, statue=statue, statue2=statue2, statue3=statue3, donut=donut, crystal=crystal, sunflower=sunflower, picnic=picnic)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); want = [a for a in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []) if a in KINDS] or list(KINDS)
    objs = [q.join() for k in want for q in KINDS[k]()]
    bake([o for o in objs if not o.name.startswith("dg_")], {"dc_duckbig": 1.2, "dc_donut": .8, "da_donut": .5, "dc_picnic": .25, "dc_sunflower": .3})
    write("mod-decor2.glb", objs)


if __name__ == "__main__": main()
