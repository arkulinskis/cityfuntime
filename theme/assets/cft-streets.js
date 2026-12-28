/* City Fun Time: where pavements, kerbs and roads meet (2026-12-16). Pure 2D geometry (x, z in metres), no three.js, so
   tools/testing/streets_test.js checks it in node.

   Until now every street laid its own strip of 5 m pavement rectangles and left a whole rectangle out when its middle
   touched any road or path: ragged gaps at corners, no kerb along the cut ends, and back edges standing alone in the air.
   Now the pavement is one shape:
     cut  = the road surface of every street with cars (a rectangle per segment, a round joint on the outside of each bend,
            a round end), plus the rounded corners ("fillets") where two kerb lines meet
     pave = a band along both sides of every paved street (round joints and ends too) + mapped footpaths that run close to
            a street (raised to the same level)
     top  = pave - cut, cut exactly (convex polygon clipping)
     kerb = every edge of `cut` with pavement just outside it, whichever road it belongs to: so every end has its stone
     back = every edge of `pave` with neither pavement nor road outside it: the low wall down to the yard
   CFTStreets.plan(roads, opts) -> { tops, kerbs, backs, fillets, joints, paves, raised, edges }, for the roads marked `own`.
   edges (2026-12-27) = the outline of all ground-level paths and alleys taken as one shape: no edge where one path crosses
   another or meets a pavement. Roads marked `path` take part; a back with `path` = a path comes up to the pavement there.
   A road: { p: [x, z, ...], w, own, uid, cut, paved, pw, foot, gap(x, z) }  (gap: how high a bridge hangs over the ground)
   Polygons are flat [x, z, ...] arrays; n = the unit vector from the road into the pavement (kerbs) or out of it (backs). */
