"""City Fun Time's seven oldest figments, sculpted again by us (2026-12-31; they were an outside pack's low poly ones):
greenblob, pinkblob, spikyblob (sidewalk slimes; spikyblob is also King Blob), ghost (Lost-sock ghost), ghostskull (Static wisp),
fatpigeon (Pigeonzilla) and pigeon (Seagull sniper, it flies). Same file names: theme/assets/mon-<name>.glb.

    python -I tools/slots.py blender tools/figments_old1.py -- [names...] [--shots DIR] [--out DIR]

Built with the Fig of tools/creatures_c.py (painted layers, eyes that look and blink) on top of the one of tools/figments_late.py (feet on
the ground). Clips: Idle Walk Run Punch HitReact Death. New here: carve (a real mouth, cut into the body), pull (a bone that moves a soft
patch of skin), cast (where something sits on the skin), sweep (a skin through rings, a material per ring).
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bmesh  # noqa: E402
import bpy  # noqa: E402
import creatures_c as C  # noqa: E402
import figment_kit as K  # noqa: E402
import figments_late as L  # noqa: E402
from creatures_a import feather, webfoot  # noqa: E402
from creatures_c import add, blinks, curve, hold, lerps, shade, smooth, spline  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
LR = ((-1, "L"), (1, "R"))
R = math.radians
sin = lambda t, k=1, p=0.0: math.sin(2 * math.pi * (k * t + p))
cos = lambda t, k=1, p=0.0: math.cos(2 * math.pi * (k * t + p))
up = lambda x: max(0.0, x)
STRIKE = lambda t: curve(t, (0, 0), (0.38, 1), (0.5, 1.1), (0.62, -1.15), (0.8, -0.8), (1, 0))   # wind up, hold, WHAM, back
FLINCH = lambda t: curve(t, (0, 0), (0.14, 1), (0.4, -0.25), (0.7, 0.08), (1, 0))


def _knit(cols, rows, axis="z", c=(0, 0, 0)):
    """rows of little V stitches round an axis (z: a leg, x: a foot lying sideways)"""
    def fn(N, link, P, noise, mt, mix, out, col):
        s = N("ShaderNodeSeparateXYZ"); link(P, s.inputs[0]); x, y, z = s.outputs
        a, b, v = (x, y, z) if axis == "z" else (mt("SUBTRACT", z, c[2]), y, x)
        u = mt("MULTIPLY", mt("ARCTAN2", a, mt("MULTIPLY", b, -1.0)), cols / (2 * math.pi))
        d = mt("ABSOLUTE", mt("SUBTRACT", mt("FRACT", mt("ADD", u, 100.0)), 0.5))
        w = mt("FRACT", mt("ADD", mt("MULTIPLY_ADD", v, rows, 100.0), mt("MULTIPLY", d, 1.1)))
        h = mt("MULTIPLY", mt("SINE", mt("MULTIPLY", w, math.pi)), mt("SINE", mt("MULTIPLY", mt("SUBTRACT", 1.0, mt("ABSOLUTE", mt("SUBTRACT", mt("MULTIPLY", d, 4.0), 1.0))), math.pi / 2)))
        return h, mix(mt("MULTIPLY", mt("SUBTRACT", 1.0, h, clampit=True), 0.42), out, tuple(q * 0.42 for q in col[:3]) + (1,))
    return fn


def _plume(N, link, P, noise, mt, mix, out, col):   # small feathers lying over each other, seen from the front and the sides
    s = N("ShaderNodeVectorMath"); s.operation = "MULTIPLY"; link(P, s.inputs[0]); s.inputs[1].default_value = (1, 1, 0.62)
    n = N("ShaderNodeTexVoronoi"); n.inputs["Scale"].default_value = 9.5; n.inputs["Randomness"].default_value = 0.55; link(s.outputs[0], n.inputs["Vector"])
    d = n.outputs["Distance"]; h = mt("SUBTRACT", mt("ADD", noise(30, 5, 0.7, 1.2), 0.6), mt("MULTIPLY", d, 0.9))
    return h, mix(mt("MULTIPLY", mt("SUBTRACT", mt("MULTIPLY", d, 1.9), 0.55, clampit=True), 0.5), out, tuple(q * 0.4 for q in col[:3]) + (1,))


K.EXTRA.update(knit=_knit(30, 21), knitx=_knit(26, 21, "x", (0, 0, 1.3)), knita=_knit(14, 24), plume=_plume)
K.KINDS.update(jelly=(0.09, 0.0, None, 0, 0), wetdark=(0.3, 0.0, None, 0, 0), knit=(0.92, 0.0, "knit", 0.9, 0), knitx=(0.92, 0.0, "knitx", 0.9, 0), knita=(0.92, 0.0, "knita", 0.6, 0),
               plume=(0.78, 0.0, "plume", 0.55, 0), smoke=(0.5, 0.0, None, 0, 0), beak=(0.35, 0.0, "skin", 0.12, 0), horn2=(0.45, 0.0, "skin", 0.2, 0.2), leather=(0.55, 0.0, "skin", 0.4, 0.3), goldy=(0.26, 0.9, "brushed", 0.08, 0.2))


class Fig(C.Fig, L.Fig):
    webp, uvang = 62, 60
    VIEWS = ((-28, 14, "Idle", 0.02), (0, 6, "Punch", 0.3), (62, 12, "Walk", 0.25), (155, 18, "Run", 0.4), (-60, 8, "Punch", 0.64), (24, 10, "HitReact", 0.2))

    def __init__(self, name, height): super().__init__(name, height); self.name = name

    def _nodes(self, key):   # a glow under 0.1 = light inside jelly: the painted colours, faintly, in the glow map
        use = super()._nodes(key); m, _, _, glow, _ = self.mats[key]
        if not 0 < glow < 0.1: return use
        nt = m.node_tree

        def use2(what, image):
            use("col" if what == "glow" else what, image)
            if what != "glow": return
            s = next(n for n in nt.nodes if n.type == "EMISSION").inputs[0]; n = nt.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = "MULTIPLY"; n.inputs[0].default_value = 1; n.inputs[7].default_value = (glow, glow, glow, 1)
            if s.links: nt.links.new(s.links[0].from_socket, n.inputs[6])
            else: n.inputs[6].default_value = s.default_value
            nt.links.new(n.outputs[2], s)
        return use2

    def eye2(self, n, parent, at, r, lid, iris="#38bdf8", yaw=0.0, pitch=0.0, pupil=0.55, size=46, rest=-35, tilt=0.0, white="#fffaf0", lash="#2a1a2e", seg=22, low=None, lowcut=0.6):
        """as in creatures_c.py, but the ball, iris and pupil are one skin (round edges, nothing shines through)"""
        p = Vector(at); self.bone("eye" + n, at, p + Vector((0, 0, r)), parent); self.bone("lid" + n, at, p + Vector((0, 0, r)), parent); self.yaw[n] = yaw; e = "eye" + n
        L_ = K.Euler((R(pitch), 0, R(yaw))).to_matrix() @ Vector((0, -1, 0)); X = Vector((0, 0, 1)).cross(L_).normalized(); U = L_.cross(X)
        wh, rim, im, pu, g = self.mat(white, "eye"), self.mat(shade(iris, 0.3), "eye"), self.mat(iris, "eye", tag=n), self.mat("#0b0a12", "eye"), self.mat("#ffffff", "glow", 0.75)
        self.spot(im, shade(iris, 2.2), p + L_ * r + U * -r * 0.5, r * 0.7, 0.9, 0.95); ps = size * pupil
        rings = [(2, pu), (ps * 0.55, pu), (ps, pu), ((ps + size) / 2, im), (size, im), (size * 1.1, rim), (size * 1.1 + 14, wh), (90, wh), (118, wh)]; bulge = lambda a: r * (1 + 0.035 * math.exp(-(a / size) ** 4))
        self.sweep([m for _, m in rings[1:]], e, [[p + (L_ * math.cos(R(a)) + (X * math.cos(k) + U * math.sin(k)) * math.sin(R(a))) * bulge(a) for k in [2 * math.pi * i / seg for i in range(seg)]] for a, _ in rings], caps=(True, False))
        for d, k in ((L_ * 0.86 + U * 0.42 - X * 0.3, 0.17), (L_ * 0.9 - U * 0.34 + X * 0.28, 0.08)): d.normalize(); self.ball(g, e, p + d * r * 1.005, tuple(r * k * q for q in (1, 1, 1)), seg=8, rings=5)
        if lid:
            away = p + self.FAR; self.ball(lid, "lid" + n, away, r * 1.1, (rest, tilt, yaw), seg=16, rings=10, cut=0.0); m = self._m(away, (rest, tilt, yaw))
            self.tube(self.mat(lash, "eye"), "lid" + n, [m @ Vector((math.cos(a) * r * 1.11, math.sin(a) * r * 1.11, 0)) for a in [-math.pi + 0.2 + (math.pi - 0.4) * i / 12 for i in range(13)]], lerps([r * 0.03, r * 0.085, r * 0.03], 13), 4)
        if low: self.ball(low, parent, at, r * 1.085, (180 - 32, 0, yaw), seg=18, cut=lowcut)

    def stick(self, body, at, since):
        """everything made since then moves with the skin at that place"""
        at = Vector(at); v = min(body.data.vertices, key=lambda q: (q.co - at).length_squared); ws = [(body.vertex_groups[g.group].name, g.weight) for g in v.groups if g.weight > 0.02]
        for o in self.parts[since:]:
            o.vertex_groups.clear()
            for n, w in ws: o.vertex_groups.new(name=n).add(range(len(o.data.vertices)), w, "REPLACE")

    reach = 1.0   # how far shadows reach in the bake; feathers lying over each other want less, or they turn black

    def finish(self, *a, **k): self.h0 = self.h; self.h *= self.reach; self.dirt /= self.reach; super().finish(*a, **k)

    def _unwrap(self, o):   # the eyes get more of the picture than their size: that is where everybody looks
        super()._unwrap(o); mats = {i for i, m in enumerate(o.data.materials) if m and "-eye-" in m.name}; uv = o.data.uv_layers.active.data
        for q in o.data.polygons:
            if q.material_index in mats:
                for i in q.loop_indices: uv[i].uv = uv[i].uv * 1.9
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(margin=0.0035, rotate=True); bpy.ops.object.mode_set(mode="OBJECT")

    loose = ()   # bones (first letters) of what swings away from the body: the skin behind it stays

    def _bury(self, o):
        if not self.loose: return super()._bury(o)
        ids = {g.index for g in o.vertex_groups if g.name.startswith(self.loose)}; free = {v.index for v in o.data.vertices if sum(g.weight for g in v.groups if g.group in ids) > 0.5}; two = o.copy(); two.data = o.data.copy(); bpy.context.scene.collection.objects.link(two)
        for x, want in ((o, False), (two, True)): bm = bmesh.new(); bm.from_mesh(x.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.index in free for v in f.verts) != want], context="FACES"); bm.to_mesh(x.data); bm.free(); super()._bury(x)
        bpy.context.view_layer.update()
        for x in bpy.context.view_layer.objects: x.select_set(x in (o, two))
        bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); return o

    def _rig(self, o): self.h = self.h0; return super()._rig(o)

    def grow(self, bones, at, k, mats=()):
        """makes what hangs on these bones k times as big round a point: shape, bones and paint"""
        at = Vector(at); to = lambda p, w=1.0: at + (p - at) * (1 + (k - 1) * w)
        for o in self.parts:
            ids = {g.index for g in o.vertex_groups if g.name in bones}
            for v in o.data.vertices:
                w = min(1.0, sum(g.weight for g in v.groups if g.group in ids))
                if w > 0: far = self.FAR if v.co.z > self.FAR.z / 2 else Vector(); v.co = to(v.co - far, w) + far
        for b in bones: h, t, q = self.bones[b]; self.bones[b] = (to(h) if b != "head" else h, to(t), q)
        for m in mats: self.lay[m] = [("spot", x[1], to(x[2]), tuple(q * k for q in x[3]), *x[4:]) if x[0] == "spot" else (x[0], x[1], to(x[2]), to(x[3]), *x[4:]) for x in self.lay.get(m, [])]

    # ---- shapes
    def sweep(self, mats, bone, rows, caps=(True, True), closed=False, inside=False):
        """a skin through rings of points; mats = one material, or one per strip between two rings"""
        n = len(rows) - (0 if closed else 1); ms = mats if isinstance(mats, list) else [mats] * n; use = list(dict.fromkeys(ms))
        bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rows]; m = len(rows[0])
        for i in range(n):
            a, b = V[i], V[(i + 1) % len(V)]
            for j in range(m): bm.faces.new([a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]]).material_index = use.index(ms[i])
        if not closed:
            if caps[0]: bm.faces.new(V[0][::-1]).material_index = use.index(ms[0])
            if caps[1]: bm.faces.new(V[-1]).material_index = use.index(ms[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); inside and bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); idx = [f.material_index for f in bm.faces]
        o = self._new(bm, use[0], bone)
        for k in use[1:]: o.data.materials.append(self.mats[k][0])
        for p, i in zip(o.data.polygons, idx): p.material_index = i
        return o

    def loop(self, mat, bone, pts, r, seg=6):
        """a closed tube through points"""
        P = [Vector(p) for p in pts]; n = len(P); rows, side = [], None; c = sum(P, Vector()) / n
        for i, p in enumerate(P):
            t = (P[(i + 1) % n] - P[i - 1]).normalized(); s = p - c; s = (s - t * s.dot(t)).normalized(); q = s.cross(t); rows.append([p + (s * math.cos(a) + q * math.sin(a)) * r for a in [2 * math.pi * k / seg for k in range(seg)]])
        return self.sweep(mat, bone, rows, closed=True)

    def carve(self, o, mat, bone, at, size, rot=(0, 0, 0), top=0.3, bend=0.0, lip=None, lipr=0.014, seg=22):
        """cuts a mouth: size = half width, depth, half height; top = how much of the upper half is left; bend > 0 = the corners go up"""
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=12, radius=1)
        for v in bm.verts: v.co.z = v.co.z * (top if v.co.z > 0 else 1) + bend * v.co.x ** 2
        bm.transform(self._m(at, rot, size)); me = bpy.data.meshes.new("cut"); bm.to_mesh(me); bm.free(); cut = bpy.data.objects.new("cut", me); bpy.context.scene.collection.objects.link(cut); me.materials.append(self.mats[mat][0])
        m = o.modifiers.new("b", "BOOLEAN"); m.operation = "DIFFERENCE"; m.object = cut; m.solver = "EXACT"; m.material_mode = "TRANSFER"
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; bpy.data.objects.remove(cut); bpy.context.view_layer.update()
        inside = {i for i, q in enumerate(o.data.materials) if q and q.name == self.mats[mat][0].name}
        bm = bmesh.new(); bm.from_mesh(me); nxt = {}
        for f in bm.faces: f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2 and (e.link_faces[0].material_index in inside) != (e.link_faces[1].material_index in inside):
                e.smooth = False
                for a, b in (tuple(e.verts), tuple(e.verts)[::-1]): nxt.setdefault(a, []).append(b)
        path = []
        if nxt:
            a = next(iter(nxt)); prev = None
            while a not in path:
                path.append(a); b = [v for v in nxt[a] if v is not prev]; prev = a
                if not b: break
                a = b[0]
        pts = [v.co.copy() for v in path]; bm.to_mesh(me); bm.free(); self.skin(o, bone); print("MOUTH", self.name, len(pts), "points round the edge")
        if lip and len(pts) > 5:
            ln = [0.0]
            for a, b in zip(pts, pts[1:] + pts[:1]): ln.append(ln[-1] + (b - a).length)
            q, n = [], 22   # evenly spaced
            for k in range(n):
                s = ln[-1] * k / n; i = max(j for j in range(len(pts)) if ln[j] <= s); q.append(pts[i].lerp(pts[(i + 1) % len(pts)], (s - ln[i]) / max(1e-9, ln[i + 1] - ln[i])))
            q = [(q[k - 1] + q[k] * 2 + q[(k + 1) % n]) / 4 for k in range(n)]; return o, self.loop(lip, bone, q, lipr, 5)
        return o, None

    def pull(self, objs, bone, at, size, k=1.0):
        """gives a soft patch of skin (an ellipsoid) to one more bone"""
        at = Vector(at)
        for o in objs:
            if not o: continue
            g = o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)
            for v in o.data.vertices:
                d = v.co - at; w = k * smooth(1.35 * (1 - math.sqrt(sum((a / b) ** 2 for a, b in zip(d, size)))))
                if w < 0.02: continue
                for x in list(v.groups):
                    if x.group != g.index: o.vertex_groups[x.group].add([v.index], x.weight * (1 - w), "REPLACE")
                g.add([v.index], w, "REPLACE")

    def cast(self, o, at, d):
        """the first point of o's skin from `at` along d, and which way the skin faces there"""
        bm = bmesh.new(); bm.from_mesh(o.data); T = BVHTree.FromBMesh(bm); bm.free(); h = T.ray_cast(Vector(at), Vector(d).normalized())
        if h[0] is None: h = T.find_nearest(Vector(at))
        return h[0], h[1]

    @staticmethod
    def face(n, spin=0.0):   # the turn that points z along n
        q = Vector(n).to_track_quat("Z", "Y"); e = (q.to_matrix() @ K.Matrix.Rotation(R(spin), 3, "Z")).to_euler(); return tuple(math.degrees(x) for x in e)

    def bubbles(self, mat, o, spots, light, base):   # air in jelly: a pale rim, the jelly's colour in it, a glint
        for a, z, r in spots:
            p, n = self.cast(o, (math.sin(R(a)) * 2, -math.cos(R(a)) * 2, z), (-math.sin(R(a)), math.cos(R(a)), 0)); self.spot(mat, light, p, r, 0.18, 0.75); self.spot(mat, base, p + Vector((0, 0, r * 0.1)), r * 0.76, 0.35, 0.85); self.spot(mat, "#ffffff", p + Vector((math.cos(R(a)) * -r * 0.3, math.sin(R(a)) * -r * 0.3, r * 0.38)), r * 0.2, 0.4, 0.95)

    def six(self, idle, walk, run, atk, hit, die, secs=(4.0, 0.93, 0.6)):
        self.clip("Idle", secs[0], idle); self.clip("Walk", secs[1], walk); self.clip("Run", secs[2], run); self.clip("Punch", 0.93, atk); self.clip("HitReact", 0.53, hit); self.clip("Death", 0.93, die)


