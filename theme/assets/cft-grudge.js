/* cft-grudge.js (2026-12-31): eight more bosses you call by smashing things, and what each one gives you for good.

     G.grudge = CFTGrudge.attach(G, api)   its row: cft-parts.js     words and numbers: D.GRUDGE (cft-grudge-data.js)     test: --grudge (tools/live/grudgetest.js)
   The fight itself (order of attacks, covered until it is over, a third of the health per phase, coming back later) is cft-payback.js; each
   boss here is one entry in BOSS, handed over with G.payback.add(). What makes each one different is how you open it:
     meter  the order ends: his clock has run out           loo    he leans out: hit him and the door slams (win)
     watts  his lightning hits the lamp you hide behind     duck   she yawns: jump on her beak (win)
     bin    he hides in one of five: hit the giggling one   vend   she tips over at the end of the order
     press  he takes a deep breath: hit the valve (win)     mayor  look away, step aside, he runs into his plinth
   The presents: S.extraOpen (cft-fun F.crack) · S.flush (Y) · S.chain (cft-fun hitMonster) · S.taxi (U, D.VEHICLES.duck) · the raccoon crew ·
   S.refill (cft-fun smashProp) · geysers · stone guards.
   In the save: save.payback[id] = 'due' | 'on' | 'done' and [id + '_p'] the phase (cft-payback.js). */
