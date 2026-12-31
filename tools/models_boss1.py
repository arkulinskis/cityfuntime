"""Two bosses, modelled (2026-12-31): Major Meter, the parking officer whose head is a parking meter, and the Loo Tenant, the man who
lives in a porta-potty; with what they throw (docs/dev/boss-models.md, row b1).

    python -I tools/slots.py blender tools/models_boss1.py          writes theme/assets/mod-boss1.glb; then raise PACKS_LATE.boss1 in cft-world.js

Pieces s_gr_<name> take the place of K.shape('gr_<name>') in cft-grudge.js: same origin, size and front (+y here, -z in the game).
Limbs hang from their joint at 0 and serve both sides: they are the same left and right (a thumb points to the front).
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from set_kit import *

OUT = os.path.join(os.path.dirname(HERE), "theme", "assets", "mod-boss1.glb")
NAVY, NAVY2, NAVY3, RED, REDD = 0x2a4a8c, 0x1c3263, 0x3a60ac, 0xe0402f, 0xa82a22
BRASS, BRASS2, IRON, IRON2, CHROME, BLACK = 0xf2b92c, 0xc98b1c, 0xa3aec2, 0x7c88a0, 0xe3e8f0, 0x23222e
SKN, SKN2, PINK, PINK2, PINK3, BLUE, BLUE2, BLUE3 = 0xf0bf94, 0xe39a78, 0xf58ab4, 0xdb6394, 0xffb0cc, 0x2f8fd8, 0x216fae, 0x5bb4ee
FRONT = R(-PI / 2)                    # a lathe's axis to the front (+y)


# ------------------------------------------------------------------ shapes this file needs
def skin(p, n, m, fn, col, k, sharp=1.1, cap=True):
    """A closed skin: fn(angle, t 0..1) -> point, n round, m along; round the ends."""
    vs = [tuple(fn(i / n * TAU, j / m)) for j in range(m + 1) for i in range(n)]
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m) for i in range(n)]
    if cap:
        for j in (0, m):
            c = sum((Vector(vs[j * n + i]) for i in range(n)), Vector()) / n; vs.append(tuple(c)); q = len(vs) - 1
            fs += [(j * n + i, j * n + (i + 1) % n, q) for i in range(n)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = p.obj(me, col, k, True); me.set_sharp_from_angle(angle=sharp); return o


def tube(self, pts, r, col, k, seg=6):
    """Kit.tube, but its cross-section is carried along the path: it never twists where the path turns upright."""
    P = [Vector(q) for q in pts]; m = len(P) - 1; n = max(3, round(seg * self.Q)); rings, s = [], None
    for j, q in enumerate(P):
        d = (P[min(j + 1, m)] - P[max(j - 1, 0)]).normalized()
        s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((0, 1, 0))) if s is None else s - d * s.dot(d)
        s.normalize(); u = s.cross(d); rr = r[min(j, len(r) - 1)] if isinstance(r, (list, tuple)) else r
        rings.append([q + s * math.cos(i / n * TAU) * rr + u * math.sin(i / n * TAU) * rr for i in range(n)])
    return skin(self, n, m, lambda a, t: rings[round(t * m)][round(a / TAU * n) % n], col, k)


Kit.tube = tube


def curve(rows, t):
    """Rows of numbers, softly in between (t 0..1 over the rows)."""
    n = len(rows) - 1; x = min(max(t, 0), 1) * n; i = min(int(x), n - 1); f = x - i
    a, b, c, d = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(n, i + 2)]
    return [.5 * (2 * q + (r - o) * f + (2 * o - 5 * q + 4 * r - s) * f * f + (3 * q - o - 3 * r + s) * f ** 3) for o, q, r, s in zip(a, b, c, d)]


def loft(p, rows, col, k, seg=20, m=None, mod=None, sharp=1.1, cap=True, sq=1.0):
    """rows (x, y, z, rx, ry) one above the other; mod(a, t) -> factor on the radius (folds); sq < 1 = squarer."""
    f = lambda v: math.copysign(abs(v) ** sq, v)
    def fn(a, t):
        x, y, z, rx, ry = curve(rows, t); q = mod(a, t) if mod else 1
        return x + f(math.cos(a)) * rx * q, y + f(math.sin(a)) * ry * q, z
    return skin(p, seg, m or (len(rows) - 1) * 2, fn, col, k, sharp, cap)


def cast(p, pts, layers, col, k, m=None, sharp=.75):
    """A flat outline (x, z), thick along y, with soft edges: layers (y, inset) from the back to the front."""
    n = len(pts); A = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    if A < 0: pts = pts[::-1]
    nor = []
    for i in range(n):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n]); e, f = (b - a).normalized(), (c - b).normalized()
        u = Vector((e.y + f.y, -e.x - f.x)); u = u.normalized() if u.length > 1e-6 else Vector((e.y, -e.x)); nor.append(u / max(.5, u.dot(Vector((e.y, -e.x)))))
    vs = [(pts[i][0] - nor[i].x * q, y, pts[i][1] - nor[i].y * q) for y, q in layers for i in range(n)]
    fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(layers) - 1) for i in range(n)] + [tuple(range(n)), tuple(range((len(layers) - 1) * n, len(layers) * n))]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = p.obj(me, col, k, True, 0, m); me.set_sharp_from_angle(angle=sharp); return o


def soft(y0, y1, r): return [(y0, r), (y0 + r * .3, r * .3), (y0 + r, 0), (y1 - r, 0), (y1 - r * .3, r * .3), (y1, r)]
def puff(y0, y1, r): return [(y0, 0), (y1 - r, 0), (y1 - r * .3, r * .3), (y1, r)]


def rrect(w, h, r, x=0, z=0, n=3):
    return [(x + sx * (w / 2 - r) + math.cos(a0 + i / n * PI / 2) * r, z + sz * (h / 2 - r) + math.sin(a0 + i / n * PI / 2) * r) for sx, sz, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, PI * 1.5)) for i in range(n + 1)]


def arch(w, z0, zc, r, n=14):
    """A round top on a box with soft lower corners: the outline of a parking meter."""
    return [(w * math.cos(i / n * PI), zc + w * math.sin(i / n * PI)) for i in range(n + 1)] + [(-w + r - r * math.cos(i / 3 * PI / 2), z0 + r - r * math.sin(i / 3 * PI / 2)) for i in range(4)] + [(w - r + r * math.sin(i / 3 * PI / 2), z0 + r - r * math.cos(i / 3 * PI / 2)) for i in range(4)]


def frame(p, out, inn, y0, y1, r, col, k, m=None):
    """A frame between two outlines with the same number of points."""
    n = len(out); vs, fs = [], []
    def ins(pts, q):
        c = sum((Vector(a) for a in pts), Vector((0, 0))) / n; return [Vector(a) + (c - Vector(a)).normalized() * q for a in pts]
    rings = [(out, 0, y0), (out, 0, y1 - r), (out, r, y1), (inn, -r, y1), (inn, 0, y1 - r), (inn, 0, y0)]
    for pts, q, y in rings: vs += [(v.x, y, v.y) for v in ins(pts, q)]
    for j in range(5): fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update()
    if (me.polygons[n * 2].normal.y) < 0: me.flip_normals()
    o = p.obj(me, col, k, True, 0, m); me.set_sharp_from_angle(angle=.9); return o


def eye(p, x, y, z, r, s, lid, up=.30, slant=.30, look=(0, 0), iris=0x6a8f3c, low=.75, k=PLASTIC):
    """A round eye with a pupil and two thick lids; s = side, slant > 0 looks cross (the lid falls towards the nose)."""
    keep = p.M; p.M = keep @ T((x, y, z))
    p.lathe([(math.sin(a), -math.cos(a)) for a in [PI * (.42 + .58 * i / 6) for i in range(6)]] + [(1e-5, 1)], 0xf8f6ee, WET, 16, FRONT @ Matrix.Diagonal((r, r * 1.05, r * .85, 1)), None, 2)
    lx, lz = look[0] * r, look[1] * r; d = math.sqrt(max(.1, 1 - look[0] ** 2 - look[1] ** 2))
    p.M = keep @ T((x, y, z)) @ R(math.atan2(look[1], d), 0, -math.atan2(look[0], d))
    p.lathe([(r * .50, r * .735), (r * .42, r * .82), (1e-5, r * .885)], iris, WET, 14, FRONT, None, 2)
    p.lathe([(r * .29, r * .855), (r * .20, r * .90), (1e-5, r * .915)], 0x17141f, WET, 12, FRONT, None, 2)
    p.lathe([(r * .11, r * .90), (1e-5, r * .94)], 0xffffff, WET, 7, T((-r * .13, 0, r * .17)) @ FRONT)
    p.M = keep @ T((x, y, z)); tilt = Matrix.Rotation(-s * slant, 4, "Y") @ R(up, 0, 0)
    for a, m, c in ((1.17, tilt, lid), (1.14, Matrix.Rotation(s * slant * .3, 4, "Y") @ R(PI - low, 0, 0) @ R(z=PI), tone(lid, .93))):
        q = m @ Matrix.Diagonal((r * a, r * .87 * a, r * 1.05 * a, 1))                   # its own axis goes up; the rim is thick
        p.lathe([(.86, .02), (.96, -.05), (1.01, .02), (.98, .20), (.80, .60), (.46, .89), (1e-5, 1.0)], c, k, 16, q, None, 2)
    p.M = keep


def lock(p, pts, r, col, seg=7, squash=1.0):
    """A thick tuft that swells and ends in a point."""
    n = len(pts); return p.tube(pts, [max(.004, r * math.sin(PI * min(1, .16 + .84 * i / (n - 1))) ** .75) for i in range(n)], col, HAIR, seg)


def comb(p, pts, rs, col, n=15, grooves=5, twist=1.2, k=CLOTH):
    """Hair in one sculpted piece: a swelling tube along pts with grooves that run along it."""
    P = [Vector(a) for a in pts]; m = len(P) - 1
    def fn(a, t):
        j = round(t * m); d = (P[min(j + 1, m)] - P[max(j - 1, 0)]).normalized(); u = d.cross(Vector((0, 1, 0))).normalized(); w = u.cross(d)
        rr = curve([(v,) for v in rs], t)[0] * (1 + .13 * math.sin(a * grooves + t * twist * 4)); return P[j] + u * math.cos(a) * rr + w * math.sin(a) * rr * .82
    return skin(p, n, m, fn, col, k, 2)


def tash(p, y, z, s, col, col2, curl=1.0, small=False):
    """A full moustache: two combed halves that hang over the mouth, the ends twirled up."""
    for q in (-1, 1):
        a = [(-q * .02, y + .02 * s, z + .02 * s), (q * .09 * s, y + .055 * s, z + .012 * s), (q * .22 * s, y + .045 * s, z - .045 * s), (q * .34 * s, y + .005 * s, z - .055 * s), (q * .45 * s, y - .05 * s, z + .0 * s), (q * .50 * s, y - .075 * s, z + .10 * curl * s), (q * .455 * s, y - .06 * s, z + .165 * curl * s), (q * .395 * s, y - .05 * s, z + .135 * curl * s)]
        if small: p.tube(a, [v * s for v in (.05, .085, .09, .07, .045, .032, .025, .008)], col, CLOTH, 5); continue
        comb(p, smooth(a, 2), [v * s for v in (.050, .098, .112, .088, .058, .040, .030, .010)], col, 15, 5)
        comb(p, smooth([(q * .0, y + .07 * s, z + .055 * s), (q * .10 * s, y + .105 * s, z + .055 * s), (q * .21 * s, y + .09 * s, z + .01 * s), (q * .31 * s, y + .055 * s, z - .005 * s)], 2), [v * s for v in (.030, .052, .046, .008)], col2, 9, 3)


def brow(p, x, y, z, s, w, slant, col, col2):
    f = w / .36; comb(p, smooth([(x - s * w * .55, y + .015, z - w * slant * .55), (x - s * w * .15, y + .035, z + .012), (x + s * w * .25, y + .015, z + w * slant * .34), (x + s * w * .58, y - .035, z + w * slant * .26)], 2), [v * f for v in (.030, .058, .048, .010)], col, 12, 4, 1.8)


def hand(p, z, s, col, k, crease=None):
    """A loose fist hanging down, thumb to the front, the same from left and right. z = its middle, s = its width."""
    p.ball(0, 0, z + s * .10, s * .36, s * .46, s * .42, col, k, 11, 7)
    for i in range(4):
        y = s * (.33 - i * .215); L = (.52, .60, .57, .46)[i]
        p.tube(smooth([(s * .02, y * .9, z + s * .10), (s * .11, y, z - s * .16), (s * .08, y, z - s * (L - .10)), (-s * .07, y * .97, z - s * L), (-s * .15, y * .95, z - s * (L - .20))], 2), [s * v for v in (.10, .13, .145, .145, .14, .14, .135, .12, .05)], tone(col, (1, .96, 1, .96)[i]), k, 7)
    p.tube(smooth([(0, s * .30, z + s * .22), (0, s * .52, z + s * .02), (-s * .02, s * .52, z - s * .22), (-s * .04, s * .40, z - s * .36)], 2), [s * v for v in (.13, .14, .14, .135, .13, .11, .05)], col, k, 6)
    if crease is not None:
        for y in (-.16, 0, .16):
            for q in (-1, 1): p.tube([(q * s * .345, y * s, z + s * .22), (q * s * .365, y * s, z + s * .02)], s * .018, crease, k, 3)


def foot(p, z0, L, w, h, y0, col, k, seg=16, m=9, toe=1.0):
    """A shoe's upper: flat below, from the heel (y0) to the toe."""
    W = [(.55,), (.80,), (.78,), (.84,), (1.0,), (1.02,), (.80,)]; H = [(.62,), (1.0,), (.98,), (.80,), (.66 * toe,), (.60 * toe,), (.36 * toe,)]
    def fn(a, t):
        s, c = math.sin(a), math.cos(a); e = 1 if 0 < t < 1 else .35; ww, hh = curve(W, t)[0] * w * e, curve(H, t)[0] * h
        return c * ww, y0 + L * (1 - math.cos(t * PI)) / 2, z0 + max(0, s * hh * (1 if 0 < t < 1 else .6)) if s > 0 else z0 + s * .01
    return skin(p, seg, m, fn, col, k)


