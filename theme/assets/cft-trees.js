/* City Fun Time: realistic trees and bushes (2026-12-16, the user: "update the tree models to be more realistic").

   window.CFTTrees.build(THREE, {low}) -> { TREE, MID, LO, BUSH, stats }   (called once by cft-world.js)
     TREE[k] = {trunk, crown}   every branch, about 700 leafy cards: the trees right around you (the near pool, high quality)
     MID[k]                     the same skeleton and crown with fewer, larger cards: the rest of the streets near you
     LO[k]                      a trunk and a few dozen big cards: far away (and everything on low quality)
     BUSH[0..1]                 a round bush of leaf cards (1 = a little taller, it carries the flowers)
   k: 0 broadleaf (maple), 1 linden, 2 spruce, 3 birch, 4 crab apple. Faces nowhere: the world turns and scales each one.

   A tree grows as a skeleton of bent, tapering limbs (grow), tubes are drawn around it (tube) and cards are hung on the
   outer twigs (hang). A card is one quad showing a whole leafy twig from leaf-cards.jpg (tools/tree_leaves.py: red =
   brightness, green = cut-out, blue = twig). The three levels use the same limbs and the same card list (every n-th card,
   larger), so a tree keeps its shape when it changes level. Card normals point out of the crown, so light rolls over the
   whole tree softly; vertex colours darken the inside and the underside. Everything is seeded: the same trees every time. */
/* Since 2026-12-24 these are the low-quality trees and, on high quality, only the stand-ins for the first seconds: the real
   ones are grown in Blender (tools/tree_models.py -> trees.glb) and swapped into the same geometries by cft-world loadTrees. */