# ------------------------------------------------------------------------------------------------ what lies about in the street
def bottlecap(f, bone, p, n, r, col, deep="#8e979f", spin=0.0, inside=False, word=None, liner="#e8dcc0"):
    """a crown cap: 21 flutes. inside = lying open side out (on a slime's head that makes a crown)"""
    paint, back = f.mat(col, "goldy" if inside else "paint", 0, 0.35, tag="cap"), f.mat(liner, "plastic", tag="liner"); N, q = 21, Vector(n).to_track_quat("Z", "Y").to_matrix(); p = Vector(p); h = r * 0.48
    if inside: N = 13; h *= 1.25
    def ring(rad, z, w, pt=0.0): return [p + q @ Vector((math.cos(a + R(spin)) * rad * (1 + w * math.cos(N * a)), math.sin(a + R(spin)) * rad * (1 + w * math.cos(N * a)), z + pt * math.cos(N * a))) for a in [2 * math.pi * i / (N * 2) for i in range(N * (4 if inside else 2))]]
    if inside: f.sweep([paint] * 5 + [back], bone, [ring(r * 0.62, 0, 0), ring(r * 0.8, h * 0.1, 0.0), ring(r * 0.88, h * 0.45, 0.03), ring(r * 1.03, h * 1.3, 0.06, h * 0.3), ring(r * 0.96, h * 1.28, 0.06, h * 0.3), ring(r * 0.78, h * 0.4, 0.0), ring(r * 0.5, h * 0.3, 0)])
    else: f.sweep([paint] * 4, bone, [ring(r * 1.03, 0, 0.075), ring(r * 0.98, h * 0.4, 0.05), ring(r * 0.88, h * 0.82, 0.01), ring(r * 0.74, h, 0), ring(r * 0.3, h * 1.04, 0)])
    if word: f.words(f.mat("#fff6e4", "plastic"), bone, word, p + q @ Vector((0, 0, h * 1.03)), r * 1.15, f.face(n, spin), 0.004)


def coin(f, bone, p, n, r, spin=0.0, word="1", col="#f4b92e"):
    g = f.mat(col, "goldy", tag="coin"); ro = f.face(n, spin); f.lathe(g, bone, [(0, -r * 0.12), (r * 0.94, -r * 0.12), (r, -r * 0.06), (r, r * 0.06), (r * 0.94, r * 0.13), (r * 0.8, r * 0.13), (r * 0.76, r * 0.06), (0, r * 0.06)], p, ro, 22)
    f.words(f.mat(shade(col, 1.6), "goldy", tag="coinw"), bone, word, Vector(p) + Vector(n).normalized() * r * 0.07, r * 1.35, ro, r * 0.06)


def leaf(f, bone, a, tip, w, out, col="#ef8a2b", vein="#8a4a17"):
    """one autumn leaf with lobes and veins"""
    a, b = Vector(a), Vector(tip); d = (b - a); O = Vector(out); O = (O - d * O.dot(d) / d.length_squared).normalized(); X = d.normalized().cross(O); W = [0.12, 0.7, 0.52, 1.0, 0.62, 0.72, 0.3, 0.02]; m = f.mat(col, "leaf", tag="leaf"); f.spot(m, "#ffd04a", a + d * 0.45, w * 1.3, 0.9, 0.7); f.spot(m, "#d2452a", b, w * 1.1, 0.8, 0.8)
    f.sheet(m, bone, [[a + d * (i / 7) + X * v * w * W[i] + O * (0.25 * w * abs(v) + 0.3 * w * math.sin(i * 0.9)) for v in (-1, -0.5, 0, 0.5, 1)] for i in range(8)], 0.008); f.tube(f.mat(vein, "wetdark"), bone, [a - d * 0.22, a + O * 0.01, a + d * 0.5 + O * (0.3 * w * math.sin(3.2) + 0.012), a + d * 0.9 + O * 0.01], [w * 0.09, w * 0.08, w * 0.05, w * 0.02], 5)


def collar(f, mat, bone, p, n, r, t=0.02, h=1.1):   # the jelly closing round something that is stuck in it
    f.ball(mat, bone, tuple(Vector(p) - Vector(n).normalized() * t * 0.35), (r + t, r + t, t * h), f.face(n), 16, 8, 0.0)


# ============================================================================================================ the slimes
def hop(t, h=0.2, big=1.0):
    """one jump: (how tall, how high off the ground, which way it is going)"""
    z = h * up(math.sin(math.pi * (t - 0.2) / 0.56)) if 0.2 < t < 0.76 else 0.0
    s = curve(t, (0, 0.92), (0.12, 0.72), (0.27, 1.26), (0.5, 1.0), (0.7, 1.16), (0.82, 0.68), (0.92, 1.04), (1, 0.92)); return 1 + (s - 1) * big, z, curve(t, (0, 0), (0.2, 0.3), (0.3, 1), (0.5, 0), (0.7, -1), (0.8, -0.4), (0.9, 0.35), (1, 0))


def squish(k): return (1 / math.sqrt(k), 1 / math.sqrt(k), k)


def greenblob():
    """Sidewalk slime, green: a happy gumdrop that has rolled over the whole street and kept the best bits. It only wants to play with your money."""
    f = Fig("greenblob", 1.05); f.dirt = 0.01; rn = random.Random(4); B = f.ball
    f.bone("root", (0, 0, 0), (0, 0, 0.25)); f.bone("body", (0, 0, 0.22), (0, 0, 0.55), "root"); f.bone("top", (0, 0.02, 0.6), (0.02, 0.04, 0.82), "body"); f.bone("tip", (0.03, 0.05, 0.84), (0.2, 0.08, 1.0), "top"); f.bone("mouth", (0, -0.42, 0.33), (0, -0.42, 0.45), "body")
    base = "#3fc43c"; j = f.mat(base, "jelly", 0.005, tag="body")
    f.grad(j, "#9fd52a", (0, 0, 0.3), (0, 0, 0.0), 0.95); f.grad(j, "#1f9a45", (0, -0.05, 0.4), (0, 0.5, 0.55), 0.7); f.grad(j, "#97d838", (0, 0, 0.72), (0.1, 0, 1.0), 0.9); f.spot(j, "#6fe04e", (0, -0.42, 0.5), (0.4, 0.3, 0.34), 0.9, 0.7)
    for s in (-1, 1): f.spot(j, "#ff9a7a", (s * 0.315, -0.33, 0.36), (0.095, 0.12, 0.062), 0.7, 0.8)
    P = [B(j, "root", (0, 0, 0.1), (0.5, 0.47, 0.13), seg=20), B(j, "root", (0, 0, 0.36), (0.43, 0.4, 0.35), seg=20), B(j, "root", (0, 0.02, 0.62), (0.31, 0.29, 0.24), seg=18), f.curl(j, "root", [(0, 0.03, 0.72), (0.0, 0.05, 0.9), (0.09, 0.06, 1.03), (0.2, 0.06, 1.0), (0.215, 0.05, 0.92)], [0.17, 0.1, 0.066, 0.052, 0.038], 12, 10)]
    for a, r, d in ((-62, 0.13, 0.46), (-20, 0.1, 0.5), (28, 0.13, 0.49), (75, 0.11, 0.49), (118, 0.14, 0.46), (165, 0.12, 0.47), (212, 0.13, 0.48), (252, 0.1, 0.5)): P.append(B(j, "root", (math.sin(R(a)) * d, -math.cos(R(a)) * d, 0.055), (r, r, 0.06)))
    for s in (-1, 1): P += [B(j, "root", (s * 0.17, -0.25, 0.56), (0.2, 0.17, 0.2)), B(j, "root", (s * 0.27, -0.27, 0.33), (0.13, 0.13, 0.1))]
    o = f.fuse(j, "root", P, 0.018, 5, 2900); bones = ["root", "body", "top", "tip"]
    f.bubbles(j, o, ((62, 0.62, 0.03), (52, 0.17, 0.03), (-28, 0.15, 0.024), (12, 0.8, 0.022), (110, 0.4, 0.05), (125, 0.58, 0.03), (165, 0.3, 0.04), (195, 0.55, 0.05), (232, 0.42, 0.03), (250, 0.62, 0.04)), "#d9ff8a", "#46cc42")
    dark, tongue, tooth = f.mat("#4a1430", "wetdark"), f.mat("#ff6f8e", "gloss"), f.mat("#fffdf2", "china")
    o, lip = f.carve(o, dark, bones, (0, -0.4, 0.335), (0.17, 0.16, 0.13), (-6, 0, 0), 0.22, 0.32, j, 0.013)
    [f.pull([o], "body", (s * 0.165, -0.3, 0.62), (0.3, 0.32, 0.31)) for s in (-1, 1)]; f.pull([o, lip], "mouth", (0, -0.42, 0.32), (0.26, 0.2, 0.17))
    B(tongue, "mouth", (0.02, -0.375, 0.25), (0.095, 0.1, 0.045), (14, 0, 0), 12); f.box(tooth, "mouth", (-0.045, -0.425, 0.337), (0.062, 0.03, 0.05), (-6, 0, 4), 0.014, 2)
    for s, n in LR: f.eye2(n, "body", (s * 0.165, -0.335, 0.6), 0.158 if s < 0 else 0.146, f.mat("#2fae3c", "jelly", 0.004), "#8a5a2a", s * 7, 2, 0.66, 52, -76, -5 * s, white="#fbf8ec", lash="#125a2a", seg=22)
    # the collection
    k0 = len(f.parts); p, n = f.cast(o, (-1.2, -0.75, 0.42), (1, 0.62, -0.02)); bottlecap(f, "body", p - n * 0.012, n + Vector((0, 0, 0.12)), 0.082, "#e63a32", spin=10, word="*"); collar(f, j, "body", p, n, 0.086, 0.017); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (1.2, -0.42, 0.3), (-1, 0.32, 0)); coin(f, "body", p + n * 0.02, n + Vector((0, -0.1, 0.12)), 0.085, 20); collar(f, j, "body", p, n, 0.075, 0.018, 0.7); f.stick(o, p, k0)
    leaf(f, "top", (-0.1, 0.05, 0.8), (-0.24, 0.0, 1.0), 0.075, (0.3, -1, 0.35))
    k0 = len(f.parts); p, n = f.cast(o, (0.3, 2, 0.5), (0, -1, 0)); steel = f.mat("#c3ccd4", "chrome"); X = Vector((1, 0, 0.35)).normalized(); U = n.cross(X).normalized(); Q = lambda x, y, z=0.012: p + X * x + U * y + n * z
    f.tube(steel, "body", [Q(-0.03, 0.05), Q(-0.03, -0.05), Q(0.0, -0.085), Q(0.03, -0.05), Q(0.03, 0.07), Q(0.005, 0.1), Q(-0.018, 0.07), Q(-0.018, -0.03), Q(0, -0.055), Q(0.017, -0.03), Q(0.017, 0.04)], 0.007, 5); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (-0.7, 2, 0.35), (0.25, -1, 0)); f.lathe(f.mat("#3fa7f0", "plastic"), "body", [(0, 0), (0.05, 0), (0.062, 0.012), (0.056, 0.024), (0.045, 0.016), (0, 0.014)], p, f.face(n), 16)
    for a in (45, 135, 225, 315): f.ball(dark, "body", p + K.Euler([R(q) for q in f.face(n)]).to_matrix() @ Vector((math.cos(R(a)) * 0.017, math.sin(R(a)) * 0.017, 0.015)), 0.007, seg=6)
    f.stick(o, p, k0)
    return slimy(f, 1.0)


def slimy(f, spring, king=False, bubble=False, tips=("tip",)):
    """how all the slimes move: everything is a squash"""
    def pose(s=1.0, z=0.0, v=0.0, lean=0.0, side=0.0, yaw=0.0, shut=0.0, wide=0.0, gx=0.0, gz=0.0, mw=1.0, mh=1.0, y=0.0, wob=0.0, only=None, bub=None):
        d = {"root": {"s": squish(s), "l": (0, y, z), "r": (lean, side, yaw)}, "body": {"r": (lean * 0.35, side * 0.5, 0), "s": squish(1 + wob * 0.05)}, "top": {"r": (lean * 0.4 + 10 * v, side * 0.9 + 5 * wob, 0), "s": squish(1 + (s - 1) * 0.35 - wob * 0.06)}, "mouth": {"s": (mw, 1, mh)}}
        for i, t in enumerate(tips): d[t] = {"r": ((8 if king else 24) * v, (8 if king else 30) * v * (-1 if t.endswith("L") else 1) + side * 1.6 + 16 * wob, 0), "s": 1 + 0.12 * abs(v)}
        if bub is not None: d["bubble"] = {"s": max(0.02, bub), "r": (0, 6 * sin(z * 3), 0)}
        return add(d, f.look(shut, gx, gz, wide=wide, only=only))

    def idle(t):   # breathes, looks about, a wobble runs through it, a small hop of joy
        br = 0.045 * sin(t, 4); g = curve(t, (0, 0), (0.06, 1), (0.24, 1), (0.29, -1), (0.44, -1), (0.5, 0), (1, 0)); j = up(math.sin(math.pi * (t - 0.62) / 0.1)) if 0.62 < t < 0.72 else 0.0
        c = curve(t, (0.52, 0), (0.58, -0.2), (0.64, 0.16), (0.7, 0.06), (0.74, -0.24), (0.79, 0.12), (0.84, -0.05), (0.9, 0)); w = math.exp(-up(t - 0.74) * 14) * sin(t, 16) if t > 0.74 else 0.0
        q = dict(shut=max(blinks(t, 0.27, 0.47, 0.75, 0.93, w=0.026), 0), gz=20 * g, gx=-5 * abs(g), side=5 * g, yaw=9 * g, wob=0.8 * w, v=0.35 * sin(t, 4, -0.1) + 1.2 * c)
        if bubble:   # it blows a bubble of itself, bigger, bigger... pop
            b = curve(t, (0, 0.0), (0.08, 0.35), (0.5, 1.25), (0.575, 1.5)) if t < 0.58 else 0.0; pop = curve(t, (0.578, 0), (0.6, 1), (0.8, 0.8), (0.86, 0)) if t > 0.578 else 0.0; chew = sin(t, 14) if t > 0.86 else 0
            q.update(gz=11 * g * (1 - pop), gx=curve(t, (0, 0), (0.3, 7), (0.57, 12), (0.6, -6), (0.85, 0)), wide=9 * pop, shut=blinks(t, 0.2, 0.42, 0.586, 0.9, w=0.024)); return pose(1 + br + c * 0.7, 0.09 * j, bub=b, mw=1 + 0.25 * pop + 0.12 * chew - 0.1 * (b > 0.1), mh=1 + 0.7 * pop - 0.25 * chew, **q)
        if king: q.update(shut=max(q["shut"], 0.12), side=3 * g); return pose(1 + br * 0.8 + c * 0.45, 0, mw=1 + 0.08 * sin(t, 2), mh=1 + 0.3 * up(sin(t, 3)), **q)
        return pose(1 + br + c, 0.14 * j, mw=1 + 0.12 * j - 0.1 * abs(g), mh=1 + 0.35 * j - 0.3 * abs(g) + 0.06 * sin(t, 4), **q)

    def gait(h, big, lean, yaw):
        def fn(t):
            s, z, v = hop(t, h, big); return pose(s, z, v, lean * curve(t, (0, 0.2), (0.25, 1), (0.6, 0.2), (0.8, -0.3), (1, 0.2)), 0, yaw * sin(t), blinks(t, 0.82, w=0.07) * 0.8, 6 * up(v), 0, 0, 1 + 0.12 * up(v), 1 + 0.5 * up(v) - 0.35 * up(-v), bub=0.0 if bubble else None, wob=0.6 * sin(t, 2) * (t > 0.8))
        return fn

    def atk(t):   # draws itself up tall, holds its breath, and lands on you face first
        k = STRIKE(t); u, w = up(k), up(-k); hit = curve(t, (0.56, 0), (0.64, 1), (0.8, 0.5), (1, 0)); return pose(1 + 0.42 * u * (1 - hit) - 0.34 * hit, 0.1 * u, 0.9 * k, -20 * u + 40 * w, 0, 0, 0.25 * w, 8 * u, 6 * u, 0, 1 - 0.25 * u + 0.35 * w, 1 - 0.55 * u + 0.75 * w, y=0.08 * u - 0.12 * w, bub=(curve(t, (0, 0), (0.45, 2.1), (0.56, 2.3)) if t < 0.58 else 0) if bubble else None)

    def hit(t):   # eyes shut tight, everything ripples
        k = FLINCH(t); return pose(1 - 0.28 * k, 0, -1.6 * k, -20 * k, 8 * k, 14 * k, curve(t, (0, 0), (0.1, 1), (0.6, 1), (0.85, 0)), 0, 0, 0, 1 + 0.2 * abs(k), 1 + 0.5 * abs(k), wob=math.exp(-t * 3) * sin(t, 4), bub=0.0 if bubble else None)

    def die(t):   # a puddle with a face
        k = curve(t, (0, 0), (0.2, -0.25), (0.75, 1), (1, 1)); return pose(1 - 0.76 * up(k) + 0.2 * up(-k), 0, -k, 0, 6 * k, 0, smooth(k * 1.2), 0, 0, 0, 1 + 0.2 * k, 1 - 0.5 * up(k), wob=(1 - t) * sin(t, 5), bub=0.0 if bubble else None)
    f.six(idle, gait(0.2 * spring, 1.0, 9, 3), gait(0.3 * spring, 1.15, 17, 4), atk, hit, die, (4.0, 0.93, 0.62)); return f


