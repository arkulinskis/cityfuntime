/* City Fun Time: water (2026-12-28, the user: "render much more realistic water. the little ponds and lakes look not realistic").
   Two halves, both used by cft-world.js; the mirror image in cft-post.js moves on the same waves.
   THE SHAPE  CFTWater.create({GS, raw, sub}): the mapped water of a tile becomes bodies (pieces that touch), each with ONE level, so a pond
              lies flat instead of hanging over the hill; the ground round it comes down to it in a gentle bank.
     .add(tile) -> boxes that changed   .node(i, j, h) the ground at a grid node   .shore(piece, x, z) metres to the real shore (never
     the line where a map tile cuts the water)   .bodyOf(piece)   .shoreLine(piece, fn) each stretch of real shore
   THE LOOK   WAVES (GLSL): twelve little waves of lengths that never fit together, bent by noise, ruffled in patches where the wind
              reaches; the ones smaller than a pixel turn into roughness instead of flicker. COLOR: light bends into the water, reaches the
              bed, and comes back with its colours filtered by every metre on the way (exp(-metres x EXT), red and blue go first in a
              pond); what is left shows the water's own murk. A muddy, uneven edge. Reflection by angle: 2% straight down, a mirror far off.
   Sources read for it: docs/dev/water.md. Pictures: tools/live/water_shots.py. */