def drop_hidden(o, rays=60):
    """Take away what nobody can ever see (a pipe's end in a wall, the back of an eye), so the triangles go where they show."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); tree = BVHTree.FromBMesh(bm); gone = []
    dirs = [Vector((math.cos(i * 2.39996) * math.sqrt(1 - h * h), math.sin(i * 2.39996) * math.sqrt(1 - h * h), h)) for i in range(rays) for h in [1 - (i + .5) / rays]]
    rnd = random.Random(3)
    for f in bm.faces:
        c = f.calc_center_median(); vs = [v.co for v in f.verts]; pts = [c] + [v.lerp(c, .12) for v in vs]
        for _ in range(min(150, int(f.calc_area() * 1500))):                       # a big face: many places to look from
            k = rnd.randrange(len(vs)); a, b = rnd.random(), rnd.random(); a, b = (a, b) if a + b < 1 else (1 - a, 1 - b); pts.append(c + (vs[k] - c) * a + (vs[k - 1] - c) * b)
        q = [(n, n.to_track_quat("Z", "Y")) for n in (f.normal, -f.normal)]
        seen = any(tree.ray_cast(a + n * 4e-4, m @ d)[0] is None for a in pts for n, m in q for d in dirs)
        if not seen: gone.append(f)
    n = len(gone); bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(o.data); bm.free(); print("HIDDEN", o.name, n, "faces dropped")


# ------------------------------------------------------------------ Major Meter
JACKET = [(0, 0, .69, .635, .615), (0, 0, .74, .63, .61), (0, 0, .86, .585, .56), (0, 0, .985, .54, .515), (0, 0, 1.13, .565, .545), (0, 0, 1.38, .59, .565), (0, 0, 1.64, .59, .545), (0, 0, 1.86, .565, .475), (0, 0, 2.02, .49, .385), (0, 0, 2.13, .34, .29), (0, 0, 2.19, .22, .215)]


def chest(x, z, off=0):
    """The y of the jacket's front at x, z."""
    for i in range(200):
        r = curve(JACKET, i / 199)
        if r[2] >= z: break
    return r[4] * math.sqrt(max(0, 1 - (x / r[3]) ** 2)) + off


def rope(p, pts, r, col, k, seg=5):
    """A twisted cord: a tube with a wavy thickness."""
    return p.tube(pts, [r * (1.12 if i % 2 else .86) for i in range(len(pts))], col, k, seg)


def medal(p, x, z, cols, kind, s=1):
    y = chest(x, z + .02) + .006; yaw = -math.atan2(x, .55) * 1.0; keep = p.M; p.M = keep @ T((x, y, z)) @ R(.10, 0, yaw) @ Matrix.Scale(s, 4)
    p.box(.15, .022, .028, 0, .008, .075, BRASS, METAL, .006)
    for i, c in enumerate(cols): w = .13 / len(cols); p.box(w, .014, .11, -.065 + w * (i + .5), .006, .015, c, CLOTH, 0)
    p.ring(0, .012, -.045, .018, .006, BRASS, METAL, 8, 4, FRONT)
    if kind == "star": p.star(.075, T((0, .012, -.115)), BRASS, METAL, .026, 5, .5); p.bolt(0, .026, -.115, .026, RED, None, WET)
    elif kind == "coin": p.lathe([(.062, 0), (.066, .012), (.056, .022), (.050, .016), (1e-5, .016)], CHROME, METAL, 14, T((0, 0, -.112)) @ FRONT); p.star(.034, T((0, .018, -.112)), BRASS, METAL, .012)
    else: cast(p, [(-.05, .045), (.05, .045), (.05, -.01), (0, -.065), (-.05, -.01)], puff(0, .026, .008), BRASS, METAL, T((0, 0, -.11))); p.bolt(0, .026, -.105, .028, 0x35a0e0, None, WET)
    p.M = keep


