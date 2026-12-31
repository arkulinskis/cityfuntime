"""City Fun Time's own five old figments (2026-12-31), in place of the outside pack's: theme/assets/mon-<name>.glb, same names.

    python -I tools/slots.py blender tools/figments_old2.py -- [names...] [--shots DIR] [--out DIR] [--fast]

  ninja      Trash bandit        a raccoon in a home-made ninja outfit, two rolled umbrellas, a swag bag
  fish       Subway worm         a metro train that is a worm (or the other way round), doors, headlamps, handrail
  bluedemon  Rooftop gargoyle    weathered stone, moss, a lodger on its head, a baluster for a club
  orc        Brick brute         walking brickwork: window, chimney, drainpipe, ivy, corner stones for fists
  alien      Spitball gremlin    purple, green curls, puffed cheeks, a bendy straw and a bag of chewed homework

Kit: tools/figment_kit.py through the Fig of tools/creatures_c.py (painted layers, eyes that blink, hidden faces dropped, WebP).
They also come as MEGA figments several times as big: detail must hold from close by.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import creatures_a as CA  # noqa: E402
import creatures_c as CC  # noqa: E402
import figment_kit as K  # noqa: E402
from creatures_c import add, blinks, cos, curve, hold, lerps, shade, sin, spline  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
SIDES = ((-1, "L"), (1, "R"))
R, C, S, PI = math.radians, math.cos, math.sin, math.pi
STRIKE = lambda t: curve(t, (0, 0), (0.38, 1), (0.5, 1.1), (0.62, -1.15), (0.8, -0.8), (1, 0))   # wind up, hold, WHAM, back
FLINCH = lambda t: curve(t, (0, 0), (0.14, 1), (0.4, -0.25), (0.7, 0.08), (1, 0))


# ------------------------------------------------------------------------------------------------ surfaces of stone and brick
def _nz(N, link):
    g = N("ShaderNodeNewGeometry"); s = N("ShaderNodeSeparateXYZ"); link(g.outputs["Normal"], s.inputs[0]); return s.outputs[2]


def _moss(N, link, noise, mt, mix, out, hgt, amt, lo="#3c561d", hi="#6f8c30"):
    """green on whatever looks up, in patches; amt = how much of it"""
    v = mt("MULTIPLY_ADD", _nz(N, link), 0.42, mt("MULTIPLY_ADD", noise(4.5, 5, 0.65), 1.5, -1.02 + amt)); m = mt("MULTIPLY", v, 7.0, clampit=True)
    g = mix(noise(28, 3), K.lin(lo), K.lin(hi)); return mix(m, out, g), mt("MULTIPLY_ADD", m, mt("MULTIPLY_ADD", noise(55, 3), 1.6, 0.3), hgt)


def _gstone(N, link, P, noise, mt, mix, out, col):   # weathered: mottled, pitted, cracked, streaked by a hundred years of rain
    w = N("ShaderNodeVectorMath"); w.operation = "MULTIPLY_ADD"; q = N("ShaderNodeTexNoise"); q.inputs["Scale"].default_value = 5; link(P, q.inputs["Vector"]); link(q.outputs["Color"], w.inputs[0]); w.inputs[1].default_value = (0.22,) * 3; link(P, w.inputs[2])
    v = N("ShaderNodeTexVoronoi"); v.feature = "DISTANCE_TO_EDGE"; v.inputs["Scale"].default_value = 3.1; link(w.outputs[0], v.inputs["Vector"])
    cr = mt("MULTIPLY", mt("SUBTRACT", 1.0, mt("DIVIDE", v.outputs["Distance"], 0.034)), mt("MULTIPLY", mt("SUBTRACT", noise(2.6, 2), 0.42), 9.0, clampit=True), clampit=True)
    st = N("ShaderNodeVectorMath"); st.operation = "MULTIPLY"; link(P, st.inputs[0]); st.inputs[1].default_value = (9, 9, 0.9); s = N("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = 1; s.inputs["Detail"].default_value = 3; link(st.outputs[0], s.inputs["Vector"])
    dk = tuple(x * 0.42 for x in col[:3]) + (1,); lt = tuple(min(1, x * 1.4 + 0.03) for x in col[:3]) + (1,)
    out = mix(mt("MULTIPLY", mt("MULTIPLY", mt("SUBTRACT", s.outputs["Fac"], 0.52), 5.0, clampit=True), 0.6), out, dk)
    out = mix(mt("MULTIPLY", mt("MULTIPLY", mt("SUBTRACT", noise(6, 6, 0.7), 0.54), 6.0, clampit=True), 0.5), out, lt)
    pit = mt("MULTIPLY", mt("SUBTRACT", noise(38, 3, 0.6), 0.6), 9.0, clampit=True); out = mix(mt("MULTIPLY", pit, 0.5), out, dk)
    li = mt("MULTIPLY", mt("MULTIPLY", mt("SUBTRACT", noise(11, 2), 0.66), 14.0, clampit=True), 0.75); out = mix(li, out, K.lin("#b0924c"))   # lichen
    out = mix(mt("MULTIPLY", cr, 0.92), out, tuple(x * 0.16 for x in col[:3]) + (1,))
    h = mt("ADD", mt("MULTIPLY", noise(9, 6, 0.65), 1.1), mt("MULTIPLY_ADD", pit, -0.8, mt("MULTIPLY", cr, -3.2)))
    out, h = _moss(N, link, noise, mt, mix, out, h, 0.02); return h, out


def bricks(name, centre, rad, amt=-0.12, mortar="#a89a88", size=(0.2, 0.082), rough=0.9):
    """brickwork that goes round an upright axis: a kind of its own for every body part, or the courses smear at the corners"""
    def fn(N, link, P, noise, mt, mix, out, col):
        s = N("ShaderNodeSeparateXYZ"); link(P, s.inputs[0]); x, y, z = s.outputs; dx, dy = mt("SUBTRACT", x, centre[0]), mt("SUBTRACT", y, centre[1])
        wob = mt("MULTIPLY", mt("SUBTRACT", noise(5, 2), 0.5), 0.03)

        def wall(u, v):
            c = N("ShaderNodeCombineXYZ"); link(u, c.inputs[0]); link(v, c.inputs[1]); b = N("ShaderNodeTexBrick"); link(c.outputs[0], b.inputs["Vector"])
            for k, q in (("Scale", 1.0), ("Brick Width", size[0]), ("Row Height", size[1]), ("Mortar Size", 0.0105), ("Mortar Smooth", 0.35), ("Bias", -0.15)): b.inputs[k].default_value = q
            b.inputs["Color1"].default_value = (0.62, 0.5, 0.48, 1); b.inputs["Color2"].default_value = (1.2, 1.12, 1.0, 1); b.inputs["Mortar"].default_value = (1, 1, 1, 1); return b.outputs["Fac"], b.outputs["Color"]
        n = max(4, round(2 * PI * rad / size[0])); f1, c1 = wall(mt("MULTIPLY", mt("ARCTAN2", dy, dx), n * size[0] / (2 * PI)), mt("ADD", z, wob)); f2, c2 = wall(mt("ADD", x, wob), y)
        up = mt("GREATER_THAN", mt("ABSOLUTE", _nz(N, link)), 0.8); fc = mt("ADD", mt("MULTIPLY", f2, up), mt("MULTIPLY", f1, mt("SUBTRACT", 1.0, up))); cc = mix(up, c1, c2)
        o = mix(1.0, out, cc, "MULTIPLY"); soot = mt("MULTIPLY", mt("SUBTRACT", noise(3.2, 5), 0.55), 5.0, clampit=True); o = mix(mt("MULTIPLY", soot, 0.55), o, tuple(q * 0.3 for q in col[:3]) + (1,))
        o = mix(mt("MULTIPLY", mt("MULTIPLY", mt("SUBTRACT", noise(7, 6, 0.7), 0.6), 9.0, clampit=True), 0.5), o, K.lin("#c4a591"))   # salt bloom
        o = mix(fc, o, mix(noise(20, 3), K.lin(shade(mortar, 0.75)), K.lin(mortar))); h = mt("ADD", mt("MULTIPLY", fc, -2.6), mt("MULTIPLY", noise(32, 5, 0.7), 1.3))
        o, h = _moss(N, link, noise, mt, mix, o, h, amt); return h, o
    K.EXTRA[name] = fn; K.KINDS[name] = (rough, 0.0, name, 1.0, 0.15); return name


K.EXTRA["gstone"] = _gstone
K.KINDS.update(gstone=(0.88, 0.0, "gstone", 1.0, 0.45), gcloth=(0.92, 0.0, "weave", 0.55, 0.0), wet=(0.12, 0.0, None, 0, 0), wood=(0.6, 0.0, "fur", 0.35, 0.2), slime=(0.28, 0.0, "skin", 0.35, 0.0))


# ------------------------------------------------------------------------------------------------ the figure
class Fig(CC.Fig):
    dirt, q, webp, aofill = 0.3, 95, 40, 0.6

    def __init__(self, name, height): super().__init__(name, height); self.name = name; self._bvh = {}

    # ---- the game's light is strong and blooms: pale colours are taken down, or limestone, gloves and yellow paint burn out
    @staticmethod
    def calm(c):
        v = max(int(c[i:i + 2], 16) for i in (1, 3, 5)) / 255; u = max(0, min(1, (v - 0.5) / 0.5)); return shade(c, 1 - 0.27 * u ** 1.3)

    def mat(self, color, kind="paint", glow=0.0, wear=None, tag=""): return super().mat(color if glow or kind in ("eye", "leaf") else self.calm(color), kind, glow, wear, tag)
    def spot(self, m, c, *a, **k): super().spot(m, c if "-eye" in m else self.calm(c), *a, **k)
    def grad(self, m, c, *a, **k): super().grad(m, self.calm(c), *a, **k)
    def dots(self, m, c, *a, **k): super().dots(m, self.calm(c), *a, **k)
    def blot(self, m, c, *a, **k): super().blot(m, self.calm(c), *a, **k)
    def bars(self, m, c, *a, **k): super().bars(m, self.calm(c), *a, **k)
    def hair(self, m, a, b, *r, **k): super().hair(m, self.calm(a), self.calm(b), *r, **k)

    # ---- the budget: thin things get few sides, and what is still too much is melted off evenly before the parts are joined
    most, fine = 10500, ()   # fine = materials that keep their shape

    def words(self, *a, **k): o = super().words(*a, **k); o["keep"] = 1; return o

    def soft(self, *parts): self.fine = self.fine + tuple(parts)

    def tube(self, mat, bone, pts, rad, seg=8, flat=1.0):
        r = max(rad) if isinstance(rad, (list, tuple)) else rad; k = r / self.h; return super().tube(mat, bone, pts, rad, min(seg, 3 if k < 0.0035 else 4 if k < 0.008 else 5 if k < 0.015 else 6 if k < 0.024 else 99), flat)

    def ring(self, mat, bone, loc, big, r, rot=(0, 0, 0), seg=20, n=6, scale=(1, 1, 1), flat=1.0, wave=None): return super().ring(mat, bone, loc, big, r, rot, seg, min(n, 4 if r / self.h < 0.0125 else 5), scale, flat, wave)

    # an eyeball of one skin: pupil, iris, rim and white are bands of the same ball, so nothing shines through or casts a shadow on itself
    def eye2(self, n, parent, at, r, lid, iris="#38bdf8", yaw=0.0, pitch=0.0, pupil=0.55, size=46, rest=-35, tilt=0.0, white="#ece6da", lash="#2a1a2e", seg=18, low=None):
        p = Vector(at); e = "eye" + n; self.bone(e, at, p + Vector((0, 0, r)), parent); self.bone("lid" + n, at, p + Vector((0, 0, r)), parent); self.yaw[n] = yaw; Q = Euler((R(pitch), 0, R(yaw))).to_matrix(); L = Q @ Vector((0, -1, 0)); X, Z = Q @ Vector((1, 0, 0)), Q @ Vector((0, 0, 1))
        im = self.mat(iris, "eye", tag=n + "i"); self.spot(im, shade(iris, 2.4), p + L * r - Z * r * 0.45, r * 0.8, 0.8); self.spot(im, shade(iris, 0.45), p + L * r + Z * r * 0.75, r * 0.6, 0.7, 0.7)
        for m, B in ((self.mat("#0b0a12", "eye"), (0, size * pupil * 0.6, size * pupil)), (im, (size * pupil, size * (pupil + 1) / 2, size)), (self.mat(shade(iris, 0.3), "eye"), (size, size * 1.13)), (self.mat(self.calm(white), "eye"), (size * 1.13, size * 1.13 + 16, 86, 110, 128))):
            bm = bmesh.new(); V = [[bm.verts.new(p + (L * C(R(b)) + (X * C(k) + Z * S(k)) * S(R(b))) * r) for k in ([2 * PI * i / seg for i in range(seg)] if b else [0])] for b in B]
            for a, b in zip(V, V[1:]):
                for i in range(seg): bm.faces.new([a[0], b[i], b[(i + 1) % seg]] if len(a) == 1 else [a[i], b[i], b[(i + 1) % seg], a[(i + 1) % seg]])
            bm.normal_update(); bm.faces.ensure_lookup_table(); q = bm.faces[0]
            if q.normal.dot(q.calc_center_median() - p) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
            o = self._new(bm, m, e); o.data.normals_split_custom_set_from_vertices([(v.co - p).normalized() for v in o.data.vertices])
        g = self.mat("#ffffff", "glow", 0.75)
        self.ball(g, e, p + (L * 0.86 + Z * 0.42 - X * 0.3).normalized() * r * 0.9, r * 0.17, seg=8, rings=6); self.ball(g, e, p + (L * 0.9 - Z * 0.32 + X * 0.26).normalized() * r * 0.97, r * 0.08, seg=6, rings=4)
        away = p + self.FAR; self.ball(lid, "lid" + n, away, r * 1.09, (rest, tilt, yaw), seg=seg, rings=12, cut=0.0)
        m = self._m(away, (rest, tilt, yaw)); self.tube(self.mat(lash, "eye"), "lid" + n, [m @ Vector((C(a) * r * 1.1, S(a) * r * 1.1, 0)) for a in [-PI + PI * i / 14 for i in range(15)]], lerps([r * 0.03, r * 0.085, r * 0.03], 15), 5)
        if low: self.ball(low, parent, at, r * 1.085, (180 - 28, 0, yaw), seg=seg, rings=12, cut=0.56)

    def _join(self):
        T = [(o, sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in self.parts]; tot = sum(n for _, n in T); keep = lambda o, n: n < self.small or o.get("keep") or any(q in o.data.materials[0].name for q in ("-eye", "china", "leaf") + tuple(self.fine))
        can = sum(n for o, n in T if not keep(o, n)); want = self.most / 0.95; k = max(0.24, 1 - max(0, tot - want) / max(can, 1)); print("SLIM", self.name, tot, "->", round(want), "ratio", round(k, 2))
        if k < 0.99:
            for i, (o, n) in enumerate(T):
                if keep(o, n): continue
                o.modifiers.new("c", "DECIMATE").ratio = k; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
        return super()._join()

    def _unwrap(self, o):   # islands that fold over themselves (curls, hoses) are taken apart, or one place shows the paint of another
        super()._unwrap(o); bpy.context.view_layer.objects.active = o; CA.Crit._unwrap(self)

    _folds = CA.Crit._folds
    small, room = 90, 4.5   # parts with fewer triangles are left alone; how much deeper than usual a face must be hidden to go

    def _bury(self, o):   # what moves must be hidden deeper before it may go, or a swung arm shows a hole
        h, self.h = self.h, self.h * self.room; o = super()._bury(o); self.h = h; return o

    # ---- laying things on a surface: o = a finished part, c = (x, y) an upright axis, places are (degrees round, height);
    #      or c = (x, y, z) a centre, places are (degrees round, degrees up). 0 degrees = the front
    def tree(self, o):
        k = (o.name, len(o.data.vertices))
        if k not in self._bvh: bm = bmesh.new(); bm.from_mesh(o.data); self._bvh[k] = BVHTree.FromBMesh(bm); bm.free()
        return self._bvh[k]

    def hit(self, o, c, a, e, lift=0.0):
        a = R(a)
        if len(c) == 2: d = Vector((S(a), -C(a), 0)); p = Vector((c[0], c[1], e))
        else: e = R(e); d = Vector((S(a) * C(e), -C(a) * C(e), S(e))); p = Vector(c)
        q, n, _, _ = self.tree(o).ray_cast(p + d * 4, -d)
        if q is None: raise ValueError(f"{self.name}: nothing at {math.degrees(a):.0f}, {e}")
        if n.dot(d) < 0: n = -n
        return q + n * lift, n

    def strap(self, mat, bone, o, c, path, w, h=0.012, n=9, wide=None):
        """a strap (or a patch) lying on a part along a path of places; w = half its width (one, or a list along it), h = how high it stands"""
        A = spline([(a, e, 0) for a, e in path], n); P = [self.hit(o, c, a, e) for a, e, _ in A]; T = self.tree(o); rows = []; W = lerps(w, n) if isinstance(w, list) else [w] * n; m = wide or 2
        for i, (p, nn) in enumerate(P):
            t = (P[min(i + 1, n - 1)][0] - P[max(i - 1, 0)][0]).normalized(); s = nn.cross(t).normalized(); row = []
            for k in range(m + 1):
                q = p + s * W[i] * (2 * k / m - 1); hh, hn, _, _ = T.ray_cast(q + nn * 0.12, -nn, 0.3)
                if hh is None: hh, hn = q, nn
                row.append((hh, nn))
            row = [row[0][0] - nn * 0.006 - s * h * 0.4] + [x + y * h for x, y in row] + [row[-1][0] - nn * 0.006 + s * h * 0.4]; rows.append(row)
        for i, j in ((0, 1), (-1, -2)): rows[i] = rows[i]
        a = [x - P[0][1] * (h + 0.006) for x in rows[0]]; b = [x - P[-1][1] * (h + 0.006) for x in rows[-1]]; rows = [a] + rows + [b]
        bm = bmesh.new(); V = [[bm.verts.new(x) for x in r_] for r_ in rows]
        for u, v in zip(V, V[1:]):
            for i in range(len(u) - 1): bm.faces.new([u[i], v[i], v[i + 1], u[i + 1]])
        bm.normal_update(); mid = len(rows) // 2 * (len(rows[0]) - 1) + m // 2; bm.faces.ensure_lookup_table()
        if bm.faces[mid].normal.dot(P[min(len(P) - 1, len(rows) // 2 - 1)][1]) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        return self._new(bm, mat, bone)

    def seam(self, mat, bone, o, c, path, r=0.008, n=10, seg=5, lift=0.0): return self.tube(mat, bone, [self.hit(o, c, a, e, lift)[0] for a, e, _ in spline([(a, e, 0) for a, e in path], n)], r, seg)

    def stitches(self, mat, bone, o, c, path, n=6, L=0.018, r=0.005):   # short threads across a path
        P = [self.hit(o, c, a, e, 0.004) for a, e, _ in spline([(a, e, 0) for a, e in path], n)]
        for i, (p, nn) in enumerate(P): t = (P[min(i + 1, n - 1)][0] - P[max(i - 1, 0)][0]).normalized(); s = nn.cross(t); self.tube(mat, bone, [p - s * L, p + nn * r, p + s * L], r, 4)

    def stud(self, mat, bone, o, c, a, e, size, lift=0.0, seg=8, turn=0):   # a ball pressed on a surface; size = (across, up, out)
        p, n = self.hit(o, c, a, e, lift); q = n.to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(R(turn), 3, "Z"); return self.ball(mat, bone, p, size, tuple(math.degrees(x) for x in q.to_euler()), seg)

    def leaf(self, mat, bone, p, n, turn, k, pts=((0, -0.5), (0.5, -0.35), (0.28, 0.05), (0.42, 0.42), (0.12, 0.36), (0, 1.0), (-0.12, 0.36), (-0.42, 0.42), (-0.28, 0.05), (-0.5, -0.35))):
        q = n.to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(R(turn), 3, "Z"); bm = bmesh.new(); m = bm.verts.new(p + q @ Vector((0, 0, 0.3 * k))); V = [bm.verts.new(p + q @ Vector((x * k, y * k, 0.02 * k))) for x, y in pts]
        for i in range(len(V)): bm.faces.new([m, V[i], V[(i + 1) % len(V)]])
        return self._new(bm, mat, bone)

    def M(self, loc, rot=(0, 0, 0)): return self._m(loc, rot)

    def grip(self, mat, bone, M, r, s, k=1.0, fingers=4, tris=420, back=0.0):
        """a hand round a rod: M = the rod's own axes (z along it) at the middle of the hand; s = side; the back of the hand looks to local +y"""
        P = lambda a, z, q: M @ Vector((S(a) * q * s, C(a) * q, z)); w = 0.052 * k; o = [self.ball(mat, bone, P(0.2, 0, r + 0.03 * k), (0.075 * k, 0.06 * k, 0.1 * k), seg=10)]
        for i in range(fingers): z = (i - (fingers - 1) / 2) * w; o.append(self.tube(mat, bone, [P(a, z, r + 0.02 * k) for a in (0.5, 1.3, 2.1, 2.9, 3.6)], [0.03 * k, 0.033 * k, 0.032 * k, 0.03 * k, 0.022 * k], 7))
        o.append(self.tube(mat, bone, [P(a, z * k, r + 0.022 * k) for a, z in ((-0.4, 0.05), (-1.2, 0.055), (-2.0, 0.05), (-2.6, 0.035))], [0.036 * k, 0.037 * k, 0.034 * k, 0.026 * k], 7))
        return self.fuse(mat, bone, o, 0.0135 * k, 2, tris)

    away = {}

    def _rig(self, o):   # parents before children, whatever order they were written in
        out = {}
        def put(n):
            if n in out: return
            if self.bones[n][2]: put(self.bones[n][2])
            out[n] = self.bones[n]
        for n in self.bones: put(n)
        G = {g.index: self.away[g.name] for g in o.vertex_groups if g.name in self.away}   # what was baked aside comes home
        for v in o.data.vertices:
            if v.groups and v.groups[0].group in G: v.co.x -= G[v.groups[0].group]
        self.bones = out; return super()._rig(o)

    def _export(self, o, rig, *rest):   # feet on the ground: every clip is measured and lifted (or let down) at the root
        root = next(iter(self.bones)); bpy.context.scene.render.engine = "BLENDER_WORKBENCH"
        for name, (secs, fn) in list(self.clips.items()):
            n = max(6, round(secs * K.FPS)); low = []
            for i in range(n + 1):
                self.pose(rig, name, i / n); bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); v = np.empty(len(e.data.vertices) * 3, np.float32); e.data.vertices.foreach_get("co", v); low.append(float(v[2::3].min()))
            off = [-z if name in ("Idle", "Walk") else max(0, -z) for z in low]; print("GROUND", name, round(min(low), 2), round(max(low), 2))

            def held(t, fn=fn, off=off, n=n):
                d = fn(t); r = dict(d.get(root, {})); q = t * n; i = min(n - 1, int(q)); l = r.get("l", (0, 0, 0)); r["l"] = (l[0], l[1], l[2] + off[i] + (off[i + 1] - off[i]) * (q - i)); d[root] = r; return d
            self.clips[name] = (secs, held)
        super()._export(o, rig, *rest)

    # the pictures: whole from four sides, in action, and the face close by. (turn, up, clip, time, zoom, look at)
    VIEWS = ((-26, 10, "Idle", 0.02, 1, None), (28, 12, "Walk", 0.25, 1, None), (90, 8, "Idle", 0.3, 1, None), (180, 12, "Run", 0.4, 1, None), (-20, 6, "Punch", 0.45, 1, None), (25, 14, "Punch", 0.64, 1, None), (-18, 4, "Idle", 0.02, 0.45, "face"), (150, 22, "Idle", 0.02, 0.6, "face"))
    face = 0.72

    def _shots(self, o, rig, folder):
        V = self.VIEWS; sc = bpy.context.scene; X = 480; sc.view_settings.view_transform = "Standard"; h = self.h; os.makedirs(folder, exist_ok=True)
        w = sc.world; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.36, 0.42, 0.52, 1); bg.inputs[1].default_value = 0.85
        for loc, e, s, c in (((-2, -3, 3.4), 190, 1.2, (1, 0.93, 0.82)), ((2.6, 1.6, 2.4), 140, 0.8, (0.6, 0.8, 1)), ((2.5, -2.5, 1.2), 50, 2, (1, 0.8, 0.9))):
            l = bpy.data.lights.new("l", "AREA"); l.energy = e * h * h / 3; l.size = s * h; l.color = c; lo = bpy.data.objects.new("l", l); lo.location = Vector(loc) * h * 0.6; lo.rotation_euler = (Vector((0, 0, h * 0.45)) - lo.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(lo)
        me = bpy.data.meshes.new("g"); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); sc.collection.objects.link(bpy.data.objects.new("g", me))
        gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.2, 0.22, 1); me.materials.append(gm)
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
        sc.render.resolution_x = sc.render.resolution_y = X; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.image_settings.file_format = "PNG"
        xs = [v.co for v in o.data.vertices]; wd = max(max(abs(v.x) for v in xs), max(abs(v.y) for v in xs)); D = max(h, wd * 1.7) * 1.85; cols = 4; rows = (len(V) + 3) // 4; big = np.zeros((X * rows, X * cols, 4), np.float32)
        for i, (a, el, clip, t, z, at) in enumerate(V):
            self.pose(rig, clip, t); c = Vector((0, -h * 0.08 if at else 0, h * (self.face if at else 0.5))); cam.location = c + Vector((S(R(a)) * C(R(el)), -C(R(a)) * C(R(el)), S(R(el)))) * D * z
            cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler(); fp = os.path.join(folder, f"_{self.name}.png"); sc.render.filepath = fp; bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(fp, check_existing=False); px = np.empty(X * X * 4, np.float32); im.pixels.foreach_get(px); r_ = rows - 1 - i // cols; big[X * r_:X * (r_ + 1), X * (i % cols):X * (i % cols + 1)] = px.reshape(X, X, 4); bpy.data.images.remove(im)
        im = bpy.data.images.new("sheet", X * cols, X * rows); im.pixels.foreach_set(big.ravel()); im.filepath_raw = os.path.join(folder, self.name + ".png"); im.file_format = "PNG"; im.save(); os.remove(fp)


