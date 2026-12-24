"""Architecture pieces and funny street landmarks, modelled in Blender (2026-12-24; the user: "use Blender... the goal is to
impress with this game").

    blender -b -P tools/city_models.py [-- preview.png]

Writes theme/assets/city.glb (packed by glb_pack.py; colours carry Cycles-baked occlusion, _MK = surface class as in prop_models):
    k_*   pieces hung on the real buildings around you by cft-world (KIT, facadeKit, roofKit): balcony, fire escape, outdoor
          staircase, bay window, cornice, shopfront posts, window boxes, dormers, water tanks, skylights, a roof terrace...
          Origin on the wall, x along it, +y (game -z) out of it; roof pieces stand on z = 0. White parts take the instance tint.
    h_* / hg_*   street landmarks for the decor layer (DECOR): the piece, and its glowing parts (drawn unlit)
Everything is modelled here from code: no outside models. Bump ?v= in loadCity after a re-run.
"""
import bpy, math, os, random, re, sys
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
import prop_models as pm
from prop_models import Prop
OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "city.glb")
random.seed(11)
W, IRON, WOOD = 0xffffff, 0x2a2d33, 0x9b6f43
T, Rot = Matrix.Translation, Matrix.Rotation
PI = math.pi


def ball(p, x, y, z, rx, ry, rz, col, k, seg=10, rings=6, rot=None):
    m = T((x, y, z)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((rx, ry, rz, 1))
    return p.lathe([(max(1e-5, math.sin(PI * i / rings)), -math.cos(PI * i / rings)) for i in range(rings + 1)], col, k, seg, m)


def cyl(p, x, y, z, r, h, col, k, seg=10, r2=None, rot=None):
    return p.lathe([(1e-5, 0), (r, 0), (r if r2 is None else r2, h), (1e-5, h)], col, k, seg, T((x, y, z)) @ (rot or Matrix.Identity(4)))


def poly(p, pts, thick, m, col, k):
    """A flat shape (x, z points) facing +y, `thick` deep."""
    n = len(pts); vs = [(x, thick / 2, z) for x, z in pts] + [(x, -thick / 2, z) for x, z in pts]
    fs = [tuple(reversed(range(n)))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    if area < 0: me.flip_normals()
    return p.obj(me, col, k, False, 0, m)


def disc(p, x, y, z, r, col, k, seg=14, t=.02, rz=None):
    return poly(p, [(math.cos(i / seg * 2 * PI) * r, math.sin(i / seg * 2 * PI) * (rz or r)) for i in range(seg)], t, T((x, y, z)), col, k)


def text(p, s, size, m, col, k, depth=.03):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = 2; cu.offset = size * .02
    o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return p.obj(me, col, k, False, 0, m @ Rot(PI, 4, "Z") @ Rot(PI / 2, 4, "X"))   # reads from the front (+y)


def rail(p, x0, x1, y, z, h, n, col, k, ends=0):
    """A wrought-iron railing along x: top and bottom rail, square bars; ends = depth of the returns to the wall."""
    p.box(x1 - x0, .05, .04, (x0 + x1) / 2, y, z + h, col, k, 0); p.box(x1 - x0, .03, .03, (x0 + x1) / 2, y, z + .1, col, k, 0)
    for i in range(n + 1): p.box(.022, .022, h, x0 + (x1 - x0) * i / n, y, z + h / 2, col, k, 0)
    if ends:
        for x in (x0, x1):
            p.box(.04, ends, .04, x, y - ends / 2, z + h, col, k, 0); p.box(.03, ends, .03, x, y - ends / 2, z + .1, col, k, 0)
            for i in range(1, 4): p.box(.022, .022, h, x, y - ends * i / 4, z + h / 2, col, k, 0)


# ------------------------------------------------------------------ on the walls
def balcony():
    p = Prop("k_balcony"); p.box(3.0, 1.05, .12, 0, .525, -.06, 0xb5aea2, 0, .02)
    rail(p, -1.46, 1.46, 1.0, 0, .95, 12, W, 3, .98)
    for x in (-1.15, 1.15): p.tube([(x, 0, -.62), (x, .28, -.42), (x, .72, -.14)], .035, W, 3, 4)
    for x in (-.98, -.49, 0, .49, .98): p.tube([(x, 1.02, .32), (x + .09, 1.02, .5), (x, 1.02, .68), (x - .09, 1.02, .5), (x, 1.02, .32)], .011, W, 3, 3)
    for x, c in ((-.9, 0xd4557a), (.8, 0xe08a2e)):   # flower pots somebody forgot to bring in
        cyl(p, x, .75, 0, .1, .2, 0xa85a3a, 0, 7, .13); ball(p, x, .75, .32, .17, .17, .15, 0x4f7f35, 8, 7, 4); ball(p, x + .06, .8, .42, .07, .07, .06, c, 8, 5, 3); ball(p, x - .08, .72, .4, .06, .06, .05, c, 8, 5, 3)
    return p


def escape():
    p = Prop("k_escape")
    for i in range(6): p.box(5.0, .11, .03, 0, .14 + i * .19, .085, W, 3, 0)
    rail(p, -2.48, 2.48, 1.15, .1, .95, 14, W, 3, 1.1)
    for x in (-2.2, 2.2): p.tube([(x, 0, -.5), (x, .9, .06)], .03, W, 3, 4)
    n = 11
    for i in range(n):
        f = (i + .5) / n; p.box(.30, .55, .03, -1.75 + 3.4 * f, .58, .1 + (i + 1) * 3.3 / (n + 1), W, 3, 0)
    for y in (.32, .85): p.tube([(-1.95, y, .1), (1.75, y, 3.3)], .035, W, 3, 4)
    p.tube([(-1.95, .85, 1.0), (1.75, .85, 4.2)], .022, W, 3, 4)
    for i in range(4): f = i / 3; p.box(.022, .022, .9, -1.85 + 3.5 * f, .85, .55 + 3.03 * f, W, 3, 0)
    return p


def stair():
    """The Montréal outdoor staircase: from a first-floor balcony (x = 0, z = 3.3) down along the wall, sweeping out at the foot."""
    p = Prop("k_stair"); n = 15; path = lambda t: (-t * 4.1, .55 + .75 * max(0, t - .45) ** 1.6, 3.3 * (1 - t))
    def edge(t, s, dz=0):
        a, b = path(max(0, t - .02)), path(min(1, t + .02)); dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); x, y, z = path(t); return (x - dy / L * s, y + dx / L * s, z + dz)
    for i in range(n):
        t = (i + .7) / n; a, b = edge(t, -.45), edge(t, .45); an = math.atan2(b[1] - a[1], b[0] - a[0]); p.box(.92, .29, .04, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 3.3 - (i + 1) * 3.3 / (n + 1), 0x8a6a48, 10, 0, Rot(an, 4, "Z"))
    for s in (-.46, .46):
        p.tube([edge(i / 8, s, -.1) for i in range(9)], .045, W, 3, 4); p.tube([edge(i / 8, s, .92) for i in range(9)], .028, W, 3, 5)
        for i in range(12): t = (i + .5) / 12; x, y, z = edge(t, s, .4); p.box(.02, .02, 1.04, x, y, z, W, 3, 0)
    x, y, z = edge(1, .46, .95); p.tube([(x, y, z), (x - .16, y, z + .02), (x - .2, y, z - .14), (x - .08, y, z - .14)], .026, W, 3, 5)
    return p


def ac():
    p = Prop("k_ac"); p.box(.66, .55, .42, 0, .27, .21, 0xd9d8d2, 9, .015); p.box(.56, .02, .32, 0, .55, .21, 0x5d6066, 3, 0)
    for i in range(5): p.box(.54, .02, .015, 0, .565, .09 + i * .06, 0xb9b8b2, 9, 0)
    p.tube([(-.25, .45, 0), (-.25, 0, -.3)], .015, IRON, 3, 4); p.tube([(.25, .45, 0), (.25, 0, -.3)], .015, IRON, 3, 4); return p


def pipe():
    p = Prop("k_pipe"); p.lathe([(.05, 0), (.05, 1)], W, 3, 6, T((0, .1, 0)));  p.box(.2, .18, .035, 0, .1, .955, W, 3, 0); p.box(.15, .15, .006, 0, .08, .33, W, 3, 0); p.box(.15, .15, .006, 0, .08, .66, W, 3, 0); return p


def pilaster(p, x):
    """Between two shopfront bays: a panelled timber pilaster with a capital and the console that carries the fascia."""
    p.box(.30, .15, .5, x, .075, .25, W, 9, 0); p.box(.22, .11, 2.1, x, .055, 1.55, W, 9, 0); p.box(.12, .02, 1.7, x, .115, 1.5, W, 9, 0); p.box(.30, .17, .06, x, .085, 2.62, W, 9, 0)
    for i in range(3): p.box(.2, .11 + .07 * i, .15, x, (.11 + .07 * i) / 2, 2.8 + .15 * i, W, 9, 0)
    ball(p, x, .13, 2.86, .06, .05, .06, 0xc9a24a, 3, 5, 3)


def front():
    """One 3.6 m shopfront bay: fascia, dentils, a lamp, a pilaster at each end (the next bay's falls on the same spot)."""
    p = Prop("k_front"); pilaster(p, -1.8); pilaster(p, 1.8); p.box(3.6, .24, .06, 0, .12, 3.25, W, 9, 0); p.box(3.6, .32, .05, 0, .16, 3.31, W, 9, 0); p.box(3.6, .12, .05, 0, .06, 2.83, W, 9, 0)
    for i in range(9): p.box(.16, .08, .07, -1.6 + i * .4, .17, 3.185, W, 9, 0)
    p.tube([(0, .02, 3.62), (0, .2, 3.78), (0, .46, 3.74), (0, .54, 3.6)], .018, IRON, 3, 5); p.lathe([(.03, 3.6), (.06, 3.57), (.17, 3.44), (.165, 3.435), (.05, 3.55)], IRON, 3, 10, T((0, .54, 0))); return p


def cornice():
    """1.2 m of ornate cornice, top at z = 0: brackets, dentils, a crown moulding."""
    p = Prop("k_cornice"); p.box(1.2, .55, .07, 0, .275, .035, W, 0, 0); p.box(1.2, .47, .08, 0, .235, -.04, W, 0, 0); p.box(1.2, .12, .1, 0, .06, -.62, W, 0, 0); p.box(1.2, .16, .07, 0, .08, -.115, W, 0, 0)
    for i in range(6): p.box(.1, .1, .1, -.5 + i * .2, .2, -.13, W, 0, 0)
    x = .3
    for x in (-.3, .3): p.box(.15, .38, .1, x, .19, -.23, W, 0, 0); p.box(.13, .27, .12, x, .135, -.34, W, 0, 0); p.box(.11, .17, .16, x, .085, -.48, W, 0, 0)
    p.box(.32, .03, .26, 0, .015, -.38, W, 0, .01); return p


def winbox():
    p = Prop("k_winbox"); p.box(1.5, .26, .22, 0, .16, -.02, 0x6e4a30, 10, .012)
    for x in (-.55, .55): p.box(.04, .2, .16, x, .11, -.2, IRON, 3, 0)
    C = (0xe0466a, 0xf2f0ea, 0xf0b52e, 0xd86aa8, 0x8a5ad0)
    for i in range(6): ball(p, -.62 + i * .25, .17, .14, .17, .15, .13, (0x4c7a34, 0x5d8a3c)[i % 2], 8, 5, 3)
    for i in range(12): ball(p, -.68 + i * .124, .17 + .09 * math.sin(i * 2.1), .24 + .05 * math.sin(i * 1.3), .062, .062, .055, C[i % 5], 8, 4, 2)
    for i in range(5): p.leaf((-.6 + i * .3, .26, .1), PI / 2 + .3 * math.sin(i * 3), .3, .11, .02, .34, 0x4c7a34, 8, 3)
    return p


def baywin():
    """One storey of a bay window (2.5 m wide, 0.8 m out, 3.3 m tall): three sashes, panels below, a moulding on top."""
    p = Prop("k_baywin"); D = .8; pts = [(-1.25, 0), (-.72, D), (.72, D), (1.25, 0)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); m = T((x0, y0, 0)) @ Rot(a, 4, "Z")
        def b(sx, sy, sz, x, y, z, c, k): q = m @ Vector((x, y, z)); p.box(sx, sy, sz, *q, c, k, 0, Rot(a, 4, "Z"))
        b(L, .08, .85, L / 2, -.04, .425, W, 10); b(L - .3, .03, .5, L / 2, .015, .45, W, 10); b(L, .08, .5, L / 2, -.04, 3.05, W, 10); b(L - .12, .02, 1.95, L / 2, -.05, 1.83, 0x3a4a58, 2)
        for x in (.06, L - .06): b(.12, .1, 2.0, x, -.03, 1.82, W, 10)
        b(L, .07, .05, L / 2, -.02, 1.86, W, 10); b(L + .04, .16, .06, L / 2, .02, .88, W, 10); b(L + .08, .22, .09, L / 2, .04, 3.2, W, 10)
        b(L - .3, .012, .5, L / 2, -.032, 2.52, 0xd9cfae, 6)   # a half-drawn blind
    for z in (.02, 3.27): poly(p, [(x, y) for x, y in pts], .06, T((0, 0, z)) @ Rot(-PI / 2, 4, "X") @ Matrix.Diagonal((1, 1, -1, 1)), W, 10)
    baycap(p, 3.3); baybase(p); return p


def baycap(p, z0):
    """The little roof; between two storeys only its rim shows, as a moulding."""
    pts = [(-1.36, -.02), (-.78, .92), (.78, .92), (1.36, -.02)]; vs = [(x, y, z0) for x, y in pts] + [(x * .5, y * .45, z0 + .75) for x, y in pts] + [(0, -.02, z0 + 1.35)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], [(0, 4, 5, 1)[::-1], (1, 5, 6, 2)[::-1], (2, 6, 7, 3)[::-1], (4, 8, 5)[::-1], (5, 8, 6)[::-1], (6, 8, 7)[::-1]]); me.update(); p.obj(me, 0x4f6f68, 3, False)
    ball(p, 0, .02, z0 + 1.42, .07, .07, .1, 0xc9a24a, 3, 6, 4)


