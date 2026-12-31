/* City Fun Time: three more villains and the odd machines (2026-12-29). The user: "Feel good inc is a great concept of someone pushing
   beige. Create 3 more villains like that with full story lines ... render more missions that allow the player to explore things."
   Words, cast, missions, numbers: cft-rogues-data.js. The takeovers, scenes and endings are cft-story.js; this file only ADDS to it:

   CFTRogues.attach(G, api)   by cft-game.js after G.story and G.super (it has no global of its own; everything lands in G.story)
   S.props[side]()   what stands in a taken street: care = a giant cone, green = a rented lawn, buzz = a buzzing pole; also 'machine'
   S.megas[kind]()   the last boss of each line, a MEGA figment (cft-camp spawnMega with def.make): cone, hedge, mast. userData.anim moves it
   S.ACTS (mission steps 'story'):
   - care:  unwrap  pop people out of bubble wrap (hit) · slow  walk without running or jumping · heist  carry boxes past the torches
            reckless  the Regulation: only silliness hurts it, never the same twice in a row
   - green: greener  the grass is always greener on the other patch · boxes  carry them across the street, both ways
            hedge  it grows while you look at it: stay close and look somewhere else
   - buzz:  heads  get people to look up (E) · streak  reach each pole in time · hold  do NOT press E · plugs  pull four plugs (E)
   - odd {way, power}: find an Odd Machine: prints / notes (a trail) · shy (walk backwards) · cat (follow it) · roof · trio (which one
            has the scratch) · doors (they lead somewhere else). It hands over a can: G.super.unlock(power)
   Tests: tools/live/roguestest.js (--rogues). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, THREE = W.THREE, S = G.story, T = D.STORY, L = T.ACTLINES, ACTS = S.ACTS, K = S.kit;
  const { shape, wash, body, front, R, word, shake } = K;
  const GEO = W.GEO, keep = W.keepGeo || (g => g);
  const save = () => G.save, P = () => W.player.pos;
  const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), gy = (x, z) => W.standAt(x, z);
  const synth = () => (G.chaos && G.chaos.synth) || { chirp() {}, noise() {} };
  const put = (r, o, x, z, y) => { o.position.set(x, y == null ? gy(x, z) : y, z); W.scene.add(o); (r.objs = r.objs || []).push(o); return o; };
  const drop = (r, o) => { W.removeObj(o); const i = (r.objs || []).indexOf(o); if (i >= 0) r.objs.splice(i, 1); };
  const clean = id => { const r = R(id); for (const o of r.objs || []) W.removeObj(o); r.objs = []; };
  const spot = (a, b, ok) => W.randomWalkSpot(P().x, P().z, a, b, (x, z) => W.clearAt(x, z, 0.8) && (!ok || ok(x, z)));
  const place = ms => ms.tg && G.xz(ms.tg);
  const _d = new THREE.Vector3();
  // how much you are looking at something: 1 = straight at it, -1 = it is behind the camera
  const looking = q => { W.camera.getWorldDirection(_d); const c = W.camera.position, dx = q.x - c.x, dz = q.z - c.z, l = Math.hypot(dx, dz) || 1, f = Math.hypot(_d.x, _d.z) || 1; return (dx * _d.x + dz * _d.z) / l / f; };

  // ------------------------------------------------------------------ shapes
  const hazard = (m, r0, r1, y, h, n) => m.add(new THREE.CylinderGeometry(r1, r0, h, n || 20, 1, true).toNonIndexed(), 0xffffff, 0, y, 0);
  S.props.care = function () {   // a traffic cone as tall as you, with an opinion
    const g = new THREE.Group();
    g.add(shape('bigcone', m => {
      m.box(1.35, 0.12, 1.35, 0xe85a10, 0, 0.06, 0); m.add(new THREE.CylinderGeometry(0.07, 0.5, 1.9, 24, 1).toNonIndexed(), 0xff7a1a, 0, 1.06, 0);
      hazard(m, 0.405, 0.32, 0.72, 0.34); hazard(m, 0.255, 0.185, 1.35, 0.3); m.add(GEO.SPHERE, 0xff7a1a, 0, 2.02, 0, 0, 0, 0, 0.15, 0.1, 0.15);
    }));
    const l = W.label('CAREFUL', { size: 44, height: 0.3, bg: '#ffffff', fg: '#ff5a00', border: '#1f1a3d' }); l.position.set(0, 2.45, 0); g.add(l);
    return g;
  };
  S.props.green = function () {   // four square metres of somebody else's better life
    const g = new THREE.Group();
    g.add(shape('rentlawn', m => {
      m.box(2.5, 0.07, 1.9, 0x35c435, 0, 0.05, 0);
      for (let i = 0; i < 130; i++) { const x = Math.sin(i * 12.9) * 43758.5, z = Math.sin(i * 78.2) * 43758.5, fx = x - Math.floor(x), fz = z - Math.floor(z); m.box(0.035, 0.16 + 0.08 * fx, 0.035, i % 3 ? 0x4fe04f : 0x2aa82a, -1.18 + fx * 2.36, 0.13, -0.88 + fz * 1.76, (fz - 0.5) * 0.5, 0, (fx - 0.5) * 0.5); }
      for (let i = 0; i < 9; i++) { m.box(0.11, 0.42, 0.04, 0xffffff, -1.16 + i * 0.29, 0.27, 0.9); m.add(GEO.CONE, 0xffffff, -1.16 + i * 0.29, 0.52, 0.9, 0, 0, 0, 0.12, 0.1, 0.05); }
      m.box(2.45, 0.05, 0.05, 0xffffff, 0, 0.32, 0.87);
      m.add(GEO.CYL, 0xff5c8a, -0.75, 0.27, -0.3, 0, 0, 0, 0.03, 0.4, 0.03); m.add(GEO.SPHERE, 0xff8fb0, -0.75, 0.62, -0.3, 0, 0, 0, 0.26, 0.2, 0.36); m.add(GEO.CYL, 0xff8fb0, -0.75, 0.82, -0.48, -0.3, 0, 0, 0.05, 0.36, 0.05); m.add(GEO.SPHERE, 0xff8fb0, -0.75, 1.0, -0.56, 0, 0, 0, 0.11, 0.11, 0.13);   // a flamingo, of course
    }));
    const l = W.label('BETTER THAN YOURS', { size: 40, height: 0.26, bg: '#ffffff', fg: '#1f7a2a', border: '#1f1a3d' }); l.position.set(0.2, 1.35, 0.5); g.add(l);
    return g;
  };
  const VIOLET = new THREE.MeshBasicMaterial({ color: 0xc78bff, fog: false });
  const BALL = keep(new THREE.SphereGeometry(0.5, 16, 12));
  S.props.buzz = function () {   // a pole that has something to tell you
    const g = new THREE.Group();
    g.add(shape('buzzpole', m => {
      m.add(GEO.CYL, 0x3a2b5c, 0, 0.1, 0, 0, 0, 0, 0.7, 0.2, 0.7); m.add(GEO.CYL, 0x5b3fa0, 0, 1.5, 0, 0, 0, 0, 0.13, 2.8, 0.13);
      m.add(new THREE.CylinderGeometry(0.14, 0.4, 0.5, 20).toNonIndexed(), 0xffc21f, 0, 3.05, 0); m.add(GEO.SPHERE, 0xffc21f, 0, 3.3, 0, 0, 0, 0, 0.28, 0.2, 0.28); m.add(GEO.SPHERE, 0x1f1a3d, 0, 2.78, 0, 0, 0, 0, 0.16, 0.16, 0.16);
      for (const s of [-1, 1]) { m.box(0.42, 0.62, 0.06, 0x1f1a3d, s * 0.3, 1.95, 0, 0, s * 0.25, 0); m.box(0.35, 0.5, 0.02, 0xdcc8ff, s * 0.3 - s * 0.008, 1.96, -0.035, 0, s * 0.25, 0); }
    }));
    const b = new THREE.Mesh(BALL, VIOLET); b.scale.setScalar(0.2); b.position.set(0.24, 3.42, 0); g.add(b);
    const l = W.label('1', { size: 44, height: 0.3, bg: '#ff3b30', fg: '#ffffff' }); l.position.set(0.24, 3.7, 0); g.add(l);
    return g;
  };
  const PANE = new THREE.MeshPhongMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.15, shininess: 160, specular: 0xffffff, depthWrite: false });
  // the Odd Machine: old, round, a bit shy, on four small feet
  S.props.machine = function (scratch, col) {
    const g = new THREE.Group(), b = new THREE.Group(), c = col || 0x2f9f97; g.add(b);   // b: all but the feet, it sways on them
    const box = shape('oddmachine' + c, m => {
      m.box(1.12, 1.86, 0.78, c, 0, 1.13, 0); m.add(GEO.CYL, c, 0, 2.05, 0, 0, 0, 1.5708, 0.36, 1.12, 0.78);
      m.box(0.66, 1.0, 0.04, 0x16303a, -0.15, 1.42, -0.39); for (let i = 0; i < 9; i++) { m.add(GEO.CYL, [0xff5c8a, 0xffc21f, 0x7fe0c8, 0xa78bff, 0xffa53d][i % 5], -0.36 + (i % 3) * 0.21, 1.14 + Math.floor(i / 3) * 0.31, -0.4, 0, 0, 0, 0.13, 0.21, 0.08); }
      m.box(0.72, 0.05, 0.07, 0xf4efe2, -0.15, 1.95, -0.4); m.box(0.72, 0.05, 0.07, 0xf4efe2, -0.15, 0.9, -0.4);
      m.add(GEO.CYL, 0xf4efe2, 0.37, 1.45, -0.4, 1.5708, 0, 0, 0.3, 0.05, 0.3); m.add(GEO.CYL, 0xe8453c, 0.37, 1.45, -0.44, 1.5708, 0, 0, 0.23, 0.07, 0.23);
      m.box(0.05, 0.16, 0.05, 0x1f1a3d, 0.37, 1.12, -0.4); m.box(0.56, 0.22, 0.05, 0x16303a, -0.12, 0.58, -0.39); m.box(0.5, 0.05, 0.08, 0xf4efe2, -0.12, 0.7, -0.4);
      for (const x of [-0.42, 0.42]) for (const z of [-0.25, 0.25]) { m.add(GEO.CYL, 0x8a8a92, x, 0.13, z, 0, 0, 0, 0.12, 0.18, 0.12); m.add(GEO.SPHERE, 0x4a4038, x, 0.05, z - 0.05, 0, 0, 0, 0.2, 0.1, 0.3); }
      for (const x of [-0.2, 0.2]) { m.add(GEO.SPHERE, 0xffffff, x, 2.13, -0.37, 0, 0, 0, 0.2, 0.2, 0.1); m.add(GEO.SPHERE, 0x1f1a3d, x, 2.12, -0.42, 0, 0, 0, 0.09, 0.11, 0.05); }
    });
    b.add(W.usePiece(box, 's_oddmachine', c));
    const l = W.label('YES', { size: 40, height: 0.13, bg: 'rgba(255,255,255,0)', fg: '#ffffff' }); l.position.set(0.37, 1.45, -0.5); b.add(l); W.onPiece('s_oddmachine', () => { l.visible = false; });   // the sculpted button has its own YES
    const u = { t: G.rt.t, ph: 0, w: 0, next: rnd(1, 4), feet: [], lid: null };   // tools/models_vil2.py: lids that blink, boots that step, a real pane
    W.onPiece('s_oddlid', () => { u.lid = W.pieceMesh('s_oddlid', c); u.lid.position.set(0, 2.035, -0.322); u.lid.rotation.x = -0.3; b.add(u.lid); });
    W.onPiece('s_oddglass', p => { const q = new THREE.Mesh(p, PANE); q.renderOrder = 2; b.add(q); });
    W.onPiece('s_oddfoot', () => { for (const x of [-0.4, 0.4]) for (const z of [-0.22, 0.22]) { const q = W.pieceMesh('s_oddfoot'); q.position.set(x, 0.24, z); g.add(q); u.feet.push(q); } });
    box.onBeforeRender = () => {   // it lives whenever it is in view, whoever moves it: the waddle comes from the ground it covers
      const t = G.rt.t, dt = Math.min(0.1, t - u.t), p = g.position; if (dt <= 0) return; u.t = t;
      const v = u.x == null ? 0 : Math.hypot(p.x - u.x, p.z - u.z) / dt; u.x = p.x; u.z = p.z;
      u.w += (clamp(v > 40 ? 0 : v / 3, 0, 1) - u.w) * Math.min(1, dt * 8); u.ph += dt * (5 + Math.min(v, 12) * 0.9) * (u.w > 0.03 ? 1 : 0);
      const w = u.w, s = Math.sin(u.ph), hum = Math.sin(t * 6);
      b.rotation.set(-0.09 * w, s * 0.05 * w, Math.sin(u.ph - 0.5) * 0.12 * w + Math.sin(t * 1.1) * 0.012); b.position.y = Math.abs(Math.cos(u.ph)) * 0.07 * w + 0.006 + hum * 0.004; b.scale.y = 1 + hum * 0.004 + Math.sin(u.ph * 2) * 0.025 * w;
      u.feet.forEach((f, i) => { const a = u.ph + (i === 0 || i === 3 ? 0 : Math.PI), up = Math.max(0, Math.sin(a)); f.position.y = 0.24 + up * 0.12 * w; f.position.z = (i % 2 ? 0.22 : -0.22) + Math.cos(a) * 0.1 * w; f.rotation.x = -Math.cos(a) * 0.35 * up * w; });
      if (u.lid) { if (t > u.next + 0.26) u.next = t + (Math.random() < 0.2 ? 0.12 : rnd(1.6, 5)); const k = t > u.next ? Math.sin(Math.min(1, (t - u.next) / 0.26) * Math.PI) : 0, rest = -0.3 + 0.42 * w; u.lid.rotation.x = rest + (-0.94 - rest) * k; }
    };
    if (scratch !== false) b.add(shape('scratch', m => { for (let i = 0; i < 4; i++) m.box(0.028, 0.5 - i * 0.06, 0.02, 0xf2efe6, 0.27 + i * 0.075, 0.72 + i * 0.03, -0.4, 0, 0, 0.45 + i * 0.05); }));
    g.userData = Object.assign(g.userData, { kind: 'thing', h: 2.2 });
    return g;
  };
  // the three bosses, about 1.7 units tall (cft-camp scales them); userData.anim(g, dt, speed) is called every frame
  function boss(o, anim) { const g = new THREE.Group(); for (const q of o) g.add(q); g.userData = { kind: 'monster', h: 1.75, phase: 0, anim }; return g; }
  const legsOf = (name, col, foot, n, y, gap) => Array.from({ length: n }, (_, i) => { const a = n === 2 ? (i ? 1 : -1) * gap : 0, q = new THREE.Group(), an = i / n * 6.283 + 0.5; q.position.set(n === 2 ? a : Math.cos(an) * gap, y, n === 2 ? 0 : Math.sin(an) * gap); q.add(shape(name, m => { m.add(GEO.CYL, col, 0, -y * 0.45, 0, 0, 0, 0, 0.1, y * 0.95, 0.1); m.add(GEO.SPHERE, foot, 0, -y + 0.04, -0.06, 0, 0, 0, 0.2, 0.09, 0.32); })); return q; });
  const stride = (g, legs, dt, sp, lean) => { const u = g.userData; u.phase += dt * (1.8 + sp * 1.3); const k = sp > 0.05 ? 0.55 : 0.06; legs.forEach((l, i) => { l.rotation.x = Math.sin(u.phase + i * Math.PI * (legs.length > 2 ? 0.66 : 1)) * k; }); g.children[0].rotation.z = Math.sin(u.phase) * lean; };
  const eyes = (m, y, z, s, gap, angry) => { for (const q of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, q * gap, y, z, 0, 0, 0, 0.17 * s, 0.19 * s, 0.07 * s); m.add(GEO.SPHERE, 0x1f1a3d, q * gap, y - 0.01, z - 0.035 * s, 0, 0, 0, 0.07 * s, 0.09 * s, 0.03 * s); if (angry) m.box(0.2 * s, 0.035 * s, 0.05, 0x1f1a3d, q * gap, y + 0.12 * s, z - 0.02, 0, 0, q * -0.35); } };
  // the cone and the hedge: feet stay on the ground (the hips sink as the legs open), no jump from standing to walking, and they blink
  const shut = (o, name, col, y, z, s, gap) => { const l = shape(name, m => { for (const q of [-1, 1]) m.add(GEO.SPHERE, col, q * gap, y, z - 0.01, 0, 0, 0, 0.2 * s, 0.22 * s, 0.12 * s); }); l.visible = false; o.add(l); return l; };
  const gait = (g, legs, dt, sp, lean, lid, hip) => {
    const u = g.userData, o = g.children[0], k = u.k = (u.k || 0) + ((sp > 0.05 ? 1 : 0) - (u.k || 0)) * Math.min(1, dt * 5); u.phase += dt * (1.8 + sp * 1.3);
    const a = Math.sin(u.phase) * (0.04 + 0.5 * k), y = (Math.cos(a) - 1) * hip; legs.forEach((l, i) => { l.rotation.x = i ? -a : a; l.position.y = hip + y; });
    o.position.y = y + Math.sin(u.phase * 2 - 0.6) * 0.008; o.rotation.z = Math.sin(u.phase) * lean; o.rotation.x = Math.sin(u.phase * 2 - 0.9) * 0.02 * k;
    u.wink = (u.wink == null ? 2 : u.wink) - dt; if (u.wink < -0.14) u.wink = Math.random() < 0.2 ? 0.12 : rnd(1.6, 4.6); lid.visible = u.wink < 0; return k;
  };
  S.megas.cone = function () {
    const legs = legsOf('coneleg', 0xe85a10, 0x3a3a44, 2, 0.4, 0.2);
    const cone = shape('megacone', m => { m.box(1.0, 0.09, 1.0, 0xe85a10, 0, 0.42, 0); m.add(new THREE.CylinderGeometry(0.05, 0.4, 1.3, 30, 1).toNonIndexed(), 0xff7a1a, 0, 1.1, 0); hazard(m, 0.325, 0.26, 0.76, 0.22, 30); hazard(m, 0.185, 0.13, 1.28, 0.2, 30); eyes(m, 1.06, -0.24, 1, 0.1, true); m.box(0.17, 0.035, 0.03, 0x1f1a3d, 0, 0.92, -0.29); });
    const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.262, 0.9, -0.03); a.add(shape('conearm' + (s > 0 ? 1 : 0), m => { m.add(GEO.CYL, 0xe85a10, s * 0.16, -0.04, -0.01, 0, 0, s * 1.0, 0.07, 0.36, 0.07); m.box(0.17, 0.22, 0.03, 0xffffff, s * 0.34, -0.1, -0.07, 0.2, s * 0.3, 0); m.box(0.1, 0.03, 0.035, 0x1f1a3d, s * 0.34, -0.05, -0.09, 0.2, s * 0.3, 0); })); cone.add(a); return a; });
    const lid = shut(cone, 'conelid', 0xe85a10, 1.06, -0.24, 1, 0.1);
    return boss([cone].concat(legs), (g, dt, sp) => {   // it waddles; the boards swing after it, and when it stands it reads one, then the other
      const u = g.userData, k = gait(g, legs, dt, sp, 0.05, lid, 0.4), look = Math.sin(u.phase * 0.35); arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = Math.sin(u.phase - 0.5 + i * Math.PI) * 0.3 * k + (1 - k) * Math.max(0, look * s) * 0.25; a.rotation.z = s * (0.05 + 0.05 * Math.sin(u.phase * 2 - 0.8)) * (0.4 + k); a.rotation.y = s * (1 - k) * Math.max(0, look * s) * 0.3; });
    });
  };
  S.megas.hedge = function () {
    const legs = legsOf('hedgeleg', 0x5b4028, 0x5b4028, 2, 0.3, 0.26);
    const hedge = shape('megahedge', m => {
      m.box(1.15, 1.2, 0.6, 0x2a7a34, 0, 0.92, 0);
      for (let i = 0; i < 90; i++) { const a = Math.sin(i * 12.98) * 43758.5, b = Math.sin(i * 39.3) * 24634.6, u = a - Math.floor(a), v = b - Math.floor(b), f = i % 5, x = f === 0 ? -0.58 : f === 1 ? 0.58 : -0.56 + u * 1.12, z = f < 2 ? -0.28 + u * 0.56 : f === 2 ? -0.31 : f === 3 ? 0.31 : -0.28 + u * 0.56, y = f === 4 ? 1.52 : 0.36 + v * 1.14; m.add(GEO.SPHERE, [0x2f8f3c, 0x3fae4a, 0x256d2e][i % 3], x, y, z, 0, 0, 0, 0.2, 0.18, 0.2); }
      for (const [x, y] of [[-0.35, 1.3], [0.42, 0.7], [0.1, 0.55], [-0.45, 0.62]]) { m.add(GEO.SPHERE, 0xff6fae, x, y, -0.42, 0, 0, 0, 0.1, 0.1, 0.06); m.add(GEO.SPHERE, 0xffe27a, x, y, -0.45, 0, 0, 0, 0.04, 0.04, 0.04); }
      eyes(m, 1.12, -0.42, 1.35, 0.2, false); for (const s of [-1, 1]) for (const k of [0, 1, 2]) m.box(0.02, 0.09, 0.02, 0x1f1a3d, s * (0.14 + k * 0.06), 1.3, -0.43, 0, 0, s * (0.2 - k * 0.25)); m.add(GEO.SPHERE, 0xe8453c, 0, 0.86, -0.42, 0, 0, 0, 0.2, 0.07, 0.05);
    }), lid = shut(hedge, 'hedgelid', 0xa878d0, 1.12, -0.42, 1.35, 0.2);
    return boss([hedge].concat(legs), (g, dt, sp) => { const k = gait(g, legs, dt, sp, 0.035, lid, 0.3); hedge.rotation.y = Math.sin(g.userData.phase + 0.6) * 0.09 * k; });   // with a swing of the hips
  };
  S.megas.mast = function () {
    const b = shape('megamast', m => {
      m.add(GEO.CYL, 0x3a2b5c, 0, 0.56, 0, 0, 0, 0, 0.62, 0.08, 0.62); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, c = Math.cos(a), s = Math.sin(a); m.add(GEO.CYL, 0x8b6cd0, c * 0.13, 1.0, s * 0.13, s * -0.1, 0, c * 0.1, 0.04, 0.95, 0.04); }
      for (let y = 0; y < 5; y++) { m.box(0.32 - y * 0.03, 0.025, 0.025, 0xcbb7ff, 0, 0.66 + y * 0.17, -0.13, 0, 0, y % 2 ? 0.5 : -0.5); m.box(0.025, 0.025, 0.32 - y * 0.03, 0xcbb7ff, 0.13, 0.66 + y * 0.17, 0, y % 2 ? 0.5 : -0.5, 0, 0); }
      m.box(0.52, 0.42, 0.12, 0x1f1a3d, 0, 1.42, -0.12); m.box(0.46, 0.35, 0.02, 0xe8dcff, 0, 1.42, -0.185); eyes(m, 1.46, -0.19, 0.75, 0.1, true); m.box(0.2, 0.05, 0.02, 0xff3b30, 0, 1.31, -0.2);
      for (const s of [-1, 1]) { m.add(new THREE.CylinderGeometry(0.17, 0.05, 0.1, 18).toNonIndexed(), 0xf4f1ff, s * 0.36, 1.2, -0.05, 0, 0, s * -1.3); m.add(GEO.CYL, 0xff3b30, s * 0.14, 1.72, 0, 0, 0, s * -0.2, 0.025, 0.24, 0.025); m.add(GEO.SPHERE, 0xff3b30, s * 0.165, 1.85, 0, 0, 0, 0, 0.07, 0.07, 0.07); }
    });
    // the sculpted one comes in parts (tools/models_vil2.py): ears that listen round, springy antennas, lids, brows, two arms that want you
    const part = (n, k, x, y, z) => { const h = new THREE.Group(); h.position.set(x, y, z); b.add(h); W.onPiece(n, () => { const q = W.pieceMesh(n); q.scale.x = k; h.add(q); }); return h; };
    const both = (n, x, y, z) => [-1, 1].map(s => part(n, s, s * x, y, z));
    const ears = both('s_mastear', 0.335, 1.455, -0.035), ants = both('s_mastant', 0.14, 1.675, 0), arms = both('s_mastarm', 0.185, 1.09, 0), lid = part('s_mastlid', 1, 0, 1.495, -0.128), brow = part('s_mastbrow', 1, 0, 1.6, -0.185);
    // three legs with knees, spread like a camera stand's
    const OUT = 0.475, legs = [0, 1, 2].map(i => {
      const an = i / 3 * 6.283 + 0.5, q = new THREE.Group(), k = new THREE.Group(); q.position.set(Math.cos(an) * 0.245, 0.52, Math.sin(an) * 0.245); k.position.y = -0.27; k.rotation.order = 'ZYX';
      q.add(shape('mastleg', m => m.add(GEO.CYL, 0x5b3fa0, 0, -0.135, 0, 0, 0, 0, 0.1, 0.27, 0.1)), k); k.add(shape('mastshin', m => { m.add(GEO.CYL, 0x5b3fa0, 0, -0.13, 0, 0, 0, 0, 0.09, 0.26, 0.09); m.add(GEO.SPHERE, 0x3a2b5c, 0, -0.24, -0.06, 0, 0, 0, 0.2, 0.09, 0.32); }));
      return { q, k, x: -Math.sin(an) * OUT, z: Math.cos(an) * OUT, a: i * 2.0944 };
    });
    let t = 0, w = 0, next = 2, a = 0, va = 0, was = 0; const pose = arms.map(() => ({ x: 0.7, z: 0.35 }));
    const anim = (g, dt, sp) => {
      const u = g.userData, d = Math.min(0.05, dt); t += d; w += ((sp > 0.05 ? 1 : 0) - w) * Math.min(1, d * 5); u.phase += dt * (1.8 + sp * 1.3);
      for (const l of legs) { const s = Math.sin(u.phase + l.a), up = Math.max(0, Math.cos(u.phase + l.a)) * w, x = l.x + s * 0.42 * w + up * 0.3; l.q.rotation.set(x, 0, l.z); l.k.rotation.set(-x - up * 0.45, 0, -l.z); }   // the foot stays level, and lifts on its way forward
      b.rotation.z = Math.sin(u.phase) * 0.05 * w + Math.sin(t * 1.3) * 0.015; b.rotation.x = -0.04 * w + Math.sin(t * 0.9) * 0.012; b.position.y = Math.abs(Math.sin(u.phase * 1.5)) * 0.025 * w;
      va += (-a * 130 - va * 5) * d - (b.rotation.z - was) * 26 + (Math.sin(t * 0.8) > 0.995 ? 0.5 : 0); was = b.rotation.z; a = clamp(a + va * d, -0.6, 0.6);
      ants.forEach((q, i) => q.rotation.set(a * 0.4, 0, (i ? -0.2 : 0.2) + a));
      ears.forEach((q, i) => { const s = i ? 1 : -1; q.rotation.y = s * 0.2 * Math.sin(t * 1.1 + i) + 0.35 * Math.sin(t * 0.6); q.rotation.z = s * 0.12 * Math.sin(t * 2.3 + i * 2); });
      const turn = Math.floor(t / 2.6) % 4;   // left waves, both reach out, right waves, both reach out
      arms.forEach((q, i) => { const s = i ? 1 : -1, hi = turn === i * 2, e = Math.min(1, d * 7); pose[i].x += ((hi ? 2.15 : 0.95 + Math.sin(t * 5 + i * 1.5) * 0.18) - pose[i].x) * e; pose[i].z += ((hi ? 0.8 + Math.sin(t * 11) * 0.38 : 0.28) - pose[i].z) * e; q.rotation.set(pose[i].x, 0, s * pose[i].z); });
      if (t > next + 0.24) next = t + (Math.random() < 0.25 ? 0.1 : rnd(1.5, 4)); const k = t > next ? Math.sin(Math.min(1, (t - next) / 0.24) * Math.PI) : 0;
      lid.rotation.x = -1.5 * k + 0.08 * Math.sin(t * 0.7); brow.position.y = 1.6 + 0.012 * Math.sin(t * 2.1) - 0.02 * k;
    };
    const g = boss([b].concat(legs.map(l => l.q)), anim); anim(g, 0.01, 0); return g;
  };

  // ------------------------------------------------------------------ the bosses, all three the same way: normal hits don't wear them down, your progress does
  function mega(id, step, ms, side) {   // one MEGA per step; its health bar shows what is left to do
    const r = R(id), c = place(ms); if (!c) return null;
    if (!r.m && dist(c, P()) < 46 && !U.isOpen() && G.camp) {
      const q = W.randomWalkSpot(c.x, c.z, 24, 48) || { x: c.x + 30, z: c.z }; r.m = G.camp.spawnMega(q.x, q.z, T.BOSS[side]); r.m.atk *= 0.55; r.fresh = true;
    }
    if (r.m && !r.m.dead) { r.m.hp = Math.max(1, r.m.mhp * clamp(1 - (ms.k || 0) / step.n, 0.03, 1)); if (dist(r.m, P()) > 130) { G.camp.megaKit.remove(r.m); r.m = null; } }
    else if (r.m && r.m.dead) { if ((ms.k || 0) < step.n) r.m = null; }
    return r.m;
  }
  const beaten = (id, r) => { r.done = true; if (r.m && !r.m.dead) G.camp.megaKit.kill(r.m); return true; };
  const megaEnd = id => { const r = R(id); if (r.m && !r.m.dead && !r.done) G.camp.megaKit.remove(r.m); clean(id); };
  const megaGoal = (id, ms, e) => { const r = R(id), q = r.m || place(ms); return q && { x: q.x, z: q.z, label: r.m ? r.m.def.n : ms.tg.name, e }; };

  // ------------------------------------------------------------------ 16 · Careful
  const BUBBLE = new THREE.MeshPhongMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.42, shininess: 120, specular: 0xffffff, depthWrite: false });
  function wrap() { const g = new THREE.Group(), s = shape('bubblewrap', m => { m.add(GEO.CYL, 0xffffff, 0, 0.95, 0, 0, 0, 0, 0.92, 1.5, 0.92); m.add(GEO.SPHERE, 0xffffff, 0, 1.68, 0, 0, 0, 0, 0.72, 0.6, 0.72); for (let y = 0; y < 8; y++) for (let i = 0; i < 12; i++) { const a = (i + (y % 2) / 2) / 12 * 6.283; m.add(GEO.SPHERE, 0xffffff, Math.cos(a) * 0.47, 0.26 + y * 0.2, Math.sin(a) * 0.47, 0, 0, 0, 0.15, 0.15, 0.15); } }); s.material = BUBBLE; s.castShadow = false; g.add(s); return g; }
  ACTS.unwrap = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P(); r.list = r.list || []; r.t = (r.t || 0) - dt;
      for (const q of r.list.slice()) {
        if (q.free) { q.free += dt; W.agentAdvance(q.a, 3 * dt, false); const a = W.agentPoint(q.a); q.obj.position.set(a.x, a.y, a.z); q.obj.rotation.y = Math.atan2(-a.ux, -a.uz); W.animate(q.obj, 3, dt, q.free < 1.5 ? 'cheer' : null); if (q.free > 9) { drop(r, q.obj); r.list.splice(r.list.indexOf(q), 1); } continue; }
        if (dist(q, p) > 120) { drop(r, q.obj); r.list.splice(r.list.indexOf(q), 1); continue; }
        q.hop -= dt; if (q.hop < 0) q.hop = rnd(0.7, 1.6); const h = q.hop < 0.35 ? Math.sin(q.hop / 0.35 * 3.14) * 0.22 : 0; q.obj.position.y = q.y + h; q.obj.rotation.z = Math.sin(G.rt.t * 3 + q.x) * 0.06;
        q.say -= dt; if (q.say < 0 && dist(q, p) < 20) { q.say = rnd(5, 9); W.say(q.obj, pick(L.wrapped), 2.4); }
      }
      if (r.t <= 0 && r.list.filter(q => !q.free).length < Math.min(3, step.n - ms.k)) {
        r.t = 0.5; const s = spot(12, 48, (x, z) => r.list.every(q => Math.hypot(q.x - x, q.z - z) > 9)); if (!s) return;
        const obj = body(pick(['m5', 'w6', 'w12', 'm12', 'w2', 'm3', 'w11'])); obj.rotation.y = rnd(0, 6.28); const b = wrap(); obj.add(b); b.scale.setScalar(1 / (obj.scale.y || 1)); put(r, obj, s.x, s.z); r.list.push({ obj, b, x: s.x, z: s.z, y: obj.position.y, hop: rnd(0, 1), say: rnd(0.5, 3) });
      }
      if (ms.k >= step.n) return true;
    },
    hit(id, p, f, reach) {
      const r = R(id), ms = save().m[id], q = (r.list || []).find(q => !q.free && dist(q, p) < reach + 1.1); if (!q) return false;
      q.free = 0.01; q.obj.remove(q.b); q.obj.rotation.z = 0; q.a = W.agentOn(q.x, q.z, false) || { };
      if (!q.a.u && !W.agentPoint) q.free = 99; ms.k++;
      W.burst(q.x, q.y + 1.2, q.z, '🫧', 14, { spread: 4, up: 5 }); W.pop(q.x, q.y + 2.8, q.z, pick(['POP POP POP!', 'POPPITY!', 'FREE!']), '#9fe6ff', 1.3); W.say(q.obj, pick(L.popped), 2.6);
      for (let i = 0; i < 5; i++) K.later(i * 0.05, () => synth().chirp(rnd(500, 1300), rnd(200, 400), 0.05, 'square', 0.05)); shake(0.15); G.dirty(); return true;
    },
    goal(id) { const q = (R(id).list || []).filter(q => !q.free).sort((a, b) => dist(a, P()) - dist(b, P()))[0]; return q && { x: q.x, z: q.z, label: 'a wrapped-up person', e: '🫧' }; },
    left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end: clean,
  };
  ACTS.slow = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P(), pl = W.player, ride = W.ride();
      if (!r.obj) { const q = front(-3); r.obj = S.castObj('careful'); put(r, r.obj, q.x, q.z); r.x = q.x; r.z = q.z; r.px = p.x; r.pz = p.z; r.say = 1; U.toast('🦺 Walk. Don\'t run (Shift), don\'t jump, no wheels. She is right behind you.'); }
      const v = Math.hypot(p.x - r.px, p.z - r.pz) / Math.max(dt, 1e-3), top = (ride.walk || 8.4) * (W.speedMul || 1); r.px = p.x; r.pz = p.z;
      const bad = ride.mode !== 'foot' ? 'WHEELS?!' : !pl.grounded ? 'YOU LEFT THE GROUND!' : v > top * 1.18 ? 'RUNNING!' : null;
      if (bad) { if (!(r.badT > G.rt.t)) { r.badT = G.rt.t + 1.4; ms.k = Math.max(0, ms.k - 10); W.pop(r.x, r.obj.position.y + 2.7, r.z, bad, '#ff7a1a', 1.1); G.sfx.fail(); W.say(r.obj, 'Minus ten metres. For the breeze.', 2); } }
      else if (v > 0.6) ms.k += Math.min(v, 14) * dt;
      const d = dist(r, p); let sp = 0; if (d > 3) { sp = d > 25 ? 60 : Math.min(d * 2, 12); const e = { x: r.x + (p.x - r.x) / d * sp * dt, z: r.z + (p.z - r.z) / d * sp * dt }; W.collide(e, 0.35); r.x = e.x; r.z = e.z; }
      r.obj.position.set(r.x, gy(r.x, r.z), r.z); r.obj.rotation.y = Math.atan2(r.x - p.x, r.z - p.z); W.animate(r.obj, Math.min(sp, 5), dt);
      r.say -= dt; if (r.say < 0 && !bad) { r.say = rnd(4, 7); W.say(r.obj, pick(L.slow), 2.8); }
      if (ms.k >= step.n) { S.figs.careful = { who: 'careful', obj: r.obj, x: r.x, z: r.z, t: 0 }; r.objs = []; return true; }
    },
    goal: () => null, left: (id, step, ms) => Math.max(0, Math.ceil(step.n - (ms.k || 0))), end: clean,
  };
  const CONE_L = 9.5, CONE_A = 0.52, TORCH = keep(new THREE.CircleGeometry(CONE_L, 18, Math.PI / 2 - CONE_A, CONE_A * 2).rotateX(-Math.PI / 2)), TORCHM = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6 });
  const crate = i => shape('hazbox' + i % 3, m => { m.box(0.72, 0.52, 0.56, [0xc99a5b, 0xb98a4c, 0xd6a96a][i % 3], 0, 0.26, 0); m.box(0.74, 0.1, 0.58, 0xff7a1a, 0, 0.3, 0); m.box(0.2, 0.15, 0.6, 0xffffff, 0, 0.32, 0); });
  ACTS.heist = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P(), c = place(ms); if (!c) return;
      if (!r.on) {
        if (dist(c, p) > 60) return; r.on = 1; r.boxes = []; r.guards = []; r.alert = 0;
        for (let i = 0; i < step.n - ms.k; i++) { const q = W.randomWalkSpot(c.x, c.z, 0, 11, (x, z) => W.clearAt(x, z, 0.6) && r.boxes.every(b => Math.hypot(b.x - x, b.z - z) > 4)) || { x: c.x + i * 2.5, z: c.z }; r.boxes.push({ x: q.x, z: q.z, hx: q.x, hz: q.z, obj: put(r, crate(i), q.x, q.z) }); }
        for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4, q = W.nearestWalk(c.x + Math.cos(a) * 11, c.z + Math.sin(a) * 11, 20) || c, obj = wash(body(T.SIDES.care.staff[i % 2]), T.SIDES.care.wash), beam = new THREE.Mesh(TORCH, TORCHM); put(r, obj, q.x, q.z); put(r, beam, q.x, q.z); beam.renderOrder = 3; r.guards.push({ obj, beam, x: q.x, z: q.z, a, w: i % 2 ? 0.55 : -0.7, say: rnd(1, 5) }); }
        U.toast('🔦 Pick up a box (walk to it) and carry it away from here. Stay out of the light!');
      }
      r.alert -= dt;
      for (const g of r.guards) {
        g.a += g.w * dt; g.x += -Math.sin(g.a) * 0.7 * dt; g.z += -Math.cos(g.a) * 0.7 * dt; if (dist(g, c) > 14) { g.x += (c.x - g.x) * dt; g.z += (c.z - g.z) * dt; }
        g.obj.position.set(g.x, gy(g.x, g.z), g.z); g.obj.rotation.y = g.a; g.beam.position.set(g.x, g.obj.position.y + 0.14, g.z); g.beam.rotation.y = g.a; W.animate(g.obj, 0.7, dt);
        g.say -= dt; if (g.say < 0 && dist(g, p) < 22) { g.say = rnd(6, 11); W.say(g.obj, pick(L.torch), 2.4); }
        const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
        if (r.alert <= 0 && !F.unseen && W.ride().mode === 'foot' && Math.abs(p.y - g.obj.position.y) < 2.5 && d < CONE_L && d > 0.3 && (-Math.sin(g.a) * dx - Math.cos(g.a) * dz) / d > Math.cos(CONE_A)) {
          r.alert = 2.5; G.sfx.alarm(); W.pop(g.x, g.obj.position.y + 2.7, g.z, 'AHA!', '#ff7a1a', 1.4); W.say(g.obj, pick(T.SIDES.care.npc), 2.2);
          if (r.held) { const b = r.held; r.held = null; b.x = b.hx; b.z = b.hz; b.obj.position.set(b.x, gy(b.x, b.z), b.z); b.obj.rotation.set(0, 0, 0); U.toast('🔦 They saw you, and they put the box back. Neatly.'); } else U.toast('🔦 They saw you! Out of the light!');
        }
      }
      if (r.held) {
        const b = r.held; b.obj.position.set(p.x, p.y + W.charH(1.95) + Math.sin(G.rt.t * 9) * 0.03, p.z); b.obj.rotation.y = W.player.face;
        if (dist(p, c) > 27) { r.held = null; drop(r, b.obj); r.boxes.splice(r.boxes.indexOf(b), 1); ms.k++; W.burst(p.x, p.y + 1.8, p.z, '📦', 6, { spread: 3, up: 4 }); G.sfx.done(); G.dirty(); if (ms.k < step.n) U.feed('📦', (step.n - ms.k) + ' more to go'); }
      } else if (r.alert <= 0) { const b = r.boxes.find(b => dist(b, p) < 1.7 && Math.abs(p.y - gy(b.x, b.z)) < 1.5); if (b) { r.held = b; G.sfx.pick(); W.pop(p.x, p.y + 3, p.z, 'GOT ONE!', '#ffc21f', 1); } }
      if (ms.k >= step.n) return true;
    },
    goal(id, step, ms) { const r = R(id), c = place(ms); if (!c) return null; if (!r.on) return { x: c.x, z: c.z, label: 'the store', e: '🔦' }; if (r.held) { const p = P(), d = dist(p, c) || 1; return { x: c.x + (p.x - c.x) / d * 34, z: c.z + (p.z - c.z) / d * 34, label: 'away from here', e: '📦' }; } const b = r.boxes.slice().sort((a, b) => dist(a, P()) - dist(b, P()))[0]; return b && { x: b.x, z: b.z, label: 'a box', e: '📦' }; },
    left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end: clean,
  };
  ACTS.reckless = {
    begin(id, step, ms) { ms.k = 0; },
    did(id, what) {
      const r = R(id), ms = save().m[id], step = G.curStep(id), p = P(); if (!r.m || r.m.dead || dist(r.m, p) > 42) return;
      if (r.lockT > G.rt.t) return;
      if (r.last === what) { if (!(r.sayT > G.rt.t)) { r.sayT = G.rt.t + 4; U.toast('🔶 ' + L.again); } return; }
      r.last = what; r.lockT = G.rt.t + 0.5; ms.k++; const l = L.reckless[what] || L.reckless.jump;
      W.pop(p.x, p.y + 2.9, p.z, l[1], '#ffc21f', 1.5); W.burst(p.x, p.y + 1.4, p.z, '🔶', 6, { spread: 3, up: 5 }); shake(0.3); G.sfx.boing(); G.camp.megaKit.dizzy(r.m, l[0]); G.dirty();
    },
    step(id, step, ms) {
      const r = R(id), pl = W.player, p = pl.pos, m = mega(id, step, ms, 'care'), me = ACTS.reckless; if (!m) return;
      if (r.fresh) { r.fresh = false; U.toast('🔶 It has a rule against everything. So do everything: jump, dodge (Space sideways), hit it, toot (B), photo (P), drop off something high, open a can (Z).'); r.farts = save().counters.farts || 0; r.photos = save().counters.photos || 0; r.sup = save().counters.superuse || 0; r.gr = pl.grounded; }
      if (r.gr && !pl.grounded && pl.vy > 3) me.did(id, 'jump'); if (!pl.grounded) r.top = Math.max(r.top || -1e9, p.y); else { if (!r.gr && r.top - p.y > 5) me.did(id, 'fall'); r.top = -1e9; } r.gr = pl.grounded;
      if (pl.dodge && !r.dg) me.did(id, 'dodge'); r.dg = !!pl.dodge;
      const c = save().counters; for (const [k, n, w] of [['farts', 'farts', 'fart'], ['photos', 'photos', 'photo'], ['sup', 'superuse', 'power']]) if ((c[n] || 0) > r[k]) { r[k] = c[n]; me.did(id, w); }
      if (ms.k >= step.n) return beaten(id, r);
    },
    hit(id, p, f, reach) { const r = R(id), m = r.m; if (!m || m.dead || dist(m, p) > m.body + reach + 0.8) return false; ACTS.reckless.did(id, 'hit'); return false; },
    goal: (id, step, ms) => megaGoal(id, ms, '🔶'), left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end: megaEnd,
  };

  // ------------------------------------------------------------------ 17 · Greener
  function patch(lush) { return shape(lush ? 'lushpatch' : 'sadpatch', m => { m.add(GEO.CYL, lush ? 0x2fbf3a : 0xa08a50, 0, 0.05, 0, 0, 0, 0, 4.2, 0.1, 4.2); for (let i = 0; i < 150; i++) { const a = i * 2.4, q = Math.sqrt(i / 150) * 2, x = Math.cos(a) * q, z = Math.sin(a) * q; m.box(0.04, lush ? 0.34 : 0.14, 0.04, lush ? (i % 3 ? 0x55ea55 : 0x29a835) : 0x8a7440, x, lush ? 0.24 : 0.14, z, Math.sin(i) * 0.3, 0, Math.cos(i * 3) * 0.3); } if (lush) for (let i = 0; i < 9; i++) { const a = i * 0.698; m.add(GEO.SPHERE, [0xffffff, 0xffc21f, 0xff6fae][i % 3], Math.cos(a) * 1.5, 0.48, Math.sin(a) * 1.5, 0, 0, 0, 0.16, 0.12, 0.16); } }); }
  ACTS.greener = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P();
      if (!r.a || dist(r.a, p) > 110) {
        clean(id); const a = spot(9, 20), b = a && W.randomWalkSpot(a.x, a.z, 20, 34, (x, z) => W.clearAt(x, z, 1)); if (!b) return; r.at = 0;
        r.a = { x: a.x, z: a.z }; r.b = { x: b.x, z: b.z }; for (const q of [r.a, r.b]) { q.up = put(r, patch(true), q.x, q.z); q.sad = put(r, patch(false), q.x, q.z); } r.to = r.a;
      }
      r.at += dt; for (const q of [r.a, r.b]) { q.up.visible = q === r.to; q.sad.visible = q !== r.to; const s = q === r.to ? 1 + Math.sin(r.at * 4) * 0.03 : 1; q.up.scale.set(1, s, 1); }
      if (dist(r.to, p) < 2.3 && Math.abs(p.y - gy(r.to.x, r.to.z)) < 1.8) {
        const was = r.to; r.to = was === r.a ? r.b : r.a; ms.k++; W.burst(was.x, gy(was.x, was.z) + 0.5, was.z, '🍂', 10, { spread: 3, up: 3 }); W.burst(r.to.x, gy(r.to.x, r.to.z) + 0.6, r.to.z, '🌼', 10, { spread: 3, up: 4 });
        W.say(W.avatar, L.greener[Math.min(ms.k - 1, L.greener.length - 1)], 2.8); G.sfx.slide(); W.pop(was.x, gy(was.x, was.z) + 2.6, was.z, 'OH.', '#a08a50', 1); G.dirty();
      }
      if (ms.k >= step.n) return true;
    },
    goal(id) { const q = R(id).to; return q && { x: q.x, z: q.z, label: 'the greener grass', e: '🌱' }; }, left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end: clean,
  };
  const mat = side => shape('doormat' + side, m => { m.add(GEO.CYL, side ? 0xffc21f : 0x3fbf3f, 0, 0.03, 0, 0, 0, 0, 2.6, 0.06, 2.6); m.add(GEO.CYL, 0xffffff, 0, 0.05, 0, 0, 0, 0, 2.0, 0.06, 2.0); m.box(0.95, 0.03, 0.55, side ? 0xd99a1a : 0x2f8f3c, 0, 0.09, 0); });
  ACTS.boxes = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms) {
      const r = R(id), p = P();
      if (!r.a || dist(r.a, p) > 120) { clean(id); r.box = null; r.has = false; const a = spot(7, 16), b = a && W.randomWalkSpot(a.x, a.z, 18, 32, (x, z) => W.clearAt(x, z, 1)); if (!b) return; r.a = { x: a.x, z: a.z }; r.b = { x: b.x, z: b.z }; put(r, mat(0), a.x, a.z); put(r, mat(1), b.x, b.z); }
      const from = ms.k % 2 ? r.b : r.a, to = ms.k % 2 ? r.a : r.b;   // there with hers, back with his
      if (!r.box) { r.box = put(r, crate(ms.k), from.x, from.z); r.has = false; }
      if (!r.has) { if (dist(from, p) < 1.9) { r.has = true; G.sfx.pick(); U.toast('📦 ' + L.boxes[Math.min(ms.k, L.boxes.length - 1)]); } }
      else {
        const f = W.player.face || 0; r.box.position.set(p.x - Math.sin(f) * 0.55, p.y + W.charH(0.85), p.z - Math.cos(f) * 0.55); r.box.rotation.y = f;
        if (dist(to, p) < 2.1) { drop(r, r.box); r.box = null; ms.k++; W.burst(to.x, gy(to.x, to.z) + 0.8, to.z, '📦', 5, { spread: 2, up: 3 }); W.pop(to.x, gy(to.x, to.z) + 2.4, to.z, 'THUD!', '#3fbf3f', 1); G.sfx.bump(0.6); G.dirty(); }
      }
      if (ms.k >= step.n) return true;
    },
    goal(id, step, ms) { const r = R(id); if (!r.a) return null; const q = (ms.k % 2 === 0) === !r.has ? r.a : r.b; return { x: q.x, z: q.z, label: (q === r.a ? 'Gwen\'s' : 'Glenn\'s') + ' door', e: '📦' }; },
    left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end: clean,
  };
  ACTS.hedge = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P(), m = mega(id, step, ms, 'green'); if (!m) return;
      if (r.fresh) { r.fresh = false; r.size = m.size; m.atk *= 0.5; U.toast('🙈 It feeds on being looked at. Stay within 40 metres and turn the camera AWAY from it.'); }
      const d = dist(m, p), see = looking(m) > 0.3 && d < 70; r.say = (r.say || 0) - dt;
      if (see) { ms.k = Math.max(0, ms.k - dt * 1.1); if (r.say < 0) { r.say = 3.5; W.pop(m.x, m.obj.position.y + m.h + 1, m.z, 'LOOK AT ME!', '#3fbf3f', 2.4); word(pick(L.hedge), 'mint'); G.sfx.fail(); } r.seen = true; }
      else if (d < 40) { ms.k += dt; if (r.seen || r.say < -4) { r.say = 0; r.seen = false; W.pop(p.x, p.y + 2.6, p.z, pick(['LA LA LA!', 'NICE CLOUD!', 'SOUP!', 'WHAT HEDGE?']), '#ffffff', 1); } }
      else if (!(r.farT > G.rt.t)) { r.farT = G.rt.t + 6; U.toast('🙈 Too far away, that\'s cheating. Closer! But don\'t look!'); }
      m.size = r.size * (1.15 - 0.85 * clamp(ms.k / step.n, 0, 1)) * (see ? 1.06 : 1); m.obj.scale.setScalar(m.size); m.h = 1.75 * m.size; m.r = m.size * 0.55; m.body = m.size * 0.6;
      if (ms.k >= step.n) return beaten(id, r);
    },
    goal: (id, step, ms) => { const r = R(id); return r.m ? null : megaGoal(id, ms, '🌿'); }, left: (id, step, ms) => Math.max(0, Math.ceil(step.n - (ms.k || 0))), end: megaEnd,
  };

  // ------------------------------------------------------------------ 18 · Buzz
  ACTS.heads = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P(); r.list = r.list || []; r.t = (r.t || 0) - dt;
      for (const q of r.list.slice()) {
        q.t += dt; q.x = q.ped.obj.position.x; q.z = q.ped.obj.position.z; const gone = !q.ped.obj.parent || Math.hypot(q.x - p.x, q.z - p.z) > 60;
        if (q.up) { q.up += dt; if (q.up > 3.5) { W.scene.remove(q.sign); r.list.splice(r.list.indexOf(q), 1); q.ped.keep = q.kept; } continue; }
        q.sign.position.set(q.x, q.ped.obj.position.y + 2.35 + Math.sin(q.t * 6) * 0.05, q.z); q.sign.rotation.y += dt * 2;
        if (gone) { W.scene.remove(q.sign); q.ped.keep = q.kept; r.list.splice(r.list.indexOf(q), 1); continue; }
        q.say -= dt; if (q.say < 0) { q.say = rnd(3, 6); W.say(q.ped.obj, pick(L.phone), 1.6); }
        if (q.t > q.bump) { q.t = 0; q.bump = rnd(14, 22); W.holdPed(q.ped, 1.8, 'air'); W.burst(q.x, q.ped.obj.position.y + 1.6, q.z, '💫', 4, { spread: 1.5, up: 2 }); W.pop(q.x, q.ped.obj.position.y + 2.8, q.z, 'BONK!', '#c78bff', 1); W.say(q.ped.obj, pick(L.bump), 2.4); G.sfx.bump(0.4); }
      }
      if (r.t < 0 && r.list.filter(q => !q.up).length < 4) {
        r.t = 0.6; const c = W.life.peds.filter(q => !q.ctl && q.type !== 'bike' && q.type !== 'skate' && !q.kid && r.list.every(o => o.ped !== q)).map(q => ({ q, d: Math.hypot(q.obj.position.x - p.x, q.obj.position.z - p.z) })).filter(x => x.d > 5 && x.d < 42).sort((a, b) => a.d - b.d)[0];
        if (c) { const sign = shape('phonesign', m => { m.box(0.3, 0.52, 0.06, 0x1f1a3d, 0, 0, 0); m.box(0.25, 0.42, 0.08, 0xdcc8ff, 0, 0.01, 0); m.add(GEO.SPHERE, 0xff3b30, 0.15, 0.26, 0, 0, 0, 0, 0.16, 0.16, 0.12); }); W.scene.add(sign); r.list.push({ ped: c.q, kept: c.q.keep, sign, t: 0, bump: rnd(9, 16), say: rnd(0, 2), x: c.q.obj.position.x, z: c.q.obj.position.z }); c.q.keep = true; }
      }
      if (ms.k >= step.n) return true;
    },
    interact(id, step, ms, p) {
      const q = (R(id).list || []).filter(q => !q.up && Math.hypot(q.ped.obj.position.x - p.x, q.ped.obj.position.z - p.z) < 3.4)[0]; if (!q) return null;
      return { t: '👆 "Look up!"', fn: () => { q.up = 0.01; W.scene.remove(q.sign); ms.k++; W.holdPed(q.ped, 3.4, 'cheer'); W.say(q.ped.obj, pick(L.lookup), 3); W.burst(q.x, q.ped.obj.position.y + 2.4, q.z, '✨', 8, { spread: 2, up: 4 }); W.colorWave(q.x, q.z, { max: 50, life: 1.6 }); G.sfx.done(); G.addHappy(1); G.dirty(); } };
    },
    goal(id) { const q = (R(id).list || []).filter(q => !q.up).sort((a, b) => dist(a, P()) - dist(b, P()))[0]; return q && { x: q.x, z: q.z, label: 'somebody looking down', e: '📱' }; },
    left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end(id) { for (const q of R(id).list || []) { W.scene.remove(q.sign); q.ped.keep = q.kept; } },
  };
  const flame = () => shape('streakflame', m => { m.add(GEO.CONE, 0xff7a1a, 0, 0.42, 0, 0, 0, 0, 0.56, 0.84, 0.56); m.add(GEO.SPHERE, 0xff7a1a, 0, 0.12, 0, 0, 0, 0, 0.56, 0.5, 0.56); m.add(GEO.CONE, 0xffe27a, 0, 0.3, -0.14, 0, 0, 0, 0.3, 0.5, 0.3); for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, s * 0.1, 0.24, -0.25, 0, 0, 0, 0.13, 0.15, 0.06); m.add(GEO.SPHERE, 0x1f1a3d, s * 0.1, 0.24, -0.28, 0, 0, 0, 0.06, 0.08, 0.04); } });
  ACTS.streak = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P();
      if (!r.pet) { r.pet = put(r, flame(), p.x, p.z); r.pet.scale.setScalar(0.7); }
      r.pet.position.set(p.x + 0.7, p.y + 1.9 + Math.sin(G.rt.t * 4) * 0.12, p.z); r.pet.rotation.y = W.player.face; r.pet.scale.y = 0.7 * (1 + Math.sin(G.rt.t * 13) * 0.08);
      if (!r.pole) { const q = spot(26, 46); if (!q) return; r.pole = { x: q.x, z: q.z, obj: put(r, S.props.buzz(), q.x, q.z) }; r.left = r.max = r.wait ? Math.max(9, dist(q, p) / 5.2) : 999; r.bz = 0; }
      r.left -= dt; r.bz -= dt; if (r.bz < 0) { r.bz = r.left < 4 ? 0.4 : 1; synth().chirp(180, 175, 0.12, 'sawtooth', dist(r.pole, p) < 60 ? 0.05 : 0.02); r.pole.obj.rotation.z = 0.05; } else r.pole.obj.rotation.z *= 0.8;
      if (r.left < 900) U.timer('🔥 Keep him going', Math.max(0, r.left));
      if (dist(r.pole, p) < 3) { ms.k++; r.wait = 1; W.burst(r.pole.x, gy(r.pole.x, r.pole.z) + 2, r.pole.z, '🔥', 9, { spread: 3, up: 5 }); word(L.streak[(ms.k - 1) % L.streak.length], 'gold', (900 + ms.k) + ' days!'); G.sfx.level(); drop(r, r.pole.obj); r.pole = null; G.dirty(); }
      else if (r.left <= 0) { ms.k = Math.max(0, ms.k - 1); G.sfx.fail(); U.toast('🔥 Too late. The flame looked at you, and it did not say anything. That was worse.'); drop(r, r.pole.obj); r.pole = null; r.wait = 0; }
      if (ms.k >= step.n) return true;
    },
    goal(id) { const q = R(id).pole; return q && { x: q.x, z: q.z, label: 'press the button!', e: '🔥' }; }, left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end(id) { U.timer(null); clean(id); },
  };
  ACTS.hold = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), p = P(), c = place(ms); if (!c) return;
      if (!r.box) { if (dist(c, p) > 70) return; const s = W.standSpot ? W.standSpot(c.x, c.z, 0) : c; r.x = s.x; r.z = s.z; r.box = put(r, W.decorMesh('booth'), s.x, s.z); r.box.rotation.y = s.yaw || 0; r.offer = null; r.t = 2; }
      if (Math.hypot(r.x - p.x, r.z - p.z) > 3.4) { if (ms.k > 1) U.toast('☎️ You let go of the phone. They heard. Back to the start.'); ms.k = 0; r.on = false; return; }
      if (!r.on) { r.on = true; W.say(r.box, 'You are number nine thousand in the queue.', 3); r.t = 3; }
      ms.k += dt; r.t -= dt; r.b = (r.b || 0) - dt; if (r.b < 0) { r.b = 0.9; synth().chirp(440, 440, 0.5, 'sine', 0.025); }   // the hold music. It is one note
      if (r.t <= 0) { r.i = (r.i || 0) + 1; r.offer = L.hold[r.i % L.hold.length]; r.t = 3.7; W.say(r.box, r.offer[0], 3.4); r.box.rotation.z = 0.06; } r.box.rotation.z *= 0.85;
      if (ms.k >= step.n) return true;
    },
    interact(id, step, ms) { const r = R(id); return r.on && r.offer && { t: '☎️ ' + r.offer[1], fn: () => { ms.k = 0; r.offer = null; r.t = 2.5; G.sfx.fail(); W.say(r.box, L.held, 4); U.toast('☎️ You pressed it. Of course you pressed it. Back to the start.'); } }; },
    goal(id, step, ms) { const r = R(id), c = r.box ? r : place(ms); return c && { x: c.x, z: c.z, label: 'the phone box', e: '☎️' }; }, left: (id, step, ms) => Math.max(0, Math.ceil(step.n - (ms.k || 0))), end: clean,
  };
  const socket = () => shape('bigplug', m => { m.box(0.9, 1.0, 0.5, 0x3a2b5c, 0, 0.5, 0); m.box(0.7, 0.7, 0.05, 0xf4f1ff, 0, 0.58, -0.26); m.box(0.4, 0.32, 0.42, 0xff3b30, 0, 0.58, -0.45); m.add(GEO.CYL, 0x1f1a3d, 0, 0.4, -0.78, 1.0, 0, 0, 0.12, 0.6, 0.12); m.add(GEO.CYL, 0xffc21f, 0, 1.02, 0, 0, 0, 0, 0.94, 0.06, 0.52); });
  ACTS.plugs = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id), c = place(ms), m = mega(id, step, ms, 'buzz'); if (!m) return;
      if (r.fresh) {
        r.fresh = false; clean(id); r.plugs = [];
        for (let i = 0; i < step.n - ms.k; i++) { const a = i / Math.max(1, step.n - ms.k) * 6.283 + 0.5, q = W.randomWalkSpot(c.x + Math.cos(a) * 20, c.z + Math.sin(a) * 20, 0, 18, (x, z) => W.clearAt(x, z, 0.8) && r.plugs.every(o => Math.hypot(o.x - x, o.z - z) > 8)) || W.nearestWalk(c.x + Math.cos(a) * 16, c.z + Math.sin(a) * 16, 40) || c; r.plugs.push({ x: q.x, z: q.z, obj: put(r, socket(), q.x, q.z) }); }
        U.toast('🔌 Four plugs keep it awake. Run to each one and pull (E)!');
      }
      r.ring = (r.ring == null ? 4 : r.ring) - dt; if (r.ring < 0) { r.ring = rnd(6, 9); W.pop(m.x, m.obj.position.y + m.h, m.z, pick(['BZZZT!', 'NEW! NEW! NEW!', 'HEY! HEY! HEY!']), '#c78bff', 3); for (let i = 0; i < 4; i++) K.later(i * 0.12, () => synth().chirp(700, 900, 0.08, 'square', 0.04)); }
      if (ms.k >= step.n) return beaten(id, r);
    },
    interact(id, step, ms, p) {
      const r = R(id), q = (r.plugs || []).find(q => !q.out && dist(q, p) < 2.6); if (!q || !r.m) return null;
      return { t: '🔌 Pull the plug!', fn: () => { q.out = true; ms.k++; const y = gy(q.x, q.z); W.burst(q.x, y + 1, q.z, '⚡', 12, { spread: 4, up: 6 }); W.pop(q.x, y + 2.6, q.z, 'POP!', '#ffc21f', 1.6); q.obj.rotation.x = -0.5; shake(0.4); G.sfx.bonk(); if (!r.m.dead && ms.k < step.n) G.camp.megaKit.dizzy(r.m, pick(['LOW BATTERY!', 'ARE YOU STILL THERE?', 'NO SIGNAL!'])); G.dirty(); } };
    },
    goal(id, step, ms) { const r = R(id), q = (r.plugs || []).filter(q => !q.out).sort((a, b) => dist(a, P()) - dist(b, P()))[0]; return q && r.m ? { x: q.x, z: q.z, label: 'a plug', e: '🔌' } : megaGoal(id, ms, '📡'); },
    left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)), end: megaEnd,
  };

  // ------------------------------------------------------------------ 19 · the odd machines: seven ways to find one
  const step1 = shape.bind(null, 'sodaprint', m => { for (const s of [-1, 1]) { m.add(GEO.CYL, 0xd9489a, s * 0.2, 0.02, s * 0.16, 0, 0, 0, 0.26, 0.03, 0.4); m.add(GEO.CYL, 0xff8fd0, s * 0.2 - 0.03, 0.035, s * 0.16 - 0.06, 0, 0, 0, 0.12, 0.02, 0.14); } });
  const note1 = shape.bind(null, 'streetnote', m => { m.add(GEO.SPHERE, 0xffc21f, -0.12, 0.2, 0, 0, 0, 0.4, 0.36, 0.26, 0.2); m.box(0.07, 0.8, 0.07, 0xffc21f, 0.03, 0.6, 0); m.box(0.3, 0.12, 0.07, 0xffc21f, 0.16, 0.95, 0, 0, 0, -0.5); });
  const door1 = shape.bind(null, 'oddoor', m => { m.box(0.14, 2.5, 0.2, 0x5b3a22, -0.72, 1.25, 0); m.box(0.14, 2.5, 0.2, 0x5b3a22, 0.72, 1.25, 0); m.box(1.58, 0.14, 0.2, 0x5b3a22, 0, 2.5, 0); m.box(1.3, 2.36, 0.07, 0x2f6fd6, -0.18, 1.2, -0.5, 0, 0.9, 0); for (const y of [0.65, 1.65]) m.box(0.8, 0.7, 0.1, 0x3f86f0, -0.18, y, -0.5, 0, 0.9, 0); m.add(GEO.SPHERE, 0xffc21f, 0.12, 1.15, -0.98, 0, 0, 0, 0.12, 0.12, 0.12); });
  const GLOWM = new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  function trail(n, gap) {   // a walk along the pavement that a machine could have taken
    const p = P(), a = W.agentOn(p.x, p.z, false); if (!a) return []; const l = []; let guard = 0;
    while (l.length < n && guard++ < n * 6) { W.agentAdvance(a, gap, false); const q = W.agentPoint(a); if (!l.some(o => Math.hypot(o.x - q.x, o.z - q.z) < gap * 0.6)) l.push({ x: q.x, z: q.z, yaw: Math.atan2(-q.ux, -q.uz) }); }
    return l;
  }
  const settle = (r, x, z, y) => { r.at = { x, z, y: y == null ? gy(x, z) : y }; if (!r.mach) { r.mach = S.props.machine(); put(r, r.mach, x, z, r.at.y); } r.mach.position.set(x, r.at.y, z); const p = P(); r.mach.rotation.y = Math.atan2(x - p.x, z - p.z); r.hum = 0; };
  const humTick = (r, dt) => { const d = dist(r.at, P()); r.hum -= dt; if (r.hum < 0 && d < 45) { r.hum = 1.6; synth().chirp(98, 100, 1.2, 'triangle', 0.05 * (1 - d / 50)); } r.mach.position.y = r.at.y; };   // it hums and sways by itself (S.props.machine)
  const reached = r => { const p = P(); return dist(r.at, p) < 2.6 && Math.abs(p.y - r.at.y) < 2.2; };
  const WAYS = {
    prints: {
      n: 14, gap: 7, make: step1,
      step(id, step, ms, dt, r) {
        if (!r.path) { r.path = trail(this.n, this.gap); if (r.path.length < 5) { r.path = null; return; } r.i = 0; r.shown = []; r.idle = 0; }
        r.idle += dt; const p = P();
        for (let i = r.shown.length; i < Math.min(r.path.length - 1, r.i + 3); i++) { const q = r.path[i], o = put(r, this.make(), q.x, q.z, gy(q.x, q.z) + 0.02); o.rotation.y = q.yaw; r.shown.push(o); W.burst(q.x, gy(q.x, q.z) + 0.3, q.z, this.fx || '💧', 3, { spread: 1, up: 2 }); if (this.tone) synth().chirp(this.tone[i % 6], this.tone[i % 6], 0.35, 'triangle', 0.1); }
        for (let i = r.path.length - 2; i >= r.i; i--) if (dist(r.path[i], p) < 4 && i < r.i + 3) { r.i = i + 1; r.idle = 0; G.sfx.tick(); break; }
        if (r.i >= r.path.length - 3 && !r.mach) { const e = r.path[r.path.length - 1]; settle(r, e.x, e.z); }
        if (dist(r.path[Math.min(r.i, r.path.length - 1)], p) > 90) { clean(id); r.path = null; r.mach = null; return; }
        if (r.mach) { humTick(r, dt); return reached(r); }
      },
      goal(r) { if (r.mach) return { x: r.at.x, z: r.at.z, label: 'something humming', e: '🥤' }; const q = r.path && r.idle > 14 && r.path[r.i]; return q ? { x: q.x, z: q.z, label: 'the trail', e: '👣' } : null; },   // it is a trail: no arrow, unless you lost it
    },
    shy: {
      step(id, step, ms, dt, r) {
        const p = P(); if (!r.mach) { const q = spot(24, 36); if (!q) return; settle(r, q.x, q.z); r.a = W.agentOn(q.x, q.z, false); U.toast('🙈 Turn round so that you can\'t see it, then walk backwards (S). The distance is on the arrow.'); }
        const d = dist(r.at, p), see = d < 60 && looking(r.at) > 0.45 && !F.unseen; r.run = see ? Math.min(1, (r.run || 0) + dt * 4) : Math.max(0, (r.run || 0) - dt * 3);
        if (d > 85) { const q = spot(24, 36); if (q) { settle(r, q.x, q.z); r.a = W.agentOn(q.x, q.z, false); } return; }
        if (r.run > 0.1 && r.a && d < 34) { W.agentAdvance(r.a, 12 * r.run * dt, false); const q = W.agentPoint(r.a); r.at.x = q.x; r.at.z = q.z; r.at.y = gy(q.x, q.z); r.mach.position.set(q.x, r.at.y, q.z); r.mach.rotation.set(0, Math.atan2(-q.ux, -q.uz), 0); if (!(r.say > G.rt.t)) { r.say = G.rt.t + 3; W.pop(q.x, r.at.y + 2.9, q.z, pick(['EEK!', 'DON\'T LOOK!', 'NO PICTURES!']), '#7fe0c8', 1.2); synth().chirp(300, 700, 0.15, 'triangle', 0.08); } }
        else { r.mach.rotation.z = 0; humTick(r, dt); }
        return reached(r);
      },
      goal: r => r.mach && { x: r.at.x, z: r.at.z, label: 'something shy', e: '🙈' },
    },
    cat: {
      step(id, step, ms, dt, r) {
        const p = P();
        if (!r.cat && !r.mach) { const q = spot(8, 16); if (!q) return; r.cat = W.animal('cat', 0x2b2438); put(r, r.cat, q.x, q.z); r.c = { x: q.x, z: q.z }; r.a = W.agentOn(q.x, q.z, false); r.go = 0; }
        if (r.cat) {
          const d = dist(r.c, p); if (d > 100) { drop(r, r.cat); r.cat = null; return; }
          const sit = d < 4.5 && !F.unseen || d > 32; let sp = 0;
          if (!sit && r.a) { sp = 4.6; W.agentAdvance(r.a, sp * dt, false); const q = W.agentPoint(r.a); r.c.x = q.x; r.c.z = q.z; r.cat.position.set(q.x, q.y, q.z); r.cat.rotation.y = Math.atan2(-q.ux, -q.uz); r.go += sp * dt; }
          else if (!(r.say > G.rt.t)) { r.say = G.rt.t + 5; W.say(r.cat, d < 5 ? pick(['...', 'I was going here anyway.', 'Prr. No.', 'Do you mind?']) : pick(['Mrow?', 'Well?', 'I haven\'t got all nine.']), 2); if (d < 5) U.toast('🐈 Too close. It has sat down, and now it was never going anywhere. Back off a little.'); }
          if (W.animateAnimal) W.animateAnimal(r.cat, dt, sp); else r.cat.position.y = gy(r.c.x, r.c.z) + Math.abs(Math.sin(G.rt.t * 9)) * 0.05 * (sp ? 1 : 0);
          if (r.go > 95) { const q = W.standSpot ? W.standSpot(r.c.x, r.c.z, 1) : r.c; settle(r, q.x, q.z); W.say(r.cat, 'Here. You didn\'t see me.', 3); r.cat = null; }
          return;
        }
        humTick(r, dt); return reached(r);
      },
      goal: r => (r.mach ? { x: r.at.x, z: r.at.z, label: 'something humming', e: '🥤' } : r.cat ? { x: r.c.x, z: r.c.z, label: 'the cat', e: '🐈' } : null),
    },
    roof: {
      find() {   // a flat enough roof you can climb: 7 to 24 m up, not far
        const p = P(); let best = null;
        for (let i = 0; i < 160; i++) { const a = rnd(0, 6.283), d = rnd(20, 110), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = W.roofAt(x, z); if (y == null) continue; const h = y - W.groundAt(x, z); if (h < 5 || h > 26) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(q => { const e = W.roofAt(x + q[0], z + q[1]); return e == null || Math.abs(e - y) > 0.3; })) continue; const s = Math.abs(h - 10) + d * 0.08; if (!best || s < best.s) best = { x, z, y, s }; }
        return best;
      },
      step(id, step, ms, dt, r) {
        const p = P(); if (!r.mach) { const q = this.find(); if (!q) { const e = spot(20, 40); if (e) settle(r, e.x, e.z); return; } settle(r, q.x, q.z, q.y); for (let i = 0; i < 5; i++) { const s = put(r, shape('spanner', m => { m.box(0.09, 0.7, 0.05, 0xb8bec8, 0, 0, 0); m.add(GEO.TORUS || GEO.CYL, 0xb8bec8, 0, 0.42, 0, 0, 0, 0, 0.26, 0.26, 0.2); }), q.x, q.z, q.y + 2.6); (r.sp = r.sp || []).push(s); } U.toast('🧲 Up there! Climb the wall, or use your web (R).'); }
        (r.sp || []).forEach((s, i) => { const a = G.rt.t * 1.4 + i * 1.257; s.position.set(r.at.x + Math.cos(a) * 1.6, r.at.y + 2.4 + Math.sin(G.rt.t * 2 + i) * 0.3, r.at.z + Math.sin(a) * 1.6); s.rotation.set(a, a * 1.3, 0); });
        if (dist(r.at, p) > 200) { clean(id); r.mach = null; r.sp = null; return; }
        humTick(r, dt); return reached(r);
      },
      goal: r => r.mach && { x: r.at.x, z: r.at.z, label: 'the humming on the roof', e: '🧲' },
    },
    trio: {
      step(id, step, ms, dt, r) {
        const p = P(), n = step.many || 3;
        if (!r.all || dist(r.all[0], p) > 100) { clean(id); r.all = []; const real = Math.floor(rnd(0, n)); for (let i = 0; i < n; i++) { const q = spot(8, 26, (x, z) => r.all.every(o => Math.hypot(o.x - x, o.z - z) > 5)); if (!q) { r.all = null; clean(id); return; } const o = S.props.machine(i === real), s = W.standSpot ? W.standSpot(q.x, q.z, 0) : q; put(r, o, q.x, q.z); o.rotation.y = s.yaw || 0; r.all.push({ obj: o, x: q.x, z: q.z, real: i === real, say: rnd(1, 6) }); } }
        for (const q of r.all) { if (q.gone) { q.gone += dt; q.obj.position.y += dt * 3; q.obj.rotation.y += dt * 12; q.obj.scale.setScalar(Math.max(0.01, 1 - q.gone)); if (q.gone > 1) { drop(r, q.obj); r.all.splice(r.all.indexOf(q), 1); break; } continue; } q.say -= dt; if (q.say < 0 && dist(q, p) < 18) { q.say = rnd(5, 10); W.say(q.obj, q.real ? pick(['Please insert coin.', 'Mmmm. (That is my motor.)']) : pick(['Me! I\'m the real one!', 'Beep. I mean, hum.', 'I am definitely a machine.', 'Do you like my buttons? I painted them on.']), 2.4); } }
        return !!r.ok;
      },
      interact(id, step, ms, p, r) { const q = (r.all || []).filter(q => !q.gone && dist(q, p) < 2.8).sort((a, b) => dist(a, p) - dist(b, p))[0]; return q && { t: '🥤 Press YES', fn: () => { if (q.real) { r.ok = true; r.mach = q.obj; r.at = { x: q.x, z: q.z, y: gy(q.x, q.z) }; } else { q.gone = 0.01; G.sfx.fail(); W.say(q.obj, pick(['Moo. I mean... bye!', 'Curses! It was the buttons!']), 1.5); W.burst(q.x, gy(q.x, q.z) + 1.5, q.z, '🎭', 8, { spread: 3, up: 5 }); U.toast('🎭 That one was painted cardboard. Look for a scratch under the button.'); } } }; },
      goal: r => { const q = (r.all || []).filter(q => !q.gone).sort((a, b) => dist(a, P()) - dist(b, P()))[0]; return q && { x: q.x, z: q.z, label: 'a machine. Perhaps', e: '🥤' }; },
    },
    doors: {
      n: 3,
      step(id, step, ms, dt, r) {
        const p = P(); r.k = r.k || 0; r.lock = (r.lock || 0) - dt;
        if (r.mach) { humTick(r, dt); return reached(r); }
        if (!r.door) { const q = spot(9, 20); if (!q) return; const o = new THREE.Group(), g = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.3, 2.36)), GLOWM); g.position.set(0, 1.2, 0.02); o.add(door1(), g); r.door = { x: q.x, z: q.z, obj: put(r, o, q.x, q.z) }; o.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); r.lock = 1; }
        if (dist(r.door, p) > 90) { drop(r, r.door.obj); r.door = null; return; }
        if (r.lock <= 0 && dist(r.door, p) < 1.5 && Math.abs(p.y - gy(r.door.x, r.door.z)) < 1.5 && W.ride().mode === 'foot') {
          const q = W.randomWalkSpot(p.x, p.z, 70, 150) || W.randomWalkSpot(p.x, p.z, 30, 150); if (!q) return; r.k++; G.sfx.slide(); W.teleport(q.x, q.z, W.player.face); W.burst(q.x, gy(q.x, q.z) + 1.2, q.z, '🚪', 6, { spread: 2, up: 3 }); word(['OTHER SIDE!', 'OTHER OTHER SIDE!', 'NEARLY!'][Math.min(r.k - 1, 2)], 'violet', W.streetAt(q.x, q.z) || ''); drop(r, r.door.obj); r.door = null;
          if (r.k >= this.n) { const e = spot(8, 16) || front(6); settle(r, e.x, e.z); }
        }
      },
      goal: r => (r.mach ? { x: r.at.x, z: r.at.z, label: 'something humming', e: '🥤' } : r.door ? { x: r.door.x, z: r.door.z, label: 'a door', e: '🚪' } : null),
    },
  };
  WAYS.notes = Object.assign({}, WAYS.prints, { make: note1, fx: '🎵', tone: [196, 233, 294, 262, 233, 175] });
  ACTS.odd = {
    begin(id, step, ms) { ms.k = 0; },
    step(id, step, ms, dt) {
      const r = R(id); if (!WAYS[step.way].step(id, step, ms, dt, r)) return false;
      if (r.mach) { const p = P(); r.mach.rotation.set(0, Math.atan2(r.at.x - p.x, r.at.z - p.z), 0); r.mach.scale.setScalar(1); r.objs = (r.objs || []).filter(o => o !== r.mach); S.figs.machine = { who: 'machine', obj: r.mach, x: r.at.x, z: r.at.z, t: 0 }; }
      G.sfx.done(); W.burst(r.at.x, r.at.y + 1.6, r.at.z, '🥫', 8, { spread: 3, up: 5 });
      if (G.super) K.later(0.2, () => G.super.unlock(step.power));
      return true;
    },
    interact(id, step, ms, p) { const w = WAYS[step.way]; return w.interact && w.interact(id, step, ms, p, R(id)); },
    goal: (id, step) => WAYS[step.way].goal(R(id)), left: () => '', end: clean,
  };
  S.WAYS = WAYS; S.look = looking;
}

window.CFTRogues = { attach };
})();
