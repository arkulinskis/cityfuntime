/* City Fun Time: weird rooftops (2026-12-28, the user: "improve rooftops? the player will spend a lot of time on them, so making
   them fun could be great... occasional weird stuff, like 10 things"). About every fifth flat roof that is big enough has one of
   ten things on it, always the same one on the same building (picked from the building's id, nothing saved for that):
     tub      a hot tub with a giant rubber duck and flamingos: E = soak (energy, health)      jump in = splash
     pigeons  the pigeon parliament: E = propose a law, they vote
     sofa     somebody's living room without the room: E = sit down and watch television
     cushion  a giant whoopee cushion: jump on it, a loud noise throws you over the next roof
     gnomes   a circle of gnomes round a fire. They only move while you are not looking.
     golf     one hole of mini golf with a windmill: E = putt where you look, as hard as the arrow is long
     disco    a dance floor that lights up under your feet: E = dance
     ufo      a flying saucer with a wheel clamp: E = pay its parking fine ($5), it leaves and says thanks in coins
     cat      a cat the size of a van, asleep: land on it softly, E = pet it
     toaster  a toaster as big as you: stand on it, E = push the lever, DING, you are toast
   The roofs' own surfaces are in cft-gfx.js (flatRoof), chimneys, tanks and skylights in cft-world.js (roofKit).

   const R = CFTRoofs.attach(G, api)   by cft-game.js after G.wild (G.roofs = R). api: {bump, bumpTo}
   R.interaction(p) · R.tick(dt, paused) · R.markers(list) · R.find(kind) (tests) · R.destroy()
   Data: D.TUNE.roofs, D.ROOFS (cft-content.js). State: save.roofs {kinds {kind: day}, seen [building ids]}. Counters: roofs, roofkinds. */