def baybase(p):
    pts = [(-1.25, 0), (-.72, .8), (.72, .8), (1.25, 0)]
    for a, b, z0, z1 in ((1.0, .82, 0, -.22), (.76, .5, -.22, -.55), (.44, .2, -.55, -.85)):
        vs = [(x * a, y * a, z0) for x, y in pts] + [(x * b, y * b, z1) for x, y in pts] ; me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (4, 7, 6, 5)]); me.update(); me.flip_normals(); p.obj(me, W, 0, False)


# ------------------------------------------------------------------ on the roofs
def dormer():
    """Sits in a pitched roof: front window at y = 0 facing +y, runs 2.4 m back into the slope."""
    p = Prop("k_dormer"); p.box(1.7, 2.4, 1.5, 0, -1.2, .75, W, 10, 0); p.box(1.0, .03, 1.05, 0, .01, .78, 0x35424e, 2, 0)
    for x in (-.55, .55): p.box(.1, .07, 1.2, x, .03, .8, W, 9, 0)
    for z in (.22, .8, 1.36): p.box(1.2, .08, .08 if z != .8 else .05, 0, .035, z, W, 9, 0)
    p.box(.05, .06, 1.1, 0, .03, .8, W, 9, 0)
    for s in (-1, 1): p.box(1.32, 2.7, .08, s * .52, -1.1, 1.83, 0x5b4a44, 0, 0, Rot(s * .72, 4, "Y"))
    poly(p, [(-.85, 1.5), (.85, 1.5), (0, 2.22)], .04, T((0, .0, 0)), W, 10); ball(p, 0, .24, 2.3, .06, .06, .09, 0xc9a24a, 3, 6, 4); return p


