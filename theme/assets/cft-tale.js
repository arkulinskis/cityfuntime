/* City Fun Time: The Runaway Book (2026-12-28, the user's "Big idea": public domain characters round the city, each with a few
   missions, a look over the picture while you help them, and one secret battle at the end in which they all fight beside you).
   The words, people, missions, looks and numbers: cft-tale-data.js (D.TALE). Rights: docs/dev/storybook-rights.md.
     const T = CFTTale.attach(G, api)   by cft-game.js after G.story (G.tale = T). api: {bump, setBusy}
   1 The figures: eight puppets and the Blank Page, built here (nobody else's drawing), userData.kind 'tale'. G.story.castObj makes
     them, W.animate and W.mouth move them, so every scene, spot and chase of the game can use them like anybody else.
   2 Two story steps of their own: S.ACTS.giants (Don Quixote's fans) and S.ACTS.hut (Baba Yaga's house on the run).
   3 The look: W.post.tale, a second CFTLooks drawn over whatever style you chose yourself, at half strength, only while a tale is the
     mission you follow. Your own style is never touched.
   4 The war: S.ACTS.war, three waves of ink figments, everybody you helped beside you, each with a move of their own (MOVE).
     A friend's blow never shakes the picture (rule: no jolt unless you hit something or something hits you).
   T.tick(dt, paused) · T.onMission(m) · T.sample() · T.destroy() · T.test */
