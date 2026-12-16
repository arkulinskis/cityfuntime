"""Cars modelled in Blender (2026-12-16; the user: "yes go ahead with the cars", after the street rebuild left them as the
last low-poly thing on the road).

    blender -b -P tools/car_models.py [-- preview.png]

Writes theme/assets/cars.glb. For each body style of CAR_SPEC in cft-world.js (hatch, sedan, suv, sports, van, bus):
    b_<kind>   the body without wheels: curved panels, wheel arches, glass with pillars, mirrors, shut lines, bumpers,
               grille, lamp housings, plates; ambient occlusion and road dirt baked into the colours
    l_<kind>   the light strips (unlit glow mesh on traffic, part of the body on parked cars)
    wheel_a / wheel_s   an alloy and a steel wheel, radius 1, axle along x, outside = +x (the game scales, mirrors, spins)
Same vertex attributes as props.glb (tools/prop_models.py): _COL colour, _MK surface class; everything that is class 1
(paint) is white and gets the car's colour in the game. Faces +Y here (= -z in the game), stands on z = 0.
SPEC must match CAR_SPEC in cft-world.js: roof signs, silly loads, collisions and shadows use those numbers.
Bump ?v= in loadCars (cft-world.js) after a rebuild.
"""
import bmesh, bpy, math, os, random, sys
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prop_models import Prop, bake  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "theme", "assets", "cars.glb")
PAINT, GLASS, DARK, TRIM, CHROME = 0xffffff, 0x1c252e, 0x15171a, 0x2b2e33, 0xc4cad0
SPEC = {
    "hatch":  dict(L=3.95, Wd=1.74, sill=.30, nose=.80, belt=1.0, ws=1.2, rf=1.95, rb=3.5, roof=1.5, rear=3.88, deck=1.0, wr=.31, wf=.78, wb=3.2, doors=2),
    "sedan":  dict(L=4.6, Wd=1.8, sill=.30, nose=.78, belt=.98, ws=1.45, rf=2.2, rb=3.35, roof=1.45, rear=3.95, deck=1.02, wr=.32, wf=.9, wb=3.65, doors=4),
    "suv":    dict(L=4.6, Wd=1.88, sill=.42, nose=1.0, belt=1.2, ws=1.25, rf=1.9, rb=4.25, roof=1.8, rear=4.5, deck=1.2, wr=.38, wf=.85, wb=3.75, doors=4),
    "sports": dict(L=4.35, Wd=1.86, sill=.22, nose=.58, belt=.82, ws=1.75, rf=2.35, rb=3.0, roof=1.18, rear=3.95, deck=.86, wr=.33, wf=1.0, wb=3.55, doors=2),
    "van":    dict(L=4.85, Wd=1.95, sill=.35, nose=1.0, belt=1.18, ws=.55, rf=1.2, rb=4.78, roof=2.05, rear=4.82, deck=1.2, wr=.34, wf=.72, wb=3.95, doors=2, panel=1.95),
    "bus":    dict(L=7.6, Wd=2.3, sill=.40, nose=1.4, belt=1.45, ws=.18, rf=.42, rb=7.5, roof=2.95, rear=7.58, deck=1.45, wr=.45, wf=1.5, wb=6.0, doors=0, bus=True),
}
BLACK = 0x0c0d0f
FWD, BACK = Matrix.Rotation(-math.pi / 2, 4, "X"), Matrix.Rotation(math.pi / 2, 4, "X")   # lathe axis z -> +y / -y


class Part(Prop):
    """Prop with lighter small boxes (no bevel on slats and plates) and open-ended lathes."""
    def box(self, sx, sy, sz, x, y, z, col, k, bevel=0.008, rot=None):
        return Prop.box(self, sx, sy, sz, x, y, z, col, k, bevel if min(sx, sy, sz) >= .028 else 0, rot)

    def band(self, prof, col, k, seg, mat):
        """A lathe without its end cap (tyres, rims)."""
        vs = [mat @ Vector((math.cos(i / seg * math.tau) * r, math.sin(i / seg * math.tau) * r, z)) for r, z in prof for i in range(seg)]
        fs = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(prof) - 1) for i in range(seg)]
        me = new_mesh(vs, fs)
        o = self.obj(me, col, k, True)
        me.set_sharp_from_angle(angle=.7)
        return o


def curve(pts):
    """Smooth monotone interpolation through (x, y) points."""
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    n = len(pts)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]

    def f(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = next(k for k in range(n - 1) if x <= xs[k + 1])
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1)
    return f


def new_mesh(vs, fs, weld=False):
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(v) for v in vs], [], fs)
    me.update()
    if weld:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004)
        bm.to_mesh(me)
        bm.free()
    return me