def shift(p, n0, m):
    """Move the parts added since part n0."""
    for o, _, _ in p.parts[n0:]: o.data.transform(m)


def tank():
    """A water tank on its stair hut."""
    p = Prop("k_tank"); n = 12
    for i in range(n):
        a = i / n * 2 * PI; p.box(.46, .06, 2.2, math.cos(a) * 1.0, math.sin(a) * 1.0, 2.3, (0x8a5f3e, 0x7a5236, 0x966a46)[i % 3], 10, 0, Rot(a + PI / 2, 4, "Z"))
    for z in (1.45, 1.95, 2.5, 3.1): p.lathe([(1.045, z), (1.06, z), (1.06, z + .05), (1.045, z + .05)], IRON, 3, 14)
    p.lathe([(1.2, 3.36), (.6, 3.86), (0.0001, 4.2)], 0x5c4634, 10, 12); ball(p, 0, 0, 4.24, .09, .09, .09, IRON, 3, 7, 4)
    for x in (-.62, .62):
        for y in (-.62, .62): p.box(.09, .09, 1.2, x, y, .6, IRON, 3, 0)
        p.box(.08, 1.6, .1, x, 0, 1.18, IRON, 3, 0); p.tube([(x, -.62, .1), (x, .62, 1.1)], .025, IRON, 3, 4)
    p.box(1.7, .08, .08, 0, .62, 1.14, IRON, 3, 0); p.box(1.7, .08, .08, 0, -.62, 1.14, IRON, 3, 0)
    for s in (-.16, .16): p.box(.03, .03, 3.3, s, 1.14, 1.7, IRON, 3, 0)
    for i in range(6): p.box(.32, .025, .025, 0, 1.14, .3 + i * .5, IRON, 3, 0)
    shift(p, 0, T((0, 0, 2.5)) @ Matrix.Diagonal((1, 1, .8, 1))); hut(p); return p


def skylight():
    p = Prop("k_sky"); p.box(2.4, 1.5, .28, 0, 0, .14, 0x8a8f94, 3, .01)
    for i in range(4): p.box(.55, 1.36, .03, -.87 + i * .58, 0, .42, 0x6f9ab0, 2, 0, Rot(.2, 4, "X")); p.box(.05, 1.42, .06, -1.16 + i * .58, 0, .43, W, 9, 0, Rot(.2, 4, "X"))
    p.box(.05, 1.42, .06, 1.16, 0, .43, W, 9, 0, Rot(.2, 4, "X")); p.box(2.4, .06, .34, 0, -.7, .4, 0x8a8f94, 3, 0); return p


def cond(p):
    p.box(1.5, .95, .95, 0, 0, .62, 0xc9ccc9, 9, .02)
    for x in (-.55, .55): p.box(.1, 1.1, .15, x, 0, .075, 0x5a5f63, 0, 0)
    for x in (-.37, .37):
        p.lathe([(.31, 1.09), (.33, 1.09), (.33, 1.16), (.3, 1.16)], 0x55595d, 3, 12, T((x, 0, 0))); disc_top(p, x, 0, 1.105, .3, 0x25282b)
        for i in range(4): p.box(.27, .09, .012, x + math.cos(i * PI / 2) * .14, math.sin(i * PI / 2) * .14, 1.125, 0x8a8f94, 3, 0, Rot(i * PI / 2, 4, "Z") @ Rot(.3, 4, "X"))
    for i in range(7): p.box(1.3, .02, .05, 0, .485, .3 + i * .1, 0x9a9e9b, 9, 0)
    p.tube([(.75, -.2, .4), (1.1, -.2, .4), (1.15, -.2, .1), (1.15, -.2, 0)], .05, 0xb5794a, 3, 6)


def disc_top(p, x, y, z, r, col, seg=10):
    me = bpy.data.meshes.new("m"); me.from_pydata([(x + math.cos(i / seg * 2 * PI) * r, y + math.sin(i / seg * 2 * PI) * r, z) for i in range(seg)], [], [tuple(range(seg))]); me.update(); return p.obj(me, col, 0, False)


def vents(p):
    p.lathe([(.14, 0), (.14, .7), (.26, .72), (.3, .85), (.26, .98), (.1, 1.06), (0.0001, 1.07)], 0xb4b8ba, 3, 12)
    for i in range(8): a = i / 8 * 2 * PI; p.box(.02, .1, .24, math.cos(a) * .29, math.sin(a) * .29, .85, 0x8d9294, 3, 0, Rot(a + .6, 4, "Z"))
    p.tube([(.8, .2, 0), (.8, .2, .8), (.8, .38, .98), (.8, .58, .9)], .09, 0x9aa0a4, 3, 8); cyl(p, .45, -.5, 0, .06, .55, 0x70757a, 3, 7); cyl(p, .7, -.55, 0, .05, .4, 0x70757a, 3, 7); dish(p)


def hut(p):
    p.box(2.6, 3.0, 2.4, 0, 0, 1.2, 0xb0a294, 0, 0); p.box(2.9, 3.3, .14, 0, 0, 2.47, 0x5d5a57, 0, .01); p.box(.95, .06, 2.0, .3, 1.51, 1.0, 0x7a3b30, 9, .01); p.box(.1, .08, 2.1, -.23, 1.52, 1.05, W, 9, 0); p.box(.1, .08, 2.1, .83, 1.52, 1.05, W, 9, 0); p.box(1.15, .08, .1, .3, 1.52, 2.08, W, 9, 0)
    ball(p, .65, 1.57, 1.0, .04, .04, .04, 0xc9a24a, 3, 6, 4); p.box(.55, .05, .45, -.8, 1.51, 1.5, 0x35424e, 2, 0); p.box(.5, .4, .25, -.8, 1.7, .125, 0x6f8a52, 8, 0)