def basics(f, root, idle, walk, run, atk, hit=None, wt=0.93, rt=0.6, it=5.0, fall=1.0):
    """the six clips. They all go down the same way: over backwards, a last bounce, flat"""
    f.clip("Idle", it, idle); f.clip("Walk", wt, walk); f.clip("Run", rt, run); f.clip("Punch", 0.93, atk)

    def h(t):
        k = FLINCH(t); d = {root: {"r": (-15 * k, 0, 8 * k), "s": (1 + 0.08 * k, 1 + 0.08 * k, 1 - 0.13 * k)}}; return add(d, hit(t, k), f.look(max(0, k))) if hit else add(d, f.look(max(0, k)))

    def die(t):
        k = curve(t, (0, 0), (0.2, 0.12), (0.62, 1), (0.74, 0.9), (0.86, 1), (1, 1)) * fall; return add({root: {"r": (-84 * k, 0, 18 * k), "l": (0, 0.2 * k, -f.h * 0.1 * k), "s": 1 - 0.1 * k}}, hit(t, k) if hit else {}, f.look(min(1, 1.3 * k)))
    f.clip("HitReact", 0.53, h); f.clip("Death", 0.93, die)


def strides(t, a, L, bend=1.3):   # two legs with knees
    d = {}
    for n, p in (("L", 0), ("R", 0.5)): k = max(0, cos(t, 1, p)); d["leg" + n] = {"r": (a * sin(t, 1, p) - 14 * k, 0, 0), "l": (0, 0, L * k)}; d["shin" + n] = {"r": (a * bend * k + 4, 0, 0)}
    return d