def pinkblob():
    """Sidewalk slime, pink: used to be a piece of bubble gum under a bench. Has dressed up. Blows bubbles of itself."""
    f = Fig("pinkblob", 1.05); f.dirt = 0.01; B = f.ball
    f.bone("root", (0, 0, 0), (0, 0, 0.25)); f.bone("body", (0, 0, 0.2), (0, 0, 0.5), "root"); f.bone("top", (0, 0.02, 0.56), (0, 0.03, 0.74), "body"); f.bone("mouth", (0, -0.44, 0.31), (0, -0.44, 0.4), "body"); f.bone("bubble", (0, -0.475, 0.305), (0, -0.6, 0.305), "mouth")
    for s, n in LR: f.bone("ear" + n, (s * 0.2, 0.04, 0.72), (s * 0.4, 0.06, 0.84), "top")
    j = f.mat("#ea3a87", "jelly", 0.005, tag="body"); f.grad(j, "#f4699a", (0, 0, 0.26), (0, 0, 0.0), 0.95); f.grad(j, "#d23f96", (0, -0.05, 0.4), (0, 0.5, 0.55), 0.65); f.grad(j, "#f06aa2", (0, 0, 0.7), (0, 0, 0.98), 0.85); f.spot(j, "#f2559a", (0, -0.42, 0.46), (0.42, 0.3, 0.32), 0.9, 0.7)
    for s in (-1, 1): f.spot(j, "#ff3f6e", (s * 0.33, -0.33, 0.35), (0.095, 0.13, 0.058), 0.8, 0.75)
    P = [B(j, "root", (0, 0, 0.09), (0.52, 0.48, 0.12), seg=20), B(j, "root", (0, 0, 0.33), (0.48, 0.43, 0.32), seg=20), B(j, "root", (0, 0.02, 0.54), (0.38, 0.35, 0.25), seg=18)]
    for a, r, d in ((-48, 0.12, 0.49), (-8, 0.1, 0.5), (42, 0.14, 0.47), (90, 0.11, 0.5), (135, 0.13, 0.47), (180, 0.14, 0.46), (228, 0.12, 0.48), (270, 0.13, 0.48)): P.append(B(j, "root", (math.sin(R(a)) * d, -math.cos(R(a)) * d, 0.05), (r, r, 0.055)))
    for s in (-1, 1): P += [B(j, "root", (s * 0.18, -0.25, 0.53), (0.2, 0.17, 0.19)), B(j, "root", (s * 0.3, -0.27, 0.31), (0.14, 0.13, 0.11)), f.curl(j, "root", [(s * 0.17, 0.03, 0.66), (s * 0.27, 0.04, 0.84), (s * 0.39, 0.04, 0.88), (s * 0.46, 0.03, 0.8), (s * 0.45, 0.02, 0.73)], [0.13, 0.085, 0.08, 0.075, 0.04], 11, 10)]
    o = f.fuse(j, "root", P, 0.018, 5, 2700); bones = ["root", "body", "top", "earL", "earR"]
    f.bubbles(j, o, ((-82, 0.55, 0.035), (-60, 0.13, 0.03), (30, 0.14, 0.024), (-24, 0.17, 0.03), (105, 0.36, 0.05), (130, 0.55, 0.03), (160, 0.28, 0.04), (200, 0.5, 0.05), (235, 0.38, 0.03)), "#ffe0ec", "#ff7ab4")
    dark, teal, white = f.mat("#5a1240", "wetdark"), f.mat("#22c3bd", "gloss", tag="wrap"), f.mat("#fff8ec", "china")
    o, lip = f.carve(o, dark, bones, (0, -0.43, 0.305), (0.082, 0.12, 0.07), (0, 0, 0), 0.85, 0.05, f.mat("#e0357f", "jelly", 0.004), 0.022); [f.pull([o], "body", (s * 0.18, -0.3, 0.58), (0.3, 0.32, 0.31)) for s in (-1, 1)]; f.pull([o, lip], "mouth", (0, -0.45, 0.305), (0.17, 0.16, 0.14)); B(f.mat("#ff86a4", "gloss"), "mouth", (0, -0.38, 0.265), (0.055, 0.07, 0.03), seg=10)
    bub = f.mat("#ff7fb6", "jelly", 0.008, tag="bub"); c = Vector((0, -0.6, 0.31)); f.spot(bub, "#ffb8d8", c + Vector((-0.05, -0.07, 0.07)), 0.07, 0.6, 0.95); f.spot(bub, "#ff6fae", c + Vector((0.05, 0.03, -0.11)), 0.13, 0.9, 0.7); f.spot(bub, "#ffffff", c + Vector((0.055, -0.09, -0.045)), 0.03, 0.5, 0.8); B(bub, "bubble", c, (0.125, 0.13, 0.125), seg=18)
    for s, n in LR:
        f.eye2(n, "body", (s * 0.18, -0.33, 0.56), 0.16, f.mat("#e94f97", "jelly", 0.004), "#7a4be0", s * 7, 2, 0.66, 53, -72, 7 * s, white="#fffaf4", lash="#7a1650", seg=22)
        for i, a in enumerate((18, 40, 62)):   # lashes on the lid
            away = Vector((s * 0.18, -0.33, 0.56)) + f.FAR; m = f._m(away, (-72, 7 * s, s * 7)); an = R(-90 + s * a); q = [m @ Vector((math.cos(an) * 0.16 * k, math.sin(an) * 0.16 * k, h)) for k, h in ((1.1, 0), (1.24, 0.012), (1.36, 0.045))]; f.tube(f.mat("#7a1650", "eye"), "lid" + n, q, [0.012, 0.009, 0.002], 4)
    # a sweet wrapper for a bow
    f.bars(teal, "#fff3df", (9, 0, 3), 0.25, 0.2, 1, 0, 1); q = Vector((0.0, -0.1, 0.815)); f.ball(teal, "top", q, (0.075, 0.062, 0.062), (0, 0, 0), 14)
    for s in (-1, 1):
        f.sheet(teal, "top", [[q + Vector((s * x, -0.03 + 0.024 * (j2 % 2) + 0.01 * x, (j2 / 6 - 0.5) * 2 * w + 0.03 * i)) for j2 in range(7)] for i, (x, w) in enumerate(((0.06, 0.018), (0.1, 0.05), (0.15, 0.085), (0.19, 0.105)))], 0.009); f.ring(f.mat("#fff3df", "gloss"), "top", q + Vector((s * 0.068, -0.012, 0.004)), 0.02, 0.009, (0, 90, 0), 10, 5)
    # and what stuck to it before that
    k0 = len(f.parts); p, n = f.cast(o, (1.3, -0.5, 0.42), (-1, 0.4, 0)); coin(f, "body", p + n * 0.02, n + Vector((0, -0.1, 0.08)), 0.082, 30, "1", "#f0a64a"); collar(f, j, "body", p, n, 0.074, 0.018, 0.7); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (-1.3, -0.35, 0.3), (1, 0.3, 0)); wood = f.mat("#e2b77c", "paint", 0, 0, tag="stick"); f.spot(wood, "#ff5a5a", p + n * 0.05, 0.09, 0.4, 0.85); d = (n + Vector((0, -0.25, 0.75))).normalized(); f.tube(wood, "body", [p - d * 0.03, p + d * 0.07, p + d * 0.17, p + d * 0.2], [0.03, 0.03, 0.03, 0.017], 10, 0.35); collar(f, j, "body", p, n, 0.036, 0.016); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (0.5, 2, 0.45), (-0.1, -1, 0)); bottlecap(f, "body", p - n * 0.01, n, 0.085, "#3f7be0", spin=5, word="*"); collar(f, j, "body", p, n, 0.088, 0.017); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (-0.6, 2, 0.4), (0.1, -1, 0)); star = f.mat("#ffd23f", "gloss"); X = n.cross(Vector((0.2, 0, 1))).normalized(); U = n.cross(X); f.sweep(star, "body", [[p + n * z + (X * math.cos(a * math.pi / 5) + U * math.sin(a * math.pi / 5)) * (0.07 if a % 2 else 0.032) * k for a in range(10)] for z, k in ((-0.01, 1), (0.012, 1), (0.024, 0.75))]); f.stick(o, p, k0)
    return slimy(f, 1.0, bubble=True, tips=("earL", "earR"))


def spikyblob():
    """The spiky slime, and at 2.7 times the size King Blob: purple, one eye, and the crown is a bottle cap. Nobody has dared to tell it."""
    f = Fig("spikyblob", 1.15); f.dirt = 0.01; B = f.ball; rn = random.Random(9)
    f.bone("root", (0, 0, 0), (0, 0, 0.25)); f.bone("body", (0, 0, 0.2), (0, 0, 0.5), "root"); f.bone("top", (0, 0.03, 0.58), (0, 0.04, 0.8), "body"); f.bone("tip", (0.03, 0.05, 0.83), (0.04, 0.05, 1.05), "top"); f.bone("mouth", (0, -0.42, 0.2), (0, -0.42, 0.3), "body")
    j = f.mat("#7436d2", "jelly", 0.005, tag="body"); f.grad(j, "#8344de", (0, 0, 0.26), (0, 0, 0.0), 0.95); f.grad(j, "#5a27b8", (0, -0.05, 0.4), (0, 0.5, 0.6), 0.75); f.grad(j, "#7f3fdc", (0, 0, 0.6), (0, 0, 0.84), 0.7); f.spot(j, "#8446de", (0, -0.45, 0.36), (0.42, 0.3, 0.3), 0.9, 0.6)
    for s in (-1, 1): f.spot(j, "#ff6fb4", (s * 0.34, -0.3, 0.3), (0.085, 0.13, 0.055), 0.8, 0.6)
    P = [B(j, "root", (0, 0, 0.1), (0.52, 0.49, 0.13), seg=20), B(j, "root", (0, 0, 0.34), (0.46, 0.43, 0.33), seg=20), B(j, "root", (0, 0.03, 0.6), (0.35, 0.33, 0.25), seg=18), B(j, "root", (0, -0.2, 0.5), (0.3, 0.2, 0.27)), f.curl(j, "root", [(-0.31, -0.26, 0.75), (-0.17, -0.38, 0.755), (0, -0.44, 0.685), (0.17, -0.38, 0.755), (0.31, -0.26, 0.75)], [0.045, 0.064, 0.058, 0.064, 0.045], 11, 9), B(j, "root", (0, -0.36, 0.13), (0.27, 0.15, 0.09))]
    for a, r, d in ((-58, 0.14, 0.47), (-14, 0.11, 0.5), (24, 0.12, 0.5), (68, 0.13, 0.49), (112, 0.12, 0.49), (155, 0.14, 0.47), (205, 0.12, 0.48), (256, 0.13, 0.49)): P.append(B(j, "root", (math.sin(R(a)) * d, -math.cos(R(a)) * d, 0.055), (r, r, 0.06)))
    o = f.fuse(j, "root", P, 0.018, 5, 2700); bones = ["root", "body", "top"]
    f.bubbles(j, o, ((-60, 0.14, 0.03), (88, 0.62, 0.03), (48, 0.2, 0.034), (-30, 0.12, 0.022), (100, 0.4, 0.045), (140, 0.3, 0.05), (178, 0.45, 0.04), (215, 0.28, 0.05), (246, 0.5, 0.03)), "#ecd0ff", "#9355f0")
    dark, tooth, gold = f.mat("#30104a", "wetdark"), f.mat("#fff6dc", "china"), "#f7bd2c"
    o, lip = f.carve(o, dark, bones, (0, -0.44, 0.215), (0.205, 0.15, 0.062), (4, 0, 0), 0.8, -0.38, j, 0.015); f.pull([o], "body", (0, -0.3, 0.56), (0.46, 0.42, 0.42)); f.pull([o, lip], "mouth", (0, -0.45, 0.2), (0.3, 0.2, 0.13)); B(f.mat("#ff6f9e", "gloss"), "mouth", (0, -0.4, 0.185), (0.11, 0.09, 0.03), seg=12)
    for s, h in ((-1, 0.105), (1, 0.085)): f.lathe(tooth, "mouth", [(0.034, -0.01), (0.036, 0.02), (0.024, h * 0.65), (0.009, h * 0.95), (0, h)], (s * 0.112, -0.5, 0.165), (6, -8 * s, 0), 9)
    f.eye2("M", "body", (0, -0.31, 0.49), 0.23, f.mat("#6a33cc", "jelly", 0.004), "#ffb52a", 0, -2, 0.5, 48, -56, 0, white="#fbf4e6", lash="#2c0f5c", seg=26)
    # soft spikes, paler to the tip
    sp = f.mat("#8a4be8", "jelly", 0.005, tag="spike"); cre = f.mat("#ffe9b8", "china", tag="tipmat"); row = [(a, 0.74, 0.15) for a in (62, 118, 180, 242, 298)] + [(a, 0.55, 0.19) for a in (72, 108, 144, 180, 216, 252, 288)] + [(a, 0.32, 0.15) for a in (92, 126, 162, 198, 234, 268)]
    for a, z, l in row:
        k0 = len(f.parts); a += rn.uniform(-5, 5); l *= rn.uniform(0.85, 1.15); d = Vector((math.sin(R(a)), -math.cos(R(a)), 0)); p, n = f.cast(o, d * 2 + Vector((0, 0, z)), -d); n = (n + Vector((0, 0, 0.55))).normalized(); r = 0.062 if z > 0.4 else 0.052; b = "top" if z > 0.65 else "body"; q = p - n * 0.03; m = lambda k, u=0.0: q + n * l * k + Vector((0, 0, u * l))
        f.spot(sp, "#5a27b8", p, 0.075, 0.6, 0.7); f.tube(sp, b, [m(0), m(0.3), m(0.62, 0.03), m(0.72, 0.045)], [r * 1.25, r * 0.85, r * 0.55, r * 0.46], 8); f.tube(cre, b, [m(0.7, 0.043), m(0.9, 0.09), m(1.08, 0.14), m(1.12, 0.15)], [r * 0.48, r * 0.33, r * 0.15, 0.002], 8); f.stick(o, p, k0)
    # the crown
    c, n = f.cast(o, (0.03, 0.04, 2), (0, 0, -1)); n = Vector((0.13, -0.12, 1)).normalized(); bottlecap(f, "tip", c - n * 0.03, n, 0.205, gold, inside=True); collar(f, j, "tip", c + Vector((0, 0, -0.012)), n, 0.15, 0.035)
    q = n.to_track_quat("Z", "Y").to_matrix(); gems = ("#ff3f58", "#35d0ff", "#58e06a", "#ff8a2a", "#ff5ac0")   # sprinkles, pressed on for jewels
    for i, g in enumerate(gems): a = Vector((0, -1, 0)); k = R(-60 + 30 * i); w = Vector((math.sin(k), -math.cos(k), 0)); x = c - n * 0.03 + n * 0.074 + (w - n * w.dot(n)).normalized() * 0.198; f.ball(f.mat(g, "gloss"), "tip", x, (0.022, 0.022, 0.03) if i != 2 else (0.032, 0.03, 0.04), seg=10)
    # what it has eaten
    k0 = len(f.parts); p, n = f.cast(o, (-1.3, -0.62, 0.34), (1, 0.45, 0)); coin(f, "body", p + n * 0.02, n + Vector((0, 0, 0.1)), 0.075, 15); collar(f, j, "body", p, n, 0.068, 0.017, 0.7); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (1.3, -0.62, 0.36), (-1, 0.42, 0)); d = (n * 0.8 + Vector((0.1, -0.1, 0.75))).normalized(); w = d.cross(Vector((0, -1, 0.2))).normalized(); fk = f.mat("#f4f6f8", "plastic", tag="fork")   # a take-away fork, handle in
    f.tube(fk, "body", [p - d * 0.03, p + d * 0.1, p + d * 0.15], [0.016, 0.014, 0.022], 7, 0.5); f.tube(fk, "body", [p + d * 0.145 - w * 0.032, p + d * 0.15 - w * 0.034, p + d * 0.15 + w * 0.034, p + d * 0.145 + w * 0.032], [0.008, 0.012, 0.012, 0.008], 6); [f.tube(fk, "body", [p + d * 0.145 + w * x, p + d * 0.2 + w * x * 1.05, p + d * 0.245 + w * x], [0.009, 0.0075, 0.003], 5) for x in (-0.034, -0.0115, 0.0115, 0.034)]; collar(f, j, "body", p, n, 0.022, 0.015); f.stick(o, p, k0)
    return slimy(f, 0.7, king=True)