(function () {
'use strict';
window.CFTGrudge = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, F = G.fun, THREE = W.THREE, T = D.GRUDGE, Y = G.payback, k = Y.kit, { K, M, GEO, ACT, LOW, TAU, pick, rnd, clamp, dist, gy, P, pop, sfx, synth, thing, tele, lane, lead, land, follow, quick } = k, S = {};
  const calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm && !window.CFT_TEST.payback), cnt = n => (G.save.counters || {})[n] || 0, has = id => Y.has(id);
  const keep = W.keepGeo || (g => g), GLOW = new THREE.MeshBasicMaterial({ color: 0xfff0b0, fog: false }), VOLT = new THREE.MeshBasicMaterial({ color: 0xbfe9ff, fog: false, transparent: true, opacity: 0.95 }), BUB = new THREE.MeshPhongMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.35, shininess: 90, depthWrite: false }), BALL = keep(new THREE.SphereGeometry(1, 20, 14)), BOX = keep(new THREE.BoxGeometry(1, 1, 1)), POOL = new THREE.MeshBasicMaterial({ color: 0x4db8ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false }), DISC = keep(new THREE.RingGeometry(0.15, 1, 40, 4));
  const PANES = keep(new THREE.CylinderGeometry(0.47, 0.47, 0.74, 6, 1, true)), PANE = new THREE.MeshPhongMaterial({ color: 0xffdf9a, specular: 0xffffff, transparent: true, opacity: 0.22, shininess: 120, depthWrite: false, side: THREE.DoubleSide });   // the knight's lantern
  let alive = true, floatT = 0, floatO = null, fxL = [];

  // ------------------------------------------------------------------ building them: a body, a face, two arms, two legs, in boxes and balls
  const limb = (n, c, len, w, hand) => K.shape('gr_' + n, m => { m.add(GEO.CYL, c, 0, -len / 2, 0, 0, 0, 0, w, len, w); m.add(GEO.SPHERE, c, 0, 0, 0, 0, 0, 0, w * 1.25, w * 1.25, w * 1.25); hand(m, -len); });
  const glove = (c, s) => (m, y) => m.add(GEO.SPHERE, c, 0, y, 0, 0, 0, 0, s, s, s), boot = (c, s) => (m, y) => { m.add(GEO.SPHERE, c, 0, y + s * 0.2, -s * 0.25, 0, 0, 0, s, s * 0.7, s * 1.6); };
  function face(m, y, z, s, o) {   // eyes, cross brows, a mouth; z = the front (minus)
    o = o || {};
    for (const q of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, q * 0.24 * s, y, z, 0, 0, 0, 0.32 * s, 0.38 * s, 0.16 * s); m.add(GEO.SPHERE, 0x1f1a3d, q * 0.2 * s, y - 0.03 * s, z - 0.08 * s, 0, 0, 0, 0.15 * s, 0.2 * s, 0.08 * s); m.box(0.4 * s, 0.1 * s, 0.1 * s, o.brow || 0x1f1a3d, q * 0.25 * s, y + 0.27 * s, z - 0.06 * s, 0, 0, q * 0.35); }
    if (o.mouth !== false) m.add(GEO.SPHERE, 0x5a1420, 0, y - 0.42 * s, z - 0.01, 0, 0, 0, 0.42 * s, 0.18 * s, 0.1 * s);
    if (o.tache) for (const q of [-1, 1]) m.add(GEO.SPHERE, o.tache, q * 0.17 * s, y - 0.27 * s, z - 0.08 * s, 0, 0, q * -0.35, 0.4 * s, 0.15 * s, 0.14 * s);
  }
  // parts: {body: mesh or [meshes], hip, sh: [x, y, z], arm, leg: [x, limb], say}
  function rig(h, o) {
    const root = new THREE.Group(), g = new THREE.Group(); root.add(g); for (const b of [].concat(o.body)) g.add(b);
    const put = (l, x, y, z) => { const a = new THREE.Group(); a.position.set(x, y, z || 0); a.add(l); g.add(a); return a; };
    const arms = o.arm ? [-1, 1].map(q => put(o.arm(q), q * o.sh[0], o.sh[1], o.sh[2])) : [], legs = o.leg ? [-1, 1].map(q => put(o.leg(q), q * o.hip[0], o.hip[1], o.hip[2])) : [];
    root.userData = Object.assign({ h, size: 1, sayY: h + 0.4, ownVoice: true, g, arms, legs }, o.u); return root;
  }
  const fitted = (o, h) => { const b = new THREE.Box3().setFromObject(o), s = h / Math.max(0.1, b.max.y - b.min.y); o.scale.multiplyScalar(s); o.userData = {}; return s; };
  function anim(B, dt, v, dizzy) {   // walking, waving about, reeling; what one of them does on top: R.move
    if (B.R.frozen && !B.intro && !dizzy && B.seen && !B.leaving && !B.act && !B.rush) return void (B.R.move && B.R.move(B, dt, v, dizzy));   // the mayor, looked at: a statue
    const u = B.obj.userData, t = G.rt.t, a = B.act, c = a ? Math.min(1, a.t / a.T) : 0, ease = Math.min(1, dt * 10);
    u.legs.forEach((l, i) => { const s = i ? 1 : -1; l.rotation.x += ((v ? Math.sin(t * 9) * 0.7 * s : 0) - l.rotation.x) * ease; });
    u.arms.forEach((l, i) => { const s = i ? 1 : -1, up = B.point ? (i ? 1.3 + 0.3 * Math.sin(Math.min(1, B.intro.t % 0.75 / 0.3) * Math.PI) : 0.1) : dizzy ? 0.3 : a ? 0.4 + c * 2.3 : v ? -Math.sin(t * 9) * 0.5 * s : 0.12 + Math.sin(t * 2 + i) * 0.08; l.rotation.x += (up - l.rotation.x) * ease; l.rotation.z += ((B.point && i ? 0 : dizzy ? 0.9 : a ? 0.35 : 0.22) * s + Math.sin(t * 1.7 + i) * 0.04 - l.rotation.z) * ease; });
    u.g.rotation.z = dizzy ? Math.sin(t * 6) * 0.13 : v ? Math.sin(t * 9) * 0.05 : Math.sin(t * 1.4) * 0.015; u.g.position.y = v ? Math.abs(Math.sin(t * 9)) * 0.14 : 0;
    if (B.R.move) B.R.move(B, dt, v, dizzy);
  }

  // ------------------------------------------------------------------ what their attacks are made of
  const toYou = (B, l) => Math.atan2(B.x - l.x, B.z - l.z);
  const along = (q, s) => ({ x: q.x - Math.sin(q.yaw) * s, z: q.z - Math.cos(q.yaw) * s });
  // something flies (or rolls, h = 0.. high) down a lane
  function fly(q, o, secs, h, spin, delay, back) { thing(o, secs + (delay || 0), (e, c) => { let s = clamp((c * (secs + (delay || 0)) - (delay || 0)) / secs, 0, 1); e.o.visible = s > 0; if (back) s = 1 - s; const p = along(q, s * q.len); e.o.position.set(p.x, gy(p.x, p.z) + h, p.z); if (spin) e.o.rotation[spin[0]] = c * spin[1]; }); return o; }
  // n lanes fanned out from him: stand between them
  function fan(B, n, spread, len, w, o) {
    const p = P(), y0 = toYou(B, p), qs = []; for (let i = 0; i < n; i++) qs.push(lane(B.x, B.z, y0, len, w, o.hue));
    return { T: (o.T || 1.15) * quick(), upd(c) { if (c < 0.62) { const l = lead(), y = toYou(B, l); qs.forEach((q, i) => { q.x = B.x; q.z = B.z; q.yaw = y + (i - (n - 1) / 2) * spread; M.lay(q); }); B.obj.rotation.y = y; } }, fire() { const r = land(Object.assign({ hue: 'hit', push: 5 }, o.land)); qs.forEach((q, i) => o.shoot(q, i)); if (o.hit && r === 'hit') o.hit(); } };
  }
  // lanes side by side with one gap
  function rows(B, n, w, o) {
    const p = P(), a = rnd(0, TAU), L0 = 26, gap = Math.floor(rnd(0, n)), ux = -Math.sin(a), uz = -Math.cos(a), qs = [];
    for (let i = 0; i < n; i++) if (i !== gap) { const s = (i - (n - 1) / 2) * w; qs.push(lane(p.x - ux * L0 / 2 - uz * s, p.z - uz * L0 / 2 + ux * s, a, L0, w - 0.25)); }
    return { T: 1.75 * quick(), upd() {}, fire() { const r = land(Object.assign({ hue: 'hit', push: 8, from: { x: p.x - ux * 9, z: p.z - uz * 9 } }, o.land)); qs.forEach((q, i) => { for (let j = 0; j < (LOW ? 2 : 4); j++) o.make(q, i, j, a); }); if (o.hit && r === 'hit') o.hit(); if (o.sound) o.sound(); } };
  }
  // circles: one for you, the rest round about; drop(q, c) draws them on the way, after(q, i) when they land
  function rain(B, n, r, o) {
    const p = P(), qs = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(0, 0.8), d = i ? rnd(r * 2, 9) : 0; qs.push(tele({ shape: 'circle', hue: 'hit', x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r: i ? r * 0.85 : r })); }
    const os = o.make ? qs.map(() => { const m = o.make(); m.visible = false; thing(m, 99); return Y.boss.things[Y.boss.things.length - 1]; }) : []; let c0 = 0;
    return { T: (o.T || 1.3) * quick(), upd(c, dt) { if (c < 0.6) { const l = lead(); follow(qs[0], l.x, l.z); } os.forEach((e, i) => { const q = qs[i], s = clamp((c - 0.4) / 0.6, 0, 1); e.o.visible = s > 0; e.o.position.set(q.x, gy(q.x, q.z) + (1 - s * s) * 13, q.z); e.o.rotation.y = s * 5 + i; }); if (o.hiss && (c0 -= dt) <= 0) { c0 = 0.1; const q = pick(qs); W.burst(q.x, gy(q.x, q.z) + 0.1, q.z, o.hiss, 1, { spread: 1.2, up: 2.5, size: 0.35, life: 0.5 }); } },
      fire() { const r2 = land(Object.assign({ hue: 'hit', mul: 0.85, push: 3 }, o.land)); os.forEach((e, i) => { const q = qs[i], y = gy(q.x, q.z); e.o.position.set(q.x, y, q.z); e.t = 0; e.secs = o.stay || 0.7; e.tick = (b, c) => b.o.scale.setScalar(c > 0.7 ? Math.max(0.05, (1 - c) * 3.3) : 1); }); qs.forEach((q, i) => o.after && o.after(q, i)); if (o.hit && r2 === 'hit') o.hit(); sfx('thump'); } };
  }
  const leap = (B, r, R, chip) => {   // it jumps at you: out of the circle, then over the wave
    const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r }), x0 = B.x, z0 = B.z;
    return { T: 1.35 * quick(), upd(c) { if (c < 0.6) { const l = lead(); follow(q, l.x, l.z); } const s = clamp((c - 0.25) / 0.75, 0, 1); B.x = x0 + (q.x - x0) * s; B.z = z0 + (q.z - z0) * s; B.up = Math.sin(s * Math.PI) * 7; }, fire() { B.up = 0; B.x = q.x; B.z = q.z; land({ hue: 'hit', mul: 1.1, push: 7 }); M.wave(B, { mul: 0.8, v: 9, R }, q.x, q.z); W.shakeAt(q.x, q.z, 0.6, 30); sfx('boom'); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, chip, 8, { spread: 5, up: 6 }); } };
  };
  const closing = (B, word, make) => {   // a ring closes round you: run out through it
    const p = P(), q = tele({ shape: 'circle', hue: 'dash', x: p.x, z: p.z, r: 6 }), at = { x: p.x, z: p.z };
    return { T: 1.35 * quick(), upd(c) { if (c < 0.15) { follow(q, P().x, P().z); at.x = P().x; at.z = P().z; } }, fire() { land({ hue: 'hit', mul: 1.15 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, o = make(i); o.rotation.y = -a + Math.PI / 2; const y = gy(at.x, at.z); thing(o, 0.7, (e, c) => { const r = 6 * (1 - Math.min(1, c * 2.2)) + 0.6; e.o.position.set(at.x + Math.cos(a) * r, y, at.z + Math.sin(a) * r); }); } pop(at.x, gy(at.x, at.z) + 3, at.z, word, '#ff8a1a', 1.5); sfx('thump'); W.shakeAt(at.x, at.z, 0.35, 20); } };
  };
  const window_ = (B, secs, hint, word, o) => { B.win = Object.assign({ t: secs, hint }, o); pop(B.x, gy(B.x, B.z) + B.h + 1, B.z, word, '#ffc21f', 1.6); synth().chirp(520, 900, 0.25, 'sine', 0.06); };

  // small things they throw
  const COIN = () => K.shape('gr_coin', m => { m.add(GEO.CYL, 0xffc21f, 0, 0.75, 0, 0, 0, Math.PI / 2, 1.5, 0.2, 1.5); m.add(GEO.CYL, 0xe0a010, 0, 0.75, 0, 0, 0, Math.PI / 2, 1.1, 0.24, 1.1); m.box(0.27, 0.6, 0.14, 0xffe27a, 0, 0.75, 0); });
  const TICKET = () => K.shape('gr_ticket', m => { m.box(0.9, 0.05, 1.5, 0xffffff, 0, 0, 0); m.box(0.92, 0.055, 0.35, 0xe8453c, 0, 0.002, -0.5); for (let i = 0; i < 3; i++) m.box(0.6, 0.056, 0.07, 0x6a6485, 0, 0.004, 0 + i * 0.22); });
  const JAW = () => K.shape('gr_clamp', m => { for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; m.box(0.5, 0.5, 0.75, i % 2 ? 0x1f1a3d : 0xffc21f, q * Math.cos(a) * 1.25, 0.3, Math.sin(a) * 1.25, 0, -a * q, 0); } m.box(0.5, 0.35, 0.3, 0xe8453c, 0, 0.35, -1.3); });
  const PLUNGER = () => K.shape('gr_plunger', m => { m.add(GEO.CYL, 0xc08a4a, 0, 0, 0.75, Math.PI / 2, 0, 0, 0.11, 1.5, 0.11); m.add(GEO.SPHERE, 0xc8362a, 0, 0, -0.1, 0, 0, 0, 0.85, 0.85, 0.65); m.add(GEO.CYL, 0x9a2018, 0, 0, -0.32, Math.PI / 2, 0, 0, 0.95, 0.1, 0.95); });
  const ROLL = () => K.shape('gr_roll', m => { m.add(GEO.CYL, 0xffffff, 0, 0.55, 0, 0, 0, Math.PI / 2, 1.1, 14, 1.1); for (let i = -6; i <= 6; i++) m.box(0.06, 1.13, 1.13, 0xdfe6f2, i * 1.05, 0.55, 0); });
  const CAN = c => K.shape('gr_can' + c, m => { m.add(GEO.CYL, [0xe8453c, 0x2f9e6e, 0x2b6cb0][c], 0, 0, 0, Math.PI / 2, 0, 0, 0.6, 1.0, 0.6); for (const z of [-0.5, 0.5]) m.add(GEO.CYL, 0xd7dbe2, 0, 0, z, Math.PI / 2, 0, 0, 0.52, 0.08, 0.52); m.box(0.62, 0.16, 0.5, 0xffffff, 0, 0, 0, 0, 0, 0.5); });
  const LID = () => K.shape('gr_lid', m => { m.add(GEO.CYL, 0x98a4b8, 0, 0, 0, 0, 0, 0, 1.7, 0.12, 1.7); m.add(GEO.CYL, 0x6f7b8f, 0, 0.09, 0, 0, 0, 0, 1.2, 0.1, 1.2); m.box(0.5, 0.16, 0.1, 0x4a5366, 0, 0.2, 0); });
  const BAG = () => K.shape('gr_bag', m => { m.add(GEO.SPHERE, 0x23252c, 0, 0.6, 0, 0, 0, 0, 1.4, 1.2, 1.3); m.add(GEO.CONE, 0x23252c, 0, 1.3, 0, 0, 0, 0, 0.5, 0.6, 0.5); m.add(GEO.CYL, 0xffc21f, 0, 1.18, 0, 0, 0, 0, 0.32, 0.08, 0.32); m.add(GEO.CONE, 0xffe27a, 0.6, 0.35, -0.5, 0.6, 0, 1.2, 0.2, 0.7, 0.2); });
  const HEAD = () => K.shape('gr_head', m => { const c = 0xeeeae2; m.add(GEO.SPHERE, c, 0, 0.9, 0, 0, 0, 0, 1.5, 1.75, 1.6); m.add(GEO.CONE, 0xdcd6ca, 0, 0.85, -0.85, -1.75, 0, 0, 0.3, 0.5, 0.3); for (const q of [-1, 1]) { m.add(GEO.SPHERE, 0xd2cbbd, q * 0.32, 1.1, -0.66, 0, 0, 0, 0.3, 0.2, 0.14); m.add(GEO.SPHERE, 0xf8f5ee, q * 0.26, 0.55, -0.72, 0, 0, q * -0.4, 0.6, 0.2, 0.25); m.add(GEO.SPHERE, 0xd8d2c5, q * 0.76, 0.9, 0, 0, 0, 0, 0.16, 0.4, 0.3); } m.add(GEO.CYL, 0xc9c1b2, 0, 1.75, 0, 0, 0, 0, 1.5, 0.1, 1.5); m.add(GEO.CYL, 0xd8d2c5, 0, 2.15, 0, 0, 0, 0, 1.0, 0.8, 1.0); });
  const PIGEON = () => K.shape('gr_pigeon', m => { m.add(GEO.SPHERE, 0x8d95a8, 0, 0.55, 0, 0.3, 0, 0, 0.6, 0.55, 0.95); m.add(GEO.SPHERE, 0x5e6b86, 0, 1.0, -0.38, 0, 0, 0, 0.36, 0.4, 0.38); m.add(GEO.CONE, 0xffa53d, 0, 0.97, -0.65, -1.6, 0, 0, 0.12, 0.24, 0.12); for (const q of [-1, 1]) { m.add(GEO.SPHERE, 0xff7a1a, q * 0.13, 1.05, -0.5, 0, 0, 0, 0.08, 0.08, 0.08); m.add(GEO.SPHERE, 0x6f7890, q * 0.32, 0.6, 0.1, 0.3, 0, q * 0.3, 0.16, 0.4, 0.8); m.box(0.05, 0.3, 0.05, 0xff8fa8, q * 0.12, 0.15, 0); } m.box(0.3, 0.05, 0.55, 0x4c566e, 0, 0.5, 0.65); });
  const DUCKLING = () => K.shape('gr_duckling', m => { m.add(GEO.SPHERE, 0xffdc55, 0, 0.45, 0.05, 0, 0, 0, 0.8, 0.7, 1.0); m.add(GEO.SPHERE, 0xffdc55, 0, 1.0, -0.3, 0, 0, 0, 0.6, 0.6, 0.6); m.add(GEO.CONE, 0xff8a1a, 0, 0.95, -0.68, -1.57, 0, 0, 0.28, 0.35, 0.16); for (const q of [-1, 1]) { m.add(GEO.SPHERE, 0x1f1a3d, q * 0.16, 1.1, -0.54, 0, 0, 0, 0.1, 0.12, 0.08); m.box(0.2, 0.05, 0.3, 0xff8a1a, q * 0.2, 0.05, -0.1); } });
  const JET = () => K.shape('gr_jet', m => { m.add(GEO.CYL, 0x8fdcff, 0, 1.1, -8, Math.PI / 2, 0, 0, 0.9, 16, 0.9); m.add(GEO.CYL, 0xffffff, 0, 1.1, -8, Math.PI / 2, 0, 0, 0.45, 16.2, 0.45); for (let i = 0; i < 9; i++) m.add(GEO.SPHERE, i % 2 ? 0xdff6ff : 0x6fcdf7, Math.sin(i * 2.4) * 0.5, 1.1 + Math.cos(i * 2.4) * 0.4, -1.5 - i * 1.7, 0, 0, 0, 0.6, 0.5, 0.7); });
  function raccoon(s) {
    const o = K.shape('gr_raccoon', m => { const c = 0x7d828e, d = 0x33363f, l = 0xd9dce3; m.add(GEO.SPHERE, c, 0, 0.5, 0.1, 0, 0, 0, 0.62, 0.6, 0.95); m.add(GEO.SPHERE, c, 0, 0.92, -0.42, 0, 0, 0, 0.6, 0.52, 0.52); m.add(GEO.SPHERE, d, 0, 0.94, -0.56, 0, 0, 0, 0.56, 0.2, 0.32); m.add(GEO.SPHERE, l, 0, 0.8, -0.66, 0, 0, 0, 0.26, 0.2, 0.3); m.add(GEO.SPHERE, 0x17181c, 0, 0.84, -0.82, 0, 0, 0, 0.1, 0.08, 0.08); for (const q of [-1, 1]) { m.add(GEO.CONE, d, q * 0.2, 1.2, -0.4, 0, 0, 0, 0.18, 0.24, 0.12); m.add(GEO.SPHERE, 0xffffff, q * 0.13, 0.96, -0.71, 0, 0, 0, 0.09, 0.1, 0.05); for (const z of [-0.2, 0.4]) m.add(GEO.CYL, d, q * 0.2, 0.15, z, 0, 0, 0, 0.13, 0.32, 0.13); } for (let i = 0; i < 6; i++) m.add(GEO.SPHERE, i % 2 ? d : l, 0, 0.62 + i * 0.09, 0.58 + i * 0.13, 0.5, 0, 0, 0.34 - i * 0.025, 0.3 - i * 0.02, 0.24); });
    o.scale.setScalar(s || 1); return o;
  }

  const SPOTM = new THREE.MeshBasicMaterial({ color: 0xffd23a, side: THREE.DoubleSide, fog: false });
  const BOSS = {
    // ---------------------------------------------------------------- Major Meter
    meter: { r: 0.9, h: 3.7, count: () => cnt('smash_meter'),
      make() {
        const navy = 0x24407a, gold = 0xffc21f, steel = 0x8b93a5;
        const body = K.shape('gr_meter', m => {
          m.add(new THREE.CylinderGeometry(0.42, 0.62, 1.35, 14).toNonIndexed(), navy, 0, 1.45, 0); m.add(GEO.CYL, 0x1f1a3d, 0, 1.0, 0, 0, 0, 0, 1.16, 0.14, 1.16); m.box(0.28, 0.2, 0.1, gold, 0, 1.0, -0.58);
          for (let i = 0; i < 3; i++) for (const q of [-1, 1]) m.add(GEO.SPHERE, gold, q * 0.2, 1.25 + i * 0.27, -0.52 + i * 0.05, 0, 0, 0, 0.11, 0.11, 0.08); for (const q of [-1, 1]) { m.box(0.4, 0.1, 0.44, gold, q * 0.52, 2.12, 0, 0, 0, q * -0.25); m.box(0.24, 0.16, 0.04, [0xe8453c, 0x38bdf8][(q + 1) / 2], q * 0.24, 1.98, -0.45); }
          m.add(GEO.CYL, steel, 0, 2.3, 0, 0, 0, 0, 0.3, 0.4, 0.3); m.box(1.15, 0.85, 0.62, steel, 0, 2.85, 0); m.add(GEO.CYL, steel, 0, 3.25, 0, Math.PI / 2, 0, 0, 1.15, 0.62, 1.15); m.box(0.5, 0.09, 0.05, 0x1f1a3d, 0, 2.56, -0.33);
          face(m, 3.05, -0.34, 0.8, { mouth: false, tache: 0x5a4632 });
          m.add(GEO.CYL, navy, 0, 3.86, 0.02, -0.1, 0, 0, 1.2, 0.3, 1.1); m.add(GEO.CYL, navy, 0, 4.05, 0.05, -0.1, 0, 0, 1.45, 0.14, 1.35); m.box(1.0, 0.06, 0.5, 0x1f1a3d, 0, 3.72, -0.6, 0.2); m.box(0.24, 0.26, 0.05, gold, 0, 3.9, -0.56);
        });
        const dial = K.shape('gr_dial', m => { m.add(GEO.CYL, gold, 0, 0, 0, Math.PI / 2, 0, 0, 0.86, 0.08, 0.86); m.add(GEO.CYL, 0xffffff, 0, 0, -0.03, Math.PI / 2, 0, 0, 0.72, 0.08, 0.72); for (let i = 0; i < 12; i++) m.box(0.03, 0.09, 0.03, 0x1f1a3d, Math.sin(i / 12 * TAU) * 0.29, Math.cos(i / 12 * TAU) * 0.29, -0.075, 0, 0, -i / 12 * TAU); }), hand = K.shape('gr_dialhand', m => { m.box(0.06, 0.3, 0.03, 0xe8453c, 0, 0.13, 0); m.add(GEO.SPHERE, 0xe8453c, 0, 0, 0, 0, 0, 0, 0.1, 0.1, 0.05); });
        dial.position.set(0, 1.62, -0.66); hand.position.set(0, 1.62, -0.76);
        return rig(4.1, { body: [body, dial, hand], hip: [0.27, 0.85], leg: () => limb('mleg', navy, 0.72, 0.3, boot(0x1f1a3d, 0.34)), sh: [0.62, 2.0], arm: () => limb('marm', navy, 0.95, 0.24, glove(0xffffff, 0.34)), u: { hand } });
      },
      move(B, dt, v, dizzy) { const n = B.t.SEQ[B.ph].length, c = B.open > 0 ? 1 : (B.i + (B.act ? Math.min(1, B.act.t / B.act.T) : 0)) / n; B.obj.userData.hand.rotation.z = dizzy ? G.rt.t * 9 : -Math.min(1, c) * TAU * 0.98; },
      acts: {
        coins: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = COIN(); o.rotation.y = a; o.rotation.order = 'YXZ'; fly(q, o, 0.85, 0, null, j * 0.13); }, sound() { [0, 80, 160, 240].forEach((ms, i) => setTimeout(() => { if (alive) synth().chirp(1500 + i * 200, 1700 + i * 200, 0.08, 'sine', 0.05); }, ms)); } }),
        clamp(B) { const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r: 1.9 }), o = JAW(); thing(o, 99); const e = B.things[B.things.length - 1]; o.visible = false; return { T: 0.95 * quick(), upd(c) { if (c < 0.6) { const l = lead(); follow(q, l.x, l.z); } o.visible = c > 0.3; o.position.set(q.x, gy(q.x, q.z), q.z); o.scale.setScalar(1.9 - 0.7 * c); }, fire() { land({ hue: 'hit', mul: 0.7, push: 0, root: 1.5 }); o.scale.setScalar(0.8); e.t = 0; e.secs = 0.8; sfx('thump'); synth().chirp(240, 120, 0.12, 'square', 0.05); pop(q.x, gy(q.x, q.z) + 1.8, q.z, 'CLAMP!', '#ffc21f', 1); } }; },
        tickets: B => fan(B, 3 + B.ph, 0.4, 20, 1.7, { shoot(q) { for (let j = 0; j < 3; j++) { const o = TICKET(); o.rotation.y = q.yaw; fly(q, o, 0.5, 1.1, ['z', 9], j * 0.09); } synth().noise(0.2, 0.06, 1800, 0.5); } }),
        time: B => closing(B, 'TIME IS UP!', i => COIN()),
      } },

    // ---------------------------------------------------------------- the Loo Tenant
    loo: { r: 1, h: 3.4, count: () => cnt('smash_potty'),
      make() {
        const blue = 0x2f8fd8, box = K.shape('gr_loo', m => { m.box(1.7, 2.6, 0.12, blue, 0, 1.95, 0.78); for (const q of [-1, 1]) m.box(0.12, 2.6, 1.6, blue, q * 0.82, 1.95, 0); m.box(1.7, 0.14, 1.66, 0x24648f, 0, 0.7, 0); m.box(1.9, 0.24, 1.9, 0xffffff, 0, 3.32, 0); m.box(1.5, 0.2, 1.5, 0xe6edf6, 0, 3.52, 0); m.add(GEO.CYL, 0x9aa3b2, 0.6, 3.85, 0.5, 0, 0, 0, 0.16, 0.6, 0.16); m.box(1.5, 2.4, 0.04, 0x173a5c, 0, 1.95, 0.66); });
        const man = K.shape('gr_looman', m => { m.add(GEO.SPHERE, 0xf0c49a, 0, 0, 0, 0, 0, 0, 0.8, 0.9, 0.78); face(m, 0.1, -0.36, 0.72, { tache: 0x6b4423, brow: 0x6b4423 }); m.add(GEO.CYL, 0xffffff, 0, 0.48, 0, 0, 0, 0, 0.7, 0.5, 0.7); m.add(GEO.SPHERE, 0xffffff, 0, 0.75, 0, 0, 0, 0, 0.82, 0.34, 0.82); m.add(new THREE.CylinderGeometry(0.3, 0.5, 0.8, 10).toNonIndexed(), 0xff8fb8, 0, -0.75, 0.05); m.box(0.5, 0.36, 0.05, 0xe8453c, 0.35, -0.6, -0.5, -0.4, 0.3, 0.1); });
        man.position.set(0, 2.25, -0.05);
        const door = new THREE.Group(), leaf = K.shape('gr_loodoor', m => { m.box(1.56, 2.5, 0.1, 0x5bb4ee, 0.78, 0, 0); m.box(1.2, 0.5, 0.12, 0x9fd6f7, 0.78, -0.7, 0); m.box(0.12, 0.34, 0.16, 0xe8453c, 1.4, 0, -0.03); for (let i = 0; i < 3; i++) m.box(0.8, 0.06, 0.12, 0x24648f, 0.78, 0.95 - i * 0.14, -0.02); m.add(GEO.SPHERE, 0xffc21f, 0.78, 0.35, -0.04, 0, 0, 0, 0.44, 0.44, 0.08); }); door.add(leaf); door.position.set(-0.78, 1.95, -0.82);
        return rig(3.6, { body: [box, man, door], hip: [0.42, 0.72], leg: () => limb('looleg', 0xf0c49a, 0.55, 0.24, boot(0x38a5e8, 0.36)), sh: [0.95, 2.2], arm: q => limb('looarm' + (q > 0 ? 'p' : ''), 0xff8fb8, 0.9, 0.22, (m, y) => { glove(0xf0c49a, 0.32)(m, y); if (q > 0) { m.add(GEO.CYL, 0xc08a4a, 0, y, -0.5, Math.PI / 2, 0, 0, 0.09, 1.3, 0.09); m.add(GEO.SPHERE, 0xc8362a, 0, y, -1.15, 0, 0, 0, 0.6, 0.6, 0.5); } }), u: { door, man } });
      },
      move(B, dt, v, dizzy) { const u = B.obj.userData, out = B.win ? 1 : B.open > 0 ? 0.55 : 0, e = Math.min(1, dt * (B.open > 0 ? 18 : 7)); u.door.rotation.y += ((B.win ? 2.1 : B.open > 0 ? 0.5 : 0) - u.door.rotation.y) * e; u.man.position.z += (-0.05 - out * 1.05 - u.man.position.z) * e; u.man.rotation.x = out * 0.25; u.man.rotation.z = dizzy ? Math.sin(G.rt.t * 8) * 0.4 : B.win ? Math.sin(G.rt.t * 11) * 0.12 : 0; },
      end(B) { window_(B, 4.2, 'He leans out: slam the door on him!', 'SLAM THE DOOR!', { hit() { B.sq = 1; sfx('boom'); W.shake(0.2); pop(B.x, gy(B.x, B.z) + 4, B.z, 'SLAM!', '#ffc21f', 1.9); k.openUp(); }, upd(dt) { if (dist(B, P()) > 3.4) k.go(dt, 3); }, miss() { pop(B.x, gy(B.x, B.z) + 4, B.z, 'AND STAY OUT!', '#ffffff', 1.1); } }); k.say('lean', 3); },
      acts: {
        plungers: B => fan(B, 3 + B.ph, 0.38, 20, 1.7, { land: { push: 2 }, hit() { M.slow(2.5); pop(P().x, P().y + 2.6, P().z, 'STUCK TO YOU!', '#c8362a', 1.1); }, shoot(q) { const o = PLUNGER(); o.rotation.y = q.yaw; fly(q, o, 0.45, 1.1); sfx('whoosh'); } }),
        paper(B) { const p = P(), y = toYou(B, p), q = lane(B.x, B.z, y, 24, 14, 'jump'), o = ROLL(); o.visible = false; thing(o, 99); const e = B.things[B.things.length - 1], d0 = () => clamp((B.x - P().x) * Math.sin(q.yaw) + (B.z - P().z) * Math.cos(q.yaw), 4, 22);
          return { T: 1.35 * quick(), upd(c) { if (c < 0.35) { q.x = B.x; q.z = B.z; q.yaw = toYou(B, P()); M.lay(q); } o.visible = c > 0.35; const s = clamp((c - 0.35) / 0.65, 0, 1) * d0(), a = along(q, s); o.position.set(a.x, gy(a.x, a.z), a.z); o.rotation.y = q.yaw; }, fire() { land({ hue: 'jump', push: 6 }); const s0 = d0(); e.t = 0; e.secs = 0.6; e.tick = (b, c) => { const a = along(q, s0 + c * 12); b.o.position.set(a.x, gy(a.x, a.z), a.z); b.o.scale.setScalar(c > 0.7 ? Math.max(0.05, (1 - c) * 3.3) : 1); }; W.burst(P().x, P().y + 0.4, P().z, '🧻', 4, { spread: 6, up: 3 }); synth().noise(0.3, 0.08, 500, 0.5); } }; },
        flood(B) { const n = 2 + B.ph; return { T: 0.9 + n * 0.75, hold: 1, n: 0, upd(c, dt) { const at = 0.55 + this.n * 0.75; if (this.t > at && this.n < n) { this.n++; M.wave(B, { mul: 0.8, v: 9.5, R: 17 }, B.x, B.z); B.sq = 1; W.burst(B.x, gy(B.x, B.z) + 0.6, B.z, '💦', 8, { spread: 5, up: 4 }); synth().noise(0.5, 0.1, 500, 0.4); } }, fire() {} }; },
        jump: B => leap(B, 3, 15, '🧻'),
      } },

    // ---------------------------------------------------------------- Sir Watts-a-Lot
    watts: { r: 1, h: 4, arena: true, tries: 0, winded: 'OUT OF LIGHTNING!', count: () => cnt('smash_lamp'), when: () => { const h = G.save.clock; return h >= 20 || h < 5; },
      make() {
        const iron = 0x3a4256, dark = 0x262c3c, gold = 0xffc21f;
        const body = K.shape('gr_watts', m => {
          m.add(new THREE.CylinderGeometry(0.75, 0.48, 1.35, 8).toNonIndexed(), iron, 0, 2.05, 0); m.box(0.9, 0.9, 0.12, 0x56617c, 0, 2.15, -0.62, -0.12); m.add(GEO.SPHERE, gold, 0, 2.2, -0.72, 0, 0, 0, 0.36, 0.36, 0.1); m.add(GEO.CYL, dark, 0, 1.4, 0, 0, 0, 0, 1.02, 0.2, 1.02); for (let i = 0; i < 6; i++) m.box(0.34, 0.5, 0.08, i % 2 ? iron : 0x56617c, Math.sin(i / 6 * TAU) * 0.48, 1.12, Math.cos(i / 6 * TAU) * 0.48, 0, i / 6 * TAU, 0);
          for (const q of [-1, 1]) { m.add(GEO.SPHERE, 0x56617c, q * 0.88, 2.65, 0, 0, 0, 0, 0.75, 0.6, 0.75); m.add(GEO.CONE, gold, q * 0.95, 3.0, 0, 0, 0, q * -0.4, 0.14, 0.4, 0.14); }
          m.add(GEO.CYL, dark, 0, 2.85, 0, 0, 0, 0, 0.4, 0.3, 0.4); m.add(GEO.CYL, dark, 0, 3.05, 0, 0, 0, 0, 1.0, 0.12, 1.0); for (let i = 0; i < 6; i++) m.box(0.07, 0.9, 0.07, dark, Math.sin(i / 6 * TAU) * 0.46, 3.5, Math.cos(i / 6 * TAU) * 0.46); m.add(GEO.CYL, dark, 0, 3.98, 0, 0, 0, 0, 1.12, 0.12, 1.12); m.add(GEO.CONE, dark, 0, 4.25, 0, 0, 0, 0, 1.05, 0.5, 1.05); m.add(GEO.SPHERE, gold, 0, 4.55, 0, 0, 0, 0, 0.2, 0.2, 0.2); m.add(GEO.CONE, 0xe8453c, 0, 4.8, 0.25, 0.7, 0, 0, 0.22, 0.8, 0.22);
        }), eyes = K.shape('gr_wattsface', m => face(m, 3.58, -0.52, 0.85));
        const bulb = new THREE.Mesh(BALL, GLOW); bulb.scale.set(0.4, 0.44, 0.4); bulb.position.y = 3.5; const glass = new THREE.Mesh(PANES, PANE); glass.position.y = 3.52; glass.rotation.y = Math.PI / 6;
        return rig(4.8, { body: [body, eyes, bulb, glass], hip: [0.3, 1.05], leg: () => limb('wleg', iron, 0.9, 0.3, boot(dark, 0.4)), sh: [0.95, 2.55], arm: q => limb('warm' + (q > 0 ? 'l' : ''), iron, 1.05, 0.26, (m, y) => { glove(dark, 0.38)(m, y); if (q > 0) { m.add(GEO.CYL, 0x56617c, 0, y, -1.3, Math.PI / 2, 0, 0, 0.14, 3.4, 0.14); m.add(GEO.CONE, gold, 0, y, -3.2, -Math.PI / 2, 0, 0, 0.24, 0.7, 0.24); m.add(GEO.CYL, gold, 0, y, -0.35, Math.PI / 2, 0, 0, 0.6, 0.1, 0.6); } }), u: { bulb } });
      },
      begin(B) { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; let r = 7.5, x, z; for (; r > 3; r -= 0.8) { x = B.c.x + Math.cos(a) * r; z = B.c.z + Math.sin(a) * r; if (W.clearAt(x, z, 0.5)) break; } const o = new THREE.Group(); o.add(K.shape('gr_post', m => { m.add(GEO.CYL, 0x3a4256, 0, 1.9, 0, 0, 0, 0, 0.26, 3.8, 0.26); m.add(GEO.CYL, 0x262c3c, 0, 0.2, 0, 0, 0, 0, 0.9, 0.4, 0.9); m.add(GEO.CYL, 0xffc21f, 0, 0.75, 0, 0, 0, 0, 0.36, 0.1, 0.36); m.add(GEO.CONE, 0x262c3c, 0, 4.55, 0, 0, 0, 0, 0.9, 0.4, 0.9); m.add(GEO.CYL, 0x262c3c, 0, 3.85, 0, 0, 0, 0, 0.7, 0.1, 0.7); })); const b = new THREE.Mesh(BALL, GLOW); b.scale.setScalar(0.32); b.position.y = 4.12; o.add(b); o.position.set(x, gy(x, z), z); W.scene.add(o); B.pads.push({ o, x, z, bulb: b }); }
        const g = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 36).rotateX(-Math.PI / 2), SPOTM), fill = new THREE.Mesh(new THREE.CircleGeometry(0.5, 30).rotateX(-Math.PI / 2), SPOTM), tag = W.label('⬇ STAND HERE', { bg: '#ffc21f', fg: '#1f1a3d', size: 44, height: 0.62, border: '#1f1a3d', depthTest: false, sign: true }); ring.position.y = fill.position.y = 0.09; tag.position.y = 2.9; g.add(ring, fill, tag); g.visible = false; W.scene.add(g); B.spot = g;
        const s = new THREE.Shape(); [[0, 0.55], [0.5, 0], [0.5, -0.38], [0, 0.17], [-0.5, -0.38], [-0.5, 0]].forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); const geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); B.way = new THREE.Group(); for (let i = 0; i < 5; i++) B.way.add(new THREE.Mesh(geo, SPOTM)); B.way.visible = false; W.scene.add(B.way); },   /* B.way: golden arrows on the ground from your feet to the ring */
      leave(B) { if (B.spot) { B.spot.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); W.scene.remove(B.spot, B.way); B.way.children[0].geometry.dispose(); B.spot = B.way = null; } },
      end() {},   // tries 0: after his whole routine he is out of lightning for a moment; a short circuit gives you longer
      move(B, dt, v, dizzy) { if (B.spot && !(B.act && B.act.id === 'bolt')) B.spot.visible = B.way.visible = false; const b = B.obj.userData.bulb, s = dizzy ? (Math.sin(G.rt.t * 40) > 0 ? 0.42 : 0.2) : B.act && B.act.id === 'bolt' ? 0.4 + 0.12 * Math.sin(G.rt.t * 50) : 0.4; b.scale.set(s, s * 1.1, s); if (B.act) for (const q of B.pads) q.bulb.scale.setScalar(0.32); if (B.pads.length) { const i = B.near = B.pads.reduce((a, q, j) => (dist(q, P()) < dist(B.pads[a], P()) ? j : a), 0); B.pads[i].bulb.scale.setScalar(0.32 + 0.08 * Math.sin(G.rt.t * 8)); } },
      acts: {
        cone(B) { const q = tele({ shape: 'cone', hue: 'hit', x: B.x, z: B.z, yaw: B.obj.rotation.y, r: 13, arc: 46 + B.ph * 6 }); return { T: 1.7 * quick(), upd(c, dt) { if (c < 0.75) { const w = toYou(B, P()), d = Math.atan2(Math.sin(w - q.yaw), Math.cos(w - q.yaw)); q.yaw += clamp(d, -dt * 1.5, dt * 1.5); q.x = B.x; q.z = B.z; M.lay(q); B.obj.rotation.y = q.yaw; } }, fire() { land({ hue: 'hit', push: 6 }); synth().chirp(1800, 300, 0.3, 'sawtooth', 0.04); for (let i = 1; i < 6; i++) { const a = along(q, i * 2.2); W.burst(a.x, gy(a.x, a.z) + 0.8, a.z, '✨', 2, { spread: i, up: 2 }); } } }; },
        bolt(B) {
          const q = lane(B.x, B.z, toYou(B, P()), 24, 1.7), cost = o => { const l = dist(o, B) || 1, v = W.project(o.x + (o.x - B.x) / l * 1.5, gy(o.x, o.z) + 0.5, o.z + (o.z - B.z) / l * 1.5); return dist(o, P()) + (v.behind || v.x < 0 || v.x > v.w || v.y > v.h * 0.85 ? 10 : 0); }, lamp = B.pads.filter(o => dist(o, B) > 1.2).map(o => [cost(o), o]).sort((a, b) => a[0] - b[0]).map(e => e[1])[0] || null, at = { x: 1e9, z: 1e9 };   // the lamp next to you, rather one you can see: behind it a golden ring says where to stand
          return { T: 2.3 * quick(), upd(c) { if (lamp && B.spot) { const l = dist(lamp, B) || 1; at.x = lamp.x + (lamp.x - B.x) / l * 1.5; at.z = lamp.z + (lamp.z - B.z) / l * 1.5; B.spot.visible = true; B.spot.position.set(at.x, gy(at.x, at.z), at.z); const s = 1 + Math.sin(G.rt.t * 9) * 0.1; B.spot.children[0].scale.set(s, 1, s); const p = P(), dd = dist(at, p), gap = Math.max(0.9, (dd - 1.2) / 5), yaw = Math.atan2(p.x - at.x, p.z - at.z); B.way.visible = dd > 1.9; B.way.children.forEach((m, i) => { const u = 1 + (i + G.rt.t * 2.2 % 1) * gap, x = p.x + (at.x - p.x) * u / dd, z = p.z + (at.z - p.z) * u / dd; m.visible = u < dd - 0.9; m.position.set(x, gy(x, z) + 0.12, z); m.rotation.y = yaw; }); lamp.bulb.scale.setScalar(0.5 + 0.12 * Math.sin(G.rt.t * 14)); } if (c < 0.7) { q.x = B.x; q.z = B.z; q.yaw = toYou(B, P()); M.lay(q); B.obj.rotation.y = q.yaw; } },
            fire() {
              const p = P(), fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), d = o => (o.x - B.x) * fx + (o.z - B.z) * fz, mine = d(p), safe = dist(p, at) < 1.9, post = safe ? lamp : B.pads.find(o => { const s = d(o); return s > 0.8 && s < mine + 0.4 && Math.abs((o.x - B.x) * -fz + (o.z - B.z) * fx) < 1.5; }), end = post || along(q, 24);
              zap(B.x, gy(B.x, B.z) + 3, B.z, end.x, gy(end.x, end.z) + (post ? 3.4 : 1), end.z, 0.45); synth().noise(0.3, 0.1, 2600, 0.6); sfx('boom'); W.shakeAt(end.x, end.z, 0.35, 24);
              if (!post || !(safe || G.moves.inside(q, p.x, p.z, 1.2))) { land({ hue: 'hit', mul: 1.1, push: 8 }); return; }
              pop(end.x, gy(end.x, end.z) + 5, end.z, 'SHORT CIRCUIT!', '#38bdf8', 1.8); W.burst(end.x, gy(end.x, end.z) + 4, end.z, '⚡', 10, { spread: 4, up: 4 }); zap(end.x, gy(end.x, end.z) + 3.4, end.z, B.x, gy(B.x, B.z) + 3, B.z, 0.7); M.dodged('gap', B, B.w0); B.caught = Math.min(B.caught, 2); k.openUp();
            } }; },
        sparks: B => rain(B, 5 + B.ph * 2, 2.1, { hiss: '⚡', after(q) { zap(q.x, gy(q.x, q.z) + 9, q.z, q.x, gy(q.x, q.z), q.z, 0.3); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '⚡', 3, { spread: 3, up: 3 }); }, land: { push: 4 } }),
        stomp: B => leap(B, 3, 15, '⚡'),
      } },

    // ---------------------------------------------------------------- Quackzilla
    duck: { r: 2.1, h: 4.4, count: () => cnt('smash_duckbig'),
      make() {
        const d = W.decorMesh('duckbig'); fitted(d, 4.4);
        const crest = K.shape('gr_duckcrest', m => { for (const q of [-1, 1]) m.box(0.75, 0.17, 0.2, 0x7a3f10, q * 0.42, 0, 0, 0, 0, q * 0.42); m.add(GEO.CONE, 0xff8a1a, 0, 1.0, 0.75, 0.2, 0, 0, 0.3, 0.8, 0.3); for (const q of [-1, 1]) m.add(GEO.CONE, 0xffb31a, q * 0.28, 0.9, 0.75, 0.2, 0, q * -0.5, 0.24, 0.6, 0.24); });
        const jaw = K.shape('gr_duckjaw', m => { m.add(GEO.SPHERE, 0xe87410, 0, 0, -0.35, 0, 0, 0, 0.95, 0.2, 1.1); m.add(GEO.SPHERE, 0xff6f7d, 0, 0.07, -0.3, 0, 0, 0, 0.6, 0.12, 0.75); });
        W.onPiece('s_gr_duckbody', g => { for (const c of d.children) c.visible = false; const o = new THREE.Mesh(g, crest.material); o.castShadow = !LOW; d.add(o); });   // her own hide (tools/models_boss3.py) in the park duck's measures
        const u = { crest, jaw, duck: d }, hinge = new THREE.Group(), turn = new THREE.Group(); duckFace(u); hinge.position.copy(jaw.position); jaw.position.set(0, 0, 0); hinge.rotation.y = jaw.rotation.y = Math.PI; turn.add(jaw); hinge.add(turn); u.jaw = turn;   // turned round twice, so that the beak opens downwards
        return rig(4.6, { body: [d, crest, hinge], arm: null, u });
      },
      move(B, dt, v, dizzy) {
        const u = B.obj.userData, t = G.rt.t, yawn = !!B.win, e = Math.min(1, dt * 5); if (!u.at) duckFace(u);
        u.g.rotation.x += ((yawn ? -0.42 : dizzy ? -0.25 : 0) - u.g.rotation.x) * e; u.g.position.y = (v ? Math.abs(Math.sin(t * 6)) * 0.3 : 0) + (yawn ? 0.15 : 0); u.g.rotation.z = dizzy ? Math.sin(t * 6) * 0.14 : v ? Math.sin(t * 6) * 0.1 : Math.sin(t * 1.6) * 0.03; u.jaw.rotation.x += ((yawn ? 0.75 + Math.sin(t * 2.5) * 0.12 : B.act ? 0.25 : 0.04) - u.jaw.rotation.x) * e;
      },
      end(B) {
        const beak = () => { const a = B.obj.rotation.y; return { x: B.x - Math.sin(a) * 2.7, z: B.z - Math.cos(a) * 2.7 }; }; let up = false;
        window_(B, 6, 'She yawns: jump on her beak!', 'JUMP ON HER BEAK!', { still: true, hit() { const b = beak(); pop(b.x, gy(b.x, b.z) + 3, b.z, 'JUMP ON IT!', '#ffffff', 1); }, miss() { pop(B.x, gy(B.x, B.z) + 5, B.z, 'EXCUSE ME!', '#ffffff', 1.1); },
          upd() { const p = P(), b = beak(), h = p.y - gy(p.x, p.z), d = dist(b, p); if (h > 0.5) up = true; if (Math.random() < 0.15) W.burst(b.x, gy(b.x, b.z) + 1.6, b.z, '💤', 1, { spread: 0.6, up: 1.6, size: 0.6 }); if (d < 2 && up && W.player.vy <= 0 && h < 2.4) { W.player.vy = 10; W.player.grounded = false; W.player.jumps = 1; pop(b.x, gy(b.x, b.z) + 3.4, b.z, 'BONK!', '#ffc21f', 1.9); sfx('boom'); G.sfx.bonk(); W.shake(0.25); B.sq = 1; k.openUp(); } else if (h < 0.1) up = false; } }); k.say('yawn', 3); synth().chirp(500, 180, 0.9, 'sine', 0.06);
      },
      acts: {
        flop: B => leap(B, 4.2, 17, '🪶'),
        bubbles: B => rain(B, 5 + B.ph, 2.1, { hiss: '🫧', T: 1.4, make() { const o = new THREE.Mesh(BALL, BUB); o.scale.setScalar(1); return o; }, stay: 0.5, land: { mul: 0.6, push: 0 }, hit() { floatUp(2); }, after(q) { W.burst(q.x, gy(q.x, q.z) + 0.8, q.z, '🫧', 5, { spread: 3, up: 3 }); } }),
        ducklings: B => fan(B, 2 + B.ph, 0.5, 18, 2, { T: 1.4, shoot(q) { for (let j = 0; j < 4; j++) { const o = DUCKLING(); o.rotation.y = q.yaw; fly(q, o, 0.6, 0, null, j * 0.1); } const e = along(q, q.len); setTimeout(() => { if (alive) { W.burst(e.x, gy(e.x, e.z) + 0.8, e.z, '🪶', 10, { spread: 5, up: 5 }); pop(e.x, gy(e.x, e.z) + 2, e.z, 'POOF!', '#ffd23f', 1); } }, 900); [0, 110, 220].forEach(ms => setTimeout(() => { if (alive) synth().chirp(1200, 1700, 0.08, 'triangle', 0.05); }, ms)); } }),
      } },

    // ---------------------------------------------------------------- Baron von Bin
    bin: { r: 0.9, h: 2.9, count: () => cnt('smash_bin') + cnt('smash_bags'),
      make() {
        const r = raccoon(1), body = K.shape('gr_baron', m => {
          const c = 0x7d828e, d = 0x33363f, l = 0xd9dce3; m.add(GEO.SPHERE, c, 0, 1.3, 0, 0, 0, 0, 1.25, 1.5, 1.1); m.add(GEO.SPHERE, l, 0, 1.25, -0.3, 0, 0, 0, 0.85, 1.15, 0.7); m.add(GEO.SPHERE, 0x8a1f4a, 0, 1.45, -0.18, 0, 0, 0, 1.1, 0.8, 0.98); for (let i = 0; i < 3; i++) m.add(GEO.SPHERE, 0xffc21f, 0, 1.2 + i * 0.22, -0.66 + i * 0.03, 0, 0, 0, 0.09, 0.09, 0.07);
          m.add(GEO.SPHERE, c, 0, 2.35, -0.05, 0, 0, 0, 1.2, 1.0, 1.0); m.add(GEO.SPHERE, d, 0, 2.42, -0.3, 0, 0, 0, 1.12, 0.42, 0.62); m.add(GEO.SPHERE, l, 0, 2.15, -0.48, 0, 0, 0, 0.55, 0.4, 0.6); m.add(GEO.SPHERE, 0x17181c, 0, 2.23, -0.8, 0, 0, 0, 0.18, 0.14, 0.14); face(m, 2.45, -0.56, 0.72, { mouth: false, brow: l });
          for (const q of [-1, 1]) { m.add(GEO.CONE, d, q * 0.45, 2.88, 0, 0, 0, q * -0.3, 0.32, 0.42, 0.2); m.box(0.5, 0.03, 0.03, 0xffffff, q * 0.45, 2.1, -0.66, 0, q * 0.3, q * 0.12); }
          m.add(GEO.CYL, 0x1f1a3d, 0.12, 2.86, -0.02, 0, 0, -0.14, 0.95, 0.06, 0.95); m.add(GEO.CYL, 0x1f1a3d, 0.17, 3.15, -0.02, 0, 0, -0.14, 0.6, 0.6, 0.6); m.add(GEO.CYL, 0x8a1f4a, 0.135, 2.95, -0.02, 0, 0, -0.14, 0.62, 0.12, 0.62);
          m.add(new THREE.CylinderGeometry(0.42, 1.0, 1.9, 12, 1, true, -1.75, 3.5).toNonIndexed(), 0x6b1238, 0, 1.15, 0.12); m.add(new THREE.CylinderGeometry(0.62, 0.45, 0.4, 12, 1, true, -1.9, 3.8).toNonIndexed(), 0xa32a5c, 0, 2.05, 0.1);
          for (let i = 0; i < 7; i++) m.add(GEO.SPHERE, i % 2 ? d : l, 0.5 + i * 0.1, 0.6 + i * 0.13, 0.95 + i * 0.08, 0, 0, 0, 0.45, 0.32, 0.45);
        }); void r;
        return rig(3.3, { body: [body], hip: [0.3, 0.6], leg: () => limb('bleg', 0x33363f, 0.42, 0.26, boot(0x1f1a3d, 0.3)), sh: [0.62, 1.75], arm: q => limb('barm' + (q < 0 ? 'l' : ''), 0x7d828e, 0.8, 0.22, (m, y) => { glove(0xffffff, 0.3)(m, y); if (q < 0) { m.add(GEO.CYL, 0x98a4b8, 0, y, -0.2, Math.PI / 2, 0, 0, 1.4, 0.1, 1.4); m.add(GEO.CYL, 0x6f7b8f, 0, y, -0.27, Math.PI / 2, 0, 0, 0.9, 0.1, 0.9); m.box(0.4, 0.12, 0.12, 0x4a5366, 0, y, -0.36); } }) });
      },
      opened(B) { unhide(B); }, shut(B) { unhide(B); }, leave(B) { unhide(B); },
      end(B) {
        const p = P(), a0 = rnd(0, TAU), n = 5; B.hid = true; B.obj.visible = false; W.burst(B.x, gy(B.x, B.z) + 1, B.z, '💨', 10, { spread: 3, up: 3 }); B.bins = []; k.say('hide', 3);
        for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; let r = 6, x, z; for (; r > 2.5; r -= 0.7) { x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; if (W.clearAt(x, z, 0.6) && !F.walled({ x, z })) break; } const o = W.streetMesh('bin') || new THREE.Group(); fitted(o, 1.75); o.position.set(x, gy(x, z), z); W.scene.add(o); const e = { o, x, z, r: 0.9, me: false }; e.hit = () => kick(B, e); B.bins.push(e); B.tg.push(e); }
        const me = pick(B.bins); me.me = true; let gt = 0.5; B.x = me.x; B.z = me.z;
        window_(B, 10, 'Kick the bin that giggles!', 'WHERE IS HE?', { still: true, miss() { unhide(B); pop(B.x, gy(B.x, B.z) + 3.4, B.z, 'TOO SLOW!', '#ffffff', 1.2); },
          upd(dt) { gt -= dt; for (const e of B.bins) { const s = e.me ? Math.max(0, Math.sin(G.rt.t * 26)) * (gt > 0.45 ? 1 : 0.15) : 0.05; e.o.rotation.z = Math.sin(G.rt.t * 26) * 0.12 * s; e.o.scale.y = e.o.scale.x * (1 + s * 0.08); } if (gt <= 0) { gt = 1.1; pop(me.x, gy(me.x, me.z) + 2.5, me.z, pick(['hihi!', 'hee hee!', 'tee hee!']), '#ff8fd0', 0.9); for (const i of [0, 1, 2]) setTimeout(() => { if (alive) synth().chirp(900 + i * 120, 1250 + i * 120, 0.07, 'sine', 0.05); }, i * 90); } } });
      },
      acts: {
        lids(B) {   // out, and back again
          const q0 = 2 + (B.ph > 0 ? 1 : 0), qs = []; for (let i = 0; i < q0; i++) qs.push(lane(B.x, B.z, 0, 16, 2)); let first = false; const T0 = 1.1 * quick(), T1 = T0 + 0.95;
          return { T: T1, hold: 1, upd(c, dt) { const t = this.t; if (t < T0 * 0.62) { const y = toYou(B, lead()); qs.forEach((q, i) => { q.x = B.x; q.z = B.z; q.yaw = y + (i - (q0 - 1) / 2) * 0.5; M.lay(q); }); B.obj.rotation.y = y; } for (const q of qs) q.k = t < T0 ? t / T0 : (t - T0) / 0.95; if (t >= T0 && !first) { first = true; land({ hue: 'hit', push: 5 }); qs.forEach(q => fly(q, LID(), 0.4, 1, ['y', 14])); sfx('whoosh'); synth().chirp(700, 900, 0.2, 'triangle', 0.05); if (!Y.boss || F.dying) return; } }, fire() { land({ hue: 'hit', push: 5 }); qs.forEach(q => fly(q, LID(), 0.4, 1, ['y', 14], 0, true)); synth().chirp(900, 700, 0.2, 'triangle', 0.05); } };
        },
        rubbish: B => rain(B, 5 + B.ph * 2, 2.1, { make: BAG, hit() { M.slow(1.5); }, after(q) { W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, pick(['🍌', '🐟', '🧦', '🥫']), 2, { spread: 3, up: 4 }); } }),
        raccoons: B => rows(B, 5, 2.7, { hit() { const s = G.save, n = Math.min(Math.floor(s.money), 5 + G.level()); if (n > 0) { s.money -= n; U.hud.bump('money'); U.feed('🦝', 'The raccoons ran off with ' + n + ' coins'); pop(P().x, P().y + 2.8, P().z, 'MY COINS!', '#ffc21f', 1.1); } }, make(q, i, j, a) { const o = raccoon(1); o.rotation.y = a; fly(q, o, 0.85, 0, ['z', 0.2], j * 0.13); }, sound() { synth().chirp(1900, 2500, 0.1, 'square', 0.03); } }),
      } },

    // ---------------------------------------------------------------- Vendetta
    vend: { r: 1.1, h: 3.4, count: () => cnt('smash_vend'),
      make() {
        const d = W.decorMesh('vend', 0xd8262f); const s = fitted(d, 3.1); d.position.y = 0.55; void s;
        const f = K.shape('gr_vendface', m => { m.box(1.24, 0.9, 0.06, 0x1f1a3d, 0, 0, 0.05); face(m, 0.12, 0, 0.95, { brow: 0xff5c8a }); for (const q of [-1, 1]) m.add(GEO.SPHERE, 0xff8fb8, q * 0.45, -0.22, 0, 0, 0, 0, 0.2, 0.12, 0.06); }); f.position.set(0, 2.75, -0.74);
        const bow = K.shape('gr_vendbow', m => { for (const q of [-1, 1]) m.add(GEO.SPHERE, 0xffc21f, q * 0.34, 0, 0, 0, 0, q * 0.4, 0.6, 0.36, 0.22); m.add(GEO.SPHERE, 0xe0a010, 0, 0, -0.04, 0, 0, 0, 0.26, 0.26, 0.24); }); bow.position.set(0.35, 3.72, -0.35); bow.rotation.z = -0.2;
        return rig(3.8, { body: [d, f, bow], hip: [0.42, 0.62], leg: () => limb('vleg', 0x1f1a3d, 0.45, 0.24, boot(0xffc21f, 0.34)), sh: [0.9, 2.2], arm: () => limb('varm', 0x1f1a3d, 0.95, 0.2, glove(0xffffff, 0.36)) });
      },
      move(B, dt, v, dizzy) { const u = B.obj.userData, to = dizzy ? -1.45 : B.act && B.act.id === 'tip' ? 0.22 * Math.min(1, B.act.t / B.act.T) : 0; u.g.rotation.x += (to - u.g.rotation.x) * Math.min(1, dt * (dizzy ? 16 : 6)); if (dizzy) { u.g.rotation.z = Math.sin(G.rt.t * 5) * 0.05; u.g.position.y = 0.5; } },
      acts: {
        cans: B => fan(B, 4 + B.ph, 0.3, 20, 1.3, { shoot(q, i) { for (let j = 0; j < 2; j++) { const o = CAN((i + j) % 3); o.rotation.y = q.yaw; fly(q, o, 0.42, 1, ['z', 12], j * 0.12); } synth().chirp(300 + i * 60, 160, 0.09, 'square', 0.04); } }),
        rows: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = CAN((i + j) % 3); o.scale.setScalar(1.6); o.rotation.y = a + Math.PI / 2; fly(q, o, 0.85, 0.5, null, j * 0.13); }, sound() { synth().noise(0.5, 0.08, 1200, 0.4); } }),
        lemonade: B => rain(B, 4 + B.ph * 2, 2.1, { make: () => CAN(1), hit() { M.slow(2); }, after(q) { M.puddle(q.x, q.z, 1.7, 5); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '🍋', 3, { spread: 3, up: 3 }); sfx('splash'); } }),
        tip(B) { const q = lane(B.x, B.z, toYou(B, P()), 6, 3.2); return { T: 1.5 * quick(), come: 3.4, upd(c) { if (c < 0.72) { q.x = B.x; q.z = B.z; q.yaw = toYou(B, P()); M.lay(q); B.obj.rotation.y = q.yaw; } }, fire() { land({ hue: 'hit', mul: 1.35, push: 8 }); sfx('boom'); W.shakeAt(B.x, B.z, 0.6, 30); const a = along(q, 3); W.burst(a.x, gy(a.x, a.z) + 0.4, a.z, '🥫', 10, { spread: 6, up: 5 }); if (B.ph) M.wave(B, { mul: 0.7, v: 9, R: 12 }, a.x, a.z); if (!F.dying) k.openUp(); } }; },
      } },

    // ---------------------------------------------------------------- Captain Pressure
    press: { r: 1, h: 3.4, count: () => cnt('smash_hydrant'),
      make() {
        const red = 0xe23b2e, body = K.shape('gr_press', m => {
          m.add(new THREE.CylinderGeometry(0.68, 0.78, 2.0, 14).toNonIndexed(), red, 0, 1.65, 0); m.add(GEO.SPHERE, red, 0, 2.65, 0, 0, 0, 0, 1.36, 1.2, 1.36); for (const y of [0.72, 2.5]) m.add(GEO.CYL, 0xb8281d, 0, y, 0, 0, 0, 0, 1.75, 0.16, 1.75); for (let i = 0; i < 8; i++) m.add(GEO.SPHERE, 0xf2b134, Math.sin(i / 8 * TAU) * 0.82, 2.5, Math.cos(i / 8 * TAU) * 0.82, 0, 0, 0, 0.13, 0.13, 0.13);
          for (const q of [-1, 1]) { m.add(GEO.CYL, 0xf2b134, q * 0.82, 1.95, 0, 0, 0, Math.PI / 2, 0.6, 0.36, 0.6); m.add(GEO.CYL, 0xc98a16, q * 1.02, 1.95, 0, 0, 0, Math.PI / 2, 0.36, 0.12, 0.36); }
          face(m, 2.82, -0.62, 0.8, { tache: 0xffffff, mouth: false }); m.add(GEO.CYL, 0x24407a, 0, 3.3, 0, 0, 0, 0, 1.15, 0.3, 1.15); m.add(GEO.CYL, 0xffffff, 0, 3.5, 0, 0, 0, 0, 1.4, 0.16, 1.4); m.box(0.95, 0.06, 0.42, 0x1f1a3d, 0, 3.18, -0.62, 0.2); m.add(GEO.SPHERE, 0xffc21f, 0, 3.34, -0.58, 0, 0, 0, 0.26, 0.26, 0.1);
        }), valve = K.shape('gr_valve', m => { m.add(new THREE.TorusGeometry(0.4, 0.09, 8, 18).toNonIndexed(), 0xffc21f, 0, 0, 0); for (let i = 0; i < 3; i++) m.box(0.78, 0.1, 0.08, 0xf2b134, 0, 0, 0, 0, 0, i / 3 * Math.PI); m.add(GEO.CYL, 0xc98a16, 0, 0, 0.1, Math.PI / 2, 0, 0, 0.26, 0.3, 0.26); });
        valve.position.set(0, 1.7, -0.92);
        return rig(3.8, { body: [body, valve], hip: [0.36, 0.72], leg: () => limb('pleg', 0x24407a, 0.52, 0.28, boot(0x1f1a3d, 0.38)), sh: [1.0, 2.3], arm: q => limb('parm' + (q > 0 ? 'h' : ''), 0x24407a, 0.95, 0.24, (m, y) => { glove(0xffffff, 0.36)(m, y); if (q > 0) { m.add(GEO.CYL, 0xf4efe2, 0, y, -0.4, Math.PI / 2, 0, 0, 0.26, 0.9, 0.26); m.add(new THREE.CylinderGeometry(0.1, 0.2, 0.45, 10).toNonIndexed(), 0xf2b134, 0, y, -0.95, -Math.PI / 2); } }), u: { valve } });
      },
      move(B, dt, v, dizzy) { const u = B.obj.userData, big = B.win ? 1 + 0.32 * clamp(1 - B.win.t / 4, 0, 1) + Math.sin(G.rt.t * 18) * 0.02 : dizzy ? 0.86 : 1, e = Math.min(1, dt * 6); u.g.scale.x += (big - u.g.scale.x) * e; u.g.scale.z = u.g.scale.x; u.valve.scale.setScalar(B.win ? 1.25 + Math.sin(G.rt.t * 10) * 0.2 : 1); u.valve.rotation.z += dt * (dizzy ? 12 : B.win ? -2 : 0); if (dizzy && Math.random() < 0.25) W.burst(B.x, gy(B.x, B.z) + 1.8, B.z, '💧', 1, { spread: 4, up: 3, size: 0.4 }); },
      end(B) { window_(B, 4, 'He takes a deep breath: hit the valve!', 'HIT THE VALVE!', { hit() { sfx('splash'); pop(B.x, gy(B.x, B.z) + 4, B.z, 'PSSSSSH!', '#38bdf8', 1.9); W.burst(B.x, gy(B.x, B.z) + 2, B.z, '💦', 14, { spread: 7, up: 5 }); W.shake(0.2); k.openUp(); }, upd(dt) { if (dist(B, P()) > 3.6) k.go(dt, 3.2); }, miss() { k.say('blast', 3); pop(B.x, gy(B.x, B.z) + 4.4, B.z, 'AAAAH!', '#38bdf8', 1.7); for (let i = 0; i < 2; i++) setTimeout(() => { if (alive && Y.boss === B) M.wave(B, { mul: 0.9, v: 10, R: 18 }, B.x, B.z); }, i * 650); W.burst(B.x, gy(B.x, B.z) + 2, B.z, '💦', 16, { spread: 9, up: 6 }); } }); k.say('breath', 3); },
      acts: {
        jets: B => fan(B, 3 + B.ph, 0.36, 16, 1.6, { land: { push: 13, mul: 0.8 }, shoot(q) { const o = JET(); o.position.set(q.x, gy(q.x, q.z), q.z); o.rotation.y = q.yaw; thing(o, 0.6, (e, c) => { e.o.scale.set(c > 0.6 ? Math.max(0.05, (1 - c) * 2.5) : 1, c > 0.6 ? Math.max(0.05, (1 - c) * 2.5) : 1, Math.min(1, 0.1 + c * 4)); }); for (let j = 4; j < 16; j += 4) { const a = along(q, j); W.burst(a.x, gy(a.x, a.z) + 0.6, a.z, '💦', 2, { spread: 3, up: 3 }); } synth().noise(0.45, 0.09, 900, 0.4); } }),
        geysers: B => rain(B, 5 + B.ph * 2, 2.1, { hiss: '💧', land: { push: 0, mul: 0.8 }, hit() { W.player.vy = 14; W.player.grounded = false; pop(P().x, P().y + 2.6, P().z, 'WHOOSH!', '#38bdf8', 1.2); }, after(q) { const o = K.shape('gr_geyser', m => { m.add(new THREE.CylinderGeometry(0.85, 0.5, 6, 12).toNonIndexed(), 0x8fdcff, 0, 3, 0); m.add(new THREE.CylinderGeometry(0.45, 0.3, 6.6, 10).toNonIndexed(), 0xffffff, 0, 3.3, 0); for (let i = 0; i < 7; i++) m.add(GEO.SPHERE, i % 2 ? 0xffffff : 0xbfeaff, Math.cos(i * 0.9) * 0.9, 6, Math.sin(i * 0.9) * 0.9, 0, 0, 0, 1.0, 0.8, 1.0); }); o.position.set(q.x, gy(q.x, q.z), q.z); thing(o, 0.8, (e, c) => { e.o.scale.set(1, Math.max(0.03, c < 0.2 ? c * 5 : c > 0.6 ? (1 - c) * 2.5 : 1), 1); }); W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, '💦', 4, { spread: 3, up: 8 }); } }),
        whip(B) { const q = tele({ shape: 'circle', hue: 'jump', x: B.x, z: B.z, r: 9.5 }), o = K.shape('gr_hose', m => { for (let i = 0; i < 12; i++) m.add(GEO.CYL, i % 2 ? 0xf4efe2 : 0xe8453c, Math.sin(i * 0.7) * 0.25, 0.3, -1 - i * 0.72, Math.PI / 2, 0, 0, 0.3, 0.8, 0.3); m.add(GEO.CONE, 0xf2b134, 0, 0.3, -9.6, -Math.PI / 2, 0, 0, 0.4, 0.8, 0.4); }); thing(o, 99); const e = B.things[B.things.length - 1], turns = 1 + (B.ph > 1 ? 1 : 0); let nn = 0; const T0 = 1.25 * quick();
          return { T: T0 * turns, hold: 1, upd(c) { const s = (this.t % T0) / T0; q.k = s; o.position.set(B.x, gy(B.x, B.z), B.z); o.rotation.y = B.obj.rotation.y - s * s * TAU; if (turns > 1 && this.t >= T0 && !nn) { nn = 1; land({ hue: 'jump', push: 8 }); sfx('whoosh'); } }, fire() { land({ hue: 'jump', push: 8 }); sfx('whoosh'); B.spin = 0.45; e.t = 0; e.secs = 0.4; e.tick = (b, c) => { b.o.rotation.y -= 0.35; b.o.scale.setScalar(Math.max(0.05, 1 - c)); }; } }; },
      } },

    // ---------------------------------------------------------------- the Marble Mayor
    mayor: { r: 0.9, h: 3.4, frozen: true, count: () => cnt('smash_statue') + cnt('smash_statue2') + cnt('smash_statue3'),
      make() {
        const c = 0xf1eee6, d = 0xcfc8ba, e = 0xb5ad9d, gold = 0xe0b040;   // marble, its shade, its veins
        const body = K.shape('gr_mayor', m => {
          m.add(new THREE.CylinderGeometry(0.62, 0.78, 1.5, 16).toNonIndexed(), c, 0, 1.65, 0); m.add(GEO.SPHERE, c, 0, 1.6, -0.18, 0, 0, 0, 1.4, 1.15, 1.2); m.add(GEO.SPHERE, c, 0, 2.35, 0, 0, 0, 0, 1.5, 0.75, 1.0); m.box(0.5, 0.95, 0.1, d, 0, 1.9, -0.72, 0.12); for (const q of [-1, 1]) { m.box(0.2, 0.95, 0.12, c, q * 0.34, 1.95, -0.7, 0.12, 0, q * 0.22); m.add(GEO.CYL, d, q * 0.28, 0.85, 0.42, 0.12, 0, q * 0.1, 0.4, 0.75, 0.16); } for (let i = 0; i < 3; i++) m.add(GEO.SPHERE, gold, 0, 1.55 + i * 0.26, -0.83 + i * 0.03, 0, 0, 0, 0.1, 0.1, 0.08);
          m.add(GEO.CYL, c, 0, 2.7, 0, 0, 0, 0, 0.42, 0.3, 0.42); m.add(GEO.SPHERE, c, 0, 3.12, 0, 0, 0, 0, 0.92, 1.02, 0.94); for (const q of [-1, 1]) { m.add(GEO.SPHERE, d, q * 0.47, 3.12, 0.02, 0, 0, 0, 0.14, 0.28, 0.2); m.add(GEO.SPHERE, 0xffffff, q * 0.19, 3.2, -0.41, 0, 0, 0, 0.24, 0.26, 0.12); m.add(GEO.SPHERE, e, q * 0.17, 3.19, -0.47, 0, 0, 0, 0.1, 0.13, 0.05); m.box(0.32, 0.09, 0.12, d, q * 0.2, 3.4, -0.44, 0, 0, q * 0.32); m.add(GEO.SPHERE, c, q * 0.2, 2.9, -0.47, 0, 0, q * -0.35, 0.46, 0.17, 0.2); m.add(GEO.SPHERE, d, q * 0.43, 3.0, -0.12, 0, 0, 0, 0.2, 0.42, 0.42); }
          m.add(GEO.CONE, d, 0, 3.08, -0.52, -1.75, 0, 0, 0.22, 0.34, 0.22); m.add(GEO.SPHERE, 0x8d8576, 0, 2.77, -0.4, 0, 0, 0, 0.24, 0.1, 0.12);
          m.add(GEO.CYL, d, 0, 3.58, 0, 0, 0, 0, 1.35, 0.09, 1.35); m.add(GEO.CYL, c, 0, 4.0, 0, 0, 0, 0, 0.88, 0.8, 0.88); m.add(GEO.CYL, e, 0, 3.7, 0, 0, 0, 0, 0.92, 0.16, 0.92);
          for (let i = 0; i < 13; i++) { const a = -1.5 + i * 0.25; m.add(GEO.SPHERE, gold, Math.sin(a) * 0.62, 2.5 - Math.cos(a) * 0.5, -0.45 - Math.cos(a) * 0.3, 0, 0, 0, 0.15, 0.15, 0.12); } m.add(GEO.CYL, 0xffc21f, 0, 1.92, -0.84, Math.PI / 2, 0, 0, 0.36, 0.09, 0.36);
          for (const [x, y, z, r, l] of [[0.32, 1.25, -0.72, 0.6, 0.5], [-0.42, 1.5, -0.62, -0.5, 0.42], [0.18, 4.05, -0.44, 0.4, 0.4], [-0.3, 2.45, -0.44, 1.0, 0.36]]) m.box(0.035, l, 0.03, e, x, y, z, 0, 0, r);
        });
        return rig(4.4, { body: [body], hip: [0.32, 0.95], leg: () => limb('mayleg', c, 0.75, 0.36, boot(d, 0.42)), sh: [0.82, 2.4], arm: q => limb('mayarm' + (q > 0 ? 's' : ''), c, 1.0, 0.3, (m, y) => { glove(d, 0.36)(m, y); if (q > 0) { m.add(GEO.CYL, gold, 0, y, -0.35, Math.PI / 2, 0, 0, 0.09, 1.7, 0.09); m.add(GEO.SPHERE, 0xffc21f, 0, y, -1.22, 0, 0, 0, 0.28, 0.28, 0.28); } }) });
      },
      begin(B) { B.seen = false; },
      tick(B, dt) {   // he only moves when you are not looking
        const p = P(), y = W.cam.yaw, dx = B.x - p.x, dz = B.z - p.z, d = Math.hypot(dx, dz) || 1; B.seen = (dx * -Math.sin(y) + dz * -Math.cos(y)) / d > 0.62; B.t.speed = B.seen ? 0 : 11;
      },
      move(B, dt, v, dizzy) {
        if (B.seen && !dizzy && Math.random() < dt * 0.8) W.burst(B.x, gy(B.x, B.z) + rnd(1, 3), B.z, '✨', 1, { spread: 0.8, up: 0.4, size: 0.3 });
      },
      end(B) {
        const p = P(), d = dist(B, p) || 1, ux = (p.x - B.x) / d, uz = (p.z - B.z) / d; let r = 7, x, z; for (; r > 3; r -= 0.7) { x = p.x + ux * r; z = p.z + uz * r; if (W.clearAt(x, z, 1) && !F.walled({ x, z })) break; }
        const o = K.shape('gr_plinth', m => { m.box(2.2, 0.35, 2.2, 0xb9b2a4, 0, 0.17, 0); m.box(1.7, 1.3, 1.7, 0xd8d2c5, 0, 1.0, 0); m.box(2.0, 0.25, 2.0, 0xb9b2a4, 0, 1.75, 0); m.box(1.1, 0.5, 0.06, 0xd4af37, 0, 1.05, -0.87); }); o.position.set(x, gy(x, z), z); o.rotation.y = toYou({ x, z }, B) + Math.PI; W.scene.add(o); if (B.plinth) W.removeObj(B.plinth); B.plinth = o; W.burst(x, gy(x, z) + 1, z, '🪨', 8, { spread: 3, up: 3 });
        let away = 0; window_(B, 14, 'Look away from him! Then step aside!', 'LOOK AWAY!', { still: true, miss() { pop(B.x, gy(B.x, B.z) + 4, B.z, 'NICE EYES!', '#ffffff', 1.1); }, upd(dt) { away = B.seen ? 0 : away + dt; if (away > 0.35 && !B.act) { B.win = null; B.act = rush(B, { x, z }); B.act.t = 0; B.act.id = 'rush'; } } }); k.say('stare', 3);
      },
      opened(B) { B.rush = false; }, leave(B) { if (B.plinth) W.removeObj(B.plinth); B.plinth = null; },
      acts: {
        head: B => fan(B, 1 + B.ph, 0.45, 24, 2.2, { T: 1.25, land: { push: 8 }, shoot(q) { const o = new THREE.Group(), h = HEAD(); h.position.y = -0.9; const s = new THREE.Group(); s.add(h); o.add(s); o.rotation.y = q.yaw; thing(o, 0.7, (e, c) => { const a = along(q, c * q.len); e.o.position.set(a.x, gy(a.x, a.z) + 0.9, a.z); s.rotation.x = -c * 16; }); synth().noise(0.6, 0.1, 160, 0.4); sfx('thump'); } }),
        pigeons: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = PIGEON(); o.rotation.y = a; fly(q, o, 0.85, 0.2 + (j % 2) * 0.5, ['z', 0.3], j * 0.13); }, sound() { [0, 120, 240].forEach(ms => setTimeout(() => { if (alive) synth().chirp(420, 330, 0.12, 'sine', 0.06); }, ms)); } }),
        stone: B => rain(B, 5 + B.ph * 2, 2.1, { hiss: '🪨', land: { push: 0, mul: 0.7, root: 1.3 }, hit() { pop(P().x, P().y + 2.9, P().z, 'TURNED TO STONE!', '#d8d2c5', 1.2); }, after(q) { const o = K.shape('gr_slab', m => { m.add(GEO.CYL, 0xc9c1b2, 0, 0.12, 0, 0, 0, 0, 3.4, 0.24, 3.4); for (let i = 0; i < 6; i++) m.box(0.5, 0.5, 0.5, i % 2 ? 0xe4e0d6 : 0xb4ab9b, Math.cos(i) * 1.1, 0.35, Math.sin(i) * 1.1, i, i, 0); }); o.position.set(q.x, gy(q.x, q.z), q.z); thing(o, 1, (e, c) => e.o.scale.setScalar(c > 0.7 ? Math.max(0.05, (1 - c) * 3.3) : Math.min(1, c * 9 + 0.1))); } }),
        ribbon: B => closing(B, 'SNIP!', () => K.shape('gr_ribbon', m => { m.box(4.0, 0.4, 0.06, 0xe8453c, 0, 1.0, 0); for (const q of [-1, 1]) m.add(GEO.SPHERE, 0xff6a5f, q * 0.3, 1.0, -0.05, 0, 0, q * 0.4, 0.55, 0.36, 0.2); m.add(GEO.CYL, 0xffc21f, 2.0, 0.6, 0, 0, 0, 0, 0.12, 1.2, 0.12); })),
      } },
  };
  function rush(B, at) {   // straight at you, and if you are gone, into his own plinth
    const q = lane(B.x, B.z, Math.atan2(B.x - at.x, B.z - at.z), dist(B, at), 2.4), x0 = B.x, z0 = B.z; B.rush = true; let st0 = 0; sfx('thump');
    return { T: 1.35, upd(c) { const s = clamp((c - 0.45) / 0.55, 0, 1), s2 = s * s; B.x = x0 + (at.x - x0) * s2; B.z = z0 + (at.z - z0) * s2; B.obj.rotation.y = q.yaw; if (this.t > st0) { st0 = this.t + 0.16; synth().chirp(120, 60, 0.1, 'sine', 0.1); W.burst(B.x, gy(B.x, B.z) + 0.2, B.z, '🪨', 2, { spread: 2, up: 2, size: 0.3 }); }
        if (s > 0 && !this.got && dist(B, P()) < 1.6 && G.moves.inside(q, P().x, P().z, 0.1)) { this.got = true; const r = land({ hue: 'hit', mul: 1.3, push: 10, from: { x: x0, z: z0 } }); if (r === 'hit') { k.wipe(); B.act = null; B.rush = false; B.i = 0; B.wait = 1.2; } } },
      fire() { B.rush = false; W.shakeAt(B.x, B.z, 0.7, 30); sfx('boom'); pop(B.x, gy(B.x, B.z) + 4.4, B.z, 'CRASH!', '#ffc21f', 2); W.burst(B.x, gy(B.x, B.z) + 1.4, B.z, '🪨', 14, { spread: 6, up: 6 }); if (B.plinth) { W.removeObj(B.plinth); B.plinth = null; } const a = along(q, Math.max(0, q.len - 1.6)); B.x = a.x; B.z = a.z; k.openUp(); } };
  }
  // the duck of the park looks along its own nose: find it once, and put brows, crest and lower beak there
  function duckFace(u) { u.at = 1; const s = u.duck.scale.x; u.crest.position.set(0, 3.28 * s, -1.62 * s); u.crest.scale.setScalar(s * 0.95); u.jaw.position.set(0, 2.42 * s, -2.05 * s); u.jaw.scale.setScalar(s); }
  function unhide(B) { B.hid = false; B.obj.visible = true; for (const e of B.bins || []) { W.burst(e.x, gy(e.x, e.z) + 0.8, e.z, '💨', 2, { spread: 1, up: 2 }); W.removeObj(e.o); } B.bins = []; }
  function kick(B, e) {
    if (e.gone) return; if (e.me) { B.sq = 1; pop(e.x, gy(e.x, e.z) + 3, e.z, 'FOUND YOU!', '#ffc21f', 1.8); sfx('boom'); G.sfx.bonk(); W.shake(0.2); k.openUp(); return; }
    e.gone = true; const i = B.tg.indexOf(e); if (i >= 0) B.tg.splice(i, 1); e.o.visible = false; W.burst(e.x, gy(e.x, e.z) + 1, e.z, pick(['🐟', '🍌', '🧦']), 8, { spread: 4, up: 5 }); pop(e.x, gy(e.x, e.z) + 2.4, e.z, 'JUST RUBBISH!', '#ffffff', 1); sfx('thump'); G.sfx.bonk(); B.caught++; k.say('wrong', 2);
  }
  // carried up in a bubble for a moment
  function floatUp(secs) { floatT = secs; if (!floatO) { floatO = new THREE.Mesh(BALL, BUB); floatO.scale.setScalar(1.35); W.scene.add(floatO); } floatO.visible = true; pop(P().x, P().y + 2.8, P().z, 'CARRIED AWAY!', '#8fdcff', 1.2); }
  function floatTick(dt) { if (!(floatT > 0)) return; floatT -= dt; const p = P(), h = p.y - gy(p.x, p.z); W.player.vy = h < 4.2 ? 3.4 : 0.6; W.player.grounded = false; floatO.position.set(p.x, p.y + 0.75, p.z); if (floatT <= 0 || F.dying) { floatT = 0; floatO.visible = false; W.burst(p.x, p.y + 1, p.z, '🫧', 8, { spread: 3, up: 2 }); pop(p.x, p.y + 2.4, p.z, 'POP!', '#ffffff', 1.1); } }
  // a bolt of lightning: a few crooked bars that flicker
  function zap(x0, y0, z0, x1, y1, z1, secs) {
    const g = new THREE.Group(), n = 7, a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(), w = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 0.05;
    for (let i = 1; i <= n; i++) { const c = i / n; b.set(x0 + (x1 - x0) * c, y0 + (y1 - y0) * c, z0 + (z1 - z0) * c); if (i < n) { b.x += rnd(-w, w); b.y += rnd(-w, w); b.z += rnd(-w, w); } d.subVectors(b, a); const m = new THREE.Mesh(BOX, VOLT), l = d.length() || 0.01; m.scale.set(0.16, 0.16, l); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); g.add(m); a.copy(b); }
    W.scene.add(g); fxL.push({ o: g, t: 0, secs: secs || 0.3, tick: e => { e.o.visible = Math.sin(e.t * 70) > -0.4; } });
  }
  function fxTick(dt) { for (let i = fxL.length - 1; i >= 0; i--) { const e = fxL[i]; e.t += dt; if (e.tick) e.tick(e, e.t / e.secs, dt); if (e.t >= e.secs) { W.scene.remove(e.o); fxL.splice(i, 1); } } }

  S.kit = { glove, boot, face, rig, anim, toYou, along, fly, fan, rows, rain, leap, closing, window_ };   // cft-rubble.js builds ten more with these
  for (const id in BOSS) { const R = BOSS[id]; R.anim = anim; R.phase = B => { W.burst(B.x, gy(B.x, B.z) + 2, B.z, B.t.chip, 18, { spread: 9, up: 5 }); }; Y.add(id, R, T.BOSS[id]); }
  BOSS.duck.won = () => { G.save.owned.duck = true; hud(true); }; BOSS.loo.won = () => hud(true);
  const SMASH = { meter: 1, bin: 1, bags: 1, hydrant: 1, lamp: 1 };   // the rest is counted by cft-chaos.js already
  G.hook('onSmash', e => { if (e && SMASH[e.k] && F.mine()) api.bump('smash_' + e.k); }, 'grudge');

  // ------------------------------------------------------------------ their presents
  S.has = has;
  S.extraOpen = () => (has('meter') ? T.extra : 0);
  const small = m => !(m.def.boss || m.guard || m.captain || m.champ || m.def.rare || m.introFoe || m.starer);
  // Y: the small figments near you go down the drain
  let cd = 0;
  S.flush = function () {
    if (!has('loo') || G.state() !== 'play' || G.rt.busy || U.isOpen() || F.dying) return false; if (cd > 0) { U.toast('🚽 The cistern is filling up: ' + Math.ceil(cd) + ' s'); return false; }
    const p = P(), l = F.monsters.filter(m => !m.dead && !m.hidden && !m.own && dist(m, p) < T.flush.r); if (!l.length) { U.toast('🚽 Nothing to flush near you'); return false; }
    cd = T.flush.cd; const o = new THREE.Mesh(DISC, POOL), x = p.x, z = p.z; o.rotation.x = -Math.PI / 2; o.position.set(x, gy(x, z) + 0.25, z); W.scene.add(o); const got = l.map(m => ({ m, a: Math.atan2(m.z - z, m.x - x), r: dist(m, { x, z }), small: small(m) }));
    fxL.push({ o, t: 0, secs: 1.5, tick(e, c) { e.o.scale.setScalar(Math.min(1, c * 4) * T.flush.r * (c > 0.8 ? (1 - c) * 5 : 1) + 0.01); e.o.rotation.z -= 0.25; for (const g of got) { if (g.m.dead || !F.monsters.includes(g.m)) continue; if (!g.small) { if (c > 0.5 && !g.done) { g.done = 1; F.hitMonster(g.m, { dmg: g.m.mhp * T.flush.big, knock: 6, stun: 1.5, type: 'water', auto: true, word: 'SOAKED!' }, { x: 0, z: 1 }); } continue; } g.m.stun = 1; g.a += 0.16 + c * 0.3; const r = g.r * Math.max(0.05, 1 - c * 1.05); g.m.x = x + Math.cos(g.a) * r; g.m.z = z + Math.sin(g.a) * r; g.m.obj.rotation.y += 0.5; if (c > 0.85 && !g.done) { g.done = 1; F.hitMonster(g.m, { dmg: 1e7, knock: 0, type: 'water', auto: true, move: 'car', word: pick(T.WORDS.flush) }, { x: 0, z: 1 }); } } } });
    synth().noise(1.3, 0.14, 420, 0.4); [0, 1, 2, 3].forEach(i => setTimeout(() => { if (alive) synth().chirp(500 - i * 90, 200 - i * 20, 0.3, 'sine', 0.06); }, i * 260)); W.burst(x, gy(x, z) + 0.4, z, '💦', 14, { spread: 12, up: 4 }); if (G.hero) G.hero.word('ROYAL FLUSH!', 'gold', l.length + (l.length === 1 ? ' figment' : ' figments') + ' in the water', true); api.bump('flushes'); hud(true); return true;
  };
  // at night a hit jumps on
  let chaining = false;
  S.night = () => { const h = G.save.clock; return h >= T.chain.from || h < T.chain.to; };
  S.chain = function (m, w) {
    if (chaining || !has('watts') || !S.night() || !(w.dmg > 0)) return; const l = F.monsters.filter(o => o !== m && !o.dead && !o.hidden && !o.introFoe && !o.own && dist(o, m) < T.chain.r).sort((a, b) => dist(a, m) - dist(b, m)).slice(0, T.chain.n); if (!l.length) return;
    let x = m.x, z = m.z, y = m.obj.position.y + 1; for (const o of l) { zap(x, y, z, o.x, o.obj.position.y + 1, o.z, 0.28); x = o.x; z = o.z; y = o.obj.position.y + 1; chaining = true; try { F.hitMonster(o, { dmg: w.dmg * T.chain.share, knock: 1.5, stun: 0.3, type: 'volt', auto: true, word: pick(T.WORDS.chain) }, { x: 0, z: 1 }); } finally { chaining = false; } } synth().chirp(2200, 700, 0.12, 'sawtooth', 0.035); api.bump('chains');
  };
  // U: the duck taxi
  S.taxi = function () { if (!has('duck') || G.state() !== 'play' || G.rt.busy || U.isOpen()) return false; const on = G.save.equip.ride === 'duck'; G.save.owned.duck = true; if (on) G.offRide(); else { if (G.save.equip.ride) G.offRide(); G.setRide('duck'); } const p = P(); W.burst(p.x, p.y + 0.8, p.z, '🪶', 10, { spread: 4, up: 4 }); synth().chirp(on ? 420 : 300, on ? 260 : 520, 0.18, 'sawtooth', 0.05); if (!on) { pop(p.x, p.y + 3.4, p.z, 'QUACK!', '#ffd23f', 1.5); api.bump('ducktaxi'); } return true; };
  let duckT = 0;
  function duckTick(dt) {
    if (G.save.equip.ride !== 'duck') return; const p = P(), v = W.player.vel, s = Math.hypot(v.x, v.z); if ((duckT -= dt) > 0 || s < 6) return; duckT = 0.09; const x = p.x + v.x / s * 1.3, z = p.z + v.z / s * 1.3;
    const e = W.propNear(x, z, 1.3); if (e && !(e.k === 'vend' && has('vend')) && !(e.k === 'hydrant' && !has('press') && 0)) F.smashProp(e, 99, { x: v.x / s, z: v.z / s }, true);
    for (const m of F.monsters.slice()) if (!m.dead && !m.hidden && !m.introFoe && !(m.duckT > G.rt.t) && dist(m, { x, z }) < 1.7 + (m.r || 0.6)) { m.duckT = G.rt.t + 0.8; F.hitMonster(m, { dmg: m.mhp * (small(m) ? T.duck.hit : 0.1), knock: 7, stun: 1, type: 'stomp', move: 'car', auto: true, word: pick(T.WORDS.duck) }, { x: v.x / s, z: v.z / s }); }
  }
  // three raccoons trot along; now and then one runs off and comes back with somebody's coins
  let crew = [], crewT = 3;
  function crewTick(dt) {
    const on = has('bin') && !calm2() && W.ride().mode !== 'drive' && !(G.inside && G.inside.on); if (!on) { if (crew.length) { for (const q of crew) W.scene.remove(q.o); crew = []; } return; }
    const p = P(), f = W.player.face || 0; while (crew.length < T.crew.n) { const o = raccoon(0.78), i = crew.length; W.scene.add(o); crew.push({ o, i, x: p.x + 1 + i, z: p.z + 1, foe: null, t: 0 }); }
    if ((crewT -= dt) <= 0) { crewT = T.crew.every; const l = F.monsters.filter(m => !m.dead && !m.hidden && !m.introFoe && !m.own && !(m.robbed > 2) && dist(m, p) < T.crew.r), c = crew.find(q => !q.foe && !q.back); if (l.length && c) { c.foe = pick(l); c.t = 0; } }
    for (const q of crew) {
      q.t += dt; let tx, tz, sp = 9; if (q.foe && (q.foe.dead || !F.monsters.includes(q.foe) || q.t > 7)) q.foe = null;
      if (q.foe) { tx = q.foe.x; tz = q.foe.z; sp = 12; if (dist(q, q.foe) < (q.foe.r || 0.6) + 0.7) { const n = Math.round(rnd(T.crew.pay[0], T.crew.pay[1])); q.foe.robbed = (q.foe.robbed || 0) + 1; q.foe.stun = Math.max(q.foe.stun || 0, 0.5); pop(q.x, gy(q.x, q.z) + 2, q.z, pick(T.WORDS.crew), '#ffc21f', 1); for (let i = 0; i < n; i++) G.spawnLoot('coin', q.x, q.z, { from: q.foe, r: 40 }); synth().chirp(1500, 2100, 0.1, 'square', 0.03); q.foe = null; q.back = 1.5; api.bump('raccoons'); } }
      if (!q.foe) { const a = f + Math.PI + (q.i - 1) * 0.7; tx = p.x - Math.sin(a) * (1.7 + q.i * 0.35); tz = p.z - Math.cos(a) * (1.7 + q.i * 0.35); if (q.back > 0) q.back -= dt; }
      const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz); if (d > 26) { q.x = tx; q.z = tz; } else if (d > 0.35) { const s = Math.min(d, Math.max(sp, d * 1.6) * dt), e = { x: q.x + dx / d * s, z: q.z + dz / d * s }; W.collide(e, 0.3); q.x = e.x; q.z = e.z; q.o.rotation.y = Math.atan2(-dx, -dz); q.run = 1; } else q.run = Math.max(0, (q.run || 0) - dt * 5);
      q.o.position.set(q.x, gy(q.x, q.z) + Math.abs(Math.sin(G.rt.t * 13 + q.i)) * 0.16 * (q.run || 0), q.z); q.o.rotation.x = Math.sin(G.rt.t * 13 + q.i) * 0.12 * (q.run || 0);
    }
  }
  const calm2 = () => !!(window.CFT_TEST && window.CFT_TEST.calm && !window.CFT_TEST.payback);
  // a kick at a vending machine: a drink, ammo, and it stands
  const used = new Map();
  S.refill = function (e) {
    if (!has('vend') || !e || e.k !== 'vend' || !F.mine()) return false; const y = gy(e.x, e.z) + 2.4, left = (used.get(e.key) || 0) - G.rt.t; if (left > 0) { pop(e.x, y, e.z, 'COOLING: ' + Math.ceil(left) + ' s', '#bfe8ff', 0.8); return true; }
    used.set(e.key, G.rt.t + T.refill.cd); F.heal(F.maxHp()); if (G.camp && G.camp.addAmmo) G.camp.addAmmo(T.refill.ammo); pop(e.x, y, e.z, pick(T.WORDS.refill), '#7dff6a', 1.4); W.burst(e.x, y - 1, e.z, '🥤', 5, { spread: 3, up: 4 }); G.sfx.bonk(); synth().chirp(500, 1100, 0.22, 'sine', 0.06); U.feed('🥤', 'Free refill: full health and ' + T.refill.ammo + ' ammo'); api.bump('refills'); return true;
  };
  // broken hydrants throw you up
  let geyT = 0, geyL = 0, spout = null;
  function geyserTick(dt) {
    if (!has('press')) return; const p = P(); if (geyT > 0) geyT -= dt; if ((geyL -= dt) <= 0) { geyL = 0.4; spout = W.nearestBroken(p.x, p.z, 26, 'hydrant'); } if (!spout) return;
    if (Math.random() < dt * 16) W.burst(spout.x, gy(spout.x, spout.z) + 0.3, spout.z, Math.random() < 0.6 ? '💧' : '💦', 1, { spread: 0.7, up: 5, size: 0.4, life: 0.8, grav: 14 });
    if (geyT <= 0 && W.ride().mode !== 'drive' && W.player.grounded && dist(spout, p) < 1.25) { geyT = T.geyser.cd; W.player.vy = T.geyser.up; W.player.grounded = false; W.player.jumps = 1; pop(p.x, p.y + 3, p.z, pick(T.WORDS.geyser), '#38bdf8', 1.4); W.burst(spout.x, gy(spout.x, spout.z) + 0.5, spout.z, '💦', 14, { spread: 3, up: 13, life: 1.2, grav: 12 }); synth().noise(0.6, 0.12, 700, 0.5); api.bump('geysers'); }
  }
  // statues that step down
  let guards = [], guardT = 0; const rested = new Map();
  function guardTick(dt) {
    if ((guardT -= dt) <= 0) { guardT = 0.6; const p = P(); if (has('mayor') && !calm2() && guards.length < T.guard.most && F.monsters.some(m => !m.dead && !m.hidden && !m.introFoe && !m.own && dist(m, p) < T.guard.foe)) for (const q of W.statuesNear(p.x, p.z, T.guard.r)) { const key = Math.round(q.x) + ',' + Math.round(q.z); if (guards.length >= T.guard.most || (rested.get(key) || 0) > G.rt.t) continue; const e = W.propNear(q.x, q.z, 1, { kind: q.k }); if (!e) continue; rested.set(key, G.rt.t + T.guard.cd); stepDown(e); } }
    for (let i = guards.length - 1; i >= 0; i--) {
      const g = guards[i]; g.t += dt; g.cd -= dt; if (!g.foe || g.foe.dead || !F.monsters.includes(g.foe)) g.foe = F.monsters.filter(m => !m.dead && !m.hidden && !m.introFoe && !m.own && dist(m, g) < 26).sort((a, b) => dist(a, g) - dist(b, g))[0] || null;
      const end = g.t > T.guard.secs, to = end || !g.foe ? { x: g.e.x, z: g.e.z } : g.foe, dx = to.x - g.x, dz = to.z - g.z, d = Math.hypot(dx, dz) || 1, reach = end || !g.foe ? 0.4 : (g.foe.r || 0.6) + 0.9; let v = 0;
      if (d > reach) { const s = Math.min(6.5 * dt, d - reach * 0.9), q = { x: g.x + dx / d * s, z: g.z + dz / d * s }; W.collide(q, 0.5); g.x = q.x; g.z = q.z; v = 6; g.o.rotation.y = Math.atan2(-dx, -dz); } else if (g.foe && !end && g.cd <= 0) { g.cd = T.guard.every; g.sw = 0.35; F.hitMonster(g.foe, { dmg: g.foe.mhp * (small(g.foe) ? T.guard.share : 0.05), knock: 5, stun: 0.9, type: 'bonk', auto: true, word: pick(T.WORDS.guard) }, { x: dx / d, z: dz / d }); W.burst(g.foe.x, gy(g.foe.x, g.foe.z) + 1.2, g.foe.z, '🪨', 3, { spread: 2, up: 3 }); }
      g.sw = Math.max(0, (g.sw || 0) - dt); W.animate(g.o, v, dt, g.sw > 0 ? 'wave' : null); g.o.position.set(g.x, gy(g.x, g.z), g.z);
      if ((end && d < 0.8) || g.t > T.guard.secs + 6) { W.burst(g.x, gy(g.x, g.z) + 1, g.z, '💨', 8, { spread: 2, up: 3 }); W.removeObj(g.o); if (W.isSmashed(g.e.key)) W.tuckProp(g.e, false); guards.splice(i, 1); }
    }
  }
  function stepDown(e) { const o = K.body(pick(['m1', 'm3', 'm4']), { skin: 0xe8e4da, hair: 0xe8e4da, shirt: 0xe8e4da, pants: 0xd8d2c5 }); K.wash(o, [1.5, 1.47, 1.4, 1]); o.scale.multiplyScalar(1.25); o.userData.ownVoice = true; W.tuckProp(e, true); W.scene.add(o); o.position.set(e.x, gy(e.x, e.z), e.z); guards.push({ o, e, x: e.x, z: e.z, t: 0, cd: 0.6, foe: null }); W.burst(e.x, gy(e.x, e.z) + 1.4, e.z, '🪨', 10, { spread: 3, up: 4 }); pop(e.x, gy(e.x, e.z) + 3.4, e.z, 'STONE GUARD!', '#ffffff', 1.5); sfx('thump'); api.bump('stoneguards'); }

  // ------------------------------------------------------------------ the two buttons
  const shell = U.canvas.parentElement, fb = shell.querySelector('[data-flushhb]'), db = shell.querySelector('[data-duckhb]'); let shown = '';
  const press = fn => () => { if (G.state() === 'play' && !U.isOpen()) fn(); }; if (fb) fb.addEventListener('click', press(() => S.flush())); if (db) db.addEventListener('click', press(() => S.taxi()));
  function hud(force) { if (!fb || !db) return; const left = Math.ceil(cd), key = has('loo') + '|' + has('duck') + '|' + left + '|' + (G.save.equip.ride === 'duck'); if (key === shown && !force) return; shown = key; fb.hidden = !has('loo'); db.hidden = !has('duck'); fb.querySelector('em').textContent = left || ''; fb.style.setProperty('--p', clamp(cd / T.flush.cd, 0, 1).toFixed(3)); db.classList.toggle('on', G.save.equip.ride === 'duck'); }

  S.tick = function (dt, still) {
    if (!alive) return; hud(); if (still || !dt) return;
    if (cd > 0 && (cd = Math.max(0, cd - dt)) === 0) U.feed('🚽', 'The royal flush is ready again (Y)');
    fxTick(dt); floatTick(dt); duckTick(dt); crewTick(dt); geyserTick(dt); guardTick(dt); void calm;
  };
  S.test = { BOSS, zap, floatUp, cool0: () => { cd = 0; }, get crew() { return crew; }, get guards() { return guards; }, get spout() { return spout; }, steal: () => { crewT = 0; }, look: () => { geyL = 0; guardT = 0; } };
  S.destroy = function () { alive = false; for (const e of fxL) W.scene.remove(e.o); for (const q of crew) W.scene.remove(q.o); for (const g of guards) W.removeObj(g.o); if (floatO) W.scene.remove(floatO); fxL = []; crew = []; guards = []; for (const m of [GLOW, VOLT, BUB, POOL, PANE]) m.dispose(); if (fb) fb.hidden = true; if (db) db.hidden = true; };
  hud(true);
  return S;
} };
})();