def meter():
    p = Kit("s_gr_meter")
    # ---- the uniform
    folds = lambda a, t: 1 + (.022 * math.sin(a * 9 + 1) * max(0, 1 - t * 4.2)) + .010 * math.sin(a * 5 + t * 21) * (1 if .3 < t < .9 else 0)
    loft(p, JACKET, NAVY, CLOTH, 32, 17, folds)
    loft(p, [(0, 0, .675, .60, .58), (0, 0, .69, .652, .632), (0, 0, .725, .648, .628), (0, 0, .74, .61, .59)], BRASS2, CLOTH, 32, 3, lambda a, t: 1 + .022 * math.sin(a * 9 + 1))                # the braid on the hem
    p.lathe([(.62, .70), (1e-5, .74)], 0x14213f, CLOTH, 20)                                                      # dark inside
    # front edge, seams at the back, tails
    f = [(.035, chest(.035, z, .006), z) for z in (.745, .84, .93)]; p.tube(f, .013, NAVY3, CLOTH, 5)
    for x in (-.20, .20): p.tube([(x, -chest(x, z, .001), z) for z in (.76, .86, .96)], .010, NAVY2, CLOTH, 4)
    p.tube([(0, -chest(0, z, .001), z) for z in (.76, .86, .96)], .013, NAVY2, CLOTH, 4)
    p.tube(smooth([(0, -chest(0, z, .001), z) for z in (1.06, 1.3, 1.6, 1.85, 2.04)], 2), .010, NAVY2, CLOTH, 4)
    for q in (-1, 1): p.tube(smooth([(q * x, -chest(x, z, .001), z) for x, z in ((.20, 1.06), (.24, 1.35), (.29, 1.62), (.38, 1.86))], 2), .009, NAVY2, CLOTH, 4); p.bolt(q * .20, -.545, .97, .035, BRASS, R(z=PI))
    # belt, buckle, holster of pens
    loft(p, [(0, 0, .925, .565, .54), (0, 0, .935, .583, .56), (0, 0, 1.065, .588, .565), (0, 0, 1.075, .565, .54)], BLACK, WET, 28, 3)
    for z in (.95, 1.05): loft(p, [(0, 0, z - .005, .586, .563), (0, 0, z, .592, .569), (0, 0, z + .005, .586, .563)], 0x54506a, CLOTH, 24, 2, cap=False)
    frame(p, rrect(.30, .22, .045), rrect(.19, .115, .02), .54, .625, .014, BRASS, METAL, T((0, 0, 1.0))); cast(p, rrect(.20, .12, .02), puff(.54, .585, .01), BRASS2, METAL, T((0, 0, 1.0))); p.box(.035, .03, .15, .05, .615, 1.0, CHROME, METAL, .008)
    for q in (-1, 1): p.box(.05, .03, .165, q * .255, chest(.255, 1.0, .035), 1.0, 0x35323f, CLOTH, .012, R(z=-q * .45))
    # the ticket pad on his hip, a pencil on a string
    p.at(T((.545, .20, .93)) @ R(0, .08, -1.15)); p.box(.24, .10, .30, 0, .05, -.02, 0x5a3a26, CLOTH, .03); p.box(.25, .05, .13, 0, .088, .08, 0x6d4830, CLOTH, .02); p.bolt(0, .112, .045, .02, BRASS); p.box(.18, .05, .10, 0, .05, .15, 0xf3efe2, MATTE, .004); p.box(.182, .052, .03, 0, .05, .175, RED, MATTE, .004); p.cyl(.09, .06, .06, .016, .20, 0xf0b429, PLASTIC, 6); p.at()
    # the great watch's bracket: the dial sits on it
    p.lathe([(.36, .44), (.37, .56), (.415, .575), (.42, .62), (.38, .63), (1e-5, .63)], BRASS2, METAL, 28, T((0, 0, 1.62)) @ FRONT)
    p.cyl(0, .60, 2.045, .035, .06, BRASS, METAL, 10, None, R(-.25), .008); p.ring(0, .59, 2.12, .035, .010, BRASS, METAL, 12, 5, R(PI / 2 - .3))
    # buttons in two rows round it
    for q in (-1, 1):
        for x, z in ((.30, 1.19), (.47, 1.34), (.515, 1.56)):
            y = chest(x, z); p.at(T((q * x, y, z)) @ R(z=-q * math.atan2(x / .35, y / .31))); p.lathe([(.056, -.005), (.058, .010), (.045, .024), (1e-5, .030)], BRASS, METAL, 10, FRONT); p.at()
    # medals on ribbons
    medal(p, .27, 1.985, (RED, 0xf4efe2, RED), "star", 1.3); medal(p, .455, 1.86, (0x35a0e0, 0xf4efe2, 0x35a0e0), "coin", 1.2); medal(p, -.36, 1.94, (0x3f9e5a, BRASS, 0x3f9e5a), "shield", 1.35)
    # the collar: stands up, open in front, red tabs
    for r0, r1, z0, z1, c in ((.245, .275, 2.13, 2.32, NAVY3), (.215, .245, 2.13, 2.31, NAVY2)):
        p.cloth(16, 2, lambda u, v: (math.sin(.35 + u * (TAU - .7)) * (r0 + (r1 - r0) * v), math.cos(.35 + u * (TAU - .7)) * (r0 + (r1 - r0) * v) * .98, z0 + (z1 - z0) * v - .03 * v * math.cos(.35 + u * (TAU - .7))), c, CLOTH, .022)
    rope(p, [(math.sin(.36 + i / 20 * (TAU - .72)) * .287, math.cos(.36 + i / 20 * (TAU - .72)) * .283, 2.32 - .03 * math.cos(.36 + i / 20 * (TAU - .72))) for i in range(21)], .013, BRASS, CLOTH, 4)
    for q in (-1, 1): p.at(T((q * .185, .215, 2.205)) @ R(.05, 0, -q * .72)); cast(p, rrect(.12, .10, .015), puff(0, .018, .005), RED, CLOTH); p.star(.032, T((0, .022, 0)), BRASS, METAL, .01); p.at()
    # epaulettes with a fringe
    for q in (-1, 1):
        k = T((q * .545, 0, 2.115)) @ Matrix.Rotation(q * .27, 4, "Y"); n = 15
        p.at(k); loft(p, [(0, 0, -.025, .20, .17), (0, 0, .0, .245, .205), (0, 0, .03, .245, .205), (0, 0, .055, .20, .165), (0, 0, .066, .08, .07)], BRASS, CLOTH, 18, 4)
        rope(p, [(math.cos(i / 20 * TAU) * .245, math.sin(i / 20 * TAU) * .205, .02) for i in range(21)], .023, BRASS2, CLOTH, 4)
        p.box(.24, .11, .02, -q * .20, 0, .055, NAVY3, CLOTH, .008); p.bolt(-q * .25, 0, .068, .026, BRASS, R(PI / 2)); p.star(.065, T((q * .03, 0, .072)) @ R(PI / 2), RED, CLOTH, .02)
        for i in range(n):
            a = (i / (n - 1) - .5) * 3.5 + (0 if q > 0 else PI); x, y = math.cos(a) * .238, math.sin(a) * .20
            p.tube([(x, y, .0), (x * 1.04, y * 1.04, -.07), (x * 1.05, y * 1.05, -.135 - .012 * (i % 2))], [.019, .022, .027], (BRASS, 0xffd35a)[i % 2], CLOTH, 5)
        p.at()
    # an aiguillette: gold cord from one shoulder to the watch
    for d in (0, .05): rope(p, smooth([(-.44, .24, 2.10), (-.42 - d * .6, .42, 1.92 - d), (-.33 - d, .50 + d * .3, 1.86 - d * 1.6), (-.20, .56, 1.98 - d * .6), (-.05, .60, 2.06)], 3), .015, 0xffd35a, CLOTH, 4)
    # ---- the neck pipe
    p.lathe([(.19, 2.12), (.20, 2.20), (.155, 2.22), (.15, 2.34), (.20, 2.36), (.215, 2.40), (.20, 2.44)], IRON2, METAL, 18)
    for i in range(6): a = i / 6 * TAU + .3; p.at(R(z=a)); p.bolt(0, .195, 2.40, .024, CHROME); p.at()
    # ---- the head: a cast housing
    out = arch(.575, 2.425, 3.25, .13, 18); y0, y1 = -.31, .31
    cast(p, out, [(y0, .10), (y0 + .02, .05), (y0 + .05, .018), (y0 + .10, 0), (y1 - .10, 0), (y1 - .05, .018), (y1 - .02, .05), (y1, .10)], IRON, PLASTIC, None, .6)
    for y in (0,): cast(p, arch(.593, 2.407, 3.25, .14, 18), [(y - .035, .02), (y - .022, 0), (y + .022, 0), (y + .035, .02)], IRON2, PLASTIC)          # the seam between its two halves
    # the window: a brass-rimmed glass with a pale card behind it, where his eyes are
    win, rim = arch(.40, 2.86, 3.22, .09, 14), arch(.475, 2.79, 3.22, .13, 14)
    cast(p, win, [(.27, 0), (.330, 0)], 0xf6fbe8, WET); frame(p, rim, win, .28, .372, .022, CHROME, PLASTIC)
    for i in range(9): a = .35 + i / 8 * (PI - .7); p.tube([(math.cos(a) * .375, .332, 3.22 + math.sin(a) * .375), (math.cos(a) * .325, .332, 3.22 + math.sin(a) * .325)], .008 if i % 2 else .013, 0x3a4a58, MATTE, 4)
    for q in (-1, 1): p.bolt(q * .438, .373, 2.84, .022, IRON2); p.bolt(q * .438, .373, 3.22, .022, IRON2)
    # the face
    for q in (-1, 1): eye(p, q * .195, .345, 3.085, .172, q, tone(IRON, .92), .42, .34, (-q * .12, -.10), 0x3f8fd0, .62); brow(p, q * .215, .50, 3.325, q, .38, .36, 0x5a3f28, 0x6b4e33)
    p.ring(.195, .485, 3.075, .205, .019, BRASS, METAL, 24, 5, R(PI / 2)); p.bolt(.40, .485, 3.075, .022, BRASS)                              # a monocle on a chain
    p.tube(smooth([(.405, .47, 3.05), (.50, .40, 2.80), (.56, .28, 2.50), (.47, .30, 2.24), (.36, .36, 2.06)], 3), [.009, .014] * 6 + [.009], BRASS, METAL, 4)
    # his nose is the knob you turn
    p.lathe([(.10, .30), (.105, .40), (.085, .42), (.07, .47)], IRON2, METAL, 16, T((0, 0, 2.915)) @ FRONT); p.lathe([(.075, .43), (.108, .46), (.118, .53), (.095, .60), (.05, .625), (1e-5, .63)], 0xe4564a, WET, 18, T((0, 0, 2.915)) @ FRONT, None, 2)
    p.at(T((0, .612, 2.915)) @ Matrix.Rotation(.35, 4, "Y")); p.box(.042, .06, .185, 0, .0, 0, 0xf4efe2, WET, .015); p.at()
    tash(p, .40, 2.755, 1.12, 0x6b4426, 0x845731, 1.15)
    # the mouth is the coin slot, a coin still in it
    cast(p, rrect(.56, .155, .05), puff(.29, .345, .014), CHROME, PLASTIC, T((0, 0, 2.545))); cast(p, rrect(.38, .062, .028), [(.33, 0), (.348, .004)], 0x1a1420, MATTE, T((0, 0, 2.545)))
    for q in (-1, 1): p.bolt(q * .235, .343, 2.545, .02, IRON2)
    p.lathe([(.10, -.016), (.106, -.01), (.106, .01), (.10, .016), (1e-5, .016)], BRASS, METAL, 18, T((.07, .36, 2.545)) @ R(.12)); p.lathe([(.10, .0), (1e-5, -.016)], BRASS2, METAL, 18, T((.07, .36, 2.545)) @ R(.12) @ R(PI))
    # sides: hinge pins, plates; the back: the money door
    for q in (-1, 1):
        p.at(T((q * .572, 0, 2.86)) @ R(z=-q * PI / 2)); p.lathe([(.15, -.01), (.155, .02), (.13, .038), (.115, .028), (1e-5, .028)], IRON2, PLASTIC, 16, T((0, 0, .12)) @ FRONT)
        for i in range(5): p.box(.15 - abs(i - 2) * .02, .012, .016, 0, .032, .06 + i * .032, 0x2c3342, MATTE, 0)
        for x in (-.19, .19): p.bolt(x, .0, -.30, .026, CHROME); p.bolt(x, .0, .30, .026, CHROME)
        p.at()
    p.at(R(z=PI)); cast(p, arch(.40, 2.56, 3.14, .07, 12), puff(.29, .345, .02), IRON2, PLASTIC); cast(p, arch(.345, 2.615, 3.14, .05, 12), puff(.33, .362, .012), tone(IRON, 1.06), PLASTIC)
    p.lathe([(.075, .35), (.08, .385), (.06, .395), (1e-5, .395)], BRASS, METAL, 16, T((0, 0, 3.02)) @ FRONT); p.box(.016, .01, .06, 0, .396, 3.015, 0x1a1420, MATTE, 0); p.ball(0, .394, 3.035, .016, .006, .016, 0x1a1420, MATTE, 7, 4)
    for z in (2.72, 3.12): p.cyl(-.395, .345, z - .05, .028, .10, CHROME, METAL, 10, None, None, .008)
    cast(p, rrect(.42, .13, .02), puff(.355, .372, .006), 0xf3efe2, PLASTIC, T((0, 0, 2.77)) @ Matrix.Rotation(.06, 4, "Y")); p.text("NO CHANGE", .058, T((0, .374, 2.77)) @ Matrix.Rotation(.06, 4, "Y"), REDD, PLASTIC, .003)
    p.at()
    # ---- the cap: crown, band, braid, badge, a shiny peak
    hat = T((0, .0, 3.60)) @ R(-.07); p.at(hat)
    loft(p, [(0, 0, .0, .55, .50), (0, 0, .015, .592, .545), (0, 0, .27, .602, .555), (0, 0, .30, .60, .55)], NAVY2, CLOTH, 28, 3)
    loft(p, [(0, 0, .075, .592, .546), (0, 0, .085, .612, .566), (0, 0, .195, .616, .57), (0, 0, .205, .596, .55)], RED, CLOTH, 28, 3)
    loft(p, [(0, 0, .27, .59, .545), (0, 0, .30, .625, .58), (0, .005, .38, .715, .665), (0, .01, .445, .742, .695), (0, .012, .475, .735, .69), (0, .012, .50, .66, .615), (0, .01, .525, .42, .38), (0, .01, .525, .14, .12)], NAVY, CLOTH, 32, 11, lambda a, t: 1 + .012 * math.sin(a * 7) * (t > .5) * (t < .9) + (.03 * max(0, math.sin(a)) ** 3 if .3 < t < .8 else 0))
    p.tube([(math.cos(i / 32 * TAU) * .742, .012 + math.sin(i / 32 * TAU) * .70 * (1.03 if math.sin(i / 32 * TAU) > .5 else 1), .448) for i in range(33)], .016, RED, CLOTH, 4)
    p.ball(0, .01, .53, .045, .045, .03, NAVY3, CLOTH, 10, 5)
    n = 14
    def peak(u, v):
        a = (u - .5) * 2.5; r0, r1 = .60, .60 + .34 * math.cos(a * 1.02) ** .6 if abs(a) < 1.5 else .6; r = r0 - .03 + (r1 - r0 + .03) * v
        return math.sin(a) * r, math.cos(a) * r * .95 - .02, .055 - .11 * v * math.cos(a) - .10 * (1 - math.cos(a)) * v + .03 * v * (1 - v)
    p.cloth(n, 3, peak, 0x1d1b26, WET, .028); p.tube([peak(i / n, 1.0) for i in range(n + 1)], .019, BRASS2, METAL, 5)
    rope(p, [(math.sin((i / 18 - .5) * 2.7) * .625, math.cos((i / 18 - .5) * 2.7) * .58, .075 - .035 * math.cos((i / 18 - .5) * 2.7)) for i in range(19)], .023, BRASS, CLOTH, 5)
    for q in (-1, 1): p.at(hat @ R(z=-q * 1.36)); p.bolt(0, .605, .06, .035, BRASS)
    p.at(hat @ T((0, .585, .27)) @ R(.14)); cast(p, [(0, .20), (.055, .15), (.15, .155), (.145, .02), (.10, -.07), (0, -.13), (-.10, -.07), (-.145, .02), (-.15, .155), (-.055, .15)], puff(-.02, .045, .016), BRASS, METAL); p.lathe([(.085, .03), (.088, .055), (.07, .062), (1e-5, .062)], 0xf4efe2, WET, 16, T((0, 0, .03)) @ FRONT)
    p.box(.016, .012, .075, 0, .066, .055, RED, WET, 0); p.box(.055, .012, .016, -.02, .066, .025, RED, WET, 0); p.at()
    def coat(c, col, k):                                                    # paint worn off the iron's edges, a paler belly, dust on the hem
        if k == PLASTIC and 2.42 < c.z < 3.7 and col[2] > col[0]: return 1 + .10 * math.sin(c.x * 9 + c.z * 5) * math.sin(c.z * 11 - c.y * 7) + (.10 if c.z > 3.2 else 0)
        if k == CLOTH and c.z < 2.2 and col[2] > col[0] * 1.6: return 1 + .10 * math.sin(c.z * 4 - 2) + .05 * math.sin(c.x * 11 + c.z * 7)
    p.paint = coat; return p