def dish(p):
    D = T((-.75, -.15, 0)); p.box(.5, .5, .06, -.75, -.15, .03, 0x70757a, 3, 0); cyl(p, -.75, -.15, 0, .035, .8, 0x70757a, 3, 7); m = D @ T((0, .1, 1.05)) @ Rot(-1.05, 4, "X")
    p.lathe([(0.0001, 0), (.22, .03), (.4, .11), (.52, .21), (.53, .2), (.4, .08), (.22, 0), (0.0001, -.03)], 0xd8dad8, 9, 14, m); q = [m @ Vector(v) for v in ((.45, 0, .16), (0, 0, .52), (-.45, 0, .16))]; p.tube(q, .014, 0x70757a, 3, 4); ball(p, *(m @ Vector((0, 0, .52))), .06, .06, .06, 0x33373d, 9, 6, 4)


def antenna(p):
    cyl(p, 0, 0, 0, .03, 3.2, 0x9a9ea2, 3, 6)
    for i, (z, L) in enumerate(((3.1, .5), (2.95, .7), (2.8, .9), (2.65, 1.1))): p.box(.02, .02, .02, 0, 0, z, 0x9a9ea2, 3, 0); p.box(L, .016, .016, 0, .28 - i * .2, 2.95, 0xb9bdc0, 3, 0)
    p.box(.025, 1.0, .025, 0, 0, 2.95, 0xb9bdc0, 3, 0)
    for a in (0, 2.1, 4.2): p.tube([(0, 0, 2.2), (math.cos(a) * 1.1, math.sin(a) * 1.1, 0)], .008, 0x55595d, 3, 3)
    ball(p, 0, .02, 3.32, .12, .16, .11, 0x6d7480, 7, 7, 5); ball(p, 0, .16, 3.44, .07, .07, .07, 0x4f5662, 7, 6, 4); p.box(.03, .06, .02, 0, .25, 3.44, 0xe0a23a, 9, 0)   # a pigeon with a view


def plant():
    """The working corner of a roof: air conditioning, vents, a dish and an aerial, about 2 m round."""
    p = Prop("k_plant"); cond(p); shift(p, 0, T((-.7, 1.0, 0))); n = len(p.parts); vents(p); shift(p, n, T((0, -.75, 0))); n = len(p.parts); antenna(p); shift(p, n, T((1.05, .75, 0)) @ Matrix.Diagonal((.7, .7, 1, 1))); return p


def chimney():
    p = Prop("k_chimney"); p.box(1.15, .62, 2.0, 0, 0, .4, W, 0, 0); p.box(1.3, .76, .12, 0, 0, 1.3, W, 0, .01); p.box(1.22, .69, .1, 0, 0, 1.42, 0x8f8a82, 0, 0)
    for i in range(7): p.box(1.17, .64, .018, 0, 0, -.45 + i * .26, 0x7a6a60, 0, 0)
    for x, h in ((-.36, .5), (0, .62), (.36, .45)): p.lathe([(.12, 1.46), (.13, 1.5), (.095, 1.56), (.09, 1.46 + h - .06), (.12, 1.46 + h), (.08, 1.46 + h), (.07, 1.5 + h * .3)], 0xb8653f, 0, 9, T((x, 0, 0)))
    return p


def parapet():
    """1 m of low wall round a flat roof (scaled along x): outer face at y = 0, coping stones on top."""
    p = Prop("k_parapet"); p.box(1.0, .22, .5, 0, -.11, .25, W, 0, 0); p.box(1.0, .34, .08, 0, -.11, .54, 0xd8d2c6, 0, 0); return p


def terrace():
    p = Prop("k_terrace")
    for i in range(9): p.box(3.8, .3, .06, 0, -1.3 + i * .325, .1, (0xa87c50, 0x9a6f45, 0xb38657)[i % 3], 10, 0)
    cyl(p, -1.0, .1, .12, .035, 2.3, 0xe6e0d2, 9, 6); p.lathe([(1.3, 2.1), (.7, 2.4), (.0001, 2.62)], 0xe0533f, 6, 8, T((-1.0, .1, 0))); cyl(p, -1.0, .1, .8, .5, .05, 0xe6e0d2, 9, 12)
    for a in (.4, 2.2, 4.4):
        x, y = -1.0 + math.cos(a) * .95, .1 + math.sin(a) * .85; p.box(.42, .42, .05, x, y, .52, 0x3f8f8a, 9, 0, Rot(a, 4, "Z")); p.box(.05, .42, .45, x + math.cos(a) * .2, y + math.sin(a) * .2, .78, 0x3f8f8a, 9, 0, Rot(a, 4, "Z"))
        for u in (-.17, .17): p.box(.03, .4, .4, x + u * math.cos(a), y + u * math.sin(a), .32, IRON, 3, 0, Rot(a, 4, "Z"))
    p.lathe([(.75, .13), (.88, .2), (.9, .34), (.82, .44), (.7, .42), (.68, .3)], 0x58b8e0, 9, 14, T((1.0, -.35, 0))); disc_top(p, 1.0, -.35, .36, .72, 0x7fd0e8, 12)
    ball(p, 1.05, -.35, .46, .26, .34, .12, 0xf27aa8, 9, 9, 5); p.tube([(1.05, -.05, .5), (1.05, .06, .75), (1.05, -.02, .92), (1.05, .1, .96)], .05, 0xf27aa8, 9, 6); p.box(.05, .1, .05, 1.05, .17, .94, 0x222222, 9, 0)
    cyl(p, 1.45, .95, .12, .2, .55, 0x33373d, 3, 8); p.lathe([(.3, .7), (.32, .8), (.26, .95), (.0001, 1.0)], 0xb4332a, 9, 10, T((1.45, .95, 0))); return p


def tooth():
    p = Prop("k_tooth"); p.box(.05, 1.3, .05, 0, .65, .72, IRON, 3, 0); p.tube([(0, 0, .35), (0, .5, .68)], .02, IRON, 3, 4)
    ball(p, 0, .85, .15, .34, .40, .34, 0xf7f5ee, 9, 12, 8)
    for x, y in ((-.14, .65), (.14, .65), (-.14, 1.05), (.14, 1.05)): p.lathe([(.18, .1), (.15, -.2), (.06, -.5), (.0001, -.54)], 0xf7f5ee, 9, 8, T((x, y, 0)))
    for y in (.65, 1.05): ball(p, 0, y, .42, .26, .17, .14, 0xf7f5ee, 9, 8, 5)
    for s in (-1, 1): ball(p, s * .33, .72, .18, .03, .06, .08, 0x23262b, 9, 7, 5); ball(p, s * .33, .98, .18, .03, .06, .08, 0x23262b, 9, 7, 5); p.box(.03, .16, .04, s * .35, .85, .0, 0xd0486a, 9, 0)
    for s in (-1, 1):   # it reads the small print
        for y in (.68, 1.02): p.tube([(s * .37, y + math.cos(a) * .15, .18 + math.sin(a) * .15) for a in [i / 8 * 2 * PI for i in range(9)]], .03, 0xe8402f, 9, 4)
    return p


KIT = (balcony, escape, stair, ac, pipe, front, cornice, winbox, baywin, dormer, tank, skylight, plant, chimney, parapet, terrace, tooth)


# ------------------------------------------------------------------ street landmarks: (piece, glowing parts)
def bulbs(g, pts, r=.05, cols=(0xffd98a,)):
    for i, q in enumerate(pts): ball(g, *q, r, r, r, cols[i % len(cols)], 0, 5, 3)


def sag(a, b, n, drop): a, b = Vector(a), Vector(b); return [tuple(a.lerp(b, i / n) - Vector((0, 0, drop * 4 * (i / n) * (1 - i / n)))) for i in range(n + 1)]


