"""City Fun Time's last ten figments, level 310 to 400 (2026-12-31): the top of the ladder, bigger and with more parts than
tools/figment_models.py, made the same way (kit: tools/figment_kit.py) and written to theme/assets/mon-<name>.glb.

    python -I tools/slots.py blender tools/figments_late.py -- [names...] [--shots DIR] [--out DIR] [--fast]

--shots renders four pictures of each, --fast bakes small (for looking only: use it with --out). Names, numbers and attacks: theme/assets/cft-foes-late.js.
  roller    310  a tortoise whose shell is a road, pushing a road roller's drum       booth   320  what is still on the line in a phone box
  dish      330  an owl with a satellite dish for a face (flies)                      pipes   340  an octopus that is a set of bagpipes
  escape    350  a mantis made of a fire escape, laundry included                     lamp    360  a giraffe with a street lamp for a neck
  dumpster  370  a dragon that hoards what you threw away                             clock   380  a knight that is a clock tower
  tower     390  a water tower that got its wellies on                                landlord 400 the building itself. The rent is due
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

import figment_kit as K  # noqa: E402
from figment_models import FLINCH, STRIKE, cos, curve, sin, words  # noqa: E402

ASSETS = os.path.join(HERE, "..", "theme", "assets")
SIDES = ((-1, "L"), (1, "R"))
C, S, PI = math.cos, math.sin, math.pi


# ------------------------------------------------------------------------------------------------ three more surfaces
def _wall(N, link, P, mt):   # (along the wall, up): the same for walls that face any of the four ways
    s = N("ShaderNodeSeparateXYZ"); link(P, s.inputs[0]); c = N("ShaderNodeCombineXYZ")
    link(mt("ADD", s.outputs[0], s.outputs[1]), c.inputs[0]); link(s.outputs[2], c.inputs[1]); return c.outputs[0], s


def _brick(scale, w, h, mortar):
    def fn(N, link, P, noise, mt, mix, out, col):
        v, _ = _wall(N, link, P, mt); b = N("ShaderNodeTexBrick"); link(v, b.inputs["Vector"])
        for k, x in (("Scale", scale), ("Brick Width", w), ("Row Height", h), ("Mortar Size", 0.018), ("Mortar Smooth", 0.3)): b.inputs[k].default_value = x
        b.inputs["Color1"].default_value = (0.62, 0.62, 0.62, 1); b.inputs["Color2"].default_value = (1.3, 1.3, 1.3, 1); b.inputs["Mortar"].default_value = (1, 1, 1, 1)
        o = mix(mt("SUBTRACT", 1.0, b.outputs["Fac"]), out, b.outputs["Color"], "MULTIPLY")
        return mt("MULTIPLY_ADD", b.outputs["Fac"], -1.6, noise(30, 3)), mix(b.outputs["Fac"], o, K.lin(mortar))
    return fn


def _planks(N, link, P, noise, mt, mix, out, col):   # upright boards round the z axis
    s = N("ShaderNodeSeparateXYZ"); link(P, s.inputs[0]); a = mt("MULTIPLY", mt("ARCTAN2", s.outputs[1], s.outputs[0]), 26 / (2 * PI)); fr = mt("FRACT", a)
    gap = mt("LESS_THAN", mt("ABSOLUTE", mt("SUBTRACT", fr, 0.5)), 0.43); n = N("ShaderNodeTexWhiteNoise"); n.noise_dimensions = "1D"; link(mt("FLOOR", a), n.inputs["W"])
    out = mix(mt("MULTIPLY", n.outputs["Value"], 0.55), out, tuple(x * 0.4 for x in col[:3]) + (1,))
    return mt("ADD", mt("MULTIPLY", gap, 2.0), noise(20, 5)), mix(gap, tuple(x * 0.12 for x in col[:3]) + (1,), out)


def _tartan(N, link, P, noise, mt, mix, out, col):
    v, s = _wall(N, link, P, mt); q = N("ShaderNodeSeparateXYZ"); link(v, q.inputs[0]); g = K.lin("#0d3b2e"); y = K.lin("#ffd23f"); w = K.lin("#fff4e0")
    for ax in (0, 1):
        f = mt("FRACT", mt("MULTIPLY", q.outputs[ax], 2.7)); out = mix(mt("MULTIPLY", mt("LESS_THAN", f, 0.42), 0.55), out, g)
        for at, c, k in ((0.21, y, 0.85), (0.7, w, 0.7)): out = mix(mt("MULTIPLY", mt("LESS_THAN", mt("ABSOLUTE", mt("SUBTRACT", f, at)), 0.028), k), out, c)
    return noise(60, 2), out


K.EXTRA.update(brick=_brick(4.2, 0.62, 0.24, "#cdb9a4"), stone=_brick(2.1, 0.8, 0.42, "#6d6a68"), planks=_planks, tartan=_tartan)
K.KINDS.update(brick=(0.88, 0.0, "brick", 0.9, 0.2), stone=(0.85, 0.0, "stone", 0.9, 0.3), planks=(0.75, 0.0, "planks", 0.8, 0.15), tartan=(0.85, 0.0, "tartan", 0.25, 0.0))


# ------------------------------------------------------------------------------------------------ helpers
class Fig(K.Fig):
    """the kit's figment, with its feet on the ground: every clip is measured and lifted (or let down) at the root before it is written"""
    air = False   # True: it hovers

    def ring(self, mat, bone, prof, loc=(0, 0, 0), rot=(0, 0, 0), seg=14, scale=(1, 1, 1)):   # a lathe without lids: hoops, frames, wheels
        o = self.lathe(mat, bone, prof, loc, rot, seg, scale); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[x for x in bm.faces if len(x.verts) > 4], context="FACES_ONLY"); bm.to_mesh(o.data); bm.free(); return o

    def _export(self, o, rig, *rest):
        root = next(iter(self.bones)); bpy.context.scene.render.engine = "BLENDER_WORKBENCH"
        for name, (secs, fn) in list(self.clips.items()):
            n = max(6, round(secs * K.FPS)); low = []
            for i in range(n + 1):
                self.pose(rig, name, i / n); bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); v = np.empty(len(e.data.vertices) * 3, np.float32); e.data.vertices.foreach_get("co", v); low.append(float(v[2::3].min()))
            if self.air and name != "Death": print("LOW", name, round(min(low), 2)); continue
            off = [-z if name in ("Idle", "Walk") else max(0, -z) for z in low]; print("GROUND", name, round(min(low), 2), round(max(low), 2))

            def held(t, fn=fn, off=off, n=n):
                d = fn(t); r = dict(d.get(root, {})); q = t * n; i = min(n - 1, int(q)); l = r.get("l", (0, 0, 0)); r["l"] = (l[0], l[1], l[2] + off[i] + (off[i + 1] - off[i]) * (q - i)); d[root] = r; return d
            self.clips[name] = (secs, held)
        super()._export(o, rig, *rest)


def basics(f, root, idle, walk, run, atk, hit=None, wt=0.93, rt=0.6, fall=1.0):
    """the six clips. They all go down the same way: over backwards, a last bounce, flat"""
    f.clip("Idle", 2.4, idle); f.clip("Walk", wt, walk); f.clip("Run", rt, run); f.clip("Punch", 0.93, atk)

    def h(t):
        k = FLINCH(t); d = {root: {"r": (-15 * k, 0, 8 * k), "s": (1 + 0.08 * k, 1 + 0.08 * k, 1 - 0.13 * k)}}
        if hit: d.update(hit(t, k))
        return d

    def die(t):
        k = curve(t, (0, 0), (0.2, 0.12), (0.62, 1), (0.74, 0.9), (0.86, 1), (1, 1)) * fall; return {root: {"r": (-84 * k, 0, 18 * k), "l": (0, 0.2 * k, -f.h * 0.1 * k), "s": 1 - 0.1 * k}}
    f.clip("HitReact", 0.53, h); f.clip("Death", 0.93, die)


def dome(c, r, a, e, k=1.0):   # a point on an ellipsoid: a = degrees round (0 = front), e = degrees up
    a, e = math.radians(a), math.radians(e); return (c[0] + S(a) * C(e) * r[0] * k, c[1] - C(a) * C(e) * r[1] * k, c[2] + S(e) * r[2] * k)


def patch(f, mat, bone, c, r, a0, a1, e0, e1, n=3, m=3, k=1.012, thick=0.012):   # paint that lies on one
    return f.sheet(mat, bone, [[dome(c, r, a0 + (a1 - a0) * i / n, e0 + (e1 - e0) * j / m, k) for i in range(n + 1)] for j in range(m + 1)], thick)


def bolts(f, mat, bone, pts, r=0.03, rot=(90, 0, 0)):
    for p in pts: f.lathe(mat, bone, [(r, 0), (r, r * 0.6), (r * 0.5, r)], p, rot, 6)


def bar(f, mat, bone, a, b, r=0.02, seg=6): return f.tube(mat, bone, [a, tuple((x + y) / 2 for x, y in zip(a, b)), b], r, seg)


def step(t, a, p, lift=0.1):   # one leg of a walk
    return {"r": (a * sin(t, 1, p), 0, 0), "l": (0, 0, lift * max(0, cos(t, 1, p)))}


