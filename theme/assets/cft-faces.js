/* City Fun Time: faces that feel something (2026-12-28, the user: "give emotions to the main character, like smiling when the
   mission is complete ... make expressions on their faces when they speak. just the quest givers").
   The people are MakeHuman models with a lower lip bone and two eyelid bones, nothing for a smile or a frown. So the skin itself
   is moved: the eyelids and the lip say where the face is, and every muscle below is a soft push on the skin around one spot
   (metres, in the head's own space: x to the side, y up, the face looks down -z). Worked out once per model, on the processor,
   and only while a face is changing; nothing is downloaded and no shader is built. Only for faces somebody asked a mood of.
     const F = CFTFaces.create(THREE)       by cft-world.js
     F.set(u, mood, secs)                   u = a figure's userData; secs = how long before it goes back to F.rest(u, mood)
     F.tick(u, m, dt) -> {lid, op, nod, tilt} or null     from syncModels, m = u.model; F.drop(u) frees it
   Smooth faces (2026-12-31, the user: "some of them have jagged edges especially when emoting"): the models have six triangles
   along an eyelid and eight along a lip, and a townsperson's brows are cut out of a small picture. So the people near you wear
     F.fine(geometry, bones, skeleton, bind, k)   the same skin with the front of the face divided twice on a curve (PN triangles):
                                           {geo, brow, mouth} once per model; brow = brows and lashes on their own, blended softly; mouth = smooth teeth and the dark inside (MOUTH)
     F.wearFine(m, on)                     from syncModels: near you on, further away the model's own skin
     CFTFaces.moodOf(line, who, kind)       the mood of a mission line: from its words, else the person's own way of looking */