def dial():
    p = Kit("s_gr_dial")
    p.lathe([(.415, -.035), (.432, -.01), (.432, .05), (.42, .078), (.395, .088), (.372, .08), (.360, .055)], BRASS, METAL, 32, FRONT)
    p.lathe([(.362, .052), (.355, .06), (1e-5, .064)], 0xfbf7ea, WET, 36, FRONT, None, 2)
    for a0, a1, c in ((.06, .47, 0x52b45a), (.48, .73, 0xf4b52c), (.74, .94, 0xe0402f)):            # how much time is left: green, amber, red
        n = max(3, round((a1 - a0) * 28)); p.grid(n, 1, lambda u, v: (math.sin((a0 + (a1 - a0) * u) * TAU) * (.345 - v * .055), .068, math.cos((a0 + (a1 - a0) * u) * TAU) * (.345 - v * .055)), c, WET)
        me = p.parts[-1][0].data; me.flip_normals() if me.polygons[0].normal.y < 0 else None
    for i in range(12): a = i / 12 * TAU; big = i % 3 == 0; p.box(.026 if big else .014, .014, .085 if big else .05, math.sin(a) * (.255 if big else .268), .070, math.cos(a) * (.255 if big else .268), 0x23222e, WET, 0, Matrix.Rotation(a, 4, "Y"))
    tash(p, .066, -.135, .26, 0x5a3f28, 0x745334, 1.2, True)                                               # his own face on his own watch
    for i in range(24): a = (i + .5) / 24 * TAU; p.at(Matrix.Rotation(a, 4, "Y")); p.box(.045, .06, .016, 0, .018, .433, BRASS2, METAL, 0)
    p.at(); return p


def dialhand():
    p = Kit("s_gr_dialhand")
    cast(p, [(-.022, -.07), (.022, -.07), (.020, .10), (.050, .15), (0, .285), (-.050, .15), (-.020, .10)], [(-.014, .004), (-.008, 0), (.006, 0), (.014, .005)], RED, WET)
    p.lathe([(.05, -.02), (.055, .012), (.04, .028), (1e-5, .034)], BRASS, METAL, 14, FRONT); return p