def wheel(p, x, y, r=.38):
    m = T((x, y, r)) @ Rot(PI / 2, 4, "Y"); p.lathe([(.0001, -.12), (r * .8, -.12), (r, -.08), (r, .08), (r * .8, .12), (.0001, .12)], 0x1b1d20, 9, 14, m); p.lathe([(.0001, -.13), (r * .5, -.13), (r * .5, .13), (.0001, .13)], 0xc3c7ca, 3, 10, m)


def truck():
    p, g = Prop("h_truck"), Prop("hg_truck"); C, D = 0xf06a4a, 0xf7efe0
    # it stands along x; the counter faces +y
    p.box(4.0, 2.0, 1.15, -.3, 0, 1.0, C, 1, .06); p.box(4.0, 2.0, 1.25, -.3, 0, 2.15, D, 1, .06); p.box(4.1, 2.08, .1, -.3, 0, 1.58, 0xffffff, 1, .02)
    p.box(1.25, 1.9, .85, 2.25, 0, .9, C, 1, .1); p.box(1.0, 1.84, .8, 2.1, 0, 1.65, D, 1, .1); p.box(.05, 1.55, .6, 2.62, 0, 1.68, 0x2c3a44, 2, .02); p.box(.6, 1.88, .5, 2.15, 0, 1.7, 0x2c3a44, 2, .02)
    for x in (-1.6, 2.0):
        for y in (-.92, .92): wheel(p, x, y)
    for y in (-.6, .6): ball(g, 2.88, y, .95, .05, .15, .15, 0xfff1c4, 0, 8, 5)
    p.box(.08, 1.9, .16, 2.9, 0, .52, 0xb9bdc0, 3, .02)
    p.box(2.5, .1, .95, -.5, .97, 2.2, 0x3a2a22, 0, .01); g.box(2.3, .02, .8, -.5, 1.02, 2.22, 0xffc978, 0, 0); p.box(2.7, .5, .06, -.5, 1.25, 1.7, 0xd9dcde, 3, .01)
    for i in range(9): p.box(.3, .95, .03, -1.7 + i * .3, 1.45, 2.88, (0xe23a3a, 0xffffff)[i % 2], 6, 0, Rot(-.32, 4, "X"))
    ball(p, -.9, 1.14, 2.28, .2, .14, .24, 0xd99a6a, 4, 9, 6); p.lathe([(.18, 2.45), (.2, 2.6), (.26, 2.75), (.0001, 2.82)], 0xffffff, 6, 9, T((-.9, 1.14, 0))); p.box(.5, .2, .3, -.9, 1.13, 1.93, 0xffffff, 6, .04); p.box(.24, .06, .06, -.9, 1.27, 2.23, 0x4a2a18, 7, .02)   # the cook, moustache first
    # the giant poutine on the roof
    p.lathe([(.55, 2.8), (.85, 3.6), (.8, 3.6), (.5, 2.86)], 0xe23a3a, 9, 14, T((-.6, 0, 0))); random.seed(4)
    for i in range(22): a, r = i * 2.4, .1 + .6 * math.sqrt(i / 22); p.box(.12, .12, .95, -.6 + math.cos(a) * r, math.sin(a) * r, 3.65 + .12 * math.sin(i * 1.7), (0xf0b93a, 0xe8a82e)[i % 2], 0, .01, Rot(math.cos(a) * r * .7, 4, "Y") @ Rot(-math.sin(a) * r * .7, 4, "X"))
    for i in range(7): ball(p, -.6 + math.cos(i * 2.4) * .4, math.sin(i * 2.4) * .4, 4.05 + .05 * (i % 3), .14, .13, .1, 0xfbf6e6, 9, 6, 4)
    p.lathe([(.45, 4.12), (.62, 3.98), (.6, 3.86), (.3, 3.98), (.0001, 4.16)], 0x7a4420, 5, 11, T((-.6, 0, 0)))
    for s in (-.16, .16): ball(p, -.6 + s, .72, 3.3, .08, .05, .1, 0xffffff, 9, 7, 5); ball(p, -.6 + s, .765, 3.29, .04, .03, .05, 0x15171a, 9, 6, 4)
    text(g, "POUTINE", .52, T((-.5, 1.03, 1.25)), 0xfff2c8, 0, .02); bulbs(g, sag((-2.2, 1.05, 2.98), (1.6, 1.05, 2.98), 12, .1), .055, (0xffd36a, 0xff7a6a, 0x7ae0ff)); return p, g


def newsstand():
    p, g = Prop("h_stand"), Prop("hg_stand"); G = 0x2f5d50
    p.box(2.8, 1.3, .12, 0, 0, .06, 0x5a5f5c, 0, .01); p.box(2.7, .08, 2.2, 0, -.6, 1.2, G, 9, .01); p.box(.08, 1.2, 2.2, -1.31, 0, 1.2, G, 9, .01); p.box(.08, 1.2, 2.2, 1.31, 0, 1.2, G, 9, .01); p.box(2.7, .5, .9, 0, .35, .55, G, 9, .02)
    p.lathe([(1.75, 2.3), (1.72, 2.42), (1.2, 2.62), (.55, 2.78), (.5, 3.0), (.0001, 3.2)], 0x3f7a68, 3, 8, Rot(PI / 8, 4, "Z") @ Matrix.Diagonal((1, .62, 1, 1))); ball(p, 0, 0, 3.26, .09, .09, .13, 0xc9a24a, 3, 7, 5)
    cs = (0xe8453c, 0xf2b134, 0x3f8fd0, 0xf4f1ea, 0xd86aa8, 0x57b06a, 0x8a5ad0)
    for r in range(3):
        for i in range(8): p.box(.28, .02, .36, -1.1 + i * .315, .02 - r * .16, 1.2 + r * .36, cs[(i * 3 + r * 2) % 7], 0, 0, Rot(.3, 4, "X"))
    for i in range(6): p.box(.36, .28, .06 + .03 * (i % 3), -1.05 + i * .42, .38, 1.04, 0xe9e4d4, 0, 0); p.box(.25, .2, .01, -1.05 + i * .42, .38, 1.08 + .03 * (i % 3) - .005, cs[i], 0, 0)
    for i in range(3): p.box(.03, .02, .5, -1.0 + i * 1.0, .62, .55, 0x24483e, 9, 0)
    ball(p, .55, -.15, 1.75, .17, .16, .19, 0x8a8f98, 7, 9, 6)   # the raccoon who runs it
    for s in (-1, 1): ball(p, .55 + s * .12, -.15, 1.93, .05, .03, .06, 0x6d727b, 7, 6, 4); ball(p, .55 + s * .07, -.0, 1.78, .055, .03, .04, 0x1b1d20, 7, 6, 4); ball(p, .55 + s * .07, .03, 1.78, .015, .015, .015, 0xffffff, 9, 4, 3)
    ball(p, .55, .02, 1.7, .05, .07, .04, 0xe6e6e6, 7, 6, 4); ball(p, .55, .09, 1.71, .02, .02, .02, 0x111111, 9, 5, 3); p.box(.44, .28, .4, .55, -.2, 1.42, 0xd9a032, 6, .05)
    p.box(1.6, .07, .46, 0, .98, 2.66, 0x24483e, 9, .02); text(g, "NEWS", .4, T((0, 1.02, 2.66)), 0xffe9a8, 0, .02); bulbs(g, [(-1.0, .5, 2.22), (0, .5, 2.22), (1.0, .5, 2.22)], .07); return p, g


