"""The city's trees and bushes, grown in Blender (2026-12-24; the user: "use Blender... now let's make it look good").

    blender -b -P tools/tree_models.py [-- preview.png]

Writes theme/assets/trees.glb: t<k>_<level> (wood) and c<k>_<level> (leaf cards on leaf-cards.jpg, tools/leaf_render.py) for
    k: 0 street maple, 1 linden, 2 spruce, 3 birch, 4 crab apple in blossom;  level: hi (<= 2.5k triangles), mid (<= 500), lo;
and b0, b1 (bushes). A crown is a handful of overlapping lobes at the ends of real limbs; the cards sit on the lobes and lean
out of them, their normals bend outwards so light rolls over each clump. Baked sky occlusion: from every vertex rays go up
through the lobes (Blender's BVH) and the leaves they pass darken it. cft-world loadTrees() swaps the shapes in; until then, and
on low quality, cft-trees.js grows simple ones. y up, 1 unit = 1 m. Bump ?v= in loadTrees after a re-run.
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb_pack
ASSETS = os.path.join(os.path.dirname(HERE), "theme", "assets"); OUT = os.path.join(ASSETS, "trees.glb")
CELL = [(0, .5), (1 / 3, .5), (2 / 3, .5), (0, 0), (1 / 3, 0), (2 / 3, 0)]
UP = Vector((0, 1, 0)); R = random.Random(1)
rr = R.uniform


def fib(n, y0=-1.0, turn=0.0):
    for i in range(n):
        y = y0 + (1 - y0) * (i + .5) / n; r = math.sqrt(max(0, 1 - y * y)); a = i * 2.39996 + turn; yield Vector((math.cos(a) * r, y, math.sin(a) * r))


def curve(a, b, lift, n, wob):
    """Points of a limb from a to b that leaves a steeply and bends outwards (lift = how much it hangs back below the chord)."""
    c = a.lerp(b, .5) + UP * lift; out = []
    for i in range(n + 1):
        t = i / n; p = a.lerp(c, t).lerp(c.lerp(b, t), t); out.append(p + (Vector((rr(-1, 1), rr(-.4, .4), rr(-1, 1))) * wob if 0 < i < n else Vector((0, 0, 0))))
    return out


class Tree:
    def __init__(s, kind, bark, birch=False):
        s.k, s.bark, s.birch, s.limbs, s.lobes, s.extra = kind, bark, birch, [], [], []

    def limb(s, pts, r0, r1, lv): s.limbs.append((pts, r0, r1, lv)); return pts

    def lobe(s, c, r, squash=.85): s.lobes.append((Vector(c), r, squash))

    # ---- sky occlusion through the lobes
    def shade(s):
        bv = []
        for c, r, sq in s.lobes:
            vs, fs = [], []; n, m = 12, 7
            for j in range(m + 1):
                for i in range(n):
                    a, e = i / n * math.tau, -math.pi / 2 + math.pi * j / m; vs.append(c + Vector((math.cos(a) * math.cos(e) * r, math.sin(e) * r * sq, math.sin(a) * math.cos(e) * r)))
            for j in range(m):
                for i in range(n): fs.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
            bv.append(BVHTree.FromPolygons(vs, fs))
        rays = [(d + UP * .25).normalized() for d in fib(22, -.25)]
        def f(p, nrm, k):
            tot = w = 0.0
            for d in rays:
                g = max(.05, .35 + .65 * d.dot(nrm)) * (.55 + .45 * max(0, d.y)); L = 0.0
                for (c, r, sq), b in zip(s.lobes, bv):
                    inside = (Vector((p.x - c.x, (p.y - c.y) / sq, p.z - c.z))).length < r
                    h = b.ray_cast(p, d, 9)
                    if h[0] is None: continue
                    if inside: L += h[3]
                    else:
                        h2 = b.ray_cast(h[0] + d * .01, d, 9); L += (h2[3] if h2[0] is not None else 0)
                tot += g * math.exp(-k * L); w += g
            return tot / w
        return f

    def wood(s, level, sh):
        P, N, C, I = [], [], [], []
        for pts, r0, r1, lv in s.limbs:
            if (level == 1 and lv > 1) or (level == 2 and lv > 0): continue
            sides = [[9, 5, 3], [6, 3, 3], [4, 3, 3]][level][lv]; step = [1, 2, 4][level] if lv == 0 else [1, 2, 9][level]
            q = [p for i, p in enumerate(pts) if i % step == 0 or i == len(pts) - 1]
            if lv == 0 and level == 0 and pts[0].y <= 0: q[1:1] = [q[0].lerp(q[1], .12), q[0].lerp(q[1], .4)]
            b, S = len(P), Vector((1, 0, 0)); Ls = [0]
            for i in range(1, len(q)): Ls.append(Ls[-1] + (q[i] - q[i - 1]).length)
            for i, p in enumerate(q):
                d = (q[min(i + 1, len(q) - 1)] - q[max(i - 1, 0)]).normalized(); S = (S - d * S.dot(d)); S = S.normalized() if S.length > .01 else d.cross(Vector((0, 0, 1))).normalized(); T = d.cross(S)
                r = r0 + (r1 - r0) * (Ls[i] / Ls[-1]) ** .85; ao = .35 + .65 * sh(p + UP * .02, UP, .55) if level < 2 else .8
                for j in range(sides + 1):
                    a = j / sides * math.tau; ca, sa = math.cos(a), math.sin(a)
                    fl = (.9 * math.exp(-p.y / .15) * (1 + .45 * math.cos(a * 4 + 1)) if lv == 0 else 0) * (1, .35, 0)[level]; o = S * ca + T * sa
                    P.append(p + o * r * (1 + fl)); N.append((o + UP * .3 * (fl > .1)).normalized())
                    k = ao * (.6 + .4 * min(1, max(0, p.y) / .5)) * (1 + .1 * math.sin(a * 3 + i))
                    if s.birch and lv < 2 and ((i * 7 + (j % sides) * 5 + int(r0 * 999)) % 9) < 2: k *= .28
                    C.append([min(1, ((s.bark >> z) & 255) / 255 * k) for z in (16, 8, 0)])
            for i in range(len(q) - 1):
                for j in range(sides): a = b + i * (sides + 1) + j; e = a + sides + 1; I += [a, a + 1, e, a + 1, e + 1, e]
        return dict(p=np.array(P), n=np.array(N), c=np.array(C), i=np.array(I))

    def cards(s, level, count, size, sh, hang=0.0, y0=None):
        """count = cards over the whole crown, size = card height in metres."""
        cen = sum((c * r ** 2 for c, r, _ in s.lobes), Vector()) / sum(r ** 2 for _, r, _ in s.lobes); area = sum(r * r for _, r, _ in s.lobes); A = []
        for c, r, sq in s.lobes:
            n = max(3, round(count * r * r / area))
            for d in fib(n, -.75, rr(0, 6)):
                d = Vector((d.x, d.y * sq, d.z)); tip = c + d * r
                if any((Vector((tip.x - c2.x, (tip.y - c2.y) / q2, tip.z - c2.z))).length < r2 * .62 for c2, r2, q2 in s.lobes if (c2 - c).length > .01): continue   # buried in another lobe
                up = (d.normalized() + UP * (.35 - hang) + Vector((rr(-1, 1), rr(-.6, .6), rr(-1, 1))) * .5).normalized(); h = size * rr(.82, 1.2)
                A.append((tip - up * h * .72 + d * rr(-.12, .06), up, h, c, rr(0, 6.28)))
        for p, up, h, c, roll in s.extra: A.append((p, up, h * (1 if level == 0 else 1.0), c, roll))
        P, N, C, UV, I = [], [], [], [], []; u0, v0 = CELL[s.k]; ys = [a[0].y for a in A]; lo, hi = min(ys), max(ys)
        for p, up, h, c, roll in A:
            x = up.cross(UP); x = x.normalized() if x.length > .05 else Vector((1, 0, 0))
            f = (p + up * h * .6 - c); f = f.normalized() if f.length > .01 else UP
            # face the card roughly outwards, then turn it a little
            z = (f - up * f.dot(up)); z = z.normalized() if z.length > .05 else x.cross(up); x = up.cross(z); x = Matrix.Rotation(math.sin(roll) * 1.0, 3, up) @ x; b = len(P); g = rr(.92, 1.08)
            for sx, sy in ((-.5, 0), (.5, 0), (.5, 1), (-.5, 1)):
                q = p + x * sx * h + up * sy * h; nn = ((q - c).normalized() * .75 + (q - cen).normalized() * .55 + UP * .35 + up * .15).normalized()
                a = sh(q, nn, 1.05); P.append(q); N.append(nn); C.append([min(1, (.30 + .95 * a ** .8) * g)] * 3); UV.append((u0 + (sx + .5) / 3, v0 + sy * .5))
            I += [b, b + 1, b + 2, b, b + 2, b + 3]
        return dict(p=np.array(P), n=np.array(N), c=np.array(C), uv=np.array(UV), i=np.array(I))


def maple():
    t = Tree(0, 0x6e5a48); trunk = t.limb(curve(Vector((0, -.15, 0)), Vector((.08, 2.35, .04)), 0, 8, .02), .21, .15, 0); top = trunk[-1]
    L = [((.1, 6.1, .05), 1.45, .95)] + [((math.cos(a) * d, y, math.sin(a) * d), r, .82) for a, d, y, r in ((.2, 1.75, 4.5, 1.22), (1.45, 1.6, 5.0, 1.15), (2.6, 1.8, 4.35, 1.2), (3.85, 1.65, 4.95, 1.2), (5.05, 1.75, 4.45, 1.25), (.9, .7, 5.7, 1.1), (4.4, .75, 5.75, 1.1), (3.1, .5, 4.3, 1.1))]
    return crownify(t, top, L, 4)


def linden():
    t = Tree(1, 0x675546); trunk = t.limb(curve(Vector((0, -.15, 0)), Vector((0, 6.0, .05)), 0, 12, .03), .19, .04, 0)
    L = [((0, 6.75, 0), .85, 1.25), ((.15, 5.7, .1), 1.2, 1.0)] + [((math.cos(a) * d, y, math.sin(a) * d), r, .92) for a, d, y, r in ((.3, 1.05, 4.9, 1.05), (2.4, 1.05, 4.75, 1.05), (4.5, 1.05, 4.95, 1.0), (1.3, 1.15, 3.85, 1.1), (3.4, 1.15, 3.7, 1.1), (5.5, 1.15, 3.85, 1.1), (0, 0, 3.6, 1.1), (2.9, .8, 5.75, .85))]
    return crownify(t, None, L, 3, trunk)


def birch():
    t = Tree(3, 0xe6e2d8, True); tr = t.limb(curve(Vector((0, -.15, 0)), Vector((.35, 6.3, .15)), .1, 12, .05), .125, .03, 0); t2 = t.limb(curve(Vector((.07, -.1, .05)), Vector((-1.0, 5.3, .45)), -.2, 10, .05), .09, .025, 0)
    L = [((.4, 6.55, .15), .75, 1.35), ((-1.1, 5.6, .5), .72, 1.35), ((.95, 5.2, .3), .72, 1.4), ((-.15, 5.3, -.6), .75, 1.4), ((.55, 4.2, .85), .7, 1.4), ((-.65, 4.3, 1.0), .66, 1.4), ((-1.2, 4.0, -.3), .7, 1.4), ((.7, 3.9, -.7), .72, 1.4), ((.05, 4.6, .3), .8, 1.2)]
    return crownify(t, None, L, 3, tr)


def apple():
    t = Tree(4, 0x5a473c); trunk = t.limb(curve(Vector((0, -.15, 0)), Vector((-.05, 1.35, .06)), 0, 6, .03), .17, .13, 0); top = trunk[-1]
    L = [((0, 4.1, 0), 1.05, .85)] + [((math.cos(a) * d, y, math.sin(a) * d), r, .78) for a, d, y, r in ((.1, 1.6, 3.0, .95), (1.2, 1.5, 3.35, .92), (2.3, 1.65, 2.9, .98), (3.4, 1.5, 3.3, .92), (4.5, 1.65, 2.95, .98), (5.6, 1.45, 3.4, .9), (2.0, .4, 3.4, 1.0))]
    return crownify(t, top, L, 4)


def crownify(t, top, lobes, twigs, trunk=None):
    for c, r, sq in lobes:
        c = Vector(c); t.lobe(c, r, sq)
        if top is not None: a = top - UP * rr(0, .35)
        else:
            y = max(.3 * trunk[-1].y, c.y - 1.5); a = min(trunk, key=lambda p: abs(p.y - y))
        if (c - a).length < .4: continue
        pts = t.limb(curve(a, c + UP * .1, -.18 * (c - a).length * (1 if top else .3), 6, .05), .085 if top else .06, .022, 1)
        for i in range(twigs):   # twigs fan out inside the lobe
            d = Vector((math.cos(i * 2.4), .35 + .4 * (i % 2), math.sin(i * 2.4))).normalized(); s = pts[3 + i % 3]; t.limb(curve(s, c + d * r * .8, -.08, 2, .03), .02, .006, 2)
    return t


def spruce():
    t = Tree(2, 0x5e4a3c); H = 8.3; t.limb([Vector((0, H * i / 9 - .1, 0)) for i in range(10)], .18, .02, 0); t.lobes = [(Vector((0, y, 0)), max(.18, 1.75 * (1 - y / 8.6) ** .8), .55) for y in (1.1, 1.9, 2.8, 3.7, 4.6, 5.5, 6.4, 7.2)]
    return t


def spruce_cards(t, level, sh):
    H, t.extra = 8.3, []; y, w = .75, 0; dy = (.27, .46, .95)[level]
    while y < H - .55:
        f = y / H; L = 2.15 * (1 - f) ** .8 + .2; n = ((9, 7, 5)[level] if f < .55 else (7, 5, 4)[level] if f < .8 else (5, 4, 3)[level])
        for i in range(n):
            a = i / n * math.tau + w * 2.4 + rr(-.15, .15); e = -.32 + .75 * f + rr(-.07, .07); d = Vector((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); ln = L * rr(.88, 1.1)
            t.extra.append((Vector((0, y, 0)) + d * ln * .12, d, ln * .95, None, a))
            if level == 0 and f < .8: t.extra.append((Vector((0, y + .06, 0)) + d * ln * .45, (d + Vector((math.cos(a + 1.5), .1, math.sin(a + 1.5))) * (.5 if i % 2 else -.5)).normalized(), ln * .55, None, a))
        y += dy * (1 - .25 * f) * rr(.92, 1.08); w += 1
    P, N, C, UV, I = [], [], [], [], []; u0, v0 = CELL[2]
    def quad(p, d, h, x, wd):
        b = len(P)
        for sx, sy in ((-.5, 0), (.5, 0), (.5, 1), (-.5, 1)):
            q = p + x * sx * h * wd + d * sy * h - UP * (.10 * h * sy * sy); ax = Vector((q.x, 0, q.z)); nn = ((ax.normalized() if ax.length > .05 else d) * .8 + UP * .6).normalized(); rim = min(1, ax.length / (2.15 * (1 - min(.97, q.y / H)) ** .8 + .2))
            k = .34 + .72 * rim ** 1.3; P.append(q); N.append(nn); C.append([min(1, k)] * 3); UV.append((u0 + (sx + .5) / 3, v0 + sy * .5))
        I.extend([b, b + 1, b + 2, b, b + 2, b + 3])
    for j, (p, d, h, _, a) in enumerate(t.extra):
        x = d.cross(UP).normalized(); roll = Matrix.Rotation(math.sin(j * 1.7) * .5, 3, d); quad(p, d, h, roll @ x, (.95, 1.1, 1.5)[level])
    for a in range(3): quad(Vector((0, H - .95, 0)), UP, 1.0, Vector((math.cos(a * 1.05), 0, math.sin(a * 1.05))), .55)
    return dict(p=np.array(P), n=np.array(N), c=np.array(C), uv=np.array(UV), i=np.array(I))


def bush(tall):
    t = Tree(5, 0x5a4a3a); t.lobe((0, .42 * tall, 0), .62, .8)
    for i in range(4): a = i * 1.57 + .4; t.lobe((math.cos(a) * .42, .30 * tall + .08 * (i % 2), math.sin(a) * .42), .42, .85)
    return t


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); out = {}
    sizes = {0: ((820, .95), (165, 1.75), (44, 2.9)), 1: ((800, .82), (165, 1.5), (42, 2.5)), 3: ((640, .72), (170, 1.2), (44, 2.0)), 4: ((620, .72), (165, 1.2), (40, 2.0))}
    for k, fn in ((0, maple), (1, linden), (2, spruce), (3, birch), (4, apple)):
        t = fn(); sh = t.shade()
        for lv, tag in enumerate(("hi", "mid", "lo")):
            R.seed(k * 10 + lv); out["t%d_%s" % (k, tag)] = t.wood(lv, sh)
            out["c%d_%s" % (k, tag)] = spruce_cards(t, lv, sh) if k == 2 else t.cards(lv, *sizes[k][lv], sh, hang=.95 if k == 3 else 0)
            print("TREE", k, tag, "wood", len(out["t%d_%s" % (k, tag)]["i"]) // 3, "cards", len(out["c%d_%s" % (k, tag)]["i"]) // 3)
    for b, tall in ((0, 1), (1, 1.25)): R.seed(b); t = bush(tall); out["b%d" % b] = t.cards(0, 66, .58, t.shade()); print("BUSH", len(out["b%d" % b]["i"]) // 3)
    print("WROTE", glb_pack.write(OUT, out) // 1024, "KB")
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args: preview(out, args[0])


def preview(out, path):
    sc = bpy.context.scene; im = bpy.data.images.load(os.path.join(ASSETS, "leaf-cards.jpg")); im.colorspace_settings.name = "Non-Color"
    def mat(card, tint):
        m = bpy.data.materials.new("m"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new; nn = nt.nodes.new; o = nn("ShaderNodeOutputMaterial"); d = nn("ShaderNodeBsdfDiffuse"); a = nn("ShaderNodeAttribute"); a.attribute_name = "C"
        if not card: L(a.outputs[0], d.inputs[0]); L(d.outputs[0], o.inputs[0]); return m
        t = nn("ShaderNodeTexImage"); t.image = im; s = nn("ShaderNodeSeparateColor"); L(t.outputs[0], s.inputs[0]); mu = nn("ShaderNodeMath"); mu.operation = "MULTIPLY_ADD"; mu.inputs[1].default_value = 1.76; mu.inputs[2].default_value = .12; L(s.outputs[0], mu.inputs[0])
        v1 = nn("ShaderNodeVectorMath"); v1.operation = "SCALE"; L(a.outputs[0], v1.inputs[0]); L(mu.outputs[0], v1.inputs["Scale"]); v2 = nn("ShaderNodeVectorMath"); v2.operation = "MULTIPLY"; L(v1.outputs[0], v2.inputs[0]); v2.inputs[1].default_value = tint; L(v2.outputs[0], d.inputs[0])
        g = nn("ShaderNodeMath"); g.operation = "GREATER_THAN"; g.inputs[1].default_value = .42; L(s.outputs[1], g.inputs[0]); tr = nn("ShaderNodeBsdfTransparent"); mx = nn("ShaderNodeMixShader"); L(g.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(d.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); return m
    tints = [(.16, .30, .06), (.20, .34, .07), (.07, .17, .08), (.30, .40, .09), (.85, .45, .55), (.14, .30, .06)]
    def put(n, x, y, card, k):
        m = out[n]; me = bpy.data.meshes.new(n); p = m["p"]; me.from_pydata([(q[0], -q[2], q[1]) for q in p], [], [tuple(int(j) for j in f) for f in m["i"].reshape(-1, 3)]); at = me.attributes.new("C", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([m["c"], np.ones((len(p), 1))], 1).ravel().astype(np.float32))
        if card:
            uv = me.uv_layers.new(); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", vi); uv.data.foreach_set("uv", m["uv"][vi].ravel().astype(np.float32))
        me.normals_split_custom_set_from_vertices([(q[0], -q[2], q[1]) for q in m["n"]]); me.materials.append(mat(card, tints[k])); o = bpy.data.objects.new(n, me); o.location = (x, y, 0); sc.collection.objects.link(o)
    for lv, tag in enumerate(("hi", "mid", "lo")):
        for k in range(5): put("t%d_%s" % (k, tag), k * 6 - 12, lv * 11, False, k); put("c%d_%s" % (k, tag), k * 6 - 12, lv * 11, True, k)
    put("b0", -4, -5, True, 5); put("b1", 0, -5, True, 5)
    bpy.ops.mesh.primitive_plane_add(size=200); w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.5, .7, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .8
    s = bpy.data.lights.new("s", "SUN"); s.energy = 4; so = bpy.data.objects.new("s", s); so.rotation_euler = (.8, .2, .5); sc.collection.objects.link(so)
    c = bpy.data.cameras.new("c"); c.lens = 30; co = bpy.data.objects.new("c", c); co.location = (0, -24, 7); co.rotation_euler = (1.45, 0, 0); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = "CYCLES"; sc.cycles.samples = 40; sc.cycles.transparent_max_bounces = 24; sc.render.resolution_x, sc.render.resolution_y = 1800, 1000; sc.render.filepath = path; sc.view_settings.view_transform = "Standard"; bpy.ops.render.render(write_still=True)


main()
