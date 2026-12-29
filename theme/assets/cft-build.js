/* City Fun Time: building (2026-12-24). The user: "building in the game... give some ideas", then "implement the best version
   you can for the build and destroy features. have fun with it". The ideas: research page "Building ideas". Building and
   destroying are one loop: what you smash becomes what you build with.

   MATERIALS (save.build.mats): 🪵 wood (benches, trees, houses), 🔩 metal (bins, lamps, cars, towers), 🧱 brick (knocked-down
     buildings), 🟢 goo (figments). They fly to you by themselves.
   BUILD MODE (C, or 🔨 on a phone): a ghost of the piece snaps to a 2 m grid turned like the street; blue = it fits, red = why
     not. Left click places, right click takes a piece back, the wheel (or 1-9) chooses, R turns, C or Esc stops. The game runs on.
   PIECES: D.BUILD.PIECES. Every one is good in a fight and for getting about: blocks and walls (climbable, figments have to
     chew through), ramps (cars jump off them), dream bridges, trampolines, fans, a cannon, a zapper, a pie thrower, a decoy of
     you, sticky goo, a campfire that heals, and the storm siren.
   ON THE STREET pieces last T.streetSecs (at most T.streetMax; traffic waits, then squeezes through) and MEGAs trample them.
   YOUR BASE: plant the 🏴 flag on any roof. Pieces on that roof stay for good (saved, at most T.baseMax), nothing knocks that
     building down, and visitors leave money every morning.
   THE STORM SIREN 📯: three waves of figments come for it. Keep it standing.

   const B = CFTBuild.attach(G, api)   by cft-game.js after G.house (G.build = B). api: {bump, bumpTo, spawnPickup}
   B.on() · B.toggle(v) · B.key(e) · B.wheel(dy) · B.place() · B.remove() (cft-ui input) · B.onKill(m) · B.onWreck(b, d) ·
   B.lure(m, d, dt, walk) (cft-fun: figments and pieces) · B.trample(x, z, r) (cft-camp MEGAs) · B.isBase(building) ·
   B.markers(list) · B.summary() (phone app) · B.goBase() · B.tick(dt, paused) · B.sample() · B.destroy()
   World: W.plats (stand on, bump into), W.trafficBlock, W.ramps. State: save.build {mats, base: {lat, lon, a, p: [[kind, x, y,
   z, turn]]}, day, best}. Counters: built, built_<kind>, flung (thrown up by a gadget), cannoned, raids, raidbest, scrap. Tests: tools/live/buildtest.js
   (game_test.py --build). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, T = D.TUNE.build, BD = D.BUILD;
  const LOW = !W.renderer.shadowMap.enabled;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const now = () => G.rt.t;
  const C = 2, K = {};   // the grid
  BD.PIECES.forEach(p => { K[p.id] = p; });
  const B = {}, pieces = [];
  let alive = true, on = false, cur = 'block', turn = 0, aim = null, hudT = 0, raid = null, flight = null, seq = 1, loaded = false, cannonCd = 0, noteT = 0;
  const MATS = BD.MATS;   // {wood: {e, n}, ...}
  function st() {
    const s = G.save; if (!s.build || typeof s.build !== 'object') s.build = {};
    const b = s.build; if (!b.mats || typeof b.mats !== 'object') b.mats = { wood: 12, metal: 6, brick: 6, goo: 3 };
    for (const k in MATS) if (!(b.mats[k] >= 0)) b.mats[k] = 0;
    return b;
  }
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const sfx = k => { const s = G.chaos && G.chaos.sfx; if (s && s[k]) s[k](); };
  const lvlMul = () => D.calc.dmgMul(G.level());
  const tip = (k, text) => { const b = st(); b.tips = b.tips || {}; if (b.tips[k]) return; b.tips[k] = 1; U.tip(text, () => { delete b.tips[k]; }); G.dirty(); };
  const quiet = () => (G.dreaming && G.dreaming()) || G.rt.busy || U.isOpen() || G.state() !== 'play';

  // ------------------------------------------------------------------ the shapes (one geometry per part, drawn as instances)
  const { SPHERE: S, CYL: Y, CONE: N, TORUS: O } = W.GEO, WOOD = 0xc98d52, WOOD2 = 0xa86f3c, WOOD3 = 0xe0ab6e, INK = 0x3a3550, STEEL = 0xaeb8c9;
  const SHAPES = {
    block(m) { m.box(1.94, 1.94, 1.94, WOOD, 0, 1, 0); for (const s of [-1, 1]) { for (const y of [0.14, 1.86]) { m.box(2, 0.26, 0.2, WOOD2, 0, y, s * 0.91); m.box(0.2, 0.26, 2, WOOD2, s * 0.91, y, 0); } for (const q of [-1, 1]) m.box(0.24, 1.9, 0.24, WOOD2, s * 0.88, 1, q * 0.88); m.box(0.2, 2.2, 0.06, WOOD3, 0, 1, s * 0.99, 0, 0, 0.72); m.box(0.06, 2.2, 0.2, WOOD3, s * 0.99, 1, 0, 0.72, 0, 0); } },
    wall(m) { const c = [0xc8553d, 0xb54a35, 0xd9694f, 0xa8432f]; for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) { const w = 0.5, o = r % 2 ? 0.25 : 0, x = -0.75 + i * w + o, last = r % 2 && i === 3; m.box(last ? 0.23 : 0.47, 0.36, 0.42, c[(r * 3 + i) % 4], last ? 0.87 : x, 0.2 + r * 0.4, 0); if (last) m.box(0.23, 0.36, 0.42, c[r % 4], -0.87, 0.2 + r * 0.4, 0); } m.box(1.98, 2.36, 0.34, 0xeee3d0, 0, 1.19, 0); m.box(2.06, 0.14, 0.56, 0xf4ecd8, 0, 2.45, 0); },
    ramp(m) { const L = Math.hypot(4, 2), a = Math.atan2(2, 4); m.box(1.96, 0.16, L, 0x1273b8, 0, 0.94, 0, a, 0, 0); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) m.box(0.62, 0.03, 0.2, 0xffffff, s * 0.26, 1.04 + (i - 1) * 0.6, -(i - 1) * 1.2, a, -s * 0.6, 0); for (const s of [-1, 1]) { m.box(0.14, 0.34, L, 0xffc21f, s * 0.98, 1.0, 0, a, 0, 0); m.box(0.16, 1.7, 0.16, WOOD2, s * 0.8, 0.86, -1.75); m.box(0.16, 0.8, 0.16, WOOD2, s * 0.8, 0.4, 0); } m.box(1.6, 0.14, 0.14, WOOD2, 0, 0.7, -1.75); },
    bridge(m) { const c = [0xf0205a, 0xf57a10, 0xf2c200, 0x1fae5a, 0x1597e0, 0x6a3ff0]; for (let i = 0; i < 16; i++) m.box(1.9, 0.16, 0.46, c[i % 6], 0, 0.1 + Math.sin((i + 0.5) / 16 * Math.PI) * 0.18, -3.75 + i * 0.5); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) m.add(Y, 0xffffff, s * 0.95, 0.55, -3.8 + i * 1.9, 0, 0, 0, 0.1, 0.9, 0.1); m.box(0.07, 0.07, 7.7, 0xffffff, s * 0.95, 0.98, 0); } },
    tramp(m) { m.add(Y, 0xe0164f, 0, 0.5, 0, 0, 0, 0, 1.96, 0.2, 1.96); m.add(Y, 0x24204a, 0, 0.585, 0, 0, 0, 0, 1.56, 0.06, 1.56); m.add(Y, 0x1597e0, 0, 0.605, 0, 0, 0, 0, 0.6, 0.03, 0.6); for (let i = 0; i < 6; i++) { const a = i * 1.047; m.add(Y, STEEL, Math.cos(a) * 0.88, 0.27, Math.sin(a) * 0.88, 0, 0, 0, 0.09, 0.54, 0.09); } },
    fan(m) { m.add(Y, 0xffc21f, 0, 0.22, 0, 0, 0, 0, 1.94, 0.44, 1.94); m.add(Y, INK, 0, 0.46, 0, 0, 0, 0, 1.6, 0.05, 1.6); m.add(O, STEEL, 0, 0.62, 0, Math.PI / 2, 0, 0, 0.78, 0.78, 0.35); for (let i = 0; i < 4; i++) m.box(1.8, 0.03, 0.04, STEEL, 0, 0.7, 0, 0, i * 0.785, 0); },
    fan_t(m) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; m.box(0.7, 0.04, 0.3, 0x5ce1ff, Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4, 0.45, a, 0); } m.add(S, 0xe8453c, 0, 0, 0, 0, 0, 0, 0.26, 0.2, 0.26); },
    cannon(m) { m.box(1.5, 0.4, 1.5, WOOD, 0, 0.3, 0); for (const s of [-1, 1]) { m.add(Y, 0xe8453c, s * 0.82, 0.48, 0.1, 0, 0, Math.PI / 2, 0.95, 0.16, 0.95); m.add(Y, 0xffc21f, s * 0.92, 0.48, 0.1, 0, 0, Math.PI / 2, 0.3, 0.06, 0.3); } m.add(Y, 0x3f6bd8, 0, 1.0, -0.25, -0.85, 0, 0, 1.12, 1.9, 1.12); m.add(O, 0xffc21f, 0, 1.64, -0.97, -0.85 + Math.PI / 2, 0, 0, 0.56, 0.56, 0.45); m.add(Y, INK, 0, 1.655, -0.985, -0.85, 0, 0, 0.92, 0.04, 0.92); m.add(S, 0x3f6bd8, 0, 0.4, 0.45, 0, 0, 0, 1.12, 1.12, 1.12); for (const [x, y] of [[-0.3, 1.2], [0.3, 0.9]]) m.add(S, 0xffe14d, x, y + 0.36, -0.05, 0, 0, 0, 0.18, 0.18, 0.18); },
    zapper(m) { m.add(Y, INK, 0, 0.12, 0, 0, 0, 0, 1.3, 0.24, 1.3); m.add(Y, STEEL, 0, 1.1, 0, 0, 0, 0, 0.3, 1.9, 0.3); for (let i = 0; i < 5; i++) m.add(O, i % 2 ? 0xffc21f : 0x9b7bff, 0, 0.5 + i * 0.32, 0, Math.PI / 2, 0, 0, (0.8 - i * 0.09) / 2, (0.8 - i * 0.09) / 2, 0.55); m.add(S, 0x9ff2ff, 0, 2.3, 0, 0, 0, 0, 0.7, 0.7, 0.7); },
    pie(m) { m.add(Y, WOOD2, 0, 0.2, 0, 0, 0, 0, 1.6, 0.4, 1.6); m.add(Y, INK, 0, 0.44, 0, 0, 0, 0, 1.2, 0.08, 1.2); },
    pie_t(m) { m.box(0.9, 0.5, 1.0, 0x1fae5a, 0, 0.3, 0.05); for (const s of [-1, 1]) m.add(S, 0xffffff, s * 0.24, 0.66, -0.4, 0, 0, 0, 0.34, 0.34, 0.2); for (const s of [-1, 1]) m.add(S, 0x111111, s * 0.24, 0.66, -0.5, 0, 0, 0, 0.15, 0.17, 0.08); m.box(0.16, 0.14, 1.5, WOOD3, 0, 0.85, 0.3, 0.7, 0, 0); m.add(Y, 0xe0ab6e, 0, 1.42, 0.86, 0.5, 0, 0, 0.75, 0.16, 0.75); m.add(S, 0xffffff, 0, 1.5, 0.82, 0.5, 0, 0, 0.62, 0.3, 0.62); m.add(S, 0xe8453c, 0, 1.68, 0.74, 0, 0, 0, 0.16, 0.16, 0.16); },
    decoy(m) { m.add(Y, INK, 0, 0.08, 0, 0, 0, 0, 1.0, 0.16, 1.0); m.add(S, 0xffc21f, 0, 0.75, 0, 0, 0, 0, 0.95, 1.2, 0.8); m.add(S, 0xf6c7a0, 0, 1.6, 0, 0, 0, 0, 0.72, 0.72, 0.68); for (const s of [-1, 1]) { m.add(S, 0xffffff, s * 0.16, 1.68, -0.29, 0, 0, 0, 0.22, 0.24, 0.12); m.add(S, 0x111111, s * 0.14, 1.67, -0.35, 0, 0, 0, 0.1, 0.12, 0.06); m.add(S, 0xf6c7a0, s * 0.62, 1.05, 0, 0, 0, s * 0.9, 0.2, 0.7, 0.2); } m.add(N, 0xe8453c, 0, 2.08, 0, 0, 0, 0, 0.42, 0.5, 0.42); m.box(0.3, 0.07, 0.05, 0xc0392b, 0, 1.46, -0.33); m.add(Y, STEEL, 0.36, 0.5, -0.36, 0.5, 0, 0, 0.12, 0.08, 0.12); },
    glue(m) { m.add(Y, 0x35d06a, 0, 0.05, 0, 0, 0, 0, 2.6, 0.1, 2.5); for (const [x, z, r] of [[0.95, 0.4, 0.9], [-0.9, 0.7, 0.8], [0.3, -1.05, 0.9], [-0.95, -0.6, 0.7]]) m.add(Y, 0x35d06a, x, 0.045, z, 0, 0, 0, r, 0.09, r); for (const [x, z, r] of [[0.4, 0.3, 0.4], [-0.5, -0.2, 0.3], [-0.1, 0.7, 0.24], [0.6, -0.5, 0.28]]) m.add(S, 0x9dffb8, x, 0.12, z, 0, 0, 0, r, r * 0.7, r); },
    fire(m) { for (let i = 0; i < 9; i++) { const a = i * 0.698; m.add(S, [0x8f95a3, 0x767c8b][i % 2], Math.cos(a) * 0.72, 0.13, Math.sin(a) * 0.72, 0, a, 0, 0.36, 0.3, 0.3); } for (let i = 0; i < 4; i++) m.add(Y, WOOD2, 0, 0.26, 0, 1.25, i * 0.785, 0, 0.17, 1.15, 0.17); m.box(0.5, 0.42, 0.5, WOOD3, 1.2, 0.21, 0); m.box(0.5, 0.42, 0.5, WOOD3, -1.2, 0.21, 0); },
    fire_t(m) { m.add(N, 0xff6a2a, 0, 0.62, 0, 0, 0, 0, 0.8, 1.1, 0.8); m.add(N, 0xffc21f, 0.05, 0.52, 0.05, 0, 0, 0, 0.52, 0.85, 0.52); m.add(N, 0xfff3b0, 0, 0.42, 0, 0, 0, 0, 0.28, 0.6, 0.28); },
    siren(m) { m.add(Y, INK, 0, 0.15, 0, 0, 0, 0, 1.6, 0.3, 1.6); m.add(Y, 0xe8453c, 0, 1.3, 0, 0, 0, 0, 0.3, 2.3, 0.3); for (let i = 0; i < 4; i++) m.add(Y, 0xffffff, 0, 0.55 + i * 0.5, 0, 0, 0, 0, 0.315, 0.22, 0.315); m.add(S, 0xffc21f, 0, 2.55, 0, 0, 0, 0, 0.5, 0.5, 0.5); },
    siren_t(m) { for (const s of [-1, 1]) { m.add(N, 0xffc21f, s * 0.5, 0, 0, 0, 0, s * Math.PI / 2, 0.85, 0.9, 0.85); m.add(Y, INK, s * 0.955, 0, 0, 0, 0, Math.PI / 2, 0.7, 0.03, 0.7); } },
    flag(m) { m.add(Y, 0x767c8b, 0, 0.15, 0, 0, 0, 0, 1.2, 0.3, 1.2); m.add(Y, 0xffffff, 0, 2.2, 0, 0, 0, 0, 0.12, 4.2, 0.12); m.add(S, 0xffc21f, 0, 4.35, 0, 0, 0, 0, 0.3, 0.3, 0.3); },
    flag_t(m) { for (let i = 0; i < 6; i++) m.box(0.3, 1.1 - i * 0.03, 0.05, i % 2 ? 0x6b4eff : 0x7d63ff, 0.2 + i * 0.29, 0, Math.sin(i * 0.9) * 0.12, 0, -Math.cos(i * 0.9) * 0.35, 0); m.add(S, 0xffffff, 0.95, 0.06, 0.12, 0, 0, 0, 0.5, 0.5, 0.12); for (const s of [-1, 1]) m.add(S, 0x1f1a3d, 0.95 + s * 0.1, 0.1, 0.18, 0, 0, 0, 0.12, 0.14, 0.06); m.box(0.2, 0.12, 0.08, 0xffffff, 0.95, -0.2, 0.12); },
    disco(m) { m.add(Y, INK, 0, 0.1, 0, 0, 0, 0, 1.2, 0.2, 1.2); m.add(Y, STEEL, 0.55, 1.5, 0, 0, 0, 0, 0.1, 2.8, 0.1); m.box(0.62, 0.1, 0.1, STEEL, 0.27, 2.9, 0); },
    disco_t(m) { m.add(S, 0xe6ecf5, 0, 0, 0, 0, 0, 0, 1.1, 1.1, 1.1); const c = [0xff5cc8, 0x5ce1ff, 0xffe14d, 0x9b7bff]; for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4; m.box(0.17, 0.17, 0.05, c[i % 4], Math.cos(a) * r * 0.53, y * 0.53, Math.sin(a) * r * 0.53, 0, Math.PI / 2 - a, 0); } },
    trophy(m) { m.box(0.8, 0.5, 0.8, INK, 0, 0.25, 0); m.add(Y, 0xffd23f, 0, 0.62, 0, 0, 0, 0, 0.5, 0.24, 0.5); m.add(Y, 0xffd23f, 0, 0.9, 0, 0, 0, 0, 0.16, 0.4, 0.16); m.add(S, 0xffd23f, 0, 1.45, 0, 0, 0, 0, 0.9, 0.9, 0.9); for (const s of [-1, 1]) m.add(O, 0xffe88a, s * 0.5, 1.5, 0, 0, 0, 0, 0.25, 0.3, 0.3); m.add(S, 0xe8453c, 0, 1.75, 0, 0, 0, 0, 0.5, 0.3, 0.5); },
  };
  const DECO = { gnome: 1, flamingo: 1, duckbig: 1, couch: 1, sunflower: 1, balloons: 1, statue: 1, mushroom: 1 };   // the street decor's own shapes (W.decorMesh)
  const CAP = T.streetMax + T.baseMax + 4, inst = {}, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const geoOf = {};
  function geo(part) { if (!geoOf[part]) { const m = new W.Merge(); SHAPES[part](m); geoOf[part] = W.keepGeo(m.build()); } return geoOf[part]; }
  function im(part) {
    if (inst[part]) return inst[part];
    const i = new THREE.InstancedMesh(geo(part), W.MAT.vc, CAP); i.count = 0; i.frustumCulled = false; i.castShadow = i.receiveShadow = !LOW; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); W.scene.add(i);
    W.usePiece(i, 'b_' + part);   // the modelled one once it is here (tools/models_build.py); the ghost keeps the simple shape
    return (inst[part] = i);
  }
  const TOPY = { fan_t: 0.62, pie_t: 0.42, fire_t: 0, siren_t: 2.55, flag_t: 3.7, disco_t: 2.3 };
  function drawAll(dt) {
    const n = {}; const t = now();
    for (const q of pieces) {
      q.a += dt; q.wv += (-q.wob * 260 - q.wv * 11) * dt; q.wob = clamp(q.wob + q.wv * dt, -0.35, 0.35);
      const pop = q.a < 0.32 ? 0.2 + 0.8 * (q.a / 0.32) + Math.sin(q.a / 0.32 * Math.PI) * 0.22 : 1, end = !q.base && q.k !== 'siren' && q.left < 8 ? 1 - 0.05 * Math.abs(Math.sin(t * (q.left < 3 ? 16 : 8))) : 1, k = pop * end;
      _s.set(k * (1 + q.wob * 0.5), k * (1 - q.wob), k * (1 + q.wob * 0.5));
      if (q.obj) { q.obj.position.set(q.x, q.y, q.z); q.obj.rotation.y = q.ang; q.obj.scale.copy(_s); continue; }
      const i = im(q.k), c = n[q.k] || 0; if (c >= CAP) continue;
      _q.setFromAxisAngle(UP, q.ang); _m.compose(_p.set(q.x, q.y, q.z), _q, _s); i.setMatrixAt(c, _m); n[q.k] = c + 1;
      const tp = q.k + '_t';
      if (SHAPES[tp]) {
        const j = im(tp), a = q.k === 'fan' ? t * 22 : q.k === 'pie' ? q.face : q.k === 'siren' ? t * (raid && raid.q === q ? 7 : 1.2) : q.k === 'disco' ? t * 1.6 : q.k === 'fire' ? Math.sin(t * 9 + q.id) * 0.4 : q.ang;
        const f = q.k === 'fire' ? 1 + Math.sin(t * 13 + q.id) * 0.14 : 1, back = q.k === 'pie' ? Math.max(0, 0.35 - (q.cd0 - q.cd)) : 0;
        _q.setFromAxisAngle(UP, a); _s.y *= f * (1 + back * 0.5); _m.compose(_p.set(q.x, q.y + TOPY[tp] * k, q.z), _q, _s); j.setMatrixAt(n[tp] || 0, _m); n[tp] = (n[tp] || 0) + 1;
      }
    }
    for (const k in inst) { inst[k].count = n[k] || 0; if (n[k]) inst[k].instanceMatrix.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ a piece's box: is (x, z) in it, how high is its top there
  // piece: {id, k, x, z, y, ang, hx, hz, h, hp, left, base, a (age), ...}; its front is -z turned by ang
  const loc = (q, x, z) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.ang), s = Math.sin(q.ang); return [dx * c - dz * s, dx * s + dz * c]; };
  const wld = (q, lx, lz) => { const c = Math.cos(q.ang), s = Math.sin(q.ang); return [q.x + lx * c + lz * s, q.z - lx * s + lz * c]; };
  function topAt(q, lx, lz) {
    if (q.k === 'ramp') return q.y + clamp((2 - lz) / 4, 0, 1) * 2;
    if (q.k === 'bridge') return q.y + 0.18 + Math.cos(clamp(lz / 4, -1, 1) * Math.PI / 2) * 0.18;
    return q.y + K[q.k].h;
  }
  const solid = q => !!K[q.k].h;
  const near = (q, x, z, r) => Math.abs(q.x - x) < r + 4.5 && Math.abs(q.z - z) < r + 4.5;
  const _f = { y: 0, vx: 0, vz: 0, land: null, q: null };
  const plat = {
    floor(x, z, y) {
      let best = null;
      for (const q of pieces) {
        if (!solid(q) || !near(q, x, z, 0)) continue;
        const l = loc(q, x, z); if (Math.abs(l[0]) > q.hx + 0.12 || Math.abs(l[1]) > q.hz + 0.12) continue;
        const t = topAt(q, l[0], l[1]); if (y < t - 0.75 || (best && t <= best.y)) continue;
        _f.y = t; _f.q = q; _f.land = land; best = _f;
      }
      return best;
    },
    top(x, z, y) {   // the edge you could pull yourself onto (walls and blocks are climbable)
      let r = null;
      for (const q of pieces) { if (!solid(q) || !near(q, x, z, 0)) continue; const l = loc(q, x, z); if (Math.abs(l[0]) > q.hx + 0.2 || Math.abs(l[1]) > q.hz + 0.35) continue; const t = topAt(q, l[0], l[1]); if (t > y - 0.6 && (r == null || t > r)) r = t; }
      return r;
    },
    push(pos, R, footY) {
      let hit = false;
      for (const q of pieces) {
        if (!solid(q) || !near(q, pos.x, pos.z, R)) continue;
        const l = loc(q, pos.x, pos.z), ax = Math.abs(l[0]), az = Math.abs(l[1]); if (ax > q.hx + R || az > q.hz + R) continue;
        const y = footY != null ? footY : W.standAt(pos.x, pos.z), t = topAt(q, clamp(l[0], -q.hx, q.hx), clamp(l[1], -q.hz, q.hz));
        if (y > t - 0.6 || y + 1.3 < q.y) continue;
        const px = q.hx + R - ax, pz = q.hz + R - az;
        if (ax > q.hx && az > q.hz) { const ex = ax - q.hx, ez = az - q.hz, d = Math.hypot(ex, ez); if (d >= R) continue; l[0] += Math.sign(l[0]) * ex / d * (R - d); l[1] += Math.sign(l[1]) * ez / d * (R - d); }
        else if (px < pz) l[0] += (Math.sign(l[0]) || 1) * px; else l[1] += (Math.sign(l[1]) || 1) * pz;
        const w = wld(q, l[0], l[1]); pos.x = w[0]; pos.z = w[1]; hit = true;
      }
      return hit;
    },
  };
  W.plats.push(plat);
  function land(fall) {   // you came down on it
    const q = _f.q; if (!q) return 0;
    q.wv += Math.min(5, fall * 0.35);
    if (q.k === 'tramp') { sfx('squeak'); W.burst(q.x, q.y + 0.7, q.z, '⭐', 4, { spread: 2, up: 3, size: 0.45 }); W.pop(q.x, q.y + 1.4, q.z, pick(['BOING!', 'SPROING!', 'HIGHER!']), '#ff5c8a', 0.8); api.bump('flung'); return clamp(fall * 1.12, 15, 24); }
    return 0;
  }

  // ------------------------------------------------------------------ where the next one goes
  function frame(x, z) {   // the grid's turn: like the pieces already here, else like the nearest building
    let best = null, bd = 18;
    for (const q of pieces) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
    if (best) return best.th;
    const b = W.buildingAt(x, z, 60), o = b && G.wreck ? G.wreck.obb(b) : null;
    return o ? Math.atan2(-o.az, o.ax) : 0;
  }
  const cellsOf = q => { const n = Math.max(1, Math.round(q.hz * 2 / C)), out = []; for (let i = 0; i < n; i++) out.push(wld(q, 0, -q.hz + (i + 0.5) * q.hz * 2 / n)); return out; };
  const baseAt = () => { const b = st().base; return b ? Object.assign(W.toXZ(b.lat, b.lon), { b }) : null; };
  B.isBase = b => { const o = baseAt(); return !!(o && b && o.x > b.x0 - 1 && o.x < b.x1 + 1 && o.z > b.z0 - 1 && o.z < b.z1 + 1 && W.inRings(b.rings, o.x, o.z)); };
  function target() {
    const p = P(), def = K[cur], yaw = W.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), th = frame(p.x, p.z);
    const far = clamp(4.4 - (W.cam.pitch - 0.25) * 6.5, 2.6, 10) + (def.l > 1 ? def.l * 0.5 : 0);
    const q4 = Math.round((yaw - th) / (Math.PI / 2)) + turn, ang = th + q4 * Math.PI / 2;
    const q = { k: cur, th, ang, hx: (def.w || 1) * C / 2, hz: (def.l || 1) * C / 2, h: def.h || 0 };
    if (def.thin) q.hz = def.thin / 2;
    let x = p.x + fx * far, z = p.z + fz * far;
    if (cur === 'bridge') { x = p.x + fx * 4.7; z = p.z + fz * 4.7; }
    // snap in the grid's own frame
    const c = Math.cos(th), s = Math.sin(th); let gx = x * c - z * s, gz = x * s + z * c;
    const odd = n => (n % 2 ? 0 : C / 2), along = q4 % 2 !== 0, W2 = along ? def.l || 1 : def.w || 1, L2 = along ? def.w || 1 : def.l || 1;
    gx = Math.round((gx - odd(W2)) / C) * C + odd(W2); gz = Math.round((gz - odd(L2)) / C) * C + odd(L2);
    q.x = gx * c + gz * s; q.z = -gx * s + gz * c;
    // the height: on the pieces already there, on the roof you stand on, or on the ground
    const cs = cellsOf(q); let y = -1e9, why = null, roof = 0;
    for (const [cx, cz] of cs) { const r = W.roofAt(cx, cz), g = r != null ? r : W.standAt(cx, cz); if (r != null) roof++; y = Math.max(y, g); }
    if (cur === 'bridge') y = Math.max(p.y - 0.18, y);
    else for (const o of pieces) for (const [ox, oz] of cellsOf(o)) for (const [cx, cz] of cs) if (Math.hypot(ox - cx, oz - cz) < 0.9 && (solid(o) || o.k === 'glue')) y = Math.max(y, o.y + (o.k === 'ramp' ? 2 : K[o.k].h || 0));
    q.y = y;
    const b = baseAt(), bl = roof ? W.buildingAt(q.x, q.z, 0.5) : null, onBase = !!(bl && B.isBase(bl));
    q.base = cur === 'flag' || (onBase && roof === cs.length) || (!!b && onBase);
    if (y > p.y + 5.5) why = roof && y - p.y > 5.5 ? 'A building is in the way' : 'Too high from here';
    else if (y < p.y - 7) why = 'Too far down';
    else if (cur === 'flag' && !roof) why = 'Your base flag goes on a roof';
    else if (def.noStack && pieces.some(o => o.k === cur && Math.hypot(o.x - q.x, o.z - q.z) < 1.5)) why = 'One is enough here';
    else if (Math.hypot(q.x - p.x, q.z - p.z) < 0.9 + (def.h > 1 ? 0.5 : 0) && def.h > 0.8 && Math.abs(p.y - y) < 1.5) why = 'You are standing there';
    else if (!roof && W.places.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 2.3)) why = 'Keep the shop door free';
    else for (const o of pieces) {
      if (Math.abs(o.x - q.x) > 9 || Math.abs(o.z - q.z) > 9) continue;
      const h1 = Math.max(0.3, def.h || 0), h2 = Math.max(0.3, K[o.k].h || 0); if (y >= o.y + h2 - 0.05 || o.y >= y + h1 - 0.05) continue;
      if (cellsOf(o).some(([ox, oz]) => cs.some(([cx, cz]) => Math.hypot(ox - cx, oz - cz) < 0.9))) { why = 'Something is there already'; break; }
    }
    if (!why && !afford(def)) why = 'Not enough ' + short(def);
    if (!why && def.id === 'siren' && raid) why = 'One storm at a time';
    q.why = why; q.price = def;
    return q;
  }
  const costOf = def => def.cost || {};
  function afford(def) { const m = st().mats; for (const k in costOf(def)) if (k === 'money' ? G.save.money < def.cost.money : m[k] < def.cost[k]) return false; return true; }
  function short(def) { const m = st().mats, out = []; for (const k in costOf(def)) if (k === 'money' ? G.save.money < def.cost.money : m[k] < def.cost[k]) out.push(k === 'money' ? 'money' : MATS[k].n); return out.join(' and '); }

  // ------------------------------------------------------------------ the ghost
  const G_OK = new THREE.MeshBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.6, depthWrite: false }), G_NO = new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.6, depthWrite: false });
  const ghost = new THREE.Mesh(geo('block'), G_OK); ghost.visible = false; ghost.renderOrder = 5; W.scene.add(ghost);
  const ring = new THREE.Mesh(W.keepGeo(new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.6, depthWrite: false })); ring.visible = false; W.scene.add(ring);
  const ghosts = {}, ghostGeo = k => {   // the whole piece, its moving part included
    if (DECO[k]) return geo('trophy'); if (!SHAPES[k + '_t']) return geo(k);
    if (!ghosts[k]) { const m = new W.Merge(), t = new W.Merge(); SHAPES[k](m); SHAPES[k + '_t'](t); m.addMerge(t, 0, TOPY[k + '_t'], 0, 1, 1, 1); ghosts[k] = W.keepGeo(m.build()); }
    return ghosts[k];
  };
  function ghostTick() {
    if (!on || quiet() || W.ride().mode === 'drive') { ghost.visible = ring.visible = false; aim = null; return; }
    aim = target();
    if (ghost.geometry !== ghostGeo(cur)) ghost.geometry = ghostGeo(cur);
    ghost.visible = true; ghost.position.set(aim.x, aim.y + 0.02, aim.z); ghost.rotation.y = aim.ang; ghost.material = aim.why ? G_NO : G_OK;
    ghost.scale.setScalar(1.01 + Math.sin(now() * 6) * 0.01);
    const r = K[cur].r; ring.visible = !!r; if (r) { ring.scale.setScalar(r); ring.position.set(aim.x, aim.y + 0.12, aim.z); }
  }

  // ------------------------------------------------------------------ placing, taking back, losing
  function make(k, x, y, z, ang, th, base, quietly) {
    const def = K[k], q = { id: seq++, k, x, y, z, ang, th, hx: (def.w || 1) * C / 2, hz: def.thin ? def.thin / 2 : (def.l || 1) * C / 2, hp: def.hp || 6, mhp: def.hp || 6, left: k === 'siren' ? 1e9 : T.streetSecs, base: !!base, a: quietly ? 1 : 0, wob: 0, wv: 0, cd: 1, cd0: 1, face: ang };
    if (DECO[k]) { q.obj = W.decorMesh(k); W.scene.add(q.obj); }
    if (k === 'ramp') {   // cars take off from it (cft-world rampAt); its low end is at +z
      const lo = wld(q, 0, 2), hi = wld(q, 0, -2), ux = (hi[0] - lo[0]) / 4, uz = (hi[1] - lo[1]) / 4;
      q.ramp = { x: lo[0], z: lo[1], ux, uz, L: 4, w: 2.6, gS: y, gE: y, H: 2, k: 1, vy: 10.5, ref: 0, built: true }; W.ramps.push(q.ramp);
    }
    pieces.push(q); return q;
  }
  function gone(q) { const i = pieces.indexOf(q); if (i >= 0) pieces.splice(i, 1); if (q.obj) W.scene.remove(q.obj); if (q.ramp) { const j = W.ramps.indexOf(q.ramp); if (j >= 0) W.ramps.splice(j, 1); if (W.player.onRamp === q.ramp) W.player.onRamp = null; } }
  B.place = function () {
    if (!on || !aim || quiet()) return false;
    if (aim.why) { U.toast('🔨 ' + aim.why); sfx('thump'); return false; }
    const def = K[cur], s = st(), q0 = aim;
    if (cur === 'flag') { if (s.base && !confirmMove()) return false; }
    const list = pieces.filter(p => !!p.base === !!q0.base);
    if (q0.base && cur !== 'flag' && list.length >= T.baseMax) { U.toast('🏴 Your base is full (' + T.baseMax + ' pieces). Take something back first (right click).'); return false; }
    for (const k in costOf(def)) { if (k === 'money') G.addMoney(-def.cost.money, def.n + ' for your place'); else s.mats[k] -= def.cost[k]; }
    if (!q0.base && list.length >= T.streetMax) { const old = list.reduce((a, b) => (b.a > a.a ? b : a)); crumble(old, 'gone'); }
    if (cur === 'flag') plantFlag(q0);
    const q = make(cur, q0.x, q0.y, q0.z, q0.ang, q0.th, q0.base);
    W.burst(q.x, q.y + 0.4, q.z, '✨', 5, { spread: 1.6, up: 2.5, size: 0.4 }); sfx('pop'); if (G.sfx && G.sfx.tick) G.sfx.tick();
    api.bump('built'); api.bump('built_' + cur);
    const top = q.y + (def.h || 0) - W.standAt(q.x, q.z); if (!W.roofAt(q.x, q.z) && top > (G.save.counters.buildheight || 0)) api.bumpTo('buildheight', Math.round(top));
    if (q.base) saveBase(); else if (W.roofAt(q.x, q.z) != null && !s.base) tip('roof', '🏴 On the street and on roofs, pieces last three minutes. Plant a base flag on a roof (last tab) and whatever you build there stays for good.');
    if (cur === 'siren') startRaid(q);
    if (def.tip) tip('p_' + cur, def.e + ' ' + def.tip);
    G.dirty(); bar();
    return true;
  };
  B.pointed = () => { if (!aim) return null; const p = P(), fx = -Math.sin(W.cam.yaw), fz = -Math.cos(W.cam.yaw); let b = null, bs = 1.9; for (const q of pieces) { const dx = q.x - p.x, dz = q.z - p.z, a = dx * fx + dz * fz; if (a < 0 || a > 11) continue; const off = Math.abs(-dx * fz + dz * fx) + Math.hypot(q.x - aim.x, q.z - aim.z) * 0.35 - (q.y > aim.y - 2.2 ? 0.2 : 0) - q.y * 0.01; if (off < bs) { bs = off; b = q; } } return b; };
  B.remove = function () {
    if (!on || quiet()) return false;
    const q = B.pointed(); if (!q) { U.toast('🔨 Point at a piece to take it back'); return false; }
    if (raid && raid.q === q) { U.toast('📯 Too late: the storm has heard it'); return false; }
    if (q.k === 'flag') { U.toast('🏴 That is your base. Plant the flag on another roof to move it.'); return false; }
    const s = st(); for (const k in costOf(K[q.k])) { if (k === 'money') G.addMoney(Math.round(K[q.k].cost.money * 0.5), 'sold back'); else s.mats[k] = Math.min(T.matMax, s.mats[k] + (q.base || q.a < 20 ? K[q.k].cost[k] : Math.ceil(K[q.k].cost[k] / 2))); }
    const base = q.base; W.burst(q.x, q.y + 0.8, q.z, '💨', 4, { spread: 1.5, up: 1.5, size: 0.6, life: 0.5 }); sfx('pop'); gone(q); if (base) saveBase(); G.dirty(); bar();
    return true;
  };
  function crumble(q, why) {
    if (!pieces.includes(q)) return;
    const e = { wood: '🪵', brick: '🧱', metal: '🔩', goo: '🟢' }, c = costOf(K[q.k]), m = Object.keys(c)[0];
    W.burst(q.x, q.y + 0.9, q.z, e[m] || '✨', why === 'gone' ? 3 : 7, { spread: 2.5, up: 5, size: 0.5 });
    if (why !== 'gone') { W.pop(q.x, q.y + 2, q.z, pick(['CRUNCH!', 'CHOMP!', 'MY ' + K[q.k].n.toUpperCase() + '!']), '#ff8a3d', 0.9); sfx('thump'); if (m && MATS[m] && c[m] > 1) gain(m, Math.floor(c[m] / 2), true); }
    gone(q);
  }
  function confirmMove() { const s = st(); if (s.moveAsk && now() - s.moveAsk < 8) { s.moveAsk = 0; return true; } s.moveAsk = now(); U.toast('🏴 Move your base here? What you built at the old one is packed up (you get the materials back). Click again to move.'); return false; }
  function plantFlag(q) {
    const s = st(); let n = 0;
    for (const p of pieces.filter(o => o.base)) { for (const k in costOf(K[p.k])) if (k !== 'money' && p.k !== 'flag') { s.mats[k] = Math.min(T.matMax, s.mats[k] + K[p.k].cost[k]); n++; } gone(p); }
    if (s.base && !loaded) for (const r of s.base.p) if (K[r[0]] && r[0] !== 'flag') for (const k in costOf(K[r[0]])) if (k !== 'money') s.mats[k] = Math.min(T.matMax, s.mats[k] + K[r[0]].cost[k]);
    const first = !s.base, ll = W.toLL(q.x, q.z); s.base = { lat: ll.lat, lon: ll.lon, a: q.th, p: [] }; loaded = true;
    U.banner(first ? '🏴 YOUR BASE!' : '🏴 Your base has moved', first ? 'Whatever you build on this roof stays for good. Nothing can knock this building down, and visitors leave money every morning.' : 'Everything you build on this roof stays for good.', 'done');
    if (G.sfx && G.sfx.level) G.sfx.level(); U.confetti && U.confetti();
    if (first) G.log('Claimed a rooftop base', '🏴');
  }
  // the base is kept as offsets from its flag, so it lands in the same spot wherever the map starts next time
  function saveBase() { const o = baseAt(); if (!o || !loaded) return; const y0 = (pieces.find(q => q.base && q.k === 'flag') || { y: 0 }).y, r = v => Math.round(v * 100) / 100; o.b.p = pieces.filter(q => q.base).map(q => [q.k, r(q.x - o.x), r(q.y - y0), r(q.z - o.z), r(q.ang)]); G.dirty(); }
  function loadBase() {
    const o = baseAt(); if (!o || loaded) return;
    const p = P(); if (Math.hypot(o.x - p.x, o.z - p.z) > 160) return;
    const y = W.roofAt(o.x, o.z); if (y == null) return;
    loaded = true; for (const r of o.b.p) if (K[r[0]]) make(r[0], o.x + r[1], y + r[2], o.z + r[3], r[4], o.b.a || 0, true, true);
  }

  // ------------------------------------------------------------------ scrap: what you smash becomes what you build with
  const WOODY = { bench: 2, tree: 3, planter: 1, picnic: 3, couch: 3, stand: 3, crates: 3, boxplanter: 2, terrace: 3, piano: 4, sunflower: 1, aframe: 1, mushroom: 1 }, METAL = { bin: 1, box: 2, hydrant: 2, lamp: 2, car: 6, van: 7, cart: 2, vend: 3, bikes: 3, meter: 1, bollards: 1, cabinet: 2, truck: 7, arcade: 4, booth: 3, news: 1, potty: 1 }, STONE = { statue: 3, fountain: 5, gnome: 1, donut: 2, crystal: 2, barrier: 1 };
  const got = {}; let gotT = 0;
  function gain(k, n, quietly) {
    const s = st(), v = Math.min(T.matMax - s.mats[k], Math.round(n)); if (v <= 0) return;
    s.mats[k] += v; got[k] = (got[k] || 0) + v; gotT = 2.2; if (!quietly) api.bump('scrap', v); chips();
  }
  B.gain = gain;
  { const prev = W.onSmash; W.onSmash = function (e) {
    if (prev) prev(e); if (!e || !e.k || !alive) return;
    if (!G.fun.mine()) return;   // a storm or a MEGA broke it, not you
    const p = P(); if (Math.hypot(e.x - p.x, e.z - p.z) > 45) return;
    if (METAL[e.k]) gain('metal', METAL[e.k]); else if (STONE[e.k]) gain('brick', STONE[e.k]); else gain('wood', WOODY[e.k] || 1);
    tip('scrap', '🪵🔩🧱🟢 Everything you smash turns into building material. Press C (🔨 on a phone) to build with it.');
  }; }
  B.onWreck = function (b, d) { if (d > 100) return; const v = (b.h || 6) * Math.sqrt((b.area || 80)); gain('brick', clamp(4 + v / 60, 4, 14)); if (b.g || (b.h || 0) < 9) gain('wood', 3); if ((b.h || 0) > 15) gain('metal', 5); };
  B.onKill = function (m) { gain('goo', m.def.boss ? 10 : m.champ || m.guard ? 3 : Math.random() < 0.65 ? 1 : 0); if (m.raid && raid) raid.killed++; };

  // ------------------------------------------------------------------ gadgets
  function gadgetTick(dt) {
    const p = P(), pl = W.player, foot = W.ride().mode === 'foot', foes = F.monsters;
    if (cannonCd > 0) cannonCd -= dt;
    if (flight) {   // out of the cannon: hold the line for a moment
      flight.t += dt; if (flight.t < flight.T && !pl.grounded && !pl.climb && foot) { pl.vel.x = flight.x; pl.vel.z = flight.z; if (Math.random() < dt * 30) W.burst(p.x, p.y + 0.8, p.z, pick(['⭐', '💨']), 1, { spread: 0.4, up: 0.2, size: 0.5, life: 0.6, grav: 0 }); }
      else { if (pl.grounded && flight.t > 0.2) { W.burst(p.x, p.y + 0.3, p.z, '💥', 5, { spread: 3, up: 4, size: 0.8 }); W.shake(0.3); for (const m of foes.slice()) if (!m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 4.5) F.hitMonster(m, { dmg: 2.2 * lvlMul(), type: 'stomp', knock: 8, stun: 1.4, word: 'HUMAN CANNONBALL!', puff: '💨' }, { x: (m.x - p.x) || 0.1, z: (m.z - p.z) || 0.1 }); } if (pl.grounded || pl.climb || !foot || flight.t > 3) flight = null; }
    }
    for (const q of pieces.slice()) {
      if (Math.abs(q.x - p.x) > 90 || Math.abs(q.z - p.z) > 90) continue;
      q.cd -= dt; const dp = Math.hypot(q.x - p.x, q.z - p.z), dy = p.y - q.y;
      switch (q.k) {
        case 'tramp':
          if (q.cd <= 0) for (const m of foes) if (!m.dead && !m.def.boss && !m.def.fly && Math.hypot(m.x - q.x, m.z - q.z) < 1.3 + m.r * 0.5 && Math.abs(m.obj.position.y - q.y) < 1.5) { q.cd = 1.2; q.wv += 5; sfx('squeak'); fling(m, rnd(-7, 7), 17, rnd(-7, 7), 'BOING!'); break; }
          break;
        case 'fan':
          if (foot && dp < 1.35 && dy > -0.5 && dy < T.fanH && !pl.climb) { const want = 10.5 * (1 - clamp((dy - T.fanH + 5) / 5, 0, 0.9)); pl.vy += (want - pl.vy) * Math.min(1, dt * 7); if (pl.grounded && dy < 1.4) { pl.pos.y += 0.1; pl.vy = 6; } pl.grounded = false; pl.jumps = 1; pl.fell = 0; if (!q.rode) { q.rode = true; api.bump('flung'); } } else if (dp > 3) q.rode = false;
          if (Math.random() < dt * 5) W.burst(q.x + rnd(-0.7, 0.7), q.y + 1, q.z + rnd(-0.7, 0.7), '💨', 1, { spread: 0.1, up: 9, size: 0.5, life: 1.1, grav: 0 });
          if (q.cd <= 0) for (const m of foes) if (!m.dead && !m.def.boss && Math.hypot(m.x - q.x, m.z - q.z) < 1.5 + m.r * 0.5) { q.cd = 1.6; fling(m, rnd(-3, 3), 15, rnd(-3, 3), 'WHOOSH!'); sfx('whoosh'); break; }
          break;
        case 'cannon': {
          if (foot && dp < 1.25 && dy > 0.4 && dy < 2.6 && cannonCd <= 0 && !flight && !pl.climb) {   // hop on: it fires you the way it points
            q.fuse = (q.fuse || 0) + dt; pl.vel.x *= 0.5; pl.vel.z *= 0.5; q.wv += dt * 12; if (Math.random() < dt * 25) W.burst(q.x, q.y + 1.2, q.z, '✨', 1, { spread: 0.8, up: 2, size: 0.4, life: 0.4 });
            if (q.fuse > 0.65) { q.fuse = 0; cannonCd = 2.2; const w = wld(q, 0, -1), fx = w[0] - q.x, fz = w[1] - q.z; pl.vy = 15.5; pl.grounded = false; pl.jumps = 1; pl.fell = 0; pl.pos.y += 0.3; flight = { x: fx * 21, z: fz * 21, t: 0, T: 1.5 }; pl.vel.x = flight.x; pl.vel.z = flight.z; pl.face = Math.atan2(-fx, -fz); q.wv -= 6; sfx('boom'); W.shake(0.4); W.burst(q.x + fx * 1.5, q.y + 2, q.z + fz * 1.5, '💥', 6, { spread: 2, up: 3, size: 1 }); W.pop(q.x, q.y + 3.2, q.z, pick(['FIRE!', 'WHEEEE!', 'NO REFUNDS!']), '#ffc21f', 1.2); api.bump('flung'); api.bump('cannoned'); if (G.chaos) G.chaos.add('launch'); }
          } else q.fuse = 0;
          break;
        }
        case 'zapper':
          if (q.cd <= 0) { const m = foe(q, T.zapR); if (m) { q.cd = 1.5; const y = m.obj.position.y + 0.9; if (G.camp && G.camp.bolt) G.camp.bolt(q.x, q.y + 2.3, q.z, m.x, y, m.z, 0.16); F.hitMonster(m, { dmg: T.zapDmg * lvlMul(), auto: true, type: 'volt', knock: 2, stun: 0.7, word: 'ZAP!', puff: '⚡' }, { x: m.x - q.x, z: m.z - q.z }); q.wv += 2; } else q.cd = 0.25; }
          break;
        case 'pie': {
          const m = foe(q, T.pieR, 3.5); if (m) { const a = Math.atan2(-(m.x - q.x), -(m.z - q.z)); q.face += Math.atan2(Math.sin(a - q.face), Math.cos(a - q.face)) * Math.min(1, dt * 8); if (q.cd <= 0) { q.cd = q.cd0 = 2.2; throwPie(q, m); } }
          break;
        }
        case 'glue':
          for (const m of foes) if (!m.dead && !m.def.fly && Math.hypot(m.x - q.x, m.z - q.z) < 1.7 + m.r * 0.4) { if (m.glueAt && now() - m.glueAt.t < 0.2) { m.x = m.glueAt.x + (m.x - m.glueAt.x) * 0.3; m.z = m.glueAt.z + (m.z - m.glueAt.z) * 0.3; m.obj.position.x = m.x; m.obj.position.z = m.z; } else W.pop(m.x, m.obj.position.y + 2, m.z, 'STUCK!', '#35d06a', 0.6); m.glueAt = { x: m.x, z: m.z, t: now() }; }
          break;
        case 'fire':
          if (dp < 3.4 && Math.abs(dy) < 2.5 && F.hp && F.heal) { F.heal(T.fireHeal * dt); if (Math.random() < dt * 1.5) W.burst(p.x, p.y + 1.2, p.z, '💚', 1, { spread: 0.5, up: 1.2, size: 0.35, life: 0.7, grav: 0 }); }
          break;
        case 'disco': if (dp < 14 && Math.random() < dt * 3) W.burst(q.x, q.y + 2.3, q.z, pick(['🎵', '✨', '🎶']), 1, { spread: 3, up: 1.5, size: 0.5, life: 1, grav: 0 }); break;
        default: break;
      }
      if (!q.base && q.k !== 'siren') { q.left -= dt; if (q.left <= 0) crumble(q, 'gone'); }
    }
  }
  function foe(q, r, min) { let b = null, bd = r; for (const m of F.monsters) { if (m.dead || m.hidden || Math.abs(m.obj.position.y - q.y) > 8) continue; const d = Math.hypot(m.x - q.x, m.z - q.z); if (d < bd && d > (min || 0)) { bd = d; b = m; } } return b; }
  function fling(m, vx, vy, vz, wd) { W.pop(m.x, m.obj.position.y + 2, m.z, wd, '#ff5c8a', 0.8); if (G.house && G.house.fling) G.house.fling(m, vx, vy, vz); }
  const pies = [];
  function throwPie(q, m) {
    const sp = W.emojiSprite('🥧', 0.9), t = clamp(Math.hypot(m.x - q.x, m.z - q.z) / 15, 0.5, 1.4), x1 = m.x + (m.kx || 0) * 0.1, z1 = m.z + (m.kz || 0) * 0.1;
    W.scene.add(sp); pies.push({ sp, x0: q.x, y0: q.y + 2, z0: q.z, x1, y1: W.standAt(x1, z1) + 0.6, z1, t: 0, T: t }); q.wv += 3; sfx('whoosh');
  }
  function pieTick(dt) {
    for (let i = pies.length - 1; i >= 0; i--) {
      const s = pies[i]; s.t += dt; const k = Math.min(1, s.t / s.T);
      s.sp.position.set(s.x0 + (s.x1 - s.x0) * k, s.y0 + (s.y1 - s.y0) * k + Math.sin(k * Math.PI) * 4, s.z0 + (s.z1 - s.z0) * k); s.sp.material.rotation += dt * 9;
      if (k < 1) continue;
      W.scene.remove(s.sp); s.sp.material.dispose(); pies.splice(i, 1);
      W.burst(s.x1, s.y1, s.z1, '🍒', 4, { spread: 2.5, up: 4, size: 0.4 }); W.burst(s.x1, s.y1, s.z1, '☁️', 3, { spread: 1.6, up: 1, size: 0.8, life: 0.5 }); sfx('splash');
      for (const m of F.monsters.slice()) if (!m.dead && Math.hypot(m.x - s.x1, m.z - s.z1) < 2.6 + m.r) F.hitMonster(m, { dmg: T.pieDmg * lvlMul(), auto: true, type: 'shot', knock: 3, stun: 1.3, word: pick(['PIE!', 'SPLAT!', 'DESSERT!']), puff: '🍒' }, { x: (m.x - s.x1) || 0.1, z: (m.z - s.z1) || 0.1 });
    }
  }

  // ------------------------------------------------------------------ figments and pieces: what they go for, what they chew
  function chew(m, q, dt) {
    q.hp -= dt * (m.def.boss ? 4 : m.champ || m.guard ? 1.8 : 1); if (Math.random() < dt * 5) { q.wv += 2.5; W.burst((m.x + q.x) / 2, q.y + 1, (m.z + q.z) / 2, '💢', 1, { spread: 0.6, up: 1.5, size: 0.4, life: 0.4 }); }
    const a = Math.atan2(-(q.x - m.x), -(q.z - m.z)); m.obj.rotation.y += Math.atan2(Math.sin(a - m.obj.rotation.y), Math.cos(a - m.obj.rotation.y)) * Math.min(1, dt * 10);
    m.obj.rotation.x = Math.sin(now() * 16 + m.x) * 0.16;
    if (q.hp <= 0) { m.obj.rotation.x = 0; if (raid && raid.q === q) endRaid(false); crumble(q, 'chewed'); }
    return 0.4;
  }
  const edge = (q, x, z) => { const l = loc(q, x, z); return Math.hypot(Math.max(0, Math.abs(l[0]) - q.hx), Math.max(0, Math.abs(l[1]) - q.hz)); };
  B.lure = function (m, d, dt, walk) {
    if (!pieces.length || m.def.boss || m.guard || m.def.ranged && !m.raid) return false;
    const mad = d < m.r + 3.2;   // you are right there: you first
    let to = null;
    if (m.raid && raid && !mad) to = raid.q;
    if (!to && !(m.raid && mad)) { let bd = T.decoyR; for (const q of pieces) if (q.k === 'decoy' && !q.base) { const e = Math.hypot(q.x - m.x, q.z - m.z); if (e < bd) { bd = e; to = q; } } }
    if (!to && (mad || !(m.raid || d < (m.aggro || 20)))) { if (m.obj.rotation.x) m.obj.rotation.x = 0; return false; }
    const gx = to ? to.x : P().x, gz = to ? to.z : P().z;
    if (to && edge(to, m.x, m.z) < m.r + 0.7) return chew(m, to, dt);
    // something solid between it and what it wants
    const L = Math.hypot(gx - m.x, gz - m.z) || 1, ux = (gx - m.x) / L, uz = (gz - m.z) / L;
    if (!m.def.fly) for (const q of pieces) { if (q.base || !solid(q) || K[q.k].h < 0.8 || !near(q, m.x, m.z, 1)) continue; if (edge(q, m.x, m.z) < m.r + 0.35 && (q.x - m.x) * ux + (q.z - m.z) * uz > 0.2 && edge(q, m.x + ux * 0.8, m.z + uz * 0.8) < m.r * 0.7) return chew(m, q, dt); }
    m.obj.rotation.x = 0;
    if (!to) return false;
    const sp = m.def.speed * (m.raid ? 1.1 : 1); walk(m, gx, gz, sp, dt, m.r); return sp;
  };
  B.trample = function (x, z, r) { for (const q of pieces.slice()) if (!q.base && edge(q, x, z) < r) { if (q.k === 'siren') { q.hp -= 10; q.wv += 5; if (q.hp > 0) continue; endRaid(false); } crumble(q, 'chewed'); } };
  // traffic waits in front of what you built, honks, then squeezes past
  W.trafficBlock = function (x, z, c, dt) {
    for (const q of pieces) if (!q.base && solid(q) && near(q, x, z, 0) && edge(q, x, z) < 1.2 && Math.abs(q.y - W.standAt(q.x, q.z)) < 1) { c.waitB = (c.waitB || 0) + dt; if (c.waitB > T.patience) { if (c.waitB > T.patience + 5) c.waitB = 0; else if (!c.sqz) { c.sqz = true; W.say(c.obj, pick(BD.DRIVERS), 1.8); } return false; } c.sqz = false; return true; }
    return false;
  };

  // ------------------------------------------------------------------ the storm siren: three waves come for it
  function startRaid(q) {
    const lvl = (st().best || 0) + 1;
    raid = { q, wave: 0, t: T.raidDelay, left: 0, killed: 0, live: [], lvl };
    word('STORM WARNING!', 'red', 'Level ' + lvl + ': three waves are coming for the siren', true); sfx('honk');
    U.toast('📯 ' + T.raidDelay + ' seconds until the first wave. Build walls, traps and a pie thrower around the siren.');
  }
  function wave() {
    raid.wave++; const n = Math.min(LOW ? 8 : 12, 2 + raid.wave * 2 + Math.min(4, raid.lvl)), q = raid.q; let made = 0;
    const pool = Object.keys(D.MONSTERS).filter(k => F.canSpawn(k, true) && !D.MONSTERS[k].boss && !D.MONSTERS[k].fly && !D.MONSTERS[k].ranged);
    for (let i = 0; i < n * 3 && made < n; i++) { const sp = W.randomWalkSpot(q.x, q.z, 16, 34); if (!sp || !pool.length) continue; const m = F.spawnMonster(pick(pool), sp.x + rnd(-1.5, 1.5), sp.z + rnd(-1.5, 1.5), { tint: G.foes ? G.foes.roll(pick(pool)).tint : undefined, event: 150, raid: true, aggro: 6, champ: raid.wave === 3 && made === 0 }); if (m) { raid.live.push(m); made++; } }
    word('WAVE ' + raid.wave + ' OF 3', raid.wave === 3 ? 'red' : 'gold', made + ' figments heading for the siren'); sfx('honk');
  }
  function endRaid(win, why) {
    const r = raid; if (!r) return; raid = null;
    for (const m of r.live) if (!m.dead) { m.raid = false; m.event = Math.min(m.event, m.t + 12); }
    if (win) {
      const s = st(), L = r.lvl, cash = 120 + L * 60, hp = r.q.hp / r.q.mhp;
      s.best = Math.max(s.best || 0, L); api.bump('raids'); api.bumpTo('raidbest', s.best); G.addMoney(cash, 'the storm siren, level ' + L); G.addXp(200 + L * 90, 'explore');
      gain('goo', 6 + L); gain('metal', 5 + L); gain('brick', 5 + L); if (G.rpg && G.rpg.drop && L % 2 === 0) G.rpg.drop('boss');
      U.banner('📯 THE STORM BLINKED FIRST!', 'Level ' + L + ' held' + (hp > 0.9 ? ' without a scratch' : '') + '. +' + G.fmt$(cash) + ' and a pile of materials. Next time it brings friends.', 'done'); U.confetti && U.confetti(); word('SIREN SAVED!', 'gold', 'Level ' + L, true);
      r.q.left = 20; r.q.k2 = true; setTimeout(() => { if (alive) crumble(r.q, 'gone'); }, 5000);
    } else { U.banner(why || '📯 The siren is down', 'The storm got it. More walls, more pies, and stand between them and it next time.', 'fail'); if (G.sfx && G.sfx.fail) G.sfx.fail(); if (why) crumble(r.q, 'gone'); }
    G.dirty();
  }
  function raidTick(dt) {
    if (!raid) return;
    const p = P(), r = raid; r.live = r.live.filter(m => !m.dead && F.monsters.includes(m));
    const d = Math.hypot(p.x - r.q.x, p.z - r.q.z);
    if (d > 95) return endRaid(false, '📯 The siren went quiet'); if (d > 60 && !r.far) { r.far = true; U.toast('📯 Don\'t leave the siren!'); } if (d < 40) r.far = false;
    r.t -= dt;
    if (r.wave < 3 && (r.t <= 0 || (r.wave && !r.live.length && r.t > 3))) { if (r.t > 3 && r.wave) { r.t = 3; return; } wave(); r.t = T.raidGap; }
    else if (r.wave >= 3 && !r.live.length) endRaid(true);
  }

  // ------------------------------------------------------------------ the HUD: materials, the piece bar, the raid
  const shell = U.canvas.parentElement, hud = shell.querySelector('.cft-hud'), el = (c, h) => { const e = document.createElement('div'); e.className = c; e.hidden = true; if (h) e.innerHTML = h; hud.appendChild(e); return e; };
  const barEl = el('cft-build'), chipEl = el('cft-scrap'), raidEl = el('cft-raid', '<b>📯 <span data-rw></span></b><div class="cft-bar boss"><i data-rb></i></div><small data-rl></small>');
  const btns = shell.querySelector('.cft-btns'), openBtn = document.createElement('button');
  openBtn.type = 'button'; openBtn.dataset.build = ''; openBtn.title = 'Build (C)'; openBtn.setAttribute('aria-label', 'Build'); openBtn.textContent = '🔨'; if (btns) btns.insertBefore(openBtn, btns.querySelector('[data-ride]'));
  openBtn.addEventListener('click', () => B.toggle());
  const matRow = () => Object.keys(MATS).map(k => '<span title="' + MATS[k].n + '">' + MATS[k].e + '<b>' + st().mats[k] + '</b></span>').join('');
  let tab = 0;
  const TABS = BD.TABS, inTab = () => BD.PIECES.filter(p => p.tab === tab);
  function bar() {
    if (!on) return;
    const m = st().mats, s = G.save, def = K[cur];
    const cost = p => Object.keys(costOf(p)).map(k => '<i class="' + ((k === 'money' ? s.money : m[k]) < p.cost[k] ? 'no' : '') + '">' + (k === 'money' ? '$' + p.cost[k] : MATS[k].e + p.cost[k]) + '</i>').join('') || '<i>free</i>';
    barEl.innerHTML = '<div class="cft-bd-top"><div class="cft-bd-mats">' + matRow() + '</div><div class="cft-bd-tabs">' + TABS.map((t, i) => '<button type="button" data-tab="' + i + '" class="' + (i === tab ? 'on' : '') + '">' + t + '</button>').join('') + '</div><button type="button" class="cft-bd-x" data-done aria-label="Stop building">✕</button></div>' +
      '<div class="cft-bd-row">' + inTab().map((p, i) => '<button type="button" class="cft-bd-p' + (p.id === cur ? ' on' : '') + (afford(p) ? '' : ' poor') + '" data-p="' + p.id + '" title="' + p.n + ': ' + p.d + '"><kbd>' + (i + 1) + '</kbd><span>' + p.e + '</span><b>' + p.n + '</b><small>' + cost(p) + '</small></button>').join('') + '</div>' +
      '<div class="cft-bd-info"><b>' + def.n + '</b> ' + def.d + '<em data-why></em></div>' +
      '<div class="cft-bd-keys"><span><kbd>Click</kbd> place</span><span><kbd>Right click</kbd> take back</span><span><kbd>Wheel</kbd> choose</span><span><kbd>R</kbd> turn</span><span><kbd>C</kbd> done</span></div>' +
      '<div class="cft-bd-touch"><button type="button" data-do="turn">⟳ Turn</button><button type="button" data-do="undo">🗑 Take back</button><button type="button" class="go" data-do="place">🔨 Place</button></div>';
    const c = barEl.querySelector('.cft-bd-p.on'); if (c && c.scrollIntoView && barEl.scrollWidth) { const r = barEl.querySelector('.cft-bd-row'); r.scrollLeft = c.offsetLeft - r.clientWidth / 2 + c.offsetWidth / 2; }
  }
  barEl.addEventListener('pointerdown', e => e.stopPropagation());
  barEl.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.tab != null) { tab = +b.dataset.tab; choose(inTab()[0].id); } else if (b.dataset.p) choose(b.dataset.p); else if (b.dataset.done != null) B.toggle(false);
    else if (b.dataset.do === 'place') B.place(); else if (b.dataset.do === 'undo') B.remove(); else if (b.dataset.do === 'turn') { turn = (turn + 1) % 4; }
  });
  function choose(id) { if (!K[id]) return; cur = id; tab = K[id].tab; bar(); if (G.sfx && G.sfx.tick) G.sfx.tick(); }
  B.choose = choose;
  function chips() { chipEl.innerHTML = Object.keys(MATS).filter(k => got[k]).map(k => '<span>' + MATS[k].e + ' +' + got[k] + '</span>').join(''); chipEl.hidden = on || !chipEl.innerHTML; }
  B.on = () => on; B.raiding = () => !!raid;
  B.toggle = function (v) {
    v = v == null ? !on : !!v; if (v === on) return on;
    if (v && (quiet() || G.rt.race)) return false;
    if (v && W.ride().mode === 'drive') { U.toast('🔨 Get out of the car first (V)'); return false; }
    on = v; barEl.hidden = !on; shell.classList.toggle('building', on); if (G.aim) { G.aim.fire(false); G.aim.setAim(false); }
    if (on) { bar(); tip('open', '🔨 Look where you want it, click to place. Pieces stack. Figments keep coming while you build.'); if (G.sfx && G.sfx.tick) G.sfx.tick(); } else { ghost.visible = ring.visible = false; aim = null; }
    chips(); return on;
  };
  B.key = function (e) {   // -> true when it was for building (cft-ui onKey)
    if (e.code === 'KeyC') { if (!e.repeat) B.toggle(); return true; }
    if (!on) return false;
    if (e.code === 'Escape') { e.preventDefault(); B.toggle(false); return true; }
    if (e.code === 'KeyR') { if (!e.repeat) turn = (turn + 1) % 4; return true; }
    if (e.code === 'KeyT') { if (!e.repeat) { tab = (tab + 1) % TABS.length; choose(inTab()[0].id); } return true; }
    if (/^(Digit|Numpad)[1-9]$/.test(e.code)) { const p = inTab()[+e.code.slice(-1) - 1]; if (p) choose(p.id); return true; }
    return false;
  };
  const prevWheel = W.onWheel;
  W.onWheel = function (dy, e) { if (on) { const l = BD.PIECES, i = l.findIndex(p => p.id === cur); choose(l[(i + (dy > 0 ? 1 : l.length - 1)) % l.length].id); return true; } return prevWheel ? prevWheel(dy, e) : false; };
  function hudTick(dt) {
    if (gotT > 0 && (gotT -= dt) <= 0) { for (const k in got) delete got[k]; chipEl.hidden = true; }
    hudT -= dt; if (hudT > 0) return; hudT = 0.12;
    if (on) { const w = barEl.querySelector('[data-why]'), t = aim && aim.why ? aim.why : aim && aim.base ? (cur === 'flag' ? 'Claims this roof' : 'Stays for good') : ''; if (w && w.textContent !== t) { w.textContent = t; w.className = aim && aim.why ? 'no' : ''; } }
    raidEl.hidden = !raid || U.isOpen();
    if (raid) { raidEl.querySelector('[data-rw]').textContent = raid.wave ? 'Wave ' + raid.wave + ' of 3' : 'Storm in ' + Math.ceil(raid.t) + ' s'; raidEl.querySelector('[data-rb]').style.width = Math.max(0, raid.q.hp / raid.q.mhp * 100) + '%'; raidEl.querySelector('[data-rl]').textContent = raid.wave ? raid.live.length + ' left · keep the siren standing' : 'Build around the siren!'; }
  }

  // ------------------------------------------------------------------ the map, the phone, the morning
  B.markers = function (list) { const o = baseAt(); if (o) list.push({ x: o.x, z: o.z, color: '#6b4eff', r: 7, emoji: '🏴', ring: '#fff', edge: false }); if (raid) list.push({ x: raid.q.x, z: raid.q.z, color: '#e8453c', r: 8, emoji: '📯', ring: '#fff', edge: true }); };
  B.summary = function () {
    const s = st(), c = G.save.counters, b = s.base, W2 = Object.keys(D.WRECK.START).map(k => [D.WRECK.NAMES[k], c['wreck_' + k] || 0]);
    return { mats: Object.keys(MATS).map(k => [MATS[k].e + ' ' + MATS[k].n, s.mats[k]]), max: T.matMax, base: b ? { n: pieces.some(q => q.base) ? pieces.filter(q => q.base).length : b.p.length, max: T.baseMax, pay: basePay() } : null, best: s.best || 0,
      stats: [['🔨 Pieces placed', c.built || 0], ['📏 Tallest tower', (c.buildheight || 0) + ' m'], ['📯 Storms beaten', c.raids || 0], ['🚀 Launches', c.flung || 0], ['🏚️ Buildings down', c.houses_down || 0], ['🎲 Best chain', c.wreckchain || 0]], ways: W2 };
  };
  const basePay = () => { const b = st().base; if (!b) return 0; let v = 10; for (const r of b.p) v += K[r[0]] ? (K[r[0]].tab === 2 ? K[r[0]].charm || 6 : 2) : 0; return Math.min(T.basePayMax, v); };
  B.goBase = async function () {
    const o = baseAt(); if (!o || raid) return; await G.travel({ x: o.x, z: o.z }, '🏴 Going up to your base...');
    for (let i = 0; i < 40 && alive; i++) { const y = W.roofAt(o.x, o.z); if (y != null) { W.teleport(o.x + 1.2, o.z + 1.2); const p = P(); p.y = (W.roofAt(p.x, p.z) || y) + 0.4; W.player.vy = 0; W.player.grounded = false; break; } await new Promise(r => setTimeout(r, 100)); }
  };
  function morning() { const s = st(), day = G.save.day; if (s.day == null) s.day = day; if (day <= s.day) return; s.day = day; if (!s.base) return; const v = basePay(); G.addMoney(v, 'visitors at your rooftop base'); }

  B.tick = function (dt, paused) {
    if (!alive) return;
    if (on && (W.ride().mode === 'drive' || F.dying)) B.toggle(false);
    if ((noteT -= dt) <= 0) { noteT = 1; loadBase(); morning(); const o = loaded && baseAt(), p = P(); if (o && Math.hypot(o.x - p.x, o.z - p.z) > 260 && pieces.some(q => q.base)) { for (const q of pieces.filter(z => z.base)) gone(q); loaded = false; } for (const q of pieces) if (q.ramp && !W.ramps.includes(q.ramp)) W.ramps.push(q.ramp); }
    ghostTick(); hudTick(dt); drawAll(dt);
    if (paused) return;
    gadgetTick(dt); pieTick(dt); raidTick(dt);
  };
  B.sample = function () { const g = new THREE.Group(), i = new THREE.InstancedMesh(geo('block'), W.MAT.vc, 1); i.setMatrixAt(0, _m.identity()); i.castShadow = !LOW; g.add(i); const a = new THREE.Mesh(geo('block'), G_OK); a.position.x = 2.5; g.add(a); for (const k in SHAPES) geo(k); return g; };
  B.model = function (k) { const g = new THREE.Group(), one = (part, y) => { const m = new THREE.Mesh(geo(part), W.MAT.vc); m.castShadow = m.receiveShadow = !LOW; m.position.y = y; W.usePiece(m, 'b_' + part); g.add(m); }; one(k, 0); if (SHAPES[k + '_t']) one(k + '_t', TOPY[k + '_t']); return g; };   // for the showroom (tools/live/model_shots.py js:G.build.model('fan'))
  B.test = { pieces, make, gone, crumble, st, target, startRaid, endRaid, get raid() { return raid; }, get aim() { return aim; }, get flight() { return flight; }, saveBase, loadBase, forget() { for (const q of pieces.slice()) gone(q); loaded = false; }, set turn(v) { turn = v; } };
  B.wake = function () { for (const q of pieces.slice()) gone(q); loaded = false; chips(); };   // the dream's walls and gadgets go; your real base (save.build) comes back by itself
  B.destroy = function () {
    alive = false; for (const q of pieces.slice()) gone(q); for (const k in inst) W.scene.remove(inst[k]); W.scene.remove(ghost); W.scene.remove(ring); for (const s of pies) W.scene.remove(s.sp);
    const i = W.plats.indexOf(plat); if (i >= 0) W.plats.splice(i, 1); W.trafficBlock = null; W.onWheel = null; barEl.remove(); chipEl.remove(); raidEl.remove(); openBtn.remove(); shell.classList.remove('building');
  };
  return B;
}

window.CFTBuild = { attach };
})();