(function () {
'use strict';
const TAU = Math.PI * 2;
function hash(n) { n = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
const idNum = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, T = D.TUNE.roofs, KINDS = D.ROOFS, GEO = W.GEO, LOW = !W.renderer.shadowMap.enabled;
  const P = () => W.player.pos, R = { items: new Map() };
  const ball = new THREE.SphereGeometry(0.5, 22, 16).toNonIndexed(), drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 28).toNonIndexed(), ring = new THREE.TorusGeometry(0.5, 0.1, 10, 30).rotateX(Math.PI / 2).toNonIndexed(), half = new THREE.SphereGeometry(0.5, 24, 10, 0, TAU, 0, Math.PI / 2).toNonIndexed();
  const own = [ball, drum, ring, half], geos = {}, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  let alive = true, scanT = 0, t = 0, on = null; const paid = new Map();   // on = what you sit in or dance on: {q, pose, lx, lz, y, yaw, each(dt)}
  function st() { const s = G.save; if (!s.roofs || typeof s.roofs !== 'object') s.roofs = {}; const r = s.roofs; if (!r.kinds || typeof r.kinds !== 'object') r.kinds = {}; if (!Array.isArray(r.seen)) r.seen = []; return r; }
  const sfx = (k, ...a) => { const S = G.chaos && G.chaos.sfx; if (S && S[k]) S[k](...a); else if (G.sfx[k]) G.sfx[k](...a); };
  const pop = (q, y, s, col, size) => W.pop(q.x, q.y + y, q.z, s, col || '#ffc21f', size || 0.9);
  const loc = (q, x, z) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.ang), s = Math.sin(q.ang); return [dx * c - dz * s, dx * s + dz * c]; };
  const wld = (q, lx, lz) => { const c = Math.cos(q.ang), s = Math.sin(q.ang); return [q.x + lx * c + lz * s, q.z - lx * s + lz * c]; };

  // ------------------------------------------------------------------ the models: each built once, shared by every roof that has one
  const geo = (name, fn) => geos[name] || (geos[name] = (() => { const m = new W.Merge(); fn(m); return W.keepGeo(m.build()); })());
  // the modelled one once it is here (tools/models_sets.py); what glows or has a material of its own stays as it is
  const real = (o, name, mat) => { if (!mat) W.usePiece(o, 'r_' + name); return o; };
  const domeGlass = () => new THREE.MeshStandardMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, depthWrite: false });   // the saucer's
  function mesh(g, name, fn, mat, x, y, z) { const o = new THREE.Mesh(geo(name, fn), mat || W.MAT.vc); o.castShadow = !LOW && !mat; o.receiveShadow = !LOW && !mat; o.position.set(x || 0, y || 0, z || 0); g.add(o); return real(o, name, mat); }
  function many(g, name, fn, n, mat) { const o = new THREE.InstancedMesh(geo(name, fn), mat || W.MAT.vc, n); o.frustumCulled = false; o.castShadow = !LOW && !mat; g.add(o); return real(o, name, mat); }
  const setAt = (im, i, x, y, z, yaw, s, sy) => { _q.setFromAxisAngle(UP, yaw); im.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.set(s, sy || s, s))); im.instanceMatrix.needsUpdate = true; };
  const rod = (m, col, x1, y1, z1, x2, y2, z2, w) => { const a = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1), L = a.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, a.normalize())); m.add(GEO.CYL, col, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, e.x, e.y, e.z, w, L, w); };
  const eye = (m, x, y, z, r) => { m.add(ball, 0xffffff, x, y, z, 0, 0, 0, r, r, r); m.add(ball, 0x15131f, x, y, z - r * 0.34, 0, 0, 0, r * 0.5, r * 0.5, r * 0.4); };
  const birdGeo = m => { m.add(ball, 0x7d8796, 0, 0.2, 0.02, 0.25, 0, 0, 0.2, 0.19, 0.34); m.add(ball, 0x4f8f7c, 0, 0.31, -0.12, 0.3, 0, 0, 0.13, 0.18, 0.13); m.add(ball, 0x69727f, 0, 0.42, -0.15, 0, 0, 0, 0.13, 0.13, 0.14); m.add(GEO.CONE, 0xe8a34a, 0, 0.41, -0.245, -Math.PI / 2, 0, 0, 0.04, 0.08, 0.04);
    for (const s of [-1, 1]) { m.add(ball, 0xff7a1a, s * 0.055, 0.44, -0.18, 0, 0, 0, 0.035, 0.035, 0.035); m.add(ball, 0x5a6472, s * 0.09, 0.21, 0.05, 0.3, 0, 0, 0.07, 0.14, 0.28); rod(m, 0xe06a5a, s * 0.05, 0, 0, s * 0.05, 0.13, 0.02, 0.018); } m.box(0.11, 0.03, 0.18, 0x4a5260, 0, 0.17, 0.22, -0.2, 0, 0); };
  const flamingo = (m, x, z, a, k) => { const c = Math.cos(a), s = Math.sin(a), at = (g, col, px, py, pz, rx, sx, sy, sz) => m.add(g, col, x + px * c + pz * s, py * k, z - px * s + pz * c, rx, a, 0, sx * k, sy * k, sz * k); at(ball, 0xff7ab8, 0, 0.92, 0.05, 0, 0.32, 0.3, 0.52); at(ball, 0xf25a9a, 0, 0.98, 0.3, -0.5, 0.2, 0.14, 0.3);
    at(GEO.CYL, 0xff7ab8, 0, 1.13, -0.22, 0.35, 0.07, 0.42, 0.07); at(GEO.CYL, 0xff8fc4, 0, 1.4, -0.24, -0.5, 0.065, 0.24, 0.065); at(ball, 0xff7ab8, 0, 1.5, -0.32, 0, 0.13, 0.13, 0.17); at(GEO.CONE, 0x2a2430, 0, 1.45, -0.43, -2.2, 0.06, 0.15, 0.06); at(GEO.CYL, 0xe0609a, 0.04, 0.4, 0.02, 0, 0.03, 0.8, 0.03); at(GEO.CYL, 0xe0609a, -0.04, 0.55, 0.1, 0.9, 0.03, 0.4, 0.03); };

  // ------------------------------------------------------------------ the ten things. r = room it needs; solids {x, z, hx, hz | r, h, land};
  // make(g, q) builds it, tick(q, dt, near) moves it, act(q) -> {t, fn} | null is E
  const THINGS = {
    tub: { r: 2.5, solids: [{ x: 0, z: 0, r: 1.35, h: 0.62, land(q) { splash(q, 14); return 13; } }],
      make(g, q) {
        mesh(g, 'tub', m => { for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; m.box(0.385, 0.6, 0.09, i % 3 ? 0x9a6238 : 0x84502c, Math.sin(a) * 1.3, 0.3, Math.cos(a) * 1.3, 0, a, 0); } m.add(ring, 0x3a3f47, 0, 0.16, 0, 0, 0, 0, 2.7, 0.4, 2.7); m.add(ring, 0xb87a48, 0, 0.61, 0, 0, 0, 0, 2.6, 0.9, 2.6); m.box(0.75, 0.2, 0.42, 0x84502c, 0, 0.1, 1.62); m.box(0.75, 0.04, 0.46, 0xa9703f, 0, 0.22, 1.62);
          flamingo(m, -1.75, -0.9, 0.7, 1.05); flamingo(m, 1.8, -0.7, -0.9, 0.9); flamingo(m, -1.5, 1.25, 2.2, 0.8); for (const [x, c] of [[1.55, 0xffffff], [1.7, 0xff5c8a]]) m.add(drum, c, x, 0.05 + (c === 0xff5c8a ? 0.08 : 0), 1.15, 0, 0, 0, 0.36, 0.08, 0.36); });
        q.water = mesh(g, 'tubwater', m => { m.add(drum, 0x39c4d6, 0, 0, 0, 0, 0, 0, 2.5, 0.02, 2.5); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.25 + 0.9 * Math.sqrt(i / 26); m.add(ball, 0xf2fdff, Math.cos(a) * r, 0.01, Math.sin(a) * r, 0, 0, 0, 0.14 + 0.12 * hash(i), 0.07, 0.14 + 0.12 * hash(i + 9)); } }, null, 0, 0.5, 0); q.water.castShadow = false;
        q.duck = mesh(g, 'duck', m => { const Y = 0xffcf1f; m.add(ball, Y, 0, 0.22, 0.04, 0, 0, 0, 0.62, 0.46, 0.78); m.add(ball, Y, 0, 0.36, 0.38, -0.7, 0, 0, 0.3, 0.2, 0.34); m.add(ball, Y, 0, 0.62, -0.2, 0, 0, 0, 0.42, 0.42, 0.42); m.add(ball, 0xff7a1a, 0, 0.58, -0.43, 0, 0, 0, 0.2, 0.08, 0.18); for (const s of [-1, 1]) { eye(m, s * 0.1, 0.7, -0.36, 0.09); m.add(ball, 0xf2bd10, s * 0.29, 0.27, 0.08, 0, 0, s * 0.2, 0.12, 0.26, 0.42); } });
      },
      tick(q, dt) { const a = t * 0.3 + q.seed * 6; q.duck.position.set(Math.cos(a) * 0.62, 0.47 + Math.sin(t * 2) * 0.025, Math.sin(a) * 0.62); q.duck.rotation.set(Math.sin(t * 1.7) * 0.07, -a + Math.sin(t * 0.4), Math.sin(t * 2.1) * 0.07); q.water.rotation.y = t * 0.12; if (!LOW && Math.random() < dt * 0.8) W.burst(q.x, q.y + 0.7, q.z, '💨', 1, { spread: 0.7, up: 0.8, size: 0.4, life: 1.7, grav: -0.3 }); },
      act: q => ({ t: '🛁 Soak in the hot tub', fn() { splash(q, 6); settle(q, { pose: 'sit', lx: 0, lz: 0.75, y: 0.05, yaw: q.ang, each: rest, say: ['Ahhh.', 'Who left this here? Who cares.', 'The duck knows things.', 'Bubbles: maximum.'] }); } }) },

    pigeons: { r: 2.4, solids: [{ x: 0, z: -1.5, hx: 0.36, hz: 0.28, h: 0.8 }],
      make(g, q) {
        mesh(g, 'house', m => { for (let k = 0; k < 3; k++) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = s * (0.28 + i * 0.4), r = 1.5 + k * 0.42 - 0.3, y = 0.1 + k * 0.17; m.box(0.62 + k * 0.1, y * 2, 0.36, 0x6d4326, Math.sin(a) * r, y, Math.cos(a) * r - 0.75, 0, a, 0); m.box(0.62 + k * 0.1, 0.035, 0.38, 0x2f7a4c, Math.sin(a) * r, y * 2 + 0.015, Math.cos(a) * r - 0.75, 0, a, 0); }
          m.box(0.72, 0.7, 0.5, 0x7a4b2a, 0, 0.35, -1.5); m.box(0.82, 0.06, 0.6, 0x9a6238, 0, 0.73, -1.5); m.add(drum, 0xffc21f, 0, 0.42, -1.235, Math.PI / 2, 0, 0, 0.3, 0.03, 0.3); rod(m, 0xb8bcc4, 0.9, 0, -1.6, 0.9, 2.0, -1.6, 0.05); m.box(0.72, 0.42, 0.03, 0x2b6cb0, 1.27, 1.75, -1.6); m.add(ball, 0xf0d9a0, 1.27, 1.75, -1.62, 0, 0, 0, 0.28, 0.16, 0.05); });
        q.birds = []; q.im = many(g, 'bird', birdGeo, 19); q.birds.push({ x: 0, y: 0.76, z: -1.5, a: Math.PI, s: 1.35 });
        for (let k = 0; k < 3; k++) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = s * (0.28 + i * 0.4), r = 1.5 + k * 0.42 - 0.3; q.birds.push({ x: Math.sin(a) * r, y: 0.23 + k * 0.34, z: Math.cos(a) * r - 0.75, a: Math.atan2(Math.sin(a) * r, Math.cos(a) * r + 0.6), s: 0.95 + hash(k * 9 + i + s) * 0.2 }); }
      },
      tick(q, dt) { q.vote = Math.max(0, (q.vote || 0) - dt); const l = loc(q, P().x, P().z); q.birds.forEach((b, i) => { const look = q.near ? Math.atan2(b.x - l[0], b.z - l[1]) : b.a; let da = (look - b.a) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; const j = Math.floor(t * 1.4 + i * 0.37), tw = (hash(j * 7 + i) - 0.5) * 0.9, hop = q.vote > 0 && (i === 0 || hash(q.law * 31 + i) < 0.75) ? Math.abs(Math.sin(t * 9 + i)) * 0.24 : 0; b.c = (b.c || 0) + ((q.near && hash(j + i * 13) < 0.7 ? clamp(da, -1.2, 1.2) : tw) - (b.c || 0)) * Math.min(1, dt * 9); setAt(q.im, i, b.x, b.y + hop, b.z, b.a + b.c, b.s); }); },
      act: q => ({ t: '🐦 Propose a law', fn() { if (q.vote > 0) return; q.vote = 2.6; q.law = Math.floor(Math.random() * 1e4); const w = wld(q, 0, -1.5), yes = Math.random() < 0.8; for (let i = 0; i < 3; i++) sfx('squeak'); W.pop(w[0], q.y + 2, w[1], yes ? 'COO! COO! COO!' : 'BOO! (COO!)', '#b79cff', 1); U.toast('🐦 ' + pick(yes ? KINDS.pigeons.yes : KINDS.pigeons.no)); W.burst(w[0], q.y + 1.4, w[1], yes ? '🍞' : '🪶', 6, { spread: 2.5, up: 4 }); daily(q, 6); } }) },

    sofa: { r: 2.4, solids: [{ x: 0, z: 1.05, hx: 1.0, hz: 0.4, h: 0.42, land() { sfx('boing'); return 10; } }, { x: 0, z: -1.35, hx: 0.5, hz: 0.25, h: 0.95 }],
      make(g, q) {
        mesh(g, 'sofa', m => { const S = 0xc2553a, L = 0xd9694a; m.add(drum, 0x2e5f7a, 0, 0.012, 0, 0, 0, 0, 3.9, 0.02, 3.4); m.add(drum, 0xe9d9b0, 0, 0.018, 0, 0, 0, 0, 3.3, 0.02, 2.8); m.add(drum, 0x2e5f7a, 0, 0.024, 0, 0, 0, 0, 2.7, 0.02, 2.2);
          m.box(1.9, 0.24, 0.78, S, 0, 0.2, 1.05); for (const x of [-0.42, 0.42]) { m.box(0.8, 0.13, 0.66, L, x, 0.36, 0.98); m.box(0.8, 0.46, 0.2, L, x, 0.62, 1.36, 0.15, 0, 0); } for (const s of [-1, 1]) { m.box(0.2, 0.52, 0.8, S, s * 0.98, 0.3, 1.05); m.add(drum, S, s * 0.98, 0.56, 1.05, Math.PI / 2, 0, 0, 0.24, 0.8, 0.24); } m.box(0.34, 0.34, 0.1, 0xffc21f, -0.6, 0.58, 1.18, 0.4, 0, 0.5);
          m.box(1.1, 0.36, 0.44, 0x6d4326, 0, 0.18, -1.35); m.box(0.92, 0.62, 0.4, 0x35302c, 0, 0.67, -1.35); m.box(0.74, 0.5, 0.02, 0x0c0d10, -0.06, 0.68, -1.145); for (const s of [-1, 1]) rod(m, 0xc8ccd2, 0, 0.97, -1.35, s * 0.3, 1.45, -1.4, 0.02); for (const y of [0.8, 0.66]) m.add(drum, 0xc8ccd2, 0.38, y, -1.14, Math.PI / 2, 0, 0, 0.07, 0.03, 0.07);
          rod(m, 0x3a3f47, 1.5, 0, 0.9, 1.5, 1.35, 0.9, 0.04); m.add(drum, 0x3a3f47, 1.5, 0.02, 0.9, 0, 0, 0, 0.34, 0.04, 0.34); m.add(new THREE.CylinderGeometry(0.16, 0.3, 0.32, 20).toNonIndexed(), 0xf6dfa8, 1.5, 1.45, 0.9); m.box(0.5, 0.05, 0.5, 0xe9e2d0, -0.5, 0.05, 0.1, 0, 0.3, 0); m.add(drum, 0xf0b840, -0.5, 0.085, 0.1, 0, 0, 0, 0.4, 0.02, 0.4); for (const [x, z] of [[-0.42, 0.2], [-0.6, 0.12], [-0.46, 0]]) m.add(drum, 0xc23a2a, x, 0.1, z, 0, 0, 0, 0.08, 0.02, 0.08); });
        q.scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.46), new THREE.MeshBasicMaterial({ color: 0x224466 })); q.scr.position.set(-0.06, 0.68, -1.13); g.add(q.scr);
      },
      tick(q) { const s = Math.floor(t * 1.6 + q.seed * 9), f = 0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 17); q.scr.material.color.setHSL(hash(s), 0.65, 0.34 + 0.24 * hash(s + 5)).multiplyScalar(f * 1.5); },
      act: q => ({ t: '🛋️ Sit down and watch', fn() { settle(q, { pose: 'sit', lx: -0.42, lz: 0.86, y: 0.16, yaw: q.ang, each: rest, say: KINDS.sofa.tv, at: [0, 1.7, -1.35] }); } }) },

    cushion: { r: 1.9, solids: [{ x: 0, z: 0, r: 1.55, h: 0.6, land(q) { q.sq = 1; toot(); pop(q, 1.8, pick(['PFFFRRRT!', 'BRAAAP!', 'THPPPT!']), '#ff5c8a', 1.3); W.burst(q.x, q.y + 0.4, q.z, '💨', 9, { spread: 6, up: 1.5, size: 0.8, life: 1.1 }); api.bump('cushions'); daily(q, 5); return T.cushion; } }],
      make(g, q) { q.bag = mesh(g, 'cushion', m => { m.add(ball, 0xe8457c, 0, 0.32, 0, 0, 0, 0, 3.1, 0.72, 3.1); m.add(ring, 0xc42f63, 0, 0.32, 0, 0, 0, 0, 2.78, 1.1, 2.78); m.box(0.7, 0.12, 0.9, 0xe8457c, 0, 0.3, -1.75); m.box(0.86, 0.17, 0.16, 0xc42f63, 0, 0.3, -2.15); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.26; m.box(0.13, 0.03, 0.34, 0xffd9e6, Math.sin(a) * 1.0, 0.655 - Math.abs(i - 3) * 0.008, 0.3 - Math.cos(a) * 1.0 + 0.55, 0.05, -a, 0); } }); },
      tick(q, dt) { q.sq = Math.max(0, (q.sq || 0) - dt * 1.4); const s = q.sq * Math.cos((1 - q.sq) * 22); q.bag.scale.set(1 + s * 0.14, clamp(1 - s * 0.7, 0.25, 1.5) + Math.sin(t * 1.5) * 0.015, 1 + s * 0.14); },
      act: () => null },

    gnomes: { r: 2.6, solids: [],
      make(g, q) {
        mesh(g, 'fire', m => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; m.add(ball, i % 2 ? 0x7d7a75 : 0x64615d, Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4, 0, a, 0, 0.22, 0.18, 0.18); } for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; rod(m, 0x5a3a22, Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3, -Math.cos(a) * 0.2, 0.18, -Math.sin(a) * 0.2, 0.09); } });
        q.fl = mesh(g, 'flame', m => { for (const [x, z, h, c] of [[0, 0, 0.62, 0xff7a1a], [0.1, 0.06, 0.42, 0xffa020], [-0.1, 0.03, 0.46, 0xff5a14], [0, -0.06, 0.34, 0xffe070]]) m.add(GEO.CONE, c, x, h / 2, z, 0, 0, 0, h * 0.42, h, h * 0.42); }, W.MAT.glow, 0, 0.1, 0);
        q.n = 7; q.im = many(g, 'gnome', m => { m.add(ball, 0x2f66b0, 0, 0.26, 0, 0, 0, 0, 0.42, 0.46, 0.36); m.box(0.4, 0.05, 0.36, 0x3a2a1a, 0, 0.24, 0); m.box(0.07, 0.07, 0.04, 0xffc21f, 0, 0.24, -0.19); for (const s of [-1, 1]) { m.add(ball, 0x3a2a1a, s * 0.1, 0.05, -0.05, 0, 0, 0, 0.17, 0.12, 0.26); m.add(ball, 0x2f66b0, s * 0.21, 0.31, -0.05, 0.5, 0, s * 0.4, 0.12, 0.27, 0.13); m.add(ball, 0xf0b690, s * 0.23, 0.2, -0.13, 0, 0, 0, 0.09, 0.09, 0.09); eye(m, s * 0.055, 0.58, -0.135, 0.055); }
          m.add(ball, 0xf0b690, 0, 0.55, 0, 0, 0, 0, 0.3, 0.28, 0.28); m.add(GEO.CONE, 0xf4f1ea, 0, 0.42, -0.1, 2.9, 0, 0, 0.27, 0.36, 0.16); m.add(ball, 0xe88a70, 0, 0.545, -0.165, 0, 0, 0, 0.09, 0.08, 0.08); m.add(GEO.CONE, 0xd8352b, 0, 0.84, 0.03, -0.12, 0, 0, 0.34, 0.5, 0.34); }, 8);
        home(q);
      },
      tick(q, dt) {   // they creep up while they are out of the picture, and freeze when you turn round
        q.fl.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 13) * 0.16, 1 + Math.cos(t * 11) * 0.08); q.fl.rotation.y = t * 2;
        const p = P(), l = loc(q, p.x, p.z), up = Math.abs(p.y - q.y) < 1.6, cam = W.camera.position, fx = -Math.sin(W.cam.yaw), fz = -Math.cos(W.cam.yaw); let close = 0;
        q.gn.forEach((n, i) => {
          const w = wld(q, n.x, n.z), cx = w[0] - cam.x, cz = w[1] - cam.z, d = Math.hypot(cx, cz) || 1, seen = (cx * fx + cz * fz) / d > 0.35, dx = l[0] - n.x, dz = l[1] - n.z, L = Math.hypot(dx, dz) || 1;
          if (up && !seen && !q.boo && L < 18 && L > 1.05) { const s = Math.min(L - 1, dt * 2.2), nx = n.x + dx / L * s, nz = n.z + dz / L * s, a = wld(q, nx, nz), rf = W.roofAt(a[0], a[1]); if (rf != null && Math.abs(rf - q.y) < 0.2 && q.gn.every(o => o === n || Math.hypot(o.x - nx, o.z - nz) > 0.42)) { n.x = nx; n.z = nz; n.moved = true; n.d = (n.d || 0) + s; } if (n.moved) n.a = Math.atan2(-dx, -dz); }
          if (up && seen && L < 7 && n.d > 1.5) close++;   // you turn round, and there they are
          setAt(q.im, i, n.x, 0, n.z, n.a, n.s);
        });
        if (close >= 3 && !q.boo) { q.boo = 25; sfx('squeak'); W.pop(p.x, p.y + 2.3, p.z, pick(['BOO!', 'GOTCHA!', 'gnome.']), '#e8453c', 1.2); U.toast('🧙 ' + pick(KINDS.gnomes.boo)); W.burst(p.x, p.y + 1, p.z, '🍄', 7, { spread: 3 }); daily(q, 12); }
        if (q.boo) { q.boo -= dt; if (q.boo <= 0) { q.boo = 0; home(q); } } else if (!q.near && Math.hypot(p.x - q.x, p.z - q.z) > 40) home(q);
      },
      act: q => ({ t: '🧙 Count the gnomes', fn() { const real = q.n, n = real + pick([-1, 0, 0, 1, 1]); U.toast('🧙 ' + (n === real ? KINDS.gnomes.count[0] : n > real ? KINDS.gnomes.count[1] : KINDS.gnomes.count[2]).replace('%n', n)); sfx('squeak'); } }) },

    golf: { r: 3.0, solids: [],
      make(g, q) {
        mesh(g, 'green', m => { m.box(2.0, 0.05, 5.3, 0x3f9a4c, 0, 0.025, 0); for (const s of [-1, 1]) { m.box(0.1, 0.16, 5.5, 0xd8453a, s * 1.05, 0.08, 0); m.box(2.2, 0.16, 0.1, 0xd8453a, 0, 0.08, s * 2.7); } m.add(drum, 0x0d1510, 0, 0.052, -2.1, 0, 0, 0, 0.3, 0.004, 0.3); m.add(ring, 0xf4f1ea, 0, 0.05, -2.1, 0, 0, 0, 0.3, 0.12, 0.3); rod(m, 0xf4f1ea, 0, 0, -2.1, 0, 1.5, -2.1, 0.03); m.add(GEO.CONE, 0xffc21f, 0.2, 1.36, -2.1, 0, 0, -Math.PI / 2, 0.26, 0.4, 0.03);
          for (const s of [-1, 1]) m.box(0.34, 0.6, 0.6, 0xf1ece0, s * 0.45, 0.3, -0.5); m.box(1.24, 0.5, 0.6, 0xf1ece0, 0, 0.8, -0.5); m.add(new THREE.ConeGeometry(0.88, 0.62, 4).rotateY(Math.PI / 4).toNonIndexed(), 0x2b6cb0, 0, 1.36, -0.5, 0, 0, 0, 1, 1, 0.75); m.add(drum, 0x3a3f47, 0, 1.0, -0.16, Math.PI / 2, 0, 0, 0.14, 0.14, 0.14); });
        q.fan = mesh(g, 'fan', m => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; m.box(0.2, 0.86, 0.03, i % 2 ? 0xe8453c : 0xffffff, -Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0, 0, 0, a); } }, null, 0, 1.0, -0.07);
        q.bl = mesh(g, 'gball', m => m.add(ball, 0xffffff, 0, 0, 0, 0, 0, 0, 0.13, 0.13, 0.13)); q.arrow = mesh(g, 'arrow', m => { m.box(0.09, 0.02, 1, 0xffc21f, 0, 0, -0.5); m.add(GEO.CONE, 0xff5c8a, 0, 0, -1.08, -Math.PI / 2, 0, 0, 0.26, 0.26, 0.04); }, W.MAT.glow); tee(q);
      },
      tick(q, dt) {
        const b = q.gb; q.fan.rotation.z = t * 1.3;
        if (b.v[0] || b.v[1]) for (let i = 0; i < 4; i++) {
          const h = dt / 4; b.x += b.v[0] * h; b.z += b.v[1] * h; const sp = Math.hypot(b.v[0], b.v[1]), k = Math.max(0, 1 - (1.5 / Math.max(sp, 0.01) + 0.25) * h); b.v[0] *= k; b.v[1] *= k; if (sp < 0.05) b.v = [0, 0];
          const hit = (a, lim, o) => { if (Math.abs(b[a]) > lim) { b[a] = Math.sign(b[a]) * lim; b.v[o] *= -0.7; if (Math.abs(b.v[o]) > 0.4) sfx('thump'); } }; hit('x', 0.935, 0); hit('z', 2.585, 1);
          if (Math.abs(b.z + 0.5) < 0.365) { const ax = Math.abs(b.x); if (ax > 0.215 && ax < 0.685) { const pz = 0.365 - Math.abs(b.z + 0.5), pi = Math.min(ax - 0.215, 0.685 - ax); if (pz < pi) { b.z += (b.z > -0.5 ? 1 : -1) * pz; b.v[1] *= -0.7; } else { b.x = Math.sign(b.x) * (ax < 0.45 ? 0.215 : 0.685); b.v[0] *= -0.7; } } }
          const d = Math.hypot(b.x, b.z + 2.1); if (d < 0.15 && sp < 4.2) { b.v = [0, 0]; hole(q); break; }
        }
        q.bl.position.set(b.x, 0.115 + (q.won ? -0.12 : 0), b.z); q.bl.rotation.x += Math.hypot(b.v[0], b.v[1]) * dt * 8;
        const w = wld(q, b.x, b.z), p = P(), ready = !q.won && !b.v[0] && !b.v[1] && Math.abs(p.y - q.y) < 1 && Math.hypot(p.x - w[0], p.z - w[1]) < 2.6; q.ready = ready; q.pow = 0.5 - 0.5 * Math.cos(t * 2.6); q.arrow.visible = ready;
        if (ready) { q.arrow.position.set(b.x, 0.14, b.z); q.arrow.rotation.y = W.cam.yaw - q.ang; q.arrow.scale.set(1, 1, 0.35 + q.pow * 1.3); }
        if (q.won) { q.won -= dt; if (q.won <= 0) { q.won = 0; tee(q); } }
      },
      act: q => q.ready ? { t: '⛳ Putt!', fn() { if (!q.ready) return; const a = W.cam.yaw - q.ang, v = 1.4 + q.pow * 6.2; q.gb.v = [-Math.sin(a) * v, -Math.cos(a) * v]; q.gb.n++; q.ready = false; sfx('thump'); G.sfx.tick(); W.player.face = W.cam.yaw; } } : null },

    disco: { r: 2.7, solids: [{ x: 1.95, z: -1.95, r: 0.32, h: 0.9 }, { x: -1.95, z: -1.95, r: 0.32, h: 0.9 }],
      make(g, q) {
        mesh(g, 'stage', m => { m.box(4.5, 0.05, 4.5, 0x1d1a2b, 0, 0.025, 0); for (const s of [-1, 1]) { m.box(0.6, 0.95, 0.5, 0x24222e, s * 1.95, 0.5, -1.95); m.add(drum, 0x4a4658, s * 1.95, 0.35, -1.69, Math.PI / 2, 0, 0, 0.42, 0.03, 0.42); m.add(drum, 0x4a4658, s * 1.95, 0.75, -1.69, Math.PI / 2, 0, 0, 0.24, 0.03, 0.24); rod(m, 0x9aa0a6, s * 2.15, 0, 2.15, s * 2.15, 3, 2.15, 0.06); rod(m, 0x9aa0a6, s * 2.15, 3, 2.15, 0, 3.25, 0, 0.05); } rod(m, 0x9aa0a6, 0, 3.25, 0, 0, 2.95, 0, 0.02); });
        q.im = many(g, 'tile', m => m.box(0.64, 0.03, 0.64, 0xffffff, 0, 0.06, 0), 36, W.MAT.glow); for (let i = 0; i < 36; i++) { setAt(q.im, i, (i % 6 - 2.5) * 0.7, 0, (Math.floor(i / 6) - 2.5) * 0.7, 0, 1); q.im.setColorAt(i, _c.set(0x222222)); }
        q.orb = mesh(g, 'orb', m => { m.add(ball, 0x8f96a3, 0, 0, 0, 0, 0, 0, 0.62, 0.62, 0.62); for (let j = 1; j < 9; j++) { const e = j / 9 * Math.PI, n = Math.max(3, Math.round(16 * Math.sin(e))); for (let i = 0; i < n; i++) { const a = (i + (j % 2) / 2) / n * TAU, r = 0.315; m.box(0.1, 0.09, 0.012, hash(i * 7 + j) < 0.5 ? 0xffffff : hash(i + j * 5) < 0.4 ? 0xb8d8ff : 0xd8dde6, Math.sin(a) * Math.sin(e) * r, Math.cos(e) * r, Math.cos(a) * Math.sin(e) * r, 0, a, 0); } } }, null, 0, 2.65, 0);
      },
      tick(q) {
        const p = P(), l = loc(q, p.x, p.z), up = q.near && Math.abs(p.y - q.y) < 0.6, beat = Math.floor(t * 2.1), k = q.near ? 1 : 0.45; q.orb.rotation.y = t * 1.1;
        for (let i = 0; i < 36; i++) { const x = (i % 6 - 2.5) * 0.7, z = (Math.floor(i / 6) - 2.5) * 0.7, d = Math.hypot(x - l[0], z - l[1]); if (up && d < 0.5) _c.set(0xffffff); else if (on && on.q === q) _c.setHSL((t * 0.3 + d * 0.12) % 1, 0.95, 0.32 + 0.28 * Math.max(0, Math.sin(t * 13 - d * 2.6))); else _c.setHSL(hash(i * 7 + beat * 13), 0.85, hash(i * 3 + beat) < 0.5 ? 0.42 : 0.14).multiplyScalar(k); q.im.setColorAt(i, _c); }
        q.im.instanceColor.needsUpdate = true;
      },
      act: q => { const l = loc(q, P().x, P().z); return Math.abs(l[0]) > 2.2 || Math.abs(l[1]) > 2.2 ? null : { t: '🕺 Dance', fn() { settle(q, { pose: 'dance', lx: clamp(l[0], -1.7, 1.7), lz: clamp(l[1], -1.2, 1.7), y: 0.08, yaw: W.cam.yaw + Math.PI, each(dt) { G.addHappy(dt * 1.2); on.b = (on.b || 0) - dt; if (on.b <= 0) { on.b = 0.476; sfx('thump'); const b = Math.floor(t * 2.1); if (G.chaos && G.chaos.synth) G.chaos.synth.chirp([220, 262, 330, 294][b % 4], [220, 262, 330, 294][b % 4] * 0.99, 0.16, 'square', 0.03); if (b % 4 === 0) W.burst(q.x, q.y + 2.4, q.z, '✨', 3, { spread: 3, up: 1 }); } }, say: ['Oh, you MOVE move.', 'The moon is clapping.', 'New move: The Confused Heron.', 'Floor: lit. You: also lit.'] }); } }; } },

    ufo: { r: 2.4, solids: [{ x: 0, z: 0, r: 1.5, h: 1.35, base: 0.75, land(q) { if (q.fly) return 0; sfx('squeak'); pop(q, 3, pick(['HEY! NEW PAINT!', 'DO NOT DENT', 'BEEP. RUDE.']), '#7dff9a', 0.9); return 15; } }],
      make(g, q) {
        q.ship = new THREE.Group(); g.add(q.ship);
        mesh(q.ship, 'saucer', m => { const M = 0xb9c2cf; m.add(ball, M, 0, 1.0, 0, 0, 0, 0, 3.1, 0.62, 3.1); m.add(ring, 0x8d97a6, 0, 1.0, 0, 0, 0, 0, 2.95, 1.2, 2.95); m.add(ball, 0x7f8998, 0, 0.82, 0, 0, 0, 0, 1.7, 0.5, 1.7); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; rod(m, 0x6b7482, Math.cos(a) * 0.7, 0.85, Math.sin(a) * 0.7, Math.cos(a) * 1.15, 0.04, Math.sin(a) * 1.15, 0.09); m.add(drum, 0x4a5260, Math.cos(a) * 1.15, 0.03, Math.sin(a) * 1.15, 0, 0, 0, 0.36, 0.06, 0.36); }
          m.add(ball, 0x6fd36a, 0, 1.52, 0, 0, 0, 0, 0.42, 0.5, 0.38); for (const s of [-1, 1]) m.add(ball, 0x0c1410, s * 0.1, 1.56, -0.15, 0, 0, s * 0.5, 0.12, 0.2, 0.08); m.add(ring, 0x8d97a6, 0, 1.27, 0, 0, 0, 0, 1.1, 0.5, 1.1); m.box(0.3, 0.2, 0.02, 0xfff27a, 0.35, 1.3, -0.72, -0.9, 0.3, 0); });
        const gl = new THREE.Mesh(half, domeGlass()); gl.scale.set(1.08, 1.15, 1.08); gl.position.y = 1.27; q.ship.add(gl); q.glass = gl;
        q.lamps = many(q.ship, 'lamp', m => m.add(ball, 0xffffff, 0, 0, 0, 0, 0, 0, 0.16, 0.16, 0.16), 10, W.MAT.glow); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; setAt(q.lamps, i, Math.cos(a) * 1.56, 1.0, Math.sin(a) * 1.56, 0, 1); q.lamps.setColorAt(i, _c.set(0xffffff)); }
        q.clamp = mesh(g, 'clamp', m => { const a = 0.5, x = Math.cos(a) * 1.15, z = Math.sin(a) * 1.15; m.box(0.5, 0.26, 0.18, 0xffc21f, x, 0.15, z - 0.2, 0, -a, 0); m.box(0.5, 0.26, 0.18, 0xffc21f, x, 0.15, z + 0.2, 0, -a, 0); m.add(drum, 0xe8453c, x + 0.24, 0.2, z, 0, 0, Math.PI / 2, 0.34, 0.08, 0.34); });
      },
      tick(q, dt) {
        for (let i = 0; i < 10; i++) q.lamps.setColorAt(i, _c.setHSL(i / 10, 0.9, (i + Math.floor(t * (q.fly ? 12 : 3))) % 3 ? 0.18 : 0.62)); q.lamps.instanceColor.needsUpdate = true;
        if (!q.fly) { q.ship.position.y = 0; return; }
        q.fly += dt; const f = q.fly, S = q.ship; q.clamp.visible = false;
        if (f < 7) { S.visible = true; S.position.set(Math.sin(f * 3) * 0.4 * Math.min(1, f), f < 4 ? 3.2 * (1 - Math.cos(Math.min(1, f / 2) * Math.PI)) / 2 : 3.2 + (f - 4) ** 3 * 3, f < 4 ? 0 : -((f - 4) ** 3) * 4); S.rotation.set(f < 4 ? Math.sin(f * 4) * 0.12 : -0.35, f * 2.2, Math.sin(f * 3.1) * 0.1);
          if (!q.paid && f > 2.6) { q.paid = true; W.burst(q.x, q.y + 3.4, q.z, '🪙', 14, { spread: 3, up: 2 }); G.sfx.cash(); G.addMoney(25 + 5 * G.level(), 'from a grateful alien'); pop(q, 2.4, pick(['THANK BEEP!', '10/10 HUMAN', 'WE COME IN PIECES. PEACE!']), '#7dff9a', 1); } }
        else S.visible = false;
        if (f > T.ufoBack && !q.near) { q.fly = 0; q.paid = false; S.visible = true; S.position.set(0, 0, 0); S.rotation.set(0, 0, 0); q.clamp.visible = true; }   // back, badly parked again
      },
      act: q => q.fly ? null : { t: '🛸 Pay its parking fine ($5)', fn() { if (q.fly) return; if ((G.save.money || 0) < 5) { U.toast('🛸 It needs $5. The alien turns out its pockets: one moon rock, no change.'); return; } G.addMoney(-5, 'parking fine (interstellar)'); q.fly = 0.01; G.sfx.done(); if (G.chaos && G.chaos.synth) G.chaos.synth.chirp(180, 1400, 2.4, 'sine', 0.06); U.toast('🛸 ' + pick(KINDS.ufo.bye)); } } },

    cat: { r: 2.3, solids: [{ x: 0, z: 0, r: 1.5, h: 1.0, land(q) { q.sq = 1; purr(q); pop(q, 2.2, pick(['MRRP?', 'mrow.', '*purr*', 'five more minutes']), '#ffb36b', 0.95); return 14; } }],
      make(g, q) {
        const F = 0xe39a4c, S = 0xb86d2a, C = 0xf6e3c6;
        mesh(g, 'mat', m => { m.add(drum, 0x7a3f6b, 0, 0.05, 0, 0, 0, 0, 3.9, 0.1, 3.5); m.add(ring, 0x94527f, 0, 0.12, 0, 0, 0, 0, 3.8, 1.7, 3.4); });
        q.body = mesh(g, 'cat', m => { m.add(ball, F, 0.1, 0.55, 0.15, 0, 0.2, 0, 2.6, 1.15, 1.9); m.add(ball, F, 0.75, 0.6, 0.2, 0, 0, 0, 1.4, 1.15, 1.6); for (let i = 0; i < 5; i++) { const x = -0.6 + i * 0.42, k = Math.sqrt(Math.max(0.05, 1 - ((x - 0.1) / 1.35) ** 2)); m.add(ball, S, x, 0.57 + 0.24 * k, 0.17, 0, 0.12, 0, 0.17, 0.72 * k, 1.5 * k); }
          for (let i = 0; i < 16; i++) { const a = 0.35 - i * 0.155, r = 1.36; m.add(ball, i > 12 ? C : i % 4 < 2 ? F : S, 0.15 + Math.cos(a) * r, 0.28, 0.12 + Math.sin(a) * r * 0.86, 0, -a, 0, 0.36, 0.38, 0.4); } });
        q.head = mesh(g, 'cathead', m => { m.add(ball, F, 0, 0, 0, 0, 0, 0, 1.05, 0.86, 0.92); for (const s of [-1, 1]) { m.add(GEO.CONE, F, s * 0.33, 0.46, 0.06, 0, 0, -s * 0.28, 0.34, 0.42, 0.22); m.add(GEO.CONE, 0xf0a0a0, s * 0.325, 0.44, -0.02, 0, 0, -s * 0.28, 0.2, 0.28, 0.12); m.add(ball, C, s * 0.13, -0.16, -0.4, 0, 0, 0, 0.32, 0.24, 0.22); m.add(ball, S, s * 0.3, 0.27, -0.24, 0.5, 0, s * 0.7, 0.1, 0.05, 0.3); for (const k of [-1, 0, 1]) rod(m, 0xffffff, s * 0.24, -0.15 + k * 0.03, -0.46, s * 0.72, -0.12 + k * 0.12, -0.42, 0.012); }
          m.add(ball, S, 0, 0.36, -0.2, 0.5, 0, 0, 0.09, 0.06, 0.3); m.add(ball, 0xe0707a, 0, -0.06, -0.485, 0, 0, 0, 0.12, 0.08, 0.08); }, null, -0.95, 0.5, -0.72); q.head.rotation.y = 0.45; q.head.rotation.z = 0.08;
        q.shut = mesh(q.head, 'lids', m => { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; m.box(0.075, 0.03, 0.03, 0x3a2414, s * 0.24 + Math.sin(a) * 0.115, 0.13 - Math.cos(a) * 0.05, -0.425 + Math.abs(i - 2) * 0.006, 0, 0, a * 0.8); } });
        q.open = mesh(q.head, 'eyes', m => { for (const s of [-1, 1]) { m.add(ball, 0xb8e05a, s * 0.24, 0.1, -0.385, 0, 0, 0, 0.24, 0.2, 0.12); m.add(ball, 0x111111, s * 0.24, 0.1, -0.435, 0, 0, 0, 0.055, 0.17, 0.04); } }); q.open.visible = false;
        mesh(g, 'paws', m => { for (const [x, z] of [[-1.25, -0.98], [-0.72, -1.2]]) { m.add(ball, C, x, 0.2, z, 0, 0.45, 0, 0.42, 0.26, 0.56); } });
      },
      tick(q, dt) {
        q.sq = Math.max(0, (q.sq || 0) - dt * 1.6); q.wake = Math.max(0, (q.wake || 0) - dt); const b = Math.sin(t * 1.5 + q.seed * 9), s = q.sq * Math.cos((1 - q.sq) * 16); q.body.scale.set(1 + s * 0.08, 1 + b * 0.035 - s * 0.32, 1 + b * 0.012 + s * 0.08); q.head.position.y = 0.5 + b * 0.015 - s * 0.06; q.shut.visible = !(q.open.visible = q.wake > 0);
        q.z = (q.z || 0) - dt; if (q.z <= 0 && !q.wake) { q.z = 2.6; if (q.near) { const w = wld(q, -0.95, -0.72); W.burst(w[0], q.y + 1.2, w[1], '💤', 1, { spread: 0.4, up: 1.2, size: 0.5, life: 2, grav: -0.4 }); } }
      },
      act: q => ({ t: '🐈 Pet the enormous cat', fn() { q.wake = 2.4; q.sq = 0.5; purr(q); const w = wld(q, -0.95, -0.72); W.burst(w[0], q.y + 1.3, w[1], '❤️', 6, { spread: 1.5, up: 3 }); if (!(q.pet > t)) { q.pet = t + 20; G.addHappy(4); U.toast('🐈 ' + pick(KINDS.cat.pet)); } daily(q, 6); } }) },

    toaster: { r: 2.0, solids: [{ x: 0, z: 0, hx: 1.05, hz: 0.6, h: 1.3 }],
      make(g, q) {
        mesh(g, 'toaster', m => { const M = 0xc9d0d8, K = 0x23252b; m.box(2.0, 0.12, 1.1, K, 0, 0.08, 0); m.box(1.8, 1.0, 1.04, M, 0, 0.66, 0); for (const s of [-1, 1]) { m.add(drum, M, s * 0.9, 0.66, 0, 0, 0, 0, 0.3, 1.0, 1.0); m.add(drum, 0xaab2bc, 0, 1.13, s * 0.4, 0, 0, Math.PI / 2, 0.24, 1.8, 0.24); m.box(1.34, 0.05, 0.05, K, 0, 1.24, s * 0.34); m.box(0.1, 0.05, 0.98, K, s * 0.66, 1.24, 0); }
          m.box(1.5, 0.08, 0.96, 0xaab2bc, 0, 1.19, 0); for (const s of [-1, 1]) m.box(1.2, 0.03, 0.2, 0x0b0b0d, 0, 1.235, s * 0.2); m.box(0.04, 0.72, 0.08, K, 1.06, 0.7, 0); m.add(drum, 0xe8453c, 0.62, 0.42, -0.53, Math.PI / 2, 0, 0, 0.24, 0.08, 0.24); m.box(0.03, 0.1, 0.04, 0xffffff, 0.62, 0.48, -0.58); m.add(ball, 0xf0b070, -0.35, 0.72, -0.5, 0, 0, 0, 0.3, 0.28, 0.08); });
        q.lever = mesh(g, 'lever', m => m.box(0.22, 0.12, 0.32, 0xe8453c, 0, 0, 0), null, 1.16, 1.0, 0); q.hot = mesh(g, 'hot', m => { for (const s of [-1, 1]) m.box(1.16, 0.012, 0.17, 0xffffff, 0, 0, s * 0.2); }, new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 1.256, 0);
        q.bread = many(g, 'toast', m => { m.box(1.0, 0.72, 0.13, 0xd9a05a, 0, 0.36, 0); m.add(drum, 0xd9a05a, -0.24, 0.72, 0, Math.PI / 2, 0, 0, 0.52, 0.13, 0.42); m.add(drum, 0xd9a05a, 0.24, 0.72, 0, Math.PI / 2, 0, 0, 0.52, 0.13, 0.42); for (const s of [-1, 1]) m.box(0.8, 0.62, 0.02, 0xf2cf8e, 0, 0.42, s * 0.066); }, 2);
        q.fl = 0;
      },
      tick(q, dt) {
        if (q.heat > 0) { q.heat -= dt; if (Math.floor(q.heat * 4) !== Math.floor((q.heat + dt) * 4)) G.sfx.tick(); if (q.heat <= 0) ding(q); }
        q.fl = Math.max(0, (q.fl || 0) - dt); const h = q.heat > 0 ? 1 - q.heat / T.toast : 0; q.lever.position.y = q.heat > 0 ? 0.5 : 1.0; q.hot.material.color.setRGB(1.4 * h, 0.35 * h * h, 0.02);
        const f = q.fl > 0 ? T.toastFly - q.fl : 0, y = q.heat > 0 ? 0.42 : q.fl > 0 ? Math.max(0.62, 0.62 + 15 * f - 9.8 * f * f) : 0.62; for (const i of [0, 1]) { const sp = y > 1.3 ? f * (i ? 7 : -6) : 0; _q.setFromEuler(new THREE.Euler(sp, 0, sp * 0.4)); q.bread.setMatrixAt(i, _m.compose(_p.set(0, y, i ? 0.2 : -0.2), _q, _s.set(1, 1, 1))); } q.bread.instanceMatrix.needsUpdate = true;
      },
      act: q => q.heat > 0 || q.fl > 0 ? null : { t: '🍞 Push the lever', fn() { q.heat = T.toast; G.sfx.snap(); pop(q, 2.2, Math.abs(P().y - q.y - 1.3) < 0.6 ? 'stay there...' : 'climb on top!', '#ffc21f', 0.8); } } },
  };
  function splash(q, n) { W.burst(q.x, q.y + 0.6, q.z, '💧', n, { spread: 4, up: 5 }); if (G.chaos && G.chaos.synth) G.chaos.synth.noise(0.35, 0.16, 900, 0.6); }
  function toot() { const S = G.chaos && G.chaos.sfx; if (S && S.fart) S.fart(0.9, 0.22); else G.sfx.bonk(); }
  function purr() { const s = G.chaos && G.chaos.synth; if (s) for (let i = 0; i < 9; i++) setTimeout(() => { if (alive) s.noise(0.07, 0.09, 110, 2.5); }, i * 95); }
  function home(q) { q.gn = Array.from({ length: q.n }, (_, i) => { const a = i / q.n * TAU + q.seed; return { x: Math.cos(a) * 1.15, z: Math.sin(a) * 1.15, a: Math.PI / 2 - a, s: 0.95 + hash(i + q.b.si) * 0.35 }; }); }
  function tee(q) { q.gb = { x: (Math.random() - 0.5) * 0.9, z: 2.05, v: [0, 0], n: 0 }; }
  function hole(q) { const n = q.gb.n; q.won = 3; pop({ x: wld(q, 0, -2.1)[0], y: q.y, z: wld(q, 0, -2.1)[1] }, 1.9, n === 1 ? 'HOLE IN ONE!' : n === 2 ? 'BIRDIE! (pigeon)' : 'IN! ' + n + ' putts', '#ffc21f', 1.2); W.burst(...[wld(q, 0, -2.1)].flatMap(w => [w[0], q.y + 0.4, w[1]]), n === 1 ? '🎉' : '⭐', 12, { spread: 4 }); G.sfx.done(); if (n === 1) { api.bump('holeinone'); G.addMoney(30 + 4 * G.level(), 'hole in one'); } daily(q, 12); }
  function ding(q) {   // DING: the toast goes up, and so does whoever stands on it
    q.fl = T.toastFly; G.sfx.pick(); if (G.chaos && G.chaos.synth) G.chaos.synth.chirp(2100, 2050, 0.9, 'sine', 0.12); pop(q, 2.4, 'DING!', '#ffc21f', 1.4); W.burst(q.x, q.y + 1.5, q.z, '🔥', 5, { spread: 1.5, up: 5 }); const p = P(), l = loc(q, p.x, p.z), pl = W.player;
    if (Math.abs(l[0]) < 1.2 && Math.abs(l[1]) < 0.8 && p.y > q.y + 0.9 && p.y < q.y + 2.2) { pl.vy = T.launch; p.y = Math.max(p.y, q.y + 1.36); pl.grounded = false; pl.jumps = 1; pl.fell = 0; toot(); api.bump('flung'); daily(q, 8); } else if (!(q.ate > t)) { q.ate = t + 30; G.addEnergy(6); U.feed('🍞', 'Toast. Slightly roof-flavoured. +6 energy'); }
  }
  function daily(q, n) { const day = G.save.day; if (paid.get(q.b.id) === day) return; paid.set(q.b.id, day); G.addXp(n * 3, 'explore'); G.addHappy(2); }   // the fun part pays a little, once a day per roof
  // ---- sitting, soaking, dancing: you stay there until you move
  function settle(q, o) { const w = wld(q, o.lx, o.lz); on = Object.assign({ q, t: 0, say: null, sayT: 0.8, sec: 0 }, o); on.x = w[0]; on.z = w[1]; hold(); W.player.face = W.player.heading = o.yaw; W.pose = o.pose; W.cam.dist = Math.max(W.cam.dist, 4); daily(q, 5); }
  function hold() { const pl = W.player; pl.pos.set(on.x, on.q.y + on.y, on.z); pl.vel.set(0, 0, 0); pl.vy = 0; }
  function getUp() { if (!on) return; const o = on; on = null; if (W.pose === o.pose) W.pose = null; const w = o.pose === 'dance' ? [o.x, o.z] : wld(o.q, o.lx + (o.q.k === 'sofa' ? 1.6 : 0), o.q.k === 'tub' ? 1.95 : 0.4); if (W.roofAt(w[0], w[1]) != null) { P().x = w[0]; P().z = w[1]; } P().y = o.q.y + 0.05; }
  function rest(dt) { on.sec += dt; if (on.sec > 1) { on.sec = 0; if (on.t < T.restSecs) { G.addEnergy(T.rest); G.addHappy(0.6); } } }
  function onTick(dt) {
    const i = W.input, o = on; if (i.f || i.b || i.l || i.r || i.jx || i.jy || i.jump || W.ride().mode !== 'foot' || !o.q.g.parent || Math.hypot(P().x - o.x, P().z - o.z) > 3) { if (Math.hypot(P().x - o.x, P().z - o.z) > 3) { if (W.pose === o.pose) W.pose = null; on = null; } else getUp(); return; }
    o.t += dt; hold(); W.pose = o.pose; if (o.each) o.each(dt); o.sayT -= dt; if (o.say && o.sayT <= 0) { o.sayT = 5.5; o.i = o.i == null ? Math.floor(Math.random() * o.say.length) : (o.i + 1) % o.say.length; const a = o.at ? wld(o.q, o.at[0], o.at[2]) : [o.x, o.z]; W.pop(a[0], o.q.y + (o.at ? o.at[1] : 2.1), a[1], o.say[o.i], '#ffffff', 0.62); }
  }

  // ------------------------------------------------------------------ standing on them, bumping into them (W.plats, cft-world.js)
  const _f = { y: 0, vx: 0, vz: 0, land: null, q: null, s: null };
  const each = (x, z, pad, fn) => { for (const q of R.items.values()) { if (Math.abs(q.x - x) > 4 || Math.abs(q.z - z) > 4 || (on && on.q === q) || q.fly) continue; const l = loc(q, x, z); for (const s of THINGS[q.k].solids) { const dx = l[0] - s.x, dz = l[1] - s.z; if (s.r ? dx * dx + dz * dz < (s.r + pad) ** 2 : Math.abs(dx) < s.hx + pad && Math.abs(dz) < s.hz + pad) fn(q, s, dx, dz, l); } } };
  const plat = {
    floor(x, z, y) { let best = null; each(x, z, 0.1, (q, s) => { const h = q.y + s.h; if (y < h - 0.75 || (best && h <= best.y)) return; _f.y = h; _f.q = q; _f.s = s; _f.land = land; best = _f; }); return best; },
    top(x, z, y) { let r = null; each(x, z, 0.3, (q, s) => { const h = q.y + s.h; if (h > y - 0.6 && y > q.y - 0.5 && (r == null || h > r)) r = h; }); return r; },
    push(pos, rad, footY) { let hit = false; each(pos.x, pos.z, rad, (q, s, dx, dz, l) => { const y = footY != null ? footY : W.standAt(pos.x, pos.z); if (y > q.y + s.h - 0.6 || y + 1.2 < q.y + (s.base || 0)) return; if (s.r) { const d = Math.hypot(dx, dz) || 0.01, k = (s.r + rad) / d; l[0] = s.x + dx * k; l[1] = s.z + dz * k; } else { const px = s.hx + rad - Math.abs(dx), pz = s.hz + rad - Math.abs(dz); if (px < pz) l[0] += (Math.sign(dx) || 1) * px; else l[1] += (Math.sign(dz) || 1) * pz; } const w = wld(q, l[0], l[1]); pos.x = w[0]; pos.z = w[1]; hit = true; }); return hit; },
  };
  const land = fall => _f.s && _f.s.land && fall > 4 ? _f.s.land(_f.q, fall) || 0 : 0;
  W.plats.push(plat);

  // ------------------------------------------------------------------ which roof has what
  const NAMES = Object.keys(THINGS), KIT_R = { tank: 2.1, sky: 1.5, plant: 2.1, chimney: 0.8, terrace: 2.4 };
  function spot(b, r, h) {   // a free place on b's roof for something r metres round, or null
    const kit = (b.sub && b.sub.kit || []).filter(e => e[9] === b.si && KIT_R[W.kitName(e[0])]), w = b.x1 - b.x0, d = b.z1 - b.z0, mids = b.h >= D.TUNE.wild.viewMinH ? [[b.cx, b.cz], [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]] : [];   // tall ones keep the middle free: an antenna may stand there (cft-wild.js)
    for (let k = 0; k < 26; k++) {
      const x = (b.x0 + b.x1) / 2 + (hash(h + k * 5) - 0.5) * (k ? w * 0.85 : 0), z = (b.z0 + b.z1) / 2 + (hash(h + k * 5 + 1) - 0.5) * (k ? d * 0.85 : 0); let ok = W.inRings(b.rings, x, z);
      for (let a = 0; ok && a < 12; a++) ok = W.inRings(b.rings, x + Math.cos(a * TAU / 12) * (r + 0.4), z + Math.sin(a * TAU / 12) * (r + 0.4));
      if (ok && !kit.some(e => Math.hypot(e[1] - x, e[3] - z) < r * 0.92 + KIT_R[W.kitName(e[0])] * 0.8) && !mids.some(m => Math.hypot(m[0] - x, m[1] - z) < r + 1.2)) return { x, z };
    }
    return null;
  }
  function plan(b) {   // -> {k, x, z} | null, worked out once per building
    if (b.odd !== undefined) return b.odd;
    b.odd = null; const h = idNum(b.id); if (b.g || b.m > 0.5 || b.area < T.area || b.h < T.minH || b.h > T.maxH || hash(h) > T.chance) return null;
    const order = NAMES.map((k, i) => [hash(h + 11 + i * 17) + (k === 'cushion' ? 0.35 : k === 'golf' && b.area > 250 ? -0.45 : THINGS[k].r < 2.3 ? 0.12 : 0), k]).sort((u, v) => u[0] - v[0]);   // what needs little room fits everywhere: the big ones go first
    for (const [, k] of order) { const s = spot(b, THINGS[k].r, h + 7); if (s && !(W.roofAt(s.x, s.z) > b.base + b.h + 0.6)) { let L = 0, a = 0; const p = b.p; for (let j = 0; j < p.length; j += 2) { const dx = p[(j + 2) % p.length] - p[j], dz = p[(j + 3) % p.length] - p[j + 1], d = Math.hypot(dx, dz); if (d > L) { L = d; a = Math.atan2(-dz, dx); } } return (b.odd = { k, x: s.x, z: s.z, ang: a + Math.floor(hash(h + 3) * 4) * Math.PI / 2 }); } }
    return null;
  }
  function put(b, o) { const g = new THREE.Group(), q = { b, k: o.k, x: o.x, z: o.z, y: b.base + b.h, ang: o.ang, g, seed: hash(idNum(b.id) + 5), near: false }; g.position.set(q.x, q.y, q.z); g.rotation.y = q.ang; THINGS[o.k].make(g, q); W.scene.add(g); R.items.set(b.id, q); return q; }
  function drop(q) { W.scene.remove(q.g); R.items.delete(q.b.id); q.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); for (const o of [q.scr, q.glass]) if (o) o.material.dispose(); if (q.scr) q.scr.geometry.dispose(); if (q.hot) q.hot.material.dispose(); if (on && on.q === q) { if (W.pose === on.pose) W.pose = null; on = null; } }
  function scan() {
    const p = P(), want = [];
    for (const s of W.subsNear(p.x, p.z, T.far)) for (const b of s.buildings) { if (b.base == null || b.gone) continue; const d = Math.hypot(b.cx - p.x, b.cz - p.z); if (d > T.far) continue; if (plan(b) && !(G.build && G.build.isBase && G.build.isBase(b))) want.push([d, b]); }
    want.sort((a, c) => a[0] - c[0]); want.length = Math.min(want.length, T.most); const keep = new Set(want.map(w => w[1].id));
    for (const q of [...R.items.values()]) { const w = want.find(e => e[1].id === q.b.id); if (!keep.has(q.b.id) || w[1] !== q.b || Math.abs(q.b.base + q.b.h - q.y) > 0.05) drop(q); }
    for (const [, b] of want) if (!R.items.has(b.id)) { put(b, b.odd); break; }   // one at a time: no hitch
  }
  function found(q) {
    const s = st(), D1 = KINDS[q.k], fresh = !s.kinds[q.k]; if (!fresh && s.seen.includes(q.b.id)) return; if (!s.seen.includes(q.b.id)) { s.seen.push(q.b.id); if (s.seen.length > 400) s.seen.shift(); api.bump('roofs'); }
    if (!fresh) { G.addXp(12, 'explore'); U.feed(D1.e, D1.n + ' on another roof'); G.dirty(); return; }
    s.kinds[q.k] = G.save.day || 1; const n = NAMES.filter(k => s.kinds[k]).length; api.bumpTo('roofkinds', n); G.addXp(40 + 6 * G.level(), 'explore'); G.addMoney(T.pay, 'weird roof');
    U.banner(D1.e + ' ' + D1.n, D1.d + ' Weird roofs: ' + n + ' of ' + NAMES.length + '.', 'done'); G.sfx.done();
    if (n === NAMES.length) { G.addMoney(T.all, 'every weird roof there is'); W.burst(q.x, q.y + 2, q.z, '🎉', 20, { spread: 6, up: 6 }); }
    G.dirty();
  }
  R.interaction = function (p) {
    if (on) return { t: on.pose === 'dance' ? '🕺 Stop dancing' : '🧍 Get up', fn: getUp };
    if (W.ride().mode !== 'foot') return null;
    for (const q of R.items.values()) if (q.near && p.y > q.y - 0.5 && p.y < q.y + 2.4 && Math.hypot(q.x - p.x, q.z - p.z) < THINGS[q.k].r + 1.1) { const a = THINGS[q.k].act(q); if (a) return a; }
    return null;
  };
  R.markers = function (list) { const p = P(), s = st(); for (const q of R.items.values()) if (Math.hypot(q.x - p.x, q.z - p.z) < T.map) { const k = s.kinds[q.k]; list.push({ x: q.x, z: q.z, color: k ? '#b79cff' : '#ff8a1f', r: k ? 4 : 5, emoji: k ? KINDS[q.k].e : '❔', ring: '#1f1a3d' }); } };
  R.tick = function (dt, paused) {
    if (!alive) return; scanT -= dt; if (scanT <= 0) { scanT = 0.6; scan(); }
    if (paused) { if (on && G.state() === 'play') hold(); return; }
    t += dt; const p = P(); if (on) onTick(dt);
    for (const q of R.items.values()) { const d = Math.hypot(q.x - p.x, q.z - p.z); q.near = d < 9 && Math.abs(p.y - q.y) < 5; q.g.visible = d < T.far; if (d < T.move) THINGS[q.k].tick(q, dt); if (d < THINGS[q.k].r + 3 && p.y > q.y - 0.4 && p.y < q.y + 3) found(q); }
  };
  R.find = (k, r) => { const p = P(); let best = null, bd = 1e9; for (const s of W.subsNear(p.x, p.z, r || 400)) for (const b of s.buildings) { if (b.base == null || b.gone) continue; const o = plan(b); if (!o || (k && o.k !== k)) continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = Object.assign({ b, y: b.base + b.h }, o); } } return best; };
  R.model = k => { const g = new THREE.Group(), q = { b: { id: k, si: 0 }, k, x: 0, z: 0, y: -99, ang: 0, g, seed: 0.3, near: false }; THINGS[k].make(g, q); THINGS[k].tick(q, 0.001); return g; };   // for the showroom (tools/live/model_shots.py js:G.roofs.model('tub'))
  R.test = { THINGS, plan, spot, put, drop, get on() { return on; }, getUp };
  R.sample = () => new THREE.Mesh(half, domeGlass());   // for the shader warm-up (cft-game boot)
  R.destroy = function () { alive = false; for (const q of [...R.items.values()]) drop(q); const i = W.plats.indexOf(plat); if (i >= 0) W.plats.splice(i, 1); for (const k in geos) geos[k].dispose(); for (const g of own) g.dispose(); };
  st();
  return R;
}
window.CFTRoofs = { attach };
})();