# ============================================================================================================ the five
def ninja():
    """Trash bandit: moves like the wind, sounds like a cutlery drawer. The outfit is a dressing gown."""
    f = Fig("ninja", 1.75); f.face = 0.7
    f.bone("root", (0, 0.03, 0.46), (0, 0.03, 0.85)); f.bone("chest", (0, 0.03, 0.8), (0, 0.0, 1.0), "root"); f.bone("head", (0, 0.0, 1.0), (0, -0.05, 1.45), "chest"); f.bone("jaw", (0, -0.22, 1.08), (0, -0.4, 1.02), "head"); f.bone("band", (0.1, 0.27, 1.36), (0.2, 0.5, 1.2), "head"); f.bone("brolly", (0, 0.27, 0.9), (0, 0.3, 1.3), "chest")
    f.bone("tail1", (0, 0.24, 0.52), (-0.1, 0.5, 0.4), "root"); f.bone("tail2", (-0.13, 0.52, 0.4), (-0.24, 0.74, 0.62), "tail1"); f.bone("tail3", (-0.25, 0.76, 0.66), (-0.27, 0.8, 1.05), "tail2")
    B = lambda m, b, *a: f.ball(m, b, *a)
    fur = f.mat("#8d8f99", "coat", tag="h"); f.hair(fur, "#5a5c68", "#c6c8ce", (5, 2, 4), 24, 0.55)
    f.spot(fur, "#f4eee0", (0, -0.4, 1.1), (0.24, 0.2, 0.15), 0.35); f.spot(fur, "#f4eee0", (0, -0.27, 1.32), (0.33, 0.2, 0.085), 0.4)
    for s, _ in SIDES: f.spot(fur, "#26232e", (s * 0.15, -0.28, 1.225), (0.145, 0.16, 0.1), 0.25, 1, 0.1, 14); f.spot(fur, "#26232e", (s * 0.29, -0.15, 1.15), (0.13, 0.16, 0.1), 0.4, 1, 0.1, 14); f.spot(fur, "#f4eee0", (s * 0.36, -0.1, 1.04), (0.12, 0.16, 0.075), 0.5)
    f.spot(fur, "#4b4a57", (0, -0.36, 1.27), (0.045, 0.2, 0.16), 0.6)
    f.soft(fur); head = f.fuse(fur, "head", [B(fur, "head", (0, -0.02, 1.24), (0.345, 0.3, 0.275)), B(fur, "head", (-0.23, -0.09, 1.13), (0.17, 0.17, 0.14)), B(fur, "head", (0.23, -0.09, 1.13), (0.17, 0.17, 0.14)), B(fur, "head", (0, -0.31, 1.15), (0.15, 0.16, 0.105)), B(fur, "head", (0, -0.42, 1.14), (0.085, 0.1, 0.075))]
                  + [f.tuft(fur, "head", (s * 0.3, -0.12, z), (s * (0.47 - 0.03 * i), -0.06, z - 0.05 - 0.03 * i), 0.06, 0.6) for s in (-1, 1) for i, z in enumerate((1.17, 1.1, 1.03))], 0.02, 3, 1150)
    f.fuse(fur, "jaw", [B(fur, "jaw", (0, -0.31, 1.045), (0.115, 0.14, 0.05)), B(fur, "jaw", (0, -0.39, 1.045), (0.065, 0.06, 0.04))], 0.018, 3, 130)
    blk, dk = f.mat("#1b1920", "wet"), f.mat("#3a1420", "wet"); f.ball(blk, "head", (0, -0.515, 1.185), (0.052, 0.036, 0.038), seg=12); f.ball(dk, "jaw", (0, -0.36, 1.075), (0.09, 0.1, 0.03), seg=10); f.ball(f.mat("#f0708a", "food"), "jaw", (0.03, -0.455, 1.06), (0.035, 0.05, 0.014), (18, 0, 8), 8)
    c = (0, -0.05, 1.2)
    for s, n in SIDES:
        f.eye2(n, "head", (s * 0.14, -0.27, 1.235), 0.092, f.mat("#3b3746", "coat"), "#e8a81c", s * 10, -2, 0.5, 52, -44, s * 13, white="#f6f0e2", low=f.mat("#2c2934", "coat"))
        f.box(f.mat("#fffaf0", "china"), "head", (s * 0.03, -0.475, 1.075), (0.02, 0.016, 0.042), (0, s * 6, 0), 0.006)
        for i in range(3): f.tube(f.mat("#efeae0", "plastic"), "head", spline([f.hit(head, c, s * (16 + 3 * i), -13 + 4 * i)[0], (s * 0.27, -0.46, 1.1 + 0.05 * i), (s * 0.41, -0.37, 1.03 + 0.09 * i)], 6), [0.006, 0.0058, 0.005, 0.004, 0.003, 0.001], 4)
        e = "ear" + n; f.bone(e, (s * 0.22, 0.0, 1.44), (s * 0.29, 0, 1.6), "head"); f.fuse(fur, e, [B(fur, e, (s * 0.235, 0.0, 1.49), (0.105, 0.055, 0.115), (0, s * 28, 0)), B(fur, e, (s * 0.27, 0.0, 1.55), (0.07, 0.045, 0.08), (0, s * 28, 0))], 0.018, 2, 170)
        f.ball(f.mat("#3a2a34", "coat"), e, (s * 0.243, -0.035, 1.5), (0.068, 0.035, 0.08), (0, s * 28, 0), 10); f.tuft(f.mat("#e9e4d8", "coat"), e, (s * 0.2, -0.06, 1.45), (s * 0.25, -0.08, 1.54), 0.028)
    # the outfit: an old dressing gown, a hood cut from a sweater, caution tape for a belt
    gi = f.mat("#2b3566", "gcloth", tag="g"); trim = f.mat("#c9303a", "gcloth", tag="t"); hood = f.mat("#232b55", "gcloth", tag="o"); wht = f.mat("#f2ead8", "gcloth"); thr = f.mat("#ffd76a", "cloth")
    f.blot(gi, "#3d4d8c", 4, 0.52, 0.2, 0.6); f.blot(gi, "#1f2750", 6, 0.58, 0.12, 0.7); f.bars(hood, "#3a4a86", (0, 0, 13), 0.55, 0.3, 0.6, 0.05)
    f.ball(hood, "head", (0, 0.015, 1.25), (0.376, 0.326, 0.3), (-42, 0, 0), 24, 14, cut=-0.32)
    m = f.M((0, 0.015, 1.25), (-42, 0, 0)); f.tube(hood, "head", [m @ Vector((C(a) * 0.36, S(a) * 0.312, -0.32 * 0.3)) for a in [2 * PI * i / 26 for i in range(27)]], 0.022, 6)
    f.ring(trim, "head", (0, -0.0, 1.395), 0.329, 0.013, (-9, 0, 0), 26, 6, (1.0, 0.88, 1), 3.0)
    cap = f.mat("#e8edf2", "chrome"); f.lathe(cap, "head", [(0.0, 0.03), (0.045, 0.03), (0.06, 0.02), (0.068, 0.0)], (0, -0.283, 1.43), (80, 0, 0), 14)
    for i in range(14): a = 2 * PI * i / 14; f.ball(cap, "head", (0.066 * C(a), -0.285 + 0.01 * S(a), 1.432 + 0.066 * S(a)), 0.011, seg=5, rings=4)
    f.lathe(f.mat("#1c9c52", "paint"), "head", [(0.04, 0), (0.038, 0.005), (0, 0.006)], (0, -0.313, 1.435), (80, 0, 0), 12); f.ball(trim, "band", (0.06, 0.29, 1.36), (0.045, 0.035, 0.04), seg=8)
    for q in (((0.07, 0.3, 1.35), (0.17, 0.42, 1.3), (0.24, 0.52, 1.18), (0.36, 0.6, 1.14)), ((0.06, 0.3, 1.34), (0.08, 0.4, 1.22), (0.17, 0.46, 1.08), (0.16, 0.54, 0.96))): f.curl(trim, "band", q, [0.022, 0.036, 0.04, 0.035], 8, 6, 0.28)
    gown = f.fuse(gi, ["root", "chest"], [B(gi, "root", (0, 0.02, 0.62), (0.3, 0.265, 0.24)), B(gi, "chest", (0, 0.02, 0.88), (0.255, 0.22, 0.18)), B(gi, "root", (0, -0.07, 0.66), (0.25, 0.23, 0.2)), B(gi, "chest", (-0.2, 0.02, 0.92), (0.12, 0.13, 0.1)), B(gi, "chest", (0.2, 0.02, 0.92), (0.12, 0.13, 0.1))], 0.028, 5, 640)
    f.lathe(gi, "root", [(0.27, 0.12), (0.31, 0.02), (0.345, -0.11), (0.36, -0.17), (0.335, -0.17), (0.28, -0.02)], (0, 0.0, 0.57), (0, 0, 0), 26, (1, 0.9, 1))
    f.ring(trim, "root", (0, 0, 0.405), 0.352, 0.017, (0, 0, 0), 26, 6, (1, 0.9, 1))
    ax = (0, 0.02)
    f.strap(f.mat("#eee4cf", "coat"), "chest", gown, ax, [(-16, 0.985), (-4, 0.9), (2, 0.82)], [0.13, 0.08, 0.02], 0.004, 6, 4)   # a bit of chest
    f.strap(trim, ["root", "chest"], gown, ax, [(44, 1.0), (22, 0.9), (0, 0.78), (-18, 0.66)], 0.04, 0.018, 9); f.strap(trim, ["root", "chest"], gown, ax, [(-46, 1.0), (-26, 0.9), (-5, 0.8)], 0.04, 0.014, 7)
    pat = f.mat("#e2843a", "gcloth", tag="p"); f.dots(pat, "#fff0d0", 34, 0.3, 0.9); f.strap(pat, "root", gown, ax, [(36, 0.74), (36, 0.6)], 0.075, 0.008, 4, 3); f.stitches(thr, "root", gown, ax, [(22, 0.75), (21, 0.6)], 5); f.stitches(thr, "root", gown, ax, [(51, 0.75), (52, 0.6)], 5)
    p2 = f.mat("#6aa37a", "gcloth"); f.strap(p2, "chest", gown, ax, [(-150, 0.86), (-150, 0.74)], 0.07, 0.008, 4, 3); f.stitches(thr, "chest", gown, ax, [(-133, 0.86), (-133, 0.73)], 5)
    tape = f.mat("#ffc914", "plastic", tag="b"); f.bars(tape, "#1d1b20", (6.5, 3, 6.5), 0.0, 0.08, 1, 0.0)
    f.soft(tape); f.ring(tape, "root", (0, 0.0, 0.655), 0.312, 0.012, (3, 0, 0), 28, 6, (1, 0.93, 1), 3.8); f.ring(tape, "root", (0, 0.0, 0.628), 0.316, 0.01, (-4, 2, 0), 28, 6, (1, 0.93, 1), 3.2)
    f.ball(tape, "root", (-0.1, -0.305, 0.64), (0.05, 0.035, 0.045), seg=10); f.bone("belt", (-0.1, -0.31, 0.63), (-0.12, -0.34, 0.4), "root")
    for q in (((-0.1, -0.32, 0.63), (-0.15, -0.36, 0.52), (-0.13, -0.38, 0.4), (-0.17, -0.39, 0.3)), ((-0.09, -0.32, 0.63), (-0.05, -0.37, 0.54), (-0.06, -0.38, 0.44), (-0.02, -0.39, 0.38))): f.curl(tape, "belt", q, [0.024, 0.034, 0.034, 0.032], 8, 6, 0.22)
    # cutlery, for emergencies
    st = f.mat("#cfd7e0", "chrome"); m = f.M((0.24, -0.225, 0.68), (12, 16, 44)); P = lambda x, z: m @ Vector((x, 0, z)); f.tube(st, "root", [P(0, -0.14), P(0, 0.0), P(0, 0.1)], [0.014, 0.01, 0.014], 6); f.ball(st, "root", P(0, 0.13), (0.032, 0.012, 0.04), (12, 16, 44), 10)
    for k in (-1.5, -0.5, 0.5, 1.5): f.tube(st, "root", [P(k * 0.014, 0.14), P(k * 0.018, 0.2), P(k * 0.017, 0.255)], [0.008, 0.007, 0.004], 5)
    # umbrellas for swords
    wood = f.mat("#8a4b22", "wood"); f.soft(wood, hood, trim); steel = f.mat("#b9c2cc", "metal")
    for s, base, spot in ((-1, "#d6303c", "#ffe9d8"), (1, "#1f9d8c", "#ffd23f")):
        um = f.mat(base, "gcloth", tag="u"); f.dots(um, spot, 15, 0.27, 0.95, 0.04); rot = (6, s * 34, 0); m = f.M((s * 0.02, 0.315 + 0.045 * s, 0.98), rot); P = lambda x, y, z: tuple(m @ Vector((x, y, z)))
        f.lathe(um, "brolly", [(0.0, -0.6), (0.02, -0.58), (0.04, -0.46), (0.062, -0.25), (0.07, 0.0), (0.075, 0.16), (0.05, 0.2), (0.022, 0.22)], P(0, 0, 0), rot, 12)
        for i in range(6): a = i * PI / 3; f.curl(um, "brolly", [P(C(a) * 0.02, S(a) * 0.02, -0.56), P(C(a + 0.5) * 0.058, S(a + 0.5) * 0.058, -0.25), P(C(a + 1) * 0.07, S(a + 1) * 0.07, 0.02), P(C(a + 1.4) * 0.082, S(a + 1.4) * 0.082, 0.185)], [0.007, 0.014, 0.018, 0.012], 7, 5)
        f.ring(trim if s > 0 else wht, "brolly", P(0, 0, 0.03), 0.084, 0.009, rot, 14, 5, flat=2.4); f.tube(steel, "brolly", [P(0, 0, 0.18), P(0, 0, 0.3), P(0, 0, 0.36)], 0.013, 6); f.tube(steel, "brolly", [P(0, 0, -0.58), P(0, 0, -0.62), P(0, 0, -0.68)], [0.013, 0.012, 0.006], 6)
        f.curl(wood, "brolly", [P(0, 0, 0.34), P(0, 0, 0.5), P(s * 0.02, 0, 0.58), P(s * 0.075, 0, 0.61), P(s * 0.125, 0, 0.575), P(s * 0.13, 0, 0.52)], [0.022, 0.024, 0.024, 0.024, 0.023, 0.02], 13, 8)
    f.strap(wood, "chest", gown, ax, [(-40, 0.99), (-10, 0.87), (24, 0.75), (58, 0.7)], 0.02, 0.026, 11); f.stud(st, "chest", gown, ax, 2, 0.825, (0.032, 0.028, 0.012), 0.03, 10)
    # arms, legs: tape, toilet paper, two different socks
    duct, tp = f.mat("#aab2bd", "metal"), f.mat("#f3eee4", "paper"); paw = f.mat("#2b2831", "coat", tag="w"); f.hair(paw, "#17151b", "#4a4653", (5, 3, 4), 24, 0.5); pad = f.mat("#6b4a55", "skin"); claw = f.mat("#ece3d0", "china")
    for s, n in SIDES:
        a, b = "arm" + n, "fore" + n; f.bone(a, (s * 0.26, 0.02, 0.93), (s * 0.42, -0.02, 0.74), "chest"); f.bone(b, (s * 0.42, -0.02, 0.73), (s * 0.45, -0.28, 0.66), a)
        f.curl(gi, ["chest", a], [(s * 0.2, 0.02, 0.95), (s * 0.32, 0.02, 0.88), (s * 0.41, -0.01, 0.77), (s * 0.43, -0.04, 0.72)], [0.1, 0.115, 0.115, 0.135], 9, 14); f.ring(trim, a, (s * 0.427, -0.045, 0.725), 0.125, 0.018, (30, s * -22, 0), 16, 6)
        f.curl(fur, b, [(s * 0.41, 0.0, 0.76), (s * 0.44, -0.1, 0.69), (s * 0.45, -0.22, 0.66)], [0.075, 0.07, 0.062], 6, 10)
        for k in range(4): f.ring(duct if s > 0 else tp, b, (s * (0.437 + 0.004 * k), -0.115 - 0.036 * k, 0.69 - 0.009 * k), 0.069, 0.014, (80, 0, s * (6 + 10 * (-1) ** k)), 14, 5, flat=1.6)
        if s < 0: f.curl(tp, b, [(s * 0.46, -0.2, 0.61), (s * 0.48, -0.19, 0.53), (s * 0.46, -0.21, 0.46)], [0.03, 0.034, 0.03], 6, 6, 0.15)
        l, k = "leg" + n, "shin" + n; f.bone(l, (s * 0.15, 0.02, 0.44), (s * 0.17, -0.02, 0.26), "root"); f.bone(k, (s * 0.17, -0.02, 0.25), (s * 0.18, 0.02, 0.06), l)
        f.curl(gi, [l, k], [(s * 0.14, 0.02, 0.5), (s * 0.165, -0.01, 0.36), (s * 0.175, 0.0, 0.22)], [0.13, 0.125, 0.12], 7, 14)
        sock = f.mat("#e94b7a" if s < 0 else "#46b36a", "gcloth", tag="s"); f.bars(sock, "#fff2dc", (0, 0, 17), 0.35, 0.12, 1, 0.0); f.curl(sock, k, [(s * 0.175, 0.0, 0.24), (s * 0.178, 0.01, 0.15), (s * 0.18, 0.0, 0.07)], [0.09, 0.083, 0.085], 5, 12); f.ring(sock, k, (s * 0.175, 0, 0.225), 0.092, 0.018, (0, 0, 0), 16, 6)
        f.fuse(paw, k, [B(paw, k, (s * 0.185, -0.04, 0.075), (0.095, 0.15, 0.065))] + [B(paw, k, (s * 0.185 + (i - 1) * 0.062, -0.185 + 0.02 * abs(i - 1), 0.06), (0.038, 0.06, 0.042)) for i in range(3)], 0.016, 2, 260)
        for i in range(3): f.tube(claw, k, [(s * 0.185 + (i - 1) * 0.064, -0.235 + 0.02 * abs(i - 1), 0.062), (s * 0.185 + (i - 1) * 0.068, -0.27 + 0.02 * abs(i - 1), 0.045), (s * 0.185 + (i - 1) * 0.07, -0.285 + 0.02 * abs(i - 1), 0.022)], [0.015, 0.011, 0.002], 5)
        card = f.mat("#c89a62", "paper"); f.box(card, k, (s * 0.185, -0.05, 0.016), (0.23, 0.42, 0.03), (0, 0, s * -4), 0.014, 2); f.ring(f.mat("#efe5cf", "cloth"), k, (s * 0.185, -0.1, 0.096), 0.1, 0.011, (90, 0, 0), 12, 5, (1, 0.75, 1))
    # the free paw: open, itching to take something
    c = Vector((-0.455, -0.31, 0.645)); L_ = [B(paw, "foreL", c, (0.07, 0.075, 0.055))]
    for i in range(4): x = c.x + (i - 1.5) * 0.043; L_.append(f.curl(paw, "foreL", [(x, c.y - 0.03, c.z + 0.01), (x + (i - 1.5) * 0.013, c.y - 0.12, c.z + 0.045), (x + (i - 1.5) * 0.018, c.y - 0.19, c.z + 0.02)], [0.03, 0.027, 0.02], 6, 7)); f.tube(claw, "foreL", [(x + (i - 1.5) * 0.018, c.y - 0.19, c.z + 0.022), (x + (i - 1.5) * 0.02, c.y - 0.222, c.z + 0.002), (x + (i - 1.5) * 0.02, c.y - 0.232, c.z - 0.022)], [0.014, 0.01, 0.002], 5)
    L_.append(f.curl(paw, "foreL", [(c.x + 0.05, c.y, c.z), (c.x + 0.11, c.y - 0.06, c.z + 0.02), (c.x + 0.12, c.y - 0.12, c.z + 0.02)], [0.034, 0.03, 0.02], 5, 7)); f.fuse(paw, "foreL", L_, 0.013, 2, 420)
    # the swag
    f.bone("bag", (0.455, -0.33, 0.62), (0.47, -0.36, 0.2), "foreR"); jute = f.mat("#c9a56a", "gcloth", tag="j"); f.blot(jute, "#a07c42", 5, 0.54, 0.15, 0.7); f.grad(jute, "#7d6035", (0, 0, 0.3), (0, 0, 0.05), 0.7, 0.3); rope = f.mat("#eadbb4", "cloth"); g = (0.47, -0.36)
    f.grip(paw, "foreR", f.M((0.455, -0.325, 0.645), (90, 0, 90)), 0.03, 1, 0.92, 4, 400)
    sack = f.fuse(jute, "bag", [B(jute, "bag", (0.47, -0.36, 0.25), (0.215, 0.195, 0.18)), B(jute, "bag", (0.46, -0.35, 0.4), (0.15, 0.14, 0.12)), B(jute, "bag", (0.56, -0.42, 0.24), (0.14, 0.13, 0.13)), B(jute, "bag", (0.38, -0.28, 0.2), (0.14, 0.13, 0.12)), B(jute, "bag", (0.465, -0.345, 0.52), (0.055, 0.055, 0.1)), f.lathe(jute, "bag", [(0.04, 0), (0.075, 0.05), (0.1, 0.09), (0.0, 0.07)], (0.465, -0.345, 0.55), (0, 0, 0), 12)], 0.021, 3, 820, 0.018, 11)
    f.ring(rope, "bag", (0.465, -0.345, 0.53), 0.055, 0.016, (6, 4, 0), 12, 6); f.ring(rope, "bag", (0.465, -0.345, 0.555), 0.056, 0.015, (-6, 6, 0), 12, 6); f.curl(rope, "bag", [(0.42, -0.38, 0.54), (0.39, -0.45, 0.48), (0.41, -0.47, 0.4), (0.38, -0.49, 0.36)], 0.012, 7, 5); f.curl(rope, "bag", [(0.455, -0.33, 0.72), (0.45, -0.33, 0.64), (0.465, -0.345, 0.55)], 0.022, 5, 7)
    ink = f.mat("#33261c", "gcloth"); _words(f, ink, "bag", sack, g, "SWAG", -4, 0.25, 0.112)
    f.strap(pat, "bag", sack, g, [(62, 0.32), (64, 0.2)], 0.055, 0.007, 4, 3); f.stitches(thr, "bag", sack, g, [(45, 0.32), (46, 0.2)], 4)
    # a fishbone that would not go in
    bone_ = f.mat("#f6efdc", "china"); f.curl(bone_, "bag", [(0.5, -0.29, 0.5), (0.58, -0.25, 0.6), (0.64, -0.22, 0.7)], [0.012, 0.011, 0.01], 5, 5); f.ball(bone_, "bag", (0.665, -0.212, 0.74), (0.05, 0.022, 0.055), (0, 35, 20), 9); f.ball(blk, "bag", (0.668, -0.238, 0.752), 0.011, seg=6)
    for i in range(3): q = Vector((0.555 + 0.028 * i, -0.265 + 0.012 * i, 0.565 + 0.042 * i)); f.tube(bone_, "bag", [q + Vector((-0.055, 0, 0.03)), q, q + Vector((0.055, 0.0, -0.035))], [0.003, 0.008, 0.003], 4)
    # the tail
    tm = f.mat("#8d8f99", "coat", tag="t"); f.hair(tm, "#63656f", "#c0c2c8", (5, 3, 4), 24, 0.5); T = spline([(0, 0.18, 0.52), (-0.06, 0.38, 0.42), (-0.15, 0.58, 0.42), (-0.25, 0.75, 0.62), (-0.28, 0.8, 0.88), (-0.2, 0.76, 1.1)], 17); tr = lerps([0.075, 0.1, 0.13, 0.145, 0.14, 0.02], 17)
    for i in (5, 8, 11, 14): f.spot(tm, "#26232e", T[i], (0.16, 0.16, 0.16), 0.12, 1, 0.12, 16)
    f.spot(tm, "#26232e", T[16], (0.13,) * 3, 0.2)
    tl = [f.tube(tm, "tail1", T, tr, 13)] + [f.tuft(tm, "tail1", Vector(T[i]) + Vector((C(a) * tr[i] * 0.7, S(a) * tr[i] * 0.5, 0)), Vector(T[i + 2]) + Vector((C(a) * (tr[i] + 0.045), S(a) * (tr[i] + 0.045), 0)), 0.045) for i, a in ((4, 0), (6, 2.5), (7, 5), (9, 1), (10, 3.4), (11, 5.6), (12, 0.4), (13, 2.2), (13, 4.2))]
    f.fuse(tm, ["tail1", "tail2", "tail3"], tl, 0.02, 2, 620)

    tail = lambda t, k, a, up=0: {"tail1": {"r": (up, 0, a * sin(t, k))}, "tail2": {"r": (up * 0.6, 0, a * 1.2 * sin(t, k, -0.12))}, "tail3": {"r": (up * 0.4, a * 0.6 * sin(t, k, -0.2), a * 1.3 * sin(t, k, -0.24))}}
    soft = lambda t, k, a: {"band": {"r": (a * sin(t, k), 0, a * 1.2 * sin(t, k, 0.2))}, "belt": {"r": (a * sin(t, k, 0.3) - a * 0.4, 0, 0)}, "brolly": {"r": (0, a * 0.25 * sin(t, k), 0)}}

    def idle(t):   # breathes, listens, looks over one shoulder, then the other. Nobody saw it
        a, b = hold(t, 0.22, 0.42, 0.05), hold(t, 0.6, 0.82, 0.05); br = sin(t, 3)
        return add({"root": {"l": (0, 0, 0.0), "r": (3, 0, 0)}, "chest": {"s": (1 + 0.012 * br, 1 + 0.02 * br, 1), "r": (3 + 1.5 * br, 0, -7 * a + 7 * b)}, "head": {"r": (-5 + 2 * br, 6 * a - 6 * b, 26 * a - 26 * b)}, "earL": {"r": (0, 0, 22 * hold(t, 0.45, 0.55, 0.01) * sin(t, 16))}, "earR": {"r": (0, 0, 22 * hold(t, 0.1, 0.18, 0.01) * sin(t, 16))}, "armL": {"r": (-14 + 4 * br, 0, 0)}, "foreL": {"r": (-12 + 6 * sin(t, 6), 0, 12 * sin(t, 3, 0.2))}, "armR": {"r": (2 * br, 0, 0)}, "bag": {"r": (4 * sin(t, 3, 0.2), 3 * sin(t, 3), 0)}, "jaw": {"r": (4 + 2 * br, 0, 0)}},
                   tail(t, 2, 13), soft(t, 3, 5), f.look(blinks(t, 0.2, 0.5, 0.58, 0.95), 0, 14 * a - 14 * b))
    walk = lambda t: add({"root": {"l": (0, 0, 0.02 * abs(sin(t))), "r": (9, 4 * sin(t), 0)}, "chest": {"r": (4, 0, 9 * sin(t))}, "head": {"r": (-12, -3 * sin(t), -8 * sin(t))}, "armL": {"r": (26 * sin(t), 0, 0)}, "foreL": {"r": (-20, 0, 0)}, "armR": {"r": (-14 * sin(t) - 6, 0, 0)}, "bag": {"r": (14 * sin(t, 1, 0.3), 6 * sin(t, 2), 0)}, "jaw": {"r": (4, 0, 0)}}, strides(t, 34, 0.03), tail(t, 1, 18), soft(t, 2, 9), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.09 * abs(sin(t))), "r": (27, 5 * sin(t), 0)}, "chest": {"r": (8, 0, 12 * sin(t))}, "head": {"r": (-31, 0, -9 * sin(t))}, "earL": {"r": (-24, 0, 0)}, "earR": {"r": (-24, 0, 0)}, "armL": {"r": (72 + 10 * sin(t), 0, 0)}, "foreL": {"r": (24, 0, 0)}, "armR": {"r": (58 - 8 * sin(t), 0, 0)}, "bag": {"r": (24 + 14 * sin(t, 2), 8 * sin(t), 0)}, "jaw": {"r": (12, 0, 0)}}, strides(t, 52, 0.05), tail(t, 1, 14, -28), soft(t, 2, 14), {"band": {"r": (-40, 0, 0)}, "belt": {"r": (-20, 0, 0)}}, f.look(0, wide=8))

    def atk(t):   # the bag goes all the way back over the shoulder, and comes down on your head
        k = STRIKE(t); u, d = max(0, k), max(0, -k)
        return add({"root": {"r": (-10 * u + 20 * d, 0, 16 * u - 14 * d), "l": (0, 0.05 * u - 0.12 * d, 0.05 * u)}, "chest": {"r": (-8 * u + 12 * d, 0, 26 * u - 24 * d)}, "head": {"r": (8 * u - 22 * d, 0, -30 * u + 26 * d)}, "armR": {"r": (-150 * u - 62 * d, 0, 16 * u)}, "foreR": {"r": (-22 * u + 6 * d, 0, 0)}, "bag": {"r": (112 * u - 34 * d, 0, 0)}, "armL": {"r": (-52 * u + 34 * d, 0, 0)}, "foreL": {"r": (-20 * u, 0, 0)}, "jaw": {"r": (12 + 14 * d, 0, 0)}, "legL": {"r": (-22 * u + 8 * d, 0, 0)}, "shinL": {"r": (20 * u, 0, 0)}, "legR": {"r": (18 * u - 6 * d, 0, 0)}, "earL": {"r": (-14 * abs(k), 0, 0)}, "earR": {"r": (-14 * abs(k), 0, 0)}}, tail(t, 1, 16, -16 * u + 12 * d), soft(t, 2, 8), f.look(0, wide=16 * abs(k)))
    basics(f, "root", idle, walk, run, atk, lambda t, k: {"armL": {"r": (-40 * k, 0, 0)}, "bag": {"r": (24 * k, 0, 0)}, "head": {"r": (10 * k, 0, 0)}, "jaw": {"r": (16 * k, 0, 0)}, "tail1": {"r": (20 * k, 0, 0)}})
    return f