(function () {
'use strict';
const WAVES = `
// the slope of the water at p (metres), px = metres one pixel covers there, ruf = how ruffled; lost = the slope too small to draw
vec2 wWave(vec2 p, float t, float px, float ruf, out float lost) {
	vec2 s = vec2(0.0); lost = 0.0; float L = 4.3, A = 0.0165;
	p += (vec2(gvn(p * 0.31 + t * 0.04), gvn(p * 0.31 + 7.0 - t * 0.03)) - 0.5) * 1.6;
	for (int i = 0; i < 12; i++) {
		float f = float(i), an = 0.7 + sin(f * 2.399 + 0.6) * 1.35, k = 6.2832 / L; vec2 d = vec2(cos(an), sin(an));
		float show = 1.0 - smoothstep(0.2, 0.55, px / L);
		s += d * (cos(dot(p, d) * k - t * sqrt(9.81 * k) * 0.55 + f * 1.71) * A * show); lost += A * A * 0.5 * (1.0 - show * show);
		L *= 0.745;
	}
	lost *= ruf * ruf; return s * ruf;
}
float wRuf(vec2 p, float t) { return mix(0.3, 1.45, smoothstep(0.3, 0.72, gvn(p * 0.045 + vec2(t * 0.03, t * 0.012)) * 0.65 + gvn(p * 0.16 - t * 0.02) * 0.35)); }
`;
// inside cft-world's WET_COLOR, where vGL < 0 and vGP is the water's: vGUV = (metres to the shore, size of the water 0..1)
const COLOR = `
		if (vGL < -0.5 && abs(vGP - 6.0) < 0.3) {
			float t = cftEnv.x, big = vGUV.y; vec3 V = normalize(cameraPosition - vGW); float nv = clamp(V.y, 0.02, 1.0);
			float d = vGUV.x - (0.06 + 0.5 * gvn(wp * 0.8 + 3.1) + 0.16 * gvn(wp * 3.7));   // the edge wanders: bare mud, then water
			float under = smoothstep(0.0, 0.05 + lod, d);
			float dep = max((1.1 + 2.2 * big) * (1.0 - exp(-max(d, 0.0) * mix(0.16, 0.09, big))), 0.0);
			float lost, ruf = wRuf(wp, t) * (0.35 + 0.65 * smoothstep(0.1, 5.0, d)) * (1.0 + cftEnv.w * 0.5); vec2 w = wWave(wp, t, lod, ruf, lost);
			if (cftEnv.w > 0.01 && lod < 0.09) w += (gRings(wp * 2.3, t) + gRings(wp * 3.9 + 5.0, t * 1.2)) * 0.16 * cftEnv.w * (1.0 - lod / 0.09);
			{ vec2 q = wp - gFoot.xy; float r = length(q); if (r < 7.0) w += q / max(r, 0.1) * cos(r * 7.5 - t * 8.0) * 0.16 * gFoot.z * exp(-r * 0.55) * smoothstep(0.15, 0.5, r); }   // you, wading
			// down through the surface: the bed under the bent ray
			float cosT = sqrt(1.0 - (1.0 - nv * nv) * 0.5629), way = dep * (1.0 / cosT + 1.1);
			vec2 bp = wp - V.xz * 0.75 / cosT * dep * (1.0 - smoothstep(0.02, 0.3, lod)) + w * dep * 2.2;
			vec3 bed = vec3(0.40, 0.35, 0.26);
			if (gOn > 0.5) { vec3 a = texture(groundTex, vec3(bp * gScale[6], 6.0)).rgb / gMean[6], b = texture(groundTex, vec3(bp * gScale[5] * 0.8, 5.0)).rgb / gMean[5]; bed *= mix(a, b, smoothstep(0.35, 0.65, gvn(bp * 0.35 + 2.0))); }
			bed *= mix(vec3(1.0), vec3(0.62, 0.72, 0.42), smoothstep(0.5, 0.8, gvn(bp * 0.9 + 9.0)) * 0.8);   // weed on the bottom
			if (gCau > 0.5 && dep < 1.4 && lod < 0.08) {   // the net of sunlight, only where the bed is near
				vec2 q = mod(bp * 1.25 + w * 2.0, 6.2832) - 250.0, i = q; float c = 1.0;
				for (int n = 0; n < 4; n++) { float tt = t * 0.45 * (1.0 - 3.5 / float(n + 1)); i = q + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x)); c += 1.0 / length(vec2(q.x / (sin(i.x + tt) / 0.005), q.y / (cos(i.y + tt) / 0.005))); }
				c = pow(abs(1.17 - pow(c / 4.0, 1.4)), 8.0); bed *= 1.0 + min(c, 1.2) * 0.9 * cftSun.w * smoothstep(0.04, 0.3, dep) * (1.0 - smoothstep(0.03, 0.08, lod));
			}
			vec3 T = exp(-way * mix(vec3(1.05, 0.72, 1.35), vec3(0.85, 0.34, 0.36), big));
			vec3 murk = mix(vec3(0.105, 0.135, 0.085), vec3(0.055, 0.125, 0.145), big) * (0.85 + 0.3 * gvn(wp * 0.07 + 5.0));
			vec3 mud = vec3(0.30, 0.25, 0.18) * (gOn > 0.5 ? texture(groundTex, vec3(wp * gScale[6], 6.0)).rgb / gMean[6] : vec3(1.0)) * (0.62 + 0.38 * smoothstep(0.0, -0.45, d));
			diffuseColor.rgb = mix(mud, bed * T + murk * (1.0 - T), under);
			gWat = under; gShore = under; gPud = 0.0; gDamp = 0.0; gRip = vec3(-w.x, 0.0, -w.y);
			gRgh = mix(0.42, clamp(sqrt(sqrt(2.0 * lost) + 0.0025), 0.05, 0.42), under);
			// glowing water at night (2026-12-25): tiny living lights along the wave crests, in drifting swarms, most of all round you
			if (gBio > 0.5 && cftEnv.z > 0.05) {
				float nr = 1.0 - smoothstep(0.05, 0.4, lod), sw = smoothstep(0.42, 0.72, gvn(wp * 0.11 + t * 0.02) * 0.6 + gvn(wp * 0.33 - t * 0.03) * 0.4);
				float cr = pow(clamp(1.0 - abs(gvn(wp * 1.3 + vec2(t * 0.3, t * 0.18) + w * 6.0) - 0.5) * 7.0, 0.0, 1.0), 2.0), dt2 = length(wp - gFoot.xy);
				float st = gvh(floor(wp * 5.0)); vec2 sf = fract(wp * 5.0) - 0.5;
				float dots = step(0.8, st) * (1.0 - smoothstep(0.1, 0.3, length(sf))) * (0.35 + 0.65 * sin(t * (1.0 + st * 3.0) + st * 80.0) * sin(t * 0.7 + st * 31.0)) * nr;
				float ring = pow(0.5 + 0.5 * sin(dt2 * 3.2 - t * 5.0), 6.0) * exp(-dt2 * 0.22) * gFoot.z;
				gNight = under * 0.8 * cftEnv.z * (sw * (cr * 0.6 + max(dots, 0.0) * 1.3) + 0.03 * sw + ring * 1.1);
			}
		}`;

function create(o) {
  const GS = o.GS, key = (i, j) => i * 1e6 + j, nodes = new Map(), all = [], C = 12;
  const inRing = (p, x, z) => { let s = false; for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) if ((p[i + 1] > z) !== (p[k + 1] > z) && x < (p[k] - p[i]) * (z - p[i + 1]) / (p[k + 1] - p[i + 1]) + p[i]) s = !s; return s; };
  const inside = (q, x, z) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inRing(q.p, x, z) && !q.hs.some(h => inRing(h, x, z));
  // The bank, ring by ring of grid nodes from the water: at most BANK metres above it, at least FOOT. The far rings only matter on a
  // steep hillside: there the bank goes on as a slope until it meets the real ground (it was a wall of 8 to 12 m).
  const BANK = [0, 0.04, 0.8, 2.4, 5, 7.8, 10.6, 13.4], FOOT = [0, 0.02, 0.12, -2.4, -5.2, -8, -10.8, -13.6];
  const A = {};
  A.add = function (t) {
    const { ox, oz, s: k } = t, conv = p => { const r = new Array(p.length); for (let i = 0; i < p.length; i += 2) { r[i] = ox + p[i] * k; r[i + 1] = oz + p[i + 1] * k; } return r; }, P = [];
    for (const s of t.subs) s.wat = s.rec.wa.map(a => {
      const p = conv(a.p), q = { s, p, hs: (a.hs || []).map(conv), x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, area: 0, body: null, cut: [] };
      for (let i = 0; i < p.length; i += 2) { q.x0 = Math.min(q.x0, p[i]); q.x1 = Math.max(q.x1, p[i]); q.z0 = Math.min(q.z0, p[i + 1]); q.z1 = Math.max(q.z1, p[i + 1]); const j = (i + 2) % p.length; q.area += p[i] * p[j + 1] - p[j] * p[i + 1]; }
      q.area = Math.abs(q.area / 2); P.push(q); return q;
    });
    if (!P.length) return [];
    // an edge that runs along its sub-tile's border is where the map was cut, not a shore: pieces that meet there are one water
    const root = q => { while (q.up) q = q.up; return q; };
    for (const q of P) for (let i = 0; i < q.p.length; i += 2) {
      const j = (i + 2) % q.p.length, x1 = q.p[i], z1 = q.p[i + 1], x2 = q.p[j], z2 = q.p[j + 1]; if (Math.hypot(x2 - x1, z2 - z1) < 0.2) continue;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, L = Math.hypot(x2 - x1, z2 - z1) || 1, nx = -(z2 - z1) / L * 0.8, nz = (x2 - x1) / L * 0.8;
      for (const r of P) if (r !== q && (inside(r, mx + nx, mz + nz) || inside(r, mx - nx, mz - nz))) { q.cut.push(x1, z1, x2, z2); if (root(r) !== root(q)) root(r).up = root(q); }   // some ponds are drawn as two halves that touch: no shore there either
    }
    const bodies = new Map(), boxes = [], low = (b, i, j) => { for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const c = key(i + u, j + v), n = nodes.get(c); if (!n || n.k > 1) { nodes.set(c, { b, k: 1 }); b.rim.push(i + u, j + v); } } };
    for (const q of P) { const r = root(q); let b = bodies.get(r); if (!b) bodies.set(r, b = { pieces: [], area: 0, L: null, at: [], rim: [], segs: new Map(), n: 0 }); q.body = b; b.pieces.push(q); b.area += q.area; }
    for (const b of bodies.values()) {
      b.size = Math.min(1, Math.sqrt(b.area) / 420);
      for (const q of b.pieces) {
        for (const p of [q.p].concat(q.hs)) for (let i = 0; i < p.length; i += 2) {
          const j = (i + 2) % p.length, g = [p[i], p[i + 1], p[j], p[j + 1]]; if (A.onCut(q, g)) continue;
          const n = Math.max(1, Math.ceil(Math.hypot(g[2] - g[0], g[3] - g[1]) / C)), seen = new Set();
          for (let u = 0; u <= n; u++) { const c = key(Math.floor((g[0] + (g[2] - g[0]) * u / n) / C), Math.floor((g[1] + (g[3] - g[1]) * u / n) / C)); if (seen.has(c)) continue; seen.add(c); const l = b.segs.get(c); if (l) l.push(g); else b.segs.set(c, [g]); }
        }
        // the grid nodes in it
        let got = 0; for (let j = Math.ceil(q.z0 / GS); j * GS <= q.z1; j++) for (let i = Math.ceil(q.x0 / GS); i * GS <= q.x1; i++) if (inside(q, i * GS, j * GS)) { nodes.set(key(i, j), { b, k: 0 }); b.at.push(i, j); got++; }
        // every grid square the shore runs through lies low, or a corner of the lawn would stand up out of a narrow pond
        for (const p of [q.p].concat(q.hs)) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, n = Math.ceil(Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]) / GS * 3) || 1; for (let u = 0; u < n; u++) low(b, Math.floor((p[i] + (p[j] - p[i]) * u / n) / GS), Math.floor((p[i + 1] + (p[j + 1] - p[i + 1]) * u / n) / GS)); }
        if (!got) for (let i = 0; i < q.p.length; i += 2) { const a = Math.floor(q.p[i] / GS), c = Math.floor(q.p[i + 1] / GS); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (!nodes.has(key(a + u, c + v))) { nodes.set(key(a + u, c + v), { b, k: 0 }); b.at.push(a + u, c + v); } }   // a brook thinner than the grid
        { const m = BANK.length * GS; boxes.push([q.x0 - m, q.z0 - m, q.x1 + m, q.z1 + m]); }
      }
      // rings of bank round it (BANK, FOOT)
      let ring = b.at; const both = []; for (let k = 1; k < BANK.length; k++) { const next = k === 1 ? b.rim : []; for (let i = 0; i < ring.length; i += 2) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const c = key(ring[i] + u, ring[i + 1] + v), o = nodes.get(c); if (!o || o.k > k) { nodes.set(c, o && o.b !== b ? { b, k, b2: o.b, k2: o.k } : { b, k, b2: o && o.b2, k2: o && o.k2 }); next.push(ring[i] + u, ring[i + 1] + v); } else if (o.b !== b && !o.b2) { o.b2 = b; o.k2 = k; both.push(ring[i] + u, ring[i + 1] + v); } } if (k > 1) b.rim = b.rim.concat(next); ring = next; } b.rim = b.rim.concat(both);
      // the same lake on the next map tile: it keeps the level it has there
      b.x0 = Math.min(...b.pieces.map(q => q.x0)); b.x1 = Math.max(...b.pieces.map(q => q.x1)); b.z0 = Math.min(...b.pieces.map(q => q.z0)); b.z1 = Math.max(...b.pieces.map(q => q.z1));
      b.kin = all.filter(a => a.x0 < b.x1 + 2 && a.x1 > b.x0 - 2 && a.z0 < b.z1 + 2 && a.z1 > b.z0 - 2 && a.pieces.some(p => b.pieces.some(q => p.x0 < q.x1 + 1 && p.x1 > q.x0 - 1 && p.z0 < q.z1 + 1 && p.z1 > q.z0 - 1)));
      all.push(b); for (const a of b.kin) a.kin.push(b);
    }
    return boxes;
  };
  // One level: a low, ordinary height of the water itself (the elevation data has bumps from trees and boats). A river that really
  // falls (more than 5 m from end to end) follows its bed instead.
  // Pieces of one lake on neighbouring map tiles share it (the elevation data can jump by metres between them).
  function level(b) {
    if (b.L != null) return b.L;
    const fam = [b]; for (let i = 0; i < fam.length && i < 12; i++) for (const k of fam[i].kin) if (!fam.includes(k)) fam.push(k);
    const has = fam.find(q => q.L != null && !q.falls), v = [];
    for (const q of fam) { const st = Math.max(2, Math.ceil(q.at.length / 1200) * 2); for (let i = 0; i < q.at.length; i += st) { const h = o.raw(q.at[i], q.at[i + 1]); if (h === h) v.push(h); } }
    if (!v.length) return NaN; v.sort((x, y) => x - y); const area = fam.reduce((n, q) => n + q.area, 0), falls = area > 60000 && v[Math.floor(v.length * 0.9)] - v[Math.floor(v.length * 0.1)] > 6, L = has ? has.L : v[Math.floor(v.length * 0.3)];
    if (falls && !has) { b.falls = true; return (b.L = L); }
    for (const q of fam) if (q.L == null) q.L = L;
    return b.L;
  }
  A.any = () => nodes.size > 0;
  A.node = function (i, j, h) {
    const n = nodes.get(key(i, j)); if (!n) return h; const L = level(n.b); if (L !== L) return h;
    if (n.b.falls) return h;
    if (!n.k) return L;
    let lo = L + FOOT[n.k], hi = L + BANK[n.k];
    if (n.k > 1 && n.b2) {   // two waters close together (a canal above a river): this node is in the bank of both; where they can't agree, halfway
      const M = level(n.b2); if (M === M && !n.b2.falls) { lo = Math.max(lo, M + FOOT[n.k2]); hi = Math.min(hi, M + BANK[n.k2]); if (lo > hi) return (lo + hi) / 2; }
    }
    return Math.max(lo, Math.min(h, hi));
  };
  A.touched = function (f) { for (const b of all) if (!b.told) { b.told = 1; for (const l of [b.at, b.rim]) for (let i = 0; i < l.length; i += 2) f(l[i], l[i + 1]); b.rim = null; } };
  A.shore = function (q, x, z) {
    const S = q.body.segs, ci = Math.floor(x / C), cj = Math.floor(z / C); let best = 34 * 34;
    for (let r = 0; r <= 3; r++) { if (r > 1 && best < ((r - 1) * C) ** 2) break;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const l = S.get(key(ci + i, cj + j)); if (!l) continue;
        for (const g of l) { const dx = g[2] - g[0], dz = g[3] - g[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (z - g[1]) * dz) / L)), e = (x - g[0] - dx * t) ** 2 + (z - g[1] - dz * t) ** 2; if (e < best) best = e; } } }
    return Math.sqrt(best);
  };
  A.onCut = (q, g) => { const s = q.s, c = q.cut; for (let i = 0; i < c.length; i += 4) if (c[i] === g[0] && c[i + 1] === g[1] && c[i + 2] === g[2] && c[i + 3] === g[3]) return true; const n = (a, b, v) => Math.abs(a - v) < 0.35 && Math.abs(b - v) < 0.35; return n(g[0], g[2], s.x0) || n(g[0], g[2], s.x1) || n(g[1], g[3], s.z0) || n(g[1], g[3], s.z1); };
  // each stretch of real shore of a piece: fn(x1, z1, x2, z2, nx, nz) with n pointing over the water
  A.shoreLine = function (q, fn) {
    for (const p of [q.p].concat(q.hs)) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, g = [p[i], p[i + 1], p[j], p[j + 1]], L = Math.hypot(g[2] - g[0], g[3] - g[1]); if (L < 0.2 || A.onCut(q, g)) continue;
      let nx = -(g[3] - g[1]) / L, nz = (g[2] - g[0]) / L; if (!inside(q, (g[0] + g[2]) / 2 + nx * 0.15, (g[1] + g[3]) / 2 + nz * 0.15)) { nx = -nx; nz = -nz; } fn(g[0], g[1], g[2], g[3], nx, nz, L); }
  };
  A.at = function (s, x, z) { if (s && s.wat) for (const q of s.wat) if (inside(q, x, z)) return q; return null; };
  A.bodies = all; A.level = level;
  return A;
}
window.CFTWater = { create, WAVES, COLOR };
})();