# ============================================================================================================ the ten
def roller():
    """Road-Roller Tortoise: its shell is a road. It has been resurfacing since 1904 and it is not nearly done."""
    f = Fig("roller", 2.35)
    f.bone("root", (0, 0.35, 0.85), (0, 0.35, 1.4)); f.bone("drum", (0, -0.98, 0.52), (0, -0.98, 0.9), "root"); f.bone("neck", (0, -0.42, 1.12), (0, -0.62, 1.55), "root"); f.bone("head", (0, -0.62, 1.55), (0, -1.0, 1.65), "neck")
    f.bone("tail", (0, 1.22, 0.7), (0, 1.6, 0.55), "root"); f.bone("roof", (0, 0.5, 1.6), (0, 0.5, 2.3), "root")
    skin, dk, tar, yel, blk, steel, wht = f.mat("#86b53c", "skin"), f.mat("#55802a", "skin"), f.mat("#4c4e57", "asphalt"), f.mat("#ffbf12", "paint"), f.mat("#22242b", "paint"), f.mat("#9aa5b1", "metal"), f.mat("#f7f3e6", "paint", 0, 0.4)
    ora, amber, belly = f.mat("#ff6a13", "plastic"), f.mat("#ffa61a", "glow", 1), f.mat("#e6cf8c", "skin")
    c, r = (0, 0.36, 0.98), (0.9, 1.02, 0.8)
    f.ball(tar, "root", c, r, seg=24, cut=-0.03); f.lathe(belly, "root", [(0.0, -0.3), (0.55, -0.27), (0.8, -0.12), (0.86, 0.02)], (0, 0.36, 0.95), seg=18, scale=(1, 1.13, 1))
    n = 26
    for i in range(n):   # the kerb: hazard paint all round
        a = 360 * (i + 0.5) / n; p = dome(c, r, a, -2, 1.03); f.box(yel if i % 2 else blk, "root", (p[0], p[1], 0.95), (0.245, 0.12, 0.15), (0, 0, a), 0.025)
    for e in (22, 46, 70): patch(f, yel, "root", c, r, -4 - e * 0.05, 4 + e * 0.05, e - 7, e + 7, 2, 3)   # the centre line, over the top and down the back
    for e in (18, 40, 62): patch(f, yel, "root", c, r, 176 - e * 0.05, 184 + e * 0.05, e - 7, e + 7, 2, 3)
    for i in range(5): patch(f, wht, "root", c, r, 58 + i * 13, 66 + i * 13, 12, 40, 2, 3)               # a crossing on one side
    for i in range(2): patch(f, wht, "root", c, r, -76 - i * 34, -64 - i * 34, 30, 34, 2, 1)
    p = dome(c, r, -92, 42, 1.0); f.lathe(steel, "root", [(0.0, 0.035), (0.13, 0.035), (0.15, 0.02), (0.16, -0.02)], p, (0, -48, 0), 14); bolts(f, blk, "root", [(p[0] - 0.02 + 0.06 * C(k), p[1] + 0.08 * S(k), p[2] + 0.05 + 0.06 * C(k)) for k in (0, 2.1, 4.2)], 0.018, (0, -48, 0))   # a manhole
    # the driver's roof. Nobody is driving
    for s, _ in SIDES:
        for y in (0.2, 0.86): bar(f, blk, "roof", (s * 0.36, y, 1.55 if y > 0.5 else 1.68), (s * 0.4, y, 2.24), 0.026)
    f.box(yel, "roof", (0, 0.53, 2.28), (1.0, 0.92, 0.09), bevel=0.035, seg=2); f.box(wht, "roof", (0, 0.53, 2.34), (0.86, 0.78, 0.03), bevel=0.01)
    f.lathe(blk, "roof", [(0.1, 0), (0.1, 0.05)], (0.25, 0.3, 2.35), seg=12); f.lathe(amber, "roof", [(0.082, 0), (0.088, 0.1), (0.05, 0.17), (0, 0.18)], (0.25, 0.3, 2.4), seg=12)
    f.box(blk, "root", (0, 0.72, 1.78), (0.36, 0.09, 0.32), (-12, 0, 0), 0.04); f.box(blk, "root", (0, 0.55, 1.74), (0.36, 0.34, 0.08), bevel=0.03); f.ring(blk, "root", [(0.13, -0.015), (0.15, 0), (0.13, 0.015), (0.115, 0), (0.13, -0.015)], (0, 0.24, 1.98), (32, 0, 0), 14); bar(f, steel, "root", (0, 0.14, 1.74), (0, 0.24, 1.98), 0.02)
    f.tube(steel, "root", [(-0.46, 0.92, 1.45), (-0.48, 0.96, 1.75), (-0.48, 0.99, 1.98), (-0.5, 1.06, 2.08)], [0.055, 0.055, 0.06, 0.055], 9)
    # the drum in its fork
    f.lathe(steel, "drum", [(0.0, -0.62), (0.2, -0.62), (0.22, -0.56), (0.42, -0.56), (0.46, -0.62), (0.5, -0.6), (0.52, -0.56), (0.52, 0.56), (0.5, 0.6), (0.46, 0.62), (0.42, 0.56), (0.22, 0.56), (0.2, 0.62), (0.0, 0.62)], (0, -0.98, 0.52), (0, 90, 0), 28)
    for s, _ in SIDES:
        for k in range(5): a = k * 2 * PI / 5; f.box(yel, "drum", (s * 0.58, -0.98 + C(a) * 0.31, 0.52 + S(a) * 0.31), (0.04, 0.26, 0.07), (math.degrees(a), 0, 0), 0.01)
    flat = lambda a, x, w: [(x + w, -0.98 - C(a) * 0.532, 0.52 + S(a) * 0.532)]
    for a0, x0, m, sh in ((0.3, -0.25, ora, [(0.24, 0.0), (0.06, 0.22), (0.045, 0.3), (0.0, 0.46)]), (3.4, 0.22, ora, [(0.2, 0), (0.05, 0.2), (0.0, 0.4)]), (1.9, 0.15, tar, [(0.1, 0), (0.17, 0.12), (0.12, 0.3), (0.02, 0.38)])):   # what it ran over: two traffic cones and some road
        f.sheet(m, "drum", [[flat(a0 + a, x0, w * k)[0] for k in (-1, 0, 1)] for w, a in sh], 0.014)
    f.sheet(wht, "drum", [[flat(0.3 + a, -0.25, w * k)[0] for k in (-1.02, 0, 1.02)] for w, a in ((0.13, 0.13), (0.1, 0.18))], 0.03)
    for s, _ in SIDES: f.box(yel, "root", (s * 0.73, -0.6, 0.62), (0.11, 0.95, 0.2), (8, 0, 0), 0.03); f.lathe(blk, "root", [(0.12, -0.04), (0.13, 0.0), (0.09, 0.07), (0.04, 0.08)], (s * 0.76, -0.98, 0.54), (0, 90 * s, 0), 12)
    f.box(yel, "root", (0, -0.36, 0.86), (1.36, 0.16, 0.18), bevel=0.04); f.box(blk, "root", (0, -0.45, 0.86), (0.62, 0.03, 0.12), bevel=0.01); words(f, yel, "root", "SLOW", (0, -0.47, 0.86), 0.12)
    # an old, tired, wrinkled neck and a hard hat
    N = [(0, -0.3, 1.02), (0, -0.5, 1.22), (0, -0.6, 1.42), (0, -0.66, 1.58)]; f.tube(skin, ["root", "neck", "head"], N, [0.27, 0.22, 0.19, 0.2], 12)
    for i, (y, z, q) in enumerate(((-0.45, 1.16, 0.245), (-0.55, 1.29, 0.215), (-0.61, 1.41, 0.2))): f.lathe(dk, "neck", [(q - 0.02, -0.035), (q + 0.012, 0), (q - 0.02, 0.035)], (0, y, z), (28 - i * 6, 0, 0), 14)
    f.fuse(skin, "head", [f.ball(skin, "head", (0, -0.78, 1.68), (0.25, 0.3, 0.23)), f.ball(skin, "head", (0, -1.0, 1.6), (0.2, 0.2, 0.15)), f.ball(skin, "head", (-0.13, -0.95, 1.57), (0.12, 0.15, 0.1)), f.ball(skin, "head", (0.13, -0.95, 1.57), (0.12, 0.15, 0.1))], 0.03, 5, 520, 0.012, 9)
    f.tube(f.mat("#33451a", "skin"), "head", [(-0.2, -0.93, 1.56), (-0.12, -1.09, 1.5), (0, -1.16, 1.525), (0.12, -1.09, 1.5), (0.2, -0.93, 1.56)], [0.008, 0.017, 0.02, 0.017, 0.008], 6)
    for s, _ in SIDES: f.eye("head", (s * 0.155, -0.95, 1.77), 0.11, "#7a4a12", (s * 0.18, -1, -0.12), 0.45, lid=dk, lidcut=-0.02, lidrot=-24); f.ball(blk, "head", (s * 0.05, -1.19, 1.63), (0.018, 0.012, 0.014), seg=6); f.tube(wht, "head", [(s * 0.08, -1.02, 1.86), (s * 0.17, -1.02, 1.895), (s * 0.26, -0.94, 1.86)], [0.012, 0.03, 0.012], 6)
    f.ball(ora, "head", (0, -0.7, 1.87), (0.27, 0.3, 0.23), (-6, 0, 0), seg=16, cut=0.0); f.lathe(ora, "head", [(0.26, -0.012), (0.34, -0.02), (0.345, 0.0), (0.27, 0.022)], (0, -0.71, 1.875), (-6, 0, 0), 18, (1, 1.1, 1)); f.box(ora, "head", (0, -0.68, 2.085), (0.09, 0.36, 0.06), (-6, 0, 0), 0.025)
    f.tube(skin, "tail", [(0, 1.25, 0.8), (0, 1.45, 0.72), (0, 1.62, 0.58)], [0.12, 0.08, 0.015], 8)
    for s, n in SIDES:
        f.bone("leg" + n, (s * 0.52, 0.85, 0.72), (s * 0.62, 0.9, 0.1), "root"); f.bone("arm" + n, (s * 0.5, -0.05, 0.9), (s * 0.72, -0.5, 0.75), "root")
        f.fuse(skin, "leg" + n, [f.ball(skin, "leg" + n, (s * 0.56, 0.85, 0.6), (0.25, 0.3, 0.3)), f.ball(skin, "leg" + n, (s * 0.62, 0.86, 0.32), (0.21, 0.23, 0.26)), f.ball(skin, "leg" + n, (s * 0.64, 0.83, 0.12), (0.24, 0.29, 0.13))], 0.045, 4, 300, 0.02, 7)
        for k in range(3): f.ball(belly, "leg" + n, (s * 0.64 + (k - 1) * 0.13, 0.57 + 0.03 * abs(k - 1), 0.07), (0.05, 0.06, 0.05), seg=8)
        f.tube(skin, "arm" + n, [(s * 0.48, -0.02, 0.88), (s * 0.68, -0.2, 0.92), (s * 0.73, -0.42, 0.78)], [0.17, 0.14, 0.12], 10); f.ball(skin, "arm" + n, (s * 0.73, -0.46, 0.75), (0.15, 0.17, 0.12), seg=12)
        for k in range(3): f.ball(belly, "arm" + n, (s * 0.73 + (k - 1) * 0.08, -0.62, 0.74), (0.035, 0.05, 0.035), seg=6)
    legs = lambda t, a: {"legL": step(t, a, 0, 0.07), "legR": step(t, a, 0.5, 0.07)}
    idle = lambda t: {"root": {"l": (0, 0, 0.012 * sin(t, 6)), "r": (0, 0.5 * sin(t, 3), 0)}, "neck": {"r": (5 * sin(t), 0, 7 * sin(t, 1, 0.2))}, "head": {"r": (-4 * sin(t, 1, 0.1), 0, 13 * sin(t, 1, 0.25))}, "roof": {"r": (0, 1.4 * sin(t, 5), 0)}, "tail": {"r": (0, 0, 20 * sin(t, 2))}, "armL": {"r": (3 * sin(t, 2), 0, 0)}, "armR": {"r": (3 * sin(t, 2, 0.5), 0, 0)}}
    walk = lambda t: {"root": {"l": (0, 0, 0.025 * abs(sin(t))), "r": (0, 3 * sin(t), 0)}, "drum": {"r": (180 * t, 0, 0)}, "neck": {"r": (6 + 4 * sin(t, 2), 0, 0)}, "head": {"r": (-6 - 4 * sin(t, 2, 0.1), 0, 5 * sin(t))}, "roof": {"r": (2 * sin(t, 2), -3 * sin(t), 0)}, "tail": {"r": (0, 0, 22 * sin(t))}, **legs(t, 24)}
    run = lambda t: {"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (4, 4 * sin(t), 0)}, "drum": {"r": (360 * t, 0, 0)}, "neck": {"r": (24, 0, 0)}, "head": {"r": (-20, 0, 0)}, "roof": {"r": (-4 + 3 * sin(t, 2), -4 * sin(t), 0)}, "tail": {"r": (-30, 0, 0)}, **legs(t, 38)}

    def atk(t):   # it rears up on its hind legs, drum in the air, and drops it
        k = STRIKE(t); u = max(0, k); d = max(0, -k); return {"root": {"r": (-27 * u + 5 * d, 0, 0), "l": (0, 0.14 * u - 0.2 * d, 0.16 * u - 0.06 * d)}, "drum": {"r": (90 * u, 0, 0)}, "neck": {"r": (16 * u - 26 * d, 0, 0)}, "head": {"r": (14 * u - 6 * d, 0, 0)}, "legL": {"r": (25 * u, 0, 0)}, "legR": {"r": (25 * u, 0, 0)}, "roof": {"r": (7 * u - 9 * d, 0, 0)}}
    basics(f, "root", idle, walk, run, atk, wt=1.2)
    return f


def booth():
    """Phone-Box Phantom: somebody forgot to hang up in 1987. It is still on the line, and the line is long."""
    f = Fig("booth", 2.95); f.air = True
    f.bone("root", (0, 0.1, 0.85), (0, 0.1, 1.6)); f.bone("ghost", (0, -0.2, 1.45), (0, -0.55, 1.9), "root"); f.bone("jaw", (0, -0.62, 1.62), (0, -0.7, 1.4), "ghost"); f.bone("tail1", (0, 0.1, 0.6), (0, 0.15, 0.35), "root"); f.bone("tail2", (0.0, 0.15, 0.35), (0.1, 0.3, 0.05), "tail1"); f.bone("door", (0.46, -0.36, 1.6), (0.46, -0.36, 2.3), "root")
    red, dred, glass, cream = f.mat("#d8202a", "paint"), f.mat("#93121c", "paint"), f.mat("#174a55", "eye"), f.mat("#fff7dc", "glow", 0.75)
    gh, gh2, blk, steel, gold = f.mat("#9ff2e4", "glow", 0.3), f.mat("#62d3cf", "skin"), f.mat("#17181d", "plastic"), f.mat("#cfd6de", "chrome"), f.mat("#f4b51e", "metal")
    # the box, cast iron, 40 coats of paint
    X, Y, y0 = 0.5, 0.48, 0.14
    f.box(dred, "root", (0, y0, 0.74), (1.1, 1.06, 0.16), bevel=0.03); f.box(red, "root", (0, y0, 0.88), (1.02, 0.98, 0.14), bevel=0.02)
    for s, _ in SIDES:
        for q in (-1, 1): f.box(red, "root", (s * 0.44, y0 + q * 0.42, 1.62), (0.13, 0.13, 1.5), bevel=0.025); f.lathe(dred, "root", [(0.05, 0), (0.06, 0.03), (0.03, 0.07)], (s * 0.44, y0 + q * 0.42, 2.7), seg=8)
        f.box(glass, "root", (s * 0.44, y0, 1.6), (0.03, 0.74, 1.4), bevel=0)
        for i in range(5): f.box(red, "root", (s * 0.455, y0, 1.12 + i * 0.25), (0.05, 0.76, 0.035), bevel=0.008)
        for q in (-0.2, 0.2): f.box(red, "root", (s * 0.455, y0 + q, 1.62), (0.045, 0.03, 1.3), bevel=0.008)
    f.box(red, "root", (0, y0 + 0.44, 1.62), (0.8, 0.05, 1.5), bevel=0.01)
    for i in range(3): f.box(dred, "root", (0, y0 + 0.475, 1.12 + i * 0.46), (0.62, 0.03, 0.36), bevel=0.02)
    f.box(red, "root", (0, y0, 2.47), (1.06, 1.02, 0.34), bevel=0.035)
    for a, x, y in ((0, 0, y0 - 0.525), (90, 0.545, y0), (-90, -0.545, y0), (180, 0, y0 + 0.525)):
        f.box(cream, "root", (x, y, 2.47), (0.84, 0.035, 0.2), (0, 0, a), 0.01); words(f, blk, "root", "TELEPHONE", (x * 1.04, y0 + (y - y0) * 1.04, 2.47), 0.135, (90, 0, a), 0.008)
    f.box(dred, "root", (0, y0, 2.67), (1.14, 1.1, 0.07), bevel=0.02); f.ball(red, "root", (0, y0, 2.6), (0.62, 0.6, 0.35), seg=20, cut=0.25)
    # the door has been open for a while
    for x in (0.03, 0.75): f.box(red, "door", (0.46 + x * 0.32, -0.4 - x * 0.8, 1.6), (0.08, 0.08, 1.46), (0, 0, -68), 0.015)
    for z in (0.9, 1.15, 1.4, 1.65, 1.9, 2.15, 2.3): f.box(red, "door", (0.585, -0.71, z), (0.6, 0.045, 0.045 if 0.9 < z < 2.3 else 0.09), (0, 0, -68), 0.01)
    f.box(glass, "door", (0.585, -0.71, 1.6), (0.56, 0.015, 1.4), (0, 0, -68), 0); f.tube(gold, "door", [(0.66, -1.0, 1.5), (0.62, -1.05, 1.55), (0.62, -1.05, 1.7), (0.66, -1.0, 1.75)], 0.016, 6)
    # the telephone on the back wall and the dial round its neck
    f.box(blk, "root", (-0.2, y0 + 0.36, 1.75), (0.3, 0.12, 0.44), bevel=0.03)
    # what comes out of it
    B = f.ball
    f.fuse(gh2, ["ghost", "root"], [B(gh2, "ghost", (0, -0.52, 1.92), (0.36, 0.33, 0.35)), B(gh2, "ghost", (0, -0.55, 1.68), (0.3, 0.27, 0.24)), B(gh2, "ghost", (0, -0.22, 1.5), (0.33, 0.34, 0.36)), B(gh2, "root", (0, 0.05, 1.25), (0.33, 0.33, 0.4)), B(gh2, "ghost", (0.06, -0.5, 2.27), (0.1, 0.12, 0.16), (0, 18, 0)), B(gh2, "ghost", (0.15, -0.46, 2.4), (0.05, 0.06, 0.1), (0, 40, 0)), B(gh2, "ghost", (-0.31, -0.3, 1.62), 0.16), B(gh2, "ghost", (0.31, -0.3, 1.62), 0.16)], 0.035, 7, 1000)
    f.fuse(gh2, ["root", "tail1", "tail2"], [B(gh2, "root", (0, y0, 0.62), (0.4, 0.38, 0.2)), B(gh2, "tail1", (0.0, 0.16, 0.42), (0.27, 0.26, 0.18)), B(gh2, "tail1", (0.05, 0.22, 0.26), (0.17, 0.17, 0.14)), B(gh2, "tail2", (0.12, 0.32, 0.12), (0.1, 0.12, 0.09)), B(gh2, "tail2", (0.2, 0.44, 0.06), (0.05, 0.1, 0.05))], 0.03, 5, 380)
    for i in range(6): a = i * 60; f.ball(gh2, "tail1", (0.34 * S(math.radians(a)), y0 + 0.33 * C(math.radians(a)), 0.56), (0.1, 0.1, 0.15), seg=8)
    hole = f.mat("#0b2a33", "eye"); lid = f.mat("#3fa9ab", "skin")
    for s, _ in SIDES:
        f.ball(hole, "ghost", (s * 0.145, -0.775, 1.97), (0.11, 0.07, 0.135), (0, s * 10, 0), seg=14); f.ball(f.mat("#fff2a8", "glow", 1), "ghost", (s * 0.135, -0.84, 1.955), (0.043, 0.02, 0.05), seg=10)
        f.tube(lid, "ghost", [(s * 0.03, -0.86, 2.1), (s * 0.14, -0.84, 2.15), (s * 0.27, -0.72, 2.09)], [0.014, 0.034, 0.012], 7)   # worried eyebrows
        f.ball(gh, "ghost", (s * 0.235, -0.745, 1.83), (0.06, 0.03, 0.04), seg=8)
    f.ball(hole, "jaw", (0, -0.78, 1.7), (0.12, 0.05, 0.115), seg=14); f.ball(f.mat("#ff6f91", "food"), "jaw", (0, -0.805, 1.64), (0.07, 0.035, 0.04), seg=8)
    f.fuse(gh2, "jaw", [B(gh2, "jaw", (0, -0.72, 1.55), (0.19, 0.12, 0.08)), B(gh2, "jaw", (0, -0.66, 1.5), (0.14, 0.12, 0.07))], 0.03, 4, 120)
    f.lathe(gold, "ghost", [(0.0, 0), (0.17, 0), (0.18, 0.025), (0.165, 0.045), (0.0, 0.04)], (0, -0.56, 1.33), (78, 0, 0), 20)   # a dial for a medal
    for k in range(9): a = math.radians(-50 + 30 * k); f.lathe(blk, "ghost", [(0.024, 0), (0.024, 0.012)], (0.118 * C(a), -0.605 - 0.02 * S(a), 1.34 + 0.115 * S(a)), (78, 0, 0), 8)
    f.lathe(steel, "ghost", [(0.055, 0), (0.05, 0.02), (0, 0.026)], (0, -0.605, 1.34), (78, 0, 0), 12)
    f.tube(blk, "ghost", [(-0.17, -0.5, 1.4), (-0.22, -0.45, 1.6), (-0.1, -0.35, 1.72)], 0.012, 5); f.tube(blk, "ghost", [(0.17, -0.5, 1.4), (0.22, -0.45, 1.6), (0.1, -0.35, 1.72)], 0.012, 5)
    for s, n in SIDES:
        f.bone("arm" + n, (s * 0.36, -0.32, 1.62), (s * 0.7, -0.55, 1.4), "ghost"); f.bone("hand" + n, (s * 0.7, -0.6, 1.4), (s * 0.72, -0.95, 1.55), "arm" + n)
        f.tube(gh2, ["arm" + n, "hand" + n], [(s * 0.32, -0.3, 1.62), (s * 0.52, -0.42, 1.5), (s * 0.68, -0.58, 1.4), (s * 0.71, -0.76, 1.44)], [0.12, 0.095, 0.08, 0.075], 9)
        f.fuse(gh2, "hand" + n, [B(gh2, "hand" + n, (s * 0.71, -0.86, 1.48), (0.1, 0.11, 0.09))] + [f.tube(gh2, "hand" + n, [(s * 0.71 + (k - 1) * 0.06, -0.9, 1.5), (s * 0.71 + (k - 1) * 0.085, -1.03, 1.55), (s * 0.71 + (k - 1) * 0.08, -1.1, 1.47)], [0.035, 0.03, 0.02], 6) for k in range(3)] + [f.tube(gh2, "hand" + n, [(s * 0.64, -0.84, 1.5), (s * 0.58, -0.94, 1.52)], [0.035, 0.02], 6)], 0.022, 2, 300)
    # the receiver: a flail on a curly cord
    f.bone("cord", (0.71, -1.02, 1.5), (0.75, -1.1, 1.15), "handR"); f.bone("phone", (0.76, -1.08, 1.08), (0.78, -1.1, 0.8), "cord"); f.bone("coil", (0.3, -0.2, 1.1), (0.6, -0.8, 1.2), "root")
    H = 34; f.tube(blk, "cord", [(0.715 + 0.045 * i / H + 0.035 * C(i * 1.5), -1.05 - 0.03 * i / H + 0.035 * S(i * 1.5), 1.5 - 0.42 * i / H) for i in range(H + 1)], 0.014, 5)
    f.tube(blk, "phone", [(0.76, -1.08, 1.1), (0.76, -1.16, 0.98), (0.76, -1.17, 0.84), (0.76, -1.15, 0.7), (0.76, -1.07, 0.58)], [0.045, 0.05, 0.05, 0.05, 0.045], 9)
    for z, r in ((1.09, 24), (0.59, -24)): f.lathe(blk, "phone", [(0.06, -0.03), (0.1, 0.02), (0.105, 0.05), (0.085, 0.07), (0, 0.075)], (0.76, -1.05, z), (-90 + r, 0, 0), 14); f.lathe(steel, "phone", [(0.05, 0), (0.0, 0.01)], (0.76, -0.978, z + (0.03 if z > 1 else -0.03)), (-90 + r, 0, 0), 10)
    f.lathe(gold, "handL", [(0.0, -0.012), (0.075, -0.012), (0.08, 0), (0.075, 0.012), (0.0, 0.012)], (-0.71, -1.06, 1.6), (70, 0, 0), 16)   # a coin. It has been trying to call you

    fl = lambda t, k=1: {"tail1": {"r": (10 * sin(t, k), 8 * sin(t, k, 0.25), 0)}, "tail2": {"r": (18 * sin(t, k, -0.15), 14 * sin(t, k, 0.1), 0)}, "door": {"r": (0, 0, 7 * sin(t, k, 0.3))}, "cord": {"r": (14 * sin(t, k), 12 * sin(t, k, 0.25), 0)}, "phone": {"r": (18 * sin(t, k, -0.15), 14 * sin(t, k, 0.1), 0)}}
    idle = lambda t: {"root": {"l": (0, 0, 0.12 + 0.07 * sin(t)), "r": (0, 2.5 * sin(t, 1, 0.2), 0)}, "ghost": {"r": (3 * sin(t, 1, 0.1), 0, 9 * sin(t)), "l": (0, -0.02 * sin(t, 2), 0)}, "jaw": {"l": (0, 0, -0.025 - 0.025 * sin(t, 3))}, "armL": {"r": (8 * sin(t), 0, 0)}, "handL": {"r": (10 * sin(t, 2), 0, 14 * sin(t, 2))}, "armR": {"r": (6 * sin(t, 1, 0.4), 0, 0)}, **fl(t)}
    walk = lambda t: {"root": {"l": (0, 0, 0.14 + 0.06 * sin(t)), "r": (9, 5 * sin(t), 5 * sin(t, 1, 0.25))}, "ghost": {"r": (6 + 5 * sin(t), 0, -7 * sin(t)), "l": (0, -0.05, 0)}, "armL": {"r": (-22 + 14 * sin(t), 0, 0)}, "armR": {"r": (-14 - 14 * sin(t), 0, 0)}, "jaw": {"l": (0, 0, -0.03)}, **fl(t)}
    run = lambda t: {"root": {"l": (0, 0, 0.2 + 0.07 * sin(t)), "r": (22, 7 * sin(t), 0)}, "ghost": {"r": (8, 0, 0), "l": (0, -0.12, 0)}, "armL": {"r": (-52 + 10 * sin(t), 0, 0)}, "armR": {"r": (-52 - 10 * sin(t), 0, 0)}, "jaw": {"l": (0, 0, -0.07)}, "tail1": {"r": (24, 10 * sin(t), 0)}, "tail2": {"r": (26, 16 * sin(t, 1, -0.2), 0)}, "door": {"r": (0, 0, 24 + 10 * sin(t, 2))}, "cord": {"r": (50 + 10 * sin(t), 0, 0)}, "phone": {"r": (20, 14 * sin(t), 0)}}

    def atk(t):   # it swings the receiver round its head and lets it fly
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-10 * u + 13 * d, 0, 26 * u - 20 * d), "l": (0, 0.05 * u, 0.2 * u + 0.05)}, "ghost": {"r": (-8 * u + 12 * d, 0, 0), "l": (0, -0.22 * d, 0), "s": 1 + 0.13 * d}, "jaw": {"l": (0, 0, -0.1 * d - 0.02)}, "armR": {"r": (-95 * u - 30 * d, 0, 40 * u - 24 * d)}, "handR": {"r": (-20 * u, 0, 0)}, "cord": {"r": (30 * u - 82 * d, 0, 0)}, "phone": {"r": (30 * u - 20 * d, 0, 0)}, "armL": {"r": (-50 * u - 50 * d, 0, -14 * u)}, "door": {"r": (0, 0, 40 * u - 10 * d)}, "tail1": {"r": (20 * u, 0, 0)}}
    basics(f, "root", idle, walk, run, atk)
    return f


