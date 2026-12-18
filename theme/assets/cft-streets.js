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
   CFTStreets.plan(roads, opts) -> { tops, kerbs, backs, fillets, joints, paves, raised }, for the roads marked `own`.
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
        addPave(r, rect(x, z, X, Z, nx, nz, lo, hi), null, 0, s, 1, 'foot');
        if (r.own) raised.add(r.id + ':' + s.i + ':' + q);
        back(r, x + nx * hi, z + nz * hi, X + nx * hi, Z + nz * hi, nx, nz); back(r, x + nx * lo, z + nz * lo, X + nx * lo, Z + nz * lo, -nx, -nz);
        back(r, x + nx * lo, z + nz * lo, x + nx * hi, z + nz * hi, -s.ux, -s.uz); back(r, X + nx * lo, Z + nz * lo, X + nx * hi, Z + nz * hi, s.ux, s.uz);
        if (q === 0) corner(s.x, s.z, s); if (q === k - 1) corner(s.X, s.Z, s);
      }
    }
    function corner(x, z, s) { const key = x + '/' + z, o = discs.get(key); if (o) o.push(s); else discs.set(key, [x, z, s]); }
    for (const [x, z, s, s2] of discs.values()) {
      if (s2 && s.ux * s2.ux + s.uz * s2.uz > 0.985) continue;   // (almost) straight on: no joint to fill
      const D = arc(x, z, hw, 0, Math.PI * 2, 0.7); D.length -= 2;
      if (paves.near(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some(it => it.road !== r && holds(it.poly, D, 0.02))) continue;
      addPave(r, ccw(D), null, 0, s, 1, 'disc');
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
      for (const p of parts) tops.push({ road: it.road, s: it.s, sd: it.sd, kind: it.kind, poly: p });
    }
  }
  const backs = [];
  for (const e of backs0) {
    if (due()) yield;
    const L = Math.hypot(e.bx - e.ax, e.bz - e.az);
    for (const [a, b] of open(e, false)) {
      if ((b - a) * L < 0.05) continue;
      const at = splits(a * L, b * L);
      for (let q = 0; q + 1 < at.length; q++) { const u = at[q] / L, v = at[q + 1] / L;
        backs.push({ road: e.road, ax: e.ax + (e.bx - e.ax) * u, az: e.az + (e.bz - e.az) * u, bx: e.ax + (e.bx - e.ax) * v, bz: e.az + (e.bz - e.az) * v, nx: e.nx, nz: e.nz }); }
    }
  }
  return { tops, kerbs, backs, fillets, joints, paves: ownPaves, raised };
}

root.CFTStreets = { plan, planSteps, minus, inside, area };
})(typeof window !== 'undefined' ? window : globalThis);
