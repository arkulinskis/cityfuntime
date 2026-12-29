/* City Fun Time: roads on more than one level, bridges and tunnels (2026-12-28, the user: "if there is a bridge over a road,
   the algorithm that builds roads from maps has trouble with that ... think about how we can do tunnels"). No three.js here:
   heights, shapes and queries only, so tools/testing/levels_test.js runs it in node. cft-world.js owns one `create()` per city.

   The ground is a height field: one height per (x, z). Everything that is not on it lives here:
     lift = one piece of a road that leaves the ground { p, w, t, tu (a tunnel), ly (map layer), sub }
   What the map gives: "this line is a bridge / tunnel, layer 2". It never says how high. What we work out (solve):
     1. pieces that share a point are one structure (a viaduct is many pieces, cut again at every map-tile edge)
     2. where a piece meets a road on the ground it stands on the ground (an anchor); elsewhere it hangs in the air
     3. over every road, rail or lower deck it crosses it must be CLEAR metres up; a tunnel must have COVER metres of ground
        over it. No steeper than GRADE from the nearest anchor
     4. between those points it is a taut string (the upper hull): the gentlest line that clears everything
     tunnels are the same thing upside down.
   The ground itself is only touched where the elevation data is wrong (burn): it often has a mound where a bridge was
   removed from it, and a slope where a tunnel mouth should be. */