(function () {
'use strict';
function attach(G, api) {
  const W = G.W, THREE = W.THREE, D = G.D, U = G.ui, F = G.fun, S = G.story, B = D.TALE, TU = B.TUNE;
  const save = () => G.save, P = () => W.player.pos, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const T = { figs: new Set() };
  const LOW = !W.renderer.shadowMap.enabled; G.playerOnFoot = () => W.ride().mode !== 'drive' && !F.dying;
  let alive = true, frame = 0, slowT = 0;
  const testing = () => !!(window.CFT_TEST && window.CFT_TEST.norender);

  // ------------------------------------------------------------------ building blocks (every geometry is made once)
  const keep = W.keepGeo, BALL = new THREE.SphereGeometry(0.5, 20, 14), LOWB = new THREE.SphereGeometry(0.5, 10, 8), geos = {};
  let MAT = null;
  const ball = (m, c, x, y, z, sx, sy, sz, rx, ry, rz) => m.add(sx > 0.09 ? BALL : LOWB, c, x, y, z, rx, ry, rz, sx, sy == null ? sx : sy, sz == null ? sx : sz);
  const lathe = (m, c, pts, x, y, z, sx, sz, rx, rz, from, len) => m.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), 26, from || 0, len || Math.PI * 2), c, x, y, z, rx || 0, 0, rz || 0, sx || 1, 1, sz || 1);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  function limb(m, c, a, b, r0, r1, bare) {   // a rounded rod from a to b
    _a.set(...a); _b.set(...b); const L = _a.distanceTo(_b); _q.setFromUnitVectors(UP, _b.clone().sub(_a).normalize()); _e.setFromQuaternion(_q);
    m.add(new THREE.CylinderGeometry(r1, r0, L, 14, 1, false), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, _e.x, _e.y, _e.z);
    if (!bare) { ball(m, c, a[0], a[1], a[2], r0 * 2); ball(m, c, b[0], b[1], b[2], r1 * 2); }
  }
  const ring = (m, c, r, t, x, y, z, rx, ry, rz, sx, sy) => m.add(new THREE.TorusGeometry(r, t, 8, 26), c, x, y, z, rx, ry, rz, sx, sy);
  const eye = (m, x, y, z, r, iris, look) => { ball(m, 0xfffdf6, x, y, z, r * 2, r * 2.3, r * 1.1); ball(m, iris, x + (look || 0) * r, y - r * 0.05, z - r * 0.42, r * 1.25, r * 1.4, r * 0.5); ball(m, 0x14101c, x + (look || 0) * r, y - r * 0.05, z - r * 0.55, r * 0.75, r * 0.9, r * 0.4); ball(m, 0xffffff, x + (look || 0) * r + r * 0.22, y + r * 0.3, z - r * 0.74, r * 0.28); };
  const smile = (m, c, y, z, r, a, t) => m.add(new THREE.TorusGeometry(r, t || 0.007, 6, 18, a), c, 0, y + r, z, 0, 0, -Math.PI / 2 - a / 2);   // a line that turns up at the ends
  const brow = (m, c, x, y, z, w, tilt) => m.add(BALL, c, x, y, z, 0, 0, tilt, w, w * 0.26, w * 0.3);
  function shape(name, fn) {
    if (!geos[name]) { const m = new W.Merge(); fn(m); const o = m.mesh(); geos[name] = keep(o.geometry); MAT = o.material; }
    const o = new THREE.Mesh(geos[name], MAT); o.castShadow = !LOW; return W.usePiece(o, 's_tl_' + name);   // the sculpted one once its pack is here (tools/models_vil3.py, _vil4.py)
  }

  // ------------------------------------------------------------------ the figures
  // h hips, n neck (over the hips), s shoulders [x, y] over the hips, l how far apart the legs, k size, mouth [y, z, width], lid [x, y, z, r, colour],
  // b body, hd head, a(m, side) arm, g(m, side) leg, x(u) anything that moves on its own. Everybody faces -z.
  // With joints: el = the elbow, so far under the shoulder, fo(m, side) = forearm and hand; kn = the knee, sh(m) = shin and foot; lip = colour of an own mouth.
  // With joints (tools/models_vil3.py): e the elbow's height under the shoulder and fa(m, side) the forearm, kn / sh knee and shin, m2 the mouth
  // [y, z, width] on the sculpted face, w what swings: [on 'head' | 'body', x, y, z, how much, [furthest back, forward, to a side], shape].
  const SKIN = 0xf3c9a5;
  const FIG = {
    alice: { e: -0.19, kn: -0.25, m2: [0.095, -0.141, 0.078], h: 0.62, n: 0.56, s: [0.17, 0.47], l: 0.08, k: 0.9, mouth: [0.1, -0.205, 0.06], lid: [0.088, 0.215, -0.165, 0.052, SKIN],
      b(m) {
        lathe(m, 0xdca92a, [[0.0, 0.6], [0.09, 0.59], [0.155, 0.5], [0.15, 0.36], [0.125, 0.22], [0.2, 0.1], [0.34, -0.08], [0.41, -0.2], [0.4, -0.235], [0.3, -0.2], [0, -0.16]].reverse(), 0, 0, 0, 1, 0.9);
        lathe(m, 0xece6da, [[0.415, -0.17], [0.352, -0.06], [0.212, 0.11], [0.137, 0.22], [0.16, 0.36], [0.165, 0.48]], 0, 0, -0.006, 1.02, 0.95, 0, 0, Math.PI * 0.68, Math.PI * 0.64);   // the pinafore, in front only
        ring(m, 0x2f7fb8, 0.128, 0.026, 0, 0.225, 0, 1.57); for (const s of [-1, 1]) { ball(m, 0x2f7fb8, s * 0.1, 0.27, 0.15, 0.19, 0.12, 0.06, 0, 0, s * 0.5); limb(m, 0x2f7fb8, [s * 0.02, 0.24, 0.15], [s * 0.09, 0.03, 0.27], 0.025, 0.035); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; ball(m, 0xece6da, Math.cos(a) * 0.4, -0.22, Math.sin(a) * 0.36, 0.14, 0.05, 0.12, 0, -a, 0); }
        ring(m, 0xece6da, 0.08, 0.022, 0, 0.56, 0, 1.57); ball(m, 0xf2b632, 0, 0.44, -0.165, 0.05, 0.07, 0.02);
      },
      hd(m) {
        limb(m, SKIN, [0, -0.02, 0], [0, 0.08, 0], 0.045, 0.045); ball(m, SKIN, 0, 0.2, 0, 0.4, 0.42, 0.38); ball(m, 0xf2a58e, 0.12, 0.13, -0.135, 0.09, 0.06, 0.04); ball(m, 0xf2a58e, -0.12, 0.13, -0.135, 0.09, 0.06, 0.04);
        ball(m, 0xf0b795, 0, 0.165, -0.195, 0.045, 0.04, 0.05); smile(m, 0xb5494a, 0.093, -0.178, 0.05, 1.7); for (const s of [-1, 1]) { eye(m, s * 0.088, 0.215, -0.16, 0.043, 0x3f8f6a); brow(m, 0xb98a34, s * 0.09, 0.3, -0.165, 0.09, s * -0.15); }
        const H = 0xe9bd52, H2 = 0xd7a63c;   // fair hair, falling to the waist
        ball(m, H, 0, 0.27, 0.035, 0.46, 0.38, 0.44); 
        for (let i = 0; i < 6; i++) ball(m, i % 2 ? H : H2, -0.14 + i * 0.056, 0.355 - Math.abs(i - 2.5) * 0.014, -0.115, 0.1, 0.075, 0.09);
        ring(m, 0x2f7fb8, 0.215, 0.018, 0, 0.29, 0.02, 0, 0, 0, 1, 0.9); for (const s of [-1, 1]) ball(m, 0x2f7fb8, s * 0.07, 0.5, 0.02, 0.14, 0.08, 0.05, 0, 0, s * 0.45); ball(m, 0x2f7fb8, 0, 0.485, 0.02, 0.05);
      },
      a(m) { ball(m, 0xdca92a, 0, 0, 0, 0.17, 0.15, 0.17); ring(m, 0xece6da, 0.055, 0.016, 0, -0.07, 0, 1.57); limb(m, SKIN, [0, -0.05, 0], [0, -0.19, 0], 0.036, 0.034); },
      fa(m) { limb(m, SKIN, [0, 0, 0], [0, -0.17, 0], 0.034, 0.028); ball(m, SKIN, 0, -0.21, 0, 0.075, 0.09, 0.06); },
      g(m) { for (let i = 0; i < 3; i++) limb(m, i % 2 ? 0x2f7fb8 : 0xece6da, [0, -0.05 - i * 0.07, 0], [0, -0.12 - i * 0.07, 0], 0.05 - i * 0.002, 0.048 - i * 0.002, true); },
      sh(m) { for (let i = 0; i < 4; i++) limb(m, i % 2 ? 0xece6da : 0x2f7fb8, [0, -i * 0.07, 0], [0, -0.07 - i * 0.07, 0], 0.044 - i * 0.002, 0.042 - i * 0.002, true); m.add(BALL, 0x2a2430, 0, -0.32, -0.04, 0, 0, 0, 0.11, 0.1, 0.22); ring(m, 0x2a2430, 0.045, 0.012, 0, -0.27, -0.01, 1.4); },
      w: [['head', 0, 0.26, 0.06, 1, [-0.5, 0.04, 0.3], m => { for (let i = 0; i < 9; i++) { const a = -1.25 + i * 0.3125; limb(m, i % 2 ? 0xe9bd52 : 0xd7a63c, [Math.sin(a) * 0.17, -0.06, Math.cos(a) * 0.12], [Math.sin(a) * 0.23, -0.46 + Math.abs(a) * 0.08, -0.01 + Math.cos(a) * 0.15], 0.075, 0.035); } }]] },

    toad: { e: -0.2, m2: [0.1, -0.268, 0.34], h: 0.5, n: 0.6, s: [0.27, 0.46], l: 0.13, k: 0.92, mouth: [0.1, -0.29, 0.26], lid: [0.15, 0.36, -0.12, 0.1, 0x6fa04a],
      b(m) {   // a driving coat over a very fine figure
        lathe(m, 0xc99a4a, [[0, -0.22], [0.33, -0.24], [0.36, -0.1], [0.37, 0.12], [0.33, 0.34], [0.24, 0.5], [0.12, 0.58], [0, 0.6]], 0, 0, 0, 1, 0.92);
        ball(m, 0xe9d9a0, 0, 0.17, -0.19, 0.44, 0.66, 0.36); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) ball(m, 0x7a3f22, s * 0.085, 0.36 - i * 0.12, -0.352 + Math.abs(i - 1.6) * 0.03, 0.045, 0.045, 0.03);
        for (const s of [-1, 1]) { m.add(BALL, 0xa87b34, s * 0.14, 0.42, -0.23, 0.4, 0, s * 0.5, 0.12, 0.3, 0.05); m.box(0.13, 0.025, 0.04, 0x9b6f2c, s * 0.24, 0.05, -0.27, 0, s * -0.6, 0); }
        ring(m, 0xc8322c, 0.17, 0.055, 0, 0.55, 0, 1.57);
      },
      hd(m) {
        const K = 0x6fa04a, K2 = 0x86b85a; ball(m, K, 0, 0.17, 0, 0.66, 0.4, 0.56); ball(m, 0xdfe0a4, 0, 0.075, -0.05, 0.6, 0.24, 0.5); ball(m, K2, 0, 0.23, -0.06, 0.52, 0.28, 0.46);
        for (let i = 0; i < 22; i++) { const q = k => { const a = -1.15 + k * 0.1045; return [Math.sin(a) * 0.318, 0.115 + a * a * 0.05, -0.02 - Math.cos(a) * 0.268]; }; limb(m, 0x35521c, q(i), q(i + 1), 0.011, 0.011, true); }   // the widest smile in the county
        for (const s of [-1, 1]) { ball(m, K, s * 0.15, 0.34, -0.08, 0.23, 0.23, 0.22); eye(m, s * 0.155, 0.365, -0.145, 0.078, 0xf0b429); ball(m, 0x3f5a26, s * 0.045, 0.235, -0.272, 0.025, 0.018, 0.02); ball(m, 0x587f38, s * 0.24, 0.2, 0.08, 0.06, 0.05, 0.06); ball(m, 0x587f38, s * 0.19, 0.26, 0.15, 0.05, 0.04, 0.05); }
        lathe(m, 0x8a5a2c, [[0.29, 0], [0.3, 0.05], [0.24, 0.14], [0.12, 0.19], [0, 0.2]], 0, 0.36, 0.1, 1, 0.9, 0.35); m.add(BALL, 0x6e4520, 0, 0.42, -0.13, 0.25, 0, 0, 0.36, 0.03, 0.2);   // a cap, goggles pushed up on it
        for (const s of [-1, 1]) { ring(m, 0xd9b25a, 0.075, 0.018, s * 0.09, 0.51, -0.1, -0.5); m.add(BALL, 0x9fd6e8, s * 0.09, 0.51, -0.1, -0.5, 0, 0, 0.14, 0.14, 0.03); }
      },
      a(m) { limb(m, 0xc99a4a, [0, 0, 0], [0, -0.2, 0], 0.085, 0.074); },
      fa(m) { limb(m, 0xc99a4a, [0, 0, 0], [0, -0.06, 0], 0.074, 0.07); ring(m, 0x9b6f2c, 0.07, 0.022, 0, -0.07, 0, 1.57); limb(m, 0x6b4a2a, [0, -0.08, 0], [0, -0.14, 0], 0.06, 0.055); ball(m, 0x6b4a2a, 0, -0.18, 0, 0.11, 0.13, 0.13); for (const i of [-1, 0, 1]) limb(m, 0x6b4a2a, [0, -0.21, i * 0.035], [0.01, -0.28, i * 0.06], 0.022, 0.026); },
      w: [['body', 0.06, 0.54, 0.16, 1.5, [-0.9, 0.05, 0.5], m => { limb(m, 0xc8322c, [0.02, 0, 0], [0.14, -0.3, 0.14], 0.05, 0.07); limb(m, 0xe04a3e, [-0.02, 0, 0], [-0.04, -0.26, 0.12], 0.05, 0.065); }]],
      g(m) { limb(m, 0x5a4632, [0, 0, 0], [0, -0.3, 0], 0.1, 0.075); m.add(BALL, 0xf0e6d2, 0, -0.39, -0.02, 0, 0, 0, 0.17, 0.15, 0.2); m.add(BALL, 0x2a2430, 0, -0.45, -0.1, 0, 0, 0, 0.2, 0.1, 0.36); },
      x(u) { u.car = shape('toadcar', m => {
        const R = 0xc8322c, Y = 0xe5b84a; lathe(m, R, [[0, -0.62], [0.2, -0.6], [0.27, -0.45], [0.31, 0.1], [0.3, 0.5], [0, 0.55]], 0, 0.52, -0.55, 1, 0.85, -1.57); m.box(0.78, 0.36, 0.95, R, 0, 0.5, 0.34); ball(m, R, 0, 0.55, 0.85, 0.78, 0.5, 0.5); m.box(0.6, 0.34, 0.14, 0x5a3420, 0, 0.82, 0.62, -0.2);
        ring(m, Y, 0.25, 0.03, 0, 0.52, -1.16, 0, 0, 0, 1, 0.9); for (let i = -2; i < 3; i++) m.box(0.02, 0.4, 0.02, Y, i * 0.085, 0.52, -1.16);
        for (const s of [-1, 1]) { ball(m, Y, s * 0.36, 0.72, -1.02, 0.2, 0.2, 0.22); ball(m, 0xfff3c0, s * 0.36, 0.72, -1.11, 0.16, 0.16, 0.08); m.box(0.16, 0.04, 1.5, 0x3a2a22, s * 0.47, 0.3, 0); for (const z of [-0.78, 0.72]) { m.add(new THREE.TorusGeometry(0.36, 0.04, 6, 14, Math.PI), R, s * 0.5, 0.35, z, 0, 1.57, 0, 1, 1, 2.4); } }
        ring(m, 0x3a2a22, 0.15, 0.022, 0, 0.92, -0.05, -0.9); limb(m, 0x3a2a22, [0, 0.65, -0.3], [0, 0.92, -0.05], 0.018, 0.018); m.box(0.7, 0.3, 0.02, 0xbfe3ee, 0, 0.92, -0.32, -0.25);
      }); u.car.visible = false; u.car.position.z = -0.22; u.g.add(u.car); u.whl = [];
        for (const s of [-1, 1]) for (const z of [-0.78, 0.72]) { const q = shape('toadwheel', m => { m.add(new THREE.TorusGeometry(0.27, 0.075, 10, 24), 0x24222b, 0, 0, 0, 0, 1.57); m.add(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12), 0xe5b84a, 0, 0, 0, 0, 0, 1.57); for (let i = 0; i < 4; i++) m.box(0.025, 0.5, 0.025, 0xe5b84a, 0, 0, 0, i * 0.785); }); q.position.set(s * 0.5, 0.335, z); q.scale.x = s; u.car.add(q); u.whl.push(q); } } },

    pooh: { e: -0.16, m2: [0.078, -0.268, 0.09], h: 0.34, n: 0.62, s: [0.235, 0.5], l: 0.14, k: 0.94, mouth: [0.075, -0.3, 0.09], lid: [0.1, 0.235, -0.195, 0.036, 0xb98a55],
      b(m) {   // a corduroy toy bear, much mended
        const K = 0xb98a55, K2 = 0xa87a47; lathe(m, K, [[0, -0.14], [0.2, -0.12], [0.31, 0.02], [0.335, 0.18], [0.29, 0.38], [0.2, 0.54], [0.1, 0.62], [0, 0.63]], 0, 0, 0, 1, 0.92);
        ball(m, 0xe3c496, 0, 0.17, -0.09, 0.48, 0.54, 0.5); for (let i = 0; i < 7; i++) limb(m, 0x7a4f2a, [-0.02, 0.37 - i * 0.07, -0.318 - Math.sin(i / 6 * 3.1) * 0.022], [0.025, 0.385 - i * 0.07, -0.318 - Math.sin(i / 6 * 3.1) * 0.022], 0.008, 0.008);
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.4; if (Math.sin(a) > -0.75) limb(m, K2, [Math.cos(a) * 0.32, 0.06, Math.sin(a) * 0.29], [Math.cos(a) * 0.2, 0.54, Math.sin(a) * 0.18], 0.016, 0.011); }
        m.add(BALL, 0x5f8f86, 0.285, 0.2, -0.1, 0, -0.9, 0.2, 0.17, 0.19, 0.06); m.add(BALL, 0xc8743c, -0.24, 0.36, 0.13, 0, 0.9, 0.3, 0.16, 0.15, 0.07);
        ring(m, 0x5f8f86, 0.165, 0.05, 0, 0.57, 0, 1.57); 
      },
      hd(m) {
        const K = 0xb98a55; ball(m, K, 0, 0.21, 0, 0.5, 0.46, 0.46); ball(m, 0xe3c496, 0, 0.13, -0.17, 0.27, 0.21, 0.23); ball(m, 0x3a2418, 0, 0.19, -0.285, 0.09, 0.065, 0.06); limb(m, 0x7a4f2a, [0, 0.16, -0.288], [0, 0.105, -0.285], 0.008, 0.008); smile(m, 0x5a3420, 0.075, -0.266, 0.05, 2, 0.008);
        for (const s of [-1, 1]) { ball(m, K, s * 0.2, 0.41, 0.02, 0.2, 0.2, 0.1); ball(m, s > 0 ? 0xe3c496 : 0xc8743c, s * 0.2, 0.41, -0.025, 0.125, 0.125, 0.04); }
        ball(m, 0x18121a, -0.1, 0.235, -0.2, 0.06, 0.068, 0.04); ball(m, 0xffffff, -0.088, 0.25, -0.22, 0.017); m.add(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 16), 0x3f2a1c, 0.1, 0.235, -0.212, 1.4, 0, -0.35); for (const q of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ball(m, 0xe3c496, 0.1 + q[0] * 0.011, 0.235 + q[1] * 0.011, -0.224, 0.011);   // one button eye isn't the first
        for (const s of [-1, 1]) brow(m, 0x7a4f2a, s * 0.1, 0.315, -0.19, 0.075, s * 0.22); for (let i = 0; i < 6; i++) limb(m, 0x8a5f34, [-0.018, 0.43 - i * 0.012, -0.05 - i * 0.026], [0.018, 0.43 - i * 0.012, -0.05 - i * 0.026], 0.007, 0.007);
      },
      a(m) { limb(m, 0xb98a55, [0, 0, 0], [0, -0.16, 0], 0.085, 0.083); },
      fa(m) { limb(m, 0xb98a55, [0, 0, 0], [0, -0.15, 0], 0.083, 0.08); ball(m, 0xe3c496, -0.03, -0.19, 0, 0.1, 0.11, 0.12); },
      w: [['body', 0.12, 0.54, -0.16, 1, [-0.05, 0.5, 0.35], m => { limb(m, 0x5f8f86, [0, 0, 0], [0.07, -0.27, -0.13], 0.045, 0.06); for (let i = 0; i < 3; i++) m.box(0.12, 0.022, 0.03, 0xf0e2c0, 0.045 + i * 0.012, -0.16 - i * 0.045, -0.12 - i * 0.012, 0.3, -0.3); }]],
      g(m) { limb(m, 0xb98a55, [0, 0, 0], [0, -0.2, -0.02], 0.115, 0.105); m.add(BALL, 0xb98a55, 0, -0.27, -0.08, 0, 0, 0, 0.21, 0.15, 0.32); ball(m, 0xe3c496, 0, -0.27, -0.21, 0.15, 0.11, 0.07); },
      x(u) { u.pot = shape('honeypot', potModel); u.pot.scale.setScalar(0.62); u.pot.position.set(-0.1, 0.2, -0.36); u.body.add(u.pot); } },

    holmes: { e: -0.23, kn: -0.37, m2: [0.075, -0.12, 0.078], h: 0.84, n: 0.66, s: [0.2, 0.56], l: 0.1, k: 1.02, mouth: [0.075, -0.185, 0.07], lid: [0.07, 0.205, -0.15, 0.036, 0xeec6a4],
      b(m) {   // the long coat with the cape
        lathe(m, 0x7a6248, [[0, -0.5], [0.27, -0.52], [0.235, -0.2], [0.185, 0.05], [0.2, 0.35], [0.21, 0.52], [0.09, 0.64], [0, 0.65]], 0, 0, 0, 1, 0.8);
        limb(m, 0xf5f0e6, [0, 0.6, -0.09], [0, 0.42, -0.2], 0.05, 0.05); ball(m, 0x4a2f52, 0, 0.585, -0.13, 0.12, 0.06, 0.06); for (let i = 0; i < 4; i++) ball(m, 0x3a2a22, 0, 0.06 - i * 0.13, -0.17 - i * 0.022, 0.035, 0.035, 0.02); ring(m, 0x5a4632, 0.09, 0.035, 0, 0.62, 0, 1.57);
      },
      hd(m) {
        const K = 0xeec6a4; limb(m, K, [0, -0.02, 0], [0, 0.07, 0], 0.05, 0.05); ball(m, K, 0, 0.2, 0, 0.32, 0.42, 0.34); ball(m, K, 0, 0.06, -0.05, 0.2, 0.15, 0.22); limb(m, 0xe0aa84, [0, 0.225, -0.155], [0, 0.185, -0.215], 0.02, 0.026); limb(m, 0xe0aa84, [0, 0.185, -0.215], [0, 0.14, -0.215], 0.026, 0.022); smile(m, 0x9a4a40, 0.066, -0.158, 0.075, 1.1);
        for (const s of [-1, 1]) { eye(m, s * 0.07, 0.205, -0.145, 0.03, 0x5a7f96, -0.12); brow(m, 0x3a2a22, s * 0.075, 0.265 + (s > 0 ? 0.022 : 0), -0.155, 0.1, s > 0 ? -0.42 : 0.12); ball(m, 0xe2b48f, s * 0.165, 0.18, 0.01, 0.05, 0.09, 0.06); limb(m, 0x3a2a22, [s * 0.15, 0.24, -0.02], [s * 0.145, 0.12, -0.05], 0.022, 0.015); }
        const C = 0x9a7d57, C2 = 0x765c3e; lathe(m, C, [[0.205, 0], [0.21, 0.07], [0.17, 0.17], [0.08, 0.225], [0, 0.23]], 0, 0.27, 0.005, 0.94, 1.02); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; limb(m, C2, [Math.cos(a) * 0.195, 0.33, Math.sin(a) * 0.21], [Math.cos(a) * 0.08, 0.49, Math.sin(a) * 0.085], 0.007, 0.005, true); }
        m.add(BALL, C2, 0, 0.28, -0.22, 0.24, 0, 0, 0.27, 0.035, 0.2); m.add(BALL, C2, 0, 0.28, 0.23, -0.24, 0, 0, 0.27, 0.035, 0.2); for (const s of [-1, 1]) ball(m, C, s * 0.16, 0.4, 0, 0.09, 0.2, 0.17, 0, 0, s * 0.35); ball(m, C2, 0, 0.51, 0, 0.06, 0.04, 0.06);
      },
      a(m) { limb(m, 0x7a6248, [0, 0, 0], [0, -0.23, 0], 0.06, 0.055); },
      fa(m, s) { limb(m, 0x7a6248, [0, 0, 0], [0, -0.17, 0], 0.055, 0.05); ball(m, 0xeec6a4, 0, -0.24, 0, 0.07, 0.11, 0.08); if (s > 0) { limb(m, 0x5a3420, [0, -0.25, 0.06], [0, -0.25, -0.1], 0.016, 0.016); ring(m, 0xd9b25a, 0.08, 0.012, 0, -0.25, -0.175, 1.57); m.add(BALL, 0xd6eef5, 0, -0.25, -0.175, 1.57, 0, 0, 0.15, 0.15, 0.02); } },
      g(m) { limb(m, 0x3f3a44, [0, 0, 0], [0, -0.37, 0], 0.075, 0.065); },
      sh(m) { limb(m, 0x3f3a44, [0, 0, 0], [0, -0.37, 0], 0.065, 0.055); m.add(BALL, 0x2a2024, 0, -0.42, -0.05, 0, 0, 0, 0.13, 0.1, 0.28); },
      w: [['body', 0, 0.62, 0, 0.35, [-0.2, 0.03, 0.09], m => { lathe(m, 0x8c7354, [[0.335, -0.48], [0.31, -0.32], [0.255, -0.12], [0.13, 0.01], [0.07, 0.03]], 0, 0, 0, 1, 0.82); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; limb(m, i % 2 ? 0x6a543c : 0xa88d68, [Math.cos(a) * 0.338, -0.47, Math.sin(a) * 0.278], [Math.cos(a) * 0.255, -0.11, Math.sin(a) * 0.21], 0.007, 0.006, true); } }]] },

    pinocchio: { e: -0.165, kn: -0.2, m2: [0.085, -0.147, 0.12], h: 0.48, n: 0.46, s: [0.155, 0.39], l: 0.085, k: 0.82, mouth: [0.09, -0.2, 0.09], lid: [0.095, 0.235, -0.17, 0.05, 0xd9a366],
      b(m) {   // Collodi's own words: a suit of flowered paper, shoes of bark, a cap of bread
        lathe(m, 0xf4e9c8, [[0, -0.12], [0.17, -0.12], [0.2, -0.02], [0.155, 0.12], [0.165, 0.3], [0.14, 0.42], [0.06, 0.47], [0, 0.47]], 0, 0, 0, 1, 0.86);
        const FL = [0xd8574a, 0x4f86b8, 0xe0a62e, 0x5f9a5a]; for (let i = 0; i < 22; i++) { const a = i * 2.4, y = -0.06 + (i % 7) * 0.066, r = 0.165 + (y < 0.08 ? 0.02 : 0); const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.87; for (let k = 0; k < 4; k++) ball(m, FL[i % 4], x + Math.cos(k * 1.57) * 0.016 * -Math.sin(a), y + Math.sin(k * 1.57) * 0.016, z + Math.cos(k * 1.57) * 0.016 * Math.cos(a), 0.022); ball(m, 0xfff3b0, x * 1.03, y, z * 1.03, 0.016); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; ball(m, 0xffffff, Math.cos(a) * 0.1, 0.44, Math.sin(a) * 0.1, 0.1, 0.04, 0.09, 0, -a, 0); } ring(m, 0xb0522e, 0.158, 0.014, 0, 0.12, 0, 1.57);
      },
      hd(m) {
        const K = 0xd9a366, K2 = 0xb67c42; limb(m, K2, [0, -0.02, 0], [0, 0.06, 0], 0.04, 0.04); ball(m, K, 0, 0.21, 0, 0.42, 0.4, 0.4); for (const s of [-1, 1]) { eye(m, s * 0.095, 0.235, -0.165, 0.044, 0x6b4a2a); brow(m, 0x6b3f1c, s * 0.095, 0.325, -0.165, 0.09, s * 0.1); ball(m, 0xd8684e, s * 0.14, 0.14, -0.14, 0.075, 0.06, 0.04); ball(m, K2, s * 0.21, 0.2, 0.01, 0.06, 0.1, 0.07); }
        for (const s of [-1, 1]) limb(m, K2, [s * 0.052, 0.09, -0.187], [s * 0.05, 0.02, -0.15], 0.006, 0.006, true);   // the jaw of a puppet
        smile(m, 0x8a3a2c, 0.082, -0.178, 0.075, 1.75, 0.009);
        ball(m, 0x3a2418, 0, 0.27, 0.05, 0.44, 0.34, 0.4); for (let i = 0; i < 5; i++) limb(m, 0x3a2418, [-0.12 + i * 0.05, 0.38, -0.12], [-0.13 + i * 0.045, 0.33, -0.19], 0.035, 0.012);
        lathe(m, 0xd49a4c, [[0.22, 0], [0.235, 0.04], [0.17, 0.15], [0.1, 0.27], [0.03, 0.36], [0, 0.37]], 0, 0.35, 0.03, 1, 1, 0.12, -0.18); for (let i = 0; i < 4; i++) m.add(BALL, 0xf0cf8e, 0.012 + i * 0.016, 0.42 + i * 0.065, -0.17 + i * 0.043, -0.4, 0, 0.7, 0.09 - i * 0.012, 0.018, 0.02);
      },
      a(m) { ball(m, 0xf4e9c8, 0, 0, 0, 0.13); limb(m, 0xf4e9c8, [0, 0, 0], [0, -0.12, 0], 0.05, 0.055); ball(m, 0xb67c42, 0, -0.165, 0, 0.065); },
      fa(m) { limb(m, 0xd9a366, [0, -0.025, 0], [0, -0.155, 0], 0.03, 0.026); ball(m, 0xd9a366, 0, -0.2, 0, 0.055, 0.09, 0.08); for (const i of [-1, 0, 1]) limb(m, 0xd9a366, [0, -0.225, i * 0.022], [0.005, -0.265, i * 0.032], 0.012, 0.012); },
      g(m) { limb(m, 0xf4e9c8, [0, 0, 0], [0, -0.12, 0], 0.07, 0.075); ball(m, 0xb67c42, 0, -0.2, 0, 0.075); },
      sh(m) { limb(m, 0xd9a366, [0, -0.02, 0], [0, -0.18, 0], 0.034, 0.03); m.add(BALL, 0x6b4a2e, 0, -0.23, -0.05, 0, 0, 0, 0.14, 0.11, 0.27); for (let i = 0; i < 3; i++) m.box(0.12, 0.014, 0.03, 0x8a6540, 0, -0.192 - i * 0.012, -0.07 - i * 0.05, 0.3); },
      w: [],
      x(u) { u.nose = new THREE.Group(); u.nose.add(shape('pnose', m => { limb(m, 0xc98a4a, [0, 0, 0], [0, 0, -1], 0.036, 0.027); for (let i = 1; i < 6; i++) ring(m, 0xb67c42, 0.028, 0.004, 0, 0, -i / 6);  })); u.nose.position.set(0, 0.185, -0.185); u.head.add(u.nose); u.noseL = 0.27;
        u.leaf = shape('pleaf', m => { limb(m, 0x7a4a1e, [0, 0, 0], [0, 0.1, -0.04], 0.009, 0.006); for (const s of [-1, 1]) m.add(BALL, 0x5f9a3a, s * 0.05, 0.14, -0.05, 0, 0, s * -0.7, 0.05, 0.12, 0.012); }); u.leaf.visible = false; u.head.add(u.leaf); } },

    quixote: { el: 0.25, kn: 0.38, lip: 0xb0604a, h: 0.86, n: 0.68, s: [0.215, 0.56], l: 0.105, k: 1.06, mouth: [0.075, -0.17, 0.06], lid: [0.066, 0.2, -0.14, 0.034, 0xe3b68e],
      b(m) {   // rust, dents and a great deal of dignity
        const A = 0xb3b7bd, A2 = 0x8d9299; lathe(m, A, [[0, -0.06], [0.17, -0.06], [0.16, 0.08], [0.215, 0.3], [0.205, 0.5], [0.09, 0.64], [0, 0.65]], 0, 0, 0, 1, 0.82); limb(m, A2, [0, 0.55, -0.155], [0, 0.05, -0.15], 0.012, 0.012); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) ball(m, 0x6b6f76, s * 0.15, 0.14 + i * 0.09, -0.1, 0.024);
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m.add(BALL, i % 2 ? A : A2, Math.cos(a) * 0.18, -0.13, Math.sin(a) * 0.15, 0, -a + 1.57, 0, 0.15, 0.22, 0.04); } ball(m, 0x9a5a34, 0.09, 0.36, -0.165, 0.09, 0.07, 0.02); ball(m, 0x9a5a34, -0.12, 0.2, -0.14, 0.07, 0.09, 0.02);
        ring(m, 0xf3ead6, 0.1, 0.045, 0, 0.64, 0, 1.57); lathe(m, 0x8e3b2e, [[0.27, -0.45], [0.25, -0.1], [0.21, 0.3], [0.13, 0.62]], 0, 0, 0.05, 1, 0.75, 0, 0, -1.25, 2.5);
      },
      hd(m) {
        const K = 0xe3b68e; limb(m, K, [0, -0.03, 0], [0, 0.07, 0], 0.045, 0.045); ball(m, K, 0, 0.2, 0, 0.28, 0.42, 0.31); ball(m, 0xd49c74, 0.09, 0.13, -0.11, 0.06, 0.12, 0.05); ball(m, 0xd49c74, -0.09, 0.13, -0.11, 0.06, 0.12, 0.05); m.add(new THREE.ConeGeometry(0.036, 0.16, 12), 0xcf946a, 0, 0.17, -0.18, -0.75); ball(m, 0xcf946a, 0, 0.125, -0.205, 0.055, 0.05, 0.06);
        const H = 0xd9d4c8; for (const s of [-1, 1]) { eye(m, s * 0.066, 0.2, -0.135, 0.029, 0x5a4632, 0.05); brow(m, H, s * 0.07, 0.252, -0.15, 0.115, s * -0.25); limb(m, H, [s * 0.012, 0.098, -0.17], [s * 0.1, 0.09, -0.165], 0.018, 0.011); limb(m, H, [s * 0.1, 0.09, -0.165], [s * 0.15, 0.13, -0.15], 0.011, 0.004); ball(m, K, s * 0.145, 0.18, 0.01, 0.04, 0.09, 0.06); limb(m, H, [s * 0.13, 0.25, 0.03], [s * 0.13, 0.08, 0.05], 0.035, 0.02); }
        limb(m, H, [0, 0.035, -0.13], [0, -0.13, -0.19], 0.045, 0.008); const G1 = 0xd9b04a;   // the barber's basin, a golden helmet to him
        lathe(m, G1, [[0.3, 0], [0.305, 0.018], [0.19, 0.03], [0.175, 0.07], [0.14, 0.15], [0.06, 0.19], [0, 0.195]], 0, 0.31, 0, 0.95, 1.05, -0.06); lathe(m, 0xb98d30, [[0.17, 0.02], [0.24, -0.005], [0.3, 0]], 0, 0.31, 0, 0.95, 1.05, -0.06); ball(m, 0xf0d78a, -0.07, 0.43, -0.11, 0.06, 0.05, 0.03);
      },
      a(m) { ball(m, 0xb3b7bd, 0, 0, 0, 0.17, 0.15, 0.17); limb(m, 0x8d9299, [0, -0.04, 0], [0, -0.24, 0], 0.045, 0.04); },
      fo(m) { ball(m, 0xb3b7bd, 0, 0, 0, 0.1); limb(m, 0xb3b7bd, [0, -0.02, 0], [0, -0.17, 0], 0.042, 0.052); ball(m, 0x8a5a34, 0, -0.235, 0, 0.09, 0.11, 0.075); },
      g(m) { limb(m, 0x8d9299, [0, 0, 0], [0, -0.36, 0], 0.07, 0.055); },
      sh(m) { ball(m, 0xb3b7bd, 0, 0, -0.02, 0.13, 0.13, 0.13); limb(m, 0xb3b7bd, [0, -0.04, 0], [0, -0.36, 0], 0.055, 0.045); m.add(BALL, 0x8d9299, 0, -0.43, -0.06, 0, 0, 0, 0.12, 0.1, 0.3); },
      x(u) {   // the lance (a curtain pole with ambitions) and Rocinante, half a horse on a stick
        u.lance = new THREE.Group(); u.lance.add(shape('lance', m => { limb(m, 0x8a5a34, [0, -0.7, 0], [0, 1.75, 0], 0.024, 0.017); m.add(new THREE.ConeGeometry(0.04, 0.2, 10), 0xc9ced6, 0, 1.85, 0); lathe(m, 0xb3b7bd, [[0.1, -0.09], [0.03, 0.02]], 0, 0.14, 0); m.add(BALL, 0xc8322c, 0.13, 1.58, 0, 0, 0, -0.2, 0.26, 0.13, 0.015); m.add(BALL, 0xe5b84a, 0.12, 1.58, 0, 0, 0, -0.2, 0.09, 0.07, 0.022); })); u.lance.position.set(0, -0.246, 0); u.foreR.add(u.lance); u.hold = 1;
        u.horse = new THREE.Group(); u.horse.add(shape('rocinante', m => { const H = 0xd8cdb8, H2 = 0x8d7a62; limb(m, 0x8a5a34, [0, -0.62, 0.62], [0, 0.18, -0.42], 0.02, 0.02); limb(m, H, [0, 0.14, -0.4], [0, 0.5, -0.56], 0.1, 0.085); limb(m, H, [0, 0.52, -0.56], [0, 0.4, -0.86], 0.088, 0.06); ball(m, 0xb9a88e, 0, 0.385, -0.885, 0.13, 0.12, 0.1);
          for (const s of [-1, 1]) { ball(m, 0x14101c, s * 0.078, 0.54, -0.66, 0.035, 0.045, 0.035); ball(m, 0x5a4632, s * 0.035, 0.4, -0.94, 0.022); m.add(new THREE.ConeGeometry(0.03, 0.12, 8), H, s * 0.055, 0.64, -0.52, 0.1, 0, s * -0.2); m.add(BALL, H, s * 0.082, 0.57, -0.655, 0, 0, s * 0.3, 0.03, 0.03, 0.07); limb(m, 0x8e3b2e, [s * 0.075, 0.42, -0.79], [s * 0.09, 0.3, -0.42], 0.009, 0.009); }
          for (let i = 0; i < 7; i++) limb(m, H2, [0, 0.6 - i * 0.07, -0.47 + i * 0.022], [(i % 2 ? 0.05 : -0.05), 0.54 - i * 0.07, -0.37 + i * 0.022], 0.035, 0.012); ring(m, 0x8e3b2e, 0.074, 0.01, 0, 0.44, -0.78, 0.4); limb(m, H2, [0, -0.6, 0.6], [0, -0.74, 0.8], 0.04, 0.012); })); u.horse.position.set(0, 0.02, -0.04); u.body.add(u.horse); } },

    tin: { el: 0.25, kn: 0.32, lip: 0x8f9ca1, h: 0.72, n: 0.66, s: [0.265, 0.52], l: 0.12, k: 1.0, mouth: [0.075, -0.168, 0.1], lid: [0.075, 0.215, -0.15, 0.04, 0xaeb9bd],
      b(m) {
        const A = 0xb9c4c8, A2 = 0x8f9ca1; lathe(m, A, [[0, -0.05], [0.2, -0.05], [0.225, -0.02], [0.235, 0.25], [0.225, 0.52], [0.18, 0.6], [0.07, 0.64], [0, 0.64]], 0, 0, 0, 1, 0.92); for (const y of [0, 0.5]) { ring(m, A2, 0.23, 0.014, 0, y, 0, 1.57, 0, 0, 1, 0.93); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; ball(m, 0xdfe8ea, Math.cos(a) * 0.238, y + 0.03, Math.sin(a) * 0.221, 0.022); } }
        limb(m, A2, [0, 0.6, 0], [0, 0.7, 0], 0.055, 0.055); ball(m, 0x9a5a34, 0.13, 0.12, -0.175, 0.06, 0.09, 0.02); ball(m, 0x9a5a34, -0.16, 0.42, -0.14, 0.05, 0.05, 0.02); m.box(0.17, 0.19, 0.02, A2, 0.045, 0.32, -0.213);
      },
      hd(m) {
        const A = 0xb9c4c8, A2 = 0x8f9ca1; lathe(m, A, [[0, 0], [0.14, 0], [0.165, 0.03], [0.17, 0.2], [0.165, 0.34], [0.1, 0.385], [0, 0.39]], 0, 0.02, 0, 1, 0.96); m.add(BALL, 0xa8b4b8, 0, 0.055, -0.07, 0, 0, 0, 0.25, 0.11, 0.24); limb(m, A2, [0, 0.19, -0.15], [0, 0.165, -0.24], 0.03, 0.02); smile(m, 0x4a565b, 0.058, -0.186, 0.08, 1.5, 0.008);
        for (const s of [-1, 1]) { ring(m, A2, 0.045, 0.01, s * 0.075, 0.215, -0.152); eye(m, s * 0.075, 0.215, -0.142, 0.036, 0x4f86b8); brow(m, 0x6b777c, s * 0.08, 0.292, -0.155, 0.09, s * -0.28); m.add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), A2, s * 0.18, 0.19, 0, 0, 0, 1.57); ball(m, 0xe39a86, s * 0.115, 0.13, -0.125, 0.06, 0.05, 0.02); }
        lathe(m, A2, [[0.2, 0], [0.205, 0.02], [0.1, 0.14], [0.035, 0.2], [0.028, 0.34], [0, 0.345]], 0, 0.385, 0); ring(m, 0xdfe8ea, 0.2, 0.012, 0, 0.39, 0, 1.57);
      },
      a(m) { const A = 0xb9c4c8, A2 = 0x8f9ca1; ball(m, A2, 0, 0, 0, 0.13); limb(m, A, [0, -0.04, 0], [0, -0.22, 0], 0.05, 0.05); },
      fo(m) { const A = 0xb9c4c8, A2 = 0x8f9ca1; ball(m, A2, 0, 0, 0, 0.1); limb(m, A, [0, -0.03, 0], [0, -0.18, 0], 0.045, 0.055); ball(m, A2, 0, -0.24, 0, 0.1, 0.11, 0.08); },
      g(m) { const A = 0xb9c4c8, A2 = 0x8f9ca1; limb(m, A, [0, 0, 0], [0, -0.28, 0], 0.07, 0.065); },
      sh(m) { const A = 0xb9c4c8, A2 = 0x8f9ca1; ball(m, A2, 0, 0, 0, 0.12); limb(m, A, [0, -0.04, 0], [0, -0.28, 0], 0.06, 0.07); m.add(BALL, A2, 0, -0.345, -0.05, 0, 0, 0, 0.16, 0.12, 0.3); },
      x(u) {
        u.heart = shape('tinheart', m => { ball(m, 0xffffff, 0.022, 0.018, 0, 0.062, 0.062, 0.03); ball(m, 0xffffff, -0.022, 0.018, 0, 0.062, 0.062, 0.03); m.add(new THREE.ConeGeometry(0.052, 0.085, 14), 0xffffff, 0, -0.026, 0, 3.1416, 0, 0, 1, 1, 0.4); }); u.heart.material = new THREE.MeshBasicMaterial({ color: 0xff4a4f }); u.heart.castShadow = false; u.heart.position.set(0.045, 0.32, -0.236); u.body.add(u.heart); u.own = [u.heart.material];
        u.axe = shape('tinaxe', m => { limb(m, 0x8a5a34, [0, -0.35, 0], [0, 0.62, 0], 0.022, 0.02); m.add(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 20, 1, false, 0, Math.PI), 0xd5dde0, 0.05, 0.53, 0, 1.57, 0, 0, 1, 1, 0.85); m.box(0.1, 0.12, 0.05, 0x8f9ca1, 0, 0.53, 0); }); u.axe.position.set(0, -0.253, 0); u.axe.rotation.y = 1.57; u.foreR.add(u.axe); u.hold = 1;
      } },

    yaga: { el: 0.2, lip: 0xb8604e, h: 0.5, n: 0.5, nz: -0.13, s: [0.2, 0.42], l: 0.11, k: 0.94, mouth: [0.05, -0.175, 0.11], lid: [0.08, 0.2, -0.155, 0.044, 0xd9b48c],
      b(m) {   // small, bent, and in charge
        lathe(m, 0x4a3a5e, [[0, -0.36], [0.34, -0.38], [0.31, -0.2], [0.23, 0], [0.19, 0.14], [0, 0.16]], 0, 0, 0.02); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; ball(m, [0xd8574a, 0xe0a62e, 0x5f9a5a][i % 3], Math.cos(a) * 0.335, -0.33, 0.02 + Math.sin(a) * 0.335, 0.045); }
        m.add(BALL, 0x5a7a4e, 0, 0.25, 0.02, -0.35, 0, 0, 0.5, 0.52, 0.46); lathe(m, 0x7a3040, [[0.31, 0.06], [0.3, 0.12], [0.24, 0.32], [0.14, 0.47], [0.06, 0.52]], 0, 0.02, -0.02, 1, 0.92, -0.25); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; limb(m, 0xe0b45a, [Math.cos(a) * 0.305, 0.1 - Math.sin(a) * 0.075, Math.sin(a) * 0.285 - 0.03], [Math.cos(a) * 0.32, 0.02 - Math.sin(a) * 0.075, Math.sin(a) * 0.3 - 0.03], 0.012, 0.007); }
        m.add(BALL, 0xe9dfc8, 0, -0.12, -0.21, -0.2, 0, 0, 0.32, 0.46, 0.13); m.box(0.24, 0.03, 0.02, 0xc8322c, 0, -0.27, -0.29, -0.2); ball(m, 0xe0b45a, 0, 0.36, -0.2, 0.07, 0.07, 0.04);
      },
      hd(m) {
        const K = 0xd9b48c; ball(m, K, 0, 0.18, 0, 0.36, 0.38, 0.34); ball(m, K, 0, 0.03, -0.12, 0.14, 0.11, 0.16); ball(m, 0xc98f66, 0.1, 0.12, -0.13, 0.09, 0.08, 0.06); ball(m, 0xc98f66, -0.1, 0.12, -0.13, 0.09, 0.08, 0.06);
        limb(m, 0xcd9a70, [0, 0.21, -0.15], [0, 0.14, -0.31], 0.032, 0.045); limb(m, 0xcd9a70, [0, 0.14, -0.31], [0, 0.065, -0.325], 0.042, 0.016); ball(m, 0x8a5a44, 0.03, 0.14, -0.33, 0.028);   // the nose arrives first
        for (const s of [-1, 1]) { eye(m, s * 0.08, 0.2, -0.15, s > 0 ? 0.04 : 0.033, 0x7fb04a); brow(m, 0xcfc9bf, s * 0.085, 0.262, -0.16, 0.12, s * 0.42); limb(m, 0xcfc9bf, [s * 0.15, 0.2, -0.05], [s * 0.19, 0.0, -0.09], 0.03, 0.012); }
        const R = 0xc8322c; ball(m, R, 0, 0.225, 0.045, 0.45, 0.43, 0.4); ring(m, 0xe0b45a, 0.195, 0.014, 0, 0.21, -0.07, 0.12, 0, 0, 1, 1.02); for (let i = 0; i < 14; i++) { const a = i * 2.39996, y = 0.12 + (i % 5) * 0.07, r = Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.225) / 0.215, 2))); if (Math.sin(a) > -0.2) ball(m, i % 2 ? 0xfff3d6 : 0xe0a62e, Math.cos(a) * 0.226 * r, y, 0.045 + Math.sin(a) * 0.2 * r, 0.04); }
        for (const s of [-1, 1]) m.add(BALL, R, s * 0.06, -0.03, -0.14, 0.3, 0, s * 0.7, 0.13, 0.06, 0.04); smile(m, 0x7a3a30, 0.035, -0.192, 0.09, 1.3, 0.008); m.add(BALL, 0xfffdf6, 0.034, 0.05, -0.198, 0, 0, 0, 0.02, 0.03, 0.015);
      },
      a(m) { limb(m, 0x5a7a4e, [0, 0, 0], [0, -0.2, 0], 0.07, 0.072); },
      fo(m) { limb(m, 0x5a7a4e, [0, 0, 0], [0, -0.09, 0], 0.07, 0.075); limb(m, 0xd9b48c, [0, -0.1, 0], [0, -0.16, 0], 0.032, 0.028); ball(m, 0xd9b48c, 0, -0.2, 0, 0.085, 0.09, 0.07); for (const i of [-1, 0, 1]) limb(m, 0xd9b48c, [i * 0.025, -0.23, 0], [i * 0.035, -0.29, 0], 0.013, 0.009); },
      g(m, s) { if (s > 0) { limb(m, 0xf0e8d6, [0, -0.1, 0], [0, -0.4, 0], 0.025, 0.022); ball(m, 0xf0e8d6, 0, -0.42, 0, 0.075, 0.06, 0.07); m.add(BALL, 0xf0e8d6, 0, -0.46, -0.07, 0, 0, 0, 0.09, 0.05, 0.22); } else { limb(m, 0x8a7a68, [0, -0.05, 0], [0, -0.38, 0], 0.055, 0.05); m.add(BALL, 0x7a5a38, 0, -0.44, -0.05, 0, 0, 0, 0.16, 0.12, 0.3); } },   // one leg of bone, as everybody knows
      x(u) {
        u.broom = shape('broom', m => { limb(m, 0x7a5230, [0, -0.6, 0], [0.02, 0.75, 0], 0.02, 0.018); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.03 + (i % 4) * 0.022; limb(m, i % 2 ? 0xc9a24a : 0xa8843a, [Math.cos(a) * 0.02, 0.72, Math.sin(a) * 0.02], [Math.cos(a) * r, 1.06, Math.sin(a) * r], 0.013, 0.008); } ring(m, 0xc8322c, 0.035, 0.012, 0.02, 0.77, 0, 1.57); }); u.broom.position.set(0, -0.221, 0); u.foreR.add(u.broom); u.hold = 1;
        u.mortar = shape('mortar', m => { lathe(m, 0x8a6a48, [[0.0, -0.44], [0.3, -0.44], [0.33, -0.36], [0.26, -0.3], [0.3, -0.18], [0.4, 0.1], [0.44, 0.16], [0.4, 0.17], [0.36, 0.1], [0.27, -0.12], [0, -0.14]]); for (const y of [-0.36, -0.1, 0.06]) ring(m, 0x5a4230, y < -0.3 ? 0.33 : 0.34 + y * 0.55, 0.018, 0, y, 0, 1.57); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ball(m, 0xc8322c, Math.cos(a) * 0.362, -0.02, Math.sin(a) * 0.362, 0.06); ball(m, 0xe0b45a, Math.cos(a + 0.39) * 0.362, -0.02, Math.sin(a + 0.39) * 0.362, 0.04); } }); u.mortar.position.y = -0.02; u.mortar.visible = false; u.body.add(u.mortar);
      } },

    blank: { el: 0.13, kn: 0.22, lip: 0x252c66, h: 0.5, n: 0, s: [0.32, 0.38], l: 0.12, k: 0.88, mouth: [0.36, -0.05, 0.11], lid: [0.11, 0.56, -0.035, 0.05, 0xf4efe2], paper: 1,
      b(m) {   // a sheet of paper standing up, a corner turned down, ink running from the bottom
        const w = 0.62, h = 0.92, N = 9; for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / 6; if (i === N - 1 && j === 5) continue; m.add(W.GEO.BOX, 0xfaf6ea, x * w, y * h, Math.cos(x * 2.6) * -0.08 + 0.05 + Math.sin(y * 3) * 0.02, 0, x * -0.75, 0, w / N * 1.06, h / 6 * 1.01, 0.022); }
        for (let i = 0; i < 7; i++) ball(m, 0x2a3162, -0.27 + i * 0.09, 0.02 + (i % 3) * 0.022, -0.02 - Math.cos((i - 3) * 0.3) * 0.022, 0.1, 0.08 + (i % 2) * 0.07, 0.05);
        for (let i = 0; i < 4; i++) m.box(0.34 - (i === 3 ? 0.16 : 0), 0.008, 0.005, 0xcfd6e6, -0.02 - (i === 3 ? 0.08 : 0), 0.27 - i * 0.05, -0.047);
      },
      hd(m) { for (const s of [-1, 1]) { ball(m, 0x232a58, s * 0.11, 0.56, -0.035, 0.085, 0.11, 0.045); ball(m, 0xffffff, s * 0.11 + 0.016, 0.585, -0.056, 0.026); brow(m, 0x232a58, s * 0.115, 0.67, -0.03, 0.085, s * -0.35); if (s > 0) smile(m, 0x232a58, 0.41, -0.045, 0.06, 1.5, 0.008); ball(m, 0xf0a9a0, s * 0.19, 0.46, -0.02, 0.075, 0.045, 0.02); } },
      a(m) { limb(m, 0x2a3162, [0, 0, 0], [0, -0.13, 0], 0.022, 0.02); },
      fo(m) { limb(m, 0x2a3162, [0, 0, 0], [0, -0.09, 0], 0.02, 0.02); ball(m, 0x2a3162, 0, -0.12, 0, 0.07, 0.07, 0.04); },
      g(m) { limb(m, 0x2a3162, [0, 0.02, 0], [0, -0.22, 0], 0.022, 0.02); },
      sh(m) { limb(m, 0x2a3162, [0, 0, 0], [0, -0.2, 0], 0.02, 0.018); m.add(BALL, 0x2a3162, 0, -0.24, -0.04, 0, 0, 0, 0.1, 0.07, 0.2); },
      x(u) { const q = new THREE.Group(); q.position.set(0.243, 0.852, -0.013); q.rotation.z = -Math.PI / 4; u.ear = shape('blankC', m => { for (let i = 0; i < 4; i++) m.box(0.17 - i * 0.045, 0.025, 0.012, 0xe0d7c0, 0, -0.012 - i * 0.022, -0.012 - i * 0.006); }); q.add(u.ear); u.body.add(q); } },
  };
  function potModel(m) { lathe(m, 0xb0623a, [[0, 0], [0.15, 0], [0.21, 0.08], [0.23, 0.2], [0.19, 0.31], [0.15, 0.34], [0.17, 0.39], [0.15, 0.4], [0, 0.38]]); ball(m, 0xf2ae2e, 0, 0.39, 0, 0.29, 0.09, 0.29); limb(m, 0xf2ae2e, [0.12, 0.38, -0.1], [0.15, 0.24, -0.15], 0.032, 0.04); limb(m, 0xf2ae2e, [-0.09, 0.38, -0.12], [-0.1, 0.3, -0.165], 0.025, 0.03); m.box(0.2, 0.1, 0.02, 0xf4ecd6, 0, 0.17, -0.225); for (const s of [-1, 1]) ball(m, 0xf2ae2e, s * 0.03, 0.17, -0.238, 0.04, 0.03, 0.01); }

  function jointed(u, f, who, up) {   // elbows, knees and what swings; a piece made for the right side is mirrored for the left
    const add = (o, n, fn, s) => { const two = fn.length > 1, q = shape(who + n + (two ? s : ''), m => fn(m, s)); if (s < 0 && !two) q.scale.x = -1; o.add(q); };
    for (const s of [-1, 1]) {
      const q = s < 0 ? 'L' : 'R', A = u['arm' + q], L = u['leg' + q]; if (s < 0) A.children[0].scale.x = L.children[0].scale.x = -1;
      add(u['el' + q] = up(A, 0, f.e), 'F', f.fa, s); if (f.kn) add(u['kn' + q] = up(L, 0, f.kn), 'S', f.sh, s);
    }
    u.sway = f.w.map(([on, x, y, z, k, lim, fn], i) => { const o = up(u[on], x, y, z); o.add(shape(who + 'W' + i, fn)); return { o, k, lim, back: z < 0 ? -1 : 1, x: 0, z: 0, vx: 0, vz: 0 }; });
  }

  function puppet(who) {
    const f = FIG[who], g = new THREE.Group(), u = g.userData, up = (o, x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z || 0); o.add(q); return q; };
    Object.assign(u, { kind: 'tale', who, g, t: Math.random() * 9, ph: 0, sp: 0, blink: 2, m: 0, gest: 0, talk: 0, h: 1.7, r1: Math.random() });
    u.body = up(g, 0, f.h); u.body.add(shape(who + 'B', f.b)); u.head = up(u.body, 0, f.n, f.nz); u.head.add(shape(who + 'H', f.hd)); u.hk = f.k;
    for (const s of [-1, 1]) { const a = up(u.body, s * f.s[0], f.s[1]), l = up(g, s * f.l, f.h); a.add(shape(who + 'A' + (f.a.length > 1 ? s : ''), m => f.a(m, s))); l.add(shape(who + 'L' + (f.g.length > 1 ? s : ''), m => f.g(m, s))); u[s < 0 ? 'armL' : 'armR'] = a; u[s < 0 ? 'legL' : 'legR'] = l;
      if (f.el) { const q = u[s < 0 ? 'foreL' : 'foreR'] = up(a, 0, -f.el); q.add(shape(who + 'F' + s, m => f.fo(m, s))); } if (f.el && f.kn) { const q = u[s < 0 ? 'shinL' : 'shinR'] = up(l, 0, -f.kn); q.add(shape(who + 'S', f.sh)); } }
    u.mouth = f.lip ? W.usePiece(shape('mouth4', m => m.add(BALL, 0x5a1a26)), 's_tl_mouth4', f.lip) : shape('talemouth', m => m.add(BALL, 0x5a1a26)); u.mouth.castShadow = false; u.mouth.position.set(0, f.mouth[0], f.mouth[1]); u.mw = f.mouth[2]; u.head.add(u.mouth);
    if (f.fa) jointed(u, f, who, up);
    if (f.m2) W.onPiece('s_tl_' + who + 'H', () => { u.mouth.position.set(0, f.m2[0], f.m2[1]); u.mw = f.m2[2]; });   // the sculpted face is flatter there than the ball
    const L = f.lid; u.lids = shape(who + 'E', m => { for (const s of [-1, 1]) ball(m, L[4], s * L[0], L[1], L[2] - L[3] * 0.35, L[3] * 2.1, L[3] * 2.4, L[3] * 1.5); }); u.lids.castShadow = false; u.lids.visible = false; u.head.add(u.lids);
    if (f.x) f.x(u);
    g.scale.setScalar((W.CHAR_K || 0.77) * f.k); u.k0 = g.scale.y; u.voice = { sex: 'm', pitch: 1, quirk: 'plain' };
    T.figs.add(g); return g;
  }
  T.make = puppet;

  const pose = { aL: [0, 0], aR: [0, 0], eL: 0, eR: 0 };
  // Figures with elbows and knees (FIG.el, kn). bend: where the joints want to go, once the pose of the arms is known. A fist holds a pole across the
  // forearm, so a pole stands up when the forearm points forward (arm + elbow = 1.5) and lies level when the arm hangs.
  function bend(u, s, ps, w, run, act) {
    const t = u.t, L = pose.aL, Z = pose.aR, e = ps === 'talk' && u.talk != null ? u.gest : 0, q = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.5, still = 1 - Math.min(1, u.sp);
    u.eL = 0.25 + 0.55 * run + Math.max(0, w) * 0.4; u.eR = 0.25 + 0.55 * run + Math.max(0, -w) * 0.4; u.wL = 0; u.lv = u.level || (u.axe && u.over) ? 1 : 0;
    if (u.hold && !u.over && ps !== 'cheer') Z[0] = u.lv ? 0.12 : (u.who === 'yaga' ? 0.42 : 0.3) + Math.sin(t * 1.3) * 0.03 - w * 0.12;
    if (u.who === 'quixote' && ps !== 'talk' && ps !== 'wave' && ps !== 'cheer') { L[0] = 0.72; L[1] = -0.3; u.eL = 0.42 + Math.sin(u.ph * 2) * 0.12 * run; }   // one hand on the reins
    if (s.paper && !act && !ps) { L[0] = ease(L[0], 0.42, still); Z[0] = ease(Z[0], 0.42, still); L[1] = Z[1] = ease(0.12, -0.42, still); u.eL = u.eR = ease(u.eL, 1.35 + Math.sin(t * 5) * 0.06, still); }   // shy: it folds its hands
    if (e) { L[0] = ease(L[0], 0.5 + q * 0.22, e); L[1] = ease(L[1], 0.3 + Math.sin(t * 1.9) * 0.16, e); u.eL = ease(u.eL, 1.15 + Math.sin(t * 3.1 + 0.6) * 0.4, e); u.wL = Math.sin(t * 2.7) * 0.3 * e; if (!u.hold) { Z[0] = ease(Z[0], 0.45 - q * 0.22, e); u.eR = ease(u.eR, 1.1 - Math.sin(t * 2.9) * 0.4, e); } }
    if (ps === 'cheer') { u.eL = 0.35 + Math.sin(t * 11) * 0.25; u.eR = 0.35 - Math.sin(t * 11) * 0.25; } else if (ps === 'wave') { L[0] = 2.15; L[1] = 0.45; u.eL = 0.45; u.wL = Math.sin(t * 8) * 0.5; } else if (ps === 'phone') { L[0] = 0.75; L[1] = 0.1; u.eL = 2.25; }
    if (u.hold) u.eR = clamp((u.lv && u.who === 'quixote' ? 0.15 : 1.5) - Z[0], 0.05, 2.2);
  }
  function joints(u, s, k, dt, talk) {
    const t = u.t, L = u.foreL.rotation, R = u.foreR.rotation, amt = Math.min(1, u.sp * 1.2) * (0.55 + 0.6 * clamp(u.sp / 3, 0, 1)), c = Math.cos(u.ph);
    L.x += (u.eL - L.x) * k * 0.8; R.x += (u.eR - R.x) * k * 0.8; L.z += (-u.wL - L.z) * k; u.lvl = (u.lvl || 0) + (u.lv - (u.lvl || 0)) * k;
    if (u.shinL) { u.shinL.rotation.x = -Math.max(0, -c) * amt; u.shinR.rotation.x = -Math.max(0, c) * amt; }
    const pole = u.lance || u.axe || u.broom; if (pole) pole.rotation.x = -(u.armR.rotation.x + R.x) + 0.04 - (1.5 + u.body.rotation.x - (u.lance ? 0.22 : 0)) * u.lvl;
    if (u.broom) u.broom.position.y = -0.221 + Math.max(0, Math.sin(t * 4.4)) * 0.05 * talk;   // she makes her point on the floor
    if (u.ear) { const v = (u.body.rotation.z - (u.earZ || 0)) / Math.max(dt, 0.008); u.earZ = u.body.rotation.z; u.earV = (u.earV || 0) + (-(u.earA || 0) * 90 - (u.earV || 0) * 5 + v * 6 + Math.sin(t * 1.9) * 2 + Math.sin(u.ph * 2) * 24 * Math.min(1, u.sp)) * dt; u.earA = clamp((u.earA || 0) + u.earV * dt, -0.35, 0.8); u.ear.rotation.x = u.earA; }   // the dog-ear flaps after it
    if (s.paper) { const h = u.head.rotation, B = u.body, q = 1 + Math.sin(u.ph * 2) * 0.035 * Math.min(1, u.sp) + Math.sin(t * 2.1) * 0.006; B.rotation.y = h.y * 1.3; B.rotation.z += h.z; B.rotation.x += h.x; h.set(0, 0, 0); B.scale.set(1 / Math.sqrt(q), q, 1); }   // a face on a page: the whole page turns
    else { u.body.rotation.y = Math.sin(t * 0.37 + u.r1 * 5) * 0.05 + Math.sin(u.ph) * 0.09 * Math.min(1, u.sp); u.body.rotation.z += Math.sin(t * 0.7 + u.r1 * 4) * 0.018; if (u.lance) u.body.rotation.x -= 0.22 * u.lvl; }
  }
  // Figures with joints: how far the elbows bend and what the shoulders do about it (before a move of the war has its say)...
  function bendB(u, ps, w, run) {
    const t = u.t, L = pose.aL, R = pose.aR, e = 0.22 + Math.sin(t * 1.3 + u.r1 * 5) * 0.05 + run * 0.95; pose.eL = e + w * 0.35; pose.eR = e - w * 0.35;
    if (ps === 'talk') { const g = u.gest, q = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.5; L[0] -= 0.42 * g; R[0] -= 0.36 * g; pose.eL = ease(pose.eL, 1.25 + q * 0.45, g); pose.eR = ease(pose.eR, 1.1 - Math.sin(t * 2.9 + 2) * 0.45, g); }
    else if (ps === 'cheer') pose.eL = pose.eR = 0.35 + Math.sin(t * 11) * 0.2; else if (ps === 'wave') { L[1] *= 0.5; R[1] *= 0.5; pose.eL = pose.eR = 0.25; } else if (ps === 'phone') { L[0] = 1.0; pose.eL = 1.95; }
    if (u.pot && u.pot.visible) { L[0] = 0.62; L[1] = -0.12; pose.eL = 1.0; }
    if (u.who === 'holmes' && !ps) { const k = clamp(Math.sin(t * 0.37 + u.r1 * 6) * 3 - 1.4, 0, 1) * (1 - run); R[0] = 0.45 + k * 0.62; R[1] = 0.05 - k * 0.3; pose.eR = 1.2 + k * 0.42; L[0] = -0.2 + w * 0.3; pose.eL = 0.9; }   // now and then the lens goes up to his eye
    if (u.car && u.car.visible) { L[0] = R[0] = 0.86; L[1] = R[1] = -0.2; pose.eL = pose.eR = 0.35; }
  }
  // ... and then: elbows, knees, the weight from one leg to the other, hair and scarves that come after, a blink that sometimes comes twice.
  function flex(u, f, dt, k, run, g) {
    const t = u.t, go = Math.min(1, u.sp * 1.2), c = Math.cos(u.ph), car = u.car && u.car.visible, B = u.body, H = u.head.rotation, yaw = clamp(Math.atan2(Math.sin(g.rotation.y - (u.yw || 0)), Math.cos(g.rotation.y - (u.yw || 0))) / Math.max(dt, 0.004), -5, 5); u.yw = g.rotation.y;
    u.elL.rotation.x += (pose.eL - u.elL.rotation.x) * k; u.elR.rotation.x += (pose.eR - u.elR.rotation.x) * k;
    if (u.knL) { u.knL.rotation.x = -Math.max(0, -c) * go * (0.55 + 0.7 * run); u.knR.rotation.x = -Math.max(0, c) * go * (0.55 + 0.7 * run); }
    const sh = Math.sin(t * 0.55 + u.r1 * 8) * (1 - go); B.position.x = sh * 0.014; B.rotation.z = -sh * 0.022 + Math.sin(u.ph) * go * (f.kn ? 0.03 : 0.075); B.rotation.y = Math.sin(u.ph) * go * 0.1; H.z -= B.rotation.z * 0.7;   // short legs waddle
    if (car) { B.position.x = 0; B.rotation.y = 0; B.rotation.z = Math.sin(t * 23) * 0.012; u.car.position.y = Math.abs(Math.sin(t * 19)) * 0.012; for (const q of u.whl) q.rotation.x -= Math.max(u.sp, 8) * dt * 2.6; }
    if (u.leaf) { const q = clamp((u.noseL - 0.9) / 2.5, 0, 1); u.leaf.visible = q > 0; if (q > 0) { u.leaf.position.set(0, 0.21, -0.185 - u.noseL * 0.94); u.leaf.scale.setScalar(0.4 + q * 1.2); u.leaf.rotation.z = Math.sin(t * 9) * 0.15; } }
    for (const q of u.sway) {
      const head = q.o.parent === u.head, px = (head ? -H.x : 0) - B.rotation.x, tx = clamp((-(u.sp * 0.075 + (car ? 0.5 : 0)) * q.back + Math.sin(t * 1.4 + 1) * 0.02 - Math.abs(c) * go * 0.07 * q.back) * q.k + px, q.lim[0], q.lim[1]), tz = clamp((-yaw * 0.09 * q.back + Math.sin(t * 1.1) * 0.02) * q.k - (head ? H.z : 0) - B.rotation.z, -q.lim[2], q.lim[2]), h = Math.min(dt, 0.033);
      q.vx += ((tx - q.x) * 70 - q.vx * 7) * h; q.vz += ((tz - q.z) * 70 - q.vz * 6) * h; q.x = clamp(q.x + q.vx * h, q.lim[0], q.lim[1]); q.z = clamp(q.z + q.vz * h, -q.lim[2], q.lim[2]); q.o.rotation.set(q.x, 0, q.z);
    }
    if (u.blink > 1) u.two = Math.random() < 0.3; else if (u.two && u.blink < dt) { u.two = false; u.blink = 0.27; }
  }
  function animate(g, speed, dt, ps) {
    const u = g.userData, s = FIG[u.who]; dt = Math.min(dt, 0.1); u.anF = frame; u.t += dt; u.sp += ((speed || 0) - u.sp) * Math.min(1, dt * 9);
    const t = u.t, run = clamp(u.sp / 3, 0, 1), big = g.scale.y / u.k0; u.ph += u.sp * dt * 3.4 / big; const w = Math.sin(u.ph) * (0.25 + 0.5 * run) * Math.min(1, u.sp * 1.5), hop = Math.abs(Math.cos(u.ph)) * 0.05 * Math.min(1, u.sp);
    const car = u.car && u.car.visible, mort = u.mortar && u.mortar.visible;
    u.legL.rotation.x = -w; u.legR.rotation.x = w; u.legL.visible = u.legR.visible = !car && !mort;
    pose.aL[0] = w * 0.8; pose.aR[0] = -w * 0.8; pose.aL[1] = pose.aR[1] = 0.1 + Math.sin(t * 1.7) * 0.02;
    if (u.pot && u.pot.visible) { pose.aL[0] = 0.95; pose.aL[1] = -0.35; }
    if (u.who === 'holmes') { pose.aR[0] = 0.75 + Math.sin(t * 0.8) * 0.1; pose.aL[0] = -0.5; }
    if (u.who === 'quixote') { pose.aR[0] = 0.55; pose.aR[1] = 0.16; pose.aL[0] = 0.75; pose.aL[1] = -0.35; }
    if (u.who === 'tin') { pose.aR[0] = 0.5; pose.aR[1] = 0.12; } if (u.who === 'yaga') { pose.aR[0] = 0.7; pose.aR[1] = 0.15; }
    let nod = Math.sin(t * 1.1 + u.r1 * 6) * 0.035, tilt = Math.sin(t * 0.63 + u.r1 * 3) * 0.05, y = Math.sin(t * 2.1) * 0.006 + hop, lean = u.sp * 0.02;
    if (ps === 'talk' && u.talk != null) { u.gest += ((u.talk > 0.02 ? 1 : 0.15) - u.gest) * Math.min(1, dt * 4); const e = u.gest, q = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.5; pose.aL[0] = ease(pose.aL[0], 0.75 + q * 0.35, e * (u.pot ? 0.2 : 1)); pose.aL[1] = ease(pose.aL[1], 0.3 + Math.sin(t * 1.9) * 0.2, e * (u.pot ? 0 : 1)); if (!u.hold) { pose.aR[0] = ease(pose.aR[0], 0.6 - q * 0.4, e); pose.aR[1] = ease(pose.aR[1], 0.3 + Math.cos(t * 2.1) * 0.2, e); } else pose.aR[0] += q * 0.14 * e; nod += (Math.sin(t * 5.1) * 0.05 + u.talk * 0.07) * e; tilt += Math.sin(t * 1.7) * 0.07 * e; }
    else if (ps === 'cheer') { const q = Math.abs(Math.sin(t * 7)); pose.aL = [2.7 + Math.sin(t * 11) * 0.2, 0.3]; pose.aR = [u.hold ? 1.6 : 2.7 - Math.sin(t * 11) * 0.2, 0.3]; y += q * 0.12; nod = 0.12; }
    else if (ps === 'wave') { pose.aL[0] = u.pot ? pose.aL[0] : 0.1; const a = u.pot ? pose.aR : pose.aL; a[0] = 2.5; a[1] = 0.35 + Math.sin(t * 8) * 0.35; tilt += 0.08; }
    else if (ps === 'phone') { pose.aL[0] = 2.2; pose.aL[1] = -0.25; }
    if (u.sway) bendB(u, ps, w, run);
    if (u.over) u.over(pose, u);   // a move of the war
    if (car || mort) { pose.aL[0] = car && !u.sway ? 1.15 : pose.aL[0]; if (car && !u.sway) pose.aR = [1.15, -0.1]; }
    if (s.el) bend(u, s, ps, w, run, car || mort);
    const k = Math.min(1, dt * 12), A = u.armL.rotation, Z = u.armR.rotation; A.x += (pose.aL[0] - A.x) * k; A.z += (-pose.aL[1] - A.z) * k; Z.x += (pose.aR[0] - Z.x) * k; Z.z += (pose.aR[1] - Z.z) * k;
    u.head.rotation.x += (nod - u.head.rotation.x) * k; u.head.rotation.z = tilt; u.head.rotation.y = Math.sin(t * 0.41 + u.r1 * 9) * 0.16 * (ps === 'talk' ? 0.4 : 1);
    if (s.paper) { u.body.rotation.z = Math.sin(t * 1.3) * 0.05; u.body.rotation.x = Math.sin(t * 0.9) * 0.05; }
    u.body.rotation.x = s.paper ? u.body.rotation.x : -lean; u.body.position.y = s.h + y / u.k0 + (car ? 0.26 : 0) + (mort ? 0.25 + Math.sin(t * 2.6) * 0.09 : 0);
    if (!s.paper) u.body.rotation.z = mort ? Math.sin(t * 1.9) * 0.07 : 0; if (s.el) joints(u, s, k, dt, ps === 'talk' ? u.gest : 0);
    if (u.sway) flex(u, s, dt, k, run, g);
    if (u.horse) u.horse.rotation.x = Math.sin(u.ph * 2) * 0.12 * run + Math.sin(t * 0.9) * 0.03;
    if (u.heart) { const b = Math.pow(Math.abs(Math.sin(t * 2.6)), 6); u.heart.scale.setScalar(1 + b * 0.35); u.heart.material.color.setRGB(0.85 + b * 0.15, 0.22 + b * 0.2, 0.25 + b * 0.15); }
    if (u.nose) { const L = u.noseT || 0.27; u.noseL += (L - u.noseL) * Math.min(1, dt * 7); u.nose.scale.set(1, 1, u.noseL); }
    u.blink -= dt; if (u.blink < 0) u.blink = rnd(2, 5); u.lids.visible = u.blink < 0.12;
    const o = Math.max(u.m, u.shout || 0); u.mouth.visible = o > 0.05; u.mouth.scale.set(u.mw * (1.05 - o * 0.2), 0.014 + o * (u.mw > 0.2 ? 0.13 : 0.085), 0.05); if (u.m > 0) u.m = Math.max(0, u.m - dt * 3);
  }
  const animate0 = W.animate, mouth0 = W.mouth, castObj0 = S.castObj, actorOf0 = G.actorOf;
  W.animate = (g, speed, dt, ps) => g && g.userData.kind === 'tale' ? animate(g, speed, dt, ps) : animate0(g, speed, dt, ps);
  W.mouth = (g, k) => { if (g && g.userData.kind === 'tale') g.userData.m = clamp(k || 0, 0, 1); else mouth0(g, k); };
  S.castObj = id => FIG[id] ? puppet(id) : castObj0(id);

  // ------------------------------------------------------------------ what they shout: a bubble and, if there is one, the clip
  const C = window.CFTCine, VQ = C ? new C.VoiceQueue([]) : null; let said = null, saidT = 0;
  function say(who, obj, line, secs) {
    const on = W.onSay; W.onSay = null; try { W.say(obj, line, secs || 2.6, true); } finally { W.onSay = on; }   // not the street's own voices
    const sp = obj.children[obj.children.length - 1]; if (sp && sp.isSprite && obj.userData.kind === 'tale') { const k = obj.scale.y; sp.scale.multiplyScalar(1 / k); sp.position.y = (k / obj.userData.k0 * 1.45 + 0.75) / k; }
    saidT = 2.4; if (!VQ || testing() || save().settings.voice === false || document.hidden || (G.cine && G.cine.playing)) return;
    const c = G.cine && G.cine.clip(who, line, ''); if (!c) return; const h = VQ.playClip(c); if (h) { window.CFTVolume.play(h.a, clamp(1.1 - dist(obj.position, P()) / 34, 0.15, 0.9)); said = { h, obj }; saidT = c.dur + 0.7; }
  }
  const bark = (who, obj) => { if (saidT <= 0) say(who, obj, pick(B.BARK[who])); };

  // ------------------------------------------------------------------ friends who are here: they walk, fight and stay for the talk
  const crew = [];   // {who, obj, x, z, y, cd, mv}
  const mate = who => crew.find(c => c.who === who);
  function join(who, x, z) { let c = mate(who); if (!c) { c = { who, obj: S.castObj(who), cd: rnd(0.6, 3), mv: null, y: 0 }; crew.push(c); W.scene.add(c.obj); W.burst(x, W.standAt(x, z) + 1, z, '✨', 6, { spread: 1.5, up: 2 }); } c.x = x; c.z = z; put(c); return c; }
  function put(c) { c.obj.position.set(c.x, W.standAt(c.x, c.z) + c.y, c.z); }
  function leave(c, quiet) { const i = crew.indexOf(c); if (i >= 0) crew.splice(i, 1); if (!quiet) W.burst(c.x, c.obj.position.y + 1, c.z, '📖', 3, { spread: 1.2, up: 2 }); T.figs.delete(c.obj); W.removeObj(c.obj); }
  G.actorOf = (who, r) => { const c = mate(who); return c && dist(c, P()) < (r || 40) ? c.obj : actorOf0(who, r); };
  const face = (c, q) => { c.obj.rotation.y = Math.atan2(c.x - q.x, c.z - q.z); };
  function step(c, q, v, dt) { const d = dist(c, q) || 1, e = { x: c.x + (q.x - c.x) / d * v * dt, z: c.z + (q.z - c.z) / d * v * dt }; W.collide(e, 0.4); c.x = e.x; c.z = e.z; c.obj.rotation.y = Math.atan2(c.x - q.x, c.z - q.z); }
  function stand(list) {   // a half circle in front of you
    const f = W.player.face || 0, p = P(), n = list.length;
    list.forEach((who, i) => { for (const r of [4.4 + (i % 2) * 1.2, 3.4, 6.4, 7.4]) { const a = f + (i - (n - 1) / 2) * 0.34, x = p.x - Math.sin(a) * r, z = p.z - Math.cos(a) * r; if (W.clearAt(x, z, 0.35) || r === 7.4) { const q = W.clearAt(x, z, 0.35) ? { x, z } : W.nearestWalk(x, z, 20) || { x: p.x + 2, z: p.z }; face(join(who, q.x, q.z), p); break; } } });
  }

  // ------------------------------------------------------------------ the war
  const R = id => S.run[id] || (S.run[id] = {}), INK = new THREE.Color(B.INK[0], B.INK[1], B.INK[2]);
  const flat = (a, b) => { const d = dist(a, b) || 1; return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }; };
  function strike(m, k, word, o, dir) {   // a friend's blow: never the last one on the Great Blot (that is yours), no reward, no shake
    if (m.dead || !F.monsters.includes(m)) return;
    let dmg = m.mhp * (m.blot ? TU.bossHit : TU.hit) * k; if (m.blot) dmg = Math.min(dmg, Math.max(0, m.hp - m.mhp * 0.12));
    F.by({ t: -1e9 }, () => F.hitMonster(m, Object.assign({ dmg, word, knock: m.blot ? 0 : 3 }, o), dir || { x: 0, z: 1 }));
  }
  const foesNear = (x, z, r) => F.monsters.filter(m => m.ink && !m.dead && Math.hypot(m.x - x, m.z - z) < r + (m.blot ? m.r * 0.7 : 0));
  // who: [how close they come first, seconds, go(c, foe) at the start, tick(c, k 0..1, dt, foe), end(c)]
  const MOVE = {
    alice: [2.6, 1.7, null, (c, k, dt) => { const s = 1 + 2.3 * Math.sin(Math.min(1, k * 1.25) * Math.PI); c.obj.scale.setScalar(c.obj.userData.k0 * s); c.y = k < 0.55 ? Math.sin(k / 0.55 * Math.PI) * 1.2 : 0; if (k > 0.55 && !c.did) { c.did = 1; W.burst(c.x, c.obj.position.y + 0.3, c.z, '💨', 8, { spread: 5, up: 1.5 }); for (const m of foesNear(c.x, c.z, 4)) strike(m, 1.1, 'STOMP!', { stun: 1 }, flat(c, m)); } }, c => { c.obj.scale.setScalar(c.obj.userData.k0); }],
    toad: [11, 1.5, (c, m) => { c.obj.userData.car.visible = true; c.dir = flat(c, m); W.burst(c.x, c.obj.position.y + 0.4, c.z, '💨', 5, { spread: 1.5, up: 1 }); }, (c, k, dt) => { const e = { x: c.x + c.dir.x * 15 * dt, z: c.z + c.dir.z * 15 * dt }; W.collide(e, 0.6); c.x = e.x; c.z = e.z; c.obj.rotation.y = Math.atan2(-c.dir.x, -c.dir.z); for (const m of foesNear(c.x, c.z, 1.9)) if (!c.hits.has(m)) { c.hits.add(m); strike(m, 1.2, 'HONK HONK!', { stun: 0.8, knock: m.blot ? 0 : 5 }, c.dir); } }, c => { c.obj.userData.car.visible = false; }],
    pooh: [10, 1.1, (c, m) => { c.obj.userData.pot.visible = false; const o = shape('honeypot', potModel); o.scale.setScalar(0.7); W.scene.add(o); c.shot = { o, x: c.x, z: c.z, y: c.obj.position.y + 1.1, m }; }, (c, k) => { const s = c.shot; if (!s.o) return; const q = Math.min(1, k * 1.5), x = s.x + (s.m.x - s.x) * q, z = s.z + (s.m.z - s.z) * q, y1 = s.m.obj.position.y + 0.7; s.o.position.set(x, s.y + (y1 - s.y) * q + Math.sin(q * Math.PI) * 2, z); s.o.rotation.x = q * 9; if (q >= 1) { W.scene.remove(s.o); s.o = null; W.burst(x, y1, z, '🍯', 5, { spread: 2.2, up: 2.5 }); for (const m of foesNear(x, z, 3.2)) strike(m, 0.75, 'STICKY!', { stun: 2.6, knock: 0 }, flat(c, m)); } }, c => { c.obj.userData.pot.visible = true; if (c.shot && c.shot.o) W.scene.remove(c.shot.o); }],
    holmes: [6, 1.3, null, (c, k, dt, m) => { c.obj.userData.over = p => { p.aR[0] = 1.55; p.aL[0] = -0.4; p.eR = 0.1; }; if (k > 0.5 && !c.did) { c.did = 1; strike(m, 0.8, 'ELEMENTARY!', { stun: 3, knock: 0 }, flat(c, m)); if (!m.dead && F.crack && !m.blot) F.crack(m); } }, c => { c.obj.userData.over = null; }],
    pinocchio: [5, 1.2, c => { c.obj.userData.noseT = 7.2; }, (c, k, dt, m) => { if (k < 0.45 && !m.dead) face(c, m); const L = c.obj.userData.noseL * c.obj.scale.y, a = c.obj.rotation.y, fx = -Math.sin(a), fz = -Math.cos(a); for (const q of foesNear(c.x, c.z, L + 1)) { const dx = q.x - c.x, dz = q.z - c.z, al = dx * fx + dz * fz; if (al > 0 && al < L + q.r && Math.abs(dx * fz - dz * fx) < q.r + 0.4 && !c.hits.has(q)) { c.hits.add(q); strike(q, 1, 'BOING!', { stun: 0.6 }, { x: fx, z: fz }); } } if (k > 0.6) c.obj.userData.noseT = 0.27; }, c => { c.obj.userData.noseT = 0.27; }],
    quixote: [12, 1.6, (c, m) => { c.dir = flat(c, m); c.obj.userData.level = 1; }, (c, k, dt) => { const e = { x: c.x + c.dir.x * 11 * dt, z: c.z + c.dir.z * 11 * dt }; W.collide(e, 0.5); c.x = e.x; c.z = e.z; c.y = Math.abs(Math.sin(k * 14)) * 0.3; c.v = 8; c.obj.rotation.y = Math.atan2(-c.dir.x, -c.dir.z); for (const m of foesNear(c.x + c.dir.x, c.z + c.dir.z, 1.9)) if (!c.hits.has(m)) { c.hits.add(m); strike(m, 1.5, 'FOR DULCINEA!', { stun: 1, knock: m.blot ? 0 : 6 }, c.dir); } }, c => { c.obj.userData.level = 0; c.v = 0; }],
    tin: [2.2, 1.3, null, (c, k, dt) => { c.obj.rotation.y += dt * 13; c.obj.userData.over = p => { p.aR[0] = 1.5; p.aR[1] = 0.6; p.aL[0] = 0.6; p.aL[1] = 1.2; }; for (const m of foesNear(c.x, c.z, 2.9)) if (!c.hits.has(m)) { c.hits.add(m); strike(m, 1.2, 'PARDON ME!', { stun: 0.7 }, flat(c, m)); } }, c => { c.obj.userData.over = null; }],
    yaga: [9, 1.5, c => { c.obj.userData.mortar.visible = true; }, (c, k, dt, m) => { c.y = Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5) * 1.5 * (k > 0.8 ? (1 - k) * 5 : 1); c.obj.userData.over = p => { p.aR[0] = 2.2 + Math.sin(k * 20) * 0.4; }; if (k > 0.5 && !c.did) { c.did = 1; const y = m.obj.position.y + 1; W.burst(m.x, y, m.z, m.blot ? '✨' : '🐸', m.blot ? 6 : 2, { spread: 1.6, up: 4 }); W.pop(m.x, y + 1.4, m.z, m.blot ? 'HEX!' : 'RIBBIT!', '#7ad04a', 1); strike(m, m.blot ? 1.4 : 7, 'HEX!', { stun: 2, knock: 0 }, flat(c, m)); } }, c => { c.obj.userData.mortar.visible = false; c.obj.userData.over = null; }],
  };
  function endMove(c) { if (!c.mv) return; const m = MOVE[c.who]; if (m[4]) m[4](c); c.mv = null; c.y = 0; c.cd = rnd(TU.every[0], TU.every[1]); }
  function fightTick(c, dt, centre) {
    const M = MOVE[c.who]; c.cd -= dt; let v = 0;
    if (c.mv) { c.mv.t += dt; const k = Math.min(1, c.mv.t / M[1]); M[3](c, k, dt, c.mv.m); v = c.v || 0; if (k >= 1) endMove(c); }
    else {
      let foe = null, bd = TU.reach; for (const m of F.monsters) if (m.ink && !m.dead) { const d = dist(m, c) + (crew.some(q => q !== c && q.mv && q.mv.m === m) ? 6 : 0); if (d < bd) { bd = d; foe = m; } }
      if (!foe) { if (dist(c, centre) > 7) { v = 3; step(c, centre, v, dt); } }
      else if (dist(c, foe) > M[0] + (foe.blot ? foe.r : 0)) { v = 4.6; step(c, foe, v, dt); }
      else { face(c, foe); if (c.cd <= 0) { c.mv = { t: 0, m: foe }; c.did = 0; c.hits = new Set(); if (M[2]) M[2](c, foe); if (Math.random() < 0.55) bark(c.who, c.obj); } }
    }
    for (const q of crew) if (q !== c && !c.mv) { const d = dist(c, q); if (d < 1.3 && d > 0.01) { c.x += (c.x - q.x) / d * dt * 1.6; c.z += (c.z - q.z) / d * dt * 1.6; } }
    put(c); animate(c.obj, v, dt, null);
  }
  function spawnFoe(centre, w, boss) {
    const q = W.randomWalkSpot(centre.x, centre.z, boss ? 9 : 11, boss ? 18 : 27, (x, z) => W.clearAt(x, z, boss ? 2 : 0.8)) || W.randomWalkSpot(centre.x, centre.z, 8, 30); if (!q) return null;
    const k = boss ? w.boss : pick(w.list), b = D.MONSTERS[k[0]]; if (!b) return null;
    const def = Object.assign({}, b, { n: k[1], e: '🖋️' }); if (boss) Object.assign(def, { boss: false, gem: false, hp: b.hp * TU.blotHp, coins: [20, 26] });
    const m = F.spawnMonster(k[0], q.x, q.z, { def, event: 900, aggro: 44, ink: true, blot: !!boss, size: boss ? TU.blotSize : b.size || 1 }); if (!m) return null;
    W.tintFoe(m.obj, 'ink', INK, B.INK[3]); if (boss) blotBody(m.obj); W.burst(q.x, m.obj.position.y + 0.4, q.z, '💧', boss ? 14 : 5, { spread: boss ? 4 : 1.8, up: 3 });
    return m;
  }
  // The Great Blot: our own sculpted one in place of the borrowed slime, as soon as its pack is here. Its body leans, its arms reach, it blinks.
  function blotBody(o) {
    W.onPiece('s_tl_blot', () => {
      const u = o.userData, b = u.body; if (!b || u.blot) return; const g = new THREE.Group(), part = (n, x, y, z, sx) => { const q = shape(n, m => ball(m, 0x252c66, 0, 0, 0, 0.1)); q.position.set(x, y, z); q.scale.x = sx || 1; g.add(q); return q; };
      for (const c of b.children) c.visible = false; u.blot = { g, body: part('blot', 0, 0, 0), arms: [-1, 1].map(s => part('blotA', s * 0.92, 1.55, -0.1, s)), lids: part('blotE', 0, 0, 0), t: 0, blink: 2, x: null }; b.add(g); blotTick(o, 0);
    });
  }
  function blotTick(o, dt) {
    const u = o.userData, q = u.blot; if (!q) return; const t = q.t += dt, p = o.position, v = q.x == null || !dt ? 0 : Math.min(4, Math.hypot(p.x - q.x, p.z - q.z) / dt); q.x = p.x; q.z = p.z; q.v = ease(q.v || 0, v, Math.min(1, dt * 5)); const m = Math.min(1, q.v / 2), hit = u.act === 'wind' ? 1 : 0; q.w = ease(q.w || 0, hit, Math.min(1, dt * 7));
    const s = 1 + Math.sin(t * 2.4) * 0.03 + Math.abs(Math.sin(t * 5)) * 0.05 * m + q.w * 0.07; q.g.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); q.g.rotation.z = Math.sin(t * 1.7) * 0.035 + Math.sin(t * 5) * 0.05 * m; q.g.rotation.x = -0.06 * m + 0.1 * q.w;
    q.arms.forEach((a, i) => { const d = i ? 1 : -1; a.rotation.x = Math.sin(t * 2.4 + i * 1.3) * 0.12 + Math.sin(t * 5 + i * 3.14) * 0.3 * m + q.w * 1.5; a.rotation.z = d * (0.08 + Math.sin(t * 2.4 - 0.6) * 0.07 + q.w * 0.35); });
    q.blink -= dt; if (q.blink < 0) q.blink = rnd(2, 5); q.lids.visible = q.blink < 0.14;
  }
  T.blot = blotBody; T.blotTick = blotTick; T.animate = animate; T.hutTick = hutTick; T.giantTick = giantTick;
  const fieldOf = ms => { const s = store(), q = ms && ms.tg || s.field; return q && q.lat != null ? G.xz(q) : P(); };
  const store = () => save().tale || (save().tale = {});
  async function talk(raw) { api.setBusy(true); try { if (G.cine) await G.cine.play({ who: 'alice', raw, ctx: {}, kind: 'scene' }); else await U.dialog({ who: 'alice', lines: raw }); } finally { api.setBusy(false); } }
  let warm = false;
  function warmInk(w) {   // the ink figments' shaders are built while everybody talks, not in the fight
    if (warm || testing()) return; warm = true;
    const g = new THREE.Group(); for (const k of B.WAVES.flatMap(x => x.list.map(y => y[0]).concat(x.boss ? [x.boss[0]] : []))) { try { if (W.needMonster) W.needMonster(k); const o = W.monster(k); W.tintFoe(o, 'ink', INK, B.INK[3]); g.add(o); } catch (e) { /* it is built when it is needed */ } }
    g.position.set(P().x, -60, P().z); W.scene.add(g); Promise.resolve(W.preUpload && W.preUpload(g)).catch(() => {}).then(() => W.removeObj(g));
  }
  S.ACTS.war = {
    begin(id, st, ms) { ms.k = 0; ms.sc = 0; if (ms.tg) store().field = { lat: ms.tg.lat, lon: ms.tg.lon }; },
    step(id, st, ms, dt) {
      const r = R(id), c = fieldOf(ms), p = P(), w = B.WAVES[st.wave - 1], d = dist(c, p);
      r.list = r.list || [];
      if (!ms.sc) {
        if (d > (st.wave === 1 ? 22 : 60) || r.talk || !G.playerOnFoot()) return;
        r.talk = 1; warmInk(); stand(B.cast());
        talk(st.scene).then(() => { if (!alive || save().m[id] !== ms) return; ms.sc = 1; G.dirty(); U.banner('🖋️ ' + ['The first wave', 'The second wave', 'The third wave'][st.wave - 1], ['Small, wet and badly spelled.', 'They have stopped using commas.', 'Mind the big one. It only wants to be read.'][st.wave - 1], 'fail'); if (G.sfx.bonk && G.hero) G.hero.word('HOLD THE PAGE!', 'gold'); });
        return;
      }
      if (d > 95) { if (r.list.length) { r.list.forEach(m => { if (!m.dead) F.removeMonster(m, true); }); r.list = []; r.boss = null; U.toast('🖋️ They wait for you in the park. So do your friends.'); } return; }   // you woke up at home: it goes on when you are back
      if (B.cast().some(q => !mate(q))) B.cast().forEach((q, i) => { if (!mate(q)) { const a = i * 0.8, s = W.nearestWalk(c.x + Math.cos(a) * 6, c.z + Math.sin(a) * 6, 25) || c; join(q, s.x, s.z); } });
      r.list = r.list.filter(m => { if (m.dead) { ms.k++; if (m.blot) r.won = 1; W.colorWave(m.x, m.z, { max: m.blot ? 700 : 60, life: m.blot ? 4 : 1.6 }); G.dirty(); return false; } return F.monsters.includes(m); });
      const total = st.n - (w.boss ? 1 : 0); r.cd = (r.cd || 0) - dt;
      if (w.boss && !r.won && !(r.boss && F.monsters.includes(r.boss)) && ms.k >= 3 && r.cd <= 0) { r.boss = spawnFoe(c, w, true); r.cd = 1.5; if (r.boss) { r.list.push(r.boss); U.banner('🖋️ The Great Blot', 'It is trying to say something. It comes out as ink.', 'fail'); } }
      const small = r.list.filter(m => !m.blot).length, more = w.boss ? (r.won ? 0 : ms.k < 3 ? 3 - ms.k - small : r.boss && small < 3 ? 1 : 0) : total - ms.k - small;
      if (more > 0 && r.list.length < w.alive && r.cd <= 0 && !U.isOpen()) { const m = spawnFoe(c, w); r.cd = 0.55; if (m) r.list.push(m); }
      r.fight = 1; if (r.boss) blotTick(r.boss.obj, dt);
      if (w.boss ? r.won : ms.k >= st.n) {
        for (const m of r.list) if (!m.dead) F.removeMonster(m, true); r.list = []; crew.forEach(endMove);
        if (w.boss) {   // a breath, then everybody round the little page that was inside it, right in front of you
          r.over = (r.over || 0) + dt; if (r.over < 2.2) return; stand(B.cast()); const f = W.player.face || 0; let s = { x: p.x - Math.sin(f) * 2.3, z: p.z - Math.cos(f) * 2.3 }; if (!W.clearAt(s.x, s.z, 0.35)) s = W.nearestWalk(s.x, s.z, 12) || s; const q = join('blank', s.x, s.z); face(q, p); U.toast('📄 ' + B.HURRAH); }
        return true;
      }
    },
    goal(id, st, ms) { const r = R(id), c = fieldOf(ms); if (r.boss && !r.boss.dead && ms.sc) return { x: r.boss.x, z: r.boss.z, label: 'The Great Blot', e: '🖋️' }; let q = null, bd = 60; for (const m of r.list || []) { const d = dist(m, P()); if (!m.dead && d < bd) { bd = d; q = m; } } return q ? { x: q.x, z: q.z, label: q.def.n, e: '🖋️' } : { x: c.x, z: c.z, label: 'the park', e: '📖' }; },
    left(id, st, ms) { return B.WAVES[st.wave - 1].boss ? 1 : Math.max(0, st.n - (ms.k || 0)); },
    end(id) { const r = R(id); (r.list || []).forEach(m => { if (!m.dead) F.removeMonster(m, true); }); r.list = []; crew.forEach(endMove); },
  };
  function crewTick(dt, paused) {
    const m = save().m[B.WAR], on = m && m.s === 'active', q = on && G.curStep(B.WAR), r = S.run[B.WAR], c = on ? fieldOf(m) : null, fight = r && r.fight && q && q.act === 'war' && !paused && !U.isOpen();
    if (!on) { T.late = (T.late || 0) + (paused ? 0 : dt); } else T.late = 0;
    for (const a of crew.slice()) {
      if (a.solo) continue;
      if (dist(a, P()) > 170 || (!on && T.late > 25)) { endMove(a); leave(a, dist(a, P()) > 60); continue; }
      if (a.obj.userData.cine) continue;
      if (fight && a.who !== 'blank') fightTick(a, dt, c);
      else { if (a.mv) endMove(a); if (dist(a, P()) < 14 && !paused) face(a, P()); put(a); animate(a.obj, 0, dt, !on && T.late < 12 && a.who !== 'blank' ? 'cheer' : null); }
    }
  }

  // ------------------------------------------------------------------ Don Quixote's giants: big fans. Fast = the wind pushes you off, slow = now
  function giantModel() {
    const g = new THREE.Group(), b = g.b = new THREE.Group(); g.add(b); b.add(shape('giant', m => {
      const A = 0xdad6c8, A2 = 0xb3aea0; lathe(m, A2, [[0, 0], [0.95, 0], [0.98, 0.18], [0.7, 0.3], [0, 0.3]]); lathe(m, A, [[0.66, 0.25], [0.6, 1.4], [0.46, 3.1], [0.5, 3.3], [0.44, 3.75], [0.2, 4.0], [0, 4.02]]); for (const y of [1.1, 2.1, 3.12]) ring(m, A2, 0.64 - y * 0.055, 0.035, 0, y, 0, 1.57);
      for (const s of [-1, 1]) { ball(m, 0xfffdf6, s * 0.17, 2.78, -0.43, 0.24, 0.24, 0.14); ball(m, 0x24222b, s * 0.15, 2.76, -0.5, 0.1, 0.12, 0.06); brow(m, 0x5a4632, s * 0.18, 2.96, -0.46, 0.32, s * 0.4); } for (let i = 0; i < 4; i++) m.box(0.5 - i * 0.05, 0.05, 0.06, 0x5f5a50, 0, 2.4 - i * 0.1, -0.5 - i * 0.006, -0.3); m.box(0.34, 0.2, 0.03, 0xe5b84a, 0, 1.45, -0.6); m.box(0.24, 0.03, 0.04, 0x24222b, 0, 1.47, -0.61); limb(m, A2, [0, 3.55, -0.35], [0, 3.55, -0.85], 0.12, 0.1); }));
    const sail = g.sail = new THREE.Group(); sail.position.set(0, 3.55, -0.9); g.lids = shape('giantlid', m => { for (const s of [-1, 1]) ball(m, 0xcfc8b4, s * 0.19, 2.79, -0.45, 0.28, 0.28, 0.2); }); g.lids.visible = false; b.add(g.lids); sail.add(shape('giantsail', m => { ball(m, 0xc8322c, 0, 0, -0.05, 0.4, 0.4, 0.3); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = -Math.sin(a), y = Math.cos(a); limb(m, 0x8a5a34, [0, 0, 0], [x * 2.3, y * 2.3, 0], 0.05, 0.035); m.add(W.GEO.BOX, 0xf6efdd, x * 1.4 + y * 0.26, y * 1.4 - x * 0.26, 0.02, 0, 0.16, a, 0.5, 1.7, 0.03); for (let k = 0; k < 4; k++) m.add(W.GEO.BOX, 0xb98a55, x * (0.75 + k * 0.42) + y * 0.26, y * (0.75 + k * 0.42) - x * 0.26, -0.015, 0, 0.16, a, 0.52, 0.035, 0.035); } })); b.add(sail);
    return g;
  }
  function giantTick(g, dt) {   // leans into its own wind with its chest out; then it is out of breath
    const o = g.obj, b = o.b, u = o.userData, k = Math.min(1, dt * 4), t = u.t = (u.t || Math.random() * 9) + dt, f = u.f = (u.f || 0) + ((g.fast ? 1 : 0) - (u.f || 0)) * k; g.shake = Math.max(0, (g.shake || 0) - dt * 2);
    const q = 1 + 0.03 * f + Math.sin(t * (f > 0.5 ? 2 : 5)) * (0.008 + 0.014 * (1 - f)) - 0.025 * (1 - f); b.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    b.rotation.x = -0.09 * f + 0.05 * (1 - f) * Math.sin(t * 1.3) + 0.1 * g.shake; b.rotation.z = Math.sin(t * 1.1) * 0.02 + Math.sin(t * 38) * 0.05 * g.shake; b.rotation.y = Math.sin(t * 0.8) * 0.06;
    u.blink = (u.blink == null ? 2 : u.blink) - dt; if (u.blink < 0) u.blink = rnd(1.5, 4); o.lids.visible = u.blink < 0.13 || g.shake > 0.55;
  }
  S.ACTS.giants = {
    begin(id, st, ms) { ms.k = 0; },
    step(id, st, ms, dt) {
      const r = R(id), c = ms.tg && G.xz(ms.tg), p = P(); if (!c) return; if (dist(c, p) > 75) return;
      if (!r.list) { r.list = []; for (let i = ms.k; i < st.n; i++) { const q = W.randomWalkSpot(c.x, c.z, 4, 34, (x, z) => W.clearAt(x, z, 1.5) && !W.onStreet(x, z) && r.list.every(o => Math.hypot(o.x - x, o.z - z) > 9)) || W.nearestWalk(c.x + i * 9, c.z, 40) || c, o = giantModel(); o.scale.setScalar(0.92); o.position.set(q.x, W.standAt(q.x, q.z) - 0.05, q.z); W.scene.add(o); r.list.push({ x: q.x, z: q.z, obj: o, hp: TU.giantHits, t: rnd(0, 2), v: 3, stun: 0 }); }
        const q = W.nearestWalk(c.x + 2, c.z + 3, 20) || c; r.don = join('quixote', q.x, q.z); r.don.solo = 1; r.cd = 5; }
      const don = r.don; r.cd -= dt; let v = 0;
      for (const g of r.list) {
        if (g.fall) { g.fall += dt; g.obj.rotation.x = Math.min(1.5, g.fall * g.fall * 2.2); if (g.fall > 0.84 && !g.puff) { g.puff = 1; W.burst(g.x, g.obj.position.y + 0.6, g.z, '💨', 12, { spread: 5, up: 2 }); W.burst(g.x, g.obj.position.y + 1, g.z, '🧺', 3, { spread: 3, up: 4 }); } if (g.fall > 3.2) g.obj.scale.multiplyScalar(Math.max(0.01, 1 - dt * 5)); continue; }
        g.t += dt; const per = TU.giantFast + TU.giantSlow, f = g.t % per, d = dist(g, p); g.fast = f < TU.giantFast && g.stun <= 0; g.stun -= dt;
        g.v += ((g.fast ? 11 : 0.7) - g.v) * Math.min(1, dt * 3.5); giantTick(g, dt); g.obj.sail.rotation.z += g.v * dt; if (d < 30) { const a = Math.atan2(g.x - p.x, g.z - p.z); let q = a - g.obj.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); g.obj.rotation.y += q * Math.min(1, dt * 1.6); }
        if (g.fast && d < 6.5 && G.playerOnFoot() && !U.isOpen()) { const k = (1 - d / 6.5) * 6.5 * dt, n = flat(g, p), e = { x: p.x + n.x * k, z: p.z + n.z * k }; if (W.clearAt(e.x, e.z, 0.4)) { p.x = e.x; p.z = e.z; } if (Math.random() < dt * 7) W.burst(p.x, p.y + 1, p.z, '🍃', 1, { spread: 3, up: 1 }); }
        if (g.fast && !g.was && d < 14) W.pop(g.x, g.obj.position.y + 4.6, g.z, 'WHOOOSH!', '#8fd3ff', 1); if (!g.fast && g.was && d < 14) W.pop(g.x, g.obj.position.y + 4.6, g.z, 'phew...', '#ffc21f', 1); g.was = g.fast;
      }
      const up = r.list.filter(g => !g.fall), tg = up.sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (tg && !don.obj.userData.cine) {
        if (don.go) { don.go += dt; v = 7; don.obj.userData.level = 1; step(don, tg, 7.5, dt); don.y = Math.abs(Math.sin(don.go * 9)) * 0.2; if (dist(don, tg) < 1.9) { if (tg.fast) { W.pop(don.x, don.obj.position.y + 2.2, don.z, 'CLANG!', '#cfc9de', 1); } else S.ACTS.giants.blow(id, tg, 0.5, don); don.go = 0; don.back = 0.7; } else if (don.go > 4) don.go = 0; }
        else if (don.back > 0) { don.back -= dt; const n = flat(tg, don), e = { x: don.x + n.x * 6 * dt, z: don.z + n.z * 6 * dt }; W.collide(e, 0.4); don.x = e.x; don.z = e.z; don.y = Math.sin(clamp(don.back / 0.7, 0, 1) * Math.PI) * 0.9; }
        else { don.y = 0; don.obj.userData.level = 0; if (dist(don, tg) > 9) { v = 3; step(don, tg, 3, dt); } else face(don, tg); if (r.cd <= 0 && dist(tg, p) < 16) { r.cd = rnd(6, 9); don.go = 0.01; bark('quixote', don.obj); } }
      }
      put(don); animate(don.obj, v, dt, null);
      if (ms.k >= st.n && r.list.every(g => !g.fall || g.fall > 1.6)) { don.solo = 0; don.obj.userData.level = 0; return true; }
    },
    blow(id, g, k, from) { const ms = save().m[id]; g.hp -= k; g.v = 5; g.shake = 1; if (W.hitFlash) W.hitFlash(g.obj, 1, flat(from, g)); W.burst(g.x, g.obj.position.y + 1.4, g.z, '🔩', 4, { spread: 2.5, up: 3 }); W.pop(g.x, g.obj.position.y + 3, g.z, g.hp <= 0 ? 'TIMBER!' : 'CRACK!', '#ffc21f', 1); if (g.hp <= 0) { g.fall = 0.01; ms.k++; G.dirty(); if (ms.k < 3) U.feed('🌀', ['', 'One giant down. He says he helped.', 'Two! The last one looks worried.'][ms.k]); } },
    hit(id, p, f, reach) { const r = R(id); for (const g of r.list || []) { if (g.fall) continue; const d = dist(g, p); if (d > reach + 1.5 || (d > 1.6 && ((g.x - p.x) * f.x + (g.z - p.z) * f.z) / d < 0.3)) continue; if (g.fast) { W.pop(g.x, g.obj.position.y + 3, g.z, 'TOO FAST! WAIT...', '#8fd3ff', 0.9); G.sfx.swing(); } else { G.sfx.bonk(); S.ACTS.giants.blow(id, g, 1, p); } return true; } return false; },
    goal(id, st, ms) { const r = R(id), c = ms.tg && G.xz(ms.tg), g = (r.list || []).filter(q => !q.fall).sort((a, b) => dist(a, P()) - dist(b, P()))[0]; return g ? { x: g.x, z: g.z, label: 'a giant', e: '🌀' } : c && { x: c.x, z: c.z, label: ms.tg.name, e: '🐴' }; },
    left: (id, st, ms) => Math.max(0, st.n - (ms.k || 0)),
    end(id) { const r = R(id); (r.list || []).forEach(g => W.removeObj(g.obj)); r.list = null; if (r.don) { r.don.solo = 0; T.late = 15; } },
  };

  // ------------------------------------------------------------------ Baba Yaga's hut: it runs, gets tired, and you tag it three times
  function hutModel() {
    const g = new THREE.Group(), b = g.b = new THREE.Group(); g.add(b);
    b.add(shape('hut', m => {
      const L = 0x8a6038, L2 = 0x6e4a2a; for (let i = 0; i < 6; i++) { const y = 0.12 + i * 0.22; for (const s of [-1, 1]) { limb(m, i % 2 ? L : L2, [-0.95, y, s * 0.72], [0.95, y, s * 0.72], 0.115, 0.115); limb(m, i % 2 ? L2 : L, [s * 0.82, y, -0.85], [s * 0.82, y, 0.85], 0.115, 0.115); } } m.box(1.6, 0.14, 1.4, L2, 0, 0, 0); m.box(1.5, 1.3, 1.36, 0x4a3220, 0, 0.7, 0);
      for (const s of [-1, 1]) m.add(W.GEO.BOX, 0xb98f45, s * 0.58, 1.75, 0, 0, 0, s * -0.86, 1.5, 0.16, 2.05); for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, z = -0.95 + (i >> 1) * 0.19; limb(m, i % 3 ? 0xcaa556 : 0xa88038, [s * 0.12, 2.25, z], [s * 1.08, 1.17, z + 0.03], 0.055, 0.03); } limb(m, 0x6e4a2a, [0, 2.28, -1.1], [0, 2.28, 1.1], 0.07, 0.07);
      m.add(new THREE.ConeGeometry(0.62, 0.8, 3), L2, 0, 1.68, -0.72, 0, 0, 0, 1.1, 1, 0.12); m.box(0.24, 0.6, 0.24, 0x9a8f86, 0.45, 2.2, 0.35); ring(m, 0x7a7068, 0.13, 0.03, 0.45, 2.52, 0.35, 1.57);
      for (const s of [-1, 1]) { m.box(0.42, 0.44, 0.06, 0xd8574a, s * 0.46, 0.85, -0.86); m.box(0.32, 0.34, 0.07, 0xffd97a, s * 0.46, 0.85, -0.875); ball(m, 0x3a2418, s * 0.44, 0.83, -0.92, 0.13, 0.16, 0.05); } m.add(BALL, 0x5a2a1c, 0, 0.42, -0.86, 0, 0, 0, 0.42, 0.62, 0.08); ball(m, 0xe0b45a, 0.12, 0.42, -0.91, 0.06); }));
    g.feet = []; g.legs = [-1, 1].map(s => {   // the hip, then the hock
      const l = new THREE.Group(), q = new THREE.Group(), Y = 0xe0a83a; l.position.set(s * 0.45, 1.35, 0); l.add(shape('hutleg', m => { ball(m, 0xc98f3a, 0, 0, 0, 0.5, 0.55, 0.55); limb(m, 0xc98f3a, [0, -0.05, 0], [0, -0.5, 0.16], 0.17, 0.1); })); q.position.set(0, -0.5, 0.16);
      q.add(shape('hutfoot', m => { limb(m, Y, [0, 0, 0], [0, -0.7, -0.14], 0.075, 0.06); for (const a of [-0.55, 0, 0.55]) { limb(m, Y, [0, -0.74, -0.16], [Math.sin(a) * 0.45, -0.8, -0.16 - Math.cos(a) * 0.45], 0.06, 0.045); m.add(new THREE.ConeGeometry(0.04, 0.12, 8), 0x3a2a22, Math.sin(a) * 0.52, -0.81, -0.16 - Math.cos(a) * 0.52, -1.57, 0, 0); } limb(m, Y, [0, -0.74, -0.16], [0, -0.8, 0.1], 0.05, 0.035); })); l.add(q); g.feet.push(q); g.add(l); return l; });
    g.shut = [-1, 1].map(s => { const q = new THREE.Group(), o = shape('hutshut', m => m.box(0.38, 0.44, 0.04, 0x5f8f86, 0.19, 0, 0)); q.position.set(s * 0.7, 0.86, -0.9); o.scale.x = s; q.add(o); q.rotation.y = s * 0.85; b.add(q); return q; });   // its eyelids
    g.puffs = [0, 1, 2].map(() => { const o = shape('hutpuff', m => { ball(m, 0xe9e6e6, 0, 0, 0, 0.26); ball(m, 0xf4f2f0, 0.1, 0.04, 0, 0.18); }); o.castShadow = false; b.add(o); return o; });
    b.position.y = 1.45; hutTick(g, 0, 0, 0, 0); return g;
  }
  function hutTick(g, dt, v, ph, mood) {   // legs like a hen's, shutters that blink, smoke that trails behind. mood: 0 awake, 1 tired, 2 caught (it sits)
    const u = g.userData, t = u.t = (u.t || 0) + dt, m = Math.min(1, v), sit = mood === 2 ? 1 : 0; u.sit = ease(u.sit || 0, sit, Math.min(1, dt * 5)); u.lid = u.lid || 0; u.blink = (u.blink == null ? 1.5 : u.blink) - dt; if (u.blink < -0.16) u.blink = rnd(1.6, 4);
    [-1, 1].forEach((s, i) => { const a = Math.sin(ph) * -s, up = Math.max(0, Math.cos(ph) * -s); if (mood !== 2) g.legs[i].rotation.x = a * 0.62 * m + up * 0.35 * m; g.feet[i].rotation.x = mood === 2 ? 0.2 * u.sit : -(a * 0.62 + up * 0.35) * m - up * 0.75 * m; });   // the foot stays flat until it is lifted
    if (mood !== 2) g.b.rotation.z = v ? Math.sin(ph) * 0.07 * m : Math.sin(t * 5) * (mood ? 0.03 : 0.012);
    u.lid = ease(u.lid, u.blink < 0 ? 1 : mood ? 0.42 + Math.sin(t * 2.2) * 0.1 : 0, Math.min(1, dt * 22)); g.shut.forEach((q, i) => { q.rotation.y = (i ? 1 : -1) * (0.85 + u.lid * 1.95 + Math.sin(ph * 2 + i) * 0.12 * m); });
    g.puffs.forEach((o, i) => { const k = (t * (0.3 + 0.1 * m) + i / 3) % 1; o.position.set(0.46 + Math.sin(k * 5 + i) * 0.1, 2.6 + k * 1.15, 0.35 + k * (0.15 + v * 0.16)); o.scale.setScalar(Math.max(0.01, Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.02)), 0.6) * (0.45 + k * 0.9))); o.rotation.y = i * 2 + t * 0.4; });
  }
  T.hut = hutModel; T.giant = giantModel;
  S.ACTS.hut = {
    begin(id, st, ms) { ms.k = 0; },
    step(id, st, ms, dt) {
      const r = R(id), c = ms.tg && G.xz(ms.tg), p = P(); if (!c) return;
      if (!r.obj) { if (dist(c, p) > 60) return; const q = W.nearestWalk(c.x, c.z, 30) || c; r.obj = hutModel(); W.scene.add(r.obj); Object.assign(r, { x: q.x, z: q.z, rest: 1.5, run: 0, ph: 0, hop: 0, t: 0 }); say('yaga', r.obj, 'Bawk?', 2); }
      r.t += dt; const d = dist(r, p); let v = 0;
      if (d > 120) { const q = W.randomWalkSpot(p.x, p.z, 20, 40); if (q) { r.x = q.x; r.z = q.z; r.to = null; } }
      r.hop = Math.max(0, r.hop - dt * 1.5);
      r.safe = (r.safe || 0) - dt;
      if (d < 3.3 && !r.sit && r.safe <= 0 && G.playerOnFoot()) {
        ms.k++; G.dirty(); r.hop = 1; r.safe = 1.8; W.burst(r.x, r.obj.position.y + 2, r.z, '🪶', 9, { spread: 3, up: 4 }); G.sfx.coin && G.sfx.coin(); W.pop(r.x, r.obj.position.y + 4, r.z, ms.k >= st.n ? 'CAUGHT!' : 'BA-GAWK!', '#ffc21f', 1.2);
        if (ms.k >= st.n) { r.sit = 0.01; } else { U.toast(ms.k === 1 ? '🛖 Nearly! It hopped clean over you. It gets tired: wait for it to sit.' : '🛖 It has started to enjoy this.'); r.rest = 0; r.run = TU.hutTired + 2; r.to = null; }
      }
      if (r.sit) { r.sit += dt; r.obj.b.position.y = ease(1.45, 0.55, r.sit * 1.6); r.obj.legs.forEach(l => { l.rotation.x = ease(0, 1.25, r.sit * 1.6); l.position.y = ease(1.35, 0.55, r.sit * 1.6); }); if (r.sit > 1.8) return true; }
      else if (r.rest > 0) { r.rest -= dt; if (d < 11 && r.rest < TU.hutTired * 0.35) r.rest = 0; if (r.rest <= 0) { r.run = rnd(3.4, 4.8); r.to = null; } }
      else {
        r.run -= dt; if (!r.to || dist(r, r.to) < 1.5 || r.stuck > 0.6) { r.stuck = 0; const n = flat(p, r); let best = null, bs = -9; for (let i = 0; i < 9; i++) { const q = W.randomWalkSpot(r.x, r.z, 8, 26); if (!q) continue; const s = ((q.x - r.x) * n.x + (q.z - r.z) * n.z) / (dist(q, r) || 1) - W.houseBetween(r.x, r.z, q.x, q.z) * 2; if (s > bs) { bs = s; best = q; } } r.to = best || r.to; }
        if (r.to) { v = TU.hutSpeed * (r.safe > 0 ? 1.6 : 1); const l = dist(r, r.to) || 1, e = { x: r.x + (r.to.x - r.x) / l * v * dt, z: r.z + (r.to.z - r.z) / l * v * dt }; W.collide(e, 0.9); const mv = Math.hypot(e.x - r.x, e.z - r.z); r.stuck = mv < v * dt * 0.3 ? (r.stuck || 0) + dt : 0; let a = Math.atan2(r.x - r.to.x, r.z - r.to.z) - r.obj.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); r.obj.rotation.y += a * Math.min(1, dt * 7); r.x = e.x; r.z = e.z; }
        if (r.run <= 0) { r.rest = TU.hutTired; W.pop(r.x, r.obj.position.y + 4, r.z, 'huff... huff...', '#ffffff', 0.9); }
      }
      r.ph += v * dt * 1.5; hutTick(r.obj, dt, v, r.ph, r.sit ? 2 : r.rest > 0 ? 1 : 0); if (!r.sit) { r.obj.b.rotation.x = v ? Math.sin(r.ph * 2) * 0.06 : 0; r.obj.b.position.y = 1.45 + Math.abs(Math.cos(r.ph)) * 0.16 * Math.min(1, v); }
      r.obj.position.set(r.x, W.standAt(r.x, r.z) + Math.sin(r.hop * Math.PI) * 2.6, r.z);
    },
    goal(id, st, ms) { const r = R(id), c = ms.tg && G.xz(ms.tg); return r.obj ? { x: r.x, z: r.z, label: 'the hut', e: '🛖' } : c && { x: c.x, z: c.z, label: ms.tg.name, e: '🛖' }; },
    left: (id, st, ms) => Math.max(0, st.n - (ms.k || 0)),
    end(id) { const r = R(id); if (r.obj) { W.burst(r.x, r.obj.position.y + 1.5, r.z, '🪶', 8, { spread: 3, up: 3 }); W.removeObj(r.obj); r.obj = null; } },
  };

  // ------------------------------------------------------------------ the look of whoever you are helping (over your own style)
  let lookId = null, lookK = 0; T.preview = null;
  const wantLook = () => { if (T.preview) return T.preview; const m = save().track && G.MISSION[save().track], ms = m && save().m[m.id]; return m && m.tale && ms && ms.s === 'active' && !G.dreaming() ? (m.id === B.WAR ? 'blank' : m.giver) : null; };
  function lookTick(dt) {
    const L = W.post && W.post.tale; if (!L) return; const want = wantLook();
    if (want !== lookId) { lookK -= dt / B.LOOK_IN * 1.6; if (lookK <= 0) { lookK = 0; lookId = want; } } else if (lookId) lookK = Math.min(1, lookK + dt / B.LOOK_IN);
    const k = lookK * lookK * (3 - 2 * lookK); L.set(lookId, k * B.LOOK_K); T.look = { id: L.id, k: L.id ? L.k : 0 };
  }

  // ------------------------------------------------------------------ now and then
  const allDone = () => B.cast().every(w => save().m['tl-' + w] && save().m['tl-' + w].s === 'done');
  T.onMission = m => { if (!m.tale || m.id === B.WAR) return; const n = B.cast().filter(w => save().m['tl-' + w] && save().m['tl-' + w].s === 'done').length; if (allDone()) T.soon = 5; else U.feed('📖', n + ' of ' + B.cast().length + ' back on their feet'); };
  T.tick = function (dt, paused) {
    if (!alive) return; frame++; saidT -= dt;
    if (T.soon > 0 && !paused && !U.isOpen()) { T.soon -= dt; if (T.soon <= 0) { U.banner('📖 The book turns its own page', 'Everybody has been helped. One page is left, at the very back, and it is not empty any more. Alice is at the library.', 'done'); if (G.sfx.done) G.sfx.done(); } }
    if (said) { if (said.h.ended()) { said.obj.userData.shout = 0; said = null; } else said.obj.userData.shout = said.h.env(); }
    lookTick(dt); crewTick(dt, paused);
    slowT -= dt; if (slowT <= 0) { slowT = 1;
      for (const g of T.figs) if (!g.parent && frame - (g.userData.anF || frame) > 600) T.figs.delete(g);
      const q = !paused && save().m['tl-toad'] && save().m['tl-toad'].s === 'active' && G.curStep('tl-toad'); if (q && q.key === 'carsmash' && W.ride().mode === 'drive') { T.ride = (T.ride || 5) - 1; if (T.ride <= 0) { T.ride = rnd(7, 12); bark('toad', W.avatar); } }
      if (!paused && !store().hi && save().m['tl-alice'] && save().m['tl-alice'].s === 'open' && !G.dreaming()) { store().hi = 1; if (G.hero) G.hero.ticker('There is a girl in the park arguing with a sundial. She says she fell out of a book.', 'Your neighbour', '📖'); } }
    for (const g of T.figs) if (g.parent && !g.userData.cine && g.userData.anF < frame - 1) animate(g, 0, dt, null);   // standing about in a scene
  };
  T.sample = () => { const g = new THREE.Group(); g.add(puppet('alice')); T.figs.clear(); return g; };
  T.destroy = () => { alive = false; if (VQ) VQ.stop(); for (const c of crew.slice()) leave(c, true); for (const a of ['war', 'giants', 'hut']) delete S.ACTS[a]; W.animate = animate0; W.mouth = mouth0; S.castObj = castObj0; G.actorOf = actorOf0; if (W.post && W.post.tale) W.post.tale.set(null); T.figs.clear(); };
  T.test = { FIG, crew, MOVE, join, leave, stand, spawnFoe, R, allDone, say, wantLook, strike, animate };
  return T;
}
window.CFTTale = { attach };
})();