def mleg():
    p = Kit("s_gr_mleg")                       # riding breeches and tall boots
    loft(p, [(0, 0, .13, .06, .07), (0, 0, .09, .15, .16), (0, 0, 0, .195, .195), (0, 0, -.13, .205, .19), (0, .01, -.26, .175, .17), (0, .015, -.36, .125, .135), (0, .015, -.42, .118, .125)], NAVY, CLOTH, 16, 9, lambda a, t: 1 + .03 * math.sin(a * 4 + t * 14) * (t > .45))
    for q in (-1, 1): p.tube(smooth([(q * .195, 0, .03), (q * .208, 0, -.12), (q * .180, .01, -.26), (q * .130, .015, -.37)], 2), .017, RED, CLOTH, 5)
    loft(p, [(0, .015, -.345, .13, .14), (0, .015, -.35, .152, .165), (0, .015, -.385, .152, .165), (0, .012, -.41, .135, .145), (0, .0, -.52, .128, .135), (0, -.005, -.61, .125, .14), (0, .0, -.70, .13, .16)], BLACK, WET, 16, 9, lambda a, t: 1 + .035 * math.sin(a * 2 + 1) * math.sin(t * 25) * (.55 < t < .95))
    foot(p, -.745, .44, .148, .17, -.14, BLACK, WET, 14, 8)
    sole = [(.10, -.155), (.135, -.08), (.125, .03), (.155, .14), (.15, .24), (.10, .305), (0, .325)]; sole = sole + [(-x, y) for x, y in sole[-2::-1]]
    cast(p, sole, [(0, .004), (.004, 0), (.03, 0), (.036, .006)], 0x4b4048, MATTE, T((0, 0, -.775)) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    p.tube([(-.13, .10, -.70), (-.08, .115, -.615), (0, .12, -.59), (.08, .115, -.615), (.13, .10, -.70)], .016, 0x3a3848, WET, 5); p.box(.06, .03, .05, 0, .135, -.59, BRASS, METAL, .01)
    return p


def marm():
    p = Kit("s_gr_marm")
    loft(p, [(0, 0, .15, .05, .06), (0, 0, .11, .13, .13), (0, 0, .0, .172, .172), (0, 0, -.14, .150, .150), (0, 0, -.34, .125, .128), (0, 0, -.44, .130, .132), (0, 0, -.60, .118, .122), (0, 0, -.68, .125, .128)], NAVY, CLOTH, 14, 14, lambda a, t: 1 + .045 * math.sin(a * 2 + t * 30) * math.exp(-((t - .62) * 7) ** 2) + .02 * math.sin(a * 3 + t * 16))
    loft(p, [(0, 0, -.62, .125, .128), (0, 0, -.63, .152, .155), (0, 0, -.765, .160, .163), (0, 0, -.78, .13, .13)], RED, CLOTH, 16, 3)          # the turned-back cuff
    for z in (-.645, -.75): p.ring(0, 0, z, .161, .013, BRASS, CLOTH, 16, 4)
    for i, z in enumerate((-.50, -.55)):                                        # sergeant's braid on the sleeve, both sides
        for q in (-1, 1): p.tube([(q * .105, -.085, z + .05), (q * .135, 0, z), (q * .105, .085, z + .05)], .011, BRASS, CLOTH, 4)
    for z in (-.67, -.72): p.bolt(0, -.16, z, .018, BRASS, R(z=PI))
    loft(p, [(0, 0, -.755, .10, .105), (0, 0, -.80, .118, .128), (0, 0, -.825, .10, .112)], 0xe9e5da, CLOTH, 14, 2); hand(p, -.93, .32, 0xf1eee4, CLOTH); return p


# ------------------------------------------------------------------ the Loo Tenant
def loo():
    p = Kit("s_gr_loo"); IN = 0x1b4a72
    # floor on a skid, posts, three walls with ribs
    p.box(1.76, 1.72, .12, 0, 0, .70, 0x2b3f55, PLASTIC, .03); p.box(1.52, 1.50, .02, 0, 0, .768, 0x7a8694, PLASTIC, 0)
    for q in (-1, 1): p.box(.20, 1.74, .10, q * .52, 0, .655, 0x3d4a5c, PLASTIC, .03)
    for x in (-1, 1):
        for y in (-1, 1): p.cyl(x * .80, y * .77, .72, .095, 2.55, BLUE2, PLASTIC, 10, None, None, .02)
    def wall(m, w, ribs=True):
        p.at(m); p.box(w, .06, 2.50, 0, -.03, 1.97, BLUE, PLASTIC, .01); p.box(w - .1, .015, 2.42, 0, -.066, 1.97, IN, PLASTIC, 0)
        for z, h in ((1.36, .98), (2.52, .98)): frame(p, rrect(w - .10, h, .09, 0, z, 2), rrect(w - .24, h - .14, .06, 0, z, 2), -.005, .05, .018, BLUE3, PLASTIC)
        if ribs:
            for i in range(5): cast(p, rrect(.10, .72, .045, (i - 2) * (w - .36) / 4, 1.36, 2), puff(-.005, .035, .014), BLUE3, PLASTIC)
        p.box(w - .1, .05, .08, 0, .012, 1.94, BLUE2, PLASTIC, .02)
    wall(T((0, -.80, 0)) @ R(z=PI), 1.56)
    for i in range(5): cast(p, rrect(.10, .72, .045, (i - 2) * .30, 2.52, 2), puff(-.005, .035, .014), BLUE3, PLASTIC)
    for q in (-1, 1):
        wall(T((q * .845, 0, 0)) @ R(z=-q * PI / 2), 1.50, False)
        for i in range(4): p.box(.82, .035, .05, 0, .008, 2.90 - i * .085, BLUE2, PLASTIC, .014, R(.5))                      # vents
        # the hole his arm comes out of, with a rubber lip
        p.lathe([(.27, 0), (.275, .03), (.25, .055), (.215, .05), (.20, .01), (1e-5, .005)], 0x26313f, PLASTIC, 16, T((0, 0, 2.2)) @ FRONT)
        for i in range(6): a = i / 6 * TAU; p.bolt(math.cos(a) * .24, .05, 2.2 + math.sin(a) * .24, .018, CHROME)
    # stickers, a bandage over a dent, a bit of rust and mud
    p.at(T((.848, 0, 0)) @ R(z=-PI / 2)); cast(p, rrect(.46, .30, .05), puff(-.01, .022, .01), 0xffd23f, PLASTIC, T((.30, 0, 1.42)) @ Matrix.Rotation(-.18, 4, "Y")); p.text("PHEW", .15, T((.30, .024, 1.42)) @ Matrix.Rotation(-.18, 4, "Y"), 0x23222e, PLASTIC, .004)
    for a in (.75, -.75): cast(p, rrect(.40, .12, .055), puff(-.01, .014 if a > 0 else .022, .008), 0xf3d3ae, CLOTH, T((-.32, 0, 1.36)) @ Matrix.Rotation(a, 4, "Y"))
    p.at(T((-.848, 0, 0)) @ R(z=PI / 2)); heart = [(math.sin(t) ** 3 * .16, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * .0100) for t in [i / 18 * TAU for i in range(18)]]
    cast(p, heart, puff(-.01, .030, .012), 0xf0567c, PLASTIC, T((-.32, 0, 1.40)) @ Matrix.Rotation(.2, 4, "Y")); p.lathe([(.20, .0), (.20, .012), (.18, .020), (1e-5, .020)], 0xd8efe0, PLASTIC, 18, T((.32, 0, 1.40)) @ FRONT)
    for x, z, a, b, c in ((.32, 1.33, .12, .042, 0x8a5a34), (.313, 1.395, .088, .038, 0x9a683e), (.325, 1.452, .046, .036, 0x8a5a34)): p.lathe([(1, 0), (.7, .7), (1e-5, 1)], c, PLASTIC, 10, T((x, .018, z)) @ FRONT @ Matrix.Diagonal((a, b, .02, 1)), None, 2)
    for q in (-1, 1): p.bolt(.32 + q * .035, .034, 1.40, .014, 0x17141f, None, WET)
    # the door frame
    p.at()
    for q in (-1, 1): p.box(.10, .12, 2.52, q * .835, .765, 1.98, BLUE2, PLASTIC, .025)
    p.box(1.72, .12, .10, 0, .765, 3.18, BLUE2, PLASTIC, .025); p.box(1.60, .14, .07, 0, .77, .735, CHROME, METAL, .02)
    # inside: the throne, a cistern, a shelf with a rubber duck, a roll, a bulb
    p.lathe([(.26, .77), (.24, .82), (.20, .95), (.30, 1.10), (.34, 1.18), (.34, 1.20)], 0xe9edf2, WET, 14, T((0, -.40, 0)) @ Matrix.Diagonal((1, .95, 1, 1))); p.lathe([(.35, 1.20), (.37, 1.215), (.35, 1.24), (.20, 1.24), (.19, 1.20)], 0xf7b84a, WET, 16, T((0, -.40, 0)))
    p.box(.62, .16, .50, 0, -.66, 1.50, 0xe9edf2, WET, .04); p.box(.66, .19, .06, 0, -.655, 1.77, 0xd8dee6, WET, .02); p.box(.10, .05, .03, -.20, -.565, 1.62, CHROME, METAL, .01)
    p.box(.30, .16, .04, -.60, -.62, 2.35, 0x8a5a34, WOOD, .01); p.ball(-.60, -.62, 2.42, .09, .07, .055, 0xffd23f, WET, 10, 6); p.ball(-.56, -.62, 2.50, .05, .05, .05, 0xffd23f, WET, 9, 6); p.ball(-.51, -.62, 2.495, .028, .022, .012, 0xf5832a, WET, 7, 4)
    p.at(T((.70, -.35, 1.65)) @ R(PI / 2)); p.lathe([(.03, -.11), (.10, -.11), (.10, .11), (.03, .11)], 0xf6f4ee, CLOTH, 14); p.at(); p.cyl(0, -.1, 3.05, .012, .16, 0x23222e, PLASTIC, 6); p.ball(0, -.1, 3.02, .06, .06, .075, 0xffe9a0, WET, 10, 6)
    # the roof: a white moulded lid with a raised middle, ribs, a vent pipe with a hat
    W, W2 = 0x9aa8b8, 0x8896a8
    p.box(1.60, 1.58, .03, 0, 0, 3.225, 0x9fb2c4, PLASTIC, 0)
    def sq(w, d, z, r): return [(math.copysign(abs(math.cos(a)) ** .22, math.cos(a)) * (w - r), math.copysign(abs(math.sin(a)) ** .22, math.sin(a)) * (d - r), z) for a in [(i + .5) / 32 * TAU for i in range(32)]]
    rings = [sq(.88, .88, 3.20, 0), sq(.965, .965, 3.24, 0), sq(.965, .965, 3.36, 0), sq(.95, .95, 3.40, 0), sq(.90, .90, 3.425, 0), sq(.80, .80, 3.44, 0), sq(.75, .75, 3.56, 0), sq(.72, .72, 3.60, 0), sq(.64, .64, 3.62, 0), sq(.35, .35, 3.645, 0)]
    skin(p, 32, len(rings) - 1, lambda a, t: rings[round(t * (len(rings) - 1))][round(a / TAU * 32) % 32], W, PLASTIC, .9)
    for x in (-.45, -.15, .15): cast(p, rrect(.12, 1.10, .055), puff(0, .035, .015), W2, PLASTIC, T((x, 0, 3.615)) @ R(PI / 2))
    for i in range(3):
        for q in (-1, 1): p.box(.40, .02, .035, (i - 1) * .5, q * .968, 3.30, W2, PLASTIC, .008)
    p.at(T((.60, -.50, 0))); p.lathe([(.14, 3.55), (.135, 3.62), (.09, 3.645), (.085, 3.66)], 0x4a5466, PLASTIC, 14); p.lathe([(.082, 3.60), (.080, 4.04)], 0x8d98aa, PLASTIC, 14); p.lathe([(.10, 3.86), (.10, 3.90)], 0x6b768a, METAL, 14)
    for i in range(3): p.at(T((.60, -.50, 0)) @ R(z=i * 2.1)); p.box(.02, .012, .10, .075, 0, 4.06, 0x6b768a, METAL, 0)
    p.at(T((.60, -.50, 4.085)) @ R(.12, .10)); p.lathe([(.05, -.01), (.16, -.01), (.165, .005), (.095, .045), (1e-5, .065)], 0x6b768a, METAL, 14, None, None, 1.2); p.at()
    def dirt(c, col, k):
        if k != PLASTIC: return None
        n = math.sin(c.x * 5.3 + c.y * 4.1) * .16 + math.sin(c.x * 13 - c.y * 11) * .08
        if c.z < 1.0 + n: q = .62; return Vector((col[0] * .5 + .20, col[1] * .55 + .10, col[2] * .55 + .02)) if c.z < .85 + n * .7 else Vector((col[0] * .8 + .06, col[1] * .85 + .02, col[2] * .82))
        return 1 + .07 * math.sin(c.z * 6 + c.x * 3) + (.08 if c.z > 2.8 else 0)
    p.paint = dirt; return p


def loodoor():
    """The leaf hangs at x = 0 and goes to x = 1.56; its middle is at z = 0. Through the slot you see his own eyes."""
    p = Kit("s_gr_loodoor"); C, L, D = 0x55aeea, 0x8fd0f7, 0x2a6fa6; X = .78
    hx, hz, hw, hh = X, .40, .98, .52
    # one leaf with a hole for the slot
    for m, y in ((None, .04), (T((2 * X, 0, 0)) @ R(z=PI), .04)): frame(p, rrect(1.56, 2.5, .03, X), rrect(hw, hh, .05, hx, hz), 0, y, .008, C, PLASTIC, m)
    fr = lambda w, h, r, x, z, y1, c, t=.07, m=PLASTIC: frame(p, rrect(w, h, r, x, z, 2), rrect(w - 2 * t, h - 2 * t, max(.01, r - t * .5), x, z, 2), -.045, y1, .016, c, m)
    fr(1.52, 2.46, .10, X, 0, .066, D, .06); fr(hw + .16, hh + .16, .10, hx, hz, .10, 0xf3f3ee, .08)
    frame(p, rrect(hw + .16, hh + .16, .10, hx, hz), rrect(hw, hh, .06, hx, hz), .03, .075, .01, D, PLASTIC, T((2 * hx, 0, 0)) @ R(z=PI))
    for x0, x1, z0, z1, nx, nz in ((.08, 1.48, hz + hh / 2 + .02, 1.18, 7, 3), (.08, 1.48, -1.18, hz - hh / 2 - .02, 7, 7), (.08, hx - hw / 2 - .02, hz - hh / 2 - .02, hz + hh / 2 + .02, 1, 3), (hx + hw / 2 + .02, 1.48, hz - hh / 2 - .02, hz + hh / 2 + .02, 1, 3)):
        p.grid(nx, nz, lambda u, v: (x1 + (x0 - x1) * u, .047, z0 + (z1 - z0) * v), C, PLASTIC)                      # enough points for a soft shade
    # the flap of the slot, pushed up, on its two hinges
    p.at(T((hx, .10, hz + hh / 2 + .05)) @ R(-.95)); cast(p, rrect(hw + .04, .22, .04, 0, -.11), soft(-.014, .02, .012), 0xf3f3ee, PLASTIC); p.at()
    for q in (-1, 1): p.at(T((hx + q * .36, .10, hz + hh / 2 + .05)) @ R(0, PI / 2)); p.cyl(0, 0, -.05, .024, .10, CHROME, METAL, 8); p.at()
    # vents above
    for i in range(3): p.box(.86, .05, .055, X, .045, 1.12 - i * .085, D, PLASTIC, .016, R(.45))
    # below: a raised panel, a plate with a word, the round yellow sign
    cast(p, rrect(1.24, .52, .07), puff(.03, .075, .02), L, PLASTIC, T((X, 0, -.82))); cast(p, rrect(1.10, .38, .05), puff(.07, .082, .008), D, PLASTIC, T((X, 0, -.82)))
    for x in (-.31, .06): p.ring(X + x, .085, -.82, .115, .034, 0xf7fbff, PLASTIC, 16, 4, R(PI / 2), 1, 1)                # L O O, seen from the front (x runs to the left)
    p.box(.066, .035, .30, X + .44, .092, -.82, 0xf7fbff, PLASTIC, .012); p.box(.20, .035, .066, X + .373, .092, -.937, 0xf7fbff, PLASTIC, .012)
    p.lathe([(.215, .03), (.225, .06), (.205, .085), (.18, .082), (.175, .072), (1e-5, .072)], 0xffc21f, PLASTIC, 20, T((X, 0, -.29)) @ FRONT); p.at(T((X, .078, -.29)))
    p.ball(0, 0, .095, .038, .014, .038, 0x23222e, PLASTIC, 10, 5)                                       # a little man who cannot wait: knees together
    p.tube(smooth([(-.045, 0, .04), (0, 0, .045), (.045, 0, .04)], 1), .02, 0x23222e, PLASTIC, 5); p.tube([(0, 0, .04), (0, 0, -.03)], [.036, .03], 0x23222e, PLASTIC, 6)
    for q in (-1, 1): p.tube([(q * .02, 0, -.03), (-q * .004, 0, -.085), (q * .045, 0, -.13)], .016, 0x23222e, PLASTIC, 5); p.tube([(q * .05, 0, .04), (q * .075, 0, .0), (q * .012, 0, -.035)], .013, 0x23222e, PLASTIC, 5)
    p.at()
    # the latch: a chrome plate, a red "busy" window, a bent handle
    cast(p, rrect(.17, .46, .05, 0, 0, 2), puff(.03, .085, .012), CHROME, METAL, T((1.405, 0, .0))); cast(p, rrect(.125, .09, .02, 0, 0, 1), puff(.08, .094, .005), RED, WET, T((1.405, 0, .15))); p.text("BUSY", .042, T((1.405, .096, .15)), 0xffffff, WET, .002)
    p.lathe([(.05, .08), (.052, .13), (.04, .145), (1e-5, .145)], IRON2, METAL, 14, T((1.405, 0, -.04)) @ FRONT); p.tube(smooth([(1.405, .135, -.04), (1.33, .15, -.045), (1.24, .15, -.07)], 2), [.026, .028, .028, .028, .024], RED, WET, 8); p.bolt(1.405, .084, -.17, .016, IRON2)
    # hinges, a dent with a cross of tape, a scratch
    for z in (-.95, 0, .95): p.cyl(.0, .05, z - .09, .038, .18, IRON2, METAL, 8); p.box(.14, .02, .13, .09, .072, z, IRON, METAL, .006)
    for q in (.8, -.6): cast(p, rrect(.26, .06, .01, 0, 0, 1), puff(.03, .054 + .004 * (q > 0), .004), 0xc9ced6, CLOTH, T((.30, 0, -.26)) @ Matrix.Rotation(q, 4, "Y"))
    # its back: ribs, a hook with nothing on it
    p.at(T((2 * X, 0, 0)) @ R(z=PI)); 
    for i in range(3): cast(p, rrect(.10, .80, .045, .40 + i * .38, -.65, 1), puff(.03, .062, .012), D, PLASTIC)
    p.tube(smooth([(X, .04, .98), (X, .10, .97), (X, .12, 1.02)], 2), .014, CHROME, METAL, 6); p.at()
    def dirt(c, col, k):
        if k == PLASTIC and c.z < -1.0 + .10 * math.sin(c.x * 9): return Vector((col[0] * .8 + .07, col[1] * .8 + .03, col[2] * .75))
        return 1 + .05 * math.sin(c.z * 5 + c.x * 4)
    p.paint = dirt; return p


def looman():
    """His head is at 0; the bathrobe trails back into the cabin."""
    p = Kit("s_gr_looman"); H, H2 = 0x6b4423, 0x855a32
    # the head: jowls, a neck
    loft(p, [(0, -.03, -.62, .20, .19), (0, -.03, -.45, .17, .17), (0, .0, -.40, .24, .25), (0, .01, -.31, .355, .335), (0, .01, -.16, .41, .375), (0, .0, .04, .385, .375), (0, -.01, .22, .36, .365), (0, -.02, .38, .27, .28), (0, -.02, .43, .10, .10)], SKN, SKIN, 24, 15)
    for q in (-1, 1):
        p.ball(q * .235, .255, -.10, .125, .10, .105, 0xf2ae8c, SKIN, 10, 6)                                              # cheeks
        p.at(T((q * .395, -.03, .02)) @ R(z=q * .35)); p.ball(0, 0, 0, .06, .085, .12, SKN, SKIN, 9, 6); p.ball(q * .022, .022, .0, .042, .055, .075, SKN2, SKIN, 8, 5); p.at()
        eye(p, q * .152, .315, .085, .138, q, SKN, .52, .30, (-q * .14, -.02), 0x5a8f4a, .70, SKIN); brow(p, q * .165, .425, .265, q, .30, .42, H, H2)
    # a big nose, the shouting mouth with one gold tooth
    p.lathe([(1e-5, -.10), (.055, -.085), (.095, -.03), (.10, .02), (.072, .09), (.045, .16), (1e-5, .20)], 0xec9f80, SKIN, 14, T((0, .425, -.035)) @ R(.25), None, 2)
    for q in (-1, 1): p.ball(q * .068, .405, -.065, .048, .05, .042, 0xe8967a, SKIN, 9, 6)
    p.at(T((0, .318, -.262)) @ R(-.22)); cast(p, [(math.cos(a) * .165, math.sin(a) * (.082 if math.sin(a) < 0 else .05)) for a in [i / 18 * TAU for i in range(18)]], [(-.02, 0), (.034, 0), (.042, .012)], 0x4a1420, WET)
    p.tube([(math.cos(i / 18 * TAU) * .165, .034, math.sin(i / 18 * TAU) * (.082 if math.sin(i / 18 * TAU) < 0 else .05)) for i in range(19)], .018, 0xc9695c, SKIN, 6); p.ball(0, .035, -.045, .09, .018, .028, 0xe06a72, WET, 10, 5)
    for i in range(4): p.box(.055, .03, .042, -.09 + i * .06, .04, .026, BRASS if i == 2 else 0xfbf7ea, METAL if i == 2 else WET, .010)
    p.at(); tash(p, .385, -.150, .76, H, H2, .9)
    # the towel turban: wound bands, a twist on top, its end over one ear
    A, B = 0xf4f2ec, 0xe4e4e2
    for i, (z, r, tk, tilt, c) in enumerate(((.31, .345, .085, .16, A), (.42, .325, .10, -.14, B), (.53, .285, .105, .13, A), (.63, .215, .10, -.16, B))):
        m = R(tilt * .5 - .05, tilt); p.at(T((0, -.02, z)) @ m)
        n, s = 24, 6; vs = [(math.cos(u) * (r + math.cos(v) * tk * (1 + .07 * math.sin(u * 5 + i))), math.sin(u) * (r + math.cos(v) * tk), math.sin(v) * tk * .92 + .012 * math.sin(u * 3 + i * 2)) for u in [x / n * TAU for x in range(n)] for v in [y / s * TAU for y in range(s)]]
        fs = [(x * s + y, ((x + 1) % n) * s + y, ((x + 1) % n) * s + (y + 1) % s, x * s + (y + 1) % s) for x in range(n) for y in range(s)]; me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); me.update(); p.obj(me, c, CLOTH, True)
        for d in (-.018, .018): p.tube([(math.cos(u) * (r + tk * 1.0 * (1 + .07 * math.sin(u * 5 + i))), math.sin(u) * (r + tk * 1.0), d * 1.6 + .012 * math.sin(u * 3 + i * 2)) for u in [x / n * TAU for x in range(n + 1)]], .012, 0x59a9dc, CLOTH, 3) if i in (0, 2) else None
    p.at(); p.ball(0, -.02, .68, .22, .22, .12, A, CLOTH, 14, 7)
    p.tube(smooth([(0, -.02, .69), (.02, -.02, .79), (.08, -.015, .845), (.16, .0, .845), (.21, .01, .78), (.20, .015, .72)], 2), [.18, .155, .13, .115, .10, .09, .082, .075, .065, .05, .02], B, CLOTH, 11)
    p.tube(smooth([(.30, -.05, .55), (.43, .02, .42), (.47, .05, .22), (.46, .06, .02)], 3), [.07, .075, .08, .08, .078, .075, .075, .08, .085, .05], A, CLOTH, 8)
    p.tube(smooth([(-.16, .29, .27), (-.10, .355, .21), (-.055, .35, .255), (-.08, .335, .29)], 2), [.02, .022, .02, .017, .013, .009, .004], H, HAIR, 6)       # one wet curl
    # the bathrobe: from the shoulders back and down into the dark
    robe = [(0, -.10, -.40, .20, .18), (0, -.08, -.47, .36, .27), (0, -.07, -.60, .47, .33), (0, -.09, -.78, .465, .34), (0, -.14, -.96, .43, .32), (0, -.20, -1.06, .42, .31), (0, -.27, -1.18, .46, .32), (0, -.38, -1.33, .42, .24), (0, -.46, -1.42, .34, .16)]
    fold = lambda a, t: 1 + .045 * math.sin(a * 8 + 1.5) * max(0, t - .55) * 2 + .018 * math.sin(a * 5 + t * 17)
    loft(p, robe, PINK, CLOTH, 28, 14, fold)
    def front(x, z, off=0):
        for i in range(120):
            r = curve(robe, i / 119)
            if r[2] <= z: break
        return r[1] + r[4] * math.sqrt(max(0, 1 - (x / r[3]) ** 2)) + off
    # chest in the V, hairs, lapels like a shawl, belt with a bow
    p.ball(0, .075, -.56, .16, .14, .17, SKN, SKIN, 14, 8)
    for i in range(7): x = (i - 3) * .028; p.tube([(x, front(x, -.62, .0) - .02, -.60 + (i % 2) * .05), (x * 1.3, front(x, -.62) + .022, -.64 + (i % 2) * .05), (x * 1.6 + .01, front(x, -.62) + .018, -.67 + (i % 2) * .05)], [.007, .006, .002], H, HAIR, 4)
    for q in (-1, 1):
        L = smooth([(q * .13, -.22, -.40), (q * .24, .03, -.41), (q * .22, .225, -.52), (q * .13, front(.13, -.72, .036), -.72), (q * .02, front(.02, -.92, .036), -.93)], 3)
        p.tube(L, [.055, .06, .065, .07, .072, .072, .07, .068, .066, .062, .058, .052, .04], PINK3, CLOTH, 7)
    loft(p, [(0, -.19, -.985, .425, .315), (0, -.19, -.995, .455, .345), (0, -.205, -1.075, .455, .345), (0, -.205, -1.085, .43, .315)], PINK2, CLOTH, 24, 3)
    y = .165
    for q in (-1, 1): p.tube(smooth([(0, y, -1.03), (q * .10, y + .05, -.97), (q * .16, y + .04, -1.02), (q * .09, y + .03, -1.06), (0, y + .01, -1.035)], 2), [.02, .03, .034, .036, .034, .032, .028, .024, .02], PINK2, CLOTH, 6); p.tube(smooth([(0, y + .01, -1.04), (q * .07, y + .03, -1.14), (q * .09, y - .02, -1.28)], 2), [.022, .028, .03, .032, .036], PINK2, CLOTH, 6)
    p.ball(0, y + .025, -1.03, .042, .035, .042, PINK2, CLOTH, 9, 6)
    # a pocket with a magazine
    p.at(T((.285, front(.285, -.82, .0) + .01, -.82)) @ R(.1, 0, -.62)); cast(p, rrect(.24, .20, .03), puff(-.03, .03, .012), PINK2, CLOTH); p.box(.25, .04, .035, 0, .018, .095, PINK3, CLOTH, .010); p.at(T((.285, front(.285, -.82) - .005, -.70)) @ R(-.12, .10, -.62)); p.box(.21, .035, .24, 0, 0, .03, RED, MATTE, .006); p.box(.19, .036, .022, 0, -.001, .147, 0xf4efe2, MATTE, 0); p.box(.12, .008, .03, 0, .020, .10, 0xf4efe2, MATTE, 0); p.ball(0, .018, .045, .035, .008, .035, 0xffd23f, MATTE, 9, 4); p.at()
    # a towel round his neck hides where the sleeves go
    for q in (-1, 1):
        p.cloth(4, 9, lambda u, v: (lambda c: (q * (c[0] + (u - .5) * .20 * (.75 + .25 * v)), c[1] + .016 * math.sin(u * 9 + v * 6), c[2] - abs(u - .5) * .05))(curve([(.12, -.30, -.40), (.25, -.18, -.375), (.33, .03, -.43), (.345, .20, -.55), (.345, .255, -.72), (.34, .235, -.90), (.34, .18, -1.10)], v)), 0xf4f2ec, CLOTH, .03)
        for v in (.86, .92): p.tube([(q * (.34 + (u - .5) * .19), curve([(.255,), (.235,), (.18,)], (v - .667) * 3)[0] + .022 + .016 * math.sin(u * 9 + v * 6), curve([(-.72,), (-.90,), (-1.10,)], (v - .667) * 3)[0] - abs(u - .5) * .05) for u in (0, .25, .5, .75, 1)], .011, 0x59a9dc, CLOTH, 4)
    def look(c, col, k):                                                    # a shadow of a beard, rosy cheeks
        if k == SKIN and c.z < -.10 and c.y > .02 and c.z > -.40 and col[0] > .85: return Vector((col[0] * .90, col[1] * .92, col[2] * .97))
        if k == CLOTH and col[0] > col[1] * 1.3: return 1 + .06 * math.sin(c.x * 23) * math.sin(c.z * 21) + .05 * math.sin(c.z * 9)
    p.paint = look; return p