def fountain():
    p, g = Prop("h_fountain"), Prop("hg_fountain"); S, S2 = 0xb9b1a2, 0xa39b8c
    p.lathe([(2.1, 0), (2.1, .12), (1.98, .16), (1.95, .42), (2.1, .48), (2.1, .58), (1.8, .58), (1.78, .3), (.0001, .3)], S, 0, 24); disc_top(p, 0, 0, .5, 1.79, 0x4f9ab8, 24)
    p.lathe([(.5, .3), (.42, .6), (.3, .7), (.26, 1.2), (.4, 1.3), (1.0, 1.5), (1.05, 1.62), (.95, 1.6), (.3, 1.5), (.0001, 1.5)], S2, 0, 16); disc_top(p, 0, 0, 1.585, .92, 0x6fb4cc, 16)
    B = 0x6f9a86; ball(p, 0, -.05, 2.12, .42, .62, .44, B, 3, 12, 8); ball(p, 0, .42, 2.68, .26, .28, .28, B, 3, 11, 7); p.box(.5, .5, .1, 0, -.68, 2.1, B, 3, .03, Rot(.35, 4, "X")); p.lathe([(.09, 0), (.05, .16), (.0001, .2)], 0xc9a24a, 3, 7, T((0, .66, 2.66)) @ Rot(-PI / 2, 4, "X"))   # His Majesty the Pigeon
    for s in (-1, 1):
        ball(p, s * .4, -.1, 2.15, .1, .5, .3, 0x5c8573, 3, 9, 6, Rot(.2, 4, "X")); ball(p, s * .19, .56, 2.76, .07, .06, .08, 0xf4f1ea, 9, 7, 5); ball(p, s * .215, .61, 2.77, .035, .03, .04, 0x15171a, 9, 6, 4); p.tube([(s * .16, 0, 1.55), (s * .15, 0, 1.8)], .035, 0xc9a24a, 3, 5)
    p.lathe([(.2, 2.9), (.22, 3.0), (.2, 3.02)], 0xe0b03a, 3, 10, T((0, .4, 0)))
    for i in range(5): a = i / 5 * 2 * PI; p.lathe([(.055, 0), (.0001, .2)], 0xe0b03a, 3, 5, T((math.cos(a) * .19, .4 + math.sin(a) * .19, 3.0))); ball(p, math.cos(a) * .19, .4 + math.sin(a) * .19, 3.21, .028, .028, .028, 0xe8453c, 5, 5, 3)
    for i in range(6): a = i / 6 * 2 * PI + .3; c, s = math.cos(a), math.sin(a); g.tube([(c * .98, s * .98, 1.62), (c * 1.2, s * 1.2, 1.55), (c * 1.38, s * 1.38, 1.1), (c * 1.45, s * 1.45, .5)], [.03, .035, .04, .06], 0xbfe9f7, 0, 5)
    g.tube([(0, .86, 2.66), (0, 1.15, 2.72), (0, 1.45, 2.3), (0, 1.62, 1.4), (0, 1.66, .52)], [.02, .03, .035, .04, .07], 0xd6f3fb, 0, 5)
    for i in range(9): a = i * 2.4; p.lathe([(.0001, .505), (.05, .505), (.05, .515), (.0001, .515)], 0xe0b03a, 3, 7, T((math.cos(a) * (.7 + .1 * i), math.sin(a) * (.7 + .1 * i), 0)))
    return p, g


def cafe():
    p, g = Prop("h_terrace"), Prop("hg_terrace")
    for i in range(10): p.box(4.6, .3, .1, 0, -1.42 + i * .315, .05, (0x9a7048, 0x8a6340, 0xa87c50)[i % 3], 10, 0)
    C = [(-2.2, -1.4), (2.2, -1.4), (2.2, 1.4), (-2.2, 1.4)]
    for x, y in C: p.box(.09, .09, 2.8, x, y, 1.45, 0x3a3f3c, 3, 0); p.box(.36, .36, .34, x, y, .27, 0x6e4a30, 10, .02); ball(p, x, y, .58, .27, .27, .2, 0x4f7f35, 8, 7, 5); ball(p, x + .1, y + .1, .72, .08, .08, .07, 0xe0466a, 8, 5, 4); ball(p, x - .12, y + .04, .74, .07, .07, .06, 0xf2f0ea, 8, 5, 4)
    ropes = [(C[0], C[2]), (C[1], C[3]), (C[0], C[1]), (C[3], C[2])]
    for a, b in ropes:
        s = sag((*a, 2.8), (*b, 2.8), 9, .28); p.tube(s, .009, 0x23262b, 3, 3); bulbs(g, [(x, y, z - .06) for x, y, z in s[1:-1]], .052, (0xffd98a, 0xffc05a))
    for i, (tx, ty, u) in enumerate(((-1.1, -.25, 0xe8674a), (1.15, .3, 0x3f9a8c))):
        cyl(p, tx, ty, .1, .22, .04, IRON, 3, 9); cyl(p, tx, ty, .1, .03, .7, IRON, 3, 6); cyl(p, tx, ty, .78, .42, .035, 0xf4f1ea, 9, 14); cyl(p, tx + .12, ty, .815, .045, .09, 0xffffff, 9, 7, .055); ball(p, tx - .15, ty + .08, .85, .08, .05, .04, 0xd99a4a, 0, 6, 4)
        for a in (.3, 2.5, 4.5):
            x, y = tx + math.cos(a) * .78, ty + math.sin(a) * .68; R = Rot(a, 4, "Z"); cyl(p, x, y, .53, .21, .04, u, 9, 9); p.tube([tuple(Vector((x, y, 0)) + (R @ Vector(q))) for q in ((.18, -.18, .55), (.24, -.16, .95), (.26, 0, 1.0), (.24, .16, .95), (.18, .18, .55))], .02, u, 9, 5)
            for b in (.8, 2.4, 3.9, 5.5): p.box(.025, .025, .44, x + math.cos(b) * .15, y + math.sin(b) * .15, .32, u, 9, 0)
    p.box(.06, .6, .95, -2.05, .1, .62, 0x24282c, 0, .02); return p, g