(function () {
'use strict';
// sl / sr smile left and right (minus = mouth corners down), ck cheeks up, bu brows up, bi inner ends up (worry), bd brows down and together,
// ul upper lip up (the teeth show), pk lips pushed together, lid eyes narrowed (minus = wide), op mouth open, nod chin down, tilt head to the side
const MOODS = {
  calm: { sl: 0.3, sr: 0.3, bu: 0.14, bi: 0.1 },
  smile: { sl: 0.9, sr: 0.9, ck: 0.6, bu: 0.4, bi: 0.1, lid: 0.08, tilt: 0.03 },
  joy: { sl: 1.1, sr: 1.1, ck: 1, ul: 0.75, bu: 0.6, bi: 0.05, lid: 0.14, op: 0.16, nod: -0.05, tilt: 0.03 },
  laugh: { sl: 1.15, sr: 1.15, ck: 1.1, ul: 0.95, bu: 0.6, bi: 0.1, lid: 0.36, op: 0.5, nod: -0.12 },
  proud: { sl: 0.65, sr: 0.75, ck: 0.4, bu: 0.45, lid: 0.16, nod: -0.1 },
  smirk: { sl: 0.05, sr: 0.95, ck: 0.3, bu: 0.35, lid: 0.18, tilt: -0.07 },
  love: { sl: 0.95, sr: 0.95, ck: 0.6, bu: 0.3, bi: 0.35, lid: 0.18, tilt: 0.09 },
  sad: { sl: -0.7, sr: -0.7, bi: 1.05, lid: 0.24, nod: 0.12, tilt: 0.04 },
  worried: { sl: -0.4, sr: -0.4, bi: 0.95, bu: 0.35, lid: -0.1 },
  angry: { sl: -0.5, sr: -0.5, bd: 1, pk: 0.25, lid: 0.2, nod: 0.07 },
  firm: { sl: -0.12, sr: -0.02, bd: 0.55, lid: 0.12, nod: 0.03 },
  surprised: { bu: 1, bi: 0.3, pk: 0.45, ul: 0.55, lid: -0.28, op: 0.62, nod: -0.05 },
  thinking: { sl: -0.1, sr: 0.2, bu: 0.4, pk: 0.3, lid: 0.12, tilt: 0.1 },
  tired: { sl: -0.25, sr: -0.25, bi: 0.4, lid: 0.45, nod: 0.1 },
  ouch: { sl: -0.3, sr: -0.3, bd: 0.7, bi: 0.3, ck: 0.7, ul: 0.35, lid: 1, op: 0.18 },
};
const SKIN = ['sl', 'sr', 'ck', 'ul', 'bu', 'bi', 'bd', 'pk'], BONE = ['lid', 'op', 'nod', 'tilt'], ALL = SKIN.concat(BONE);

function create(THREE, share) {
  share = share || (g => g);
  const F = { made: 0, writes: 0 }, src = new WeakMap(), g2 = (a, b) => Math.exp(-a * a - b * b), st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // how far muscle k at full strength moves the skin at (x, y, z); L = {ey, my, mz: the height of the eyes and the mouth, how far forward the lips are}
  function push(k, x, y, z, L, o) {
    const ax = Math.abs(x), s = x < 0 ? -1 : 1; o[0] = o[1] = o[2] = 0;
    if (z > L.mz + 0.075) return o;
    const front = 1 - st(L.mz + 0.045, L.mz + 0.075, z);
    if (k === 'sl' || k === 'sr') {
      const side = k === 'sr' ? st(-0.012, 0.012, x) : 1 - st(-0.012, 0.012, x), c = (ax < 0.029 ? Math.pow(ax / 0.029, 1.7) : g2((ax - 0.029) / 0.0175, 0)) * g2(0, (y - L.my - 0.001) / 0.0185) * side * front, fold = g2((ax - 0.036) / 0.014, (y - L.my - 0.02) / 0.016) * side * front;
      o[0] = s * (0.0068 * c + 0.0018 * fold); o[1] = 0.0086 * c + 0.0024 * fold; o[2] = 0.003 * c - 0.0016 * fold;
    } else if (k === 'ck') {
      const c = g2((ax - 0.037) / 0.016, (y - (L.ey - 0.027)) / 0.014) * front, low = g2((ax - 0.031) / 0.017, (y - (L.ey - 0.0115)) / 0.0055) * front;
      o[1] = 0.0035 * c + 0.0022 * low; o[2] = -0.0034 * c;
    } else if (k === 'ul') {   // only what hangs over the mouth: deltas leaves the lower lip out
      const c = g2(ax / 0.022, Math.max(0, y - L.my - 0.003) / 0.0085) * front * st(L.my - 0.009, L.my - 0.004, y);
      o[1] = 0.0056 * c; o[2] = -0.0008 * c;
    } else if (k === 'pk') {
      const c = g2((ax - 0.022) / 0.012, (y - L.my) / 0.013) * front, mid = g2(ax / 0.016, (y - L.my) / 0.012) * front;
      o[0] = -s * 0.0055 * c; o[2] = -0.0034 * mid;
    } else {
      const band = st(L.ey + 0.003, L.ey + 0.0145, y) * (1 - st(L.ey + 0.02, L.ey + 0.052, y)) * front * (1 - st(0.052, 0.07, ax));
      if (k === 'bu') o[1] = 0.0078 * band;
      else if (k === 'bi') { const c = 1 - st(0.012, 0.05, ax); o[1] = (0.0095 * c - 0.003 * st(0.03, 0.055, ax)) * band; o[0] = -s * 0.0018 * c * band * st(0, 0.008, ax); }
      else { const c = 1 - st(0.014, 0.05, ax); o[1] = (-0.0052 * c - 0.0008) * band; o[0] = -s * 0.0026 * c * band * st(0.002, 0.02, ax); o[2] = -0.0016 * c * band; }
    }
    return o;
  }
  // the vertices of geometry g that a face moves, with what each muscle does to their place and their light. Once per model.
  function prepare(o, bones, k) {
    if (src.has(o.geometry)) return src.get(o.geometry);
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, S = g.attributes.skinWeight, sk = o.skeleton, hi = sk.bones.indexOf(bones.Head), li = sk.bones.indexOf(bones.LipLower);
    let out = null;
    if (hi >= 0 && N && J && !/teeth|low-poly|hair|short|bob|pony|afro|fedora|glasses|tongue/i.test(o.name)) {
      const A = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[hi], o.bindMatrix), B = new THREE.Matrix3().setFromMatrix4(A.clone().invert()), v = new THREE.Vector3(), n = new THREE.Vector3(), Nm = new THREE.Matrix3().setFromMatrix4(A), Ni = Nm.clone().invert();
      out = { A, B, Ni, Nm, P, N, J, S, hi, li, k, v, n, ids: null, kind: kinds.get(P) || null };
    }
    src.set(o.geometry, out); return out;
  }
  function weightOf(q, i, at) { let w = 0; if (q.J.getX(i) === at) w += q.S.getX(i); if (q.J.getY(i) === at) w += q.S.getY(i); if (q.J.getZ(i) === at) w += q.S.getZ(i); if (q.J.getW(i) === at) w += q.S.getW(i); return w; }
  // ---- the fine skin
  const K3 = (x, y, z) => ((Math.round(x * 2e4) + 65536) * 131072 + Math.round(y * 2e4) + 65536) * 131072 + Math.round(z * 2e4) + 65536, kinds = new WeakMap();
  // what every vertex belongs to: 0 skin; 1 a brow; 2 lashes; 3 an eyeball; 4 teeth (F.fine leaves them out and makes its own); 5 glasses, 6 hair and clothes, 7 the gums and the mouth's inside. By the
  // loose pieces of the mesh round the eyes (the townspeople are one mesh; the numbers hold for all 42 of them). at(i) = the place in the head.
  function kindOf(g, X, eye) {
    const P = g.attributes.position, had = kinds.get(P); if (had) return had;
    const n = P.count, I = g.index, by = new Map(), up = new Int32Array(n), out = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const k = K3(P.getX(i), P.getY(i), P.getZ(i)), j = by.get(k); if (j == null) by.set(k, i); up[i] = j == null ? i : j; }
    const f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let t = 0; t < I.count; t += 3) { const a = f(I.getX(t)), b = f(I.getX(t + 1)), c = f(I.getX(t + 2)); up[b] = a; up[f(c)] = a; }
    const box = new Map();
    for (let i = 0; i < n; i++) { const r = f(i); let b = box.get(r); if (!b) box.set(r, b = [9, 9, 9, -9, -9, -9, 0]); for (let c = 0; c < 3; c++) { const v = X[i * 3 + c]; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v; } b[6]++; }
    let body = 0; for (const b of box.values()) if (b[6] > body && b[1] < eye.y - 0.08 && b[4] > eye.y + 0.03 && b[2] < eye.z - 0.012 && Math.abs(b[0] + b[3]) < 0.02) body = b[6];
    for (const b of box.values()) {
      const u = 0.03 / Math.max(0.018, Math.abs(eye.x)), cx = Math.abs(b[0] + b[3]) / 2 * u, cy = ((b[1] + b[4]) / 2 - eye.y) * u, cz = ((b[2] + b[5]) / 2 - eye.z) * u, sx = (b[3] - b[0]) * u, sy = (b[4] - b[1]) * u, sz = (b[5] - b[2]) * u; b[7] = b[6] === body ? 0 : 6;
      if (cz > 0.045 || cz < -0.03 || Math.abs(cy) > 0.1) continue;
      if (Math.abs(cx - 0.0325) < 0.009 && Math.abs(cy) < 0.024) b[7] = b[6] > 250 || cz < -0.011 && sz < 0.006 ? 5 : sy > 0.021 && sz > 0.015 && sx < 0.036 ? 3 : cy > 0.0055 && sx > 0.0355 && sx < 0.06 ? 1 : Math.abs(cy) < 0.0095 && sx > 0.022 && sx < 0.0365 && sy < 0.012 ? 2 : b[7];
      else if (cy < -0.04 && cy > -0.095 && sx < 0.075 && sy < 0.06 && sz < 0.09 && cx < 0.028) b[7] = b[6] > 250 ? 7 : 4;
    }
    for (let i = 0; i < n; i++) out[i] = box.get(f(i))[7];
    kinds.set(P, out); return out;
  }
  const fine = new WeakMap(), FULL = { geo: null, brow: null };
  F.fineOf = g => fine.get(g) || null;
  // `hd`: the head bone's place in the skeleton; crowd: brows and lashes come off into a skin of their own
  F.fine = function (o, bones, k, crowd) { const s = steps(o, bones, k, crowd); let r; do r = s.next(); while (!r.done); return r.value; };
  function* steps(o, bones, k, crowd) {   // 30 ms of work in small bites (wearFine: 3 ms a frame)
    const g = o.geometry; if (fine.has(g)) return fine.get(g);
    const q = prepare(o, bones, k), sk = o.skeleton, at = sk.bones.indexOf(bones.LidL);
    if (!q || at < 0 || !g.index || !g.attributes.uv) { fine.set(g, FULL); return FULL; }
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, J = g.attributes.skinIndex, S = g.attributes.skinWeight, I = g.index, n0 = P.count, v = q.v;
    const eye = new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[at].clone().invert()).applyMatrix4(sk.boneInverses[q.hi]).divideScalar(k), X = new Float32Array(n0 * 3);
    for (let i = 0; i < n0; i++) { v.fromBufferAttribute(P, i).applyMatrix4(q.A).divideScalar(k); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; }
    yield; const kind = crowd ? kindOf(g, X, eye) : null; yield; const hw = new Float32Array(n0); for (let i = 0; i < n0; i++) hw[i] = weightOf(q, i, q.hi) + (q.li < 0 ? 0 : weightOf(q, i, q.li)) + weightOf(q, i, at) + weightOf(q, i, sk.bones.indexOf(bones.LidR));
    // growing arrays, one row per vertex; a vertex in the middle of an edge is made once
    const p = [], nn = [], uv = [], co = [], si = [], sw = [], kd = [], hx = [];
    for (let i = 0; i < n0; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); nn.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i), U.getY(i)); if (C) co.push(C.getX(i), C.getY(i), C.getZ(i)); si.push(J.getX(i), J.getY(i), J.getZ(i), J.getW(i)); sw.push(S.getX(i), S.getY(i), S.getZ(i), S.getW(i)); kd.push(kind ? kind[i] : 0); hx.push(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], hw[i]); if (!(i & 2047)) yield; }
    let tri = [], rest = [], browT = [];
    let my = -9, mz = 9; if (q.li >= 0) for (let i = 0; i < n0; i++) { const y = X[i * 3 + 1], z = X[i * 3 + 2]; if (Math.abs(X[i * 3]) < 0.007 && y < eye.y - 0.056 && z < eye.z && !(kind && kind[i] > 2) && weightOf(q, i, q.li) >= 0.4) { my = Math.max(my, y); mz = Math.min(mz, z); } }   // the line between the lips
    if (my < -1) { my = eye.y - 0.066; mz = eye.z - 0.03; }
    const zone = (x, y, z) => z > eye.z + 0.035 || y > eye.y + 0.04 || y < my - 0.045 ? 0 : Math.hypot((Math.abs(x) - 0.03) / 0.024, (y - eye.y) / 0.015) < 1 || Math.hypot(x / 0.036, (y - my) / 0.017) < 1 ? 0.0026 : 0.0085;   // how long an edge may be there: eyes and mouth, the rest of the face
    for (let t = 0; t < I.count; t += 3) {
      const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
      if (kind && (kind[a] === 1 || kind[a] === 2)) { browT.push(a, b, c); continue; }
      (kd[a] < 3 && hx[a * 4 + 3] > 0.5 && hx[b * 4 + 3] > 0.5 && hx[c * 4 + 3] > 0.5 && zone(hx[a * 4], hx[a * 4 + 1], hx[a * 4 + 2]) ? tri : rest).push(a, b, c);
    }
    if (!tri.length) { fine.set(g, FULL); return FULL; }
    yield;
    // an edge that the undivided skin also has stays whole: else there is a slit
    const root = new Map(), rid = new Int32Array(n0), edge = new Set(), EK = (a, b) => a < b ? a * 1048576 + b : b * 1048576 + a;
    for (let i = 0; i < n0; i++) { const key = K3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), j = root.get(key); if (j == null) root.set(key, i); rid[i] = j == null ? i : j; }
    for (let t = 0; t < rest.length; t += 3) for (let c = 0; c < 3; c++) edge.add(EK(rid[rest[t + c]], rid[rest[t + (c + 1) % 3]]));
    yield;
    // needle triangles (three corners in a line, left by the making of the model) stay needles, and take one colour from the picture (below):
    // along so thin a strip the graphics card guesses a far too small picture, and a dark dotted thread shows round the mouth
    const thin = [];
    for (let t = 0; t < tri.length; t += 3) {
      const [a, b, c] = [tri[t] * 4, tri[t + 1] * 4, tri[t + 2] * 4], u = [0, 1, 2].map(e => hx[b + e] - hx[a + e]), w = [0, 1, 2].map(e => hx[c + e] - hx[a + e]), ar = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]), big = Math.max(Math.hypot(...u), Math.hypot(...w), Math.hypot(u[0] - w[0], u[1] - w[1], u[2] - w[2]));
      if (ar < big * 0.0003) { F.needles = (F.needles || 0) + 1; for (let e = 0; e < 3; e++) edge.add(EK(rid[tri[t + e]], rid[tri[t + (e + 1) % 3]])); thin.push(tri[t], tri[t + 1], tri[t + 2]); tri[t] = -1; }
    }
    tri = tri.filter((v, i) => tri[i - i % 3] >= 0);
    // the normal at a place, the same on both sides of a seam of the picture: else the curve would open it
    const rd = Array.from(rid), weld = [], wn = i => weld[rd[i]] || (weld[rd[i]] = [0, 0, 0]), pairs = new Map();   // rd: the first vertex at the same place
    const seen = new Uint8Array(n0); for (const i of tri) if (!seen[i]) { seen[i] = 1; const w = wn(i); w[0] += nn[i * 3]; w[1] += nn[i * 3 + 1]; w[2] += nn[i * 3 + 2]; }
    for (const w of weld) if (w) { const l = Math.hypot(w[0], w[1], w[2]) || 1; w[0] /= l; w[1] /= l; w[2] /= l; }
    const acc = new Map(), wi = new Int32Array(8), wv = new Float64Array(8);
    const middle = (a, b) => {
      const key = EK(a, b); let m = acc.get(key); if (m != null) return m;
      m = kd.length; acc.set(key, m); const rk = EK(rd[a], rd[b]), r0 = pairs.get(rk); if (r0 == null) pairs.set(rk, m); rd.push(r0 == null ? m : r0);
      const na = wn(a), nb = wn(b), d = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]], len = Math.hypot(d[0], d[1], d[2]);
      const wa = d[0] * na[0] + d[1] * na[1] + d[2] * na[2], wb = -(d[0] * nb[0] + d[1] * nb[1] + d[2] * nb[2]), dot = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2], f = dot < 0.1 ? 0 : Math.min(1, 0.16 * len / Math.max(1e-9, (Math.abs(wa) + Math.abs(wb)) / 8)) / 8;
      for (let c = 0; c < 3; c++) p.push((p[a * 3 + c] + p[b * 3 + c]) / 2 - (wa * na[c] + wb * nb[c]) * f);
      const m0 = nn[a * 3] + nn[b * 3], m1 = nn[a * 3 + 1] + nn[b * 3 + 1], m2 = nn[a * 3 + 2] + nn[b * 3 + 2], l = Math.hypot(m0, m1, m2) || 1; nn.push(m0 / l, m1 / l, m2 / l);
      uv.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); if (C) for (let c = 0; c < 3; c++) co.push((co[a * 3 + c] + co[b * 3 + c]) / 2);
      let nw = 0; for (let e = 0; e < 8; e++) { const i = (e < 4 ? a : b) * 4 + (e & 3), s = sw[i]; if (!s) continue; let j = 0; while (j < nw && wi[j] !== si[i]) j++; if (j === nw) { wi[nw] = si[i]; wv[nw++] = 0; } wv[j] += s / 2; }
      for (let i = 1; i < nw; i++) for (let j = i; j > 0 && wv[j] > wv[j - 1]; j--) { const x = wv[j], y = wi[j]; wv[j] = wv[j - 1]; wi[j] = wi[j - 1]; wv[j - 1] = x; wi[j - 1] = y; }   // the four that pull hardest
      let sum = 0; for (let c = 0; c < 4 && c < nw; c++) sum += wv[c]; for (let c = 0; c < 4; c++) { si.push(c < nw ? wi[c] : 0); sw.push(c < nw ? wv[c] / (sum || 1) : 0); }
      kd.push(0); for (let c = 0; c < 4; c++) hx.push((hx[a * 4 + c] + hx[b * 4 + c]) / 2);
      const wm = wn(m); if (!wm[0] && !wm[1] && !wm[2]) { const x = na[0] + nb[0], y = na[1] + nb[1], z = na[2] + nb[2], l2 = Math.hypot(x, y, z) || 1; wm[0] = x / l2; wm[1] = y / l2; wm[2] = z / l2; }
      return m;
    };
    for (let round = 0; round < 2; round++) {
      const next = [], long = (a, b) => { if (a < n0 && b < n0 && edge.has(EK(rid[a], rid[b]))) return false; const A = a * 4, B = b * 4, z = Math.min(zone(hx[A], hx[A + 1], hx[A + 2]) || 9, zone(hx[B], hx[B + 1], hx[B + 2]) || 9); return z < 9 && Math.hypot(hx[A] - hx[B], hx[A + 1] - hx[B + 1], hx[A + 2] - hx[B + 2]) > z; };
      for (let t = 0; t < tri.length; t += 3) {   // an edge is cut or not whichever triangle asks, so nothing tears
        if (t % 1536 === 0) yield;
        let a = tri[t], b = tri[t + 1], c = tri[t + 2], x = long(a, b), y = long(b, c), z = long(c, a); const n = x + y + z;
        if (!n) { next.push(a, b, c); continue; }
        while (n === 1 ? !x : n === 2 && z) { [a, b, c] = [b, c, a]; [x, y, z] = [y, z, x]; }   // one cut: it is a-b; two: a-b and b-c
        const ab = middle(a, b); if (n === 1) { next.push(a, ab, c, ab, b, c); continue; }
        const bc = middle(b, c); if (n === 2) { next.push(ab, b, bc, a, ab, bc, a, bc, c); continue; }
        const ca = middle(c, a); next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      }
      tri = next; acc.clear();
    }
    let dark = null, shine = null;   // shine: the wet edge of the lower lip threw the noon sun back as a pale line
    const near = t => { const y = hx[t * 4 + 1], z = hx[t * 4 + 2]; return hx[t * 4 + 3] > 0.02 && z < eye.z + 0.06 && y > my - 0.055 && y < eye.y + 0.06; }, r1 = [], r2 = [];   // what a face moves comes first: only that is sent again (write)
    for (let t = 0; t < rest.length; t += 3) (near(rest[t]) || near(rest[t + 1]) || near(rest[t + 2]) ? r1 : r2).push(rest[t], rest[t + 1], rest[t + 2]);
    const needle = new Set(), tint = [], stubble = i => hx[i * 4 + 3] < 0.5 ? 0 : 0.4 * st(0.026, 0.036, hx[i * 4 + 1] - eye.y + 0.9 * Math.max(0, Math.abs(hx[i * 4]) - 0.05));
    const pack = (ids, col) => {
      const to = new Int32Array(kd.length).fill(-1), order = []; const ix = new Uint32Array(ids.length); for (let t = 0; t < ids.length; t++) { const i = ids[t]; if (to[i] < 0) { to[i] = order.length; order.push(i); } ix[t] = to[i]; }
      const G = new THREE.BufferGeometry(), m = order.length, f = (src, w, T) => { const a = new (T || Float32Array)(m * w); for (let j = 0; j < m; j++) for (let c = 0; c < w; c++) a[j * w + c] = src[order[j] * w + c]; return a; };
      G.setAttribute('position', new THREE.BufferAttribute(f(p, 3), 3)); G.setAttribute('normal', new THREE.BufferAttribute(f(nn, 3), 3)); G.setAttribute('uv', new THREE.BufferAttribute(f(uv, 2), 2));
      if (C || col) G.setAttribute('color', new THREE.BufferAttribute(col ? Float32Array.from(order.flatMap(i => col === 'mouth' ? tint[i] || [0.11, 0.032, 0.035] : kd[i] === 2 ? [0.16, 0.16, 0.16] : [1, 1, 1])) : f(co, 3), 3));
      G.setAttribute('skinIndex', new THREE.BufferAttribute(f(si, 4, Uint16Array), 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(f(sw, 4), 4)); G.setIndex(new THREE.BufferAttribute(m < 65536 ? Uint16Array.from(ix) : ix, 1)); G.boundingSphere = g.boundingSphere;
      if (!col) G.setAttribute('cftSolid', new THREE.BufferAttribute(Float32Array.from(order, i => kd[i] === 3 ? 1 : needle.has(i) ? 1.5 : kd[i] === 0 ? 1 + stubble(i) - 0.4 * (1 - (shine[i] == null ? 1 : shine[i])) : 0), 1));   // cft-gfx softCut: skin is never cut out; up to 1.4 = its painted hairline goes over soft, down to 0.6 = inside the mouth, no shine; 1.5 = a needle, seen from both sides
      if (kind || col) kinds.set(G.attributes.position, Uint8Array.from(order, i => kd[i]));
      return G;
    };
    yield;
    { // light on a face goes over soft: the corners of the first few triangles still showed in the shade beside the nose and the mouth
      const nr = kd.length, s = new Float32Array(nr * 3), cur = new Float32Array(nr * 3), own = []; for (const i of tri) { const r = rd[i], w = weld[r]; if (!cur[r * 3] && !cur[r * 3 + 1] && !cur[r * 3 + 2]) { own.push(r); cur[r * 3] = w[0]; cur[r * 3 + 1] = w[1]; cur[r * 3 + 2] = w[2]; } }
      for (let pass = 0; pass < 2; pass++) {
        s.fill(0); for (let t = 0; t < tri.length; t += 3) { const a = rd[tri[t]] * 3, b = rd[tri[t + 1]] * 3, c = rd[tri[t + 2]] * 3; for (let e = 0; e < 3; e++) { const x = cur[a + e], y = cur[b + e], z = cur[c + e]; s[a + e] += y + z; s[b + e] += x + z; s[c + e] += x + y; } }
        for (const r of own) { const a = r * 3, l = Math.hypot(s[a], s[a + 1], s[a + 2]) || 1, x = cur[a] + s[a] / l, y = cur[a + 1] + s[a + 1] / l, z = cur[a + 2] + s[a + 2] / l, m = Math.hypot(x, y, z) || 1; cur[a] = x / m; cur[a + 1] = y / m; cur[a + 2] = z / m; }
      }
      const edgeOf = new Uint8Array(nr); for (const i of rest) if (i < n0) edgeOf[rd[i]] = 1;   // where the plain skin goes on, its own normal
      for (const i of tri) { const r = rd[i]; if (!edgeOf[r]) { nn[i * 3] = cur[r * 3]; nn[i * 3 + 1] = cur[r * 3 + 1]; nn[i * 3 + 2] = cur[r * 3 + 2]; } }
      // inside the mouth (skin that looks at the middle of the mouth) it is dark: the sun lit the back of the lips bright orange
      dark = new Float32Array(kd.length).fill(1); shine = new Float32Array(kd.length).fill(1);
      if (C) for (const i of new Set(tri.concat(rest))) { if (hx[i * 4 + 3] < 0.5) continue; const x = hx[i * 4], y = hx[i * 4 + 1], z = hx[i * 4 + 2]; if (kd[i] > 2 || Math.abs(x) > 0.038 || Math.abs(y - my) > 0.03) continue; v.set(nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]).applyMatrix3(q.Nm).normalize(); const oz = z - mz - 0.026, oy = (y - my) * 0.6, d = 1 - 0.97 * st(0, 0.003, z - mz - 6 * x * x) * st(-0.15, 0.15, -(v.x * x + v.y * oy + v.z * oz) / Math.hypot(x, oy, oz)); dark[i] = d; shine[i] = d * (1 - st(0.1, 0.55, v.y) * (1 - st(0.026, 0.034, Math.abs(x))) * (1 - st(0.004, 0.009, Math.abs(y - my - 9 * x * x * 0.2)))); co[i * 3] *= d; co[i * 3 + 1] *= d; co[i * 3 + 2] *= d; }
    }
    for (let t = 0; t < thin.length; t += 3) {   // the needles: the three corners keep their places, the picture, colour and light come from the corner in between
      const L = [0, 1, 2].map(e => { const a = thin[t + (e + 1) % 3] * 3, b = thin[t + (e + 2) % 3] * 3; return Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]); }), c = thin[t + L.indexOf(Math.max(...L))];
      for (let e = 0; e < 3; e++) { const i = thin[t + e], m = kd.length; for (let w = 0; w < 3; w++) { p.push(p[i * 3 + w]); nn.push(nn[c * 3 + w]); if (C) co.push(co[c * 3 + w]); } uv.push(uv[c * 2], uv[c * 2 + 1]); for (let w = 0; w < 4; w++) { si.push(si[i * 4 + w]); sw.push(sw[i * 4 + w]); hx.push(hx[i * 4 + w]); } kd.push(kd[i]); thin[t + e] = m; needle.add(m); }
    }
    yield;
    // The mouth (2026-12-31, the user: "jagged edges especially when emoting"): the models' teeth are little stones of a few triangles. Near you a
    // person has one smooth row above and one below on an even curve, and what lies inside goes to the same skin: MOUTH lights it evenly.
    const inside = [], keep = l => { const out = []; for (let t = 0; t < l.length; t += 3) { const a = l[t], b = l[t + 1], c = l[t + 2]; if (kd[a] === 4) continue; (kd[a] === 7 || Math.max(dark[a] || 1, dark[b] || 1, dark[c] || 1) < 0.45 ? inside : out).push(a, b, c); } return out; };
    dark = Float32Array.from(kd, (v, i) => i < dark.length ? dark[i] : 1); const skin = keep(tri).concat(keep(thin), keep(r1), keep(r2));
    if (q.li >= 0) {
      const inv = q.A.clone().invert(), u = Math.max(0.6, Math.min(1.1, Math.abs(eye.x) / 0.03)), NX = 60, add = (x, y, z, bone, c) => { v.set(x * k, y * k, z * k).applyMatrix4(inv); p.push(v.x, v.y, v.z); nn.push(0, 0, 1); uv.push(0, 0); co.push(1, 1, 1); si.push(bone, 0, 0, 0); sw.push(1, 0, 0, 0); hx.push(x, y, z, 1); tint[kd.length] = c; kd.push(4); return kd.length - 1; };
      for (const upper of [true, false]) {
        const rows = upper ? [0.022, 0.01, 0.0035, 0.0008, 0] : [-0.018, -0.006, -0.002, 0], ids = [];
        for (const h of rows) for (let e = 0; e <= NX; e++) {
          const s = e / NX * 2 - 1, a = s * 1.42, side = Math.sin(a), w = (upper ? 0.0295 : 0.0265) * u, edge = upper ? my + (0.0002 + 0.0042 * side * side) * u : my - (0.0068 - 0.003 * side * side) * u;
          const cut = Math.pow(Math.abs(Math.cos(s * 6 * Math.PI)), 24), deep = 1 - 0.93 * st(0.34, 0.92, Math.abs(s)), low = upper ? 1 : 0.82, g = deep * low * (1 - 0.1 * cut * (Math.abs(h) > 0.0005 ? 1 : 0.3)) * (upper ? 1 - 0.3 * st(0.004, 0.012, h) : 1 - 0.4 * st(0.002, 0.008, -h));
          ids.push(add(w * side, edge + h * u, mz + ((upper ? 0.0125 : 0.0145) + 0.022 * (1 - Math.cos(a)) + (Math.abs(h) < 0.0005 ? 0.0007 : 0)) * u, upper ? q.hi : q.li, [0.86 * g, 0.83 * g, 0.765 * g]));
        }
        for (let r = 0; r + 1 < rows.length; r++) for (let e = 0; e < NX; e++) { const a = ids[r * (NX + 1) + e], b = ids[r * (NX + 1) + e + 1], c = ids[(r + 1) * (NX + 1) + e], d = ids[(r + 1) * (NX + 1) + e + 1]; inside.push(a, c, b, b, c, d); }
      }
    }
    yield; const main = share(pack(skin)); yield;
    const out = { geo: main, brow: browT.length ? share(pack(browT, true)) : null, mouth: inside.length ? share(pack(inside, 'mouth')) : null, tris: tri.length / 3 };
    fine.set(g, out); fine.set(out.geo, out); for (const x of [out.brow, out.mouth]) if (x) fine.set(x, FULL); return out;
  }
  function measure(list, m) {   // where the eyes and the lips are
    let my = -9, mz = 9; const eye = new THREE.Vector3(), q0 = list[0].q, o0 = list[0].o, at = o0.skeleton.bones.indexOf(m.bones.LidL);
    if (at < 0) return null;
    eye.setFromMatrixPosition(o0.skeleton.boneInverses[at].clone().invert()).applyMatrix4(o0.skeleton.boneInverses[q0.hi]).divideScalar(q0.k);
    for (const { q } of list) { if (q.li < 0) continue; for (let i = 0; i < q.P.count; i++) { if (q.kind && q.kind[i] > 2 || weightOf(q, i, q.li) < 0.4) continue; q.v.fromBufferAttribute(q.P, i).applyMatrix4(q.A).divideScalar(q.k); if (Math.abs(q.v.x) < 0.007 && q.v.y < eye.y - 0.056 && q.v.z < eye.z) { my = Math.max(my, q.v.y); mz = Math.min(mz, q.v.z); } } }
    if (my < -1) { my = eye.y - 0.068; mz = eye.z - 0.03; }
    return { ey: eye.y, my, mz };
  }
  function deltas(q, L) {
    if (q.ids) return;
    const ids = [], D = [], R = [], a = [0, 0, 0], b = [0, 0, 0], d = new THREE.Vector3(), h = 0.0015, n0 = SKIN.length;
    for (let i = 0; i < q.P.count; i++) {
      q.v.fromBufferAttribute(q.P, i).applyMatrix4(q.A).divideScalar(q.k); const { x, y, z } = q.v;
      if (z > L.mz + 0.075 || y > L.ey + 0.055 || y < L.my - 0.05 || q.kind && q.kind[i] > 2) continue;   // eyeballs, teeth and glasses are not skin
      if (weightOf(q, i, q.hi) + (q.li < 0 ? 0 : weightOf(q, i, q.li)) < 0.02) { /* an eyelid: it goes along too */ }
      const row = [], up = 1 - st(0.12, 0.4, q.li < 0 ? 0 : weightOf(q, i, q.li)); let any = 0; for (const k of SKIN) { push(k, x, y, z, L, a); if (k === 'ul') { a[0] *= up; a[1] *= up; a[2] *= up; } any = Math.max(any, Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2])); row.push(a[0], a[1], a[2]); }
      if (any < 0.00012) continue;
      q.n.fromBufferAttribute(q.N, i).applyMatrix3(q.Nm).normalize(); const nx = q.n.x, ny = q.n.y, nz = q.n.z;
      ids.push(i);
      for (let c = 0; c < n0; c++) {
        d.set(row[c * 3], row[c * 3 + 1], row[c * 3 + 2]).multiplyScalar(q.k).applyMatrix3(q.B); D.push(d.x, d.y, d.z);
        // the light: a pushed skin leans, n' = n - (gradient of the push)n
        const gr = []; for (let e = 0; e < 3; e++) { push(SKIN[c], x + (e === 0 ? h : 0), y + (e === 1 ? h : 0), z + (e === 2 ? h : 0), L, a); push(SKIN[c], x - (e === 0 ? h : 0), y - (e === 1 ? h : 0), z - (e === 2 ? h : 0), L, b); gr.push(-((a[0] - b[0]) * nx + (a[1] - b[1]) * ny + (a[2] - b[2]) * nz) / (2 * h)); }
        d.set(gr[0], gr[1], gr[2]); if (SKIN[c] === 'ul') d.multiplyScalar(up); const s = 1 / (new THREE.Vector3(1, 0, 0).applyMatrix3(q.Nm).length() || 1); d.applyMatrix3(q.Ni).multiplyScalar(1 / s).multiplyScalar(1); R.push(d.x, d.y, d.z);
      }
    }
    q.ids = Uint32Array.from(ids); q.D = Float32Array.from(D); q.R = Float32Array.from(R);
  }
  // gives one figure its own skin: the same geometry with its own places and normals
  function wear(u, m) {
    const list = []; m.obj.traverse(o => { if (!o.isSkinnedMesh) return; const q = prepare(o, m.bones, m.k); if (q) list.push({ o, q }); });
    const f = { list: [], w: {}, on: {} }; for (const k of ALL) { f.w[k] = 0; f.on[k] = 0; }
    const L = list.length && m.bones.LidL ? measure(list, m) : null; if (!L) return f;
    // some models are born with a scowl: how far the inner ends of the brows hang below their middle, as a push of `bi`
    { let a = 0, na = 0, b = 0, nb = 0; for (const { o, q } of list) { const all = /eyebrow/i.test(o.name); if (!all && !q.kind) continue; for (let i = 0; i < q.P.count; i++) { if (!all && q.kind[i] !== 1) continue; q.v.fromBufferAttribute(q.P, i).applyMatrix4(q.A).divideScalar(q.k); const x = Math.abs(q.v.x); if (x < 0.02) { a += q.v.y; na++; } else if (x > 0.028 && x < 0.042) { b += q.v.y; nb++; } } } f.relax = na && nb ? Math.max(0, Math.min(0.8, (b / nb - a / na) / 0.0095)) : 0; }
    for (const { o, q } of list) {
      deltas(q, L); if (!q.ids.length) continue;
      const g0 = o.geometry, g = new THREE.BufferGeometry(), n = q.P.count, p = new Float32Array(n * 3), r = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { p[i * 3] = q.P.getX(i); p[i * 3 + 1] = q.P.getY(i); p[i * 3 + 2] = q.P.getZ(i); r[i * 3] = q.N.getX(i); r[i * 3 + 1] = q.N.getY(i); r[i * 3 + 2] = q.N.getZ(i); }
      for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]);
      g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(r, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere;
      o.geometry = g; o.userData.faceOf = g0; o.userData.faceGeo = g; f.list.push({ o, g, q, p, r, g0 }); F.made++;
    }
    return f;
  }
  function write(f) {
    const n = SKIN.length, w = SKIN.map(k => f.on[k]);
    for (const { g, q, p, r } of f.list) {
      const { ids, D, R, P, N } = q;
      for (let j = 0; j < ids.length; j++) {
        const i = ids[j], b = j * n * 3; let x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), c = N.getY(i), e = N.getZ(i);
        for (let k = 0; k < n; k++) { const s = w[k]; if (!s) continue; const h = b + k * 3; x += D[h] * s; y += D[h + 1] * s; z += D[h + 2] * s; a += R[h] * s; c += R[h + 1] * s; e += R[h + 2] * s; }
        const l = Math.hypot(a, c, e) || 1; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; r[i * 3] = a / l; r[i * 3 + 1] = c / l; r[i * 3 + 2] = e / l;
      }
      const last = ids[ids.length - 1] * 3 + 3; for (const k of ['position', 'normal']) { const a = g.attributes[k]; a.updateRange.count = last; a.needsUpdate = true; }
    }
    F.writes++;
  }
  F.set = (u, mood, secs) => { if (!u || !MOODS[mood]) return; u.mood = mood; u.moodT = secs || 0; };
  F.rest = (u, mood) => { if (u) u.moodRest = mood; };
  F.tick = function (u, m, dt, near) {
    if (!u.mood && !u.moodRest && !m.face) return null;
    if (u.mood && u.moodT > 0 && (u.moodT -= dt) <= 0) u.mood = null;
    const f = m.face || (near ? (m.face = wear(u, m)) : null); if (!f) return null;
    const t = MOODS[u.mood || u.moodRest] || {}, talk = u.mouthOpen || 0, e = 1 - Math.exp(-dt * 9); let off = 0; f.t = (f.t || 0) + dt;
    f.talk = (f.talk || 0) + (talk - (f.talk || 0)) * e;
    for (const k of ALL) {
      let v = t[k] || 0; if (k === 'bi') v += (f.relax || 0) * (1 - Math.min(1, t.bd || 0)) * (1 - 0.3 * Math.min(1, t.bu || 0)), v = Math.min(v, 1.2, 1.45 - 0.7 * (t.bu || 0)); else if (k === 'bu') v += f.talk * 0.35 * (0.5 + 0.5 * Math.sin(f.t * 2.3)); else if (k === 'op' && talk > 0.02) v *= 0.35; else if (k === 'ul') v = Math.min(1, v + f.talk * 0.7);   // brows and the upper lip go with the voice
      f.w[k] += (v - f.w[k]) * e; off = Math.max(off, SKIN.includes(k) ? Math.abs(f.w[k] - f.on[k]) : 0);
    }
    if (near && off > 0.012) { for (const k of SKIN) f.on[k] = Math.abs(f.w[k]) < 0.004 ? 0 : f.w[k]; write(f); }
    return f.w;
  };
  // the fine skin on (true: it is on) or off. now = don't wait (a picture is being taken)
  const brows = new WeakMap(); let job = null, fed = 0;
  function browMat(map, c, own) {   // brows in the colour of the hair, lashes darker; own = the picture has only brows in it
    let by = brows.get(map); if (!by) brows.set(map, by = new Map()); let m = by.get(c); if (m) return m;
    m = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.75, metalness: 0, envMapIntensity: 0.3, vertexColors: !own, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const col = new THREE.Color(c), l = 0.299 * col.r + 0.587 * col.g + 0.114 * col.b; col.multiplyScalar(l > 0.45 ? 0.5 : l > 0.25 ? 0.62 : 0.85); const v = { value: col };
    m.onBeforeCompile = sh => { sh.uniforms.cftBrow = v; sh.fragmentShader = 'uniform vec3 cftBrow;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = cftBrow; diffuseColor.a *= min(1.0, texture2D(map, vUv).a * 1.15);'); };
    m.customProgramCacheKey = () => 'cftbrow'; by.set(c, m); return m;
  }
  // teeth and the inside of a mouth: only the light that is everywhere (sky, room), a little of its colour, never a ray of the low sun on one tooth
  const MOUTH = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide });
  MOUTH.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', 'outgoingLight = mix(vec3(dot(reflectedLight.indirectDiffuse, vec3(0.333))) * diffuseColor.rgb / max(0.001, dot(diffuseColor.rgb, vec3(0.333))), reflectedLight.indirectDiffuse, 0.35) * 1.7; outgoingLight *= 1.1 / (1.0 + dot(outgoingLight, vec3(0.333)));\n#include <output_fragment>'); };
  MOUTH.customProgramCacheKey = () => 'cftmouth';
  F.wearFine = function (m, on, now) {
    if (!m.fine) {
      if (!on) return true;
      if (!m.crowd) m.obj.traverse(o => { if (o.isSkinnedMesh && /teeth|tongue/i.test(o.name)) o.visible = false; });   // the quest givers' own teeth: F.fine makes better ones
      const todo = []; m.obj.traverse(o => { if (o.isSkinnedMesh && o.visible && !/teeth|low-poly|hair|short|bob|pony|afro|fedora|glasses|tongue/i.test(o.name)) todo.push(o); });
      const next = now ? null : todo.find(o => !fine.has(o.geometry));
      if (next) {   // one body at a time, 3 ms a frame
        const t = performance.now(); if (t - fed < 6) return false;
        if (!job || job.done || t - fed > 2000) job = { g: next.geometry, s: steps(next, m.bones, m.k, m.crowd), done: false };
        try { do job.done = job.s.next().done; while (!job.done && performance.now() - t < 3); } catch (e) { console.warn('cft-faces: ' + e.message); fine.set(job.g, FULL); job.done = true; }   // this one keeps the plain skin
        fed = performance.now(); return false;
      }
      m.fine = [];
      for (const o of todo) {
        const w = F.fine(o, m.bones, m.k, m.crowd); if (/eyebrow/i.test(o.name) && o.material.map && m.browC != null) o.material = browMat(o.material.map, m.browC, true);
        if (!w.geo) continue; const x = { o, full: o.geometry, geo: w.geo, brow: null, mouth: null };
        const own = (g, mat, name) => { const b = new THREE.SkinnedMesh(g, mat); b.name = name; b.bind(o.skeleton, o.bindMatrix); b.position.copy(o.position); b.quaternion.copy(o.quaternion); b.scale.copy(o.scale); b.frustumCulled = false; b.castShadow = false; b.receiveShadow = false; b.userData.noShadow = true; b.layers.mask = o.layers.mask; o.parent.add(b); return b; };
        if (w.mouth) x.mouth = own(w.mouth, MOUTH, 'softmouth');
        if (w.brow) { const b = x.brow = new THREE.SkinnedMesh(w.brow, browMat(o.material.map, m.browC == null ? 0x2a1c14 : m.browC)); b.name = 'softbrow'; b.bind(o.skeleton, o.bindMatrix); b.position.copy(o.position); b.quaternion.copy(o.quaternion); b.scale.copy(o.scale); b.frustumCulled = false; b.castShadow = false; b.receiveShadow = o.receiveShadow; b.userData.noShadow = true; b.layers.mask = o.layers.mask; o.parent.add(b); }
        m.fine.push(x);
      }
    }
    for (const x of m.fine) { x.o.geometry = on ? x.o.userData.faceGeo || x.geo : x.full; if (x.brow) x.brow.visible = on; if (x.mouth) x.mouth.visible = on; }
    return true;
  };
  F.drop = u => { const f = u && u.model && u.model.face; if (!f) return; for (const x of f.list) { x.o.geometry = x.g0; x.o.userData.faceOf = x.o.userData.faceGeo = null; x.g.dispose(); } u.model.face = null; };
  F.MOODS = MOODS;
  return F;
}