def dish():
    """Satellite Owl: 900 channels, nothing on, and it has been watching you instead."""
    f = Fig("dish", 2.3); f.air = True
    f.bone("root", (0, 0.05, 1.1), (0, 0.05, 1.5)); f.bone("head", (0, 0.0, 1.55), (0, 0, 2.1), "root"); f.bone("beak", (0, -0.4, 1.8), (0, -0.85, 1.75), "head"); f.bone("tail", (0, 0.42, 0.85), (0, 0.9, 0.55), "root")
    wh, grey, dk, blue, sil = f.mat("#e9edf2", "paint"), f.mat("#8e9bab", "feather"), f.mat("#3a4454", "feather"), f.mat("#1c4fae", "eye"), f.mat("#c4ccd6", "metal")
    yel, red, blk, cream = f.mat("#ffb81c", "plastic"), f.mat("#ff3324", "glow", 1), f.mat("#1b1d24", "plastic"), f.mat("#f3e7cf", "feather")
    B = f.ball
    f.fuse(grey, "root", [B(grey, "root", (0, 0.08, 1.08), (0.44, 0.4, 0.52)), B(grey, "root", (0, 0.17, 1.4), (0.36, 0.3, 0.26)), B(grey, "root", (0, 0.24, 0.82), (0.32, 0.34, 0.3))], 0.045, 5, 620)
    for r_ in range(4):   # a bib of feathers, row by row
        for i in range(5 - (r_ % 2)): a = (i - (4 - r_ % 2) / 2) * 21; p = dome((0, 0.08, 1.08), (0.45, 0.42, 0.53), a, 22 - r_ * 20, 1.0); f.ball(cream if (i + r_) % 3 else dk, "root", p, (0.1, 0.035, 0.125), (12 - r_ * 12, 0, a), seg=8)
    # the face: a dish, a horn on three arms, and two eyes that never blink
    f.fuse(grey, "head", [B(grey, "head", (0, 0.02, 1.84), (0.42, 0.32, 0.36)), B(grey, "head", (-0.26, 0.02, 2.06), (0.13, 0.12, 0.2), (0, -28, 0)), B(grey, "head", (0.26, 0.02, 2.06), (0.13, 0.12, 0.2), (0, 28, 0))], 0.04, 4, 420)
    f.lathe(wh, "head", [(0.0, 0.12), (0.2, 0.135), (0.4, 0.185), (0.56, 0.27), (0.6, 0.315), (0.625, 0.31), (0.6, 0.25), (0.42, 0.14), (0.2, 0.07), (0.0, 0.05)], (0, -0.05, 1.84), (90, 0, 0), 30)
    f.ring(dk, "head", [(0.608, 0.292), (0.64, 0.312), (0.62, 0.335), (0.595, 0.32)], (0, -0.05, 1.84), (90, 0, 0), 30)
    for i in range(12): a = 2 * PI * i / 12; f.tube(sil, "head", [(C(a) * 0.2, -0.193, 1.84 + S(a) * 0.2), (C(a) * 0.4, -0.243, 1.84 + S(a) * 0.4), (C(a) * 0.57, -0.335, 1.84 + S(a) * 0.57)], 0.009, 4)
    for s, _ in SIDES:
        f.ring(dk, "head", [(0.15, 0), (0.215, 0.02), (0.22, 0.05), (0.16, 0.06)], (s * 0.235, -0.19, 1.93), (90 - 6, 0, s * 14), 18); f.eye("head", (s * 0.235, -0.25, 1.93), 0.165, "#ffcf1a", (-s * 0.05, -1, -0.04), 0.5, "#fff6c9", glow=0.75, seg=16)
        f.box(dk, "head", (s * 0.23, -0.4, 2.1), (0.36, 0.05, 0.075), (0, s * -20, s * 12), 0.02)   # the frown
        f.tube(sil, "head", [(s * 0.32, 0.02, 2.16), (s * 0.46, 0.04, 2.5)], 0.016, 6)                # ears: two old aerials
        for k in range(4): z = 2.24 + k * 0.075; w = 0.17 - k * 0.032; x = s * (0.355 + k * 0.031); f.tube(sil, "head", [(x - w * 0.92, 0.03, z + s * 0.38 * w), (x + w * 0.92, 0.03, z - s * 0.38 * w)], 0.011, 5)
        f.ball(red, "head", (s * 0.468, 0.04, 2.52), 0.032, seg=8)
        f.tube(sil, "beak", [(s * 0.4, -0.3, 1.62), (s * 0.2, -0.62, 1.7), (s * 0.03, -0.84, 1.76)], 0.016, 5)
    f.tube(sil, "beak", [(0, -0.28, 1.36), (0, -0.62, 1.52), (0, -0.84, 1.72)], 0.018, 5); f.lathe(blk, "beak", [(0.09, 0), (0.095, 0.1), (0.06, 0.13), (0.05, 0.24), (0, 0.24)], (0, -0.98, 1.78), (-90, 0, 0), 12)
    f.lathe(yel, "beak", [(0.085, 0), (0.07, 0.09), (0.03, 0.2), (0.0, 0.24)], (0, -0.94, 1.77), (112, 0, 0), 9, (1, 1.2, 1)); f.lathe(yel, "beak", [(0.06, 0), (0.04, 0.07), (0.0, 0.12)], (0, -0.95, 1.71), (140, 0, 0), 8); f.ball(red, "beak", (0, -0.9, 1.885), 0.028, seg=6)
    # wings: solar panels, feathered with cable
    for s, n in SIDES:
        f.bone("wing" + n, (s * 0.38, 0.08, 1.4), (s * 0.95, 0.1, 1.5), "root"); f.bone("tip" + n, (s * 0.98, 0.1, 1.5), (s * 1.7, 0.12, 1.5), "wing" + n)
        f.ball(grey, "wing" + n, (s * 0.42, 0.08, 1.38), (0.2, 0.18, 0.2), seg=12)
        for b, x0, x1, hh, m in (("wing" + n, 0.44, 0.97, 0.66, 3), ("tip" + n, 1.0, 1.66, 0.54, 4)):
            f.box(sil, b, (s * (x0 + x1) / 2, 0.1, 1.42 - hh * 0.22), (x1 - x0, 0.05, hh), (-14, 0, 0), 0.012); w = (x1 - x0 - 0.05) / m
            for i in range(m):
                for j in range(3): dz = (j - 1) * (hh - 0.05) / 3; z = 1.42 - hh * 0.22 + dz * C(math.radians(14)); y = 0.1 + dz * S(math.radians(14)); f.box(blue, b, (s * (x0 + 0.025 + w * (i + 0.5)), y, z), (w - 0.02, 0.066, (hh - 0.05) / 3 - 0.02), (-14, 0, 0), 0)
            bar(f, dk, b, (s * x0, 0.1, 1.42 + hh * 0.27), (s * x1, 0.1, 1.42 + hh * 0.27), 0.034, 7)
            for i in range(m): x = s * (x0 + w * (i + 0.5)); f.tube(dk if i % 2 else grey, b, [(x, 0.18, 1.45 - hh * 0.7), (x + s * 0.03, 0.22, 1.36 - hh * 0.86), (x + s * 0.07, 0.24, 1.3 - hh * 1.0)], [0.06, 0.05, 0.008], 6, 0.45)
        f.ball(red if s < 0 else f.mat("#3dff7c", "glow", 1), "tip" + n, (s * 1.7, 0.1, 1.55), 0.035, seg=8)
        f.bone("leg" + n, (s * 0.17, 0.05, 0.65), (s * 0.19, 0, 0.3), "root"); f.tube(blk, "leg" + n, [(s * 0.17, 0.06, 0.72), (s * 0.19, 0.08, 0.5), (s * 0.19, 0.0, 0.32)], [0.045, 0.03, 0.03], 7)
        for k in range(3): f.tube(yel, "leg" + n, [(s * 0.19, 0, 0.33), (s * 0.19 + (k - 1) * 0.08, -0.1, 0.33), (s * 0.19 + (k - 1) * 0.1, -0.17, 0.25), (s * 0.19 + (k - 1) * 0.1, -0.16, 0.17)], [0.035, 0.032, 0.026, 0.004], 6)
        f.tube(yel, "leg" + n, [(s * 0.19, 0.02, 0.33), (s * 0.19, 0.1, 0.31), (s * 0.19, 0.12, 0.2)], [0.03, 0.025, 0.004], 6)
    for i in range(5): a = (i - 2) * 15; q = math.radians(a); f.box(dk if i % 2 else grey, "tail", (S(q) * 0.42, 0.42 + C(q) * 0.3, 0.68 - 0.02 * abs(i - 2)), (0.15, 0.55, 0.035), (-28, 0, -a), 0.015)
    f.tube(blk, "root", [(0.1, 0.4, 0.8), (0.2, 0.6, 0.45), (0.02, 0.62, 0.2), (0.16, 0.7, 0.02)], [0.02, 0.018, 0.018, 0.018], 6); f.lathe(sil, "root", [(0.032, 0), (0.032, 0.07), (0.01, 0.075), (0.008, 0.12)], (0.16, 0.7, 0.03), (165, 0, 0), 8)   # it unplugged itself

    def wings(t, k, a, o=0): return {**{"wing" + n: {"r": (0, -s * (o + a * sin(t, k)), 0)} for s, n in SIDES}, **{"tip" + n: {"r": (0, -s * (o * 0.4 + a * 0.8 * sin(t, k, -0.18)), 0)} for s, n in SIDES}}
    feet = lambda a, t: {"leg" + n: {"r": (a + 6 * sin(t, 2, 0.3 * (s > 0)), 0, 0)} for s, n in SIDES}
    idle = lambda t: {"root": {"l": (0, 0, -0.07 * sin(t, 3, -0.1))}, "head": {"r": (0, 24 * curve(t, (0, 0), (0.3, 0), (0.42, 1), (0.8, 1), (0.92, 0), (1, 0)), 16 * sin(t))}, "tail": {"r": (6 * sin(t, 3), 0, 0)}, **wings(t, 3, 24, 6), **feet(8, t)}
    walk = lambda t: {"root": {"l": (0, 0, -0.08 * sin(t, 2, -0.1)), "r": (12, 5 * sin(t), 0)}, "head": {"r": (-10, 0, 8 * sin(t))}, "tail": {"r": (-8 + 6 * sin(t, 2), 0, 0)}, **wings(t, 2, 30, 4), **feet(26, t)}
    run = lambda t: {"root": {"l": (0, 0, -0.1 * sin(t, 1, -0.1)), "r": (30, 0, 0)}, "head": {"r": (-26, 0, 0)}, "tail": {"r": (-14, 0, 0)}, **wings(t, 1, 38, 0), **feet(48, t)}

    def atk(t):   # the head goes all the way round, then it screams
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-24 * u + 24 * d, 0, 0), "l": (0, 0.12 * u - 0.25 * d, 0.14 * u)}, "head": {"r": (6 * u - 14 * d, 0, 360 * curve(t, (0, 0), (0.1, 0), (0.5, 1), (1, 1))), "s": 1 + 0.14 * d}, "beak": {"r": (0, 0, 0), "s": 1 + 0.4 * d}, **wings(t, 1, 0, 46 * u - 40 * d), **feet(-30 * u + 40 * d, t), "tail": {"r": (20 * k, 0, 0)}}
    basics(f, "root", idle, walk, run, atk)
    return f


def pipes():
    """Bagpipe Kraken: eight arms, three drones, one song. It is a long song."""
    f = Fig("pipes", 2.6)
    f.bone("root", (0, 0.05, 0.55), (0, 0.05, 1.0)); f.bone("bag", (0, 0.12, 0.95), (0, 0.2, 1.7), "root"); f.bone("chant", (0, -0.52, 0.95), (0, -0.85, 0.45), "root"); f.bone("hat", (0.05, 0.05, 1.7), (0.05, 0.05, 2.0), "bag")
    tart, plum, pink, wood, ivory, gold = f.mat("#c8202c", "tartan"), f.mat("#8d3aa8", "skin"), f.mat("#f29ac4", "food"), f.mat("#3b1f16", "paint", 0, 0.1), f.mat("#fbf2dc", "food"), f.mat("#f2b632", "metal")
    ging, green, dkp = f.mat("#e8641b", "fur"), f.mat("#155a40", "cloth"), f.mat("#5f2378", "skin")
    B = f.ball
    f.fuse(plum, "root", [B(plum, "root", (0, 0, 0.72), (0.5, 0.46, 0.33)), B(plum, "root", (0, -0.24, 0.9), (0.4, 0.3, 0.32)), B(plum, "root", (0, 0.1, 0.98), (0.44, 0.4, 0.3))], 0.045, 6, 620, 0.02, 7)
    f.fuse(tart, "bag", [B(tart, "bag", (0, 0.16, 1.4), (0.58, 0.56, 0.5)), B(tart, "bag", (0, 0.3, 1.15), (0.5, 0.46, 0.32)), B(tart, "bag", (-0.34, 0.1, 1.42), (0.34, 0.36, 0.33)), B(tart, "bag", (0.34, 0.1, 1.42), (0.34, 0.36, 0.33))], 0.05, 7, 900)
    f.lathe(green, "bag", [(0.44, -0.07), (0.52, -0.02), (0.52, 0.05), (0.42, 0.09)], (0, 0.07, 1.07), (-4, 0, 0), 22, (1, 0.98, 1))
    for i in range(16): a = 2 * PI * i / 16; f.tube(ging if i % 2 else gold, "bag", [(C(a) * 0.51, 0.07 + S(a) * 0.5, 1.05), (C(a) * 0.55, 0.07 + S(a) * 0.54, 0.96), (C(a) * 0.54, 0.07 + S(a) * 0.53, 0.88)], [0.02, 0.026, 0.008], 5)
    # three drones, tuned to three different evenings
    for x, y, z1, lean, b in ((-0.34, 0.34, 0.86, -20, "d0"), (0.02, 0.46, 1.12, -2, "d1"), (0.36, 0.34, 0.76, 17, "d2")):
        f.bone(b, (x, y, 1.62), (x, y, 2.2), "bag"); L = z1
        f.lathe(wood, b, [(0.05, 0), (0.06, 0.03), (0.045, 0.06), (0.045, L * 0.42), (0.062, L * 0.44), (0.062, L * 0.52), (0.04, L * 0.54), (0.04, L * 0.8), (0.055, L * 0.84), (0.095, L * 0.95), (0.1, L), (0.05, L), (0.04, L * 0.93), (0, L * 0.93)], (x, y, 1.64), (-13, lean, 0), 12)
        for q in (0.05, 0.43, 0.53, 0.985): r = {0.05: 0.068, 0.43: 0.068, 0.53: 0.066, 0.985: 0.108}[q]; m = K.Fig._m((x, y, 1.64), (-13, lean, 0)); p = m @ K.Vector((0, 0, L * q)); f.lathe(ivory if q < 0.9 else gold, b, [(r - 0.012, -0.022), (r, 0), (r - 0.012, 0.022)], tuple(p), (-13, lean, 0), 12)
        m = K.Fig._m((x, y, 1.64), (-13, lean, 0)); p = m @ K.Vector((0.0, -0.06, L * 0.5)); f.tube(gold, b, [tuple(p), (p.x + 0.02, p.y - 0.03, p.z - 0.12), (p.x + 0.02, p.y - 0.02, p.z - 0.2)], [0.012, 0.014, 0.032], 6)
    # the face: eyebrows, moustache, no patience
    for s, n in SIDES:
        f.eye("root", (s * 0.2, -0.46, 1.06), 0.155, "#2bb673", (s * 0.12, -1, 0.0), 0.42, "#fff8e0", lid=dkp, lidcut=0.2, lidrot=-28, seg=16)
        f.fuse(ging, "root", [B(ging, "root", (s * (0.09 + 0.09 * k), -0.6 + 0.025 * k, 1.21 + 0.03 * k), (0.075, 0.06, 0.055 + 0.012 * (k % 2)), (0, -s * 22, 0)) for k in range(4)], 0.022, 1, 130, 0.02, 14)
        f.fuse(ging, "root", [B(ging, "root", (s * (0.06 + 0.085 * k), -0.665 + 0.03 * k, 0.87 - 0.032 * k + 0.02 * max(0, k - 2) ** 2), (0.085 - 0.012 * k, 0.065 - 0.006 * k, 0.07 - 0.009 * k)) for k in range(5)], 0.02, 1, 170, 0.015, 14)
        f.ball(pink, "root", (s * 0.34, -0.4, 0.88), (0.08, 0.04, 0.055), seg=8)
    f.ball(pink, "root", (0, -0.67, 0.98), (0.1, 0.1, 0.09), seg=12)   # a red nose, from all the blowing
    f.lathe(wood, "chant", [(0.075, 0), (0.05, 0.05), (0.036, 0.1), (0.034, 0.5), (0.05, 0.56), (0.085, 0.64), (0.09, 0.67), (0.04, 0.66), (0, 0.6)], (0, -0.64, 0.79), (152, 0, 0), 12); f.lathe(ivory, "chant", [(0.08, -0.02), (0.09, 0), (0.08, 0.02)], (0, -0.93, 0.235), (152, 0, 0), 12)
    for k in range(5): z = 0.68 - k * 0.075; f.lathe(gold, "chant", [(0.016, 0), (0.01, 0.012)], (0, -0.735 - k * 0.0399, z), (62, 0, 0), 7)
    f.tube(wood, "root", [(0.12, -0.6, 0.78), (0.34, -0.62, 0.72), (0.5, -0.46, 0.86), (0.54, -0.2, 1.1)], [0.03, 0.034, 0.036, 0.04], 8)
    # a tam with a pompom
    f.lathe(green, "hat", [(0.24, -0.02), (0.3, 0.0), (0.44, 0.07), (0.42, 0.13), (0.2, 0.18), (0.0, 0.19)], (0.02, -0.02, 1.8), (10, 9, 0), 18); f.lathe(gold, "hat", [(0.25, -0.05), (0.27, 0), (0.25, 0.03)], (0.02, -0.02, 1.8), (10, 9, 0), 18); f.ball(ging, "hat", (0.05, -0.04, 2.03), 0.1, seg=10); f.tube(ivory, "hat", [(-0.24, -0.16, 1.88), (-0.34, -0.2, 2.06), (-0.4, -0.13, 2.24)], [0.03, 0.045, 0.005], 7, 0.3)
    # eight arms
    for i in range(8):
        a = math.radians(22.5 + 45 * i - 90); cx, cy = C(a), S(a); q = f"t{i}"; f.bone(q, (cx * 0.36, cy * 0.34, 0.6), (cx * 0.8, cy * 0.78, 0.2), "root"); f.bone(q + "b", (cx * 0.86, cy * 0.84, 0.17), (cx * 1.4, cy * 1.35, 0.2), q); w = 0.2 if i % 2 else -0.2; ox, oy = -cy * w, cx * w
        P = [(cx * 0.3, cy * 0.28, 0.62), (cx * 0.56, cy * 0.53, 0.5), (cx * 0.76, cy * 0.73, 0.24), (cx * 0.98, cy * 0.95, 0.1), (cx * 1.2 + ox * 0.4, cy * 1.16 + oy * 0.4, 0.1), (cx * 1.38 + ox, cy * 1.33 + oy, 0.2), (cx * 1.42 + ox * 1.8, cy * 1.37 + oy * 1.8, 0.36), (cx * 1.32 + ox * 2.2, cy * 1.27 + oy * 2.2, 0.44)]
        f.tube(plum, [q, q + "b"], P, [0.19, 0.155, 0.125, 0.105, 0.085, 0.065, 0.042, 0.015], 9)
        for k in range(3, 7): p, r = P[k], [0.105, 0.085, 0.065, 0.042][k - 3]; up = 0 if k < 5 else 0.5; f.lathe(pink, q + "b", [(r * 0.62, 0), (r * 0.7, 0.02), (r * 0.34, 0.012)], (p[0] - cx * r * 0.75 * (1 if k > 4 else 0.0) + cy * 0, p[1] - cy * r * 0.75 * (1 if k > 4 else 0.0), p[2] + (r * 0.8 if k < 5 else r * 0.3)), (0, 0, 0) if not up else (math.degrees(-up * -cy) * 1.6, math.degrees(up * -cx) * 1.6, 0), 8)

    def arms(t, a, b, k=1, sp=0.0): return {**{f"t{i}": {"r": (a * sin(t, k, i * 0.375) * C(math.radians(45 * i - 67.5)), 0, a * 0.7 * sin(t, k, i * 0.375 + 0.25)), "l": (0, 0, 0.004 * a * max(0, sin(t, k, i * 0.375)))} for i in range(8)}, **{f"t{i}b": {"r": (0, 0, b * sin(t, k, i * 0.375 - 0.15)), "l": (0, 0, 0.005 * b * max(0, sin(t, k, i * 0.375 - 0.1)))} for i in range(8)}}
    pump = lambda k: {"s": (1 + 0.07 * k, 1 + 0.07 * k, 1 - 0.07 * k)}
    dr = lambda t, a, k: {f"d{i}": {"r": (a * sin(t, k, 0.2 * i), a * sin(t, k, 0.2 * i + 0.3), 0)} for i in range(3)}
    idle = lambda t: {"root": {"l": (0, 0, 0.03 * sin(t, 2))}, "bag": pump(sin(t, 2, 0.25)), "hat": {"r": (3 * sin(t, 2), 4 * sin(t), 0)}, "chant": {"r": (6 * sin(t, 2), 0, 5 * sin(t, 4))}, **dr(t, 3, 2), **arms(t, 9, 15)}
    walk = lambda t: {"root": {"l": (0, 0, 0.05 * sin(t, 2)), "r": (4, 5 * sin(t), 0)}, "bag": {**pump(sin(t, 2, 0.3)), "r": (0, -4 * sin(t), 0)}, "hat": {"r": (5 * sin(t, 2), 0, 0)}, "chant": {"r": (10 * sin(t, 2), 0, 0)}, **dr(t, 5, 2), **arms(t, 26, 22)}
    run = lambda t: {"root": {"l": (0, 0, 0.12 * abs(sin(t))), "r": (14, 6 * sin(t), 0)}, "bag": {**pump(1.4 * sin(t, 2, 0.3)), "r": (-6, 0, 0)}, "hat": {"r": (-10 + 6 * sin(t, 2), 0, 0)}, "chant": {"r": (-24, 0, 0)}, **dr(t, 8, 2), **arms(t, 38, 30)}

    def atk(t):   # a deep breath, then all of it at once
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-7 * u + 5 * d, 0, 0), "l": (0, 0.06 * u - 0.12 * d, 0.1 * u)}, "bag": {"s": (1 + 0.24 * u - 0.24 * d, 1 + 0.24 * u - 0.2 * d, 1 + 0.12 * u - 0.24 * d)}, "chant": {"r": (24 * u - 52 * d, 0, 0), "s": 1 + 0.2 * d}, "hat": {"l": (0, 0, 0.16 * u + 0.24 * d), "r": (-10 * d, 0, 0)}, **{f"d{i}": {"r": (-6 * u + 14 * d * sin(t, 9, 0.3 * i), 10 * d * sin(t, 8, 0.2 * i), 0)} for i in range(3)}, **{f"t{i}": {"r": (0, 0, 0), "s": 1 - 0.1 * u + 0.1 * d, "l": (0, 0, 0.06 * u)} for i in range(8)}, **{f"t{i}b": {"r": (0, 0, 40 * u * (1 if i % 2 else -1))} for i in range(8)}}
    basics(f, "root", idle, walk, run, atk)
    return f