def cat():
    """A giant inflatable cat; you bounce off it."""
    p = Prop("h_bigcat"); O, L = 0xf2a03a, 0xfbe3bd
    p.lathe([(1.25, 0), (1.45, .15), (1.4, .4), (1.2, .5)], 0x7a4fd0, 9, 18); ball(p, 0, 0, 1.45, 1.15, 1.0, 1.25, O, 9, 18, 11); ball(p, 0, .35, 1.3, .8, .75, .95, L, 9, 14, 9); ball(p, 0, .12, 3.1, 1.0, .88, .82, O, 9, 18, 11)
    for s in (-1, 1):
        p.lathe([(.34, 0), (.2, .4), (.0001, .66)], O, 9, 9, T((s * .58, .1, 3.62)) @ Rot(s * .3, 4, "Y")); p.lathe([(.2, 0), (.12, .28), (.0001, .46)], 0xf08aa0, 9, 7, T((s * .56, .24, 3.64)) @ Rot(s * .3, 4, "Y")); ball(p, s * .36, .82, 3.28, .2, .12, .25, 0xffffff, 9, 10, 7); ball(p, s * .33, .92, 3.25, .1, .07, .16, 0x17191c, 5, 8, 6); ball(p, s * .30, .98, 3.32, .04, .03, .05, 0xffffff, 9, 5, 4)
        ball(p, s * .22, .92, 2.86, .28, .18, .2, L, 9, 9, 6); ball(p, s * .62, .72, .55, .36, .5, .28, O, 9, 10, 6); ball(p, s * 1.02, .4, 2.05, .3, .32, .55, O, 9, 10, 7, Rot(s * -.8, 4, "Y"))
        for j in (-1, 0, 1): p.tube([(s * .4, 1.02, 2.88 + j * .06), (s * 1.05, 1.0, 2.9 + j * .17)], .014, 0xffffff, 9, 3)
    ball(p, 0, 1.08, 3.0, .11, .08, .08, 0xf08aa0, 9, 8, 5); p.tube([(.2, -.85, .7), (.9, -1.1, .9), (1.3, -.9, 1.5), (1.15, -.8, 2.1), (1.4, -.8, 2.5)], [.26, .26, .24, .22, .12], O, 9, 9)
    for z in (1.3, 1.75, 2.2): p.tube([(math.cos(a) * 1.14 * math.sqrt(max(.05, 1 - ((z - 1.45) / 1.25) ** 2)), -math.sin(a) * 1.0 * math.sqrt(max(.05, 1 - ((z - 1.45) / 1.25) ** 2)), z) for a in [.35 + i * .3 for i in range(9)]], .055, 0xd9782a, 9, 5)
    p.tube([(-.62, .9, 2.35), (0, 1.12, 2.22), (.62, .9, 2.35)], .06, 0x3f8fd0, 9, 6); ball(p, 0, 1.15, 2.1, .14, .1, .14, 0xf2c53a, 3, 9, 6); return p, None


def arcade():
    p, g = Prop("h_arcade"), Prop("hg_arcade")
    p.box(1.2, 1.0, .16, 0, 0, .08, 0x33373f, 0, .02)
    for x in (-.32, .32): p.box(.12, .12, 2.2, x, 0, 1.2, 0x4a4f58, 3, .01)
    ar = [(-1.3, 1.9), (.9, 1.9), (.9, 1.55), (1.6, 2.25), (.9, 2.95), (.9, 2.6), (-1.3, 2.6)]; poly(p, ar, .34, T((0, 0, 0)), 0xd0352f, 9)
    for s in (1, -1):
        y = .185 * s; M = T((0, y, 0)); pts = [Vector((a, y, b)) for a, b in ar]; pr = []
        for a, b in zip(pts, pts[1:] + pts[:1]): n = max(1, int((b - a).length / .28)); pr += [tuple(a.lerp(b, i / n) * 1.0) for i in range(n)]
        bulbs(g, [(x * .955 + .01, yy, 2.25 + (z - 2.25) * .86) for x, yy, z in pr], .042, (0xfff0b0, 0xffd04a))
        text(g, "ARCADE", .42, T((-.18, y, 2.25)) @ (Matrix.Identity(4) if s > 0 else Rot(PI, 4, "Z")), 0x7af0ff, 0, .02)
        # an invader on top, both sides
        inv = ("0010000100", "0001001000", "0011111100", "0110110110", "1111111111", "1011111101", "1010000101", "0001001000")
        if s > 0:
            for r, row in enumerate(inv):
                for q in re.finditer("1+", row): n = len(q[0]); g.box(.13 * n, .2, .13, -.65 + (q.start() + n / 2) * .13, 0, 4.1 - r * .13, 0x9bff6a, 0, 0)
    p.box(.08, .08, .6, 0, 0, 3.0, 0x4a4f58, 3, 0); return p, g


def mural():
    """A framed street mural: a sunset with a surfing pug."""
    p, g = Prop("h_mural"), Prop("hg_mural"); p.box(4.6, .3, .25, 0, 0, .125, 0x8a8f94, 0, .02); p.box(4.3, .12, 2.7, 0, 0, 1.65, 0xf4efe2, 0, 0)
    for s, sx, sz, x, z in ((0, 4.6, .16, 0, 3.05), (0, 4.6, .16, 0, .3), (0, .16, 2.9, -2.22, 1.67), (0, .16, 2.9, 2.22, 1.67)): p.box(sx, .22, sz, x, 0, z, 0xc79a3a, 3, .025)
    Y = .062
    for i, c in enumerate((0x5a3f9a, 0x9a4a9c, 0xe0607a, 0xf58a5a, 0xf9b45a)): p.box(4.26, .01, .42, 0, Y, 2.76 - i * .34, c, 0, 0)
    disc(p, .7, Y + .012, 1.55, .62, 0xffe08a, 0, 20, .01); p.box(4.26, .012, .86, 0, Y + .02, .8, 0x2f7fa8, 0, 0)
    for i in range(3): poly(p, [(-2.13 + j * .213, .98 - i * .22 + .07 * math.sin(j * 1.25 + i * 2)) for j in range(21)] + [(2.13, .4), (-2.13, .4)], .006, T((0, Y + .03 + i * .006, 0)), (0x3f9ac0, 0x5fb8cf, 0x9adbe0)[i], 0)
    m = Y + .06; q = lambda x, z, rx, rz, c, d=0: disc(p, x, m + d, z, rx, c, 0, 14, .008, rz)
    poly(p, [(-1.7, .78), (-.9, .68), (.2, .82), (.35, .95), (-.8, .86), (-1.6, .92)], .01, T((0, m - .012, 0)), 0xf4e04a, 0)
    q(-.75, 1.12, .3, .3, 0xd9ab74); q(-.75, 1.58, .34, .3, 0xd9ab74, .004); q(-1.02, 1.74, .11, .16, 0x3a2c26, .008); q(-.48, 1.74, .11, .16, 0x3a2c26, .008); q(-.75, 1.46, .2, .15, 0x3a2c26, .009)
    for s in (-1, 1): q(-.75 + s * .14, 1.62, .085, .085, 0xffffff, .012); q(-.75 + s * .13, 1.61, .055, .055, 0x15171a, .016); q(-.75 + s * .16, .92, .08, .1, 0xd9ab74, .006)
    q(-.75, 1.52, .05, .035, 0x15171a, .016); q(-.75, 1.36, .05, .08, 0xf07a90, .016)
    for i in range(4): x = -1.5 + i; p.tube([(x, .05, 3.12), (x, .4, 3.3), (x, .5, 3.2)], .018, IRON, 3, 4); ball(g, x, .5, 3.14, .09, .09, .06, 0xffe0a0, 0, 7, 4)
    return p, g