def _words(f, mat, bone, o, c, txt, a, e, size, h=0.005):
    """writing that follows the surface it is on: (degrees round, height) of the middle"""
    cu = bpy.data.curves.new("t", "FONT"); cu.body = txt; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = 1 if len(txt) > 6 else 2; cu.offset = size * 0.022; q = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(q)
    me = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(q); p, n = f.hit(o, c, a, e); x = Vector((0, 0, 1)).cross(n).normalized(); u = n.cross(x); T = f.tree(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.subdivide_edges(bm, edges=[g for g in bm.edges if g.calc_length() > size * 0.4], cuts=1); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for v in bm.verts: w = p + x * v.co.x + u * v.co.y; hh, hn, _, _ = T.ray_cast(w + n * 0.2, -n, 0.5); v.co = (hh if hh else w) + n * h
    bm.normal_update()
    if sum(g.normal.dot(n) for g in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    o = f._new(bm, mat, bone); o["keep"] = 1; return o


def fish():
    """Subway worm: the 08:14, still trying to arrive. Mind the gap. The gap is its mouth."""
    f = Fig("fish", 1.85); f.face = 0.79; B = lambda m, b, *a: f.ball(m, b, *a)
    LINE = spline([(0.62, 1.12, 0.1), (0.5, 0.95, 0.15), (0.3, 0.74, 0.23), (0.1, 0.5, 0.27), (0.0, 0.24, 0.37), (0.0, 0.07, 0.66), (0.0, 0.02, 0.95), (0.0, -0.04, 1.28)], 73); RAD = lerps([0.03, 0.12, 0.185, 0.225, 0.25, 0.262, 0.268, 0.262, 0.25], 73)
    LINE = [Vector(p) for p in LINE]

    def at(u, a, h=0.0):   # a place on the body: u = tail 0 to neck 1, a = degrees round (0 belly, 90 its left side... x+)
        q = u * 72; i = min(71, int(q)); w = q - i; p = LINE[i].lerp(LINE[i + 1], w); t = (LINE[min(72, i + 2)] - LINE[max(0, i - 1)]).normalized(); s = (Vector((1, 0, 0)) - t * t.x).normalized(); b = s.cross(t); r = RAD[i] + (RAD[i + 1] - RAD[i]) * w + h
        return p + (b * C(R(a)) + s * S(R(a))) * r

    def panel(m, bone, u0, u1, a0, a1, h, n=4, k=4, round_=0.0):   # a plate lying on the body, its edges sunk
        bm = bmesh.new(); V = []
        for i in range(-1, n + 2):
            row = []
            for j in range(-1, k + 2):
                x, y = min(1, max(0, i / n)), min(1, max(0, j / k)); hh = -0.012 if i in (-1, n + 1) or j in (-1, k + 1) else h; c = round_ * (max(0, abs(2 * y - 1) - 0.4) / 0.6) ** 2; x = 0.5 + (x - 0.5) * (1 - c); row.append(bm.verts.new(at(u0 + (u1 - u0) * x, a0 + (a1 - a0) * y, hh)))
            V.append(row)
        for r0, r1 in zip(V, V[1:]):
            for j in range(k + 2): bm.faces.new([r0[j], r0[j + 1], r1[j + 1], r1[j]])
        bm.normal_update(); mid = at((u0 + u1) / 2, (a0 + a1) / 2, 1) - at((u0 + u1) / 2, (a0 + a1) / 2)
        if sum(g.normal.dot(mid) for g in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        o = f._new(bm, m, bone); o["keep"] = 1; return o
    hoop = lambda m, bone, u, h, r, seg=22: f.tube(m, bone, [at(u, 360 * i / seg, h) for i in range(seg + 1)], r, 6)
    f.bone("root", (0, 0.24, 0.32), (0, 0.07, 0.66)); f.bone("mid", (0, 0.07, 0.66), (0, 0.02, 0.95), "root"); f.bone("chest", (0, 0.02, 0.95), (0, -0.04, 1.22), "mid"); f.bone("head", (0, -0.04, 1.2), (0, -0.14, 1.5), "chest"); f.bone("jaw", (0, -0.16, 1.32), (0, -0.4, 1.24), "head")
    f.bone("tail1", (0.1, 0.5, 0.27), (0.3, 0.74, 0.23), "root"); f.bone("tail2", (0.32, 0.76, 0.22), (0.6, 1.1, 0.1), "tail1"); SK = ["root", "mid", "chest", "tail1", "tail2"]
    turq = f.mat("#17b3ae", "slime", tag="b"); f.blot(turq, "#2fd0bd", 4, 0.52, 0.2, 0.6); f.blot(turq, "#0c8791", 7, 0.6, 0.1, 0.5); f.dots(turq, "#0a7580", 26, 0.16, 0.5, 0.08)
    # the body, ring by ring
    bm = bmesh.new(); V = []; N, SG = 54, 20
    for i in range(N + 1): u = i / N; V.append([bm.verts.new(at(u, 360 * j / SG, 0.018 * (0.4 + 0.6 * min(1, u * 4)) * (abs(S(PI * i / 3)) ** 0.7 - 0.6))) for j in range(SG)])
    for a, b in zip(V, V[1:]):
        for j in range(SG): bm.faces.new([a[j], a[(j + 1) % SG], b[(j + 1) % SG], b[j]])
    bm.faces.new(V[0]); bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); f._new(bm, turq, SK)
    pink = f.mat("#f7a58d", "slime", tag="p"); f.blot(pink, "#e97f72", 6, 0.55, 0.15, 0.6); chrome, steel, rub = f.mat("#d5dde6", "chrome"), f.mat("#8e99a6", "metal"), f.mat("#24262e", "rubber"); ora = f.mat("#ff7a1a", "paint", 0, 0.5); yel = f.mat("#ffc91e", "paint", 0, 0.35, "y"); navy = f.mat("#20305c", "paint", 0, 0.4)
    lit = f.mat("#ffc552", "glow", 0.45); ink = f.mat("#2a2333", "rubber"); wht = f.mat("#f6f1e4", "paint", 0, 0.3)
    bone_at = lambda u: "tail2" if u < 0.24 else "tail1" if u < 0.42 else "root" if u < 0.62 else "mid" if u < 0.8 else "chest"
    # where one car ends and the next begins
    for u0 in (0.28, 0.535):
        b = [bone_at(u0 - 0.03), bone_at(u0 + 0.03)]
        for i in range(4): hoop(rub, b if b[0] != b[1] else b[0], u0 + (i - 1.5) * 0.016, 0.012, 0.0155)
        for q in (-2.3, 2.3): hoop(steel, b if b[0] != b[1] else b[0], u0 + q * 0.016, 0.01, 0.01)
    # its livery and its windows. Somebody is still in there
    for s, _ in SIDES:
        for u0, u1 in ((0.325, 0.49), (0.58, 0.965)): panel(ora, SK, u0, u1, s * 57, s * 66, 0.014, 9, 1); panel(navy, SK, u0, u1, s * 124, s * 128, 0.014, 9, 1)
        for i, u in enumerate((0.37, 0.445, 0.625, 0.705, 0.785)):
            b = bone_at(u); w = 0.03; panel(chrome, b, u - w - 0.006, u + w + 0.006, s * 70, s * 119, 0.017, 2, 4, 0.28); panel(lit, b, u - w, u + w, s * 74, s * 115, 0.021, 2, 4, 0.28)
            if (i + (s > 0)) % 2 == 0:   # up is towards the neck when it stands; when it lies, up is its back
                p = at(u, s * 92, 0.0225); n_ = (p - at(u, s * 92, -0.1)).normalized(); q = n_.to_track_quat("Z", "Y").to_euler(); rot = tuple(math.degrees(x) for x in q); lying = u < 0.55; hd = at(u, s * 101, 0.021) if lying else at(u + 0.006, s * 92, 0.021); f.ball(ink, b, hd, (0.031, 0.031, 0.006), rot, 12, 4); panel(ink, b, u - 0.021, u + 0.021, s * 74.5, s * 91, 0.0235, 5, 2) if lying else panel(ink, b, u - 0.0285, u - 0.006, s * 80, s * 104, 0.0235, 2, 5)
    # the doors, in front. They do not wait for anybody
    f.bone("doorL", (0, 0.0, 0.8), (-0.1, -0.25, 0.8), "mid"); f.bone("doorR", (0, 0.0, 0.8), (0.1, -0.25, 0.8), "mid"); u0, u1 = 0.665, 0.875
    panel(chrome, ["mid"], u0 - 0.012, u1 + 0.014, -37, 37, 0.014, 5, 6); panel(lit, ["mid"], u0, u1, -31, 31, 0.022, 9, 8); panel(ink, "mid", u0 + 0.004, u0 + 0.075, -15, 15, 0.027, 5, 5, 0.4); f.ball(ink, "mid", at(u0 + 0.106, 0, 0.022), (0.056, 0.014, 0.058), (0, 0, 0), 12); [f.ball(wht, "mid", at(u0 + 0.11, q * 1.15, 0.037), (0.014, 0.005, 0.018), seg=7) for q in (-4, 4)]; [f.tube(steel, "mid", [at(u0, q, 0.027), at((u0 + u1) / 2, q, 0.027), at(u1, q, 0.027)], 0.007, 5) for q in (-21, 21)]
    for s, n in SIDES:
        b = "door" + n; panel(yel, b, u0, u1, s * 1.0, s * 31, 0.04, 5, 3); panel(rub, b, u0, u1, -s * 0.8, s * 1.8, 0.044, 5, 1); panel(chrome, b, u0 + 0.085, u1 - 0.018, s * 6.5, s * 26.5, 0.043, 3, 3, 0.25); panel(f.mat("#1a4d60", "wet"), b, u0 + 0.093, u1 - 0.026, s * 8.5, s * 24.5, 0.046, 3, 3, 0.25)
        f.tube(steel, b, [at(u0 + 0.03, s * 6, 0.042), at(u0 + 0.035, s * 6, 0.063), at(u0 + 0.065, s * 6, 0.063), at(u0 + 0.07, s * 6, 0.042)], 0.009, 5)
    panel(wht, "mid", u1 + 0.024, u1 + 0.052, -24, 24, 0.018, 1, 5); sign = f.parts[-1]
    for k in range(5): f.ball(f.mat("#e8313a", "paint", 0, 0.1) if k == 2 else ink, "mid", at(u1 + 0.038, -17 + 8.5 * k, 0.02), 0.0085 if k != 2 else 0.013, seg=6)   # the line map: you are here
    panel(ink, "mid", u1 + 0.0365, u1 + 0.0395, -17, 17, 0.0215, 1, 5)
    # wheels, where it lies down
    for i, (u, b) in enumerate(((0.36, "tail1"), (0.46, "tail1"))):
        c = at(u, 0, -0.03); w = f"wheel{i}"; f.bone(w, c, c + Vector((0, 0, 0.1)), b); d = (at(u, 90) - at(u, -90)).normalized(); yaw = math.degrees(math.atan2(d.y, d.x))
        for s, _ in SIDES: q = c + d * s * 0.15; f.lathe(steel, w, [(0.03, 0.045), (0.055, 0.03), (0.07, 0.035), (0.082, 0.02), (0.084, -0.01), (0.1, -0.015), (0.1, -0.03), (0.0, -0.03)], q, (0, s * 90, yaw), 14)
        f.tube(steel, w, [c - d * 0.17, c, c + d * 0.17], 0.022, 6)
    for s, _ in SIDES: p = at(0.075, s * 90, 0.012); f.ball(f.mat("#ff3b30", "glow", 1), "tail2", p, 0.026, seg=8); hoop(chrome, "tail2", 0.04, 0.008, 0.012, 14) if s > 0 else None
    # the head: a cab with a smile
    skin = f.mat("#17b3ae", "slime", tag="h"); f.blot(skin, "#2fd0bd", 4, 0.52, 0.2, 0.6); f.blot(skin, "#0c8791", 7, 0.6, 0.1, 0.5); f.spot(skin, "#ffc91e", (0, -0.5, 1.36), (0.36, 0.25, 0.155), 0.05, 1); f.spot(skin, "#ff7a1a", (0, -0.52, 1.21), (0.4, 0.3, 0.035), 0.1, 0.0)
    hc = (0, -0.12, 1.46); head = f.fuse(skin, "head", [B(skin, "head", (0, -0.1, 1.5), (0.33, 0.32, 0.27)), B(skin, "head", (0, -0.24, 1.42), (0.31, 0.26, 0.17)), B(skin, "head", (0, 0.0, 1.32), (0.27, 0.25, 0.2)), B(skin, "head", (-0.17, -0.33, 1.56), (0.15, 0.13, 0.14)), B(skin, "head", (0.17, -0.33, 1.56), (0.15, 0.13, 0.14))], 0.026, 4, 900)
    jw = f.mat("#ffc91e", "slime", tag="j"); f.grad(jw, "#17b3ae", (0, -0.24, 0), (0, -0.12, 0), 1); f.fuse(jw, "jaw", [B(jw, "jaw", (0, -0.26, 1.235), (0.27, 0.25, 0.085)), B(jw, "jaw", (0, -0.4, 1.235), (0.17, 0.12, 0.07)), B(jw, "jaw", (0, -0.1, 1.23), (0.24, 0.2, 0.09))], 0.024, 4, 360)
    f.ball(f.mat("#4a0f22", "wet"), "head", (0, -0.24, 1.3), (0.255, 0.225, 0.065), seg=18); ton = f.mat("#ff6d86", "food"); f.fuse(ton, "jaw", [B(ton, "jaw", (0, -0.3, 1.305), (0.12, 0.15, 0.03)), B(ton, "jaw", (0, -0.42, 1.3), (0.085, 0.07, 0.026))], 0.016, 2, 130)
    tooth = f.mat("#fff8e6", "china")
    for k in range(-3, 4): a = R(k * 21); f.box(tooth, "head", (S(a) * 0.245, -0.25 - C(a) * 0.2, 1.323 - 0.004 * abs(k)), (0.066, 0.03, 0.055), (0, 0, k * 19), 0.014)
    for k in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5):
        if k != 0.5: a = R(k * 23); f.box(tooth, "jaw", (S(a) * 0.225, -0.26 - C(a) * 0.185, 1.295), (0.058, 0.028, 0.045), (0, 0, k * 21), 0.012)
    f.box(f.mat("#ffc83a", "gold"), "jaw", (0.044, -0.443, 1.295), (0.056, 0.028, 0.045), (0, 0, 10), 0.012)
    for i in range(4): f.ring(rub, ["chest", "head"], (0, -0.035 - 0.012 * i, 1.165 + 0.034 * i), 0.262 + 0.006 * i, 0.021, (6 + 2 * i, 0, 0), 26, 6)   # its neck folds like the floor between two cars
    _words(f, wht, "head", head, hc, "0814", 180, 12, 0.15)
    for s, _ in SIDES: [f.stud(steel, "head", head, hc, s * a_, 44 - abs(a_ - 95) * 0.06, (0.0105, 0.0105, 0.006), 0.0, 5) for a_ in (62, 84, 106, 128, 150, 172)]; f.seam(f.mat("#0b6f78", "slime"), "head", head, hc, [(s * 58, 38), (s * 95, 36), (s * 135, 34), (s * 180, 33)], 0.006, 14, 4)
    for s in SIDES[:1]: f.bone("wiper", (0.275, -0.5, 1.482), (0.275, -0.51, 1.6), "head"); f.ball(steel, "wiper", (0.275, -0.49, 1.482), 0.017, seg=7); f.tube(ink, "wiper", [(0.275, -0.49, 1.482), (0.275, -0.518, 1.52), (0.275, -0.524, 1.575)], 0.0085, 5); f.box(ink, "wiper", (0.275, -0.525, 1.605), (0.014, 0.018, 0.15), (0, 0, 0), 0.004)
    for s, n in SIDES:   # headlamps that look at you
        e = (s * 0.165, -0.4, 1.575); f.lathe(chrome, "head", [(0.105, -0.05), (0.142, -0.03), (0.148, 0.01), (0.135, 0.035), (0.112, 0.03)], (e[0], e[1] + 0.03, e[2]), (86, 0, s * 12), 24); f.eye2(n, "head", e, 0.112, f.mat("#12908f", "slime"), "#3b6df2", s * 7, -2, 0.5, 45, -46, s * 9, white="#fff6dc")
        for k in range(4): a = k * PI / 2 + 0.78; f.ball(steel, "head", (e[0] + 0.14 * C(a), e[1] + 0.005 + s * 0.02 * C(a), e[2] + 0.14 * S(a)), 0.0115, seg=5, rings=4)
        f.stud(f.mat("#ff9d85", "slime"), "head", head, hc, s * 52, -10, (0.05, 0.038, 0.012), 0.0, 9); f.strap(steel, "head", head, hc, [(s * 88, 10), (s * 128, 10)], 0.035, 0.012, 4)   # cheeks; vents behind them
        for k in range(4): f.stud(ink, "head", head, hc, s * (92 + 10.5 * k), 10, (0.008, 0.026, 0.004), 0.012, 6)
    f.box(chrome, "head", (0, -0.395, 1.735), (0.35, 0.09, 0.125), (-14, 0, 0), 0.025, 2); f.box(ink, "head", (0, -0.432, 1.727), (0.31, 0.05, 0.09), (-14, 0, 0), 0.012); f.words(f.mat("#ffb01a", "glow", 1), "head", "LATE", (0, -0.4595, 1.722), 0.092, (76, 0, 0), 0.003)
    f.bone("lip", (0, -0.5, 1.23), (0, -0.6, 1.23), "jaw"); f.box(steel, "jaw", (0, -0.5, 1.215), (0.1, 0.1, 0.06), bevel=0.015); f.box(rub, "jaw", (0, -0.555, 1.215), (0.13, 0.045, 0.085), bevel=0.018); f.lathe(steel, "jaw", [(0.0, 0.0), (0.02, 0), (0.02, 0.03), (0, 0.032)], (0.035, -0.575, 1.225), (90, 0, 0), 8); f.lathe(ink, "jaw", [(0.022, 0), (0.0, 0.004)], (-0.035, -0.578, 1.225), (90, 0, 0), 8)
    # a pantograph for a hairdo
    f.bone("panto", (0, 0.02, 1.74), (0, 0.02, 1.9), "head"); f.box(steel, "head", (0, 0.02, 1.755), (0.24, 0.2, 0.035), (4, 0, 0), 0.012)
    for s, _ in SIDES: f.lathe(f.mat("#8c3b22", "china"), "head", [(0.02, 0), (0.028, 0.008), (0.018, 0.016), (0.028, 0.026), (0.016, 0.036), (0.012, 0.045)], (s * 0.085, 0.02, 1.765), seg=8); f.tube(ora, "panto", [(s * 0.085, 0.02, 1.8), (s * 0.075, 0.16, 1.88), (s * 0.07, 0.02, 1.97)], 0.0125, 5); f.ball(steel, "panto", (s * 0.075, 0.16, 1.88), 0.02, seg=6)
    f.tube(ora, "panto", [(-0.075, 0.16, 1.88), (0, 0.16, 1.88), (0.075, 0.16, 1.88)], 0.011, 5); f.curl(steel, "panto", [(-0.24, 0.02, 1.925), (-0.19, 0.02, 1.965), (0, 0.02, 1.975), (0.19, 0.02, 1.965), (0.24, 0.02, 1.925)], 0.0135, 11, 6)
    # little arms, white gloves, and a pole it has pulled out of somewhere
    glove = f.mat("#d4cfc4", "gcloth"); f.bone("pole", (0.44, -0.36, 0.86), (0.44, -0.36, 1.4), "foreR")
    for s, n in SIDES:
        a, b = "arm" + n, "fore" + n; f.bone(a, (s * 0.24, -0.02, 1.03), (s * 0.42, -0.08, 0.86), "chest"); f.bone(b, (s * 0.42, -0.09, 0.85), (s * 0.44, -0.33, 0.86), a)
        f.curl(turq, ["chest", a, b], [(s * 0.2, 0.0, 1.05), (s * 0.35, -0.03, 0.99), (s * 0.43, -0.09, 0.87), (s * 0.44, -0.2, 0.84), (s * 0.44, -0.28, 0.85)], [0.075, 0.07, 0.062, 0.058, 0.055], 11, 10); f.ring(navy, b, (s * 0.44, -0.24, 0.846), 0.062, 0.02, (86, 0, 0), 14, 5, flat=1.6); f.ball(f.mat("#ffc83a", "gold"), b, (s * 0.505, -0.24, 0.85), 0.014, seg=6)
    f.grip(glove, "foreR", f.M((0.445, -0.385, 0.86), (0, 0, 0)), 0.026, 1, 0.95, 4, 380); f.tube(yel, "pole", [(0.445, -0.385, 0.05), (0.445, -0.385, 0.8), (0.445, -0.385, 1.62)], 0.026, 9)
    f.lathe(steel, "pole", [(0.0, 0.0), (0.05, 0.0), (0.055, 0.02), (0.035, 0.04), (0.032, 0.07)], (0.445, -0.385, 0.015), seg=12); conc = f.mat("#a9a49c", "asphalt"); f.fuse(conc, "pole", [f.box(conc, "pole", (0.445, -0.385, 1.66), (0.2, 0.17, 0.07), (4, 6, 10), 0.01), f.box(conc, "pole", (0.48, -0.36, 1.68), (0.13, 0.17, 0.06), (0, -10, 30), 0.01)], 0.016, 1, 170, 0.02, 14)
    f.bone("strap", (0.445, -0.385, 1.5), (0.56, -0.385, 1.3), "pole"); f.tube(steel, "pole", [(0.445, -0.385, 1.5), (0.52, -0.385, 1.51), (0.58, -0.385, 1.5)], 0.011, 5); f.tube(ink, "strap", [(0.57, -0.385, 1.51), (0.57, -0.385, 1.44), (0.57, -0.385, 1.36)], 0.016, 5, 0.4); f.ring(f.mat("#e8313a", "plastic"), "strap", (0.57, -0.385, 1.3), 0.062, 0.0145, (90, 0, 90), 16, 6)
    c = Vector((-0.445, -0.36, 0.865)); L_ = [B(glove, "foreL", c, (0.062, 0.075, 0.055))]   # the other hand holds the doors. Or you
    for i in range(3): x = c.x + (i - 1) * 0.045; L_.append(f.curl(glove, "foreL", [(x, c.y - 0.03, c.z + 0.01), (x + (i - 1) * 0.02, c.y - 0.11, c.z + 0.05), (x + (i - 1) * 0.028, c.y - 0.17, c.z + 0.11)], [0.032, 0.033, 0.026], 6, 7))
    L_.append(f.curl(glove, "foreL", [(c.x + 0.045, c.y, c.z), (c.x + 0.11, c.y - 0.04, c.z + 0.03), (c.x + 0.135, c.y - 0.07, c.z + 0.08)], [0.034, 0.033, 0.026], 5, 7)); f.fuse(glove, "foreL", L_, 0.013, 2, 380)

    doors = lambda k: {"doorL": {"r": (0, 0, -27 * k)}, "doorR": {"r": (0, 0, 27 * k)}}
    wave = lambda t, k, a: {"tail1": {"r": (0, 0, a * sin(t, k))}, "tail2": {"r": (0, 0, a * 1.7 * sin(t, k, -0.17))}, "wheel0": {"r": (0, 0, 0)}}

    def idle(t):   # sways like a train on old rails; the doors open, nobody gets off, the doors close
        d = hold(t, 0.42, 0.66, 0.05); br = sin(t, 2)
        return add({"root": {"r": (0, 1.5 * sin(t, 2), 0)}, "mid": {"r": (3 * br, 3 * sin(t, 2, -0.08), 0), "s": (1 + 0.012 * br, 1 + 0.012 * br, 1)}, "chest": {"r": (-2 * br, 3.5 * sin(t, 2, -0.16), 5 * sin(t))}, "head": {"r": (7 * d, 4 * sin(t, 2, -0.24), 13 * sin(t, 1, 0.05) * (1 - d))}, "jaw": {"r": (5 + 3 * br + 10 * d, 0, 0)}, "armL": {"r": (-10 * d + 4 * br, 0, 0)}, "foreL": {"r": (-20 * d + 4 * br, 0, 14 * sin(t, 8) * d)}, "armR": {"r": (2 * br, 0, 0)}, "strap": {"r": (0, 14 * sin(t, 4), 0)}, "wiper": {"r": (0, -82 + 95 * abs(sin(t, 1.5)) * hold(t, 0.66, 0.98, 0.03), 0)}, "panto": {"s": (1, 1, 1 + 0.12 * sin(t, 4))}}, wave(t, 1, 9), doors(d), f.look(blinks(t, 0.16, 0.36, 0.72, 0.76), 18 * d, 12 * sin(t) * (1 - d)))
    roll = lambda t, k: {f"wheel{i}": {"r": (360 * t * k, 0, 0)} for i in (0, 1)}
    walk = lambda t: add({"root": {"l": (0, -0.07 * sin(t), 0), "r": (5 + 7 * sin(t), 0, 0)}, "mid": {"r": (6 * sin(t, 1, -0.1), 4 * sin(t), 0), "s": (1 - 0.05 * sin(t), 1 - 0.05 * sin(t), 1 + 0.08 * sin(t))}, "chest": {"r": (7 * sin(t, 1, -0.2), -4 * sin(t), 0)}, "head": {"r": (-9 - 8 * sin(t, 1, -0.25), 4 * sin(t, 1, 0.2), 0)}, "jaw": {"r": (6 + 4 * sin(t, 2), 0, 0)}, "armL": {"r": (22 * sin(t), 0, 0)}, "armR": {"r": (-12 * sin(t), 0, 0)}, "wiper": {"r": (0, -82, 0)}, "strap": {"r": (0, 20 * sin(t, 2), 0)}}, wave(t, 1, 17), roll(t, 1), doors(0.05), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (22 + 8 * sin(t), 0, 0)}, "mid": {"r": (10 + 8 * sin(t, 1, -0.12), 7 * sin(t), 0), "s": (1 - 0.06 * sin(t), 1 - 0.06 * sin(t), 1 + 0.1 * sin(t))}, "chest": {"r": (6 + 8 * sin(t, 1, -0.24), -7 * sin(t), 0)}, "head": {"r": (-30 - 6 * sin(t, 1, -0.3), 5 * sin(t, 1, 0.2), 0)}, "jaw": {"r": (20, 0, 0)}, "armL": {"r": (50 + 16 * sin(t), 0, 0)}, "armR": {"r": (30 - 10 * sin(t), 0, 0)}, "wiper": {"r": (0, -82, 0)}, "strap": {"r": (30, 30 * sin(t, 2), 0)}}, wave(t, 1, 24), {"tail1": {"r": (-10, 0, 0)}}, roll(t, 2), doors(0.25 + 0.15 * sin(t, 2)), f.look(0, wide=10))

    def atk(t):   # all doors open, up it goes; then the whole train comes down, pole first. Doors closing
        k = STRIKE(t); u, d = max(0, k), max(0, -k)
        return add({"root": {"r": (-13 * u + 24 * d, 0, 0), "l": (0, 0.08 * u - 0.2 * d, 0)}, "mid": {"r": (-12 * u + 20 * d, 0, 12 * u - 10 * d), "s": (1 - 0.05 * u, 1 - 0.05 * u, 1 + 0.13 * u - 0.05 * d)}, "chest": {"r": (-10 * u + 14 * d, 0, 14 * u - 12 * d)}, "head": {"r": (22 * u - 34 * d, 0, -18 * u + 14 * d), "s": 1 + 0.08 * d}, "jaw": {"r": (12 * u + 30 * d, 0, 0)}, "armR": {"r": (-118 * u - 24 * d, 0, 0)}, "foreR": {"r": (-14 * u + 52 * d, 0, 0)}, "pole": {"r": (18 * u + 36 * d, 0, 0)}, "armL": {"r": (-70 * u + 20 * d, 0, -20 * u)}, "wiper": {"r": (0, -82, 0)}, "strap": {"r": (-40 * u + 60 * d, 0, 0)}}, wave(t, 1, 14), doors(1.0 * u), f.look(0, wide=14 * abs(k)))
    basics(f, "root", idle, walk, run, atk, lambda t, k: add(doors(0.8 * k), {"wiper": {"r": (0, -82, 0)}, "jaw": {"r": (26 * k, 0, 0)}, "head": {"r": (-10 * k, 0, 0)}, "armL": {"r": (-50 * k, 0, 0)}, "mid": {"r": (-8 * k, 0, 0)}}), wt=1.1, fall=0.95)
    return f