def escape():
    """Fire-Escape Mantis: it prays you will use the stairs. Laundry day is every day."""
    f = Fig("escape", 3.0)
    f.bone("root", (0, 0.35, 1.05), (0, 0.35, 1.5)); f.bone("chest", (0, -0.1, 1.2), (0, -0.4, 2.1), "root"); f.bone("head", (0, -0.5, 2.25), (0, -0.7, 2.6), "chest"); f.bone("deck", (0, 0.5, 1.2), (0, 1.3, 1.5), "root"); f.bone("wash", (0, 1.0, 1.95), (0, 1.0, 1.5), "deck")
    ox, blk, yel, brass, red = f.mat("#a63a26", "paint"), f.mat("#2a2d36", "paint", 0, 0.3), f.mat("#ffc61a", "paint"), f.mat("#e9b13a", "metal"), f.mat("#e21f26", "paint")
    lime, clay, leaf = f.mat("#8fcf3c", "skin"), f.mat("#c9643a", "asphalt"), f.mat("#3f9a3a", "food")
    # the landing it carries: grating, rails, flower pots, the washing
    Z = 1.22
    f.box(ox, "deck", (0, 0.86, Z), (1.02, 1.5, 0.07), bevel=0.02)
    for i in range(9): f.box(blk, "deck", (0, 0.2 + i * 0.165, Z + 0.045), (0.94, 0.05, 0.03), bevel=0)
    for s, _ in SIDES:
        bar(f, ox, "deck", (s * 0.49, 0.14, Z + 0.52), (s * 0.49, 1.58, Z + 0.52), 0.032, 7)
        for i in range(8): y = 0.16 + i * 0.2; f.tube(blk, "deck", [(s * 0.49, y, Z + 0.02), (s * (0.49 + (0.05 if i % 2 else -0.0)), y, Z + 0.26), (s * 0.49, y, Z + 0.5)], 0.015, 5)
        for y in (0.14, 1.58): f.lathe(brass, "deck", [(0.03, 0), (0.05, 0.03), (0.03, 0.07), (0, 0.08)], (s * 0.49, y, Z + 0.54), seg=8)
    bar(f, ox, "deck", (-0.49, 1.58, Z + 0.52), (0.49, 1.58, Z + 0.52), 0.032, 7)
    for i in range(4): x = -0.3 + i * 0.2; bar(f, blk, "deck", (x, 1.58, Z), (x, 1.58, Z + 0.5), 0.015, 5)
    # a second flight on top, going nowhere
    for s, _ in SIDES: f.box(ox, "deck", (s * 0.27, 1.02, Z + 0.62), (0.05, 1.16, 0.12), (40, 0, 0), 0.012); bar(f, blk, "deck", (s * 0.27, 0.6, Z + 0.62), (s * 0.27, 1.42, Z + 1.32), 0.02, 6); bar(f, blk, "deck", (s * 0.27, 1.42, Z + 0.98), (s * 0.27, 1.42, Z + 1.32), 0.02, 6)
    for i in range(6): f.box(blk, "deck", (0, 0.66 + i * 0.15, Z + 0.28 + i * 0.137), (0.52, 0.16, 0.035), bevel=0.008); f.box(yel, "deck", (0, 0.585 + i * 0.15, Z + 0.29 + i * 0.137), (0.52, 0.02, 0.04), bevel=0)
    for x, y, c in ((-0.33, 0.3, "#ff4f8b"), (0.34, 0.34, "#ffd21f"), (0.36, 1.42, "#ff7a1a")):
        f.lathe(clay, "deck", [(0.075, 0), (0.11, 0.15), (0.125, 0.15), (0.125, 0.19), (0.1, 0.19), (0.0, 0.17)], (x, y, Z + 0.05), seg=10)
        for k in range(5): a = k * 1.257; f.tube(leaf, "deck", [(x, y, Z + 0.2), (x + C(a) * 0.09, y + S(a) * 0.09, Z + 0.33), (x + C(a) * 0.15, y + S(a) * 0.15, Z + 0.3)], [0.014, 0.03, 0.004], 5, 0.4)
        for k in range(4): a = k * 1.571 + 0.4; f.ball(f.mat(c, "food"), "deck", (x + C(a) * 0.07, y + S(a) * 0.07, Z + 0.39 + 0.02 * k), (0.05, 0.05, 0.04), seg=7)
    f.tube(f.mat("#f4efe2", "cloth"), "deck", [(-0.49, 1.56, Z + 0.62), (0, 1.62, Z + 0.55), (0.49, 1.56, Z + 0.62)], 0.012, 4)
    sh, sk = f.mat("#ff5c8a", "cloth"), f.mat("#4fb4ff", "cloth"); wd = f.mat("#fffdf5", "cloth")   # polka-dot shorts and one sock
    f.sheet(sh, "wash", [[(-0.38 + 0.09 * i, 1.64 + 0.012 * (i % 2), Z + 0.56 - 0.1 * j) for i in range(5)] for j in range(3)], 0.03)
    for q in (0, 1): f.sheet(sh, "wash", [[(-0.4 + 0.22 * q + 0.09 * i, 1.65 + 0.012 * (i % 2), Z + 0.38 - 0.09 * j) for i in range(3)] for j in range(3)], 0.03)
    for x, z in ((-0.3, 0.46), (-0.12, 0.42), (-0.33, 0.3), (-0.06, 0.28), (-0.2, 0.5)): f.ball(wd, "wash", (x, 1.672, Z + z), (0.025, 0.012, 0.025), seg=7)
    f.tube(sk, "wash", [(0.24, 1.65, Z + 0.56), (0.24, 1.65, Z + 0.34), (0.26, 1.66, Z + 0.22), (0.36, 1.66, Z + 0.17)], [0.055, 0.055, 0.06, 0.04], 8, 0.5); f.lathe(wd, "wash", [(0.058, -0.03), (0.062, 0), (0.058, 0.03)], (0.24, 1.65, Z + 0.52), seg=8, scale=(1, 0.55, 1))
    # iron bones, with the green showing
    f.tube(lime, ["root", "chest"], [(0, 0.3, 1.06), (0, 0.05, 1.22), (0, -0.14, 1.55), (0, -0.34, 1.95), (0, -0.48, 2.24)], [0.19, 0.2, 0.16, 0.14, 0.1], 12)
    for i, (y, z, r) in enumerate(((0.12, 1.18, 0.215), (-0.05, 1.36, 0.195), (-0.16, 1.58, 0.18), (-0.27, 1.8, 0.165), (-0.37, 2.0, 0.15))): f.lathe(ox if i % 2 else blk, "chest" if i else "root", [(r, -0.05), (r + 0.025, 0), (r, 0.05)], (0, y, z), (26 if i else 50, 0, 0), 14)
    f.box(red, "chest", (0, -0.42, 1.66), (0.26, 0.05, 0.34), (24, 0, 0), 0.02); words(f, wd, "chest", "PUSH", (0, -0.448, 1.7), 0.09, (114, 0, 0), 0.006)
    # the head is the alarm bell. Yes, it works
    f.lathe(red, "head", [(0.0, 0.0), (0.24, 0.0), (0.3, 0.04), (0.31, 0.1), (0.25, 0.19), (0.12, 0.25), (0.0, 0.26)], (0, -0.5, 2.5), (90, 0, 0), 24); f.ring(brass, "head", [(0.31, 0.0), (0.325, 0.02), (0.31, 0.045)], (0, -0.5, 2.5), (90, 0, 0), 24); f.lathe(brass, "head", [(0.06, 0), (0.05, 0.04), (0, 0.05)], (0, -0.75, 2.5), (90, 0, 0), 10)
    f.fuse(lime, "head", [f.ball(lime, "head", (0, -0.42, 2.48), (0.24, 0.17, 0.22)), f.ball(lime, "head", (0, -0.56, 2.2), (0.1, 0.12, 0.1)), f.ball(lime, "head", (0, -0.5, 2.3), (0.15, 0.13, 0.12))], 0.03, 4, 260)
    for s, _ in SIDES:
        f.eye("head", (s * 0.29, -0.6, 2.6), 0.15, "#ff8a00", (s * 0.4, -1, 0.0), 0.32, "#f2ffb0", lid=ox, lidcut=0.3, lidrot=-30, seg=16, slit=0.6)
        f.tube(blk, "head", [(s * 0.1, -0.5, 2.76), (s * 0.2, -0.62, 2.96), (s * 0.34, -0.8, 3.02), (s * 0.44, -0.94, 2.94)], [0.02, 0.016, 0.012, 0.01], 5); f.ball(f.mat("#ff2a1a", "glow", 1), "head", (s * 0.445, -0.95, 2.93), 0.035, seg=8)
        f.tube(ox, "head", [(s * 0.07, -0.6, 2.2), (s * 0.11, -0.72, 2.14), (s * 0.03, -0.8, 2.08)], [0.04, 0.032, 0.006], 6)
    bar(f, brass, "head", (0.2, -0.56, 2.24), (0.27, -0.8, 2.36), 0.014); f.ball(brass, "head", (0.27, -0.81, 2.38), 0.045, seg=8)
    # its arms are the ladders that drop down
    for s, n in SIDES:
        f.bone("arm" + n, (s * 0.17, -0.3, 1.95), (s * 0.5, -0.45, 1.5), "chest"); f.bone("saw" + n, (s * 0.52, -0.5, 1.5), (s * 0.45, -1.1, 2.2), "arm" + n); f.bone("tip" + n, (s * 0.47, -1.12, 2.3), (s * 0.45, -1.75, 1.9), "saw" + n)
        f.tube(ox, "arm" + n, [(s * 0.14, -0.3, 1.95), (s * 0.4, -0.34, 1.78), (s * 0.52, -0.48, 1.5)], [0.08, 0.075, 0.07], 9); f.lathe(brass, "arm" + n, [(0.1, -0.08), (0.11, 0), (0.1, 0.08)], (s * 0.52, -0.49, 1.5), (0, 90, 0), 12)
        for b, a, c, m in (("saw" + n, (s * 0.52, -0.52, 1.52), (s * 0.48, -1.12, 2.32), 5), ("tip" + n, (s * 0.48, -1.12, 2.32), (s * 0.44, -1.86, 1.7), 5)):
            v = [q - p for p, q in zip(a, c)]
            for q in (-0.12, 0.12): bar(f, ox if b[0] == "s" else blk, b, (a[0] + q, a[1], a[2]), (c[0] + q, c[1], c[2]), 0.032, 7)
            for i in range(m): k = (i + 0.5) / m; p = [a[j] + v[j] * k for j in range(3)]; bar(f, yel, b, (p[0] - 0.12, p[1], p[2]), (p[0] + 0.12, p[1], p[2]), 0.024, 6)
        for q in (-0.12, 0.12): f.lathe(f.mat("#dfe5ec", "chrome"), "tip" + n, [(0.045, 0), (0.035, 0.1), (0.0, 0.28)], (s * 0.44 + q, -1.84, 1.72), (128, 0, 0), 7); f.lathe(brass, "saw" + n, [(0.06, -0.03), (0.06, 0.03)], (s * 0.48 + q, -1.12, 2.32), (0, 90, 0), 10)
        for j, y in enumerate((0.1, 0.62)):
            b = f"leg{n}{j}"; o = -0.32 if j == 0 else 0.34; f.bone(b, (s * 0.2, y, 1.12), (s * 0.7, y + o, 1.4), "root"); f.bone(b + "b", (s * 0.74, y + o * 0.7, 1.48), (s * 1.0, y + o * 1.6, 0.05), b)
            f.tube(ox, b, [(s * 0.14, y, 1.1), (s * 0.46, y + o * 0.35, 1.32), (s * 0.74, y + o * 0.7, 1.48)], [0.075, 0.06, 0.055], 8); f.ball(brass, b, (s * 0.74, y + o * 0.7, 1.48), 0.075, seg=10)
            f.tube(blk, b + "b", [(s * 0.74, y + o * 0.7, 1.48), (s * 0.94, y + o * 1.15, 0.8), (s * 1.02, y + o * 1.6, 0.06)], [0.05, 0.04, 0.03], 7); f.lathe(ox, b + "b", [(0.11, 0), (0.1, 0.03), (0.04, 0.07)], (s * 1.02, y + o * 1.6, 0.0), seg=10)

    ph = lambda n, j: 0.5 * ((j + (n == "R")) % 2)
    legs = lambda t, a: {**{f"leg{n}{j}": {"r": (a * sin(t, 1, ph(n, j)), -s * a * 0.55 * max(0, cos(t, 1, ph(n, j))), 0)} for s, n in SIDES for j in (0, 1)}, **{f"leg{n}{j}b": {"r": (-a * 0.5 * sin(t, 1, ph(n, j)), s * a * 0.4 * max(0, cos(t, 1, ph(n, j))), 0)} for s, n in SIDES for j in (0, 1)}}
    arms = lambda a, b, c, sp=0: {**{"arm" + n: {"r": (a, 0, s * sp)} for s, n in SIDES}, **{"saw" + n: {"r": (b, 0, 0)} for _, n in SIDES}, **{"tip" + n: {"r": (c, 0, 0)} for _, n in SIDES}}
    idle = lambda t: {"root": {"l": (0, 0, 0.02 * sin(t))}, "chest": {"r": (3 * sin(t), 0, 4 * sin(t, 1, 0.2))}, "head": {"r": (5 * sin(t, 1, 0.3), 10 * curve(t, (0, 0), (0.4, 0), (0.5, 1), (0.8, 1), (0.9, 0), (1, 0)), 18 * sin(t))}, "wash": {"r": (6 * sin(t, 2), 3 * sin(t), 0)}, "deck": {"r": (1.2 * sin(t, 1, 0.3), 0, 0)}, **arms(5 * sin(t, 2), 6 * sin(t, 2, 0.2), 12 * sin(t, 2, 0.35))}
    walk = lambda t: {"root": {"l": (0, 0, 0.04 * abs(sin(t))), "r": (2, 2.5 * sin(t), 4 * sin(t))}, "chest": {"r": (5 + 4 * sin(t, 2), 0, -5 * sin(t))}, "head": {"r": (-4 - 4 * sin(t, 2), 0, 0)}, "wash": {"r": (14 * sin(t, 2), 8 * sin(t), 0)}, "deck": {"r": (2 * sin(t, 2), 0, 0)}, **legs(t, 24), **arms(6 * sin(t, 2), 0, 10 * sin(t, 2, 0.2))}
    run = lambda t: {"root": {"l": (0, 0, 0.09 * abs(sin(t))), "r": (6, 3 * sin(t), 6 * sin(t))}, "chest": {"r": (18, 0, 0)}, "head": {"r": (-14, 0, 0)}, "wash": {"r": (40 + 14 * sin(t, 2), 0, 0)}, "deck": {"r": (3 * sin(t, 2), 0, 0)}, **legs(t, 36), **arms(-14, -10, 26)}

    def atk(t):   # both ladders go up, unfold, and come down like an extension ladder does
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-7 * u + 6 * d, 0, 0), "l": (0, 0.1 * u - 0.14 * d, 0)}, "chest": {"r": (-20 * u + 26 * d, 0, 0)}, "head": {"r": (12 * u - 14 * d, 0, 22 * d * sin(t, 14))}, "deck": {"r": (-5 * k, 0, 0)}, "wash": {"r": (-20 * u + 50 * d, 0, 0)}, **arms(-46 * u + 4 * d, -34 * u + 26 * d, -58 * u - 14 * d, 12 * u - 6 * d)}
    basics(f, "root", idle, walk, run, atk, hit=lambda t, k: {"head": {"r": (0, 0, 26 * k * sin(t, 8))}}, fall=0.9)
    return f


def lamp():
    """Streetlamp Giraffe: comes on at dusk, sees everything, tells nobody. Dogs have a complicated relationship with it."""
    f = Fig("lamp", 4.1)
    f.bone("root", (0, 0.35, 1.45), (0, 0.35, 1.9)); f.bone("neck1", (0, -0.25, 1.7), (0, -0.5, 2.7), "root"); f.bone("neck2", (0, -0.5, 2.65), (0, -0.6, 3.5), "neck1"); f.bone("head", (0, -0.68, 3.72), (0, -1.4, 3.75), "neck2"); f.bone("jaw", (0, -0.98, 3.6), (0, -1.45, 3.5), "head"); f.bone("tail", (0, 1.05, 1.7), (0, 1.35, 1.0), "root")
    gol, pat, iron, brass, blk = f.mat("#f0b02e", "skin"), f.mat("#8a4a1e", "skin"), f.mat("#1d6350", "paint", 0, 0.35), f.mat("#e2aa38", "metal"), f.mat("#1d2026", "paint")
    lit, warm, paper = f.mat("#fff3b0", "glow", 1), f.mat("#ffc94a", "glow", 0.85), f.mat("#fff8e8", "paper")
    B = f.ball
    f.fuse(gol, "root", [B(gol, "root", (0, 0.62, 1.55), (0.42, 0.5, 0.4)), B(gol, "root", (0, 0.1, 1.62), (0.42, 0.5, 0.44)), B(gol, "root", (0, -0.2, 1.72), (0.33, 0.33, 0.36)), B(gol, "root", (0, 0.88, 1.56), (0.34, 0.24, 0.33))], 0.05, 5, 760, 0.02, 5)
    rn = random.Random(7); spots = [(a, e) for e, st, o in ((8, 46, 0), (38, 60, 25), (-24, 56, 18)) for a in range(o, 360, st)]
    for a, e in spots:   # the pattern: riveted plates
        p = dome((0, 0.36, 1.6), (0.41, 0.78, 0.42), a, e, 1.0)
        if p[1] < -0.35 or p[2] > 2.02: continue
        n = K.Vector(((p[0]) / 0.41 ** 2, (p[1] - 0.36) / 0.78 ** 2, (p[2] - 1.6) / 0.42 ** 2)).normalized(); e_ = n.to_track_quat("Z", "Y").to_euler(); f.lathe(pat, "root", [(0.15, -0.09), (0.16, 0.0), (0.135, 0.03), (0, 0.045)], p, tuple(math.degrees(x) for x in e_), rn.choice((5, 6, 6)), (rn.uniform(0.85, 1.2), rn.uniform(0.8, 1.1), 1))
    # the neck: a cast-iron lamp post, fluted, with a lost cat and a swan-neck top
    T = [(0, -0.22, 1.72), (0, -0.33, 2.05), (0, -0.43, 2.5), (0, -0.5, 2.95), (0, -0.53, 3.35), (0, -0.62, 3.62), (0, -0.8, 3.76)]
    f.tube(iron, ["neck1", "neck2", "head"], T, [0.24, 0.15, 0.115, 0.1, 0.095, 0.09, 0.1], 12)
    f.lathe(iron, "neck1", [(0.32, -0.12), (0.36, -0.02), (0.3, 0.06), (0.22, 0.12), (0.2, 0.3)], (0, -0.24, 1.8), (16, 0, 0), 16)
    for i in range(8): a = i * PI / 4; f.tube(iron, "neck1", [(C(a) * 0.2, -0.28 + S(a) * 0.19, 1.98), (C(a) * 0.135, -0.4 + S(a) * 0.13, 2.32), (C(a) * 0.115, -0.455 + S(a) * 0.11, 2.6)], [0.03, 0.022, 0.012], 5)
    for y, z, r, b in ((-0.27, 1.93, 0.225, "neck1"), (-0.465, 2.66, 0.14, "neck1"), (-0.535, 3.38, 0.125, "neck2")): f.lathe(brass, b, [(r - 0.03, -0.05), (r, -0.02), (r, 0.02), (r - 0.03, 0.05)], (0, y, z), (12, 0, 0), 14)
    f.box(paper, "neck2", (0.0, -0.625, 2.98), (0.3, 0.02, 0.38), (7, 4, 0), 0); words(f, f.mat("#d9232e", "plastic"), "neck2", "LOST", (0.005, -0.655, 3.1), 0.1, (97, 0, 4), 0.004); f.ball(pat, "neck2", (0, -0.632, 2.93), (0.075, 0.012, 0.065), seg=10)
    for s, _ in SIDES: f.lathe(pat, "neck2", [(0.028, 0), (0, 0.06)], (s * 0.045, -0.634, 2.98), (7, 0, 0), 4); f.ball(lit, "neck2", (s * 0.028, -0.645, 2.935), (0.012, 0.006, 0.014), seg=5)
    f.box(blk, "neck2", (0, -0.612, 2.98), (0.02, 0.02, 0.44), (7, 0, 0), 0)
    for s, _ in SIDES:   # the crossbar, with a hanging basket and a banner
        f.tube(iron, "neck1", [(s * 0.08, -0.45, 2.58), (s * 0.3, -0.45, 2.66), (s * 0.5, -0.45, 2.6)], [0.03, 0.025, 0.02], 6); f.ball(brass, "neck1", (s * 0.51, -0.45, 2.6), 0.035, seg=8)
    f.bone("bask", (0.46, -0.45, 2.58), (0.46, -0.45, 2.2), "neck1"); f.bone("flag", (-0.42, -0.45, 2.58), (-0.42, -0.45, 2.1), "neck1")
    for k in range(3): a = k * 2.094; bar(f, blk, "bask", (0.46, -0.45, 2.57), (0.46 + C(a) * 0.13, -0.45 + S(a) * 0.13, 2.34), 0.007, 4)
    f.ball(f.mat("#6b4526", "fur"), "bask", (0.46, -0.45, 2.36), (0.15, 0.15, 0.15), (180, 0, 0), seg=12, cut=0.0)
    for k in range(11): a = k * 2.4; r = 0.045 + 0.011 * k; f.ball(f.mat(("#ff5fa2", "#ffffff", "#8a5cff")[k % 3], "food"), "bask", (0.46 + C(a) * r, -0.45 + S(a) * r, 2.4 + 0.05 * C(r * 9)), 0.042, seg=7)
    for k in range(5): a = k * 1.257; f.tube(f.mat("#4aa53f", "food"), "bask", [(0.46 + C(a) * 0.12, -0.45 + S(a) * 0.12, 2.38), (0.46 + C(a) * 0.19, -0.45 + S(a) * 0.19, 2.3), (0.46 + C(a) * 0.18, -0.45 + S(a) * 0.18, 2.17)], [0.02, 0.026, 0.005], 5, 0.5)
    f.sheet(f.mat("#ff4f6d", "cloth"), "flag", [[(-0.3 - 0.075 * i, -0.45 + 0.012 * S(i * 2 + j), 2.56 - 0.13 * j + (0.07 if j == 4 and i in (1, 2) else 0)) for i in range(4)] for j in range(5)], 0.015); f.ball(warm, "flag", (-0.41, -0.468, 2.32), (0.06, 0.012, 0.06), seg=10)
    # the head: a lamp with a muzzle, and the light falls out of its mouth
    f.fuse(iron, "head", [B(iron, "head", (0, -0.88, 3.8), (0.2, 0.26, 0.17)), B(iron, "head", (0, -1.16, 3.74), (0.23, 0.32, 0.12)), B(iron, "head", (0, -1.4, 3.7), (0.2, 0.15, 0.1))], 0.03, 5, 460)
    f.ring(brass, "head", [(0.2, -0.02), (0.265, -0.03), (0.27, 0.0), (0.22, 0.02)], (0, -1.18, 3.655), (3, 0, 0), 20, (1, 1.42, 1)); f.ball(lit, "head", (0, -1.18, 3.66), (0.2, 0.3, 0.13), (183, 0, 0), seg=16, cut=0.0)
    f.tube(iron, "jaw", [(-0.2, -1.0, 3.58), (-0.21, -1.32, 3.5), (0, -1.55, 3.47), (0.21, -1.32, 3.5), (0.2, -1.0, 3.58)], [0.03, 0.04, 0.055, 0.04, 0.03], 7)
    for s, _ in SIDES:
        f.eye("head", (s * 0.19, -0.95, 3.89), 0.12, "#5a3208", (s * 0.55, -1, 0.05), 0.55, "#fffbe8", lid=pat, lidcut=0.05, lidrot=-22, seg=14)
        for k in range(3): f.tube(blk, "head", [(s * (0.2 + 0.05 * k), -1.05 + 0.03 * k, 3.95), (s * (0.24 + 0.07 * k), -1.13 + 0.04 * k, 3.985)], [0.012, 0.002], 4)
        f.tube(iron, "head", [(s * 0.09, -0.76, 3.92), (s * 0.12, -0.73, 4.1)], [0.035, 0.026], 7); f.lathe(brass, "head", [(0.04, 0), (0.045, 0.03), (0.03, 0.05)], (s * 0.12, -0.73, 4.08), seg=8); f.ball(warm, "head", (s * 0.122, -0.728, 4.175), (0.055, 0.055, 0.065), seg=10)
        f.lathe(gol, "head", [(0.03, 0), (0.075, 0.09), (0.05, 0.2), (0, 0.28)], (s * 0.2, -0.76, 3.84), (0, s * 72, 0), 8, (1, 0.45, 1)); f.ball(blk, "head", (s * 0.07, -1.535, 3.72), (0.022, 0.015, 0.018), seg=6)
    f.tube(gol, "tail", [(0, 1.08, 1.75), (0, 1.26, 1.6), (0, 1.32, 1.3), (0, 1.3, 1.02)], [0.05, 0.034, 0.028, 0.026], 7); f.box(blk, "tail", (0, 1.3, 0.93), (0.13, 0.09, 0.15), bevel=0.025)   # it ends in a plug
    for s, _ in SIDES: f.box(brass, "tail", (s * 0.035, 1.3, 0.81), (0.022, 0.05, 0.11), bevel=0.004)
    for s, n in SIDES:
        for j, y in enumerate((-0.08, 0.82)):
            b = f"leg{n}{j}"; f.bone(b, (s * 0.24, y, 1.4), (s * 0.27, y, 0.8), "root"); f.bone(b + "b", (s * 0.27, y, 0.76), (s * 0.28, y, 0.1), b)
            f.tube(gol, [b, b + "b"], [(s * 0.23, y, 1.5), (s * 0.27, y, 1.12), (s * 0.27, y - 0.02, 0.78), (s * 0.28, y, 0.45), (s * 0.28, y, 0.24)], [0.18, 0.12, 0.1, 0.075, 0.08], 10); f.lathe(pat, b, [(0.1, -0.05), (0.118, 0), (0.1, 0.05)], (s * 0.27, y - 0.02, 0.78), seg=10)
            f.lathe(iron, b + "b", [(0.16, 0), (0.165, 0.05), (0.13, 0.08), (0.135, 0.15), (0.095, 0.2), (0.09, 0.28)], (s * 0.28, y, 0), seg=8); f.lathe(brass, b + "b", [(0.095, -0.02), (0.108, 0), (0.095, 0.02)], (s * 0.28, y, 0.29), seg=10)

    def legs(t, a, g=0.25):
        d = {}
        for s, n in SIDES:
            for j in (0, 1): p = 0.5 * (n == "R") + g * j; d[f"leg{n}{j}"] = step(t, a, p, 0.03); d[f"leg{n}{j}b"] = {"r": (a * 1.3 * max(0, cos(t, 1, p + 0.02)), 0, 0)}
        return d
    sway = lambda t, k=1, a=1: {"bask": {"r": (9 * a * sin(t, k), 12 * a * sin(t, k, 0.2), 0)}, "flag": {"r": (14 * a * sin(t, k, 0.1), 0, 0)}}
    idle = lambda t: {"root": {"s": (1 + 0.012 * sin(t), 1, 1 + 0.012 * sin(t))}, "neck1": {"r": (2 * sin(t), 0, 6 * sin(t))}, "neck2": {"r": (4 * sin(t, 1, 0.15), 0, 9 * sin(t, 1, -0.05))}, "head": {"r": (5 * sin(t, 1, 0.35), 0, 16 * sin(t, 1, -0.1))}, "jaw": {"r": (5 * abs(sin(t, 2)), 0, 7 * sin(t, 2))}, "tail": {"r": (0, 24 * sin(t, 2), 0)}, **sway(t, 1, 0.6)}
    walk = lambda t: {"root": {"l": (0, 0, 0.04 * sin(t, 2)), "r": (2 * sin(t, 2), 2 * sin(t), 0)}, "neck1": {"r": (6 + 5 * sin(t, 2, 0.1), 0, 0)}, "neck2": {"r": (5 * sin(t, 2, -0.05), 0, 4 * sin(t))}, "head": {"r": (-6 - 6 * sin(t, 2), 0, 0)}, "tail": {"r": (0, 20 * sin(t), 0)}, **legs(t, 24), **sway(t, 2)}
    run = lambda t: {"root": {"l": (0, 0, 0.16 * abs(sin(t))), "r": (6 * sin(t), 0, 0)}, "neck1": {"r": (20 - 9 * sin(t, 1, 0.1), 0, 0)}, "neck2": {"r": (4 - 8 * sin(t), 0, 0)}, "head": {"r": (-18 + 9 * sin(t), 0, 0)}, "tail": {"r": (-50, 10 * sin(t), 0)}, **legs(t, 38, 0.42), **sway(t, 1, 2)}

    def atk(t):   # the whole post comes round and down
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-10 * u + 7 * d, 0, 0), "l": (0, 0.12 * u, -0.05 * d)}, "neck1": {"r": (-24 * u + 52 * d, 0, 18 * u)}, "neck2": {"r": (-22 * u + 42 * d, 0, 0)}, "head": {"r": (16 * u - 20 * d, 0, 0)}, "jaw": {"r": (26 * d, 0, 0)}, "legL0": {"r": (-34 * u, 0, 0)}, "legL0b": {"r": (50 * u, 0, 0)}, "tail": {"r": (-40 * d, 0, 0)}, **sway(t, 3, 2)}
    basics(f, "root", idle, walk, run, atk, wt=1.2, rt=0.7, fall=0.92)
    return f