def looleg():
    """A hairy shin, a sock on a garter, a bunny slipper."""
    p = Kit("s_gr_looleg"); S, S2 = 0x38a5e8, 0x7cc8f5
    loft(p, [(0, 0, .12, .05, .05), (0, 0, .08, .12, .12), (0, 0, 0, .15, .15), (0, .01, -.10, .125, .13), (0, .02, -.17, .118, .13), (0, -.005, -.25, .115, .13), (0, -.01, -.34, .10, .115), (0, 0, -.45, .085, .095)], SKN, SKIN, 13, 8); p.ball(0, .10, -.14, .07, .05, .065, 0xeeb08c, SKIN, 8, 4)
    for i in range(14):
        a, z = i * 2.4, -.05 - (i * .37 % 1) * .20; r = .122; x, y = math.cos(a) * r, math.sin(a) * r * 1.03; p.tube([(x * .97, y * .97, z), (x * 1.16, y * 1.16, z - .03)], [.006, .002], 0x6b4423, HAIR, 3)
    loft(p, [(0, -.005, -.275, .108, .12), (0, -.005, -.28, .132, .147), (0, -.005, -.325, .130, .144), (0, -.005, -.335, .116, .13), (0, 0, -.44, .10, .112), (0, .01, -.52, .105, .125)], 0xf4f1e8, CLOTH, 14, 6, lambda a, t: 1 + .035 * math.sin(t * 30) * (t > .5))
    p.ring(0, -.005, -.303, .134, .011, RED, CLOTH, 14, 4, None, 1, 1.1)
    foot(p, -.575, .56, .165, .20, -.17, S, CLOTH, 14, 8, 1.25)
    loft(p, [(0, -.02, -.455, .105, .12), (0, -.02, -.44, .14, .15), (0, -.02, -.41, .145, .155), (0, -.02, -.39, .11, .12)], S2, CLOTH, 16, 3, lambda a, t: 1 + .06 * math.sin(a * 8))
    cast(p, [(x, y) for x, y in ((.09, -.18), (.14, -.12), (.14, .02), (.17, .16), (.165, .30), (.10, .39), (0, .41), (-.10, .39), (-.165, .30), (-.17, .16), (-.14, .02), (-.14, -.12), (-.09, -.18))], [(0, .004), (.005, 0), (.03, 0)], 0xe9e3d2, MATTE, T((0, 0, -.60)) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    # the bunny
    p.ball(0, .395, -.485, .035, .03, .026, 0xf77f9f, WET, 8, 5)
    for q in (-1, 1):
        p.ball(q * .070, .315, -.425, .030, .026, .038, 0x17141f, WET, 7, 5); p.ball(q * .063, .338, -.41, .010, .007, .012, 0xffffff, WET, 5, 3); p.ball(q * .06, .365, -.515, .062, .045, .045, 0xf4f8fc, CLOTH, 7, 5)
        p.tube(smooth([(q * .055, .20, -.395), (q * .075, .17, -.30), (q * .115, .09, -.225), (q * .16, .03, -.235)], 2), [.03, .042, .05, .052, .05, .04, .012], S, CLOTH, 6); p.tube(smooth([(q * .060, .222, -.36), (q * .080, .195, -.29), (q * .118, .117, -.21)], 2), [.012, .024, .028, .026, .008], 0xffb0cc, CLOTH, 4)
    p.box(.045, .02, .04, 0, .405, -.538, 0xffffff, WET, .008); return p


def looarm(plunger):
    p = Kit("s_gr_looarmp" if plunger else "s_gr_looarm")
    loft(p, [(0, 0, .14, .05, .05), (0, 0, .10, .115, .115), (0, 0, 0, .155, .155), (0, 0, -.14, .145, .145), (0, 0, -.32, .135, .137), (0, 0, -.42, .145, .147), (0, 0, -.55, .15, .15), (0, 0, -.62, .165, .165)], PINK, CLOTH, 14, 14, lambda a, t: 1 + .05 * math.sin(a * 2 + t * 28) * math.exp(-((t - .6) * 5) ** 2) + .02 * math.sin(a * 5 + t * 9))
    loft(p, [(0, 0, -.56, .12, .12), (0, 0, -.565, .178, .178), (0, 0, -.61, .192, .192), (0, 0, -.68, .192, .192), (0, 0, -.705, .175, .175), (0, 0, -.69, .10, .10)], PINK3, CLOTH, 16, 5, lambda a, t: 1 + .02 * math.sin(a * 6 + 1))
    p.ring(0, 0, -.645, .194, .010, PINK2, CLOTH, 16, 3)
    loft(p, [(0, 0, -.62, .085, .09), (0, 0, -.72, .08, .085), (0, 0, -.80, .085, .10)], SKN, SKIN, 12, 2)
    if not plunger: hand(p, -.88, .31, SKN, SKIN); return p
    # a fist round the stick, the plunger at the ready (the rubber cup looks to the front)
    p.ball(0, 0, -.875, .125, .135, .115, SKN, SKIN, 11, 7)
    for i in range(4):
        y = .105 - i * .068; r = (.036, .038, .037, .032)[i]
        p.tube([(math.cos(a) * .088 * (1 if i < 3 else .95), y, -.915 + math.sin(a) * .080) for a in [.9 - j / 6 * 4.9 for j in range(7)]], [r * v for v in (.8, 1.03, 1.05, 1.03, 1.05, 1, .5)], tone(SKN, .95 if i % 2 else 1), SKIN, 6)
    p.tube(smooth([(-.07, .08, -.83), (-.03, .145, -.82), (.05, .15, -.85), (.085, .13, -.89)], 2), [.04, .042, .042, .042, .04, .034, .014], SKN, SKIN, 7)
    p.at(T((0, 0, -.92)) @ FRONT); p.lathe([(1e-5, -.17), (.05, -.165), (.058, -.14), (.045, -.11), (.043, .72), (.05, .82)], 0xc08a4a, WOOD, 12); p.lathe([(.046, .30), (.046, .36)], 0xe8453c, PLASTIC, 12); cup(p, .70, .30, .62, 18); p.at(); return p


def cup(p, z, r, L, seg):
    """The rubber cup along +z from z: neck, bell, folded lip, open in front."""
    c, d = 0xcf3b2e, 0x9a2018
    p.lathe([(.30 * r, z), (.33 * r, z + .10 * L), (.27 * r, z + .20 * L), (.42 * r, z + .26 * L), (.74 * r, z + .38 * L), (.93 * r, z + .56 * L), (.95 * r, z + .74 * L), (.86 * r, z + .82 * L), (.90 * r, z + .86 * L), (1.02 * r, z + .92 * L), (1.02 * r, z + .97 * L), (.92 * r, z + L), (.80 * r, z + .95 * L), (.74 * r, z + .75 * L), (1e-5, z + .50 * L)], c, WET, seg, None, None, 1.4)
    p.lathe([(.30 * r, z - .015), (.37 * r, z + .0), (.37 * r, z + .07 * L), (.31 * r, z + .09 * L)], d, WET, max(8, seg - 6))


# ------------------------------------------------------------------ what flies
def coin():
    p = Kit("s_gr_coin"); m = T((0, 0, .75)) @ R(0, PI / 2)
    p.lathe([(.61, -.055), (.64, -.10), (.70, -.10), (.75, -.06), (.75, .06), (.70, .10), (.64, .10), (.61, .055)], 0xffc21f, METAL, 30, m, None, .7)
    for q in (-1, 1):
        p.at(T((0, 0, .75)) @ R(z=-q * PI / 2)); p.disc(0, .055, 0, .622, 0xf0a81c, PLASTIC, 30, .02)
        # the Major himself: cap, monocle, moustache
        cast(p, [(-.27, .17), (.27, .17), (.36, .33), (.22, .42), (-.22, .42), (-.36, .33)], puff(.06, .125, .03), 0xffd451, PLASTIC); cast(p, [(-.25, .155), (.25, .155), (.32, .09), (0, .045), (-.32, .09)], puff(.06, .14, .02), 0xb87a18, PLASTIC)
        for s in (-1, 1): p.lathe([(.075, .06), (.07, .115), (1e-5, .12)], 0xfff0b0, PLASTIC, 9, T((s * .14, 0, -.02)) @ FRONT); p.tube([(0, .09, -.14), (s * .15, .115, -.17), (s * .30, .10, -.19), (s * .39, .085, -.09)], [.05, .085, .065, .012], 0xffdb66, PLASTIC, 6)
    p.at(); return p


def ticket():
    p = Kit("s_gr_ticket"); f = lambda y: .055 * math.sin(y * 4.2 + .6) + .03 * y        # a paper that flutters
    ys = [-.75 + i * .125 for i in range(13)]; tear = lambda i, n: .02 * (i % 2)
    def sheet(x0, x1, y0, y1, n, d, c, k=MATTE):
        for s in (1, -1):
            o = p.grid(1, n, lambda u, v: (x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, f(y0 + (y1 - y0) * v) + s * d), c, k)
            if s < 0: o.data.flip_normals()
    p.cloth(1, 12, lambda u, v: ((u - .5) * .9, -.75 + 1.5 * v, f(-.75 + 1.5 * v) - .008), 0xfbf8ec, MATTE, .016)
    sheet(-.45, .45, .33, .67, 3, .014, 0xe8453c)
    for y, w in ((.17, .62), (.04, .50), (-.09, .62)): sheet(-w / 2, w / 2, y - .03, y + .03, 1, .013, 0x7d7898)
    sheet(-.12, .34, -.50, -.24, 2, .013, 0xffd23f)
    for i in range(9): x = -.40 + i * .10; p.poly([(x - .05, 0), (x + .05, 0), (x, .055)], .014, T((0, -.75, f(-.75))) @ R(PI / 2 + PI * 0), 0xfbf8ec, MATTE)
    for s in (1, -1):                                                                          # read from above and from below
        m = T((0, .50, f(.50) + s * .020)) @ R(.26 * math.cos(2.7)) @ (R(PI / 2) if s > 0 else R(-PI / 2)); p.at(m); p.text("FINE!", .27, Matrix.Identity(4) if s > 0 else R(0, PI), 0xffffff, MATTE, .003); p.at()
    # a boot print of the Major, a paper clip
    for s in (1, -1): p.at(T((-.24, -.38, f(-.38) + s * .013))); p.ball(0, .05, 0, .075, .10, .006, 0xb8b2c4, MATTE, 8, 4); p.ball(0, -.09, 0, .055, .045, .006, 0xb8b2c4, MATTE, 7, 4); p.at()
    p.tube([(.30, .60, .06), (.30, .80, .055), (.36, .80, .055), (.36, .56, .065)], .014, CHROME, METAL, 4); return p


def clamp():
    p = Kit("s_gr_clamp"); A0, A1 = -.98, 1.0
    prof = [(1.02, .10), (1.10, .05), (1.40, .05), (1.49, .13), (1.49, .44), (1.40, .55), (1.12, .55), (1.02, .48)]                  # radius, height
    for q in (-1, 1):
        n = 5                                                                               # yellow and black by turns
        for i in range(n):
            a0, a1 = A0 + (A1 - A0) * i / n, A0 + (A1 - A0) * (i + 1) / n
            skin(p, len(prof), 2, lambda a, t: (lambda pr, an: (q * math.cos(an) * pr[0], math.sin(an) * pr[0], pr[1]))(prof[round(a / TAU * len(prof)) % len(prof)], a0 + (a1 - a0) * t), 0xffc21f if i % 2 == 0 else 0x2a2734, METAL, .5, i in (0, n - 1))
        for i in range(5): a = -.75 + i * .375; p.at(R(z=(a if q > 0 else PI - a))); p.lathe([(.12, 0), (.095, .05), (1e-5, .27)], CHROME, METAL, 6, T((1.06, 0, .30)) @ R(0, -PI / 2), None, .4)          # teeth
        for a in (-.6, .5): p.at(R(z=(a if q > 0 else PI - a))); p.lathe([(.07, 0), (.06, .035), (1e-5, .05)], CHROME, METAL, 7, T((1.27, 0, .55)))
        p.at()
    p.cyl(0, -1.18, .02, .20, .58, 0x6f7a90, METAL, 14, None, None, .04); p.lathe([(.11, .60), (.09, .66), (1e-5, .68)], CHROME, METAL, 8, T((0, -1.18, 0)))           # the hinge
    for q in (-1, 1): p.box(.62, .20, .22, q * .34, -1.16, .31, 0x6f7a90, METAL, .03, R(z=-q * .28))
    for q in (-1, 1): p.box(.50, .16, .20, q * .46, 1.22, .31, 0x6f7a90, METAL, .03, R(z=-q * -.12))                                          # a big red lock
    cast(p, rrect(.52, .42, .09), soft(-.16, .16, .05), 0xe8453c, WET, T((0, 1.30, .33))); p.tube(smooth([(-.15, 1.30, .50), (-.15, 1.30, .68), (0, 1.30, .78), (.15, 1.30, .68), (.15, 1.30, .50)], 2), .042, CHROME, METAL, 6)
    p.lathe([(.075, .155), (.07, .175), (1e-5, .175)], BRASS, METAL, 10, T((0, 1.30, .36)) @ FRONT); p.pbox(.034, .02, .10, 0, 1.478, .33, 0x1a1420, MATTE); return p


def plunger():
    p = Kit("s_gr_plunger"); p.at(FRONT)
    p.lathe([(1e-5, -1.5), (.055, -1.49), (.07, -1.45), (.055, -1.40), (.052, -.10), (.06, .0)], 0xc08a4a, WOOD, 8); p.lathe([(.058, -1.18), (.060, -1.05)], 0x3f8fd0, PLASTIC, 8); cup(p, -.24, .465, .64, 20); p.at(); return p


def roll():
    p = Kit("s_gr_roll"); n, m, rad = 18, 14, .55
    def fn(a, t):
        x = -7 + 14 * t; j = round(t * m); r = rad - (.030 if j % 2 == 0 else 0) - (.035 if j in (0, m) else 0); return x, math.cos(a) * r, .55 + math.sin(a) * r
    skin(p, n, m, fn, 0xc9cac8, CLOTH, .9, False)
    for q in (-1, 1):
        p.at(T((q * 7, 0, .55)) @ R(0, q * PI / 2)); p.lathe([(.515, 0), (.40, .012), (.24, .0), (.235, .025), (.195, .025), (.19, -.30), (1e-5, -.30)], 0xc9cac8, CLOTH, 16, None, None, .6); p.lathe([(.238, .004), (.238, .028), (.192, .028), (.188, -.05)], 0xb98a56, MATTE, 16)
        for r in (.32, .42): p.ring(0, 0, .008, r, .008, 0xc4c0b4, CLOTH, 12, 3)
    p.at()
    # the loose sheet that trails behind, its edge torn along the holes; blue flowers
    path = smooth([(0, -.36, .985), (0, -.555, .62), (0, -.60, .28), (0, -.66, .06), (0, -.98, .035)], 2)
    p.cloth(14, len(path) - 1, lambda u, v: (lambda c: (-6.9 + 13.8 * u, c[1] + (.05 * (round(u * 14) % 2) if v > .99 else 0), c[2] + .02 * math.sin(u * 19 + v * 5) * v))(path[round(v * (len(path) - 1))]), 0xbfc0be, CLOTH, .018)
    for i in range(12):
        x = -6.4 + i * 1.16; a = .55 + .75 * (i % 3) - .2; p.at(T((x, 0, .55)) @ R(a)); p.star(.22, T((0, .553, 0)), (0x5aa6e6, 0xf07fa8)[i % 2], CLOTH, .012, 5, .62)
    p.at(); return p


if __name__ == "__main__":
    real = pm.bake; pm.bake = lambda objs: ([drop_hidden(o) for o in objs], real(objs))
    pack(OUT, [meter, dial, dialhand, mleg, marm, loo, loodoor, looman, looleg, lambda: looarm(False), lambda: looarm(True), coin, ticket, clamp, plunger, roll],
         {"s_gr_meter": 10600, "s_gr_dial": 1000, "s_gr_loo": 4300, "s_gr_looman": 5250, "s_gr_loodoor": 9999, "s_gr_mleg": 850, "s_gr_marm": 1250, "s_gr_looleg": 850, "s_gr_looarm": 900, "s_gr_looarmp": 1150, "s_gr_coin": 900, "s_gr_ticket": 600, "s_gr_clamp": 1100, "s_gr_plunger": 600, "s_gr_roll": 1200})
