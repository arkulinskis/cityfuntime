"""Leaf sprays for the trees and bushes, modelled and lit in Blender (2026-12-24; the user: "use Blender... impress with this
game"). Replaces the flat cut-outs of tools/tree_leaves.py: every spray is a real bent twig carrying modelled leaves that shade
each other, so a card has depth inside it.

    blender -b -P tools/leaf_render.py [-- preview.png]

Writes theme/assets/leaf-cards.jpg, 1536 x 1024 px, six 512 px cells (3 across, 2 down, top row first):
    0 maple   1 linden   2 spruce bough   |   3 birch   4 blossom (crab apple)   5 small bush leaves
Each spray grows from the middle of its cell's bottom edge upwards. Red = brightness (mean about 0.5: the game tints every
tree), green = the cut-out, blue = twig (1) or leaf (0). cft-trees.js CELL and cft-world.js leafify read this layout; bump
LEAF_TEX's ?v= after a re-run. All modelled here, no outside pictures.
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "theme", "assets", "leaf-cards.jpg")
CELL = 512
R = random.Random(3)


def outline(kind):
    """Half outline of a leaf: [(half width, height)], stalk at (0, 0), length 1."""
    if kind == "maple":
        return [(0, 0), (.10, .03), (.34, -.02), (.26, .12), (.50, .22), (.40, .30), (.56, .48), (.44, .47), (.40, .56), (.24, .50), (.28, .70), (.17, .70), (.12, .84), (0, 1)]
    if kind == "heart":
        return [(0, .04), (.16, -.02), (.32, .06), (.41, .22), (.41, .38), (.33, .56), (.2, .76), (.08, .92), (0, 1)]
    if kind == "petal":
        return [(0, 0), (.10, .12), (.26, .42), (.34, .68), (.26, .92), (.1, .98), (0, .93)]
    return [(0, 0), (.13, .1), (.27, .28), (.31, .45), (.27, .63), (.16, .82), (.06, .95), (0, 1)]   # oval


def leaf_mesh(kind, fold, curl):
    """Two halves folded along the midrib, curling back at the tip."""
    o, vs, fs = outline(kind), [], []
    def P(x, y):
        return (x, y, -fold * abs(x) * -1 - curl * y * y)
    n = len(o)
    if kind == "maple":   # lobes: a fan round a point on the midrib
        for s in (-1, 1):
            b = len(vs); vs.append((0, .32, .02)); vs += [P(s * x, y) for x, y in o]
            for i in range(n - 1):
                q = (b, b + 1 + i, b + 2 + i); fs.append(q if s > 0 else q[::-1])
        return vs, fs
    for s in (-1, 1):
        b = len(vs)
        for x, y in o:
            vs.append(P(s * x, y)); vs.append(P(0, max(0, min(1, y))))
        for i in range(n - 1):
            q = (b + 2 * i, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2)
            fs.append(q if s > 0 else q[::-1])
    return vs, fs


class Mesh:
    def __init__(self): self.v, self.f, self.m, self.k = [], [], [], []
    def add(self, vs, fs, M, mat, shade=1.0):
        b = len(self.v)
        self.v += [M @ Vector(v) for v in vs]; self.f += [tuple(b + i for i in f) for f in fs]; self.m += [mat] * len(fs); self.k += [shade] * len(vs)
    def tube(self, pts, r0, r1):
        b, n = len(self.v), 6
        for j, p in enumerate(pts):
            t = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized(); s = t.cross(Vector((0, 0, 1))).normalized(); u = s.cross(t); r = r0 + (r1 - r0) * j / (len(pts) - 1)
            for i in range(n): a = i / n * math.tau; self.v.append(p + s * math.cos(a) * r + u * math.sin(a) * r); self.k.append(1)
        for j in range(len(pts) - 1):
            for i in range(n): self.f.append((b + j * n + i, b + j * n + (i + 1) % n, b + (j + 1) * n + (i + 1) % n, b + (j + 1) * n + i)); self.m.append(1)


def bend(p, d, L, curve, n=8):
    pts, d = [p.copy()], d.normalized()
    for i in range(n):
        d = (d + Vector((curve * d.y, -curve * d.x, R.uniform(-.05, .05))) / n).normalized(); p = p + d * L / n; pts.append(p.copy())
    return pts


def at(pts, f):
    x = f * (len(pts) - 1); i = min(len(pts) - 2, int(x)); return pts[i].lerp(pts[i + 1], x - i), (pts[i + 1] - pts[i]).normalized()


def spray(cell):
    """The twig fills x -0.5..0.5, y 0..1; leaves lie at many depths (z towards the camera) and angles."""
    M = Mesh()
    main = bend(Vector((0, 0, 0)), Vector((R.uniform(-.08, .08), 1, 0)), .84, R.uniform(-.2, .2)); M.tube(main, .010, .003)
    twigs = [(main, .22, 1.0)]
    conifer = cell == 2
    if conifer:   # a flat bough: side shoots with needles all round, tips lighter
        for i in range(17):
            f = .06 + .90 * i / 17; p, d = at(main, f)
            for s in (-1, 1):
                L = (.50 * (1 - f) ** .75 + .07) * R.uniform(.85, 1.1); a = s * R.uniform(.85, 1.05)
                t = bend(p, Matrix.Rotation(-a, 3, 'Z') @ d + Vector((0, 0, R.uniform(-.25, .2))), L, -s * .35); M.tube(t, .004, .0018); twigs.append((t, 0, 1))
                for j in range(int(L / .11)):
                    q, e = at(t, .25 + .6 * j / max(1, L / .11)); t2 = bend(q, Matrix.Rotation(-(1 if j % 2 else -1) * .8, 3, 'Z') @ e + Vector((0, 0, R.uniform(-.3, .3))), L * .33 * R.uniform(.7, 1.1), 0, 4); M.tube(t2, .003, .0015); twigs.append((t2, 0, 1))
        for t, _, _ in twigs:
            Lt = sum((t[i + 1] - t[i]).length for i in range(len(t) - 1)); n = int(Lt / .0042)
            for i in range(n):
                f = i / n; p, d = at(t, f); a = R.random() * math.tau
                s = d.cross(Vector((0, 0, 1))).normalized(); u = s.cross(d); out = (d * .75 + s * math.cos(a) + u * math.sin(a) * .7).normalized(); ln = .046 * R.uniform(.8, 1.15) * (1 - .35 * f)
                w = out.cross(Vector((.1, .2, 1))).normalized() * .0033
                M.add([p - w, p + w, p + out * ln + w * .3, p + out * ln - w * .3], [(0, 1, 2, 3)], Matrix.Identity(4), 0, .82 + .5 * f)
        return M
    n1 = {0: 7, 1: 8, 3: 9, 4: 8, 5: 11}[cell]
    for i in range(n1):
        f = .10 + .78 * i / n1; p, d = at(main, f); s = 1 if i % 2 else -1
        L = (.24 + .27 * math.sin(math.pi * min(1, .32 + f * .72))) * R.uniform(.85, 1.1)
        t = bend(p, Matrix.Rotation(-s * R.uniform(.75, 1.1), 3, 'Z') @ d + Vector((0, 0, R.uniform(-.4, .4))), L, -s * .5); M.tube(t, .006, .002); twigs.append((t, .1, 1))
    kind, size, every = {0: ("maple", .135, .021), 1: ("heart", .098, .018), 3: ("oval", .080, .016), 4: ("oval", .085, .05), 5: ("oval", .080, .0125)}[cell]
    for t, f0, _ in twigs:
        L = sum((t[i + 1] - t[i]).length for i in range(len(t) - 1)); n = max(3, int(L * (1 - f0) / every))
        for i in range(n):
            f = f0 + (1 - f0) * (i + R.random() * .5) / n; p, d = at(t, min(1, f)); s = 1 if i % 2 else -1
            a = math.atan2(d.x, d.y) + s * R.uniform(.35, 1.25) * (1 - .6 * (f > .93)); sz = size * R.uniform(.72, 1.15)
            rot = Matrix.Rotation(-a, 4, 'Z') @ Matrix.Rotation(R.uniform(-.75, .5), 4, 'X') @ Matrix.Rotation(R.uniform(-.7, .7), 4, 'Y')
            off = rot @ Vector((0, .2 * sz, 0)); z = R.uniform(-.09, .11)
            stalk = [p, (p + p + off + Vector((0, 0, z))) / 2, p + off + Vector((0, 0, z))]; M.tube(stalk, .0022, .0015)
            vs, fs = leaf_mesh(kind, R.uniform(.05, .35), R.uniform(.0, .3))
            M.add(vs, fs, Matrix.Translation(stalk[2]) @ rot @ Matrix.Scale(sz, 4), 0, R.uniform(.72, 1.28) * (.82 if z < 0 else 1.05))
    if cell == 4:   # clusters of five-petalled blossoms smothering the twigs
        for t, f0, _ in twigs:
            L = sum((t[i + 1] - t[i]).length for i in range(len(t) - 1))
            for i in range(int(L / .0125)):
                p, d = at(t, .08 + .92 * R.random()); c = p + Vector((R.uniform(-.06, .06), R.uniform(-.06, .06), R.uniform(.0, .15))); sz = .042 * R.uniform(.8, 1.2)
                F = Matrix.Translation(c) @ Matrix.Rotation(R.uniform(-.8, .8), 4, 'X') @ Matrix.Rotation(R.uniform(-.8, .8), 4, 'Y') @ Matrix.Rotation(R.random() * 6, 4, 'Z')
                vs, fs = leaf_mesh("petal", .3, -.35); br = R.uniform(1.25, 1.7)
                for k in range(5): M.add(vs, fs, F @ Matrix.Rotation(k * math.tau / 5, 4, 'Z') @ Matrix.Scale(sz, 4), 0, br)
                M.add([(-.2, -.2, .1), (.2, -.2, .1), (.2, .2, .1), (-.2, .2, .1)], [(0, 1, 2, 3)], F @ Matrix.Scale(sz, 4), 0, .75)
    return M


def material(name, twig, mask):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new("ShaderNodeOutputMaterial")
    if mask:
        e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (1, 1, 1, 1) if twig else (0, 0, 0, 1); nt.links.new(e.outputs[0], out.inputs[0]); return m
    at_ = nt.nodes.new("ShaderNodeAttribute"); at_.attribute_name = "k"
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = .42; nt.links.new(at_.outputs["Fac"], mul.inputs[0])
    d = nt.nodes.new("ShaderNodeBsdfDiffuse"); t = nt.nodes.new("ShaderNodeBsdfTranslucent"); mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .3
    nt.links.new(mul.outputs[0], d.inputs[0]); nt.links.new(mul.outputs[0], t.inputs[0]); nt.links.new(d.outputs[0], mx.inputs[1]); nt.links.new(t.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m


def shot(path):
    sc = bpy.context.scene; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path); a = np.empty(CELL * CELL * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(CELL, CELL, 4)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 48; sc.cycles.use_denoising = False
    sc.render.resolution_x = sc.render.resolution_y = CELL; sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"; sc.render.image_settings.color_depth = "16"
    sc.view_settings.view_transform = "Raw"; sc.render.dither_intensity = 0
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = .75; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 1.0; co = bpy.data.objects.new("c", cam); co.location = (0, .5, 3); sc.collection.objects.link(co); sc.camera = co
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 1.7; sun.angle = .15; so = bpy.data.objects.new("s", sun); so.rotation_euler = (-.75, .35, 0); sc.collection.objects.link(so)
    lit = [material("leaf", 0, 0), material("twig", 1, 0)]; msk = [material("leafm", 0, 1), material("twigm", 1, 1)]
    atlas = np.zeros((CELL * 2, CELL * 3, 3), np.float32); tmp = os.path.join(bpy.app.tempdir, "x.png")
    for c in range(6):
        M = spray(c); me = bpy.data.meshes.new("m"); me.from_pydata(M.v, [], M.f); me.polygons.foreach_set("material_index", M.m)
        me.attributes.new("k", "FLOAT", "POINT").data.foreach_set("value", M.k)
        xs = [v.x for v in M.v]; ys = [v.y for v in M.v]; k = min(.97 / max(ys), .485 / max(max(xs), -min(xs)))   # fill the cell
        o = bpy.data.objects.new("o", me); o.scale = (min(k * 1.12, .49 / max(max(xs), -min(xs))), k, k); sc.collection.objects.link(o)
        for m in lit: me.materials.append(m)
        a = shot(tmp)
        for i, m in enumerate(msk): me.materials[i] = m
        sc.view_layers[0].update(); b = shot(tmp)
        al = np.clip(a[..., 3], 0, 1); lum = a[..., 0]; twig = np.clip(b[..., 0], 0, 1); on = al > .5
        mean = lum[on & (twig < .3)].mean(); v = 1 - np.exp(-.72 * lum / np.maximum(al, .3) / mean); v = np.where(al > .02, v, .45)
        for _ in range(12):   # bleed the leaf brightness outwards so the edges stay clean in the small mip levels
            e = al > .02; s = (np.roll(v, 1, 0) + np.roll(v, -1, 0) + np.roll(v, 1, 1) + np.roll(v, -1, 1)) / 4; v = np.where(e, v, s)
        cell = np.stack([v, al, twig * al], -1); y, x = (1 - c // 3) * CELL, c % 3 * CELL
        cell[:3] *= [1, 1, 1]; cell[:, :2, 1] = 0; cell[:, -2:, 1] = 0; cell[-2:, :, 1] = 0
        atlas[y:y + CELL, x:x + CELL] = cell; print("LEAF", c, "cover %.2f" % on.mean(), "tris", len(me.polygons)); bpy.data.objects.remove(o)
    im = bpy.data.images.new("atlas", CELL * 3, CELL * 2); im.colorspace_settings.name = "Non-Color"
    px = np.ones((CELL * 2, CELL * 3, 4), np.float32); px[..., :3] = atlas; im.pixels.foreach_set(px.ravel()); im.file_format = "JPEG"; im.filepath_raw = OUT
    sc.render.image_settings.quality = 88; im.save(quality=88); print("WROTE", OUT, os.path.getsize(OUT) // 1024, "KB")
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args:
        px[..., :3] = np.stack([atlas[..., 0] * .75, atlas[..., 0], atlas[..., 0] * .35], -1) * 1.4 * atlas[..., 1:2] + (1 - atlas[..., 1:2]) * np.array([.62, .75, .9]); im.pixels.foreach_set(np.clip(px, 0, 1).ravel()); im.file_format = "PNG"; im.filepath_raw = args[0]; im.save()


main()