def bluedemon():
    """Rooftop gargoyle: three hundred years on one leg, looking stern. It has a lodger, and the lodger has opinions."""
    f = Fig("bluedemon", 2.0); f.face = 0.77; f.room = 11; B = lambda m, b, *a: f.ball(m, b, *a)
    f.bone("root", (0, 0.06, 0.58), (0, 0.04, 0.9)); f.bone("chest", (0, 0.04, 0.86), (0, 0, 1.2), "root"); f.bone("head", (0, -0.14, 1.32), (0, -0.3, 1.6), "chest"); f.bone("jaw", (0, -0.26, 1.42), (0, -0.52, 1.34), "head"); f.bone("tail1", (0, 0.3, 0.5), (-0.2, 0.6, 0.36), "root"); f.bone("tail2", (-0.24, 0.62, 0.35), (-0.5, 0.6, 0.6), "tail1")
    st = f.mat("#8595a6", "gstone", tag="b"); f.grad(st, "#5f6b78", (0, 0, 0.7), (0, 0, 0.1), 0.5, 0.3); lt = f.mat("#a9b7c4", "gstone", tag="l"); wt = f.mat("#f3f1e8", "wet", tag="poo"); ivory = f.mat("#d8d3c2", "gstone", tag="i"); f.soft(ivory)
    body = f.fuse(st, ["root", "chest"], [B(st, "root", (0, 0.06, 0.62), (0.3, 0.27, 0.22)), B(st, "root", (0, -0.03, 0.84), (0.335, 0.3, 0.26)), B(st, "chest", (0, 0.0, 1.12), (0.4, 0.31, 0.27)), B(st, "chest", (-0.17, -0.17, 1.13), (0.19, 0.16, 0.16)), B(st, "chest", (0.17, -0.17, 1.13), (0.19, 0.16, 0.16)), B(st, "chest", (-0.37, 0.02, 1.21), 0.19), B(st, "chest", (0.37, 0.02, 1.21), 0.19), B(st, "chest", (0, -0.1, 1.33), (0.22, 0.22, 0.18)), B(st, "chest", (0, 0.2, 1.15), (0.24, 0.17, 0.25))]
                  + [f.ball(st, "chest", (0, 0.33 - 0.02 * i, 1.32 - 0.17 * i), (0.05, 0.08, 0.06), (30, 0, 0), 8) for i in range(4)], 0.03, 4, 1250)
    ax = (0, 0.02)
    for i in range(4): f.strap(lt, ["root", "chest"], body, ax, [(-34 + 3 * i, 0.94 - 0.085 * i), (0, 0.925 - 0.092 * i), (34 - 3 * i, 0.94 - 0.085 * i)], 0.036, 0.013, 8)   # a belly in courses
    # the head
    hc = (0, -0.27, 1.52); skull = f.fuse(st, "head", [B(st, "head", (0, -0.24, 1.55), (0.265, 0.25, 0.225)), B(st, "head", (0, -0.42, 1.48), (0.2, 0.17, 0.1)), B(st, "head", (-0.19, -0.33, 1.46), (0.12, 0.14, 0.1)), B(st, "head", (0.19, -0.33, 1.46), (0.12, 0.14, 0.1)), f.tube(st, "head", [(-0.27, -0.34, 1.7), (-0.15, -0.49, 1.68), (-0.03, -0.5, 1.6)], [0.05, 0.068, 0.05], 9), f.tube(st, "head", [(0.27, -0.34, 1.7), (0.15, -0.49, 1.68), (0.03, -0.5, 1.6)], [0.05, 0.068, 0.05], 9),
        B(st, "head", (0, -0.57, 1.535), (0.1, 0.075, 0.06)), B(st, "head", (-0.075, -0.55, 1.515), (0.055, 0.06, 0.045)), B(st, "head", (0.075, -0.55, 1.515), (0.055, 0.06, 0.045))], 0.021, 3, 1250)
    dk = f.mat("#1d2230", "wet"); mouth = f.mat("#45202c", "wet"); f.ball(mouth, "head", (0, -0.39, 1.405), (0.19, 0.16, 0.05), seg=14)
    f.fuse(st, "jaw", [B(st, "jaw", (0, -0.37, 1.345), (0.225, 0.2, 0.075)), B(st, "jaw", (0, -0.52, 1.35), (0.13, 0.09, 0.07)), B(st, "jaw", (0, -0.58, 1.33), (0.05, 0.05, 0.07))], 0.021, 3, 420); f.ball(f.mat("#c4606f", "gstone"), "jaw", (0, -0.44, 1.402), (0.1, 0.13, 0.026), seg=10)
    for x, h, r in ((-0.15, 0.13, 0.034), (0.15, 0.1, 0.036), (-0.07, 0.055, 0.024), (0.075, 0.05, 0.026), (0.0, 0.045, 0.024)): y = -0.6 + 1.7 * x * x + (0.02 if abs(x) < 0.1 else 0); f.curl(ivory, "jaw", [(x, y + 0.02, 1.36), (x * 1.05, y - 0.006, 1.395 + h * 0.45), (x * 1.0, y + 0.012, 1.395 + h)], [r, r * 1.0, r * 0.72, 0.004], 7, 9)
    for s, n in SIDES:
        f.eye2(n, "head", (s * 0.135, -0.435, 1.605), 0.1, f.mat("#64727f", "gstone"), "#ffb01f", s * 8, -3, 0.42, 48, -38, s * -14, white="#efe9d2", low=f.mat("#73828f", "gstone")); f.ball(dk, "head", (s * 0.045, -0.635, 1.525), (0.02, 0.014, 0.016), seg=7)
        e = "ear" + n; f.bone(e, (s * 0.24, -0.2, 1.58), (s * 0.5, -0.12, 1.66), "head"); f.fuse(st, e, [f.tube(st, e, [(s * 0.2, -0.22, 1.56), (s * 0.34, -0.18, 1.62), (s * 0.47, -0.12, 1.64), (s * 0.6, -0.06, 1.62)], [0.07, 0.095, 0.075, 0.012], 9, 0.45)], 0.017, 2, 200); f.tube(f.mat("#59636e", "gstone"), e, [(s * 0.27, -0.235, 1.595), (s * 0.36, -0.215, 1.625), (s * 0.5, -0.13, 1.64)], [0.03, 0.05, 0.008], 7, 0.4)
        # horns: one grew, one met a crane
        H = [(s * 0.13, -0.2, 1.72), (s * 0.24, -0.15, 1.82), (s * 0.31, -0.14, 1.92), (s * 0.285, -0.17, 2.0)] if s > 0 else [(s * 0.13, -0.2, 1.72), (s * 0.22, -0.16, 1.8), (s * 0.27, -0.145, 1.86)]
        f.curl(ivory, "head", H, [0.075, 0.062, 0.045, 0.006] if s > 0 else [0.075, 0.064, 0.056], 9, 10)
        for k in range(4 if s > 0 else 3): p = Vector(spline(H, 9)[1 + 2 * k]); q = Vector(spline(H, 9)[2 + 2 * k]); f.ring(ivory, "head", p, lerps([0.075, 0.062, 0.045, 0.006] if s > 0 else [0.075, 0.064, 0.056], 9)[1 + 2 * k] - 0.004, 0.012, tuple(math.degrees(x) for x in (q - p).to_track_quat("Z", "Y").to_euler()), 11, 4)
        # wings: too small for three hundred kilos
        w, v = "wing" + n, "tip" + n; f.bone(w, (s * 0.2, 0.25, 1.24), (s * 0.45, 0.4, 1.56), "chest"); f.bone(v, (s * 0.46, 0.41, 1.58), (s * 0.8, 0.5, 1.4), w); A, W = Vector((s * 0.17, 0.24, 1.22)), Vector((s * 0.46, 0.41, 1.62)); TP = [Vector((s * 0.95, 0.5, 1.56)), Vector((s * 0.93, 0.52, 1.24)), Vector((s * 0.72, 0.48, 1.0)), Vector((s * 0.42, 0.4, 0.9)), Vector((s * 0.17, 0.27, 0.95))]
        f.curl(st, [w, v], [A, (A + W) / 2 + Vector((s * -0.03, 0.02, 0.04)), W], [0.075, 0.058, 0.05], 6, 9); f.ball(st, [w, v], W, 0.062, seg=9); f.tube(ivory, w, [W + Vector((0, 0, 0.03)), W + Vector((s * 0.01, 0.0, 0.1)), W + Vector((s * 0.05, -0.02, 0.15))], [0.03, 0.022, 0.003], 7)
        G = []; m = len(TP) - 1
        for i in range(m * 4 + 1):
            u = i / 4; k = min(m - 1, int(u)); u -= k; T = TP[k].lerp(TP[k + 1], u); org = W.lerp(A + Vector((0, 0.02, -0.03)), max(0, (k + u) / m - 0.35) / 0.65); T = T.lerp(org, 0.24 * S(PI * u)); G.append([org.lerp(T, j / 4) + Vector((0, 0.05 * S(PI * j / 4) + 0.02 * S(PI * u), 0)) for j in range(5)])
        f.sheet(f.mat("#6c7b8b", "gstone", tag="w"), [w, v], G, 0.026)
        for q in TP[:4]: f.tube(st, [w, v], [W, W.lerp(q, 0.5) + Vector((0, 0.045, 0.012)), q + (q - W) * 0.05], [0.034, 0.028, 0.008], 7)
        # arms and legs
        a, b = "arm" + n, "fore" + n; f.bone(a, (s * 0.4, 0.02, 1.2), (s * 0.6, 0.03, 0.92), "chest"); f.bone(b, (s * 0.61, 0.02, 0.9), (s * 0.63, -0.28, 0.76), a)
        f.fuse(st, a, [B(st, a, (s * 0.44, 0.02, 1.2), (0.18, 0.18, 0.18)), f.tube(st, a, [(s * 0.44, 0.02, 1.18), (s * 0.55, 0.03, 1.04), (s * 0.61, 0.03, 0.9)], [0.14, 0.14, 0.115], 10), B(st, a, (s * 0.61, 0.05, 0.89), 0.125)], 0.026, 3, 360, 0.012, 9)
        f.fuse(st, b, [f.tube(st, b, [(s * 0.61, 0.02, 0.9), (s * 0.63, -0.1, 0.84), (s * 0.63, -0.26, 0.77)], [0.115, 0.15, 0.115], 11), f.tube(st, b, [(s * 0.63, 0.08, 0.93), (s * 0.67, 0.17, 0.98)], [0.06, 0.01], 7)] , 0.024, 3, 330, 0.012, 9)
        f.ring(f.mat("#5a4a3c", "rubber"), b, (s * 0.63, -0.2, 0.795), 0.135, 0.022, (66, 0, 0), 16, 6, flat=1.7); q = Vector((s * 0.63, -0.225, 0.655))
        if s < 0:   # what it was chained to is no longer there
            f.bone("chain", q, q - Vector((0, 0, 0.2)), b); ir = f.mat("#6d6a66", "metal")
            for i in range(4): f.ring(ir, "chain", q + Vector((0, 0, -0.025 - 0.062 * i)), 0.03, 0.0105, (90, 0, 90 * (i % 2)), 12, 5, (0.72, 1.25, 1))
        l, k = "leg" + n, "shin" + n; f.bone(l, (s * 0.2, 0.05, 0.56), (s * 0.3, -0.08, 0.36), "root"); f.bone(k, (s * 0.3, -0.08, 0.35), (s * 0.3, 0.04, 0.08), l)
        f.fuse(st, l, [B(st, l, (s * 0.22, 0.03, 0.52), (0.19, 0.22, 0.19)), f.tube(st, l, [(s * 0.23, 0.0, 0.5), (s * 0.3, -0.1, 0.36)], [0.17, 0.125], 10), B(st, l, (s * 0.305, -0.12, 0.36), 0.125)], 0.027, 3, 300, 0.012, 9)
        f.fuse(st, k, [f.tube(st, k, [(s * 0.3, -0.09, 0.36), (s * 0.3, 0.04, 0.2), (s * 0.3, 0.03, 0.08)], [0.115, 0.09, 0.1], 10), B(st, k, (s * 0.31, -0.05, 0.075), (0.14, 0.19, 0.08))] + [B(st, k, (s * 0.31 + (i - 1) * 0.095, -0.22 + 0.03 * abs(i - 1), 0.065), (0.055, 0.09, 0.06)) for i in range(3)], 0.022, 2, 420, 0.01, 9)
        for i in range(3): x = s * 0.31 + (i - 1) * 0.1; y = -0.3 + 0.03 * abs(i - 1); f.tube(ivory, k, [(x, y, 0.075), (x * 1.01, y - 0.055, 0.06), (x * 1.02, y - 0.085, 0.015)], [0.034, 0.026, 0.004], 7)
    # the club: a piece of somebody's balcony
    f.bone("club", (0.64, -0.36, 0.74), (0.66, -0.5, 1.4), "foreR"); M = f.M((0.645, -0.385, 0.74), (17, 9, 0)); rot = (17, 9, 0); P = lambda x, y, z: tuple(M @ Vector((x, y, z))); sand = f.mat("#cbb68e", "gstone", tag="s")
    f.lathe(sand, "club", [(0.0, -0.2), (0.06, -0.2), (0.066, -0.17), (0.05, -0.14), (0.045, 0.0), (0.047, 0.12), (0.07, 0.15), (0.076, 0.18), (0.055, 0.205), (0.062, 0.26), (0.105, 0.36), (0.128, 0.47), (0.118, 0.58), (0.078, 0.67), (0.066, 0.71), (0.1, 0.74), (0.105, 0.77), (0.075, 0.795)], P(0, 0, 0), rot, 18)
    f.box(sand, "club", P(0, 0, 0.84), (0.25, 0.25, 0.1), rot, 0.02, 2); f.box(sand, "club", P(0.05, 0.0, 0.905), (0.3, 0.2, 0.07), (17, 9, 12), 0.018); f.box(sand, "club", P(-0.07, 0.05, 0.92), (0.13, 0.13, 0.07), (24, 20, 34), 0.02); f.tube(f.mat("#8a4a2a", "metal"), "club", [P(0.02, 0.02, 0.9), P(0.03, 0.03, 1.0), P(0.07, 0.02, 1.07)], 0.013, 5)
    f.grip(st, "foreR", M, 0.05, 1, 1.22, 4, 480)
    c = Vector((-0.635, -0.33, 0.74)); L_ = [B(st, "foreL", c, (0.1, 0.1, 0.075))]
    for i in range(3): x = c.x + (i - 1) * 0.07; L_.append(f.curl(st, "foreL", [(x, c.y - 0.03, c.z + 0.01), (x + (i - 1) * 0.02, c.y - 0.14, c.z + 0.03), (x + (i - 1) * 0.03, c.y - 0.21, c.z - 0.05)], [0.05, 0.046, 0.036], 6, 8)); f.tube(ivory, "foreL", [(x + (i - 1) * 0.03, c.y - 0.205, c.z - 0.045), (x + (i - 1) * 0.032, c.y - 0.235, c.z - 0.09), (x + (i - 1) * 0.032, c.y - 0.22, c.z - 0.14)], [0.03, 0.024, 0.003], 7)
    L_.append(f.curl(st, "foreL", [(c.x + 0.07, c.y, c.z), (c.x + 0.15, c.y - 0.06, c.z), (c.x + 0.16, c.y - 0.13, c.z - 0.04)], [0.05, 0.045, 0.034], 5, 8)); f.fuse(st, "foreL", L_, 0.017, 2, 440)
    # a tail with a spade
    f.curl(st, ["root", "tail1", "tail2"], [(0, 0.2, 0.56), (-0.04, 0.42, 0.42), (-0.2, 0.62, 0.34), (-0.42, 0.66, 0.44), (-0.52, 0.6, 0.66)], [0.12, 0.09, 0.068, 0.05, 0.036], 13, 9)
    f.sheet(st, "tail2", [[(-0.52 + x * 1.0, 0.6 - 0.02 * abs(y), 0.64 + z) for x, y in ((-w, 1), (0, 0), (w, 1))] for z, w in ((0.0, 0.03), (0.02, 0.115), (0.08, 0.085), (0.15, 0.04), (0.21, 0.004))], 0.045)
    # moss that has given up being subtle, and what birds do
    rn = random.Random(4); gl, gl2 = f.mat("#6f9a34", "leaf"), f.mat("#9cc04c", "leaf"); dai = f.mat("#dcd8cc", "leaf", tag="d")
    for o, b, cc, a0, e0, m in ((body, "chest", (0, 0, 1.1), 70, 42, 11), (body, "chest", (0, 0, 1.1), 168, 36, 9), (skull, "head", hc, -128, 40, 7), (body, "chest", (0, 0, 1.1), -80, 44, 6)):   # weeds
        p, nn = f.hit(o, cc, a0, e0, -0.005)
        for i in range(m): d = Vector((rn.uniform(-1, 1), rn.uniform(-1, 1), 0)) * 0.045; h_ = rn.uniform(0.06, 0.13); f.tube(gl if i % 2 else gl2, b, [p + d * 0.4, p + d * 0.9 + (nn * 0.4 + Vector((0, 0, 0.6))) * h_ * 0.6, p + d * 1.9 + (nn * 0.4 + Vector((0, 0, 0.55))) * h_], [0.013, 0.01, 0.001], 3)
        if m > 8: q = p + Vector((0.01, -0.01, 0.13)); f.tube(gl, b, [p, p + Vector((0, 0, 0.07)), q], 0.005, 3); f.leaf(dai, b, q, Vector((0.2, -1 if a0 < 90 else 1, 0.6)), 0, 0.034, tuple((S(k * PI / 7) * (0.45 if k % 2 else 1), C(k * PI / 7) * (0.45 if k % 2 else 1)) for k in range(14))); f.ball(f.mat("#ffc91e", "leaf"), b, q + Vector((0, -0.008 if a0 < 90 else 0.008, 0.008)), 0.012, seg=6)
    for (o, b, cc), PTS in (((skull, "head", hc), ((-24, 62, 0.05), (-10, 46, 0.025))), ((body, "chest", (0, 0, 1.1)), ((-64, 38, 0.06), (-58, 16, 0.02), (108, 30, 0.045), (20, 12, 0.02)))):
        for a0, e0, r in PTS:
            q_ = random.Random(int(a0 * 7 + e0)); L_ = [f.stud(wt, b, o, cc, a0, e0, (r, r, r * 0.3), 0, 10)]   # splat
            for i in range(7): an = i * 0.9 + q_.uniform(-0.3, 0.3); k_ = r * q_.uniform(0.8, 1.25); L_.append(f.stud(wt, b, o, cc, a0 + math.degrees(k_ * C(an)) * 2.4, e0 + math.degrees(k_ * S(an)) * 2.4, (r * q_.uniform(0.35, 0.6),) * 2 + (r * 0.24,), 0, 7))
            if r > 0.04: L_ += [f.seam(wt, b, o, cc, [(a0 + q, e0), (a0 + q * 1.2, e0 - L)], 0.013, 6, 6, 0.0) for q, L in ((-5, 26), (7, 17))]
            f.fuse(wt, b, L_, max(0.006, r * 0.16), 2, 260 if r > 0.04 else 90)
    # the lodger
    f.bone("bird", (-0.02, -0.2, 1.755), (-0.02, -0.3, 1.95), "head"); f.bone("bhead", (-0.02, -0.245, 1.86), (-0.02, -0.29, 1.95), "bird"); gr, bg = f.mat("#8b93a6", "feather", tag="1"), f.mat("#6b7388", "feather"); f.grad(gr, "#3f9b86", (0, 0, 1.845), (0, 0, 1.885), 0.9); f.grad(gr, "#8b93a6", (0, 0, 1.9), (0, 0, 1.92), 1); nest = f.mat("#a2793f", "coat")
    for k in range(3): f.ring(nest, "head", (-0.01, -0.17, 1.752 + 0.02 * k), 0.085 + 0.018 * k, 0.019, (4 * (-1) ** k, 5 * (k - 1), 40 * k), 14, 5, wave=lambda a, k=k: 0.007 * S(5 * a + k))
    for i in range(9): a = i * 0.7 + 0.2; f.tube(nest, "head", [(-0.01 + 0.07 * C(a), -0.17 + 0.07 * S(a), 1.77), (-0.01 + 0.13 * C(a + 0.4), -0.17 + 0.13 * S(a + 0.4), 1.79 + 0.01 * (i % 3)), (-0.01 + 0.18 * C(a + 0.6), -0.17 + 0.18 * S(a + 0.6), 1.775 + 0.02 * (i % 2))], 0.006, 4)
    f.fuse(gr, "bird", [B(gr, "bird", (-0.01, -0.16, 1.82), (0.07, 0.1, 0.062)), B(gr, "bird", (-0.01, -0.215, 1.85), (0.05, 0.05, 0.055)), f.tube(gr, "bird", [(-0.01, -0.1, 1.82), (-0.01, 0.0, 1.835), (-0.01, 0.07, 1.84)], [0.05, 0.04, 0.03], 7, 0.35)], 0.013, 2, 260); f.ball(gr, "bhead", (-0.01, -0.245, 1.912), (0.044, 0.05, 0.044), seg=11); f.lathe(f.mat("#e79a3c", "china"), "bhead", [(0.015, 0), (0.011, 0.02), (0.0, 0.045)], (-0.01, -0.288, 1.905), (100, 0, 0), 7)
    for s, _ in SIDES: f.ball(bg, "bird", (-0.01 + s * 0.062, -0.14, 1.825), (0.02, 0.085, 0.043), (-8, 0, s * 6), 8); f.ball(f.mat("#ff8a1f", "eye"), "bhead", (-0.01 + s * 0.037, -0.262, 1.92), 0.0135, seg=8); f.ball(dk, "bhead", (-0.01 + s * 0.044, -0.268, 1.921), 0.0085, seg=6)

    wings = lambda a, b: {**{"wing" + n: {"r": (0, -s * a, s * b)} for s, n in SIDES}, **{"tip" + n: {"r": (0, -s * a * 0.5, s * b * 0.6)} for s, n in SIDES}}
    tail = lambda t, k, a: {"tail1": {"r": (0, 0, a * sin(t, k))}, "tail2": {"r": (0.5 * a * sin(t, k, 0.2), 0, a * 1.4 * sin(t, k, -0.15))}}
    peck = lambda t, k, a: {"bhead": {"r": (a * max(0, sin(t, k)), 0, 0), "l": (0, -0.012 * max(0, sin(t, k)), 0)}}

    def idle(t):   # sits it out like stone, then remembers that it can move; the lodger looks the other way
        l = hold(t, 0.35, 0.6, 0.06); br = sin(t, 2); turn = curve(t, (0, 0), (0.1, 0), (0.13, 1), (0.3, 1), (0.33, -1), (0.62, -1), (0.65, 0), (1, 0))
        return add({"root": {"r": (4, 0, 0)}, "chest": {"r": (3 + 1.4 * br, 0, 5 * l), "s": (1 + 0.012 * br, 1 + 0.018 * br, 1)}, "head": {"r": (-4 - 1.5 * br, 5 * l, 24 * l - 9 * sin(t))}, "jaw": {"r": (5 + 4 * max(0, sin(t, 3)) * l, 0, 0)}, "armR": {"r": (3 * br, 0, 0)}, "armL": {"r": (3 * sin(t, 2, 0.2), 0, 0)}, "chain": {"r": (6 * sin(t, 4, 0.1), 6 * sin(t, 2), 0)}, "foreL": {"r": (-6 * abs(sin(t, 4)), 0, 0)}, "club": {"r": (3 * sin(t, 2, 0.1), 0, 0)}, "earL": {"r": (0, 0, 12 * hold(t, 0.7, 0.78, 0.01) * sin(t, 18))}, "earR": {"r": (0, 0, 12 * hold(t, 0.2, 0.27, 0.01) * sin(t, 18))}, "bird": {"r": (0, 0, 8 * turn)}, "bhead": {"r": (0, 0, 62 * turn)}}, wings(4 * br, 6 * br), tail(t, 2, 9), f.look(blinks(t, 0.33, 0.63, 0.9), 0, 16 * l))
    walk = lambda t: add({"root": {"l": (0.03 * sin(t), 0, 0.03 * abs(sin(t))), "r": (8, 7 * sin(t), 4 * sin(t))}, "chest": {"r": (4, -3 * sin(t), 8 * sin(t))}, "head": {"r": (-11 + 3 * sin(t, 2), -4 * sin(t), -8 * sin(t))}, "jaw": {"r": (5, 0, 0)}, "armL": {"r": (24 * sin(t), 0, 0)}, "armR": {"r": (-18 * sin(t), 0, 0)}, "chain": {"r": (20 * sin(t, 1, 0.2), 8 * sin(t, 2), 0)}, "club": {"r": (8 * sin(t, 1, 0.2), 0, 0)}, "bird": {"r": (3 * sin(t, 2), 6 * sin(t), 0)}}, strides(t, 30, 0.03), wings(8 * sin(t, 2), 8), tail(t, 1, 14), peck(t, 2, 16), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.13 * abs(sin(t))), "r": (22, 7 * sin(t), 5 * sin(t))}, "chest": {"r": (8, 0, 10 * sin(t))}, "head": {"r": (-28, 0, -8 * sin(t))}, "jaw": {"r": (15, 0, 0)}, "armL": {"r": (44 * sin(t), 0, 0)}, "armR": {"r": (-34 * sin(t) - 10, 0, 0)}, "chain": {"r": (34 * sin(t, 1, 0.2), 12 * sin(t, 2), 0)}, "club": {"r": (14 * sin(t, 1, 0.2), 0, 0)}, "bird": {"r": (-14 + 6 * sin(t, 2), 0, 0), "l": (0, 0, 0.02 * abs(sin(t)))}}, strides(t, 46, 0.05), wings(26 * sin(t, 1), 14), tail(t, 1, 18), {"tail1": {"r": (-20, 0, 0)}}, f.look(0, wide=8))

    def atk(t):   # the balcony goes up, the balcony comes down. The bird saw it coming
        k = STRIKE(t); u, d = max(0, k), max(0, -k)
        return add({"root": {"r": (-10 * u + 20 * d, 0, 12 * u - 10 * d), "l": (0, 0.04 * u - 0.12 * d, 0.08 * u)}, "chest": {"r": (-10 * u + 16 * d, 0, 18 * u - 18 * d)}, "head": {"r": (10 * u - 26 * d, 0, -22 * u + 20 * d)}, "jaw": {"r": (8 + 20 * d + 6 * u, 0, 0)}, "armR": {"r": (-138 * u - 30 * d, 0, 0)}, "foreR": {"r": (-16 * u + 40 * d, 0, 0)}, "club": {"r": (-6 * u + 24 * d, 0, 0)}, "armL": {"r": (-40 * u + 30 * d, 0, -14 * u)}, "bird": {"l": (0, 0, 0.05 * u + 0.16 * d), "r": (-10 * d, 0, 0)}, "legL": {"r": (-14 * u + 6 * d, 0, 0)}, "shinL": {"r": (12 * u, 0, 0)}, "legR": {"r": (12 * u - 4 * d, 0, 0)}}, wings(34 * u - 26 * d, 10 * u), tail(t, 1, 12), f.look(0, wide=14 * abs(k)))
    basics(f, "root", idle, walk, run, atk, lambda t, k: add(wings(24 * k, 0), {"bird": {"l": (0, 0, 0.1 * max(0, k))}, "jaw": {"r": (18 * k, 0, 0)}, "armL": {"r": (-34 * k, 0, 0)}}), wt=1.1, rt=0.66)
    return f