def dumpster():
    """Dumpster Dragon: other dragons sleep on gold. This one has your old sofa, and it is not giving it back."""
    f = Fig("dumpster", 2.7)
    f.bone("root", (0, 0.45, 0.95), (0, 0.45, 1.5)); f.bone("neck1", (0, -0.35, 1.25), (0, -0.7, 1.65), "root"); f.bone("neck2", (0, -0.75, 1.68), (0, -0.95, 2.05), "neck1"); f.bone("head", (0, -0.98, 2.1), (0, -1.6, 2.1), "neck2"); f.bone("lid", (0, -0.92, 2.32), (0, -1.6, 2.4), "head")
    f.bone("cover", (0, 1.0, 1.62), (0, 0.2, 1.75), "root"); f.bone("coon", (0.2, 0.2, 1.4), (0.2, 0.15, 1.8), "root"); f.bone("tail1", (0, 1.2, 0.95), (0, 1.6, 0.85), "root"); f.bone("tail2", (0, 1.65, 0.8), (0, 2.1, 0.75), "tail1"); f.bone("tail3", (0, 2.1, 0.72), (0, 2.5, 0.9), "tail2")
    grn, dgrn, blk, bag, scale, steel = f.mat("#1f9b57", "paint"), f.mat("#126b3a", "paint"), f.mat("#22252d", "plastic"), f.mat("#2c2f3a", "rubber"), f.mat("#2fb36b", "skin"), f.mat("#8d97a3", "metal")
    yel, tooth, fire, card, ylw = f.mat("#ffc61a", "paint"), f.mat("#fbf1d6", "food"), f.mat("#ff7a1a", "glow", 1), f.mat("#c98d4e", "paper"), f.mat("#ffe14d", "food")
    B = f.ball
    # the body: a proper skip, ribs, pockets for the lorry's forks, "NO DUMPING"
    f.box(grn, "root", (0, 0.42, 1.0), (1.05, 1.42, 0.8), bevel=0.05, taper=(1.16, 1.12)); f.box(dgrn, "root", (0, 0.42, 1.4), (1.36, 1.74, 0.09), bevel=0.03); f.box(f.mat("#15171c", "asphalt"), "root", (0, 0.42, 1.43), (1.14, 1.5, 0.06), bevel=0)
    for s, _ in SIDES:
        for k in range(4): f.box(dgrn, "root", (s * 0.575, -0.06 + k * 0.32, 1.0), (0.07, 0.07, 0.7), (0, s * 6, 0), 0.015)
        f.box(steel, "root", (s * 0.67, 0.42, 1.22), (0.12, 0.7, 0.16), bevel=0.02); f.box(blk, "root", (s * 0.735, 0.42, 1.22), (0.01, 0.6, 0.09), bevel=0)
    words(f, yel, "root", "NO", (0, 1.225, 1.13), 0.2, (84, 0, 180), 0.012); words(f, yel, "root", "DUMPING", (0, 1.195, 0.92), 0.2, (84, 0, 180), 0.012)
    # what it hoards
    rn = random.Random(3)
    for x, y, r in ((-0.32, 0.86, 0.3), (0.3, 0.92, 0.28), (0.0, 0.62, 0.32), (-0.36, 0.3, 0.27), (0.36, -0.08, 0.24), (-0.18, -0.1, 0.25)): f.fuse(bag, "root", [B(bag, "root", (x, y, 1.5), (r, r, r * 0.85)), B(bag, "root", (x + 0.03, y, 1.5 + r * 0.8), (0.06, 0.06, 0.1))], 0.045, 3, 150, 0.05, 6)
    f.box(card, "root", (-0.1, 0.34, 1.74), (0.42, 0.42, 0.06), (14, -12, 24), 0.01); f.lathe(f.mat("#e8452c", "food"), "root", [(0, 0.0), (0.15, 0.0), (0.15, 0.012)], (-0.105, 0.33, 1.775), (14, -12, 24), 14)   # half a pizza
    f.tube(ylw, "root", [(-0.42, 0.02, 1.72), (-0.32, -0.02, 1.83), (-0.16, -0.06, 1.8)], [0.02, 0.05, 0.015], 7); f.tube(f.mat("#ff8fb0", "cloth"), "root", [(0.5, 0.7, 1.55), (0.56, 0.74, 1.8), (0.42, 0.8, 1.95)], [0.09, 0.075, 0.09], 8)
    for q in range(4): f.box(tooth, "root", (-0.52, 0.55 + 0.055 * q, 1.62 + 0.02 * q), (0.014, 0.014, 0.17 - 0.03 * q), (10, 0, 0), 0)   # a fish, mostly
    f.tube(tooth, "root", [(-0.52, 0.42, 1.6), (-0.52, 0.6, 1.63), (-0.52, 0.78, 1.7)], 0.012, 5); f.ball(tooth, "root", (-0.52, 0.4, 1.595), (0.03, 0.06, 0.05), seg=7)
    # the lid at the back, and the tenant
    f.box(blk, "cover", (0, 0.88, 1.72), (1.3, 0.62, 0.06), (-26, 0, 0), 0.025)
    for x in (-0.4, 0, 0.4): f.box(blk, "cover", (x, 0.87, 1.76), (0.08, 0.56, 0.04), (-26, 0, 0), 0.015)
    g, w_ = f.mat("#8b8f9a", "fur"), f.mat("#f1efe9", "fur")
    f.fuse(g, "coon", [B(g, "coon", (0.24, 0.16, 1.72), (0.17, 0.15, 0.14)), B(g, "coon", (0.24, 0.2, 1.52), (0.16, 0.14, 0.18)), B(g, "coon", (0.12, 0.17, 1.85), (0.05, 0.03, 0.06)), B(g, "coon", (0.36, 0.17, 1.85), (0.05, 0.03, 0.06))], 0.022, 2, 300)
    for s, _ in SIDES: f.ball(blk, "coon", (0.24 + s * 0.075, 0.045, 1.74), (0.065, 0.03, 0.045), (0, s * 18, 0), seg=8); f.ball(tooth, "coon", (0.24 + s * 0.07, 0.017, 1.75), 0.022, seg=6); f.ball(blk, "coon", (0.24 + s * 0.067, -0.003, 1.75), 0.011, seg=5); f.ball(g, "coon", (0.24 + s * 0.14, -0.02, 1.52), (0.045, 0.06, 0.03), seg=7)
    f.ball(w_, "coon", (0.24, 0.03, 1.68), (0.055, 0.06, 0.04), seg=8); f.ball(blk, "coon", (0.24, -0.03, 1.7), (0.02, 0.015, 0.015), seg=6)
    # the neck: bin bags, tied; the head: a small dumpster with a lid for a jaw
    for b, p, r in (("neck1", (0, -0.36, 1.28), 0.36), ("neck1", (0, -0.58, 1.5), 0.31), ("neck2", (0, -0.76, 1.74), 0.28), ("neck2", (0, -0.88, 1.97), 0.25)): f.fuse(bag, b, [B(bag, b, p, (r, r * 0.95, r * 0.8)), B(bag, b, (p[0], p[1] + r * 0.55, p[2] + r * 0.35), r * 0.6)], 0.04, 2, 230, 0.05, 6)
    for y, z, r in ((-0.48, 1.39, 0.3), (-0.68, 1.62, 0.26), (-0.83, 1.86, 0.235)): f.lathe(yel, "neck1" if z < 1.5 else "neck2", [(r, -0.025), (r + 0.02, 0), (r, 0.025)], (0, y, z), (42, 0, 0), 14)
    f.box(grn, "head", (0, -1.28, 2.1), (0.56, 0.86, 0.26), bevel=0.05, taper=(1.14, 1.06)); f.box(dgrn, "head", (0, -1.28, 2.215), (0.68, 0.96, 0.055), bevel=0.02)
    f.ball(f.mat("#6d1622", "skin"), "head", (0, -1.26, 2.235), (0.27, 0.4, 0.03), seg=14); f.ball(fire, "head", (0, -1.12, 2.24), (0.17, 0.22, 0.045), seg=12)
    f.tube(f.mat("#ff6f91", "food"), "head", [(0, -1.1, 2.27), (0.02, -1.4, 2.31), (0.05, -1.68, 2.27), (0.06, -1.84, 2.12)], [0.08, 0.085, 0.07, 0.02], 8, 0.4)
    f.box(blk, "lid", (0, -1.27, 2.5), (0.66, 0.92, 0.13), (-14, 0, 0), 0.045, 2)
    for x in (-0.18, 0.18): f.box(blk, "lid", (x, -1.27, 2.575), (0.07, 0.82, 0.04), (-14, 0, 0), 0.015)
    up = lambda y: 2.5 + (y + 1.27) * -0.25
    for i in range(5): x = -0.26 + 0.13 * i; f.lathe(tooth, "head", [(0.045, 0), (0.03, 0.08), (0, 0.15)], (x, -1.7, 2.23), (8, 0, 0), 6); f.lathe(tooth, "lid", [(0.05, 0), (0.035, 0.09), (0, 0.17 + 0.05 * (i in (0, 4)))], (x, -1.68, up(-1.68) - 0.05), (172, 0, 0), 6)
    for s, _ in SIDES:
        for i in range(3): y = -1.02 - 0.2 * i; f.lathe(tooth, "head", [(0.04, 0), (0, 0.13)], (s * 0.29, y, 2.23), (0, s * -6, 0), 6); f.lathe(tooth, "lid", [(0.042, 0), (0, 0.13)], (s * 0.29, y - 0.05, up(y) - 0.05), (180, 0, 0), 6)
        f.ball(scale, "lid", (s * 0.21, -1.06, 2.62), (0.19, 0.19, 0.16), seg=12); f.eye("lid", (s * 0.22, -1.16, 2.72), 0.165, "#ffd21f", (s * 0.22, -1, -0.03), 0.4, "#fff3c4", glow=0.55, lid=dgrn, lidcut=0.12, lidrot=-26, seg=14, slit=0.4)
        f.ball(blk, "lid", (s * 0.1, -1.735, 2.67), (0.035, 0.025, 0.025), seg=7); f.tube(steel, "head", [(s * 0.35, -0.95, 2.14), (s * 0.4, -0.93, 2.3), (s * 0.35, -0.92, 2.42)], 0.028, 6)
        f.lathe(f.mat("#ff7a1f", "plastic"), "lid", [(0.075, 0), (0.05, 0.14), (0.015, 0.33), (0, 0.33)], (s * 0.21, -0.86, 2.66), (-38, s * 14, 0), 10); f.lathe(tooth, "lid", [(0.062, 0), (0.05, 0.055)], tuple(K.Fig._m((s * 0.21, -0.86, 2.66), (-38, s * 14, 0)) @ K.Vector((0, 0, 0.11))), (-38, s * 14, 0), 10)   # horns: two small traffic cones
        # wings of bin bag on broom handles
        n = "L" if s < 0 else "R"; f.bone("wing" + n, (s * 0.55, 0.45, 1.45), (s * 1.1, 0.5, 2.2), "root"); f.bone("tip" + n, (s * 1.1, 0.52, 2.2), (s * 1.8, 0.7, 2.0), "wing" + n)
        A, E, F1, F2, F3 = (s * 0.55, 0.45, 1.42), (s * 1.12, 0.45, 2.32), (s * 1.95, 0.55, 2.2), (s * 1.75, 0.85, 1.62), (s * 1.25, 1.05, 1.36)
        wood = f.mat("#d9a25c", "paint", 0, 0.2); bar(f, wood, "wing" + n, A, E, 0.035, 7)
        for q in (F1, F2, F3): f.tube(wood, "tip" + n, [E, tuple((a + b) / 2 + (0.05 if i == 2 else 0) for i, (a, b) in enumerate(zip(E, q))), q], [0.032, 0.026, 0.014], 6)
        f.ball(f.mat("#e23b2e", "rubber"), "wing" + n, E, 0.07, seg=8); lp = lambda a, b, k: tuple(x + (y - x) * k for x, y in zip(a, b))
        for P, Q, bn in ((F1, F2, "tip" + n), (F2, F3, "tip" + n), (F3, (s * 0.6, 0.95, 1.4), ["wing" + n, "tip" + n])):
            f.sheet(bag, bn, [[(lambda p, sag: (p[0], p[1] + 0.05 * sag, p[2] + 0.09 * sag * i / 4))(lp(lp(E, P, i / 4), lp(E, Q, i / 4), j / 4), S(j / 4 * PI)) for j in range(5)] for i in range(5)], 0.014)
        f.sheet(bag, "wing" + n, [[lp(A, E, i / 3) for i in range(4)], [lp((s * 0.6, 0.72, 1.42), lp(E, F3, 0.4), i / 3) for i in range(4)], [lp((s * 0.6, 0.95, 1.4), lp(E, F3, 0.7), i / 3) for i in range(4)]], 0.014)
        # legs with rubbish-lorry manners
        for j, y in enumerate((-0.05, 0.9)):
            b = f"leg{n}{j}"; f.bone(b, (s * 0.5, y, 0.85), (s * 0.62, y, 0.1), "root")
            f.fuse(scale, b, [B(scale, b, (s * 0.52, y, 0.78), (0.24, 0.3, 0.3)), B(scale, b, (s * 0.6, y + 0.04, 0.46), (0.16, 0.18, 0.24)), B(scale, b, (s * 0.62, y - 0.02, 0.18), (0.15, 0.17, 0.17)), B(scale, b, (s * 0.62, y - 0.14, 0.08), (0.19, 0.24, 0.09))], 0.04, 4, 330, 0.02, 8)
            for k in range(3): f.tube(tooth, b, [(s * 0.62 + (k - 1) * 0.12, y - 0.32, 0.1), (s * 0.62 + (k - 1) * 0.13, y - 0.42, 0.09), (s * 0.62 + (k - 1) * 0.13, y - 0.48, 0.02)], [0.045, 0.035, 0.004], 6)
    # the tail: more bags, and a wet-floor sign for a spike
    for b, p, r in (("tail1", (0, 1.32, 0.92), 0.3), ("tail1", (0, 1.62, 0.82), 0.25), ("tail2", (0, 1.88, 0.76), 0.21), ("tail2", (0, 2.1, 0.75), 0.17), ("tail3", (0, 2.28, 0.8), 0.14)): f.fuse(bag, b, [B(bag, b, p, (r, r, r * 0.9)), B(bag, b, (p[0], p[1] + r * 0.4, p[2] + r * 0.5), r * 0.5)], 0.035, 2, 150, 0.04, 7)
    f.box(yel, "tail3", (0, 2.52, 0.98), (0.3, 0.05, 0.46), (-52, 0, 0), 0.015, taper=(0.55, 1)); words(f, blk, "tail3", "WET", (0, 2.505, 1.01), 0.11, (38, 0, 180), 0.006); words(f, blk, "tail3", "!", (0, 2.6, 0.9), 0.14, (38, 0, 180), 0.006)
    for i, (y, z, b) in enumerate(((1.28, 1.3, "tail1"), (1.6, 1.12, "tail1"), (1.88, 1.0, "tail2"), (-0.36, 1.68, "neck1"), (-0.55, 1.88, "neck2"), (-0.66, 2.12, "neck2"))): f.sheet(card, b, [[(0, y - 0.1, z - 0.06), (0, y + 0.1, z - 0.08)], [(0, y + 0.02, z + 0.06), (0, y + 0.12, z + 0.04)], [(0, y + 0.1, z + 0.16), (0, y + 0.13, z + 0.15)]], 0.03)

    def legs(t, a, g=0.25): return {f"leg{n}{j}": step(t, a, 0.5 * (n == "R") + g * j, 0.09) for _, n in SIDES for j in (0, 1)}
    wg = lambda t, k, a, o=0: {**{"wing" + n: {"r": (0, -s * (o + a * sin(t, k)), 0)} for s, n in SIDES}, **{"tip" + n: {"r": (0, -s * (o * 0.5 + a * sin(t, k, -0.2)), 0)} for s, n in SIDES}}
    tl = lambda t, a, k=1: {"tail1": {"r": (0, 0, a * sin(t, k))}, "tail2": {"r": (0, 0, a * sin(t, k, -0.12))}, "tail3": {"r": (0, 0, a * 1.2 * sin(t, k, -0.24))}}
    idle = lambda t: {"root": {"s": (1 + 0.012 * sin(t), 1, 1 + 0.01 * sin(t))}, "neck1": {"r": (4 * sin(t), 0, 8 * sin(t, 1, 0.2))}, "neck2": {"r": (-4 * sin(t), 0, 10 * sin(t, 1, 0.12))}, "head": {"r": (3 * sin(t, 1, 0.3), 0, 6 * sin(t))}, "lid": {"r": (-7 - 7 * sin(t, 2), 0, 0)}, "cover": {"r": (5 * abs(sin(t, 1)), 0, 0)}, "coon": {"l": (0, 0, 0.09 * sin(t) - 0.05), "r": (0, 0, 26 * sin(t, 2))}, **wg(t, 1, 7), **tl(t, 13)}
    walk = lambda t: {"root": {"l": (0, 0, 0.035 * sin(t, 2)), "r": (0, 3.5 * sin(t), 3 * sin(t))}, "neck1": {"r": (5 + 5 * sin(t, 2), 0, -4 * sin(t))}, "neck2": {"r": (-4 * sin(t, 2, 0.1), 0, -5 * sin(t))}, "lid": {"r": (-6 - 6 * sin(t, 2), 0, 0)}, "cover": {"r": (8 * max(0, sin(t, 2)), 0, 0)}, "coon": {"l": (0, 0, -0.1 + 0.05 * sin(t, 2)), "r": (0, 6 * sin(t), 0)}, **legs(t, 22), **wg(t, 1, 10, 6), **tl(t, 16)}
    run = lambda t: {"root": {"l": (0, 0, 0.13 * abs(sin(t))), "r": (5 * sin(t), 0, 0)}, "neck1": {"r": (24, 0, 0)}, "neck2": {"r": (10 + 6 * sin(t), 0, 0)}, "head": {"r": (-26, 0, 0)}, "lid": {"r": (-24, 0, 0)}, "cover": {"r": (18 * abs(sin(t)), 0, 0)}, "coon": {"l": (0, 0, -0.3)}, **legs(t, 38, 0.42), **wg(t, 1, 26, 8), **tl(t, 12)}

    def atk(t):   # it breathes in; the lid flies open; you know what comes next
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-9 * u + 5 * d, 0, 0), "l": (0, 0.1 * u - 0.1 * d, 0.05 * u)}, "neck1": {"r": (-22 * u + 26 * d, 0, 0), "s": 1 + 0.16 * u}, "neck2": {"r": (-14 * u + 22 * d, 0, 0), "s": 1 + 0.12 * u}, "head": {"r": (20 * u - 26 * d, 0, 0)}, "lid": {"r": (4 * u - 46 * d, 0, 0)}, "cover": {"r": (30 * d, 0, 0)}, "coon": {"l": (0, 0, 0.12 * u - 0.25 * d)}, **wg(t, 1, 0, 40 * u - 16 * d), "tail1": {"r": (-12 * u, 0, 0)}, "tail2": {"r": (-16 * u, 0, 0)}, "tail3": {"r": (-20 * u, 0, 0)}}
    basics(f, "root", idle, walk, run, atk, wt=1.2, rt=0.7)
    return f


