/* City Fun Time: wacky street events, the first ten and the engine for all of them (2026-12-24; fourteen more: cft-weird.js). The user: "come up with 10 more wacky things that can happen in
   this game." Every one has a thing to DO, not only something to look at, and each asks for something else:
   - wgiant   you are house-sized: walking stomps, traffic bounces off your ankles, a jump lands as a shockwave (scale)
   - wlava    the ground is lava: hop over donuts, couches, cars and heads; touching it just toasts you upwards (platforms)
   - wbeat    the buildings dance, the street is a disco floor: jump or swing on the beat for a combo (rhythm)
   - wmafia   five baguettes for a pigeon in a hat, or his boys carry you off (collect against the clock)
   - wstrike  the cars grew legs: run under one to tickle it down, bounce on its roof to send it back to work (cars)
   - wbubble  the street is bubble wrap: every step pops, a landing pops a lot, gold ones launch you (touch)
   - whand    a gloved hand from the sky picks up cars, pokes at you (dodge) and wants a high five (timing)
   - wkitten  a house-sized kitten chases your laser pointer: the dot is where you look (aiming)
   - wball    a runaway meatball: jump on, steer it, it grows with everything it rolls over (steering)
   - wconga   touch people and they join your conga line; don't run into your own tail (snake)

   const M = CFTWacky.attach(G, api)   by cft-game.js after G.moves (G.wacky = M). api: {bump, spawnPickup}
   M.fits(id) (can it start here?) · M.startEvent(id, ev) / M.updateEvent(ev, dt) / M.endEvent(ev) (cft-fun.js runs the timer; D.EVENTS
   with wacky: true) · M.tick(dt, paused) · M.speedMul() · M.interaction(p) · M.markers(list) · M.sample() · M.destroy()
   How it moves things: cft-world places people, traffic and you, then calls W.afterLife, where an event lifts, tosses or
   carries them. W.standOn = something to stand on, W.bigK = how big you are, W.sway = dancing buildings. All of it is put back
   in endEvent; people walk back to their pavement by themselves (homing).
   Data: D.WACKY (seconds, goals, prizes, lines). Counters: wacky, wackywins. Tests: tools/live/wackytest.js (--wacky). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, T = D.WACKY, L = T.LINES;
  const LOW = !W.renderer.shadowMap.enabled;
  const STILL = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
  const P = () => W.player.pos;
  const gy = (x, z) => W.standAt(x, z);
  const floorAt = (x, z) => { const r = W.roofAt(x, z); return r == null ? gy(x, z) : r; };   // the street, or the roof over it
  const onFoot = () => W.ride().mode !== 'drive';
  const lvl = () => 1 + G.level() * 0.08;
  const csfx = k => { if (G.chaos && G.chaos.sfx && G.chaos.sfx[k]) G.chaos.sfx[k](); };
  const synth = () => (G.chaos && G.chaos.synth) || { noise() {}, chirp() {} };
  const blip = n => { const f = 420 * Math.pow(2, Math.min(n, 20) / 12); synth().chirp(f, f * 1.5, 0.1, 'triangle', 0.07); };
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const mayhem = (k, m) => { if (G.chaos) G.chaos.add(k, m); };
  const shake = a => { if (!STILL) W.shake(a); };
  const face = (dx, dz) => Math.atan2(-dx, -dz);
  const M = { ev: null, fx: [] };
  let alive = true, paused = true, shrink = 0, sayT = 0;

  // ------------------------------------------------------------------ shapes: smooth ones, each built once and kept
  const S = new THREE.SphereGeometry(0.5, LOW ? 14 : 26, LOW ? 10 : 18).toNonIndexed(), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, LOW ? 12 : 24).toNonIndexed(), CONE = new THREE.ConeGeometry(0.5, 1, LOW ? 10 : 20).toNonIndexed();
  const torus = (r, tube, arc, n) => new THREE.TorusGeometry(r, tube, LOW ? 6 : 10, n || (LOW ? 14 : 30), arc || Math.PI * 2).toNonIndexed();
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4();
  // a rounded limb from a to b, r0 thick at a and r1 at b
  function limb(m, col, ax, ay, az, bx, by, bz, r0, r1) {
    _v.set(bx - ax, by - ay, bz - az); const len = _v.length() || 1e-4;
    _e.setFromQuaternion(_q.setFromUnitVectors(_up, _v.multiplyScalar(1 / len)));
    m.add(new THREE.CylinderGeometry(r1, r0, len, LOW ? 10 : 18, 1, true).toNonIndexed(), col, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, _e.x, _e.y, _e.z, 1, 1, 1);
    m.add(S, col, ax, ay, az, 0, 0, 0, r0 * 2, r0 * 2, r0 * 2); m.add(S, col, bx, by, bz, 0, 0, 0, r1 * 2, r1 * 2, r1 * 2);
  }
  const GEOS = {}, keep = W.keepGeo || (g => g);
  let VC = null;   // the city's own vertex-coloured material (shared, never disposed here)
  const MODELLED = new Set(['loaf', 'thigh', 'shin']);   // tools/models_sets.py
  function shape(name, fn) {   // a mesh of a shape; the geometry is built the first time and shared after that
    if (!GEOS[name]) { const m = new W.Merge(); fn(m); const o = m.mesh(); GEOS[name] = keep(o.geometry); VC = VC || o.material; }
    const o = new THREE.Mesh(GEOS[name], VC); o.castShadow = !LOW; return MODELLED.has(name) ? W.usePiece(o, 'w_' + name) : o;
  }
  const put = (ev, o) => { W.scene.add(o); ev.mine.push(o); return o; };
  function take(ev, o) { const i = ev.mine.indexOf(o); if (i >= 0) ev.mine.splice(i, 1); W.removeObj(o); }

  // the Don and his boys: 1 m tall, facing -z; the wings are their own meshes
  function pigeon(don) {
    const g = new THREE.Group(), grey = don ? 0x7f8596 : 0x9aa1b2, dark = 0x4a5062, gold = 0xf2b134;
    g.add(shape(don ? 'don' : 'goon', m => {
      m.add(S, grey, 0, 0.46, 0.05, -0.22, 0, 0, 0.5, 0.46, 0.8); m.add(S, don ? 0x9198ab : 0xb1b7c6, 0, 0.5, -0.17, 0, 0, 0, 0.46, 0.5, 0.42);
      m.add(S, dark, 0, 0.44, 0.45, 0.28, 0, 0, 0.26, 0.07, 0.42);
      m.as(1); m.add(S, 0x3f9c7c, 0, 0.72, -0.25, 0.3, 0, 0, 0.3, 0.3, 0.28); m.add(S, 0x8a5fc0, 0, 0.62, -0.27, 0.3, 0, 0, 0.35, 0.17, 0.32); m.as(null);
      m.add(S, grey, 0, 0.9, -0.32, 0, 0, 0, 0.27, 0.26, 0.29); m.add(CONE, 0x4a4038, 0, 0.87, -0.51, -Math.PI / 2 - 0.15, 0, 0, 0.08, 0.16, 0.07); m.add(S, 0xf4f1ea, 0, 0.905, -0.455, 0, 0, 0, 0.08, 0.05, 0.06);
      m.as(5); for (const s of [-1, 1]) m.add(S, 0x101014, s * 0.085, 0.925, -0.43, 0, s * -0.5, 0, 0.12, 0.085, 0.05); m.as(null);   // dark glasses, always
      m.box(0.1, 0.018, 0.018, 0x101014, 0, 0.94, -0.455);
      const hat = don ? 0xf4efe2 : 0x24262e, band = don ? 0x1c1c20 : 0xb3262e; m.as(6);
      m.add(CYL, hat, 0, 1.0, -0.31, 0.1, 0, 0, 0.5, 0.026, 0.54); m.add(CYL, hat, 0, 1.085, -0.315, 0.1, 0, 0, 0.29, 0.16, 0.32); m.add(S, hat, 0, 1.16, -0.32, 0.1, 0, 0, 0.29, 0.07, 0.32); m.add(CYL, band, 0, 1.035, -0.312, 0.1, 0, 0, 0.302, 0.05, 0.332); m.as(null);
      if (don) { m.as(3); m.add(torus(0.19, 0.024), gold, 0, 0.6, -0.3, 1.15, 0, 0, 1, 1, 1); m.add(CYL, gold, 0, 0.43, -0.42, Math.PI / 2 - 0.3, 0, 0, 0.13, 0.03, 0.13); m.as(null); limb(m, 0xd9a05b, 0.05, 0.86, -0.52, 0.17, 0.89, -0.68, 0.02, 0.02); }   // a gold bread medal, a breadstick
      else { m.as(6); m.add(CONE, 0xb3262e, 0, 0.5, -0.4, Math.PI + 0.25, 0, 0, 0.1, 0.26, 0.05); m.add(S, 0xb3262e, 0, 0.645, -0.39, 0, 0, 0, 0.09, 0.07, 0.06); m.as(null); }
      for (const s of [-1, 1]) { limb(m, 0xe0784c, s * 0.1, 0.24, 0.02, s * 0.1, 0.05, 0, 0.035, 0.028); for (const a of [-0.5, 0, 0.5]) m.add(S, 0xe0784c, s * 0.1 + Math.sin(a) * 0.07, 0.025, -0.07, 0, -a, 0, 0.05, 0.045, 0.16); }
    }));
    g.wings = [-1, 1].map(s => { const w = shape(s < 0 ? 'wingL' : 'wingR', m => { m.add(S, 0x8b91a3, s * 0.03, -0.12, 0.12, -0.12, 0, s * 0.12, 0.1, 0.34, 0.66); for (const z of [0.12, 0.26]) m.add(S, 0x353a48, s * 0.055, -0.14, z, -0.12, 0, s * 0.12, 0.07, 0.3, 0.07); }); w.position.set(s * 0.22, 0.62, 0); g.add(w); return w; });
    g.flap = (t, k) => g.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * k * (1.5 + Math.sin(t * 22) * 0.75); w.scale.set(1 + k, 1 + k * 1.2, 1 + k * 0.2); });
    return g;
  }
  const loaf = () => shape('loaf', m => { m.as(null); limb(m, 0xd08a3e, 0, 0, -0.75, 0, 0, 0.75, 0.17, 0.17); m.add(S, 0xc27a30, 0, 0, 0, 0, 0, 0, 0.44, 0.4, 1.7); for (let i = -2; i <= 2; i++) m.add(S, 0xf3d9a0, 0, 0.17, i * 0.3, 0, 0.7, 0, 0.3, 0.08, 0.1); });
  const donut = i => shape('donut' + i % 3, m => {   // a pool float: 3 m across, lying flat
    const ice = [0xff7ab8, 0x7ae0ff, 0x8a5fff][i % 3]; m.add(torus(1.02, 0.44), 0xe0a860, 0, 0.42, 0, Math.PI / 2, 0, 0, 1, 1, 0.92); m.as(5);
    m.add(torus(1.02, 0.42), ice, 0, 0.53, 0, Math.PI / 2, 0, 0, 1, 1, 0.86); for (let k = 0; k < 9; k++) { const a = k * 0.7; m.add(S, ice, Math.cos(a) * 1.38, 0.42, Math.sin(a) * 1.38, 0, 0, 0, 0.34, 0.44, 0.34); } m.as(9);
    for (let k = 0; k < 34; k++) { const a = k * 2.399, r = 1.02 + ((k * 7) % 11 - 5) * 0.05, h = 0.53 + 0.36 * Math.sqrt(Math.max(0, 1 - ((r - 1.02) / 0.42) ** 2)); m.add(S, [0xffd23f, 0xffffff, 0x35e06a, 0xff4d5e, 0x38bdf8][k % 5], Math.cos(a) * r, h + 0.01, Math.sin(a) * r, 0, k * 1.7, 0, 0.06, 0.06, 0.2); } m.as(null);
  });
  const yarn = i => shape('yarn' + i % 5, m => {
    const c = [0xff5c8a, 0x38bdf8, 0xffc21f, 0x35d07f, 0x9b5cf6][i % 5], c2 = new THREE.Color(c).multiplyScalar(0.78).getHex(); m.as(6); m.add(S, c, 0, 1.1, 0, 0, 0, 0, 2.1, 2.1, 2.1);
    for (let k = 0; k < 15; k++) m.add(torus(1.03 + (k % 3) * 0.012, 0.06, 0, 24), k % 2 ? c2 : c, 0, 1.1, 0, k * 0.9, k * 1.7, k * 0.5, 1, 1, 1);
    limb(m, c, 0.7, 0.16, 0.7, 1.5, 0.07, 1.1, 0.07, 0.07); limb(m, c, 1.5, 0.07, 1.1, 2.2, 0.07, 0.7, 0.07, 0.06); limb(m, c, 2.2, 0.07, 0.7, 2.9, 0.07, 1.2, 0.06, 0.05); m.as(null);
  });
  function meatball() {
    return shape('meatball', m => {   // radius 1
      const g = new THREE.IcosahedronGeometry(1, LOW ? 3 : 5), A = g.attributes.position, n = (x, y, z) => Math.sin(x * 5 + y * 2) * Math.sin(y * 6 - z * 3) * Math.sin(z * 5 + x * 3) * 0.07 + Math.sin(x * 13 + z * 9) * Math.sin(y * 14 - x * 8) * 0.025;
      for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), k = 0.95 + n(x, y, z); A.setXYZ(i, x * k, y * k, z * k); }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', A);   // smooth normals: straight out, bent by the bumps' own slope
      const N = new Float32Array(A.count * 3); for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), l = Math.hypot(x, y, z), u = x / l, v = y / l, w = z / l, e = 0.03, b = n(u, v, w), gx = (n(u + e, v, w) - b) / e, gyy = (n(u, v + e, w) - b) / e, gz = (n(u, v, w + e) - b) / e; _v.set(u - gx * 0.9, v - gyy * 0.9, w - gz * 0.9).normalize(); N.set([_v.x, _v.y, _v.z], i * 3); }
      g2.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      m.add(g2, 0x7a3f22);
      const at = (k, r) => { const y = 1 - (k + 0.5) / 26 * 2, s = Math.sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * s * r, y * r, Math.sin(a) * s * r]; };
      const lay = (p, geo, col, sx, sy, sz) => { _e.setFromQuaternion(_q.setFromUnitVectors(_up, _v.set(p[0], p[1], p[2]).normalize())); m.add(geo, col, p[0], p[1], p[2], _e.x, _e.y, _e.z, sx, sy, sz); };
      for (let k = 0; k < 26; k++) { if (k % 3 === 0) { m.as(5); lay(at(k, 0.92), S, 0xc4261b, 0.62, 0.16, 0.5); lay(at(k, 0.9), S, 0xb01f16, 0.4, 0.16, 0.75); m.as(null); } else if (k % 3 === 1) lay(at(k, 0.945), S, 0x9c5a32, 0.24, 0.1, 0.2); else if (k % 6 === 2) lay(at(k, 0.985), S, 0x3f9a3a, 0.3, 0.05, 0.17); }
      m.as(5); for (let k = 0; k < 7; k++) { const p = at(k * 3 + 2, 0.9); _e.setFromQuaternion(_q.setFromUnitVectors(_v2.set(0, 0, 1), _v.set(p[0], p[1], p[2]).normalize())); m.add(torus(0.34, 0.045, 5, 22), 0xf5d78a, p[0], p[1], p[2], _e.x, _e.y, _e.z, 1, 1, 1); } m.as(null);
    });
  }
  function kitten() {   // about 1 m long, facing -z; the event draws it 6.5 times as big
    const g = new THREE.Group(), O = 0xf0913a, K = 0xc9661c, WH = 0xfff6e8, PK = 0xff9db0;
    g.body = new THREE.Group(); g.add(g.body);
    g.body.add(shape('catBody', m => {
      m.add(S, O, 0, 0.52, 0.04, 0, 0, 0, 0.45, 0.44, 0.92); m.add(S, O, 0, 0.55, -0.26, 0, 0, 0, 0.44, 0.48, 0.46); m.add(S, O, 0, 0.52, 0.27, 0, 0, 0, 0.48, 0.47, 0.5);
      m.add(S, WH, 0, 0.47, -0.32, 0, 0, 0, 0.34, 0.42, 0.42); m.add(S, WH, 0, 0.42, 0, 0, 0, 0, 0.34, 0.3, 0.8); limb(m, O, 0, 0.62, -0.36, 0, 0.78, -0.48, 0.17, 0.15);
      for (const [z, r] of [[-0.12, 0.222], [0.03, 0.224], [0.18, 0.23], [0.33, 0.228]]) m.add(torus(r, 0.022, Math.PI * 0.8, 22), K, 0, 0.525, z, 0, 0, Math.PI * 0.1, 1, 0.98, 1.5);
    }));
    g.head = new THREE.Group(); g.head.position.set(0, 0.86, -0.54); g.body.add(g.head);
    g.head.add(shape('catHead', m => {
      m.add(S, O, 0, 0, 0, 0, 0, 0, 0.56, 0.48, 0.46);
      for (const s of [-1, 1]) {
        m.add(CONE, O, s * 0.17, 0.24, 0.0, 0, 0, s * -0.32, 0.2, 0.26, 0.12); m.add(CONE, PK, s * 0.168, 0.225, -0.035, 0, 0, s * -0.32, 0.125, 0.18, 0.08);
        m.add(S, WH, s * 0.065, -0.085, -0.205, 0, 0, 0, 0.17, 0.13, 0.11); m.as(5); m.add(S, 0xffffff, s * 0.125, 0.035, -0.178, 0, s * -0.42, 0, 0.16, 0.18, 0.08); m.add(S, 0x4fbf6a, s * 0.127, 0.032, -0.193, 0, s * -0.42, 0, 0.135, 0.155, 0.07); m.add(S, 0x0b0c10, s * 0.128, 0.032, -0.212, 0, s * -0.42, 0, 0.085, 0.125, 0.05); m.add(S, 0xffffff, s * 0.128 + 0.022, 0.07, -0.232, 0, 0, 0, 0.032, 0.036, 0.02); m.as(null);
        m.add(S, K, s * 0.24, -0.01, -0.03, 0, 0, s * 0.3, 0.05, 0.05, 0.2); m.add(S, K, s * 0.24, -0.08, -0.03, 0, 0, s * 0.5, 0.05, 0.045, 0.17);
        for (const k of [0, 1]) limb(m, 0xfffaf0, s * 0.12, -0.075 - k * 0.03, -0.24, s * 0.33, -0.05 - k * 0.075, -0.26, 0.007, 0.004);
      }
      m.add(S, WH, 0, -0.15, -0.16, 0, 0, 0, 0.2, 0.1, 0.14); m.as(5); m.add(S, 0xff6f8a, 0, -0.035, -0.262, 0, 0, 0, 0.065, 0.045, 0.04); m.as(null); m.add(S, 0x9c3048, 0, -0.135, -0.235, 0, 0, 0, 0.055, 0.04, 0.03);
      for (const x of [-0.07, 0, 0.07]) m.add(S, K, x, 0.185 - Math.abs(x) * 0.3, -0.13, 0.8, 0, 0, 0.035, 0.04, 0.15);
    }));
    g.legs = [[-0.13, -0.27], [0.13, -0.27], [-0.14, 0.3], [0.14, 0.3]].map(([x, z]) => { const l = shape('catLeg', m => { limb(m, O, 0, 0, 0, 0, -0.28, -0.01, 0.1, 0.075); m.add(torus(0.08, 0.018, 0, 16), K, 0, -0.17, 0, Math.PI / 2, 0, 0, 1, 1, 1); m.add(S, WH, 0, -0.35, -0.035, 0, 0, 0, 0.18, 0.13, 0.22); for (const k of [-1, 0, 1]) m.add(S, WH, k * 0.05, -0.37, -0.125, 0, 0, 0, 0.065, 0.075, 0.08); }); l.position.set(x, 0.415, z); g.add(l); return l; });
    let at = g.body; g.tail = [0, 1, 2, 3].map(i => { const t = new THREE.Group(); t.position.set(0, i ? 0.2 : 0.62, i ? 0 : 0.47); t.add(shape(i === 3 ? 'catTip' : 'catTail', m => limb(m, i === 3 ? WH : O, 0, 0, 0, 0, 0.2, 0, 0.062, 0.058))); at.add(t); at = t; return t; });
    return g;
  }
  // a cartoon leg for a car: thigh + (shin, striped sock, sneaker); hip at 0, foot at -1.9
  function carLeg() {
    const hip = new THREE.Group(), knee = new THREE.Group(); knee.position.y = -0.92;
    hip.add(shape('thigh', m => { m.as(4); limb(m, 0xf0b48c, 0, 0, 0, 0, -0.92, 0, 0.25, 0.17); m.as(6); m.add(CYL, 0x3f6fd0, 0, -0.14, 0, 0, 0, 0, 0.56, 0.42, 0.56); m.add(torus(0.27, 0.045), 0xf4f1ea, 0, -0.35, 0, Math.PI / 2, 0, 0, 1, 1, 1); m.as(null); }), knee);
    knee.add(shape('shin', m => { m.as(4); limb(m, 0xf0b48c, 0, 0, 0, 0, -0.76, 0, 0.17, 0.12); m.as(6); limb(m, 0xffffff, 0, -0.42, 0, 0, -0.8, 0, 0.165, 0.14); for (const y of [-0.46, -0.58]) m.add(CYL, 0xe8453c, 0, y, 0, 0, 0, 0, 0.35, 0.055, 0.35); m.as(9); m.add(S, 0xe8453c, 0, -0.83, -0.12, 0, 0, 0, 0.42, 0.3, 0.72); m.add(S, 0xffffff, 0, -0.85, -0.38, 0, 0, 0, 0.36, 0.2, 0.26); m.add(S, 0xffffff, 0, -0.93, -0.13, 0, 0, 0, 0.46, 0.14, 0.8); for (const z of [-0.1, -0.2]) m.add(S, 0xffffff, 0, -0.71 - z * -0.14, z, 0.3, 0, 0, 0.24, 0.045, 0.05); m.as(null); }));
    hip.knee = knee; return hip;
  }
  // the hand: fingers up +y, palm towards -z, about 7 m tall. fingers[i] = {a, b} (two joints), thumb the same
  const GLOVES = [[0xe6e0d4, 0x2a2a34, 0x2f56c4, 0xf2c33c], [0xffcf2e, 0x9a6400, 0xe85a8a, 0xffffff], [0xe8483e, 0xfff4e6, 0x2f8f5a, 0xfff4e6], [0x7fdcc4, 0x1f5a50, 0x7b52c7, 0xffd76a]];   // glove, its lines, sleeve, cuff: white, rubber, mitten red, mint
  function hand(skin) {
    const g = new THREE.Group(), K0 = (skin || 0) % GLOVES.length, w = GLOVES[K0][0], ink = GLOVES[K0][1], id = K0 ? '_' + K0 : '';
    g.rotation.order = 'YXZ';
    g.add(shape('palm' + id, m => {
      m.as(6); m.add(S, w, 0, 0.1, 0, 0, 0, 0, 3.3, 3.5, 1.65); m.add(S, w, 0, 0.95, 0, 0, 0, 0, 3.35, 1.7, 1.5); m.add(S, w, 0.95, -0.5, -0.3, 0, 0, 0.3, 1.5, 2.1, 1.3); m.add(S, w, -0.9, -0.5, -0.25, 0, 0, 0, 1.3, 1.9, 1.2); limb(m, w, 0, -1.0, 0, 0, -1.9, 0, 1.15, 1.0);
      m.add(torus(1.0, 0.36), w, 0, -1.95, 0, Math.PI / 2, 0, 0, 1, 1, 1); m.as(9); for (const x of [-0.85, 0, 0.85]) m.add(S, ink, x, 0.35, 0.74 - Math.abs(x) * 0.1, 0.06, 0, x * -0.12, 0.17, 1.35, 0.16); m.as(null);   // the three lines on the back of every cartoon glove
    }));
    const finger = (k, x, y, z, rz) => {
      const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, z); a.rotation.set(0, 0, rz); a.rz = rz; b.position.y = 1.15 * k;
      a.add(shape('fingerA' + k + id, m => { m.as(6); limb(m, w, 0, 0, 0, 0, 1.15 * k, 0, 0.7, 0.66); m.as(null); }), b); b.add(shape('fingerB' + k + id, m => { m.as(6); limb(m, w, 0, 0, 0, 0, 0.95 * k, 0, 0.66, 0.6); m.add(S, w, 0, 1.0 * k, 0, 0, 0, 0, 1.24, 1.24, 1.24); m.as(null); }));
      g.add(a); return { a, b, c: 0 };
    };
    g.fingers = [finger(1, -1.05, 1.35, 0, 0.16), finger(1.12, 0, 1.6, 0, 0), finger(1, 1.05, 1.35, 0, -0.16)]; g.thumb = finger(0.9, 1.45, -0.35, -0.15, -0.95);
    g.pose = (c, th, dt) => { g.fingers.forEach((f, i) => { f.c = near(f.c, c[i], 14, dt); f.a.rotation.x = -f.c; f.b.rotation.x = -f.c * 1.1; }); g.thumb.c = near(g.thumb.c, th, 14, dt); g.thumb.a.rotation.set(-g.thumb.c * 0.9, 0, -0.95 + g.thumb.c * 0.6); g.thumb.b.rotation.x = -g.thumb.c * 0.7; };
    return g;
  }
  // the sleeve: a bent tube from the wrist up into the sky, re-laid every frame
  function sleeve(skin) {
    const R = 16, N = 14, n = (R + 1) * (N + 1), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mk = new Float32Array(n).fill(6), idx = [], A = new THREE.Color(GLOVES[(skin || 0) % GLOVES.length][2]), B = new THREE.Color(GLOVES[(skin || 0) % GLOVES.length][3]);
    for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) { (i === 0 ? B : A).toArray(col, (i * (N + 1) + j) * 3); if (i < R && j < N) { const q = i * (N + 1) + j; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mk', new THREE.BufferAttribute(mk, 1)); g.setIndex(idx);
    const o = new THREE.Mesh(g, VC), p = [0, 1, 2, 3].map(() => new THREE.Vector3()), c = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(); o.frustumCulled = false; o.castShadow = !LOW;
    o.lay = h => {
      p[0].set(0, -2.0, 0).applyQuaternion(h.quaternion).add(h.position); d.set(0, -1, 0).applyQuaternion(h.quaternion); const up = clamp(-d.y * 2, 0, 1); p[1].copy(p[0]).addScaledVector(d, 9 - 4.5 * up); p[3].set(h.position.x * 0.75 + o.ax * 0.25, h.position.y + 75, h.position.z * 0.75 + o.az * 0.25); p[3].x += d.x * 14 * up; p[3].z += d.z * 14 * up; p[2].copy(p[3]); p[2].x = p[2].x * (1 - up) + (p[1].x + d.x * 6) * up; p[2].z = p[2].z * (1 - up) + (p[1].z + d.z * 6) * up; p[2].y -= 42; u.set(1, 0, 0).applyQuaternion(h.quaternion);
      for (let i = 0; i <= R; i++) {
        const t = i / R, s = 1 - t, a = s * s * s, b = 3 * s * s * t, e = 3 * s * t * t, f = t * t * t, r = i === 0 ? 1.18 : 1.12 + t * 1.3;
        c.set(0, 0, 0).addScaledVector(p[0], a).addScaledVector(p[1], b).addScaledVector(p[2], e).addScaledVector(p[3], f);
        d.set(0, 0, 0).addScaledVector(p[0], -3 * s * s).addScaledVector(p[1], 3 * s * s - 6 * s * t).addScaledVector(p[2], 6 * s * t - 3 * t * t).addScaledVector(p[3], 3 * t * t).normalize();
        u.addScaledVector(d, -u.dot(d)).normalize(); v.crossVectors(d, u);
        for (let j = 0; j <= N; j++) { const q = (i * (N + 1) + j) * 3, x = Math.cos(j / N * 6.28319), y = Math.sin(j / N * 6.28319); for (const [k, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { nor[q + k] = u[ax] * x + v[ax] * y; pos[q + k] = c[ax] + nor[q + k] * r; } }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
    return o;
  }

  // ------------------------------------------------------------------ a sheet that lies on the street around you (lava, the
  // disco floor, bubble film): a grid that follows the hills and shifts along with you; its heights are read a few per frame
  const NOISE = 'float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\n float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }\n';
  const FRAG = {
    lava: `void main() { float e = 1.0 - smoothstep(R * 0.7, R, length(vP.xz - c)); if (e * k < 0.01) discard;
      vec2 p = vP.xz * 0.42, w = vec2(n2(p * 0.8 + t * 0.16), n2(p * 0.8 - t * 0.13 + 9.0)); p += w * 1.1; vec2 ip = floor(p), fp = fract(p); float d1 = 9.0, d2 = 9.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), q = ip + g, o = 0.5 + 0.38 * sin(t * 0.35 + 6.28 * vec2(h1(q), h1(q + 17.0))); float d = length(g + o - fp); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      float crack = d2 - d1, plate = smoothstep(0.05, 0.34, crack), pulse = 0.5 + 0.5 * sin(t * 1.9 + w.x * 9.0), nn = n2(vP.xz * 1.9 + w * 2.0);
      vec3 hot = mix(vec3(1.0, 0.62, 0.08), vec3(1.0, 0.95, 0.5), pulse * 0.7), mid = mix(vec3(0.95, 0.22, 0.02), vec3(1.0, 0.42, 0.03), nn), crust = mix(vec3(0.3, 0.05, 0.03), vec3(0.62, 0.1, 0.02), nn);
      vec3 col = mix(hot, mid, smoothstep(0.02, 0.2, crack)); col = mix(col, crust, plate * smoothstep(0.35, 0.8, n2(p * 0.7 + 3.0) + 0.25) * 0.85);
      gl_FragColor = vec4(col * (1.0 + 0.18 * pulse), e * k); }`,
    disco: `void main() { float r = length(vP.xz - c), e = 1.0 - smoothstep(R * 0.6, R, r); if (e * k < 0.01) discard;
      vec2 q = vP.xz / 1.5, id = floor(q), f = abs(fract(q) - 0.5); float b = floor(t), fb = fract(t), edge = max(f.x, f.y), rnd = h1(id * 1.7 + b * vec2(3.1, 7.7));
      float ring = exp(-abs(r - fb * R * 0.9) * 0.7), on = max(step(0.52, rnd), ring), pulse = exp(-fb * 1.8);
      vec3 hue = clamp(abs(fract(h1(id + b * 5.3) + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); hue = mix(vec3(1.0), hue, 0.8);
      float glow = 1.0 - smoothstep(0.0, 0.5, length(fract(q) - 0.5)); vec3 col = hue * (0.13 + on * (0.35 + 0.65 * pulse) * (0.7 + 0.6 * glow)); col = mix(col, vec3(0.03, 0.03, 0.06), smoothstep(0.44, 0.47, edge)); col += ring * 0.22 * hot;
      gl_FragColor = vec4(col, e * k * 0.94); }`,
    film: `void main() { float r = length(vP.xz - c), e = 1.0 - smoothstep(R - 0.5, R, r); if (e * k < 0.01) discard;
      vec2 q = vP.xz / vec2(0.95, 0.8227); float row = floor(q.y + 0.5), sh = mod(row, 2.0) * 0.5, cx = floor(q.x - sh + 0.5) + sh; vec2 d = (vP.xz - vec2(cx * 0.95, row * 0.8227)); float l = length(d);
      float seam = smoothstep(0.4, 0.47, l), wr = n2(vP.xz * 2.3) * 0.12; gl_FragColor = vec4(mix(vec3(0.62, 0.85, 1.0), vec3(0.93, 0.98, 1.0), seam + wr), e * k * (0.34 + 0.2 * seam)); }`,
  };
  // (more kinds: cft-weird.js puts them in FRAG / VERT; uni = uniforms of their own)
  const VERT = {}, VS = 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', FS = f => 'varying vec3 vP; uniform float t, k, R, hot; uniform vec2 c;\n' + NOISE + f;
  function sheet(kind, R, step, lift, uni) {
    const N = Math.ceil(R * 2 / step) + 2, N1 = N + 1, g = new THREE.BufferGeometry(), pos = new Float32Array(N1 * N1 * 3), idx = [], H = new Float32Array(N1 * N1), I = new Int32Array(N1 * N1).fill(-1e9), J = new Int32Array(N1 * N1).fill(-1e9), mod = v => ((v % N1) + N1) % N1;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N1 + i; idx.push(q, q + N1, q + 1, q + 1, q + N1, q + N1 + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: Object.assign({ t: { value: 0 }, k: { value: 0 }, R: { value: R }, c: { value: new THREE.Vector2() }, hot: { value: 0 } }, uni),
      vertexShader: VERT[kind] || VS, fragmentShader: FS(FRAG[kind]) });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; o.visible = false;
    let ci = NaN, cj = NaN; o.ready = false;
    o.follow = (x, z) => {
      const ni = Math.round(x / step) - (N >> 1), nj = Math.round(z / step) - (N >> 1); m.uniforms.c.value.set(x, z);
      if (ni === ci && nj === cj && o.ready) return;
      ci = ni; cj = nj; let left = 260, miss = 0; const flat = gy(x, z);
      for (let b = 0; b < N1; b++) for (let a = 0; a < N1; a++) {
        const i = ci + a, j = cj + b, h = mod(j) * N1 + mod(i), q = (b * N1 + a) * 3;
        if (I[h] !== i || J[h] !== j) { if (left > 0) { left--; H[h] = gy(i * step, j * step); I[h] = i; J[h] = j; } else miss++; }
        pos[q] = i * step; pos[q + 1] = (I[h] === i && J[h] === j ? H[h] : flat) + lift; pos[q + 2] = j * step;
      }
      o.ready = !miss; g.attributes.position.needsUpdate = true; o.visible = o.visible || o.ready;
    };
    o.drop = () => { W.scene.remove(o); g.dispose(); m.dispose(); };
    return o;
  }
  // flat round things: shock rings, the beat ring, the hand's shadow, the laser dot
  const RING = keep(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2)), DISC = keep(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2));
  const flat = (geo, color, op) => { const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); o.renderOrder = 4; return o; };
  const unflat = o => { W.scene.remove(o); o.material.dispose(); };
  function ringFx(x, z, r, color) { const o = flat(RING, color, 0.9); o.position.set(x, gy(x, z) + 0.3, z); W.scene.add(o); M.fx.push({ o, t: 0, r }); }
  function note(text, h, x, y, z, secs) { const o = W.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#1f1a3d', size: 44, height: h, border: '#1f1a3d' }); o.position.set(x, y, z); W.scene.add(o); M.fx.push({ o, t: 0, life: secs || 2, note: true }); return o; }

  // ------------------------------------------------------------------ throwing people and cars about
  const cars = new Map(), folk = new Map(), homing = [], hops = new Map();
  // off its lane and into the air: an offset on top of where the traffic code puts it, so it always finds its way back
  function tossCar(c, vx, vy, vz, spin) {
    let t = cars.get(c); if (!t) { t = { x: 0, y: 0, z: 0, rx: 0, rz: 0 }; cars.set(c, t); }
    Object.assign(t, { vx, vy, vz, wx: rnd(-1, 1) * (spin || 0), wz: rnd(-1, 1) * (spin || 0), at: null, down: false }); return t;
  }
  function carsAfter(dt) {
    for (const [c, t] of cars) {
      if (!c.obj.parent) { cars.delete(c); continue; }
      const o = c.obj;
      if (t.at) { c.speed = 0; t.x = t.at.x - o.position.x; t.y = t.at.y - o.position.y; t.z = t.at.z - o.position.z; }
      else if (!t.down) {
        c.speed = Math.min(c.speed, 1); t.vy -= 24 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.rx += t.wx * dt; t.rz += t.wz * dt;
        const nx = o.position.x + t.x, nz = o.position.z + t.z; if (W.heightAt(nx, nz) && t.y < W.heightAt(nx, nz)) { t.x -= t.vx * dt * 2; t.z -= t.vz * dt * 2; t.vx *= -0.6; t.vz *= -0.6; }
        if (t.y <= 0) { t.y = 0; if (t.vy < -6) { t.vy *= -0.36; t.vx *= 0.6; t.vz *= 0.6; t.wx *= 0.5; t.wz *= 0.5; W.burst(nx, o.position.y + 0.3, nz, '💨', 3, { spread: 2, up: 1, size: 0.7 }); csfx('thump'); } else { t.down = true; t.rx -= Math.round(t.rx / 6.28319) * 6.28319; t.rz -= Math.round(t.rz / 6.28319) * 6.28319; } }
      } else { const e = Math.exp(-3.2 * dt); t.x *= e; t.z *= e; t.rx *= e * e; t.rz *= e * e; if (Math.abs(t.x) + Math.abs(t.z) + Math.abs(t.rx) + Math.abs(t.rz) < 0.04) { o.rotation.z = 0; cars.delete(c); continue; } }
      o.position.x += t.x; o.position.y += t.y + (2 - Math.cos(t.rx) - Math.cos(t.rz)) * 0.55; o.position.z += t.z; o.rotation.x += t.rx; o.rotation.z = t.rz;
    }
  }
  const grab = q => { q.ctl = q.keep = true; const i = homing.findIndex(h => h.q === q); if (i >= 0) homing.splice(i, 1); };
  function letGo(q) {   // back to the pavement on their own feet
    if (!q.obj.parent) { q.ctl = q.keep = false; return; }
    const o = q.obj.position, a = W.agentOn(o.x, o.z, false); q.obj.rotation.set(0, q.obj.rotation.y, 0);
    if (a) { a.off = q.a.off; homing.push({ q, a, t: 0 }); } else { q.ctl = q.keep = false; }
  }
  function settle(h) { h.q.a = h.a; h.q.ctl = h.q.keep = false; h.q.obj.rotation.x = h.q.obj.rotation.z = 0; }
  function tossPed(q, vx, vy, vz, line) {
    if (q.ctl && !folk.has(q) && !homing.some(h => h.q === q)) return false;
    grab(q); folk.set(q, { vx, vy, vz, w: rnd(5, 9), a: 0, t: 0, y: q.obj.position.y }); if (line) W.say(q.obj, line, 1.6); return true;
  }
  const _pp = { x: 0, z: 0 };
  function folkAfter(dt) {
    for (const [q, t] of folk) {
      if (!q.obj.parent) { folk.delete(q); q.ctl = q.keep = false; continue; }
      const o = q.obj; t.t += dt;
      if (t.lie == null) {
        t.vy -= 22 * dt; _pp.x = o.position.x + t.vx * dt; _pp.z = o.position.z + t.vz * dt; W.collide(_pp, 0.4, t.y); t.y += t.vy * dt; t.a += t.w * dt; const g = floorAt(_pp.x, _pp.z);
        W.animate(q.fig, 0, dt, 'air'); if (t.y <= g && t.vy < 0) { t.y = g; t.lie = 1.1; t.a = 0; W.burst(_pp.x, g + 0.2, _pp.z, '💫', 2, { spread: 1, up: 2, size: 0.45 }); }
        o.position.set(_pp.x, t.y, _pp.z); o.rotation.x = t.a;
      } else { t.lie -= dt; o.rotation.x = 0; W.animate(q.fig, 0, dt, t.lie > 0.5 ? 'ground' : 'cheer'); if (t.lie <= 0) { folk.delete(q); letGo(q); } }
    }
    for (let i = homing.length - 1; i >= 0; i--) {
      const h = homing[i], o = h.q.obj, pt = W.agentPoint(h.a), dx = pt.x - o.position.x, dz = pt.z - o.position.z, d = Math.hypot(dx, dz); h.t += dt;
      if (!o.parent) { homing.splice(i, 1); h.q.ctl = h.q.keep = false; continue; }
      if (d < 0.3 || h.t > 7) { homing.splice(i, 1); settle(h); continue; }
      const s = Math.min(d, 3.6 * dt); o.position.x += dx / d * s; o.position.z += dz / d * s; const g = gy(o.position.x, o.position.z); o.position.y = o.position.y > g + 0.3 ? Math.max(g, o.position.y - 7 * dt) : g; o.rotation.set(0, face(dx, dz), 0); W.animate(h.q.fig, 3.4, dt);
    }
  }
  const hop = (q, y) => { hops.set(q, y); };   // this frame's lift for someone the street moves itself
  const dist = (o, x, z) => Math.hypot(o.obj.position.x - x, o.obj.position.z - z);
  const folkNear = (r, x, z, any) => W.life.peds.filter(q => !q.ctl && (any || (q.type !== 'bike' && q.type !== 'skate')) && dist(q, x, z) < r).sort((a, b) => dist(a, x, z) - dist(b, x, z));
  const carsNear = (r, x, z) => W.life.cars.filter(c => dist(c, x, z) < r).sort((a, b) => dist(a, x, z) - dist(b, x, z));
  const heard = new Set(); let heardEv = null;
  function chatter(list, lines, every, dt) { sayT -= dt; if (sayT > 0 || !list.length) return; sayT = every * rnd(0.7, 1.3); if (F.event !== heardEv) { heardEv = F.event; heard.clear(); } const l = lines.filter(t => !heard.has(t)); if (!l.length) return; const t = pick(l); if (W.say(pick(list.slice(0, 6)).obj, t, 2)) heard.add(t); }   // each line once per event (2026-12-31: "Do you take requests?" six times)
  // one more car for the street (the same kind the traffic code makes; it drives on by itself afterwards)
  function addCar(r0, r1) {
    const p = P(), s = W.randomWalkSpot(p.x, p.z, r0, r1, (x, z, sg) => sg.car && sg.w >= 6), a = s && W.agentOn(s.x, s.z, true); if (!a) return null;
    for (const o of W.life.cars) if (dist(o, s.x, s.z) < 8) return null;
    const kind = pick(['car', 'car', 'suv', 'taxi', 'van', 'sports']), like = W.life.cars.find(c => c.kind === kind), obj = W.vehicle(kind, pick([0xe8453c, 0x2f8f9d, 0xf2b134, 0x7b52c7, 0xf4f1ea, 0x35a05a]));
    a.off = 2.2; obj.rotation.order = 'YXZ'; const q = W.agentPoint(a); obj.position.set(q.x, q.y, q.z); obj.rotation.y = face(q.ux, q.uz); W.scene.add(obj);
    const c = { a, obj, kind, len: 3.6, box: like ? like.box : { hl: 1.9, hw: 0.8, h: kind === 'van' ? 1.9 : 1.35 }, speed: 0, max: rnd(7, 10), honk: 0 }; W.life.cars.push(c); return c;
  }
  function launch(vy) { const p = W.player; p.vy = vy; p.grounded = false; p.pos.y += 0.05; p.jumps = 1; p.fell = 0; }

  // ------------------------------------------------------------------ score
  function tip(ev, n, text, x, y, z) { ev.tips += n; if (text) { const p = P(); W.pop(x == null ? p.x : x, y == null ? p.y + 2.5 : y, z == null ? p.z : z, text, pick(['#ffc21f', '#ff7ab8', '#7ae8ff', '#9bff6a']), 0.85); } }
  function score(ev, k, title, sub) {
    ev.n += k == null ? 1 : k;
    if (ev.won || ev.n < ev.goal) return;
    ev.won = true; G.addMoney(Math.round(T.win.money * lvl()), 'from ' + ev.short); G.addXp(T.win.xp); api.bump('wackywins'); mayhem('combo', 3);
    word(title || 'LEGENDARY!', 'gold', sub, true); U.confetti(); G.sfx.done(); if (G.chaos) G.chaos.aura(150, true);
  }

  // ================================================================== the ten
  const EV = {};

  // ---- 1. house-sized
  EV.wgiant = {
    e: '🦶', foot: true, short: 'the growth smoothie', label: ev => '🦶 ' + ev.n + ' / ' + ev.goal + ' kicked',
    start(ev) { ev.K = 1; ev.step = 0; ev.side = 1; ev.airT = 0; ev.last = { x: P().x, z: P().z }; G.sfx.slide(); synth().chirp(110, 660, 1.1, 'triangle', 0.12); return true; },
    tick(ev, dt) {
      const want = ev.t > ev.secs - 0.2 ? 1 : 6.4; ev.K = near(ev.K, want * (1 + Math.max(0, 1.2 - ev.t) * 0.12 * Math.sin(ev.t * 18)), 3.2, dt); size(ev.K);
      const p = P(), l = folkNear(18, p.x, p.z, true); for (const q of l) if (Math.random() < dt * 0.8) W.holdPed(q, 1.2, Math.random() < 0.5 ? 'air' : 'cheer'); chatter(l, L.giant, 1.8, dt);
      ev.more = (ev.more || 0) - dt; if (ev.more <= 0) { ev.more = 0.5; if (carsNear(50, p.x, p.z).length < (LOW ? 4 : 7)) addCar(14, 42); }   // a quiet street still has something to kick
    },
    under(ev, x, z, r, max) {   // what is under this foot
      let n = 0; for (let i = 0; i < max; i++) { const e = W.propNear(x, z, r); if (!e) break; F.smashProp(e, 99, { x: Math.cos(i), z: Math.sin(i) }, false); n++; }
      return n;
    },
    kick(ev, c, k) { const p = P(), o = c.obj.position, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; tossCar(c, dx / d * 8 * k, 8 + 5 * k, dz / d * 8 * k, 5); W.say(c.obj, pick(L.kicked), 1.8); tip(ev, 3, pick(['PUNT!', 'BOOT!', 'GOAL!', 'KICK!']), o.x, o.y + 3, o.z); G.sfx.boing(); mayhem('bounce'); score(ev, 1, 'BIGFOOT!', 'the traffic report is about you'); },
    after(ev, dt) {
      const pl = W.player, p = pl.pos, K = ev.K; if (K < 3) { ev.last.x = p.x; ev.last.z = p.z; return; }
      W.collide(p, 1.3, p.y); W.avatar.position.x = p.x; W.avatar.position.z = p.z;
      if (pl.grounded) {
        ev.step += Math.hypot(p.x - ev.last.x, p.z - ev.last.z);
        if (ev.airT > 0.3) {   // THOOM
          const r = 16; shake(0.9); csfx('boom'); ringFx(p.x, p.z, r, 0xffe08a); for (let i = 0; i < 8; i++) { const a = i * 0.785; W.burst(p.x + Math.cos(a) * 3, p.y + 0.4, p.z + Math.sin(a) * 3, '💨', 1, { spread: 5, up: 2, size: 1.7, life: 0.9 }); }
          EV.wgiant.under(ev, p.x, p.z, 4.5, LOW ? 3 : 6);
          for (const c of carsNear(r, p.x, p.z)) if (!cars.has(c)) EV.wgiant.kick(ev, c, 1 - dist(c, p.x, p.z) / r * 0.6);
          for (const q of folkNear(13, p.x, p.z).slice(0, 8)) { const o = q.obj.position, d = Math.hypot(o.x - p.x, o.z - p.z) || 1; tossPed(q, (o.x - p.x) / d * 4, 8, (o.z - p.z) / d * 4, pick(L.kicked)); tip(ev, 1); }
          W.pop(p.x, p.y + 3, p.z, 'THOOOM!', '#ffc21f', 2.2);
          if (G.wreck) G.wreck.quake(p.x, p.y + 3, p.z, 16, 2.2, 2);   // the houses beside you feel it
        } else if (ev.step > 2.6) {
          ev.step = 0; ev.side = -ev.side; const s = ev.side * 0.11 * K, x = p.x + Math.cos(pl.face) * s, z = p.z - Math.sin(pl.face) * s;
          shake(0.22); csfx('thump'); W.burst(x, p.y + 0.3, z, '💨', 3, { spread: 3, up: 1, size: 1.1, life: 0.6 }); EV.wgiant.under(ev, x, z, 1.6, 2);
          const pc = W.carAt(x, z, 1.4); if (pc && !(pc.wkBeep > G.rt.t)) { pc.wkBeep = G.rt.t + 6; G.sfx.alarm(); W.pop(pc.x, p.y + 2.4, pc.z, 'BEEP BEEP BEEP!', '#ff5c5c', 1); tip(ev, 1); }
        }
        ev.airT = 0;
      } else { if (ev.airT === 0 && pl.vy > 4) { pl.vy *= 1.55; csfx('whoosh'); } ev.airT += dt; }
      if (p.y - gy(p.x, p.z) < 3) for (const c of carsNear(3.4, p.x, p.z)) if (!cars.has(c) || cars.get(c).down) EV.wgiant.kick(ev, c, 1);
      ev.last.x = p.x; ev.last.z = p.z;
    },
    end(ev) { shrink = ev.K; synth().chirp(700, 160, 0.6, 'triangle', 0.1); },
  };
  function size(k) { W.bigK = k > 1.01 ? k : 0; W.avatar.scale.setScalar(k > 1.01 ? k : 1); }

  // ---- 2. the floor is lava
  EV.wlava = {
    e: '🌋', foot: true, short: 'the lava', label: ev => '🌋 ' + ev.n + ' / ' + ev.goal + ' hops · combo ' + ev.combo,
    start(ev) { ev.sheet = sheet('lava', LOW ? 32 : 44, 2.2, 0.2); W.scene.add(ev.sheet); ev.rafts = []; ev.combo = 0; ev.chain = 0; ev.burnT = 0; ev.make = 0; ev.up = 0; W.standOn = (x, z, y) => EV.wlava.top(ev, x, z, y); return true; },
    top(ev, x, z, y) { let best = null; for (const r of ev.rafts) if (Math.hypot(r.x - x, r.z - z) < r.r && y > r.y + r.top - 0.6) { best = r; break; } ev.on = best; return best ? best.y + best.top : null; },
    raft(ev, r) {   // (r) = one that is far behind you, put down again further on
      const p = P(), v = W.player.vel, sp = Math.hypot(v.x, v.z);
      for (let i = 0; i < 6; i++) {
        const a = sp > 1 && Math.random() < 0.7 ? Math.atan2(v.z, v.x) + rnd(-0.9, 0.9) : rnd(0, 6.283), d = r && r.x != null ? rnd(12, 30) : rnd(4.5, 28), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (W.heightAt(x, z) || W.heightAt(x + 1.6, z) || W.heightAt(x - 1.6, z) || W.heightAt(x, z + 1.6) || W.heightAt(x, z - 1.6) || W.carAt(x, z, 1.5) || ev.rafts.some(q => q !== r && Math.hypot(q.x - x, q.z - z) < 4.2)) continue;
        if (!r) { const n = ev.rafts.length, sofa = n % 4 === 3, obj = put(ev, sofa ? W.decorMesh('couch', [0xe8453c, 0x7b52c7, 0x2f8f9d][n % 3]) : donut(n)); r = { obj, sofa, top: sofa ? 0.95 : 0.86, r: sofa ? 1.35 : 1.5, sink: 0 }; if (sofa) obj.scale.setScalar(1.5); ev.rafts.push(r); }
        Object.assign(r, { x, z, y: gy(x, z), sink: 0, born: ev.t, ph: rnd(0, 6), hit: false }); r.obj.rotation.y = rnd(0, 6.28); return;
      }
    },
    tick(ev, dt) {
      const p = P(), u = ev.sheet.material.uniforms; ev.sheet.follow(p.x, p.z); u.t.value = ev.t; u.k.value = Math.min(smooth(0.2, 2.4, ev.t), smooth(0, 1.2, ev.secs - ev.t));
      if (ev.t < 3.5 && Math.ceil(3.5 - ev.t) !== ev.cd) { ev.cd = Math.ceil(3.5 - ev.t); W.pop(p.x, p.y + 2.6, p.z, ev.cd + '...', '#ff8a3d', 1.3); G.sfx.tick(); }
      ev.make -= dt; if (ev.make <= 0) { ev.make = 0.07; if (ev.rafts.length < (LOW ? 12 : 20)) EV.wlava.raft(ev); else { const f = ev.rafts.find(r => Math.hypot(r.x - p.x, r.z - p.z) > 34); if (f) EV.wlava.raft(ev, f); } }
      for (const r of ev.rafts) {
        const mine = ev.on === r && W.player.grounded; r.sink = clamp(r.sink + (mine ? 0.42 : -0.5) * dt, 0, 1.1); r.y = gy(r.x, r.z) + 0.06 - r.sink + Math.sin(ev.t * 1.8 + r.ph) * 0.07;
        r.obj.position.set(r.x, r.y - (1 - smooth(0, 0.5, ev.t - r.born)) * 1.4, r.z); r.obj.rotation.z = Math.sin(ev.t * 1.4 + r.ph) * 0.05 + (mine ? Math.sin(ev.t * 16) * 0.02 : 0); r.obj.rotation.x = Math.cos(ev.t * 1.2 + r.ph) * 0.05;
      }
      if (Math.random() < dt * 7) { const a = rnd(0, 6.283), d = rnd(4, 24), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!W.heightAt(x, z)) W.burst(x, gy(x, z) + 0.3, z, pick(['🔥', '🔥', '💥']), 2, { spread: 0.8, up: 4, size: 0.7, life: 0.8 }); }
      const l = folkNear(34, p.x, p.z, true); if (ev.t > 2) for (const q of l) hop(q, Math.abs(Math.sin(ev.t * 8 + (q.id % 7))) * 0.7); chatter(l, L.lava, 1.5, dt);
    },
    good(ev, w) { ev.combo++; ev.best = Math.max(ev.best || 0, ev.combo); blip(ev.combo); tip(ev, 1 + Math.min(4, ev.combo * 0.3), w + (ev.combo > 1 ? ' x' + ev.combo : '')); mayhem('bounce'); score(ev, 1, 'FIREPROOF!', 'the floor never stood a chance'); },
    after(ev, dt) {
      const pl = W.player, p = pl.pos, g = gy(p.x, p.z); ev.burnT -= dt; if (ev.t < 3.5) { ev.chain = pl.chain || 0; return; }
      const ch = pl.chain || 0; if (ch > ev.chain) EV.wlava.good(ev, 'BOING'); ev.chain = ch;
      const r = ev.on; if (r && pl.grounded && ev.was !== r) { ev.was = r; if (!r.hit) { r.hit = true; EV.wlava.good(ev, r.sofa ? 'COMFY' : 'SWEET'); } }
      if (pl.grounded && p.y > g + 2) { ev.roofT = (ev.roofT || 0) + dt; if (ev.roofT > 5) { ev.roofT = -4; W.say(W.avatar, 'Too easy up here...', 2); } }
      if (pl.grounded && (!r || r.sink > 0.75) && p.y - g < 0.6 && ev.burnT <= 0) {   // toasted: up you go
        launch(11.5); ev.burnT = 0.35; ev.was = null; if (ev.combo > 2) W.pop(p.x, p.y + 3.2, p.z, 'COMBO TOASTED', '#ff5c5c', 0.9); ev.combo = 0; ev.burns = (ev.burns || 0) + 1;
        W.burst(p.x, p.y + 0.4, p.z, '🔥', 7, { spread: 1.6, up: 5, size: 0.8 }); W.burst(p.x, p.y + 0.6, p.z, '💨', 3, { spread: 1, up: 2, size: 0.7 }); W.pop(p.x, p.y + 2.4, p.z, pick(['HOT!', 'TSSSS!', 'OW OW OW!', 'TOASTY!', 'MY BUTT!']), '#ff8a3d', 1.1); synth().noise(0.35, 0.16, 3200, 0.7); W.flinch();
      }
      if (!pl.grounded) ev.was = null;
    },
    end(ev) { ev.sheet.drop(); W.standOn = null; for (const r of ev.rafts) if (r.sofa) r.obj.traverse(q => { if (q.isMesh && q.material !== VC && q.material.isMeshLambertMaterial) q.material.dispose(); }); },
  };

  // ---- 3. the city caught the beat
  const BT = 60 / 112;
  EV.wbeat = {
    e: '🪩', foot: true, short: 'the street disco', label: ev => '🪩 Combo ' + ev.n + ' / ' + ev.goal,
    start(ev) {
      ev.sheet = sheet('disco', LOW ? 13 : 18, 1, 0.16); W.scene.add(ev.sheet); ev.ring = flat(RING, 0xffffff, 0.95); ev.goalR = flat(RING, 0xffc21f, 0.9); W.scene.add(ev.ring, ev.goalR); ev.beat = -1; ev.half = -1; ev.did = -9; ev.idle = 0; ev.heat = 0; ev.vy = 0; ev.duck = 1; return true;
    },
    band(ev, h) {   // a step every half beat: kick, snare, hats, a bass line, a stab
      const s = synth(), b = h >> 1, on = !(h & 1), bass = [55, 55, 82.4, 55, 65.4, 65.4, 98, 73.4][b % 8], v = 0.75 + ev.heat * 0.25;
      if (on) { s.chirp(150, 42, 0.17, 'sine', 0.3 * v); if (b % 2) s.noise(0.13, 0.13 * v, 1900, 0.7); } else s.noise(0.04, 0.07, 7500, 1.2);
      s.chirp(bass * (on ? 1 : 2), bass * (on ? 1 : 2) * 0.99, 0.2, 'sawtooth', 0.055 * v);
      if ([0, 3, 6, 8, 11, 14].includes(h % 16)) for (const n of (b % 8 < 4 ? [440, 523, 659] : [392, 494, 587])) s.chirp(n, n, 0.16, 'square', 0.013 + ev.heat * 0.008);
    },
    tick(ev, dt) {
      const p = P(), h = Math.floor(ev.t / BT * 2), b = h >> 1, ph = ev.t / BT - b, u = ev.sheet.material.uniforms, out = Math.min(smooth(0, 1, ev.t), smooth(0, 1, ev.secs - ev.t)), pop = Math.exp(-ph * 4);
      ev.sheet.follow(p.x, p.z); u.t.value = ev.t / BT; u.k.value = out; u.hot.value = ev.heat; ev.heat = near(ev.heat, Math.min(1, ev.n / ev.goal), 3, dt);
      if (h !== ev.half) { ev.half = h; if (!(h & 1) && ev.beat !== b) { ev.beat = b; if (b - ev.did > 5 && ev.n > 0 && !ev.won) { ev.n = Math.max(0, ev.n - 1); } } EV.wbeat.band(ev, h); }
      if (!STILL) { const A = (0.022 + 0.03 * ev.heat) * out; W.sway.set(Math.sin(ev.t / BT * Math.PI) * A, Math.cos(ev.t / BT * Math.PI * 0.5) * A * 0.5, W.groundAt(p.x, p.z) + 0.5, (pop - 0.35) * A * 0.9); }
      const y = gy(p.x, p.z) + 0.24, r = 3.4 - 2.3 * ph; ev.ring.position.set(p.x, y + 0.02, p.z); ev.ring.scale.setScalar(r); ev.goalR.position.set(p.x, y, p.z); ev.goalR.scale.setScalar(1.08 + pop * 0.12); ev.ring.material.opacity = (0.25 + 0.7 * ph) * out; ev.goalR.material.opacity = 0.9 * out; ev.ring.material.color.setHex(ph > 0.72 || ph < 0.12 ? 0x7dff8a : 0xffffff);
      const l = folkNear(30, p.x, p.z), up = Math.abs(Math.sin(ev.t / BT * Math.PI)); for (const q of l) { q.hold = Math.max(q.hold || 0, 0.12); q.holdPose = b % 8 > 5 ? 'cheer' : 'dance'; hop(q, (1 - up) * 0.45 * out); } chatter(l, L.beat, 2.4, dt);
      ev.carY = pop * (0.5 + ev.heat) * out;
      if (Math.random() < dt * 4) W.burst(p.x + rnd(-9, 9), y + 1, p.z + rnd(-9, 9), pick(['🎵', '🎶', '✨']), 1, { spread: 0.5, up: 2.4, grav: 0.8, life: 1.4, size: 0.6 });
    },
    press(ev) {   // you jumped or swung: how far from a beat?
      if (ev.t < 1.5) return; const x = ev.t / BT, b = Math.round(x), off = Math.abs(x - b) * BT; if (b === ev.did) return; const p = P();
      if (off < 0.17) { const best = off < 0.075; ev.did = b; score(ev, 1, 'GROOVE MASTER!', 'even the banks are dancing'); tip(ev, best ? 3 : 2, best ? 'PERFECT x' + ev.n : 'GROOVY x' + ev.n); blip(ev.n + (best ? 3 : 0)); mayhem('bounce'); ringFx(p.x, p.z, best ? 9 : 5, best ? 0xffe14a : 0xff7ab8); W.burst(p.x, p.y + 1, p.z, best ? '🌟' : '🎵', best ? 6 : 3, { spread: 3, up: 4, size: 0.5 }); if (best && ev.n % 4 === 0) for (const c of carsNear(22, p.x, p.z)) W.rockTraffic(c, { down: 2.4 }); }
      else { ev.did = b; W.pop(p.x, p.y + 2.5, p.z, pick(['OFF BEAT', 'TWO LEFT FEET', 'OOPS']), '#9aa3ad', 0.75); if (!ev.won) ev.n = Math.floor(ev.n / 2); }
    },
    after(ev) { const pl = W.player; if (pl.vy > 5 && pl.vy > ev.vy + 4 && !(pl.chain > 0)) EV.wbeat.press(ev); ev.vy = pl.vy; const p = pl.pos; for (const c of W.life.cars) if (!cars.has(c) && dist(c, p.x, p.z) < 60) { c.obj.position.y += ev.carY * 0.55; c.obj.rotation.z = Math.sin(ev.t / BT * Math.PI) * 0.09 * (0.4 + ev.heat); } },
    hit(ev) { EV.wbeat.press(ev); },
    end(ev) { ev.sheet.drop(); unflat(ev.ring); unflat(ev.goalR); W.sway.set(0, 0, 0, 0); for (const c of W.life.cars) if (!cars.has(c)) c.obj.rotation.z = 0; for (const q of W.life.peds) if (q.holdPose === 'dance' || q.holdPose === 'cheer') { q.hold = 0; q.holdPose = null; } },
  };

  // ---- 4. the Pigeon Mafia
  const DON = { near: 3.6, pay: 4.6, leash: 8 };   // metres: he stops this close, takes cash this close, and follows once you are further off than the leash
  EV.wmafia = {
    e: '🥖', foot: true, short: 'the Pigeon Mafia', label: ev => '🥖 ' + ev.n + ' / ' + ev.goal + ' baguettes for the Don',
    start(ev) {
      ev.birds = []; ev.loaves = []; const p = P(), f = W.player.face, n = LOW ? 4 : 6;
      for (let i = 0; i < n; i++) { const o = put(ev, pigeon(i === 0)), a = f + (i ? (i % 2 ? 1 : -1) * (0.35 + (i >> 1) * 0.28) : 0), d = i ? 6.5 + (i >> 1) : 5.5, x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; const k = i ? 1.25 : 2.5, mouth = new THREE.Object3D(); o.scale.setScalar(k); mouth.scale.setScalar(1 / k); mouth.position.y = 1.55 - 2.45 / k; o.add(mouth); o.mouth = mouth; ev.birds.push({ o, i, x, z, h: 16 + i * 2.5, ph: i * 1.3, k: 1, yaw: 0 }); }
      ev.go = true; ev.ux = -Math.sin(f); ev.uz = -Math.cos(f); ev.fee = Math.max(10, Math.round(12 * lvl())); csfx('whoosh'); return true;
    },
    tick(ev, dt) {
      const p = P();
      if (ev.loaves.length < ev.goal && ev.t > 0.5 + ev.loaves.length * 0.15 && !ev.done) {
        const s = F.streetSpot(p.x, p.z, 11, 34); if (s && !W.heightAt(s.x, s.z) && !ev.loaves.some(l => Math.hypot(l.x - s.x, l.z - s.z) < 6)) { const o = put(ev, loaf()), ring = flat(RING, 0xffc21f, 0.8); o.scale.setScalar(1.25); W.scene.add(ring); ring.position.set(s.x, gy(s.x, s.z) + 0.2, s.z); ev.loaves.push({ o, ring, x: s.x, z: s.z, y: gy(s.x, s.z) }); }
      }
      let best = null, bd = 1e9;
      for (const l of ev.loaves) {
        if (l.got) continue; const d = Math.hypot(l.x - p.x, l.z - p.z); l.o.position.set(l.x, l.y + 1.1 + Math.sin(ev.t * 2.4 + l.x) * 0.15, l.z); l.o.rotation.set(0.5, ev.t * 1.8, 0); l.ring.scale.setScalar(1.1 + Math.sin(ev.t * 4) * 0.12); if (d < bd) { bd = d; best = l; }
        if (d < 1.7 && !ev.lift) { l.got = true; take(ev, l.o); unflat(l.ring); blip(ev.n * 2 + 2); tip(ev, 4, pick(['BREAD!', 'CRUSTY!', 'THE GOOD STUFF!'])); W.burst(l.x, l.y + 1, l.z, '🥖', 5, { spread: 2.4, up: 4, size: 0.6 }); mayhem('hit'); score(ev, 1, 'MADE PIGEON!', 'you\'re family now. Coo.'); }
      }
      ev.x = best ? best.x : null; ev.z = best ? best.z : null;
      if (ev.n >= ev.goal && !ev.done) EV.wmafia.deal(ev);
      if (!ev.done && !ev.lift && ev.t > ev.secs - 6) { ev.lift = { t: 0, x: p.x, y: p.y, z: p.z, to: F.streetSpot(p.x, p.z, 14, 26) || { x: p.x, z: p.z } }; W.say(ev.birds[0].o.mouth, 'Boys. Show our friend the view.', 3); G.sfx.slide(); }
      for (const b of ev.birds) {
        b.ph += dt; let tx, tz, ty, fly = 0;
        if (ev.done) { fly = 1; b.h += dt * (3 + b.i); tx = b.x + Math.cos(b.i * 1.1) * 7 * dt * 30; tz = b.z + Math.sin(b.i * 1.1) * 7 * dt * 30; }
        else if (ev.lift) { const a = b.i * 6.283 / ev.birds.length; fly = 1; tx = p.x + Math.cos(a) * 1.5; tz = p.z + Math.sin(a) * 1.5; b.h = near(b.h, p.y - gy(b.x, b.z) + (b.i ? 1.1 : 2.6), 6, dt); }
        else {   // the Don walks up to you and stands his ground: where you LOOK never moves him (you have to be able to face him to pay him); his boys fan out behind him
          if (!b.i) { const ax = b.x - p.x, az = b.z - p.z, ad = Math.hypot(ax, az) || 1; if (ad > DON.leash) ev.go = true; else if (ad < DON.near + 0.4) ev.go = false; tx = b.x; tz = b.z; if (ev.go && ev.t > 2.4) { ev.ux = ax / ad; ev.uz = az / ad; tx = p.x + ev.ux * DON.near; tz = p.z + ev.uz * DON.near; } }
          else { const row = (b.i + 1) >> 1, s = b.i % 2 ? 1 : -1, c = ev.birds[0]; tx = c.x + ev.ux * row * 1.1 - ev.uz * s * (0.9 + row * 1.2); tz = c.z + ev.uz * row * 1.1 + ev.ux * s * (0.9 + row * 1.2); if (ev.t < 2.4) { tx = b.x; tz = b.z; } }
          b.h = Math.max(0, b.h - dt * 11); fly = b.h > 0.1 ? 1 : 0;
        }
        const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), v = Math.min(d, (ev.lift || ev.done ? 16 : d > 9 ? 13 : 7) * dt); if (d > 0.35) { b.x += dx / d * v; b.z += dz / d * v; if (!fly) W.collide(b, 0.5); }
        const look = d > 0.6 && !ev.lift ? face(dx, dz) : face(p.x - b.x, p.z - b.z); b.yaw += Math.atan2(Math.sin(look - b.yaw), Math.cos(look - b.yaw)) * Math.min(1, dt * 9); b.k = near(b.k, fly, 8, dt);
        ty = gy(b.x, b.z) + b.h; const walk = !fly && d > 0.5 ? 1 : 0; b.o.position.set(b.x, ty + Math.abs(Math.sin(b.ph * 9)) * 0.1 * walk * b.o.scale.x, b.z); b.o.rotation.set(walk * Math.sin(b.ph * 18) * 0.05, b.yaw, walk * Math.sin(b.ph * 9) * 0.16); b.o.flap(b.ph, b.k);
      }
      if (ev.t > 1.6 && !ev.said) { ev.said = true; W.say(ev.birds[0].o.mouth, L.don[0], 3); } else if (ev.said && !ev.done && !ev.lift) chatter(ev.birds.slice(1).map(b => ({ obj: b.o.mouth })).concat({ obj: ev.birds[0].o.mouth }), Math.random() < 0.4 ? L.don : L.goons, 3, dt);
    },
    deal(ev, paid) { ev.done = true; ev.secs = Math.min(ev.secs, ev.t + 4); W.say(ev.birds[0].o.mouth, paid ? 'Pleasure doin\' business.' : 'Bada bing, bada BREAD.', 3); G.sfx.cash(); for (let i = 0; i < (paid ? 2 : 6); i++) { const b = ev.birds[i % ev.birds.length]; api.spawnPickup('coin', b.x + rnd(-1, 1), b.z + rnd(-1, 1)); W.burst(b.x, gy(b.x, b.z) + 1.5, b.z, '🪶', 3, { spread: 2, up: 3, grav: 2, life: 1.4 }); } },
    after(ev, dt) {   // the escort: up, over the roofs, and gently down again a street away (jump = wriggle free)
      const l = ev.lift, pl = W.player; if (!l || l.over) return; l.t += dt; const T1 = 4.2, k = smooth(0.5, T1 - 0.3, l.t), g1 = gy(l.to.x, l.to.z), x = l.x + (l.to.x - l.x) * k, z = l.z + (l.to.z - l.z) * k;
      const y = l.y + (g1 - l.y) * k + smooth(0, 1.1, l.t) * 13 * (1 - smooth(T1 - 0.9, T1, l.t)) + 0.2;
      if (l.t > T1 || (l.t > 1 && pl.vy > 5 && W.input.hold)) { l.over = true; launch(l.t > T1 ? 5 : 3); ev.secs = Math.min(ev.secs, ev.t + 1.5); W.pop(pl.pos.x, pl.pos.y + 2.4, pl.pos.z, 'ESCORTED', '#c9d1e0', 1.1); W.burst(pl.pos.x, pl.pos.y + 1, pl.pos.z, '🪶', 8, { spread: 3, up: 3, grav: 2, life: 1.4 }); return; }
      pl.pos.set(x, y, z); pl.vel.set(0, 0, 0); pl.vy = 0; pl.grounded = false; pl.fell = 0; pl.climb = null; W.avatar.position.copy(pl.pos);
    },
    prompt(ev, p) { const b = ev.birds[0]; if (!ev.done && !ev.lift && ev.t > 2 && Math.hypot(b.x - p.x, b.z - p.z) < DON.pay && G.save.money >= ev.fee) return { t: '💵 Slip the Don ' + G.fmt$(ev.fee) + ' (skip the bread)', fn: () => { if (ev.done || ev.lift || M.ev !== ev) return; G.addMoney(-ev.fee, 'for the Don'); EV.wmafia.deal(ev, true); } }; return null; },
    marks(ev, out) { for (const l of ev.loaves) if (!l.got) out.push({ x: l.x, z: l.z, color: '#f2b134', r: 7, emoji: '🥖', ring: '#1f1a3d', edge: true }); },
    end(ev) { for (const l of ev.loaves) if (!l.got) unflat(l.ring); if (ev.lift && !ev.lift.over) { const p = P(), g = floorAt(p.x, p.z); if (p.y < g) p.y = g; } },
  };

  // ---- 5. traffic goes on strike
  EV.wstrike = {
    e: '🪧', foot: true, short: 'the car union', label: ev => '🚗 ' + ev.n + ' / ' + ev.goal + ' back to work',
    start(ev) { ev.cars = new Map(); ev.done = new Set(); ev.more = 0; const on = W.onTraffic; ev.on0 = on; ev.on1 = (c, what, n) => { if (on) on(c, what, n); if (what === 'bounce') EV.wstrike.settled(ev, c); }; W.onTraffic = ev.on1; for (let i = 0; i < 6 && carsNear(24, P().x, P().z).length < 2; i++) addCar(8, 22); return true; },
    legs(ev, c) {
      const g = new THREE.Group(), k = 1 / (c.obj.scale.x || 1), long = c.box.hl > 2.4, w = c.box.hw * 0.55, legs = [];
      for (const z of long ? [-c.box.hl * 0.55, c.box.hl * 0.55] : [0]) for (const s of [-1, 1]) { const l = carLeg(); l.position.set(s * w, 0, z); l.ph = (s > 0 ? 0 : Math.PI) + (z > 0 ? Math.PI : 0); g.add(l); legs.push(l); }
      g.position.y = 0.32 * k; g.scale.setScalar(0.01); c.obj.add(g); ev.cars.set(c, { g, legs, k, up: 0, want: 1, ph: rnd(0, 6), max: c.max, low: 0, cd: 0 }); c.max = 2.6; W.burst(c.obj.position.x, c.obj.position.y + 0.4, c.obj.position.z, '💨', 4, { spread: 2, up: 1.5, size: 0.8 }); G.sfx.boing();
    },
    off(c, w) { c.obj.remove(w.g); c.max = w.max; c.obj.rotation.z = 0; },
    settled(ev, c) { const w = ev.cars.get(c); if (!w || w.over) return; w.over = true; w.want = 0; ev.done.add(c); const o = c.obj.position; W.say(c.obj, pick(L.settled), 2); W.burst(o.x, o.y + 1.5, o.z, '🤝', 5, { spread: 3, up: 5, size: 0.7 }); G.sfx.cash(); blip(ev.n * 2 + 4); tip(ev, 6, 'DEAL!', o.x, o.y + 3, o.z); mayhem('bounce', 2); score(ev, 1, 'UNION BUSTER? NO: UNION HUGGER!', 'the traffic is moving again'); },
    tick(ev, dt) {
      const p = P(), l = carsNear(70, p.x, p.z); ev.more -= dt;
      if (ev.more <= 0) { ev.more = 0.35; const c = l.find(q => !ev.cars.has(q) && !ev.done.has(q) && !cars.has(q)); if (c && ev.cars.size < (LOW ? 7 : 12)) EV.wstrike.legs(ev, c); else if (l.filter(q => !ev.done.has(q)).length < 6) addCar(10, 34); }
      chatter([...ev.cars].filter(([c, w]) => !w.over && dist(c, p.x, p.z) < 40).map(([c]) => c), L.strike, 1.7, dt);
      let best = null, bd = 1e9; for (const [c, w] of ev.cars) if (!w.over) { const d = dist(c, p.x, p.z); if (d < bd) { bd = d; best = c; } } ev.x = best ? best.obj.position.x : null; ev.z = best ? best.obj.position.z : null;
    },
    after(ev, dt) {
      const pl = W.player, p = pl.pos;
      for (const [c, w] of ev.cars) {
        if (!c.obj.parent) { ev.cars.delete(c); continue; }
        w.cd -= dt; w.low -= dt; const want = w.over ? 0 : w.low > 0 ? 0.42 : 1; w.up = near(w.up, want, w.over ? 7 : 5, dt); if (w.over && w.up < 0.03) { EV.wstrike.off(c, w); ev.cars.delete(c); continue; }
        const o = c.obj, sp = 1.4 + c.speed; w.ph += dt * sp * 1.9; const giggle = w.low > 0 ? Math.sin(ev.t * 30) * 0.05 : 0;
        for (const q of w.legs) { const a = Math.sin(w.ph + q.ph), sw = 0.5 * Math.min(1, 0.25 + c.speed * 0.3); q.rotation.x = a * sw + (1 - w.up) * 1.2; q.knee.rotation.x = -(0.12 + Math.max(0, Math.cos(w.ph + q.ph)) * sw * 1.5) - (1 - w.up) * 2.2; }
        w.g.scale.setScalar(w.k * clamp(w.up * 1.6, 0.01, 1)); const y0 = o.position.y; o.position.y += w.up * 1.66 + Math.abs(Math.sin(w.ph)) * 0.09 * w.up; o.rotation.z = Math.sin(w.ph) * 0.055 * w.up + giggle; o.rotation.x += giggle * 0.6;
        // under it, between its knees: that tickles
        const dx = p.x - o.position.x, dz = p.z - o.position.z, ry = o.rotation.y, al = -dx * Math.sin(ry) - dz * Math.cos(ry), ac = dx * Math.cos(ry) - dz * Math.sin(ry);
        if (!w.over && w.cd <= 0 && w.up > 0.85 && Math.abs(al) < c.box.hl && Math.abs(ac) < c.box.hw && p.y < y0 + 1.2) { w.tick = 0.25; w.cd = 7; W.say(o, pick(L.tickle), 2); tip(ev, 2, 'TICKLE!'); synth().chirp(900, 1500, 0.3, 'square', 0.05); mayhem('peel'); }
        if (w.tick > 0 && (w.tick -= dt) <= 0) w.low = 4.5;
      }
    },
    marks(ev, out) { for (const [c, w] of ev.cars) if (!w.over) out.push({ x: c.obj.position.x, z: c.obj.position.z, color: '#3b82f6', r: 6, emoji: '🚗', ring: '#fff' }); },
    end(ev) { for (const [c, w] of ev.cars) EV.wstrike.off(c, w); ev.cars.clear(); if (W.onTraffic === ev.on1) W.onTraffic = ev.on0; },
  };

  // ---- 6. bubble wrap
  const DOME = keep(new THREE.SphereGeometry(0.43, LOW ? 10 : 16, LOW ? 4 : 7, 0, Math.PI * 2, 0, Math.PI * 0.42).translate(0, -0.12, 0));
  EV.wbubble = {
    e: '🫧', foot: true, short: 'the bubble wrap', label: ev => '🫧 ' + ev.n + ' / ' + ev.goal + ' popped',
    start(ev) {
      const p = P(), film = pick([[0.52, 0xc4e4f6, 0x2f86c8], [0.88, 0xf9cfe4, 0xc83f86], [0.36, 0xcdf3d6, 0x2fa85a], [0.72, 0xdccff8, 0x6a48c8]]); ev.hue = film[0]; ev.gold = Math.random() < 0.3 ? 0.03 : 0.006; ev.x0 = p.x; ev.z0 = p.z; ev.R = LOW ? 18 : 30; ev.sheet = sheet('film', ev.R, 1.6, 0.17); W.scene.add(ev.sheet); ev.max = LOW ? 900 : 2100; ev.list = []; ev.map = new Map(); ev.row = -Math.ceil(ev.R / 0.8227); ev.cells = new Map(); ev.spare = []; ev.anim = []; ev.combo = 0; ev.quiet = 0; ev.vy = 0; ev.top = 0;
      const mat = new THREE.MeshStandardMaterial({ color: film[1], transparent: true, opacity: 0.62, roughness: 0.1, metalness: 0, emissive: film[2], emissiveIntensity: 0.2, envMapIntensity: 1.3, depthWrite: false });
      ev.dots = new THREE.InstancedMesh(DOME, mat, ev.max); ev.dots.count = 0; ev.dots.frustumCulled = false; ev.dots.renderOrder = 3; ev.dots.setColorAt(0, new THREE.Color(1, 1, 1)); W.scene.add(ev.dots); ev.x = p.x; ev.z = p.z; return true;
    },
    set(ev, b, k, h) { _m.makeScale(k, h, k); _m.setPosition(b.x, b.y, b.z); ev.dots.setMatrixAt(b.i, _m); ev.dirty = true; },
    lay(ev) {   // three rows of bubbles a frame, until the street is covered
      const C = new THREE.Color(), rows = Math.ceil(ev.R / 0.8227), j0 = Math.round(ev.z0 / 0.8227), i0 = Math.round(ev.x0 / 0.95);
      for (let r = 0; r < (LOW ? 2 : 3) && ev.row <= rows; r++, ev.row++) for (let i = -Math.ceil(ev.R / 0.95); i <= ev.R / 0.95; i++) {
        const j = j0 + ev.row, x = (i0 + i + (((j % 2) + 2) % 2) * 0.5) * 0.95, z = j * 0.8227, cell = j * 65536 + i0 + i; if (ev.cells.has(cell) || (ev.list.length >= ev.max && !ev.spare.length) || Math.hypot(x - ev.x0, z - ev.z0) > ev.R - 0.6 || W.heightAt(x, z) || W.carAt(x, z, 0.1)) continue;
        const gold = Math.random() < ev.gold && Math.hypot(x - ev.x0, z - ev.z0) > 4, b = { i: ev.spare.length ? ev.spare.pop() : ev.top++, cell, x, z, y: gy(x, z) + 0.17, gold, born: ev.t + Math.hypot(x - ev.x0, z - ev.z0) * 0.03 };
        ev.list.push(b); ev.cells.set(cell, b); const key = Math.floor(x) * 8192 + Math.floor(z); if (!ev.map.has(key)) ev.map.set(key, []); ev.map.get(key).push(b); ev.dots.setColorAt(b.i, gold ? C.setHex(0xffb400) : C.setHSL((ev.hue + Math.random() * 0.1) % 1, 0.55, 0.86)); EV.wbubble.set(ev, b, 0.01, 0.01); ev.anim.push(b);
      }
      if (ev.row > rows && !ev.laid) { ev.laid = true; ev.goal = clamp(Math.round(ev.list.length * 0.028) * 10, 50, ev.goal); }   // what this street has room for
      ev.dots.count = ev.top; if (ev.dots.instanceColor) ev.dots.instanceColor.needsUpdate = true;
    },
    roll(ev, x, z) {   // you are near the edge: the roll goes on ahead of you, what is far behind is taken up
      ev.x0 = x; ev.z0 = z; const out = b => Math.hypot(b.x - x, b.z - z) > ev.R - 0.6; ev.list = ev.list.filter(b => { if (!out(b)) return true; b.off = true; ev.cells.delete(b.cell); const key = Math.floor(b.x) * 8192 + Math.floor(b.z), l = ev.map.get(key); if (l) { l.splice(l.indexOf(b), 1); if (!l.length) ev.map.delete(key); } _m.makeScale(0, 0, 0); ev.dots.setMatrixAt(b.i, _m); ev.spare.push(b.i); return false; });
      ev.anim = ev.anim.filter(b => ev.cells.get(b.cell) === b); ev.dirty = true; ev.row = -Math.ceil(ev.R / 0.8227); csfx('whoosh');
    },
    pop(ev, x, z, r, mine) {
      let n = 0; for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (const b of ev.map.get(i * 8192 + j) || []) {
        if (b.off || Math.hypot(b.x - x, b.z - z) > r) continue; b.off = true; n++; EV.wbubble.set(ev, b, 1.02, 0.1);
        if (b.gold) { W.burst(b.x, b.y + 0.4, b.z, '✨', 6, { spread: 2.5, up: 5, size: 0.5 }); if (mine) { launch(16); G.sfx.boing(); tip(ev, 5, 'GOLDEN POP!'); mayhem('launch'); } }
      }
      if (!n) return 0; const s = synth(); ev.combo = mine ? ev.combo + n : ev.combo;
      if (mine) { ev.quiet = 0; for (let k = 0; k < Math.min(3, n); k++) { const f = 700 + Math.min(900, ev.combo * 6) + rnd(-90, 90); s.chirp(f, f * 2.1, 0.045, 'sine', 0.09); } s.noise(0.05, 0.13, 2600, 1.4); tip(ev, n * 0.12); score(ev, n, 'BUBBLE TROUBLE!', 'nobody has ever been this calm'); if (Math.floor(ev.combo / 25) > Math.floor((ev.combo - n) / 25)) { const p = P(); W.pop(p.x, p.y + 2.5, p.z, Math.floor(ev.combo / 25) * 25 + ' POPS!', '#7ae8ff', 1); mayhem('hit'); } }
      else if (Math.random() < 0.3) s.noise(0.04, 0.035, 2300, 1.4);
      return n;
    },
    tick(ev, dt) {
      const p = P(), l = folkNear(ev.R, ev.x0, ev.z0, true); ev.sheet.follow(ev.x0, ev.z0); ev.sheet.material.uniforms.k.value = Math.min(smooth(0, 1, ev.t), smooth(0, 0.8, ev.secs - ev.t)); EV.wbubble.lay(ev);
      for (let i = ev.anim.length - 1; i >= 0; i--) { const b = ev.anim[i], k = clamp((ev.t - b.born) / 0.35, 0, 1); if (!b.off) EV.wbubble.set(ev, b, Math.max(0.01, k * (1 + Math.sin(k * 3.14) * 0.25) * (b.gold ? 1.12 : 1)), Math.max(0.01, k * (b.gold ? 1.7 : 1.15))); if (k >= 1 || b.off) { ev.anim[i] = ev.anim[ev.anim.length - 1]; ev.anim.pop(); } }
      ev.life = (ev.life || 0) - dt; if (ev.life <= 0) { ev.life = 0.12; for (const q of l) EV.wbubble.pop(ev, q.obj.position.x, q.obj.position.z, 0.45); for (const c of carsNear(ev.R + 3, ev.x0, ev.z0)) for (const s of [-1, 0, 1]) EV.wbubble.pop(ev, c.obj.position.x - Math.sin(c.obj.rotation.y) * s * c.box.hl * 0.7, c.obj.position.z - Math.cos(c.obj.rotation.y) * s * c.box.hl * 0.7, 0.9); }
      ev.quiet += dt; if (ev.quiet > 1.2) ev.combo = 0; chatter(l, L.bubble, 2.6, dt); ev.dots.material.opacity = 0.62 * smooth(0, 0.8, ev.secs - ev.t);
      if (ev.laid && ev.row > Math.ceil(ev.R / 0.8227) && ev.t < ev.secs - 2 && Math.hypot(p.x - ev.x0, p.z - ev.z0) > ev.R * 0.5) EV.wbubble.roll(ev, p.x + W.player.vel.x * 0.8, p.z + W.player.vel.z * 0.8);
    },
    after(ev) {
      const pl = W.player, p = pl.pos; if (pl.grounded) { const land = ev.vy < -5; const n = EV.wbubble.pop(ev, p.x, p.z, land ? 2.6 : 1.05, true); if (land && n > 3) { ringFx(p.x, p.z, 3.4, 0xaee8ff); W.burst(p.x, p.y + 0.3, p.z, '🫧', 6, { spread: 4, up: 4, size: 0.5 }); shake(0.12); } }
      ev.vy = pl.vy || (pl.grounded ? 0 : ev.vy); if (ev.dirty) { ev.dirty = false; ev.dots.instanceMatrix.needsUpdate = true; }
    },
    end(ev) { ev.sheet.drop(); W.scene.remove(ev.dots); ev.dots.material.dispose(); ev.dots.dispose(); },
  };

  // ---- 7. the giant hand
  EV.whand = {
    e: '🧤', foot: true, short: 'the giant hand', label: ev => '🖐️ ' + ev.n + ' / ' + ev.goal + ' high fives',
    start(ev) {
      const p = P(), f = W.player.face; const skin = Math.floor(rnd(0, GLOVES.length)); ev.h = put(ev, hand(skin)); ev.arm = put(ev, sleeve(skin)); ev.arm.ax = p.x - Math.sin(f) * 40; ev.arm.az = p.z - Math.cos(f) * 40; ev.h.position.set(p.x - Math.sin(f) * 14, p.y + 70, p.z - Math.cos(f) * 14); ev.h.quaternion.setFromEuler(_e.set(0, f + Math.PI, Math.PI, 'YXZ'));
      ev.sh = flat(DISC, 0x120a24, 0); ev.rim = flat(RING, 0xff3b4e, 0); W.scene.add(ev.sh, ev.rim); ev.acts = pick([['hello', 'car', 'five', 'poke', 'five', 'poke', 'five', 'poke', 'five'], ['hello', 'poke', 'poke', 'five', 'car', 'five', 'poke', 'five', 'poke', 'five'], ['poke', 'poke', 'poke', 'five', 'poke', 'five', 'poke', 'poke', 'five']]); ev.go = new THREE.Vector3().copy(ev.h.position); ev.gq = new THREE.Quaternion().copy(ev.h.quaternion); ev.curl = [0.2, 0.15, 0.2]; ev.th = 0.2; ev.spd = 3; if (carsNear(40, p.x, p.z).length < 2) addCar(14, 30); G.sfx.slide(); return true;
    },
    aimAt(ev, x, y, z, rx, yaw, rz) { ev.go.set(x, y, z); ev.gq.setFromEuler(_e.set(rx, yaw, rz, 'YXZ')); },
    next(ev) { ev.act = ev.acts.shift() || 'bye'; ev.a = 0; ev.st = 0; },
    tick(ev, dt) {
      const p = P(), pl = W.player; if (!ev.act) EV.whand.next(ev); if (ev.act !== 'bye' && ev.t > ev.secs - 3) { ev.act = 'bye'; ev.a = 0; if (ev.car) EV.whand.dropCar(ev); }
      ev.a += dt; const a = ev.a, f = W.cam.yaw, fx = -Math.sin(f), fz = -Math.cos(f); let sh = 0, rim = 0; ev.x = ev.h.position.x; ev.z = ev.h.position.z;
      if (ev.act === 'hello') { EV.whand.aimAt(ev, p.x + fx * 11, p.y + 7.5 + Math.sin(a * 3) * 0.4, p.z + fz * 11, 0.1, f + Math.PI, Math.PI + Math.sin(a * 6) * 0.35); ev.curl = [0.1, 0.05, 0.1]; ev.th = 0; ev.spd = 4; if (a > 0.9 && !ev.hi) { ev.hi = true; note(L.hand[0], 1.5, p.x + fx * 10, p.y + 12, p.z + fz * 10, 2.4); } if (a > 3.2) EV.whand.next(ev); }
      else if (ev.act === 'car') {
        if (!ev.car) { ev.car = carsNear(45, p.x, p.z).find(c => !cars.has(c) && c.kind !== 'bus' && dist(c, p.x, p.z) > 5); if (!ev.car) { if (ev.t > 12) { EV.whand.next(ev); return; } addCar(8, 38); ev.a = 0; } ev.ct = { x: 0, y: 0, z: 0 }; }
        const c = ev.car; if (!c) { ev.h.position.lerp(ev.go, 1 - Math.exp(-3 * dt)); ev.arm.lay(ev.h); return; }   // none in reach yet: it hangs there and looks for one
        const o = c.obj.position; if (!c.obj.parent) { ev.car = null; EV.whand.next(ev); return; }
        ev.curl = a < 1.5 ? [0.15, 0.15, 0.15] : [0.55, 0.6, 0.55]; ev.th = a < 1.5 ? 0 : 0.9; ev.spd = 5.5;
        if (a < 1.6) { c.speed = 0; EV.whand.aimAt(ev, o.x, o.y + 4.9, o.z, 0, c.obj.rotation.y + 1.57, Math.PI); if (a > 1.2 && !ev.sq) { ev.sq = true; } }
        else { if (!cars.has(c) || !cars.get(c).at) { tossCar(c, 0, 0, 0, 0).at = ev.ct; ev.bx = o.x; ev.bz = o.z; ev.by = o.y; W.say(c.obj, pick(L.kicked), 2); csfx('squeak'); } const up = smooth(1.6, 2.6, a) * 8, wig = a > 2.8 && a < 4.4 ? Math.sin(a * 15) * 1.1 : 0; EV.whand.aimAt(ev, ev.bx + wig, ev.by + 4.9 + up, ev.bz, 0, 1.57, Math.PI + wig * 0.12); ev.spd = 11; if (a > 4.7) { EV.whand.dropCar(ev); note(L.hand[2], 1.5, ev.h.position.x, ev.h.position.y + 4, ev.h.position.z, 2); EV.whand.next(ev); } }
      } else if (ev.act === 'poke') {   // its shadow follows you, stops, and down comes the finger
        const y = gy(ev.px || p.x, ev.pz || p.z); ev.curl = [0.05, 1.5, 1.5]; ev.th = 1.1; if (a < dt * 1.5) { ev.px = p.x; ev.pz = p.z; ev.hitd = false; } if (a < 1.5) ev.from = F.here();
        if (a < 1.5) { ev.px = near(ev.px, p.x, 5, dt); ev.pz = near(ev.pz, p.z, 5, dt); } sh = smooth(0, 0.8, a) * 0.5; rim = a < 2.05 ? 0.9 : 0; ev.lock = a > 1.5;
        const dn = a < 2.0 ? 9 : a < 2.12 ? 9 * (1 - (a - 2.0) / 0.12) : a < 2.5 ? 0 : (a - 2.5) * 9; EV.whand.aimAt(ev, ev.px - 1.45, y + 4.1 + dn, ev.pz, 0, 0, Math.PI); ev.spd = a > 1.95 ? 40 : 7; ev.snap = a > 1.9;
        if (a > 2.12 && !ev.hitd) { ev.hitd = true; const d = Math.hypot(p.x - ev.px, p.z - ev.pz); shake(0.5); csfx('thump'); ringFx(ev.px, ev.pz, 6, 0xffffff); W.burst(ev.px, y + 0.4, ev.pz, '💨', 6, { spread: 5, up: 2, size: 1.2 }); const e = W.propNear(ev.px, ev.pz, 2); if (e) F.smashProp(e, 99, { x: 1, z: 0 }, false); for (const q of folkNear(5, ev.px, ev.pz)) tossPed(q, rnd(-3, 3), 8, rnd(-3, 3), pick(L.kicked));
          if (d < 2.2 && p.y < y + 2) { launch(17); pl.vel.x += rnd(-5, 5); pl.vel.z += rnd(-5, 5); W.pop(p.x, p.y + 2.6, p.z, 'BOOP!', '#ff7ab8', 1.6); G.sfx.boing(); mayhem('launch'); } else if (F.moved(ev.from)) { tip(ev, 4, pick(['TOO SLOW!', 'MISSED ME!', 'DODGED!'])); G.sfx.swing(); mayhem('dodge'); } }
        if (a > 3.3) { ev.snap = false; EV.whand.next(ev); }
      } else if (ev.act === 'five') {
        if (!ev.st) { ev.st = 1; ev.fx = p.x + fx * 6.5; ev.fz = p.z + fz * 6.5; for (let r = 6.5; r > 3 && W.heightAt(ev.fx, ev.fz); r -= 0.5) { ev.fx = p.x + fx * r; ev.fz = p.z + fz * r; } note('HIGH FIVE! 🖐️', 1.3, ev.fx, gy(ev.fx, ev.fz) + 9.6, ev.fz, 4.5); }
        const y = gy(ev.fx, ev.fz), yaw = face(p.x - ev.fx, p.z - ev.fz), up = Math.hypot(p.x - ev.fx, p.z - ev.fz) < 7; ev.curl = [0, 0, 0]; ev.th = 0; ev.spd = 6; EV.whand.aimAt(ev, ev.fx, y + 3.9 + Math.sin(a * 5) * 0.25, ev.fz, up ? 0.12 + Math.sin(a * 5) * 0.06 : 0.1, yaw, 0.8 + Math.sin(a * 2.5) * 0.12); rim = 0; sh = 0.4; ev.px = ev.fx; ev.pz = ev.fz;
        if (ev.st === 2) { ev.go.addScaledVector(_v.set(Math.sin(yaw), 0.4, Math.cos(yaw)), 5 * Math.max(0, 1 - (a - ev.hitA) * 1.4)); if (a - ev.hitA > 1.1) EV.whand.next(ev); }
        else if (a > 6.5) { note('...ok. it\'s fine.', 1.2, ev.fx, y + 8, ev.fz, 2); ev.acts.push('five'); EV.whand.next(ev); }
        else if (a > 0.9 && !pl.grounded && Math.hypot(p.x - ev.h.position.x, p.z - ev.h.position.z) < 2.6 && p.y > y + 0.6) EV.whand.slap(ev);
      } else { EV.whand.aimAt(ev, ev.h.position.x, p.y + 7 + Math.max(0, a - 1.6) * 60, ev.h.position.z, 0.1, face(p.x - ev.h.position.x, p.z - ev.h.position.z), 0.75 + Math.sin(a * 9) * 0.35); ev.curl = [0, 0, 0]; ev.th = 0; ev.spd = 5; }
      const h = ev.h; if (ev.snap) h.position.copy(ev.go); else h.position.lerp(ev.go, 1 - Math.exp(-ev.spd * dt)); h.quaternion.slerp(ev.gq, 1 - Math.exp(-(ev.snap ? 30 : 7) * dt)); h.pose(ev.curl, ev.th, dt); ev.arm.lay(h);
      if (ev.car && ev.ct && cars.has(ev.car)) ev.ct = Object.assign(ev.ct, { x: h.position.x, y: h.position.y - 4.9, z: h.position.z });
      const s = ev.act === 'poke' ? 2.2 : 3; ev.sh.material.opacity = near(ev.sh.material.opacity, sh, 10, dt); ev.rim.material.opacity = rim * (ev.lock ? 0.6 + 0.4 * Math.sin(ev.t * 40) : 0.7); if (ev.px != null) { ev.sh.position.set(ev.px, gy(ev.px, ev.pz) + 0.24, ev.pz); ev.rim.position.copy(ev.sh.position); ev.rim.position.y += 0.02; } ev.sh.scale.setScalar(s); ev.rim.scale.setScalar(s);
      chatter(folkNear(30, p.x, p.z), L.giant, 3, dt);
    },
    dropCar(ev) { const c = ev.car; ev.car = null; if (!c) return; const t = cars.get(c); if (t) { t.at = null; t.vy = 2; t.wx = 2.5; t.down = false; } },
    slap(ev) {
      if (ev.act !== 'five' || ev.st !== 1 || ev.a < 0.7) return; ev.st = 2; ev.hitA = ev.a; const p = P(), h = ev.h.position; csfx('boom'); synth().noise(0.12, 0.4, 1500, 0.5); shake(0.7); G.rt.hitstop = Math.max(G.rt.hitstop || 0, 0.09); ringFx(p.x, p.z, 15, 0xffe14a); W.pop((p.x + h.x) / 2, p.y + 3.6, (p.z + h.z) / 2, 'SLAP!!', '#ffc21f', 2); W.burst(h.x, h.y - 1, h.z, '⭐', 12, { spread: 7, up: 6, size: 0.8 }); tip(ev, 8); mayhem('launch', 2);
      for (const c of carsNear(24, p.x, p.z)) if (!cars.has(c)) tossCar(c, 0, 6, 0, 0.6); for (const q of folkNear(20, p.x, p.z)) W.holdPed(q, 2, 'cheer'); score(ev, 1, 'BEST FRIENDS FOREVER!', 'the sky knows your name');
    },
    hit(ev) { const p = P(), h = ev.h.position; if (Math.hypot(p.x - h.x, p.z - h.z) < 7.5) EV.whand.slap(ev); },
    end(ev) { if (ev.car) EV.whand.dropCar(ev); unflat(ev.sh); unflat(ev.rim); },
  };

  // ---- 8. the kitten and the laser pointer
  EV.wkitten = {
    e: '🧶', foot: true, short: 'the kitten', label: ev => '🧶 ' + ev.n + ' / ' + ev.goal + ' yarn balls pounced',
    start(ev) {
      const p = P(), s = F.streetSpot(p.x, p.z, 16, 26); if (!s) return false; const c = put(ev, kitten()); c.scale.setScalar(0.1); ev.c = { o: c, x: s.x, z: s.z, y: floorAt(s.x, s.z), yaw: 0, st: 'sit', t: 0, ph: 0, v: 0 };
      ev.dot = flat(DISC, 0xff1030, 1); ev.halo = flat(DISC, 0xff3050, 0.3); ev.beam = new THREE.Mesh(CYL, new THREE.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.5, depthWrite: false, fog: false })); ev.beam.renderOrder = 4; W.scene.add(ev.dot, ev.halo, ev.beam); ev.yarn = []; ev.at = { x: p.x, y: p.y, z: p.z }; ev.mew = 1.2; return true;
    },
    aim(ev, dt) {
      const r = W.aimRay, p = P(); if (r) { const h = W.rayCast(r.ox, r.oy, r.oz, r.dx, r.dy, r.dz, 75, r.from + 1); if (h) { let q = h, m = 5 + Math.hypot(h.x - p.x, h.z - p.z) * 0.25; for (const y of ev.yarn) { const d = Math.hypot(y.x - h.x, y.z - h.z); if (!y.got && d < m) { m = d; q = y; } } ev.at.x = near(ev.at.x, q.x, 22, dt); ev.at.y = q === h ? h.y : gy(q.x, q.z) + 1.6; ev.at.z = near(ev.at.z, q.z, 22, dt); } }   // close to a ball of yarn = on it
      const wob = 1 + Math.sin(ev.t * 23) * 0.12, a = ev.at, y = Math.max(a.y, floorAt(a.x, a.z)) + 0.3; ev.dot.position.set(a.x, y, a.z); ev.dot.scale.setScalar(0.42 * wob); ev.halo.position.set(a.x, y - 0.02, a.z); ev.halo.scale.setScalar(1.15 * wob);
      const hx = p.x + Math.cos(W.player.face) * 0.3, hy = p.y + 1.05, hz = p.z - Math.sin(W.player.face) * 0.3; _v.set(a.x - hx, y - hy, a.z - hz); const d = _v.length() || 1; ev.beam.position.set((a.x + hx) / 2, (y + hy) / 2, (a.z + hz) / 2); ev.beam.quaternion.setFromUnitVectors(_up, _v.multiplyScalar(1 / d)); ev.beam.scale.set(0.035, d, 0.035);
    },
    tick(ev, dt) {
      const p = P(), c = ev.c, o = c.o; EV.wkitten.aim(ev, dt); c.t += dt; const K = 6.5 * smooth(0, 1, ev.t) * (ev.t > ev.secs - 0.8 ? smooth(0, 0.8, ev.secs - ev.t) : 1);
      if (ev.yarn.length < ev.goal + 3 && ev.t > 0.6 + ev.yarn.length * 0.25) { const s = F.streetSpot(p.x, p.z, 12, 38); if (s && !W.heightAt(s.x, s.z) && !ev.yarn.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 7)) { const y = put(ev, yarn(ev.yarn.length)); y.position.set(s.x, gy(s.x, s.z), s.z); ev.yarn.push({ o: y, x: s.x, z: s.z, born: ev.t }); } }
      let best = null, bd = 1e9; for (const y of ev.yarn) if (!y.got) { const d = Math.hypot(y.x - p.x, y.z - p.z), k = smooth(0, 0.4, ev.t - y.born); y.o.scale.setScalar(k * (1 + Math.sin(ev.t * 4 + y.x) * 0.04)); if (d < bd) { bd = d; best = y; } } ev.x = best ? best.x : c.x; ev.z = best ? best.z : c.z;
      const a = ev.at, dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz), to = face(dx, dz), turn = r => { c.yaw += Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw)) * Math.min(1, dt * r); }; let lift = 0, crouch = 0, gait = 0, sit = 0;
      if (c.st === 'sit') { turn(5); sit = 1; if (ev.t > 1.3 && d > 4.5 && c.t > 0.25) { c.st = 'run'; c.t = 0; } }
      else if (c.st === 'run') { turn(7); c.v = near(c.v, 21, 5, dt); const s = Math.min(c.v * dt, Math.max(0, d - 6)); if (d > 0.1) { c.x += dx / d * s; c.z += dz / d * s; } gait = 1; if (d < 7.6) { c.st = 'crouch'; c.t = 0; } }
      else if (c.st === 'crouch') { turn(9); crouch = smooth(0, 0.2, c.t); if (c.t > 0.42) { c.st = 'leap'; c.t = 0; c.fx = c.x; c.fz = c.z; c.fy = c.y; const k = Math.min(1, 14 / Math.max(d, 1)); c.tx = c.x + dx * k; c.tz = c.z + dz * k; for (const y of ev.yarn) if (!y.got && Math.hypot(y.x - c.tx, y.z - c.tz) < 5) { c.tx = y.x; c.tz = y.z; } csfx('whoosh'); } }
      else if (c.st === 'leap') { const k = Math.min(1, c.t / 0.55); c.x = c.fx + (c.tx - c.fx) * k; c.z = c.fz + (c.tz - c.fz) * k; lift = Math.sin(k * Math.PI) * 4.5; if (k >= 1) { c.st = 'land'; c.t = 0; EV.wkitten.pounce(ev, c.x, c.z); } }
      else if (c.st === 'land') { crouch = 1 - smooth(0.05, 0.32, c.t); if (c.t > 0.36) { c.st = d > 4.5 ? 'run' : 'sit'; c.v = 0; c.t = 0; } }
      const y = floorAt(c.x, c.z); c.y = c.y < y ? near(c.y, y, 14, dt) : near(c.y, y, 9, dt); c.ph += dt * (4 + c.v * 0.55) * (gait || 0.3);
      o.scale.setScalar(Math.max(0.01, K)); o.position.set(c.x, c.y + lift, c.z); o.rotation.set(c.st === 'leap' ? (0.5 - c.t / 0.55) * 0.7 : 0, c.yaw, 0);
      const wig = c.st === 'crouch' ? Math.sin(c.t * 30) * 0.09 : 0; o.body.position.y = -crouch * 0.17 + Math.abs(Math.sin(c.ph)) * 0.04 * gait; o.body.rotation.set((c.st === 'crouch' ? -0.16 : 0) + sit * 0.3, wig, wig); o.body.position.x = wig * 0.4;
      o.legs.forEach((l, i) => { const fr = i < 2; l.rotation.x = c.st === 'leap' ? (fr ? 1.25 : -1.1) : Math.sin(c.ph + (fr ? 0 : 2.4) + (i % 2) * 0.6) * 0.75 * gait + (fr ? 0 : sit * 0.7); l.scale.y = 1 - crouch * 0.35 - (fr ? 0 : sit * 0.3); l.position.y = 0.415 - crouch * 0.14 - (fr ? 0 : sit * 0.13); });
      o.head.rotation.set((c.st === 'crouch' ? 0.3 : 0) - sit * 0.3 - Math.min(0.35, crouch * 0.1), Math.sin(ev.t * 1.3) * 0.12 * sit, Math.sin(ev.t * 1.9) * 0.12 * sit); o.tail.forEach((t, i) => { t.rotation.x = i ? -0.32 : 0.75 - gait * 0.2; t.rotation.z = Math.sin(ev.t * (c.st === 'crouch' ? 9 : 3) - i * 0.7) * (0.14 + i * 0.07); });
      ev.mew -= dt; if (ev.mew <= 0) { ev.mew = rnd(4, 7); synth().chirp(620, 980, 0.16, 'triangle', 0.09); setTimeout(() => { if (alive) synth().chirp(960, 520, 0.34, 'triangle', 0.08); }, 150); note(pick(['mew?', 'MRRP!', 'mew!!', '*purrrr*']), 1.1, c.x, c.y + 9.2, c.z, 1.5); }
      const l = folkNear(12, c.x, c.z, true); for (const q of l) if (Math.random() < dt * 1.5) W.holdPed(q, 1.4, 'cheer'); chatter(folkNear(34, p.x, p.z), L.kitten, 2.4, dt);
    },
    pounce(ev, x, z) {
      const p = P(), y = floorAt(x, z); shake(0.55); csfx('thump'); ringFx(x, z, 7, 0xffd9a0); W.burst(x, y + 0.5, z, '💨', 7, { spread: 6, up: 2, size: 1.3 }); W.burst(x, y + 1, z, '🐾', 4, { spread: 4, up: 5, size: 0.8 });
      for (const q of ev.yarn) if (!q.got && Math.hypot(q.x - x, q.z - z) < 5.5) { q.got = true; take(ev, q.o); W.burst(x, y + 1, z, '🧶', 9, { spread: 6, up: 8, size: 0.9, life: 1.3 }); blip(ev.n * 2 + 3); G.sfx.pick(); tip(ev, 5, pick(['POUNCE!', 'GOT IT!', 'MURDER MITTENS!']), x, y + 5, z); score(ev, 1, 'CAT PERSON!', 'the kitten would die for you'); }
      let n = 0; for (let i = 0; i < 4; i++) { const e = W.propNear(x, z, 3); if (!e) break; F.smashProp(e, 99, { x: rnd(-1, 1), z: rnd(-1, 1) }, false); n++; } if (n) tip(ev, n);
      if (G.wreck) F.ifPlaying(() => G.wreck.quake(x, y + 2, z, 7, 1.2, 1));
      for (const c of carsNear(5.5, x, z)) { const o = c.obj.position, d = Math.hypot(o.x - x, o.z - z) || 1; tossCar(c, (o.x - x) / d * 7, 10, (o.z - z) / d * 7, 5); W.say(c.obj, pick(L.kicked), 1.6); tip(ev, 3, 'BATTED!', o.x, o.y + 3, o.z); mayhem('bounce'); }
      for (const q of folkNear(5, x, z)) { const o = q.obj.position; tossPed(q, (o.x - x) * 1.2, 9, (o.z - z) * 1.2, pick(L.kicked)); }
      F.ifPlaying(() => { for (const m of F.monsters.slice()) if (!m.dead && Math.hypot(m.x - x, m.z - z) < 5) F.hitMonster(m, { dmg: 6, type: 'stomp', knock: 4, stun: 2, word: 'MEOW!', puff: '🐾' }, { x: m.x - x, z: m.z - z }); });
      if (Math.hypot(p.x - x, p.z - z) < 3 && p.y < y + 2.5) { launch(14); W.pop(p.x, p.y + 2.6, p.z, 'LICKED!', '#ff9db0', 1.4); W.burst(p.x, p.y + 1, p.z, '💦', 5, { spread: 2, up: 4 }); G.addHappy(1); }
    },
    marks(ev, out) { for (const y of ev.yarn) if (!y.got) out.push({ x: y.x, z: y.z, color: '#ff7ab8', r: 6, emoji: '🧶', ring: '#fff', edge: true }); out.push({ x: ev.c.x, z: ev.c.z, color: '#ff9f43', r: 9, emoji: '🐈', ring: '#fff', edge: true }); },
    end(ev) { unflat(ev.dot); unflat(ev.halo); unflat(ev.beam); W.burst(ev.c.x, ev.c.y + 3, ev.c.z, '🐾', 8, { spread: 5, up: 6, size: 0.9 }); },
  };

  // ---- 9. the runaway meatball
  EV.wball = {
    e: '🧆', foot: true, short: 'the meatball', label: ev => '🧆 ' + ev.n + ' / ' + ev.goal + ' rolled up',
    start(ev) {
      const p = P(), s = F.streetSpot(p.x, p.z, 13, 22); if (!s) return false; const o = put(ev, meatball()), dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1;
      ev.b = { o, x: s.x, z: s.z, vx: dx / d * 5, vz: dz / d * 5, R: 1.35, q: new THREE.Quaternion(), y: 0 }; ev.stuck = []; ev.folk = []; ev.food = []; ev.foodT = 0; ev.made = 0; ev.free = 0; W.standOn = (x, z) => { const b = ev.b, r = Math.hypot(x - b.x, z - b.z); return r < b.R * 0.8 ? b.y + Math.sqrt(b.R * b.R - r * r) - 0.04 : null; }; return true;
    },
    ride(ev) { const b = ev.b, pl = W.player; if (ev.on) return; ev.on = true; if (!ev.rode) { ev.rode = true; word('MEATBALL SURFING!', 'gold', 'steer with your feet'); } pl.pos.set(b.x, b.y + b.R, b.z); pl.vy = 0; pl.climb = null; G.sfx.boing(); },
    grow(ev, v) { const b = ev.b; b.R = Math.min(3.3, Math.cbrt(b.R ** 3 + v)); },
    stick(ev, o, x, y, z, s) {   // onto the surface where it touched, feet to the sauce
      const b = ev.b; _v.set(x - b.x, y - b.y, z - b.z); if (_v.lengthSq() < 0.01) _v.set(0, -1, 0); _v.normalize().applyQuaternion(_q.copy(b.q).invert()); const g = new THREE.Group(); g.dir = _v.clone(); g.add(o); o.scale.multiplyScalar(s); g.quaternion.setFromUnitVectors(_up, g.dir); W.scene.add(g); ev.stuck.push(g); if (ev.stuck.length > (LOW ? 14 : 30)) { const f = ev.stuck.shift(); W.removeObj(f); }
    },
    got(ev, name, x, y, z) { blip(ev.n); tip(ev, 2, name + '!', x, y + 2.5, z); mayhem('smash'); score(ev, 1, 'THAT\'S A SPICY MEATBALL!', 'nonna would be proud'); if (ev.on && ev.n % 4 === 0) { const p = P(); W.pop(p.x, p.y + 2.6, p.z, 'BIGGER!', '#ff8a3d', 1.1); } },
    tick(ev, dt) {
      const b = ev.b, p = P(), pl = W.player, vx0 = b.vx, vz0 = b.vz; ev.free -= dt;
      if (ev.on) { b.vx = near(b.vx, pl.vel.x * 1.25, 3.2, dt); b.vz = near(b.vz, pl.vel.z * 1.25, 3.2, dt); }
      else { const s = Math.hypot(b.vx, b.vz), k = s > 0.1 ? Math.max(0, near(s, ev.rode ? 1.5 : 4, 0.8, dt)) / s : 1; b.vx *= k; b.vz *= k; const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (pl.grounded && d < b.R + 0.45 && p.y < b.y + b.R * 0.6) { const f = Math.max(3.5, pl.speed * 1.15); b.vx = dx / d * f; b.vz = dz / d * f; p.x = b.x - dx / d * (b.R + 0.45); p.z = b.z - dz / d * (b.R + 0.45); } if (!ev.rode && d > 24 && s > 0.1) { b.vx = near(b.vx, -dx / d * 7, 1.5, dt); b.vz = near(b.vz, -dz / d * 7, 1.5, dt); } }
      const x0 = b.x, z0 = b.z; b.x += b.vx * dt; b.z += b.vz * dt; const mx = b.x, mz = b.z;
      if (W.collide(b, b.R * 0.85)) { const nx = b.x - mx, nz = b.z - mz, l = Math.hypot(nx, nz); if (l > 1e-4) { const vn = (b.vx * nx + b.vz * nz) / l; if (vn < 0) { b.vx -= nx / l * vn * 1.6; b.vz -= nz / l * vn * 1.6; if (vn < -4) { csfx('thump'); shake(0.2); W.burst(b.x, b.y, b.z, '🍅', 4, { spread: 3, up: 3, size: 0.5 }); } } } if (Math.hypot(b.x - x0, b.z - z0) > 3) { b.x = x0; b.z = z0; b.vx = -vx0; b.vz = -vz0; } }
      const dx = b.x - x0, dz = b.z - z0, d = Math.hypot(dx, dz); if (d > 1e-4) b.q.premultiply(_q.setFromAxisAngle(_v.set(dz / d, 0, -dx / d), d / b.R)); b.y = near(b.y || gy(b.x, b.z) + b.R, gy(b.x, b.z) + b.R * 0.97, 16, dt); b.o.position.set(b.x, b.y, b.z); b.o.quaternion.copy(b.q); b.o.scale.setScalar(b.R * smooth(-0.1, 0.5, ev.t));
      ev.x = b.x; ev.z = b.z;
      ev.foodT -= dt; if (ev.foodT <= 0) {   // dinner is served: food on the road ahead of the ball
        ev.foodT = 0.2; const i = ev.food.length < (LOW ? 8 : 12) ? ev.food.length : ev.food.findIndex(f => f.got || Math.hypot(f.x - b.x, f.z - b.z) > 60), s = i >= 0 && F.streetSpot(b.x, b.z, 9, 42);
        if (s && !W.heightAt(s.x, s.z) && !ev.food.some(f => !f.got && Math.hypot(f.x - s.x, f.z - s.z) < 5)) { if (ev.food[i] && !ev.food[i].got) take(ev, ev.food[i].o); const n = ev.made++ % 3, o = put(ev, n === 0 ? donut(ev.made) : n === 1 ? loaf() : yarn(ev.made)), k = n === 0 ? 0.55 : n === 1 ? 1.3 : 0.5; o.scale.setScalar(k); o.position.set(s.x, gy(s.x, s.z) + (n === 1 ? 0.35 : 0.1), s.z); o.rotation.y = rnd(0, 6.28); ev.food[i] = { o, k, n, x: s.x, z: s.z }; }
      }
      for (const f of ev.food) if (!f.got && Math.hypot(f.x - b.x, f.z - b.z) < b.R + 0.7) { f.got = true; ev.mine.splice(ev.mine.indexOf(f.o), 1); W.scene.remove(f.o); const y = f.o.position.y; f.o.position.set(0, 0, 0); EV.wball.stick(ev, f.o, f.x, y, f.z, 1); EV.wball.grow(ev, 0.9); EV.wball.got(ev, ['DONUT', 'BAGUETTE', 'YARN?!'][f.n], f.x, y, f.z); }
      for (let i = 0; i < 2; i++) { const e = W.propNear(b.x, b.z, b.R + 0.35); if (!e || e.k === 'tree') { if (e && b.R > 2 && Math.hypot(b.vx, b.vz) > 5 && F.smashProp(e, 99, { x: b.vx, z: b.vz }, false) === 'smashed') { EV.wball.grow(ev, 1.2); EV.wball.got(ev, 'A TREE', e.x, b.y, e.z); } break; } const y = gy(e.x, e.z); if (F.smashProp(e, 99, { x: b.vx, z: b.vz }, false) !== 'smashed') break; const o = W.streetMesh(e.k) || W.decorMesh(e.k); if (o) EV.wball.stick(ev, o, e.x, y + 0.2, e.z, e.k === 'lamp' ? 0.6 : 0.85); EV.wball.grow(ev, 1.1); EV.wball.got(ev, pick(['YOINK', 'STUCK', 'MINE NOW', 'TASTY']), e.x, y, e.z); }
      if (Math.hypot(b.vx, b.vz) > 2.5) for (const q of folkNear(b.R + 0.6, b.x, b.z)) { if (ev.folk.length >= 6) { tossPed(q, b.vx, 7, b.vz, pick(L.kicked)); continue; } grab(q); const o = q.obj.position; _v.set(o.x - b.x, o.y + 0.3 - b.y, o.z - b.z).normalize().applyQuaternion(_q.copy(b.q).invert()); ev.folk.push({ q, dir: _v.clone() }); W.say(q.obj, pick(L.stuck), 2); EV.wball.grow(ev, 0.8); EV.wball.got(ev, 'PASSENGER', o.x, o.y, o.z); }
      for (const c of carsNear(b.R + 3, b.x, b.z)) { const o = c.obj.position, ddx = o.x - b.x, ddz = o.z - b.z, dd = Math.hypot(ddx, ddz) || 1; if (dd < b.R + 1.5 && (!cars.has(c) || cars.get(c).down)) { tossCar(c, ddx / dd * 6, 8, ddz / dd * 6, 4); W.say(c.obj, pick(L.kicked), 1.6); EV.wball.got(ev, 'BONK', o.x, o.y, o.z); G.sfx.bonk(); shake(0.3); } }
      F.ifPlaying(() => { for (const m of F.monsters.slice()) if (!m.dead && Math.hypot(m.x - b.x, m.z - b.z) < b.R + m.r) F.hitMonster(m, { dmg: 3, type: 'stomp', knock: 6, stun: 1.5, word: 'SPLAT!', puff: '🍅' }, { x: b.vx, z: b.vz }); });
      if (ev.on) {
        p.x = b.x; p.z = b.z; pl.climb = null; pl.noGrab = 0.3;   // no grabbing walls from up there: the ball would hang with you
        if (Math.hypot(b.x - (ev.sx || 0), b.z - (ev.sz || 0)) > 2 || !(W.input.f || W.input.b || W.input.l || W.input.r || W.input.jx || W.input.jy)) { ev.sx = b.x; ev.sz = b.z; ev.wedge = 0; }
        else if ((ev.wedge = (ev.wedge || 0) + dt) > 2.5) { const q = F.streetSpot(b.x, b.z, 4, 22); ev.wedge = 0; if (q) { b.x = p.x = q.x; b.z = p.z = q.z; b.vx = b.vz = 0; b.y = gy(q.x, q.z) + b.R + 2; W.burst(q.x, b.y, q.z, '🍅', 6, { spread: 5, up: 4, size: 0.6 }); csfx('pop'); } }
      } ev.trail = (ev.trail || 0) + d; if (ev.trail > 1.6) { ev.trail = 0; W.burst(b.x, gy(b.x, b.z) + 0.2, b.z, pick(['🍅', '🌿', '💨']), 1, { spread: 1.4, up: 2, size: 0.45 }); if (ev.on) synth().chirp(90, 60, 0.1, 'sine', 0.06); }
      chatter(folkNear(26, b.x, b.z), L.ball, 2, dt);
    },
    after(ev, dt) {
      const b = ev.b, pl = W.player, p = pl.pos;
      if (ev.on && !pl.grounded && pl.vy > 2) { ev.on = false; ev.free = 0.3; } else if (!ev.on && ev.free <= 0 && pl.vy <= 0 && Math.hypot(p.x - b.x, p.z - b.z) < b.R * 0.85 && p.y > b.y + b.R * 0.45 && p.y < b.y + b.R + 0.4) EV.wball.ride(ev);
      for (const g of ev.stuck) { g.position.copy(g.dir).multiplyScalar(b.R * 0.93).applyQuaternion(b.q).add(b.o.position); g.quaternion.copy(b.q).multiply(_q2.setFromUnitVectors(_up, g.dir)); }
      for (const f of ev.folk) { const o = f.q.obj; o.position.copy(f.dir).multiplyScalar(b.R * 0.96).applyQuaternion(b.q).add(b.o.position); o.quaternion.copy(b.q).multiply(_q2.setFromUnitVectors(_up, f.dir)); W.animate(f.q.fig, 0, dt, 'air'); }
    },
    prompt(ev, p) { const b = ev.b; return !ev.on && onFoot() && Math.hypot(b.x - p.x, b.z - p.z) < b.R + 2 ? { t: '🧆 Hop on the meatball', fn: () => { if (M.ev === ev) EV.wball.ride(ev); } } : null; },
    end(ev) {
      const b = ev.b; W.standOn = null; W.burst(b.x, b.y, b.z, '🍝', 12, { spread: 8, up: 9, size: 0.9, life: 1.3 }); W.burst(b.x, b.y, b.z, '🍅', 8, { spread: 6, up: 7, size: 0.7 }); csfx('splash'); csfx('pop');
      for (const g of ev.stuck) W.removeObj(g); for (const f of ev.folk) { f.q.obj.rotation.set(0, 0, 0); folk.set(f.q, { vx: f.dir.x * 6, vy: 8, vz: f.dir.z * 6, w: 7, a: 0, t: 0, y: Math.max(f.q.obj.position.y, gy(b.x, b.z) + 0.5) }); }
      if (ev.on) launch(9); for (let i = 0; i < Math.min(8, ev.n); i++) api.spawnPickup('coin', b.x + rnd(-3, 3), b.z + rnd(-3, 3));
    },
  };

  // ---- 10. the conga line
  const CB = 0.27;   // half a beat
  EV.wconga = {
    e: '💃', foot: true, short: 'the conga line', label: ev => '💃 ' + ev.n + ' in the line · best ' + ev.goal + '+',
    can() { const p = P(); return folkNear(60, p.x, p.z).length >= 4; },
    start(ev) { const p = P(); if (!EV.wconga.can()) return false; ev.line = []; ev.trail = [{ x: p.x, y: p.y, z: p.z }]; ev.half = -1; ev.safe = 0; ev.look = 0; ev.kick = 0; return true; },
    join(ev, q) { grab(q); ev.line.push({ q, x: q.obj.position.x, z: q.obj.position.z, y: q.obj.position.y, in: 0 }); W.say(q.obj, pick(L.conga), 1.8); W.burst(q.obj.position.x, q.obj.position.y + 1.6, q.obj.position.z, '🎉', 3, { spread: 2, up: 4, size: 0.5 }); G.sfx.pick(); tip(ev, 3, ev.line.length + '!'); mayhem('hit'); score(ev, 1, 'CONGA CAPTAIN!', 'the whole block is behind you'); },
    tangle(ev, i) {
      ev.safe = 2.5; const lost = ev.line.splice(i); const p = P(); for (const m of lost) tossPed2(m.q); ev.n = Math.min(ev.n, ev.line.length); W.pop(p.x, p.y + 2.6, p.z, 'TANGLED!', '#ff5c5c', 1.3); word('PEOPLE PILE-UP!', 'red', lost.length + ' fell over'); G.sfx.bonk(); shake(0.3);
      function tossPed2(q) { folk.set(q, { vx: rnd(-4, 4), vy: rnd(6, 9), vz: rnd(-4, 4), w: 7, a: 0, t: 0, y: q.obj.position.y }); }
    },
    tick(ev, dt) {
      const p = P(), h = Math.floor(ev.t / CB), max = LOW ? 10 : 18; ev.safe -= dt; ev.look -= dt;
      if (h !== ev.half) { ev.half = h; const k = h % 8, s = synth(); if (k === 0 || k === 2 || k === 4) s.chirp(170, 80, 0.14, 'sine', 0.18); if (k % 2) s.noise(0.04, 0.06, 6500, 1.2); if (k === 5 || k === 6) { s.chirp(300, 210, 0.13, 'sine', 0.16); s.noise(0.1, 0.12, 1700, 0.8); } const n = [392, 0, 440, 0, 494, 0, 587, 0][k]; if (n) s.chirp(n, n, 0.18, 'square', 0.025); if (k === 6) { ev.kick = 0.3; if (ev.line.length) { ev.tips += ev.line.length * 0.25; ev.leg = !ev.leg; } } }
      ev.kick -= dt; const last = ev.trail[0]; if (Math.hypot(p.x - last.x, p.z - last.z) > 0.22 || Math.abs(p.y - last.y) > 0.3) { ev.trail.unshift({ x: p.x, y: p.y, z: p.z }); if (ev.trail.length > 160) ev.trail.pop(); }
      if (ev.line.length < max) { const l = folkNear(24, p.x, p.z); for (const q of l) { const d = dist(q, p.x, p.z); if (d < 2.2 || (d < 13 && ev.t - (ev.lure || 1) > 1.8 && W.player.speed > 2)) { ev.lure = ev.t; EV.wconga.join(ev, q); break; } }   // brushed past, or the music got them
        if (ev.look <= 0) { ev.look = 0.6; for (const q of l.slice(0, 5)) W.holdPed(q, 0.8, 'wave'); } const b = l[0]; ev.x = b ? b.obj.position.x : null; ev.z = b ? b.obj.position.z : null; if (l.length) chatter(l, L.conga, 2.6, dt); }
    },
    after(ev, dt) {
      const p = P(), tr = ev.trail; let j = 0, run = 0, need = 0;
      for (let i = 0; i < ev.line.length; i++) {
        const m = ev.line[i], q = m.q; if (!q.obj.parent) { ev.line.splice(i--, 1); q.ctl = q.keep = false; continue; } need += i ? 1.05 : 1.2;
        while (j < tr.length - 1 && run < need) { run += Math.hypot(tr[j + 1].x - tr[j].x, tr[j + 1].z - tr[j].z); j++; }
        const s = tr[j], a = tr[Math.max(0, j - 2)], dx = s.x - m.x, dz = s.z - m.z, d = Math.hypot(dx, dz), v = m.in > 0.5 ? 18 : 9, k = Math.min(d, v * dt); if (d > 0.01) { m.x += dx / d * k; m.z += dz / d * k; } if (d < 0.6) m.in += dt; const sp = dt > 0 ? k / dt : 0; m.y = m.in > 0.5 ? near(m.y, s.y, 20, dt) : gy(m.x, m.z);
        const kk = ev.kick > 0 ? Math.sin((0.3 - ev.kick) / 0.3 * Math.PI) : 0; q.obj.position.set(m.x, m.y + kk * 0.12, m.z); const yaw = m.in > 0.2 ? face(a.x - m.x + 1e-5, a.z - m.z) : face(dx, dz); q.obj.rotation.set(0, q.obj.rotation.y + Math.atan2(Math.sin(yaw - q.obj.rotation.y), Math.cos(yaw - q.obj.rotation.y)) * Math.min(1, dt * 12), Math.sin(ev.t / CB * 0.785) * 0.12);
        W.animate(q.fig, sp, dt); const u = q.fig.userData; if (u.armL && m.in > 0.3) { u.armL.rotation.set(1.45, 0, 0.12); u.armR.rotation.set(1.45, 0, -0.12); if (u.elbowL) { u.elbowL.rotation.set(0.15, 0, 0); u.elbowR.rotation.set(0.15, 0, 0); } if (kk > 0.05) { const lg = ev.leg ? u.legL : u.legR; lg.rotation.z += (ev.leg ? -1 : 1) * kk * 0.9; } }
        if (i > 5 && m.in > 1.2 && ev.safe <= 0 && W.player.speed > 2 && Math.hypot(m.x - p.x, m.z - p.z) < 0.62 && Math.abs(m.y - p.y) < 1) { EV.wconga.tangle(ev, i); break; }
      }
    },
    end(ev) { for (const m of ev.line) { W.say(m.q.obj, pick(['Same time tomorrow?', 'My feet!', 'ENCORE!', 'I missed my bus. Worth it.']), 2); letGo(m.q); } if (ev.line.length) U.feed('💃', ev.line.length + (ev.line.length === 1 ? ' person' : ' people') + ' danced behind you'); ev.line.length = 0; },
  };

  // ------------------------------------------------------------------ fourteen more: cft-weird.js
  const PLUG = window.CFTWeird ? { G, api, W, F, THREE, L, LOW, pick, rnd, clamp, smooth, near, P, gy, csfx, synth, blip, word, mayhem, shake, face, shape, put, take, limb, torus, S, CYL, CONE, RING, DISC, flat, unflat, ringFx, note, sheet, FRAG, VERT, VS, FS,
    keep, cars, tossPed, folkNear, carsNear, hop, chatter, launch, tip, score, hand, sleeve, on: ev => alive && M.ev === ev } : null;
  if (PLUG) Object.assign(EV, window.CFTWeird(PLUG));

  // ------------------------------------------------------------------ what cft-fun.js and cft-game.js call
  const clear = ev => { for (const f of ev.bin) f(); ev.bin.length = 0; for (const o of ev.mine) W.removeObj(o); ev.mine.length = 0; };
  M.fits = id => { const E = EV[id]; return !!E && !(G.build && (G.build.on() || G.build.raiding())) && (!E.foot || onFoot()) && !W.player.climb && (!E.can || E.can()); };
  M.startEvent = function (id, ev) {
    const E = EV[id]; if (!E || M.ev || !M.fits(id)) return false;
    Object.assign(ev, { secs: T.secs[id], goal: T.goal[id], e: E.e, short: E.short, n: 0, tips: 0, mine: [], bin: [], won: false }); if (shrink) { shrink = 0; size(1); }
    let ok = false; try { ok = E.start(ev); } finally { if (!ok) { clear(ev); W.standOn = null; } } if (!ok) return false;
    M.ev = ev; ev.px0 = P().x; ev.pz0 = P().z; ev.hudT = 0; sayT = 1.5; api.bump('wacky'); return true;
  };
  M.updateEvent = function (ev, dt) {   // true = over
    const E = EV[ev.id], p = P(); if (M.ev !== ev) return true;
    const far = Math.hypot(p.x - ev.px0, p.z - ev.pz0) > 60; ev.px0 = p.x; ev.pz0 = p.z;   // a metro ride, a mission that moves you
    if (F.dying || far || W.cine || (E.foot && !onFoot())) return true;
    if (E.tick(ev, dt)) return true;
    ev.hudT -= dt; if (ev.hudT <= 0 && !G.rt.race && !G.rt.chase && !F.chasers.length) { ev.hudT = 0.2; U.timer(E.label(ev), Math.max(0, ev.secs - ev.t)); ev.hud = true; }
    return false;
  };
  M.endEvent = function (ev) {
    if (M.ev !== ev) return; M.ev = null; EV[ev.id].end(ev); clear(ev); ev.x = null;
    if (ev.hud && !G.rt.race && !G.rt.chase && !F.chasers.length) U.timer(null);
    const cash = Math.round(Math.min(T.cap, ev.tips) * lvl()); if (cash > 0) G.addMoney(cash, 'from ' + ev.short); G.addXp(T.xp); if (cash > 0) G.sfx.coin(); G.dirty();
  };
  // looking straight at the Don: paying him comes before a shop door or a parked car (cft-game.js findInteraction)
  M.faced = p => { const ev = M.ev, b = ev && ev.id === 'wmafia' && ev.birds[0], f = W.player.face; if (!b) return null; const x = b.x - p.x, z = b.z - p.z; return (-Math.sin(f) * x - Math.cos(f) * z) / (Math.hypot(x, z) || 1) > 0.6 ? M.interaction(p) : null; };
  M.interaction = p => { const ev = M.ev, E = ev && EV[ev.id]; return E && E.prompt ? E.prompt(ev, p) : null; };
  M.markers = out => { const ev = M.ev, E = ev && EV[ev.id]; if (E && E.marks) E.marks(ev, out); };
  M.speedMul = () => (W.bigK > 1 ? 1 + (W.bigK - 1) * 0.2 : 1);

  M.tick = function (dt, stop) {
    if (!alive) return; paused = !!stop;
    for (const [q, y] of hops) q.obj.position.y -= y; hops.clear();   // people get this frame's hop on top of where they stand
    if (paused) return;
    if (shrink) { shrink = near(shrink, 0.6, 5, dt); if (shrink <= 1.02) shrink = 0; size(shrink || 1); }
    for (let i = M.fx.length - 1; i >= 0; i--) {
      const f = M.fx[i]; f.t += dt; const k = f.t / (f.life || 0.55);
      if (k >= 1) { M.fx.splice(i, 1); W.scene.remove(f.o); f.o.material.dispose(); } else if (f.note) { f.o.position.y += dt * 0.35; f.o.material.opacity = Math.min(1, k * 8, (1 - k) * 5); } else { f.o.scale.setScalar(0.5 + f.r * (1 - (1 - k) * (1 - k))); f.o.material.opacity = 0.9 * (1 - k); }
    }
  };
  W.afterLife = function (dt) {
    if (!alive) return; const d = paused ? 0 : Math.min(dt, 0.05);
    for (const [q, y] of hops) { if (q.obj.parent && !q.ctl) q.obj.position.y += y; else hops.delete(q); }
    const ev = M.ev; if (ev && EV[ev.id].after && !paused) EV[ev.id].after(ev, d);
    if (cars.size) carsAfter(d);
    if (folk.size || homing.length) folkAfter(d);
  };
  const attack0 = F.attack;
  F.attack = function (yaw) { const r = attack0(yaw), ev = M.ev; if (r !== false && ev && EV[ev.id].hit) EV[ev.id].hit(ev); return r; };

  // one of everything see-through or odd, for the shader warm-up behind the loading screen (the solid things use the city's material)
  M.sample = function () {
    const g = new THREE.Group(), p = P(); for (const k of Object.keys(FRAG)) { const s = sheet(k, 4, 2, 0.2); s.follow(p.x, p.z); s.material.uniforms.k.value = 1; g.add(s); }
    const im = new THREE.InstancedMesh(DOME, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.6, roughness: 0.08, emissive: 0x4f9fd8, depthWrite: false }), 1); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.setMatrixAt(0, _m.makeTranslation(p.x, p.y + 0.5, p.z)); im.frustumCulled = false; const r = flat(RING, 0xffffff, 0.5); r.position.set(p.x, p.y + 0.3, p.z); g.add(im, r); if (PLUG) PLUG.sample(g, p.x, p.y, p.z); return g;
  };
  M.test = { EV, cars, folk, homing, hops, busy: () => cars.size + folk.size + homing.length + hops.size + M.fx.length + (shrink ? 1 : 0), models: { ...(PLUG ? PLUG.models : {}), hand, sleeve, kitten, pigeon, meatball, carLeg, donut, yarn, loaf } };
  M.destroy = function () { if (M.ev) { const ev = M.ev; EV[ev.id].end(ev); clear(ev); M.ev = null; } alive = false; W.afterLife = W.standOn = null; W.bigK = 0; F.attack = attack0; for (const f of M.fx) f.o.material.dispose(); for (const k in GEOS) GEOS[k].dispose(); for (const g of [DOME, RING, DISC]) g.dispose(); };
  return M;
}

window.CFTWacky = { attach };
})();