def orc():
    """Brick brute: a corner of the old quarter that got up. The ground floor is still let."""
    f = Fig("orc", 2.15); f.face = 0.76; f.small = 50; f.webp = 28; f.most = 9700; f.room = 8; B = lambda m, b, *a: f.ball(m, b, *a); rn = random.Random(7)
    f.bone("root", (0, 0.05, 0.66), (0, 0.04, 1.0)); f.bone("chest", (0, 0.04, 0.98), (0, 0, 1.5), "root"); f.bone("head", (0, -0.2, 1.52), (0, -0.36, 1.85), "chest"); f.bone("jaw", (0, -0.24, 1.55), (0, -0.55, 1.48), "head")
    K_ = lambda nm, c, r, col="#9c3c28", amt=-0.12: f.mat(col, bricks(nm, c, r, amt))
    bt, bh, soft_ = K_("bkT", (0, 0.05), 0.45), K_("bkH", (0, -0.24), 0.26, "#a8442c"), f.mat("#8e3320", "asphalt")
    lime = f.mat("#d8ccb2", "gstone", tag="q"); conc = f.mat("#a5a39b", "gstone", tag="c"); iron = f.mat("#2c2f38", "paint", 0, 0.4); cop = f.mat("#4f9f86", "paint", 0, 0.5); terra = f.mat("#c9643a", "asphalt")
    body = f.fuse(bt, ["root", "chest"], [f.box(bt, "chest", (0, 0.04, 1.27), (1.06, 0.7, 0.72), (0, 0, 0), 0.17, 3), f.box(bt, "root", (0, 0.03, 0.88), (0.84, 0.62, 0.46), (0, 0, 0), 0.13, 3), f.box(bt, "chest", (0, 0.13, 1.5), (1.2, 0.56, 0.36), (0, 0, 0), 0.14, 3), f.box(bt, "chest", (0, 0.24, 1.55), (0.7, 0.4, 0.34), (-8, 0, 0), 0.14, 3), B(bt, "root", (0, -0.12, 1.02), (0.4, 0.3, 0.28))], 0.034, 4, 820)
    f.soft(bt, bh); ax = (0, 0.04)
    f.strap(lime, "root", body, ax, [(-181, 0.85), (-120, 0.85), (-60, 0.85), (0, 0.85), (60, 0.85), (120, 0.85), (181, 0.85)], 0.034, 0.03, 34)   # the string course: a belt
    for i in range(9): a = -80 + 20 * i; p, n = f.hit(body, ax, a, 0.795, 0.012); f.box(lime, "root", p, (0.05, 0.05, 0.06), (0, 0, math.degrees(math.atan2(n.x, -n.y))), 0.012)   # ... with dentils
    for i in range(25):   # bricks that have worked themselves loose
        a, z = rn.uniform(0, 360), rn.choice((1.0, 1.085, 1.17, 1.25, 1.33, 1.42, 1.5, 1.58)); fr = abs((a + 180) % 360 - 180)
        if fr < 58 and z < 1.5: continue
        p, n = f.hit(body, ax, a, z, 0.002)
        if n.z > 0.75: continue
        f.box(f.mat(rn.choice(("#c25a3a", "#9c3a27", "#d0764a", "#8a3a30")), "asphalt"), "chest" if z > 1.0 else "root", p, (0.17, 0.07, 0.068), (0, 0, math.degrees(math.atan2(n.x, -n.y)) + rn.uniform(-5, 5)), 0.014)
    # number and window, the left breast; a poster on the right
    lit, glass, wood, ink = f.mat("#ffcf66", "glow", 0.5), f.mat("#27424f", "wet"), f.mat("#f4efe0", "paint", 0, 0.5), f.mat("#2a2230", "rubber")
    wx, wz = -0.27, 1.3; y = f.hit(body, (wx, 0.04), 0, wz)[0].y + 0.004; b = "chest"
    f.box(lime, b, (wx, y - 0.012, wz + 0.215), (0.4, 0.08, 0.07), (0, 0, 0), 0.015); f.box(lime, b, (wx, y - 0.025, wz - 0.185), (0.42, 0.11, 0.045), (0, 0, 0), 0.014)
    f.box(lit, b, (wx, y, wz), (0.25, 0.02, 0.33), bevel=0)
    for sx in (-0.13, 0.13): f.box(wood, b, (wx + sx, y - 0.02, wz), (0.035, 0.045, 0.35), bevel=0.008)
    for z_, w_ in ((wz + 0.165, 0.035), (wz - 0.155, 0.035), (wz + 0.02, 0.026)): f.box(wood, b, (wx, y - 0.02, z_), (0.27, 0.045, w_), bevel=0.007)
    f.box(wood, b, (wx, y - 0.016, wz), (0.02, 0.03, 0.33), bevel=0.004)
    cur = f.mat("#d63a5a", "gcloth"); f.soft(cur); [f.sheet(cur, b, [[(wx + s * (0.118 - j * 0.03 * (1 - 0.55 * abs(i - 1.5) / 1.5)), y - 0.014 - 0.006 * (j % 2), wz + 0.15 - 0.1 * i) for j in range(4)] for i in range(4)], 0.006) for s in (-1, 1)]
    f.bone("cat", (wx + 0.05, y - 0.01, wz - 0.14), (wx + 0.05, y - 0.01, wz), "chest"); cx, cy, cz = wx + 0.055, y - 0.03, wz - 0.105   # the tenant
    f.ball(ink, "cat", (cx, cy, cz), (0.048, 0.02, 0.05), seg=10); f.ball(ink, "cat", (cx, cy - 0.006, cz + 0.06), (0.036, 0.022, 0.031), seg=10)
    for s in (-1, 1): f.tube(ink, "cat", [(cx + s * 0.02, cy - 0.005, cz + 0.075), (cx + s * 0.026, cy - 0.005, cz + 0.09), (cx + s * 0.03, cy - 0.005, cz + 0.11)], [0.016, 0.011, 0.001], 5); f.ball(f.mat("#b8ff5a", "glow", 1), "cat", (cx + s * 0.014, cy - 0.026, cz + 0.064), (0.0075, 0.004, 0.009), seg=6)
    f.box(f.mat("#2f7a4a", "paint"), b, (wx, y - 0.085, wz - 0.225), (0.36, 0.09, 0.085), (0, 0, 0), 0.015, taper=(1.06, 1.15)); lf = f.mat("#4a8230", "leaf", tag="1"); lf2 = f.mat("#74a53c", "leaf", tag="2"); red = f.mat("#ff4f6a", "leaf"); yl = f.mat("#ffd23f", "leaf")
    for i in range(11): p = Vector((wx - 0.16 + 0.032 * i, y - 0.1 - 0.03 * (i % 2), wz - 0.175 + 0.022 * (i % 3))); f.leaf(lf if i % 2 else lf2, b, p, Vector((rn.uniform(-0.5, 0.5), -1, 0.5)), rn.uniform(0, 360), 0.05)
    for i in range(6): p = Vector((wx - 0.14 + 0.056 * i, y - 0.135, wz - 0.15 + 0.022 * (i % 2))); f.leaf(red if i % 3 else yl, b, p, Vector((0.1, -1, 0.35)), i * 33, 0.026, tuple((S(k * PI / 5) * (0.8 if k % 2 else 1.25), C(k * PI / 5) * (0.8 if k % 2 else 1.25)) for k in range(10))); f.ball(yl if i % 3 else ora_(f), b, p + Vector((0, -0.01, 0.003)), 0.0095, seg=5, rings=4)
    pap = f.mat("#f3e6c4", "paper", tag="po"); f.strap(pap, ["root", "chest"], body, (0.24, 0.04), [(3, 1.33), (3, 1.2), (3, 1.05)], 0.14, 0.007, 7, 5); f.parts[-1]["keep"] = 1; red_ = f.mat("#cf2f3a", "gcloth", tag="po"); _words(f, red_, ["root", "chest"], body, (0.24, 0.04), "WANTED", 4.5, 1.275, 0.07, 0.013); _words(f, ink, ["root", "chest"], body, (0.24, 0.04), "PEACE\nAND QUIET", 2.5, 1.18, 0.05, 0.013)
    # head: brick, with a stone brow and a doorstep for a chin
    hc = (0, -0.27, 1.76); head = f.fuse(bh, "head", [f.box(bh, "head", (0, -0.26, 1.8), (0.56, 0.46, 0.36), (0, 0, 0), 0.13, 3), f.box(bh, "head", (0, -0.2, 1.62), (0.48, 0.4, 0.2), (0, 0, 0), 0.08, 2)], 0.028, 3, 480)
    f.ball(f.mat("#3a1220", "wet"), "head", (0, -0.36, 1.585), (0.22, 0.16, 0.06), seg=14)
    f.fuse(lime, "jaw", [f.box(lime, "jaw", (0, -0.36, 1.5), (0.58, 0.4, 0.13), (-4, 0, 0), 0.045, 2), f.box(lime, "jaw", (0, -0.52, 1.485), (0.26, 0.12, 0.13), (0, 0, 0), 0.04, 2)], 0.02, 2, 300, 0.01, 10)
    for x, h_, w_ in ((-0.2, 0.12, 0.075), (-0.095, 0.06, 0.07), (0.0, 0.055, 0.07), (0.1, 0.065, 0.07), (0.205, 0.105, 0.075)): f.box(f.mat("#fbf1da", "china"), "jaw", (x, -0.535 + 0.35 * x * x, 1.555 + h_ / 2), (w_, 0.06, h_ + 0.02), (0, x * 30, x * 40), 0.017, taper=(0.8, 0.8))
    for s, n in SIDES:
        f.box(lime, "head", (s * 0.155, -0.51, 1.915), (0.3, 0.13, 0.085), (0, s * -15, s * 7), 0.025, 2); f.eye2(n, "head", (s * 0.135, -0.455, 1.8), 0.093, f.mat("#8c3a2a", "asphalt"), "#58b82e", s * 6, -2, 0.46, 50, -34, s * -10, white="#fbf3dc", low=f.mat("#a34a34", "asphalt"))
        e = "ear" + n; f.bone(e, (s * 0.29, -0.2, 1.8), (s * 0.4, -0.2, 1.85), "head"); f.box(iron, e, (s * 0.295, -0.22, 1.8), (0.03, 0.09, 0.12), (0, 0, 0), 0.01); f.tube(iron, e, [(s * 0.3, -0.22, 1.8), (s * 0.36, -0.22, 1.83), (s * 0.375, -0.22, 1.9)], 0.013, 5)   # wall lamps for ears
        f.lathe(iron, e, [(0.0, 0.05), (0.02, 0.04), (0.065, 0.0), (0.068, -0.012), (0.05, -0.012)], (s * 0.375, -0.22, 1.92), seg=10); f.lathe(f.mat("#ffcf6a", "glow", 0.75), e, [(0.052, 0), (0.045, -0.07), (0.03, -0.09), (0, -0.09)], (s * 0.375, -0.22, 1.908), seg=10); f.ring(iron, e, (s * 0.375, -0.22, 1.84), 0.047, 0.007, seg=10)
    f.box(lime, "head", (0, -0.53, 1.8), (0.105, 0.14, 0.2), (8, 0, 0), 0.028, 2, taper=(0.72, 0.7)); f.box(lime, "head", (0, -0.555, 1.715), (0.16, 0.13, 0.06), (0, 0, 0), 0.024, 2)   # the keystone: a nose
    # ivy where others have hair, and up one leg and over the shoulder
    def twig(o, cc, bone, path, n, k, r, seed, spread=0.7):
        q = random.Random(seed); P = [f.hit(o, cc, a, e, 0.008) for a, e, _ in spline([(a, e, 0) for a, e in path], n)]; f.tube(f.mat("#6b5433", "wood"), bone, [p for p, _ in P], r, 4)
        for i, (p, nn) in enumerate(P):
            for j in range(2): s = nn.cross(Vector((q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-1, 1)))).normalized(); f.leaf(lf if q.random() < 0.6 else lf2, bone, p + s * k * spread * q.uniform(0.3, 1.1) + nn * q.uniform(0.004, 0.022), nn + s * 0.35, q.uniform(0, 360), k * q.uniform(0.75, 1.2))
    f.bone("hair", (0, -0.24, 1.96), (0, -0.2, 2.15), "head"); q = random.Random(3)
    for i in range(36): t = i / 35; y_ = -0.46 + 0.5 * t; h_ = 0.055 + 0.12 * S(PI * min(1, t * 1.15 + 0.12)) ** 0.8; k = q.random(); p = Vector((q.uniform(-1, 1) * 0.085 * (1 - 0.6 * k), y_, 1.965 + h_ * k - 0.12 * max(0, t - 0.75) * 2)); f.leaf(lf if i % 3 else lf2, "hair", p, Vector((p.x * 9 + q.uniform(-0.3, 0.3), q.uniform(-0.7, 0.4), 0.35 + k)), q.uniform(0, 360), 0.07 * q.uniform(0.8, 1.25))
    f.tube(lf, "hair", [(0.02, -0.33, 1.98), (0.03, -0.35, 2.09), (0.05, -0.37, 2.15)], 0.007, 4); dai = f.mat("#dcd8cc", "leaf"); f.leaf(dai, "hair", Vector((0.05, -0.375, 2.15)), Vector((0.1, -1, 0.5)), 0, 0.042, tuple((S(k * PI / 7) * (0.45 if k % 2 else 1), C(k * PI / 7) * (0.45 if k % 2 else 1)) for k in range(14))); f.ball(yl, "hair", (0.051, -0.39, 2.158), 0.015, seg=7)
    twig(body, ax, ["root", "chest"], [(74, 0.95), (60, 1.12), (72, 1.28), (54, 1.4), (66, 1.52)], 11, 0.075, 0.009, 5); twig(body, ax, ["root", "chest"], [(150, 1.0), (165, 1.2), (150, 1.38), (172, 1.5)], 10, 0.08, 0.009, 9); twig(body, ax, "root", [(74, 0.95), (100, 0.9), (150, 1.0)], 6, 0.07, 0.009, 11)
    # the chimney, still in use
    cb = K_("bkC", (0.42, 0.16), 0.13, "#a9432e"); f.box(cb, "chest", (0.42, 0.16, 1.8), (0.24, 0.24, 0.42), bevel=0.012); f.box(lime, "chest", (0.42, 0.16, 1.98), (0.3, 0.3, 0.05), bevel=0.014); f.box(cb, "chest", (0.42, 0.16, 2.02), (0.27, 0.27, 0.05), bevel=0.01)
    f.bone("pot", (0.42, 0.16, 2.04), (0.42, 0.16, 2.2), "chest"); f.ring(terra, "pot", (0.42, 0.16, 2.14), 0.068, 0.014, seg=14); f.lathe(terra, "pot", [(0.075, 0.0), (0.062, 0.03), (0.058, 0.1), (0.045, 0.1), (0.045, 0.03)], (0.42, 0.16, 2.04), seg=14)
    sm = f.mat("#cfd2d8", "paper", tag="sm")
    f.soft(sm); SM = [Vector((-0.28 + 0.28 * i, 0.08, 1.25)) for i in range(3)]   # waits inside the chest: the puffs come out by the clips alone, so the height stays right
    for i, r in enumerate((0.055, 0.07, 0.085)):
        bn = f"smoke{i}"; f.bone(bn, SM[i], SM[i] + Vector((0, 0, 0.1)), "pot"); c = SM[i] + Vector((8 + 3 * i, 0, 0)) + f.FAR
        f.fuse(sm, bn, [f.ball(sm, bn, c + Vector((x, y, z)) * r, r * q, seg=10) for x, y, z, q in ((0, 0, 0, 1), (0.8, 0.1, 0.3, 0.7), (-0.75, 0.2, 0.25, 0.66), (0.1, -0.6, 0.55, 0.62), (-0.1, 0.65, 0.4, 0.66), (0.15, 0.1, 0.9, 0.62), (-0.3, -0.5, -0.3, 0.6))], r * 0.17, 1, 130)
    f.away = {f"smoke{i}": 8 + 3 * i for i in range(3)}
    # a downpipe for braces
    pth = [(-118, 1.6), (-112, 1.45), (-116, 1.25), (-110, 1.05), (-112, 0.9)]; P = [f.hit(body, ax, a, z, 0.05)[0] for a, z in pth]; f.curl(cop, ["root", "chest"], P, 0.036, 13, 9)
    for i in (1, 2, 3): f.ring(iron, "chest", P[i], 0.042, 0.012, (0, 0, 0), 12, 4, flat=1.6)
    f.lathe(cop, "chest", [(0.04, -0.05), (0.075, 0.02), (0.09, 0.06), (0.095, 0.08), (0.07, 0.08), (0.05, 0.02)], P[0] + Vector((0, 0, 0.03)), seg=12); f.curl(cop, "root", [P[-1], P[-1] + Vector((-0.01, -0.02, -0.07)), P[-1] + Vector((-0.06, -0.05, -0.12))], [0.036, 0.038, 0.044], 5, 9)
    # arms: piers with hinges of old iron; fists of corner stone
    for s, n in SIDES:
        a, b_ = "arm" + n, "fore" + n; f.bone(a, (s * 0.6, 0.06, 1.5), (s * 0.78, 0.04, 1.12), "chest"); f.bone(b_, (s * 0.8, 0.04, 1.08), (s * 0.82, -0.1, 0.6), a); f.bone("fist" + n, (s * 0.83, -0.08, 0.68), (s * 0.83, -0.1, 0.4), b_)
        ma, mb = K_("bkA" + n, (s * 0.72, 0.06), 0.18), K_("bkF" + n, (s * 0.82, -0.03), 0.19, "#983a27"); f.soft(ma, mb)
        f.fuse(ma, a, [f.box(ma, a, (s * 0.68, 0.06, 1.47), (0.4, 0.44, 0.38), (0, s * 14, 0), 0.13, 3), f.box(ma, a, (s * 0.77, 0.05, 1.23), (0.27, 0.28, 0.34), (0, s * -8, 0), 0.07, 2)], 0.028, 3, 330); f.box(lime, a, (s * 0.7, 0.06, 1.655), (0.36, 0.42, 0.05), (0, s * 12, 0), 0.02, 2)
        f.lathe(iron, b_, [(0.0, -0.17), (0.075, -0.17), (0.085, -0.15), (0.06, -0.13), (0.06, 0.13), (0.085, 0.15), (0.075, 0.17), (0.0, 0.17)], (s * 0.8, 0.045, 1.07), (0, 90, 0), 12); [f.box(iron, a, (s * 0.8 + q_ * 0.1, 0.045, 1.13), (0.035, 0.15, 0.16), bevel=0.012) for q_ in (-1, 1)]
        f.fuse(mb, b_, [f.box(mb, b_, (s * 0.815, 0.0, 0.93), (0.29, 0.3, 0.3), (6, 0, 0), 0.07, 2), f.box(mb, b_, (s * 0.825, -0.04, 0.78), (0.36, 0.37, 0.24), (8, 0, 0), 0.08, 2)], 0.028, 3, 320); f.box(lime, b_, (s * 0.827, -0.055, 0.655), (0.4, 0.41, 0.065), (8, 0, 0), 0.022, 2)
        h_ = "fist" + n; fx, fy, fz = s * 0.83, -0.1, 0.49; f.box(lime, h_, (fx, fy + 0.03, fz + 0.02), (0.3, 0.27, 0.27), (4, 0, 0), 0.04)
        for i in range(4): f.box(f.mat(("#d8ccb2", "#c9bca0", "#e0d6c0", "#cfc3a8")[i], "gstone", tag="q"), h_, (fx + (i - 1.5) * 0.092, fy - 0.15, fz - 0.02 + 0.012 * (i % 2)), (0.084, 0.16, 0.25), (rn.uniform(-5, 5), 0, rn.uniform(-3, 3)), 0.026)
        f.box(f.mat("#c9bca0", "gstone", tag="q"), h_, (fx - s * 0.17, fy - 0.1, fz + 0.03), (0.1, 0.24, 0.12), (0, 0, s * 14), 0.03)
        # legs: two piers on foundations
        l, k = "leg" + n, "shin" + n; f.bone(l, (s * 0.24, 0.04, 0.7), (s * 0.27, 0.02, 0.4), "root"); f.bone(k, (s * 0.27, 0.02, 0.38), (s * 0.28, 0, 0.1), l); ml = K_("bkL" + n, (s * 0.265, 0.03), 0.19, "#923824", -0.02); f.soft(ml)
        f.fuse(ml, l, [f.box(ml, l, (s * 0.25, 0.04, 0.6), (0.36, 0.4, 0.34), bevel=0.1, seg=2), B(ml, l, (s * 0.265, 0.03, 0.42), (0.16, 0.17, 0.14))], 0.03, 3, 190); f.fuse(ml, k, [f.box(ml, k, (s * 0.27, 0.03, 0.27), (0.33, 0.35, 0.32), bevel=0.07, seg=2)], 0.03, 3, 160)
        f.box(lime, k, (s * 0.268, -0.165, 0.4), (0.2, 0.09, 0.17), (-6, 0, 0), 0.035, 2)   # knee caps
        f.box(conc, k, (s * 0.275, -0.03, 0.115), (0.42, 0.5, 0.11), bevel=0.03, seg=2); f.box(conc, k, (s * 0.28, -0.06, 0.045), (0.48, 0.62, 0.09), bevel=0.03, seg=2)
        for i in range(5): p = Vector((s * 0.28 + rn.uniform(-0.22, 0.22), rn.uniform(-0.34, 0.2), 0.085)); [f.tube(lf2 if j else lf, k, [p, p + Vector((rn.uniform(-0.02, 0.02), rn.uniform(-0.02, 0.02), 0.045)), p + Vector((rn.uniform(-0.05, 0.05), rn.uniform(-0.05, 0.05), 0.085))], [0.008, 0.006, 0.001], 3) for j in range(2)]

    puff = lambda t, k: {f"smoke{i}": {"l": tuple(Vector((0.42 + 0.04 * sin((t * k + i / 3) % 1), 0.16 + 0.16 * ((t * k + i / 3) % 1), 2.1 + 0.4 * ((t * k + i / 3) % 1))) - SM[i]), "s": 0.02 + 1.05 * S(PI * ((t * k + i / 3) % 1)) ** 0.6, "r": (0, 0, 60 * i)} for i in range(3)}
    hair = lambda t, k, a: {"hair": {"r": (a * sin(t, k), 0.7 * a * sin(t, k, 0.3), 0)}}

    def idle(t):   # breathes out dust, cracks its knuckles; the cat in the window watches
        kn = hold(t, 0.55, 0.78, 0.06); br = sin(t, 2)
        return add({"root": {"r": (2, 0, 0)}, "chest": {"r": (4 + 1.5 * br, 0, 3 * sin(t)), "s": (1 + 0.012 * br, 1 + 0.02 * br, 1 + 0.006 * br)}, "head": {"r": (-4 - 1.5 * br + 6 * kn, 5 * kn, 14 * sin(t) * (1 - kn))}, "jaw": {"r": (4 + 3 * br, 0, 0)}, "armL": {"r": (3 * br - 16 * kn, 0, 5 * kn), "l": (0, 0, 0.008 * br)}, "armR": {"r": (3 * br - 16 * kn, 0, -5 * kn), "l": (0, 0, 0.008 * br)}, "foreL": {"r": (-4 * abs(br) - 58 * kn, 0, 34 * kn)}, "foreR": {"r": (-4 * abs(br) - 58 * kn, 0, -34 * kn)}, "fistL": {"r": (0, 16 * kn * sin(t, 14), 0)}, "fistR": {"r": (0, 16 * kn * sin(t, 14, 0.5), 0)}, "cat": {"r": (0, 9 * sin(t, 2), 0), "l": (0.02 * sin(t, 1), 0, 0)}, "pot": {"r": (0, 2 * sin(t, 4), 0)}}, puff(t, 3), hair(t, 3, 4), f.look(blinks(t, 0.2, 0.5, 0.86), 6 * kn, 12 * sin(t) * (1 - kn)))
    walk = lambda t: add({"root": {"l": (0.05 * sin(t), 0, 0.05 * abs(sin(t))), "r": (4, 6 * sin(t), 4 * sin(t))}, "chest": {"r": (5, -3 * sin(t), 7 * sin(t))}, "head": {"r": (-8 + 3 * sin(t, 2), -3 * sin(t), -9 * sin(t))}, "jaw": {"r": (4 + 3 * sin(t, 2), 0, 0)}, "armL": {"r": (24 * sin(t), 0, 0)}, "armR": {"r": (-24 * sin(t), 0, 0)}, "foreL": {"r": (-10 - 10 * sin(t), 0, 0)}, "foreR": {"r": (-10 + 10 * sin(t), 0, 0)}, "pot": {"r": (0, -6 * sin(t), 0)}}, strides(t, 25, 0.05, 1.1), puff(t, 1), hair(t, 2, 6), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.12 * abs(sin(t))), "r": (16, 6 * sin(t), 6 * sin(t))}, "chest": {"r": (9, 0, 11 * sin(t))}, "head": {"r": (-22, 0, -12 * sin(t))}, "jaw": {"r": (14, 0, 0)}, "armL": {"r": (46 * sin(t), 0, 0)}, "armR": {"r": (-46 * sin(t), 0, 0)}, "foreL": {"r": (-34, 0, 0)}, "foreR": {"r": (-34, 0, 0)}, "pot": {"r": (-8, 9 * sin(t), 0)}}, strides(t, 40, 0.07, 1.2), puff(t, 1), hair(t, 1, 14), f.look(0, wide=8))

    def atk(t):   # both corner stones up over the chimney, and down
        k = STRIKE(t); u, d = max(0, k), max(0, -k)
        return add({"root": {"r": (-9 * u + 14 * d, 0, 0), "l": (0, 0.06 * u - 0.12 * d, 0.05 * u)}, "chest": {"r": (-14 * u + 22 * d, 0, 0)}, "head": {"r": (10 * u - 22 * d, 0, 0)}, "jaw": {"r": (8 + 14 * abs(k), 0, 0)}, "armL": {"r": (-128 * u - 44 * d, 0, 8 * u)}, "armR": {"r": (-128 * u - 44 * d, 0, -8 * u)}, "foreL": {"r": (-34 * u - 6 * d, 0, 16 * abs(k))}, "foreR": {"r": (-34 * u - 6 * d, 0, -16 * abs(k))}, "pot": {"l": (0, 0, 0.09 * d), "r": (0, 14 * d, 0)}, "cat": {"l": (0, 0, -0.05 * abs(k))}, "legL": {"r": (-10 * u, 0, 0)}, "shinL": {"r": (10 * u, 0, 0)}, "legR": {"r": (8 * u, 0, 0)}}, puff(t, 2), hair(t, 1, 16 * k), f.look(0, wide=14 * abs(k)))
    basics(f, "root", idle, walk, run, atk, lambda t, k: add({"pot": {"l": (0, 0, 0.07 * max(0, k)), "r": (0, 12 * k, 0)}, "armL": {"r": (-20 * k, 0, 0)}, "armR": {"r": (-20 * k, 0, 0)}, "jaw": {"r": (14 * k, 0, 0)}, "cat": {"l": (0, 0, -0.06 * max(0, k))}}, puff(t, 1)), wt=1.2, rt=0.72)
    return f