def clock():
    """Sir Tick-Tock, the clock-tower knight: always on time. That is the whole problem."""
    f = Fig("clock", 3.9)
    f.bone("root", (0, 0, 1.15), (0, 0, 1.6)); f.bone("chest", (0, 0, 1.45), (0, 0, 2.3), "root"); f.bone("head", (0, 0, 2.5), (0, 0, 3.1), "chest"); f.bone("bell", (0, -0.12, 2.2), (0, -0.12, 1.8), "chest")
    stone, stone2, cop, gold, steel, blk = f.mat("#cbb894", "stone"), f.mat("#a8957a", "stone"), f.mat("#3fa58c", "paint", 0, 0.3), f.mat("#f2b632", "metal"), f.mat("#a9b4c0", "metal"), f.mat("#20222b", "paint")
    face, glow, red = f.mat("#fff6d8", "glow", 0.5), f.mat("#ffbe4d", "glow", 0.85), f.mat("#b9202e", "cloth")
    # the tower: a waist, a chest with an open arch, a bell inside
    f.box(stone2, "root", (0, 0, 1.2), (0.86, 0.7, 0.36), bevel=0.04); f.box(gold, "root", (0, 0, 1.38), (0.95, 0.79, 0.07), bevel=0.02)
    for s, _ in SIDES: f.box(stone, "chest", (s * 0.42, 0, 1.9), (0.34, 0.82, 1.02), bevel=0.04)
    f.box(stone, "chest", (0, 0.24, 1.9), (0.6, 0.34, 1.02), bevel=0.02); f.box(stone, "chest", (0, -0.12, 2.34), (0.6, 0.58, 0.16), bevel=0.02); f.box(stone, "chest", (0, -0.12, 1.47), (0.6, 0.58, 0.14), bevel=0.02)
    f.ball(f.mat("#ff9c3a", "glow", 0.55), "chest", (0, 0.05, 1.85), (0.24, 0.03, 0.34), seg=14)
    for i in range(7): a = PI * i / 6; f.box(gold, "chest", (C(a) * 0.27, -0.42, 2.06 + S(a) * 0.2), (0.075, 0.07, 0.15), (0, 90 - math.degrees(a) if True else 0, 0), 0.012)
    for s, _ in SIDES: f.box(gold, "chest", (s * 0.27, -0.42, 1.8), (0.07, 0.07, 0.52), bevel=0.012)
    f.lathe(gold, "bell", [(0.0, 0.0), (0.05, -0.01), (0.1, -0.06), (0.125, -0.2), (0.15, -0.3), (0.2, -0.36), (0.19, -0.38), (0.12, -0.3), (0, -0.26)], (0, -0.18, 2.2), seg=18); f.ball(blk, "bell", (0, -0.18, 1.83), 0.05, seg=8); bar(f, blk, "chest", (-0.28, -0.18, 2.21), (0.28, -0.18, 2.21), 0.025)
    f.box(gold, "chest", (0, 0, 2.44), (1.3, 0.96, 0.08), bevel=0.025); f.box(cop, "chest", (0, 0, 2.5), (1.12, 0.82, 0.07), bevel=0.02)
    for s, _ in SIDES:   # a lit window on each side
        f.box(glow, "chest", (s * 0.595, 0.02, 1.86), (0.02, 0.2, 0.36), bevel=0); f.box(blk, "chest", (s * 0.605, 0.02, 1.86), (0.02, 0.025, 0.38), bevel=0); f.box(blk, "chest", (s * 0.605, 0.02, 1.86), (0.02, 0.22, 0.025), bevel=0); f.box(stone2, "chest", (s * 0.61, 0.02, 1.65), (0.07, 0.3, 0.05), bevel=0.012)
    # the head: four faces of a clock (three are for show), a spire for a helmet
    f.box(stone, "head", (0, 0.02, 2.98), (0.94, 0.8, 0.86), bevel=0.05); f.box(gold, "head", (0, 0.02, 2.58), (1.02, 0.88, 0.07), bevel=0.02); f.box(gold, "head", (0, 0.02, 3.4), (1.08, 0.94, 0.08), bevel=0.02)
    for a, x, y, m in ((0, 0, -0.39, 1), (90, 0.47, 0.02, 0), (-90, -0.47, 0.02, 0), (180, 0, 0.42, 0)):
        rot = (90, 0, a); R_ = 0.4 if m else 0.33; q = math.radians(a); nx, ny = S(q), -C(q); f.lathe(face, "head", [(0, 0.05), (R_ * 0.97, 0.05), (R_, 0.03), (R_, 0)], (x, y, 2.99), rot, 28); f.ring(gold, "head", [(R_, 0), (R_ + 0.05, 0.02), (R_ + 0.045, 0.06), (R_ - 0.01, 0.065)], (x, y, 2.99), rot, 28)
        for i in range(12):
            b = 2 * PI * i / 12; u, v = S(b) * R_ * 0.86, C(b) * R_ * 0.86; f.box(blk, "head", (x + C(q) * u + nx * 0.055, y + S(q) * u + ny * 0.055, 2.99 + v), (0.028 if i % 3 else 0.045, 0.015, 0.06 if i % 3 else 0.095), (0, math.degrees(b), a), 0)
        if not m:
            for b, L in ((50, 0.17), (-62, 0.26)): c_ = math.radians(b); f.box(blk, "head", (x + C(q) * S(c_) * L / 2 + nx * 0.065, y + S(q) * S(c_) * L / 2 + ny * 0.065, 2.99 + C(c_) * L / 2), (0.03, 0.015, L), (0, b, a), 0)
    # its own hands are a moustache. They stop at ten past ten when it is pleased
    for s, n in SIDES:
        f.bone("hand" + n, (s * 0.01, -0.47, 2.93), (s * 0.3, -0.47, 2.86), "head")
        f.tube(blk, "hand" + n, [(0, -0.475, 2.93), (s * 0.1, -0.49, 2.885), (s * 0.2, -0.49, 2.885), (s * 0.31, -0.48, 2.955)], [0.03, 0.052, 0.036, 0.004], 7, 0.5)
        f.eye("head", (s * 0.15, -0.42, 3.1), 0.105, "#2f6bff", (s * 0.05, -1, -0.02), 0.45, lid=gold, lidcut=0.2, lidrot=-24, seg=14); f.box(blk, "head", (s * 0.155, -0.53, 3.225), (0.2, 0.03, 0.04), (0, s * -16, 0), 0.012)
    f.lathe(gold, "head", [(0.05, 0), (0.045, 0.04), (0, 0.055)], (0, -0.47, 2.94), (90, 0, 0), 12); f.tube(blk, "head", [(-0.08, -0.455, 2.79), (0, -0.46, 2.77), (0.08, -0.455, 2.79)], [0.008, 0.016, 0.008], 5)
    f.lathe(cop, "head", [(0.7, 0.0), (0.68, 0.05), (0.42, 0.24), (0.24, 0.5), (0.1, 0.78), (0.0, 0.9)], (0, 0.02, 3.42), (0, 0, 45), 4, (1, 0.88, 1)); f.lathe(gold, "head", [(0.035, 0), (0.06, 0.05), (0.03, 0.1), (0.012, 0.13), (0.01, 0.3), (0, 0.32)], (0, 0.02, 4.26), seg=8)
    f.bone("plume", (0, 0.05, 4.5), (0, 0.4, 4.4), "head"); f.sheet(red, "plume", [[(0.0, 0.03 + 0.13 * i, 4.55 - 0.02 * i - j * (0.2 - 0.05 * i) + 0.03 * S(i * 2)) for i in range(5)] for j in range(2)], 0.016)
    for sx in (-1, 1):
        for sy in (-1, 1): f.lathe(cop, "head", [(0.06, 0), (0.065, 0.1), (0.075, 0.1), (0.0, 0.3)], (sx * 0.47, 0.02 + sy * 0.4, 3.42), seg=8)
    f.sheet(red, "chest", [[(-0.5 + 0.2 * i, 0.44 + 0.07 * j + 0.02 * (i % 2), 2.36 - 0.27 * j - (0.09 if j == 6 and i % 2 else 0)) for i in range(6)] for j in range(7)], 0.025)   # a cape, cut like a pennant
    for s, n in SIDES:
        f.bone("arm" + n, (s * 0.7, 0, 2.25), (s * 0.86, -0.02, 1.75), "chest"); f.bone("fore" + n, (s * 0.88, -0.02, 1.7), (s * 0.88, -0.4, 1.5), "arm" + n)
        f.ball(cop, "arm" + n, (s * 0.74, 0, 2.26), (0.3, 0.32, 0.27), (0, s * 16, 0), seg=16, cut=-0.15); f.lathe(gold, "arm" + n, [(0.3, -0.02), (0.32, 0), (0.3, 0.03)], (s * 0.735, 0, 2.23), (0, s * 16, 0), 18, (1, 1.06, 1)); f.lathe(gold, "arm" + n, [(0.035, 0), (0, 0.13)], (s * 0.815, 0, 2.5), (0, s * 16, 0), 7)
        f.tube(steel, "arm" + n, [(s * 0.76, 0, 2.2), (s * 0.86, 0.02, 1.95), (s * 0.88, 0, 1.7)], [0.15, 0.13, 0.12], 10); f.ball(gold, "arm" + n, (s * 0.88, 0, 1.69), 0.135, seg=12)
        f.tube(steel, "fore" + n, [(s * 0.88, -0.02, 1.68), (s * 0.88, -0.22, 1.6), (s * 0.87, -0.42, 1.53)], [0.12, 0.13, 0.15], 10); f.lathe(gold, "fore" + n, [(0.15, -0.03), (0.17, 0), (0.15, 0.03)], (s * 0.87, -0.4, 1.54), (70, 0, 0), 12)
        f.fuse(steel, "fore" + n, [f.box(steel, "fore" + n, (s * 0.87, -0.53, 1.5), (0.2, 0.18, 0.22), bevel=0.05)] + [f.ball(steel, "fore" + n, (s * 0.87, -0.63, 1.59 - 0.06 * k), (0.1, 0.05, 0.035)) for k in range(4)], 0.025, 1, 220)
        f.bone("leg" + n, (s * 0.24, 0, 1.08), (s * 0.27, 0, 0.6), "root"); f.bone("shin" + n, (s * 0.27, 0, 0.58), (s * 0.28, 0, 0.1), "leg" + n)
        f.tube(steel, "leg" + n, [(s * 0.23, 0, 1.12), (s * 0.27, -0.02, 0.85), (s * 0.27, 0, 0.6)], [0.18, 0.16, 0.14], 10); f.ball(gold, "leg" + n, (s * 0.27, -0.05, 0.6), (0.15, 0.15, 0.14), seg=12); f.lathe(gold, "leg" + n, [(0.05, 0), (0, 0.12)], (s * 0.27, -0.18, 0.62), (80, 0, 0), 7)
        f.lathe(stone, "shin" + n, [(0.14, 0.58), (0.17, 0.5), (0.18, 0.3), (0.22, 0.18), (0.22, 0.1)], (s * 0.28, 0.01, 0), seg=8); f.box(stone2, "shin" + n, (s * 0.28, -0.08, 0.09), (0.38, 0.54, 0.18), bevel=0.05, taper=(0.86, 0.8)); f.box(gold, "shin" + n, (s * 0.28, -0.32, 0.1), (0.3, 0.1, 0.13), bevel=0.03)
    # the sword is a minute hand; the shield is the gear it is missing
    f.bone("sword", (0.87, -0.56, 1.52), (0.87, -0.9, 2.9), "foreR"); L = [(0.87, -0.5 - 0.0, 1.22), (0.87, -0.58, 1.78)]
    q = K.Fig._m((0.87, -0.56, 1.5), (14, 0, 0)); at = lambda x, z, y=0: tuple(q @ K.Vector((x, y, z)))
    f.tube(blk, "sword", [at(0, -0.3), at(0, 0.0), at(0, 0.3)], 0.035, 8); f.ball(gold, "sword", at(0, -0.33), 0.065, seg=10); f.box(gold, "sword", at(0, 0.24), (0.42, 0.09, 0.07), (14, 0, 0), 0.025)
    f.box(blk, "sword", at(0, 0.85), (0.13, 0.05, 1.14), (14, 0, 0), 0.018, taper=(0.55, 0.9)); f.ring(gold, "sword", [(0.1, -0.025), (0.17, -0.025), (0.17, 0.025), (0.1, 0.025), (0.1, -0.025)], at(0, 1.44), (104, 0, 0), 18); f.lathe(blk, "sword", [(0.11, 0), (0.07, 0.16), (0.0, 0.42)], at(0, 1.58), (14, 0, 0), 4, (1, 0.35, 1)); f.box(gold, "sword", at(0, 0.8, -0.032), (0.035, 0.012, 0.9), (14, 0, 0), 0)
    c_ = (-0.98, -0.6, 1.56)
    f.ring(gold, "foreL", [(0.16, -0.05), (0.4, -0.05), (0.42, -0.03), (0.42, 0.03), (0.4, 0.05), (0.16, 0.05), (0.13, 0.03), (0.13, -0.03), (0.16, -0.05)], c_, (84, 0, -16), 28); f.lathe(cop, "foreL", [(0, 0.09), (0.12, 0.08), (0.17, 0.05), (0.17, -0.02), (0, -0.02)], c_, (84, 0, -16), 18)
    m_ = K.Fig._m(c_, (84, 0, -16))
    for i in range(12): a = 2 * PI * i / 12; f.box(gold, "foreL", tuple(m_ @ K.Vector((C(a) * 0.46, S(a) * 0.46, 0))), (0.13, 0.12, 0.09), tuple(math.degrees(x) for x in (m_.to_3x3() @ K.Euler((0, 0, a)).to_matrix()).to_euler()), 0.02)
    for i in range(5): a = 2 * PI * i / 5; f.box(blk, "foreL", tuple(m_ @ K.Vector((C(a) * 0.29, S(a) * 0.29, 0.05))), (0.1, 0.07, 0.02), tuple(math.degrees(x) for x in (m_.to_3x3() @ K.Euler((0, 0, a)).to_matrix()).to_euler()), 0.008)

    def legs(t, a): return {**{"leg" + n: step(t, a, 0.5 * (n == "R"), 0.05) for _, n in SIDES}, **{"shin" + n: {"r": (a * 1.1 * max(0, cos(t, 1, 0.5 * (n == "R"))), 0, 0)} for _, n in SIDES}}
    tick = lambda t, k: math.floor(t * k + 1e-6) + curve((t * k + 1e-6) % 1, (0, 0), (0.22, 1.25), (0.4, 1), (1, 1))   # everything about it ticks
    idle = lambda t: {"chest": {"r": (1.5 * sin(t), 0, 0), "s": (1, 1, 1 + 0.01 * sin(t))}, "head": {"r": (0, 0, 9 * (C(PI / 2 * tick(t, 4))))}, "handL": {"r": (0, 7 * C(PI * tick(t, 4)), 0)}, "handR": {"r": (0, -7 * C(PI * tick(t, 4)), 0)}, "bell": {"r": (0, 12 * sin(t, 2), 0)}, "plume": {"r": (0, 0, 12 * sin(t, 2))}, "armR": {"r": (2 * sin(t), 0, 0)}, "armL": {"r": (3 * sin(t, 1, 0.2), 0, 0)}, "sword": {"r": (4 * sin(t), 0, 0)}}
    walk = lambda t: {"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (2, 3.5 * sin(t), 5 * sin(t))}, "chest": {"r": (0, -3 * sin(t), -8 * sin(t))}, "head": {"r": (0, 0, 4 * sin(t))}, "bell": {"r": (0, 22 * sin(t), 0)}, "plume": {"r": (0, 0, 16 * sin(t, 2))}, "armL": {"r": (-18 * sin(t), 0, 0)}, "armR": {"r": (14 * sin(t), 0, 0)}, **legs(t, 27)}
    run = lambda t: {"root": {"l": (0, 0, 0.1 * abs(sin(t))), "r": (12, 3 * sin(t), 7 * sin(t))}, "chest": {"r": (4, 0, -10 * sin(t))}, "head": {"r": (-10, 0, 0)}, "bell": {"r": (0, 40 * sin(t), 0)}, "plume": {"r": (0, 0, 14 * sin(t, 2))}, "armL": {"r": (-30 - 14 * sin(t), 0, 0)}, "armR": {"r": (24 + 16 * sin(t), 0, 0)}, "sword": {"r": (-30, 0, 0)}, **legs(t, 40)}

    def atk(t):   # it lifts the minute hand to twelve, and brings it down to six
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-5 * u + 7 * d, 0, 0), "l": (0, 0.06 * u - 0.12 * d, -0.06 * d)}, "chest": {"r": (-12 * u + 20 * d, 0, 22 * u - 16 * d)}, "head": {"r": (4 * u - 8 * d, 0, -16 * u + 10 * d)}, "armR": {"r": (-140 * u - 26 * d, 0, 0)}, "foreR": {"r": (-20 * u + 14 * d, 0, 0)}, "sword": {"r": (-14 * u + 62 * d, 0, 0)}, "armL": {"r": (-24 * u + 24 * d, 0, 0)}, "bell": {"r": (0, 46 * sin(t, 4), 0)}, "handL": {"r": (0, 40 * u - 24 * d, 0)}, "handR": {"r": (0, -40 * u + 24 * d, 0)}, "legL": {"r": (-14 * d, 0, 0)}, "legR": {"r": (12 * d, 0, 0)}, "plume": {"r": (0, 0, 20 * k)}}
    basics(f, "root", idle, walk, run, atk, wt=1.1, rt=0.7)
    return f


