/* City Fun Time: payback (2026-12-30). The user: "if you blow up too many cars, an insurance agent boss comes out. make the boss fight
   special. some patterns some dodges and hits that need to be done. he always chases you and you can't get away ... after the defeat the
   cars no longer blow up" and "Too many gnomes destroyed, gnome king comes out ... fairies with pixie dust, and mushroom environment
   changing ... the reward is gnome swarm attack ... activated with a G."
   Words and numbers: D.PAYBACK (cft-payback-data.js).

   const Y = CFTPayback.attach(G, api)   by cft-game.js after G.moves (G.payback = Y). api: {bump}
   Both fights: a fixed order of attacks per phase (SEQ), drawn on the ground first (cft-moves.js kit: red step out, blue jump, violet roll,
   orange run out of the ring, yellow stand still). He is covered until the order is over; then he is open for a few seconds (longer the
   fewer attacks caught you) and hits count: `hits` good ones take a third of his health, and every third is a new phase.
   - Percy: comes with the 13th wrecked car. Runs faster than you, steps out in front of you when you get far, takes you out of a car and
     off a roof. Blacking out does not end it: he waits, and starts again where you were as soon as you step outside. Beaten: W.toughCars.
   - Gnorbert: with the 13th gnome. 1 his throne, a toadstool: hit the fairies after their dive, then it folds. 2 you are tiny, his gnomes
     march in lanes with one gap. 3 the mushrooms bounce you, he hops. Walk away and he comes back another time.
   - Y.swarm() (G): gnomes run at the nearest figments, each takes a bite out of one and falls to bits.
   Y.start('agent' | 'king') · Y.meleeHit / Y.shotHit (cft-fun, cft-chaos) · Y.bar() the boss bar (cft-camp hud) · Y.fighting()
   save.payback: {agent, king: undefined | 'on' | 'done', ap, kp: the phase you got to}. Tests: tools/live/paybacktest.js (--payback). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, THREE = W.THREE, T = D.PAYBACK, M = G.moves.kit, K = G.story.kit, GEO = W.GEO;
  const LOW = !W.renderer.shadowMap.enabled, TAU = Math.PI * 2;
  const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos, gy = (x, z) => W.standAt(x, z), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), save = () => G.save;
  const st = () => save().payback || (save().payback = {}), cnt = k => save().counters[k] || 0;
  const calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm && !window.CFT_TEST.payback);
  const sfx = k => { if (G.chaos && G.chaos.sfx && G.chaos.sfx[k]) G.chaos.sfx[k](); }, synth = () => (G.chaos && G.chaos.synth) || { chirp() {}, noise() {} };
  const pop = (x, y, z, t, c, s) => W.pop(x, y, z, t, c || '#ffc21f', s || 1.1);
  const free = () => G.state() === 'play' && !G.rt.busy && !F.dying && !(G.inside && G.inside.on) && !G.dreaming() && !W.cine;
  const COL = { agent: 'wrecks', king: 'smash_gnome' };
  let alive = true, B = null, outT = 0, wait = null, swarmL = [], cd = 0, said = {};

  // ------------------------------------------------------------------ what they look like
  function percy() {
    const g = K.body('m4', { wild: 16, dye: -1, glasses: true, skin: 0xe8c39e, hair: 0x5a4632, shirt: 0x2d3f6b, pants: 0x26304a });
    K.wash(g, [0.62, 0.74, 1.15, 0.45]); g.userData.ownVoice = true;
    const k = (g.scale.y || 1) * 1.22; g.scale.setScalar(k); g.userData.mk = k;
    const bag = K.shape('percybag', m => { m.box(0.62, 0.44, 0.17, 0x7a4a24, 0, 0, 0); m.box(0.64, 0.05, 0.19, 0xffc21f, 0, 0.08, 0); m.box(0.2, 0.05, 0.05, 0x3a2412, 0, 0.26, 0); m.box(0.07, 0.08, 0.02, 0xffe066, 0, 0.05, -0.1); });
    bag.position.set(0.42, 0.62, 0); bag.rotation.y = Math.PI / 2; g.add(bag);
    const um = K.shape('percybrolly', m => {
      m.add(GEO.CYL, 0x3a2412, 0, 0.55, 0, 0, 0, 0, 0.035, 1.5, 0.035); m.add(new THREE.CylinderGeometry(0.03, 1.15, 0.5, 8, 1, false).toNonIndexed(), 0xffc21f, 0, 1.35, 0); m.add(new THREE.CylinderGeometry(0.02, 0.62, 0.3, 8, 1, false).toNonIndexed(), 0x2d5fd8, 0, 1.5, 0); m.add(GEO.CYL, 0xffffff, 0, 1.72, 0, 0, 0, 0, 0.04, 0.16, 0.04);
    });
    um.position.set(0, 1.0, -0.12); g.add(um); g.userData.brolly = um; g.userData.bag = bag;
    return g;
  }
  const HAT = [0xe8453c, 0x2b6cb0, 0x9b5cf6, 0xffc21f]; let proto = null;
  function gnome(i, h) {   // one of the garden's, as tall as h metres
    proto = proto || HAT.map(c => { const o = W.decorMesh('gnome', c), b = new THREE.Box3().setFromObject(o); o.userData.tall = Math.max(0.2, b.max.y - b.min.y); return o; });
    const p = proto[i % proto.length], o = p.clone(); o.scale.setScalar((h || 0.95) / p.userData.tall); o.userData = {}; return o;
  }
  function kingObj() {
    const root = new THREE.Group(), g = gnome(3, 2.5);
    const crown = K.shape('gnomecrown', m => { m.add(new THREE.CylinderGeometry(0.42, 0.38, 0.24, 14, 1, true).toNonIndexed(), 0xffc21f, 0, 0, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; m.add(GEO.CONE, 0xffd84a, Math.cos(a) * 0.4, 0.22, Math.sin(a) * 0.4, 0, 0, 0, 0.14, 0.26, 0.14); m.add(GEO.SPHERE, [0xff5c8a, 0x38bdf8, 0x35e06a][i % 3], Math.cos(a) * 0.4, 0.38, Math.sin(a) * 0.4, 0, 0, 0, 0.09, 0.09, 0.09); } });
    crown.position.set(0, 1.72, 0); const cape = K.shape('gnomecape', m => { m.box(1.15, 1.35, 0.07, 0xb3122e, 0, 0.72, 0.42, 0.18, 0, 0); m.box(1.2, 0.16, 0.12, 0xffffff, 0, 0.06, 0.55, 0.18, 0, 0); m.box(1.0, 0.14, 0.16, 0xffffff, 0, 1.38, 0.28); });
    const stick = K.shape('gnomestick', m => { m.add(GEO.CYL, 0x8a5a2b, 0, 0.95, 0, 0, 0, 0, 0.08, 1.9, 0.08); m.add(GEO.SPHERE, 0xe8453c, 0, 1.95, 0, 0, 0, 0, 0.52, 0.3, 0.52); for (let i = 0; i < 5; i++) { const a = i * 1.26; m.add(GEO.SPHERE, 0xffffff, Math.cos(a) * 0.18, 2.04, Math.sin(a) * 0.18, 0, 0, 0, 0.09, 0.05, 0.09); } });
    stick.position.set(0.95, 0, -0.1); root.add(g, crown, cape, stick); root.userData = { h: 2.7, size: 1, sayY: 3.1, ownVoice: true, stick };
    return root;
  }
  const WINGM = new THREE.MeshBasicMaterial({ color: 0xd9f6ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const WINGG = (W.keepGeo || (g => g))(new THREE.CircleGeometry(0.3, 14));
  function fairy(i) {
    const c = [0xff8fd0, 0x8fe3ff, 0xfff08a][i], g = new THREE.Group();
    g.add(K.shape('fairy' + i, m => { m.add(GEO.SPHERE, 0xf2c9a0, 0, 0.62, 0, 0, 0, 0, 0.26, 0.27, 0.26); m.add(GEO.SPHERE, [0xffc21f, 0x7a3fb0, 0xe85a10][i], 0, 0.71, 0.04, 0, 0, 0, 0.3, 0.2, 0.3); m.add(GEO.CONE, c, 0, 0.32, 0, 0, 0, 0, 0.42, 0.5, 0.42); for (const s of [-1, 1]) { m.box(0.05, 0.22, 0.05, 0xf2c9a0, s * 0.08, 0.02, 0); m.box(0.24, 0.045, 0.045, 0xf2c9a0, s * 0.2, 0.44, 0, 0, 0, s * 0.5); m.add(GEO.SPHERE, 0x1f1a3d, s * 0.055, 0.63, -0.12, 0, 0, 0, 0.045, 0.06, 0.03); } m.add(GEO.CYL, 0xffffff, 0.34, 0.6, -0.05, 0, 0, 0, 0.02, 0.4, 0.02); m.add(GEO.SPHERE, 0xffe066, 0.34, 0.82, -0.05, 0, 0, 0, 0.12, 0.12, 0.12); }));
    g.userData.w = [-1, 1].map(s => { const q = new THREE.Group(); for (const [y, k] of [[0.55, 1], [0.3, 0.7]]) { const w = new THREE.Mesh(WINGG, WINGM); w.position.set(s * 0.28 * k, y, 0.1); w.scale.set(k, k * 1.15, 1); q.add(w); } g.add(q); return q; });
    g.scale.setScalar(1.35); return g;
  }

  // ------------------------------------------------------------------ talking: a bubble over their head and the recorded line, in the same
  // queue as the announcer (cft-cine.js Cn.tell): nobody talks over anybody
  const LN = B0 => T[B0.id].LINES;
  function say(kind, pri) {
    if (!B) return; const l = LN(B)[kind]; if (!l) return; const key = B.id + kind;
    let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === said[key]) i = (i + 1) % l.length; said[key] = i; line(B, l[i], pri);
  }
  function line(b, t, pri) { W.say(b.obj, t, clamp(1.2 + t.length * 0.062, 2, 7), true); if (G.cine && G.cine.tell) G.cine.tell(b.voice, t, { pri: pri || 2, keep: pri > 3 ? 14 : 2.2 }); }

  // ------------------------------------------------------------------ the fight
  function start(id, again) {
    if (B || !alive) return null;
    const t = T[id], p = P(), L = G.level(), s = st(); s[id] = 'on';
    const obj = id === 'agent' ? percy() : kingObj(), at = id === 'king' ? arena() : front(6);
    B = { id, t, obj, voice: id === 'agent' ? 'percy' : 'gnorbert', x: at.x, z: at.z, r: id === 'agent' ? 0.7 : 1.1, h: id === 'agent' ? 2.6 : 3, mega: true, own: true, kind: id, lvl: L + 2, stun: 0, hp: 100, mhp: 100, def: { n: t.n, e: t.e }, ph: clamp(s[id[0] + 'p'] || 0, 0, 2),
      i: 0, act: null, wait: again ? 1.6 : 3.4, open: 0, caught: 0, done: 0, tl: [], things: [], fairies: [], pads: [], t0: G.rt.t, hush: 0, far: 0, high: 0, w0: F.here() };
    B.hp = 100 - B.ph * 33.4; B.atk = 1; W.scene.add(obj); put();
    if (id === 'king') grow();
    B.tag = W.label(id === 'agent' ? '💥 LOOPHOLE! HIT HIM!' : '💥 HE IS STUCK! HIT HIM!', { bg: '#ffc21f', fg: '#1f1a3d', size: 44, height: 0.8, border: '#1f1a3d', depthTest: false, sign: true }); B.tag.visible = false; W.scene.add(B.tag);
    shoo(); W.burst(B.x, gy(B.x, B.z) + 1, B.z, id === 'agent' ? '📄' : '🍄', 14, { spread: 4, up: 6 }); sfx('boom'); W.shakeAt(B.x, B.z, 0.5, 40);
    U.banner(t.e + ' ' + t.n + (again ? ' is back' : ''), id === 'agent' ? 'You cannot run from him. Dodge the whole routine, then hit him in the loophole.' : 'Dodge his fairies and hit them when they land. Then his throne folds.', 'fail');
    if (again) say('again', 4); else line(B, T[id].LINES.hello[0], 4); if (T[id].LINES.hello[1] && !again) B.next = [T[id].LINES.hello[1], 6];
    if (B.ph && !again) phaseSet();
    G.dirty(); return B;
  }
  function front(d) {   // a free spot before you
    const p = P(), y = W.player.face || 0;
    for (let i = 0; i < 24; i++) { const a = y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.27, x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (W.clearAt(x, z, 0.6) && !F.walled({ x, z })) return { x, z }; }
    return W.nearestWalk(p.x + 2, p.z + 2, 30) || { x: p.x + 2, z: p.z };
  }
  function arena() {   // the most open ground within a few steps
    const p = P(); let best = null, bs = -1;
    for (let i = 0; i < 26; i++) { const a = i * 2.4, d = i ? 3 + i * 0.55 : 6, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!W.clearAt(x, z, 1)) continue; let n = 0; for (let k = 0; k < 24; k++) { const b = k * TAU / 12, r = k < 12 ? 6 : 13; if (!W.heightAt(x + Math.cos(b) * r, z + Math.sin(b) * r)) n++; } n -= d * 0.12; if (n > bs) { bs = n; best = { x, z }; } }
    return best || front(6);
  }
  function put(y) { B.obj.position.set(B.x, y == null ? gy(B.x, B.z) + (B.up || 0) : y, B.z); }
  function look(k, dt) { const p = P(), w = Math.atan2(B.x - p.x, B.z - p.z), d = Math.atan2(Math.sin(w - B.obj.rotation.y), Math.cos(w - B.obj.rotation.y)); B.obj.rotation.y += d * Math.min(1, dt * k); }
  // ordinary figments want nothing to do with it
  function shoo() { for (const m of F.monsters.slice()) if (!m.guard && !m.outpost && !m.introFoe && !m.event && !m.def.boss && dist(m, P()) < 45) F.shoo(m); }

  // ---- one attack: act = {T, tl: [shapes], upd(k, dt), fire()}; the shapes follow you, then lock
  const tele = o => { const q = M.tele(o); B.tl.push(q); return q; };
  const wipe = () => { for (const q of B.tl) M.drop(q); B.tl.length = 0; };
  const quick = () => 1 - B.ph * 0.09;
  function land(o) {   // the shapes go off: were you in one?
    const p = P(); let hit = false, near = false;
    for (const q of B.tl) { if (G.moves.inside(q, p.x, p.z, 0.1)) hit = true; near = near || q.near; }
    B.atk = F.maxHp() * T[B.id].atk; const r = M.land(B, hit, Object.assign({ src: { x: p.x, z: p.z }, from: B, mul: 1, push: 5 }, o));
    if (r === 'hit') { B.caught++; if (F.dying) return r; } else if (r === 'miss' && near && F.moved(B.w0)) { M.dodged('', B, B.w0); B.dodges = (B.dodges || 0) + 1; }
    return r;
  }
  const follow = (q, x, z) => { q.x = x; q.z = z; M.lay(q); };
  const thing = (o, secs, tick) => { W.scene.add(o); B.things.push({ o, t: 0, secs, tick }); return o; };
  const lane = (x, z, yaw, len, w, hue) => tele({ shape: 'lane', hue: hue || 'hit', x, z, yaw, len, w });
  const lead = () => { const v = W.player.vel, p = P(); return { x: p.x + clamp(v.x, -6, 6) * 0.25, z: p.z + clamp(v.z, -6, 6) * 0.25 }; };
  const ACT = {
    // ---- Percy
    stamp() {   // a rubber stamp the size of a van. The last one of a run also shakes the ground (phase 2 on)
      const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r: 3 }), big = K.shape('percystamp', m => { m.box(4, 0.5, 4, 0xc8102e, 0, 0.25, 0); m.box(3.4, 0.7, 3.4, 0x7a4a24, 0, 0.8, 0); m.add(GEO.CYL, 0x5a3418, 0, 1.9, 0, 0, 0, 0, 0.9, 1.7, 0.9); m.add(GEO.SPHERE, 0x7a4a24, 0, 3.0, 0, 0, 0, 0, 1.5, 1.1, 1.5); });
      big.visible = false; const o = thing(big, 99), rec = B.things[B.things.length - 1];
      return { T: 1.15 * quick(), upd(k) { if (k < 0.7) { const l = lead(); follow(q, l.x, l.z); } o.visible = k > 0.35; o.position.set(q.x, gy(q.x, q.z) + (1 - Math.min(1, (k - 0.35) / 0.65)) * 15, q.z); },
        fire() { land({ hue: 'hit' }); o.position.y = gy(q.x, q.z); rec.t = 0; rec.secs = 0.55; W.shakeAt(q.x, q.z, 0.5, 26); sfx('boom'); pop(q.x, gy(q.x, q.z) + 2.6, q.z, 'DENIED', '#ff3b30', 1.7); W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, '📄', 7, { spread: 4, up: 5 }); if (B.ph && B.i % 2 === 0) M.wave(B, { mul: 0.8, v: 10, R: 13 }, q.x, q.z); } };
    },
    tape() {   // red tape: three strips, you stand between them
      const p = P(), yaw = Math.atan2(B.x - p.x, B.z - p.z), qs = [-0.42, 0, 0.42].map(d => lane(B.x, B.z, yaw + d, 24, 1.9));
      return { T: 1.2 * quick(), upd(k) { if (k < 0.62) { const l = lead(), y = Math.atan2(B.x - l.x, B.z - l.z); qs.forEach((q, i) => { q.yaw = y + (i - 1) * 0.42; M.lay(q); }); B.obj.rotation.y = y; } },
        fire() { land({ hue: 'hit', push: 7 }); for (const q of qs) { const o = K.shape('percytape', m => { m.box(1.5, 0.06, 24, 0xe11d2e, 0, 0.5, -12); for (let i = 0; i < 12; i++) m.box(1.0, 0.07, 0.35, 0xffffff, 0, 0.505, -1 - i * 2); }); o.position.set(q.x, gy(q.x, q.z), q.z); o.rotation.y = q.yaw; o.scale.z = 0.05; thing(o, 0.6, (e, k) => { e.o.scale.z = Math.min(1, k * 5); e.o.scale.x = k > 0.7 ? Math.max(0.05, (1 - k) * 3.3) : 1; }); } synth().noise(0.3, 1800, 500, 0.12); } };
    },
    fine() {   // the fine print: do not move while he reads
      const p = P(), q = tele({ shape: 'circle', hue: 'still', x: p.x, z: p.z, r: 5.5 }), T0 = 0.95; let at = null, bad = false;
      const g = K.shape('percylens', m => { m.add(new THREE.TorusGeometry(0.8, 0.1, 10, 26).toNonIndexed(), 0xffc21f, 0, 0, 0); m.add(GEO.CYL, 0x7a4a24, 0, -1.25, 0, 0, 0, 0, 0.16, 0.95, 0.16); }); thing(g, 2.6, e => { const p2 = P(); e.o.position.set(p2.x, p2.y + 3.4, p2.z); e.o.rotation.y = Math.atan2(B.x - p2.x, B.z - p2.z); });
      return { T: 2.35, hold: 1, upd(k) { const s = k * 2.35, p2 = P(); if (s < T0) { follow(q, p2.x, p2.z); q.k = s / T0 * 0.75; return; } if (!at) { at = { x: p2.x, z: p2.z }; pop(p2.x, p2.y + 2.6, p2.z, 'FREEZE!', '#ffd21f', 1.3); sfx('tick'); } q.k = 1; if (!bad && s > T0 + 0.25 && dist(at, p2) > 0.5) { bad = true; } },
        fire() { if (bad) { B.tl.length && follow(q, P().x, P().z); land({ hue: 'hit', push: 3 }); pop(P().x, P().y + 2.7, P().z, 'YOU MOVED!', '#ff3b30', 1.2); } else { M.dodged('still', B, B.w0); B.dodges = (B.dodges || 0) + 1; } } };
    },
    sweep() {   // the briefcase, or the royal stick, at head height: roll under it
      const q = tele({ shape: 'cone', hue: 'roll', x: B.x, z: B.z, yaw: B.obj.rotation.y, r: 8, arc: 220 });
      return { T: 1.15 * quick(), come: 4, upd(k) { if (k < 0.7) { q.x = B.x; q.z = B.z; q.yaw = B.obj.rotation.y; M.lay(q); } else B.obj.rotation.y = q.yaw + (k - 0.7) * 2; }, fire() { land({ hue: 'roll', mul: 1.1, push: 9 }); B.spin = 0.45; sfx('whoosh'); W.burst(B.x, gy(B.x, B.z) + 1.5, B.z, B.id === 'agent' ? '💼' : '✨', 6, { spread: 6, up: 1 }); } };
    },
    ring() {   // the file closes: run out through it
      const p = P(), q = tele({ shape: 'circle', hue: 'dash', x: p.x, z: p.z, r: 6 }), at = { x: p.x, z: p.z };
      return { T: 1.35 * quick(), upd(k) { q.r = 6; if (k < 0.15) follow(q, P().x, P().z), at.x = P().x, at.z = P().z; }, fire() { land({ hue: 'hit', mul: 1.15 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, o = K.shape('percyfile', m => { m.box(1.5, 2.1, 0.12, 0xe9d8a6, 0, 1.05, 0); m.box(0.6, 0.2, 0.13, 0xc9b37a, -0.4, 2.15, 0); m.box(1.0, 0.06, 0.13, 0x8a7a50, 0, 1.5, -0.02); m.box(1.0, 0.06, 0.13, 0x8a7a50, 0, 1.2, -0.02); }); o.rotation.y = -a + Math.PI / 2; const y = gy(at.x, at.z); thing(o, 0.7, (e, k) => { const r = 6 * (1 - Math.min(1, k * 2.2)) + 0.5; e.o.position.set(at.x + Math.cos(a) * r, y + (k > 0.5 ? (k - 0.5) * -5 : 0), at.z + Math.sin(a) * r); }); } sfx('thump'); W.shakeAt(at.x, at.z, 0.35, 20); } };
    },
    // ---- Gnorbert
    dust() {   // pixie dust: one patch where you are, the others where you might go
      const p = P(), n = 4 + B.ph * 2, qs = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(0, 0.8), d = i ? rnd(3.6, 8.5) : 0; qs.push(tele({ shape: 'circle', hue: 'hit', x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r: i ? 2.1 : 2.5 })); } let sp = 0;
      return { T: 1.25 * quick(), upd(k, dt) { if (k < 0.6) { const l = lead(); follow(qs[0], l.x, l.z); } if ((sp -= dt) <= 0) { sp = 0.09; const q = pick(qs); W.burst(q.x, gy(q.x, q.z) + 4 * (1 - k) + 0.4, q.z, pick(['✨', '🌟', '💫']), 1, { spread: 1.5, up: -1, size: 0.45, life: 0.5 }); } },
        fire() { land({ hue: 'hit', mul: 0.8, push: 2 }); for (const q of qs) W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, pick(['✨', '🌸', '💖']), LOW ? 3 : 6, { spread: q.r * 1.6, up: 3.5, size: 0.5 }); synth().chirp(1400, 2600, 0.25, 0.12); } };
    },
    dive() {   // a fairy dives along a lane and lands at its end, dizzy: that is when you hit her
      const f = B.fairies.filter(e => !e.out && !(e.down > 0))[0]; if (!f) return ACT.dust();
      const q = lane(f.o.position.x, f.o.position.z, 0, 15, 2.1), x0 = f.o.position.x, z0 = f.o.position.z, y0 = f.o.position.y; f.busy = true;
      const aim = () => { const l = lead(); q.x = f.o.position.x; q.z = f.o.position.z; q.yaw = Math.atan2(q.x - l.x, q.z - l.z); q.len = clamp(Math.hypot(q.x - l.x, q.z - l.z) + 3.5, 8, 22); M.lay(q, true); };
      aim(); return { T: 1.15 * quick(), upd(k) { if (k < 0.65) aim(); f.o.position.y = y0 + Math.sin(k * 6) * 0.3; f.o.rotation.y = q.yaw; f.o.rotation.x = -k * 0.8; if (Math.random() < 0.4) W.burst(f.o.position.x, f.o.position.y, f.o.position.z, '✨', 1, { spread: 0.8, up: 0.5, size: 0.35 }); },
        fire() { land({ hue: 'hit', push: 8, from: { x: x0, z: z0 } }); let l = q.len - 1.6; while (l > 3 && W.heightAt(q.x - Math.sin(q.yaw) * l, q.z - Math.cos(q.yaw) * l)) l -= 0.8; f.fly = { x0, y0, z0, x1: q.x - Math.sin(q.yaw) * l, z1: q.z - Math.cos(q.yaw) * l, t: 0 }; synth().chirp(2600, 700, 0.35, 0.16); } };
    },
    march() {   // lanes of gnomes with one gap: stand in the gap (you are tiny: they are as tall as you)
      const p = P(), a = rnd(0, TAU), L0 = 26, w = 2.6, n = 5, gap = Math.floor(rnd(0, n)), ux = -Math.sin(a), uz = -Math.cos(a), qs = [], ls = [];
      for (let i = 0; i < n; i++) if (i !== gap) { const o = (i - (n - 1) / 2) * w; ls.push(o); qs.push(lane(p.x - ux * L0 / 2 - uz * o, p.z - uz * L0 / 2 + ux * o, a, L0, w - 0.25)); }
      return { T: 1.75 * quick(), upd() {}, fire() { land({ hue: 'hit', push: 8, from: { x: p.x - ux * 9, z: p.z - uz * 9 } }); qs.forEach((q, i) => { for (let j = 0; j < (LOW ? 2 : 4); j++) { const o = gnome(i + j, 1); o.rotation.y = a; thing(o, 1.15, (e, k) => { const s = k * (L0 + 6) - j * 1.7; e.o.visible = s > 0 && s < L0; const x = q.x + ux * s, z = q.z + uz * s; e.o.position.set(x, gy(x, z) + Math.abs(Math.sin(k * 26 + j)) * 0.3, z); e.o.rotation.z = Math.sin(k * 26 + j) * 0.16; }); } }); synth().noise(0.6, 300, 900, 0.14); } };
    },
    hop() {   // he jumps at you: out of the circle, then over the wave
      const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r: 3.3 }), x0 = B.x, z0 = B.z;
      return { T: 1.35 * quick(), upd(k) { if (k < 0.6) { const l = lead(); follow(q, l.x, l.z); } const s = clamp((k - 0.25) / 0.75, 0, 1); B.x = x0 + (q.x - x0) * s; B.z = z0 + (q.z - z0) * s; B.up = Math.sin(s * Math.PI) * 7; },
        fire() { B.up = 0; B.x = q.x; B.z = q.z; land({ hue: 'hit', mul: 1.1, push: 7 }); M.wave(B, { mul: 0.8, v: 9, R: 15 }, q.x, q.z); W.shakeAt(q.x, q.z, 0.6, 30); sfx('boom'); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '🍄', 8, { spread: 5, up: 6 }); } };
    },
  };

  // ------------------------------------------------------------------ Gnorbert's garden
  function grow() {   // a ring of mushrooms, his throne, three fairies
    const R0 = B.t.ring; B.c = { x: B.x, z: B.z };
    const n = 13; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = B.c.x + Math.cos(a) * R0, z = B.c.z + Math.sin(a) * R0; if (W.heightAt(x, z)) continue; const o = W.decorMesh('mushroom', HUES[0][i % 3]); o.position.set(x, gy(x, z), z); o.rotation.y = a; o.scale.setScalar(0.01); W.scene.add(o); B.pads.push({ o, x, z, s: 0.01, to: 1 + (i % 3) * 0.25, ring: 1 }); }
    const th = W.decorMesh('mushroom', 0xffc21f); th.position.set(B.x, gy(B.x, B.z), B.z); W.scene.add(th); B.throne = th; B.up = B.ph ? 0 : 2.05; th.visible = !B.ph; put();
    if (!B.ph) fairies(3);
  }
  const HUES = [[0xe8453c, 0xff8a3d, 0xff5c8a], [0x9b5cf6, 0x38bdf8, 0x6b4eff], [0x35e06a, 0xffc21f, 0xff5c8a]];
  function fairies(n) { for (const f of B.fairies) W.removeObj(f.o); B.fairies = []; for (let i = 0; i < n; i++) { const o = fairy(i % 3); W.scene.add(o); B.fairies.push({ o, a: i / n * TAU, down: 0 }); } }
  function garden(dt) {
    for (const q of B.pads) {
      if (Math.abs(q.s - q.to) > 0.01) { q.s += (q.to - q.s) * Math.min(1, dt * 3); }
      q.sq = Math.max(0, (q.sq || 0) - dt * 3); q.o.scale.set(q.s * (1 + q.sq * 0.25), q.s * (1 - q.sq * 0.45), q.s * (1 + q.sq * 0.25));
      const p = P(); if (B.ph === 2 && q.pad && Math.hypot(p.x - q.x, p.z - q.z) < 1.5 && W.player.grounded && !(q.sq > 0.3)) { q.sq = 1; W.player.vy = 12.5; W.player.grounded = false; pop(q.x, gy(q.x, q.z) + 2.4, q.z, 'BOING!', '#35e06a', 1.2); synth().chirp(300, 900, 0.22, 0.16); }
    }
    for (const f of B.fairies) {
      if (f.out) continue; const o = f.o, w = Math.sin(G.rt.t * 34) * 0.7; o.userData.w[0].rotation.y = -w; o.userData.w[1].rotation.y = w;
      if (f.fly) { const e = f.fly; e.t += dt; const k = Math.min(1, e.t / 0.42), y1 = gy(e.x1, e.z1) + 0.15; o.position.set(e.x0 + (e.x1 - e.x0) * k, e.y0 + (y1 + 0.5 - e.y0) * Math.min(1, k * 1.6), e.z0 + (e.z1 - e.z0) * k); if (k >= 1) { f.fly = null; f.busy = false; f.down = 5.5; o.position.y = y1; o.rotation.x = -1.2; W.burst(e.x1, y1 + 1, e.z1, '💫', 5, { spread: 1, up: 2 }); pop(e.x1, y1 + 1.9, e.z1, 'HIT HER!', '#ffc21f', 1); } continue; }
      if (f.down > 0) { f.down -= dt; o.rotation.z = Math.sin(G.rt.t * 9) * 0.2; if (Math.random() < dt * 4) W.burst(o.position.x, o.position.y + 0.9, o.position.z, '💫', 1, { spread: 0.5, up: 1, size: 0.4 }); if (f.down <= 0) { o.rotation.set(0, 0, 0); } continue; }
      if (f.busy) continue; f.a += dt * 0.9; const tx = B.x + Math.cos(f.a) * 3.4, tz = B.z + Math.sin(f.a) * 3.4, k = Math.min(1, dt * 3); o.position.x += (tx - o.position.x) * k; o.position.z += (tz - o.position.z) * k; o.position.y += (gy(B.x, B.z) + 3.6 + Math.sin(f.a * 3) * 0.4 - o.position.y) * k; o.rotation.y = -f.a;
      if (!f.up) { f.up = 1; o.position.set(tx, gy(tx, tz) + 3.6, tz); }
    }
  }
  function hitFairy(f) { f.out = true; const o = f.o.position; W.burst(o.x, o.y + 0.6, o.z, '✨', 14, { spread: 3, up: 4 }); pop(o.x, o.y + 1.8, o.z, pick(['POOF!', 'RUDE!', 'MY HAIR!']), '#ff8fd0', 1.3); W.removeObj(f.o); G.sfx.bonk(); synth().chirp(1800, 500, 0.3, 0.16); W.shake(0.15); if (B.fairies.every(e => e.out)) { B.act = null; wipe(); G.moves.clearOf(B); fold(); } return true; }
  function fold() { if (B.throne && B.throne.visible) { B.throne.visible = false; W.burst(B.x, gy(B.x, B.z) + 1.5, B.z, '🍄', 12, { spread: 4, up: 5 }); sfx('thump'); } B.up = 0; openUp(); }
  // the world by phase: 1 his throne · 2 you are tiny, the mushrooms are houses · 3 everything bounces
  function phaseSet() {
    if (B.id !== 'king') return;
    const tiny = B.ph === 1; B.throne.visible = false; B.up = 0; for (const f of B.fairies) if (!f.out) { f.out = true; W.removeObj(f.o); }
    B.pads.forEach((q, i) => { if (q.ring) { q.to = tiny ? 2.6 + (i % 3) * 0.5 : 1.3; const m = q.o.children[0]; if (m && m.material) m.material.color.setHex(HUES[B.ph][i % 3]); } });
    B.tiny = tiny; if (tiny) { pop(P().x, P().y + 2.5, P().z, 'SHRINK!', '#c78bff', 1.8); synth().chirp(1600, 300, 0.6, 0.2); } else setSize(1);
    if (B.ph === 2) for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = 5 + (i % 3) * 3, x = B.c.x + Math.cos(a) * r, z = B.c.z + Math.sin(a) * r; if (!W.clearAt(x, z, 0.8)) continue; const o = W.decorMesh('mushroom', HUES[2][i % 3]); o.position.set(x, gy(x, z), z); W.scene.add(o); B.pads.push({ o, x, z, s: 0.01, to: 0.62, pad: 1 }); }
    W.burst(B.c.x, gy(B.c.x, B.c.z) + 2, B.c.z, '🍄', 16, { spread: 14, up: 6 });
  }
  let sizeK = 1; function setSize(k) { sizeK = k; W.avatar.scale.setScalar(k); W.bigK = 0; }

  // ------------------------------------------------------------------ open, hit, next phase, beaten
  function openUp() {
    wipe(); B.act = null; const o = B.t.open, n = B.t.SEQ[B.ph].length; B.open = o[0] + (o[1] - o[0]) * clamp(1 - B.caught / Math.max(1, n * 0.6), 0, 1); B.got = 0; B.i = 0; B.caught = 0; B.up = 0;
    if (B.obj.userData.brolly) { B.obj.userData.brolly.visible = false; W.burst(B.x, gy(B.x, B.z) + 3, B.z, '☂️', 1, { spread: 1, up: 6, size: 1.2, life: 1.4 }); }
    pop(B.x, gy(B.x, B.z) + B.h + 1, B.z, 'OPEN!', '#ffc21f', 1.8); synth().chirp(500, 1500, 0.3, 0.18); say('open', 3); W.burst(B.x, gy(B.x, B.z) + B.h, B.z, '💫', 8, { spread: 2, up: 3 });
  }
  function shut() { B.open = 0; B.wait = 0.9; if (B.obj.userData.brolly) B.obj.userData.brolly.visible = true; if (B.id === 'king' && !B.ph) { B.throne.visible = true; B.throne.position.set(B.x, gy(B.x, B.z), B.z); B.up = 2.05; fairies(3); } }
  function hurt(w, f, shot) {
    if (!B || B.leaving) return true; const y = gy(B.x, B.z) + (B.up || 0) + B.h * 0.75;
    if (!(B.open > 0)) { pop(B.x, y + 0.9, B.z, B.id === 'agent' ? pick(['NOT COVERED!', 'TONK!', 'EXCLUDED!']) : pick(['TONK!', 'TOO HIGH!', 'ROYAL TONK!']), '#cfc9de', 0.9); G.sfx.bonk(); if (G.rt.t > B.hush) { B.hush = G.rt.t + 7; say('covered', 2); } return true; }
    // what counts is that you hit him, not what with: `hits` good ones a phase; quick shots count for less, crits for more
    const k = (shot ? 0.45 : 1) * (/CRIT|COUNTER|KABONK/.test(w.word || '') ? 1.5 : 1) * clamp((w.stun || 0) > 1 ? 1.25 : 1, 1, 1.25), floor = 100 - (B.ph + 1) * 33.4;
    B.hp = Math.max(floor <= 1 ? 0 : floor, B.hp - 33.4 / B.t.hits * k); B.got++; B.obj.userData.hurt = 0.25; B.sq = 1;
    pop(B.x, y + 0.9, B.z, pick(['BONK!', 'CLAIM THAT!', 'SETTLED!', 'KAPOW!', 'PAID IN FULL!']), '#ff5c8a', 1.3); W.burst(B.x, y, B.z, B.id === 'agent' ? '📄' : '⭐', 5, { spread: 3, up: 4 }); G.sfx.bonk(); W.shake(0.16); if (W.hitFlash) W.hitFlash(B.obj, 1, f || { x: 0, z: 1 });
    if (!shot) G.rt.hitstop = Math.max(G.rt.hitstop || 0, 0.06); if (G.hero) G.hero.swag(1.5); if (B.got % 3 === 1 && G.rt.t > B.hush) { B.hush = G.rt.t + 4; say('ouch', 2); }
    if (B.hp <= 0) beaten(); else if (B.hp <= floor + 0.01) next();
    return true;
  }
  function next() { B.ph++; st()[B.id[0] + 'p'] = B.ph; B.open = 0; B.i = 0; B.wait = 3; B.tag.visible = false; if (B.obj.userData.brolly) B.obj.userData.brolly.visible = true; line(B, LN(B).phase[B.ph - 1], 4); W.shakeAt(B.x, B.z, 0.5, 40); sfx('boom'); U.flash && U.flash(); phaseSet(); G.dirty(); }
  function beaten() {
    const id = B.id, L = G.level(), s = st(), x = B.x, z = B.z; wipe(); B.act = null; B.open = 0; B.hp = 0; B.leaving = 9; B.tag.visible = false; B.up = 0; B.tiny = false; setSize(1); s[id] = 'done'; delete s[id[0] + 'p'];
    line(B, LN(B).lost[0], 5); B.next = [LN(B).deal[0], 7.5]; G.moves.clearOf(B); W.burst(x, gy(x, z) + 2, z, '⭐', 24, { spread: 6, up: 9 }); G.rt.hitstop = 0.2; sfx('boom'); U.flash && U.flash(); U.confetti(); G.sfx.level();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, cx = x + Math.cos(a) * 3, cz = z + Math.sin(a) * 3; if (!W.heightAt(cx, cz)) G.spawnLoot(i % 4 ? 'coin' : 'cash', cx, cz, { from: B }); }
    G.addXp(250 + 40 * L, 'monster'); G.addMoney(120 + 25 * L, 'for ' + B.def.n); if (G.rpg) G.rpg.drop('boss'); api.bump(id === 'agent' ? 'agentdown' : 'kingdown');
    if (id === 'agent') { reinforce(); U.banner('💼 Claim settled!', 'Percy calls the car makers: from today cars do not blow up any more. They bounce.', 'done'); G.log('Beat Percy Premium. Cars no longer blow up', '💼'); }
    else { U.banner('👑 The gnomes are yours!', 'Press G: they charge at the nearest figments and give everything they have.', 'done'); G.log('King Gnorbert gave you his gnomes (G)', '👑'); hud(true); }
    G.dirty(true);
  }
  function leave() { if (!B) return; const b = B; wipe(); G.moves.clearOf(b); setSize(1); for (const e of b.things) W.removeObj(e.o); for (const q of b.pads) W.removeObj(q.o); for (const f of b.fairies) if (!f.out) W.removeObj(f.o); if (b.throne) W.removeObj(b.throne); W.scene.remove(b.tag); W.burst(b.x, gy(b.x, b.z) + 1.2, b.z, '💨', 8, { spread: 2, up: 3 }); W.removeObj(b.obj); B = null; }

  // cars that bounce (W.toughCars, cft-world.js hitProp)
  function reinforce() { W.toughCars = true; W.onTough = e => { pop(e.x, W.groundAt(e.x, e.z) + 2.2, e.z, pick(['BOING!', 'REINFORCED!', 'BUMPER!', 'NICE TRY!']), '#38bdf8', 1.2); synth().chirp(220, 640, 0.25, 0.18); }; }

  // ------------------------------------------------------------------ every frame of the fight
  function fight(dt) {
    const p = P(), t = B.t, d = dist(B, p);
    for (let i = B.things.length - 1; i >= 0; i--) { const e = B.things[i]; e.t += dt; if (e.tick) e.tick(e, e.t / e.secs); if (e.t >= e.secs) { W.removeObj(e.o); B.things.splice(i, 1); } }
    if (B.next && (B.next[1] -= dt) <= 0) { line(B, B.next[0], 5); B.next = null; }
    if (B.id === 'king') { garden(dt); const w = B.tiny ? 0.5 : 1; if (w !== sizeK) setSize(Math.abs(w - sizeK) < 0.02 ? w : sizeK + (w - sizeK) * Math.min(1, dt * 5)); }
    if (B.leaving) { B.leaving -= dt; look(6, dt); anim(dt, 0); put(); if (B.leaving <= 0 && !B.next) leave(); return; }
    if ((B.shooT = (B.shooT || 0) - dt) <= 0) { B.shooT = 1; shoo(); }
    if (B.open > 0) { B.open -= dt; B.tag.visible = true; B.tag.position.set(B.x, gy(B.x, B.z) + B.h + 1.6 + Math.sin(G.rt.t * 6) * 0.1, B.z); anim(dt, 0, true); put(); if (B.open <= 0) { B.tag.visible = false; shut(); } return; }
    B.tag.visible = false;
    // he always gets to you (Percy); Gnorbert lets you go, for now
    if (B.id === 'agent') {
      const up = p.y - gy(p.x, p.z); B.high = up > 3.2 ? B.high + dt : 0; const wheels = W.ride().mode !== 'foot';
      if (B.high > 2.2) { B.high = 0; const q = W.nearestWalk(p.x, p.z, 60); if (q) { W.burst(p.x, p.y + 1, p.z, '📄', 10, { spread: 3, up: 4 }); if (W.webLetGo) W.webLetGo(); p.x = q.x; p.z = q.z; p.y = gy(q.x, q.z); W.player.vel.x = W.player.vel.z = 0; W.player.vy = 0; W.player.climb = null; say('roof', 4); arrive(); } }
      else if ((d > t.far || (wheels && d < 9 && B.wait <= 0.4)) && !(B.act && d < 30)) { if (wheels && W.ride().mode === 'drive' || wheels) { G.offRide(); say('ride', 4); } else if (G.rt.t > (B.runSay || 0)) { B.runSay = G.rt.t + 9; say('catchup', 3); } arrive(); }
    } else { B.far = dist(B.c, p) > t.far ? B.far + dt : 0; if (B.far > 5 || (B.far && dist(B.c, p) > 120)) { say('flee', 4); wait = { id: 'king', t: t.back }; leave(); return; } }
    if (B.act) {
      const a = B.act; a.t += dt; const k = Math.min(1, a.t / a.T); if (!a.hold) for (const q of B.tl) q.k = k; for (const q of B.tl) if (G.moves.inside(q, p.x, p.z, 0.1)) q.near = true;
      if (a.come && k < 0.65 && d > a.come) go(dt, a.come); a.upd(k, dt); if (!B || !B.act) return;
      if (k >= 1) { a.fire(); if (!B || B.leaving || F.dying) return; if (B.act === a) { wipe(); B.act = null; B.i++; B.wait = t.rest * quick() + (a.hold ? 0.2 : 0.15); } }
    } else {
      look(8, dt); if (d > t.near && !B.up) go(dt, t.near);
      if ((B.wait -= dt) <= 0 && free()) {
        const S = t.SEQ[B.ph];
        if (B.i >= S.length) { if (B.id === 'king' && !B.ph) { B.i = 0; if (B.fairies.every(f => f.out || f.down > 0)) { B.wait = 0.5; } } else { openUp(); return; } }
        if (B.i < S.length && B.wait <= 0) { const id = S[B.i]; B.w0 = F.here(); B.act = ACT[id](); B.act.t = 0; B.act.id = id; if (Math.random() < 0.6 || B.i === 0) say(id, 2); }
      }
    }
    anim(dt, B.v || 0); B.v = 0; put();
  }
  function go(dt, near) { const p = P(), d = dist(B, p), s = Math.min(B.t.speed * dt, d - near), e = { x: B.x + (p.x - B.x) / d * s, z: B.z + (p.z - B.z) / d * s }; if (s <= 0) return; W.collide(e, B.r * 0.8); const m = Math.hypot(e.x - B.x, e.z - B.z); B.stuck = m < s * 0.3 ? (B.stuck || 0) + dt : 0; B.x = e.x; B.z = e.z; B.v = B.t.speed; if (B.stuck > 1.2) { B.stuck = 0; if (B.id === 'agent') arrive(); else { const q = front(6); B.x = q.x; B.z = q.z; } } }
  function arrive() { wipe(); B.act = null; W.burst(B.x, gy(B.x, B.z) + 1, B.z, '📄', 6, { spread: 2, up: 3 }); const q = front(5.5); B.x = q.x; B.z = q.z; B.wait = 0.8; W.burst(B.x, gy(B.x, B.z) + 1, B.z, '💼', 5, { spread: 2, up: 4 }); synth().noise(0.2, 1500, 300, 0.12); }
  function anim(dt, v, dizzy) {
    B.sq = Math.max(0, (B.sq || 0) - dt * 4);
    if (B.id === 'agent') { W.animate(B.obj, v, dt); const k = B.obj.userData.mk; B.obj.scale.set(k * (1 + B.sq * 0.12), k * (1 - B.sq * 0.14), k * (1 + B.sq * 0.12)); B.obj.rotation.z = dizzy ? Math.sin(G.rt.t * 7) * 0.14 : 0; if (B.spin > 0) { B.spin -= dt; B.obj.rotation.y += dt * 16; } }
    else { const h = v ? Math.abs(Math.sin(G.rt.t * 9)) * 0.35 : 0; B.obj.children[0].position.y = h; B.obj.rotation.z = dizzy ? Math.sin(G.rt.t * 6) * 0.25 : v ? Math.sin(G.rt.t * 9) * 0.1 : 0; B.obj.scale.set(1 + B.sq * 0.12, 1 - B.sq * 0.16, 1 + B.sq * 0.12); if (B.spin > 0) { B.spin -= dt; B.obj.rotation.y += dt * 16; } }
  }
  const HINT = { stamp: 'Red: step out of it!', tape: 'Red: stand between the strips!', fine: 'Yellow: do not move!', sweep: 'Violet: roll under it (Shift + A or D + Space)!', ring: 'Orange: run out of it!', dust: 'Red: out of the sparkles!', dive: 'Out of her way, then hit her!', march: 'Find the gap!', hop: 'Step away, then jump the wave!' };
  const hint = () => (B.leaving ? '' : B.open > 0 ? (B.id === 'agent' ? 'Loophole! Hit him!' : 'He is stuck! Hit him!') : B.act ? HINT[B.act.id] || '' : B.fairies.some(f => f.down > 0 && !f.out) ? 'Hit the dizzy fairy!' : '');
  // hits: a fairy on the ground, or him
  function hitAt(x, z, r, w, f, shot, y) {
    if (!B) return false; if (B.leaving) return false;
    for (const e of B.fairies) if (!e.out && e.down > 0 && Math.hypot(e.o.position.x - x, e.o.position.z - z) < r + 1.1) return hitFairy(e);
    if (Math.hypot(B.x - x, B.z - z) < r + B.r && !(shot && y != null && Math.abs(y - (gy(B.x, B.z) + (B.up || 0) + B.h / 2)) > B.h)) return hurt(w, f, shot);
    return false;
  }
  const Y = {
    start: (id, again) => start(id, again), leave, fighting: () => !!B && !B.leaving, get boss() { return B; }, save: st,
    meleeHit(p, f, w) {   // a step short of him while he is open (or of a fairy): you lunge, like at a figment
      if (!B || B.leaving) return false; const r = (w.reach || 1.6) + 0.5, list = B.fairies.filter(e => !e.out && e.down > 0).map(e => ({ x: e.o.position.x, z: e.o.position.z })); if (!list.length || B.open > 0 || dist(B, p) < r + B.r) list.push(B);
      const q = list.sort((a, b) => dist(a, p) - dist(b, p))[0], d = dist(q, p), far = d - r; if (far > 0 && far < 3.4 && (q !== B || B.open > 0)) { const e = { x: p.x + (q.x - p.x) / d * far, z: p.z + (q.z - p.z) / d * far }; W.collide(e, 0.4); p.x = e.x; p.z = e.z; } if (dist(q, p) > r + 1) return false;
      W.player.face = Math.atan2(p.x - q.x, p.z - q.z); return hitAt(q.x, q.z, 0.4, w, f);
    },
    shotHit: (s, o) => hitAt(o.x, o.z, 0.5, s.w, null, true, o.y),
    bar: () => (B && !B.leaving ? { name: B.t.e + ' ' + (B.t.short || B.t.n), p: B.hp / 100, open: B.open > 0, hint: hint() || 'Dodge the whole routine, then he is open' } : null),
  };

  // ------------------------------------------------------------------ the gnome charge (G)
  Y.hasSwarm = () => st().king === 'done';
  Y.cool = () => cd;
  Y.swarm = function () {
    if (!Y.hasSwarm() || G.state() !== 'play' || G.rt.busy || U.isOpen() || W.ride().mode === 'drive' || F.dying) return false;
    if (cd > 0) { U.toast('🍄 The gnomes are still gluing themselves together: ' + Math.ceil(cd) + ' s'); return false; }
    const p = P(), t = T.swarm, foes = targets(), n = LOW ? Math.min(10, t.n) : t.n;
    cd = foes.length ? t.cd : t.idle; api.bump('swarms');
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-0.1, 0.1), r = 1.8 + (i % 3) * 0.8; const e = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; W.collide(e, 0.3); const o = gnome(i, rnd(0.8, 1.05)); W.scene.add(o); o.position.set(e.x, gy(e.x, e.z) - 1, e.z); swarmL.push({ o, x: e.x, z: e.z, t: -i * 0.045, i, ph: rnd(0, 6), foe: null, sad: !foes.length }); }
    W.burst(p.x, gy(p.x, p.z) + 0.3, p.z, '🍄', 8, { spread: 5, up: 4 }); G.sfx.swing(); [0, 0.12, 0.24, 0.36].forEach((d, i) => setTimeout(() => { if (alive) synth().chirp(900 + i * 140, 1500 + i * 160, 0.16, 0.13); }, d * 1000));
    if (G.hero) G.hero.word(foes.length ? 'GNOMES, CHARGE!' : 'AT EASE, GNOMES', 'gold', foes.length ? foes.length + (foes.length === 1 ? ' figment' : ' figments') + ' in for it' : 'No figments near: they salute and go home', true); hud(true); return true;
  };
  function targets() { const p = P(), r = T.swarm.r, l = F.monsters.filter(m => !m.dead && !m.hidden && !m.introFoe && dist(m, p) < r).sort((a, b) => dist(a, p) - dist(b, p)); if (G.camp) for (const m of G.camp.megas) if (!m.dead && dist(m, p) < r + 10) l.push(m); return l; }
  function swarmTick(dt) {
    if (!swarmL.length) return; let l = null; const t = T.swarm;
    for (let i = swarmL.length - 1; i >= 0; i--) {
      const g = swarmL[i]; g.t += dt; if (g.t < 0) continue; const o = g.o, y = gy(g.x, g.z), rise = Math.min(1, g.t / 0.35);
      if (g.sad) { const k = clamp((g.t - 2) / 0.5, 0, 1); o.position.set(g.x, y - 1 + rise - k * 1.2, g.z); o.rotation.y = Math.atan2(g.x - P().x, g.z - P().z); o.rotation.x = g.t > 0.8 && g.t < 1.6 ? Math.sin((g.t - 0.8) / 0.8 * Math.PI) * -0.4 : 0; if (k >= 1) gone(i); continue; }
      if (rise < 1) { o.position.set(g.x, y - 1 + rise, g.z); continue; }
      if (!g.foe || g.foe.dead || (g.foe.kind !== 'mega' && !F.monsters.includes(g.foe))) { l = l || targets(); if (!l.length) { g.sad = true; g.t = 0.8; continue; } g.foe = l[g.i % Math.min(l.length, 5)]; }
      const m = g.foe, dx = m.x - g.x, dz = m.z - g.z, d = Math.hypot(dx, dz) || 1, big = m.kind === 'mega';
      if (d < (m.r || 0.6) + 0.55) { bite(g, m, dx / d, dz / d, big); gone(i, true); continue; }
      const s = Math.min(d, t.speed * (0.9 + (g.i % 4) * 0.08) * dt), e = { x: g.x + dx / d * s, z: g.z + dz / d * s }; if (!(m.def && m.def.fly)) W.collide(e, 0.25); if (Math.hypot(e.x - g.x, e.z - g.z) < s * 0.25) g.stuck = (g.stuck || 0) + dt; if (g.stuck > 1.6 || g.t > 12) { bite(g, m, dx / d, dz / d, big, d > 12); gone(i, true); continue; }
      g.x = e.x; g.z = e.z; o.position.set(g.x, gy(g.x, g.z) + Math.abs(Math.sin(g.t * 14 + g.ph)) * 0.35 + (m.def && m.def.fly && d < 4 ? (4 - d) * 0.5 : 0), g.z); o.rotation.y = Math.atan2(-dx, -dz); o.rotation.z = Math.sin(g.t * 14 + g.ph) * 0.2; o.rotation.x = -0.25;
    }
  }
  function bite(g, m, fx, fz, big, miss) {   // it headbutts, and that is the end of the gnome (they are ceramic)
    const t = T.swarm, y = gy(g.x, g.z); if (miss) return; const w = pick(t.WORDS);
    if (big) G.camp.shotHit({ w: { dmg: m.mhp * t.mega, word: w } }, { x: m.x, y: gy(m.x, m.z) + 1, z: m.z });
    else F.hitMonster(m, { dmg: m.mhp * (m.def.boss || m.guard || m.captain || m.champ || m.def.rare ? t.big : t.share), knock: 4, stun: 0.7, type: 'bonk', move: 'car', auto: true, word: w }, { x: fx, z: fz });
    synth().noise(0.12, 3800, 1600, 0.16);
  }
  function gone(i, crash) { const g = swarmL[i]; swarmL.splice(i, 1); if (crash) { W.burst(g.x, g.o.position.y + 0.5, g.z, pick(['🍄', '✨', '💥']), 4, { spread: 2.4, up: 3.5, size: 0.4 }); api.bump('gnomes_spent'); } W.scene.remove(g.o); }

  // ------------------------------------------------------------------ the hotbar button, and who comes when
  const btn = U.canvas.parentElement.querySelector('[data-gnomehb]'), num = btn && btn.querySelector('em'); let shown = '';
  function hud(force) { if (!btn) return; const on = Y.hasSwarm(), left = Math.ceil(cd), key = on + '|' + left; if (key === shown && !force) return; shown = key; btn.hidden = !on; num.textContent = left ? left + '' : ''; btn.style.setProperty('--p', clamp(cd / T.swarm.cd, 0, 1).toFixed(3)); }
  const prev = {}; let look0 = 0;
  function watch(dt) {
    if ((look0 -= dt) > 0) return; look0 = 0.5;
    const s = st();
    for (const id of ['agent', 'king']) {
      const n = cnt(COL[id]), t = T[id]; if (prev[id] == null) { prev[id] = n; continue; } if (n <= prev[id]) continue; const was = prev[id]; prev[id] = n; if (s[id]) continue;
      if (n > t.after) { wait = wait || { id, t: 2.5, first: true }; continue; }
      t.warn.forEach((k, i) => { if (was <= t.after - k && n > t.after - k) { U.log.add({ kind: 'street', e: t.e, who: '', text: t.WARN[i] }); if (G.hero) G.hero.ticker(t.WARN[i].replace(/^\S+\s/, ''), id === 'agent' ? 'Post' : 'The garden', t.WARN[i].split(' ')[0]); } });
    }
  }
  function due(dt) {   // somebody is on their way, or waits for you outside
    const s = st(); if (B || G.rt.race || G.rt.chase || (G.camp && G.camp.megaNear(80))) return;
    if (!wait) { if (s.agent === 'on') wait = { id: 'agent', t: 6, again: true }; else if (s.king === 'on') wait = { id: 'king', t: T.king.back, again: true }; else return; }
    if (wait.home) { const h = wait.home; wait.home = null; h.x = P().x; h.z = P().z; wait.from = { x: h.x, z: h.z }; }
    wait.t -= dt; if (wait.from && dist(wait.from, P()) > 9) wait.t = 0;
    if (wait.t > 0 || P().y - gy(P().x, P().z) > 2.5) return; const w = wait; wait = null; start(w.id, !w.first);
  }
  // you went into a building or came out of one (cft-inside.js stops our clock): he is there at once
  let inside = false;
  Y.tick = function (dt, paused) {
    if (!alive) return; hud(); watch(dt); if (cd > 0 && !paused) { cd = Math.max(0, cd - dt); if (!cd) { U.feed('🍄', 'The gnomes are ready again (G)'); } }
    if (F.dying) { if (B && !B.leaving) { const id = B.id; line(B, LN(B).won[0], 5); leave(); wait = { id, t: id === 'agent' ? 14 : T.king.back, home: {}, again: true }; if (id === 'king') wait.home = null; outT = 1; } return; }
    if (outT && free()) { outT = 0; F.heal(9999); if (wait && wait.id === 'agent') U.tip('💼 Percy is waiting for you on the pavement. Have something to eat first: you start again where you were in the fight.'); }
    if (paused || !dt || !free()) return;
    swarmTick(dt); if (calm()) return;
    if (B) fight(dt); else due(dt);
  };
  Y.outside = () => { if (wait && wait.id === 'agent') wait.t = 0; else if (st().agent === 'on' && !B) wait = { id: 'agent', t: 0.8, again: true }; };
  Y.markers = list => { if (B) list.push({ x: B.x, z: B.z, color: '#ff3b30', r: 7, emoji: B.t.e, ring: '#1f1a3d' }); };
  Y.destroy = function () { leave(); alive = false; for (const g of swarmL) W.scene.remove(g.o); swarmL = []; W.toughCars = false; W.onTough = null; if (btn) btn.hidden = true; WINGM.dispose(); };
  Y.test = { ACT, tough: reinforce, hurt: (w, s) => hurt(w || { word: '' }, null, s), openUp: () => openUp(), get wait() { return wait; }, set wait(v) { wait = v; }, get swarmN() { return swarmL.length; }, cool0: () => { cd = 0; }, targets, prev };
  if (st().agent === 'done') reinforce(); hud(true);
  return Y;
}
window.CFTPayback = { attach };
})();
