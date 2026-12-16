/* City Fun Time: crazy hair (2026-12-16, the user: "also give everyone crazier hair").
   Every person gets a hairdo made of real locks: tapered tubes that grow out of a cap over the skull, dark at the root in
   the person's own hair colour and dyed towards the tips. The realistic models (cast + townspeople) have their hair baked
   into one mesh, so the hairdo is parented to the Head bone and its cap covers what is there; built figures get it on
   their head group.

   const H = CFTHair.create(THREE)
     H.STYLES            names, index = style
     H.geo(style, root, tip)  -> BufferGeometry {position, normal, color, mk}, origin = the middle of the skull, the crown
                         at y = CROWN, faces -z, for a head of the usual size in metres. Cached: never dispose it.
     H.pick(look)        -> {style, root, tip} or null (bald by choice: look.wild === -1). look.wild = a style index (the
                         "Crazy hair" row in Your look); without it the look's own seed decides, so a person keeps it.
                         Anyone in a hat, a beanie or a crown gets a style that grows out from under it.
   No three.js scene access here; cft-world puts the meshes on heads (wearHair) and makes them wobble (syncModels). */
(function () {
'use strict';
const CROWN = 0.105, RX = 0.083, RZ = 0.102;   // the skull cap: half width, height over the middle, half depth
const STYLES = ['Giant afro', 'Sky-high mohawk', 'Electric spikes', 'Ice-cream swirl', 'Antenna pigtails', 'Troll doll', 'Wild dreads', 'Corkscrew curls', 'Wind tunnel', 'Mad professor', 'Pompom buns', 'Liberty crown'];
const HATTED = [9, 6];   // the styles that leave the top of the head free
const DYES = [0xff3d8b, 0x22d3c5, 0x8b5cff, 0xff8a1f, 0x4ade4a, 0x3b9dff, 0xffd21f, 0xff4b3e, 0xf7f3ff];

function create(THREE) {
  const cache = new Map(), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  const _a = new THREE.Color(), _b = new THREE.Color();

  // collects tubes and balls into one indexed geometry
  function Maker(root, tip) {
    const P = [], N = [], C = [], I = [];
    _a.setHex(root); _b.setHex(tip);
    const r0 = [_a.r, _a.g, _a.b], t0 = [_b.r, _b.g, _b.b];
    const col = (k, sh) => { for (let i = 0; i < 3; i++) C.push(Math.min(1, (r0[i] + (t0[i] - r0[i]) * k) * sh)); };
    return {
      // a lock along pts (Vector3s), radius r at the root tapering to r1; dye = [colour mix at the root, at the tip]
      lock(pts, r, r1, dye, sides, sh) {
        const n = pts.length, s = sides || 5, base = P.length / 3, d = dye || [0, 1], shade = sh || 1;
        let side = null;
        for (let j = 0; j < n; j++) {
          const t = pts[Math.min(n - 1, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize();
          if (!side) side = t.clone().cross(Math.abs(t.y) < 0.9 ? UP : V(1, 0, 0)).normalize();
          else side.addScaledVector(t, -side.dot(t)).normalize();
          const up = t.clone().cross(side), k = j / (n - 1), rr = j === n - 1 ? Math.min(r1, 0.0015) : r + (r1 - r) * k * k;
          for (let i = 0; i < s; i++) {
            const a = i / s * Math.PI * 2, nx = side.x * Math.cos(a) + up.x * Math.sin(a), ny = side.y * Math.cos(a) + up.y * Math.sin(a), nz = side.z * Math.cos(a) + up.z * Math.sin(a);
            P.push(pts[j].x + nx * rr, pts[j].y + ny * rr, pts[j].z + nz * rr); N.push(nx, ny, nz);
            col(d[0] + (d[1] - d[0]) * k, shade * (0.62 + 0.38 * Math.min(1, k * 2.5)) * (0.93 + 0.14 * (i % 2)));
          }
        }
        for (let j = 0; j + 1 < n; j++) for (let i = 0; i < s; i++) { const a = base + j * s + i, b = base + j * s + (i + 1) % s; I.push(a, b, b + s, a, b + s, a + s); }
      },
      // a rounded blob; dark underneath
      ball(x, y, z, rx, ry, rz, k, sh, u, v) {
        u = u || 10; v = v || 7;
        const base = P.length / 3;
        for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) {
          const th = j / v * Math.PI, ph = i / u * Math.PI * 2, nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
          P.push(x + nx * rx, y + ny * ry, z + nz * rz);
          const l = Math.hypot(nx / rx, ny / ry, nz / rz) || 1; N.push(nx / rx / l, ny / ry / l, nz / rz / l);
          col(k, (sh || 1) * (0.74 + 0.26 * (ny * 0.5 + 0.5)));
        }
        for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const a = base + j * (u + 1) + i, b = a + u + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
      },
      // the cap of hair on the skull: from the forehead hairline over the top down to the neck
      cap(k) {
        const base = P.length / 3, u = 18, v = 8;
        for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) {
          const ph = i / u * Math.PI * 2, back = (Math.cos(ph) + 1) / 2;   // ph 0 = the back of the head (+z)
          const low = 1.12 + 0.72 * Math.pow(back, 0.8), th = j / v * low;  // the hairline: high in front, low at the neck
          const nx = Math.sin(th) * Math.sin(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.cos(ph);
          P.push(nx * RX, ny * CROWN, nz * RZ + 0.004); N.push(nx, ny, nz);
          col(k || 0, 0.7 + 0.16 * ((i % 2) ? 1 : 0));
        }
        for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const a = base + j * (u + 1) + i, b = a + u + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
      },
      build() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('mk', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(7), 1));   // 7 = hair strands (cft-gfx pbr)
        g.setIndex(I); g.computeBoundingSphere();
        return g;
      },
    };
  }
  // a point on the skull: az = round the head (0 = the back, PI = the face), el = angle down from the crown
  const skull = (az, el, k) => V(Math.sin(el) * Math.sin(az) * RX * (k || 0.96), Math.cos(el) * CROWN * (k || 0.96), Math.sin(el) * Math.cos(az) * RZ * (k || 0.96) + 0.004);
  // a lock's path: from p along dir for len, pulled by `droop` (down), swaying by `bend` (a vector)
  function path(p, dir, len, droop, bend, n) {
    const out = [], d = dir.clone().normalize();
    for (let i = 0; i <= (n || 5); i++) {
      const t = i / (n || 5), q = p.clone().addScaledVector(d, len * t);
      q.y -= droop * len * t * t; if (bend) q.addScaledVector(bend, len * t * t);
      out.push(q);
    }
    return out;
  }
  const spiral = (p, dir, len, rad, turns, droop, n) => path(p, dir, len, droop, null, n || 14).map((q, i, A) => {
    const t = i / (A.length - 1), a = t * turns * Math.PI * 2, r = rad * Math.min(1, t * 4);
    return q.add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
  });

  const MAKE = [
    (m, R) => { // giant afro: a cloud of curls, dyed on the outside
      m.ball(0, 0.085, 0.025, 0.165, 0.15, 0.155, 0.1, 0.8, 16, 11);
      for (let i = 0; i < 64; i++) {
        const y = 1 - (i + 0.5) / 64 * 1.45, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * r;
        if (z < -0.35 && y < 0.35) continue;   // the face stays free
        const s = 0.036 + 0.016 * R(i);
        m.ball(Math.sin(a) * r * 0.165, 0.085 + y * 0.152, 0.025 + z * 0.155, s, s, s, 0.25 + 0.7 * R(i + 90), 0.85 + 0.25 * R(i + 40), 7, 5);
      }
    },
    (m, R) => { // sky-high mohawk: a fan of blades from the forehead to the neck
      for (let i = 0; i < 17; i++) {
        const t = i / 16, el = -1.0 + t * 2.75, az = el < 0 ? Math.PI : 0, p = skull(az, Math.abs(el)), d = V(0, p.y * 1.5 + 0.04, p.z * 0.8);
        for (const sx of [-0.35, 0.35]) m.lock(path(V(sx * 0.02, p.y, p.z), V(sx * 0.12, d.y, d.z), 0.2 + 0.1 * Math.sin(t * Math.PI) + 0.03 * R(i), 0.05, V(0, 0, 0.18)), 0.02, 0.006, [0.05, 1], 5);
      }
    },
    (m, R) => { // electric spikes: straight out, everywhere
      for (let i = 0; i < 46; i++) {
        const el = 0.15 + Math.sqrt(i / 46) * 1.75, az = i * 2.39996, front = Math.cos(az) < -0.3;
        if (front && el > 1.0) continue;
        const p = skull(az, el);
        m.lock(path(p, V(p.x * 1.15, p.y + 0.035, p.z), 0.13 + 0.09 * R(i), 0, null, 2), 0.019, 0.002, [0, 1.1], 5);
      }
    },
    (m, R) => { // ice-cream swirl: one fat coil winding up to a point
      const pts = [];
      for (let i = 0; i <= 74; i++) { const t = i / 74, a = t * Math.PI * 2 * 5.2, r = 0.098 * Math.pow(1 - t, 0.75); pts.push(V(Math.sin(a) * r, 0.055 + t * 0.34, Math.cos(a) * r * 1.1 + 0.02 + 0.03 * t * t)); }
      m.lock(pts, 0.042, 0.006, [0, 1], 8);
      for (let i = 0; i < 7; i++) m.lock(spiral(skull((R(i) < 0.5 ? 1 : -1) * (1.2 + 0.5 * R(i + 9)), 1.35), V(R(i + 3) - 0.5, -0.2, -0.2), 0.11, 0.014, 2.5, 0.8, 10), 0.007, 0.002, [0.2, 1], 4);
    },
    (m, R) => { // antenna pigtails: two braids that defy gravity
      for (const sx of [-1, 1]) {
        const p = V(sx * 0.07, 0.065, 0.02), c = path(p, V(sx * 1.1, 0.75, 0.1), 0.34, -0.55, V(sx * -0.25, 0, 0.1), 12);
        m.ball(p.x + sx * 0.012, p.y + 0.008, p.z, 0.024, 0.024, 0.024, 1, 1.1, 8, 6);
        for (let k = 0; k < 3; k++) m.lock(c.map((q, i) => { const a = i * 1.35 + k * 2.094, r = 0.017 * (1 - i / 16); return q.clone().add(V(Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 0.5) * r)); }), 0.019, 0.008, [0.1, 1], 5);
        const e = c[c.length - 1];
        for (let k = 0; k < 7; k++) m.lock(path(e, V(sx * 0.3 + (R(k) - 0.5) * 1.6, 1, (R(k + 8) - 0.5) * 1.6), 0.075, 0.3, null, 3), 0.008, 0.002, [0.9, 1.1], 4);
      }
      for (let i = 0; i < 6; i++) m.lock(path(skull(Math.PI + (i - 2.5) * 0.2, 0.75), V((i - 2.5) * 0.1, 0.15, -1), 0.085, 0.75, null, 4), 0.014, 0.004, [0, 0.35], 4);   // a fringe
    },
    (m, R) => { // troll doll: one flame straight up
      for (let i = 0; i < 44; i++) {
        const el = Math.sqrt(i / 44) * 1.4, az = i * 2.39996, p = skull(az, el);
        if (Math.cos(az) < -0.2 && el > 1.05) continue;
        const L = 0.36 - 0.12 * (el / 1.4) + 0.06 * R(i);
        m.lock(path(p, V(p.x * 2.6, 0.2, p.z * 2.0), L, 0, V(-p.x * 7.5, 0.1, -p.z * 5.5), 6), 0.024, 0.003, [0, 1.15], 5);
      }
    },
    (m, R) => { // wild dreads: ropes flung out from the crown, falling round the shoulders
      for (let i = 0; i < 34; i++) {
        const az = i * 2.39996, f = Math.cos(az), el = 0.5 + 1.0 * R(i), p = skull(az, el);
        if (f < -0.55) continue;
        m.lock(path(p, V(p.x * 1.6, 0.05 + 0.05 * R(i + 5), p.z * 1.5 + 0.02), 0.24 + 0.1 * R(i + 11), 1.15, V((R(i + 2) - 0.5) * 0.4, 0, (R(i + 3) - 0.3) * 0.4), 7), 0.0135, 0.009, [0, 0.35 + 0.8 * R(i + 20)], 5);
      }
    },
    (m, R) => { // corkscrew curls: springs in every direction
      for (let i = 0; i < 30; i++) {
        const az = i * 2.39996, el = 0.2 + 1.35 * Math.sqrt(i / 30), p = skull(az, el);
        if (Math.cos(az) < -0.35 && el > 0.95) continue;
        m.lock(spiral(p, V(p.x * 1.6, p.y + 0.02, p.z * 1.3), 0.19 + 0.06 * R(i), 0.021, 3.2, 0.55, 15), 0.0095, 0.004, [0.05, 1], 4);
      }
    },
    (m, R) => { // wind tunnel: all of it swept back and to one side, for ever
      for (let i = 0; i < 40; i++) {
        const t = i / 40, az = Math.PI + (R(i) - 0.5) * 3.6, el = 0.1 + 1.15 * R(i + 50), p = skull(az, el);
        m.lock(path(p, V(p.x * 1.5 + 0.06, 0.16 + 0.05 * R(i + 7), p.z * 0.6 - 0.03), 0.3 + 0.12 * R(i + 9), 0.25, V(0.75, 0.15 * Math.sin(t * 20), 0.75), 7), 0.02, 0.003, [0, 1], 5);
      }
    },
    (m, R) => { // mad professor: bald on top, a thunderstorm at the sides and the back
      for (let i = 0; i < 46; i++) {
        const sx = i % 2 ? 1 : -1, az = sx * R(i) * 1.95, el = 1.15 + 0.6 * R(i + 4), p = skull(az, el);
        m.lock(path(p, V(p.x * 2.1, 0.02 + 0.1 * R(i + 6), p.z * 1.1 + 0.02 * R(i + 8)), 0.13 + 0.1 * R(i + 1), -0.35 + 0.8 * R(i + 2), V((R(i + 3) - 0.5) * 0.9, 0, (R(i + 5) - 0.5) * 0.9), 5), 0.015, 0.003, [0.05, 0.9], 4);
      }
    },
    (m, R) => { // pompom buns: three furry planets
      for (const [x, y, z, r] of [[-0.088, 0.115, 0.01, 0.072], [0.088, 0.115, 0.01, 0.072], [0, 0.17, 0.055, 0.085]]) {
        m.ball(x, y, z, r * 0.86, r * 0.86, r * 0.86, 0.4, 0.85, 10, 8);
        for (let i = 0; i < 26; i++) { const b = 1 - (i + 0.5) / 26 * 2, a = i * 2.39996, q = Math.sqrt(1 - b * b), d = V(Math.sin(a) * q, b, Math.cos(a) * q); m.lock(path(V(x, y, z).addScaledVector(d, r * 0.75), d, r * 0.5 + 0.008 * R(i), 0.2, null, 2), 0.015, 0.003, [0.45, 1.1], 4); }
      }
      for (let i = 0; i < 7; i++) m.lock(path(skull(Math.PI + (i - 3) * 0.19, 0.72), V((i - 3) * 0.09, 0.12, -1), 0.09, 0.8, null, 4), 0.014, 0.004, [0, 0.3], 4);
    },
    (m) => { // liberty crown: nine great rays
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) / 4 * 1.35, p = V(Math.sin(a) * RX * 0.9, Math.cos(a) * CROWN * 0.85, -0.012);
        m.lock(path(p, V(Math.sin(a), Math.cos(a) + 0.12, -0.1), 0.27 - 0.05 * Math.abs(i - 4) / 4, 0, null, 3), 0.031, 0.002, [0, 1.1], 6);
      }
      for (let i = 0; i < 12; i++) { const p = skull((i - 5.5) * 0.28, 1.0 + (i % 3) * 0.2); m.lock(path(p, V(p.x, 0.05, p.z + 0.03), 0.13, 0.6, null, 4), 0.02, 0.004, [0, 0.8], 5); }
    },
  ];

  const H = {
    STYLES, CROWN,
    geo(style, root, tip) {
      style = ((style | 0) % MAKE.length + MAKE.length) % MAKE.length;
      const key = style + '|' + root + '|' + tip;
      let g = cache.get(key);
      if (!g) {
        const m = Maker(root, tip), R = i => { const x = Math.sin((i + 1) * 127.1 + style * 311.7) * 43758.5453; return x - Math.floor(x); };
        if (style !== 9) m.cap(0);
        MAKE[style](m, R);
        cache.set(key, g = m.build());
      }
      return g;
    },
    pick(look, own) {   // own = the model's real hair colour (the root matches what shows underneath)
      if (!look || look.wild === -1 || look.silly === 'cone' || look.silly === 'antlers' || look.silly === 'propeller') return null;
      const c = v => v == null ? 0 : v;
      const seed = look.hs != null ? look.hs * 7 + (c(look.shirt) % 97) : (c(look.hair) % 89) + (c(look.shirt) % 97) + 5;
      let style = look.wild != null ? look.wild : seed % STYLES.length;
      if (look.hat || look.beanie || look.crown || look.hatted || look.silly === 'party') style = HATTED[seed % 2];
      // natural root colours in steps, so people share shapes instead of each building their own
      const q = v => Math.round(v / 24) * 24, h = own != null ? own : c(look.hair), root = (Math.min(255, q(h >> 16 & 255)) << 16) | (Math.min(255, q(h >> 8 & 255)) << 8) | Math.min(255, q(h & 255));
      return { style, root, tip: DYES[(seed * 5 + style * 3) % DYES.length] };
    },
  };
  return H;
}
window.CFTHair = { create, STYLES };
})();