// ------------------------------------------------------------------ what a line feels like
const WAY = { max: 'smile', rosa: 'smile', kai: 'smile', star: 'proud', priya: 'proud', fine: 'calm', sam: 'love', dmitri: 'firm', bouchard: 'firm', okafor: 'calm', noor: 'calm', jay: 'thinking', kim: 'firm', zoe: 'smirk', grandpa: 'smile', luna: 'calm',
  chad: 'smirk', ollie: 'smile', benny: 'worried', evergreen: 'proud', mayor: 'proud', adjuster: 'firm', kid: 'joy', tomas: 'firm', busker: 'smile', tourist: 'smile', marcel: 'firm' };
const RULES = [
  ['laugh', /\bha+h?a\b|\bhaha|\blol\b|hilarious|funniest|laugh(ed|ing) (so|out)/i],
  ['sad', /\bcry(ing)?\b|\bcried\b|\bmiss (you|her|him|them|it|my)\b|\blonely\b|\balone\b|\bdied\b|\bfuneral\b|(?<!not )\bsorry\b|\bgoodbye\b|\bhurts?\b|never came|doesn't call|broke my heart|\bgave up\b|\blost (him|her|my|everything)\b|\bsad\b/i],
  ['worried', /\bcareful\b|\bplease\b|\bafraid\b|\bscared\b|\bworr(y|ied)\b|are you (okay|ok|all right)|you okay|\bhelp me\b|\btrouble\b|\bfever\b|\bdanger|\bnervous\b|\bpanic|\bhurry\b|\buh[- ]?oh\b|\bstolen\b|\bmissing\b|\bdisappeared\b/i],
  ['angry', /\bhow dare\b|\bstole\b|\bthief\b|\bthieves\b|\bhate\b|\bget out of here\b|\bliar\b|\bfurious\b|\bruin(ed|ing)?\b|\brevenge\b|\bcheat(ed|er|ing)?\b/i],
  ['surprised', /\bwhat\?!|\?!|!\?|\bno way\b|\bwait\b[.,!]|\bi knew it\b|\boh!|\bwhoa\b|\bwow\b|\bunbelievable\b|\bseriously\?|\breally\?/i],
  ['love', /\blove(ly|d)?\b|\bdate\b|\bbeautiful\b|\bengaged\b|\bmarr(y|ied)\b|\bheart\b|\bsweet\b|\bkiss|\bhug\b|\btiny socks\b/i],
  ['tired', /\btired\b|\bsleep(y|ing)?\b|\blong day\b|\bexhausted\b|\byawn/i],
  ['proud', /\blegend\b|\brespect\b|\bnot bad\b|\bwell done\b|\bproud\b|\bchampion\b|\bearned\b|\byou will do\b|\bgood work\b|\bnice work\b|\bimpress/i],
  ['joy', /\bperfect\b|\bamazing\b|\byes!|\byou did it\b|\bincredible\b|\bbest\b.*!|\bthank(s| you)\b|\bwonderful\b|\bfantastic\b|\bdelicious\b|\bhooray\b|\bparty\b|\bcongrat/i],
  ['smirk', /\bobviously\b|\bcuz\b.*\?|\btechnically\b|\bdon't tell\b|\bsecret\b|\btrust me\b|\bbet\b|\bsure\.\.\.|\bbetween us\b/i],
  ['firm', /\bbonk\b|\bfight\b|\bdefeat\b|\bstop (him|her|them|it)\b|\blisten\b|\brules?\b|\bdeadline\b|\bnow go\b|\bdo not\b|\bmust\b/i],
  ['thinking', /\bmaybe\b|\bperhaps\b|\bhmm*\b|\bi wonder\b|\bi think\b|\bstrange\b|\bweird\b|\bodd\b|\bi don't know\b/i],
];
function moodOf(line, who, kind) {
  const t = String(line || '').replace(/^[^:]{2,24}:\s/, '');
  for (const [m, re] of RULES) if (re.test(t)) return m;
  const shout = (t.match(/!/g) || []).length, way = WAY[who] || 'smile';
  if (shout >= 1) return way === 'firm' ? 'proud' : 'joy';
  if (/\?\s*$/.test(t)) return way === 'firm' ? 'thinking' : way;
  return kind === 'outro' && (way === 'calm' || way === 'thinking' || way === 'worried') ? 'smile' : way;
}
// you, while somebody talks to you: you feel along
const BACK = { laugh: 'laugh', joy: 'joy', love: 'smile', proud: 'proud', sad: 'sad', worried: 'worried', angry: 'worried', surprised: 'surprised', smirk: 'smile', firm: 'firm', thinking: 'thinking', tired: 'smile', smile: 'smile', calm: 'calm' };
window.CFTFaces = { create, moodOf, MOODS, back: m => BACK[m] || 'smile' };
})();