(function () {
'use strict';
const CELL = [[0, 0.5], [1 / 3, 0.5], [2 / 3, 0.5], [0, 0], [1 / 3, 0], [2 / 3, 0]];   // leaf-cards.jpg (3 x 2 cells): lower left corner of each kind's cell in uv

function build(THREE, o) {
  const low = !!(o && o.low), V = (x, y, z) => new THREE.Vector3(x, y, z);
  let seed = 1;
  const R = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffffff) / 0x1000000; }, rr = (a, b) => a + (b - a) * R();
  const UP = V(0, 1, 0);

  // a limb from p along d: {pts, r0, r1, lv}. up = how much it bends towards the sky (negative: it droops)
  function grow(p, d, len, r0, r1, lv, up, wob) {
    const n = lv === 0 ? 9 : lv === 1 ? 5 : 3, pts = [p.clone()], q = p.clone(), dir = d.clone().normalize();
    for (let i = 0; i < n; i++) {
      dir.x += rr(-wob, wob); dir.z += rr(-wob, wob); dir.y += up / n + rr(-wob, wob) * 0.5; dir.normalize();
      q.addScaledVector(dir, len / n); pts.push(q.clone());
    }
    return { pts, r0, r1, lv, dir: dir.clone() };
  }
  const along = (b, f) => { const i = Math.min(b.pts.length - 2, Math.floor(f * (b.pts.length - 1))), t = f * (b.pts.length - 1) - i; return b.pts[i].clone().lerp(b.pts[i + 1], t); };
  const dirAt = (b, f) => { const i = Math.min(b.pts.length - 2, Math.floor(f * (b.pts.length - 1))); return b.pts[i + 1].clone().sub(b.pts[i]).normalize(); };
  // a direction leaning `tilt` radians away from d, turned `a` around it
  function side(d, a, tilt) {
    const u = Math.abs(d.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), s = u.cross(d).normalize(), t = d.clone().cross(s);
    return d.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(s, Math.cos(a) * Math.sin(tilt)).addScaledVector(t, Math.sin(a) * Math.sin(tilt)).normalize();
  }

  // ---- one species = {limbs, cards: [{p, d, s (size), w (width / height)}], centre, rad, y0, y1, bark}
  function species(k) {
    seed = [71, 1203, 8807, 433][k];
    const limbs = [], cards = [];
    const card = (p, d, s, flat) => cards.push({ p, d: d.clone().normalize(), s, flat, a: R() * 6.283, b: rr(0.88, 1.12) });
    if (k === 2) {   // spruce: whorls of boughs round one straight stem, drooping low down, reaching up at the top
      const H = 8.1, stem = grow(V(0, 0, 0), UP, H, 0.19, 0.02, 0, 0, 0.012);
      limbs.push(stem);
      for (let y = 0.95, w = 0; y < H - 0.35; y += rr(0.3, 0.38), w++) {
        const f = y / H, len = 2.05 * Math.pow(1 - f, 0.82) + 0.16, n = f < 0.75 ? 6 : 5;
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.283 + w * 2.4 + rr(-0.2, 0.2), e = -0.3 + 0.75 * f + rr(-0.08, 0.08), L = len * rr(0.85, 1.1), p = along(stem, f);
          const b = grow(p, V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), L, 0.035 * (1 - f) + 0.008, 0.005, 2, 0.3, 0.03);
          limbs.push(b);
          const m = Math.max(1, Math.round(L / 0.55));
          for (let j = 0; j < m; j++) { const t = m === 1 ? 0.12 : 0.08 + 0.62 * j / (m - 1); card(along(b, t), dirAt(b, t).add(V(0, -0.1, 0)), Math.min(1.15, 0.5 + L * 0.42) * rr(0.9, 1.1), true); }
        }
      }
      card(V(0, H - 0.75, 0), UP, 0.85); card(V(0, H - 0.7, 0), UP, 0.8);
      return { limbs, cards, c: V(0, 3.6, 0), rad: 2.2, y0: 0.6, y1: 8.2 };
    }
    const twigs = (b, n, len, tilt, up, size, from) => {   // side twigs of a limb, each carrying leafy cards out to its tip
      for (let i = 0; i < n; i++) {
        const f = from + (1 - from) * (i + R() * 0.6) / n, d = side(dirAt(b, f), i * 2.4 + R(), tilt * rr(0.8, 1.2)), L = len * rr(0.7, 1.2) * (1.15 - 0.45 * f);
        const t = grow(along(b, f), d, L, Math.max(0.01, b.r0 * 0.34), 0.005, 2, up, 0.12);
        limbs.push(t);
        for (let j = 0; j < 5; j++) { const q = 0.2 + 0.2 * j; card(along(t, q), side(dirAt(t, q), j * 2.4 + R() * 2, j === 4 ? 0.25 : rr(0.5, 1.0)), size * rr(0.82, 1.18)); }
      }
      for (let j = 0; j < 3; j++) card(along(b, 0.8 + 0.1 * j), side(b.dir, j * 2.1, 0.35), size);
    };
    if (k === 0) {   // a street maple: a short trunk forking into heavy limbs under a wide dome
      const t = grow(V(0, 0, 0), UP, 2.5, 0.235, 0.17, 0, 0, 0.02);
      limbs.push(t);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + rr(-0.25, 0.25), e = i < 5 ? rr(0.62, 0.92) : rr(1.15, 1.35), b = grow(along(t, i < 5 ? rr(0.84, 1) : 1), V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), i < 5 ? rr(2.4, 2.9) : 3.1, 0.12, 0.025, 1, 0.12, 0.1);
        limbs.push(b); twigs(b, 9, 1.15, 0.95, 0.25, 0.95, 0.3);
      }
      const l = grow(along(t, 1), V(0.08, 1, -0.05), 3.3, 0.14, 0.025, 1, 0.1, 0.08); limbs.push(l); twigs(l, 11, 1.2, 1.05, 0.2, 0.95, 0.28);
      return { limbs, cards, c: V(0, 4.5, 0), rad: 2.75, y0: 2.6, y1: 6.9 };
    }
    if (k === 1) {   // a linden: one straight leader to the top, a tall oval crown
      const t = grow(V(0, 0, 0), UP, 6.6, 0.2, 0.025, 0, 0, 0.018);
      limbs.push(t);
      for (let i = 0; i < 17; i++) {
        const f = 0.36 + 0.6 * i / 16, a = i * 2.4 + rr(-0.2, 0.2), e = 0.5 + 0.55 * (f - 0.36), u = (f - 0.36) / 0.6, L = 0.55 + 1.35 * Math.sin(Math.PI * Math.min(1, 0.28 + u * 0.72));
        const b = grow(along(t, f), V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), L, 0.07 * (1.15 - f * 0.7), 0.012, 1, 0.2, 0.08);
        limbs.push(b); twigs(b, 5, 0.75, 0.9, 0.15, 0.82, 0.3);
      }
      return { limbs, cards, c: V(0, 4.8, 0), rad: 2.2, y0: 2.3, y1: 7.4 };
    }
    // a birch: two slim white stems, fine limbs, twigs that hang
    for (const [x, z, dx, dz, H, r] of [[0, 0, 0.05, 0.02, 6.1, 0.125], [0.06, 0.03, -0.17, 0.07, 5.2, 0.09]]) {
      const t = grow(V(x, 0, z), V(dx, 1, dz), H, r, 0.015, 0, 0.1, 0.03);
      limbs.push(t);
      for (let i = 0; i < 11; i++) {
        const f = 0.4 + 0.56 * i / 10, a = i * 2.4 + x * 20 + rr(-0.3, 0.3), e = rr(0.7, 1.0), b = grow(along(t, f), V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), 1.75 * (1.2 - f * 0.75), 0.04 * (1.3 - f), 0.008, 1, -0.5, 0.1);
        limbs.push(b);
        for (let j = 0; j < 5; j++) {   // hanging twigs
          const q = 0.35 + 0.16 * j, h = grow(along(b, q), side(dirAt(b, q), j * 2.4 + R(), 0.9), rr(0.5, 0.95), 0.009, 0.003, 2, -1.8, 0.08);
          limbs.push(h);
          for (let m = 0; m < 3; m++) card(along(h, 0.1 + 0.34 * m), dirAt(h, 0.1 + 0.34 * m).add(V(rr(-0.4, 0.4), -0.2, rr(-0.4, 0.4))), rr(0.6, 0.8));
        }
      }
    }
    return { limbs, cards, c: V(-0.2, 4.5, 0.1), rad: 2.0, y0: 2.4, y1: 6.9, birch: true };
  }

  // ---- tubes: one ring per point of a limb, smooth normals, a flared foot with root ridges on the trunk
  function tube(out, b, sides, sp, step) {
    const P = b.pts.filter((_, i) => i % step === 0 || i === b.pts.length - 1), base = out.p.length / 3;
    if (b.lv === 0 && b.pts[0].y === 0 && step === 1) P.splice(1, 0, b.pts[0].clone().lerp(b.pts[1], 0.12), b.pts[0].clone().lerp(b.pts[1], 0.35));   // rings for the root flare
    const c = new THREE.Color(sp.birch && b.lv < 2 ? 0xe9e5dc : sp.birch ? 0x5a4638 : 0x6e5442), n = P.length, s = V(1, 0, 0), t = V(0, 0, 0), d = V(0, 0, 0);
    let len = 0; const L = [0]; for (let i = 1; i < n; i++) L.push(len += P[i].distanceTo(P[i - 1]));
    for (let i = 0; i < n; i++) {
      d.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
      s.addScaledVector(d, -s.dot(d)); if (s.lengthSq() < 1e-4) s.set(0, 0, 1).addScaledVector(d, -d.z); s.normalize(); t.crossVectors(d, s);
      const r = b.r0 + (b.r1 - b.r0) * Math.pow(L[i] / len, b.lv ? 0.8 : 1), y = P[i].y;
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * 6.283185, flare = b.lv === 0 ? 0.75 * Math.exp(-y / 0.16) * (1 + 0.35 * Math.cos(a * 5 + 1)) : 0, ca = Math.cos(a), sa = Math.sin(a), q = r * (1 + flare);
        out.p.push(P[i].x + (s.x * ca + t.x * sa) * q, P[i].y + (s.y * ca + t.y * sa) * q, P[i].z + (s.z * ca + t.z * sa) * q);
        out.n.push(s.x * ca + t.x * sa, s.y * ca + t.y * sa + (flare ? 0.35 : 0), s.z * ca + t.z * sa);
        let k = (b.lv === 0 ? 0.62 + 0.38 * Math.min(1, y / 0.5) : 1) * (y > sp.y0 + 0.6 ? 0.72 : 1);   // dark at the ground and up inside the crown
        if (sp.birch && b.lv < 2) { const h = Math.sin((i * 12.9898 + j % sides * 78.233 + b.r0 * 999)) * 43758.5453; if (h - Math.floor(h) < 0.16) k *= 0.25; }
        out.c.push(c.r * k, c.g * k, c.b * k);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, e = a + sides + 1; out.i.push(a, a + 1, e, a + 1, e + 1, e); }
  }
  function trunk(sp, lvl) {
    const out = { p: [], n: [], c: [], i: [] };
    for (const b of sp.limbs) {
      if (lvl === 0) tube(out, b, b.lv === 0 ? 10 : b.lv === 1 ? 6 : 3, sp, 1);
      else if (lvl === 1 && b.lv < 2) tube(out, b, b.lv === 0 ? 6 : 3, sp, b.lv === 0 ? 3 : 5);
      else if (lvl === 2 && b.lv === 0) tube(out, b, 4, sp, 9);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
    g.setIndex(out.i); g.computeBoundingSphere();
    return g;
  }

  // ---- cards: every `every`-th one, `grow` times larger. flat = lies like a bough (spruce), else turned at random
  function crown(sp, k, every, big) {
    const p = [], n = [], c = [], uv = [], ix = [], x = V(0, 0, 0), y = V(0, 0, 0), q = V(0, 0, 0), nn = V(0, 0, 0), [u0, v0] = CELL[k];
    for (let i = 0; i < sp.cards.length; i += every) {
      const a = sp.cards[i], h = a.s * big, w = h * (a.flat ? 0.85 : 1), base = p.length / 3;
      y.copy(a.d);
      x.crossVectors(y, UP); if (x.lengthSq() < 1e-3) x.set(1, 0, 0); x.normalize();
      x.applyAxisAngle(y, a.flat ? Math.sin(a.a) * 0.45 : a.a);
      const back = every > 1 ? 0.16 * h * (1 - 1 / big) : 0;   // a larger card starts further in, so the crown keeps its outline
      for (const [sx, sy] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
        q.copy(a.p).addScaledVector(x, sx * w).addScaledVector(y, sy * h - back * 2);
        nn.set((q.x - sp.c.x) / sp.rad, (q.y - sp.c.y) / sp.rad * 0.8 + 0.42, (q.z - sp.c.z) / sp.rad).addScaledVector(y, 0.25).normalize();
        const up = Math.min(1, Math.max(0, (q.y - sp.y0) / (sp.y1 - sp.y0)));
        const axis = k === 2 ? sp.rad * Math.max(0.12, 1 - q.y / 8.4) : sp.rad, out = Math.min(1, k === 2 ? Math.hypot(q.x, q.z) / axis : q.distanceTo(sp.c) / sp.rad);
        const s = Math.min(1.08, 0.56 + 0.2 * up + 0.32 * out * out) * a.b;   // lit in linear light: 0.56 is already a deep shade
        p.push(q.x, q.y, q.z); n.push(nn.x, nn.y, nn.z); c.push(s, s, s); uv.push(u0 + (sx + 0.5) / 3, v0 + sy * 0.5);
      }
      ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix); g.computeBoundingSphere();
    return g;
  }

  function bush(tall, sd) {   // twigs fanning out of the ground
    seed = sd;
    const cards = [];
    for (let i = 0; i < 64; i++) {
      const a = i * 2.4, e = Math.acos(1 - (i + 0.5) / 64 * 0.95), d = V(Math.cos(a) * Math.sin(e), Math.cos(e) + 0.12, Math.sin(a) * Math.sin(e));
      cards.push({ p: V(d.x * 0.34 + rr(-0.12, 0.12), Math.max(0.02, d.y * 0.34 * tall - 0.05), d.z * 0.34 + rr(-0.12, 0.12)), d: d.add(V(rr(-0.25, 0.25), rr(0, 0.3), rr(-0.25, 0.25))).normalize(), s: rr(0.5, 0.72), a: R() * 6.283, b: rr(0.85, 1.12) });
    }
    return crown({ cards, c: V(0, 0.25, 0), rad: 0.95, y0: -0.2, y1: 1.1 }, 5, 1, 1);
  }

  // kind 4 (the crab apple) borrows the maple's skeleton, smaller
  const SP = [0, 1, 2, 3, 0].map(species), lv = (i, every, big) => SP.map((s, k) => { const t = { trunk: trunk(s, i), crown: crown(s, k, every, big) }; if (k === 4) { t.trunk.scale(0.8, 0.68, 0.8); t.crown.scale(0.8, 0.68, 0.8); } return t; });
  const out = { MID: low ? null : lv(2, 13, 2.5), LO: lv(2, low ? 8 : 13, low ? 2.05 : 2.5), TREE: low ? null : lv(2, 13, 2.5), BUSH: low ? null : [bush(1, 17), bush(1.15, 91)] };
  const tris = g => g.index.count / 3;
  out.stats = {}; for (const k of ['TREE', 'MID', 'LO']) if (out[k]) out.stats[k] = out[k].map(t => [tris(t.trunk), tris(t.crown)]);
  return out;
}
window.CFTTrees = { build };
})();