def booth():
    p, g = Prop("h_booth"), Prop("hg_booth"); R = 0xc8281f
    p.box(1.06, 1.06, .16, 0, 0, .08, 0x55595d, 0, .01); p.box(1.0, 1.0, .3, 0, 0, .3, R, 9, .01); p.box(1.06, 1.06, .32, 0, 0, 2.5, R, 9, .02); p.lathe([(.74, 2.66), (.55, 2.78), (.0001, 2.86)], R, 9, 4, Rot(PI / 4, 4, "Z"))
    for x in (-.45, .45):
        for y in (-.45, .45): p.box(.1, .1, 2.0, x, y, 1.4, R, 9, .008)
    g.box(.84, .84, 1.88, 0, 0, 1.38, 0x4fb8d8, 0, 0)
    for a in range(4):
        M = Rot(a * PI / 2, 4, "Z")
        for z in (.8, 1.15, 1.5, 1.85, 2.15): q = M @ Vector((0, .44, z)); p.box(.84, .03, .035, *q, R, 9, 0, M)
        for x in (-.15, .15): q = M @ Vector((x, .44, 1.4)); p.box(.03, .03, 1.9, *q, R, 9, 0, M)
        q = M @ Vector((0, .535, 2.5)); g.box(.8, .01, .18, *q, 0xfff4d0, 0, 0, M)
        for i, (x, z, c) in enumerate(((-.22, 1.9, 0xff8a2a), (.2, 1.3, 0xffd23f), (.02, 1.62, 0xff5a5a))):   # goldfish pressed against the glass
            q = lambda dx, dz, d: M @ Vector((x + dx, .43 + d, z + dz)); ball(g, *q(0, 0, 0), .1, .1, .07, c, 0, 8, 5); poly(g, [(x + .08, z), (x + .2, z + .08), (x + .2, z - .08)], .02, M @ T((0, .435, 0)), c, 0); ball(g, *q(-.05, .02, .08), .016, .016, .016, 0x111111, 0, 4, 3)
        for i in range(4): ball(g, *(M @ Vector((-.3 + i * .19, .425, .75 + i * .33))), .022, .022, .022, 0xe6fbff, 0, 5, 3)
    text(p, "FISH", .16, T((0, .545, 2.5)), 0x1b1d20, 0, .004); return p, g


def piano():
    p, g = Prop("h_piano"), Prop("hg_piano"); C = 0x4a6fd0
    p.box(1.6, .5, 1.25, 0, -.15, .68, C, 1, .03); p.box(1.7, .6, .07, 0, -.13, 1.33, C, 1, .02); p.box(1.6, .42, .14, 0, .28, .7, C, 1, .02); p.box(1.44, .24, .03, 0, .36, .785, 0xf7f5ee, 9, 0)
    for i in range(13): p.box(.003, .24, .032, -.72 + i * .111, .36, .787, 0x8a8a88, 9, 0)
    for i in range(12):
        if i % 7 not in (2, 6): p.box(.055, .14, .03, -.665 + i * .111, .31, .81, 0x17191c, 9, 0)
    for x in (-.72, .72): p.box(.1, .1, .6, x, .4, .32, C, 1, .02)
    for i, (x, z, c) in enumerate(((-.5, 1.05, 0xf2b134), (-.1, 1.0, 0xe8453c), (.3, 1.08, 0x57b06a), (.6, .98, 0xf4f1ea))):   # painted daisies
        for k in range(5): disc(p, x + math.cos(k * 1.257) * .07, .108, z + math.sin(k * 1.257) * .07, .05, c, 0, 7, .008)
        disc(p, x, .115, z, .035, 0xffe27a, 0, 7, .008)
    cyl(p, 0, 1.0, .0, .2, .05, IRON, 3, 9); cyl(p, 0, 1.0, .05, .04, .42, IRON, 3, 6); cyl(p, 0, 1.0, .47, .24, .08, 0xb4332a, 6, 12)
    K = 0x2b2d33; ball(p, 0, 1.0, .82, .2, .19, .28, K, 7, 10, 7); ball(p, 0, .9, 1.2, .17, .16, .15, K, 7, 10, 6)   # the cat plays for tuna
    for s in (-1, 1): p.lathe([(.06, 0), (.0001, .13)], K, 7, 5, T((s * .1, .92, 1.3))); p.tube([(s * .12, .88, .92), (s * .16, .65, .95), (s * .17, .45, .86)], .045, K, 7, 6)
    p.lathe([(.16, 1.32), (.15, 1.34), (.11, 1.34), (.11, 1.56), (.0001, 1.57)], 0x17191c, 6, 10, T((0, .92, 0))); p.tube([(0, 1.18, .62), (.1, 1.4, .6), (.18, 1.45, .85), (.12, 1.42, 1.0)], .035, K, 7, 6); p.lathe([(.12, .0), (.13, .16), (.115, .16), (.1, .02)], 0xb9bdc0, 3, 10, T((.75, .95, 0)))
    for x in (-.65, .65): cyl(p, x, -.1, 1.36, .05, .16, 0xf7f3e6, 0, 7); ball(g, x, -.1, 1.57, .03, .03, .06, 0xffc85a, 0, 6, 4)
    return p, g


HEROES = (truck, newsstand, fountain, cafe, cat, arcade, mural, booth, piano)


def tris(o): return sum(len(f.vertices) - 2 for f in o.data.polygons)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lit, glow = [f().join() for f in KIT], []
    for f in HEROES:
        a, b = f(); lit.append(a.join())
        if b: glow.append(b.join())
    pm.bake(lit)
    out = {o.name: glb_pack.from_blender(o) for o in lit + glow}
    for k, m in out.items(): print("PIECE", k, "tris", len(m["i"]) // 3, "verts", len(m["p"]))
    print("WROTE", glb_pack.write(OUT, out) // 1024, "KB")
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args: preview(lit, glow, args[0])


def preview(lit, glow, path):
    sc = bpy.context.scene; m = bpy.data.materials.new("v"); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "_COL"; ga = nt.nodes.new("ShaderNodeGamma"); ga.inputs[1].default_value = 2.2; nt.links.new(a.outputs[0], ga.inputs[0]); b = nt.nodes["Principled BSDF"]; nt.links.new(ga.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .5
    e = bpy.data.materials.new("g"); e.use_nodes = True; nt = e.node_tree; a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "_COL"; ga = nt.nodes.new("ShaderNodeGamma"); ga.inputs[1].default_value = 2.2; em = nt.nodes.new("ShaderNodeEmission"); nt.links.new(a.outputs[0], ga.inputs[0]); nt.links.new(ga.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs[0])
    kit = [o for o in lit if o.name.startswith("k_")]; her = [o for o in lit if o.name.startswith("h_")]
    for i, o in enumerate(kit): o.location = (-(i % 9) * 5.2 + 20, -(i // 9) * 8, 1.0 if i < 12 else 0)
    for i, o in enumerate(her): o.location = (-(i % 5) * 6 + 12 - (3 if i > 4 else 0), 60 + (i // 5) * 7, 0)
    for o in glow: o.location = next(h.location for h in her if h.name[2:] == o.name[3:]); o.data.materials.clear(); o.data.materials.append(e)
    for o in lit: o.data.materials.clear(); o.data.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=400); w = bpy.data.worlds.new("w2"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.6, .75, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .7
    s = bpy.data.lights.new("s", "SUN"); s.energy = 3.5; so = bpy.data.objects.new("s", s); so.rotation_euler = (-.8, -.3, 0); sc.collection.objects.link(so)
    c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co; sc.render.engine = "CYCLES"; sc.cycles.samples = 32; sc.render.resolution_x, sc.render.resolution_y = 1900, 950; sc.view_settings.view_transform = "Standard"
    for tag, loc, tgt, lens in (("kit", (0, 30, 15), (0, -9, 0), 32), ("hero", (0, 84, 8), (0, 63, 1), 28)):
        co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); c.lens = lens; sc.render.filepath = path.replace(".png", "-%s.png" % tag); bpy.ops.render.render(write_still=True)


main()