(function (root) {
'use strict';

const EPS = 0.02;        // how far outside an edge we look to see what is there
const GROW = 0.1;        // pavement tops stop this far behind the kerb's edge (the kerb's own top covers the rest)
const CELL = 8, MIN_AREA = 0.002, NEAR = 0.6;

function area(p) { let a = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; }
function ccw(p) { if (area(p) >= 0) return p; const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; }
// the part of convex p on one side of the line a -> b (sign 1 = left = inside of a ccw polygon)
function half(p, ax, az, bx, bz, sign) {
  const out = [], n = p.length, ux = bx - ax, uz = bz - az, L = Math.hypot(ux, uz) || 1;
  let px = p[n - 2], pz = p[n - 1], pd = sign * (ux * (pz - az) - uz * (px - ax)) / L;
  for (let i = 0; i < n; i += 2) {
    const x = p[i], z = p[i + 1], d = sign * (ux * (z - az) - uz * (x - ax)) / L;
    if ((d > 0 && pd < 0) || (d < 0 && pd > 0)) { const t = pd / (pd - d); out.push(px + (x - px) * t, pz + (z - pz) * t); }
    if (d >= 0) out.push(x, z);
    px = x; pz = z; pd = d;
  }
  return out;
}
// convex p minus convex k -> convex pieces
function minus(p, k) {
  const out = [];
  let rest = p;
  for (let i = 0, n = k.length, j = n - 2; i < n; j = i, i += 2) {
    const o = half(rest, k[j], k[j + 1], k[i], k[i + 1], -1);
    if (o.length >= 6 && area(o) > MIN_AREA) out.push(o);
    rest = half(rest, k[j], k[j + 1], k[i], k[i + 1], 1);
    if (rest.length < 6 || area(rest) <= MIN_AREA) return [p];   // they don't overlap: keep p in one piece
  }
  return out;
}
// the stretch [t0, t1] of segment a -> b inside convex k, or null
function inside(ax, az, bx, bz, k) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (let i = 0, n = k.length, j = n - 2; i < n; j = i, i += 2) {
    const ux = k[i] - k[j], uz = k[i + 1] - k[j + 1], d0 = ux * (az - k[j + 1]) - uz * (ax - k[j]), dd = ux * dz - uz * dx;
    if (Math.abs(dd) < 1e-9) { if (d0 < 0) return null; continue; }
    const t = -d0 / dd;
    if (dd > 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t;
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}
function take(list, cut) {   // intervals minus one interval
  const out = [];
  for (const [a, b] of list) { if (cut[1] <= a || cut[0] >= b) { out.push([a, b]); continue; } if (cut[0] > a) out.push([a, cut[0]]); if (cut[1] < b) out.push([cut[1], b]); }
  return out;
}
function union(list) { list.sort((a, b) => a[0] - b[0]); const out = []; for (const q of list) { const l = out[out.length - 1]; if (l && q[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], q[1]); else out.push([q[0], q[1]]); } return out; }

class Index {
  constructor() { this.m = new Map(); this.stamp = 0; }
  add(it) {
    const p = it.poly; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    it.x0 = x0; it.x1 = x1; it.z0 = z0; it.z1 = z1; it.q = 0;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      if (it.seg && segDist(it.seg, (i + 0.5) * CELL, (j + 0.5) * CELL) > it.r + CELL * 0.75) continue;   // long diagonal streets: only the cells they touch
      const k = i * 1e6 + j, l = this.m.get(k); if (l) l.push(it); else this.m.set(k, [it]);
    }
  }
  near(x0, z0, x1, z1) {
    const out = [], s = ++this.stamp;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const l = this.m.get(i * 1e6 + j); if (!l) continue;
      for (const it of l) if (it.q !== s) { it.q = s; if (it.x1 >= x0 && it.x0 <= x1 && it.z1 >= z0 && it.z0 <= z1) out.push(it); }
    }
    return out;
  }
}
function segDist(s, x, z) { const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz; let t = L ? ((x - s[0]) * dx + (z - s[1]) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - s[0] - t * dx, z - s[1] - t * dz); }

// the turn per step that keeps an arc's flat pieces within `off` metres of the true curve
const stepFor = (r, off) => Math.min(0.9, 2 * Math.acos(Math.max(0, 1 - off / Math.max(r, off))));
const holds = (k, p, tol) => { for (let i = 0, n = k.length, j = n - 2; i < n; j = i, i += 2) { const ux = k[i] - k[j], uz = k[i + 1] - k[j + 1], t = -tol * Math.hypot(ux, uz); for (let q = 0; q < p.length; q += 2) if (ux * (p[q + 1] - k[j + 1]) - uz * (p[q] - k[j]) < t) return false; } return true; };   // convex k holds all of p
// points of an arc round (x, z) from angle a, turning by d (radians)
function arc(x, z, r, a, d, step) { const n = Math.max(1, Math.ceil(Math.abs(d) / (step || 0.21))), o = []; for (let i = 0; i <= n; i++) { const t = a + d * i / n; o.push(x + Math.cos(t) * r, z + Math.sin(t) * r); } return o; }

// planSteps: the same as a generator that stops (yield) whenever opts.due() says the frame's time is up, so the game can
// spread one sub-tile's streets over several frames (2026-12-18: 250 ms in one go was a hitch). plan() runs it to the end.
function plan(roads, opts) { const it = planSteps(roads, Object.assign({}, opts, { due: null })); for (;;) { const r = it.next(); if (r.done) return r.value; } }
function* planSteps(roads, opts) {
  const due = (opts && opts.due) || (() => false);
  const step = (opts && opts.step) || 5, only = opts && opts.surfaces;
  // the stretch u..v of a line in pieces of at most `step` metres, so it follows the hill
  const splits = (u, v) => { const n = Math.max(1, Math.ceil((v - u) / step - 1e-6)), o = []; for (let i = 0; i <= n; i++) o.push(u + (v - u) * i / n); return o; };
  const cuts = new Index(), paves = new Index(), lines = [], arcs = [], backs0 = [], joints = [], pv = [], raised = new Set();
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const r of roads) {
    if (due()) yield;
    const s = r.seg = [], p = r.p;
    for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz); if (L >= 0.01) s.push({ x: p[i], z: p[i + 1], X: p[i + 2], Z: p[i + 3], ux: dx / L, uz: dz / L, L, i: i / 2 }); }
    let run = 0; for (const q of s) { q.run = run; run += q.L; }
    if (r.own) for (let i = 0; i < p.length; i += 2) { bx0 = Math.min(bx0, p[i]); bx1 = Math.max(bx1, p[i]); bz0 = Math.min(bz0, p[i + 1]); bz1 = Math.max(bz1, p[i + 1]); }
  }
  const touches = (x0, z0, x1, z1, m) => Math.min(x0, x1) - m < bx1 && Math.max(x0, x1) + m > bx0 && Math.min(z0, z1) - m < bz1 && Math.max(z0, z1) + m > bz0;
  const rect = (x, z, X, Z, nx, nz, a, b) => ccw([x + nx * a, z + nz * a, X + nx * a, Z + nz * a, X + nx * b, Z + nz * b, x + nx * b, z + nz * b]);
  const tc = new Index(), allCuts = [];   // the same shapes a little larger (up to the kerb's top), to cut the paving with
  const addCut = (r, poly, big, seg, rad) => { const it = { road: r, poly, big, seg, r: rad }; cuts.add(it); allCuts.push(it); };
  const addPave = (r, poly, seg, rad, s, sd, kind) => { const it = { road: r, poly, seg, r: rad, s, sd, kind }; paves.add(it); pv.push(it); return it; };
  const back = (r, ax, az, bx, bz, nx, nz) => { if (r.own) backs0.push({ road: r, ax, az, bx, bz, nx, nz }); };

  // ---- the road surface: segments and the outside of bends
  for (const r of roads) {
    if (due()) yield;
    if (!r.cut) continue;
    const hw = r.w / 2, S = r.seg;
    for (const s of S) {
      if (!r.own && !touches(s.x, s.z, s.X, s.Z, 25)) continue;   // next door's streets only matter near ours
      const nx = -s.uz, nz = s.ux;
      if (r.gap) {   // a bridge only cuts the pavement where its deck is down at street level
        const k = Math.ceil(s.L / step);
        for (let q = 0; q < k; q++) { const a = s.L * q / k, b = s.L * (q + 1) / k, m = (a + b) / 2; if (r.gap(s.x + s.ux * m, s.z + s.uz * m) > 0.35) continue;
          const x = s.x + s.ux * a, z = s.z + s.uz * a, X = s.x + s.ux * b, Z = s.z + s.uz * b; addCut(r, rect(x, z, X, Z, nx, nz, -hw, hw), rect(x, z, X, Z, nx, nz, -hw - GROW, hw + GROW), [x, z, X, Z], hw); }
      } else addCut(r, rect(s.x, s.z, s.X, s.Z, nx, nz, -hw, hw), rect(s.x, s.z, s.X, s.Z, nx, nz, -hw - GROW, hw + GROW), [s.x, s.z, s.X, s.Z], hw);
      if (r.own || touches(s.x, s.z, s.X, s.Z, 4)) for (const sd of [1, -1]) lines.push({ road: r, s, sd, ax: s.x + nx * hw * sd, az: s.z + nz * hw * sd, bx: s.X + nx * hw * sd, bz: s.Z + nz * hw * sd, nx: nx * sd, nz: nz * sd });
    }
    if (r.gap) continue;
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1], d = Math.atan2(a.ux * b.uz - a.uz * b.ux, a.ux * b.ux + a.uz * b.uz);
      if (Math.abs(d) < 0.004 || (!r.own && !touches(b.x, b.z, b.x, b.z, 20))) continue;
      const sd = d > 0 ? -1 : 1, a0 = Math.atan2(a.ux * sd, -a.uz * sd);   // the outside of the bend
      joint(r, b.x, b.z, a0, d, hw, r.paved ? hw + r.pw : 0, b, sd);
    }
  }
  function joint(r, x, z, a0, d, hw, out, s, sd) {
    if (hw > 0) {
      const A = arc(x, z, hw, a0, d, stepFor(hw, 0.04)), B = arc(x, z, hw + 0.19, a0, d, stepFor(hw, 0.13));   // B: coarser, hidden under the kerb's top
      for (const it of cuts.near(x - 0.1, z - 0.1, x + 0.1, z + 0.1)) if (it.seg && it.road !== r && holds(it.poly, A, 0.03)) return tail();   // a street's end inside the street it joins
      addCut(r, ccw([x, z].concat(A)), ccw([x, z].concat(B)));
      if (r.own) joints.push({ road: r, poly: ccw([x, z].concat(A)) });
      for (let i = 0; i + 3 < A.length; i += 2) arcs.push({ road: r, s, sd, ax: A[i], az: A[i + 1], bx: A[i + 2], bz: A[i + 3], na: [(A[i] - x) / hw, (A[i + 1] - z) / hw], nb: [(A[i + 2] - x) / hw, (A[i + 3] - z) / hw] });
    }
    tail();
    function tail() {
      if (!out) return;
      const O = arc(x, z, out, a0, d, stepFor(out, 0.06));
      addPave(r, ccw([x, z].concat(O)), null, 0, s, sd, 'joint');
      for (let i = 0; i + 3 < O.length; i += 2) { const mx = (O[i] + O[i + 2]) / 2 - x, mz = (O[i + 1] + O[i + 3]) / 2 - z, l = Math.hypot(mx, mz) || 1; back(r, O[i], O[i + 1], O[i + 2], O[i + 3], mx / l, mz / l); }
    }
  }
  // ---- road ends: round, no wider than what they join; the pavement goes round dead ends and width changes, not junctions
  const segs = cuts;
  for (const r of roads) {
    if (due()) yield;
    if (!r.cut || r.gap || !r.seg.length) continue;
    for (const end of [0, 1]) {
      const s = end ? r.seg[r.seg.length - 1] : r.seg[0], x = end ? s.X : s.x, z = end ? s.Z : s.z, fx = end ? s.ux : -s.ux, fz = end ? s.uz : -s.uz;
      if (!r.own && !touches(x, z, x, z, 20)) continue;
      const seen = new Map();
      for (const it of segs.near(x - 1, z - 1, x + 1, z + 1)) {
        if (!it.seg || it.road === r || segDist(it.seg, x, z) > NEAR) continue;
        const o = it.road.p, n = o.length;
        seen.set(it.road, Math.hypot(o[0] - x, o[1] - z) < NEAR || Math.hypot(o[n - 2] - x, o[n - 1] - z) < NEAR ? 1 : 2);
      }
      let arms = 0, wide = 0; for (const [o, k] of seen) { arms += k; wide = Math.max(wide, o.w / 2); }
      const hw = r.w / 2, cap = arms ? Math.min(hw, wide) : hw;
      joint(r, x, z, Math.atan2(fz, fx) - Math.PI / 2, Math.PI, cap, r.paved && arms < 2 ? hw + r.pw : 0, s, 1);
      if (cap < hw - 0.05) addCut(r, rect(x - fx * 0.5, z - fz * 0.5, x, z, -fz, fx, -hw, hw), rect(x - fx * 0.5, z - fz * 0.5, x + fx * GROW, z + fz * GROW, -fz, fx, -hw - GROW, hw + GROW));   // the flat part of a wide road's end
      if (cap < hw - 0.05) for (const sd of [1, -1]) lines.push({ road: r, s, sd, flat: true, ax: x - fz * cap * sd, az: z + fx * cap * sd, bx: x - fz * hw * sd, bz: z + fx * hw * sd, nx: fx, nz: fz });
    }
  }
  // ---- pavements: a band along each side, and footpaths close to a street
  for (const r of roads) if (r.paved && r.cut && !r.gap) for (const s of r.seg) {
    if (due()) yield;
    if (!r.own && !touches(s.x, s.z, s.X, s.Z, 12)) continue;
    const hw = r.w / 2, o = hw + r.pw, nx = -s.uz, nz = s.ux;
    for (const sd of [1, -1]) {
      const mx = nx * (hw + r.pw / 2) * sd, mz = nz * (hw + r.pw / 2) * sd;
      addPave(r, rect(s.x, s.z, s.X, s.Z, nx * sd, nz * sd, hw, o), [s.x + mx, s.z + mz, s.X + mx, s.Z + mz], r.pw / 2, s, sd, 'band');
      back(r, s.x + nx * o * sd, s.z + nz * o * sd, s.X + nx * o * sd, s.Z + nz * o * sd, nx * sd, nz * sd);
      back(r, s.x + nx * hw * sd, s.z + nz * hw * sd, s.x + nx * o * sd, s.z + nz * o * sd, -s.ux, -s.uz);
      back(r, s.X + nx * hw * sd, s.Z + nz * hw * sd, s.X + nx * o * sd, s.Z + nz * o * sd, s.ux, s.uz);
    }
  }
  for (const r of roads) if (r.foot) {
    if (due()) yield;
    r.up = new Set();   // its raised pieces
    const hw = r.w / 2, discs = new Map();
    for (const s of r.seg) {
      if (!r.own && !touches(s.x, s.z, s.X, s.Z, 6)) continue;
      const nx = -s.uz, nz = s.ux, k = Math.max(1, Math.ceil(s.L / step));
      for (let q = 0; q < k; q++) {
        const a = s.L * q / k, b = s.L * (q + 1) / k, m = (a + b) / 2, mx = s.x + s.ux * m, mz = s.z + s.uz * m;
        let best = Infinity, bi = null;   // metres from the nearest paved street's kerb
        for (const it of cuts.near(mx - 8, mz - 8, mx + 8, mz + 8)) { if (!it.seg || !it.road.paved) continue; const d = segDist(it.seg, mx, mz) - it.road.w / 2 - it.road.pw; if (d < best) { best = d; bi = it; } }
        if (best > 2.2) continue;
        let lo = -hw, hi = hw;
        const g = best - hw, e = bi.seg, el = Math.hypot(e[2] - e[0], e[3] - e[1]);
        if (g > 0 && g < 1.2 && Math.abs((e[2] - e[0]) * s.ux + (e[3] - e[1]) * s.uz) / el > 0.9) {   // a sliver of yard between path and pavement: pave it
          if ((e[0] - mx) * nx + (e[1] - mz) * nz > 0) hi += g + 0.15; else lo -= g + 0.15;
        }
        const x = s.x + s.ux * a, z = s.z + s.uz * a, X = s.x + s.ux * b, Z = s.z + s.uz * b;
        const es = bi.road.seg.find(o => o.x === e[0] && o.z === e[1] && o.X === e[2]) || null, ref = es && { road: bi.road, s: es, sd: (mx - es.x) * -es.uz + (mz - es.z) * es.ux >= 0 ? 1 : -1 };
        addPave(r, rect(x, z, X, Z, nx, nz, lo, hi), null, 0, s, 1, 'foot').ref = ref;   // ref: the street whose slabs it carries on
        r.up.add(s.i + ':' + q);
        if (r.own) raised.add(r.id + ':' + s.i + ':' + q);
        back(r, x + nx * hi, z + nz * hi, X + nx * hi, Z + nz * hi, nx, nz); back(r, x + nx * lo, z + nz * lo, X + nx * lo, Z + nz * lo, -nx, -nz);
        back(r, x + nx * lo, z + nz * lo, x + nx * hi, z + nz * hi, -s.ux, -s.uz); back(r, X + nx * lo, Z + nz * lo, X + nx * hi, Z + nz * hi, s.ux, s.uz);
        if (q === 0) corner(s.x, s.z, s, ref); if (q === k - 1) corner(s.X, s.Z, s, ref);
      }
    }
    function corner(x, z, s, ref) { const key = x + '/' + z, o = discs.get(key); if (o) o[3] = s; else discs.set(key, [x, z, s, null, ref]); }
    for (const [x, z, s, s2, ref] of discs.values()) {
      if (s2 && s.ux * s2.ux + s.uz * s2.uz > 0.985) continue;   // (almost) straight on: no joint to fill
      const D = arc(x, z, hw, 0, Math.PI * 2, 0.7); D.length -= 2;
      if (paves.near(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some(it => it.road !== r && holds(it.poly, D, 0.02))) continue;
      addPave(r, ccw(D), null, 0, s, 1, 'disc').ref = ref;
      for (let i = 0, n = D.length; i < n; i += 2) { const j = (i + 2) % n, mx = (D[i] + D[j]) / 2 - x, mz = (D[i + 1] + D[j + 1]) / 2 - z, l = Math.hypot(mx, mz) || 1; back(r, D[i], D[i + 1], D[j], D[j + 1], mx / l, mz / l); }
    }
  }
  const ownPaves = pv.filter(q => q.road.own);
  if (only) return { paves: ownPaves, joints };

  // ---- kerbs: the stretches of a road edge with pavement, and no other road, just outside
  function open(e, want) {   // want = true: pavement outside (kerb); false: nothing outside (back)
    const ox = (e.na ? (e.na[0] + e.nb[0]) / 2 : e.nx) * EPS, oz = (e.na ? (e.na[1] + e.nb[1]) / 2 : e.nz) * EPS;
    const ax = e.ax + ox, az = e.az + oz, bx = e.bx + ox, bz = e.bz + oz, x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
    const inP = [];
    for (const it of paves.near(x0, z0, x1, z1)) { const q = inside(ax, az, bx, bz, it.poly); if (q) { if (!want && q[0] < 0.002 && q[1] > 0.998) return []; inP.push(q); } }
    if (want && !inP.length) return inP;
    let keep = want ? union(inP) : [[0, 1]];
    if (!want) for (const q of inP) keep = take(keep, q);
    if (keep.length) for (const it of cuts.near(x0, z0, x1, z1)) { const q = inside(ax, az, bx, bz, it.poly); if (q) { keep = take(keep, q); if (!keep.length) break; } }
    return keep;
  }
  const kl = [];
  for (const e of lines) {
    if (due()) yield;
    const L = Math.hypot(e.bx - e.ax, e.bz - e.az), dx = (e.bx - e.ax) / L, dz = (e.bz - e.az) / L;
    for (const [a, b] of open(e, true)) if ((b - a) * L > 0.04) kl.push({ e, dx, dz, a: a * L, b: b * L, ta: 0, tb: 0 });
  }
  // ---- rounded corners where two kerb lines meet
  const ends = new Map(), fillets = [], put = (k, at, sg) => {
    const x = k.e.ax + k.dx * at, z = k.e.az + k.dz * at, c = { k, x, z, sg, dx: k.dx * sg, dz: k.dz * sg }, key = Math.round(x) * 1e6 + Math.round(z);
    const l = ends.get(key); if (l) l.push(c); else ends.set(key, [c]); return c;
  };
  const all = []; for (const k of kl) all.push(put(k, k.a, 1), put(k, k.b, -1));
  all.forEach((c, i) => { c.i = i; });
  for (const c of all) for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const o of ends.get((Math.round(c.x) + gx) * 1e6 + Math.round(c.z) + gz) || []) {
    if (due()) yield;
    if (o.i <= c.i || o.k === c.k || Math.hypot(o.x - c.x, o.z - c.z) > 0.15) continue;
    if (c.k.e.nx * o.dx + c.k.e.nz * o.dz < 0.2 || o.k.e.nx * c.dx + o.k.e.nz * c.dz < 0.2) continue;   // only corners that stick out into the road
    const th = Math.acos(Math.max(-1, Math.min(1, c.dx * o.dx + c.dz * o.dz)));
    if (th < 0.35 || th > 2.85) continue;
    const A = c.k.e.road, B = o.k.e.road, h = Math.sin(th / 2), room = Math.min(c.k.b - c.k.a, o.k.b - o.k.a) * 0.48;
    let R = Math.min(A.paved && B.paved ? (Math.max(A.w, B.w) >= 11 ? 3.6 : 3) : 1.1, 1.4 / (1 / h - 1 + 1e-6)), T = R / Math.tan(th / 2);
    if (T > room) { T = room; R = T * Math.tan(th / 2); }
    if (R < 0.3) continue;
    // where the two lines cross (the ends found above sit a hair outside them)
    const cr = c.dx * o.dz - c.dz * o.dx, e1 = c.k.e, e2 = o.k.e, t = ((e2.ax - e1.ax) * o.dz - (e2.az - e1.az) * o.dx) / cr, Px = e1.ax + c.dx * t, Pz = e1.az + c.dz * t;
    let mx = c.dx + o.dx, mz = c.dz + o.dz; const ml = Math.hypot(mx, mz); mx /= ml; mz /= ml;
    const Ox = Px + mx * R / h, Oz = Pz + mz * R / h, a0 = Math.atan2(Pz + c.dz * T - Oz, Px + c.dx * T - Ox), a1 = Math.atan2(Pz + o.dz * T - Oz, Px + o.dx * T - Ox);
    let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    c.k[c.sg > 0 ? 'ta' : 'tb'] = Math.max(c.k[c.sg > 0 ? 'ta' : 'tb'], T);
    o.k[o.sg > 0 ? 'ta' : 'tb'] = Math.max(o.k[o.sg > 0 ? 'ta' : 'tb'], T);
    const pts = arc(Ox, Oz, R, a0, d, stepFor(R, 0.035)), big = arc(Ox, Oz, Math.max(0.05, R - 0.07), a0, d, stepFor(R, 0.1)), cx = Px - mx * 0.06, cz = Pz - mz * 0.06, own = (A.uid <= B.uid ? A : B).own, road = A.w >= B.w ? A : B;
    for (let i = 0; i + 3 < big.length; i += 2) tc.add({ poly: ccw([cx, cz, big[i], big[i + 1], big[i + 2], big[i + 3]]) });
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const tri = ccw([cx, cz, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]]);
      cuts.add({ road, poly: tri });
      if (own) {
        fillets.push({ road, poly: tri });
        arcs.push({ road, own: true, done: true, s: c.k.e.s, sd: c.k.e.sd, ax: pts[i], az: pts[i + 1], bx: pts[i + 2], bz: pts[i + 3], na: [(Ox - pts[i]) / R, (Oz - pts[i + 1]) / R], nb: [(Ox - pts[i + 2]) / R, (Oz - pts[i + 3]) / R] });
      }
    }
  }
  // ---- output
  const kerbs = [];
  for (const k of kl) {
    if (due()) yield;
    const e = k.e; if (!e.road.own) continue;
    const a = k.a + k.ta, b = k.b - k.tb; if (b - a < 0.02) continue;
    const at = splits(a, b), nn = [e.nx, e.nz];
    for (let q = 0; q + 1 < at.length; q++) { const u = at[q], v = at[q + 1];
      kerbs.push({ road: e.road, s: e.s, sd: e.sd, line: !e.flat, t0: u, t1: v, ax: e.ax + k.dx * u, az: e.az + k.dz * u, bx: e.ax + k.dx * v, bz: e.az + k.dz * v, na: nn, nb: nn }); }
  }
  for (const e of arcs) {
    if (due()) yield;
    if (e.done) { kerbs.push(e); continue; }
    if (!e.road.own) continue;
    for (const [a, b] of open(e, true)) {
      if ((b - a) * Math.hypot(e.bx - e.ax, e.bz - e.az) < 0.02) continue;
      const at = t => { const x = e.na[0] + (e.nb[0] - e.na[0]) * t, z = e.na[1] + (e.nb[1] - e.na[1]) * t, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
      kerbs.push({ road: e.road, s: e.s, sd: e.sd, line: false, ax: e.ax + (e.bx - e.ax) * a, az: e.az + (e.bz - e.az) * a, bx: e.ax + (e.bx - e.ax) * b, bz: e.az + (e.bz - e.az) * b, na: at(a), nb: at(b) });
    }
  }
  const tops = [];
  for (const it of allCuts) tc.add({ poly: it.big, seg: it.seg, r: it.r });
  for (const it of ownPaves) {
    if (due()) yield;
    let ps = [it.poly];
    if (it.kind === 'band') {   // short pieces, so the pavement follows the hill
      const s = it.s, hw = it.road.w / 2, nx = -s.uz * it.sd, nz = s.ux * it.sd, at = splits(0, s.L); ps = [];
      for (let q = 0; q + 1 < at.length; q++) { const a = at[q], b = at[q + 1]; ps.push(rect(s.x + s.ux * a, s.z + s.uz * a, s.x + s.ux * b, s.z + s.uz * b, nx, nz, hw + GROW, hw + it.road.pw)); }
    }
    for (const p0 of ps) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < p0.length; i += 2) { x0 = Math.min(x0, p0[i]); x1 = Math.max(x1, p0[i]); z0 = Math.min(z0, p0[i + 1]); z1 = Math.max(z1, p0[i + 1]); }
      // a footpath piece lying wholly on another pavement is not seen
      if ((it.kind === 'foot' || it.kind === 'disc') && paves.near(x0, z0, x1, z1).some(o => o !== it && (o.kind === 'band' || o.kind === 'foot' && it.kind === 'disc') && holds(o.poly, p0, 0.02))) continue;
      let parts = [p0];
      for (const c of tc.near(x0, z0, x1, z1)) { const nx = []; for (const p of parts) for (const q of minus(p, c.poly)) nx.push(q); parts = nx; if (!parts.length) break; }
      for (const p of parts) tops.push({ road: it.road, s: it.s, sd: it.sd, kind: it.kind, ref: it.ref, poly: p });
    }
  }
  // ---- ground-level paths (2026-12-27, the user: "paths that seem to be floating on top of other paths"): all of them are
  // one shape. `edges` is its outline, so no path draws its border across another one
  const pi = new Index(), pe = [];
  for (const r of roads) if (r.path) {
    if (due()) yield;
    const hw = r.w / 2, S = r.seg, lift = (s, q) => r.up && r.up.has(s.i + ':' + q);
    S.forEach((s, n) => {
      if (!r.own && !touches(s.x, s.z, s.X, s.Z, 6)) return;
      const nx = -s.uz, nz = s.ux, k = Math.max(1, Math.ceil(s.L / step));
      for (let q = 0; q < k;) {
        if (lift(s, q)) { q++; continue; }
        let e = q + 1; while (e < k && !lift(s, e)) e++;
        const a = s.L * q / k, b = s.L * e / k, x = s.x + s.ux * a, z = s.z + s.uz * a, X = s.x + s.ux * b, Z = s.z + s.uz * b;
        pi.add({ road: r, poly: rect(x, z, X, Z, nx, nz, -hw, hw) });
        if (r.own) for (const sd of [1, -1]) pe.push({ road: r, ax: x + nx * hw * sd, az: z + nz * hw * sd, bx: X + nx * hw * sd, bz: Z + nz * hw * sd, nx: nx * sd, nz: nz * sd });
        q = e;
      }
      for (const end of [0, 1]) {   // the round joints cft-world draws (disk) at bends and ends
        if (end && n < S.length - 1) continue;
        const o = end ? s : S[n - 1]; if (!end && o && o.ux * s.ux + o.uz * s.uz > 0.985) continue;
        const x = end ? s.X : s.x, z = end ? s.Z : s.z, D = arc(x, z, hw, 0, Math.PI * 2, Math.PI / 4); D.length = 16;
        if (lift(s, end ? k - 1 : 0) || (!end && o && lift(o, Math.max(1, Math.ceil(o.L / step)) - 1))) continue;
        pi.add({ road: r, poly: ccw(D) });
        if (r.own) for (let i = 0; i < 16; i += 2) { const j = (i + 2) % 16, mx = (D[i] + D[j]) / 2 - x, mz = (D[i + 1] + D[j + 1]) / 2 - z, l = Math.hypot(mx, mz) || 1; pe.push({ road: r, ax: D[i], az: D[i + 1], bx: D[j], bz: D[j + 1], nx: mx / l, nz: mz / l }); }
      }
    });
  }
  for (const e of lines) if (e.road.own && !e.road.paved && !e.road.gap && !e.flat) pe.push(e);   // alleys and driveways too
  const inPaths = (e, off) => { const ox = e.nx * off, oz = e.nz * off, ax = e.ax + ox, az = e.az + oz, bx = e.bx + ox, bz = e.bz + oz, l = [];
    for (const it of pi.near(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) { const q = inside(ax, az, bx, bz, it.poly); if (q) l.push([q[0], q[1], it.road]); } return l; };
  const edges = [];
  for (const e of pe) {
    if (due()) yield;
    const L = Math.hypot(e.bx - e.ax, e.bz - e.az); let keep = open(e, false);
    for (const q of inPaths(e, EPS)) { if (!keep.length) break; keep = take(keep, q); }
    for (const [a, b] of keep) { if ((b - a) * L < 0.06) continue; const at = splits(a * L, b * L);
      for (let q = 0; q + 1 < at.length; q++) { const u = at[q] / L, v = at[q + 1] / L; edges.push({ road: e.road, ax: e.ax + (e.bx - e.ax) * u, az: e.az + (e.bz - e.az) * u, bx: e.ax + (e.bx - e.ax) * v, bz: e.az + (e.bz - e.az) * v, nx: e.nx, nz: e.nz }); } }
  }
  const backs = [];
  for (const e of backs0) {
    if (due()) yield;
    const L = Math.hypot(e.bx - e.ax, e.bz - e.az), P = inPaths(e, 0.15), put = (a, b, path) => {
      if ((b - a) * L < 0.02) return;
      const at = splits(a * L, b * L);
      for (let q = 0; q + 1 < at.length; q++) { const u = at[q] / L, v = at[q + 1] / L;
        backs.push({ road: e.road, path, ax: e.ax + (e.bx - e.ax) * u, az: e.az + (e.bz - e.az) * u, bx: e.ax + (e.bx - e.ax) * v, bz: e.az + (e.bz - e.az) * v, nx: e.nx, nz: e.nz }); }
    };
    for (const [a, b] of open(e, false)) {
      if ((b - a) * L < 0.05) continue;
      let rest = [[a, b]];
      for (const [u, v, road] of P) { const n = []; for (const q of rest) { const lo = Math.max(q[0], u), hi = Math.min(q[1], v); if (hi <= lo) { n.push(q); continue; } put(lo, hi, road); if (lo > q[0]) n.push([q[0], lo]); if (hi < q[1]) n.push([hi, q[1]]); } rest = n; }
      for (const q of rest) put(q[0], q[1], null);
    }
  }
  return { tops, kerbs, backs, fillets, joints, paves: ownPaves, raised, edges };
}