class Car:
    def __init__(self, kind):
        self.kind, s = kind, SPEC[kind]
        self.s = s
        self.p, self.l = Part("b_" + kind), Part("l_" + kind)
        L, box = s["L"], bool(s.get("bus") or s.get("panel"))
        self.box = box
        nose, belt, sill, deck, ws, rear = s["nose"], s["belt"], s["sill"], s["deck"], s["ws"], s["rear"]
        if s.get("bus"):
            self.top = curve([(0, belt - .10), (.06, belt), (L - .06, belt), (L, belt - .08)])
        elif s.get("panel"):
            self.top = curve([(0, nose - .20), (.08, nose - .05), (.25, nose + .04), (ws, belt), (rear - .05, belt), (L, belt - .02)])
        else:
            self.top = curve([(0, nose - .20), (.05, nose - .10), (.16, nose - .02), (.38, nose + (belt - nose) * .28), (ws * .6, nose + (belt - nose) * .7), (ws, belt),
                              (max(ws + .5, rear - .45), belt), (min(rear, L - .18), max(belt, deck)), (L - .10, deck - .02), (L - .03, deck - .09), (L, deck - .20)])
        self.bot = curve([(0, sill + .06), (.10, sill - .03), (.5, sill - .06), (L - .5, sill - .06), (L - .1, sill), (L, sill + .10)])
        h0, h1 = (.955, .99) if s.get("bus") else (.86, .95) if s.get("panel") else (.76, .90)
        self.half = curve([(0, h0), (.06, (h0 + h1) / 2 + .01), (.16, h1), (.5, .985), (1.0, 1), (L - .9, 1), (L - .4, .975), (L - .13, .97 if box else .92), (L - .04, .95 if box else .87), (L, .93 if box else .80)])
        if box:
            self.prof = [(0, 0), (.80, 0), (.94, .012), (.975, .06), (.985, .14), (.990, .30), (.998, .5), (1.0, .7), (.992, .85), (.985, .95), (.97, 1.0), (.5, 1.01), (0, 1.012)]
        else:
            self.prof = [(0, 0), (.72, 0), (.90, .015), (.945, .07), (.955, .16), (.948, .28), (.975, .42), (.998, .56), (1.0, .68), (.985, .80), (.955, .90), (.90, .965), (.80, 1.0), (.5, 1.03), (.25, 1.042), (0, 1.045)]

    # ---- the body surface: d = metres from the nose; one half, x >= 0, from the bottom middle up to the top middle
    def section(self, d):
        w, b, t = self.s["Wd"] / 2 * self.half(d), self.bot(d), self.top(d)
        h = t - b
        crown = min(1, h / .5)
        return [Vector((x * w, self.s["L"] / 2 - d, b + h * min(y, 1) + max(0, y - 1) * crown * 1.1)) for x, y in self.prof]

    def stations(self):
        L = self.s["L"]
        st = [0, .03, .06, .10, .16, .24, .34, .46]
        d = .58
        while d < L - .5:
            st.append(d)
            d += .12
        return sorted(set(round(x, 4) for x in st + [L - .46, L - .34, L - .24, L - .16, L - .10, L - .06, L - .03, L]))

    def at(self, d, u):
        """A point on the body side (u = height 0..1 between the sill and the top) and the outward normal there."""
        L = self.s["L"]

        def q(dd, uu):
            sec = self.section(dd)
            for i in range(2, len(self.prof) - 1):
                a, b = self.prof[i][1], self.prof[i + 1][1]
                if b >= uu or i == len(self.prof) - 2:
                    return sec[i].lerp(sec[i + 1], 0 if b == a else max(0, min(1, (uu - a) / (b - a))))
        e = .012
        n = (q(d, min(1, u + e)) - q(d, max(.02, u - e))).cross(q(min(L, d + e), u) - q(max(0, d - e), u))
        if n.length < 1e-9:
            n = Vector((1, 0, 0))
        n.normalize()
        c = q(d, u)
        if n.dot(Vector((c.x, c.y * .6, 0))) < 0:
            n = -n
        return c, n

    def patch(self, d0, d1, u0, u1, col, k, off=.004, nd=8, nu=5, dst=None, shape=None):
        """A panel lying on both body sides (lamps, cladding), `off` metres proud. shape(a) -> (u0, u1) along d."""
        for sx in (1, -1):
            vs, fs = [], []
            for j in range(nd + 1):
                a = j / nd
                lo, hi = shape(a) if shape else (u0, u1)
                for i in range(nu + 1):
                    c, n = self.at(d0 + (d1 - d0) * a, lo + (hi - lo) * i / nu)
                    v = c + n * (off if 0 < i < nu and 0 < j < nd else -.002)
                    vs.append((v.x * sx, v.y, v.z))
            for j in range(nd):
                for i in range(nu):
                    a, b = j * (nu + 1) + i, j * (nu + 1) + i + 1
                    f = (a, b, b + nu + 1, a + nu + 1)
                    fs.append(tuple(reversed(f)) if sx > 0 else f)
            me = new_mesh(vs, fs)
            c, n = self.at((d0 + d1) / 2, sum(shape(.5) if shape else (u0, u1)) / 2)   # make sure it faces outwards
            if me.polygons[len(me.polygons) // 2].normal.dot(Vector((n.x * sx, n.y, n.z))) < 0:
                me.flip_normals()
            (dst or self.p).obj(me, col, k, True)

    def seam(self, pts, r=.0055, col=BLACK, k=0):
        for sx in (1, -1):
            self.p.tube([(p.x * sx, p.y, p.z) for p in pts], r, col, k, 4)

    # ---- the parts
    def body(self):
        s, L, R = self.s, self.s["L"], self.s["wr"] + .065
        rings = [self.section(d) for d in self.stations()]
        full = [r + [Vector((-v.x, v.y, v.z)) for v in reversed(r[1:-1])] for r in rings]
        m = len(full[0])
        fs = [(j * m + i, j * m + m + i, j * m + m + (i + 1) % m, j * m + (i + 1) % m) for j in range(len(full) - 1) for i in range(m)]
        fs += [tuple(range(m)), tuple((len(full) - 1) * m + i for i in reversed(range(m)))]
        me = new_mesh([v for r in full for v in r], fs)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = self.p.obj(me, PAINT, 1, True)
        # wheel arches: cut, then a dark liner inside and a lip on the edge
        for ax in (s["wf"], s["wb"]):
            bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=R, depth=4, location=(0, L / 2 - ax, s["wr"]), rotation=(0, math.pi / 2, 0))
            c = bpy.context.active_object
            mod = o.modifiers.new("arch", "BOOLEAN")
            mod.operation, mod.object, mod.solver = "DIFFERENCE", c, "EXACT"
            with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
                bpy.ops.object.modifier_apply(modifier=mod.name)
            bpy.data.objects.remove(c)
            x1 = s["Wd"] / 2 * .955
            ring = [(math.cos(a) * (R - .006), math.sin(a) * (R - .006)) for a in [math.radians(-28 + 236 * i / 20) for i in range(21)]]
            n = len(ring)
            for sx in (1, -1):
                vs = [(sx * x, L / 2 - ax + y, s["wr"] + z) for x in (x1 - .004, x1 - .42) for y, z in ring]
                fs = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [tuple(n + i for i in range(n))]
                me = new_mesh(vs, fs)
                if me.polygons[10].normal.z > 0:      # the liner is seen from below / inside
                    me.flip_normals()
                self.p.obj(me, DARK, 0, False)
                lip = []                               # the lip follows the bulge of the body side
                for i in range(19):
                    a = math.radians(-14 + 208 * i / 18)
                    d, zz = ax - math.cos(a) * R, s["wr"] + math.sin(a) * R
                    b, t = self.bot(d), self.top(d)
                    if zz < b + .02:
                        continue
                    q, _ = self.at(max(.02, min(L - .02, d)), max(.03, min(.95, (zz - b) / (t - b))))
                    lip.append((sx * (q.x + .001), L / 2 - d, zz))
                clad = self.kind in ("suv", "van", "bus")
                self.p.tube(lip, .028 if self.kind == "suv" else .014, TRIM if clad else PAINT, 9 if clad else 1, 6)
        o.data.set_sharp_from_angle(angle=.75)
        # the plastic along the bottom, between the wheels
        self.patch(s["wf"] + R + .05, s["wb"] - R - .05, .03, .17 if self.kind in ("suv", "van", "bus") else .10, TRIM, 9, .010, 10, 3)

    def house(self):
        """The glasshouse: windscreen, side windows, roof with rounded corners; glass and paint share one smooth shape."""
        s, L, W = self.s, self.s["L"], self.s["Wd"] / 2
        H = s["roof"] - s["belt"]
        if s.get("bus"):
            prof, gb, tum = curve([(s["ws"] - .10, 0), (s["ws"] + .02, .30), (s["rf"] - .12, .78), (s["rf"] + .10, .97), (1.2, 1), (6.5, 1), (s["rb"] - .25, .97), (s["rb"], .80), (L - .012, 0)]), W * .985, .05
            start, end = s["ws"] - .10, L - .012
        elif s.get("panel"):
            prof, gb, tum = curve([(s["ws"], 0), (s["rf"] - .12, .84), (s["rf"] + .12, .965), (2.2, 1), (4.2, 1), (s["rb"] - .16, .97), (s["rb"] - .04, .88), (s["rear"], 0)]), W * .955, .11
            start, end = s["ws"], s["rear"]
        else:
            r2 = s["rear"]
            prof = curve([(s["ws"], 0), (s["rf"] - .16, .80), (s["rf"] + .10, .955), ((s["rf"] + s["rb"]) / 2, 1), (s["rb"] - .02, .955), (s["rb"] + (r2 - s["rb"]) * .30, .80), (r2, 0)])
            gb, tum, start, end = W * .90, .22, s["ws"], r2
        bow = .05 if self.box else .16                 # the windscreen curves forward in the middle

        def ring(d):                                   # half section: 0..4 the side, 5..7 the round corner, 8..10 the roof to the middle
            h = max(.012, H * prof(d))

            def g(z):
                return gb * (1 - tum * (z / H)) * (1 if self.box else self.half(d) ** .5)
            rr = min(.13 if self.box else .10, h * .45)
            z0 = s["belt"] - .03
            pts = []
            for f in (0, .25, .5, .75, 1):
                z = z0 + (h - rr + .03) * f
                pts.append(Vector((g(max(0, z - s["belt"])) + (0 if f else .012), 0, z)))
            xe = g(h - rr)
            for a in (30, 60, 90):
                a = math.radians(a)
                pts.append(Vector((xe - rr * (1 - math.cos(a)), 0, s["belt"] + h - rr + rr * math.sin(a))))
            for f in (.66, .33, 0):
                pts.append(Vector(((xe - rr) * f, 0, s["belt"] + h + .028 * (1 - f * f) * min(1, h / .3))))
            fr = max(0, 1 - (d - start) / max(.01, s["rf"] + .25 - start))
            bk = max(0, 1 - (end - d) / max(.01, end - s["rb"] + .2))
            for v in pts:
                c = 1 - (v.x / gb) ** 2
                v.y = L / 2 - d + bow * c * fr * .8 - bow * .5 * c * bk
            return pts

        bz = s["rf"] + (s["rb"] - s["rf"]) * (.48 if s["doors"] == 4 else .62)
        if s.get("bus"):
            pill, z = [(s["ws"] + .30, s["ws"] + .42)], s["ws"] + 1.0
            while z < s["rb"] - .5:
                pill.append((z - .05, z + .05))
                z += 1.15
            pill.append((s["rb"] - .45, end))
        elif s.get("panel"):
            pill = [(s["panel"], end)]
        elif self.kind == "suv":
            pill = [(bz - .045, bz + .045), (s["rb"] - .62, s["rb"] - .5), (s["rb"] + .02, end)]
        else:
            pill = [(bz - .045, bz + .045), (s["rb"] - .12, end)]
        marks = [start, end, s["rf"] - .16, s["rf"] + .10, s["rb"] - .02] + [x for q in pill for x in q]
        out = []
        for x in sorted(set(round(min(end, max(start, x)), 4) for x in marks)):
            if not out:
                out = [x]
                continue
            n, a = max(1, int((x - out[-1]) / .11)), out[-1]
            out += [a + (x - a) * (i + 1) / n for i in range(n)]
        rings = [ring(d) for d in out]
        n = len(rings[0])
        parts = {"glass": [], "paint": [], "dark": []}
        for j in range(len(out) - 1):
            dm = (out[j] + out[j + 1]) / 2
            front = dm < s["rf"] - (.06 if s.get("bus") else .03)
            back = not self.box and dm > s["rb"] + .03
            for i in range(n - 1):
                if i < 4:
                    which = "glass"
                    if any(a <= dm <= b for a, b in pill):
                        which = "dark" if not self.box and dm < s["rb"] - .2 else "paint"
                    if prof(dm) * H < .10 and not s.get("bus"):
                        which = "paint" if dm > s["rb"] else "dark"
                    if i == 0 and which == "glass":
                        which = "dark"                 # the rubber along the window line
                elif i < 7:
                    which = "paint"
                else:
                    which = "glass" if front or back else "paint"
                    if which == "glass" and prof(dm) < .06:
                        which = "dark"
                a = j * n + i
                parts[which].append((a, a + n, a + n + 1, a + 1))
        vs = [v for r in rings for v in r]
        for name, col, k in (("glass", GLASS, 2), ("paint", PAINT, 1), ("dark", DARK, 9)):
            for sx in (1, -1):
                if not parts[name]:
                    continue
                me = new_mesh([(v.x * sx, v.y, v.z) for v in vs], parts[name], True)
                out_ = sum(p_.normal.dot(Vector((p_.center.x, 0, p_.center.z - s["belt"] + .2))) * p_.area for p_ in me.polygons)
                if out_ < 0:
                    me.flip_normals()
                self.p.obj(me, col, k, True)
                me.set_sharp_from_angle(angle=.9)
        if self.box:                                   # the flat back above the belt
            q = ring(end - .02)
            me = new_mesh([(v.x, v.y - .012, v.z) for v in q] + [(-v.x, v.y - .012, v.z) for v in reversed(q[:-1])], [tuple(range(2 * n - 1))])
            if me.polygons[0].normal.y > 0:
                me.flip_normals()
            self.p.obj(me, PAINT, 1, False)
            self.p.box(W * (1.5 if s.get("bus") else 1.45), .012, H * .52, 0, -L / 2 + (L - end) - .004, s["belt"] + H * .48, GLASS, 2, .004)
        if self.kind in ("suv", "hatch"):              # a spoiler lip over the rear window
            q = ring(s["rb"] - .02)
            self.p.tube([(v.x, v.y - .05, v.z - .008) for v in q[7:]] + [(-v.x, v.y - .05, v.z - .008) for v in reversed(q[7:-1])], .022, PAINT, 1, 6)
        if not self.box and self.kind != "sports":     # roof rails / drip lines
            rail = self.kind == "suv"
            for sx in (1, -1):
                pts = [ring(s["rf"] + .12 + (s["rb"] - s["rf"] - .22) * i / 8)[6] for i in range(9)]
                self.p.tube([(v.x * sx * .985, v.y, v.z + (.035 if rail else .004)) for v in pts], .014 if rail else .006, CHROME if rail else DARK, 3 if rail else 0, 6)
        if not s.get("bus"):                           # wipers, the shark-fin aerial
            y = ring(s["ws"] + .03)[-1].y + .03
            for x in (-.42, .12):
                self.p.tube([(x, y, s["belt"] + .035), (x + .25, y - .05, s["belt"] + .075), (x + .52, y - .06, s["belt"] + .085)], .008, DARK, 9, 4)
            q = ring(s["rb"] - .15)[-1]
            if not self.box:
                self.p.box(.035, .13, .055, 0, q.y, q.z + .02, PAINT, 1, .012)

    def doors(self):
        s, L, W = self.s, self.s["L"], self.s["Wd"] / 2
        if s.get("bus"):                               # two folding doors on the right
            for d in (s["wf"] + .95, s["wf"] + 2.9):
                self.p.box(.02, .95, s["belt"] - s["sill"] - .06, W * .998, L / 2 - d, (s["belt"] + s["sill"]) / 2 + .02, TRIM, 9, .006)
                for j in (-1, 1):
                    self.p.box(.02, .38, s["belt"] - s["sill"] - .26, W * .998 + .006, L / 2 - d + j * .22, (s["belt"] + s["sill"]) / 2 + .05, GLASS, 2, .004)
            return
        bz = s["rf"] + (s["rb"] - s["rf"]) * (.48 if s["doors"] == 4 else .62)
        cuts = [s["ws"] + .10, bz] + ([min(s["rb"] + .02, s["wb"] - s["wr"] + .05)] if s["doors"] == 4 else [])
        for d in cuts:
            self.seam([self.at(d, u)[0] for u in (.11, .2, .35, .5, .65, .8, .9, .97)])
        self.seam([self.at(cuts[0] + (cuts[-1] - cuts[0]) * i / 10, .11)[0] for i in range(11)])
        for d in cuts[1:]:                             # handles in their cups
            c, _ = self.at(d - .17, .80)
            for sx in (1, -1):
                self.p.box(.022, .155, .026, sx * (c.x + .016), c.y, c.z, PAINT, 1, .009)
                self.p.box(.006, .10, .04, sx * (c.x + .001), c.y, c.z - .012, DARK, 0, .002)
        if s.get("panel"):                             # the sliding door rail
            self.seam([self.at(s["panel"] + .1 + i * .25, .80)[0] for i in range(9)], .012, TRIM, 9)
        else:                                          # the bonnet
            self.seam([self.section(.20 + (s["ws"] - .26) * i / 8)[-5] for i in range(9)], .005)
            q = self.section(.20)[-5:]
            self.p.tube([tuple(v) for v in q] + [(-v.x, v.y, v.z) for v in reversed(q[:-1])], .005, BLACK, 0, 4)
        c, _ = self.at(s["wb"] - .05, .84)             # fuel flap
        self.p.lathe([(.075, 0), (.075, .003), (.068, .004), (0, .004)], PAINT, 1, 16, Matrix.Translation(c) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
        big = 1.35 if self.box else 1                  # mirrors: a stalk and a rounded shell with glass facing back
        pr = [(0, -.5), (.55, -.48), (.9, -.36), (1.0, -.1), (.98, .18), (.80, .40), (.45, .5), (0, .52)]
        y, z, x = L / 2 - s["ws"] - .22, s["belt"] + .09, W * .90
        for sx in (1, -1):
            self.p.tube([(sx * x, y - .02, z - .06), (sx * (x + .09), y, z - .02)], .016, DARK, 9, 6)
            self.p.lathe(pr, PAINT, 1, 14, Matrix.Translation((sx * (x + .165), y, z + .015)) @ FWD @ Matrix.Diagonal((.115 * big, .072 * big * big, .105, 1)))
            self.p.box(.17 * big, .006, .10 * big * big, sx * (x + .165), y - .055, z + .015, 0x8fa4b6, 3, .002)

    def ends(self):
        s, L, W = self.s, self.s["L"], self.s["Wd"] / 2
        k, p, l = self.kind, self.p, self.l
        f, b = L / 2, -L / 2
        p.box(s["Wd"] * .80, L * .9, .04, 0, 0, s["sill"] - .04, DARK, 0, 0)   # the underside: no light under the car
        if s.get("bus"):
            p.box(W * 1.8, .05, .24, 0, f + .01, s["sill"] + .16, TRIM, 9, .02)
            p.box(W * 1.8, .05, .24, 0, b - .01, s["sill"] + .16, TRIM, 9, .02)
            for sx in (1, -1):
                for x in (.82, .66):
                    m = Matrix.Translation((sx * W * x, f - .015, .80)) @ FWD
                    p.lathe([(.105, 0), (.105, .03), (.085, .034), (.07, .015), (0, .012)], CHROME, 3, 18, m)
                    l.lathe([(.066, .018), (.05, .034), (0, .04)], 0xfff6dc, 5, 14, m)
                p.box(.17, .03, .5, sx * W * .83, b - .006, .95, DARK, 9, .01)
                l.box(.12, .02, .15, sx * W * .83, b - .022, 1.08, 0xff2418, 5, .01)
                l.box(.12, .02, .10, sx * W * .83, b - .022, .92, 0xff9a20, 5, .01)
            p.box(1.2, .02, .34, 0, b - .006, .98, TRIM, 9, .01)
            for j in range(6):
                p.box(1.12, .02, .018, 0, b - .016, .86 + j * .05, DARK, 0, .003)
            for y in (f + .04, b - .04):
                p.box(.46, .012, .11, 0, y, s["sill"] + .18, 0xf2f2ec, 9, .003)
            return
        # lamps: a dark glass housing wrapped round the corner with a bright strip inside
        lo, hi = (.50, .88) if self.box else (.60, .93)
        hd = .34 if k == "van" else .42
        self.patch(.004, hd, 0, 0, 0x20262c, 2, .010, 10, 4, None, lambda a: (lo + .10 * a, hi - .06 * a - .02))
        self.patch(.012, hd * .80, 0, 0, 0xfff6dc, 5, .0165, 10, 2, l, lambda a: (lo + .10 * a + .145, lo + .10 * a + .190))
        for j in (0, 1):
            self.patch(.022 + j * .07, .075 + j * .07, lo + .04, lo + .12, 0xfffaf0, 5, .0165, 4, 3, l)
        self.patch(L - .34, L - .004, 0, 0, 0x4a0f12, 2, .010, 10, 4, None, lambda a: (.66 + .05 * (1 - a), .90))
        self.patch(L - .29, L - .010, .79, .855, 0xff2418, 5, .0165, 10, 2, l)
        # front face: grille with slats, badge, lower intake, splitter, fog lamps, plate
        z0, hh, gw = self.bot(0), self.top(0) - self.bot(0), W * self.half(0)
        bright = k in ("sedan", "suv")
        p.box(gw * 1.22, .03, hh * .34, 0, f + .004, z0 + hh * .73, DARK, 0, .012)
        for j in range(4):
            p.box(gw * 1.16, .022, .010, 0, f + .016, z0 + hh * (.61 + j * .075), CHROME if bright else TRIM, 3 if bright else 9, .003)
        p.tube([(x * gw * .62, f + .018, z0 + hh * .905 - .012 * x * x) for x in [i / 4 - 1 for i in range(9)]], .009, CHROME, 3, 6)
        p.lathe([(.045, 0), (.045, .008), (.036, .012), (0, .013)], CHROME, 3, 18, Matrix.Translation((0, f + .022, z0 + hh * .76)) @ FWD)
        p.box(gw * 1.5, .035, hh * .30, 0, f + .006, z0 + hh * .21, TRIM, 9, .014)
        p.box(gw * 1.0, .02, hh * .18, 0, f + .020, z0 + hh * .21, DARK, 0, .008)
        p.box(gw * 1.75, .12, .022, 0, f - .03, z0 + .004, TRIM, 9, .008)
        p.box(.46, .012, .105, 0, f + .030, z0 + hh * .34, 0xf2f2ec, 9, .003)
        p.box(.27, .004, .034, 0, f + .037, z0 + hh * .34, 0x2a3560, 0, 0)
        for sx in (1, -1):
            p.lathe([(.05, 0), (.05, .012), (.038, .006), (0, .004)], DARK, 2, 12, Matrix.Translation((sx * gw * .86, f + .004, z0 + hh * .24)) @ FWD)
        # back: bumper insert, plate recess, boot line, exhausts, badge
        z0, hh, gw = self.bot(L), self.top(L) - self.bot(L), W * self.half(L)
        p.box(gw * 1.7, .04, hh * .30, 0, b - .002, z0 + hh * .12, TRIM, 9, .014)
        p.box(.62, .016, .17, 0, b - .002, z0 + hh * .60, TRIM, 9, .006)
        p.box(.46, .012, .105, 0, b - .014, z0 + hh * .60, 0xf2f2ec, 9, .003)
        p.box(.27, .004, .034, 0, b - .021, z0 + hh * .60, 0x2a3560, 0, 0)
        p.tube([(x * gw * .97, b - .001, z0 + hh * .36) for x in [i / 4 - 1 for i in range(9)]], .005, BLACK, 0, 4)
        p.lathe([(.035, 0), (.035, .007), (0, .010)], CHROME, 3, 14, Matrix.Translation((0, b, z0 + hh * .88)) @ BACK)
        if k in ("sedan", "sports"):                   # a light bar right across
            l.box(gw * 1.5, .012, .016, 0, b - .006, z0 + hh * .80, 0xff2418, 5, .004)
        for sx in ((1, -1) if k in ("sports", "sedan") else (1,)):
            for j in range(2 if k == "sports" else 1):
                p.lathe([(.038, 0), (.040, .11), (.034, .112), (.032, .05), (0, .05)], CHROME, 3, 14, Matrix.Translation((sx * (gw * .62 - j * .10), b + .07, z0 + .015)) @ BACK)
        if k == "sports":                              # the wing, side intakes, splitter
            for sx in (1, -1):
                p.box(.03, .10, .20, sx * W * .56, b + .24, s["deck"] + .07, TRIM, 9, .008)
            self.patch(s["wb"] - .72, s["wb"] - .46, .42, .70, DARK, 0, .006, 4, 3)
            p.box(W * 1.64, .24, .028, 0, b + .20, s["deck"] + .185, PAINT, 1, .012, Matrix.Rotation(.10, 4, "X"))
            p.box(W * 1.5, .16, .02, 0, f + .02, self.bot(0) - .03, DARK, 9, .006)

    def build(self):
        self.body(); self.house(); self.doors(); self.ends()
        return [self.p.join(), self.l.join()]


def wheel(name, alloy):
    """Radius 1, axle along x, the outside towards +x."""
    p = Part(name)
    turn = Matrix.Rotation(math.pi / 2, 4, "Y")
    w = .33
    p.band([(.70, -w), (.90, -w * .96), (.985, -w * .65), (.985, w * .65), (.94, w * .90), (.84, w * 1.0), (.74, w * 1.02), (.665, w * .93)], 0x17181a, 0, 24, turn)
    C = 0xb9bfc6 if alloy else 0x9aa0a6
    p.band([(.67, w * .92), (.655, w * .99), (.62, w * .95), (.59, w * .60), (.585, -w * .2)], C, 3, 24, turn)
    p.lathe([(.585, -w * .2), (.02, -w * .2)], 0x24262a, 0, 16, turn)   # brake side
    if alloy:
        p.lathe([(.44, .02), (.16, .02)], 0x7d8288, 3, 16, turn)   # the disc
        for i in range(5):
            for q in (-.085, .085):
                p.box(.085, .075, .47, 0, 0, 0, C, 3, 0, Matrix.Rotation(i / 5 * math.tau + q, 4, "X") @ Matrix.Translation((w * .78, 0, .385)) @ Matrix.Rotation(.16, 4, "Y"))
        p.lathe([(.20, w * .66), (.19, w * .88), (.12, w * .96), (0, w * .97)], C, 3, 18, turn)
        p.lathe([(.075, w * .96), (.07, w * 1.02), (0, w * 1.03)], 0x24262a, 9, 12, turn)
    else:
        p.lathe([(.60, w * .55), (.50, w * .42), (.36, w * .62), (.24, w * .70), (.20, w * .92), (0, w * .95)], C, 3, 24, turn)
        for i in range(8):
            a = i / 8 * math.tau
            p.lathe([(.05, w * .57), (0, w * .575)], 0x15171a, 0, 8, Matrix.Translation((0, math.cos(a) * .43, math.sin(a) * .43)) @ turn)
    for i in range(5):
        a = (i + .5) / 5 * math.tau
        p.lathe([(.022, w * .86), (.02, w * .95), (0, w * .96)], 0x6c7177, 3, 6, Matrix.Translation((0, math.cos(a) * .13, math.sin(a) * .13)) @ turn)
    return p.join()


def dirt(o, k):
    """Road film: everything gets browner towards the sills."""
    me = o.data
    col = [0.0] * (len(me.vertices) * 3)
    me.attributes["_COL"].data.foreach_get("vector", col)
    mk = [0.0] * len(me.vertices)
    me.attributes["_MK"].data.foreach_get("value", mk)
    for i, v in enumerate(me.vertices):
        x, y, z = v.co
        if round(mk[i]) == 1:                          # softer occlusion on the big panels (few vertices: it would blotch)
            for c in range(3):
                col[i * 3 + c] = max(0.0, col[i * 3 + c]) ** .5
        h = max(0.0, min(1.0, (.78 * k - z) / (.55 * k)))
        a = .55 * h * h * (.9 + .3 * math.sin(x * 7 + y * 5.3) * math.sin(y * 11 + z * 9))
        for c, d in enumerate((.50, .44, .37)):
            q = col[i * 3 + c]
            col[i * 3 + c] = q * (1 - a) + (q * d if q > .3 else q + (.10, .09, .08)[c]) * a
    me.attributes["_COL"].data.foreach_set("vector", col)


def preview(objs, path):
    sc = bpy.context.scene
    tint = [(.62, .05, .04), (.05, .13, .30), (.16, .20, .17), (.85, .55, .04), (.7, .7, .68), (.05, .22, .42)]
    by, xs = {o.name: o for o in objs}, [-6.2, -3.7, -1.2, 1.3, 3.9, 6.9]
    for i, k in enumerate(SPEC):
        s = SPEC[k]
        m = bpy.data.materials.new("p" + k); m.use_nodes = True
        nt = m.node_tree; bs = nt.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value = .25
        a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "_COL"
        g = nt.nodes.new("ShaderNodeGamma"); g.inputs[1].default_value = 2.2
        b = nt.nodes.new("ShaderNodeAttribute"); b.attribute_name = "_MK"
        eq = nt.nodes.new("ShaderNodeMath"); eq.operation = "COMPARE"; eq.inputs[1].default_value = 1; eq.inputs[2].default_value = .4
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[7].default_value = (*tint[i], 1)
        for x, y in ((a.outputs["Vector"], g.inputs[0]), (b.outputs["Fac"], eq.inputs[0]), (eq.outputs[0], mx.inputs[0]), (g.outputs[0], mx.inputs[6]), (mx.outputs[2], bs.inputs["Base Color"])):
            nt.links.new(x, y)
        for nm in ("b_", "l_"):
            o = by[nm + k]; o.data.materials.clear(); o.data.materials.append(m); o.location.x = xs[i]
        wn = by["wheel_s" if k in ("van", "bus") else "wheel_a"]
        for ax in (s["wf"], s["wb"]):
            for sx in (1, -1):
                w = wn.copy(); w.data = wn.data.copy(); sc.collection.objects.link(w)
                w.data.materials.clear(); w.data.materials.append(m)
                w.scale = (s["wr"],) * 3
                w.rotation_euler = (0, 0, 0 if sx > 0 else math.pi)
                w.location = (xs[i] + sx * (s["Wd"] / 2 - .12), s["L"] / 2 - ax, s["wr"])
    for n in ("wheel_a", "wheel_s"):
        by[n].hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=80)
    gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.12, .12, .13, 1)
    bpy.context.active_object.data.materials.append(gm)
    w = bpy.data.worlds.new("pw"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (.55, .65, .8, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.7, .5, .3)); bpy.context.active_object.data.energy = 3
    sc.render.engine = "CYCLES"; sc.cycles.samples = 40; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1700, 720
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
    cam.lens = 42
    for nm, loc, tgt in (("", (-9, 13, 4.2), (0, 0, .6)), ("_back", (9, -13, 4.2), (0, 0, .6)), ("_close", (-8.4, 5.2, 1.7), (-5.0, .6, .65))):
        co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = path.replace(".png", nm + ".png"); bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(3)
    objs = []
    for k in SPEC:
        objs += Car(k).build()
    objs += [wheel("wheel_a", True), wheel("wheel_s", False)]
    bake([o for o in objs if o.name.startswith("b_")])
    for o in objs:
        if o.name.startswith("b_"):
            dirt(o, 1.5 if o.name == "b_bus" else 1)
        o.data.materials.clear()
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_attributes=True, export_materials="NONE", export_texcoords=False, export_normals=True, export_yup=True, export_animations=False)
    print("WROTE", OUT, os.path.getsize(OUT) // 1024, "KB")
    if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1:
        preview(objs, sys.argv[sys.argv.index("--") + 1])


if __name__ == "__main__":
    main()
