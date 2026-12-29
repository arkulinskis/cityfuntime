/* City Fun Time: the stunt update (2026-11-19). The user: "Add more things for doing car tricks. They appear as you get in
   the car. Get some air time, have some fun doing flips and jumping through rings of fire."
   - STUNT COURSES pop up out of the road the moment you get in any car (your own, a moped, or a borrowed one) and shrink
     away when you get out. About 7 at a time between 45 and 260 m, refreshed as you drive. Kinds (D.STUNT.KINDS):
     kicker (small ramp), ramp (+ a ring of fire at the top of the jump), MEGA ramp (three rings along the arc) and fire
     alley (three rings of fire standing on the road). Each ramp has blue boost arrows before it (so you arrive at the
     speed it was built for: the rings hang where that speed takes you) and a bullseye pad where you should land.
   - IN THE AIR (physics in cft-world.js carVertical / carAirTick, W.ramps): W / S flip, A / D spin, Space barrel-rolls;
     Shift + Space on the ground hops (Space + a direction = drift). Let go and the car levels itself. Land on four wheels = the stunt counts; land on the
     roof = WIPEOUT (cartoon tumble, no damage). Landing after an odd half-spin = FAKIE (you roll on backwards).
   - THE FEEL ROUND (2026-12-24, "make it feel more like a driving game with crazy stunts ... part of fun is control"): new
     kinds loop (W.loops: the car runs round it by itself, in on the left lane, out on the right), corkscrew (a ramp that
     rolls you) and spring (a pad that throws you up). Every course also gives W.stuntLanes a run-up, so with the wheel let go
     the car lines up with it. On the road: drifts (W.onDrift, sparks in the colour of the charge, tyre marks), CLOSE CALLS
     past traffic, nitro flames; all of them feed the same streak and refill the nitro. HUD: .cft-drive (km/h, nitro, charge).
   - SCORING: air time, flips, 180s, rolls, rings, bullseye, fakie, rooftop landings; more kinds of trick in one jump =
     a bigger multiplier, and launching again within D.TUNE.stunt.streakT seconds keeps a streak (x1.25 ... x2). Points ->
     coins + XP + mayhem (cft-chaos C.add). Every trick is shouted the moment it completes (W.onCarTrick).

   const St = CFTStunt.attach(G, api)   by cft-game.js after G.aim (G.stunt = St). api: {bump, bumpTo}
   St.tick(dt, paused) · St.markers(out) (minimap) · St.summary() (phone app Stunts) · St.spawn(kind, x, z, ux, uz) (tests)
   St.courses · St.destroy()
   World: W.ramps, W.rampAt, W.carLaunch, W.carAir(), W.onCarAir / W.onCarTrick / W.onCarLand / W.onCarSettle, player.boostT.
   Data: D.STUNT + knobs D.TUNE.stunt. State: save.stunt {best: {pts, name}, bestAir, tips}. Counters: stunts, flips, spins,
   rolls, firerings, megarings, bullseyes, fakies, wipeouts, carhops, loops, drifts, bigdrifts, closecalls. Tests: tools/live/stunttest.js (game_test.py --stunt). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, T = D.TUNE.stunt, S = D.STUNT;
  const LOW = !W.renderer.shadowMap.enabled;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const St = { courses: [] };
  let alive = true, inCar = false, refreshT = 0, t = 0, streak = 0, streakT = 0, jump = null, fireT = 0, smokeT = 0, fxT = 0;
  let near = null, closeT = 0;
  const prev = { x: 0, y: 0, z: 0, ok: false };
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play';
  const word = (txt, tone, sub, big) => { if (G.hero) G.hero.word(txt, tone, sub, big); };
  function st() {
    const s = G.save;
    if (!s.stunt || typeof s.stunt !== 'object') s.stunt = {};
    if (!s.stunt.best || typeof s.stunt.best !== 'object') s.stunt.best = { pts: 0, name: '' };
    if (!s.stunt.tips || typeof s.stunt.tips !== 'object') s.stunt.tips = {};
    if (typeof s.stunt.bestAir !== 'number') s.stunt.bestAir = 0;
    return s.stunt;
  }
  st();
  const tip = (k, text) => { const a = st(); if (a.tips[k]) return; a.tips[k] = 1; U.tip(text, () => { delete a.tips[k]; }); G.dirty(); };
  const counter = k => G.save.counters[k] || 0;

  // ------------------------------------------------------------------ looks (shared textures and materials)
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c);
    tx.anisotropy = 4;
    return tx;
  }
  const INK = '#1f1a3d', GOLD = '#ffc21f', PINK = '#ff5c8a';
  const deckArt = (base, edge) => canvasTex(128, 256, (g, w, h) => { // up the ramp: gold with ink chevrons and pink edges
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    for (let y = 18; y < h; y += 64) { g.beginPath(); g.moveTo(16, y + 34); g.lineTo(w / 2, y); g.lineTo(w - 16, y + 34); g.lineTo(w - 16, y + 50); g.lineTo(w / 2, y + 16); g.lineTo(16, y + 50); g.closePath(); g.fill(); }
    g.fillStyle = edge; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  });
  const deckTex = deckArt(GOLD, PINK), twistTex = deckArt('#b48cff', '#5fe3ff'), loopTex = deckArt(GOLD, PINK);
  loopTex.wrapT = THREE.RepeatWrapping;
  const sideTex = canvasTex(128, 64, (g, w, h) => { // hazard stripes
    g.fillStyle = GOLD; g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); }
  });
  sideTex.wrapS = sideTex.wrapT = THREE.RepeatWrapping;
  const boostTex = canvasTex(128, 256, (g, w, h) => { // glowing blue arrows
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(20,40,90,.55)'; g.fillRect(6, 0, w - 12, h);
    g.fillStyle = '#5fe3ff';
    for (let y = 22; y < h; y += 78) { g.beginPath(); g.moveTo(14, y + 46); g.lineTo(w / 2, y); g.lineTo(w - 14, y + 46); g.lineTo(w - 14, y + 64); g.lineTo(w / 2, y + 20); g.lineTo(14, y + 64); g.closePath(); g.fill(); }
  });
  const eyeTex = canvasTex(256, 256, (g, w) => { // the bullseye
    const cx = w / 2;
    ['#e8453c', '#ffffff', '#e8453c', '#ffffff', '#e8453c'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cx, cx - 4 - i * 24, 0, Math.PI * 2); g.fill(); });
    g.lineWidth = 6; g.strokeStyle = INK; g.beginPath(); g.arc(cx, cx, cx - 5, 0, Math.PI * 2); g.stroke();
  });
  const MAT = {
    deck: new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.6 }),
    twist: new THREE.MeshStandardMaterial({ map: twistTex, roughness: 0.6, side: THREE.DoubleSide }),
    loop: new THREE.MeshStandardMaterial({ map: loopTex, roughness: 0.6 }),   // seen from the inside only: from outside you look through the glass at the car
    glass: new THREE.MeshBasicMaterial({ color: 0x5fe3ff, transparent: true, opacity: 0.2, depthWrite: false }),
    pad: new THREE.MeshStandardMaterial({ color: 0x35d0a5, roughness: 0.5 }), coil: new THREE.MeshStandardMaterial({ color: 0xff5c8a, roughness: 0.4, metalness: 0.3 }),
    side: new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.7 }),
    boost: new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    eye: new THREE.MeshBasicMaterial({ map: eyeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    fire: new THREE.MeshBasicMaterial({ color: 0xff6a00, toneMapped: false }),
    core: new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ color: 0xff9a1f, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    post: new THREE.MeshStandardMaterial({ color: 0x3a3358, roughness: 0.5, metalness: 0.4 }),
  };
  const GEO = { pad: new THREE.PlaneGeometry(1, 1), eye: new THREE.CircleGeometry(1, 40), post: new THREE.CylinderGeometry(0.12, 0.14, 1, 8), top: new THREE.CylinderGeometry(1.9, 1.9, 0.14, 28), coil: new THREE.TorusGeometry(1.35, 0.1, 6, 24) };
  const ringGeos = new Map();
  function ringGeo(R) {
    const k = R.toFixed(2);
    if (!ringGeos.has(k)) ringGeos.set(k, { fire: new THREE.TorusGeometry(R, 0.3, 10, 40), core: new THREE.TorusGeometry(R, 0.14, 8, 40), glow: new THREE.TorusGeometry(R, 0.75, 8, 32) });
    return ringGeos.get(k);
  }

  // A wedge in world directions: starts at (x, z) on the ground, rises along (ux, uz) over L to H at the lip.
  function rampGeo(r) {
    const nx = -r.uz, nz = r.ux, hw = r.w / 2, dg = r.gE - r.gS;
    const P3 = (a, c, top) => [r.ux * a + nx * c, dg * a / r.L + (top ? r.H * a / r.L : 0) + 0.03, r.uz * a + nz * c];
    const A0 = P3(0, -hw, 1), A1 = P3(0, hw, 1), B0 = P3(r.L, -hw, 1), B1 = P3(r.L, hw, 1), b0 = P3(r.L, -hw, 0), b1 = P3(r.L, hw, 0);
    const deck = new THREE.BufferGeometry(), side = new THREE.BufferGeometry();
    deck.setAttribute('position', new THREE.Float32BufferAttribute([].concat(A0, B1, B0, A0, A1, B1), 3));
    deck.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1], 2));
    const lipU = r.w / 2.5, sl = r.L / 2.5;
    side.setAttribute('position', new THREE.Float32BufferAttribute([].concat(A0, B0, b0, A1, b1, B1, b0, B0, B1, b0, B1, b1), 3));
    side.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, sl, r.H / 2.5, sl, 0, 0, 0, sl, 0, sl, r.H / 2.5, 0, 0, 0, r.H / 2.5, lipU, r.H / 2.5, 0, 0, lipU, r.H / 2.5, lipU, 0], 2));
    for (const g of [deck, side]) g.computeVertexNormals();
    return { deck, side };
  }
  // The loop: a ribbon round a circle of radius R that slides from the left lane (-s) to the right one (+s) on the way.
  function loopGeo(c) {
    const K = c.K, R = K.loop, n = LOW ? 36 : 60, hw = K.w / 2, dp = [], du = [], sp = [], su = [], gp = [];
    const at = (th, side, rr) => { const a = rr * Math.sin(th), k = -K.s + 2 * K.s * th / (Math.PI * 2) + side * hw; return [c.ux * a - c.uz * k, R - rr * Math.cos(th) + 0.05, c.uz * a + c.ux * k]; };
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, v0 = a * R / 6, v1 = b * R / 6, O = R + 0.32;
      const A0 = at(a, -1, R), A1 = at(a, 1, R), B0 = at(b, -1, R), B1 = at(b, 1, R), C0 = at(a, -1, O), C1 = at(a, 1, O), D0 = at(b, -1, O), D1 = at(b, 1, O);
      dp.push(...A0, ...A1, ...B1, ...A0, ...B1, ...B0); du.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
      gp.push(...C0, ...D1, ...C1, ...C0, ...D0, ...D1);
      for (const [p, q, u, w] of [[A0, C0, B0, D0], [A1, C1, B1, D1]]) { sp.push(...p, ...q, ...w, ...p, ...w, ...u); su.push(v0 * 2, 0, v0 * 2, 0.2, v1 * 2, 0.2, v0 * 2, 0, v1 * 2, 0.2, v1 * 2, 0); }
    }
    const deck = new THREE.BufferGeometry(), side = new THREE.BufferGeometry(), glass = new THREE.BufferGeometry();
    glass.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    deck.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); deck.setAttribute('uv', new THREE.Float32BufferAttribute(du, 2));
    side.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); side.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    for (const g of [deck, side, glass]) g.computeVertexNormals();
    return { deck, side, glass };
  }
  // fix the winding so both faces point outwards whatever the direction (double-sided is simpler and cheap here)
  MAT.deck.side = THREE.DoubleSide; MAT.side.side = THREE.DoubleSide;

  function fireRing(R) {
    const g = new THREE.Group(), spin = new THREE.Group(), geo = ringGeo(R);
    g.add(new THREE.Mesh(geo.glow, MAT.glow));
    spin.add(new THREE.Mesh(geo.fire, MAT.fire)); spin.add(new THREE.Mesh(geo.core, MAT.core));
    const n = LOW ? 8 : 13, flames = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, f = W.emojiSprite('🔥', 1.25);
      f.position.set(Math.cos(a) * (R + 0.15), Math.sin(a) * (R + 0.15), 0);
      f.userData.ph = Math.random() * 6.28; f.userData.s = 1.05 + Math.random() * 0.4;
      spin.add(f); flames.push(f);
      if (W.gfx) { const q = W.gfx.flame(); q.position.copy(f.position); q.userData.ph = f.userData.ph; q.userData.s = 0.62 * f.userData.s; q.userData.live = true; spin.add(q); flames.push(q); }
    }
    g.add(spin);
    g.userData.spin = spin; g.userData.flames = flames;
    return g;
  }
  function springModel() {
    const g = new THREE.Group(), up = W.emojiSprite('⬆️', 1.3), plain = [], add = m => { m.castShadow = m.receiveShadow = !LOW; g.add(m); plain.push(m); return m; };
    for (let i = 0; i < 3; i++) { const m = add(new THREE.Mesh(GEO.coil, MAT.coil)); m.rotation.x = Math.PI / 2; m.position.y = 0.1 + i * 0.13; }
    add(new THREE.Mesh(GEO.top, MAT.pad)).position.y = 0.5; up.position.y = 2.2; g.add(up); g.userData.up = up;
    W.onPiece('t_spring', p => { const m = new THREE.Mesh(p, W.MAT.vc); m.castShadow = m.receiveShadow = true; g.remove(...plain); g.add(m); });   // the modelled one (tools/models_sets.py)
    return g;
  }
  // a flag at both corners of the lip, outside the lane (tools/models_sets.py; only there once the pack is in)
  function lipFlags(g, r) {
    W.onPiece('t_flag', p => { for (const s of [-1, 1]) { const m = new THREE.Mesh(p, W.MAT.vc), a = r.L - 0.25, k = s * (r.w / 2 + 0.14); m.position.set(r.ux * a - r.uz * k, (r.gE - r.gS) * a / r.L + r.H * a / r.L - 0.1, r.uz * a + r.ux * k); m.rotation.y = Math.atan2(-r.ux, -r.uz) + (s < 0 ? Math.PI : 0); m.castShadow = true; g.add(m); } });
  }
  St.springModel = springModel; St.ringModel = fireRing; St.rampModel = () => { const q = { ux: 0, uz: -1, L: 7, H: 2.6, w: 5, gS: 0, gE: 0 }, r = rampGeo(q), g = new THREE.Group(); lipFlags(g, q); g.add(new THREE.Mesh(r.deck, MAT.deck), new THREE.Mesh(r.side, MAT.side)); return g; };   // for the showroom
  function flatPiece(mat, sx, sz, x, z, ux, uz, lift) {
    const holder = new THREE.Group(), m = new THREE.Mesh(GEO[mat === MAT.boost ? 'pad' : 'eye'], mat);
    m.rotation.x = -Math.PI / 2; m.scale.set(sx, sz, 1); m.renderOrder = 2;
    holder.add(m);
    holder.position.set(x, W.standAt(x, z) + (lift || 0.06), z);
    holder.rotation.y = Math.atan2(-ux, -uz);
    return holder;
  }

  // ------------------------------------------------------------------ placing a course
  const runSpeed = () => { const r = W.ride(); return (r.run || 25) * (W.speedMul || 1); };
  const gAir = () => W.GRAV * (W.gravMul || 1) * T.airG;
  const pickKind = () => { const ks = Object.keys(S.KINDS); let r = Math.random() * ks.reduce((a, k) => a + S.KINDS[k].weight, 0); for (const k of ks) { r -= S.KINDS[k].weight; if (r <= 0) return k; } return 'ramp'; };
  const clearAt = (x, z, w) => W.roofAt(x, z) == null && (!w || (W.roofAt(x - w, z) == null && W.roofAt(x + w, z) == null && W.roofAt(x, z - w) == null && W.roofAt(x, z + w) == null));
  // Plan a course at (x, z) facing (ux, uz): null if a building is in the way of the run-up, the jump or a ring.
  function plan(kind, x, z, ux, uz) {
    const K = S.KINDS[kind], nx = -uz, nz = ux;
    for (let a = -30; a <= (K.alley ? K.alley * K.gap + 6 : K.L); a += 3) if (!clearAt(x + ux * a, z + uz * a) || !clearAt(x + ux * a + nx * 2.4, z + uz * a + nz * 2.4) || !clearAt(x + ux * a - nx * 2.4, z + uz * a - nz * 2.4)) return null;
    const c = { kind, K, x, z, ux, uz, rings: [], objs: [], k: 0, born: t, out: false };
    c.pad = { x: x - ux * 15, z: z - uz * 15, L: 7, w: 4.6 };
    if (K.alley) {
      c.pad = { x: x - ux * 12, z: z - uz * 12, L: 7, w: 4.6 };
      for (let i = 0; i < K.alley; i++) { const rx = x + ux * (6 + i * K.gap), rz = z + uz * (6 + i * K.gap); c.rings.push({ x: rx, y: W.standAt(rx, rz) + K.R + 0.25, z: rz, R: K.R, stand: true }); }
      return c;
    }
    if (K.loop) { // needs room for its two lanes, flat ground, and a way out
      const R = K.loop; let lo = Infinity, hi = -Infinity;
      for (let a = -R - 3; a <= R + 24; a += 3) for (const k of [-3.6, 0, 3.6]) { const qx = x + ux * a + nx * k, qz = z + uz * a + nz * k; if (!clearAt(qx, qz)) return null; if (a <= R + 4) { const h = W.standAt(qx, qz); lo = Math.min(lo, h); hi = Math.max(hi, h); } }
      if (hi - lo > 0.7) return null;
      c.loop = { x, z, ux, uz, R, s: K.s, y0: Math.max(W.standAt(x - nx * K.s, z - nz * K.s), W.standAt(x + nx * K.s, z + nz * K.s)), k: 0, at: 0 };
      c.pad = { x: x - ux * 15 - nx * K.s, z: z - uz * 15 - nz * K.s, L: 7, w: 3.2 };
      return c;
    }
    const gS = W.standAt(x, z), lx = x + ux * K.L, lz = z + uz * K.L, gE = W.standAt(lx, lz);
    if (Math.abs(gE - gS) > K.L * 0.25) return null;   // too steep a street
    const ref = runSpeed() * T.boostMul * 0.97, g = gAir(), tA = K.vy / g, lipY = gE + K.H;
    if (K.spring) c.spring = { x, z, R: 2.1, ref, vy: K.vy, sq: 0 };
    else c.ramp = { x, z, ux, uz, L: K.L, H: K.H, w: K.w, gS, gE, vy: K.vy, ref, k: 0, twist: K.twist || 0 };
    // fly the planned jump: no roof may sit in the way, and find where it lands
    let land = null;
    for (let tt = 0.05; tt < 8; tt += 0.05) {
      const d = ref * tt, px = lx + ux * d, pz = lz + uz * d, py = lipY + K.vy * tt - g * tt * tt / 2;
      const rf = W.roofAt(px, pz);
      if (rf != null && rf > py - 1.2) { if (py - rf > -1.2 && tt > tA) { land = { x: px, z: pz, roof: true }; break; } return null; }
      if (tt > tA && py <= W.standAt(px, pz)) { land = { x: px, z: pz }; break; }
    }
    if (!land) return null;
    for (const f of K.rings) {
      const tt = tA * f, d = ref * tt, rx = lx + ux * d, rz = lz + uz * d, ry = lipY + K.vy * tt - g * tt * tt / 2 + T.pivot;
      for (const s of [-1, 1]) { const rf = W.roofAt(rx + nx * K.R * s, rz + nz * K.R * s); if (rf != null && rf > ry - K.R) return null; }
      c.rings.push({ x: rx, y: ry, z: rz, R: K.R });
    }
    if (!land.roof) c.eye = { x: land.x, z: land.z, R: kind === 'mega' ? 4.5 : 3.6 };
    c.land = land;
    return c;
  }
  function build(c) {
    const add = (o, kind) => { o.userData.pop = kind; o.userData.base = o.scale.clone(); W.scene.add(o); c.objs.push(o); return o; };
    if (c.pad) c.pad.obj = add(flatPiece(MAT.boost, c.pad.w, c.pad.L, c.pad.x, c.pad.z, c.ux, c.uz), 'flat');
    if (c.ramp) {
      const geo = rampGeo(c.ramp), g = new THREE.Group();
      g.add(new THREE.Mesh(geo.deck, c.K.twist ? MAT.twist : MAT.deck)); g.add(new THREE.Mesh(geo.side, MAT.side));
      g.children.forEach(m => { m.castShadow = !LOW; m.receiveShadow = !LOW; });
      lipFlags(g, c.ramp);
      g.position.set(c.ramp.x, c.ramp.gS, c.ramp.z);
      g.userData.geos = [geo.deck, geo.side];
      add(g, 'rise');
      if (c.kind === 'mega') { const lb = W.label('🌋 MEGA RAMP', { size: 34, height: 0.7, bg: 'rgba(232,69,60,.95)', fg: '#ffffff', border: INK }); lb.position.set(c.ramp.x + c.ux * c.ramp.L, c.ramp.gE + c.ramp.H + 2.2, c.ramp.z + c.uz * c.ramp.L); add(lb, 'grow'); }
      W.ramps.push(c.ramp);
    }
    if (c.loop) {
      const L = c.loop, geo = loopGeo(c), g = new THREE.Group();
      g.add(new THREE.Mesh(geo.deck, MAT.loop)); g.add(new THREE.Mesh(geo.side, MAT.side)); g.add(new THREE.Mesh(geo.glass, MAT.glass));
      for (const e of [1, -1]) { const p = new THREE.Mesh(GEO.post, MAT.post), a = e * (L.R + 0.4), k = -e * L.s / 2; p.scale.set(2, L.R + 0.6, 2); p.position.set(L.ux * a - L.uz * k, L.R / 2, L.uz * a + L.ux * k); g.add(p); }   // two posts, clear of both lanes
      g.children.forEach(m => { m.castShadow = !LOW && m.material !== MAT.glass; });
      g.position.set(L.x, L.y0, L.z); g.userData.geos = [geo.deck, geo.side, geo.glass];
      add(g, 'rise'); W.loops.push(L);
    }
    if (c.spring) {
      const g = springModel(), up = g.userData.up;
      g.position.set(c.spring.x, W.standAt(c.spring.x, c.spring.z), c.spring.z);
      c.spring.obj = add(g, 'grow'); c.spring.up = up;
    }
    const off = c.loop ? -c.loop.s : 0;
    c.lane = { x: c.x, z: c.z, ux: c.ux, uz: c.uz, off, len: c.loop ? -0.5 : c.K.alley ? c.K.alley * c.K.gap : c.K.L };
    W.stuntLanes.push(c.lane);
    for (const r of c.rings) {
      const o = fireRing(r.R);
      o.position.set(r.x, r.y, r.z); o.rotation.y = Math.atan2(c.ux, c.uz);
      if (r.stand) for (const s of [-1, 1]) { const p = new THREE.Mesh(GEO.post, MAT.post), h = r.R * 0.21 + 0.32; p.scale.y = h; p.position.set(s * r.R * 0.62, -r.R * 0.79 - h / 2 + 0.05, 0); o.add(p); }
      r.obj = add(o, 'grow');
    }
    if (c.eye) c.eye.obj = add(flatPiece(MAT.eye, c.eye.R * 2, c.eye.R * 2, c.eye.x, c.eye.z, c.ux, c.uz, 0.07), 'flat');
    St.courses.push(c);
    return c;
  }
  // Tests: put a course right here.
  St.spawn = function (kind, x, z, ux, uz) {
    const c = plan(kind, x, z, ux, uz);
    return c ? build(c) : null;
  };
  function findSpot(px, pz) {
    for (let tries = 0; tries < 14; tries++) {
      const sp = W.randomWalkSpot(px, pz, T.minD, T.maxD, (x, z, sg) => sg.car && sg.w >= 6 && !sg.br && sg.L >= 14);
      if (!sp) return null;
      let ux = -Math.sin(sp.yaw), uz = -Math.cos(sp.yaw);
      if ((sp.x - px) * ux + (sp.z - pz) * uz < 0) { ux = -ux; uz = -uz; }   // facing away from you: drive straight into it
      if (St.courses.some(c => !c.out && Math.hypot(c.x - sp.x, c.z - sp.z) < T.apart)) continue;
      const kind = !St.courses.some(c => !c.out) ? 'ramp' : pickKind();   // the first one always has a ring of fire
      const c = plan(kind, sp.x, sp.z, ux, uz) || (kind !== 'kicker' ? plan('kicker', sp.x, sp.z, ux, uz) : null);
      if (c) return c;
    }
    return null;
  }
  function fill(first) {
    const p = P(), want = LOW ? T.countLow : T.count;
    let added = 0;
    while (St.courses.filter(c => !c.out).length < want && added < (first ? want : 2)) {
      const c = findSpot(p.x, p.z);
      if (!c) break;
      build(c); c.born = t + (first ? added * 0.12 : 0); added++;
    }
    return added;
  }
  function unhook(c) {
    for (const [list, it] of [[W.ramps, c.ramp], [W.loops, c.loop], [W.stuntLanes, c.lane]]) { const i = it ? list.indexOf(it) : -1; if (i >= 0) list.splice(i, 1); }
  }
  function retire(c) {
    if (c.out || (c.loop && W.player.loop && W.player.loop.L === c.loop)) return;   // never from under you
    c.out = true; c.k = Math.min(c.k, 1);
    unhook(c);
  }
  function drop(c) {
    for (const o of c.objs) {
      W.scene.remove(o);
      if (o.userData.geos) for (const g of o.userData.geos) g.dispose();
      o.traverse(m => { if (m.isSprite && m.material) m.material.dispose(); });
    }
    unhook(c);
    const i = St.courses.indexOf(c); if (i >= 0) St.courses.splice(i, 1);
  }
  const backOut = k => { const s = 1.70158; k -= 1; return k * k * ((s + 1) * k + s) + 1; };
  function animate(dt) {
    const p = P();
    for (const c of St.courses.slice()) {
      if (c.out) c.k -= dt / 0.35; else if (t >= c.born) c.k = Math.min(1, c.k + dt / 0.55);
      if (c.out && c.k <= 0) { drop(c); continue; }
      const k = c.out ? Math.max(0, c.k) : backOut(clamp(c.k, 0, 1)), vis = k > 0.001;
      if (c.loop) c.loop.k = c.out ? 0.5 : c.k;
      if (c.ramp) c.ramp.k = c.out ? 0.5 : c.k;   // rampAt ignores a ramp that is still popping in or out
      for (const o of c.objs) {
        o.visible = vis;
        const b = o.userData.base, kk = Math.max(0.001, k);
        if (o.userData.pop === 'rise') o.scale.set(b.x, b.y * kk, b.z);
        else o.scale.set(b.x * kk, b.y * kk, b.z * kk);
      }
      if (!vis || Math.hypot(c.x - p.x, c.z - p.z) > 170) continue;
      if (c.spring) { const q = c.spring; q.sq = Math.max(0, q.sq - dt * 2.5); q.obj.scale.y *= 1 + 0.06 * Math.sin(t * 5) + Math.sin(q.sq * 18) * q.sq * 0.9; q.up.position.y = 2.2 + 0.25 * Math.sin(t * 5); }
      for (const r of c.rings) { // the fire licks and turns
        const sp = r.obj.userData.spin; sp.rotation.z += dt * (r.hit ? 2.4 : 0.7);
        const live = !!W.fxOn && W.fxOn('fire');
        for (const f of r.obj.userData.flames) { if (W.gfx) f.visible = !!f.userData.live === live; const s = f.userData.s * (1 + 0.22 * Math.sin(t * 11 + f.userData.ph)); f.scale.set(s, s * 1.15, 1); }
      }
    }
  }

  // ------------------------------------------------------------------ getting in and out of a car
  function enter() {
    inCar = true; streak = 0; jump = null;
    if (quiet()) return;
    const n = fill(true);
    if (!n) return;
    word('STUNT MODE!', 'pink', n + ' stunt spots just popped up');
    let best = null, bd = Infinity; const p = P();
    for (const c of St.courses) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (!c.out && d < bd) { bd = d; best = c; } }
    if (best && W.guide) W.guide(best.pad ? best.pad.x : best.x, best.pad ? best.pad.z : best.z, { hue: 0.08, max: 90 });
    tip('intro', '🏁 STUNT MODE! Ramps and rings of fire 🔥 pop up while you drive. Hit the blue arrows and keep the gas down. ' + (matchMedia('(pointer: coarse)').matches ? 'Stick all the way up = nitro. Hold ⤒ and steer' : 'Shift = nitro. Hold Space and steer') + ' = drift, let go for a burst of speed!');
  }
  function leave() {
    inCar = false; jump = null; streak = 0; near = null; marks.count = 0; marks.visible = false; markN = 0; hud(0);
    for (const c of St.courses) retire(c);
  }

  // ------------------------------------------------------------------ the world tells us about the air
  W.onCarAir = function (a) {
    jump = { rings: 0, mega: 0, singed: 0, c: a.ramp ? St.courses.find(c => c.ramp === a.ramp) || null : null };
    if (a.why === 'hop') api.bump('carhops');
    if (a.why === 'ramp') {
      const p = P();
      W.pop(p.x, p.y + 3, p.z, pick(S.AIR), '#5fe3ff', 0.9);
      tip('air', '✈️ In the air! Tap W / S = flip, A / D = spin, Space = barrel roll. Let go and the car finds its wheels.');
    }
  };
  const TRICK = { front: 'FRONTFLIP', back: 'BACKFLIP', roll: 'BARREL ROLL' };
  W.onCarTrick = function (kind, n) {
    const p = P();
    const txt = kind === 'spin' ? n * 180 + '°!' : (n > 1 ? n + 'x ' : '') + TRICK[kind] + '!';
    W.pop(p.x, p.y + 3.2, p.z, txt, kind === 'spin' ? '#c9a7ff' : kind === 'roll' ? '#9fe3d0' : '#ffc21f', 0.9);
    if (G.sfx) G.sfx.tick();
  };
  W.onCarSettle = function () { const p = P(); W.pop(p.x, p.y + 2.4, p.z, 'beep boop. upright again', '#ffffff', 0.6); };
  const NUM = ['', '', 'DOUBLE ', 'TRIPLE ', 'QUAD '], mult = n => n > 1 ? NUM[n] || n + 'x ' : '';
  W.onCarLand = function (info) {
    const j = jump || { rings: 0, mega: 0, singed: 0, c: null };
    jump = null;
    const p = P();
    if (!info.clean) {
      api.bump('wipeouts'); streak = 0; streakT = 0;
      word('WIPEOUT!', 'red', pick(S.WIPEOUT));
      if (G.chaos) G.chaos.add('bounce');
      if (G.sfx) G.sfx.fail();
      tip('wipe', '💥 Land with the wheels down: let go of the keys a moment before you hit the ground and the car levels itself.');
      if (j.rings) award(j.rings * S.PTS.ring, null, null, true);   // the rings still count
      return;
    }
    const names = [], kinds = new Set();
    let pts = Math.round(info.t * S.PTS.air);
    const fl = Math.abs(info.flips);
    if (fl) { names.push(mult(fl) + (info.flips < 0 ? 'FRONTFLIP' : 'BACKFLIP')); pts += fl * S.PTS.flip; kinds.add('flip'); api.bump('flips', fl); }
    if (info.halfSpins) { names.push(info.halfSpins * 180 + (info.fakie ? ' FAKIE' : '')); pts += info.halfSpins * S.PTS.half + (info.fakie ? S.PTS.fakie : 0); kinds.add('spin'); if (info.halfSpins >= 2) api.bump('spins', Math.floor(info.halfSpins / 2)); if (info.fakie) api.bump('fakies'); }
    if (info.rolls) { names.push(mult(info.rolls) + 'BARREL ROLL'); pts += info.rolls * S.PTS.roll; kinds.add('roll'); api.bump('rolls', info.rolls); }
    if (j.rings) { names.push(j.rings > 1 ? j.rings + ' RINGS OF FIRE' : 'THROUGH THE FIRE'); pts += j.rings * S.PTS.ring; kinds.add('fire'); }
    if (j.singed) pts += j.singed * S.PTS.singe;
    const eye = St.courses.find(c => c.eye && !c.out && Math.hypot(c.eye.x - info.x, c.eye.z - info.z) < c.eye.R);
    if (eye && info.t > 0.6) { names.push('BULLSEYE'); pts += S.PTS.eye; kinds.add('eye'); api.bump('bullseyes'); W.burst(eye.eye.x, W.standAt(eye.eye.x, eye.eye.z) + 0.3, eye.eye.z, '🎯', 6, { spread: 3, up: 1.2, size: 0.6 }); }
    if (info.onRoof) { names.push('ROOFTOP LANDING'); pts += S.PTS.roof; kinds.add('roof'); }
    if (!names.length) {
      if (info.t < T.minAir) return;   // a little hop: nothing to shout about
      names.push(info.h > 10 ? 'SKY HIGH' : 'BIG AIR'); pts += S.PTS.big;
    }
    if (j.c && j.c.kind === 'mega' && j.mega >= 3) api.bump('megarings');
    const kindMul = 1 + 0.25 * Math.max(0, kinds.size - 1);
    const mul = strMul();
    pts = Math.round(pts * kindMul * mul);
    streak++; streakT = T.streakT;
    W.player.nitro = Math.min(1, (W.player.nitro || 0) + 0.15 + 0.1 * kinds.size); W.player.boostT = Math.max(W.player.boostT || 0, kinds.size ? 0.7 : 0.3);   // landed it: off you go
    api.bump('stunts');
    const s = st(), name = names.slice(0, 2).join(' + ') + (names.length > 2 ? ' + ' + (names.length - 2) + ' more' : '');
    if (pts > s.best.pts) s.best = { pts, name };
    if (info.t > s.bestAir) s.bestAir = Math.round(info.t * 10) / 10;
    const sub = info.t.toFixed(1) + ' s air · ' + Math.round(info.h) + ' m high · ' + pts.toLocaleString() + ' pts' + (mul > 1 ? ' · streak x' + mul : '');
    award(pts, names[0] + (names.length > 1 ? ' +' + (names.length - 1) : '') + '!', sub, false, 'jump ' + [...kinds].sort().join());   // short on purpose: you are driving
    if (pts >= 2500) { U.confetti(); if (G.sfx) G.sfx.level(); }
    else if (G.sfx) G.sfx.coin();
  };
  // kind: the same stunt again within a minute pays less (cft-fun F.worth); the points and the words don't change
  function award(pts, title, sub, quietly, kind) {
    const k = G.fun && G.fun.worth ? G.fun.worth('car ' + kind) : 1, cash = Math.round(Math.min(T.cashCap, pts / T.ptsPerCoin) * (1 + G.level() * 0.05) * k);
    if (cash > 0) G.addMoney(cash, 'car stunt');
    G.addXp(pts / T.ptsPerXp * k, 'explore');
    if (G.chaos) G.chaos.add('stunt', Math.max(0.5, pts / 800), k * (G.fun && G.fun.worth ? G.fun.worth('car stunt') : 1));   // the mayhem pays for the first few, whatever the trick
    if (!quietly && title && !lost()) word(title, pts >= 2500 ? 'violet' : pts >= 1000 ? 'pink' : 'gold', sub, pts >= 1500);
    G.dirty();
  }

  // ------------------------------------------------------------------ on the road: drifts, loops, close calls (one streak with the jumps)
  const strMul = () => 1 + 0.25 * Math.min(4, streak);
  // praise is for keeping your speed: lost more than half of it within D.TUNE.drive.praise seconds (a wall, a full stop) = no praise,
  // and what was just said is taken back
  const DR = D.TUNE.drive, vs = []; let said = null;
  const lost = () => { let top = 0; for (const q of vs) if (t - q[0] <= DR.praise) top = Math.max(top, q[1]); return top > 8 && Math.abs(W.player.speed) < top / 2; };
  function speedTick() {
    vs.push([t, Math.abs(W.player.speed)]); while (vs.length && t - vs[0][0] > DR.praise) vs.shift();
    if (said && t - said.t > DR.praise) said = null;
    if (said && lost()) { if (said.f) said.f.t = said.f.life; streak = 0; said = null; }
  }
  W.onCarCrash = function (v, x, y, z, nx, nz, k) {   // nose-on into a wall (cft-world.js carCrash)
    if (said) { if (said.f) said.f.t = said.f.life; said = null; }
    streak = 0; vs.push([t, v]);
    G.rt.hitstop = Math.max(G.rt.hitstop || 0, DR.crashStop);
    if (G.sfx && G.sfx.bump) G.sfx.bump(k);
    for (let i = 0; i < (LOW ? 14 : 30); i++) { const s = (Math.random() - 0.5) * 18, o = 1 + Math.random() * 5; spark(x + nz * s * 0.1, y + 0.8 + Math.random() * 0.9, z - nx * s * 0.1, nx * o + nz * s, 3 + Math.random() * 6, nz * o - nx * s, Math.random() < 0.5 ? '#ffd23f' : '#ff8a1f', 0.45 + Math.random() * 0.3); }
    W.burst(x, y + 1.7, z, '💥', 1, { spread: 0.3, up: 3, size: 1.6, life: 0.45 }); W.burst(x, y + 0.8, z, '🔩', 4, { spread: 6, up: 6, size: 0.45, life: 0.8 }); W.burst(x, y + 0.5, z, '💨', 4, { spread: 3, up: 1, size: 0.8, life: 0.5 });
    W.pop(P().x, P().y + 2.9, P().z, pick(S.CRASH), '#ff8a3d', 1);
  };
  function feat(pts, txt, color, size, sub, kind) {
    if (lost()) return;
    const p = P(); pts = Math.round(pts * strMul());
    streak++; streakT = T.streakT;
    said = { t, f: W.pop(p.x, p.y + 3, p.z, txt, color, size) };
    award(pts, sub ? txt : null, sub ? sub + ' · ' + pts.toLocaleString() + ' pts' + (streak > 1 ? ' · streak ' + streak : '') : null, !sub, kind);
  }
  const CHARGE = ['#cfc9e8', '#4aa8ff', '#ff8a1f', '#ff4fa3'];
  W.onDriftTier = function () { if (G.sfx) G.sfx.tick(); if (W.shake) W.shake(0.06); };
  W.onDrift = function (tier) {
    if (!tier) return;
    api.bump('drifts'); if (tier > 1) api.bump('bigdrifts');
    if (G.sfx) G.sfx.slide();
    feat(S.PTS.drift[tier - 1], S.DRIFT[tier - 1], CHARGE[tier], 0.7 + tier * 0.15, null, 'drift');
    tip('drift', '💨 That\'s a drift! The longer you hold it, the bigger the burst when you let go: blue, orange, then pink sparks.');
  };
  W.onCarLoop = function (L, done) {
    if (!done) { if (G.sfx) G.sfx.slide(); return; }
    api.bump('loops'); api.bump('stunts');
    W.player.nitro = Math.min(1, (W.player.nitro || 0) + 0.3);
    if (G.sfx) G.sfx.coin();
    feat(S.PTS.loop, pick(S.LOOP), '#ffc21f', 1.1, 'Loop', 'loop');
  };
  function closeTick(dt) { // shave past a car in traffic without touching it
    const pl = W.player, p = pl.pos;
    if (closeT > 0) closeT -= dt;
    const q = !W.carAir() && !pl.loop && pl.speed > T.closeV ? W.trafficAt(p.x, p.z, W.ride().radius * 0.7 + T.closeR, p.y) : null;
    if (q) { const rel = Math.hypot(pl.vel.x - q.ux * (q.c.speed || 0), pl.vel.z - q.uz * (q.c.speed || 0)); if (!near || near.c !== q.c) near = { c: q.c, rel: 0, t: performance.now() }; near.rel = Math.max(near.rel, rel); return; }
    if (!near) return;
    const n = near; near = null;
    if (n.rel < 9 || closeT > 0 || (n.c.bumpT || 0) >= n.t - 300 || pl.speed <= T.closeV) return;
    closeT = 1.2; api.bump('closecalls');
    pl.nitro = Math.min(1, (pl.nitro || 0) + 0.15);
    if (G.sfx) G.sfx.tick();
    feat(S.PTS.close, pick(S.CLOSE), '#9fe3d0', 0.8, null, 'close');
  }

  // sparks and flames: one cloud of points; tyre marks: one instanced mesh (2 draw calls in all)
  const SPN = LOW ? 60 : 140, MKN = LOW ? 120 : 260, sp = { i: 0, p: new Float32Array(SPN * 3), c: new Float32Array(SPN * 4), v: [] };
  for (let i = 0; i < SPN; i++) sp.v.push({ x: 0, y: 0, z: 0, l: 0, m: 1 });
  const dotTex = canvasTex(32, 32, g => { const q = g.createRadialGradient(16, 16, 2, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); });
  const sparkGeo = new THREE.BufferGeometry(), sparkMat = new THREE.PointsMaterial({ size: 0.34, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp.p, 3)); sparkGeo.setAttribute('color', new THREE.BufferAttribute(sp.c, 4));
  const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; sparks.visible = false; W.scene.add(sparks);
  const markMat = new THREE.MeshBasicMaterial({ color: 0x14121f, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const markGeo = new THREE.PlaneGeometry(1, 1); markGeo.rotateX(-Math.PI / 2);
  const marks = new THREE.InstancedMesh(markGeo, markMat, MKN); marks.frustumCulled = false; marks.visible = false; marks.count = 0; marks.renderOrder = 2; W.scene.add(marks);
  let markN = 0, markT = 0, spkT = 0;
  const dum = new THREE.Object3D(), tmpC = new THREE.Color();
  function spark(x, y, z, vx, vy, vz, col, life) {
    const i = sp.i = (sp.i + 1) % SPN, q = sp.v[i]; tmpC.set(col);
    sp.p[i * 3] = x; sp.p[i * 3 + 1] = y; sp.p[i * 3 + 2] = z; sp.c[i * 4] = tmpC.r; sp.c[i * 4 + 1] = tmpC.g; sp.c[i * 4 + 2] = tmpC.b; sp.c[i * 4 + 3] = 1;
    q.x = vx; q.y = vy; q.z = vz; q.l = q.m = life;
  }
  function sparkTick(dt) {
    const pl = W.player, p = pl.pos, h = pl.heading, bx = Math.sin(h), bz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), dr = pl.drift, rnd = () => Math.random() - 0.5;   // b = backwards, r = to the right
    let any = false;
    for (let i = 0; i < SPN; i++) { const q = sp.v[i]; if (q.l <= 0) continue; q.l -= dt; any = true; q.y -= 9 * dt; sp.p[i * 3] += q.x * dt; sp.p[i * 3 + 1] += q.y * dt; sp.p[i * 3 + 2] += q.z * dt; sp.c[i * 4 + 3] = Math.max(0, q.l / q.m); }
    if ((spkT -= dt) <= 0 && !pl.loop) {
      spkT = 0.03;
      if (dr && dr.tier > 0 && !W.carAir()) for (const s of [-1, 1]) for (let k = 0; k < (LOW ? 1 : 2); k++) spark(p.x + bx * 1.2 + rx * s * 0.65, p.y + 0.15, p.z + bz * 1.2 + rz * s * 0.65, pl.vel.x * 0.5 + bx * 3 + rnd() * 5, 1.5 + Math.random() * 3, pl.vel.z * 0.5 + bz * 3 + rnd() * 5, CHARGE[dr.tier], 0.35);
      if (pl.nitroOn || pl.boostT > 0) for (const s of [-1, 1]) spark(p.x + bx * 1.7 + rx * s * 0.35, p.y + 0.4, p.z + bz * 1.7 + rz * s * 0.35, pl.vel.x * 0.75 + rnd(), 0.8 + rnd(), pl.vel.z * 0.75 + rnd(), Math.random() < 0.5 ? '#5fe3ff' : '#ffb02e', 0.22);
      any = true;
    }
    sparks.visible = any;
    if (any) { sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.color.needsUpdate = true; }
    if (dr && !W.carAir() && (markT -= dt) <= 0) {
      markT = 0.04; const len = Math.max(0.5, pl.speed * 0.05);
      for (const s of [-1, 1]) {
        const x = p.x + bx * 1.1 + rx * s * 0.62, z = p.z + bz * 1.1 + rz * s * 0.62;
        dum.position.set(x, W.standAt(x, z) + 0.05, z); dum.rotation.set(0, pl.moveYaw == null ? h : pl.moveYaw, 0); dum.scale.set(0.2, 1, len); dum.updateMatrix();
        marks.setMatrixAt(markN % MKN, dum.matrix); markN++;
      }
      marks.count = Math.min(MKN, markN); marks.visible = true; marks.instanceMatrix.needsUpdate = true;
    }
  }
  // the little dashboard, bottom left
  const E = q => document.querySelector(q), hd = { box: E('[data-drive]'), kmh: E('[data-dkmh]'), n: E('[data-dnitro]'), d: E('[data-ddrift]'), s: E('[data-dstreak]') };
  let hudT = 0;
  function hud(dt, show) {
    if (!hd.box) return;
    if (!show) { if (!hd.box.hidden) hd.box.hidden = true; hudT = 0; return; }
    if ((hudT -= dt) > 0) return;
    hudT = 0.06;
    const pl = W.player, dr = pl.drift, tr = D.TUNE.drive.tiers;
    hd.box.hidden = false;
    const v = String(Math.round(Math.abs(pl.speed) * 3.6)); if (hd.kmh.textContent !== v) hd.kmh.textContent = v;
    hd.n.style.transform = 'scaleX(' + (pl.nitro == null ? 1 : pl.nitro).toFixed(2) + ')'; hd.d.style.transform = 'scaleX(' + (dr ? Math.min(1, dr.ch / tr[2]) : 0).toFixed(2) + ')';
    hd.box.classList.toggle('on', !!pl.nitroOn); hd.box.dataset.tier = dr ? dr.tier : 0;
    hd.s.hidden = streak < 2; if (streak > 1) { const q = '🔥' + streak; if (hd.s.textContent !== q) hd.s.textContent = q; }
  }

  // ------------------------------------------------------------------ boost pads, rings of fire, the fire trail
  function touchTick(dt) {
    const pl = W.player, p = pl.pos, cy = p.y + T.pivot, air = W.carAir();
    for (const c of St.courses) {
      if (c.out || c.k < 0.9) continue;
      if (c.pad && !air) { // the blue arrows: a burst of speed
        const dx = p.x - c.pad.x, dz = p.z - c.pad.z, a = dx * c.ux + dz * c.uz, cc = -dx * c.uz + dz * c.ux;
        if (!pl.loop && Math.abs(a) < c.pad.L / 2 && Math.abs(cc) < c.pad.w / 2 + 0.4) {
          if (!(pl.boostT > 0.2)) { W.pop(p.x, p.y + 2.6, p.z, 'BOOST!', '#5fe3ff', 0.8); if (G.sfx) G.sfx.slide(); W.burst(p.x, p.y + 0.4, p.z, '💨', 4, { spread: 2, up: 0.3, size: 0.6, life: 0.4 }); }
          pl.boostT = T.boostSecs;
          const r = W.ride(), want = (r.run || 25) * T.boostMul * (W.speedMul || 1) * 0.97;
          if (pl.speed >= 0 && pl.speed < want) pl.speed = want;
        }
      }
      if (c.spring && !air && pl.speed > 4 && Math.hypot(p.x - c.spring.x, p.z - c.spring.z) < c.spring.R) { // BOING
        const q = c.spring, yaw = Math.atan2(-c.ux, -c.uz), my = pl.moveYaw == null ? pl.heading : pl.moveYaw, d = Math.atan2(Math.sin(yaw - my), Math.cos(yaw - my));
        q.sq = 1;
        const straight = Math.abs(d) < 0.4 && pl.speed > q.ref * 0.6;
        if (straight) pl.speed = q.ref;
        p.y += 0.3; W.carLaunch(q.vy, 'spring');
        if (straight) pl.carAir.guide = { x: c.x, z: c.z, ux: c.ux, uz: c.uz, yaw };
        if (jump) jump.c = c;
        W.pop(p.x, p.y + 3, p.z, 'BOING!', '#35d0a5', 1.2); if (G.sfx) G.sfx.boing();
        break;
      }
      if (!prev.ok) continue;
      for (const r of c.rings) { // crossing the ring's plane: through the middle, or singed on the edge
        const s0 = (prev.x - r.x) * c.ux + (prev.z - r.z) * c.uz, s1 = (p.x - r.x) * c.ux + (p.z - r.z) * c.uz;
        if ((s0 < 0) === (s1 < 0) || r.hitAt > t - 0.5) continue;
        const f = s0 / (s0 - s1), ix = prev.x + (p.x - prev.x) * f, iy = prev.y + (cy - prev.y) * f, iz = prev.z + (p.z - prev.z) * f;
        const rad = Math.hypot(ix - r.x, iy - r.y, iz - r.z);
        if (rad < r.R - 0.15) throughRing(c, r);
        else if (rad < r.R + 1.3) singe(r);
      }
    }
  }
  function throughRing(c, r) {
    r.hitAt = t; r.hit = true;
    api.bump('firerings'); fireT = 1.6;
    const p = P();
    W.burst(r.x, r.y, r.z, '🔥', 10, { spread: r.R * 1.2, up: 1.5, size: 0.9, life: 0.7 });
    W.pop(p.x, p.y + 3, p.z, pick(['THROUGH THE FIRE!', 'TOASTY!', 'ON FIRE!', 'HOT HOT HOT!']), '#ff7a1a', 1);
    if (W.shake) W.shake(0.25);
    if (G.chaos) G.chaos.add('firering');
    if (G.sfx) G.sfx.boing();
    if (jump) { jump.rings++; if (jump.c === c) jump.mega++; }
    else award(S.PTS.ringGround * (1 + 0.25 * Math.min(4, streak)), 'THROUGH THE FIRE!', 'Fire alley · ' + S.PTS.ringGround + ' pts');
    tip('ring', '🔥 Through the fire! Rings over the ramps hang where the boost arrows carry you: hit the arrows and don\'t steer off the ramp.');
  }
  function singe(r) {
    r.hitAt = t; smokeT = 1.4;
    const p = P();
    W.pop(p.x, p.y + 2.8, p.z, pick(['SINGED!', 'CRISPY!', 'smells like toast']), '#b0a9c8', 0.8);
    if (jump) jump.singed++;
  }
  function trailTick(dt) {
    fxT -= dt;
    if (fxT > 0) return;
    fxT = 0.07;
    const p = P();
    if (fireT > 0) W.burst(p.x, p.y + 0.9, p.z, Math.random() < 0.7 ? '🔥' : '✨', 1, { spread: 0.8, up: 0.6, size: 0.7, life: 0.45, grav: -1 });
    else if (smokeT > 0) W.burst(p.x, p.y + 0.9, p.z, '💨', 1, { spread: 0.6, up: 0.8, size: 0.6, life: 0.6, grav: -1 });
  }

  // ------------------------------------------------------------------ minimap + phone
  St.markers = function (out) {
    for (const c of St.courses) if (!c.out) out.push({ x: c.x, z: c.z, color: c.kind === 'mega' ? '#e8453c' : '#ff7a1a', r: c.kind === 'mega' ? 5.5 : 4.5, emoji: c.K.e, ring: '#1f1a3d' });
  };
  St.summary = function () {
    const s = st(), k = G.save.counters;
    return { best: s.best, bestAir: s.bestAir, inCar, near: St.courses.filter(c => !c.out).length,
      stats: [['🏁 Stunts landed', k.stunts || 0], ['🔥 Rings of fire', k.firerings || 0], ['🔄 Flips', k.flips || 0], ['💫 360s', k.spins || 0],
        ['🌀 Barrel rolls', k.rolls || 0], ['🎯 Bullseyes', k.bullseyes || 0], ['➰ Loops', k.loops || 0], ['💨 Drifts', k.drifts || 0], ['😬 Close calls', k.closecalls || 0], ['🙃 Fakies', k.fakies || 0], ['💥 Wipeouts', k.wipeouts || 0]] };
  };

  // ------------------------------------------------------------------ the tick
  St.tick = function (dt, paused) {
    if (!alive) return;
    t += dt;
    const now = W.ride().mode === 'drive';
    if (now && !inCar) enter();
    else if (!now && inCar) leave();
    animate(dt);
    if (paused) { prev.ok = false; hud(dt, false); return; }
    if (streakT > 0 && !W.carAir() && !W.player.loop && !W.player.drift) { streakT -= dt; if (streakT <= 0) streak = 0; }
    if (fireT > 0) fireT -= dt;
    if (smokeT > 0) smokeT -= dt;
    if (inCar) {
      speedTick(); touchTick(dt);
      closeTick(dt);
      trailTick(dt); sparkTick(dt);
      hud(dt, !U.isOpen());
      refreshT -= dt;
      if (refreshT <= 0) {
        refreshT = 1.5;
        const p = P();
        for (const c of St.courses) if (!c.out && Math.hypot(c.x - p.x, c.z - p.z) > T.dropD) retire(c);
        if (!quiet()) { const had = St.courses.some(c => !c.out); fill(!had); }
      }
    }
    const p = P(); prev.x = p.x; prev.y = p.y + T.pivot; prev.z = p.z; prev.ok = inCar;
  };
  St.test = { plan, st, drop, get streak() { return streak; }, get jump() { return jump; }, enter, leave, touchTick };
  St.destroy = function () {
    alive = false;
    for (const c of St.courses.slice()) drop(c);
    W.ramps.length = W.loops.length = W.stuntLanes.length = 0;
    W.scene.remove(sparks); W.scene.remove(marks); sparkGeo.dispose(); sparkMat.dispose(); dotTex.dispose(); markGeo.dispose(); markMat.dispose(); hud(0);
    W.onCarCrash = W.onDrift = W.onDriftTier = W.onCarLoop = W.onCarAir = W.onCarTrick = W.onCarLand = W.onCarSettle = null;
    for (const m of Object.values(MAT)) { if (m.map) m.map.dispose(); m.dispose(); }
    for (const g of Object.values(GEO)) g.dispose();
    for (const r of ringGeos.values()) for (const g of Object.values(r)) g.dispose();
  };
  return St;
}

window.CFTStunt = { attach };
})();