// ---------------------------------------------------------------- the way along the streets (toxic round 3, M3)
// The city's streets and paths as one net you can search. The map's lines often cross without a shared point (straight streets
// lose their middle points in the tiles), so every street added is cut where it meets the others. Everything that takes long
// is a generator: the caller (cft-world.js W.wayStep) runs it for a millisecond a frame.
//   const n = net(); for (const _ of n.add(roads)); for (r of n.find(a, b, {car, wall}))   roads: [{ t, w, p: [x, z, ...], br, be }]
const WAY_CAR = { motorway: 0.9, trunk: 0.85, primary: 0.85, secondary: 0.88, tertiary: 0.92, residential: 1, service: 1.7, track: 3 };
// on foot the streets win over a path unless that saves about a quarter: the same way as in a car nearly everywhere, so getting in or
// out does not change the distance (toxic round 4, N10)
const WAY_FOOT = { trunk: 1.4, primary: 1.04, secondary: 1.02, tertiary: 1, residential: 1, service: 1.3, track: 1.3, pedestrian: 1.15, footway: 1.3, cycleway: 1.3, steps: 1.4 };
function net() {
  const C = 32, NC = 4, JOIN = 1.6, KEY = 2e6;
  const cells = new Map(), nodes = new Map(), N = { segs: 0, nodes: 0, version: 0 };
  let run = 0, look = 0;   // run = the search the nodes' notes belong to, look = the pass that has seen a street
  const key = (i, j) => i * KEY + j;
  // lay 1 = the inside of a bridge: it only joins the streets below at its two ends
  function nodeAt(x, z, lay) {
    const ci = Math.floor(x / NC), cj = Math.floor(z / NC); let b = null, bd = JOIN;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = nodes.get(key(ci + i, cj + j)); if (l) for (const n of l) if (n.lay === lay) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n; } } }
    if (b) return b;
    b = { x, z, lay, on: [], run: 0, g: 0, f: 0, from: null, by: null, done: false, tail: null };
    const k = key(ci, cj), l = nodes.get(k); if (l) l.push(b); else nodes.set(k, [b]);
    N.nodes++; return b;
  }
  const along = (s, x, z) => { const d = (x - s.x1) * s.ux + (z - s.z1) * s.uz; return d < 0 ? 0 : d > s.L ? s.L : d; };
  function cut(s, n) {
    for (const c of s.cuts) if (c.n === n) return;
    const d = along(s, n.x, n.z); let i = s.cuts.length; while (i && s.cuts[i - 1].d > d) i--;
    s.cuts.splice(i, 0, { d, n }); n.on.push(s);
  }
  function eachCell(s, pad, fn) {
    const r = C * 0.71 + pad;
    for (let i = Math.floor((Math.min(s.x1, s.x2) - pad) / C); i <= Math.floor((Math.max(s.x1, s.x2) + pad) / C); i++) for (let j = Math.floor((Math.min(s.z1, s.z2) - pad) / C); j <= Math.floor((Math.max(s.z1, s.z2) + pad) / C); j++) {
      const x = (i + 0.5) * C, z = (j + 0.5) * C, d = along(s, x, z);
      if (Math.hypot(s.x1 + s.ux * d - x, s.z1 + s.uz * d - z) <= r) fn(key(i, j));
    }
  }
  function meet(s, q) {
    if (!(s.br || q.br)) {   // two streets crossing
      const D = s.ux * q.uz - s.uz * q.ux;
      if (Math.abs(D) > 0.05) {
        const ox = q.x1 - s.x1, oz = q.z1 - s.z1, a = (ox * q.uz - oz * q.ux) / D, b = (ox * s.uz - oz * s.ux) / D;
        if (a > 0 && a < s.L && b > 0 && b < q.L) { const n = nodeAt(s.x1 + s.ux * a, s.z1 + s.uz * a, 0); cut(s, n); cut(q, n); return; }
      }
    }
    for (const [a, b] of [[s, q], [q, s]]) if (!b.br) for (const n of [a.a, a.b]) {   // one ends on the other
      if (n.lay || n === b.a || n === b.b) continue;
      const d = along(b, n.x, n.z); if (Math.hypot(b.x1 + b.ux * d - n.x, b.z1 + b.uz * d - n.z) < JOIN) cut(b, n);
    }
  }
  N.add = function* (roads) {
    for (const rd of roads) {
      const car = WAY_CAR[rd.t] || 0, foot = WAY_FOOT[rd.t] || 0; if (!car && !foot) continue;
      const p = rd.p, end = (x, z) => !rd.br || !rd.be || Math.hypot(rd.be[0] - x, rd.be[1] - z) < JOIN || Math.hypot(rd.be[2] - x, rd.be[3] - z) < JOIN;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.05) continue;
        const s = { x1, z1, x2, z2, L, ux: (x2 - x1) / L, uz: (z2 - z1) / L, w: rd.w, t: rd.t, car, foot, street: car > 0 && rd.w >= 6, br: !!rd.br, cuts: [], seen: 0, a: null, b: null };
        s.a = nodeAt(x1, z1, end(x1, z1) ? 0 : 1); s.b = nodeAt(x2, z2, end(x2, z2) ? 0 : 1);
        cut(s, s.a); cut(s, s.b); look++;
        eachCell(s, JOIN, k => { const l = cells.get(k); if (l) for (const q of l) if (q.seen !== look) { q.seen = look; meet(s, q); } });
        eachCell(s, 0, k => { const l = cells.get(k); if (l) l.push(s); else cells.set(k, [s]); });
        N.segs++;
        if (!(N.segs & 7)) yield;
      }
    }
    N.version++;
  };
  // the streets around (x, z), nearest first: [{ s, d (metres along it), x, z, off (metres away) }]
  N.near = function (x, z, R, car, max, streetOnly) {
    const out = []; look++;
    for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) for (const s of cells.get(key(i, j)) || []) {
      if (s.seen === look) continue; s.seen = look;
      if (!(car ? s.car : s.foot) || (streetOnly && !s.street)) continue;
      const d = along(s, x, z), px = s.x1 + s.ux * d, pz = s.z1 + s.uz * d, off = Math.hypot(px - x, pz - z);
      if (off <= R) out.push({ s, d, x: px, z: pz, off });
    }
    return out.sort((a, b) => a.off - b.off).slice(0, max || 8);
  };
  // the two neighbours on street s of a place d metres along it (skip = the node you stand on)
  function sides(s, d, skip, fn) {
    let lo = null, hi = null;
    for (const c of s.cuts) { if (c.n === skip) continue; if (c.d <= d) lo = c; else { hi = c; break; } }
    if (lo) fn(lo.n, d - lo.d); if (hi) fn(hi.n, hi.d - d);
  }
  const heap = [];
  function push(n) { let i = heap.length; heap.push([n.f, n]); while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; const t = heap[q]; heap[q] = heap[i]; heap[i] = t; i = q; } }
  function pop() {
    const top = heap[0], e = heap.pop(); if (!heap.length) return top;
    heap[0] = e; for (let i = 0; ;) { let q = 2 * i + 1; if (q >= heap.length) break; if (q + 1 < heap.length && heap[q + 1][0] < heap[q][0]) q++; if (heap[i][0] <= heap[q][0]) break; const t = heap[q]; heap[q] = heap[i]; heap[i] = t; i = q; }
    return top;
  }
  const touch = n => { if (n.run !== run) { n.run = run; n.g = Infinity; n.done = false; n.from = null; n.by = null; n.tail = null; } return n; };
  // The way from a to b -> { pts: [{ x, z, w (street width of the piece that ends here, 0 = a path) }], len, seen } or null.
  // o: { car, R, dir {x, z} = where you are driving (turning round costs extra), wall(x, z, x2, z2) = metres of house between them }. One search at a time (they share the nodes' notes).
  N.find = function* (a, b, o) {
    const kind = o.car ? 'car' : 'foot', low = o.car ? 0.85 : 1, turn = o.car ? 8 : 3, wall = o.wall || (() => 0);
    const cand = (p, R) => N.near(p.x, p.z, R, o.car, 10).map(c => { c.cost = c.off * 1.4 + wall(p.x, p.z, c.x, c.z) * 4; return c; }).sort((q, r) => q.cost - r.cost).slice(0, 6);
    const A = cand(a, o.R || 60), B = cand(b, o.R || 60); if (!A.length || !B.length) return null;
    const my = ++run; heap.length = 0;
    let best = Infinity, last = null, direct = null, seen = 0;
    for (const c of A) for (const e of B) if (c.s === e.s) { const v = c.cost + Math.abs(c.d - e.d) * c.s[kind] + e.cost; if (v < best) { best = v; direct = [c, e]; } }
    for (const e of B) sides(e.s, e.d, null, (n, d) => { touch(n); (n.tail = n.tail || []).push([e, d * e.s[kind] + e.cost]); });
    for (const c of A) sides(c.s, c.d, null, (n, d) => { touch(n); const g = c.cost + d * c.s[kind] + (o.dir && (n.x - c.x) * o.dir.x + (n.z - c.z) * o.dir.z < 0 ? 60 : 0); if (g < n.g) { n.g = g; n.from = null; n.by = c; n.f = g + Math.hypot(b.x - n.x, b.z - n.z) * low; push(n); } });
    while (heap.length) {
      const [f, n] = pop(); if (n.done || f > n.f + 1e-6) continue; if (f >= best) break;
      n.done = true; seen++; if (!(seen % 24)) { yield; if (run !== my) return null; }   // a race was laid meanwhile: ask again
      if (n.tail) for (const [e, d] of n.tail) if (n.g + d < best) { best = n.g + d; last = [n, e]; direct = null; }
      const px = n.from ? n.from.x : n.by.x, pz = n.from ? n.from.z : n.by.z, pl = Math.hypot(n.x - px, n.z - pz) || 1;
      for (const s of n.on) {
        if (!s[kind]) continue; let at = 0; for (const c of s.cuts) if (c.n === n) { at = c.d; break; }
        sides(s, at, n, (m, d) => {
          touch(m); if (m.done) return;
          const mL = Math.hypot(m.x - n.x, m.z - n.z) || 1, cos = ((m.x - n.x) * (n.x - px) + (m.z - n.z) * (n.z - pz)) / mL / pl, g = n.g + d * s[kind] + (cos < 0.8 ? turn : 0);
          if (g < m.g) { m.g = g; m.from = n; m.by = s; m.f = g + Math.hypot(b.x - m.x, b.z - m.z) * low; push(m); }
        });
      }
    }
    if (best === Infinity) return null;
    const wide = s => (s.street ? s.w : 0), pts = [];
    if (direct) pts.push({ x: direct[0].x, z: direct[0].z, w: 0 }, { x: direct[1].x, z: direct[1].z, w: wide(direct[1].s) });
    else {
      let n = last[0]; pts.push({ x: last[1].x, z: last[1].z, w: wide(last[1].s) });
      for (; ;) { if (n.from) { pts.push({ x: n.x, z: n.z, w: wide(n.by) }); n = n.from; } else { pts.push({ x: n.x, z: n.z, w: wide(n.by.s) }, { x: n.by.x, z: n.by.z, w: 0 }); break; } }
      pts.reverse();
    }
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    return { pts, len, seen };
  };
  // Checkpoints of a race: n places along the streets, each seen from the one before (o.see), min..max metres of street apart.
  // o: { n, min, max, car, see(x, z, x2, z2), ok(x, z), score(x, z) (higher = first; left out: at random), rnd, apart }
  N.course = function (x, z, o) {
    const rnd = o.rnd || Math.random, kind = o.car ? 'car' : 'foot', apart = o.apart || 45, clock = root.performance || Date, stop = clock.now() + (o.ms || 9); let tries = 0, long = [];
    const next = (from, spot, min, cps) => {   // every place you reach from here over the streets
      const out = [], put = (s, d, g) => {
        if (g < min || g > o.max || s.br || (o.car && !s.street)) return;
        const px = s.x1 + s.ux * d, pz = s.z1 + s.uz * d, air = Math.hypot(px - from.x, pz - from.z);
        if (air < min * 0.75 || air < g * 0.8 || Math.hypot(px - x, pz - z) < 30 * Math.min(cps.length, 2)) return;
        for (const c of cps) if (Math.hypot(c.x - px, c.z - pz) < apart) return;
        out.push({ x: px, z: pz, s, d, g });
      };
      const walk = (s, d0, g0, d1) => { const L = Math.abs(d1 - d0), q = d1 > d0 ? 1 : -1; for (let v = 4; v < L; v += 8) put(s, d0 + q * v, g0 + v); };
      run++; heap.length = 0;
      sides(spot.s, spot.d, null, (n, d) => { touch(n); if (d < n.g) { n.g = n.f = d; push(n); } walk(spot.s, spot.d, 0, along(spot.s, n.x, n.z)); });
      while (heap.length) {
        const [f, n] = pop(); if (n.done || f > n.g + 1e-6) continue; if (f > o.max) break; n.done = true;
        for (const s of n.on) { if (!s[kind]) continue; const at = along(s, n.x, n.z); sides(s, at, n, (m, d) => { touch(m); walk(s, at, n.g, along(s, m.x, m.z)); if (!m.done && n.g + d < m.g) { m.g = m.f = n.g + d; push(m); } }); }
      }
      const pv = cps.length > 1 ? cps[cps.length - 2] : { x, z }, bend = c => cps.length && Math.abs((c.x - from.x) * (from.z - pv.z) - (c.z - from.z) * (from.x - pv.x)) > 0.5 * Math.hypot(c.x - from.x, c.z - from.z) * Math.hypot(from.x - pv.x, from.z - pv.z);   // round a corner is more fun than straight on
      for (const c of out) c.k = o.score ? o.score(c.x, c.z) : rnd() + (bend(c) ? 0.4 : 0) + (c.s.cuts.some(q => q.n.on.length > 2 && Math.abs(q.d - c.d) < 9) ? 0.6 : 0);   // rather at a crossing: from there you see down more streets
      return out.sort((a, b) => b.k - a.k);
    };
    const go = (from, spot, min, cps) => {
      if (cps.length > long.length) long = cps.slice(); if (cps.length >= o.n) return true;
      let looked = 0;
      for (const c of next(from, spot, min, cps)) {
        if (tries > 160 || looked > 7 || clock.now() > stop) return false;
        if (!o.ok(c.x, c.z) || !o.see(from.x, from.z, c.x, c.z)) continue;
        looked++; tries++; if (go(c, c, min, cps.concat([c]))) return true;
      }
      return false;
    };
    // from where you stand; from a yard or a back alley, where no street is in sight: from the street next to it
    const spots = N.near(x, z, o.car ? 90 : 40, o.car, 3, o.car);
    for (const own of [true, false]) { if (!own && long.length > 1) break; for (const spot of spots) for (const min of [o.min, o.min * 0.6]) { tries = 0; if (go(own ? { x, z } : { x: spot.x, z: spot.z }, spot, min, [])) return long; } }
    return long;
  };
  return N;
}
// The line you follow, from a found way: on foot it runs along the pavement on your side of the street, a car keeps the street.
// o: { from: {x, z}, foot, clear(x, z) }. -> [{x, z}, ...] without the small zigzags.
function wayLine(pts, o) {
  const P = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const a = P[P.length - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.z - a.z) > 0.6) P.push(b); else if (i === pts.length - 1 && P.length > 1) P[P.length - 1] = { x: b.x, z: b.z, w: a.w }; }
  // straight stretches: only their ends
  for (let i = P.length - 2; i > 0; i--) { const a = P[i - 1], b = P[i], c = P[i + 1], L = Math.hypot(c.x - a.x, c.z - a.z) || 1; if (b.w === c.w && Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / L < 0.7 && (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z) > 0) P.splice(i, 1); }
  if (!o.foot || P.length < 2) return P.map(p => ({ x: p.x, z: p.z }));
  let side = 1;
  for (let i = 1; i < P.length; i++) if (P[i].w && Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z) > 3) { side = (P[i].x - P[i - 1].x) * (o.from.z - P[i - 1].z) - (P[i].z - P[i - 1].z) * (o.from.x - P[i - 1].x) < 0 ? -1 : 1; break; }
  const out = [], off = p => (p.w ? p.w / 2 + 1.2 : 0) * side;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], a = P[i - 1], c = P[i + 1], v = (q, r) => { const L = Math.hypot(r.x - q.x, r.z - q.z) || 1; return [-(r.z - q.z) / L, (r.x - q.x) / L]; };
    let dx, dz;
    if (!a || !c) { const n = a ? v(a, p) : v(p, c), k = off(a ? p : c); dx = n[0] * k; dz = n[1] * k; }
    else {
      const n = v(a, p), m = v(p, c), k = off(p), l = off(c), det = n[0] * m[1] - n[1] * m[0];
      if (Math.abs(det) > 0.25) { dx = (k * m[1] - l * n[1]) / det; dz = (l * n[0] - k * m[0]) / det; } else { dx = (n[0] * k + m[0] * l) / 2; dz = (n[1] * k + m[1] * l) / 2; }
      const L = Math.hypot(dx, dz), top = Math.max(Math.abs(k), Math.abs(l)) * 1.6; if (L > top) { dx *= top / L; dz *= top / L; }
    }
    let q = null; for (const k of [1, 0.75, 0.5, 0]) { q = { x: p.x + dx * k, z: p.z + dz * k }; if (!k || !o.clear || o.clear(q.x, q.z)) break; }
    const b = out[out.length - 1]; if (!b || Math.hypot(q.x - b.x, q.z - b.z) > 1) out.push(q);
  }
  for (let i = out.length - 2; i > 0; i--) { const a = out[i - 1], b = out[i], c = out[i + 1]; if ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z) < 0 && Math.min(Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) < 9) out.splice(i, 1); }   // no there-and-back spikes
  return out;
}

root.CFTStreets = { plan, planSteps, minus, inside, area, net, wayLine };
})(typeof window !== 'undefined' ? window : globalThis);