def tower():
    """Water-Tower Walker: forty thousand litres, four wellies, no plan."""
    f = Fig("tower", 4.2)
    f.bone("root", (0, 0, 2.0), (0, 0, 2.6)); f.bone("roof", (0, 0, 3.5), (0, 0, 4.1), "root"); f.bone("tap", (0, -0.86, 2.62), (0, -1.15, 2.45), "root"); f.bone("bird", (0.36, -0.2, 3.78), (0.36, -0.2, 4.0), "roof")
    wood, iron, rust, red, yel, water = f.mat("#b4794a", "planks"), f.mat("#3b4350", "paint", 0, 0.5), f.mat("#a5502b", "paint"), f.mat("#d6332b", "paint"), f.mat("#ffca1a", "rubber"), f.mat("#3fb9ff", "eye")
    brass, blk, moss, grey = f.mat("#e3ad3c", "metal"), f.mat("#1f222a", "paint"), f.mat("#5fae3a", "fur"), f.mat("#9aa3ad", "metal")
    f.lathe(wood, "root", [(0.0, 2.1), (0.8, 2.1), (0.82, 2.14), (0.86, 2.7), (0.84, 3.38), (0.8, 3.42), (0, 3.42)], seg=32)
    for z, r in ((2.2, 0.835), (2.42, 0.858), (3.0, 0.868), (3.3, 0.86)): f.lathe(iron, "root", [(r - 0.01, -0.035), (r + 0.014, -0.028), (r + 0.014, 0.028), (r - 0.01, 0.035)], (0, 0, z), seg=32); f.box(rust, "root", (0.6, -0.62, z), (0.1, 0.06, 0.09), (0, 0, 44), 0.01)
    f.lathe(red, "roof", [(0.98, 3.4), (1.0, 3.44), (0.72, 3.66), (0.4, 3.87), (0.12, 4.04), (0.0, 4.07)], seg=16); f.lathe(iron, "roof", [(0.95, 3.37), (1.01, 3.4), (1.0, 3.45)], seg=16); f.lathe(brass, "roof", [(0.06, 0), (0.09, 0.05), (0.04, 0.1), (0.015, 0.14), (0.0, 0.3)], (0, 0, 4.03), seg=10)
    for i in range(16): a = 2 * PI * (i + 0.5) / 16; f.tube(rust, "roof", [(C(a) * 0.985, S(a) * 0.985, 3.455), (C(a) * 0.71, S(a) * 0.71, 3.685), (C(a) * 0.1, S(a) * 0.1, 4.07)], 0.013, 4)
    f.box(iron, "roof", (-0.4, -0.3, 3.8), (0.3, 0.26, 0.06), (-21, -27, 0), 0.02)
    for i, (a, w) in enumerate(((60, 0.2), (150, 0.26), (205, 0.17), (300, 0.22))): p = dome((0, 0, 3.4), (0.9, 0.9, 0.2), a, 0); f.fuse(moss, "roof", [f.ball(moss, "roof", (p[0], p[1], 3.45), (w, w * 0.6, 0.06), (0, 0, a)), f.ball(moss, "roof", (p[0] * 1.07, p[1] * 1.07, 3.37), (w * 0.5, w * 0.3, 0.1), (0, 0, a))], 0.03, 1, 110, 0.02, 12)
    # the ladder at the back
    for s, _ in SIDES: bar(f, iron, "root", (s * 0.14, 0.92, 1.7), (s * 0.14, 0.92, 3.5), 0.018, 5)
    for i in range(9): bar(f, iron, "root", (-0.14, 0.92, 1.8 + i * 0.2), (0.14, 0.92, 1.8 + i * 0.2), 0.013, 5)
    # the face: portholes, a tap for a nose, one plank for a mouth
    for s, n in SIDES:
        f.ring(brass, "root", [(0.19, 0), (0.25, 0.02), (0.25, 0.07), (0.2, 0.1)], (s * 0.32, -0.75, 2.86), (90, 0, s * 20), 20); bolts(f, iron, "root", [(s * 0.32 + 0.225 * C(k) * C(math.radians(20)), -0.845 + s * 0.225 * C(k) * S(math.radians(20)), 2.86 + 0.225 * S(k)) for k in [i * PI / 4 + 0.39 for i in range(8)]], 0.02, (90, 0, s * 20))
        f.eye("root", (s * 0.32, -0.76, 2.86), 0.195, "#1fa5ff", (s * 0.16, -1, -0.03), 0.42, "#f4fdff", lid=iron, lidcut=0.28, lidrot=-24, seg=18)
        f.tube(rust, "root", [(s * 0.1, -0.98, 3.1), (s * 0.3, -0.95, 3.17), (s * 0.54, -0.8, 3.1)], [0.022, 0.042, 0.022], 7)
        f.bone("valve" + n, (s * 0.88, 0, 2.86), (s * 1.0, 0, 2.86), "root"); bar(f, iron, "root", (s * 0.8, 0, 2.86), (s * 0.98, 0, 2.86), 0.045, 8); f.ring(red, "valve" + n, [(0.17, -0.022), (0.2, 0), (0.17, 0.022), (0.155, 0), (0.17, -0.022)], (s * 1.0, 0, 2.86), (0, 90, 0), 18)   # ears that turn
        for k in range(4): a = k * PI / 4; bar(f, red, "valve" + n, (s * 1.0, C(a) * 0.165, 2.86 + S(a) * 0.165), (s * 1.0, -C(a) * 0.165, 2.86 - S(a) * 0.165), 0.018, 5)
        f.lathe(brass, "valve" + n, [(0.045, 0), (0.03, 0.04), (0, 0.045)], (s * 1.0, 0, 2.86), (0, 90 * s, 0), 10)
    f.tube(blk, "root", [(-0.34, -0.84, 2.37), (-0.16, -0.92, 2.31), (0, -0.94, 2.33), (0.16, -0.92, 2.31), (0.34, -0.84, 2.37)], [0.012, 0.036, 0.03, 0.036, 0.012], 7)
    f.tube(brass, "tap", [(0, -0.8, 2.66), (0, -1.0, 2.67), (0, -1.13, 2.63), (0, -1.16, 2.5)], [0.07, 0.065, 0.065, 0.07], 10); f.lathe(brass, "tap", [(0.08, -0.03), (0.085, 0), (0.08, 0.03)], (0, -1.16, 2.5), seg=12); bar(f, brass, "tap", (0, -0.98, 2.7), (0, -0.98, 2.79), 0.022); f.box(red, "tap", (0, -0.98, 2.8), (0.24, 0.05, 0.035), bevel=0.015)
    f.bone("drop", (0, -1.16, 2.42), (0, -1.16, 2.3), "tap"); f.lathe(water, "drop", [(0, 0.09), (0.02, 0.05), (0.045, 0), (0.035, -0.035), (0, -0.05)], (0, -1.16, 2.41), seg=10)
    for x, y, z in ((0.5, -0.68, 2.56), (-0.62, -0.58, 3.12), (0.72, 0.45, 2.6)): d = math.hypot(x, y); f.tube(water, "root", [(x, y, z), (x * (1 + 0.16 / d), y * (1 + 0.16 / d), z + 0.02), (x * (1 + 0.27 / d), y * (1 + 0.27 / d), z - 0.12)], [0.03, 0.026, 0.008], 6)   # it leaks
    # a pigeon has moved in
    straw = f.mat("#d9b25a", "fur"); f.lathe(straw, "bird", [(0.08, 0), (0.17, 0.05), (0.18, 0.09), (0.12, 0.07), (0, 0.05)], (0.42, -0.3, 3.72), (18, 20, 0), 12)
    g = f.mat("#8a93a8", "feather"); f.fuse(g, "bird", [f.ball(g, "bird", (0.42, -0.31, 3.87), (0.09, 0.13, 0.09)), f.ball(g, "bird", (0.42, -0.41, 3.98), 0.062), f.ball(g, "bird", (0.42, -0.17, 3.88), (0.05, 0.1, 0.03))], 0.02, 2, 170); f.lathe(f.mat("#ffb02e", "plastic"), "bird", [(0.02, 0), (0, 0.06)], (0.42, -0.465, 3.975), (95, 0, 0), 6)
    for s, _ in SIDES: f.ball(f.mat("#ff7a1a", "eye"), "bird", (0.42 + s * 0.045, -0.445, 3.99), 0.017, seg=6)
    # four legs of steel lattice in yellow wellies
    f.box(iron, "root", (0, 0, 2.06), (1.34, 1.34, 0.1), bevel=0.02)
    for x in (-0.4, 0, 0.4): f.box(rust, "root", (x, 0, 1.98), (0.09, 1.3, 0.1), bevel=0.012)
    f.tube(iron, "root", [(0, 0, 2.0), (0, 0, 1.6), (0.05, 0.02, 1.35)], [0.1, 0.09, 0.09], 10); f.lathe(grey, "root", [(0.11, -0.04), (0.13, 0), (0.11, 0.04)], (0.04, 0.02, 1.4), seg=10)
    for s, n in SIDES:
        for j, q_ in enumerate((-1, 1)):
            b = f"leg{n}{j}"; A, Bk, E = (s * 0.52, q_ * 0.52, 2.0), (s * 0.7, q_ * 0.68, 1.12), (s * 0.78, q_ * 0.74, 0.3); f.bone(b, A, Bk, "root"); f.bone(b + "b", Bk, E, b)
            for bn, p, q, w0, w1 in ((b, A, Bk, 0.13, 0.1), (b + "b", Bk, E, 0.1, 0.075)):
                cr = [(1, 1), (1, -1), (-1, -1), (-1, 1)]; pt = lambda k, c, p=p, q=q, w0=w0, w1=w1: tuple(p[i] + (q[i] - p[i]) * k + (c[i] * (w0 + (w1 - w0) * k) if i < 2 else 0) for i in range(3))
                for c in cr: f.tube(iron, bn, [pt(0, c), pt(1, c)], 0.024, 5)
                for k in range(3):
                    for i in range(4): f.tube(rust, bn, [pt(k / 3, cr[i]), pt((k + 1) / 3, cr[(i + 1) % 4])], 0.013, 4)
            f.box(rust, b, Bk, (0.26, 0.26, 0.1), bevel=0.025); bolts(f, brass, b, [(Bk[0] + dx, Bk[1] - 0.13, Bk[2]) for dx in (-0.07, 0.07)], 0.025)
            f.lathe(yel, b + "b", [(0.12, 0.05), (0.15, 0.2), (0.145, 0.42), (0.17, 0.5), (0.18, 0.52), (0.15, 0.53), (0.12, 0.45)], (E[0], E[1], 0), seg=14); f.fuse(yel, b + "b", [f.ball(yel, b + "b", (E[0], E[1] - 0.12, 0.12), (0.16, 0.26, 0.12)), f.ball(yel, b + "b", (E[0], E[1], 0.14), (0.15, 0.16, 0.13))], 0.03, 3, 180); f.box(blk, b + "b", (E[0], E[1] - 0.09, 0.03), (0.33, 0.52, 0.06), bevel=0.03); f.lathe(f.mat("#ff5a3a", "rubber"), b + "b", [(0.168, -0.02), (0.18, 0), (0.168, 0.02)], (E[0], E[1], 0.46), seg=14)

    def legs(t, a):
        d = {}
        for s, n in SIDES:
            for j in (0, 1): p = 0.5 * ((j + (n == "R")) % 2); d[f"leg{n}{j}"] = {"r": (a * sin(t, 1, p) - a * 0.3 * max(0, cos(t, 1, p)), 0, 0), "l": (0, 0, 0.02 * a / 10 * max(0, cos(t, 1, p)))}; d[f"leg{n}{j}b"] = {"r": (a * 1.3 * max(0, cos(t, 1, p)), 0, 0)}
        return d
    drip = lambda t: {"drop": {"l": (0, 0, -2.3 * max(0, (t % 1 - 0.55) / 0.45) ** 2), "s": 0.25 + min(1, (t % 1) * 1.8)}}
    slosh = lambda t, k, a: {"roof": {"r": (a * sin(t, k, 0.1), a * sin(t, k, 0.35), 0), "l": (0, 0, 0.012 * a * abs(sin(t, k)))}, "tap": {"r": (3 * a * sin(t, k), 0, 0)}, "bird": {"r": (0, 0, 40 * curve(t, (0, 0), (0.2, 1), (0.5, 1), (0.6, -1), (0.9, -1), (1, 0)))}, "valveL": {"r": (0 + 30 * a * sin(t, 1), 0, 0)}, "valveR": {"r": (-30 * a * sin(t, 1), 0, 0)}}
    idle = lambda t: {"root": {"r": (1.6 * sin(t), 2.4 * sin(t, 1, 0.25), 0), "s": (1 + 0.01 * sin(t, 2), 1 + 0.01 * sin(t, 2), 1)}, **slosh(t, 2, 1), **drip(t), **{f"leg{n}{j}": {"r": (-1.6 * sin(t), -2.4 * sin(t, 1, 0.25), 0)} for _, n in SIDES for j in (0, 1)}}
    walk = lambda t: {"root": {"l": (0, 0, 0.05 * abs(sin(t))), "r": (2 + 2 * sin(t, 2), 5 * sin(t), 0)}, **slosh(t, 2, 2.2), **drip(t), **legs(t, 22)}
    run = lambda t: {"root": {"l": (0, 0, 0.14 * abs(sin(t))), "r": (9 + 3 * sin(t, 2), 6 * sin(t), 0)}, **slosh(t, 2, 4), **legs(t, 32)}

    def atk(t):   # it leans back until everything inside is at the back, and then it does not
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-19 * u + 24 * d, 0, 0), "l": (0, 0.12 * u - 0.2 * d, -0.12 * u)}, "roof": {"r": (6 * u - 26 * d, 0, 0), "l": (0, 0, 0.2 * d)}, "tap": {"r": (0, 0, 24 * sin(t, 6) * u), "s": 1 + 0.35 * d}, "bird": {"l": (0, 0, 0.4 * d)}, "valveL": {"r": (300 * curve(t, (0, 0), (0.5, 1), (1, 1)), 0, 0)}, "valveR": {"r": (300 * curve(t, (0, 0), (0.5, 1), (1, 1)), 0, 0)}, **{f"leg{n}{j}": {"r": ((19 if j else 12) * u - 24 * d, 0, 0), "l": (0, 0, (0.29 if j else -0.05) * u + (-0.2 if j else 0.21) * d)} for _, n in SIDES for j in (0, 1)}, **{f"leg{n}{j}b": {"r": ((6 if j else -12) * u, 0, 0)} for _, n in SIDES for j in (0, 1)}}
    basics(f, "root", idle, walk, run, atk, wt=1.25, rt=0.75, fall=0.9)
    return f