# ============================================================================================================ the ghosts
def ghost():
    """Lost-sock ghost: one sock, upside down, haunting the street with a poster of the other one."""
    f = Fig("ghost", 1.55); f.dirt = 0.05; f.loose = ("arm", "fore", "poster"); f.air = True; B = f.ball
    f.bone("root", (0, 0, 0.7), (0, 0, 0.9)); f.bone("hem", (0, 0, 0.42), (0, 0, 0.12), "root"); f.bone("head", (0, 0, 0.8), (0, 0, 1.1), "root"); f.bone("foot", (0.1, 0, 1.24), (0.4, 0, 1.4), "head"); f.bone("toe", (0.46, 0, 1.38), (0.72, 0, 1.12), "foot"); f.bone("mouth", (0, -0.3, 0.72), (0, -0.3, 0.8), "head")
    lil, cre, cor = "#7f48d6", "#dccba8", "#f04e2e"; A = f.mat(lil, "knit", 0, 0, tag="a"); Z = f.mat(cre, "knit", 0, 0, tag="z"); Ax, Zx, Cx = f.mat(lil, "knitx", 0, 0, tag="a"), f.mat(cre, "knitx", 0, 0, tag="z"), f.mat(cor, "knitx", 0, 0, tag="t"); cuff, lin = f.mat("#7443c9", "cloth", tag="cuff"), f.mat("#3b1f6b", "cloth", tag="in")
    for m in (A, Z, Ax, Zx): f.spot(m, cor, (-0.2, 0.0, 1.22), (0.235, 0.6, 0.2), 0.04)   # the heel
    for m in (A, Z): [f.spot(m, "#ff8fa0", (s * 0.225, -0.3, 0.77), (0.07, 0.12, 0.042), 0.7, 0.8) for s in (-1, 1)]; f.grad(m, "#4a2a92", (0, 0, 0.34), (0, 0, 0.16), 0.45)
    # the leg goes up, turns at the heel, and the toe hangs over like a nightcap
    path = [(0, 0, 0.2), (0, 0, 0.45), (0, 0, 0.7), (0, 0, 0.95), (0.005, 0, 1.12), (0.09, 0, 1.28), (0.27, 0, 1.4), (0.47, 0, 1.395), (0.63, 0, 1.28), (0.7, 0, 1.12), (0.7, 0, 1.03)]; n = 40; P = [Vector(p) for p in spline(path, n)]; rad = lerps([0.36, 0.325, 0.305, 0.31, 0.32, 0.285, 0.225, 0.2, 0.185, 0.15, 0.05], n); rows = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); sd = Vector((0, -1, 0)); q = t.cross(sd).normalized(); u = i / (n - 1); wr = 1 + 0.012 * math.sin(i * 2.1)
        rows.append([p + (sd * math.cos(a) * 0.88 + q * math.sin(a)) * rad[i] * wr * (1 + 0.12 * math.exp(-((u - 0.46) / 0.07) ** 2) * up(math.sin(a) * (1 if q.x < 0 else -1))) for a in [2 * math.pi * k / 30 for k in range(30)]])
    ms = []
    for i in range(n - 1):
        u = P[i]; ft = u.x > 0.2; ms.append(Cx if i > n - 9 else ((Ax if ft else A) if (i // 3) % 2 == 0 else (Zx if ft else Z)))
    o = f.sweep(ms, "root", rows, caps=(False, True)); bones = ["hem", "root", "head", "foot", "toe"]
    # the ribbed cuff, wavy like the hem of every ghost, and the dark inside
    N = 96; w = lambda a, k: 0.035 * math.sin(5 * a) * k; rib = lambda a: 1 + 0.03 * math.cos(24 * a)
    cr = [[((r * (rib(a) if z < 0.25 else 1)) * math.cos(a), r * 0.88 * (rib(a) if z < 0.25 else 1) * math.sin(a), z + w(a, k)) for a in [2 * math.pi * i / N for i in range(N)]] for r, z, k in ((0.34, 0.262, 0), (0.374, 0.24, 0), (0.385, 0.15, 0.6), (0.415, 0.06, 1), (0.4, 0.035, 1), (0.37, 0.05, 1))]; f.sweep(cuff, "hem", cr, caps=(False, False))
    f.sweep(lin, ["hem", "root"], [[(r * math.cos(a), r * 0.88 * math.sin(a), z + w(a, k)) for a in [2 * math.pi * i / 30 for i in range(30)]][::-1] for r, z, k in ((0.385, 0.045, 1), (0.33, 0.2, 0.3), (0.26, 0.42, 0), (0.1, 0.5, 0))], caps=(False, True), inside=True)
    dark = f.mat("#33124a", "wetdark"); o, lip = f.carve(o, dark, bones, (0, -0.285, 0.7), (0.088, 0.13, 0.075), (0, 0, 0), 0.5, 0.25, f.mat("#7443c9", "cloth", tag="lip"), 0.016); f.pull([o], "head", (0, -0.25, 0.97), (0.4, 0.3, 0.4)); f.pull([o, lip], "mouth", (0, -0.29, 0.7), (0.17, 0.15, 0.13)); B(f.mat("#ff7f9a", "gloss"), "mouth", (0, -0.235, 0.655), (0.05, 0.06, 0.028), seg=10)
    lid = f.mat("#7a49cf", "cloth", tag="lid"); th = f.mat("#4a2a92", "rubber", tag="thread")
    for s, nn in LR:
        f.eye2(nn, "head", (s * 0.132, -0.232, 0.925), 0.13 if s < 0 else 0.12, lid, "#27b8a6", s * 9, 1, 0.62, 52, -66, -9 * s, white="#fffaf0", lash="#34176e", seg=22)
        f.bone("brow" + nn, (s * 0.13, -0.32, 1.1), (s * 0.13, -0.32, 1.2), "head"); c = [(s * 0.215, -0.292, 1.083), (s * 0.15, -0.32, 1.118), (s * 0.075, -0.322, 1.142)]; bt = f.mat("#2b1450", "rubber", tag="brow"); c = [tuple(h[0] + h[1] * 0.012) for h in (f.cast(o, (x, -2, z), (0, 1, 0)) for x, _, z in c)]; f.tube(bt, "brow" + nn, spline(c, 7), lerps([0.013, 0.021, 0.013], 7), 6)   # two worried stitches
    # arms of the same wool
    for s, nn in LR:
        S = (s * 0.27, -0.03, 0.62); E = (s * 0.47, -0.14, 0.5) if s > 0 else (s * 0.49, -0.1, 0.6); H = (s * 0.45, -0.4, 0.6) if s > 0 else (s * 0.6, -0.3, 0.8); am = f.mat(lil, "knita", 0, 0, tag="arm"); a, b = "arm" + nn, "fore" + nn; f.bone(a, S, E, "root"); f.bone(b, E, H, a)
        P2 = spline([(s * 0.2, 0, 0.64), S, E, tuple(Vector(E).lerp(Vector(H), 0.55)), H], 13); f.sweep([am if (i // 2) % 2 else f.mat(cre, "knita", 0, 0, tag="arm2") for i in range(12)], [a, b], [[Vector(p) + (X * math.cos(k) + Y * math.sin(k)) * lerps([0.09, 0.08, 0.072, 0.07, 0.075], 13)[i] for k in [2 * math.pi * q / 12 for q in range(12)]] for i, p in enumerate(P2) for t in [(Vector(P2[min(i + 1, 12)]) - Vector(P2[max(i - 1, 0)])).normalized()] for X in [t.cross(Vector((0, 0, 1))).normalized()] for Y in [t.cross(X)]])
        cm = f.mat(cor, "knita", 0, 0, tag="mitt"); d = (Vector(H) - Vector(E)).normalized(); h = Vector(H) + d * 0.05; th_ = Vector((-s * 0.075, 0.0, 0.055)); f.fuse(cm, b, [B(cm, b, h, (0.092, 0.092, 0.09)), B(cm, b, h + d * 0.06 + Vector((0, 0, 0.012)), (0.078, 0.075, 0.07)), B(cm, b, h + th_, (0.036, 0.04, 0.05))], 0.014, 4, 420)
    # the poster
    f.bone("poster", (0.45, -0.47, 0.62), (0.45, -0.5, 0.8), "foreR"); pap, ink, red = f.mat("#e9dcb8", "paper", tag="poster"), f.mat("#33244f", "plastic"), f.mat("#e5352f", "plastic"); at = Vector((0.44, -0.6, 0.7)); rt = (80, 0, 14); M = f._m(at, rt); Q = lambda x, y, z=0.0: M @ Vector((x, y, z + 0.012 * math.cos(y * 14) + 0.05 * x * x))
    f.sheet(pap, "poster", [[Q((i / 6 - 0.5) * 0.34, (j / 7 - 0.5) * 0.42) for i in range(7)] for j in range(8)], 0.008); f.words(red, "poster", "LOST", Q(0, 0.135, 0.008), 0.125, rt, 0.004); f.words(ink, "poster", "1 SOCK", Q(0, -0.165, 0.01), 0.062, rt, 0.004)
    pic = [(-0.045, 0.075), (0.03, 0.075), (0.032, 0.0), (0.085, -0.035), (0.1, -0.07), (0.078, -0.1), (0.03, -0.098), (-0.03, -0.072), (-0.05, -0.04)]; f.sweep(f.mat(lil, "plastic"), "poster", [[Q(x * 1.05 - 0.02, y, z) for x, y in pic] for z in (0.004, 0.014)]); [f.sweep(f.mat(cor if k != 1 else cre, "plastic"), "poster", [[Q(x * 1.05 - 0.02, y, z) for x, y in q] for z in (0.006, 0.019)]) for k, q in enumerate(([(-0.048, 0.078), (0.032, 0.078), (0.032, 0.058), (-0.047, 0.058)], [(-0.047, 0.036), (0.032, 0.036), (0.032, 0.014), (-0.048, 0.014)], [(0.055, -0.016), (0.088, -0.036), (0.103, -0.07), (0.08, -0.103), (0.05, -0.101)]))]
    # darned, patched, buttoned; and still on the washing line by one peg
    c, m = f.cast(o, (-0.6, -2, 0.42), (0.21, 1, 0)); X = m.cross(Vector((0, 0, 1))).normalized(); U = X.cross(m) * -1; U = U if U.z > 0 else -U; k0 = len(f.parts); patch = f.mat("#36b8a4", "tartan", tag="patch"); lay = lambda x, y, z=0.012: (lambda h: h[0] + h[1] * z)(f.cast(o, c + X * x + U * y + m * 0.4, -m))
    f.sheet(patch, "root", [[lay((i / 5 - 0.5) * 0.19 + 0.01 * math.sin(j * 2), (j / 5 - 0.5) * 0.17, 0.008) for i in range(6)] for j in range(6)], 0.01)
    yel = f.mat("#ffd84a", "rubber", tag="yarn")
    for i in range(4):
        v = (i / 3 - 0.5) * 0.15
        for (x0, y0), (x1, y1) in (((v, 0.065), (v + 0.008, 0.108)), ((v, -0.065), (v - 0.008, -0.105)), ((0.075, v), (0.12, v + 0.006)), ((-0.075, v), (-0.12, v - 0.006))): f.tube(yel, "root", [lay(x0, y0, 0.01), lay((x0 + x1) / 2, (y0 + y1) / 2, 0.02), lay(x1, y1, 0.006)], 0.0065, 4)
    f.stick(o, c, k0)
    c, m = f.cast(o, (0.2, -2, 1.385), (0, 1, 0)); hole = f.mat("#2a1248", "wetdark", tag="hole"); k0 = len(f.parts); X, U = Vector((1, 0, 0)), Vector((0, 0, 1)); lay2 = lambda x, y, z=0.006: (lambda h: h[0] + h[1] * z)(f.cast(o, c + X * x + U * y - Vector((0, 0.4, 0)), (0, 1, 0)))   # the hole, half darned
    f.sweep(hole, "root", [[lay2(math.cos(a) * r * (1 + 0.12 * math.sin(3 * a)), math.sin(a) * r * 0.8, 0.005) for a in [2 * math.pi * i / 16 for i in range(16)]] for r in (0.068, 0.04, 0.004)], caps=(False, True)); f.loop(f.mat("#6a3cc0", "rubber", tag="fray"), "root", [lay2(math.cos(a) * 0.07 * (1 + 0.12 * math.sin(3 * a) + 0.06 * math.sin(9 * a)), math.sin(a) * 0.056, 0.007) for a in [2 * math.pi * i / 26 for i in range(26)]], 0.012, 5)
    for v in (-0.034, 0.0, 0.034): f.tube(yel, "root", [lay2(v - 0.004, 0.078), lay2(v, 0.03, 0.014), lay2(v, -0.03, 0.014), lay2(v + 0.004, -0.078)], 0.007, 4)
    for v in (-0.02, 0.014): f.tube(yel, "root", [lay2(-0.085, v + 0.004), lay2(-0.03, v, 0.022), lay2(0.03, v, 0.022), lay2(0.085, v - 0.004)], 0.007, 4)
    f.stick(o, c, k0)
    c, m = f.cast(o, (0.13, -2, 0.33), (0, 1, 0)); btn = f.mat("#ffb02e", "plastic", tag="btn"); f.lathe(btn, "hem", [(0, 0), (0.058, 0), (0.072, 0.012), (0.066, 0.026), (0.052, 0.018), (0, 0.016)], c, f.face(m), 20); rb = K.Euler([R(q) for q in f.face(m)]).to_matrix()
    for a in (45, 135, 225, 315): B(dark, "hem", c + rb @ Vector((math.cos(R(a)) * 0.021, math.sin(R(a)) * 0.021, 0.017)), 0.0085, seg=6)
    for a in (45, 135): v = Vector((math.cos(R(a)) * 0.022, math.sin(R(a)) * 0.022, 0.021)); f.tube(th, "hem", [c + rb @ v, c + rb @ Vector((0, 0, 0.028)), c + rb @ Vector((-v.x, -v.y, v.z))], 0.006, 4)
    wood, st = f.mat("#e6b36a", "paint", 0, 0, tag="peg"), f.mat("#c3ccd4", "chrome"); pg = Vector((0.4, 0, 1.6))
    for s in (-1, 1): f.box(wood, "foot", pg + Vector((0, s * 0.027, 0.02)), (0.055, 0.03, 0.25), (s * 9, 0, 0), 0.01, 2)
    f.lathe(st, "foot", [(0.028, -0.04), (0.034, -0.03), (0.034, 0.03), (0.028, 0.04)], pg + Vector((0, 0, 0.03)), (0, 90, 0), 12); f.tube(st, "foot", [pg + Vector((0.03, -0.05, -0.02)), pg + Vector((0.034, 0, 0.055)), pg + Vector((0.03, 0.05, -0.02))], 0.008, 5)
    for a, l, q in ((40, 0.2, 1), (200, 0.26, 0), (310, 0.15, 1)):   # loose threads
        x, y = math.sin(R(a)) * 0.39, -math.cos(R(a)) * 0.345; f.curl(yel if q else th, "hem", [(x, y, 0.09), (x * 1.08, y * 1.08, 0.02), (x * 1.0, y * 1.0, -0.05), (x * 1.1, y * 1.1, 0.03 - l * 0.6)], [0.009, 0.004], 9, 5)

    def pose(t, k=1, lean=0.0, sway=4.0, shut=0.0, armL=(0, 0, 0), armR=(0, 0, 0), fL=(0, 0, 0), fR=(0, 0, 0), foot=0.0, mh=1.0, mw=1.0, look=(0, 0), brow=0.0, wide=0.0, only=None, **root):
        s = sin(t, k); return add({"root": {"r": (lean, sway * s, 0)}, "hem": {"r": (lean * 0.7 + 5 * sin(t, k, -0.2), sway * 1.8 * sin(t, k, -0.2), 0), "s": (1 + 0.05 * sin(t, k * 2), 1 + 0.05 * sin(t, k * 2, 0.3), 1)}, "head": {"r": (-lean * 0.55, -sway * 0.8 * s, 0)}, "foot": {"r": (0, foot + 5 * sin(t, k, -0.12), 4 * sin(t, k))}, "toe": {"r": (0, foot * 1.3 + 12 * sin(t, k, -0.25), 6 * sin(t, k, -0.2))}, "armL": {"r": armL}, "armR": {"r": armR}, "foreL": {"r": fL}, "foreR": {"r": fR}, "poster": {"r": (5 * sin(t, k, -0.2), 0, 4 * sin(t, k))}, "mouth": {"s": (mw, 1, mh)}, "browL": {"r": (0, -brow, 0), "l": (0, 0, 0.012 * abs(brow) / 10)}, "browR": {"r": (0, brow, 0), "l": (0, 0, 0.012 * abs(brow) / 10)}}, {"root": root} if root else {}, f.look(shut, look[0], look[1], wide=wide, only=only))

    def idle(t):   # looks left, looks right, holds the poster up: have you seen it? A sigh.
        g = curve(t, (0, 0), (0.05, 1), (0.2, 1), (0.25, -1), (0.4, -1), (0.45, 0)); sh = curve(t, (0.47, 0), (0.54, 1), (0.74, 1), (0.8, 0)); sg = curve(t, (0.82, 0), (0.87, 1), (0.94, 0.6), (1, 0)); wv = sh * sin(t, 12)
        return add(pose(t, 2, 0, 4, max(blinks(t, 0.22, 0.46, 0.66, w=0.022), 0.75 * sg), (0, 0, 8 * sin(t, 2)), (-26 * sh, 0, 0), (6 * sin(t, 4), 0, 0), (-6 * sh, 0, 5 * wv), 8 * sg, 1 + 0.5 * sh - 0.5 * sg, 1 + 0.15 * sh, (-3 * abs(g) + 10 * sg, 24 * g), 6 * sh + 4 * sg), {"head": {"r": (6 * sg, 0, 15 * g)}, "root": {"l": (0, 0, 0.03 * sin(t, 2, 0.1))}})
    walk = lambda t: add(pose(t, 1, 13, 5, 0, (-12 + 12 * sin(t), 0, 0), (-10 - 8 * sin(t), 0, 0), (0, 0, 0), (0, 0, 0), -4, 0.8, 1), {"root": {"l": (0, 0, 0.045 * sin(t, 1, 0.2))}})
    run = lambda t: add(pose(t, 1, 27, 5, 0, (-50 + 9 * sin(t), 0, 0), (-30 + 8 * sin(t, 1, 0.3), 0, 0), (-18, 0, 0), (0, 0, 0), -14, 1.5, 1.1, wide=5, brow=5), {"root": {"l": (0, 0, 0.04 * sin(t))}, "toe": {"r": (0, -14, 0)}})

    def atk(t):   # winds itself up like a wet towel, and snaps the toe at you
        k = STRIKE(t); u, w = up(k), up(-k); return add(pose(t, 2, -16 * u + 34 * w, 2, 0.2 * u, (-60 * u - 30 * w, 0, 0), (-70 * u + 14 * w, 0, 0), (-30 * u, 0, 0), (-20 * u, 0, 0), -26 * u + 20 * w, 1 - 0.4 * u + 1.1 * w, 1 + 0.35 * w, (0, 0), -10 * abs(k), wide=6 * w), {"root": {"l": (0, 0.1 * u - 0.12 * w, 0.1 * u), "s": squish(1 + 0.12 * u - 0.1 * w), "r": (0, 0, -34 * u + 20 * w)}, "foot": {"r": (-24 * u + 44 * w, 0, -20 * u)}, "toe": {"r": (-30 * u + 60 * w, 0, 0)}})

    def hit(t):
        k = FLINCH(t); return add(pose(t, 2, -20 * k, 2, curve(t, (0, 0), (0.1, 1), (0.6, 1), (0.85, 0)), (-40 * k, 0, 0), (-40 * k, 0, 0), (0, 0, 0), (0, 0, 0), 18 * k, 1 + 0.6 * abs(k), 1 + 0.2 * abs(k), brow=10 * abs(k)), {"root": {"s": squish(1 - 0.22 * k), "r": (0, 0, 14 * k)}, "toe": {"r": (0, -30 * k, 0)}})

    def die(t):   # just a sock again
        k = curve(t, (0, 0), (0.2, 0.05), (0.8, 1), (1, 1)); return add(pose(t, 1, 0, 2, smooth(k * 1.4), (20 * k, 0, 0), (20 * k, 0, 0)), {"root": {"s": squish(1 - 0.62 * k), "l": (0, 0, -0.42 * k), "r": (0, 24 * k, 0)}, "foot": {"r": (0, 50 * k, 0)}, "head": {"r": (0, 26 * k, 0)}})
    f.six(idle, walk, run, atk, hit, die, (6.0, 1.1, 0.7)); return f


def ghostskull():
    """Static wisp: what jumps out of a jumper in winter. Two horns of hair on end, a spark between the tips, and everything light sticks to it."""
    f = Fig("ghostskull", 1.6); f.dirt = 0.02; f.loose = ("hand", "spark"); f.air = True; B = f.ball; rn = random.Random(12)
    f.bone("root", (0, 0.02, 0.75), (0, 0, 1.0)); f.bone("head", (0, 0, 0.86), (0, 0, 1.2), "root"); f.bone("t1", (0, 0.04, 0.6), (0.06, 0.06, 0.42), "root"); f.bone("t2", (0.07, 0.07, 0.4), (0.16, 0.06, 0.24), "t1"); f.bone("t3", (0.17, 0.05, 0.22), (0.02, 0.0, 0.08), "t2"); f.bone("hair", (0, 0.1, 1.2), (0, 0.16, 1.5), "head"); f.bone("mouth", (0, -0.4, 0.83), (0, -0.4, 0.9), "head"); 
    pur = f.mat("#6b35c9", "smoke", 0.004, tag="body"); f.dots(pur, "#d9c0ff", 34, 0.16, 0.6, 0.05); f.blot(pur, "#8a55e6", 5, 0.55, 0.12, 0.6); f.grad(pur, "#9a62ee", (0, 0, 0.5), (0, 0, 0.12), 0.95); f.grad(pur, "#4a1f9c", (0, 0, 0.9), (0, 0.45, 1.05), 0.8); f.grad(pur, "#a673f2", (0, 0.05, 1.3), (0, 0.05, 1.6), 0.95); f.spot(pur, "#ecd8a8", (0, -0.44, 0.96), (0.34, 0.34, 0.3), 0.45, 1.0, 0.5, 9); [f.spot(pur, "#ff9fbb", (s * 0.25, -0.38, 0.85), (0.07, 0.13, 0.045), 0.7, 0.85) for s in (-1, 1)]; 
    P = [B(pur, "root", (0, 0.03, 1.0), (0.4, 0.36, 0.37), seg=20), B(pur, "root", (0, 0.04, 0.72), (0.3, 0.27, 0.26), seg=18), f.curl(pur, "root", [(0, 0.04, 0.7), (0.03, 0.06, 0.5), (0.12, 0.08, 0.34), (0.2, 0.05, 0.22), (0.14, 0.0, 0.1), (0.02, -0.02, 0.09), (-0.02, -0.01, 0.17)], [0.27, 0.2, 0.14, 0.1, 0.075, 0.05, 0.024], 17, 12), B(pur, "root", (0, -0.16, 1.0), (0.33, 0.27, 0.28), seg=20), B(pur, "root", (-0.17, -0.25, 0.87), (0.16, 0.16, 0.12)), B(pur, "root", (0.17, -0.25, 0.87), (0.16, 0.16, 0.12))]
    for s, n in LR:   # the two horns of hair (the kit's old outline), and the arms, thin as smoke
        f.bone("ant" + n, (s * 0.23, 0, 1.24), (s * 0.3, 0, 1.6), "head"); P.append(f.curl(pur, "root", [(s * 0.17, 0.0, 1.16), (s * 0.29, 0.0, 1.32), (s * 0.35, 0.0, 1.5), (s * 0.3, 0, 1.63), (s * 0.235, 0, 1.62)], [0.17, 0.115, 0.07, 0.036, 0.014], 13, 10))
    for x, y, z, tx, ty, tz, r in ((0.0, -0.02, 1.25, 0.05, 0.03, 1.47, 0.12), (0.0, 0.16, 1.22, 0.0, 0.36, 1.45, 0.13), (-0.3, 0.12, 1.0, -0.52, 0.22, 1.12, 0.1), (0.3, 0.12, 0.98, 0.51, 0.24, 1.04, 0.1), (0, 0.25, 1.05, 0.03, 0.55, 1.22, 0.13), (-0.12, 0.22, 0.8, -0.2, 0.46, 0.84, 0.1), (0.16, 0.2, 0.75, 0.26, 0.42, 0.72, 0.09)):
        a, b = Vector((x, y, z)), Vector((tx, ty, tz)); P.append(f.curl(pur, "root", [a, a.lerp(b, 0.5) + Vector((x * 0.25, 0.02, 0)), b, b + Vector((-x * 0.25, 0.01, 0.05))], [r, r * 0.68, r * 0.28, 0.012], 9, 8))
    o = f.fuse(pur, "root", P, 0.018, 4, 3900); bones = ["root", "head", "t1", "t2", "t3", "hair", "antL", "antR"]
    dark = f.mat("#3a1260", "wetdark"); o, lip = f.carve(o, dark, bones, (0, -0.4, 0.835), (0.135, 0.15, 0.105), (0, 0, 0), 0.25, 0.32, f.mat("#e8cfe0", "smoke", 0.003, tag="lip"), 0.012); f.pull([o], "head", (0, -0.12, 0.98), (0.5, 0.45, 0.42)); f.pull([o, lip], "mouth", (0, -0.4, 0.82), (0.22, 0.18, 0.15)); B(f.mat("#b77bff", "gloss"), "mouth", (0.012, -0.335, 0.765), (0.072, 0.08, 0.035), seg=10)
    zz = f.mat("#fff6a8", "glow", 0.95, tag="arc"); f.tube(zz, "mouth", [(x, -0.402 + abs(x) * 0.35, 0.826 + (0.014 if i % 2 else -0.014) + x * x) for i, x in enumerate((-0.105, -0.07, -0.035, 0.0, 0.035, 0.07, 0.105))], 0.0075, 4)   # a spark for teeth
    for s, n in LR:
        f.eye2(n, "head", (s * 0.148, -0.3, 1.04), 0.14 if s < 0 else 0.118, f.mat("#9a68ee", "smoke", 0.003, tag="lid"), "#8a3ff0", s * 9, 1, 0.45 if s < 0 else 0.7, 54, -76, -6 * s, white="#ffffff", lash="#4a1f9c", seg=22)
    tips = {n: Vector((s * 0.265, 0.0, 1.615)) for s, n in LR}

    def bolt(bone, a, b, n, amp, r, seed):
        q = random.Random(seed); a, b = Vector(a), Vector(b); d = (b - a).normalized(); X = d.cross(Vector((0, 1, 0.1))).normalized(); Y = d.cross(X); f.tube(zz, bone, [a.lerp(b, i / n) + (X * (amp if i % 2 else -amp) * q.uniform(0.5, 1.2) + Y * q.uniform(-amp, amp) * 0.6) * (0 < i < n) for i in range(n + 1)], lerps([r, r * 1.15, r], n + 1), 4)
    for i in range(3): f.bone(f"arc{i}", (tips["L"] + tips["R"]) / 2, (tips["L"] + tips["R"]) / 2 + Vector((0, 0, 0.1)), "head"); bolt(f"arc{i}", tips["L"], tips["R"], 9, 0.03 + 0.014 * i, 0.0095, 30 + i)
    for i, (x, y, z, d) in enumerate(((-1, -0.35, 0.68, (0.25, 1)), (0.9, 0.6, 0.85, (-0.4, 1)), (0.35, -1, 0.5, (0.7, 0.9)), (-0.5, 1, 1.0, (1, 0.5)))):
        f.bone(f"zip{i}", f.cast(o, (x * 2, y * 2, z), (-x, -y, 0))[0], (0, 0, 2), "root"); k0 = len(f.parts); c, m = f.cast(o, (x * 2, y * 2, z), (-x, -y, 0)); X = m.cross(Vector((0, 0, 1))).normalized(); U = -m.cross(X); U = U if U.z > 0 else -U; dv = (X * d[0] + U * d[1]).normalized(); sd = m.cross(dv)
        f.tube(zz, f"zip{i}", [(lambda h: h[0] + h[1] * 0.018)(f.cast(o, c + dv * (j - 2.5) * 0.045 + sd * (0.028 if j % 2 else -0.028) + m * 0.3, -m)) for j in range(6)], [0.004, 0.009, 0.01, 0.01, 0.009, 0.004], 4)
    # two mitts that float by themselves, sparks at the fingertips
    for s, n in LR:
        h = Vector((s * 0.52, -0.24, 0.72)); b = "hand" + n; f.bone(b, h, h + Vector((0, 0, 0.1)), "root"); m = f.mat("#8a55e6", "smoke", 0.006, tag="mitt"); f.grad(m, "#a06af0", h, h + Vector((0, -0.16, 0.02)), 0.8); f.curl(m, ["root", b], [(s * 0.27, 0.0, 0.8), (s * 0.4, 0.06, 0.72), (s * 0.52, 0.02, 0.69), h], [0.085, 0.05, 0.04, 0.05], 10, 9)
        fg = [f.curl(m, b, [h + Vector((s * dx * 0.4, 0, dz * 0.4)), h + Vector((s * dx, -0.09, dz)), h + Vector((s * dx * 1.25, -0.15, dz * 1.2 + 0.015))], [0.045, 0.036, 0.024], 6, 8) for dx, dz in ((-0.045, 0.06), (0.03, 0.065), (0.075, 0.0))]; f.fuse(m, b, [B(m, b, h, (0.088, 0.095, 0.08)), f.curl(m, b, [h + Vector((-s * 0.04, 0, -0.02)), h + Vector((-s * 0.1, -0.06, -0.01))], [0.04, 0.026], 4, 8), f.curl(m, b, [h, h + Vector((s * 0.05, 0.12, -0.02)), h + Vector((s * 0.03, 0.21, 0.03))], [0.07, 0.045, 0.008], 6, 8)] + fg, 0.0125, 3, 520)
        f.bone("spark" + n, h + Vector((0, -0.17, 0.05)), h + Vector((0, -0.17, 0.15)), b); bolt("spark" + n, h + Vector((-s * 0.055, -0.16, 0.085)), h + Vector((s * 0.1, -0.165, 0.02)), 5, 0.02, 0.0065, 7 + s); bolt("spark" + n, h + Vector((s * 0.035, -0.165, 0.09)), h + Vector((s * 0.03, -0.3, 0.13)), 4, 0.016, 0.0055, 17 + s)
    # what sticks to it: packing peanuts, a torn paper corner, fluff, a lost feather
    foam, pap = f.mat("#ffffff", "foam", tag="nut"), f.mat("#ffd84a", "paper", tag="scrap")
    for at, d, sp in (((-1, -0.5, 0.76), (1, 0.45, 0), 20), ((1, 0.1, 0.9), (-1, 0, 0), -50), ((0.2, 2, 0.62), (0, -1, 0), 70)):
        k0 = len(f.parts); p, n = f.cast(o, at, d); X = n.cross(Vector((0, 0, 1))).normalized(); U = n.cross(X); q = X * math.cos(R(sp)) + U * math.sin(R(sp)); f.curl(foam, "root", [p - q * 0.065 + n * 0.045, p - q * 0.03 + n * 0.02, p + q * 0.03 + n * 0.02, p + q * 0.065 + n * 0.045], [0.028, 0.034, 0.034, 0.028], 8, 9); f.stick(o, p, k0)
    k0 = len(f.parts); p, n = f.cast(o, (-0.4, 2, 1.1), (0.1, -1, 0)); X = n.cross(Vector((0.3, 0, 1))).normalized(); U = n.cross(X); f.sheet(pap, "root", [[p + X * (i - 1.5) * 0.05 + U * (j - 1.5) * 0.055 + n * (0.02 + 0.012 * (i - 1.5) ** 2) for i in range(4)] for j in range(4)], 0.007); f.stick(o, p, k0)
    for i, (x, y, z, c) in enumerate(((-0.8, -0.6, 0.62, "#ff8fb0"), (0.7, -0.9, 0.68, "#ffd84a"), (0.9, 0.5, 1.05, "#4fd8c4"), (-0.9, 0.6, 0.95, "#ffffff"), (-0.3, 1, 0.8, "#4fd8c4"), (0.5, 1, 0.95, "#ff8fb0"))):   # confetti from some party
        k0 = len(f.parts); p, q = f.cast(o, (x * 2, y * 2, z), (-x, -y, 0)); q = (q + Vector((rn.uniform(-0.4, 0.4), 0, rn.uniform(-0.4, 0.4)))).normalized(); X = q.cross(Vector((0.3, 0.5, 0.8))).normalized(); Y = q.cross(X); f.sheet(f.mat(c, "paper", tag="conf"), "root", [[p + X * u * 0.024 + Y * v * 0.03 + q * (0.012 + 0.012 * u * u) for u in (-1, 0, 1)] for v in (-1, 0, 1)], 0.006); f.stick(o, p, k0)

    def pose(t, secs, k=1, lean=0.0, zap=0.5, hL=(0, 0, 0), hR=(0, 0, 0), shut=0.0, wide=0.0, look=(0, 0), mh=1.0, mw=1.0, ant=0.0, buzz=0.0, spk=0.4):
        fr = int(t * secs * 15 + 0.5); on = lambda i, p: 1.0 if rnd(fr, i) < p else 0.02; which = int(rnd(fr, 9) * 3); alive = rnd(fr // 3, 5) < zap; j = buzz * (rnd(fr, 11) - 0.5); w = lambda q, a: a * sin(t, k, q)
        d = {"root": {"l": (0.012 * j, 0, 0.04 * sin(t, k, 0.15)), "r": (lean, 4 * j, 0)}, "head": {"r": (-lean * 0.7 + 3 * sin(t, k, 0.3), 3 * sin(t, k) + 3 * j, 0)}, "t1": {"r": (lean * 0.8 + w(-0.1, 9), w(-0.05, 10), 0)}, "t2": {"r": (lean * 0.9 + w(-0.2, 13), w(-0.2, 18), 0)}, "t3": {"r": (w(-0.35, 16), w(-0.35, 26), 0)}, "hair": {"r": (-lean * 0.5 + w(-0.15, 6), w(0.1, 5) + 6 * j, 0), "s": 1 + 0.06 * sin(t, k * 3) + 0.05 * j}, "mouth": {"s": (mw, 1, mh)},
             "antL": {"r": (0, -ant - 4 * sin(t, k, 0.2) + 5 * j, 0)}, "antR": {"r": (0, ant + 4 * sin(t, k, 0.2) + 5 * j, 0)}, "handL": {"l": hL, "r": (0, 0, 8 * sin(t, k))}, "handR": {"l": hR, "r": (0, 0, -8 * sin(t, k))}, "sparkL": {"s": on(1, spk)}, "sparkR": {"s": on(2, spk)}}
        for i in range(4): d[f"zip{i}"] = {"s": 1.0 if rnd(fr // 2, 20 + i) < zap * 0.55 else 0.02}
        for i in range(3): d[f"arc{i}"] = {"s": 1.0 if alive and i == which else 0.02}
        return add(d, f.look(shut, look[0], look[1], wide=wide))
    rnd = lambda a, b: (math.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1.0
    I = 5.0

    def idle(t):   # drifts, sparks, startles itself
        g = curve(t, (0, 0), (0.05, 1), (0.22, 1), (0.27, -1), (0.42, -1), (0.47, 0)); z = curve(t, (0.58, 0), (0.6, 1), (0.68, 0.8), (0.76, 0)); h = 0.03
        return add(pose(t, I, 2, 0, 0.45 + 0.6 * z, (0, 0, h * sin(t, 2, 0.1) + 0.12 * z), (0, 0, h * sin(t, 2, 0.4) + 0.12 * z), blinks(t, 0.24, 0.45, 0.78, 0.9, w=0.024), 6 * z, (-4 * abs(g) - 8 * z, 22 * g), 1 + 0.5 * z - 0.2 * abs(g), 1 + 0.12 * z, 10 * z, 0.3 + 2 * z, 0.35 + 0.6 * z), {"head": {"r": (0, 0, 12 * g)}, "hair": {"s": 1 + 0.18 * z}})
    walk = lambda t: pose(t, 1.0, 1, 12, 0.5, (0, 0.05 * sin(t), 0.05 * cos(t)), (0, -0.05 * sin(t), -0.05 * cos(t)))
    run = lambda t: pose(t, 0.6, 1, 28, 0.9, (0.04, -0.12, 0.05 * sin(t)), (-0.04, -0.12, -0.05 * sin(t)), mh=1.4, mw=1.1, ant=-8, buzz=1, spk=0.8)

    def atk(t):   # charges: hands together, hair on end; then ZAP
        k = STRIKE(t); u, w = up(k), up(-k); return add(pose(t, 0.93, 1, -14 * u + 26 * w, 1.2, (0.26 * u + 0.1 * w, -0.06 * u - 0.3 * w, 0.16 * u + 0.1 * w), (-0.26 * u - 0.1 * w, -0.06 * u - 0.3 * w, 0.16 * u + 0.1 * w), 0.35 * u, 6 * w, (0, 0), 1 - 0.3 * u + 0.8 * w, 1 + 0.25 * w, -16 * u + 22 * w, 2.5 * u, 1.0), {"root": {"l": (0, 0.08 * u - 0.12 * w, 0)}, "hair": {"s": 1 + 0.3 * u}, "sparkL": {"s": 1 + 0.9 * w}, "sparkR": {"s": 1 + 0.9 * w}})

    def hit(t):
        k = FLINCH(t); return add(pose(t, 0.53, 1, -20 * k, 0.9, (-0.1 * k, 0.05 * k, 0.12 * k), (0.1 * k, 0.05 * k, 0.12 * k), curve(t, (0, 0), (0.1, 1), (0.6, 1), (0.85, 0)), mh=1 + 0.5 * abs(k), ant=26 * k, buzz=2, spk=0.9), {"root": {"s": squish(1 - 0.2 * k), "r": (0, 0, 14 * k)}})

    def die(t):   # switched off: a line, a dot, nothing
        k = curve(t, (0, 0), (0.2, -0.1), (0.7, 1), (1, 1)); return add(pose(t, 0.93, 1, 0, 0.5 * (1 - t), shut=smooth(k * 1.3), spk=0), {"root": {"s": (1 + 0.15 * up(k), 1, 1 - 0.8 * up(k)), "l": (0, 0, -0.3 * up(k))}})
    f.six(idle, walk, run, atk, hit, die, (I, 1.0, 0.6)); return f



# ============================================================================================================ the birds
def fatpigeon():
    """Pigeonzilla: round, purple, furious. Went through a slice of toast head first and now it is a collar. The plates on its back are real."""
    f = Fig("fatpigeon", 1.5); f.dirt = 0.12; f.reach = 0.6; f.loose = ("wing", "hand", "leg"); B = f.ball; rn = random.Random(5)
    f.bone("root", (0, 0.06, 0.5), (0, 0.06, 0.8)); f.bone("head", (0, -0.12, 0.96), (0, -0.2, 1.25), "root"); f.bone("jaw", (0, -0.44, 1.08), (0, -0.6, 1.04), "head"); f.bone("tail", (0, 0.5, 0.6), (0, 0.9, 0.62), "root"); f.bone("crest", (0, -0.12, 1.42), (0, 0, 1.55), "head")
    pur = f.mat("#7440c4", "plume", tag="body"); f.spot(pur, "#8e5cd6", (0, -0.5, 0.55), (0.5, 0.4, 0.36), 0.8, 0.85); f.grad(pur, "#5a2ca6", (0, 0.1, 0.7), (0, 0.6, 0.85), 0.6)
    f.spot(pur, "#18b48c", (0, -0.18, 1.0), (0.45, 0.42, 0.11), 0.7, 0.85, 0.5); f.spot(pur, "#d63fae", (0, -0.2, 0.86), (0.5, 0.46, 0.1), 0.7, 0.8, 0.5); f.spot(pur, "#8d56dc", (0, -0.24, 1.28), (0.4, 0.4, 0.2), 0.8, 0.5)
    P = [B(pur, "root", (0, 0.06, 0.62), (0.54, 0.54, 0.5), seg=24), B(pur, "root", (0, -0.18, 0.62), (0.44, 0.38, 0.4), seg=20), B(pur, "root", (0, 0.42, 0.62), (0.3, 0.26, 0.22), (14, 0, 0)), B(pur, "root", (0, -0.12, 1.0), (0.3, 0.29, 0.2), seg=18), B(pur, "root", (0, -0.17, 1.2), (0.31, 0.3, 0.265), seg=22)]
    for s in (-1, 1): P += [B(pur, "root", (s * 0.17, -0.33, 1.12), (0.12, 0.12, 0.1)), B(pur, "root", (s * 0.2, 0.02, 0.24), (0.17, 0.18, 0.15))]
    for i in range(16):   # tufts that break the outline
        a = -80 + 20 * i if i < 9 else rn.uniform(100, 260); z = 0.3 + 0.05 * (i % 2) if i < 9 else rn.uniform(0.3, 0.7); d = Vector((math.sin(R(a)), -math.cos(R(a)), 0)); p = Vector((0, 0.04, 0.6)) + Vector((d.x * 0.52, d.y * 0.55, 0)) * math.sqrt(max(0.1, 1 - ((z - 0.62) / 0.5) ** 2)); p.z = z; P.append(f.tuft(pur, "root", p, p + d * 0.07 + Vector((0, 0, -0.12)), 0.085 if i < 9 else 0.06, 0.6, (0, 0, 0), 6))
    o = f.fuse(pur, "root", P, 0.02, 3, 2250); bones = ["root", "head", "tail"]; f.skin(o, bones); f.pull([o], "head", (0, -0.18, 1.3), (0.45, 0.45, 0.3)); f.pull([o], "root", (0, -0.14, 0.88), (0.7, 0.7, 0.2))
    # the face of somebody who has seen you eat a croissant and not share
    bk, cere, dark = f.mat("#ffb51f", "beak", tag="beak"), f.mat("#f7efe6", "skin"), f.mat("#4a1024", "wetdark"); f.grad(bk, "#e0701a", (0, -0.58, 0), (0, -0.7, 0), 0.8)
    f.fuse(bk, "head", [B(bk, "head", (0, -0.5, 1.125), (0.105, 0.13, 0.07), (10, 0, 0)), B(bk, "head", (0, -0.6, 1.1), (0.07, 0.09, 0.055), (16, 0, 0)), B(bk, "head", (0, -0.665, 1.06), (0.036, 0.036, 0.055), (10, 0, 0))], 0.013, 3, 420)
    f.fuse(bk, "jaw", [B(bk, "jaw", (0, -0.48, 1.0), (0.09, 0.12, 0.035), (12, 0, 0)), B(bk, "jaw", (0, -0.58, 0.985), (0.052, 0.06, 0.028), (12, 0, 0))], 0.012, 3, 240); B(dark, "head", (0, -0.45, 1.06), (0.082, 0.13, 0.06), seg=12); B(f.mat("#ff6f8e", "gloss"), "jaw", (0, -0.5, 1.032), (0.045, 0.09, 0.02), (14, 0, 0), 10)
    f.fuse(cere, "head", [B(cere, "head", (s * 0.044, -0.475, 1.185), (0.058, 0.06, 0.042), (14, 0, s * 14)) for s in (-1, 1)], 0.011, 2, 220)
    bd, eyr = f.mat("#4b2394", "feather", tag="brow"), f.mat("#f08a9e", "skin")
    for s, n in LR:
        f.eye2(n, "head", (s * 0.17, -0.365, 1.245), 0.135 if s < 0 else 0.125, f.mat("#8a55dc", "feather", tag="lid"), "#ff8a14", s * 14, -2, 0.4, 48, -62, -s * 15, white="#fff8ea", lash="#331566", seg=22); f.ring(eyr, "head", (s * 0.178, -0.375, 1.243), 0.128, 0.022, (90, 0, s * 14), 22, 6)
        b = "brow" + n; f.bone(b, (s * 0.15, -0.44, 1.37), (s * 0.15, -0.44, 1.5), "head"); f.fuse(bd, b, [f.curl(bd, b, [(s * 0.045, -0.5, 1.29), (s * 0.13, -0.49, 1.365), (s * 0.24, -0.4, 1.425), (s * (0.33 + 0.03 * i), -0.27 + 0.02 * i, 1.45 + 0.05 * i)], [0.036, 0.05, 0.038, 0.004], 9, 7) for i in (-1, 0, 1)], 0.0125, 2, 330)
    for i, (x, l) in enumerate(((-0.05, 0.16), (0.0, 0.23), (0.055, 0.17))): f.curl(bd if i != 1 else f.mat("#e04fb4", "feather"), "crest", [(x * 0.5, -0.13, 1.42), (x * 1.2, -0.12, 1.42 + l * 0.6), (x * 2.4, -0.02, 1.42 + l), (x * 3, 0.06, 1.42 + l * 0.9)], [0.034, 0.04, 0.024, 0.003], 8, 6, 0.6)
    # the toast: it went in head first, there was no way back
    crumb, crust = f.mat("#ffe0a0", "food", tag="crumb"), f.mat("#b8692a", "food", tag="crust"); f.dots(crumb, "#d99b4a", 17, 0.24, 0.7, 0.1); f.blot(crumb, "#e9b566", 5, 0.56, 0.1, 0.7); M = f._m((0, -0.14, 0.945), (15, -5, 24)); N = 40

    def edge(a):   # a slice seen from above: square, two ears at the top, one bite gone
        x, y = math.cos(a), math.sin(a); q = 0.41 / max(abs(x), abs(y)) ** 0.8; e = up(y) ** 2 * abs(x) * 0.22; b = 0.0
        g = (math.degrees(a) - 232 + 180) % 360 - 180
        if abs(g) < 27: b = 0.085 * math.cos(R(g * 90 / 27)) ** 0.5 + 0.018 * abs(math.sin(R(g * 9)))
        return (q + e * 0.3 - b)
    ring = lambda k, z, hole=None: [M @ Vector((math.cos(a) * (hole or edge(a) - k), math.sin(a) * (hole or edge(a) - k), z + 0.02 * math.sin(2 * a))) for a in [2 * math.pi * i / N for i in range(N)]]
    f.sweep([crumb, crust, crust, crust, crust, crust, crumb, crumb], "root", [ring(0, 0.04, 0.235), ring(0.04, 0.04), ring(0.022, 0.054), ring(0.0, 0.036), ring(0.0, -0.036), ring(0.022, -0.054), ring(0.04, -0.04), ring(0, -0.04, 0.235)], closed=True)
    for i in range(7): a = rn.uniform(-60, 60); p, n = f.cast(o, (math.sin(R(a)) * 2, -math.cos(R(a)) * 2, rn.uniform(0.62, 0.8)), (-math.sin(R(a)), math.cos(R(a)), 0)); f.box(crumb if i % 2 else crust, "root", p + n * 0.004, (0.03, 0.02, 0.025), (rn.uniform(0, 90), rn.uniform(0, 90), 0), 0.006)
    # somebody's change, tucked in where it is safe
    note = f.mat("#56bd62", "paper", tag="note"); W_ = lambda x, y: M @ Vector((0.17 + x + 0.35 * y, -0.27 - 0.25 * y + 0.018 * math.sin(x * 26), 0.05 + y)); f.spot(note, "#d9f2c4", W_(0.02, 0.1), 0.052, 0.12, 0.95); f.sheet(note, "root", [[W_((i / 4 - 0.5) * 0.3, 0.2 * j / 3 - 0.02) for i in range(5)] for j in range(4)], 0.007)
    f.words(f.mat("#1f6b38", "plastic"), "root", "$", W_(0.02, 0.1) + (M.to_3x3() @ Vector((0, -1, 0.25))).normalized() * 0.012, 0.1, (76, 0, 24), 0.004)
    # the plates of a monster
    tl = f.mat("#1fb8b0", "horn2", tag="plate"); f.spot(tl, "#ff6fc4", (0, 0.62, 1.42), (0.4, 0.5, 0.22), 0.8, 0.9); q = []
    for (y, z), l in zip(((2, 1.16), (2, 0.97), (2, 0.78)), (0.29, 0.38, 0.3)):
        p, n = f.cast(o, (0, y, z), (0, -1, 0)); n = (n + Vector((0, 0, 0.55))).normalized(); t = Vector((0, -n.z, n.y))
        for k, m in ((0, 1.0), (-1, 0.66), (1, 0.62)): d = (n + t * k * 0.62).normalized(); q.append(f.curl(tl, "root", [p - n * 0.04 + t * k * 0.05, p + d * l * m * 0.5 + t * k * 0.03, p + d * l * m], [0.115, 0.09, 0.008], 7, 8, 1.0))
    for x in q:
        for v in x.data.vertices: v.co.x *= 0.36
    pl = f.fuse(tl, ["root", "head"], q, 0.014, 2, 560)
    # small wings, two dark bars, and what is left of its dignity
    wm, w2, bar, prim = f.mat("#9a6fe0", "plume", tag="wing"), f.mat("#8456d2", "feather", tag="wing2"), f.mat("#3a1a78", "feather", tag="bar"), f.mat("#4b2394", "feather", tag="prim")
    for s, n in LR:
        w, w1 = "wing" + n, "hand" + n; f.bone(w, (s * 0.46, -0.1, 0.84), (s * 0.55, 0.2, 0.7), "root"); f.bone(w1, (s * 0.55, 0.22, 0.68), (s * 0.45, 0.6, 0.56), w)
        f.fuse(wm, [w, w1], [B(wm, w, (s * 0.51, 0.02, 0.75), (0.085, 0.25, 0.18), (0, s * -8, 0), 16), B(wm, w, (s * 0.53, 0.2, 0.69), (0.085, 0.25, 0.15), (10, s * -8, s * 6), 16)], 0.018, 3, 420)
        for i in range(6): feather(f, prim if i % 2 else w2, w1, (s * (0.56 - 0.006 * i), 0.24, 0.76 - 0.045 * i), (s * (0.44 + 0.012 * i), 0.8 - 0.045 * i, 0.66 - 0.062 * i), 0.12, (s, 0.25, 0.3))
        for r0, (y0, z0, m, mt_) in enumerate(((0.06, 0.62, 6, bar), (-0.04, 0.68, 7, w2), (-0.11, 0.745, 7, bar), (-0.15, 0.81, 6, w2), (-0.13, 0.87, 5, wm))):
            for i in range(m): y = y0 + 0.07 * i - 0.05; x = s * ((0.612, 0.622, 0.618, 0.598, 0.565)[r0] - 0.009 * abs(i - 2.5) ** 1.3); feather(f, mt_, w if y < 0.2 else w1, (x, y, z0 + 0.03), (x - s * 0.004 * i + s * 0.01, y + 0.13, z0 - 0.075), 0.105, (s, 0, 0.2), n=3, thin=True)
    for i in range(7): x = (i - 3) / 3; feather(f, prim if i % 2 else w2, "tail", (x * 0.13, 0.52, 0.68 - 0.02 * abs(x)), (x * 0.36, 1.02 - 0.09 * abs(x), 0.74 - 0.04 * abs(x)), 0.17, (x * 0.4, -0.1, 1))
    # feet that shake the pavement
    cor, claw = f.mat("#ff6a55", "skin", tag="foot"), f.mat("#3a2230", "plastic")
    for s, n in LR:
        L_, F = "leg" + n, "foot" + n; f.bone(L_, (s * 0.2, 0.03, 0.26), (s * 0.21, 0.02, 0.08), "root"); f.bone(F, (s * 0.21, 0.02, 0.06), (s * 0.21, -0.2, 0.04), L_); f.tube(cor, L_, [(s * 0.2, 0.03, 0.3), (s * 0.205, 0.04, 0.16), (s * 0.21, 0.02, 0.05)], [0.062, 0.05, 0.058], 10)
        for z in (0.12, 0.165, 0.21): f.ring(cor, L_, (s * 0.206, 0.035, z), 0.05, 0.012, (0, 0, 0), 12, 5)
        for a, l in ((-30, 0.23), (0, 0.27), (30, 0.23), (180, 0.15)):
            x, y = math.sin(R(a + s * 8)), -math.cos(R(a + s * 8)); g = lambda k, z: (s * 0.21 + x * l * k, 0.02 + y * l * k, z); f.tube(cor, F, [g(0, 0.05), g(0.35, 0.058), g(0.6, 0.044), g(0.82, 0.052), g(1.0, 0.036)], [0.05, 0.04, 0.034, 0.04, 0.026], 7); f.tube(claw, F, [g(0.95, 0.045), g(1.12, 0.04), g(1.25, 0.012)], [0.022, 0.017, 0.002], 6)
    f.ring(f.mat("#f7bd2c", "goldy"), "legR", (0.207, 0.036, 0.142), 0.062, 0.017, (0, 0, 0), 16, 6, (1, 1, 1), 1.5)   # it is a registered pigeon

    def flap(a, b=0.0, c=0.0): return {"wingL": {"r": (b, a, -c)}, "wingR": {"r": (b, -a, c)}, "handL": {"r": (b * 0.5, a * 0.5, -c * 0.7)}, "handR": {"r": (b * 0.5, -a * 0.5, c * 0.7)}}
    lk = lambda s=0.0, g=0.0, wide=0.0: f.look(s, -2, g, wide=wide)

    def idle(t):   # breathes through the nose, looks at you with one eye, then the other, then tells you
        g = curve(t, (0, 0), (0.03, 1), (0.2, 1), (0.23, -1), (0.42, -1), (0.45, 0)); y = curve(t, (0.5, 0), (0.55, 1), (0.72, 1), (0.78, 0)); st = up(math.sin(math.pi * (t - 0.82) / 0.05)) * (0.82 < t < 0.87) + up(math.sin(math.pi * (t - 0.9) / 0.05)) * (0.9 < t < 0.95); br = sin(t, 5); v = y * sin(t, 30)
        return add({"root": {"s": (1 + 0.018 * br, 1 + 0.018 * br, 1 + 0.012 * br), "r": (-5 * y, 0, 0)}, "head": {"r": (-8 * y + 3 * abs(g), 10 * g, 26 * g + 3 * v), "l": (0, -0.03 * y, 0.03 * y)}, "jaw": {"r": (26 * y + 5 * v, 0, 0)}, "tail": {"r": (6 * br - 10 * y, 0, 5 * v)}, "crest": {"r": (-12 * y, 0, 8 * g)}, "legR": {"r": (-30 * st, 0, 0), "l": (0, 0, 0.06 * st)}, "browL": {"l": (0, 0, -0.012 * y + 0.006 * br)}, "browR": {"l": (0, 0, -0.012 * y - 0.006 * br)}}, flap(26 * y + 7 * abs(v) + 2 * br, 0, 6 * y), lk(blinks(t, 0.21, 0.44, 0.8, w=0.018), 8 * g))

    def walk(t, a=26, w=7):   # the head stays where it is, and then catches up: pigeons do
        c = cos(t); st = lambda p: {"r": (a * sin(t, 1, p), -w * c, 0), "l": (0, 0, 0.075 * up(-cos(t, 1, p)))}; ft = lambda p: {"r": (-a * sin(t, 1, p) + 24 * up(-cos(t, 1, p)), 0, 0)}; hb = (t * 2) % 1.0; h = curve(hb, (0, 1), (0.6, -1), (1, 1))
        return add({"root": {"r": (4, w * c, 4 * sin(t)), "l": (0, 0, 0.02 * abs(c))}, "legL": st(0), "legR": st(0.5), "footL": ft(0), "footR": ft(0.5), "head": {"l": (0, -0.06 * h, 0), "r": (3 * h, -w * c, -4 * sin(t))}, "tail": {"r": (5 * sin(t, 2), 0, -10 * sin(t))}, "crest": {"r": (10 * h, 0, 0)}}, flap(4 + 4 * sin(t, 2)), lk())
    run = lambda t: add(walk(t, 42, 9), {"root": {"r": (9, 0, 0)}, "head": {"r": (-10, 0, 0)}, "jaw": {"r": (22 + 6 * sin(t, 2), 0, 0)}, "tail": {"r": (-14, 0, 0)}}, flap(48 + 22 * sin(t, 2), 0, 14), lk(0, 0, 6))

    def atk(t):   # wings up, everything puffed up twice the size, and the beak comes down
        k = STRIKE(t); u, w = up(k), up(-k); return add({"root": {"r": (-22 * u + 34 * w, 0, 0), "l": (0, 0.06 * u - 0.12 * w, 0), "s": 1 + 0.08 * u}, "head": {"r": (-18 * u + 30 * w, 0, 0), "l": (0, 0.03 * u - 0.09 * w, 0.03 * u)}, "jaw": {"r": (32 * u + 6 * w, 0, 0)}, "tail": {"r": (-24 * u + 20 * w, 0, 0)}, "crest": {"r": (-24 * u + 30 * w, 0, 0)}, "legL": {"r": (22 * u - 34 * w, 0, 0)}, "legR": {"r": (22 * u - 34 * w, 0, 0)}}, flap(92 * u + 30 * w, 0, 20 * u), lk(0, 0, 8 * u))

    def hit(t):
        k = FLINCH(t); return add({"root": {"r": (-22 * k, 0, 10 * k), "s": squish(1 - 0.2 * k)}, "head": {"r": (-20 * k, 0, -18 * k)}, "jaw": {"r": (34 * abs(k), 0, 0)}}, flap(50 * abs(k)), lk(curve(t, (0, 0), (0.1, 1), (0.6, 1), (0.85, 0))))

    def die(t):
        k = curve(t, (0, 0), (0.2, 0.1), (0.7, 1), (1, 1)); return add({"root": {"r": (-84 * k, 0, 16 * k), "l": (0, 0.1 * k, 0)}, "head": {"r": (-20 * k, 0, 20 * k)}, "jaw": {"r": (24 * k, 0, 0)}, "legL": {"r": (-20 * k + 14 * sin(t, 3), 0, 0)}, "legR": {"r": (-20 * k - 14 * sin(t, 3), 0, 0)}}, flap(70 * k), lk(smooth(k * 1.4)))
    f.six(idle, walk, run, atk, hit, die, (5.0, 0.86, 0.56)); return f


def pigeon():
    """Seagull sniper: aviator cap, one eye behind a telescopic sight, and a carton of chips for ammunition. The chips were yours."""
    f = Fig("pigeon", 1.25); f.dirt = 0.03; f.reach = 0.3; f.loose = ("wing", "mid", "tip", "sc"); f.air = True; B = f.ball; rn = random.Random(8)
    f.bone("root", (0, 0.05, 0.6), (0, 0.05, 0.9)); f.bone("head", (0, -0.24, 0.84), (0, -0.36, 1.05), "root"); f.bone("jaw", (0, -0.5, 0.905), (0, -0.8, 0.88), "head"); f.bone("tail", (0, 0.5, 0.5), (0, 0.9, 0.48), "root"); f.bone("legs", (0, 0.16, 0.42), (0, 0.06, 0.2), "root"); f.bone("loot", (0, 0.0, 0.28), (0, 0.0, 0.05), "legs")
    f.bone("sc1", (0.12, -0.08, 0.86), (0.2, 0.25, 0.95), "root"); f.bone("sc2", (0.2, 0.26, 0.95), (0.26, 0.6, 0.93), "sc1")
    wh = f.mat("#e9e8e2", "feather", tag="body"); f.grad(wh, "#c9d3e4", (0, 0, 0.5), (0, 0.1, 0.32), 0.55); f.spot(wh, "#9fadc4", (0, 0.2, 0.86), (0.24, 0.5, 0.16), 0.7, 0.9)
    P = [B(wh, "root", (0, 0.12, 0.6), (0.255, 0.42, 0.225), (-20, 0, 0), 22), B(wh, "root", (0, -0.1, 0.66), (0.245, 0.24, 0.24), seg=20), B(wh, "root", (0, 0.42, 0.5), (0.14, 0.22, 0.1), (-8, 0, 0)), f.curl(wh, "root", [(0, -0.12, 0.72), (0, -0.24, 0.85), (0, -0.33, 0.97)], [0.22, 0.17, 0.18], 7, 14), B(wh, "root", (0, -0.35, 0.985), (0.205, 0.215, 0.195), seg=22), B(wh, "root", (0, -0.45, 0.93), (0.13, 0.12, 0.1))]
    for i in range(7): a = R(-60 + 20 * i); p = Vector((math.sin(a) * 0.2, -0.12 - math.cos(a) * 0.17, 0.58)); P.append(f.tuft(wh, "root", p, p + Vector((math.sin(a) * 0.05, -math.cos(a) * 0.03, -0.12)), 0.05, 0.6, (0, 0, 0), 6))
    o = f.fuse(wh, "root", P, 0.0165, 3, 2000); f.skin(o, ["root", "head", "tail"]); f.pull([o], "head", (0, -0.38, 1.0), (0.3, 0.3, 0.24))
    # the beak, with the red spot
    bk = f.mat("#ffbe1e", "beak", tag="beak"); f.grad(bk, "#f08a1a", (0, -0.7, 0), (0, -0.86, 0), 0.7); f.spot(bk, "#e8262a", (0, -0.75, 0.862), (0.09, 0.05, 0.022), 0.4)
    f.fuse(bk, "head", [B(bk, "head", (0, -0.57, 0.945), (0.072, 0.12, 0.062), (6, 0, 0)), B(bk, "head", (0, -0.7, 0.93), (0.05, 0.12, 0.046), (6, 0, 0)), B(bk, "head", (0, -0.815, 0.9), (0.032, 0.036, 0.055), (10, 0, 0))], 0.0115, 3, 420); f.fuse(bk, "jaw", [B(bk, "jaw", (0, -0.6, 0.878), (0.052, 0.13, 0.025), (4, 0, 0)), B(bk, "jaw", (0, -0.73, 0.867), (0.036, 0.07, 0.022), (4, 0, 0))], 0.01, 3, 240); B(f.mat("#4a1024", "wetdark"), "head", (0, -0.53, 0.91), (0.058, 0.12, 0.034), seg=10); B(f.mat("#ff6f8e", "gloss"), "jaw", (0, -0.62, 0.898), (0.03, 0.08, 0.012), seg=8)
    for s in (-1, 1): B(f.mat("#a85a12", "wetdark"), "head", (s * 0.045, -0.62, 0.968), (0.008, 0.022, 0.008), (0, 0, s * 8), 6)
    # cap, goggles, and the sight
    lea, brass, fleece = f.mat("#8a4f2a", "leather", tag="cap"), f.mat("#e6b040", "goldy", tag="brass"), f.mat("#f3e3c4", "fur", tag="fleece"); c = Vector((0, -0.335, 0.985)); B(lea, "head", c, (0.224, 0.232, 0.218), (-16, 0, 0), 24, 14, 0.22); f.ring(fleece, "head", c + Vector((0, 0.012, 0.045)), 0.212, 0.027, (-16, 0, 0), 26, 7, (1, 1.04, 1))
    f.curl(f.mat("#5e331a", "leather", tag="seam"), "head", [c + Vector((0, math.sin(R(a)) * 0.236, math.cos(R(a)) * 0.222)) for a in (-44, -10, 25, 62)], [0.01, 0.01], 9, 5)
    for s in (-1, 1):   # ear flaps, and the straps nobody ever ties
        f.fuse(lea, "head", [B(lea, "head", c + Vector((s * 0.205, 0.05, -0.03)), (0.032, 0.075, 0.09), (0, s * 6, 0)), B(lea, "head", c + Vector((s * 0.2, 0.045, -0.11)), (0.026, 0.05, 0.06))], 0.011, 2, 180); f.curl(lea, "head", [c + Vector((s * 0.205, 0.045, -0.15)), c + Vector((s * 0.235, 0.04, -0.21)), c + Vector((s * 0.225, 0.07, -0.27))], [0.014, 0.012], 5, 5, 0.5); B(brass, "head", c + Vector((s * 0.236, 0.05, -0.045)), (0.012, 0.02, 0.02), seg=8)
    E, S = Vector((0.108, -0.47, 1.02)), Vector((-0.108, -0.47, 1.02)); f.eye2("R", "head", E, 0.112, f.mat("#dfe6f0", "feather", tag="lid"), "#ffc21a", 10, 0, 0.42, 50, -60, -16, white="#ffffff", lash="#3a2a55", seg=22)
    f.ring(lea, "head", E + Vector((0.004, -0.012, 0)), 0.118, 0.022, (90, 0, 10), 24, 7); f.ring(brass, "head", E + Vector((0.008, -0.034, 0)), 0.114, 0.015, (90, 0, 10), 24, 6)
    f.curl(f.mat("#33283f", "rubber", tag="strap"), "head", [E + Vector((0.1, 0.0, 0.01)), c + Vector((0.236, 0.04, 0.05)), c + Vector((0.15, 0.2, 0.045)), c + Vector((-0.15, 0.2, 0.045)), c + Vector((-0.236, 0.04, 0.05)), S + Vector((-0.09, 0.0, 0.01))], [0.022, 0.022], 20, 6, 0.55); f.curl(brass, "head", [S + Vector((0.09, -0.03, 0.01)), (0, -0.565, 1.045), E + Vector((-0.09, -0.03, 0.01))], [0.014, 0.012], 5, 6)
    gun, lens = f.mat("#3d3656", "metal", tag="sight"), f.mat("#a53cff", "glow", 0.6, tag="lens"); f.bone("sight", S, S + Vector((0, 0, 0.1)), "head"); d = (84, 0, -4)
    f.lathe(gun, "sight", [(0.1, -0.03), (0.118, 0.0), (0.118, 0.05), (0.09, 0.075), (0.078, 0.09), (0.078, 0.165), (0.1, 0.19), (0.104, 0.27), (0.092, 0.272), (0.086, 0.235), (0.0, 0.232)], S, d, 24); m = f._m(S, d); f.lathe(lens, "sight", [(0, 0.234), (0.086, 0.234), (0.07, 0.247), (0, 0.256)], S, d, 20)
    for z, r0 in ((0.025, 0.121), (0.2, 0.104)): f.lathe(brass, "sight", [(r0 - 0.01, z - 0.012), (r0 + 0.004, z - 0.01), (r0 + 0.004, z + 0.01), (r0 - 0.01, z + 0.012)], S, d, 24)
    blk = f.mat("#1a1226", "plastic"); [f.tube(blk, "sight", [m @ Vector((x * 0.084, y * 0.084, 0.252)), m @ Vector((x * 0.02, y * 0.02, 0.262))], 0.005, 4) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))]; f.lathe(brass, "sight", [(0.022, 0), (0.026, 0.01), (0.026, 0.03), (0.018, 0.036), (0, 0.036)], m @ Vector((0, 0.075, 0.13)), (-6, 0, 0), 12); B(f.mat("#ffffff", "glow", 0.8), "sight", m @ Vector((-0.032, 0.035, 0.258)), (0.014, 0.006, 0.014), seg=8)
    f.fuse(f.mat("#dfe6f0", "feather", tag="lid"), "head", [f.curl(wh, "head", [(0.02, -0.575, 1.085), (0.1, -0.585, 1.145), (0.2, -0.5, 1.17)], [0.018, 0.027, 0.008], 6, 7)], 0.008, 1, 120)
    # the scarf
    sc = f.mat("#8a35e6", "cloth", tag="scarf"); f.bars(sc, "#ffd23f", (0, 7, 0), 0.8, 0.1, 1, 0, 1)
    f.ring(f.mat("#8a35e6", "cloth", tag="neck"), "root", (0, -0.17, 0.79), 0.2, 0.075, (30, 0, 0), 24, 8, (1.05, 1, 1), 1.0, lambda a: 0.012 * math.sin(3 * a)); B(f.mat("#8a35e6", "cloth", tag="neck"), "root", (0.13, -0.07, 0.88), (0.06, 0.055, 0.05), seg=10)
    for k, (dx, dz, l) in enumerate(((0.0, 0.0, 1.0), (0.09, -0.08, 0.8))):
        sp_ = spline([(0.13, -0.05, 0.88), (0.18 + dx, 0.14, 0.95 + dz), (0.24 + dx, 0.36 * l, 0.92 + dz), (0.28 + dx * 1.5, 0.68 * l, 0.97 + dz)], 9); f.sheet(sc, ["sc1", "sc2"], [[Vector(p) + Vector((0.35 * v, 0, v)) * lerps([0.03, 0.06, 0.07, 0.085], 9)[i] for v in (-1, -0.33, 0.33, 1)] for i, p in enumerate(sp_)], 0.014)
    f.grow(["head", "jaw", "sight", "eyeR", "lidR"], (0, -0.24, 0.86), 1.27, [bk, f.mat("#ffc21a", "eye", tag="R")])
    # wings that carry it
    gy, gy2, wt = f.mat("#8292ad", "feather", tag="cov"), f.mat("#6b7b97", "feather", tag="sec"), f.mat("#f6f7fa", "feather", tag="under")
    for s, n in LR:
        S0, E0, W0, T0 = Vector((s * 0.17, -0.06, 0.76)), Vector((s * 0.62, -0.16, 0.96)), Vector((s * 1.02, -0.1, 0.98)), Vector((s * 1.5, 0.1, 0.92)); w, m1, t1 = "wing" + n, "mid" + n, "tip" + n; f.bone(w, S0, E0, "root"); f.bone(m1, E0, W0, w); f.bone(t1, W0, T0, m1)
        arm = spline([S0, E0, W0, T0 - Vector((s * 0.1, 0, 0))], 16); ar = f.curl(gy, [w, m1, t1], [S0, E0, W0, T0 - Vector((s * 0.1, 0, 0))], [0.115, 0.085, 0.062, 0.018], 16, 10, 0.62); at = lambda u: Vector(arm[min(15, int(u * 15))]).lerp(Vector(arm[min(15, int(u * 15) + 1)]), u * 15 - int(u * 15)); bn = lambda u: w if u < 0.33 else m1 if u < 0.66 else t1
        pr = f.mat("#8595b0", "feather", tag="prim" + n); f.grad(pr, "#1d1b2a", (s * 1.18, 0, 0), (s * 1.36, 0, 0), 1); f.spot(pr, "#ffffff", (s * 1.8, 0.33, 0.9), (0.1, 0.1, 0.2), 0.3); f.grad(pr, "#1d1b2a", (0, 0.4, 0), (0, 0.52, 0), 0.5)
        for i in range(9):   # the inner wing
            u = 0.03 + 0.62 * i / 8; p = at(u) + Vector((0, 0.03, 0)); l = 0.44 - 0.012 * i; feather(f, gy2 if i % 2 else gy, bn(u), p, p + Vector((s * (0.02 + 0.012 * i), l, -0.07)), 0.135, (0, 0.1, 1), 0.1)
        for i in range(8):   # the hand: long, black at the end
            u = 0.64 + 0.36 * i / 7; p = at(min(u, 1.0)); k = R(8 + 9.4 * i); l = 0.46 + 0.045 * i - (0.012 * i * i if i > 4 else 0) ; feather(f, pr, t1, p, p + Vector((s * math.sin(k) * l, math.cos(k) * l, -0.05 - 0.004 * i)), 0.115 - 0.004 * i, (0, 0.05, 1), 0.1)
        for r0, (dy, l, k) in enumerate(((0.05, 0.24, 11), (0.0, 0.17, 11))):   # small ones over them, above and below
            for i in range(k):
                u = 0.04 + 0.78 * i / (k - 1); p = at(u); feather(f, gy, bn(u), p + Vector((0, dy, 0.045 + 0.018 * r0)), p + Vector((s * 0.02, dy + l, -0.012 + 0.012 * r0)), 0.115, (0, 0.1, 1), n=3, thin=True)
                if r0 == 0: feather(f, wt, bn(u), p + Vector((0, 0.0, -0.05)), p + Vector((s * 0.02, 0.27, -0.066)), 0.12, (0, 0.05, -1), n=3, thin=True)
    for i in range(7): x = (i - 3) / 3; feather(f, wt if i % 2 else f.mat("#dfe6f0", "feather", tag="lid"), "tail", (x * 0.08, 0.48, 0.52 - 0.015 * abs(x)), (x * 0.3, 0.95 - 0.08 * abs(x), 0.47 - 0.03 * abs(x)), 0.14, (x * 0.3, 0, 1))
    # the ammunition
    red, cream, fry = f.mat("#e63232", "paper", tag="box"), f.mat("#fff3dc", "paper"), f.mat("#ffc640", "food", tag="fry"); f.bars(red, "#fff3dc", (9.6, 0, 0), 0.0, 0.06, 1, 0, 1); f.grad(fry, "#d9862a", (0, 0, 0.3), (0, 0, 0.42), 0.5)
    f.box(red, "loot", (0, 0.0, 0.11), (0.23, 0.13, 0.2), (0, 0, 0), 0.014, 1, (1.25, 1.25)); f.box(cream, "loot", (0, -0.0765, 0.105), (0.2, 0.012, 0.075), (-5, 0, 0), 0.005); f.words(f.mat("#c21f2a", "plastic"), "loot", "AMMO", (0, -0.0845, 0.105), 0.068, (85, 0, 0), 0.004)
    for i in range(13): x, y = rn.uniform(-0.095, 0.095), rn.uniform(-0.045, 0.045); f.box(fry, "loot", (x, y, 0.235 + rn.uniform(0, 0.05)), (0.026, 0.026, 0.17), (rn.uniform(-14, 14), x * 130 + rn.uniform(-8, 8), rn.uniform(0, 90)), 0)
    og = f.mat("#ff9a2e", "skin", tag="leg"); web = f.mat("#ffb14e", "skin", tag="web")
    for s in (-1, 1):   # webbed feet round it
        f.curl(og, "legs", [(s * 0.1, 0.2, 0.46), (s * 0.13, 0.19, 0.33), (s * 0.155, 0.08, 0.25)], [0.045, 0.026, 0.028], 7, 8); an = Vector((s * 0.158, 0.07, 0.235)); tp = [Vector((s * 0.15, -0.1, 0.225)), Vector((s * 0.146, -0.1, 0.15)), Vector((s * 0.138, -0.075, 0.08))]
        for q in tp: f.curl(og, "loot", [an, an.lerp(q, 0.5) + Vector((s * 0.014, 0, 0)), q, q + Vector((-s * 0.03, -0.002, -0.004))], [0.024, 0.018, 0.016, 0.006], 7, 6)
        f.sheet(web, "loot", [[an.lerp(q, k) + Vector((s * 0.012 * math.sin(math.pi * k), 0, 0)) for q in (tp[0], (tp[0] + tp[1]) / 2 + Vector((0, 0.025, 0)), tp[1], (tp[1] + tp[2]) / 2 + Vector((0, 0.025, 0)), tp[2])] for k in (0.15, 0.55, 0.92)], 0.01)

    def fly(t, k, a, base=6.0, sweep_=0.0, fold=0.0):   # the arm leads, the hand follows
        d = {}
        for s, n in LR: d["wing" + n] = {"r": (0, -s * (base + a * sin(t, k)), -s * sweep_)}; d["mid" + n] = {"r": (0, -s * (a * 0.45 * sin(t, k, -0.13) - fold), -s * sweep_ * 0.6)}; d["tip" + n] = {"r": (0, -s * (a * 0.8 * sin(t, k, -0.24) - fold), -s * sweep_ * 0.9)}
        return d
    scarf = lambda t, k, a=1.0: {"sc1": {"r": (6 * a * sin(t, k, 0.1), 0, 10 * a * sin(t, k, 0.2))}, "sc2": {"r": (12 * a * sin(t, k, -0.1), 0, 18 * a * sin(t, k, -0.05))}}
    lk = lambda sh=0.0, x=0.0, z=0.0, wd=0.0: f.look(sh, x, z, wide=wd)

    def idle(t):   # hangs in the air, looks left and right along the barrel, adjusts the sight
        g = curve(t, (0, 0), (0.08, 1), (0.28, 1), (0.36, -1), (0.56, -1), (0.64, 0)); z = curve(t, (0.7, 0), (0.75, 1), (0.92, 1), (0.98, 0))
        return add(fly(t, 8, 34), scarf(t, 4), {"root": {"l": (0, 0, -0.05 * sin(t, 8, -0.08)), "r": (2 * sin(t, 8), 3 * g, 0)}, "head": {"r": (5 + 2 * sin(t, 8, 0.4) + 4 * z, 0, 20 * g)}, "sight": {"r": (0, 0, 0), "s": (1, 1 + 0.28 * z, 1)}, "jaw": {"r": (12 * up(sin(t, 16)) * z, 0, 0)}, "tail": {"r": (6 * sin(t, 8, 0.2), 0, 0)}, "legs": {"r": (5 * sin(t, 4), 0, 0)}, "loot": {"r": (6 * sin(t, 4, -0.15), 0, 4 * sin(t, 4))}}, lk(max(blinks(t, 0.31, 0.6, w=0.02), 0.35 * z), 4, 8 * g))
    walk = lambda t: add(fly(t, 2, 38, 6, 4), scarf(t, 2, 1.2), {"root": {"l": (0, 0, -0.05 * sin(t, 2, -0.08)), "r": (10, 0, 0)}, "head": {"r": (-8 + 2 * sin(t, 2, 0.4), 0, 0)}, "tail": {"r": (-4 + 5 * sin(t, 2, 0.2), 0, 0)}, "legs": {"r": (16 + 4 * sin(t, 2), 0, 0)}, "loot": {"r": (6 * sin(t, 2, -0.15), 0, 0)}}, lk(0, 3))
    run = lambda t: add(fly(t, 2, 26, 10, 20, 6), scarf(t, 3, 1.4), {"root": {"l": (0, 0, -0.03 * sin(t, 2)), "r": (24, 0, 0)}, "head": {"r": (-20, 0, 0)}, "jaw": {"r": (24, 0, 0)}, "legs": {"r": (34 + 4 * sin(t, 2), 0, 0)}}, lk(0, 3, 0, 5))

    def atk(t):   # up, aim... and away it goes
        k = STRIKE(t); u, w = up(k), up(-k); return add({"wing" + n: {"r": (0, -s * (52 * u - 34 * w), -s * -6 * u)} for s, n in LR}, {"mid" + n: {"r": (0, -s * (16 * u - 14 * w), 0)} for s, n in LR}, {"tip" + n: {"r": (0, -s * (20 * u - 26 * w), 0)} for s, n in LR}, scarf(t, 2), {"root": {"r": (-22 * u + 18 * w, 0, 0), "l": (0, 0.04 * u, 0.1 * u + 0.04 * w)}, "head": {"r": (24 * u + 6 * w, 0, 0)}, "sight": {"s": (1, 1 + 0.45 * u, 1)}, "jaw": {"r": (34 * w, 0, 0)}, "legs": {"r": (30 * u - 58 * w, 0, 0)}, "loot": {"r": (16 * u - 44 * w, 0, 0)}, "tail": {"r": (20 * u - 16 * w, 0, 0)}}, lk(0.45 * u, 4, 0, 6 * w))

    def hit(t):
        k = FLINCH(t); return add(fly(t, 2, 30, 10 + 30 * k), scarf(t, 2), {"root": {"r": (-24 * k, 10 * k, 16 * k)}, "head": {"r": (-14 * k, 0, -20 * k)}, "jaw": {"r": (36 * abs(k), 0, 0)}, "legs": {"r": (-20 * k, 0, 0)}}, lk(curve(t, (0, 0), (0.1, 1), (0.6, 1), (0.85, 0))))

    def die(t):
        k = curve(t, (0, 0), (0.2, 0.1), (0.8, 1), (1, 1)); return add(fly(t, 3, 24 * (1 - t), 50 * k), scarf(t, 2), {"root": {"r": (-60 * k, 30 * k, 60 * k), "l": (0, 0, -0.3 * k)}, "jaw": {"r": (30 * k, 0, 0)}}, lk(smooth(k * 1.4)))
    f.six(idle, walk, run, atk, hit, die, (4.0, 1.0, 0.7)); return f


NAMES = ("greenblob", "pinkblob", "spikyblob", "ghost", "ghostskull", "fatpigeon", "pigeon")
if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    shots, outdir = None, os.path.abspath(ASSETS)
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    if "--out" in a: i = a.index("--out"); outdir = a[i + 1]; del a[i:i + 2]
    for n in a or NAMES:
        try: globals()[n]().finish(outdir, 1024, shots)
        except Exception as e:   # the others still get made
            import traceback; traceback.print_exc(); print("FAILED", n, e)