def ora_(f): return f.mat("#e88a1a", "leaf")


def alien():
    """Spitball gremlin: back row, by the window. It has eaten its homework, and here it comes."""
    f = Fig("alien", 1.6); f.face = 0.66; f.room = 7; B = lambda m, b, *a: f.ball(m, b, *a)
    f.bone("root", (0, 0.04, 0.38), (0, 0.03, 0.6)); f.bone("chest", (0, 0.03, 0.6), (0, 0, 0.8), "root"); f.bone("head", (0, 0.0, 0.8), (0, -0.05, 1.2), "chest")
    f.bone("tail1", (0, 0.22, 0.34), (0.1, 0.45, 0.2), "root"); f.bone("tail2", (0.14, 0.5, 0.2), (0.3, 0.55, 0.45), "tail1")
    sk = f.mat("#8a3fb8", "slime", tag="h"); bd = f.mat("#8a3fb8", "slime", tag="b")
    for m in (sk, bd): f.blot(m, "#a95bd6", 4, 0.52, 0.2, 0.6); f.blot(m, "#6a2a98", 7, 0.6, 0.12, 0.55); f.dots(m, "#4d1878", 9, 0.2, 0.85, 0.05); f.dots(m, "#b56fe0", 17, 0.1, 0.6, 0.06)
    f.spot(sk, "#c98be6", (0, -0.36, 0.93), (0.27, 0.2, 0.12), 0.6, 0.85); f.spot(bd, "#d9a6ec", (0, -0.24, 0.5), (0.2, 0.2, 0.22), 0.4, 0.9)
    grn, grn2 = f.mat("#6fbf26", "slime", tag="g"), f.mat("#9fdc3e", "slime", tag="g"); f.blot(grn, "#a8e048", 6, 0.52, 0.2, 0.7); f.blot(grn, "#3f8f1c", 8, 0.6, 0.12, 0.6)
    hc = (0, -0.05, 1.05); f.soft(sk)
    head = f.fuse(sk, "head", [B(sk, "head", (0, -0.03, 1.09), (0.325, 0.285, 0.265)), B(sk, "head", (0, -0.12, 0.95), (0.3, 0.23, 0.17)), B(sk, "head", (0, -0.27, 0.93), (0.13, 0.11, 0.1)), f.tube(sk, "head", [(-0.27, -0.2, 1.25), (-0.14, -0.31, 1.265), (-0.02, -0.31, 1.22)], [0.035, 0.05, 0.035], 8), f.tube(sk, "head", [(0.27, -0.2, 1.27), (0.14, -0.31, 1.3), (0.02, -0.31, 1.22)], [0.035, 0.05, 0.035], 8)], 0.019, 3, 1100)
    lid = f.mat("#7a34a6", "slime"); wart = f.mat("#a457cf", "slime")
    for a_, e_, r_ in ((150, 20, 0.022), (166, 6, 0.014), (-140, 34, 0.02), (-160, -8, 0.016), (195, 30, 0.012), (-72, 40, 0.013), (120, -14, 0.017)): f.stud(wart, "head", head, hc, a_, e_, (r_, r_, r_ * 0.6), 0, 7)
    f.eye2("L", "head", (-0.14, -0.24, 1.135), 0.108, lid, "#f2b61e", -10, -2, 0.4, 47, -42, 12, white="#fbf6e2", low=lid); f.eye2("R", "head", (0.145, -0.245, 1.14), 0.093, lid, "#f2b61e", 10, -2, 0.46, 47, -20, 8, white="#fbf6e2", low=lid)
    f.fuse(grn, "head", [B(grn, "head", (0, -0.36, 1.05), (0.062, 0.065, 0.055)), B(grn, "head", (0, -0.31, 1.1), (0.04, 0.05, 0.06)), B(grn, "head", (-0.045, -0.345, 1.035), (0.035, 0.04, 0.03)), B(grn, "head", (0.045, -0.345, 1.035), (0.035, 0.04, 0.03))], 0.013, 2, 190)   # the nose, green as ever
    lip = f.mat("#e27bbd", "slime"); f.ring(lip, "head", (0, -0.385, 0.93), 0.036, 0.022, (82, 0, 0), 16, 7, wave=lambda a: 0.004 * S(5 * a)); [f.seam(f.mat("#5a1f86", "slime"), "head", head, hc, [(s * 7, -22 + q), (s * 14, -22 + q * 2.4)], 0.005, 3, 4) for s in (-1, 1) for q in (-6, 0, 6)]
    for s, n in SIDES:   # the cheeks: a week's supply
        c = "cheek" + n; f.bone(c, (s * 0.15, -0.12, 0.94), (s * 0.3, -0.25, 0.92), "head"); ck = f.mat("#9a48c8", "slime", tag=n); f.spot(ck, "#f08cc0", (s * 0.27, -0.33, 0.93), (0.13, 0.15, 0.11), 0.9, 0.9); f.dots(ck, "#5a1f86", 13, 0.13, 0.6, 0.06); f.soft(ck)
        f.ball(ck, c, (s * 0.205, -0.2, 0.925), (0.165, 0.158, 0.145), (0, s * 10, 0), 18); f.curl(f.mat("#6f2c9c", "slime"), c, [(s * 0.115, -0.345, 0.985), (s * 0.13, -0.352, 0.93), (s * 0.12, -0.335, 0.87)], [0.004, 0.011, 0.004], 6, 5)
        e = "ear" + n; f.bone(e, (s * 0.28, 0.0, 1.08), (s * 0.5, 0, 1.15), "head"); f.bone("etip" + n, (s * 0.5, 0.04, 1.17), (s * 0.7, 0.05, 1.2), e)
        G, G2 = [], []
        for i in range(9):   # a shell, folded forward at the rim
            u = i / 8; w = 0.165 * S(PI * min(1, u * 0.86 + 0.16)) ** 0.75 * (1 - u ** 5); m = Vector((s * (0.26 + 0.5 * u), 0.02 + 0.05 * S(PI * u) + 0.03 * u, 1.06 + 0.17 * u - 0.08 * u * u)); row = []
            for j in range(7): v = j / 3 - 1; row.append(m + Vector((-s * 0.05 * v * v, -0.075 * v * v, v * w)))
            G.append(row); G2.append([m + Vector((-s * 0.03 * v * v, -0.018 - 0.05 * v * v, v * w * 0.72)) for v in (-1, -0.5, 0, 0.5, 1)])
        f.sheet(bd, [e, "etip" + n], G, 0.03); f.sheet(f.mat("#e58ac4", "slime"), [e, "etip" + n], G2[:8], 0.012); f.tube(sk, [e, "etip" + n], spline([G[i][0] for i in range(9)] + [G[i][6] for i in range(7, -1, -1)], 26), 0.018, 6)
        if s > 0: f.ring(f.mat("#ffc83a", "gold"), "etip" + n, G[6][0] + Vector((0, 0, -0.02)), 0.027, 0.0065, (0, 90, 30), 12, 4)
        # the big curls
        b = "curl" + n; f.bone(b, (s * 0.12, 0.0, 1.31), (s * 0.2, 0, 1.5), "head")
        Q = [(s * 0.09, 0.0, 1.27)] + [(s * (0.2 + 0.125 * (1 - 0.8 * u) * C(PI + 0.25 - u * 3.0 * PI)), -0.1 * u, 1.45 + 0.125 * (1 - 0.8 * u) * S(PI + 0.25 - u * 3.0 * PI)) for u in [i / 29 for i in range(30)]]
        f.soft(grn, grn2); f.tube(grn, b, Q, lerps([0.066, 0.06, 0.05, 0.04, 0.03, 0.018], len(Q)), 9)
        Q = [(s * 0.21, -0.08, 1.25)] + [(s * (0.335 + 0.062 * (1 - 0.75 * u) * C(PI - 0.4 - u * 2.6 * PI)), -0.1 - 0.02 * u, 1.31 + 0.062 * (1 - 0.75 * u) * S(PI - 0.4 - u * 2.6 * PI)) for u in [i / 13 for i in range(14)]]; f.tube(grn2, b, Q, lerps([0.034, 0.03, 0.02, 0.011], len(Q)), 7)
    f.bone("tuft", (0, -0.05, 1.33), (0, -0.1, 1.5), "head")
    for x, y, h_, d in ((0.0, -0.14, 0.1, -1), (-0.05, -0.02, 0.13, -1), (0.05, 0.0, 0.12, 1), (0.0, 0.1, 0.11, 1), (-0.1, 0.12, 0.08, -1), (0.1, 0.13, 0.08, 1)): f.tube(grn2 if h_ > 0.115 else grn, "tuft", [(x, y, 1.3)] + [(x + d * (0.04 + 0.045 * (1 - 0.7 * u) * C(PI - 0.3 - u * 2.4 * PI)), y - 0.02 * u, 1.31 + h_ * 0.6 + 0.045 * (1 - 0.7 * u) * S(PI - 0.3 - u * 2.4 * PI)) for u in [i / 9 for i in range(10)]], lerps([0.032, 0.028, 0.02, 0.01], 11), 7)
    # a pencil behind the ear, chewed
    pc = f.mat("#ffc21a", "paint", 0, 0.1); rot = (0, 78, 28); m = f.M((0.315, -0.1, 1.235), (76, 0, -16)); P = lambda z: tuple(m @ Vector((0, 0, z))); f.lathe(pc, "head", [(0.019, -0.2), (0.019, 0.17)], P(0), (76, 0, -16), 6); f.lathe(f.mat("#efc894", "wood"), "head", [(0.019, 0.17), (0.007, 0.215)], P(0), (76, 0, -16), 6); f.lathe(f.mat("#2a2230", "rubber"), "head", [(0.008, 0.212), (0.0, 0.235)], P(0), (76, 0, -16), 6); f.lathe(f.mat("#c4ccd6", "chrome"), "head", [(0.021, -0.225), (0.021, -0.195)], P(0), (76, 0, -16), 8); f.lathe(f.mat("#ff7b8f", "rubber"), "head", [(0.0, -0.262), (0.014, -0.258), (0.019, -0.24), (0.019, -0.222)], P(0), (76, 0, -16), 8)
    # body in shorts, one brace, a tie from a school that would rather not be named
    body = f.fuse(bd, ["root", "chest"], [B(bd, "root", (0, -0.01, 0.46), (0.235, 0.215, 0.19)), B(bd, "chest", (0, 0.01, 0.65), (0.185, 0.165, 0.16)), B(bd, "chest", (0, 0.0, 0.78), (0.13, 0.12, 0.09)), B(bd, "chest", (-0.17, 0.02, 0.7), 0.085), B(bd, "chest", (0.17, 0.02, 0.7), 0.085), B(bd, "root", (0, -0.09, 0.48), (0.18, 0.15, 0.16))], 0.022, 4, 560)
    ax = (0, 0.0); den = f.mat("#33689c", "gcloth", tag="d"); f.blot(den, "#5a8fc0", 5, 0.52, 0.2, 0.7); f.blot(den, "#234a73", 8, 0.6, 0.1, 0.6); thr = f.mat("#ffb347", "cloth"); f.soft(den)
    f.lathe(den, "root", [(0.236, 0.10), (0.258, 0.09), (0.262, 0.03), (0.25, -0.05), (0.2, -0.11), (0.1, -0.14), (0.0, -0.145)], (0, -0.012, 0.4), (-4, 0, 0), 26, (1, 0.94, 1)); f.ring(den, "root", (0, -0.012, 0.495), 0.247, 0.016, (-4, 0, 0), 26, 5, (1, 0.94, 1)); f.ring(thr, "root", (0, -0.012, 0.462), 0.2625, 0.003, (-4, 0, 0), 26, 3, (1, 0.94, 1))
    f.strap(den, ["root", "chest"], body, ax, [(24, 0.5), (22, 0.62), (30, 0.72), (60, 0.765)], 0.03, 0.013, 8); f.strap(den, ["root", "chest"], body, ax, [(165, 0.5), (150, 0.62), (130, 0.72), (100, 0.765)], 0.03, 0.013, 8); p, n_ = f.hit(body, ax, 23, 0.545, 0.02); f.ball(f.mat("#ffc83a", "gold"), "root", p, (0.024, 0.012, 0.024), (0, 0, 20), 10)
    tie = f.mat("#c3283c", "gcloth", tag="t"); f.bars(tie, "#ffd23f", (0, 0, 15), 0.45, 0.12, 1, 0.0); f.bone("tie", (0, -0.13, 0.78), (0.02, -0.25, 0.55), "chest"); f.ring(tie, "chest", (0, -0.005, 0.79), 0.125, 0.02, (8, 0, 0), 20, 5); f.ball(tie, "tie", (0.0, -0.145, 0.775), (0.034, 0.028, 0.034), seg=9)
    f.sheet(tie, "tie", [[(0.012 * i / 4 + x * w, y - 0.012 * (1 - abs(x)), z) for x in (-1, 0, 1)] for i, (z, y, w) in enumerate(((0.765, -0.16, 0.02), (0.69, -0.205, 0.034), (0.6, -0.25, 0.042), (0.545, -0.268, 0.046), (0.51, -0.272, 0.004)))], 0.012)
    pt = f.mat("#e8a13a", "gcloth"); p, n_ = Vector((-0.125, -0.228, 0.4)), Vector((-0.4, -1, 0)); f.box(pt, "root", p, (0.09, 0.014, 0.085), (4, 8, -26), 0.006); [f.tube(thr, "root", [p + Vector((x * 0.9 - 0.008, -0.012 + 0.45 * x, z + 0.0)), p + Vector((x * 0.9, -0.016 + 0.45 * x, z)), p + Vector((x * 0.9 + 0.012, -0.012 + 0.45 * x, z))], 0.0035, 4) for x, z in ((-0.045, 0.02), (-0.045, -0.02), (0.045, 0.02), (0.045, -0.02))]
    # the ammunition: a satchel of exercise books, chewed into shape
    pap = f.mat("#f4f1e6", "paper", tag="n"); f.bars(pap, "#6fa3dc", (3, 2, 34), 0.72, 0.12, 0.9, 0.25, 4); f.blot(pap, "#d9e2b8", 6, 0.6, 0.1, 0.6)
    def wad(bone, c, r, tris=110, seed=0): q = random.Random(seed); return f.fuse(pap, bone, [f.ball(pap, bone, c, r, seg=9)] + [f.ball(pap, bone, Vector(c) + Vector((q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-1, 1))).normalized() * r * 0.45, r * q.uniform(0.6, 0.72), seg=7) for _ in range(5)], r * 0.24, 0, tris, r * 0.35, 1.1 / r)
    f.bone("bag", (-0.24, 0.02, 0.6), (-0.3, -0.02, 0.35), "root"); red = f.mat("#d9482b", "gcloth", tag="s"); f.blot(red, "#a83018", 6, 0.56, 0.12, 0.7); lea = f.mat("#7a4524", "wood"); bx = (-0.31, -0.02, 0.4); rt = (0, 6, 78)
    f.box(red, "bag", bx, (0.25, 0.13, 0.2), rt, 0.035, 2, taper=(1.05, 1.15)); M_ = f.M(bx, rt); f.box(red, "bag", tuple(M_ @ Vector((0, -0.075, 0.0))), (0.2, 0.03, 0.1), rt, 0.012); [f.box(lea, "bag", tuple(M_ @ Vector((x, -0.093, 0.02))), (0.026, 0.012, 0.12), rt, 0.005) for x in (-0.06, 0.06)]; f.box(red, "bag", tuple(M_ @ Vector((0, 0.09, 0.13))), (0.25, 0.02, 0.14), (-20, 6, 78), 0.008)
    [f.ball(f.mat("#c4ccd6", "chrome"), "bag", tuple(M_ @ Vector((x, -0.102, -0.02))), 0.011, seg=6) for x in (-0.06, 0.06)]
    for i, (x, y, z, r) in enumerate(((-0.075, -0.01, 0.115, 0.05), (0.01, 0.0, 0.125, 0.058), (0.08, -0.015, 0.11, 0.046), (-0.03, -0.03, 0.165, 0.042), (0.05, 0.02, 0.165, 0.04))): wad("bag", tuple(M_ @ Vector((x, y, z))), r, 90, i)
    f.strap(lea, ["root", "chest"], body, ax, [(-62, 0.52), (-30, 0.62), (8, 0.7), (40, 0.77)], 0.018, 0.02, 9); f.strap(lea, ["root", "chest"], body, ax, [(-100, 0.52), (-140, 0.62), (-190, 0.7), (-250, 0.775)], 0.018, 0.02, 9)
    # the straw: a bendy one, with stripes and range
    f.bone("straw", (0, -0.36, 0.93), (0, -0.8, 0.95), "head"); sw = f.mat("#fff7ec", "plastic", tag="sw"); f.bars(sw, "#f0384a", (4, 15, 6), 0.0, 0.08, 1, 0.0); f.tube(sw, "straw", [(0, -0.35, 0.928), (0, -0.44, 0.925), (0, -0.5, 0.922)], 0.026, 9); f.tube(sw, "straw", [(0, -0.6, 0.932), (0, -0.74, 0.955), (0, -0.9, 0.98)], 0.026, 9)
    for i in range(6): f.ring(f.mat("#ffd9d2", "plastic"), "straw", (0, -0.505 - 0.018 * i, 0.921 + 0.0016 * i), 0.024, 0.009, (90 - i, 0, 0), 12, 4)
    f.ring(sw, "straw", (0, -0.9, 0.98), 0.024, 0.0065, (81, 0, 0), 12, 4); f.ball(f.mat("#2a1430", "wet"), "straw", (0, -0.897, 0.9795), (0.0225, 0.006, 0.0225), (-9, 0, 0), 9)
    f.bone("shot", (0, -0.9, 0.98), (0, -1.0, 0.99), "straw"); f.away = {"shot": 9}; q_ = Vector((9, 0, 0)) + f.FAR; wad("shot", q_ + Vector((0, -0.925, 0.984)), 0.044, 130, 11); goo = f.mat("#c9f07a", "wet"); f.ball(goo, "shot", q_ + Vector((0.012, -0.955, 1.008)), (0.022, 0.016, 0.02), seg=8); f.curl(goo, "shot", [q_ + Vector(v) for v in ((0.01, -0.93, 0.95), (0.012, -0.932, 0.915), (0.012, -0.932, 0.89))], [0.014, 0.006, 0.011], 6, 6)
    # arms: one works the straw, one has the next round ready
    f.bone("armR", (0.19, 0.02, 0.72), (0.37, -0.16, 0.6), "chest"); f.bone("foreR", (0.37, -0.18, 0.6), (0.06, -0.62, 0.85), "armR"); f.bone("armL", (-0.19, 0.02, 0.72), (-0.38, -0.05, 0.62), "chest"); f.bone("foreL", (-0.39, -0.06, 0.61), (-0.46, -0.3, 0.78), "armL")
    f.curl(bd, ["armR", "foreR"], [(0.16, 0.02, 0.73), (0.3, -0.03, 0.65), (0.37, -0.18, 0.6), (0.25, -0.42, 0.7), (0.06, -0.63, 0.86)], [0.066, 0.058, 0.056, 0.05, 0.045], 13, 10); zl = Vector((0, -0.99, 0.15)); yl = (Vector((0.42, 0, -0.9)) - zl * zl.dot(Vector((0.42, 0, -0.9)))).normalized(); xl = yl.cross(zl); HM = Matrix(((xl.x, yl.x, zl.x, 0.0), (xl.y, yl.y, zl.y, -0.67), (xl.z, yl.z, zl.z, 0.944), (0, 0, 0, 1))); f.grip(bd, "foreR", HM, 0.026, -1, 0.8, 3, 380)
    f.curl(bd, ["armL", "foreL"], [(-0.16, 0.02, 0.73), (-0.3, 0.02, 0.66), (-0.38, -0.05, 0.62), (-0.42, -0.16, 0.68), (-0.45, -0.25, 0.76)], [0.066, 0.058, 0.056, 0.05, 0.045], 13, 10); c = Vector((-0.455, -0.29, 0.8)); L_ = [B(bd, "foreL", c, (0.058, 0.06, 0.042))]
    for i in range(3): a = -0.9 + 0.9 * i; L_.append(f.curl(bd, "foreL", [c + Vector((S(a) * 0.03, -C(a) * 0.03, 0)), c + Vector((S(a) * 0.09, -C(a) * 0.09, 0.02)), c + Vector((S(a) * 0.1, -C(a) * 0.1, 0.085))], [0.03, 0.027, 0.02], 6, 7))
    L_.append(f.curl(bd, "foreL", [c + Vector((0.02, 0.03, 0)), c + Vector((0.075, 0.05, 0.03)), c + Vector((0.07, 0.04, 0.09))], [0.03, 0.027, 0.02], 5, 7)); f.fuse(bd, "foreL", L_, 0.012, 2, 360); f.bone("ball", (-0.455, -0.3, 0.88), (-0.455, -0.3, 1.0), "foreL"); wad("ball", (-0.455, -0.305, 0.895), 0.068, 170, 5)
    nail = f.mat("#4c2a63", "china")
    for s, n in SIDES:
        l, k = "leg" + n, "shin" + n; f.bone(l, (s * 0.12, 0.0, 0.36), (s * 0.15, -0.04, 0.2), "root"); f.bone(k, (s * 0.15, -0.04, 0.2), (s * 0.16, 0.02, 0.05), l)
        f.curl(den, l, [(s * 0.115, 0.0, 0.38), (s * 0.135, -0.01, 0.31), (s * 0.145, -0.02, 0.255)], [0.105, 0.105, 0.108], 5, 14); f.ring(den, l, (s * 0.1455, -0.02, 0.255), 0.102, 0.015, (8, s * -6, 0), 16, 5); f.curl(bd, [l, k], [(s * 0.13, 0.0, 0.34), (s * 0.15, -0.03, 0.2), (s * 0.158, 0.015, 0.07)], [0.07, 0.06, 0.05], 7, 10)
        f.fuse(bd, k, [B(bd, k, (s * 0.165, -0.055, 0.045), (0.075, 0.135, 0.045)), B(bd, k, (s * 0.16, 0.03, 0.06), (0.055, 0.06, 0.055))] + [B(bd, k, (s * 0.165 + (i - 1) * 0.06, -0.185 + 0.02 * abs(i - 1), 0.043), (0.038, 0.055, 0.042)) for i in range(3)], 0.014, 2, 300)
        for i in range(3): f.ball(nail, k, (s * 0.165 + (i - 1) * 0.062, -0.232 + 0.02 * abs(i - 1), 0.052), (0.02, 0.014, 0.016), (25, 0, 0), 7)
    f.box(f.mat("#ffcf9f", "gcloth"), "shinL", (-0.152, -0.093, 0.18), (0.075, 0.012, 0.03), (-14, 24, 0), 0.005); f.box(f.mat("#ffcf9f", "gcloth"), "shinL", (-0.152, -0.095, 0.18), (0.075, 0.012, 0.03), (-14, -28, 0), 0.005)   # plasters
    f.curl(bd, ["root", "tail1", "tail2"], [(0, 0.14, 0.38), (0.03, 0.32, 0.24), (0.12, 0.48, 0.19), (0.26, 0.56, 0.3), (0.3, 0.52, 0.48)], [0.075, 0.05, 0.036, 0.028, 0.022], 13, 8)
    for a in range(5): f.curl(grn if a % 2 else grn2, "tail2", [(0.3, 0.52, 0.46), (0.3 + 0.055 * C(a * 1.256), 0.52 + 0.055 * S(a * 1.256), 0.54), (0.3 + 0.03 * C(a * 1.256 + 0.6), 0.52 + 0.03 * S(a * 1.256 + 0.6), 0.62)], [0.02, 0.032, 0.003], 6, 6)

    puff = lambda k, l=0.0: {"cheekL": {"s": 1 + 0.36 * k + l}, "cheekR": {"s": 1 + 0.36 * k - l}}
    bits = lambda t, k, a: {"curlL": {"r": (a * sin(t, k), -a * 0.6 * sin(t, k, 0.2), 0)}, "curlR": {"r": (a * sin(t, k, 0.1), a * 0.6 * sin(t, k, 0.3), 0)}, "tuft": {"r": (a * 1.2 * sin(t, k, 0.4), 0, 0)}, "tie": {"r": (a * sin(t, k, 0.2) - a * 0.5, 0, a * 0.7 * sin(t, k))}, "bag": {"r": (0, a * 0.6 * sin(t, k, 0.1), 0)}, "tail1": {"r": (0, 0, 2.4 * a * sin(t, k, 0.3))}, "tail2": {"r": (0, 0, 3 * a * sin(t, k, 0.12))}}
    ears = lambda a, b=None: {"earL": {"r": (0, -a, 0)}, "earR": {"r": (0, a if b is None else b, 0)}, "etipL": {"r": (0, -a * 0.8, 0)}, "etipR": {"r": (0, (a if b is None else b) * 0.8, 0)}}

    def idle(t):   # chews, shifts it from cheek to cheek, tosses the next one, looks innocent
        ch = 1 - hold(t, 0.55, 0.8, 0.04); inn = hold(t, 0.55, 0.8, 0.06); br = sin(t, 2); up = max(0, sin(t, 4)) * (1 - inn)
        return add({"root": {"r": (2, 0, 0)}, "chest": {"r": (2 * br, 0, 12 * sin(t) * (1 - inn) - 16 * inn), "s": (1 + 0.012 * br, 1 + 0.02 * br, 1)}, "head": {"r": (1.5 * sin(t, 2, 0.2), 0, 3 * sin(t))}, "ball": {"l": (0, 0, 0.17 * up), "r": (0, 0, 180 * t * 2)}, "foreL": {"r": (-6 * cos(t, 4) * (1 - inn), 0, 0)}}, puff(0.05 + 0.1 * ch * abs(sin(t, 6)), 0.13 * ch * sin(t, 3)), bits(t, 2, 4), ears(4 * br + 22 * inn * abs(sin(t, 9)) * 0.4 - 12 * inn), f.look(blinks(t, 0.12, 0.4, 0.58, 0.62, 0.82), -12 * inn, 22 * inn + 6 * sin(t, 2)))
    walk = lambda t: add({"root": {"l": (0, 0, 0.03 * abs(sin(t))), "r": (7, 6 * sin(t), 4 * sin(t))}, "chest": {"r": (3, -3 * sin(t), 8 * sin(t))}, "head": {"r": (-6, -3 * sin(t), -2 * sin(t))}, "armL": {"r": (16 * sin(t), 0, 0)}}, puff(0.05, 0.08 * sin(t)), strides(t, 34, 0.03), bits(t, 1, 8), ears(9 * sin(t, 2)), f.look(0))
    run = lambda t: add({"root": {"l": (0, 0, 0.1 * abs(sin(t))), "r": (18, 7 * sin(t), 0)}, "chest": {"r": (5, 0, 9 * sin(t))}, "head": {"r": (-18, 0, -3 * sin(t))}, "armL": {"r": (24 * sin(t) - 10, 0, 0)}}, puff(0.1, 0.08 * sin(t)), strides(t, 52, 0.05), bits(t, 1, 14), {"earL": {"r": (0, -10 * sin(t, 2), 34)}, "earR": {"r": (0, 10 * sin(t, 2), -34)}}, f.look(0, wide=8))

    def atk(t):   # draws breath until there is more cheek than gremlin, and lets fly
        k = STRIKE(t); u, d = max(0, k), max(0, -k); go = curve(t, (0, 0), (0.55, 0), (0.7, 1), (1, 1))
        return add({"root": {"r": (-8 * u + 12 * d, 0, 0), "l": (0, 0.06 * u - 0.1 * d, 0)}, "chest": {"r": (-13 * u + 15 * d, 0, 0), "s": (1 + 0.13 * u - 0.05 * d, 1 + 0.16 * u - 0.06 * d, 1 + 0.03 * u)}, "head": {"r": (-7 * u - 4 * d, 0, 0), "s": 1 + 0.05 * u}, "shot": {"l": (0, -1.1 * go, 0.1 * go), "s": max(0.01, 1 + 0.35 * u if t < 0.55 else 1.3 * (1 - max(0, go - 0.55) / 0.45))}, "straw": {"s": (1, 1 + 0.1 * d, 1)}, "armL": {"r": (-36 * u + 34 * d, 0, 0)}}, puff(1.15 * u - 0.5 * d), bits(t, 1, 10 * k), ears(20 * u - 16 * d), f.look(0.25 * d, 0, 0, wide=18 * u), strides(0.5, 0, 0))
    basics(f, "root", idle, walk, run, atk, lambda t, k: add(puff(-0.25 * k), {"shot": {"l": (0, -0.2 * max(0, k), -0.1 * max(0, k))}, "armL": {"r": (-40 * k, 0, 0)}}, ears(26 * k)))
    return f


ALL = ("ninja", "fish", "bluedemon", "orc", "alien")
if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    fast = "--fast" in a; a = [x for x in a if x != "--fast"]; shots, out = None, os.path.abspath(ASSETS)
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    if "--out" in a: i = a.index("--out"); out = a[i + 1]; del a[i:i + 2]
    os.makedirs(out, exist_ok=True)
    for n in a or ALL: globals()[n]().finish(out, 512 if fast else 1024, shots, 16 if fast else 48)