def landlord():
    """The Landlord: four floors, no heating, first of the month. The last one on the ladder, and it owns the ladder."""
    f = Fig("landlord", 4.6)
    f.bone("root", (0, 0, 1.05), (0, 0, 1.6)); f.bone("body", (0, 0, 1.3), (0, 0, 2.6), "root"); f.bone("hat", (0, 0.05, 3.75), (0, 0.05, 4.4), "body"); f.bone("tash", (0, -0.7, 2.1), (0, -0.9, 2.1), "body"); f.bone("steps", (0, -0.66, 1.42), (0, -1.1, 1.3), "body"); f.bone("door", (-0.2, -0.64, 1.7), (-0.2, -0.64, 2.0), "body")
    br, br2, trim, tar, gold, blk = f.mat("#b5482f", "brick"), f.mat("#8c3323", "brick"), f.mat("#f0dfba", "paint", 0, 0.35), f.mat("#2d2f38", "cloth"), f.mat("#f4b92f", "metal"), f.mat("#1c1e25", "paint", 0, 0.2)
    warm, cold, grn, iron, wht, conc = f.mat("#ffcf5a", "glow", 0.8), f.mat("#20344a", "eye"), f.mat("#1d7a5a", "paint"), f.mat("#343a46", "paint", 0, 0.4), f.mat("#fffaf0", "cloth"), f.mat("#b9b3a6", "asphalt")
    X, Y = 0.88, 0.62   # half the width, half the depth
    f.box(br, "body", (0, 0, 2.42), (2 * X, 2 * Y, 2.3), bevel=0.03)
    f.box(conc, "body", (0, 0, 1.32), (2 * X + 0.08, 2 * Y + 0.08, 0.2), bevel=0.03)
    for z in (2.13, 2.88): f.box(trim, "body", (0, 0, z), (2 * X + 0.07, 2 * Y + 0.07, 0.06), bevel=0.015)
    for s, _ in SIDES:   # stone corners
        for q in (-1, 1):
            for k in range(7): f.box(trim, "body", (s * (X - 0.045), q * (Y - 0.045), 1.56 + k * 0.33), (0.2 if k % 2 else 0.14, 0.14 if k % 2 else 0.2, 0.17), bevel=0.02 if q < 0 else 0)
    f.box(trim, "body", (0, 0, 3.6), (2 * X + 0.16, 2 * Y + 0.16, 0.12), bevel=0.03); f.box(grn, "body", (0, 0, 3.7), (2 * X + 0.32, 2 * Y + 0.32, 0.1), bevel=0.03)
    for i in range(9): f.box(grn, "body", (-0.86 + i * 0.215, -Y - 0.09, 3.6), (0.07, 0.12, 0.13), bevel=0.02)
    for s, _ in SIDES:
        for i in range(5): f.box(grn, "body", (s * (X + 0.09), -0.46 + i * 0.23, 3.6), (0.12, 0.07, 0.13), bevel=0.02)

    def window(b, x, y, z, a, w=0.3, h=0.42, pane=None, sill=True):   # a = which way it faces
        q = math.radians(a); at = lambda u, o, v: (x + C(q) * u + S(q) * o, y + S(q) * u - C(q) * o, z + v)
        f.box(trim, b, at(0, 0.0, 0), (w + 0.11, 0.07, h + 0.11), (0, 0, a), 0 if a else 0.015); f.box(pane or cold, b, at(0, 0.03, 0), (w, 0.03, h), (0, 0, a), 0); f.box(trim, b, at(0, 0.05, 0), (w, 0.025, 0.028), (0, 0, a), 0); f.box(trim, b, at(0, 0.05, h * 0.25), (0.022, 0.02, h * 0.5), (0, 0, a), 0)
        if sill: f.box(trim, b, at(0, 0.06, -h / 2 - 0.05), (w + 0.18, 0.12, 0.05), (0, 0, a), 0 if a else 0.012); f.box(br2, b, at(0, 0.015, h / 2 + 0.09), (w + 0.18, 0.06, 0.09), (0, 0, a), 0)
        return at
    # its eyes are two windows on the second floor, with blinds for lids
    for s, n in SIDES:
        f.bone("lid" + n, (s * 0.42, -Y - 0.1, 2.74), (s * 0.42, -Y - 0.1, 2.4), "body"); f.bone("brow" + n, (s * 0.42, -Y - 0.1, 2.82), (s * 0.42, -Y - 0.1, 3.0), "body")
        f.box(trim, "body", (s * 0.42, -Y - 0.01, 2.51), (0.56, 0.1, 0.58), bevel=0.025); f.box(f.mat("#fff2c2", "glow", 0.55), "body", (s * 0.42, -Y - 0.05, 2.51), (0.46, 0.04, 0.48), bevel=0); f.box(trim, "body", (s * 0.42, -Y - 0.1, 2.2), (0.64, 0.16, 0.06), bevel=0.02)
        f.ball(f.mat("#3a1d0d", "eye"), "body", (s * 0.4, -Y - 0.07, 2.46), (0.135, 0.05, 0.165), seg=16); f.ball(f.mat("#ff5a1f", "glow", 0.6), "body", (s * 0.4, -Y - 0.09, 2.46), (0.095, 0.045, 0.12), seg=14); f.ball(f.mat("#0b0a12", "eye"), "body", (s * 0.4, -Y - 0.115, 2.455), (0.05, 0.035, 0.07), seg=12); f.ball(f.mat("#ffffff", "glow", 0.8), "body", (s * 0.4 - 0.03, -Y - 0.145, 2.5), (0.018, 0.01, 0.022), seg=6)
        for k in range(4): f.box(f.mat("#f7e9c8", "plastic"), "lid" + n, (s * 0.42, -Y - 0.135, 2.735 - k * 0.055), (0.45, 0.02, 0.045), (24, 0, 0), 0.006)
        f.box(f.mat("#d8b46a", "paint"), "lid" + n, (s * 0.42, -Y - 0.135, 2.53), (0.46, 0.035, 0.03), bevel=0.008); f.tube(wht, "lid" + n, [(s * 0.6, -Y - 0.14, 2.54), (s * 0.6, -Y - 0.14, 2.42)], 0.007, 4); f.ball(gold, "lid" + n, (s * 0.6, -Y - 0.14, 2.41), 0.018, seg=6)
        f.box(br2, "brow" + n, (s * 0.42, -Y - 0.1, 2.87), (0.66, 0.16, 0.13), (0, s * -13, 0), 0.03); f.box(trim, "brow" + n, (s * 0.42, -Y - 0.13, 2.87), (0.13, 0.14, 0.18), (0, s * -13, 0), 0.02)
    # the third floor: tenants
    window("body", -0.55, -Y, 3.27, 0, pane=warm); window("body", 0.0, -Y, 3.27, 0, pane=cold); at = window("body", 0.55, -Y, 3.27, 0, pane=warm)
    cat = f.mat("#23232b", "fur"); f.fuse(cat, "body", [f.ball(cat, "body", (-0.55, -Y - 0.09, 3.11), (0.075, 0.05, 0.08)), f.ball(cat, "body", (-0.55, -Y - 0.11, 3.22), (0.06, 0.05, 0.05)), f.ball(cat, "body", (-0.59, -Y - 0.11, 3.275), (0.018, 0.015, 0.03)), f.ball(cat, "body", (-0.51, -Y - 0.11, 3.275), (0.018, 0.015, 0.03))], 0.014, 1, 170)
    for s, _ in SIDES: f.ball(f.mat("#d7ff3a", "glow", 1), "body", (-0.55 + s * 0.024, -Y - 0.157, 3.225), (0.012, 0.007, 0.014), seg=6)
    f.box(f.mat("#d9dee4", "plastic"), "body", (0.55, -Y - 0.14, 3.13), (0.27, 0.22, 0.17), bevel=0.02)   # an air conditioner, dripping since May
    for k in range(5): f.box(iron, "body", (0.55, -Y - 0.255, 3.075 + k * 0.026), (0.21, 0.01, 0.01), bevel=0)
    f.box(f.mat("#8a5a34", "planks"), "body", (0, -Y - 0.13, 3.0), (0.4, 0.13, 0.1), bevel=0.015)
    for k in range(7): f.ball(f.mat(("#ff4f8b", "#ffd21f", "#ff7a2a")[k % 3], "food"), "body", (-0.16 + k * 0.053, -Y - 0.13 + 0.03 * (k % 2), 3.09 + 0.015 * (k % 2)), 0.035, seg=7)
    for s, a in ((1, 90), (-1, -90)):
        for i, z in enumerate((1.76, 2.5, 3.25)):
            for j, y in enumerate((-0.27, 0.27)): window("body", s * X, y, z, a, 0.24, 0.36, warm if (i + j + (s > 0)) % 3 == 0 else cold)
    for i, z in enumerate((1.76, 2.5, 3.25)):
        for j in range(3): window("body", -0.55 + j * 0.55, Y, z, 180, 0.26, 0.38, warm if (i * 2 + j) % 4 == 1 else cold)
    f.tube(iron, "body", [(0.8, Y + 0.05, 3.6), (0.8, Y + 0.05, 2.4), (0.8, Y + 0.05, 1.4)], 0.035, 7)
    # the awning is a moustache, the door a mouth, the front steps its lower lip
    for s, _ in SIDES:
        for k in range(6):
            x0, x1 = s * k * 0.095, s * (k + 1) * 0.095; dr = lambda i: 0.012 * i * i - (0.05 if i > 5 else 0); f.sheet(f.mat("#d3202b" if k % 2 == 0 else "#fff4dd", "cloth"), "tash", [[(x0, -Y - 0.04, 2.13), (x1, -Y - 0.04, 2.13)], [(x0, -Y - 0.24, 2.09 - dr(k) * 0.6), (x1, -Y - 0.24, 2.09 - dr(k + 1) * 0.6)], [(x0, -Y - 0.38, 1.97 - dr(k)), (x1, -Y - 0.38, 1.97 - dr(k + 1))], [(x0 * 1.02, -Y - 0.38, 1.88 - dr(k) * 1.15), (x1 * 1.02, -Y - 0.38, 1.88 - dr(k + 1) * 1.15)]], 0.02)
        f.tube(f.mat("#d3202b", "cloth"), "tash", [(s * 0.54, -Y - 0.36, 1.62), (s * 0.66, -Y - 0.36, 1.58), (s * 0.76, -Y - 0.35, 1.67), (s * 0.73, -Y - 0.34, 1.78)], [0.07, 0.055, 0.04, 0.008], 7)
        f.lathe(gold, "body", [(0.05, -0.05), (0.065, 0), (0.045, 0.09), (0, 0.1)], (s * 0.36, -Y - 0.08, 1.75), seg=9); f.ball(warm, "body", (s * 0.36, -Y - 0.08, 1.69), 0.045, seg=8)
    f.box(trim, "body", (0, -Y - 0.01, 1.68), (0.56, 0.08, 0.62), bevel=0.02); f.box(f.mat("#3a0d12", "eye"), "body", (0, -Y - 0.035, 1.67), (0.44, 0.05, 0.56), bevel=0)
    f.box(grn, "door", (0.0, -Y - 0.075, 1.68), (0.4, 0.04, 0.53), bevel=0.012)
    for z in (1.56, 1.79): f.box(f.mat("#155c44", "paint"), "door", (0, -Y - 0.1, z), (0.28, 0.02, 0.16), bevel=0.01)
    f.ball(gold, "door", (0.14, -Y - 0.12, 1.66), 0.026, seg=8); words(f, gold, "door", "No 1", (0, -Y - 0.115, 1.9), 0.085, depth=0.008)
    for i in range(3): f.box(conc, "steps", (0, -Y - 0.13 - i * 0.13, 1.35 - i * 0.075), (0.66 + i * 0.09, 0.2, 0.09), bevel=0.02)
    for s, _ in SIDES:
        f.tube(iron, "steps", [(s * 0.34, -Y - 0.08, 1.4), (s * 0.34, -Y - 0.08, 1.62), (s * 0.4, -Y - 0.42, 1.46), (s * 0.4, -Y - 0.42, 1.22)], 0.017, 5)
        f.lathe(f.mat("#fbf1d6", "food"), "steps", [(0.04, 0), (0.03, 0.05), (0, 0.1)], (s * 0.17, -Y - 0.1, 1.395), seg=6)
    # top hat: the hut on the roof, a brim of tar paper, a TV aerial
    f.lathe(tar, "hat", [(0.0, 3.76), (0.78, 3.76), (0.82, 3.8), (0.74, 3.83), (0.47, 3.84), (0.44, 3.88), (0.46, 4.3), (0.5, 4.44), (0.48, 4.48), (0.0, 4.5)], (0, 0.02, 0), seg=24, scale=(1.08, 0.84, 1)); f.lathe(f.mat("#c3202e", "cloth"), "hat", [(0.455, 3.87), (0.468, 3.88), (0.475, 4.01), (0.462, 4.02)], (0, 0.02, 0), seg=24, scale=(1.08, 0.84, 1))
    f.box(gold, "hat", (0.18, -0.385, 3.945), (0.16, 0.04, 0.13), bevel=0.02); f.box(blk, "hat", (0.18, -0.402, 3.945), (0.09, 0.02, 0.06), bevel=0.005)
    f.box(br2, "body", (-0.66, 0.4, 3.95), (0.2, 0.2, 0.46), bevel=0.02); f.lathe(f.mat("#c9643a", "asphalt"), "body", [(0.055, 0), (0.065, 0.12), (0.05, 0.12)], (-0.66, 0.4, 4.17), seg=9)
    bar(f, iron, "hat", (0.3, 0.2, 4.45), (0.34, 0.2, 4.86), 0.014, 5)
    for k in range(3): z = 4.62 + k * 0.09; bar(f, iron, "hat", (0.32 - 0.16 + 0.03 * k, 0.2, z), (0.32 + 0.16 - 0.03 * k, 0.2, z), 0.01, 4)
    # a watch chain, a belly, and a sign
    f.tube(gold, "body", [(-0.5, -Y - 0.08, 1.52), (-0.42, -Y - 0.09, 1.44)], 0.012, 5)
    f.box(wht, "body", (0.66, -Y - 0.05, 1.72), (0.3, 0.03, 0.2), (0, -7, 0), 0.008); words(f, f.mat("#d3202b", "plastic"), "body", "TO LET", (0.66, -Y - 0.075, 1.72), 0.078, (90, 7, 0), 0.006)
    for s, n in SIDES:
        f.bone("arm" + n, (s * 0.92, -0.1, 2.75), (s * 1.3, -0.15, 2.2), "body"); f.bone("fore" + n, (s * 1.3, -0.16, 2.12), (s * 1.28, -0.6, 1.9), "arm" + n)
        f.ball(trim, "body", (s * 0.92, -0.1, 2.76), (0.12, 0.2, 0.2), seg=12); f.tube(tar, "arm" + n, [(s * 0.92, -0.1, 2.76), (s * 1.18, -0.12, 2.52), (s * 1.31, -0.14, 2.14)], [0.18, 0.17, 0.155], 11); f.ball(tar, "arm" + n, (s * 1.31, -0.14, 2.13), 0.16, seg=11)
        f.tube(tar, "fore" + n, [(s * 1.31, -0.14, 2.13), (s * 1.3, -0.36, 2.0), (s * 1.28, -0.56, 1.93)], [0.155, 0.155, 0.17], 11); f.lathe(wht, "fore" + n, [(0.16, -0.05), (0.18, -0.04), (0.18, 0.04), (0.14, 0.06)], (s * 1.28, -0.6, 1.915), (72, 0, 0), 14); f.ball(gold, "fore" + n, (s * 1.45, -0.6, 1.92), 0.03, seg=7)
        g_ = f.mat("#fff6e6", "skin"); c = (s * 1.27, -0.78, 1.86)
        f.fuse(g_, "fore" + n, [f.ball(g_, "fore" + n, c, (0.16, 0.17, 0.14))] + [f.tube(g_, "fore" + n, [(c[0] + (k - 1.5) * 0.08, c[1] - 0.08, c[2] + 0.03), (c[0] + (k - 1.5) * 0.085, c[1] - 0.24, c[2] + 0.03), (c[0] + (k - 1.5) * 0.08, c[1] - 0.29, c[2] - 0.09), (c[0] + (k - 1.5) * 0.075, c[1] - 0.2, c[2] - 0.14)], [0.055, 0.052, 0.048, 0.04], 7) for k in range(4)] + [f.tube(g_, "fore" + n, [(c[0] - s * 0.12, c[1], c[2] + 0.04), (c[0] - s * 0.18, c[1] - 0.14, c[2] + 0.02), (c[0] - s * 0.12, c[1] - 0.24, c[2] - 0.04)], [0.055, 0.05, 0.04], 7)], 0.03, 2, 480)
        f.bone("leg" + n, (s * 0.42, 0, 1.2), (s * 0.45, 0, 0.7), "root"); f.bone("shin" + n, (s * 0.45, 0, 0.68), (s * 0.46, 0, 0.1), "leg" + n)
        f.tube(tar, ["leg" + n, "shin" + n], [(s * 0.42, 0, 1.28), (s * 0.45, -0.02, 0.95), (s * 0.46, 0, 0.65), (s * 0.46, 0, 0.28)], [0.27, 0.24, 0.22, 0.24], 13)
        for k in (-1, 1): f.tube(wht, ["leg" + n, "shin" + n], [(s * 0.45 + k * 0.1, -0.215, 1.12), (s * 0.45 + k * 0.1, -0.225, 0.9), (s * 0.46 + k * 0.1, -0.2, 0.62), (s * 0.46 + k * 0.1, -0.215, 0.3)], 0.009, 4)   # pinstripes
        f.fuse(blk, "shin" + n, [f.ball(blk, "shin" + n, (s * 0.46, -0.28, 0.14), (0.23, 0.34, 0.16)), f.ball(blk, "shin" + n, (s * 0.46, 0.0, 0.17), (0.21, 0.23, 0.18))], 0.04, 4, 260); f.box(f.mat("#4a2c18", "rubber"), "shin" + n, (s * 0.46, -0.17, 0.035), (0.44, 0.84, 0.07), bevel=0.035); f.ball(wht, "shin" + n, (s * 0.46, -0.1, 0.24), (0.2, 0.22, 0.13), seg=12, cut=-0.2); [f.ball(gold, "shin" + n, (s * 0.665, -0.12 + 0.09 * k, 0.24), 0.02, seg=6) for k in (0, 1)]
    # the keys to everything, and what you owe
    f.bone("keys", (1.27, -0.98, 1.8), (1.27, -1.0, 1.3), "foreR"); f.ring(gold, "keys", [(0.19, -0.02), (0.215, 0), (0.19, 0.02), (0.175, 0), (0.19, -0.02)], (1.27, -0.98, 1.6), (0, 90, 0), 22)
    for i, (a, L, m) in enumerate(((-32, 0.46, gold), (-10, 0.54, iron), (12, 0.44, f.mat("#c96a2e", "metal")), (34, 0.5, gold))):
        q = K.Fig._m((1.27 + 0.03 * (i - 1.5), -0.98, 1.6), (a, 0, 0)); p = lambda z, y=0: tuple(q @ K.Vector((0, y, z))); r_ = (a, 90, 0)
        f.tube(m, "keys", [p(-0.27), p(-0.27 - L * 0.5), p(-0.27 - L)], 0.026, 6); f.ring(m, "keys", [(0.055, -0.018), (0.095, -0.018), (0.095, 0.018), (0.055, 0.018), (0.055, -0.018)], p(-0.235), (0, 90, 0), 12)
        for k in (0.0, 0.09): f.box(m, "keys", p(-0.27 - L + 0.03 + k, 0.06), (0.03, 0.1, 0.045), (a, 0, 0), 0.006)
    pap = f.mat("#fff6df", "paper"); f.bone("bill", (-1.27, -1.0, 1.84), (-1.27, -1.05, 1.0), "foreL")
    f.sheet(pap, "bill", [[(-1.27 + x, -1.04 - 0.03 * S(i * 0.9), 2.12 - 0.13 * i) for x in (-0.22, 0, 0.22)] for i in range(9)], 0.014); f.lathe(pap, "bill", [(0.05, -0.23), (0.055, 0.23)], (-1.27, -1.0, 1.06), (0, 90, 0), 10)
    words(f, f.mat("#d3202b", "plastic"), "bill", "RENT", (-1.27, -1.085, 1.98), 0.16, depth=0.006)
    for i in range(4): f.box(blk, "bill", (-1.31, -1.075 - 0.02 * (i % 2), 1.8 - i * 0.11), (0.24, 0.012, 0.022), bevel=0); f.box(blk, "bill", (-1.12, -1.075 - 0.02 * (i % 2), 1.8 - i * 0.11), (0.07, 0.012, 0.022), bevel=0)
    words(f, f.mat("#d3202b", "plastic"), "bill", "DUE!", (-1.27, -1.095, 1.3), 0.13, (90, 8, 0), 0.006)

    def legs(t, a): return {**{"leg" + n: step(t, a, 0.5 * (n == "R"), 0.05) for _, n in SIDES}, **{"shin" + n: {"r": (a * 1.1 * max(0, cos(t, 1, 0.5 * (n == "R"))), 0, 0)} for _, n in SIDES}}
    blink = lambda t: curve(t, (0, 0), (0.44, 0), (0.47, 1), (0.5, 0), (0.54, 0), (0.57, 1), (0.6, 0), (1, 0))
    look = lambda k: {"lid" + n: {"s": (1, 1, 1 + 1.35 * k)} for _, n in SIDES}
    brow = lambda a, l=0.0: {"brow" + n: {"r": (0, s * a, 0), "l": (0, 0, l)} for s, n in SIDES}
    idle = lambda t: {"root": {"r": (0, 1.4 * sin(t), 0)}, "body": {"s": (1 + 0.012 * sin(t, 1, 0.1), 1 + 0.012 * sin(t, 1, 0.1), 1 - 0.008 * sin(t)), "r": (0, 0, 4 * sin(t))}, "hat": {"r": (2 * sin(t), 0, 0)}, "tash": {"r": (0, 3 * sin(t, 3), 0), "s": (1 + 0.03 * sin(t, 3), 1, 1)}, "armL": {"r": (4 * sin(t), 0, 0)}, "foreL": {"r": (4 * sin(t, 1, 0.2), 0, 0)}, "bill": {"r": (5 * sin(t, 2), 0, 0)}, "armR": {"r": (3 * sin(t, 1, 0.4), 0, 0)}, "foreR": {"r": (-6 * abs(sin(t, 2)), 0, 0)}, "keys": {"r": (12 * sin(t, 2), 0, 0)}, "legR": {"r": (0, 0, 0)}, "shinR": {"r": (-7 * max(0, sin(t, 4)), 0, 0)}, **look(blink(t)), **brow(3 * sin(t))}
    walk = lambda t: {"root": {"l": (0.05 * sin(t), 0, 0.06 * abs(sin(t))), "r": (2, 5 * sin(t), 3 * sin(t))}, "body": {"r": (2 * sin(t, 2), 0, -4 * sin(t))}, "hat": {"r": (3 * sin(t, 2), -4 * sin(t), 0), "l": (0, 0, 0.04 * max(0, sin(t, 2)))}, "tash": {"r": (0, 5 * sin(t, 2), 0)}, "armL": {"r": (18 * sin(t), 0, 0)}, "armR": {"r": (-18 * sin(t), 0, 0)}, "keys": {"r": (22 * sin(t), 0, 0)}, "bill": {"r": (14 * sin(t, 1, 0.3), 0, 0)}, "steps": {"r": (4 * sin(t, 2), 0, 0)}, **legs(t, 25), **look(0), **brow(5)}
    run = lambda t: {"root": {"l": (0, 0, 0.14 * abs(sin(t))), "r": (11, 5 * sin(t), 5 * sin(t))}, "hat": {"r": (-8 + 5 * sin(t, 2), 0, 0), "l": (0, 0, 0.09 * abs(sin(t)))}, "tash": {"r": (0, 7 * sin(t, 2), 0)}, "armL": {"r": (-34 + 22 * sin(t), 0, 0)}, "armR": {"r": (-34 - 22 * sin(t), 0, 0)}, "keys": {"r": (40 * sin(t), 0, 0)}, "bill": {"r": (50, 0, 0)}, "steps": {"r": (9 * sin(t, 2), 0, 0)}, "door": {"r": (0, 0, -30 + 20 * sin(t, 2))}, **legs(t, 40), **look(-0.4), **brow(12, -0.02)}

    def atk(t):   # both arms up, the whole house jumps, and down it comes: the first of the month
        k = STRIKE(t); u, d = max(0, k), max(0, -k); return {"root": {"r": (-9 * u + 12 * d, 0, 0), "l": (0, 0.08 * u - 0.14 * d, 0.18 * u - 0.05 * d)}, "body": {"s": (1 - 0.05 * u + 0.07 * d, 1 - 0.05 * u + 0.07 * d, 1 + 0.1 * u - 0.1 * d)}, "hat": {"l": (0, 0, 0.32 * d), "r": (-8 * d, 0, 0)}, "door": {"r": (0, 0, -100 * d)}, "steps": {"r": (0, 0, 0), "l": (0, -0.1 * d, -0.03 * d)}, "tash": {"r": (-20 * d, 0, 0), "s": 1 + 0.2 * d}, "armL": {"r": (-120 * u - 26 * d, 0, 0)}, "armR": {"r": (-120 * u - 26 * d, 0, 0)}, "foreL": {"r": (-20 * u + 10 * d, 0, 0)}, "foreR": {"r": (-20 * u + 10 * d, 0, 0)}, "keys": {"r": (60 * u - 50 * d, 0, 0)}, "bill": {"r": (50 * u - 30 * d, 0, 0)}, **look(-0.55 * abs(k)), **brow(16 * abs(k), 0.05 * u - 0.03 * d), "legL": {"r": (-12 * u, 0, 0)}, "legR": {"r": (8 * u, 0, 0)}}
    basics(f, "root", idle, walk, run, atk, wt=1.3, rt=0.75)
    return f


ALL = ("roller", "booth", "dish", "pipes", "escape", "lamp", "dumpster", "clock", "tower", "landlord")
if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    fast = "--fast" in a; a = [x for x in a if x != "--fast"]; shots, out = None, os.path.abspath(ASSETS)
    if "--shots" in a: i = a.index("--shots"); shots = a[i + 1]; del a[i:i + 2]
    if "--out" in a: i = a.index("--out"); out = a[i + 1]; del a[i:i + 2]
    for n in a or ALL:
        fig = globals()[n](); fig.q = 66; fig.finish(out, 512 if fast else 1024, shots, 16 if fast else 48)