(function (root) {
'use strict';
const CLEAR = 4.7, CLEAR_PATH = 3.4, SLAB = 0.7;            // deck top over the road below (metres), over a footpath, deck thickness
const HEAD = 4.4, COVER = 5, COVER_MIN = 3.7, ROOF = 0.45;  // tunnel: free height, floor under the ground, the least that still gets a roof, roof thickness
const GRADE = 0.17, STEP = 3, B = 25, HUMP = 0.7;
const key = (i, j) => i * 1e6 + j, TURN = Math.PI / 6;

function create(o) {   // o: { ground(x, z), known(x, z), cap(x, z, y) lowers the terrain grid node there, GS }
  const segs = new Map(), nodes = new Map(), lifts = [], walls = new Map(), L = { lifts, solves: 0, ms: 0, burned: 0, dirty: false };
  const fresh = new Set();
  function put(map, x0, z0, x1, z1, it) { for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) { const k = key(i, j), l = map.get(k); if (l) l.push(it); else map.set(k, [it]); } }
  const cell = (map, x, z) => map.get(key(Math.floor(x / B), Math.floor(z / B)));
  function nodeAt(x, z) {
    const ci = Math.round(x), cj = Math.round(z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = nodes.get(key(ci + i, cj + j)); if (l) for (const n of l) if (Math.abs(n.x - x) < 0.3 && Math.abs(n.z - z) < 0.3) return n; }
    const n = { x, z, on: [], gr: [], y: NaN, fix: false }, k = key(ci, cj), l = nodes.get(k); if (l) l.push(n); else nodes.set(k, [n]);
    return n;
  }
  const rank = r => r.lift ? r.ly : 0;
  function measure(r) { const p = r.p; r.cum = [0]; for (let i = 2; i < p.length; i += 2) r.cum.push(r.cum[r.cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); r.len = r.cum[r.cum.length - 1]; }
  function at(r, s) { const p = r.p, c = r.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++; const l = c[i] - c[i - 1] || 1, t = Math.max(0, Math.min(1, (s - c[i - 1]) / l)), dx = p[2 * i] - p[2 * i - 2], dz = p[2 * i + 1] - p[2 * i - 1]; return [p[2 * i - 2] + dx * t, p[2 * i - 1] + dz * t, dx / l, dz / l]; }
  function where(r, x, z) {   // the nearest point of line r: [metres along it, distance]
    const p = r.p; let bs = 0, bd = Infinity;
    for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, q = dx * dx + dz * dz; let t = q ? ((x - ax) * dx + (z - az) * dz) / q : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - ax - t * dx, z - az - t * dz); if (d < bd) { bd = d; bs = r.cum[i / 2 - 1] + t * Math.sqrt(q); } }
    return [bs, bd];
  }

  // The roads of a map tile. box = the tile's square: a lifted line that ends outside it was cut there and goes on next door.
  // road: { p, w, t, drive (cars or trains use it), br, tu, ly, sub }; the lifted ones get heights
  L.add = function (roads, box) {
    const news = [];
    for (const r of roads) {
      if (r.p.length < 4) continue;
      measure(r); if (r.len < 0.05) continue;
      r.lift = !!(r.br || r.tu); r.box = box;
      if (r.lift) { if (!r.ly) r.ly = r.tu ? -1 : 1; r.x = []; r.at = []; r.S = null; lifts.push(r); fresh.add(r); }
      for (let i = 2; i < r.p.length; i += 2) news.push({ r, x1: r.p[i - 2], z1: r.p[i - 1], x2: r.p[i], z2: r.p[i + 1], s: r.cum[i / 2 - 1] });
      const ends = [0, r.p.length - 2];
      if (r.lift) for (let i = 0; i < r.p.length; i += 2) { const n = nodeAt(r.p[i], r.p[i + 1]); n.on.push([r, r.cum[i / 2]]); r.at.push([r.cum[i / 2], n]); }
      else for (const e of ends) nodeAt(r.p[e], r.p[e + 1]).gr.push([r, e ? r.len : 0]);
    }
    for (const g of news) {
      const seen = new Set(), x0 = Math.min(g.x1, g.x2) - 1, x1 = Math.max(g.x1, g.x2) + 1, z0 = Math.min(g.z1, g.z2) - 1, z1 = Math.max(g.z1, g.z2) + 1;
      for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) for (const q of segs.get(key(i, j)) || []) {
        if (seen.has(q) || q.r === g.r || (!q.r.lift && !g.r.lift)) continue; seen.add(q);
        const ax = g.x2 - g.x1, az = g.z2 - g.z1, bx = q.x2 - q.x1, bz = q.z2 - q.z1, d = ax * bz - az * bx, sin = Math.abs(d) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1);
        if (sin < 0.05) continue;
        const t = ((q.x1 - g.x1) * bz - (q.z1 - g.z1) * bx) / d, u = ((q.x1 - g.x1) * az - (q.z1 - g.z1) * ax) / d;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const sg = g.s + t * Math.hypot(ax, az), sq = q.s + u * Math.hypot(bx, bz);
        for (const [a, sa, b, sb] of [[g.r, sg, q.r, sq], [q.r, sq, g.r, sg]]) if (a.lift && (a.tu ? rank(b) > rank(a) : rank(b) < rank(a))) { a.x.push({ s: sa, o: b, so: sb, sin }); fresh.add(a); }
      }
      const m = g.r.w / 2 + 4; put(segs, x0 - m, z0 - m, x1 + m, z1 + m, g);   // found from anywhere on the road, not just near its middle line
    }
    if (fresh.size) L.dirty = true;
    return L;
  };
  // the terrain under something that was still open has arrived
  L.wake = function () { for (const r of lifts) if (r.open) { fresh.add(r); L.dirty = true; } };

  function outside(r, n) { const b = r.box; return b && (n.x < b[0] || n.x > b[2] || n.z < b[1] || n.z > b[3]); }
  function stitch(r) {   // an end cut at the tile's edge goes on along the line of the tile next door
    for (const [, n] of [r.at[0], r.at[r.at.length - 1]]) {
      if (n.tied || !outside(r, n)) continue;
      for (const g of cell(segs, n.x, n.z) || []) { const q = g.r; if (!q.lift || q === r || !q.tu !== !r.tu || q.box === r.box) continue; const [qs, d] = where(q, n.x, n.z); if (d > 1.3) continue;
        n.tied = true; if (!q.at.some(e => e[1] === n)) { n.on.push([q, qs]); q.at.push([qs, n]); q.at.sort((a, b) => a[0] - b[0]); fresh.add(q); } break; }
    }
  }
  function lineY(r, s) { const S = r.S, Y = r.Y; if (!S) return NaN; let a = 0, b = S.length - 1; if (s <= S[0]) return Y[0]; if (s >= S[b]) return Y[b]; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } const l = S[b] - S[a]; return l > 0 ? Y[a] + (Y[b] - Y[a]) * (s - S[a]) / l : Y[a]; }
  L.lineY = lineY; L.at = at; L.where = where;
  // height of lifted road r at (x, z): the road surface without its asphalt's few centimetres
  L.y = function (r, x, z) { if (!r.S || r.flat) return o.ground(x, z); let y = NaN; eachAt(x, z, 0.3, (q, h) => { if (q === r) y = h; }); if (y !== y) y = lineY(r, where(r, x, z)[0]); return r.tu ? y : Math.max(y, o.ground(x, z)); };

  // ground nodes in a strip along the line (x1, z1, y1) -> (x2, z2, y2) come down to it
  // (past: how far beyond its ends; a tunnel mouth needs a whole grid square, or the first point inside stands up in front of it)
  // the street next to it keeps its height (it often runs along the top of the bank)
  function others(own, x, z) { for (const g of cell(segs, x, z) || []) { const q = g.r; if (q === own || q.lift || !q.drive) continue; const [sq, d] = where(q, x, z), a = at(q, sq), b = at(own, where(own, x, z)[0]); if (d < q.w / 2 + 1 && o.ground(a[0], a[1]) - o.ground(b[0], b[1]) > 2) return true; } return false; }
  function burn(own, x1, z1, y1, x2, z2, y2, hw, past) {
    const G = o.GS, dx = x2 - x1, dz = z2 - z1, q = dx * dx + dz * dz; if (q < 1) return;
    for (let i = Math.floor((Math.min(x1, x2) - hw) / G); i <= Math.ceil((Math.max(x1, x2) + hw) / G); i++) for (let j = Math.floor((Math.min(z1, z2) - hw) / G); j <= Math.ceil((Math.max(z1, z2) + hw) / G); j++) {
      const x = i * G, z = j * G, t = ((x - x1) * dx + (z - z1) * dz) / q, e = 3 / Math.sqrt(q); if (t < -(past || 3) / Math.sqrt(q) || t > 1 + e) continue;
      const c = Math.max(0, Math.min(1, t)); const d = Math.hypot(x - x1 - t * dx, z - z1 - t * dz); if (d > hw || (d > own.w / 2 + 0.5 && others(own, x, z))) continue;
      if (o.cap(i, j, y1 + (y2 - y1) * c)) { L.burned++; L.cut = L.cut || [Infinity, Infinity, -Infinity, -Infinity]; const b = L.cut; b[0] = Math.min(b[0], x - G); b[1] = Math.min(b[1], z - G); b[2] = Math.max(b[2], x + G); b[3] = Math.max(b[3], z + G); }
    }
  }
  // the mound the elevation data leaves under a bridge, on the road that runs through there
  function mound(r, c) {
    const q = c.o; if (q.lift || !q.drive || c.done) return;
    const R = Math.min(45, r.w / 2 / Math.max(0.3, c.sin) + 14), s1 = Math.max(0, c.so - R), s2 = Math.min(q.len, c.so + R);
    const A = at(q, s1), E = at(q, s2); if (!o.known(A[0], A[1]) || !o.known(E[0], E[1]) || s2 - s1 < 8) return;
    c.done = true;
    const ya = o.ground(A[0], A[1]), ye = o.ground(E[0], E[1]); let top = 0;
    for (let s = s1; s <= s2; s += 3) { const m = at(q, s); top = Math.max(top, o.ground(m[0], m[1]) - ya - (ye - ya) * (s - s1) / (s2 - s1)); }
    if (top < HUMP) return;
    for (let s = s1; s < s2 - 0.1; s += 10) { const e = Math.min(s2, s + 10), P = at(q, s), Q = at(q, e - 0.01), y = v => ya + (ye - ya) * (v - s1) / (s2 - s1); burn(q, P[0], P[1], y(s), Q[0], Q[1], y(e), q.w / 2 + 3.2); }
  }
  function anchor(n) {   // where the structure stands on the ground
    if (n.fix) return;
    const g = o.ground(n.x, n.z); n.y = g; n.fix = true;
    if (!n.on.some(e => e[0].tu)) {
      // a bridge's pavement that ends over a tunnel's open ramp: the ground there is the bottom of the trench, it starts at the street beside it
      let top = -Infinity; for (const { r: q } of cell(segs, n.x, n.z) || []) if (q.tu && where(q, n.x, n.z)[1] < q.w / 2 + 1.5) { for (const d of [3, 5, 7]) for (let i = 0; i < 12; i++) { const x = n.x + Math.cos(i * TURN) * d, z = n.z + Math.sin(i * TURN) * d; if (o.known(x, z)) top = Math.max(top, o.ground(x, z)); } break; }
      if (top - g > 3) { n.y = top; n.up = true; return; }
      // the data ends the deck partway up a bank: the bank is filled up under the last metres of the deck (what an abutment is),
      // else the steep grid square the end stands in is half a metre of doorstep. Never on a street that runs through there
      if (!o.raise) return;
      for (const [r, s] of n.gr) {
        if (r.len < o.GS * 2) continue;
        const p = d => { const m = at(r, s ? r.len - d : d); return o.known(m[0], m[1]) ? o.ground(m[0], m[1]) : NaN; }, a = p(o.GS), b = p(o.GS * 2);
        if (!(p(1) - g > 0.4)) continue;
        const y = Math.min(a, a - Math.max(0, b - a)), m = at(r, s ? r.len - 1 : 1), ux = m[0] - n.x, uz = m[1] - n.z, G = o.GS; if (!(y - g > 0.25) || y - g > 4) continue;
        for (let k = 0; k < 24; k++) {   // in small lifts, never over the deck's own end: the end comes up with the bank it stands on
        const top = Math.min(y, o.ground(n.x, n.z) + 0.03); let more = false;
        for (let i = Math.floor(n.x / G) - 2; i <= Math.ceil(n.x / G) + 2; i++) for (let j = Math.floor(n.z / G) - 2; j <= Math.ceil(n.z / G) + 2; j++) {
          const x = i * G - n.x, z = j * G - n.z, l = Math.hypot(ux, uz) || 1, t = (x * ux + z * uz) / l, d = Math.abs(x * uz - z * ux) / l;
          if (t > 0.5 || t < -G * 1.45 || d > r.w / 2 + G * 0.9) continue;
          if ((cell(segs, i * G, j * G) || []).some(({ r: q }) => q !== r && !q.lift && where(q, i * G, j * G)[1] < q.w / 2 + 3)) continue;
          if (o.raise(i, j, top)) { more = true; const c = L.cut = L.cut || [Infinity, Infinity, -Infinity, -Infinity]; c[0] = Math.min(c[0], i * G - G); c[1] = Math.min(c[1], j * G - G); c[2] = Math.max(c[2], i * G + G); c[3] = Math.max(c[3], j * G + G); }
        }
        if (!more) break;
        }
        n.y = o.ground(n.x, n.z);
      }
      return;
    }
    // a tunnel mouth: the data has a slope where a wall should be; the road comes in level with where it is a few metres out
    for (const [r, s] of n.gr) {
      if (!r.drive || r.len < 4) continue;
      const far = Math.min(r.len, 16), q = at(r, s ? r.len - far : far); let lo = g; if (!o.known(q[0], q[1])) continue;
      for (let d = 4; d <= far; d += 3) { const m = at(r, s ? r.len - d : d); lo = Math.min(lo, o.ground(m[0], m[1])); }
      const qy = Math.min(o.ground(q[0], q[1]), lo + far * 0.12);
      if (g - lo > 0.4) { n.y = Math.min(n.y, lo); burn(r, n.x, n.z, lo, q[0], q[1], Math.max(lo, qy), r.w / 2 + 4.5, 8); }
    }
  }

  function hull(pts) {   // the taut string over the points: from the first to the last, never under one
    const h = [];
    for (const p of pts) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[1] - a[1]) * (p[0] - a[0]) <= (p[1] - a[1]) * (b[0] - a[0]) + 1e-9) h.pop(); else break; } h.push(p); }
    return h;
  }
  // Works out every structure with something new. Returns the boxes [x0, z0, x1, z1] of the map that look different now.
  L.solve = function () {
    if (!fresh.size) { L.dirty = false; return []; }
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0, seen = new Set(), comps = [];
    for (const r of [...fresh]) stitch(r);
    for (const r0 of fresh) {
      if (seen.has(r0)) continue;
      const comp = [], st = [r0]; seen.add(r0);
      while (st.length) { const r = st.pop(); comp.push(r); stitch(r); for (const [, n] of r.at) for (const [q] of n.on) if (!seen.has(q)) { seen.add(q); st.push(q); } }
      comps.push(comp);
    }
    fresh.clear(); L.dirty = false; L.cut = null;
    const all = [].concat(...comps), out = [];
    for (const r of all) { r.was = r.S ? [0, 0.25, 0.5, 0.75, 1].map(k => lineY(r, k * r.len)) : null; r.wasFlat = r.flat; r.flat = false; r.open = false; if (!r.tu) for (const c of r.x) mound(r, c); }
    for (const comp of comps) for (const r of comp) {
      for (const [, n] of r.at) {
        if (n.fix) continue;
        const end = n.on.length === 1 && (n === r.at[0][1] || n === r.at[r.at.length - 1][1]);
        if (!n.gr.length && (!end || outside(r, n))) { if (end) r.open = true; continue; }
        if (o.known(n.x, n.z)) anchor(n); else r.open = true;
      }
    }
    for (const comp of comps) for (const r of comp) for (const [, n] of r.at) if (n.fix && !n.up) { const g = o.ground(n.x, n.z); if (Math.abs(g - n.y) < 1.5) n.y = g; }   // the ground may have come down since: no doorstep
    for (let round = 0; round < 4; round++) {
      for (const comp of comps) relax(comp, comp[0].tu ? -1 : 1);
      if (!all.some(r => r.x.some(c => c.o.lift))) break;   // nothing crosses another lifted road: once is enough
    }
    for (const comp of comps) {
      if (comp[0].tu) {   // a tunnel that never gets under the ground is drawn on it (flat map, no elevation data)
        let deep = false; for (const r of comp) for (let s = 0; s <= r.len; s += 4) { const m = at(r, s); if (o.ground(m[0], m[1]) - lineY(r, s) > COVER_MIN) { deep = true; break; } }
        if (!deep) for (const r of comp) r.flat = true;
      }
      for (const r of comp) {
        shape(r);
        const now = [0, 0.25, 0.5, 0.75, 1].map(k => lineY(r, k * r.len));
        if (!r.was || r.wasFlat !== r.flat || now.some((y, i) => Math.abs(y - r.was[i]) > 0.06)) out.push(r.bb);
      }
    }
    // the sides know their neighbours only when all heights are there
    for (const r of all) sides(r);
    if (L.cut) out.push(L.cut);
    L.solves++; if (t0) L.ms += performance.now() - t0;
    return out;
  };

  function relax(comp, sg) {   // sg 1 = decks (lowest line over what is below), -1 = tunnels (the same, upside down)
    const ns = new Set(), chains = [];
    for (const r of comp) for (const e of r.at) ns.add(e[1]);
    // how far from the nearest anchor: caps what the grade allows
    const heap = []; for (const n of ns) { n.cap = n.fix ? sg * n.y : Infinity; n.far = n.fix ? 0 : Infinity; if (n.fix) heap.push(n); }
    for (let i = 0; i < heap.length && i < 20000; i++) { const n = heap[i]; for (const [r, s] of n.on) for (const [s2, m] of r.at) { const c = n.cap + GRADE * Math.abs(s2 - s); const f = n.far + Math.abs(s2 - s); if (c < m.cap - 0.01 || f < m.far - 0.05) { m.cap = Math.min(m.cap, c); m.far = Math.min(m.far, f); heap.push(m); } } }
    for (const r of comp) {
      const lo = [], capAt = s => { let c = Infinity; for (const [s2, n] of r.at) c = Math.min(c, n.cap + GRADE * Math.abs(s - s2)); return c; }, farAt = s => { let c = Infinity; for (const [s2, n] of r.at) c = Math.min(c, n.far + Math.abs(s - s2)); return c; };
      const add = (s, v) => { s = Math.max(0, Math.min(r.len, s)); if (v === v) lo.push([s, Math.min(v, capAt(s))]); };
      const n = Math.max(1, Math.round(r.len / 6));
      for (let i = 0; i <= n; i++) { const s = r.len * i / n, m = at(r, s); if (!o.known(m[0], m[1])) continue; const g = o.ground(m[0], m[1]); if (sg > 0) add(s, g + 0.04); else if (farAt(s) > 25) add(s, COVER - g); }   // near its mouths a tunnel follows its own line: what is not covered there is an open ramp
      for (const c of r.x) {
        const q = c.o, m = at(r, c.s); if (!q.lift && !o.known(m[0], m[1])) continue; if (q.lift && !q.S) continue;
        if (sg > 0 && q.tu && (q.flat || o.ground(m[0], m[1]) - lineY(q, c.so) > COVER_MIN)) continue;   // a tunnel with a roof is nothing to clear, its open ramp is
        const base = q.lift && !q.flat ? lineY(q, c.so) : o.ground(m[0], m[1]), v = sg > 0 ? base + (q.drive ? CLEAR : CLEAR_PATH)   : (q.lift ? COVER : COVER_MIN + 0.2) - base, half = Math.min(30, q.w / 2 / Math.max(0.25, c.sin) + 1);
        add(c.s - half, v); add(c.s + half, v);
      }
      lo.sort((a, b) => a[0] - b[0]);
      r.lo = lo; r.ch = [];
      for (let i = 0; i + 1 < r.at.length; i++) { const [sa, a] = r.at[i], [sb, b] = r.at[i + 1]; if (sb - sa < 0.01) continue; const ch = { r, a, b, sa, sb, pts: lo.filter(p => p[0] > sa + 0.05 && p[0] < sb - 0.05) }; r.ch.push(ch); chains.push(ch); }
      for (const [s, nd] of r.at) for (const p of lo) if (Math.abs(p[0] - s) < 0.05) nd.lo = Math.max(nd.lo == null ? -Infinity : nd.lo, p[1]);
    }
    const list = [...ns]; let mean = 0, cnt = 0; for (const n of list) if (n.fix) { mean += sg * n.y; cnt++; }
    mean = cnt ? mean / cnt : 0;
    for (const n of list) { n.v = n.fix ? sg * n.y : Math.max(n.y === n.y ? sg * n.y : n.cap < 1e9 ? Math.min(mean, n.cap) : -1e9, n.lo == null ? -1e9 : n.lo); n.cs = []; }
    for (const c of chains) { c.a.cs.push(c); c.b.cs.push(c); }
    const run = c => hull([[c.sa, c.a.v], ...c.pts, [c.sb, c.b.v]]);
    for (let it = 0; it < 80; it++) {
      let worst = 0;
      for (const n of list) {
        if (n.fix || !n.cs.length) continue;
        let a = 0, w = 0; for (const c of n.cs) { const h = run(c), q = c.a === n ? h[1] : h[h.length - 2], d = Math.max(0.5, Math.abs(q[0] - (c.a === n ? c.sa : c.sb))); a += q[1] / d; w += 1 / d; }
        const v = Math.max(a / w, n.lo == null ? -1e9 : n.lo); worst = Math.max(worst, Math.abs(v - n.v)); n.v = v;
      }
      if (worst < 0.01) break;
    }
    for (const n of list) { if (!n.fix) n.y = sg * n.v; n.lo = null; }
    for (const r of comp) {
      const S = [], Y = []; for (const c of r.ch) for (const [s, v] of run(c)) { if (S.length && s - S[S.length - 1] < 1e-6) continue; S.push(s); Y.push(sg * v); }
      if (!S.length) { S.push(0); Y.push(r.at[0][1].y); } r.S = S; r.Y = Y;
    }
  }

  // cross-sections every few metres: x, z on the centre line, n = to its left (longer at a bend, so the edges meet), y
  function shape(r) {
    const p = r.p, n = p.length / 2, st = [], dir = i => { const x = p[2 * i + 2] - p[2 * i], z = p[2 * i + 3] - p[2 * i + 1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    let bx = [Infinity, Infinity, -Infinity, -Infinity];
    const normal = (i) => {   // at vertex i, also looking at the piece that carries on from this one
      let a = i > 0 ? dir(i - 1) : null, b = i < n - 1 ? dir(i) : null;
      if (!a || !b) { const nd = nodeAt(p[2 * i], p[2 * i + 1]), next = nd.on.filter(e => e[0] !== r && e[0].w === r.w); if (next.length === 1) { const [q, s] = next[0]; if (s < 0.01) { const m = at(q, 0.01); if (!b) b = [m[2], m[3]]; } else if (s > q.len - 0.01) { const m = at(q, q.len); if (!a) a = [m[2], m[3]]; } } }
      if (!a) a = b; if (!b) b = a;
      let x = -(a[1] + b[1]), z = a[0] + b[0], l = Math.hypot(x, z); if (l < 0.2) return [-b[1], b[0]]; x /= l; z /= l; const c = Math.max(0.6, x * -b[1] + z * b[0]); return [x / c, z / c];
    };
    for (let i = 0; i + 1 < n; i++) {
      const l = r.cum[i + 1] - r.cum[i]; if (l < 0.01) continue;
      const N = [normal(i), normal(i + 1)], [ux, uz] = dir(i), k = Math.max(1, Math.round(l / STEP));
      for (let q = st.length ? 1 : 0; q <= k; q++) { const t = q / k, x = p[2 * i] + (p[2 * i + 2] - p[2 * i]) * t, z = p[2 * i + 1] + (p[2 * i + 3] - p[2 * i + 1]) * t, s = r.cum[i] + l * t, nn = q === 0 ? N[0] : q === k ? N[1] : [-uz, ux];
        st.push({ x, z, s, nx: nn[0], nz: nn[1], y: lineY(r, s) }); }
    }
    const hw = r.w / 2;
    for (const c of st) {
      const g = d => o.ground(c.x + c.nx * d, c.z + c.nz * d); c.gl = g(hw); c.gr = g(-hw); c.g = o.ground(c.x, c.z);
      if (r.tu) { c.low = c.g; for (const e of [-1.6, 0, 1.6]) for (const d of [-hw - 0.4, -hw / 2, 0, hw / 2, hw + 0.4]) c.low = Math.min(c.low, o.ground(c.x + c.nx * d - c.nz * e, c.z + c.nz * d + c.nx * e)); c.gl = Math.max(c.gl, g(hw + 0.5)); c.gr = Math.max(c.gr, g(-hw - 0.5)); } else c.y = Math.max(c.y, c.g);
      bx[0] = Math.min(bx[0], c.x - hw - 2); bx[1] = Math.min(bx[1], c.z - hw - 2); bx[2] = Math.max(bx[2], c.x + hw + 2); bx[3] = Math.max(bx[3], c.z + hw + 2);
    }
    r.st = st; r.bb = bx; r.parts = [];
    for (let i = 0; i + 1 < st.length; i++) { const a = st[i], b = st[i + 1]; r.parts.push({ i, a, b, roof: !r.tu ? 0 : Math.min(a.low - a.y, b.low - b.y) >= COVER_MIN ? 1 : 0 }); }
    if (r.tu) for (const c of st) c.top = Math.min(c.y + HEAD, c.low - ROOF);
  }
  // the lifted road (same kind) at (x, z) whose surface is within m metres of y, not r itself
  function beside(r, x, z, y, m) { for (const g of cell(segs, x, z) || []) { const q = g.r; if (!q.lift || q === r || q.flat || !q.S || !q.tu !== !r.tu) continue; const [s, d] = where(q, x, z); if (s > 0.3 && s < q.len - 0.3 && d < q.w / 2 - 0.05 && Math.abs(lineY(q, s) - y) < m) return q; } return null; }
  function sides(r) {
    if (r.wl) for (const w of r.wl) w.off = true;
    r.wl = []; r.piers = [];
    if (r.flat) return;
    const hw = r.w / 2, wall = (x1, z1, x2, z2, y0, y1, nx, nz) => { const w = { x1, z1, x2, z2, y0, y1, nx, nz }; r.wl.push(w); put(walls, Math.min(x1, x2) - 2, Math.min(z1, z2) - 2, Math.max(x1, x2) + 2, Math.max(z1, z2) + 2, w); };
    for (const q of r.parts) {
      const { a, b } = q; q.side = [0, 0];
      for (const k of [0, 1]) {
        const d = k ? -1 : 1, ax = a.x + a.nx * hw * d, az = a.z + a.nz * hw * d, bx = b.x + b.nx * hw * d, bz = b.z + b.nz * hw * d, mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (a.y + b.y) / 2;
        const ox = (a.nx + b.nx) / 2 * d, oz = (a.nz + b.nz) / 2 * d, ga = k ? a.gr : a.gl, gb = k ? b.gr : b.gl;
        const join = [0.5, 1.6].some(e => beside(r, mx + ox * e, mz + oz * e, my, 1.4)) || beside(r, mx - ox * 0.3, mz - oz * 0.3, my, 0.5);
        if (join) continue;
        if (r.tu) { const top = q.roof ? my + HEAD : Math.max(ga, gb); if (top - my > 0.3) { q.side[k] = 1; wall(ax, az, bx, bz, my - 1, q.roof ? top : top + 0.2, -ox, -oz); } }
        else { const up = my - Math.min(ga, gb); if (up > 0.7) { q.side[k] = 1; wall(ax, az, bx, bz, my - 0.4, my + 1, -ox, -oz); if (up < SLAB + 2) wall(ax + ox * 0.2, az + oz * 0.2, bx + ox * 0.2, bz + oz * 0.2, Math.min(ga, gb) - 1, my - 0.5, ox, oz); } else if (up > 0.12) q.side[k] = 2; }
      }
    }
    if (r.tu) return;
    // piers: about every 22 m, moved along (or left out) when a road, a rail or a lower deck is in the way
    const free = (x, z) => { for (const g of cell(segs, x, z) || []) { const q = g.r; if (q === r) continue; const [s, d] = where(q, x, z); if (q.tu && !q.flat && o.ground(x, z) - lineY(q, s) > COVER_MIN) continue; if (d < q.w / 2 + 0.9 && (!q.lift || lineY(q, s) < lineY(r, where(r, x, z)[0]) - 1.5)) return false; } return !o.blocked || !o.blocked(x, z); };
    const cols = r.w >= 8 ? [-0.3, 0.3] : [0];
    for (let s = 11; s < r.len - 3; s += 22) for (const e of [0, 3, -3, 6, -6, 9, -9]) {
      const v = s + e; if (v < 2 || v > r.len - 2) continue;
      const [x, z, ux, uz] = at(r, v), y = lineY(r, v) - SLAB, P = cols.map(c => [x - uz * r.w * c, z + ux * r.w * c]);
      if (P.some(q => y - o.ground(q[0], q[1]) < 1.7)) break;
      if (!P.every(q => free(q[0], q[1]))) continue;
      const R = r.w >= 8 ? 0.55 : 0.38;
      r.piers.push({ x, z, ux, uz, y, R, w: r.w, cols: P.map(q => [q[0], q[1], o.ground(q[0], q[1])]) });
      for (const q of P) { const g = o.ground(q[0], q[1]); wall(q[0] - 0.01, q[1], q[0] + 0.01, q[1], g - 1, y, 0, 0); }
      break;
    }
  }

  // ---- queries
  // every lifted road over or under (x, z), once each: fn(road, its height there, metres along it, distance to its middle line).
  // On the inside of a bend two pieces of a road claim the same spot, a few metres apart along it: their heights are blended there
  // (1.5 m wide), or your feet would jump from one to the other.
  function eachAt(x, z, pad, fn) {
    const l = cell(segs, x, z); if (!l) return; let hit = null;
    for (const g of l) {
      const r = g.r; if (!r.lift || r.flat || !r.S) continue;
      const dx = g.x2 - g.x1, dz = g.z2 - g.z1, q = dx * dx + dz * dz; let t = q ? ((x - g.x1) * dx + (z - g.z1) * dz) / q : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - g.x1 - t * dx, z - g.z1 - t * dz); if (d > r.w / 2 + pad + 1.5) continue;
      const s = g.s + t * Math.sqrt(q); let h = hit && hit.find(e => e.r === r); if (!h) (hit = hit || []).push(h = { r, d: Infinity, s: 0, l: [] }); h.l.push([d, s]); if (d < h.d) { h.d = d; h.s = s; }
    }
    if (hit) for (const h of hit) {
      if (h.d > h.r.w / 2 + pad) continue; let y = 0, w = 0;
      for (const [d, s] of h.l) { const k = 1.5 - (d - h.d); if (k > 0 && Math.abs(s - h.s) < 25) { y += k * lineY(h.r, s); w += k; } }
      fn(h.r, y / w, h.s, h.d);
    }
  }
  L.eachAt = eachAt;
  const roofed = (r, s) => { const P = r.parts; let a = 0, b = P.length - 1; while (a < b) { const m = (a + b) >> 1; if (P[m].b.s < s) a = m + 1; else b = m; } return P[a] && P[a].roof ? P[a] : null; };
  L.any = () => lifts.length > 0;
  // What is at (x, z) for feet at height y (null = seen from the sky): { y, r } = the deck or tunnel floor to stand on, or null = the ground.
  L.floor = function (x, z, y, g) {
    let best = null, by = -1e9; const feet = y == null ? null : y - 0.6;   // a tunnel mouth beside the start of a bridge: the one nearer to your feet wins
    const wins = h => !best || (feet == null ? h > by : Math.abs(h - feet) < Math.abs(by - feet));
    eachAt(x, z, 0.15, (r, h, s) => {
      if (r.tu) { const c = roofed(r, s); if (c ? y != null && y < g - 1.3 && y < Math.min(c.a.top, c.b.top) + 1 && y > h - 2.5 : h < g + 0.4) { if (!best || (best.r.tu ? by <= h : wins(h))) { best = { y: h, r, s, roof: !!c }; by = h; } } }
      else if (h > g + 0.03 && (y == null || y > h - 0.2) && (best && best.r.tu ? wins(h) : h > by)) { best = { y: h, r, s }; by = h; }
    });
    if (best) {   // e = metres to where it meets the ground; there: (ex, ez), your own spot moved along the road to its end, and ey, the road's height
      const r = best.r, a = r.at[0][1].gr.length ? best.s : 9, b = r.at[r.at.length - 1][1].gr.length ? r.len - best.s : 9; best.e = Math.min(a, b);
      if (best.e < 2.5) { const m = at(r, best.s), k = a < b ? -a - 0.2 : b + 0.2; best.ex = x + m[2] * k; best.ez = z + m[3] * k; best.ey = lineY(r, a < b ? 0 : r.len); }
    }
    return best;
  };
  // the underside over a head at (x, z), Infinity = open sky
  L.ceil = function (x, z, y, g) { let c = Infinity; eachAt(x, z, 0.1, (r, h, s) => { if (r.tu) { const q = roofed(r, s); if (q && y < g - 1.3 && y > h - 1) c = Math.min(c, Math.min(q.a.top, q.b.top)); } else if (h - SLAB > y + 0.6 && h > g + 1.5) c = Math.min(c, h - SLAB); }); return c; };
  // is (x, y, z) inside a deck, or in a tunnel (then: is it free there)? 1 = solid, -1 = free air under the ground, 0 = nothing known
  L.solid = function (x, y, z, pad) { let v = 0; const g = o.ground(x, z); eachAt(x, z, 0.1, (r, h, s, d) => { if (r.tu) { const q = roofed(r, s), top = q ? Math.min(q.a.top, q.b.top) : 1e9; if (y > h - 0.1 && y < Math.max(top, q ? 0 : g) && y < (q ? top : g + 1)) { v = y < h + pad || y > top - pad || d > r.w / 2 - pad ? 1 : -1; } } else if (h > g + 1.5 && y > h - SLAB - pad && y < h + pad) v = 1; }); return v; };
  // walls: keeps a round thing of radius R with its feet at footY inside a tunnel and on a bridge. true = it was moved
  L.push = function (pos, R, footY) {
    let hit = false; const l = cell(walls, pos.x, pos.z); if (!l || footY == null) return false;
    for (const w of l) {
      if (w.off || footY > w.y1 - 0.3 || footY + 1.2 < w.y0) continue;
      const dx = w.x2 - w.x1, dz = w.z2 - w.z1, q = dx * dx + dz * dz; let t = ((pos.x - w.x1) * dx + (pos.z - w.z1) * dz) / q;
      if (!w.nx && !w.nz) { const ex = pos.x - w.x1, ez = pos.z - w.z1, d = Math.hypot(ex, ez) || 1e-3, m = R + 0.5; if (d < m) { pos.x = w.x1 + ex / d * m; pos.z = w.z1 + ez / d * m; hit = true; } continue; }
      if (t < 0 || t > 1) continue;
      const l2 = Math.hypot(w.nx, w.nz) || 1, d = ((pos.x - w.x1) * w.nx + (pos.z - w.z1) * w.nz) / l2;
      if (d < R && d > -0.9) { pos.x += w.nx / l2 * (R - d); pos.z += w.nz / l2 * (R - d); hit = true; }
    }
    return hit;
  };
  // a bridge over (x, z), or its edge within pad metres: no trees there
  L.under = function (x, z, pad) { for (const g of cell(segs, x, z) || []) if (g.r.br && !g.r.tu && where(g.r, x, z)[1] < g.r.w / 2 + pad) return true; return false; };
  L.inBox = function (x0, z0, x1, z1) { return lifts.filter(r => r.bb && r.bb[0] < x1 && r.bb[2] > x0 && r.bb[1] < z1 && r.bb[3] > z0); };
  // the open trenches of tunnels in a box as convex quads [x, z, x4]: the ground is not drawn there
  L.holes = function (x0, z0, x1, z1) {
    const out = [];
    for (const r of L.inBox(x0, z0, x1, z1)) if (r.tu && !r.flat && r.parts) for (const q of r.parts) if (!q.roof) { const { a, b } = q, h = r.w / 2 + 0.05; if (Math.max(a.g, a.gl, a.gr) - a.y < 0.02 && Math.max(b.g, b.gl, b.gr) - b.y < 0.02) continue; out.push([a.x + a.nx * h, a.z + a.nz * h, a.x - a.nx * h, a.z - a.nz * h, b.x - b.nx * h, b.z - b.nz * h, b.x + b.nx * h, b.z + b.nz * h]); }
    return out;
  };
  return L;
}

root.CFTLevels = { create, SLAB, HEAD, ROOF, CLEAR, COVER };
if (typeof module !== 'undefined' && module.exports) module.exports = root.CFTLevels;
})(typeof window !== 'undefined' ? window : globalThis);
